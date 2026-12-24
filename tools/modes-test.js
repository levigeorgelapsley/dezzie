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
