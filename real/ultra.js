// The ultra graphics tier: high, plus a finished picture (real/ultra-post.js), real grass (real/ultra-grass.js), crisp and soft
// shadows, relief on the ground, moving water, a glossy road when it's wet, better clouds and live reflections on the cars.
// For desktops with a proper graphics card; auto never picks it. index.html loads this the first time ultra is chosen, so the
// other tiers never run any of it, and turning ultra off puts every material, light and target back as it was.
//
// How the shaders are changed: switching ultra on adds a second sunlight that gives no light and only draws a tight, sharp shadow
// map round the player's car. Two shadowed suns is what the shared shader code tests for (NUM_DIR_LIGHT_SHADOWS > 1), so every lit
// material picks up ultra's shadows by itself, and builds the plain version again when that light goes. Single materials (ground, water,
// cars, sky) are changed through patch(), which adds nothing while ultra is off.
//
// The sun, the sky's colours and the haze are read from the live scene every frame. set({ wet, night }) takes 0..1 for each:
// wet makes the hard ground dark and glossy with puddles; night dims the sunbeams and lets lamps glow more.
import { createPost, SKY_GLSL } from './ultra-post.js';
import { createGrass } from './ultra-grass.js';

const NEAR_EXT = 300, NEAR_MAP = 2048, FAR_MAP = 4096;

