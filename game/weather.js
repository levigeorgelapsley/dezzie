// Rain, night and storm (game/conditions.js says which): the sky, the falling rain, spray, the wet road, headlights, street lamps,
// lit windows, lightning and their sounds. Nothing here is loaded into the scene in the default conditions.
//
// The lights: real three.js lights cost every pixel on the screen and there are dozens of lamps and cars. Instead a short list of the
// nearest ones (uWP, uWD, uWC: place, direction, colour) is worked out on the processor for each view, and one small loop added to
// three's own shader chunks shines them on everything that takes light at all: road, houses, trees, people and cars alike.
import { LOOKS } from './conditions.js';

export const NL = 14;   // the most lights at once (fewer on the lower tiers)
const LIGHT_PARS = `
uniform vec4 uWP[${NL}]; uniform vec4 uWD[${NL}]; uniform vec3 uWC[${NL}];
// a light: uWP place and reach; uWD.w 0 = a street lamp (shines down), 1 = headlights (uWD.xyz: the way they point), 2 = a glow (tail lamps)
float wxOne(int i, vec3 P, out vec3 L) {
  vec4 p = uWP[i], q = uWD[i]; L = p.xyz - P; float d = length(L); if (d > p.w) { L = vec3(0.0, 1.0, 0.0); return 0.0; }
  float f = 1.0 - d / p.w;
  if (q.w > 0.5 && q.w < 1.5) {   // dipped headlights: a hot middle, a wide spill, nothing much above the line of the lamps
    float al = dot(-L, q.xyz), a = (L.z * q.x - L.x * q.z) / max(al, 1.0), up = -L.y - al * q.y;
    f = al < 0.0 ? 0.0 : (0.55 * exp(-a * a * 5.5) + 1.1 * exp(-a * a * 42.0)) * smoothstep(6.0, 70.0, al) * f * (0.35 + 0.65 * exp(-al / 420.0)) * (0.16 + 0.84 * (1.0 - smoothstep(2.0, 26.0 + al * 0.03, up)));
  } else if (q.w < 0.5) f = f * f * (0.25 + 0.75 * smoothstep(0.05, 0.6, L.y / max(d, 1.0)));
  else f = f * f;
  L /= max(d, 0.001); return f;
}
vec3 wxLights(vec3 P, vec3 N) {
  vec3 s = vec3(0.0), L;
  for (int i = 0; i < ${NL}; i++) { if (uWP[i].w <= 0.0) break; float f = wxOne(i, P, L); if (f > 0.0) s += uWC[i] * f * (0.3 + 0.7 * max(dot(N, L), 0.0)); }
  return s;
}`;
const WET_PARS = `
uniform vec4 uWet; uniform vec3 uWSky[3];   // uWet: how wet, the time, how much the road mirrors, the lightning
float wxH(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float wxN(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(wxH(i), wxH(i + vec2(1, 0)), f.x), mix(wxH(i + vec2(0, 1)), wxH(i + vec2(1, 1)), f.x), f.y); }`;

