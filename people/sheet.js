// The one texture sheet for the people and animals, drawn in code (1024 x 1024). Cloth is drawn pale and tinted per
// person by vertex colour; faces, jersey, hides and shoes carry their own colours.
// TILE.<name> = [x, y, w, h] in pixels from the top left.
export const TILE = {};
const FACES = ['granny', 'lad', 'farmer', 'priest', 'woman', 'man', 'child', 'man2'];
FACES.forEach((f, i) => { TILE['face_' + f] = [i * 128, 0, 128, 128]; });          // (the shouting face is the tile 128 below)
['coat', 'jersey', 'wax', 'priest', 'puffer', 'knit', 'kidcoat', 'shell'].forEach((f, i) => { TILE['t_' + f] = [i % 4 * 256, 256 + (i >> 2) * 160, 256, 160]; });
['wool', 'jersey', 'wax', 'black', 'puffer', 'knit', 'kid', 'shell', 'jeans', 'suit', 'track', 'work', 'tights', 'school', 'skirt', 'wellie'].forEach((f, i) => { TILE['s_' + f] = [i * 64, 576, 64, 160]; });
Object.assign(TILE, {
  cowF: [0, 736, 256, 192], cowP: [256, 736, 256, 192], fleece: [512, 736, 192, 192],
  hair: [704, 736, 128, 96], curls: [832, 736, 128, 96], tweed: [704, 832, 128, 96], knithat: [832, 832, 128, 96],
  skin: [960, 736, 64, 64], plain: [960, 800, 64, 64], leather: [960, 864, 64, 64],
  cowface: [0, 928, 128, 96], cowfaceP: [128, 928, 128, 96], sheepface: [256, 928, 96, 96], shoe: [352, 928, 96, 96], trainer: [448, 928, 96, 96],
  bag: [544, 928, 128, 96], rucksack: [672, 928, 128, 96], phone: [800, 928, 32, 64], cup: [832, 928, 64, 64], hoof: [896, 928, 64, 64], horn: [960, 928, 64, 64],
});

