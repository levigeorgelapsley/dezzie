// "PICK YER VEHICLE": the screen, and who has picked what (localStorage 'dezzie.veh', one choice per player).
// The vehicle turns on a stand in Dezzie's shed, drawn by the game's own renderer straight onto the game's canvas: a small scene of
// its own, and the words are ordinary page elements over the top. While it's open the game's render() hands over to render() here.
// Choosing a map's usual vehicle is kept as "the usual" (null), so changing maps gives that map's own car rather than a stray Polo.
import { VEHICLES, vehById } from './vehicles.js';

const CSS = `
#pick{position:fixed;inset:0;z-index:7;color:#fff;display:grid;grid-template:auto 1fr/minmax(0,1.35fr) minmax(0,1fr);grid-template-areas:'head head' 'stage info';touch-action:none;overflow:hidden}
#pick.hidden{display:none}
#pick .hd{grid-area:head;text-align:center;padding:14px 16px 0} #pick .hd h1{font-size:clamp(28px,4.6vw,60px)} #pick .hd h2{margin:8px 0 0;font-size:clamp(14px,1.8vw,22px)}
#pick .stage{grid-area:stage;position:relative;cursor:grab;touch-action:none;min-height:0}
#pick .arr{position:absolute;top:50%;transform:translateY(-50%);width:60px;height:76px;padding:0;font-size:34px;background:rgba(0,0,0,.5);border:3px solid #ffd400;color:#ffd400;box-shadow:none}
#pick .arr.l{left:14px} #pick .arr.r{right:14px} #pick .arr:active{background:#ff7b00;transform:translateY(-50%)}
#pick .count{position:absolute;left:0;right:0;bottom:14px;text-align:center;font:bold 14px system-ui;opacity:.8;pointer-events:none}
#pick .info{grid-area:info;align-self:center;margin:0 24px 20px 0;padding:18px 22px;background:rgba(10,14,10,.8);border:3px solid #ff7b00;border-radius:14px;min-height:0;max-height:calc(100% - 20px);overflow:auto;box-sizing:border-box}
#pick.p2 .info{border-color:#2fb14a}
body:has(#pick:not(.hidden)) #touch{visibility:hidden}
#pick .nm{font:clamp(24px,3vw,42px)/1.05 Impact,'Arial Black',sans-serif;color:#ffd400;letter-spacing:1px}
#pick .bl{font:17px/1.4 system-ui;margin:8px 0 14px;min-height:2.8em}
#pick .bars{display:grid;grid-template-columns:auto 1fr;gap:7px 12px;align-items:center;font:bold 14px system-ui;letter-spacing:.5px}
#pick .bar{display:grid;grid-template-columns:repeat(5,1fr);gap:4px;height:13px} #pick .bar i{background:rgba(255,255,255,.16);border-radius:3px} #pick .bar i.on{background:#ffd400}
#pick .paints{display:flex;gap:8px;min-height:36px;margin:14px 0 12px;align-items:center;font:bold 14px system-ui} #pick .paints button{width:34px;height:34px;padding:0;border-radius:50%;border:3px solid rgba(255,255,255,.35);box-shadow:none}
#pick .paints button.on{border-color:#ffd400;outline:3px solid #000}
#pick .go{display:flex;gap:10px;flex-wrap:wrap;align-items:center} #pick .go button{font-size:22px;padding:9px 20px} #pick .go button.small{font-size:15px;padding:7px 12px}
#pick .note{font:13px/1.35 system-ui;opacity:.75;margin-top:10px}
@media (max-width:640px) and (orientation:portrait){
  #pick{grid-template:auto minmax(0,1fr) auto/minmax(0,1fr);grid-template-areas:'head' 'stage' 'info'} #pick .info{margin:0 10px 10px;padding:12px 14px;max-height:none} #pick .bl{font-size:15px;margin:5px 0 8px} #pick .paints{margin:9px 0} #pick .arr.l{left:8px} #pick .arr.r{right:8px}}
@media (max-height:520px){
  #pick .hd{padding-top:6px;display:flex;gap:16px;justify-content:center;align-items:baseline} #pick .hd h1{font-size:26px;transform:none} #pick .hd h2{font-size:15px;margin:0}
  #pick .info{padding:9px 14px;margin:0 12px 8px 0;max-height:calc(100% - 8px)} #pick .nm{font-size:23px} #pick .bl{font-size:13px;margin:3px 0 6px;min-height:2.7em} #pick .bars{gap:3px 10px;font-size:12px} #pick .bar{height:9px}
  #pick .paints{margin:6px 0;min-height:30px;font-size:12px} #pick .paints button{width:28px;height:28px} #pick .go button{font-size:18px;padding:6px 14px} #pick .go button.small{font-size:13px;padding:5px 9px} #pick .note{font-size:11px;margin-top:5px} #pick .count{bottom:6px}}
.pickbtn{margin-top:10px}
`;
const KEY = 'dezzie.veh', BARS = [['speed', 'SPEED'], ['accel', 'GET UP AND GO'], ['grip', 'GRIP'], ['weight', 'WEIGHT']];

