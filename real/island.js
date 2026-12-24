// Inishyock's own things (maps/inishyock.js), all modelled here in code: the sea and its tide, the strand, cliffs and sea stacks,
// the harbour (pier, quays, boats, pots), lighthouse, round tower and ruined church, thatched cottages, and the gulls.
// Sizes: things people use are at the houses' scale, about 16 units a metre (the cars are drawn at 17); the land is at 7.5.
// Everything still is merged into a few meshes per material; only the boats, the lamp, the gulls and the water move.

const lerp = (a, b, t) => a + (b - a) * t, clamp = (v, a, b) => v < a ? a : v > b ? b : v, TAU = Math.PI * 2;
const THATCH = { L: 132, D: 60 };

// what the cars can hit: rotated boxes like the houses' (index.html pushes them on its list of buildings)
export function solids(ISL, S) {
  const o = (x, y, w, h, a, label) => ({ x: x * S, y: y * S, w, h, a, label, own: true });
  const [lx, ly] = ISL.LIGHT, [cx, cy] = ISL.CHURCH;
  return ISL.THATCH.map(([x, y, a]) => o(x, y, THATCH.L, THATCH.D, a, 'thatch')).concat([o(lx, ly, 62, 62, 0, 'lighthouse'), o(cx - 14, cy - 6, 40, 40, 0.3, 'round tower'), o(cx + 4, cy + 2, 118, 62, 0.15, 'church')]);
}

// the land's colours: green-gold machair behind the strand, small bright fields, moor grass and heather above, black bog by the bog road, grey where it's steep
export function groundColour({ THREE, ISLAND, S, groundH, roadEdge }) {
  const { noise, ss, sd, strandAt, harbourAt } = ISLAND, C = ['#86ad45', '#a9ad48', '#6f9a44', '#93a04a', '#8a8547', '#74594f', '#4d4433', '#87867f', '#77735f', '#c9bd8a'].map(h => new THREE.Color(h)), o = new THREE.Color();
  return (X, Y) => {
    const x = X / S, y = Y / S, h = groundH(X, Y) / S, d = sd(x, y), a = noise(x / 78, y / 78, 11) * 0.6 + noise(x / 24, y / 24, 12) * 0.4, b = noise(x / 55, y / 55, 13) * 0.6 + noise(x / 20, y / 20, 14) * 0.4;
    const st = Math.hypot(groundH(X + 60, Y) - groundH(X - 60, Y), groundH(X, Y + 60) - groundH(X, Y - 60)) / 120, near = clamp(1 - (roadEdge(X, Y) - 30) / 240, 0, 1);
    const f = noise(Math.floor(x / 52 + 0.5) * 3.7, Math.floor(y / 52 + 0.5) * 5.3, 17);   // (each little field its own green)
    o.copy(C[2]).lerp(C[f > 0.5 ? 0 : 3], Math.abs(f - 0.5) * 1.8);
    o.lerp(C[4], ss(24, 34, h + (a - 0.5) * 16) * 0.85); o.lerp(C[5], ss(0.52, 0.66, b + ss(30, 80, h) * 0.2 - near * 0.12) * ss(24, 34, h) * 0.9);
    const bog = ss(330, 210, Math.hypot(x - 200, (y + 175) * 1.7)); o.lerp(C[6], bog * ss(0.42, 0.62, 1 - a + bog * 0.12) * 0.85); o.lerp(C[4], bog * 0.35);
    o.lerp(C[1], strandAt(x, y) * ss(130, 80, d) * 0.85); o.lerp(C[0], ss(0.6, 0.75, b) * strandAt(x, y) * 0.4);
    o.lerp(C[7], ss(0.62, 1.0, st) * 0.75); o.lerp(C[8], (1 - harbourAt(x, y)) * ss(12, 3, d) * ss(14, 6, h) * 0.9); return o.lerp(C[9], strandAt(x, y) * ss(66, 48, d) * 0.7);
  };
}

