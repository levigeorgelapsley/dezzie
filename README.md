# Dezzie's Donegal Dash

A single-file browser racer (three.js): Dezzie Rodgers, pensioner of Carrigans, races his orange 2018 Polo
round a real 6.4 km loop: from St Johnston up the R265 to Coxtown, east by Tonagh to Carrigans and back down the
R236 beside the Foyle. Open `index.html` through any web server.

- `?touch=1` forces the touch controls, `?debug=1` exposes the game state as `window.DZ` (used by `tools/bot.js`,
  a headless lap test), `?q=low|high` forces a graphics tier.
- The road, the River Foyle and the village layout come from OpenStreetMap, baked once with `tools/bake_osm.py`
  (the loop itself is routed through Levi's waypoints by OSRM, over OSM data). Every other real road that meets the
  loop is drawn and closed off with roadworks a short way in; the villages' buildings, streets, POIs, land use and
  walls are all from OSM too. Anything OSM doesn't have (most shop names, street lights, bus stops) is left generic.

Map data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), available under the Open Database Licence (ODbL).
