#!/usr/bin/env python3
"""Give the Donegal map its real roads: the true line of the loop with its sharp corners, how wide each road is, which road
has priority at each junction, and the side roads. Rewrites only the road parts of maps/donegal.js (RAW_M, ROAD_HW, MARKS,
ROAD_JUNC, OSM_SIDE, OSM_STOPS, ROAD_HDM); the river, buildings, land use, walls and terrain grid stay as they were baked.

    python3 tools/real_roads.py ROADS.json [maps/donegal.js]

Run it after bake_osm.py and bake_dem.py if those are ever run again (they ease the corners to 28 m and know no widths).
Donegal only: Cape Town has none of this and keeps its one road width.

ROADS.json is every road round the loop, from Overpass:
    [out:json][timeout:90];(way["highway"](54.918,-7.480,54.965,-7.405);node["highway"](54.918,-7.480,54.965,-7.405););out body geom;
Map data (c) OpenStreetMap contributors, available under the Open Database Licence (ODbL).
"""
import json, sys, math, re, base64, collections, heapq, os
import numpy as np

S = 7.5
KX = 111320 * math.cos(math.radians(54.94)); KY = 110574
def xy(lat, lon): return ((lon + 7.445) * KX, -(lat - 54.94) * KY)
SRC = sys.argv[2] if len(sys.argv) > 2 else os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'maps', 'donegal.js')
els = json.load(open(sys.argv[1], encoding='utf8'))['elements']
js = open(SRC, encoding='utf8', newline='').read()

# road classes: 0 secondary (R roads), 1 tertiary, 2 unclassified, 3 residential, 4 service, 5 track. Half widths in game
# units; OSM has no widths here, so these are a style choice: right relative to each other, all wide enough to race on.
CLASS = {'primary': 0, 'secondary': 0, 'tertiary': 1, 'unclassified': 2, 'residential': 3, 'living_street': 3, 'service': 4, 'track': 5}
HALF = [85, 72, 60, 46, 32, 26]
R_CORNER = 12.0     # metres: the five real corners, as tight as the cars can still drive
R_BEND = 60.0       # every other kink in the line gets the biggest curve that fits, up to this

ways = {e['id']: e for e in els if e['type'] == 'way' and e['tags'].get('highway') in CLASS}
pos = {}; adj = collections.defaultdict(list)
for w in ways.values():
    for n, g in zip(w['nodes'], w['geometry']): pos[n] = np.array(xy(g['lat'], g['lon']))
    for a, b in zip(w['nodes'], w['nodes'][1:]):
        adj[a].append((b, w['id'])); adj[b].append((a, w['id']))

# ---------- the loop, node by node: the shortest way round through these junctions
VIA = [1932681164, 821215684, 568597054, 568597052, 821234915, 821236684, 529604605, 529615224]
def path(a, b):
    D = {a: 0.0}; prev = {}; q = [(0.0, a)]
    while q:
        d, u = heapq.heappop(q)
        if u == b: break
        if d > D[u]: continue
        for v, wid in adj[u]:
            nd = d + float(np.linalg.norm(pos[v] - pos[u]))
            if nd < D.get(v, 1e18): D[v] = nd; prev[v] = (u, wid); heapq.heappush(q, (nd, v))
    out = []; u = b
    while u != a: p, wid = prev[u]; out.append((p, wid)); u = p
    return out[::-1]
loop = []       # (node, the way that leaves it)
for a, b in zip(VIA, VIA[1:] + VIA[:1]): loop += path(a, b)
LN = [n for n, _ in loop]; LW = [w for _, w in loop]; nL = len(LN); at = {n: i for i, n in enumerate(LN)}
assert len(at) == nL, 'the loop visits a node twice'
XY = np.array([pos[n] for n in LN])
lcls = [CLASS[ways[w]['tags']['highway']] for w in LW]
print('loop: %d nodes, %.0f m' % (nL, np.linalg.norm(np.roll(XY, -1, 0) - XY, axis=1).sum()))