// H: { THREE, renderer, env, MAP_ID, usual: [P1's, P2's], people: [names], load(model), build(slot, veh, paint) -> buildCar's view,
//      pose(view, dt), size() -> [W, H], state(s?), sfx, honk(veh, slot), kbHint() }
export function makePicker(H) {
  const { THREE } = H, el = document.createElement('div'), st = document.createElement('style'); st.textContent = CSS; document.head.append(st);
  el.id = 'pick'; el.className = 'hidden';
  el.innerHTML = `<div class="hd"><h1>PICK YER VEHICLE</h1><h2></h2></div>
    <div class="stage"><button class="arr l" aria-label="Previous">◀</button><button class="arr r" aria-label="Next">▶</button><div class="count"></div></div>
    <div class="info"><div class="nm"></div><div class="bl"></div><div class="bars"></div><div class="paints"></div>
      <div class="go"><button class="take">TAKE IT<span class="notouch"> (Enter<span class="padonly"> / A</span>)</span></button><button class="small honk">HORN<span class="notouch"> (H<span class="padonly"> / X</span>)</span></button><button class="small back">BACK<span class="notouch"> (Esc<span class="padonly"> / B</span>)</span></button></div>
      <div class="note"></div></div>`;
  document.body.insertBefore(el, document.getElementById('toast'));
  const q = s => el.querySelector(s), LIST = VEHICLES.filter(v => !v.maps || v.maps.includes(H.MAP_ID));
  let busy = null;              // the last pick's model, while it's still being fetched (startRace waits for it)
  const picks = [null, null];   // per player: { id, paint } or null (the usual)
  try { const m = JSON.parse(localStorage.getItem(KEY) || '[]'); for (const k of [0, 1]) if (m[k] && LIST.some(v => v.id === m[k].id)) picks[k] = { id: m[k].id, paint: typeof m[k].paint === 'string' ? m[k].paint : null }; } catch (_) {}
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(picks)); } catch (_) {} };
  function choose(k, id, paint = null) {
    const v = vehById(id); if (!v) return;
    const own = v.paints && v.paints.includes(paint) ? paint : null;
    picks[k] = id === H.usual[k] && !own ? null : { id, paint: own }; save();
    const p = busy = H.load(v.model).then(ok => { if (busy === p) busy = null; return ok; }); return p;
  }
  // what a player is down to drive (null: the usual, just as it always was)
  const chosen = k => { const p = picks[k]; return p ? { veh: vehById(p.id), paint: p.paint } : null; };
  const label = k => { const p = picks[k], v = vehById(p ? p.id : H.usual[k]); return v.name; };

  // ---------------------------------------------------------------- the shed
  let S3 = null;
  function shed() {
    const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(30, 1, 5, 3000), tex = (w, h, fn) => { const c = document.createElement('canvas'); c.width = w; c.height = h; fn(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; };
    // tin sheets with rust running down from the bolts; light from the door falls off to either side
    const tin = tex(1024, 256, (x, w, h) => {
      for (let i = 0; i < w; i += 16) { const g = x.createLinearGradient(i, 0, i + 16, 0); g.addColorStop(0, '#3f4a45'); g.addColorStop(0.45, '#77857c'); g.addColorStop(1, '#39433e'); x.fillStyle = g; x.fillRect(i, 0, 16, h); }
      let s = 7; const r = () => (s = s * 16807 % 2147483647) / 2147483647;
      for (let i = 0; i < 70; i++) { const a = r() * w, b = r() * h * 0.6, l = 20 + r() * 90, g = x.createLinearGradient(0, b, 0, b + l); g.addColorStop(0, 'rgba(140,72,30,.5)'); g.addColorStop(1, 'rgba(140,72,30,0)'); x.fillStyle = g; x.fillRect(a, b, 3 + r() * 9, l); }
      const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, 'rgba(0,0,0,.75)'); g.addColorStop(0.5, 'rgba(0,0,0,.25)'); g.addColorStop(1, 'rgba(0,0,0,.55)'); x.fillStyle = g; x.fillRect(0, 0, w, h);
    });
    tin.wrapS = THREE.RepeatWrapping; tin.repeat.x = 2;
    const flat = o => new THREE.MeshBasicMaterial(Object.assign({ fog: false, toneMapped: false }, o));
    const wall = new THREE.Mesh(new THREE.CylinderGeometry(420, 420, 300, 40, 1, true), flat({ map: tin, side: THREE.BackSide })); wall.position.y = 149; scene.add(wall);
    const floor = new THREE.Mesh(new THREE.CircleGeometry(420, 48).rotateX(-Math.PI / 2), flat({ map: tex(512, 512, (x, w) => {   // concrete, oil, a pool of light
      x.fillStyle = '#6d6a62'; x.fillRect(0, 0, w, w); let s = 3; const r = () => (s = s * 16807 % 2147483647) / 2147483647;
      for (let i = 0; i < 5000; i++) { x.fillStyle = `rgba(${r() < 0.5 ? '0,0,0' : '255,250,235'},${r() * 0.08})`; x.fillRect(r() * w, r() * w, 1 + r() * 3, 1 + r() * 3); }
      for (let i = 0; i < 9; i++) { const a = 90 + r() * 330, b = 90 + r() * 330, d = 8 + r() * 26, g = x.createRadialGradient(a, b, 0, a, b, d); g.addColorStop(0, 'rgba(15,12,10,.6)'); g.addColorStop(1, 'rgba(15,12,10,0)'); x.fillStyle = g; x.fillRect(a - d, b - d, 2 * d, 2 * d); }
      const g = x.createRadialGradient(w / 2, w / 2, 30, w / 2, w / 2, w / 2); g.addColorStop(0, 'rgba(255,240,205,.28)'); g.addColorStop(0.35, 'rgba(0,0,0,.1)'); g.addColorStop(1, 'rgba(0,0,0,.72)'); x.fillStyle = g; x.fillRect(0, 0, w, w); }) }));
    scene.add(floor);
    const turn = new THREE.Group(); scene.add(turn);   // the stand: a steel plate with a hazard-taped edge
    const tape = tex(512, 16, (x, w, h) => { x.fillStyle = '#ffd400'; x.fillRect(0, 0, w, h); x.fillStyle = '#15150f'; for (let i = -16; i < w; i += 32) { x.beginPath(); x.moveTo(i, h); x.lineTo(i + 16, h); x.lineTo(i + 32, 0); x.lineTo(i + 16, 0); x.fill(); } });
    tape.wrapS = THREE.RepeatWrapping; tape.repeat.x = 2;
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(56, 56, 4, 56, 1, true), flat({ map: tape })), top = new THREE.Mesh(new THREE.CircleGeometry(56, 56).rotateX(-Math.PI / 2), flat({ map: tex(256, 256, (x, w) => {
      x.fillStyle = '#4a4e50'; x.fillRect(0, 0, w, w); x.strokeStyle = '#5d6265'; x.lineWidth = 2; for (let a = 0; a < w; a += 16) for (let b = 0; b < w; b += 16) { const k = (a + b) / 16 % 2; x.beginPath(); x.moveTo(a + 4, b + (k ? 4 : 12)); x.lineTo(a + 12, b + (k ? 12 : 4)); x.stroke(); } }) }));
    rim.position.y = -2; turn.add(rim, top); turn.position.y = 4;
    scene.add(new THREE.HemisphereLight('#e6ecff', '#7a6c58', 1.5)); const sun = new THREE.DirectionalLight('#ffe2b4', 4); sun.position.set(120, 260, 190); scene.add(sun);
    S3 = { scene, cam, turn, view: null, a: 0.7, spin: 0.5 };
  }

  // ---------------------------------------------------------------- the screen
  let slot = 0, from = 'title', at = 0, paint = null, want = 0;
  const cur = () => LIST[at];
  function show() {
    const v = cur(), n = ++want; H.sfx('tick');
    q('.nm').textContent = v.name; q('.bl').textContent = v.blurb; q('.count').textContent = `${at + 1} of ${LIST.length}${v.id === H.usual[slot] ? ' · the usual' : ''}`;
    q('.bars').innerHTML = BARS.map(([k, t]) => `<span>${t}</span><span class="bar" role="img" aria-label="${v.stats[k]} out of 5">${[1, 2, 3, 4, 5].map(i => `<i${i <= v.stats[k] ? ' class="on"' : ''}></i>`).join('')}</span>`).join('');
    q('.note').textContent = v.id === H.usual[slot] && !paint ? 'The usual: the one that earns quid, and the one everybody drives online.' : 'For the craic: no quid for races in this one, and online races use the usual motors.';
    const P = q('.paints'); P.innerHTML = v.paints ? 'PAINT ' : 'It only comes in the one colour.';
    if (v.paints) for (const c of [null, ...v.paints]) { const b = document.createElement('button'); b.style.background = c || v.dot; b.className = c === paint ? 'on' : ''; b.title = c ? 'Repaint it' : 'As it came'; b.setAttribute('aria-label', b.title); b.onclick = () => { paint = c; show(); }; P.append(b); }
    H.load(v.model).then(() => { if (n === want && el.className.indexOf('hidden') < 0) stand(v); });
  }
  function clear() { if (S3 && S3.view) { S3.turn.remove(S3.view.G); S3.view = null; } }
  function stand(v) { clear(); const o = S3.view = H.build(slot, v, paint); o.G.position.set(0, 0, 0); o.G.rotation.set(0, 0, 0); S3.turn.add(o.G); }
  function step(d) { at = (at + d + LIST.length) % LIST.length; paint = null; show(); }
  function repaint(d) { const v = cur(); if (!v.paints) return; const all = [null, ...v.paints]; paint = all[(all.indexOf(paint) + d + all.length) % all.length]; show(); }
  function open(k = 0) {
    if (H.state() !== 'title' && H.state() !== 'lobby') return;
    from = H.state(); slot = k; if (!S3) shed();
    const p = picks[k]; at = Math.max(0, LIST.findIndex(v => v.id === (p ? p.id : H.usual[k]))); paint = p ? p.paint : null;
    H.state('pick'); document.getElementById(from).classList.add('hidden'); el.classList.remove('hidden'); el.classList.toggle('p2', k === 1);
    q('.hd h2').textContent = from === 'lobby' ? `P${k + 1} · ${H.people[k].toUpperCase()}` : `WHAT'S ${H.people[k].toUpperCase()} TAKING OUT THE DAY?`; show();
  }
  function close(take) {
    if (el.classList.contains('hidden')) return;
    if (take) { choose(slot, cur().id, paint); H.sfx('ok'); }
    want++; clear(); el.classList.add('hidden'); document.activeElement && document.activeElement.blur && document.activeElement.blur();
    H.state(from); document.getElementById(from).classList.remove('hidden'); labels();
  }
  function key(k) {
    if (k === 'arrowleft' || k === 'a') step(-1); else if (k === 'arrowright' || k === 'd') step(1);
    else if (k === 'arrowup' || k === 'w') repaint(-1); else if (k === 'arrowdown' || k === 's') repaint(1);
    else if (k === 'enter') close(true); else if (k === 'escape') close(false); else if (k === 'h') H.honk(cur(), slot);
  }
  // a controller: stick or D-pad to go through them, up and down (or drift) for the paint, A takes it, B back, horn for the horn
  function pad(hit, flick, vert) { if (vert) repaint(vert); else if (flick) step(flick); else if (hit('gas') || hit('pause')) close(true); else if (hit('brake')) close(false); else if (hit('drift')) repaint(1); else if (hit('horn')) H.honk(cur(), slot); }
  q('.arr.l').onclick = () => step(-1); q('.arr.r').onclick = () => step(1); q('.take').onclick = () => close(true); q('.back').onclick = () => close(false); q('.honk').onclick = e => { e.currentTarget.blur(); H.honk(cur(), slot); };
  for (const b of el.querySelectorAll('button')) b.addEventListener('click', () => b.blur());   // (or Enter would press it again)
  { // drag the stage to turn it, flick it for the next one
    const s = q('.stage'); let id = null, x0 = 0, x1 = 0, t0 = 0;
    s.addEventListener('pointerdown', e => { if (e.target.closest('button')) return; id = e.pointerId; x0 = x1 = e.clientX; t0 = performance.now(); try { s.setPointerCapture(id); } catch (_) {} });
    s.addEventListener('pointermove', e => { if (e.pointerId !== id) return; S3.a += (e.clientX - x1) * 0.011; x1 = e.clientX; S3.spin = 0; });
    const end = e => { if (e.pointerId !== id) return; id = null; const d = x1 - x0; S3.spin = 0.5; if (Math.abs(d) > 45 && performance.now() - t0 < 280) step(d < 0 ? 1 : -1); };
    for (const n of ['pointerup', 'pointercancel']) s.addEventListener(n, end);
  }
  function render(dt) {
    const [W, Hh] = H.size(), r = q('.stage').getBoundingClientRect(), { cam, scene, turn } = S3, asp = r.width / Math.max(1, r.height);
    S3.a += S3.spin * dt; turn.rotation.y = S3.a; if (S3.view) H.pose(S3.view, dt);
    // the camera frames the stage (its middle and size), and draws the shed over the whole window behind the words
    const fit = Math.min(1, asp / 1.25), wide = 30, d = (S3.d = (S3.d || 205) + ((S3.view ? 205 * Math.min(1.08, Math.max(0.66, S3.view.car.len / 68)) : S3.d || 205) - (S3.d || 205)) * Math.min(1, 5 * dt)) / Math.max(0.3, fit); cam.position.set(0, 24 + d * 0.27, d); cam.lookAt(0, 17, 0);
    cam.fov = 2 * Math.atan(Math.tan(wide * Math.PI / 360) * Hh / Math.max(60, r.height)) * 180 / Math.PI; cam.aspect = W / Hh;
    cam.setViewOffset(W, Hh, W / 2 - (r.left + r.width / 2), Hh / 2 - (r.top + r.height / 2), W, Hh); cam.updateProjectionMatrix();
    if (!scene.environment && H.env()) { scene.environment = H.env(); scene.environmentIntensity = 0.5; }
    H.renderer.render(scene, cam);
  }
  // ---------------------------------------------------------------- the ways in: a button on the title, and one on each player's card in the lobby
  const tb = document.createElement('button'); tb.id = 'vehBtn'; tb.className = 'small pickbtn'; tb.onclick = () => open(0);
  { const box = document.createElement('div'); box.append(tb); const a = document.querySelector('#title .acctline'); a.parentNode.insertBefore(box, a); }
  const cards = [1, 2].map(n => {
    const car = document.querySelector(`.pcard.p${n} .car`), own = car.textContent, b = document.createElement('button'), h = document.createElement('div'); b.className = 'small pickbtn'; b.textContent = 'PICK YER VEHICLE'; b.onclick = () => open(n - 1);
    h.innerHTML = n === 1 ? '<kbd>A</kbd><kbd>D</kbd> here to swap yours' : '<kbd>←</kbd><kbd>→</kbd> here to swap yours'; h.style.cssText = 'font-size:13px;opacity:.85;margin-top:6px'; car.after(h, b); b.style.margin = '2px 0 8px'; return { car, own };
  });
  function labels() {
    tb.innerHTML = `PICK YER VEHICLE<span class="notouch"> (K)</span>: <span style="color:#111">${label(0)}</span>`;
    cards.forEach((c, k) => { const p = chosen(k); c.car.textContent = p ? `${p.veh.name} · ${H.MAP_ID === 'capetown' ? p.veh.za : p.veh.plate}` : c.own; });
  }
  // in the lobby both players can go through them at once, on their own keys
  function lobbyKey(k) { const s = { a: [0, -1], d: [0, 1], arrowleft: [1, -1], arrowright: [1, 1] }[k]; if (!s) return false;
    const p = picks[s[0]], i = LIST.findIndex(v => v.id === (p ? p.id : H.usual[s[0]])); choose(s[0], LIST[(i + s[1] + LIST.length) % LIST.length].id); H.sfx('tick'); labels(); return true; }
  labels();
  return { open, close, key, pad, lobbyKey, render, chosen, choose, labels, list: LIST, get busy() { return busy; }, get isOpen() { return !el.classList.contains('hidden'); } };
}
