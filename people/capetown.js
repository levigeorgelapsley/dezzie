// Sea Point, 1975: the wardrobe, the gulls and the penguins. Handed to makeCreatures() as its "crew": people.js still does
// the walking, shouting and flying about, this only says what everybody has on, repaints the parts of the sheet that
// Donegal's coats and wellies had, and models the birds that stand in for the sheep and the cows.
import { TILE } from './sheet.js';
import { Body, lin, B } from './bodies.js';

const HY = 1.518, hb = [B.HEAD, B.HEAD, 0], ch = [B.CHEST, B.CHEST, 0];

// ---------------------------------------------------------------- the sheet
// t_puffer / s_puffer: a loud patterned shirt     t_shell / s_shell: plain poplin with a big collar     t_wax / s_wax: a safari suit
// t_jersey / s_jersey: a ringer T-shirt     t_coat / s_wool: a flowered cotton frock     t_kidcoat / s_kid: a daisy T-shirt
// s_track: corduroy     s_work: big checks     tweed: straw     cowF: a penguin, all round     fleece: feathers     cup: a cooldrink
function paint(c, hash) {
  const x = c.getContext('2d'); let q = 0; const rnd = () => hash(++q, 1975);
  const tile = (name, fn) => { const [X, Y, w, h] = TILE[name]; x.save(); x.beginPath(); x.rect(X, Y, w, h); x.clip(); x.translate(X, Y); fn(w, h); x.restore(); };
  const fill = (col, w, h) => { x.fillStyle = col; x.fillRect(0, 0, w, h); }, disc = (X, Y, r, col) => { x.fillStyle = col; x.beginPath(); x.arc(X, Y, r, 0, 7); x.fill(); };
  const line = (col, lw, ...p) => { x.strokeStyle = col; x.lineWidth = lw; x.beginPath(); x.moveTo(p[0], p[1]); for (let k = 2; k < p.length; k += 2) x.lineTo(p[k], p[k + 1]); x.stroke(); };
  const poly = (col, ...p) => { x.fillStyle = col; x.beginPath(); x.moveTo(p[0], p[1]); for (let k = 2; k < p.length; k += 2) x.lineTo(p[k], p[k + 1]); x.fill(); };
  const soft = (X, Y, rx, ry, rgb, a) => { x.save(); x.translate(X, Y); x.scale(rx, ry); const g = x.createRadialGradient(0, 0, 0, 0, 0, 1); g.addColorStop(0, `rgba(${rgb},${a})`); g.addColorStop(1, `rgba(${rgb},0)`); x.fillStyle = g; x.fillRect(-1, -1, 2, 2); x.restore(); };
  const shade = (w, h, a) => { const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, `rgba(255,255,255,${a * .4})`); g.addColorStop(.45, 'rgba(0,0,0,0)'); g.addColorStop(1, `rgba(0,0,0,${a})`); x.fillStyle = g; x.fillRect(0, 0, w, h); for (const u of [.25, .75]) soft(w * u, h * .55, w * .11, h * .6, '0,0,0', a * .8); };
  const folds = (w, h, n, a) => { for (let k = 0; k < n; k++) { const X = rnd() * w, Y = rnd() * h, l = 12 + rnd() * 30, d = (rnd() - .5) * l * .8; line(`rgba(0,0,0,${a})`, 3, X, Y, X + d, Y + l); line(`rgba(255,255,255,${a * .7})`, 2, X + 2.5, Y, X + d + 2.5, Y + l); } };
  // the big pointed collar, open at the neck, over whatever's below it
  const collar = (col, edge, deep = 40) => { poly('#d9a184', 112, 0, 128, deep * .85, 144, 0);   // (the neck: skin)
    for (const s of [-1, 1]) { poly('rgba(0,0,0,.22)', 128 + s * 15, 2, 128 + s * 4, deep * .8, 128 + s * 34, deep + 5, 128 + s * 40, 2); poly(col, 128 + s * 15, 0, 128 + s * 3, deep * .72, 128 + s * 33, deep, 128 + s * 38, 0); line(edge, 1.2, 128 + s * 3, deep * .72, 128 + s * 33, deep, 128 + s * 38, 0); } };
  const buttons = (y0, h, col = '#f4f0e6') => { line('rgba(0,0,0,.28)', 1.4, 134, y0, 134, h); for (let Y = y0 + 6; Y < h; Y += 21) { disc(129, Y + 1, 2.6, 'rgba(0,0,0,.35)'); disc(128.4, Y, 2.3, col); } };
  // rings and lozenges, as on curtains, shirts and every album cover that year
  const psych = (w, h) => { fill('#e9dcc0', w, h); for (let j = -1; j < h / 22 + 1; j++) for (let i = -1; i < w / 32 + 1; i++) { const X = i * 32 + (j & 1) * 16, Y = j * 22; for (const [r, k] of [[15, '#b9804a'], [11.5, '#fff6df'], [8.5, '#6b3a24'], [5, '#f0b23c'], [2.2, '#6b3a24']]) { x.fillStyle = k; x.beginPath(); x.ellipse(X, Y, r, r * .72, 0, 0, 7); x.fill(); } } };
  const flowers = (w, h, n) => { fill('#fbf6ea', w, h); const cs = ['#e8542f', '#f2a51e', '#d63d78', '#3f8f86']; for (let k = 0; k < n; k++) { const X = rnd() * w, Y = rnd() * h, r = 5 + rnd() * 4.5, col = cs[k % 4], a0 = rnd() * 6; line('#6f9a4a', 1.6, X, Y, X + (rnd() - .5) * 20, Y + 14); for (const ox of [-w, 0, w]) { for (let p = 0; p < 6; p++) { const a = a0 + p * 1.047; disc(X + ox + Math.cos(a) * r * .72, Y + Math.sin(a) * r * .72, r * .46, col); } disc(X + ox, Y, r * .4, '#fbe08a'); } } };
  tile('t_puffer', (w, h) => { psych(w, h); buttons(40, h); collar('#efe3c8', 'rgba(60,30,15,.5)', 46); shade(w, h, .24); folds(w, h, 12, .09); });
  tile('t_shell', (w, h) => { fill('#efeeea', w, h); for (const s of [-1, 1]) for (const d of [50, 58]) line('rgba(0,0,0,.13)', 1.2, 128 + s * d * .55, 44, 128 + s * d * .5, h);
    buttons(38, h); x.strokeStyle = 'rgba(0,0,0,.3)'; x.lineWidth = 1.3; x.strokeRect(150, 56, 24, 28); line('rgba(0,0,0,.3)', 1.3, 150, 63, 174, 63); x.fillStyle = '#c8321f'; x.fillRect(153, 48, 17, 12);   // (a packet of twenty in the pocket)
    x.fillStyle = '#f7f2e4'; x.fillRect(153, 48, 17, 4); collar('#f8f7f3', 'rgba(0,0,0,.35)', 42); shade(w, h, .24); folds(w, h, 16, .1); });
  tile('t_wax', (w, h) => { fill('#e4dfd3', w, h); line('rgba(0,0,0,.35)', 1.6, 134, 40, 134, h); for (const [X, Y] of [[78, 48], [148, 48], [70, 104], [150, 104]]) { const pw = Y > 90 ? 38 : 30, ph = Y > 90 ? 36 : 30; x.fillStyle = 'rgba(0,0,0,.05)'; x.fillRect(X, Y, pw, ph); x.strokeStyle = 'rgba(60,45,25,.5)'; x.lineWidth = 1.5; x.strokeRect(X, Y, pw, ph); line('rgba(60,45,25,.5)', 1.5, X, Y + 9, X + pw / 2, Y + 13, X + pw, Y + 9); line('rgba(60,45,25,.3)', 1.4, X + pw / 2, Y + 13, X + pw / 2, Y + ph); disc(X + pw / 2, Y + 9, 2, '#5a4530'); }
    x.fillStyle = 'rgba(0,0,0,.16)'; x.fillRect(0, 84, w, 13); line('rgba(60,45,25,.55)', 1.4, 0, 84, w, 84); line('rgba(60,45,25,.55)', 1.4, 0, 97, w, 97); x.fillStyle = '#c9a24a'; x.fillRect(120, 82, 17, 17); x.fillStyle = '#8d8270'; x.fillRect(124, 86, 9, 9); collar('#ece8dd', 'rgba(60,45,25,.5)', 40); shade(w, h, .22); folds(w, h, 14, .09); });
  tile('t_jersey', (w, h) => { fill('#f6f2e6', w, h); for (const [Y, t, k] of [[46, 11, '#d8492a'], [60, 11, '#eda02a'], [74, 11, '#7a3d22']]) { x.fillStyle = k; x.fillRect(0, Y, w, t); } x.strokeStyle = '#d8492a'; x.lineWidth = 5; x.beginPath(); x.ellipse(128, 0, 22, 12, 0, 0, Math.PI); x.stroke(); shade(w, h, .22); folds(w, h, 14, .1); });
  tile('t_coat', (w, h) => { flowers(w, h, 74); poly('#d9a184', 108, 0, 116, 20, 140, 20, 148, 0); line('#d63d78', 3, 108, 0, 116, 21, 140, 21, 148, 0); x.fillStyle = 'rgba(214,61,120,.85)'; x.fillRect(0, 60, w, 6); shade(w, h, .2); folds(w, h, 18, .09); });
  tile('t_kidcoat', (w, h) => { fill('#f1f1ee', w, h); for (let p = 0; p < 9; p++) { const a = p * .698; disc(128 + Math.cos(a) * 17, 62 + Math.sin(a) * 17, 8.5, '#fffdf2'); } disc(128, 62, 11, '#f0b01e'); for (const s of [-1, 1]) disc(128 + s * 4, 60, 1.6, '#5a3414'); x.strokeStyle = '#5a3414'; x.lineWidth = 1.6; x.beginPath(); x.arc(128, 63, 5, .3, 2.84); x.stroke(); shade(w, h, .22); folds(w, h, 10, .1); });
  const tube = (name, fn) => tile(name, (w, h) => { fn(w, h); for (const u of [0, 64]) soft(u, h / 2, 20, h * .7, '0,0,0', .22); for (let k = 0; k < 9; k++) { const Y = 62 + rnd() * 46, X = rnd() * w; line('rgba(0,0,0,.09)', 4, X - 11, Y, X + 11, Y + (rnd() - .5) * 8); } });
  tube('s_puffer', (w, h) => { psych(w, h); x.fillStyle = '#efe3c8'; x.fillRect(0, h - 22, w, 22); line('rgba(60,30,15,.5)', 1.6, 0, h - 22, w, h - 22); });
  tube('s_shell', (w, h) => { fill('#efeeea', w, h); line('rgba(0,0,0,.3)', 1.6, 0, h - 21, w, h - 21); disc(32, h - 11, 2.4, '#f8f6ee'); });
  tube('s_wax', (w, h) => { fill('#e4dfd3', w, h); line('rgba(60,45,25,.5)', 1.6, 0, h - 18, w, h - 18); });
  tube('s_jersey', (w, h) => { fill('#f6f2e6', w, h); x.fillStyle = '#d8492a'; x.fillRect(0, 62, w, 16); });
  tube('s_wool', (w, h) => flowers(w, h, 20));
  tube('s_kid', (w, h) => fill('#f1f1ee', w, h));
  tube('s_track', (w, h) => { fill('#d2cfc8', w, h); for (let X = 0; X < w; X += 3) line('rgba(0,0,0,.2)', 1, X, 0, X, h); for (let X = 1.5; X < w; X += 3) line('rgba(255,255,255,.2)', 1, X, 0, X, h); });
  tube('s_work', (w, h) => { fill('#e9dfcb', w, h); for (let X = 0; X < w; X += 16) { x.fillStyle = 'rgba(150,60,30,.34)'; x.fillRect(X, 0, 8, h); line('rgba(60,30,20,.5)', 1, X + 12, 0, X + 12, h); } for (let Y = 0; Y < h; Y += 16) { x.fillStyle = 'rgba(150,60,30,.34)'; x.fillRect(0, Y, w, 8); line('rgba(60,30,20,.5)', 1, 0, Y + 12, w, Y + 12); } });
  tile('tweed', (w, h) => { fill('#e6cf96', w, h); for (let Y = 0; Y < h; Y += 5) for (let X = 0; X < w; X += 8) { const o = (Y / 5 & 1) * 4; line('rgba(120,85,35,.42)', 1.3, X + o, Y, X + o + 5, Y + 3.5); line('rgba(255,246,214,.6)', 1.2, X + o + 1, Y - 1, X + o + 6, Y + 2.5); } });
  tile('cup', (w, h) => { fill('#d8301f', w, h); x.fillStyle = '#fff'; x.beginPath(); x.moveTo(0, 26); x.quadraticCurveTo(w * .3, 12, w * .5, 28); x.quadraticCurveTo(w * .75, 44, w, 26); x.lineTo(w, 34); x.quadraticCurveTo(w * .75, 52, w * .5, 36); x.quadraticCurveTo(w * .3, 20, 0, 34); x.fill(); x.fillStyle = '#3a1a10'; x.fillRect(0, 0, w, 7); });
  // a bare chest (cowP), the front in the middle: nothing drawn hard, only where the light and the shade would lie
  tile('cowP', (w, h) => { fill('#e2b096', w, h); const m = w / 2; soft(m, h * .5, 6, h * .5, '120,60,40', .3); for (const s of [-1, 1]) { soft(m + s * 24, 62, 24, 16, '255,225,200', .5); soft(m + s * 24, 79, 25, 6, '110,50,35', .42); soft(m + s * 22, 12, 26, 5, '110,50,35', .3);
    for (const Y of [102, 122, 142]) { soft(m + s * 11, Y, 10, 8, '255,225,200', .32); soft(m + s * 11, Y + 10, 11, 3.4, '110,50,35', .28); } disc(m + s * 27, 71, 3.4, '#b06a55'); soft(m + s * 96, 60, 20, 44, '110,50,35', .22); soft(m + s * 60, 80, 18, 70, '110,50,35', .28); } x.fillStyle = 'rgba(80,35,25,.7)'; x.beginPath(); x.ellipse(m, 158, 2, 4, 0, 0, 7); x.fill(); });
  tile('fleece', (w, h) => { fill('#f4f3f0', w, h); for (let Y = -6; Y < h; Y += 13) for (let X = 0; X < w; X += 16) { const o = (Math.round(Y / 13) & 1) * 8; x.strokeStyle = 'rgba(40,46,54,.12)'; x.lineWidth = 1.4; x.beginPath(); x.ellipse(X + o, Y, 9, 13, 0, .2, 2.94); x.stroke(); line('rgba(40,46,54,.1)', 1, X + o, Y, X + o, Y + 12); } });
  // the African penguin, unrolled: the beak side in the middle, the crown at the top
  tile('cowF', (w, h) => {
    const Y = y => (.65 - y) / .6 * h, U = u => (.5 + u) * w; fill('#1b1d22', w, h);
    for (let k = 0; k < 900; k++) { x.fillStyle = rnd() < .5 ? 'rgba(110,120,135,.24)' : 'rgba(0,0,0,.3)'; x.fillRect(rnd() * w, rnd() * h, 1.4, 4); }
    // white: the belly up to the throat, and the loop up each cheek and over the eye
    x.fillStyle = '#f6f5f1'; x.beginPath(); x.moveTo(U(-.27), h); x.bezierCurveTo(U(-.3), Y(.25), U(-.3), Y(.36), U(-.27), Y(.455)); x.lineTo(U(.27), Y(.455)); x.bezierCurveTo(U(.3), Y(.36), U(.3), Y(.25), U(.27), h); x.fill();
    x.strokeStyle = '#f6f5f1'; x.lineCap = 'round'; for (const s of [-1, 1]) { x.lineWidth = 17; x.beginPath(); x.moveTo(U(s * .2), Y(.45)); x.bezierCurveTo(U(s * .31), Y(.5), U(s * .34), Y(.545), U(s * .3), Y(.585)); x.stroke(); x.lineWidth = 8; x.beginPath(); x.moveTo(U(s * .3), Y(.585)); x.quadraticCurveTo(U(s * .24), Y(.612), U(s * .13), Y(.606)); x.stroke(); }
    // the black bib and face, the band over the chest and down the flanks, and the spots
    x.fillStyle = '#17181c'; x.beginPath(); x.moveTo(U(-.12), Y(.6)); x.bezierCurveTo(U(-.27), Y(.57), U(-.24), Y(.5), U(-.11), Y(.462)); x.quadraticCurveTo(U(0), Y(.45), U(.11), Y(.462)); x.bezierCurveTo(U(.24), Y(.5), U(.27), Y(.57), U(.12), Y(.6)); x.fill();
    x.strokeStyle = '#1b1d22'; x.lineWidth = 9; x.beginPath(); x.moveTo(U(-.215), h); x.bezierCurveTo(U(-.24), Y(.2), U(-.23), Y(.37), U(-.13), Y(.405)); x.quadraticCurveTo(U(0), Y(.418), U(.13), Y(.405)); x.bezierCurveTo(U(.23), Y(.37), U(.24), Y(.2), U(.215), h); x.stroke();
    for (let k = 0; k < 11; k++) disc(U((rnd() - .5) * .3), Y(.16 + rnd() * .2), 1.6 + rnd() * 1.4, '#22242a');
    for (const s of [-1, 1]) { x.fillStyle = '#e79aa2'; x.beginPath(); x.ellipse(U(s * .15), Y(.59), 9, 5.5, -s * .5, 0, 7); x.fill(); disc(U(s * .19), Y(.578), 4.6, '#5a3a22'); disc(U(s * .19), Y(.578), 3, '#070707'); disc(U(s * .19) + 1.2, Y(.578) - 1.4, 1.1, '#fff'); }
    soft(w / 2, Y(.2), w * .2, h * .3, '255,255,255', .25);
  });
}

