// Sea Point's own scenery for the realistic look: the ground reshaped at the shore (looks only), the Atlantic, the promenade
// with its sea wall, railings, lamps and benches, the beach and its rocks, and the skyline (Lion's Head, Table Mountain,
// Devil's Peak, the Twelve Apostles, a hint of the tablecloth). All made in code. Units: 7.5 to the metre, x east, z south.
// Things people use are drawn at the people's size (about 17 units to the metre), like the cars and houses.
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), lerp = (a, b, t) => a + (b - a) * t, smooth = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
const S = 7.5, PROM0 = 40, PROM1 = 630;   // the stretch of the lap (track points) that runs along the promenade

// The light of a clear Cape summer afternoon: a high white sun in the north-west, deep blue overhead, thin sea haze
export const LIGHT = { sun: [-0.62, 0.74, -0.3], light: '#fff1d6', power: 8.6, shade: '#bcd3f2', bounce: '#a79c84', fill: 2.5, haze: '#c3d8ea', glow: '#eef1ee', glowK: 1.05,
  mid: '#74a8e2', top: '#1a55b4', cloud: ['#c9d6e6', '#ffffff'], fog: [1700, 11500] };

// ---------------------------------------------------------------- the ground, as drawn
// The baked heights put the edge of the sea half way up a grassy bank, and Signal Hill at twice its height (it hid the whole
// skyline). This reworks the drawn height grid only: a level promenade out to the sea wall, the beach falling from there to
// the water's edge the game uses, and the hill eased down to its real proportions. The physics keep the original heights.
export function shapeGround({ TH, TNX, TNY, TG, TX0, TY0, T, N, roadNear, riverNear, RIV, roads }) {
  let cx = 0, cz = 0; for (const p of T) { cx += p.x / N; cz += p.y / N; } const shoreS = Math.sign(RIV.reduce((a, p) => a + (cx - p.x) * p.nx + (cz - p.y) * p.ny, 0));
  const land = (x, y) => { const r = riverNear(x, y), k = Math.min(r.i | 0, RIV.length - 2), p = RIV[k]; return r.d * (Math.sign((x - r.x) * p.nx + (y - r.y) * p.ny) * shoreS || 1) - r.h; };   // distance inland of the water's edge (negative: out to sea)
  const out = { only: null };   // (only: 'beach' / 'walk' while the ground layers either side of the wall are laid, so neither climbs it)
  // how far out from the middle of the road the sea wall stands, at each track point
  const raw = new Float32Array(N), W = new Float32Array(N);
  for (let i = PROM0 - 30; i <= PROM1 + 30; i++) { const p = T[(i + N) % N]; let d = 150; while (d < 330 && land(p.x + p.nx * d, p.y + p.ny * d) > 8) d += 6; raw[(i + N) % N] = clamp(d, 176, i > 112 && i < 146 ? 196 : 312); }   // (a house stands by the shore at 112-146)
  for (let i = PROM0; i <= PROM1; i++) { let s = 0, n = 0; for (let k = -9; k <= 9; k++) { const w = 10 - Math.abs(k); s += raw[i + k] * w; n += w; } W[i] = s / n; }
  const cells = new Uint8Array(TNX * TNY), mark = (x, y) => { const c = Math.floor((x - TX0) / TG), r = Math.floor((y - TY0) / TG); for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const k = (r + b) * TNX + c + a; if (k >= 0 && k < cells.length) cells[k] = 1; } };
  for (let i = PROM0; i <= PROM1; i++) for (let d = -90; d < W[i]; d += 40) mark(T[i].x + T[i].nx * d, T[i].y + T[i].ny * d);
  // the level of the promenade (and of the road beside it) at a point, or null off it
  const level = (x, y) => {
    const c = Math.floor((x - TX0) / TG), r = Math.floor((y - TY0) / TG); if (out.only === 'beach' || c < 0 || r < 0 || !cells[r * TNX + c]) return null;
    const n = roadNear(x, y); if (!n || !W[n.i]) return null; if (n.d <= 85) return n.h;
    const p = T[n.i]; return n.d <= W[n.i] + (out.only ? 30 : 0) && (x - p.x) * p.nx + (y - p.y) * p.ny > 0 ? n.h : null;
  };
  const beach = (lev, u, bd) => { const g = u + bd, top = lev * clamp(g / 520, 0.12, 0.7); return -3 + (top + 3) * Math.pow(clamp(bd / Math.max(g, 1), 0, 1), 1.35); };
  for (let j = 0; j < TNY; j++) for (let i = 0; i < TNX; i++) {
    const x = TX0 + i * TG, y = TY0 + j * TG, k = j * TNX + i, bd = land(x, y); let h = TH[k];
    if (bd < 0) { TH[k] = Math.max(-58, -3 + bd * 0.14); continue; }
    const n = bd < 900 ? roadNear(x, y) : null, p = n && T[n.i], w = n ? W[n.i] : 0;
    if (w && n.d > 88 && (x - p.x) * p.nx + (y - p.y) * p.ny > 0) { TH[k] = n.d <= w ? beach(n.h, 0, bd + n.d - w) - 16 : beach(n.h, n.d - w, bd); continue; }
    if (h > 620) { const e = h - 620; h = 620 + e * 0.24 + 90 * Math.sin(x / 830 + y / 1310) * smooth(e / 2600) + 60 * Math.sin(y / 420 - x / 610) * smooth(e / 1800); }
    if (bd < 320) h = lerp(-3, h, smooth(bd / 320)); TH[k] = h;
  }
  // the car park and slipways at the water's edge stand on a low quay instead of wading out into the surf
  for (const [, , f] of roads) for (let a = 0; a < f.length - 2; a += 2) {
    const ax = f[a] * S, ay = f[a + 1] * S, dx = f[a + 2] * S - ax, dy = f[a + 3] * S - ay, L = Math.hypot(dx, dy); if (land(ax, ay) > 320 && land(ax + dx, ay + dy) > 320) continue;
    for (let s = 0; s <= L; s += TG / 2) { const x = ax + dx * s / L, y = ay + dy * s / L, c = Math.round((x - TX0) / TG), r = Math.round((y - TY0) / TG); if (land(x, y) > 200) continue; for (let v = -1; v <= 1; v++) for (let u = -1; u <= 1; u++) { const k = (r + v) * TNX + c + u; if (k >= 0 && k < TH.length) TH[k] = Math.max(TH[k], 12); } }
  }
  return Object.assign(out, { W, land, level });
}

