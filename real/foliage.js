// Irish trees, hedgerows and verge growth. Everything (six tree species with bark, branches and leaf clusters, their
// far-away pictures, hedges, long grass and weeds) is drawn from ONE 1024 x 1024 sheet that is painted in code when the
// map loads: nothing to download. All of it is alpha-tested, never blended, and lit with cheap Lambert shading.
//
//   near trees   one instanced mesh per species: trunk, branches, a dark solid heart in each lobe of the crown (so the
//                leaf cards behind it are never drawn) and bent leaf-cluster cards round it
//   far trees    one instanced mesh for all species: a single upright picture of the tree that turns to the camera. The
//                pictures are taken from the near trees at load, and the two cross-dissolve as you drive up
//   hedges       a solid leafy body with a ragged top, merged in tiles; sprigs, and long grass at the foot, near the camera
//   verge        tufts and weeds on the grass between road and hedge, near the camera
//
// Sizes: tree radius t.r is the game's own; the trunk stands on (t.x, t.y). No Math.random: all from hash().

const SHEET = 1024;
// x, y, w, h on the sheet (y down from the top)
const R = {
  sycamore: [0, 0, 256, 256], ash: [256, 0, 256, 256], hawthorn: [512, 0, 256, 256], birch: [768, 0, 256, 256],
  pine: [0, 256, 256, 256], spruceA: [256, 256, 256, 128], spruceB: [256, 384, 256, 128],
  barkGrey: [512, 256, 128, 256], barkPine: [640, 256, 128, 256], barkBirch: [768, 256, 128, 256], bramble: [896, 256, 128, 128], fern: [896, 384, 128, 128],
  hedge: [0, 512, 1024, 192], grass: [0, 704, 1024, 64],
  far0: [0, 768, 128, 256], far1: [128, 768, 128, 256], far2: [256, 768, 128, 256], far3: [384, 768, 128, 256], far4: [512, 768, 128, 256], far5: [640, 768, 128, 256],
  tuft: [768, 768, 128, 128], tall: [896, 768, 128, 128], parsley: [768, 896, 128, 128], dock: [896, 896, 128, 128],
};
export const SPECIES = ['sycamore', 'ash', 'hawthorn', 'birch', 'pine', 'spruce'];
const TAU = Math.PI * 2, mix = (a, b, t) => a + (b - a) * t, clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const sstep = (a, b, v) => { v = clamp((v - a) / (b - a), 0, 1); return v * v * (3 - 2 * v); };

