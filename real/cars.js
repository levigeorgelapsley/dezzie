// Dezzie's Donegal Dash: every Donegal vehicle. Polo, post van, Micra, Subaru-style saloon, tractor.
// makeCars(H) returns { polo, van, micra, subaru, tractor }, each (B, addWheelObj) => { arm, tail }, like maps/donegal-cars.js.
//
// Car frame: +x forward, +y up, +z right (right-hand drive, driver at +z), wheels stand on y = 0. About 15.5 to 17 units a metre.
// How it works
//   Body: two smooth skins per car (lower body with the wheel arches cut out, and the glasshouse), built from a few
//   curves (nose, tail, half width, waistline...). Half is built and mirrored.
//   Detail: one 1024 x 1024 sheet, drawn here in code, projected on the skins from the side, front and back: shut lines,
//   lamps, grilles, window outlines, wheels, plates. So shape costs triangles, detail doesn't.
//   Sheet alpha: 1 = solid, about 0.5 = window glass, about 0.25 = tail lamp (glows when braking).
//   Material: one cheap Lambert shader for everything, with a sky reflection worked out from the game's sky colours
//   (no texture reads). Windows are see-through by covering half of each pixel's samples (alpha to coverage), so they
//   are drawn with the solid things: nothing to sort, no blending. Without antialiasing they turn solid dark.
//   Draw calls: 1 body + 4 wheels a car, or 1 for the whole car when it's far off.

export const CAR_SPECS = { polo: { len: 68, wid: 34 }, van: { len: 70, wid: 34 }, micra: { len: 60, wid: 32 }, subaru: { len: 68, wid: 34 }, tractor: { len: 64, wid: 30 } };
export const LIFT = 0.7;  // the road's surface lies about this far above the ground height the game puts cars at
export const FAR = 620;   // units from the camera at which the cheap version takes over

