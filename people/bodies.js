// The shapes: people, cows and a sheep, as low-poly lofted meshes with smooth normals and two bones a vertex.
// Everything here is in metres, feet at y = 0, facing +x, right hand side +z.
import { TILE } from './sheet.js';

const TAU = Math.PI * 2, sgnpow = (v, e) => Math.sign(v) * Math.pow(Math.abs(v), e), mix = (a, b, t) => a + (b - a) * t;
const uv = (px, py) => [px / 1024, 1 - py / 1024];
export const lin = c => { const n = parseInt(c.length === 4 ? c.slice(1).replace(/./g, '$&$&') : c.slice(1), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255].map(v => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); };

// People's bones (the joint each turns about, at rest)
export const B = { PEL: 0, CHEST: 1, HEAD: 2, ARL: 3, ARR: 4, FOL: 5, FOR: 6, THL: 7, THR: 8, SHL: 9, SHR: 10, FTL: 11, FTR: 12, PROP: 13 };
export const PIVOT = [[0, .95, 0], [0, 1.06, 0], [-.01, 1.475, 0], [0, 1.405, -.185], [0, 1.405, .185], [0, 1.135, -.2], [0, 1.135, .2],
  [0, .915, -.088], [0, .915, .088], [.004, .5, -.094], [.004, .5, .094], [-.02, .085, -.097], [-.02, .085, .097], [.005, .815, .218]];
export const PARENT = [-1, 0, 1, 1, 1, 3, 4, 0, 0, 7, 8, 9, 10, 6];
// Cow bones. Legs: front left, front right, back left, back right
export const CB = { BODY: 0, NECK: 1, HEAD: 2, U0: 3, L0: 7, TAIL: 11 };
export const CPIVOT = [[0, 1.0, 0], [.62, 1.16, 0], [1.02, 1.3, 0], [.5, .86, -.17], [.5, .86, .17], [-.56, .92, -.17], [-.56, .92, .17],
  [.5, .43, -.17], [.5, .43, .17], [-.62, .47, -.17], [-.62, .47, .17], [-.86, 1.28, 0]];
export const CPARENT = [-1, 0, 1, 0, 0, 0, 0, 3, 4, 5, 6, 0];

export class Body {
  constructor() { this.p = []; this.n = []; this.t = []; this.c = []; this.k = []; this.i = []; }
  // one smooth part: verts [{p, uv, b, s, o}] and triangles; normals are averaged over equal positions.
  // o (or out, for the whole part) is a point inside, to turn the part the right way out
  add(verts, tris, tint = [1, 1, 1], face = 0, out = null) {
    const base = this.p.length / 3, key = v => (Math.round(v.p[0] * 2000) + 4096) * 67108864 + (Math.round(v.p[1] * 2000) + 512) * 8192 + Math.round(v.p[2] * 2000) + 4096, acc = new Map(); let sum = 0;
    const N = tris.map(([a, b, c]) => {
      const A = verts[a].p, Q = verts[b].p, C = verts[c].p, u = [Q[0] - A[0], Q[1] - A[1], Q[2] - A[2]], v = [C[0] - A[0], C[1] - A[1], C[2] - A[2]];
      const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], o = out || verts[a].o;
      for (let d = 0; d < 3; d++) sum += n[d] * ((A[d] + Q[d] + C[d]) / 3 - o[d]);
      return n;
    });
    const f = sum < 0 ? -1 : 1;
    tris.forEach((t, j) => { for (const v of t) { const k = key(verts[v]), a = acc.get(k) || [0, 0, 0]; for (let d = 0; d < 3; d++) a[d] += N[j][d] * f; acc.set(k, a); } });
    for (const v of verts) {
      const a = acc.get(key(v)) || [0, 1, 0], l = Math.hypot(...a) || 1, s = v.s ?? 1;
      this.p.push(v.p[0], v.p[1], v.p[2]); this.n.push(a[0] / l, a[1] / l, a[2] / l); this.t.push(v.uv[0], v.uv[1]); this.c.push(tint[0] * s, tint[1] * s, tint[2] * s); this.k.push(v.b[0], v.b[1], v.b[2], face);
    }
    for (const [a, b, c] of tris) f > 0 ? this.i.push(base + a, base + b, base + c) : this.i.push(base + a, base + c, base + b);
    return this;
  }
  // a tube through rings {c, r: [a, b], A, B, e, b: [boneA, boneB, weightB], v, s}; n sides; tile: where on the sheet
  tube(rings, n, tile, tint, o = {}) {
    const [X, Y, w, h] = TILE[tile], verts = [], tris = [], u0 = o.u0 ?? 0, u1 = o.u1 ?? 1, g = 1.5, m = n + 1;
    let len = 0; const L = rings.map((r, k) => k ? len += Math.hypot(...r.c.map((a, d) => a - rings[k - 1].c[d])) + Math.abs(r.r[0] - rings[k - 1].r[0]) * 0.5 : 0);
    rings.forEach((r, k) => {
      const v = r.v ?? L[k] / len, A = r.A || o.A || [1, 0, 0], Bz = r.B || o.B || [0, 0, 1], e = r.e ?? o.e ?? 1;
      for (let j = 0; j <= n; j++) {
        const th = (j / n - 0.5) * TAU, bump = o.bump ? 1 + o.bump(k, j % n) : 1, a = sgnpow(Math.cos(th), e) * r.r[0] * bump, b = sgnpow(Math.sin(th), e) * r.r[1] * bump;
        const p = [0, 1, 2].map(d => r.c[d] + A[d] * a + Bz[d] * b);
        if (o.fix) o.fix(p);
        verts.push({ p, o: r.c, uv: uv(X + g + (w - 2 * g) * (u1 - (u1 - u0) * j / n), Y + g + (h - 2 * g) * v), b: o.bf ? o.bf(p, th, r) : r.b || o.b, s: (r.s ?? 1) * (o.sf ? o.sf(p) : 1) });
      }
    });
    const open = r => r.r[0] + r.r[1] > 1e-6;
    for (let k = 0; k + 1 < rings.length; k++) for (let j = 0; j < n; j++) { const a = k * m + j; if (open(rings[k])) tris.push([a, a + 1, a + m]); if (open(rings[k + 1])) tris.push([a + 1, a + m + 1, a + m]); }
    return this.add(verts, tris, tint, o.face || 0);
  }
  blob(c, r, tile, tint, b, nl = 5, n = 8) {
    const rings = []; for (let k = 0; k <= nl; k++) { const a = k / nl * Math.PI, s = Math.sin(a); rings.push({ c: [c[0], c[1] + Math.cos(a) * r[1], c[2]], r: k === 0 || k === nl ? [0, 0] : [s * r[0], s * r[2]], v: k / nl }); }
    return this.tube(rings, n, tile, tint, { b });
  }
  box(c, s, tile, tint, b, tilt = 0) {
    const [X, Y, w, h] = TILE[tile], ct = Math.cos(tilt), st = Math.sin(tilt);
    for (const [ax, sg] of [[0, 1], [0, -1], [1, 1], [1, -1], [2, 1], [2, -1]]) {
      const u = (ax + 1) % 3, v = (ax + 2) % 3, vs = [];
      for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
        const d = [0, 0, 0]; d[ax] = sg * s[ax] / 2; d[u] = i * s[u] / 2; d[v] = j * s[v] / 2;
        const vert = ax === 1 ? j : d[1] / (s[1] / 2), hor = ax === 1 ? i : ax === 0 ? d[2] / (s[2] / 2) : d[0] / (s[0] / 2);
        vs.push({ p: [c[0] + d[0] * ct - d[1] * st, c[1] + d[0] * st + d[1] * ct, c[2] + d[2]], uv: uv(X + 1.5 + (w - 3) * (1 - hor) / 2, Y + 1.5 + (h - 3) * (1 - vert) / 2), b });
      }
      this.add(vs, [[0, 1, 2], [0, 2, 3]], tint, 0, c);
    }
    return this;
  }
}