// ------------------------------------------------------------------------------------------------ the sheet, painted
function paintSheet(hash) {
  const cv = document.createElement('canvas'); cv.width = cv.height = SHEET;
  const x = cv.getContext('2d', { willReadFrequently: true });
  let sd = 1, nn = 0; const rnd = () => hash(sd * 7919 + 13, nn++);
  const hsl = (h, s, l) => `hsl(${h.toFixed(1)},${s.toFixed(1)}%,${clamp(l, 0, 100).toFixed(1)}%)`;
  const region = (n, seed, fn) => { const [X, Y, W, H] = R[n]; sd = seed; nn = 0; x.save(); x.beginPath(); x.rect(X, Y, W, H); x.clip(); x.translate(X, Y); fn(W, H); x.restore(); };

  // half a leaf, pointing along +x from the origin, length l; q = 1 or -1: which side
  const LEAF = {
    oval(l, q) { const w = l * 0.5 * q; x.bezierCurveTo(l * 0.25, w * 0.62, l * 0.7, w * 0.55, l, 0); },
    maple(l, q) { for (const [a, b] of [[0.12, 0.34], [-0.02, 0.5], [0.34, 0.46], [0.42, 0.6], [0.6, 0.3], [0.74, 0.24], [1, 0]]) x.lineTo(a * l, b * l * q); },   // pointed lobes
    lobed(l, q) { x.quadraticCurveTo(l * 0.2, l * 0.12 * q, l * 0.3, l * 0.42 * q); x.quadraticCurveTo(l * 0.5, l * 0.4 * q, l * 0.55, l * 0.2 * q); x.quadraticCurveTo(l * 0.8, l * 0.34 * q, l, 0); },   // hawthorn: small, rounded lobes
  };
  // a leaf with a lit half, a shaded half and a midrib. v: brightness 0..1
  const leaf = (kind, px, py, a, l, h, s, v, sq = 1) => {
    x.save(); x.translate(px, py); x.rotate(a); x.scale(1, sq);
    const lit = Math.sin(a) < 0 ? 1 : -1;
    for (const q of [-1, 1]) { x.fillStyle = q === lit ? hsl(h - 5, s * 0.95, 11 + v * 37) : hsl(h, s, 9 + v * 30); x.beginPath(); x.moveTo(0, -q * 0.3); LEAF[kind](l, q); x.lineTo(l, -q * 0.3); x.closePath(); x.fill(); }
    if (l > 9) { x.strokeStyle = hsl(h - 8, s * 0.8, 18 + v * 42); x.lineWidth = Math.max(0.6, l * 0.035); x.beginPath(); x.moveTo(0, 0); x.lineTo(l * 0.92, 0); x.stroke(); }
    x.restore();
  };
  const twig = (x0, y0, x1, y1, w, c, bend = 0) => { x.strokeStyle = c; x.lineWidth = w; x.lineCap = 'round'; x.beginPath(); x.moveTo(x0, y0); x.quadraticCurveTo((x0 + x1) / 2 + bend, (y0 + y1) / 2 - Math.abs(bend), x1, y1); x.stroke(); };
  // a mass of leaves: dark ones at the back, bright at the front and top; leaves on the rim point outwards
  const mass = (W, H, o) => {
    const cx = W / 2, cy = H / 2, rx = W * 0.5 - o.l * 0.8 - 3, ry = H * 0.5 - o.l * 0.8 - 3;
    const rim = a => 0.8 + 0.2 * Math.sin(a * 3 + o.ph) * Math.cos(a * 2 - o.ph);
    for (let k = 0; k < 9; k++) { const a = k / 9 * TAU + rnd(), d = 0.85 * rim(a); twig(cx, cy + ry * 0.3, cx + Math.cos(a) * rx * d, cy + Math.sin(a) * ry * d, 2.2, o.wood, (rnd() - 0.5) * 20); }
    for (let lay = 0; lay < 3; lay++) for (let k = 0; k < o.n; k++) {
      const a = rnd() * TAU, d = Math.sqrt(rnd()) * (lay === 2 ? 0.88 : 1), rr = d * rim(a), px = cx + Math.cos(a) * rx * rr, py = cy + Math.sin(a) * ry * rr;
      const clump = 0.5 + 0.5 * Math.sin(px * o.cf + o.ph) * Math.sin(py * o.cf * 1.15 + o.ph * 2);   // lighter and darker clumps
      const v = clamp([0.12, 0.38, 0.62][lay] + clump * 0.26 + (0.5 - py / H) * 0.34 + (rnd() - 0.5) * 0.2, 0.03, 1);
      const dir = d > 0.72 ? a + (rnd() - 0.5) * 1.4 : rnd() * TAU, droop = Math.atan2(Math.sin(dir) + o.droop, Math.cos(dir));
      o.draw(px, py, droop, o.l * (0.72 + rnd() * 0.5), o.h + (rnd() - 0.5) * o.hv - v * 6, o.s * (0.85 + rnd() * 0.25), v);
    }
  };
  const pinnate = (px, py, a, l, h, s, v) => {   // an ash leaf: pairs of leaflets along a stalk
    const ca = Math.cos(a), sa = Math.sin(a);
    x.strokeStyle = hsl(h - 10, s * 0.7, 14 + v * 34); x.lineWidth = 1; x.beginPath(); x.moveTo(px, py); x.lineTo(px + ca * l, py + sa * l); x.stroke();
    for (let k = 1; k <= 4; k++) for (const sgn of [-1, 1]) leaf('oval', px + ca * l * k * 0.21, py + sa * l * k * 0.21, a + sgn * 0.95, l * 0.42, h, s, clamp(v + (sgn * ca < 0 ? 0.08 : -0.06), 0, 1), 0.85);
    leaf('oval', px + ca * l * 0.9, py + sa * l * 0.9, a, l * 0.42, h, s, v, 0.85);
  };
  region('sycamore', 1, (W, H) => mass(W, H, { n: 150, l: 23, h: 103, hv: 14, s: 36, ph: 1.1, cf: 0.042, droop: 0.35, wood: '#3b3226', draw: (px, py, a, l, h, s, v) => leaf('maple', px, py, a, l, h, s, v, 0.75 + 0.25 * v) }));
  region('ash', 2, (W, H) => mass(W, H, { n: 74, l: 40, h: 101, hv: 14, s: 36, ph: 2.6, cf: 0.045, droop: 0.55, wood: '#57523f', draw: pinnate }));
  region('hawthorn', 3, (W, H) => mass(W, H, { n: 330, l: 15, h: 106, hv: 16, s: 35, ph: 0.4, cf: 0.055, droop: 0.1, wood: '#3a3128', draw: (px, py, a, l, h, s, v) => leaf('lobed', px, py, a, l, h, s, v) }));
  region('birch', 4, (W, H) => {   // long hanging twigs, small leaves
    for (let lay = 0; lay < 3; lay++) for (let k = 0; k < 17; k++) {
      const a = (k + rnd()) / 17, x0 = W * (0.24 + 0.52 * a), y0 = H * (0.1 + rnd() * 0.3 + Math.abs(a - 0.5) * 0.28), x1 = clamp(x0 + (a - 0.5) * W * 0.5 + (rnd() - 0.5) * 24, 12, W - 12), y1 = Math.min(H - 12, y0 + H * (0.36 + rnd() * 0.34) * (1 - Math.abs(a - 0.5) * 0.5));
      twig(x0, y0, x1, y1, 1.3, '#4a3a30', (a - 0.5) * 34);
      for (let j = 0; j < 17; j++) {
        const t = j / 16, u = 1 - t, mx = (x0 + x1) / 2 + (a - 0.5) * 34, my = (y0 + y1) / 2 - Math.abs(a - 0.5) * 34, px = u * u * x0 + 2 * u * t * mx + t * t * x1, py = u * u * y0 + 2 * u * t * my + t * t * y1;
        const v = clamp([0.16, 0.42, 0.68][lay] + (0.5 - py / H) * 0.3 + (rnd() - 0.5) * 0.28, 0.04, 1);
        leaf('oval', px, py, Math.PI / 2 + (j % 2 ? 1 : -1) * (0.5 + rnd() * 0.6), 11 + rnd() * 6, 94 + (rnd() - 0.5) * 12 - v * 4, 38, v, 1.35);
      }
    }
  });
  const needles = (px, py, l, n, h, v, a0 = 0, spread = TAU) => { for (let k = 0; k < n; k++) { const a = a0 + (rnd() - 0.5) * spread, q = l * (0.7 + rnd() * 0.4); x.strokeStyle = hsl(h + (rnd() - 0.5) * 14, 24 + rnd() * 10, 8 + clamp(v + (rnd() - 0.5) * 0.3 - Math.sin(a) * 0.12, 0, 1) * 36); x.lineWidth = 1.5; x.beginPath(); x.moveTo(px, py); x.lineTo(px + Math.cos(a) * q, py + Math.sin(a) * q * 0.9); x.stroke(); } };
  region('pine', 5, (W, H) => {   // separate puffs of needles on dark twigs
    for (let lay = 0; lay < 3; lay++) for (let k = 0; k < [16, 15, 13][lay]; k++) {
      const a = k * 2.4 + lay, d = Math.sqrt((k + 0.4) / 16) * (lay === 2 ? 0.9 : 1), px = W / 2 + Math.cos(a) * d * (W / 2 - 30), py = H / 2 + Math.sin(a) * d * (H / 2 - 32);
      if (!lay) twig(W / 2, H * 0.6, px, py, 1.5, '#3c3026', 4); const v = clamp([0.06, 0.3, 0.55][lay] + (0.5 - py / H) * 0.36, 0, 1);
      needles(px, py + 5, 27, 40, 122, v * 0.55, -Math.PI / 2, 5.6); needles(px, py, 25, 52, 114, v, -Math.PI / 2, 4.2);
    }
  });
  for (const [n, s] of [['spruceA', 6], ['spruceB', 7]]) region(n, s, (W, H) => {   // a bough: trunk end at the left, tip at the right, twigs hanging
    for (let lay = 0; lay < 2; lay++) for (let k = 0; k < 26; k++) {
      const t = (k + rnd()) / 26, sg = k % 2 ? 1 : -1, px = 4 + t * (W - 26), py = H * 0.46 + Math.sin(t * 3) * 5, len = (0.47 * H) * (1 - t * 0.66) * (0.75 + rnd() * 0.4), a = sg * (1.15 - t * 0.45);
      const ex = px + Math.cos(a) * len, ey = py + Math.sin(a) * len; twig(px, py, ex, ey, 1.4, '#3f3025');
      for (let j = 0; j < 7; j++) { const u = j / 6; needles(mix(px, ex, u), mix(py, ey, u), 11, 12, 105, (lay ? 0.52 : 0.18) + (sg < 0 ? 0.12 : -0.05) + t * 0.18, a, 2.6); }
    }
    twig(0, H * 0.46, W - 26, H * 0.48, 3, '#4a3a2c'); for (let j = 0; j < 22; j++) needles(8 + j / 21 * (W - 30), H * 0.47, 12, 9, 102, 0.6 + j / 60, 0, 2.4);
  });
  const px2 = (n, fn) => { const [X, Y, W, H] = R[n], im = x.createImageData(W, H), d = im.data; for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const c = fn(i, j), o = (j * W + i) * 4; d[o] = c[0]; d[o + 1] = c[1]; d[o + 2] = c[2]; d[o + 3] = 255; } x.putImageData(im, X, Y); };
  const noise = (u, v, pu, pv, s) => {   // value noise repeating every pu, pv cells
    const i = Math.floor(u), j = Math.floor(v), f = u - i, g = v - j, a = f * f * (3 - 2 * f), b = g * g * (3 - 2 * g), H = (p, q) => hash(((p % pu) + pu) % pu + s * 101, ((q % pv) + pv) % pv + 7);
    return mix(mix(H(i, j), H(i + 1, j), a), mix(H(i, j + 1), H(i + 1, j + 1), a), b);
  };
  px2('barkGrey', (i, j) => {
    const w = noise(i / 16, j / 32, 8, 8, 1) * 14, r1 = noise((i + w) / 5.33, j / 21.3, 24, 12, 2), r2 = noise((i + w) / 4, j / 16, 32, 16, 3), fine = hash(i, j * 3), moss = sstep(0.55, 0.8, noise(i / 21.3, j / 32, 6, 8, 4));
    const v = 76 + sstep(0.2, 0.75, r1) * 26 + r2 * 22 + fine * 12; return [mix(v * 1.04, v * 0.8, moss), mix(v * 0.97, v * 0.92, moss), mix(v * 0.84, v * 0.5, moss)];
  });
  px2('barkPine', (i, j) => {
    const w = noise(i / 16, j / 16, 8, 16, 5) * 8, pl = noise((i + w) / 5.33, (j + w) / 16, 24, 16, 6), cr = sstep(0.15, 0.6, pl), v = 88 + cr * 24 + noise(i / 4, j / 8, 32, 32, 7) * 26 + hash(i, j) * 10;
    return [v * 1.08, v * 0.86, v * 0.72];
  });
  px2('barkBirch', (i, j) => {
    const base = 172 + noise(i / 16, j / 64, 8, 4, 8) * 34 + hash(i, j) * 8, dash = noise(i / 18.3, j / 3.2, 7, 80, 9) > 0.8 ? 0.42 : 1, dia = noise(i / 32, j / 32, 4, 8, 10) > 0.76 ? 0.3 : 1, v = base * dash * dia; return [v, v * 0.97, v * 0.9];
  });

  // hedge wall: 1024 wide, repeats across; the top fifth is a ragged edge of shoots
  region('hedge', 11, (W, H) => {
    const top = i => H * (0.2 + 0.07 * Math.sin(i / W * TAU * 5) + 0.05 * Math.sin(i / W * TAU * 13 + 1) + 0.03 * Math.sin(i / W * TAU * 29 + 2));
    x.fillStyle = '#141a0c'; x.beginPath(); x.moveTo(0, H); for (let i = 0; i <= W; i += 4) x.lineTo(i, top(i) + 6); x.lineTo(W, H); x.fill();
    const g = x.createLinearGradient(0, H * 0.55, 0, H); g.addColorStop(0, 'rgba(60,48,34,0)'); g.addColorStop(1, 'rgba(70,58,42,.55)'); x.fillStyle = g; x.fillRect(0, H * 0.55, W, H * 0.45);
    for (let k = 0; k < 150; k++) { const px = rnd() * W, y0 = H * (0.7 + rnd() * 0.32), l = H * (0.2 + rnd() * 0.4); twig(px, y0, px + (rnd() - 0.5) * 60, y0 - l, 1 + rnd() * 1.6, hsl(32, 16, 14 + rnd() * 16), (rnd() - 0.5) * 20); }   // stems showing low down
    for (let lay = 0; lay < 3; lay++) for (let k = 0; k < [1500, 1900, 1500][lay]; k++) {
      const px = rnd() * W, tp = top(px), q = rnd(), py = tp + (H - tp) * (lay === 0 ? q : Math.pow(q, 1.25)) - 2, dep = (py - tp) / (H - tp);
      if (lay && rnd() < dep * dep * 0.35) continue;
      const cl = 0.5 + 0.5 * Math.sin(px / W * TAU * 17 + Math.sin(py * 0.06) * 2) * Math.sin(py * 0.07 + Math.sin(px / W * TAU * 9)), v = clamp([0.08, 0.3, 0.52][lay] + cl * 0.34 - dep * 0.2 + (rnd() - 0.5) * 0.22, 0.02, 1);
      const bram = rnd() < 0.55 * sstep(0.35, 0.9, Math.sin(px / W * TAU * 3 + 1 + Math.sin(py * 0.05))), h = (bram ? 112 : 102) + (rnd() - 0.5) * 16 - v * 6, l = (bram ? 15 : 11) + rnd() * 5, a = rnd() * TAU;
      for (const ox of px < 24 ? [0, W] : px > W - 24 ? [0, -W] : [0]) leaf(bram ? 'oval' : 'lobed', px + ox, py, a, l, h, 35, v, bram ? 1.4 : 1);
    }
    for (let k = 0; k < 64; k++) {   // shoots sticking up
      const px = rnd() * W, tp = top(px), l = H * (0.07 + rnd() * 0.12), dx = (rnd() - 0.5) * 14;
      for (const ox of [-W, 0, W]) { if (px + ox < -30 || px + ox > W + 30) continue; twig(px + ox, tp + 8, px + ox + dx, tp - l, 1.5, '#4c4a2a'); for (let j = 0; j < 8; j++) { const u = j / 7; leaf('lobed', px + ox + dx * u, tp + 8 - (l + 8) * u, -Math.PI / 2 + (j % 2 ? 1 : -1) * 0.8, 10 + hash(k, j) * 4, 96, 38, 0.6 + 0.35 * hash(j, k)); } }
    }
  });
  const blade = (px, py, l, lean, w, h, s, v) => { x.fillStyle = hsl(h, s, 12 + v * 42); const ex = px + lean * l, ey = py - l * (1 - Math.abs(lean) * 0.35), mx = px + lean * l * 0.25, my = py - l * 0.62; x.beginPath(); x.moveTo(px - w, py); x.quadraticCurveTo(mx - w, my, ex, ey); x.quadraticCurveTo(mx + w, my, px + w, py); x.fill(); };
  region('grass', 12, (W, H) => { for (let lay = 0; lay < 3; lay++) for (let k = 0; k < 420; k++) { const px = rnd() * W, l = H * (0.42 + rnd() * 0.5) * (0.75 + 0.25 * Math.sin(px / W * TAU * 11)), le = (rnd() - 0.5) * 0.9, h = 88 + rnd() * 16 - (rnd() < 0.1 ? 30 : 0), v = [0.12, 0.38, 0.62][lay] + (rnd() - 0.5) * 0.26; for (const ox of [-W, 0, W]) if (px + ox > -40 && px + ox < W + 40) blade(px + ox, H + 1, l, le, 1.7, h, 40, clamp(v, 0, 1)); } });
  const tuft = (n, seed, cnt, hh, sp, hue, seeds) => region(n, seed, (W, H) => { for (let k = 0; k < cnt; k++) { const u = rnd() - 0.5, l = H * hh * (0.55 + rnd() * 0.45) * (1 - Math.abs(u) * 0.7), v = clamp(0.15 + k / cnt * 0.6 + (rnd() - 0.5) * 0.2, 0, 1), le = u * sp + (rnd() - 0.5) * 0.3; blade(W / 2 + u * W * 0.34, H, l, le, 1.9, hue + rnd() * 14 - (rnd() < 0.12 ? 30 : 0), 36, v * 0.8);
    if (seeds && k > cnt * 0.8) { x.save(); x.translate(W / 2 + u * W * 0.34 + le * l, H - l * (1 - Math.abs(le) * 0.35)); x.rotate(le); x.fillStyle = hsl(50, 26, 38 + rnd() * 14); x.beginPath(); x.ellipse(0, 4, 2.6, 9, 0, 0, 7); x.fill(); x.restore(); } } });
  tuft('tuft', 13, 120, 0.8, 1.5, 88, false); tuft('tall', 14, 105, 0.96, 0.9, 84, true);
  region('parsley', 15, (W, H) => {   // cow parsley: ferny leaves and flat white flower heads
    for (let k = 0; k < 60; k++) { const u = rnd() - 0.5; blade(W / 2 + u * W * 0.3, H, H * (0.25 + rnd() * 0.28), u * 1.9, 1.8, 96, 36, 0.2 + rnd() * 0.45); }
    for (let k = 0; k < 9; k++) { const u = (k + rnd()) / 9 - 0.5, tx = W / 2 + u * W * 0.72, ty = H * (0.14 + rnd() * 0.26 + Math.abs(u) * 0.3); twig(W / 2 + u * 12, H, tx, ty + 5, 1.7, '#66743c', u * 8);
      for (let q = 0; q < 34; q++) { const a = rnd() * TAU, d = Math.sqrt(rnd()) * 13; x.fillStyle = hsl(60, 12, 72 + rnd() * 22); x.beginPath(); x.arc(tx + Math.cos(a) * d, ty + Math.sin(a) * d * 0.42, 1.7, 0, 7); x.fill(); } }
  });
  region('dock', 16, (W, H) => {   // broad leaves from the root and rusty seed spikes
    for (let k = 0; k < 16; k++) { const u = (k + rnd()) / 16 - 0.5, a = -Math.PI / 2 + u * 2.5; leaf('oval', W / 2 + u * 16, H + 2, a, H * (0.4 + rnd() * 0.24) * (1 - Math.abs(u) * 0.25), 100 + rnd() * 12, 36, 0.15 + 0.5 * k / 16 + rnd() * 0.15, 0.62); }
    for (const [u, l] of [[-0.12, 0.72], [0.05, 0.95], [0.16, 0.6]]) { const tx = W / 2 + u * W, L = H * l; twig(W / 2 + u * 30, H, tx, H - L, 2, '#6a4a34', u * 10); for (let j = 0; j < 46; j++) { const t = 0.45 + rnd() * 0.55; x.fillStyle = hsl(14 + rnd() * 10, 32, 20 + rnd() * 16); x.beginPath(); x.arc(mix(W / 2 + u * 30, tx, t) + (rnd() - 0.5) * 11 * (1.3 - t), H - L * t, 1.8, 0, 7); x.fill(); } }
  });
  region('bramble', 17, (W, H) => mass(W, H, { n: 62, l: 20, h: 98, hv: 16, s: 36, ph: 3.3, cf: 0.08, droop: 0.4, wood: '#5b3a34', draw: (px, py, a, l, h, s, v) => leaf('oval', px, py, a, l, h, s, v, 1.45) }));
  region('fern', 18, (W, H) => { for (let k = 0; k < 9; k++) { const u = k / 8 - 0.5, L = H * (0.93 - Math.abs(u) * 0.3), ex = W / 2 + u * W * 0.86, ey = H - L * (1 - Math.abs(u) * 0.9); for (let j = 1; j < 17; j++) { const t = j / 17, qx = mix(mix(W / 2, W / 2 + u * W * 0.3, t), mix(W / 2 + u * W * 0.3, ex, t), t), qy = mix(mix(H, H - L * 0.8, t), mix(H - L * 0.8, ey, t), t), l = 17 * Math.sin(Math.min(1, t * 1.5 + 0.12) * 1.57) * (1.1 - t), dir = Math.atan2(ey - H, ex - W / 2) + u * t; for (const q of [-1, 1]) leaf('oval', qx, qy, dir + q * 1.25, l, 98 + rnd() * 8, 38, 0.3 + rnd() * 0.3 + t * 0.2, 0.75); } } });
  return x.getImageData(0, 0, SHEET, SHEET);
}

