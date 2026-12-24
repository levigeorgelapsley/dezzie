// Every vehicle a person can pick, as plain data, and where each one's model comes from.
//
//   id, name, blurb, kind ('car' | 'bike' | 'quad'), plate (za: its plate in Cape Town), stats (1..5, only for the bars)
//   model     the model's key: real/cars.js, real/capetown-cars.js, real/bikes.js or real/garage-cars.js (SOURCES, below)
//   maps      null = every map, or a list of map ids
//   maxSpeed, accel, turn, mass   as in the game's own cars (the Polo: 625, 250, 2.05, 1). grip: 1 = the Polo's
//   len, wid  what knocks people over; r: the circle that hits walls and other cars (the Polo: 22)
//   engine    a key of ENG in sound/sound.js
// and, only where one differs from the Polo:
//   off       share of the top speed it keeps on grass or sand (0.5); offGrip: how well it holds on there (1)
//   fill      how fast the boost fills by itself (1)
//   leans     a two-wheeler that leans into corners and can throw its rider (game/bike.js)
//   paints    colours to pick from besides its own; dot: its colour on the minimap; tall: the camera and name tag sit higher
//   smoke     [colour, how often, how far back]; horn: a kind in playHorn below
//
// Each has something it's good at and something it isn't. tools/bot.js laps: all but the jokes (joke: true) are within
// about 8% of the Polo, except the racer, up to 11% quicker where it stays upright (Cape Town, Mamore): it's the one that throws you.
// The Polo's, the van's, the Cortina's and the Kombi's own numbers are only used when they're picked
// somewhere other than their usual seat: in it, newRace0 in index.html builds them exactly as it always has.
const CARPAINT = ['#c9ced3', '#1d47c9', '#b3122a', '#1f7a3a', '#f2d21b', '#22252b'];
export const VEHICLES = [
  { id: 'polo', name: 'THE POLO', blurb: 'Orange, 2018, one careful owner. That was before Dezzie.', kind: 'car', model: 'polo', maps: null,
    maxSpeed: 625, accel: 250, turn: 2.05, grip: 1, mass: 1, len: 68, wid: 34, r: 22, engine: 'polo', stats: { speed: 3, accel: 3, grip: 3, weight: 3 }, plate: '181-DL-2228', za: 'CA 181-228', paints: CARPAINT, dot: '#ff7b00', horn: 'horn_polo' },
  { id: 'cortina', name: 'THE CORTINA', blurb: 'Mustard. Goes like a train, corners like one as well.', kind: 'car', model: 'cortina', maps: null,
    maxSpeed: 640, accel: 262, turn: 2, grip: 0.9, mass: 1.1, len: 75, wid: 33, r: 22, engine: 'cortina', stats: { speed: 4, accel: 3, grip: 2, weight: 3 }, plate: '74-DL-1975', za: 'CA 74-1975', dot: '#f2b630', horn: 'horn_old' },
  { id: 'van', name: 'THE POST VAN', blurb: 'Every parcel in it is marked FRAGILE. Every parcel in it is broke.', kind: 'car', model: 'van', maps: null,
    maxSpeed: 615, accel: 240, turn: 2.05, grip: 1, mass: 1.5, len: 70, wid: 34, r: 22, engine: 'van', stats: { speed: 3, accel: 2, grip: 3, weight: 4 }, plate: '06-DL-POST', za: 'CA 06-POST', paints: ['#e9e7df', '#1d47c9', '#b3122a', '#f2d21b'], dot: '#2fb14a', tall: true, horn: 'horn_van' },
  { id: 'kombi', name: 'THE KOMBI', blurb: 'Smells of surf wax. Leans on people at junctions.', kind: 'car', model: 'kombi', maps: null,
    maxSpeed: 610, accel: 238, turn: 2.1, grip: 1, mass: 1.5, len: 78, wid: 34, r: 22, engine: 'kombi', stats: { speed: 3, accel: 2, grip: 3, weight: 4 }, plate: '69-DL-4200', za: 'CA 69-4200', dot: '#5ac8f0', tall: true, horn: 'horn_old' },
  { id: 'racer', name: 'THE CROTCH ROCKET', blurb: 'For the man of 84 who has everything, and is prepared to lose it.', kind: 'bike', model: 'racer', maps: null,
    maxSpeed: 660, accel: 380, turn: 1.95, grip: 1, mass: 0.42, len: 34, wid: 13, r: 13, engine: 'racer', stats: { speed: 5, accel: 5, grip: 3, weight: 1 }, plate: '26-DL-84', za: 'CA 221-46', off: 0.36, offGrip: 0.6, leans: true, dot: '#ff3b5c', horn: 'bike' },
  { id: 'tourer', name: 'THE GRAND TOURER', blurb: 'Panniers packed for Mongolia. Never been past Letterkenny.', kind: 'bike', model: 'tourer', maps: null,
    maxSpeed: 632, accel: 310, turn: 2, grip: 1.05, mass: 0.6, len: 38, wid: 17, r: 14, engine: 'tourer', stats: { speed: 4, accel: 4, grip: 4, weight: 2 }, plate: '141-DL-7000', za: 'CA 192-125', off: 0.6, offGrip: 0.95, leans: true, dot: '#c9a36a', horn: 'bike' },
  { id: 'vintage', name: 'THE COMBINATION', blurb: 'A twin older than the road, with a sheepdog in the sidecar giving directions.', kind: 'bike', model: 'vintage', maps: null,
    maxSpeed: 618, accel: 262, turn: 2.15, grip: 1.05, mass: 0.75, len: 38, wid: 28, r: 18, engine: 'vintage', stats: { speed: 3, accel: 3, grip: 4, weight: 2 }, plate: 'IH 1941', za: 'CA 1954', off: 0.5, dot: '#8a1f24', smoke: ['rgba(150,150,150,.4)', 0.2, 16], horn: 'bark' },
  { id: 'quad', name: 'THE FARM QUAD', blurb: 'Insured for the back field only. So stay in the back field.', kind: 'quad', model: 'quad', maps: null,
    maxSpeed: 605, accel: 300, turn: 2.3, grip: 0.95, mass: 0.65, len: 38, wid: 22, r: 16, engine: 'quad', stats: { speed: 2, accel: 4, grip: 4, weight: 2 }, plate: 'DL SHEEP', za: 'DL SHEEP', off: 0.8, offGrip: 1.9, dot: '#c8302a', horn: 'bike' },
  { id: 'corolla', name: 'THE TWIN CAM', blurb: 'Rear drive, two doors, no insurance company will discuss it.', kind: 'car', model: 'corolla', maps: null,
    maxSpeed: 640, accel: 275, turn: 2.25, grip: 0.88, mass: 0.85, len: 66, wid: 32, r: 21, engine: 'corolla', stats: { speed: 4, accel: 4, grip: 1, weight: 2 }, plate: '86-DL-8686', za: 'CA 86-086', dot: '#f4f4f4', horn: 'horn_polo' },
  { id: 'subaru', name: 'THE BOY RACER', blurb: 'Lifted off Young Ciarán. He\'ll get it back when he moves his gate.', kind: 'car', model: 'subaru', maps: null,
    maxSpeed: 645, accel: 265, turn: 2.1, grip: 1.1, mass: 1.1, len: 68, wid: 34, r: 22, engine: 'subaru', stats: { speed: 4, accel: 4, grip: 4, weight: 3 }, plate: '02-DL-555', za: 'CA 02-555', fill: 0.6, paints: ['#b3122a', '#e9e7df', '#1f7a3a', '#22252b'], dot: '#4a7aff', horn: 'horn_polo' },
  { id: 'micra', name: 'THE WEE CAR', blurb: 'Bridie\'s. Three thousand miles, all of them to Mass.', kind: 'car', model: 'micra', maps: null,
    maxSpeed: 595, accel: 255, turn: 2.45, grip: 1.15, mass: 0.85, len: 60, wid: 32, r: 20, engine: 'micra', stats: { speed: 2, accel: 3, grip: 5, weight: 2 }, plate: '99-DL-1040', za: 'CA 99-104', paints: CARPAINT, dot: '#d6a6e6', horn: 'horn_polo' },
  { id: 'beetle', name: 'THE BEETLE', blurb: 'The engine\'s in the boot. Nobody\'s told Dezzie.', kind: 'car', model: 'beetle', maps: null,
    maxSpeed: 595, accel: 250, turn: 2.35, grip: 1.05, mass: 0.9, len: 68, wid: 30, r: 20, engine: 'beetle', stats: { speed: 2, accel: 3, grip: 4, weight: 2 }, plate: '68-DL-53', za: 'CA 68-053', dot: '#9cc8ff', horn: 'horn_old' },
  { id: 'valiant', name: 'THE BIG SEDAN', blurb: 'Three gears, two ashtrays, one direction.', kind: 'car', model: 'valiant', maps: null,
    maxSpeed: 645, accel: 255, turn: 1.9, grip: 0.9, mass: 1.5, len: 85, wid: 36, r: 23, engine: 'valiant', stats: { speed: 5, accel: 3, grip: 2, weight: 4 }, plate: '71-DL-360', za: 'CA 71-360', dot: '#b0242f', horn: 'horn_old' },
  { id: 'bakkie', name: 'THE BAKKIE', blurb: 'There\'s a braai in the back, and it is lit.', kind: 'car', model: 'bakkie', maps: null,
    maxSpeed: 605, accel: 250, turn: 2.2, grip: 1, mass: 1.3, len: 68, wid: 30, r: 21, engine: 'bakkie', stats: { speed: 2, accel: 3, grip: 3, weight: 4 }, plate: '73-DL-1200', za: 'CA 73-120', off: 0.66, offGrip: 1.3, dot: '#f4f4f4', horn: 'horn_old' },
  { id: 'hiace', name: 'THE BUILDER\'S VAN', blurb: 'Doing your extension. Has been since 2019.', kind: 'car', model: 'hiace', maps: null,
    maxSpeed: 620, accel: 232, turn: 2, grip: 0.95, mass: 1.9, len: 78, wid: 34, r: 23, engine: 'hiace', stats: { speed: 3, accel: 2, grip: 2, weight: 5 }, plate: '98-DL-1066', za: 'CA 04-CASH', dot: '#e6e6e0', tall: true, smoke: ['rgba(50,50,50,.5)', 0.3, 38], horn: 'horn_van' },
  { id: 'landy', name: 'THE OUL\' FOUR BY FOUR', blurb: 'It isn\'t brown. That comes off with a hose, if you\'re let.', kind: 'car', model: 'landy', maps: null,
    maxSpeed: 595, accel: 250, turn: 2.1, grip: 1.05, mass: 1.7, len: 66, wid: 34, r: 22, engine: 'landy', stats: { speed: 2, accel: 3, grip: 4, weight: 5 }, plate: '79-IH-4X4', za: 'CA 78-MUD', off: 0.76, offGrip: 1.7, dot: '#6f8a4a', tall: true, smoke: ['rgba(40,40,40,.5)', 0.25, 34], horn: 'horn_van' },
  { id: 'tractor', name: 'BIG PACKIE\'S TRACTOR', blurb: 'Slow as a wet week. Nothing in its way ever stays in its way.', kind: 'car', model: 'tractor', maps: null, joke: true,
    maxSpeed: 545, accel: 235, turn: 2.35, grip: 1.1, mass: 5, len: 64, wid: 32, r: 23, engine: 'tractor', stats: { speed: 1, accel: 2, grip: 4, weight: 5 }, plate: '96-DL-PACK', za: 'CA 96-PACK', off: 0.84, offGrip: 1.8, paints: ['#1c6b2c', '#1d5fa8', '#e07a1a'], dot: '#ff2a3a', tall: true, horn: 'horn_big' },
  { id: 'honda50', name: 'THE OUL\' FIFTY', blurb: 'Eggs in the crate, so mind the corners. Boosts forever on the smell of petrol.', kind: 'bike', model: 'honda50', maps: null, joke: true,
    maxSpeed: 535, accel: 225, turn: 2.35, grip: 1.05, mass: 0.35, len: 30, wid: 13, r: 12, engine: 'fifty', stats: { speed: 1, accel: 2, grip: 4, weight: 1 }, plate: 'ZP 1950', za: 'CA 50', off: 0.5, offGrip: 0.8, fill: 5, leans: true, dot: '#6cc4ff', smoke: ['rgba(170,180,200,.45)', 0.3, 15], horn: 'meep' },
  { id: 'icecream', name: 'THE ICE CREAM VAN', blurb: 'Sound the chime and they all come running. That\'s the problem.', kind: 'car', model: 'icecream', maps: null, joke: true,
    maxSpeed: 555, accel: 215, turn: 2.05, grip: 0.9, mass: 1.8, len: 74, wid: 34, r: 23, engine: 'icecream', stats: { speed: 1, accel: 1, grip: 2, weight: 4 }, plate: '99-DL-9999', za: 'CA 89-099', dot: '#ffb3d1', tall: true, horn: 'chime' },
  { id: 'hearse', name: 'THE HEARSE', blurb: 'Sound the horn and the others slow down out of respect.', kind: 'car', model: 'hearse', maps: null, joke: true,
    maxSpeed: 585, accel: 205, turn: 1.85, grip: 1, mass: 1.7, len: 92, wid: 34, r: 23, engine: 'hearse', stats: { speed: 2, accel: 1, grip: 3, weight: 5 }, plate: '50-DL-RIP', za: 'CA 95-RIP', dot: '#3a3a44', horn: 'toll' },
];
export const vehById = id => VEHICLES.find(v => v.id === id) || null;
// what they say once they're off the bike and sitting on the road
export const FALL_QUIPS = {
  dezzie: ['Me good hip!', 'I meant to do that!', 'I\'m grand! I\'m grand!', 'Did anybody see that?', 'That\'s the good hip gone!', 'Who moved the road?', 'I\'ll walk it off!'],
  nuala: ['Mind me elbow!', 'Return to sender!', 'I\'m grand, pet!', 'Handle with care!', 'Not a word to the postmaster!', 'That\'s going in the report!'],
};

