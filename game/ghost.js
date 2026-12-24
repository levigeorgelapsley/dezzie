// The time trial: laps on your own against your best one, driven by a see-through car. This file times the laps, records the
// car about 15 times a second, keeps the best lap for each map and weather in localStorage, and plays it back.
// A lap runs from line to line with a flying start, timed to a fraction of a frame by how far along the road the car is.
import { read, write } from './conditions.js';

const V = 1, HZ = 15, B = 9;   // format, samples a second, bytes a sample: x, y, angle, place on the lap (16 bits each), flags
// Medal times in seconds [gold, silver, bronze], set against tools/bot.js (which never boosts or drifts): silver is about what it
// does, gold needs the boost and a tidy line. wet: how much longer the same lap takes in the rain. Any other map gets an estimate.
export const MEDALS = {
  donegal: { dry: [97.5, 101, 108], wet: 1.015 },   // (the bot: 101.0 dry, 99.7 wet)
  capetown: { dry: [64, 66.5, 72], wet: 1.015 },    // (66.4, 66.4)
  mamore: { dry: [68, 70.5, 76.5], wet: 1.015 },    // (70.2, 70.9)
  inishyock: { dry: [99.5, 103, 111], wet: 1.01 },  // (102.6, 103.2)
};
export const MEDAL = [['gold', '#ffd700', 'GOLD'], ['silver', '#d5dbe2', 'SILVER'], ['bronze', '#d98d4a', 'BRONZE']];
export function medalTimes(map, wet, T, STEP) {
  let m = MEDALS[map];
  if (!m) {   // a new map: how long a careful driver takes round these bends
    let t = 0; const N = T.length, v = T.map(p => Math.min(612, Math.max(170, 0.62 / Math.max(p.curv, 1e-4))));
    for (let r = 0; r < 2; r++) for (let i = N * 2 - 1; i >= 0; i--) v[i % N] = Math.min(v[i % N], Math.sqrt(v[(i + 1) % N] ** 2 + 2 * 400 * STEP));   // braking for them
    for (let r = 0; r < 2; r++) for (let i = 0; i < N * 2; i++) v[(i + 1) % N] = Math.min(v[(i + 1) % N], Math.sqrt(v[i % N] ** 2 + 2 * 220 * STEP));   // and pulling away
    for (const s of v) t += STEP / s; m = { dry: [t * 0.97, t * 1.03, t * 1.12], wet: 1.04 };
  }
  return m.dry.map(t => Math.round(t * (1 + (m.wet - 1) * wet) * 2) / 2);
}
export const medalFor = (t, times) => { const k = times.findIndex(m => t <= m); return k; };   // 0 gold, 1 silver, 2 bronze, -1 none

const key = (map, cond) => `dezzie.ghost.${map}.${cond}`;
export function loadGhost(map, cond, N, box) {
  try {
    const o = JSON.parse(read(key(map, cond)) || 'null'); if (!o || o.v !== V || o.N !== N || !(o.t > 5)) return null;   // (the road was baked again: that lap was round another one)
    const s = atob(o.d), n = s.length / B; if (n !== Math.floor(n) || n < 10) return null;
    const b = new Uint8Array(s.length); for (let i = 0; i < b.length; i++) b[i] = s.charCodeAt(i);
    const w = new DataView(b.buffer), g = { t: o.t, n, x: new Float32Array(n), y: new Float32Array(n), a: new Float32Array(n), u: new Float32Array(n), f: new Uint8Array(n), hz: o.hz || HZ, at: new Float32Array(N + 1) };
    for (let i = 0; i < n; i++) { const k = i * B; g.x[i] = box[0] + w.getUint16(k) / 65535 * box[2]; g.y[i] = box[1] + w.getUint16(k + 2) / 65535 * box[3]; g.a[i] = w.getUint16(k + 4) / 65536 * Math.PI * 2; g.u[i] = w.getUint16(k + 6) / 65535 * (N + 2) - 1; g.f[i] = b[k + 8]; }
    // when it reached each point of the lap for the first time and didn't come back: what the splits are measured against
    let j = 0; for (let p = 0; p <= N; p++) { while (j < n && g.u[j] < p) j++; if (j >= n) { g.at[p] = p === N ? o.t : NaN; continue; } const u0 = j ? g.u[j - 1] : 0, u1 = g.u[j], f = u1 > u0 ? (p - u0) / (u1 - u0) : 1; g.at[p] = Math.max(0, (j - 1 + Math.min(1, Math.max(0, f))) / g.hz); }
    for (let p = N; p >= 0; p--) if (Number.isNaN(g.at[p])) g.at[p] = p === N ? o.t : Math.min(o.t, g.at[p + 1]);
    return g;
  } catch (_) { return null; }
}
function saveGhost(map, cond, N, box, t, S) {
  const n = S.length / 5, b = new Uint8Array(n * B), w = new DataView(b.buffer), q = v => Math.max(0, Math.min(65535, Math.round(v * 65535)));
  for (let i = 0; i < n; i++) { const k = i * B, j = i * 5; w.setUint16(k, q((S[j] - box[0]) / box[2])); w.setUint16(k + 2, q((S[j + 1] - box[1]) / box[3])); w.setUint16(k + 4, Math.round((((S[j + 2] / (Math.PI * 2)) % 1) + 1) % 1 * 65536) % 65536); w.setUint16(k + 6, q((S[j + 3] + 1) / (N + 2))); b[k + 8] = S[j + 4]; }
  let s = ''; for (let i = 0; i < b.length; i += 4096) s += String.fromCharCode(...b.subarray(i, i + 4096));
  return write(key(map, cond), JSON.stringify({ v: V, N, t: Math.round(t * 1000) / 1000, hz: HZ, d: btoa(s) }));
}
export function bestLap(map, cond, N) { try { const o = JSON.parse(read(key(map, cond)) || 'null'); return o && o.v === V && o.N === N ? o.t : null; } catch (_) { return null; } }
export const fmt2 = t => { const m = Math.floor(t / 60 + 1e-9), s = t - m * 60; return `${m}:${s < 9.995 ? '0' : ''}${s.toFixed(2)}`; };
export const fmtD = d => `${d < 0 ? '−' : '+'}${Math.abs(d).toFixed(2)}`;