// ---------------------------------------------------------------- people
// head: rows up the face, columns round it from the nose
const COL = [0, 13, 30, 52, 82, 115, 148, 180].map(d => d * Math.PI / 180);
const ROW = [ // y over the chin, front, back, half width, front extra at the nose
  [-.012, .035, -.03, .032, 0], [.0, .074, -.045, .043, .004], [.022, .083, -.06, .055, .002], [.045, .086, -.07, .063, .006], [.063, .086, -.078, .068, .004], [.075, .086, -.084, .071, .026],
  [.098, .087, -.092, .074, .017], [.122, .084, -.097, .0755, .007], [.146, .09, -.098, .076, .003], [.175, .086, -.095, .074, 0], [.203, .068, -.081, .062, 0], [.225, .036, -.05, .037, 0], [.236, -.005, -.005, 0, 0]];
const HY = 1.518;   // the chin
function headAt(row, th, grow = 0) {
  const [y, f, b, w, nose] = ROW[row], c = Math.cos(th), s = Math.sin(th), a = Math.abs(th);
  let x = c >= 0 ? sgnpow(c, .86) * f : sgnpow(c, .92) * Math.abs(b);
  if (a < .05) x += nose; else if (a < .3) x += nose * .28;
  if (row === 7 && a > .4 && a < .6) x -= .006;   // eye sockets
  return [x + c * grow, HY + y + (row > 9 ? grow * (row - 9) / 3 : 0), sgnpow(s, .92) * w + s * grow];
}
function head(m, K) {
  const cols = [...COL.slice(1).reverse().map(a => -a), ...COL], n = cols.length, v = [], t = [], [X, Y, w, h] = TILE['face_' + K.face];
  ROW.forEach((r, k) => cols.forEach(th => {
    const p = headAt(k, th);
    v.push({ p, uv: uv(X + 1.5 + Math.min(1, Math.max(0, .5 - p[2] / .16)) * (w - 3), Y + 2 + (h - 4) * (1 - Math.max(0, r[0]) / .24)), b: [B.HEAD, B.HEAD, 0], s: k === 0 ? .7 : Math.abs(th) > 1.9 ? .85 : 1 });
  }));
  for (let k = 0; k + 1 < ROW.length; k++) for (let j = 0; j + 1 < n; j++) { const a = k * n + j; t.push([a, a + 1, a + n]); if (k + 2 < ROW.length) t.push([a + 1, a + n + 1, a + n]); }
  m.add(v, t, K.skin, 1, [0, HY + .12, 0]);
  for (const s of [-1, 1]) m.blob([-.004, HY + .108, s * .078], [.017, .028, .010], 'skin', K.skin.map(a => a * .92), [B.HEAD, B.HEAD, 0], 3, 5);
}
// hair: a shell over the head. line(angle): how far down it comes (a height over the chin) at each angle round the head
function shell(m, col, grow, line, tile = 'hair', bump = 0, top = 0) {
  const n = 17, rows = 7, v = [], t = [], [X, Y, w, h] = TILE[tile];
  const at = (y, th, g) => {
    let k = 0; while (k + 2 < ROW.length && ROW[k + 1][0] < y) k++;
    const f = Math.min(1, Math.max(0, (y - ROW[k][0]) / (ROW[k + 1][0] - ROW[k][0]))), a = headAt(k, Math.abs(th) < .06 ? .06 : th, g), b = headAt(k + 1, Math.abs(th) < .06 ? .06 : th, g);
    const p = [mix(a[0], b[0], f), mix(a[1], b[1], f), mix(a[2], b[2], f)]; if (Math.abs(th) < .06) p[2] = 0; return p;
  };
  for (let r = 0; r <= rows; r++) for (let j = 0; j < n; j++) {
    const th = (j / 16 - .5) * TAU, f = r / rows, y = mix(line(Math.abs(th)), .232, Math.pow(f, .8)), lump = bump ? bump * (((r * 5 + (j % 16) * 7) % 4) / 3 - .4) : 0;
    const p = r === rows ? [-.005, HY + .236 + grow + top, 0] : at(y, th, r === 0 ? .002 : grow + lump);
    if (r && r < rows) p[1] += top * f;
    v.push({ p, uv: uv(X + 2 + (w - 4) * j / 16, Y + 2 + (h - 4) * (1 - f)), b: [B.HEAD, B.HEAD, 0], s: r === 0 ? .72 : .85 + .2 * f });
  }
  for (let r = 0; r < rows; r++) for (let j = 0; j + 1 < n; j++) { const a = r * n + j; t.push([a, a + 1, a + n]); if (r + 1 < rows) t.push([a + 1, a + n + 1, a + n]); }
  m.add(v, t, col, 0, [0, HY + .12, 0]);
}
const HL = {   // hairlines, by angle from the nose
  short: a => a < .75 ? .196 - a * .02 : a < 1.35 ? mix(.18, .105, (a - .75) / .6) : a < 1.75 ? .105 : mix(.115, .03, Math.min(1, (a - 1.75) / .9)),
  fade: a => a < .75 ? .2 : a < 1.35 ? mix(.19, .15, (a - .75) / .6) : a < 1.8 ? .15 : mix(.145, .1, Math.min(1, (a - 1.8) / .9)),
  bald: a => a < 1.2 ? .22 : a < 1.7 ? mix(.21, .11, (a - 1.2) / .5) : mix(.11, .04, Math.min(1, (a - 1.7) / .9)),
  long: a => a < .5 ? .2 - a * .03 : a < 1.2 ? mix(.185, .06, (a - .5) / .7) : mix(.05, .0, Math.min(1, (a - 1.2) / .6)),
  set: a => a < .7 ? .185 : a < 1.35 ? mix(.18, .085, (a - .7) / .65) : mix(.08, .025, Math.min(1, a - 1.35)),
  fringe: a => a < .55 ? .162 : a < 1.2 ? mix(.16, .08, (a - .55) / .65) : mix(.075, .03, Math.min(1, (a - 1.2) / .8)),
};
// in a coat's skirt a vertex goes partly with the nearer thigh
const skirtBone = (y, th, top, hem) => { const s = Math.sin(th), f = Math.min(1, Math.max(0, (top - y) / (top - hem))); return [B.PEL, s > 0 ? B.THR : B.THL, f * (.45 + .4 * Math.min(1, Math.abs(s) * 1.6))]; };

