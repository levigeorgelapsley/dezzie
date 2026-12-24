// Palms: the stout Canary Island date palm (a pineapple-barked trunk under a big round head of arching feather fronds, with
// orange stalks) and the tall, thin Washingtonia (a small head of fans over a skirt of dead ones). Two shapes of each, one
// sheet drawn in code, instanced; a lighter shape far off. Also says which tree in Sea Point is what.
const PI = Math.PI, TAU = PI * 2, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), lerp = (a, b, t) => a + (b - a) * t;

// what grows where: palms and wind-bent milkwoods by the sea and the streets, stone pines up the hill (looks only: the trees
// and their sizes are the map's own). 'date' and 'fan' are drawn here; the numbers are real/foliage.js's species
export function capeTree(t, i, hash, h, shoreD) {
  const a = hash(i, 811), nb = hash(Math.floor(t.x / 700) + 31, Math.floor(t.y / 700) + 5);
  if (h > 560) return a < 0.86 ? 4 : 2;
  if (shoreD < 700) return a < 0.45 ? 'date' : a < 0.72 ? 'fan' : 2;
  return nb < 0.36 ? (a < 0.42 ? 'fan' : a < 0.72 ? 'date' : a < 0.86 ? 4 : 0) : a < 0.18 ? 'date' : a < 0.36 ? 'fan' : a < 0.55 ? 4 : a < 0.74 ? 0 : 2;
}

const N = 1024, FROND = [0, 0, 256, 1024], FAN = [256, 0, 512, 512], DEAD = [256, 512, 512, 512], BARK = [768, 0, 256, 512], RING = [768, 512, 256, 480], STALK = [768, 996, 256, 24];
function paint(hash) {
  const c = document.createElement('canvas'); c.width = c.height = N; const x = c.getContext('2d');
  // a feather frond, stalk at the bottom: hundreds of narrow leaflets, darker below, sunlit at the tips
  for (let k = 0; k < 220; k++) {
    const f = k / 220, sd = k % 2 ? 1 : -1, y = 1010 - f * 985, w = 118 * Math.pow(Math.sin(PI * clamp(f * 0.86 + 0.1, 0, 1)), 0.62) * (0.86 + hash(k, 1) * 0.16), up = 46 + 50 * f + hash(k, 2) * 20, g = 0.62 + hash(k, 3) * 0.5;
    x.fillStyle = `rgb(${74 * g + 18 * f | 0},${104 * g + 14 * f | 0},${44 * g | 0})`; x.beginPath(); x.moveTo(128 + sd * 2, y + 4); x.quadraticCurveTo(128 + sd * w * 0.55, y - up * 0.30, 128 + sd * w, y - up); x.quadraticCurveTo(128 + sd * w * 0.5, y - up * 0.55, 128 + sd * 2, y - 7); x.fill();
  }
  { const g = x.createLinearGradient(0, 1024, 0, 0); g.addColorStop(0, '#b09a4e'); g.addColorStop(0.4, '#9a9c50'); g.addColorStop(1, '#7f9148'); x.fillStyle = g; x.beginPath(); x.moveTo(119, 1024); x.lineTo(126.5, 10); x.lineTo(129.5, 10); x.lineTo(137, 1024); x.fill(); }
  const fan = ([X, Y, W, H], col, droop) => { x.save(); x.beginPath(); x.rect(X, Y, W, H); x.clip(); x.translate(X + W / 2, Y + H * 0.80); const n = 46; for (let k = 0; k < n; k++) { const f = k / (n - 1), a = -PI / 2 + (f - 0.5) * PI * 1.36, l = W * 0.47 * (0.9 + 0.1 * hash(k, 5)) * (0.86 + 0.14 * Math.sin(f * PI)), g = (k % 2 ? 0.8 : 1.06) + hash(k, 6) * 0.14; x.fillStyle = col(g); x.save(); x.rotate(a); x.beginPath(); x.moveTo(0, -3); x.lineTo(l * 0.62, -8.5); x.lineTo(l, -1 + droop * 6); x.lineTo(l * 0.62, 8.5); x.lineTo(0, 3); x.fill(); x.fillStyle = 'rgba(30,40,10,.28)'; x.fillRect(0, -0.6, l * 0.9, 1.6); x.restore(); } x.fillStyle = col(1.2); x.fillRect(-4, 0, 8, H * 0.2); x.restore(); };
  fan(FAN, g => `rgb(${88 * g | 0},${116 * g | 0},${54 * g | 0})`, 1); fan(DEAD, g => `rgb(${142 * g | 0},${112 * g | 0},${70 * g | 0})`, 3);
  // date palm bark: a lattice of old frond bases; Washingtonia bark: grey-brown, ringed and cracked
  { const [X, Y, W, H] = BARK; x.fillStyle = '#3a2e22'; x.fillRect(X, Y, W, H); for (let r = 0; r < 17; r++) for (let k = -1; k < 9; k++) { const a = X + k * 32 + (r % 2 ? 16 : 0), b = Y + r * 32, g = 0.7 + hash(k + 20, r) * 0.5; x.save(); x.beginPath(); x.rect(X, Y, W, H); x.clip(); x.fillStyle = `rgb(${128 * g | 0},${101 * g | 0},${72 * g | 0})`; x.beginPath(); x.moveTo(a, b - 15); x.lineTo(a + 14.5, b); x.lineTo(a, b + 13); x.lineTo(a - 14.5, b); x.fill(); x.fillStyle = `rgba(214,188,146,${0.35 + hash(k, r) * 0.3})`; x.beginPath(); x.moveTo(a, b - 15); x.lineTo(a + 14, b); x.lineTo(a - 14, b); x.fill(); x.restore(); } }
  { const [X, Y, W, H] = RING; x.fillStyle = '#8d7f6d'; x.fillRect(X, Y, W, H); for (let r = 0; r < 60; r++) { const g = 0.72 + hash(r, 9) * 0.5; x.fillStyle = `rgba(${120 * g | 0},${106 * g | 0},${88 * g | 0},.75)`; x.fillRect(X, Y + r * 8, W, 6); x.fillStyle = 'rgba(40,32,24,.5)'; x.fillRect(X, Y + r * 8 + 6, W, 2); } for (let k = 0; k < 60; k++) { x.fillStyle = 'rgba(38,30,22,.45)'; x.fillRect(X + hash(k, 11) * W, Y + hash(k, 12) * H, 2, 20 + hash(k, 13) * 60); } }
  x.fillStyle = '#c08a45'; x.fillRect(...STALK); return c;
}

