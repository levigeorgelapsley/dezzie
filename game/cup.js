// The Pension Cup: one race on every map there is, points for each, and a trophy at the end. A cup lives in localStorage
// ('dezzie.cup'), so it survives the page reloading between maps, or coming back to it tomorrow.
import { read, write } from './conditions.js';

export const POINTS = [10, 6, 4, 2, 1];
// how good the others are. Only their speed and nerve change; ordinary races have nothing to do with this
export const DIFFS = { easy: { name: 'EASY', speed: 0.93, skill: 0.95, note: 'They\'ve all had a big dinner.' }, normal: { name: 'NORMAL', speed: 1, skill: 1, note: 'The usual shower.' }, hard: { name: 'HARD', speed: 1.045, skill: 1.03, note: 'They\'ve been practising. Bridie got new tyres.' } };
const ROUND_CONDS = ['evening', 'rain', 'night'];   // the weather for each round in turn; the last one is always the storm
const KEY = 'dezzie.cup', WINS = 'dezzie.cupwins', V = 1;

// THEMES: every map's names (its ai list gives the rivals); ids: the maps, in order
export function makeCup({ ids, THEMES }) {
  const home = THEMES[ids[0]].ai.map(a => a.name);
  // the same rival in every round, whatever he calls himself there: by name if it's one of the Donegal crowd, otherwise by place in the line-up
  const slotOf = (map, name) => { const k = home.indexOf(name), j = THEMES[map].ai.findIndex(a => a.name === name); return k >= 0 ? k : j; };
  const alias = (slot, map) => { const a = THEMES[map]?.ai[slot]; return a && a.name !== home[slot] ? a.name : null; };
  const cup = { data: null, slotOf, alias, rounds: ids.map((map, k) => ({ map, cond: k === ids.length - 1 && k ? 'storm' : ROUND_CONDS[k % 3] })) };
  const save = () => write(KEY, cup.data ? JSON.stringify(cup.data) : null);
  cup.load = () => {
    let d = null; try { d = JSON.parse(read(KEY) || 'null'); } catch (_) {}
    // (a map added or taken away since: that cup can't be finished as it was started)
    cup.data = d && d.v === V && DIFFS[d.diff] && d.maps === ids.join() && Array.isArray(d.res) ? d : null; return cup.data;
  };
  cup.start = diff => { cup.data = { v: V, diff, maps: ids.join(), res: [] }; save(); };
  cup.abandon = () => { cup.data = null; save(); };
  cup.next = () => cup.data && cup.data.res.length < cup.rounds.length ? cup.rounds[cup.data.res.length] : null;
  cup.over = () => !!cup.data && cup.data.res.length >= cup.rounds.length;
  // a round is done: order = 'me' and the rivals' names, first home first
  cup.record = (map, order, time, stats) => {
    if (!cup.data || cup.next()?.map !== map) return null;
    const pts = {}; order.forEach((n, i) => { pts[n === 'me' ? 'me' : slotOf(map, n)] = POINTS[i] || 0; });
    cup.data.res.push({ pts, pos: order.indexOf('me'), time, sheep: stats.sheep || 0, skittled: stats.skittled || 0, swims: stats.swims || 0 }); save();
    if (cup.over()) { const w = cup.wins(), p = cup.table().findIndex(r => r.id === 'me'); if (!(w[cup.data.diff] <= p)) { w[cup.data.diff] = p; write(WINS, JSON.stringify(w)); } }
    return pts;
  };
  cup.wins = () => { try { return JSON.parse(read(WINS) || '{}') || {}; } catch (_) { return {}; } };
  // the standings: points, then the better single finish, then whoever is ahead now
  cup.table = () => {
    const res = cup.data?.res || [], ids2 = ['me', ...home.map((_, k) => k)], rows = ids2.map(id => {
      const p = res.map(r => r.pts[id] || 0); return { id, name: id === 'me' ? 'Dezzie Rodgers' : home[id], p, sum: p.reduce((a, b) => a + b, 0), top: Math.max(0, ...p), last: p[p.length - 1] || 0 }; });
    return rows.sort((a, b) => b.sum - a.sum || b.top - a.top || b.last - a.last);
  };
  // the speeches
  cup.speech = () => {
    const d = cup.data, pos = cup.table().findIndex(r => r.id === 'me'), t = cup.table(), w = t[0].name, S = d.res.reduce((a, r) => ({ sheep: a.sheep + r.sheep, sk: a.sk + r.skittled, sw: a.sw + r.swims }), { sheep: 0, sk: 0, sw: 0 });
    const head = ['THE CUP IS DEZZIE\'S!', 'RUNNER-UP!', 'THIRD. THERE\'S A RIBBON.', 'THE WOODEN SPOON'][Math.min(3, pos)];
    const main = [
      { easy: 'A clean win over people who\'d all had a big dinner. It still counts. It\'s going on the mantelpiece beside the Child of Prague.', normal: 'The Pension Cup is coming home to Carrigans. The parish newsletter has cleared the front page. The oul\' knees are in bits.', hard: 'He beat the lot of them, and them practising since August. The guards want a word, but only for the autograph.' }[d.diff],
      `Second. ${w} got the cup, Dezzie got a voucher for the Mace and a firm handshake. He says the handshake was the worst of it.`,
      `Third out of four. ${w} never shut up about it the whole road home. Dezzie says the Polo was pulling to the left. So does his politics.`,
      `Last. A tractor finished in front of him. ${w} has offered him a lift home. He's thinking about it.`][Math.min(3, pos)];
    const more = []; if (S.sheep > 25) more.push(`${S.sheep} sheep have started a class action.`); else if (S.sheep) more.push(`${S.sheep} ${S.sheep === 1 ? 'animal' : 'animals'} launched, none insured.`); if (S.sk > 12) more.push(`${S.sk} pedestrians want their messages paid for.`); else if (S.sk) more.push(`${S.sk} ${S.sk === 1 ? 'pedestrian' : 'pedestrians'} skittled; cards have been sent.`); else more.push('Not one pedestrian touched. The doctor is worried about him.');
    if (S.sw) more.push(`Swims taken: ${S.sw}. The car still smells of it.`);
    return { pos, head, main, more: more.join(' ') };
  };
  cup.load(); return cup;
}

