#!/usr/bin/env python3
"""Mamore Gap's loop, for bake_osm.py: python3 tools/route_mamore.py DIR  (reads DIR/osm/roads.json, writes DIR/osm/route.json)

There is no real loop here, so this one is part real, part made up:
  real     the L1581 shore road north-east to its junction with the L1531, then the L1531 up towards the Gap of Mamore
  made up  LINK: a hairpin descent from the L1531 back down the hillside to the L1581
The output has the shape of an OSRM answer, which is what bake_osm.py reads. Road data (c) OpenStreetMap contributors, ODbL.
"""
import json, math, sys
LAT0, LON0 = 55.242, -7.508
KX = 111320 * math.cos(math.radians(LAT0)); KY = 110574
D = sys.argv[1].rstrip('/') + '/'
ways = {w['id']: [(p['lat'], p['lon']) for p in w['geometry']] for w in json.load(open(D + 'osm/roads.json'))['elements']}
xy = lambda p: ((p[1] - LON0) * KX, -(p[0] - LAT0) * KY)
ll = lambda x, y: (LAT0 - y / KY, LON0 + x / KX)
def upto(way, x, y):   # the way as far as its node nearest (x, y)
    k = min(range(len(way)), key=lambda i: math.dist(xy(way[i]), (x, y))); return way[:k + 1]
SHORE_W, SHORE_E, PASS = 30837131, 1381637655, 371532280
LEAVE, JOIN = (359, 358), (-368, 161)          # where the made-up road leaves the L1531 and meets the L1581 (metres)
LINK = [(345, 400), (300, 415), (240, 385), (150, 345), (30, 335), (-70, 350), (-125, 335), (-130, 285), (-80, 250), (10, 215),
        (85, 180), (120, 140), (95, 100), (40, 105), (-60, 150), (-170, 205), (-280, 250), (-370, 270), (-420, 250), (-415, 205)]
p = xy(ways[PASS][0]); pas = ways[PASS] if math.dist(p, (425, -509)) < 30 else ways[PASS][::-1]
shore_e = ways[SHORE_E][::-1]                                                      # now from the shore end to the junction
shore_w = min(ways[SHORE_W], ways[SHORE_W][::-1], key=lambda w: math.dist(xy(w[0]), xy(shore_e[0])))
loop = upto(shore_w, *JOIN)[::-1] + shore_e[1:] + upto(pas, *LEAVE)[1:] + [ll(*q) for q in LINK]
loop.append(loop[0])
L = sum(math.dist(xy(a), xy(b)) for a, b in zip(loop, loop[1:]))
json.dump({'routes': [{'distance': L, 'geometry': {'coordinates': [[lo, la] for la, lo in loop]}}]}, open(D + 'osm/route.json', 'w'))
print('loop', round(L), 'm, of which made up', round(sum(math.dist(a, b) for a, b in zip([LEAVE] + LINK, LINK + [JOIN]))), 'm')
