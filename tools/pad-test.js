// A pretend controller, for going round the menus without a real one (paste into the console with ?debug=1, or fetch and eval it).
//   await padTest()   goes round every screen and gives back a list of [what, passed, detail]
//   PAD.plug(), PAD.tap('A'), PAD.tap('down'), PAD.hold('right', 900), PAD.unplug()   by hand. It's a standard-mapped (Xbox-style) one.
(() => {
  const ID = 'Pretend pad (test)', NAMES = { A: 0, B: 1, X: 2, Y: 3, LB: 4, RB: 5, LT: 6, RT: 7, back: 8, start: 9, R3: 11, dup: 12, ddown: 13, dleft: 14, dright: 15 };
  const g = { id: ID, index: 0, connected: true, mapping: 'standard', axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })), timestamp: 0 };
  const sleep = t => new Promise(r => setTimeout(r, t)), $ = id => document.getElementById(id);
  // two whole turns of the game's own loop, however slowly it's going
  const turns = async (n = 2) => { for (let i = 0; i < n; i++) await new Promise(r => requestAnimationFrame(() => r())); };
  const set = (k, on) => { const ax = { left: [0, -1], right: [0, 1], up: [1, -1], down: [1, 1] }[k]; if (ax) g.axes[ax[0]] = on ? ax[1] : 0; else g.buttons[NAMES[k]] = { pressed: on, value: on ? 1 : 0 }; };
  let was = null;   // (whose controllers were whose before this one turned up: unplug, or the end of the test, puts that back)
  const owners = o => { DZ.padOwners.splice(0, 2, ...o); DZ.savePadOwners(); };
  window.PAD = { g, plug() { if (!was) { navigator.getGamepads = () => []; DZ.pollPad(); was = [...DZ.padOwners]; owners([null, null]); } const b = i => [{ t: 'b', i }]; localStorage.setItem('dezzie.pad2.' + ID, JSON.stringify({ gas: b(0), brake: b(1), drift: b(5), boost: b(4), horn: b(2), yock: b(3), pause: b(9), reset: b(8), mute: b(11), left: b(14), right: b(15), steer: { i: 0, r: 0, s: 1 } })); navigator.getGamepads = () => [g]; },
    unplug() { navigator.getGamepads = () => []; DZ.pollPad(); if (was) { owners(was); was = null; } localStorage.removeItem('dezzie.pad2.' + ID); delete navigator.getGamepads; },
    async tap(k) { set(k, true); await turns(); set(k, false); await turns(); }, async hold(k, ms) { set(k, true); await sleep(ms); set(k, false); await turns(); } };
  const sel = () => { const s = [...document.querySelectorAll('button.sel,input.sel')].filter(b => b.offsetParent); return s.map(b => b.id || b.dataset.buy || b.dataset.gfx || b.textContent.trim()); };
  // walk to a button the way a person would: towards it, up or down first
  const go = async id => { for (let i = 0; i < 40; i++) { const cur = [...document.querySelectorAll('button.sel,input.sel')].find(b => b.offsetParent), to = typeof id === 'string' ? $(id) : id(); if (!to || !to.offsetParent) return false; if (cur === to) return true;
    if (!cur) { await PAD.tap('down'); continue; } const a = cur.getBoundingClientRect(), b = to.getBoundingClientRect(), dy = (b.top + b.bottom - a.top - a.bottom) / 2; await PAD.tap(Math.abs(dy) > 8 ? dy > 0 ? 'down' : 'up' : b.left > a.left ? 'right' : 'left'); } return false; };
  const typeOut = async s => { for (const ch of s) { for (let i = 0; i < 40; i++) { const cur = document.querySelector('#osk button.sel'), to = [...document.querySelectorAll('#osk .row button')].find(b => b.textContent === ch); if (cur === to) break; const a = cur.getBoundingClientRect(), b = to.getBoundingClientRect(); await PAD.tap(Math.abs(b.top - a.top) > 8 ? b.top > a.top ? 'down' : 'up' : b.left > a.left ? 'right' : 'left'); } await PAD.tap('A'); } };
  window.PADT = { sel, go, typeOut, turns };
  window.padTest = async () => {
    const out = [], ok = (what, pass, detail = '') => out.push([what, !!pass, String(detail)]); PAD.plug(); await turns(3); await PAD.tap('up');
    ok('connected', document.body.classList.contains('pad'));
    // title: every button can be reached
    const all = [...document.querySelectorAll('#title button')].filter(b => b.offsetParent), missed = []; for (const b of all) if (!await go(() => b)) missed.push(b.id || b.textContent); ok('title: all ' + all.length + ' buttons', !missed.length, missed);
    if (await go(() => document.querySelector('#title [data-gfx=low]'))) await PAD.tap('A'); ok('title: graphics', document.querySelector('#title [data-gfx=low]').classList.contains('on'));
    if ($('mayOff')) { await go('mayOn'); await PAD.tap('A'); ok('title: mayhem on', DZ.MAYHEM); await go('mayOff'); await PAD.tap('A'); ok('title: mayhem off', !DZ.MAYHEM); }
    // the layout question waits for an answer; the button set-up can be got out of
    if (await go('padLayoutBtn')) { await PAD.tap('A'); await turns(); ok('layout: the question stays up', !$('padpick').classList.contains('hidden')); await PAD.tap('A'); ok('layout: answered', $('padpick').classList.contains('hidden')); }
    await go('padSetupBtn'); await PAD.tap('A'); ok('set-up opens', !$('padsetup').classList.contains('hidden')); await PAD.hold('Y', 4500); ok('set-up: holding a button cancels', $('padsetup').classList.contains('hidden') && DZ.state === 'title');
    // vehicles
    await PAD.tap('X'); ok('X opens the vehicles', DZ.state === 'pick'); const n0 = document.querySelector('#pick .count').textContent; await PAD.hold('right', 1500); const n1 = document.querySelector('#pick .count').textContent; ok('holding right runs through them', parseInt(n1) - parseInt(n0) > 2, n0 + ' > ' + n1);
    await PAD.tap('B'); ok('B goes back', DZ.state === 'title');
    await go('vehBtn'); await PAD.tap('A'); await PAD.tap('dright'); await PAD.tap('A'); ok('picked one with A', DZ.state === 'title' && DZ.PICK.chosen(0), JSON.stringify(DZ.PICK.chosen(0)?.veh.id)); await DZ.PICK.choose(0, DZ.humans[0].type); DZ.PICK.labels(); DZ.goTitle();
    // the garage, signed out: name and password on the screen's own keyboard
    await go('acctBtn'); await PAD.tap('A'); await turns(3);
    if ($('acctUser').offsetParent) { ok('garage: name is picked', sel()[0] === 'acctUser', sel()); await PAD.tap('A'); ok('garage: keyboard opens', DZ.OSK.on); await typeOut('ab-9'); ok('garage: typing', document.querySelector('#osk .val').textContent.startsWith('ab-9'), document.querySelector('#osk .val').textContent);
      await PAD.tap('B'); await PAD.tap('start'); await turns(); ok('garage: name goes in', $('acctUser').value === 'ab-' && sel()[0] === 'acctPass', $('acctUser').value + ' ' + sel()); await PAD.tap('A'); await typeOut('xy'); ok('garage: password is hidden', document.querySelector('#osk .val').textContent.startsWith('••'));
      await PAD.tap('B'); await PAD.tap('B'); await PAD.tap('B'); await turns(); ok('garage: rubbing out, then out of it', !DZ.OSK.on && $('acctPass').value === ''); $('acctUser').value = '';
      ok('garage: BACK', await go('acctBack')); await PAD.tap('A'); ok('garage: closed', DZ.state === 'title'); } else { await PAD.tap('B'); }
    // the lobby
    await go('twoBtn'); await PAD.tap('A'); ok('lobby', DZ.state === 'lobby'); const v0 = document.querySelector('.pcard.p1 .car').textContent; await PAD.tap('down'); ok('lobby: down changes the vehicle', document.querySelector('.pcard.p1 .car').textContent !== v0); await PAD.tap('up');
    await PAD.tap('right'); await PAD.tap('dright'); ok('lobby: left / right leaves the controllers alone', DZ.pads[0].id === ID); await PAD.hold('Y', 1200); ok('lobby: holding Y swaps them', DZ.pads[1].id === ID && DZ.pads[0].id === null); await PAD.hold('Y', 1200); ok('lobby: and back', DZ.pads[0].id === ID);
    await PAD.tap('X'); ok('lobby: X', DZ.state === 'pick'); await PAD.tap('B'); await PAD.tap('B'); ok('lobby: B', DZ.state === 'title', DZ.state);
    // the cup
    await go('cupBtn'); await PAD.tap('A'); ok('cup', DZ.state === 'cup' && sel().length === 1, sel()); await PAD.tap('B'); ok('cup: B', DZ.state === 'title');
    // a race: pause, all its buttons, carry on, start again, quit
    await go('startBtn'); await PAD.tap('A'); await turns(3); ok('race', DZ.state === 'countdown' || DZ.state === 'race', DZ.state); await PAD.tap('start'); ok('pause: CARRY ON is picked', $('pause').offsetParent !== undefined && !$('pause').classList.contains('hidden') && sel()[0] === 'CARRY ON (P)', sel());
    const pb = [...document.querySelectorAll('#pause button')].filter(b => b.offsetParent), pm = []; for (const b of pb) if (!await go(() => b)) pm.push(b.textContent); ok('pause: all ' + pb.length + ' buttons', !pm.length, pm); await PAD.tap('back'); ok('pause: back button does nothing', !$('pause').classList.contains('hidden'));
    await PAD.tap('B'); ok('pause: B carries on', $('pause').classList.contains('hidden')); await PAD.tap('start'); await PAD.tap('A'); ok('pause: A on CARRY ON', $('pause').classList.contains('hidden'));
    await PAD.tap('start'); await go(() => [...document.querySelectorAll('#pause button')].find(b => /AGAIN/.test(b.textContent))); await PAD.tap('A'); ok('pause: START AGAIN', DZ.state === 'countdown' && $('pause').classList.contains('hidden'), DZ.state);
    await PAD.tap('start'); await go(() => DZ.MENU.quitBtn); await PAD.tap('A'); ok('pause: QUIT', DZ.state === 'title', DZ.state);
    await go('acctBtn'); await PAD.tap('start'); await turns(3); ok('Start from anywhere starts a race', DZ.state === 'countdown', DZ.state); await PAD.tap('start'); await go(() => DZ.MENU.quitBtn); await PAD.tap('A');
    PAD.unplug(); return out;
  };
})();
