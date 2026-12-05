// Headless lap test, run in the browser console with ?debug=1:
//   fetch('tools/bot.js').then(r=>r.text()).then(eval); botRun({laps:1})
// A "keyboard" bot (all-or-nothing left/right, like arrow keys) drives Dezzie; reports lap time and time off the road.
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
    const tgt = p.maxSpeed * Math.max(0.4, 1 - mc * 0.85);
    K.arrowup = p.speed < tgt; K.arrowdown = p.speed > tgt + 120;
    DZ.update(dt); t += dt; frames++;
    if (p.rd > 85) off++;
    if (p.rd > maxRd) { maxRd = p.rd; worst = p.idx; }
    if (p.sunk > 0 && !wasSunk) swims++; wasSunk = p.sunk > 0;
  }
  for (const k of ['arrowup', 'arrowdown', 'arrowleft', 'arrowright']) K[k] = false;
  return { lapTime: +t.toFixed(1), done: p.prog - p0 >= laps * N, offPct: +(100 * off / frames).toFixed(1), maxRd: Math.round(maxRd), worstIdx: worst, swims,
    ai: DZ.cars.filter(c => !c.player).map(c => c.name + ':' + ((c.prog - p0) / N).toFixed(2)) };
};
