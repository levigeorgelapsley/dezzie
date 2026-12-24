// Every sound but the voices: engines, tyres, wind, knocks, animals, horns and the surroundings. Recordings and
// where they come from: sound/CREDITS.md. How the clips were made: tools/sound/. The clips sit back to back in a
// few mp3s (clips.js says where each one is); a click at the front of each file shows how far that browser's
// decoder shifted it. The game calls play() for one-off sounds and frame() while it runs.
import { FILES, CLIPS, MARK } from './clips.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const UNIT = 7.5, SOUND = 343 * UNIT;   // game units per metre; the speed of sound in them
// each car: which engine, how fast it fires (times a second) ticking over and flat out, loudness, how bright, gears
const ENG = {
  polo: { bank: 'polo', lo: 25, hi: 128, g: 1, top: 5200 }, micra: { bank: 'micra', lo: 27, hi: 135, g: 0.85, top: 4600 },
  subaru: { bank: 'subaru', lo: 30, hi: 188, g: 1.15, top: 6000 }, tractor: { bank: 'tractor', lo: 25, hi: 78, g: 1.3, top: 3200, gears: 3 },
  van: { bank: 'van', lo: 25, hi: 80, g: 1.1, top: 3600, gears: 4 }, cortina: { bank: 'lada', lo: 28, hi: 142, g: 1, top: 4600, gears: 4 },
  kombi: { bank: 'beetle', lo: 27, hi: 104, g: 1.05, top: 4000, gears: 4 }, beetle: { bank: 'beetle', lo: 28, hi: 116, g: 0.9, top: 4600, gears: 4 },
  hatch: { bank: 'micra', lo: 27, hi: 128, g: 0.9, top: 4400 }, bus: { bank: 'van', lo: 22, hi: 68, g: 1.35, top: 3000, gears: 4 }, silage: { bank: 'tractor', lo: 23, hi: 72, g: 1.4, top: 3000, gears: 3 },   // (Mamore Gap's traffic)
  valiant: { bank: 'lada', lo: 24, hi: 108, g: 1.15, top: 3000, gears: 3 }, bakkie: { bank: 'lada', lo: 26, hi: 124, g: 1, top: 3700, gears: 4 },
  // the ones people can pick (game/vehicles.js): the same recordings, over other rev ranges
  racer: { bank: 'subaru', lo: 48, hi: 330, g: 1, top: 9000, gears: 5 }, tourer: { bank: 'subaru', lo: 26, hi: 172, g: 1.05, top: 5200 }, vintage: { bank: 'tractor', lo: 22, hi: 104, g: 1.15, top: 4200, gears: 4 },
  fifty: { bank: 'micra', lo: 34, hi: 196, g: 0.6, top: 7000, gears: 3 }, quad: { bank: 'van', lo: 28, hi: 132, g: 1, top: 4600, gears: 4 }, corolla: { bank: 'polo', lo: 29, hi: 192, g: 1.1, top: 6600 },
  hiace: { bank: 'van', lo: 24, hi: 88, g: 1.2, top: 3300 }, landy: { bank: 'tractor', lo: 26, hi: 92, g: 1.15, top: 3400, gears: 4 }, icecream: { bank: 'van', lo: 23, hi: 74, g: 1.05, top: 3000, gears: 4 }, hearse: { bank: 'polo', lo: 22, hi: 90, g: 0.75, top: 2400, gears: 4 },
};
// each map only fetches its own recordings: the nearest thing on the other one, for a vehicle that's away from home
const ALT = { polo: 'lada', micra: 'beetle', subaru: 'lada', tractor: 'beetle', van: 'beetle', lada: 'polo', beetle: 'van' };
// how loud each one-off is, and how much its pitch may wander so no two are the same
const LOUD = { crash: 0.95, bump: 0.6, scrape: 0.42, pothole: 0.8, thud: 0.8, scream: 0.62, straw: 0.7, bin: 0.6, splash: 0.95, paper: 0.5, valve: 0.4, tick: 0.22, ok: 0.3, lap: 0.4,
  count: 0.34, go: 0.4, finish: 0.45, cheer: 0.5, sheep: 0.5, cow: 0.85, gull: 0.4, penguin: 0.6, bird: 0.3, horn_polo: 0.55, horn_van: 0.5, horn_old: 0.5, horn_big: 0.6, start: 0.6 };
