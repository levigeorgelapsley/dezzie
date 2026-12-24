// Inishyock (Inis Geoc), an Atlantic island off the Donegal coast that DOES NOT EXIST: unlike the other maps there is no survey,
// no OpenStreetMap and no satellite behind this one. The course, the coast, the hills and everybody on it are made up, and all
// of it is worked out here as the module loads (always the same, in well under a third of a second) instead of being baked.
// It exports what the baked maps export (metres east x, south y; see maps/mamore.js) plus ISLAND, what only an island needs.
// Its rules (tide, sand, flight, the pier) are in maps/inishyock-play.js, its landmarks, sea and cliffs in real/island.js.

const clamp = (v, a, b) => v < a ? a : v > b ? b : v, lerp = (a, b, t) => a + (b - a) * t;
const ss = (a, b, v) => { v = clamp((v - a) / (b - a), 0, 1); return v * v * (3 - 2 * v); };
const hash = (a, b) => { let h = Math.imul(a, 374761393) + Math.imul(b, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const noise = (x, y, s = 0) => { const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, a = f * f * (3 - 2 * f), b = g * g * (3 - 2 * g); return lerp(lerp(hash(i + s, j), hash(i + 1 + s, j), a), lerp(hash(i + s, j + 1), hash(i + 1 + s, j + 1), a), b); };

// ---- the course, clockwise from the start line at the harbour's west end: x, y, height (m), half width (game units)
const WAY = [
  [430, 449, 1.9, 96], [330, 475, 1.4, 165], [200, 477, 1.4, 165], [50, 462, 1.4, 165], [-100, 452, 1.4, 165], [-250, 458, 1.4, 165], [-370, 474, 1.5, 160],   // the strand, flat out on the sand
  [-465, 478, 2.6, 92], [-535, 440, 4.5, 78], [-566, 365, 7, 76], [-545, 292, 9.5, 74], [-470, 254, 13, 74], [-385, 238, 16.5, 74],                             // up the brae
  [-338, 216, 18.6, 78], [-332, 178, 20.3, 78], [-372, 152, 22.5, 76], [-455, 148, 26, 74], [-530, 134, 29.5, 74],                                            // the first hairpin and the way back
  [-572, 104, 32, 78], [-562, 58, 34, 78], [-505, 32, 36.5, 76], [-452, -22, 39.5, 76], [-440, -110, 42.5, 76],                                              // the second
  [-408, -200, 45, 80], [-318, -285, 47, 80], [-190, -328, 45, 80], [-55, -342, 41.5, 80], [75, -332, 44.5, 80], [200, -352, 47.5, 80], [320, -392, 45, 80],     // the cliff road
  [425, -402, 41, 80], [500, -372, 38.5, 78], [512, -310, 36.5, 76], [455, -258, 35, 74],                                                                      // round the lighthouse
  [350, -226, 33.5, 72], [240, -200, 32.5, 72], [130, -178, 31.5, 72], [35, -138, 30.5, 72], [-32, -70, 28.5, 74],                                             // the bog road
  [-58, 10, 25, 78], [-34, 88, 21, 82], [40, 134, 18, 84], [140, 134, 15.6, 84], [245, 96, 13.6, 84], [350, 48, 11.6, 84], [460, 14, 9.6, 84], [570, 6, 7.6, 82], // the long sweeping way down
  [656, 34, 5.8, 80], [700, 92, 4.6, 76], [702, 152, 4, 74], [668, 190, 4, 72], [600, 197, 4, 70], [548, 203, 4, 68],                                             // the quay
  [513, 232, 4, 60], [505, 285, 4, 50], [510, 335, 4, 50], [500, 385, 3.3, 66], [470, 425, 2.5, 84],                                                            // the squeeze, and out to the line
];
const COURSE = (() => {
  const n = WAY.length, D = [], C = [];
  // a centripetal spline through the points every 2 m, then eased (a running average), so every bend is round
  const at = i => WAY[((i % n) + n) % n];
  for (let i = 0; i < n; i++) {
    const P = [at(i - 1), at(i), at(i + 1), at(i + 2)], t = [0]; for (let k = 1; k < 4; k++) t.push(t[k - 1] + Math.sqrt(Math.hypot(P[k][0] - P[k - 1][0], P[k][1] - P[k - 1][1])));
    const L = Math.hypot(P[2][0] - P[1][0], P[2][1] - P[1][1]), m = Math.round(L / 2);
    for (let q = 0; q < m; q++) {
      const u = lerp(t[1], t[2], q / m), mix = (a, b, ta, tb) => a.map((v, k) => (v * (tb - u) + b[k] * (u - ta)) / (tb - ta));
      const A1 = mix(P[0], P[1], t[0], t[1]), A2 = mix(P[1], P[2], t[1], t[2]), A3 = mix(P[2], P[3], t[2], t[3]), B1 = mix(A1, A2, t[0], t[2]), B2 = mix(A2, A3, t[1], t[3]);
      const s = ss(0, 1, q / m); C.push([...mix(B1, B2, t[1], t[2]).slice(0, 2), lerp(P[1][2], P[2][2], q / m), lerp(P[1][3], P[2][3], s)]);
    }
  }
  const M = C.length, blur = (r, ks) => { const O = C.map(p => p.slice()); for (const k of ks) { let s = 0; for (let j = -r; j <= r; j++) s += O[(j + M) % M][k]; for (let i = 0; i < M; i++) { C[i][k] = s / (2 * r + 1); s += O[(i + r + 1) % M][k] - O[(i - r + M) % M][k]; } } };
  blur(4, [0, 1]); blur(4, [0, 1]); for (let k = 0; k < 3; k++) blur(8, [2]);
  let len = 0; const S = C.map((p, i) => { const s = len, q = C[(i + 1) % M]; len += Math.hypot(q[0] - p[0], q[1] - p[1]); return s; });
  // the bog road's humps: turf cut away on both sides and the road left to sink where it liked. Long ones, big enough to feel light over
  const near = (x, y) => { let b = 0, bd = 1e9; C.forEach((p, i) => { const d = Math.hypot(p[0] - x, p[1] - y); if (d < bd) { bd = d; b = i; } }); return S[b]; };
  const h0 = near(395, -240), h1 = near(20, -124), HUMP = 58;
  C.forEach((p, i) => { const s = S[i]; if (s > h0 && s < h1) { const e = ss(0, 40, s - h0) * ss(0, 40, h1 - s); p[2] += e * 1.5 * (Math.sin((s - h0) / HUMP * Math.PI * 2) + 0.25 * Math.sin((s - h0) / 131 * Math.PI * 2)); } });
  const cnt = Math.round(len / 8.5); let k = 0;
  for (let i = 0; i < cnt; i++) { const s = i * len / cnt; while (k < M - 1 && S[k + 1] <= s) k++; const e = k < M - 1 ? S[k + 1] : len, f = (s - S[k]) / (e - S[k]), q = C[(k + 1) % M]; D.push(C[k].map((v, j) => lerp(v, q[j], f))); }
  D.frac = (x, y) => near(x, y) / len; D.len = len; return D;
})();
export const RAW_M = COURSE.flatMap(p => [p[0], p[1]]);
export const ROAD_HW = COURSE.map(p => p[3]), ROAD_HDM = COURSE.map(p => p[2] * 10), ROAD_JUNC = [];
export const MARKS = { strand: COURSE.frac(330, 475), brae: COURSE.frac(-535, 440), hairpin: COURSE.frac(-335, 197), cliff: COURSE.frac(-408, -200), light: COURSE.frac(425, -402), bog: COURSE.frac(455, -258), descent: COURSE.frac(-58, 10), harbour: COURSE.frac(700, 92) };

// ---- the coast: a hand-drawn outline, roughened where it's rock
const COAST = [[400, 509], [330, 510], [200, 511], [50, 495], [-100, 485], [-250, 491], [-380, 510], [-455, 532], [-540, 530], [-612, 482], [-640, 400], [-632, 310], [-648, 220], [-655, 120], [-632, 20], [-560, -60], [-512, -140],
  [-436, -217], [-337, -303], [-198, -348], [-57, -362], [75, -352], [196, -372], [314, -411], [382, -462], [470, -505], [560, -492], [622, -440], [632, -370], [600, -300], [585, -230], [622, -150], [700, -96], [765, -30], [790, 60], [788, 130], [776, 186],
  [742, 206], [700, 217], [600, 221], [560, 226], [537, 246], [530, 300], [534, 350], [552, 384], [600, 402], [646, 428], [640, 478], [570, 512], [480, 520]];
const inPoly = (x, y, P) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) if ((P[i][1] > y) !== (P[j][1] > y) && x < (P[j][0] - P[i][0]) * (y - P[i][1]) / (P[j][1] - P[i][1]) + P[i][0]) c = !c; return c; };
// where the strand is (1 on it, 0 off it), and the harbour
const strandAt = (x, y) => ss(-452, -396, x) * ss(402, 348, x) * ss(385, 405, y);
const harbourAt = (x, y) => ss(480, 510, x) * ss(150, 190, y) * ss(450, 420, y);
// metres inland of the high-water mark (negative: out to sea), kept on a grid as it's asked for a lot
const SEG = new Float64Array(COAST.flatMap((p, k) => { const a = COAST[(k + COAST.length - 1) % COAST.length], dx = p[0] - a[0], dy = p[1] - a[1]; return [a[0], a[1], dx, dy, 1 / (dx * dx + dy * dy)]; }));
const G0X = -1000, G0Y = -840, GS = 8, GNX = 256, GNY = 218, SD = new Float32Array(GNX * GNY);
const near = (x, y, SEG) => {
  let bd = 1e18, inside = false;
  for (let k = 0; k < SEG.length; k += 5) {   // (nearest bit of the outline, and which side of it: flat arrays, as this runs some two million times)
    const ax = SEG[k], ay = SEG[k + 1], dx = SEG[k + 2], dy = SEG[k + 3]; let t = ((x - ax) * dx + (y - ay) * dy) * SEG[k + 4]; t = t < 0 ? 0 : t > 1 ? 1 : t;
    const ex = ax + dx * t - x, ey = ay + dy * t - y, d = ex * ex + ey * ey; if (d < bd) bd = d; if ((ay > y) !== (ay + dy > y) && x < dx * (y - ay) / dy + ax) inside = !inside;
  }
  return Math.sqrt(bd) * (inside ? 1 : -1);
};
for (let j = 0; j < GNY; j++) for (let i = 0; i < GNX; i++) {
  const x = G0X + i * GS, y = G0Y + j * GS, d = near(x, y, SEG); if (d > 70 || d < -70) { SD[j * GNX + i] = d; continue; }
  const soft = Math.max(strandAt(x, y), harbourAt(x, y), x > 660 && y > 60 ? 0.6 : 0);
  SD[j * GNX + i] = d + (1 - soft) * ss(70, 10, Math.abs(d)) * ((noise(x / 46, y / 46, 5) - 0.36) * 20 + (noise(x / 19, y / 19, 9) - 0.5) * 9);
}
function sd(x, y) {
  const c = clamp((x - G0X) / GS, 0, GNX - 1.001), r = clamp((y - G0Y) / GS, 0, GNY - 1.001), i = c | 0, j = r | 0, f = c - i, g = r - j, k = j * GNX + i;
  return (SD[k] * (1 - f) + SD[k + 1] * f) * (1 - g) + (SD[k + GNX] * (1 - f) + SD[k + GNX + 1] * f) * g;
}

