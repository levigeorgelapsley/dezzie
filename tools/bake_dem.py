#!/usr/bin/env python3
"""Bake real terrain heights into Dezzie's Donegal Dash (run once, offline; the game never fetches elevation data).

Source: Copernicus GLO-30 DEM (30 m), free and open, one 1x1 degree tile from the public AWS bucket:
    curl -o DIR/N54W008.tif https://copernicus-dem-30m.s3.amazonaws.com/Copernicus_DSM_COG_10_N54_00_W008_00_DEM/Copernicus_DSM_COG_10_N54_00_W008_00_DEM.tif
Produced using Copernicus WorldDEM-30 (c) DLR e.V. 2010-2014 and (c) Airbus Defence and Space GmbH 2014-2018,
provided under COPERNICUS by the European Union and ESA; all rights reserved.

    python3 tools/bake_dem.py DIR/N54W008.tif maps/donegal.js [PLOTDIR]     (needs numpy and Pillow; matplotlib for the plots)
    (Cape Town: tile S34E018, python3 tools/bake_dem.py DIR/S34E018.tif maps/capetown.js PLOTDIR capetown)
    (Mamore Gap: tile N55W008, python3 tools/bake_dem.py DIR/N55W008.tif maps/mamore.js PLOTDIR mamore)

Run it after tools/bake_osm.py (it reads the loop and the river from the map's module). It
1. crops the tile round the loop (track bounds + MARGIN) and takes the buildings and trees out of the surface model
   (GLO-30 is a DSM: a 3x3 grey-scale opening, then a light blur), then resamples it to a STEP metre grid;
2. sinks the River Foyle to one flat water level (the median of the DEM over the river) and keeps the land beside it
   just above that level;
3. builds the road's own height profile: the terrain sampled every 5 m along the loop and smoothed (roads aren't jagged),
   plus any SCULPT bumps, and stores it at each RAW_M control point;
4. rewrites the terrain block in the map's module (between '// ---- terrain heights' and '// ---- end of terrain heights'):
   the grid as base64 little-endian Int16 decimetres, row by row (y south), and the road profile in decimetres.
"""
import sys, re, json, math, base64, os
import numpy as np
from PIL import Image
try:
    import matplotlib; matplotlib.use('Agg'); import matplotlib.pyplot as plt
except ImportError:
    plt = None

STEP, MARGIN = 25.0, 700.0          # grid spacing and margin round the loop, metres
SMOOTH = 22.0                       # road profile smoothing (Gaussian sigma), metres
# hand-sculpted changes to the road profile: (metres along the lap from the start line, height change m, half width m).
# Empty: the 30 m DEM already shows the dip past Fleming's Steel (see the report printed below).
SCULPT = []
MAPN = sys.argv[4] if len(sys.argv) > 4 else 'donegal'    # capetown: python3 tools/bake_dem.py DIR/S34E018.tif maps/capetown.js PLOTDIR capetown
LAT0, LON0 = {'donegal': (54.94, -7.445), 'capetown': (-33.914, 18.390), 'mamore': (55.242, -7.508)}[MAPN]
KX = 111320 * math.cos(math.radians(LAT0)); KY = 110574
if MAPN == 'mamore': SMOOTH = 40.0    # (a mountain road made of 30 m squares: smoother, or it climbs in steps)

tif, html = sys.argv[1], sys.argv[2]
plotdir = sys.argv[3] if len(sys.argv) > 3 else None
s = open(html).read()
def arr(name): return json.loads(re.search(r'const ' + name + r' = (\[.*?\]);', s).group(1))
RAW = np.array(arr('RAW_M'), float).reshape(-1, 2)
RIV = np.array(arr('RIVER_M'), float).reshape(-1, 3)
MARKS = json.loads(re.search(r'const MARKS = (\{.*?\});', s).group(1))

