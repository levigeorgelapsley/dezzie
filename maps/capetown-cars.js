// 1970s Cape Town cars for Dezzie's Donegal Dash.
// Same car frame as buildPolo/buildVan in index.html: +x forward, +y up, +z right (right-hand drive: the driver
// sits at +z), ~16.8 game units to the metre, wheel bottoms at y = 0. Each builder is (B, addWheelObj) => { arm, tail }:
// meshes go into group B, wheels go through addWheelObj(wheelObject, isFront), `arm` is a group pivoting at the
// shoulder with the arm along +y (null for the AI cars) and `tail` is that car's own tail-lamp material.
// Static parts are merged into one mesh per material (built once per model, shared by every copy of it).

export const CAR_SPECS = {
  cortina: { len: 75, wid: 33 },   // Ford Cortina Mk III saloon, 4.27 m x 1.70 m
  kombi: { len: 78, wid: 34 },     // VW T2 bay-window Kombi, 4.5 m x 1.72 m
  beetle: { len: 68, wid: 30 },    // VW Beetle, 4.08 m x 1.54 m
  bakkie: { len: 68, wid: 30 },    // Datsun 1200 bakkie, 3.94 m x 1.50 m
  valiant: { len: 85, wid: 36 },   // Chrysler Valiant-style sedan, 4.9 m x 1.9 m
};