// ---- the hills: the land goes smoothly between the road's own heights and a few more spots, with a mountain in the middle of it
// (Cnoc na nYock, 118 m) and rough ground away from the road
const SPOTS = COURSE.filter((_, i) => i % 7 === 0).map(p => [p[0], p[1], p[2]]).concat([[470, -440, 40], [560, -420, 37], [590, -340, 33], [560, -200, 24], [650, -80, 12], [740, 30, 8], [745, 110, 6], [600, 100, 9], [460, 120, 11], [400, 220, 10], [430, 330, 8],
  [250, 250, 11], [100, 300, 12], [-60, 260, 15], [-200, 300, 14], [-200, 200, 24], [-610, 200, 27], [-620, 60, 36], [-300, 380, 8], [100, 390, 7], [250, 380, 7], [350, 160, 11], [200, -60, 27], [350, -80, 23], [100, 20, 23], [450, -140, 25], [-560, 500, 5], [590, 460, 7], [610, 440, 6], [-350, 60, 42], [-150, -240, 47]]);
const SPOT = new Float64Array(SPOTS.flat()), NX = 160, NY = 134, STEP = 12, X0 = -950, Y0 = -800;
function blend(x, y, SPOT) { let w = 0, h = 0, near = 1e9; for (let k = 0; k < SPOT.length; k += 3) { const ex = SPOT[k] - x, ey = SPOT[k + 1] - y, d = ex * ex + ey * ey + 90, q = 1 / (d * d * Math.sqrt(Math.sqrt(d))); w += q; h += q * SPOT[k + 2]; if (d < near) near = d; } blend.near = near; return h / w; }
export const DEM_GRID = { x0: X0, y0: Y0, step: STEP, nx: NX, ny: NY, wl: 0, h: new Float32Array(NX * NY) };
for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) {
  const x = X0 + i * STEP, y = Y0 + j * STEP; let h = blend(x, y, SPOT); if (sd(x, y) < -40) { DEM_GRID.h[j * NX + i] = Math.max(h, 1.6); continue; }   // (out at sea it's cut away anyway)
  const off = ss(35, 130, Math.sqrt(blend.near)), pk = Math.hypot((x + 250) / 1.12, y + 105), ridge = noise(x / 62, y / 62, 21) * 0.6 + noise(x / 27, y / 27, 33) * 0.4;
  const crag = 1 - Math.abs(noise(x / 48, y / 48, 25) * 2 - 1), pk2 = Math.hypot(x + 178, (y + 62) / 1.2);
  h += Math.max(ss(1, 0, pk / 165) ** 1.15 * (82 + (crag - 0.5) * 40), ss(1, 0, pk2 / 120) * (50 + (crag - 0.5) * 30)) + off * ((ridge - 0.45) * 9 + (noise(x / 130, y / 130, 3) - 0.5) * 9);
  DEM_GRID.h[j * NX + i] = Math.max(h, 1.6);
}
// the finished ground: index.html hands over its height there in units (terrain and road blended); the shore is cut out of it here
const S = 7.5, SLOPE = 0.045;   // (the strand's slope: 11 units of tide move the water's edge about 240)
function shape(X, Y, h) {
  const x = X / S, y = Y / S, d = sd(x, y), D = d * S, st = strandAt(x, y);
  // high ground ends in a cliff, low ground in a rocky shore (the harbour's edges are the quays' business: decks, in ISLAND)
  const cliff = ss(9 * S, 17 * S, h), hb = harbourAt(x, y);
  const lo = d > 0 ? Math.min(h, 4 + D * 0.3) : Math.max(-56, 4 + D * 0.34), hi = lerp(Math.max(-56, -26 + D * 0.12), h, ss(-9, -2.5, d)), qy = lerp(-44, h, ss(-3, 6, d));
  let r = lerp(lerp(lo, hi, cliff), qy, hb);
  if (st > 0) {   // the beach, a dune ridge behind it and the machair behind that
    const beach = D < 390 ? Math.max(-56, D * SLOPE) : 390 * SLOPE + (D - 390) * 0.3, dune = Math.min(beach, 30 + noise(x / 15, y / 15, 61) * 34 + noise(x / 34, y / 34, 62) * 20);
    r = lerp(r, d > 0 ? lerp(dune, h, ss(66, 105, d)) : beach, st);
  }
  return r;
}

