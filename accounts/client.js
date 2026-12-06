// Dezzie's Donegal Dash: the accounts client (quid and upgrades). See accounts/README.md.
//
//   import * as ACC from './accounts/client.js';
//   const r = await ACC.login('dezzie', 'secret123');   // {ok:true, profile} or {ok:false, error, status}
//   const fx = ACC.effects();                            // {accel:1.06, top_speed:1, ...}: all 1 for guests
//
// Nothing here ever throws: every async call resolves to {ok:true, ...data} or {ok:false, error, status}.
// The API address is https://levi.tail9b8b4d.ts.net/dezzie-api, or the page's ?api=... (e.g. ?api=http://localhost:8092).

const DEFAULT_API = 'https://levi.tail9b8b4d.ts.net/dezzie-api';
const KEY = 'dezzie.acct';            // {token, profile}
const QUEUE_KEY = 'dezzie.acct.queue'; // race reports not yet accepted: [{user, report, at}]
const CAT_KEY = 'dezzie.acct.cat';     // the last catalogue seen (so effects() works offline)
const TIMEOUT_MS = 10000;
const QUEUE_MAX = 20, QUEUE_DAYS = 30;
const EFFECT_KEYS = ['accel', 'top_speed', 'grip', 'boost_cap', 'boost_power', 'knockback', 'horn'];

const API = (() => {
  try {
    const p = new URLSearchParams(location.search).get('api');
    if (p && /^https?:\/\//.test(p)) return p.replace(/\/+$/, '');
  } catch (e) { /* not in a browser page */ }
  return DEFAULT_API;
})();

function readJSON(key, fallback) {
  try { const v = JSON.parse(localStorage.getItem(key)); return v ?? fallback; } catch (e) { return fallback; }
}
function writeJSON(key, v) {
  try { if (v == null) localStorage.removeItem(key); else localStorage.setItem(key, JSON.stringify(v)); } catch (e) { /* full or blocked */ }
}

let state = readJSON(KEY, {});        // {token, profile}
let cat = readJSON(CAT_KEY, null);
const listeners = new Set();

function save() {
  writeJSON(KEY, state.token ? state : null);
  for (const fn of listeners) { try { fn(profile()); } catch (e) { console.error(e); } }
}
function setProfile(p) { if (p && state.token) { state.profile = p; save(); } }
function forget() { state = {}; save(); }

// auth: true = the stored session, a string = that token, false = none.
async function call(method, path, body, auth = true) {
  const headers = {};
  const token = auth === true ? state.token : (typeof auth === 'string' ? auth : null);
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (token) headers.Authorization = 'Bearer ' + token;
  const ctl = typeof AbortController === 'function' ? new AbortController() : null;
  const timer = ctl && setTimeout(() => ctl.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(API + path, {
      method, headers, body: body === undefined ? undefined : JSON.stringify(body),
      signal: ctl?.signal, cache: 'no-store', credentials: 'omit',
    });
    let data = {};
    try { data = await res.json(); } catch (e) { /* empty or not JSON */ }
    if (res.ok) return { ok: true, status: res.status, ...data };
    if (res.status === 401 && data.relogin && auth === true && state.token === token) forget();   // the session is gone on the server
    return { ok: false, status: res.status, error: data.error || `HTTP ${res.status}`, ...data };
  } catch (e) {
    return { ok: false, status: 0, offline: true, error: e?.name === 'AbortError' ? 'The server took too long' : "Can't reach the server" };
  } finally {
    if (timer) clearTimeout(timer);
  }
}

// --- sync getters -------------------------------------------------------------------------------------------

export const apiBase = () => API;
export const loggedIn = () => !!state.token;
export const profile = () => (state.token && state.profile) || null;
export const cachedCatalogue = () => cat;

/** Merged multipliers from the owned upgrade levels; every key is 1 for guests or before the catalogue loads. */
export function effects() {
  const fx = Object.fromEntries(EFFECT_KEYS.map(k => [k, 1]));
  const owned = profile()?.upgrades || {};
  for (const up of cat?.upgrades || []) {
    const lvl = Math.min(owned[up.id] | 0, up.max || 0);
    if (lvl <= 0) continue;
    for (const [k, arr] of Object.entries(up.effect || {})) {
      const m = Number(arr[lvl - 1]);
      if (Number.isFinite(m) && m > 0) fx[k] = (fx[k] ?? 1) * m;
    }
  }
  return fx;
}

/** fn(profile or null) whenever the login or the profile changes; returns an unsubscribe function. */
export function onChange(fn) { listeners.add(fn); return () => listeners.delete(fn); }

// --- account ------------------------------------------------------------------------------------------------

async function signedIn(r) {
  if (r.ok && r.token) {
    state = { token: r.token, profile: r.profile };
    save();
    catalogue();
    flushQueue();
  }
  return r.ok ? { ok: true, profile: r.profile } : r;
}

export async function signup(username, password) {
  return signedIn(await call('POST', '/signup', { username: String(username ?? '').trim(), password: String(password ?? '') }, false));
}

export async function login(username, password) {
  return signedIn(await call('POST', '/login', { username: String(username ?? '').trim(), password: String(password ?? '') }, false));
}

/** Logs out here at once; tells the server too (best effort). */
export async function logout() {
  const token = state.token;
  forget();
  if (token) await call('POST', '/logout', undefined, token);
  return { ok: true };
}

/** Refresh the profile from the server. */
export async function me() {
  if (!state.token) return { ok: false, error: 'Not logged in' };
  const r = await call('GET', '/me');
  if (!r.ok) return r;
  const { ok, status, ...p } = r;
  setProfile(p);
  return { ok: true, profile: p };
}

/** Deletes the account and everything stored with it (needs the password). */
export async function deleteAccount(password) {
  if (!state.token) return { ok: false, error: 'Not logged in' };
  const user = state.profile?.username;
  const r = await call('DELETE', '/me', { password: String(password ?? '') });
  if (r.ok) {
    forget();
    writeJSON(QUEUE_KEY, readJSON(QUEUE_KEY, []).filter(q => q.user !== user));
  }
  return r;
}

// --- catalogue, leaderboard, shop ---------------------------------------------------------------------------

let catPromise = null;
/** Upgrades, challenges and reward rules (public). Fetched once per page load; falls back to the last copy seen. */
export function catalogue() {
  if (!catPromise) {
    catPromise = call('GET', '/catalogue', undefined, false).then(r => {
      if (r.ok) {
        const { ok, status, ...c } = r;
        cat = c;
        writeJSON(CAT_KEY, c);
        save();                            // effects() may have changed
        return { ok: true, catalogue: c };
      }
      catPromise = null;                   // try again next time
      return cat ? { ok: true, catalogue: cat, stale: true } : r;
    });
  }
  return catPromise;
}

export async function leaderboard() {
  return call('GET', '/leaderboard', undefined, false);   // {ok, leaders:[{rank, username, coins_earned_total, wins, races}]}
}

/** Buy the next level of an upgrade: {ok, upgrade, level, cost, coins, profile} or {ok:false, status:402|409|404, error}. */
export async function buy(id) {
  if (!state.token) return { ok: false, error: 'Not logged in' };
  const r = await call('POST', '/buy', { upgrade: id });
  if (r.ok) setProfile(r.profile);
  return r;
}

// --- race reports (queued when offline) ---------------------------------------------------------------------

function raceId() {
  try { if (crypto.randomUUID) return crypto.randomUUID(); } catch (e) { /* old browser */ }
  return Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 12) + Math.random().toString(36).slice(2, 12);
}