export function makeWeather(o) {
  const { THREE, scene, renderer, COND, REAL, SUN_DIR, HORIZON, hemi, sun, groundH, CALM, mountain } = o;
  const WET = COND.wet, NIGHT = COND.night, STORM = COND.wind > 0, K = LOOKS[COND.id], ct = !REAL;
  const lin = h => new THREE.Color(h), clamp = (v, a, b) => v < a ? a : v > b ? b : v;
  // ---- light and air
  SUN_DIR.set(...K.sun).normalize(); HORIZON.set(K.haze); scene.fog.color.set(K.haze);
  scene.fog.near = K.fog[0] * (mountain ? 1.25 : 1); scene.fog.far = K.fog[1] * (mountain ? 1.3 : 1);
  sun.color.set(K.light); sun.intensity = ct ? K.ct.power : K.power; hemi.color.set(K.shade); hemi.groundColor.set(K.bounce); hemi.intensity = ct ? K.ct.fill : K.fill;
  renderer.toneMappingExposure = ct ? K.ct.exp : K.exp;
  const hemi0 = hemi.intensity;

  // ---- three's own shaders: the light loop, the wet, and (materials with the WETROAD define) a mirror of the sky and the lamps
  const UP = { value: new Float32Array(NL * 4) }, UD = { value: new Float32Array(NL * 4) }, UC = { value: new Float32Array(NL * 3) };
  const wetF = new Float32Array(4), skyF = new Float32Array([...lin(K.haze).toArray(), ...lin(K.mid).toArray(), ...lin(K.cloud[1]).toArray()]);
  // (typed arrays aren't copied when three makes a material's own uniforms, so one set here drives every material)
  for (const s of ['lambert', 'standard', 'physical', 'phong']) Object.assign(THREE.ShaderLib[s].uniforms, { uWP: UP, uWD: UD, uWC: UC, uWet: { value: wetF }, uWSky: { value: skyF } });
  wetF[0] = WET; wetF[2] = 1;
  const C = THREE.ShaderChunk;
  C.lights_pars_begin += LIGHT_PARS + WET_PARS;
  C.lights_fragment_end += `
  vec3 wxP = cameraPosition - (vec4(vViewPosition, 0.0) * viewMatrix).xyz, wxNw = normalize((vec4(normal, 0.0) * viewMatrix).xyz);
  reflectedLight.directDiffuse += wxLights(wxP, wxNw) * diffuseColor.rgb;
  { float w = 1.0 - uWet.x * (0.14 + 0.3 * max(wxNw.y, 0.0)); reflectedLight.directDiffuse *= w; reflectedLight.indirectDiffuse *= w; }`;
  C.opaque_fragment = `
  #ifdef WETROAD
  {
    vec3 V = normalize(cameraPosition - wxP); float dist = length(cameraPosition - wxP);
    float pud = smoothstep(0.42, 0.68, wxN(wxP.xz / 105.0) * 0.65 + wxN(wxP.xz / 31.0 + 7.0) * 0.35);   // where the water lies
    vec2 rp = vec2(wxN(wxP.xz * 0.45 + uWet.y * 3.1), wxN(wxP.zx * 0.45 - uWet.y * 2.7)) - 0.5;           // stippled by the drops, less so far off
    vec3 n = normalize(wxNw + vec3(rp.x, 0.0, rp.y) * mix(0.34, 0.1, pud) * (1.0 - smoothstep(300.0, 1400.0, dist)));
    vec3 Rf = reflect(-V, n); Rf.y = abs(Rf.y); float c5 = 1.0 - max(dot(n, V), 0.0); c5 = c5 * c5 * c5 * c5 * c5;
    float fr = (0.03 + 0.97 * c5) * mix(0.5, 1.0, pud) * uWet.x;
    // the sky in it, with the dark line of hedges and hills along the bottom
    vec3 sk = mix(uWSky[0], uWSky[1], smoothstep(0.05, 0.5, Rf.y)); sk = mix(sk, uWSky[2], (wxN(Rf.xz * 3.0 / (Rf.y + 0.3)) - 0.35) * 0.7 * smoothstep(0.05, 0.3, Rf.y));
    sk *= mix(0.5, 1.0, smoothstep(0.02, 0.16, Rf.y)); sk += uWet.w * vec3(0.5, 0.55, 0.7);
    outgoingLight = mix(outgoingLight * mix(1.0, 0.62, pud * uWet.x), sk, min(fr, 0.85));
    // lamps in it: long streaks towards you, as they are on a wet road
    vec3 L; for (int i = 0; i < ${NL}; i++) {
      if (uWP[i].w <= 0.0) break; vec3 D = uWP[i].xyz - wxP; float d = length(D); if (d > uWP[i].w * 1.6) continue; D /= max(d, 1.0);
      float side = dot(normalize(Rf.xz + 1e-4), normalize(D.xz + 1e-4)), dy = Rf.y - D.y;
      float face = uWD[i].w < 0.5 ? 1.0 : uWD[i].w < 1.5 ? smoothstep(0.1, 0.8, dot(uWD[i].xyz, V)) : 1.0;
      outgoingLight += uWC[i] * face * smoothstep(0.93, 1.0, side) * smoothstep(0.93, 1.0, side) * exp(-dy * dy * 14.0) * (0.12 + 1.6 * fr) * (1.0 - d / (uWP[i].w * 1.6)) * uWet.x;
    }
  }
  #endif
  ` + C.opaque_fragment;

  // ---- the sky: overcast or starry, with a moon where the shadows come from
  function sky(m) {
    Object.assign(m.uniforms, { uStars: { value: COND.id === 'night' ? 1 : 0 }, uCover: { value: new THREE.Vector2(...(WET ? [0.12, 0.5] : [0.5, 0.86])) }, uFlash: uFlash });
    for (const [k, v] of [['uTop', K.top], ['uMid', K.mid], ['uCl0', K.cloud[0]], ['uCl1', K.cloud[1]], ['uGlow', K.glow]]) m.uniforms[k].value.set(v);
    m.uniforms.uGround.value.set(K.bounce); m.uniforms.uSun.value.set(COND.id === 'night' ? '#cfdcff' : '#000000');
    m.fragmentShader = `
  uniform vec3 uTop, uMid, uHor, uGround, uSun, uGlow, uCl0, uCl1; uniform vec3 uSunDir; uniform float uTime, uClouds, uStars, uFlash; uniform vec2 uCover;
  varying vec3 vDir;
  float h(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
  float h3(vec3 p) { p = fract(p * 0.1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
  float n(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
  float fbm(vec2 p) { float v = 0.0, a = 0.5; for (int k = 0; k < 4; k++) { v += a * n(p); p = p * 2.03 + 17.0; a *= 0.5; } return v; }
  void main() {
    vec3 d = normalize(vDir); float y = d.y, sd = max(dot(d, uSunDir), 0.0);
    vec3 c = y > 0.0 ? mix(uHor, uMid, smoothstep(0.0, 0.2, y)) : mix(uHor, uGround, smoothstep(0.0, -0.08, y));
    c = mix(c, uTop, smoothstep(0.14, 0.9, y)); c = mix(c, uGlow, pow(sd, 3.0) * 0.6 * exp(-max(y, 0.0) * 3.0));
    float cl = 0.0, lit = 0.0;
    if (uClouds > 0.5 && y > 0.0) {
      vec2 p = d.xz / (y + 0.14) * 1.5 + vec2(uTime * 0.012, uTime * 0.005); float f = fbm(p);
      cl = smoothstep(uCover.x, uCover.y, f) * smoothstep(0.0, 0.1, y); lit = smoothstep(0.25, 0.8, fbm(p * 1.8 + 3.0) * 0.7 + 0.3 * f + pow(sd, 8.0) * 0.6);
      if (uStars > 0.5) {   // stars, and the Milky Way if you squint
        vec3 g = d * 150.0, id = floor(g); float r = h3(id), s = smoothstep(0.42, 0.05, length(fract(g) - 0.5)) * step(0.985, r);
        float band = exp(-pow(dot(d, normalize(vec3(0.45, 0.5, -0.74))) * 4.0, 2.0));
        c += (s * (0.35 + 1.6 * h3(id + 7.0)) * mix(vec3(0.75, 0.85, 1.0), vec3(1.0, 0.86, 0.7), h3(id + 3.0)) + band * vec3(0.03, 0.035, 0.055) * fbm(d.xz * 9.0 + d.y * 6.0)) * smoothstep(0.02, 0.3, y) * (1.0 - cl);
        vec3 mu = normalize(cross(uSunDir, vec3(0.0, 1.0, 0.0))), mv = cross(mu, uSunDir); vec2 q = vec2(dot(d, mu), dot(d, mv)) / 0.034;
        float disc = smoothstep(1.0, 0.94, length(q)) * step(0.0, dot(d, uSunDir)), sea = fbm(q * 1.4 + 4.0);
        c = mix(c, vec3(1.25, 1.28, 1.2) * (0.62 + 0.55 * smoothstep(0.62, 0.36, sea)), disc * (1.0 - cl * 0.75));
        c += uSun * (pow(sd, 260.0) * 0.22 + pow(sd, 22.0) * 0.07) * (0.6 + 0.6 * lit);
      }
      c = mix(c, mix(uCl0, uCl1, lit), cl * 0.94);
    }
    c += uFlash * vec3(0.55, 0.6, 0.8) * (0.25 + 0.9 * lit) * smoothstep(-0.05, 0.25, y);   // (lightning is up behind the cloud, not in it)
    gl_FragColor = vec4(c, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;
    return m;
  }
  const uFlash = { value: 0 };
  // the far hills: into the same air
  function hills(mesh) {
    const air = lin(K.haze), dark = NIGHT ? 0.05 + 0.1 * (1 - NIGHT) : 0.55, mix = WET ? 0.72 : REAL ? 0.25 : 0.55;
    const c = mesh.geometry.attributes.color, q = new THREE.Color();
    for (let i = 0; i < c.count; i++) { q.fromBufferAttribute(c, i); if (!REAL || WET) q.multiplyScalar(dark).lerp(air, mix); else q.lerp(lin('#121c33'), 0.45); c.setXYZ(i, q.r, q.g, q.b); }
  }

  // ---- which roads shine, and once the world is built, which windows are lit
  function road(m) { if (WET) { m.defines = Object.assign({}, m.defines, { WETROAD: 1 }); m.needsUpdate = true; } }
  function built() { if (!NIGHT) return; scene.environmentIntensity = 0.55; for (const m of scene.children.slice()) if (m.name === 'real-open' || m.name === 'old-houses') litWindows(m); }
  // about half the windows are lit. Each flat window is a quad of its own: aLit = 0, or which light is on behind it
  const litDone = new Set();
  function litWindows(mesh) {
    const g = mesh.geometry, p = g.attributes.position, u = g.attributes.uv, c = g.attributes.color, sheet = mesh.name === 'real-open', idx = g.index;
    const a = new Float32Array(p.count), n = idx ? idx.count : p.count, at = k => idx ? idx.getX(k) : k, win = lin('#2b3a4a');
    for (let k = 0; k + 5 < n; k += 3) {
      const v = [0, 1, 2, 3, 4, 5].map(j => at(k + j)); let x = 0, z = 0, y = 0; for (const i of v) { x += p.getX(i) / 6; y += p.getY(i) / 6; z += p.getZ(i) / 6; }
      if (sheet) { let mu = 0, mv = 0; for (const i of v) { mu += u.getX(i) / 6; mv += u.getY(i) / 6; } const cell = Math.floor(mu * 4) + (mv < 0.5 ? 4 : 0); if (cell === 5 || cell === 7) { k += 3; continue; } }   // (not the doors)
      else if (Math.abs(c.getX(v[0]) - win.r) + Math.abs(c.getY(v[0]) - win.g) + Math.abs(c.getZ(v[0]) - win.b) > 0.004) continue;
      const r = o.hash(Math.round(x), Math.round(z) + Math.round(y) * 7), s = !sheet || r < 0.55 ? 1 + r : 0; for (const i of v) a[i] = s; k += 3;   // (a quad: two triangles)
    }
    g.setAttribute('aLit', new THREE.BufferAttribute(a, 1));
    const m = mesh.material; if (litDone.has(m)) return; litDone.add(m);
    const old = m.onBeforeCompile, key = m.customProgramCacheKey?.() || '';
    m.onBeforeCompile = sh => {
      old?.call(m, sh);
      sh.vertexShader = 'attribute float aLit; varying float vLit;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vLit = aLit;');
      sh.fragmentShader = 'varying float vLit;\n' + sh.fragmentShader.replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
      if (vLit > 0.5) {
        float r = vLit - 1.0, on = 1.0;
        ${sheet ? 'on = 1.0 - smoothstep(0.42, 0.62, dot(diffuseColor.rgb, vec3(0.333)));' : `
        // Sea Point's flats: long strips of glass, a room every few metres, each lit or not
        vec3 T0 = normalize(vec3(wxNw.z, 0.0, -wxNw.x) + 1e-5); float s = dot(wxP, T0) / 38.0, cell = floor(s), lv = floor(wxP.y / 17.0), e = fract(s);
        r = wxH(vec2(cell + floor(vLit * 977.0), lv * 3.0)); on = step(0.52, r) * step(0.05, e) * step(e, 0.95) * (0.72 + 0.28 * smoothstep(0.1, 0.5, abs(e - 0.5) * 2.0)); r = fract(r * 7.3);`}
        vec3 wm = r < 0.12 ? vec3(0.45, 0.62, 1.0) : mix(vec3(1.0, 0.62, 0.28), vec3(1.0, 0.8, 0.5), r);   // (a telly in the odd one)
        totalEmissiveRadiance += wm * on * ${(0.95 * NIGHT).toFixed(2)};
      }`);
    };
    m.customProgramCacheKey = () => key + 'lit' + sheet; m.needsUpdate = true;
  }

  // ---- lamps you look straight at: a soft glow over each street lamp, headlight and tail lamp (one draw)
  let lamps = [], glow = null, nStatic = 0; const GMAX = 1400, gp = new Float32Array(GMAX * 3), gc = new Float32Array(GMAX * 4), gd = new Float32Array(GMAX * 3);
  function setLamps(list, head) {   // list: [x, y, angle] of the street lamps, head: [out along the arm, up]
    lamps = list.map(([x, y, a]) => ({ x: x + Math.cos(a) * head[0], y: groundH(x, y) + head[1], z: y + Math.sin(a) * head[0] }));
  }
  const col3 = { lamp: ct ? [1.0, 0.86, 0.62] : [1.0, 0.72, 0.38], head: ct ? [1.0, 0.84, 0.58] : [1.0, 0.95, 0.84], tail: [1.0, 0.07, 0.03] };
  function put(i, x, y, z, c, size, dx = 0, dz = 0) { gp[i * 3] = x; gp[i * 3 + 1] = y; gp[i * 3 + 2] = z; gc.set(c, i * 4); gc[i * 4 + 3] = size; gd[i * 3] = dx; gd[i * 3 + 1] = dz; gd[i * 3 + 2] = dx || dz ? 1 : 0; }
  const uView = { value: new THREE.Vector2(600, 1) }, fogU = { uFogC: { value: scene.fog.color }, uFogR: { value: new THREE.Vector2(scene.fog.near, scene.fog.far) } };
  if (NIGHT) {
    const g = new THREE.BufferGeometry(); for (const [k, a, n] of [['position', gp, 3], ['aC', gc, 4], ['aD', gd, 3]]) g.setAttribute(k, new THREE.BufferAttribute(a, n).setUsage(THREE.DynamicDrawUsage));
    glow = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uView, ...fogU },
      vertexShader: `attribute vec4 aC; attribute vec3 aD; varying vec3 vC; uniform vec2 uView, uFogR;
        void main() { vec4 mv = modelViewMatrix * vec4(position, 1.0); float d = -mv.z; vec3 toC = normalize(cameraPosition - position); float f = aD.z > 0.5 ? smoothstep(-0.05, 0.8, dot(toC.xz, aD.xy)) : 1.0;
          vC = aC.rgb * f * exp(-d / (uFogR.y * 0.55)); mv.xyz *= 1.0 - min(9.0 / max(d, 1.0), 0.5); gl_Position = projectionMatrix * mv; gl_PointSize = f < 0.01 ? 0.0 : clamp(aC.w * uView.x / max(d, 1.0) * (0.75 + 0.25 * f) + 1.5, 2.0, 220.0); }`,
      fragmentShader: `varying vec3 vC; void main() { float r = length(gl_PointCoord - 0.5) * 2.0; if (r > 1.0) discard; float k = pow(1.0 - r, 2.6); gl_FragColor = vec4(vC * (k * 0.55 + smoothstep(0.2, 0.05, r) * 1.3), 1.0);
        #include <colorspace_fragment>
      }` }));
    glow.frustumCulled = false; glow.renderOrder = 210; scene.add(glow);
  }

  // ---- rain: streaks and splashes in one instanced draw. The drops fill a box that goes round with the camera
  const RN = 3600; let rain = null; const uR = { uOff: { value: new THREE.Vector3() }, uCam: { value: new THREE.Vector3() }, uMid: { value: new THREE.Vector3() }, uVel: { value: new THREE.Vector3() }, uPl: { value: new THREE.Vector4() }, uPlC: { value: new THREE.Vector2() },
    uTime: { value: 0 }, uCol: { value: new THREE.Color(...(NIGHT ? [0.26, 0.31, 0.4] : [0.72, 0.76, 0.8])) }, uWP: UP, uWD: UD, uWC: UC, uView };
  const quad = () => { const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-0.5, 0, 0, 0.5, 0, 0, 0.5, 1, 0, -0.5, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]); return g; };
  if (WET) {
    const g = quad(), r = new Float32Array(RN * 4); for (let i = 0; i < r.length; i++) r[i] = o.hash(i, 9071); g.setAttribute('aR', new THREE.InstancedBufferAttribute(r, 4)); g.instanceCount = RN;
    rain = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: uR,
      vertexShader: LIGHT_PARS + `attribute vec4 aR; uniform vec3 uOff, uCam, uMid, uVel, uCol; uniform vec4 uPl; uniform vec2 uPlC, uView; uniform float uTime; varying vec4 vC; varying vec2 vU;
        const vec3 B = vec3(1000.0, 560.0, 1000.0); float h(float a) { return fract(sin(a * 91.7) * 43758.5453); }
        void main() {
          vU = vec2(position.x * 2.0, position.y); vec3 p; float a;
          if (aR.w > 0.3) {   // a drop, drawn out along the way it seems to go past
            p = mod(aR.xyz * B + uOff - uMid, B) - B * 0.5 + uMid; vec3 dir = normalize(uVel), toC = uCam - p; float d = length(toC);
            vec3 sd = normalize(cross(dir, toC)); float w = max(0.42, d * 1.15 / uView.x);
            a = 0.42 * smoothstep(25.0, 90.0, d) * (1.0 - smoothstep(330.0, 500.0, d)); a *= min(1.0, 0.7 * uView.x / d / 1.15 + 0.25);
            p += sd * position.x * w + dir * position.y * (17.0 + 15.0 * aR.w);
          } else {   // a splash on the road: a little crown that opens and is gone
            float t = uTime * 2.6 + aR.x * 9.0, k = floor(t), f = fract(t); vec2 q = vec2(h(aR.y + k * 0.013), h(aR.z + k * 0.017)) - 0.5; q = uPlC + q * 620.0;
            p = vec3(q.x, uPl.x + uPl.y * (q.x - uPlC.x) + uPl.z * (q.y - uPlC.y) + 0.8, q.y); vec3 toC = uCam - p; float d = length(toC); vec3 sd = normalize(cross(vec3(0.0, 1.0, 0.0), toC));
            p += sd * position.x * (2.5 + 6.0 * f) + vec3(0.0, position.y * (3.6 - 2.2 * f), 0.0); a = 0.6 * (1.0 - f) * (1.0 - smoothstep(200.0, 420.0, d)); vU.x += 3.0;
          }
          vC = vec4(uCol + min(wxLights(p, vec3(0.0, 1.0, 0.0)), vec3(3.0)) * 0.55, a); gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
        }`,
      fragmentShader: `varying vec4 vC; varying vec2 vU; void main() { float a = vC.a; if (vU.x > 1.5) { float x = vU.x - 3.0; a *= smoothstep(0.35, 0.0, abs(length(vec2(x, vU.y)) - 0.7)); } else a *= (1.0 - abs(vU.x)) * smoothstep(0.0, 0.5, vU.y) * smoothstep(1.0, 0.8, vU.y);
        gl_FragColor = vec4(vC.rgb, a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` }));
    rain.frustumCulled = false; rain.renderOrder = 220; scene.add(rain);
  }
  // spray off the wheels: soft puffs, moved on the processor, drawn in one go and lit like everything else
  const SN = 260; let spray = null, sAt = 0; const sp = new Float32Array(SN * 4), sa = new Float32Array(SN), sv = Array.from({ length: SN }, () => ({ t: 0, T: 1, vx: 0, vy: 0, vz: 0, s: 0, k: 0 }));
  if (WET) {
    const g = quad(); g.setAttribute('aP', new THREE.InstancedBufferAttribute(sp, 4).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('aA', new THREE.InstancedBufferAttribute(sa, 1).setUsage(THREE.DynamicDrawUsage)); g.instanceCount = SN;
    spray = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uCol: { value: new THREE.Color(...(NIGHT ? [0.13, 0.16, 0.2] : [0.5, 0.54, 0.58])) }, uWP: UP, uWD: UD, uWC: UC, ...fogU },
      vertexShader: LIGHT_PARS + `attribute vec4 aP; attribute float aA; uniform vec3 uCol; varying vec4 vC; varying vec2 vU; varying float vD;
        void main() { vU = vec2(position.x * 2.0, position.y * 2.0 - 1.0); vec4 mv = viewMatrix * vec4(aP.xyz, 1.0); mv.xy += vU * aP.w; vD = -mv.z; vC = vec4(uCol + min(wxLights(aP.xyz, vec3(0.0, 1.0, 0.0)), vec3(2.0)) * 0.4, aA * smoothstep(60.0, 140.0, vD)); gl_Position = projectionMatrix * mv; }`,
      fragmentShader: `varying vec4 vC; varying vec2 vU; varying float vD; uniform vec3 uFogC; uniform vec2 uFogR; void main() { float r = dot(vU, vU); if (r > 1.0 || vC.a < 0.004) discard; float a = (1.0 - r); gl_FragColor = vec4(mix(vC.rgb, uFogC, smoothstep(uFogR.x, uFogR.y, vD)), vC.a * a * a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` }));
    spray.frustumCulled = false; spray.renderOrder = 205; scene.add(spray);
  }
  const V3 = new THREE.Vector3(), last = [];
  function emit(c, dt) {
    const v = Math.hypot(c.vx, c.vy); if (v < 150 || c.sunk > 0) return;
    c.sprayN = Math.min(3, (c.sprayN || 0) + dt * Math.min(1, (v - 130) / 420) * 34);
    for (; c.sprayN >= 1; c.sprayN--) {
      const q = sv[sAt], i = sAt; sAt = (sAt + 1) % SN; const s = Math.random() < 0.5 ? -1 : 1, ca = Math.cos(c.angle), sn = Math.sin(c.angle), b = -c.len * 0.4;
      const x = c.x + ca * b - sn * s * c.wid * 0.36, y = c.y + sn * b + ca * s * c.wid * 0.36; sp[i * 4] = x; sp[i * 4 + 1] = groundH(x, y) + 5; sp[i * 4 + 2] = y; sp[i * 4 + 3] = 5;
      const kv = 0.28 + Math.random() * 0.2; Object.assign(q, { t: 0, T: 0.55 + Math.random() * 0.45, vx: c.vx * kv - sn * s * 22, vy: c.vy * kv + ca * s * 22, vz: 22 + Math.random() * 34, s: 5, k: Math.min(1, v / 600) });
    }
  }
  // ---- once a frame: the clock, the lightning, the spray and every lamp's glow
  let time = 0, flT = 6 + Math.random() * 6, flA = 0, flV = 0, boom = 0, snd = null; const plan = [];
  function frame(dt, cars, humans, live, wind) {
    if (dt > 0) time += dt; wetF[1] = time % 997; uR.uTime.value = time % 997;
    if (STORM && !CALM) {   // one soft flash every ten to twenty-five seconds, up in a tenth of a second and slowly away: nothing that flickers
      flT -= dt; if (flT <= 0) { flT = 10 + Math.random() * 15; flA = 0.55 + Math.random() * 0.45; boom = 1.1 + Math.random() * 2.4; }
      flA = Math.max(0, flA - dt * (0.75)); flV += (flA * flA - flV) * Math.min(1, dt * 9); uFlash.value = flV; wetF[3] = flV * 0.5; hemi.intensity = hemi0 * (1 + flV * 2.6);
      if (boom > 0 && (boom -= dt) <= 0) snd?.thunder();
    }
    if (rain) { const wx = wind ? wind.x * 210 + 60 : 40, wz = wind ? wind.y * 210 + 40 : 25, O = uR.uOff.value; plan.wx = wx; plan.wz = wz; O.set((O.x + wx * dt) % 1000, (O.y - 1050 * dt) % 560, (O.z + wz * dt) % 1000); }
    if (spray) {
      if (live) for (const c of cars) emit(c, dt);
      for (let i = 0; i < SN; i++) { const q = sv[i]; q.t += dt; const u = q.t / q.T; if (u >= 1) { sa[i] = 0; sp[i * 4 + 3] = 0; continue; } const k = 1 - 2.2 * dt; q.vx *= k; q.vy *= k; q.vz -= 50 * dt; sp[i * 4] += q.vx * dt; sp[i * 4 + 1] += q.vz * dt; sp[i * 4 + 2] += q.vy * dt; sp[i * 4 + 3] = 5 + 27 * Math.sqrt(u) * (0.6 + 0.4 * q.k); sa[i] = 0.42 * (1 - u) * q.k; }
      spray.geometry.attributes.aP.needsUpdate = spray.geometry.attributes.aA.needsUpdate = true;
    }
    if (glow) {
      let n = 0; for (const l of lamps) if (n < GMAX - 200) put(n++, l.x, l.y - 1, l.z, col3.lamp, WET ? 34 : 24);
      for (const c of cars) { if (c.sunk > 0 || n > GMAX - 8) continue; const ca = Math.cos(c.angle), sn = Math.sin(c.angle), g = c.z ?? groundH(c.x, c.y), tall = c.type === 'tractor' || c.type === 'silage' ? 24 : 14.5, wd = c.wid * 0.31;
        const rise = (groundH(c.x + ca * 22, c.y + sn * 22) - groundH(c.x - ca * 22, c.y - sn * 22)) / 44, br = c.braking ? 1.35 : 0.5;
        for (const s of [-1, 1]) { const f = c.len * 0.5, x = c.x - sn * s * wd, z = c.y + ca * s * wd;
          put(n++, x + ca * f, g + tall + rise * f, z + sn * f, col3.head, 22, ca, sn);
          put(n++, x - ca * f, g + tall + 2 - rise * f, z - sn * f, col3.tail.map(v => v * br), c.braking ? 17 : 11, -ca, -sn); } }
      glow.geometry.setDrawRange(0, n); for (const k of ['position', 'aC', 'aD']) glow.geometry.attributes[k].needsUpdate = true;
    }
    snd?.frame(live, wind ? wind.g : 0);
  }
  // ---- for each view, just before it is drawn: the lights that matter there, and the rain around that camera
  const LIM = [6, 10, NL], reach = [900, 1250, 1500];
  function view(cam, car, cars, humans, ql, vh) {
    uView.value.set(vh / 2 / Math.tan(cam.fov * Math.PI / 360) * renderer.getPixelRatio(), 1);
    const P = UP.value, D = UD.value, C = UC.value, max = LIM[ql]; let n = 0;
    const add = (x, y, z, r, dx, dy, dz, kind, c, k) => { if (n >= max || k < 0.02) return; P[n * 4] = x; P[n * 4 + 1] = y; P[n * 4 + 2] = z; P[n * 4 + 3] = r; D[n * 4] = dx; D[n * 4 + 1] = dy; D[n * 4 + 2] = dz; D[n * 4 + 3] = kind; C[n * 3] = c[0] * k; C[n * 3 + 1] = c[1] * k; C[n * 3 + 2] = c[2] * k; n++; };
    if (NIGHT) {
      const beam = (c, k) => { const ca = Math.cos(c.angle), sn = Math.sin(c.angle), f = c.len * 0.42, rise = (groundH(c.x + ca * 30, c.y + sn * 30) - groundH(c.x - ca * 30, c.y - sn * 30)) / 60; add(c.x + ca * f, (c.z ?? groundH(c.x, c.y)) + 16 + rise * f, c.y + sn * f, c.player ? reach[ql] : 760, ca, rise, sn, 1, col3.head, k); };
      const tail = (c, k) => { const ca = Math.cos(c.angle), sn = Math.sin(c.angle), f = c.len * 0.62; add(c.x - ca * f, (c.z ?? 0) + 13, c.y - sn * f, c.braking ? 150 : 95, -ca, 0, -sn, 2, col3.tail, k * (c.braking ? 1.5 : 0.55)); };
      for (const h of humans) if (h === car || Math.hypot(h.x - car.x, h.y - car.y) < 1900) { beam(h, 3.3 * (0.75 + 0.25 * NIGHT)); tail(h, 1); }
      cam.getWorldDirection(V3); const fx = car.x + V3.x * 330, fz = car.y + V3.z * 330, near = [];
      for (const c of cars) if (!humans.includes(c) && !(c.sunk > 0)) near.push([Math.hypot(c.x - fx, c.y - fz) - 60, c, 1]);
      for (const l of lamps) near.push([Math.hypot(l.x - fx, l.z - fz), l, 0]);
      near.sort((a, b) => a[0] - b[0]);
      for (const [d, l, isCar] of near) { if (d > 1500 || n >= max) break; const k = 1 - clamp((d - 900) / 600, 0, 1); if (isCar) { beam(l, 2.2 * k); if (d < 500) tail(l, k); } else add(l.x, l.y, l.z, 330, 0, -1, 0, 0, col3.lamp, 2.7 * k * (0.7 + 0.3 * NIGHT)); }
    }
    if (n < NL) P[n * 4 + 3] = 0;
    if (rain) {
      cam.getWorldDirection(V3); const c = cam.position, i = humans.indexOf(car), O = last[i] || (last[i] = { x: car.vx, y: car.vy }); O.x += (car.vx - O.x) * 0.2; O.y += (car.vy - O.y) * 0.2;
      uR.uCam.value.copy(c); uR.uMid.value.set(c.x + V3.x * 330, c.y + 60, c.z + V3.z * 330); uR.uVel.value.set(plan.wx - O.x * 0.55, -1050, plan.wz - O.y * 0.55);
      const X = car.x + V3.x * 130, Z = car.y + V3.z * 130, h = groundH(X, Z); uR.uPlC.value.set(X, Z); uR.uPl.value.set(h, (groundH(X + 90, Z) - groundH(X - 90, Z)) / 180, (groundH(X, Z + 90) - groundH(X, Z - 90)) / 180, 0);
      rain.geometry.instanceCount = [1200, 2300, RN][ql]; for (const m of [rain, spray]) m.material.uniformsNeedUpdate = true;
    }
    if (glow) glow.material.uniformsNeedUpdate = true;
  }
  // how lit a spot is (for the flat drawings of people, which take no light of their own)
  const L3 = [0, 0, 0];
  function at(x, y) {
    L3[0] = NIGHT ? 0.2 : 0.72; L3[1] = NIGHT ? 0.25 : 0.75; L3[2] = NIGHT ? 0.36 : 0.8; const P = UP.value, D = UD.value, C = UC.value;
    for (let i = 0; i < NL && P[i * 4 + 3] > 0; i++) { const dx = x - P[i * 4], dz = y - P[i * 4 + 2], d = Math.hypot(dx, dz), r = P[i * 4 + 3]; if (d > r) continue; let f = (1 - d / r);
      if (D[i * 4 + 3] === 1) { const al = dx * D[i * 4] + dz * D[i * 4 + 2], a = (dz * D[i * 4] - dx * D[i * 4 + 2]) / Math.max(al, 1); f = al < 0 ? 0 : f * Math.exp(-a * a * 9) * 0.5; } else f *= f * 0.7;
      for (let k = 0; k < 3; k++) L3[k] = Math.min(1.1, L3[k] + C[i * 3 + k] * f); }
    return L3;
  }

  // ---- sounds: rain on the roof, the wind getting up, thunder a good way off. All made from one bit of noise
  function sound(AC, out) {
    if (snd || !AC || (!WET && !STORM)) return;
    const len = AC.sampleRate * 3, buf = AC.createBuffer(1, len, AC.sampleRate), d = buf.getChannelData(0); let b = 0; const br = new Float32Array(len);
    for (let i = 0; i < len; i++) { const w = Math.random() * 2 - 1; d[i] = w; b = (b + 0.02 * w) / 1.02; br[i] = b * 3.5; }
    for (let i = 0; i < 4000; i++) { const k = i / 4000; d[i] = d[i] * k + d[len - 4000 + i] * (1 - k); br[i] = br[i] * k + br[len - 4000 + i] * (1 - k); }   // (no click where it goes round)
    const brown = AC.createBuffer(1, len, AC.sampleRate); brown.getChannelData(0).set(br);
    const loop = (bf, type, f, q) => { const s = AC.createBufferSource(), l = AC.createBiquadFilter(), g = AC.createGain(); s.buffer = bf; s.loop = true; s.loopEnd = (len - 4000) / AC.sampleRate; l.type = type; l.frequency.value = f; l.Q.value = q; g.gain.value = 0; s.connect(l); l.connect(g); g.connect(out); s.start(); return { g: g.gain, f: l.frequency }; };
    const hiss = loop(buf, 'highpass', 2600, 0.3), roof = loop(buf, 'bandpass', 620, 0.6), wd = loop(brown, 'bandpass', 420, 1.6);
    snd = {
      frame(on, g) { const t = AC.currentTime; hiss.g.setTargetAtTime(on ? 0.035 : 0, t, 0.4); roof.g.setTargetAtTime(on ? 0.05 : 0, t, 0.4); wd.g.setTargetAtTime(on && STORM ? 0.1 + 0.5 * g : 0, t, 0.25); wd.f.setTargetAtTime(330 + 420 * g, t, 0.3); },
      thunder() { const t = AC.currentTime, s = AC.createBufferSource(), l = AC.createBiquadFilter(), g = AC.createGain(); s.buffer = brown; s.playbackRate.value = 0.6; l.type = 'lowpass'; l.frequency.setValueAtTime(420, t); l.frequency.exponentialRampToValueAtTime(90, t + 3.6);
        g.gain.setValueAtTime(0.0001, t); for (const [a, v] of [[0.12, 0.9], [0.5, 0.4], [0.8, 0.75], [1.5, 0.35], [2.0, 0.45], [4.2, 0.0001]]) g.gain.exponentialRampToValueAtTime(v, t + a); s.connect(l); l.connect(g); g.connect(out); s.start(t); s.stop(t + 4.3); },
    };
  }
  return { sky, hills, road, built, setLamps, frame, view, at, sound, wet: WET, night: NIGHT, get flash() { return flV; }, get lights() { let n = 0; while (n < NL && UP.value[n * 4 + 3] > 0) n++; return n; }, flashNow() { flT = 0; } };
}
