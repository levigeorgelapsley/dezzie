# Accounts, quid and upgrades

Optional accounts for Dezzie's Donegal Dash: a username and a password (no email, nothing else personal), quid earned
from finished races, and upgrades for the Polo bought with it. Guests play exactly as before and report nothing.

- `server.py`: the JSON API. Standard-library Python 3, SQLite. All the tunable numbers (rewards, challenges, upgrade
  costs and effects, report limits, rate limits) are tables at the top.
- `client.js`: the ES module the game imports (`import * as ACC from './accounts/client.js'`).
- `test_server.py`: starts the server on a free port with a throwaway database and goes through everything
  (`python3 accounts/test_server.py`).
- `dezzie-accounts.socket` / `.service`, `deploy.sh`: the Pi side, built like the relay's.

On the Pi it listens on 127.0.0.1:8092 through systemd socket activation: it starts on the first request and exits
after 10 idle minutes, with `MemoryMax=64M`. Tailscale Funnel publishes it at `https://levi.tail9b8b4d.ts.net/dezzie-api`.
The database is `$DEZZIE_DB`, default `~/dezzie-accounts/dezzie.db`.

## Running it locally

    python3 accounts/server.py --port 8092 --db /tmp/dezzie-test.db
    # then open the game with ?api=http://localhost:8092

Pages on `https://levigeorgelapsley.github.io` and on `http(s)://localhost` / `127.0.0.1` (any port) may call it;
other origins get 403. Requests without an `Origin` (curl, scripts) are allowed.

## API

Every route works with or without a `/dezzie-api` prefix. Bodies and answers are JSON; errors are
`{"error": "message", ...}` with an HTTP status (400 bad input, 401 not logged in / wrong password, 402 not enough
quid, 404, 409 taken / maxed out, 413 too big, 429 too many, with `retry_after` seconds and a `Retry-After` header).
A 401 that means the session is gone carries `"relogin": true`. Logged-in calls send `Authorization: Bearer <token>`.

| Route | Body | Answer |
|---|---|---|
| `GET /` | | `{ok: true, service}` |
| `POST /signup` | `{username, password}` | 201 `{token, profile}` |
| `POST /login` | `{username, password}` | `{token, profile}` |
| `POST /logout` | | `{ok: true}` (ends this session only) |
| `GET /me` | | `profile` |
| `DELETE /me` | `{password}` | `{ok: true, deleted: true}`: the account, its sessions and its races are gone |
| `GET /catalogue` | | `{currency, upgrades, effect_keys, challenges, rewards, maps}` (public) |
| `POST /race` | race report | `{awarded: [{reason, coins, challenge?}], coins, profile, duplicate?}` |
| `POST /buy` | `{upgrade}` | `{upgrade, level, cost, coins, profile}` (buys the next level) |
| `GET /leaderboard` | | `{leaders: [{rank, username, coins_earned_total, wins, races}]}`, top 20 by quid earned |

`profile` = `{username, coins, coins_earned_total, upgrades: {id: level}, best: {top_kmh, times: {"donegal_2": 287.4}},
races, wins, challenges_done: [id, ...]}` (`times` is per map and lap count).

Race report: `{map: "donegal"|"capetown", mode: "solo"|"two"|"online", laps, position (1-5), finishers (cars at the
finish, 1-5), time_s, top_kmh, stats: {skittled, potholes, sheep, yocks, swims, cows}, race_id}`. `race_id` is a
random id from the client (8-64 of `A-Z a-z 0-9 - _`); sending the same one again returns the first answer with
`duplicate: true` and pays nothing more.

Catalogue upgrade: `{id, name, blurb, max, costs: [per level], effect: {key: [multiplier at level 1, 2, 3]}}`.

Accounts: usernames are 3-20 of `A-Z a-z 0-9 _ -`, unique ignoring case; passwords at least 8 characters. Passwords
are kept as scrypt hashes with a salt per user; tokens are random and only their SHA-256 is stored. Sessions last 90
days and are extended while in use (at most 20 per user).

## Rewards (quid)

| What | Quid |
|---|---|
| Finishing a race | 20 |
| 1st / 2nd / 3rd (only with at least 2 cars at the finish) | 100 / 60 / 35 |
| Each sheep (up to 30 a race) | 3 |
| Each pedestrian skittled (up to 40 a race) | 2 |
| Each cow (up to 10 a race) | 5 |
| First race of the day (Irish time) | 30 |

