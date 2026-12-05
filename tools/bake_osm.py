#!/usr/bin/env python3
"""Bake OpenStreetMap data into Dezzie's Donegal Dash (run once, offline; the game itself never calls OSM).

Map data © OpenStreetMap contributors, available under the Open Database Licence (ODbL).
Routing by OSRM (project-osrm.org demo server) over OpenStreetMap data.

Levi's loop (6.5-6.8 km): St Johnston (R236 by the Saffron takeaway) -> a short jog west through the village ->
north-east up the R265 -> Coxtown crossroads -> east on the L2141 past Tonagh to Carrigans -> south-west down the
R236 beside the Foyle -> St Johnston.

1. Download, into DIR/osm/:
   route.json  OSRM route through the waypoints below, in this order and back to the first:
       curl "https://router.project-osrm.org/route/v1/driving/<WAYPOINTS joined by ;>;<first again>?overview=full&geometries=geojson&steps=true&continue_straight=true"
   rel.json    the Foyle's riverbank polygons (Overpass):
       [out:json][timeout:120]; rel(id:6993688,6993857); out geom(54.90,-7.47,54.99,-7.38);
   water.json  the river centrelines (Overpass):
       [out:json][timeout:120]; way["waterway"="river"](54.90,-7.47,54.99,-7.38); out geom tags;
   bld.json    buildings (Overpass):
       [out:json][timeout:120]; way["building"](54.928,-7.468,54.962,-7.420); out geom tags;
   (e.g. curl --data-urlencode "data@q.txt" https://overpass-api.de/api/interpreter; retry with a back-off when busy)
2. python3 tools/bake_osm.py DIR index.html    (needs numpy; matplotlib optional for DIR/bake/baked.png)

It eases bends tighter than RMIN, checks the road ribbon never comes near another part of itself, resamples to
control points for the game's Catmull-Rom spline, finds the Foyle's real banks along its centreline (a centre and a
half width per point), collects building footprints within 110 m of the road and rewrites the data block at the top
of the track section in index.html.
"""
import json, sys, math, collections, os
import numpy as np
try:
    import matplotlib; matplotlib.use('Agg'); import matplotlib.pyplot as plt
except ImportError:
    plt = None

# lon,lat waypoints for OSRM, in driving order (the start is the first one)
WAYPOINTS = [
    (-7.457354, 54.935614),   # start: R236 in St Johnston, heading south-west past the Saffron takeaway
    (-7.460638, 54.934646),   # west along the village street
    (-7.461655, 54.935478),   # round the corner, heading north
    (-7.456729, 54.938824),   # north-east out of the village to the R265
    (-7.455321, 54.942261),   # R265
    (-7.449379, 54.949044),   # R265, just south of Coxtown crossroads
    (-7.440309, 54.952661),   # L2141 east of Coxtown, by Tonagh
    (-7.435617, 54.946964),   # R236 south-west of Carrigans, along the Foyle
]
D = sys.argv[1].rstrip('/') + '/'
os.makedirs(D + 'bake', exist_ok=True)
LAT0, LON0 = 54.94, -7.445
KX = 111320 * math.cos(math.radians(LAT0)); KY = 110574
def xy(lat, lon): return ((lon - LON0) * KX, -(lat - LAT0) * KY)   # metres: x east, y south
RMIN = 28.0       # minimum bend radius, metres
CARR = xy(54.9509259, -7.4294746); STJ = xy(54.9345187, -7.4582401)          # OSM place=village nodes
COXTOWN = xy(54.952, -7.4485); CARR_JN = xy(54.9508, -7.4306); R265_JN = xy(54.94, -7.4545)  # junctions, for signs