// one session: from the countdown until you quit. o: map, cond, N, T, STEP, splits (points of the lap), wet, on: { lap, split }
export function makeTrial(o) {
  const { map, cond, N, T, STEP } = o; let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const p of T) { x0 = Math.min(x0, p.x); y0 = Math.min(y0, p.y); x1 = Math.max(x1, p.x); y1 = Math.max(y1, p.y); }
  const box = [x0 - 1500, y0 - 1500, x1 - x0 + 3000, y1 - y0 + 3000], medals = medalTimes(map, o.wet, T, STEP);
  const tr = { medals, best: null, lap: 0, t: 0, last: null, laps: [], ghost: loadGhost(map, cond, N, box), split: null, splitT: 0, delta: null, saved: true };
  tr.best = tr.ghost ? tr.ghost.t : null; tr.first = tr.best;
  let S = [], uWas = null, lapU = 0, running = false; const P = [0, 0, 0];   // (P: where the car was a step ago)
  // how far round the car is, in points and parts of one (prog is whole points)
  const place = c => { const p = T[((c.prog % N) + N) % N]; return c.prog + Math.max(-1, Math.min(1, ((c.x - p.x) * Math.cos(p.a) + (c.y - p.y) * Math.sin(p.a)) / STEP)); };
  // a sample is taken for its exact moment, part of the way (f) through this step, or the ghost would judder
  const sample = (c, u, f) => { let da = c.angle - P[2]; da = Math.atan2(Math.sin(da), Math.cos(da)); S.push(P[0] + (c.x - P[0]) * f, P[1] + (c.y - P[1]) * f, P[2] + da * f, u, (c.braking ? 1 : 0) | (c.boosting ? 2 : 0)); };
  tr.tick = (c, dt) => { if (uWas === null) { P[0] = c.x; P[1] = c.y; P[2] = c.angle; } step(c, dt); P[0] = c.x; P[1] = c.y; P[2] = c.angle; };
  const step = (c, dt) => {
    const u = place(c); if (uWas === null) uWas = u;
    if (tr.splitT > 0) tr.splitT -= dt;
    if (!running) { if (u >= 0) { running = true; tr.lap = 1; lapU = 0; const k = Math.min(1, Math.max(0, -uWas / Math.max(1e-6, u - uWas))); tr.t = dt * (1 - k); S = []; sample(c, 0, k); } uWas = u; return; }
    const before = tr.t; tr.t += dt;
    const r0 = uWas - lapU, r1 = u - lapU;
    if (r1 >= N) {   // over the line: the part of this step before it belongs to the lap that's done
      const k = Math.min(1, Math.max(0, (N - r0) / Math.max(1e-6, r1 - r0))), time = before + dt * k, was = tr.best, better = was === null || time < was;
      sample(c, N, k); tr.last = time; tr.laps.push(time);
      if (better) { tr.saved = saveGhost(map, cond, N, box, time, S); tr.best = time; const g = loadGhost(map, cond, N, box); if (g) tr.ghost = g; }
      tr.lap++; lapU += N; tr.t = dt * (1 - k); S = []; sample(c, 0, k); tr.delta = null; tr.split = null;
      o.on.lap(time, better, was, medalFor(time, medals)); uWas = u; return;
    }
    for (let ts; (ts = S.length / 5 / HZ) <= tr.t && S.length < 5 * HZ * 900;) { const f = dt > 0 ? Math.min(1, Math.max(0, (ts - before) / dt)) : 1; sample(c, r0 + (r1 - r0) * f, f); }
    // against the ghost, all the time, and called out at each split
    if (tr.ghost) {
      const i = Math.max(0, Math.min(N - 1, Math.floor(r1))); tr.delta = tr.t - (tr.ghost.at[i] + (tr.ghost.at[i + 1] - tr.ghost.at[i]) * Math.min(1, Math.max(0, r1 - i)));
      for (let k = 0; k < o.splits.length; k++) { const s = o.splits[k]; if (r0 < s && r1 >= s) { tr.split = tr.delta; tr.splitT = 2.4; tr.splitN = k + 1; o.on.split(k + 1, tr.delta); } }
    }
    uWas = u;
  };
  // where the ghost is at time t of this lap (null: no ghost, or it's home already)
  const at = { x: 0, y: 0, a: 0, f: 0 };
  tr.pose = () => {
    const g = tr.ghost; if (!g || !running || tr.t > g.t + 0.4) return null;
    const s = Math.min(tr.t * g.hz, g.n - 1), i = Math.min(g.n - 2, Math.floor(s)), f = Math.min(1, s - i), jump = Math.hypot(g.x[i + 1] - g.x[i], g.y[i + 1] - g.y[i]) > 160;   // (put back on the road: no gliding)
    const k = jump ? 0 : f; let da = g.a[i + 1] - g.a[i]; da = Math.atan2(Math.sin(da), Math.cos(da));
    at.x = g.x[i] + (g.x[i + 1] - g.x[i]) * k; at.y = g.y[i] + (g.y[i + 1] - g.y[i]) * k; at.a = g.a[i] + da * k; at.f = g.f[i]; at.v = Math.hypot(g.x[i + 1] - g.x[i], g.y[i + 1] - g.y[i]) * g.hz * (jump ? 0 : 1); return at;
  };
  return tr;
}

