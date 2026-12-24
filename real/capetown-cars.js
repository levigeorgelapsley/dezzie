// The cars of Sea Point, 1975: Dezzie's Cortina Mk III, the surfers' Kombi, a Beetle, a Datsun bakkie and a Valiant.
// Handed to makeCars() in cars.js as its "cast": the curves, sheet, shader and kit of parts are the same as Donegal's
// cars; this has their shapes, what's drawn on them, and the chrome. Looks only: sizes and handling are CAR_SPECS'
// (maps/capetown-cars.js), which still builds the old ones with ?real=0.

const CHROME = '#e6eaee', BLK = '#121214';

export const CAPE_CARS = {
  order: ['cortina', 'kombi', 'beetle', 'bakkie', 'valiant'],
  // on the 2048 sheet: [y, pixels a unit, x], and the heights each car's cells cover
  rows: { cortina: [0, 10], bakkie: [0, 8.4, 1130], valiant: [256, 10], beetle: [256, 7.9, 1216], kombi: [520, 9] },
  yr: { cortina: [2.4, 25.4], bakkie: [2.4, 26], valiant: [2.4, 26.4], beetle: [2.4, 28.4], kombi: [2.4, 35] },

  // ================================================================ shapes (see SHAPES in cars.js for what each curve is)
  shapes: () => ({
    cortina: {   // long nose, short deck, and the coke-bottle hip: the waist dips behind the door and kicks up over the back wheel
      paint: '#d9a014', top: '#1b1815', metal: 0.12, x0: 36.4, wheel: { f: 22.4, r: -21, R: 6.1, z: 12.4 }, AR: 6.9, sill: 3.6, HW: 14.8, rim: 'rcort', ww: 4, wheelOpt: { lip: '#c9ced2', dish: 0.72, dish2: 0.98, rim: 0.7 },
      F: [[3.4, 34], [5, 35.4], [7.5, 35.9], [10, 36.1], [14, 36.4], [15.2, 35.8]], R: [[3.4, 34.4], [5, 35.6], [9, 36.2], [13, 36.4], [15.6, 35.8], [16.8, 34.8]],
      nF: 4.2, nR: 4, LF: 8, LR: 7,
      W: [[3, -1.5], [5, -0.6], [8, 0], [12, 0.25], [14.6, 0.05]], shoulder: 0.55, cr: [[-36, 14.6], [-26, 15], [-18, 14.6], [-9, 12.7], [0, 12.6], [14, 13.2], [36, 13.2]],
      T: [[-36.4, 16.6], [-30, 17.4], [-22, 17.7], [-14, 16.7], [-6, 15.9], [6, 15.8], [16, 15.9], [28, 15.6], [36.4, 15]], roll: 1.1, crown: 1.1, flare: 0.9,
      GF: [[13.6, 18], [15.8, 14.8], [19.4, 8.8], [23.4, 2.2]], GR: [[13.6, 28.6], [16.4, 25.8], [19.6, 21.6], [23, 17.4]], GW: [[13.6, 13.6], [16, 13.1], [19.6, 11.9], [23.4, 10.2]],
      nG: 2.9, LGF: 5.6, LGR: 5, roof: [[-18, 22.9], [-8, 23.7], [2, 23.2]], rcrown: 0.7, cowl: 14.4, boot: -25,
    },
    valiant: {   // everything the Yanks threw at it: a full-width grille, slab sides, half an acre of boot
      paint: '#7a1a2c', metal: 0.5, x0: 41.4, wheel: { f: 26, r: -22, R: 6.4, z: 13.3 }, AR: 7.2, sill: 3.6, HW: 16.1, rim: 'rval', ww: 4.2, wheelOpt: { lip: '#d6dade', dish: 0.75, dish2: 1.05, rim: 0.7 },
      F: [[3.4, 39], [5.2, 40.4], [9, 41], [14, 41.4], [16, 40.8]], R: [[3.4, 39.4], [6, 40.8], [12, 41.4], [16.4, 41], [17.8, 39.8]],
      nF: 5, nR: 4.6, LF: 7, LR: 7,
      W: [[3, -1.4], [5, -0.5], [9, 0.1], [14, 0.15], [16, -0.1]], shoulder: 0.5, cr: [[-41, 14.7], [0, 14.1], [41, 13.9]],
      T: [[-41.4, 17.8], [-30, 18.1], [-18, 17.7], [-4, 16.8], [14, 16.6], [28, 16.7], [41.4, 16.2]], roll: 1.1, crown: 0.9, flare: 0.6,
      GF: [[14.6, 19], [17, 15.6], [20.6, 9.8], [24.6, 3.4]], GR: [[14.6, 30], [17.6, 27], [21, 22.6], [24.4, 18.6]], GW: [[14.6, 14.9], [17.2, 14.3], [21, 13.2], [24.6, 11.6]],
      nG: 3, LGF: 5.6, LGR: 5, roof: [[-20, 24], [-8, 24.8], [3, 24.3]], rcrown: 0.7, cowl: 15.2, boot: -26.6,
    },
    bakkie: {   // Datsun 1200: a little saloon with the back cut off and a tray put on
      paint: '#eeece4', metal: 0.05, x0: 33, wheel: { f: 20.8, r: -18.4, R: 5.7, z: 11.2 }, AR: 6.6, sill: 3.6, HW: 13.5, rim: 'rbak', ww: 3.4, wheelOpt: { lip: '#8d9296', dish: 0.62, dish2: 0.8, rim: 0.68 }, bed: -6.4,
      F: [[3.4, 31], [5, 32.3], [8, 32.8], [13, 33], [14.6, 32.2]], R: [[3.4, 32.4], [6, 32.9], [16.6, 33]],
      nF: 3.8, nR: 9, LF: 7.5, LR: 2,
      W: [[3, -1.3], [5, -0.5], [8, 0], [13, 0.1], [15, 0]], shoulder: 0.4, cr: [[-33, 13.3], [33, 12.6]],
      T: [[-33, 16.8], [-7, 16.8], [8, 16.4], [20, 15.8], [33, 14.6]], roll: 0.9, crown: 1.3, flare: 0.5,
      GF: [[14.4, 16.4], [16.6, 13], [20.4, 7.4], [24, 1.8]], GR: [[14.4, 6.6], [17, 6.4], [21, 5.8], [24, 4.4]], GW: [[14.4, 12.7], [17, 12.2], [21, 11], [24.4, 9.4]],
      nG: 2.9, LGF: 5.4, LGR: 1.4, roof: [[-6, 23.7], [-1, 24.1], [3, 23.7]], rcrown: 0.6, cowl: 13.4, boot: -50,
    },
    beetle: {   // the hull between the mudguards is narrow; the guards, lamps and running boards are modelled on (guard())
      paint: '#8fc0dc', metal: 0.08, x0: 31, wheel: { f: 19.6, r: -19.4, R: 6.1, z: 11.4 }, AR: 6.6, sill: 4, HW: 11.2, rim: 'rbug', ww: 3.5, wheelOpt: { lip: '#8fc0dc', dish: 0.6, dish2: 1.05, rim: 0.7 },
      F: [[3.4, 27.4], [6, 29.4], [8.6, 30], [11, 28.6], [14, 25]], R: [[3.4, 28], [6, 30], [9, 30.6], [12, 29.6], [14, 28]],
      nF: 2.8, nR: 2.7, LF: 14, LR: 12,
      W: [[3, -0.8], [6, 0], [10, 0], [15, -0.4]], shoulder: 0.3, cr: [[-31, 7.4], [-20, 9], [16, 9], [31, 7.2]],
      T: [[-31, 10.4], [-26, 13.2], [-18, 15.4], [-6, 15.8], [10, 15.8], [17, 15.2], [23, 13.4], [28, 10.6], [31, 8]], roll: 1.4, crown: 3, flare: 0,
      GF: [[13.6, 14.6], [16, 13], [20, 9.4], [24.8, 3.6]], GR: [[13.6, 28.4], [16, 27], [19, 23.8], [22, 19], [24.8, 12.8]], GW: [[13.6, 11.2], [16.4, 11], [20, 10.1], [22.8, 9], [25, 7.4]],
      nG: 2.3, LGF: 5.8, LGR: 9, roof: [[-14, 24.5], [-6, 25], [3, 24.6]], rcrown: 1.4, cowl: 14.6, boot: -26, shut: -15,
    },
    kombi: {   // T2 bay window: a loaf, blue below the waist and white above, with a big curved screen
      paint: '#4f9fd2', top: '#f3f0e6', metal: 0.05, x0: 38.4, wheel: { f: 20.4, r: -21.4, R: 6.3, z: 12.6 }, AR: 7, sill: 3.8, HW: 15.4, rim: 'rkom', ww: 4, wheelOpt: { lip: '#e9e6da', dish: 0.6, dish2: 1.05, rim: 0.7 },
      F: [[3.4, 35.4], [5, 37], [9, 38.1], [14, 38.4], [19, 38], [22, 37.2]], R: [[3.4, 36], [5, 37.6], [9, 38.3], [16, 38.4], [22, 38]],
      nF: 2.7, nR: 3, LF: 11, LR: 7,
      W: [[3, -1], [5, -0.3], [9, 0], [16, 0.1], [22, 0]], shoulder: 0.06, cr: [[-38, 18.8], [38, 18.8]],
      T: [[-38.4, 21.4], [38.4, 21.4]], roll: 0.05, crown: 0.2, flare: 0.35,
      GF: [[19.6, 37.8], [21.6, 37.1], [26, 34.6], [30, 31.4], [33, 27]], GR: [[19.6, 38.1], [24, 37.8], [29, 36.6], [33, 32.6]], GW: [[19.6, 15.35], [22, 15.2], [26, 14.6], [30, 13.6], [33, 11.8]],
      nG: 2.7, LGF: 10.5, LGR: 6, roof: [[-36, 30.8], [-30, 31.8], [-10, 32.3], [18, 32.2], [28, 31.2], [32, 30.2]], rcrown: 1.7, cowl: 60, boot: -60,
    },
  }),

  // ================================================================ what's drawn on them
  paint({ SHAPES, C, P, cell, base, creaseLine, screen, mesh, pillarX, rim, disc, metal, nuts, lipRing, lerp }) {
    const strip = (p, pts, w = 0.5) => { p.line(pts.map(q => [q[0], q[1] - w * 0.75]), 'rgba(0,0,0,.35)', 0.3); p.line(pts, '#c9ced3', w); p.line(pts.map(q => [q[0], q[1] + w * 0.16]), '#ffffff', w * 0.35); };   // a chrome strip, with its shadow
    const wiper = p => { p.line([[1, 0], [1, 0]], BLK, 0.1); };
    const cut = (p, ...q) => { for (let i = 1; i < q.length; i++) p.gap([q[i - 1], q[i]]); };   // shut lines with square corners
    const amber = (p, pts, r = 0.3) => { p.edge(pts, '#3a2206', 0.35, r); p.fill(pts, '#e88418', r); };
    const glow = (p, x0, x1, y, h, col, a) => { for (let i = 0; i < 5; i++) p.rect(x0, y - h * i / 5, x1, y + h * i / 5, col.replace('A', a / 5)); };
    { // ---- Cortina Mk III 2000 GXL
      const s = SHAPES.cortina, c = C.cortina;
      const window = (p, a, b, o) => p.glass(b.map(q => q), a, o);
      c.side.draw(p => {
        base(p, s); creaseLine(p, s); glow(p, -40, 40, 10, 3.4, 'rgba(255,240,190,A)', 0.3);
        // the vinyl roof comes down the back pillar as far as the waist
        p.fill([[pillarX(s, 23.4, 0.2), 22.6], [6, 30], [-30, 30], [-31, 17.6], [-20.5, 17.3], [-19.4, 22]], '#1b1815', 0.2);
        p.gap([[11.8, 16], [12, 13], [11.6, 8], [10.9, 4.6]]); p.gap([[-6, 16], [-6.1, 10], [-6, 4.6]]); p.gap([[-18.6, 17.4], [-17.2, 14.4], [-14.8, 11], [-13.8, 8], [-13.6, 4.6]]); p.gap([[10.9, 4.5], [-13.6, 4.5]]);
        p.gap([[29.6, 15.4], [29.9, 9], [30.2, 6]]);
        strip(p, [[13, 4.1], [-13, 4.1]], 0.7);                                                     // sill
        p.rect(-32, 13.6, -27.4, 14.1, '#dfe3e6'); p.rect(17, 14.1, 21.4, 14.6, '#dfe3e6');           // Cortina; 2000 GXL
        for (const x of [-2.8, -15.4]) p.oval(x + 1, 14.4, 2, 0.8, 'rgba(0,0,0,.35)');
        const F = y => pillarX(s, y, 0.5), top = x => s.roof(x) - 0.5;
        p.glass([[F(16.5) - 0.3, 16.5, 0.4], [F(22) - 0.4, 22.2, 0.5], [-4.9, top(-4.9) - 0.5, 0.3], [-4.9, 16.5, 0.3]], 0.4, 0.3);
        p.glass([[-6.7, 16.6, 0.3], [-6.7, top(-6.7) - 0.5, 0.3], [-14, 22.3, 0.6], [-17.8, 20, 0.5], [-20, 18.1, 0.5], [-17, 17.4, 0.6]], 0.4, 0.3);
        p.line([[F(16.5) + 0.3, 16.1], [-5, 16.1], [-13, 16.7], [-20.6, 17.8]], '#e9ecef', 0.36); p.line([[F(16.5) + 0.5, 16.1], [F(22.4) + 0.2, 22.7], [-5, 23.2], [-14, 22.8], [-20.8, 18]], '#e4e8eb', 0.3); p.line([[-5.8, 16.4], [-5.8, 23]], '#d5d9dc', 0.4);
        p.line([[5.2, 16.6], [3.6, 22.4]], '#26282b', 0.35);                                         // quarter light
        amber(p, [[31.6, 9.8], [34.4, 9.8], [34.4, 11.1], [31.6, 11.1]]);
        p.tail([[-33.6, 12.8, 0.3], [-40, 12.8], [-40, 15.8], [-33.8, 15.6, 0.3]], 0.3);
      });
      c.front.draw(p => {
        base(p, s, 7);
        p.fill([[-9, 9.4], [13.4, 9.4, 0.8], [13.5, 14.5, 0.9], [-9, 14.5]], '#17181a', 0.4);        // the black grille, bars across
        for (let y = 9.9; y < 14.3; y += 0.62) p.rect(-1, y, 13, y + 0.2, '#5b6066'); p.rect(-1, 11.7, 13, 12.1, '#e6e9ec');
        p.edge([[-9, 9.4], [13.4, 9.4, 0.8], [13.5, 14.5, 0.9], [-9, 14.5]], '#e6e9ec', 0.42, 0.4);
        p.oval(0, 11.9, 1.6, 1, '#e6e9ec'); p.oval(0, 11.9, 1.25, 0.7, '#1a2c66');
        p.gap([[-1, 15.2], [12.6, 15.1], [15, 15.8]]); p.line([[4.4, 14.9], [4.6, 17]], 'rgba(0,0,0,.25)', 0.5);
        amber(p, [[8.6, 4.9], [12.6, 4.9], [12.6, 6], [8.6, 6]]); p.fill([[-9, 4.4], [6.4, 4.4], [6.2, 6], [-9, 6]], '#131315', 0.3);
        p.rect(-1, 14.6, 18, 16.7, '#d9a014'); p.glass(screen(s, 16.7, 22.5, 0.87), 0.9, 0.6); p.edge(screen(s, 16.5, 22.7, 0.89), '#dfe3e6', 0.32, 0.9);
        p.line([[1.5, 17], [6, 17.5], [10.6, 18.6]], '#0a0a0b', 0.34); p.line([[-6, 17], [-1, 17.4], [3, 18.4]], '#0a0a0b', 0.34);
      });
      c.rear.draw(p => {
        base(p, s, 7);
        p.fill([[-9, 11.9], [15, 11.9], [15, 16.2], [-9, 16.2]], 'rgba(0,0,0,.16)', 0.3); cut(p, [-1, 11.3], [5.4, 11.3], [5.7, 12], [5.7, 16.4]);
        p.tail([[6.2, 12.6, 0.4], [6.2, 15.6, 0.4], [18, 15.6], [18, 12.6]], 0.3, () => { p.rect(6, 12.4, 8, 15.8, '#e9e4dc'); p.rect(11.7, 12.4, 13.6, 15.8, '#e88418'); });
        p.edge([[6.2, 12.6, 0.4], [6.2, 15.6, 0.4], [18, 15.6], [18, 12.6]], '#e6e9ec', 0.4, 0.4); strip(p, [[-1, 16.4], [6, 16.4]], 0.4);
        p.rect(-4, 14.4, 3.4, 15.1, '#dfe3e6'); p.oval(0, 13.2, 0.9, 0.6, '#c9ced3');
        p.fill([[-9, 23], [12, 23], [11.6, 30], [-9, 30]], '#1b1815'); p.rect(11.6, 17, 18, 30, '#1b1815');
        p.glass(screen(s, 17.6, 22.3, 0.86), 0.9, 0.5); p.edge(screen(s, 17.4, 22.5, 0.88), '#dfe3e6', 0.3, 0.9);
      });
    }
    { // ---- Valiant
      const s = SHAPES.valiant, c = C.valiant;
      c.side.draw(p => {
        base(p, s); creaseLine(p, s); glow(p, -45, 45, 11, 3.4, 'rgba(255,150,170,A)', 0.2);
        p.gap([[13.4, 16.8], [13.6, 12], [12.6, 4.8]]); p.gap([[-6.6, 17], [-6.6, 4.8]]); p.gap([[-20.4, 18], [-18.4, 14.6], [-15.4, 10.6], [-14.4, 4.8]]); p.gap([[12.6, 4.7], [-14.4, 4.7]]);
        strip(p, [[40, 10.4], [33.8, 10.4]], 0.6); strip(p, [[18.4, 10.4], [-14, 10.4]], 0.6); strip(p, [[-29.6, 10.4], [-41, 10.4]], 0.6); strip(p, [[18, 4.2], [-14, 4.2]], 0.8);
        for (const x of [-3, -16]) p.oval(x + 1, 15.3, 2.1, 0.8, 'rgba(0,0,0,.35)');
        const F = y => pillarX(s, y, 0.5), top = x => s.roof(x) - 0.9;
        p.glass([[F(17.4) - 0.3, 17.4, 0.4], [F(23) - 0.4, 23.2, 0.5], [-5.5, top(-5.5), 0.3], [-5.5, 17.5, 0.3]], 0.4, 0.3);
        p.glass([[-7.6, 17.6, 0.3], [-7.6, top(-7.6), 0.3], [-15.6, 23, 0.8], [-18.6, 20.6, 0.6], [-20.4, 18.8, 0.5], [-18, 18, 0.6]], 0.4, 0.3);
        p.line([[F(17.4) + 0.4, 17], [-6, 17.1], [-18, 17.6], [-21, 18.4]], '#e9ecef', 0.4); p.line([[F(17.4) + 0.4, 17], [F(23.2) + 0.2, 23.9], [-6, 24.3], [-15.6, 23.7], [-21, 18.4]], '#e4e8eb', 0.36); p.rect(-7.2, 17.4, -5.9, 24, '#1a1b1d');
        p.line([[6, 17.6], [4.2, 23.4]], '#26282b', 0.35);
        p.rect(-37, 15.2, -31, 15.8, '#dfe3e6'); amber(p, [[36, 11.6], [38.8, 11.6], [38.8, 12.8], [36, 12.8]]);
        p.tail([[-39.2, 13.2, 0.3], [-45, 13.2], [-45, 16.4], [-39.2, 16.4, 0.3]], 0.3);
      });
      c.front.draw(p => {
        base(p, s, 7);
        p.fill([[-9, 9], [15.2, 9, 0.6], [15.2, 15.2, 0.6], [-9, 15.2]], '#17181a', 0.4);
        for (let y = 9.8; y < 15; y += 0.9) p.rect(-1, y, 9, y + 0.26, '#c3c8cd'); for (let z = 0; z < 9; z += 1.5) p.rect(z, 9.2, z + 0.24, 15, '#c3c8cd');   // egg-crate
        p.edge([[-9, 9], [15.2, 9, 0.6], [15.2, 15.2, 0.6], [-9, 15.2]], '#eef0f2', 0.6, 0.4); p.rect(8.8, 9.2, 9.3, 15, '#e6e9ec');
        p.fill([[-1, 11.2], [2, 11.2], [2.4, 12.8], [-1, 12.8]], '#e6e9ec', 0.4); p.oval(0, 12, 0.9, 0.6, '#9a1526');
        amber(p, [[9.6, 4.8], [14, 4.8], [14, 6], [9.6, 6]]); p.gap([[-1, 15.8], [13, 15.9], [16, 16.8]]);
        p.glass(screen(s, 17.6, 23.7, 0.88), 0.9, 0.6); p.edge(screen(s, 17.4, 23.9, 0.9), '#dfe3e6', 0.36, 0.9);
        p.line([[1.5, 18], [6.4, 18.4], [11.6, 19.6]], '#0a0a0b', 0.36); p.line([[-6, 18], [-1, 18.3], [3.4, 19.4]], '#0a0a0b', 0.36);
      });
      c.rear.draw(p => {
        base(p, s, 7); cut(p, [-1, 9.8], [12, 9.8], [12.8, 11], [12.8, 13]);
        p.tail([[2.6, 13.4, 0.4], [2.6, 16.2, 0.4], [19, 16.2], [19, 13.4]], 0.3, () => p.rect(2.4, 13.2, 4.6, 16.4, '#e9e4dc'));
        p.edge([[-9, 13], [2.2, 13.1], [19, 13.1], [19, 16.6], [-9, 16.6]], '#e6e9ec', 0.5, 0.4); for (const z of [6.6, 10]) p.rect(z, 13.3, z + 0.35, 16.4, '#d5d9dc');
        for (const [z, w] of [[-3, 0.5], [-1.4, 0.5], [0.2, 0.5], [1.4, 0.4]]) p.rect(z, 14.1, z + w, 15.5, '#dfe3e6');
        p.glass(screen(s, 18.4, 23.6, 0.86), 0.9, 0.5); p.edge(screen(s, 18.2, 23.8, 0.88), '#dfe3e6', 0.34, 0.9);
      });
    }
    { // ---- Datsun 1200 bakkie: it works for a living
      const s = SHAPES.bakkie, c = C.bakkie;
      const dust = p => { const g = 14; for (let i = 0; i < g; i++) p.rect(-40, 2, 40, 2 + (i + 1) * 0.42, 'rgba(150,120,80,.035)'); };
      c.side.draw(p => {
        base(p, s, 7); creaseLine(p, s); dust(p);
        p.gap([[-6.2, 17], [-6.2, 3.6]]); p.gap([[9.6, 16.4], [9.8, 12], [9.4, 7], [8.8, 4.6]]); p.gap([[-4.6, 16.8], [-4.6, 4.6]]); p.gap([[8.8, 4.5], [-4.6, 4.5]]); p.gap([[28.4, 14.8], [28.6, 9], [29, 6]]);
        for (const x of [-10, -14.6, -23.6, -28.4]) p.line([[x, 15.6], [x, 13.2]], 'rgba(0,0,0,.12)', 0.5);   // the tray's pressings
        p.line([[-7, 15.9], [-33, 15.9]], 'rgba(0,0,0,.3)', 0.3); p.oval(-1.4, 14.5, 1.9, 0.7, 'rgba(0,0,0,.35)');
        p.rect(11.6, 11, 15, 11.5, '#c9ced3');                                                        // 1200
        const F = y => pillarX(s, y, 0.5);
        p.glass([[F(17.2) - 0.3, 17.2, 0.4], [F(22.6) - 0.5, 22.9, 0.6], [-3, 23.2, 0.6], [-3.6, 17.2, 0.4]], 0.4, 0.5); p.line([[4, 17.3], [2.6, 23]], '#26282b', 0.35);
        p.line([[F(17) + 0.4, 16.8], [-4.6, 16.95]], '#c9ced3', 0.3); amber(p, [[29.2, 10.6], [31.4, 10.6], [31.4, 11.8], [29.2, 11.8]]);
        for (const [x, y, r] of [[-22, 6, 0.6], [-9, 4.6, 0.5], [24, 13.9, 0.3], [-30.4, 8, 0.7]]) p.oval(x, y, r, r * 0.6, 'rgba(120,60,25,.55)');   // sea air
        p.tail([[-31.8, 10.6, 0.2], [-40, 10.6], [-40, 14.6], [-31.8, 14.6, 0.2]], 0.2);
      });
      c.front.draw(p => {
        base(p, s, 7); dust(p);
        p.fill([[-9, 8.6], [12.2, 8.6, 0.6], [12.2, 13.8, 0.6], [-9, 13.8]], '#1a1b1d', 0.4); for (let y = 9.2; y < 13.6; y += 0.8) p.rect(-1, y, 7, y + 0.26, '#a9aeb3'); p.edge([[-9, 8.6], [12.2, 8.6, 0.6], [12.2, 13.8, 0.6], [-9, 13.8]], '#d5d9dc', 0.4, 0.4);
        p.fill([[-2, 10.6], [2, 10.6], [2, 11.8], [-2, 11.8]], '#d5d9dc', 0.2); amber(p, [[8.2, 5], [11.8, 5], [11.8, 6.1], [8.2, 6.1]]); p.gap([[-1, 14.5], [10.6, 14.5], [14, 15.4]]);
        p.glass(screen(s, 17.2, 23, 0.86), 0.8, 0.8); p.line([[1.4, 17.4], [5.4, 17.8], [9.6, 18.8]], '#0a0a0b', 0.34);
      });
      c.rear.draw(p => {
        base(p, s, 7); dust(p);
        cut(p, [-1, 7.6], [11.2, 7.6], [11.2, 17]); for (const z of [3, 7]) p.line([[z, 9], [z, 11]], 'rgba(0,0,0,.14)', 0.5);
        p.tail([[11.7, 9.6, 0.2], [11.7, 15, 0.2], [18, 15], [18, 9.6]], 0.2, () => { p.rect(11, 9.4, 18, 10.8, '#e9e4dc'); p.rect(11, 13.4, 18, 15.2, '#e88418'); });
        p.glass([[-9, 18], [8.4, 18, 0.8], [7.6, 22.4, 0.9], [-9, 22.4]], 0.6, 0.5);
      });
      P.datsun = cell(1130, 226, 1, 0, 200, 0, 28); P.datsun.raw((x, w, h) => { x.fillStyle = '#e4e2d9'; x.fillRect(0, 0, w, h); x.fillStyle = '#9a2a22'; x.font = 'bold 25px "Arial Narrow", Arial, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('D A T S U N', w / 2, h / 2 + 2); });
    }
    { // ---- Beetle
      const s = SHAPES.beetle, c = C.beetle;
      c.side.draw(p => {
        base(p, s, 8);
        p.gap([[11.6, 23], [11.8, 15], [11, 9], [9.8, 5.6]]); p.gap([[-6.6, 25], [-7, 18], [-6.8, 10], [-6, 5.6]]); p.gap([[9.8, 5.5], [-6, 5.5]]);
        strip(p, [[29, 11.2], [22, 13.6], [12, 14.6], [-8, 14.8], [-18, 14.2], [-26, 11.6]], 0.36); p.oval(-3.6, 13.6, 1.9, 0.7, 'rgba(0,0,0,.3)');
        const F = y => pillarX(s, y, 0.42);
        p.glass([[F(16.6) - 0.4, 16.6, 0.6], [F(22.6) - 0.7, 23.2, 1.2], [-3, 24.4, 0.6], [-5.6, 24.2, 0.8], [-6, 16.6, 0.8]], 0.7, 0.6); p.line([[4.6, 16.8], [3.6, 23.8]], '#2a2c2f', 0.35);
        p.glass([[-8.2, 17, 0.9], [-8, 23.8, 1.2], [-13.6, 23, 2], [-17.4, 19.6, 1.4], [-18, 17.2, 0.9]], 0.9, 0.6);
        for (const x of [-20.6, -21.4, -22.2, -23]) p.line([[x, 16.4], [x - 0.7, 18.2]], 'rgba(0,0,0,.35)', 0.26);
      });
      c.front.draw(p => {
        base(p, s, 7); p.gap([[-1, 6.4], [3, 6.6], [6.4, 9], [8.4, 13], [9.4, 15.6]]); strip(p, [[0, 9.5], [0, 15.4]], 0.4); p.oval(0, 13.6, 1, 1, '#e6e9ec'); p.oval(0, 13.6, 0.72, 0.72, '#24508a');
        p.glass(screen(s, 17, 23.2, 0.85), 1.4, 0.8); p.edge(screen(s, 16.8, 23.4, 0.87), '#dfe3e6', 0.26, 1.2); p.line([[1, 17.2], [4.6, 17.6], [8, 18.8]], '#0a0a0b', 0.3);
      });
      c.rear.draw(p => {
        base(p, s, 7); p.gap([[-1, 5.6], [4.4, 5.8], [6.8, 8.4], [6.4, 12.6], [4, 14.8], [-1, 15.4]]);
        for (let i = 0; i < 4; i++) { p.rect(0.8 + i * 0.95, 13.2, 1.3 + i * 0.95, 14.6, 'rgba(0,0,0,.55)'); p.rect(-9, 15.9 + i * 0.4, 6 - i * 0.3, 16.05 + i * 0.4, 'rgba(0,0,0,.5)'); }
        p.glass([[-9, 18.2], [7, 18.2, 1.4], [5.4, 22.6, 1.5], [-9, 23]], 1.2, 0.7); p.edge([[-9, 18], [7.3, 18, 1.4], [5.6, 22.8, 1.5], [-9, 23.2]], '#dfe3e6', 0.26, 1.2);
      });
    }
    { // ---- Kombi
      const s = SHAPES.kombi, c = C.kombi, W = '#f3f0e6', two = p => { base(p, s); p.rect(-60, 18.8, 60, 60, W); p.shade(33, 29, 0.0); };
      c.side.draw(p => {
        two(p); strip(p, [[36, 18.8], [-38, 18.8]], 0.5); p.line([[37, 18], [-39, 18]], 'rgba(0,0,0,.18)', 0.5);
        p.gap([[29.6, 30], [30.4, 20], [28.8, 13], [27.2, 5.6]]); p.gap([[13.6, 31], [13.5, 5.6]]); p.gap([[27.2, 5.5], [13.5, 5.5]]);
        p.gap([[12, 31], [12, 5.4]]); p.gap([[-6, 31], [-6, 5.4]]); p.gap([[12, 5.4], [-6, 5.4]]); p.rect(-32, 19.7, -6, 20.2, 'rgba(0,0,0,.45)');   // the sliding door and its rail
        const F = y => pillarX(s, y, 0.42);
        p.glass([[F(21.8) - 0.6, 21.6, 0.5], [F(29.4) - 0.8, 29.5, 0.9], [14.8, 30, 0.7], [14.8, 21.6, 0.6]], 0.6, 0.6); p.line([[23.2, 21.8], [22.6, 29.6]], '#2a2c2f', 0.45);
        for (const [a, b] of [[10.8, -4.6], [-7.4, -19.6], [-21.6, -33]]) p.glass([[a, 21.6, 1.1], [a, 29.9, 1.1], [b, 29.9, 1.1], [b, 21.6, 1.1]], 1, 0.7);
        p.line([[3, 21.8], [3, 29.8]], '#c9ced3', 0.4); for (const [a, b] of [[10.4, -4.2], [-7.8, -19.2], [-22, -32.6]]) for (const x of [a, b]) p.rect(x - 0.9, 22, x + 0.9, 29.6, 'rgba(226,120,60,.9)');   // orange curtains
        for (let i = 0; i < 6; i++) p.rect(-35 + i * 0.95, 24.2, -34.6 + i * 0.95, 28.6, 'rgba(0,0,0,.42)');
        for (const x of [15.6, -4]) p.oval(x + 0.4, 17, 2, 0.8, 'rgba(0,0,0,.35)');
        amber(p, [[33.6, 12], [35.4, 12], [35.4, 13], [33.6, 13]]); p.rect(-40, 10.6, -36, 11.6, '#a30d10');
        // flowers. Of course there are flowers
        for (const [x, y, r, k] of [[3.4, 12.2, 2.5, '#f6f1e2'], [-1.4, 8.6, 1.6, '#f2a33a'], [8, 8.4, 1.7, '#e0573a'], [-31.6, 13, 2.1, '#f2a33a'], [-34.6, 8.8, 1.4, '#f6f1e2'], [20.6, 15.6, 1.5, '#e0573a']]) { for (let i = 0; i < 6; i++) { const a = i * 1.047 + x; p.oval(x + Math.cos(a) * r * 0.66, y + Math.sin(a) * r * 0.66, r * 0.42, r * 0.42, k); } p.oval(x, y, r * 0.38, r * 0.38, k === '#f2a33a' ? '#7a3a1a' : '#f5c63c'); }
      });
      c.front.draw(p => {
        two(p); strip(p, [[-1, 18.8], [16, 18.8]], 0.5);
        p.fill([[-9, 16.4], [8.6, 16.4, 0.4], [8.6, 18.2, 0.4], [-9, 18.2]], '#1a1c1e', 0.3); for (let y = 16.7; y < 18; y += 0.45) p.rect(-1, y, 8.4, y + 0.16, '#4f9fd2');   // fresh-air grille
        p.ring(0, 12, 3.2, '#2f6f9c', 0.9); p.ring(0, 12, 3.2, W, 0.62); for (const k of [-1, 1]) { p.line([[k * 1.5, 14.7], [0, 12.2]], W, 0.6); p.line([[k * 2.9, 12.8], [k * 1.4, 9.4], [k * 1.4, 9.4]], W, 0.6); p.line([[k * 1.4, 9.4], [0, 11.6]], W, 0.6); }
        amber(p, [[8.6, 14.6], [12.2, 14.6], [12.2, 15.8], [8.6, 15.8]], 0.4);
        p.glass(screen(s, 21.2, 29.8, 0.88), 1.9, 0.9); p.line([[1.6, 21.5], [6, 22], [10.8, 23.4]], '#0a0a0b', 0.36); p.line([[-6, 21.5], [-1, 21.9], [3.6, 23.2]], '#0a0a0b', 0.36);
      });
      c.rear.draw(p => {
        two(p); strip(p, [[-1, 18.8], [16, 18.8]], 0.4); cut(p, [-1, 9.6], [9.8, 9.6], [9.8, 16.7], [-1, 16.7]); cut(p, [-1, 17.7], [11.8, 17.7], [11.4, 30.6], [-1, 30.8]);
        p.glass([[-9, 21.6], [10, 21.6, 1.2], [9.4, 29, 1.2], [-9, 29]], 1, 0.7); for (let i = 0; i < 3; i++) p.rect(-9, 22.6 + i * 0.1, 9, 22.7 + i * 0.1, 'rgba(255,255,255,.05)');
        p.tail([[12, 11.8, 0.5], [12, 16.8, 0.5], [14.2, 16.8, 0.5], [14.2, 11.8, 0.5]], 0.5, () => { p.rect(11, 15.2, 15, 17, '#e88418'); p.rect(11, 11.6, 15, 12.8, '#e9e4dc'); }); p.edge([[12, 11.8, 0.5], [12, 16.8, 0.5], [14.2, 16.8, 0.5], [14.2, 11.8, 0.5]], '#e6e9ec', 0.3, 0.5);
        for (const [z, w] of [[1, 0.5], [2.4, 0.5], [3.8, 0.5], [5.2, 0.5]]) p.rect(z, 15.2, z + w, 16.2, '#dfe3e6');
        p.fill([[4, 11], [8.4, 11], [8.4, 13.4], [4, 13.4]], '#f2c230', 0.2); p.fill([[4.4, 12.3], [8, 12.3], [8, 13], [4.4, 13]], '#c8321f', 0.1);   // a bumper sticker
      });
    }
    // ---- small things: plates (black and silver, CA for Cape Town), a sealed-beam lamp, wheels
    const F1 = '"Arial Narrow", Arial, sans-serif', small = (n, i, j, w, h, fn) => { P[n] = cell(1100 + i, 1100 + j, 1, 0, w, 0, h); P[n].raw(fn); };
    [['cortina', 'CA 74-1975'], ['kombi', 'CA 69-4200'], ['beetle', 'CA 118-306'], ['bakkie', 'CA 427-91'], ['valiant', 'CA 5-1970']].forEach(([n, t], i) => small('p_' + n, 0, i * 54, 224, 48, (x, w, h) => {
      x.fillStyle = '#0d0d0f'; x.fillRect(0, 0, w, h); x.strokeStyle = '#b9bcc0'; x.lineWidth = 3; x.strokeRect(3, 3, w - 6, h - 6); x.fillStyle = '#eceeea'; x.font = 'bold 37px ' + F1; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(t, w / 2, h / 2 + 2, w - 20); }));
    small('beam', 240, 0, 128, 128, (x, w) => {   // fluted glass over a silver bowl
      x.fillStyle = '#d3dadf'; x.fillRect(0, 0, w, w); const g = x.createRadialGradient(56, 52, 4, 64, 64, 62); g.addColorStop(0, '#ffffff'); g.addColorStop(0.3, '#e9eff2'); g.addColorStop(0.75, '#9aa6ae'); g.addColorStop(1, '#69747c'); x.fillStyle = g; x.beginPath(); x.arc(64, 64, 62, 0, 7); x.fill();
      for (let i = -56; i < 60; i += 9) { x.fillStyle = 'rgba(70,82,92,.3)'; x.fillRect(64 + i, 4, 2, 120); x.fillStyle = 'rgba(255,255,255,.45)'; x.fillRect(66 + i, 4, 2, 120); } x.fillStyle = 'rgba(80,90,100,.35)'; x.fillRect(4, 62, 120, 2.4); x.fillStyle = 'rgba(255,255,255,.8)'; x.beginPath(); x.ellipse(44, 36, 16, 9, -0.6, 0, 7); x.fill(); });
    const cap = (c, r, a = '#ffffff', b = '#8d959c') => { disc(c, r + 1.5, 'rgba(0,0,0,.4)'); disc(c, r, metal(c, a, b)); c.beginPath(); c.ellipse(-r * 0.3, -r * 0.38, r * 0.34, r * 0.2, -0.7, 0, 7); c.fillStyle = 'rgba(255,255,255,.9)'; c.fill(); lipRing(c, r * 0.62, 1.6, 'rgba(70,78,86,.5)'); };
    rim('rcort', 0, c => { disc(c, 62, '#1c1d1f'); disc(c, 60, metal(c, '#c9ced2', '#7d848b')); for (let k = 0; k < 8; k++) { c.save(); c.rotate(k / 8 * 6.2832); c.beginPath(); c.moveTo(27, -9); c.lineTo(50, -13); c.lineTo(50, 13); c.lineTo(27, 9); c.closePath(); c.fillStyle = '#17181a'; c.fill(); c.strokeStyle = '#eef1f3'; c.lineWidth = 2; c.stroke(); c.restore(); } lipRing(c, 57, 6, metal(c, '#ffffff', '#8a9198')); cap(c, 20); nuts(c, 4, 26, 2.6, '#4a5056'); });
    rim('rval', 1, c => { disc(c, 62, '#5c1220'); lipRing(c, 60, 4, '#1a1a1c'); lipRing(c, 53, 7, metal(c, '#ffffff', '#8f979e')); for (let k = 0; k < 24; k++) { c.save(); c.rotate(k / 24 * 6.2832); c.fillStyle = k & 1 ? '#eef1f3' : '#7c848b'; c.fillRect(26, -2.6, 22, 5.2); c.restore(); } cap(c, 27); disc(c, 7, '#8a1a2c'); });
    rim('rbak', 2, c => { disc(c, 62, metal(c, '#b9bec2', '#7f858a')); nuts(c, 10, 45, 5.5, '#1a1b1d'); lipRing(c, 58, 5, '#c9ced2'); lipRing(c, 33, 3, '#6e747a'); disc(c, 24, metal(c, '#c9ced2', '#83898f')); nuts(c, 4, 15, 3, '#4a4f55'); disc(c, 8, '#2a2b2d'); for (let k = 0; k < 24; k++) { const a = k * 1.7, r = 24 + (k * 13) % 34; c.fillStyle = 'rgba(130,80,40,.28)'; c.fillRect(Math.cos(a) * r, Math.sin(a) * r, 6, 5); } });
    rim('rbug', 3, c => { disc(c, 62, '#8fc0dc'); lipRing(c, 60, 4, '#dfe9ee'); nuts(c, 12, 47, 4.6, '#2a3a44'); lipRing(c, 39, 2, 'rgba(0,0,0,.25)'); cap(c, 32); });
    rim('rkom', 4, c => { disc(c, 62, '#eeebe0'); lipRing(c, 60, 4, '#bfbcb0'); nuts(c, 12, 47, 4.8, '#3a3a38'); lipRing(c, 38, 2, 'rgba(0,0,0,.25)'); cap(c, 31); });
  },

  // ================================================================ the chrome, the mudguards, what's in the back and who's driving
  make({ THREE, SHAPES, C, P, V3, PI, clamp, lerp, smooth, place, box, ball, tube, rbox, bar, card, tub, house, cabin }) {
    const chrome = { g: 1.5, m: 1 }, col = c => new THREE.Color(c);
    // a blade that follows the car round its corner: half of it, for mirror(). prof: [out from the body, up]
    function bumper(K, s, y, end, { h = 2, out = 1.2, wrap = 7, tuck = 0.96, lo = false, c = CHROME, o = chrome } = {}) {
      const n = end > 0 ? s.nF : s.nR, L = end > 0 ? s.LF : s.LR, X = (end > 0 ? s.F : s.R)(y), a = s.x0 - L, prof = lo ? [[0, -h / 2], [out, -h / 2], [out, h / 2], [0, h / 2]] : [[0, -h * 0.5], [out * 0.7, -h * 0.5], [out, -h * 0.3], [out * 1.25, 0], [out, h * 0.3], [out * 0.7, h * 0.5], [0, h * 0.5]], pts = [];
      const N = lo ? 4 : 12; for (let i = 0; i <= N; i++) { const th = i / N * PI / 2, ze = Math.pow(Math.sin(th), 2 / n), xi = Math.pow(Math.max(0, Math.cos(th)), 2 / n); pts.push([end * (a + (X - a) * xi), ze * s.HW * tuck]); }
      pts.push([end * (a - wrap), s.HW * tuck]);
      { const lim = (end > 0 ? s.wheel.f : -s.wheel.r) + s.AR + 0.4; while (pts.length > 3 && pts[pts.length - 2][0] * end < lim) pts.pop(); if (pts[pts.length - 1][0] * end < lim) pts[pts.length - 1][0] = end * lim; }   // (stops short of the wheel arch)
      const P3 = pts.map((q, i) => { const b = pts[Math.max(0, i - 1)], d = pts[Math.min(pts.length - 1, i + 1)]; let nx = d[1] - b[1], nz = -(d[0] - b[0]); if (end < 0) { nx = -nx; nz = -nz; } if (i === 0) { nx = end; nz = 0; } const l = Math.hypot(nx, nz) || 1; return prof.map(([e, v]) => new V3(q[0] + nx / l * e, y + v, i === 0 ? 0 : q[1] + nz / l * e)); });
      P3.push(P3[P3.length - 1].map(v => new V3(v.x - end * 0.6, v.y, v.z - out)));
      K.skin(P3, () => ({ c: col(c), ...o }), v => new V3(v.x * 0.9, y, v.z * 0.5));
    }
    // a round lamp looking forward: chrome rim, fluted lens
    function lamp(K, x, y, z, r, lo, ry = 0) {
      const g = ball(lo ? 8 : 16, lo ? 2 : 4, 0, 2 * PI, 0, PI * 0.42).toNonIndexed(), q = g.attributes.position.clone(), k = Math.sin(PI * 0.42); let i = 0;
      K.put(place(g, x - r * 0.18, y, z, 0, ry, -PI / 2, r / k, r * 0.55, r / k), '#fff', { g: 1.6, uv: () => { const u = P.beam.uv(64 + q.getZ(i) / k * 60, 64 + q.getX(i) / k * 60); i++; return u; } });
      if (!lo) K.put(place(new THREE.TorusGeometry(r * 1.06, r * 0.15, 6, 22), x + r * 0.02, y, z, 0, PI / 2 + ry), CHROME, chrome);
    }
    const mirror = (K, x, y, z, r = 1.3) => { K.put(bar([x, y - 2.2, z - 1.2], [x + 0.3, y - 0.4, z], 0.22), CHROME, chrome); K.put(place(ball(12, 6), x + 0.4, y, z + 0.2, 0, 0, 0, 0.7, r, r), CHROME, chrome); K.put(place(new THREE.CircleGeometry(r * 0.88, 14), x - 0.24, y, z + 0.2, 0, -PI / 2), '#8fa9bd', { g: 1.5 }); };
    const handle = (K, x, y, z) => { K.put(place(rbox(2.9, 0.5, 0.55, 0.24), x, y, z + 0.35), CHROME, chrome); K.put(place(ball(8, 5), x + 1.6, y, z + 0.15, 0, 0, 0, 0.45, 0.45, 0.3), CHROME, chrome); };
    const plate = (K, n, xf, yf, xr, yr, tilt = 0) => { if (xf) card(K, P['p_' + n], 8.8, 1.9, xf, yf, 0, PI / 2); card(K, P['p_' + n], 8.8, 1.9, xr, yr, 0, -PI / 2, tilt); };
    const pipe = (K, x, y, z, r = 0.65) => { K.put(place(tube(r, r, 3, 12).rotateZ(PI / 2), x, y, z), '#b9bec3', { g: 1.2, m: 0.7 }); K.put(place(new THREE.CircleGeometry(r * 0.8, 10), x - 1.52, y, z, 0, -PI / 2), '#060606', { g: 0 }); };
    // ---- heads: hair for 1975
    const cap = (S, c, x, h, z, r, o = {}) => S(place(ball(14, 8, 0, 2 * PI, 0, PI * (o.down || 0.58)), x - 0.4, h + 0.35, z, 0, 0, o.tilt ?? 0.34, r * (o.k || 1.16), r * (o.k || 1.16), r * (o.k || 1.14)), c);
    const shades = (S, x, h, z, r, lens = '#1a1512', rimC = '#c9a04a') => { for (const k of [-1, 1]) { S(place(ball(8, 5), x + r * 0.93, h + 0.3, z + k * 0.9, 0, 0, 0, 0.22, 0.72, 0.78), lens); S(bar([x + r * 0.9, h + 0.55, z + k * 1.5], [x, h + 0.4, z + k * r * 0.96], 0.1, 0.1, 4), rimC); } S(bar([x + r * 1.0, h + 0.6, z - 0.4], [x + r * 1.0, h + 0.6, z + 0.4], 0.1, 0.1, 4), rimC); };
    const DZ = '#33211a', people = {
      dezzie: { top: '#8a4316', collar: '#f0d29a', hat: (S, x, h, z, r) => { cap(S, DZ, x, h, z, r, { k: 1.22, down: 0.6 }); for (const k of [-1, 1]) { S(place(box(0.9, 2.6, 0.5), x + 0.1, h - 0.9, z + k * r * 0.95), DZ); S(place(ball(7, 5), x - 0.6, h - 0.6, z + k * r * 0.95, 0, 0, 0, 1.4, 1.9, 0.6), DZ); }
        S(place(ball(9, 6), x - 1.3, h - 1.2, z, 0, 0, 0, 1.6, 2.2, 2.2), DZ); S(place(rbox(0.6, 0.6, 2.1, 0.28), x + r * 0.95, h - 0.95, z), DZ); shades(S, x, h, z, r); } },
      surfer: { top: '#2a9d8f', collar: '#f0c4a0', hat: (S, x, h, z, r) => { const H = '#e2c069'; cap(S, H, x, h, z, r, { k: 1.18, down: 0.56 }); S(place(rbox(1.8, 6.4, 4.4, 0.8), x - 1.9, h - 2.6, z), H); for (const k of [-1, 1]) S(place(rbox(1.8, 5, 0.9, 0.4), x - 0.4, h - 2, z + k * 2.35), H);
        S(place(new THREE.TorusGeometry(2.62, 0.28, 5, 20), x - 0.2, h + 0.95, z, PI / 2, 0), '#d63a1f'); } },
      scarf: { top: '#f3e3b3', collar: '#c8324a', hat: (S, x, h, z, r) => { const c = '#c8324a'; S(place(ball(14, 8, 0, 2 * PI, 0, PI * 0.66), x - 0.35, h + 0.2, z, 0, 0, 0.42, r * 1.18, r * 1.2, r * 1.14), c); S(place(ball(7, 5), x + 0.9, h - 2.5, z, 0, 0, 0, 0.8, 0.7, 0.7), c); S(place(new THREE.ConeGeometry(1.5, 2.6, 6), x - 2.6, h - 1.4, z, 0, 0, 2.2), c); shades(S, x, h, z, r, '#101012', '#f3efe4'); } },
      farmer: { top: '#b5a172', collar: '#8a7a52', skin: '#d9a07c', hat: (S, x, h, z, r) => { const c = '#a8925f'; cap(S, '#7a6a5a', x, h - 0.4, z, r, { k: 1.06 }); S(place(new THREE.LatheGeometry([[4.3, -0.25], [4.35, 0], [2.7, 0.12], [2.6, 1.5], [2.1, 2.5], [0, 2.8]].map(q => new THREE.Vector2(...q)), 18), x - 0.2, h + r * 0.5, z, 0, 0, -0.05), c); S(place(tube(2.72, 2.68, 0.7, 16, true), x - 0.2, h + r * 0.5 + 0.55, z), '#4a3a26'); S(place(rbox(0.5, 0.5, 2, 0.24), x + r * 0.95, h - 1, z), '#7a6a5a'); } },
      suit: { top: '#26344e', collar: '#efe9da', hat: (S, x, h, z, r) => { cap(S, '#15110f', x, h, z, r, { k: 1.08, down: 0.54, tilt: 0.42 }); S(place(box(0.3, 2.6, 0.8), x + 2.2, h - 4.4, z), '#a3242c'); shades(S, x, h, z, r, '#1a1512', '#15110f'); } },
    };

    // ---- the Beetle's mudguards: a shell swept over the wheel, its lip turned under
    function guard(K, s, wx, front, lo) {
      const n = lo ? 6 : 16, a0 = front ? 0.02 : 0.16, a1 = PI + (front ? -0.16 : -0.02), pos = [], R = s.wheel.R + 1.5;
      for (let i = 0; i <= n; i++) { const a = lerp(a0, a1, i / n), c = Math.cos(a), sn = Math.sin(a), st = c > 0 === front ? 1.16 : 1.3, up = 1 + 0.12 * Math.max(0, sn), q = (r, z) => new V3(wx + c * r * st, s.wheel.R - 0.4 + sn * r * up, z);
        pos.push(lo ? [q(R + 2, 5.5), q(R + 3, 9), q(R + 1.6, 13.4), q(R - 0.2, 14.6)] : [q(R - 1, 4.4), q(R + 1.4, 5.2), q(R + 2.9, 6.6), q(R + 3.3, 8.6), q(R + 3, 10.6), q(R + 2.1, 12.8), q(R + 0.9, 14.1), q(R - 0.3, 14.7), q(R - 0.9, 14.5), q(R - 1, 13.6)]); }
      K.skin(pos, (i, j) => ({ c: col(j > 7 ? '#3f5a68' : s.paint), g: j > 7 ? 0.2 : 1, m: 0.08 }), () => new V3(wx, 5, 8));
    }
    const dog = (K, x, y, z) => {   // a Ridgeback, very pleased with himself
      const S = (g, c = '#a0693a') => K.put(g, c, { g: 0.08 });
      S(place(ball(12, 8), x, y + 6.4, z, 0, 0, 0.1, 4.4, 2, 1.7)); S(place(ball(10, 7), x + 2.6, y + 6.8, z, 0, 0, 0.3, 2.3, 2.3, 1.8)); S(bar([x + 3.4, y + 7.4, z], [x + 5.2, y + 10, z], 1.4, 1)); S(place(ball(10, 7), x + 5.8, y + 10.6, z, 0, 0, 0, 1.7, 1.4, 1.3)); S(place(ball(8, 5), x + 7.4, y + 10.1, z, 0, 0, -0.1, 1.3, 0.8, 0.8)); S(place(ball(6, 4), x + 8.6, y + 10.3, z, 0, 0, 0, 0.35, 0.35, 0.4), '#17120f');
      S(place(ball(6, 4), x + 7.6, y + 9.3, z, 0, 0, -0.5, 1.1, 0.2, 0.45), '#d9707a');
      for (const k of [-1, 1]) { S(place(ball(7, 5), x + 5.1, y + 10.6, z + k * 1.35, 0.3 * k, 0, 0.3, 0.8, 1.2, 0.3), '#6d4424'); S(place(ball(5, 3), x + 7, y + 11.1, z + k * 0.75, 0, 0, 0, 0.22, 0.25, 0.2), '#17120f'); S(bar([x + 3, y + 5.6, z + k], [x + 3.2, y, z + k], 0.75, 0.5)); S(bar([x - 3, y + 6, z + k], [x - 4, y + 3, z + k], 1.1, 0.6)); S(bar([x - 4, y + 3, z + k], [x - 3.4, y, z + k], 0.55, 0.45)); }
      S(bar([x - 4, y + 7.2, z], [x - 7.4, y + 10.4, z + 0.6], 0.45, 0.2, 5)); S(bar([x + 3.8, y + 8.4, z - 1.1], [x + 4.4, y + 8.2, z + 1.1], 0.5), '#b3262c');
    };
    const crate = (K, x, y, z, ry = 0) => { K.put(place(box(6.6, 5.4, 6.6), x, y + 2.8, z, 0, ry), '#6b4a28', { g: 0.03 }); for (let i = 0; i < 3; i++) for (const [a, b] of [[0, 1], [0, -1], [1, 1], [1, -1]]) K.put(place(box(a ? 0.3 : 7, 1.35, a ? 7 : 0.3).translate(a ? b * 3.5 : 0, 0, a ? 0 : b * 3.5), x, y + 1 + i * 1.9, z, 0, ry), i & 1 ? '#c1965c' : '#b3864c', { g: 0.05 }); };

    return {
      cortina(K, lo) {
        const s = SHAPES.cortina; tub(K, s, lo); house(K, s, lo);
        bumper(K, s, 7.6, 1, { lo, h: 2, wrap: 5 }); bumper(K, s, 8.6, -1, { lo, h: 2, wrap: 6 });
        for (const z of [7.3, 11.2]) lamp(K, 36.5, 12, z, 1.75, lo);
        if (lo) { K.mirror(); plate(K, 'cortina', 37.7, 5.6, -37, 10.9); return true; }
        for (const e of [1, -1]) K.put(place(rbox(1.5, 3.4, 1.3, 0.55), e * 38, e > 0 ? 7.8 : 8.8, 6.6), CHROME, chrome);                      // over-riders
        for (const x of [-1.9, -14.4]) handle(K, x, 14.5, s.HW - 0.05);
        K.mirror();
        { // the bonnet's power bulge
          const g = rbox(22, 1.2, 8.4, 0.58), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i); p.setZ(i, p.getZ(i) * lerp(1, 0.55, (x + 9.5) / 19)); } g.computeVertexNormals(); K.put(place(g, 24, 16.42, 0, 0, 0, -0.03), s.paint, { g: 1, m: s.metal }); }
        mirror(K, 9, 18.2, 15.4); plate(K, 'cortina', 37.7, 5.6, -36.9, 10.9); pipe(K, -35, 3.6, -8.4); K.put(bar([20, 16, 12.4], [16.6, 25, 13], 0.13, 0.08, 5), CHROME, chrome);
        cabin(K, s, { seat: 12.2, x: -4.2, z: 6.3, dash: 9.8, back: -20, rear: -17.6, shelf: 7, shelfW: 20, cloth: '#5a3820', nohead: true, who: people.dezzie });
        K.put(place(rbox(2.2, 1.8, 3.4, 0.6), -22, 18.6, -5), '#a0693a', { g: 0.05 }); K.put(place(ball(8, 6), -20.8, 20, -5, 0, 0, 0, 1.1, 1, 1), '#a0693a', { g: 0.05 });   // the nodding dog
        return true;
      },
      valiant(K, lo) {
        const s = SHAPES.valiant; tub(K, s, lo); house(K, s, lo);
        bumper(K, s, 7, 1, { lo, h: 2.4, wrap: 5, out: 1.4 }); bumper(K, s, 8, -1, { lo, h: 2.4, wrap: 6, out: 1.4 });
        for (const z of [11, 13.9]) lamp(K, 41.3, 12.1, z - 0.2, 1.45, lo);
        if (lo) { K.mirror(); plate(K, 'valiant', 43, 5.2, -42.2, 11.4); return true; }
        for (const e of [1, -1]) K.put(place(rbox(1.7, 4, 1.5, 0.6), e * 43.2, e > 0 ? 7.4 : 8.4, 8), CHROME, chrome);
        for (const x of [-1.9, -14.8]) handle(K, x, 15.4, s.HW);
        K.mirror(); plate(K, 'valiant', 43, 5.2, -42.1, 11.4); mirror(K, 10.4, 19.2, 16.6, 1.4); pipe(K, -40, 3.6, -9); pipe(K, -40, 3.6, -7);
        K.put(place(new THREE.ConeGeometry(0.5, 3, 8).rotateZ(-PI / 2), 39, 17.9, 0), CHROME, chrome); K.put(place(rbox(24, 0.3, 0.5, 0.14), 27, 17.95, 0, 0, 0, -0.012), CHROME, chrome); K.put(bar([-33, 18, 13], [-36, 29, 13.4], 0.13, 0.08, 5), CHROME, chrome);
        cabin(K, s, { seat: 13, x: -4, z: 7, dash: 11, back: -21, rear: -18.6, shelf: 8, shelfW: 22, cloth: '#7d6a55', nohead: true, who: people.suit });
        return true;
      },
      bakkie(K, lo) {
        const s = SHAPES.bakkie, w = s.paint, dirt = '#c9c6bb', S = (g, c, o) => K.put(g, c, o || { g: 0.5 }); tub(K, s, lo); house(K, s, lo);
        bumper(K, s, 7.2, 1, { lo, h: 1.8, wrap: 4 }); lamp(K, 33, 11.2, 9.6, 1.9, lo);
        // the tray: inner sides, the wheel boxes, the rolled rail along the top
        S(place(box(26.4, 6.6, 0.5), -19.4, 13.3, 12.4), dirt); S(place(lo ? box(26.6, 0.9, 1.5) : rbox(26.6, 1, 1.6, 0.45), -19.6, 16.8, 13), w, { g: 0.9 });
        S(place(lo ? box(13, 4, 4) : rbox(13.4, 4.4, 4.2, 1), s.wheel.r, 11.6, 10.6), dirt);
        if (!lo) { handle(K, -2, 14.6, s.HW - 0.1); for (const x of [-11, -27.6]) S(place(rbox(1, 1, 0.8, 0.3), x, 16, 13.9), '#8d9296', { g: 0.8 }); K.put(place(box(0.3, 1.4, 1.2), -33.1, 15.6, 11.8), '#3a3b3d', { g: 0.3 }); }
        K.mirror();
        S(place(box(26.6, 0.6, 25), -19.5, 9.9, 0), '#8f8b80', { g: 0.1 }); if (!lo) for (let z = -10; z <= 10; z += 2.5) S(place(box(26, 0.35, 0.8), -19.5, 10.3, z), '#a19d92', { g: 0.2 });
        S(place(box(0.7, 6.8, 24.8), -6.6, 13.3, 0), w); S(place(box(0.6, 6.8, 24), -32.2, 13.3, 0), dirt); S(place(lo ? box(1.3, 0.9, 25.6) : rbox(1.4, 1, 25.8, 0.45), -32.6, 16.8, 0), w, { g: 0.9 });
        card(K, P.datsun, 15, 2.1, -33.12, 13.4, 0, -PI / 2, 0, 0.5); plate(K, 'bakkie', 33.2, 5.3, -33.4, 6.2);
        crate(K, -27.6, 10.2, -7.2, 0.06); crate(K, -27.2, 10.2, 1, -0.08); if (lo) return true;
        crate(K, -27.4, 15.8, -3.2, 0.14); for (const [a, b, c] of [[-1.8, 0, -1.8], [1.4, 0, -1.6], [-1.5, 0, 1.7], [1.7, 0, 1.6], [0, 0.2, 0], [0.2, 1.7, -0.6], [-0.6, 1.6, 1]]) S(place(ball(8, 6), -27.4 + a, 21.6 + b, -3.2 + c, 0, 0, 0, 1.4, 1.35, 1.4), '#ee8a1e', { g: 0.35 });
        dog(K, -14.4, 10.3, -3); S(place(new THREE.TorusGeometry(2.6, 0.8, 6, 16), -27, 11, 8.6, PI / 2 - 0.1), '#3a6a3a', { g: 0.1 });   // a coil of hosepipe
        S(bar([-31, 10.6, 11], [-9, 17.6, 11.2], 0.4, 0.4, 6), '#b98a52', { g: 0.1 }); K.put(place(rbox(0.5, 4.4, 4.6, 0.2), -9.4, 17.6, 11.2, 0, 0, 1.3), '#7b8086', { g: 0.8 });   // a spade
        for (const k of [-1, 1]) K.put(bar([-7.2, 17, k * 11], [-7.2, 25.6, k * 9.6], 0.42), '#1c1d1f', { g: 0.3 }); K.put(bar([-7.2, 25.6, -9.6], [-7.2, 25.6, 9.6], 0.42), '#1c1d1f', { g: 0.3 });   // the rack behind the cab
        mirror(K, 7.6, 18.6, 14.2, 1.15); pipe(K, -31, 3.7, -8);
        cabin(K, s, { seat: 12.8, x: -0.4, z: 5.7, dash: 9.6, back: -5.6, cloth: '#3b3a36', nohead: true, who: people.farmer });
        return true;
      },
      beetle(K, lo) {
        const s = SHAPES.beetle; tub(K, s, lo); house(K, s, lo);
        guard(K, s, s.wheel.f, true, lo); guard(K, s, s.wheel.r, false, lo);
        K.put(place(lo ? box(20, 1, 4.6) : rbox(20, 1.1, 4.8, 0.5), 0.4, 4.6, 12.4), '#1a1b1c', { g: 0.2 }); if (!lo) K.put(place(rbox(19.6, 0.5, 0.4, 0.18), 0.4, 4.8, 14.9), CHROME, chrome);
        // the lamps, set in the front of the guards and leaning back a little
        K.put(place(ball(lo ? 8 : 16, lo ? 5 : 8), 27.6, 11.4, 11.6, 0, 0, 0.2, 3.4, 2.7, 2.6), s.paint, { g: 1, m: 0.08 }); lamp(K, 30.4, 12, 11.6, 2.15, lo);
        // tail lamps on the back guards
        K.put(place(lo ? box(1.6, 3.4, 2.2) : rbox(2.6, 4.2, 3, 1), -29.6, 10.7, 12, 0, 0, 0.3), CHROME, chrome); card(K, P.trLamp, 2.2, 3.4, -31, 11, 12, -PI / 2, 0.3, 1);
        for (const [e, y, sh] of [[1, 7.4, 3.2], [-1, 7.8, 3.4]]) { const q = { ...s, x0: s.x0 + sh - 1, F: () => s.x0 + sh - 1, R: () => s.x0 + sh - 1, nF: 2.6, nR: 2.6, LF: 9, LR: 9, HW: 14.2 }; bumper(K, q, y, e, { lo, h: 1.5, out: 0.8, wrap: 2, tuck: 1 }); if (!lo) { K.put(place(rbox(1.1, 3.8, 1, 0.45), e * (s.x0 + sh + 0.2), y + 0.5, 6), CHROME, chrome); K.put(bar([e * (s.x0 + sh + 0.1), y + 2.8, 6], [e * (s.x0 + sh - 0.6), y + 2.8, 10.6], 0.32, 0.32, 7), CHROME, chrome); K.put(bar([e * (s.x0 + sh - 1), y, 7], [e * (s.x0 - 3), y - 0.6, 7], 0.6), '#3a3c3e', { g: 0.3 }); } }
        if (!lo) { handle(K, -3.4, 13.8, s.HW - 0.1); K.put(place(ball(10, 6), 23.6, 14.2, 12, 0, 0, 0, 1.5, 0.7, 0.8), '#e88418', { g: 1.2 }); K.put(place(rbox(2.6, 0.5, 1.6, 0.24), 23.6, 13.7, 12), CHROME, chrome); }
        K.mirror(); plate(K, 'beetle', 0, 0, -31.4, 11, 0.3); if (lo) return true;
        for (const z of [-4.6, 4.6]) pipe(K, -30.6, 4.4, z, 0.5); mirror(K, 10.6, 18.6, 13, 1.15); K.put(bar([12.6, 15.6, -11], [9.6, 27, -11.6], 0.13, 0.08, 5), CHROME, chrome);
        cabin(K, s, { seat: 13.8, x: -4.4, z: 5.2, dash: 8.6, dashW: 17.4, back: -14, rear: -15, shelf: 3, shelfW: 14, cloth: '#6a5a48', nohead: true, who: people.scarf });
        return true;
      },
      kombi(K, lo) {
        const s = SHAPES.kombi, W = '#f1eee4', white = { g: 0.9 }; tub(K, s, lo); house(K, s, lo);
        bumper(K, s, 6.8, 1, { lo, h: 2.6, wrap: 3, c: W, o: white, out: 1.3 }); bumper(K, s, 6.8, -1, { lo, h: 2.6, wrap: 4, c: W, o: white, out: 1.3 });
        lamp(K, 37.4, 11.6, 9.9, 2.3, lo, -0.14);
        if (!lo) { handle(K, 15.8, 17, s.HW); handle(K, -4.2, 17, s.HW); K.put(bar([31, 24, 15.2], [33, 26, 18.2], 0.24), '#151517', { g: 0.4 }); K.put(place(rbox(0.8, 4.4, 2.6, 0.38), 33, 25.6, 18.6, 0, 0.1), '#151517', { g: 0.5 }); K.put(place(new THREE.PlaneGeometry(2.1, 3.8), 32.55, 25.6, 18.6, 0, -PI / 2 + 0.1), '#8fa9bd', { g: 1.5 }); }
        if (!lo) { for (const x of [-30, -4, 20]) K.put(bar([x, 31.6, 13], [x, 35.6, 12.2], 0.32), '#a9aeb3', { g: 1, m: 0.7 }); K.put(bar([-31, 35.6, 12.2], [21, 35.6, 12.2], 0.36, 0.36, 7), '#a9aeb3', { g: 1, m: 0.7 }); }
        K.mirror(); plate(K, 'kombi', 39.8, 9.2, -38.7, 8.9);
        if (!lo) for (const x of [-30, -17, -4, 8, 20]) K.put(bar([x, 35.6, -12.2], [x, 35.6, 12.2], 0.3, 0.3, 6), '#a9aeb3', { g: 1, m: 0.7 });
        // two boards up there, one on the other's shoulder: rocker, a pin line and a stringer
        const board = (x, y, z, L, w, c1, c2, n) => { const bend = g => { const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const t = p.getX(i) / L + 0.5; p.setZ(i, p.getZ(i) * (1.12 - 0.3 * t)); p.setY(i, p.getY(i) + 3 * Math.pow(Math.max(0, t - 0.62) / 0.38, 2)); } g.computeVertexNormals(); return g.translate(x, y, z); };
          K.put(bend(ball(n, 6).rotateX(PI / 2).scale(L / 2, 0.8, w)), c1, { g: 0.9 }); for (const k of [-0.42, 0, 0.42]) K.put(bend(ball(n, 4).rotateX(PI / 2).scale(L / 2 * (1 - k * k * 0.5), 0.84, k ? 0.28 : 0.5).translate(0, k ? -0.06 : 0, k * w)), c2, { g: 0.9 }); };
        board(-4, 36.8, -3.8, 52, 4.8, '#f5e9c8', '#d8492a', lo ? 6 : 20); if (!lo) board(-7, 36.8, 6.4, 44, 4.4, '#f2c230', '#1f7f78', 18);
        for (const x of [-20, 10]) if (!lo) K.put(bar([x, 38.2, -9.6], [x, 38.2, 11], 0.22, 0.22, 5), '#2c4f9a', { g: 0.1 });   // straps
        if (lo) return true;
        pipe(K, -37.4, 3.8, -8.6); K.put(bar([30, 31.4, -11], [25, 41, -11.6], 0.14, 0.08, 5), '#17181a');
        K.put(place(box(48, 0.4, 28), -12, 8, 0), '#2b2320', { g: 0.05 }); K.put(place(rbox(9, 4, 26, 1), -30, 17.6, 0), '#d8764a', { g: 0.05 }); K.put(place(rbox(3, 9, 24, 1.2), 9, 21, 0, 0, 0, 0.12), '#8a6a45', { g: 0.05 });   // the bed in the back, the bench
        cabin(K, s, { seat: 19.6, x: 19.4, z: 7, dash: 32.6, back: 12, cloth: '#8a6a45', nohead: true, who: people.surfer });
        return true;
      },
    };
  },
  arms: () => ({ cortina: ['#8a4316', null, [-4.4, 16.4, 14.2]], kombi: ['#2a9d8f', null, [19.6, 22.6, 15.2]] }),
};
