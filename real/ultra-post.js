// Ultra graphics, the picture's second half: the scene is drawn into a multisampled half-float target (so the sun and lamps
// can be brighter than white) and a few small full-screen passes turn that into the finished frame. Only real/ultra.js uses this.
//
//   ao       half size: how closed-in each point is, worked out from the depth alone; blurred, and left off in the haze and the sky
//   mirror   half size: what a wet road, a puddle or the water reflects of what's on screen (short rays through the depth)
//   blur     full size: the world smears a little when the camera moves fast; the player's own car stays sharp
//   bloom    five halvings and back up: only what is brighter than white glows
//   shafts   quarter size: sunbeams, when the sun is in the view
//   final    all of it together, then the renderer's own tone curve (the same one the other tiers use), a light grade and dither
//
// Alpha in the scene's target is spare, so reflective surfaces write MINUS their reflectivity there (everything else is >= 0).

// the sky's colour in a direction, without clouds: the same sums as the sky dome, from the same uniforms
export const SKY_GLSL = `
uniform vec3 zTop, zMid, zHor, zGlow, zSunDir;
vec3 dzSky(vec3 d) {
  float y = max(d.y, 0.0), s = max(dot(d, zSunDir), 0.0);
  vec3 c = mix(zHor, zMid, smoothstep(0.0, 0.14, y)); c = mix(c, zTop, smoothstep(0.14, 0.9, y));
  return mix(c, zGlow, pow(s, 3.0) * 0.9 * exp(-y * 5.0));
}`;
const IGN = 'float ign(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }';
const VERT = 'varying vec2 vUv; void main() { vUv = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }';
const VIEW = `
uniform sampler2D tDepth; uniform vec4 uProj; uniform vec2 uNF;   // uProj: tan of half the view's width and height, and its centre
float lin(float d) { return uNF.x * uNF.y / (uNF.y - d * (uNF.y - uNF.x)); }
float zAt(vec2 uv) { return lin(textureLod(tDepth, uv, 0.0).x); }
vec3 posAt(vec2 uv, float z) { return vec3((uv * 2.0 - 1.0) * uProj.xy * z, -z); }`;