# ---------- the tile (pixel-is-point: pixel (r, c) is at lat 55 - r/3600, lon -8 + c/2400 for N54W008)
im = Image.open(tif)
tp = im.tag_v2[33922]; sc = im.tag_v2[33550]
lon_0, lat_0, dlon, dlat = tp[3], tp[4], sc[0], sc[1]
dem = np.array(im, dtype=np.float64)
x0 = math.floor((RAW[:, 0].min() - MARGIN) / STEP) * STEP; x1 = math.ceil((RAW[:, 0].max() + MARGIN) / STEP) * STEP
y0 = math.floor((RAW[:, 1].min() - MARGIN) / STEP) * STEP; y1 = math.ceil((RAW[:, 1].max() + MARGIN) / STEP) * STEP
def rc(x, y): return (lat_0 - (LAT0 - y / KY)) / dlat, ((LON0 + x / KX) - lon_0) / dlon
ra, ca = rc(x0, y1); rb, cb = rc(x1, y0)                 # (y is south, so y1 is the lowest latitude)
r0, r1 = int(min(ra, rb)) - 6, int(max(ra, rb)) + 7; c0, c1 = int(min(ca, cb)) - 6, int(max(ca, cb)) + 7
crop = dem[r0:r1, c0:c1]
def filt(a, f):   # 3x3 neighbourhood filter (edge-padded)
    p = np.pad(a, 1, mode='edge'); return f(np.stack([p[i:i + a.shape[0], j:j + a.shape[1]] for i in range(3) for j in range(3)]), axis=0)
opened = filt(filt(crop, np.min), np.max)                   # grey opening: drops houses, sheds and tree lines
k = np.array([1, 2, 1]) / 4.0
blur = opened.copy()
for ax in (0, 1):
    p = np.pad(blur, [(1, 1) if a == ax else (0, 0) for a in (0, 1)], mode='edge')
    blur = k[0] * np.take(p, range(0, blur.shape[ax]), axis=ax) + k[1] * np.take(p, range(1, blur.shape[ax] + 1), axis=ax) + k[2] * np.take(p, range(2, blur.shape[ax] + 2), axis=ax)
def bil(a, r, c):
    r = np.clip(r, 0, a.shape[0] - 1.001); c = np.clip(c, 0, a.shape[1] - 1.001)
    ri, ci = np.floor(r).astype(int), np.floor(c).astype(int); fr, fc = r - ri, c - ci
    return a[ri, ci] * (1 - fr) * (1 - fc) + a[ri, ci + 1] * (1 - fr) * fc + a[ri + 1, ci] * fr * (1 - fc) + a[ri + 1, ci + 1] * fr * fc
def terrain(x, y, a=blur):
    r, c = rc(np.asarray(x), np.asarray(y)); return bil(a, r - r0, c - c0)
gx = np.arange(x0, x1 + STEP / 2, STEP); gy = np.arange(y0, y1 + STEP / 2, STEP)
GX, GY = np.meshgrid(gx, gy)
Z = terrain(GX, GY)
Zraw = terrain(GX, GY, crop)
print('grid', len(gx), 'x', len(gy), 'nodes at', STEP, 'm, x', x0, '..', x1, 'y', y0, '..', y1)
print('surface model minus the opened terrain (m): mean %.2f, 99th percentile %.2f' % ((Zraw - Z).mean(), np.percentile(Zraw - Z, 99)))

# ---------- the Foyle: one flat water level; the bed below it, the land beside it above it
def river_d(X, Y):   # distance to the centreline and the half width there
    best = np.full(X.shape, 1e9); hw = np.zeros(X.shape)
    for (ax_, ay_, ah), (bx_, by_, bh) in zip(RIV[:-1], RIV[1:]):
        dx, dy = bx_ - ax_, by_ - ay_; t = np.clip(((X - ax_) * dx + (Y - ay_) * dy) / (dx * dx + dy * dy), 0, 1)
        d = np.hypot(ax_ + dx * t - X, ay_ + dy * t - Y); m = d < best
        best[m] = d[m]; hw[m] = (ah + (bh - ah) * t)[m]
    return best, hw