# ---------- the junctions where the loop turns off one road onto another, or a main road leaves it.
# node: (does the loop leave (+1) or join (-1) the through road here, the way the through road carries on along,
#        who waits: 'stop' where OSM has a stop sign on the minor road, else 'yield' (inferred: nothing is mapped))
# Priority is by which road runs straight through, not by class: in St Johnston the street has it over the tertiary road.
JUNC = {821215684: (1, 182911276, 'yield'),    # main street: right off the R236 onto the side street
        568597054: (1, 68144206, 'stop'),      # end of that street: right, up the tertiary road
        568597052: (1, 1193758791, 'yield'),   # nearly straight on, onto the back road; the tertiary bends off left
        821234915: (-1, 130267685, 'yield'),   # left onto the R265
        821236684: (1, 130267685, 'stop'),     # Coxtown crossroads: right off the R265 onto the L2141
        529604605: (-1, 287057946, 'yield')}   # Carrigans: right onto the R236
def head(a, b): return math.atan2(b[1] - a[1], b[0] - a[0])
def wrap(a): return (a + math.pi) % (2 * math.pi) - math.pi
corner = {}
for i, n in enumerate(LN):
    t = wrap(head(XY[i], XY[(i + 1) % nL]) - head(XY[i - 1], XY[i]))
    if abs(t) > math.radians(40): corner[i] = t
print('corners:', [(LN[i], round(math.degrees(t))) for i, t in corner.items()])
assert set(LN[i] for i in corner) <= set(JUNC)

# ---------- round every node off with a circular arc
keep = [i for i in range(nL) if i in corner or min(np.linalg.norm(XY[i] - XY[c]) for c in corner) > R_CORNER + 1]
# (class of the road between one kept node and the next: that of the stretch leaving the corner, or the longest of them)
V = [XY[i] for i in keep]; m = len(V)
seg = [float(np.linalg.norm(V[(k + 1) % m] - V[k])) for k in range(m)]
turn = [wrap(head(V[k], V[(k + 1) % m]) - head(V[k - 1], V[k])) for k in range(m)]
tl = []
for k in range(m):
    h = math.tan(abs(turn[k]) / 2)
    if keep[k] in corner: tl.append(R_CORNER * h); continue
    tl.append(min(R_BEND * h, 0.48 * seg[k - 1], 0.48 * seg[k]))
for k in range(m):      # a corner takes what it needs; its neighbours make do with the rest
    for a, b in ((k, (k + 1) % m), ((k + 1) % m, k)):
        L = seg[k] - 0.5
        if keep[a] in corner and keep[b] not in corner: tl[b] = min(tl[b], max(0.0, L - tl[a]))
    assert tl[k] + tl[(k + 1) % m] <= seg[k] + 1e-6, (k, tl[k], tl[(k + 1) % m], seg[k])
line = []; hwp = []      # dense points of the eased line, and the half width at each
def cls_after(k):        # class of the road from kept node k on
    i = keep[k]; return lcls[i]
def cls_before(k): return lcls[keep[k] - 1]
W = HALF
for k in range(m):
    t = turn[k]; h0 = head(V[k - 1], V[k]); w0, w1 = W[cls_before(k)], W[cls_after(k)]
    A = V[k] - tl[k] * np.array([math.cos(h0), math.sin(h0)])
    if tl[k] < 0.05 or abs(t) < 1e-4: line.append(V[k]); hwp.append(w1); continue
    R = tl[k] / math.tan(abs(t) / 2); s = 1 if t > 0 else -1
    C = A + R * s * np.array([-math.sin(h0), math.cos(h0)]); na = max(2, int(abs(t) * R / 0.5))
    for q in range(na + 1):
        h = h0 + t * q / na; line.append(C + R * s * np.array([math.sin(h), -math.cos(h)])); hwp.append(w0 + (w1 - w0) * q / na)
line = np.array(line); hwp = np.array(hwp, float)
def resample(P, W, step):
    Q = np.vstack([P, P[:1]]); w = np.append(W, W[0]); s = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(Q, axis=0), axis=1))])
    n = int(round(s[-1] / step)); t = np.arange(n) * s[-1] / n
    return np.column_stack([np.interp(t, s, Q[:, 0]), np.interp(t, s, Q[:, 1])]), np.interp(t, s, w), s[-1]
def cls_line(p):         # half width of the real road nearest p (for the straights between arcs)
    a = XY; b = np.roll(XY, -1, 0); ab = b - a; t = np.clip(((p - a) * ab).sum(1) / (ab * ab).sum(1), 0, 1)
    return int(np.argmin(np.linalg.norm(a + ab * t[:, None] - p, axis=1)))
