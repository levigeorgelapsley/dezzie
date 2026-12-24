# Dezzie's Donegal Dash

A single-file browser racer (three.js): Dezzie Rodgers, pensioner of Carrigans, races his orange 2018 Polo
round a real 6.4 km loop: from Carrigans down the R236 beside the Foyle to St Johnston, up the R265 to Coxtown
and east by Tonagh back to Carrigans. Open `index.html` through any web server.

- Two players (not on touch screens): press 2 on the title. Split screen, Dezzie on top against Benedict in the
  green van. P1 drives with WASD (left Shift boost, Space drift, Q shout, E horn, R reset), P2 with the arrows (right
  Shift or / boost, . drift, , shout, M horn, L reset); N mutes. Controllers go to P1 and P2 in the order they connect
  and then stay with their player through reloads, rematches, sleeping and reconnecting (`seatPads` in `index.html`; kept in
  `dezzie.padOwners` by id and index) until they're swapped in the lobby: hold Y for a second, Tab, or SWAP CONTROLLERS. A new one
  takes the place of one that's asleep by pressing a button in the lobby. `tools/pads-owner-test.js` checks all that.
  Each one can be set up button by button (DirectInput D-pads that come through as a single "hat" axis are handled).
  Every menu works with only a controller: stick or D-pad moves, A picks, B goes back; `game/padkeys.js` is the keyboard on
  the screen for the race code and the garage's log-in. `tools/pad-test.js` goes round all of them with a pretend controller.
- Online (title: ONLINE, or O): one player hosts and drives Dezzie, the other joins with a four-letter code (or the
  host's `?join=CODE` link) and drives Benedict; works on phones too. Each browser drives its own car and sends it 30 times
  a second; the host also sends the AI cars and the clock (15 a second). Both build the race from the host's seed, and
  pedestrians, sheep and cows then run at each end on their own. If someone drops out, the computer drives their car home.
  Messages go through a tiny relay on the Pi (`relay/relay.py`, standard-library Python, no game logic) at
  `wss://levi.tail9b8b4d.ts.net/dezzie` (Tailscale Funnel path `/dezzie` → 127.0.0.1:8091). systemd socket activation
  starts it on the first connection and it exits after 10 idle minutes, so it uses nothing when nobody's playing; it also
  has a memory cap, rate limits, at most 30 rooms and only accepts this site's (and localhost's) pages.
  `relay/deploy.sh [pi address]` installs it. Testing: run the relay locally (`python3 relay/relay.py --port 8091`) and open
  `tools/online-test.html` (host and guest side by side), or add `?relay=ws://localhost:8091` to the game's address.
  Bump `NET_V` in `index.html` when the race setup or the messages change: the relay only pairs matching versions.
- Vehicles (title: PICK YER VEHICLE, or K; in the two-player lobby A/D and ←/→ swap each player's, or the button on their card, or
  the horn button on a controller): twenty of them on every map, kept per player in `dezzie.veh`. `game/vehicles.js` is the list, as
  plain data (speed, grip, weight, horn, sound, paint...), and fetches only the model files a pick needs: `real/cars.js`,
  `maps/capetown-cars.js`, `real/bikes.js`, `real/garage-cars.js` (if one won't load, it's a Polo's body on top). `game/pick.js` is the
  screen, drawn by the game's own renderer. Who's driving (`c.driver`, `c.who`) is separate from what they're driving (`c.type`, and
  `c.veh`, which only a picked one has). A map's usual car is stored as "the usual" and goes down exactly the old path, so its laps are
  the same to the last bit. Online everyone has the usual; a race with any other vehicle in it pays no quid.