// ---------------------------------------------------------------- models: only the files that a picked vehicle needs are fetched
const SOURCES = {
  cars: { keys: ['polo', 'van', 'micra', 'subaru', 'tractor'], url: '../real/cars.js', make: (m, H) => m.makeCars(H.today) },
  capetown: { keys: ['cortina', 'kombi', 'beetle', 'valiant', 'bakkie'], url: '../real/capetown-cars.js', make: (m, H) => import('../real/cars.js').then(c => c.makeCars(Object.assign({}, H.today, { cast: m.CAPE_CARS }))) },
  bikes: { keys: ['honda50', 'racer', 'tourer', 'vintage', 'quad'], url: '../real/bikes.js', make: (m, H) => m.makeBikes(H.today), specs: m => m.BIKE_SPECS },
  garage: { keys: ['hiace', 'corolla', 'landy', 'icecream', 'hearse'], url: '../real/garage-cars.js', make: (m, H) => m.makeGarageCars(H.today), specs: m => m.GARAGE_SPECS },
};
// into: the map's own model table (CTB), which gets the new builders added to it; what's there already is left alone.
// load(model) says whether there's now a model for it. A file that isn't there, or is broken, is only a warning: they drive a Polo's body.
export function vehLoader(into, H) {
  const done = {};
  return function load(model) {
    if (into[model]) return Promise.resolve(true);
    const s = Object.values(SOURCES).find(s => s.keys.includes(model)); if (!s) return Promise.resolve(false);
    if (!done[s.url]) done[s.url] = import(s.url).then(async m => {
      const out = await s.make(m, H), size = s.specs ? s.specs(m) || {} : {};
      for (const k of s.keys) { if (out[k] && !into[k]) into[k] = out[k]; const v = VEHICLES.find(v => v.model === k); if (v && size[k]) { v.len = size[k].len; v.wid = size[k].wid; } }   // (as long and wide as it was really built)
    }).catch(e => { console.warn('No model for ' + model + ':', e.message); if (!navigator.onLine) delete done[s.url]; });
    return done[s.url].then(() => !!into[model]);
  };
}