// ---- the harbour's stonework: decks the cars can drive on, standing in the water. a to b, half width (units), height at a and at b (units)
// The old pier runs across the mouth from the quay's corner, with the harbour entrance knocked through it: the shortcut.
const PA = [693, 190], PB = [524, 374], pv = f => [lerp(PA[0], PB[0], f), lerp(PA[1], PB[1], f)];
export const DECKS = [
  { a: pv(0), b: pv(0.40), hw: 60, h0: 32.6, h1: 32.6, kind: 'pier' }, { a: pv(0.40), b: pv(0.505), hw: 52, h0: 32.6, h1: 72, kind: 'ramp' },
  { a: pv(0.64), b: pv(0.80), hw: 64, h0: 50, h1: 32.6, kind: 'land' }, { a: pv(0.80), b: pv(1), hw: 60, h0: 32.6, h1: 32.6, kind: 'pier' },
  { a: [704, 211], b: [566, 218], hw: 62, h0: 32, h1: 32, kind: 'quay' }, { a: [566, 218], b: [533, 250], hw: 62, h0: 32, h1: 32, kind: 'quay' }, { a: [533, 246], b: [529, 312], hw: 62, h0: 32, h1: 32, kind: 'quay' }, { a: [529, 306], b: [538, 372], hw: 62, h0: 32, h1: 32, kind: 'quay' },
];