function sanitise(rep) {
  const n = (v, d = 0) => (Number.isFinite(+v) ? +v : d);
  const st = rep.stats || {};
  return {
    map: rep.map, mode: rep.mode, laps: n(rep.laps) | 0, position: n(rep.position) | 0, finishers: n(rep.finishers) | 0,
    time_s: Math.round(n(rep.time_s) * 100) / 100, top_kmh: Math.round(n(rep.top_kmh) * 10) / 10,
    stats: Object.fromEntries(['skittled', 'potholes', 'sheep', 'yocks', 'swims', 'cows'].map(k => [k, Math.max(0, n(st[k]) | 0)])),
    race_id: rep.race_id || raceId(),
  };
}

let flushing = null, retryTimer = null;

async function send(item) {
  const r = await call('POST', '/race', item.report);
  if (r.ok) setProfile(r.profile);
  // Keep it for later if it never got there, the server was down or busy, or it came too soon; drop it if refused.
  const keep = !r.ok && (r.status === 0 || r.status >= 500 || r.status === 429 || r.status === 401);
  return { r, keep };
}

function queue() {
  const cutoff = Date.now() - QUEUE_DAYS * 86400e3;
  return readJSON(QUEUE_KEY, []).filter(q => q && q.report && q.at > cutoff);
}
function dequeue(id) { writeJSON(QUEUE_KEY, queue().filter(q => q.report.race_id !== id)); }

/** Retry reports that didn't get through earlier (oldest first; only the logged-in player's own). */
export function flushQueue() {
  if (flushing || !state.token) return flushing || Promise.resolve({ ok: true, sent: 0 });
  flushing = (async () => {
    let sent = 0;
    try {
      for (const item of queue()) {
        if (!state.token || item.user !== state.profile?.username) continue;
        const { r, keep } = await send(item);
        if (!keep) { dequeue(item.report.race_id); if (r.ok) sent++; continue; }
        if (r.status === 429 && r.retry_after) {
          clearTimeout(retryTimer);
          retryTimer = setTimeout(flushQueue, (r.retry_after + 1) * 1000);
        }
        break;
      }
    } catch (e) { console.error(e); }
    flushing = null;
    return { ok: true, sent };
  })();
  return flushing;
}

/**
 * Report a finished race. Resolves {ok:true, awarded:[{reason, coins, challenge?}], coins, profile, duplicate?}
 * or {ok:false, error, queued} (queued: kept and retried on the next load / login, the race_id stops double pay).
 * Guests get {ok:false, guest:true}.
 */
export async function reportRace(report) {
  try {
    if (!state.token) return { ok: false, guest: true, error: 'Not logged in' };
    const item = { user: state.profile?.username, report: sanitise(report || {}), at: Date.now() };
    const q = queue().filter(x => x.report.race_id !== item.report.race_id);
    q.push(item);
    writeJSON(QUEUE_KEY, q.slice(-QUEUE_MAX));
    const { r, keep } = await send(item);
    if (!keep) dequeue(item.report.race_id);
    else if (r.status === 429 && r.retry_after) {
      clearTimeout(retryTimer);
      retryTimer = setTimeout(flushQueue, (r.retry_after + 1) * 1000);
    }
    if (r.ok) flushQueue();               // anything older that was waiting
    return keep ? { ...r, queued: true } : r;
  } catch (e) {
    return { ok: false, error: String(e?.message || e) };
  }
}

// On load: refresh the catalogue and the profile, and send anything left over from last time.
if (state.token && typeof window !== 'undefined') {
  setTimeout(() => { catalogue(); me().then(() => flushQueue()); }, 1500);
}
