#!/usr/bin/env python3
"""Dezzie's Donegal Dash: accounts, quid and upgrades.

A small JSON API for the game on GitHub Pages: sign up / log in (username + password, no email), earn quid
(the `coins` field) from finished races, spend it on upgrades for the Polo. The server is the source of truth for
the reward rules and the upgrade catalogue; the client only applies the effect multipliers.
Python standard library only (no packages to install), SQLite for storage.

  python3 server.py --port 8092      # plain, for testing on the laptop
  (on the Pi it is started by systemd socket activation, see accounts/README.md, and it exits by itself after
  IDLE_EXIT seconds with no requests, so it uses no memory at all when nobody is playing)

Database: $DEZZIE_DB (default ~/dezzie-accounts/dezzie.db). Routes work with or without a /dezzie-api prefix.
All the tunable numbers are in the tables just below.
"""
import argparse
import hashlib
import hmac
import json
import math
import os
import re
import secrets
import socket
import sqlite3
import sys
import threading
import time
from collections import deque
from contextlib import contextmanager
from datetime import datetime, timezone
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

# ---------------------------------------------------------------------------------------------------------------
# Rewards (quid). Everything is awarded server-side from the race report.
# ---------------------------------------------------------------------------------------------------------------
REWARD_FINISH = 20                            # any finished race
REWARD_POSITION = {1: 100, 2: 60, 3: 35}      # only when there were at least 2 cars at the finish
REWARD_PER = {                                # stat: (quid each, most that count in one race)
    'sheep': (3, 30),
    'skittled': (2, 40),
    'cows': (5, 10),
}
REWARD_DAILY = 30                             # first accepted race of the day (Irish time)

# Per map, in seconds for a 2-lap race (scaled by laps / 2): the fastest time believed, and the sub-time challenge.
MAPS = {
    # (a steady bot without boosts takes about 3:21 on Donegal and 2:20 on Cape Town; upgrades and boosts go well under that)
    'donegal': {'name': 'Donegal', 'min_time': 140, 'sub_time': 200},    # under 3:20
    'capetown': {'name': 'Cape Town', 'min_time': 100, 'sub_time': 140},  # under 2:20
}


def _sub_time(m):
    return lambda r, u: r['map'] == m and r['time_s'] < MAPS[m]['sub_time'] * r['laps'] / 2


# One-off challenges, each awarded once ever. test(r, u): r = the checked report (+ r['win']),
# u = the player's totals after this race ('wins', 'races').
CHALLENGES = [
    dict(id='first_win', name='First win', coins=150, blurb='Win a race', test=lambda r, u: r['win']),
    dict(id='speed_150', name='Ton and a half', coins=75, blurb='Reach 150 km/h', test=lambda r, u: r['top_kmh'] >= 150),
    dict(id='speed_170', name='Pension rocket', coins=150, blurb='Reach 170 km/h', test=lambda r, u: r['top_kmh'] >= 170),
    dict(id='sheep_10', name='Shepherd', coins=100, blurb='Hit 10 sheep (or Cape Town seagulls) in one race', test=lambda r, u: r['stats']['sheep'] >= 10),
    dict(id='skittled_25', name='Skittles', coins=100, blurb='Skittle 25 pedestrians in one race',
         test=lambda r, u: r['stats']['skittled'] >= 25),
    dict(id='took_a_dip', name='Took a dip', coins=25, blurb='End up in the water', test=lambda r, u: r['stats']['swims'] >= 1),
    dict(id='dry_win', name='Dry win', coins=80, blurb='Win without a swim', test=lambda r, u: r['win'] and r['stats']['swims'] == 0),
    dict(id='quick_donegal', name='Donegal under 3:20', coins=200, blurb='Finish Donegal in under 3:20 (2 laps)',
         test=_sub_time('donegal')),
    dict(id='quick_capetown', name='Cape Town under 2:20', coins=200, blurb='Finish Cape Town in under 2:20 (2 laps)',
         test=_sub_time('capetown')),
    dict(id='win_donegal', name='King of Donegal', coins=100, blurb='Win on Donegal', test=lambda r, u: r['win'] and r['map'] == 'donegal'),
    dict(id='win_capetown', name='King of the Cape', coins=100, blurb='Win on Cape Town',
         test=lambda r, u: r['win'] and r['map'] == 'capetown'),
    dict(id='wins_5', name='Five-time winner', coins=250, blurb='Win 5 races', test=lambda r, u: u['wins'] >= 5),
]

