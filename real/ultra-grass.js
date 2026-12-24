// Ultra graphics: real blades of grass round the camera. The ground is cut into squares; each one near the camera gets a few thousand
// clumps of five blades, planted by the same rules as everything else on the map (never on road, paving, yards, water, car parks or
// in a house), coloured like the ground they stand on, blown about by the wind and pushed aside by cars. Further out the clumps
// thin, shrink and stop, by which time they're a pixel or two high and the ground's own photo has taken over. Only real/ultra.js uses this.

const CH = 160, STEP = 10, NS = CH / STEP + 1;   // a square's size (two cells of the terrain mesh); how finely it asks what the ground is
const REACH = 980, MAX = 2500;                    // how far the grass goes; clumps in a square

export function createGrass({ THREE, H, U, patch }) {
  const { groundH, groundN, roadEdge, roadNear, sideClear, inRiver, landAt, hash, THEME, REAL, T, photo, buildings } = H;
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v, mix = (a, b, t) => a + (b - a) * t;

  // ---- what colour the ground is at a point, worked out the way the ground's own material does it (see realGround in index.html)
  const lin = h => { const c = new THREE.Color(h); return [c.r, c.g, c.b]; };
  const mean = (() => { const im = photo.grass.image, c = document.createElement('canvas'); c.width = c.height = 16; const x = c.getContext('2d', { willReadFrequently: true }); x.imageSmoothingQuality = 'high'; x.drawImage(im, 0, 0, 16, 16);
    const d = x.getImageData(0, 0, 16, 16).data, s = [0, 0, 0]; for (let i = 0; i < d.length; i += 4) for (let k = 0; k < 3; k++) s[k] += Math.pow(d[i + k] / 255, 2.2) / 256; return s; })();
  const tinted = t => t.map((v, k) => v * mean[k] * mix(1, mean[1] * 2.6, 0.5)), G0 = tinted(lin('#74906a')), LAWN = tinted(lin('#7a966c')), WOOD = tinted(lin('#586a50')), VERGE = REAL ? tinted(lin(THEME.mountain ? '#7a8c68' : '#74906a')) : lin('#6f9a50').map(v => v * 0.86);
  const LU = { 1: '#8a9a6a', 2: '#80b85a', 3: '#41702f', 5: '#6f9757', 6: '#5daf45', 9: '#6f7d4a' };   // (Cape Town's lawns, as in index.html)
  const lum = c => c[0] * 0.2126 + c[1] * 0.7152 + c[2] * 0.0722;
  function field(x, z) {   // the open ground
    const c = H.terrainCol(x, z), v = [c.r, c.g, c.b]; if (!REAL) return v.map(q => q * 0.86);
    const k = 0.72 + 0.75 * v[1], b = G0.map(q => q * k), l = lum(b) * 1.5;
    if (THEME.mountain) { const o = l / Math.max(lum(v), 0.03); return b.map((q, i) => mix(q, v[i] * o, 0.8)); }
    const t = clamp((v[0] / Math.max(v[1], 0.01) - 0.95) / 0.25, 0, 1), s = t * t * (3 - 2 * t) * 0.75; return b.map((q, i) => mix(q, v[i] * l / Math.max(v[1], 0.05), s));
  }
  // how well grass grows at a point (below 0: not at all), how long it is, and its colour
  // (near: what a whole square knows already, so its points needn't ask: { open: no road for a good way, houses, paved })
  const spot = { k: 0, h: 0, c: null }, ALL = { open: false, houses: buildings, paved: H.paved };
  const inside = (b, x, z) => { const dx = x - b.x, dz = z - b.y, ca = Math.cos(b.a), sa = Math.sin(b.a); return Math.abs(dx * ca + dz * sa) < b.w / 2 + 3 && Math.abs(dz * ca - dx * sa) < b.h / 2 + 3; };
  function survey(x, z) { const houses = buildings.filter(b => Math.hypot(b.x - x, b.y - z) < CH * 0.71 + (b.w + b.h) * 0.5 + 170); return { open: roadEdge(x, z) > CH * 0.71 + 55, houses, paved: houses.length ? H.paved : [] }; }
  function look(x, z, near = ALL) {
    const e = near.open ? 100 : roadEdge(x, z), g = groundH(x, z); spot.k = -1; spot.h = 5; spot.c = VERGE;
    if (H.bare && H.bare(x, z)) return spot;
    if (e < -6 || g < 5) return spot;
    let k = Math.min(9, e - 3.5, sideClear(x, z) - 3), kind = 0;
    if (k > -9 && e < 50) { const r = roadNear(x, z); if (r && T[r.i].vil >= 0) k = Math.min(k, e - 41); }   // (footpaths)
    if (k <= -9) { spot.k = k; return spot; }
    if (g < 42 && inRiver(x, z, 33)) k = -9; else if (near.houses.some(b => inside(b, x, z))) k = -9; else if (near.paved.some(f => f({ x, y: z }))) k = -9;
    else { kind = landAt(x, z); if (kind === 4 || kind === 7 || kind === 8) k = -9; }
    spot.k = k; if (k < -8) return spot;
    const vg = e < 13 + 16 * hash(Math.floor(x / 14), Math.floor(z / 14) + 5);   // (the mown strip's edge, not a ruled line)
    if (vg) spot.c = VERGE; else if (kind) { spot.c = REAL ? kind === 3 ? WOOD : LAWN : lin(LU[kind] || '#8a9a6a').map(v => v * 0.86); } else spot.c = field(x, z);
    // cut short on lawns and pitches, a bit longer on the verge, long in the odd meadow and up the mountain
    const n = hash(Math.floor(x / 640), Math.floor(z / 640) + 3);
    spot.h = kind === 6 || kind === 1 || kind === 2 || kind === 5 ? 2.6 : kind === 3 ? 6.5 : vg ? 5 : THEME.urban ? 3 : THEME.mountain ? 6.2 : !kind && spot.c[0] > spot.c[1] * 0.9 ? 9 : 4 + n * 2.6;
    return spot;
  }

  // ---- the clump: five blades of three triangles each. position = (side, up, blade's own random), aB = (its foot x, z, facing, lean)
  const pos = [], ab = [], idx = [];
  for (let b = 0; b < 5; b++) {
    const r = k => hash(b * 7 + k, 811), a = r(1) * 6.283, d = Math.sqrt(r(2)) * 2.6, base = pos.length / 3, B = [Math.cos(a) * d, Math.sin(a) * d, r(3) * 6.283, 0.25 + r(4) * 0.75];
    for (const [s, u] of [[-1, 0], [1, 0], [-0.72, 0.52], [0.72, 0.52], [0, 1]]) { pos.push(s, u, 0.55 + 0.45 * r(5)); ab.push(...B); }
    idx.push(base, base + 1, base + 2, base + 2, base + 1, base + 3, base + 2, base + 3, base + 4);
  }
  for (let b = 0; b < 5; b++) idx.push(b * 5, b * 5 + 1, b * 5 + 4);   // (and one triangle a blade, for further off)
  const P = new THREE.Float32BufferAttribute(pos, 3), B = new THREE.Float32BufferAttribute(ab, 4);

  const mat = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide });
  const cars = Array.from({ length: 5 }, () => new THREE.Vector4(0, 0, 0, 0)), L = { gTime: { value: 0 }, gReach: { value: REACH }, gCars: { value: cars }, gPx: { value: 0.0006 }, gPhoto: { value: photo.grass }, gGust: { value: 1 } };
  patch(mat, 'grass', sh => {
    Object.assign(sh.uniforms, L);
    sh.vertexShader = `attribute vec4 aB, iA, iC, iN; uniform float gTime, gReach, gPx, gGust; uniform vec4 gCars[5]; uniform sampler2D gPhoto; varying vec3 vG; varying vec4 vF; varying float vT;\n` + sh.vertexShader
      .replace('#include <beginnormal_vertex>', 'vec3 objectNormal = normalize(vec3(iN.x, 1.0, iN.y) + vec3(cos(aB.z), 0.0, sin(aB.z)) * 0.12);')
      .replace('#include <begin_vertex>', `
        float t = position.y, dC = distance(cameraPosition.xz, iA.xz), keep = 1.0 - smoothstep(0.22, 1.0, dC / gReach), rn = iN.z;
        float grow = smoothstep(rn - 0.12, rn + 0.02, keep * 1.12 - 0.02);   // (clumps go one by one with distance, each shrinking into the ground)
        float hh = iA.w * position.z * grow, a = aB.z + rn * 40.0, rot = rn * 251.0; vec2 f = vec2(cos(a), sin(a)), o = mat2(cos(rot), sin(rot), -sin(rot), cos(rot)) * aB.xy;
        float rs = fract(dot(iA.xz, vec2(0.1273, 0.3119))), flower = step(0.5, iN.w) * step(0.7, aB.w), w = max(0.2 + 0.035 * iA.w, dC * gPx);
        if (flower > 0.5) { hh *= 1.1; if (t > 0.9) t = 0.98; else if (t > 0.3) { t = 0.86; w *= 1.7; } else w *= 0.4; }   // (a flower: a thin stem with a wide head)
        vec3 transformed = vec3(iA.x + o.x, iA.y - 0.3, iA.z + o.y);
        // wind: slow gusts rolling across the field and a quick shiver
        float gust = sin(dot(iA.xz, vec2(0.011, 0.007)) - gTime * 1.7) * 0.5 + sin(dot(iA.xz, vec2(-0.021, 0.027)) - gTime * 2.3) * 0.3 + 0.35; vec2 wd = vec2(0.86, 0.5) * gust * gGust * 0.55 + vec2(sin(gTime * 6.0 + rn * 90.0 + iA.x), cos(gTime * 5.1 + rn * 70.0 + iA.z)) * 0.06 * gGust;
        vec2 bend = f * aB.w * 0.55 + wd;
        for (int i = 0; i < 5; i++) { vec2 d = iA.xz + o - gCars[i].xy; float l = length(d), k = 1.0 - smoothstep(gCars[i].z * 0.55, gCars[i].z, l); bend += d / max(l, 1.0) * k * 2.4; hh *= 1.0 - 0.55 * k; }
        float bl = length(bend); hh /= sqrt(1.0 + bl * bl * 0.7);
        transformed.xz += vec2(-f.y, f.x) * position.x * w + bend * hh * t * t; transformed.y += hh * t;
        vT = t; vec3 ph = textureLod(gPhoto, iA.xz / 58.0, 3.0).rgb; float pm = dot(ph, vec3(0.333)) / ${((mean[0] + mean[1] + mean[2]) / 3).toFixed(4)};
        vG = iC.rgb * iC.rgb * mix(1.0, clamp(pm, 0.55, 1.6), 0.7) * (0.86 + 0.28 * fract(rs * 57.0 + aB.x)) * vec3(1.0 + 0.18 * fract(rs * 91.0 + aB.y), 1.0, 0.92);
        vF = vec4(iN.w > 0.75 ? vec3(0.85, 0.62, 0.05) : vec3(0.85, 0.85, 0.8), flower);`);
    sh.fragmentShader = 'varying vec3 vG; varying vec4 vF; varying float vT; uniform vec3 zSunDir;\n#define DZ_FEW\n' + sh.fragmentShader
      .replace('#include <color_fragment>', 'diffuseColor.rgb = mix(vG * mix(0.58, 1.56, vT), vF.rgb, vF.a * step(0.72, vT));')
      .replace('#include <normal_fragment_begin>', 'vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal; float faceDirection = 1.0;')
      .replace('#include <opaque_fragment>', `{ vec3 vD = normalize(vViewPosition), sV = (viewMatrix * vec4(zSunDir, 0.0)).xyz; outgoingLight += vG * vec3(1.15, 1.1, 0.55) * directLight.color * pow(max(dot(-vD, sV), 0.0), 3.0) * vT * 0.22; }   // (light through the blades when you look towards the sun)
        #include <opaque_fragment>`);
  });

  // ---- squares: a pool of them, refilled as the camera moves
  const group = new THREE.Group(); group.name = 'ultra-grass'; group.matrixAutoUpdate = false;
  const pool = [], live = new Map(); let stats = { clumps: 0, fillMs: 0, fills: 0 };
  function slot() {
    const g = new THREE.InstancedBufferGeometry(); g.setIndex(idx); g.setAttribute('position', P); g.setAttribute('aB', B);
    const mk = (n, s, A, norm) => { const at = new THREE.InstancedBufferAttribute(new A(MAX * s), s, norm); at.setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, at); return at; };
    mk('iA', 4, Float32Array); mk('iC', 4, Uint8Array, true); mk('iN', 4, Int8Array, true); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), CH);
    const m = new THREE.Mesh(g, mat); m.matrixAutoUpdate = false; m.receiveShadow = true; m.renderOrder = 1; group.add(m); return { m, n: 0, cx: 0, cz: 0 };
  }
  const K = new Float32Array(NS * NS), HT = new Float32Array(NS * NS), CO = new Float32Array(NS * NS * 3);
  function fill(s, gx, gz) {
    const t0 = performance.now(), X = gx * CH, Z = gz * CH; let any = false, far = roadEdge(X + CH / 2, Z + CH / 2) > 560, near = survey(X + CH / 2, Z + CH / 2);   // (well away from the road: thinner)
    for (let j = 0; j < NS; j++) for (let i = 0; i < NS; i++) { const q = look(X + i * STEP, Z + j * STEP, near), k = j * NS + i; K[k] = q.k; HT[k] = q.h; CO[k * 3] = q.c[0]; CO[k * 3 + 1] = q.c[1]; CO[k * 3 + 2] = q.c[2]; if (q.k > 0) any = true; }
    let n = 0; const A = s.m.geometry.attributes, a = A.iA.array, c = A.iC.array, nn = A.iN.array, side = Math.ceil(Math.sqrt(MAX)), sg = CH / side; let y0 = 1e9, y1 = -1e9;
    if (any) for (let q = 0, tot = side * side; q < tot && n < MAX; q++) {
      const p = (q * 1597) % tot, h1 = hash(p + gx * 131, gz * 977 + 5), h2 = hash(p * 3 + gz * 57, gx * 611 + 9), x = (p % side + h1) * sg, z = (Math.floor(p / side) + h2) * sg;   // (in a scattered order: the first so many are spread all over)
      const u = x / STEP, v = z / STEP, i = Math.min(NS - 2, u | 0), j = Math.min(NS - 2, v | 0), fu = u - i, fv = v - j, k = j * NS + i, bl = (F, m = 1, o = 0) => mix(mix(F[k * m + o], F[(k + 1) * m + o], fu), mix(F[(k + NS) * m + o], F[(k + NS + 1) * m + o], fu), fv);
      const kk = bl(K); if (kk < 0.2 || (far && (q & 1))) continue;
      const wx = X + x, wz = Z + z, y = groundH(wx, wz), N = groundN(wx, wz), nk = h1 < 0.5 ? k : k + (fu > 0.5 ? 1 : 0) + (fv > 0.5 ? NS : 0), clump = hash(Math.floor(wx / 13), Math.floor(wz / 13) + 71);
      a[n * 4] = wx; a[n * 4 + 1] = y; a[n * 4 + 2] = wz; a[n * 4 + 3] = bl(HT) * (0.62 + 0.5 * h2 + 0.45 * clump * clump) * clamp(0.4 + kk * 0.13, 0, 1);
      for (let e = 0; e < 3; e++) c[n * 4 + e] = Math.min(255, Math.sqrt(Math.max(0, CO[nk * 3 + e])) * 255);
      const fl = hash(Math.floor(wx / 90), Math.floor(wz / 90) + 19) > 0.66 && h1 * 7919 % 1 < 0.04;   // wild flowers, in patches
      nn[n * 4] = N[0] / Math.max(N[1], 0.2) * 127; nn[n * 4 + 1] = N[2] / Math.max(N[1], 0.2) * 127; nn[n * 4 + 2] = q / tot * 127; nn[n * 4 + 3] = fl ? h2 < 0.5 ? 127 : 80 : 0; y0 = Math.min(y0, y); y1 = Math.max(y1, y); n++;
    }
    for (const k of ['iA', 'iC', 'iN']) { A[k].clearUpdateRanges(); if (n) A[k].addUpdateRange(0, n * 4); A[k].needsUpdate = n > 0; }
    s.n = n; s.gx = gx; s.gz = gz; s.cx = X + CH / 2; s.cz = Z + CH / 2; const bs = s.m.geometry.boundingSphere; bs.center.set(s.cx, n ? (y0 + y1) / 2 : 0, s.cz); bs.radius = n ? Math.hypot(CH * 0.75, (y1 - y0) / 2) + 14 : 1;
    stats.fills++; stats.fillMs += performance.now() - t0;
  }
  const RC = Math.ceil(REACH / CH) + 1;
  function update(cam, time, carList, budget = 1.6) {
    const cx = cam.position.x, cz = cam.position.z, t0 = performance.now(), want = [];
    L.gTime.value = time; L.gPx.value = Math.tan(cam.fov * Math.PI / 360) / U.zRes.value.y * 1.1;
    for (const [k, s] of live) { const d = Math.hypot(s.cx - cx, s.cz - cz) - CH * 0.71; if (d > REACH + CH) { live.delete(k); s.m.visible = false; pool.push(s); } }
    const ix = Math.floor(cx / CH), iz = Math.floor(cz / CH), e = cam.matrixWorld.elements, fx = -e[8], fz = -e[10];
    for (let j = -RC; j <= RC; j++) for (let i = -RC; i <= RC; i++) { const x = (ix + i + 0.5) * CH - cx, z = (iz + j + 0.5) * CH - cz, d = Math.hypot(x, z) - CH * 0.71; if (d > REACH || live.has((ix + i) + ',' + (iz + j))) continue; want.push([d - (x * fx + z * fz) * 0.4, ix + i, iz + j]); }
    want.sort((a, b) => a[0] - b[0]);   // nearest, and ahead, first
    for (const [, gx, gz] of want) { if (performance.now() - t0 > budget) break; const s = pool.pop() || slot(); fill(s, gx, gz); live.set(gx + ',' + gz, s); }
    let c = 0; for (const s of live.values()) { const d = Math.max(0, Math.hypot(s.cx - cx, s.cz - cz) - CH * 0.71), q = clamp((d / REACH - 0.22) / 0.78, 0, 1), keep = clamp((1 - q * q * (3 - 2 * q)) * 1.12 + 0.1, 0, 1); s.m.geometry.instanceCount = Math.floor(s.n * keep); s.m.visible = s.n > 0 && d < REACH; s.m.geometry.setDrawRange(d > 330 ? 45 : 0, d > 330 ? 15 : 45); c += s.m.geometry.instanceCount; }
    stats.clumps = c;
    for (let i = 0; i < 5; i++) { const q = carList[i]; if (q) cars[i].set(q.x, q.y, (q.len || 68) * 0.62, 0); else cars[i].set(1e6, 1e6, 1, 0); }
  }
  function free() { for (const s of [...live.values(), ...pool]) { s.m.geometry.dispose(); group.remove(s.m); } live.clear(); pool.length = 0; }
  return { group, update, free, stats, look, gust: v => { L.gGust.value = v; }, get squares() { return live.size; } };
}
