#!/usr/bin/env python3
"""Bake OpenStreetMap data into Dezzie's Donegal Dash (run once, offline; the game itself never calls OSM).

Map data © OpenStreetMap contributors, available under the Open Database Licence (ODbL).

1. Download the three Overpass queries below (e.g. with curl --data-urlencode "data@q.txt"
   https://overpass-api.de/api/interpreter) into DIR/osm/roads.json, water.json and bld.json.
2. python3 tools/bake_osm.py DIR index.html    (needs numpy; matplotlib optional for DIR/bake/baked.png)

It finds the loop Carrigans -> R236 -> St Johnston -> hill roads -> Carrigans on the road graph, removes
out-and-back spurs, eases bends tighter than RMIN, resamples to ~70 m control points for the game's
Catmull-Rom spline, chains the River Foyle centreline, collects building footprints within 110 m of the
road, and rewrites the data block at the top of the track section in index.html.

Overpass queries used (December 2026):
--- roads
[out:json][timeout:90];
(
  way["highway"~"^(primary|secondary|tertiary|unclassified|residential|trunk)$"](54.89,-7.56,54.99,-7.38);
);
out geom tags;
--- water
[out:json][timeout:120];
(
  way["natural"="water"](54.89,-7.50,54.99,-7.36);
  relation["natural"="water"](54.89,-7.50,54.99,-7.36);
  way["waterway"="riverbank"](54.89,-7.50,54.99,-7.36);
  way["waterway"="river"](54.89,-7.50,54.99,-7.36);
  way["natural"="coastline"](54.89,-7.50,54.99,-7.36);
);
out geom tags;
--- buildings
[out:json][timeout:120];
(
  way["building"](54.940,-7.445,54.962,-7.405);
  way["building"](54.920,-7.480,54.942,-7.445);
);
out geom tags;
"""
import json, sys, math, heapq, collections
import numpy as np
try:
    import matplotlib; matplotlib.use('Agg'); import matplotlib.pyplot as plt
except ImportError:
    plt = None
D = sys.argv[1].rstrip('/') + '/'
import os; os.makedirs(D + 'bake', exist_ok=True)
LAT0, LON0 = 54.94, -7.445
KX = 111320 * math.cos(math.radians(LAT0)); KY = 110574
def xy(lat, lon): return ((lon - LON0) * KX, -(lat - LAT0) * KY)   # metres: x east, y south
SC = 3.0          # game units per metre
RMIN = 135.0      # minimum bend radius, metres (405 game units)
CARR = xy(54.9509259, -7.4294746); STJ = xy(54.9345187, -7.4582401)

# ---------- road graph
roads = json.load(open(D + 'osm/roads.json'))['elements']
key = lambda p: (round(p['lat'], 6), round(p['lon'], 6))
adj = collections.defaultdict(list); pos = {}
for e in roads:
    t = e.get('tags', {}); g = e['geometry']
    if t.get('highway') == 'trunk': continue
    for a, b in zip(g, g[1:]):
        ka, kb = key(a), key(b); pos[ka] = xy(*ka); pos[kb] = xy(*kb)
        L = math.dist(pos[ka], pos[kb])
        for u, v in ((ka, kb), (kb, ka)): adj[u].append((v, L, t.get('ref', ''), t.get('highway')))
def nearest(p): return min(pos, key=lambda k: math.dist(pos[k], p))
def dijkstra(s, goal, cost):
    dist = {s: 0}; prev = {}; pq = [(0, s)]
    while pq:
        dd, u = heapq.heappop(pq)
        if u == goal: break
        if dd > dist[u]: continue
        for v, L, ref, hw in adj[u]:
            c = cost(u, v, L, ref, hw)
            if dd + c < dist.get(v, 1e18): dist[v] = dd + c; prev[v] = u; heapq.heappush(pq, (dd + c, v))
    path = [goal]
    while path[-1] != s: path.append(prev[path[-1]])
    return path[::-1]
A, B = nearest(CARR), nearest(STJ)
out = dijkstra(A, B, lambda u, v, L, ref, hw: L * (1 if ref == 'R236' else 6))
op = [pos[k] for k in out]; cum = [0]
for a, b in zip(op, op[1:]): cum.append(cum[-1] + math.dist(a, b))
mid = [p for p, c in zip(op, cum) if 700 < c < cum[-1] - 700]
near = {}
def back_cost(u, v, L, ref, hw):
    if v not in near: near[v] = min(math.dist(pos[v], q) for q in mid[::3])
    pen = 1 + (40 if near[v] < 400 else 0)
    pref = {'secondary': 1, 'tertiary': 1, 'unclassified': 1.15 if ref else 1.5, 'residential': 1.6}.get(hw, 2)
    return L * pen * pref