RAW, HWR, LEN = resample(line, hwp, 4.0)
# widths: by the real road underneath, then eased: over the arc at a corner, over 20 m where the road just changes class
base = np.array([W[lcls[cls_line(p)]] for p in RAW], float)
step = LEN / len(RAW); HWR = base.copy()
for i in np.nonzero(base != np.roll(base, 1))[0]:
    d = min(range(len(XY)), key=lambda j: np.linalg.norm(XY[j] - RAW[i])); half = 10.0
    for c, t in corner.items():
        if np.linalg.norm(XY[c] - RAW[i]) < 8: half = R_CORNER * abs(t) / 2
    k = max(1, int(round(half / step))); w0, w1 = base[i - 1], base[i]
    for q in range(-k, k + 1): HWR[(i + q) % len(RAW)] = w0 + (w1 - w0) * (q + k) / (2 * k)
start = np.array(xy(54.935614, -7.457354)); r = int(np.argmin(np.linalg.norm(RAW - start, axis=1)))
RAW = np.roll(RAW, -r, 0); HWR = np.roll(HWR, -r)
dev = max(float(np.min(np.linalg.norm(line - p, axis=1))) for p in XY)
print('centreline: %d points, %.0f m, furthest from a real node %.1f m' % (len(RAW), LEN, dev))
def frac(p): return round(int(np.argmin(np.linalg.norm(RAW - np.array(p), axis=1))) / len(RAW), 4)
MARKS = {k: frac(xy(*v)) for k, v in {'r265': (54.94, -7.4545), 'coxtown': (54.952, -7.4485), 'carrigans': (54.9508, -7.4306)}.items()}
print('marks', MARKS)

# ---------- side roads (as bake_osm.py, with its faults put right): each ends at its real junction node, says at which ends it
# joins the loop and at which it is the through road there, stops at its length limit, and private drives are left out
VR = [(np.array(xy(54.9509259, -7.4294746)), 520.0), (np.array(xy(54.9345187, -7.4582401)), 620.0)]
def in_village(p): return any(np.linalg.norm(p - c) < r_ for c, r_ in VR)
LMAX = {0: 450, 1: 420, 2: 380, 3: 260, 4: 70, 5: 110}
loopE = set(frozenset((LN[i], LN[(i + 1) % nL])) for i in range(nL))
def usable(wid): t = ways[wid]['tags']; return not (CLASS[t['highway']] >= 4 and t.get('access') in ('private', 'no'))
SADJ = {k: [(v, w) for v, w in vs if usable(w)] for k, vs in adj.items()}
code_of = lambda wid: CLASS[ways[wid]['tags']['highway']]
seen, SIDE = set(loopE), []
def walk(a, nxt, wid, budget):
    pts, cur, prev, used, code, w0, w1 = [a], nxt, a, 0.0, code_of(wid), wid, wid; end = None; cut = None
    while True:
        e = frozenset((prev, cur))
        if e in seen: break
        L = float(np.linalg.norm(pos[cur] - pos[prev]))
        if used + L > budget and not in_village(pos[cur]) and cur not in at:
            if budget - used > 1: cut = pos[prev] + (pos[cur] - pos[prev]) * (budget - used) / L; seen.add(e)
            break
        seen.add(e); used += L; pts.append(cur); w1 = wid
        if cur in at: end = cur; break
        if used > 700: break
        outs = [(v, w) for v, w in SADJ[cur] if v != prev and frozenset((cur, v)) not in seen]
        if len(outs) == 1 and code_of(outs[0][1]) == code: prev, cur, wid = cur, outs[0][0], outs[0][1]; continue
        for v, w in outs:
            c = code_of(w); walk(cur, v, w, budget - used if c >= code else LMAX[c])
        break
    P = [pos[n] for n in pts] + ([cut] if cut is not None else [])
    if len(P) < 2: return
    f = 0
    if a in at: f |= 1 | (4 if a in JUNC and JUNC[a][1] == w0 else 0)
    if end is not None: f |= 2 | (8 if end in JUNC and JUNC[end][1] == w1 else 0)
    if ways[w0]['tags'].get('service') == 'driveway': f |= 16      # somebody's gateway: no roadworks, no line across it
    SIDE.append((code, f, P, a, end))
# (roads with priority first, so they are one unbroken line away from the junction)
for n, (d, wid, k) in JUNC.items():
    for v, w in SADJ[n]:
        if w == wid and frozenset((n, v)) not in seen: walk(n, v, w, LMAX[code_of(w)])