// ---- the harbour village and the houses out the country: [x, y, w, h, angle, kind, label, levels, roof, metres from the loop, paint]
export const HARBOUR_M = [600, 215], NOWHERE_M = [150, 130];
const Hs = (x, y, w, d, a, label, lv, paint, kind = 0, roof = 0) => [x, y, w, d, a, kind, label, lv, roof, 12, paint];
export const OSM_BUILDINGS = [
  Hs(655, 163, 13, 9, 0.05, 'FERRY OFFICE', 1, '#e9e4d4'), Hs(637, 164, 15, 10, 0.06, 0, 2, '#d8574a'), Hs(618, 166, 21, 11, 0.05, 'TIGH YOCK', 2, '#1f6b4a'), Hs(599, 168, 14, 10, 0.05, 0, 2, '#e8b64c'), Hs(583, 169, 15, 10, 0.05, 'SIOPA', 2, '#3f7fa6'), Hs(566, 171, 14, 10, 0.1, 0, 2, '#e98d7a'),
  Hs(541, 172, 15, 10, 0.12, 0, 2, '#8fbf9a'), Hs(486, 207, 14, 10, -1.05, 0, 2, '#d9cf6a'), Hs(478, 232, 15, 10, -1.45, 'CHIPPER', 2, '#6fa8c4'), Hs(478, 252, 16, 10, -1.52, 0, 2, '#c9566c'), Hs(479, 272, 15, 10, -1.56, 'OIFIG AN PHOIST', 2, '#3d8a55', 'po'), Hs(480, 291, 15, 10, -1.57, 0, 2, '#efe6d2'),
  Hs(482, 311, 16, 10, -1.6, 0, 2, '#7d8fc7'), Hs(484, 332, 17, 10, -1.65, 'HALL', 2, '#dcd6c4'), Hs(480, 356, 13, 9, -1.8, 0, 1, '#f0c9b4'), Hs(466, 380, 13, 9, -2.0, 0, 1, '#bfd8d6'),
  Hs(530, 330, 10, 20, 0.03, 0, 1, 0, 'shed'), Hs(527, 296, 9, 14, 0.0, 0, 1, '#dfe4e2'),   // (the boathouse and the ice house: the other side of the squeeze)
  Hs(640, 128, 14, 9, 0.2, 0, 1, '#f3efe2'), Hs(585, 132, 15, 9, 0.1, 0, 1, '#e7d9b8'), Hs(520, 140, 14, 9, 0.2, 0, 2, '#efece4'), Hs(735, 70, 14, 9, -1.4, 0, 1, '#f1e2c0'), Hs(742, 110, 15, 9, -1.5, 0, 1, '#cfe0e4'), Hs(730, 150, 13, 9, -1.55, 0, 1, '#e6b9a4'), Hs(668, 95, 14, 9, -1.4, 0, 1, '#eee7d5'), Hs(665, 120, 14, 9, -1.5, 0, 2, '#ddd06f'),
  Hs(100, 165, 16, 9, 0.02, 0, 1, '#f2efe6'), Hs(150, 160, 15, 9, -0.1, 0, 2, '#e4d8a8'), Hs(202, 142, 15, 9, -0.35, 0, 1, '#d7e2df'), Hs(182, 92, 15, 9, -0.3, 0, 1, '#f0ddd0'), Hs(118, 108, 14, 9, 0.0, 'SCOIL', 1, '#efe9da', 'school'),
];