export function buildIsland(H) {
  const { THREE, scene, ISLAND, DECKS, ISLE, S, T, N, TH, TNX, TNY, TX0, TY0, TG, groundH, roadEdge, sideClear, inBuilding, hash, Mesher, tube, photo, EVE, SUN_DIR, FAR_CULL, PROPS, groundMat, addGround, vcMat, tiledMeshes, col, FOG_END, ANISO } = H;
  const { sd, strandAt, noise, ss } = ISLAND, meshH = H.meshH;
  const canvas = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); return c; };
  const tex = (c, rep = true) => { const t = new THREE.CanvasTexture(c); if (rep) t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = Math.min(4, ANISO); return t; };
  const add = (m, shadow = true, cull = true) => { m.castShadow = shadow; m.receiveShadow = true; if (!m.geometry.boundingSphere) m.geometry.computeBoundingSphere(); scene.add(m); if (cull) FAR_CULL.push(m); return m; };
  const mul = (c, k) => [c.r * k, c.g * k, c.b * k];
  // triangles with a texture and vertex colours; xf places them (from a model's own frame into the world)
  class Tx {
    constructor(xf = null) { this.p = []; this.t = []; this.c = []; this.xf = xf; }
    tri(a, b, c, ua, ub, uc, k) { for (const [q, u] of [[a, ua], [b, ub], [c, uc]]) { this.p.push(...(this.xf ? this.xf(q) : q)); this.t.push(...u); this.c.push(...(Array.isArray(k) ? k : [k, k, k])); } }
    quad(a, b, c, d, uv, k) { this.tri(a, b, c, uv[0], uv[1], uv[2], k); this.tri(a, c, d, uv[0], uv[2], uv[3], k); }
    wall(a, b, y0, y1, s, k, u0 = 0) { const L = Math.hypot(b[0] - a[0], b[1] - a[1]) / s; this.quad([a[0], y0, a[1]], [b[0], y0, b[1]], [b[0], y1, b[1]], [a[0], y1, a[1]], [[u0, y0 / s], [u0 + L, y0 / s], [u0 + L, y1 / s], [u0, y1 / s]], k); }
    geo() { const g = new THREE.BufferGeometry(), f = (a, n) => new THREE.Float32BufferAttribute(a, n); g.setAttribute('position', f(this.p, 3)); g.setAttribute('uv', f(this.t, 2)); g.setAttribute('color', f(this.c, 3)); g.computeVertexNormals(); return g; }
    mesh(mat) { return new THREE.Mesh(this.geo(), mat); }
  }
  const place = (x, y, a, base) => { const ca = Math.cos(a), sa = Math.sin(a); return p => [x + p[0] * ca - p[2] * sa, p[1] + base, y + p[0] * sa + p[2] * ca]; };
  const lam = o => new THREE.MeshLambertMaterial(Object.assign({ vertexColors: true, side: THREE.DoubleSide }, o));
  const stoneM = lam({ map: photo.stone || null }), ticks = [];

  // ---------------------------------------------------------------- textures drawn here
  const vn = (x, y, s, per) => { const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, a = f * f * (3 - 2 * f), b = g * g * (3 - 2 * g), w = v => ((v % per) + per) % per, h = (p, q) => hash(w(p) + s * 97, w(q) + s * 31); return lerp(lerp(h(i, j), h(i + 1, j), a), lerp(h(i, j + 1), h(i + 1, j + 1), a), b); };   // (value noise that repeats every per cells)
  const paint = (n, fn) => canvas(n, n, x => { const im = x.createImageData(n, n), d = im.data; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const c = fn(i / n, j / n, i, j), o = (j * n + i) * 4; d[o] = c[0]; d[o + 1] = c[1]; d[o + 2] = c[2]; d[o + 3] = 255; } x.putImageData(im, 0, 0); });
  // sand: grain, and ripples left by the last tide (grey, coloured by the shader)
  const sandT = tex(paint(256, (u, v, i, j) => { const w = vn(u * 6, v * 6, 1, 6) * 2.4 + vn(u * 14, v * 14, 2, 14) * 0.8, r = Math.sin((v * 13 + w) * TAU) * 0.5 + 0.5, g = hash(i, j), k = 150 + r ** 1.6 * 62 + (g - 0.5) * 38 + (g > 0.985 ? 30 : 0); return [k, k, k]; }));
  // rock: layered quartzite, cracked across the layers
  const rockT = tex(paint(384, (u, v, i, j) => {
    const w = vn(u * 5, v * 5, 3, 5) * 0.09 + vn(u * 16, v * 16, 4, 16) * 0.025, L = (v + w) * 22, k = Math.floor(L) % 22, f = L - Math.floor(L), ed = Math.min(f, 1 - f) * 2;
    const bl = Math.floor(u * 9 + hash(k, 5) * 9 + vn(u * 12, v * 12, 6, 12) * 0.7), fu = (u * 9 + hash(k, 5) * 9 + vn(u * 12, v * 12, 6, 12) * 0.7) % 1, crack = Math.min(fu, 1 - fu) < 0.022 && hash(k, 7) < 0.6 ? 0.74 : 1;
    const t = 128 + hash(k, bl % 9) * 62 + (vn(u * 60, v * 60, 8, 60) - 0.5) * 60 + (hash(i, j) - 0.5) * 22, q = t * (0.55 + 0.45 * Math.min(1, ed * 5)) * crack; return [q, q * 0.985, q * 0.95];
  }));
  const thatchT = tex(canvas(256, 256, (x, n) => { x.fillStyle = '#a58d54'; x.fillRect(0, 0, n, n); for (let k = 0; k < 5200; k++) { const r = q => hash(k, q + 60), X = r(1) * n, Y = r(2) * n, l = 12 + r(3) * 34; x.strokeStyle = `hsla(${36 + r(4) * 12},${28 + r(5) * 26}%,${26 + r(6) * 44}%,.6)`; x.lineWidth = 0.8 + r(7) * 1.2; for (const o of [0, -n]) { x.beginPath(); x.moveTo(X, Y + o); x.lineTo(X + (r(8) - 0.5) * 6, Y + o + l); x.stroke(); } } }));
  const plankT = tex(canvas(256, 256, (x, n) => { for (let k = 0; k < 16; k++) { const v = 96 + hash(k, 71) * 60; x.fillStyle = `rgb(${v * 1.06},${v},${v * 0.88})`; x.fillRect(0, k * 16, n, 16); for (let j = 0; j < 26; j++) { x.fillStyle = `rgba(40,34,26,${hash(k * 40 + j, 72) * 0.25})`; x.fillRect(hash(k, j) * n, k * 16 + hash(j, k + 73) * 15, 20 + hash(j, k) * 90, 1); } x.fillStyle = 'rgba(15,12,8,.85)'; x.fillRect(0, k * 16, n, 2); } }));
  const rockM = lam({ map: rockT }), rockN = 210;   // (units a repeat)

  // ---------------------------------------------------------------- the strand: sand over the beach and out under the shallows, wet where the sea has just been
  const uTide = { value: 0 }, uTime = { value: 0 }, wetU = { value: 0 };
  {
    const P = [], Nn = [], UV = [], Mk = [], at = (i, j) => { const k = j * TNX + i; return [TX0 + i * TG, TH[k], TY0 + j * TG]; }, st = (i, j) => strandAt((TX0 + i * TG) / S, (TY0 + j * TG) / S);
    for (let j = 1; j < TNY - 2; j++) for (let i = 1; i < TNX - 2; i++) {
      const c = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]], m = c.map(q => st(...q)), h = c.map(q => at(...q)[1]); if (Math.max(...m) < 0.02 || Math.min(...h) > 66 || Math.max(...h) < -50) continue;
      if (sd((TX0 + i * TG) / S, (TY0 + j * TG) / S) > 96) continue;
      for (const k of [0, 2, 1, 0, 3, 2]) { const [a, b] = c[k], p = at(a, b), hx = (at(a + 1, b)[1] - at(a - 1, b)[1]) / (2 * TG), hz = (at(a, b + 1)[1] - at(a, b - 1)[1]) / (2 * TG), l = Math.hypot(hx, 1, hz); P.push(p[0], p[1] + 0.25, p[2]); Nn.push(-hx / l, 1 / l, -hz / l); UV.push(p[0] / 320, p[2] / 320); Mk.push(m[k]); }
    }
    const g = new THREE.BufferGeometry(), f = (a, n) => new THREE.Float32BufferAttribute(a, n); g.setAttribute('position', f(P, 3)); g.setAttribute('normal', f(Nn, 3)); g.setAttribute('uv', f(UV, 2)); g.setAttribute('mk', f(Mk, 1));
    const m = groundMat('#ffffff', -21, { map: sandT });
    m.onBeforeCompile = sh => {
      Object.assign(sh.uniforms, { uTide, wetU, uTime });
      sh.vertexShader = 'attribute float mk; varying float vMk; varying vec3 vP;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vMk = mk; vP = position;');
      sh.fragmentShader = 'uniform float uTide, wetU, uTime; varying float vMk; varying vec3 vP;\n' + sh.fragmentShader.replace('#include <map_fragment>', `
        float r1 = sqrt(texture2D(map, vP.xz / 173.0).g), r2 = sqrt(texture2D(map, vP.zx / 611.0 + 0.37).g), r3 = sqrt(texture2D(map, vP.xz / 1900.0).g), n = r2 * 0.6 + r3 * 0.85;   // (n: about 1, blotchy)
        if (vP.y > 21.0 + (n - 1.0) * 46.0 + (r1 - 0.72) * 16.0 || vMk < 0.42 + (n - 1.0) * 0.9 + (r1 - 0.72) * 0.3) discard;   // (it ends raggedly in the dune grass)
        float top = max(uTide, wetU), wet = smoothstep(9.0 + (n - 1.0) * 14.0, 0.5, vP.y - top), film = smoothstep(4.5 + (n - 1.0) * 9.0, 0.0, vP.y - uTide);
        vec3 dry = vec3(0.80, 0.665, 0.43) * (0.80 + 0.28 * n), damp = vec3(0.42, 0.325, 0.205) * (0.82 + 0.25 * n);
        diffuseColor.rgb = mix(dry, damp, wet) * mix(mix(0.86, r1 * 1.32, 0.75), 0.75 + r1 * 0.35, film);
        float weed = smoothstep(1.13, 1.2, r2 * 0.75 + r1 * 0.55) * smoothstep(3.0, 0.6, abs(vP.y - ${(ISLAND.TIDE + 5).toFixed(1)} - (r3 - 0.7) * 9.0)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.055, 0.045, 0.025), weed * 0.85);   // the line of wrack at the last high tide
        #define SAND_FILM`).replace('#include <opaque_fragment>', `
        #ifdef SAND_FILM   // a skin of water left on the sand by the waves: it shows the sky
          vec3 sv = normalize(cameraPosition - vP); float sf = film * (0.06 + 0.9 * pow(1.0 - max(sv.y, 0.0), 4.0)); outgoingLight = mix(outgoingLight, ${glsl(EVE.mid, 0.95)}, clamp(sf, 0.0, 0.62));
        #endif
        #include <opaque_fragment>`);
    };
    m.customProgramCacheKey = () => 'sand'; addGround(g, m, -21);
  }
  function glsl(h, k = 1) { const c = new THREE.Color(h).multiplyScalar(k); return `vec3(${c.r.toFixed(4)}, ${c.g.toFixed(4)}, ${c.b.toFixed(4)})`; }

  // ---------------------------------------------------------------- cliffs: sheets of rock hung on the outside of the terrain's steep edge
  // Up the shore a couple of metres at a time: for every height, how far out the ground still reaches (so the rock is always in
  // front of it), then buttresses, ledges and gullies on top of that. The lip is tucked back under the grass.
  const CO = []; { const C = ISLAND.COAST; for (let k = 0; k < C.length; k++) { const a = C[k], b = C[(k + 1) % C.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(L / 3)); for (let i = 0; i < n; i++) CO.push([lerp(a[0], b[0], i / n) * S, lerp(a[1], b[1], i / n) * S]); } }
  const ROWS = 16, faces = new Tx(), turf = new Tx(), gcol = groundColour(H), turfQ = (ca, cb, ...q) => { const c = [ca, cb, cb, ca], z = q.map(p => [p[0] / 320, p[2] / 320]); for (const t of [[0, 1, 2], [0, 2, 3]]) for (const e of (q[t[1]][2] - q[t[0]][2]) * (q[t[2]][0] - q[t[0]][0]) - (q[t[1]][0] - q[t[0]][0]) * (q[t[2]][2] - q[t[0]][2]) < 0 ? [t[0], t[2], t[1]] : t) { turf.p.push(...q[e]); turf.t.push(...z[e]); turf.c.push(...c[e]); } }, rc = ['#a59c8b', '#8b867c', '#b3a790', '#79756e', '#988f80', '#a89a84'].map(col), black = col('#2f2f2c'), grass = col('#8a9a4c'), lichen = col('#b39a4e'), guano = col('#d9d8cc');   // (wound to face up)
  const rockCol = (s, y, top, v) => { const c = rc[Math.floor(hash(Math.floor(y / 21 + noise(s / 200, y / 200, 41) * 3), 43) * 6)].clone().multiplyScalar(0.72 + noise(s / 42, y / 30, 44) * 0.5); if (noise(s / 30, y / 90, 45) > 0.72 && y > 40) c.lerp(guano, 0.45); if (v > 0.8) c.lerp(lichen, (v - 0.8) * 1.6 * noise(s / 50, y / 20, 46)); return c.lerp(black, ss(34, 4, y - 6 + noise(s / 40, 0, 47) * 16) * 0.85); };
  {
    const n = CO.length, G = CO.map(([x, y]) => { const e = 12, a = x / S, b = y / S; let gx = sd(a + e, b) - sd(a - e, b), gy = sd(a, b + e) - sd(a, b - e); const l = Math.hypot(gx, gy) || 1; return [gx / l, gy / l]; });
    const Gs = G.map((_, i) => { let a = 0, b = 0; for (let k = -6; k <= 6; k++) { const q = G[(i + k + n) % n]; a += q[0]; b += q[1]; } const l = Math.hypot(a, b) || 1; return [a / l, b / l]; });
    const top = CO.map(([x, y], i) => Math.max(0, Math.min(meshH(x + Gs[i][0] * 75, y + Gs[i][1] * 75), meshH(x + Gs[i][0] * 130, y + Gs[i][1] * 130) + 40)));
    const topS = top.map((_, i) => { let s = 0; for (let k = -2; k <= 2; k++) s += top[(i + k + n) % n]; return s / 5; });
    const reach = CO.map(([x, y], i) => { const R = new Float32Array(ROWS + 1).fill(-90); for (let o = -90; o <= 330; o += 6) { const h = meshH(x - Gs[i][0] * o, y - Gs[i][1] * o); for (let r = 0; r <= ROWS; r++) if (h >= lerp(-34, topS[i] - 5, r / ROWS)) R[r] = o; } return R; });
    const out = reach.map((_, i) => { const R = new Float32Array(ROWS + 1); for (let r = 0; r <= ROWS; r++) { let s = 0, w = 0; for (let k = -3; k <= 3; k++) { let m = -90; for (let q = -2; q <= 2; q++) m = Math.max(m, reach[(i + k + q + n) % n][r]); const e = 4 - Math.abs(k); s += m * e; w += e; } R[r] = s / w; } return R; });
    const memo = new Array(n * (ROWS + 1)), pt = (i, r) => memo[((i + n) % n) * (ROWS + 1) + r] ??= rock((i + n) % n, r), lipC = new Array(n), rock = (i, r) => { const [x, y] = CO[i], v = r / ROWS, t = topS[i], h = lerp(-34, t - 4, v), s = i * 22.5, big = (noise(s / 150, v * 1.5, 51) - 0.25) * 52 * (1 - v * 0.75), ledge = (hash(Math.floor(h / 19 + noise(s / 160, 0, 52) * 2), 53) - 0.4) * 20 * (1 - v ** 4), fine = (noise(s / 34, h / 26, 54) - 0.4) * 17;
      const o = out[i][r] + 5 + Math.max(-3, big + ledge + fine) * (r === ROWS ? 0.25 : 1); return [x - Gs[i][0] * o, h + (r && r < ROWS ? (noise(s / 45, r * 7, 55) - 0.5) * 12 : 0), y - Gs[i][1] * o, s, o];
    };
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n; if (Math.min(topS[i], topS[j]) < 62) continue; if (Math.hypot(CO[i][0] - CO[j][0], CO[i][1] - CO[j][1]) > 60) continue;
      for (let r = 0; r < ROWS; r++) {
        const a = pt(i, r), b = pt(j, r), c = pt(j, r + 1), d = pt(i, r + 1), s1 = j ? b[3] : a[3] + 22.5, U = [[a[3] / rockN, a[1] / rockN], [s1 / rockN, b[1] / rockN], [s1 / rockN, c[1] / rockN], [d[3] / rockN, d[1] / rockN]], k = rockCol(a[3], (a[1] + d[1]) / 2, topS[i], (r + 0.5) / ROWS);
        faces.quad(a.slice(0, 3), b.slice(0, 3), c.slice(0, 3), d.slice(0, 3), U, mul(k, 1));
      }
      // the lip: turf hanging over the edge, back to where the ground is whole again
      const a = pt(i, ROWS), b = pt(j, ROWS), back = (q, i, m) => { const far = m > 60; while (m > 0 && roadEdge(CO[i][0] - Gs[i][0] * (q[4] - m), CO[i][1] - Gs[i][1] * (q[4] - m)) < 27) m -= 8; const x = CO[i][0] - Gs[i][0] * (q[4] - m), y = CO[i][1] - Gs[i][1] * (q[4] - m); return [x, Math.max(meshH(x, y) + 1, q[1] + (far ? -30 : 1)), y]; };
      const a1 = back(a, i, 34), b1 = back(b, j, 34), a2 = back(a, i, 95), b2 = back(b, j, 95);
      a2[1] = meshH(a2[0], a2[2]) - 3; b2[1] = meshH(b2[0], b2[2]) - 3; const cc = [[i, a], [j, b]].map(([m, q]) => lipC[m] ??= (() => { const c = gcol(CO[m][0] - Gs[m][0] * (q[4] - 150), CO[m][1] - Gs[m][1] * (q[4] - 150)); return mul(c, 0.96); })()); turfQ(...cc, a.slice(0, 3), b.slice(0, 3), b1, a1); turfQ(...cc, a1, b1, b2, a2);
    }
    // sea stacks: the same rock, left behind by the sea, with a tuft of grass on top
    for (const [mx, my, mh, mr] of ISLAND.STACKS) {
      const x = mx * S, y = my * S, h = mh * S, R = mr * S, K = 26, RR = 18, seed = mx * 3.1, p = (k, r) => { const v = r / RR, a = (k % K) / K * TAU, yy = lerp(-50, h, v), q = R * (1.18 - 0.62 * v ** 1.4 + (noise(Math.cos(a) * 1.6 + 9, Math.sin(a) * 1.6 + v * 1.3 + seed, 57) - 0.5) * 0.75 + (hash(Math.floor(yy / 24), mx | 0) - 0.5) * 0.17 + (noise(Math.cos(a) * 6 + 20, Math.sin(a) * 6 + v * 9 + seed, 58) - 0.5) * 0.22); return [x + Math.cos(a) * q, yy + (r === RR ? (noise(Math.cos(a) * 1.2 + 5, Math.sin(a) * 1.2 + seed, 59) - 0.6) * R * 0.5 : 0), y + Math.sin(a) * q * 0.86]; };
      for (let k = 0; k < K; k++) for (let r = 0; r < RR; r++) { const u0 = k / K * 4, u1 = (k + 1) / K * 4, a = p(k, r), d = p(k, r + 1); faces.quad(a, p(k + 1, r), p(k + 1, r + 1), d, [[u0, a[1] / rockN], [u1, a[1] / rockN], [u1, d[1] / rockN], [u0, d[1] / rockN]], mul(rockCol(k * 30 + seed * 9, (a[1] + d[1]) / 2, h, (r + 0.5) / RR), 1)); }
      const c = [x, h - R * 0.05, y]; for (let k = 0; k < K; k++) faces.tri(p(k, RR), p(k + 1, RR), c, [0, 0], [0.02, 0], [0.01, 0.02], mul(grass.clone().lerp(guano, hash(k, 60) * 0.7), 1.1));
    }
    // the low shores: slabs and boulders down into the water
    const rk = [0, 1, 2, 3, 4, 5].map(k => H.lumpy(new THREE.IcosahedronGeometry(1, k < 3 ? 1 : 0), 0.55, 900 + k * 17).attributes.position);
    CO.forEach(([x, y], i) => {
      if (strandAt(x / S, y / S) > 0.35 || ISLAND.harbourAt(x / S, y / S) > 0.3 || topS[i] > 150) return;
      for (let q = 0; q < 3; q++) {
        const r = q2 => hash(i * 3 + q, q2 + 80), o = (r(1) - 0.3) * 190, j = (r(2) - 0.5) * 60, X = x - Gs[i][0] * o - Gs[i][1] * j, Y = y - Gs[i][1] * o + Gs[i][0] * j, R = 9 + r(3) ** 2.4 * 40, g = rk[(i + q) % 3 + (R < 24 ? 3 : 0)], a = r(4) * TAU, ca = Math.cos(a), sa = Math.sin(a), gh = meshH(X, Y); if (gh < -46 || roadEdge(X, Y) < R + 30 || inBuilding(X, Y, R) || ISLE.deckH(X, Y) > -1e8) continue;
        const k = rc[(i + q) % 6].clone().multiplyScalar(0.7 + r(5) * 0.35), P = e => { const vx = g.getX(e), vy = g.getY(e), vz = g.getZ(e); return [X + (vx * ca - vz * sa) * R * 1.35, gh + (vy * 0.62 + 0.1) * R, Y + (vx * sa + vz * ca) * R]; };
        for (let e = 0; e < g.count; e += 3) { const A = P(e), B = P(e + 1), C = P(e + 2), my = (A[1] + B[1] + C[1]) / 3; faces.tri(A, B, C, [A[0] / 90, A[1] / 90 + A[2] / 130], [B[0] / 90, B[1] / 90 + B[2] / 130], [C[0] / 90, C[1] / 90 + C[2] / 130], mul(k.clone().lerp(black, ss(22, 6, my) * 0.75), 0.95)); }
      }
    });
  }
  // (cut into squares, so a view only draws what's in front of it)
  const tiles = (t, mat, size = 3000) => {
    const by = new Map(); for (let i = 0; i < t.p.length / 9; i++) { const k = Math.floor(t.p[i * 9] / size) * 4096 + Math.floor(t.p[i * 9 + 2] / size); let l = by.get(k); if (!l) by.set(k, l = new Tx()); for (let q = 0; q < 9; q++) { l.p.push(t.p[i * 9 + q]); l.c.push(t.c[i * 9 + q]); } for (let q = 0; q < 6; q++) l.t.push(t.t[i * 6 + q]); }
    for (const l of by.values()) add(l.mesh(mat));
  };
  tiles(faces, rockM);
  { const g = turf.geo(), n = g.attributes.normal; for (let i = 0; i < n.count; i++) { if (n.getY(i) < 0) n.setXYZ(i, -n.getX(i), -n.getY(i), -n.getZ(i)); n.setXYZ(i, n.getX(i) * 0.3, 1, n.getZ(i) * 0.3); } add(new THREE.Mesh(g, H.realGround(lam({ map: photo.grass || null, side: THREE.FrontSide }), 'grass', 58, '#74906a', 0.5, 0.8))); }   // (lit from above like the ground it carries on from)

  // ---------------------------------------------------------------- the harbour: pier and quays on the DECKS the cars drive on
  const stone = new Tx(), pave = new Tx(), wood = new Tx(), bits = new Mesher();
  const iron = col('#3a3d40'), rust = col('#7a4a30'), white = col('#efece2'), red = col('#b52a22'), yellow = col('#e0b02c'), rope = col('#b59a63'), tar = col('#22211f');
  const potsAt = [], bollards = [];
  for (const d of ISLE.DK) {
    const V = (s, o, y) => [d.ax + d.ux * s - d.uy * o, y, d.ay + d.uy * s + d.ux * o], hy = s => d.h0 + (d.h1 - d.h0) * clamp(s / d.L, 0, 1), n = Math.max(1, Math.round(d.L / 60)), w = d.hw, wd = d.kind === 'ramp', ps = 62;
    for (let k = 0; k < n; k++) {
      const s0 = d.L * k / n, s1 = d.L * (k + 1) / n, y0 = hy(s0) + 0.7, y1 = hy(s1) + 0.7, sh = 0.88 + hash(k, Math.round(d.ax)) * 0.2;
      if (wd) { wood.quad(V(s0, -w, y0), V(s1, -w, y1), V(s1, w, y1), V(s0, w, y0), [[0, s0 / 90], [0, s1 / 90], [w / 60, s1 / 90], [w / 60, s0 / 90]], sh * 1.15); for (const e of [-1, 1]) { const o = e * (w - 3); bits.quad(V(s0, o - 2, y0 + 5), V(s1, o - 2, y1 + 5), V(s1, o + 2, y1 + 5), V(s0, o + 2, y0 + 5), white); bits.quad(V(s0, o - e * 2, y0), V(s1, o - e * 2, y1), V(s1, o - e * 2, y1 + 5), V(s0, o - e * 2, y0 + 5), k % 2 ? red : white); } continue; }
      pave.quad(V(s0, -w, y0), V(s1, -w, y1), V(s1, w, y1), V(s0, w, y0), [[-w / ps, s0 / ps], [-w / ps, s1 / ps], [w / ps, s1 / ps], [w / ps, s0 / ps]], [sh * 0.98, sh * 0.95, sh * 0.88]);
      for (const e of [-1, 1]) {
        const u = s0 / 44, bt = 6;   // (the faces batter out towards the bottom)
        stone.quad(V(s0, e * (w + bt), -52), V(s1, e * (w + bt), -52), V(s1, e * w, y1), V(s0, e * w, y0), [[u, 0], [u + (s1 - s0) / 44, 0], [u + (s1 - s0) / 44, 1.9], [u, 1.9]], 0.92);
        stone.quad(V(s0, e * (w - 9), y0 + 1), V(s1, e * (w - 9), y1 + 1), V(s1, e * w, y1 + 1), V(s0, e * w, y0 + 1), [[u, 0], [u + 1.2, 0], [u + 1.2, 0.2], [u, 0.2]], 1.25);   // the edge stones
      }
    }
    if (!wd) for (const [s, y] of [[0, hy(0)], [d.L, hy(d.L)]]) stone.quad(V(s, -w - 6, -52), V(s, w + 6, -52), V(s, w, y + 0.7), V(s, -w, y + 0.7), [[0, 0], [2.8, 0], [2.8, 1.9], [0, 1.9]], 0.9);
    // the ramp stands on a trestle; the pier's broken ends have rubble at their feet
    if (wd) { for (let s = 20; s < d.L; s += 42) for (const e of [-1, 1]) { bits.xf = null; const o = e * (w - 6), a = V(s, o, 0), y = hy(s); bits.box(a[0], y / 2 - 26, a[2], 6, y + 50, 6, tar); } tubeBetween(bits, V(d.L, -w, hy(d.L) + 2), V(d.L, w, hy(d.L) + 2), 2.4, red); }
    if (d.kind === 'pier' || d.kind === 'quay') for (let s = 45; s < d.L - 20; s += 118) for (const e of d.kind === 'quay' ? [1, -1] : [-1, 1]) { const p = V(s, e * (w - 8), hy(s)); if (meshH(p[0], p[2]) < 6) bollards.push(p); }
    if (d.kind === 'pier') for (let s = 90; s < d.L - 60; s += 57) if (hash(s | 0, d.ax | 0) < 0.75) { const e = hash(s | 0, 3) < 0.5 ? -1 : 1; for (let q = 0; q < 4; q++) potsAt.push([...V(s + (q % 2) * 21, e * (w - 13), hy(s) + 1 + (q >> 1) * 11), Math.atan2(d.uy, d.ux) + (hash(q, s | 0) - 0.5) * 0.3]); }
  }
  function tubeBetween(m, a, b, r, c) { tube(m, [[...a, r], [...b, r]], c, 6); }
  { // rubble where the pier was knocked through
    const g = H.lumpy(new THREE.IcosahedronGeometry(1, 0), 0.6, 71).attributes.position, dk = ISLE.DK, a = dk[1], b = dk[2], M0 = [a.ax + a.ux * a.L, a.ay + a.uy * a.L], M1 = [b.ax, b.ay];
    for (let k = 0; k < 70; k++) { const r = q => hash(k, q + 120), f = k % 2 ? r(1) * 0.3 : 1 - r(1) * 0.3, o = (r(2) - 0.5) * 150, x = lerp(M0[0], M1[0], f) - a.uy * o, y = lerp(M0[1], M1[1], f) + a.ux * o, R = 8 + r(3) * 14, t = r(4) * 7; for (let e = 0; e < g.count; e += 3) { const P = q => [x + (g.getX(q) * Math.cos(t) - g.getZ(q) * Math.sin(t)) * R, -26 + g.getY(q) * R * 1.1 + r(5) * 16, y + (g.getX(q) * Math.sin(t) + g.getZ(q) * Math.cos(t)) * R]; stone.tri(P(e), P(e + 1), P(e + 2), [r(6), r(7)], [r(6) + 0.3, r(7)], [r(6), r(7) + 0.3], 0.62); } }
  }
  for (const p of bollards) { tube(bits, [[p[0], p[1], p[2], 4.5], [p[0], p[1] + 9, p[2], 3.6], [p[0], p[1] + 11, p[2], 5.4], [p[0], p[1] + 14, p[2], 4.6], [p[0], p[1] + 15, p[2], 0.2]], iron, 8); }
  tiles(stone, stoneM); add(pave.mesh(lam({ map: photo.paving || null }))); add(wood.mesh(lam({ map: plankT })));

  // lobster pots: a slatted base, hoops and blue netting
  {
    const m = new Mesher(), nw = new Tx(), blue = ['#3f7fb0', '#c96a2c', '#4a8a55'].map(col); m.box(0, 1.2, 0, 19, 2.4, 13, rope); for (const x of [-9, 0, 9]) tube(m, [0, 1, 2, 3, 4, 5, 6].map(k => { const a = k / 6 * Math.PI; return [x, 1.5 + Math.sin(a) * 9.5, Math.cos(a) * 6.3, 0.8]; }), tar, 5); tube(m, [[-9, 11, 0, 0.7], [9, 11, 0, 0.7]], rope, 5);
    for (let k = 0; k < 6; k++) { const a = k / 6 * Math.PI, b = (k + 1) / 6 * Math.PI, P = (x, t) => [x, 1.5 + Math.sin(t) * 9, Math.cos(t) * 6]; nw.quad(P(-9, a), P(9, a), P(9, b), P(-9, b), [[0, k * 0.6], [2.6, k * 0.6], [2.6, k * 0.6 + 0.6], [0, k * 0.6 + 0.6]], 1); }
    const net = tex(canvas(64, 64, (x, n) => { x.strokeStyle = '#fff'; x.lineWidth = 7; for (let k = -1; k < 3; k++) { x.beginPath(); x.moveTo(k * 32, 0); x.lineTo(k * 32 + 64, 64); x.moveTo(k * 32 + 32, 0); x.lineTo(k * 32 - 32, 64); x.stroke(); } }));
    // on the quay in front of the houses, too
    for (const [mx, my, a, cnt] of [[640, 209, 0, 6], [590, 211, 0.1, 5], [524, 262, 1.5, 6], [522, 300, 1.5, 4], [545, 236, 0.7, 4]]) for (let q = 0; q < cnt; q++) potsAt.push([mx * S + Math.cos(a) * (q % 3) * 21, 32.8 + Math.floor(q / 3) * 11, my * S + Math.sin(a) * (q % 3) * 21, a + (hash(q, mx) - 0.5) * 0.25]);
    const M = new THREE.Matrix4(), c = new THREE.Color(), mk = (g, mat) => { const im = new THREE.InstancedMesh(g, mat, potsAt.length); potsAt.forEach(([x, y, z, a], i) => { M.makeRotationY(-a).setPosition(x, y, z); im.setMatrixAt(i, M); im.setColorAt(i, c.copy(blue[Math.floor(hash(i, 91) * 3)])); }); im.computeBoundingSphere(); im.castShadow = true; im.receiveShadow = true; scene.add(im); PROPS.push(im); return im; };
    const fr = mk(m.geo(), vcMat({ flatShading: true })); potsAt.forEach((_, i) => fr.setColorAt(i, c.set('#fff'))); mk(nw.geo(), lam({ map: net, alphaTest: 0.4 }));
  }

  // ---------------------------------------------------------------- boats
  // a hull lofted from stations along its length: x (0 stern to 1 bow), half beam at the gunwale, at the turn of the bilge, sheer height, keel height
  const hull = (m, L, st, cs, inner, tr = 1) => {
    const K = 7, sec = st.map(([u, b, bl, sh, kl]) => { const x = (u - 0.45) * L, P = []; for (let k = 0; k <= K; k++) { const t = k / K, y = lerp(kl, sh, t), w = t < 0.35 ? lerp(0, bl, Math.sin(t / 0.35 * Math.PI / 2)) : lerp(bl, b, (t - 0.35) / 0.65); P.push([x + (u > 0.9 ? t * L * 0.05 : 0), y, w]); } return P; });
    for (let i = 0; i + 1 < sec.length; i++) for (let k = 0; k < K; k++) for (const e of [-1, 1]) { const q = p => [p[0], p[1], p[2] * e], c = cs[Math.min(cs.length - 1, Math.floor(k / K * cs.length))]; m.quad(q(sec[i][k]), q(sec[i + 1][k]), q(sec[i + 1][k + 1]), q(sec[i][k + 1]), c); }
    for (let k = 0; k < K; k++) { const a = sec[0][k], b = sec[0][k + 1]; m.quad([a[0], a[1], -a[2]], [a[0], a[1], a[2]], [b[0], b[1], b[2]], [b[0], b[1], -b[2]], cs[Math.min(cs.length - 1, Math.floor(k / K * cs.length))]); }
    for (let i = 0; i + 1 < sec.length; i++) { const a = sec[i][K], b = sec[i + 1][K], d = inner.drop; m.quad([a[0], a[1] - d, -a[2] * 0.94], [b[0], b[1] - d, -b[2] * 0.94], [b[0], b[1] - d, b[2] * 0.94], [a[0], a[1] - d, a[2] * 0.94], inner.c); for (const e of [-1, 1]) { tube(m, [[a[0], a[1], a[2] * e, tr], [b[0], b[1], b[2] * e, tr]], inner.rail, 5); m.quad([a[0], a[1], a[2] * e * 0.95], [b[0], b[1], b[2] * e * 0.95], [b[0], b[1] - d, b[2] * 0.94 * e], [a[0], a[1] - d, a[2] * 0.94 * e], inner.in); } }
    return sec;
  };
  const glass = col('#1f2d36'), floats = [];
  const boat = (build, mx, my, a, o = {}) => { const m = new Mesher(); build(m); const b = new THREE.Mesh(m.geo(), vcMat({ flatShading: true })); b.position.set(mx * S, 0, my * S); b.rotation.order = 'YXZ'; b.rotation.y = -a; b.castShadow = b.receiveShadow = true; b.geometry.computeBoundingSphere(); scene.add(b); FAR_CULL.push(b); floats.push({ b, k: o.k || 1, p: mx }); return b; };
  const halfDecker = (hc, trim) => m => {
    hull(m, 190, [[0, 27, 22, 25, -11], [0.12, 31, 27, 23, -14], [0.4, 33, 30, 23, -15], [0.65, 30, 25, 27, -14], [0.82, 20, 14, 33, -11], [0.94, 7, 4, 39, -4], [1, 1, 0.6, 43, 6]], [col('#6e2622'), col('#6e2622'), hc, hc, hc, hc, trim], { drop: 9, c: col('#8f8a7c'), rail: white, in: trim }, 1.5);
    m.box(28, 38, 0, 44, 44, 38, white); m.box(30, 62, 0, 52, 3, 46, hc); m.box(50.4, 46, 0, 0.8, 14, 30, glass); for (const e of [-1, 1]) m.box(30, 46, e * 19.3, 28, 13, 0.8, glass); m.box(5.6, 32, 6, 0.8, 26, 12, col('#6b4a2e'));
    tube(m, [[22, 60, 0, 1.6], [22, 118, 0, 1.0]], white, 6); tube(m, [[22, 78, 0, 1.1], [-40, 92, 0, 0.8]], white, 6); tube(m, [[22, 117, 0, 0.35], [98, 42, 0, 0.35]], tar, 4); tube(m, [[22, 117, 0, 0.35], [-82, 26, 0, 0.35]], tar, 4); m.box(16, 70, 12, 8, 8, 8, col('#d9762a'));
    m.box(-34, 23, 0, 30, 14, 26, col('#4b6f86')); for (const [x, z] of [[-60, 10], [-62, -9], [-46, 14]]) m.box(x, 20, z, 16, 10, 12, col('#c9702d')); tube(m, [[-10, 26, 24, 5], [-10, 26, 30, 5]], iron, 9);
    for (const e of [-1, 1]) for (const x of [-55, -15, 30]) tube(m, [[x, 20, e * 35, 4.6], [x, 8, e * 35.5, 5.2], [x, 2, e * 34, 3]], col('#d8632a'), 7);
  };
  boat(halfDecker(col('#1f5f9a'), white), 640, 236, 0.06); boat(halfDecker(col('#a8322a'), col('#e8d9a0')), 566, 262, -1.05); boat(halfDecker(col('#2f7a55'), white), 556, 318, 1.62);
  // the ferry, the MV Yock: a landing ramp at the bow, room for two cars (and has carried a Polo)
  boat(m => {
    const blue = col('#1c4c8c'), deck = col('#5f6a66'), cream = col('#f3efe4');
    hull(m, 420, [[0, 52, 44, 34, -14], [0.06, 58, 52, 32, -18], [0.4, 60, 56, 30, -19], [0.75, 60, 54, 31, -18], [0.9, 57, 44, 35, -10], [1, 54, 30, 38, 6]], [col('#7d2a24'), col('#7d2a24'), blue, blue, blue, white], { drop: 8, c: deck, rail: white, in: cream }, 2);
    m.box(-118, 62, 0, 92, 74, 108, cream); m.box(-122, 104, 0, 66, 34, 84, cream); m.box(-122, 123, 0, 80, 4, 96, blue); m.box(-88.4, 107, 0, 1, 15, 76, glass); for (const e of [-1, 1]) { m.box(-122, 107, e * 42.6, 52, 14, 1, glass); for (let k = 0; k < 5; k++) m.box(-152 + k * 17, 66, e * 54.6, 9, 11, 1, glass); m.box(20, 40, e * 57, 250, 22, 3, white); m.box(20, 53, e * 57, 252, 3, 5, blue); }
    tube(m, [[-140, 124, 0, 12], [-144, 158, 0, 10]], red, 12); tube(m, [[-144, 152, 0, 10.6], [-145, 160, 0, 10.4]], tar, 12); tube(m, [[-112, 124, 0, 2], [-112, 188, 0, 1]], white, 6); m.box(-112, 160, 0, 2, 2, 46, white);
    m.quad([190, 26, -46], [262, 66, -42], [262, 66, 42], [190, 26, 46], col('#7a7f7a')); for (const e of [-1, 1]) tube(m, [[186, 78, e * 50, 1.2], [258, 66, e * 42, 1.2]], iron, 5), m.box(186, 58, e * 52, 8, 48, 8, blue);
    m.box(40, 36, -20, 74, 14, 32, col('#c9b23a')); m.box(34, 49, -20, 40, 14, 29, col('#c9b23a')); m.box(34, 50, -20, 41, 9, 29.6, glass); for (const x of [18, 62]) for (const z of [-36, -4]) tube(m, [[x, 29, z - 2, 7], [x, 29, z + 2, 7]], tar, 10);   // somebody's car, going home
    for (const e of [-1, 1]) for (let k = 0; k < 6; k++) tube(m, [[-150 + k * 58, 18, e * 62, 7], [-150 + k * 58, 6, e * 62.5, 7]], tar, 8);
  }, 668, 330, 2.55, { k: 0.45 });
  const currach = up => m => { const c = up ? tar : col('#2a2926'), w = col('#a87f4a'); hull(m, 104, [[0, 13, 10, 13, 0], [0.2, 17, 14, 12, -1], [0.6, 17, 14, 13, -1], [0.85, 12, 8, 18, 3], [1, 2, 1, 27, 14]], [c, c, c], { drop: 7, c: w, rail: w, in: w }, 1.1); if (!up) for (const x of [-24, 4, 30]) m.box(x, 10, 0, 7, 1.4, 30, w); };
  boat(currach(false), 600, 246, 0.4, { k: 1.6 }); boat(currach(false), 588, 300, 2.2, { k: 1.6 }); boat(currach(false), 622, 262, -0.8, { k: 1.6 });
  // currachs upturned on their stones: the island way of putting a boat to bed (on the strand's top edge and the quay)
  { const m = new Mesher(); for (const [mx, my, a] of [[256, 416, 0.2], [240, 419, 0.12], [-190, 399, -0.1], [-206, 402, 0.05], [708, 203, 0.02]]) { const bs = groundH(mx * S, my * S) + 17, pl = place(mx * S, my * S, a, bs), t = new Mesher(); currach(true)(t); for (let i = 0; i < t.p.length; i += 9) { const q = [0, 3, 6].map(k => pl([t.p[i + k], 6 - t.p[i + k + 1], t.p[i + k + 2]])); m.p.push(...q[0], ...q[1], ...q[2]); m.c.push(...t.c.slice(i, i + 9)); } m.xf = pl; for (const x of [-26, 24]) m.box(x, -9, 0, 9, 16, 26, col('#8d8a82')); m.xf = null; } for (const t of tiledMeshes(m, vcMat({ flatShading: true }), 2400)) add(t); }
  // buoys
  for (const [mx, my, c] of [[700, 300, '#e0512a'], [620, 330, '#e8b22a'], [60, 560, '#e0512a'], [-150, 555, '#e8b22a'], [220, 570, '#2f7ab0'], [745, 260, '#c92a22']]) boat(m => { tube(m, [[0, -8, 0, 3], [0, -2, 0, 9], [0, 5, 0, 10], [0, 11, 0, 7], [0, 14, 0, 0.5]], col(c), 9); tube(m, [[0, 13, 0, 1], [0, 40, 0, 0.8]], white, 5); m.box(5, 36, 0, 10, 7, 0.6, col(c)); }, mx, my, mx, { k: 3 });

  // ---------------------------------------------------------------- the lighthouse
  const plain = new Mesher(), wash = new Tx(), st2 = new Tx();   // plain colours; whitewash (render photo); stonework
  const lathe = (m, x, y, base, prof, c, K = 20) => { for (let i = 0; i + 1 < prof.length; i++) for (let k = 0; k < K; k++) { const a = k / K * TAU, b = (k + 1) / K * TAU, P = (q, t) => [x + Math.cos(t) * q[0], base + q[1], y + Math.sin(t) * q[0]]; m.quad(P(prof[i], a), P(prof[i], b), P(prof[i + 1], b), P(prof[i + 1], a), typeof c === 'function' ? c(i, k) : c); } };
  let beam;
  {
    const [mx, my] = ISLAND.LIGHT, x = mx * S, y = my * S, g = groundH(x, y) - 2, W = col('#f3f0e8'), R = col('#c22f26'), Z = [[34, 0], [34, 8], [30, 9], [29, 40], [27, 90], [25, 140], [23, 190], [21.5, 232], [22, 236], [33, 244], [33, 250], [16, 250]];
    lathe(plain, x, y, g, Z, i => (i === 4 || i === 6 ? R : i >= 8 ? col('#3a3f44') : W), 26);
    for (let k = 0; k < 16; k++) { const a = k / 16 * TAU, b = (k + 1) / 16 * TAU, q = (t, r, h) => [x + Math.cos(t) * r, g + h, y + Math.sin(t) * r]; tube(plain, [[...q(a, 31, 250), 0.8], [...q(a, 31, 266), 0.8]], white, 4); for (const h of [258, 266]) tube(plain, [[...q(a, 31, h), 0.7], [...q(b, 31, h), 0.7]], white, 4); }
    lathe(plain, x, y, g, [[15, 250], [15, 258], [15.6, 258.5]], white, 16); lathe(plain, x, y, g, [[18, 292], [17, 296], [13, 304], [6, 310], [2, 312], [2, 320], [0.2, 330]], R, 16); for (let k = 0; k < 8; k++) { const a = k / 8 * TAU; tube(plain, [[x + Math.cos(a) * 15, g + 258, y + Math.sin(a) * 15, 0.7], [x + Math.cos(a) * 15, g + 293, y + Math.sin(a) * 15, 0.7]], white, 4); }
    const gl = new THREE.Mesh(new THREE.CylinderGeometry(14.4, 14.4, 34, 16, 1, true), new THREE.MeshStandardMaterial({ color: '#cfe4ee', transparent: true, opacity: 0.32, roughness: 0.1, metalness: 0.2, side: THREE.DoubleSide, depthWrite: false })); gl.position.set(x, g + 275, y); scene.add(gl);
    for (const [h, a] of [[60, 2.6], [112, 2.2], [165, 2.9]]) { const r = 29 - h * 0.036; plain.xf = place(x + Math.cos(a) * r, y + Math.sin(a) * r, a, g + h); plain.box(0, 0, 0, 2.4, 17, 9, glass, true, true); plain.box(0, -10, 0, 5, 2, 12, W); } plain.xf = place(x, y, 2.35, g); plain.box(33, 17, 0, 6, 34, 17, R); plain.box(32, 17, 0, 6, 40, 23, W); plain.xf = null;
    // the lamp and its two beams, faint in daylight, coming round every ten seconds
    beam = new THREE.Group(); beam.position.set(x, g + 275, y);
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(6, 12, 8), new THREE.MeshBasicMaterial({ color: '#fff6cf', fog: false })); beam.add(lamp);
    const bm = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { c: { value: new THREE.Color('#ffe9a8') } }, vertexShader: 'varying float vL; varying vec3 vN, vV; void main() { vL = position.x / 900.0; vN = normalize(normalMatrix * normal); vec4 p = modelViewMatrix * vec4(position, 1.0); vV = normalize(-p.xyz); gl_Position = projectionMatrix * p; }', fragmentShader: 'uniform vec3 c; varying float vL; varying vec3 vN, vV; void main() { float e = abs(dot(normalize(vN), vV)); gl_FragColor = vec4(c, 0.22 * pow(1.0 - vL, 1.6) * e * e); }' });
    for (const s of [0, 1]) { const c = new THREE.Mesh(new THREE.CylinderGeometry(9, 80, 900, 20, 1, true).rotateZ(Math.PI / 2).translate(450, 0, 0), bm); c.rotation.y = s * Math.PI; beam.add(c); } scene.add(beam);
    ticks.push(t => { beam.rotation.y = t * 0.63; });
  }

  // ---------------------------------------------------------------- the round tower, the ruined church and its crosses
  {
    const [mx, my] = ISLAND.CHURCH, x = (mx - 14) * S, y = (my - 6) * S, g = groundH(x, y) - 6, K = 24, ring = (r0, y0, r1, y1, k0) => { for (let k = 0; k < K; k++) { const a = k / K * TAU, b = (k + 1) / K * TAU, P = (r, h, t) => [x + Math.cos(t) * r, g + h, y + Math.sin(t) * r], u0 = k / K * 4, u1 = (k + 1) / K * 4; st2.quad(P(r0, y0, a), P(r0, y0, b), P(r1, y1, b), P(r1, y1, a), [[u0, y0 / 27], [u1, y0 / 27], [u1, y1 / 27], [u0, y1 / 27]], k0); } };
    ring(24, 0, 23, 10, 0.8); let py = 10, pr = 22; for (let h = 60; h <= 360; h += 50) { const r = 22 - h * 0.0165; ring(pr, py, r, h, 0.86 + hash(h, 5) * 0.16); pr = r; py = h; } ring(pr + 1.8, 358, pr + 1.8, 364, 1.05); ring(pr + 1.5, 364, 0.5, 414, 0.78);
    for (const [h, a, w, hh] of [[52, 0.9, 9, 24], [130, 2.6, 5, 12], [200, 4.6, 5, 12], [275, 0.4, 5, 12], [335, 0.8, 6, 16], [335, 2.37, 6, 16], [335, 3.94, 6, 16], [335, 5.5, 6, 16]]) { const r = 22.4 - h * 0.0165; plain.xf = place(x + Math.cos(a) * r, y + Math.sin(a) * r, a, g + h); plain.box(0, hh / 2, 0, 1, hh, w, col('#1c1b19'), true, true); plain.box(0.4, hh + 1.5, 0, 2, 3, w + 5, col('#a8a294')); plain.xf = null; }
    // the church: no roof these four hundred years. Two gables, one with its window, and what's left of the side walls
    const X = (mx + 4) * S, Y = (my + 2) * S, B = groundH(X, Y) - 4, L = 59, D = 31; st2.xf = place(X, Y, 0.15, B);
    const wall = (o, half, h0, seed) => { const n = 9; for (let k = 0; k < n; k++) { const a = -half + k / n * half * 2, b = a + half * 2 / n, h = (q) => h0 * (0.55 + 0.6 * hash(q, seed)); for (const e of [-3.5, 3.5]) st2.quad([a, 0, o + e], [b, 0, o + e], [b, h(k + 1), o + e], [a, h(k), o + e], [[a / 27, 0], [b / 27, 0], [b / 27, h(k + 1) / 27], [a / 27, h(k) / 27]], 0.95); st2.quad([a, h(k), o - 3.5], [b, h(k + 1), o - 3.5], [b, h(k + 1), o + 3.5], [a, h(k), o + 3.5], [[0, 0], [0.4, 0], [0.4, 0.2], [0, 0.2]], 1.15); } };
    wall(-D, L, 34, 3); wall(D, L, 24, 9);
    const gable = (x0, win) => { const top = 84, hw = D + 3.5, hh = 42, open = win ? [[-6, 16], [6, 58]] : [[-7, 0], [7, 30]]; for (const e of [-4, 4]) for (let k = 0; k < 14; k++) { const a = -hw + k / 14 * hw * 2, b = a + hw / 7, H2 = z => hh + (top - hh) * (1 - Math.abs(z) / hw), uv = (z, h) => [z / 27, h / 27], q = (h0a, h0b, h1a, h1b) => st2.quad([x0 + e, h0a, a], [x0 + e, h0b, b], [x0 + e, h1b, b], [x0 + e, h1a, a], [uv(a, h0a), uv(b, h0b), uv(b, h1b), uv(a, h1a)], 0.95); if (a >= open[0][0] - 1 && b <= open[1][0] + 1) { if (open[0][1] > 0) q(0, 0, open[0][1], open[0][1]); q(open[1][1], open[1][1], H2(a), H2(b)); } else q(0, 0, H2(a), H2(b)); }
      for (const e of [-1, 1]) st2.quad([x0 - 4, hh, e * hw], [x0 + 4, hh, e * hw], [x0 + 4, top, 0], [x0 - 4, top, 0], [[0, 0], [0.3, 0], [0.3, 1.4], [0, 1.4]], 1.2), st2.quad([x0 - 4, 0, e * hw], [x0 + 4, 0, e * hw], [x0 + 4, hh, e * hw], [x0 - 4, hh, e * hw], [[0, 0], [0.2, 0], [0.2, 1], [0, 1]], 0.9); };
    gable(-L, false); gable(L, true); st2.xf = null;
    // Celtic crosses: a stepped base, a tapering shaft, arms, and the ring
    for (let k = 0; k < 13; k++) {
      const a = hash(k, 151) * TAU, r = 95 + hash(k, 152) * 150, cx = X + Math.cos(a) * r * 1.5, cy = Y + Math.sin(a) * r * 0.95; if (roadEdge(cx, cy) < 40 || sideClear(cx, cy) < 16 || Math.hypot(cx - x, cy - y) < 50) continue;
      const s = k < 3 ? 1.5 : 0.7 + hash(k, 153) * 0.35, c = col(['#a09c90', '#8b8a82', '#b0aa9a'][k % 3]), q = place(cx, cy, 1.4 + (hash(k, 154) - 0.5) * 0.7, groundH(cx, cy) - 1), ln = (hash(k, 155) - 0.5) * 0.16; plain.xf = p => q([p[0] * s, p[1] * s, (p[2] + p[1] * ln) * s]);
      plain.box(0, 3, 0, 15, 8, 20, c); plain.box(0, 9, 0, 11, 5, 14, c); plain.quad([3, 10, -5], [3, 10, 5], [2.6, 58, 3.6], [2.6, 58, -3.6], c); plain.quad([-3, 10, 5], [-3, 10, -5], [-2.6, 58, -3.6], [-2.6, 58, 3.6], c); plain.quad([-3, 10, -5], [3, 10, -5], [2.6, 58, -3.6], [-2.6, 58, -3.6], c); plain.quad([3, 10, 5], [-3, 10, 5], [-2.6, 58, 3.6], [2.6, 58, 3.6], c);
      plain.box(0, 60, 0, 5.2, 5, 9, c); plain.box(0, 45, 0, 5, 7, 31, c, true, true); tube(plain, Array.from({ length: 17 }, (_, j) => { const t = j / 16 * TAU; return [0, 45 + Math.sin(t) * 10.5, Math.cos(t) * 10.5, 1.9]; }), c, 5); plain.box(3, 45, 0, 1.6, 6, 6, c, true, true); plain.xf = null;
    }
  }

  // ---------------------------------------------------------------- thatched cottages: whitewash, a half door, roped-down thatch with rounded hips
  const thatch = new Tx(), DOORS = ['#a32a24', '#1f6a9a', '#2f7a45', '#d08a2a'].map(col);
  for (const [mx, my, a] of ISLAND.THATCH) {
    const x = mx * S, y = my * S, { L, D } = THATCH, hx = L / 2, hz = D / 2, id = Math.round(mx * 7 + my), cn = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([u, v]) => { const q = place(x, y, a, 0)([u * hx, 0, v * hz]); return groundH(q[0], q[2]); }), base = Math.max(...cn), lo = Math.min(...cn) - base - 4, eav = 37, top = 72;
    // (which long side is the front: the one towards the road)
    const f1 = place(x, y, a, 0)([0, 0, 90]), f2 = place(x, y, a, 0)([0, 0, -90]), at = place(x, y, roadEdge(f1[0], f1[2]) < roadEdge(f2[0], f2[2]) ? a : a + Math.PI, base), dc = DOORS[id % 4];
    wash.xf = plain.xf = thatch.xf = at;
    for (const [p, q] of [[[-hx, hz], [hx, hz]], [[hx, hz], [hx, -hz]], [[hx, -hz], [-hx, -hz]], [[-hx, -hz], [-hx, hz]]]) { wash.wall(p, q, 7, eav, 40, 1.12); wash.wall(p, q, lo, 7, 40, [0.32, 0.34, 0.36]); }
    // roof: rings of a rounded, hipped shape, thick at the eaves
    const K = 30, ringAt = (t) => Array.from({ length: K }, (_, k) => { const an = k / K * TAU, c = Math.cos(an), s = Math.sin(an), sq = v => Math.sign(v) * Math.abs(v) ** 0.42, rx = lerp(hx + 7, hx * 0.62, t), rz = lerp(hz + 8, 1.5, t); return [sq(c) * rx, 0, sq(s) * rz]; });
    const prof = [[0, eav - 5], [0.02, eav + 3], [0.3, lerp(eav, top, 0.42)], [0.6, lerp(eav, top, 0.74)], [0.88, lerp(eav, top, 0.96)], [1, top]];
    for (let i = 0; i + 1 < prof.length; i++) { const A = ringAt(prof[i][0]), B = ringAt(prof[i + 1][0]); for (let k = 0; k < K; k++) { const n = (k + 1) % K, sag = p => -((1 - (p[0] / hx) ** 2) * 1.6), y0 = prof[i][1], y1 = prof[i + 1][1]; thatch.quad([A[k][0], y0 + sag(A[k]), A[k][2]], [A[n][0], y0 + sag(A[n]), A[n][2]], [B[n][0], y1 + sag(B[n]), B[n][2]], [B[k][0], y1 + sag(B[k]), B[k][2]], [[k / 3.4, i * 0.42 + 0.42], [(k + 1) / 3.4, i * 0.42 + 0.42], [(k + 1) / 3.4, i * 0.42], [k / 3.4, i * 0.42]], i ? 1.12 : 0.5); } }
    tube(plain, [-1, -0.5, 0, 0.5, 1].map(u => [u * hx * 0.6, top - 0.5 - (1 - u * u) * 1.4, 0, 2.3]), rope, 6);
    for (let k = -3; k <= 3; k++) for (const e of [-1, 1]) tube(plain, [[k * 13, top + 0.6, 0, 0.55], [k * 13.4, lerp(eav, top, 0.75) + 0.8, e * (hz + 8) * 0.44, 0.55], [k * 13.8, lerp(eav, top, 0.42) + 0.8, e * (hz + 8) * 0.73, 0.55], [k * 14, eav + 1, e * (hz + 8.6), 0.55], [k * 14, eav - 9, e * (hz + 3), 0.7]], rope, 4);
    for (const u of [-0.56, 0.5]) { plain.box(u * hx, 76, 0, 15, 22, 13, white); plain.box(u * hx, 88, 0, 18, 3, 16, white); tube(plain, [[u * hx, 88, 0, 3], [u * hx, 96, 0, 2.6]], col('#b06a45'), 7); }
    plain.box(-6, 15, hz + 0.6, 17, 31, 1.4, white); plain.box(-6, 8, hz + 1.6, 13, 15, 1.4, dc); plain.box(-6, 23, hz + 1.2, 13, 13, 1, id % 2 ? dc : col('#1a1816')); plain.box(-6, 0.6, hz + 6, 22, 3, 11, col('#9a978c'));
    for (const u of [-46, 22, 46]) { plain.box(u, 20, hz + 0.5, 17, 17, 1.2, dc); plain.box(u, 20, hz + 1, 13.5, 13.5, 1.2, glass); plain.box(u, 20, hz + 1.7, 1, 13.5, 0.6, white); plain.box(u, 20, hz + 1.7, 13.5, 1, 0.6, white); plain.box(u, 10.6, hz + 2.4, 20, 2, 4, white); }
    // the turf stack at the gable
    for (let r = 0; r < 5; r++) for (let k = 0; k < 7 - r; k++) { const u = hx + 16, z = (k - (6 - r) / 2) * 7; plain.box(u, 3 + r * 5.2, z, 20 - r * 2, 5, 6.4, col(['#3b2c20', '#4a3727', '#2f241b'][(k + r) % 3])); }
    wash.xf = plain.xf = thatch.xf = null;
  }
  tiles(thatch, lam({ map: thatchT })); tiles(wash, lam({ map: photo.render || null })); tiles(st2, stoneM);

  // ---------------------------------------------------------------- small things
  { // the phone box: cream and green, older than the euro, with no wire going to it
    const mx = 607.5, my = 176.5, x = mx * S, y = my * S, cr = col('#e9e2c4'), gn = col('#2f6b45'); plain.xf = place(x, y, 0.05, groundH(x, y)); plain.box(0, 3, 0, 21, 6, 21, col('#8f8b80')); for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) plain.box(u * 8.4, 24, v * 8.4, 2.6, 38, 2.6, cr); for (let h = 0; h < 5; h++) for (const e of [-1, 1]) { plain.box(0, 9 + h * 7.2, e * 8.6, 16, 1.2, 1, cr); plain.box(e * 8.6, 9 + h * 7.2, 0, 1, 1.2, 16, cr); }
    for (const e of [-1, 1]) { plain.box(0, 24, e * 8.2, 15, 34, 0.4, glass); plain.box(e * 8.2, 24, 0, 0.4, 34, 15, glass); plain.box(0, 45, e * 9.4, 17, 5, 0.8, gn); } plain.box(0, 45, 0, 20, 7, 20, cr); plain.box(0, 50, 0, 17, 3, 17, cr); plain.box(0, 52.4, 0, 12, 2, 12, gn); plain.xf = null;
    const s = canvas(256, 64, c => { c.fillStyle = '#2f6b45'; c.fillRect(0, 0, 256, 64); c.fillStyle = '#f3ecd0'; c.font = 'bold 40px Georgia'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('TELEFÓN', 128, 34); }), p = new THREE.Mesh(new THREE.PlaneGeometry(17, 5), lam({ map: tex(s, false), vertexColors: false })); p.position.set(x, groundH(x, y) + 45, y + 10.2); scene.add(p);
  }
  // the way over the strand: tall poles along its landward edge, a rag on every other one (Omey Island has them too)
  for (let i = 0, k = 0; i < N; i += 9) { const p = T[i]; if (!p.sand) continue; const x = p.x + p.nx * (p.hw + 26), y = p.y + p.ny * (p.hw + 26), g = groundH(x, y); k++; tube(plain, [[x, g - 4, y, 2.4], [x + (hash(i, 161) - 0.5) * 5, g + 62, y, 1.8]], col('#7d6b52'), 6); for (const h of [38, 50]) tube(plain, [[x, g + h, y, 2.7], [x, g + h + 6, y, 2.6]], h === 38 ? red : white, 6); if (k % 2) plain.quad([x, g + 58, y], [x - p.nx * 2 + Math.cos(p.a) * 17, g + 54, y + Math.sin(p.a) * 17], [x + Math.cos(p.a) * 15, g + 46, y + Math.sin(p.a) * 15 + 2], [x, g + 49, y], [red, yellow, col('#2f7ab0')][(k >> 1) % 3]); }
  // turf on the bog: banks cut in steps, and footings stacked to dry
  for (let k = 0; k < 90; k++) { const i = Math.floor(lerp(ISLE.bogI[0], ISLE.bogI[1], hash(k, 171))), p = T[i % N], e = hash(k, 172) < 0.5 ? -1 : 1, o = p.hw + 46 + hash(k, 173) * 210, x = p.x + p.nx * e * o, y = p.y + p.ny * e * o; if (roadEdge(x, y) < 42) continue; const g = groundH(x, y), dk = ['#3a2b20', '#46352a', '#2c221a'].map(col); for (let q = 0; q < 5; q++) { const a = q / 5 * TAU + k; tube(plain, [[x + Math.cos(a) * 7, g - 1, y + Math.sin(a) * 7, 2.6], [x + Math.cos(a) * 1.4, g + 14, y + Math.sin(a) * 1.4, 2.4]], dk[q % 3], 4); } plain.box(x, g + 15, y, 11, 4, 5, dk[k % 3]); }
  // the pier's warnings: a barrel either side of where the shortcut starts and a bent NO ENTRY sign nobody heeds
  { const d = ISLE.DK[0], V = (s, o) => [d.ax + d.ux * s - d.uy * o, d.ay + d.uy * s + d.ux * o]; for (const e of [-1, 1]) { const [x, y] = V(34, e * (d.hw - 4)); lathe(plain, x, y, groundH(x, y), [[8, 0], [9, 8], [9, 20], [8, 28], [0.2, 28.2]], i => (i === 1 ? white : red), 12); }
    const arrow = canvas(512, 192, c => { c.fillStyle = '#ffd21f'; c.fillRect(0, 0, 512, 192); c.fillStyle = '#111'; c.fillRect(0, 0, 512, 10); c.fillRect(0, 182, 512, 10); c.font = 'bold 74px Impact, sans-serif'; c.textAlign = 'center'; c.fillText('MIND THE GAP', 256, 88); c.font = 'bold 50px Impact, sans-serif'; c.fillText('OR TAKE A RUN AT IT', 256, 158); }), dr = ISLE.DK[1], pm = new THREE.Mesh(new THREE.PlaneGeometry(104, 39), lam({ map: tex(arrow, false), vertexColors: false }));
    const [x, y] = [dr.ax + dr.uy * 98, dr.ay - dr.ux * 98]; for (const o of [-34, 34]) { const X = x + dr.uy * o, Y = y - dr.ux * o; tube(plain, [[X, -50, Y, 2.4], [X, 98, Y, 2.2]], tar, 6); } pm.position.set(x - dr.ux * 3, 80, y - dr.uy * 3); pm.rotation.y = -Math.atan2(dr.uy, dr.ux) - Math.PI / 2; scene.add(pm); }
  for (const t of tiledMeshes(plain, vcMat({ flatShading: true }), 2600)) add(t); for (const t of tiledMeshes(bits, vcMat({ flatShading: true }), 2600)) add(t);

  // ---------------------------------------------------------------- gulls: round the stacks and over the harbour, wings worked by the vertex shader
  {
    const g = new THREE.BufferGeometry(), P = [], C = [], W = [1, 1, 1], G = [0.62, 0.66, 0.7], K = [0.1, 0.1, 0.1], t = (a, b, c, k) => { P.push(...a, ...b, ...c); for (let q = 0; q < 3; q++) C.push(...k); };
    for (const e of [-1, 1]) { t([5, 0, 0], [-4, 0, 0], [1, 0, 12 * e], G); t([5, 0, 0], [1, 0, 12 * e], [4, 0, 11 * e], W); t([4, 0, 11 * e], [1, 0, 12 * e], [-3, 0, 25 * e], G); t([4, 0, 11 * e], [-3, 0, 25 * e], [-2, 0, 22 * e], K); t([11, 0, 0], [2, 1.6, 0], [2, -0.6, 2.4 * e], W); t([2, 1.6, 0], [2, -0.6, 2.4 * e], [-10, 0, 0], W); t([-7, 0, 0], [-13, 0, 3 * e], [-13, 0, 0], W); } t([11, 0.5, 0], [14, -0.4, 0], [11, -0.6, 0], [0.9, 0.7, 0.2]);
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.computeVertexNormals();
    const spots = ISLAND.STACKS.map(([x, y, h]) => [x, y, h * S + 60, 150]).concat([[620, 270, 170, 260], [660, 330, 230, 170], [0, 505, 120, 300], [250, 512, 150, 260], [560, -440, 480, 200]]), list = []; spots.forEach(([x, y, h, r], k) => { for (let q = 0; q < 6; q++) list.push([x * S, h + (hash(k, q + 181) - 0.4) * 110, y * S, r * (0.5 + hash(k, q + 190) * 0.9), (hash(k, q + 200) < 0.5 ? -1 : 1) * (0.28 + hash(k, q + 210) * 0.3), hash(k, q + 220) * TAU]); });
    const mat = lam({ emissive: '#6a7078' }); mat.onBeforeCompile = sh => { sh.uniforms.uTime = uTime; sh.vertexShader = 'uniform float uTime;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n float ph = float(gl_InstanceID); float fl = sin(uTime * (5.0 + mod(ph, 3.0)) + ph * 1.7) * smoothstep(-0.3, 0.7, sin(uTime * 0.7 + ph)); transformed.y += abs(position.z) * (0.12 + 0.42 * fl) - max(abs(position.z) - 12.0, 0.0) * 0.3;'); };
    const im = new THREE.InstancedMesh(g, mat, list.length), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(0, 0, 0, 'YXZ'), V = new THREE.Vector3(), one = new THREE.Vector3(0.85, 0.85, 0.85); im.frustumCulled = false; scene.add(im); PROPS.push(im);
    ticks.push(t => { list.forEach(([x, y, z, r, w, p], i) => { const a = p + t * w, s = Math.sign(w); E.set(-0.42 * s, -(a + s * Math.PI / 2), 0); M.compose(V.set(x + Math.cos(a) * r, y + Math.sin(t * 0.5 + p) * 18, z + Math.sin(a) * r), Q.setFromEuler(E), one); im.setMatrixAt(i, M); }); im.instanceMatrix.needsUpdate = true; });
  }

  // ---------------------------------------------------------------- the sea
  // One flat sheet out to the horizon at the tide's height; the land simply stands up out of it. What it looks like comes from a
  // map of the bed under it (r: height, g: how sandy, b: how far offshore): clear turquoise over sand, dark over rock and depth,
  // breakers running in on the strand, foam round the rocks. It lets the bottom show through where it's only inches deep.
  const X = TNX, Y = TNY, bed = new Uint16Array(X * Y * 4), hf = THREE.DataUtils.toHalfFloat;
  for (let j = 0; j < Y; j++) for (let i = 0; i < X; i++) {
    const x = (TX0 + i * TG) / S, y = (TY0 + j * TG) / S, k = (j * X + i) * 4; let d = -sd(x, y) * S; for (const s of ISLAND.STACKS) d = Math.min(d, Math.max(-40, Math.hypot(x - s[0], y - s[1]) * S - s[3] * S * 1.15));
    const wx = x + (noise(x / 90, y / 90, 86) - 0.5) * 130, wy = y + (noise(x / 70, y / 70, 87) - 0.5) * 110; let sand = Math.max(strandAt(lerp(x, wx, ss(480, 560, y)), Math.max(y, 460)) * ss(430, 470, y) * ss(800, 560, wy), ISLAND.harbourAt(x, y) * 0.55, ss(60, -40, Math.hypot(x - 720, y - 330) - 130) * 0.6); sand *= 1 - ss(0.55, 0.75, noise(x / 60, y / 60, 88)) * 0.6; bed[k] = hf(TH[j * X + i]); bed[k + 1] = hf(sand); bed[k + 2] = hf(d); bed[k + 3] = hf(1);
  }
  const bedT = new THREE.DataTexture(bed, X, Y, THREE.RGBAFormat, THREE.HalfFloatType); bedT.magFilter = bedT.minFilter = THREE.LinearFilter; bedT.needsUpdate = true;
  // waves: a tile of slopes (r, g) and a noise (b) for the foam
  const waveT = (() => { const n = 256, ht = new Float32Array(n * n), d = new Uint8Array(n * n * 4); const w = []; for (let k = 0; k < 26; k++) { const f = 2 + Math.floor(hash(k, 231) ** 1.5 * 17), a = hash(k, 232) * TAU; w.push([Math.round(Math.cos(a) * f), Math.round(Math.sin(a) * f), hash(k, 233) * TAU, 1 / f ** 0.9]); } for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { let h = 0; for (const [a, b, p, q] of w) h += Math.sin((a * i + b * j) / n * TAU + p) * q; ht[j * n + i] = h; } for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const o = (j * n + i) * 4, u = i / n, v = j / n; d[o] = clamp(128 + (ht[j * n + (i + 1) % n] - ht[j * n + (i + n - 1) % n]) * 210, 0, 255); d[o + 1] = clamp(128 + (ht[((j + 1) % n) * n + i] - ht[((j + n - 1) % n) * n + i]) * 210, 0, 255); d[o + 2] = clamp((vn(u * 8, v * 8, 21, 8) * 0.45 + vn(u * 20, v * 20, 22, 20) * 0.3 + vn(u * 52, v * 52, 23, 52) * 0.25) * 330 - 38, 0, 255); d[o + 3] = 255; } const t = new THREE.DataTexture(d, n, n); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = Math.min(4, ANISO); t.needsUpdate = true; return t; })();
  const seaM = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, fog: true, side: THREE.DoubleSide,
    uniforms: Object.assign(THREE.UniformsUtils.clone(THREE.UniformsLib.fog), { uBed: { value: bedT }, uWave: { value: waveT }, uTide, uTime, uSun: { value: SUN_DIR }, uHi: { value: 1 }, uBox: { value: new THREE.Vector4(TX0 - TG / 2, TY0 - TG / 2, 1 / (X * TG), 1 / (Y * TG)) } }),
    vertexShader: `varying vec3 vP;
      #include <fog_pars_vertex>
      void main() { vP = (modelMatrix * vec4(position, 1.0)).xyz; vec4 mvPosition = viewMatrix * vec4(vP, 1.0); gl_Position = projectionMatrix * mvPosition;
      #include <fog_vertex>
      }`,
    fragmentShader: `uniform sampler2D uBed, uWave; uniform float uTide, uTime, uHi; uniform vec3 uSun; uniform vec4 uBox; varying vec3 vP;
      #include <fog_pars_fragment>
      void main() {
        vec2 b = (vP.xz - uBox.xy) * uBox.zw; vec4 bd = texture2D(uBed, clamp(b, 0.0, 1.0)); vec2 e = min(b, 1.0 - b); float in1 = smoothstep(0.0, 0.03, min(e.x, e.y));
        float depth = max(uTide - mix(-60.0, bd.r, in1), 0.0), sand = bd.g * in1, off = mix(3000.0, bd.b, in1); vec3 V = cameraPosition - vP; float dist = length(V); V /= dist;
        vec2 p = vP.xz; vec3 w1 = texture2D(uWave, p / 1450.0 + uTime * vec2(0.006, 0.0085)).rgb, w2 = texture2D(uWave, p.yx / 520.0 + uTime * vec2(-0.017, 0.012)).rgb, w3 = uHi > 0.5 ? texture2D(uWave, p / 170.0 + uTime * vec2(0.031, -0.026)).rgb : vec3(0.5);
        float calm = mix(1.0, 0.45, smoothstep(0.35, 0.6, bd.g) * step(vP.x, ${(780 * S).toFixed(1)}) * step(${(470 * S).toFixed(1)}, vP.x));   // (sheltered in the harbour)
        vec2 sl = ((w1.xy - 0.5) * 0.42 + (w2.xy - 0.5) * 0.3 + (w3.xy - 0.5) * 0.24 * smoothstep(1800.0, 200.0, dist)) * calm * smoothstep(0.0, 14.0, depth) * mix(1.0, 0.5, smoothstep(1500.0, 7000.0, dist));
        vec3 N = normalize(vec3(-sl.x, 1.0, -sl.y));
        // looking down into it: the bottom's colour, soaked up by the water with depth (red goes first)
        vec3 bottom = mix(vec3(0.10, 0.12, 0.09), vec3(0.62, 0.56, 0.38), sand), deep = vec3(0.008, 0.075, 0.145); float path = depth * (1.0 + 0.6 * (1.0 - V.y));
        vec3 body = mix(deep, bottom * vec3(0.55, 0.95, 0.90), exp(-path * vec3(0.085, 0.022, 0.026)));
        body *= 0.82 + 0.36 * w1.b;
        vec3 R = reflect(-V, N); R.y = abs(R.y); float F = 0.02 + 0.98 * pow(1.0 - max(dot(N, V), 0.0), 5.0); F = min(F, 0.75);
        vec3 sky = mix(${glsl(EVE.haze, 0.95)}, ${glsl(EVE.mid, 0.95)}, smoothstep(0.0, 0.22, R.y)); sky = mix(sky, ${glsl(EVE.top)}, smoothstep(0.2, 0.9, R.y));
        float sg = max(dot(R, uSun), 0.0); vec3 c = mix(body * ${(1.55 * H.DIM).toFixed(3)}, sky, F) + ${glsl(EVE.light)} * (pow(sg, 260.0) * 5.0 + pow(sg, 24.0) * 0.16);
        // foam: lines of breakers on the strand (they come in with the swell and spread as they break), a restless collar round the rocks, the odd white horse out at sea
        float D = depth / ${ISLAND.SLOPE.toFixed(3)}, nz = w2.b, nb = texture2D(uWave, p / 900.0 + 0.3).b, onS = smoothstep(0.35, 0.65, bd.g) * step(${(430 * S).toFixed(1)}, vP.z) * step(vP.x, ${(470 * S).toFixed(1)});
        float ph = D / 330.0 + uTime * 0.085 + nb * 0.9, f = fract(ph), run = smoothstep(0.70, 0.93, f) * (1.0 - smoothstep(0.985, 1.0, f)), br = run * smoothstep(1500.0, 500.0, D) * smoothstep(0.25 + 0.35 * smoothstep(300.0, 1300.0, D), 0.75, nz + run * 0.35);
        float lap = smoothstep(46.0, 6.0, D + (nb - 0.5) * 60.0 + sin(uTime * 0.9 + nb * 9.0) * 16.0) * smoothstep(0.22, 0.6, nz);
        float rk = smoothstep(125.0 + 60.0 * sin(uTime * 0.8 + nb * 12.0), 0.0, off + (nz - 0.5) * 110.0) * smoothstep(0.3, 0.72, w3.b * 0.5 + nz * 0.55) * (1.0 - onS) * calm;
        float wh = smoothstep(0.80, 0.93, w1.b * 0.6 + nz * 0.5) * smoothstep(700.0, 1700.0, off) * 0.55;
        float foam = clamp(max(max(br, lap) * onS, max(rk, wh)), 0.0, 1.0); c = mix(c, vec3(0.93, 0.97, 1.0) * ${(0.3 + 0.95 * H.DIM).toFixed(3)}, foam * 0.92);
        float a = clamp(1.0 - exp(-depth / 6.0), 0.0, 1.0); a = max(a * mix(1.0, 0.93, sand), foam * smoothstep(0.0, 1.2, depth + 0.6));
        gl_FragColor = vec4(c, a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`,
  });
  const sea = new THREE.Mesh(new THREE.PlaneGeometry(64000, 64000, 24, 24).rotateX(-Math.PI / 2), seaM); sea.renderOrder = 90; sea.frustumCulled = false; scene.add(sea);

  return {
    update(t, tide, ql) {
      uTide.value = tide + 0.35 + Math.sin(t * 0.55) * 0.35; uTime.value = t; wetU.value = Math.max(3.5 + Math.sin(t * 0.55 - 0.6) * 1.2, tide + 2.5); sea.position.y = uTide.value; seaM.uniforms.uHi.value = ql > 0 ? 1 : 0;
      for (const f of ticks) f(t);
      for (const { b, k, p } of floats) { b.position.y = tide + Math.sin(t * 1.1 + p) * 1.3 * k; b.rotation.x = Math.sin(t * 0.8 + p * 2) * 0.022 * k; b.rotation.z = Math.sin(t * 0.63 + p) * 0.014 * k; }
    },
  };
}