class B {
  constructor() { this.p = []; this.n = []; this.t = []; this.c = []; this.i = []; }
  v(p, n, t, s) { this.p.push(...p); this.n.push(...n); this.t.push(t[0] / N, t[1] / N); this.c.push(s, s, s); return this.p.length / 3 - 1; }
  geo(THREE) { const g = new THREE.BufferGeometry(), f = (a, n) => new THREE.Float32BufferAttribute(a, n); g.setAttribute('position', f(this.p, 3)); g.setAttribute('normal', f(this.n, 3)); g.setAttribute('uv', f(this.t, 2)); g.setAttribute('color', f(this.c, 3)); g.setIndex(this.i); return g; }
}
function trunk(b, pts, cell, seg, turns) {
  let prev = null; pts.forEach(([x, y, z, r, v], j) => { const ring = []; for (let k = 0; k <= seg; k++) { const a = k / seg * TAU, c = Math.cos(a), s = Math.sin(a); ring.push(b.v([x + c * r, y, z + s * r], [c, 0.12, s], [cell[0] + 2 + (k / seg * turns % 1.0001) * (cell[2] - 4), cell[1] + cell[3] - 4 - v * (cell[3] - 8)], 0.9)); } if (prev) for (let k = 0; k < seg; k++) b.i.push(prev[k], ring[k], ring[k + 1], prev[k], ring[k + 1], prev[k + 1]); prev = ring; });
}
// one frond: from o, heading a round, starting at pitch e and bending over by bend; folded along its rib
function frond(b, o, a, e, len, bend, wid, seg, fold, shade, roll = 0) {
  const ca = Math.cos(a), sa = Math.sin(a), sx = -sa, sz = ca; let x = o[0], y = o[1], z = o[2], pv = null;
  for (let j = 0; j <= seg; j++) {
    const f = j / seg, p = e - bend * Math.pow(f, 1.25), cp = Math.cos(p), sp = Math.sin(p), v = 1022 - f * 1018, dn = [-sp * ca, cp, -sp * sa], w = wid, fd = fold * (0.4 + 0.6 * f);
    const side = s => b.v([x + sx * s * w - dn[0] * fd * w + sx * roll * f * 0, y - dn[1] * fd * w - Math.abs(cp) * 0, z + sz * s * w - dn[2] * fd * w], [dn[0] * 0.8 + sx * s * 0.45, dn[1] * 0.8 + 0.3, dn[2] * 0.8 + sz * s * 0.45], [128 + s * 126, v], shade * (0.75 + 0.35 * f));
    const m = b.v([x, y, z], [dn[0], dn[1] + 0.25, dn[2]], [128, v], shade * (0.62 + 0.45 * f)), l = side(-1), r = side(1); if (pv) b.i.push(pv[1], pv[0], m, pv[1], m, l, pv[0], pv[2], r, pv[0], r, m); pv = [m, l, r];
    const st = len / seg; x += ca * cp * st; y += sp * st; z += sa * cp * st;
  }
}
function fanLeaf(b, o, a, e, stalk, size, cell, shade, droop) {
  const ca = Math.cos(a), sa = Math.sin(a), sx = -sa, sz = ca, ce = Math.cos(e), se = Math.sin(e), P = (l, s, d) => [o[0] + ca * (ce * l + se * d) + sx * s, o[1] + se * l - ce * d, o[2] + sa * (ce * l + se * d) + sz * s], n = [-se * ca, ce + 0.3, -se * sa];
  const uv = (u, v) => [cell[0] + cell[2] * (0.5 + u * 0.5), cell[1] + cell[3] * (0.98 - v * 0.97)], q = (l, s, d, u, v, k) => b.v(P(l, s, d), n, uv(u, v), shade * k);
  const A = [q(stalk, -size * 0.5, size * 0.1, -1, 0, 0.7), q(stalk, 0, 0, 0, 0, 0.7), q(stalk, size * 0.5, size * 0.1, 1, 0, 0.7)], C = [q(stalk + size * 0.55, -size * 0.52, size * (0.16 + droop * 0.2), -1, 0.55, 0.95), q(stalk + size * 0.55, 0, size * droop * 0.1, 0, 0.55, 0.95), q(stalk + size * 0.55, size * 0.52, size * (0.16 + droop * 0.2), 1, 0.55, 0.95)], D = [q(stalk + size * 0.98, -size * 0.5, size * (0.3 + droop * 0.6), -1, 1, 1.1), q(stalk + size, 0, size * droop * 0.42, 0, 1, 1.1), q(stalk + size * 0.98, size * 0.5, size * (0.3 + droop * 0.6), 1, 1, 1.1)];
  for (const [g, h] of [[A, C], [C, D]]) for (let k = 0; k < 2; k++) b.i.push(g[k], g[k + 1], h[k + 1], g[k], h[k + 1], h[k]);
}
// (sizes in tree radii, like real/foliage.js: the crown of a tree of radius 1)
function growDate(hash, s, lo) {
  const b = new B(), H = 2.5 + s * 0.7, R = i => hash(i, 700 + s * 13), lean = [0.12 * (s ? 1 : -1), 0.06]; const at = f => [lean[0] * f * f, H * f, lean[1] * f * f];
  trunk(b, lo ? [[0, -0.2, 0, 0.3, 0], [...at(1), 0.27, 0.98]] : [[0, -0.2, 0, 0.42, 0], [0, 0.1, 0, 0.31, 0.06], [...at(0.35), 0.245, 0.35], [...at(0.8), 0.25, 0.78], [...at(0.93), 0.36, 0.92], [...at(1.03), 0.2, 1]], BARK, lo ? 5 : 10, 1);
  const n = lo ? 17 : 46; for (let k = 0; k < n; k++) { const f = (k + 0.5) / n, a = k * 2.39996 + R(k) * 0.3, e = lerp(1.42, -0.62, Math.pow(f, 0.9)) + (R(k + 60) - 0.5) * 0.16, len = lerp(1.35, 1.86, Math.sin(f * PI)) * (0.94 + R(k + 120) * 0.14); const t = at(1); frond(b, [t[0] + Math.cos(a) * 0.12, t[1] - f * 0.12, t[2] + Math.sin(a) * 0.12], a, e, len, 1.15 + f * 0.25, lo ? 0.40 : 0.27, lo ? 3 : 6, lo ? 0.3 : 0.42, 1.12 - f * 0.42); }
  if (!lo) for (let k = 0; k < 7; k++) { const a = k * 0.9 + 0.3, t = at(0.98), P = (r, y) => [t[0] + Math.cos(a) * r, t[1] + y, t[2] + Math.sin(a) * r], w = 0.035, sx = -Math.sin(a) * w, sz = Math.cos(a) * w, u = v => [STALK[0] + 4 + v * 200, STALK[1] + 12], q = [P(0.2, 0), P(0.62, -0.02), P(0.8, -0.42)]; for (let j = 0; j < 2; j++) { const c = q[j], d = q[j + 1], e = [[c[0] - sx, c[1], c[2] - sz], [c[0] + sx, c[1], c[2] + sz], [d[0] + sx * 1.6, d[1], d[2] + sz * 1.6], [d[0] - sx * 1.6, d[1], d[2] - sz * 1.6]].map((p, m) => b.v(p, [0, 1, 0], u(m / 4), 0.85)); b.i.push(e[0], e[1], e[2], e[0], e[2], e[3]); } }
  return b;
}
function growFan(hash, s, lo) {
  const b = new B(), H = 5.2 + s * 1.1, R = i => hash(i, 760 + s * 17), at = f => [0.22 * Math.sin(f * 2.2 + s * 2) * f, H * f, 0.14 * f * f];
  trunk(b, lo ? [[0, -0.2, 0, 0.17, 0], [...at(1), 0.1, 1]] : [[0, -0.2, 0, 0.27, 0], [0, 0.25, 0, 0.165, 0.05], [...at(0.35), 0.125, 0.4], [...at(0.7), 0.105, 0.75], [...at(1), 0.1, 1]], RING, lo ? 4 : 8, 1);
  const t = at(0.985), n = lo ? 12 : 30; for (let k = 0; k < n; k++) { const f = (k + 0.5) / n, a = k * 2.39996, e = lerp(1.35, -0.5, f) + (R(k) - 0.5) * 0.2; fanLeaf(b, [t[0], t[1] - f * 0.14, t[2]], a, e, 0.34 + 0.14 * R(k + 40), (lo ? 1.0 : 0.82) * (0.9 + R(k + 80) * 0.2), FAN, 1.12 - f * 0.4, 0.55); }
  const m = lo ? 5 : 15; for (let k = 0; k < m; k++) { const f = k / m, a = k * 2.1, y = t[1] - 0.18 - f * 0.75; fanLeaf(b, [at(0.95)[0] + Math.cos(a) * 0.05, y, at(0.95)[2] + Math.sin(a) * 0.05], a, -1.12 - 0.28 * R(k + 120), 0.12, lo ? 0.95 : 0.72, DEAD, 0.82, 0.05); }
  return b;
}

