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
   roads.json  every road round the loop, for the side roads (Overpass):
       [out:json][timeout:90];
       way["highway"~"^(primary|secondary|tertiary|unclassified|residential|trunk|service|track|living_street)$"](54.925,-7.475,54.965,-7.415);
       out geom tags;
   all.json    POIs, land use, walls, stop signs, poles (Overpass), one query:
       [out:json][timeout:120]; (
         way["highway"](54.926,-7.470,54.962,-7.420);
         nwr["amenity"](54.926,-7.470,54.962,-7.420); nwr["shop"](54.926,-7.470,54.962,-7.420);
         nwr["tourism"](54.926,-7.470,54.962,-7.420); nwr["leisure"](54.926,-7.470,54.962,-7.420);
         nwr["craft"](54.926,-7.470,54.962,-7.420); nwr["office"](54.926,-7.470,54.962,-7.420);
         node["highway"~"street_lamp|bus_stop|traffic_signals|stop|give_way"](54.926,-7.470,54.962,-7.420);
         node["power"](54.926,-7.470,54.962,-7.420); way["power"](54.926,-7.470,54.962,-7.420);
         way["barrier"](54.926,-7.470,54.962,-7.420); node["barrier"](54.926,-7.470,54.962,-7.420);
         node["traffic_sign"](54.926,-7.470,54.962,-7.420);
         way["landuse"](54.920,-7.480,54.968,-7.410); way["natural"~"wood|scrub|grassland"](54.920,-7.480,54.968,-7.410);
         relation["landuse"](54.920,-7.480,54.968,-7.410);
       ); out geom tags;
   (e.g. curl --data-urlencode "data@q.txt" https://overpass-api.de/api/interpreter; retry with a back-off when busy)
2. python3 tools/bake_osm.py DIR maps/donegal.js    (needs numpy; matplotlib optional for DIR/bake/baked.png)
   (Cape Town: python3 tools/bake_osm.py DIR maps/capetown.js capetown; see the Cape Town notes by WAYPOINTS)

It eases bends tighter than RMIN, checks the road ribbon never comes near another part of itself, resamples to
control points for the game's Catmull-Rom spline, finds the Foyle's real banks along its centreline (a centre and a
half width per point), follows every other road out from its junction with the loop (and every street in the
villages), collects building footprints (with levels, roof shape and POI names where OSM has them), land use, walls,
stop signs and poles, and writes the map's data module (maps/<name>.js), which index.html imports.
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
# Cape Town, 1975: Dezzie's Sea Point loop (python3 tools/bake_osm.py DIR maps/capetown.js capetown). Data as above, but
# the bbox is Sea Point (-33.935,18.362,-33.893,18.418), the "river" is the Atlantic (coast.json: way["natural"="coastline"])
# and the loop is Beach Road south-west along the promenade -> Cassel Road -> Regent Road -> Main Road north-east ->
# Three Anchor Bay Road -> Beach Road (5.3 km).
MAPN = sys.argv[3] if len(sys.argv) > 3 else 'donegal'
if MAPN == 'capetown':
    WAYPOINTS = [
        (18.397935, -33.906685),  # start: Beach Road at Three Anchor Bay, heading south-west along the promenade
        (18.390796, -33.910355),  # Beach Road
        (18.383284, -33.921033),  # round the bend at Rocklands and up Cassel Road to Regent Road
        (18.391758, -33.913382),  # Main Road
    ]
# Mamore Gap, Inishowen (python3 tools/route_mamore.py DIR, then python3 tools/bake_osm.py DIR maps/mamore.js mamore): the loop
# is part real, part made up (see route_mamore.py), the "river" is Lough Swilly (coast.json), bbox 55.222,-7.540,55.262,-7.475
# (roads 55.20,-7.58,55.30,-7.42). It keeps tighter bends than the others, and more control points to hold them.
if MAPN == 'mamore': WAYPOINTS = [(-7.5075, 55.2432)]      # the start line only: the L1581 by the lough, heading north-east
D = sys.argv[1].rstrip('/') + '/'
os.makedirs(D + 'bake', exist_ok=True)
LAT0, LON0 = {'donegal': (54.94, -7.445), 'capetown': (-33.914, 18.390), 'mamore': (55.242, -7.508)}[MAPN]
KX = 111320 * math.cos(math.radians(LAT0)); KY = 110574
def xy(lat, lon): return ((lon - LON0) * KX, -(lat - LAT0) * KY)   # metres: x east, y south
RMIN = 17.0 if MAPN == 'mamore' else 28.0       # minimum bend radius, metres
if MAPN == 'donegal':
    CARR = xy(54.9509259, -7.4294746); STJ = xy(54.9345187, -7.4582401)          # OSM place=village nodes
    COXTOWN = xy(54.952, -7.4485); CARR_JN = xy(54.9508, -7.4306); R265_JN = xy(54.94, -7.4545)  # junctions, for signs
    MARK_PTS = {'r265': R265_JN, 'coxtown': COXTOWN, 'carrigans': CARR_JN}
elif MAPN == 'mamore':   # Lenan's houses are just off the loop; the other "village" is the Gap itself (nobody lives there)
    CARR = (394.0, 413.0); STJ = (-540.0, -40.0)
    MARK_PTS = {'junction': (425, -505), 'hairpin': (455, -298), 'turnoff': (359, 358), 'descent': (30, 335), 'shore': (-368, 161)}
else:   # the "villages" are Sea Point's Regent Road shops and Three Anchor Bay; marks are the turns off and onto Beach Road
    CARR = xy(-33.9178, 18.3862); STJ = xy(-33.9080, 18.3962)
    MARK_PTS = {'cassel': xy(-33.9205, 18.3820), 'mainroad': xy(-33.9184, 18.3875), 'threeanchor': xy(-33.9076, 18.3972)}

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
RAW = resample(P, 10 if MAPN == 'mamore' else 20)
s0 = np.array(xy(WAYPOINTS[0][1], WAYPOINTS[0][0])); i0 = int(np.argmin(np.linalg.norm(RAW - s0, axis=1)))
RAW = np.roll(RAW, -i0, 0)
def frac(pt): return round(int(np.argmin(np.linalg.norm(RAW - np.array(pt), axis=1)))/ len(RAW), 4)
MARKS = {k: frac(v) for k, v in MARK_PTS.items()}
print('loop length (m)', round(L), 'control points', len(RAW), 'marks', MARKS)

# ---------- the Foyle: centreline, then the real banks either side of it
def foyle():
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

    return C, Hw, banks

# ---------- the Atlantic (Cape Town): the OSM coastline, heavily smoothed, as the near "bank" of a very wide river
def sea():
    ways = [[xy(g['lat'], g['lon']) for g in e['geometry']] for e in json.load(open(D + 'osm/coast.json'))['elements']
            if e['type'] == 'way' and e['geometry'][0] != e['geometry'][-1]]          # (closed ways are islets)
    cx, cy = np.mean(P[:, 0]), np.mean(P[:, 1])
    chain = ways.pop(int(np.argmin([min(math.dist(p, (cx, cy)) for p in w) for w in ways])))
    while ways:   # coastline ways run end to start: join them up into one line
        best = None
        for i, w in enumerate(ways):
            for front in (False, True):
                d = math.dist(chain[0], w[-1]) if front else math.dist(chain[-1], w[0])
                if best is None or d < best[0]: best = (d, i, front)
        d, i, front = best
        if d > 50: break
        w = ways.pop(i); chain = w + chain if front else chain + w
    Rr = np.array(chain)
    seg = np.linalg.norm(np.diff(Rr, axis=0), axis=1); s_ = np.concatenate([[0], np.cumsum(seg)])
    t = np.arange(0, s_[-1], 40.0); Rr = np.column_stack([np.interp(t, s_, Rr[:, 0]), np.interp(t, s_, Rr[:, 1])])
    cx, cy = np.mean(P[:, 0]), np.mean(P[:, 1])
    near = np.linalg.norm(Rr - [cx, cy], axis=1) < 2300   # one unbroken stretch of coast, round the point nearest the loop
    k = int(np.argmin(np.linalg.norm(Rr - [cx, cy], axis=1))); i0 = k; i1 = k
    while i0 > 0 and near[i0 - 1]: i0 -= 1
    while i1 < len(Rr) - 1 and near[i1 + 1]: i1 += 1
    Rr = Rr[i0:i1 + 1]
    # the coast as a single-valued curve across the loop's main axis (so the band can't fold back on itself):
    # u along the coast (south-west to north-east), v out to sea; the near bank is the coast's v, smoothed, kept CLEAR of the road
    ev, evec = np.linalg.eigh(np.cov((P - [cx, cy]).T)); ax_u = evec[:, -1]; ax_v = np.array([-ax_u[1], ax_u[0]])
    if MAPN == 'mamore': ax_u, ax_v = np.array([0.0, -1.0]), np.array([-1.0, 0.0])   # (the coast runs north-south, the lough is west)
    if np.mean((Rr - [cx, cy]) @ ax_v) < 0: ax_v = -ax_v
    cu, cv = (Rr - [cx, cy]) @ ax_u, (Rr - [cx, cy]) @ ax_v
    pu, pv = (P - [cx, cy]) @ ax_u, (P - [cx, cy]) @ ax_v
    B = 40.0; us = np.arange(np.floor(cu.min() / B) * B, cu.max() + B, B)
    vb = np.array([np.median(cv[np.abs(cu - u) < B]) if (np.abs(cu - u) < B).any() else np.nan for u in us])
    ok = ~np.isnan(vb); vb = np.interp(us, us[ok], vb[ok])
    for _ in range(8): vb[1:-1] = (vb[:-2] + 2 * vb[1:-1] + vb[2:]) / 4
    need = np.array([pv[np.abs(pu - u) < B * 1.5].max() + 22.0 if (np.abs(pu - u) < B * 1.5).any() else -1e9 for u in us])
    vb = np.maximum(vb, need)
    for _ in range(10): vb[1:-1] = np.maximum(vb[1:-1], (vb[:-2] + 2 * vb[1:-1] + vb[2:]) / 4)
    for _ in range(4): vb[1:-1] = np.maximum(need[1:-1], (vb[:-2] + 2 * vb[1:-1] + vb[2:]) / 4)
    HWS = 800.0
    C = np.array([cx, cy]) + us[:, None] * ax_u + (vb + HWS)[:, None] * ax_v
    Hw = np.full(len(C), HWS); nrm = np.tile(ax_v, (len(C), 1))
    return C, Hw, np.zeros((0, 4)), nrm

if MAPN == 'donegal': C, Hw, banks = foyle()
else:   # the sea must stay clear of the road: move the band out to sea (along its own normal, smoothly) where it comes too close
    C, Hw, banks, SN = sea()
    dr = min(float(np.min(np.linalg.norm(P - q, axis=1)) - h) for q, h in zip(C, Hw))
    print('sea points', len(C), 'closest road-to-water (m)', round(dr))

# ---------- helpers for the village detail
def rdp(pts, eps):   # Ramer-Douglas-Peucker
    if len(pts) < 3: return pts
    a, b = np.array(pts[0]), np.array(pts[-1]); ab = b - a; L2 = float(ab @ ab)
    best, bi = -1, 0
    for i in range(1, len(pts) - 1):
        p = np.array(pts[i])
        d = abs(ab[0] * (p - a)[1] - ab[1] * (p - a)[0]) / math.sqrt(L2) if L2 > 1e-9 else float(np.linalg.norm(p - a))
        if d > best: best, bi = d, i
    if best <= eps: return [pts[0], pts[-1]]
    return rdp(pts[:bi + 1], eps)[:-1] + rdp(pts[bi:], eps)
def inpoly(p, poly):
    x, y = p; c = False; n = len(poly)
    for i in range(n):
        x1, y1 = poly[i]; x2, y2 = poly[(i + 1) % n]
        if (y1 > y) != (y2 > y) and x < (x2 - x1) * (y - y1) / (y2 - y1) + x1: c = not c
    return c
def segdist(p, P):   # distance from p to the closed polyline P
    a = P; b = np.roll(P, -1, 0); ab = b - a
    t = np.clip(((p - a) * ab).sum(1) / np.maximum((ab * ab).sum(1), 1e-9), 0, 1)
    return float(np.min(np.linalg.norm(a + ab * t[:, None] - p, axis=1)))
VR = {'carr': (np.array(CARR), 520.0 if MAPN == 'donegal' else 560.0), 'stj': (np.array(STJ), 620.0 if MAPN == 'donegal' else 420.0)}   # how far out each village's streets are drawn
def in_village(p): return any(np.linalg.norm(np.array(p) - c) < r for c, r in VR.values())

# ---------- side roads: every real road that meets the loop, drawn out from its junction
# (a road type code per polyline: 0 secondary, 1 tertiary, 2 unclassified, 3 residential, 4 service, 5 track)
HW = {'secondary': 0, 'primary': 0, 'tertiary': 1, 'unclassified': 2, 'residential': 3, 'living_street': 3, 'service': 4, 'track': 5}
roads = json.load(open(D + 'osm/roads.json'))['elements']
Rorig = np.array([xy(la, lo) for lo, la in r['geometry']['coordinates']])
def route_d(p):
    a = Rorig[:-1]; b = Rorig[1:]; ab = b - a
    t = np.clip(((p - a) * ab).sum(1) / np.maximum((ab * ab).sum(1), 1e-9), 0, 1)
    return float(np.min(np.linalg.norm(a + ab * t[:, None] - p, axis=1)))
nkey = lambda g: (round(g['lat'], 7), round(g['lon'], 7))
npos, adj = {}, collections.defaultdict(list)
for e in roads:
    if e['type'] != 'way': continue
    hw = e['tags'].get('highway')
    if hw not in HW: continue
    g = e['geometry']
    for u, v in zip(g, g[1:]):
        ku, kv = nkey(u), nkey(v); npos[ku] = np.array(xy(*ku)); npos[kv] = np.array(xy(*kv))
        adj[ku].append((kv, hw)); adj[kv].append((ku, hw))
onr = {k: route_d(p) < 3.0 for k, p in npos.items()}
LMAX = {0: 450, 1: 420, 2: 380, 3: 260, 4: 70, 5: 110}
seen_edges, SIDE = set(), []
def walk(start, nxt, hw, first, budget):
    """follow a chain of edges from start through nxt; returns the polyline and continues into branches"""
    pts, cur, prev, used = [npos[start]], nxt, start, 0.0
    code = HW[hw]
    while True:
        ek = frozenset((prev, cur))
        if ek in seen_edges: break
        seen_edges.add(ek)
        seg = float(np.linalg.norm(npos[cur] - npos[prev]))
        if used + seg > budget and not in_village(npos[cur]):
            t = (budget - used) / max(seg, 1e-9); pts.append(npos[prev] + (npos[cur] - npos[prev]) * t); used = budget; break
        used += seg; pts.append(npos[cur])
        if onr[cur]: break                             # came back to the loop
        if used > 700: break
        outs = [(v, h) for v, h in adj[cur] if v != prev and frozenset((cur, v)) not in seen_edges]
        if len(outs) == 1 and HW.get(outs[0][1]) == code:
            prev, cur = cur, outs[0][0]; continue
        for v, h in outs:                              # a branch: each way out is its own polyline
            if onr[v]: continue
            walk(cur, v, h, False, budget - used if HW[h] >= code else LMAX[HW[h]])
        break
    if len(pts) >= 2:
        SIDE.append((code, first, pts))
for k in list(npos):
    if not onr[k]: continue
    for v, hw in adj[k]:
        if onr[v] or frozenset((k, v)) in seen_edges: continue
        if hw == 'track' and not onr[k]: continue
        walk(k, v, hw, True, LMAX[HW[hw]])
# village streets that don't touch the loop
for k in list(npos):
    if onr[k] or not in_village(npos[k]): continue
    for v, hw in adj[k]:
        if hw == 'track' or frozenset((k, v)) in seen_edges or onr[v]: continue
        walk(k, v, hw, False, 600)
# snap each junction onto the eased loop, simplify, and drop anything that is really the loop itself
out = []
for code, first, pts in SIDE:
    pts = [np.array(p) for p in pts]
    if first:
        j = int(np.argmin(np.linalg.norm(P - pts[0], axis=1))); pts[0] = P[j]
    pts = rdp([tuple(map(float, p)) for p in pts], 1.5)
    Lp = sum(math.dist(a, b) for a, b in zip(pts, pts[1:]))
    if Lp < 12: continue
    if not first and max(route_d(np.array(p)) for p in pts) < 8: continue
    out.append((code, int(first), pts))
SIDE = out
print('side roads', len(SIDE), 'junctions on the loop', sum(s[1] for s in SIDE), collections.Counter(s[0] for s in SIDE))

# ---------- POIs, land use, walls, stop signs and ESB poles
ALL = json.load(open(D + 'osm/all.json'))['elements']
def centre(e):
    if 'lat' in e: return np.array(xy(e['lat'], e['lon']))
    g = e.get('geometry') or []; return np.array([xy(p['lat'], p['lon']) for p in g if p]).mean(axis=0)
def ring(e): return [xy(p['lat'], p['lon']) for p in (e.get('geometry') or []) if p]
POI = []   # (point, label, kind)
for e in ALL:
    t = e['tags']
    if t.get('amenity') == 'post_office': POI.append((centre(e), t.get('name', 'POST OFFICE').upper(), 'po'))
    elif t.get('shop') or t.get('amenity') in ('pub', 'bar', 'cafe', 'fast_food', 'restaurant', 'fuel', 'community_centre', 'pharmacy', 'bank'):
        POI.append((centre(e), t.get('name', '').upper(), 'shop'))
SCHOOLS = [ring(e) for e in ALL if e['tags'].get('amenity') == 'school' and e['type'] == 'way']
LU_KIND = {'residential': 1, 'grass': 2, 'meadow': 2, 'village_green': 2, 'forest': 3, 'wood': 3, 'scrub': 3, 'farmyard': 4,
           'religious': 2, 'grave_yard': 5, 'cemetery': 5, 'pitch': 6, 'parking': 7, 'school': 2, 'brownfield': 4, 'garden': 2}
if MAPN != 'donegal': LU_KIND.update({'beach': 8, 'sand': 8, 'scrub': 9, 'heath': 9, 'park': 2, 'recreation_ground': 2})
LU = []
for e in ALL:
    if e['type'] != 'way': continue
    t = e['tags']; k = t.get('landuse') or t.get('natural') or t.get('leisure') or t.get('amenity')
    if k not in LU_KIND: continue
    g = ring(e)
    if len(g) < 4 or math.dist(g[0], g[-1]) > 1: continue
    g = rdp(g[:-1], 2.0)
    if len(g) < 3: continue
    if min(np.linalg.norm(P - np.array(g).mean(axis=0), axis=1)) > 1600: continue
    LU.append((LU_KIND[k], g, t.get('sport', '')))
LU.sort(key=lambda u: u[0] in (6, 7, 5))     # pitches, car parks and graveyards on top
WALLS = [rdp(ring(e), 1.0) for e in ALL if e['tags'].get('barrier') in ('wall', 'stone_wall') and e['type'] == 'way']
STOPS = [centre(e) for e in ALL if e['tags'].get('highway') == 'stop']
POLES = [centre(e) for e in ALL if e['tags'].get('power') == 'pole']
POLES = [p for p in POLES if np.min(np.linalg.norm(P - p, axis=1)) < 60]
print('POIs', [(p[1], p[2]) for p in POI], 'schools', len(SCHOOLS), 'land use', collections.Counter(u[0] for u in LU), 'walls', len(WALLS), 'stop signs', len(STOPS), 'poles near the loop', len(POLES))

# ---------- buildings: the villages' whole footprints, and any near the loop out the country
bld = json.load(open(D + 'osm/bld.json'))['elements']
B = []
for e in bld:
    t = e.get('tags', {})
    if t.get('building') in ('construction', 'roof'): continue
    gl = [xy(p['lat'], p['lon']) for p in e['geometry']]
    g = np.array(gl)
    if len(g) < 4: continue
    c = g[:-1].mean(axis=0)
    d = float(np.min(np.linalg.norm(P - c, axis=1)))
    if d > 150 and not in_village(c): continue
    ed = np.diff(g, axis=0); k = int(np.argmax(np.linalg.norm(ed, axis=1))); ang = math.atan2(ed[k, 1], ed[k, 0])
    ca, sa = math.cos(ang), math.sin(ang); loc = (g - c) @ np.array([[ca, -sa], [sa, ca]])
    w, h = float(np.ptp(loc[:, 0])), float(np.ptp(loc[:, 1]))
    if w * h < 20: continue
    bt = t.get('building')
    kind = 'church' if bt == 'church' or t.get('amenity') == 'place_of_worship' else \
        'shed' if bt in ('shed', 'garage', 'farm_auxiliary', 'industrial', 'digester', 'barn', 'garages') or (MAPN != 'capetown' and w * h > 450 and bt not in ('house', 'detached')) else ''
    label = t.get('name', '').upper()
    if kind == 'church' and not label: label = 'CHURCH'
    if not label and kind != 'shed' and any(len(sp) > 2 and inpoly(tuple(c), sp) for sp in SCHOOLS): label = 'SCHOOL'; kind = 'school'
    lv = t.get('building:levels'); lv = int(float(lv)) if lv and lv.replace('.', '').isdigit() else 0
    roof = {'hipped': 1, 'gabled': 0, 'flat': 2}.get(t.get('roof:shape', ''), -1)
    B.append([round(float(c[0]), 1), round(float(c[1]), 1), round(w, 1), round(h, 1), round(ang, 3), kind, label, lv, roof, round(d)])
# each named POI goes on one building: the one it is in, or else the nearest within 25 m
for pp, lab, pk in POI:
    if not lab or MAPN == 'capetown': continue   # (Cape Town is 1975: today's shop names would be wrong)
    cand = sorted(B, key=lambda b: math.dist(b[:2], pp))
    if cand and math.dist(cand[0][:2], pp) < 25 and not cand[0][6]: cand[0][6] = lab; cand[0][5] = cand[0][5] if cand[0][5] == 'church' else pk
if MAPN == 'capetown':   # 1975: keep church, school and old block names, drop today's businesses and new developments
    import re as _re
    DENY = _re.compile(r'\d|FNB|BETTING|SUPA|CITI|TELKOM|IMPROVEMENT|MEDICAL|LIBRARY|GUEST HOUSE|RETREAT|CARE CENTRE|EQUINOX|TENONQ|PIAZZA|BRIDGE CENTRE|NATIONAL SEA RESCUE')
    for b_ in B:
        if b_[6] and DENY.search(b_[6]): b_[6] = 0 if b_[5] not in ('church', 'school') else b_[6]
print('buildings', len(B), collections.Counter(b[5] for b in B), 'labelled', [b[6] for b in B if b[6]])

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
        for code, first, pts in SIDE: a.plot([p[0] for p in pts], [-p[1] for p in pts], '-', color='#f80' if first else '#0a0', lw=1)
        for kind, g, sp in LU: a.fill([p[0] for p in g], [-p[1] for p in g], alpha=0.25, color='C%d' % kind)
        a.set_aspect('equal'); a.grid(alpha=.3)
    if MAPN == 'donegal': ax[0].set_xlim(-1600, 1800); ax[0].set_ylim(-1200, 2200); ax[1].set_xlim(-1200, -400); ax[1].set_ylim(-750, 100)
    else: ax[0].set_xlim(P[:, 0].min() - 600, P[:, 0].max() + 600); ax[0].set_ylim(-P[:, 1].max() - 600, -P[:, 1].min() + 600); ax[1].set_xlim(CARR[0] - 500, CARR[0] + 500); ax[1].set_ylim(-CARR[1] - 500, -CARR[1] + 500)
    plt.savefig(D + 'bake/baked.png', dpi=60)

# ---------- write the data block into the game
def flat(a): return ','.join('%d' % round(v) for p in a for v in p)
bl = ','.join('[%s]' % ','.join(['%.1f' % b[0], '%.1f' % b[1], '%.1f' % b[2], '%.1f' % b[3], '%.2f' % b[4], "'%s'" % b[5] if b[5] else '0',
                                  json.dumps(b[6]) if b[6] else '0', str(b[7]), str(b[8]), str(b[9])]) for b in B)
def pl(pts): return '[' + ','.join('%.1f,%.1f' % (x, y) for x, y in pts) + ']'
side = ','.join('[%d,%d,%s]' % (code, first, pl(pts)) for code, first, pts in SIDE)
lu = ','.join('[%d,%s,%s]' % (k, json.dumps(sp), pl(g)) for k, g, sp in LU)
walls = ','.join(pl(w) for w in WALLS)
pts1 = lambda A: ','.join('%.1f,%.1f' % (p[0], p[1]) for p in A)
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
// village centres (OSM place=village) and building footprints:
// [x, y, w, h, angle, kind, label (OSM name or what it is), building:levels (0 = not tagged), roof:shape (-1 not tagged, 0 gable, 1 hipped, 2 flat), metres from the loop]
const CARRIGANS_M = {[round(c, 1) for c in CARR]}, STJOHNSTON_M = {[round(c, 1) for c in STJ]};
const OSM_BUILDINGS = [{bl}];
// every other real road that meets the loop (or runs through a village): [type 0 secondary .. 5 track, starts at the loop?, [x, y, ...]]
const OSM_SIDE = [{side}];
// land use polygons: [kind 1 residential, 2 grass, 3 wood, 4 farmyard, 5 graveyard, 6 pitch, 7 car park, sport, [x, y, ...]]
const OSM_LANDUSE = [{lu}];
// walls (barrier=wall), stop signs (highway=stop) and ESB poles (power=pole) near the loop
const OSM_WALLS = [{walls}];
const OSM_STOPS = [{pts1(STOPS)}], OSM_POLES = [{pts1(POLES)}];
"""
if MAPN == 'mamore':
    js = js.replace("(route through Levi's waypoints by the OSRM router over OSM data): St Johnston, a jog west through the village,\n// north-east up the R265 to Coxtown, east on the L2141 past Tonagh to Carrigans, then south-west down the R236\n// beside the Foyle.",
                    "(the loop by tools/route_mamore.py): the L1581 shore road and the L1531 up towards the Gap of Mamore are real;\n// the hairpin descent back down to the shore is MADE UP, there is no road there.")
    js = js.replace('54.94 N, 7.445 W', '55.242 N, 7.508 W').replace('// River Foyle from its OSM riverbank polygons', '// Lough Swilly: the OSM coastline smoothed, as the near bank of a very wide band')
    js = js.replace('const CARRIGANS_M', 'const THEGAP_M').replace('STJOHNSTON_M', 'LENAN_M')
f = sys.argv[2]   # the map's module, maps/<name>.js (the terrain block in it, from bake_dem.py, is kept)
if MAPN == 'capetown':
    js = js.replace("Levi's waypoints by the OSRM router over OSM data): St Johnston, a jog west through the village,\n// north-east up the R265 to Coxtown, east on the L2141 past Tonagh to Carrigans, then south-west down the R236\n// beside the Foyle.",
                    "Levi's waypoints by the OSRM router over OSM data): Sea Point, Cape Town: Beach Road south-west along\n// the promenade, up Cassel Road, back north-east on Regent Road and Main Road, down Three Anchor Bay Road.")
    js = js.replace('54.94 N, 7.445 W', '33.914 S, 18.390 E').replace('// River Foyle from its OSM riverbank polygons', '// the Atlantic: the OSM coastline smoothed, as the near bank of a very wide band')
    js = js.replace('const CARRIGANS_M', 'const SEAPOINT_M').replace('STJOHNSTON_M', 'THREEANCHOR_M')
if True:
    old = open(f).read() if os.path.exists(f) else ''
    tb = old[old.find('// ---- terrain heights'):] if '// ---- terrain heights' in old else ''
    head = "// Donegal (St Johnston - Coxtown - Carrigans): map data for Dezzie's Donegal Dash, loaded by index.html (the default map)\n" if MAPN == 'donegal' else \
        "// Mamore Gap, Inishowen (the experimental map): map data for Dezzie's Donegal Dash, loaded by index.html with ?map=mamore\n" if MAPN == 'mamore' else \
        "// Cape Town, 1975 (Sea Point): map data for Dezzie's Donegal Dash, loaded by index.html with ?map=capetown\n"
    out = head + js + tb
    out = '\n'.join('export ' + l if l.startswith('const ') else l for l in out.split('\n'))
    open(f, 'w').write(out)