// Smaller copies of the sheet, made by hand so that leaves don't thin out in the distance (each region keeps the share of
// solid pixels it has at full size) and don't get dark or pale rims (colour is averaged over solid pixels only).
function buildMips(img, levels) {
  const regs = Object.values(R).map(r => ({ r })), out = [], base = new Uint8ClampedArray(img.data);
  const cover = (d, S, r, k, s) => { let c = 0; const q = 127.5 / s; for (let j = r[1] / k; j < (r[1] + r[3]) / k; j++) for (let i = r[0] / k; i < (r[0] + r[2]) / k; i++) if (d[(j * S + i) * 4 + 3] >= q) c++; return c * k * k / (r[2] * r[3]); };
  for (const g of regs) {   // see-through pixels take the region's average colour
    const r = g.r; let a = 0; const c = [0, 0, 0]; for (let j = r[1]; j < r[1] + r[3]; j++) for (let i = r[0]; i < r[0] + r[2]; i++) { const o = (j * SHEET + i) * 4, w = base[o + 3]; a += w; c[0] += base[o] * w; c[1] += base[o + 1] * w; c[2] += base[o + 2] * w; }
    const avg = a ? c.map(v => v / a) : [90, 100, 60];
    for (let j = r[1]; j < r[1] + r[3]; j++) for (let i = r[0]; i < r[0] + r[2]; i++) { const o = (j * SHEET + i) * 4; if (base[o + 3] < 8) { base[o] = avg[0]; base[o + 1] = avg[1]; base[o + 2] = avg[2]; base[o + 3] = 0; } }
    if (levels > 1) g.cov = cover(base, SHEET, r, 1, 1);
  }
  out.push({ data: new Uint8Array(base.buffer), width: SHEET, height: SHEET });
  let src = base, S = SHEET;
  for (let l = 1; l < levels; l++) {
    const T = S / 2, dst = new Float32Array(T * T * 4), k = SHEET / T;
    for (let j = 0; j < T; j++) for (let i = 0; i < T; i++) {
      const o = (j * T + i) * 4; let a = 0, r = 0, g = 0, b = 0;
      for (const q of [(2 * j * S + 2 * i) * 4, (2 * j * S + 2 * i + 1) * 4, ((2 * j + 1) * S + 2 * i) * 4, ((2 * j + 1) * S + 2 * i + 1) * 4]) { const w = src[q + 3] + 0.5; a += src[q + 3]; r += src[q] * w; g += src[q + 1] * w; b += src[q + 2] * w; }
      const w = a + 2; dst[o] = r / w; dst[o + 1] = g / w; dst[o + 2] = b / w; dst[o + 3] = a / 4;
    }
    const by = new Uint8ClampedArray(dst);
    for (const g of regs) {
      const r = g.r; if (g.cov > 0.995) continue;
      let lo = 0.3, hi = 6; for (let n = 0; n < 9; n++) { const m = (lo + hi) / 2; cover(dst, T, r, k, m) < g.cov ? lo = m : hi = m; }
      const s = (lo + hi) / 2; for (let j = r[1] / k; j < (r[1] + r[3]) / k; j++) for (let i = r[0] / k; i < (r[0] + r[2]) / k; i++) { const o = (j * T + i) * 4 + 3; by[o] = dst[o] * s; }
    }
    out.push({ data: new Uint8Array(by.buffer), width: T, height: T }); src = dst; S = T;
  }
  return out;
}