# Upgrades: `costs[i]` buys level i+1; `effect[key][i]` is the multiplier at level i+1 (level 0 = 1.0).
UPGRADES = [
    dict(id='turbo', name='Turbo', blurb='Upgraded turbo: quicker off the line',
         costs=[150, 400, 900], effect={'accel': [1.06, 1.12, 1.20]}),
    dict(id='engine', name='Engine', blurb='A bored-out engine: higher top speed',
         costs=[200, 500, 1100], effect={'top_speed': [1.04, 1.08, 1.12]}),
    dict(id='tyres', name='Tyres', blurb='Stickier tyres: more grip in the bends',
         costs=[120, 300, 700], effect={'grip': [1.05, 1.10, 1.16]}),
    dict(id='pension_tank', name='Pension tank', blurb='A bigger tank for the boost',
         costs=[100, 250, 600], effect={'boost_cap': [1.15, 1.30, 1.50]}),
    dict(id='boost_juice', name='Boost juice', blurb='Stronger stuff in the boost',
         costs=[180, 450, 1000], effect={'boost_power': [1.05, 1.10, 1.15]}),
    dict(id='bull_bar', name='Bull bar', blurb='Get shoved about less in a bump',
         costs=[90, 220, 500], effect={'knockback': [0.85, 0.70, 0.55]}),
    dict(id='horn', name='Big horn', blurb='A louder, funnier horn',
         costs=[50], effect={'horn': [1.5]}),
]
EFFECT_KEYS = ('accel', 'top_speed', 'grip', 'boost_cap', 'boost_power', 'knockback', 'horn')

# Race report checks (anything outside these is refused as impossible).
MAX_KMH = 260
MAX_LAPS = 10
MAX_CARS = 5
MAX_TIME = 3 * 3600
STAT_MAX = {'skittled': 300, 'potholes': 500, 'sheep': 200, 'yocks': 500, 'swims': 50, 'cows': 50}
RACE_COOLDOWN = 60        # seconds between accepted race reports per player
MODES = ('solo', 'two', 'online')

# Accounts, sessions, limits.
SESSION_DAYS = 90
MAX_SESSIONS = 20         # per user; the oldest go first
USERNAME_RE = re.compile(r'^[A-Za-z0-9_-]{3,20}$')
PW_MIN, PW_MAX = 8, 200
SCRYPT = dict(n=2 ** 14, r=8, p=1, dklen=32)   # ~16 MB and ~0.1 s per hash on the Pi
SCRYPT_AT_ONCE = 2        # concurrent hashes (memory cap)
LIMITS = {                # name: (requests, per seconds)
    'any_ip': (120, 60),          # every request, per IP
    'auth_ip': (20, 900),         # login / signup / delete attempts per IP
    'signup_ip': (5, 3600),       # accounts made per IP
    'fail_user': (8, 900),        # wrong passwords per username
}
MAX_BODY = 4096
IDLE_EXIT = 600           # socket-activated: exit after this long with no requests
REQUEST_TIMEOUT = 15      # seconds a client gets to send its request
ALLOWED_ORIGINS = ('https://levigeorgelapsley.github.io',)
LOCAL_ORIGIN_HOSTS = ('localhost', '127.0.0.1', '[::1]')
PREFIX = '/dezzie-api'    # Tailscale Funnel's path; accepted but not required
TRUSTED_PROXIES = ('127.0.0.1', '::1')

try:
    from zoneinfo import ZoneInfo
    TZ = ZoneInfo('Europe/Dublin')
except Exception:
    TZ = timezone.utc

# ---------------------------------------------------------------------------------------------------------------

