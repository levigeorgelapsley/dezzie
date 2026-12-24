// A keyboard on the screen, for typing with a controller: the race code, and the name and password in the garage.
// Stick or D-pad moves, the gas button types, the brake button rubs out (and closes it when there's nothing left), pause is DONE.
// Clicks and a real keyboard work on it as well.
const CSS = `
#osk{z-index:9;background:rgba(8,18,8,.95)} #osk .panel{max-width:760px} #osk h2{margin:0 0 8px}
#osk .val{font:bold 30px ui-monospace,Consolas,monospace;letter-spacing:4px;min-height:1.5em;background:#111;border:3px solid #ffd400;border-radius:10px;padding:6px 14px;margin:0 auto 12px;max-width:560px;overflow:hidden;white-space:pre;direction:ltr}
#osk .row{display:flex;gap:6px;justify-content:center;margin:6px 0} #osk .row button{font:bold 20px system-ui;min-width:46px;padding:8px 6px;margin:0;background:#2f3b33;box-shadow:0 3px 0 #111;text-transform:none}
#osk .row button.wide{font-size:15px;padding:10px 14px} #osk .row button.on{background:#1f7a46} #osk .row button.sel{background:#ff7b00} #osk .hint{font:14px system-ui;opacity:.8;margin-top:10px}
@media (max-width:600px),(max-height:520px){#osk .row{gap:3px;margin:3px 0} #osk .row button{font-size:15px;min-width:28px;padding:5px 2px} #osk .val{font-size:20px;margin-bottom:6px} #osk .row button.wide{font-size:12px;padding:6px 8px}}`;
const LETTERS = ['1234567890', 'qwertyuiop', 'asdfghjkl', 'zxcvbnm'], SIGNS = ['1234567890', '!"#$%&\'()*', '+,-./:;<=>', '?@[\\]^_`{|}~'];

export function makePadKeys({ sfx, names }) {
  const st = document.createElement('style'), el = document.createElement('div'); st.textContent = CSS; document.head.append(st);
  el.id = 'osk'; el.className = 'overlay hidden'; el.innerHTML = '<div class="panel"><h2></h2><div class="val"></div><div class="rows"></div><div class="hint"></div></div>'; document.body.append(el);
  const q = s => el.querySelector(s); let O = null, val = '', shift = false, signs = false, R = [], r = 0, c = 0, done = null;
  // O: { title, value, max, kind: 'code' (four letters) | 'name' (letters, numbers, - and _) | 'pass' (anything) }
  const KEYS = {
    del: ['RUB OUT', () => { val = val.slice(0, -1); }], shift: ['CAPITALS', () => { shift = !shift; build(); }], signs: ['!#?', () => { signs = !signs; build(); }],
    space: ['SPACE', () => type(' ')], ok: ['DONE', () => end(val)], no: ['CANCEL', () => end(null)],
  };
  function type(ch) { if (val.length >= O.max) return; val += ch; if (O.kind === 'code' && val.length === O.max) { r = R.length - 1; c = R[r].findIndex(k => k.id === 'ok'); } }
  function build() {
    const rows = O.kind === 'code' ? LETTERS.slice(1).map(s => s.toUpperCase()) : signs ? SIGNS : LETTERS.map(s => shift ? s.toUpperCase() : s);
    const last = O.kind === 'code' ? ['del', 'ok', 'no'] : O.kind === 'name' ? ['shift', '-', '_', 'del', 'ok', 'no'] : ['shift', 'signs', 'space', 'del', 'ok', 'no'];
    const box = q('.rows'); box.textContent = '';
    R = [...rows.map(s => [...s]), last].map(keys => { const d = document.createElement('div'); d.className = 'row'; box.append(d);
      return keys.map(k => { const b = document.createElement('button'), a = k.length > 1 ? KEYS[k] : null; b.textContent = a ? a[0] : k; b.className = (a ? 'wide' : '') + ((k === 'shift' && shift) || (k === 'signs' && signs) ? ' on' : ''); d.append(b);
        const o = { id: k, b, go() { if (a) a[1](); else type(k); if (O) draw(); } }; b.onclick = () => { b.blur(); sfx('tick'); o.go(); }; return o; }); });
    r = Math.min(r, R.length - 1); c = Math.min(c, R[r].length - 1);
  }
  function draw() { q('.val').textContent = (O.kind === 'pass' ? '•'.repeat(val.length) : val) + (val.length < O.max ? '_' : ''); for (const row of R) for (const k of row) k.b.classList.toggle('sel', k === R[r][c]); }
  function end(v) { const f = done; O = done = null; val = ''; el.classList.add('hidden'); q('.val').textContent = ''; f(v); }
  const rub = () => { if (val) { val = val.slice(0, -1); draw(); } else end(null); };
  addEventListener('keydown', e => {   // a real keyboard, while it's open: nothing behind it hears the keys
    if (!O) return; e.stopImmediatePropagation(); if (e.ctrlKey || e.metaKey || e.altKey && e.key.length > 1) return; e.preventDefault();
    if (e.key === 'Escape') end(null); else if (e.key === 'Enter') end(val); else if (e.key === 'Backspace') { val = val.slice(0, -1); draw(); }
    else if (e.key.length === 1) { const k = O.kind === 'code' ? e.key.toUpperCase() : e.key; if (O.kind === 'pass' || (O.kind === 'code' ? /[A-Z]/ : /[\w-]/).test(k)) { type(k); draw(); } }
  }, true);
  return {
    get on() { return !!O; },
    // resolves to what was typed, or null if they backed out
    ask(o) { if (O) end(null); O = Object.assign({ title: '', value: '', max: 20, kind: 'name' }, o); val = O.value.slice(0, O.max); shift = signs = false; r = 1; c = 0; build(); q('h2').textContent = O.title;
      q('.hint').innerHTML = `Stick or D-pad to move · <b>${names('gas')}</b> to type · <b>${names('brake')}</b> to rub out · <b>${names('pause')}</b> when you're done`; el.classList.remove('hidden'); draw(); return new Promise(f => { done = f; }); },
    // a controller: hit(action), and which way the stick has just been pushed
    pad(hit, dx, dy) {
      if (dy) { const f = R[r].length > 1 ? c / (R[r].length - 1) : 0; r = (r + dy + R.length) % R.length; c = Math.round(f * (R[r].length - 1)); }
      else if (dx) c = (c + dx + R[r].length) % R[r].length;
      if (dx || dy) { sfx('tick'); draw(); }
      if (hit('gas')) { sfx('tick'); R[r][c].go(); } else if (hit('brake')) rub(); else if (hit('pause')) end(val);
    },
  };
}