back = dijkstra(B, A, back_cost)
loop = out + back[1:-1]
# remove spurs (out-and-back bits where both routes share a stretch of road)
changed = True
while changed:
    changed = False
    n = len(loop)
    for i in range(n):
        if loop[(i - 1) % n] == loop[(i + 1) % n]:
            j = (i + 1) % n
            for k in sorted([i, j], reverse=True): del loop[k]
            changed = True; break
P = np.array([pos[k] for k in loop])
P = P[np.linalg.norm(P - np.roll(P, 1, 0), axis=1) > 0.5]
# ---------- resample every 5 m
def resample(P, step):
    Q = np.vstack([P, P[:1]]); seg = np.linalg.norm(np.diff(Q, axis=0), axis=1); s = np.concatenate([[0], np.cumsum(seg)])
    k = max(3, int(round(s[-1] / step))); t = np.arange(k) * (s[-1] / k)
    return np.column_stack([np.interp(t, s, Q[:, 0]), np.interp(t, s, Q[:, 1])])
P = resample(P, 5.0)
def radius(P, k=6):   # radius of the circle through points i-k, i, i+k
    a, b, c = np.roll(P, k, 0), P, np.roll(P, -k, 0)
    ab, bc, ca = np.linalg.norm(a - b, axis=1), np.linalg.norm(b - c, axis=1), np.linalg.norm(c - a, axis=1)
    cross = np.abs((b - a)[:, 0] * (c - a)[:, 1] - (b - a)[:, 1] * (c - a)[:, 0])
    return ab * bc * ca / np.maximum(cross * 2, 1e-9)
orig = P.copy()
# local smoothing: only where the bend is too tight (spreads a little to the neighbours)
for it in range(4000):
    r = np.minimum(radius(P, 6), radius(P, 14))
    bad = r < RMIN
    if not bad.any(): break
    w = np.convolve(np.concatenate([bad[-30:], bad, bad[:30]]).astype(float), np.ones(31) / 31, 'same')[30:-30]
    w = np.clip(w * 3, 0, 1)[:, None] * 0.5
    P = P + w * ((np.roll(P, 1, 0) + np.roll(P, -1, 0)) / 2 - P)
    if it % 50 == 49: P = resample(P, 5.0); orig = orig  # keep spacing even
print('smoothing iterations', it, 'min radius', round(float(np.min(radius(P, 10))), 1))
dev = max(min(np.linalg.norm(orig - p, axis=1)) for p in P[::4]); print('max shift from the real road (m)', round(dev, 1))
# self-intersection / near-pass check: distance between points far apart along the loop
Pc = P[::4]; n = len(Pc); mind = 1e9; where = None
for i in range(n):
    d = np.linalg.norm(Pc - Pc[i], axis=1)
    idx = np.arange(n); sep = np.minimum(abs(idx - i), n - abs(idx - i))
    d[sep * 20 < 400] = 1e9
    j = int(np.argmin(d))
    if d[j] < mind: mind = d[j]; where = (Pc[i], Pc[j])
print('closest approach of two different parts of the loop (m)', round(float(mind), 1), where)
L = float(np.sum(np.linalg.norm(np.diff(np.vstack([P, P[:1]]), axis=0), axis=1)))
# control points for the game's Catmull-Rom: every ~70 m
RAW = resample(P, 70)
# start at Carrigans: rotate so RAW[0] is the point ~250 m along the R236 from Carrigans centre (towards St Johnston)
i0 = int(np.argmin(np.linalg.norm(RAW - np.array(CARR), axis=1)))
RAW = np.roll(RAW, -i0 - 3, 0)
# direction: the outbound leg (to St Johnston) must come first
if np.linalg.norm(RAW[20] - np.array(STJ)) > np.linalg.norm(RAW[-20] - np.array(STJ)): RAW = RAW[::-1]
print('loop length (m)', round(L), 'control points', len(RAW))

# ---------- river Foyle centreline
water = json.load(open(D + 'osm/water.json'))['elements']
segs = [[xy(g['lat'], g['lon']) for g in e['geometry']] for e in water if e['type'] == 'way' and e['tags'].get('name') == 'Foyle']
# chain the named ways end to end
chain = segs.pop(0)
while segs:
    best = None
    for i, s in enumerate(segs):
        for rev in (False, True):
            ss = s[::-1] if rev else s
            for front in (False, True):
                d = math.dist(chain[0], ss[-1]) if front else math.dist(chain[-1], ss[0])
                if best is None or d < best[0]: best = (d, i, ss, front)
    d, i, ss, front = best; segs.pop(i)
    chain = ss + chain if front else chain + ss