// the trophy, drawn: gold, silver or bronze, or the wooden spoon. The inscription is the year's
export function trophySVG(pos) {
  if (pos > 2) return `<svg class="trophy" viewBox="0 0 200 200" width="150"><g transform="rotate(38 100 100)"><rect x="93" y="70" width="14" height="118" rx="7" fill="#b07a45"/><rect x="95" y="72" width="4" height="112" rx="2" fill="#d8a56c"/><ellipse cx="100" cy="42" rx="27" ry="36" fill="#b07a45"/><ellipse cx="98" cy="40" rx="20" ry="28" fill="#8a5a2e"/><ellipse cx="94" cy="34" rx="10" ry="15" fill="#a06c3b"/></g><text x="100" y="196" text-anchor="middle" font="bold 12px sans-serif" fill="#d8a56c" font-size="13" font-weight="bold">MIND THE SPLINTERS</text></svg>`;
  const [a, b, c] = [['#fff3b0', '#f0b400', '#8a5a00'], ['#ffffff', '#b9c4ce', '#5c6873'], ['#ffd9b0', '#c9803c', '#6e3f14']][pos];
  return `<svg class="trophy" viewBox="0 0 200 210" width="160"><defs><linearGradient id="tg" x1="0" x2="1"><stop offset="0" stop-color="${c}"/><stop offset=".22" stop-color="${b}"/><stop offset=".4" stop-color="${a}"/><stop offset=".62" stop-color="${b}"/><stop offset="1" stop-color="${c}"/></linearGradient></defs>
    <path d="M58 40 C22 34 20 92 70 100" fill="none" stroke="url(#tg)" stroke-width="10" stroke-linecap="round"/><path d="M142 40 C178 34 180 92 130 100" fill="none" stroke="url(#tg)" stroke-width="10" stroke-linecap="round"/>
    <path d="M50 24 L150 24 C150 84 134 118 108 124 L108 146 L92 146 L92 124 C66 118 50 84 50 24 Z" fill="url(#tg)"/><ellipse cx="100" cy="24" rx="50" ry="9" fill="${c}"/><ellipse cx="100" cy="23" rx="45" ry="6.5" fill="#2a1c06"/>
    <path d="M74 146 L126 146 L134 160 L66 160 Z" fill="url(#tg)"/><rect x="52" y="160" width="96" height="34" rx="4" fill="#2b1a10"/><rect x="62" y="167" width="76" height="20" rx="2" fill="url(#tg)"/><text x="100" y="181" text-anchor="middle" font-size="9.5" font-weight="bold" font-family="sans-serif" fill="#2b1a10">PENSION CUP</text>
    <g transform="translate(100 66)"><path d="M-25 8 L-25 -2 Q-24 -8 -18 -9 L-11 -18 Q-8 -21 -3 -21 L8 -21 Q12 -20 15 -16 L19 -10 L25 -7 Q27 -5 27 0 L27 8 Z" fill="${c}"/><circle cx="-14" cy="9" r="5.5" fill="${c}" stroke="${a}" stroke-width="2"/><circle cx="15" cy="9" r="5.5" fill="${c}" stroke="${a}" stroke-width="2"/></g></svg>`;
}
