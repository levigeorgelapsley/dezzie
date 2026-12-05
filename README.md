# Dezzie's Donegal Dash

A single-file browser racer (three.js): Dezzie Rodgers, pensioner of Carrigans, races his orange 2018 Polo
down the R236 along the Foyle to St Johnston and back over the hills. Open `index.html` through any web server.

- `?touch=1` forces the touch controls, `?debug=1` exposes the game state as `window.DZ` (used by `tools/bot.js`,
  a headless lap test), `?q=low|high` forces a graphics tier.
- The road, the River Foyle and the village layout come from OpenStreetMap, baked once with `tools/bake_osm.py`.

Map data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), available under the Open Database Licence (ODbL).