/* K: what one person is wearing
   face, skin, top: {tile, sleeve, tint, sleeveTint, hem (m), loose, hood, collar, scarf}, legs: {tile, tint, w (width), flare},
   shoes: {tile, tint, boot, size}, hair: {kind, col}, hat, hatTint, bust, hip, waist, belly, sh (shoulders), arm, prop, propTint, rucksack, tote */
export function buildPerson(K) {
  const m = new Body(), T = K.top, sh = K.sh ?? 1, hip = K.hip ?? 1, wst = K.waist ?? 1, bel = K.belly ?? 0, bust = K.bust ?? 0, lo = T.loose ?? .012;
  const ch = [B.CHEST, B.CHEST, 0], pel = [B.PEL, B.PEL, 0], hb = [B.HEAD, B.HEAD, 0];
  head(m, K);
  m.tube([{ c: [-.008, 1.55, 0], r: [.054, .052], b: hb, s: .72 }, { c: [-.012, 1.50, 0], r: [.052, .05], b: [B.HEAD, B.CHEST, .5], s: .78 }, { c: [-.018, 1.44, 0], r: [.066, .072], b: ch, s: .85 }], 8, 'skin', K.skin);
  // top: shoulders to hem
  const hem = T.hem ?? .86, R = [];
  const ring = (y, x, a, b, bone, s = 1) => R.push({ c: [x, y, 0], r: [a + lo, b + lo], b: bone, s, v: Math.min(.98, Math.max(0, (1.475 - y) / (1.475 - Math.min(.86, hem)))) });
  R.push({ c: [-.016, 1.482, 0], r: [.052 + lo * .5, .055 + lo * .5], b: ch, v: 0, s: .8 });
  ring(1.462, -.018, .062, .088, ch); ring(1.44, -.016, .08, .146 * sh, ch); ring(1.41, -.012, .092, .165 * sh, ch); ring(1.35, -.004, .108, .176 * sh, ch);
  ring(1.27, .004 + bust * .4, .114 + bust * .55, .168 * mix(1, sh, .6), ch); ring(1.19, .004 + bust * .2 + bel * .3, .106 + bel * .5 + bust * .1, .15 * mix(1, wst, .5), ch, .97);
  ring(1.09, .004 + bel * .5, .1 + bel, .138 * wst, [B.PEL, B.CHEST, .55], .93); ring(1.0, bel * .4, .108 + bel * .8, .15 * mix(wst, hip, .6), pel, .92); ring(.92, -.006, .116 + bel * .4, .163 * hip, pel, .9);
  if (hem < .8) { ring(.8, -.004, .124, .172 * hip, null, .88); ring(mix(.8, hem, .5), 0, .128, .176 * hip, null, .86); ring(hem, 0, .134, .182 * hip, null, .82); } else ring(hem, -.006, .118, .166 * hip, pel, .78);
  R.push({ c: [0, hem + .015, 0], r: [.06, .08], b: pel, v: .985, s: .25 }, { c: [0, hem + .02, 0], r: [0, 0], b: pel, v: .99, s: .2 });   // (closed underneath, dark)
  m.tube(R, 12, T.tile, T.tint, { e: .88, bf: (p, th, r) => r.b || skirtBone(p[1], th, .92, hem) });
  if (T.hood) m.tube([0, 1, 2, 3, 4, 5, 6].map(k => { const a = (k / 6 - .5) * Math.PI * 1.25, r = [.012, .032, .046, .05, .046, .032, .012][k]; return { c: [-.028 - Math.cos(a) * .075, 1.455 + Math.cos(a) * .012, Math.sin(a) * .1], r: [r * .8, r], A: [-Math.cos(a), 0, Math.sin(a)], B: [0, 1, 0], b: ch }; }), 6, T.sleeve, T.tint.map(a => a * .85));
  if (T.collar) m.tube([{ c: [-.012, 1.505, 0], r: [.064, .062], b: ch, s: .7 }, { c: [-.014, 1.515, 0], r: [.077, .076], b: ch }, { c: [-.016, 1.455, 0], r: [.084, .094], b: ch, s: .9 }], 10, T.sleeve, T.collarTint || T.tint);
  if (T.scarf) m.tube([0, 1, 2, 3, 4, 5, 6, 7, 8].map(k => { const a = k / 8 * TAU; return { c: [-.005 + Math.cos(a) * .068, 1.478 - Math.cos(a) * .016, Math.sin(a) * .072], r: [.026, .032], A: [Math.cos(a), 0, Math.sin(a)], B: [0, 1, 0], b: ch, s: .9 }; }), 6, 'knithat', T.scarf).box([.112 + bust * .6, 1.385, .03], [.03, .13, .06], 'knithat', T.scarf, ch, .06);
  // arms
  const at = K.arm ?? 1, sl = lo * .55;
  // (short sleeves, for warmer places than Donegal: a bare arm, with the sleeve a tube over the top of it)
  const sleeve = (rings, s, U) => { if (!T.short) return m.tube(rings, 7, T.sleeve, T.sleeveTint || T.tint);
    const z = v => s * v * mix(1, sh, .8), up = [U, U, 0]; m.tube(rings.map(r => ({ ...r, r: r.r.map(v => Math.max(0, v - sl * at)) })), 7, 'skin', K.skin);
    m.tube([...rings.slice(0, 4), { c: [-.003, 1.27, z(.191)], r: [.056 * at, .051 * at], b: up, s: .95 }, { c: [-.002, 1.205, z(.195)], r: [.06 * at, .056 * at], b: up, s: .9 }, { c: [-.002, 1.215, z(.195)], r: [.03, .03], b: up, s: .4 }], 7, T.sleeve, T.sleeveTint || T.tint, { u1: 1 }); };
  for (const s of [-1, 1]) {
    const U = s < 0 ? B.ARL : B.ARR, F = s < 0 ? B.FOL : B.FOR, z = v => s * v * mix(1, sh, .8), up = [U, U, 0], fo = [F, F, 0], w = (a, b) => [(a + sl) * at, (b + sl) * at];
    sleeve([{ c: [-.006, 1.44, z(.15)], r: [0, 0], b: up }, { c: [-.006, 1.428, z(.163)], r: w(.036, .03), b: up }, { c: [-.004, 1.395, z(.177)], r: w(.049, .04), b: up }, { c: [-.004, 1.34, z(.185)], r: w(.051, .043), b: up }, { c: [-.002, 1.26, z(.192)], r: w(.047, .043), b: up, s: .97 },
      { c: [0, 1.175, z(.197)], r: w(.041, .039), b: [U, F, .2], s: .95 }, { c: [0, 1.135, z(.2)], r: w(.041, .039), b: [U, F, .5], s: .94 }, { c: [.002, 1.09, z(.203)], r: w(.042, .038), b: [U, F, .85], s: .95 }, { c: [.004, 1.0, z(.208)], r: w(.037, .034), b: fo, s: .95 }, { c: [.005, .905, z(.212)], r: w(.029, .028), b: fo, s: .9 }, { c: [.005, .915, z(.212)], r: [.012, .012], b: fo, s: .4 }], s, U);
    // hand: a mitten with the fingers a little curled, and a thumb
    const sk = K.glove || K.skin, ht = K.glove ? 'leather' : 'skin';
    m.tube([{ c: [.005, .925, z(.212)], r: [.022, .019] }, { c: [.006, .885, z(.213)], r: [.03, .017] }, { c: [.008, .845, z(.215)], r: [.036, .017] }, { c: [.012, .80, z(.213)], r: [.034, .016], s: .93 }, { c: [.018, .762, z(.206)], r: [.026, .013], s: .88 }, { c: [.02, .745, z(.202)], r: [0, 0], s: .85 }], 6, ht, sk, { b: fo, e: .8 });
    m.tube([{ c: [.026, .872, z(.21)], r: [.012, .012] }, { c: [.048, .845, z(.206)], r: [.012, .011] }, { c: [.056, .812, z(.202)], r: [0, 0] }], 4, ht, sk, { b: fo });
  }
  // legs
  const G = K.legs, lw = G.w ?? 1, flare = G.flare ?? 1, bell = G.bell ?? 1, boot = K.shoes.boot;   // (bell: bell-bottoms)
  for (const s of [-1, 1]) {
    const U = s < 0 ? B.THL : B.THR, L = s < 0 ? B.SHL : B.SHR, z = v => s * v * mix(1, hip, .6), u = [U, U, 0], l = [L, L, 0], ft = s < 0 ? B.FTL : B.FTR, f = [ft, ft, 0];
    m.tube([{ c: [-.004, .955, z(.07)], r: [.09 * hip, .07], b: [B.PEL, U, .5], s: .7 }, { c: [-.006, .87, z(.083)], r: [.092 * mix(1, hip, .5) * mix(1, lw, .5), .082 * lw], b: [B.PEL, U, .85], s: .82 }, { c: [0, .76, z(.088)], r: [.083 * lw, .076 * lw], b: u, s: .94 }, { c: [.004, .63, z(.092)], r: [.07 * lw, .065 * lw], b: u },
      { c: [.006, .55, z(.094)], r: [.062 * lw, .057 * lw], b: [U, L, .2] }, { c: [.006, .5, z(.094)], r: [.06 * lw, .056 * lw], b: [U, L, .5] }, { c: [0, .45, z(.095)], r: [.058 * lw, .053 * lw], b: [U, L, .85] }, { c: [-.012, .35, z(.096)], r: [.06 * lw, .053 * lw], b: l, s: .97 },
      { c: [-.014, .2, z(.097)], r: [.05 * lw * flare, .046 * lw * flare], b: l, s: .93 }, { c: [-.01, boot ? .18 : .065, z(.097)], r: [.052 * lw * flare * bell, .046 * lw * flare * bell], b: l, s: .85 }], 7, G.tile, G.tint);
    // shorts: a wider tube over the top of a bare leg, down to G.short
    if (G.short) { const y = G.short, r = .074 * lw + .02; m.tube([{ c: [-.004, .96, z(.07)], r: [.1 * hip, .082], b: [B.PEL, U, .5], v: 0 }, { c: [-.004, .84, z(.085)], r: [r + .014, r + .006], b: [B.PEL, U, .85], v: .2 }, { c: [0, mix(.84, y, .5), z(.089)], r: [r + .006, r], b: u, v: .4 }, { c: [.002, y, z(.092)], r: [r + .004, r], b: u, v: .6, s: .9 }, { c: [.002, y + .01, z(.092)], r: [.04, .04], b: u, v: .6, s: .35 }], 8, G.shortTile, G.shortTint); }
    m.tube([[-.078, .045, 0, 0], [-.072, .05, .046, .03], [-.03, .055, .054, .036], [.03, .05, .049, .038], [.09, .038, .037, .043], [.145, .031, .030, .042], [.18, .026, .022, .028], [.188, .024, 0, 0]].map(([x, y, a, b]) => ({ c: [x * (K.shoes.size ?? 1), Math.max(a, y), z(.097) + s * .004 * (x > .05)], r: [a, b * (boot ? 1.12 : 1)] })), 7, K.shoes.tile, K.shoes.tint, { A: [0, 1, 0], B: [0, 0, 1], e: .75, b: f });
    if (boot === 'wellie') m.tube([{ c: [-.012, .36, z(.096)], r: [.06, .055], b: l, s: .5 }, { c: [-.012, .365, z(.096)], r: [.073, .067], b: l }, { c: [-.014, .25, z(.097)], r: [.064, .058], b: l }, { c: [-.014, .13, z(.097)], r: [.054, .049], b: [L, ft, .4] }, { c: [-.012, .05, z(.097)], r: [.058, .047], b: f }], 8, 's_wellie', K.shoes.tint);
    else if (boot) m.tube([{ c: [-.013, .21, z(.097)], r: [.054 * lw, .05 * lw], b: l }, { c: [-.013, .12, z(.097)], r: [.05, .046], b: [L, ft, .4] }, { c: [-.012, .05, z(.097)], r: [.056, .043], b: f }], 7, 'leather', K.shoes.tint);
  }
  // hair and hats
  const H = K.hair || {};   // (flattened under a hat)
  const hair = (m, col, g, l, t, b, top) => K.hat ? shell(m, col, g * .35, l, t, 0, 0) : shell(m, col, g, l, t, b, top);
  if (H.kind === 'set') hair(m, H.col, .024, HL.set, 'curls', .012, .012);
  else if (H.kind === 'bald') hair(m, H.col, .007, HL.bald);
  else if (H.kind === 'fade') { hair(m, H.col.map((a, i) => a * .6 + K.skin[i] * .12), .003, HL.short); hair(m, H.col, .009, HL.fade, 'hair', .003, .005); }
  else if (H.kind === 'short') hair(m, H.col, .012, HL.short, 'hair', .003, .008);
  else if (H.kind === 'mop') hair(m, H.col, .02, HL.fringe, 'hair', .006, .006);
  else if (H.kind === 'bun') { hair(m, H.col, .012, HL.short, 'hair', 0, .006); m.blob([-.1, HY + .19, 0], [.042, .042, .045], 'curls', H.col, hb, 4, 7); }
  else if (H.kind) {   // tail, long, bob
    hair(m, H.col, .013, H.kind === 'tail' ? HL.short : HL.long, 'hair', 0, .006);
    if (H.kind === 'tail') m.tube([[-.085, .165, .014], [-.125, .16, .03], [-.15, .11, .034], [-.152, .04, .03], [-.14, -.03, .02], [-.13, -.07, 0]].map(([x, y, r]) => ({ c: [x, HY + y, 0], r: [r * .8, r] })), 6, 'hair', H.col, { b: hb });
    else { const bot = H.kind === 'bob' ? -.02 : -.13; m.tube([[.17, .07, .066], [.1, .075, .082], [.03, .068, .086], [bot * .5, .058, .086], [bot, .04, .07], [bot - .01, 0, 0]].map(([y, a, b], k) => ({ c: [-.052 - (k > 2 ? .012 : 0), HY + y, 0], r: [a, b], s: 1 - k * .04, b: k < 3 || bot > -.05 ? hb : [B.HEAD, B.CHEST, .35] })), 10, 'hair', H.col); }
  }
  if (K.hat === 'cap') {
    m.tube([[.142, -.004, .101, .086], [.168, -.002, .112, .094], [.196, .008, .114, .098], [.22, .012, .094, .082], [.236, .008, .05, .045], [.24, .006, 0, 0]].map(([y, x, a, b], k) => ({ c: [x, HY + y + (k > 0 && k < 4 ? .004 : 0), 0], r: [a, b], v: 1 - k / 5, s: k ? 1 : .7 })), 12, 'tweed', K.hatTint, { b: hb });
    m.tube([[0, 0, 0], [.03, .012, .072], [.1, .012, .068], [.135, .009, .048], [.15, 0, 0]].map(([x, t, w]) => ({ c: [x + .022, HY + .17 - x * .17, 0], r: [t, w] })), 8, 'tweed', K.hatTint.map(a => a * .8), { A: [0, 1, 0], B: [0, 0, 1], b: hb });
  } else if (K.hat === 'beanie' || K.hat === 'bobble') {
    m.tube([[.138, -.002, .1, .087], [.142, -.002, .108, .094], [.175, -.002, .108, .094], [.18, -.002, .1, .088], [.215, -.004, .086, .076], [.244, -.006, .05, .046], [.254, -.006, 0, 0]].map(([y, x, a, b], k) => ({ c: [x, HY + y, 0], r: [a, b], v: 1 - k / 6, s: k ? 1 : .6 })), 12, 'knithat', K.hatTint, { b: hb });
    if (K.hat === 'bobble') m.blob([-.006, HY + .285, 0], [.042, .04, .042], 'curls', K.bobTint || [.9, .9, .9], hb, 4, 7);
  }
  // things carried
  const pr = [B.PROP, B.PROP, 0], [px, py, pz] = PIVOT[B.PROP];
  const strap = (l, w) => { for (const s of [-1, 1]) m.tube([{ c: [px + s * w, py - l, pz], r: [.007, .007] }, { c: [px + s * w * .8, py - l * .4, pz], r: [.007, .007] }, { c: [px, py - .005, pz], r: [.007, .007] }], 3, 'leather', K.propTint, { b: pr }); };
  if (K.prop === 'handbag') { strap(.16, .06); m.tube([[.15, 0, 0], [.152, .115, .035], [.24, .135, .05], [.32, .135, .052], [.325, 0, 0]].map(([y, a, b]) => ({ c: [px, py - y, pz], r: [a, b] })), 10, 'bag', K.propTint, { b: pr, e: .7 }); }
  else if (K.prop === 'shopping') { strap(.2, .07); m.tube([[.2, 0, 0], [.202, .13, .05], [.36, .15, .075], [.47, .135, .07], [.475, 0, 0]].map(([y, a, b]) => ({ c: [px, py - y, pz], r: [a, b] })), 8, 'bag', K.propTint, { b: pr, e: .6 }); m.blob([px + .04, py - .19, pz + .01], [.035, .05, .03], 'plain', [.1, .28, .05], pr, 4, 5).blob([px - .045, py - .18, pz], [.02, .085, .02], 'plain', [.62, .4, .16], pr, 4, 5); }
  else if (K.prop === 'stick') m.tube([[.03, py + .03, 0], [.03, py + .025, .016], [.02, py - .05, .013], [.03, .02, .009], [.03, .01, 0]].map(([x, y, r]) => ({ c: [px + x, y, pz], r: [r, r] })), 5, 'leather', [.3, .17, .08], { b: pr }).tube([[-.075, -.015, 0], [-.072, 0, .013], [-.035, .03, .015], [.01, .038, .016], [.035, .02, .015], [.038, 0, 0]].map(([x, y, r]) => ({ c: [px + x, py + y, pz], r: [r, r] })), 5, 'leather', [.3, .17, .08], { A: [0, 1, 0], B: [0, 0, 1], b: pr });
  else if (K.prop === 'phone') m.box([px + .03, py - .02, pz - .012], [.072, .14, .011], 'phone', [1, 1, 1], pr);
  else if (K.prop === 'cup') m.tube([[.081, 0], [.08, .036], [.06, .038], [-.05, .027], [-.051, 0]].map(([y, r]) => ({ c: [px + .03, py + y, pz - .01], r: [r, r] })), 8, 'cup', [1, 1, 1], { b: pr });
  if (K.rucksack) {
    m.tube([[1.43, 0, 0], [1.42, .05, .1], [1.34, .075, .135], [1.16, .085, .14], [1.05, .07, .125], [1.04, 0, 0]].map(([y, a, b]) => ({ c: [-.17 - lo, y, 0], r: [-a, b] })), 10, 'rucksack', K.rucksack, { e: .75, b: ch });   // (turned round: its front faces backwards)
    for (const s of [-1, 1]) m.tube([[-.13, 1.42, .1], [-.02, 1.475, .105], [.1, 1.4, .1], [.13, 1.28, .11], [.07, 1.14, .16]].map(([x, y, zz], k) => ({ c: [x + (x > 0 ? lo : 0), y, s * zz], r: [.01, .022], A: k > 1 ? [1, 0, 0] : [0, 1, 0], b: ch })), 4, 'leather', K.rucksack.map(a => a * .5), { B: [0, 0, 1] });
  }
  if (K.tote) {
    m.tube([[1.03, 0, 0], [1.028, .13, .035], [.9, .15, .055], [.76, .14, .055], [.755, 0, 0]].map(([y, a, b]) => ({ c: [-.01, y, -.235 * hip], r: [a, b] })), 8, 'bag', K.tote, { e: .65, b: [B.PEL, B.CHEST, .3] });
    for (const x of [-.06, .06]) m.tube([[x, 1.02, -.24], [x * .8, 1.25, -.235], [x * .3, 1.468, -.165]].map(c => ({ c, r: [.006, .009], b: ch })), 3, 'leather', K.tote.map(a => a * .6));
  }
  return m;
}