export function makeCapeTownCars(H) {
  const { THREE, stdM, skinC, clamp, mergeGeometries } = H;
  const PI = Math.PI;

  // ---------------------------------------------------------------- helpers
  const phys = o => new THREE.MeshPhysicalMaterial(o);
  // 1970s South African plate: black, silver characters, thin bright rim
  function saPlate(txt) {
    const c = document.createElement('canvas'); c.width = 256; c.height = 56; const x = c.getContext('2d');
    x.fillStyle = '#0d0d0e'; x.fillRect(0, 0, 256, 56);
    x.strokeStyle = '#b9bcc0'; x.lineWidth = 3; x.strokeRect(3.5, 3.5, 249, 49);
    x.fillStyle = '#e6e7e3'; x.font = 'bold 36px "Arial Narrow", Arial, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.fillText(txt, 128, 30);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  }
  const randPlate = () => { const d = n => String(Math.floor(Math.random() * 10 ** n)).padStart(n, '0'); return `CA ${d(3)}-${d(3)}`; };
  function addPlate(B, txt, x, y, z, w, front) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, w * 56 / 256), new THREE.MeshBasicMaterial({ map: saPlate(txt), toneMapped: false }));
    m.position.set(x, y, z); m.rotation.y = front ? PI / 2 : -PI / 2; B.add(m); return m;
  }
  const shape = pts => { const s = new THREE.Shape(); pts.forEach((p, i) => i ? s.lineTo(p[0], p[1]) : s.moveTo(p[0], p[1])); return s; };
  // side profile (x, y) extruded across the car, centred on z = 0; `half` is the finished half width (bevel included)
  function extrudeSide(pts, half, bevel, segs = 3) {
    const depth = Math.max(0.1, 2 * (half - bevel));
    const g = new THREE.ExtrudeGeometry(shape(pts), { depth, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelSegments: segs, curveSegments: 6 });
    g.translate(0, 0, -depth / 2); return g;
  }
  // squeeze z of every vertex by k(x, y, z)
  function pinch(g, k) { const p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, p.getZ(i) * k(p.getX(i), p.getY(i), p.getZ(i))); g.computeVertexNormals(); return g; }
  // a flat panel (side-view polygon) laid on the right-hand flank: z = zAt(x, y) + out + local thickness
  function sidePanel(poly, zAt, out = 0.15, thick = 0.6, bevel = 0) {
    const g = new THREE.ExtrudeGeometry(shape(poly), { depth: thick, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 1, curveSegments: 4 });
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) p.setZ(i, zAt(p.getX(i), p.getY(i)) + out + p.getZ(i));
    g.computeVertexNormals(); return g;
  }
  // wheel-arch cut-out points along the sill (front to back), like the Polo's
  function arch(pts, cx, R, wy, sill, n = 12) {
    const a0 = Math.asin(clamp((sill - wy) / R, -1, 1));
    for (let k = 0; k <= n; k++) { const a = a0 + (PI - 2 * a0) * k / n; pts.push([cx + Math.cos(a) * R, wy + Math.sin(a) * R]); }
  }
  const curve = (pts, n) => new THREE.SplineCurve(pts.map(p => new THREE.Vector2(p[0], p[1]))).getPoints(n).map(v => [v.x, v.y]);
  const lerpY = (pts, x) => { // y of a polyline (sorted by descending x) at x
    for (let i = 0; i < pts.length - 1; i++) { const [x0, y0] = pts[i], [x1, y1] = pts[i + 1]; if (x <= x0 && x >= x1) return y0 + (y1 - y0) * (x0 - x) / (x0 - x1 || 1); }
    return x > pts[0][0] ? pts[0][1] : pts[pts.length - 1][1];
  };

  // collects geometry per material key, mirrors across z = 0 on request, merges once
  class Kit {
    constructor() { this.b = new Map(); this.order = {}; }
    put(geo, key, x = 0, y = 0, z = 0, mirror = false) {
      let g = geo.index ? geo.toNonIndexed() : geo.clone();
      for (const n of Object.keys(g.attributes)) if (n !== 'position' && n !== 'normal' && n !== 'uv') g.deleteAttribute(n);
      if (!g.attributes.uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
      g.clearGroups(); g.translate(x, y, z);
      if (!this.b.has(key)) this.b.set(key, []);
      this.b.get(key).push(g);
      if (mirror) { const m = g.clone(); m.scale(1, 1, -1); flip(m); this.b.get(key).push(m); }
      return this;
    }
    box(key, x, y, z, sx, sy, sz, mirror = false) { return this.put(new THREE.BoxGeometry(sx, sy, sz), key, x, y, z, mirror); }
    done() { const out = {}; for (const [k, list] of this.b) out[k] = mergeGeometries(list); return out; }
  }
  function flip(g) { // reverse triangle winding (after a mirror) so faces still point outwards
    for (const n of Object.keys(g.attributes)) {
      const at = g.attributes[n], s = at.itemSize, a = at.array;
      for (let t = 0; t < at.count; t += 3) for (let j = 0; j < s; j++) { const i1 = (t + 1) * s + j, i2 = (t + 2) * s + j, tmp = a[i1]; a[i1] = a[i2]; a[i2] = tmp; }
    }
  }
  // geometry helpers (pre-rotated)
  const cylX = (r, len, seg = 14, r2 = r) => new THREE.CylinderGeometry(r, r2, len, seg).rotateZ(PI / 2);   // axis along x
  const cylZ = (r, len, seg = 14) => new THREE.CylinderGeometry(r, r, len, seg).rotateX(PI / 2);           // axis along z
  const ringX = (r, t, seg = 18) => new THREE.TorusGeometry(r, t, 5, seg).rotateY(PI / 2);                // ring facing x
  const ellip = (sx, sy, sz, ws = 12, hs = 8, t0 = 0, tl = PI) => new THREE.SphereGeometry(1, ws, hs, 0, PI * 2, t0, tl).scale(sx, sy, sz);

  // ---------------------------------------------------------------- shared materials
  const MAT = {
    chrome: new THREE.MeshStandardMaterial({ color: '#dfe3e8', metalness: 1, roughness: 0.16 }),
    black: phys({ color: '#0d0d0e', roughness: 0.4, clearcoat: 0.5 }),
    rubber: stdM({ color: '#161617', roughness: 0.8 }),
    gap: stdM({ color: '#2a2620', roughness: 0.9 }),
    grille: stdM({ color: '#141516', roughness: 0.55, metalness: 0.3 }),
    alu: new THREE.MeshStandardMaterial({ color: '#a9aeb3', metalness: 0.8, roughness: 0.35 }),
    lamp: phys({ color: '#eef3f6', metalness: 0.2, roughness: 0.05, emissive: '#fff4dc', emissiveIntensity: 0.35, clearcoat: 1 }),
    amber: phys({ color: '#d77a12', roughness: 0.15, clearcoat: 1, emissive: '#ff8a1a', emissiveIntensity: 0.15 }),
    reverse: phys({ color: '#e9e6df', roughness: 0.1, clearcoat: 1 }),
    glass: phys({ color: '#0a1218', roughness: 0.12, transparent: true, opacity: 0.6, envMapIntensity: 0.8, depthWrite: false }),
    tint: phys({ color: '#0a1218', roughness: 0.1, transparent: true, opacity: 0.72, envMapIntensity: 1.0, depthWrite: false }),
    dark: phys({ color: '#18222b', roughness: 0.08, metalness: 0.1, clearcoat: 1, envMapIntensity: 1.6 }),
    seat: stdM({ color: '#4a2f1d', roughness: 0.7 }),
    interior: stdM({ color: '#221b16', roughness: 0.9 }),
    skin: stdM({ color: skinC, roughness: 0.75 }),
    tyre: stdM({ color: '#141414', roughness: 0.92 }),
  };
  const tailMat = () => phys({ color: '#8a0b0b', roughness: 0.1, clearcoat: 1, emissive: '#ff1a0a', emissiveIntensity: 0.4 });
  const MATS = { ...MAT };
  const addMats = o => Object.assign(MATS, o);
  // shirt fabric: 70s brown with orange and cream rings
  const shirtTex = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d');
    x.fillStyle = '#6e3712'; x.fillRect(0, 0, 64, 64);
    for (const [cx, cy] of [[16, 16], [48, 48], [48, 16], [16, 48]]) {
      const odd = (cx + cy) % 64 === 0; x.lineWidth = 3;
      x.strokeStyle = odd ? '#e8822a' : '#f0d29a'; x.beginPath(); x.arc(cx, cy, 10, 0, PI * 2); x.stroke();
      x.fillStyle = odd ? '#f0d29a' : '#e8822a'; x.beginPath(); x.arc(cx, cy, 4.5, 0, PI * 2); x.fill();
    }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(2, 2); return t;
  })();
  addMats({
    shirt: stdM({ map: shirtTex, roughness: 0.9 }),
    dezHair: stdM({ color: '#3b2516', roughness: 0.95 }),
    aviator: phys({ color: '#5a3d14', metalness: 0.9, roughness: 0.12 }),
    gold: new THREE.MeshStandardMaterial({ color: '#d9b24a', metalness: 1, roughness: 0.25 }),
  });

  // ---------------------------------------------------------------- wheels (steel rims, chrome hubcaps)
  const wheelCache = {};
  function steelWheel(R, W, disc = '#9b9ea2', cap = true, whitewall = false) {
    const key = [R, W, disc, cap, whitewall].join();
    if (wheelCache[key]) return wheelCache[key].clone();
    const g = new THREE.Group(), hw = W / 2, rim = R * 0.66;
    const prof = [[rim, -hw], [R * 0.9, -hw - 0.05], [R * 0.985, -hw * 0.72], [R, 0], [R * 0.985, hw * 0.72], [R * 0.9, hw + 0.05], [rim, hw]];
    g.add(new THREE.Mesh(new THREE.LatheGeometry(prof.map(([r, y]) => new THREE.Vector2(r, y)), 22).rotateX(PI / 2), MAT.tyre));
    if (whitewall) { const ww = new THREE.Mesh(new THREE.RingGeometry(rim + 0.5, R * 0.86, 22), stdM({ color: '#eeeeea', roughness: 0.8 })); ww.position.z = hw + 0.08; g.add(ww); }
    g.add(new THREE.Mesh(cylZ(rim + 0.05, W - 0.3, 18), stdM({ color: disc, roughness: 0.45, metalness: 0.3 })));
    const ring = new THREE.Mesh(new THREE.TorusGeometry(rim - 0.25, 0.28, 5, 22), MAT.chrome); ring.position.z = hw - 0.05; g.add(ring);
    if (cap) {
      const cr = rim * 0.74, cp = [[cr, hw - 0.3], [cr * 0.96, hw + 0.15], [cr * 0.8, hw + 0.5], [cr * 0.45, hw + 0.75], [0, hw + 0.82]];
      g.add(new THREE.Mesh(new THREE.LatheGeometry(cp.map(([r, y]) => new THREE.Vector2(r, y)), 18).rotateX(PI / 2), MAT.chrome));
    } else {
      const nut = new THREE.Mesh(cylZ(rim * 0.3, 0.6, 10), MAT.chrome); nut.position.z = hw; g.add(nut);
    }
    wheelCache[key] = g; return g.clone();
  }
  function wheels(addWheelObj, R, W, fx, rx, z, ...opt) {
    for (const x of [fx, rx]) for (const zs of [-1, 1]) {
      const w = steelWheel(R, W, ...opt); w.position.set(x, R, zs * z); if (zs < 0) w.scale.z = -1; addWheelObj(w, x === fx);
    }
  }

  // ---------------------------------------------------------------- shared people bits
  function makeArm(sleeveMat, x, y, z, shortSleeve) {
    const arm = new THREE.Group();
    if (shortSleeve) {
      const s = new THREE.Mesh(new THREE.CylinderGeometry(1.9, 2.1, 5, 10), sleeveMat); s.position.y = 2.5; arm.add(s);
      const f = new THREE.Mesh(new THREE.CylinderGeometry(1.25, 1.6, 9, 9), MAT.skin); f.position.y = 9; arm.add(f);
    } else {
      const s = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 1.95, 13, 10), sleeveMat); s.position.y = 6.5; arm.add(s);
    }
    const hand = new THREE.Mesh(new THREE.SphereGeometry(2.2, 10, 8), MAT.skin); hand.position.y = 14.6; hand.scale.set(0.8, 1.1, 1); arm.add(hand);
    arm.position.set(x, y, z); return arm;
  }
  // a simple head (sphere + nose) facing +x
  function headBase(k, x, y, z, r = 3.6) {
    k.put(new THREE.SphereGeometry(r, 14, 10), 'skin', x, y, z);
    k.box('skin', x + r - 0.05, y - 0.5, z, 0.8, 1.2, 0.8);
    k.put(new THREE.CylinderGeometry(1.4, 1.6, 2.6, 8), 'skin', x - 0.3, y - r - 0.6, z);
  }
  // hair: top cap plus a back/side shell (phi = 0 is the back of the head, -x)
  function hairCap(k, key, x, y, z, r, cover = 0.45, back = 0.72, sideSpan = 0.6) {
    k.put(new THREE.SphereGeometry(r, 14, 6, 0, PI * 2, 0, PI * cover), key, x, y, z);
    k.put(new THREE.SphereGeometry(r * 0.98, 12, 8, -PI * sideSpan, PI * sideSpan * 2, 0, PI * back), key, x - 0.15, y - 0.1, z);
  }
  function wipers(k, x, y, len, rake) {
    for (const z of [-4, 6]) k.put(new THREE.BoxGeometry(0.3, 0.25, len).rotateY(0.25).rotateZ(rake), 'black', x, y, z);
  }

  // ---------------------------------------------------------------- saloon body (Cortina, Valiant)
  // s: { prof, glass, roof, half, top, bevel, nose, tailX, tumble } → kit with body, glasshouse, pillars
  function saloonShell(k, s) {
    const { half, top } = s;
    const kz = (x, y) => { // plan view: round nose and tail, pull the shoulders in
      let f = 1;
      if (x > s.noseX) f -= ((x - s.noseX) / (s.len / 2 - s.noseX + 0.5)) ** 2 * s.noseK;
      if (x < s.tailX) f -= ((s.tailX - x) / (s.len / 2 + s.tailX + 0.5)) ** 2 * s.tailK;
      if (y > s.shoulder) f -= clamp((y - s.shoulder) / 2.5, 0, 1) * 0.035;
      return f;
    };
    k.put(pinch(extrudeSide(s.prof, half, s.bevel), (x, y) => kz(x, y)), 'paint');
    const tumble = y => 1 - s.tumble * clamp((y - s.belt) / (s.roofY - s.belt), 0, 1);
    k.put(pinch(extrudeSide(s.glass, top, 0.5, 2), (x, y) => tumble(y)), 'glass');
    k.put(extrudeSide(s.roof, top * tumble(s.roofY) + 0.1, 0.6, 3), s.roofMat);
    const zG = (x, y) => top * tumble(y);
    for (const [poly, key, out, th] of s.pillars) k.put(sidePanel(poly, zG, out ?? 0.12, th ?? 0.6), key, 0, 0, 0, true);
    { // a darker skin on the rear screen so it reads as glass from the chase camera
      const [x0, y0] = s.glass[3], [x1, y1] = s.glass[2], L = Math.hypot(x1 - x0, y1 - y0), nx = -(y1 - y0) / L * 0.62, ny = (x1 - x0) / L * 0.62;
      const zb = top * tumble(y0) - 1.0, zt = top * tumble(y1) - 1.0;
      const a = [x0 + nx + 0.4, y0 + ny + 0.3, -zb], b = [x0 + nx + 0.4, y0 + ny + 0.3, zb], c = [x1 + nx + 0.2, y1 + ny - 0.3, zt], d = [x1 + nx + 0.2, y1 + ny - 0.3, -zt];
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([...a, ...b, ...c, ...a, ...c, ...d], 3)); g.computeVertexNormals();
      k.put(g, 'tint');
    }
    return { kz, zSide: (x, y) => half * kz(x, y), zG };
  }

  // ================================================================ 1. Ford Cortina Mk III (player: young Dezzie)
  // 4.27 m (72), 1.70 m wide (28.6), wheelbase 2.58 m (43.3); harvest gold with a black vinyl roof
  let CORT = null;
  function cortinaGeo() {
    if (CORT) return CORT;
    addMats({
      cortPaint: phys({ color: '#d39a12', metalness: 0.05, roughness: 0.32, clearcoat: 0.7, clearcoatRoughness: 0.12, envMapIntensity: 0.9 }),
      vinyl: stdM({ color: '#16130f', roughness: 0.75 }),
    });
    const k = new Kit(), FX = 22.5, RX = -20.8, WY = 6.5, B = 1.0;
    const prof = [[34.2, 6.2]]; arch(prof, FX, 9, WY, 6); arch(prof, RX, 9, WY, 6);
    prof.push([-33.6, 6.4], [-34.6, 8.5], [-35, 12], [-34.8, 17.0], [-34.2, 18.4], [-33, 18.9], [-24, 19.3], [-10, 19.2], [9, 19.0], [15, 18.9],
      [25, 18.4], [31, 17.8], [33.6, 17.2], [34.6, 16.2], [35, 14], [34.9, 9], [34.6, 7.2]);
    const S = saloonShell(k, {
      prof, half: 14.3, top: 13.0, bevel: B, len: 72, noseX: 29, noseK: 0.07, tailX: -31, tailK: 0.05, shoulder: 18.5,
      belt: 20, roofY: 30.6, tumble: 0.16,
      glass: [[10.5, 19.6], [-1.2, 30.4], [-17.6, 30.6], [-25.4, 19.8]],
      roof: [[-0.5, 30.1], [-2.0, 31.2], [-16.6, 31.4], [-18.3, 30.3]], roofMat: 'vinyl',
      pillars: [
        [[[10.9, 19.9], [9.2, 19.9], [-2.4, 30.35], [-0.8, 30.4]], 'paint'],                            // A
        [[[-4.3, 19.9], [-6.0, 19.9], [-6.0, 30.45], [-4.3, 30.45]], 'paint', 0.15],                       // B
        [[[-4.1, 20.1], [-4.4, 20.1], [-4.4, 30.3], [-4.1, 30.3]], 'chrome', 0.6, 0.2],
        [[[-5.9, 20.1], [-6.2, 20.1], [-6.2, 30.3], [-5.9, 30.3]], 'chrome', 0.6, 0.2],
        [[[-17.6, 19.95], [-16.0, 30.4], [-18.2, 30.55], [-25.7, 20.0]], 'paint', 0.14],                 // C
        [[[-17.4, 20.1], [-15.8, 30.3], [-16.1, 30.3], [-17.7, 20.1]], 'chrome', 0.6, 0.2],
        [[[10.6, 19.7], [-25.4, 19.95], [-25.4, 20.45], [10.6, 20.2]], 'chrome', 0.1, 0.35],               // waist chrome
        [[[-0.6, 30.2], [-18.2, 30.4], [-18.2, 30.95], [-0.6, 30.75]], 'chrome', 0.15, 0.4],               // drip rail
        [[[10.6, 20.0], [-0.9, 30.5], [-0.9, 30.9], [10.9, 20.2]], 'chrome', 0.13, 0.3],                   // screen surround
      ],
    });
    // the coke-bottle hip: everything below the swage line stands proud, kicking up over the rear wheel
    const sw = curve([[34.3, 16.6], [24, 16.4], [12, 16.0], [0, 15.2], [-6, 14.95], [-11, 15.6], [-16, 17.3], [-21, 18.6], [-27, 19.05], [-34.4, 18.7]], 30);
    // bottom edge: from the tail forwards along the sill and round both arches
    const bottom = []; arch(bottom, RX, 8.3, WY, 5.8, 10); const rearArch = bottom.splice(0); arch(bottom, FX, 8.3, WY, 5.8, 10); const frontArch = bottom.splice(0);
    const hipPoly = [...sw, [-34.4, 7.5], [-33.8, 5.8], ...rearArch.reverse(), ...frontArch.reverse(), [33.8, 5.8], [34.3, 8]];
    k.put(sidePanel(hipPoly, S.zSide, -0.25, 0.6, 0.22), 'paint', 0, 0, 0, true);
    const swY = x => lerpY(sw, x), zHip = (x, y) => S.zSide(x, y) + 0.58;
    // door shut lines (split at the swage), handles, sill chrome, badge
    for (const x of [11.6, -5.1]) {
      k.box('gap', x, (6 + swY(x)) / 2, zHip(x, 10), 0.15, swY(x) - 6.2, 0.3, true);
      k.box('gap', x, (swY(x) + 19.7) / 2, S.zSide(x, 18) + 0.05, 0.15, 19.7 - swY(x), 0.3, true);
    }
    k.box('gap', -12.4, (6.2 + swY(-12.4)) / 2, zHip(-12.4, 10), 0.15, swY(-12.4) - 6.2, 0.3, true);   // rear door: up the arch, then along the hip
    { const y0 = swY(-12.4), h = 19.7 - y0;
      k.put(new THREE.BoxGeometry(0.15, Math.hypot(h, 5.2), 0.3).rotateZ(Math.atan2(5.2, h)), 'gap', -15.0, (y0 + 19.7) / 2, zHip(-15, 18) - 0.05, true); }
    for (const x of [8.2, -8.0]) k.box('chrome', x, 18.2, S.zSide(x, 18) + 0.25, 2.6, 0.55, 0.5, true);
    k.box('chrome', 1.2, 6.25, zHip(0, 6) + 0.05, 25.5, 0.6, 0.35, true);                          // sill trim
    k.box('chrome', -27.5, 16.4, zHip(-27.5, 16) + 0.05, 3.2, 0.5, 0.3, true);                      // script badge
    // front: wide black grille, four round lamps in chrome bezels, chrome bumper with over-riders, power-bulge bonnet
    k.box('grille', 35.9, 13.2, 0, 1.2, 5.8, 25.4);
    for (const y of [10.95, 12.45, 13.95, 15.45]) k.box('alu', 36.45, y, 0, 0.3, 0.32, 24.6);
    k.box('chrome', 36.4, 16.25, 0, 0.6, 0.55, 26.2); k.box('chrome', 36.4, 10.15, 0, 0.6, 0.5, 26.2);
    k.box('chrome', 36.2, 13.2, 12.95, 0.6, 6.6, 0.55, true);
    k.put(cylX(1.0, 0.4, 12).scale(1, 0.6, 1.5), 'chrome', 36.6, 13.2, 0);                                                 // centre badge
    for (const z of [6.5, 10.3]) {
      k.put(cylX(1.75, 0.8, 16), 'lamp', 36.5, 13.2, z, true);
      k.put(ringX(1.85, 0.32, 16), 'chrome', 36.8, 13.2, z, true);
    }
    k.box('chrome', 36.7, 8.6, 0, 1.8, 2.1, 28.2);
    k.put(new THREE.BoxGeometry(4.6, 2.1, 1.1).rotateY(-0.35), 'chrome', 34.6, 8.6, 14.15, true);
    k.box('rubber', 37.6, 8.8, 7.2, 0.9, 3.2, 1.3, true);
    k.box('amber', 35.4, 6.6, 10.4, 0.7, 1.2, 3.6, true);
    k.put(new THREE.ExtrudeGeometry(shape([[29, -2.2], [29, 2.2], [11, 4.4], [11, -4.4]]), { depth: 0.5, bevelEnabled: true, bevelThickness: 0.3, bevelSize: 0.5, bevelSegments: 2 })
      .rotateX(-PI / 2).rotateZ(-0.052), 'paint', 0, 19.35 + 0.57, 0);                              // power bulge
    wipers(k, 9.3, 20.6, 9, 0.12);
    // rear: ribbed horizontal lamp clusters, chrome bumper, exhaust
    for (const y of [14.35, 16.25]) k.box('chrome', -36.05, y, 9.9, 0.3, 0.28, 7.4, true);
    k.box('chrome', -35.75, 15.3, 9.9, 0.4, 4.1, 7.8, true);
    k.box('amber', -36.0, 15.3, 12.6, 0.6, 3.4, 1.9, true);
    k.box('reverse', -36.0, 15.3, 7.1, 0.6, 3.4, 1.4, true);
    k.box('chrome', -35.9, 17.2, 0, 0.4, 0.4, 12);
    k.box('chrome', -36.7, 9.6, 0, 1.8, 2.1, 28.2);
    k.put(new THREE.BoxGeometry(4.6, 2.1, 1.1).rotateY(0.35), 'chrome', -34.6, 9.6, 14.15, true);
    k.box('rubber', -37.6, 9.8, 7.2, 0.9, 3.2, 1.3, true);
    k.put(cylX(0.8, 3, 10), 'chrome', -35.6, 5.4, -9.5);
    // round chrome door mirror on the driver's side
    k.put(cylZ(0.3, 2.2, 6), 'chrome', 8.2, 20.8, 14.7);
    k.put(cylX(1.35, 0.7, 14), 'chrome', 8.2, 21.6, 15.9);
    k.put(cylX(1.15, 0.2, 14), 'dark', 7.8, 21.6, 15.9);
    // inside: dash, seats, big thin steering wheel
    k.box('interior', 7.8, 20.3, 0, 3.6, 2.8, 25);
    for (const zs of [-1, 1]) { k.box('seat', -6.5, 14.6, zs * 6.8, 7.5, 3, 9); k.put(new THREE.BoxGeometry(2.4, 11.5, 9).rotateZ(0.14), 'seat', -11, 20.0, zs * 6.8); }
    k.box('seat', -19, 15, 0, 6, 3.2, 24); k.box('seat', -22.2, 20, 0, 2.4, 9, 24);
    k.put(new THREE.TorusGeometry(3.4, 0.38, 6, 20).rotateY(PI / 2).rotateZ(0.42), 'black', 2.6, 22.0, 6.8);
    k.put(cylX(0.45, 5, 6).rotateZ(0.42), 'black', 4.8, 21.0, 6.8);
    // young Dezzie, 1975: big dark hair, sideburns, moustache, aviators, wide-collared 70s shirt
    const dx = -5.2, dy = 25.0, dz = 6.8;
    k.put(new THREE.BoxGeometry(5.6, 8.0, 8.6), 'shirt', -6.6, 18.6, dz);
    k.put(new THREE.BoxGeometry(3.6, 0.45, 3.0).rotateX(0.5).rotateY(-0.55), 'shirt', -4.3, 22.55, dz + 2.1);   // collar points
    k.put(new THREE.BoxGeometry(3.6, 0.45, 3.0).rotateX(-0.5).rotateY(0.55), 'shirt', -4.3, 22.55, dz - 2.1);
    k.box('skin', -3.75, 21.3, dz, 0.3, 2.4, 2.0);                                                   // open neck
    k.put(new THREE.TorusGeometry(1.1, 0.12, 4, 12).rotateX(PI / 2).rotateZ(0.6), 'gold', -3.9, 21.9, dz);   // chain
    headBase(k, dx, dy, dz, 3.7);
    hairCap(k, 'dezHair', dx - 0.35, dy + 0.3, dz, 4.05, 0.42, 0.78, 0.6);
    k.put(new THREE.SphereGeometry(3.9, 10, 6, -PI * 0.4, PI * 0.8, PI * 0.35, PI * 0.4), 'dezHair', dx - 0.5, dy - 0.3, dz); // fuller at the back
    k.put(new THREE.BoxGeometry(1.7, 3.4, 0.6).rotateZ(-0.1), 'dezHair', dx + 1.6, dy - 1.4, dz + 3.4);    // sideburns
    k.put(new THREE.BoxGeometry(1.7, 3.4, 0.6).rotateZ(-0.1), 'dezHair', dx + 1.6, dy - 1.4, dz - 3.4);
    k.put(ellip(0.75, 0.6, 1.9, 10, 6), 'dezHair', dx + 3.65, dy - 1.35, dz);                        // moustache
    for (const s of [-1, 1]) k.put(ellip(0.55, 1.0, 0.55, 6, 5), 'dezHair', dx + 3.35, dy - 2.1, dz + s * 1.7);
    for (const s of [-1, 1]) {                                                                         // aviators
      k.put(cylX(1.15, 0.25, 14).scale(1, 1.0, 1.2), 'aviator', dx + 3.7, dy + 0.3, dz + s * 1.45);
      k.put(ringX(1.2, 0.13, 14).scale(1, 1.0, 1.2), 'gold', dx + 3.78, dy + 0.3, dz + s * 1.45);
      k.box('gold', dx + 1.7, dy + 0.7, dz + s * 3.55, 4.0, 0.18, 0.18);
    }
    k.box('gold', dx + 3.85, dy + 1.0, dz, 0.18, 0.18, 1.0);
    CORT = { geo: k.done(), WY };
    return CORT;
  }
  function buildCortina(B, addWheelObj) {
    const C = cortinaGeo(), tail = tailMat();
    addMerged(B, C.geo, { paint: MATS.cortPaint, tail });
    // tail lamp lenses (own material per car: the game brightens it when braking)
    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.7, 3.3, 4.3), tail);
    for (const zs of [-1, 1]) { const m = tl.clone(); m.position.set(-36.0, 15.3, zs * 9.75); B.add(m); }
    addPlate(B, 'CA 74-1975', -36.15, 12.35, 0, 11.5);
    addPlate(B, 'CA 74-1975', 37.65, 6.0, 0, 10.5, true);
    wheels(addWheelObj, 6.5, 5.0, 22.5, -20.8, 12.2, '#8f9295', true);
    const arm = makeArm(MATS.shirt, -5.0, 21.2, 13.3); B.add(arm);
    return { arm, tail };
  }

  // ================================================================ 2. VW T2 bay-window Kombi (player 2)
  // 4.5 m (76), 1.72 m wide (29), wheelbase 2.4 m (40); white upper, sky-blue lower, surfboard on the rack
  let KOMBI = null;
  function kombiGeo() {
    if (KOMBI) return KOMBI;
    addMats({
      kLow: phys({ color: '#58a7d8', roughness: 0.35, clearcoat: 0.6, clearcoatRoughness: 0.15 }),
      kTop: phys({ color: '#f2efe6', roughness: 0.35, clearcoat: 0.6, clearcoatRoughness: 0.15 }),
      board: stdM({ color: '#f3e6c4', roughness: 0.4 }),
      stripe: stdM({ color: '#e0531f', roughness: 0.5 }),
      tee: stdM({ color: '#2a9d8f', roughness: 0.95 }),
      blond: stdM({ color: '#e7c66f', roughness: 0.9 }),
      band: stdM({ color: '#d63a1f', roughness: 0.8 }),
    });
    const k = new Kit(), FX = 24, RX = -16.3, WY = 6.6, HW = 14.5;
    const nose = x => 1 - (x > 29 ? ((x - 29) / 9) ** 2 * 0.1 : 0) - (x < -34 ? ((-34 - x) / 4) ** 2 * 0.03 : 0);
    const prof = [[36.4, 6.2]]; arch(prof, FX, 9.4, WY, 5.8); arch(prof, RX, 9.4, WY, 5.8);
    prof.push([-36.4, 6.0], [-36.8, 8], [-36.8, 22.3], [36.4, 22.3], [36.9, 14], [36.8, 8]);
    k.put(pinch(extrudeSide(prof, HW, 1.2), x => nose(x)), 'kLow');
    // white upper: passenger box, roof, cab glass
    k.put(extrudeSide([[11, 22.6], [11, 40.5], [-33, 40.5], [-35.6, 39.6], [-36.6, 37.5], [-36.8, 22.6]], 14.3, 1.0), 'kTop');
    k.put(pinch(extrudeSide([[32.5, 40.8], [31, 43.2], [-33, 43.4], [-35.5, 42.4], [-36.4, 40.6]], 14.0, 1.0), x => nose(x)), 'kTop');
    k.put(pinch(extrudeSide([[37.2, 24.8], [36.9, 31], [35.8, 37.2], [34, 40.6], [12.2, 40.8], [12.2, 24.8]], 14.0, 0.5, 2), x => nose(x)), 'glass');
    const zCab = (x, y) => 14.0 * nose(x);
    k.put(sidePanel([[36.9, 23.4], [12, 23.4], [12, 27.2], [36.9, 27.2]], zCab, 0.02, 0.4), 'kTop', 0, 0, 0, true);  // door top
    k.put(sidePanel([[37.0, 27.0], [35.4, 27.0], [32.9, 40.6], [34.6, 40.6]], zCab, 0.02, 0.4), 'kTop', 0, 0, 0, true); // A pillar
    k.put(sidePanel([[29.6, 27.1], [28.9, 27.1], [28.9, 40.4], [29.6, 40.4]], zCab, 0.05, 0.3), 'kTop', 0, 0, 0, true); // vent-window bar
    k.put(sidePanel([[15, 22.6], [12, 22.6], [12, 41], [15, 41]], zCab, 0.02, 0.4), 'kTop', 0, 0, 0, true);          // B pillar
    k.box('kTop', 37.7, 24.1, 0, 1.4, 1.8, 25.5);                                                    // under the windscreen
    k.box('kTop', 34.6, 41.4, 0, 1.6, 1.4, 24.8);                                                    // screen header (peak)
    for (const [x0, x1] of [[-32, -18], [-16, -2.5], [-0.5, 10]]) {
      const r = 1.2, p = [[x1, 27.2 + r], [x1 - r, 27.2], [x0 + r, 27.2], [x0, 27.2 + r], [x0, 39 - r], [x0 + r, 39], [x1 - r, 39], [x1, 39 - r]];
      k.put(sidePanel(p, () => 14.3, 0, 0.25), 'dark', 0, 0, 0, true);
    }
    for (let i = 0; i < 5; i++) k.box('gap', -33.5 + i * 1.6, 25.4, 14.45, 0.7, 2.6, 0.3, true);    // engine-bay louvres
    k.box('dark', -37.9, 35.4, 0, 0.3, 5.2, 20);                                                     // rear window
    k.box('gap', 0.5, 14.5, 14.55, 0.22, 16.5, 0.3, true); k.box('gap', 14.5, 14.5, 14.55, 0.22, 16.5, 0.3, true); // door lines
    k.box('chrome', 10, 19.5, 14.75, 2.8, 0.6, 0.5, true); k.box('chrome', 27.5, 26.0, 14.25, 2.4, 0.5, 0.4, true);
    // front: big round badge, round lamps with indicators above, white bumper, wipers
    k.put(ringX(3.3, 0.5, 22), 'kTop', 38.15, 17.0, 0);
    k.put(ringX(1.6, 0.35, 16), 'kTop', 38.15, 17.0, 0);
    for (const z of [10.3]) {
      k.put(cylX(2.35, 1.0, 16), 'lamp', 37.75, 13.4, z, true);
      k.put(ringX(2.45, 0.35, 16), 'chrome', 38.2, 13.4, z, true);
      k.put(cylX(0.9, 0.8, 10), 'amber', 37.6, 19.7, z, true);
    }
    k.box('kTop', 38.9, 7.6, 0, 1.9, 2.4, 29.2);
    k.put(new THREE.BoxGeometry(3.4, 2.4, 1.0).rotateY(-0.5), 'kTop', 37.6, 7.6, 14.6, true);
    wipers(k, 37.5, 25.6, 9, 1.35);
    // mirror on a long arm
    k.put(cylZ(0.25, 3, 6), 'black', 33.8, 29.6, 15.4); k.box('black', 33.8, 31.5, 17.1, 0.6, 4.4, 2.4);
    // rear: small vertical lamps, white bumper, exhaust
    k.box('kTop', -38.7, 7.6, 0, 1.9, 2.4, 29.2);
    k.put(cylX(0.8, 3, 10), 'chrome', -38.3, 5.2, -9);
    k.box('gap', -38.1, 13.5, 0, 0.3, 0.25, 22); k.box('gap', -38.1, 21.5, 0, 0.3, 0.25, 22);       // engine lid
    k.box('chrome', -38.15, 18, 0, 0.3, 0.6, 3);
    // roof rack and surfboard
    for (const z of [-12.2, 12.2]) {
      k.box('alu', -3, 46.6, z, 60, 0.6, 0.6);
      for (const x of [-31, -3, 25]) k.box('alu', x, 45.4, z, 0.6, 2.4, 0.6);
    }
    for (const x of [-26, -12, 4, 18]) k.box('alu', x, 46.6, 0, 0.6, 0.6, 24.4);
    k.put(ellip(26, 1.3, 5.2, 18, 8), 'board', -4, 48.1, 0);
    k.put(ellip(25.6, 1.36, 0.8, 14, 6), 'stripe', -4, 48.1, 0);
    k.put(new THREE.BoxGeometry(3, 2.2, 0.3).rotateZ(-0.4), 'board', -28.5, 46.4, 0);
    // inside: bench seats, flat steering wheel
    for (const zs of [-1, 1]) { k.box('seat', 22.5, 27, zs * 7, 7, 3, 10); k.box('seat', 18.5, 32.5, zs * 7, 2.4, 10, 10); }
    k.box('interior', 34.5, 26, 0, 4, 3.5, 26);
    k.put(new THREE.TorusGeometry(4.3, 0.42, 6, 22).rotateY(PI / 2).rotateZ(0.95), 'black', 29.5, 31.2, 7.2);
    k.put(cylX(0.5, 6, 6).rotateZ(0.95), 'black', 31.5, 28.6, 7.2);
    // the surfer: long blond hair, headband, teal tee
    const hx = 23.4, hy = 35.4, hz = 7.2;
    k.box('tee', 22.4, 30.2, hz, 5.4, 7.6, 8.4);
    headBase(k, hx, hy, hz, 3.6);
    hairCap(k, 'blond', hx - 0.3, hy + 0.3, hz, 4.0, 0.46, 0.85, 0.6);
    k.put(new THREE.BoxGeometry(2.6, 8.6, 7.6), 'blond', hx - 3.2, hy - 4.2, hz);                     // long hair down the back
    k.put(new THREE.BoxGeometry(2.2, 6.4, 1.2), 'blond', hx - 0.3, hy - 3.4, hz + 3.6);              // ...and over the shoulders
    k.put(new THREE.BoxGeometry(2.2, 6.4, 1.2), 'blond', hx - 0.3, hy - 3.4, hz - 3.6);
    k.put(new THREE.TorusGeometry(3.95, 0.42, 5, 22).rotateX(PI / 2), 'band', hx - 0.25, hy + 1.3, hz);
    KOMBI = { geo: k.done() };
    return KOMBI;
  }
  function buildKombi(B, addWheelObj) {
    const K = kombiGeo(), tail = tailMat();
    addMerged(B, K.geo, {});
    for (const zs of [-1, 1]) { const m = new THREE.Mesh(new THREE.BoxGeometry(0.8, 4.4, 2.4), tail); m.position.set(-38.3, 18.2, zs * 12.2); B.add(m); }
    addPlate(B, 'CA 69-4200', -38.15, 11.0, 0, 10.5);
    addPlate(B, 'CA 69-4200', 38.3, 9.9, 0, 10.5, true);
    wheels(addWheelObj, 6.6, 5.4, 24, -16.3, 12.0, '#e8e6df', true);
    const arm = makeArm(MATS.tee, 23.6, 28.4, 14.6, true); B.add(arm);
    return { arm, tail };
  }

  // ================================================================ 3. VW Beetle (AI): pale blue, woman in a headscarf
  // 4.08 m (68), 1.54 m wide (26), wheelbase 2.4 m (40)
  let BEETLE = null;
  function beetleGeo() {
    if (BEETLE) return BEETLE;
    addMats({
      bPaint: phys({ color: '#9cc6e0', roughness: 0.32, clearcoat: 0.7, clearcoatRoughness: 0.12 }),
      scarf: stdM({ color: '#c8324a', roughness: 0.9 }),
    });
    const k = new Kit(), FX = 20, RX = -19.5;
    // the cabin: two half-ellipsoids (short and steep in front, long sloping tail), in bands: roof, windows, body
    const dome = (t0, tl, key, s = 1) => {
      k.put(new THREE.SphereGeometry(1, 11, 6, PI / 2, PI, t0, tl).scale(16 * s, 21 * s, 11.4 * s), key, -5, 10, 0);
      k.put(new THREE.SphereGeometry(1, 12, 6, -PI / 2, PI, t0, tl).scale(28.5 * s, 21 * s, 11.4 * s), key, -5, 10, 0);
    };
    dome(0, 0.52, 'bPaint'); dome(0.52, 0.5, 'glass', 0.995); dome(1.02, PI / 2 - 1.02, 'bPaint');
    k.put(ellip(17, 9.5, 10.6, 18, 6, 0, PI / 2), 'bPaint', 15.5, 10, 0);                          // bonnet
    k.box('bPaint', 0, 7.8, 0, 56, 4.4, 21.5);                                                      // pan
    for (const x of [FX, RX]) k.put(ellip(11.5, 8.5, 4.2, 14, 6, 0, PI / 2), 'bPaint', x, 6.5, 9.2, true);   // mudguards
    k.box('rubber', 0, 6.4, 11.3, 18, 1.0, 4.2, true);                                             // running boards
    k.put(cylX(2.1, 3.4, 14, 1.7), 'lamp', 27.2, 12.4, 9.2, true);                                // lamps on the wings
    k.put(ringX(2.1, 0.3, 14), 'chrome', 28.9, 12.4, 9.2, true);
    k.box('chrome', 33.3, 7.6, 0, 1.0, 1.3, 23.5); k.box('chrome', -34.6, 7.6, 0, 1.0, 1.3, 23.5);   // blade bumpers
    for (const x of [32.6, -33.9]) k.box('chrome', x, 8.6, 5.5, 0.8, 4.2, 0.8, true);              // over-riders
    k.box('gap', -29.5, 14, 0, 2, 1.8, 6);                                                         // engine-lid vents
    k.box('chrome', 24.5, 17.2, 0, 14, 0.4, 0.6);                                                  // bonnet strip
    k.put(cylX(0.6, 3, 8), 'chrome', -33.5, 5.4, -6);
    // driver: headscarf, cat-eye shades
    k.box('seat', -6, 13.2, 6, 7, 3, 8.5); k.box('blouse', -5.5, 17.5, 6, 5, 7, 7.5);
    k.put(new THREE.TorusGeometry(3.2, 0.35, 6, 18).rotateY(PI / 2).rotateZ(0.5), 'black', 4, 19.6, 6);
    headBase(k, -4.2, 23.2, 6, 3.4);
    k.put(new THREE.SphereGeometry(3.85, 14, 8, -PI * 0.65, PI * 1.3, 0, PI * 0.72), 'scarf', -4.5, 23.4, 6);
    k.put(new THREE.SphereGeometry(3.85, 14, 6, 0, PI * 2, 0, PI * 0.36), 'scarf', -4.5, 23.4, 6);
    k.put(ellip(0.9, 1.3, 1.1, 6, 5), 'scarf', -2.2, 19.6, 6);                                       // the knot
    k.box('black', -1.0, 23.8, 6, 0.4, 1.0, 3.6);                                                   // shades
    BEETLE = { geo: k.done() };
    return BEETLE;
  }
  function buildBeetle(B, addWheelObj) {
    const G = beetleGeo(), tail = tailMat();
    addMerged(B, G.geo, {});
    for (const zs of [-1, 1]) { const m = new THREE.Mesh(new THREE.BoxGeometry(2.4, 3.4, 2), tail); m.position.set(-29.8, 11.2, zs * 9.8); B.add(m); }
    addPlate(B, randPlate(), -33.6, 11.6, 0, 9.5).rotation.z = 0.2;
    wheels(addWheelObj, 6.3, 4.4, 20, -19.5, 10.0, '#9cc6e0', true);
    return { arm: null, tail };
  }

  // ================================================================ 4. Datsun 1200 bakkie (AI): white, crates and a dog
  // 3.94 m (66), 1.50 m wide (25.5), wheelbase 2.3 m (38.6)
  let BAKKIE = null;
  function bakkieGeo() {
    if (BAKKIE) return BAKKIE;
    addMats({
      dPaint: phys({ color: '#f1f0ea', roughness: 0.35, clearcoat: 0.6, clearcoatRoughness: 0.15 }),
      khaki: stdM({ color: '#b5a172', roughness: 0.95 }),
      khakiD: stdM({ color: '#8a7a52', roughness: 0.95 }),
      wood: stdM({ color: '#b58a52', roughness: 0.95 }),
      woodD: stdM({ color: '#7d5a30', roughness: 0.95 }),
      orange: stdM({ color: '#f08a1c', roughness: 0.6 }),
      dog: stdM({ color: '#9a6634', roughness: 1 }),
      dogD: stdM({ color: '#3a2618', roughness: 1 }),
    });
    const k = new Kit(), FX = 21, RX = -17.6, WY = 6.2, HW = 12.8;
    const prof = [[31.8, 6.6]]; arch(prof, FX, 8.4, WY, 6.6);
    prof.push([-4.6, 6.6], [-4.6, 18.4], [9.2, 18.4], [24, 17.9], [31, 17.3], [32.2, 16.2], [32.3, 8]);
    k.put(pinch(extrudeSide(prof, HW, 0.8), x => 1 - (x > 29 ? ((x - 29) / 4) ** 2 * 0.05 : 0)), 'dPaint');
    const tumble = y => 1 - 0.09 * clamp((y - 19) / 10.6, 0, 1);
    k.put(pinch(extrudeSide([[9.5, 19.0], [3.4, 29.7], [-4.4, 29.7], [-4.4, 19.0]], 12.0, 0.5, 2), (x, y) => tumble(y)), 'glass');
    k.put(extrudeSide([[4.0, 29.4], [3.0, 30.9], [-4.6, 30.9], [-4.9, 29.4]], 11.2, 0.5, 2), 'dPaint');
    const zG = (x, y) => 12.0 * tumble(y);
    k.put(sidePanel([[9.6, 19.2], [8.1, 19.2], [2.6, 29.7], [3.9, 29.7]], zG), 'dPaint', 0, 0, 0, true);
    k.put(sidePanel([[-2.4, 19.2], [-4.9, 19.2], [-4.9, 29.7], [-2.4, 29.7]], zG), 'dPaint', 0, 0, 0, true);
    k.box('dPaint', -5.1, 24.5, 0, 0.8, 11, 22.4); k.box('dark', -5.55, 25.4, 0, 0.2, 4.6, 15);       // cab back + window
    k.box('gap', 9.6, 12.5, 12.85, 0.22, 11.5, 0.3, true); k.box('chrome', -1.5, 17, 12.95, 2.4, 0.5, 0.4, true);
    k.box('chrome', 10, 11.2, 12.85, 0.6, 0.6, 0.3, true);
    // load bed with arches, floor, tailgate
    const bed = [[-5.0, 6.4]]; arch(bed, RX, 7.8, WY, 6.4, 10); bed.push([-32.7, 6.4], [-33, 18.4], [-32.4, 19.0], [-5.0, 19.0]);
    k.put(new THREE.ExtrudeGeometry(shape(bed), { depth: 1.0, bevelEnabled: false }), 'dPaint', 0, 0, 11.8, true);
    k.box('dPaint', -19, 19.25, 12.1, 27.6, 0.5, 1.6, true);
    k.box('dPaint', -19, 10.6, 0, 27.6, 1.0, 23.8);
    k.box('dPaint', RX, 11.2, 9.4, 15, 3.6, 4.6, true);                                             // wheel tubs
    k.box('dPaint', -32.6, 14.3, 0, 1.0, 9.4, 24.6); k.box('dPaint', -32.6, 8.0, 0, 0.8, 3.4, 23.6);
    k.box('gap', -33.15, 17.6, 0, 0.2, 0.3, 22);
    k.box('chrome', -33.6, 8.2, 0, 1.6, 1.9, 25.6);
    // front: grille between round lamps, chrome bumper
    k.box('grille', 32.6, 12.6, 0, 1, 4.6, 23);
    for (const y of [11.3, 12.6, 13.9]) k.box('alu', 33.15, y, 0, 0.3, 0.3, 13.5);
    k.box('chrome', 33.1, 15.0, 0, 0.5, 0.45, 23.4); k.box('chrome', 33.1, 10.3, 0, 0.5, 0.45, 23.4);
    k.put(cylX(1.95, 0.8, 16), 'lamp', 33.2, 12.6, 8.8, true); k.put(ringX(2.05, 0.3, 16), 'chrome', 33.6, 12.6, 8.8, true);
    k.box('amber', 33.2, 8.6, 9.8, 0.5, 1, 2.6, true);
    k.box('chrome', 33.8, 8.4, 0, 1.6, 1.9, 25.6);
    k.put(cylZ(0.25, 2, 6), 'chrome', 6.5, 20.4, 12.6); k.box('chrome', 6.5, 21.4, 13.8, 0.5, 2.2, 2.6);   // mirror
    wipers(k, 9.0, 19.8, 8, 0.6);
    // load: two crates (one of oranges) and a dog
    const crate = (x, z, y = 14.1) => { k.box('wood', x, y, z, 7, 6, 7); for (const dy of [-2, 0, 2]) k.box('woodD', x, y + dy, z, 7.15, 0.5, 7.15); };
    crate(-28, -6.5); crate(-28, 1.2); crate(-27.5, -3, 20.1);
    for (const [ox, oz] of [[-1.6, -1.6], [1.6, -1.6], [-1.6, 1.6], [1.6, 1.6], [0, 0]]) k.put(new THREE.SphereGeometry(1.45, 7, 5), 'orange', -27.5 + ox, 23.0 + (ox || oz ? 0 : 0.9), -3 + oz);
    // dog (Ridgeback-ish), standing, looking out to the left side
    const gx = -13, gz = -3, gy = 11.1;
    k.box('dog', gx, gy + 6.2, gz, 9, 4.2, 3.8);
    for (const [lx, lz] of [[3.2, 1.2], [3.2, -1.2], [-3.4, 1.2], [-3.4, -1.2]]) k.box('dog', gx + lx, gy + 2.2, gz + lz, 1.2, 4.4, 1.2);
    k.put(new THREE.BoxGeometry(1, 5, 1).rotateZ(-0.9), 'dog', gx - 5.6, gy + 8.4, gz);
    k.box('dog', gx + 5.4, gy + 8.6, gz - 1.0, 3.6, 3.4, 3.4);
    k.box('dogD', gx + 7.8, gy + 8.0, gz - 1.2, 1.8, 1.7, 2.0);
    k.box('dogD', gx + 4.8, gy + 9.6, gz + 0.85, 1.4, 2.6, 0.5); k.box('dogD', gx + 4.8, gy + 9.6, gz - 2.85, 1.4, 2.6, 0.5);
    // driver: khaki shirt, bush hat with a dark band
    k.box('seat', -1.6, 13.5, 6, 6.5, 3, 8.5); k.box('khaki', -1.4, 17.8, 6, 5, 7.6, 8);
    k.put(new THREE.TorusGeometry(3.0, 0.36, 6, 18).rotateY(PI / 2).rotateZ(0.5), 'black', 6.4, 20.4, 6);
    headBase(k, 0.4, 23.0, 6, 3.4);
    k.put(new THREE.CylinderGeometry(4.8, 4.8, 0.35, 18), 'khaki', 0.2, 25.4, 6);
    k.put(new THREE.CylinderGeometry(2.9, 3.3, 2.7, 14), 'khaki', 0.2, 26.9, 6);
    k.put(new THREE.CylinderGeometry(3.32, 3.32, 0.7, 14), 'khakiD', 0.2, 25.95, 6);
    BAKKIE = { geo: k.done() };
    return BAKKIE;
  }
  function buildBakkie(B, addWheelObj) {
    const G = bakkieGeo(), tail = tailMat();
    addMerged(B, G.geo, {});
    for (const zs of [-1, 1]) { const m = new THREE.Mesh(new THREE.BoxGeometry(0.6, 3.6, 2.6), tail); m.position.set(-33.2, 14.0, zs * 10.6); B.add(m); }
    addPlate(B, randPlate(), -33.25, 13.8, 0, 9.5);
    wheels(addWheelObj, 6.2, 4.6, 21, -17.6, 10.4, '#2b2c2e', false);
    return { arm: null, tail };
  }

  // ================================================================ 5. big Valiant-style sedan (AI): metallic maroon
  // 4.9 m (82), 1.9 m wide (31.6), wheelbase 2.8 m (47)
  let VAL = null;
  function valiantGeo() {
    if (VAL) return VAL;
    addMats({
      vPaint: phys({ color: '#6a1426', metalness: 0.55, roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.08 }),
      slick: phys({ color: '#0c0b0a', roughness: 0.15, clearcoat: 1 }),
      suit: stdM({ color: '#2c3b55', roughness: 0.9 }),
    });
    const k = new Kit(), FX = 26.5, RX = -21, WY = 7;
    const prof = [[39.2, 6.6]]; arch(prof, FX, 9.6, WY, 6.4); arch(prof, RX, 9.6, WY, 6.4);
    prof.push([-38.8, 6.6], [-39.8, 8.5], [-40, 13], [-39.8, 18.2], [-39, 19.4], [-37, 19.6], [-26, 19.8], [-10, 19.7], [11, 19.6], [20, 19.5],
      [33, 19.2], [38.6, 18.8], [39.8, 17.8], [40, 14], [39.9, 9], [39.6, 7.4]);
    const S = saloonShell(k, {
      prof, half: 15.8, top: 14.4, bevel: 1.0, len: 82, noseX: 35, noseK: 0.05, tailX: -36, tailK: 0.04, shoulder: 19,
      belt: 20.5, roofY: 30.8, tumble: 0.14,
      glass: [[12, 20.2], [0.5, 30.5], [-17.5, 30.7], [-26.5, 20.4]],
      roof: [[1, 30.2], [-0.5, 31.4], [-16.6, 31.6], [-18.2, 30.4]], roofMat: 'paint',
      pillars: [
        [[[12.4, 20.4], [10.7, 20.4], [-0.6, 30.5], [0.9, 30.6]], 'paint'],
        [[[-5.0, 20.4], [-6.8, 20.4], [-6.8, 30.6], [-5.0, 30.6]], 'black', 0.15],
        [[[-14.6, 20.4], [-16.5, 30.5], [-18.4, 30.7], [-26.8, 20.4]], 'paint'],
        [[[12.2, 20.25], [-26.6, 20.35], [-26.6, 20.85], [12.2, 20.75]], 'chrome', 0.1, 0.35],
        [[[0.9, 30.35], [-18.3, 30.55], [-18.3, 31.1], [0.9, 30.9]], 'chrome', 0.15, 0.4],
      ],
    });
    for (const x of [13.2, -5.9]) k.box('gap', x, 13.3, S.zSide(x, 13) + 0.05, 0.22, 13.5, 0.3, true);
    k.box('gap', -14, 13.3, S.zSide(-14, 13) + 0.05, 0.22, 13.5, 0.3, true);
    k.box('chrome', -0.5, 14.2, S.zSide(0, 14) + 0.2, 70, 0.7, 0.4, true);                          // full-length side moulding
    for (const x of [10, -9.6]) k.box('chrome', x, 18.6, S.zSide(x, 18) + 0.25, 2.8, 0.55, 0.5, true);
    // front: full-width chrome egg-crate grille, big square lamps, heavy bumper, bonnet ornament
    k.box('grille', 40.85, 13.6, 0, 1.2, 6.2, 28.6);
    for (const y of [11.2, 12.8, 14.4, 16.0]) k.box('chrome', 41.5, y, 0, 0.3, 0.35, 28);
    for (const z of [-4.5, -1.5, 1.5, 4.5]) k.box('chrome', 41.5, 13.6, z, 0.3, 6, 0.35);
    k.box('chrome', 41.4, 16.85, 0, 0.6, 0.6, 29.4); k.box('chrome', 41.4, 10.35, 0, 0.6, 0.6, 29.4);
    k.box('lamp', 41.6, 13.6, 10.6, 0.6, 3.6, 5.4, true); k.box('chrome', 41.4, 13.6, 10.6, 0.5, 4.3, 6.1, true);
    k.box('chrome', 41.9, 8.6, 0, 2.2, 2.6, 31.6);
    k.put(new THREE.BoxGeometry(5, 2.6, 1.2).rotateY(-0.35), 'chrome', 39.6, 8.6, 15.6, true);
    k.box('amber', 41.2, 6.5, 9, 0.5, 1.2, 4, true);
    k.put(new THREE.ConeGeometry(0.7, 2.4, 6).rotateZ(-PI / 2), 'chrome', 38.2, 19.9, 0);
    wipers(k, 10.8, 20.9, 10, 0.12);
    // rear: wide lamp strips, bumper, twin pipes
    k.box('chrome', -40.95, 16.3, 9.2, 0.4, 3.3, 11.6, true);
    k.box('chrome', -41.9, 8.6, 0, 2.2, 2.6, 31.6);
    k.put(new THREE.BoxGeometry(5, 2.6, 1.2).rotateY(0.35), 'chrome', -39.6, 8.6, 15.6, true);
    k.put(cylX(0.8, 3, 10), 'chrome', -40.6, 5.6, -10); k.put(cylX(0.8, 3, 10), 'chrome', -40.6, 5.6, -7.6);
    // inside and the driver: slicked-back hair, navy suit
    k.box('interior', 9.5, 21, 0, 3.6, 2.8, 28);
    for (const zs of [-1, 1]) k.box('seat', -7, 15, zs * 7.5, 8, 3, 10);
    k.put(new THREE.BoxGeometry(2.4, 11, 26).rotateZ(0.12), 'seat', -11.5, 20.5, 0);
    k.put(new THREE.TorusGeometry(3.6, 0.4, 6, 20).rotateY(PI / 2).rotateZ(0.4), 'black', 3.5, 22.5, 7.4);
    k.box('suit', -6.4, 19.2, 7.4, 5.6, 8, 9);
    k.box('blouse', -3.65, 21.5, 7.4, 0.3, 2.6, 2.2);
    headBase(k, -5.2, 25.4, 7.4, 3.6);
    hairCap(k, 'slick', -5.5, 25.6, 7.4, 3.85, 0.42, 0.62, 0.58);
    VAL = { geo: k.done() };
    return VAL;
  }
  function buildValiant(B, addWheelObj) {
    const G = valiantGeo(), tail = tailMat();
    addMerged(B, G.geo, { paint: MATS.vPaint });
    for (const zs of [-1, 1]) { const m = new THREE.Mesh(new THREE.BoxGeometry(0.6, 2.7, 11), tail); m.position.set(-41.1, 16.3, zs * 9.2); B.add(m); }
    addPlate(B, randPlate(), -41.15, 12.2, 0, 11);
    wheels(addWheelObj, 7.0, 5.6, 26.5, -21, 13.4, '#6a1426', true, true);
    return { arm: null, tail };
  }

  // other people's cars (mayhem's traffic) are the same models in another colour: one extra material for each paint and colour
  let spray = null; const sprayed = new Map(), PAINTS = ['paint', 'bPaint', 'dPaint', 'kLow'];
  const inPaint = (key, mat) => { const k = key + mat.id + spray; let m = sprayed.get(k); if (!m) { sprayed.set(k, m = mat.clone()); m.color.set(spray); } return m; };
  const orSprayed = f => (B, add, c) => { spray = c && c.traffic ? c.paint : null; try { return f(B, add, c); } finally { spray = null; } };
  // one mesh per material key ('paint' is mapped per model)
  function addMerged(B, geo, map) {
    for (const key in geo) {
      let mat = map[key] || MATS[key]; if (spray && mat && PAINTS.includes(key)) mat = inPaint(key, mat);
      if (!mat) { console.warn('capetown-cars: no material', key); continue; }
      const m = new THREE.Mesh(geo[key], mat);
      if (key === 'glass') m.renderOrder = 2; else if (key === 'tint') m.renderOrder = 3;
      B.add(m);
    }
  }
  addMats({ blouse: stdM({ color: '#f3e3b3', roughness: 0.95 }) });

  return { cortina: orSprayed(buildCortina), kombi: orSprayed(buildKombi), beetle: orSprayed(buildBeetle), bakkie: orSprayed(buildBakkie), valiant: orSprayed(buildValiant), saPlate };
}