# ---------- the route
r = json.load(open(D + 'osm/route.json'))['routes'][0]
print('OSRM distance (m)', round(r['distance']))
P = np.array([xy(la, lo) for lo, la in r['geometry']['coordinates']])
P = P[np.linalg.norm(P - np.roll(P, 1, 0), axis=1) > 0.5]
if np.linalg.norm(P[0] - P[-1]) < 1: P = P[:-1]
def resample(P, step):
    Q = np.vstack([P, P[:1]]); seg = np.linalg.norm(np.diff(Q, axis=0), axis=1); s = np.concatenate([[0], np.cumsum(seg)])
    k = max(3, int(round(s[-1] / step))); t = np.arange(k) * (s[-1] / k)
    return np.column_stack([np.interp(t, s, Q[:, 0]), np.interp(t, s, Q[:, 1])])
P = resample(P, 5.0)
# out-and-back spikes at waypoints: drop points where the heading reverses
for _ in range(20):
    d1 = np.roll(P, -1, 0) - P; d0 = P - np.roll(P, 1, 0)
    cosang = (d1 * d0).sum(1) / np.maximum(np.linalg.norm(d1, axis=1) * np.linalg.norm(d0, axis=1), 1e-9)
    bad = cosang < -0.5
    if not bad.any(): break
    P = resample(P[~bad], 5.0)
def radius(P, k=6):   # radius of the circle through points i-k, i, i+k
    a, b, c = np.roll(P, k, 0), P, np.roll(P, -k, 0)
    ab, bc, ca = np.linalg.norm(a - b, axis=1), np.linalg.norm(b - c, axis=1), np.linalg.norm(c - a, axis=1)
    cross = np.abs((b - a)[:, 0] * (c - a)[:, 1] - (b - a)[:, 1] * (c - a)[:, 0])
    return ab * bc * ca / np.maximum(cross * 2, 1e-9)
orig = P.copy()
for it in range(4000):
    r_ = np.minimum(radius(P, 3), radius(P, 6))
    bad = r_ < RMIN
    if not bad.any(): break
    w = np.convolve(np.concatenate([bad[-12:], bad, bad[:12]]).astype(float), np.ones(13) / 13, 'same')[12:-12]
    w = np.clip(w * 3, 0, 1)[:, None] * 0.5
    P = P + w * ((np.roll(P, 1, 0) + np.roll(P, -1, 0)) / 2 - P)
    if it % 50 == 49: P = resample(P, 5.0)
P = resample(P, 5.0)
print('smoothing iterations', it, 'min radius (m)', round(float(np.min(np.minimum(radius(P, 3), radius(P, 6)))), 1))
dev = max(min(np.linalg.norm(orig - p, axis=1)) for p in P[::2]); print('max shift from the real road (m)', round(dev, 1))
# near passes: distance between points more than 150 m apart along the loop
n = len(P); mind = 1e9; where = None
for i in range(0, n, 2):
    d = np.linalg.norm(P - P[i], axis=1)
    idx = np.arange(n); sep = np.minimum(abs(idx - i), n - abs(idx - i))
    d[sep * 5 < 150] = 1e9
    j = int(np.argmin(d))
    if d[j] < mind: mind = d[j]; where = (P[i].round(), P[j].round())
print('closest approach of two different parts of the loop (m)', round(float(mind), 1), where)
L = float(np.sum(np.linalg.norm(np.diff(np.vstack([P, P[:1]]), axis=0), axis=1)))
RAW = resample(P, 20)
s0 = np.array(xy(WAYPOINTS[0][1], WAYPOINTS[0][0])); i0 = int(np.argmin(np.linalg.norm(RAW - s0, axis=1)))
RAW = np.roll(RAW, -i0, 0)
def frac(pt): return round(int(np.argmin(np.linalg.norm(RAW - np.array(pt), axis=1)))/ len(RAW), 4)
MARKS = {'r265': frac(R265_JN), 'coxtown': frac(COXTOWN), 'carrigans': frac(CARR_JN)}
print('loop length (m)', round(L), 'control points', len(RAW), 'marks', MARKS)