// ---------------------------------------------------------------- cows (about 1.45 m at the shoulder)
// P: {tile, tint, white, face, faceTint, neck}
export function buildCow(P) {
  const m = new Body(), W = P.white, Z = [0, 0, 1], b0 = [CB.BODY, CB.BODY, 0], hb = [CB.HEAD, CB.HEAD, 0], n = 14, q = n + 1, v = [], t = [], [X, Y, w, h] = TILE[P.tile];
  // barrel, rump to brisket; angle 0 is the backbone, the belly is the seam
  const R = [[-.88, 1.2, 0, 0], [-.875, 1.2, .1, .1], [-.83, 1.18, .23, .2], [-.72, 1.14, .29, .265], [-.55, 1.1, .315, .275], [-.3, 1.05, .345, .29], [0, 1.02, .37, .31], [.28, 1.04, .355, .29], [.5, 1.07, .335, .245], [.68, 1.09, .285, .2], [.8, 1.12, .19, .13], [.84, 1.14, 0, 0]];
  R.forEach(([x, y, a, b]) => { for (let j = 0; j <= n; j++) {
    const th = (j / n - .5) * TAU, c = Math.cos(th), s = Math.sin(th); let yy = y + sgnpow(c, .85) * a;
    if (c > .5) yy = Math.min(yy, 1.41 + (x > .3 ? .025 : 0) + (x < -.45 && x > -.8 && Math.abs(s) > .3 ? .03 : 0));   // flat back, hook bones, withers
    v.push({ p: [x, yy, sgnpow(s, .85) * b], uv: uv(X + 2 + (w - 4) * (x + .9) / 1.76, Y + 2 + (h - 4) * j / n), b: x > .7 ? [CB.BODY, CB.NECK, .4] : b0, s: c < -.6 ? .72 : 1 });
  } });
  for (let k = 0; k + 1 < R.length; k++) for (let j = 0; j < n; j++) { const a = k * q + j; if (R[k][2]) t.push([a, a + 1, a + q]); if (R[k + 1][2]) t.push([a + 1, a + q + 1, a + q]); }
  m.add(v, t, P.tint, 0, [0, 1.05, 0]);
  m.tube([[.55, 1.12, .27, .17, .2], [.75, 1.17, .245, .14, .6], [.92, 1.25, .19, .11, 1], [1.03, 1.31, .145, .1, 1]].map(([x, y, a, b, wt]) => ({ c: [x, y, 0], r: [a, b], A: [-.35, .94, 0], b: [CB.BODY, CB.NECK, wt] })), 10, 'cowP', P.neck, { B: Z });
  const D = [.8, -.6], N = [.6, .8, 0];   // the head, along the nose
  m.tube([[-.07, 0, 0, 0], [-.055, .02, .09, .075], [.03, .02, .125, .105], [.13, .01, .118, .1], [.26, -.002, .09, .07], [.36, -.008, .078, .066], [.42, -.01, .072, .072], [.465, -.012, .045, .05], [.475, -.012, 0, 0]].map(([d, o, a, b]) => ({ c: [1.05 + D[0] * d + N[0] * o, 1.4 + D[1] * d + N[1] * o, 0], r: [a, b], v: Math.max(0, d) / .48 })), 10, P.face, P.faceTint, { A: N, B: Z, b: hb, e: .85 });
  for (const s of [-1, 1]) {
    m.tube([[.07, 1.44, 0, 0], [.1, 1.45, .035, .012], [.17, 1.455, .052, .014], [.235, 1.44, .03, .01], [.26, 1.43, 0, 0]].map(([z, y, a, b]) => ({ c: [1.03, y, s * z], r: [a, b] })), 6, 'cowP', P.neck.map(a => a * .9 + .01), { A: [.25, 1, 0], B: [1, -.25, 0], b: hb });
    m.box([1.05, 1.42, s * .185], [.03, .055, .045], 'plain', [.95, .6, .03], hb);   // yellow ear tags
  }
  for (let k = 0; k < 4; k++) {
    const s = k % 2 ? 1 : -1, back = k > 1, U = CB.U0 + k, L = CB.L0 + k, x = back ? -.6 : .5, z = s * .175, u = [U, U, 0], l = [L, L, 0], j = [U, L, .5];
    m.tube((back ? [[.03, 1.12, .19, .09, [CB.BODY, U, .3]], [0, .92, .19, .1, [CB.BODY, U, .7]], [0, .74, .125, .075, u], [-.045, .56, .068, .05, u], [-.075, .47, .06, .044, j], [-.05, .38, .042, .036, l], [-.02, .2, .034, .032, l], [-.01, .12, .044, .04, l]]
      : [[.02, 1.08, .13, .08, [CB.BODY, U, .3]], [.01, .9, .115, .085, [CB.BODY, U, .7]], [0, .7, .075, .06, u], [0, .52, .052, .046, u], [.005, .43, .054, .048, j], [0, .35, .04, .036, l], [0, .2, .034, .032, l], [0, .12, .044, .04, l]]).map(([dx, y, a, b, bn]) => ({ c: [x + dx, y, z], r: [a, b], b: bn })), 8, 'cowP', back ? W : P.neck);
    m.tube([[0, .125, .046, .042], [.012, .06, .054, .048], [.02, 0, .062, .054]].map(([dx, y, a, b]) => ({ c: [x + dx + (back ? -.01 : 0), y, z], r: [a, b] })), 7, 'hoof', [1, 1, 1], { b: l });
  }
  m.blob([-.38, .74, 0], [.17, .12, .13], 'skin', [.95, .72, .68], b0, 5, 8);
  for (const [a, b] of [[-.44, .06], [-.44, -.06], [-.31, .06], [-.31, -.06]]) m.tube([{ c: [a, .67, b], r: [.018, .018] }, { c: [a, .61, b], r: [.012, .012] }], 4, 'skin', [.9, .62, .6], { b: b0 });
  m.tube([[-.84, 1.36, .035, .035], [-.915, 1.3, .026, .026], [-.935, 1.0, .018, .018], [-.935, .72, .016, .016], [-.94, .66, .04, .036], [-.945, .54, .034, .03], [-.945, .47, 0, 0]].map(([x, y, a, b], k) => ({ c: [x, y, 0], r: [a, b], b: k ? [CB.TAIL, CB.TAIL, 0] : b0 })), 5, 'cowP', W);
  return m;
}

