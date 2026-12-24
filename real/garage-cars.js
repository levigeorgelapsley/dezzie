// Dezzie's Donegal Dash: the garage's extra cars. A builder's van, a boy racer's saloon, a farm 4x4, an ice cream van, a hearse.
// makeGarageCars(H) returns { hiace, corolla, landy, icecream, hearse }, each (B, addWheelObj, c) => { arm, tail }, like real/cars.js.
// c.driver ('dezzie' | 'nuala', or anyone in real/cars.js's `people`) says who's at the wheel. All designs are made up: no badges, no makes.
//
// The making itself (skins, sheet, shader, far version) is real/cars.js: here are only the curves, the drawings and the extras. See the top
// of that file for how a car is put together. Each car has its own 1024 x 1024 sheet, drawn the first time the car is asked for, so a car
// nobody picked costs nothing. On the sheet: side view across the top, front and back under it, signs in the space that's left, wheels at the bottom.
import { makeCars } from './cars.js';

export const GARAGE_SPECS = { hiace: { len: 76, wid: 34 }, corolla: { len: 66, wid: 32 }, landy: { len: 66, wid: 32 }, icecream: { len: 76, wid: 35 }, hearse: { len: 88, wid: 34 } };

const rand = q => () => (q = q * 16807 % 2147483647) / 2147483647;
// where everything goes on a car's sheet: the side as big as fits, front and back at the same scale
// (crownX in the shapes: how far back the roof starts to rise to its middle. Vans need it: their tails are too upright for cars.js's own guess)
const cells = (y0, y1) => (cell, s) => { const X = s.x0 + 1, k = Math.min(870 / (2 * X), 352 / (y1 - y0)), w = 16.6 * k;
  return { side: cell(0, 0, k, -X, X, y0, y1), front: cell(0, 360, k, -0.6, 16, y0, y1), rear: cell(w + 4, 360, k, -0.6, 16, y0, y1) }; };
