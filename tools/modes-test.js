// Tests for the game modes, run in the browser console with ?debug=1 (tools/bot.js first):
//   for (const f of ['bot', 'modes-test']) (0, eval)(await (await fetch(`tools/${f}.js`)).text()); await seedRun()
// seedRun: a whole bot race with seeded chance and a fixed clock, boiled down to one number. Same number before and after a
// change = the race came out exactly the same, to the last bit, for every car at every step.
window.seeded = function (seed, fn) {
  const R = Math.random; let s = seed >>> 0;
  Math.random = () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  try { return fn(); } finally { Math.random = R; }
};
window.seedRun = function ({ seed = 7, laps = 2, two = false } = {}) {
  const f = new Float64Array(1), u = new Uint32Array(f.buffer); let h = 2166136261 >>> 0, n = 0;
  const eat = v => { f[0] = v; h = Math.imul(h ^ u[0], 16777619) >>> 0; h = Math.imul(h ^ u[1], 16777619) >>> 0; };
  // (Cape Town's people are drawn the first time they're needed, with a few random touches: draw this race's crowd before counting)
  seeded(seed, () => DZ.startRace(two));
  const up = DZ.update; DZ.now = 100000;
  DZ.update = dt => { up(dt); n++; for (const c of DZ.cars) { eat(c.x); eat(c.y); eat(c.angle); eat(c.boost); } };
  try { const r = seeded(seed, () => two ? botRun2() : botRun({ laps })); return { hash: h.toString(16), steps: n, r }; } finally { DZ.update = up; }
};
// contactSheet([0.1, 0.4...]): the car put at those places round the lap, one picture of each, over the page. opt: { state, steps, cols, v (speed) }
window.contactSheet = function (at, { cols = 3, steps = 3, v = 300, cam = null, view = 0 } = {}) {
  document.getElementById('sheet')?.remove();
  const gl = document.getElementById('gl'), hud = document.getElementById('hud'), c = document.createElement('canvas'), rows = Math.ceil(at.length / cols); c.width = 1360; c.height = 1360 / cols * innerHeight / innerWidth * rows;
  const x = c.getContext('2d'), w = c.width / cols, h = c.height / rows;
  at.forEach((f, k) => {
    const p = DZ.player, i = Math.floor(DZ.N * f), q = DZ.T[i]; Object.assign(p, { x: q.x, y: q.y, angle: q.a, vx: Math.cos(q.a) * v, vy: Math.sin(q.a) * v, speed: v, idx: i });
    DZ.VIEWS[view].yaw = null; DZ.camHook = cam;
    for (let n = 0; n < steps; n++) { if (n) { p.x += p.vx * 0.016; p.y += p.vy * 0.016; } DZ.render(0.016); }
    x.drawImage(gl, k % cols * w, Math.floor(k / cols) * h, w, h); x.drawImage(hud, k % cols * w, Math.floor(k / cols) * h, w, h); });
  DZ.camHook = null; const im = new Image(); im.id = 'sheet'; im.src = c.toDataURL('image/jpeg', 0.92); im.style.cssText = 'position:fixed;inset:0;width:100vw;height:100vh;object-fit:contain;background:#000;z-index:99'; im.onclick = () => im.remove(); document.body.append(im); return im.decode().then(() => 'ok');
};
window.hideTitle = () => { for (const id of ['title', 'finish', 'cup']) document.getElementById(id).classList.add('hidden'); };
// raceTo(s): a race started and run for s seconds without drawing, for a look at things
window.raceTo = function (s = 6, two = false) { DZ.startRace(two); for (let i = 0; i < s * 60; i++) DZ.update(1 / 60); return DZ.state; };
// ttRun({ laps }): a time trial driven by the bot; its lap times, what was saved, and whether the ghost is where the car was
window.ttRun = function ({ laps = 3, boost = false } = {}) {   // boost: also uses the Pension Boost down the straights
  DZ.startMode('tt'); const up = DZ.update; if (boost) DZ.update = dt => { const p = DZ.player; let mc = 0; for (let k = 0; k < 26; k += 2) mc = Math.max(mc, DZ.T[(p.idx + k) % DZ.N].curv); DZ.keys.shift = mc < 0.0022 && (p.boost > 0.25 || (p.boosting && p.boost > 0.03)); if (DZ.keys.shift) { DZ.keys.arrowup = true; DZ.keys.arrowdown = false; } up(dt); };
  let r; try { r = botRun({ laps: laps + 0.1, maxT: 900 }); } finally { DZ.update = up; DZ.keys.shift = false; }
  const t = DZ.TRIAL; return { laps: t.laps.map(v => +v.toFixed(3)), best: t.best, medals: t.medals, ghost: t.ghost && { n: t.ghost.n, t: t.ghost.t }, bytes: (localStorage.getItem(`dezzie.ghost.${DZ.MAP_ID}.${DZ.COND.id}`) || '').length, delta: t.delta, offPct: r.offPct, missed: DZ.player.stats.missed || 0 };
};
// tryAll(): one player, split screen, mayhem (both) and a time trial on this map and in this weather, one after the other, in short
window.tryAll = function ({ laps = 1, what = '1 2 m m2 t' } = {}) {
  const out = {}, W = what.split(' '), one = r => { const n = DZ.traffic.length, h = DZ.humans.map(h => h.stats); return { t: r.lapTime ?? r.players.map(p => p.time + (p.finished ? '' : ' DNF')).join(), off: r.offPct, ai: r.ai?.map(s => s.replace(/.* /, '')).join(' '), traffic: n || undefined, near: n ? h.map(s => (s.near || 0) + '/' + (s.slings || 0) + '/x' + (s.bestCombo || 0)).join(' ') : undefined, swims: h.map(s => s.swims).join(), missed: h.map(s => s.missed || 0).join() }; };
  DZ.goTitle(); DZ.now = 100000; const was = DZ.MAYHEM;
  const run = (k, f) => { if (W.includes(k)) out[k] = seeded(11, f); };
  DZ.setMayhem(false); run('1', () => one(botRun({ laps, maxT: 900 }))); run('2', () => one(botRun2())); DZ.goTitle();
  DZ.setMayhem(true); run('m', () => one(botRun({ laps, maxT: 900 }))); run('m2', () => one(botRun2())); DZ.goTitle(); DZ.setMayhem(was);
  run('t', () => ttRun({ laps: 2 })); DZ.goTitle(); return out;
};
// slideTest(): full lock for half a second at speed, foot down: how many degrees the car is sliding, and how far it went on
window.slideTest = function (v = 520) {
  DZ.goTitle(); DZ.startRace(false); while (DZ.state === 'countdown') DZ.update(1 / 60); const p = DZ.player, q = DZ.T[Math.floor(DZ.N * 0.12)], K = DZ.keys; Object.assign(p, { x: q.x, y: q.y, angle: q.a, idx: Math.floor(DZ.N * 0.12), prog: Math.floor(DZ.N * 0.12), speed: v, vx: Math.cos(q.a) * v, vy: Math.sin(q.a) * v, steer: 1 });
  let slip = 0; K.arrowup = K.arrowright = true; for (let i = 0; i < 30; i++) { DZ.update(1 / 60); const d = p.angle - Math.atan2(p.vy, p.vx); slip = Math.max(slip, Math.atan2(Math.sin(d), Math.cos(d))); } K.arrowup = K.arrowright = false; DZ.goTitle(); return +(slip * 57.3).toFixed(1);
};
// coldShaders(): every shader thrown away and compiled again as if for the first time (each made unique, so no cache has it), in ms, then the frame time
window.coldShaders = function (edit = t => t) {
  const gl = document.getElementById('gl').getContext('webgl2'), old = gl.shaderSource, b = new Uint8Array(4), r = 1e4 + Math.random() * 1e6, flush = () => gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, b); let n = 0;
  gl.shaderSource = function (s, t) { n++; t = edit(t); old.call(gl, s, t.includes('gl_FragColor') || t.includes('pc_fragColor') ? t.replace(/void main\(\) ?\{/, `void main() { if (gl_FragCoord.x < -${r.toFixed(3)}) discard;`) : t); };
  const seen = new Set(); DZ.scene.traverse(o => { for (const m of [].concat(o.material || [])) if (!seen.has(m)) { seen.add(m); m.dispose(); } });
  const t = performance.now(); DZ.render(0.016); flush(); const first = performance.now() - t; gl.shaderSource = old; delete gl.shaderSource;
  const ms = []; for (let i = 0; i < 20; i++) { const q = performance.now(); DZ.render(0.016); flush(); ms.push(performance.now() - q); } ms.sort((a, b) => a - b); return { first: Math.round(first), shaders: n, frame: +ms[10].toFixed(1) };
};
// snap(): the picture as it is now, frozen over the page (the game loop goes on underneath)
window.snap = function (n = 25) { document.getElementById('sheet')?.remove(); for (let i = 0; i < n; i++) DZ.render(0.016); const c = document.createElement('canvas'); c.width = innerWidth; c.height = innerHeight; const x = c.getContext('2d'); for (const id of ['gl', 'hud']) x.drawImage(document.getElementById(id), 0, 0, c.width, c.height);
  const im = new Image(); im.id = 'sheet'; im.src = c.toDataURL('image/jpeg', 0.92); im.style.cssText = 'position:fixed;inset:0;width:100vw;height:100vh;z-index:99'; document.body.append(im); return DZ.state; };
// badShaders(): how many compiled programs failed (0 is what you want; three only logs them, and the thing just isn't drawn)
window.badShaders = function () { DZ.render(0.016); const gl = document.getElementById('gl').getContext('webgl2'), P = DZ.renderer.info.programs; return P.filter(p => !gl.getProgramParameter(p.program, gl.LINK_STATUS)).length + ' of ' + P.length; };