// ---------------------------------------------------------------- a small mesh builder (positions, normals, uv, colours)
export class Build {
  constructor() { this.p = []; this.n = []; this.t = []; this.c = []; }
  tri(a, b, c, col, ta = [0, 0], tb = [0, 0], tc = [0, 0], n) {
    if (!n) { const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2]; n = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx]; const l = Math.hypot(...n) || 1; n = n.map(v => v / l); }
    this.p.push(...a, ...b, ...c); this.n.push(...n, ...n, ...n); this.t.push(...ta, ...tb, ...tc); for (let k = 0; k < 3; k++) this.c.push(col.r, col.g, col.b);
  }
  quad(a, b, c, d, col, ta = [0, 0], tb = [1, 0], tc = [1, 1], td = [0, 1]) { this.tri(a, b, c, col, ta, tb, tc); this.tri(a, c, d, col, ta, tc, td); }
  // a round bar through a list of points [x, y, z, r]
  bar(pts, col, seg = 6) {
    let prev = null;
    pts.forEach((q, i) => {
      const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)]; let d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]]; const l = Math.hypot(...d); d = l > 1e-6 ? d.map(v => v / l) : [0, 1, 0];
      const up = Math.abs(d[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0]; let u = [d[1] * up[2] - d[2] * up[1], d[2] * up[0] - d[0] * up[2], d[0] * up[1] - d[1] * up[0]]; const ul = Math.hypot(...u); u = u.map(v => v / ul);
      const v = [d[1] * u[2] - d[2] * u[1], d[2] * u[0] - d[0] * u[2], d[0] * u[1] - d[1] * u[0]], ring = [];
      for (let k = 0; k <= seg; k++) { const t = k / seg * Math.PI * 2, c = Math.cos(t), s = Math.sin(t), nn = [u[0] * c + v[0] * s, u[1] * c + v[1] * s, u[2] * c + v[2] * s]; ring.push([[q[0] + nn[0] * q[3], q[1] + nn[1] * q[3], q[2] + nn[2] * q[3]], nn]); }
      if (prev) for (let k = 0; k < seg; k++) for (const w of [[prev[k], prev[k + 1], ring[k + 1]], [prev[k], ring[k + 1], ring[k]]]) { for (const e of w) { this.p.push(...e[0]); this.n.push(...e[1]); this.t.push(0, 0); this.c.push(col.r, col.g, col.b); } }
      prev = ring;
    });
  }
  box(x, y, z, sx, sy, sz, col, f) {   // f: optional function moving every corner
    const X = [x - sx / 2, x + sx / 2], Y = [y - sy / 2, y + sy / 2], Z = [z - sz / 2, z + sz / 2], P = (i, j, k) => f ? f([X[i], Y[j], Z[k]]) : [X[i], Y[j], Z[k]];
    this.quad(P(0, 0, 1), P(1, 0, 1), P(1, 1, 1), P(0, 1, 1), col); this.quad(P(1, 0, 0), P(0, 0, 0), P(0, 1, 0), P(1, 1, 0), col); this.quad(P(1, 0, 1), P(1, 0, 0), P(1, 1, 0), P(1, 1, 1), col);
    this.quad(P(0, 0, 0), P(0, 0, 1), P(0, 1, 1), P(0, 1, 0), col); this.quad(P(0, 1, 1), P(1, 1, 1), P(1, 1, 0), P(0, 1, 0), col); this.quad(P(0, 0, 0), P(1, 0, 0), P(1, 0, 1), P(0, 0, 1), col);
  }
  geo(THREE) {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.t, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); g.computeBoundingSphere(); return g;
  }
}