const SPOT = { a: [420, 364, 340, 120], b: [420, 490, 340, 120], c: [420, 616, 340, 120], d: [420, 740, 340, 116], e: [770, 364, 250, 80], f: [770, 448, 250, 84], g: [770, 624, 250, 110] };   // free places for signs
const sign = (T, n, spot, fn) => { T.P[n] = T.px(...SPOT[spot]); T.P[n].raw(fn); };
const write = (c, txt, x, y, size, col, font = 'Impact, "Arial Black", sans-serif', max) => { c.font = /\dpx/.test(font) ? font : `${size}px ${font}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = col; c.fillText(txt, x, y, max); };
const HAND = '"Segoe Print", "Comic Sans MS", "Chalkboard SE", cursive';
function plate(T, txt, old) {   // old: the black plates with silver letters that older cars had
  T.P.plate = T.px(770, 740, 224, 48); T.P.plate.raw((c, w, h) => { c.fillStyle = old ? '#101012' : '#f3f3ee'; c.fillRect(0, 0, w, h); c.strokeStyle = old ? '#c9ccd0' : '#111'; c.lineWidth = 3; c.strokeRect(2, 2, w - 4, h - 4);
    if (!old) { c.fillStyle = '#0b3fa8'; c.fillRect(4, 4, 26, h - 8); write(c, 'IRL', 17, h - 12, 12, '#fff', 'sans-serif'); write(c, '★', 17, 16, 12, '#ffd400', 'sans-serif'); }
    write(c, txt, old ? w / 2 : 126, h / 2 + 2, 36, old ? '#e2e4e6' : '#111', 'bold 35px ' + T.F1, 184); });
}
const plates = (T, K, xf, yf, xr, yr, zr = 0, w = 8.6) => { T.card(K, T.P.plate, w, w * 0.214, xf, yf, 0, Math.PI / 2); T.card(K, T.P.plate, w, w * 0.214, xr, yr, zr, -Math.PI / 2); };
// dirt, in car units: thickest at the bottom, thrown up behind the wheels, in splashes
function mud(T, seed, col, top, n, wheels = [], big = 0.55) {
  const { cx } = T, R = rand(seed), rgba = a => `rgba(${col},${a})`, g = cx.createLinearGradient(0, 2, 0, top); g.addColorStop(0, rgba(0.8)); g.addColorStop(0.4, rgba(0.42)); g.addColorStop(1, rgba(0)); cx.fillStyle = g; cx.fillRect(-60, 0, 120, top);
  for (const [w, r] of wheels) for (let i = 0; i < n; i++) { const a = R() * Math.PI, d = r + R() * R() * 9, x = w + Math.cos(a) * d - R() * 5, y = r * 0.9 + Math.sin(a) * d * 0.9, s = 0.07 + R() ** 4 * big; cx.beginPath(); cx.ellipse(x, y, s * 1.5, s, a, 0, 7); cx.fillStyle = rgba(0.3 + R() * 0.45); cx.fill(); }
}
function rust(T, x, y, w, h, seed) {   // a patch: ragged, dark in the middle, with a stain running down from it
  const { cx } = T, R = rand(seed); const g = cx.createLinearGradient(0, y, 0, y - 5); g.addColorStop(0, 'rgba(110,62,30,.4)'); g.addColorStop(1, 'rgba(140,72,24,0)'); cx.fillStyle = g; cx.fillRect(x - w * 0.6, y - 5, w * 1.2, 5);
  for (const [c, k] of [['rgba(136,82,44,.5)', 1], ['rgba(112,58,26,.8)', 0.75], ['#4a2814', 0.45]]) for (let i = 0; i < 16; i++) { cx.beginPath(); cx.ellipse(x + (R() - 0.5) * 2 * w * k, y + (R() - 0.5) * 2 * h * k, w * k * (0.12 + R() * 0.25), h * k * (0.2 + R() * 0.3), R() * 3, 0, 7); cx.fillStyle = c; cx.fill(); }
}
const steel = (T, a, b, extra) => T.rim('rx', 0, c => { T.disc(c, 60, T.metal(c, a, b)); T.nuts(c, 8, 42, 6, '#17181a'); T.lipRing(c, 58, 5, a); T.lipRing(c, 31, 3, 'rgba(0,0,0,.35)'); T.disc(c, 21, T.metal(c, a, b)); T.nuts(c, 5, 14, 2.6, '#3c3f43'); T.disc(c, 7, '#6f757b'); if (extra) extra(c); });
const matt = (T, K, g = 0.05) => (geo, c, o) => K.put(geo, c, Object.assign({ g }, o));

// ================================================================ the cars
const CARS = {
  // ---------------------------------------------------------------- Hughie's van: white once, under two ladders and a wheelbarrow
  hiace: {
    shape: {
      paint: '#e4e1d6', metal: 0, x0: 37, wheel: { f: 23, r: -21, R: 5.8, z: 12.4 }, AR: 6.8, sill: 3.4, HW: 14.9,
      F: [[3, 34.8], [4.6, 36.5], [7, 37], [12, 36.8], [15, 35.8], [17.4, 34]], R: [[3, 36.4], [5, 37], [9, 37], [9.8, 36.5], [18, 36.2]], nF: 3, nR: 3.6, LF: 10, LR: 4,
      W: [[3, -0.9], [5, -0.2], [9, 0], [15, 0.1], [18, 0]], shoulder: 0.03, cr: [[-37, 14.6], [37, 14.2]], T: [[-37, 17.6], [14, 17.6], [24, 17.3], [31, 16.4], [35, 15.4], [37, 15]], roll: 0.04, crown: 0.9, flare: 0.4,
      GF: [[15, 34.4], [18, 32.4], [24, 28], [31.4, 22]], GR: [[15, 36.3], [24, 36], [32, 34.8]], GW: [[15, 14.98], [18, 14.9], [24, 14.4], [31.6, 13.1]], nG: 3.2, LGF: 7, LGR: 4,
      roof: [[-36, 30.4], [-10, 31.2], [8, 31.3], [22, 30]], rcrown: 0.9, crownX: 33.2, cowl: 30, boot: -60,
    },
    cells: cells(2.4, 33), tyre: 4, rim: 'rx', wheel: { lip: '#8f8a80', dish: 0.85, dish2: 1 }, armAt: [13, 18, 14.6],
    paint(T) {
      const { s, C, pen, base, mesh, screen, pillarX, cx, lerp } = T, c = C.hiace;
      steel(T, '#bdbab0', '#8b867b', g => { const R = rand(5); for (let i = 0; i < 40; i++) { const a = R() * 7, d = 20 + R() * 40; g.beginPath(); g.arc(Math.cos(a) * d, Math.sin(a) * d, 1 + R() * 4, 0, 7); g.fillStyle = 'rgba(122,62,22,.45)'; g.fill(); } });
      c.side.draw(p => {
        base(p, s);
        p.fill([[-7, 5], [11.4, 5], [11.4, 17.3], [-7, 17.3]], '#8fa3ad');                                                  // the sliding door came off another van
        p.fill([[-34, 18.7, 0.8], [-9.4, 18.7, 0.8], [-9.4, 28.8, 0.8], [-34, 28.8, 0.8]], 'rgba(0,0,0,.05)', 0.8); p.edge([[-34, 18.7], [-9.4, 18.7], [-9.4, 28.8], [-34, 28.8]], 'rgba(0,0,0,.2)', 0.25, 0.8);
        p.fill([[-6, 18.7], [10.4, 18.7], [10.4, 28.8], [-6, 28.8]], '#8397a2', 0.8);
        p.fill([[36, 3], [30.4, 3], [30.4, 7.6], [38, 7.6]], '#26272a', 0.4); p.fill([[-28.4, 3], [-38, 3], [-38, 8.4], [-28.4, 8.4]], '#26272a', 0.4); p.rect(-14, 7.6, 16, 8.7, '#2b2c30');
        p.gap([[28.6, 17.3], [29.6, 14.5], [29.8, 11.6]]); p.gap([[12, 30], [12, 12], [12, 5]]); p.gap([[-7.6, 30], [-7.7, 17], [-7.6, 5]]); p.gap([[12, 5], [-7.6, 5]]); p.gap([[12, 29.6], [-7.6, 30]]);
        p.rect(-35, 17.5, -7.6, 18.05, '#111214'); p.rect(-35, 18.05, -7.6, 18.25, 'rgba(255,255,255,.4)');                    // the sliding door's rail
        for (const x of [15, 8.6]) p.oval(x, 15.7, 1.8, 0.7, 'rgba(0,0,0,.4)');
        const F = y => pillarX(s, y, 0.62);
        p.glass([[F(18.2) - 0.7, 18.2, 0.6], [F(28.2) - 0.8, 28.4, 1.2], [13.4, 28.9, 0.7], [13.4, 18.2, 0.6]], 0.6, 0.8);
        // dents: a shadow and a lit lower lip
        for (const [x, y, r] of [[-15, 12.8, 2.6], [2, 11, 2], [-30, 14, 1.8], [18, 14.4, 1.4]]) { p.oval(x, y, r, r * 0.7, 'rgba(30,30,40,.13)'); p.oval(x + 0.3, y - r * 0.5, r * 0.8, r * 0.22, 'rgba(255,255,255,.3)'); }
        p.line([[-32, 11.6], [-22, 12.1], [-9, 11.4]], 'rgba(70,64,60,.5)', 0.16); p.line([[-31, 11.1], [-20, 11.5]], 'rgba(70,64,60,.4)', 0.12);   // where a gate got it
        p.tail([[-35.4, 16.8, 0.4], [-38, 16.8], [-38, 9.6], [-35.4, 9.6, 0.4]], 0.4);
        p.fill([[31.4, 14.2, 0.5], [38, 13.7], [38, 10.2], [32.4, 10.4, 0.8]], '#17191c', 0.4); p.fill([[32, 13.6, 0.4], [34, 13.5], [34.2, 10.9], [32.8, 11, 0.5]], '#e58a1c', 0.2); p.fill([[34.3, 13.5], [38, 13.2], [38, 10.8], [34.5, 10.9]], '#aab4bc', 0.2);
        mud(T, 11, '112,92,68', 11, 34, [[23, 6.8], [-21, 6.8]]);
        for (const [x, y, w, h, q] of [[14.6, 5.4, 2.4, 1, 3], [-11.6, 5.6, 2.6, 1.1, 7], [-28.6, 9.4, 1.5, 0.9, 9], [30.4, 8.6, 1.2, 0.9, 13], [0, 5.5, 3.2, 0.7, 17], [-21, 13.4, 3.6, 0.7, 23], [23, 13.4, 3.6, 0.6, 29], [-33.6, 29.4, 1.6, 0.6, 31]]) rust(T, x, y, w, h, q);
      });
      c.front.draw(p => {
        base(p, s, 7); p.fill([[-9, 2], [16, 2], [16, 7.6], [-9, 7.6]], '#26272a', 0.4); mesh(p, -1, 3.6, 8, 5.4); p.rect(-1, 7, 16, 7.3, '#4a4c50');
        p.fill([[-9, 10], [7.4, 10, 0.4], [7.4, 13.4, 0.4], [-9, 13.4]], '#141517', 0.3); mesh(p, -1, 10.2, 7, 13.2, 0.8);
        p.fill([[7.8, 9.8, 0.4], [7.8, 13.7, 0.4], [16, 13.9], [16, 9.8]], '#17191c', 0.4); p.fill([[8.3, 10.2, 0.4], [8.3, 13.3, 0.4], [13, 13.3, 0.3], [13, 10.2, 0.3]], '#dfe6ea', 0.3); p.oval(10.6, 11.7, 1.3, 1.1, '#fff'); for (let x = 8.8; x < 13; x += 0.7) p.rect(x, 10.3, x + 0.15, 13.2, 'rgba(90,100,108,.5)'); p.fill([[13.4, 10.2], [16, 10.2], [16, 13.3], [13.4, 13.3]], '#e58a1c', 0.2);
        p.gap([[-1, 14.4], [16, 14.6]]); p.rect(-1, 15.6, 16, 17.8, '#1b1c1e'); p.glass(screen(s, 17.8, 28.8, 0.87), 1.2, 1); p.line([[-1, 18.1], [6, 18.5], [11.6, 19.4]], '#08080a', 0.45);
        rust(T, 5, 14.6, 2.2, 0.5, 41); rust(T, 13.6, 8.4, 1.4, 0.7, 43); mud(T, 5, '112,92,68', 9, 0);
      });
      c.rear.draw(p => {
        base(p, s, 7); p.rect(-1, 2, 16, 8, '#26272a'); p.rect(-1, 7.4, 16, 7.8, '#55575b');
        p.gap([[-1, 9], [12, 9]]); p.gap([[12, 9], [12, 20], [11.4, 30]]); p.gap([[-1, 30], [11.4, 30]]); p.glass([[-9, 19.6], [10.7, 19.6, 1], [10.1, 28.4, 1.2], [-9, 28.6]], 0.8, 0.8);
        p.fill([[-3, 9.6], [5, 9.6], [5, 12.2], [-3, 12.2]], 'rgba(0,0,0,.28)', 0.4);
        p.tail([[12.5, 9.6, 0.4], [12.5, 16.8, 0.4], [16, 16.8], [16, 9.6]], 0.4, () => { p.rect(12, 14.6, 16, 17, '#d98018'); p.rect(12, 9.4, 16, 11.2, '#d9cfca'); });
        mud(T, 21, '112,92,68', 19, 0); p.shade(9, 19, 0.12); rust(T, 9.8, 9.6, 2.2, 0.8, 51); rust(T, 3, 18.7, 2.6, 0.4, 53); rust(T, 13.4, 17.7, 1, 0.5, 57);
      });
      const paper = (g, w, h, col) => { g.fillStyle = col; g.fillRect(0, 0, w, h); };
      sign(T, 'firm', 'a', (g, w, h) => { paper(g, w, h, '#dedbd0'); write(g, "HUGHIE'S", w / 2, 27, 44, '#1c3f7c'); write(g, 'BUILDING & DEMOLITION', w / 2, 66, 28, '#b3251e', undefined, w - 16); write(g, '(not always in that order)', w / 2, 98, 20, '#33363c', 'italic 20px Georgia, serif', w - 20);
        const R = rand(77); for (let i = 0; i < 260; i++) { g.fillStyle = 'rgba(222,219,208,.8)'; g.fillRect(R() * w, R() * h, 1 + R() * 7, 1 + R() * 2); } });   // the letters are flaking off
      sign(T, 'wash', 'b', (g, w, h) => { paper(g, w, h, '#a89c87'); const R = rand(9); for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(${R() < 0.5 ? '90,76,56' : '200,190,170'},.16)`; g.fillRect(R() * w, R() * h, 2 + R() * 9, 2 + R() * 4); } g.save(); g.translate(w / 2, h / 2); g.rotate(-0.04); write(g, 'WASH ME', 0, -22, 50, '#efece2', `bold 50px ${HAND}`, w - 30); write(g, 'no, YOU wash me', 0, 34, 28, '#efece2', HAND, w - 60); g.restore(); });
      plate(T, '98-DL-1066');
    },
    make(K, lo, T) {
      const { s, tub, house, place, box, rbox, ball, bar, tube, card, P, PI, THREE } = T, S = matt(T, K), alu = '#b9bfc4', wood = '#b98a4e', Rb = (a, b, c, r) => lo ? box(a, b, c) : rbox(a, b, c, r); tub(K, s, lo); house(K, s, lo);
      if (!lo) { T.mirrorPod(K, 25.6, 20.4, 16.4, '#17181a', 1.2); for (const x of [15, 8.6]) T.handle(K, x, 15.9, s.HW + 0.1, '#17181a', 0);
        for (const x of [16, 2, -14, -30]) S(bar([x, 32, 12.4], [x, 34.4, 11.8], 0.4, 0.4, 5), '#2a2c2f'); }
      S(bar([18, 34.4, 11.8], [-32, 34.4, 11.8], 0.42, 0.42, lo ? 4 : 6), '#2a2c2f', { g: 0.4 });
      K.mirror();
      for (const x of [16, 2, -14, -30]) S(bar([x, 34.4, -11.8], [x, 34.4, 11.8], 0.42, 0.42, lo ? 4 : 6), '#2a2c2f', { g: 0.4 });
      // the ladders: an aluminium one with a wooden one on top, both too long for the van
      const ladder = (x0, x1, y, z, w, c, turn) => { const at = (x, k) => [x, y, z + k * w + (x - x0) * turn];
        for (const k of [-1, 1]) { const a = at(x0, k), b = at(x1, k); S(place(box(Math.abs(x1 - x0), 1.5, 0.75), (a[0] + b[0]) / 2, y, (a[2] + b[2]) / 2, 0, -Math.atan(turn)), c, { g: c === alu ? 0.9 : 0.1 }); }
        const n = lo ? 6 : 15; for (let i = 0; i < n; i++) { const x = x0 + (x1 - x0) * (i + 0.5) / n; S(bar(at(x, -1), at(x, 1), 0.42, 0.42, lo ? 3 : 6), c, { g: c === alu ? 0.9 : 0.1 }); } };
      ladder(-45, 25, 35.7, -6.4, 3.9, alu, 0); ladder(-41, 14, 37.4, -6.1, 3.3, wood, 0.012);
      { const rag = place(new THREE.PlaneGeometry(3.4, 5, lo ? 1 : 3, lo ? 1 : 4), -45.6, 33, -2.5, 0, -PI / 2), p = rag.attributes.position; for (let i = 0; i < p.count; i++) p.setX(i, p.getX(i) - Math.sin(p.getZ(i) * 1.9 + p.getY(i) * 0.7) * 0.5); rag.computeVertexNormals(); S(rag, '#e0241c'); }   // the red rag on the end, as the law asks
      // the wheelbarrow, upside down, its wheel in the air
      { const tray = tube(9.4, 6, 6.4, 4).rotateY(PI / 4), p = tray.attributes.position; for (let i = 0; i < p.count; i++) { p.setX(i, p.getX(i) * 1.28 + (p.getY(i) > 0 ? -1 : 0)); p.setZ(i, p.getZ(i) * 0.86); } const g = tray.toNonIndexed(); g.computeVertexNormals(); S(place(g, -10, 38, 6), '#2f7d4a', { g: 0.35 }); S(place(box(18, 0.8, 12.4), -10, 35.1, 6), '#256238', { g: 0.3 });
        for (const k of [-1, 1]) { S(bar([7, 41.5, 6 + k * 1.2], [-28, 40.2, 6 + k * 5], 0.55, 0.55, lo ? 4 : 7), '#33363a', { g: 0.4 }); S(bar([-24, 40.3, 6 + k * 4.6], [-29, 40.1, 6 + k * 5.1], 0.8, 0.8, lo ? 4 : 7), '#d8521d'); if (!lo) S(bar([-15, 41, 6 + k * 3.4], [-18, 45, 6 + k * 3.8], 0.5), '#33363a', { g: 0.4 }); }
        S(place(new THREE.TorusGeometry(2.7, 1, lo ? 4 : 8, lo ? 8 : 18), 7, 42.6, 6), '#151517', { g: 0.1 }); S(place(tube(1.9, 1.9, 0.9, lo ? 6 : 12).rotateX(PI / 2), 7, 42.6, 6), '#d8521d', { g: 0.4 }); }
      for (const k of [-1, 1]) card(K, P.firm, 23, 8.1, -21.7, 23.7, k * 14.75, k > 0 ? 0 : PI, -0.09, 0.4);
      card(K, P.wash, 14, 4.94, -36.6, 15.4, 0, -PI / 2, 0, 0.05); plates(T, K, 37.2, 8.6, -37.24, 10.9); if (lo) return true;
      S(place(tube(0.7, 0.7, 2, 10).rotateZ(PI / 2), -36.4, 3, -9), '#6b5a4a', { g: 0.2 }); K.put(bar([26, 31.6, -9], [21, 41, -9], 0.14, 0.08, 5), '#111113');
      S(place(box(0.5, 15, 26), 6, 23, 0), '#26282a'); S(place(box(41, 0.4, 24), -15, 14, 0), '#26282a');
      T.cabin(K, s, { seat: 16.6, x: 14.4, z: 6.4, dash: 26, back: 7, cloth: '#4a4238', who: T.people.dezzie });
      for (const [x, z, y, c] of [[-24, -7, 16.4, '#c9c2b2'], [-26, 1, 16.4, '#b8b0a0'], [-25, -3, 19.4, '#d2ccbd']]) S(place(rbox(9, 3, 6.6, 1.2), x, y, z), c);   // bags of cement in the back
      S(place(tube(2, 2.5, 4.6, 10), -31, 16.4, 8), '#1c1d20'); S(bar([-31, 17, 8], [-27, 27, 10], 0.35), wood); S(place(rbox(2, 4, 3.4, 0.5), -24, 17, 8), '#e0a021');
      return true;
    },
  },
  // ---------------------------------------------------------------- the boy racer's saloon: square, rear-drive, and louder than it looks
  corolla: {
    shape: {
      paint: '#a6e000', lid: '#17181b', metal: 0.25, x0: 33, wheel: { f: 20.4, r: -18.2, R: 5.7, z: 12.6 }, AR: 6.5, sill: 2.4, HW: 13.9,
      F: [[2.2, 31.8], [3.6, 33], [6.8, 33], [7.4, 32.4], [9.6, 32.2], [11, 31.4]], R: [[3, 32], [4.6, 33], [7.6, 33], [8.2, 32.4], [12, 32], [15, 31.4]], nF: 3.6, nR: 4, LF: 8, LR: 6,
      W: [[2.4, -0.7], [4.4, -0.1], [8, 0.1], [11, 0.1], [14, 0]], shoulder: 0.25, cr: [[-33, 12.4], [0, 11.9], [33, 9.8]], T: [[-33, 14.9], [-20, 15], [0, 14.4], [12, 13.9], [24, 12.6], [31, 11.4], [33, 11]], roll: 0.6, crown: 0.8, flare: 1.7,
      GF: [[12.6, 16.4], [14.6, 13.8], [19, 8], [22.8, 3]], GR: [[12.6, 25.6], [15, 23.4], [19, 19], [22.4, 15.2]], GW: [[12.6, 12.9], [14.8, 12.6], [19, 11.5], [22.8, 10.2]], nG: 3.6, LGF: 4.5, LGR: 4,
      roof: [[-15, 21.9], [-6, 22.6], [2, 22.2]], rcrown: 0.6, cowl: 13, boot: -22,
    },
    cells: cells(1.8, 24), tyre: 4.8, rim: 'rx', wheel: { lip: '#e9ecef', dish: 0.25, dish2: 0.4 }, armAt: [-3.4, 14.6, 13],
    paint(T) {
      const { s, C, pen, base, mesh, screen, pillarX, cx, PI } = T, c = C.corolla, pink = '#ff2f8e';
      T.rim('rx', 0, g => { T.disc(g, 60, '#141416'); T.disc(g, 44, '#f3f3ef'); for (let k = 0; k < 8; k++) { g.save(); g.rotate(k / 8 * 2 * PI); g.beginPath(); g.moveTo(22, -5); g.lineTo(37, -9); g.lineTo(37, 9); g.lineTo(22, 5); g.closePath(); g.fillStyle = '#1a1a1d'; g.fill(); g.restore(); } T.lipRing(g, 53, 14, T.metal(g, '#f6f8fa', '#8b9198')); T.nuts(g, 16, 46, 1.6, '#55595e'); T.disc(g, 15, '#e4e4de'); T.nuts(g, 4, 10, 2.6, '#333'); T.disc(g, 6, pink); });
      const band = p => { p.fill([[-40, 2], [40, 2], [40, 5.2], [-40, 5.2]], '#141518'); };
      c.side.draw(p => {
        base(p, s, 6); band(p);
        p.fill([[34, 7.4], [-6, 7.4], [-13, 11.2], [-34, 11.2], [-34, 8.4], [-15, 8.4], [-7.4, 5.4], [34, 5.4]], '#141518'); p.fill([[34, 8.3], [-5.6, 8.3], [-12.4, 12], [-34, 12], [-34, 11.5], [-12.8, 11.5], [-6, 7.8], [34, 7.8]], pink);   // the stripe, stepping up over the back wheel
        for (const w of [s.wheel.f, s.wheel.r]) { p.ring(w, s.wheel.R, 7.4, '#17181b', 2); for (let k = 0; k <= 8; k++) { const a = PI * k / 8; p.oval(w + Math.cos(a) * 7.8, s.wheel.R + Math.sin(a) * 7.8, 0.22, 0.22, '#c9ced3'); } }   // riveted-on arches
        p.gap([[10.6, 14.4], [10.8, 11], [10.4, 7], [9.8, 4]]); p.gap([[-6.6, 14.6], [-6.7, 9], [-6.6, 4]]); p.gap([[9.8, 4], [-6.6, 4]]); p.gap([[-22, 15.2], [-28, 14.2], [-34, 14.1]]);
        p.oval(-4, 12.8, 1.8, 0.65, 'rgba(0,0,0,.5)'); p.line([[34, 9.6], [10, 10.6], [-34, 11.3]], 'rgba(255,255,255,.12)', 0.25);
        const F = y => pillarX(s, y, 0.72), top = x => s.roof(x) - 0.9;
        p.glass([[F(15.4) - 0.5, 15.4, 0.3], [F(21.2) - 0.7, 21.3, 0.8], [-5.8, top(-5.8), 0.3], [-5.8, 15.5, 0.3]], 0.4, 0.7); p.glass([[-7.4, 15.5, 0.3], [-7.4, top(-7.4), 0.3], [-12, top(-12) - 0.2, 0.8], [-17.8, 15.8, 0.4]], 0.4, 0.7);
        for (let i = 0; i < 4; i++) p.line([[-19.2 - i * 0.9, 16.2], [-16.8 - i * 0.6, 18.4]], '#141518', 0.35);
        p.tail([[-29.4, 11.9, 0.3], [-34, 11.9], [-34, 8.6], [-29.4, 8.6, 0.3]], 0.3); p.fill([[29.6, 9.9], [34, 9.7], [34, 7.6], [29.6, 7.6]], '#e58a1c', 0.2);
        p.fill([[-24.4, 12.6], [-22.6, 12.6], [-22.6, 14], [-24.4, 14]], '#c8ced4', 0.6);
      });
      c.front.draw(p => {
        base(p, s, 5); band(p); p.fill([[-9, 2.6], [10, 2.6, 0.6], [9.4, 5, 0.6], [-9, 5]], '#060607', 0.4); mesh(p, -1, 2.7, 9.2, 4.9); p.rect(-1, 5.4, 16, 5.9, pink);
        p.fill([[-9, 7.2], [16, 7.2], [16, 10.3], [-9, 10.3]], '#101113', 0.2); mesh(p, -1, 7.5, 5.6, 10, 0.7); p.fill([[6, 7.5], [13, 7.5], [13, 10], [6, 10]], '#e6edf0', 0.25); p.oval(9.5, 8.75, 1.5, 1.1, '#fff'); p.rect(9.4, 7.5, 9.6, 10, '#4b5157'); p.rect(13.3, 7.5, 16, 10, '#e58a1c');
        p.rect(-1, 12.6, 16, 15, '#0c0d10'); p.glass(screen(s, 14.9, 21.6, 0.87), 0.8, 0.8);
        cx.globalCompositeOperation = 'source-over'; p.rect(-1, 19.7, 10.4, 21.6, pink);                                        // sun strip (its lettering is a card)
        p.line([[-1, 15.2], [5, 15.6], [9, 16.2]], '#08080a', 0.36);
      });
      c.rear.draw(p => {
        base(p, s, 5); band(p); p.rect(-1, 5.6, 16, 8, '#17181b'); p.gap([[-1, 8.2], [16, 8.2]]);
        p.fill([[-9, 8.6], [16, 8.6], [16, 12], [-9, 12]], '#101113', 0.2); p.tail([[5.4, 8.9, 0.2], [5.4, 11.7, 0.2], [16, 11.7], [16, 8.9]], 0.2, () => { p.rect(5.4, 8.8, 7.2, 11.8, '#d9cfca'); p.rect(11.6, 8.8, 16, 11.8, '#d98018'); p.rect(7.2, 10.2, 11.6, 10.4, '#30080a'); });
        p.rect(-1, 12.5, 16, 12.9, pink); p.gap([[-1, 12.2], [16, 12.2]]); p.glass(screen(s, 15.6, 21.4, 0.86), 0.8, 0.8);
      });
      sign(T, 'strip', 'e', (g, w, h) => { g.fillStyle = pink; g.fillRect(0, 0, w, h); write(g, 'MAMMY KNOWS', w / 2, h / 2 + 3, 58, '#fff', undefined, w - 10); });
      sign(T, 'side', 'f', (g, w, h) => { g.fillStyle = '#a6e000'; g.fillRect(0, 0, w, h); write(g, 'SIDEWAYS', w / 2, h / 2 + 4, 62, '#141518', 'italic 62px Impact, "Arial Black", sans-serif', w - 14); });
      sign(T, 'boot', 'g', (g, w, h) => { g.fillStyle = '#101113'; g.fillRect(0, 0, w, h); write(g, 'IF YOU CAN READ THIS', w / 2, 32, 30, '#a6e000', undefined, w - 12); write(g, "I'VE SPUN", w / 2, 76, 46, '#ffffff', undefined, w - 12); });
      plate(T, '86-DL-8686', true);
    },
    make(K, lo, T) {
      const { s, tub, house, place, box, rbox, ball, bar, tube, card, P, PI, THREE, lerp } = T, S = matt(T, K), blk = '#17181b', Rb = (a, b, c, r) => lo ? box(a, b, c) : rbox(a, b, c, r); tub(K, s, lo); house(K, s, lo);
      if (!lo) { T.mirrorPod(K, 10, 15.9, 14.4, blk, 0.95); T.handle(K, -4, 12.9, s.HW + 0.1, blk, 0); S(place(rbox(3.2, 2.6, 0.7, 0.3), -29.4, 16, 10.6, 0, 0, 0.25), blk, { g: 0.5 }); for (const [z, y] of [[4.2, 6.6]]) { S(place(tube(1.9, 1.9, 1.2, 16).rotateZ(PI / 2), 33.6, y, z), '#1a1b1e', { g: 0.5 }); S(place(ball(12, 5), 34.1, y, z, 0, 0, 0, 0.7, 1.75, 1.75), '#ffd21f', { g: 1.3 }); } }
      K.mirror();
      S(place(Rb(6.4, 0.9, 27, 0.42), -30.6, 17.6, 0, 0, 0, -0.2), s.paint, { g: 1, m: 0.2 }); S(place(Rb(1, 2.2, 27.4, 0.4), -33.6, 18.4, 0, 0, 0, 0.1), '#ff2f8e', { g: 0.8 });   // a tail you could serve tea on
      // black slats down the back window
      { const n = lo ? 3 : 6; for (let i = 0; i < n; i++) { const y = lerp(16.2, 21.4, (i + 0.5) / n); S(place(box(2.6, 0.26, (s.GW(y) * 0.84) * 2), -s.GR(y) - 0.75, y + 0.55, 0, 0, 0, 0.12), '#0d0e10', { g: 0.4 }); } for (const k of [-1, 1]) S(bar([-s.GR(16) - 1.1, 16.8, k * 7], [-s.GR(21.6) - 1.1, 22.3, k * 6.4], 0.24, 0.24, 4), '#0d0e10', { g: 0.4 }); }
      // the scoop: cut straight through the bonnet, with something breathing in it
      { const g = Rb(11, 3.6, 9.4, 1), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i); p.setY(i, p.getY(i) * (x > 0 ? 1 : lerp(1, 0.25, -x / 5.5)) + (x < 0 ? x * 0.12 : 0)); } g.computeVertexNormals(); S(place(g, 20.4, 14.1, 0, 0, 0, -0.1), s.paint, { g: 1, m: 0.2 }); S(place(Rb(0.5, 2.3, 7.8, 0.24), 25.8, 13.7, 0, 0, 0, -0.1), '#050506', { g: 0 }); if (!lo) for (const k of [-1, 1]) S(place(tube(0.9, 0.9, 0.5, 10).rotateZ(PI / 2), 26, 13.7, k * 2), '#c9ced3', { g: 1.2 }); }
      S(place(Rb(4, 0.7, 22, 0.3), 31.4, 2.5, 0), blk, { g: 0.4 });                                                       // chin
      for (const k of [-1, 1]) { const z = -8 + k * 1.75; S(place(tube(1.45, 1.45, 4.4, lo ? 6 : 14, true).rotateZ(PI / 2), -33.4, 3.7, z), '#d5dade', { g: 1.4, m: 0.4 }); S(place(new THREE.CircleGeometry(1.3, lo ? 6 : 14), -35.2, 3.7, z, 0, -PI / 2), '#050505', { g: 0 }); }
      for (const k of [-1, 1]) card(K, P.side, 11, 3.7, 1.6, 10.5, k * (s.HW + 0.24), k > 0 ? 0 : PI, 0, 0.8);
      card(K, P.strip, 15, 1.8, s.GF(20.7) + 0.5, 20.75, 0, PI / 2, -0.92, 0.6); card(K, P.boot, 7.6, 3.1, -32.62, 10.3, 0, -PI / 2, 0, 0.5); plates(T, K, 33.2, 4, -33.24, 6.7, 0, 8.4); if (lo) return true;
      K.put(bar([-14, 22.4, 8], [-21, 32, 8], 0.13, 0.07, 5), '#111113'); S(place(ball(6, 5), -21, 32, 8, 0, 0, 0, 0.6, 0.6, 0.6), '#ff2f8e');
      T.cabin(K, s, { seat: 10.6, x: -3.6, z: 6, dash: 9.4, back: -17, rear: -14.6, shelf: 6, shelfW: 20, cloth: '#7a1238', nohead: true, who: T.people.dezzie });
      for (const [y, z] of [[17, 1], [17, -1]]) S(place(ball(8, 6), 8.4, y + 1.6, z * 0.8, 0, 0, 0, 0.8, 0.8, 0.8), '#ffffff');   // furry dice
      return true;
    },
  },
  // ---------------------------------------------------------------- the farm 4x4: flat panels, no shine left, and half a field on it
  landy: {
    shape: {
      paint: '#5f7a56', top: '#e2dcc6', metal: 0, x0: 30.5, wheel: { f: 19.4, r: -16.6, R: 7.2, z: 12.4 }, AR: 8.5, sill: 7.1, HW: 13.9,
      F: [[6, 30], [7.6, 30.5], [18, 30.5], [19.4, 30.2]], R: [[6, 30.3], [8, 30.5], [20, 30.5], [21, 30.4]], nF: 6, nR: 8, LF: 3.4, LR: 3,
      W: [[6, 0], [14, 0.1], [20, 0]], shoulder: 0.02, cr: [[-31, 14], [31, 14]], T: [[-31, 20.4], [7, 20.4], [11, 19.9], [31, 19.2]], roll: 0.35, crown: 0.25, flare: 0.9,
      GF: [[17, 12], [20.6, 10.6], [31, 7]], GR: [[17, 30.4], [31.6, 29.4]], GW: [[17, 13.75], [20.6, 13.6], [31, 12.2]], nG: 7, LGF: 2.4, LGR: 2.4, roof: [[-30, 30.6], [-10, 31], [7, 30.7]], rcrown: 0.7, crownX: 28.1, cowl: 60, boot: -60,
    },
    cells: cells(5.6, 32), tyre: 5, rim: 'rx', wheel: { lip: '#a59a80', dish: 0.55, dish2: 0.75, rim: 0.62 }, armAt: [-1, 21, 13.2],
    paint(T) {
      const { s, C, pen, base, mesh, screen, pillarX, cx } = T, c = C.landy, cream = '#ddd6bd', M = '80,62,45';
      steel(T, '#d8d0b6', '#a69c80', g => { const R = rand(31); for (let i = 0; i < 90; i++) { const a = R() * 7, d = R() * 62; g.beginPath(); g.arc(Math.cos(a) * d, Math.sin(a) * d, 1 + R() * 6, 0, 7); g.fillStyle = `rgba(${M},.5)`; g.fill(); } });
      c.side.draw(p => {
        base(p, s, 10); p.rect(-40, 20.5, 40, 40, cream); p.rect(-40, 20.2, 9, 20.6, 'rgba(20,24,18,.8)'); p.rect(-40, 29.6, 40, 29.85, 'rgba(60,54,40,.6)');
        p.gap([[9.2, 30], [9.2, 20], [9.2, 8]]); p.gap([[-6.4, 30], [-6.4, 20], [-6.4, 8]]); p.gap([[9.2, 8.2], [-6.4, 8.2]]); p.gap([[10.4, 19.6], [10.4, 8]]); p.line([[-30, 14.8], [9, 14.8]], 'rgba(0,0,0,.25)', 0.3);
        for (let x = -29; x < 9; x += 2.4) p.oval(x, 19.4, 0.2, 0.2, 'rgba(20,24,18,.7)');                                        // rivets
        for (const y of [18, 10]) p.fill([[8.4, y], [11, y], [11, y + 0.9], [8.4, y + 0.9]], '#2c3128', 0.2); p.fill([[-5.6, 17], [-3, 17], [-3, 18], [-5.6, 18]], '#17191a', 0.3);
        p.fill([[12.6, 14.4], [16.4, 14.4], [16.4, 17.4], [12.6, 17.4]], '#22261f', 0.3); for (let y = 14.8; y < 17.2; y += 0.6) p.rect(12.9, y, 16.1, y + 0.25, '#58604f');
        const F = y => pillarX(s, y, 0.9);
        p.glass([[F(21.6) - 0.8, 21.6, 0.3], [F(28.6) - 0.8, 28.6, 0.4], [-5.4, 28.8, 0.4], [-5.4, 21.6, 0.3]], 0.3, 0.8); p.rect(1.4, 21.4, 1.9, 28.8, '#17191a');
        p.glass([[-9.4, 22.6, 0.8], [-9.4, 28, 0.8], [-26, 28, 0.8], [-26, 22.6, 0.8]], 0.8, 0.9); p.rect(-17.9, 22.4, -17.5, 28.2, '#17191a');
        p.oval(27.6, 16.8, 0.8, 0.8, '#e58a1c');
        mud(T, 71, M, 19, 330, [[19.4, 8.2], [-16.6, 8.2]], 1.1); mud(T, 72, M, 15, 0); rust(T, -27, 8.6, 2, 0.7, 73); rust(T, 9.4, 8.8, 1.4, 0.8, 75);
      });
      c.front.draw(p => {
        base(p, s, 10); p.fill([[-9, 8.6], [8.2, 8.6, 0.4], [8.2, 18, 0.4], [-9, 18]], '#191c18', 0.3); for (let y = 9; y < 17.8; y += 0.75) p.rect(-1, y, 7.8, y + 0.28, '#6d7365'); for (let x = 0; x < 8; x += 1.5) p.rect(x, 8.8, x + 0.14, 17.8, '#6d7365');
        p.ring(10.9, 14.6, 2.3, '#30362c', 0.6); p.lamp(10.9, 14.6, 1.8); p.oval(10.9, 14.6, 1.5, 1.5, '#e9f0f2'); p.oval(10.4, 15.1, 0.8, 0.7, '#fff'); p.oval(10.9, 10.8, 0.95, 0.95, '#e58a1c'); p.oval(8.9, 18.6, 0.2, 0.2, '#222');
        p.rect(-1, 20.4, 16, 40, cream); p.rect(-1, 19.4, 16, 21.4, '#5f7a56'); p.glass([[0.4, 21.9, 0.4], [0.4, 28.9, 0.4], [10.9, 28.9, 0.5], [11.7, 21.9, 0.5]], 0.4, 0.9); p.line([[2, 22.2], [8.4, 23.4]], '#08080a', 0.34); mud(T, 81, M, 17, 60, [[12, 6]], 0.8);
      });
      c.rear.draw(p => {
        base(p, s, 10); p.rect(-1, 20.5, 16, 40, cream); p.gap([[8.8, 8], [8.8, 29.6]]); p.gap([[-1, 29.6], [8.8, 29.6]]); p.rect(-1, 20.2, 16, 20.6, 'rgba(20,24,18,.8)'); p.glass([[-9, 22.4], [7.8, 22.4, 0.7], [7.5, 28.4, 0.7], [-9, 28.4]], 0.6, 0.9);
        for (const y of [10, 17, 27]) p.fill([[8.4, y], [10.4, y], [10.4, y + 0.9], [8.4, y + 0.9]], '#2c3128', 0.2);
        mud(T, 91, M, 22, 160, [[6, 5], [12, 5]], 0.9);
        p.tail([[10.2, 13, 1.1], [10.2, 15.6, 1.1], [12.8, 15.6, 1.1], [12.8, 13, 1.1]], 1.25); p.oval(11.5, 17.4, 1.15, 1.15, '#201408'); p.oval(11.5, 17.4, 0.95, 0.95, '#e58a1c');
      });
      sign(T, 'back', 'a', (g, w, h) => { g.fillStyle = '#ddd6bd'; g.fillRect(0, 0, w, h); write(g, 'EWES ON BOARD', w / 2, h / 2 + 3, 54, '#1c2119', undefined, w - 16); });
      plate(T, '79-IH-4X4', true);
    },
    make(K, lo, T) {
      const { s, tub, house, place, box, rbox, ball, bar, tube, card, P, PI, THREE } = T, S = matt(T, K), iron = '#34373a', galv = '#7d827e', Rb = (a, b, c, r) => lo ? box(a, b, c) : rbox(a, b, c, r); tub(K, s, lo); if (!lo) K.solid = -0.25; house(K, s, lo); K.solid = lo ? 1 : 0;
      if (!lo) { S(bar([10.4, 21, 13.4], [11.6, 22.4, 16.6], 0.25), iron); S(place(rbox(0.8, 3.6, 2.8, 0.35), 11.6, 23.6, 17, 0, 0.2), '#17181a', { g: 0.4 }); S(place(new THREE.PlaneGeometry(2.3, 3), 11.15, 23.6, 16.95, 0, -PI / 2 + 0.2), '#8fa9bd', { g: 1.5 });
        S(place(box(0.5, 6, 5.4), -26.2, 6.4, 12.4), '#141516'); S(bar([-31, 6.8, 9], [-33.6, 6.8, 9], 0.7), iron); for (const x of [-26, -14, -2]) S(place(rbox(1.2, 0.5, 1.6, 0.2), x, 31.3, 11.6), galv); }
      S(place(Rb(17.6, 0.9, 4, 0.4), 0.8, 7, 13.4), iron, { g: 0.2 });                                                       // side step
      K.mirror();
      S(place(Rb(19.4, 2.8, 17.6, 0.7), 20.4, 19.8, 0, 0, 0, -0.045), s.paint, { g: 0.5 }); S(place(Rb(2.2, 2.6, 28, 0.5), 31, 9.2, 0), galv, { g: 0.6 }); S(place(Rb(2, 2.4, 27, 0.4), -30.8, 7.4, 0), galv, { g: 0.5 });
      for (const x of [s.wheel.f, s.wheel.r]) S(bar([x, 7, -10], [x, 7, 10], 1, 1, lo ? 4 : 8), iron); S(place(ball(8, 6), s.wheel.r, 7, 0, 0, 0, 0, 2.6, 2.6, 2.6), iron);
      { // the spare, on the back door
        const w = T.wheel(7, 4.4, P.rx, lo ? { lo: true, n: 12 } : { lip: '#a59a80', dish: 0.55, dish2: 0.75, rim: 0.62 }), a = K.at; for (let i = 0; i < w.at; i++) { const q = i * 3; K.p.push(-33 - w.p[q + 2], 17 + w.p[q + 1], w.p[q] ); K.n.push(-w.n[q + 2], w.n[q + 1], w.n[q]); K.t.push(w.t[i * 2], w.t[i * 2 + 1]); K.c.push(w.c[q], w.c[q + 1], w.c[q + 2]); K.m.push(w.m[q], w.m[q + 1], K.solid); } }
      S(bar([12, 14, 14.6], [12, 30, 14.4], 0.85, 0.85, lo ? 5 : 9), '#17181a', { g: 0.3 }); S(place(Rb(2.4, 3.2, 2.4, 0.7), 12.3, 31, 14.4), '#17181a', { g: 0.3 });   // breathing pipe, for the ford
      card(K, P.back, 9.6, 1.9, -33.0, 30.6, 0, -PI / 2, 0, 0.1); card(K, P.plate, 7, 1.5, -31.9, 7.6, -9.4, -PI / 2, 0, 0.3); card(K, P.plate, 8.6, 1.84, 32.15, 9.2, 0, PI / 2, 0, 0.3); if (lo) return true;
      K.put(bar([8, 20.4, -12], [6, 38, -12], 0.14, 0.08, 5), '#111113');
      { // blue rope and fence stakes on the roof
        for (let i = 0; i < 3; i++) S(place(new THREE.TorusGeometry(4 - i * 0.35, 0.65, 6, 20).rotateX(PI / 2), -19, 32.5 + i * 0.9, -4.6 + i * 0.3), '#2f7fd0'); for (let i = 0; i < 5; i++) S(bar([-27, 32.7 + (i > 2 ? 1.4 : 0), 5 + (i % 3) * 1.8 + (i > 2 ? 0.9 : 0)], [4, 32.7 + (i > 2 ? 1.4 : 0), 5 + (i % 3) * 1.8 + (i > 2 ? 0.9 : 0)], 0.8, 0.8, 6), ['#9a7a4e', '#87683f', '#a98a5c'][i % 3]); }
      S(place(box(24, 0.4, 24), -18, 13, 0), '#1c1e1c'); T.cabin(K, s, { seat: 18, x: -1.6, z: 6.2, dash: 8, back: -7, cloth: '#3b3a34', who: T.people.dezzie });
      for (const [x, z, y, t] of [[-24.4, -4.6, 24.6, 0.25], [-23, 4.4, 23.6, -0.3]]) {   // two ewes looking out the back
        S(place(ball(10, 7), x + 7.6, y - 5, z, 0, 0, 0, 7.4, 5, 4), '#e6dfcd'); S(place(ball(9, 6), x + 2, y - 1, z, 0, 0, 0, 2.6, 3.4, 2.6), '#e6dfcd'); S(place(ball(9, 6), x + 0.7, y + 2, z, 0, 0, 0, 1.6, 1.2, 1.7), '#f3eee0'); S(place(ball(10, 7), x - 0.6, y, z + t, 0, t, 0.35, 1.7, 2.7, 1.45), '#1d1918');
        for (const k of [-1, 1]) { S(place(ball(7, 4), x + 0.4, y + 1.2, z + k * 2.6, k * 0.35, 0, 0, 0.5, 0.6, 1.6), '#1d1918'); S(place(ball(6, 4), x - 1.7, y + 1, z + t + k * 1.1, 0, 0, 0, 0.5, 0.5, 0.5), '#f6e9a8'); S(place(ball(4, 3), x - 2.1, y + 1, z + t + k * 1.1, 0, 0, 0, 0.18, 0.2, 0.4), '#111'); } }
      return true;
    },
  },
  // ---------------------------------------------------------------- the ice cream van: icing running down the sides and the biggest cone in Ulster
  icecream: {
    shape: {
      paint: '#ff8fbd', top: '#ff6fa8', metal: 0, x0: 37, wheel: { f: 23.4, r: -21, R: 5.8, z: 12.6 }, AR: 6.8, sill: 3.4, HW: 15.1,
      F: [[3, 34.6], [4.6, 36.4], [8, 37], [11.5, 36.6], [14.5, 35]], R: [[3, 36.4], [5, 37], [9, 37], [10, 36.6], [18, 36.5]], nF: 2.4, nR: 4, LF: 13, LR: 4,
      W: [[3, -1], [5, -0.3], [9, 0], [14, 0.1], [17, 0]], shoulder: 0.03, cr: [[-37, 13.6], [37, 13]], T: [[-37, 16.8], [10, 16.8], [18, 16.6], [26, 15.8], [32, 14.4], [35, 13.2], [37, 13]], roll: 0.05, crown: 1.9, flare: 0.5,
      GF: [[13, 27.6], [16.6, 25.2], [24, 19.6], [33.6, 14.6]], GR: [[13, 36.5], [33.6, 36.1]], GW: [[13, 15.15], [17, 15.1], [33.6, 14.7]], nG: 3.6, LGF: 6.5, LGR: 3.4, roof: [[-36, 33.2], [-10, 33.6], [14, 33.2]], rcrown: 0.8, crownX: 34.4, cowl: 24, boot: -60,
    },
    cells: cells(2.4, 37.5), tyre: 4, rim: 'rx', wheel: { lip: '#f2f2f2', dish: 0.8, dish2: 1 }, armAt: [6, 17.6, 14.8],
    paint(T) {
      const { s, C, P, pen, base, mesh, screen, pillarX, cx, PI } = T, c = C.icecream, cream = '#fff1d2', pink = '#ff6fa8', mint = '#6fd6c0', SPR = ['#ffffff', '#ffe14d', '#53c7f0', '#7a4bd0', '#6be08a'];
      T.rim('rx', 0, g => { T.disc(g, 62, '#f7f7f4'); T.disc(g, 44, pink); T.lipRing(g, 44, 3, '#fff'); for (let k = 0; k < 6; k++) { g.save(); g.rotate(k / 6 * 2 * PI); g.beginPath(); g.ellipse(26, 0, 14, 5, 0, 0, 7); g.fillStyle = '#fff1d2'; g.fill(); g.restore(); } T.disc(g, 12, '#e02846'); });
      // icing: runs down from the roof's edge in drips of different lengths, with sprinkles in it
      const icing = (x0, x1, seed, top) => { const R = rand(seed), D = []; for (let x = x0; x < x1;) { const w = 2.1 + R() * 1.5; D.push([x, w, 1.6 + R() * R() * 5.2]); x += w; }
        for (const [o, col] of [[-0.35, 'rgba(150,70,60,.28)'], [0, pink]]) { cx.fillStyle = col; cx.fillRect(x0, 30.6 + o, x1 - x0, 10); for (const [x, w, l] of D) { cx.beginPath(); cx.moveTo(x - 0.4, 31.4); cx.quadraticCurveTo(x, 30.6 + o, x + 0.1, 30.2 + o); cx.lineTo(x + 0.1, 30.8 - l + o); cx.arc(x + w / 2, 30.8 - l + o, w / 2 - 0.12, PI, 2 * PI); cx.lineTo(x + w - 0.1, 30.2 + o); cx.quadraticCurveTo(x + w, 30.6 + o, x + w + 0.4, 31.4); cx.fill(); } }
        for (const [x, w, l] of D) { cx.fillStyle = 'rgba(255,255,255,.5)'; cx.beginPath(); cx.ellipse(x + w * 0.32, 31 - l, 0.2, 0.7, 0, 0, 7); cx.fill(); }
        for (let i = 0; i < (x1 - x0) * 1.3; i++) { cx.save(); cx.translate(x0 + R() * (x1 - x0), 30.4 + R() * 3.4); cx.rotate(R() * 3); cx.fillStyle = SPR[i % 5]; cx.fillRect(-0.55, -0.16, 1.1, 0.32); cx.restore(); } };
      const body = p => { base(p, s); p.rect(-50, 16.4, 50, 50, cream); p.rect(-50, 15.6, 50, 16.7, mint); p.rect(-50, 15.35, 50, 15.6, '#fff'); };
      c.side.draw(p => {
        body(p); p.fill([[13.4, 3], [13.4, 4.8], [-14, 4.8], [-14, 3]], '#e9e6e0'); for (let x = -36; x < 14; x += 4) p.oval(x + 1, 10.2, 0.9, 0.9, 'rgba(255,255,255,.55)');
        p.gap([[17.4, 16.6], [17.2, 14], [16, 11], [15.4, 5]]); p.gap([[3.4, 29], [3.4, 17], [3.4, 5]]); p.gap([[15.4, 5], [3.4, 5]]); p.oval(6, 14.2, 1.7, 0.65, 'rgba(90,20,50,.45)');
        const F = y => pillarX(s, y, 0.66); p.glass([[F(17.6) - 0.7, 17.6, 0.5], [F(27) - 0.7, 27.4, 1.6], [4.8, 27.6, 0.8], [4.8, 17.6, 0.5]], 0.6, 0.8);
        icing(-38, 38, 101); p.tail([[-35.2, 14.6, 0.4], [-38, 14.6], [-38, 8.6], [-35.2, 8.6, 0.4]], 0.4);
        p.fill([[-34, 3], [-38, 3], [-38, 7.6], [-34, 7.6]], '#e9e6e0', 0.3); p.oval(29.4, 9, 0.8, 0.6, '#e58a1c');
      });
      c.front.draw(p => {
        body(p); p.fill([[-9, 2], [16, 2], [16, 6.6], [-9, 6.6]], '#e9e6e0', 0.4); p.rect(-1, 4.2, 16, 4.5, 'rgba(0,0,0,.2)');
        p.fill([[-9, 7.8], [4.6, 7.8, 2], [6.2, 11.2, 1.2], [-9, 11.2]], '#3a1a28', 0.6); for (let x = 0.4; x < 6; x += 1.3) p.rect(x, 7.9, x + 0.6, 11, '#fff4f8'); p.edge([[-9, 7.8], [4.6, 7.8, 2], [6.2, 11.2, 1.2], [-9, 11.2]], '#e4e8ea', 0.4, 0.8);   // a grin
        p.oval(10.4, 10, 2.4, 2.4, '#e4e8ea'); p.lamp(10.4, 10, 1.75); p.oval(10.4, 10, 1.6, 1.6, '#eef4f6'); p.oval(10, 10.5, 0.9, 0.8, '#fff');
        p.rect(-1, 14.4, 16, 17.2, cream); p.glass(screen(s, 17, 28.6, 0.86), 1.2, 0.9); p.line([[-1, 17.3], [6, 17.7], [11, 18.6]], '#08080a', 0.4); icing(-1, 17, 131);
      });
      c.rear.draw(p => {
        body(p); p.rect(-1, 2, 16, 7.6, '#e9e6e0'); p.rect(-1, 4.8, 16, 5.1, 'rgba(0,0,0,.2)'); p.gap([[-1, 8.2], [12, 8.2]]); p.gap([[12, 8.2], [12, 29]]);
        p.glass([[-9, 23], [7.4, 23, 0.8], [7.4, 27.4, 0.8], [-9, 27.4]], 0.8, 0.8); icing(-1, 17, 151);
        p.tail([[12.7, 8.6, 0.4], [12.7, 14.6, 0.4], [16, 14.6], [16, 8.6]], 0.4, () => { p.rect(12, 12.8, 16, 15, '#d98018'); p.rect(12, 8.4, 16, 9.8, '#d9cfca'); });
      });
      sign(T, 'mind', 'a', (g, w, h) => { g.fillStyle = '#ffd400'; g.fillRect(0, 0, w, h); g.strokeStyle = '#111'; g.lineWidth = 7; g.strokeRect(7, 7, w - 14, h - 14); write(g, 'MIND THAT CHILD!', w / 2, 42, 42, '#111', undefined, w - 34); write(g, "(he's 84)", w / 2, 87, 32, '#c01828', undefined, w - 40); });
      sign(T, 'name', 'b', (g, w, h) => { g.fillStyle = mint; g.fillRect(0, 0, w, h); g.strokeStyle = '#fff'; g.lineWidth = 6; g.strokeRect(5, 5, w - 10, h - 10); g.lineJoin = 'round'; g.font = 'italic 58px Impact, "Arial Black", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.strokeStyle = '#fff'; g.lineWidth = 9; g.strokeText('MISTER DRIZZLE', w / 2, 46, w - 40); write(g, 'MISTER DRIZZLE', w / 2, 46, 58, '#d41e63', 'italic 58px Impact, "Arial Black", sans-serif', w - 40); write(g, 'ICES · whatever the weather', w / 2, 94, 24, '#17443c', 'bold 24px ' + T.F1, w - 40); });
      sign(T, 'hatch', 'c', (g, w, h) => {   // the lit inside: shelves, jars, cones, the machine
        const G = g.createLinearGradient(0, 0, 0, h); G.addColorStop(0, '#fff3c4'); G.addColorStop(1, '#e8b768'); g.fillStyle = G; g.fillRect(0, 0, w, h); g.fillStyle = '#c98f4e'; g.fillRect(0, 48, w, 5); g.fillRect(0, 90, w, 4);
        for (let i = 0; i < 10; i++) { const x = 12 + i * 20; g.fillStyle = [...SPR, '#e0413a'][i % 6]; g.fillRect(x, 24, 14, 24); g.fillStyle = 'rgba(255,255,255,.55)'; g.fillRect(x + 2, 26, 3, 19); g.fillStyle = '#8a5a34'; g.fillRect(x - 1, 20, 16, 5); }
        for (let i = 0; i < 8; i++) { const x = 20 + i * 24; g.fillStyle = '#d9954a'; g.beginPath(); g.moveTo(x - 8, 66); g.lineTo(x + 8, 66); g.lineTo(x, 90); g.fill(); g.fillStyle = i % 3 ? '#fffaf0' : '#ff9ec4'; g.beginPath(); g.arc(x, 62, 8, 0, 7); g.fill(); }
        g.fillStyle = '#c9d0d6'; g.fillRect(230, 18, 90, 100); g.fillStyle = '#eef2f5'; g.fillRect(236, 24, 78, 30); g.fillStyle = '#333'; for (const x of [252, 274, 296]) { g.fillRect(x, 56, 6, 18); g.fillStyle = '#e02846'; g.fillRect(x - 3, 50, 12, 8); g.fillStyle = '#333'; }
        const E = g.createLinearGradient(0, 0, 0, 26); E.addColorStop(0, 'rgba(50,20,10,.75)'); E.addColorStop(1, 'rgba(50,20,10,0)'); g.fillStyle = E; g.fillRect(0, 0, w, 26); });
      sign(T, 'menu', 'd', (g, w, h) => { g.fillStyle = '#fffdf6'; g.fillRect(0, 0, w, h); g.strokeStyle = pink; g.lineWidth = 6; g.strokeRect(3, 3, w - 6, h - 6); ['CONE  €2', 'WITH A STICK OF CHOCOLATE  €3', 'DROPPED ONE  still €2'].forEach((t, i) => write(g, t, w / 2, 27 + i * 32, 25, i === 2 ? '#c01828' : '#3a2530', 'bold 25px ' + T.F1, w - 30)); });
      P.waffle = T.px(770, 364, 128, 128); P.waffle.raw((g, w, h) => { g.fillStyle = '#dc9544'; g.fillRect(0, 0, w, h); for (let i = -128; i < 256; i += 21.33) for (const k of [1, -1]) for (const [o, col, lw] of [[2.5, '#8a4d18', 5], [0, '#f4bd6c', 4]]) { g.strokeStyle = col; g.lineWidth = lw; g.beginPath(); g.moveTo(i + o, k > 0 ? 0 : 128); g.lineTo(i + 128 + o, k > 0 ? 128 : 0); g.stroke(); } });
      P.stripe = T.px(904, 364, 112, 64); P.stripe.raw((g, w, h) => { for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? '#fff' : '#ff4f93'; g.fillRect(i * 14, 0, 14, h); } });
      plate(T, '99-DL-9999');
    },
    make(K, lo, T) {
      const { s, tub, house, place, box, rbox, ball, bar, tube, card, P, PI, THREE, V3 } = T, S = matt(T, K), Rb = (a, b, c, r) => lo ? box(a, b, c) : rbox(a, b, c, r); tub(K, s, lo); house(K, s, lo);
      if (!lo) { T.mirrorPod(K, 18, 18.6, 16.6, '#ffffff', 1.1); T.handle(K, 6, 14.4, s.HW + 0.1, '#eef0f2', 0.3); }
      K.mirror();
      { // THE cone. It leans back a little, the way it was bolted on
        const N = lo ? 8 : 24, X = -13, lean = new THREE.Matrix4().makeTranslation(X, 34, 0).multiply(new THREE.Matrix4().makeRotationZ(0.13)), at = (g, c, o) => S(g.applyMatrix4(lean), c, o);
        const g = tube(2.3, 7, 12, N, true), a0 = g.attributes.uv.clone(), gi = g.toNonIndexed(), u = gi.attributes.uv; let i = 0;
        at(place(tube(5, 4.2, 2.6, N), 0, 0.8, 0), '#ffffff', { g: 0.6 });
        gi.translate(0, 7.4, 0).applyMatrix4(lean); S(gi, '#fff', { g: 0.25, uv: () => { const r = P.waffle.uv((u.getX(i) * 4 % 1.0001) * 126 + 1, u.getY(i) * 126 + 1); i++; return r; } });
        at(place(new THREE.TorusGeometry(7, 0.8, lo ? 4 : 8, N).rotateX(PI / 2), 0, 13.3, 0), '#c97f34', { g: 0.25 });
        // the whip: one curve going round and in, so it reads as a swirl and not as a stack of tyres
        const turns = 3.1, M = lo ? 26 : 76, ring = lo ? 5 : 8, pos = []; for (let k = 0; k <= M; k++) { const t = k / M, a = t * turns * 2 * PI, R = 5.2 * Math.pow(1 - t, 0.8), r = 2.9 * (1 - t * 0.72), y = 14.4 + 10.4 * t; const row = []; for (let j = 0; j <= ring; j++) { const b = PI + j / ring * 2 * PI, q = R + Math.cos(b) * r; row.push(new V3(Math.cos(a) * q, y + Math.sin(b) * r * 0.95, Math.sin(a) * q).applyMatrix4(lean)); } pos.push(row); }
        { const w = new THREE.BufferGeometry(), ix = []; for (let k = 0; k < M; k++) for (let j = 0; j < ring; j++) { const a = k * (ring + 1) + j, b = a + ring + 1; ix.push(a, a + 1, b, b, a + 1, b + 1); } w.setAttribute('position', new THREE.Float32BufferAttribute(pos.flat().flatMap(v => v.toArray()), 3)); w.setIndex(ix); w.computeVertexNormals(); S(w, '#fffaf0', { g: 0.5 }); }
        at(place(ball(lo ? 6 : 10, lo ? 4 : 7), 0, 25.4, 0, 0, 0, 0, 1.3, 2, 1.3), '#fffaf0', { g: 0.5 }); at(place(ball(N, lo ? 3 : 6), 0, 14.2, 0, 0, 0, 0, 6.4, 1.6, 6.4), '#fffaf0', { g: 0.4 });
        at(place(Rb(2, 11, 2, 0.4), -1.4, 22.6, 4, 0.5, 0, 0.1), '#5a2f17', { g: 0.3 });                                      // chocolate stick
        for (let q = 0; q < (lo ? 0 : 9); q++) { const a = q * 0.7 + 0.4, t = q / 9; at(place(ball(7, 5), Math.cos(a * 2.2) * (7.6 - t * 5), 16.6 + t * 7, Math.sin(a * 2.2) * (7.6 - t * 5), 0, 0, 0, 0.75, 1.5, 0.75), '#d8152f', { g: 1.4 }); } }   // sauce
      // the serving hatch, on the footpath side: frame, lit inside, counter, and a striped flap held up on struts
      const Z = -15.35, X = -13; S(place(Rb(25, 12.4, 0.7, 0.3), X, 22.8, Z + 0.1), '#ffffff', { g: 0.6 }); card(K, P.hatch, 23.4, 10.8, X, 22.9, Z - 0.32, PI, 0, 0.1); S(place(Rb(25.6, 0.8, 4.6, 0.35), X, 16.9, Z - 2), '#eef1f3', { g: 0.9 });
      { const g = new THREE.PlaneGeometry(25.6, 8).toNonIndexed(), u = g.attributes.uv.clone(); let i = 0; place(g, X, 30.6, Z - 3.8, 0, 0, 0); const p = g.attributes.position; for (let k = 0; k < p.count; k++) { const f = p.getY(k) > 30.6 ? 0 : 1; p.setX(k, 2 * X - p.getX(k)); p.setY(k, f ? 28.6 : 30.8); p.setZ(k, f ? Z - 8 : Z); } g.computeVertexNormals(); S(g, '#fff', { g: 0.3, uv: () => { const r = P.stripe.uv(u.getX(i) * 110 + 1, u.getY(i) * 60 + 2); i++; return r; } });
        for (let k = 0; k < 8; k++) S(place(new THREE.CircleGeometry(1.6, lo ? 4 : 10, PI, PI), X - 11.2 + k * 3.2, 28.6, Z - 8, 0, PI), k % 2 ? '#fff' : '#ff4f93'); }
      card(K, P.menu, 18, 6.2, -15, 21.6, 15.38, 0, 0, 0.3);
      card(K, P.mind, 19.6, 6.9, -36.86, 19, 0, -PI / 2, 0, 0.4);
      S(place(Rb(2, 7.6, 21, 0.6), 13, 37.4, 0, 0, 0, 0.12), '#ffffff', { g: 0.6 }); card(K, P.name, 20, 6.9, 14.15, 37.4, 0, PI / 2, -0.12, 0.6); card(K, P.name, 20, 6.9, 11.85, 37.3, 0, -PI / 2, 0.12, 0.6);
      plates(T, K, 37.2, 5.6, -37.2, 6.2); if (lo) return true;
      for (const k of [-1, 1]) S(bar([X + k * 11.6, 22, Z - 0.4], [X + k * 11.6, 28.7, Z - 7.6], 0.22), '#c3c9ce', { g: 1 });
      for (const [x, c] of [[-22, '#ff9ec4'], [-19.6, '#fffaf0'], [-5, '#8a5a34']]) { S(place(tube(0.35, 1, 2.6, 8), x, 18.6, Z - 2.6), '#dc9544'); S(place(ball(8, 6), x, 20.5, Z - 2.6, 0, 0, 0, 1.15, 1.2, 1.15), c, { g: 0.4 }); }   // three ready to go
      S(place(tube(1.4, 2.3, 3.4, 14).rotateZ(-PI / 2), 19.4, 35, 11.6), '#c9ced3', { g: 1.2, m: 0.3 }); S(place(ball(8, 5), 16.8, 35, 11.6, 0, 0, 0, 1.5, 1.5, 1.5), '#c9ced3', { g: 1 });   // the chimes
      S(place(box(0.5, 28, 28), 1.6, 18, 0), '#e9ddc4'); S(place(box(35, 0.4, 25), -18, 14, 0), '#8f8576');
      T.cabin(K, s, { seat: 15.8, x: 7.4, z: 6.4, dash: 18, back: 2.4, cloth: '#e58fb4', who: T.people.dezzie });
      return true;
    },
  },
  // ---------------------------------------------------------------- the hearse: long, black, spotless, and in a terrible hurry
  hearse: {
    shape: {
      paint: '#202127', metal: 0.1, x0: 43, wheel: { f: 28, r: -25.4, R: 5.9, z: 12.4 }, AR: 6.7, sill: 2.9, HW: 14.7,
      F: [[2.6, 41.4], [4.2, 42.7], [7.6, 43], [11, 42.7], [13.6, 41.8]], R: [[3, 41.8], [4.8, 43], [9.4, 43], [10.4, 42.6], [15, 42]], nF: 3.2, nR: 3, LF: 10, LR: 9,
      W: [[2.6, -1], [4.6, -0.3], [8, 0.1], [11, 0.1], [14, 0]], shoulder: 0.42, cr: [[-43, 12.6], [0, 12.4], [43, 11.4]], T: [[-43, 14.6], [-10, 14.8], [8, 14.8], [18, 14.6], [30, 14], [40, 13.2], [43, 12.8]], roll: 1, crown: 1.3, flare: 0.5,
      GF: [[12.6, 21.6], [15, 18.8], [20, 12.4], [25, 6.2]], GR: [[12.6, 41.8], [15, 41.2], [20, 38.8], [25, 34.6]], GW: [[12.6, 13.4], [15, 13.1], [20, 12.2], [25, 10.8]], nG: 3, LGF: 6, LGR: 6, roof: [[-36, 24.4], [-22, 25.4], [-4, 25.6], [5, 25]], rcrown: 0.8, cowl: 18.6, boot: -60,
    },
    cells: cells(2, 27), tyre: 4, rim: 'rx', wheel: { lip: '#e6eaed', dish: 0.8, dish2: 1 }, armAt: [2.4, 15.4, 13.4],
    paint(T) {
      const { s, C, P, pen, base, creaseLine, mesh, screen, pillarX, cx, PI } = T, c = C.hearse, chrome = '#dfe4e8';
      T.rim('rx', 0, g => { T.disc(g, 62, '#1b1c20'); T.disc(g, 48, T.metal(g, '#f4f7f9', '#878d94')); T.lipRing(g, 40, 3, 'rgba(0,0,0,.25)'); T.lipRing(g, 28, 2, 'rgba(0,0,0,.3)'); T.disc(g, 14, '#2a2b32'); T.lipRing(g, 14, 2.5, '#f4f7f9'); });
      c.side.draw(p => {
        base(p, s, 7); creaseLine(p, s); p.rect(-44, 7.3, 44, 7.75, chrome); p.rect(-44, 7.1, 44, 7.3, '#5b6066'); p.fill([[20, 2.6], [20, 3.9], [-18, 3.9], [-18, 2.6]], chrome);
        p.gap([[17, 14.8], [17.2, 12], [16.8, 7], [16, 4.2]]); p.gap([[1, 14.8], [0.9, 9], [1, 4.2]]); p.gap([[16, 4.2], [1, 4.2]]); p.gap([[-42.6, 10], [-38, 10], [-34, 10.2]]); for (const x of [3.6]) p.oval(x, 13.4, 1.8, 0.65, 'rgba(0,0,0,.6)');
        const F = y => pillarX(s, y, 0.7), top = x => s.roof(x) - 1;
        p.edge([[F(15.7) - 0.4, 15.7, 0.4], [F(23.6) - 0.8, 23.8, 1.4], [2.4, top(2.4), 0.6], [-35.4, 23.6, 2.6], [-38, 15.7, 0.8]], chrome, 1.25, 0.8);
        p.glass([[F(15.7) - 0.4, 15.7, 0.3], [F(23.6) - 0.8, 23.8, 1.2], [2.6, top(2.6), 0.4], [2.6, 15.7, 0.3]], 0.4, 0.4);
        p.glass([[0.4, 15.7, 0.3], [0.4, top(0.4), 0.4], [-17, top(-17), 0.4], [-17, 15.7, 0.3]], 0.4, 0.4); p.glass([[-18.6, 15.7, 0.3], [-18.6, top(-18.6), 0.4], [-34.2, 23.6, 2.4], [-37.4, 15.7, 0.6]], 0.4, 0.4);
        p.tail([[-39.4, 13.2, 0.4], [-45, 13.2], [-45, 8.4], [-39.4, 8.4, 0.4]], 0.3); p.fill([[38.4, 11.8], [45, 11.6], [45, 8.6], [38.8, 8.6]], '#aab4bc', 0.3); p.fill([[38.4, 11.8], [39.8, 11.8], [40, 8.6], [38.8, 8.6]], '#e58a1c', 0.2);
      });
      c.front.draw(p => {
        base(p, s, 5); p.rect(-1, 4.8, 16, 6.8, chrome); p.rect(-1, 4.6, 16, 5, '#6a7077'); p.fill([[-9, 2.4], [9, 2.4, 0.5], [9, 4.2, 0.5], [-9, 4.2]], '#08080a', 0.3);
        p.fill([[-9, 7.4], [6.2, 7.4, 0.4], [5.8, 12.8, 0.8], [-9, 12.8]], chrome, 0.5); p.fill([[-9, 7.9], [5.6, 7.9, 0.3], [5.3, 12.2, 0.6], [-9, 12.2]], '#111215', 0.4); for (let x = 0; x < 5.4; x += 0.8) p.rect(x, 7.9, x + 0.34, 12.2, chrome);
        for (const x of [8.5, 12]) { p.oval(x, 10.2, 1.75, 1.75, chrome); p.lamp(x, 10.2, 1.25); p.oval(x, 10.2, 1.1, 1.1, '#eef4f6'); }
        p.rect(-1, 13.8, 16, 16.2, '#0c0d10'); p.glass(screen(s, 16, 24, 0.86), 1, 0.8); p.line([[-1, 16.3], [6, 16.8], [10, 17.4]], '#08080a', 0.36);
      });
      c.rear.draw(p => {
        base(p, s, 5); p.rect(-1, 4.4, 16, 6.6, chrome); p.rect(-1, 4.2, 16, 4.5, '#6a7077'); p.gap([[-1, 7.2], [10.6, 7.2], [11.2, 12], [11, 15]]); p.rect(-1, 13.2, 10.6, 13.7, chrome);
        p.tail([[11.8, 7.6, 0.4], [11.8, 13.6, 0.4], [16, 13.6], [16, 7.6]], 0.4, () => { p.rect(11, 11.8, 16, 14, '#d98018'); p.rect(11, 7.4, 16, 8.8, '#d9cfca'); }); p.edge([[11.8, 7.6], [11.8, 13.6], [16.4, 13.6], [16.4, 7.6]], chrome, 0.35, 0.4);
        const w = screen(s, 15.4, 23.9, 0.86); p.edge(w, chrome, 1.2, 1); p.glass(w, 1, 0.3);
      });
      // NOT YET, in chrysanthemums
      sign(T, 'notyet', 'a', (g, w, h) => { g.fillStyle = '#1d5230'; g.fillRect(0, 0, w, h); const R = rand(12); for (let i = 0; i < 500; i++) { g.fillStyle = ['#2f7a45', '#164026', '#3f8f55'][i % 3]; g.beginPath(); g.ellipse(R() * w, R() * h, 7, 2.5, R() * 3, 0, 7); g.fill(); }
        const o = document.createElement('canvas'); o.width = w; o.height = h; const q = o.getContext('2d', { willReadFrequently: true }); write(q, 'NOT YET', w / 2, h / 2 + 6, 112, '#fff', undefined, w - 18); const d = q.getImageData(0, 0, w, h).data;
        for (let y = 4; y < h; y += 7) for (let x = 4; x < w; x += 7) if (d[(y * w + x) * 4 + 3] > 120) { g.fillStyle = '#d9d2c4'; g.beginPath(); g.arc(x + 0.8, y + 1, 5.4, 0, 7); g.fill(); g.fillStyle = '#ffffff'; g.beginPath(); g.arc(x, y, 4.8, 0, 7); g.fill(); g.fillStyle = '#ffe9a8'; g.beginPath(); g.arc(x, y, 1.5, 0, 7); g.fill(); } });
      sign(T, 'wood', 'b', (g, w, h) => { g.fillStyle = '#b8742f'; g.fillRect(0, 0, w, h); const R = rand(8); for (let i = 0; i < 70; i++) { g.strokeStyle = R() < 0.6 ? 'rgba(92,48,14,.35)' : 'rgba(236,178,104,.35)'; g.lineWidth = 0.8 + R() * 2; const y = R() * h; g.beginPath(); g.moveTo(0, y); g.bezierCurveTo(w * 0.3, y + R() * 12 - 6, w * 0.6, y + R() * 12 - 6, w, y + R() * 6 - 3); g.stroke(); } });
      plate(T, '50-DL-RIP', true);
    },
    make(K, lo, T) {
      const { s, tub, house, place, box, rbox, ball, bar, tube, card, P, PI, THREE, V3, lerp } = T, S = matt(T, K), chrome = '#dfe4e8', Rb = (a, b, c, r) => lo ? box(a, b, c) : rbox(a, b, c, r); tub(K, s, lo); if (!lo) K.solid = -0.25; house(K, s, lo); K.solid = lo ? 1 : 0;
      if (!lo) { T.mirrorPod(K, 14.6, 16.6, 15, chrome, 0.95); T.handle(K, 3.6, 13.5, s.HW + 0.1, chrome, 0.4); }
      S(bar([-2, 28, 8.6], [-33, 27.2, 8.6], 0.42, 0.42, lo ? 4 : 8), chrome, { g: 1.5, m: 0.4 }); for (const x of [-2, -12, -22, -33]) S(bar([x, 25.6, 8.8], [x, 28 - (x < -30 ? 0.8 : 0), 8.6], 0.36, 0.36, lo ? 3 : 6), chrome, { g: 1.4, m: 0.4 });
      S(bar([41.8, 5.9, 12.4], [36.4, 5.9, 15.2], 0.75, 0.75, lo ? 4 : 8), chrome, { g: 1.4, m: 0.3 }); S(bar([-41.8, 5.5, 12.4], [-36, 5.5, 15.2], 0.75, 0.75, lo ? 4 : 8), chrome, { g: 1.4, m: 0.3 });   // bumpers, wrapped round the corners
      K.mirror();
      // flowers: many small blooms, cheap ones (a few faces each), over leaves
      const R = rand(44), bloom = (x, y, z, r, c) => S(place(ball(lo ? 4 : 5, lo ? 2 : 3), x, y, z, R() * 3, 0, 0, r, r * 0.75, r), c, { g: 0.05 });
      const wreath = (x, y, z, r, cols, tilt) => { const m = new THREE.Matrix4().makeTranslation(x, y, z).multiply(new THREE.Matrix4().makeRotationZ(tilt)); S(new THREE.TorusGeometry(r, r * 0.3, lo ? 4 : 6, lo ? 8 : 18).rotateX(PI / 2).applyMatrix4(m), '#1f5a33'); const n = lo ? 8 : 22; for (let i = 0; i < n; i++) { const a = i / n * 2 * PI, q = new V3(Math.cos(a) * r * (0.86 + R() * 0.3), r * 0.26, Math.sin(a) * r * (0.86 + R() * 0.3)).applyMatrix4(m); bloom(q.x, q.y, q.z, r * (lo ? 0.36 : 0.23), cols[i % cols.length]); } };
      wreath(-9, 27.4, 0, 4.9, ['#ffffff', '#ffffff', '#f7c5d6'], 0); wreath(-27.6, 27.2, 0, 4.9, ['#e0203c', '#f2f2ee', '#e0203c'], 0.04);
      S(place(ball(lo ? 6 : 10, lo ? 3 : 5), -18.3, 27, 0, 0, 0, 0, 4, 1.6, 6.4), '#1f5a33'); for (let i = 0; i < (lo ? 9 : 30); i++) { const a = R() * 7, d = Math.sqrt(R()); bloom(-18.3 + Math.cos(a) * d * 3.6, 28.5 - d * 0.9, Math.sin(a) * d * 6, lo ? 1.5 : 1, ['#ffd23f', '#ffffff', '#ff9d2e'][i % 3]); }
      S(place(Rb(2.6, 1.5, 25.4, 0.6), 41.9, 5.9, 0), chrome, { g: 1.4, m: 0.3 }); S(place(Rb(2.6, 1.5, 25.4, 0.6), -41.9, 5.5, 0), chrome, { g: 1.4, m: 0.3 });
      plates(T, K, 43.5, 5.8, -43.3, 9.9, 0, 8.4); if (lo) return true;
      S(bar([41, 13.6, 0], [41, 16, 0], 0.22), chrome, { g: 1.4 }); S(place(ball(8, 6), 41, 16.4, 0, 0, 0, 0, 0.7, 0.9, 0.7), chrome, { g: 1.6, m: 0.4 });
      // the deck and the box: six-sided, wide at the shoulders, lid and brass
      S(place(box(39, 0.6, 24.6), -19, 14.3, 0), '#5a1420'); S(place(box(0.4, 9, 23), 0.2, 19, 0), '#241417');
      const coffin = (h, k, y) => { const o = [[-36, 2.9], [-14, 5], [-5, 3.6]].map(([x, z]) => [-20.5 + (x + 20.5) * k, z * k]), sh = new THREE.Shape(); sh.moveTo(o[0][0], o[0][1]); for (const p of o.slice(1)) sh.lineTo(...p); for (const p of o.slice().reverse()) sh.lineTo(p[0], -p[1]); return new THREE.ExtrudeGeometry(sh, { depth: h, bevelEnabled: false }).rotateX(-PI / 2).translate(0, y, 0); };
      const grain = { g: 0.9, uv: v => P.wood.uv((v.x + 40) * 8 % 340, (v.y * 1.7 + v.z) * 9 % 118 + (v.y * 1.7 + v.z < 0 ? 118 : 0)) };
      K.put(coffin(4.4, 1, 14.8), '#fff', grain); K.put(coffin(0.8, 1.06, 19.2), '#fff', grain); K.put(coffin(0.7, 0.86, 20), '#fff', grain);
      for (const k of [-1, 1]) for (const x of [-29, -21, -11]) { const z = k * (x < -14 ? lerp(2.9, 5, (x + 36) / 22) : lerp(5, 3.6, (x + 14) / 9)); S(bar([x - 1.6, 17.4, z + k * 0.6], [x + 1.6, 17.4, z + k * 0.6], 0.3), '#f2c33c', { g: 1.4, m: 0.5 }); for (const e of [-1.4, 1.4]) S(place(ball(6, 5), x + e, 17.6, z + k * 0.3, 0, 0, 0, 0.55, 0.55, 0.55), '#f2c33c', { g: 1.4 }); }
      for (let i = 0; i < 40; i++) { const a = R() * 7, d = Math.sqrt(R()); bloom(-16 + Math.cos(a) * d * 8, 21.4 - d * 0.6, Math.sin(a) * d * 3.6, 0.95, ['#ffffff', '#ff5d8a', '#ffd23f', '#3c8a4e'][i % 4]); }
      card(K, P.notyet, 17, 6, -37.6, 18.4, 0, -PI / 2, -0.32, 0.05);                                                           // in the back window, for whoever's behind
      for (const k of [-1, 1]) for (let i = 0; i < 9; i++) bloom(-8 - i * 3.2, 15.6, k * 9.6, 1.25, ['#ffffff', '#ffb3cc', '#3c8a4e'][i % 3]);
      T.cabin(K, s, { seat: 12.8, x: 5.4, z: 6.2, dash: 16, back: 0.6, cloth: '#3a2024', nohead: true, who: T.people.dezzie });
      return true;
    },
  },
};

export function makeGarageCars(H) {
  const out = {}, made = {};
  // (three.js objects and the sheet are made on first use: see the top)
  for (const name in CARS) out[name] = (B, addWheelObj, c) => (made[name] ||= makeCars(H, Object.assign({ name }, CARS[name])))[name](B, addWheelObj, c);
  out.debug = name => made[name];   // for tools/vehicles-preview-cars.html
  return out;
}
