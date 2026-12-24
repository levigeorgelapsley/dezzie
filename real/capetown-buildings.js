// Sea Point's buildings for the realistic look, on the real (OSM) footprints: white Art Deco flats with rounded balconies and
// stair towers, 1960s slab blocks with a balcony to every flat, facebrick blocks, Main Road's shops under their awnings,
// Victorian semis with broekie-lace verandas, plastered cottages and bungalows, garages.
//
// Everything is drawn with one material and one sheet painted in code, in two versions: a far one (a few quads a building,
// its windows painted, a neighbourhood to a mesh), always there and also what casts the shadows, and a near one (real
// openings, balconies, railings, awnings, verandas) in small tiles around it, drawn only when the camera is close. The far
// walls stand INSET units inside the near ones, so they're hidden behind them.
// Sizes: like the cars and people, about 15.5 units to the metre for doors, windows and storeys (footprints are 7.5).
const PI = Math.PI, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), lerp = (a, b, t) => a + (b - a) * t;
const SZ = 2048, INSET = 6, NEAR = 1050, TILE = 640;
const FL = 41, HL = 43;   // storey heights: flats, houses

// ---------------------------------------------------------------- the sheet: 8 columns of 256 px cells, four rows; below them the sign boards
const NAMES = ['win', 'nets', 'blind', 'slide', 'slide2', 'sash', 'shopA', 'shopB',
  'door', 'lobby', 'bars', 'wire', 'lace', 'iron', 'tiles', 'brick',
  'lancet', 'awning', 'roller', 'wash', 'fDeco', 'fSlab', 'fBrick', 'fHouse',
  'fShop', 'fSide', 'plain', 'gravel', 'gblock', 'mosaic', 'fStoep', 'small'];
const CELL = {}; NAMES.forEach((n, i) => { CELL[n] = [(i % 8) * 256, (i >> 3) * 256, 256, 256]; });
const PLASTER = [0, 0, 0, 0];   // (no cell: the plaster photo)
const GENERIC = ['CORNER CAFE', 'TEA ROOM', 'CHEMIST', 'DRY CLEANERS', 'TOBACCONIST', 'BAKERY', 'FRUIT & VEG', 'HAIRDRESSER', 'OUTFITTERS', 'SHOE REPAIRS', 'STEAKHOUSE', 'DELICATESSEN', 'BOUTIQUE', 'FLORIST', 'JEWELLER', 'STATIONERS'];
const FLATS = ['BELLEVUE', 'SEA BREEZE', 'MARINE COURT', 'THE ROCKS', 'OCEAN VIEW', 'SAN REMO', 'LA PERLA MANSIONS', 'ROSEDENE'];