One-off challenges, paid once ever: first win 150; reach 150 km/h 75; reach 170 km/h 150; 10 sheep in one race 100;
25 skittled in one race 100; a swim ("Took a dip") 25; a win without a swim 80; Donegal under 5:00 200; Cape Town under
4:30 200; a win on Donegal 100; a win on Cape Town 100; 5 wins 250. Times are for 2 laps and scale with the lap count.

Refused as impossible (400, nothing counted): a time under the map's minimum (Donegal 150 s, Cape Town 120 s for 2 laps,
scaled by laps / 2), over 260 km/h, a position outside 1..finishers, more than 5 cars or 10 laps, stats over
`STAT_MAX` (sheep 200, skittled 300, cows 50, swims 50, potholes 500, yocks 500: the reward caps above are separate),
non-numbers, NaN. One accepted report per player per 60 s (429 with `cooldown: true`).

## Upgrades

| id | Effect key | Level 1 / 2 / 3 | Cost 1 / 2 / 3 |
|---|---|---|---|
| turbo | accel | ×1.06 / 1.12 / 1.20 | 150 / 400 / 900 |
| engine | top_speed | ×1.04 / 1.08 / 1.12 | 200 / 500 / 1100 |
| tyres | grip | ×1.05 / 1.10 / 1.16 | 120 / 300 / 700 |
| pension_tank | boost_cap | ×1.15 / 1.30 / 1.50 | 100 / 250 / 600 |
| boost_juice | boost_power | ×1.05 / 1.10 / 1.15 | 180 / 450 / 1000 |
| bull_bar | knockback (how far you get shoved) | ×0.85 / 0.70 / 0.55 | 90 / 220 / 500 |
| horn | horn (cosmetic: >1 means the big horn) | ×1.5 | 50 |

## The client (`client.js`)

API base: `https://levi.tail9b8b4d.ts.net/dezzie-api`, or the page's `?api=` (e.g. `?api=http://localhost:8092`).
Nothing throws: every async call resolves to `{ok: true, ...}` or `{ok: false, error, status}` (`status: 0, offline: true`
when the server can't be reached).

- `signup(name, pw)`, `login(name, pw)` → `{ok, profile}`; `logout()`; `me()` → `{ok, profile}`;
  `deleteAccount(pw)`; `catalogue()` (fetched once per page load, falls back to the last copy); `leaderboard()`;
  `buy(id)`; `reportRace(report)`; `flushQueue()`.
- Sync: `loggedIn()`, `profile()` (cached, or null), `effects()` → `{accel, top_speed, grip, boost_cap, boost_power,
  knockback, horn}` multiplied out from the owned levels (all 1 for guests or before the catalogue is known),
  `cachedCatalogue()`, `apiBase()`, `onChange(fn)` (called with the profile or null; returns an unsubscribe).
- localStorage: `dezzie.acct` (token + profile), `dezzie.acct.cat` (catalogue), `dezzie.acct.queue` (unsent reports).
- `reportRace` fills in `race_id` if missing and rounds the numbers. If the server can't be reached, is down, says
  "too soon" or the session has run out, the report stays queued (per username, at most 20, for 30 days) and is sent
  again on the next page load, login or accepted report; refused reports (400) are dropped. Guests get
  `{ok: false, guest: true}`.

## Deploying to the Pi

    accounts/deploy.sh            # or accounts/deploy.sh <pi address>

copies `server.py` to `~/dezzie-accounts/`, the units to `~/.config/systemd/user/`, backs up an existing database to
`~/dezzie-accounts/backups/` (keeps 30), enables `dezzie-accounts.socket` and checks it answers. It never replaces the
database. Then, once, add the Funnel path on the Pi:

    tailscale funnel --bg --set-path /dezzie-api http://127.0.0.1:8092
    tailscale funnel status       # / → 127.0.0.1:8090 and /dezzie → 127.0.0.1:8091 must still be there

`--set-path` adds a handler for that path only; the existing `/` and `/dezzie` ones stay. Funnel strips the
`/dezzie-api` prefix before passing the request on (the server accepts it either way), and sends the visitor's address
in `X-Forwarded-For`, which the server trusts only from 127.0.0.1. To take it down again:
`tailscale funnel --set-path /dezzie-api off` (and `systemctl --user disable --now dezzie-accounts.socket`).
Never use port 8080 (qBittorrent).