RD, RH = river_d(GX, GY)
inside = RD < RH - 30
WL = float(np.median(Z[inside])) if inside.any() else float(Z.min())
edge = RD - RH                                      # < 0 in the water
bed = WL - 2.5
Z = np.where(edge < -15, bed, np.where(edge < 0, bed + (WL + 0.4 - bed) * (edge + 15) / 15, np.maximum(Z, WL + 0.4 * (edge < 60))))
print('water level (m)', round(WL, 2), 'river nodes', int((edge < 0).sum()))

# ---------- the road profile, every 5 m round the loop
Q = np.vstack([RAW, RAW[:1]]); seg = np.linalg.norm(np.diff(Q, axis=0), axis=1); cum = np.concatenate([[0], np.cumsum(seg)]); L = cum[-1]
sd = np.arange(0, L, 5.0)
PX, PY = np.interp(sd, cum, Q[:, 0]), np.interp(sd, cum, Q[:, 1])
def gridh(x, y):
    c = (np.asarray(x) - x0) / STEP; r = (np.asarray(y) - y0) / STEP; return bil(Z, r, c)
h0 = gridh(PX, PY)
n = len(sd); w = int(SMOOTH / 5 * 3); kern = np.exp(-0.5 * (np.arange(-w, w + 1) * 5 / SMOOTH) ** 2); kern /= kern.sum()
hs = np.convolve(np.concatenate([h0[-w:], h0, h0[:w]]), kern, 'same')[w:-w]
for at, dh, hw_ in SCULPT:
    dd = np.abs((sd - at + L / 2) % L - L / 2); hs += dh * np.where(dd < hw_, 0.5 + 0.5 * np.cos(np.pi * dd / hw_), 0)
hs = np.maximum(hs, WL + 1.5)
road = np.interp(cum[:-1], sd, hs)
print('road profile (m): min %.1f max %.1f; max smoothing change %.1f m' % (hs.min(), hs.max(), np.abs(hs - h0).max()))
grade = np.gradient(hs, 5.0) * 100
print('steepest grade along the lap: %.1f%% up, %.1f%% down (real heights)' % (grade.max(), -grade.min()))

if MAPN == 'donegal':
    # features Levi knows: the St Johnston main street climb, the dip past Fleming's Steel, the R265 to Coxtown
    def at(m): return float(np.interp(m % L, sd, hs))
    def lo_hi(a, b):
        m = (sd >= a) & (sd <= b); i, j = np.argmin(hs[m]), np.argmax(hs[m]); return (sd[m][i], hs[m][i]), (sd[m][j], hs[m][j])
    (ml, mh_) = lo_hi(0, 300)
    print('main street: %.1f m at %d m -> %.1f m at %d m (%.1f m climb)' % (ml[1], ml[0], mh_[1], mh_[0], mh_[1] - ml[1]))
    (fl, _), (_, fh) = lo_hi(300, 470), lo_hi(470, 900)
    pre = lo_hi(200, 400)[1]
    print("Fleming's dip: %.1f m at %d m, down to %.1f m at %d m, up to %.1f m at %d m" % (pre[1], pre[0], fl[1], fl[0], fh[1], fh[0]))
    r265, cox = MARKS['r265'] * L, MARKS['coxtown'] * L
    print('R265: %.1f m at the junction (%d m), %.1f m at Coxtown (%d m), highest %.1f m' % (at(r265), r265, at(cox), cox, lo_hi(r265, cox)[1][1]))
    print('R236 by the Foyle (Carrigans to St Johnston): %.1f .. %.1f m' % (hs[sd > MARKS['carrigans'] * L].min(), hs[sd > MARKS['carrigans'] * L].max()))