export function drawSheet(hash, doc = document) {
  const c = doc.createElement('canvas'); c.width = c.height = 1024; const x = c.getContext('2d');
  x.fillStyle = '#b9b5ae'; x.fillRect(0, 0, 1024, 1024); x.lineCap = 'round'; x.lineJoin = 'round';
  let q = 0; const rnd = () => hash(++q, 7741);
  const tile = (name, fn) => { const [X, Y, w, h] = TILE[name]; x.save(); x.beginPath(); x.rect(X, Y, w, h); x.clip(); x.translate(X, Y); fn(w, h); x.restore(); };
  const fill = (col, w, h) => { x.fillStyle = col; x.fillRect(0, 0, w, h); };
  const line = (col, lw, ...pts) => { x.strokeStyle = col; x.lineWidth = lw; x.beginPath(); x.moveTo(pts[0], pts[1]); for (let k = 2; k < pts.length; k += 2) x.lineTo(pts[k], pts[k + 1]); x.stroke(); };
  const soft = (cx, cy, rx, ry, rgb, a) => { x.save(); x.translate(cx, cy); x.scale(rx, ry); const g = x.createRadialGradient(0, 0, 0, 0, 0, 1); g.addColorStop(0, `rgba(${rgb},${a})`); g.addColorStop(0.5, `rgba(${rgb},${a * 0.55})`); g.addColorStop(1, `rgba(${rgb},0)`); x.fillStyle = g; x.fillRect(-1, -1, 2, 2); x.restore(); };
  // grain: small light and dark specks (n of them, w x h big)
  const grain = (w, h, n, a, sw = 1, sh = 1) => { for (let k = 0; k < n; k++) { x.fillStyle = rnd() < 0.5 ? `rgba(0,0,0,${a * rnd()})` : `rgba(255,255,255,${a * rnd()})`; x.fillRect(rnd() * w, rnd() * h, sw, sh); } };
  const folds = (w, h, n, a, slant = 0.4) => { for (let k = 0; k < n; k++) { const X = rnd() * w, Y = rnd() * h, l = 14 + rnd() * 34, dx = (rnd() - 0.5) * 2 * slant * l; for (const [o, col] of [[0, `rgba(0,0,0,${a})`], [2.5, `rgba(255,255,255,${a * 0.7})`]]) { x.strokeStyle = col; x.lineWidth = 3; x.beginPath(); x.moveTo(X + o, Y); x.quadraticCurveTo(X + o + dx * 0.2, Y + l * 0.5, X + o + dx, Y + l); x.stroke(); } } };
  // soft shading round a body: the sides and the underneath a little darker
  const shade = (w, h, a) => { let g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, `rgba(255,255,255,${a * 0.35})`); g.addColorStop(0.45, 'rgba(0,0,0,0)'); g.addColorStop(1, `rgba(0,0,0,${a})`); x.fillStyle = g; x.fillRect(0, 0, w, h); for (const u of [0.25, 0.75]) soft(w * u, h * 0.55, w * 0.1, h * 0.6, '0,0,0', a * 0.9); };

  // ---- faces: 128 x 128, chin at the bottom, 0.16 m wide and 0.24 m tall
  const F = {
    granny: { skin: '#e2b39a', brow: '#b9b0a4', iris: '#5b7f98', lip: '#b85f62', old: 1, glasses: '#7a5a48', blush: 0.34 },
    lad:    { skin: '#e6b496', brow: '#5a3a22', iris: '#4c7090', lip: '#b9705f', old: 0, freckles: 26, blush: 0.26, fuzz: 0.1 },
    farmer: { skin: '#d99a7a', brow: '#7a6048', iris: '#59718a', lip: '#a35c4e', old: 0.8, blush: 0.6, fuzz: 0.42 },
    priest: { skin: '#e3b196', brow: '#8b857c', iris: '#5f6b62', lip: '#ad6a60', old: 0.7, glasses: '#33343a', blush: 0.36, fuzz: 0.1 },
    woman:  { skin: '#e8b89c', brow: '#6a4228', iris: '#4d7f6a', lip: '#bd4f55', old: 0, lash: 1, blush: 0.32 },
    man:    { skin: '#dfa88a', brow: '#4a3222', iris: '#5a4a36', lip: '#ab665a', old: 0.25, blush: 0.26, fuzz: 0.36 },
    child:  { skin: '#edbfa4', brow: '#a87f4e', iris: '#4a83ad', lip: '#c8706a', old: 0, freckles: 34, blush: 0.5, kid: 1 },
    man2:   { skin: '#dca688', brow: '#54301a', iris: '#4c6f8a', lip: '#a5604f', old: 0.3, blush: 0.26, beard: '#5a3620' },
  };
  FACES.forEach((name, i) => { for (const shout of [0, 1]) {
    const f = F[name]; x.save(); x.beginPath(); x.rect(i * 128, shout * 128, 128, 128); x.clip(); x.translate(i * 128, shout * 128);
    fill(f.skin, 128, 128);
    soft(64, 34, 46, 26, '255,235,215', 0.35);                                     // forehead catches the light
    for (const s of [-1, 1]) {
      soft(64 + s * 58, 66, 22, 74, '90,40,25', 0.42);                             // temples and jaw turn away
      soft(64 + s * 30, 86, 20, 15, '205,70,60', f.blush);                         // cheeks
      soft(64 + s * 25, 60, 19, 12, '95,45,35', 0.42);                             // eye sockets
      soft(64 + s * 11, 84, 7, 15, '110,50,35', 0.3);                              // beside the nose
    }
    soft(64, 122, 60, 18, '90,40,25', 0.5); soft(64, 113, 15, 5, '110,50,35', 0.35); // under the chin, under the lip
    soft(64, 74, 6, 18, '255,235,215', 0.45);
    if (f.freckles) for (let k = 0; k < f.freckles; k++) { x.fillStyle = 'rgba(150,80,45,.34)'; x.fillRect(64 + (rnd() - 0.5) * 78, 70 + rnd() * 24, 1.6, 1.6); }
    if (f.fuzz) { for (let k = 0; k < 900; k++) { const X = rnd() * 128, Y = 82 + rnd() * 46, d = Math.abs(X - 64); if (Y < 96 && d < 24) continue; x.fillStyle = `rgba(60,45,38,${f.fuzz * (0.3 + rnd() * 0.7)})`; x.fillRect(X, Y, 1.5, 1.5); } }
    if (f.beard) {
      x.fillStyle = f.beard; x.beginPath(); x.moveTo(0, 62); x.lineTo(12, 70); x.quadraticCurveTo(20, 92, 38, 93); x.quadraticCurveTo(64, 86, 90, 93); x.quadraticCurveTo(108, 92, 116, 70); x.lineTo(128, 62); x.lineTo(128, 128); x.lineTo(0, 128); x.fill();
      for (let k = 0; k < 500; k++) { const X = rnd() * 128, Y = 88 + rnd() * 40; line(rnd() < 0.5 ? 'rgba(20,10,5,.4)' : 'rgba(190,130,80,.35)', 1.2, X, Y, X + (rnd() - 0.5) * 3, Y + 5); }
    }
    const ey = 61, ew = f.kid ? 11.5 : 10.5, eh = (f.kid ? 6.4 : f.old > 0.6 ? 4.2 : 5.2) * (shout ? 1.25 : 1);
    for (const s of [-1, 1]) {
      const X = 64 + s * 25;
      x.fillStyle = '#f1ece6'; x.beginPath(); x.ellipse(X, ey, ew, eh, 0, 0, 7); x.fill();
      x.save(); x.clip();
      x.fillStyle = f.iris; x.beginPath(); x.arc(X, ey, 5.8, 0, 7); x.fill(); x.fillStyle = '#0d0b0b'; x.beginPath(); x.arc(X, ey, 3, 0, 7); x.fill();
      x.fillStyle = 'rgba(40,20,15,.35)'; x.fillRect(X - 14, ey - 8, 28, 5.5); x.restore();
      x.fillStyle = '#fff'; x.fillRect(X + 1, ey - 3.4, 2.2, 2.2);
      x.strokeStyle = f.lash ? '#20120e' : 'rgba(50,25,18,.85)'; x.lineWidth = f.lash ? 3 : 2.2; x.beginPath(); x.ellipse(X, ey, ew, eh, 0, Math.PI * 1.03, Math.PI * 1.97); x.stroke();
      if (f.lash) line('#20120e', 2.4, X + s * 9, ey - 2, X + s * 14, ey - 6);
      x.strokeStyle = 'rgba(120,60,45,.55)'; x.lineWidth = 1.4; x.beginPath(); x.ellipse(X, ey + 0.5, ew, eh, 0, 0.15, Math.PI - 0.15); x.stroke();
      if (f.old > 0.5) { x.strokeStyle = 'rgba(110,55,40,.45)'; x.beginPath(); x.ellipse(X, ey + 4, 12, 7, 0, 0.3, Math.PI - 0.3); x.stroke(); for (const k of [-1, 0, 1]) line('rgba(110,55,40,.4)', 1.2, X + s * 14, ey + k * 2, X + s * 21, ey + k * 5); }
      const by = shout ? -4 : 0;                                                       // (cross: the inner ends drop)
      line(f.brow, f.lash ? 3.2 : 4.6, X - s * 12, 50 + (shout ? 3 : 0), X + s * 2, 46 + by, X + s * 13, 50 + by);
      if (f.old) { x.strokeStyle = `rgba(110,55,40,${0.5 * f.old})`; x.lineWidth = 1.8; x.beginPath(); x.moveTo(64 + s * 14, 86); x.quadraticCurveTo(64 + s * 27, 93, 64 + s * 27, 107); x.stroke(); }
    }
    if (f.old > 0.4) for (const Y of [26, 33, 40]) { x.strokeStyle = `rgba(110,55,40,${0.32 * f.old})`; x.lineWidth = 1.4; x.beginPath(); x.moveTo(36, Y + 1); x.quadraticCurveTo(64, Y - 3, 92, Y + 1); x.stroke(); }
    for (const s of [-1, 1]) { x.fillStyle = 'rgba(70,25,18,.75)'; x.beginPath(); x.ellipse(64 + s * 5.5, 91, 3, 1.8, s * 0.4, 0, 7); x.fill(); }
    if (shout) {
      x.fillStyle = f.lip; x.beginPath(); x.ellipse(64, 107, 16.5, 12, 0, 0, 7); x.fill();
      x.fillStyle = '#3a0f10'; x.beginPath(); x.ellipse(64, 107, 13, 9, 0, 0, 7); x.fill();
      x.fillStyle = '#c4575a'; x.beginPath(); x.ellipse(64, 113, 8.5, 4, 0, 0, 7); x.fill();
      x.fillStyle = '#efe9de'; x.beginPath(); x.roundRect(54, 98.6, 20, 4.6, 1.5); x.fill();
    } else {
      x.fillStyle = f.lip; x.beginPath(); x.moveTo(46, 104); x.quadraticCurveTo(57, 98.5, 64, 101); x.quadraticCurveTo(71, 98.5, 82, 104); x.quadraticCurveTo(64, 113, 46, 104); x.fill();
      x.strokeStyle = 'rgba(70,20,18,.8)'; x.lineWidth = 1.8; x.beginPath(); x.moveTo(45, 103.5); x.quadraticCurveTo(64, 106.5, 83, 103.5); x.stroke();
      soft(64, 108, 9, 3, '255,230,220', 0.35);
    }
    if (f.glasses) { x.strokeStyle = f.glasses; x.lineWidth = 3; for (const s of [-1, 1]) { x.fillStyle = 'rgba(215,232,245,.16)'; x.beginPath(); x.roundRect(64 + s * 25 - 17, 51, 34, 23, 9); x.fill(); x.stroke(); line(f.glasses, 3, 64 + s * 42, 58, 64 + s * 64, 56); } line(f.glasses, 3, 56, 59, 72, 59); }
    x.restore();
  } });

  // ---- bodies: 256 x 160, the front at the middle, shoulders at the top
  const button = (X, Y, r = 3, col = '#3a322c') => { x.fillStyle = 'rgba(0,0,0,.3)'; x.beginPath(); x.arc(X + 1, Y + 1.4, r, 0, 7); x.fill(); x.fillStyle = col; x.beginPath(); x.arc(X, Y, r, 0, 7); x.fill(); x.fillStyle = 'rgba(255,255,255,.4)'; x.fillRect(X - 1, Y - 2, 1.5, 1.5); };
  const pocket = (X, Y, w, h, a = 0.4) => { x.fillStyle = 'rgba(0,0,0,.08)'; x.fillRect(X, Y, w, h); x.strokeStyle = `rgba(0,0,0,${a})`; x.lineWidth = 1.6; x.strokeRect(X, Y, w, h); line('rgba(255,255,255,.3)', 1.2, X, Y + h * 0.35 + 2, X + w, Y + h * 0.35 + 2); line(`rgba(0,0,0,${a})`, 1.6, X, Y + h * 0.35, X + w, Y + h * 0.35); };
  const zip = (h, top = 0) => { line('rgba(0,0,0,.45)', 4, 128, top, 128, h); line('rgba(225,225,225,.8)', 1.4, 128, top, 128, h); x.fillStyle = '#ddd'; x.fillRect(126.4, top + 6, 3.2, 7); };
  tile('t_coat', (w, h) => { fill('#d8d4cf', w, h); grain(w, h, 2600, 0.12, 2, 1); shade(w, h, 0.26); folds(w, h, 14, 0.09, 0.15);
    line('rgba(0,0,0,.42)', 2, 138, 34, 138, h); x.fillStyle = 'rgba(0,0,0,.12)'; x.beginPath(); x.moveTo(104, 0); x.lineTo(138, 40); x.lineTo(152, 0); x.fill();
    line('rgba(0,0,0,.5)', 2, 100, 0, 108, 24, 118, 22, 138, 40, 150, 22, 158, 24, 162, 0); for (const Y of [50, 74, 98, 122]) button(130, Y, 3.6);
    pocket(72, 92, 34, 26); pocket(154, 92, 34, 26); });
  tile('t_jersey', (w, h) => { fill('#1f8f43', w, h); x.fillStyle = '#f2c417'; x.fillRect(0, 52, w, 30); x.fillStyle = '#17773a'; x.fillRect(0, 48, w, 4); x.fillRect(0, 82, w, 4);
    x.fillStyle = '#f2c417'; x.beginPath(); x.moveTo(108, 0); x.lineTo(128, 20); x.lineTo(148, 0); x.lineTo(141, 0); x.lineTo(128, 13); x.lineTo(115, 0); x.fill();
    x.fillStyle = '#17773a'; x.font = 'bold 21px Arial'; x.textAlign = 'center'; x.fillText('DASH', 128, 74); x.font = 'bold 54px Arial'; for (const X of [2, 254]) { x.fillStyle = '#fff'; x.fillText('84', X, 128); }
    x.fillStyle = '#f2c417'; x.beginPath(); x.arc(156, 34, 7, 0, 7); x.fill(); shade(w, h, 0.26); folds(w, h, 16, 0.12, 0.6); });
  tile('t_wax', (w, h) => { fill('#d2cfc6', w, h); grain(w, h, 1500, 0.14, 3, 2); shade(w, h, 0.3); folds(w, h, 22, 0.13, 0.7);
    zip(h, 8); pocket(66, 98, 44, 40, 0.5); pocket(146, 98, 44, 40, 0.5); pocket(78, 46, 28, 5, 0.5); pocket(150, 46, 28, 5, 0.5);
    x.fillStyle = 'rgba(70,45,25,.9)'; x.beginPath(); x.moveTo(98, 0); x.lineTo(110, 26); x.lineTo(127, 12); x.lineTo(127, 0); x.moveTo(158, 0); x.lineTo(146, 26); x.lineTo(129, 12); x.lineTo(129, 0); x.fill(); });
  tile('t_priest', (w, h) => { fill('#232326', w, h); x.fillStyle = '#121214'; x.beginPath(); x.moveTo(104, 0); x.lineTo(128, 78); x.lineTo(152, 0); x.fill();
    line('rgba(120,120,128,.65)', 2, 102, 0, 96, 22, 110, 26, 128, 80, 128, h); line('rgba(120,120,128,.65)', 2, 154, 0, 160, 22, 146, 26, 128, 80);
    x.fillStyle = '#f4f2ec'; x.fillRect(119, 0, 18, 11); for (const Y of [92, 114]) button(133, Y, 2.8, '#0b0b0c'); line('rgba(110,110,118,.5)', 2, 78, 112, 104, 110); line('rgba(110,110,118,.5)', 2, 152, 110, 178, 112);
    x.fillStyle = '#d8b23a'; x.fillRect(148, 40, 3, 9); x.fillRect(146, 42, 7, 2.5); grain(w, h, 700, 0.1); for (const u of [40, 216, 82, 176]) soft(u, 70, 16, 70, '150,150,165', 0.12); });
  tile('t_puffer', (w, h) => { fill('#cfcfd2', w, h); for (let Y = 0; Y < h; Y += 23) { const g = x.createLinearGradient(0, Y, 0, Y + 23); g.addColorStop(0, 'rgba(0,0,0,.42)'); g.addColorStop(0.16, 'rgba(255,255,255,.2)'); g.addColorStop(0.4, 'rgba(255,255,255,.42)'); g.addColorStop(0.75, 'rgba(0,0,0,.06)'); g.addColorStop(1, 'rgba(0,0,0,.4)'); x.fillStyle = g; x.fillRect(0, Y, w, 23); }
    for (let k = 0; k < 90; k++) { const X = rnd() * w, Y = Math.floor(rnd() * 7) * 23; line('rgba(0,0,0,.2)', 1.4, X, Y, X + (rnd() - 0.5) * 6, Y + 6 + rnd() * 5); } shade(w, h, 0.16); zip(h); line('rgba(0,0,0,.45)', 2, 84, 106, 92, 132); line('rgba(0,0,0,.45)', 2, 172, 106, 164, 132); });
  tile('t_knit', (w, h) => { fill('#d6d2ca', w, h); for (let X = 0; X < w; X += 4) for (let Y = 0; Y < h; Y += 4) { line('rgba(0,0,0,.14)', 1, X, Y, X + 2, Y + 3); line('rgba(255,255,255,.16)', 1, X + 2, Y + 3, X + 4, Y); }
    x.fillStyle = 'rgba(0,0,0,.2)'; x.fillRect(0, h - 14, w, 14); for (let X = 0; X < w; X += 5) line('rgba(255,255,255,.18)', 1.5, X, h - 13, X, h);
    x.fillStyle = '#e9e7e2'; x.beginPath(); x.moveTo(108, 0); x.lineTo(116, 17); x.lineTo(128, 7); x.lineTo(140, 17); x.lineTo(148, 0); x.fill(); line('rgba(0,0,0,.4)', 1.6, 108, 0, 116, 17, 128, 7, 140, 17, 148, 0); shade(w, h, 0.24); folds(w, h, 12, 0.09, 0.6); });
  tile('t_kidcoat', (w, h) => { fill('#d9d9d9', w, h); shade(w, h, 0.2); x.fillStyle = 'rgba(20,25,50,.75)'; x.fillRect(0, 0, w, 40); for (let Y = 60; Y < h; Y += 32) line('rgba(0,0,0,.28)', 2, 0, Y, w, Y); x.fillStyle = '#e9edf0'; x.fillRect(0, 82, w, 9); x.strokeStyle = 'rgba(0,0,0,.3)'; x.strokeRect(-2, 82, w + 4, 9); zip(h); folds(w, h, 14, 0.1); pocket(82, 112, 28, 6); pocket(146, 112, 28, 6); });
  tile('t_shell', (w, h) => { fill('#d3d5d7', w, h); shade(w, h, 0.26); x.fillStyle = 'rgba(10,12,16,.55)'; x.beginPath(); x.moveTo(0, 0); x.lineTo(w, 0); x.lineTo(w, 34); x.lineTo(168, 44); x.lineTo(128, 34); x.lineTo(88, 44); x.lineTo(0, 34); x.fill(); zip(h); line('rgba(0,0,0,.45)', 2.4, 84, 92, 96, 128); line('rgba(0,0,0,.45)', 2.4, 172, 92, 160, 128); x.fillStyle = '#f0f0f0'; x.fillRect(150, 56, 13, 4); folds(w, h, 20, 0.11, 0.7); });

  // ---- sleeves and legs: 64 x 160, the front at the middle
  const tube = (name, col, fn) => tile(name, (w, h) => { fill(col, w, h); if (fn) fn(w, h); for (const u of [0, 64]) soft(u, h / 2, 20, h * 0.7, '0,0,0', 0.24); });
  const crease = (w, ys, a) => { for (const Y of ys) for (let k = 0; k < 5; k++) { const X = rnd() * w, o = (rnd() - 0.5) * 16; line(`rgba(0,0,0,${a * 0.6})`, 4.5, X - 12, Y + o, X + 12, Y + o + (rnd() - 0.5) * 8); line(`rgba(255,255,255,${a * 0.4})`, 3, X - 12, Y + o + 3, X + 12, Y + o + 3); } };
  tube('s_wool', '#d8d4cf', (w, h) => { grain(w, h, 700, 0.12, 2, 1); crease(w, [74, 86], 0.16); });
  tube('s_jersey', '#1f8f43', (w, h) => { x.fillStyle = '#f2c417'; x.fillRect(0, 122, w, 12); x.fillRect(20, 0, 5, 118); x.fillRect(39, 0, 5, 118); crease(w, [74, 88], 0.15); });
  tube('s_wax', '#d2cfc6', (w, h) => { grain(w, h, 500, 0.14, 3, 2); crease(w, [50, 72, 84, 98], 0.2); });
  tube('s_black', '#232326', (w, h) => crease(w, [72, 86], 0.3));
  tube('s_puffer', '#cfcfd2', (w, h) => { for (let Y = 0; Y < h; Y += 20) { const g = x.createLinearGradient(0, Y, 0, Y + 20); g.addColorStop(0, 'rgba(0,0,0,.42)'); g.addColorStop(0.2, 'rgba(255,255,255,.22)'); g.addColorStop(0.45, 'rgba(255,255,255,.4)'); g.addColorStop(1, 'rgba(0,0,0,.4)'); x.fillStyle = g; x.fillRect(0, Y, w, 20); } });
  tube('s_knit', '#d6d2ca', (w, h) => { for (let X = 0; X < w; X += 4) for (let Y = 0; Y < h; Y += 4) line('rgba(0,0,0,.14)', 1, X, Y, X + 2, Y + 3); x.fillStyle = 'rgba(0,0,0,.2)'; x.fillRect(0, h - 14, w, 14); crease(w, [76], 0.13); });
  tube('s_kid', '#d9d9d9', (w, h) => { x.fillStyle = '#e9edf0'; x.fillRect(0, 84, w, 9); crease(w, [70, 110], 0.15); });
  tube('s_shell', '#d3d5d7', (w, h) => { x.fillStyle = 'rgba(10,12,16,.55)'; x.fillRect(0, 0, w, 26); crease(w, [60, 74, 90], 0.17); });
  tube('s_jeans', '#c9ced6', (w, h) => { for (let k = 0; k < 900; k++) { x.fillStyle = `rgba(${rnd() < 0.5 ? '255,255,255' : '10,20,50'},.13)`; x.fillRect(rnd() * w, rnd() * h, 1, 4); } soft(32, 40, 15, 40, '255,255,255', 0.35); soft(32, 84, 13, 16, '255,255,255', 0.4); crease(w, [78, 92, 146], 0.2); line('rgba(180,130,60,.55)', 1.2, 2, 0, 2, h); line('rgba(180,130,60,.55)', 1.2, 62, 0, 62, h); x.fillStyle = 'rgba(0,0,0,.2)'; x.fillRect(0, h - 5, w, 5); });
  tube('s_suit', '#cfcfd2', (w, h) => { line('rgba(255,255,255,.6)', 1.6, 32, 4, 32, h); line('rgba(0,0,0,.3)', 1.6, 34, 4, 34, h); crease(w, [146], 0.16); });
  tube('s_track', '#c6c8cc', (w, h) => { x.fillStyle = '#f6f6f6'; for (const X of [12, 18, 48, 54]) x.fillRect(X - 1.5, 0, 3, h); crease(w, [76, 90, 146], 0.18); });
  tube('s_work', '#cdc9c0', (w, h) => { grain(w, h, 400, 0.18, 3, 2); crease(w, [70, 84, 100], 0.2); soft(32, 90, 24, 18, '90,60,35', 0.5); for (let k = 0; k < 40; k++) { x.fillStyle = 'rgba(80,55,32,.5)'; x.beginPath(); x.arc(rnd() * w, 105 + rnd() * 55, 0.8 + rnd() * 2.4, 0, 7); x.fill(); } });
  tube('s_tights', '#d8d8d8', (w, h) => { soft(32, 60, 14, 60, '255,255,255', 0.4); });
  tube('s_school', '#d2d2d4', (w, h) => crease(w, [76, 90, 146], 0.2));
  tube('s_skirt', '#d4d0cc', (w, h) => { for (let X = 0; X < w; X += 8) { line('rgba(0,0,0,.24)', 2, X, 0, X, h); line('rgba(255,255,255,.2)', 1.6, X + 3, 0, X + 3, h); } });
  tube('s_wellie', '#cfcfcf', (w, h) => { x.fillStyle = 'rgba(0,0,0,.35)'; x.fillRect(0, 0, w, 8); soft(24, 60, 6, 60, '255,255,255', 0.6); crease(w, [116, 126], 0.25); for (let k = 0; k < 60; k++) { x.fillStyle = 'rgba(95,70,42,.75)'; x.beginPath(); x.arc(rnd() * w, 95 + rnd() * 65, 1 + rnd() * 3.5, 0, 7); x.fill(); } });

  // ---- animals
  const blob = (cx, cy, r, col, w, h, k = 11) => { for (const ox of [0]) for (const oy of [-h, 0, h]) { x.fillStyle = col; x.beginPath(); const s0 = Math.floor(cx * 7 + cy); for (let i = 0; i <= k * 2; i++) { const a = i / k * Math.PI, rr = r * (0.72 + 0.5 * hash(s0, i % (k * 2))); x[i ? 'lineTo' : 'moveTo'](cx + ox + Math.cos(a) * rr * 1.25, cy + oy + Math.sin(a) * rr); } x.closePath(); x.lineWidth = 7; x.strokeStyle = col; x.stroke(); x.fill(); } };
  const coatHair = (w, h, n, a) => { for (let k = 0; k < n; k++) { const X = rnd() * w, Y = rnd() * h; line(rnd() < 0.5 ? `rgba(0,0,0,${a})` : `rgba(255,255,255,${a})`, 1, X, Y, X - 5, Y + 1.5); } };
  // (cow bodies: x runs head to tail, y round the body from the belly line, over one side, the back and down the other)
  tile('cowF', (w, h) => { fill('#e9e5dc', w, h); const k = '#1d1a19'; blob(30, 60, 34, k, w, h); blob(38, 140, 30, k, w, h); blob(118, 88, 32, k, w, h); blob(150, 34, 17, k, w, h); blob(210, 118, 36, k, w, h); blob(200, 60, 18, k, w, h); blob(110, 158, 16, k, w, h); coatHair(w, h, 1400, 0.1);
    for (const Y of [0, h]) soft(w / 2, Y, w * 0.6, 26, '90,70,45', 0.5); });
  tile('cowP', (w, h) => { fill('#d8d4cd', w, h); coatHair(w, h, 1800, 0.14); for (const Y of [0, h]) soft(w / 2, Y, w * 0.6, 34, '60,45,30', 0.45); soft(120, 96, 110, 26, '255,255,255', 0.3); });
  tile('fleece', (w, h) => { fill('#cfc7b4', w, h); for (let k = 0; k < 1500; k++) { const X = rnd() * w, Y = rnd() * h, r = 2.5 + rnd() * 4; x.strokeStyle = rnd() < 0.5 ? 'rgba(110,98,78,.34)' : 'rgba(255,252,240,.55)'; x.lineWidth = 1.6; const a = rnd() * 6; for (const ox of [-w, 0, w]) if (X + ox > -9 && X + ox < w + 9) { x.beginPath(); x.arc(X + ox, Y, r, a, a + 3.4); x.stroke(); } } });
  tile('hair', (w, h) => { fill('#c8c4be', w, h); for (let k = 0; k < 420; k++) { const X = rnd() * w; line(rnd() < 0.55 ? 'rgba(0,0,0,.22)' : 'rgba(255,255,255,.26)', 1.4, X, -4, X + (rnd() - 0.5) * 10, h + 4); } const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0.1, 'rgba(255,255,255,0)'); g.addColorStop(0.32, 'rgba(255,255,255,.3)'); g.addColorStop(0.55, 'rgba(255,255,255,0)'); g.addColorStop(1, 'rgba(0,0,0,.35)'); x.fillStyle = g; x.fillRect(0, 0, w, h); });
  tile('curls', (w, h) => { fill('#bdb9b4', w, h); for (let k = 0; k < 330; k++) { const X = rnd() * w, Y = rnd() * h, r = 3 + rnd() * 4.5; x.lineWidth = 2; x.strokeStyle = 'rgba(40,35,35,.34)'; x.beginPath(); x.arc(X, Y, r, 0, 5); x.stroke(); x.strokeStyle = 'rgba(255,255,255,.5)'; x.beginPath(); x.arc(X - 0.8, Y - 0.8, r - 1.6, 3, 5.4); x.stroke(); } });
  tile('tweed', (w, h) => { fill('#cbbfa9', w, h); for (let X = -h; X < w; X += 6) { line('rgba(60,45,30,.35)', 1.6, X, 0, X + 24, 24); } for (let Y = 0; Y < h; Y += 8) for (let X = 0; X < w; X += 8) { line('rgba(50,40,28,.45)', 1.6, X, Y, X + 4, Y + 4, X + 8, Y); } grain(w, h, 900, 0.3, 2, 1); });
  tile('knithat', (w, h) => { fill('#d2d2d2', w, h); for (let X = 0; X < w; X += 6) { line('rgba(0,0,0,.3)', 2, X, 0, X, h); line('rgba(255,255,255,.25)', 1.5, X + 3, 0, X + 3, h); } x.fillStyle = '#f4f2ee'; x.fillRect(0, 40, w, 10); x.fillStyle = 'rgba(0,0,0,.22)'; x.fillRect(0, h - 26, w, 3); });
  tile('skin', (w, h) => { fill('#e2b096', w, h); });
  tile('plain', (w, h) => fill('#ffffff', w, h));
  tile('leather', (w, h) => { fill('#cfc8c0', w, h); grain(w, h, 400, 0.2, 2, 2); });
  // heads seen from above the nose: y down the face (poll at the top, muzzle at the bottom), x round the head
  const animalFace = (w, h, base, blaze, muzzle, eye) => { fill(base, w, h); coatHair(w, h, 300, 0.12); if (blaze) { x.fillStyle = blaze; x.beginPath(); x.moveTo(w * 0.44, 0); x.quadraticCurveTo(w * 0.36, h * 0.3, w * 0.45, h * 0.55); x.lineTo(w * 0.38, h); x.lineTo(w * 0.62, h); x.lineTo(w * 0.55, h * 0.55); x.quadraticCurveTo(w * 0.62, h * 0.3, w * 0.56, 0); x.fill(); }
    x.fillStyle = muzzle; x.fillRect(0, h * 0.78, w, h * 0.22); for (const s of [-1, 1]) { x.fillStyle = '#1c0f0d'; x.beginPath(); x.ellipse(w * (0.5 + s * 0.09), h * 0.88, w * 0.028, h * 0.035, s * 0.6, 0, 7); x.fill(); const X = w * (0.5 + s * 0.215), Y = h * 0.34; x.fillStyle = eye ? 'rgba(0,0,0,.4)' : 'rgba(90,70,60,.6)'; x.beginPath(); x.ellipse(X, Y, w * 0.05, h * 0.075, 0, 0, 7); x.fill(); x.fillStyle = eye || '#120d0b'; x.beginPath(); x.ellipse(X, Y, w * 0.033, h * 0.05, 0, 0, 7); x.fill(); x.fillStyle = eye ? '#120d0b' : '#fff'; if (eye) x.fillRect(X - 4, Y - 1.2, 8, 2.4); else x.fillRect(X, Y - 3, 2, 2); }
    line('rgba(40,15,15,.7)', 1.6, w * 0.36, h * 0.965, w * 0.64, h * 0.965); };
  tile('cowface', (w, h) => animalFace(w, h, '#211d1c', '#ece8df', '#c99a90', null));
  tile('cowfaceP', (w, h) => animalFace(w, h, '#d8d4cd', null, '#cfa79a', null));
  tile('sheepface', (w, h) => { animalFace(w, h, '#1e1b1a', null, '#5b5550', '#c39a3a'); x.fillStyle = '#d9d4c8'; for (const [a, b, r] of [[0.5, 0.62, 7], [0.42, 0.7, 6], [0.58, 0.72, 6], [0.3, 0.55, 5], [0.7, 0.52, 5]]) { x.beginPath(); x.ellipse(w * a, h * b, r, r * 1.3, a * 9, 0, 7); x.fill(); } });
  // ---- bits and pieces
  // (shoes: heel at the top, toe at the bottom, the sole down both edges)
  tile('shoe', (w, h) => { fill('#cfcac4', w, h); soft(48, 78, 26, 16, '255,255,255', 0.6); x.fillStyle = '#17130f'; x.fillRect(0, 0, 25, h); x.fillRect(w - 25, 0, 25, h); line('rgba(0,0,0,.45)', 2, 25, 66, 48, 60, 71, 66); for (let Y = 34; Y < 58; Y += 7) line('rgba(0,0,0,.5)', 2, 41, Y, 55, Y); });
  tile('trainer', (w, h) => { fill('#e9e8e4', w, h); x.fillStyle = 'rgba(45,50,64,.9)'; for (const s of [-1, 1]) for (const Y of [26, 38, 50]) { x.beginPath(); x.moveTo(48 + s * 22, Y); x.lineTo(48 + s * 12, Y + 6); x.lineTo(48 + s * 12, Y + 11); x.lineTo(48 + s * 22, Y + 5); x.fill(); } for (let Y = 34; Y < 62; Y += 6) line('#8f959d', 2, 41, Y, 55, Y); x.fillStyle = '#b9b9b6'; x.fillRect(0, 0, 22, h); x.fillRect(w - 22, 0, 22, h); x.fillStyle = '#55565a'; x.fillRect(0, 0, 10, h); x.fillRect(w - 10, 0, 10, h); soft(48, 80, 20, 12, '120,120,125', 0.4); });
  tile('bag', (w, h) => { fill('#cfc8c0', w, h); grain(w, h, 500, 0.16, 2, 2); line('rgba(0,0,0,.45)', 2, 0, 34, w, 34); for (let X = 0; X < w; X += 32) { x.fillStyle = '#d9b65a'; x.fillRect(X + 13, 28, 7, 10); } line('rgba(255,255,255,.35)', 1.4, 0, 38, w, 38); });
  tile('rucksack', (w, h) => { fill('#d2d2d6', w, h); x.fillStyle = 'rgba(0,0,0,.2)'; x.beginPath(); x.roundRect(36, 44, 56, 42, 8); x.fill(); line('#f4f4f4', 1.6, 40, 54, 88, 54); x.strokeStyle = 'rgba(0,0,0,.45)'; x.lineWidth = 2; x.beginPath(); x.arc(64, 44, 44, Math.PI, 0); x.stroke(); x.fillStyle = '#ffe14a'; x.beginPath(); x.arc(64, 26, 7, 0, 7); x.fill(); });
  tile('phone', (w, h) => { fill('#15171b', w, h); x.fillStyle = '#9fd0f5'; x.fillRect(3, 6, w - 6, h - 14); });
  tile('cup', (w, h) => { fill('#f3efe8', w, h); x.fillStyle = '#3c2a20'; x.fillRect(0, 0, w, 14); x.fillStyle = '#8a5a34'; x.fillRect(0, 26, w, 24); });
  tile('hoof', (w, h) => { fill('#39322c', w, h); });
  tile('horn', (w, h) => { fill('#c9b48c', w, h); for (let Y = 0; Y < h; Y += 7) line('rgba(70,50,30,.5)', 2.4, 0, Y, w, Y + 2); });
  return c;
}