- Motorbikes (`game/bike.js`; `leans: true` in the list): quick steering, light, narrow, poor on grass. A knock harder than `THROW` (or
  `THROW_CAR` against another car) throws the rider off for two seconds; sheep, people and potholes only set it weaving. The leaning,
  wheelies and tucking in are looks. The sidecar outfit and the quad don't lean and can't be fallen off. The jokes have a trick each:
  the ice cream van's chime brings the grown-ups running, the hearse's horn slows the others down, the tractor shoves everything and the wee
  fifty's boost never runs dry for long.
- `?touch=1` forces the touch controls, `?debug=1` exposes the game state as `window.DZ` (used by `tools/bot.js`,
  a headless lap test), `?q=low|med|high|ultra` forces a graphics tier.
- Graphics can be set by hand on the title and pause screens (V): auto, low, medium or high, remembered in `dezzie.gfx`. Low, medium
  and high are left alone at full resolution; only auto adapts as below.
- **Ways to play** (`game/`), all picked on the title screen (`game/menu.js`: arrow keys, controller, touch, or the key in brackets).
  With none of them on, a race is bit for bit what it was before they existed.
  - Weather (X, or `?cond=evening|rain|night|storm`, kept in `dezzie.cond`; the page reloads). `game/conditions.js` has the grip rules and
    the light settings, `game/weather.js` draws it. `WET` and `NIGHT` (0 to 1) at the top of `index.html` say how wet and how dark it is.
    Headlights, street lamps and tail lamps are not three.js lights: the nearest 16 are added to three's own shader chunks. Online races
    always run in the default weather, as wet roads have less grip.
  - Time trial (T): alone against the ghost of your best lap (`game/ghost.js`, kept per map and weather in `dezzie.ghost.*`, dropped if the
    lap's points or its format change). No garage upgrades, no quid. Medal times are in `MEDALS`; a map that isn't listed gets worked-out ones.
  - The Pension Cup (P): a race on every map in `MAP_IDS` (`game/cup.js`: weather by round, points, EASY/NORMAL/HARD), kept in `dezzie.cup`
    between page loads. Adding a map changes the rounds, so a cup that's under way is dropped.
  - Mayhem (Z, off to begin with, on any map; kept in `dezzie.mayhem`): traffic, near misses, slipstream and combos, for one player
    or split screen, no quid. Never in the cup, time trials or online. In the code `EXP` means "those rules are on"; `THEME.exp` is about
    the map only (Mamore Gap and Inishyock: a short lap with checkpoints, no online races, no quid).
  - `tools/modes-test.js` (paste after `tools/bot.js`) tests all this: `tryAll()`, `ttRun()`, `contactSheet()`, `badShaders()`, and `seedRun()`, which
    boils a seeded race down to a hash to compare with another version. Compare freshly loaded pages: sounds draw random numbers too.
- Ultra (`?q=ultra`, or by hand; never picked by auto, not on touch screens, and split screen gets high): `real/ultra.js`, with the picture passes
  in `real/ultra-post.js` and the grass in `real/ultra-grass.js`. Loaded only when asked for; if the graphics card can't do it the game goes
  back to high. Weather hooks: `ultra.set({ wet, night, gust })`, 0 to 1; `?wet=1` and `?night=1` try them out.
- Speed: when frames come slowly the 3D picture is drawn at fewer pixels and stretched (`autoRes` in `index.html`; the HUD
  stays sharp), and only then does the graphics tier drop. `?res=0.5` to `1` pins the resolution. `tools/bench.js` measures the
  real cost of a frame on any machine (how to run it is at the top of the file).
- Trees and hedges (`real/foliage.js`), cars (`real/cars.js`), walls, bales, potholes and lights (`real/props.js`) and people and animals (`people/`) are made in code, textures
  included: nothing was downloaded, so there is nothing to credit. `?people=0` and `?real=0` bring the old look back (testing).
- Extra cars for the garage (`real/garage-cars.js`: builder's van, boy racer's saloon, farm 4x4, ice cream van, hearse): only their curves, drawings and extras; `makeCars(H, ext)`
  in `real/cars.js` builds them, each on first use with a sheet of its own. Preview: `tools/vehicles-preview-cars.html` (options at the top of the file).
- Realistic look (Donegal and Mamore Gap): CC0 photo textures (`real/tex/`, sources in its README), new lighting and Donegal house types on the
  OSM footprints (`real/houses.js`), all round the loop. `?real=0` shows the old look.
- Cape Town has its own realistic look (`CAPE` in `index.html`, null with `?real=0`): the light, Atlantic, sea wall, promenade, Lion's Head and Table
  Mountain (`real/capetown-scenery.js`), Sea Point's flats, shops, Victorian semis and churches on the OSM footprints (`real/capetown-buildings.js`), palms
  and stone pines (`real/palms.js`, `real/foliage.js`), the 1975 cars (`real/capetown-cars.js`, built with the kit in `real/cars.js`), and the people, gulls and
  penguins (`people/capetown.js`). Looks only: the ground is reshaped for the picture (`SHORE`), but the driving still uses the old heights (`slopeH`).
  `tools/shots.js`, `view.js` and `lineup.js` draw contact sheets of places, buildings, people and cars with `?debug=1`.
- Evening light (Donegal): `EVE` in `index.html` holds the sun's direction, colours and haze; the fog glows towards the sun.
- Car and camera movement (both maps): body lean and dip and the wheel spin are in `sync3D`, the wider view with speed, the boost
  kick and the camera's bank in `updateCamera` (much gentler with the device's reduced-motion setting). Looks only: no effect on the race.