// the car itself: any car's shape in pale glass, brighter round its edges, fading as you get right up to it. Its depth is
// drawn first, so you see one clean shape and not the seats and engine through it
export function glassCar(THREE, G, fog, night) {
  const u = { uK: { value: 1 }, uC: { value: new THREE.Color(night ? '#4f9fe0' : '#8fdcff') }, uF: { value: fog } };
  const mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, depthFunc: THREE.LessEqualDepth, uniforms: u,
    vertexShader: 'varying vec3 vN, vP; void main() { vec4 m = modelViewMatrix * vec4(position, 1.0); vP = m.xyz; vN = normalMatrix * normal; gl_Position = projectionMatrix * m; }',
    fragmentShader: `varying vec3 vN, vP; uniform float uK, uF; uniform vec3 uC; void main() { float f = 1.0 - abs(dot(normalize(vN), normalize(vP))); f = f * f; float top = 0.5 + 0.5 * normalize(vN).y;
      gl_FragColor = vec4(uC * (0.55 + 0.35 * top + 0.9 * f), (0.36 + 0.6 * f) * uK * (1.0 - smoothstep(uF * 0.6, uF, length(vP))));
      #include <colorspace_fragment>
    }` });
  const depth = new THREE.MeshBasicMaterial({ colorWrite: false }), out = new THREE.Group(), add = [];
  G.updateMatrixWorld(true); const inv = G.matrixWorld.clone().invert();
  G.traverse(m => { if (m.isMesh && m.visible && m.material && !(m.material.isMeshBasicMaterial)) { let o = m, hid = false; while (o) { if (!o.visible) hid = true; o = o.parent; } if (!hid) add.push(m); } });
  for (const m of add) { const M = inv.clone().multiply(m.matrixWorld);
    for (const [mt, order] of [[depth, 190], [mat, 191]]) { const c = new THREE.Mesh(m.geometry, mt); c.matrixAutoUpdate = false; c.matrix.copy(M); c.renderOrder = order; out.add(c); } }
  out.visible = false; out.userData.k = u.uK; return out;
}

