// Dezzie's Donegal Dash: the two-wheelers, a sidecar outfit and a farm quad, with whoever's riding them.
// makeBikes(H) returns { honda50, racer, tourer, vintage, quad }, each (L, addWheelObj, c) => { arm, tail, rider }, like real/cars.js.
// Every one of them is made up: no maker's names or badges.
//
// Frame: +x forward, +y up, +z right, wheels stand on y = 0. About 17 units a metre (a touch big, so they hold their own beside the cars).
// How it works
//   Bike: lofts (a smooth skin through a row of ovals) and bent pipes, all merged in one mesh. What turns with the
//   handlebars (fork, lamp, bars, front mudguard, front wheel) is a second one, on its own group.
//   Rider: one skin mesh posed without bones. person() works out a whole body from where the hips, hands and feet go;
//   it's run once per pose (sitting, tucked in, leaning, in the air...) and the differences are morph targets, so the
//   hands stay on the grips and the boots on the pegs whatever is mixed. The scarf's wave is two of them, a quarter turn apart.
//   Detail: one 1024 sheet drawn here in code (paintwork seen from the side, spokes, plates, tweed).
//   Material: the cars' cheap Lambert shader with a worked-out sky reflection.
//   Draw calls: body + fork + rider + wheels (5 for a bike, same as a car; 6 for the sidecar outfit and the quad), or 1 for the
//   lot when it's far off. About twice a car's triangles near (the rider is a third of them) and up to twice far.
//
// rider hooks (all optional, call them each frame):
//   lean(a)   a = how far the bike is leant, in radians, + to the right (the same sign as the body group's rotation.x);
//             the rider hangs off towards the inside, knee out, and keeps his head level
//   tuck(t)   0 sitting up .. 1 chin on the tank
//   fly(f)    0 in the saddle .. 1 thrown up out of it, legs out behind, holding on by the grips
//   wind(w)   0 .. 1 how hard the scarf streams. Never needed: left alone it goes by how fast the front wheel turns
// Wheels: addWheelObj(wheel, isFront, true) for the bikes (already inside L, so they lean with it). The front one passed is a
// stand-in the game turns; the real wheel and the fork copy it. The quad's stay on the road, so they're passed the way a car's are.

export const BIKE_SPECS = { honda50: { len: 34, wid: 14 }, racer: { len: 36, wid: 14 }, tourer: { len: 39, wid: 18 }, vintage: { len: 36, wid: 26 }, quad: { len: 36, wid: 22 } };
export const LIFT = 0.7;  // as in real/cars.js: the road's surface lies about this far above the ground height
export const FAR = 620;   // units from the camera at which the cheap version takes over