// ---------------------------------------------------------------- the skyline
// Real places, in metres from Sea Point's centre (their true bearings), so they shift against each other along the lap as they
// should. Drawn as far away as the depth buffer goes, behind everything, back to front. The table is raised by TM so it shows
// over Signal Hill, which hides more of it from down here than anybody's picture of Cape Town does.
export function makeSkyline({ THREE, scene, sunDir, haze }) {
  const pos = [], cs = [], rk = [], idx = [], sun = new THREE.Vector3(...sunDir).normalize(), hz = new THREE.Color(haze).lerp(new THREE.Color('#7da4d6'), 0.45);
  const h1 = n => { const s = Math.sin(n * 127.1) * 43758.5453; return s - Math.floor(s); }, n1 = x => { const i = Math.floor(x), f = x - i; return lerp(h1(i), h1(i + 1), f * f * (3 - 2 * f)); };
  const n2 = (x, y) => { const i = Math.floor(x), j = Math.floor(y), f = smooth(x - i), g = smooth(y - j), h = (a, b) => h1(a * 57.3 + b * 113.7 + 3.1); return lerp(lerp(h(i, j), h(i + 1, j), f), lerp(h(i, j + 1), h(i + 1, j + 1), f), g); };
  const ROCK = [new THREE.Color('#a89c8c'), new THREE.Color('#7f7a74')], BUSH = [new THREE.Color('#66724a'), new THREE.Color('#87855a')], SHADE = new THREE.Color('#5d7396'), c = new THREE.Color(), d = new THREE.Color();
  // add a grid of points (rows from back to front, or crest to foot), lit once here; rock(u, v, slope) = how bare it is
  function sheet(nu, nv, P, info, close) {
    const g = []; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) g.push(P(i / nu, j / nv));
    const at = (i, j) => g[j * (nu + 1) + i], base = pos.length / 3, e1 = new THREE.Vector3(), e2 = new THREE.Vector3(), n = new THREE.Vector3();
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
      const p = at(i, j), a = at(close ? (i + nu - 1) % nu : Math.max(0, i - 1), j), b = at(close ? (i + 1) % nu : Math.min(nu, i + 1), j), q = at(i, Math.max(0, j - 1)), r = at(i, Math.min(nv, j + 1));
      n.crossVectors(e1.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]), e2.set(r[0] - q[0], r[1] - q[1], r[2] - q[2])).normalize(); if (n.y < 0 || (Math.abs(n.y) < 0.02 && n.z > 0)) n.negate();
      const f = info(i / nu, j / nv, p, n), lit = Math.max(0, n.dot(sun)) * (f.sh ?? 1);
      c.copy(BUSH[0]).lerp(BUSH[1], n2(p[0] / 900, p[2] / 700 + p[1] / 500)).lerp(d.copy(ROCK[0]).lerp(ROCK[1], f.dark || 0), f.rock);
      const k = 0.24 + 1.15 * lit; c.multiplyScalar(k); c.lerp(d.copy(SHADE).multiplyScalar(0.55), (1 - Math.min(1, lit * 1.6)) * 0.5);
      c.lerp(hz, f.haze + 0.16 * smooth(1 - p[1] / (f.top || 4000)));
      pos.push(p[0], p[1], p[2]); cs.push(c.r, c.g, c.b); rk.push(f.rock, 1 - f.haze);
    }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = base + j * (nu + 1) + i, b = a + 1, e = a + nu + 1, f = e + 1; idx.push(a, e, b, b, e, f); }
  }
  // a mountain wall: a crest line [x, z, height], a cliff over a skirt of scree, cut by ravines
  function wall(line, o) {
    const at = u => { const t = u * (line.length - 1), i = Math.min(line.length - 2, t | 0), f = t - i, a = line[i], b = line[i + 1]; return [lerp(a[0], b[0], f), lerp(a[1], b[1], f), lerp(a[2], b[2], f), t]; };
    const gully = (t, v) => { let g = 0; for (const [f, a] of o.gully) { const x = n1(t * f + a * 9.1 + (n2(t * 2.3 + a * 5, v * 5) - 0.5) * 0.9); g += a * (0.45 + 1.1 * n1(t * 0.8 + a * 31)) * Math.pow(Math.abs(x * 2 - 1), 0.7); } return g; };   // (they wander as they come down, and some are deeper than others)
    sheet(o.nu, o.nv, (u, v) => {
      const [x, z, h0, t] = at(u), a = at(Math.max(0, u - 0.02)), b = at(Math.min(1, u + 0.02)); let nx = -(b[1] - a[1]), nz = b[0] - a[0]; const l = Math.hypot(nx, nz) || 1; nx /= -l; nz /= -l; if (nz > 0 !== !!o.south) { nx = -nx; nz = -nz; }   // (faces the town)
      const h = h0 + (n1(t * 6.3) - 0.5) * o.rough + (n1(t * 19) - 0.5) * o.rough * 0.5, cl = o.cliff, gl = gully(t, v), steep = clamp(h / o.full, 0, 1);
      // v: 0 crest, cl foot of the cliffs, 1 foot of the slope. Ledges in the cliffs; ravines bite back into them and run on down as gullies
      const y = v < cl ? h * (1 - 0.42 * (v / cl)) : h * 0.58 * Math.pow(1 - (v - cl) / (1 - cl), 1.5);
      const out = v < cl ? (v / cl) * 0.1 * h + Math.floor(v / cl * 5) * 0.012 * h : 0.15 * h + 1.45 * h * ((v - cl) / (1 - cl));
      const cut = gl * o.bite * steep * (v < 0.02 ? 0.12 : v < cl ? 0.55 + 0.45 * v / cl : 1 - 0.75 * (v - cl) / (1 - cl));
      return [(x + nx * (out - cut)) * S, y * S * o.lift, (z + nz * (out - cut)) * S];
    }, (u, v, p, n) => { const t = u * (line.length - 1), cl = o.cliff, band = v < cl ? 0.5 + 0.5 * Math.sin(p[1] / (S * o.lift) / 19 + n1(t * 5) * 2) : 0;
      return { rock: v < cl * 1.1 ? 0.92 - 0.5 * smooth((n2(t * 9, v * 30) - 0.62) * 5) : Math.max(0, 0.55 * (1 - (v - cl) * 3)) * smooth(n2(t * 14, v * 9) * 2 - 0.5), dark: band * 0.55 + n2(t * 22, v * 14) * 0.3, haze: o.haze, top: o.full * S * o.lift, sh: 1 - 0.55 * smooth(gully(t, v) * 1.5 - 0.5) * (v < cl ? 1 : 0.4) }; });
  }
  const TM = 1.5;
  wall([[1500, 5100, 960], [1050, 5650, 880], [800, 6200, 700], [620, 6500, 800], [420, 6900, 640], [240, 7250, 775], [60, 7650, 610], [-110, 8000, 760], [-300, 8450, 600], [-520, 8850, 730], [-720, 9300, 560], [-960, 9750, 700], [-1200, 10200, 520], [-1500, 10700, 620], [-1850, 11200, 420], [-2300, 11700, 380], [-2800, 12200, 160], [-3300, 12700, 0]],
    { nu: 150, nv: 14, cliff: 0.4, gully: [[2.1, 0.7], [5.3, 0.3]], bite: 210, rough: 34, full: 700, lift: 1.5, haze: 0.5 });
  wall([[250, 3900, 90], [560, 4150, 180], [820, 4400, 330], [980, 4560, 520], [1080, 4640, 800], [1130, 4680, 1035], [1260, 4720, 1062], [1600, 4790, 1066], [2000, 4880, 1068], [2400, 4960, 1070], [2800, 5000, 1074], [3150, 4990, 1076], [3380, 4930, 1062], [3480, 4880, 960], [3650, 4790, 850], [3850, 4680, 800], [4050, 4580, 850], [4250, 4480, 930], [4420, 4410, 975], [4530, 4380, 1000], [4640, 4340, 965], [4830, 4270, 850], [5100, 4160, 690], [5500, 4000, 470], [6000, 3850, 280], [6700, 3700, 90], [7400, 3600, 0]],
    { nu: 340, nv: 26, cliff: 0.42, gully: [[1.35, 0.6], [3.7, 0.4], [9.1, 0.16]], bite: 150, rough: 15, full: 1000, lift: TM, haze: 0.25 });
  // Lion's Head: a rocky dome on a cone, its long back running north-east to Signal Hill
  { const cx = 0, cz = 2330, nu = 150, nv = 34, H = 669, L = 1.22;
    const prof = r => r < 0.045 ? 1 - r * 1.1 : r < 0.12 ? lerp(0.95, 0.76, (r - 0.045) / 0.075) : r < 0.2 ? lerp(0.76, 0.66, (r - 0.12) / 0.08) : r < 0.25 ? lerp(0.66, 0.565, (r - 0.2) / 0.05) : 0.565 * Math.pow(1 - (r - 0.25) / 0.75, 1.25);
    const R = a => 1500 + 900 * Math.pow(Math.max(0, Math.cos(a + 0.95)), 3);   // (towards Signal Hill the slope runs on)
    // rows from the far side forward, so nearer slopes are painted over farther ones
    sheet(nu, nv, (u, v) => { const x = (u * 2 - 1) * 2300, w = 1 - v, z = lerp(1700, -1500, v), r0 = Math.hypot(x, z), a = Math.atan2(z, x), rr = r0 / R(a), rid = n1(a * 9 + 40) * 0.6 + n1(a * 23 + r0 / 200) * 0.4;
        let h = H * prof(clamp(rr * (1 + (rid - 0.5) * 0.28 * smooth(rr * 7)), 0, 1)) + (rr < 1 ? (n2(x / 60, z / 60) - 0.5) * 26 * smooth(rr * 14) : 0); const spur = 235 * Math.exp(-Math.pow((x * 0.80 + z * 0.6) / 420, 2)) * smooth((x * 0.6 - z * 0.8) / 900); h = Math.max(h, spur);
        return [(cx + x) * S, h * S * L, (cz + z) * S]; },
      (u, v, p, n) => { const e = p[1] / (S * L * H); return { rock: smooth((1.02 - n.y) * 3.2 - 0.9 + (e - 0.55) * 2.2), dark: 0.5 * (0.5 + 0.5 * Math.sin(p[1] / S / 13)) + 0.3 * n2(p[0] / 300, p[1] / 160), haze: 0.17, top: H * S * L }; }); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(cs, 3)); g.setAttribute('aRock', new THREE.Float32BufferAttribute(rk, 2)); g.setIndex(idx);
  const farOut = m => { m.onBeforeCompile = sh => { sh.vertexShader = sh.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n gl_Position.z = gl_Position.w * 0.99999;'); }; return m; };
  // finer than the triangles: beds of sandstone lying level across the cliffs, cracks and gullies down them, and scrub below
  const mat = farOut(new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, side: THREE.DoubleSide, depthWrite: false })), far0 = mat.onBeforeCompile;
  mat.onBeforeCompile = sh => { far0(sh);
    sh.vertexShader = 'attribute vec2 aRock; varying vec2 vRock; varying vec3 vM;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>\n vRock = aRock; vM = position / ${S.toFixed(3)};`);
    sh.fragmentShader = `varying vec2 vRock; varying vec3 vM;
      float mh(vec2 p) { p = fract(p * vec2(0.1031, 0.1137)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }
      float mn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(mh(i), mh(i + vec2(1.0, 0.0)), f.x), mix(mh(i + vec2(0.0, 1.0)), mh(i + 1.0), f.x), f.y); }\n` + sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
      float q = vM.x - vM.z * 0.55, wob = mn(vec2(q / 150.0, vM.y / 90.0)) - 0.5;
      float beds = mn(vec2(q / 420.0, vM.y / 21.0 + wob * 2.4)) * 0.6 + mn(vec2(q / 130.0, vM.y / 8.0 + wob * 4.0)) * 0.4;
      float cracks = mn(vec2(q / 34.0 + wob * 2.6, vM.y / 260.0)) * 0.6 + mn(vec2(q / 13.0 + wob * 5.0, vM.y / 110.0)) * 0.4;
      float ledge = smoothstep(0.56, 0.74, beds) * smoothstep(0.35, 0.6, mn(vec2(q / 60.0, vM.y / 30.0 + 7.0)));   // scrub on the ledges
      float bush = mn(vec2(q, vM.y * 1.6 + vM.z * 0.3) / 58.0) * 0.55 + mn(vec2(q, vM.y * 1.6 + vM.z * 0.3) / 17.0) * 0.45;
      float rockK = smoothstep(0.25, 0.7, vRock.x + (bush - 0.5) * 0.5);
      vec3 rockC = diffuseColor.rgb * (0.5 + 0.55 * beds + 0.5 * cracks) * mix(vec3(1.0), vec3(0.8, 0.9, 0.72), ledge * 0.7), bushC = diffuseColor.rgb * mix(vec3(0.72, 0.78, 0.7), vec3(1.24, 1.2, 1.12), smoothstep(0.25, 0.75, bush));
      diffuseColor.rgb = mix(diffuseColor.rgb, mix(bushC, rockC, rockK), vRock.y);`); };
  const m = new THREE.Mesh(g, mat); m.renderOrder = 101; m.frustumCulled = false; scene.add(m);
  // the tablecloth: thin cloud lying along the top and slipping over the edge
  const W = 1024, Hc = 128, cv = document.createElement('canvas'); cv.width = W; cv.height = Hc; const x = cv.getContext('2d'), im = x.createImageData(W, Hc);
  const fb = (a, b) => n2(a, b) * 0.5 + n2(a * 2.1 + 9, b * 2.1) * 0.27 + n2(a * 4.3, b * 4.3 + 5) * 0.15 + n2(a * 9, b * 9) * 0.08;
  for (let j = 0; j < Hc; j++) for (let i = 0; i < W; i++) { const u = i / W, v = j / Hc, wr = smooth(u * 5) * smooth((1 - u) * 6), hang = 0.38 + 0.5 * n1(u * 17) * n1(u * 5 + 3), top = 0.16 + 0.13 * n1(u * 9 + 7), a = smooth((v - top) / 0.16) * smooth((hang - v) / 0.3) * wr * smooth((fb(u * 26, v * 4) - 0.27) * 3.6); const k = (j * W + i) * 4; const l = 226 + 29 * smooth(1 - (v - top) * 2.2); im.data[k] = l; im.data[k + 1] = l; im.data[k + 2] = Math.min(255, l + 6); im.data[k + 3] = 255 * a * 0.95; }
  x.putImageData(im, 0, 0); const tx = new THREE.CanvasTexture(cv); tx.colorSpace = THREE.SRGBColorSpace;
  { const p = [], uv = [], ix = [], line = [[1120, 4640], [1600, 4730], [2400, 4900], [3150, 4930], [3500, 4830]], n = 40;
    for (let i = 0; i <= n; i++) { const t = i / n * (line.length - 1), k = Math.min(line.length - 2, t | 0), f = t - k, a = lerp(line[k][0], line[k + 1][0], f), b = lerp(line[k][1], line[k + 1][1], f); for (const [v, y, o] of [[1, 1175, 0], [0, 800, -130]]) { p.push(a * S, y * S * TM, (b + o) * S); uv.push(i / n, v); } if (i) { const q = i * 2; ix.push(q - 2, q - 1, q, q, q - 1, q + 1); } }
    const cg = new THREE.BufferGeometry(); cg.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); cg.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); cg.setIndex(ix);
    const cm = new THREE.Mesh(cg, farOut(new THREE.MeshBasicMaterial({ map: tx, transparent: true, opacity: 0.9, fog: false, side: THREE.DoubleSide, depthWrite: false }))); cm.renderOrder = 102; cm.frustumCulled = false; scene.add(cm); m.userData.cloth = cm; }
  return m;
}

// ---------------------------------------------------------------- the Atlantic
export function makeSea({ THREE, scene, land, sunDir, sky, fog, order, once, dim = 1 }) {
  // how far each spot is from the water's edge, for the colour of the shallows and for the surf (which comes in along the shore)
  const R = 9000, n = 300, F = new Float32Array(n * n); for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) F[j * n + i] = -land((i + 0.5) / n * 2 * R - R, (j + 0.5) / n * 2 * R - R);
  const half = new Uint16Array(n * n); for (let i = 0; i < half.length; i++) half[i] = THREE.DataUtils.toHalfFloat(clamp(F[i], -500, 6000));
  const shore = new THREE.DataTexture(half, n, n, THREE.RedFormat, THREE.HalfFloatType); shore.minFilter = shore.magFilter = THREE.LinearFilter; shore.needsUpdate = true;
  // a tile of waves: slopes in red and green (sums of sines that repeat), foam bubbles in blue
  const wn = 256, d = new Uint8Array(wn * wn * 4), waves = []; let s = 7; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let k = 0; k < 46; k++) { const f = 1 + Math.floor(Math.pow(rnd(), 1.6) * 22), a = (rnd() - 0.5) * 2.4; waves.push([Math.round(f * Math.cos(a)), Math.round(f * Math.sin(a)), rnd() * 6.28, 1 / Math.pow(f, 0.85)]); }
  const cell = []; for (let k = 0; k < 90; k++) cell.push([rnd() * wn, rnd() * wn]);
  for (let j = 0; j < wn; j++) for (let i = 0; i < wn; i++) {
    let gx = 0, gy = 0; for (const [a, b, p, m] of waves) { const c = Math.cos((a * i + b * j) / wn * 6.28318 + p) * m; gx += a * c; gy += b * c; }
    let d1 = 1e9, d2 = 1e9; for (const [a, b] of cell) { let dx = Math.abs(a - i), dy = Math.abs(b - j); if (dx > wn / 2) dx = wn - dx; if (dy > wn / 2) dy = wn - dy; const q = dx * dx + dy * dy; if (q < d1) { d2 = d1; d1 = q; } else if (q < d2) d2 = q; }
    const k = (j * wn + i) * 4; d[k] = clamp(128 + gx * 7, 0, 255); d[k + 1] = clamp(128 + gy * 9, 0, 255); d[k + 2] = clamp(255 - (Math.sqrt(d2) - Math.sqrt(d1)) * 26, 0, 255); d[k + 3] = 255;
  }
  const wt = new THREE.DataTexture(d, wn, wn); wt.wrapS = wt.wrapT = THREE.RepeatWrapping; wt.minFilter = THREE.LinearMipmapLinearFilter; wt.magFilter = THREE.LinearFilter; wt.generateMipmaps = true; wt.anisotropy = 4; wt.needsUpdate = true;
  const C = h => ({ value: new THREE.Color(h) });
  const mat = new THREE.ShaderMaterial({
    uniforms: { uT: { value: 0 }, uShore: { value: shore }, uW: { value: wt }, uSun: { value: new THREE.Vector3(...sunDir).normalize() }, uSky: C(sky.top), uLow: C(sky.mid), uHaze: C(sky.haze), uDeep: C('#0a3a6b'), uMid: C('#13648f'), uShal: C('#3fa3a4'), uFog: { value: new THREE.Vector2(...fog) }, uDim: { value: dim } },   // (dim: night and bad weather)
    vertexShader: 'varying vec3 vP; void main() { vP = (modelMatrix * vec4(position, 1.0)).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.0); }',
    fragmentShader: `
      uniform float uT; uniform sampler2D uShore, uW; uniform vec3 uSun, uSky, uLow, uHaze, uDeep, uMid, uShal; uniform vec2 uFog; uniform float uDim; varying vec3 vP;
      void main() {
        vec3 V = cameraPosition - vP; float dist = length(V); V /= dist;
        vec2 q = (vP.xz + ${R.toFixed(1)}) / ${(2 * R).toFixed(1)}; float in1 = step(0.0, min(min(q.x, q.y), min(1.0 - q.x, 1.0 - q.y)));
        float s = in1 > 0.5 ? texture2D(uShore, q).r : 6000.0;
        vec3 a = texture2D(uW, vP.xz / 210.0 + uT * vec2(0.018, 0.024)).rgb, b = texture2D(uW, vP.zx / 730.0 - uT * vec2(0.008, -0.011)).rgb, c = texture2D(uW, vP.xz / 2900.0 + uT * vec2(0.003, 0.002)).rgb;
        float near = 1.0 / (1.0 + dist / 1500.0);
        vec2 sl = ((a.rg - 0.5) * 0.5 * near + (b.rg - 0.5) * 0.75 * (0.35 + 0.65 * near) + (c.rg - 0.5) * 0.5);
        vec3 N = normalize(vec3(-sl.x, 1.35, -sl.y));
        vec3 col = mix(uShal, uMid, smoothstep(0.0, 260.0, s + (b.r - 0.5) * 160.0)); col = mix(col, uDeep, smoothstep(180.0, 1500.0, s + (c.r - 0.5) * 900.0));
        col *= 0.72 + 0.55 * max(0.0, dot(N, uSun)) + (b.g - 0.5) * 0.18;
        col *= uDim; float fr = 0.03 + 0.97 * pow(1.0 - max(0.0, dot(N, V)), 5.0); vec3 rf = reflect(-V, N);
        col = mix(col, mix(uLow, uSky, clamp(rf.y * 1.5, 0.0, 1.0)), min(fr, 0.6) * 0.75);
        float sp = max(0.0, dot(rf, uSun)); col += uDim * vec3(1.0, 0.95, 0.85) * (pow(sp, 220.0) * 5.0 + pow(sp, 26.0) * 0.16);
        // surf: rollers a hundred-odd metres apart coming in, breaking white near the shore; lace left behind them; the odd whitecap further out
        float w = s + (c.g - 0.5) * 240.0 + (b.r - 0.5) * 55.0, ph = fract(w / 235.0 + uT * 0.085), brk = smoothstep(560.0, 90.0, s) * smoothstep(0.38, 0.62, c.b * 0.5 + b.g * 0.6);
        float crest = smoothstep(0.0, 0.035, ph) * smoothstep(0.30, 0.05, ph);
        vec3 f1 = texture2D(uW, vP.xz / 96.0 + (b.rg - 0.5) * 0.35 + uT * vec2(0.01, 0.013)).rgb;
        float lace = smoothstep(0.38, 0.86, f1.b * 0.55 + a.b * 0.35 + (b.g - 0.5) * 0.7 + (c.b - 0.4) * 0.25);
        float foam = brk * (crest * (0.45 + 0.75 * lace) + 0.42 * lace * smoothstep(0.75, 0.1, ph));
        float edge = smoothstep(42.0 + 22.0 * sin(uT * 0.8 + c.r * 22.0), 2.0, s + (b.g - 0.5) * 38.0); foam = max(foam, edge * (0.45 + 0.65 * lace));
        foam = max(foam, smoothstep(0.80, 0.93, b.b * 0.62 + c.r * 0.55) * 0.38 * smoothstep(200.0, 900.0, s) * near * 1.5);
        col += uDim * vec3(0.02, 0.10, 0.10) * smoothstep(0.86, 1.0, ph) * smoothstep(800.0, 150.0, s);   // light through the back of the wave
        col = mix(col, (0.25 + 0.75 * uDim) * vec3(0.93, 0.97, 1.0) * (0.86 + 0.14 * a.r), clamp(foam, 0.0, 0.96));
        col = mix(col, uHaze, smoothstep(uFog.x, uFog.y * 1.5, dist) * 0.62);
        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(60000, 60000).rotateX(-Math.PI / 2), once(mat)); m.position.y = 0.4; m.renderOrder = order; m.frustumCulled = false; scene.add(m);
  m.userData.tick = t => { mat.uniforms.uT.value = t % 10000; };
  return m;
}