function sheet(THREE, hash, labels) {
  const c = document.createElement('canvas'); c.width = c.height = SZ; const x = c.getContext('2d');
  const at = (n, f) => { const [X, Y] = CELL[n]; x.save(); x.beginPath(); x.rect(X, Y, 256, 256); x.clip(); x.translate(X, Y); f(); x.restore(); };
  const R = (col, a, b, w, h) => { x.fillStyle = col; x.fillRect(a, b, w, h); };
  const room = (l = 0) => { const g = x.createLinearGradient(0, 0, 0, 256); g.addColorStop(0, '#0f151b'); g.addColorStop(0.5, l ? '#3a3a37' : '#22282d'); g.addColorStop(1, '#14181b'); x.fillStyle = g; x.fillRect(0, 0, 256, 256); };
  const drape = (col, dark, a, w) => { for (let k = 0; k < w; k += 8) R(k % 16 ? col : dark, a + k, 0, 8, 256); };
  const frame = (col, t, V = [], H = []) => { const sh = 'rgba(0,0,0,.35)'; for (const [a, b, w, h] of [[0, 0, 256, t], [0, 256 - t, 256, t], [0, 0, t, 256], [256 - t, 0, t, 256], ...V.map(v => [v - t / 3, 0, t * 0.66, 256]), ...H.map(v => [0, v - t / 3, 256, t * 0.66])]) { R(col, a, b, w, h); R(sh, a, b + h - 2, w, 2); R(sh, a + w - 2, b, 2, h); } };
  // windows: steel frames painted white, with 1970s curtains, nets and blinds behind them
  at('win', () => { room(); drape('#c06a2a', '#8f4a1c', 0, 56); drape('#c06a2a', '#8f4a1c', 200, 56); frame('#ece9e0', 11, [86, 170], [70]); });
  at('nets', () => { room(); R('rgba(226,224,214,.72)', 0, 0, 256, 256); for (let k = 0; k < 256; k += 13) R('rgba(120,124,124,.28)', k, 0, 5, 256); R('rgba(20,26,32,.45)', 0, 0, 256, 60); frame('#ece9e0', 11, [128], [70]); });
  at('blind', () => { room(1); for (let k = 0; k < 150; k += 9) { R('#d8d2bd', 0, k, 256, 6); R('#8f8a78', 0, k + 6, 256, 3); } drape('#6d7a4a', '#4c5632', 0, 34); frame('#ece9e0', 11, [86, 170], [70]); });
  at('slide', () => { room(1); drape('#d9c9a0', '#a5966e', 0, 70); drape('#d9c9a0', '#a5966e', 206, 50); R('#6b4a2e', 96, 186, 86, 34); R('#8a3f2a', 104, 168, 70, 22); R('rgba(255,230,170,.35)', 120, 70, 26, 26); frame('#e8e6de', 8, [128], []); });
  at('slide2', () => { room(); R('rgba(222,220,208,.6)', 128, 0, 128, 256); for (let k = 128; k < 256; k += 12) R('rgba(110,112,110,.3)', k, 0, 5, 256); drape('#3f7a86', '#2a565f', 0, 40); frame('#e8e6de', 8, [128], []); });
  at('sash', () => { room(); drape('#cfc6b0', '#988f79', 0, 60); drape('#cfc6b0', '#988f79', 196, 60); R('rgba(230,228,218,.5)', 0, 128, 256, 128); frame('#f3f1ea', 20, [128], [126]); });
  const shop = (cs, awn) => { room(1); R('rgba(255,236,190,.22)', 0, 0, 256, 70); for (let r = 0; r < 3; r++) { R('#6b5a45', 0, 118 + r * 48, 256, 5); for (let k = 0; k < 17; k++) { const h = 14 + hash(k, r + awn) * 22; R(cs[Math.floor(hash(k + 5, r * 3 + awn) * cs.length)], 4 + k * 15, 118 + r * 48 - h, 12, h); } } for (let k = 0; k < 3; k++) { x.save(); x.translate(40 + k * 84, 52); x.rotate((hash(k, awn) - 0.5) * 0.12); R('#f4e9b8', -26, -16, 52, 32); R('#b3261e', -20, -8, 40, 5); R('#222', -16, 3, 32, 4); x.restore(); } frame('#7c8a92', 8, [128], []); };
  at('shopA', () => shop(['#b5372a', '#e0b33a', '#3d7a9a', '#e8e2d2', '#4f8a4c', '#d9742a'], 1)); at('shopB', () => shop(['#7a3c6e', '#d8c49a', '#2f4f6e', '#c98a5a', '#8fb0a8', '#a33'], 7));
  at('door', () => { R('#f0f0f0', 0, 0, 256, 256); R('#20272c', 24, 12, 208, 34); for (const [a, b, w, h] of [[30, 64, 88, 78], [138, 64, 88, 78], [30, 160, 88, 78], [138, 160, 88, 78]]) { R('#9d9d9d', a, b, w, h); R('#dadada', a + 7, b + 7, w - 10, h - 10); } R('#c9a544', 206, 146, 20, 10); R('#c9a544', 104, 146, 48, 7); });
  at('lobby', () => { room(1); R('#4a4038', 0, 200, 256, 56); R('rgba(255,226,160,.5)', 90, 20, 76, 24); R('#6b5140', 24, 90, 60, 110); for (let k = 0; k < 12; k++) R('#d9d2c0', 28 + (k % 4) * 14, 98 + Math.floor(k / 4) * 20, 11, 15); frame('#b9a06a', 9, [128], [58]); R('#e6cf8a', 114, 140, 7, 46); R('#e6cf8a', 136, 140, 7, 46); });
  // see-through things: railings and lace
  at('bars', () => { x.clearRect(0, 0, 256, 256); for (let k = 0; k < 16; k++) R('#ffffff', k * 16 + 5, 14, 6, 242); R('#ffffff', 0, 0, 256, 20); R('#ffffff', 0, 226, 256, 14); });
  at('wire', () => { x.clearRect(0, 0, 256, 256); R('#ffffff', 0, 0, 256, 20); R('#ffffff', 0, 230, 256, 14); x.strokeStyle = '#fff'; x.lineWidth = 6; for (let k = -1; k < 5; k++) { x.beginPath(); x.moveTo(k * 64, 236); x.lineTo(k * 64 + 64, 14); x.moveTo(k * 64 + 64, 236); x.lineTo(k * 64, 14); x.stroke(); x.beginPath(); x.arc(k * 64 + 32, 125, 22, 0, 7); x.stroke(); } R('#ffffff', 0, 0, 7, 256); });
  at('lace', () => { x.clearRect(0, 0, 256, 256); R('#ffffff', 0, 0, 256, 30); x.strokeStyle = x.fillStyle = '#fff'; x.lineWidth = 7; for (let k = 0; k < 4; k++) { const X = k * 64 + 32; x.beginPath(); x.arc(X, 66, 26, 0, 7); x.stroke(); x.beginPath(); x.arc(X, 66, 10, 0, 7); x.fill(); x.beginPath(); x.arc(X - 32, 100, 22, 0, PI); x.stroke(); x.beginPath(); x.moveTo(X - 12, 94); x.lineTo(X, 168); x.lineTo(X + 12, 94); x.fill(); x.beginPath(); x.arc(X, 178, 11, 0, 7); x.fill(); x.beginPath(); x.arc(X - 32, 134, 8, 0, 7); x.fill(); x.fillRect(X - 34, 28, 5, 60); }
    for (const s of [0, 1]) { x.beginPath(); x.moveTo(s * 256, 30); x.lineTo(s ? 176 : 80, 30); x.quadraticCurveTo(s ? 236 : 20, 90, s * 256, 250); x.fill(); x.globalCompositeOperation = 'destination-out'; for (const [a, b, r] of [[26, 56, 14], [16, 104, 9], [58, 46, 9], [9, 150, 6]]) { x.beginPath(); x.arc(s ? 256 - a : a, b, r, 0, 7); x.fill(); } x.globalCompositeOperation = 'source-over'; x.fillStyle = '#fff'; } });
  at('iron', () => { for (let k = 0; k < 256; k++) { const v = Math.round(206 + 46 * Math.sin(k / 256 * PI * 16)); R(`rgb(${v},${v},${v})`, k, 0, 1, 256); } for (let k = 0; k < 60; k++) R(`rgba(120,62,30,${0.05 + hash(k, 4) * 0.13})`, hash(k, 1) * 256, hash(k, 2) * 256, 4 + hash(k, 3) * 10, 20 + hash(k, 5) * 90); R('rgba(0,0,0,.4)', 0, 0, 256, 3); for (let k = 0; k < 8; k++) R('rgba(0,0,0,.35)', k * 32 + 7, 10, 3, 3); });
  at('tiles', () => { for (let r = 0; r < 8; r++) for (let k = 0; k < 8; k++) { const v = 0.82 + hash(k, r) * 0.3, g = x.createLinearGradient(k * 32, 0, k * 32 + 32, 0); const q = (m) => `rgb(${Math.min(255, 225 * v * m | 0)},${Math.min(255, 222 * v * m | 0)},${Math.min(255, 216 * v * m | 0)})`; g.addColorStop(0, q(0.55)); g.addColorStop(0.35, q(1.1)); g.addColorStop(0.7, q(0.95)); g.addColorStop(1, q(0.45)); x.fillStyle = g; x.fillRect(k * 32, r * 32, 32, 32); R('rgba(0,0,0,.42)', k * 32, r * 32 + 27, 32, 5); } });
  at('brick', () => { R('#b8b0a4', 0, 0, 256, 256); for (let r = 0; r < 16; r++) for (let k = -1; k < 8; k++) { const v = 0.78 + hash(k + 9, r) * 0.34; R(`rgb(${168 * v | 0},${98 * v | 0},${70 * v | 0})`, k * 32 + (r % 2 ? 16 : 0) + 1, r * 16 + 1, 30, 13.5); } });
  // a church's lancet window: leaded lights in a stone surround, the wall white round it
  at('lancet', () => { R('#ffffff', 0, 0, 256, 256); const arch = (a, t) => { x.beginPath(); x.moveTo(a, 256 - t); x.lineTo(a, 96); x.quadraticCurveTo(a + 4, 30 + t, 128, t); x.quadraticCurveTo(252 - a, 30 + t, 256 - a, 96); x.lineTo(256 - a, 256 - t); x.closePath(); }; x.fillStyle = '#b9ae9a'; arch(20, 4); x.fill(); x.save(); arch(48, 26); x.clip(); R('#1b2530', 0, 0, 256, 256); const cs = ['#7a2f2a', '#2f5a7a', '#b98a35', '#3f6b4a', '#22303c', '#22303c']; for (let r = 0; r < 12; r++) for (let k = 0; k < 8; k++) { x.fillStyle = cs[Math.floor(hash(k, r + 90) * 6)]; x.fillRect(48 + k * 20, 24 + r * 20, 18, 18); } R('#b9ae9a', 122, 0, 12, 256); x.restore(); });
  at('awning', () => { for (let k = 0; k < 8; k++) R(k % 2 ? '#ffffff' : '#6d6d6d', k * 32, 0, 32, 256); for (let k = 0; k < 256; k += 4) R(`rgba(0,0,0,${0.02 + 0.05 * hash(k, 3)})`, 0, k, 256, 2); });
  at('roller', () => { R('#d9d9d6', 0, 0, 256, 256); for (let k = 0; k < 256; k += 16) { R('rgba(0,0,0,.3)', 0, k, 256, 3); R('rgba(255,255,255,.4)', 0, k + 3, 256, 3); } R('#777', 116, 224, 24, 8); });
  at('wash', () => { x.clearRect(0, 0, 256, 256); R('#cfcfcf', 0, 6, 256, 5); const cs = ['#f4f4f0', '#d9552f', '#f2c33a', '#4a8ec2', '#f4f4f0', '#8a4a86', '#5b9a55']; let X = 6; for (let k = 0; X < 236; k++) { const w = 22 + hash(k, 8) * 30, h = 70 + hash(k, 9) * 120; x.fillStyle = cs[Math.floor(hash(k, 10) * cs.length)]; x.fillRect(X, 10, w, h); if (hash(k, 11) > 0.55) { x.clearRect(X + w * 0.42, 10 + h * 0.45, w * 0.16, h); } R('rgba(0,0,0,.12)', X + w * 0.6, 10, 4, h); X += w + 6; } });
  // painted bays for the far version: one bay wide and one storey high, on a pale wall the vertex colour tints
  const wall = () => { R('#ffffff', 0, 0, 256, 256); R('rgba(0,0,0,.10)', 0, 246, 256, 10); }, glass = (a, b, w, h, cur) => { R('rgba(0,0,0,.28)', a - 4, b - 10, w + 12, 10); R('#2a3238', a, b, w, h); if (cur) { R(cur, a, b, w * 0.2, h); R(cur, a + w * 0.8, b, w * 0.2, h); } R('#f4f2ec', a + w / 2 - 3, b, 6, h); R('#f4f2ec', a, b + h, w, 5); };
  at('fDeco', () => { wall(); R('rgba(255,255,255,1)', 0, 0, 256, 14); R('rgba(0,0,0,.22)', 0, 14, 256, 8); glass(44, 66, 168, 112, '#a8683a'); R('rgba(0,0,0,.18)', 44, 184, 168, 8); });
  at('fSlab', () => { R('#8d9092', 0, 0, 256, 256); R('rgba(0,0,0,.5)', 0, 22, 256, 26); R('#262d32', 26, 44, 204, 170); R('#bfae86', 26, 44, 44, 170); R('#bfae86', 200, 44, 30, 170); R('#e8e6de', 124, 44, 8, 170); R('#ffffff', 0, 0, 256, 24); R('#ffffff', 0, 0, 16, 256); R('#dfe3e4', 0, 150, 256, 8); for (let k = 0; k < 20; k++) R('rgba(235,238,238,.75)', k * 13 + 3, 156, 4, 86); R('#f4f2ec', 0, 240, 256, 16); });
  at('fBrick', () => { x.drawImage(c, CELL.brick[0], CELL.brick[1], 256, 256, 0, 0, 256, 256); R('#f1ede2', 0, 0, 256, 20); glass(40, 64, 176, 110, '#7a7f4c'); R('#f1ede2', 40, 178, 176, 12); });
  at('fHouse', () => { wall(); glass(78, 84, 100, 112, '#cbbfa6'); });
  at('fShop', () => { wall(); R('rgba(0,0,0,.45)', 0, 60, 256, 40); R('#3a3a37', 10, 92, 236, 130); for (let k = 0; k < 15; k++) R(['#b5372a', '#e0b33a', '#3d7a9a', '#e8e2d2', '#4f8a4c'][k % 5], 18 + k * 15, 160 + (k * 7) % 22, 10, 40); R('#8a9296', 124, 92, 8, 130); });
  at('fSide', () => { wall(); glass(100, 80, 56, 74); });
  at('plain', () => R('#ffffff', 0, 0, 256, 256));
  at('gravel', () => { R('#c9c6be', 0, 0, 256, 256); for (let k = 0; k < 2600; k++) { const v = 150 + hash(k, 21) * 90 | 0; R(`rgba(${v},${v},${v - 6},.55)`, hash(k, 22) * 256, hash(k, 23) * 256, 3, 3); } for (let k = 0; k < 7; k++) R('rgba(60,58,54,.12)', hash(k, 24) * 200, hash(k, 25) * 200, 40 + hash(k, 26) * 60, 20 + hash(k, 27) * 40); });
  at('gblock', () => { R('#d8dedd', 0, 0, 256, 256); for (let r = 0; r < 8; r++) for (let k = 0; k < 4; k++) { const v = 96 + hash(k, r + 40) * 74 | 0; R(`rgb(${v},${v + 18},${v + 22})`, k * 64 + 4, r * 32 + 4, 56, 25); R('rgba(255,255,255,.35)', k * 64 + 8, r * 32 + 7, 18, 7); } });
  at('mosaic', () => { for (let r = 0; r < 16; r++) for (let k = 0; k < 16; k++) { const v = 170 + hash(k, r + 70) * 85 | 0; R(`rgb(${v},${v},${v})`, k * 16, r * 16, 15, 15); } });
  at('fStoep', () => { wall(); R('rgba(0,0,0,.5)', 0, 0, 256, 40); R('#b9b4a6', 0, 40, 256, 216); glass(24, 84, 74, 110, '#cbbfa6'); R('#7a2f22', 156, 78, 64, 150); R('#ffffff', 0, 0, 10, 256); R('rgba(255,255,255,.9)', 0, 34, 256, 16); });
  at('small', () => { room(); R('rgba(215,220,220,.55)', 0, 0, 256, 256); frame('#ece9e0', 26, [], [128]); });
  // sign boards: 4 columns of 512 x 64
  const SIGN = {}, styles = [['#0f1f3d', '#f4d35e'], ['#8f1d1d', '#fff6e0'], ['#f3ecd8', '#1d2a44'], ['#1d5a3c', '#fdf6dd'], ['#e07b1a', '#2a1408'], ['#1f1f1f', '#ffffff'], ['#f2c12e', '#8a1212'], ['#2b6d8f', '#ffffff']];
  labels.slice(0, 64).forEach((t, i) => { const X = (i % 4) * 512, Y = 1024 + (i >> 2) * 64, flat = FLATS.includes(t) || /MANSIONS|HOUSE|CARIBBEAN|HORIZONS|BLACKROCK|PARK LANE|HIRLEIGH/.test(t), [bg, fg] = flat ? ['#efeadd', '#23303c'] : /SCHOOL|POLICE/.test(t) ? ['#1d3f7a', '#ffffff'] : /BIOSCOPE/.test(t) ? ['#a3151d', '#ffe9a8'] : styles[i % styles.length];
    R(bg, X, Y, 512, 64); if (!flat) { x.strokeStyle = fg; x.lineWidth = 3; x.strokeRect(X + 5, Y + 5, 502, 54); } let fs = 44; const F = () => { x.font = `${flat ? 'normal' : 'bold'} ${fs}px ${flat ? 'Georgia, serif' : i % 3 ? 'Futura, "Trebuchet MS", sans-serif' : '"Brush Script MT", "Segoe Script", cursive'}`; }; F(); while (x.measureText(t).width > 470 && fs > 16) { fs -= 2; F(); } x.fillStyle = fg; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(t, X + 256, Y + 34); SIGN[t] = [X + 1, Y + 1, 510, 62]; });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.flipY = false; t.anisotropy = 4; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.userData = { SIGN }; return t;
}