// ---------------------------------------------------------------- the wardrobe
const HAIRC = ['#2a1c14', '#3d2a1c', '#54361f', '#6d4a2a', '#8a4a22', '#a86a34', '#1d1512'].map(lin), SUNNY = ['#d9b060', '#c8983f', '#e4c684', '#a9793a'].map(lin), GREY = ['#d8d6d2', '#c2bfba', '#ece9e4'].map(lin);
const SKIN = [[1, 1, 1], [.98, .92, .86], [.92, .84, .76], [.86, .74, .62], [.62, .48, .38], [.5, .37, .29], [.42, .3, .24]];   // (the Cape: every shade of brown, and some of it sunburn)
const BRIGHT = ['#e2632a', '#e9a227', '#c9452f', '#3f8f86', '#4a7ab0', '#8a4a7a', '#7a8f3a'].map(lin), EARTH = ['#8a5a34', '#b08a52', '#5f4a34', '#6b6f48', '#3a4a66', '#d6c6a2'].map(lin), SUIT = ['#cdb98c', '#9fb0b8', '#b7a98a', '#8f9b86', '#d9cfb4'].map(lin);
function wardrobe(p, i, hash) {
  const q = Math.round((p.speed || 30) * 977), h = k => hash(i * 31 + k, q), pk = (a, k) => a[Math.floor(h(k) * a.length)], white = [.92, .92, .92], black = lin('#1d1c1e'), brown = lin('#6a4326'), tan = lin('#a9743f');
  const shirt = lin(/^#/.test(p.shirt || '') ? p.shirt : '#6678aa'), g = shirt[0] * .3 + shirt[1] * .59 + shirt[2] * .11, cloth = shirt.map(v => (v * .8 + g * .2) * .98 + .02);
  const skin = pk(SKIN, 1), dark = skin[0] < .7, K = { skin, H: 1.7 + h(2) * .14 }, sandal = { tile: 'skin', tint: skin }, shoe = { tile: 'shoe', tint: h(7) < .5 ? tan : brown };
  const bells = (tile, tint) => ({ tile, tint, w: .98, flare: 1.22, bell: 1.85 });
  switch (p.kind) {
    case 'granny': Object.assign(K, { face: 'granny', H: 1.55 + h(2) * .08, stoop: .16, sh: .9, hip: 1.08, waist: 1.12, belly: .03, bust: .03, arm: .95,
      top: { tile: 't_coat', sleeve: 's_wool', tint: pk([[1, 1, 1], [1, .9, .8], [.82, .95, 1], [1, .85, .9]], 3), hem: .46, loose: .024, short: 1 }, legs: { tile: 'skin', tint: skin, w: .86, flare: .92 },
      shoes: { tile: 'shoe', tint: h(5) < .6 ? white : tan, size: .92 }, hair: { kind: 'set', col: h(9) < .25 ? lin('#b9b4d6') : pk(GREY, 9) }, hat: 'sun', hatTint: [1, 1, 1], band: pk(BRIGHT, 11), shades: h(12) < .8, prop: h(10) < .6 ? 'handbag' : 'shopping', propTint: pk(EARTH, 13) }); break;
    case 'surfer': Object.assign(K, { face: h(4) < .7 ? 'man' : 'lad', skin: dark ? skin : [1.0, .86, .72], H: 1.76 + h(2) * .1, sh: 1.06, waist: .92, hip: .94, arm: 1.02, short: 1,
      top: { tile: 'cowP', sleeve: 'skin', tint: dark ? skin : [1.0, .86, .72], loose: 0, hem: .88 }, legs: { tile: 'skin', tint: dark ? skin : [1.0, .86, .72], w: .95, short: .6, shortTile: 'plain', shortTint: lin(/^#/.test(p.legs) ? p.legs : '#ff6a2a') },
      hair: { kind: pk(['bob', 'long', 'mop'], 8), col: pk(SUNNY, 9) }, prop: 'board', board: Math.floor(h(10) * 4), beads: 1 }); K.shoes = { tile: 'skin', tint: K.skin }; break;
    case 'priest': Object.assign(K, { face: 'priest', H: 1.72 + h(2) * .1, waist: 1.12, belly: .04, sh: .98, top: { tile: 't_priest', sleeve: 's_black', tint: [1, 1, 1], hem: .8, loose: .02 }, legs: { tile: 's_suit', tint: lin('#26262b'), w: 1.05, flare: 1.2 }, shoes: { tile: 'shoe', tint: black }, hair: { kind: h(3) < .5 ? 'bald' : 'bob', col: pk(GREY, 4) } }); break;
    case 'lad': { const o = h(3), bare = h(5) < .5; Object.assign(K, { face: 'lad', H: 1.66 + h(2) * .14, sh: .96, waist: .9, arm: .93,
      top: o < .6 ? { tile: 't_jersey', sleeve: 's_jersey', tint: pk([[1, 1, 1], [.8, .95, 1], [1, .95, .7]], 4), loose: .01, hem: .86, short: 1 } : { tile: 't_puffer', sleeve: 's_puffer', tint: pk([[1, 1, 1], [.75, .95, 1], [1, .8, .7], [.8, 1, .75]], 4), loose: .012, hem: .85, collar: 1, collarTint: [.86, .78, .62] },
      legs: bare ? { tile: 'skin', tint: skin, w: .92, short: .68, shortTile: 's_jeans', shortTint: lin('#6a8ab4') } : bells(h(6) < .5 ? 's_jeans' : 's_track', h(6) < .5 ? lin('#4f709c') : pk(EARTH, 7)),
      shoes: bare ? { tile: 'trainer', tint: white } : shoe, hair: { kind: dark ? 'set' : pk(['mop', 'bob', 'mop'], 8), col: pk(HAIRC, 9) }, afro: dark, prop: h(10) < .3 ? 'cup' : null }); break; }
    case 'woman': { const o = h(3), mini = o < .5, doek = dark && h(14) < .4; Object.assign(K, { face: 'woman', H: 1.62 + h(2) * .13, sh: .86, hip: 1.05, waist: .86, bust: .042, arm: .82,
      top: mini ? { tile: 't_coat', sleeve: 's_wool', tint: pk([[1, 1, 1], [1, .85, .6], [.75, .92, 1], [1, .75, .8]], 4), hem: doek ? .5 : .66, loose: .012, short: 1 } : o < .75 ? { tile: 't_puffer', sleeve: 's_puffer', tint: pk([[1, 1, 1], [1, .75, .75], [.7, .95, .95]], 4), hem: .86, loose: .006 } : { tile: 't_shell', sleeve: 's_shell', tint: cloth.map(v => v * .8 + .18), hem: .88, loose: .004, short: 1 },
      legs: mini ? { tile: 'skin', tint: skin, w: .87, flare: .92 } : bells(h(5) < .5 ? 's_jeans' : 's_work', h(5) < .5 ? lin('#5b7da8') : pk([[1, 1, 1], [.7, .85, 1], [.85, 1, .7]], 6)),
      shoes: mini && h(6) < .5 ? { tile: 'shoe', tint: white, boot: 'wellie', size: .9 } : { tile: 'shoe', tint: h(7) < .5 ? tan : brown, size: .9 }, hair: { kind: dark ? 'set' : pk(['long', 'long', 'bob', 'tail'], 8), col: pk(h(15) < .4 ? SUNNY : HAIRC, 9) }, afro: dark && !doek, doek: doek ? pk(BRIGHT, 16) : null,
      hat: h(12) < .28 && !dark ? 'sun' : null, hatTint: [1, 1, 1], band: pk(BRIGHT, 11), shades: h(13) < .5, tote: h(10) < .5 ? pk(EARTH, 11) : null }); break; }
    case 'child': Object.assign(K, { face: 'child', H: 1.12 + h(2) * .16, head: 1.3, sh: .9, waist: 1.03, hip: 1, arm: .95,
      top: { tile: 't_kidcoat', sleeve: 's_kid', tint: cloth.map(v => Math.min(1, v * 1.15)), hem: .84, loose: .02, short: 1 }, legs: { tile: 'skin', tint: skin, w: .95, short: .66, shortTile: 's_jeans', shortTint: pk(BRIGHT, 3) },
      shoes: h(4) < .5 ? sandal : { tile: 'trainer', tint: white, size: 1.05 }, hair: { kind: dark ? 'set' : h(6) < .55 ? 'mop' : 'tail', col: pk(h(7) < .5 ? SUNNY : HAIRC, 8) }, prop: h(8) < .4 ? 'cup' : null, hat: h(9) < .3 ? 'sun' : null, hatTint: [1, 1, 1], band: pk(BRIGHT, 11) }); break;
    default: { const o = h(3), safari = o < .42; Object.assign(K, { face: h(4) < .5 ? 'man2' : 'man', H: 1.72 + h(2) * .16, sh: 1.04, waist: 1.0 + h(5) * .14, belly: h(5) * .045, arm: 1.03,
      top: safari ? { tile: 't_wax', sleeve: 's_wax', tint: pk(SUIT, 6), hem: .8, loose: .02, short: 1, collar: 1 } : o < .75 ? { tile: 't_puffer', sleeve: 's_puffer', tint: pk([[1, 1, 1], [.75, .9, 1], [1, .85, .6], [.8, 1, .8]], 6), hem: .86, loose: .012, collar: 1, collarTint: [.86, .78, .62] } : { tile: 't_shell', sleeve: 's_shell', tint: cloth.map(v => v * .7 + .28), hem: .87, loose: .014, short: 1, collar: 1 } }); 
      if (safari) { K.legs = { tile: 'skin', tint: skin, w: 1.0, short: .6, shortTile: 's_wax', shortTint: K.top.tint }; K.socks = K.top.tint.map(v => v * .8 + .16); K.shoes = { tile: 'shoe', tint: brown }; }   // long socks and a comb down the one
      else { K.legs = bells(h(10) < .5 ? 's_track' : 's_suit', pk(EARTH, 11)); K.shoes = shoe; }
      Object.assign(K, { hair: { kind: dark ? 'set' : pk(['bob', 'short', 'mop', 'bald'], 8), col: pk(HAIRC, 9) }, afro: dark && h(17) < .7, tache: h(18) < .5 && K.face === 'man', shades: h(13) < .45, hat: safari && h(12) < .4 ? 'sun' : null, hatTint: [.95, .9, .8], band: lin('#5a3b26'), prop: h(14) < .22 ? 'cup' : h(14) < .36 ? 'shopping' : null, propTint: pk(EARTH, 15) }); }
  }
  if (dark) K.hair = K.doek ? null : { ...K.hair, col: p.kind === 'granny' || p.kind === 'priest' ? lin('#8d8984') : lin('#171210') };
  return K;
}

// ---------------------------------------------------------------- what people.js's clothes haven't got
const BOARDS = [['#f3ead0', '#d8492a'], ['#f2c230', '#7a3d22'], ['#8fc6c9', '#f4efe2'], ['#f4efe2', '#e0762a']].map(a => a.map(lin));
function extras(m, K) {
  const at = (y, x, a, b, o = {}) => ({ c: [x, HY + y, 0], r: [a, b], ...o }), dk = v => v.map(a => a * .8);
  if (K.hat === 'sun') {   // straw, with a wide brim that dips front and back
    m.tube([at(.158, -.006, .094, .083, { s: .6 }), at(.153, -.006, .16, .15, { s: .72 }), at(.142, -.006, .205, .198), at(.146, -.006, .207, .2), at(.166, -.006, .15, .142), at(.176, -.006, .108, .098), at(.222, -.008, .1, .09), at(.25, -.01, .078, .07), at(.257, -.01, 0, 0)], 14, 'tweed', K.hatTint, { b: hb });
    m.tube([at(.176, -.006, .111, .101), at(.206, -.007, .108, .098)], 14, 'plain', K.band, { b: hb });
  }
  if (K.shades) { const k = [.03, .025, .03]; for (const s of [-1, 1]) { m.tube([[-.006, 0, 0], [-.005, .021, .026], [.004, .021, .026], [.006, 0, 0]].map(([d, a, b]) => ({ c: [.092 + d - .008 * 0, HY + .121, s * .032], r: [a, b] })), 8, 'plain', k, { A: [0, 1, 0], B: [0, 0, 1], e: .7, b: hb }); m.box([.045, HY + .13, s * .076], [.1, .009, .006], 'plain', k, hb); } m.box([.096, HY + .13, 0], [.008, .008, .03], 'plain', k, hb); }
  if (K.afro) m.blob([-.03, HY + .163, 0], [.112, .108, .122], 'curls', K.hair.col, hb, 6, 11);
  if (K.doek) { m.blob([-.02, HY + .168, 0], [.107, .088, .096], 'plain', K.doek, hb, 5, 10); m.blob([-.115, HY + .13, 0], [.04, .035, .05], 'plain', dk(K.doek), hb, 4, 6); }
  if (K.tache) for (const s of [-1, 1]) m.tube([[0, .098, .05, .008], [.02, .096, .047, .009], [.036, .087, .038, .007], [.04, .084, .028, 0]].map(([z, x, y, r]) => ({ c: [x, HY + y, s * z], r: [r, r] })), 5, 'hair', dk(K.hair.col), { A: [1, 0, 0], B: [0, 1, 0], b: hb });
  if (K.beads) m.tube([0, 1, 2, 3, 4, 5, 6, 7, 8].map(k => { const a = k / 8 * Math.PI * 2; return { c: [.0 + Math.cos(a) * .078, 1.43 - Math.cos(a) * .035, Math.sin(a) * .088], r: [.007, .007], A: [Math.cos(a), 0, Math.sin(a)], B: [0, 1, 0], b: ch }; }), 4, 'plain', [.55, .3, .12]);
  if (K.socks) for (const s of [-1, 1]) { const L = s < 0 ? B.SHL : B.SHR, ft = s < 0 ? B.FTL : B.FTR; m.tube([{ c: [-.008, .435, s * .097], r: [.062, .057], s: .8, b: [L, L, 0] }, { c: [-.012, .4, s * .097], r: [.064, .059], b: [L, L, 0] }, { c: [-.013, .34, s * .098], r: [.066, .058], b: [L, L, 0] }, { c: [-.014, .2, s * .099], r: [.054, .049], b: [L, L, 0] }, { c: [-.012, .075, s * .099], r: [.05, .045], b: [L, ft, .5] }], 7, 's_knit', K.socks); }
  if (K.prop === 'board') {   // a single-fin, nose up a little, under the arm
    const [a, c2] = BOARDS[K.board], N = 13, X = t => -1.02 + 2.1 * t, W = t => .25 * Math.pow(Math.max(0, Math.sin(Math.PI * Math.pow(t, .86))), .62), up = t => .05 * Math.pow(Math.max(0, t - .6) / .4, 2), z0 = .285;
    const ring = (t, k = 1, dz = 0) => ({ c: [X(t), 1.05 + t * .1, z0 + up(t) + dz], r: [.03 * Math.min(1, W(t) * 9) * k, W(t) * k] });
    m.tube(Array.from({ length: N }, (_, k) => ring(k / (N - 1))), 10, 'plain', a, { A: [0, 0, 1], B: [0, 1, 0], b: ch, e: .85 });
    for (const w of [-.055, .055]) m.tube([.06, .3, .6, .9].map(t => ({ c: [X(t), 1.05 + t * .1 + w * Math.min(1, W(t) * 4), z0 + up(t)], r: [.0345, .021] })), 4, 'plain', c2, { A: [0, 0, 1], B: [0, 1, 0], b: ch });   // two stripes
    m.tube([[0, .08, .008], [.05, .055, .007], [.1, .028, .005], [.125, 0, 0]].map(([d, l, w]) => ({ c: [X(.1) - d * .5, 1.06, z0 + .03 + d], r: [l, w] })), 5, 'plain', c2.map(v => v * .6), { A: [1, 0, 0], B: [0, 1, 0], b: ch });   // the fin
  }
}

// ---------------------------------------------------------------- Hartlaub's gull
// bones: 0 body, 1 head, 2 3 legs, 4 5 the wings spread (only there in the air), 6 the wings folded (only there on the ground)
const BP = [[0, .16, 0], [.1, .2, 0], [.0, .145, -.03], [.0, .145, .03], [.02, .19, -.035], [.02, .19, .035], [0, .17, 0]];
const BIRD_PARS = `
attribute vec4 aSkin; attribute vec4 aAnim; attribute vec4 aMark; uniform vec3 uPiv[7]; uniform vec3 uSunDir;
mat3 birdBone(float b) {
  float air = step(0.5, aAnim.w), a = 0.0;
  if (b > 5.5) return mat3(1.002 - air);
  if (b > 3.5) { float s = b < 4.5 ? 1.0 : -1.0, f = s * (sin(aAnim.x * 2.2) * 0.85 + 0.25), k = air + 0.002, c = cos(f) * k; f = sin(f) * k; return mat3(k, 0.0, 0.0, 0.0, c, f, 0.0, -f, c); }
  if (b > 1.5) a = sin(aAnim.x + (b < 2.5 ? 0.0 : 3.1416)) * aAnim.y - air * 1.3; else if (b > 0.5) a = aAnim.z * aSkin.z * 1.5;
  float c = cos(a), s = sin(a); return mat3(c, s, 0.0, -s, c, 0.0, 0.0, 0.0, 1.0);
}
`, BIRD_MAIN = `
float sB = max(aSkin.x, aSkin.y); vec3 sP = uPiv[int(sB + 0.5)]; mat3 sM = birdBone(sB);
`;
function buildGull() {
  const m = new Body(), W = [.95, .95, .94], grey = lin('#a7b0b8'), blk = lin('#22242a'), red = lin('#8e1f1c'), Z = [0, 0, 1], Yy = [0, 1, 0], b = k => [k, k, 0], hd = [0, 1, 1];
  m.tube([[-.135, .162, 0, 0], [-.125, .163, .02, .024], [-.08, .16, .042, .042], [-.02, .156, .056, .054], [.04, .16, .058, .054], [.082, .178, .046, .043], [.102, .205, .032, .031]].map(([x, y, a, c], k) => ({ c: [x, y, 0], r: [a, c], b: k > 5 ? [0, 1, .5] : b(0) })), 10, 'fleece', W, { A: Yy, B: Z });
  m.tube([[.075, .175, .034, .032, 0], [.095, .2, .032, .031, .4], [.11, .222, .027, .026, .8], [.117, .242, .028, .026, 1], [.122, .262, .031, .028, 1], [.12, .284, .019, .018, 1], [.119, .29, 0, 0, 1]].map(([x, y, a, c, w]) => ({ c: [x, y, 0], r: [a, c], b: [0, 1, w] })), 9, 'plain', W, { A: [1, 0, 0], B: Z });
  m.tube([[.142, .009, .008], [.17, .007, .0055], [.188, .005, .004], [.196, 0, 0]].map(([x, a, c], k) => ({ c: [x, .259 - (k > 1 ? .003 * (k - 1) : 0), 0], r: [a, c] })), 5, 'plain', red, { A: Yy, B: Z, b: hd });
  for (const s of [-1, 1]) {
    m.blob([.133, .267, s * .024], [.0055, .0055, .004], 'plain', [.01, .01, .01], hd, 3, 5);
    m.tube([{ c: [.0, .15, s * .03], r: [.009, .008] }, { c: [.002, .085, s * .031], r: [.0055, .005] }, { c: [0, .01, s * .031], r: [.0055, .005] }], 4, 'plain', red, { b: b(s < 0 ? 2 : 3) });
    m.tube([{ c: [-.012, .016, s * .031], r: [.006, .006] }, { c: [.018, .014, s * .031], r: [.006, .015] }, { c: [.044, .011, s * .031], r: [.005, .025] }, { c: [.047, .011, s * .031], r: [0, 0] }], 4, 'plain', red, { A: Yy, B: Z, b: b(s < 0 ? 2 : 3) });
    // folded: grey coverts lying along the back, black primaries crossed over the tail
    m.tube([[.07, .182, 0, 0, .036], [.05, .186, .03, .012, .044], [-.01, .184, .036, .014, .05], [-.08, .178, .025, .012, .038], [-.14, .172, .01, .008, .02], [-.15, .17, 0, 0, .018]].map(([x, y, a, c, z]) => ({ c: [x, y, s * z], r: [a, c] })), 7, 'fleece', grey, { A: [0, .85, -s * .5], B: [0, .5 * s, .85], b: b(6) });
    m.tube([[-.09, .176, .015, .007, .034], [-.15, .175, .011, .006, .014], [-.215, .177, .006, .004, -.004], [-.23, .178, 0, 0, -.008]].map(([x, y, a, c, z]) => ({ c: [x, y, s * z], r: [a, c] })), 5, 'plain', blk, { A: [0, .85, -s * .5], B: [0, .5 * s, .85], b: b(6) });
    // spread: an inner wing, and an outer one swept back to a black tip
    const w = s < 0 ? 4 : 5, wing = (rows, col) => m.tube(rows.map(([z, x, y, c]) => ({ c: [x, .19 + y, s * z], r: [c, c ? .006 : 0] })), 6, 'fleece', col, { A: [1, 0, 0], B: Yy, b: b(w) });
    wing([[.03, .02, 0, .05], [.1, .03, .012, .054], [.18, .04, .018, .046], [.25, .025, .014, .036]], grey); wing([[.25, .025, .014, .036], [.32, -.005, .006, .026], [.38, -.04, -.002, .014], [.41, -.06, -.006, 0]], blk);
  }
  m.tube([{ c: [-.1, .163, 0], r: [.01, .03] }, { c: [-.17, .165, 0], r: [.004, .034] }, { c: [-.195, .166, 0], r: [.003, .036] }, { c: [-.196, .166, 0], r: [0, 0] }], 6, 'fleece', W, { A: Yy, B: Z, b: b(0) });
  return m;
}

// ---------------------------------------------------------------- the African penguin (it brays like a donkey)
// bones: 0 body, 1 head, 2 3 flippers, 4 5 feet
const P_PIV = [[0, .3, 0], [0, .46, 0], [.0, .41, -.1], [.0, .41, .1], [0, .07, -.05], [0, .07, .05]], P_PAR = [-1, 0, 0, 0, 0, 0];
function buildPenguin() {
  const m = new Body(), Z = [0, 0, 1], Yy = [0, 1, 0], b = k => [k, k, 0], blk = lin('#24272d'), hd = b(1);
  m.tube([[.65, -.004, 0, 0, 1], [.642, 0, .028, .026, 1], [.615, .008, .053, .046, 1], [.58, .012, .06, .052, 1], [.545, .006, .056, .054, .9], [.505, 0, .056, .058, .5], [.46, .0, .07, .074, .15], [.4, .004, .097, .099, 0], [.32, .012, .12, .115, 0], [.22, .016, .128, .12, 0], [.12, .006, .112, .108, 0], [.065, -.008, .078, .085, 0], [.05, -.012, 0, 0, 0]].map(([y, x, a, c, w]) => ({ c: [x, y, 0], r: [a, c], v: (.65 - y) / .6, b: [0, 1, w] })), 18, 'cowF', [1, 1, 1]);
  m.tube([[.055, .02, .015], [.09, .017, .012], [.12, .011, .009], [.14, .008, .006], [.15, 0, 0]].map(([x, a, c], k) => ({ c: [x, .578 - (k > 2 ? .006 : 0), 0], r: [a, c], s: k === 2 ? 3 : 1 })), 7, 'plain', [.03, .03, .035], { A: Yy, B: Z, b: hd });
  for (const s of [-1, 1]) {
    m.tube([[.42, .098, .0, 0, 0], [.405, .104, .004, .034, .012], [.32, .128, 0, .036, .009], [.22, .142, -.014, .027, .007], [.15, .142, -.03, .013, .005], [.135, .14, -.034, 0, 0]].map(([y, z, x, a, c]) => ({ c: [x, y, s * z], r: [a, c] })), 7, 'plain', blk, { b: b(s < 0 ? 2 : 3) });
    m.tube([[-.03, .02, 0, 0], [-.025, .02, .014, .022], [.02, .02, .017, .03], [.06, .013, .011, .042], [.082, .009, .008, .044], [.088, .008, 0, 0]].map(([x, y, a, c]) => ({ c: [x + .02, y, s * .052], r: [a, c] })), 7, 'plain', [.045, .042, .045], { A: Yy, B: Z, b: b(s < 0 ? 4 : 5) });
  }
  m.tube([[-.08, .085, .035, .05], [-.13, .05, .014, .03], [-.15, .035, 0, 0]].map(([x, y, a, c]) => ({ c: [x, y, 0], r: [a, c] })), 6, 'plain', blk, { A: Yy, B: Z, b: b(0) });
  return m;
}
function posePenguin(set, o, t, moo, clamp) {
  const g = 1 - o.g, sn = Math.sin(o.ph), sd = o.seed * 9, preen = clamp(Math.sin(t * .37 + sd) * 4 - 3, 0, 1) * o.g;
  if (moo) { const f = Math.sin(t * 21); set(1, 0, 0, .75 + .1 * f); set(2, .95 + .15 * f, 0, 0); set(3, -.95 - .15 * f, 0, 0); }   // head back, flippers out, chest going like a bellows
  else { set(1, 0, .5 * Math.sin(t * .6 + sd) * o.g + preen * 1.3, -preen * .7 - .06 * g + .04 * Math.sin(o.ph * 2) * g); set(2, .1 + .42 * g + .1 * sn * g, 0, .2 * g); set(3, -.1 - .42 * g + .1 * sn * g, 0, .2 * g); }
  set(4, 0, 0, .55 * sn * g); set(5, 0, 0, -.55 * sn * g);
}

export const CAPE_CREW = { paint, wardrobe, extras,
  bird: { build: buildGull, pivot: BP, pars: BIRD_PARS, main: BIRD_MAIN, scale: 42, mid: .16, step: .2 },
  beast: { build: buildPenguin, pivot: P_PIV, parent: P_PAR, pose: posePenguin, scale: 38, waddle: .17 } };