// ---------------------------------------------------------------- the promenade and the shore
export function makeShore({ THREE, scene, T, N, shore,  groundH, hash, tex, addGround, flatGeo, groundMat, realGround, FAR_CULL, PROPS, sideClear, signs, inBuilding }) {
  const { W, land } = shore, col = h => new THREE.Color(h), out = [], P = (i, d) => { const p = T[i]; return [p.x + p.nx * d, p.y + p.ny * d]; };
  // ground: lawn, the paved walk along the wall, and the sand from the wall into the water
  const lawn = [], walk = [], sand = [], strip = (t, i, a0, a1, b0, b1) => { const A = P(i, a0), B = P(i + 1, b0), C = P(i + 1, b1), D = P(i, a1); t.push(A[0], 0, A[1], B[0], 0, B[1], C[0], 0, C[1], A[0], 0, A[1], C[0], 0, C[1], D[0], 0, D[1]); };
  const L0 = 122, gap = i => { const w = W[i]; return w > 250 ? w - 74 : w > 214 ? lerp(L0, w - 74, (w - 214) / 36) : L0; }, outer = i => { let d = W[i]; const [a, b] = P(i, d); return d + Math.max(30, land(a, b)) + 90; };
  const ot = []; for (let i = PROM0; i <= PROM1; i++) ot[i] = outer(i);
  for (let i = PROM0; i < PROM1; i++) {
    const g0 = gap(i), g1 = gap(i + 1), w0 = W[i], w1 = W[i + 1]; if (g0 > L0 + 2 || g1 > L0 + 2) strip(lawn, i, L0, g0, L0, g1); strip(walk, i, g0, w0 - 4, g1, w1 - 4);
    for (const [a, b] of [[0, 0.3], [0.3, 1]]) strip(sand, i, lerp(w0 + 2, ot[i], a), lerp(w0 + 2, ot[i], b), lerp(w1 + 2, ot[i + 1], a), lerp(w1 + 2, ot[i + 1], b));
  }
  shore.only = 'walk';
  addGround(flatGeo(lawn), realGround(groundMat('#7f9d57', -8.6, { map: tex.grass }), 'grass', 58, '#748c62', 0.45), -8.6);
  addGround(flatGeo(walk), realGround(groundMat('#c9bfae', -8.5, { map: tex.paving }), 'paving', 46, '#cbbfa8', 0.35), -8.5);
  shore.only = 'beach';
  addGround(flatGeo(sand), realGround(groundMat('#dccda2', -14.5, { map: tex.render }), 'render', 150, '#e3cfa2', 0.55), -14.5); shore.only = null;

  // the sea wall: plastered concrete, stained towards the water, a coping, and the railing on top. In pieces of 40 points, near and far
  const cream = col('#eee9dc'), grime = col('#8b8676'), weed = col('#4f5a3c'), blue = col('#2f6fa8'), concrete = col('#c9c3b4');
  const wallM = new THREE.MeshLambertMaterial({ vertexColors: true, map: tex.render, side: THREE.DoubleSide }), railM = new THREE.MeshLambertMaterial({ vertexColors: true });
  for (let s = PROM0; s < PROM1; s += 45) {
    const w = new Build(), r = new Build(), e = Math.min(PROM1, s + 45); let run = 0, prev = null;
    for (let i = s; i <= e; i++) {
      const [x, z] = P(i, W[i]), p = T[i], h = p.h, lo = Math.min(groundH(x + p.nx * 40, z + p.ny * 40), groundH(x + p.nx * 12, z + p.ny * 12)) - 14, q = { x, z, nx: p.nx, nz: p.ny, h, lo, run };
      if (prev) {
        const L = Math.hypot(x - prev.x, z - prev.z); q.run = run += L; const v = (k, o, y) => [k.x + k.nx * o, y, k.z + k.nz * o], u0 = prev.run / 120, u1 = q.run / 120, lay = (o0, f0, c0, o1, f1, c1) => {
          const a = v(prev, o0, f0(prev)), b = v(q, o0, f0(q)), c = v(q, o1, f1(q)), d = v(prev, o1, f1(prev)); const n = w.c.length; w.quad(a, b, c, d, c0, [u0, a[1] / 120], [u1, b[1] / 120], [u1, c[1] / 120], [u0, d[1] / 120]);
          for (const k of [2, 4, 5]) { w.c[n + k * 3] = c1.r; w.c[n + k * 3 + 1] = c1.g; w.c[n + k * 3 + 2] = c1.b; } };
        const top = k => k.h + 7, mid = k => lerp(k.lo, k.h, 0.55), low = k => lerp(k.lo, k.h, 0.2), B = k => k.lo;
        lay(3, B, weed, 1.6, low, grime); lay(1.6, low, grime, 0.4, mid, cream.clone().lerp(grime, 0.35)); lay(0.4, mid, cream.clone().lerp(grime, 0.35), 0, k => k.h + 4, cream);   // the face to the sea
        lay(1.6, k => k.h + 4, concrete, 1.6, top, cream); lay(1.6, top, cream, -7.4, top, cream); lay(-7.4, top, cream, -7.4, k => k.h - 2, concrete); lay(0, k => k.h + 4, grime, 1.6, k => k.h + 4, grime);   // coping
        // railing: posts every step of the track, a round top rail and two thinner ones
        const pc = v(q, -3, q.h + 6); r.bar([[...pc, 0.9], [pc[0], q.h + 21, pc[2], 0.75]], blue, 5); r.bar([[pc[0], q.h + 21, pc[2], 1.2], [pc[0], q.h + 22.4, pc[2], 0.5]], blue, 5);
        for (const [y, rr] of [[20.6, 0.8], [15.6, 0.45], [11, 0.45]]) { const a = v(prev, -3, prev.h + y), b = v(q, -3, q.h + y); r.bar([[...a, rr], [...b, rr]], blue, y > 20 ? 5 : 4); }
      }
      prev = q;
    }
    if (s === PROM0 || e === PROM1) { const i = s === PROM0 ? s : e, [x, z] = P(i, W[i]), p = T[i], [x2, z2] = P(i, 124); w.quad([x, p.h - 90, z], [x2, p.h - 40, z2], [x2, p.h + 5, z2], [x, p.h + 7, z], cream, [0, 0], [1.4, 0], [1.4, 0.5], [0, 0.5]); }
    for (const [b, m, prop] of [[w, wallM], [r, railM, true]]) { const o = new THREE.Mesh(b.geo(THREE), m); o.receiveShadow = true; o.castShadow = true; scene.add(o); FAR_CULL.push(o); if (prop) PROPS.push(o); out.push(o); }
  }

  // furniture along the walk (instanced): benches facing the sea, 1970s lamp standards, litter bins
  const benches = [], lamps = [], bins = [], free = (x, y) => sideClear(x, y) > 16 && !inBuilding(x, y, 16) && !signs.some(g => Math.hypot(g.x - x, g.y - y) < 46);
  for (let i = PROM0 + 6; i < PROM1 - 4; i++) {
    const p = T[i], a = Math.atan2(p.ny, p.nx);
    if (i % 13 === 4 && W[i] > 205) { const [x, y] = P(i, W[i] - 60); if (free(x, y)) benches.push([x, y, a]); }
    if (i % 13 === 10) { const [x, y] = P(i, W[i] - 16); if (free(x, y)) lamps.push([x, y, a]); }
    if (i % 52 === 7 && W[i] > 205) { const [x, y] = P(i, W[i] - 58); if (free(x, y)) bins.push([x, y, a]); }
  }
  // (built facing +x, which is towards the sea)
  const bench = new Build(), slat = col('#8a5a34'), cast = col('#4c5257'), white = col('#e9e4d6');
  for (const z of [-13, 13]) { bench.box(0, 3.6, z, 8.6, 7.2, 3, white); bench.box(-4.4, 10, z, 1.8, 9, 2.4, white, v => [v[0] - (v[1] - 6) * 0.2, v[1], v[2]]); }
  for (let k = 0; k < 4; k++) bench.box(-3 + k * 2.4, 7.7, 0, 1.9, 0.9, 33, slat); for (let k = 0; k < 3; k++) bench.box(-4.6 - k * 0.5, 10.4 + k * 2.4, 0, 0.8, 1.9, 33, slat);
  const lamp = new Build(), steel = col('#a9b2b6'), glass = col('#fffbe8');
  lamp.bar([[0, -4, 0, 3.4], [0, 5, 0, 3.2], [0, 6, 0, 2], [0, 40, 0, 1.6], [0, 84, 0, 1.05]], steel, 7);
  for (const s of [1, -1]) { lamp.bar([[0, 83, 0, 0.9], [s * 4, 89, 0, 0.85], [s * 11, 92, 0, 0.8], [s * 16, 92, 0, 0.8]], steel, 5); lamp.bar([[s * 14.5, 92.6, 0, 0.6], [s * 16, 92.4, 0, 2.6], [s * 23, 91.6, 0, 2.9], [s * 26, 91, 0, 1.1]], steel, 7); lamp.box(s * 20.5, 89.4, 0, 8.4, 1.6, 4, glass); }
  const bin = new Build(), green = col('#2f6a45'); bin.bar([[0, -1, 0, 3.6], [0, 1, 0, 3.7], [0, 12, 0, 4.3], [0, 12.4, 0, 4.7], [0, 13.6, 0, 4.7], [0, 13.6, 0, 0.1]], green, 10); bin.bar([[0, 13.7, 0, 3.8], [0, 13.75, 0, 0.1]], col('#15181a'), 10); for (const y of [4, 8.4]) bin.bar([[0, y, 0, 4.1 + y * 0.03], [0, y + 0.8, 0, 4.15 + y * 0.03]], cast, 10);
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), V = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0), one = new THREE.Vector3(1, 1, 1);
  for (const [b, list] of [[bench, benches], [lamp, lamps], [bin, bins]]) { if (!list.length) continue; const im = new THREE.InstancedMesh(b.geo(THREE), railM, list.length); list.forEach(([x, y, a], i) => im.setMatrixAt(i, M.compose(V.set(x, groundH(x, y), y), Q.setFromAxisAngle(Y, -a), one))); im.castShadow = im.receiveShadow = true; im.computeBoundingSphere(); scene.add(im); PROPS.push(im); out.push(im); }

  // rocks: dark, sea-worn boulders in reefs along the water's edge and heaped at the foot of the wall
  // (0-2 the big ones, which throw shadows; 3-5 the same with fewer sides for the many small ones, which don't)
  const shapes = [0, 1, 2, 3, 4, 5].map(kd => {
    const k = kd % 3, g = new THREE.IcosahedronGeometry(1, kd < 3 ? 2 : 1), p = g.attributes.position, c = new Float32Array(p.count * 3), n3 = (x, y, z) => Math.sin(x * 2.3 + k * 4) * Math.sin(y * 2.9 + k) * Math.sin(z * 2.1 + k * 2.7);
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), r = 1 + 0.42 * n3(x, y, z) + 0.13 * Math.sin(x * 7 + z * 5 + k) * Math.sin(y * 8), q = Math.round(y * r * 3.4) / 3.4; p.setXYZ(i, x * r * (1.25 - k * 0.12), lerp(y * r, q, 0.55) * 0.72, z * r); }
    g.computeVertexNormals(); const nn = g.attributes.normal, sum = new Map(), kk = i => [p.getX(i), p.getY(i), p.getZ(i)].map(v => Math.round(v * 500)).join();   // (corners half softened: worn, not cut)
    for (let i = 0; i < p.count; i++) { const e = sum.get(kk(i)) || [0, 0, 0]; e[0] += nn.getX(i); e[1] += nn.getY(i); e[2] += nn.getZ(i); sum.set(kk(i), e); }
    for (let i = 0; i < p.count; i++) { const e = sum.get(kk(i)), l = Math.hypot(...e) || 1, f = 0.7, v = [0, 1, 2].map(a => e[a] / l * f + nn.getComponent(i, a) * (1 - f)), m = Math.hypot(...v) || 1; g.userData.n = g.userData.n || new Float32Array(p.count * 3); g.userData.n.set(v.map(a => a / m), i * 3); }
    nn.array.set(g.userData.n); delete g.userData.n;
    for (let i = 0; i < p.count; i++) { const wet = smooth((0.12 - p.getY(i)) * 3), v = 0.75 + 0.35 * hash(Math.round(p.getX(i) * 9) + k, Math.round(p.getZ(i) * 9)) + nn.getY(i) * 0.1; c[i * 3] = lerp(0.2, 0.045, wet) * v; c[i * 3 + 1] = lerp(0.175, 0.042, wet) * v; c[i * 3 + 2] = lerp(0.15, 0.038, wet) * v; }
    g.setAttribute('color', new THREE.BufferAttribute(c, 3)); return g;
  });
  const rocks = [[], [], [], [], [], []], E = new THREE.Euler();
  for (let i = PROM0 + 2; i < PROM1 - 2; i++) {
    const reef = Math.pow(hash(Math.floor(i / 17), 61), 0.8) * (0.35 + 0.65 * hash(Math.floor(i / 5), 62)), [wx, wz] = P(i, W[i]), bd = land(wx, wz);
    const put = (d, r, sink) => { d = Math.max(d, r * 1.5 + 5); const j = (hash(i, d + 9) - 0.5) * 30, x = wx + T[i].nx * d - T[i].ny * j, z = wz + T[i].ny * d + T[i].nx * j; rocks[Math.floor(hash(i, d * 3) * 3) + (r < 15 ? 3 : 0)].push([x, Math.max(groundH(x, z), -8) + r * sink, z, r, hash(d, i) * 6.28, hash(i * 3, d)]); };
    if (bd < 80) for (let k = 0; k < 3; k++) if (hash(i, 70 + k) < 0.75) put(10 + 26 * k + hash(i, 74 + k) * 14, 9 + 15 * hash(i, 77 + k), 0.12);
    const n = Math.round(reef * 4.2); for (let k = 0; k < n; k++) put(bd - 30 + (hash(i, 80 + k) - 0.35) * 190, 6 + 26 * Math.pow(hash(i, 90 + k), 2.2), 0.1);
  }
  const rockM = new THREE.MeshLambertMaterial({ vertexColors: true });
  rocks.forEach((l, k) => { const by = new Map(); for (const q of l) { const key = Math.floor(q[0] / 2600) * 99 + Math.floor(q[2] / 2600); (by.get(key) || by.set(key, []).get(key)).push(q); }
    for (const t of by.values()) { const im = new THREE.InstancedMesh(shapes[k], rockM, t.length); t.forEach(([x, y, z, r, a, b], i) => im.setMatrixAt(i, M.compose(V.set(x, y, z), Q.setFromEuler(E.set((b - 0.5) * 0.5, a, (b * 7 % 1 - 0.5) * 0.5)), new THREE.Vector3(r * (0.9 + b * 0.6), r * (0.6 + 0.5 * b), r)))); im.receiveShadow = true; im.castShadow = k < 3; im.computeBoundingSphere(); scene.add(im); out.push(im); } });
  return out;
}

