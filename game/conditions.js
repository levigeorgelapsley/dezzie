// What the weather's doing: picked on the title screen (or ?cond=evening|rain|night|storm) and remembered. Like the map, it is
// settled as the page loads, because the lighting is set up then; changing it reloads the page.
// wet and night (0..1) are the two numbers everything else goes by. wind: side gusts (units a second at their strongest).
export const CONDS = {
  evening: { id: 'evening', wet: 0, night: 0, wind: 0, name: 'EVENING' },   // (each map as it always was; Cape Town calls it DAY)
  rain: { id: 'rain', wet: 1, night: 0, wind: 0, name: 'RAIN' },
  night: { id: 'night', wet: 0, night: 1, wind: 0, name: 'NIGHT' },
  storm: { id: 'storm', wet: 1, night: 0.75, wind: 1, name: 'STORM' },
};
export const COND_IDS = Object.keys(CONDS);
export const read = k => { try { return localStorage.getItem(k); } catch (_) { return null; } };
export const write = (k, v) => { try { if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); return true; } catch (_) { return false; } };

// online races are always run in the default conditions: grip and wind are rules, and both ends must have the same ones
export function pickCond() {
  const q = location.search, m = q.match(/[?&]cond=(\w+)/), v = /[?&]join=/.test(q) ? 'evening' : m ? m[1] : read('dezzie.cond');
  return CONDS[v] || CONDS.evening;
}
// this page's address with some of its parameters changed (null: left out); everything else (?debug, ?q...) stays
export function pageURL(set) {
  const p = new URLSearchParams(location.search);
  for (const k in set) if (set[k] === null) p.delete(k); else p.set(k, set[k]);
  const s = p.toString(); return location.pathname + (s ? '?' + s : '');
}

// what the weather does to a car. Every one of these is exactly 1 in the dry, so a dry race is the race it always was
export const wetRules = wet => ({
  grip: 1 - 0.52 * wet,     // how fast the car starts going the way it points: longer slides
  hand: 1 - 0.25 * wet,     // the same on the handbrake: easier drifts
  brake: 1 - 0.28 * wet,
  pull: 1 - 0.12 * wet,     // and wheels spinning as it pulls away
  corner: 1 - 0.1 * wet,    // how fast the others dare take a bend
});
// the storm's gusts: a sideways push that swells and dies away (the same for every car, whatever the frame rate). t: ms on the
// game's clock. Returns the wind as x, y; it blows in off the sea and backs round a little
export function gust(t, wind) {
  if (!wind) return null;
  const s = t / 1000, a = 0.35 + 0.35 * Math.sin(s * 0.11) + 0.2 * Math.sin(s * 0.29 + 2);
  const g = Math.max(0, Math.sin(s * 0.62) * 0.55 + Math.sin(s * 1.37 + 1) * 0.35 + Math.sin(s * 0.23 + 4) * 0.3) ** 1.5 * wind;
  return { x: Math.cos(a) * g, y: Math.sin(a) * g, g };
}

// the light: the same names as EVE in index.html, plus fog [from, solid] and exp (exposure). dim: Cape Town's lights are set on another scale
export const LOOKS = {
  rain: { sun: [-0.62, 0.7, 0.2], light: '#dfe6ee', power: 1.5, shade: '#c3cedb', bounce: '#6f7468', fill: 3.1, haze: '#98a4ae', glow: '#a9b3bb', glowK: 1, mid: '#8593a0', top: '#66727f',
    cloud: ['#5f6a75', '#a3adb6'], fog: [500, 3300], exp: 1.5, ct: { power: 0.75, fill: 2.3, exp: 1.12 } },
  night: { sun: [-0.62, 0.5, -0.36], light: '#a9c4ff', power: 1.15, shade: '#6f8fd0', bounce: '#26303c', fill: 0.5, haze: '#1d2b48', glow: '#33496f', glowK: 1, mid: '#14264d', top: '#060d22',
    cloud: ['#0d1730', '#3a4c74'], fog: [900, 4200], exp: 1.75, ct: { power: 0.85, fill: 0.55, exp: 1.25 } },
  storm: { sun: [-0.6, 0.62, 0.3], light: '#9db2cf', power: 0.8, shade: '#7e93b4', bounce: '#2c343c', fill: 1.35, haze: '#3a4854', glow: '#3e4c59', glowK: 1, mid: '#2b3743', top: '#1a232d',
    cloud: ['#161d26', '#465462'], fog: [450, 3300], exp: 1.7, ct: { power: 0.45, fill: 1.0, exp: 1.2 } },
};