UPGRADE_BY_ID = {u['id']: u for u in UPGRADES}
CATALOGUE = {
    'currency': 'quid',
    'upgrades': [{k: u[k] for k in ('id', 'name', 'blurb', 'costs', 'effect')} | {'max': len(u['costs'])} for u in UPGRADES],
    'effect_keys': list(EFFECT_KEYS),
    'challenges': [{k: c[k] for k in ('id', 'name', 'blurb', 'coins')} for c in CHALLENGES],
    'rewards': {'finish': REWARD_FINISH, 'position': REWARD_POSITION, 'daily': REWARD_DAILY,
                'per': {k: {'coins': v[0], 'max': v[1]} for k, v in REWARD_PER.items()}},
    'maps': {k: {'name': v['name']} for k, v in MAPS.items()},
}

db = None
db_lock = threading.Lock()
scrypt_gate = threading.BoundedSemaphore(SCRYPT_AT_ONCE)
activity_lock = threading.Lock()
active = 0
last_activity = time.monotonic()


def log(*a):
    print(time.strftime('%H:%M:%S'), *a, flush=True)


class ApiError(Exception):
    def __init__(self, status, msg, **extra):
        super().__init__(msg)
        self.status, self.msg, self.extra = status, msg, extra


# --- storage ---------------------------------------------------------------------------------------------------

SCHEMA = """
CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY,
    username TEXT NOT NULL UNIQUE COLLATE NOCASE,
    pw TEXT NOT NULL,
    created INTEGER NOT NULL,
    coins INTEGER NOT NULL DEFAULT 0,
    coins_earned INTEGER NOT NULL DEFAULT 0,
    races INTEGER NOT NULL DEFAULT 0,
    wins INTEGER NOT NULL DEFAULT 0,
    upgrades TEXT NOT NULL DEFAULT '{}',
    best TEXT NOT NULL DEFAULT '{}',
    challenges TEXT NOT NULL DEFAULT '[]',
    last_race_at REAL NOT NULL DEFAULT 0,
    last_daily TEXT NOT NULL DEFAULT ''
);
CREATE TABLE IF NOT EXISTS sessions (
    token_hash TEXT PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    created INTEGER NOT NULL,
    expires INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS sessions_user ON sessions(user_id);
CREATE TABLE IF NOT EXISTS races (
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    race_id TEXT NOT NULL,
    created INTEGER NOT NULL,
    report TEXT NOT NULL,
    awarded TEXT NOT NULL,
    PRIMARY KEY (user_id, race_id)
);
CREATE INDEX IF NOT EXISTS users_earned ON users(coins_earned DESC);
"""


def open_db(path):
    global db
    os.makedirs(os.path.dirname(os.path.abspath(path)), exist_ok=True)
    db = sqlite3.connect(path, check_same_thread=False, isolation_level=None, timeout=10)
    db.row_factory = sqlite3.Row
    db.execute('PRAGMA journal_mode=WAL')
    db.execute('PRAGMA foreign_keys=ON')
    db.executescript(SCHEMA)
    now = int(time.time())
    db.execute('DELETE FROM sessions WHERE expires < ?', (now,))
    db.execute('DELETE FROM races WHERE created < ?', (now - 90 * 86400,))   # only needed for idempotency


@contextmanager
def tx():
    """One transaction at a time (the whole app is tiny; this keeps every read-modify-write atomic)."""
    with db_lock:
        db.execute('BEGIN IMMEDIATE')
        try:
            yield db
            db.execute('COMMIT')
        except BaseException:
            db.execute('ROLLBACK')
            raise


# --- passwords, sessions, rate limits -------------------------------------------------------------------------

def hash_pw(password, salt=None):
    salt = salt or secrets.token_bytes(16)
    with scrypt_gate:
        h = hashlib.scrypt(password.encode(), salt=salt, maxmem=64 * 1024 * 1024, **SCRYPT)
    return f"scrypt${SCRYPT['n']}${SCRYPT['r']}${SCRYPT['p']}${salt.hex()}${h.hex()}"