// ---------------------------------------------------------------- the material: Lambert, reading either the plaster photo or a repeating cell of the sheet
function material(THREE, map, render, sun) {
  const m = new THREE.MeshLambertMaterial({ map, vertexColors: true });
  m.onBeforeCompile = sh => {
    sh.uniforms.uRender = { value: render }; sh.uniforms.uSunW = { value: new THREE.Vector3(...sun).normalize() };
    sh.vertexShader = 'attribute vec4 cell; attribute float gloss; varying vec4 vCell; varying float vGloss; varying vec3 vWN, vWP;\n' + sh.vertexShader.replace('#include <uv_vertex>', '#include <uv_vertex>\n vCell = cell; vGloss = gloss; vWN = normal; vWP = position; vMapUv = uv;');
    sh.fragmentShader = 'uniform sampler2D uRender; uniform vec3 uSunW; varying vec4 vCell; varying float vGloss; varying vec3 vWN, vWP;\n' + sh.fragmentShader
      .replace('#include <map_fragment>', `
        vec3 tint = vColor * vColor; vec2 dx = dFdx(vMapUv), dy = dFdy(vMapUv); vec3 shine = vec3(0.0);
        if (vCell.z < 0.001) { vec3 pl = textureGrad(uRender, vMapUv / 130.0, dx / 130.0, dy / 130.0).rgb; diffuseColor.rgb = tint * mix(vec3(1.0), pl * 1.75, 0.26); }
        else {
          vec2 sz = vCell.zw; dx *= sz; dy *= sz; float L = max(length(dx), length(dy)) * ${SZ}.0, k = min(1.0, 14.0 / max(L, 0.001)), e = clamp(0.5 * L, 0.5, 7.0);
          vec2 f = fract(vMapUv) * sz; f = clamp(f, vec2(e / ${SZ}.0), sz - e / ${SZ}.0); vec4 q = textureGrad(map, vCell.xy + f, dx * k, dy * k);
          if (q.a < 0.4) discard; diffuseColor.rgb = q.rgb * tint;
          if (vGloss > 0.5) { float lum = dot(q.rgb, vec3(0.33)), g = smoothstep(0.42, 0.08, lum); vec3 V = normalize(cameraPosition - vWP), n = normalize(vWN), r = reflect(-V, n);
            float fr = 0.10 + 0.7 * pow(1.0 - max(dot(n, V), 0.0), 3.0); shine = g * (fr * mix(vec3(0.42, 0.56, 0.74), vec3(0.10, 0.27, 0.62), clamp(r.y * 1.6 + 0.1, 0.0, 1.0)) + vec3(1.0, 0.93, 0.8) * pow(max(dot(r, uSunW), 0.0), 90.0) * 2.5); }
        }`)
      .replace('#include <color_fragment>', '').replace('#include <opaque_fragment>', 'outgoingLight += shine;\n#include <opaque_fragment>');
  };
  return m;
}

// ---------------------------------------------------------------- collects indexed quads
class Quads {
  constructor() { this.p = []; this.n = []; this.t = []; this.l = []; this.c = []; this.g = []; this.i = []; }
  // four corners (anticlockwise from outside), uv for each, cell, colour [r, g, b] 0..1 (square-root coded), colour of the lower two corners
  quad(a, b, c, d, uv, cell, col, low = col, gloss = 0) {
    // (which way it faces from its diagonals: two corners may be the same point, as in the wedges of a round balcony)
    const ux = c[0] - a[0], uy = c[1] - a[1], uz = c[2] - a[2], vx = d[0] - b[0], vy = d[1] - b[1], vz = d[2] - b[2]; let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const l = Math.hypot(nx, ny, nz) || 1;
    const k = this.p.length / 3; this.p.push(...a, ...b, ...c, ...d); nx = nx / l * 127; ny = ny / l * 127; nz = nz / l * 127;
    for (let j = 0; j < 4; j++) { this.n.push(nx, ny, nz); this.t.push(uv[j][0], uv[j][1]); this.l.push(cell[0], cell[1], cell[2], cell[3]); const q = j < 2 ? low : col; this.c.push(q[0] * 255, q[1] * 255, q[2] * 255); this.g.push(gloss); }
    this.i.push(k, k + 1, k + 2, k, k + 2, k + 3);
  }
  smooth(k, ns) { const o = this.n.length - 12; for (let j = 0; j < 4; j++) for (let e = 0; e < 3; e++) this.n[o + j * 3 + e] = ns[j][e] * 127; }
  geo(THREE) {
    const g = new THREE.BufferGeometry(), n = this.p.length / 3;
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(this.p), 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(this.n), 3, true)); g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(this.t), 2));
    g.setAttribute('cell', new THREE.BufferAttribute(new Uint16Array(this.l.map(v => Math.round(v / SZ * 65535))), 4, true)); g.setAttribute('color', new THREE.BufferAttribute(new Uint8Array(this.c), 3, true)); g.setAttribute('gloss', new THREE.BufferAttribute(new Uint8Array(this.g), 1));
    g.setIndex(new THREE.BufferAttribute(n < 65536 ? new Uint16Array(this.i) : new Uint32Array(this.i), 1)); g.computeBoundingSphere(); return g;
  }
}