// ---- side roads: to the lighthouse, a boreen to the ruined church, the lane behind the village, the slip on to the strand
export const OSM_SIDE = [[4, 17, [503, -368, 522, -388, 538, -408, 548, -424]], [4, 17, [-34, 88, -8, 66, 20, 52, 44, 44]], [3, 1, [700, 95, 668, 108, 610, 108, 560, 112, 500, 128, 462, 160, 450, 220, 452, 300, 462, 350]], [4, 17, [140, 134, 150, 168, 138, 220, 90, 262]]];
export const OSM_LANDUSE = [[5, '', [8, 14, 88, 8, 96, 74, 20, 82]]];
// dry-stone walls everywhere below the moor: small crooked fields, in short lengths so they follow the ground
export const OSM_WALLS = (() => {
  const out = [], C = 52, node = (i, j) => [i * C + (hash(i, j * 3 + 1) - 0.5) * 24, j * C + (hash(i * 5 + 2, j) - 0.5) * 24];
  const dem = (x, y) => DEM_GRID.h[clamp(Math.round((y - Y0) / STEP), 0, NY - 1) * NX + clamp(Math.round((x - X0) / STEP), 0, NX - 1)];
  const road = (x, y) => { let b = 1e9; for (let k = 0; k < COURSE.length; k += 2) b = Math.min(b, (COURSE[k][0] - x) ** 2 + (COURSE[k][1] - y) ** 2); return Math.sqrt(b); };
  for (let i = -13; i < 16; i++) for (let j = -10; j < 10; j++) for (const [p, q] of [[1, 0], [0, 1]]) {
    if (hash(i * 7 + p, j * 13 + q) < 0.14) continue;
    const a = node(i, j), b = node(i + p, j + q), L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.round(L / 8); let run = [];
    const flush = () => { if (run.length >= 6) out.push(run); run = []; };
    for (let k = 0; k <= n; k++) {
      const x = lerp(a[0], b[0], k / n), y = lerp(a[1], b[1], k / n), r = road(x, y);
      if (sd(x, y) < (strandAt(x, y) > 0 ? 72 : 14) || dem(x, y) > 27 + noise(x / 60, y / 60, 77) * 8 || r < 21 || r > 210 || harbourAt(x, y) > 0 || inPoly(x, y, OSM_LANDUSE[0][2].reduce((o, v, m) => (m % 2 ? o[o.length - 1].push(v) : o.push([v]), o), []))) { flush(); continue; }
      run.push(Math.round(x * 10) / 10, Math.round(y * 10) / 10);
    }
    flush();
  }
  return out;
})();
export const OSM_STOPS = [], OSM_POLES = [];
// (the sea is all round, not a river: a token band miles away keeps the river code quiet, and inRiver asks ISLAND.sd instead)
export const RIVER_M = [-20000, 20000, 1, -20000, 20100, 1, -20000, 20200, 1];