# ---------- the Foyle: centreline, then the real banks either side of it
water = json.load(open(D + 'osm/water.json'))['elements']
segs = [[xy(g['lat'], g['lon']) for g in e['geometry']] for e in water if e['type'] == 'way' and e['tags'].get('name') == 'Foyle']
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
Rr = np.array(chain); Rr = Rr if Rr[0, 1] > Rr[-1, 1] else Rr[::-1]          # upstream (south) first
seg = np.linalg.norm(np.diff(Rr, axis=0), axis=1); s = np.concatenate([[0], np.cumsum(seg)])
t = np.arange(0, s[-1], 40.0); Rr = np.column_stack([np.interp(t, s, Rr[:, 0]), np.interp(t, s, Rr[:, 1])])
cx, cy = np.mean(P[:, 0]), np.mean(P[:, 1])
Rr = Rr[np.linalg.norm(Rr - [cx, cy], axis=1) < 4500]
for _ in range(3): Rr[1:-1] = (Rr[:-2] + 2 * Rr[1:-1] + Rr[2:]) / 4
banks = []
for e in json.load(open(D + 'osm/rel.json'))['elements']:
    for m in e['members']:
        if m['role'] != 'outer': continue
        g = m.get('geometry') or []
        for a, b in zip(g, g[1:]):
            if a and b: banks.append(xy(a['lat'], a['lon']) + xy(b['lat'], b['lon']))
banks = np.array(banks)
def ray(o, d, cap=900.0):   # distance along d from o to the first bank segment
    a = banks[:, :2]; b = banks[:, 2:]; e = b - a
    den = d[0] * e[:, 1] - d[1] * e[:, 0]
    with np.errstate(divide='ignore', invalid='ignore'):
        tt = ((a[:, 0] - o[0]) * e[:, 1] - (a[:, 1] - o[1]) * e[:, 0]) / den
        uu = ((a[:, 0] - o[0]) * d[1] - (a[:, 1] - o[1]) * d[0]) / den
    ok = (np.abs(den) > 1e-9) & (tt > 0) & (uu >= 0) & (uu <= 1)
    return float(min(np.min(tt[ok]) if ok.any() else cap, cap))
C, Hw = [], []
for i in range(len(Rr)):
    tg = Rr[min(i + 1, len(Rr) - 1)] - Rr[max(i - 1, 0)]; tg = tg / np.linalg.norm(tg); nrm = np.array([-tg[1], tg[0]])
    dl, dr = ray(Rr[i], nrm), ray(Rr[i], -nrm)
    C.append(Rr[i] + nrm * (dl - dr) / 2); Hw.append((dl + dr) / 2)
C = np.array(C); Hw = np.array(Hw)
for _ in range(4):
    C[1:-1] = (C[:-2] + 2 * C[1:-1] + C[2:]) / 4; Hw[1:-1] = (Hw[:-2] + 2 * Hw[1:-1] + Hw[2:]) / 4
# the river must stay clear of the road (and its verges): pull the near bank back if it ever gets close
CLEAR = 40.0
for i in range(len(C)):
    d = np.linalg.norm(P - C[i], axis=1).min()
    if d - Hw[i] < CLEAR: Hw[i] = max(20.0, d - CLEAR)
dr = min(float(np.min(np.linalg.norm(P - q, axis=1)) - h) for q, h in zip(C, Hw))
print('river points', len(C), 'half width (m) min/mean/max', round(Hw.min()), round(Hw.mean()), round(Hw.max()), 'closest road-to-water (m)', round(dr))

# ---------- buildings near the loop
bld = json.load(open(D + 'osm/bld.json'))['elements']
B = []
for e in bld:
    g = np.array([xy(p['lat'], p['lon']) for p in e['geometry']])
    if len(g) < 4: continue
    c = g[:-1].mean(axis=0)
    d = np.linalg.norm(P - c, axis=1); i = int(np.argmin(d))
    if d[i] > 110: continue
    ed = np.diff(g, axis=0); k = int(np.argmax(np.linalg.norm(ed, axis=1))); ang = math.atan2(ed[k, 1], ed[k, 0])
    ca, sa = math.cos(ang), math.sin(ang); loc = (g - c) @ np.array([[ca, -sa], [sa, ca]])
    w, h = float(np.ptp(loc[:, 0])), float(np.ptp(loc[:, 1]))
    if w * h < 25: continue
    t = e.get('tags', {})
    kind = 'church' if t.get('building') == 'church' or t.get('amenity') == 'place_of_worship' else ('shed' if t.get('building') in ('shed', 'garage', 'farm_auxiliary') else '')
    B.append([round(float(c[0]), 1), round(float(c[1]), 1), round(w, 1), round(h, 1), round(ang, 3), kind])