// the colour of the open ground: watered grass by the road, dry veld and fynbos up the hill, bare rock where it's steep, sand at the shore
export function groundTint({ THREE, hN, groundH, roadEdge }) {
  const C = ['#7f9150', '#a39a62', '#6d7347', '#8e8064', '#8b857c', '#d8c79c'].map(h => new THREE.Color(h)), c = new THREE.Color(), ss = (a, b, v) => smooth((v - a) / (b - a));
  return (x, z) => {
    const h = groundH(x, z), st = Math.hypot(groundH(x + 70, z) - groundH(x - 70, z), groundH(x, z + 70) - groundH(x, z - 70)) / 140, a = hN(x / 540, z / 540) * 0.6 + hN(x / 170 + 9, z / 170) * 0.4, b = hN(x / 300 + 40, z / 300 + 7) * 0.55 + hN(x / 120, z / 120 + 31) * 0.45;
    c.copy(C[0]).lerp(C[1], ss(0.35, 0.7, a) * 0.8); c.lerp(C[2], ss(380, 720, h) * (0.35 + 0.65 * ss(0.3, 0.6, b))); c.lerp(C[3], ss(560, 900, h) * ss(0.5, 0.75, a) * 0.8); c.lerp(C[4], ss(0.34, 0.62, st + b * 0.12) * ss(400, 800, h));
    if (h < 46 && roadEdge(x, z) > 60) c.lerp(C[5], ss(46, 12, h)); return c;
  };
}

