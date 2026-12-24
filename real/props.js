// Roadside things for the realistic look (Donegal): stone walls, straw bales, potholes, street lights and poles.
// Every texture here is drawn in code; the walls use the stone photo (see real/tex/README.md).

// a six- or eight-sided tapering tube along a list of [x, y, z, radius] points, into a Mesher
export function tube(m, pts, c, k = 8) {
  let ref = null;   // the way across is carried from ring to ring, so the tube never twists
  const ring = pts.map((p, i) => {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)]; let dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2]; const l = Math.hypot(dx, dy, dz); dx /= l; dy /= l; dz /= l;
    // two directions across the tube
    let [ux, uy, uz] = ref || (Math.abs(dy) > 0.9 ? [1, 0, 0] : [0, 1, 0]); const d = ux * dx + uy * dy + uz * dz; ux -= d * dx; uy -= d * dy; uz -= d * dz; const q = Math.hypot(ux, uy, uz); ux /= q; uy /= q; uz /= q; ref = [ux, uy, uz];
    const vx = dy * uz - dz * uy, vy = dz * ux - dx * uz, vz = dx * uy - dy * ux;
    return Array.from({ length: k }, (_, j) => { const t = j / k * Math.PI * 2, s = Math.sin(t) * p[3], o = Math.cos(t) * p[3]; return [p[0] + ux * o + vx * s, p[1] + uy * o + vy * s, p[2] + uz * o + vz * s]; });
  });
  for (let i = 0; i + 1 < ring.length; i++) for (let j = 0; j < k; j++) { const n = (j + 1) % k; m.quad(ring[i][j], ring[i][n], ring[i + 1][n], ring[i + 1][j], c); }
}

// Dry-stone walls: battered faces with the stone photo on them and a rough row of coping stones.
// add(P, L, run, seed): P(s, h, o) places a point s along, h up and o across; run carries the texture on from the last piece.
export function wallBuilder({ THREE, hash, tex, tile = 2400 }) {
  const by = new Map();
  const quad = (t, a, b, c, d, uv, k) => { for (const q of [0, 1, 2, 0, 2, 3]) { t.p.push(...[a, b, c, d][q]); t.t.push(...uv[q]); t.c.push(k, k * 0.985, k * 0.95); } };
  return {
    add(P, L, run, seed, far) {   // (far: never seen close, so a few long coping stones will do)
      const o = P(0, 0, 0), key = Math.floor(o[0] / tile) * 4096 + Math.floor(o[2] / tile); let t = by.get(key); if (!t) by.set(key, t = { p: [], t: [], c: [] });
      const s = 30, h = 13, u0 = run / s, u1 = (run + L) / s, uv = [[u0, 0], [u1, 0], [u1, h / s], [u0, h / s]];
      quad(t, P(0, -2, 5.2), P(L, -2, 5.2), P(L, h, 3.8), P(0, h, 3.8), uv, 1.05); quad(t, P(L, -2, -5.2), P(0, -2, -5.2), P(0, h, -3.8), P(L, h, -3.8), uv, 1.05);
      quad(t, P(0, h, 3.8), P(L, h, 3.8), P(L, h, -3.8), P(0, h, -3.8), uv, 0.7);
      const ev = [[0, 0], [10.4 / s, 0], [9 / s, h / s], [1.4 / s, h / s]];   // solid ends
      quad(t, P(0, -2, -5.2), P(0, -2, 5.2), P(0, h, 3.8), P(0, h, -3.8), ev, 0.95); quad(t, P(L, -2, 5.2), P(L, -2, -5.2), P(L, h, -3.8), P(L, h, 3.8), ev, 0.95);
      let k = 0; for (let x = 0; x < L - 2; k++) {   // coping: stones on edge, each its own size and lean
        const r = n => hash(seed + k * 7, n), w = Math.min(L - x, (4 + r(1) * 4) * (far ? 3.2 : 1)), y = h + 3 + r(2) * 3.2, a = x + 0.25, b = x + w - 0.25, e = (r(3) - 0.5) * 2, z = 3.6 + r(4) * 1.2, sh = 0.85 + r(5) * 0.4, U = r(6), V = r(7), q = [[U, V], [U + w / s, V], [U + w / s, V + 0.13], [U, V + 0.13]];
        quad(t, P(a, h - 0.6, z), P(b, h - 0.6, z), P(b + e, y, z - 1), P(a + e, y, z - 1), q, sh); quad(t, P(b, h - 0.6, -z), P(a, h - 0.6, -z), P(a + e, y, 1 - z), P(b + e, y, 1 - z), q, sh);
        quad(t, P(a + e, y, z - 1), P(b + e, y, z - 1), P(b + e, y, 1 - z), P(a + e, y, 1 - z), q, sh * 1.12);
        if (!far) { quad(t, P(a, h - 0.6, -z), P(a, h - 0.6, z), P(a + e, y, z - 1), P(a + e, y, 1 - z), q, sh * 0.8); quad(t, P(b, h - 0.6, z), P(b, h - 0.6, -z), P(b + e, y, 1 - z), P(b + e, y, z - 1), q, sh * 0.8); }
        x += w;
      }
    },
    meshes() {
      const mat = new THREE.MeshLambertMaterial({ map: tex, vertexColors: true, side: THREE.DoubleSide });
      return [...by.values()].map(t => {
        const g = new THREE.BufferGeometry(), f = (a, n) => new THREE.Float32BufferAttribute(a, n);
        g.setAttribute('position', f(t.p, 3)); g.setAttribute('uv', f(t.t, 2)); g.setAttribute('color', f(t.c, 3)); g.computeVertexNormals(); g.computeBoundingSphere();
        const m = new THREE.Mesh(g, mat); m.castShadow = m.receiveShadow = true; return m;
      });
    }
  };
}