// ext (optional): one more car, described elsewhere (real/garage-cars.js) but made with everything in here: { name, shape, tyre, rim,
// wheel, sleeve, armAt, cells(cell, s), paint(T), make(K, lo, T) }. It gets a sheet of its own, and today's cars aren't drawn or built.
export function makeCars(H, ext) {
  // H.cast: another place's cars (capetown-cars.js), built with the same curves, sheet, shader and kit of parts as Donegal's
  const CAST = H.cast || null;
  const { THREE } = H, SKIN = H.skinC || '#f0c4a0', PI = Math.PI, V3 = THREE.Vector3;
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v, lerp = (a, b, t) => a + (b - a) * t;
  const smooth = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
  // smooth curve through [x, y] keys that never overshoots a key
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

  // ================================================================ the cars' shapes
  // F, R: how far the nose / tail reaches at each height. W: half width by height. T: waistline by x. crown: how much the
  // bonnet / boot rises to its middle. cr: the crease along the side. GF, GR, GW: windscreen, rear screen, half width of
  // the glasshouse by height. roof: its edge height by x. cowl / boot: where the bonnet ends and the boot lid starts.
  const SHAPES = {
    polo: {
      paint: '#ff6c00', metal: 0.4, x0: 34, wheel: { f: 20.6, r: -22.4, R: 5.8, z: 11.9 }, AR: 6.75, sill: 3.3, HW: 14.7,
      F: [[3, 31.2], [4.4, 32.8], [6.5, 33.8], [9.5, 34], [11.5, 33.6], [13.4, 32.6]], R: [[3, 31.8], [4.6, 33.4], [7, 34], [10.8, 33.9], [11.6, 33.2], [14, 33], [17.7, 32.1]],
      nF: 2.5, nR: 2.9, LF: 13, LR: 10,
      W: [[3, -1.3], [4.6, -0.55], [7.5, -0.1], [11, 0.1], [14, 0]], shoulder: 0.42, cr: [[-34, 14.9], [0, 14.3], [20, 13.7], [34, 12.6]],
      T: [[-34, 17.7], [-20, 17.3], [0, 16.9], [14, 16.5], [22, 15.7], [28, 14.7], [32.6, 13.3], [34, 13]], roll: 1.0, crown: 1.5, flare: 0.5,
      GF: [[15, 17.6], [17, 15], [21, 8.6], [24.9, 0.8]], GR: [[15, 32.6], [17.8, 31.7], [21, 29.6], [24.3, 26.4]], GW: [[15, 13.6], [17.2, 13.15], [21, 12], [24.8, 10.1]],
      nG: 2.5, LGF: 6, LGR: 6, roof: [[-27, 23.9], [-17, 24.9], [-6, 25.3], [2, 24.6]], rcrown: 0.9, cowl: 14, boot: -40,
    },
    micra: {
      paint: '#c58fd8', metal: 0.3, x0: 30, wheel: { f: 19.3, r: -19.8, R: 5.6, z: 10.7 }, AR: 6.6, sill: 3.4, HW: 14,
      F: [[3, 27.6], [4.6, 29.3], [7, 30], [9.5, 29.9], [11.5, 29.1], [13.4, 27.6]], R: [[3, 28], [5, 29.6], [8, 30], [10.6, 29.7], [11.4, 29.2], [15, 28.9], [18.4, 27.8]],
      nF: 2.25, nR: 2.5, LF: 15, LR: 12,
      W: [[3, -1.5], [5, -0.6], [8, 0], [12, 0.1], [15, -0.3]], shoulder: 0.5, cr: [[-30, 14.9], [30, 13.4]],
      T: [[-30, 18.4], [-20, 18], [0, 17.3], [12, 17.1], [18, 16.3], [23, 15], [27.6, 13], [30, 12.4]], roll: 1.5, crown: 1.9, flare: 0.7,
      GF: [[15, 18.6], [17.4, 16], [21.5, 9.6], [25.2, 1.4]], GR: [[15, 28.7], [18.4, 27.4], [21.5, 25.9], [24.8, 22.2]], GW: [[15, 13], [17.6, 12.6], [21.5, 11.5], [25, 9.3]],
      nG: 2.3, LGF: 6.5, LGR: 7, roof: [[-26, 23.8], [-15, 25.1], [-6, 25.5], [2, 24.9]], rcrown: 1.2, cowl: 14.6, boot: -40,
    },
    subaru: {
      paint: '#1d47c9', metal: 0.45, x0: 34, wheel: { f: 20.6, r: -18.4, R: 5.9, z: 12.2 }, AR: 6.8, sill: 3, HW: 14.5,
      F: [[2.6, 32.6], [4, 33.8], [6.5, 34], [9.4, 33.6], [11.8, 32.4]], R: [[3, 32], [4.6, 33.6], [8, 34], [11, 33.7], [11.8, 33], [15.6, 32.4]],
      nF: 2.7, nR: 3, LF: 11, LR: 9,
      W: [[2.6, -0.9], [4.4, -0.2], [7.5, 0.1], [11, 0.2], [13.6, 0]], shoulder: 0.5, cr: [[-34, 13.7], [0, 12.9], [34, 11]],
      T: [[-34, 15.6], [-20, 15.6], [0, 15.3], [12, 15], [22, 13.9], [28, 12.8], [32.4, 11.7], [34, 11.4]], roll: 1.1, crown: 1.3, flare: 1.0,
      GF: [[13.6, 17.2], [15.6, 14.6], [19.4, 8.8], [23.2, 2.6]], GR: [[13.6, 26], [16, 24], [19.4, 20.6], [23, 16.6]], GW: [[13.6, 13], [15.6, 12.7], [19.4, 11.7], [23.4, 10]],
      nG: 2.6, LGF: 6, LGR: 5, roof: [[-17, 22.9], [-7, 23.7], [2, 23.2]], rcrown: 0.8, cowl: 13.8, boot: -23,
    },
    van: {
      paint: '#13893a', metal: 0.12, x0: 35, wheel: { f: 21.5, r: -21.5, R: 5.9, z: 12.4 }, AR: 6.9, sill: 3.4, HW: 15.1,
      F: [[3, 32.6], [4.6, 34.2], [7, 35], [10.5, 34.8], [12.5, 34.1], [15, 32.9]], R: [[3, 34.2], [5, 35], [8.4, 35], [9.2, 34.4], [18, 34.2]],
      nF: 2.6, nR: 3, LF: 12, LR: 4,
      W: [[3, -1], [5, -0.3], [8, 0], [14, 0.1], [18, 0]], shoulder: 0.05, cr: [[-35, 14.6], [35, 14.2]],
      T: [[-35, 18], [8, 18], [15, 17.8], [21, 17.3], [27, 16.3], [32.9, 14.8], [35, 14.5]], roll: 0.02, crown: 1.3, flare: 0.45,
      GF: [[16, 23.4], [18, 20.6], [25, 13.9], [31.6, 7]], GR: [[16, 34.3], [24, 34.1], [32, 33.4]], GW: [[16, 15.15], [18, 15.05], [24, 14.7], [31.6, 13.6]],
      nG: 3, LGF: 7, LGR: 4, roof: [[-34, 31.6], [-10, 32.2], [2, 32.1], [8, 31.4]], rcrown: 0.9, cowl: 19.4, boot: -40,
    },
  };
  if (ext) SHAPES[ext.name] = Object.assign({}, ext.shape);
  if (CAST) { for (const n in SHAPES) delete SHAPES[n]; Object.assign(SHAPES, CAST.shapes()); }
  for (const n in SHAPES) { const s = SHAPES[n]; s.name = n; for (const k of ['F', 'R', 'W', 'cr', 'T', 'GF', 'GR', 'GW', 'roof']) s[k] = key(s[k]); }

  // ================================================================ the sheet
  const SZ = CAST ? 2048 : 1024, cv = document.createElement('canvas'); cv.width = cv.height = SZ;
  const cx = cv.getContext('2d', { willReadFrequently: true });
  cx.fillStyle = '#fff'; cx.fillRect(0, 0, SZ, SZ);
  // a cell shows u0..u1 across, v0..v1 up (in car units); draw() gets a pen working in those units
  function cell(px, py, s, u0, u1, v0, v1) {
    const w = (u1 - u0) * s, h = (v1 - v0) * s;
    return {
      uv: (u, v) => [(px + (clamp(u, u0, u1) - u0) * s) / SZ, 1 - (py + (v1 - clamp(v, v0, v1)) * s) / SZ],
      draw(fn) { cx.save(); cx.beginPath(); cx.rect(px, py, w, h); cx.clip(); cx.setTransform(s, 0, 0, -s, px - u0 * s, py + v1 * s); fn(pen); cx.restore(); },
      raw(fn) { cx.save(); cx.beginPath(); cx.rect(px, py, w, h); cx.clip(); cx.translate(px, py); fn(cx, w, h); cx.restore(); },
    };
  }
  const pen = {
    // closed shape with rounded corners (a point can bring its own radius: [x, y, r])
    path(pts, r = 0) {
      const n = pts.length; cx.beginPath();
      if (!r) { pts.forEach((p, i) => i ? cx.lineTo(p[0], p[1]) : cx.moveTo(p[0], p[1])); cx.closePath(); return; }
      const a = pts[n - 1], b = pts[0]; cx.moveTo((a[0] + b[0]) / 2, (a[1] + b[1]) / 2);
      for (let i = 0; i < n; i++) { const p = pts[i], q = pts[(i + 1) % n]; cx.arcTo(p[0], p[1], (p[0] + q[0]) / 2, (p[1] + q[1]) / 2, p[2] ?? r); }
      cx.closePath();
    },
    fill(pts, c, r) { pen.path(pts, r); cx.fillStyle = c; cx.fill(); },
    edge(pts, c, w, r) { pen.path(pts, r); cx.strokeStyle = c; cx.lineWidth = w; cx.lineJoin = 'round'; cx.stroke(); },
    rect(a, b, c, d, col) { cx.fillStyle = col; cx.fillRect(Math.min(a, c), Math.min(b, d), Math.abs(c - a), Math.abs(d - b)); },
    line(pts, c, w) { // smooth open line
      cx.beginPath(); cx.moveTo(...pts[0]);
      if (pts.length === 2) cx.lineTo(...pts[1]);
      else { for (let i = 1; i < pts.length - 2; i++) cx.quadraticCurveTo(...pts[i], (pts[i][0] + pts[i + 1][0]) / 2, (pts[i][1] + pts[i + 1][1]) / 2); const n = pts.length; cx.quadraticCurveTo(...pts[n - 2], ...pts[n - 1]); }
      cx.strokeStyle = c; cx.lineWidth = w; cx.lineCap = 'round'; cx.stroke();
    },
    gap(pts) { pen.line(pts.map(p => [p[0] + 0.16, p[1] - 0.1]), 'rgba(255,255,255,.22)', 0.18); pen.line(pts, 'rgba(8,6,10,.85)', 0.22); }, // a shut line: dark, with a light edge
    oval(x, y, a, b, c) { cx.beginPath(); cx.ellipse(x, y, a, b, 0, 0, 7); cx.fillStyle = c; cx.fill(); },
    ring(x, y, r, c, w) { cx.beginPath(); cx.arc(x, y, r, 0, 7); cx.strokeStyle = c; cx.lineWidth = w; cx.stroke(); },
    shade(y0, y1, a, x0 = -40, x1 = 40) { const g = cx.createLinearGradient(0, y0, 0, y1); g.addColorStop(0, `rgba(0,0,0,${a})`); g.addColorStop(1, 'rgba(0,0,0,0)'); cx.fillStyle = g; cx.fillRect(x0, y0, x1 - x0, y1 - y0); },
    glass(pts, r = 0.9, seal = 0.7) { // rubber seal, dark glass, and the alpha that says "window"
      pen.edge(pts, '#0c0c0e', seal, r); pen.fill(pts, '#0b1115', r);
      cx.globalCompositeOperation = 'destination-out'; pen.fill(pts, 'rgba(0,0,0,.5)', r); cx.globalCompositeOperation = 'source-over';
    },
    tail(pts, r = 0.6, inner) {   // inner: other lenses inside the lamp
      pen.edge(pts, '#140405', 0.45, r); pen.fill(pts, '#b30a0c', r);
      cx.save(); pen.path(pts, r); cx.clip(); // moulded bars in the lens
      const ys = pts.map(p => p[1]), a = Math.min(...ys), b = Math.max(...ys); for (let y = a + 0.7; y < b; y += 1.1) pen.rect(-40, y, 40, y + 0.32, 'rgba(255,90,70,.55)'); if (inner) inner(); cx.restore();
      cx.globalCompositeOperation = 'destination-out'; pen.fill(pts, 'rgba(0,0,0,.75)', r); cx.globalCompositeOperation = 'source-over';
    },
    lamp(x, y, r) { // a projector lamp in its bowl
      pen.oval(x, y, r * 1.18, r * 1.18, '#1a1c1f'); pen.oval(x, y, r, r, '#c3ccd3'); pen.oval(x, y, r * 0.66, r * 0.66, '#5c666e'); pen.oval(x - r * 0.1, y + r * 0.1, r * 0.5, r * 0.5, '#f4f8fb');
    },
  };
  const ROW = CAST ? CAST.rows : { polo: [0, 9.4], subaru: [236, 8], micra: [420, 8], van: [624, 7] }, YR = CAST ? CAST.yr : { polo: [2.4, 26.6], subaru: [2, 24.6], micra: [2.4, 27], van: [2.4, 34] };
  const C = {};   // cells by car: side, front, rear
  for (const n in SHAPES) {
    if (ext) { if (n === ext.name) C[n] = ext.cells(cell, SHAPES[n]); continue; }
    const s = SHAPES[n], [py, k, o = 0] = ROW[n], [y0, y1] = YR[n], X = s.x0 + 1, HZ = CAST ? 17.4 : 16;
    C[n] = { side: cell(o, py, k, -X, X, y0, y1), front: cell(o + 2 * X * k + 4, py, k, -0.6, HZ, y0, y1), rear: cell(o + 2 * X * k + 8 + (HZ + 0.6) * k, py, k, -0.6, HZ, y0, y1) };
  }
  const base = (p, s, y0 = 9) => { p.rect(-60, 0, 60, 60, s.paint); p.shade(2, y0, 0.5, -60, 60); };
  const creaseLine = (p, s) => { const at = o => Array.from({ length: 24 }, (_, i) => { const x = lerp(-s.x0, s.x0, i / 23); return [x, s.cr(x) + o]; }); p.line(at(0.35), 'rgba(255,255,255,.2)', 0.45); p.line(at(-0.5), 'rgba(0,0,0,.16)', 0.8); };
  // the windscreen and back window follow the glasshouse curves; f = share of the half width that is glass
  const screen = (s, y0, y1, f, cut = 0.5) => { const a = []; for (let i = 0; i <= 6; i++) { const y = lerp(y0, y1, i / 6); a.push([s.GW(y) * f, y, i === 0 || i === 6 ? cut * 2 : 0.01]); } return [[-6, y0], ...a, [-6, y1]]; };
  const mesh = (p, a, b, c, d, st = 0.75) => { for (let y = b + st * 0.6; y < d; y += st) p.rect(a, y, c, y + st * 0.35, '#33363a'); };
  const pillarX = (s, y, k = 0.66) => s.GF(y) - s.LGF * k;    // where the side glass may start, behind the windscreen pillar

  if (!CAST && !ext) { // ---- Polo
    const s = SHAPES.polo, c = C.polo;
    c.side.draw(p => {
      base(p, s); creaseLine(p, s);
      p.fill([[13.4, 3], [13.4, 4.7], [-15, 4.7], [-15, 3]], '#17171a');                                       // sill trim
      p.gap([[10.6, 17], [10.9, 14.5], [10.8, 10.5], [10.2, 7], [9.8, 5]]);                                     // doors
      p.gap([[-5.2, 17.2], [-5.3, 12], [-5.2, 5]]); p.gap([[-20.6, 17.4], [-19.6, 15], [-17, 12], [-15.4, 9.5], [-14.8, 7], [-14.8, 5]]); p.gap([[9.8, 5], [-14.8, 5]]);
      p.gap([[27.5, 11.2], [29.5, 11.1], [33, 11]]); p.gap([[-28.6, 10.9], [-31, 11.1], [-35, 11.1]]);          // bumper seams
      p.edge([[-24.4, 13.6], [-21.8, 13.6], [-21.8, 16], [-24.4, 16]], 'rgba(8,6,10,.7)', 0.2, 0.7);            // fuel flap
      for (const x of [-2.2, -17]) p.oval(x, 14.95, 2, 0.75, 'rgba(0,0,0,.45)');
      const top = x => s.roof(x) - 0.95, F = y => pillarX(s, y);
      p.fill([[F(17.3) + 0.7, 17.2, 0.3], [F(23.9) + 0.3, 24.2], [-8, 24.6], [-16, 24.4, 3], [-22.4, 23, 0.8], [-24, 20.6, 0.5], [-17, 17.5, 1]], '#101013', 0.5); // black surround
      p.glass([[F(17.7) - 0.6, 17.7, 0.4], [F(23.4) - 0.9, 23.5, 0.8], [-3.6, top(-3.6)], [-3.6, 17.8, 0.3]], 0.5, 0.3);
      p.glass([[-5.6, 17.8, 0.3], [-5.6, top(-5.6), 0.3], [-15, top(-15), 2], [-18.4, 23.1, 0.5], [-18.6, 18.9, 0.6], [-16, 17.95, 0.8]], 0.4, 0.3);
      p.glass([[-19.6, 19.4, 0.2], [-19.4, 22.8, 0.3], [-21.6, 22.3, 0.4], [-22.7, 20.7, 0.4]], 0.3, 0.2);
      p.line([[F(17.3) + 0.6, 17.15], [-10, 17.3], [-17, 17.4], [-24, 20.4]], '#c9cdd2', 0.22);
      p.tail([[-27.8, 15.9, 1.6], [-36, 16.5], [-36, 12.5], [-28.8, 12.7, 1]]);
      p.fill([[24.2, 14.1, 0.1], [36, 13.45], [36, 11.1], [27.8, 11.2, 0.5], [26.4, 12.2, 0.8]], '#17191c', 0.4); p.fill([[26, 13.5, 0.1], [36, 13.05], [36, 11.6], [28.2, 11.65, 0.4], [27, 12.6, 0.6]], '#8d979f', 0.3); p.line([[36, 12], [28.9, 12], [27.4, 12.8]], '#ffffff', 0.3);
    });
    c.front.draw(p => {
      base(p, s, 7);
      p.fill([[-9, 3.7], [9.4, 3.7, 1], [8.4, 7.4, 0.8], [-9, 7.4]], '#0d0d0f', 0.6); mesh(p, -1, 3.7, 8.2, 7.2); p.line([[0, 3.55], [10, 3.55], [13, 4.6]], '#17171a', 0.9);
      p.fill([[9.6, 4.8, 0.6], [12.1, 5.2, 0.6], [12, 7.6, 0.7], [9.1, 7.5, 0.7]], '#121214', 0.5); p.lamp(10.8, 6.3, 0.85);
      p.fill([[-9, 11], [6.6, 11, 0.4], [6.2, 13], [-9, 13]], '#101013', 0.2); mesh(p, -1, 11.1, 6.2, 12.8, 0.6); p.line([[0, 11.05], [6, 11.05], [13.6, 11.35]], '#d5dade', 0.24);
      p.fill([[6, 11.2, 0.3], [5.8, 13, 0.4], [16, 13.7], [16, 11.1]], '#17191c', 0.4); p.fill([[6.8, 11.6, 0.3], [6.7, 12.7, 0.4], [16, 13.2], [16, 11.6]], '#8d979f', 0.3);
      p.lamp(8.1, 12.2, 0.58); p.lamp(10.8, 12.35, 0.62); p.line([[6.9, 11.55], [10, 11.6], [14, 12.2]], '#ffffff', 0.3);
      p.oval(0, 12.1, 0.98, 0.98, '#d3d8dc'); p.ring(0, 12.1, 0.62, '#868c93', 0.18);
      p.gap([[-1, 13.15], [6, 13.2], [14, 13.9]]);
      p.rect(-1, 15.6, 16, 17.5, '#0e0e10'); p.glass(screen(s, 17.4, 24.1, 0.85), 0.8, 0.9);
      p.line([[-1, 17.5], [6, 17.9], [10.4, 18.4]], '#08080a', 0.4);
    });
    c.rear.draw(p => {
      base(p, s, 7);
      p.fill([[-9, 2], [15, 2], [14, 5.6, 1], [-9, 5.4]], '#141416', 0.6); p.rect(-1, 4.4, 10, 4.6, '#3a3a3e'); p.fill([[9.6, 6], [13, 6.2], [13, 7], [9.6, 6.8]], '#8f1010', 0.2);
      p.fill([[-9, 7.4], [8.3, 7.4], [8.7, 10.6, 0.8], [-9, 10.6]], 'rgba(0,0,0,.3)', 0.6);
      p.gap([[-1, 6.9], [9, 6.9], [9.6, 8.5], [10.2, 11.1], [16, 11.1]]); p.gap([[8, 12.4], [8.2, 16.4], [9, 18.4]]);
      p.tail([[7.6, 12.6, 0.6], [7, 15.9, 0.9], [16, 16.6], [16, 12.4]], 0.6, () => p.fill([[8.4, 13, 0.3], [8.2, 13.8, 0.3], [11, 13.9], [11, 13]], '#d9cfca', 0.2));
      p.line([[0, 15.4], [7.2, 15.4]], 'rgba(255,255,255,.25)', 0.25); p.oval(0, 14.1, 1.05, 1.05, '#3a3d42'); p.oval(0, 14.1, 0.92, 0.92, '#cfd4d9'); p.ring(0, 14.1, 0.6, '#868c93', 0.16);
      p.glass(screen(s, 18.2, 23.2, 0.83), 1, 0.9); p.tail([[-3, 23.6], [3.2, 23.6], [3, 24.1], [-3, 24.1]], 0.1); p.line([[0, 18.5], [4, 18.8], [7.4, 19.3]], '#08080a', 0.36);
    });
  }
  if (!CAST && !ext) { // ---- Bridie's Micra
    const s = SHAPES.micra, c = C.micra;
    c.side.draw(p => {
      base(p, s);
      p.fill([[12.6, 3], [12.6, 4.5], [-13, 4.5], [-13, 3]], '#1b1b1d');
      p.gap([[11, 17.4], [11.2, 14], [10.6, 9], [9.8, 5]]); p.gap([[-3.8, 17.6], [-3.9, 11], [-3.8, 5]]); p.gap([[-18, 18.2], [-17, 15.5], [-14.4, 12], [-13, 9], [-12.4, 5]]); p.gap([[9.8, 4.9], [-12.4, 4.9]]);
      p.gap([[-26, 11], [-28, 11.1], [-31, 11.1]]); 
      p.fill([[10.4, 8.9], [-3.1, 8.9], [-3.1, 10], [10.5, 10]], '#2a2730', 0.45); p.fill([[-4.6, 8.9], [-12.2, 8.9], [-12.8, 10], [-4.6, 10]], '#2a2730', 0.45);
      p.edge([[-22.6, 13], [-20, 13], [-20, 15.6], [-22.6, 15.6]], 'rgba(20,8,24,.7)', 0.2, 1.25);
      for (const x of [-1.2, -14.2]) p.oval(x, 15.3, 1.9, 0.75, 'rgba(20,8,24,.45)');
      const F = y => pillarX(s, y, 0.7), top = x => s.roof(x) - 1.1;
      p.glass([[F(18) - 0.6, 18, 0.5], [F(21.5) - 0.9, 21.5, 6], [F(24) - 0.8, 24, 2], [-2.8, top(-2.8), 0.3], [-2.8, 18.1, 0.3]], 0.5, 0.65);
      p.glass([[-4.6, 18.1, 0.3], [-4.6, top(-4.6), 0.3], [-11, top(-11), 3], [-17, 22.7, 2.6], [-20, 18.7, 1.4]], 0.5, 0.65);
      p.tail([[-22, 18.6, 1.5], [-33, 19.4], [-33, 12.7], [-23.7, 12.8, 1.5]], 0.8);
    });
    c.front.draw(p => {
      base(p, s, 7);
      p.fill([[-6, 3.9], [6, 4.2, 2], [8.4, 5.4, 0.8], [7.2, 6.6, 1.2], [3, 6.2, 3], [-6, 6.1]], '#0d0d0f', 1); p.line([[0, 5.1], [4.6, 5.15], [7.4, 5.8]], '#4a4a4e', 0.24);
      p.lamp(9.9, 7.9, 1.05);
      p.fill([[1.5, 10.9, 0.5], [1.7, 12.2, 0.4], [6, 12.5, 0.6], [5.2, 11.1, 0.6]], '#0f0f11', 0.4); p.line([[1.6, 10.85], [5.4, 11.05]], '#eef0f3', 0.3); p.ring(0, 11.5, 0.95, '#eef0f3', 0.3); p.rect(0, 11.3, 1.5, 11.65, '#eef0f3');
      p.gap([[-1, 12.9], [6, 13.1], [12, 14.2]]); 
      p.rect(-1, 14.8, 16, 17.9, '#0e0e10'); p.glass(screen(s, 17.8, 24.2, 0.84), 1, 0.9); p.line([[-1, 18], [5, 18.3], [10, 19]], '#08080a', 0.4);
    });
    c.rear.draw(p => {
      base(p, s, 7);
      p.rect(-1, 2, 12, 4.4, '#222025'); p.fill([[8.4, 6.3], [11.4, 6.6], [11.4, 7.4], [8.4, 7.1]], '#8f1010', 0.2);
      p.gap([[-1, 10.9], [6.6, 11], [8.4, 12.4], [8.2, 16], [8.6, 18.6]]); p.gap([[8, 11.3], [14, 11.2]]);
      p.fill([[-5, 11.9], [4.1, 11.9], [4.1, 12.7], [-5, 12.7]], '#c9ced4', 0.3); p.ring(0, 15.4, 0.85, '#eef0f3', 0.28); p.rect(0, 15.25, 1.3, 15.55, '#eef0f3');
      p.tail([[9.4, 12.7, 1.4], [9, 18.8, 1.8], [16, 18.9], [16, 12.6]], 0.8, () => { p.oval(10.4, 17.4, 0.85, 0.75, '#e58a1c'); p.oval(10.5, 14.4, 0.8, 0.7, '#d9cfca'); });
      p.glass(screen(s, 18.9, 23.4, 0.8, 1), 1.6, 0.8); p.line([[0, 19.1], [-1, 19.4], [6, 20.3]], '#08080a', 0.36); p.tail([[-3, 24], [2.6, 24], [2.4, 24.5], [-3, 24.5]], 0.1);
    });
  }
  if (!CAST && !ext) { // ---- Young Ciarán's rally-replica saloon
    const s = SHAPES.subaru, c = C.subaru;
    c.side.draw(p => {
      base(p, s); creaseLine(p, s);
      p.fill([[14, 7.1], [-12, 7.1], [-12, 7.9], [14, 7.9]], '#f4f4f2'); p.fill([[14, 8.3], [-12, 8.3], [-12, 8.6], [14, 8.6]], '#f4f4f2');  // his white stripe
      p.fill([[13.6, 2.6], [13.6, 4], [-11.4, 4], [-11.4, 2.6]], '#141a34');
      p.gap([[10.4, 15.4], [10.6, 12.6], [10.4, 8], [9.8, 4.4]]); p.gap([[-3.8, 15.6], [-3.9, 10], [-3.8, 4.4]]); p.gap([[-16.2, 15.6], [-15.4, 13.6], [-12.8, 11], [-11.6, 8], [-11.2, 4.4]]); p.gap([[9.8, 4.3], [-11.2, 4.3]]);
      p.gap([[27.6, 9.4], [30, 9.4], [36, 9.3]]); p.gap([[-25.4, 10.8], [-29, 11.1], [-36, 11.1]]); p.gap([[-23.2, 16], [-28, 15.2], [-33, 15.1]]);
      p.edge([[-24.8, 11.8], [-22.4, 11.8], [-22.4, 14], [-24.8, 14]], 'rgba(4,6,20,.7)', 0.2, 0.5);
      for (const x of [-1, -13.4]) p.oval(x, 13.5, 1.9, 0.7, 'rgba(0,0,10,.5)');
      const F = y => pillarX(s, y, 0.68), top = x => s.roof(x) - 0.95;
      p.glass([[F(16.4) - 0.5, 16.4, 0.3], [F(21.6) - 0.7, 21.8, 1], [-2.4, top(-2.4), 0.3], [-2.4, 16.5, 0.3]], 0.5, 0.7); p.glass([[-4.2, 16.5, 0.3], [-4.2, top(-4.2), 0.3], [-11, top(-11), 1.6], [-14.4, 21.4, 1], [-18, 16.9, 0.5]], 0.5, 0.7);
      p.tail([[-28.6, 14.6, 0.6], [-36, 14.7], [-36, 11.6], [-29.2, 11.7, 0.6]]);
      p.fill([[26, 12.5, 0.6], [36, 11.9], [36, 9.35], [28.4, 9.4, 0.8]], '#1b2028', 0.4); p.fill([[26.9, 12.1, 0.5], [36, 11.55], [36, 9.75], [28.7, 9.8, 0.6]], '#98a3ac', 0.3); p.fill([[26.9, 12.1, 0.5], [28.9, 11.9], [29.2, 9.8], [28.7, 9.8, 0.6]], '#e58a1c', 0.2);
    });
    c.front.draw(p => {
      base(p, s, 6);
      p.fill([[-9, 2.6], [7.8, 2.6, 1], [7.1, 5.7, 0.8], [-9, 5.7]], '#0d0d0f', 0.6); mesh(p, -1, 2.8, 7.1, 5.5); p.fill([[8.5, 3, 0.8], [12, 3.4, 0.8], [12, 6.2, 0.8], [8.4, 6.2, 0.8]], '#0e0f12', 0.8); p.lamp(10.3, 4.7, 1.2);
      p.fill([[-9, 9.3], [5.8, 9.3, 0.5], [5.4, 11.3, 0.5], [-9, 11.3]], '#0e0f12', 0.4); mesh(p, -1, 9.4, 5.2, 11.1, 0.62); p.edge([[-9, 9.3], [5.8, 9.3], [5.4, 11.3], [-9, 11.3]], '#c8ced4', 0.22, 0.5); p.fill([[-1.4, 9.9], [1.4, 9.9], [1.4, 10.7], [-1.4, 10.7]], '#d4af37', 0.4);
      p.fill([[6.2, 9.3, 0.6], [6, 11.5, 0.6], [16, 12.1], [16, 9.4]], '#1b2028', 0.4); p.fill([[6.7, 9.7, 0.5], [6.5, 11.2, 0.5], [16, 11.7], [16, 9.8]], '#98a3ac', 0.3); p.lamp(8, 10.4, 0.62); p.lamp(10.5, 10.6, 0.72);
      p.gap([[-1, 11.55], [6, 11.7], [13, 12.4]]);
      p.rect(-1, 13.4, 16, 16.1, '#0c0d10'); p.glass(screen(s, 16, 22.4, 0.85), 0.8, 0.9); p.line([[-1, 16.1], [6, 16.5], [10, 17]], '#08080a', 0.4);
    });
    c.rear.draw(p => {
      base(p, s, 6);
      p.fill([[-9, 1.6], [12, 1.6], [11, 4.2, 0.8], [-9, 4.2]], '#101116', 0.6);
      p.fill([[-9, 7.4], [8.1, 7.4], [8.5, 10.4, 0.6], [-9, 10.4]], 'rgba(0,0,0,.3)', 0.6); p.gap([[-1, 7], [16, 7]]); p.gap([[-1, 11.1], [16, 11.1]]); p.gap([[7, 11.2], [6.9, 14], [7.6, 15.5]]);
      p.tail([[7.3, 11.6, 0.5], [7.1, 14.6, 0.6], [16, 14.8], [16, 11.5]], 0.6, () => { p.rect(7.8, 11.9, 10, 12.9, '#d9cfca'); p.rect(10.4, 11.9, 12.8, 12.9, '#d98018'); });
      p.fill([[-1.1, 13.2], [1.1, 13.2], [1.1, 13.9], [-1.1, 13.9]], '#d4af37', 0.35);
      p.glass(screen(s, 16.7, 22.1, 0.84), 1, 0.8);
    });
  }
  if (!CAST && !ext) { // ---- Nuala's post van
    const s = SHAPES.van, c = C.van;
    c.side.draw(p => {
      base(p, s);
      p.fill([[13.6, 3], [13.6, 5], [-13.6, 5], [-13.6, 3]], '#17181a'); p.fill([[-28.4, 3], [-36, 3], [-36, 8.7], [-28.4, 8.7]], '#1a1b1d', 0.4); p.fill([[29, 3], [36, 3], [36, 7.8], [29, 7.8]], '#1a1b1d', 0.4);
      p.rect(-34, 11.6, 11.2, 13.8, '#ffd400'); p.rect(-34, 14.3, 11.2, 14.7, '#ffd400');                         // the yellow stripe
      p.gap([[13.4, 18.4], [13.3, 13], [12.8, 9], [12, 5.3]]); p.gap([[-3.4, 31], [-3.6, 18], [-3.4, 5.3]]); p.gap([[12, 5.2], [-3.4, 5.2]]); p.line([[12.4, 19.6], [6.6, 29.6], [-3.4, 30.4]], 'rgba(8,6,10,.6)', 0.24);
      p.gap([[-4.4, 30.6], [-13, 30.7], [-19.6, 30.6]]); p.gap([[-19.6, 30.6], [-19.8, 18], [-19.4, 10], [-15, 5.2]]); p.rect(-34, 17.3, -19.8, 17.8, '#0a0a0c'); p.rect(-34, 17.8, -19.8, 18, 'rgba(255,255,255,.25)'); // sliding door and its rail
      p.line([[-22.2, 28.6], [-31.6, 28.6]], 'rgba(0,0,0,.18)', 0.4); p.line([[-22.2, 19.4], [-31.6, 19.4]], 'rgba(255,255,255,.15)', 0.35);
      for (const x of [-0.6, -6.6]) p.oval(x, 16.2, 1.7, 0.7, 'rgba(0,10,4,.5)');
      const F = y => pillarX(s, y, 0.62);
      p.glass([[F(18.6) - 0.6, 18.6, 0.6], [F(28.6) - 0.7, 28.8, 1.2], [-2, 29.4, 0.8], [-2, 18.6, 0.6]], 0.6, 0.7);
      p.tail([[-32.6, 23.4, 0.4], [-36, 23.4], [-36, 13.6], [-32.6, 13.6, 0.4]], 0.4);
      p.fill([[26.6, 15.8, 0.6], [36, 14.8], [36, 10.8], [30.4, 11.2, 1.2]], '#17191c', 0.5); p.fill([[27.8, 15.2, 0.5], [36, 14.2], [36, 11.4], [30.7, 11.8, 1]], '#aab4bc', 0.4); p.fill([[27.4, 15.2, 0.4], [29.8, 14.9], [30.6, 13], [29.4, 13, 0.4]], '#e58a1c', 0.2);
    });
    c.front.draw(p => {
      base(p, s, 7);
      p.fill([[-9, 2], [16, 2], [16, 7.8], [12, 8.2, 1], [-9, 8.2]], '#1a1b1d', 0.6); p.fill([[-9, 3.6], [8.4, 3.6, 0.6], [8, 6.2, 0.6], [-9, 6.2]], '#0a0a0b', 0.4); mesh(p, -1, 3.8, 7.8, 6); p.lamp(11.4, 5.4, 0.95);
      p.fill([[-9, 11.4], [6.8, 11.4, 0.6], [6.2, 14, 0.8], [-9, 14]], '#101113', 0.5); mesh(p, -1, 11.6, 6, 13.8, 0.7); p.oval(0, 12.8, 1, 1, '#ffd400');
      p.fill([[7.6, 11, 0.8], [7.4, 14.3, 0.9], [16, 15.6], [16, 10.7]], '#17191c', 0.5); p.fill([[8.1, 11.4, 0.6], [8, 13.9, 0.6], [16, 15.1], [16, 11.2]], '#98a3ac', 0.4); p.lamp(9.8, 12.7, 1); p.lamp(12.4, 13, 0.85);
      p.gap([[-1, 14.6], [7, 14.7], [13, 16]]);
      p.rect(-1, 15.6, 16, 18.6, '#0e0e10'); p.glass(screen(s, 18.5, 30.2, 0.86), 1.2, 1); p.line([[-1, 18.8], [6, 19.2], [11.4, 20.4]], '#08080a', 0.45);
    });
    c.rear.draw(p => {
      base(p, s, 7);
      p.rect(-1, 2, 16, 8.7, '#1a1b1d'); p.rect(-1, 7.9, 16, 8.2, '#35373a');
      p.gap([[0, 9], [0, 31]]); p.gap([[11.7, 9.4], [11.8, 20], [11.5, 30.6]]); p.gap([[-1, 30.8], [11.4, 30.8]]);
      p.fill([[2, 19.6], [10.1, 19.6], [9.7, 28.6], [2, 28.6]], 'rgba(0,0,0,.14)', 0.8); p.glass([[2.4, 20], [9.6, 20], [9.3, 28.2], [2.4, 28.2]], 0.9, 0.6);
      p.rect(-1, 11.6, 11.4, 13.8, '#ffd400'); p.rect(-1, 14.3, 11.4, 14.7, '#ffd400');
      for (const y of [11, 17.4, 27]) p.rect(11.3, y, 12.1, y + 1.5, '#0b3d1c'); p.fill([[0.6, 15.6], [1.6, 15.6], [1.6, 18.4], [0.6, 18.4]], '#0d0d0f', 0.3);
      p.tail([[12.5, 13.6, 0.4], [12.5, 23.4, 0.4], [16, 23.4], [16, 13.6]], 0.4, () => { p.rect(12.4, 16.8, 16, 18.2, '#d98018'); p.rect(12.4, 14, 16, 15.2, '#d9cfca'); });
    });
  }
  // ---- small cells: plates, POST, wheels, lamps, tractor
  const P = {}, px = (x, y, w, h) => cell(x, y + SZ - 1024, 1, 0, w, 0, h);
  const F1 = '"Arial Narrow", Arial, sans-serif';
  const plate = (n, x, y, txt) => { P[n] = px(x, y, 224, 48); P[n].raw((c, w, h) => {
    c.fillStyle = '#f3f3ee'; c.fillRect(0, 0, w, h); c.strokeStyle = '#111'; c.lineWidth = 3; c.strokeRect(1.5, 1.5, w - 3, h - 3);
    c.fillStyle = '#0b3fa8'; c.fillRect(3, 3, 26, h - 6); c.fillStyle = '#fff'; c.font = 'bold 12px sans-serif'; c.textAlign = 'center'; c.fillText('IRL', 16, h - 9); c.fillStyle = '#ffd400'; c.fillText('★', 16, 19);
    c.fillStyle = '#111'; c.font = 'bold 35px ' + F1; c.textBaseline = 'middle'; c.fillText(txt, 126, h / 2 + 2, 184); }); };
  plate('polo', 752, 624, '181-DL-2228'); plate('micra', 752, 676, '05-DL-BRID'); plate('van', 752, 728, '06-DL-POST'); plate('subaru', 752, 780, '03-DL-CIAR'); plate('tractor', 790, 420, '84-DL-PACK'); plate('traffic', 790, 366, '141-DL-4077');
  P.school = px(868, 966, 152, 54); P.school.raw((c, w, h) => { c.fillStyle = '#ffd400'; c.fillRect(0, 0, w, h); c.strokeStyle = '#111'; c.lineWidth = 3; c.strokeRect(3, 3, w - 6, h - 6); c.fillStyle = '#111'; c.font = 'bold 21px ' + F1; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('BUS SCOILE', w / 2, 18, w - 16); c.fillText('SCHOOL BUS', w / 2, 38, w - 16); });
  P.post = px(770, 472, 250, 60); P.post.raw((c, w, h) => { c.fillStyle = SHAPES.van ? SHAPES.van.paint : '#13893a'; c.fillRect(0, 0, w, h); c.fillStyle = '#ffd400'; c.font = 'bold 54px Impact, "Arial Black", sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('POST', w / 2, h / 2 + 3); });
  P.pane = px(770, 536, 80, 80); P.pane.raw((c, w, h) => { c.fillStyle = '#0c0c0e'; c.fillRect(0, 0, w, h); c.clearRect(5, 5, w - 10, h - 10); c.fillStyle = 'rgba(11,17,21,.5)'; c.fillRect(5, 5, w - 10, h - 10); });
  P.bug = px(856, 536, 80, 80); P.bug.raw((c, w) => { // the Micra's round-eyed headlamp
    c.fillStyle = '#c3ccd3'; c.fillRect(0, 0, w, w); c.translate(w / 2, w / 2); const o = (x, y, r, f) => { c.beginPath(); c.arc(x, y, r, 0, 7); c.fillStyle = f; c.fill(); };
    o(0, 0, 40, '#3a3a40'); o(0, 0, 36, '#dfe6ea'); o(14, 0, 16, '#565f66'); o(14, 0, 13, '#f6fafc'); o(14, 0, 6, '#a9b4bb'); o(-12, 5, 13, '#565f66'); o(-12, 5, 10.5, '#eef4f7'); o(-12, 5, 5, '#a9b4bb'); o(-17, -19, 8, '#e58a1c'); });
  P.white = px(940, 540, 16, 16);
  P.lid = px(880, 236, 120, 120); P.lid.raw((c, w) => { // bonnet and boot lid lines: across = back to front, up = middle to edge. Multiplies the paint
    c.fillStyle = '#fff'; c.fillRect(0, 0, w, w); const L = (a, b) => { c.lineCap = 'round'; c.strokeStyle = a; c.lineWidth = b; c.beginPath(); c.moveTo(-5, 17); c.quadraticCurveTo(60, 15, 84, 17); c.stroke(); };
    c.save(); c.translate(0, 2.5); L('rgba(120,120,120,.35)', 4); c.restore(); L('#1a1a1c', 2.4);
    const g = c.createLinearGradient(0, 62, 0, 86); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(0.5, 'rgba(0,0,0,.13)'); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(0, 62, w, 24); });
  // wheels, each 128 px across
  const rim = (n, i, fn) => { P[n] = px(i * 132, 862, 128, 128); P[n].raw((c, w) => { c.fillStyle = '#0c0c0d'; c.fillRect(0, 0, w, w); c.translate(64, 64); fn(c); }); };
  const disc = (c, r, f) => { c.beginPath(); c.arc(0, 0, r, 0, 7); c.fillStyle = f; c.fill(); }, metal = (c, a, b) => { const g = c.createLinearGradient(-50, -60, 40, 60); g.addColorStop(0, a); g.addColorStop(1, b); return g; };
  const nuts = (c, n, r, s, f) => { for (let k = 0; k < n; k++) { const a = k / n * 2 * PI; c.beginPath(); c.arc(Math.cos(a) * r, Math.sin(a) * r, s, 0, 7); c.fillStyle = f; c.fill(); } };
  const lipRing = (c, r, w, f) => { c.beginPath(); c.arc(0, 0, r, 0, 7); c.strokeStyle = f; c.lineWidth = w; c.stroke(); };
  const spokes = (c, n, w0, w1, r, f, edge) => { for (let k = 0; k < n; k++) { c.save(); c.rotate(k / n * 2 * PI); c.beginPath(); c.moveTo(8, -w0); c.lineTo(r, -w1); c.lineTo(r, w1); c.lineTo(8, w0); c.closePath(); c.fillStyle = f; c.fill(); c.strokeStyle = edge; c.lineWidth = 2; c.beginPath(); c.moveTo(8, w0); c.lineTo(r, w1); c.stroke(); c.restore(); } };
  rim('rpolo', 0, c => { disc(c, 60, '#17181a'); disc(c, 34, '#4b4e52'); disc(c, 30, '#2c2e31'); // brake disc behind
    for (let k = 0; k < 5; k++) for (const d of [-0.2, 0.2]) { c.save(); c.rotate(k / 5 * 2 * PI + d * 0.75 - PI / 2); c.beginPath(); c.moveTo(6, -6); c.lineTo(58, -4 + d * 22); c.lineTo(58, 4.5 + d * 22); c.lineTo(6, 6); c.closePath(); c.fillStyle = metal(c, '#d3d7da', '#83888e'); c.fill(); c.strokeStyle = '#4a4d52'; c.lineWidth = 1.6; c.stroke(); c.restore(); }
    lipRing(c, 58, 7, metal(c, '#dcdfe2', '#868b91')); disc(c, 14, '#c3c8cd'); nuts(c, 5, 10, 2, '#333'); disc(c, 6, '#1b1c1f'); });
  rim('rsub', 1, c => { disc(c, 60, '#141310'); disc(c, 36, '#55524a'); disc(c, 31, '#25231f'); spokes(c, 12, 4.2, 5.2, 58, metal(c, '#e6c45a', '#a9822a'), '#5a4211'); lipRing(c, 58, 7, metal(c, '#f0d272', '#a47e28')); disc(c, 15, '#c39c38'); nuts(c, 5, 10, 2.1, '#3a2c0c'); disc(c, 5, '#1c1c1e'); });
  rim('rmic', 2, c => { disc(c, 60, metal(c, '#dfe3e7', '#a9afb6')); for (let k = 0; k < 7; k++) { c.save(); c.rotate(k / 7 * 2 * PI); c.beginPath(); c.ellipse(40, 0, 12, 6.5, 0, 0, 7); c.fillStyle = '#17171a'; c.fill(); c.strokeStyle = '#f2f4f6'; c.lineWidth = 1.6; c.stroke(); c.restore(); } lipRing(c, 58, 4, '#83898f'); lipRing(c, 22, 2, '#8d9399'); disc(c, 10, '#c9ced3'); lipRing(c, 10, 1.6, '#777d83'); });
  rim('rvan', 3, c => { disc(c, 60, metal(c, '#c9ced3', '#8e949a')); nuts(c, 10, 43, 6, '#1a1b1d'); lipRing(c, 58, 5, '#dfe3e6'); lipRing(c, 32, 3, '#7c8288'); disc(c, 22, metal(c, '#e6e9ec', '#a4aab0')); nuts(c, 5, 14, 2.4, '#555b60'); disc(c, 7, '#8a9096'); });
  rim('rtr', 4, c => { disc(c, 60, metal(c, '#eccb2c', '#b8960f')); lipRing(c, 57, 7, '#f2d648'); lipRing(c, 44, 5, 'rgba(60,45,0,.45)'); nuts(c, 8, 34, 5, '#2b2408'); disc(c, 22, '#c9a718'); lipRing(c, 22, 2.5, 'rgba(60,45,0,.6)'); nuts(c, 8, 15, 2.6, '#6e5a10'); disc(c, 8, '#8f1022'); });
  P.trSide = px(664, 862, 200, 84); P.trSide.raw((c, w, h) => { // tractor bonnet side: back at the left, nose at the right
    c.fillStyle = '#b00c26'; c.fillRect(0, 0, w, h); c.fillStyle = '#17181a'; c.beginPath(); c.roundRect(96, 34, 84, 40, 6); c.fill(); c.fillStyle = '#4a4d50'; for (let x = 101; x < 178; x += 5) c.fillRect(x, 38, 2, 32);
    c.fillStyle = '#f1f1ec'; c.fillRect(0, 13, 190, 9); c.fillStyle = '#17181a'; c.fillRect(0, 23, 190, 3);
    c.strokeStyle = 'rgba(0,0,0,.6)'; c.lineWidth = 2; c.strokeRect(1, 3, w - 2, h - 5); });
  cx.fillStyle = '#b00c26'; cx.fillRect(656, 947, 146, 55); P.trName = px(664, 950, 130, 44); P.trName.raw((c, w, h) => { c.fillStyle = '#b00c26'; c.fillRect(0, 0, w, h); c.font = 'italic bold 40px Impact, "Arial Black", sans-serif'; c.fillStyle = '#f1f1ec'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('BIG P', w / 2, h / 2 + 2); });
  P.trNose = px(868, 862, 100, 100); P.trNose.raw((c, w, h) => { c.fillStyle = '#b00c26'; c.fillRect(0, 0, w, h); c.fillStyle = '#121314'; c.beginPath(); c.roundRect(12, 14, 76, 80, 8); c.fill(); c.fillStyle = '#44474a'; for (let y = 44; y < 90; y += 6) c.fillRect(16, y, 68, 2.4);
    for (const x of [31, 69]) { c.beginPath(); c.arc(x, 29, 13, 0, 7); c.fillStyle = '#30343a'; c.fill(); c.beginPath(); c.arc(x, 29, 11, 0, 7); c.fillStyle = '#d9e0e5'; c.fill(); c.beginPath(); c.arc(x - 2, 27, 5, 0, 7); c.fillStyle = '#fff'; c.fill(); } });
  P.trLamp = px(972, 862, 40, 40); P.trLamp.raw((c, w) => { c.fillStyle = '#b30a0c'; c.fillRect(0, 0, w, w); c.fillStyle = 'rgba(255,90,70,.6)'; for (let y = 5; y < w; y += 8) c.fillRect(0, y, w, 3); c.globalCompositeOperation = 'destination-out'; c.fillStyle = 'rgba(0,0,0,.75)'; c.fillRect(0, 0, w, w); });

  // what a garage car is made with (the second half is added below, once it exists)
  const T = ext && { THREE, PI, V3, H, clamp, lerp, smooth, cell, px, cx, pen, base, creaseLine, screen, mesh, pillarX, P, C, rim, disc, metal, nuts, lipRing, spokes, F1, s: SHAPES[ext.name] };
  if (ext) ext.paint(T);

  if (CAST) CAST.paint({ SHAPES, C, P, cell, base, creaseLine, screen, mesh, pillarX, rim, disc, metal, nuts, lipRing, lerp });
  const sheet = new THREE.CanvasTexture(cv); sheet.colorSpace = THREE.SRGBColorSpace; sheet.anisotropy = 4;

  // ================================================================ the material
  const lin = h => { const c = new THREE.Color(h); return `vec3(${c.r.toFixed(4)}, ${c.g.toFixed(4)}, ${c.b.toFixed(4)})`; };
  const SKY = H.sky || ['#dfe8ee', '#8fb6dd', '#3f78c2'];   // horizon, middle, top
  const sunDir = H.sunDir || new V3(-0.45, 0.62, -0.35).normalize();
  // from, to: traffic comes in other colours than the racers. Whatever on the sheet is the paint `from` is drawn as `to`
  function carMat(from, to) {   // one per car: each has its own brake-light uniform; they share one compiled program
    const m = new THREE.MeshLambertMaterial({ map: sheet, vertexColors: true, side: THREE.DoubleSide, shadowSide: THREE.DoubleSide, alphaToCoverage: true,
      // plain overwrite, but keep the canvas's own alpha at 1 (the page would show through otherwise)
      blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.ZeroFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneFactor });
    const uTail = { value: 0.4 }, uFrom = { value: new THREE.Color(from || '#000') }, uTo = { value: new THREE.Color(to || '#000') };
    m.onBeforeCompile = sh => {
      Object.assign(sh.uniforms, { uTail, uFrom, uTo });
      sh.vertexShader = 'attribute vec3 aM; varying vec3 vM;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vM = aM;');
      sh.fragmentShader = `varying vec3 vM; uniform float uTail; uniform vec3 uFrom, uTo;
        const vec3 SUN = vec3(${sunDir.x.toFixed(4)}, ${sunDir.y.toFixed(4)}, ${sunDir.z.toFixed(4)});
        vec3 carSky(vec3 d) {   // what a panel mirrors: the game's sky, soft cloud, a line of hedges and houses, the road
          float y = d.y, az = atan(d.z, d.x);
          vec3 c = mix(${lin(SKY[0])}, ${lin(SKY[1])}, smoothstep(0.0, 0.2, y)); c = mix(c, ${lin(SKY[2])}, smoothstep(0.18, 0.9, y));
          vec2 q = d.xz / (max(y, 0.0) + 0.35);
          float cl = sin(q.x * 3.1 + sin(q.y * 2.3) * 1.3) * sin(q.y * 2.7 + sin(q.x * 1.9)); c = mix(c, vec3(1.0, 0.98, 0.95), smoothstep(0.0, 0.7, cl) * 0.6 * smoothstep(0.05, 0.3, y));
          float hedge = 0.07 + 0.05 * sin(az * 5.0) + 0.03 * sin(az * 13.0 + 1.0);
          vec3 g = mix(vec3(0.035, 0.05, 0.03), vec3(0.13, 0.125, 0.12), smoothstep(-0.02, -0.3, y));
          return mix(g, c, smoothstep(hedge - 0.05, hedge + 0.05, y));
        }\n` + sh.fragmentShader
        .replace('#include <color_fragment>', `
          float tA = diffuseColor.a, lampK = 1.0 - smoothstep(0.32, 0.4, tA), glassK = (1.0 - lampK) * (1.0 - smoothstep(0.58, 0.66, tA));
          #include <color_fragment>
          diffuseColor.a = 1.0; float gloss = vM.x, metalK = vM.y;
          if (!gl_FrontFacing) { if (glassK > 0.5) discard; diffuseColor.rgb = vec3(0.022, 0.022, 0.025); gloss = 0.0; metalK = 0.0; }
          gloss *= mix(0.3, 1.0, smoothstep(0.004, 0.03, max(diffuseColor.r, max(diffuseColor.g, diffuseColor.b))));
          if (glassK > 0.5) { diffuseColor.a = vM.z > 0.5 ? 1.0 : 0.5 + min(vM.z, 0.0); diffuseColor.rgb = vec3(0.012, 0.017, 0.02); gloss = 2.4; metalK = 0.0; }
          float fromL = uFrom.r + uFrom.g + uFrom.b;
          if (fromL > 0.0) {
            float dL = diffuseColor.r + diffuseColor.g + diffuseColor.b, same = (1.0 - smoothstep(0.08, 0.17, distance(diffuseColor.rgb / max(dL, 0.001), uFrom / fromL))) * smoothstep(0.0, 0.02, dL) * (1.0 - lampK);
            diffuseColor.rgb = mix(diffuseColor.rgb, uTo * min(dL / fromL, 1.6), same);
          }
          diffuseColor.rgb *= 1.0 - 0.8 * metalK;
          vec3 lampC = diffuseColor.rgb * lampK * uTail; gloss = mix(gloss, 1.2, lampK);`)
        .replace('#include <opaque_fragment>', `
          outgoingLight += lampC;
          if (gloss > 0.01) {
            vec3 cV = normalize(vViewPosition), cR = inverseTransformDirection(reflect(-cV, normal), viewMatrix), env = carSky(cR);
            float fr = min(1.0, (0.05 + 0.95 * pow(1.0 - clamp(dot(normal, cV), 0.0, 1.0), 4.0)) * gloss), sd = max(dot(cR, SUN), 0.0);
            float chromeK = smoothstep(0.92, 1.0, metalK);   // (bumpers and hubcaps of 1975: nearly a mirror)
            outgoingLight = outgoingLight * (1.0 - 0.7 * fr) * (1.0 - 0.6 * chromeK) + env * (fr * 0.9 + diffuseColor.rgb * metalK * 0.8 + 0.62 * chromeK)
              + directLight.color * gloss * (pow(sd, 350.0) * 0.9 + pow(sd, 24.0) * (0.02 + metalK * diffuseColor.rgb * 0.25));
          }
          #include <opaque_fragment>`);
    };
    m.customProgramCacheKey = () => 'dezzie-car';
    m.userData.tail = { get emissiveIntensity() { return uTail.value; }, set emissiveIntensity(v) { uTail.value = v * 0.9 + 0.05; } };   // same handle the game already uses for brake lights
    return m;
  }

  // ================================================================ geometry
  const WHITE = P.white.uv(8, 8);
  class Kit {
    constructor() { this.p = []; this.n = []; this.t = []; this.c = []; this.m = []; this.solid = 0; }   // solid: 1 = windows drawn solid (nothing inside), below 0 = clearer glass, to show off what's behind it
    vert(p, n, uv, c, g, m) { this.p.push(p.x, p.y, p.z); this.n.push(n.x, n.y, n.z); this.t.push(uv[0], uv[1]); this.c.push(c.r, c.g, c.b); this.m.push(g, m, this.solid); }
    mirror(from = 0) { // copy everything from vertex `from` on to the other side
      const N = this.p.length / 3;
      for (let v = from; v < N; v += 3) for (const k of [0, 2, 1]) { const i = v + k;
        this.p.push(this.p[i * 3], this.p[i * 3 + 1], -this.p[i * 3 + 2]); this.n.push(this.n[i * 3], this.n[i * 3 + 1], -this.n[i * 3 + 2]);
        this.t.push(this.t[i * 2], this.t[i * 2 + 1]); for (const a of ['c', 'm']) this[a].push(this[a][i * 3], this[a][i * 3 + 1], this[a][i * 3 + 2]); }
    }
    get at() { return this.p.length / 3; }
    // a three.js geometry. o: g gloss, m metal, uv(position, normal) for the sheet, keep(centre) to drop hidden triangles, both = on each side
    put(geo, colour, o = {}) {
      const g = geo.index ? geo.toNonIndexed() : geo, P0 = g.attributes.position, N0 = g.attributes.normal, c = new THREE.Color(colour), from = this.at, v = [0, 1, 2].map(() => new V3()), n = [0, 1, 2].map(() => new V3());
      for (let i = 0; i < P0.count; i += 3) {
        for (let k = 0; k < 3; k++) { v[k].fromBufferAttribute(P0, i + k); n[k].fromBufferAttribute(N0, i + k); }
        if (o.keep && !o.keep((v[0].x + v[1].x + v[2].x) / 3, (v[0].y + v[1].y + v[2].y) / 3, (v[0].z + v[1].z + v[2].z) / 3)) continue;
        const mid = o.uv && n[0].clone().add(n[1]).add(n[2]).normalize();
        for (let k = 0; k < 3; k++) this.vert(v[k], n[k], o.uv ? o.uv(v[k], mid) : WHITE, c, o.g ?? 0.12, o.m ?? 0);
      }
      if (o.both) this.mirror(from); return this;
    }
    // smooth skin over a grid of points. tag(i, j) -> null to leave a hole, or { uv(point, i, j), c, g, m }
    skin(pos, tag, inside) {
      const ni = pos.length, nj = pos[0].length, id = v => `${Math.round(v.x * 100)},${Math.round(v.y * 100)},${Math.round(v.z * 100)}`, N = new Map(), a1 = new V3(), a2 = new V3(), f = new V3(), tris = [];
      for (let i = 0; i < ni - 1; i++) for (let j = 0; j < nj - 1; j++) for (const q of [[[i, j], [i + 1, j], [i + 1, j + 1]], [[i, j], [i + 1, j + 1], [i, j + 1]]]) {
        const v = q.map(([a, b]) => pos[a][b]); f.crossVectors(a1.subVectors(v[1], v[0]), a2.subVectors(v[2], v[0])); if (f.length() < 1e-4) continue;
        const mid = v[0].clone().add(v[1]).add(v[2]).divideScalar(3), out = mid.clone().sub(inside(mid)), s = f.dot(out) < 0 ? -1 : 1;
        for (const w of v) { const k = id(w); if (!N.has(k)) N.set(k, new V3()); N.get(k).addScaledVector(f, s); }
        const t = tag(i, j); if (t) tris.push([s > 0 ? [0, 1, 2] : [0, 2, 1], q, v, t]);
      }
      for (const [k, n] of N) { if (k.endsWith(',0') || k.endsWith(',-0')) n.z = 0; n.normalize(); }
      for (const [o, q, v, t] of tris) for (const k of o) this.vert(v[k], N.get(id(v[k])), t.uv ? t.uv(v[k], ...q[k]) : WHITE, t.c, t.g ?? 1, t.m ?? 0);
    }
    geo() { const g = new THREE.BufferGeometry(); for (const [k, a, n] of [['position', this.p, 3], ['normal', this.n, 3], ['uv', this.t, 2], ['color', this.c, 3], ['aM', this.m, 3]]) g.setAttribute(k, new THREE.Float32BufferAttribute(a, n)); return g; }
  }
  const place = (g, x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) => g.applyMatrix4(new THREE.Matrix4().compose(new V3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), new V3(sx, sy, sz)));
  const box = (a, b, c) => new THREE.BoxGeometry(a, b, c), ball = (w = 10, h = 7, ...r) => new THREE.SphereGeometry(1, w, h, ...r), tube = (r0, r1, l, n = 8, open = false) => new THREE.CylinderGeometry(r1, r0, l, n, 1, open);
  function rbox(a, b, c, r) { // box with rounded edges
    const g = new THREE.BoxGeometry(a, b, c, 3, 3, 3), p = g.attributes.position, n = g.attributes.normal, h = [a / 2, b / 2, c / 2], e = h.map(x => Math.min(r, x * 0.98));
    for (let i = 0; i < p.count; i++) {
      const q = [p.getX(i), p.getY(i), p.getZ(i)].map((x, k) => { const t = x / h[k]; return Math.sign(t) * (Math.abs(t) > 0.9 ? h[k] : h[k] - e[k]); });
      const inn = q.map((x, k) => clamp(x, -h[k] + e[k], h[k] - e[k])), v = q.map((x, k) => (x - inn[k]) / e[k]), l = Math.hypot(...v) || 1, m = v.map((x, k) => x / l / e[k]), ml = Math.hypot(...m) || 1;
      p.setXYZ(i, ...inn.map((x, k) => x + v[k] / l * e[k])); n.setXYZ(i, m[0] / ml, m[1] / ml, m[2] / ml);
    }
    return g;
  }
  const bar = (a, b, r0, r1 = r0, n = 6) => { const A = new V3(...a), Bv = new V3(...b), d = Bv.clone().sub(A), g = tube(r0, r1, d.length(), n); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new V3(0, 1, 0), d.clone().normalize())); A.add(Bv).multiplyScalar(0.5); return g.translate(A.x, A.y, A.z); };
  // a flat picture from the sheet: centre, size, turned to face along ry
  const card = (K, c, w, h, x, y, z, ry, rx = 0, g = 0.5) => { const geo = place(new THREE.PlaneGeometry(w, h), x, y, z, rx, ry), u = new THREE.PlaneGeometry(1, 1).toNonIndexed().attributes.position; let i = 0; const [a, b] = [c.uv(1e9, 1e9), c.uv(0, 0)];
    K.put(geo, '#fff', { g, uv: () => { const r = [lerp(b[0], a[0], u.getX(i) + 0.5), lerp(b[1], a[1], u.getY(i) + 0.5)]; i++; return r; } }); };

  // ---------------------------------------------------------------- lower body
  function tub(K, s, lo) {
    const c = C[s.name], paint = new THREE.Color(s.paint), white = new THREE.Color('#fff'), dark = new THREE.Color('#0a0a0b'), X0F = s.x0 - s.LF, X0R = s.x0 - s.LR, W = s.wheel, xs = [];
    const halfW = (x, y) => { const cr = s.cr(x); return s.HW + (y > cr ? s.W(cr) - s.shoulder * (y - cr) : s.W(y)); };
    const flare = (x, y) => { let d = 1e9; for (const w of [W.f, W.r]) d = Math.min(d, Math.hypot(x - w, y - W.R)); return s.flare * smooth(1 - (d - s.AR) / 2.8); };
    const pt = (c, y) => {
      const e = clamp(1 - (c.T - y) / 2.2, 0, 1), r = s.roll * e * e;
      if (!c.end) return new V3(c.x, y, halfW(c.x, y) + flare(c.x, y) - r);
      const n = c.end > 0 ? s.nF : s.nR, X = (c.end > 0 ? s.F(y) : s.R(y)) - r * 0.8, x0 = c.end > 0 ? X0F : X0R, xi = Math.pow(Math.max(0, Math.cos(c.th)), 2 / n), ze = Math.pow(Math.max(0, Math.sin(c.th)), 2 / n), x = c.end * (x0 + (X - x0) * xi);
      return new V3(x, y, ze * (halfW(x, y) - r) + (ze > 0.6 ? flare(x, y) * smooth((ze - 0.6) / 0.35) : 0));
    };
    const arch = w => { const n = lo ? 5 : 12, a = [w + s.AR + 0.03]; for (let k = 0; k <= n; k++) a.push(w + Math.cos(PI * k / n) * s.AR); a.push(w - s.AR - 0.03); return a; };
    const B = 0.86, bx = (end, n, L) => end * (s.x0 - L + L * Math.pow(1 - Math.pow(B, n), 1 / n)), xf = bx(1, s.nF, s.LF), xr = bx(-1, s.nR, s.LR);
    const mids = lo ? [0] : [10, 5, 0, -5, -10];
    xs.push(...(xf > W.f + s.AR + 1 ? [(xf + W.f + s.AR) / 2] : []), ...arch(W.f), ...mids.filter(x => x < W.f - s.AR - 1 && x > W.r + s.AR + 1), ...arch(W.r), ...(xr < W.r - s.AR - 1.6 ? lo ? [(xr + W.r - s.AR) / 2] : [lerp(xr, W.r - s.AR, 0.67), lerp(xr, W.r - s.AR, 0.33)] : []));
    const cols = [...(lo ? [0, 0.5, B] : [0, 0.2, 0.4, 0.57, 0.72, B]).map(ze => ({ end: 1, ze })), ...xs.map(x => x > X0F ? { end: 1, x } : x < -X0R ? { end: -1, x } : { x }), ...(lo ? [B, 0.5, 0] : [B, 0.72, 0.5, 0.25, 0]).map(ze => ({ end: -1, ze }))];
    for (const q of cols) {
      const n = q.end > 0 ? s.nF : s.nR, L = q.end > 0 ? s.LF : s.LR;
      if (q.ze != null) { q.th = Math.asin(Math.pow(q.ze, n / 2)); q.x = q.end * (s.x0 - L + L * Math.pow(Math.max(0, 1 - Math.pow(q.ze, n)), 1 / n)); }
      else if (q.end) q.th = Math.acos(Math.pow(clamp((Math.abs(q.x) - (s.x0 - L)) / L, 0, 1), n / 2));
      q.T = s.T(q.x); q.bot = s.sill; for (const w of [W.f, W.r]) { const d = Math.abs(q.x - w); if (d <= s.AR + 0.001) { q.bot = W.R + Math.sqrt(Math.max(0, s.AR * s.AR - d * d)); q.arch = true; } }
    }
    const NB = lo ? 2 : 4, pos = cols.map(q => {
      const cr = s.cr(q.x), ys = lo ? [s.sill, 6, cr, q.T] : [s.sill, 4.6, 6.2, 8.4, 10.6, cr - 0.4, cr + 0.4, lerp(cr + 0.4, q.T, 0.55), q.T - 0.45, q.T];
      const r = ys.map(y => pt(q, Math.min(q.T, Math.max(y, q.bot)))), E = r[r.length - 1];
      const k0 = s.crown * smooth((s.x0 - Math.abs(q.x)) / 9);
      for (let k = 1; k <= NB; k++) { const f = 1 - k / NB; r.push(new V3(E.x, E.y + k0 * (1 - Math.pow(f, 2.2)), E.z * f)); }
      return r;
    });
    const nY = pos[0].length - 1 - NB, iF = cols.findIndex(q => q.end > 0 && q.ze === B), iR = cols.findIndex(q => q.end < 0 && q.ze === B);
    const side = { uv: v => c.side.uv(v.x, v.y), c: white, m: s.metal }, front = { uv: v => c.front.uv(v.z, v.y), c: white, m: s.metal }, rear = { uv: v => c.rear.uv(v.z, v.y), c: white, m: s.metal };
    const nose = s.x0 - 0.5, lid = { c: s.lid ? new THREE.Color(s.lid) : paint, m: s.metal, uv: (v, i) => { const e = Math.max(0.01, pos[i][nY].z), a = v.x > 0 ? (v.x - s.cowl) / (nose - s.cowl) : (-v.x + s.boot) / (nose + s.boot); return P.lid.uv(clamp(a, 0, 1) * 112 + 4, clamp(v.z / e, 0, 1) * 118 + 1); } }, plain = { c: paint, m: s.metal };
    K.skin(pos, (i, j) => {
      if (j < nY) return i < iF ? front : i >= iR ? rear : side;
      const x = pos[i][j].x; if (s.bed && x < s.bed) return null; if (x > s.cowl - 2 || x < s.boot + 2) return lid; return j === nY || x < (s.shut ?? -99) ? plain : null;   // (bed: a pickup's open back. shut: closed in behind here)
    }, v => new V3(v.x * 0.86, 8.5, v.z * 0.3));
    // rolled edge under the sill and round the arches, then the liners
    const ret = pos.map((r, i) => { const p = r[0], ze = cols[i].ze ?? 1, d = cols[i].arch ? 0.9 : 1.6; const q = new V3(p.x - (cols[i].ze != null ? cols[i].end * d * 0.6 : 0), p.y + (cols[i].arch ? 0 : 0.25), Math.max(0, p.z - d * ze)); return [p, q, new V3(q.x, q.y, Math.min(q.z, 8))]; });
    const lip = { c: paint.clone().multiplyScalar(0.35), g: 0.2 }, blk = { c: dark, g: 0 };
    if (!lo) K.skin(ret, (i, j) => cols[i].arch && cols[i + 1].arch ? j ? blk : lip : j ? null : blk, v => new V3(v.x, 40, v.z));
    K.put(place(box(s.x0 * 1.66, 6.6, 8.2), 0, s.sill + 3.7, 4.1), '#070708', { g: 0 });      // the dark middle seen past the wheels and under the car
    K.put(place(box(W.f - W.r - 2 * s.AR, 0.4, 13), (W.f + W.r) / 2, s.sill + 0.5, 6.5), '#070708', { g: 0 });
  }
  // ---------------------------------------------------------------- glasshouse
  function house(K, s, lo) {
    const c = C[s.name], white = new THREE.Color('#fff'), paint = new THREE.Color(s.top || s.paint), B = 0.88, n = s.nG;
    const cols = [...(lo ? [0, 0.6, B] : [0, 0.25, 0.5, 0.72, B]).map(ze => ({ end: 1, ze })), ...(lo ? [] : [0.955]).map(ze => ({ end: 1, ze, side: 1 })), ...(lo ? [0, 0.5, 1] : [0, 0.14, 0.3, 0.47, 0.64, 0.82, 1]).map(f => ({ f })), ...(lo ? [] : [0.955]).map(ze => ({ end: -1, ze, side: 1 })), ...(lo ? [B, 0.6, 0] : [B, 0.72, 0.5, 0.25, 0]).map(ze => ({ end: -1, ze }))];
    const y0 = s.T(0) - 1.6, pt = (q, y) => {
      const w = s.GW(y), a = s.GF(y) - s.LGF, b = -(s.GR(y) - s.LGR); if (!q.end) return new V3(lerp(a, b, q.f), y, w);
      const xi = Math.pow(Math.max(0, 1 - Math.pow(q.ze, n)), 1 / n); return new V3(q.end > 0 ? a + s.LGF * xi : b - s.LGR * xi, y, q.ze * w);
    };
    const xH = s.GF(s.roof(2)) - 1.5, NB = lo ? 1 : 4, pos = cols.map(q => {
      let yt = s.roof(0); for (let k = 0; k < 4; k++) yt = s.roof(pt(q, yt).x);
      const r = (lo ? [0, 1] : [0, 0.3, 0.55, 0.8, 1]).map(t => pt(q, lerp(y0, yt, t))), E = r[r.length - 1], ze = q.ze ?? 1, ex = q.end ? q.end * (1 - (q.ze > 0.9 ? 0.6 : q.ze > 0.8 ? 0.35 : 0)) : 0;
      const A = lo ? E : new V3(E.x - ex * 0.45, E.y + 0.4, E.z - 0.3 * ze), D = lo ? E : new V3(E.x - ex * 1.5, E.y + 0.75, E.z - 1.1 * ze); if (!lo) r.push(A, D);
      for (let k = 1; k <= NB; k++) { const f = 1 - k / NB; r.push(new V3(D.x, D.y + s.rcrown * smooth((D.x + (s.crownX ?? s.GR(24) + 1)) / 9) * smooth((xH - D.x) / 9) * (1 - f * f), D.z * f)); }
      return r;
    });
    const nY = lo ? 1 : 4, iF = cols.findIndex(q => q.end > 0 && q.ze === B), iR = cols.findIndex(q => q.end < 0 && q.ze === B);
    const side = { uv: v => c.side.uv(v.x, v.y), c: white, m: s.metal }, front = { uv: v => c.front.uv(v.z, v.y), c: white, m: s.metal }, rear = { uv: v => c.rear.uv(v.z, v.y), c: white, m: s.metal }, plain = { c: s.top ? new THREE.Color(s.top) : paint, m: s.metal };
    K.skin(pos, (i, j) => j >= nY ? plain : i < iF ? front : i >= iR ? rear : side, v => new V3(v.x * 0.7 - 2, y0 - 2, v.z * 0.3));
  }

  // ---------------------------------------------------------------- wheels
  function wheel(R, w, cellR, o = {}) {   // outer face towards +z
    const K = new Kit(), n = o.n || 26, rr = R * (o.rim || 0.72), h = w / 2, lathe = p => new THREE.LatheGeometry(p.map(([r, y]) => new THREE.Vector2(r, y)), n).rotateX(PI / 2);
    K.put(lathe([[rr * 0.9, -h], [R * 0.94, -h], [R, -h * 0.72], [R, h * 0.72], [R * 0.965, h * 0.94], [R * 0.86, h * 1.04], [rr, h * 0.96]]), '#17171a', { g: 0.1 });
    if (!o.lo) K.put(lathe([[rr, h * 0.96], [rr * 0.93, h * 0.6]]), o.lip || '#6d7277', { g: 0.8 });
    const d = lathe([[rr * (o.lo ? 1 : 0.95), h * (o.lo ? 0.9 : 0.62)], [rr * 0.55, h * (o.dish ?? 0.7)], [0.001, h * (o.dish2 ?? 0.82)]]);
    K.put(d, '#fff', { g: 0.75, m: 0.35, uv: v => cellR.uv(64 + v.x / rr * 60, 64 + v.y / rr * 60) });
    if (!o.lo) K.put(place(new THREE.CircleGeometry(R * 0.92, 12), 0, 0, -h * 0.98, 0, PI), '#0b0b0c', { g: 0 });
    return K;
  }

  // ---------------------------------------------------------------- people: heads a touch big, as in the old cars, so they read from behind
  function person(K, x, y, z, o) {
    const SKIN = o.skin || H.skinC || '#f0c4a0', S = (g, c) => K.put(g, c, { g: 0.05 }), r = 2.35, h = y + 7.2;     // y = seat; h = middle of the head
    S(place(ball(10, 7), x - 1.2, y + 1.6, z, 0, 0, -0.12, 2.3, 4.6, 3.4), o.top); S(place(ball(10, 6), x - 1, y + 4, z, 0, 0, 0, 2, 1.7, 3.9), o.top); S(bar([x - 0.5, y + 4.6, z], [x - 0.1, h - 1, z], 0.95), SKIN);
    if (o.collar) S(place(ball(7, 5), x + 0.7, y + 4.1, z, 0, 0, 0, 0.9, 1.4, 1.1), o.collar);
    for (const k of [-1, 1]) { const el = [x + 2.4, y + 1.4, z + k * 3.7], hd = [o.wheel[0] - 0.4, o.wheel[1] + 0.6, z + k * 1.9];
      S(bar([x - 0.6, y + 4, z + k * 3.4], el, 1.15, 1, 7), o.top); S(bar(el, hd, 1, 0.75, 7), o.top); S(place(ball(6, 5), ...hd, 0, 0, 0, 0.85, 0.85, 0.75), SKIN); }
    S(place(ball(14, 10), x, h, z, 0, 0, 0, r * 0.98, r * 1.14, r * 0.92), SKIN);
    S(place(ball(6, 4), x + r * 0.95, h - 0.25, z, 0, 0, 0, 0.42, 0.5, 0.38), '#e8b08e'); for (const k of [-1, 1]) { S(place(ball(5, 4), x - 0.1, h - 0.1, z + k * r * 0.93, 0, 0, 0, 0.45, 0.6, 0.25), '#e8b08e'); S(place(ball(5, 3), x + r * 0.86, h + 0.35, z + k * 0.85, 0, 0, 0, 0.2, 0.26, 0.24), '#231c1a'); }
    S(place(box(0.2, 0.18, 1.1), x + r * 0.86, h - 1.25, z), '#a8584e');
    if (o.specs) for (const k of [-1, 1]) { K.put(place(new THREE.TorusGeometry(0.72, 0.13, 4, 10), x + r * 0.95, h + 0.35, z + k * 0.88, 0, PI / 2), o.specs, { g: 0.6 }); S(bar([x + r * 0.9, h + 0.4, z + k * 1.6], [x, h + 0.3, z + k * r * 0.96], 0.1, 0.1, 4), o.specs); }
    o.hat(S, x, h, z, r);
    K.put(place(new THREE.TorusGeometry(2.7, 0.3, 5, 18), o.wheel[0], o.wheel[1], z, 0, PI / 2), '#0d0d0f', { g: 0.3 }); S(bar([o.wheel[0], o.wheel[1], z], [o.wheel[0] + 3, o.wheel[1] - 1.4, z], 0.5), '#0d0d0f');   // steering wheel
  }
  const flatCap = c => (S, x, h, z, r) => { S(place(ball(14, 6, 0, 2 * PI, 0, PI * 0.5), x - 0.25, h + r * 0.5, z, 0, 0, -0.1, r * 1.22, r * 0.78, r * 1.16), c); S(place(ball(12, 4), x + r * 0.95, h + r * 0.55, z, 0, 0, -0.18, r * 0.62, 0.22, r * 0.85), c); S(place(ball(12, 5), x - 0.3, h + r * 0.3, z, 0, 0, 0, r * 1.0, r * 0.5, r * 0.98), '#cfcac2'); };
  const people = {
    dezzie: { top: '#4a3d5e', collar: '#e9e4d6', specs: '#1a1a1c', hat: flatCap('#6b5a45') },
    packie: { top: '#3d5a34', collar: '#8a3b2a', hat: flatCap('#2a3a2a') },
    nuala: { top: '#1d6b35', collar: '#e9e4d6', specs: '#33262a', hat: (S, x, h, z, r) => { const H1 = '#c9c4bc'; S(place(ball(12, 7, 0, 2 * PI, 0, PI * 0.6), x - 0.35, h + 0.45, z, 0, 0, 0.25, r * 1.2, r * 1.12, r * 1.18), H1); for (let k = 0; k < 9; k++) { const a = 1.2 + k / 8 * (2 * PI - 2.4); S(place(ball(6, 4), x - 0.2 + Math.cos(a) * r * 1.02, h + 0.5 + (k % 2) * 0.9, z + Math.sin(a) * r * 1.06, 0, 0, 0, 0.95, 0.95, 0.95), H1); } } },
    bridie: { top: '#7fb8b0', collar: '#fff2f4', specs: '#7a2f55', hat: (S, x, h, z, r) => { const H1 = '#ece9ea';
      for (let k = 0; k < 10; k++) { const a = 1.25 + k / 9 * (2 * PI - 2.5); S(place(ball(6, 4), x - 0.1 + Math.cos(a) * r * 1.0, h - 0.4 + (k % 2) * 0.6, z + Math.sin(a) * r * 1.02, 0, 0, 0, 1, 1, 1), H1); }
      S(place(new THREE.LatheGeometry([[3.3, 0.2], [3.35, 0], [2.6, 0.05], [2.55, 0.9], [2.1, 1.9], [1.1, 2.4], [0, 2.5]].map(q => new THREE.Vector2(...q)), 14), x - 0.3, h + r * 0.45, z, 0, 0, -0.06), '#f59abf'); S(place(tube(2.64, 2.6, 0.55, 14, true), x - 0.3, h + r * 0.45 + 0.5, z), '#d9447f'); S(place(ball(6, 4), x - 0.2, h + r * 0.45 + 0.6, z + 2.65, 0, 0, 0, 0.65, 0.65, 0.4), '#fff2a8'); } },
    ciaran: { top: '#24262b', hat: (S, x, h, z, r) => { S(place(ball(12, 6), x - 0.35, h - 0.2, z, 0, 0, 0, r * 0.95, r * 0.95, r * 0.96), '#5a3a1e'); S(place(ball(14, 6, 0, 2 * PI, 0, PI * 0.5), x - 0.05, h + r * 0.35, z, 0, 0, 0.08, r * 1.08, r * 0.95, r * 1.05), '#e02211'); S(place(ball(10, 4), x - r * 1.15, h + r * 0.32, z, 0, 0, 0.18, r * 0.75, 0.2, r * 0.8), '#c01a0c'); } },
  };
  let other = null;   // set while a traffic car is built: who's driving it, instead of one of the racers
  function cabin(K, s, o) {   // seats, dash, floor, and the driver
    const S = (g, c) => K.put(g, c, { g: 0.05 }), y = o.seat, z = o.z, sc = o.cloth;
    S(place(box(o.dash - o.back, 0.4, 19), (o.dash + o.back) / 2, y - 5, 0), '#121214');
    S(place(rbox(5, 3.4, o.dashW || 23.4, 1.2), o.dash, s.T(0) - 0.6, 0), '#1c1c20'); S(place(rbox(2.4, 1.6, 5, 0.7), o.dash - 1.6, s.T(0) + 1.2, z), '#141416');
    for (const k of [-1, 1]) { S(place(rbox(7, 2.4, 7.4, 1), o.x + 0.6, y - 2.2, k * z, 0, 0, 0.1), sc); S(place(rbox(2, 9.6, 7.2, 0.95), o.x - 4, y + 2.4, k * z, 0, 0, 0.2), sc); if (k < 0 || !o.nohead) S(place(rbox(1.3, 2.4, 4, 0.6), o.x - 5.1, y + 8, k * z, 0, 0, 0.2), sc); }
    if (o.rear) { S(place(rbox(2.4, 9, 22, 1.1), o.rear, y + 1.4, 0, 0, 0, 0.28), sc); S(place(rbox(5, 2.6, 22, 1), o.rear + 4, y - 2.4, 0), sc); S(place(box(o.shelf || 7, 0.4, o.shelfW || 22), o.rear - 4.4, s.T(-20) - 0.2, 0), '#19191c'); }
    person(K, o.x, y, z, Object.assign({ wheel: [o.x + 6.4, y + 2.7] }, other || o.who));
  }
  function armGroup(mat, sleeve, extra, pos) {   // the yock arm out of the window: the game shows it and wags rotation.x
    const K = new Kit(); K.put(bar([0, 0, 0], [0, 9.4, 0], 1.45, 1.05, 9), sleeve, { g: 0.05 }); K.put(place(rbox(2, 2.4, 1.1, 0.5), 0, 11, 0), SKIN, { g: 0.05 });
    for (const [a, b, l] of [[-0.7, -0.12, 1.5], [0, 0, 1.75], [0.7, 0.12, 1.5]]) K.put(bar([a, 12, 0], [a + b, 12 + l, 0], 0.32, 0.26, 5), SKIN, { g: 0.05 }); K.put(bar([1, 10.6, 0], [1.9, 11.8, 0], 0.36, 0.28, 5), SKIN, { g: 0.05 });
    if (extra) extra(K); const g = new THREE.Group(), a = new THREE.Mesh(K.geo(), mat); a.rotation.x = 0.6; a.scale.setScalar(1.15); g.add(a); g.position.set(...pos); return g;   // (leaning out, so it shows past the roof from behind)
  }

  // ---------------------------------------------------------------- what each car has on top of its skins
  const mirrorPod = (K, x, y, z, c, k = 1) => { K.put(place(rbox(2 * k, 2.1 * k, 3.4 * k, 0.9 * k), x, y, z, 0, 0.18), c, { g: 1, m: 0.3 }); K.put(place(new THREE.PlaneGeometry(2.8 * k, 1.5 * k), x - 1.06 * k, y, z + 0.1, 0, -PI / 2 + 0.18), '#8fa9bd', { g: 1.5 }); K.put(bar([x + 0.3, y - 0.9, z - 1], [x + 0.6, y - 1.9, z - 2.6], 0.55, 0.7, 6), '#121214', { g: 0.2 }); };
  const handle = (K, x, y, z, c, m) => K.put(place(rbox(3, 0.62, 0.7, 0.3), x, y, z), c, { g: 1, m });
  const plates = (K, n, xf, yf, xr, yr, w = 8.6) => { if (other) n = 'traffic'; card(K, P[n], w, w * 0.214, xf, yf, 0, PI / 2); card(K, P[n], w, w * 0.214, xr, yr, 0, -PI / 2); };
  // each returns after calling mirror(), or undefined when all of it is to be mirrored
  const MAKE = {
    polo(K, lo) {
      const s = SHAPES.polo; tub(K, s, lo); house(K, s, lo); if (lo) { K.mirror(); plates(K, 'polo', 34.22, 9, -34.2, 9); return true; }
      mirrorPod(K, 10, 18.6, 15.3, s.paint); for (const x of [-2.2, -17]) handle(K, x, 15.1, s.HW - 0.05, s.paint, s.metal);
      K.mirror();
      K.put(place(rbox(4.6, 0.7, 16.6, 0.34), -25.7, 24.42, 0, 0, 0, 0.2), s.paint, { g: 1, m: s.metal });                       // roof spoiler
      K.put(place(rbox(2.6, 1.3, 0.7, 0.33), -22.4, 26.2, 0, 0, 0, 0.12), s.paint, { g: 1 });                                  // shark fin
      K.put(place(tube(0.6, 0.6, 2.4, 10).rotateZ(PI / 2), -31.6, 3.4, -8.6), '#4c5055', { g: 1 });
      plates(K, 'polo', 34.22, 9, -34.2, 9);
      cabin(K, s, { seat: 13.6, x: -4.6, z: 6.3, dash: 10.2, back: -24, rear: -19, cloth: '#33353b', nohead: true, who: people.dezzie });
      return true;
    },
    micra(K, lo) {
      const s = SHAPES.micra; tub(K, s, lo); house(K, s, lo);
      const HL = (g, k = 1) => place(g, 22.4, 14.2, 9.3, 0, -0.42, -0.72, 3.9 * k, 2.3 * k, 2.7 * k);                          // round-eyed headlamps
      if (!lo) K.put(HL(ball(18, 4, 0, 2 * PI, PI * 0.46, PI * 0.2), 1.04), s.paint, { g: 1, m: s.metal });
      { const g = ball(lo ? 8 : 18, lo ? 3 : 7, 0, 2 * PI, 0, PI * 0.46).toNonIndexed(), q = g.attributes.position.clone(); let i = 0; K.put(HL(g, 1.04), '#fff', { g: 1.4, uv: () => { const r = P.bug.uv(40 + q.getX(i) * 38, 40 - q.getZ(i) * 38); i++; return r; } }); }
      if (lo) { K.mirror(); plates(K, 'micra', 30.22, 8.9, -30.2, 8.7); return true; }
      K.put(place(ball(10, 7), 10.2, 19.2, 14, 0, 0.12, 0, 1.15, 1.35, 1.7), s.paint, { g: 1, m: s.metal }); K.put(place(new THREE.CircleGeometry(1, 12), 9.0, 19.2, 14.05, 0, -PI / 2 + 0.12, 0, 1.4, 1.1, 1), '#8fa9bd', { g: 1.5 }); K.put(bar([10.4, 18.4, 13.2], [10.8, 17.3, 12.2], 0.6), '#121214');
      for (const x of [-1.2, -14.2]) handle(K, x, 15.4, s.HW - 0.35, s.paint, s.metal);
      K.mirror(); const S = (g, c) => K.put(g, c, { g: 0.05 });
      K.put(bar([0.6, 26.4, 0], [-2.2, 29.4, 0], 0.13, 0.08, 5), '#111113'); K.put(place(tube(0.6, 0.6, 2.4, 10).rotateZ(PI / 2), -28, 3.5, -7), '#777c82', { g: 1 });
      plates(K, 'micra', 30.22, 8.9, -30.2, 8.7);
      cabin(K, s, { seat: 14, x: -3.4, z: 5.9, dash: 10.4, back: -20, rear: -16.6, shelf: 8, shelfW: 15, cloth: '#7f7390', nohead: true, who: people.bridie });
      S(place(box(2.6, 2, 4.2), -21.4, 19.2, -5), '#4fb3e8'); S(place(box(2.66, 0.5, 4.26), -21.4, 19.2, -5), '#fff3d8'); S(place(new THREE.ConeGeometry(0.8, 1.8, 6), -21.4, 20.9, -5, 0.15), '#ffffff');   // tissues and the crocheted cushion on the shelf
      [['#f7efe0', 2.5], ['#e2574c', 2], ['#f2c14e', 1.4], ['#4f9d8f', 0.8]].forEach(([c, r], i) => S(i ? place(new THREE.CircleGeometry(r, 14), -22.2 - i * 0.05, 20.4, 1.6, 0, -PI / 2) : place(ball(12, 6), -21.4, 20.4, 1.6, 0, 0, 0, 0.75, r, r), c));
      return true;
    },
    subaru(K, lo) {
      const s = SHAPES.subaru, dk = '#0d2470'; tub(K, s, lo); house(K, s, lo);
      if (!lo) { mirrorPod(K, 9.2, 17, 14.8, s.paint); for (const x of [-1, -13.4]) handle(K, x, 13.7, s.HW + 0.02, s.paint, s.metal);
        K.put(place(rbox(4.4, 5, 0.8, 0.35), -29.4, 17.4, 9.8, 0, 0, 0.2), s.paint, { g: 1, m: s.metal }); }
      else K.put(place(box(4.6, 5, 0.8), -29.4, 17.4, 9.8), s.paint, { g: 1 });
      K.mirror();
      K.put(place(lo ? box(5, 0.8, 25.4) : rbox(5, 0.95, 25.4, 0.45), -30.4, 19.8, 0, 0, 0, 0.1), dk, { g: 1, m: 0.3 });       // the wing
      { // bonnet scoop: a wedge with a dark mouth
        const g = rbox(9, 2.6, 8.4, 1.1), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i); p.setY(i, p.getY(i) * (x > 0 ? 1 : lerp(1, 0.3, -x / 4.5))); p.setZ(i, p.getZ(i) * lerp(0.85, 1, (x + 4.5) / 9)); } g.computeVertexNormals();
        K.put(place(g, 19.4, 15.1, 0, 0, 0, -0.1), s.paint, { g: 1, m: s.metal }); K.put(place(rbox(0.6, 1.5, 7, 0.28), 23.8, 15.05, 0, 0, 0, -0.1), '#08080a', { g: 0.1 }); }
      plates(K, 'subaru', 34.24, 7.5, -34.22, 8.9); if (lo) return true;
      K.put(place(tube(1.15, 1.15, 3, 12).rotateZ(PI / 2), -32.6, 3.7, -8.6), '#8d9298', { g: 1.2 }); K.put(place(new THREE.CircleGeometry(0.95, 12), -34.12, 3.7, -8.6, 0, -PI / 2), '#060606', { g: 0 });
      cabin(K, s, { seat: 11.9, x: -3.4, z: 6.2, dash: 9.6, back: -18, rear: -16.6, shelf: 6, cloth: '#1e2a55', nohead: true, who: people.ciaran });
      return true;
    },
    van(K, lo) {
      const s = SHAPES.van; tub(K, s, lo); house(K, s, lo);
      if (!lo) { mirrorPod(K, 14.4, 20.6, 16.6, '#17181a', 1.25); for (const x of [-0.6, -6.6]) handle(K, x, 16.4, s.HW + 0.1, '#17181a', 0); }
      K.mirror();
      for (const k of [-1, 1]) card(K, P.post, 21, 5.04, -18.8, 24, k * 15.0, k > 0 ? 0 : PI, -0.09, 0.6);
      plates(K, 'van', 35.24, 9.9, -35.22, 6.4); if (lo) return true;
      K.put(bar([4, 32.6, 5], [2, 37, 5], 0.14, 0.08, 5), '#111113'); K.put(place(tube(0.7, 0.7, 1.6, 10).rotateZ(PI / 2), -33.6, 3.2, -9), '#6d7277', { g: 0.8 });
      K.put(place(box(0.5, 26, 27), -5.6, 18, 0), '#1a1c1e', { g: 0.05 }); K.put(place(box(25, 0.4, 24), -19, 13.4, 0), '#1a1c1e', { g: 0.05 });                                                       // bulkhead behind the seats
      cabin(K, s, { seat: 15.6, x: 2.2, z: 6.6, dash: 13.4, back: -5, cloth: '#2b2f33', who: people.nuala });
      K.put(place(box(5, 3, 4), 1, 15.2, -6.4, 0, 0.3), '#b98a52', { g: 0.05 }); K.put(place(box(4, 2, 5), 0.6, 17.6, -6.2, 0, -0.2), '#c79a63', { g: 0.05 });   // parcels on the passenger seat
      return true;
    },
  };

  if (CAST) Object.assign(MAKE, CAST.make({ THREE, SHAPES, C, P, V3, PI, clamp, lerp, smooth, place, box, ball, tube, rbox, bar, card, tub, house, cabin, mirrorPod, handle, plates }));
  // ---------------------------------------------------------------- Packie's tractor
  const TR = { red: '#b00c26', grey: '#dcdcd6', iron: '#3a3d40', rear: { x: -14, z: 14.6, R: 14, w: 8.4 }, front: { x: 20, z: 11.6, R: 7.6, w: 5 } };
  function trWheel(R, w, lo) {
    const K = wheel(R, w, P.rtr, { rim: 0.6, n: lo ? 12 : 26, lo, lip: '#b8960f', dish: 0.1, dish2: 0.2 }); if (lo) return K;
    const n = R > 10 ? 18 : 15;   // chevron lugs
    for (let k = 0; k < n; k++) for (const sd of [-1, 1]) { const a = (k + (sd > 0 ? 0.5 : 0)) / n * 2 * PI, l = place(box(R * 0.105, R * 0.085, w * 0.56), 0, R * 1.0, sd * w * 0.24, 0, sd * 0.62, 0); K.put(l.rotateZ(a), '#1b1b1e', { g: 0.08 }); }
    return K;
  }
  function tractor(K, lo) {
    const { red, grey, iron } = TR, Rb = (a, b, c, r) => lo ? box(a, b, c) : rbox(a, b, c, r), pt = (g, c, o) => K.put(g, c, Object.assign({ g: 0.8 }, o));
    // half: mudguards, cab posts, steps, lamps
    { const R0 = TR.rear.R + 1.7, n = lo ? 5 : 14, a0 = 0.12, a1 = PI * 0.9, pos = [];
      for (let k = 0; k <= n; k++) { const a = lerp(a0, a1, k / n), q = (r, z) => new V3(TR.rear.x + Math.cos(a) * r, TR.rear.R + Math.sin(a) * r, z); pos.push([q(R0 - 5, 9.4), q(R0 - 0.7, 9.4), q(R0, 10.2), q(R0 + 0.15, 14), q(R0, 18.2), q(R0 - 0.5, 19), q(R0 - 1.5, 19.1)]); }
      K.skin(pos, () => ({ c: new THREE.Color(red), g: 0.9 }), () => new V3(TR.rear.x, TR.rear.R, 14)); }
    if (!lo) {
      for (const [a, b] of [[[1.6, 17, 10.6], [-1.6, 41, 9.6]], [[-12.6, 30, 11], [-13, 41, 10]], [[-26, 27, 10.8], [-24.6, 41, 9.8]]]) pt(bar(a, b, 0.75, 0.65, 6), grey);
      pt(place(rbox(5, 0.8, 4, 0.3), 1, 9.4, 11), iron, { g: 0.2 }); pt(place(rbox(5, 0.8, 4, 0.3), 1.6, 13.4, 10.6), iron, { g: 0.2 }); pt(bar([3.4, 9.4, 12.6], [2.4, 17, 11.6], 0.3), iron); pt(bar([-1.4, 9.4, 12.6], [-1, 17, 11.6], 0.3), iron);
      pt(bar([-1.6, 31, 10], [0.6, 32, 14.6], 0.25), '#111'); pt(place(rbox(0.8, 4.4, 2.8, 0.35), 0.6, 32.6, 15.6, 0, 0.2), '#141416', { g: 0.4 }); pt(place(new THREE.PlaneGeometry(2.3, 3.8), 0.15, 32.6, 15.55, 0, -PI / 2 + 0.2), '#8fa9bd', { g: 1.5 });
      for (const x of [2.4, -25.8]) { pt(place(tube(1.1, 0.9, 1.3, 10).rotateZ(x > 0 ? PI / 2 : -PI / 2), x, 41.4, 7.6), '#22252a', { g: 0.4 }); pt(place(new THREE.CircleGeometry(0.95, 10), x + Math.sign(x) * 0.7, 41.4, 7.6, 0, x > 0 ? PI / 2 : -PI / 2), '#eef3f6', { g: 1.2 }); }
      pt(bar([-24, 9, 4], [-33, 7.4, 6.4], 0.75), iron, { g: 0.2 }); pt(bar([-22, 17, 5], [-29.4, 8.4, 5.6], 0.4), iron, { g: 0.2 });                    // linkage arms
      pt(bar([20, 7.6, 2], [20, 7.6, 9.6], 1.3, 1, 7), iron, { g: 0.2 });
    }
    card(K, P.trLamp, 3.2, 1.8, -29.7, 19.6, 14.4, -PI / 2, 0, 1);
    // cab glass: a pane each side of the door post, front and back in halves
    const pane = (a, b, c, d) => { const g = new THREE.BufferGeometry(), q = [a, b, c, a, c, d], uv = [[0, 0], [80, 0], [80, 80], [0, 0], [80, 80], [0, 80]]; g.setAttribute('position', new THREE.Float32BufferAttribute(q.flat(), 3)); g.computeVertexNormals(); let i = 0; K.put(g, '#fff', { g: 1, uv: () => P.pane.uv(...uv[i++]) }); };
    pane([-12.6, 20, 10.9], [1.2, 17.4, 10.6], [-1.6, 41, 9.6], [-13, 41, 10]); pane([-25.6, 29, 10.8], [-12.8, 31, 10.9], [-13, 41, 10], [-24.6, 41, 9.8]);
    pane([1.6, 24, 10.6], [1.6, 24, 0], [-1.4, 41, 0], [-1.4, 41, 9.6]); pane([-26, 26, 0], [-26, 26, 10.8], [-24.6, 41, 9.8], [-24.6, 41, 0]);
    K.mirror();
    // bonnet: a rounded box that drops and narrows to the nose, its sides and nose from the sheet
    { const g = Rb(28, 11.4, 11.6, 1.7), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const f = (p.getX(i) + 14) / 28; p.setZ(i, p.getZ(i) * lerp(1, 0.86, f)); if (p.getY(i) > 0) p.setY(i, p.getY(i) - 2.2 * f * f); } if (lo) g.computeVertexNormals();
      const X = 17.6, Y = 20.6; K.put(place(g, X, Y, 0), '#fff', { g: 1, uv: (v, n) => { const f = (v.x - X + 14) / 28; return n.x > 0.97 ? P.trNose.uv(50 + v.z / 5.2 * 48, clamp((v.y - Y + 5.7) / 9.6, 0, 1) * 98 + 1) : Math.abs(n.z) > 0.97 ? P.trSide.uv(clamp(f, 0, 1) * 196 + 2, clamp((v.y - Y + 5.7) / (11.4 - 2.2 * f * f), 0, 1) * 80 + 2)   : P.trSide.uv(4, 40); } }); }
    if (!other) for (const k of [-1, 1]) card(K, P.trName, 10, 3.4, 10.6, 19.6, k * 5.72, (k > 0 ? 0 : PI) + k * 0.029, 0, 1);
    pt(place(Rb(26, 7, 7.6, 1), 15, 12.6, 0), iron, { g: 0.2 }); pt(place(Rb(18, 9, 11, 1.4), -10, 13, 0), iron, { g: 0.2 }); pt(place(tube(2.4, 2.4, 26, 10).rotateX(PI / 2), -14, 14, 0), iron, { g: 0.2 });
    pt(place(Rb(3.4, 6, 11, 0.6), 31, 11.6, 0), '#1e2022', { g: 0.3 });                                                                               // front weights
    pt(place(Rb(27, 9, 19.6, 1), -12.4, 21, 0), red, { g: 0.6 }); pt(place(Rb(31, 3.4, 24, 1.5), -12, 42.4, 0, 0, 0, -0.02), grey, { g: 0.8 }); if (lo) pt(place(box(25, 17, 20), -12, 32, 0), '#0c1114', { g: 1.5 });
    pt(bar([12, 24, -4.2], [12, 38, -4.2], 1.05, 1.05, lo ? 5 : 10), '#26282a', { g: 0.3 }); pt(bar([12, 37, -4.2], [10.6, 41, -4.2], 0.7, 0.7, lo ? 4 : 8), '#9aa0a5', { g: 1 });
    if (lo) return;
    pt(bar([12, 27, -4.2], [12, 34, -4.2], 1.6, 1.6, 10), '#303336', { g: 0.3 }); pt(bar([7, 25, 4], [7, 30, 4], 0.7), '#141416'); pt(place(ball(8, 5), 7, 30.6, 4, 0, 0, 0, 1.4, 1, 1.4), '#141416', { g: 0.4 });
    pt(place(tube(1.2, 1, 1.8, 10), -20, 45, 6), '#ff9a1a', { g: 1.4 }); if (!other) card(K, P.tractor, 7.2, 1.6, -30.4, 14.6, 0, -PI / 2); pt(bar([-22, 12, 0], [-32, 11, 0], 0.5), iron, { g: 0.2 });
    pt(place(box(23, 0.5, 19), -12, 25.7, 0), '#141416', { g: 0.05 }); pt(place(rbox(3, 5, 9, 0.8), -0.2, 27, 0), '#1a1b1d', { g: 0.1 }); pt(place(rbox(7, 2, 8, 0.9), -16, 27.4, 0), '#26272b', { g: 0.05 }); pt(place(rbox(1.8, 7, 7.6, 0.8), -19.8, 31, 0, 0, 0, 0.12), '#26272b', { g: 0.05 });
    person(K, -15, 28.4, 0, Object.assign({ wheel: [-7.6, 30.8] }, other || people.packie));
  }

  // ---------------------------------------------------------------- traffic (Mamore Gap): the school bus, and a tractor drawing bales
  const HAIR = c => (S, x, h, z, r) => { S(place(ball(12, 7, 0, 2 * PI, 0, PI * 0.55), x - 0.35, h + 0.35, z, 0, 0, 0.3, r * 1.1, r * 1.05, r * 1.08), c); };
  const LOCALS = { micra: { top: '#7a3d3a', hat: HAIR('#4a3220') }, polo: { top: '#2f4254', specs: '#1a1a1c', hat: HAIR('#8c8780') } };
  const arch = (K, x, r, z) => K.put(place(new THREE.CircleGeometry(r, 18), x, r * 0.86, z, 0, z > 0 ? 0 : PI), '#060607', { g: 0 });
  function bus(K, lo) {
    const cream = '#e9e5d8', red = '#9c1d22', dark = '#0d0f11', Rb = (a, b, c, r) => lo ? box(a, b, c) : rbox(a, b, c, r);
    { const g = Rb(122, 49, 36.6, 4.6), p = g.attributes.position;   // the body: the windscreen leans back, the roof is a little narrower than the floor
      for (let i = 0; i < p.count; i++) { const y = p.getY(i) + 24.5, up = smooth((y - 22) / 27); if (p.getX(i) > 50) p.setX(i, p.getX(i) - 6.5 * up * up); p.setZ(i, p.getZ(i) * (1 - 0.06 * up)); }
      if (lo) g.computeVertexNormals(); K.put(place(g, 0, 31.5, 0), cream, { g: 1 }); }
    K.put(place(Rb(121.4, 7.5, 36.9, 1.6), 0, 13.6, 0), red, { g: 1 }); K.put(place(box(118, 5, 33), 0, 8.4, 0), dark, { g: 0.1 });
    for (const k of [-1, 1]) {
      K.put(place(box(115, 1.1, 0.3), -1, 25.4, k * 18.3), red, { g: 0.6 });
      K.put(place(box(104, 15.6, 0.4), -4.5, 38.6, k * 17.95, k * -0.045), dark, { g: 0.8 });
      const n = 6; for (let i = 0; i < n; i++) if (!(k < 0 && i === n - 1)) card(K, P.pane, 16.2, 14.2, -47.5 + i * 17.4, 38.6, k * 18.25, k > 0 ? 0 : PI, k > 0 ? -0.045 : 0.045, 1);
      for (const x of [36, -34]) arch(K, x, 11.4, k * 18.6);
      if (!lo) for (let i = 0; i < 5; i++) K.put(place(box(0.3, 9, 0.25), -46 + i * 21, 15, k * 18.42), '#5c1114', { g: 0.3 });      // panel joins
      card(K, P.trLamp, 3.4, 6.6, -61.2, 19.5, k * 14, -PI / 2, 0, 1);
      K.put(place(ball(10, 7), 60.2, 16.4, k * 12.6, 0, 0, 0, 1.4, 2.5, 3.5), '#e9eef0', { g: 1.4 }); K.put(place(ball(8, 5), 60.4, 16.2, k * 16.4, 0, 0, 0, 1.2, 1.7, 1.2), '#ef8a1a', { g: 1 });
      if (!lo) { K.put(bar([56, 46, k * 17], [60.5, 43.5, k * 21], 0.5), dark, { g: 0.2 }); K.put(place(rbox(1.7, 8, 4.4, 0.8), 60.6, 39, k * 21.4), dark, { g: 0.4 }); }
    }
    card(K, P.pane, 13, 29, 44.8, 26, -18.8, PI, 0.02, 1); K.put(place(box(0.5, 29, 0.4), 44.8, 26, -18.95), dark, { g: 0.2 });          // the door, on the footpath side
    K.put(place(box(0.5, 19, 32), 58.2, 38, 0, 0, 0, 0.21), dark, { g: 0.6 }); for (const k of [-1, 1]) card(K, P.pane, 15.6, 17.6, 58.65, 38, k * 7.8, PI / 2, -0.21, 1);
    K.put(place(box(0.4, 12, 25), -61.05, 38.5, 0), dark, { g: 0.6 }); card(K, P.pane, 24, 11, -61.35, 38.5, 0, -PI / 2, 0, 1);
    card(K, P.school, 18, 6.4, -61.45, 28.6, 0, -PI / 2, 0, 0.4); card(K, P.school, 20, 6, 55.6, 51.6, 0, PI / 2, -0.3, 0.4);
    K.put(place(Rb(2, 4, 35.6, 0.9), 60.8, 10.6, 0), dark, { g: 0.3 }); K.put(place(Rb(2, 4, 35.6, 0.9), -61, 10.6, 0), dark, { g: 0.3 });
    if (!lo) { K.put(place(rbox(26, 3.4, 20, 1.4), -20, 57.2, 0), '#d8d4c6', { g: 0.5 }); for (const k of [-1, 1]) K.put(bar([59.4, 29.5, k * 2], [58.4, 37, k * 11], 0.28), '#0a0a0a'); }
    plates(K, 'traffic', 61.95, 10.6, -62.15, 10.8, 9.5);
  }
  const baleShape = lo => new THREE.LatheGeometry([[0.01, -15], [10, -15.3], [13, -14.6], [14.2, -12], [14.5, 0], [14.2, 12], [13, 14.6], [10, 15.3], [0.01, 15]].map(q => new THREE.Vector2(...q)), lo ? 10 : 22).rotateX(PI / 2);
  const TX = 34;   // how far forward of the middle of the whole rig the tractor sits
  function bales(K, lo) {   // a flat trailer with three wrapped bales, roped down
    const iron = TR.iron, Rb = (a, b, c, r) => lo ? box(a, b, c) : rbox(a, b, c, r);
    K.put(place(Rb(61, 2.6, 34, 0.8), -35, 14.2, 0), '#6b4d33', { g: 0.1 }); for (const k of [-1, 1]) K.put(place(box(61, 2.8, 1.2), -35, 13.4, k * 17.2), '#8c2f1d', { g: 0.4 });
    for (const k of [-1, 1]) K.put(place(box(60, 3.6, 2), -35, 11, k * 7), iron, { g: 0.2 }); K.put(bar([-5, 11.6, 0], [7, 8.6, 0], 1.3), iron, { g: 0.2 });
    K.put(place(box(1.6, 15, 32), -5, 22.5, 0), '#8c2f1d', { g: 0.3 }); K.put(place(Rb(5, 4, 30, 0.8), -36, 8.4, 0), iron, { g: 0.2 });
    const wrap = ['#14161a', '#15181b', '#a9bfae'];
    [[-20.5, 30.2], [-49.6, 30.2], [-35, 55.1]].forEach(([x, y], i) => K.put(place(baleShape(lo), x, y, 0, 0, 0, i * 1.1), wrap[i], { g: 0.75 }));
    for (const k of [-1, 1]) { card(K, P.trLamp, 1.8, 4.6, -65.9, 12.6, k * 13.6, -PI / 2, 0, 1);
      if (!lo) { const pts = [[-5.6, 16, 0], [-7, 36, 0], [-24, 66, 0], [-46, 66, 0], [-63.6, 36, 0], [-65, 16, 0]]; for (let i = 0; i < 5; i++) K.put(bar(pts[i].map((v, a) => a === 2 ? k * 8 : v), pts[i + 1].map((v, a) => a === 2 ? k * 8 : v), 0.3, 0.3, 5), '#d8763a'); } }
    card(K, P.traffic, 9, 2, -65.95, 12.2, 0, -PI / 2);
  }

  if (ext) { Object.assign(T, { Kit, place, box, ball, tube, rbox, bar, card, tub, house, wheel, person, flatCap, people, cabin, mirrorPod, handle, SKIN, lamp: P.trLamp }); MAKE[ext.name] = (K, lo) => ext.make(K, lo, T); }

  // ================================================================ build
  const cache = {};
  function geo(n) {
    if (cache[n]) return cache[n];
    const K = new Kit(), L = new Kit(); L.solid = 1;
    if (n.includes('~')) {   // 'van~dezzie': one of these with another of the people at the wheel (somebody picked it to race in)
      const [b, w] = n.split('~'), own = cache[b]; delete cache[b]; other = people[w];
      const g = geo(b); other = null; if (own) cache[b] = own; else delete cache[b]; return cache[n] = g;
    }
    if (n[0] === '+') {   // a racer's shape with somebody else at the wheel
      const b = n.slice(1), own = cache[b]; delete cache[b]; other = LOCALS[b];
      const g = geo(b); other = null; if (own) cache[b] = own; else delete cache[b]; return cache[n] = g;
    }
    if (ext && n !== ext.name) { const [b, d] = n.split('@'); other = people[d]; const g = geo(b); other = null; delete cache[b]; return cache[n] = g; }   // 'hiace@nuala': who's driving
    if (n === 'bus') {
      K.solid = 1; bus(K, false); bus(L, true);   // (nothing's modelled inside: its glass is only dark)
      const w = [[36, 9.6, 17.2], [-34, 9.6, 17.2]]; for (const [x, r, z] of w) for (const k of [1, -1]) addTo(L, wheel(r, 6, P.rvan, { lo: true, n: 10 }), x, r, z * k, k);
      return cache[n] = { body: K.geo(), far: L.geo(), wheels: w.map(q => [...q, wheel(9.6, 6, P.rvan, { lip: '#a9aeb3', dish: 0.95, dish2: 1 }).geo()]) };
    }
    if (n === 'silage') {
      const w = [[TR.front.x + TX, TR.front.R, TR.front.z, trWheel(TR.front.R, TR.front.w).geo()], [TR.rear.x + TX, TR.rear.R, TR.rear.z, trWheel(TR.rear.R, TR.rear.w).geo()]], tw = [[-28, 7.4, 13.6], [-44, 7.4, 13.6]];
      other = { top: '#5a5f3c', hat: flatCap('#3a3f45') };
      for (const [k, lo] of [[K, false], [L, true]]) { tractor(k, lo); for (let i = 0; i < k.p.length; i += 3) k.p[i] += TX; bales(k, lo); }
      other = null;
      for (const t of [TR.front, TR.rear]) for (const z of [1, -1]) addTo(L, trWheel(t.R, t.w, true), t.x + TX, t.R, t.z * z, z);
      for (const [x, r, z] of tw) for (const k of [1, -1]) addTo(L, wheel(r, 5.4, P.rvan, { lo: true, n: 10 }), x, r, z * k, k);
      const g = wheel(7.4, 5.4, P.rvan, { lip: '#8f969b', dish: 0.6, dish2: 0.8 }).geo(); for (const q of tw) w.push([...q, g]);
      return cache[n] = { body: K.geo(), far: L.geo(), wheels: w };
    }
    if (n === 'tractor') {
      tractor(K, false); tractor(L, true);
      for (const t of [TR.front, TR.rear]) for (const z of [1, -1]) addTo(L, trWheel(t.R, t.w, true), t.x, t.R, t.z * z, z);
      return cache[n] = { body: K.geo(), far: L.geo(), wheels: [TR.front, TR.rear].map(t => [t.x, t.R, t.z, trWheel(t.R, t.w).geo()]) };
    }
    const s = SHAPES[n], w = s.wheel, rc = CAST ? P[s.rim] : { polo: P.rpolo, micra: P.rmic, subaru: P.rsub, van: P.rvan }[n] || P[ext.rim], ww = s.ww || { polo: 4, van: 4, micra: 3.6, subaru: 4.6 }[n] || ext.tyre;
    for (const [k, lo] of [[K, false], [L, true]]) if (!MAKE[n](k, lo)) k.mirror();
    const deep = n === 'polo' || n === 'subaru', g = wheel(w.R, ww, rc, s.wheelOpt || (ext && ext.wheel) || { lip: n === 'subaru' ? '#c9a13a' : n === 'polo' ? '#c3c8cd' : '#7b8086', dish: deep ? 0.45 : 0.85, dish2: deep ? 0.55 : 1 }).geo();
    for (const x of [w.f, w.r]) for (const z of [1, -1]) addTo(L, wheel(w.R, ww, rc, { lo: true, n: 10 }), x, w.R, w.z * z, z);
    return cache[n] = { body: K.geo(), far: L.geo(), wheels: [[w.f, w.R, w.z, g], [w.r, w.R, w.z, g]] };
  }
  function addTo(L, k, x, y, z, sgn) { // merge a wheel into the far version
    for (let v = 0; v < k.at; v += 3) for (const j of sgn > 0 ? [0, 1, 2] : [0, 2, 1]) { const i = v + j; L.p.push(k.p[i * 3] + x, k.p[i * 3 + 1] + y, k.p[i * 3 + 2] * sgn + z); L.n.push(k.n[i * 3], k.n[i * 3 + 1], k.n[i * 3 + 2] * sgn); L.t.push(k.t[i * 2], k.t[i * 2 + 1]); for (const a of ['c', 'm']) L[a].push(k[a][i * 3], k[a][i * 3 + 1], k[a][i * 3 + 2]); }
  }
  const mats = {};
  const ARMS = { polo: ['#4a3d5e', null, [-4.2, 16.6, 13.6]], van: ['#1d6b35', K => K.put(place(box(5.4, 3.6, 4.4), 0, 15.2, 0), '#b98a52', { g: 0.05 }), [3, 18.4, 15]] };
  if (CAST) Object.assign(ARMS, CAST.arms({ THREE, place, bar, box }));
  function build(n, from) {   // from: the paint to swap for the car's own (traffic); each of those has its own material
    return (B, addWheelObj, paint) => {
      const G = geo(n), mat = from && paint ? carMat(from, paint) : mats[n] ||= carMat(), near = new THREE.Mesh(G.body, mat), far = new THREE.Mesh(G.far, mat), wheels = [];
      near.receiveShadow = far.receiveShadow = true;
      // near and far versions; the wheels belong to the near one but hang off B (the game steers them), so they're switched here too
      const lod = new THREE.LOD(); lod.position.y = LIFT; lod.addLevel(near, 0); lod.addLevel(far, H.far || FAR, 0.08);
      const up = lod.update; lod.update = function (cam) { up.call(this, cam); for (const w of wheels) w.visible = near.visible; };
      B.add(lod);   // (first, so it's updated before the wheels are looked at)
      G.wheels.forEach(([x, y, z, g], i) => { for (const k of [-1, 1]) { const w = new THREE.Mesh(g, mat); w.receiveShadow = true; w.position.set(x, y + LIFT, z * k); if (k < 0) w.scale.z = -1; wheels.push(w); addWheelObj(w, i === 0); } });
      const A = ARMS[n.split('~')[0]]; let arm = null; if (A) { arm = armGroup(mat, ...A); arm.visible = false; B.add(arm); }
      return { arm, tail: mat.userData.tail };
    };
  }
  if (ext) {   // (its own material each time, so two of them in one race don't share brake lights)
    const make = (n, who) => { ARMS[n] ||= [who.top, null, ext.armAt]; return build(n); };
    return { [ext.name]: (B, add, c) => { const d = people[c?.driver] ? c.driver : 'dezzie', n = ext.name + '@' + d; delete mats[n]; return make(n, people[d])(B, add); }, sheet: cv, geo };
  }
  if (CAST) { const o = { sheet: cv, stats: () => Object.fromEntries(CAST.order.map(n => { const g = geo(n), t = x => x.attributes.position.count / 3; return [n, { body: t(g.body), wheels: g.wheels.reduce((a, w) => a + 2 * t(w[3]), 0), far: t(g.far) }]; })) }; for (const n of CAST.order) o[n] = build(n); return o; }
  const out = {}; for (const n of ['polo', 'van', 'micra', 'subaru', 'tractor']) out[n] = build(n);
  // traffic: other people's cars (two shapes, any colour), the school bus, a tractor and bales
  const hm = build('+micra', SHAPES.micra.paint), hp = build('+polo', SHAPES.polo.paint);
  out.hatch = (B, add, c) => { return (c.look % 2 ? hm : hp)(B, add, c.paint); };
  out.bus = build('bus'); const rig = build('silage', TR.red); out.silage = (B, add, c) => rig(B, add, c.look % 2 ? '#1d5fa8' : '#1c6b2c');
  // as they come, unless whoever's driving (c.driver) isn't the owner or it's been painted (c.paint): only for cars picked in game/pick.js
  for (const [n, owner, from] of [['polo', 'dezzie', SHAPES.polo.paint], ['van', 'nuala', SHAPES.van.paint], ['micra', '', SHAPES.micra.paint], ['subaru', '', SHAPES.subaru.paint], ['tractor', '', TR.red]]) {
    const own = out[n]; out[n] = (B, add, c) => { const who = c && c.driver && c.driver !== owner ? '~' + c.driver : ''; return who || (c && c.paint) ? build(n + who, from)(B, add, c.paint) : own(B, add); };
  }
  out.sheet = cv; out.stats = () => Object.fromEntries(['polo', 'van', 'micra', 'subaru', 'tractor'].map(n => { const g = geo(n), t = x => x.attributes.position.count / 3; return [n, { body: t(g.body), wheels: g.wheels.reduce((a, w) => a + 2 * t(w[3]), 0), far: t(g.far) }]; }));
  return out;
}