print('buildings within 110 m of the loop', len(B), collections.Counter(b[5] for b in B))

if plt:
    fig, ax = plt.subplots(1, 2, figsize=(20, 10))
    for a in ax:
        a.plot(orig[:, 0], -orig[:, 1], color='#999', lw=4)
        a.plot(P[:, 0], -P[:, 1], 'r-', lw=1)
        a.plot(RAW[:, 0], -RAW[:, 1], 'k.', ms=3); a.plot(RAW[0, 0], -RAW[0, 1], 'go', ms=10); a.plot(RAW[10, 0], -RAW[10, 1], 'yo', ms=7)
        nrm = np.gradient(C, axis=0); nrm = np.column_stack([-nrm[:, 1], nrm[:, 0]]) / np.linalg.norm(nrm, axis=1)[:, None]
        for sgn in (-1, 1): a.plot(C[:, 0] + sgn * nrm[:, 0] * Hw, -(C[:, 1] + sgn * nrm[:, 1] * Hw), 'b-', lw=1.5)
        for bb in banks[::1]: a.plot([bb[0], bb[2]], [-bb[1], -bb[3]], color='#9cf', lw=0.6)
        for b in B: a.plot(b[0], -b[1], 's', color='m' if b[5] == 'church' else '#a55', ms=2)
        a.set_aspect('equal'); a.grid(alpha=.3)
    ax[0].set_xlim(-1600, 1800); ax[0].set_ylim(-1200, 2200)
    ax[1].set_xlim(-1200, -400); ax[1].set_ylim(-750, 100)
    plt.savefig(D + 'bake/baked.png', dpi=60)

# ---------- write the data block into the game
def flat(a): return ','.join('%d' % round(v) for p in a for v in p)
bl = ','.join('[%s]' % ','.join(['%.1f' % b[0], '%.1f' % b[1], '%.1f' % b[2], '%.1f' % b[3], '%.2f' % b[4], "'%s'" % b[5] if b[5] else '0']) for b in B)
riv = ','.join('%d,%d,%d' % (round(x), round(y), round(h)) for (x, y), h in zip(C, Hw))
js = f"""// Real roads from OpenStreetMap (© OpenStreetMap contributors, ODbL), baked offline by tools/bake_osm.py
// (route through Levi's waypoints by the OSRM router over OSM data): St Johnston, a jog west through the village,
// north-east up the R265 to Coxtown, east on the L2141 past Tonagh to Carrigans, then south-west down the R236
// beside the Foyle. {L / 1000:.2f} km. Metres east (x) and south (y) of 54.94 N, 7.445 W; bends eased to a {RMIN:.0f} m radius.
const RAW_M = [{flat(RAW)}];
// where the junctions are, as a fraction of the lap from the start line
const MARKS = {json.dumps(MARKS)};
// River Foyle from its OSM riverbank polygons: centre x, y and half width per point, metres
const RIVER_M = [{riv}];
// village centres (OSM place=village) and building footprints near the road: [x, y, w, h, angle, kind]
const CARRIGANS_M = {[round(c, 1) for c in CARR]}, STJOHNSTON_M = {[round(c, 1) for c in STJ]};
const OSM_BUILDINGS = [{bl}];
"""
f = sys.argv[2]; s = open(f).read()
a = s.index('// Real roads from OpenStreetMap'); b = s.index('const S = ')
open(f, 'w').write(s[:a] + js + s[b:])
