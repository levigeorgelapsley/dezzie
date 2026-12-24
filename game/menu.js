// The title screen's layout and its way round (keys, controller, touch), the Pension Cup's screens and the pause screen's
// buttons. The buttons themselves mostly live in index.html; this puts them in rows and lets the arrows walk about them.
import { CONDS, COND_IDS } from './conditions.js';
import { DIFFS, trophySVG } from './cup.js';

const CSS = `
#title .panel{max-width:1200px}
#menu .main{display:flex;flex-wrap:wrap;gap:10px;justify-content:center}
#menu .main button{font-size:25px;padding:9px 20px} #menu .more button{font-size:19px;padding:8px 16px;background:#1f7a46;box-shadow:0 4px 0 #0d3f23} #menu .more{margin-top:12px}
#modeInfo{font:13px/1.4 system-ui;opacity:.85;margin:9px auto 0;max-width:560px;min-height:1.4em} #modeInfo b{color:#ffd400}
#menu .picks,#menu .picks.picks{width:auto;max-width:none;left:0;transform:none;display:grid;grid-template-columns:auto 1fr;gap:7px 10px;align-items:center;margin:12px 0 0;text-align:left;background:rgba(0,0,0,.34);border-radius:12px;padding:10px 14px}
#menu .mappick{display:contents} #menu .lab{font:bold 12px system-ui;letter-spacing:1px;text-align:right;opacity:.85;white-space:nowrap}
#menu .opts{display:flex;flex-wrap:wrap;gap:6px} #menu .opts button.small{font-size:14px;padding:5px 10px;box-shadow:0 2px 0 #6a3100;background:#7a4a22} #menu .opts button.on{background:#ffd400;color:#111;box-shadow:0 2px 0 #8a6a00}
#menu .acctline{margin-top:10px;font-size:13px} #menu .acctline button.small{font-size:13px;padding:4px 10px}
#title .foot{margin-top:4px} button.sel{outline-offset:2px}
@media (min-width:700px){
  #title .panel{display:grid;grid-template-columns:minmax(0,1fr) minmax(400px,570px);column-gap:30px;align-items:center;padding:14px 20px;width:100%;box-sizing:border-box}
  #title h1,#title h2,#title .foot{grid-column:1/3} #title h1{font-size:clamp(28px,min(6vw,11vh),76px)} #title h2{margin-bottom:8px}
}
@media (min-width:700px) and (min-height:521px){ #about svg{width:min(300px,34vh)} #about .plate{margin:0 0 8px} #about .plate .reg{font-size:30px} #about .plate small{font-size:9px} #about .blurb{font-size:15px;margin:4px auto 10px} #about .keys{font-size:13px;gap:3px 12px;margin:4px 0} #about kbd{font-size:11px;padding:0 5px} }
@media (max-width:699px){ #title .panel{padding:14px 10px;box-sizing:border-box;width:100%} #about svg{display:none} #menu .main button{font-size:21px;padding:9px 16px} #menu .more button{font-size:17px} #menu .lab{white-space:normal;font-size:11px} }
@media (max-height:520px){
  #title h1{font-size:clamp(22px,4.6vw,38px)} #title h2{font-size:13px;margin:0 0 4px} #title .blurb{font-size:12px;line-height:1.35} #title .touchhelp{font-size:11.5px;margin:4px 0}
  #menu .main button{font-size:18px;padding:6px 13px} #menu .more{margin-top:8px} #menu .more button{font-size:15px;padding:6px 11px} #menu .main{gap:8px} #modeInfo{font-size:11px;margin-top:6px}
  #menu .picks.picks{gap:4px 8px;padding:6px 10px;margin-top:6px} #menu .opts button.small{font-size:12.5px;padding:4px 8px} #menu .lab{font-size:10.5px} #menu .acctline{margin-top:6px;font-size:11.5px} #menu .acctline button.small{font-size:11.5px;padding:3px 8px} #title .panel{align-items:start;padding:6px 14px;column-gap:18px}
}
#cup{z-index:6} #cup .panel{max-width:900px} #cup h1{font-size:clamp(30px,6vw,64px)} #cup .rounds{display:flex;gap:10px;justify-content:center;flex-wrap:wrap;margin:10px 0}
#cup .round{background:rgba(0,0,0,.42);border:2px solid #666;border-radius:10px;padding:7px 14px;min-width:130px;font:14px/1.35 system-ui} #cup .round b{display:block;font:18px Impact,'Arial Black',sans-serif;letter-spacing:.5px} #cup .round.next{border-color:#ffd400;box-shadow:0 0 0 2px #ffd40055} #cup .round.done{opacity:.8;border-color:#3cc46a} #cup .round i{font-style:normal;color:#ffd400}
#cup table{margin:10px auto;border-collapse:collapse;font:17px system-ui} #cup td,#cup th{padding:4px 12px;text-align:center} #cup th{font-size:12px;opacity:.7;letter-spacing:1px} #cup td:nth-child(2){text-align:left} #cup tr.me td{color:#ff9a2e;font-weight:bold} #cup td small{opacity:.65;font-weight:normal} #cup td:last-child{font:22px Impact,'Arial Black',sans-serif;color:#ffd400}
#cup .btns{display:flex;gap:12px;justify-content:center;flex-wrap:wrap;margin-top:12px;align-items:center} #cup .trophy{display:inline-block;filter:drop-shadow(0 6px 10px #000)} #cup .fin{display:flex;gap:26px;align-items:center;justify-content:center;flex-wrap:wrap} #cup .diff button.on{background:#ffd400;color:#111;box-shadow:0 3px 0 #8a6a00}
@media (max-height:520px){ .overlay #cup svg,.overlay svg.trophy{display:inline-block;width:92px;height:auto} #cup h1{font-size:26px} #cup .rounds{margin:4px 0} #cup table{margin:4px auto;font-size:13px} #cup td,#cup th{padding:1px 9px} #cup .btns{margin-top:6px} #cup .btns button{font-size:17px;padding:6px 16px} #cup .round{padding:3px 10px;font-size:12px} #cup .round b{font-size:14px} #cup .blurb{font-size:12px;margin:2px auto} }
.pausebtns{margin-top:18px;display:flex;gap:12px;justify-content:center;flex-wrap:wrap} .pausebtns button{font-size:20px;padding:8px 20px} .pausebtns .quit{background:#8e2b22;box-shadow:0 4px 0 #4a120c}`;