// ---------------------------------------------------------------- a mountain ewe (about 0.75 m at the shoulder)
// bones: 0 body, 1 head and neck, 2..5 legs (front left, front right, back left, back right)
export const SPIVOT = [[0, .5, 0], [.36, .66, 0], [.24, .42, -.11], [.24, .42, .11], [-.28, .42, -.11], [-.28, .42, .11]];
export function buildSheep(hash) {
  const m = new Body(), b0 = [0, 0, 0], hb = [1, 1, 0], Z = [0, 0, 1], wool = [1, .97, .9];
  m.tube([[-.56, .56, 0, 0], [-.54, .56, .13, .12], [-.47, .55, .21, .2], [-.33, .53, .255, .245], [-.13, .52, .275, .265], [.08, .53, .27, .26], [.25, .55, .25, .235], [.38, .58, .2, .185], [.46, .62, .13, .12], [.49, .64, 0, 0]].map(([x, y, a, b]) => ({ c: [x, y, 0], r: [a, b] })), 12, 'fleece', wool,
    { A: [0, 1, 0], B: Z, b: b0, bump: (k, j) => (hash(k * 31 + 7, j * 17 + 3) - .5) * .13, sf: p => p[1] < .4 ? .58 : p[1] < .5 ? .8 : 1 });
  m.tube([[.36, .64, .15, .13, .3], [.46, .74, .115, .1, .8], [.53, .8, .09, .085, 1], [.55, .84, 0, 0, 1]].map(([x, y, a, b, wt]) => ({ c: [x, y, 0], r: [a, b], b: [0, 1, wt] })), 9, 'fleece', wool, { A: [-.6, .8, 0], B: Z, bump: (k, j) => (hash(k * 13, j * 29) - .5) * .12 });
  const D = [.72, -.69];
  m.tube([[-.05, 0, 0], [-.035, .05, .042], [.03, .068, .055], [.1, .058, .046], [.18, .042, .034], [.225, .034, .031], [.245, 0, 0]].map(([d, a, b]) => ({ c: [.52 + D[0] * d, .85 + D[1] * d, 0], r: [a, b], v: Math.max(0, d) / .25 })), 9, 'sheepface', [1, 1, 1], { A: [.69, .72, 0], B: Z, b: hb });
  for (const s of [-1, 1]) {
    m.tube([[.04, .865, 0, 0], [.075, .865, .022, .009], [.12, .85, .024, .008], [.15, .84, 0, 0]].map(([z, y, a, b]) => ({ c: [.49, y, s * z], r: [a, b] })), 5, 'hoof', [.7, .66, .62], { A: [.2, 1, 0], B: [1, -.2, 0], b: hb });
    m.tube([0, 1, 2, 3, 4, 5].map(k => { const a = 1.9 + k * .85, r = .075 - k * .006, e = .022 - k * .0032; return { c: [.455 + Math.cos(a) * r, .865 + Math.sin(a) * r, s * (.035 + k * .019)], r: k === 5 ? [0, 0] : [e, e], A: [Math.cos(a), Math.sin(a), 0] }; }), 5, 'horn', [1, 1, 1], { B: Z, b: hb });
  }
  for (let k = 0; k < 4; k++) {
    const s = k % 2 ? 1 : -1, back = k > 1, x = back ? -.3 : .24;
    m.tube([[back ? -.03 : 0, .43, 0, 0], [back ? -.03 : 0, .42, .06, .05], [back ? -.05 : 0, .25, .03, .026], [back ? -.02 : 0, .1, .021, .02], [.004, .05, .026, .024], [.012, 0, .031, .028]].map(([dx, y, a, b], i) => ({ c: [x + dx, y, s * .115], r: [a, b], s: i ? 1 : .8 })), 5, 'hoof', [1, .92, .86], { b: [2 + k, 2 + k, 0] });
  }
  m.tube([[-.53, .66, .045, .04], [-.58, .58, .04, .036], [-.585, .46, .03, .028], [-.58, .4, 0, 0]].map(([x, y, a, b]) => ({ c: [x, y, 0], r: [a, b] })), 5, 'fleece', wool, { b: b0 });
  return m;
}
