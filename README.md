# Dezzie's Donegal Dash

A single-file browser racer (three.js): Dezzie Rodgers, pensioner of Carrigans, races his orange 2018 Polo
round a real 6.4 km loop: from St Johnston up the R265 to Coxtown, east by Tonagh to Carrigans and back down the
R236 beside the Foyle. Open `index.html` through any web server.

- Two players (not on touch screens): press 2 on the title. Split screen, Dezzie on top against Nuala the Post in her
  green van. P1 drives with WASD (left Shift boost, Space drift, Q shout, E horn, R reset), P2 with the arrows (right
  Shift or / boost, . drift, , shout, M horn, L reset); N mutes. Controllers go to P1 and P2 in the order they connect;
  each one can be set up button by button (DirectInput D-pads that come through as a single "hat" axis are handled).
- `?touch=1` forces the touch controls, `?debug=1` exposes the game state as `window.DZ` (used by `tools/bot.js`,
  a headless lap test), `?q=low|high` forces a graphics tier.
- The road, the River Foyle and the village layout come from OpenStreetMap, baked once with `tools/bake_osm.py`
  (the loop itself is routed through Levi's waypoints by OSRM, over OSM data). Every other real road that meets the
  loop is drawn and closed off with roadworks a short way in; the villages' buildings, streets, POIs, land use and
  walls are all from OSM too. Anything OSM doesn't have (most shop names, street lights, bus stops) is left generic.

Map data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), available under the Open Database Licence (ODbL).

## Install on a phone / play offline

The site is an installable web app. On Android (Chrome) use the menu's **Install app** / **Add to Home screen**;
on iPhone (Safari) use **Share → Add to Home Screen**. `sw.js` keeps an offline copy of the game (three.js is
vendored in `vendor/three/`, no CDN) and refreshes it in the background whenever there's a connection, so the
launch after an update gets the new version. When adding files the game needs offline, add them to `CORE` in
`sw.js` (anything else same-origin is cached the first time it's fetched). Bump `CACHE` to force a clean copy.
The service worker is skipped on localhost unless the URL has `?sw=1`.