const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html !== undefined) e.innerHTML = html; return e; };
const $ = q => document.querySelector(q);

// a walk round whatever buttons can be seen in root: rows by where they are on the screen
// onInput(input): what to do when a text box is pressed (a controller can't type into it by itself)
export function makeNav(root, onInput) {
  let sel = null, key = null, away = false; const keyOf = b => b.id || b.dataset.buy || b.dataset.gfx || '';
  const all = () => [...root.querySelectorAll(onInput ? 'button,input' : 'button')].filter(b => b.offsetParent && !b.closest('.nonav')), items = () => all().filter(b => !b.disabled);
  const live = () => !!sel && all().includes(sel);   // (greyed out for the moment, like BUY while the garage is being asked, still counts: the highlight stays put)
  const show = b => { if (sel) sel.classList.remove('sel'); sel = b; away = false; key = b ? keyOf(b) : null; if (b) b.classList.add('sel'); };
  const nav = {
    select: b => show(b), get sel() { return sel; }, get live() { return live(); },
    // is something that's still on the screen picked? If not, the same button drawn afresh, or else b (and then the answer's no)
    ensure(b) { if (live()) return true; const l = items(), same = sel && key && all().find(x => keyOf(x) === key); show(same || (l.includes(b) ? b : l[0] || null)); if (sel) sel.scrollIntoView({ block: 'nearest' }); return !!same; },
    move(dx, dy) {
      const l = all().filter(b => !b.disabled || b === sel); if (!l.length) return; if (!l.includes(sel)) { show(l[0]); return; }
      const R = new Map(l.map(b => [b, b.getBoundingClientRect()])), r = R.get(sel), mid = q => (q.left + q.right) / 2, cy = q => (q.top + q.bottom) / 2; let best = null;
      if (dx) best = l[l.indexOf(sel) + dx];   // (off the end of a row goes on to the next, so left and right alone reach everything)
      else { let bd = Infinity; for (const b of l) { const q = R.get(b), d = (cy(q) - cy(r)) * dy; if (d < 8) continue; // the next row wins, however far along it is (but the title's two columns are kept apart)
        const s = d * 3 + Math.min(60, Math.abs(mid(q) - mid(r)) * 0.2) + (b.closest('#about') === sel.closest('#about') ? 0 : 600); if (s < bd) { bd = s; best = b; } } }
      // a long screen: the next button may be well out of sight, so go down the page a bit at a time and don't skip what's between
      const v = root.getBoundingClientRect(), page = dy * v.height * 0.4, far = !best ? Infinity : dy > 0 ? R.get(best).bottom - v.bottom : v.top - R.get(best).top;
      if (dy && far > v.height * 0.35 && (dy > 0 ? root.scrollTop + root.clientHeight < root.scrollHeight - 2 : root.scrollTop > 1)) { root.scrollTop += page; away = true; return; }
      if (best) { show(best); best.scrollIntoView({ block: 'nearest' }); }
    },
    press() { if (!sel || !items().includes(sel)) return false;
      // scrolled out of sight of it: bring it back into view, and it takes another press to do it
      if (away) { away = false; const q = sel.getBoundingClientRect(), v = root.getBoundingClientRect(); if (q.bottom < v.top + 4 || q.top > v.bottom - 4) { sel.scrollIntoView({ block: 'nearest' }); return true; } }
      if (sel.tagName === 'INPUT') onInput(sel); else sel.click(); return true; },
  };
  return nav;
}
// up or down on a controller (only used on the menus; driving never reads it): the stick, the D-pad's buttons, or a D-pad that comes through as an axis
export function padVert(g, hatIdx) {
  const a = g.axes[1] || 0; if (Math.abs(a) > 0.6 && Math.abs(a) <= 1.01) return Math.sign(a);
  if (g.mapping === 'standard') return g.buttons[13]?.pressed ? 1 : g.buttons[12]?.pressed ? -1 : 0;
  const h = g.axes.length > 9 ? hatIdx(g.axes[9]) : -1; if (h === 7 || h === 0 || h === 1) return -1; if (h >= 3 && h <= 5) return 1;
  return Math.abs(g.axes[7] || 0) > 0.6 && Math.abs(g.axes[7]) <= 1.01 ? Math.sign(g.axes[7]) : 0;
}