export const ISLAND = {
  sd, shape, strandAt, harbourAt, noise, ss, COAST, DECKS, SLOPE, len: COURSE.len,
  CUT: { a: [702, 180], b: [514, 385], from: [702, 152], to: [500, 385] },   // the shortcut's line, and where on the lap it leaves and comes back
  GATES: [[120, 469], [-250, 458], [-552, 310], [-335, 197], [-572, 100], [-440, -110], [-190, -328], [130, -340], [512, -330], [240, -200], [-55, 0], [140, 134], [480, 11]],
  TIDE: 11, LIGHT: [553, -428], CHURCH: [52, 46], STACKS: [[-268, -412, 34, 15], [-128, -432, 46, 13], [-96, -452, 27, 10], [138, -446, 38, 14], [258, -492, 48, 17], [-566, -186, 40, 15], [-700, 60, 30, 14], [676, -470, 24, 12]],   // x, y, height, radius (m)
  THATCH: [[250, 136, -0.42], [300, 38, -0.4], [408, 62, 2.75], [-30, 150, 0.7], [-300, 408, 0.1], [-120, 396, -0.05], [180, 414, 0.04], [385, -262, 2.95], [-598, 330, 1.5], [-420, 292, 2.95]],
  // the mainland, along the eastern horizon only: Errigal's cone, Muckish's flat top. Out west there's nothing till Newfoundland (a: radians, 0 = east, clockwise)
  ridges: [[9000, a => { const w = Math.atan2(Math.sin(a - 0.15), Math.cos(a - 0.15)), e = ss(1.35, 0.7, Math.abs(w)), b = (c, r) => Math.max(0, 1 - Math.abs(w - c) / r); return e * (110 + 60 * Math.sin(a * 9) + 30 * Math.sin(a * 23) + Math.max(620 * b(-0.35, 0.16) ** 0.9, 470 * Math.min(1, b(0.22, 0.2) * 3), 300 * b(0.62, 0.3), 260 * b(-0.75, 0.25))) - 90; }, '#8093a8', '#94a7ba']],
};

