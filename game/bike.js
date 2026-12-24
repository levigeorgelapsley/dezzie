// Two wheels: what a motorbike does differently from the cars (index.html calls these; c.bike marks a bike that leans).
// Forgiving on purpose. It steers with the same keys, stick and touch pad as a car, only quicker; it can't fall over by itself
// or run wide from leaning. What it can do is hit something hard, and then the rider goes over the handlebars, says something,
// and is put back on the road. The leaning, wheelies and tucking in behind the screen are looks only.
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const smooth = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
export const LEAN = 0.7;         // as far as it ever leans (radians: 40 degrees)
export const THROW = 300;        // how fast (units a second, straight into the thing) a knock has to be before it throws the rider: a scrape along a wall never does
export const THROW_CAR = 330;    // the same for another car, by how fast the two close
const FALL = 1.9, SAFE = 2.5;    // seconds spent on the ground, and afterwards when nothing can throw them again

// how much quicker the steering answers than a car's: more so at speed (a flick of the bars, not a turn of the wheel)
export const quick = (c, sp01) => c.bike ? 1.25 + 0.75 * sp01 : 1;
// and how much of a car's loss of lock at speed it's spared
export const nimble = (c, s) => c.bike ? 1 + 0.16 * s * s : 1;

// a hard knock. Returns true if it threw them. H: { sfx, puff, addText, comboBreak, buzz, pick, quips }
export function bikeKnock(c, hard, H) {
  if (!c.bike || hard < 1 || c.fall > 0 || c.safeT > 0 || c.finished || c.sunk > 0) return false;
  const sp = Math.hypot(c.vx, c.vy);
  c.fall = c.fallT = FALL; c.fallSide = c.steer > 0.05 ? 1 : c.steer < -0.05 ? -1 : Math.random() < 0.5 ? 1 : -1; c.fallV = clamp(sp / 400, 0.5, 1.2);
  c.vx *= 0.5; c.vy *= 0.5; c.speed = 0; c.boosting = false; c.turbo = 0; c.driftT = 0; c.wob = 0; c.shake = 18; c.stats.falls = (c.stats.falls || 0) + 1;
  H.comboBreak(c); H.buzz(60, c);
  H.sfx('crash', { x: c.x, y: c.y, gap: 0.12 }); H.sfx('scream', { x: c.x, y: c.y, wait: 0.08, rate: 0.9, gap: 0.35 });
  H.puff(c.x, c.y, 16, 'rgba(200,190,170,.7)', 170, 8, 0.8); H.puff(c.x, c.y, 8, '#ffd400', 190, 5, 0.7, 0, 'star');
  H.addText(c.x, c.y - 50, H.pick(['OFF HE GOES!', 'OVER THE BARS!', 'HUP!', 'MAN DOWN!', 'WHEEEE... OOF!'].map(t => c.driver === 'nuala' ? t.replace('HE GOES', 'SHE GOES').replace('MAN', 'WOMAN') : t)), '#ff5050', 36, 1.8);
  c.quip = { text: H.pick(H.quips), t: 2.6 };
  return true;
}
// on the ground: the bike slides to a stop. Then back on, on the road beside where it happened. (True while it lasts.)
export function bikeFall(c, dt, H) {
  if (!(c.fall > 0)) { if (c.safeT > 0) c.safeT -= dt; return false; }
  c.fall -= dt; c.steer *= 1 - Math.min(1, 6 * dt); c.braking = false; c.gas = false;
  const k = 1 - Math.min(1, 3.2 * dt); c.vx *= k; c.vy *= k; c.x += c.vx * dt; c.y += c.vy * dt; c.speed = 0;
  if (Math.hypot(c.vx, c.vy) > 60 && Math.random() < 0.5) H.puff(c.x, c.y, 1, 'rgba(255,190,90,.9)', 70, 3, 0.3, 0, 'star', 3);   // (sparks)
  if (c.fall <= 0) { c.fall = 0; c.safeT = SAFE; H.back(c); }
  return true;
}
// sheep, pedestrians and potholes set it weaving: k 0..1 is how hard. A bit of it goes into the steering, enough to need holding
export function bikeWobble(c, k) { if (c.bike) { c.wob = Math.min(1, Math.max(c.wob || 0, k)); c.wobT = 0; } }
export function bikeSteer(c, dt) {   // radians to add to the heading this step
  if (!(c.wob > 0)) return 0;
  c.wobT = (c.wobT || 0) + dt; c.wob = Math.max(0, c.wob - 0.85 * dt);
  return Math.cos(c.wobT * 11) * c.wob * 0.55 * dt * clamp(Math.abs(c.speed) / 250, 0, 1);
}