// o: { cond, dayName, setCond, setMayhem, mayhem, mayhemLocked, startTT, openCup, resume, restart, quit }
export function buildMenu(o) {
  document.head.append(el('style', '', CSS));
  const panel = $('#title .panel'), about = el('div'), menu = el('div'), foot = el('div', 'foot'); about.id = 'about'; menu.id = 'menu';
  for (const e of [...panel.children]) if (e.matches('svg,.blurb,.keys,.touchhelp,.padhelp') || e.querySelector(':scope > .plate')) about.append(e);
  const main = el('div', 'main'), more = el('div', 'main more'), info = el('div'); info.id = 'modeInfo';
  const tt = el('button', '', 'TIME TRIAL (T)'), cup = el('button', '', 'PENSION CUP (P)'); tt.id = 'ttBtn'; cup.id = 'cupBtn'; tt.onclick = o.startTT; cup.onclick = o.openCup;
  main.append($('#startBtn'), $('#twoBtn'), $('#netBtn')); more.append(tt, cup);
  // the options: each one a label and its buttons, in two columns
  const picks = $('#title .picks'), row = (r, label, after) => { const d = el('div', 'mappick'), l = el('span', 'lab', label), b = el('div', 'opts'); d.append(l, b); r.forEach(x => b.append(x)); after.after(d); return d; };
  for (const d of picks.querySelectorAll('.mappick')) { const l = el('span', 'lab', d.firstChild.textContent.replace(/:\s*$/, '')), b = el('div', 'opts'), kids = [...d.querySelectorAll('button')]; d.textContent = ''; d.append(l, b); b.append(...kids); }
  const conds = COND_IDS.map(id => { const b = el('button', 'small' + (id === o.cond ? ' on' : ''), id === 'evening' ? o.dayName : CONDS[id].name); b.id = 'cond-' + id; b.onclick = () => o.setCond(id); return b; });
  const wr = row(conds, 'WEATHER (X)', picks.firstElementChild);
  const may = [false, true].map(v => { const b = el('button', 'small', v ? 'ON: TRAFFIC &amp; COMBOS' : 'OFF'); b.id = v ? 'mayOn' : 'mayOff'; b.onclick = () => o.setMayhem(v); if (o.mayhemLocked) b.disabled = !v; return b; });
  if (o.mayhemLocked) { may[1].textContent = 'ALWAYS ON HERE'; may.shift(); }
  row(may, 'MAYHEM (Z)', wr);
  menu.append(main, more, info, picks, $('#title .acctline')); foot.append($('#title .credit')); panel.append(menu, about, foot);
  if (innerWidth >= 700) panel.insertBefore(about, menu);
  addEventListener('resize', () => { if (innerWidth >= 700 ? menu.nextSibling === about : about.nextSibling === menu) innerWidth >= 700 ? panel.insertBefore(about, menu) : panel.insertBefore(menu, about); });
  // the pause screen: back to the start of this one, or out of it. (In the .gfxpick part of it, where a click doesn't mean "go on")
  const pb = el('div', 'gfxpick pausebtns'), on = el('button', 'small', 'CARRY ON (P)'), re = el('button', 'small', 'START AGAIN (T)'), qu = el('button', 'small quit', 'QUIT (Q)'); on.onclick = o.resume; re.onclick = o.restart; qu.onclick = o.quit; pb.append(on, re, qu); $('#pause .panel').append(pb);
  const cupEl = el('div', 'overlay hidden', '<div class="panel"></div>'); cupEl.id = 'cup'; document.body.append(cupEl);
  const nav = makeNav($('#title')), cupNav = makeNav(cupEl), pauseNav = makeNav($('#pause'));
  return {
    nav, cupNav, pauseNav, resumeBtn: on, quitBtn: qu,
    mayhem(v) { $('#mayOn').classList.toggle('on', v); $('#mayOff')?.classList.toggle('on', !v); },
    canRestart(v) { re.style.display = v ? '' : 'none'; },
    info(html) { info.innerHTML = html; }, cupLabel(t) { cup.textContent = t + ' (P)'; },
    // the cup's one screen, whichever stage it's at: signing on, between rounds, or the prizegiving
    drawCup(c, a) {
      const p = cupEl.firstElementChild, d = c.data, k = d ? d.res.length : 0, over = c.over(), w = c.wins(), ORD = ['1st', '2nd', '3rd', '4th', '5th'];
      const rounds = `<div class="rounds">${c.rounds.map((r, i) => `<div class="round ${i < k ? 'done' : i === k && d ? 'next' : ''}"><small>ROUND ${i + 1}</small><b>${a.place(r.map)}</b><i>${a.condName(r)}</i>${i < k ? ` · ${ORD[d.res[i].pos]}` : ''}</div>`).join('')}</div>`;
      const table = !d || !k ? '' : `<table><tr><th></th><th>DRIVER</th>${c.rounds.slice(0, k).map((_, i) => `<th>R${i + 1}</th>`).join('')}<th>POINTS</th></tr>${c.table().map((r, i) => { const m = k ? c.rounds[k - 1].map : null, al = typeof r.id === 'number' && m ? c.alias(r.id, m) : null;
        return `<tr class="${r.id === 'me' ? 'me' : ''}"><td>${ORD[i]}</td><td>${r.name}${al ? ` <small>(cousin ${al} drove)</small>` : ''}</td>${r.p.map(v => `<td>${v}</td>`).join('')}<td>${r.sum}</td></tr>`; }).join('')}</table>`;
      if (over) { const s = c.speech(); p.innerHTML = `<h1>${s.head}</h1><h2>THE PENSION CUP · ${DIFFS[d.diff].name}</h2><div class="fin">${trophySVG(s.pos)}<div>${table}</div></div><div class="blurb">${s.main} ${s.more}</div><div class="btns"><button id="cupNew">ANOTHER CUP</button><button id="cupBack" class="small">MENU (Esc)</button></div>`; }
      else if (d) { const n = c.next(); p.innerHTML = `<h1>THE PENSION CUP</h1><h2>${DIFFS[d.diff].name} · ROUND ${k + 1} OF ${c.rounds.length}: ${a.place(n.map)}, ${a.condName(n)}</h2>${rounds}${table}<div class="btns"><button id="cupGo">${k ? 'ON TO ROUND ' + (k + 1) : 'START ROUND 1'} (Enter)</button><button id="cupBack" class="small">MENU (Esc)</button><button id="cupQuit" class="small" style="background:#8e2b22;box-shadow:0 3px 0 #4a120c">GIVE UP THE CUP</button></div>`; }
      else p.innerHTML = `<h1>THE PENSION CUP</h1><h2>ONE RACE ON EVERY ROAD, IN WHATEVER WEATHER'S GOING</h2><div class="blurb">Two laps a round. ${'10, 6, 4 and 2'} points for the first four home. The same three chancers turn up everywhere, or their cousins do. You can stop between rounds and come back to it.</div>${rounds}
        <div class="btns diff">${Object.keys(DIFFS).map(x => `<button class="small ${x === a.diff ? 'on' : ''}" data-diff="${x}">${DIFFS[x].name}${w[x] === undefined ? '' : ` · best ${ORD[w[x]]}`}</button>`).join('')}</div><div class="blurb" id="diffNote">${DIFFS[a.diff].note}</div><div class="btns"><button id="cupGo">SIGN ON (Enter)</button><button id="cupBack" class="small">MENU (Esc)</button></div>`;
      const on = (id, f) => { const b = p.querySelector('#' + id); if (b) b.onclick = f; }; on('cupGo', a.go); on('cupBack', a.back); on('cupNew', a.fresh); on('cupQuit', e => { const b = e.currentTarget; if (b.dataset.sure) a.abandon(); else { b.dataset.sure = 1; b.textContent = 'SURE? THE POINTS GO TOO'; } });
      for (const b of p.querySelectorAll('[data-diff]')) b.onclick = () => { a.setDiff(b.dataset.diff); cupNav.select(p.querySelector(`[data-diff="${b.dataset.diff}"]`)); };
      cupEl.classList.remove('hidden'); cupEl.scrollTop = 0; cupNav.select(p.querySelector('#cupGo,#cupNew'));
    },
    hideCup() { cupEl.classList.add('hidden'); },
  };
}