// ------------------------------------------------------------------------------------------------ geometry
class Batch {   // indexed triangles: position, normal, uv, colour (shade)
  constructor() { this.p = []; this.n = []; this.t = []; this.c = []; this.i = []; }
  v(p, n, u, c) { this.p.push(p[0], p[1], p[2]); this.n.push(n[0], n[1], n[2]); this.t.push(u[0], u[1]); typeof c === 'number' ? this.c.push(c, c, c) : this.c.push(c[0], c[1], c[2]); return this.p.length / 3 - 1; }
  quad(a, b, c, d) { this.i.push(a, b, c, a, c, d); }
  geo(THREE) {
    const g = new THREE.BufferGeometry(), f = (a, n) => new THREE.Float32BufferAttribute(a, n);
    const n = new Int8Array(this.n.length), c = new Uint8Array(this.c.length); for (let k = 0; k < n.length; k++) { n[k] = Math.round(clamp(this.n[k], -1, 1) * 127); c[k] = clamp(Math.round(this.c[k] * 200), 0, 255); }   // (shade 1 is stored as 200: see SHADE)
    g.setAttribute('position', f(this.p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(n, 3, true)); g.setAttribute('uv', f(this.t, 2)); g.setAttribute('color', new THREE.BufferAttribute(c, 3, true)); g.setIndex(this.i); return g;
  }
  get tris() { return this.i.length / 3; }
}
const SHADE = 255 / 200;
const nrm = v => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const uvOf = (r, u, v, pad = 2) => [(r[0] + pad + u * (r[2] - 2 * pad)) / SHEET, (r[1] + pad + v * (r[3] - 2 * pad)) / SHEET];

// a tapering branch along points [x, y, z, radius]
function tube(b, pts, sides, bark, shade) {
  const rings = [];
  for (let k = 0; k < pts.length; k++) {
    const p = pts[k], q = pts[Math.min(k + 1, pts.length - 1)], o = pts[Math.max(k - 1, 0)], d = nrm([q[0] - o[0], q[1] - o[1], q[2] - o[2]]), s = nrm(cross(d, Math.abs(d[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0])), t = cross(s, d), ring = [];
    for (let j = 0; j <= sides; j++) { const a = j / sides * TAU, n = [s[0] * Math.cos(a) + t[0] * Math.sin(a), s[1] * Math.cos(a) + t[1] * Math.sin(a), s[2] * Math.cos(a) + t[2] * Math.sin(a)];
      ring.push(b.v([p[0] + n[0] * p[3], p[1] + n[1] * p[3], p[2] + n[2] * p[3]], n, uvOf(bark, j / sides, k % 2 ? 1 : 0, 3), mix(shade[0], shade[1], k / (pts.length - 1)))); }
    rings.push(ring);
  }
  for (let k = 0; k + 1 < rings.length; k++) for (let j = 0; j < sides; j++) b.quad(rings[k][j], rings[k][j + 1], rings[k + 1][j + 1], rings[k + 1][j]);
}
// a bent leaf-cluster card: a hexagon that fits the round cluster closely, its middle pushed out
function card(b, c, n, size, reg, roll, ln, shade, bow = 0.16) {
  let s = cross([0, 1, 0], n); s = Math.hypot(...s) < 0.05 ? [1, 0, 0] : nrm(s); const u = cross(n, s), cr = Math.cos(roll), sr = Math.sin(roll);
  const S = [0, 1, 2].map(k => s[k] * cr + u[k] * sr), U = [0, 1, 2].map(k => u[k] * cr - s[k] * sr), P = [[0, 0], [-0.5, 0.27], [-0.5, -0.27], [0, -0.5], [0.5, -0.27], [0.5, 0.27], [0, 0.5]];
  const id = P.map(([x, y], k) => { const w = k ? -bow * 0.5 : bow * 0.5, d = [0, 1, 2].map(q => (S[q] * x + U[q] * y + n[q] * w) * size), nn = nrm([ln[0] + d[0] / size * 0.9, ln[1] + d[1] / size * 0.9, ln[2] + d[2] / size * 0.9]);
    return b.v([c[0] + d[0], c[1] + d[1], c[2] + d[2]], nn, uvOf(reg, 0.5 + x, 0.5 - y), shade + y * 0.14); });
  for (let k = 1; k <= 6; k++) b.i.push(id[0], id[k], id[k % 6 + 1]);
}
const ICO = (() => { const t = (1 + Math.sqrt(5)) / 2, V = [[-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0], [0, -1, t], [0, 1, t], [0, -1, -t], [0, 1, -t], [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1]].map(nrm);
  return { V, F: [[0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8], [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]] }; })();
// the solid dark heart of a lobe
function heart(b, c, r, ry, shade, rnd) {
  const off = rnd(), id = ICO.V.map(n => { const k = 0.9 + rnd() * 0.2, p = [c[0] + n[0] * r * k, c[1] + n[1] * ry * k, c[2] + n[2] * r * k]; return b.v(p, n, [off + (n[0] + n[2] * 0.7) * 0.09 * r * 2, (R.hedge[1] + 112 - n[1] * 50) / SHEET], shade * (0.85 + 0.3 * n[1])); });
  for (const f of ICO.F) b.i.push(id[f[0]], id[f[1]], id[f[2]]);
}

// The trees, for a tree of radius 1 standing at the origin. Each returns a Batch.
// (cape: Cape Town's own shapes in the pine's and the hawthorn's places: flat-topped stone pines, and milkwoods bent by the south-easter)
const CAPE_CFG = {
  pine: { bark: R.barkPine, leaf: R.pine, trunk: 0.15, bole: 3.0, lobes: 14, c: [0.1, 4.0, 0], ax: [1.5, 0.42], lr: [0.42, 0.72], sq: 0.52, cards: 7, size: 1.04, heart: 0.62, fill: 12, tint: 1.02 },
  hawthorn: { bark: R.barkGrey, leaf: R.hawthorn, trunk: 0.17, bole: 0.5, lobes: 11, c: [0.75, 1.5, 0.3], ax: [1.12, 0.46], lr: [0.42, 0.78], sq: 0.74, cards: 6, size: 0.92, heart: 0.72, fill: 9, tint: 0.86 },
};
function growTree(sp, hash, cape) {
  const b = new Batch(), rs = SPECIES.indexOf(sp) + 1; let n = 0; const rnd = () => hash(rs * 5167 + 3, n++), pm = a => (rnd() - 0.5) * 2 * a;
  const CFG = cape && CAPE_CFG[sp] || {
    sycamore: { bark: R.barkGrey, leaf: R.sycamore, trunk: 0.2, bole: 1.25, lobes: 11, c: [0, 2.95, 0], ax: [0.95, 1.2], lr: [0.45, 0.95], sq: 0.86, cards: 6, size: 1.22, heart: 0.66, fill: 16, tint: 1 },
    ash: { bark: R.barkGrey, leaf: R.ash, trunk: 0.17, bole: 1.75, lobes: 11, c: [0, 3.55, 0], ax: [1, 1.5], lr: [0.36, 0.74], sq: 0.8, cards: 6, size: 1.16, heart: 0.5, fill: 14, tint: 0.95 },
    hawthorn: { bark: R.barkGrey, leaf: R.hawthorn, trunk: 0.15, bole: 0.62, lobes: 9, c: [0.22, 1.72, 0.08], ax: [0.88, 0.52], lr: [0.36, 0.72], sq: 0.8, cards: 6, size: 0.98, heart: 0.66, fill: 10, tint: 0.95 },
    birch: { bark: R.barkBirch, leaf: R.birch, trunk: 0.11, bole: 1.3, lobes: 12, c: [0.05, 3.3, 0], ax: [0.62, 1.55], lr: [0.3, 0.52], sq: 1.15, cards: 5, size: 1.08, heart: 0.42, fill: 8, tint: 1.06 },
    pine: { bark: R.barkPine, leaf: R.pine, trunk: 0.15, bole: 2.7, lobes: 10, c: [0.05, 4.2, 0], ax: [0.95, 0.95], lr: [0.34, 0.66], sq: 0.6, cards: 7, size: 0.98, heart: 0.6, fill: 10, tint: 1 },
  }[sp];
  if (!CFG) {   // spruce: whorls of drooping boughs round a dark core
    const H = 5.9; tube(b, [[0, -0.15, 0, 0.17], [0, 1, 0, 0.12], [0, H * 0.8, 0, 0.03]], 6, R.barkPine, [0.6, 0.6]);
    const ring = []; for (let k = 0; k < 5; k++) { const y = mix(0.5, H * 0.95, k / 4), r = 0.62 * (1 - k / 4) + 0.02; ring.push([]); for (let j = 0; j <= 7; j++) { const a = j / 7 * TAU, nx = [Math.cos(a), 0.35, Math.sin(a)]; ring[k].push(b.v([nx[0] * r, y, nx[2] * r], nrm(nx), [j / 7 * 0.25, (R.hedge[1] + 70 + (k % 2) * 80) / SHEET], 0.3)); } }
    for (let k = 0; k < 4; k++) for (let j = 0; j < 7; j++) b.quad(ring[k][j + 1], ring[k][j], ring[k + 1][j], ring[k + 1][j + 1]);
    const W = 18; for (let w = 0; w < W; w++) {
      const f = w / (W - 1), y = mix(0.62, H * 0.93, Math.pow(f, 0.92)), len = mix(1.42, 0.26, Math.pow(f, 0.9)), m = w < 6 ? 6 : w < 12 ? 5 : 4;
      for (let k = 0; k < m; k++) {
        const a = (k + (w % 2) * 0.5 + pm(0.2)) / m * TAU, L = len * (0.78 + rnd() * 0.42), dr = mix(0.62, 0.2, f) + pm(0.12), ca = Math.cos(a), sa = Math.sin(a), hw = L * 0.46, reg = rnd() < 0.5 ? R.spruceA : R.spruceB, id = [];
        for (let s = 0; s < 3; s++) { const t = s / 2, r = t * L, yy = y - dr * L * t * (1.35 - 0.5 * t) + (t > 0.9 ? 0.05 * L : 0), wd = hw * [0.95, 1, 0.75][s], sh = mix(0.62, 1.16, t);
          for (const q of [-1, 0, 1]) id.push(b.v([ca * r - sa * wd * q, yy - Math.abs(q) * wd * 0.95, sa * r + ca * wd * q], nrm([ca * 0.8 - sa * q * 0.5, 0.75, sa * 0.8 + ca * q * 0.5]), uvOf(reg, t, 0.5 + q * 0.5), sh - Math.abs(q) * 0.08)); }
        for (let s = 0; s < 2; s++) for (let q = 0; q < 2; q++) b.quad(id[s * 3 + q], id[s * 3 + q + 1], id[s * 3 + q + 4], id[s * 3 + q + 3]);
      }
    }
    for (let k = 0; k < 2; k++) { const a = k * 1.57, id = [[-1, 0], [1, 0], [1, 1], [-1, 1]].map(([q, t]) => b.v([Math.cos(a) * q * 0.13, H * 0.88 + t * 0.62, Math.sin(a) * q * 0.13], [0, 1, 0], uvOf(R.spruceA, 0.45 + t * 0.55, 0.5 + q * 0.35), 0.95)); b.quad(...id); }
    b.h = H * 0.98; return b;
  }
  const { c, ax } = CFG, cy = c[1], lobes = [], top = cy + ax[1];
  for (let k = 0; k < CFG.lobes; k++) {   // lobes spread round the crown on a spiral
    const f = (k + 0.5) / CFG.lobes, y = 1 - 2 * f, rad = Math.sqrt(1 - y * y), a = k * 2.39996 + pm(0.35), r = mix(CFG.lr[0], CFG.lr[1], rnd()), sk = 0.84 + rnd() * 0.3;
    lobes.push({ p: [c[0] + Math.cos(a) * rad * ax[0] * sk, cy + y * ax[1] * (0.9 + rnd() * 0.2), c[2] + Math.sin(a) * rad * ax[0] * sk], r });
  }
  // hearts first (they hide what's behind them), then wood, then leaves
  if (CFG.heart > 0.7 && sp !== 'pine') heart(b, c, ax[0] * 0.8, ax[1] * 0.8, 0.5, rnd);
  for (const l of lobes) heart(b, l.p, l.r * CFG.heart, l.r * CFG.heart * CFG.sq, 0.74, rnd);
  const lean = [pm(0.1), pm(0.1)], T = CFG.trunk, wob = sp === 'hawthorn' ? 0.16 : sp === 'pine' ? 0.1 : 0.06;
  const spine = [[0, -0.2, 0, T * 1.5], [0, 0.12, 0, T * 1.08], [lean[0] * 0.5 + pm(wob), CFG.bole * 0.55, lean[1] * 0.5 + pm(wob), T * 0.88], [lean[0] + pm(wob), CFG.bole, lean[1] + pm(wob), T * 0.78], [c[0] * 0.7 + pm(wob), mix(CFG.bole, top, 0.45), c[2] * 0.7 + pm(wob), T * 0.48], [c[0], mix(CFG.bole, top, 0.86), c[2], T * 0.14]];
  tube(b, spine, 7, CFG.bark, [sp === 'birch' ? 0.85 : 0.9, 0.62]);
  for (const l of lobes) {   // a branch out to each lobe
    const y0 = clamp(l.p[1] - Math.hypot(l.p[0], l.p[2]) * (sp === 'pine' ? 0.3 : 0.95) - 0.1, CFG.bole * 0.85, top), f = clamp((y0 - CFG.bole) / (top - CFG.bole), 0, 1), s = [mix(spine[3][0], spine[5][0], f), y0, mix(spine[3][2], spine[5][2], f)], w = T * mix(0.46, 0.2, f);
    tube(b, [[...s, w], [mix(s[0], l.p[0], 0.55) + pm(0.06), mix(s[1], l.p[1], 0.42), mix(s[2], l.p[2], 0.55) + pm(0.06), w * 0.7], [...l.p, w * 0.25]], 4, CFG.bark, [0.62, 0.5]);
  }
  for (const l of lobes) for (let k = 0; k < CFG.cards; k++) {
    const f = (k + 0.5) / CFG.cards, y = 0.95 - 1.55 * f, q = Math.sqrt(Math.max(0, 1 - y * y)), a = k * 2.4 + l.r * 40, o = [Math.cos(a) * q, y, Math.sin(a) * q];
    const p = [l.p[0] + o[0] * l.r * 0.78, l.p[1] + o[1] * l.r * 0.78 * CFG.sq, l.p[2] + o[2] * l.r * 0.78];
    const big = nrm([(p[0] - c[0]) / ax[0], (p[1] - cy) / ax[1] + 0.25, (p[2] - c[2]) / ax[0]]), face = nrm([o[0] + pm(0.55), sp === 'birch' ? o[1] * 0.3 : o[1] * 0.9 + pm(0.35) + 0.1, o[2] + pm(0.55)]), ln = nrm([o[0] * 0.55 + big[0], o[1] * 0.55 + big[1] + 0.15, o[2] * 0.55 + big[2]]);
    const out = Math.hypot((p[0] - c[0]) / (ax[0] + 0.6), (p[1] - cy) / (ax[1] + 0.6), (p[2] - c[2]) / (ax[0] + 0.6)), sh = CFG.tint * clamp(0.5 + out * 0.42 + o[1] * 0.2 + (p[1] - cy) / ax[1] * 0.1 + pm(0.07), 0.38, 1.22);
    card(b, p, face, CFG.size * (0.86 + rnd() * 0.3) * (0.7 + l.r * 0.42), CFG.leaf, sp === 'birch' ? pm(0.25) : pm(0.7), ln, sh);
  }
  for (let k = 0; k < CFG.fill; k++) {
    const y = 0.92 - 1.75 * (k + rnd()) / CFG.fill, q = Math.sqrt(Math.max(0, 1 - y * y)), a = k * 2.4 + 1.1, o = [Math.cos(a) * q, y, Math.sin(a) * q], d = 1.12 + rnd() * 0.24;
    card(b, [c[0] + o[0] * ax[0] * d, cy + o[1] * ax[1] * d, c[2] + o[2] * ax[0] * d], nrm([o[0] + pm(0.8), o[1] * 0.6 + pm(0.5) + 0.15, o[2] + pm(0.8)]), CFG.size * (0.62 + rnd() * 0.35), CFG.leaf, sp === 'birch' ? pm(0.25) : pm(1), nrm([o[0], o[1] + 0.3, o[2]]), CFG.tint * clamp(0.93 + y * 0.2 + pm(0.08), 0.5, 1.2));
  }
  b.h = 0; for (let k = 1; k < b.p.length; k += 3) b.h = Math.max(b.h, b.p[k]); return b;
}

// ------------------------------------------------------------------------------------------------ all of it together
export function createFoliage({ THREE, renderer, scene, trees = [], hedges = [], verge = [], bushes = [], groundH, hash, cape = false, anisotropy = 4, msaa = renderer.getContext().getContextAttributes().antialias }) {
  const t0 = performance.now(), group = new THREE.Group(); group.name = 'foliage'; scene.add(group);
  const img = paintSheet(hash);
  const mkTex = (im, levels) => { const m = buildMips(im, levels), t = new THREE.DataTexture(m[0].data, SHEET, SHEET, THREE.RGBAFormat); t.mipmaps = m; t.generateMipmaps = false; t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; t.wrapT = THREE.ClampToEdgeWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = levels > 1 ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter; t.anisotropy = anisotropy; t.needsUpdate = true; return t; };
  const U = { uTime: { value: 0 }, uLod: { value: new THREE.Vector2(1000, 160) }, uDet: { value: new THREE.Vector2(760, 200) } };

  // Lambert, plus: light that comes through leaves (a softer turn from lit to shaded), a slow sway, the shade range, and the
  // dissolve between near and far. mode: 'tree' | 'far' | 'hedge' | 'detail'
  const IGN = 'fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))))';
  const material = (map, mode) => {
    const m = new THREE.MeshLambertMaterial({ map, vertexColors: true, alphaTest: 0.5, side: mode === 'hedge' || mode === 'far' ? THREE.FrontSide : THREE.DoubleSide, alphaToCoverage: msaa });
    if (mode === 'hedge') m.shadowSide = THREE.FrontSide;
    m.onBeforeCompile = sh => {
      Object.assign(sh.uniforms, U); const fade = mode !== 'hedge';
      sh.vertexShader = `uniform float uTime; uniform vec2 uLod, uDet; ${fade ? 'varying float vFd;' : ''} ${mode === 'far' ? 'attribute float aCell;' : ''}\n` + sh.vertexShader
        .replace('#include <color_vertex>', `#include <color_vertex>\n vColor *= ${SHADE.toFixed(4)};`)
        .replace('#include <uv_vertex>', mode === 'far' ? `#include <uv_vertex>\n vMapUv.x += aCell * ${(128 / SHEET).toFixed(4)};` : '#include <uv_vertex>')
        .replace('#include <beginnormal_vertex>', mode === 'far' ? `
          vec3 fO = instanceMatrix[3].xyz; vec2 fD = normalize(cameraPosition.xz - fO.xz); vec3 fR = vec3(fD.y, 0.0, -fD.x);
          vec3 objectNormal = normalize(vec3(fD.x, 0.0, fD.y) * 0.75 + fR * position.x * 1.5 + vec3(0.0, position.y * 1.1 - 0.2, 0.0));` : '#include <beginnormal_vertex>')
        .replace('#include <begin_vertex>', mode === 'far' ? 'vec3 transformed = fR * position.x + vec3(0.0, position.y, 0.0);'
          : mode === 'tree' ? `vec3 transformed = position; { vec2 o = instanceMatrix[3].xz; float w = position.y * position.y * 0.0016; transformed.x += w * sin(uTime * 1.1 + o.x * 0.01 + position.y); transformed.z += w * 0.8 * sin(uTime * 0.83 + o.y * 0.013 + position.x * 2.0); }`
          : '#include <begin_vertex>')
        .replace('#include <fog_vertex>', `#include <fog_vertex>\n ${mode === 'tree' || mode === 'far' ? 'vFd = 1.0 - smoothstep(uLod.x - uLod.y, uLod.x, distance(cameraPosition.xz, instanceMatrix[3].xz));' : mode === 'detail' ? 'vFd = 1.0 - smoothstep(uDet.x - uDet.y, uDet.x, distance(cameraPosition.xz, transformed.xz));' : ''}`);
      sh.fragmentShader = (fade ? 'varying float vFd;\n' : '') + sh.fragmentShader
        .replace('#include <map_fragment>', `${fade ? `if (${mode === 'far' ? `vFd > ${IGN}` : `vFd <= ${IGN}`}) discard;` : ''}\n vec4 sampledDiffuseColor = texture2D(map, vMapUv, ${mode === 'far' ? '-0.4' : '-0.8'}); diffuseColor *= sampledDiffuseColor;`)
        .replace('#include <normal_fragment_begin>', 'vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;')
        .replace('#include <lights_lambert_pars_fragment>', THREE.ShaderChunk.lights_lambert_pars_fragment.replace('saturate( dot( geometryNormal, directLight.direction ) )', 'saturate( dot( geometryNormal, directLight.direction ) * 0.74 + 0.26 )'));
    };
    m.customProgramCacheKey = () => 'foliage-' + mode; return m;
  };

  // ---- the near trees' shapes, and pictures of them for far away
  const shapes = SPECIES.map(s => growTree(s, hash, cape)), geos = shapes.map(b => b.geo(THREE)), box = shapes.map(b => { let w = 0; for (let k = 0; k < b.p.length; k += 3) w = Math.max(w, Math.abs(b.p[k])); return { w, h: b.h + 0.06 }; });
  let tex = mkTex(img, 1);
  {
    const K = 3, rw = 128 * K, rh = 256 * K, rt = new THREE.WebGLRenderTarget(rw, rh), px = new Uint8Array(rw * rh * 4), sc = new THREE.Scene();
    const bm = new THREE.MeshBasicMaterial({ map: tex, vertexColors: true, alphaTest: 0.5, side: THREE.DoubleSide });
    bm.onBeforeCompile = sh => {   // colour x shade x a little light from above, stored the way the sheet is (sRGB)
      sh.vertexShader = 'varying float vUp;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>\n vUp = normal.y; vColor *= ${SHADE.toFixed(4)};`);
      sh.fragmentShader = 'varying float vUp;\n' + sh.fragmentShader.replace('#include <colorspace_fragment>', 'gl_FragColor = vec4(pow(clamp(gl_FragColor.rgb * (0.82 + 0.34 * vUp), 0.0, 1.0), vec3(1.0 / 2.2)), 1.0);');
    };
    const old = { rt: renderer.getRenderTarget(), cc: renderer.getClearColor(new THREE.Color()), ca: renderer.getClearAlpha(), sa: renderer.shadowMap.autoUpdate, su: renderer.shadowMap.needsUpdate };
    renderer.setClearColor(0x000000, 0); renderer.shadowMap.autoUpdate = false;
    SPECIES.forEach((s, k) => {
      const m = new THREE.Mesh(geos[k], bm), { w, h } = box[k], cam = new THREE.OrthographicCamera(-w, w, h, 0, 0.1, 40); cam.position.set(0, 0, 20); sc.add(m);
      renderer.setRenderTarget(rt); renderer.clear(); renderer.render(sc, cam); renderer.readRenderTargetPixels(rt, 0, 0, rw, rh, px); sc.remove(m);
      const [X, Y, W, H] = R['far' + k];
      for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
        let a = 0, r = 0, g = 0, b = 0; for (let v = 0; v < K; v++) for (let u = 0; u < K; u++) { const o = (((H - 1 - j) * K + v) * rw + i * K + u) * 4; if (px[o + 3]) { a++; r += px[o]; g += px[o + 1]; b += px[o + 2]; } }
        const o = ((Y + j) * SHEET + X + i) * 4, edge = i < 1 || i > W - 2 || j < 1; img.data[o] = a ? r / a : 0; img.data[o + 1] = a ? g / a : 0; img.data[o + 2] = a ? b / a : 0; img.data[o + 3] = edge ? 0 : a / (K * K) * 255;
      }
    });
    renderer.setRenderTarget(old.rt); renderer.setClearColor(old.cc, old.ca); renderer.shadowMap.autoUpdate = old.sa; renderer.shadowMap.needsUpdate = old.su; rt.dispose(); bm.dispose(); tex.dispose(); tex = mkTex(img, 6);
  }

  // ---- which tree is what: mixed by neighbourhood, so conifers stand together
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), V = new THREE.Vector3(), S = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0), C = new THREE.Color();
  const list = trees.map((t, i) => {
    const nb = hash(Math.floor(t.x / 1300) + 501, Math.floor(t.y / 1300) + 77), h = hash(i, 77), mixes = nb < 0.2 ? [0.1, 0.2, 0.28, 0.36, 0.44, 1] : nb < 0.34 ? [0.12, 0.26, 0.36, 0.5, 0.95, 1] : nb < 0.55 ? [0.18, 0.4, 0.62, 0.96, 0.98, 1] : [0.36, 0.7, 0.88, 0.96, 0.985, 1];
    const sp = t.sp ?? mixes.findIndex(v => h < v), r = t.r * (0.92 + hash(i, 5) * 0.2), y = (sp === 2 ? 1.05 : 0.92) + hash(i, 6) * 0.22;
    const wa = (hash(i, 9) - 0.5) * 0.16, li = 0.88 + hash(i, 8) * 0.26;
    return { x: t.x, z: t.y, g: groundH(t.x, t.y) - r * 0.04, r, y, sp, a: hash(i, 3) * TAU, c: [li * (1 + wa), li, li * (1 - Math.abs(wa) * 0.8)], d: 0 };
  });
  const dyn = im => { im.setColorAt(0, C.set('#fff')); im.count = 0; im.frustumCulled = false; im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); im.instanceColor.setUsage(THREE.DynamicDrawUsage); group.add(im); return im; };
  const tm = material(tex, 'tree'), near = SPECIES.map((s, k) => {
    const n = list.reduce((c, t) => c + (t.sp === k), 0), im = dyn(new THREE.InstancedMesh(geos[k], tm, Math.max(1, n))); im.castShadow = im.receiveShadow = true; im.name = 'trees-' + s; return im;
  });
  // far: the corners are cut off (nothing there on any tree), a bit less to fill
  const fb = new Batch(), fv = (x, y) => fb.v([x, y, 0], [0, 0, 1], uvOf(R.far0, 0.5 + x / 2, 1 - y, 0.5), 1); { const e = cape ? 0.92 : 0.72, f = cape ? 0.7 : 0.42, id = [fv(-0.62, 0), fv(0.62, 0), fv(1, 0.2), fv(1, e), fv(f, 1), fv(-f, 1), fv(-1, e), fv(-1, 0.2)]; for (let k = 1; k < 7; k++) fb.i.push(id[0], id[k], id[k + 1]); }
  const fg = fb.geo(THREE), cell = new THREE.InstancedBufferAttribute(new Float32Array(Math.max(1, list.length)), 1); cell.setUsage(THREE.DynamicDrawUsage); fg.setAttribute('aCell', cell);
  const far = dyn(new THREE.InstancedMesh(fg, material(tex, 'far'), Math.max(1, list.length))); far.name = 'trees-far';

  // ---- hedges. Everything that varies comes from the position, so neighbouring lengths always meet.
  const vn = (x, z, s, k) => { x /= s; z /= s; const i = Math.floor(x), j = Math.floor(z), f = x - i, g = z - j, a = f * f * (3 - 2 * f), b = g * g * (3 - 2 * g); return mix(mix(hash(i + k, j), hash(i + 1 + k, j), a), mix(hash(i + k, j + 1), hash(i + 1 + k, j + 1), a), b); };
  const TILE = 1600, tiles = new Map(), tileOf = (x, z) => { const i = Math.floor(x / TILE), j = Math.floor(z / TILE), k = i + ',' + j; let t = tiles.get(k); if (!t) tiles.set(k, t = { x: (i + 0.5) * TILE, z: (j + 0.5) * TILE, body: new Batch(), det: new Batch() }); return t; };
  const hv = f => (R.hedge[1] + 1 + f * (R.hedge[3] - 2)) / SHEET, gv = f => (R.grass[1] + 1 + f * (R.grass[3] - 2)) / SHEET;
  const ends = new Map(), ek = (x, z) => Math.round(x) + ',' + Math.round(z);
  for (const h of hedges) { const l = Math.hypot(h.bx - h.ax, h.by - h.ay) || 1; for (const k of [ek(h.ax, h.ay), ek(h.bx, h.by)]) { let e = ends.get(k); if (!e) ends.set(k, e = { n: 0, x: 0, z: 0 }); e.n++; e.x += (h.bx - h.ax) / l; e.z += (h.by - h.ay) / l; } }
  let hedgeLen = 0;
  hedges.forEach((h, hi) => {
    const dx = h.bx - h.ax, dz = h.by - h.ay, L = Math.hypot(dx, dz); if (L < 1) return; hedgeLen += L;
    const ux = dx / L, uz = dz / L, nx0 = -uz, nz0 = ux, eA = ends.get(ek(h.ax, h.ay)), eB = ends.get(ek(h.bx, h.by)), nA = eA.n === 2 && Math.hypot(eA.x, eA.z) > 1.6 ? nrm([-eA.z, 0, eA.x]) : [nx0, 0, nz0], nB = eB.n === 2 && Math.hypot(eB.x, eB.z) > 1.6 ? nrm([-eB.z, 0, eB.x]) : [nx0, 0, nz0], road = h.kind !== 'field', T = tileOf((h.ax + h.bx) / 2, (h.ay + h.by) / 2), b = T.body, d = T.det, st = Math.max(1, Math.round(L / (road ? 24 : 40))), W = h.w || (road ? 11 : 9), u0 = h.u || 0;
    const sect = (s, kw = 1, kh = 1) => {   // a slice across the hedge
      const nx = mix(nA[0], nB[0], clamp(s / L, 0, 1)), nz = mix(nA[2], nB[2], clamp(s / L, 0, 1));
      const x = h.ax + ux * s, z = h.ay + uz * s, hh = (h.h || (road ? 25 : 19)) * kh * (0.8 + 0.42 * vn(x, z, 46, 11)), off = (vn(x, z, 70, 23) - 0.5) * (road ? 5 : 7), g = groundH(x, z) - 1.5, c = 0.86 + 0.24 * vn(x, z, 260, 31), warm = vn(x, z, 330, 47), tint = v => [v * c * (0.94 + warm * 0.18), v * c, v * c * (1.02 - warm * 0.14)];
      return { x, z, nx, nz, hh, g, u: (u0 + s) / 150, tint, side: [-1, 1].map(q => { const w = W * kw * (0.82 + 0.42 * vn(x + q * 31, z - q * 17, 30, 5)), at = (o, y) => [x + nx * (q * o + off), g + y, z + nz * (q * o + off)]; return { w, at }; }) };
    };
    let prev = null;
    const e0 = eA.n < 2 ? -1 : 0, e1 = eB.n < 2 ? st + 1 : st;   // where the hedge stops it rounds off
    for (let k = e0; k <= e1; k++) {
      const c = k < 0 ? sect(-9, 0.5, 0.74) : k > st ? sect(L + 9, 0.5, 0.74) : sect(L * k / st), nx = c.nx, nz = c.nz;
      for (const q of [0, 1]) {
        const s = c.side[q], sg = q ? 1 : -1, n = (o, y) => nrm([nx * sg * o, y, nz * sg * o]);
        s.id = [b.v(s.at(s.w * 0.86, 0), n(1, 0.05), [c.u, hv(0.985)], c.tint(0.5)), b.v(s.at(s.w * 1.12, c.hh * 0.5), n(1, 0.3), [c.u, hv(0.56)], c.tint(0.86)), b.v(s.at(s.w * 0.62, c.hh * 1.16), n(0.7, 0.9), [c.u, hv(0)], c.tint(1.12))];
        s.cap = b.v(s.at(s.w * 0.8, c.hh * 0.86), [0, 1, 0], [c.u + q * 0.07, hv(q ? 0.36 : 0.62)], c.tint(0.98));
      }
      if (prev) {
        for (const q of [0, 1]) { const A = prev.side[q].id, B = c.side[q].id; for (let r = 0; r < 2; r++) q ? b.quad(A[r], B[r], B[r + 1], A[r + 1]) : b.quad(B[r], A[r], A[r + 1], B[r + 1]); }
        b.quad(prev.side[1].cap, c.side[1].cap, c.side[0].cap, prev.side[0].cap);
      }
      if (k < 0 || k > st) {
        const o = k < 0 ? [0, 1] : [1, 0], e = o.map((q, m) => [[0.86, 0, 0.985, 0.5], [1.12, 0.5, 0.56, 0.8], [0.62, 1.16, 0, 1.05]].map(([w, y, v, sh]) => b.v(c.side[q].at(c.side[q].w * w, c.hh * y), nrm([nx * (m - 0.5) * (k < 0 ? 1 : -1) + ux * (k < 0 ? -1 : 1), 0.3, nz * (m - 0.5) * (k < 0 ? 1 : -1) + uz * (k < 0 ? -1 : 1)]), [c.u + m * 0.08, hv(v)], c.tint(sh))));
        for (let r = 0; r < 2; r++) b.quad(e[0][r], e[1][r], e[1][r + 1], e[0][r + 1]);
      }   // its blunt end
      if (prev && h.det !== false && k > 0 && k <= st) {   // near the camera: long grass at the foot, and sprigs that break up the outline
        for (const q of [0, 1]) { const A = prev.side[q], B = c.side[q], sg = q ? 1 : -1, tt = c.tint(0.95), g0 = 7 + 5 * vn(c.x, c.z, 25, 61 + q), id = [[A, prev, 1.3, 0, 1], [B, c, 1.3, 0, 1], [B, c, 1.75, g0, 0], [A, prev, 1.75, g0, 0]].map(([s, e, o, y, v]) => d.v(s.at(s.w * o, y), [nx * sg * 0.3, 0.95, nz * sg * 0.3], [e.u * 1.15 + q * 0.37, gv(v)], v ? 0.62 : tt)); d.quad(...id); }
        const m = road ? 3 : 2; for (let j = 0; j < m; j++) {
          const r = (e, f) => hash(hi * 31 + k * 7 + j, e + f * 3), t = r(1, 1), q = r(2, 1) < 0.5 ? 0 : 1, sg = q ? 1 : -1, x = mix(prev.x, c.x, t), z = mix(prev.z, c.z, t), hh = mix(prev.hh, c.hh, t), g = mix(prev.g, c.g, t), topc = j === 0 || r(3, 1) < 0.35, y = topc ? hh * (0.86 + r(4, 1) * 0.16) : hh * (0.3 + r(4, 1) * 0.42), o = topc ? W * 0.45 * (r(5, 1) * 2 - 1) : W * 0.98 * sg, face = nrm([nx * (topc ? sg * 0.9 : sg) + ux * (r(6, 1) - 0.5) * 1.2, topc ? 0.35 : 0.25, nz * (topc ? sg * 0.9 : sg) + uz * (r(6, 1) - 0.5) * 1.2]);
          card(d, [x + nx * o, g + y, z + nz * o], face, (road ? 15 : 14) * (0.75 + r(7, 1) * 0.6), !topc && r(8, 1) < 0.3 ? R.bramble : R.hawthorn, (r(9, 1) - 0.5) * 1.2, nrm([nx * sg * 0.6, topc ? 0.9 : 0.35, nz * sg * 0.6]), topc ? 1.02 : 0.84);
        }
      }
      prev = c;
    }
  });
  // ---- low bushes out on the hill (gorse): { x, y, r, t }: a dark heart, and sprigs over it near the camera; t tints the sprigs
  bushes.forEach((q, i) => {
    const T = tileOf(q.x, q.y); let n = 0; const rnd = () => hash(i * 71 + 5, 900 + n++), lobes = 2 + Math.floor(rnd() * 2);
    for (let l = 0; l < lobes; l++) {
      const a = rnd() * TAU, o = l ? q.r * 0.7 : 0, r = q.r * (l ? 0.62 : 0.85), x = q.x + Math.cos(a) * o, z = q.y + Math.sin(a) * o, g = groundH(x, z), hy = r * 0.72;
      const m0 = T.body.c.length; heart(T.body, [x, g + hy * 0.3, z], r * 0.9, hy, 0.8, rnd); if (q.t) for (let j = m0; j < T.body.c.length; j++) T.body.c[j] *= mix(1, q.t[(j - m0) % 3], 0.9);
      for (let k = 0; k < 7; k++) { const b = k * 2.4 + a, e = 0.15 + 0.85 * rnd(), c = Math.sqrt(1 - e * e * 0.8), d = [Math.cos(b) * c, e, Math.sin(b) * c], s = 0.8 + rnd() * 0.4; card(T.det, [x + d[0] * r * 0.86, g + hy * 0.3 + e * hy * 0.92, z + d[2] * r * 0.86], nrm([d[0], d[1] + 0.3, d[2]]), r * 1.05 * s, R.hawthorn, rnd() * 6, nrm([d[0] * 0.6, 0.9, d[2] * 0.6]), 1); if (q.t) { const cc = T.det.c, m = cc.length; for (let j = m - 21; j < m; j += 3) for (let u = 0; u < 3; u++) cc[j + u] *= q.t[u]; } }
    }
  });
  // ---- verge growth: { x, y, k } k = 0 tuft, 1 tall seeding grass, 2 cow parsley, 3 dock or nettles, 4 fern
  verge.forEach((v, i) => {
    const d = tileOf(v.x, v.y).det, k = v.k !== undefined ? v.k : (h => h < 0.52 ? 0 : h < 0.78 ? 1 : h < 0.88 ? 2 : h < 0.95 ? 3 : 4)(hash(i, 91)), reg = [R.tuft, R.tall, R.parsley, R.dock, R.fern][k], s = (v.s || 1) * [9, 13, 18, 12, 13][k] * (0.72 + hash(i, 92) * 0.6), a = hash(i, 93) * Math.PI, g = groundH(v.x, v.y) - 0.6, sh = [1.1, 1.08, 1.05, 1, 1.05][k] * (0.92 + hash(i, 94) * 0.2);
    for (const e of [0, 1.45]) { const ca = Math.cos(a + e) * s * 0.55, sa = Math.sin(a + e) * s * 0.55, id = [[-1, 0], [1, 0], [1, 1], [-1, 1]].map(([q, t]) => d.v([v.x + ca * q, g + t * s, v.y + sa * q], [0, 1, 0], uvOf(reg, 0.5 + q * 0.5, 1 - t, 1), v.t ? v.t.map(c => c * sh * (0.6 + 0.42 * t)) : sh * (0.6 + 0.42 * t))); d.quad(...id); }
  });
  const hm = material(tex, 'hedge'), dm = material(tex, 'detail'), TL = [], stats = { bodyTris: 0, detTris: 0 };
  for (const t of tiles.values()) {
    const e = { x: t.x, z: t.z };
    for (const k of ['body', 'det']) if (t[k].i.length) { const g = t[k].geo(THREE); g.computeBoundingSphere(); const m = e[k] = new THREE.Mesh(g, k === 'body' ? hm : dm); m.castShadow = k === 'body'; m.receiveShadow = true; m.matrixAutoUpdate = false; m.name = 'hedge-' + k; group.add(m); stats[k + 'Tris'] += t[k].tris; }
    TL.push(e);
  }

  // ---- every frame: sort out which trees are near, which tiles matter
  const o = { q: 2, two: false }, last = []; let fogEnd = 4200;
  const LOD = [[520, 60], [820, 80], [1050, 90]], DET = [[0, 1], [560, 160], [760, 220]];
  function apply() { const l = LOD[o.q], d = DET[o.q], k = o.two ? 0.72 : 1; U.uLod.value.set(l[0] * k, l[1] * k); U.uDet.value.set(d[0] * k, d[1] * k); last.length = 0; }
  const put = (im, t, w, h) => { const n = im.count++; if (im === far) { M.makeScale(w * t.r, h * t.r * t.y, w * t.r); M.setPosition(t.x, t.g, t.z); cell.array[n] = t.sp; } else M.compose(V.set(t.x, t.g, t.z), Q.setFromAxisAngle(Y, t.a), S.set(t.r, t.r * t.y, t.r)); M.toArray(im.instanceMatrix.array, n * 16); im.instanceColor.array.set(t.c, n * 3); };
  const flush = im => { for (const a of [im.instanceMatrix, im.instanceColor]) { a.clearUpdateRanges(); a.addUpdateRange(0, im.count * a.itemSize); a.needsUpdate = true; } im.visible = im.count > 0; };
  function update(cams, time = 0) {   // cams: the camera, or both of them in 2-player
    if (!Array.isArray(cams)) cams = [cams];
    U.uTime.value = time;
    if (last.length === cams.length && cams.every((c, k) => Math.hypot(c.position.x - last[k][0], c.position.z - last[k][1]) < 20)) return;
    last.length = 0; for (const c of cams) last.push([c.position.x, c.position.z]);
    const r0 = U.uLod.value.x, band = U.uLod.value.y, rd = U.uDet.value.x;
    for (const t of list) { t.d = 1e9; for (const c of last) t.d = Math.min(t.d, Math.hypot(t.x - c[0], t.z - c[1])); }
    list.sort((a, b) => a.d - b.d);   // nearest first, so they hide what's behind
    for (const im of near) im.count = 0; far.count = 0;
    for (const t of list) { if (t.d > fogEnd + 200) break; if (t.d < r0 + 24) put(near[t.sp], t); if (t.d > r0 - band - 24 || last.length > 1) put(far, t, box[t.sp].w, box[t.sp].h); }
    near.forEach(flush); flush(far); cell.clearUpdateRanges(); cell.addUpdateRange(0, far.count); cell.needsUpdate = true;
    for (const t of TL) { let d = 1e9; for (const c of last) d = Math.min(d, Math.hypot(Math.max(0, Math.abs(t.x - c[0]) - TILE / 2 - 60), Math.max(0, Math.abs(t.z - c[1]) - TILE / 2 - 60))); if (t.body) t.body.visible = d < fogEnd; if (t.det) t.det.visible = d < rd; }
  }
  apply();
  const ms = performance.now() - t0;
  return {
    group, texture: tex, image: img, near, far, list,
    update,
    setQuality(q, two = false) { o.q = clamp(q, 0, 2); o.two = two; apply(); },
    setFogEnd(v) { fogEnd = v; last.length = 0; },
    stats: () => ({ trees: list.length, hedgeLen: Math.round(hedgeLen), hedgeBodyTris: stats.bodyTris, hedgeDetailTris: stats.detTris, tiles: TL.length, treeTris: Object.fromEntries(SPECIES.map((s, k) => [s, shapes[k].tris])), nearNow: near.map(m => m.count), farNow: far.count, buildMs: Math.round(ms) }),
  };
}
