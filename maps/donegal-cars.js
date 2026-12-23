// Cars for the Donegal map: Bridie's lilac Nissan Micra K12. Preview: tools/cars-preview.html?mod=../maps/donegal-cars.js&sheet=1
// Car frame: +x forward, +y up, +z right (right-hand drive, driver at +z), wheel bottoms at y = 0.
// The body is two smooth skins: a lower tub (plan outline swept up the side, arches cut out, bonnet closed over the
// front) and a greenhouse (the roofline profile extruded across the car, crowned, with rounded edges and glass cells
// cut in the same skin). Trim is draped on the same surface functions, so it always follows the panels.
// Everything static merges into one mesh per material; soft and gloss parts carry vertex colours.

export const CAR_SPECS = { micra: { len: 60, wid: 32 } };

export function makeCars(H) {
  const { THREE, stdM, plateTexture, skinC, clamp, mergeGeometries } = H;
  const PI = Math.PI, V3 = THREE.Vector3;

  // ---------------------------------------------------------------- helpers
  // smooth curve through [x, y] keys (Hermite, limited so it never overshoots a key)
  function key(pts) {
    pts = pts.slice().sort((a, b) => a[0] - b[0]);
    const n = pts.length, d = [], m = [];
    for (let i = 0; i < n - 1; i++) d.push((pts[i + 1][1] - pts[i][1]) / (pts[i + 1][0] - pts[i][0]));
    for (let i = 0; i < n; i++) m.push(i === 0 ? d[0] : i === n - 1 ? d[n - 2] : d[i - 1] * d[i] <= 0 ? 0 : 2 * d[i - 1] * d[i] / (d[i - 1] + d[i]));
    return x => {
      if (x <= pts[0][0]) return pts[0][1]; if (x >= pts[n - 1][0]) return pts[n - 1][1];
      let i = 0; while (x > pts[i + 1][0]) i++;
      const h = pts[i + 1][0] - pts[i][0], t = (x - pts[i][0]) / h, t2 = t * t, t3 = t2 * t;
      return (2 * t3 - 3 * t2 + 1) * pts[i][1] + (t3 - 2 * t2 + t) * h * m[i] + (3 * t2 - 2 * t3) * pts[i + 1][1] + (t3 - t2) * h * m[i + 1];
    };
  }
  const smooth = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
  const COLOURED = { soft: 1, gloss: 1, tyre: 1, trim: 1 };

  class Kit {
    constructor() { this.b = {}; }
    put(geo, mat, colour, mirror) {
      const g = geo.index ? geo.toNonIndexed() : geo.clone();
      for (const n of Object.keys(g.attributes)) if (n !== 'position' && n !== 'normal') g.deleteAttribute(n);
      g.clearGroups();
      if (COLOURED[mat]) {
        const c = new THREE.Color(colour), a = new Float32Array(g.attributes.position.count * 3);
        for (let i = 0; i < a.length; i += 3) { a[i] = c.r; a[i + 1] = c.g; a[i + 2] = c.b; }
        g.setAttribute('color', new THREE.BufferAttribute(a, 3));
      }
      (this.b[mat] ||= []).push(g);
      if (mirror) { const m = g.clone(); m.scale(1, 1, -1); flip(m); this.b[mat].push(m); }
    }
    tris(p, n, mat, colour, mirror) {
      if (!p.length) return;
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3));
      this.put(g, mat, colour, mirror);
    }
    // like put, but drops triangles that nobody can see: buried in the body, or failing keep(centroid)
    out(geo, mat, colour, mirror, keep = null) {
      const g = geo.index ? geo.toNonIndexed() : geo, P = g.attributes.position.array, Nn = g.attributes.normal.array, p = [], n = [];
      for (let t = 0; t < P.length; t += 9) {
        const cx = (P[t] + P[t + 3] + P[t + 6]) / 3, cy = (P[t + 1] + P[t + 4] + P[t + 7]) / 3, cz = (P[t + 2] + P[t + 5] + P[t + 8]) / 3;
        if (keep ? !keep(cx, cy, cz) : [0, 3, 6].every(k => buried(P[t + k], P[t + k + 1], P[t + k + 2]))) continue;
        for (let k = 0; k < 9; k++) { p.push(P[t + k]); n.push(Nn[t + k]); }
      }
      this.tris(p, n, mat, colour, mirror);
    }
    done() { const o = {}; for (const k in this.b) { o[k] = mergeGeometries(this.b[k]); } return o; }
  }
  function flip(g) { // reverse the triangle winding after a mirror
    for (const n in g.attributes) {
      const a = g.attributes[n].array;
      for (let t = 0; t < a.length; t += 9) for (let j = 0; j < 3; j++) { const s = a[t + 3 + j]; a[t + 3 + j] = a[t + 6 + j]; a[t + 6 + j] = s; }
    }
  }
  const place = (g, x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) =>
    g.applyMatrix4(new THREE.Matrix4().compose(new V3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), new V3(sx, sy, sz)));
  const box = (sx, sy, sz) => new THREE.BoxGeometry(sx, sy, sz);
  const ball = (ws = 12, hs = 8, ...r) => new THREE.SphereGeometry(1, ws, hs, ...r);

  // grid of points -> smooth-shaded triangles. pos[i][j]; tag(i, j) gives [material, colour] or null; line(i, j) true adds a dark inner lining
  function skin(K, pos, tag, { mirror = true, lining = null, out = null, normal = null } = {}) {
    const ni = pos.length, nj = pos[0].length, N = pos.map(c => c.map(() => new V3()));
    const e1 = new V3(), e2 = new V3(), f = new V3();
    const tri = (a, b, c, na, nb, nc) => { f.crossVectors(e1.subVectors(b, a), e2.subVectors(c, a)); na.add(f); nb.add(f); nc.add(f); };
    let sum = 0;
    for (let i = 0; i < ni - 1; i++) for (let j = 0; j < nj - 1; j++) {
      const a = pos[i][j], b = pos[i + 1][j], c = pos[i + 1][j + 1], d = pos[i][j + 1];
      tri(a, b, c, N[i][j], N[i + 1][j], N[i + 1][j + 1]); tri(a, c, d, N[i][j], N[i + 1][j + 1], N[i][j + 1]);
      const dir = out ? out(a) : new V3(a.x * 0.3, a.y - 14, a.z);
      sum += Math.sign(f.dot(dir)) * f.length();
    }
    const s = sum < 0 ? -1 : 1;
    // share normals between coincident points (fans, collapsed rows)
    const map = new Map(), id = v => `${Math.round(v.x * 200)},${Math.round(v.y * 200)},${Math.round(v.z * 200)}`;
    for (let i = 0; i < ni; i++) for (let j = 0; j < nj; j++) { const k = id(pos[i][j]); if (map.has(k)) map.get(k).add(N[i][j]); else map.set(k, N[i][j].clone()); }
    for (let i = 0; i < ni; i++) for (let j = 0; j < nj; j++) {
      const n = N[i][j].copy(map.get(id(pos[i][j]))); if (mirror && Math.abs(pos[i][j].z) < 1e-3) n.z = 0; n.multiplyScalar(s).normalize();
      const e = normal && normal(i, j); if (e) n.copy(e);
    }
    const B = {};
    const emit = (k, vs, ns) => { const o = B[k] ||= { p: [], n: [] }; for (let q = 0; q < 3; q++) { o.p.push(vs[q].x, vs[q].y, vs[q].z); o.n.push(ns[q].x, ns[q].y, ns[q].z); } };
    const area = (a, b, c) => f.crossVectors(e1.subVectors(b, a), e2.subVectors(c, a)).length();
    for (let i = 0; i < ni - 1; i++) for (let j = 0; j < nj - 1; j++) {
      const t = tag(i, j); if (!t) continue;
      const q = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]];
      for (const o of [[0, 1, 2], [0, 2, 3]]) {
        const idx = (s > 0 ? o : [o[0], o[2], o[1]]).map(z => q[z]), vs = idx.map(([a, b]) => pos[a][b]), ns = idx.map(([a, b]) => N[a][b]);
        if (area(...vs) < 1e-4) continue;
        emit(t.join('|'), vs, ns);
        if (lining && lining(i, j)) { const r = [0, 2, 1]; emit('soft|#4b4650', r.map(z => vs[z].clone().addScaledVector(ns[z], -0.4)), r.map(z => ns[z].clone().negate())); }
      }
    }
    for (const k in B) { const [m, c] = k.split('|'); K.tris(B[k].p, B[k].n, m, c, mirror); }
    return N;
  }
  // a patch laid on a surface: fn(u, v) -> Vector3, u and v in 0..1
  function patch(K, fn, nu, nv, mat, colour, mirror, out) {
    const pos = []; for (let i = 0; i <= nu; i++) { pos.push([]); for (let j = 0; j <= nv; j++) pos[i].push(fn(i / nu, j / nv)); }
    skin(K, pos, () => [mat, colour], { mirror, out });
  }
  // a thin strip along a 2D path on a surface: at(a, b) -> Vector3
  function strip(K, at, path, w, mat, colour, mirror, out, closed = false) {
    const n = path.length, pos = [];
    for (let i = 0; i < n + (closed ? 1 : 0); i++) {
      const c = path[i % n], a = closed ? path[(i + n - 1) % n] : path[Math.max(0, i - 1)], b = closed ? path[(i + 1) % n] : path[Math.min(n - 1, i + 1)];
      const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1, ox = -dy / l * w / 2, oy = dx / l * w / 2;
      pos.push([at(c[0] + ox, c[1] + oy), at(c[0] - ox, c[1] - oy)]);
    }
    skin(K, pos, () => [mat, colour], { mirror, out });
  }
  const curve = (pts, n, closed = false) => new THREE.CatmullRomCurve3(pts.map(p => new V3(p[0], p[1], 0)), closed, 'centripetal').getPoints(n).map(v => [v.x, v.y]);

  // ---------------------------------------------------------------- dimensions
  const WX = 20.4, WY = 6.6, WR = 6.6, AR = 7.75, SILL = 4.3, LF = 13, LR = 11, HW = 14.85;

  // ---------------------------------------------------------------- lower body surface
  const X0F = 31 - LF, X0R = 31 - LR; // where the corners start
  const F0 = key([[4, 29.3], [6.5, 30.5], [9.5, 31], [12.5, 30.9], [15, 30.3], [18, 29.4]]);
  const R0 = key([[4, 29.2], [6, 30.5], [8.5, 31], [12, 31], [13.2, 30.6], [14.2, 30.1], [17, 30.4], [20, 30], [23, 29]]);
  const W0 = key([[4, -1.1], [7, -0.35], [11, 0], [16, 0], [23, -0.5]]);
  const topY = key([[-31, 22.7], [-22, 22.5], [-5, 21.8], [8, 21.9], [14, 21.9], [19, 20.9], [23.5, 19], [27, 17.2], [29.5, 16], [31, 15.6]]);
  const nF = y => 3.4 - 0.9 * smooth((y - 14) / 4), nR = y => 3.3 - 0.4 * smooth((y - 14) / 7);
  const roll = (y, T) => { const s = clamp(1 - (T - y) / 4.2, 0, 1.2); return s * s; };
  const frontX = y => F0(y), flare = (x, y) => {
    const d = Math.hypot(Math.abs(x) - WX, y - WY); return 0.75 * smooth(1 - (d - AR) / 3.2) * (1 - 0.75 * smooth((Math.abs(x) - WX - 4) / 4));
  };
  const halfW = (y, T) => HW + W0(y) - 2.0 * roll(y, T);
  // point on the tub: end = 1 front, -1 rear; give xi (0 = start of the corner, 1 = bumper), ze (0 = centre line) or the corner angle th
  function endPt(end, xi, ze, y, T, th) {
    const n = end > 0 ? nF(y) : nR(y), X = (end > 0 ? F0(y) - 2.3 * roll(y, T) : R0(y) - 0.9 * roll(y, T)), L = X - (end > 0 ? X0F : X0R), W = halfW(y, T);
    if (th != null) { xi = Math.pow(Math.max(0, Math.cos(th)), 2 / n); ze = Math.pow(Math.max(0, Math.sin(th)), 2 / n); }
    else if (ze == null) ze = Math.pow(1 - Math.pow(xi, n), 1 / n); else xi = Math.pow(Math.max(0, 1 - Math.pow(ze, n)), 1 / n);
    const x = end * (X - L + L * xi);
    return new V3(x, y, ze * W + (ze > 0.6 ? flare(x, y) * smooth((ze - 0.3) / 0.65) : 0));
  }
  function sideZ(x, y, T = topY(x)) { // half width of the tub at (x, y)
    const W = halfW(y, T);
    if (x > X0F) { const L = F0(y) - 2.3 * roll(y, T) - X0F; return W * Math.pow(Math.max(0, 1 - Math.pow(clamp((x - X0F) / L, 0, 1), nF(y))), 1 / nF(y)) + flare(x, y); }
    if (x < -X0R) { const L = R0(y) - 0.9 * roll(y, T) - X0R; return W * Math.pow(Math.max(0, 1 - Math.pow(clamp((-x - X0R) / L, 0, 1), nR(y))), 1 / nR(y)) + flare(x, y); }
    return W + flare(x, y);
  }
  const buried = (x, y, z) => { const T = topY(x); z = Math.abs(z); return y < T - (x > 18 ? 3 : 0.2) ? z < sideZ(x, y, T) - 0.15 : z < gSide(x, y) - 3.4 && x > -26 && x < 0; };
  // the finished tub as triangles, so trim can be laid on the actual facets instead of the ideal curve
  const facets = [];
  function hit(ax, a, b, dir) { // outermost point of the tub along x (ax 0) or z (ax 2) at the other two coordinates
    let best = null;
    for (const t of facets) {
      const [p, q, r] = t, U = v => ax ? v.x : v.z, ap = U(p), aq = U(q), ar = U(r), d = (aq - ap) * (r.y - p.y) - (ar - ap) * (q.y - p.y);
      if (Math.abs(d) < 1e-9) continue;
      const s = ((a - ap) * (r.y - p.y) - (ar - ap) * (b - p.y)) / d, w = ((aq - ap) * (b - p.y) - (a - ap) * (q.y - p.y)) / d;
      if (s < -1e-4 || w < -1e-4 || s + w > 1.0002) continue;
      const v = ax ? p.z + (q.z - p.z) * s + (r.z - p.z) * w : p.x + (q.x - p.x) * s + (r.x - p.x) * w;
      if (best == null || (v - best) * dir > 0) best = v;
    }
    return best;
  }
  const noseAt = (z, y, o = 0) => { const T = topY(30), p = endPt(1, null, Math.min(0.995, Math.abs(z) / halfW(y, T)), y, T); const h = hit(0, Math.abs(z), y, 1); return new V3((h != null && h > 15 ? h : p.x) + o, y, z); };
  const tailAt = (z, y, o = 0) => { const T = topY(-30), p = endPt(-1, null, Math.min(0.995, Math.abs(z) / halfW(y, T)), y, T); const h = hit(0, Math.abs(z), y, -1); return new V3((h != null && h < -15 ? h : p.x) - o, y, z); };
  const sideAt = o => (x, y) => new V3(x, y, (hit(2, x, y, 1) ?? sideZ(x, y)) + o);
  const OUTZ = () => new V3(0, 0, 1), OUTX = () => new V3(1, 0, 0), OUTB = () => new V3(-1, 0, 0);

  // ---------------------------------------------------------------- greenhouse surface
  const gProf = new THREE.CatmullRomCurve3([[18.4, 21], [15.6, 23.6], [9.4, 28.9], [3.4, 32.7], [-3, 34.9], [-10, 35.6], [-17, 35.1], [-22.8, 33.6], [-26.6, 30.6], [-28.5, 26.4], [-29.4, 21.5]].map(p => new V3(p[0], p[1], 0)), false, 'centripetal');
  const gN = 240, gPts = gProf.getPoints(gN).map((p, i) => { const t = gProf.getTangent(i / gN); return { x: p.x, y: p.y, nx: t.y, ny: -t.x }; });
  const crownAt = key([[-29, 2.6], [-24, 2.0], [-18, 1.2], [-8, 1.1], [2, 1.4], [9, 2.2], [18, 2.8]]);
  const edgeR = key([[-29, 2.6], [-20, 2.5], [0, 2.2], [18, 1.5]]);
  const gBase = key([[18, 11], [14, 11.9], [8, 12.8], [-5, 13.05], [-15, 12.95], [-22, 12.5], [-28, 11.7]]);
  const gSide = (x, y) => gBase(x) - 2.9 * Math.pow(clamp((y - 21) / 14, 0, 1.2), 1.35);
  function gAt(u) { const a = clamp(u, 0, 1) * gN, i = Math.min(gN - 1, Math.floor(a)), f = a - i, p = gPts[i], q = gPts[i + 1]; const o = {}; for (const k in p) o[k] = p[k] + (q[k] - p[k]) * f; return o; }
  function gEdge(u) { const p = gAt(u), d = crownAt(p.x) + edgeR(p.x), x = p.x - p.nx * d, y = p.y - p.ny * d; return { p, x, y, w: gSide(x, y) }; }
  function gTop(u, f, o = 0) { // f = 0 centre line .. 1 the edge
    const e = gEdge(u), r = edgeR(e.p.x), z = f * e.w, k = clamp((z - (e.w - r)) / r, 0, 1);
    const d = crownAt(e.p.x) * f * f + r * (1 - Math.sqrt(1 - k * k)) - o;
    return new V3(e.p.x - e.p.nx * d, e.p.y - e.p.ny * d, z);
  }
  const uOfEdgeX = x => { let a = 0, b = 1; for (let i = 0; i < 30; i++) { const m = (a + b) / 2; if (gEdge(m).x > x) a = m; else b = m; } return (a + b) / 2; };
  const uOfY = (y, rear) => { let a = rear ? 0.55 : 0, b = rear ? 1 : 0.45; for (let i = 0; i < 30; i++) { const m = (a + b) / 2; if ((gAt(m).y > y) === !!rear) a = m; else b = m; } return (a + b) / 2; };
  const gSideAt = o => (x, y) => new V3(x, y, gSide(x, y) + o);

  // side window outline: bottom and top of the glass at x
  const WIN = { f: 11.6, b0: -3.3, b1: -4.9, r: -19.4 };
  const winBot = x => topY(x) + 0.75;
  function winTop(x, u) {
    const e = gEdge(u), g = gAt(u), slope = Math.abs(g.nx / Math.max(0.2, g.ny));
    let y = e.y - 0.55 * Math.sqrt(1 + slope * slope);
    if (x < WIN.r + 5) { const t = clamp((WIN.r + 5 - x) / 5, 0, 1); y = Math.min(y, winBot(x) + (y - winBot(x)) * (0.2 + 0.8 * Math.sqrt(1 - t * t))); }
    return Math.max(winBot(x) + 0.02, y);
  }

  // ---------------------------------------------------------------- materials (shared by every Micra)
  const phys = o => new THREE.MeshPhysicalMaterial(o);
  const M = {
    paint: phys({ color: '#c58fd8', metalness: 0.28, roughness: 0.34, clearcoat: 1, clearcoatRoughness: 0.07, sheen: 0.4, sheenColor: '#ffd9f4', sheenRoughness: 0.5, envMapIntensity: 1 }),
    glass: phys({ color: '#16242b', roughness: 0.05, transparent: true, opacity: 0.36, envMapIntensity: 1.6, clearcoat: 1, depthWrite: false }),
    lens: phys({ color: '#e6eff6', roughness: 0.03, transparent: true, opacity: 0.3, envMapIntensity: 1.8, clearcoat: 1, depthWrite: false }),
    lamp: phys({ color: '#f2f5f7', roughness: 0.12, emissive: '#fff4dc', emissiveIntensity: 0.5, clearcoat: 1 }),
    chrome: new THREE.MeshStandardMaterial({ color: '#d9dee4', metalness: 1, roughness: 0.2 }),
    soft: stdM({ vertexColors: true, roughness: 0.92 }),
    gloss: phys({ vertexColors: true, roughness: 0.3, clearcoat: 0.7 }),
    tyre: stdM({ vertexColors: true, roughness: 0.9 }),
    trim: stdM({ vertexColors: true, roughness: 0.38, metalness: 0.45 }),
  };
  const BLACK = '#111113', RUBBER = '#1b1b1d', GAP = '#3a2a42';

  // ================================================================ geometry (built once)
  let cache = null;
  function geo() {
    if (cache) return cache;
    const K = new Kit();
    // ------------------------------------------------ lower body
    {
      const cols = []; // from the front centre line, round the corner, along the flank, to the rear centre line
      for (const z of [0, 0.22, 0.42, 0.6, 0.74]) cols.push({ end: 1, ze: z });
      const xs = [];
      const archXs = c => { const r = []; for (let k = 0; k <= 10; k++) r.push(c + Math.cos(PI * k / 10) * AR); return r; };
      xs.push(28.9, WX + AR + 0.02, ...archXs(WX), WX - AR - 0.02, 10.5, -1, -WX + AR + 0.02, ...archXs(-WX), -WX - AR - 0.02, -29);
      for (const x of xs) cols.push(x > X0F ? { end: 1, xi: (x - X0F) / LF, x } : x < -X0R ? { end: -1, xi: (-x - X0R) / LR, x } : { x });
      for (const z of [0.7, 0.5, 0.26, 0]) cols.push({ end: -1, ze: z });
      const pt = (c, y) => c.th != null ? endPt(c.end, null, null, y, c.T, c.th) : new V3(c.x, y, halfW(y, c.T) + flare(c.x, y));
      for (const c of cols) { // corner columns all follow one angle, so they can never cross
        if (c.ze != null) c.th = Math.asin(Math.pow(c.ze, (c.end > 0 ? nF(10) : nR(10)) / 2));
        else if (c.xi != null) c.th = Math.acos(Math.pow(c.xi, (c.end > 0 ? nF(10) : nR(10)) / 2));
        if (c.x == null) c.x = endPt(c.end, null, c.ze, 10, 99).x;
        c.T = topY(c.x);
        const dx = Math.abs(Math.abs(c.x) - WX);
        c.bot = dx <= AR + 0.005 ? WY + Math.sqrt(Math.max(0, AR * AR - dx * dx)) : SILL + (c.end && Math.abs(c.x) > 28.3 ? 0 : 0);
        c.arch = dx <= AR + 0.005;
      }
      const V = [0, 0.18, 0.42, 0.66, 0.82, 0.93, 1];
      const nB = 3, cen = key([[8, 24.6], [12, 24.1], [16, 23.2], [20, 21.8], [24, 19.7], [26.4, 17.9], [28.2, 15.75]]);
      const iCowl = cols.findIndex(c => c.x < 11);
      const xNose = pt(cols[0], cols[0].T).x;
      const pos = cols.map((c, i) => {
        const r = V.map(v => pt(c, c.bot + (c.T - c.bot) * v)), E = r[r.length - 1];
        // over the top: the bonnet in front of the windscreen, a tucked-in shoulder ledge behind it
        if (i <= iCowl) {
          const t = i / iCowl, cx = xNose + (14.2 - xNose) * Math.pow(t, 0.95), cy = i === 0 ? E.y : cen(cx);
          for (let k = 1; k <= nB; k++) { const s = 1 - k / nB; r.push(new V3(cx + (E.x - cx) * s, cy + (E.y - cy) * Math.pow(s, 2.3), E.z * s)); }
        } else {
          const back = c.end === -1 ? 1 : 0, inX = back ? 1 : 0;
          for (let k = 1; k <= nB; k++) { const d = [0, 0.8, 2.6, 4.2][k]; r.push(new V3(E.x + inX * d * smooth((-E.x - 21) / 6), E.y + [0, 0.25, 0.1, -0.8][k], Math.max(0, E.z - d * (c.ze != null ? c.ze : 1)))); }
        }
        return r;
      });
      skin(K, pos, (i, j) => j === pos[0].length - 2 && i > iCowl && cols[i + 1].x > -20.5 ? null : ['paint', ''], {
        normal: (i, j) => { // exact surface normals on the flanks: no shading seams where the arches start
          if (j > V.length - 2) return null;
          const c = cols[i], y = pos[i][j].y, e = 0.05;
          const at = (d, yy) => c.th != null ? endPt(c.end, null, null, yy, c.T, clamp(c.th + d * 0.2, 0, PI / 2)) : new V3(c.x + d, yy, halfW(yy, c.T) + flare(c.x + d, yy));
          const n = at(e, y).sub(at(-e, y)).cross(at(0, y + e).sub(at(0, y - e)));
          if (c.ze === 0) n.z = 0;
          const p = pos[i][j]; if (n.x * (c.end ? p.x : 0) + n.z * p.z < 0) n.negate();
          return n.normalize();
        },
      });
      for (let i = 0; i < pos.length - 1; i++) for (let j = 0; j < pos[0].length - 1; j++) { const a = pos[i][j], b = pos[i + 1][j], c = pos[i + 1][j + 1], d = pos[i][j + 1]; facets.push([a, b, c], [a, c, d]); }
      // rolled edge under the sill and round the arches, then the wheel-arch liners
      const ret = cols.map((c, i) => {
        const p = pos[i][0], k = c.ze != null ? c.ze : 1, d = 1.3, q = new V3(p.x - (c.ze != null ? c.end * d * (1 - k * 0.5) : 0), p.y, Math.max(0, p.z - d * k));
        return [p, q, new V3(q.x, q.y, Math.min(q.z, 8.4))];
      });
      const isArch = i => cols[i].arch && cols[i + 1].arch;
      skin(K, ret, (i, j) => isArch(i) ? (j ? ['soft', '#0c0c0d'] : ['paint', '']) : j ? null : ['soft', RUBBER], { out: p => new V3((p.x > 0 ? WX : -WX) - p.x, p.y > SILL + 0.1 ? WY - p.y : -1, 0) });
      for (const cx of [WX, -WX]) {
        for (const e of [-1, 1]) { // ends of the arch below the wheel centre: painted return, then black inside
          const x = cx + e * AR, zAt = (y, d) => new V3(x, y, sideZ(x, y) - d), yAt = v => SILL + (WY - SILL) * v, IN = () => new V3(-e, 0, 0);
          patch(K, (u, v) => zAt(yAt(v), 1.3 * u), 1, 1, 'paint', '', true, IN);
          patch(K, (u, v) => { const p = zAt(yAt(v), 1.3); p.z += (8.4 - p.z) * u; return p; }, 1, 1, 'soft', '#0c0c0d', true, IN);
        }
        K.put(place(new THREE.CircleGeometry(AR + 0.1, 10, 0, PI), cx, WY, 8.42), 'soft', '#0c0c0d', true);
        K.put(place(new THREE.PlaneGeometry(2 * AR + 0.2, WY - SILL), cx, (WY + SILL) / 2, 8.42), 'soft', '#0c0c0d', true);
      }
      // floor pan and the cabin well (doors' inner faces)
      K.put(place(box(56, 0.3, 17.4), 0, SILL + 0.35, 0), 'soft', '#101011');
      K.put(place(box(25, 0.3, 27), 0, SILL + 0.35, 0), 'soft', '#1c1a1e');
      for (const zs of [1, -1]) K.put(place(new THREE.PlaneGeometry(26.4, 17.2), -1.1, 13.2, zs * 12.25, 0, zs > 0 ? PI : 0), 'soft', '#4b4650');
      K.put(place(new THREE.PlaneGeometry(24.6, 19), 12, 13, 0, 0, -PI / 2), 'soft', '#1c1a1e');
      K.put(place(new THREE.PlaneGeometry(24.6, 19), -15.2, 13, 0, 0, PI / 2), 'soft', '#1c1a1e');
    }
    // ------------------------------------------------ greenhouse
    const uWs0 = uOfY(23.1), uWs1 = uOfY(33.3), uRg0 = uOfY(32.2, 1), uRg1 = uOfY(24.6, 1);
    {
      const us = [0, uWs0];
      for (const x of [WIN.f, 9.2, 6.4, 3.4, 0.2, WIN.b0, WIN.b1, -9, -13, -15.8, -17.7, -18.8, WIN.r]) us.push(uOfEdgeX(x));
      const uA = us[us.length - 1];
      for (const u of [uRg0, uRg0 + 0.01, uRg0 + 0.028, (uRg0 + uRg1) / 2, uRg1 - 0.028, uRg1 - 0.01, uRg1, 1]) us.push(u);
      us.push(uWs1, (uA + uRg0) / 2); us.sort((a, b) => a - b);
      const U = us.filter((u, i) => !i || u - us[i - 1] > 0.002);
      const near = (u, v) => Math.abs(u - v) < 0.0021;
      const fr = u => { // half width of the rear glass, corners rounded
        const t = Math.min(u - uRg0, uRg1 - u); return t < -1e-4 ? 0.7 : 0.7 - 0.16 * Math.pow(1 - clamp(t / 0.03, 0, 1), 2);
      };
      const info = U.map(u => { const e = gEdge(u); return { u, e, side: e.x < WIN.f + 0.02 && e.x > WIN.r - 0.02, ws: u >= uWs0 - 1e-5 && u < uWs1 - 1e-5, rg: u >= uRg0 - 1e-5 && u < uRg1 - 1e-5 }; });
      const pos = info.map(({ u, e, side }) => {
        const r = [0, 0.27, 0.5, u > 0.5 ? fr(u) : 0.7, 0.86, 0.955, 1].map(f => gTop(u, f));
        const yb = Math.min(e.y, topY(e.x) - 1), wt = Math.min(e.y, side ? winTop(e.x, u) : e.y - (e.y - winBot(e.x)) * 0.12), wb = Math.min(wt, winBot(e.x));
        for (const y of [wt, (wt + wb) / 2, wb, yb]) r.push(new V3(e.x, y, gSide(e.x, y)));
        return r;
      });
      const inWin = i => info[i].side && info[i + 1].side;
      const tag = (i, j) => {
        if (info[i].u < uWs0 - 1e-5) return null; // buried under the bonnet
        if (info[i].ws && j < 4) return ['glass', ''];
        if (info[i].rg && j < 3) return ['glass', ''];
        if (inWin(i) && (j === 7 || j === 8)) return info[i].e.x < WIN.b0 + 0.05 && info[i].e.x > WIN.b1 + 0.05 ? ['gloss', BLACK] : ['glass', ''];
        return ['paint', ''];
      };
      skin(K, pos, tag, { lining: (i, j) => j > 2 && j < 9 && tag(i, j)[0] !== 'glass' });
      { // headlining
        const pos = []; for (let i = 0; i <= 6; i++) { const u = uWs1 - 0.01 + (uRg0 - uWs1 + 0.02) * i / 6; pos.push([0, 0.4, 0.78].map(f => gTop(u, f, -0.5))); }
        skin(K, pos, () => ['soft', '#8d8796'], { out: () => new V3(0, -1, 0) });
      }
      // window seals
      const xs = []; for (let k = 0; k <= 18; k++) xs.push(WIN.f + (WIN.r - WIN.f) * (1 - Math.pow(1 - k / 18, 1.4)));
      const loop = [...xs.map(x => [x, winTop(x, uOfEdgeX(x))]), ...[-19.3, -17.4, -15.6, -13, -9, -4, 1, 6, 10].map(x => [x, winBot(x)])];
      strip(K, gSideAt(0.1), loop, 0.5, 'soft', RUBBER, true, OUTZ, true);
      const wsAt = (a, u) => { const v = gTop(u, Math.abs(a), 0.09); v.z *= Math.sign(a) || 1; return v; };
      const UP = p => new V3(p.x > 0 ? 1 : -1, 0.8, 0);
      // black surround of the windscreen and rear glass, drawn as closed frames
      const frame = (u0, u1, f, w, wu, nn, fF) => {
        const out = [];
        const side = k => u0 + (u1 - u0) * k / nn;
        for (let k = 0; k < nn; k++) { const a = side(k), b = side(k + 1); patch(K, (p, q) => { const u = a + (b - a) * p, ff = fF(u); return gTop(u, ff - w * (1 - q) + 0.005, 0.09); }, 1, 1, 'soft', RUBBER, true, UP); }
        for (const [u, s] of [[u0, 1], [u1, -1]]) patch(K, (p, q) => gTop(u + s * wu * q - s * 0.002, p * fF(u + s * wu * q) * 0.965, 0.09), 4, 1, 'soft', RUBBER, true, UP);
        return out;
      };
      frame(uWs0, uWs1, 0.86, 0.04, 0.009, 8, () => 0.86);
      frame(uRg0, uRg1, 0.7, 0.045, 0.008, 12, fr);
    }
    detail(K, uWs0, uRg0, uRg1);
    cabin(K);
    cache = { body: K.done(), tail: tailGeo(), plates: plateGeo(), wheel: wheelGeo() };
    return cache;
  }

  // ---------------------------------------------------------------- outside details
  const LX = -26.3, LZ = 11.0, tailPod = (r, g) => place(g, LX, 20.8, LZ, 0, -0.6, -0.2, 2.3 * r, 5.2 * r, 2.35 * r);
  const outer = (x, y, z) => (x - LX) * -0.825 + (z - LZ) * 0.565 > -0.95;
  function tailGeo() {
    const K = new Kit();
    K.out(tailPod(1, ball(12, 8)), 'tail', '', true, outer);
    const u = uOfY(33.6, 1); patch(K, (p, q) => gTop(u + 0.012 * q, (p * 2 - 1) * 0.001 + p * 0.24, 0.12), 3, 1, 'tail', '', true, () => new V3(-1, 1, 0));
    return K.done().tail;
  }
  function plateGeo() {
    const f = new THREE.PlaneGeometry(13.2, 2.95), r = new THREE.PlaneGeometry(13.6, 3.05);
    place(f, noseAt(0, 11.6).x + 0.42, 11.6, 0, 0, PI / 2); place(r, tailAt(0, 10.2).x - 0.42, 10.2, 0, 0, -PI / 2);
    return mergeGeometries([f, r]);
  }
  function detail(K, uWs0, uRg0, uRg1) {
    const line = (at, pts, n, out, w = 0.26, mirror = true, col = GAP) => strip(K, at, curve(pts, n), w, 'soft', col, mirror, out);
    // door, sill and bumper shut lines
    line(sideAt(0.13), [[12.0, 21.8], [11.9, 17], [11.1, 11], [10.6, 5.6]], 9, OUTZ);
    line(sideAt(0.13), [[-4.1, 21.6], [-4.1, 14], [-4.0, 5.6]], 11, OUTZ);
    line(sideAt(0.13), [[-18.9, 22.3], [-17.7, 18.6], [-14.2, 14.6], [-11.6, 10], [-10.9, 5.6]], 12, OUTZ);
    line(sideAt(0.13), [[10.6, 5.6], [0, 5.5], [-10.9, 5.6]], 4, OUTZ);
    strip(K, sideAt(0.14), [[11.6, 4.85], [0, 4.85], [-11.6, 4.85]], 1.0, 'soft', RUBBER, true, OUTZ);
    strip(K, sideAt(0.13), Array.from({ length: 12 }, (_, k) => [-22.6 + 1.35 * Math.cos(k * PI / 6), 18.4 + 1.35 * Math.sin(k * PI / 6)]), 0.2, 'soft', GAP, false, OUTZ, true); // fuel flap
    // rubbing strips and handles
    for (const [a, b] of [[10.6, -3.4], [-4.8, -11.6]]) patch(K, (u, v) => { const x = a + (b - a) * u, y = 11.2 + 1.1 * v; return new V3(x, y, sideAt(0)(x, y).z + 0.12 + 0.35 * Math.sin(PI * clamp(v, 0.2, 0.8))); }, 3, 3, 'soft', '#2a2730', true, OUTZ);
    for (const x of [-1.2, -14.6]) {
      const y = 18.9, z = sideZ(x, y);
      patch(K, (u, v) => sideAt(0.12)(x - 1.9 * Math.cos(PI * u), y + 0.85 * Math.sin(PI * u) * (2 * v - 1)), 6, 2, 'soft', GAP, true, OUTZ);
      K.out(place(ball(7, 4), x, y + 0.12, z + 0.32, 0, 0, 0, 1.75, 0.45, 0.45), 'paint', '', true, (a, b, c) => c > z + 0.2);
    }
    // mirrors
    K.put(place(ball(9, 5), 11.4, 24.1, 14.6, 0, 0.12, 0, 1.35, 1.55, 1.95), 'paint', '', true);
    K.put(place(new THREE.CircleGeometry(1, 14), 9.92, 24.1, 14.7, 0, -PI / 2 + 0.12, 0, 1.75, 1.45, 1), 'chrome', '', true);
    K.put(place(box(1.6, 0.8, 2.4), 11.5, 22.9, 13.4, 0.35), 'soft', RUBBER, true);
    // ---- nose
    const nose = (o, f) => (u, v) => { const [z, y] = f(u, v); return noseAt(z, y, o); };
    patch(K, nose(0.17, (u, v) => { const s = u * 2 - 1, z = s * 9.2, lo = 5.4 + 1.5 * s * s, hi = 8.3 + 0.9 * s * s; const e = Math.sqrt(1 - Math.pow(Math.abs(s), 6)); return [z, (lo + hi) / 2 + (hi - lo) * (v - 0.5) * e]; }), 14, 3, 'gloss', BLACK, false, OUTX); // smiling intake
    for (const h of [0.36, 0.68]) patch(K, nose(0.3, (u, v) => { const s = (u * 2 - 1) * 0.9, z = s * 9.2; return [z, 5.4 + 1.5 * s * s + (2.9 - 0.6 * s * s) * h + 0.28 * (v - 0.5)]; }), 10, 1, 'soft', '#4a4a4e', false, OUTX);
    // twin grille slots with a chrome lip, badge between them
    patch(K, nose(0.18, (u, v) => { const z = 1.7 + 4.1 * u, e = Math.sqrt(1 - Math.pow(Math.abs(u * 2 - 1), 4) * 0.8); return [z, 14.55 + 0.12 * u + 1.7 * (v - 0.5) * e]; }), 6, 3, 'gloss', BLACK, true, OUTX);
    patch(K, nose(0.32, (u, v) => { const z = 1.7 + 4.1 * u; return [z, 14.5 + 0.12 * u + 0.3 * (v - 0.5)]; }), 4, 1, 'trim', '#eef0f3', true, OUTX);
    const badge = (at, y, sgn, s) => {
      const p = at(0, y);
      K.put(place(new THREE.TorusGeometry(1.15 * s, 0.24 * s, 3, sgn > 0 ? 12 : 8), p.x + sgn * 0.5, y, 0, sgn > 0 ? -0.55 : 0.1, PI / 2), 'trim', '#eef0f3');
      K.put(place(box(0.3, 0.62 * s, 3.1 * s), p.x + sgn * 0.65, y, 0, 0, 0, sgn > 0 ? 0.5 : 0), 'trim', '#eef0f3');
    };
    badge(noseAt, 14.5, 1, 1.05); badge(tailAt, 20.2, -1, 0.85);
    K.put(place(box(0.7, 3.4, 13.8), noseAt(0, 11.6).x + 0.05, 11.6, 0), 'soft', BLACK);
    K.put(place(box(0.7, 3.5, 14.2), tailAt(0, 10.2).x - 0.05, 10.2, 0), 'soft', BLACK);
    for (const z of [10.9]) { // round fog lamps
      const p = noseAt(z, 8.4), ry = 0.62;
      K.put(place(new THREE.CylinderGeometry(1.55, 1.55, 0.8, 12, 1, true).rotateZ(PI / 2), p.x + 0.0, 8.4, z, 0, -ry), 'gloss', BLACK, true);
      K.put(place(new THREE.CircleGeometry(1.55, 12), p.x + 0.4 * Math.cos(ry), 8.4, z + 0.4 * Math.sin(ry), 0, PI / 2 - ry), 'gloss', BLACK, true);
      K.put(place(place(new THREE.SphereGeometry(1, 12, 2, 0, 2 * PI, 0, PI / 2), 0, 0, 0, 0, 0, -PI / 2, 1.15, 0.6, 1.15), p.x + 0.42 * Math.cos(ry), 8.4, z + 0.42 * Math.sin(ry), 0, -ry), 'lamp', '', true);
    }
    // ---- bug-eye headlamps: painted pod, chrome bowl, lamps, clear dome
    const HL = g => place(g.translate(0, -0.7, 0), 23.5, 19.1, 10.4, 0, -0.32, -0.66), dome = (a, b, n) => new THREE.SphereGeometry(1, 16, n, 0, 2 * PI, a * PI, (b - a) * PI), dm = (n, sg) => new THREE.SphereGeometry(1, sg, n, 0, 2 * PI, 0, PI / 2);
    K.out(HL(place(dome(0.4, 0.76, 3), 0, 0, 0, 0, 0, 0, 4.75, 2.9, 3)), 'paint', '', true);           // painted pod
    K.put(HL(place(new THREE.LatheGeometry([[0.955, 0.24], [0.925, 0.4]].map(q => new THREE.Vector2(...q)), 16), 0, 0, 0, 0, 0, 0, 4.86, 2.92, 3.08)), 'gloss', '#2a2730', true); // seal
    K.put(HL(place(new THREE.ConeGeometry(1, 0.6, 16, 1, true), 0, 1.2, 0, 0, 0, 0, 4.45, 1, 2.8)), 'trim', '#e4e8ed', true);        // reflector
    for (const [x, q] of [[1.75, 1.45], [-1.2, 1.15]]) {
      K.put(HL(place(new THREE.CylinderGeometry(q, q * 1.12, 0.45, 14, 1, true), x, 1.5, 0)), 'gloss', '#2a2730', true);
      K.put(HL(place(dm(2, 10), x, 1.55, 0, 0, 0, 0, q * 0.95, 0.6, q * 0.95)), 'lamp', '', true);
    }
    K.put(HL(place(dm(2, 7), -3.25, 0.95, 0, 0, 0, 0, 0.8, 0.8, 1.2)), 'gloss', '#e58a1c', true);
    K.put(HL(place(dome(0, 0.38, 3), 0, 0, 0, 0, 0, 0, 4.75, 2.95, 3)), 'lens', '', true);
    // bonnet crease lines come from the skin; washer cowl and wipers
    const cowl = uWs0;
    patch(K, (p, q) => gTop(cowl - 0.012 + 0.036 * q, p * 0.86, 0.2), 8, 2, 'soft', BLACK, true, () => new V3(1, 1, 0));
    const ws = (u, f, o) => { const v = gTop(u, Math.abs(f), o); v.z *= Math.sign(f) || 1; return v; };
    const wiper = (a, b, u0, u1, w) => patch(K, (p, q) => ws(u0 + (u1 - u0) * p + (q - 0.5) * w, a + (b - a) * p, 0.35), 3, 1, 'soft', BLACK, false, () => new V3(1, 1, 0));
    wiper(-0.12, 0.7, cowl + 0.03, cowl + 0.045, 0.007); wiper(0.3, 0.32, cowl, cowl + 0.036, 0.006);
    wiper(-0.78, -0.16, cowl + 0.026, cowl + 0.034, 0.007); wiper(-0.4, -0.45, cowl, cowl + 0.03, 0.006);
    // ---- tail: pods behind the lamps, tailgate line, handle, wiper, bumper trim
    K.out(tailPod(1.06, ball(12, 7)).translate(0.4, 0, -0.3), 'paint', '', true, (x, y, z) => outer(x - 0.4, y, z + 0.3) && (y < topY(x) || z > gSide(x, y) - 0.1));
    for (const [b0, h, c] of [[0.42, 0.3, '#e58a1c'], [-0.42, 0.3, '#f3ece6']]) { // indicator and reversing lamp, flush in the lens
      const g = new THREE.CircleGeometry(1, 14), P = g.attributes.position;
      for (let i = 0; i < P.count; i++) { const a = P.getX(i) * 0.5, e = b0 + P.getY(i) * h; P.setXYZ(i, -Math.cos(a) * Math.cos(e), Math.sin(e), Math.sin(a) * Math.cos(e)); }
      g.computeVertexNormals(); K.put(tailPod(1.03, g), 'gloss', c, true);
    }
    const T = (z, y) => tailAt(z, y, 0.13);
    line(T, [[8.1, 21.6], [8.7, 18.5], [8.6, 15.4], [7.4, 13.9], [3.6, 13.55], [0, 13.5]], 14, OUTB, 0.28);
    strip(K, (th, y) => { const p = endPt(-1, null, null, y, topY(-30), th), l = Math.hypot(p.x + X0R, p.z); if (th < 0.8) p.x = Math.min(p.x, tailAt(p.z, y).x); else p.z = Math.max(p.z, sideAt(0)(p.x, y).z); return p.add(new V3((p.x + X0R) / l * 0.16, 0, p.z / l * 0.16)); },
      Array.from({ length: 10 }, (_, k) => [0.36 + 0.8 * k / 9, 13.9]), 0.26, 'soft', GAP, true, p => new V3(p.x + X0R, 0, p.z)); // bumper seam, one piece round the corner
    patch(K, (u, v) => { const z = -4.2 + 8.4 * u, y = 15.0 + 1.0 * v; return tailAt(z, y, 0.1 + 0.4 * Math.sin(PI * v)); }, 4, 2, 'chrome', '', false, OUTB);
    patch(K, (u, v) => { const s = u * 2 - 1; return tailAt(s * 10.4, 5.2 + 1.6 * v + 0.5 * s * s, 0.12); }, 10, 1, 'soft', '#222025', false, OUTB);
    patch(K, (u, v) => tailAt(9 + 2.6 * u, 8.4 + 1.1 * v, 0.12 + 0.2 * Math.sin(PI * v)), 3, 2, 'gloss', '#a31212', true, OUTB);
    K.put(place(new THREE.CylinderGeometry(0.75, 0.75, 2.4, 10).rotateZ(PI / 2), -29.8, 4.5, -7.5), 'chrome', '');
    const um = uRg1 - 0.012;
    patch(K, (p, q) => ws(um + (-0.012 * p) + (q - 0.5) * 0.007, 0.02 - 0.5 * p, 0.32), 4, 1, 'soft', BLACK, false, OUTB);
    K.put(place(ball(6, 4), gAt(uRg1).x - 0.1, gAt(uRg1).y - 0.2, 0, 0, 0, 0, 0.7, 0.8, 0.9), 'soft', BLACK);
    // aerial at the front of the roof
    K.put(place(new THREE.CylinderGeometry(0.1, 0.14, 4, 5), 0.6, 35.8, 0, 0, 0, 0.75), 'soft', BLACK);
  }

  // ---------------------------------------------------------------- the inside, and Bridie
  function cabin(K) {
    const S = (g, c, m) => K.put(g, 'soft', c, m);
    S(place(box(4.8, 4.4, 19.4), 10.6, 21.9, 0), '#3a363f');
    patch(K, (p, q) => { const v = gTop(uOfY(23.2), p * 0.84, -0.5), b = new V3(12.6, 24.12, v.z); return v.lerp(b, q); }, 5, 1, 'soft', '#3a363f', true, () => new V3(0, 1, 0));
    K.out(place(ball(10, 6), 8.9, 24.1, 6.4, 0, 0, 0, 2, 1.3, 3.2), 'soft', '#2b2830', false, (x, y) => y > 24);
    const FAB = '#7f7390';
    for (const zs of [-1, 1]) {
      S(place(box(8, 3.4, 8.8), -0.6, 13.6, zs * 6.2, 0, 0, 0.08), FAB);
      S(place(ball(8, 7), -5.6, 20.4, zs * 6.2, 0, 0, 0.2, 1.6, 6.9, 4.4), FAB);
      if (zs < 0) S(place(ball(6, 5), -7.2, 28.2, zs * 6.2, 0, 0, 0, 0.9, 1.5, 2.3), FAB);   // Bridie took hers out: it squashed the hat
    }
    S(place(box(2.6, 9, 22), -14.6, 18.4, 0, 0, 0, 0.2), FAB);
    S(place(box(12, 0.5, 22), -21, 22.3, 0), '#46404c');                    // parcel shelf
    // tissue box with a tissue up, and a crocheted cushion
    S(place(box(3, 2.4, 5), -22.8, 23.7, -6, 0, 0.12), '#4fb3e8'); S(place(box(3.06, 0.6, 5.06), -22.8, 23.6, -6, 0, 0.12), '#fff3d8');
    S(place(new THREE.ConeGeometry(1.1, 2.4, 6), -22.8, 25.9, -6, 0.15, 0, 0.1), '#ffffff');
    const cu = [['#f7efe0', 3.3], ['#e2574c', 2.6], ['#f2c14e', 1.85], ['#4f9d8f', 1.05]];
    cu.forEach(([c, r], i) => S(i ? place(new THREE.CircleGeometry(r, 12), -22.62 - i * 0.07, 25.52 + i * 0.02, 1.2, -0.3, -PI / 2) : place(ball(10, 5), -21.6, 25.2, 1.2, 0, 0, -0.3, 1, r, r), c));
    // steering wheel
    K.put(place(new THREE.TorusGeometry(2.9, 0.38, 3, 14), 6.6, 22.6, 6.2, 0, PI / 2, 0).translate(0, 0, 0), 'soft', BLACK);
    S(place(box(3.4, 0.9, 1.4), 8, 22.3, 6.2, 0, 0, -0.3), BLACK);
    // Bridie: small, hunched over the wheel
    const hx = 1.4, hy = 27.2, z = 6.2, CARD = '#7fb8b0', HAIR = '#ece9ea', HAT = '#f59abf';
    S(place(ball(9, 6), -1.2, 20.2, z, 0, 0, -0.35, 3.1, 5.2, 4.3), CARD);
    S(place(ball(8, 5), 0.6, 23.2, z, 0, 0, -0.5, 2.7, 2.5, 4.4), CARD);     // rounded shoulders
    S(place(ball(6, 4), 2.2, 22.4, z, 0, 0, 0, 1.5, 1.9, 1.3), '#fff2f4');    // blouse
    for (const s of [-1, 1]) {
      const a = new V3(0.8, 22.6, z + s * 3.9), b = new V3(6.2, 23.2, z + s * 2.6), m = a.clone().lerp(b, 0.5), l = a.distanceTo(b);
      const g = new THREE.CylinderGeometry(0.95, 1.35, l, 7, 1, true); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new V3(0, 1, 0), b.clone().sub(a).normalize())); g.translate(m.x, m.y, m.z); S(g, CARD);
      S(place(ball(6, 4), 6.5, 23.4, z + s * 2.6, 0, 0, 0, 0.95, 0.95, 0.85), skinC);
      K.put(place(new THREE.TorusGeometry(0.95, 0.17, 3, 10), hx + 2.8, hy + 0.3, z + s * 1.15, 0, PI / 2), 'gloss', '#7a2f55');
      S(place(ball(5, 3), hx + 2.6, hy + 0.3, z + s * 1.1, 0, 0, 0, 0.14, 0.36, 0.34), '#2b2320');
      S(place(ball(5, 3), hx + 2.1, hy - 1.1, z + s * 1.3, 0, 0, 0, 0.45, 0.5, 0.6), '#f0a592');
    }
    S(place(ball(10, 6), hx, hy, z, 0, 0, 0, 2.75, 3.1, 2.7), skinC);
    S(place(ball(5, 3), hx + 2.8, hy - 0.4, z, 0, 0, 0, 0.6, 0.6, 0.5), '#eab08e');
    S(place(box(0.3, 0.3, 1.3), hx + 2.45, hy - 1.7, z), '#c2475a');
    // curls round the sides and back
    for (let k = 0; k < 8; k++) { const a = PI * 0.42 + PI * 1.16 * k / 7; S(place(ball(5, 3), hx - 0.1 + Math.cos(a) * 2.7, hy - 0.2 + (k % 2) * 0.7, z + Math.sin(a) * 2.75, 0, 0, 0, 1.35, 1.35, 1.35), HAIR); }
    for (const a of [2.5, 3.14, 3.78]) S(place(ball(5, 3), hx + Math.cos(a) * 2.5, hy - 1.7, z + Math.sin(a) * 2.5, 0, 0, 0, 1.2, 1.2, 1.2), HAIR);
    // soft pink hat
    const hat = [[3.2, 0.45], [3.95, 0.25], [3.8, -0.25], [3.1, 0], [3.15, 0.7], [2.7, 1.9], [1.5, 2.75], [0, 3]].map(q => new THREE.Vector2(...q));
    S(place(new THREE.LatheGeometry(hat, 12), hx - 0.35, hy + 1.75, z, 0, 0, -0.06), HAT);
    S(place(new THREE.CylinderGeometry(3.24, 3.24, 0.6, 12, 1, true), hx - 0.33, hy + 2.65, z), '#d9447f');
    S(place(ball(6, 4), hx - 0.2, hy + 2.8, z + 3.3, 0, 0, 0, 0.8, 0.8, 0.5), '#fff2a8');
  }

  // ---------------------------------------------------------------- wheels: 24-sided tyre and a seven-slot plastic trim
  function wheelGeo() {
    const K = new Kit(), lathe = (p, n) => new THREE.LatheGeometry(p.map(([r, y]) => new THREE.Vector2(r, y)), n).rotateX(PI / 2);
    K.put(lathe([[6.1, -2], [WR, -1.2], [WR, 1.2], [6.1, 2], [4.4, 1.85]], 20), 'tyre', '#17171a');
    K.put(place(new THREE.CircleGeometry(6.1, 20), 0, 0, -2, 0, PI), 'tyre', '#17171a');
    K.put(lathe([[4.5, 1.8], [4.2, 2.1], [1.6, 2.15], [0, 2.45]], 20), 'trim', '#c9cdd4');
    for (let k = 0; k < 7; k++) { const a = k / 7 * PI * 2; K.put(place(new THREE.CircleGeometry(0.62, 6), Math.cos(a) * 3.0, Math.sin(a) * 3.0, 2.2, 0, 0, a, 1.25, 0.8, 1), 'trim', '#1d1d20'); }
    return K.done();
  }

  // ================================================================ build
  function buildMicra(B, addWheelObj) {
    const G = geo(), tail = phys({ color: '#9a0d10', roughness: 0.1, clearcoat: 1, emissive: '#ff1a0a', emissiveIntensity: 0.4 });
    for (const k in G.body) { const m = new THREE.Mesh(G.body[k], M[k]); if (k === 'glass') m.renderOrder = 2; if (k === 'lens') m.renderOrder = 3; B.add(m); }
    B.add(new THREE.Mesh(G.tail, tail));
    B.add(new THREE.Mesh(G.plates, M.plate ||= new THREE.MeshBasicMaterial({ map: plateTexture('05-DL-BRID', true), toneMapped: false })));
    for (const x of [WX, -WX]) for (const zs of [-1, 1]) {
      const w = new THREE.Group(); for (const k in G.wheel) w.add(new THREE.Mesh(G.wheel[k], M[k]));
      w.position.set(x, WY, zs * (x > 0 ? 11.4 : 11.9)); if (zs < 0) w.scale.z = -1; addWheelObj(w, x > 0);
    }
    return { arm: null, tail };
  }
  return { micra: buildMicra };
}
