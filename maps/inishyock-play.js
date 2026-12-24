// What makes Inishyock drive differently (maps/inishyock.js), kept out of the main game: the strand's sand and the tide over it,
// cars that leave the ground (the bog road's humps, the pier's ramp, the cliffs) and the shortcut over the old pier.
// index.html asks at a handful of places (search it for ISLE); on the other maps none of this is even loaded.
// Units as in the game: 7.5 to the metre, heights above low water. The same rules for everyone: Dezzie, Nuala and the AI.

const G = 560;          // gravity, units/s²: about a third of what the cars' speed would really call for, so a jump lasts long enough to enjoy
const DEEP = 17;        // water over this deep and it's a swim; anything less only slows and sprays
const FLY = 4;          // this far off the ground the wheels have nothing to push on

export function makeIslePlay({ ISLAND, THEME, S, T, N, meshH, roadEdge, nearestIdx, puff, sfx, buzz, addText, pick, skids, clamp }) {
  const { sd, strandAt, TIDE, SLOPE, CUT } = ISLAND, ss = ISLAND.ss;
  // the pier and the quays: rectangles with a height at each end, over the terrain
  const DK = ISLAND.DECKS.map(d => { const ax = d.a[0] * S, ay = d.a[1] * S, dx = d.b[0] * S - ax, dy = d.b[1] * S - ay, L = Math.hypot(dx, dy); return { ...d, ax, ay, ux: dx / L, uy: dy / L, L }; });
  const box = DK.reduce((m, d) => [Math.min(m[0], d.ax, d.ax + d.ux * d.L), Math.min(m[1], d.ay, d.ay + d.uy * d.L), Math.max(m[2], d.ax, d.ax + d.ux * d.L), Math.max(m[3], d.ay, d.ay + d.uy * d.L)], [1e9, 1e9, -1e9, -1e9]);
  function deckH(x, y) {
    if (x < box[0] - 90 || y < box[1] - 90 || x > box[2] + 90 || y > box[3] + 90) return -1e9;
    let h = -1e9;
    for (const d of DK) { const s = (x - d.ax) * d.ux + (y - d.ay) * d.uy, o = (y - d.ay) * d.ux - (x - d.ax) * d.uy; if (s >= 0 && s <= d.L && o >= -d.hw && o <= d.hw) h = Math.max(h, d.h0 + (d.h1 - d.h0) * s / d.L); }
    return h;
  }
  const groundH = (x, y) => Math.max(meshH(x, y), deckH(x, y));

  // which points of the lap are on the sand
  for (const p of T) p.sand = strandAt(p.x / S, p.y / S) > 0.5;
  // the shortcut: where it leaves the lap and comes back to it (point indexes), and its line
  const cut = (() => { const ax = CUT.a[0] * S, ay = CUT.a[1] * S, dx = CUT.b[0] * S - ax, dy = CUT.b[1] * S - ay, L = Math.hypot(dx, dy); return { ax, ay, ux: dx / L, uy: dy / L, L, i0: nearestIdx(CUT.from[0] * S, CUT.from[1] * S)[0], i1: nearestIdx(CUT.to[0] * S, CUT.to[1] * S)[0] }; })();
  const onCut = (x, y) => { const s = (x - cut.ax) * cut.ux + (y - cut.ay) * cut.uy, o = (y - cut.ay) * cut.ux - (x - cut.ax) * cut.uy; return [s, o]; };

  // the checkpoints, by where they are (metres); none between the two ends of the shortcut
  const idx = (x, y) => nearestIdx(x * S, y * S)[0];
  THEME.gates = [0, ...ISLAND.GATES.map(g => idx(...g))].sort((a, b) => a - b);

  const P = {
    bogI: [idx(395, -240), idx(20, -124)], tide: 0, G, DEEP, cut, DK, groundH, deckH,
    // the tide: low on the first lap, coming in as the leader goes round, right up the beach by the time they're back at the strand
    newRace() { P.tide = 0; },
    update(dt, cars, racing) {
      if (!racing) return;
      let lead = 0; for (const c of cars) lead = Math.max(lead, c.prog);
      const want = TIDE * ss(0.3 * N, 0.97 * N, lead); P.tide += clamp(want - P.tide, -2 * dt, 1.2 * dt);
    },
    mouth(x, y) { const [s, o] = onCut(x, y); return s > -130 && s < 420 && Math.abs(o) < 85; },   // (the way onto the pier: no lamps in it)
    sandy: (x, y) => strandAt(x / S, y / S) > 0.5 && sd(x / S, y / S) < 62,
    depth: (x, y) => P.tide - groundH(x, y),
    // firm enough to count as road, away from the road: the whole beach, and the pier
    firm(c) { return c.air > FLY || P.sandy(c.x, c.y) || deckH(c.x, c.y) > meshH(c.x, c.y) + 1; },
    // how the ground under a car drives: v = share of its top speed, g = share of its grip
    surface(c) {
      const o = c.surf || (c.surf = { v: 1, g: 1, kind: '' }), w = c.air > FLY ? -1e9 : P.depth(c.x, c.y);
      if (c.air > FLY) { o.v = 1.1; o.g = 0.04; o.kind = 'air'; }
      else if (w > 0 && deckH(c.x, c.y) < -1e8) { o.v = clamp(0.86 - w * 0.03, 0.42, 0.86); o.g = 0.66; o.kind = 'water'; }
      else if (P.sandy(c.x, c.y)) { const dry = ss(5.5, 11, -w); o.v = 1.04 - 0.24 * dry; o.g = 0.84 - 0.2 * dry; o.kind = dry > 0.5 ? 'dry' : 'wet'; }   // (firm for some 120 units up from the water's edge, soft above that)
      else { o.v = 1; o.g = 1; o.kind = ''; }
      return o;
    },
    // up and down: the wheels follow the ground, and when it drops away faster than they can fall, the car is in the air
    step(c, dt) {
      const g = groundH(c.x, c.y), jump = Math.hypot(c.x - (c.ox ?? c.x), c.y - (c.oy ?? c.y)); c.ox = c.x; c.oy = c.y;
      if (c.zz === undefined || jump > 80) { c.zz = c.gg = g; c.vz = 0; c.air = 0; c.airT = 0; return; }
      if (c.air > 0 && g - c.zz > 13 && deckH(c.x, c.y) === g) {   // short of the far side: it meets the end of the pier, not the top of it
        const v = Math.hypot(c.vx, c.vy); c.x = c.ox -= c.vx * dt * 1.6; c.y = c.oy -= c.vy * dt * 1.6; c.vx *= -0.22; c.vy *= -0.22; c.speed *= -0.22; c.vz = Math.min(c.vz, -40); c.air = Math.max(c.air, FLY + 1);
        puff(c.x, c.y, 14, '#ddd', 150, 5, 0.5); if (v > 60) sfx('crash', { x: c.x, y: c.y, gap: 0.3 }); if (c.player) { c.shake = 18; buzz(40, c); addText(c.x, c.y - 40, pick(['NOT ENOUGH!', 'SO CLOSE!', 'THAT\'S THE PIER!']), '#fff', 34); } c.gg = groundH(c.x, c.y); return;
      }
      const dk = deckH(c.x, c.y) === g, step = dk !== !!c.dk; c.dk = dk;
      const vg = step || Math.abs(g - c.gg) > 9 ? 0 : clamp((g - c.gg) / Math.max(dt, 1e-3), -420, 420); c.gg = g; c.vz -= G * dt; c.zz += c.vz * dt;   // (a step, on or off a deck, isn't a slope: it mustn't throw the car)
      if (c.zz <= g) {
        const hit = vg - c.vz, was = c.airT || 0; c.zz = g; c.vz = vg; c.air = 0; c.airT = 0;
        if (was > 0.16 && hit > 60) {   // landed: a thump, dust, and a bit of speed gone if it was a hard one
          if (hit > 170) c.speed *= 0.95;
          puff(c.x, c.y, clamp(hit / 14, 5, 18) | 0, 'rgba(150,140,115,.55)', 130, 8, 0.6);
          if (c.player) { c.shake = Math.max(c.shake, Math.min(14, hit / 16)); if (!c.remote && !c.bot) { sfx('thud', { g: clamp(hit / 260, 0.3, 1) }); buzz(20, c); } }
          if (c.player && was > 0.62) { const k = `${was.toFixed(1)}s OF AIR!`; addText(c.x, c.y - 40, k, '#5ad8ff', 34); }
        }
      } else { c.air = c.zz - g; if (c.air > FLY) c.airT = (c.airT || 0) + dt; }
      if (c.air > FLY) { c.slope = 0; return; }
      // sand and spray
      const v = Math.hypot(c.vx, c.vy); if (v < 60 || !c.surf) return; const k = c.surf.kind, ca = Math.cos(c.angle), sa = Math.sin(c.angle), bx = c.x - ca * 24, by = c.y - sa * 24;
      if (k === 'water') { for (const e of [-1, 1]) if (Math.random() < v / 620) puff(c.x - ca * 12 - sa * 20 * e, c.y - sa * 12 + ca * 20 * e, 2, Math.random() < 0.5 ? '#f2fbff' : '#c9e8f4', 70 + v * 0.16, 6, 0.55, 420, 'drop', 5); if (c.player && (c.splT = (c.splT || 0) - dt) < 0) { c.splT = 0.5 + Math.random() * 0.5; if (!c.remote && !c.bot) sfx('splash', { x: c.x, y: c.y, g: 0.22 }); } }
      else if (k === 'dry' && Math.random() < 0.55) puff(bx, by, 1, 'rgba(226,205,158,.6)', 50, 11, 0.8);
      else if (k === 'wet' && Math.random() < 0.3) puff(bx, by, 1, 'rgba(190,176,140,.5)', 60, 5, 0.4, 300, 'drop', 4);
      if (k === 'dry' || k === 'wet') {   // tracks: two lines behind every car, a length at a time (short enough to bend with it)
        const s = c.trk; if (!s || Math.hypot(bx - s[0], by - s[1]) > 34) {
          const w = [bx, by, -sa * 13, ca * 13]; if (s && Math.hypot(bx - s[0], by - s[1]) < 90) for (const e of [-1, 1]) skids().push({ x1: s[0] + s[2] * e, y1: s[1] + s[3] * e, x2: bx + w[2] * e, y2: by + w[3] * e, life: 14 });
          c.trk = w;
        }
      } else c.trk = null;
    },
    // is it a swim? (deep water, and actually down in it: not flying over)
    sinks(c) {
      if (sd(c.x / S, c.y / S) > 6 && !(P.tide > 0 && P.sandy(c.x, c.y))) return false;
      if (P.depth(c.x, c.y) < DEEP || c.zz > P.tide - 4) return false;
      if (c.cut) { c.prog -= ((c.idx - cut.i0 + 4) % N + N) % N; c.idx = (cut.i0 - 4 + N) % N; c.cut = false; if (c.player) c.stats.pierSwims = (c.stats.pierSwims || 0) + 1; }   // (missed the jump: back to where the pier starts)
      c.zz = undefined; return true;
    },
    // where a car on the pier is, as a point of the lap: evenly along from where the shortcut leaves the road to where it comes back.
    // null: not on it. (Without this the checkpoints would see a jump across the lap and put it back.)
    cutAt(c) {
      if (c.sunk > 0) return [c.idx, 0];   // (going down: its place is already settled)
      const [s, o] = onCut(c.x, c.y), n = cut.i1 - cut.i0;
      if (!c.cut) { const d = c.idx - cut.i0; if (!(c.player && s > 20 && s < 420 && Math.abs(o) < 80 && d > -14 && d < 26 && roadEdge(c.x, c.y) > 12)) return null; c.cut = true; c.cutT = 0; }
      if (s < 12 || s > cut.L || Math.abs(o) > 170 || (s > cut.L - 260 && roadEdge(c.x, c.y) < -4) || (s < 200 && roadEdge(c.x, c.y) < -10)) { c.cut = false; if (s > cut.L * 0.8) { c.stats.pier = (c.stats.pier || 0) + 1; return [Math.min(cut.i1, cut.i0 + Math.round(n * s / cut.L)), 0]; } return null; }
      return [cut.i0 + Math.round(n * clamp(s / cut.L, 0, 1)), Math.abs(o)];
    },
    // the AI's line along the strand: wherever the sand is firm just now (side: + is away from the sea there)
    aiLane(c) {
      const p = T[(c.idx + 8) % N]; if (!p.sand) return null;
      const h0 = p.h, want = P.tide + 4 + (c.maxSpeed % 7) * 0.4; return clamp((want - h0) / SLOPE, -122, 108);
    },
    carH: c => (c.zz === undefined ? groundH(c.x, c.y) : Math.max(c.zz, P.tide - 34)),
  };
  return P;
}