export function buildCapeTown({ THREE, list, hash, tex, scene, sunDir, nearRoad, onMain, FAR_CULL }) {
  const sq = h => { const c = new THREE.Color(h); return [Math.sqrt(c.r), Math.sqrt(c.g), Math.sqrt(c.b)]; }, dim = (c, k) => c.map(v => Math.min(1, v * k)), W1 = [1, 1, 1];
  const labels = [...new Set(list.map(h => h.b.label).filter(Boolean)), ...GENERIC, ...FLATS], map = sheet(THREE, hash, labels), SIGN = map.userData.SIGN, mat = material(THREE, map, tex.render, sunDir);
  const WALLS = ['#f6f3ea', '#f3ecd9', '#f7f5f0', '#f0dfca', '#e9ddc0', '#dfe6dc', '#f1d9cf', '#dbe4ea', '#f4efe2'].map(sq), HOUSE = ['#f5f2ea', '#efe3c8', '#e3c9a8', '#d9dfce', '#efd3c6', '#d5dde2', '#f3e2a9', '#f7f4ee'].map(sq);
  const ROOF = ['#8e2f22', '#a5402b', '#7b8288', '#4c6b52', '#9aa0a3', '#6d2a22', '#b7bbb9'].map(sq), PANEL = ['#3f86a8', '#d9772c', '#e2b53a', '#5f8f6a', '#c14a35', '#efece2', '#8fb3c0'].map(sq), DOOR = ['#7a1f1a', '#1f4a6b', '#1f5a3a', '#26282b', '#8a5a2a', '#c9a23a'].map(sq);
  const TRIM = sq('#fbf9f2'), GREY = sq('#9a9a95'), DARK = sq('#4a4d4f'), CONC = sq('#bdb8ab'), RAIL = [sq('#f4f4f0'), sq('#2f3a40'), sq('#9fc0c8'), sq('#e9e4d4')], POT = sq('#b0552f');

  function make(Q, H, near) {
    const { b, L, D, nx, nz, base, lo } = H, h = k => hash(Math.round(b.x) + k * 7, Math.round(b.y) - k * 13), C = [b.x, b.y], lev = b.levels, shr = near ? 0 : INSET;
    // the four walls: k 0 the street front, then to its right, the back, the left. P(s, y, o): along the wall, up, out from it
    const faces = [0, 1, 2, 3].map(k => { const n = k === 0 ? [nx, nz] : k === 1 ? [nz, -nx] : k === 2 ? [-nx, -nz] : [-nz, nx], t = [n[1], -n[0]], len = (k % 2 ? D : L), dep = (k % 2 ? L : D), X = C[0] + n[0] * dep / 2 - t[0] * len / 2, Z = C[1] + n[1] * dep / 2 - t[1] * len / 2; return { k, n, t, len: len, P: (s, y, o = 0) => [X + t[0] * s + n[0] * (o - shr), base + y, Z + t[1] * s + n[1] * (o - shr)] }; });
    const front = faces[0], [ffL, ffD] = [front.len, faces[1].len], lowY = lo - base - 4;
    const uvq = (u0, v0, u1, v1) => [[u0, v1], [u1, v1], [u1, v0], [u0, v0]], full = uvq(0, 0, 1, 1);
    const Pl = (F, s0, s1, y0, y1, o, col, low, o2 = o) => { if (s1 - s0 < 0.05 || y1 - y0 < 0.05) return; Q.quad(F.P(s0, y0, o), F.P(s1, y0, o), F.P(s1, y1, o2), F.P(s0, y1, o2), uvq(s0, -y1, s1, -y0), PLASTER, col, low || col); };
    const Cell = (F, s0, s1, y0, y1, o, cell, col = W1, rep = null, gloss = 0, o2 = o, low = col) => Q.quad(F.P(s0, y0, o), F.P(s1, y0, o), F.P(s1, y1, o2), F.P(s0, y1, o2), rep ? uvq(0, 0, rep[0], rep[1]) : full, CELL[cell] || cell, col, low, gloss);
    // a box standing out from a wall: front, sides, top and bottom
    const Box = (F, s0, s1, y0, y1, o0, o1, col, { cell = PLASTER, top = true, bottom = false, sides = true, rep = null, topc = col } = {}) => {
      const uv = (w, hh) => cell === PLASTER ? uvq(0, 0, w, hh) : rep ? uvq(0, 0, w / rep, hh / rep) : full, P = F.P;
      Q.quad(P(s0, y0, o1), P(s1, y0, o1), P(s1, y1, o1), P(s0, y1, o1), uv(s1 - s0, y1 - y0), cell, col);
      if (sides) { Q.quad(P(s0, y0, o0), P(s0, y0, o1), P(s0, y1, o1), P(s0, y1, o0), uv(o1 - o0, y1 - y0), cell, col); Q.quad(P(s1, y0, o1), P(s1, y0, o0), P(s1, y1, o0), P(s1, y1, o1), uv(o1 - o0, y1 - y0), cell, col); }
      if (top) Q.quad(P(s0, y1, o1), P(s1, y1, o1), P(s1, y1, o0), P(s0, y1, o0), uv(s1 - s0, o1 - o0), cell, topc); if (bottom) Q.quad(P(s0, y0, o0), P(s1, y0, o0), P(s1, y0, o1), P(s0, y0, o1), uv(s1 - s0, o1 - o0), cell, dim(col, 0.8));
    };
    // a storey of wall with openings [{ s0, s1, h0, h1, cell, r (how deep), col, gloss, sill }], in one strip of heights
    const Row = (F, a, z, y0, y1, holes, col, { low = col, cell = PLASTER, o = 0 } = {}) => {
      const W = (s0, s1, h0, h1, lw) => cell === PLASTER ? Pl(F, s0, s1, h0, h1, o, col, lw) : s1 - s0 > 0.05 && h1 - h0 > 0.05 && Q.quad(F.P(s0, h0, o), F.P(s1, h0, o), F.P(s1, h1, o), F.P(s0, h1, o), uvq(s0 / 32, -h1 / 32, s1 / 32, -h0 / 32), CELL[cell], col, lw || col);
      if (!holes.length) return W(a, z, y0, y1, low);
      const h0 = Math.min(...holes.map(e => e.h0)), h1 = Math.max(...holes.map(e => e.h1)); W(a, z, y0, h0, low); W(a, z, h1, y1); let s = a;
      for (const e of holes) {
        W(s, e.s0, h0, h1); s = e.s1; W(e.s0, e.s1, h0, e.h0); W(e.s0, e.s1, e.h1, h1); const r = e.r ?? 5, P = F.P, sh = dim(col, 0.72), rv = uvq(0, 0, r, e.h1 - e.h0);
        Q.quad(P(e.s0, e.h0, o), P(e.s0, e.h0, o - r), P(e.s0, e.h1, o - r), P(e.s0, e.h1, o), rv, PLASTER, sh); Q.quad(P(e.s1, e.h0, o - r), P(e.s1, e.h0, o), P(e.s1, e.h1, o), P(e.s1, e.h1, o - r), rv, PLASTER, sh);
        Q.quad(P(e.s0, e.h1, o - r), P(e.s1, e.h1, o - r), P(e.s1, e.h1, o), P(e.s0, e.h1, o), uvq(0, 0, e.s1 - e.s0, r), PLASTER, dim(col, 0.55)); if (e.h0 > y0 + 0.5) Q.quad(P(e.s0, e.h0, o), P(e.s1, e.h0, o), P(e.s1, e.h0, o - r), P(e.s0, e.h0, o - r), uvq(0, 0, e.s1 - e.s0, r), PLASTER, dim(col, 0.95));
        Cell(F, e.s0, e.s1, e.h0, e.h1, o - r, e.cell, e.col || W1, e.rep || null, e.gloss ?? 1);
        if (e.sill) Box(F, e.s0 - 2, e.s1 + 2, e.h0 - 2.4, e.h0, o, o + 1.8, TRIM, { bottom: true });
      }
      W(s, z, h0, h1);
    };
    // a hipped or gabled roof over the whole footprint; eaves ov out. rises along the shorter side
    const Roof = (y, rise, ov, hip, cell, col, wallCol) => {
      const F = L >= D ? front : faces[1], n = F.len, d = L >= D ? ffD : ffL, e = hip ? Math.min(n / 2, d / 2) * 0.92 : 0, P = F.P, m = -d / 2 + shr, sl = Math.hypot(d / 2 + ov, rise), y0 = y - rise * ov / (d / 2), rp = cell === 'tiles' ? 44 : 60, r2 = cell === 'tiles' ? 44 : 120;
      const oh = hip ? ov : 5, A = P(-oh, y0, ov), B = P(n + oh, y0, ov), Cc = P(n - e + (hip ? 0 : oh), y + rise, m), Dd = P(e - (hip ? 0 : oh), y + rise, m), m2 = 2 * m - ov, A2 = P(n + oh, y0, m2), B2 = P(-oh, y0, m2), lw = dim(col, 0.9);
      const u = s => s / rp, vv = sl / r2; Q.quad(A, B, Cc, Dd, [[u(-oh), vv], [u(n + oh), vv], [u(n - e), 0], [u(e), 0]], CELL[cell], col, lw); Q.quad(A2, B2, Dd, Cc, [[u(n + oh), vv], [u(-oh), vv], [u(e), 0], [u(n - e), 0]], CELL[cell], col, lw);
      if (hip) { const w = d + 2 * ov, v2 = Math.hypot(e + ov, rise) / r2; Q.quad(B, A2, Cc, Cc, [[0, v2], [u(w), v2], [u(w / 2), 0], [u(w / 2), 0]], CELL[cell], col, lw); Q.quad(B2, A, Dd, Dd, [[0, v2], [u(w), v2], [u(w / 2), 0], [u(w / 2), 0]], CELL[cell], col, lw); }
      else for (const [s, f] of [[0, 1], [n, 0]]) { const a = P(s, y, f ? 2 * m : 0), c = P(s, y, f ? 0 : 2 * m), t = P(s, y + rise, m); Q.quad(a, c, t, t, uvq(0, 0, d, rise), PLASTER, wallCol); }
      if (near) { const eave = (a, b2) => { const dn = p => [p[0], p[1] - 3, p[2]]; Q.quad(dn(a), dn(b2), b2, a, uvq(0, 0, 1, 1), CELL.plain, TRIM); }; eave(A, B); eave(A2, B2); if (hip) { eave(B, A2); eave(B2, A); } }
    };
    const flatRoof = (y, col, par, wallCol) => {   // gravel inside a parapet
      const P = front.P, q = (s0, s1, o0, o1, yy, cc, cell, r) => Q.quad(P(s0, yy, o1), P(s1, yy, o1), P(s1, yy, o0), P(s0, yy, o0), uvq(0, 0, (s1 - s0) / r, (o1 - o0) / r), CELL[cell], cc), t = 5, d = -ffD + 2 * shr;
      q(0, ffL, d, 0, y, col, 'gravel', 90); if (!par) return;
      for (const F of faces) { const n = F.len; Q.quad(F.P(0, y + par, 0), F.P(n, y + par, 0), F.P(n - t, y + par, -t), F.P(t, y + par, -t), uvq(0, 0, n / 60, 0.1), CELL.plain, TRIM); if (near) Q.quad(F.P(n - t, y, -t), F.P(t, y, -t), F.P(t, y + par, -t), F.P(n - t, y + par, -t), uvq(0, 0, n, par), PLASTER, dim(wallCol, 0.86)); }
    };
    const fit = (len, w) => Math.max(1, Math.round(len / w));
    const roofBits = (y, par, wc) => {   // lift motor room, water tank, washing lines, vents
      const P = front.P, cx = ffL * (0.35 + 0.3 * h(31)), w = Math.min(46, ffL * 0.3), d0 = -ffD * 0.62, d1 = -ffD * 0.32; Box(front, cx - w / 2, cx + w / 2, y, y + 30, d0, d1, wc, { topc: GREY }); { const B = { P: (s, yy, o) => P(cx - w / 2 + (w - s), yy, d0 - o) }; Pl(B, 0, w, y, y + 30, 0, dim(wc, 0.9)); }
      if (!near) return; const tx = cx > ffL / 2 ? cx - w / 2 - 34 : cx + w / 2 + 34; if (tx > 16 && tx < ffL - 16) { const r = 9, n = 10, oy = -ffD * 0.45, ring = (yy, rr) => { const o = []; for (let k = 0; k <= n; k++) { const a = -k / n * 2 * PI; o.push(P(tx + Math.cos(a) * rr, yy, oy + Math.sin(a) * rr)); } return o; }, a = ring(y + 9, r), c2 = ring(y + 29, r), t = ring(y + 33, 1); for (let k = 0; k < n; k++) { Q.quad(a[k + 1], a[k], c2[k], c2[k + 1], full, CELL.iron, GREY); Q.quad(c2[k + 1], c2[k], t[k], t[k + 1], full, CELL.plain, GREY); } for (const [e, f] of [[-6, -6], [6, -6], [-6, 6], [6, 6]]) Box(front, tx + e - 1, tx + e + 1, y, y + 10, oy + f - 1, oy + f + 1, DARK, { cell: CELL.plain }); }
      if (h(33) > 0.35) for (let k = 0; k < 2; k++) { const s0 = ffL * 0.12, s1 = Math.min(ffL * 0.88, s0 + 90), o = -ffD * (0.72 + k * 0.1); for (const s of [s0, s1]) Box(front, s - 0.8, s + 0.8, y, y + 27, o - 0.8, o + 0.8, GREY, { cell: CELL.plain }); const r = Math.max(1, Math.round((s1 - s0) / 45)); Cell(front, s0, s1, y + 2, y + 26, o, 'wash', W1, [r, 1]); Q.quad(P(s1, y + 2, o - 0.2), P(s0, y + 2, o - 0.2), P(s0, y + 26, o - 0.2), P(s1, y + 26, o - 0.2), uvq(0, 0, r, 1), CELL.wash, dim(W1, 0.8)); }
    };
    const plinth = c => { for (const F of faces) Pl(F, 0, F.len, lowY, 0, near ? 1 : 0, dim(c, 0.72), dim(c, 0.5)); };
    const sign = (F, t, mid, y, w, o, hh = w / 8) => SIGN[t] && Cell(F, mid - w / 2, mid + w / 2, y, y + hh, o, SIGN[t]);

    // ---- what is it?
    const area = L * D, main = H.main, shop = !b.church && !b.shed && (/CAF|BOTTLE|FISH|BARBER|RECORD|BUTCH|SURF|BIOSCOPE|HOTEL|GARAGE/.test(b.label || '') || (main && lev >= 1 && L > 70));
    const wc = (lev >= 3 ? WALLS : HOUSE)[Math.floor(h(1) * (lev >= 3 ? WALLS : HOUSE).length)], low = dim(wc, 0.8);

    // ---- churches: tall lancet windows between buttresses, a steep roof, a tower with a spire at the street end
    if (b.church) {
      const y = 78, rise = Math.min(58, Math.min(L, D) * 0.55), stone = sq('#cbbd9f'), rf = [sq('#6b6f76'), POT, sq('#7a4a3a')][Math.floor(h(2) * 3)], cw = sq('#f1e8d6'); plinth(stone);
      for (const F of faces) { const gab = (L >= D) === (F.k % 2 === 1), n = fit(F.len, 46), w = F.len / n; if (!near) { Cell(F, 0, F.len, 0, y, 0, 'lancet', cw, [n, 1]); continue; }
        if (gab) { const c = F.len / 2, hs = [{ s0: c * 0.42 - 9, s1: c * 0.42 + 9, h0: 18, h1: 58, cell: 'lancet', r: 0.6, col: cw }]; if (F !== front && F.k === 1) hs.push({ s0: c - 15, s1: c + 15, h0: 0.6, h1: 40, cell: 'door', r: 6, col: DOOR[4], gloss: 0 }); hs.push({ s0: c * 1.58 - 9, s1: c * 1.58 + 9, h0: 18, h1: 58, cell: 'lancet', r: 0.6, col: cw }); Row(F, 0, F.len, 0, y, hs, cw, { low: dim(cw, 0.8) }); Cell(F, c - 14, c + 14, y - 12, y + 26, 0.8, 'lancet', cw); }
        else { Row(F, 0, F.len, 0, y, Array.from({ length: n }, (_, k) => ({ s0: (k + 0.5) * w - 10, s1: (k + 0.5) * w + 10, h0: 18, h1: 64, cell: 'lancet', r: 0.6, col: cw })), cw, { low: dim(cw, 0.8) }); for (let k = 0; k <= n; k++) { const s = clamp(k * w, 3, F.len - 3); Box(F, s - 3, s + 3, lowY, y - 18, 0, 9, stone); const P = F.P; Q.quad(P(s - 3, y - 18, 9), P(s + 3, y - 18, 9), P(s + 3, y - 6, 0), P(s - 3, y - 6, 0), full, CELL.plain, stone); } } }
      Roof(y, rise, 5, false, 'tiles', rf, cw);
      { const F = front, tw = 44, s0 = L * 0.12, o1 = 6, o0 = o1 - tw, ty = y + rise + 34, T = [F, null]; const tf = [[F.P(s0, 0, o1), F.P(s0 + tw, 0, o1)], [F.P(s0 + tw, 0, o1), F.P(s0 + tw, 0, o0)], [F.P(s0 + tw, 0, o0), F.P(s0, 0, o0)], [F.P(s0, 0, o0), F.P(s0, 0, o1)]], up = (p, v) => [p[0], base + v, p[2]], mid = F.P(s0 + tw / 2, 0, (o0 + o1) / 2);
        for (const [a, c] of tf) { const porch = a === tf[0][0]; /* the way in is through the foot of the tower */ Q.quad(up(a, lowY), up(c, lowY), up(c, ty), up(a, ty), uvq(0, 0, tw, ty), PLASTER, cw, stone); if (porch && near) { Box(F, s0 + 8, s0 + 36, lowY, 1.2, o1, o1 + 8, stone); Box(F, s0 + 10.6, s0 + 33.4, 0, 45, o1, o1 + 1.6, stone); Cell(F, s0 + 13, s0 + 31, 1, 42, o1 + 1.8, 'door', DOOR[4], [1, 1]); } const ip = (v, hh) => [lerp(a[0], c[0], v), base + hh, lerp(a[2], c[2], v)], nn = [c[2] - a[2], -(c[0] - a[0])], l = Math.hypot(...nn), pf = p => [p[0] - nn[0] / l * 0.6, p[1], p[2] - nn[1] / l * 0.6]; for (const [v0, h0, h1] of porch ? [[0.3, ty - 44, ty - 8], [0.33, 62, 92]] : [[0.3, ty - 44, ty - 8], [0.34, 24, 56]]) Q.quad(pf(ip(v0, h0)), pf(ip(1 - v0, h0)), pf(ip(1 - v0, h1)), pf(ip(v0, h1)), full, CELL.lancet, cw, cw, 1);
          const e = 4, out = (p, v) => { const dx = p[0] - mid[0], dz = p[2] - mid[2]; return [p[0] + dx * e / tw * 1.5, base + v, p[2] + dz * e / tw * 1.5]; }; Q.quad(out(a, ty), out(c, ty), up(mid, ty + 84), up(mid, ty + 84), [[0, 1], [1, 1], [0.5, 0], [0.5, 0]], CELL.iron, rf); Q.quad(out(a, ty - 4), out(c, ty - 4), out(c, ty), out(a, ty), full, CELL.plain, stone); }
        if (near) { const B = { P: (s, v, o) => { const q = F.P(s0 + tw / 2 + s, v, (o0 + o1) / 2 + o); return q; } }; Box(B, -0.7, 0.7, ty + 82, ty + 100, -0.7, 0.7, DARK, { cell: CELL.plain }); Box(B, -4, 4, ty + 92, ty + 93.6, -0.7, 0.7, DARK, { cell: CELL.plain }); } }
      if (near && b.label) sign(front, b.label, L * 0.12 + 22, 52, 41, 8, 6.4); return;
    }

    // ---- garages and sheds
    if (b.shed || (lev === 1 && area < 5200 && !H.street)) {
      const y = 34; plinth(CONC); for (const F of faces) { if (F.k === 0 && near && b.shed) Row(F, 0, F.len, 0, y, [{ s0: F.len * 0.14, s1: F.len * 0.86, h0: 0, h1: 28, cell: 'roller', r: 3, gloss: 0, col: PANEL[Math.floor(h(3) * 7)] }], wc, { low }); else Pl(F, 0, F.len, 0, y, 0, wc, low); } if (h(4) > 0.4) Roof(y, Math.min(L, D) * 0.2, 4, false, 'iron', ROOF[Math.floor(h(2) * 7)], wc); else flatRoof(y, GREY, 4, wc); return;
    }

    // ---- shopfronts: the ground floor of Main Road, under a canopy or striped awnings
    const shopFloor = y1 => {
      const F = front, n = fit(L, 96), w = L / n; if (!near) { Cell(F, 0, L, 0, y1, 0, 'fShop', wc, [n * 2, 1]); return; }
      const holes = [], tile = PANEL[Math.floor(h(5) * 7)];
      for (let k = 0; k < n; k++) { const a = k * w, dr = h(40 + k) > 0.5; const s0 = a + 6, s1 = a + w - 6, d = 20, m = dr ? s0 : s1 - d; holes.push(...(dr ? [{ s0: m, s1: m + d, h0: 1, h1: 33, cell: 'lobby', r: 9 }, { s0: m + d + 2.5, s1, h0: 7, h1: 33, cell: k % 2 ? 'shopA' : 'shopB', r: 3, rep: [Math.max(1, Math.round((s1 - s0 - d) / 46)), 1] }] : [{ s0, s1: m - 2.5, h0: 7, h1: 33, cell: k % 2 ? 'shopB' : 'shopA', r: 3, rep: [Math.max(1, Math.round((s1 - s0 - d) / 46)), 1] }, { s0: m, s1: m + d, h0: 1, h1: 33, cell: 'lobby', r: 9 }])); }
      Row(F, 0, L, 0, y1, holes, wc, { low }); for (const e of holes) if (e.h0 > 2) Cell(F, e.s0, e.s1, 0, 7, 0.4, 'mosaic', tile, [(e.s1 - e.s0) / 16, 0.45]);
      const canopy = h(6) > 0.55 && L > 100; if (canopy) { Box(F, 0, L, 38, 41.5, 0, 24, TRIM, { bottom: true, topc: GREY }); Cell(F, 0, L, 38.3, 41, 24.2, 'plain', PANEL[Math.floor(h(7) * 6)]); for (let k = 0; k <= n; k++) Box(F, clamp(k * w - 0.7, 1, L - 2.4), clamp(k * w - 0.7, 1, L - 2.4) + 1.4, 0, 38, 21, 22.4, TRIM, { cell: CELL.plain, top: false }); }
      for (let k = 0; k < n; k++) {
        const a = k * w, name = k === (n >> 1) && b.label ? b.label : GENERIC[Math.floor(h(50 + k) * GENERIC.length)], sw = Math.min(w - 10, 96); sign(F, name, a + w / 2, canopy ? 42 : 35, sw, canopy ? 24 : 1.6, canopy ? 11 : Math.min(8, sw / 8));
        if (!canopy && h(60 + k) > 0.2) { const c = PANEL[Math.floor(h(70 + k) * 7)], s0 = a + 5, s1 = a + w - 5, r = [Math.round((s1 - s0) / 24), 1], y0 = 27, yt = 35, o = 21; Q.quad(F.P(s0, y0, o), F.P(s1, y0, o), F.P(s1, yt, 0.6), F.P(s0, yt, 0.6), uvq(0, 0, ...r), CELL.awning, c); Q.quad(F.P(s1, y0 - 0.2, o), F.P(s0, y0 - 0.2, o), F.P(s0, yt - 0.2, 0.6), F.P(s1, yt - 0.2, 0.6), uvq(0, 0, ...r), CELL.awning, dim(c, 0.62)); Cell(F, s0, s1, y0 - 4, y0, o, 'awning', c, r); for (const s of [s0, s1]) { const p = [F.P(s, y0, 0.6), F.P(s, y0, o), F.P(s, yt, 0.6)]; s === s0 ? Q.quad(p[0], p[1], p[2], p[2], uvq(0, 0, 1, 0.5), CELL.awning, dim(c, 0.8)) : Q.quad(p[1], p[0], p[2], p[2], uvq(0, 0, 1, 0.5), CELL.awning, dim(c, 0.8)); } }
      }
    };

    // ---- blocks of flats
    if (lev >= 3) {
      const st = lev >= 6 ? (h(8) < 0.9 ? 'slab' : 'brick') : lev >= 4 ? (h(8) < 0.48 ? 'deco' : h(8) < 0.87 ? 'slab' : 'brick') : h(8) < 0.7 ? 'deco' : h(8) < 0.88 ? 'slab' : 'brick', top = lev * FL, par = st === 'deco' ? 11 : 7, rail = RAIL[Math.floor(h(9) * 4)], pan = PANEL[Math.floor(h(10) * 7)], bk = W1;
      plinth(CONC); const nm = b.label && SIGN[b.label] && !shop ? b.label : FLATS[Math.floor(h(11) * FLATS.length)];
      const cellF = { deco: 'fDeco', slab: 'fSlab', brick: 'fBrick' }[st], bw = { deco: 62, slab: 66, brick: 64 }[st], y0 = shop ? FL : 0;
      if (shop) shopFloor(FL);
      if (!near) { for (const F of faces) { const side = F.k % 2, n = fit(F.len, side ? 74 : bw), c = side ? (st === 'brick' ? 'fBrick' : 'fSide') : F.k === 2 && st === 'slab' ? 'fDeco' : cellF, y = F.k ? 0 : y0; Cell(F, 0, F.len, y, top, 0, c, c === 'fBrick' ? bk : wc, [n, Math.round((top - y) / FL)]); Pl(F, 0, F.len, top, top + par, 0, wc); } flatRoof(top, GREY, par, wc); roofBits(top, par, wc); return; }
      const wallCell = st === 'brick' ? 'brick' : PLASTER, wcol = st === 'brick' ? bk : wc;
      // the front
      const F = front, nb = fit(L, bw), w = L / nb, stair = nb >= 3 ? nb >> 1 : -1;
      for (let lv = shop ? 1 : 0; lv < lev; lv++) {
        const y = lv * FL, holes = [];
        for (let k = 0; k < nb; k++) {
          const a = k * w, c = a + w / 2, q = h(100 + k * 3 + lv * 17), curtain = q < 0.4 ? 'win' : q < 0.72 ? 'nets' : 'blind';
          if (k === stair) { if (lv === 0) holes.push({ s0: c - 17, s1: c + 17, h0: y + 0.6, h1: y + 34, cell: 'lobby', r: 7 }); continue; }
          if (st === 'slab') holes.push({ s0: a + 8, s1: a + w - 8, h0: y + 1, h1: y + 34, cell: q < 0.5 ? 'slide' : 'slide2', r: 3 });
          else if (st === 'deco' && (k === stair - 1 || k === stair + 1 || nb < 3)) holes.push({ s0: c - 17, s1: c + 17, h0: y + 1, h1: y + 33, cell: q < 0.5 ? 'slide' : 'slide2', r: 4 });
          else holes.push({ s0: c - w * 0.3, s1: c + w * 0.3, h0: y + 13, h1: y + 33, cell: curtain, r: 4, sill: true });
        }
        Row(F, 0, L, y, y + FL, holes, wcol, { cell: wallCell, low: lv ? wcol : dim(wcol, 0.82) });
        // balconies
        if (lv > 0 || st === 'slab') for (let k = 0; k < nb; k++) {
          if (k === stair) continue; const a = k * w, c = a + w / 2;
          if (st === 'slab') { const o = 19, s0 = a + 1, s1 = a + w - 1; if (lv) Box(F, k ? a : 0, a + w, y - 3.4, y, 0, o, wc, { bottom: true, sides: k === 0 || k === nb - 1 || k === stair + 1 || k === stair - 1, topc: CONC });
            if (h(120 + k) < 0.45 || lv === 0) { Cell(F, s0, s1, y, y + 16.5, o - 0.6, h(12) > 0.5 ? 'bars' : 'wire', rail, [Math.round(w / 22), 1]); Cell({ P: (s, yy, oo) => F.P(s1 + s0 - s, yy, oo) }, s0, s1, y, y + 16.5, o - 0.9, h(12) > 0.5 ? 'bars' : 'wire', dim(rail, 0.7), [Math.round(w / 22), 1]); } else Box(F, s0, s1, y + 1, y + 15.5, o - 1.6, o - 0.2, h(13) > 0.4 ? pan : wc, { cell: CELL.plain, top: true });
            Box(F, s0, s1, y + 16.4, y + 17.8, o - 1.6, o - 0.1, rail, { cell: CELL.plain });
            Box(F, a - 1.3, a + 1.3, y - (lv ? 3.4 : 0), y + FL - 3.4, 0, o - 0.4, wc, { top: false }); if (k === nb - 1) Box(F, a + w - 2.6, a + w, y - (lv ? 3.4 : 0), y + FL - 3.4, 0, o - 0.4, wc, { top: false }); }
          else if (st === 'deco' && (k === stair - 1 || k === stair + 1 || nb < 3)) {   // a rounded, solid-fronted balcony with a rail along the top
            const s0 = a + 6, s1 = a + w - 6, o = 18, r = 13, ps = [[s0, 0], [s0, o - r]]; for (let j = 1; j <= 4; j++) { const t = j / 4 * PI / 2; ps.push([s0 + r - Math.cos(t) * r, o - r + Math.sin(t) * r]); } for (const [e, f] of ps.slice().reverse()) ps.push([s1 + s0 - e, f]);
            for (let j = 0; j + 1 < ps.length; j++) { const [e, f] = ps[j], [g, i] = ps[j + 1], u0 = e + f, u1 = g + i; Q.quad(F.P(e, y - 4, f), F.P(g, y - 4, i), F.P(g, y + 11, i), F.P(e, y + 11, f), uvq(u0, 0, u1, 15), PLASTER, wc); Q.quad(F.P(g, y, i), F.P(e, y, f), F.P(e, y + 11, f), F.P(g, y + 11, i), uvq(u0, 0, u1, 11), PLASTER, dim(wc, 0.75)); Q.quad(F.P(e, y + 14.6, f), F.P(g, y + 14.6, i), F.P(g, y + 16, i), F.P(e, y + 16, f), full, CELL.plain, rail);
              const m = (s0 + s1) / 2; Q.quad(F.P(m, y - 4, 0), F.P(g, y - 4, i), F.P(e, y - 4, f), F.P(m, y - 4, 0), full, CELL.plain, dim(wc, 0.7)); Q.quad(F.P(m, y, 0), F.P(e, y, f), F.P(g, y, i), F.P(m, y, 0), full, CELL.plain, CONC); }
            for (const e of [s0 + r, (s0 + s1) / 2, s1 - r]) Box(F, e - 0.5, e + 0.5, y + 11, y + 15, o - 1.2, o - 0.2, rail, { cell: CELL.plain, top: false });
          }
        }
        if (st === 'deco' && lv) { Box(F, 0, stair < 0 ? L : stair * w, y - 1.4, y + 1.4, 0, 1.8, TRIM, { bottom: true }); if (stair >= 0) Box(F, (stair + 1) * w, L, y - 1.4, y + 1.4, 0, 1.8, TRIM, { bottom: true }); }
        if (st === 'brick') Box(F, 0, L, y + FL - 5, y + FL - 1, 0, 1.6, TRIM, { bottom: true });
      }
      if (stair >= 0) {   // the stair tower: glass bricks up the middle, fins, the block's name
        const a = stair * w, c = a + w / 2, hw = Math.min(w / 2 - 2, 26), up = top + par + (st === 'deco' ? 20 : 10), y1 = (shop ? 1 : 1) * FL - 3, o = 7; Row(F, c - hw, c + hw, y1, up, [{ s0: c - 7, s1: c + 7, h0: y1 + 8, h1: top - 6, cell: 'gblock', r: 2.5, rep: [1, Math.max(1, Math.round((top - 14 - y1) / 40))], gloss: 1 }], wc, { o });
        Q.quad(F.P(c - hw, y1, 0), F.P(c - hw, y1, o), F.P(c - hw, up, o), F.P(c - hw, up, 0), uvq(0, 0, o, up), PLASTER, wc); Q.quad(F.P(c + hw, y1, o), F.P(c + hw, y1, 0), F.P(c + hw, up, 0), F.P(c + hw, up, o), uvq(0, 0, o, up), PLASTER, wc); Q.quad(F.P(c - hw, y1, 0), F.P(c + hw, y1, 0), F.P(c + hw, y1, o), F.P(c - hw, y1, o), full, CELL.plain, dim(wc, 0.6)); Q.quad(F.P(c - hw, up, o), F.P(c + hw, up, o), F.P(c + hw, up, -8), F.P(c - hw, up, -8), full, CELL.plain, TRIM); Pl({ P: (s, yy, oo) => F.P(2 * c - s, yy, -8) }, c - hw, c + hw, top, up, 0, dim(wc, 0.85));
        if (st === 'deco') for (const e of [-11, 11, ...(hw > 18 ? [-17, 17] : [])]) Box(F, c + e - 1.2, c + e + 1.2, y1 + 4, up + (Math.abs(e) < 12 ? 9 : 3), o, o + 4, TRIM);
        if (!shop) { Box(F, c - 26, c + 26, 35, 38, 0, 24, TRIM, { bottom: true }); sign(F, nm, c, 38, 46, 24.2, 6.4); for (let e = 0; e < 3; e++) Box(F, c - 24, c + 24, -6 + e * 2 - 2, -2 + e * 2 - 2, 0, 16 - e * 5, CONC); }
      }
      // sides and back
      for (const G of faces.slice(1)) { const n = fit(G.len, G.k === 2 ? 60 : 58), v = G.len / n; for (let lv = 0; lv < lev; lv++) { const y = lv * FL, holes = []; for (let k = 0; k < n; k++) { const c = (k + 0.5) * v, q = h(200 + k + lv * 5 + G.k * 31); holes.push(G.k === 2 || k % 2 ? { s0: c - 15, s1: c + 15, h0: y + 13, h1: y + 33, cell: q < 0.4 ? 'win' : q < 0.7 ? 'nets' : 'blind', r: 4 } : { s0: c - 6, s1: c + 6, h0: y + 20, h1: y + 33, cell: 'small', r: 3 }); } Row(G, 0, G.len, y, y + FL, holes, wcol, { cell: wallCell, low: lv ? wcol : dim(wcol, 0.82) }); }
        const ps = G.len * 0.5 + 9; Box(G, ps, ps + 1.4, 0, top, 0, 1.6, GREY, { cell: CELL.plain, top: false }); }   // (a drainpipe)
      for (const G of faces) { Pl(G, 0, G.len, top, top + par, 0, wc); Box(G, -1.5, G.len + 1.5, top - 2, top + 1.5, 0, 2.4, TRIM, { bottom: true }); }
      flatRoof(top, GREY, par, wc); roofBits(top, par, wc);
      if (st === 'deco' && nb >= 4) for (const [a, z] of [[0, w], [L - w, L]]) { Box(F, a, z, top + par, top + par + 6, -5, 0, wc); }
      return;
    }

    // ---- shops with a storey or none over them
    const LV = HL, top = lev * LV; plinth(CONC);
    const rc = ROOF[Math.floor(h(2) * 7)], tiled = h(14) > 0.52;
    if (shop) {
      const G0 = 44, t2 = G0 + (lev - 1) * LV, par = 16; shopFloor(G0); const big = /BIOSCOPE/.test(b.label || '');
      if (!near) { if (lev > 1) Cell(front, 0, L, G0, t2, 0, 'fHouse', wc, [fit(L, 48), lev - 1]); for (const F of faces.slice(1)) Cell(F, 0, F.len, 0, t2, 0, 'fSide', wc, [fit(F.len, 70), lev]); for (const F of faces) Pl(F, 0, F.len, t2, t2 + par, 0, wc); flatRoof(t2, GREY, par, wc); return; }
      const F = front, n = fit(L, 50), w = L / n; for (let lv = 1; lv < lev; lv++) { const y = G0 + (lv - 1) * LV, holes = []; for (let k = 0; k < n; k++) { const c = (k + 0.5) * w; holes.push({ s0: c - 9, s1: c + 9, h0: y + 9, h1: y + 34, cell: h(80 + k) < 0.7 ? 'sash' : 'nets', r: 4, sill: true }); } Row(F, 0, L, y, y + LV, holes, wc); for (const e of holes) Box(F, e.s0 - 2.4, e.s1 + 2.4, e.h1, e.h1 + 3, 0, 1.6, TRIM); }
      for (const G of faces.slice(1)) { const m = fit(G.len, 74), v = G.len / m; for (let lv = 0; lv < lev; lv++) { const y = lv ? G0 + (lv - 1) * LV : 0, y1 = lv ? y + LV : G0, holes = []; for (let k = 0; k < m; k++) { const c = (k + 0.5) * v; holes.push({ s0: c - 7, s1: c + 7, h0: y + 14, h1: y + 32, cell: 'small', r: 3 }); } Row(G, 0, G.len, y, y1, holes, wc, { low: lv ? wc : low }); } }
      for (const G of faces) { Pl(G, 0, G.len, t2, t2 + par, 0, wc); Box(G, -1, G.len + 1, t2 - 1, t2 + 2, 0, 2.6, TRIM, { bottom: true }); } flatRoof(t2, GREY, par, wc);
      // a curved or stepped gable in the middle of the parapet
      { const c = L / 2, gw = Math.min(L * 0.36, 44), rows = h(15) > 0.5 ? [[1, 5], [0.72, 10], [0.42, 14]] : Array.from({ length: 7 }, (_, k) => [Math.cos((k + 0.5) / 7 * PI / 2), (k + 1) * 2.6]); let y = t2 + par; for (const [f, e] of rows) { Box(F, c - gw * f, c + gw * f, y, t2 + par + e, -5, 0.8, wc, { topc: TRIM }); y = t2 + par + e; } }
      if (big) { Box(F, L * 0.5 - 40, L * 0.5 + 40, 44, 58, 0, 34, PANEL[4], { cell: CELL.plain, bottom: true }); sign(F, 'BIOSCOPE', L / 2, 45, 78, 34.3, 12); }
      return;
    }

    // ---- Victorian semis on the street: a gabled bay beside a veranda with a bullnose iron roof and broekie lace
    const street = H.street, vic = street && L < 330 && D > 50 && !b.label && h(16) < 0.62;
    const units = vic ? Math.max(1, Math.min(4, Math.round(L / 92))) : 1, uw = L / units;
    if (!near) {
      for (const F of faces) { const n = fit(F.len, F.k === 0 && vic ? 92 : 58); for (let lv = 0; lv < lev; lv++) Cell(F, 0, F.len, lv * LV, (lv + 1) * LV, 0, F.k === 0 && vic && !lv ? 'fStoep' : F.k % 2 ? 'fSide' : 'fHouse', wc, [n, 1]); }
      if (b.roofShape === 2 && !vic) { for (const F of faces) Pl(F, 0, F.len, top, top + 8, 0, wc); flatRoof(top, GREY, 8, wc); } else Roof(top, clamp(Math.min(L, D) * (vic ? 0.32 : 0.28), 14, 42), 5, vic ? h(17) > 0.6 : b.roofShape === 1 || h(17) > 0.35, vic || !tiled ? 'iron' : 'tiles', tiled && !vic ? POT : rc, wc);
      if (vic) { const o = 17; Q.quad(front.P(0, 34, o), front.P(L, 34, o), front.P(L, 42, 0), front.P(0, 42, 0), uvq(0, 0, L / 60, 0.2), CELL.iron, rc); }
      return;
    }
    if (vic) {
      const F = front, o = 19;
      for (let u = 0; u < units; u++) {
        const flip = u % 2 === 1, S = s => flip ? (u + 1) * uw - s : u * uw + s, col = units > 1 ? HOUSE[Math.floor(h(18 + u) * HOUSE.length)] : wc, dc = DOOR[Math.floor(h(22 + u) * 6)], bay = uw * 0.44, so = (a, z) => flip ? { s0: S(z), s1: S(a) } : { s0: S(a), s1: S(z) };
        for (let lv = 0; lv < lev; lv++) {
          const y = lv * LV, hs = [{ ...so(bay + 7, bay + 21), h0: y + (lv ? 9 : 8), h1: y + 34, cell: 'sash', r: 3, sill: true }, { ...so(uw - 26, uw - 9), h0: y + 0.6, h1: y + 34, cell: lv ? 'slide2' : 'door', r: 3, col: lv ? W1 : dc, gloss: lv }]; if (flip) hs.reverse();
          const r0 = so(bay, uw); Row(F, r0.s0, r0.s1, y, y + LV, hs, col, { low: lv ? col : dim(col, 0.82) });
          // the bay, standing forward of the veranda's back wall
          const e = so(0, bay), bo = 9; Row(F, e.s0, e.s1, y, y + LV, [{ s0: e.s0 + bay * 0.2, s1: e.s0 + bay * 0.8, h0: y + 9, h1: y + 34, cell: 'sash', r: 3, sill: true, rep: [2, 1] }], col, { o: bo, low: lv ? col : dim(col, 0.82) }); Box(F, e.s0 + bay * 0.2 - 2, e.s0 + bay * 0.8 + 2, y + 34, y + 37, bo, bo + 1.6, TRIM);
          for (const [s, r] of [[e.s0, 1], [e.s1, 0]]) { const a = F.P(s, y, r ? 0 : bo), c = F.P(s, y, r ? bo : 0), up = p => [p[0], p[1] + LV, p[2]]; Q.quad(a, c, up(c), up(a), uvq(0, 0, bo, LV), PLASTER, dim(col, 0.95)); }
        }
        { // the bay's gable, with a white bargeboard
          const e = so(0, bay), gh = bay * 0.62, m = (e.s0 + e.s1) / 2, bo = 9, a = F.P(e.s0, top, bo), c = F.P(e.s1, top, bo), t = F.P(m, top + gh, bo); Q.quad(a, c, t, t, uvq(0, 0, bay, gh), PLASTER, col); const back = -Math.min(D * 0.5, gh / Math.max(0.2, clamp(Math.min(L, D) * 0.32, 14, 42) / (Math.min(L, D) / 2))), rA = F.P(e.s0 - 4, top - 5, bo + 4), rC = F.P(e.s1 + 4, top - 5, bo + 4), rT = F.P(m, top + gh + 1, bo + 4), bA = F.P(e.s0 - 4, top - 5, 0), bC = F.P(e.s1 + 4, top - 5, 0), bT = F.P(m, top + gh + 1, back), ru = uvq(0, 0, 0.5, 0.4);
          Q.quad(rA, rT, bT, bA, ru, CELL.iron, rc); Q.quad(rT, rC, bC, bT, ru, CELL.iron, rc); const dn = p => [p[0], p[1] - 5, p[2]]; Q.quad(dn(rA), dn(rT), rT, rA, full, CELL.plain, TRIM); Q.quad(dn(rT), dn(rC), rC, rT, full, CELL.plain, TRIM); Cell(F, m - 4, m + 4, top + gh * 0.28, top + gh * 0.28 + 9, bo + 0.4, 'small', W1); }
        // the veranda (two storeys of it on a double-storey house)
        const v = so(bay, uw), vw = v.s1 - v.s0;
        for (let lv = 0; lv < lev; lv++) {
          const y = lv * LV, y1 = y + 31; if (lv === 0) Box(F, v.s0, v.s1, -4, 0.5, 0, o, CONC, { topc: sq('#7d3a2c') }); else Box(F, v.s0, v.s1, y - 3, y, 0, o, TRIM, { cell: CELL.plain, bottom: true, topc: CONC });
          for (const s of [v.s0 + 1.2, v.s1 - 1.2]) Box(F, s - 1, s + 1, y, y1 + 4, o - 2.4, o - 0.4, TRIM, { cell: CELL.plain, top: false });
          Cell(F, v.s0, v.s1, y1 - 6, y1 + 4, o - 1, 'lace', TRIM, [Math.max(1, Math.round(vw / 40)), 1]); Cell({ P: (s, yy, oo) => F.P(v.s0 + v.s1 - s, yy, oo) }, v.s0, v.s1, y1 - 6, y1 + 4, o - 1.3, 'lace', dim(TRIM, 0.7), [Math.max(1, Math.round(vw / 40)), 1]);
          const g0 = lv ? v.s0 : flip ? v.s0 + 26 : v.s0, g1 = lv ? v.s1 : flip ? v.s1 : v.s1 - 26; Cell(F, g0, g1, y, y + 14, o - 1.2, 'wire', TRIM, [Math.max(1, Math.round((g1 - g0) / 20)), 1]);
          if (lv === lev - 1) { let py = y1 + 4, po = o + 3; for (let j = 1; j <= 4; j++) { const t = j / 4, ny = y1 + 4 + 8 * Math.sin(t * PI / 2), no = (o + 3) * (1 - t * t * 0.55 - t * 0.45); Q.quad(F.P(v.s0 - 1, py, po), F.P(v.s1 + 1, py, po), F.P(v.s1 + 1, ny, no), F.P(v.s0 - 1, ny, no), uvq(0, (j - 1) / 8, vw / 60, j / 8), CELL.iron, rc); Q.quad(F.P(v.s1 + 1, py - 0.3, po), F.P(v.s0 - 1, py - 0.3, po), F.P(v.s0 - 1, ny - 0.3, no), F.P(v.s1 + 1, ny - 0.3, no), full, CELL.plain, dim(GREY, 0.7)); py = ny; po = no; } }
        }
        // garden wall with a gate, a step out from the veranda
        const chim = S(uw * 0.62); Box(F, chim - 6, chim + 6, top, top + clamp(Math.min(L, D) * 0.32, 14, 42) + 16, -D / 2 - 5, -D / 2 + 5, dim(col, 0.95)); for (const e of [-3, 3]) Box(F, chim + e - 1.6, chim + e + 1.6, top + clamp(Math.min(L, D) * 0.32, 14, 42) + 16, top + clamp(Math.min(L, D) * 0.32, 14, 42) + 23, -D / 2 - 1.6, -D / 2 + 1.6, POT, { cell: CELL.plain }); }
      for (const G of faces.slice(1)) { const m = fit(G.len, 76), v = G.len / m; for (let lv = 0; lv < lev; lv++) { const y = lv * LV, holes = []; for (let k = 0; k < m; k++) { const c = (k + 0.5) * v; holes.push({ s0: c - 7, s1: c + 7, h0: y + 11, h1: y + 33, cell: 'sash', r: 3 }); } Row(G, 0, G.len, y, y + LV, holes, wc, { low: lv ? wc : low }); } }
      Roof(top, clamp(Math.min(L, D) * 0.32, 14, 42), 5, h(17) > 0.6, 'iron', rc, wc); return;
    }

    // ---- houses, bungalows, halls and schools: plaster, steel windows, a tiled or iron roof
    const F = front, flat = b.roofShape === 2, n = fit(L, 60), w = L / n, di = Math.floor(n * (0.3 + 0.4 * h(19)));
    for (let lv = 0; lv < lev; lv++) { const y = lv * LV, holes = []; for (let k = 0; k < n; k++) { const c = (k + 0.5) * w, q = h(90 + k + lv * 9); if (k === di && !lv) holes.push({ s0: c - 8, s1: c + 8, h0: y + 0.6, h1: y + 32, cell: 'door', r: 5, col: DOOR[Math.floor(h(23) * 6)], gloss: 0 }); else if (lv && k === di) holes.push({ s0: c - 14, s1: c + 14, h0: y + 1, h1: y + 33, cell: 'slide', r: 4 }); else holes.push({ s0: c - w * 0.28, s1: c + w * 0.28, h0: y + 12, h1: y + 32, cell: q < 0.4 ? 'win' : q < 0.75 ? 'nets' : 'blind', r: 4, sill: true }); } Row(F, 0, L, y, y + LV, holes, wc, { low: lv ? wc : low });
      if (lv) { const c = (di + 0.5) * w; Box(F, c - 24, c + 24, y - 3, y, 0, 18, TRIM, { bottom: true, topc: CONC }); Cell(F, c - 24, c + 24, y, y + 16, 17.4, 'bars', RAIL[Math.floor(h(9) * 4)], [3, 1]); for (const [s, r] of [[c - 24, 1], [c + 24, 0]]) { const a = F.P(s, y, r ? 0 : 17.4), e = F.P(s, y, r ? 17.4 : 0), up = p => [p[0], p[1] + 16, p[2]]; Q.quad(a, e, up(e), up(a), uvq(0, 0, 1, 1), CELL.bars, RAIL[Math.floor(h(9) * 4)]); } } }
    { const c = (di + 0.5) * w; Box(F, c - 13, c + 13, -5, 0.5, 0, 14, CONC); if (lev === 1 || h(24) > 0.5) { Box(F, c - 16, c + 16, 34, 37, 0, 17, TRIM, { bottom: true }); for (const s of [c - 14, c + 14]) Box(F, s - 1.4, s + 1.4, 0, 34, 13, 15.8, TRIM, { cell: CELL.plain, top: false }); } if (b.label) sign(F, b.label, c, 38, Math.min(L * 0.6, 90), 1.4, 9); }
    for (const G of faces.slice(1)) { const m = fit(G.len, 70), v = G.len / m; for (let lv = 0; lv < lev; lv++) { const y = lv * LV, holes = []; for (let k = 0; k < m; k++) { const c = (k + 0.5) * v; holes.push(k % 2 && G.k !== 2 ? { s0: c - 5, s1: c + 5, h0: y + 19, h1: y + 32, cell: 'small', r: 3 } : { s0: c - 14, s1: c + 14, h0: y + 12, h1: y + 32, cell: h(95 + k) > 0.5 ? 'nets' : 'win', r: 4 }); } Row(G, 0, G.len, y, y + LV, holes, wc, { low: lv ? wc : low }); } }
    if (flat) { for (const G of faces) { Pl(G, 0, G.len, top, top + 8, 0, wc); Box(G, -2, G.len + 2, top, top + 2.5, 0, 3, TRIM, { bottom: true }); } flatRoof(top, GREY, 8, wc); }
    else { const rise = clamp(Math.min(L, D) * 0.28, 14, 42), hip = b.roofShape === 1 || h(17) > 0.35; Roof(top, rise, 7, hip, tiled ? 'tiles' : 'iron', tiled ? POT : rc, wc); if (h(25) > 0.45) { const s = L * (0.25 + 0.5 * h(26)); Box(F, s - 5, s + 5, top, top + rise + 13, -D * 0.5 - 5, -D * 0.5 + 5, wc, { topc: DARK }); } }
  }

  // ---- far: a neighbourhood to a mesh. Near: small tiles, only for buildings the road comes close to
  const far = new Map(), near = new Map(), key = (b, t) => Math.floor(b.x / t) + ',' + Math.floor(b.y / t), get = (m, k) => { let q = m.get(k); if (!q) m.set(k, q = new Quads()); return q; }; let nNear = 0;
  for (const H of list) { make(get(far, key(H.b, 2600)), H, false); if (nearRoad(H.b) < 1100) { make(get(near, key(H.b, TILE)), H, true); nNear++; } }
  const tiles = [];
  for (const q of far.values()) { const m = new THREE.Mesh(q.geo(THREE), mat); m.castShadow = m.receiveShadow = true; m.renderOrder = 2; scene.add(m); FAR_CULL.push(m); }
  for (const q of near.values()) { const m = new THREE.Mesh(q.geo(THREE), mat); m.receiveShadow = true; m.renderOrder = 1; m.visible = false; scene.add(m); tiles.push(m); }
  return {
    sheet: map, stats: { near: nNear, tiles: tiles.length, nearTris: tiles.reduce((a, m) => a + m.geometry.index.count / 3, 0), far: [...far.values()].reduce((a, q) => a + q.i.length / 3, 0) },
    update(cams, k = 1) { for (const m of tiles) { const s = m.geometry.boundingSphere; let d = 1e9; for (const c of cams) d = Math.min(d, Math.hypot(c.position.x - s.center.x, c.position.z - s.center.z) - s.radius * 0.7); m.visible = d < NEAR * k * (m.visible ? 1.08 : 1); } },
  };
}