for k in sorted(at, key=at.get):
    for v, w in SADJ[k]:
        if frozenset((k, v)) not in seen: walk(k, v, w, LMAX[code_of(w)])
for k in list(SADJ):
    if k in at or not in_village(pos[k]): continue
    for v, w in SADJ[k]:
        if code_of(w) != 5 and frozenset((k, v)) not in seen: walk(k, v, w, 600)
def rdp(p, eps):
    if len(p) < 3: return p
    a, b = p[0], p[-1]; ab = b - a; L = float(np.linalg.norm(ab))
    d = [abs(ab[0] * (q - a)[1] - ab[1] * (q - a)[0]) / L if L > 1e-6 else float(np.linalg.norm(q - a)) for q in p[1:-1]]
    i = int(np.argmax(d)) + 1
    return [a, b] if d[i - 1] <= eps else rdp(p[:i + 1], eps)[:-1] + rdp(p[i:], eps)
def plen(p): return sum(float(np.linalg.norm(b - a)) for a, b in zip(p, p[1:]))
SIDE = [(c, f, rdp(p, 1.0), a, e) for c, f, p, a, e in SIDE if plen(p) >= 12]
print('side roads', len(SIDE), 'ends on the loop', sum((f & 1) + (f >> 1 & 1) for _, f, *_ in SIDE))

# ---------- the through road at each of those junctions: 35 m of it along the loop, the node, and away down the other arm
J = []
for n, (d, wid, kind) in JUNC.items():
    i = at[n]; back = [XY[i]]; left = 35.0; k = i
    while left > 0:
        k2 = (k - d) % nL; L = float(np.linalg.norm(XY[k2] - XY[k])); t = min(1.0, left / L)
        back.append(XY[k] + (XY[k2] - XY[k]) * t); left -= L; k = k2
    arm = [(c, p if a == n else p[::-1]) for c, f, p, a, e in SIDE if (a == n and f & 4) or (e == n and f & 8)]
    assert len(arm) == 1, (n, len(arm))
    J.append((XY[i], d, kind, arm[0][0], rdp(back[::-1] + list(arm[0][1][1:]), 0.3)))

# ---------- stop signs on roads that meet the loop: where, and which way the driver who must stop is going
STOPS = []
for e in els:
    if e['type'] != 'node' or e['tags'].get('highway') != 'stop' or e['id'] not in adj: continue
    q = pos[e['id']]; j = min(JUNC, key=lambda n: np.linalg.norm(pos[n] - q))   # (a sign can itself be a node of the loop)
    if np.linalg.norm(pos[j] - q) > 25: continue
    STOPS += [q[0], q[1], head(q, pos[j])]
print('stop signs', len(STOPS) // 3)

# ---------- the road's heights: bake_dem.py's profile, over the terrain grid already in the map
g = re.search(r"DEM_GRID = \{ x0: (\S+), y0: (\S+), step: (\S+), nx: (\d+), ny: (\d+), wl: (\S+), b64: '([^']+)'", js)
gx, gy, gs = map(float, g.groups()[:3]); nx, ny = int(g[4]), int(g[5]); wl = float(g[6])
Z = np.frombuffer(base64.b64decode(g[7]), '<i2').reshape(ny, nx) / 10.0
def height(x, y):
    c = np.clip((x - gx) / gs, 0, nx - 1.001); r_ = np.clip((y - gy) / gs, 0, ny - 1.001); ci, ri = c.astype(int), r_.astype(int); fc, fr = c - ci, r_ - ri
    return Z[ri, ci] * (1 - fr) * (1 - fc) + Z[ri, ci + 1] * (1 - fr) * fc + Z[ri + 1, ci] * fr * (1 - fc) + Z[ri + 1, ci + 1] * fr * fc
SMOOTH = 22.0; SCULPT = __import__('ast').literal_eval(re.search(r"SCULPT = (\[.*?\])\s*(?:if|#|\n)", open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'bake_dem.py'), encoding='utf8').read(), re.S)[1])
h0 = height(RAW[:, 0], RAW[:, 1]); w = int(SMOOTH / step * 3); kern = np.exp(-0.5 * (np.arange(-w, w + 1) * step / SMOOTH) ** 2); kern /= kern.sum()
hs = np.convolve(np.concatenate([h0[-w:], h0, h0[:w]]), kern, 'same')[w:-w]; sd = np.arange(len(RAW)) * step
for a_, dh, hw_ in SCULPT:
    dd = np.abs((sd - a_ + LEN / 2) % LEN - LEN / 2); hs += dh * np.where(dd < hw_, 0.5 + 0.5 * np.cos(np.pi * dd / hw_), 0)