// ---------------------------------------------------------------- horns. The recorded ones by name; the rest are played here on a few oscillators
// "Molly Malone" (traditional), as an ice cream van's tinny music box plays it: [semitones above the G below middle C, beats]
const MOLLY = [[7, 1], [12, 1], [12, 1], [12, 1], [12, 1], [16, 1], [12, 1], [14, 1], [14, 1], [14, 1], [14, 1], [17, 1], [14, 2]];
function note(H, f, at, len, g, type = 'sine') {
  const o = H.AC.createOscillator(), a = H.AC.createGain(), t = H.AC.currentTime + at; o.type = type; o.frequency.value = f;
  a.gain.setValueAtTime(0, t); a.gain.linearRampToValueAtTime(g, t + 0.012); a.gain.exponentialRampToValueAtTime(0.0008, t + len);
  o.connect(a); a.connect(H.out); o.start(t); o.stop(t + len + 0.05);
}
const lastTune = {};
export function playHorn(kind, H) {   // H: { AC, out, sfx, sea }; g: how loud from here (0..1)
  const g = H.g === undefined ? 1 : H.g, AC = H.AC;
  // (each map only has its own horns: the nearest one, for a car that's away from home)
  const beep = (n, r = 1) => n === 'horn_big' ? H.sfx(n, r) : H.sea && n !== 'horn_old' ? H.sfx('horn_old', r * (n === 'horn_van' ? 0.9 : 1.15)) : !H.sea && n === 'horn_old' ? H.sfx('horn_polo', r * 0.8) : H.sfx(n, r);
  if (/^horn_/.test(kind)) { beep(kind); return; }
  if (kind === 'bark') { beep('horn_polo', 1.45); if (!AC || g < 0.05) return; }
  if (!AC || AC.state !== 'running' || g < 0.03) return;
  const now = AC.currentTime, long = { chime: 4.6, toll: 2.2 }[kind] || 0.18; if (now - (lastTune[kind] ?? -9) < long) return; lastTune[kind] = now;
  if (kind === 'bike') { note(H, 415, 0, 0.32, 0.12 * g, 'square'); note(H, 523, 0, 0.32, 0.09 * g, 'square'); }
  else if (kind === 'meep') { note(H, 690, 0, 0.14, 0.13 * g, 'square'); note(H, 690, 0.18, 0.22, 0.13 * g, 'square'); }
  else if (kind === 'chime') { let t = 0; for (const [n, b] of MOLLY) { const f = 392 * Math.pow(2, n / 12); note(H, f, t, 0.75, 0.13 * g, 'triangle'); note(H, f * 3.01, t, 0.3, 0.035 * g); t += b * 0.32; } }
  else if (kind === 'toll') for (const [m, a, l] of [[1, 0.2, 2.6], [2.02, 0.1, 1.8], [2.99, 0.07, 1.2], [4.2, 0.04, 0.7]]) note(H, 196 * m, 0, l, a * g);
  else if (kind === 'bark') for (const t of [0.35, 0.6]) { note(H, 520, t, 0.1, 0.16 * g, 'sawtooth'); note(H, 310, t + 0.03, 0.12, 0.16 * g, 'sawtooth'); }   // (the dog has views as well)
}
