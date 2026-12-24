// 3D people, cows and sheep for Dezzie's Donegal Dash. Looks only: reads the game's ped / sheep / cow objects, never
// writes to them, so the race (and online play) is unchanged.
//
//   import { makeCreatures } from './people/people.js';
//   const CR = makeCreatures({ THREE, hash, groundH, sunDir: SUN_DIR, anisotropy: 4 });  scene.add(CR.group);
//   CR.reset(peds, cows);                                             // each new race
//   CR.sync(now, peds, sheep, cows, { cams: [camera], player });      // each frame, before drawing. now in ms
//
// Two draw calls (and two in the shadow pass) for the lot: everybody and the cows are one mesh, posed by a small texture
// of bone matrices (a row each); the sheep are one instanced mesh whose legs swing in the vertex shader.
import { drawSheet } from './sheet.js';
import { buildPerson, buildCow, buildSheep, lin, B, PIVOT, PARENT, CB, CPIVOT, CPARENT, SPIVOT } from './bodies.js';

const NB = 14, TW = 44, COW_BONES = 12, MAX_SHEEP = 180;
const PEOPLE_SCALE = 17.2, COW_SCALE = 18.5, SHEEP_SCALE = 19;   // units a metre (cars and doors are about 15.5)

// ---------------------------------------------------------------- the wardrobe
const HAIRC = ['#2a1c14', '#3d2a1c', '#54361f', '#6d4a2a', '#8a4a22', '#a86a34', '#c79a5a', '#7a5230'].map(lin), GREY = ['#d8d6d2', '#c2bfba', '#ece9e4', '#a9a6a2'].map(lin);
const SKIN = [[1, 1, 1], [1.02, .97, .94], [.95, .9, .87], [1.04, 1, .98], [1, .95, .92], [.52, .4, .33], [.72, .58, .47]];
const JEANS = ['#3c5478', '#2c3d58', '#5b7391', '#20242c'].map(lin), WAX = ['#4f5236', '#3a4030', '#5b4a34', '#2f3a48'].map(lin);
export function wardrobe(p, i, hash) {
  const q = Math.round((p.speed || 30) * 977), h = k => hash(i * 31 + k, q), pk = (a, k) => a[Math.floor(h(k) * a.length)], shirt = lin(/^#/.test(p.shirt || '') ? p.shirt : '#6678aa');
  // cloth colours a shade quieter than the old flat drawings' (and never so bright they glow)
  const g = shirt[0] * .3 + shirt[1] * .59 + shirt[2] * .11, cloth = shirt.map(v => (v * .66 + g * .34) * .98 + .02), skin = pk(SKIN, 1), black = lin('#1d1c1e'), brown = lin('#5a3b26'), white = [.92, .92, .92];
  const K = { skin, H: 1.7 + h(2) * .14 };
  switch (p.kind) {
    case 'granny': { const coat = h(3) < .6; Object.assign(K, { face: 'granny', skin: [1, .98, .96], H: 1.55 + h(2) * .08, stoop: .2, sh: .9, hip: 1.08, waist: 1.14, belly: .035, bust: .028, arm: .95,
      top: coat ? { tile: 't_coat', sleeve: 's_wool', tint: cloth, hem: .47, loose: .022, scarf: h(4) < .5 ? lin(pk(['#b8433f', '#3f6f8f', '#c9a13c'], 5)) : null, collar: 1 } : { tile: 't_puffer', sleeve: 's_puffer', tint: cloth, hem: .78, loose: .03, collar: 1 },
      legs: coat ? { tile: 's_tights', tint: lin(pk(['#a9805f', '#5b4a44'], 6)), w: .84, flare: .92 } : { tile: 's_suit', tint: lin(pk(['#4a4a55', '#5a4a3c', '#3a4658'], 6)), w: 1.02, flare: 1.15 },
      shoes: { tile: 'shoe', tint: h(7) < .5 ? black : brown, size: .92 }, hair: { kind: h(8) < .75 ? 'set' : 'bun', col: pk(GREY, 9) }, prop: h(10) < .6 ? 'handbag' : 'shopping', propTint: lin(pk(['#6b2f22', '#1f4f38', '#2b2b30', '#7a5230'], 11)) }); break; }
    case 'lad': { const jersey = h(3) < .6; Object.assign(K, { face: 'lad', H: 1.72 + h(2) * .14, sh: .98, waist: .92, arm: .94,
      top: jersey ? { tile: 't_jersey', sleeve: 's_jersey', tint: [.95, .95, .95], loose: .012, hem: .85 } : { tile: 't_shell', sleeve: 's_shell', tint: lin(pk(['#50555e', '#2f4a7a', '#8d2f33', '#8b8f96'], 4)), hood: 1, loose: .022, hem: .84 },
      legs: { tile: 's_track', tint: lin(pk(['#23262e', '#4b4f57', '#1d2b4a'], 5)), w: 1.0, flare: .95 }, shoes: { tile: 'trainer', tint: white }, hair: { kind: h(6) < .7 ? 'fade' : 'mop', col: pk(HAIRC, 7) }, prop: h(8) < .55 ? 'phone' : null }); break; }
    case 'farmer': Object.assign(K, { face: 'farmer', skin: [1, .96, .93], H: 1.7 + h(2) * .13, sh: 1.08, waist: 1.18, hip: 1.05, belly: .05, arm: 1.1,
      top: h(3) < .7 ? { tile: 't_wax', sleeve: 's_wax', tint: pk(WAX, 4), hem: .77, loose: .03, collar: 1, collarTint: lin('#5a4030') } : { tile: 't_knit', sleeve: 's_knit', tint: cloth, loose: .016, hem: .86 },
      legs: { tile: 's_work', tint: lin(pk(['#4a4a3c', '#3a4456', '#5a4c3a'], 5)), w: 1.12, flare: 1.1 }, shoes: { tile: 'shoe', tint: lin(h(6) < .7 ? '#2f4a34' : '#23221f'), boot: 'wellie', size: 1.06 }, hair: { kind: 'short', col: h(7) < .6 ? pk(GREY, 8) : pk(HAIRC, 8) }, hat: 'cap', hatTint: lin(pk(['#7d6a4f', '#5f5d55', '#6b5236'], 9)), prop: h(10) < .6 ? 'stick' : null }); break;
    case 'priest': Object.assign(K, { face: 'priest', skin: [1, .98, .96], H: 1.72 + h(2) * .1, waist: 1.12, belly: .04, sh: .98,
      top: { tile: 't_priest', sleeve: 's_black', tint: [1, 1, 1], hem: .8, loose: .02 }, legs: { tile: 's_suit', tint: lin('#26262b'), w: 1.05, flare: 1.18 }, shoes: { tile: 'shoe', tint: black }, hair: { kind: h(3) < .6 ? 'bald' : 'short', col: pk(GREY, 4) } }); break;
    case 'woman': case 'surfer': { const o = h(3); Object.assign(K, { face: 'woman', H: 1.62 + h(2) * .13, sh: .87, hip: 1.05, waist: .88, bust: .04, arm: .84,
      top: o < .45 ? { tile: 't_puffer', sleeve: 's_puffer', tint: cloth, hem: .84, loose: .026, collar: 1 } : o < .75 ? { tile: 't_coat', sleeve: 's_wool', tint: cloth, hem: .52, loose: .016, scarf: lin(pk(['#d8c7a8', '#7a2f3c', '#2f5a5a'], 4)) } : { tile: 't_knit', sleeve: 's_knit', tint: cloth, hem: .85, loose: .012 },
      legs: { tile: 's_jeans', tint: pk(JEANS, 5), w: .88, flare: .92 }, shoes: h(6) < .5 ? { tile: 'trainer', tint: white, size: .9 } : { tile: 'shoe', tint: h(7) < .5 ? black : brown, boot: 'ankle', size: .9 },
      hair: { kind: pk(['long', 'tail', 'bob', 'long'], 8), col: pk(HAIRC, 9) }, tote: h(10) < .45 ? lin(pk(['#8a5a34', '#2a2a2e', '#c9bfa8'], 11)) : null, prop: h(12) < .35 ? 'cup' : null }); break; }
    case 'child': Object.assign(K, { face: 'child', H: 1.14 + h(2) * .16, head: 1.3, sh: .9, waist: 1.05, hip: 1, arm: .98,
      top: { tile: 't_kidcoat', sleeve: 's_kid', tint: cloth.map(v => v * 1.1), hem: .8, loose: .03, hood: 1 }, legs: { tile: 's_school', tint: lin(pk(['#5a5d66', '#26304a', '#3f5a8a'], 3)), w: 1.05, flare: 1.05 },
      shoes: h(4) < .5 ? { tile: 'trainer', tint: white, size: 1.08 } : { tile: 'shoe', tint: lin(pk(['#c22f35', '#e0b02a', '#2b6fb0'], 5)), boot: 'wellie', size: 1.08 }, hair: { kind: h(6) < .5 ? 'mop' : 'tail', col: pk(HAIRC, 7) }, rucksack: h(9) < .65 ? lin(pk(['#d03a5a', '#2f62c8', '#e07a24', '#2c8a4e'], 10)) : null }, h(8) < .45 ? { hat: 'bobble', hatTint: lin(pk(['#c2333c', '#2a5aa8', '#e0a020', '#7a3f9a'], 11)) } : {}); break;
    default: { const o = h(3); Object.assign(K, { face: h(4) < .45 ? 'man2' : 'man', H: 1.72 + h(2) * .16, sh: 1.04, waist: 1.02 + h(5) * .14, belly: h(5) * .045, arm: 1.04,
      top: o < .55 ? { tile: 't_shell', sleeve: 's_shell', tint: cloth, hem: .82, loose: .024, collar: 1, hood: h(13) < .4 } : { tile: 't_knit', sleeve: 's_knit', tint: cloth, hem: .85, loose: .016 },
      legs: { tile: 's_jeans', tint: pk(JEANS, 6), w: 1.04, flare: 1.1 }, shoes: { tile: h(7) < .5 ? 'trainer' : 'shoe', tint: h(7) < .5 ? white : brown }, hair: { kind: pk(['short', 'fade', 'bald', 'short'], 8), col: pk(HAIRC, 9) }, prop: h(12) < .3 ? 'cup' : h(12) < .5 ? 'shopping' : null, propTint: lin(pk(['#2f6a3a', '#c98a2a', '#2f4f8a'], 11)) }, h(10) < .22 ? { hat: 'beanie', hatTint: lin(pk(['#2f3a4a', '#6a2f34', '#4a5a3a'], 11)) } : {}); if (K.face === 'man2') K.hair.col = lin('#54301a'); }
  }
  // dark skin: hair to match, and no painted beard or freckles from the pale faces
  if (skin[0] < .8 && K.skin === skin) K.hair = { ...K.hair, col: lin('#171210') };
  return K;
}
const BREEDS = [
  { tile: 'cowF', tint: [1, 1, 1], white: lin('#e9e5dc'), neck: lin('#262120'), face: 'cowface', faceTint: [1, 1, 1] },                          // Friesian
  { tile: 'cowP', tint: lin('#f2e6cf'), white: lin('#f2e6cf'), neck: lin('#f2e6cf'), face: 'cowfaceP', faceTint: lin('#f7ecd6') },            // Charolais
  { tile: 'cowP', tint: lin('#a5602f'), white: lin('#b57a48'), neck: lin('#a5602f'), face: 'cowfaceP', faceTint: lin('#b8723c') },            // Limousin
  { tile: 'cowP', tint: lin('#2c2624'), white: lin('#2c2624'), neck: lin('#2c2624'), face: 'cowfaceP', faceTint: lin('#3a3230') },            // Angus
];

// ---------------------------------------------------------------- shaders
// shadows on people: each point is looked up a little nearer the sun, so houses and walls shade them but their own arms
// don't speckle them (the shadow map is about one unit a texel)
const SHADOW = `#if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0
  vDirectionalShadowCoord[ 0 ] = directionalShadowMatrix[ 0 ] * vec4( worldPosition.xyz + uSunDir * 16.0, 1.0 );
#endif`;
const SKIN_PARS = `
attribute vec4 aSkin; attribute float aWho; uniform highp sampler2D uBones; uniform vec3 uSunDir;
vec4 boneRow(int r) { int y = int(aWho + 0.5); return mix(texelFetch(uBones, ivec2(int(aSkin.x + 0.5) * 3 + r, y), 0), texelFetch(uBones, ivec2(int(aSkin.y + 0.5) * 3 + r, y), 0), aSkin.z); }
`, SKIN_MAIN = `
vec4 bR0 = boneRow(0), bR1 = boneRow(1), bR2 = boneRow(2);
`;
const SHEEP_PARS = `
attribute vec4 aSkin; attribute vec4 aAnim; attribute vec4 aMark; uniform vec3 uPiv[6]; uniform vec3 uSunDir;
float sheepTurn() { float k = aSkin.x < 1.5 ? 0.0 : aSkin.x; if (aSkin.y > 0.5 && aSkin.y < 1.5) return aAnim.z * aSkin.z + (aSkin.x > 0.5 ? aAnim.z * (1.0 - aSkin.z) : 0.0);
  if (k < 1.5) return 0.0; float o = (k == 2.0 || k == 5.0) ? 0.0 : 3.1416; return sin(aAnim.x + o) * aAnim.y + sin(aAnim.x * 2.3 + k * 1.9) * aAnim.w; }
`, SHEEP_MAIN = `
float sA = sheepTurn(), sC = cos(sA), sS = sin(sA); vec3 sP = uPiv[int(max(aSkin.x, aSkin.y) + 0.5)];
mat3 sM = mat3(sC, sS, 0.0, -sS, sC, 0.0, 0.0, 0.0, 1.0);
`;
// In the shadow pass (nrm given as the way to fatten) everything is drawn a shade fatter and a little nearer the sun: that
// cancels the game's shadow bias, which would otherwise leave a gap between small feet and their shadow.
// fill: extra sky light, so people on the shaded side of the street can still be picked out at speed
function dress(mat, uniforms, pars, main, pos, nrm, extra = '', fill = 1) {
  mat.onBeforeCompile = s => {
    Object.assign(s.uniforms, uniforms);
    if (mat.isMeshDepthMaterial) s.vertexShader = s.vertexShader.replace('#include <project_vertex>', `transformed += ${nrm} * ${uniforms.uPiv ? '0.015' : '0.3'};
#include <project_vertex>
gl_Position.z -= 4.2 * abs(projectionMatrix[2][2]) * gl_Position.w;`);
    else s.fragmentShader = s.fragmentShader.replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
reflectedLight.indirectDiffuse *= ${fill.toFixed(2)};`);
    s.vertexShader = pars + s.vertexShader.replace('#include <uv_vertex>', main + '#include <uv_vertex>\n' + extra)
      .replace('#include <beginnormal_vertex>', `vec3 objectNormal = ${nrm};`).replace('#include <begin_vertex>', `vec3 transformed = ${pos};`)
      .replace('#include <shadowmap_vertex>', SHADOW).replace('#include <color_vertex>', '#include <color_vertex>\n' + (uniforms.uPiv ? '#ifdef USE_COLOR\n if (aSkin.x < 0.5 && aSkin.w < 0.5) { vColor.rgb *= aMark.w; float mk = 1.0 - smoothstep(0.12, 0.26, distance(position, vec3(-0.3, 0.76, 0.05))); vColor.rgb = mix(vColor.rgb, aMark.rgb, mk * 0.85); }\n#endif' : ''));
  };
  mat.customProgramCacheKey = () => (uniforms.uPiv ? 'sheep' : 'people') + mat.type;
  return mat;
}

// ---------------------------------------------------------------- the lot
// crew: another place's people and animals (Cape Town's are in capetown.js): its own wardrobe, paint for the sheet, extra
// clothes, and a bird and a beast to stand in for the sheep and the cows
export function makeCreatures({ THREE, hash, groundH, sunDir, anisotropy = 4, maxDist = 3000, scale = 1, crew = null }) {
  const sheet = drawSheet(hash); if (crew) crew.paint(sheet, hash);
  const BIRD = crew && crew.bird, BEAST = crew && crew.beast, CPV = BEAST ? BEAST.pivot : CPIVOT, CPR = BEAST ? BEAST.parent : CPARENT, NCB = CPV.length, dressUp = crew ? crew.wardrobe : wardrobe;
  const tex = new THREE.CanvasTexture(sheet); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = anisotropy;
  const group = new THREE.Group(); group.name = 'creatures';
  const uSunDir = { value: sunDir.clone().normalize() }, lambert = () => new THREE.MeshLambertMaterial({ map: tex, vertexColors: true });
  const depth = () => new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });

  // ---- people and cows
  const uBones = { value: null };
  const U = { uBones, uSunDir }, sPos = 'vec3(dot(bR0, vec4(position, 1.0)), dot(bR1, vec4(position, 1.0)), dot(bR2, vec4(position, 1.0)))', sNor = 'normalize(vec3(dot(bR0.xyz, normal), dot(bR1.xyz, normal), dot(bR2.xyz, normal)))';
  const shout = `#ifdef USE_MAP\n if (aSkin.w > 0.5) vMapUv.y -= 0.125 * texelFetch(uBones, ivec2(${NB * 3}, int(aWho + 0.5)), 0).x;\n#endif`;
  const mat = dress(lambert(), U, SKIN_PARS, SKIN_MAIN, sPos, sNor, shout, 1.6), dmat = dress(depth(), U, SKIN_PARS, SKIN_MAIN, sPos, sNor);
  let mesh = null, data = null, rig = [], cowRig = [], lastNow = 0, starts = [];

  function reset(peds, cows = []) {
    if (mesh) { group.remove(mesh); mesh.geometry.dispose(); uBones.value.dispose(); }
    const bodies = [...peds.map((p, i) => { const K = dressUp(p, i, hash), m = buildPerson(K); if (crew) crew.extras(m, K); return { K, m }; }), ...cows.map((w, i) => { if (BEAST) return { m: BEAST.build() }; const P = BREEDS[i % 2 === 0 ? 0 : 1 + Math.floor(hash(i, 5) * 3)]; return { P, m: buildCow(P) }; })];
    let nv = 0, ni = 0; for (const b of bodies) { nv += b.m.p.length / 3; ni += b.m.i.length; }
    const P = new Float32Array(nv * 3), N = new Float32Array(nv * 3), T = new Float32Array(nv * 2), C = new Float32Array(nv * 3), S = new Uint8Array(nv * 4), W = new Uint8Array(nv), I = new Uint32Array(ni);
    const wt = new Float32Array(nv * 4); let v = 0, i = 0; starts = [];
    bodies.forEach((b, k) => { const m = b.m, n = m.p.length / 3; starts.push(i); P.set(m.p, v * 3); N.set(m.n, v * 3); T.set(m.t, v * 2); C.set(m.c, v * 3); wt.set(m.k, v * 4); W.fill(k, v, v + n); for (const a of m.i) I[i++] = a + v; v += n; }); starts.push(i);
    const g = new THREE.BufferGeometry(), at = (n, a, s) => g.setAttribute(n, new THREE.BufferAttribute(a, s));
    at('position', P, 3); at('normal', N, 3); at('uv', T, 2); at('color', C, 3); at('aSkin', wt, 4); at('aWho', W, 1); g.setIndex(new THREE.BufferAttribute(I, 1));
    data = new Float32Array(TW * 4 * Math.max(1, bodies.length));
    const bt = uBones.value = new THREE.DataTexture(data, TW, Math.max(1, bodies.length), THREE.RGBAFormat, THREE.FloatType); bt.needsUpdate = true;
    mesh = new THREE.Mesh(g, mat); mesh.customDepthMaterial = dmat; mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false; mesh.matrixAutoUpdate = false; mesh.name = 'people'; group.add(mesh);
    rig = peds.map((p, k) => { const K = bodies[k].K, seed = hash(k, 77); return { K, seed, s: K.H / 1.754 * PEOPLE_SCALE * scale, yaw: seed * 6.28, x: p.x, y: p.y, v: 0, ph: seed * 6.28, key: '', k: 1, T: .2, cur: new Float32Array(NB * 3), from: new Float32Array(NB * 3), q: new THREE.Quaternion(), qf: new THREE.Quaternion(), h: .95, hf: .95, shout: 0, head: 0, idle: k % 3 }; });
    cowRig = cows.map((w, k) => ({ row: peds.length + k, yaw: null, x: 0, y: 0, ph: k, g: 0, seed: hash(k, 31) }));
    stats.people = peds.length; stats.trianglesPeopleAndCows = ni / 3; stats.vertices = nv; lastNow = 0;
  }

  // ---- posing
  const M = Array.from({ length: NB }, () => new THREE.Matrix4()), L = new THREE.Matrix4(), O = new THREE.Matrix4(), V = new THREE.Vector3(), Sv = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1);
  const Q = new THREE.Quaternion(), Q2 = new THREE.Quaternion(), Q3 = new THREE.Quaternion(), E = new THREE.Euler(), Y = new THREE.Vector3(0, 1, 0), X = new THREE.Vector3(1, 0, 0), Zx = new THREE.Vector3(0, 0, 1), nrm = new THREE.Vector3();
  const A = new Float32Array(NB * 3);   // the pose wanted: x, y, z turns for each bone
  const set = (b, x, y, z) => { A[b * 3] = x; A[b * 3 + 1] = y; A[b * 3 + 2] = z; };
  // limbs in plain terms. s: -1 left, 1 right. fwd: swung forward, out: away from the body, elbow bent, turn: the forearm across the chest
  const arm = (s, fwd, out, elbow, turn = 0) => { set(s < 0 ? B.ARL : B.ARR, fwd > 1.8 ? s * out : -s * out, 0, fwd); set(s < 0 ? B.FOL : B.FOR, 0, s * turn, elbow); };
  const leg = (s, fwd, knee, out = 0, foot = 0) => { set(s < 0 ? B.THL : B.THR, -s * out, 0, fwd); set(s < 0 ? B.SHL : B.SHR, 0, 0, -knee); set(s < 0 ? B.FTL : B.FTR, 0, 0, foot); };
  const wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), ease = t => t * t * (3 - 2 * t), clamp = (v, a, b) => v < a ? a : v > b ? b : v;
  const tiltTo = (x, y, d) => Q3.setFromUnitVectors(Y, nrm.set(groundH(x - d, y) - groundH(x + d, y), 2 * d, groundH(x, y - d) - groundH(x, y + d)).normalize());
  function write(row, k, m) { const e = m.elements, o = (row * TW + k * 3) * 4; for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) data[o + r * 4 + c] = e[c * 4 + r]; }

  function person(p, o, row, t, dt, player) {
    const K = o.K, dx = p.x - o.x, dy = p.y - o.y, moved = Math.hypot(dx, dy), jump = moved > 60; o.x = p.x; o.y = p.y;
    if (dt > 0) o.v += ((jump ? 0 : moved / dt) - o.v) * Math.min(1, dt * 10);
    const down = p.state === 'down', fly = p.state === 'fly', walking = p.state === 'walk' && p.wait <= 0, running = walking && o.v > 62 * (K.H / 1.75), angry = p.angry > 0, say = !!p.say, hop = p.jump > 0, up = down && p.downT < .5;
    const key = fly ? 'fly' : up ? 'up' : down ? 'down' : hop ? 'hop' : angry ? 'angry' : running ? 'run' : walking ? 'walk' : say ? 'say' : 'stand';
    if (key !== o.key) { o.from.set(o.cur); o.qf.copy(o.q); o.hf = o.h; o.T = { fly: .12, down: .22, up: .4, angry: .4, hop: .1 }[key] || .22; o.k = o.key === '' ? 1 : 0; o.key = key; }
    o.k = Math.min(1, o.k + dt / o.T); const e = ease(o.k);
    // which way they face: where they're going, or at whoever's to blame
    let want = o.yaw; const who = (angry || say || hop) && !walking ? p.hitBy || p.fleeC || player : null;
    if ((walking || fly) && moved > .02 && !jump) want = Math.atan2(dy, dx); else if (who) want = Math.atan2(who.y - p.y, who.x - p.x);
    o.yaw += wrap(want - o.yaw) * Math.min(1, dt * (fly ? 20 : 8));
    // ---- the pose
    A.fill(0); const sd = o.seed * 6.28, br = Math.sin(t * 1.7 + sd), st = K.stoop || 0; let shout = 0, lie = 0, hop0 = 0;
    const coat = K.top.hem < .7 ? .72 : 1, bagR = K.prop && K.prop !== 'phone', bagOut = K.prop === 'board' ? .34 : .16;
    if (key === 'walk' || key === 'run') {
      const run = key === 'run', a = run ? Math.min(.85, .5 + o.v * .0022) * coat : clamp(.2 + o.v / o.s * .125, .2, .56) * coat, stride = 4 * .87 * o.s * Math.sin(a) * (run ? 1.7 : 1);
      if (!jump) o.ph += moved / stride * 6.2832;
      for (const s of [-1, 1]) { const f = o.ph + (s > 0 ? 0 : Math.PI), sn = Math.sin(f), kn = (run ? .25 : .08) + (run ? 1.6 : .95) * Math.pow(Math.max(0, Math.cos(f + .45)), 1.4), th = a * sn + (run ? .22 : .05); leg(s, th, kn, .02, clamp((sn > 0 ? .3 * sn : .55 * sn) - (th - kn), -.7, .5)); }
      const sw = Math.sin(o.ph);
      if (run && o.idle !== 1) { arm(1, 2.6 + .3 * Math.sin(t * 17), .35 + .3 * Math.sin(t * 13 + 1), .5); arm(-1, 2.6 + .3 * Math.sin(t * 15 + 2), .35 + .3 * Math.sin(t * 14), .5); }   // run, arms in the air
      else { const am = run ? .9 : .5 * a / .5; arm(1, -am * sw + (run ? .1 : .04), .12, (run ? 1.5 : .22) + .15 * Math.max(0, -sw)); arm(-1, am * sw + (run ? .1 : .04), .12, (run ? 1.5 : .22) + .15 * Math.max(0, sw)); }
      if (!run && K.prop === 'cup') arm(1, .25, .12, 1.45); else if (!run && K.prop === 'stick') arm(1, .25 - .3 * sw, .16, .35); else if (!run && bagR) arm(1, -.12 * sw, bagOut, .1);
      set(B.PEL, 0, .1 * sw, 0); set(B.CHEST, 0, -.2 * sw, -(run ? .22 : .04) - st); set(B.HEAD, 0, .1 * sw, (run ? .1 : 0) + st * .8); if (run) { shout = 1; hop0 = .05 * Math.abs(Math.cos(o.ph)); }
      if (say && !run) { shout = 1; arm(-1, 2.6, .3 + .3 * Math.sin(t * 9), .5); }
    } else if (key === 'stand' || key === 'say') {
      const sway = Math.sin(t * .6 + sd) * .03; leg(1, .03, .05, .03 + sway, .02); leg(-1, -.02, .06, .05 - sway, .03); set(B.CHEST, 0, .1 * Math.sin(t * .35 + sd), -.02 + br * .012 - st);
      set(B.HEAD, 0, .55 * Math.sin(t * .5 + sd * 2) * Math.max(0, Math.sin(t * .23 + sd)), st * .7);
      arm(1, .04 + br * .02, .13, .22); arm(-1, .04 - br * .02, .13, .22);
      if (K.prop === 'phone') { arm(1, .5, .1, 1.75, .35); arm(-1, .15, .16, .6, .5); set(B.HEAD, 0, .15, -.42); }
      else if (K.prop === 'cup') arm(1, .25 + Math.max(0, Math.sin(t * .4 + sd) - .8) * 2.4, .12, 1.45 + Math.max(0, Math.sin(t * .4 + sd) - .8) * 3, .3);
      else if (K.prop === 'stick') arm(1, .3, .24, .3); else if (bagR) arm(1, .06, bagOut, .1);
      else if (K.face === 'priest') { arm(1, .22, .1, 1.15, .85); arm(-1, .22, .1, 1.1, .85); }
      else if (o.idle === 2) { arm(1, .42, .1, 1.62, 1.1); arm(-1, .36, .1, 1.7, 1.1); }   // arms folded
      if (key === 'say') { shout = Math.sin(t * 14) > -.4 ? 1 : 0;
        if (p.kind === 'child' && p.grandaCd > 0) { set(B.HEAD, 0, .55 * Math.sin(t * 10), 0); arm(1, .42, .1, 1.62, 1.1); arm(-1, .36, .1, 1.7, 1.1); }   // "No you're not."
        else { arm(-1, 2.45, .4 + .35 * Math.sin(t * 9), .6); set(B.HEAD, 0, 0, .08 + st * .7); } }
    } else if (key === 'angry') {
      leg(1, .12, .1, .1, -.02); leg(-1, -.1, .08, .1, .04); set(B.CHEST, 0, .12 * Math.sin(t * 8), -.14 - st * .5); set(B.HEAD, .06 * Math.sin(t * 15), 0, .1 + st * .4); shout = Math.sin(t * 17) > -.5 ? 1 : 0;
      const f = Math.sin(t * 15); arm(1, 2.25 + .15 * f, .55, .75 + .45 * f); if (o.idle === 1) arm(-1, 1.5, .5, .5 + .3 * Math.sin(t * 9)); else arm(-1, -.35, .75, 1.35, .3);   // shaking a fist, the other on the hip
    } else if (key === 'hop') { shout = 1; arm(1, 2.3, .8, .5); arm(-1, 2.3, .8, .5); leg(1, .35, .7, .15, -.2); leg(-1, .1, .5, .15, -.2); set(B.HEAD, 0, 0, .15); hop0 = Math.sin(clamp(p.jump / .6, 0, 1) * Math.PI) * .7; }
    else if (key === 'fly') { shout = 1; const f = t * 12 + sd;
      arm(1, .5 * Math.sin(f), 1.75 + .5 * Math.sin(f * 1.1), .35); arm(-1, .5 * Math.sin(f + 2), 1.75 + .5 * Math.sin(f * .9 + 1), .35); leg(1, .7 * Math.sin(f * .9), .5 + .4 * Math.sin(f), .4, -.4); leg(-1, .7 * Math.sin(f * .9 + 2.6), .5 + .4 * Math.sin(f + 2), .4, -.4); set(B.HEAD, 0, .2 * Math.sin(f), .2);
    } else if (key === 'down') { lie = p.lieA > 0 ? 1 : -1; const w = Math.sin(t * 3 + sd) * .06;
      if (lie > 0) { arm(1, .15, 1.35, .5 + w); arm(-1, .1, .8, 1.2, .2); leg(1, .75 + w, 1.25, .12, .2); leg(-1, .0, .06, .28, -.5); set(B.HEAD, 0, .35 + w * 2, .05); }
      else { arm(1, -.05, 2.3, .4); arm(-1, -.05, 1.1, .7, 1); leg(1, .02, .1, .2, -.9); leg(-1, .1, .7 + w * 3, .3, -.9); set(B.HEAD, 0, 1.1, .1); set(B.CHEST, 0, 0, .05); }
    } else { leg(1, 1.75, 2.2, .18, .35); leg(-1, 1.5, 2.25, .18, .5); arm(1, .75, .2, .25); arm(-1, .9, .25, .4); set(B.CHEST, 0, 0, -.55); set(B.HEAD, .25 * Math.sin(t * 9), 0, .3); }   // getting up: a crouch, shaking the head
    for (let k = 0; k < A.length; k++) o.cur[k] = o.from[k] + (A[k] - o.from[k]) * e;
    // ---- the hips: how high (so the lower foot is on the ground), and which way up
    const C = o.cur, reach = (h, s) => .415 * Math.cos(C[h * 3 + 2]) + .415 * Math.cos(C[h * 3 + 2] + C[s * 3 + 2]);
    if (fly) { Q.setFromAxisAngle(Y, -o.yaw).multiply(Q2.setFromAxisAngle(Zx, -p.rot)).multiply(Q2.setFromAxisAngle(Y, sd + p.rot * .3)); }
    else { Q.setFromAxisAngle(Y, -o.yaw); if (lie) Q.multiply(Q2.setFromAxisAngle(Zx, lie * Math.PI / 2)).premultiply(tiltTo(p.x, p.y, 7)); }
    const hgt = fly ? .95 : lie ? .15 + (K.belly || 0) * (lie < 0) : Math.max(reach(B.THL, B.SHL), reach(B.THR, B.SHR)) + .12 + hop0;
    o.q.copy(o.qf).slerp(Q, e); o.h = o.hf + (hgt - o.hf) * e;
    // ---- bones to matrices
    const s = o.s, bh = o.h, gy = groundH(p.x, p.y) + p.z;
    L.compose(V.set(p.x, gy + bh * s, p.y), o.q, Sv.set(s, s, s));
    for (let b = 0; b < NB; b++) {
      const pv = PIVOT[b], par = PARENT[b]; E.set(C[b * 3], C[b * 3 + 1], C[b * 3 + 2]); Q.setFromEuler(E);
      if (b === 0) { M[0].copy(L).multiply(O.compose(V.set(0, 0, 0), Q, one)); }
      else { const pp = PIVOT[par], hs = b === B.HEAD ? K.head || 1.13 : 1; O.compose(V.set(pv[0] - pp[0], pv[1] - pp[1], pv[2] - pp[2]), Q, Sv.set(hs, hs, hs)); M[b].multiplyMatrices(M[par], O); }
      if (b === B.PROP && K.prop && K.prop !== 'phone' && !fly && !lie && !(K.prop === 'stick' && (key === 'angry' || key === 'run')) && key !== 'hop') {   // bags, cups and sticks hang or stand upright
        const m = M[b].elements; Q.setFromAxisAngle(Y, -o.yaw).multiply(Q2.setFromAxisAngle(Zx, K.prop === 'stick' ? (walking ? .22 * Math.sin(o.ph) : .06) : K.prop === 'cup' ? 0 : .12 * Math.sin(o.ph + .6))); V.set(m[12], m[13], m[14]); M[b].compose(V, Q, Sv.set(s, s, s)); }
    }
    for (let b = 0; b < NB; b++) { const pv = PIVOT[b]; write(row, b, O.copy(M[b]).multiply(L.makeTranslation(-pv[0], -pv[1], -pv[2]))); }
    data[(row * TW + NB * 3) * 4] = shout;
  }

  function cow(w, o, t, dt) {
    const want = w.a + (w.dirn > 0 ? Math.PI / 2 : -Math.PI / 2); if (o.yaw === null) { o.yaw = want; o.x = w.x; o.y = w.y; }
    const walking = w.wait <= 0, moved = Math.hypot(w.x - o.x, w.y - o.y); o.x = w.x; o.y = w.y; o.yaw += wrap(want - o.yaw) * Math.min(1, dt * 1.6);
    const s = (BEAST ? BEAST.scale : COW_SCALE) * scale; if (moved < 60) o.ph += moved / (s * 1.05) * 6.2832; o.g += ((walking ? 0 : 1) - o.g) * Math.min(1, dt * 1.5);
    const moo = w.mooT > 0, graze = moo ? 0 : o.g * clamp(Math.sin(t * .3 + o.seed * 9) * 2 + 1, 0, 1); A.fill(0);
    if (BEAST) BEAST.pose(set, o, t, moo, clamp);
    else { set(CB.NECK, 0, moo ? 0 : .25 * Math.sin(t * .5 + o.seed * 5) * (1 - graze), moo ? .35 : -1.05 * graze + .05 * Math.sin(o.ph * 2) * (1 - o.g)); set(CB.HEAD, .04 * Math.sin(t * 5) * graze, 0, moo ? .3 : -.3 * graze);
    for (let k = 0; k < 4; k++) { const f = o.ph + [Math.PI / 2, Math.PI * 1.5, 0, Math.PI][k], g = 1 - o.g, c = Math.pow(Math.max(0, Math.cos(f + .4)), 1.4); set(CB.U0 + k, 0, 0, .3 * Math.sin(f) * g); set(CB.L0 + k, 0, 0, (k > 1 ? .55 : -.8) * c * g); }
    set(CB.TAIL, .35 * Math.sin(t * 1.7 + o.seed * 7) * Math.max(0, Math.sin(t * .6 + o.seed)), 0, -.06); }
    const y = groundH(w.x, w.y); Q.setFromAxisAngle(Y, -o.yaw).premultiply(tiltTo(w.x, w.y, 12)); if (BEAST) Q.multiply(Q2.setFromAxisAngle(X, BEAST.waddle * Math.sin(o.ph) * (1 - o.g)));   // (a roll from foot to foot)
    L.compose(V.set(w.x, y + (CPV[0][1] - .015 * Math.abs(Math.sin(o.ph)) * (1 - o.g)) * s, w.y), Q, Sv.set(s, s, s)); M[0].copy(L);
    for (let b = 1; b < NCB; b++) { const pv = CPV[b], pp = CPV[CPR[b]]; E.set(A[b * 3], A[b * 3 + 1], A[b * 3 + 2]); O.compose(V.set(pv[0] - pp[0], pv[1] - pp[1], pv[2] - pp[2]), Q.setFromEuler(E), one); M[b].multiplyMatrices(M[CPR[b]], O); }
    for (let b = 0; b < NCB; b++) { const pv = CPV[b]; write(o.row, b, O.copy(M[b]).multiply(L.makeTranslation(-pv[0], -pv[1], -pv[2]))); }
  }

  // ---- sheep
  const S_PARS = BIRD ? BIRD.pars : SHEEP_PARS, S_MAIN = BIRD ? BIRD.main : SHEEP_MAIN, S_SIZE = BIRD ? BIRD.scale : SHEEP_SCALE, S_MID = BIRD ? BIRD.mid : .5, S_STEP = BIRD ? BIRD.step : .62;
  const SU = { uPiv: { value: (BIRD ? BIRD.pivot : SPIVOT).map(p => new THREE.Vector3(...p)) }, uSunDir }, spp = 'sM * (position - sP) + sP', snn = 'sM * normal';
  const sg = (() => { const m = BIRD ? BIRD.build(hash) : buildSheep(hash), g = new THREE.BufferGeometry(), f = (a, n) => new THREE.Float32BufferAttribute(a, n); g.setAttribute('position', f(m.p, 3)); g.setAttribute('normal', f(m.n, 3)); g.setAttribute('uv', f(m.t, 2)); g.setAttribute('color', f(m.c, 3)); g.setAttribute('aSkin', f(m.k, 4)); g.setIndex(m.i); return g; })();
  const aAnim = new THREE.InstancedBufferAttribute(new Float32Array(MAX_SHEEP * 4), 4), aMark = new THREE.InstancedBufferAttribute(new Float32Array(MAX_SHEEP * 4), 4);
  aAnim.setUsage(THREE.DynamicDrawUsage); aMark.setUsage(THREE.DynamicDrawUsage); sg.setAttribute('aAnim', aAnim); sg.setAttribute('aMark', aMark);
  const flock = new THREE.InstancedMesh(sg, dress(lambert(), SU, S_PARS, S_MAIN, spp, snn, '', 1.25), MAX_SHEEP); flock.customDepthMaterial = dress(depth(), SU, S_PARS, S_MAIN, spp, snn);
  flock.castShadow = flock.receiveShadow = true; flock.frustumCulled = false; flock.count = 0; flock.name = 'sheep'; group.add(flock);
  const stats = { people: 0, trianglesPeopleAndCows: 0, trianglesPerSheep: sg.index.count / 3, vertices: 0 }, MARK = ['#2d5fb8', '#c0353a', '#2f8f55', '#d8742a'].map(lin);
  const sheepRig = new WeakMap();
  function oneSheep(w, i, n, t, dt) {
    let o = sheepRig.get(w); if (!o) sheepRig.set(w, o = { yaw: hash(i, 3) * 6.28, x: w.x, y: w.y, ph: hash(i, 4) * 6, g: 0, k: 0 });
    const s = S_SIZE * scale * (.92 + hash(i, 8) * .16), moved = Math.hypot(w.x - o.x, w.y - o.y), walking = w.state === 'walk' && w.wait <= 0;
    if (walking && moved > .02 && moved < 60) o.yaw += wrap(Math.atan2(w.y - o.y, w.x - o.x) - o.yaw) * Math.min(1, dt * 6); o.x = w.x; o.y = w.y; if (moved < 60) o.ph += moved / (s * S_STEP) * 6.2832;
    const down = w.state === 'down', fly = w.state === 'fly'; o.k += ((down ? 1 : 0) - o.k) * Math.min(1, dt * 14); o.g += ((w.state === 'walk' && !walking && hash(i, 9) < .8 ? 1 : 0) - o.g) * Math.min(1, dt * 3);
    Q.setFromAxisAngle(Y, -o.yaw); let lift = S_MID;
    if (fly) Q.multiply(Q2.setFromAxisAngle(Zx, w.rot)); else { if (o.k > .01) { E.set(Math.PI * o.k, 0, 0); Q.multiply(Q2.setFromEuler(E)); lift = S_MID * (1 - .4 * o.k); } Q.premultiply(tiltTo(w.x, w.y, 6)); }
    // (turned about its middle, half a metre up)
    V.set(0, -S_MID * s, 0).applyQuaternion(Q); V.x += w.x; V.z += w.y; V.y += groundH(w.x, w.y) + w.z + lift * s + (walking ? Math.abs(Math.sin(o.ph)) * .02 * s : 0);
    flock.setMatrixAt(n, L.compose(V, Q, Sv.set(s, s, s)));
    aAnim.setXYZW(n, fly || down ? t * 9 + i : o.ph, walking ? .45 : 0, fly || down ? .3 : -1.15 * o.g + (walking ? .06 * Math.sin(o.ph * 2) : 0), fly || down ? .7 : 0);
    const c = MARK[Math.floor(i / 3) % MARK.length]; aMark.setXYZW(n, c[0], c[1], c[2], .86 + hash(i, 6) * .2);   // (each trio is one farmer's: the same colour mark)
  }

  // ---- once a frame
  function sync(now, peds, sheep, cows, { cams = [], player = null } = {}) {
    if (!mesh || peds.length !== rig.length) reset(peds, cows);
    const t = now / 1000, dt = lastNow ? clamp((now - lastNow) / 1000, 0, .1) : 0; lastNow = now;
    const seen = (x, y) => { if (!cams.length) return true; for (const c of cams) { const e = c.matrixWorld.elements, ax = x - e[12], az = y - e[14], d = Math.hypot(ax, az); if (d < 500 || (d < maxDist && (ax * -e[8] + az * -e[10]) > -.1 * d)) return true; } return false; };
    let n = 0, lo = -1, hi = -1; const mark = r => { if (lo < 0) lo = r; hi = r; };
    peds.forEach((p, i) => { if (seen(p.x, p.y)) { person(p, rig[i], i, t, dt, player); n++; mark(i); } else { rig[i].x = p.x; rig[i].y = p.y; rig[i].key = ''; data.fill(0, i * TW * 4, (i + 1) * TW * 4); } });
    cows.forEach((w, i) => { const o = cowRig[i]; if (seen(w.x, w.y)) { cow(w, o, t, dt); mark(o.row); } else { o.yaw = null; data.fill(0, o.row * TW * 4, (o.row + 1) * TW * 4); } });
    mesh.visible = lo >= 0; if (lo >= 0) mesh.geometry.setDrawRange(starts[lo], starts[hi + 1] - starts[lo]);   // (each village's people come together, so most of the others are skipped)
    uBones.value.needsUpdate = true; stats.drawnPeople = n; n = 0;
    sheep.forEach((w, i) => { if (n < MAX_SHEEP && seen(w.x, w.y)) oneSheep(w, i, n++, t, dt); });
    flock.count = n; flock.visible = n > 0; flock.instanceMatrix.needsUpdate = aAnim.needsUpdate = aMark.needsUpdate = true; stats.drawnSheep = n;
  }
  function dispose() { if (mesh) { mesh.geometry.dispose(); uBones.value.dispose(); } sg.dispose(); flock.dispose(); mat.dispose(); dmat.dispose(); tex.dispose(); }
  return { group, reset, sync, dispose, stats, texture: tex };
}