// ---------------------------------------------------------------- looks: v is what buildCar gave, st the seconds since the last frame
export function bikePose(c, v, st, now, calm) {
  const L = v.L, sp = Math.hypot(c.vx, c.vy), s = Math.min(1.1, sp / 625), wb = c.len * 0.32, E = v.bp || (v.bp = { lean: 0, vel: 0, up: 0, tuck: 0 });
  if (c.fall > 0) {   // down on its side, spinning as it slides; picked up again for the last bit
    const k = 1 - c.fall / c.fallT, down = smooth(k * 7) * (1 - smooth((k - 0.88) / 0.12));
    L.rotation.set(c.fallSide * 1.32 * down, c.fallSide * c.fallV * 4.2 * (1 - (1 - k) * (1 - k)) * down, 0); L.position.set(0, Math.sin(Math.min(1, k * 6) * Math.PI) * 5 + 4 * down, 0);
    E.lean = E.vel = E.up = E.tuck = 0; v.wasDown = true; if (v.rider) tumble(c, v, k, wb); return;
  }
  if (v.wasDown) { v.wasDown = false; if (v.rider) tumble(c, v, 1, wb); }
  // into the corner, further the faster (with the last of the lock saved for the last of the lean), on a springy ease
  const want = clamp(c.steer * (0.45 + 0.55 * Math.abs(c.steer)) * Math.pow(s, 0.8) * 1.6 * (c.driftT > 0 ? 1.15 : 1), -LEAN, LEAN) + Math.sin(now * 0.021) * (c.wob || 0) * 0.2;
  for (let k = 0; k < 2; k++) { const h = st / 2; E.vel += (120 * (want - E.lean) - 17 * E.vel) * h; E.lean += E.vel * h; }
  E.lean = clamp(E.lean, -LEAN - 0.05, LEAN + 0.05);
  // the front wheel comes up on the boost, and a little pulling away hard
  const up = c.sunk > 0 ? 0 : c.boosting || c.turbo > 0 ? 0.3 * (1 - 0.35 * s) * (1 - 0.6 * Math.abs(c.steer)) : c.gas && sp > 12 && sp < 150 && !c.braking ? 0.1 : 0;
  E.up += (up * (calm ? 0.5 : 1) - E.up) * Math.min(1, (up > E.up ? 5 : 3.2) * st);
  E.tuck += ((c.boosting ? 1 : smooth((s - 0.55) / 0.35)) * (1 - 0.5 * Math.abs(c.steer)) - E.tuck) * Math.min(1, 4 * st);
  const a = E.up + v.lp * 0.7, y = wb * Math.sin(E.up), l = E.lean;   // (up on the back wheel, so that stays where it is on the road)
  L.rotation.set(l, 0, a); L.position.set(wb * (Math.cos(E.up) - 1), y * Math.cos(l), y * Math.sin(l));
  if (v.rider) { if (v.rider.lean) v.rider.lean(l); if (v.rider.tuck) v.rider.tuck(clamp(E.tuck, 0, 1)); }
}
// the quad and the sidecar outfit stay flat on the road, but whoever's on them (the dog too) still leans into it
export function riderPose(c, v, st) {
  const E = v.bp || (v.bp = { lean: 0, tuck: 0 }), s = Math.min(1, Math.hypot(c.vx, c.vy) / 625), e = Math.min(1, 6 * st);
  E.lean += (clamp(c.steer * s * 0.9, -0.6, 0.6) - E.lean) * e; E.tuck += ((c.boosting ? 1 : 0) - E.tuck) * Math.min(1, 4 * st);
  if (v.rider.lean) v.rider.lean(E.lean); if (v.rider.tuck) v.rider.tuck(E.tuck);
}
// the rider's own trip: up over the bars, heels over head, a bounce, then sat on the road wondering about it until the bike's picked up.
// (v.rider.mesh, if there is one, comes out of the bike for it and rides on v.B, which stays level, then goes back in where it was)
const HIP = 17;
function tumble(c, v, k, wb) {
  const r = v.rider, m = r.mesh, air = clamp(k / 0.5, 0, 1), over = k >= 0.88; if (r.fly) r.fly(over ? 0 : k < 0.5 ? smooth(k * 10) : 1 - smooth((k - 0.45) / 0.1)); if (r.tuck) r.tuck(0); if (r.lean) r.lean(0);
  if (!m) return;
  if (over) { if (v.saddle) { v.saddle.add(m); v.saddle = null; m.position.set(0, 0, 0); m.rotation.set(0, 0, 0); } return; }
  if (!v.saddle) { v.saddle = m.parent; v.B.add(m); }
  const hop = air < 0.72 ? Math.sin(air / 0.72 * Math.PI) * 34 * c.fallV : Math.abs(Math.sin((air - 0.72) / 0.28 * Math.PI)) * 7, a = -smooth(air) * Math.PI * 2, y = HIP * (1 - smooth(air)) + 3 * smooth(air) + hop, x = wb + smooth(Math.min(1, air * 1.15)) * 44 * c.fallV;
  m.rotation.set(0, 0, a); m.position.set(x - (0 * Math.cos(a) - HIP * Math.sin(a)), y - HIP * Math.cos(a), -c.fallSide * air * 9);   // (turning about his middle, not his feet)
}