export async function createUltra(H) {
  const { THREE, renderer, scene, sun, sky, water, groundH, calm = false } = H, C = THREE.ShaderChunk, su = sky.material.uniforms, sea = H.THEME.sea, big = sea || H.THEME.mountain;
  let on = false, wet = 0, night = 0, frameNo = 0, seen = null;
  // photo textures for the relief. Cape Town doesn't load them for the other tiers, so ultra does it here
  const photo = H.photo; for (const n of ['tarmac', 'grass', 'paving']) if (!photo[n]) { const t = photo[n] = await new THREE.TextureLoader().loadAsync(new URL(`./tex/${n}.webp`, import.meta.url).href); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; }

  // ---- what the changed shaders share
  const wave = waveTexture(THREE), heights = heightTexture(THREE, H);
  const cube = [0, 1].map(() => new THREE.WebGLCubeRenderTarget(128, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }));
  const U = { zTop: su.uTop, zMid: su.uMid, zHor: su.uHor, zGlow: su.uGlow, zSunDir: su.uSunDir, zTime: { value: 0 }, zWet: { value: 0 }, zNight: { value: 0 }, zWave: { value: wave }, zChop: { value: big ? 1 : 0.42 },
    zHeights: { value: heights.tex }, zHBox: { value: heights.box }, zCube: { value: cube[0].texture }, zCubeOn: { value: 0 }, zRes: { value: new THREE.Vector2(1, 1) }, zSunCol: { value: new THREE.Color() }, zLift: { value: 1 } };
  const patched = [];
  function patch(m, key, fn) {   // fn changes the shader, only while ultra is on
    if (m.userData.dz) return; m.userData.dz = true; patched.push(m); const o = m.onBeforeCompile, k = m.customProgramCacheKey, base = Object.prototype.hasOwnProperty.call(m, 'customProgramCacheKey') ? null : o.toString();
    // (off, the uniforms are still put in, and only the text is thrown away: three keeps a material's old programs, and going back to one
    // brings the last compile's uniforms with it, not its own)
    m.onBeforeCompile = (sh, r) => { o.call(m, sh, r); Object.assign(sh.uniforms, U); fn(on ? sh : { uniforms: sh.uniforms, vertexShader: sh.vertexShader, fragmentShader: sh.fragmentShader }); };
    m.customProgramCacheKey = () => (base === null ? k.call(m) : base) + (on ? '|ultra-' + key : ''); m.needsUpdate = true;
  }
  sharedChunks(C);
  const post = createPost({ THREE, renderer, U, calm }), grass = createGrass({ THREE, H, U, patch }); grass.group.visible = false; scene.add(grass.group);

  // ---- the near sun: no light of its own, a tight box round the car
  const sun2 = new THREE.DirectionalLight('#000', 0); sun2.castShadow = true; sun2.shadow.mapSize.set(NEAR_MAP, NEAR_MAP); sun2.shadow.bias = -0.00012; sun2.shadow.normalBias = 0.5; Object.assign(sun2.shadow.camera, { near: 50, far: 4000 });
  function placeNear(x, z) {
    const D = su.uSunDir.value, l = Math.hypot(D.x, D.z) || 1e-3, r = [D.z / l, 0, -D.x / l], u = [-D.y * D.x / l, l, -D.y * D.z / l], ey = NEAR_EXT * Math.max(0.6, Math.min(1, D.y * 1.25)), y = groundH(x, z), c = sun2.shadow.camera;
    if (c.right !== NEAR_EXT || c.top !== ey) { c.left = -NEAR_EXT; c.right = NEAR_EXT; c.bottom = -ey; c.top = ey; c.updateProjectionMatrix(); }
    const snap = (a, t) => { const d = a[0] * x + a[1] * y + a[2] * z; return Math.round(d / t) * t - d; }, a = snap(r, 2 * NEAR_EXT / NEAR_MAP), b = snap(u, 2 * ey / NEAR_MAP);
    sun2.target.position.set(x + r[0] * a + u[0] * b, y + u[1] * b, z + r[2] * a + u[2] * b); sun2.position.copy(sun2.target.position).addScaledVector(D, 2000); sun2.target.updateMatrixWorld(); sun2.updateMatrixWorld();
  }

  // ---- the ground: which layer is what, by the order it is drawn in (see addGround in index.html)
  const kindOf = (o, m) => { const k = m.userData.order; if (k === undefined) return null; return k === -9 || k === -9.5 ? 'tarmac' : k <= -9.8 && k >= -11.5 ? 'paving' : k === -12 ? 'grass' : k >= -9.4 && k <= -7 ? 'line' : k === -19 ? 'land' : k === -15 ? 'sand' : null; };
  scene.traverse(o => {
    if (!o.isMesh) return;
    if (Array.isArray(o.material) && o.renderOrder === 35) { patch(o.material[0], 'field', sh => ground(sh, H.REAL ? 'grass' : 'grassC')); patch(o.material[1], 'field2', sh => ground(sh, 'grassC')); return; }
    const m = o.material; if (!m || Array.isArray(m) || m.userData.dz) return; const k = kindOf(o, m); if (!k) return;
    if ((k === 'tarmac' || k === 'paving') && m.map) patch(m, k, sh => ground(sh, k)); else if (k === 'line' || k === 'paving') patch(m, k, sh => ground(sh, 'line')); else if (k === 'grass') patch(m, k, sh => ground(sh, 'grass'));
    else if (k === 'sand') patch(m, k, sh => ground(sh, 'sand'));
    else { const c = m.color.getHexString(); if (c === '6f6f72' || c === '8f8b74') patch(m, 'tarmac', sh => ground(sh, 'tarmac')); else if (c !== 'e2d4a4') patch(m, 'grass', sh => ground(sh, 'grass')); else patch(m, 'sand', sh => ground(sh, 'sand')); }
  });
  // relief on the stone and slate photos already on walls and roofs
  const bumped = new Set(); scene.traverse(o => { const m = o.isMesh && !Array.isArray(o.material) && o.material; if (m && m.isMeshLambertMaterial && m.map && (m.map === photo.stone || m.map === photo.slate || m.map === photo.render)) bumped.add(m); });

  function ground(sh, kind) {
    const real = sh.fragmentShader.includes('uPhoto, uPhotoLo'), hard = kind === 'tarmac' || kind === 'paving' || kind === 'line', tile = real ? parseFloat(sh.fragmentShader.match(/rW \/ ([\d.]+)/)[1]) : kind === 'paving' ? 34 : kind === 'tarmac' ? 120 : 58;
    const tx = kind === 'line' || kind === 'sand' ? null : real ? 'uPhoto' : 'zPhoto'; let f = sh.fragmentShader;
    if (!real && tx) {   // Cape Town: the same photos over its own colours, so the ground keeps its look and gains the detail
      sh.uniforms.zPhoto = { value: photo[kind === 'grassC' ? 'grass' : kind] }; f = 'uniform sampler2D zPhoto;\n' + f;
      f = f.replace('#include <map_fragment>', `vec2 rW = vMapUv * 320.0; { vec3 q = texture2D(zPhoto, rW / ${tile.toFixed(1)}).rgb, a = textureLod(zPhoto, rW / ${tile.toFixed(1)}, 9.0).rgb, b = textureLod(zPhoto, rW.yx / ${(tile * 9.7).toFixed(1)}, 4.0).rgb;
        diffuseColor.rgb *= mix(vec3(1.0), q / max(a, vec3(0.02)), ${kind === 'grassC' || kind === 'grass' ? '0.7' : '0.85'}) * mix(vec3(1.0), b / max(a, vec3(0.02)), 0.55) * ${kind === 'tarmac' ? '0.62' : kind === 'paving' ? '0.74' : '0.86'}; }`);
      if (!f.includes('vMapUv')) { sh.fragmentShader = f; return; }
    }
    const amp = { tarmac: 2.4, paving: 3.2, grass: 2.0, grassC: 2.0 }[kind] || 0, tl = tile.toFixed(1);
    const grain = tx ? `{ float zD = length(vViewPosition), zF = 1.0 - smoothstep(200.0, 1000.0, zD);
        if (zF > 0.0) { vec2 zP = rW / ${tl}; const vec3 zL = vec3(0.4, 0.45, 0.15); float zE = 1.0 / 700.0, h0 = dot(texture2D(${tx}, zP).rgb, zL), hx = dot(texture2D(${tx}, zP + vec2(zE, 0.0)).rgb, zL), hz = dot(texture2D(${tx}, zP + vec2(0.0, zE)).rgb, zL);
          vec2 zG = clamp(vec2(hx - h0, hz - h0) * ${amp.toFixed(1)} * zF, -0.7, 0.7) * (1.0 - zPud); zH = h0; normal = normalize(normal - (viewMatrix * vec4(zG.x, 0.0, zG.y, 0.0)).xyz * 1.6); } }` : '';
    f = `${SKY_GLSL} ${NOISE} uniform sampler2D zWave; uniform float zTime, zWet; uniform vec3 zSunCol;\n` + f.replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      float zPud = 0.0, zH = 0.5; vec3 zW = cameraPosition - normalize(inverseTransformDirection(vViewPosition, viewMatrix)) * length(vViewPosition), zN0 = normal;
      ${hard ? `if (zWet > 0.0) {   // puddles gather in the dips, more of them the wetter it is, and only where it's near enough level
        float q = zfbm(zW.xz / 74.0), up = smoothstep(0.985, 0.997, inverseTransformDirection(normal, viewMatrix).y); zPud = smoothstep(0.62 - 0.12 * zWet, 0.7 - 0.12 * zWet, q) * up * smoothstep(0.15, 0.6, zWet); }` : ''}
      ${grain}
      ${hard ? `if (zWet > 0.0) { diffuseColor.rgb *= mix(1.0, mix(0.5, 0.36, zPud), zWet); vec2 r = zrings(zW.xz, zTime) * zWet * (1.0 - smoothstep(150.0, 420.0, length(vViewPosition))); normal = normalize(mix(normal, zN0, zPud * 0.95) - (viewMatrix * vec4(r.x, 0.0, r.y, 0.0)).xyz * mix(0.05, 0.22, zPud)); }` : `diffuseColor.rgb *= 1.0 - 0.3 * zWet;
        { float q = zW.y - zfbm(zW.xz / 19.0) * 4.0; if (q < 2.5) diffuseColor.rgb = mix(diffuseColor.rgb, vec3(${sea ? '0.62, 0.55, 0.36' : '0.46, 0.38, 0.23'}) * (0.55 + 0.6 * zfbm(zW.xz / 5.0)) * mix(0.6, 1.0, smoothstep(0.0, 6.0, zW.y)), smoothstep(2.5, 0.5, q)); }   // (the strand: sand and shingle down at the water, darker where it's wet)`}`);
    if (kind === 'sand') f = f.replace('#include <color_fragment>', `#include <color_fragment>\n { vec2 q = vUvSand; float n = zfbm(q * 40.0) * 0.6 + zfbm(q * 170.0) * 0.4; diffuseColor.rgb *= 0.72 + 0.5 * n; }`);
    if (hard) f = f.replace('#include <opaque_fragment>', `float zR = 0.0;
      if (zWet > 0.0) {   // the wet film: the sky in it, the sun's glare, and minus its strength in alpha for the mirror pass
        vec3 v = normalize(vViewPosition), r = inverseTransformDirection(reflect(-v, normal), viewMatrix); r.y = abs(r.y); float fr = 0.025 + 0.975 * pow(1.0 - clamp(dot(normal, v), 0.0, 1.0), 5.0);
        zR = clamp(fr * mix(mix(0.3, 0.75, smoothstep(0.55, 0.25, zH)), 1.0, zPud) * 1.15, 0.0, 0.92) * zWet; float g = pow(max(dot(r, zSunDir), 0.0), mix(60.0, 900.0, zPud));
        vec3 zK = dzSky(r); zK = mix(zK, vec3(dot(zK, vec3(0.3, 0.6, 0.1))), 0.35);   // (rain light is greyer than the blue overhead)
        outgoingLight = mix(outgoingLight, zK, zR) + zSunCol * g * zR * mix(0.6, 5.0, zPud) * dzShade;
      }
      #include <opaque_fragment>`).replace('#include <fog_fragment>', '#include <fog_fragment>\n if (zR > 0.0) gl_FragColor.a = -zR * (1.0 - fogFactor);');
    if (kind === 'sand') { sh.vertexShader = 'varying vec2 vUvSand;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vUvSand = (modelMatrix * vec4(position, 1.0)).xz / 320.0;'); f = 'varying vec2 vUvSand;\n' + f; }
    sh.fragmentShader = f;
  }

  // ---- water: the same sheet with another material on it (it writes depth, so the mirror pass knows where the surface is)
  // (null on Cape Town and Inishyock: their seas have a moving surface of their own on every tier)
  const waterOld = water && water.material, waterNew = new THREE.MeshLambertMaterial({ color: sea ? '#0e4a63' : H.THEME.mountain ? '#123f4c' : '#20414a', side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -4 });
  for (const k of ['stencilWrite', 'stencilRef', 'stencilFunc', 'stencilZPass']) if (water) waterNew[k] = waterOld[k];
  patch(waterNew, 'water', sh => {
    sh.vertexShader = 'varying vec3 vWW;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vWW = (modelMatrix * vec4(position, 1.0)).xyz;');
    sh.fragmentShader = `varying vec3 vWW; ${SKY_GLSL} ${NOISE} uniform sampler2D zWave, zHeights; uniform vec4 zHBox; uniform float zTime, zChop; uniform vec3 zSunCol;\n` + sh.fragmentShader
      .replace('#include <normal_fragment_maps>', `
        vec2 p = vWW.xz; float zD = length(vViewPosition), dep = max(-texture2D(zHeights, (p - zHBox.xy) * zHBox.zw).x, 0.0);
        // four sizes of wave sliding over each other; the small ones fade with distance, where they'd only shimmer
        vec3 w0 = texture2D(zWave, p / 910.0 + zTime * vec2(0.010, 0.006)).xyz, w1 = texture2D(zWave, p.yx / 347.0 - zTime * vec2(0.017, 0.011)).xyz, w2 = texture2D(zWave, p / 121.0 + zTime * vec2(-0.041, 0.033)).xyz, w3 = texture2D(zWave, p.yx / 43.0 + zTime * vec2(0.07, 0.05)).xyz;
        vec2 sl = (w0.xy * 0.5 + w1.yx * 0.55) * zChop + w2.xy * 0.34 * mix(0.6, 1.0, zChop) * (1.0 - smoothstep(900.0, 3600.0, zD)) + w3.yx * 0.26 * (1.0 - smoothstep(250.0, 1300.0, zD)); sl *= mix(0.16, 0.34, zChop);
        vec3 nW = normalize(vec3(-sl.x, 1.0, -sl.y)); normal = normalize((viewMatrix * vec4(nW, 0.0)).xyz);
        // shallow over sand, then its own deep colour; sand shows through the last bit
        float dk = 1.0 - exp(-dep * 0.085); diffuseColor.rgb = mix(mix(vec3(0.36, 0.30, 0.19), diffuse * vec3(1.7, 2.6, 2.3) + vec3(0.0, 0.03, 0.03), smoothstep(0.0, 9.0, dep)), diffuse, dk);
        // foam: bands that ride in towards the shore and break up, a wash at the very edge, and whitecaps out on open water
        float fn = zfbm(p / 21.0 + zTime * 0.05), ph = dep * 0.42 + zTime * 0.75 + (w1.z + fn) * 2.2, band = smoothstep(0.72, 0.98, sin(ph)) * smoothstep(17.0, 4.0, dep) * mix(0.35, 1.0, zChop);
        float foam = clamp(band * smoothstep(0.35, 0.62, fn) + smoothstep(3.2 + fn * 2.6 * zChop, 0.2, dep) * smoothstep(0.25, 0.55, fn + 0.1), 0.0, 1.0);
        foam = max(foam, smoothstep(0.62, 0.95, w0.z * 0.5 + w1.z * 0.5 + 0.18 * fn) * smoothstep(0.45, 0.62, zfbm(p / 6.0 - zTime * 0.2)) * smoothstep(3000.0, 1200.0, zD) * step(0.8, zChop) * 0.85);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.86, 0.89, 0.9), foam);`)
      .replace('#include <opaque_fragment>', `
        vec3 v = normalize(vViewPosition), rd = inverseTransformDirection(reflect(-v, normal), viewMatrix); rd.y = abs(rd.y) + 0.004; rd = normalize(rd);
        float fr = 0.02 + 0.98 * pow(1.0 - clamp(dot(normal, v), 0.0, 1.0), 5.0); fr = mix(fr, 0.62 * smoothstep(0.0, 1.0, fr), smoothstep(400.0, 4000.0, zD) * zChop * 0.6) * (1.0 - foam * 0.9);   // (far off, the wave fronts face you and mirror less)
        vec3 sky = dzSky(rd); float sd = max(dot(rd, zSunDir), 0.0), rough = smoothstep(150.0, 2500.0, zD);
        float spark = smoothstep(0.35, 0.8, texture2D(zWave, p / 27.0 + zTime * vec2(0.09, -0.06)).z * 0.5 + 0.5 * texture2D(zWave, p.yx / 19.0 - zTime * vec2(0.05, 0.08)).z);
        vec3 glit = zSunCol * (pow(sd, mix(700.0, 180.0, rough)) * 7.0 * mix(spark, 0.55, rough) + pow(sd, mix(90.0, 40.0, rough)) * 0.28 * (0.4 + spark)) * dzShade;
        outgoingLight = mix(outgoingLight, sky, fr) + glit * (1.0 - foam);
        #include <opaque_fragment>`)
      .replace('#include <fog_fragment>', '#include <fog_fragment>\n gl_FragColor.a = -max(fr, 0.02) * (1.0 - fogFactor);');
  });
  // Cape Town: the flat sea out to the horizon beyond the shore's own sheet takes the same material
  let seaBase = null, seaOld = null; if (sea && water) scene.traverse(o => { if (o.isMesh && o.renderOrder === 36) { seaBase = o; seaOld = o.material; } });
  const seaNew = seaBase && Object.assign(new THREE.MeshLambertMaterial({ color: '#0e4a63' })); if (seaNew) { seaNew.onBeforeCompile = sh => waterNew.onBeforeCompile(sh); seaNew.customProgramCacheKey = () => 'sea' + waterNew.customProgramCacheKey(); }

  // ---- sky: clouds with body, lit from the sun's side, and a sun bright enough to glow
  patch(sky.material, 'sky', sh => {
    const a = sh.fragmentShader; sh.fragmentShader = a.replace('float cl = smoothstep(0.48, 0.78, fbm(p));', `
      vec2 wp = p + 0.55 * vec2(fbm(p * 1.3 + 9.0), fbm(p * 1.3 + 31.0)); float d0 = fbm(wp) * 0.72 + fbm(wp * 3.1 + 5.0) * 0.28, cl = smoothstep(0.42, 0.66, d0);
      vec2 tw = normalize(uSunDir.xz + 1e-4) * 0.16; float dn = fbm(wp + tw) * 0.72 + fbm((wp + tw) * 3.1 + 5.0) * 0.28;`).replace('float lit = 0.85 + 0.25 * fbm(p * 1.7 + 3.0) + 0.3 * pow(sd, 6.0);', 'float lit = clamp(0.98 + (d0 - dn) * 2.6 - smoothstep(0.5, 0.85, d0) * 0.22, 0.55, 1.35) + 0.45 * pow(sd, 8.0) * (1.0 - cl * 0.6);')
      .replace('pow(sd, 900.0) * 6.0', 'smoothstep(0.99955, 0.99985, sd) * 26.0 + pow(sd, 900.0) * 5.0');
  });

  // ---- cars: what is round the player, one face of a small cube a frame, drawn into one cube while the other is being looked at
  const cc = new THREE.CubeCamera(6, 1500, cube[0]); let face = 0, back = 1, full = 0;
  const CAR_ENV = `uniform samplerCube zCube; uniform float zCubeOn; vec3 dzEnv(vec3 d, float rough, vec3 plain) { return mix(plain, textureLod(zCube, d, rough * 6.0).rgb, zCubeOn); }\n`;
  function patchCars(R) {
    if (seen === R) return; seen = R;
    for (const v of R.cars.values()) v.G.traverse(o => { for (const m of o.isMesh ? [].concat(o.material) : []) {
      if (m.isMeshLambertMaterial && m.userData.tail) patch(m, 'car', sh => { sh.fragmentShader = CAR_ENV + sh.fragmentShader.replace('env = carSky(cR);', 'env = dzEnv(cR, gloss > 1.0 ? 0.0 : 0.22, carSky(cR));').replace('+ directLight.color * gloss * (pow(sd, 350.0) * 0.9', '+ directLight.color * gloss * (pow(sd, 700.0) * 3.0 + pow(sd, 350.0) * 0.5'); });
      else if (m.isMeshStandardMaterial) patch(m, 'paint', sh => { sh.fragmentShader = CAR_ENV + sh.fragmentShader.replace('#include <envmap_physical_pars_fragment>', C.envmap_physical_pars_fragment.replace('vec4 envMapColor = textureCubeUV( envMap, envMapRotation * reflectVec, roughness );', 'vec4 envMapColor = textureCubeUV( envMap, envMapRotation * reflectVec, roughness ); envMapColor.rgb = dzEnv(reflectVec, min(roughness * 1.4, 1.0), envMapColor.rgb) * 1.7;')); });
    } });
  }
  function cubeFace(R, me) {
    const mine = R.cars.get(me); if (!mine) return; const vis = mine.G.visible, g = grass.group.visible, sa = renderer.shadowMap.autoUpdate, sn = renderer.shadowMap.needsUpdate; mine.G.visible = false; grass.group.visible = false; renderer.shadowMap.autoUpdate = false; renderer.shadowMap.needsUpdate = false;
    if (face === 0) { cc.position.set(me.x, mine.G.position.y + 27, me.y); cc.updateMatrixWorld(true); if (cc.coordinateSystem !== renderer.coordinateSystem) { cc.coordinateSystem = renderer.coordinateSystem; cc.updateCoordinateSystem(); } }
    renderer.setRenderTarget(cube[back], face); renderer.render(scene, cc.children[face]);
    if (++face === 6) { face = 0; U.zCube.value = cube[back].texture; back ^= 1; U.zCubeOn.value = 1; }
    mine.G.visible = vis; grass.group.visible = g; renderer.shadowMap.autoUpdate = sa; renderer.shadowMap.needsUpdate = sn;
  }

  // ---- on and off
  const glintMesh = H.glints;
  function setOn(v) {
    if (v === on) return; if (v) { const s = renderer.getDrawingBufferSize(new THREE.Vector2()); post.size(s.x, s.y); }   // (throws if the card can't: nothing has been changed yet)
    on = v; for (const m of patched) m.needsUpdate = true; for (const m of bumped) { m.bumpMap = v ? m.map : null; m.bumpScale = 1.6; m.needsUpdate = true; }
    if (water) water.material = v ? waterNew : waterOld; if (glintMesh) glintMesh.visible = !v; if (seaBase) { seaBase.material = v ? seaNew : seaOld; seaNew.needsUpdate = true; } grass.group.visible = v;
    if (v) { scene.add(sun2, sun2.target); sun.shadow.autoUpdate = false; sun.shadow.needsUpdate = true; frameNo = 0; seen = null; post.cut(); }
    else { scene.remove(sun2, sun2.target); sun.shadow.autoUpdate = true; if (sun2.shadow.map) { sun2.shadow.map.dispose(); sun2.shadow.map = null; } post.free(); grass.free(); for (const c of cube) c.dispose(); U.zCubeOn.value = 0; face = 0; renderer.setRenderTarget(null); }
  }

  // the haze: the other tiers mix it in after the tone curve, so in high dynamic range it has to be brighter to look the same. Lifted
  // just while ultra draws, and put back. The view also reaches further up the mountain, where the lough is worth seeing.
  const hz = { f: new THREE.Color(), h: new THREE.Color(), g: new THREE.Color(), near: 0, far: 0, sy: 0 }, REACHF = H.THEME.mountain ? 1.5 : 1.12;
  function haze(cam, v) {
    const f = scene.fog; if (v) { hz.f.copy(f.color); hz.h.copy(su.uHor.value); hz.g.copy(su.uGlow.value); hz.near = f.near; hz.far = f.far; hz.sy = sky.position.y; const k = 1 + (H.THEME.mountain ? 0.22 : H.REAL ? 0.5 : 0.1) * (1 - night) * (1 - wet * 0.7);
      f.color.multiplyScalar(k); su.uHor.value.multiplyScalar(k); su.uGlow.value.multiplyScalar(1 + (k - 1) * 1.3); f.near *= REACHF; f.far *= REACHF; sky.position.y = cam.position.y; H.hills.material.color.setScalar(1 + (k - 1) * 0.6); U.zLift.value = k; }
    else { f.color.copy(hz.f); su.uHor.value.copy(hz.h); su.uGlow.value.copy(hz.g); f.near = hz.near; f.far = hz.far; sky.position.y = hz.sy; H.hills.material.color.setScalar(1); }
  }
  const size = new THREE.Vector2(), sunL = new THREE.Vector3(); let px = 0, pz = 0, chk = 0;
  // o: { player, cars, R, speed, dt }
  function render(cam, o) {
    renderer.getDrawingBufferSize(size); post.size(size.x, size.y); U.zRes.value.copy(size); U.zTime.value = o.time; U.zWet.value = wet; U.zNight.value = night; U.zSunCol.value.copy(sun.color).multiplyScalar(sun.intensity / Math.PI);
    patchCars(o.R); const me = o.player, e = cam.matrixWorld.elements, l = Math.hypot(e[8], e[10]) || 1; cam.updateMatrixWorld();
    const jump = Math.hypot(cam.position.x - px, cam.position.z - pz) > 260; if (jump) { post.cut(); sun.shadow.needsUpdate = true; } px = cam.position.x; pz = cam.position.z;   // (a jump, not a movement)
    placeNear(cam.position.x - e[8] / l * 270, cam.position.z - e[10] / l * 270);
    const wide = frameNo++ % 3 === 0; if (wide) sun.shadow.needsUpdate = true;   // (the wide map holds trees and houses: every third frame is plenty, and the reflections take the frames between, so no frame pays for both)
    grass.update(cam, o.time, o.near, jump ? 400 : 1.4);
    for (const v of o.R.cars.values()) if (v.tail) v.tail.emissiveIntensity = v.tail.emissiveIntensity > 1 ? 11 : 0.7;   // (bright enough to glow; the game sets them again every frame)
    haze(cam, true); try { draw(cam, o, me, wide); } finally { haze(cam, false); renderer.setRenderTarget(null); }
    if (chk < 3 && ++chk === 3) { const er = renderer.getContext().getError(); if (er === 0x0505 || renderer.getContext().isContextLost()) throw new Error('out of graphics memory'); }
  }
  function draw(cam, o, me, wide) {
    const sa = renderer.shadowMap.autoUpdate; renderer.shadowMap.autoUpdate = true; scene.updateMatrixWorld();
    renderer.setRenderTarget(post.target); renderer.render(scene, cam);
    if (!wide) cubeFace(o.R, me);
    const lit = sun.intensity / 9.2, real = H.REAL;
    post.run(cam, { cut: (real ? 2.7 : 1.35) * (1 - night * 0.55), bloom: 0.5 + night * 0.35, shaft: (real ? 0.5 : 0.2) * (1 - night) * (1 - wet * 0.75) * Math.min(1, real ? lit : sun.intensity / 3), night, mirror: wet > 0.02 || waterNear(cam), sunDir: su.uSunDir.value, beam: sunL2(), fog: scene.fog,
      car: { x: me.x, y: o.R.cars.get(me).G.position.y, z: me.y, a: me.angle, len: me.len || 68, wid: me.wid || 34 }, shutter: o.still ? 0 : 0.42, vig: 0.34 });
    renderer.shadowMap.autoUpdate = sa;
  }
  const beam = new THREE.Color(), sunL2 = () => beam.copy(su.uGlow.value).multiplyScalar(0.55).add(U.zSunCol.value.clone().multiplyScalar(0.12));
  const wb = !water ? null : water.geometry.boundingSphere || (water.geometry.computeBoundingSphere(), water.geometry.boundingSphere), fr = new THREE.Frustum(), pm = new THREE.Matrix4();
  const waterNear = cam => { if (!wb) return false; fr.setFromProjectionMatrix(pm.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); return cam.position.distanceTo(wb.center) - wb.radius < scene.fog.far && fr.intersectsSphere(wb); };
  return {
    get on() { return on; }, setOn, render, set(o) { if (o.wet !== undefined) wet = Math.max(0, Math.min(1, o.wet)); if (o.night !== undefined) night = Math.max(0, Math.min(1, o.night)); if (o.gust !== undefined) grass.gust(o.gust); },
    get wet() { return wet; }, grass, post, sun2, U
  };
}

