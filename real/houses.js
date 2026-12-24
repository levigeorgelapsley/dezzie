// Realistic Donegal houses on the real (OSM) footprints. Everything goes into a handful of merged meshes, one per
// material, so a whole neighbourhood is a few draw calls. Windows and doors are set back into real openings in the walls.
// Sizes: the cars are drawn at about 15.5 units a metre, so doors, windows and storeys are too (footprints are 7.5).
//
// Types, picked from what OSM says (levels, roof shape, label) and the building's own hash:
//   terrace   two-storey rendered street houses, one per ~90 units of frontage, sash windows, chimneys
//   shop      the same with a timber shopfront and a name board (labels)
//   stone     squared-stone two-storey with paler quoins (halls and the odd older house)
//   detached  two-storey, casement windows, a porch
//   cottage   single storey, whitewashed, small windows, painted plinth
//   bungalow  single storey, wide windows, hipped roof, a panel of stone by the door
//   shed      profiled metal

class Batch {
  constructor() { this.p = []; this.n = []; this.t = []; this.c = []; }
  tri(a, b, c, n, ua, ub, uc, ca, cb = ca, cc = ca) {   // wound so it faces along n
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const l = Math.hypot(nx, ny, nz); if (l < 1e-6) return;
    nx /= l; ny /= l; nz /= l;
    if (nx * n[0] + ny * n[1] + nz * n[2] < 0) { [b, c] = [c, b]; [ub, uc] = [uc, ub]; [cb, cc] = [cc, cb]; nx = -nx; ny = -ny; nz = -nz; }
    this.p.push(...a, ...b, ...c); this.t.push(...ua, ...ub, ...uc); this.c.push(...ca, ...cb, ...cc);
    for (let k = 0; k < 3; k++) this.n.push(nx, ny, nz);
  }
  quad(a, b, c, d, n, uv, ca, cb = ca, cc = ca, cd = ca) { this.tri(a, b, c, n, uv[0], uv[1], uv[2], ca, cb, cc); this.tri(a, c, d, n, uv[0], uv[2], uv[3], ca, cc, cd); }
  geo(THREE) {
    const g = new THREE.BufferGeometry(), f = (a, n) => new THREE.Float32BufferAttribute(a, n);
    g.setAttribute('position', f(this.p, 3)); g.setAttribute('normal', f(this.n, 3)); g.setAttribute('uv', f(this.t, 2)); g.setAttribute('color', f(this.c, 3)); return g;
  }
}