// ---- the theme: names, signs, what people say (all fictional, like the island)
export const THEME = {
  id: 'inishyock', title: 'Dezzie\'s Inishyock Invasion', h1: 'DEZZIE\'S INISHYOCK INVASION', h2: 'INIS GEOC · THE ISLAND THAT ISN\'T ON THE MAP · EXPERIMENTAL',
  blurb: 'Two laps of Inishyock, nine miles off Donegal and entirely made up. Flat out along the strand, up the brae, round the cliffs by the lighthouse, over the bog and down to the harbour. '
    + 'Wet sand by the water is fast, dry sand isn\'t, and the tide comes in for the last lap. The oul\' pier is a shortcut if ye have the speed to jump the gap. If not, it\'s a swim. Go through every checkpoint.',
  exp: true, mountain: true, vex: 1, shelf: 30, blend: 190, sheepRoad: 0.4, fog: [2400, 9000],
  eve: { sun: [-0.86, 0.46, -0.2], light: '#ffe2ba', power: 8.6, shade: '#c4d6ee', bounce: '#8f9a72', fill: 2.35, haze: '#bcd2e2', glow: '#ffeccb', glowK: 1.15, mid: '#8bb8e6', top: '#1f62b8', cloud: ['#aab4c8', '#fffaf0'] },
  villages: [{ name: 'AN CALADH', ga: 'INIS GEOC', at: 'HARBOUR_M', r: 235, tag: 'Population 61. And Packie.' }, { name: 'BALLYNOWHERE', ga: 'BAILE GAN ÁIT', at: 'NOWHERE_M', r: 150, tag: 'Twinned with nowhere' }],
  speed: ['50', '80'],
  signs: [['strand', -0.012, 1, ['AN TRÁ', 'THE STRAND ↑'], 'green'], ['brae', -0.004, 1, ['WET SAND: FAST', 'DRY SAND: SLOW', 'SEA: WET'], 'warn'], ['hairpin', -0.035, -1, ['STEEP HILL', 'LOW GEAR', 'HIGH BLOOD PRESSURE'], 'warn'],
    ['cliff', -0.02, 1, ['CLIFFS', 'IT\'S A LONG', 'WAY DOWN'], 'warn'], ['cliff', 0.09, 1, ['NEXT PARISH', 'NEWFOUNDLAND ←'], 'green'], ['light', -0.02, 1, ['TEACH SOLAIS', 'LIGHTHOUSE ↑'], 'green'], ['bog', 0.014, -1, ['BOG ROAD', 'HOULD ONTO', 'YER TEETH'], 'warn'],
    ['descent', 0.03, -1, ['AN CALADH', 'HARBOUR · PUB →'], 'green'], ['descent', 0.12, 1, ['80'], 'speed'], ['descent', 0.124, 1, ['(who\'s countin\')'], 'small'], ['harbour', 0.004, 1, ['OULD PIER ↑', 'NOT FOR CARS', '(OR POLOS)'], 'warn']],
  ai: [{ name: 'Big Packie', type: 'tractor', maxSpeed: 495, accel: 165, turn: 2.3, mass: 3, skill: 1.0, len: 64, wid: 30 }, { name: 'Ferry Ciarán', type: 'subaru', maxSpeed: 645, accel: 260, turn: 2.7, mass: 1.1, skill: 0.93 }, { name: 'Bridie Mór', type: 'micra', maxSpeed: 585, accel: 220, turn: 2.6, mass: 0.9, skill: 0.95, len: 60, wid: 32 }],
  pedKinds: ['farmer', 'priest', 'woman', 'man', 'granny', 'lad', 'child'],
  water: 'THE ATLANTIC', fished: 'Hauled out by the half-decker!', swimSub: 'Next parish, Newfoundland', banner: 'START / FINISH  ·  INISHYOCK INVASION',
  potQuips: ['POTHOLE!', 'SEND IT BACK ON THE FERRY!', 'Me suspension!', 'Ooft!', 'The council\'s on the mainland!'],
  stat: { sheep: 'Sheep launched', cows: 'Cows argued with', swims: 'Swims in the Atlantic' },
  win: ['DEZZIE WINS! Pints in Tigh Yock are on him.', 'SECOND! Not bad for a man of 84 off the ferry.', 'THIRD. Must\'ve been the tide.', 'LAST. Beaten by a tractor. On an island. Shockin\'.'],
  champ: 'KING O\' INISHYOCK!', winP1: 'Dezzie\'s crowned King of the island. It\'s a paper crown.', winP2: 'The post got through. It never did before.', lastLap: 'THE TIDE\'S IN! Keep up the beach',
};