// value noise and rain rings for the shaders
const NOISE = `
float zh(vec2 p) { p = fract(p * vec2(0.1031, 0.1097)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }
float zn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(zh(i), zh(i + vec2(1, 0)), f.x), mix(zh(i + vec2(0, 1)), zh(i + vec2(1, 1)), f.x), f.y); }
float zfbm(vec2 p) { return zn(p) * 0.55 + zn(p * 2.1 + 7.0) * 0.29 + zn(p * 4.3 + 19.0) * 0.16; }
vec2 zrings(vec2 p, float t) { vec2 s = vec2(0.0); for (int k = 0; k < 2; k++) { vec2 q = p / 9.0 + float(k) * 17.3, i = floor(q); float r = zh(i + 3.0), a = fract(t * 1.3 + r * 7.0); vec2 d = fract(q) - 0.5 - (vec2(zh(i + floor(t * 1.3 + r * 7.0)), zh(i + 9.0)) - 0.5) * 0.4; float l = length(d), w = l - a * 0.42; s += d / max(l, 0.01) * sin(w * 60.0) * exp(-w * w * 260.0) * (1.0 - a); } return s; }`;

// shadows for ultra: the tight map near the car, the wide one beyond, both softer the further a shadow falls from what casts it.
// Only shaders built with two shadowed suns use any of this; all others compile as before.
function sharedChunks(C) {
  if (C.dzUltra) return; C.dzUltra = '';
  // (the haze's glow towards the sun, brighter to match: see haze above)
  C.fog_fragment = '#if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 1\n#define DZ_GLOW 1.6\n#else\n#define DZ_GLOW 1.0\n#endif\n' + C.fog_fragment.replace(/(vec3\([\d., ]+\)), pow\(max\(vFogSun/, '$1 * DZ_GLOW, pow(max(vFogSun');
  C.shadowmap_pars_fragment += `
#if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 1
  #if defined( DZ_FEW ) || defined( USE_ALPHATEST )
    #define DZ_FIND 3
    #define DZ_TAPS 4
  #else
    #define DZ_FIND 6
    #define DZ_TAPS 12
  #endif
  float dzSoft(sampler2D m, vec3 c, vec2 wide, float bias, float deep) {   // wide: one world unit in the map's own width and height
    float a = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) * 6.2832, z = c.z + bias, b = 0.0, n = 0.0;
    for (int i = 0; i < DZ_FIND; i++) { float f = float(i), r = sqrt((f + 0.5) / float(DZ_FIND)) * 3.4, t = f * 2.39996 + a; float d = unpackRGBAToDepth(textureLod(m, c.xy + vec2(cos(t), sin(t)) * r * wide, 0.0)); if (d < z) { b += d; n += 1.0; } }
    if (n < 0.5) return 1.0; if (n > float(DZ_FIND) - 0.5) return 0.0;   // (wholly in the sun or in the shade: no need to look closer)
    float pen = clamp((z - b / n) * deep * 0.022, 0.45, 3.6), s = 0.0; a += 1.7;
    for (int i = 0; i < DZ_TAPS; i++) { float f = float(i), r = sqrt((f + 0.5) / float(DZ_TAPS)) * pen, t = f * 2.39996 + a; s += step(z, unpackRGBAToDepth(textureLod(m, c.xy + vec2(cos(t), sin(t)) * r * wide, 0.0))); }
    return s / float(DZ_TAPS);
  }
  uniform mat4 directionalShadowMatrix[ NUM_DIR_LIGHT_SHADOWS ];
  float dzSun() {
    vec3 n = vDirectionalShadowCoord[1].xyz, w = vDirectionalShadowCoord[0].xyz; vec2 e = abs(n.xy - 0.5), g = abs(w.xy - 0.5); float k = 1.0 - smoothstep(0.43, 0.495, max(e.x, e.y)), s = 1.0, o = 1.0 - smoothstep(0.46, 0.5, max(g.x, g.y));
    // (how big a unit is in each map: the matrix's rows say)
    mat4 M = directionalShadowMatrix[1], F = directionalShadowMatrix[0];
    if (k < 1.0 && o > 0.0) s = mix(1.0, dzSoft(directionalShadowMap[0], w, vec2(length(vec3(F[0][0], F[1][0], F[2][0])), length(vec3(F[0][1], F[1][1], F[2][1]))), directionalLightShadows[0].shadowBias, 3950.0), o);
    if (k > 0.0) s = mix(s, dzSoft(directionalShadowMap[1], n, vec2(length(vec3(M[0][0], M[1][0], M[2][0])), length(vec3(M[0][1], M[1][1], M[2][1]))), directionalLightShadows[1].shadowBias, 3950.0), k);
    return s;
  }
#endif
float dzShade = 1.0;   // how much sun reaches this pixel, for the shines that are added later
`;
  C.lights_fragment_begin = C.lights_fragment_begin.replace('#if ( NUM_DIR_LIGHTS > 0 ) && defined( RE_Direct )', `#if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 1 && defined( RE_Direct )
  getDirectionalLightInfo( directionalLights[ 0 ], directLight );
  if ( receiveShadow ) { dzShade = dzSun(); directLight.color *= dzShade; }
  RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
#elif ( NUM_DIR_LIGHTS > 0 ) && defined( RE_Direct )`);
}

// a tile of open water: slope x, slope z and height (0..1), a sum of waves that each fit the tile a whole number of times
function waveTexture(THREE) {
  const n = 256, d = new Uint16Array(n * n * 4), W = []; let r = 7; const rnd = () => (r = (r * 16807) % 2147483647) / 2147483647, hf = THREE.DataUtils.toHalfFloat;
  for (let k = 0; k < 46; k++) { const a = rnd() * 6.283, f = 1.5 + Math.pow(rnd(), 1.5) * 15, i = Math.round(Math.cos(a) * f), j = Math.round(Math.sin(a) * f); if (!i && !j) continue; W.push([i, j, rnd() * 6.283, 1 / Math.pow(Math.hypot(i, j), 1.15)]); }
  const A = W.reduce((s, w) => s + w[3] * w[3] / 2, 0) ** 0.5; let q = 0;
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    let h = 0, sx = 0, sy = 0; for (const [i, j, p, a] of W) { const t = (i * x + j * y) / n * 6.28318 + p, c = Math.cos(t) * a; h += Math.sin(t) * a; sx += i * c; sy += j * c; }
    d[q++] = hf(sx / A * 0.28); d[q++] = hf(sy / A * 0.28); d[q++] = hf(Math.max(0, Math.min(1, 0.5 + h / A * 0.22))); d[q++] = hf(1);
  }
  const t = new THREE.DataTexture(d, n, n, THREE.RGBAFormat, THREE.HalfFloatType); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; return t;
}
// the ground's height over the whole map, for how deep the water is
function heightTexture(THREE, { TH, TNX, TNY, TX0, TY0, TG }) {
  const d = new Uint16Array(TNX * TNY); for (let i = 0; i < d.length; i++) d[i] = THREE.DataUtils.toHalfFloat(Math.max(-60, Math.min(60, TH[i])));
  const t = new THREE.DataTexture(d, TNX, TNY, THREE.RedFormat, THREE.HalfFloatType); t.magFilter = t.minFilter = THREE.LinearFilter; t.unpackAlignment = 2; t.needsUpdate = true;
  return { tex: t, box: new THREE.Vector4(TX0 - TG / 2, TY0 - TG / 2, 1 / (TNX * TG), 1 / (TNY * TG)) };
}