export function createPost({ THREE, renderer, samples = 4, U, calm = false }) {
  const gl = renderer.getContext();
  if (!gl.getExtension('EXT_color_buffer_float') && !gl.getExtension('EXT_color_buffer_half_float')) throw new Error('no half-float targets');
  const V2 = () => new THREE.Vector2(), quad = new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3)));
  quad.frustumCulled = false; const qs = new THREE.Scene(), qc = new THREE.OrthographicCamera(); qs.add(quad); qs.matrixWorldAutoUpdate = false;
  const mat = (frag, uniforms, o = {}) => { const m = new THREE.ShaderMaterial(Object.assign({ vertexShader: VERT, fragmentShader: 'varying vec2 vUv;\n' + frag, uniforms, depthTest: false, depthWrite: false, toneMapped: false }, o)); return m; };
  const S = { tDepth: { value: null }, uProj: { value: new THREE.Vector4() }, uNF: { value: V2() }, uFog: { value: V2() } };   // (shared by every pass that reads depth)
  const T = v => ({ value: v ?? null });

  const ao = mat(`${VIEW} ${IGN} uniform vec2 uTex, uFog; const int N = 12;
    void main() {
      float d = textureLod(tDepth, vUv, 0.0).x, z = lin(d), far = 1.0 - smoothstep(uFog.x * 0.35, uFog.x * 1.1, z);
      if (d >= 1.0 || far <= 0.0) { gl_FragColor = vec4(1.0, z, 0.0, 1.0); return; }
      vec3 p = posAt(vUv, z); vec2 ex = vec2(uTex.x, 0.0), ey = vec2(0.0, uTex.y);
      // the surface's direction from its neighbours, taking the nearer one each way so edges stay clean
      float zl = zAt(vUv - ex), zr = zAt(vUv + ex), zd = zAt(vUv - ey), zu = zAt(vUv + ey);
      vec3 dx = abs(zl - z) < abs(zr - z) ? p - posAt(vUv - ex, zl) : posAt(vUv + ex, zr) - p, dy = abs(zd - z) < abs(zu - z) ? p - posAt(vUv - ey, zd) : posAt(vUv + ey, zu) - p;
      vec3 n = normalize(cross(dx, dy)); float s = 0.0, a0 = ign(gl_FragCoord.xy) * 6.2832;
      // two sizes at once: tight creases (under a car, a wall's foot) and broad ones (between houses)
      for (int i = 0; i < N; i++) {
        float f = (float(i) + 0.5) / float(N), a = a0 + float(i) * 2.39996, r = (i % 2 == 0 ? 13.0 : 46.0) * sqrt(f);
        vec2 uv = vUv + vec2(cos(a), sin(a)) * min(vec2(r / z), vec2(0.16)) / (2.0 * uProj.xy); float zs = zAt(uv);
        vec3 v = posAt(uv, zs) - p; float l2 = dot(v, v), R = i % 2 == 0 ? 15.0 : 52.0, w = max(0.0, 1.0 - l2 / (R * R));
        s += max(0.0, dot(v, n) - 0.012 * z * 0.25 - 0.25) / sqrt(l2 + 0.6) * w;
      }
      gl_FragColor = vec4(1.0 - clamp(s / float(N) * 2.1, 0.0, 0.88) * far, z, 0.0, 1.0);
    }`, { ...S, uTex: T(V2()) });
  const aoBlur = mat(`uniform sampler2D tAO; uniform vec2 uDir;
    void main() { vec2 c = textureLod(tAO, vUv, 0.0).xy; float s = c.x, w = 1.0;
      for (int i = -3; i <= 3; i++) { if (i == 0) continue; vec2 q = textureLod(tAO, vUv + uDir * float(i), 0.0).xy; float k = exp(-float(i * i) * 0.12) * max(0.0, 1.0 - abs(q.y - c.y) / (c.y * 0.03 + 1.0)); s += q.x * k; w += k; }
      gl_FragColor = vec4(s / w, c.y, 0.0, 1.0); }`, { tAO: T(), uDir: T(V2()) });

  // reflections: a ray from each reflective point through the depth picture. What it finds minus the plain sky that the surface
  // already shows, so where it finds nothing the picture is simply left alone. Rays that leave the world read the sky dome and hills.
  const mirror = mat(`${VIEW} ${IGN} ${SKY_GLSL} uniform sampler2D tScene, zWave; uniform mat4 uProjM, uView, uInvView; uniform float zTime, zChop, zWet; uniform vec2 uFog;
    void main() {
      gl_FragColor = vec4(0.0); float refl = -textureLod(tScene, vUv, 0.0).a; if (refl < 0.015) return;
      float z = zAt(vUv); vec3 p = posAt(vUv, z), w = (uInvView * vec4(p, 1.0)).xyz; float sea = step(w.y, 3.0);
      vec2 sl = (texture2D(zWave, w.xz / 173.0 + zTime * 0.021).xy + texture2D(zWave, w.zx / 61.0 - zTime * 0.034).xy) * mix(0.006, 0.05 * zChop, sea);
      vec3 nW = normalize(vec3(-sl.x, 1.0, -sl.y)), v = normalize(p), n = mat3(uView) * nW, r = reflect(v, n), rW = mat3(uInvView) * r; if (rW.y < 0.01) { rW.y = 0.01; rW = normalize(rW); r = mat3(uView) * rW; }
      float t = 3.0 + ign(gl_FragCoord.xy) * 7.0, last = 0.0, hit = 0.0; vec2 uv = vUv; p += n * 0.8;
      for (int i = 0; i < 26; i++) {
        vec3 q = p + r * t; if (q.z > -4.0) break; vec4 c = uProjM * vec4(q, 1.0); uv = c.xy / c.w * 0.5 + 0.5; if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) break;
        float zs = zAt(uv), dz = -q.z - zs;
        if (dz > 0.0 && dz < (t - last) * 1.5 + 6.0) { float a = last, b = t; for (int k = 0; k < 4; k++) { float m = (a + b) * 0.5; vec3 h = p + r * m; vec4 e = uProjM * vec4(h, 1.0); uv = e.xy / e.w * 0.5 + 0.5; if (-h.z > zAt(uv)) b = m; else a = m; } hit = 1.0; break; }
        last = t; t *= 1.24;
      }
      if (hit < 0.5) { vec4 c = uProjM * vec4(r, 0.0); uv = c.xy / c.w * 0.5 + 0.5; if (c.w > 0.0 && uv.x > 0.0 && uv.x < 1.0 && uv.y > 0.0 && uv.y < 1.0 && textureLod(tDepth, uv, 0.0).x >= 1.0) hit = 1.0; }
      if (hit < 0.5) return;
      vec2 e = smoothstep(vec2(0.0), vec2(0.1, 0.14), min(uv, 1.0 - uv));
      vec3 own = textureLod(tScene, vUv, 0.0).rgb; gl_FragColor = vec4((min(textureLod(tScene, uv, 0.0).rgb, vec3(6.0)) * refl - min(dzSky(rW) * refl, own * 0.9)) * e.x * e.y, 1.0);   // (never takes out more than is there)
    }`, { ...S, ...U, tScene: T(), uProjM: T(new THREE.Matrix4()), uView: T(new THREE.Matrix4()), uInvView: T(new THREE.Matrix4()) });

  // camera movement: where was this point last frame? A few samples along the way there. Points inside the player's car (a box in
  // the world) stay put, and the car's own pixels are never smeared into the road behind it.
  const blur = mat(`${VIEW} ${IGN} uniform sampler2D tScene; uniform mat4 uInvView, uPrev; uniform vec4 uCar; uniform vec3 uCarP; uniform float uShut;
    bool mine(vec3 w) { vec3 q = w - uCarP; vec2 l = vec2(q.x * uCar.x + q.z * uCar.y, q.z * uCar.x - q.x * uCar.y); return abs(l.x) < uCar.z && abs(l.y) < uCar.w && q.y > 1.2 && q.y < 52.0; }
    void main() {
      vec4 c = textureLod(tScene, vUv, 0.0); gl_FragColor = c; float z = zAt(vUv); vec3 w = (uInvView * vec4(posAt(vUv, z), 1.0)).xyz; if (mine(w)) return;
      vec4 o = uPrev * vec4(w, 1.0); vec2 v = (vUv - (o.xy / o.w * 0.5 + 0.5)) * uShut; float l = length(v); if (l < 0.0009) return; v *= min(1.0, 0.022 / l);
      float j = ign(gl_FragCoord.xy) - 0.5, n = 1.0; vec3 s = c.rgb;
      for (int i = -3; i <= 3; i++) { if (i == 0) continue; vec2 uv = clamp(vUv + v * ((float(i) + j) / 7.0), 0.0, 1.0); float zs = zAt(uv); if (mine((uInvView * vec4(posAt(uv, zs), 1.0)).xyz)) continue; s += min(textureLod(tScene, uv, 0.0).rgb, vec3(12.0)); n += 1.0; }
      gl_FragColor = vec4(s / n, c.a);
    }`, { ...S, tScene: T(), uInvView: T(new THREE.Matrix4()), uPrev: T(new THREE.Matrix4()), uCar: T(new THREE.Vector4()), uCarP: T(new THREE.Vector3()), uShut: T(0) });

  const bright = mat(`uniform sampler2D tIn; uniform vec2 uTex; uniform float uCut;
    vec3 g(vec2 o) { vec3 c = min(textureLod(tIn, vUv + o * uTex, 0.0).rgb, vec3(30.0)); if (!(c.r + c.g + c.b >= 0.0)) return vec3(0.0); return c / (1.0 + max(c.r, max(c.g, c.b)) * 0.25); }   // (weighed, so a lone bright pixel can't flicker)
    void main() { vec3 c = (g(vec2(-1.0)) + g(vec2(1.0, -1.0)) + g(vec2(-1.0, 1.0)) + g(vec2(1.0))) * 0.25; c /= max(1.0 - max(c.r, max(c.g, c.b)) * 0.25, 0.05);
      float b = max(c.r, max(c.g, c.b)), k = clamp(b - uCut * 0.6, 0.0, uCut * 0.8); k = k * k / (uCut * 1.6 + 0.0001); gl_FragColor = vec4(c * max(k, b - uCut) / max(b, 0.0001), 1.0); }`, { tIn: T(), uTex: T(V2()), uCut: T(1) });
  const down = mat(`uniform sampler2D tIn; uniform vec2 uTex;
    vec3 g(float x, float y) { return textureLod(tIn, vUv + vec2(x, y) * uTex, 0.0).rgb; }
    void main() { gl_FragColor = vec4(g(0.0, 0.0) * 0.25 + (g(-1.0, -1.0) + g(1.0, -1.0) + g(-1.0, 1.0) + g(1.0, 1.0)) * 0.125 + (g(-2.0, 0.0) + g(2.0, 0.0) + g(0.0, -2.0) + g(0.0, 2.0)) * 0.0625, 1.0); }`, { tIn: T(), uTex: T(V2()) });
  const up = mat(`uniform sampler2D tIn; uniform vec2 uTex; uniform float uK;
    vec3 g(float x, float y) { return textureLod(tIn, vUv + vec2(x, y) * uTex, 0.0).rgb; }
    void main() { gl_FragColor = vec4((g(0.0, 0.0) * 4.0 + (g(-1.0, 0.0) + g(1.0, 0.0) + g(0.0, -1.0) + g(0.0, 1.0)) * 2.0 + g(-1.0, -1.0) + g(1.0, -1.0) + g(-1.0, 1.0) + g(1.0, 1.0)) * uK / 16.0, 1.0); }`,
    { tIn: T(), uTex: T(V2()), uK: T(1) }, { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, transparent: true });

  // sunbeams: how much open sky lies between a pixel and the sun
  const shafts = mat(`${IGN} uniform sampler2D tDepth; uniform vec2 uSunP; uniform float uAsp;
    void main() { vec2 d = (uSunP - vUv) * 0.85; float s = 0.0, w = 0.0, j = ign(gl_FragCoord.xy);
      for (int i = 0; i < 28; i++) { float f = (float(i) + j) / 28.0; vec2 uv = vUv + d * f; float k = 1.0 - f * 0.55; w += k; if (uv.x > 0.0 && uv.x < 1.0 && uv.y > 0.0 && uv.y < 1.0) { vec2 q = (uv - uSunP) * vec2(uAsp, 1.0); s += step(1.0, textureLod(tDepth, uv, 0.0).x) * k * exp(-dot(q, q) * 9.0); } }
      vec2 e = (vUv - uSunP) * vec2(uAsp, 1.0); gl_FragColor = vec4(vec3(s / w * exp(-dot(e, e) * 1.6)), 1.0); }`, { tDepth: S.tDepth, uSunP: T(V2()), uAsp: T(1.7) });

  const final = mat(`${IGN} uniform sampler2D tScene, tAO, tBloom, tShaft, tMirror; uniform vec2 uHalf; uniform float uBloom, uShaft, uNight, uMirror, uVig, uAsp; uniform vec3 uBeam; uniform sampler2D tDepth; uniform vec2 uNF;
    float lin(float d) { return uNF.x * uNF.y / (uNF.y - d * (uNF.y - uNF.x)); }
    void main() {
      vec4 s = textureLod(tScene, vUv, 0.0); vec3 c = max(s.rgb, 0.0); float z = lin(textureLod(tDepth, vUv, 0.0).x);
      // the half-size shading, read from the neighbour that is nearest in depth
      vec2 o = uHalf * 0.5, best = textureLod(tAO, vUv, 0.0).xy; float bd = abs(best.y - z);
      if (bd > z * 0.02) for (int i = 0; i < 4; i++) { vec2 q = textureLod(tAO, vUv + vec2(i % 2 == 0 ? -o.x : o.x, i < 2 ? -o.y : o.y) * 1.6, 0.0).xy; float d = abs(q.y - z); if (d < bd) { bd = d; best = q; } }
      if (uMirror > 0.5) c = max(c + textureLod(tMirror, vUv, 0.0).rgb * step(s.a, -0.01), 0.0);
      float lum = dot(c, vec3(0.2126, 0.7152, 0.0722)); c *= mix(vec3(1.0), pow(vec3(best.x), vec3(1.0, 1.04, 1.1)), 1.0 - 0.45 * smoothstep(0.3, 1.6, lum));   // (it is skylight that corners lose, not sunlight; what's left in them is a touch warmer)
      c += textureLod(tBloom, vUv, 0.0).rgb * uBloom + uBeam * textureLod(tShaft, vUv, 0.0).r * uShaft;
      vec2 q = (vUv - 0.5) * vec2(mix(1.0, uAsp, 0.35), 1.0); c *= 1.0 - uVig * smoothstep(0.12, 0.75, dot(q, q) * 1.6);
      gl_FragColor = vec4(c, 1.0);
      #include <tonemapping_fragment>
      c = clamp(gl_FragColor.rgb, 0.0, 1.0); c = mix(c, c * c * (3.0 - 2.0 * c), 0.16); float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
      c = mix(vec3(l), c, 1.05) * mix(vec3(0.985, 1.0, 1.03), vec3(1.012, 1.0, 0.985), smoothstep(0.05, 0.7, l)); gl_FragColor.rgb = max(c, 0.0);   // (cool in the darks, warm in the lights, very slightly)
      #include <colorspace_fragment>
      gl_FragColor.rgb += (ign(gl_FragCoord.xy) + ign(gl_FragCoord.yx + 37.0) - 1.0) / 255.0;
    }`, { tScene: T(), tAO: T(), tBloom: T(), tShaft: T(), tMirror: T(), tDepth: S.tDepth, uNF: S.uNF, uHalf: T(V2()), uBloom: T(0.5), uShaft: T(0), uNight: T(0), uMirror: T(0), uVig: T(0.3), uAsp: T(1.7), uBeam: T(new THREE.Color()) }, { toneMapped: true });

  // ---- targets, made for the size of the canvas
  let R = null, W = 0, H = 0;
  const half = (w, h, o = {}) => new THREE.WebGLRenderTarget(Math.max(1, w | 0), Math.max(1, h | 0), Object.assign({ type: THREE.HalfFloatType, depthBuffer: false, stencilBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter }, o));
  function free() { if (!R) return; for (const t of [R.scene, R.blur, R.ao, R.ao2, R.mirror, R.shaft, R.shaft2, ...R.b]) { if (t.depthTexture) t.depthTexture.dispose(); t.dispose(); } R = null; W = H = 0; S.tDepth.value = null; }
  function size(w, h) {
    if (R && w === W && h === H) return; free(); W = w; H = h;
    const dt = new THREE.DepthTexture(w, h, THREE.UnsignedInt248Type); dt.format = THREE.DepthStencilFormat;   // (the ground's layers count on the stencil: see gOrd and once in index.html)
    R = { scene: half(w, h, { samples, depthBuffer: true, stencilBuffer: true, resolveStencilBuffer: false, depthTexture: dt }), blur: half(w, h), ao: half(w / 2, h / 2), ao2: half(w / 2, h / 2), mirror: half(w / 2, h / 2), shaft: half(w / 4, h / 4), shaft2: half(w / 4, h / 4), b: [] };
    for (let k = 1; k <= 6; k++) R.b.push(half(w / 2 ** k, h / 2 ** k));
    renderer.setRenderTarget(R.scene); const st = gl.checkFramebufferStatus(gl.FRAMEBUFFER), er = gl.getError(); renderer.setRenderTarget(null);
    if (st !== gl.FRAMEBUFFER_COMPLETE || er === gl.OUT_OF_MEMORY) { free(); throw new Error('ultra targets: ' + st + '/' + er); }
    S.tDepth.value = dt;
  }
  const pass = (m, to) => { quad.material = m; renderer.setRenderTarget(to); renderer.render(qs, qc); };
  const prev = new THREE.Matrix4(), cur = new THREE.Matrix4(), sp = new THREE.Vector4(); let have = false;

  // o: { cut, bloom, shaft, night, mirror, sunDir, beam, fog, car: { x, y, z, a, len, wid }, shutter, vig }
  function run(cam, o) {
    const P = cam.projectionMatrix.elements, u = final.uniforms, auto = renderer.autoClear; renderer.autoClear = false;
    S.uProj.value.set(1 / P[0], 1 / P[5], 0, 0); S.uNF.value.set(cam.near, cam.far); S.uFog.value.set(o.fog.near, o.fog.far);
    ao.uniforms.uTex.value.set(1 / W, 1 / H); pass(ao, R.ao); aoBlur.uniforms.tAO.value = R.ao.texture; aoBlur.uniforms.uDir.value.set(2 / W, 0); pass(aoBlur, R.ao2); aoBlur.uniforms.tAO.value = R.ao2.texture; aoBlur.uniforms.uDir.value.set(0, 2 / H); pass(aoBlur, R.ao);
    if (o.mirror) { const m = mirror.uniforms; m.tScene.value = R.scene.texture; m.uProjM.value.copy(cam.projectionMatrix); m.uView.value.copy(cam.matrixWorldInverse); m.uInvView.value.copy(cam.matrixWorld); pass(mirror, R.mirror); }
    let src = R.scene.texture; cur.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
    if (!calm && o.shutter > 0 && have) { const b = blur.uniforms, c = o.car; b.tScene.value = src; b.uInvView.value.copy(cam.matrixWorld); b.uPrev.value.copy(prev); b.uCar.value.set(Math.cos(c.a), Math.sin(c.a), c.len * 0.5 + 6, c.wid * 0.5 + 6); b.uCarP.value.set(c.x, c.y, c.z); b.uShut.value = o.shutter; pass(blur, R.blur); src = R.blur.texture; }
    prev.copy(cur); have = true;
    bright.uniforms.tIn.value = src; bright.uniforms.uTex.value.set(1 / W, 1 / H); bright.uniforms.uCut.value = o.cut; pass(bright, R.b[0]);
    for (let k = 1; k < 6; k++) { down.uniforms.tIn.value = R.b[k - 1].texture; down.uniforms.uTex.value.set(1 / R.b[k - 1].width, 1 / R.b[k - 1].height); pass(down, R.b[k]); }
    for (let k = 5; k > 0; k--) { up.uniforms.tIn.value = R.b[k].texture; up.uniforms.uTex.value.set(1 / R.b[k].width, 1 / R.b[k].height); up.uniforms.uK.value = 0.85; pass(up, R.b[k - 1]); }
    // where the sun is on screen; the beams fade out as it leaves the view or turns behind the camera
    sp.set(o.sunDir.x, o.sunDir.y, o.sunDir.z, 0).applyMatrix4(cur); let k = 0;
    if (sp.w > 0) { const x = sp.x / sp.w, y = sp.y / sp.w, e = Math.max(Math.abs(x), Math.abs(y)); k = Math.max(0, Math.min(1, (1.7 - e) / 0.7)) * o.shaft; if (k > 0.01) { shafts.uniforms.uSunP.value.set(x * 0.5 + 0.5, y * 0.5 + 0.5); shafts.uniforms.uAsp.value = W / H; pass(shafts, R.shaft); down.uniforms.tIn.value = R.shaft.texture; down.uniforms.uTex.value.set(1.2 / R.shaft.width, 1.2 / R.shaft.height); pass(down, R.shaft2); } }
    u.tScene.value = src; u.tAO.value = R.ao.texture; u.tBloom.value = R.b[0].texture; u.tShaft.value = R.shaft2.texture; u.tMirror.value = R.mirror.texture; u.uHalf.value.set(2 / W, 2 / H);
    u.uBloom.value = o.bloom; u.uShaft.value = k; u.uMirror.value = o.mirror ? 1 : 0; u.uVig.value = o.vig; u.uAsp.value = W / H; u.uBeam.value.copy(o.beam);
    pass(final, null); renderer.autoClear = auto;
  }
  return { size, free, run, get target() { return R.scene; }, cut() { have = false; }, passes: { ao, mirror, blur, bright, final } };
}