R = np.array(chain)
if R[0, 1] > R[-1, 1]: R = R[::-1]                       # north (small y) first
cx, cy = np.mean(P[:, 0]), np.mean(P[:, 1])
R = resample_open = None
Rr = np.array(chain); Rr = Rr if Rr[0, 1] < Rr[-1, 1] else Rr[::-1]
seg = np.linalg.norm(np.diff(Rr, axis=0), axis=1); s = np.concatenate([[0], np.cumsum(seg)])
t = np.arange(0, s[-1], 60.0); Rr = np.column_stack([np.interp(t, s, Rr[:, 0]), np.interp(t, s, Rr[:, 1])])
keep = np.linalg.norm(Rr - [cx, cy], axis=1) < 7000
Rr = Rr[keep]
for _ in range(3): Rr[1:-1] = (Rr[:-2] + 2 * Rr[1:-1] + Rr[2:]) / 4
dr = min(float(np.min(np.linalg.norm(P - q, axis=1))) for q in Rr)
print('river points', len(Rr), 'closest road-to-river centreline (m)', round(dr))

# ---------- buildings near the loop in the two villages
bld = json.load(open(D + 'osm/bld.json'))['elements']
B = []
for e in bld:
    g = np.array([xy(p['lat'], p['lon']) for p in e['geometry']])
    if len(g) < 4: continue
    c = g[:-1].mean(axis=0)
    d = np.linalg.norm(P - c, axis=1); i = int(np.argmin(d))
    if d[i] > 110: continue
    # oriented size from the longest edge
    ed = np.diff(g, axis=0); k = int(np.argmax(np.linalg.norm(ed, axis=1))); ang = math.atan2(ed[k, 1], ed[k, 0])
    ca, sa = math.cos(ang), math.sin(ang); loc = (g - c) @ np.array([[ca, -sa], [sa, ca]])
    w, h = float(np.ptp(loc[:, 0])), float(np.ptp(loc[:, 1]))
    if w * h < 25: continue
    t = e.get('tags', {})
    kind = 'church' if t.get('building') == 'church' or t.get('amenity') == 'place_of_worship' else ('shed' if t.get('building') in ('shed', 'garage', 'farm_auxiliary') else '')
    B.append([round(float(c[0]), 1), round(float(c[1]), 1), round(w, 1), round(h, 1), round(ang, 3), kind])
print('buildings within 110 m of the loop', len(B), collections.Counter(b[5] for b in B))

json.dump({'RAW': [[round(float(x), 1), round(float(y), 1)] for x, y in RAW], 'RIVER': [[round(float(x)), round(float(y))] for x, y in Rr],
           'CARR': [round(c, 1) for c in CARR], 'STJ': [round(c, 1) for c in STJ], 'BLD': B, 'len': L}, open(D + 'bake/baked.json', 'w'))
if plt:
    plt.figure(figsize=(10, 10))
    plt.plot(orig[:, 0], -orig[:, 1], color='#999', lw=4)
    plt.plot(P[:, 0], -P[:, 1], 'r-', lw=1)
    plt.plot(RAW[:, 0], -RAW[:, 1], 'k.', ms=3); plt.plot(RAW[0, 0], -RAW[0, 1], 'go', ms=8); plt.plot(RAW[5, 0], -RAW[5, 1], 'yo', ms=6)
    plt.plot(Rr[:, 0], -Rr[:, 1], 'b-', lw=3)
    for b in B: plt.plot(b[0], -b[1], 's', color='m' if b[5] == 'church' else '#a55', ms=2)
    plt.plot(*CARR[:1], 'x'); plt.axis('equal'); plt.grid(alpha=.3)
    plt.savefig(D + 'bake/baked.png', dpi=90)

# ---------- write the data block into the game
d = json.load(open(D + 'bake/baked.json'))
def flat(a): return ','.join('%d' % round(v) for p in a for v in p)
bl = ','.join('[%s]' % ','.join(['%.1f' % b[0], '%.1f' % b[1], '%.1f' % b[2], '%.1f' % b[3], '%.2f' % b[4], "'%s'" % b[5] if b[5] else '0']) for b in d['BLD'])
js = f"""// Real roads from OpenStreetMap (© OpenStreetMap contributors, ODbL), baked offline by tools/bake_osm.py:
// the R236 from Carrigans along the Foyle to St Johnston, then back over the hill roads by Dernacally.
// Metres east (x) and south (y) of 54.94 N, 7.445 W; the tightest hairpins are eased to a ~140 m radius. S turns metres into game units.
const RAW_M = [{flat(d['RAW'])}];
// River Foyle centreline (OSM waterway=river), same metres
const RIVER_M = [{flat(d['RIVER'])}];
// village centres (OSM place=village) and building footprints near the road: [x, y, w, h, angle, kind]
const CARRIGANS_M = {d['CARR']}, STJOHNSTON_M = {d['STJ']};
const OSM_BUILDINGS = [{bl}];
"""
f = sys.argv[2]; s = open(f).read()
a = s.index('// Real roads from OpenStreetMap'); b = s.index('const S = 3, ROAD_HALF')
open(f, 'w').write(s[:a] + js + s[b:])