// windows and doors: a 4 x 2 sheet drawn in code (frames, glazing bars, curtains, the dark of the room behind)
function openingsSheet(THREE) {
  const c = document.createElement('canvas'), N = 256; c.width = N * 4; c.height = N * 2; const x = c.getContext('2d');
  const room = (X, Y) => { const g = x.createLinearGradient(0, Y, 0, Y + N); g.addColorStop(0, '#10151a'); g.addColorStop(0.55, '#252a2d'); g.addColorStop(1, '#15181a'); x.fillStyle = g; x.fillRect(X, Y, N, N); };
  const bar = (X, Y, w, h, col = '#eceae4') => { x.fillStyle = col; x.fillRect(X, Y, w, h); x.fillStyle = 'rgba(0,0,0,.28)'; x.fillRect(X, Y + h - 2, w, 2); x.fillRect(X + w - 2, Y, 2, h); };
  const frame = (X, Y, t, col) => { bar(X, Y, N, t, col); bar(X, Y + N - t, N, t, col); bar(X, Y, t, N, col); bar(X + N - t, Y, t, N, col); };
  const curtains = (X, Y, col, w) => { for (const s of [0, 1]) for (let k = 0; k < w; k += 9) { x.fillStyle = k % 18 ? col : '#8d877a'; x.fillRect(s ? X + N - k - 9 : X + k, Y, 9, N); } };
  const nets = (X, Y, h) => { x.fillStyle = 'rgba(214,212,204,.62)'; x.fillRect(X, Y + N - h, N, h); x.fillStyle = 'rgba(120,120,115,.25)'; for (let k = 0; k < N; k += 14) x.fillRect(X + k, Y + N - h, 5, h); };
  room(0, 0); curtains(0, 0, '#a79f8d', 62); frame(0, 0, 18); bar(0, 118, N, 20); bar(123, 0, 10, N);                              // 0 sash, two over two
  room(N, 0); x.fillStyle = '#c9c2ae'; x.fillRect(N, 0, N, 104); nets(N, 0, 118); frame(N, 0, 18); bar(N, 118, N, 20);              // 1 sash, blind half down
  room(2 * N, 0); curtains(2 * N, 0, '#8e8577', 44); frame(2 * N, 0, 16); bar(2 * N, 74, N, 14); bar(2 * N + 121, 0, 14, N);        // 2 casement
  room(3 * N, 0); nets(3 * N, 0, 150); curtains(3 * N, 0, '#6f5a50', 34); frame(3 * N, 0, 12); bar(3 * N + 66, 0, 9, N); bar(3 * N + 181, 0, 9, N); // 3 picture window
  room(0, N);                                                                                                                       // 4 shop window
  const cs = ['#a33c2e', '#d8b24a', '#3f6d8c', '#cfcabb', '#4d7a4a']; x.globalAlpha = 0.55;
  for (let k = 0; k < 26; k++) { x.fillStyle = cs[k % 5]; x.fillRect(8 + (k * 37) % 236, N + 150 + (k * 23) % 60, 16, 26); }
  x.globalAlpha = 1; x.fillStyle = 'rgba(255,232,180,.16)'; x.fillRect(0, N, N, 90); frame(0, N, 9, '#d8d5cc'); bar(125, N, 7, N, '#d8d5cc');
  x.fillStyle = '#efefef'; x.fillRect(N, N, N, N); x.fillStyle = '#23292d'; x.fillRect(N + 24, N + 10, N - 48, 34);                 // 5 panelled door with a fanlight (pale: the vertex colour paints it)
  for (const [a, b, w, h] of [[34, 62, 80, 78], [142, 62, 80, 78], [34, 158, 80, 80], [142, 158, 80, 80]]) { x.fillStyle = '#a9a9a9'; x.fillRect(N + a, N + b, w, h); x.fillStyle = '#dcdcdc'; x.fillRect(N + a + 7, N + b + 7, w - 10, h - 10); }
  x.fillStyle = '#b8963e'; x.fillRect(N + 210, N + 146, 16, 9); x.fillRect(N + 104, N + 146, 48, 7);
  room(2 * N, N); frame(2 * N, N, 20); bar(2 * N, N + 118, N, 18);                                                                  // 6 plain dark sash
  x.fillStyle = '#e4e4e4'; x.fillRect(3 * N, N, N, N); x.fillStyle = '#30383c'; x.fillRect(3 * N + 52, N + 26, 152, 118); x.fillStyle = '#b5b5b5'; x.fillRect(3 * N + 52, N + 166, 152, 64); // 7 half-glazed door
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
function profiledSheet(THREE) {   // box-profile cladding
  const c = document.createElement('canvas'); c.width = 128; c.height = 64; const x = c.getContext('2d');
  for (let k = 0; k < 128; k++) { const s = k % 32, v = s < 3 ? 150 : s < 6 ? 252 : s < 14 ? 226 : s < 17 ? 176 : 206; x.fillStyle = `rgb(${v},${v},${v})`; x.fillRect(k, 0, 1, 64); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}

let MATS = null;   // the materials, shared by every neighbourhood
export function buildHouses({ THREE, list, groundH, hash, tex, scene }) {
  const col = h => { const c = new THREE.Color(h); return [c.r, c.g, c.b]; }, mul = (c, k) => [c[0] * k, c[1] * k, c[2] * k];
  const B = { render: new Batch(), stone: new Batch(), slate: new Batch(), trim: new Batch(), open: new Batch(), metal: new Batch() };
  const signs = [], contact = { p: [], a: [] };
  // wall colours: mostly whites and creams, the odd stronger one
  const WALL = ['#f1efe8', '#ece7d8', '#f3efe2', '#e6dfc9', '#dcd8cc', '#e9d9ae', '#cfd8d6', '#e2c9b4', '#f1efe8', '#c9d3c0', '#ded0a2', '#b9c6cf'].map(col);
  const DOOR = ['#6e1f1c', '#1f3d5e', '#234a35', '#2b2b2d', '#5c3a22', '#7c2f3f', '#d9d6cc'].map(col), PLINTH = ['#4a4c4f', '#6b6a66', '#33363a', '#7a7468'].map(col);
  const SLATE = ['#8f959c', '#7f858c', '#9a9c9e', '#868078'].map(col), WHITE = col('#e9e7e0'), DARK = col('#26282a'), POT = col('#b06a45'), CONC = col('#a9a69d');
  const UP = [0, 1, 0], DN = [0, -1, 0], Z = [0, 0], uv0 = [Z, Z, Z, Z];

  for (const { b, ox, oz, tx, tz, nx, nz, L, D, base, lo, street } of list) {
    const h = k => hash((b.x | 0) + k * 17, (b.y | 0) - k * 5), pick = (a, k) => a[Math.floor(h(k) * a.length) % a.length];
    // the building's own frame: u along the front, y up from the floor, o out from the front wall (inside is negative)
    const P = (u, y, o) => [ox + tx * u + nx * o, base + y, oz + tz * u + nz * o], Nn = (u, y, o) => [tx * u + nx * o, y, tz * u + nz * o];
    const F = Nn(0, 0, 1), K = Nn(0, 0, -1), Lft = Nn(-1, 0, 0), Rgt = Nn(1, 0, 0);
    // a box; s: size of one texture repeat (0 = untextured)
    const box = (bt, u0, u1, y0, y1, o0, o1, c, s = 0) => {
      const w = u1 - u0, d = o1 - o0, hh = y1 - y0;
      const q = (a, e, f, g, n, ww, h2) => { const p = (a[0] + a[2]) / (s || 1), r = a[1] / (s || 1); bt.quad(P(...a), P(...e), P(...f), P(...g), n, s ? [[p, r], [p + ww / s, r], [p + ww / s, r + h2 / s], [p, r + h2 / s]] : uv0, c); };
      q([u0, y0, o1], [u1, y0, o1], [u1, y1, o1], [u0, y1, o1], F, w, hh); q([u0, y0, o0], [u1, y0, o0], [u1, y1, o0], [u0, y1, o0], K, w, hh);
      q([u0, y0, o0], [u0, y0, o1], [u0, y1, o1], [u0, y1, o0], Lft, d, hh); q([u1, y0, o0], [u1, y0, o1], [u1, y1, o1], [u1, y1, o0], Rgt, d, hh);
      q([u0, y1, o0], [u1, y1, o0], [u1, y1, o1], [u0, y1, o1], UP, w, d); if (y0 > 6) q([u0, y0, o0], [u1, y0, o0], [u1, y0, o1], [u0, y0, o1], DN, w, d);
    };
    // a wall from s0 to s1 with openings cut in it. at(s, y, depth) places a point, side: direction of growing s.
    // Vertex colours shade it darker at the foot and under the eaves.
    const wall = (bt, at, n, side, s0, s1, y0, y1, holes, c, plinth, scale) => {
      const S = new Set([s0, s1]), Y = new Set([y0, y1]);
      for (const y of [3, 9, 24, y1 - 9]) if (y > y0 && y < y1) Y.add(y);
      for (const q of holes) { S.add(q.s0); S.add(q.s1); Y.add(q.y0); Y.add(q.y1); }
      const ss = [...S].sort((a, e) => a - e), yy = [...Y].sort((a, e) => a - e);
      const sh = y => y < 3 ? 0.62 : y < 9 ? 0.8 : y < 24 ? 0.93 : y > y1 - 1 ? 0.66 : 1;
      for (let j = 0; j + 1 < yy.length; j++) {
        const a = yy[j], e = yy[j + 1], bc = plinth && e <= 9.01 ? plinth : c, c0 = mul(bc, sh(a)), c1 = mul(bc, sh(e)); let run = null;
        const put = (r0, r1) => bt.quad(at(r0, a, 0), at(r1, a, 0), at(r1, e, 0), at(r0, e, 0), n, [[r0 / scale, a / scale], [r1 / scale, a / scale], [r1 / scale, e / scale], [r0 / scale, e / scale]], c0, c0, c1, c1);
        for (let i = 0; i + 1 < ss.length; i++) {
          const m = (ss[i] + ss[i + 1]) / 2, my = (a + e) / 2, open = holes.some(q => m > q.s0 && m < q.s1 && my > q.y0 && my < q.y1);
          if (open) { if (run !== null) { put(run, ss[i]); run = null; } } else if (run === null) run = ss[i];
        }
        if (run !== null) put(run, s1);
      }
      for (const q of holes) {   // the reveal round each opening, and what fills it
        const d = q.d ?? 2.2, r = mul(c, 0.72), cx = q.cell % 4 / 4, cy = q.cell < 4 ? 0.5 : 0, uvR = [[0, 0], [0.05, 0], [0.05, 0.05], [0, 0.05]];
        bt.quad(at(q.s0, q.y0, 0), at(q.s0, q.y1, 0), at(q.s0, q.y1, d), at(q.s0, q.y0, d), side, uvR, r); bt.quad(at(q.s1, q.y0, 0), at(q.s1, q.y1, 0), at(q.s1, q.y1, d), at(q.s1, q.y0, d), side.map(v => -v), uvR, r);
        bt.quad(at(q.s0, q.y1, 0), at(q.s1, q.y1, 0), at(q.s1, q.y1, d), at(q.s0, q.y1, d), DN, uvR, mul(c, 0.5)); bt.quad(at(q.s0, q.y0, 0), at(q.s1, q.y0, 0), at(q.s1, q.y0, d), at(q.s0, q.y0, d), UP, uvR, r);
        const u0 = cx + (q.flip ? 0.248 : 0.002), u1 = cx + (q.flip ? 0.002 : 0.248);
        B.open.quad(at(q.s0, q.y0, d), at(q.s1, q.y0, d), at(q.s1, q.y1, d), at(q.s0, q.y1, d), n, [[u0, cy + 0.003], [u1, cy + 0.003], [u1, cy + 0.497], [u0, cy + 0.497]], q.c || [1, 1, 1]);
      }
    };
    const front = (bt, ...a) => wall(bt, (u, y, d) => P(u, y, -d), F, Rgt, ...a);
    const backW = (bt, o, ...a) => wall(bt, (u, y, d) => P(u, y, o + d), K, Rgt, ...a);
    const sideW = (bt, u, sg, ...a) => wall(bt, (o, y, d) => P(u - sg * d, y, o), sg > 0 ? Rgt : Lft, F, ...a);
    const sill = (u0, u1, y) => box(B.trim, u0 - 1.2, u1 + 1.2, y - 1.6, y, -1, 1.4, CONC);
    // a pitched roof with its ridge along the front; hip = how far the ridge stops short of each end
    const roof = (u0, u1, o0, o1, hw, rise, c, hip, ends) => {
      const e = 3.2, v = 1.8, mid = (o0 + o1) / 2, run = (o1 - o0) / 2, k = rise / run, y0 = hw - e * k, s = 46, sl = Math.hypot(run + e, rise + e * k) / s, lowC = mul(c, 0.86);
      const a = u0 - (hip ? e : ends[0] ? v : 0), z = u1 + (hip ? e : ends[1] ? v : 0), r0 = hip ? u0 + hip : a, r1 = hip ? u1 - hip : z;
      for (const sg of [1, -1]) {
        const oe = sg > 0 ? o1 + e : o0 - e, ow = sg > 0 ? o1 : o0;
        B.slate.quad(P(a, y0, oe), P(z, y0, oe), P(r1, hw + rise, mid), P(r0, hw + rise, mid), Nn(0, run, sg * rise), [[a / s, 0], [z / s, 0], [r1 / s, sl], [r0 / s, sl]], lowC, lowC, c, c);
        box(B.trim, a, z, y0 - 2.4, y0 + 0.3, oe - 0.9, oe + 0.9, DARK);                                                       // gutter
        B.trim.quad(P(a, y0 - 0.4, oe), P(z, y0 - 0.4, oe), P(z, hw - 0.6, ow), P(a, hw - 0.6, ow), DN, uv0, mul(WHITE, 0.55)); // soffit
      }
      if (hip) for (const [ue, ur, sg] of [[a, r0, -1], [z, r1, 1]]) {
        B.slate.tri(P(ue, y0, o0 - e), P(ue, y0, o1 + e), P(ur, hw + rise, mid), Nn(sg * rise, hip, 0), [0, 0], [(o1 - o0) / s, 0], [run / s, sl], lowC, lowC, c);
        box(B.trim, ue - 0.9, ue + 0.9, y0 - 2.4, y0 + 0.3, o0 - e, o1 + e, DARK);
      }
      box(B.trim, r0, r1, hw + rise - 0.8, hw + rise + 1.3, mid - 1.6, mid + 1.6, mul(c, 0.55));                                 // ridge tiles
      return mid;
    };
    const gable = (bt, u, sg, o0, o1, hw, rise, c, s) => bt.tri(P(u, hw, o0), P(u, hw, o1), P(u, hw + rise, (o0 + o1) / 2), sg > 0 ? Rgt : Lft, [o0 / s, hw / s], [o1 / s, hw / s], [(o0 + o1) / 2 / s, (hw + rise) / s], mul(c, 0.86), mul(c, 0.86), mul(c, 0.8));
    const chimney = (u, mid, top, c, pots) => {
      box(B.render, u - 6, u + 6, top - 16, top + 13, mid - 5, mid + 5, mul(c, 0.9), 28); box(B.trim, u - 7, u + 7, top + 13, top + 15, mid - 6, mid + 6, CONC);
      for (let k = 0; k < pots; k++) { const x = u + (k - (pots - 1) / 2) * 4; box(B.trim, x - 1.4, x + 1.4, top + 15, top + 20, mid - 1.4, mid + 1.4, POT); }
    };

    // contact shade on the ground round the foot of the walls
    {
      const w = 13, c4 = [[0, 0], [L, 0], [L, -D], [0, -D]], o4 = [[-w, w], [L + w, w], [L + w, -D - w], [-w, -D - w]], n = 6;
      const g = ([u, o]) => { const q = P(u, 0, o); q[1] = groundH(q[0], q[2]) + 1; return q; }, mix = (p, q, t) => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t];
      for (let k = 0; k < 4; k++) for (let i = 0; i < n; i++) {
        const j = (k + 1) % 4, a = g(mix(c4[k], c4[j], i / n)), e = g(mix(c4[k], c4[j], (i + 1) / n)), f = g(mix(o4[k], o4[j], (i + 1) / n)), q = g(mix(o4[k], o4[j], i / n));
        contact.p.push(...a, ...e, ...f, ...a, ...f, ...q); contact.a.push(0.5, 0.5, 0, 0.5, 0, 0);
      }
    }

    if (b.shed) {   // profiled metal on a block base, a big sliding door
      const c = pick(['#6f8272', '#8b9499', '#7b5a4c', '#5f6f7c'].map(col), 1), hw = 48, rise = Math.min(26, D * 0.13), rc = mul(c, 0.85), sl = Math.hypot(D / 2, rise) / 30, dw = Math.min(60, L * 0.4);
      box(B.render, 0, L, lo, 12, -D, 0, col('#a5a39b'), 28); box(B.metal, 0.5, L - 0.5, 12, hw, -D + 0.5, -0.5, c, 30);
      for (const [u, sg] of [[0.5, -1], [L - 0.5, 1]]) B.metal.tri(P(u, hw, -D), P(u, hw, 0), P(u, hw + rise, -D / 2), sg > 0 ? Rgt : Lft, [0, 0], [D / 30, 0], [D / 60, 1], c);
      for (const sg of [1, -1]) { const oe = sg > 0 ? 2 : -D - 2; B.metal.quad(P(-2, hw - 0.5, oe), P(L + 2, hw - 0.5, oe), P(L + 2, hw + rise, -D / 2), P(-2, hw + rise, -D / 2), Nn(0, 1, sg * 0.2), [[0, 0], [L / 30, 0], [L / 30, sl], [0, sl]], rc); }
      box(B.metal, L / 2 - dw / 2, L / 2 + dw / 2, 0, 38, 0, 1.6, mul(c, 0.62), 30); box(B.trim, L / 2 - dw / 2 - 3, Math.min(L, L / 2 + dw + 6), 38, 40.5, 0, 2.4, DARK);
      continue;
    }

    const two = b.levels > 1, lv1 = Math.min(3, b.levels), hw = two ? 10 + lv1 * 34 : 43, bung = !two && b.roofShape === 1;
    const depth = D > 104 ? 80 : D, o0 = -depth, rise = Math.min(two ? 34 : 30, depth * 0.37);
    const stone = b.label === 'HALL' || (two && !b.label && h(2) < 0.13), shop = !!b.label && b.label !== 'HALL' && b.label !== 'SCHOOL';
    const terr = two && street, n = terr && !stone ? Math.max(1, Math.round(L / 92)) : 1, hip = bung && L > depth * 1.05 ? depth * 0.5 : 0;
    const sl = pick(SLATE, 3), wt = stone ? B.stone : B.render, ws = stone ? 34 : 28;
    for (let k = 0; k < n; k++) {
      const u0 = L * k / n, u1 = L * (k + 1) / n, w = u1 - u0, mid = (u0 + u1) / 2, hk = j => h(j + k * 11 + 20), of = (a, j) => a[Math.floor(hk(j) * a.length) % a.length];
      const wc = stone ? col('#c8c4ba') : b.paint ? col(b.paint) : !two && !bung ? col('#f0eee6') : of(WALL, 1), pl = stone ? null : of(PLINTH, 2), dc = of(DOOR, 3), shopU = shop && k === 0, sash = terr || stone;
      const holes = [], ww = two ? (sash ? 14 : 21) : bung ? 31 : 13, wh = two ? (sash ? 23 : 18) : bung ? 19 : 15, dw = 13.5;
      const cell = j => sash ? of([0, 1, 6, 0], j) : ww > 25 ? 3 : 2, doorAt = shopU || w > 74 ? mid : u0 + w * 0.27;
      // a row of windows, evenly spaced, leaving room for the door on the ground floor
      const row = (y, ground) => {
        const cnt = Math.max(1, Math.floor((w - 10) / (ww + (sash ? 15 : 13))));
        for (let j = 0; j < cnt; j++) {
          const c = u0 + w * (j + 0.5) / cnt; if (ground && Math.abs(c - doorAt) < ww / 2 + dw / 2 + 3) continue;
          holes.push({ s0: c - ww / 2, s1: c + ww / 2, y0: y, y1: y + wh, cell: cell(j + (ground ? 4 : 9)), flip: hk(j) > 0.5 }); sill(c - ww / 2, c + ww / 2, y);
        }
      };
      if (shopU) {   // shopfront: two display windows, pilasters, fascia with the name
        const a = u0 + 7, z = u1 - 7, pc = col(b.wall);
        holes.push({ s0: a + 4, s1: doorAt - 10, y0: 8, y1: 29, cell: 4, d: 1.4 }, { s0: doorAt + 10, s1: z - 4, y0: 8, y1: 29, cell: 4, d: 1.4, flip: true }, { s0: doorAt - 7, s1: doorAt + 7, y0: 0.5, y1: 30, cell: 7, d: 4, c: pc });
        for (const u of [a, doorAt - 10, doorAt + 7.5, z - 3]) box(B.trim, u, u + 3, 0, 31, 0, 1.6, mul(pc, 1.12));
        box(B.trim, a + 3, doorAt - 10, 0, 7.6, 0, 0.9, pc); box(B.trim, doorAt + 10, z - 3, 0, 7.6, 0, 0.9, pc);
        box(B.trim, a - 1, z + 1, 31, 41, 0, 2.2, pc); box(B.trim, a - 2, z + 2, 41, 42.6, 0, 3.8, mul(pc, 0.8));
        signs.push({ label: b.label, p: P((a + z) / 2, 36, 2.5), w: Math.min(z - a - 4, 76), h: 8.6, n: F, bg: b.wall });
      } else {
        const d0 = doorAt - dw / 2, d1 = doorAt + dw / 2;
        holes.push({ s0: d0, s1: d1, y0: 0.6, y1: 32, cell: hk(5) < 0.7 ? 5 : 7, c: dc, d: 3 }); box(B.trim, d0 - 3, d1 + 3, lo, 0.7, 0, 6, CONC);
        if (stone || (sash && hk(6) < 0.45)) { const f = stone ? col('#d8d3c4') : wc.map((v, i) => Math.min(1, v * 0.5 + dc[i] * 0.55)); box(B.trim, d0 - 3, d0, 0, 34, 0, 0.8, f); box(B.trim, d1, d1 + 3, 0, 34, 0, 0.8, f); box(B.trim, d0 - 3, d1 + 3, 32, 35, 0, 1, f); }
        row(two ? 9.5 : 10.5, true);
      }
      for (let lv = 1; lv < lv1; lv++) row(10 + lv * 34, false);
      front(wt, u0, u1, lo, hw, holes, wc, shopU ? null : pl, ws);
      const bh = []; if (D === depth) for (const f of [0.28, 0.72]) for (let lv = 0; lv < lv1; lv++) bh.push({ s0: u0 + w * f - 8, s1: u0 + w * f + 8, y0: 12 + lv * 34, y1: 29 + lv * 34, cell: 2 });
      backW(wt, o0, u0, u1, lo, hw, bh, wc, pl, ws);
      const gw = depth > 50 && hk(8) < 0.5 ? [{ s0: o0 / 2 - 7, s1: o0 / 2 + 7, y0: two ? 46 : 12, y1: two ? 62 : 27, cell: 2 }] : [];
      if (k === 0) { sideW(wt, u0, -1, o0, 0, lo, hw, gw, wc, pl, ws); if (!hip) gable(wt, u0, -1, o0, 0, hw, rise, wc, ws); }
      if (k === n - 1) { sideW(wt, u1, 1, o0, 0, lo, hw, gw, wc, pl, ws); if (!hip) gable(wt, u1, 1, o0, 0, hw, rise, wc, ws); }
      const rc = hip ? col('#8a7a70') : mul(sl, 0.92 + hk(9) * 0.16), rm = roof(u0, u1, o0, 0, hw, rise, rc, hip, [k === 0, k === n - 1]);
      chimney(hip ? mid + w * 0.12 : u0 + (k ? 0 : 7), rm, hw + rise, wc, two ? 3 : 2); if (k === n - 1 && !hip && w > 62) chimney(u1 - 7, rm, hw + rise, wc, 2);
      if (n > 1 || h(9) < 0.6) box(B.trim, u1 - 3.1, u1 - 1.9, lo + 3, hw - 3, 0.1, 1.4, DARK);   // downpipe
      if (stone) for (const u of [u0, u1]) for (let y = 0, j = 0; y < hw - 6; y += 7.5, j++) { const q = j % 2 ? 9 : 5.5; box(B.trim, u === u0 ? u0 - 0.4 : u1 - q, u === u0 ? u0 + q : u1 + 0.4, y, y + 6.6, -4, 0.5, col('#cfc9ba')); }
      if (bung && w > 80) { const s0 = doorAt + dw / 2 + 2, hz = holes.filter(q => q.s0 > s0).sort((a, e) => a.s0 - e.s0)[0], s1 = Math.min(hz ? hz.s0 - 1.5 : u1 - 2, s0 + 20); if (s1 - s0 > 5) box(B.stone, s0, s1, 0, hw - 3, -0.5, 1, col('#cbbfae'), 30); }
      if (two && !terr && !stone && w > 70) {   // a small porch with its own roof
        const a = doorAt - 13, z = doorAt + 13; for (const u of [a, z - 2]) box(B.trim, u, u + 2, lo, 33, 10, 12, WHITE);
        B.slate.quad(P(a - 2, 33, 14), P(z + 2, 33, 14), P(z + 2, 42, 0), P(a - 2, 42, 0), Nn(0, 1, 0.6), [[0, 0], [0.7, 0], [0.7, 0.4], [0, 0.4]], rc); box(B.trim, a - 2, z + 2, 31, 33.2, 11, 13.6, WHITE);
      }
    }
    if (D !== depth) {   // the rear return: a lower wing running back, ridge the other way
      const wc = pick(WALL, 21), w = Math.min(74, L * 0.62), a = h(5) < 0.5 ? 0 : L - w, z = a + w, hr = two ? hw - 16 : hw - 5, rr = Math.min(rise - 5, w * 0.34), m = (a + z) / 2, st = o0 + 1;
      sideW(B.render, a, -1, -D, st, lo, hr, [], wc, null, 28); sideW(B.render, z, 1, -D, st, lo, hr, [], wc, null, 28);
      backW(B.render, -D, a, z, lo, hr, [{ s0: m - 9, s1: m + 9, y0: 12, y1: 29, cell: 2 }], wc, null, 28);
      B.render.tri(P(a, hr, -D), P(z, hr, -D), P(m, hr + rr, -D), K, [a / 28, hr / 28], [z / 28, hr / 28], [m / 28, (hr + rr) / 28], mul(wc, 0.85));
      const c = mul(sl, 0.95), len = (D - depth / 2) / 46, s2 = Math.hypot(w / 2 + 2, rr) / 46;
      for (const sg of [-1, 1]) { const e = sg < 0 ? a - 2 : z + 2; B.slate.quad(P(e, hr - 1.4, -D - 2), P(e, hr - 1.4, o0 / 2), P(m, hr + rr, o0 / 2), P(m, hr + rr, -D - 2), Nn(sg * rr, w / 2, 0), [[0, 0], [len, 0], [len, s2], [0, s2]], c); }
    }
  }

  const lam = o => new THREE.MeshLambertMaterial(Object.assign({ vertexColors: true }, o));
  const mats = MATS = MATS || { render: lam({ map: tex.render, color: new THREE.Color(1.35, 1.35, 1.35) }), stone: lam({ map: tex.stone }), slate: lam({ map: tex.slate }), trim: lam(), metal: lam({ map: profiledSheet(THREE) }),
    open: new THREE.MeshStandardMaterial({ vertexColors: true, map: openingsSheet(THREE), roughness: 0.14, metalness: 0, envMapIntensity: 1.5 }) };
  const out = [];   // (this neighbourhood's meshes)
  for (const k in B) if (B[k].p.length) {
    const m = new THREE.Mesh(B[k].geo(THREE), mats[k]); m.name = 'real-' + k; m.castShadow = true; m.receiveShadow = true; scene.add(m); out.push(m);
  }
  {
    const g = new THREE.BufferGeometry(), c = []; for (const a of contact.a) c.push(0.03, 0.035, 0.04, a);
    g.setAttribute('position', new THREE.Float32BufferAttribute(contact.p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 4));
    const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -6 }));
    m.renderOrder = -8; scene.add(m); out.push(m);
  }
  for (const s of signs) {   // name boards
    const c = document.createElement('canvas'); c.width = 1024; c.height = 116; const x = c.getContext('2d'); x.fillStyle = s.bg; x.fillRect(0, 0, 1024, 116);
    x.font = '600 78px Georgia, serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = 'rgba(0,0,0,.45)'; x.fillText(s.label, 515, 65, 980); x.fillStyle = '#efe6c8'; x.fillText(s.label, 512, 61, 980);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(s.w, s.h), lam({ map: t, vertexColors: false })); m.position.set(...s.p); m.rotation.y = Math.atan2(s.n[0], s.n[2]); m.receiveShadow = true; scene.add(m); out.push(m);
  }
  return out;
}
