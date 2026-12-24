// Does a controller stay with its player? Two pretend ones of the same model (paste into the console with ?debug=1 on the title, or fetch and eval it).
//   await padsOwnerTest()         everything that doesn't need a reload: a list of [what, passed, detail]
//   padsOwnerBefore()             then reload the page (or pick another map), load this file again, and
//   await padsOwnerAfter()        the same kind of list
// Leave the real controllers alone meanwhile. Whose they were is put back at the end (by padsOwnerAfter, if it was padsOwnerBefore that started it).
(() => {
  const ID = 'Pretend twin (test)', OTHER = 'Pretend stranger (test)', KEY = 'dezzie.pad2.', STASH = 'dezzie.padsOwnerTest';
  const BTN = { A: 0, B: 1, X: 2, Y: 3, back: 8, start: 9, ddown: 13, dleft: 14, dright: 15 }, AXIS = { left: [0, -1], right: [0, 1], up: [1, -1], down: [1, 1] };
  const mk = (index, id = ID) => ({ id, index, connected: true, mapping: 'standard', axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })), timestamp: 0 });
  const $ = id => document.getElementById(id), sleep = t => new Promise(r => setTimeout(r, t));
  let list = [];
  // the game's own look at the controllers, called here so nothing waits for a frame
  const poll = () => DZ.pollPad(), only = (...g) => { list = g; poll(); };
  const set = (g, k, on) => { if (AXIS[k]) g.axes[AXIS[k][0]] = on ? AXIS[k][1] : 0; else g.buttons[BTN[k]] = { pressed: on, value: on ? 1 : 0 }; };
  const tap = (g, k) => { set(g, k, true); poll(); set(g, k, false); poll(); };
  const who = () => DZ.pads.map(P => P.id === null ? '-' : P.idx).join(), owners = o => { DZ.padOwners.splice(0, 2, ...o); DZ.savePadOwners(); };
  const own = (idx, id = ID) => ({ id, idx });
  const plug = () => { const b = i => [{ t: 'b', i }]; localStorage.setItem(KEY + ID, JSON.stringify({ gas: b(0), brake: b(1), drift: b(5), boost: b(4), horn: b(2), yock: b(3), pause: b(9), reset: b(8), mute: b(11), left: b(14), right: b(15), steer: { i: 0, r: 0, s: 1 } })); list = []; navigator.getGamepads = () => list; poll();
    for (let i = 0; i < 4; i++) dispatchEvent(Object.assign(new Event('gamepaddisconnected'), { gamepad: { index: i } })); };   // (real ones plugged in are ahead in the queue: out of it for now)
  const unplug = was => { only(); delete navigator.getGamepads; owners(was); localStorage.removeItem(KEY + ID); localStorage.removeItem(KEY + OTHER); };
  const fresh = (o = [null, null]) => { only(); owners(o); };
  // Y held in the lobby: the second it takes is taken off the clock
  const holdY = g => { set(g, 'Y', true); poll(); const P = DZ.pads.find(P => P.idx === g.index); if (P && P.swapT) P.swapT -= 1500; poll(); };
  const race = async two => { DZ.startRace(two); for (let i = 0; i < 40 && DZ.state !== 'countdown'; i++) await sleep(50); };   // (it waits for a picked vehicle's model)
  const drive = (g, c) => { for (let i = 0; i < 200 && DZ.state === 'countdown'; i++) DZ.update(1 / 30); const x = c.x, y = c.y; set(g, 'A', true); poll(); for (let i = 0; i < 45; i++) DZ.update(1 / 30); set(g, 'A', false); poll(); return Math.hypot(c.x - x, c.y - y); };
  const menuMoves = g => { const s = DZ.MENU.nav.sel; tap(g, 'down'); return DZ.MENU.nav.sel && DZ.MENU.nav.sel !== s; };

  window.padsOwnerTest = async () => {
    if (DZ.state !== 'title') return [['start from the title', false, DZ.state]];
    const out = [], ok = (what, pass, detail = who()) => out.push([what, !!pass, String(detail)]), is = (what, want) => ok(what, who() === want, who() + (who() === want ? '' : ' instead of ' + want));
    const a = mk(0), b = mk(1), c = mk(2), z = mk(2, OTHER), before = JSON.parse(JSON.stringify(DZ.padOwners));
    plug();
    try {
      fresh(); only(a); is('first one in is P1', '0,-'); only(a, b); is('second is P2', '0,1');
      fresh(); only(a, b); is('both in the same look, nobody pressing', '0,1');
      fresh(); set(b, 'A', true); only(a, b); set(b, 'A', false); poll(); is('both in the same look: the one being pressed is P1', '1,0');

      fresh(); only(a, b); only(b); is('P1 asleep: P2 doesn\'t slide over', '-,1'); only(a, b); is('P1 back', '0,1');
      only(a); is('P2 asleep', '0,-'); only(a, b); is('P2 back', '0,1');
      only(); only(b); is('both asleep, P2 wakes first', '-,1'); only(a, b); is('then P1', '0,1');
      only(b); only(b, c); is('P1 back under another index', '2,1');

      fresh(); only(a, b); only(a, b, c); only(b, c); is('a third pad lying about doesn\'t take a sleeper\'s place', '-,1'); tap(c, 'A'); is('...nor by pressing on the title', '-,1'); only(a, b, c); is('P1 back, with the third there', '0,1');
      fresh([own(0), own(1)]); only(a); only(a, z); is('title: another make lying there gets no place', '0,-'); tap(z, 'A'); is('title: it gets the empty one by pressing', '0,2'); if (DZ.padSetup) $('psCancel').click();
      fresh([own(0), null]); only(b); is('a twin of a pad that\'s asleep is somebody new: P2', '-,1'); only(a, b); is('and P1 still gets P1', '0,1');
      fresh([own(0), own(1)]); set(z, 'A', true); only(z); set(z, 'A', false); is('a stranger on its own gets a place when it presses', '2,-'); if (DZ.padSetup) $('psCancel').click();

      // one controller, remembered as P2's
      fresh([own(0), own(1)]); only(b); is('P2\'s pad wakes first after a load', '-,1'); ok('P2\'s pad alone works the menu', menuMoves(b), DZ.MENU.nav.sel && DZ.MENU.nav.sel.id);
      await race(false); const d1 = drive(b, DZ.player); ok('P2\'s pad alone drives in 1-player', !DZ.TWO && d1 > 10, Math.round(d1)); only(); ok('and it pauses when that drops out', DZ.paused); only(b); is('back again', '-,1'); DZ.quitRace(); ok('title', DZ.state === 'title', DZ.state);

      // the lobby
      fresh(); only(a, b); DZ.openLobby(); for (const k of ['right', 'left', 'dright', 'dleft']) { tap(a, k); tap(b, k); } is('lobby: left and right swap nothing', '0,1');
      tap(a, 'Y'); is('lobby: a tap of Y doesn\'t either', '0,1'); holdY(a); is('lobby: holding Y does', '1,0'); poll(); poll(); is('lobby: once', '1,0'); ok('lobby: and is remembered', JSON.parse(localStorage.getItem('dezzie.padOwners')).map(o => o.idx).join() === '1,0', localStorage.getItem('dezzie.padOwners')); set(a, 'Y', false); poll();
      only(); only(a); is('after a swap, asleep and back', '-,0'); only(a, b); is('both', '1,0'); $('lobbySwap').click(); is('lobby: the button swaps', '0,1');
      set(a, 'Y', true); set(b, 'Y', true); poll(); for (const P of DZ.pads) P.swapT -= 1500; poll(); poll(); is('lobby: both holding Y is one swap', '1,0'); set(a, 'Y', false); set(b, 'Y', false); poll(); $('lobbySwap').click(); is('lobby: back round', '0,1');
      tap(b, 'A'); ok('lobby: A joins the right one', DZ.pads[1].joined && !DZ.pads[0].joined && DZ.state === 'lobby');
      tap(b, 'back'); ok('lobby: Back sets up P2\'s buttons', DZ.padSetup && DZ.padSetup.P.slot === 1); DZ.swapPads(); is('no swapping during that', '0,1'); $('psCancel').click(); ok('set-up closed', !DZ.padSetup);
      only(a); only(a, z); is('lobby: a stranger doesn\'t take a sleeper\'s place by being there', '0,-'); tap(z, 'A'); is('lobby: it does by pressing', '0,2'); ok('and is asked for its buttons, as P2', DZ.padSetup && DZ.padSetup.P.slot === 1); if (DZ.padSetup) $('psCancel').click();
      $('lobbyBack').click();

      // a race, another, and back
      fresh(); only(a, b); DZ.openLobby(); await race(true); is('race', '0,1'); const d2 = drive(b, DZ.humans[1]); ok('P2\'s pad drives P2', DZ.TWO && d2 > 10, Math.round(d2)); set(b, 'A', true); poll(); ok('and only P2', DZ.pads[1].up > 0 && DZ.pads[0].up === 0); set(b, 'A', false); poll();
      await race(true); is('rematch', '0,1'); only(b); ok('P1 drops out: paused', DZ.paused); is('P2 stays P2', '-,1'); only(a, b); is('P1 back in the race', '0,1'); DZ.quitRace(); is('title again', '0,1'); DZ.openLobby(); is('lobby again', '0,1'); $('lobbyBack').click();
    } catch (e) { ok('no errors', false, e.stack || e); }
    if (DZ.padSetup) $('psCancel').click(); if (DZ.paused) DZ.quitRace(); if (DZ.state === 'lobby') $('lobbyBack').click();
    unplug(before); return out;
  };
  window.padsOwnerBefore = () => {
    if (!sessionStorage.getItem(STASH)) sessionStorage.setItem(STASH, JSON.stringify(DZ.padOwners));
    plug(); fresh(); only(mk(0), mk(1)); DZ.openLobby(); DZ.swapPads(); $('lobbyBack').click(); return 'P1,P2 = ' + who() + ' (should be 1,0). Now reload.';
  };
  window.padsOwnerAfter = async () => {
    const was = sessionStorage.getItem(STASH); if (!was) return [['padsOwnerBefore() first', false, '']];
    const out = [], is = (what, want) => out.push([what, who() === want, who() + (who() === want ? '' : ' instead of ' + want)]), a = mk(0), b = mk(1), o = JSON.parse(localStorage.getItem('dezzie.padOwners') || 'null');
    out.push(['remembered over the reload', !!o && o.every(Boolean) && o.map(q => q.idx).join() === '1,0' && DZ.padOwners.every(q => q && q.id === ID), JSON.stringify(o)]);
    plug(); only(a); is('P2\'s wakes first: P2', '-,0'); out.push(['and works the menu', !!menuMoves(a), DZ.MENU.nav.sel ? DZ.MENU.nav.sel.id : '']); only(a, b); is('then P1\'s', '1,0');
    fresh([own(1), own(0)]); set(a, 'A', true); only(a, b); set(a, 'A', false); poll(); is('both in the same look, P2 pressing', '1,0');
    unplug(JSON.parse(was)); sessionStorage.removeItem(STASH); return out;
  };
})();