def check_pw(password, stored):
    try:
        _, n, r, p, salt, h = stored.split('$')
        with scrypt_gate:
            got = hashlib.scrypt(password.encode(), salt=bytes.fromhex(salt), n=int(n), r=int(r), p=int(p),
                                 dklen=len(h) // 2, maxmem=64 * 1024 * 1024)
        return hmac.compare_digest(got, bytes.fromhex(h))
    except ValueError:
        return False


DUMMY_PW = None   # hashed once at start: unknown usernames cost the same time as wrong passwords


def token_hash(token):
    return hashlib.sha256(token.encode()).hexdigest()


def new_session(c, user_id):
    token = secrets.token_urlsafe(32)
    now = int(time.time())
    c.execute('INSERT INTO sessions VALUES (?,?,?,?)', (token_hash(token), user_id, now, now + SESSION_DAYS * 86400))
    c.execute('DELETE FROM sessions WHERE user_id = ? AND token_hash NOT IN '
              '(SELECT token_hash FROM sessions WHERE user_id = ? ORDER BY created DESC LIMIT ?)',
              (user_id, user_id, MAX_SESSIONS))
    return token


class Limiter:
    def __init__(self):
        self.hits = {}
        self.lock = threading.Lock()
        self.swept = time.monotonic()

    def _window(self, name, key, now):
        n, per = LIMITS[name]
        q = self.hits.setdefault((name, key), deque())
        while q and now - q[0] > per:
            q.popleft()
        return q, n, per

    def check(self, name, key, count=True):
        """Raise 429 if `key` is over the `name` limit; else record a hit (if count)."""
        now = time.monotonic()
        with self.lock:
            if now - self.swept > 300:
                self.swept = now
                longest = max(p for _, p in LIMITS.values())
                for k in [k for k, q in self.hits.items() if not q or now - q[-1] > longest]:
                    del self.hits[k]
            q, n, per = self._window(name, key, now)
            if len(q) >= n:
                raise ApiError(429, 'Too many tries. Give it a few minutes.', retry_after=int(per - (now - q[0])) + 1)
            if count:
                q.append(now)

    def hit(self, name, key):
        with self.lock:
            q, _, _ = self._window(name, key, time.monotonic())
            q.append(time.monotonic())


limiter = Limiter()


# --- profile, races, upgrades ---------------------------------------------------------------------------------

def profile(u):
    return {
        'username': u['username'],
        'coins': u['coins'],
        'coins_earned_total': u['coins_earned'],
        'upgrades': json.loads(u['upgrades']),
        'best': json.loads(u['best']),
        'races': u['races'],
        'wins': u['wins'],
        'challenges_done': json.loads(u['challenges']),
    }


def _num(v, name, lo, hi, integer=False):
    if isinstance(v, bool) or not isinstance(v, (int, float)) or not math.isfinite(v):
        raise ApiError(400, f'{name} must be a number')
    if integer and v != int(v):
        raise ApiError(400, f'{name} must be a whole number')
    if not lo <= v <= hi:
        raise ApiError(400, f'{name} is out of range')
    return int(v) if integer else float(v)


def check_report(b):
    """The cleaned report, or ApiError(400) for anything impossible."""
    m = b.get('map')
    if m not in MAPS:
        raise ApiError(400, 'unknown map')
    if b.get('mode') not in MODES:
        raise ApiError(400, 'unknown mode')
    rid = b.get('race_id')
    if not isinstance(rid, str) or not re.fullmatch(r'[A-Za-z0-9_-]{8,64}', rid):
        raise ApiError(400, 'race_id must be 8-64 letters, digits, - or _')
    laps = _num(b.get('laps'), 'laps', 1, MAX_LAPS, True)
    finishers = _num(b.get('finishers'), 'finishers', 1, MAX_CARS, True)
    position = _num(b.get('position'), 'position', 1, finishers, True)
    time_s = _num(b.get('time_s'), 'time_s', 0, MAX_TIME)
    if time_s < MAPS[m]['min_time'] * laps / 2:
        raise ApiError(400, 'time_s is faster than possible')
    top = _num(b.get('top_kmh'), 'top_kmh', 0, MAX_KMH)
    st = b.get('stats') or {}
    if not isinstance(st, dict):
        raise ApiError(400, 'stats must be an object')
    stats = {k: _num(st.get(k, 0), f'stats.{k}', 0, hi, True) for k, hi in STAT_MAX.items()}
    return {'map': m, 'mode': b['mode'], 'race_id': rid, 'laps': laps, 'finishers': finishers, 'position': position,
            'time_s': round(time_s, 2), 'top_kmh': round(top, 1), 'stats': stats,
            'win': position == 1 and finishers >= 2}


def score_race(r, u, today):
    """(awarded list, new totals) for report r and user row u. Pure: no DB writes."""
    awarded = [{'reason': 'Finished the race', 'coins': REWARD_FINISH}]
    if r['finishers'] >= 2 and r['position'] in REWARD_POSITION:
        awarded.append({'reason': f"{['1st', '2nd', '3rd'][r['position'] - 1]} place", 'coins': REWARD_POSITION[r['position']]})
    labels = {'sheep': 'Seagulls' if r['map'] == 'capetown' else 'Sheep', 'skittled': 'Pedestrians skittled',
              'cows': 'Penguins' if r['map'] == 'capetown' else 'Cows'}
    for k, (each, cap) in REWARD_PER.items():
        n = min(r['stats'][k], cap)
        if n:
            awarded.append({'reason': f'{labels.get(k, k)} x{n}', 'coins': n * each})
    if u['last_daily'] != today:
        awarded.append({'reason': 'First race of the day', 'coins': REWARD_DAILY})
    totals = {'races': u['races'] + 1, 'wins': u['wins'] + (1 if r['win'] else 0)}
    done = json.loads(u['challenges'])
    for ch in CHALLENGES:
        if ch['id'] not in done and ch['test'](r, totals):
            done.append(ch['id'])
            awarded.append({'reason': f"Challenge: {ch['name']}", 'coins': ch['coins'], 'challenge': ch['id']})
    best = json.loads(u['best'])
    best['top_kmh'] = max(best.get('top_kmh', 0), r['top_kmh'])
    times = best.setdefault('times', {})
    key = f"{r['map']}_{r['laps']}"
    if key not in times or r['time_s'] < times[key]:
        times[key] = r['time_s']
    totals.update(challenges=done, best=best)
    return awarded, totals


def do_race(u, b):
    r = check_report(b)
    now = time.time()
    today = datetime.now(TZ).date().isoformat()
    with tx() as c:
        u = c.execute('SELECT * FROM users WHERE id = ?', (u['id'],)).fetchone()
        old = c.execute('SELECT awarded FROM races WHERE user_id = ? AND race_id = ?', (u['id'], r['race_id'])).fetchone()
        if old:
            awarded = json.loads(old['awarded'])
            return {'awarded': awarded, 'coins': u['coins'], 'profile': profile(u), 'duplicate': True}
        wait = RACE_COOLDOWN - (now - u['last_race_at'])
        if wait > 0:
            raise ApiError(429, 'Race reported too soon after the last one.', retry_after=int(wait) + 1, cooldown=True)
        awarded, t = score_race(r, u, today)
        total = sum(a['coins'] for a in awarded)
        c.execute('UPDATE users SET coins = coins + ?, coins_earned = coins_earned + ?, races = ?, wins = ?, '
                  'challenges = ?, best = ?, last_race_at = ?, last_daily = ? WHERE id = ?',
                  (total, total, t['races'], t['wins'], json.dumps(t['challenges']), json.dumps(t['best']),
                   now, today, u['id']))
        rep = {k: v for k, v in r.items() if k != 'win'}
        c.execute('INSERT INTO races VALUES (?,?,?,?,?)', (u['id'], r['race_id'], int(now), json.dumps(rep), json.dumps(awarded)))
        u = c.execute('SELECT * FROM users WHERE id = ?', (u['id'],)).fetchone()
    return {'awarded': awarded, 'coins': u['coins'], 'profile': profile(u)}


def do_buy(u, b):
    up = UPGRADE_BY_ID.get(b.get('upgrade'))
    if not up:
        raise ApiError(404, 'No such upgrade')
    with tx() as c:
        u = c.execute('SELECT * FROM users WHERE id = ?', (u['id'],)).fetchone()
        have = json.loads(u['upgrades'])
        level = have.get(up['id'], 0)
        if level >= len(up['costs']):
            raise ApiError(409, f"{up['name']} is already at the top level")
        cost = up['costs'][level]
        if u['coins'] < cost:
            raise ApiError(402, f"Not enough quid: {up['name']} costs {cost}", cost=cost, coins=u['coins'])
        have[up['id']] = level + 1
        c.execute('UPDATE users SET coins = coins - ?, upgrades = ? WHERE id = ?', (cost, json.dumps(have), u['id']))
        u = c.execute('SELECT * FROM users WHERE id = ?', (u['id'],)).fetchone()
    return {'upgrade': up['id'], 'level': level + 1, 'cost': cost, 'coins': u['coins'], 'profile': profile(u)}


# --- HTTP -----------------------------------------------------------------------------------------------------

def origin_ok(origin):
    if origin in ALLOWED_ORIGINS:
        return True
    try:
        scheme, rest = origin.split('://', 1)
        host = rest.rsplit(':', 1)[0] if not rest.startswith('[') else rest.split(']')[0] + ']'
        return scheme in ('http', 'https') and host in LOCAL_ORIGIN_HOSTS and '/' not in rest
    except ValueError:
        return False


def _no_constants(s):
    raise ValueError(f'{s} is not allowed')   # json would otherwise accept NaN / Infinity


class Api(BaseHTTPRequestHandler):
    server_version = 'dezzie-accounts'
    sys_version = ''
    timeout = REQUEST_TIMEOUT

    def handle(self):
        global active, last_activity
        with activity_lock:
            active += 1
            last_activity = time.monotonic()
        try:
            super().handle()
        finally:
            with activity_lock:
                active -= 1
                last_activity = time.monotonic()

    def log_message(self, fmt, *args):
        pass   # no IPs in the journal; see log_request

    def log_request(self, code='-', size='-'):
        log(self.command, self.path.split('?')[0][:60], code)

    # helpers
    def client_ip(self):
        peer = self.client_address[0]
        xff = self.headers.get('X-Forwarded-For', '')
        if peer in TRUSTED_PROXIES and xff:
            return xff.split(',')[-1].strip()[:64]   # the proxy appends the real client last
        return peer

    def cors(self):
        origin = self.headers.get('Origin')
        if origin and origin_ok(origin):
            self.send_header('Access-Control-Allow-Origin', origin)
            self.send_header('Vary', 'Origin')
            self.send_header('Access-Control-Max-Age', '600')
            self.send_header('Access-Control-Allow-Methods', 'GET, POST, DELETE, OPTIONS')
            self.send_header('Access-Control-Allow-Headers', 'Authorization, Content-Type')

    def reply(self, status, obj):
        body = json.dumps(obj, separators=(',', ':')).encode()
        self.send_response(status)
        self.send_header('Content-Type', 'application/json')
        self.send_header('Content-Length', str(len(body)))
        self.send_header('Cache-Control', 'no-store')
        if status == 429 and isinstance(obj, dict) and 'retry_after' in obj:
            self.send_header('Retry-After', str(obj['retry_after']))
        self.cors()
        self.end_headers()
        if self.command != 'HEAD':
            self.wfile.write(body)

    def body(self):
        try:
            n = int(self.headers.get('Content-Length') or 0)
        except ValueError:
            raise ApiError(400, 'bad Content-Length')
        if n > MAX_BODY:
            raise ApiError(413, 'request too big')
        raw = self.rfile.read(n) if n > 0 else b''
        if not raw:
            return {}
        try:
            b = json.loads(raw, parse_constant=_no_constants)
        except (ValueError, UnicodeDecodeError):
            raise ApiError(400, 'body must be JSON')
        if not isinstance(b, dict):
            raise ApiError(400, 'body must be a JSON object')
        return b

    def user(self):
        """The logged-in user's row, or 401."""
        auth = self.headers.get('Authorization', '')
        if not auth.startswith('Bearer ') or len(auth) > 200:
            raise ApiError(401, 'Not logged in', relogin=True)
        h = token_hash(auth[7:].strip())
        now = int(time.time())
        with tx() as c:
            row = c.execute('SELECT u.*, s.expires AS s_expires FROM sessions s JOIN users u ON u.id = s.user_id '
                            'WHERE s.token_hash = ? AND s.expires > ?', (h, now)).fetchone()
            if not row:
                raise ApiError(401, 'Not logged in (or the session ran out)', relogin=True)
            if row['s_expires'] - now < (SESSION_DAYS - 30) * 86400:   # in use: keep it going
                c.execute('UPDATE sessions SET expires = ? WHERE token_hash = ?', (now + SESSION_DAYS * 86400, h))
        self.token_h = h
        return row

    def route(self):
        path = self.path.split('?', 1)[0]
        if path == PREFIX or path.startswith(PREFIX + '/'):
            path = path[len(PREFIX):]
        return '/' + path.strip('/')

    # dispatch
    def do_OPTIONS(self):
        origin = self.headers.get('Origin')
        if not origin or not origin_ok(origin):
            self.reply(403, {'error': 'origin not allowed'})
            return
        self.send_response(204)
        self.cors()
        self.send_header('Content-Length', '0')
        self.end_headers()

    def do_GET(self):
        self.dispatch('GET')

    def do_HEAD(self):
        self.dispatch('GET')

    def do_POST(self):
        self.dispatch('POST')

    def do_DELETE(self):
        self.dispatch('DELETE')

    def dispatch(self, method):
        try:
            origin = self.headers.get('Origin')
            if origin and not origin_ok(origin):
                raise ApiError(403, 'origin not allowed')
            ip = self.client_ip()
            limiter.check('any_ip', ip)
            path = self.route()
            fn = ROUTES.get((method, path))
            if not fn:
                raise ApiError(405 if any(p == path for _, p in ROUTES) else 404, 'no such endpoint')
            status, obj = 200, fn(self, ip)
            if isinstance(obj, tuple):
                status, obj = obj
            self.reply(status, obj)
        except ApiError as e:
            self.reply(e.status, {'error': e.msg} | e.extra)
        except Exception as e:   # never leak a traceback to the client
            log('error', type(e).__name__, e)
            self.reply(500, {'error': 'server error'})


# --- endpoints: fn(handler, ip) -> obj or (status, obj) ------------------------------------------------------

def ep_health(h, ip):
    return {'ok': True, 'service': 'dezzie-accounts'}


def creds(b):
    name, pw = b.get('username'), b.get('password')
    if not isinstance(name, str) or not isinstance(pw, str):
        raise ApiError(400, 'username and password needed')
    return name.strip(), pw


def ep_signup(h, ip):
    name, pw = creds(h.body())
    if not USERNAME_RE.fullmatch(name):
        raise ApiError(400, 'Usernames are 3 to 20 letters, digits, _ or -')
    if not PW_MIN <= len(pw) <= PW_MAX:
        raise ApiError(400, f'Passwords need at least {PW_MIN} characters')
    limiter.check('auth_ip', ip)
    limiter.check('signup_ip', ip, count=False)
    with db_lock:
        if db.execute('SELECT 1 FROM users WHERE username = ?', (name,)).fetchone():
            raise ApiError(409, 'That name is taken')
    stored = hash_pw(pw)
    try:
        with tx() as c:
            cur = c.execute('INSERT INTO users (username, pw, created) VALUES (?,?,?)', (name, stored, int(time.time())))
            token = new_session(c, cur.lastrowid)
            u = c.execute('SELECT * FROM users WHERE id = ?', (cur.lastrowid,)).fetchone()
    except sqlite3.IntegrityError:
        raise ApiError(409, 'That name is taken')
    limiter.hit('signup_ip', ip)
    log('signup')
    return 201, {'token': token, 'profile': profile(u)}


def ep_login(h, ip):
    name, pw = creds(h.body())
    limiter.check('auth_ip', ip)
    limiter.check('fail_user', name.lower(), count=False)
    with db_lock:
        u = db.execute('SELECT * FROM users WHERE username = ?', (name,)).fetchone()
    if not check_pw(pw, u['pw'] if u else DUMMY_PW) or not u:
        limiter.hit('fail_user', name.lower())
        raise ApiError(401, 'Wrong username or password')
    with tx() as c:
        token = new_session(c, u['id'])
    return {'token': token, 'profile': profile(u)}


def ep_logout(h, ip):
    h.user()
    with tx() as c:
        c.execute('DELETE FROM sessions WHERE token_hash = ?', (h.token_h,))
    return {'ok': True}


def ep_me(h, ip):
    return profile(h.user())


def ep_delete_me(h, ip):
    u = h.user()
    pw = h.body().get('password')
    limiter.check('auth_ip', ip)
    limiter.check('fail_user', u['username'].lower(), count=False)
    if not isinstance(pw, str) or not check_pw(pw, u['pw']):
        limiter.hit('fail_user', u['username'].lower())
        raise ApiError(401, 'Wrong password')
    with tx() as c:
        c.execute('DELETE FROM users WHERE id = ?', (u['id'],))   # sessions and races go with it (ON DELETE CASCADE)
    log('account deleted')
    return {'ok': True, 'deleted': True}


def ep_catalogue(h, ip):
    return CATALOGUE


def ep_race(h, ip):
    return do_race(h.user(), h.body())


def ep_buy(h, ip):
    return do_buy(h.user(), h.body())


def ep_leaderboard(h, ip):
    with db_lock:
        rows = db.execute('SELECT username, coins_earned, wins, races FROM users WHERE races > 0 '
                          'ORDER BY coins_earned DESC, id LIMIT 20').fetchall()
    return {'leaders': [{'rank': i + 1, 'username': r['username'], 'coins_earned_total': r['coins_earned'],
                         'wins': r['wins'], 'races': r['races']} for i, r in enumerate(rows)]}


ROUTES = {
    ('GET', '/'): ep_health,
    ('POST', '/signup'): ep_signup,
    ('POST', '/login'): ep_login,
    ('POST', '/logout'): ep_logout,
    ('GET', '/me'): ep_me,
    ('DELETE', '/me'): ep_delete_me,
    ('GET', '/catalogue'): ep_catalogue,
    ('POST', '/race'): ep_race,
    ('POST', '/buy'): ep_buy,
    ('GET', '/leaderboard'): ep_leaderboard,
}


class Server(ThreadingHTTPServer):
    daemon_threads = True
    request_queue_size = 32


def idle_watch():
    while True:
        time.sleep(15)
        with activity_lock:
            idle = active == 0 and time.monotonic() - last_activity > IDLE_EXIT
        if idle:
            log('idle: exiting (systemd starts it again on the next request)')
            os._exit(0)


def main():
    global DUMMY_PW
    ap = argparse.ArgumentParser()
    ap.add_argument('--port', type=int, default=0, help='listen on 127.0.0.1:PORT (default: the systemd socket)')
    ap.add_argument('--host', default='127.0.0.1')
    ap.add_argument('--db', default=os.environ.get('DEZZIE_DB', os.path.expanduser('~/dezzie-accounts/dezzie.db')))
    a = ap.parse_args()
    if a.port:
        srv = Server((a.host, a.port), Api)
        activated = False
    else:
        if os.environ.get('LISTEN_PID') != str(os.getpid()) or int(os.environ.get('LISTEN_FDS', '0')) < 1:
            sys.exit('no --port and no systemd socket')
        srv = Server(('127.0.0.1', 0), Api, bind_and_activate=False)
        srv.socket.close()
        srv.socket = socket.socket(fileno=3)
        activated = True
    open_db(a.db)
    DUMMY_PW = hash_pw(secrets.token_hex(8))
    log('accounts listening', srv.socket.getsockname())
    if activated:
        threading.Thread(target=idle_watch, daemon=True).start()
    try:
        srv.serve_forever()
    except KeyboardInterrupt:
        pass


if __name__ == '__main__':
    main()