// the time trial's own corner of the HUD: this lap, the best, how far ahead or behind, and the medals
export function drawTrial(ctx, tr, { W, H, rr, touch, kmh, boost, boosting }) {
  const f = (s, b = '') => { ctx.font = `${b} ${s}px ${b ? 'Impact, sans-serif' : 'system-ui, sans-serif'}`; }, col = d => d < 0 ? '#5ee08a' : '#ff7a6a', t = tr.lap ? tr.t : 0;
  const got = tr.best === null ? -1 : medalFor(tr.best, tr.medals), disc = (x, y, r, k, on) => { ctx.globalAlpha = on ? 1 : 0.35; ctx.fillStyle = MEDAL[k][1]; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill(); ctx.globalAlpha = 1; };
  ctx.textAlign = 'left';
  if (touch) {
    ctx.fillStyle = 'rgba(0,0,0,.55)'; rr(8, 8, 178, 86, 10); ctx.fill();
    ctx.fillStyle = '#fff'; f(24, 'bold'); ctx.fillText(fmt2(t), 18, 36); if (tr.delta !== null) { ctx.fillStyle = col(tr.delta); f(18, 'bold'); ctx.fillText(fmtD(tr.delta), 112, 35); }
    ctx.fillStyle = '#ddd'; f(14); ctx.fillText(`Lap ${Math.max(1, tr.lap)}   ${kmh} km/h`, 18, 56); ctx.fillText(tr.best === null ? 'No best yet' : `Best ${fmt2(tr.best)}`, 18, 74); if (got >= 0) disc(170, 69, 6, got, true);
    ctx.fillStyle = 'rgba(255,255,255,.2)'; ctx.fillRect(14, 82, 166, 5); ctx.fillStyle = boosting ? '#ffb000' : '#3cc46a'; ctx.fillRect(14, 82, 166 * boost, 5);
  } else {
    ctx.fillStyle = 'rgba(0,0,0,.55)'; rr(12, 12, 230, 172, 12); ctx.fill();
    ctx.fillStyle = '#ffd400'; f(16, 'bold'); ctx.fillText(`TIME TRIAL · LAP ${Math.max(1, tr.lap)}`, 26, 36);
    ctx.fillStyle = '#fff'; f(34, 'bold'); ctx.fillText(fmt2(t), 26, 72); if (tr.delta !== null) { ctx.fillStyle = col(tr.delta); f(24, 'bold'); ctx.textAlign = 'right'; ctx.fillText(fmtD(tr.delta), 230, 70); ctx.textAlign = 'left'; }
    ctx.fillStyle = '#ddd'; f(16); ctx.fillText(tr.best === null ? 'Best: none yet' : `Best: ${fmt2(tr.best)}`, 26, 96); if (tr.last !== null) { ctx.textAlign = 'right'; ctx.fillStyle = '#aaa'; f(14); ctx.fillText(`last ${fmt2(tr.last)}`, 230, 96); ctx.textAlign = 'left'; }
    MEDAL.forEach(([, , name], k) => { const y = 120 + k * 22, on = got >= 0 && got <= k; disc(34, y - 5, 7, k, on); ctx.fillStyle = on ? '#fff' : '#aaa'; f(15); ctx.fillText(name[0] + name.slice(1).toLowerCase(), 50, y); ctx.textAlign = 'right'; ctx.fillText(fmt2(tr.medals[k]), 230, y); ctx.textAlign = 'left'; });
  }
  if (tr.splitT > 0 && tr.split !== null) {   // called out at each split, in the middle, for a couple of seconds
    const s = touch ? 30 : 44, y = touch ? 40 : 62; ctx.globalAlpha = Math.min(1, tr.splitT * 2); ctx.textAlign = 'center'; f(s, 'bold'); ctx.lineWidth = s / 6; ctx.strokeStyle = '#000'; const x = W / 2, txt = fmtD(tr.split); ctx.strokeText(txt, x, y + (touch ? 0 : 20)); ctx.fillStyle = col(tr.split); ctx.fillText(txt, x, y + (touch ? 0 : 20)); ctx.globalAlpha = 1;
  }
  if (tr.lap === 0) { ctx.textAlign = 'center'; f(touch ? 13 : 16); ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(0,0,0,.7)'; const m = 'The clock starts at the line: hit it flying'; ctx.strokeText(m, W / 2, H * 0.32 + (touch ? 16 : 40)); ctx.fillStyle = '#fff'; ctx.fillText(m, W / 2, H * 0.32 + (touch ? 16 : 40)); }
}