// ---------------------------------------------------------------- the dustbins (Cape Town's bales): galvanised, ribbed, with a domed lid
// and two bail handles, dented by every bakkie in Sea Point
export function dustbin({ THREE, hash }) {
  const c = document.createElement('canvas'); c.width = 256; c.height = 128; const x = c.getContext('2d'); x.fillStyle = '#a4abaf'; x.fillRect(0, 0, 256, 128);
  // the spangle of hot-dipped zinc, then rust along the bottom, scrapes, and where things have run down the side
  for (let k = 0; k < 900; k++) { const v = 130 + hash(k, 1) * 90; x.fillStyle = `rgba(${v},${v + 5},${v + 9},.35)`; x.save(); x.translate(hash(k, 2) * 256, hash(k, 3) * 128); x.rotate(hash(k, 4) * 3); x.fillRect(-4, -2.5, 4 + hash(k, 5) * 8, 5); x.restore(); }
  for (let k = 0; k < 120; k++) { x.fillStyle = `rgba(120,66,32,${0.1 + hash(k, 6) * 0.3})`; const X = hash(k, 7) * 256, h = 3 + hash(k, 8) * 14; x.fillRect(X, 128 - h, 2 + hash(k, 9) * 7, h); }
  for (let k = 0; k < 26; k++) { x.fillStyle = `rgba(60,55,45,${0.08 + hash(k, 10) * 0.14})`; x.fillRect(hash(k, 11) * 256, 30, 2 + hash(k, 12) * 3, 30 + hash(k, 13) * 60); }
  const t = new THREE.CanvasTexture(c); t.wrapS = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  const P = [], N = [], U = [], C = [], I = [], S = 40;
  const lathe = (pts, rib, sh = 1) => { const b0 = P.length / 3; pts.forEach(([r, y, k = 1, s = 1], j) => { const a0 = pts[Math.max(0, j - 1)], a1 = pts[Math.min(pts.length - 1, j + 1)], dy = a1[1] - a0[1], dr = a1[0] - a0[0], l = Math.hypot(dy, dr) || 1;
    for (let i = 0; i <= S; i++) { const a = i / S * Math.PI * 2, w = rib * k * (i & 1 ? -1 : 1), q = r + w, d = 1 + 0.035 * Math.sin(a * 2 + 1) * Math.sin(y * 0.2); P.push(Math.cos(a) * q * d, y, Math.sin(a) * q * d); N.push(Math.cos(a) * dy / l, -dr / l + 0.001, Math.sin(a) * dy / l); U.push(i / S * 2, Math.min(0.99, y / 27)); const v = s * sh * (rib && k ? (i & 1 ? 0.72 : 1.05) : 1); C.push(v, v, v); } });
    for (let j = 0; j + 1 < pts.length; j++) for (let i = 0; i < S; i++) { const a = b0 + j * (S + 1) + i, b = a + S + 1; I.push(a, b, a + 1, a + 1, b, b + 1); } };
  lathe([[9.3, 0, 0, 0.6], [9.7, 1.2, 0, 0.8], [9.4, 1.8, 1], [10.6, 18.6, 1], [10.9, 19.2, 0], [11.4, 19.6, 0], [11.4, 20.6, 0]], 0.42);
  lathe([[11.9, 19.4, 0, 0.55], [12, 20.6, 0], [11.4, 21.6, 0], [8, 23.6, 0], [4, 24.7, 0], [0.01, 25, 0]], 0);
  const rod = (pts, r) => { const b0 = P.length / 3; pts.forEach((p, j) => { const a = pts[Math.max(0, j - 1)], b = pts[Math.min(pts.length - 1, j + 1)], d = b.map((v, k) => v - a[k]), l = Math.hypot(...d), e = d.map(v => v / l), u = Math.abs(e[1]) > 0.8 ? [1, 0, 0] : [0, 1, 0], s = [e[1] * u[2] - e[2] * u[1], e[2] * u[0] - e[0] * u[2], e[0] * u[1] - e[1] * u[0]], w = [s[1] * e[2] - s[2] * e[1], s[2] * e[0] - s[0] * e[2], s[0] * e[1] - s[1] * e[0]];
    for (let k = 0; k <= 5; k++) { const q = k / 5 * 6.2832, n = [0, 1, 2].map(m => s[m] * Math.cos(q) + w[m] * Math.sin(q)); P.push(...p.map((v, m) => v + n[m] * r)); N.push(...n); U.push(0.1, 0.8); C.push(0.8, 0.8, 0.8); } });
    for (let j = 0; j + 1 < pts.length; j++) for (let k = 0; k < 5; k++) { const a = b0 + j * 6 + k, b = a + 6; I.push(a, a + 1, b, a + 1, b + 1, b); } };
  rod([[-3, 24.2, 0], [-2.6, 26.6, 0], [2.6, 26.6, 0], [3, 24.2, 0]], 0.7);
  for (const s of [-1, 1]) rod([[-3.2, 15.8, s * 9.8], [-3, 12.6, s * 11.6], [3, 12.6, s * 11.6], [3.2, 15.8, s * 9.8]], 0.6);
  const geo = new THREE.BufferGeometry(), f = (a, n) => new THREE.Float32BufferAttribute(a, n); geo.setAttribute('position', f(P, 3)); geo.setAttribute('normal', f(N, 3)); geo.setAttribute('uv', f(U, 2)); geo.setAttribute('color', f(C, 3)); geo.setIndex(I);
  return { geo, mat: new THREE.MeshLambertMaterial({ map: t, vertexColors: true, side: THREE.DoubleSide }) };
}
