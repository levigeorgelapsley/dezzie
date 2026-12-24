// Headless lap test, run in the browser console with ?debug=1:
//   fetch('tools/bot.js').then(r=>r.text()).then(eval); botRun({laps:1})
// A "keyboard" bot (all-or-nothing left/right, like arrow keys) drives Dezzie; reports lap time and time off the road.
// (botRun2, at the bottom, races both players in 2-player split screen.)
// (slowest it takes a corner, as a share of top speed: Donegal's real ones are tighter)
var LO = DZ.JUNC.length ? 0.28 : 0.4;
window.botRun = function ({ laps = 1, maxT = 400, touch = false } = {}) {
  DZ.startRace();
  const p = DZ.player, T = DZ.T, N = DZ.N, K = DZ.keys, dt = 1 / 60;
  let t = 0, off = 0, maxRd = 0, frames = 0, swims = 0, wasSunk = false, worst = null;
  const startProg = () => p.prog;
  while (DZ.state === 'countdown') DZ.update(dt);
  const p0 = startProg();
  while (t < maxT && p.prog - p0 < laps * N) {
    const look = 6 + Math.floor(Math.abs(p.speed) / 90), q = T[(p.idx + look) % N];
    let d = Math.atan2(q.y - p.y, q.x - p.x) - p.angle;
    d = Math.atan2(Math.sin(d), Math.cos(d));
    if (touch) { DZ.setTouchSteer(Math.max(-1, Math.min(1, d * 2.5))); }
    else { K.arrowright = d > 0.04; K.arrowleft = d < -0.04; }
    let mc = 0;
    for (let k = 2; k < 34; k += 2) { const a = T[(p.idx + k) % N].a - T[p.idx].a; mc = Math.max(mc, Math.abs(Math.atan2(Math.sin(a), Math.cos(a)))); }
    const tgt = p.maxSpeed * Math.max(LO, 1 - mc * 0.85);
    K.arrowup = p.speed < tgt; K.arrowdown = p.speed > tgt + 60;
    DZ.update(dt); t += dt; frames++;
    if (p.rd > T[p.idx].hw) off++;
    if (p.rd > maxRd) { maxRd = p.rd; worst = p.idx; }
    if (p.sunk > 0 && !wasSunk) swims++; wasSunk = p.sunk > 0;
  }
  for (const k of ['arrowup', 'arrowdown', 'arrowleft', 'arrowright']) K[k] = false;
  return { lapTime: +t.toFixed(1), done: p.prog - p0 >= laps * N, offPct: +(100 * off / frames).toFixed(1), maxRd: Math.round(maxRd), worstIdx: worst, swims,
    ai: DZ.cars.filter(c => !c.player).map(c => c.name + ':' + ((c.prog - p0) / N).toFixed(2)) };
};

// 2-player race test: botRun2({laps: 2}) starts a split-screen race and drives both humans with their own keys
// (Dezzie on WASD, Benedict on the arrows; ease2 < 1 makes Benedict's bot a bit more careful) until the results come up.
window.botRun2 = function ({ maxT = 700, ease2 = 0.96 } = {}) {
  DZ.startRace(true);
  const [a, b] = DZ.humans, T = DZ.T, N = DZ.N, K = DZ.keys, dt = 1 / 60;
  const drive = (p, ks, ease) => {
    const look = 6 + Math.floor(Math.abs(p.speed) / 90), q = T[(p.idx + look) % N];
    let d = Math.atan2(q.y - p.y, q.x - p.x) - p.angle;
    d = Math.atan2(Math.sin(d), Math.cos(d));
    K[ks[3]] = d > 0.04; K[ks[2]] = d < -0.04;
    let mc = 0;
    for (let k = 2; k < 34; k += 2) { const a = T[(p.idx + k) % N].a - T[p.idx].a; mc = Math.max(mc, Math.abs(Math.atan2(Math.sin(a), Math.cos(a)))); }
    const tgt = p.maxSpeed * Math.max(LO, 1 - mc * 0.85) * ease;
    K[ks[0]] = p.speed < tgt; K[ks[1]] = p.speed > tgt + 60;
  };
  const KA = ['w', 's', 'a', 'd'], KB = ['arrowup', 'arrowdown', 'arrowleft', 'arrowright'];
  while (DZ.state === 'countdown') DZ.update(dt);
  let t = 0;
  while (t < maxT && DZ.state !== 'finished') {
    drive(a, KA, 1); drive(b, KB, ease2);
    DZ.update(dt); t += dt;
  }
  for (const k of KA.concat(KB)) K[k] = false;
  return { simTime: +t.toFixed(1), state: DZ.state, players: [a, b].map(c => ({ name: c.name, finished: c.finished, time: +c.finishTime.toFixed(1), stats: c.stats })),
    title: document.getElementById('finTitle').textContent, sub: document.getElementById('finSub').textContent };
};