const WANDER = { crash: 0.12, bump: 0.14, scrape: 0.12, pothole: 0.1, thud: 0.12, scream: 0.04, straw: 0.1, bin: 0.12, splash: 0.06, sheep: 0.1, cow: 0.08, gull: 0.05, penguin: 0.08, bird: 0.04, valve: 0.05 };

export function makeSound(AC, out, map) {
  const bufs = {}, last = {}, kinds = {};
  for (const n in CLIPS) { const k = n.replace(/\d+$/, ''); (kinds[k] = kinds[k] || []).push(n); }
  // everything goes through a gentle limiter, so a pile-up doesn't crackle
  const lim = AC.createDynamicsCompressor(); lim.threshold.value = -9; lim.knee.value = 9; lim.ratio.value = 8; lim.attack.value = 0.003; lim.release.value = 0.18; lim.connect(out);
  const shots = AC.createGain(), beds = AC.createGain(), cars = AC.createGain(); beds.gain.value = 0; for (const b of [shots, beds, cars]) b.connect(lim);
  cars.gain.value = 0;
  const ready = Promise.all(Object.entries(FILES).filter(([k, f]) => !f.map || f.map === map).map(([k, f]) =>
    fetch(f.url).then(r => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); }).then(b => new Promise((ok, no) => AC.decodeAudioData(b, ok, no))).then(buf => {
      const d = buf.getChannelData(0); let m = 0, at = 0;
      for (let i = 0, n = Math.min(d.length, buf.sampleRate * 0.35); i < n; i++) if (Math.abs(d[i]) > m) { m = Math.abs(d[i]); at = i; }
      bufs[k] = { buf, off: at / buf.sampleRate - MARK };
    }).catch(() => {})));
  const has = n => CLIPS[n] && bufs[CLIPS[n][0]];
  function source(n, loop) {
    const [f, at, len] = CLIPS[n], b = bufs[f], s = AC.createBufferSource(); s.buffer = b.buf;
    if (loop) { s.loop = true; s.loopStart = at + b.off; s.loopEnd = at + len + b.off; }
    return s;
  }
  // a one-off: name (a random one of its kind, never the same twice running), g loudness, pan -1..1, rate, far 0..1 dulls it
  function play(kind, o = {}) {
    const all = kinds[kind], t = AC.currentTime; if (!all || AC.state !== 'running') return 0;
    if (o.gap && t - (last[kind] || -9) < o.gap) return 0;
    let n = all[Math.floor(Math.random() * all.length)]; if (all.length > 1 && n === last[kind + '*']) n = all[(all.indexOf(n) + 1) % all.length];
    if (!has(n)) return 0;
    last[kind] = t; last[kind + '*'] = n;
    const [f, at, len] = CLIPS[n], s = source(n), g = AC.createGain(), w = WANDER[kind] || 0, rate = (o.rate || 1) * (1 + (Math.random() * 2 - 1) * w);
    s.playbackRate.value = rate; g.gain.value = (LOUD[kind] || 0.5) * (o.g === undefined ? 1 : o.g); let node = s;
    if (o.far > 0.05) { const l = AC.createBiquadFilter(); l.type = 'lowpass'; l.frequency.value = 16000 * Math.pow(0.08, clamp(o.far, 0, 1)); node.connect(l); node = l; }
    node.connect(g);
    if (o.pan && AC.createStereoPanner) { const p = AC.createStereoPanner(); p.pan.value = clamp(o.pan, -1, 1); g.connect(p); p.connect(shots); } else g.connect(shots);
    s.start(t + (o.wait || 0), at + bufs[f].off, len); s.onended = () => g.disconnect();
    return len / rate;
  }

  // ---- engines: steady loops at a few speeds, cross-faded and nudged to the exact pitch in between
  const engines = new Map();
  const curve = new Float32Array(1025); for (let i = 0; i < 1025; i++) { const x = i / 512 - 1; curve[i] = Math.tanh(2.2 * x + 0.18) - Math.tanh(0.18); }
  function engine(c) {
    const E = ENG[c.eng || c.type] || ENG.polo, bankOf = b => Object.keys(CLIPS).filter(n => n.startsWith('e_' + b + '_')), here = n => { const f = FILES[CLIPS[n][0]]; return !f.map || f.map === map; };
    let names = bankOf(E.bank); if (names.length && !here(names[0])) names = bankOf(ALT[E.bank]); if (!names.length || !names.every(has)) return null;
    const sum = AC.createGain(), drive = AC.createWaveShaper(), lp = AC.createBiquadFilter(), vol = AC.createGain(), pan = AC.createStereoPanner ? AC.createStereoPanner() : AC.createGain();
    drive.curve = curve; lp.type = 'lowpass'; lp.Q.value = 0.4; lp.frequency.value = 1200; vol.gain.value = 0; sum.connect(drive); drive.connect(lp); lp.connect(vol); vol.connect(pan);
    const steps = names.map(n => ({ f: +n.split('_')[2], s: source(n, true), g: AC.createGain(), on: 0 })).sort((a, b) => a.f - b.f);
    for (const q of steps) { q.g.gain.value = 0; q.s.connect(q.g); q.g.connect(sum); q.s.start(0, q.s.loopStart + Math.random() * 1.2); }
    return { E, steps, sum, lp, vol, pan, live: false, rpm: 0, gear: 0, cut: 0, load: 0, sp: 0, v0: 0, type: c.type };
  }
  function drop(e) { for (const q of e.steps) try { q.s.stop(); } catch (_) {} e.pan.disconnect(); }
  const GEARS = { 3: [0.3, 0.6, 1.02], 4: [0.2, 0.4, 0.66, 1.02], 5: [0.15, 0.3, 0.48, 0.7, 1.02] };
  function driveEngine(c, e, dt, st) {
    const E = e.E, v = Math.abs(c.speed) / c.maxSpeed, G = GEARS[E.gears || 5], n = G.length, acc = (Math.abs(c.speed) - e.v0) / Math.max(dt, 1e-3) / (c.accel || 250); e.v0 = Math.abs(c.speed);
    let gas = st.countdown ? (c.gas ? 1 : 0) : c.finished ? (c.player ? 0 : 0.3) : c.gas === undefined ? clamp(0.55 + acc, 0, 1) : c.gas ? 1 : 0;
    // the computer's drivers dab the pedal many times a second: a real foot is steadier
    if (!st.countdown && !st.ears.includes(c)) { e.foot = c.braking ? 0 : (e.foot === undefined ? gas : e.foot + (gas - e.foot) * Math.min(1, dt / 0.6)); gas = e.foot; } else e.foot = undefined;
    if (e.cut > 0) e.cut -= dt;
    else if (e.gear < n - 1 && v > G[e.gear] * 0.94) { e.gear++; e.cut = 0.17; }
    else if (e.gear > 0 && v < G[e.gear - 1] * 0.7) { e.gear--; e.cut = 0.09; }
    // revs follow the wheels, except pulling away (the clutch slips) and on the start line (free to rev)
    let r = v / G[e.gear]; if (e.gear === 0) r = Math.max(r, gas * (st.countdown ? 0.78 : 0.3)); r = clamp(r, 0, 1.12); if (c.boosting) r = Math.min(1.15, r + 0.06);
    e.rpm += (r - e.rpm) * Math.min(1, dt * (st.countdown && !gas ? 3 : e.cut > 0 ? 11 : 9)); e.load += ((e.cut > 0 ? 0.1 : gas) - e.load) * Math.min(1, dt * 12);
    e.hunt = (e.hunt || 0) * 0.93 + (Math.random() - 0.5) * 0.012;   // (never perfectly steady, least of all ticking over)
    return (E.lo + (E.hi - E.lo) * e.rpm) * (1 + e.hunt * (1.5 - Math.min(1, e.rpm)));
  }

  // ---- beds: always running, faded up as needed
  const bed = {}, BEDS = { skid: 0, road: 0, grass: 0, air: 0, roar: 0, sea: 0, wind: 0 };
  function getBed(n) {
    if (bed[n] || !has('L_' + n)) return bed[n];
    const s = source('L_' + n, true), g = AC.createGain(), f = AC.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 18000; g.gain.value = 0; s.connect(f); f.connect(g); g.connect(beds); s.start(0, s.loopStart); return (bed[n] = { s, g, f, v: 0 });
  }
  function setBed(n, v, rate, tc = 0.08) {
    const b = getBed(n), t = AC.currentTime; if (!b) return;
    if (Math.abs(v - b.v) > 0.002 || (v === 0 && b.v)) { b.g.gain.setTargetAtTime(v, t, tc); b.v = v; }
    if (rate && v > 0.002) b.s.playbackRate.setTargetAtTime(rate, t, 0.08);
  }
  // where a thing is, heard from the nearest player here: loudness, left/right, how dulled
  function place(x, y, ears, ref = 130) {
    let best = null; for (const h of ears) { const d = Math.hypot(x - h.x, y - h.y); if (!best || d < best.d) best = { d, h }; }
    if (!best) return { g: 0, pan: 0, far: 1, d: 1e9 };
    const { d, h } = best, side = d > 1 ? (-(x - h.x) * Math.sin(h.angle) + (y - h.y) * Math.cos(h.angle)) / d : 0;
    return { d, h, g: ref / (ref + Math.max(0, d - 70)) * clamp((2600 - d) / 900, 0, 1), pan: side * clamp(d / 160, 0, 0.8), far: clamp((d - 150) / 2200, 0, 1) };
  }

  let acc = 0, amb = 3, wasOn = false, duck = 1;
  // st: { on (racing and not paused), countdown, cars, ears (the players on this machine), quiet (someone's talking), water (0 away..1 beside it), wild (0..1: how high up a bare mountain) }
  function frame(dt, st) {
    acc += dt; if (acc < 0.03) return; dt = Math.min(acc, 0.1); acc = 0;   // 30 times a second is plenty
    const t = AC.currentTime, on = st.on;
    if (on !== wasOn) { cars.gain.setTargetAtTime(on ? 1 : 0, t, on ? 0.12 : 0.06); beds.gain.setTargetAtTime(on ? 1 : 0, t, on ? 0.2 : 0.06); wasOn = on; duck = 1; }
    if (!on) return;
    const dk = st.quiet ? 0.42 : 1; if (dk !== duck) { duck = dk; cars.gain.setTargetAtTime(dk, t, 0.12); beds.gain.setTargetAtTime(dk, t, 0.12); }
    for (const [c, e] of engines) if (!st.cars.includes(c) || c.type !== e.type) { drop(e); engines.delete(c); }
    let skid = 0, skidV = 0, road = 0, grass = 0, wind = 0, roar = 0, fast = 0, lee = 0;   // (lee: tucked in behind somebody, out of the wind)
    for (const c of st.cars) {
      let e = engines.get(c); if (!e) { e = engine(c); if (!e) continue; engines.set(c, e); }
      const mine = st.ears.indexOf(c), p = mine >= 0 ? { g: 1, pan: st.ears.length > 1 ? (mine ? 0.4 : -0.4) : 0, far: 0, d: 0 } : place(c.x, c.y, st.ears);
      let f = driveEngine(c, e, dt, st); const live = p.g > 0.012;
      if (live !== e.live) { e.live = live; if (live) e.pan.connect(cars); else e.pan.disconnect(); }
      if (!live) continue;
      if (mine < 0 && p.d > 1) {   // passing cars drop in pitch, as they do
        const h = p.h, vr = ((c.vx - h.vx) * (c.x - h.x) + (c.vy - h.vy) * (c.y - h.y)) / p.d; f *= 1 / (1 + clamp(vr / SOUND * 0.7, -0.18, 0.18));
      }
      const S = e.steps, lf = Math.log(f); let k = 0; while (k < S.length - 2 && f > S[k + 1].f) k++;
      const u = clamp((lf - Math.log(S[k].f)) / (Math.log(S[k + 1].f) - Math.log(S[k].f)), 0, 1);
      for (let i = 0; i < S.length; i++) {
        const w = i === k ? Math.cos(u * Math.PI / 2) : i === k + 1 ? Math.sin(u * Math.PI / 2) : 0, q = S[i];
        if (w || q.on) { q.g.gain.setTargetAtTime(w, t, 0.025); q.on = w; }
        if (w) q.s.playbackRate.setTargetAtTime(f / q.f, t, 0.025);
      }
      const L = e.load, sunk = c.sunk > 0 ? 0.12 : 1, tone = (380 + e.E.top * (0.12 + 0.36 * L + 0.3 * e.rpm)) * (1 - 0.75 * p.far) * (c.sunk > 0 ? 0.1 : 1);
      e.sum.gain.setTargetAtTime(0.8 + 1.2 * L, t, 0.04); e.lp.frequency.setTargetAtTime(tone, t, 0.05);
      const own = mine >= 0 ? (st.ears.length > 1 ? 0.8 : 1) : 0.95;
      e.vol.gain.setTargetAtTime(e.E.g * p.g * own * sunk * (0.3 + 0.17 * L + 0.2 * e.rpm) * (0.62 + 0.38 * L) * 0.92, t, 0.04);
      if (e.pan.pan) e.pan.pan.setTargetAtTime(p.pan, t, 0.06);
      const v = Math.hypot(c.vx, c.vy), vn = clamp(v / 625, 0, 1.5), slip = v > 60 ? Math.abs(Math.atan2(Math.sin(Math.atan2(c.vy, c.vx) - c.angle), Math.cos(Math.atan2(c.vy, c.vx) - c.angle))) : 0;
      const sl = c.sunk > 0 ? 0 : clamp((Math.min(slip, Math.PI - slip) - 0.13) * 3.2, 0, 1) * clamp((v - 90) / 220, 0, 1), soft = c.offRoad;
      if (!soft && sl * p.g > skid) { skid = sl * p.g; skidV = vn; }
      if (mine >= 0 && !(c.sunk > 0)) {
        fast = Math.max(fast, vn); lee = Math.max(lee, c.tow || 0); if (soft) grass = Math.max(grass, clamp(vn * 1.6, 0, 1)); else road = Math.max(road, vn);
        wind = Math.max(wind, vn * vn); if (soft && sl > 0.2) grass = Math.min(1.2, grass + 0.2); if (c.boosting) roar = 1; else if (c.turbo > 0) roar = Math.max(roar, 0.45);
      }
    }
    setBed('skid', skid * 0.5, 0.86 + 0.26 * skidV, 0.05); setBed('road', clamp(road, 0, 1.1) * 0.34, 0.7 + road * 0.5); setBed('grass', grass * 0.42, 0.75 + fast * 0.5, 0.05);
    setBed('air', Math.min(1.2, wind) * 0.24 * (1 - 0.6 * lee), 0.8 + fast * 0.35, 0.15); setBed('roar', roar * 0.42, 0.9 + fast * 0.15, roar ? 0.05 : 0.16);
    setBed('sea', (st.water || 0) * (map === 'capetown' ? 0.5 : 0.22) * (1 - 0.45 * clamp(fast, 0, 1)), 0, 0.6); setBed('wind', 0.16 + 0.3 * (st.wild || 0), 0, 0.8);
    // now and then: a blackbird, a gull, a bleat over the hedge
    if ((amb -= dt) < 0) {
      const ct = map === 'capetown', r = Math.random(), o = { pan: Math.random() * 1.6 - 0.8, far: 0.25 + Math.random() * 0.35, g: (0.55 + Math.random() * 0.5) * (1 - 0.35 * clamp(fast, 0, 1)) };
      if (ct || (st.water > 0.4 && r < 0.45)) play('gull', o); else if (r < 0.8 - 0.45 * (st.wild || 0)) play('bird', o); else { o.g *= 0.35; o.far += 0.2; play('sheep', o); }
      amb = ct ? 4 + Math.random() * 9 : 3.5 + Math.random() * 8;
    }
  }
  return { ready, play, frame, place, engines, bed, limiter: lim };
}