export function makeBikes(H) {
  const { THREE } = H, SKIN = H.skinC || '#f0c4a0', PI = Math.PI, TAU = PI * 2, V3 = THREE.Vector3;
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v, lerp = (a, b, t) => a + (b - a) * t, sm = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
  const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], sub = (a, b) => add(a, b, -1), mul = (a, k) => a.map(v => v * k), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], len = a => Math.hypot(...a), unit = a => mul(a, 1 / (len(a) || 1)), mix = (a, b, t) => a.map((v, i) => lerp(v, b[i], t));
  const flipZ = p => [p[0], p[1], -p[2]];

  // ================================================================ the sheet
  const SZ = 1024, cv = document.createElement('canvas'); cv.width = cv.height = SZ;
  const cx = cv.getContext('2d'), F1 = '"Arial Narrow", Arial, sans-serif', P = {};
  cx.fillStyle = '#fff'; cx.fillRect(0, 0, SZ, SZ);
  let sd = 7; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
  // a cell w x h pixels at x, y; uv(0..1 across, 0..1 up)
  function cell(n, x, y, w, h, fn) {
    cx.save(); cx.beginPath(); cx.rect(x, y, w, h); cx.clip(); cx.translate(x, y); fn(cx, w, h); cx.restore();
    return P[n] = { uv: (u, v) => [(x + 1.5 + clamp(u, 0, 1) * (w - 3)) / SZ, 1 - (y + 1.5 + (1 - clamp(v, 0, 1)) * (h - 3)) / SZ] };
  }
  // paintwork seen from the side: 10 pixels a unit, x0..x1 across, y0..y1 up; drawn in the bike's own units
  const side = (n, x, y, x0, x1, y0, y1, fn) => { const c = cell(n, x, y, (x1 - x0) * 10, (y1 - y0) * 10, c => { c.setTransform(10, 0, 0, -10, x - x0 * 10, y + y1 * 10); fn(c); }); c.at = p => c.uv((p[0] - x0) / (x1 - x0), (p[1] - y0) / (y1 - y0)); };
  const poly = (c, pts, f) => { c.beginPath(); pts.forEach((p, i) => i ? c.lineTo(...p) : c.moveTo(...p)); c.closePath(); c.fillStyle = f; c.fill(); };
  const line = (c, pts, f, w) => { c.beginPath(); c.moveTo(...pts[0]); if (pts.length === 2) c.lineTo(...pts[1]); else { for (let i = 1; i < pts.length - 2; i++) c.quadraticCurveTo(...pts[i], (pts[i][0] + pts[i + 1][0]) / 2, (pts[i][1] + pts[i + 1][1]) / 2); c.quadraticCurveTo(...pts[pts.length - 2], ...pts[pts.length - 1]); } c.strokeStyle = f; c.lineWidth = w; c.lineCap = 'round'; c.stroke(); };
  const oval = (c, x, y, a, b, f) => { c.beginPath(); c.ellipse(x, y, a, b, 0, 0, 7); c.fillStyle = f; c.fill(); };

  side('racer', 0, 0, -18, 17, 3, 23, c => {
    c.fillStyle = '#fb5a00'; c.fillRect(-18, 3, 35, 20);
    poly(c, [[-18, 3], [17, 3], [17, 6], [6, 6.6], [-4, 9.4], [-18, 9.4]], '#14213f'); line(c, [[17, 6.4], [6, 7], [-4, 9.9]], '#ffffff', 0.5);   // navy belly
    poly(c, [[17, 14.2], [9, 13], [1.5, 15.2], [5, 16.6], [12, 16.6], [17, 15.6]], '#ffffff'); poly(c, [[17, 14.2], [9, 13], [1.5, 15.2], [9.4, 13.9]], '#14213f');
   
    poly(c, [[-18, 17.8], [-7, 15.4], [-7, 14.6], [-18, 16.6]], '#ffffff'); poly(c, [[-18, 16.6], [-7, 14.6], [-7, 12], [-18, 14]], '#14213f');
    for (const x of [8.6, 9.7, 10.8]) line(c, [[x, 11.4], [x - 1.4, 9.6]], '#0b0c0f', 0.5);                                                       // cooling slots
    line(c, [[1.3, 6], [0.5, 10], [1.1, 15]], 'rgba(8,6,10,.75)', 0.16); });
  side('tourer', 354, 0, -8, 18, 8, 23, c => {
    c.fillStyle = '#1f5f8f'; c.fillRect(-8, 8, 26, 15); poly(c, [[18, 14.8], [9, 16.4], [3, 13.4], [-8, 13.4], [-8, 8], [18, 8]], '#e9e6dc'); line(c, [[18, 15.1], [9, 16.8], [3, 13.8], [-8, 13.8]], '#f0a51e', 0.5);
    line(c, [[8.4, 23], [7.4, 17], [4, 13.6]], 'rgba(8,6,10,.6)', 0.14); });
  side('honda50', 0, 204, -18, 14, 3, 19, c => {
    c.fillStyle = '#5ea3c4'; c.fillRect(-18, 3, 32, 16); line(c, [[-18, 9.4], [-10, 10.4], [-4, 10], [0, 8]], '#f3ecd8', 0.45); line(c, [[-9.4, 13], [-9, 10.6], [-7.6, 8], [-7.4, 5]], 'rgba(8,16,24,.7)', 0.14);
    oval(c, -4.4, 9, 1.5, 0.95, '#f3ecd8'); });
  side('vintage', 0, 370, -8, 8, 10, 20, c => { // the tank
    c.fillStyle = '#560a16'; c.fillRect(-8, 10, 16, 10); oval(c, 2.2, 15.2, 4.5, 1.9, '#d9b25a'); oval(c, 2.2, 15.2, 4.32, 1.72, '#efe6cf'); oval(c, 2.2, 15.2, 4.1, 1.52, '#560a16'); });
  side('car', 164, 370, -13, 13, 3, 14, c => { // the sidecar
    c.fillStyle = '#560a16'; c.fillRect(-13, 3, 26, 11); poly(c, [[13, 7.4], [-13, 7.4], [-13, 3], [13, 3]], '#efe6cf'); line(c, [[13, 7.5], [-13, 7.5]], '#d9b25a', 0.3); line(c, [[12, 8.6], [-12, 8.6]], '#d9b25a', 0.13);
    c.save(); c.beginPath(); c.roundRect(-3.6, 5, 5.6, 6, 0.8); c.strokeStyle = 'rgba(8,6,10,.7)'; c.lineWidth = 0.15; c.stroke(); c.restore(); c.fillStyle = '#d6dadd'; c.fillRect(-3, 8.9, 1.5, 0.35); });
  side('quad', 430, 370, -18, 17, 7, 19, c => {
    c.fillStyle = '#960c12'; c.fillRect(-18, 7, 35, 12); poly(c, [[17, 7], [17, 9], [-18, 9], [-18, 7]], '#17181a'); });

  // lettering, see-through round the letters
  const label = (n, x, y, w, h, s, f, font, back) => cell(n, x, y, w, h, c => { c.clearRect(0, 0, w, h); if (back) oval(c, w / 2, h / 2, w / 2 - 2, h / 2 - 2, back); c.save(); c.translate(w / 2, h / 2 + 2); c.font = `${font || 'italic bold'} ${Math.round(h * (back ? 0.74 : 0.92))}px Impact, "Arial Black", sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = f; c.fillText(s, 0, 0, w - (back ? 26 : 6)); c.restore(); });
  label('n84', 330, 204, 116, 96, '84', '#14181f', '', '#ffffff'); label('dash', 450, 204, 110, 40, 'DASH', '#ffffff'); label('wander', 450, 248, 170, 34, 'WANDERLY', '#ffffff'); label('fifty', 564, 204, 60, 40, '50', '#b2322a'); label('boreen', 628, 204, 130, 44, 'Boreen', '#efd48a', 'italic'); label('shep', 628, 252, 100, 36, 'SHEP', '#560a16', 'bold'); label('bog', 762, 204, 220, 34, 'BOGTROTTER', '#f4f1e8');
  const cut = (c, fn) => { c.clearRect(0, 0, 300, 300); fn(); };   // these two are see-through
  cell('wire', 0, 490, 220, 220, (c, w) => cut(c, () => { c.translate(w / 2, w / 2); c.strokeStyle = '#a4abb0'; c.lineWidth = 1.5;   // 36 spokes, laced
    for (let k = 0; k < 36; k++) { const a = k / 36 * TAU, b = a + (k % 2 ? 0.85 : -0.85); c.beginPath(); c.moveTo(Math.cos(b) * 20, Math.sin(b) * 20); c.lineTo(Math.cos(a) * 109, Math.sin(a) * 109); c.stroke(); } oval(c, 0, 0, 24, 24, '#8f959a'); }));
  cell('cast', 224, 490, 220, 220, (c, w) => cut(c, () => { c.translate(w / 2, w / 2); for (let k = 0; k < 5; k++) { c.save(); c.rotate(k / 5 * TAU); for (const s of [-1, 1]) { c.beginPath(); c.moveTo(14, s * 3); c.lineTo(14, s * 15); c.lineTo(109, s * 27); c.lineTo(109, s * 13); c.closePath(); c.fillStyle = '#23262b'; c.fill(); c.strokeStyle = '#5b6067'; c.lineWidth = 2; c.stroke(); } c.restore(); }
    oval(c, 0, 0, 26, 26, '#2b2e33'); oval(c, 0, 0, 13, 13, '#8d9298'); for (let k = 0; k < 5; k++) oval(c, Math.cos(k * TAU / 5) * 19, Math.sin(k * TAU / 5) * 19, 3, 3, '#a9aeb3'); }));
  cell('steel', 448, 490, 120, 120, (c, w) => { c.fillStyle = '#c9ced2'; c.fillRect(0, 0, w, w); c.translate(w / 2, w / 2); oval(c, 0, 0, 52, 52, '#aab0b5'); for (let k = 0; k < 8; k++) oval(c, Math.cos(k * TAU / 8) * 40, Math.sin(k * TAU / 8) * 40, 8, 8, '#202225'); oval(c, 0, 0, 24, 24, '#dfe3e6'); for (let k = 0; k < 4; k++) oval(c, Math.cos(k * TAU / 4) * 15, Math.sin(k * TAU / 4) * 15, 4, 4, '#4a4e52'); oval(c, 0, 0, 8, 8, '#33363a'); });
  cell('lens', 572, 490, 120, 120, (c, w) => { c.fillStyle = '#d9dfe3'; c.fillRect(0, 0, w, w); c.translate(w / 2, w / 2); oval(c, 0, 0, 58, 58, '#fff3cf'); oval(c, 0, 0, 52, 52, '#ffe9b0'); c.fillStyle = 'rgba(150,120,70,.35)'; for (let x = -50; x < 50; x += 11) c.fillRect(x, -55, 2.5, 110); oval(c, 0, 0, 24, 24, '#ffffff'); });
  cell('dial', 696, 490, 120, 60, (c, w, h) => { c.fillStyle = '#101113'; c.fillRect(0, 0, w, h); for (const x of [32, 88]) { oval(c, x, 30, 25, 25, '#c8cdd1'); oval(c, x, 30, 22, 22, '#15171a'); c.save(); c.translate(x, 30); for (let k = 0; k < 9; k++) { c.save(); c.rotate(-2.2 + k * 0.55); c.fillStyle = '#f4f4ee'; c.fillRect(-1, -21, 2, 6); c.restore(); } c.rotate(0.9); c.fillStyle = '#ff5a22'; c.fillRect(-1.2, -17, 2.4, 20); c.restore(); } });
  cell('chain', 696, 554, 240, 20, (c, w, h) => { c.fillStyle = '#191a1b'; c.fillRect(0, 0, w, h); for (let x = 0; x < w; x += 12) { c.fillStyle = '#7d8286'; c.beginPath(); c.roundRect(x + 1, 4, 10, 12, 5); c.fill(); oval(c, x + 6, 10, 2, 2, '#1b1c1d'); } });
  cell('fins', 940, 490, 60, 84, (c, w, h) => { c.fillStyle = '#25272a'; c.fillRect(0, 0, w, h); for (let y = 0; y < h; y += 10.5) { const g = c.createLinearGradient(0, y, 0, y + 6); g.addColorStop(0, '#d3d8dc'); g.addColorStop(1, '#80868b'); c.fillStyle = g; c.fillRect(0, y, w, 5.4); } });
  const plate = (n, x, y, a, b, old) => cell('pl_' + n, x, y, 112, 76, (c, w, h) => { c.fillStyle = old ? '#0d0d0f' : '#f3f3ee'; c.fillRect(0, 0, w, h); c.strokeStyle = old ? '#c9ccd0' : '#111'; c.lineWidth = 3; c.strokeRect(2, 2, w - 4, h - 4);
    if (!old) { c.fillStyle = '#0b3fa8'; c.fillRect(4, 4, 17, h - 8); } c.fillStyle = old ? '#e9ebee' : '#111'; c.font = 'bold 34px ' + F1; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(a, old ? w / 2 : 65, 22, 82); c.fillText(b, old ? w / 2 : 65, 55, 82); });
  plate('honda50', 448, 614, 'ZP', '1950', true); plate('racer', 564, 614, '26-DL', '84'); plate('tourer', 680, 614, '141-DL', '7000'); plate('vintage', 796, 614, 'IH', '1941', true); plate('quad', 912, 614, 'DL', 'SHEEP');
  // cloth. A jacket runs round the body: its opening at both ends of the cell, the middle of the back in the middle
  const tweed = (c, w, h, a, b, d) => { c.fillStyle = a; c.fillRect(0, 0, w, h); c.lineWidth = 1.4; for (let x = 0; x < w; x += 8) for (let y = -8; y < h; y += 4) { c.strokeStyle = (y / 4 + x) % 3 ? b : d; c.beginPath(); c.moveTo(x, y); c.lineTo(x + 4, y + 5); c.lineTo(x + 8, y); c.stroke(); }
    for (let k = 0; k < w * h / 45; k++) { c.fillStyle = ['#d9a441', '#a8432e', '#5f8f9f', '#e8dcc0', '#2f2a22'][k % 5]; c.globalAlpha = 0.5; c.fillRect(rnd() * w, rnd() * h, 1.6, 1.6); } c.globalAlpha = 1; };
  const jacket = (n, x, y, cloth, o) => cell(n, x, y, 252, 156, (c, w, h) => {
    cloth(c, w, h); const L = (pts, f, k) => line(c, pts, f, k);
    L([[126, 14], [126, 156]], 'rgba(0,0,0,.4)', 2); L([[128, 14], [128, 156]], 'rgba(255,255,255,.12)', 1.5); L([[60, 26], [100, 34], [152, 34], [192, 26]], 'rgba(0,0,0,.28)', 2); L([[66, 100], [186, 100]], 'rgba(0,0,0,.35)', 4);   // back seam, yoke, half belt
    if (o.belt) for (const q of [104, 148]) oval(c, q, 100, 3.4, 3.4, '#3a2413');
    for (const s of [0, 1]) { c.save(); if (s) { c.translate(w, 0); c.scale(-1, 1); } poly(c, [[0, 0], [30, 0], [22, 30], [7, 78], [0, 78]], o.under); poly(c, [[0, 0], [13, 0], [6, 40], [0, 52]], o.shirt); if (o.tie) poly(c, [[0, 0], [5, 0], [6, 60], [0, 60]], o.tie);
      L([[31, 0], [23, 32], [8, 79]], 'rgba(0,0,0,.5)', 3); c.fillStyle = 'rgba(0,0,0,.28)'; c.fillRect(26, 112, 30, 3); for (const q of [92, 112, 132]) oval(c, 7, q, 2.8, 2.8, o.button); c.restore(); }
    if (o.hiviz) { for (const [a, b] of [[62, 76], [118, 132]]) { c.fillStyle = '#8d9599'; c.fillRect(0, a - 2, w, b - a + 4); c.fillStyle = '#e9eff1'; c.fillRect(0, a, w, b - a); } c.fillStyle = '#e9eff1'; for (const q of [70, 170]) c.fillRect(q, 0, 12, 62); }
    if (o.back) { c.font = 'bold 26px ' + F1; c.textAlign = 'center'; c.fillStyle = '#ffd400'; c.fillText(o.back, 126, 66); } });
  const TW = (c, w, h) => tweed(c, w, h, '#6f5c43', '#8b7554', '#4e412f');
  jacket('jk_dezzie', 0, 714, TW, { under: '#31603c', shirt: '#efe9da', tie: '#8e2430', button: '#2e1c10', belt: true });
  jacket('jk_tourer', 256, 714, (c, w, h) => { c.fillStyle = '#c9e010'; c.fillRect(0, 0, w, h); }, { under: '#6f5c43', shirt: '#efe9da', tie: '#8e2430', button: '#5c6700', hiviz: true });
  jacket('jk_nuala', 512, 714, (c, w, h) => { c.fillStyle = '#1b7a3b'; c.fillRect(0, 0, w, h); for (let k = 0; k < 900; k++) { c.fillStyle = k % 2 ? 'rgba(0,0,0,.08)' : 'rgba(255,255,255,.06)'; c.fillRect(rnd() * w, rnd() * h, 3, 1.4); } }, { under: '#f2ecd8', shirt: '#f2ecd8', button: '#ffd400', back: 'POST' });
  cell('tweed', 768, 714, 120, 120, TW); cell('cord', 892, 714, 120, 120, (c, w, h) => { c.fillStyle = '#5b5148'; c.fillRect(0, 0, w, h); for (let x = 0; x < w; x += 5) { c.fillStyle = 'rgba(0,0,0,.25)'; c.fillRect(x, 0, 2, h); } });
  cell('bale', 0, 874, 220, 146, (c, w, h) => { c.fillStyle = '#c9a34e'; c.fillRect(0, 0, w, h); for (let k = 0; k < 1500; k++) { c.strokeStyle = ['#e6c878', '#a37c33', '#f1dd9c', '#8a672a', '#d5b05c'][k % 5]; c.lineWidth = 1.2; const x = rnd() * w, y = rnd() * h, a = (rnd() - 0.5) * 1.1; c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.cos(a) * 13, y + Math.sin(a) * 13); c.stroke(); } });
  cell('alu', 224, 874, 180, 146, (c, w, h) => { c.fillStyle = '#c3c8cb'; c.fillRect(0, 0, w, h); for (let y = 0; y < h; y += 2) { c.fillStyle = `rgba(${rnd() < 0.5 ? '0,0,0' : '255,255,255'},${rnd() * 0.12})`; c.fillRect(0, y, w, 2); }
    c.strokeStyle = '#7a8186'; c.lineWidth = 5; c.strokeRect(5, 5, w - 10, h - 10); c.strokeStyle = 'rgba(70,78,84,.8)'; c.lineWidth = 3; c.beginPath(); c.moveTo(4, 40); c.lineTo(w - 4, 40); c.stroke(); c.fillStyle = '#33373b'; for (const x of [34, w - 50]) c.fillRect(x, 30, 16, 22);
    for (const [x, y] of [[13, 13], [w - 13, 13], [13, h - 13], [w - 13, h - 13]]) oval(c, x, y, 3.4, 3.4, '#5d646a'); });
  cell('stick', 540, 874, 150, 90, (c, w, h) => { c.clearRect(0, 0, w, h); c.translate(-28, -56); oval(c, 64, 92, 25, 25, '#f3efe2'); oval(c, 64, 92, 22, 22, '#1c7a40'); for (const a of [-PI / 2, PI / 6, PI * 5 / 6]) oval(c, 64 + Math.cos(a) * 8, 90 + Math.sin(a) * 8, 6.6, 6.6, '#f3efe2'); c.fillStyle = '#f3efe2'; c.fillRect(62.5, 92, 3, 14);   // stickers
    c.save(); c.translate(124, 100); c.rotate(-0.14); c.fillStyle = '#ffd400'; c.fillRect(-26, -13, 52, 26); c.fillStyle = '#141414'; c.font = 'bold 15px ' + F1; c.textAlign = 'center'; c.fillText('MALIN', 0, -1); c.fillText('OR BUST', 0, 11, 48); c.restore(); });
  // helmets, looked at along the middle line: a stripe over the crown
  ['#efe6cf,#efe6cf,#2f7a4a', '#fb5a00,#ffffff,#14213f', '#f2f2ee,#f2f2ee,#1f5f8f', '#17171a,#17171a,#d9b25a', '#960c12,#960c12,#f4f1e8', '#ffd400,#ffd400,#1b7a3b'].forEach((q, i) => cell('hel' + i, 408, 874 + i * 16, 128, 15, (c, w, h) => { const [a, b, d] = q.split(','); c.fillStyle = a; c.fillRect(0, 0, w, h); c.fillStyle = b; c.fillRect(48, 0, 32, h); c.fillStyle = d; c.fillRect(55, 0, 18, h); }));
  cell('white', 1000, 1000, 20, 20, c => { c.fillStyle = '#fff'; c.fillRect(0, 0, 20, 20); });
  const sheet = new THREE.CanvasTexture(cv); sheet.colorSpace = THREE.SRGBColorSpace; sheet.anisotropy = 4;

  // ================================================================ the material (see carMat in real/cars.js)
  const lin = h => { const c = new THREE.Color(h); return `vec3(${c.r.toFixed(4)}, ${c.g.toFixed(4)}, ${c.b.toFixed(4)})`; };
  const SKY = H.sky || ['#dfe8ee', '#8fb6dd', '#3f78c2'], sunDir = H.sunDir || new V3(-0.45, 0.62, -0.35).normalize();
  // aM: gloss, metal, kind. Kinds: 0 plain, 1 brake lamp, 2 lit headlamp, 3 see-through by the sheet's alpha (spokes), 4 windscreen
  const PLAIN = 0, TAIL = 1, LIT = 2, CUT = 3, GLASS = 4;
  function bikeMat() {   // one per bike, each with its own brake lamp; they all share one compiled program
    const m = new THREE.MeshLambertMaterial({ map: sheet, vertexColors: true, side: THREE.DoubleSide, shadowSide: THREE.DoubleSide, alphaToCoverage: true,
      blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.ZeroFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneFactor });
    const uTail = { value: 0.4 };
    m.onBeforeCompile = (sh, r) => {
      const aa = r && r.getContext().getContextAttributes().antialias;   // (without it there's no half covering a pixel: a spoke is there or it isn't)
      sh.uniforms.uTail = uTail;
      sh.vertexShader = 'attribute vec3 aM; varying vec3 vM;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vM = aM;');
      sh.fragmentShader = `varying vec3 vM; uniform float uTail;
        const vec3 SUN = vec3(${sunDir.x.toFixed(4)}, ${sunDir.y.toFixed(4)}, ${sunDir.z.toFixed(4)});
        vec3 bikeSky(vec3 d) {   // what paint and chrome mirror: sky, soft cloud, a line of hedges, the road
          float y = d.y, az = atan(d.z, d.x);
          vec3 c = mix(${lin(SKY[0])}, ${lin(SKY[1])}, smoothstep(0.0, 0.2, y)); c = mix(c, ${lin(SKY[2])}, smoothstep(0.18, 0.9, y));
          vec2 q = d.xz / (max(y, 0.0) + 0.35);
          float cl = sin(q.x * 3.1 + sin(q.y * 2.3) * 1.3) * sin(q.y * 2.7 + sin(q.x * 1.9)); c = mix(c, vec3(1.0, 0.98, 0.95), smoothstep(0.0, 0.7, cl) * 0.6 * smoothstep(0.05, 0.3, y));
          float hedge = 0.07 + 0.05 * sin(az * 5.0) + 0.03 * sin(az * 13.0 + 1.0);
          return mix(mix(vec3(0.035, 0.05, 0.03), vec3(0.13, 0.125, 0.12), smoothstep(-0.02, -0.3, y)), c, smoothstep(hedge - 0.05, hedge + 0.05, y));
        }\n` + sh.fragmentShader
        .replace('#include <color_fragment>', `
          #include <color_fragment>
          float kind = floor(vM.z + 0.5), gloss = vM.x, metalK = vM.y, tA = diffuseColor.a; vec3 lampC = vec3(0.0); diffuseColor.a = 1.0;
          if (kind == 3.0) { ${aa ? 'if (tA < 0.04) discard; diffuseColor.a = tA; diffuseColor.rgb /= max(tA, 0.2);' : 'if (tA < 0.35) discard;'} }
          else if (kind == 4.0) { ${aa ? 'diffuseColor.a = 0.4;' : 'if (mod(floor(gl_FragCoord.x) + floor(gl_FragCoord.y), 2.0) < 0.5) discard;'} }
          else if (!gl_FrontFacing) { diffuseColor.rgb *= 0.12; gloss = 0.0; metalK = 0.0; }
          if (kind == 1.0) { lampC = diffuseColor.rgb * uTail; diffuseColor.rgb *= 0.35; } else if (kind == 2.0) lampC = diffuseColor.rgb * 1.5;
          diffuseColor.rgb *= 1.0 - 0.8 * metalK;`)
        .replace('#include <opaque_fragment>', `
          outgoingLight += lampC;
          if (gloss > 0.01) {
            vec3 cV = normalize(vViewPosition), cR = inverseTransformDirection(reflect(-cV, normal), viewMatrix), env = bikeSky(cR);
            float fr = min(1.0, (0.05 + 0.95 * pow(1.0 - clamp(dot(normal, cV), 0.0, 1.0), 4.0)) * gloss), sd = max(dot(cR, SUN), 0.0);
            outgoingLight = outgoingLight * (1.0 - 0.7 * fr) + env * (fr * 0.9 + diffuseColor.rgb * metalK * 4.0)
              + directLight.color * gloss * (pow(sd, 350.0) * 0.9 + pow(sd, 24.0) * (0.02 + metalK * diffuseColor.rgb * 0.6));
          }
          #include <opaque_fragment>`);
    };
    m.customProgramCacheKey = () => 'dezzie-bike';
    m.userData.tail = { get emissiveIntensity() { return uTail.value; }, set emissiveIntensity(v) { uTail.value = v * 0.9 + 0.05; } };
    return m;
  }

  // ================================================================ geometry
  const WHITE = P.white.uv(0.5, 0.5), cols = {}, COL = h => Array.isArray(h) ? h : cols[h] ||= (c => [c.r, c.g, c.b])(new THREE.Color(h)), dark = (h, k) => COL(h).map(v => v * k);
  class Kit {   // o, everywhere: g gloss, m metal, k kind, uv(p, u, v) the place on the sheet
    constructor(lo) { this.p = []; this.n = []; this.t = []; this.c = []; this.m = []; this.i = []; this.lo = !!lo; }
    get at() { return this.p.length / 3; }
    vert(p, n, uv, c, o) { this.p.push(...p); this.n.push(...n); this.t.push(...uv); this.c.push(...c); this.m.push(o.g ?? 0.12, o.m ?? 0, o.k ?? PLAIN); }
    // a smooth surface over rows of points. wrap: each row is a closed ring; way(p, i, j): which way is out
    grid(pos, col, o, way, wrap) {
      const ni = pos.length, nj = pos[0].length, b = this.at, N = [], f = typeof col === 'function'; let s = 0;
      for (let i = 0; i < ni; i++) for (let j = 0; j < nj; j++) {
        const u = sub(pos[Math.min(i + 1, ni - 1)][j], pos[Math.max(i - 1, 0)][j]), v = sub(pos[i][wrap ? (j + 1) % (nj - 1) : Math.min(j + 1, nj - 1)], pos[i][wrap ? (j + nj - 2) % (nj - 1) : Math.max(j - 1, 0)]), n = cross(u, v), l = len(n);
        N.push(l > 1e-7 ? mul(n, 1 / l) : null); if (N[N.length - 1]) s += dot(N[N.length - 1], way(pos[i][j], i, j));
      }
      const sg = (s < 0 ? -1 : 1) * (o.flip ? -1 : 1);
      for (let i = 0; i < ni; i++) for (let j = 0; j < nj; j++) {
        let n = N[i * nj + j] ? mul(N[i * nj + j], sg) : o.tip ? o.tip(i) : null;
        if (!n) { const q = N[(i ? i - 1 : 1) * nj + j]; n = q ? mul(q, sg) : [0, 1, 0]; }
        this.vert(pos[i][j], n, o.uv ? o.uv(pos[i][j], j / (nj - 1), i / (ni - 1)) : WHITE, COL(f ? col(i / (ni - 1), j / (nj - 1), pos[i][j]) : col), o);
      }
      // (triangles are turned to agree with the normals; which way round the grid goes is the same all over)
      for (let i = 0; i < ni - 1; i++) for (let j = 0; j < nj - 1; j++) { const a = b + i * nj + j, c = a + nj; if (sg > 0) this.i.push(a, c, a + 1, a + 1, c, c + 1); else this.i.push(a, a + 1, c, a + 1, c + 1, c); }
      if (o.both) { const q = Object.assign({}, o, { both: false, flip: !o.flip }); this.grid(o.thick ? pos.map((r, i) => r.map((p, j) => add(p, N[i * nj + j] || [0, 0, 0], -sg * o.thick))) : pos, col, q, way, wrap); }
      return this;
    }
    // a skin through rings { c centre, a, b axes, r: [ra, rb] (either may be [plus, minus]), e squareness }
    loft(R, n, col, o = {}) {
      if (this.lo) { n = Math.max(Math.min(n, 4), Math.round(n * 0.4)); if (R.length > 4) R = R.filter((r, i) => i === 0 || i === R.length - 1 || i % 2 === (R.length > 7 ? 0 : 1)); }
      const pw = (v, e) => Math.sign(v) * Math.pow(Math.abs(v), e), pick = (r, s) => Array.isArray(r) ? r[s < 0 ? 1 : 0] : r;
      const pos = R.map(q => Array.from({ length: n + 1 }, (_, j) => { const t = (j % n) / n * TAU + (o.turn || 0), c = pw(Math.cos(t), q.e ?? o.e ?? 1), s = pw(Math.sin(t), q.e ?? o.e ?? 1); return add(add(q.c, q.a || o.a || [0, 1, 0], c * pick(q.r[0], c)), q.b || o.b || [0, 0, 1], s * pick(q.r[1], s)); }));
      const tip = i => { for (let d = i ? -1 : 1, k = i + d; R[k]; k += d) { const v = sub(R[i].c, R[k].c); if (len(v) > 1e-6) return unit(v); } return null; };   // (a flat cap sits right on its pipe's end: look past it, or the normal has no length and shows as a black or white speck)
      return this.grid(pos, col, Object.assign({ tip }, o), (p, i) => sub(p, R[i].c), true);
    }
    // along x: stations [x, middle y, up, down, half width, squareness, z]; the ends are closed
    hull(S, n, col, o = {}) {
      this.last = S;
      const R = S.map(s => ({ c: [s[0], s[1], s[6] || 0], r: [[s[2], s[3]], s[4]], e: s[5] ?? 0.85 })), a = R[0], z = R[R.length - 1], end = (q, d) => ({ c: add(q.c, [d * Math.min(...q.r.flat()) * 0.35, 0, 0]), r: [0, 0] }), s = Math.sign(S[0][0] - S[S.length - 1][0]);
      return this.loft([end(a, s), ...R, end(z, -s)], n, col, o);
    }
    // a bent pipe. r: radius, or a list of radii along it
    pipe(pts, r, n, col, o = {}) {
      if (this.lo) { if ((Array.isArray(r) ? Math.max(...r) : r) < 0.35) return this; if (n < 8) n = 3; }   // (far off, thin pipes are less than a pixel)
      const C = pts.length > 2 ? curve(pts, this.lo ? 1 : o.seg || 4) : pts, m = C.length, rr = t => Array.isArray(r) ? (f => lerp(r[Math.floor(f)], r[Math.min(Math.floor(f) + 1, r.length - 1)], f % 1))(t * (r.length - 1)) : r;
      let T = unit(sub(C[1], C[0])), A = unit(cross(T, Math.abs(T[2]) > 0.9 ? [1, 0, 0] : [0, 0, 1])), R = [];
      C.forEach((c, i) => { T = unit(sub(C[Math.min(i + 1, m - 1)], C[Math.max(i - 1, 0)])); A = unit(sub(A, mul(T, dot(A, T)))); const q = rr(i / (m - 1)); R.push({ c, a: A, b: cross(T, A), r: [q, q * (o.flat || 1)] }); });
      if (o.cap && !this.lo) R = [{ ...R[0], r: [0, 0] }, ...R, { ...R[m - 1], r: [0, 0] }];
      return this.loft(R, n, col, o);
    }
    // turned on a lathe about an axis through c: profile [radius, how far along]
    lathe(c, ax, prof, n, col, o = {}) {
      const X = unit(ax), a = unit(cross(X, Math.abs(X[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0])), b = cross(X, a);
      return this.loft(prof.map(([r, d]) => ({ c: add(c, X, d), a, b, r: [r, r] })), n, col, o);
    }
    ball(c, r, col, o = {}, n = 10, m = 6) {
      if (this.lo) m = 3;
      const X = o.x || [1, 0, 0], Y = o.y || [0, 1, 0], Z = cross(X, Y), k = Array.isArray(r) ? r : [r, r, r];
      return this.loft(Array.from({ length: m + 1 }, (_, i) => { const t = i / m * PI; return { c: add(c, Y, Math.cos(t) * k[1]), a: X, b: Z, r: [Math.sin(t) * k[0], Math.sin(t) * k[2]] }; }), n, col, o);
    }
    // a box with softened edges: centre, size, corner radius; tilt turns it about z
    box(c, s, r, col, o = {}) {
      const ct = Math.cos(o.tilt || 0), st = Math.sin(o.tilt || 0), h = s.map(v => v / 2), tr = p => [c[0] + p[0] * ct - p[1] * st, c[1] + p[0] * st + p[1] * ct, c[2] + p[2]], rt = p => [p[0] * ct - p[1] * st, p[0] * st + p[1] * ct, p[2]];
      const K = COL(col), face = (ax, sg) => {   // each face a flat middle; the edges are chamfers sharing its normals, so they catch the light
        const u = (ax + 1) % 3, v = (ax + 2) % 3, b = this.at, pts = [];
        for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const p = [0, 0, 0]; p[ax] = sg * h[ax]; p[u] = i * (h[u] - r); p[v] = j * (h[v] - r); pts.push(p); const n = [0, 0, 0]; n[ax] = sg; const w = ax === 1 ? [(i + 1) / 2, (j + 1) / 2] : ax === 0 ? [(j * -sg + 1) / 2, (i + 1) / 2] : [(i * sg + 1) / 2, (j + 1) / 2]; if (ax === 2) { w[0] = (p[0] * sg / h[0] + 1) / 2; w[1] = (p[1] / h[1] + 1) / 2; } else if (ax === 0) { w[0] = (p[2] * -sg / h[2] + 1) / 2; w[1] = (p[1] / h[1] + 1) / 2; }
          this.vert(tr(p), rt(n), o.cell ? o.cell.uv(...w) : WHITE, K, o); }
        sg > 0 ? this.i.push(b, b + 1, b + 2, b, b + 2, b + 3) : this.i.push(b, b + 2, b + 1, b, b + 3, b + 2); return b;
      };
      const F = {}; for (const ax of [0, 1, 2]) for (const sg of [-1, 1]) F[ax + '' + sg] = face(ax, sg);
      if (r <= 0) return this;
      const id = (ax, sg, su, sv) => F[ax + '' + sg] + (su < 0 ? (sv < 0 ? 0 : 3) : sv < 0 ? 1 : 2), P0 = i => this.p.slice(i * 3, i * 3 + 3), tri = (a, b, d) => { const n = cross(sub(P0(b), P0(a)), sub(P0(d), P0(a))), q = sub(mul(add(add(P0(a), P0(b)), P0(d)), 1 / 3), c); dot(n, q) > 0 ? this.i.push(a, b, d) : this.i.push(a, d, b); };
      for (const ax of [0, 1, 2]) { const u = (ax + 1) % 3, v = (ax + 2) % 3; for (const su of [-1, 1]) for (const sv of [-1, 1]) { // the edge along ax, between faces u and v
        const a = e => id(u, su, sv, e), b = e => id(v, sv, e, su); tri(a(-1), a(1), b(1)); tri(a(-1), b(1), b(-1)); } }
      for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) tri(id(0, x, y, z), id(1, y, z, x), id(2, z, x, y));
      return this;
    }
    // a flat picture: centre, size, which way it faces, up
    card(c, w, h, cell, face, up = [0, 1, 0], o = {}) {
      const n = unit(face), r = unit(cross(up, n)), u = cross(n, r), b = this.at; for (const [i, j] of [[0, 0], [1, 0], [1, 1], [0, 1]]) this.vert(add(add(c, r, (i - 0.5) * w), u, (j - 0.5) * h), n, cell.uv(i, j), [1, 1, 1], Object.assign({ g: 0.5 }, o)); this.i.push(b, b + 1, b + 2, b, b + 2, b + 3); return this;
    }
    // a picture laid on both sides of the hull made last: middle x, y, size
    decal(cell, x, y, w, h) {
      if (this.lo) return this; const S = this.last, zAt = (x, y) => { let i = 0; while (i < S.length - 2 && (S[0][0] > S[S.length - 1][0] ? x < S[i + 1][0] : x > S[i + 1][0])) i++; const A = S[i], B = S[i + 1], t = clamp((x - A[0]) / (B[0] - A[0]), 0, 1), q = k => lerp(A[k] ?? 0.85, B[k] ?? 0.85, t), d = y - q(1), v = Math.min(0.98, Math.abs(d / (d > 0 ? q(2) : q(3)))); return [q(4) * Math.pow(1 - Math.pow(v, 2 / q(5)), q(5) / 2) + 0.07, lerp(A[6] || 0, B[6] || 0, t)]; };
      for (const s of [1, -1]) this.grid(Array.from({ length: 4 }, (_, i) => Array.from({ length: 9 }, (_, j) => { const X = x + (j / 8 - 0.5) * w, Y = y + (i / 3 - 0.5) * h, [z, c] = zAt(X, Y); return [X, Y, c + s * z]; })), '#fff', { k: CUT, g: 0.6, uv: (p, u, v) => cell.uv(s > 0 ? u : 1 - u, v) }, () => [0, 0, s]); return this;
    }
    // everything since vertex `from`, again on the other side
    mirror(from) {
      const N = this.at, q = N - from, tr = this.i.length; for (let v = from; v < N; v++) { this.p.push(this.p[v * 3], this.p[v * 3 + 1], -this.p[v * 3 + 2]); this.n.push(this.n[v * 3], this.n[v * 3 + 1], -this.n[v * 3 + 2]); this.t.push(this.t[v * 2], this.t[v * 2 + 1]); for (const a of ['c', 'm']) this[a].push(this[a][v * 3], this[a][v * 3 + 1], this[a][v * 3 + 2]); }
      for (let k = 0; k < tr; k += 3) if (this.i[k] >= from) this.i.push(this.i[k] + q, this.i[k + 2] + q, this.i[k + 1] + q); return this;
    }
    pair(fn) { const a = this.at; fn(); return this.mirror(a); }
    merge(K, x = 0, y = 0, z = 0) { const b = this.at; for (let v = 0; v < K.at; v++) this.p.push(K.p[v * 3] + x, K.p[v * 3 + 1] + y, K.p[v * 3 + 2] + z); for (const a of ['n', 't', 'c', 'm']) for (const v of K[a]) this[a].push(v); for (const i of K.i) this.i.push(i + b); return this; }
    geo() { const g = new THREE.BufferGeometry(); for (const [k, a, n] of [['position', this.p, 3], ['normal', this.n, 3], ['uv', this.t, 2], ['color', this.c, 3], ['aM', this.m, 3]]) g.setAttribute(k, new THREE.Float32BufferAttribute(a, n)); g.setIndex(this.i); return g; }
  }
  // a smooth line through points, seg steps between each two
  function curve(p, seg) { const out = [], n = p.length; for (let i = 0; i < n - 1; i++) { const a = p[Math.max(i - 1, 0)], b = p[i], c = p[i + 1], d = p[Math.min(i + 2, n - 1)]; for (let k = 0; k < seg; k++) { const t = k / seg, t2 = t * t, t3 = t2 * t; out.push(b.map((v, q) => 0.5 * (2 * v + (c[q] - a[q]) * t + (2 * a[q] - 5 * v + 4 * c[q] - d[q]) * t2 + (3 * v - a[q] - 3 * c[q] + d[q]) * t3))); } } out.push(p[n - 1]); return out; }
  const CHROME = { g: 1, m: 1 }, PAINT = { g: 1 }, RUBBER = { g: 0.12 }, SATIN = { g: 0.45, m: 0.5 };
  const chrome = '#dfe4e8', alu = '#b9bec3', black = '#17181a', iron = '#2b2d30';

  // ---------------------------------------------------------------- wheels, about their own middle
  // R: radius, h: half the tyre's width. o: wire / cast, rim colour, disc (brake disc radius), drum, knob (chunky tread)
  function wheel(R, h, o, lo) {
    const K = new Kit(), rr = R - h * 1.55, n = lo ? 9 : 28, z = [0, 0, 1];
    K.lathe([0, 0, 0], z, (lo ? [-1.3, 0, 1.3] : [-2.1, -1.5, -0.9, -0.3, 0.3, 0.9, 1.5, 2.1]).map(a => [R - h * 0.85 + Math.cos(a) * h * 0.85, Math.sin(a) * h]), n, '#19191b', RUBBER);
    if (lo) { K.card([0, 0, h * 0.4], rr * 2, rr * 2, P[o.cast ? 'cast' : 'wire'], z, [0, 1, 0], { k: CUT }).card([0, 0, -h * 0.4], rr * 2, rr * 2, P[o.cast ? 'cast' : 'wire'], [0, 0, -1], [0, 1, 0], { k: CUT }); return K; }
    if (o.knob) for (let k = 0; k < o.knob; k++) for (const s of [-1, 1]) { const a = (k + (s > 0 ? 0.5 : 0)) / o.knob * TAU, q = new Kit(); q.box([R - 0.1, 0, s * h * 0.45], [R * 0.07, R * 0.16, h * 0.62], 0, '#161618', RUBBER); K.merge(turnZ(q, a)); }
    K.lathe([0, 0, 0], z, [[rr + 0.3, -h * 0.82], [rr - 0.12, -h * 0.75], [rr - 0.4, -h * 0.35], [rr - 0.4, h * 0.35], [rr - 0.12, h * 0.75], [rr + 0.3, h * 0.82]], n, o.rim || chrome, Object.assign({ flip: true }, o.cast ? PAINT : CHROME)); // (seen from the hub side)
    K.lathe([0, 0, 0], z, [[rr + 0.35, h * 0.84], [rr - 0.1, h * 0.78]], n, o.rim || chrome, o.cast ? PAINT : CHROME); K.lathe([0, 0, 0], z, [[rr - 0.1, -h * 0.78], [rr + 0.35, -h * 0.84]], n, o.rim || chrome, o.cast ? PAINT : CHROME);
    const c = P[o.cast ? 'cast' : 'wire'], hw = o.cast ? h * 0.42 : Math.max(0.8, h * 0.8), uv = p => c.uv(0.5 + p[0] / rr * 0.49, 0.5 + p[1] / rr * 0.49);
    for (const s of [-1, 1]) K.lathe([0, 0, 0], z, [[rr - 0.15, s * h * (o.cast ? 0.42 : 0.12)], [rr * 0.5, s * lerp(h * (o.cast ? 0.42 : 0.12), hw, 0.55)], [0.001, s * hw]], n, '#fff', { k: CUT, uv, g: o.cast ? 0.5 : 0.4, m: o.cast ? 0 : 0.3, tip: () => [0, 0, s] });
    K.lathe([0, 0, 0], z, [[0, -hw - 0.35], [0.5, -hw - 0.35], [0.6, -hw], [0.95, -hw * 0.9], [0.62, -hw * 0.5], [0.62, hw * 0.5], [0.95, hw * 0.9], [0.6, hw], [0.5, hw + 0.35], [0, hw + 0.35]], 12, alu, SATIN);
    if (o.drum) K.lathe([0, 0, 0], z, [[0, -hw], [o.drum, -hw * 0.95], [o.drum, 0], [0.6, 0.1]], 18, alu, SATIN);
    if (o.disc) for (const s of o.one ? [-1] : [-1, 1]) { K.lathe([0, 0, 0], z, [[o.disc, s * (hw + 0.2)], [o.disc * 0.66, s * (hw + 0.2)]], 22, '#a7abae', { g: 0.8, m: 0.8, both: true, thick: 0 }); for (let k = 0; k < 5; k++) { const a = k / 5 * TAU, q = [Math.cos(a), Math.sin(a), 0]; K.pipe([add(mul(q, 0.7), [0, 0, s * (hw + 0.2)]), add(mul(q, o.disc * 0.68), [0, 0, s * (hw + 0.2)])], 0.2, 4, '#c79a3a', SATIN); } }
    return K;
  }
  function turnZ(K, a) { const c = Math.cos(a), s = Math.sin(a); for (const q of [K.p, K.n]) for (let i = 0; i < q.length; i += 3) { const x = q[i], y = q[i + 1]; q[i] = x * c - y * s; q[i + 1] = x * s + y * c; } return K; }
  // a mudguard round a wheel: middle, radius, half width, from angle to angle (degrees, 0 = ahead, 90 = up), how deep its sides come
  function guard(K, c, R, w, a0, a1, deep, col, o = {}) {
    const ni = K.lo ? 4 : 14, cs = K.lo ? [-1, 0, 1] : [-1, -0.97, -0.75, -0.4, 0, 0.4, 0.75, 0.97, 1];
    const pos = Array.from({ length: ni + 1 }, (_, i) => { const t = i / ni, a = lerp(a0, a1, t) * PI / 180, dp = typeof deep === 'function' ? deep(t) : deep; return cs.map(u => { const r = R - (1 - Math.sqrt(1 - Math.min(1, u * u))) * w * 0.6 - (Math.abs(u) === 1 ? dp : 0); return [c[0] + Math.cos(a) * r, c[1] + Math.sin(a) * r, (c[2] || 0) + u * w]; }); });
    K.grid(pos, col, Object.assign({ g: 1, both: true, thick: 0.06 }, o), p => [p[0] - c[0], p[1] - c[1], (p[2] - (c[2] || 0)) * 2]);
  }
  // round lamps: glass facing along d, in a bowl
  function lamp(K, c, r, d, col, o = CHROME, depth = 1.2) {
    K.lathe(c, d, [[0, -r * depth], [r * 0.55, -r * depth * 0.88], [r * 0.95, -r * depth * 0.4], [r * 1.1, 0], [r * 1.12, r * 0.16], [r, r * 0.2]], 16, col, o); const U = unit(d), up = unit(cross(cross(U, [0, 1, 0]), U)), rt = cross(up, U); K.lathe(c, d, [[r, r * 0.18], [r * 0.6, r * 0.34], [0, r * 0.42]], 16, '#fff', { k: LIT, g: 1.2, tip: () => U, uv: p => { const q = sub(p, c); return P.lens.uv(0.5 + dot(q, rt) / r * 0.48, 0.5 + dot(q, up) / r * 0.48); } });
  }
  const clocks = (K, c, w, h, a) => { const n = unit([-a, 1, 0]); K.box(add(c, n, -0.42), [h + 0.25, 0.8, w + 0.25], 0.15, black, { tilt: Math.atan(a), g: 0.5 }); K.card(c, w, h, P.dial, n, [1, a, 0]); };
  const blinker = (K, c, d) => { K.ball(c, [0.62, 0.5, 0.62], '#f08a1a', { g: 1.2 }, 8, 5); K.pipe([c, add(c, d)], 0.16, 5, black); };
  // tail lamp and number plate, facing back
  function stern(K, n, c, size, pl, tilt = 0.25) {
    K.ball(c, size, '#d01014', { k: TAIL, g: 1.2 }, 10, 6);
    const f = [-Math.cos(tilt), Math.sin(tilt), 0]; if (pl) { K.box(add(pl, f, -0.14), [0.16, 3.1, 4.5], 0.03, black, { tilt: -tilt }); K.card(pl, 4.4, 3, P['pl_' + n], f); }
  }
  // handlebars: a half given as points, mirrored; grips, levers, mirrors. `hand` is the middle of the right grip
  function bars(F, half, o = {}) {
    const [gx, gy, gz] = o.hand;
    F.pair(() => { F.pipe(half, 0.3, 6, o.col || chrome, CHROME); const e = [gx - 0.35, gy - 0.12, gz + 1.3]; F.pipe([[gx + 0.3, gy + 0.08, gz - 1.3], e], 0.46, 8, black, { cap: true }); if (F.lo) return;
      F.pipe([[gx + 0.7, gy + 0.05, gz - 1.7], [gx + 1.5, gy - 0.15, gz - 0.8], [gx + 1.3, gy - 0.35, gz + 1.1]], 0.13, 5, chrome, CHROME); F.ball([gx + 0.45, gy, gz - 1.75], [0.5, 0.5, 0.45], black, {}, 7, 4); });
    if (o.mirrors && !F.lo) for (const s of o.mirrors) { const m = o.mirror || [gx - 0.2, gy + 4, gz + 1], c = [m[0], m[1], m[2] * s]; F.pipe([[gx + 0.6, gy, (gz - 1.9) * s], [gx + 0.8, gy + 2, (gz - 1) * s], c], 0.13, 5, chrome, CHROME);
      F.lathe(c, [-1, 0.05, -0.12 * s], [[0, -0.7], [1.0, -0.5], [1.3, 0], [1.22, 0.1]], 14, o.mcol || chrome, CHROME); F.lathe(c, [-1, 0.05, -0.12 * s], [[1.22, 0.1], [0, 0.12]], 14, '#a9c0d0', { g: 1.6, m: 0.9 }); }
  }
  const chainRun = (K, a, b, z, w = 0.9) => { const d = [b[0] - a[0], b[1] - a[1], 0], L = len(d), u = unit(cross(d, [0, 0, z < 0 ? -1 : 1])); for (const s of [0.75, -0.75]) K.card([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2 + s, z], L, w * 0.55, P.chain, [0, 0, Math.sign(z)], [u[0], Math.abs(u[1]), 0], { g: 0.3 }); };
  const engineFins = (K, c, s, tilt = 0) => K.box(c, s, 0.18, '#fff', { cell: P.fins, g: 0.3, m: 0.3, tilt });
  const spring = (K, a, b, r, col) => { K.pipe([a, b], r * 0.45, 6, chrome, CHROME); if (K.lo) return; const d = sub(b, a), u = unit(d), x = unit(cross(u, [0, 0, 1])), y = cross(u, x), pts = Array.from({ length: 29 }, (_, i) => { const t = 0.2 + i / 28 * 0.7, q = i / 28 * 6 * TAU; return add(add(add(a, d, t), x, Math.cos(q) * r), y, Math.sin(q) * r); }); K.pipe(pts, r * 0.24, 4, col, { seg: 1, g: 0.8 }); };

  // ================================================================ the rider
  // One body, always made of the same points, for any pose. S: { hip: [x, y, z], a0, a1 (how far the back leans forward at the hips and
  // at the neck), roll (to the right), head, hand, foot (right side; handL, footL if the left differs), knee (how far the knees point out) }
  const LEGS = [8.2, 7.8], ARMS = [5.5, 5.2], TORSO = 9.2;
  const WHO = {
    dezzie: { jacket: 'jk_dezzie', sleeve: 'tweed', legs: '#fff', legCell: 'cord', patch: '#5a3218', glove: '#4a2c18', boot: '#2a1b12', scarf: ['#1f7a3e', '#f0b41e'], hair: '#e4e0da', brow: '#d8d4cc', belly: 0.75, sh: 3.35 },
    nuala: { jacket: 'jk_nuala', sleeve: null, sleeveC: '#1b7a3b', legs: '#27314a', legCell: null, patch: '#1b7a3b', glove: '#7a2f55', boot: '#1c1c20', scarf: ['#ffd400', '#d9447f'], hair: '#c9c4bc', brow: '#9a9088', belly: 0.55, sh: 3.0, curls: true, helmet: 5 },
  };
  function joint(a, b, l1, l2, pole) { // where the elbow or knee goes; b is pulled in if it's out of reach
    let d = sub(b, a), L = len(d); const u = unit(d); if (L > l1 + l2 - 0.08) { L = l1 + l2 - 0.08; b = add(a, u, L); }
    const x = (l1 * l1 - l2 * l2 + L * L) / (2 * L), h = Math.sqrt(Math.max(0.01, l1 * l1 - x * x)), q = unit(sub(pole, mul(u, dot(pole, u))));
    return { a, b, j: add(add(a, u, x), q, h), n: unit(cross(u, q)) };
  }
  function limb(K, I, prof, n, col, o) { // prof: [how far along (0 top, 1 the joint, 2 the end), radius, sideways radius]
    const at = t => { const s = t < 0.72 ? mix(I.a, I.j, t) : t > 1.28 ? mix(I.j, I.b, t - 1) : (q => { const A = mix(I.a, I.j, 0.72), B = mix(I.j, I.b, 0.28); return mix(mix(A, I.j, q), mix(I.j, B, q), q); })((t - 0.72) / 0.56); return s; };
    K.loft(prof.map(([t, r, r2]) => { const T = unit(sub(at(Math.min(2, t + 0.05)), at(Math.max(0, t - 0.05)))); const c = t < 0 ? add(I.a, T, t * 5) : t > 2 ? add(I.b, T, (t - 2) * 5) : at(t); return { c, a: cross(I.n, T), b: I.n, r: [r, r2 ?? r] }; }), n, col, o);
  }
  function person(K, S, W, o) {
    const lo = K.lo, cr = Math.cos(S.roll || 0), sr = Math.sin(S.roll || 0), hip = S.hip, wv = S.wave || [0, 0], Q = Object.assign({}, W);
    // the back is a curve from the hips; sp(u, forward, sideways) is a point beside it
    const line0 = [[0, 0]]; for (let k = 0; k < 24; k++) { const a = lerp(S.a0, S.a1, (k + 0.5) / 20), q = line0[k]; line0.push([q[0] + Math.sin(a) * TORSO / 20, q[1] + Math.cos(a) * TORSO / 20]); }
    const ang = u => lerp(S.a0, S.a1, clamp(u, 0, 1.2)), roll = (x, y, z) => [hip[0] + x, hip[1] + y * cr - z * sr, hip[2] + y * sr + z * cr];
    const mid = u => { if (u < 0) { const a = ang(0); return [Math.sin(a) * u * TORSO, Math.cos(a) * u * TORSO]; } const f = u * 20, i = Math.min(23, Math.floor(f)); return [lerp(line0[i][0], line0[i + 1][0], f - i), lerp(line0[i][1], line0[i + 1][1], f - i)]; };
    const sp = (u, f = 0, z = 0) => { const m = mid(u), a = ang(u); return roll(m[0] + Math.cos(a) * f, m[1] - Math.sin(a) * f, z); }, F = u => { const a = ang(u); return [Math.cos(a), -Math.sin(a) * cr, -Math.sin(a) * sr]; }, Z = [0, -sr, cr];
    const cl = { g: 0.04 };
    // jacket: [up the back, half width, front, back]
    const J = [[-0.2, 3.35, 2.4, 3.2], [-0.1, 3.75, 2.8, 3.3], [0.04, 3.7, 2.9 + Q.belly * 0.6, 2.95], [0.2, 3.45, 2.7 + Q.belly, 2.6], [0.38, 3.4, 2.65 + Q.belly * 0.7, 2.5], [0.56, Q.sh + 0.15, 2.65, 2.6], [0.7, Q.sh + 0.3, 2.5, 2.6], [0.82, Q.sh + 0.4, 2.25, 2.45], [0.92, Q.sh * 0.93, 1.85, 2.0], [1.02, 1.75, 1.35, 1.45], [1.08, 1.35, 1.2, 1.25]];
    K.loft(J.map(([u, w, f, b]) => ({ c: sp(u), a: F(u), b: Z, r: [[f, b], w], e: u > 0.9 ? 1 : 0.88 })), 18, (v, j) => { const s = v < 0.12 ? 0.62 : v > 0.93 ? 0.7 : 1, arm = Math.abs(Math.abs(j - 0.5) - 0.25) < 0.07 && v < 0.7 ? 0.72 : 1; return [s * arm, s * arm, s * arm]; }, Object.assign({ uv: (p, u, v) => P[o.jacket || Q.jacket].uv(1 - u, v) }, cl));   // (1 - u: or the writing on the back is back to front)
    // the vent flaps at the back flap about
    if (!lo) for (const s of [-1, 1]) K.grid(Array.from({ length: 5 }, (_, i) => Array.from({ length: 4 }, (_, j) => { const t = i / 4, z = s * lerp(0.12, 3.1, j / 3), k = t * t; return add(sp(-0.06 - t * 0.1, -3.2 + Math.abs(z) * Math.abs(z) * 0.12, z * (1 + t * 0.12)), [-t * 2.5, -t * 1.5 + k * (wv[0] * 0.7 + s * wv[1] * 0.5) - k * S.limp * 1.0, 0]); })), '#fff', Object.assign({ both: true, thick: 0.08, uv: (p, u, v) => P[o.jacket || Q.jacket].uv(0.5 + s * u * 0.18, 0.15 - v * 0.14) }, cl), () => [-1, 1, 0]);
    // arms: sleeve, elbow patch, gauntlet, fist round the grip
    for (const s of [1, -1]) {
      const off = s < 0 && S.noArm, sh = sp(0.8, 0.05, s * (Q.sh - 0.5)), h = off ? sh : s < 0 && S.handL ? S.handL : [S.hand[0], S.hand[1], S.hand[2] * s], wr = add(h, off ? [0, 0, 0] : [-0.95, 0.42, -0.1 * s]);
      const I = off ? { a: sh, b: sh, j: sh, n: [0, 0, 1] } : joint(sh, wr, ...ARMS, add([-0.25, -0.75, s * (S.elbow ?? 0.75)], [0, 0, 0])), z0 = off ? 0 : 1, skn = Object.assign({ uv: Q.sleeve ? (p, u, v) => P.tweed.uv(u, v) : undefined }, cl), sc = Q.sleeve ? '#fff' : Q.sleeveC;
      limb(K, I, [[-0.26, 0], [-0.22, 0.62], [-0.12, 1.12], [0.05, 1.45], [0.25, 1.58], [0.55, 1.38], [0.82, 1.3], [1, 1.36], [1.18, 1.26], [1.45, 1.16], [1.75, 1.0], [1.9, 1.04]].map(q => [q[0], q[1] * z0]), 12, v => dark(sc, v < 0.25 ? 0.85 : 1), skn);
      if (!lo) { const m = add(I.j, unit(sub(I.j, mix(I.a, I.b, 0.5))), 0.42 * z0), T = unit(sub(I.b, I.a)); K.ball(m, [0.98 * z0, 1.5 * z0, 0.98 * z0], Q.patch, { y: off ? [0, 1, 0] : T, x: off ? [1, 0, 0] : I.n, g: 0.15 }, 8, 6); }
      const d = off ? [1, 0, 0] : unit(sub(I.b, I.j)), up = off ? [0, 1, 0] : unit(cross(d, [0, 0, 1])), sd2 = cross(d, up);
      K.loft([[-1.7, 1.28], [-1.5, 1.3], [-0.6, 0.95], [0.1, 0.82], [0.6, 0.9]].map(([t, r]) => ({ c: add(I.b, d, t), a: up, b: sd2, r: [r * z0, r * z0] })), 10, Q.glove, { g: 0.25 });   // cuff
      const hc = off ? h : add(h, [0.15, 0.1, 0]); K.loft([-1.15, -0.8, -0.25, 0.3, 0.85, 1.15].map((t, i) => ({ c: add(hc, [0, 0, t * z0]), a: up, b: d, r: [[0, 0.72, 0.86, 0.88, 0.76, 0][i] * z0, [0, 0.95, 1.08, 1.06, 0.92, 0][i] * z0] })), 9, Q.glove, { g: 0.25 });
      if (!lo) { for (const t of [-0.55, 0, 0.55]) K.ball(add(hc, add(mul(d, 0.72 * z0), [0, 0.28 * z0, t * z0])), [0.42 * z0, 0.48 * z0, 0.27 * z0], Q.glove, { g: 0.3 }, 6, 4); }
    }
    // legs: trousers into boots
    const legO = Object.assign({ uv: Q.legCell ? (p, u, v) => P[Q.legCell].uv(u, v) : undefined }, cl);
    for (const s of [1, -1]) {
      const ft = s < 0 ? S.footL || flipZ(S.foot) : S.foot, a = roll(0.3, -0.55, s * 1.75), kn = s < 0 ? S.kneeL ?? S.knee : S.knee, pt = S.toe ?? 0, tc = Math.cos(pt), ts = Math.sin(pt), an = add(ft, [-1.5 * tc - 0 * ts, 1.75 * tc - 1.5 * ts, 0]);
      const I = joint(a, an, ...LEGS, S.fly ? [0.35, -0.9, s * 0.35] : [0.75, 0.75, s * (kn ?? 0.3)]);
      limb(K, I, [[-0.12, 1.4], [0, 2.3], [0.2, 2.38, 2.25], [0.5, 2.05, 1.95], [0.8, 1.72, 1.65], [1, 1.75, 1.6], [1.15, 1.62, 1.5], [1.35, 1.6, 1.5], [1.5, 1.35, 1.3], [1.6, 0.9]], 12, v => dark(Q.legs, v < 0.2 ? 0.6 : 0.95), legO);
      limb(K, I, [[1.4, 1.35], [1.38, 1.66], [1.44, 1.7], [1.56, 1.46], [1.75, 1.2], [1.95, 1.08], [2.12, 1.05]], 10, Q.boot, { g: 0.6 });
      // boot: heel to toe; sole
      const X = [tc, ts, 0], Y = [-ts, tc, 0], fp = (x, y) => add(add(ft, X, x), Y, y);
      K.loft([[-2.75, 0.75, 0, 0], [-2.6, 0.8, 0.75, 0.8], [-1.6, 1.15, 1.2, 1.0], [-0.4, 1.0, 1.05, 1.0], [0.9, 0.75, 0.82, 1.12], [1.9, 0.62, 0.62, 1.0], [2.5, 0.5, 0.36, 0.6], [2.65, 0.45, 0, 0]].map(([x, y, r, w]) => ({ c: fp(x, y), a: Y, b: [0, 0, 1], r: [r, w] })), 10, Q.boot, { g: 0.6 });
      if (!lo) K.loft([[-2.8, 0, 0], [-2.75, 0.24, 0.8], [-0.5, 0.18, 0.98], [1.6, 0.2, 1.12], [2.7, 0.2, 0.6], [2.75, 0, 0]].map(([x, r, w]) => ({ c: fp(x, -0.12), a: Y, b: [0, 0, 1], r: [r, w] })), 8, '#0f0d0c', {});
    }
    // neck, head. The head has its own frame: it looks where it's going, whatever the back does
    const nk = sp(1.06, 0.1), ha = S.head ?? 0.05, hr = S.headRoll || 0, hy = S.headYaw || 0;
    const Fh = [Math.cos(ha) * Math.cos(hy), -Math.sin(ha), Math.cos(ha) * Math.sin(hy)], up0 = unit(sub([0, Math.cos(hr), Math.sin(hr)], mul(Fh, dot([0, Math.cos(hr), Math.sin(hr)], Fh)))), Zh = cross(Fh, up0), hc = add(add(nk, unit(add(up0, sub(sp(1.08), sp(0.98)))), 2.75), Fh, 0.45), hp = (f, u, z) => add(add(add(hc, Fh, f), up0, u), Zh, z);
    K.loft([[sp(1.0), 1.3], [mix(sp(1.05), hc, 0.4), 1.15], [hc, 1.2]].map(([c, r]) => ({ c, a: Fh, b: Zh, r: [r, r] })), 10, dark(SKIN, 0.75), cl);
    // face: jaw to crown
    K.loft([[-2.75, 0.75, 0, 0], [-2.6, 0.75, 0.75, 0.75], [-2.1, 0.45, 1.55, 1.3], [-1.3, 0.25, 1.85, 1.72], [-0.3, 0.1, 2.0, 1.9], [0.7, 0, 2.05, 1.95], [1.6, 0, 1.7, 1.6], [2.2, 0, 0, 0]].map(([u, f, a, b]) => ({ c: hp(f, u, 0), a: Fh, b: Zh, r: [a, b] })), 12, v => v < 0.35 ? '#d9b096' : SKIN, cl);
    if (!lo) {
      K.ball(hp(2.25, -0.75, 0), [0.62, 0.62, 0.46], '#e59a80', { x: Fh, y: up0, g: 0.08 }, 8, 5);                                                                  // nose
      for (const s of [1, -1]) { K.ball(hp(1.55, -1.0, s * 1.0), [0.6, 0.55, 0.6], '#eaa58c', { x: Fh, y: up0, g: 0.05 }, 7, 4); K.ball(hp(0.0, -0.95, s * 1.9), [0.55, 0.75, 0.25], '#e0a88e', { x: Fh, y: up0 }, 7, 4); }   // cheeks, ear lobes
      K.loft([-0.85, -0.5, 0, 0.5, 0.85].map((t, i) => ({ c: hp(2.08 - t * t * 0.42, -1.75 + t * t * 0.3, t), a: up0, b: Fh, r: [i % 4 ? 0.12 : 0, i % 4 ? 0.14 : 0] })), 5, '#8a3f38', {});                              // a grin
    }
    // goggles: a leather mask, two round lenses in brass
    K.loft([-1.75, -1.6, -0.9, 0, 0.9, 1.6, 1.75].map((z, i) => ({ c: hp(1.92 - z * z * 0.28, 0.22, z), a: up0, b: Fh, r: [[0, 0.7, 0.85, 0.5, 0.85, 0.7, 0][i], [0, 0.35, 0.42, 0.4, 0.42, 0.35, 0][i]] })), 8, '#3a2214', { g: 0.3 });
    if (!lo) for (const s of [1, -1]) { const c = hp(2.12, 0.24, s * 0.88), d = unit(add(Fh, Zh, s * 0.28)); K.lathe(c, d, [[0.8, -0.2], [0.86, 0.2], [0.66, 0.3]], 12, '#caa04a', { g: 1, m: 0.8 }); K.lathe(c, d, [[0.68, 0.24], [0.4, 0.36], [0, 0.42]], 12, '#1d3a44', { g: 2.2 }); }
    // hair below the helmet
    if (Q.curls) { for (let k = 0; k < (lo ? 3 : 9); k++) { const t = lerp(0.95, TAU - 0.95, k / (lo ? 2 : 8)); K.ball(hp(Math.cos(t) * 2.35 - 0.1, -1.55 - (k % 2) * 0.55, Math.sin(t) * 2.2), 0.95, Q.hair, cl, 7, 5); } }
    else if (!lo) K.loft([[-2.4, 1.6, 1.4], [-2.2, 2.02, 1.86], [-1.4, 2.24, 2.12], [-0.6, 2.2, 2.1]].map(([u, a, b]) => ({ c: hp(-0.35, u, 0), a: mul(Fh, -1), b: Zh, r: [[a, 0.4], b] })), 14, (v, j) => dark(Q.hair, (Math.round(j * 14) % 2 ? 0.8 : 1) * (v < 0.2 ? 0.75 : 1)), cl);
    // helmet: an open-faced shell, lower at the back
    const HR = 2.72, brim = t => { const a = Math.abs(t > PI ? t - TAU : t); return a < 0.75 ? 1.06 : a < 1.35 ? lerp(1.06, 1.98, sm((a - 0.75) / 0.6)) : lerp(1.98, 2.08, sm((a - 1.35) / 1.2)); }, hs = (t, f, r) => hp(-0.12 + Math.cos(t) * Math.sin(f) * r * 1.09, 0.3 + Math.cos(f) * r * 1.02, Math.sin(t) * Math.sin(f) * r), hn = lo ? 9 : 24, hm = lo ? 3 : 8;
    const hc0 = hp(-0.12, 0.3, 0), shell = Array.from({ length: hm + 1 }, (_, i) => Array.from({ length: hn + 1 }, (_, j) => { const t = (j % hn) / hn * TAU; return hs(t, brim(t) * i / hm, HR); }));
    K.grid(shell, '#fff', { g: 0.9, tip: () => up0, uv: p => P['hel' + (Q.helmet ?? o.helmet ?? 0)].uv(0.5 + dot(sub(p, hc0), Zh) / (HR * 2.1), 0.5) }, p => sub(p, hc0), true);
    if (!lo) {
      const rim = (e, r) => Array.from({ length: hn + 1 }, (_, j) => { const t = (j % hn) / hn * TAU; return hs(t, brim(t) + e, r); });
      K.grid([rim(-0.03, HR + 0.02), rim(-0.01, HR + 0.13), rim(0.04, HR + 0.1), rim(0.05, HR - 0.25)], '#1a1512', { g: 0.4 }, p => sub(p, hc0), true);                                              // rubber edge
      const st = (e, r) => Array.from({ length: 21 }, (_, j) => { const t = lerp(0.62, TAU - 0.62, j / 20), a = Math.min(t, TAU - t); return hs(t, lerp(1.36, 1.5, sm(a / 2)) + e, a < 0.95 ? r - 0.25 : r); }); K.grid([st(-0.17, HR + 0.02), st(-0.15, HR + 0.12), st(0.15, HR + 0.12), st(0.17, HR + 0.02)], '#3a2214', { g: 0.3 }, p => sub(p, hc0));   // goggle strap
      K.ball(hs(PI, 1.5, HR + 0.16), [0.2, 0.42, 0.6], '#caa04a', { x: Fh, y: up0, g: 1, m: 0.8 }, 6, 4);
      const pk = (r, e) => Array.from({ length: 9 }, (_, j) => { const t = lerp(-0.75, 0.75, j / 8); return add(add(hs(t, 1.0, HR + 0.03), Fh, r * Math.cos(t * 1.5)), up0, -r * 0.22 - t * t * r * 0.3); }); K.grid([pk(0, 0), pk(0.7, 0), pk(1.35, 0)], o.peak || '#1a1512', { g: 0.6, both: true, thick: 0.1 }, () => up0);   // peak
      for (const s of [1, -1]) K.pipe([hs(s * 1.35, 1.95, HR - 0.1), hp(0.9, -2.0, s * 1.35), hp(0.85, -2.75, 0)], 0.15, 4, '#2a1a10');                                                               // chin strap
    }
    // scarf: twice round the neck and off behind
    K.loft([[0.98, 1.6, 0.0], [1.0, 2.1, 0.05], [1.06, 2.3, 0.1], [1.13, 2.15, 0.18], [1.17, 1.6, 0.22]].map(([u, r, f]) => ({ c: sp(u, f), a: F(1), b: Z, r: [r * 0.95, r] })), 14, (v, j) => dark(Q.scarf[Math.floor(j * 13.99) % 4 < 2 ? 0 : 1], v < 0.2 ? 0.6 : 1), cl);
    for (const [s, L] of [[-1, 12.5], [1, 9]]) {
      const n = lo ? 3 : 12, L0 = sp(1.06, -1.5, s * 1.0), pts = [], w0 = lo ? 0.2 : 1;
      for (let i = 0; i <= n; i++) {
        const t = i / n, d = t * L, k = Math.pow(t, 0.8), ph = t * 7.5 + s * 0.7, A = Math.sin(ph) * wv[0] - Math.cos(ph) * wv[1];
        const fl = [L0[0] - d * 0.93, L0[1] + d * 0.2 + 0.7 * Math.sin(t * 4 + s) * t + A * k * 1.35, L0[2] + s * t * 1.5 + Math.sin(t * 5 + s * 2) * 0.5 * t + A * k * 1.0];   // streaming
        const b = -clamp(d / TORSO, 0, 0.95), hg = add(sp(1.02 + b, -2.75 - (d > 8 ? (d - 8) * 0.2 : 0), s * 1.25 + t * s * 0.5), [0, 0, 0]);                                         // hanging down the back
        pts.push(mix(fl, hg, S.limp));
      }
      K.loft(pts.map((c, i) => { const T = unit(sub(pts[Math.min(i + 1, n)], pts[Math.max(i - 1, 0)])), tw = lerp(0.9 + Math.sin(i * 0.5) * 0.35, 0, S.limp), b = unit(sub([0, Math.sin(tw), Math.cos(tw)], mul(T, dot([0, Math.sin(tw), Math.cos(tw)], T)))), w = i === 0 ? 0.7 : 1.02; return { c, a: cross(b, T), b, r: [i === n && !lo ? 0.1 : 0.2, w] }; }), lo ? 4 : 8, (v, j) => dark(Q.scarf[Math.floor(v * 11.99) % 3 === 2 ? 1 : 0], 1), cl);
      if (!lo) for (let q = -2; q <= 2; q++) { const e = pts[n], T = unit(sub(e, pts[n - 1])); K.pipe([add(e, [0, 0, q * 0.4]), add(add(e, T, 0.9), [0, -0.1, q * 0.44])], [0.16, 0.05], 4, Q.scarf[1]); }                                      // tassels
    }
    if (o.dog) dog(K, o.dog, S);
  }
  // the sheepdog in the sidecar, goggles and all
  function dog(K, at, S) {
    const lo = K.lo, wv = S.wave || [0, 0], fl = S.fly ? 1 : 0, rl = (S.roll || 0) * 0.5, y0 = at[1] + fl * 2.4 - (S.tuckK || 0) * 0.8, c = [at[0], y0, at[2] + rl * 3], bl = '#1b1a1d', wh = '#f1ece2', p = (x, y, z) => [c[0] + x, c[1] + y, c[2] + z + rl * y * 0.3], cl = { g: 0.06 };
    K.loft([[-4, -0.6, 2.3], [-1.5, -0.3, 2.5], [1, 0.2, 2.15], [3, 0.7, 1.75], [4.6, 1.1, 1.4], [5.4, 1.3, 1.2]].map(([y, x, r]) => ({ c: p(x, y, 0), a: [1, 0, 0], b: [0, 0, 1], r: [r, r * 0.92] })), 14, (v, j) => v > 0.75 && v < 0.93 ? wh : Math.min(j, 1 - j) < (v > 0.4 ? 0.24 : 0.15) ? wh : bl, cl);
    for (const s of [1, -1]) K.pipe([p(1.8, 1.5, s * 1.3), p(3.4, 0.8, s * 1.5), p(4.6, 1.3, s * 1.5)], [0.85, 0.7, 0.75], 8, v => v > 0.45 ? wh : bl, Object.assign({ cap: true }, cl));   // paws up on the edge
    const h = p(2.2, 6.5, 0), hp = (x, y, z) => add(h, [x, y, z]);
    K.ball(h, [1.95, 1.7, 1.65], (v, j) => Math.min(j, 1 - j) < 0.045 ? wh : bl, cl, 14, 8);
    K.loft([[0.9, 0, 0, 0], [1.2, -0.25, 1.15, 1.1], [2.2, -0.45, 0.85, 0.8], [3.3, -0.55, 0.62, 0.6], [3.8, -0.5, 0.42, 0.42], [4.0, -0.45, 0, 0]].map(([x, y, a, b]) => ({ c: hp(x, y, 0), r: [a, b] })), 10, wh, cl);
    K.ball(hp(3.95, -0.2, 0), 0.36, '#141214', { g: 0.8 }, 7, 5); if (!lo) K.grid([[2.6, 0], [3.0, 0.2], [3.1, 0.9 + wv[0] * 0.25], [2.7, 1.7 + wv[1] * 0.3]].map(([x, d]) => [-0.38, 0, 0.38].map(z => hp(x, -1.0 - d, 0.35 + z + d * 0.25))), '#e2606a', { both: true, thick: 0.08, g: 0.4 }, () => [1, 0, 0]);
    for (const s of [1, -1]) { const w = S.limp ? 0 : 0.35, f = wv[0] * 0.4 + s * wv[1] * 0.3; // ears: up, tips folded, blown back
      K.loft([[-0.2, 0.95, 0.5], [0.7, 0.8, 0.36], [1.5, 0.55, 0.24], [2.15, 0.3, 0.14], [2.4, 0, 0]].map(([y, a, b], i) => ({ c: hp(-0.35 - i * (0.32 + w * 0.6), 1.15 + y - i * i * (0.05 + w * 0.05) + i * i * 0.03 * f, s * (1.0 + i * 0.22)), a: [1, 0, 0], b: [0, 0, 1], r: [a, b] })), 7, bl, cl);
      if (!lo) { const d = unit([1, 0.15, s * 0.45]), e = hp(1.55, 0.5, s * 0.78); K.lathe(e, d, [[0.7, -0.5], [0.74, 0.1], [0.55, 0.2]], 10, '#c93a2a', { g: 0.9 }); K.lathe(e, d, [[0.58, 0.12], [0, 0.32]], 10, '#1d3a44', { g: 2.2 }); } }
    if (!lo) K.loft([-0.3, 0, 0.3].map(x => ({ c: hp(-0.2 + x, 0.35 + x * 0.1, 0), r: [1.62, 1.78] })), 12, '#c93a2a', { g: 0.2 });   // strap
    K.loft([[3.6, 1.6], [4.0, 1.85], [4.6, 1.7]].map(([y, r]) => ({ c: p(0.85 + y * 0.05, y, 0), a: [1, 0, 0], b: [0, 0, 1], r: [r, r] })), 12, '#c22d2d', cl); if (!lo) K.grid([0, 0.5, 1].map(t => [-1, 0, 1].map(q => p(2.6 + t * 0.2, 4.1 - t * 2.4, q * 1.3 * (1 - t)))), '#c22d2d', { both: true, g: 0.05 }, () => [1, 0, 0]);   // bandana
  }

  // ================================================================ the machines
  // Each: wheels f, r { x, R, h (half the tyre), o }, head: a point on the steering axis and which way it leans, pose, and make(K body, F fork, lo)
  const BIKES = {
    // ---- the oul' step-through: leg shields, a crate of milk, and a puttering wee exhaust
    honda50: {
      f: { x: 10.8, R: 5, h: 0.95, o: { drum: 1.7 } }, r: { x: -10.4, R: 5, h: 1, o: { drum: 1.7 } }, head: [[7.2, 14.4], [-0.34, 0.94]], helmet: 0,
      pose: { hip: [-3.4, 15.7, 0], a0: -0.02, a1: 0.3, hand: [5.6, 18.1, 5.0], foot: [2.4, 4.9, 3.9], knee: 0.12, elbow: 0.9 }, tuck: { hip: [-4.6, 15.6, 0], a0: 0.55, a1: 1.15, elbow: 0.5, head: 0.1 },
      make(K, F, lo) {
        const sk = '#5ea3c4', cream = '#f3ecd8', pt = { g: 1, uv: P.honda50.at };
        F.pair(() => { F.pipe([[10.9, 5.6, 1.35], [9.5, 9, 1.35], [7.6, 14.4, 1.2]], [0.62, 0.8, 0.95], 9, cream, PAINT); F.pipe([[10.8, 5, 1.5], [9.4, 4.7, 1.5], [9.9, 7.4, 1.4]], 0.36, 6, chrome, CHROME); });
        guard(F, [10.8, 5], 6.1, 1.65, 12, 172, t => 0.5 + Math.sin(t * PI) * 1.7, cream);
        F.hull([[9.9, 17.0, 1.35, 1.4, 1.45, 1], [9.2, 17.1, 1.6, 1.8, 1.75, 1], [7.6, 17.3, 1.5, 2.6, 1.7, 1], [6.1, 17.4, 0.9, 2.4, 1.2, 1]], 14, sk, PAINT); lamp(F, [9.8, 17, 0], 1.3, [1, 0.05, 0], chrome, CHROME, 0.3);
        if (!lo) clocks(F, [6.9, 19.0, 0], 1.9, 1.0, 0.4);
        bars(F, [[7.3, 17.8, 0.6], [6.9, 18.3, 2.6], [5.6, 18.1, 5]], { hand: [5.6, 18.1, 5], mirrors: [1], mirror: [5.6, 22.2, 6.2] });
        if (!lo) for (const s of [1, -1]) blinker(F, [8.4, 16.2, s * 3.1], [0, 0.4, -s * 1.4]);
        // leg shields: one sheet bent round the knees
        const rows = lo ? 3 : 9, cs = lo ? 4 : 12;
        K.grid(Array.from({ length: rows + 1 }, (_, i) => { const t = i / rows, y = lerp(15, 4.6, t), w = lerp(2.2, 4.9, sm(t * 2.2)) - sm((t - 0.75) * 4) * 1.1; return Array.from({ length: cs + 1 }, (_, j) => { const z = (j / cs - 0.5) * 2, q = Math.abs(z); return [7.1 - t * 0.9 + Math.sin(t * PI) * 0.5 - q * q * 2.1 + Math.pow(q, 8) * 0.5, y, z * w]; }); }), cream, { g: 0.9, both: true, thick: 0.18 }, () => [1, 0, 0]);
        K.pipe([[7, 14.6, 0], [4.6, 9.8, 0], [0.5, 8.4, 0], [-4, 9.8, 0]], [1.3, 1.25, 1.35, 1.7], 10, sk, PAINT);
        K.hull([[-0.6, 9.6, 1.3, 1.4, 1], [-2.4, 10, 2.4, 2.8, 1.9], [-5.5, 10.4, 2.4, 3.4, 2.4], [-9, 10.6, 1.9, 2.2, 2.3], [-12.4, 10.6, 1.1, 1.4, 2.0], [-14.6, 9.8, 0.8, 1, 1.5]], 14, '#fff', pt).decal(P.fifty, -4.4, 9, 2.2, 1.5);
        guard(K, [-10.4, 5], 6.2, 1.75, 20, 188, t => 0.6 + Math.sin(t * PI) * 1.4, sk);
        K.hull([[0.6, 13.0, 0.4, 0.5, 1.2], [-0.4, 13.2, 0.8, 0.8, 1.9], [-3.4, 13.3, 0.9, 0.9, 2.5], [-6.6, 13.6, 1.0, 0.9, 2.4], [-8.6, 13.7, 0.7, 0.8, 1.9]], 14, '#23211f', { g: 0.35, e: 0.7 }); if (!lo) K.hull([[0.7, 12.75, 0.16, 0.16, 1.3], [-3.4, 12.8, 0.18, 0.18, 2.62], [-8.7, 13.3, 0.16, 0.16, 2.0]], 14, '#e9e6da', {});
        // engine, pipe, chain case
        K.lathe([1, 6.3, 0], [1, 0.05, 0], lo ? [[1.8, 0], [1.8, 4]] : [0, 1, 2, 3, 4, 5].flatMap(i => [[1.35, i * 0.75], [1.95, i * 0.75 + 0.12], [1.95, i * 0.75 + 0.35], [1.35, i * 0.75 + 0.47]]).concat([[1.5, 4.5], [0, 4.8]]), 10, alu, SATIN);
        K.ball([-1.3, 6.2, 0], [3, 2.3, 2.3], alu, SATIN, 12, 8); K.ball([-1.8, 6.2, 1.5], [1.9, 1.7, 1.3], '#cfd4d8', SATIN, 12, 6);
        K.hull([[-0.6, 6.2, 1.3, 1.3, 0.4, 1, -2.3], [-5, 6, 1.35, 1.2, 0.45, 1, -2.4], [-11.6, 5, 1.5, 1.4, 0.4, 1, -2.3]], 10, sk, PAINT);
        K.pipe([[4.8, 5, 0.6], [3.6, 3.4, 2], [0, 3.2, 2.7], [-4, 3.8, 3]], 0.42, 8, chrome, CHROME); K.pipe([[-3.4, 3.8, 3], [-4.6, 3.9, 3], [-9, 4.4, 3.1], [-14, 5, 3.2], [-14.6, 5.1, 3.2]], [0.45, 1.05, 1.1, 0.95, 0.4], 12, chrome, CHROME);
        K.pair(() => spring(K, [-10.4, 5.2, 2.9], [-7.8, 11, 2.7], 0.62, chrome)); K.pair(() => K.pipe([[2.2, 4, 1.2], [2.2, 4, 4.9]], 0.42, 7, black, { cap: true })); if (!lo) K.pipe([[-3, 5, 2.6], [-3.6, 3.6, 4.2], [-2.6, 3.2, 5]], 0.25, 5, chrome, CHROME);
        // rack and the crate of milk
        K.pair(() => K.pipe([[-8, 12.6, 1.9], [-10, 13.2, 2.4], [-15.4, 13.2, 2.4], [-15.8, 13.2, 1.2], [-15.8, 13.2, 0]], 0.24, 5, chrome, CHROME)); K.pair(() => K.pipe([[-14.6, 13, 2.3], [-11, 8.4, 2.5]], 0.2, 5, chrome, CHROME));
        const cr = '#a81f16', X = -12.4, Y = 13.6, hx = 3.6, hz = 3.9; K.box([X, Y + 0.15, 0], [hx * 2, 0.3, hz * 2], 0, dark(cr, 0.5), {});
        for (const y of lo ? [2.2] : [0.7, 2.0, 3.3, 4.5]) { const h = lo ? 4.4 : y === 4.5 ? 0.75 : 0.5; for (const s of [-1, 1]) { K.box([X, Y + y, s * hz], [hx * 2 + 0.3, h, 0.3], 0, cr, { g: 0.4 }); K.box([X + s * hx, Y + y, 0], [0.3, h, hz * 2], 0, cr, { g: 0.4 }); } }
        if (!lo) { for (const a of [-1, 0, 1]) for (const s of [-1, 1]) { K.box([X + a * hx, Y + 2.5, s * hz], [0.5, 4.8, 0.42], 0, cr, { g: 0.4 }); if (a) K.box([X + a * hx, Y + 2.5, s * 1.3], [0.42, 4.6, 0.4], 0, cr, { g: 0.4 }); }
          for (const [x, z] of [[-1.9, -2.3], [0.2, -2.4], [2.1, -2.2], [-1.8, 0], [2.1, 0.1], [0.3, 0.2]]) { K.lathe([X + x, Y + 0.3, z], [0, 1, 0], [[0.95, 0], [0.95, 3.2], [0.5, 4.5], [0.46, 5.1]], 8, '#f5f3ea', { g: 0.9 }); K.lathe([X + x, Y + 5.4, z], [0, 1, 0], [[0.55, 0], [0.55, 0.35], [0, 0.42]], 8, '#c9ced2', CHROME); }
          K.ball([X + 1.4, Y + 4.2, 2.3], [1.7, 1.5, 1.6], (v, j) => Math.round(j * 9) % 2 ? '#6f9a3c' : '#8fb556', {}, 9, 6); K.lathe([X - 2.7, Y + 3.8, 2.2], [0.1, 1, 0.15], [[0.75, -3], [0.8, 3], [0.35, 3.02], [0, 2.6]], 9, '#e9e4d3', {}); }   // a cabbage and the paper
        stern(K, 'honda50', [-15.9, 9.7, 0], [0.8, 0.85, 1.1], [-16.7, 6.7, 0]); if (!lo) for (const s of [1, -1]) blinker(K, [-15.2, 10.4, s * 3], [0, 0, -s * 1.6]);
      },
    },
    // ---- the racer: full fairing, number 84, and no notion of comfort
    racer: {
      f: { x: 12, R: 5.2, h: 1.25, o: { cast: true, rim: '#23262b', disc: 3 } }, r: { x: -11.4, R: 5.3, h: 1.8, o: { cast: true, rim: '#23262b', disc: 2, one: true } }, head: [[8.2, 15.4], [-0.4, 0.92]], helmet: 1,
      pose: { hip: [-6.2, 16.9, 0], a0: 0.62, a1: 1.05, hand: [7.0, 15.9, 5.0], foot: [-4.4, 7.4, 3.5], knee: 0.1, elbow: 0.6, head: 0.0, toe: -0.2 }, tuck: { hip: [-7.4, 16.7, 0], a0: 1.1, a1: 1.42, elbow: 0.35, head: -0.02 },
      make(K, F, lo) {
        const or = '#fb5a00', pt = { g: 1.1, uv: P.racer.at };
        F.pair(() => { F.pipe([[12, 5.2, 1.95], [10.4, 9.2, 1.95]], 0.55, 8, '#33363b', { g: 0.9 }); F.pipe([[10.6, 8.6, 1.95], [7.9, 16, 1.95]], 0.78, 8, '#c99a35', { g: 1, m: 0.7 }); if (!lo) F.box([11.2, 5.9, 2.75], [2, 2.2, 0.7], 0.2, '#c99a35', { g: 0.6, m: 0.5, tilt: 0.6 }); });
        guard(F, [12, 5.2], 5.85, 1.6, 40, 165, t => 0.4 + Math.sin(t * PI) * 1.2, or); F.box([8, 16.1, 0], [2, 0.5, 5.2], 0.15, black, { tilt: 0.4 });
        bars(F, [[8, 16.2, 2], [7.6, 16.1, 3.4], [7, 15.9, 5]], { hand: [7, 15.9, 5], col: black });
        K.hull([[16.2, 14.6, 0.5, 0.5, 0.7, 1], [15.2, 14.6, 1.5, 1.4, 1.8, 0.95], [13, 14.4, 2.6, 2.6, 2.7], [10.4, 14, 3.7, 3.6, 3.3], [8, 12.8, 4.4, 4.6, 3.6], [6, 11.2, 4.8, 6.6, 3.7, 0.8], [2.5, 9.8, 4.6, 5.9, 3.6, 0.8], [-1, 8.8, 4.2, 4.6, 3.2, 0.8], [-4, 8.2, 2.4, 3.2, 2.2]], 20, '#fff', pt).decal(P.n84, 4, 11, 5.8, 4.8).decal(P.dash, -0.2, 5.8, 4.6, 1.7);
        if (!lo) { K.pair(() => { const d = [1, 0.12, 0.5]; K.hull([[14.95, 15.2, 0.62, 0.55, 0.3, 1, 1.45], [14.2, 15.3, 0.85, 0.7, 0.5, 1, 2.0], [12.7, 15.5, 0.65, 0.5, 0.42, 1, 2.65]], 10, '#fff2cd', { k: LIT, g: 1.4 }); }); K.hull([[15.9, 14.2, 0.35, 0.35, 0.8], [15.5, 13.6, 0.55, 0.5, 1.2]], 8, black, {}); }
        // screen: a smoked bubble over the clocks
        K.grid(Array.from({ length: lo ? 2 : 8 }, (_, i, a) => { const t = i / (lo ? 1 : 7); return Array.from({ length: lo ? 3 : 11 }, (_, j) => { const q = (j / (lo ? 2 : 10) - 0.5) * 2, w = lerp(2.4, 2.7, t); return [lerp(13.4, 7.4, t) - q * q * lerp(3.2, 1.8, t), lerp(16.4, 21.2, Math.sin(t * PI * 0.42) / Math.sin(PI * 0.42)) - q * q * lerp(0.9, 2.2, t), q * w * 1.12]; }); }), '#20303c', { k: GLASS, g: 2.2, both: true }, () => [1, 1, 0]);
        if (!lo) K.card([9.4, 18.1, 0], 3.4, 1.7, P.dial, [-1, 0.7, 0]);
        K.hull([[5.4, 14.6, 1.2, 1, 1.6], [4.2, 15, 2.9, 2, 3], [1.2, 15.2, 3.3, 2.4, 3.5], [-1.8, 15, 2.6, 2.4, 2.9], [-4.4, 14.4, 1.3, 2, 1.9]], 18, '#fff', pt); if (!lo) K.lathe([1.6, 18.45, 0], [-0.1, 1, 0], [[0.95, -0.2], [0.9, 0.12], [0, 0.16]], 12, chrome, CHROME);
        K.hull([[-3.6, 14.6, 0.7, 0.8, 1.6], [-5.5, 14.5, 0.8, 0.8, 2.6], [-9, 14.9, 0.9, 0.8, 2.7], [-10.2, 15.4, 0.9, 0.8, 2.3]], 12, '#1b1b1e', { g: 0.25 });
        K.hull([[-6, 13.4, 0.8, 1.2, 1.8], [-9.6, 14.6, 1.6, 1.6, 2.5], [-11.4, 16, 2.0, 1.6, 2.4], [-14.4, 17.2, 1.3, 1.1, 1.7], [-17.4, 18, 0.55, 0.5, 0.9]], 14, '#fff', pt);
        // swing arm, chain, can
        K.pair(() => { K.pipe([[-1.5, 7.6, 2.3], [-6, 7.2, 2.6], [-11.4, 5.3, 2.7]], [1, 1.05, 0.7], 8, '#9ea3a8', SATIN); K.pipe([[-3, 7, 2], [-3.8, 7.1, 4.1]], 0.35, 6, alu, { cap: true, g: 0.6 }); }); chainRun(K, [-1.8, 7.2], [-11.4, 5.3], -3.35);
        K.box([-4.4, 10.8, 0], [6, 5, 3.6], 0.3, iron, { g: 0.2 }); K.pipe([[-2, 4.6, 1], [-5, 5.6, 2.8], [-7.2, 7.6, 3.6]], 0.6, 8, '#8c7a62', SATIN); K.pipe([[-6.8, 7.2, 3.6], [-7.6, 7.8, 3.7], [-14, 11.2, 4], [-14.7, 11.6, 4]], [0.7, 1.3, 1.3, 1.0], 14, '#aeb4ba', CHROME); K.pipe([[-14.5, 11.5, 4], [-15.1, 11.8, 4]], [1.05, 0.95], 12, black, { cap: true });
        guard(K, [-11.4, 5.3], 6, 2, 60, 150, 0.8, '#17181a', { g: 0.6 });
        if (!lo) { K.pair(() => { K.pipe([[10.6, 17.4, 2.4], [9.8, 18.6, 4.8]], 0.25, 5, black); K.ball([9.4, 19, 5.7], [0.7, 0.85, 1.5], or, PAINT, 10, 6); K.card([8.75, 19, 5.7], 2.3, 1.3, P.white, [-1, 0, -0.1], [0, 1, 0], { g: 2.4, m: 0.6 }); }); }
        K.pipe([[-14, 16, 0], [-16, 13.6, 0], [-17, 10.8, 0]], [0.6, 0.4, 0.3], 6, black); stern(K, 'racer', [-17.3, 17.6, 0], [0.5, 0.5, 1.15], [-17.1, 11.9, 0], 0.35); if (!lo) for (const s of [1, -1]) blinker(K, [-16.2, 14, s * 2.6], [0, 0, -s * 2]);
      },
    },
    // ---- the big adventure tourer: panniers, a tent, and a hi-vis vest for the Glenshane
    tourer: {
      f: { x: 13, R: 6, h: 1.15, o: { rim: '#c99a35', disc: 2.6, knob: 22 } }, r: { x: -11.8, R: 5.7, h: 1.6, o: { rim: '#c99a35', disc: 2, one: true, knob: 20 } }, head: [[8, 18], [-0.42, 0.91]], helmet: 2, jacket: 'jk_tourer',
      pose: { hip: [-2.8, 19.6, 0], a0: 0.0, a1: 0.26, hand: [6.0, 22.6, 6.4], foot: [-0.2, 8.6, 4.3], knee: 0.2, elbow: 1.2 }, tuck: { hip: [-4, 19.3, 0], a0: 0.5, a1: 1.0, elbow: 0.8, head: 0.05 },
      make(K, F, lo) {
        const bl = '#1f5f8f', cr = '#e9e6dc', pt = { g: 1, uv: P.tourer.at };
        F.pair(() => { F.pipe([[13, 6, 1.95], [10.8, 11, 1.95]], 0.5, 8, chrome, CHROME); F.pipe([[11, 10.4, 1.95], [7.4, 19.6, 1.95]], 0.8, 8, '#2a2c30', { g: 0.8 }); });
        guard(F, [13, 6], 6.9, 1.6, 62, 150, 0.5, black, { g: 0.5 }); F.box([7.4, 20.2, 0], [2.2, 0.6, 5.4], 0.15, black, { tilt: 0.4 });
        bars(F, [[7.2, 20.8, 0.8], [7.4, 22, 2.8], [6.6, 22.8, 4.6], [6, 22.6, 6.4]], { hand: [6, 22.6, 6.4], mirrors: [1, -1], mirror: [6, 26.6, 6.8], mcol: black, col: '#33363b' });
        F.pair(() => F.hull([[8.9, 22.6, 0.5, 0.8, 1.2, 0.9, 6.5], [8.3, 22.7, 1.1, 1.5, 2.3, 0.9, 6.5], [7.5, 22.8, 1.2, 1.6, 2.6, 0.9, 6.5]], 10, '#26282c', { g: 0.6 }));                     // hand guards
        K.hull([[18.6, 14.6, 0.16, 0.2, 0.5], [16, 15.4, 0.4, 0.5, 1.4], [12.4, 16.5, 0.9, 1, 1.9], [9, 17.4, 1.2, 1.2, 2.2]], 12, cr, PAINT);                                    // beak
        K.hull([[12.2, 18.8, 1.3, 1.2, 1.8], [11.4, 18.8, 2.2, 1.8, 2.8], [9.2, 18.4, 2.6, 2.6, 3.4], [6, 17, 2.6, 3.4, 4.1], [3, 16.6, 3.4, 3.2, 4.3], [0, 16.8, 3, 3, 3.6], [-2.4, 16.8, 1.8, 2.4, 2.2]], 18, '#fff', pt).decal(P.wander, 2.8, 17.1, 6.4, 1.3); K.hull([[12.75, 19, 0.7, 0.75, 1.7, 0.6], [11.9, 19, 1.15, 1.2, 2.5, 0.6]], 14, black, { g: 0.9 }); K.hull([[13.15, 19, 0.45, 0.5, 1.4, 0.6], [12.6, 19, 0.6, 0.65, 1.6, 0.6]], 12, '#fff2cd', { k: LIT, g: 1.4 });
        K.grid(Array.from({ length: lo ? 2 : 7 }, (_, i) => { const t = i / (lo ? 1 : 6); return Array.from({ length: lo ? 3 : 9 }, (_, j) => { const q = (j / (lo ? 2 : 8) - 0.5) * 2; return [lerp(11.4, 8.4, t) - q * q * 1.8, lerp(20.4, 27.6, t) - Math.pow(Math.abs(q), 3) * t * 1.4, q * lerp(3, 2.7, t)]; }); }), '#8fb0bd', { k: GLASS, g: 2.2, both: true }, () => [1, 0.3, 0]); if (!lo) K.card([8.7, 21.6, 0], 3.6, 1.8, P.dial, [-1, 0.5, 0]);
        K.hull([[-0.6, 17.8, 0.6, 0.8, 1.6], [-2.6, 17.9, 0.8, 1, 2.8], [-5.4, 18.1, 0.9, 1, 2.9], [-6.8, 19, 1, 1.4, 2.9], [-10, 19.2, 0.9, 1.4, 2.6], [-11.4, 19.2, 0.6, 1, 2]], 12, '#1d1d20', { g: 0.25 });
        // engine room: twin cylinders, bash plate, crash bars, frame
        K.box([1.6, 9.2, 0], [8, 6, 5], 0.5, '#3b3e43', { g: 0.35, m: 0.3 }); engineFins(K, [3, 13.6, 0], [4, 4, 4.6], -0.15); K.pair(() => K.lathe([0.6, 8.8, 2.4], [0, 0, 1], [[2.2, 0], [2.1, 0.6], [1.5, 0.9], [0, 0.95]], 14, '#6a6f75', SATIN));
        K.hull([[8, 9.6, 1.4, 1.2, 1.8, 0.6], [6.4, 6.4, 1.6, 1, 2.2, 0.6], [-2, 5.4, 0.8, 0.5, 2.2, 0.6]], 10, alu, SATIN); K.box([-4, 13.4, 0], [6, 7, 3.2], 0.4, iron, { g: 0.2 });
        K.pair(() => { K.pipe([[7.4, 15.4, 2.6], [8, 14.4, 5], [6.2, 11, 5.4], [3.4, 7.6, 4.4], [1, 6.4, 2]], 0.36, 7, '#c9ced2', SATIN); K.pipe([[7, 16.6, 1.6], [1.4, 12, 2.8], [-3.4, 9, 2.4]], 0.5, 7, '#c23a22', { g: 0.8 }); K.pipe([[-3, 9.2, 2.2], [-11.8, 5.7, 2.6]], [0.9, 0.65], 8, '#33363a', { g: 0.5 }); K.pipe([[-2, 15.6, 1.8], [-14.6, 17.6, 1.8]], 0.4, 6, '#c23a22', { g: 0.8 }); K.pipe([[-0.6, 7.4, 2.2], [-0.4, 7.7, 5.2]], 0.42, 6, black, { cap: true }); });
        chainRun(K, [-2, 8.6], [-11.8, 5.7], -3.3); K.pipe([[5, 11, 1.4], [6.6, 7.4, 2.6], [1, 5.8, 3], [-5, 8, 3.2]], 0.55, 7, '#9a8468', SATIN); K.pipe([[-5, 8, 3.2], [-6, 8.6, 3.4], [-9, 9.8, 3.6]], [0.6, 1.2, 1.1], 10, '#8f959b', CHROME);
        guard(K, [-11.8, 5.7], 6.6, 2, 55, 160, 0.6, black, { g: 0.4 });
        // panniers, top box, the tent
        K.pair(() => K.pipe([[-6.6, 16.4, 2], [-7, 16.6, 4.6], [-15.4, 16.6, 4.6], [-15.4, 10, 4.6]], 0.3, 5, black)); const bx = { cell: P.alu, g: 0.5, m: 0.25 };
        for (const s of [1, -1]) { K.box([-11.4, 13.2, s * 6.8], [9, 7.6, 4], 0.45, '#fff', bx); if (!lo) { K.box([-11.4, 17.1, s * 6.8], [9.2, 0.5, 4.2], 0.15, '#aab0b5', SATIN); K.card([-11.4, 12.2, s * 8.83], 6.4, 3.8, P.stick, [0, 0, s], [0, 1, 0], { k: CUT, g: 0.3 }); } }
        K.box([-14.4, 21.4, 0], [6, 3.7, 8], 0.4, '#fff', bx); K.box([-14.4, 23.4, 0], [6.2, 0.5, 8.2], 0.15, '#aab0b5', SATIN); K.box([-13.6, 19.2, 0], [7, 0.5, 5], 0, black, {});
        K.lathe([-14.4, 24.7, 0], [0, 0, 1], [[0, -4.7], [0.7, -4.6], [1.15, -4.4], [1.2, 4.4], [0.7, 4.6], [0, 4.7]], 12, '#b8470f', {}); if (!lo) for (const z of [-2.6, 2.6]) K.lathe([-14.4, 24.7, z], [0, 0, 1], [[1.24, -0.25], [1.32, 0], [1.24, 0.25]], 12, black, {});
        K.pipe([[-14, 17.4, 0], [-16.6, 15.6, 0], [-17.4, 11.6, 0]], [0.7, 0.5, 0.3], 6, black); stern(K, 'tourer', [-16.6, 18, 0], [0.6, 0.7, 1.7], [-17.6, 13.2, 0], 0.2); if (!lo) for (const s of [1, -1]) blinker(K, [-16.2, 18, s * 3.6], [0, 0, -s * 2]);
      },
    },
    // ---- the old twin and its sidecar. It can't lean, so it doesn't
    vintage: {
      f: { x: 11.8, R: 5.7, h: 0.95, o: { drum: 2.3 } }, r: { x: -11, R: 5.7, h: 1.05, o: { drum: 2.1 } }, extra: [[-1.5, 4.9, -17, 0.95, { drum: 1.6 }]], head: [[7.6, 15], [-0.42, 0.91]], helmet: 3, shift: 6, steady: true, dog: [-3.2, 11.6, -10.8],
      pose: { hip: [-4.6, 16.6, 0], a0: 0.0, a1: 0.32, hand: [4.6, 19.0, 5.6], foot: [1.4, 5.6, 3.7], knee: 0.12, elbow: 0.95 }, tuck: { hip: [-5.6, 16.4, 0], a0: 0.55, a1: 1.1, elbow: 0.5, head: 0.08 },
      make(K, F, lo) {
        const mr = '#560a16', bk = '#121214', gold = '#d9b25a', pt = { g: 1.1, uv: P.vintage.at };
        F.pair(() => { F.pipe([[11.8, 5.7, 1.6], [10.8, 8, 1.6]], 0.45, 7, chrome, CHROME); F.pipe([[10.9, 7.6, 1.6], [9.3, 11.2, 1.6], [7.4, 16.4, 1.6]], [0.75, 0.72, 0.9], 8, bk, PAINT); if (!lo) F.pipe([[11.8, 5.7, 1.9], [14.6, 11, 1.5]], 0.14, 4, chrome, CHROME); });
        guard(F, [11.8, 5.7], 6.7, 1.55, 18, 178, 0.7, mr); if (!lo) { guard(F, [11.8, 5.7], 6.76, 0.14, 18, 178, 0, gold, { both: false }); F.box([13.6, 13.4, 0], [4.4, 1.9, 0.16], 0, bk, { tilt: -0.32 }); for (const s of [1, -1]) F.card([13.6, 13.4, s * 0.1], 4.2, 1.7, P.pl_vintage, [0, 0, s], [0.32 , 1, 0]); }
        lamp(F, [10.6, 16.6, 0], 2.05, [1, 0, 0], chrome, CHROME, 1.35); F.box([7.2, 17, 0], [2, 0.6, 4.6], 0.15, bk, { tilt: 0.4, g: 1 }); if (!lo) clocks(F, [8.0, 18.7, 0], 2.2, 1.1, 0.5);
        bars(F, [[7.2, 17.6, 0.6], [7.4, 18.8, 2.8], [6.2, 19.3, 4.4], [4.6, 19, 5.6]], { hand: [4.6, 19, 5.6], mirrors: [1], mirror: [4.6, 23, 6.6] });
        // tank with its knee rubbers, frame, sprung saddle
        K.hull([[7.2, 15.4, 0.9, 0.7, 0.9, 1], [6, 15.4, 2.1, 1.6, 2.2, 0.95], [3, 15.2, 2.7, 2, 2.95, 0.95], [-0.4, 14.9, 2.2, 1.7, 2.4, 0.95], [-2.8, 14.5, 1.2, 1.1, 1.3, 1]], 18, '#fff', pt).decal(P.boreen, 2.3, 15.2, 5.6, 1.9); if (!lo) { K.lathe([3.4, 17.9, 0], [-0.1, 1, 0], [[0.9, -0.2], [0.95, 0.2], [0.7, 0.4], [0, 0.45]], 12, chrome, CHROME); K.pair(() => K.ball([-0.6, 14.6, 2.25], [1.7, 1.1, 0.35], '#161617', {}, 10, 5)); }
        K.pipe([[7.4, 15.4, 0], [6, 9, 0], [4.6, 4.6, 0]], 0.65, 8, bk, PAINT); K.pair(() => { K.pipe([[4.6, 4.4, 1.4], [0, 3.8, 1.8], [-4.4, 4.6, 1.9], [-11, 5.7, 1.9]], 0.5, 7, bk, PAINT); K.pipe([[-3.6, 14, 1], [-11, 5.7, 2]], 0.42, 6, bk, PAINT); }); K.pipe([[-2.8, 14.2, 0], [-4.2, 4.8, 0]], 0.65, 8, bk, PAINT);
        K.hull([[-1.6, 15.2, 0.5, 0.5, 0.7, 1], [-2.6, 15.3, 0.7, 0.6, 1.2, 1], [-4.6, 15.0, 0.8, 0.8, 2.4, 1], [-6.8, 15.2, 1.1, 0.9, 3, 1], [-8.4, 15.7, 0.7, 0.7, 2.2, 1]], 16, '#5a3218', { g: 0.5 }); if (!lo) { K.pair(() => spring(K, [-7.2, 11.6, 1.8], [-7.2, 14.6, 2], 0.62, chrome)); }
        // the engine: two pots, black cases of oil, the primary cover on the left
        K.box([0.6, 6.6, 0], [6.6, 4.6, 4], 0.7, alu, SATIN); K.box([-3.8, 7.2, 0], [3.4, 3.8, 3.8], 0.7, alu, SATIN); engineFins(K, [1.6, 10.8, 0], [3.8, 4, 4.8]); K.box([1.6, 13, 0], [3.4, 1, 4.2], 0.35, alu, SATIN);
        K.hull([[3.2, 6.4, 0.6, 0.6, 0.4, 1, -2.3], [2.2, 6.4, 1.7, 1.7, 0.75, 1, -2.4], [-2.4, 6.6, 1.5, 1.5, 0.75, 1, -2.4], [-5.2, 6.8, 1.6, 1.6, 0.6, 1, -2.4], [-6, 6.8, 0.6, 0.6, 0.4, 1, -2.3]], 12, chrome, CHROME); K.lathe([1.2, 6.8, 2], [0, 0, 1], [[1.7, 0], [1.6, 0.6], [1, 0.9], [0, 0.95]], 14, chrome, CHROME); if (!lo) K.box([-6.4, 10.6, 1.7], [3.6, 3, 1.2], 0.35, bk, PAINT);
        K.pair(() => { K.pipe([[3.4, 12.2, 1.6], [5.6, 11, 2.2], [5, 6, 2.9], [1.6, 4, 3.1], [-4, 4.2, 3.2]], 0.52, 9, chrome, CHROME); K.pipe([[-3.6, 4.2, 3.2], [-5, 4.3, 3.2], [-12, 5.6, 3.3], [-15.2, 6.3, 3.3], [-15.8, 6.4, 3.3]], [0.55, 0.9, 1.25, 0.8, 0.4], 12, chrome, CHROME); K.pipe([[1.2, 4.6, 1.6], [1.2, 4.7, 4.6]], 0.4, 6, black, { cap: true }); });
        guard(K, [-11, 5.7], 6.8, 1.7, 30, 196, 0.8, mr); if (!lo) guard(K, [-11, 5.7], 6.86, 0.14, 30, 196, 0, gold, { both: false }); K.pair(() => K.pipe([[-11, 5.7, 2.1], [-16.6, 9, 1.7]], 0.18, 5, chrome, CHROME)); chainRun(K, [-4.6, 6.8], [-11, 5.7], -2.7);
        stern(K, 'vintage', [-17.3, 10.3, 0], [0.7, 0.75, 0.9], [-18, 7.4, 0]);
        // the sidecar: a wee boat on a frame, with a padded edge for a dog's elbows
        const z = -10.8, cp = { g: 1.1, uv: P.car.at }; K.hull([[13.6, 7.6, 0.5, 0.5, 0.5, 1, z], [12, 7.6, 1.5, 1.5, 1.4, 1, z], [8.4, 7.7, 2.7, 2.6, 2.7, 0.95, z], [3, 7.9, 3.5, 3.3, 3.9, 0.9, z], [-3, 8.1, 3.7, 3.5, 4.2, 0.9, z], [-8, 8.1, 3.5, 3.1, 3.7, 0.9, z], [-12, 7.6, 2, 1.7, 2, 0.95, z], [-13.6, 7.3, 0.6, 0.6, 0.6, 1, z]], 20, '#fff', cp).decal(P.shep, 5.4, 6.2, 4.4, 1.5);
        const co = (r, y) => Array.from({ length: 21 }, (_, i) => { const t = (i % 20) / 20 * TAU; return [-3 + Math.cos(t) * 4.1 * r, y + (Math.cos(t) > 0 ? 0 : 0), z + Math.sin(t) * 2.7 * r]; });
        K.grid([co(1, 11.75), co(0.01, 11.8)], '#0b0a0a', { g: 0 }, () => [0, 1, 0], true); K.grid([co(1.13, 11.4), co(1.12, 11.9), co(1.03, 12.15), co(0.94, 11.9), co(0.94, 11.5)], '#4a2a16', { g: 0.4 }, p => [p[0] + 3, 1, p[2] - z], true);
        K.grid(Array.from({ length: lo ? 2 : 5 }, (_, i, a) => { const t = i / (lo ? 1 : 4); return Array.from({ length: lo ? 3 : 9 }, (_, j) => { const q = (j / (lo ? 2 : 8) - 0.5) * 2; return [lerp(4.4, 2.6, t) - q * q * 1.6, lerp(10.8, 14.6, t) - q * q * lerp(0.4, 1, t), z + q * 2.8]; }); }), '#a9c4cd', { k: GLASS, g: 2.2, both: true }, () => [1, 0.5, 0]);
        K.pair(() => {}); for (const x of [6, -7]) K.pipe([[x, 4.6, -1.4], [x, 4.2, -6], [x, 4.2, -14.5]], 0.45, 6, bk, PAINT); K.pipe([[2, 12, -1], [1, 8, -7]], 0.35, 6, bk, PAINT); K.pipe([[-1.5, 4.9, -14], [-1.5, 4.9, -17]], 0.5, 6, chrome, CHROME); guard(K, [-1.5, 4.9, -17], 5.9, 1.6, -4, 184, 0.9, mr); K.pipe([[-1.5, 10.6, -16.4], [-1.5, 10, -14.4]], 0.25, 5, chrome, CHROME); lamp(K, [2.4, 10.4, -17], 0.8, [1, 0, 0], chrome);
        if (!lo) { K.ball([-6.9, 8.1, -17], [0.5, 0.5, 0.6], '#d01014', { k: TAIL, g: 1.2 }, 8, 5); K.pair(() => {}); K.pipe([[-14, 9.6, z - 2.4], [-6, 11.2, z - 3.4], [2, 11.4, z - 3.6], [6.6, 11.3, z - 3.5], [8.4, 12.2, z - 3.4], [8, 13.6, z - 3.3], [6.6, 13.2, z - 3.3]], 0.24, 6, '#8a5a2c', { g: 0.4 }); for (const x of [-7, 2]) K.box([x, 11.2, z - 3.5], [0.7, 0.8, 0.9], 0.1, '#3a2214'); }   // the crook, strapped on
      },
    },
    // ---- the quad: a bale on the back and half the bog on the wheels
    quad: {
      f: { x: 11.4, R: 5.2, h: 2.1, z: 8 }, r: { x: -10.8, R: 5.5, h: 2.6, z: 7.6 }, head: [[6, 15], [-0.4, 0.92]], helmet: 4, wide: true,
      pose: { hip: [-3.8, 17.2, 0], a0: 0.05, a1: 0.35, hand: [5.0, 20.4, 5.6], foot: [2.6, 7.4, 5.2], knee: 0.5, elbow: 1.1 }, tuck: { hip: [-4.6, 17.4, 0], a0: 0.5, a1: 1.0, elbow: 0.9, head: 0.05 },
      make(K, F, lo) {
        const rd = '#960c12', pt = { g: 0.8, uv: P.quad.at };
        F.pipe([[6.8, 13, 0], [5.4, 18.4, 0]], 0.6, 7, iron); bars(F, [[5.4, 18.4, 0.6], [5.6, 20, 2.4], [5.6, 20.7, 4], [5, 20.4, 5.6]], { hand: [5, 20.4, 5.6], col: '#2a2c2f' }); F.hull([[7.4, 19, 0.6, 0.8, 1.1], [6.4, 19.4, 1.2, 1.6, 1.8], [4.6, 19.5, 0.9, 1.4, 1.5]], 12, black, { g: 0.4 }); if (!lo) clocks(F, [5.2, 20.8, 0], 2.2, 1.1, 0.4);
        // body: nose, tank, seat
        K.hull([[14.6, 13, 0.8, 1.2, 2.2, 0.7], [13.4, 13.4, 1.6, 2.4, 3.2, 0.7], [9, 14.6, 1.8, 3, 3.2, 0.75], [5, 15, 1.8, 3.4, 2.9], [1, 15, 1.8, 3.2, 2.9], [-2, 14.4, 1, 2.6, 2.6]], 16, '#fff', pt).decal(P.bog, 5.6, 14.7, 8, 1.3);
        K.hull([[1.4, 15.8, 0.5, 0.8, 1.4], [-0.4, 15.6, 0.9, 1.4, 2.6], [-5, 15.7, 0.9, 1.6, 3.2], [-9, 16, 0.9, 1.8, 3.2], [-10.4, 16, 0.5, 1.4, 2.6]], 14, '#1b1b1d', { g: 0.25 });
        // plastic wings over the wheels: arches out from the body, turned down at the edge
        K.pair(() => { for (const [w, a0, a1, R1] of [[this.f, 26, 166, 6.6], [this.r, 14, 152, 6.9]]) { const ni = lo ? 4 : 14, zs = lo ? [2.2, 8, 10.6] : [2.2, 4, 6, 8, 9.6, 10.6, 11, 11]; K.grid(Array.from({ length: ni + 1 }, (_, i) => { const a = lerp(a0, a1, i / ni) * PI / 180; return zs.map((z, j) => { const e = j === zs.length - 1 ? 0.9 : j === zs.length - 2 ? 0.25 : 0, r = R1 + 0.9 - e; return [w.x + Math.cos(a) * r * 1.06, w.R + Math.sin(a) * r, z]; }); }), (v, u) => { const e = Math.max(Math.abs(v - 0.5) * 2, u * 0.9), m = clamp((e - 0.62) * 2.2 + Math.sin(v * 31 + u * 17) * 0.14 + Math.sin(v * 13 - u * 29) * 0.12, 0, 0.85); return u > 0.8 ? COL('#1a1a1b') : mix(COL(rd), COL('#2c2114'), m); }, { g: 0.8, both: true, thick: 0.1 }, p => [p[0] - w.x, p[1] - w.R, 0]); }
          K.box([0.4, 6.9, 5.4], [9.4, 0.7, 5.2], 0.2, black, { g: 0.15 }); K.pipe([[-4.6, 6.6, 8], [0, 6.2, 8.6], [5.4, 6.6, 8]], 0.4, 6, iron, { g: 0.4 }); lamp(K, [14.3, 14.2, 2.1], 1.05, [1, 0.05, 0.12], black, { g: 0.6 }, 0.6);
          K.pipe([[3, 7.6, 2.4], [11.4, 5.2, 6]], 0.45, 6, iron, { g: 0.4 }); K.pipe([[9, 13, 2.6], [11, 6, 5.6]], 0.6, 7, '#d8b02a', { g: 0.8 }); });
        K.box([0.6, 9, 0], [11, 6, 5.4], 0.6, iron, { g: 0.2 }); engineFins(K, [1.4, 11, 0], [4, 3.4, 5.8]); K.pipe([[-10.8, 5.5, -7.6], [-10.8, 5.5, 7.6]], 0.8, 8, iron, { g: 0.3 }); K.box([-9.4, 9.4, 0], [6, 5, 4.4], 0.5, '#202123', { g: 0.2 }); K.pipe([[-3, 9, 2.8], [-9, 10, 3], [-15.4, 10.6, 3.2]], [0.6, 1.2, 1.1], 10, '#7c8186', SATIN);
        // racks and bull bar
        const rack = (x0, x1, y, w) => { K.pair(() => K.pipe([[x0, y, 0], [x0, y, w - 1], [x0 + 0.8, y, w], [x1 - 0.8, y, w], [x1, y, w - 1], [x1, y, 0]], 0.34, 6, iron, { g: 0.6, seg: 3 })); if (!lo) for (const z of [-0.66, -0.33, 0, 0.33, 0.66]) K.pipe([[x0, y, z * w], [x1, y, z * w]], 0.24, 5, iron, { g: 0.6 }); }; rack(6.8, 15.4, 16.6, 6.6); rack(-17.6, -9, 14.9, 7.6);
        K.pair(() => { K.pipe([[15, 8, 0], [16.6, 9, 3.4], [16.6, 12.6, 3.8], [15.2, 16.6, 4]], 0.42, 7, iron, { g: 0.6 }); K.pipe([[-16.4, 11.6, 5], [-16.4, 14.9, 5]], 0.3, 5, iron); }); K.pipe([[16.6, 12.6, -3.8], [16.8, 12.6, 0], [16.6, 12.6, 3.8]], 0.36, 6, iron, { g: 0.6 });
        // the bale: a small square one across the rack, in blue twine
        K.box([-13.8, 18.2, 0], [7, 6, 15.4], 0.5, '#fff', { cell: P.bale, g: 0 }); if (!lo) { for (const z of [-4, 4]) { K.box([-13.8, 18.2, z], [7.2, 6.2, 0.28], 0.05, '#2f6fc0', {}); } for (let k = 0; k < 46; k++) { const a = rnd() * TAU, s = k % 2 ? 1 : -1, e = [-13.8 + (rnd() - 0.5) * 6.6, 18.2 + (rnd() - 0.5) * 5.6, s * 7.6], b = k % 3 ? e : [-17.2, e[1], (rnd() - 0.5) * 15]; K.pipe([b, add(b, k % 3 ? [Math.cos(a) * 0.7, Math.sin(a) * 0.7, s * (0.5 + rnd())] : [-0.5 - rnd(), Math.sin(a) * 0.8, Math.cos(a) * 0.8])], [0.07, 0.03], 3, '#e6c878'); } }
        K.pair(() => K.ball([-17.5, 11, 6.6], [0.45, 0.7, 1.3], '#d01014', { k: TAIL, g: 1.2 }, 10, 6)); K.box([-17.1, 11.6, 0], [0.16, 3.1, 4.5], 0, black, {}); K.card([-17.25, 11.6, 0], 4.4, 3, P.pl_quad, [-1, 0, 0]);
      },
    },
  };
  // quad tyres: fat, with chevron lugs and a steel rim, the outside towards +z
  function fatWheel(R, h, lo) {
    const K = new Kit(), rr = R * 0.56, z = [0, 0, 1]; K.lathe([0, 0, 0], z, [[rr, -h], [R * 0.86, -h * 1.02], [R * 0.97, -h * 0.8], [R, 0], [R * 0.97, h * 0.8], [R * 0.86, h * 1.02], [rr, h]], lo ? 10 : 24, '#1a1a1b', RUBBER);
    K.lathe([0, 0, 0], z, [[rr, h], [rr * 0.94, h * 0.5], [rr * 0.5, h * 0.55], [0, h * 0.7]], lo ? 10 : 20, '#fff', { g: 0.7, m: 0.3, uv: p => P.steel.uv(0.5 + p[0] / rr * 0.48, 0.5 + p[1] / rr * 0.48) }); if (lo) return K;
    K.lathe([0, 0, 0], z, [[rr, -h], [0, -h * 0.6]], 12, '#0d0d0e', { tip: () => [0, 0, -1] });
    for (let k = 0; k < 15; k++) for (const s of [-1, 1]) { const a = (k + (s > 0 ? 0.5 : 0)) / 15 * TAU, q = new Kit(); q.box([R, 0, 0], [0.62, 0.62, h * 1.15], 0, '#19191a', RUBBER); const c = Math.cos(s * 0.5), d = Math.sin(s * 0.5); for (const A of [q.p, q.n]) for (let i = 0; i < A.length; i += 3) { const y = A[i + 1], zz = A[i + 2]; A[i + 1] = y * c - zz * d; A[i + 2] = y * d + zz * c + (A === q.p ? s * h * 0.48 : 0); } K.merge(turnZ(q, a)); }
    return K;
  }

  // ================================================================ build
  const TURN = 0.36;   // the fork turns this much of the angle the game gives the wheel (0.45 at most): bikes go round corners by leaning
  const rot = (p, ax, o, a) => { const v = sub(p, o), c = Math.cos(a), s = Math.sin(a); return add(o, add(add(mul(v, c), cross(ax, v), s), ax, dot(ax, v) * (1 - c))); };
  // the poses, as changes to the plain one; the order is the morph targets' order
  function poses(b) {
    const p = Object.assign({ limp: 0, wave: [0, 0], head: 0.03 }, b.pose), h = p.hip, f = p.foot, mv = (q, x, y, z) => add(q, [x, y, z]), ax = unit([...b.head[1], 0]), o = [...b.head[0], 0], st = b.steady || b.wide ? 0.35 : 1;
    const ln = s => Object.assign({}, p, { hip: mv(h, 0, -0.3 * st, s * 1.5 * st), roll: s * 0.24 * st, headRoll: -s * 0.3 * st, headYaw: s * 0.22, [s > 0 ? 'knee' : 'kneeL']: 0.12 + 1.15 * st, [s > 0 ? 'kneeL' : 'knee']: p.knee });
    const reach = q => { // in the air he's as far from the bars as his arms allow
      const sh = add(q.hip, [Math.sin(1.15) * TORSO * 0.86, Math.cos(1.15) * TORSO * 0.86, 0]), d = [p.hand[0] - 0.95 - sh[0], p.hand[1] + 0.4 - sh[1], p.hand[2] - 3], L = len(d), k = Math.max(0, L - 10); q.hip = add(q.hip, [d[0] / L * k, d[1] / L * k, 0]); return q; };
    const fly = reach(Object.assign({}, p, { fly: true, hip: mv(h, -5, 6.5, 0), a0: 1.2, a1: 1.1, head: -0.2, elbow: 1, toe: -1.1 })); fly.foot = mv(fly.hip, -14, 1.2, 4.2); fly.footL = mv(fly.hip, -13, 4.2, -3.4);
    const hR = rot(p.hand, ax, o, 0.16), hL = rot(flipZ(p.hand), ax, o, 0.16);
    return [p, Object.assign({}, p, b.tuck, { tuckK: 1 }), ln(1), ln(-1), fly, Object.assign({}, p, { hand: hR, handL: hL }), Object.assign({}, p, { wave: [1, 0] }), Object.assign({}, p, { wave: [0, 1] }), Object.assign({}, p, { limp: 1 }), Object.assign({}, p, { noArm: true })];
  }
  const M = { tuck: 0, right: 1, left: 2, fly: 3, steer: 4, waveA: 5, waveB: 6, limp: 7, noArm: 8 };
  const cache = {}, riders = {}, fars = {};
  const who = c => c && WHO[c.driver] ? c.driver : 'dezzie', opts = b => ({ helmet: b.helmet, jacket: b.jacket, dog: b.dog, peak: b.peak });
  const dress = (b, w) => { const o = opts(b); if (w !== 'dezzie') { delete o.jacket; } return o; };
  function riderGeo(n, w) {
    return riders[n + w] ||= (() => {
      const b = BIKES[n], ks = poses(b).map(s => { const K = new Kit(); person(K, s, WHO[w], dress(b, w)); return K; }), g = ks[0].geo();
      g.morphTargetsRelative = true; g.morphAttributes.position = []; g.morphAttributes.normal = [];
      for (const k of ks.slice(1)) { g.morphAttributes.position.push(new THREE.Float32BufferAttribute(k.p.map((v, i) => v - ks[0].p[i]), 3)); g.morphAttributes.normal.push(new THREE.Float32BufferAttribute(k.n.map((v, i) => v - ks[0].n[i]), 3)); }
      return g;
    })();
  }
  const wheelOf = (b, w, lo) => b.wide ? fatWheel(w.R, w.h, lo) : wheel(w.R, w.h, w.o, lo);
  const flipped = K => { const q = new Kit(); q.merge(K).mirror(0); const n = K.at, r = new Kit(); for (const [a, s] of [['p', 3], ['n', 3], ['t', 2], ['c', 3], ['m', 3]]) r[a] = q[a].slice(n * s); r.i = q.i.slice(K.i.length).map(i => i - n); return r; };
  function geo(n) {
    return cache[n] ||= (() => {
      const b = BIKES[n], K = new Kit(), F = new Kit(); b.make(K, F, false); const W = [];
      if (b.wide) { const f = wheelOf(b, b.f), r = wheelOf(b, b.r), ax = new Kit(); ax.merge(r, 0, 0, b.r.z).merge(flipped(r), 0, 0, -b.r.z); W.push(f.geo(), flipped(f).geo(), ax.geo()); }   // (a quad's back wheels are on one axle, so they're one mesh)
      else { W.push(wheelOf(b, b.f).geo(), wheelOf(b, b.r).geo()); for (const [, R, , h, o] of b.extra || []) W.push(wheel(R, h, o).geo()); }
      return { body: K.geo(), fork: F.geo(), wheels: W };
    })();
  }
  function farGeo(n, w) {   // the lot in one piece
    return fars[n + w] ||= (() => {
      const b = BIKES[n], K = new Kit(true); b.make(K, K, true); person(K, Object.assign({ limp: 0, wave: [0, 0], head: 0.03 }, b.pose), WHO[w], dress(b, w));
      for (const q of [b.f, b.r]) { const g = wheelOf(b, q, true); if (b.wide) K.merge(g, q.x, q.R, q.z).merge(flipped(g), q.x, q.R, -q.z); else K.merge(g, q.x, q.R, 0); } for (const [x, R, z, h, o] of b.extra || []) K.merge(wheel(R, h, o, true), x, R, z); return K.geo();
    })();
  }
  function armGroup(mat, W, b) {   // the arm he waves (the left: the right one has the throttle). The game shows it and wags rotation.x
    const K = new Kit(), I = { a: [0, 0, 0], b: [0.6, 10.2, -0.6], j: [-0.6, 5.2, -1.2], n: [0, 0, 1] };
    limb(K, I, [[-0.24, 0], [-0.16, 1.2], [0, 1.62], [0.3, 1.55], [0.6, 1.36], [1, 1.36], [1.4, 1.16], [1.8, 1.05]], 12, W.sleeve ? '#fff' : W.sleeveC, { g: 0.04, uv: W.sleeve ? (p, u, v) => P.tweed.uv(u, v) : undefined });
    K.lathe(I.b, [0.1, 1, 0], [[1.25, -1.6], [0.95, -0.5], [0.85, 0.2]], 10, W.glove, { g: 0.25 }); K.box(add(I.b, [0.1, 1.3, 0]), [2, 2.3, 0.95], 0.3, W.glove, { g: 0.25 });
    for (const [x, l] of [[-0.75, 1.5], [-0.25, 1.85], [0.28, 1.8], [0.78, 1.4]]) K.pipe([add(I.b, [x, 2.2, 0]), add(I.b, [x * 1.35, 2.3 + l, 0])], [0.3, 0.24], 5, W.glove, { cap: true, g: 0.25 }); K.pipe([add(I.b, [1, 0.8, 0]), add(I.b, [2, 2.1, 0])], [0.36, 0.28], 5, W.glove, { cap: true, g: 0.25 });
    const a = b.pose, m = new THREE.Mesh(K.geo(), mat), g = new THREE.Group(); m.rotation.x = -0.45; g.add(m); let x = 0, y = 0; for (let k = 0; k < 20; k++) { const t = lerp(a.a0, a.a1, (k + 0.5) / 20); if (k < 17) { x += Math.sin(t) * TORSO / 20; y += Math.cos(t) * TORSO / 20; } }
    g.position.set(a.hip[0] + x, a.hip[1] + y + LIFT, -(W.sh - 0.15) + (b.shift || 0)); g.visible = false; return g;
  }
  function build(n) {
    const b = BIKES[n];
    return (L, addWheelObj, c) => {
      const w = who(c), G = geo(n), mat = bikeMat(), mesh = g => { const m = new THREE.Mesh(g, mat); m.receiveShadow = true; return m; }, near = new THREE.Group(), body = mesh(G.body), far = mesh(farGeo(n, w)), fork = mesh(G.fork), rd = mesh(riderGeo(n, w));
      near.add(body, fork, rd); const lod = new THREE.LOD(); lod.position.set(0, LIFT, b.shift || 0); lod.addLevel(near, 0); lod.addLevel(far, H.far || FAR, 0.08); L.add(lod);
      rd.frustumCulled = false;   // (its bounds are the sitting pose's; it's never far from the bike, which is what's culled)
      const inf = rd.morphTargetInfluences, arm = armGroup(mat, WHO[w], b); L.add(arm);
      let turner, wind = null, spin = 0, wNow = 0, ph = Math.random() * 6, tl = 0;
      if (b.wide) { // the quad's wheels stay on the road: handed over like a car's, and hidden here when the far version takes over
        const ws = G.wheels.map(mesh); ws[0].position.set(b.f.x, b.f.R + LIFT, b.f.z); ws[1].position.set(b.f.x, b.f.R + LIFT, -b.f.z); ws[2].position.set(b.r.x, b.r.R + LIFT, 0);
        const up = lod.update; lod.update = function (cam) { up.call(this, cam); for (const q of ws) q.visible = near.visible; }; ws.forEach((q, i) => addWheelObj(q, i < 2)); turner = ws[0];
      } else {
        turner = new THREE.Object3D(); turner.position.set(b.f.x, b.f.R, 0); near.add(turner); addWheelObj(turner, true, true);
        const fw = mesh(G.wheels[0]); fw.position.copy(turner.position); fork.add(fw); fw.updateMatrix = function () { this.rotation.z = turner.rotation.z; THREE.Object3D.prototype.updateMatrix.call(this); };
        const rw = mesh(G.wheels[1]); rw.position.set(b.r.x, b.r.R, 0); near.add(rw); addWheelObj(rw, false, true);
        (b.extra || []).forEach(([x, R, z], i) => { const q = mesh(G.wheels[2 + i]); q.position.set(x, R, z); near.add(q); addWheelObj(q, false, true); });
      }
      // done as the matrices are worked out, so it's this frame's steering that shows and nobody has to call anything
      const ax = new V3(...b.head[1], 0).normalize(), piv = new V3(...b.head[0], 0), tmp = new V3();
      fork.updateMatrix = function () {
        const a = turner.rotation.y * (b.wide ? 0.6 : TURN); this.quaternion.setFromAxisAngle(ax, a); this.position.copy(piv).sub(tmp.copy(piv).applyQuaternion(this.quaternion)); THREE.Object3D.prototype.updateMatrix.call(this);
        const t = performance.now() / 1000, gone = t - tl, dt = Math.min(0.1, gone); if (dt < 0.002 || (dt < 0.05 && turner.rotation.z === spin)) return; tl = t;   // (split screen draws twice a frame: the second time nothing has turned)
        const sp = Math.abs(turner.rotation.z - spin) / gone * b.f.R; spin = turner.rotation.z; wNow += (clamp(wind ?? sp / 35, 0, 1) - wNow) * Math.min(1, dt * 3);
        ph += dt * (3 + wNow * 11); const am = 0.25 + wNow * 0.55;
        inf[M.steer] = a / 0.16; inf[M.limp] = 1 - sm(wNow * 1.4); inf[M.waveA] = Math.cos(ph) * am * sm(wNow * 2); inf[M.waveB] = Math.sin(ph) * am * sm(wNow * 2); inf[M.noArm] = arm.visible ? 1 : 0;
      };
      const rider = { mesh: rd, lean(a) { const k = clamp(a / 0.6, -1, 1); inf[M.right] = Math.max(0, k); inf[M.left] = Math.max(0, -k); }, tuck(t) { inf[M.tuck] = clamp(t, 0, 1) * (1 - inf[M.fly]); }, fly(f) { inf[M.fly] = clamp(f, 0, 1); inf[M.tuck] *= 1 - inf[M.fly]; }, wind(v) { wind = v; } };
      return { arm, tail: mat.userData.tail, rider };
    };
  }
  const out = {}; for (const n in BIKES) out[n] = build(n);
  out.sheet = cv; out.stats = () => Object.fromEntries(Object.keys(BIKES).map(n => { const g = geo(n), t = x => x.index.count / 3; return [n, { body: t(g.body), fork: t(g.fork), rider: t(riderGeo(n, 'dezzie')), wheels: g.wheels.reduce((a, w) => a + t(w), 0), far: t(farGeo(n, 'dezzie')) }]; }));
  return out;
}