const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; };

// a round straw bale lying on its side, about as big as the old upright one: the strands run round it, so its ends show rings
export function baleModel({ THREE, hash }) {
  const [c, x] = canvas(256, 256); x.fillStyle = '#b8984f'; x.fillRect(0, 0, 256, 256);
  for (let k = 0; k < 2600; k++) { const r = n => hash(k, n); x.strokeStyle = `hsla(${38 + r(1) * 10},${40 + r(2) * 25}%,${30 + r(3) * 42}%,.75)`; x.lineWidth = 0.7 + r(4) * 1.5; const X = r(5) * 256, Y = r(6) * 256, l = 10 + r(7) * 46; for (const o of [0, -256]) { x.beginPath(); x.moveTo(X + o, Y); x.lineTo(X + o + l, Y + (r(8) - 0.5) * 7); x.stroke(); } }
  for (let v = 0; v < 256; v += 9) { x.fillStyle = `rgba(60,42,16,${0.1 + hash(v, 91) * 0.22})`; x.fillRect(0, v, 256, 2); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(3, 1); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  const R = 17, geo = new THREE.LatheGeometry([[0.01, -13], [8, -13.4], [14.5, -13.1], [16.6, -11], [R, -5], [R + 0.3, 0], [R, 5], [16.6, 11], [14.5, 13.1], [8, 13.4], [0.01, 13]].map(p => new THREE.Vector2(...p)), 22).rotateX(Math.PI / 2).translate(0, R - 2.4, 0);
  return { geo, mat: new THREE.MeshLambertMaterial({ map: t }) };
}

// a pothole seen from above: a ragged broken edge, loose chippings, and a puddle that has caught the sky
export function potholeModel({ THREE, hash }) {
  const N = 256, [c, x] = canvas(N, N), blob = (r, amp, seed) => { x.beginPath(); for (let k = 0; k < 72; k++) { const a = k / 72 * Math.PI * 2, q = r * (1 + amp * (Math.sin(a * 3 + seed) * 0.5 + Math.sin(a * 5 + seed * 2.3) * 0.35 + (hash(k, seed) - 0.5) * 0.7)); x.lineTo(N / 2 + Math.cos(a) * q, N / 2 + Math.sin(a) * q); } x.closePath(); };
  x.fillStyle = '#56575a'; blob(119, 0.12, 3); x.fill();                                    // crumbled, paler edge
  x.fillStyle = '#26241f'; blob(101, 0.14, 3); x.fill();                                    // the drop into it
  x.save(); blob(97, 0.14, 3); x.clip();
  x.fillStyle = '#4d453a'; x.beginPath(); x.ellipse(N / 2 + 8, N / 2 + 9, 100, 100, 0, 0, 7); x.fill();
  for (let k = 0; k < 900; k++) { const r = n => hash(k, n + 40), v = 45 + r(3) * 85; x.fillStyle = `rgb(${v},${v * 0.95},${v * 0.86})`; x.beginPath(); x.ellipse(r(1) * N, r(2) * N, 1 + r(4) * 3.4, 1 + r(5) * 2.4, r(6) * 3, 0, 7); x.fill(); }
  const g = x.createLinearGradient(0, 60, 0, 200); g.addColorStop(0, '#31383c'); g.addColorStop(0.55, '#4d5c66'); g.addColorStop(1, '#8398a6');
  x.fillStyle = 'rgba(28,24,18,.8)'; blob(64, 0.2, 9); x.fill(); x.fillStyle = g; blob(59, 0.2, 9); x.fill(); x.restore();
  for (let k = 0; k < 90; k++) { const a = hash(k, 77) * 6.283, q = 100 + hash(k, 78) * 26, v = 80 + hash(k, 79) * 60; x.fillStyle = `rgb(${v},${v},${v * 0.96})`; x.fillRect(N / 2 + Math.cos(a) * q, N / 2 + Math.sin(a) * q, 2.5, 2.5); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return { geo: new THREE.PlaneGeometry(2.3, 2.3).rotateX(-Math.PI / 2), tex: t };
}

// a village street light: a tapering galvanised column, a curved arm and a slim lantern (the arm reaches along +x)
export function lampInto(m, grey, dark, glass) {
  tube(m, [[0, -2, 0, 2.6], [0, 16, 0, 2.6], [0, 17, 0, 1.7], [0, 84, 0, 1.1], [1.5, 91, 0, 1.0], [6, 95, 0, 0.9], [13, 96.5, 0, 0.8]], grey, 7);
  m.box(17.5, 96.6, 0, 12, 1.8, 5, dark, true, true); m.box(18.5, 95.4, 0, 8.5, 0.7, 3.8, glass, false, true);
}