export function createPalms({ THREE, renderer, scene, trees, groundH, hash, anisotropy = 4 }) {
  const cv = paint(hash), tex = new THREE.CanvasTexture(cv); tex.flipY = false; tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = anisotropy;
  { // keep the fronds' edges green in the smaller copies: fill the empty parts with leaf colour, seen through zero alpha
    const x = cv.getContext('2d'), im = x.getImageData(0, 0, N, N), d = im.data; for (let i = 0; i < d.length; i += 4) if (d[i + 3] < 8) { const y = (i / 4 / N) | 0, X = (i / 4) % N, dead = y > 512 && X > 255; d[i] = dead ? 130 : 78; d[i + 1] = dead ? 102 : 104; d[i + 2] = dead ? 64 : 48; d[i + 3] = 1; } x.putImageData(im, 0, 0); }
  const msaa = renderer.getContext().getContextAttributes().antialias, uT = { value: 0 };
  const mat = new THREE.MeshLambertMaterial({ map: tex, vertexColors: true, side: THREE.DoubleSide, alphaTest: 0.35, alphaToCoverage: msaa });
  mat.onBeforeCompile = sh => {
    sh.uniforms.uT = uT;
    sh.vertexShader = 'uniform float uT;\n' + sh.vertexShader.replace('#include <begin_vertex>', `vec3 transformed = position; { vec2 o = instanceMatrix[3].xz; float w = max(0.0, length(position.xz) - 0.3); transformed.y += 0.045 * w * sin(uT * 1.7 + o.x * 0.02 + position.x * 3.0 + position.z * 2.0); transformed.x += (0.006 * position.y * position.y / 6.0 + 0.03 * w) * sin(uT * 1.05 + o.y * 0.013); }`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>', 'vec4 q = texture2D(map, vMapUv, -0.7); diffuseColor *= vec4(q.rgb * 1.32, q.a);')
      .replace('#include <normal_fragment_begin>', 'vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;')
      .replace('#include <lights_lambert_pars_fragment>', THREE.ShaderChunk.lights_lambert_pars_fragment.replace('saturate( dot( geometryNormal, directLight.direction ) )', 'saturate( dot( geometryNormal, directLight.direction ) * 0.72 + 0.28 )'));
  };
  mat.customProgramCacheKey = () => 'palms';
  const kinds = [[growDate, 0], [growDate, 1], [growFan, 0], [growFan, 1]], list = trees.map((t, i) => { const r = t.r * (t.sp === 'fan' ? 0.92 : 1) * (0.92 + hash(i, 5) * 0.2), li = 0.9 + hash(i, 8) * 0.24; return { x: t.x, z: t.y, g: groundH(t.x, t.y) - 1, r, y: 0.9 + hash(i, 6) * 0.3, k: (t.sp === 'fan' ? 2 : 0) + (hash(i, 7) > 0.5 ? 1 : 0), a: hash(i, 3) * TAU, li, d: 0 }; });
  const count = [0, 1, 2, 3].map(k => list.filter(t => t.k === k).length);
  const mk = lo => kinds.map(([f, s], k) => { const im = new THREE.InstancedMesh(f(hash, s, lo).geo(THREE), mat, Math.max(1, count[k])); im.setColorAt(0, new THREE.Color('#fff')); im.count = 0; im.frustumCulled = false; im.castShadow = !lo; im.receiveShadow = !lo; im.name = 'palms' + (lo ? '-far' : ''); im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); im.instanceColor.setUsage(THREE.DynamicDrawUsage); scene.add(im); return im; });
  const near = mk(false), far = mk(true), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), V = new THREE.Vector3(), S = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0); let R = 1000, last = [], fogEnd = 6000;
  return {
    near, far, list, setFogEnd(v) { fogEnd = v; last = []; }, setQuality(q, two) { R = [420, 700, 1000][clamp(q, 0, 2)] * (two ? 0.7 : 1); last = []; },
    update(cams, time) {
      if (!Array.isArray(cams)) cams = [cams]; uT.value = time;
      if (last.length === cams.length && cams.every((c, k) => Math.hypot(c.position.x - last[k][0], c.position.z - last[k][1]) < 25)) return; last = cams.map(c => [c.position.x, c.position.z]);
      for (const im of near) im.count = 0; for (const im of far) im.count = 0;
      for (const t of list) { t.d = 1e9; for (const c of last) t.d = Math.min(t.d, Math.hypot(t.x - c[0], t.z - c[1])); if (t.d > fogEnd) continue; const im = (t.d < R ? near : far)[t.k], n = im.count++; M.compose(V.set(t.x, t.g, t.z), Q.setFromAxisAngle(Y, t.a), S.set(t.r, t.r * t.y, t.r)); M.toArray(im.instanceMatrix.array, n * 16); im.instanceColor.array.set([t.li, t.li, t.li * 0.96], n * 3); }
      for (const im of [...near, ...far]) { im.visible = im.count > 0; im.instanceMatrix.needsUpdate = im.instanceColor.needsUpdate = true; }
    },
  };
}