if plt and plotdir:
    os.makedirs(plotdir, exist_ok=True)
    fig, ax = plt.subplots(2, 1, figsize=(16, 9), gridspec_kw={'height_ratios': [1, 1.5]})
    ax[0].plot(sd, h0, color='#bbb', lw=1, label='terrain under the road (opened DSM)')
    ax[0].plot(sd, gridh(PX, PY) * 0 + terrain(PX, PY, crop), color='#e9c', lw=0.6, label='raw surface model')
    ax[0].plot(sd, hs, 'k', lw=2, label='road profile (smoothed)')
    for name, f in [('start', 0)] + [(k, v) for k, v in MARKS.items()]:
        ax[0].axvline(f * L, color='#888', ls=':'); ax[0].text(f * L + 15, hs.max() + 1, name)
    if MAPN == 'donegal':
        ax[0].annotate('main street', (mh_[0], mh_[1]), (mh_[0] + 60, mh_[1] + 4), arrowprops=dict(arrowstyle='->'))
        ax[0].annotate("Fleming's dip", (fl[0], fl[1]), (fl[0] + 80, fl[1] - 3), arrowprops=dict(arrowstyle='->'))
    ax[0].set_xlim(0, L); ax[0].set_ylabel('m above sea level'); ax[0].set_xlabel('metres along the lap'); ax[0].legend(loc='upper right'); ax[0].grid(alpha=.3)
    im2 = ax[1].imshow(Z, extent=[x0, x1, y1, y0], cmap='terrain', vmin=WL - 3, vmax=max(60, Z.max() * 0.8))
    ax[1].plot(RAW[:, 0], RAW[:, 1], 'k-', lw=1)
    for d_ in range(0, int(L), 500):
        ax[1].text(np.interp(d_, sd, PX), np.interp(d_, sd, PY), str(d_), fontsize=7)
    ax[1].set_aspect('equal'); plt.colorbar(im2, ax=ax[1], label='m')
    plt.tight_layout(); plt.savefig(os.path.join(plotdir, 'profile.png'), dpi=70)

# ---------- write the block
q = np.round(Z * 10).astype('<i2')
b64 = base64.b64encode(q.tobytes()).decode()
js = f"""// ---- terrain heights (baked by tools/bake_dem.py from the Copernicus GLO-30 DEM; not hand-made)
// Produced using Copernicus WorldDEM-30 © DLR e.V. 2010-2014 and © Airbus Defence and Space GmbH 2014-2018 provided under
// COPERNICUS by the European Union and ESA. Buildings and trees taken out of the surface model; the Foyle flat at its level.
// DEM_GRID: {len(gx)} x {len(gy)} heights every {STEP:.0f} m from x {x0:.0f}, y {y0:.0f} (metres, as above), Int16 decimetres, rows going south.
const DEM_GRID = {{ x0: {x0:.0f}, y0: {y0:.0f}, step: {STEP:.0f}, nx: {len(gx)}, ny: {len(gy)}, wl: {WL:.2f}, b64: '{b64}' }};
// the road's own profile at each RAW_M control point (decimetres; the terrain along the loop smoothed over ~{SMOOTH * 2:.0f} m)
const ROAD_HDM = [{','.join(str(int(round(v * 10))) for v in road)}];
// ---- end of terrain heights
"""
a = s.find('// ---- terrain heights'); b = s.find('// ---- end of terrain heights')
if a >= 0 and b >= 0:
    b = s.index('\n', b) + 1; s = s[:a] + js + s[b:]
else:
    s = s.rstrip('\n') + '\n' + js
s = s.replace('\nconst DEM_GRID', '\nexport const DEM_GRID').replace('\nconst ROAD_HDM', '\nexport const ROAD_HDM')
if MAPN != 'donegal': s = s.replace('the Foyle flat at its level', 'the sea flat at its level')
open(html, 'w').write(s)
print('wrote', len(b64) // 1024, 'KB of heights and', len(road), 'road heights into', html)