- Donegal's roads are drawn by what each one is in OSM: `tools/real_roads.py` puts back the real line with its sharp corners, a
  half width per point (`ROAD_HW`: R roads 85, tertiary 72, local 60), which road has priority at each junction (`ROAD_JUNC`) and
  the side roads. Run it last, after `bake_osm.py` and `bake_dem.py`, or the map loses all of that. OSM has no road widths or
  markings here: the widths are relative by class, the markings are what such roads usually have, and only STOP signs are mapped
  (yield lines are inferred). Cape Town has none of this and keeps its single width.
- The road, the River Foyle and the village layout come from OpenStreetMap, baked once with `tools/bake_osm.py`
  (the loop itself is routed through Levi's waypoints by OSRM, over OSM data). Every other real road that meets the
  loop is drawn and closed off with roadworks a short way in; the villages' buildings, streets, POIs, land use and
  walls are all from OSM too. Anything OSM doesn't have (most shop names, street lights, bus stops) is left generic.
- The hills are real too: heights from the Copernicus GLO-30 DEM (30 m), baked once with `tools/bake_dem.py` (run it after
  `bake_osm.py`; it reads the loop and the river from the map module). Buildings and trees are taken out of the surface model,
  the Foyle is flat at its level and the road gets its own smoothed profile. Heights are drawn at twice their real size
  (`VEX` in `index.html`): the loop itself only spans about 2 to 18 m above the Foyle. The St Johnston main street climb and
  the dip past Fleming's Steel are in the data as they are, nothing is sculpted by hand. `groundH(x, y)` is the terrain
  mesh exactly; the ground layers are cut along its triangles. Slopes pull the cars back a little uphill and let them run on
  downhill (`HILL_G`, `HILL_TOP`).
- Sound (`sound/sound.js`): each car has its own engine, made of steady loops cut from a real recording (with a modelled exhaust note
  underneath) and cross-faded by revs, through a pretend gearbox. Tyres, road, grass, wind and boost are loops faded up as needed;
  knocks, animals and horns are one-offs that vary each time. Other cars and things get quieter, duller and further to one side with
  distance, and cars drop in pitch as they pass. The clips sit in three mp3s (`clips.js` says where). Recordings are from Wikimedia
  Commons and must stay credited (`sound/credits.html`, linked on the title screen; `sound/CREDITS.md`). `tools/sound/` made them:
  `get.py` (downloads), `track.py`, `eng.py`, `eng2.py` (engines), `fx.py` (the rest), `pack.py` (the mp3s), `credits.py`.
- Dezzie's "Some yock there boys!" is Levi's own recording (`voice/yock.mp3`). More lines can be added to `VOICE_FILES`
  (the line's text to a file under `voice/`); any line without a file is spoken by the browser's speech synthesis.
- Some pedestrians are children. When Dezzie's Polo comes within reach of one he leans out the window, flings €50 notes
  and vaccination certs at them and says "I'm yer granda!" (`voice/imyouregranda.m4a`); the child answers "No you're not."
  (`voice/noyourenot.m4a`) once he's done. It's looks and sound only (`updateGranda` in `index.html`): no stats, no effect
  on the race, nothing sent online. Each child is skipped for 25 s afterwards and Dezzie waits 7 s between children.
- Blood (`game/blood.js`): a short spray of droplets and a small fading stain when a sheep or a grown-up is hit (never children). Looks
  only, and nothing is drawn over the screen. `?blood=0` turns it off.

## Maps

Each map is a module in `maps/` (`donegal.js`, `capetown.js`, `mamore.js`, `inishyock.js`) holding the baked loop, marks, water band, buildings,
side roads, land use, walls, stops, poles and terrain grid; `index.html` loads one with `?map=donegal|capetown|mamore|inishyock` or the
title screen's map picker (C goes round them; the choice is kept in localStorage and switching reloads the page). Everything that
differs per map in the game itself (names, villages, signs, AI drivers, animals, lines, colours) is in `THEMES` in
`index.html`. Online races only pair players on the same map (`NET_V` gets the map name).

- **Cape Town, 1970s** ("Dezzie's Cape Town Caper"): a young Dezzie, working in Cape Town in the 70s, races a mustard
  Ford Cortina Mk III round a 4.3 km loop of Sea Point: along Beach Road on the Atlantic promenade from Three Anchor Bay,
  up through the flats to Main Road and back. P2 drives a VW Kombi; the AI are a bakkie, a Chrysler Valiant and a Beetle
  (`maps/capetown-cars.js`, preview in `tools/cars-preview.html`). Sheep are seagulls, cows are penguins, hay bales are
  dustbins; Lion's Head, Signal Hill and Table Mountain stand on the skyline. The sea is the "river" band, fitted to the
  OSM coastline along the loop's axis. Modern shop and building names from OSM are left out.
- **Mamore Gap** (`?map=mamore`, "Dezzie's Mamore Gap Mayhem"): the **experimental** map, a 3.5 km loop in Inishowen. The shore
  road (L1581) and the climb towards the Gap (L1531) are real; the hairpin descent back to the lough is made up, as no real road
  closes the loop (`tools/route_mamore.py`). Heights are at their real size (`vex: 1`). The mechanics that started here are now Mayhem
  (`EXP`), a choice on every map and off to begin with: two-way traffic (`makeTraffic`, `updateTraffic`), near misses (`nearMiss`), slipstream and
  slingshot (`updateTow`), and a combo that makes each of those, and each sheep or pedestrian, fill more of the boost until a crash
  wipes it (`risk`, `comboBreak`). With Mayhem on the boost barely refills by itself. Eleven numbered checkpoints plus the start line
  (`gates` in `THEMES.mamore`, lap point indexes: pick them again if the loop is re-baked) stop you skipping parts of the lap: pass one
  outside its posts (`GATE_W` beyond the road's edge), or gain more than `GATE_CUT` points in one go, and you're put back
  (`updateProgress`, `putBack`). No online races and no quid on this map (the accounts server only knows Donegal and Cape Town);
  split screen works.
  Its look and sound: `REAL` covers it too, with its own haze and ground colours (`hillCol`: grass, moor grass, heather, bog), gorse,
  rushes and boulders instead of fields and hedges. Traffic is built in `real/cars.js` like the racers (`out.hatch`, `bus`, `silage`;
  the hatchbacks are the Polo and Micra shapes repainted by the shader) and heard through `sound/sound.js` (the four nearest engines).
  Traffic edges round a car stopped in front of it (`t.away`), so nobody gets shoved back down the road.
- **Inishyock** (`?map=inishyock`, "Dezzie's Inishyock Invasion"): an island that is **entirely made up**, unlike the others: no real roads,
  people or places, and nothing baked. `maps/inishyock.js` works the course, coast, hills, houses and walls out as it loads (the same
  every time) and holds its own `THEME`; `maps/inishyock-play.js` has its rules and `real/island.js` its sea, sand, cliffs and landmarks
  (`ISLE` and `MD.ISLAND` in `index.html` are where they plug in). 5.2 km: flat out along the strand, up two hairpins, round the cliffs
  and the lighthouse, over a humpy bog road and down to the harbour. Wet sand by the water is fast and dry sand isn't; the tide comes in
  as the leader goes round, so the fast line of the first lap is under a foot of sea on the second. Cars leave the ground over humps. The
  broken pier at the harbour cuts the corner: jump the gap at about 420 units/s or more (top speed is about 625) and it saves two or
  three seconds, come up short and it's a swim and another go. A `THEME.exp` map with checkpoints, as Mamore Gap
  is, with Mayhem a choice; the checkpoints are given in metres (`ISLAND.GATES`) and turned into lap points on load. No online races; split screen works.
- Baking a map (data under `~/claude/dezzie-racer-data/<map>/`, not in the repo):
  `python3 tools/bake_osm.py <data dir> maps/<map>.js <map>` then
  `python3 tools/bake_dem.py <dem.tif> maps/<map>.js <bake dir> <map>`. Waypoints, origin and village spots for each map are
  at the top of `bake_osm.py`. (Mamore Gap: run `python3 tools/route_mamore.py <data dir>` first, it writes the route.) A full bake
  takes well under a minute on the laptop once the data is downloaded.

## Accounts, quid and the garage

Optional: anyone can race as a guest, with no account and nothing sent anywhere. Logging in (title screen: G) only adds
quid for finished races (placing, beating the clock, top speed, sheep/seagulls, pedestrians, the daily first race,
challenges) and the garage, where quid buy upgrades for the single-player car (turbo, engine, tyres, a bigger boost tank,
boost juice, bull bar, horn). The server (`accounts/server.py`, stdlib Python + SQLite, scrypt passwords, bearer tokens)
holds the reward rules, the catalogue and the balance; the game (`accounts/client.js`) only applies the multipliers.
Two-player and online races earn quid but run without upgrades. Rewards have sanity limits (minimum lap times per map,
caps per race and per day). See `accounts/README.md` for the API, deployment to the Pi (socket-activated on
127.0.0.1:8092, Funnel path `/dezzie-api`) and tests (`python3 accounts/test_server.py`). For local testing run the server
with `--port 8092` and add `?api=http://localhost:8092` to the game's address.

Map data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), available under the Open Database Licence (ODbL).
Elevation: produced using Copernicus WorldDEM-30 © DLR e.V. 2010-2014 and © Airbus Defence and Space GmbH 2014-2018 provided
under COPERNICUS by the European Union and ESA; all rights reserved.

## Install on a phone / play offline

The site is an installable web app. On Android (Chrome) use the menu's **Install app** / **Add to Home screen**;
on iPhone (Safari) use **Share → Add to Home Screen**. `sw.js` keeps an offline copy of the game (three.js is
vendored in `vendor/three/`, no CDN) and refreshes it in the background whenever there's a connection, so the
launch after an update gets the new version. When adding files the game needs offline, add them to `CORE` in
`sw.js` (anything else same-origin is cached the first time it's fetched). Bump `CACHE` to force a clean copy.
The service worker is skipped on localhost unless the URL has `?sw=1`.