hs = np.maximum(hs, wl + 1.5)
gr = np.gradient(hs, step) * 100; print('heights %.1f..%.1f m, steepest %.1f%% up %.1f%% down' % (hs.min(), hs.max(), gr.max(), -gr.min()))

# ---------- the start/finish line: Carrigans main street, by the pub, just past the turn (the first point of the loop is the line;
# done last, because SCULPT above counts its metres from bake_osm.py's start in St Johnston)
r = int(np.argmin(np.linalg.norm(RAW - np.array(xy(54.950076, -7.431015)), axis=1)))
RAW = np.roll(RAW, -r, 0); HWR = np.roll(HWR, -r); hs = np.roll(hs, -r)
MARKS = {k: round((v - r / len(RAW)) % 1, 4) for k, v in MARKS.items()}; print('start: point', r, 'marks', MARKS)

# ---------- write them
n1 = lambda v: ('%.1f' % v).replace('-0.0', '0.0') if abs(v) < 0.05 else ('%.1f' % v).rstrip('0').rstrip('.')
flat = lambda P: '[' + ','.join(n1(v) for p in P for v in p) + ']'
def put(name, val):
    global js
    pat = re.compile(r'(\b%s = )(\[.*?\]|\{[^}]*\})(?=;|, OSM_POLES)' % name, re.S)
    assert len(pat.findall(js)) == 1, name; js = pat.sub(lambda q: q[1] + val, js)
def after(name, text):      # a new export goes on the line after an existing one (replacing its earlier self)
    global js
    new = text.split(' = ')[0].split()[-1]; js = re.sub(r'//[^\n]*\nexport const %s = [^\n]*\n' % new, '', js)
    i = js.index('\n', js.index('export const %s' % name)) + 1; js = js[:i] + text + js[i:]
js = js.replace('\r\n', '\n')
put('RAW_M', flat(RAW)); put('MARKS', json.dumps(MARKS))
put('OSM_SIDE', '[' + ','.join('[%d,%d,%s]' % (c, f, flat(p)) for c, f, p, *_ in SIDE) + ']')
put('OSM_STOPS', '[' + ','.join('%.1f' % v if i % 3 < 2 else '%.2f' % v for i, v in enumerate(STOPS)) + ']')
put('ROAD_HDM', '[' + ','.join('%.1f' % (v * 10) for v in hs) + ']')
after('MARKS', "// junctions where the loop turns off (1) or onto (-1) a road that has priority: [x, y, 1 or -1, who waits: 'stop' (a mapped sign) or 'yield' (inferred), type of the through road, its line through the junction]\n"
      'export const ROAD_JUNC = [' + ','.join("[%.1f,%.1f,%d,'%s',%d,%s]" % (p[0], p[1], d, k, c, flat(l)) for p, d, k, c, l in J) + '];\n')
after('RAW_M', '// half width of the road at each RAW_M point (game units), by its OSM class: R roads 85, tertiary 72, local roads 60 (tools/real_roads.py)\n'
      'export const ROAD_HW = [' + ','.join(str(int(round(v))) for v in HWR) + '];\n')
js = re.sub(r'beside the Foyle\. [\d.]+ km\.(.*?); bends eased to a 28 m radius\.', lambda q: 'beside the Foyle. %.2f km.%s; the five sharp corners\n// are drawn at a %d m radius and the line is within %.0f m of the real one (tools/real_roads.py).' % (LEN / 1000, q[1], R_CORNER, math.ceil(dev)), js)
js = re.sub(r'\[type 0 secondary \.\. 5 track, starts at the loop\?, \[x, y, \.\.\.\]\]', '[type 0 secondary .. 5 track, flags, [x, y, ...]]; flags: 1 / 2 its start / end is on the loop,\n// 4 / 8 it has priority there, 16 a private gateway', js)
js = js.replace('stop signs (highway=stop) and', 'stop signs (highway=stop: x, y, heading of the driver who stops) and')
open(SRC, 'w', encoding='utf8', newline='\n').write(js)
print('wrote', SRC, len(js) // 1024, 'KB')
