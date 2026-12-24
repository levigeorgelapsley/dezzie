// Offline copy of the game. Serves from the cache straight away, and fetches a fresh copy
// in the background whenever there's a connection, so the next launch has the latest version.
const CACHE = 'dezzie-v21';
const CORE = [
  './',
  'index.html',
  'manifest.webmanifest',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'icons/icon-180.png',
  'voice/yock.mp3',
  'voice/imyouregranda.m4a',
  'voice/noyourenot.m4a',
  'sound/sound.js',
  'sound/clips.js',
  'sound/fx.mp3',
  'sound/donegal.mp3',
  'sound/capetown.mp3',
  'sound/credits.html',
  'maps/donegal.js',
  'maps/capetown.js',
  'maps/capetown-cars.js',
  'maps/mamore.js',
  'maps/inishyock.js',
  'maps/inishyock-play.js',
  'accounts/client.js',
  'game/vehicles.js',
  'game/bike.js',
  'game/pick.js',
  'game/blood.js',
  'game/conditions.js',
  'game/weather.js',
  'game/ghost.js',
  'game/cup.js',
  'game/menu.js',
  'game/padkeys.js',
  'real/houses.js',
  'real/props.js',
  'real/island.js',
  'real/foliage.js',
  'real/cars.js',
  'real/bikes.js',
  'real/garage-cars.js',
  'real/capetown-scenery.js',
  'real/capetown-buildings.js',
  'real/capetown-cars.js',
  'real/palms.js',
  'real/ultra.js',
  'real/ultra-post.js',
  'real/ultra-grass.js',
  'people/people.js',
  'people/bodies.js',
  'people/sheet.js',
  'people/capetown.js',
  'real/tex/tarmac.webp',
  'real/tex/grass.webp',
  'real/tex/render.webp',
  'real/tex/slate.webp',
  'real/tex/stone.webp',
  'real/tex/paving.webp',
  "vendor/three/jsm/utils/BufferGeometryUtils.js",
  "vendor/three/three.module.min.js",
];
// (always asks the server: the browser's own cache can hold a file for 10 minutes, so a new version could be saved with old files in it)
self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(CORE.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  e.respondWith(caches.open(CACHE).then(async c => {
    const hit = await c.match(req, { ignoreSearch: true });
    const net = fetch(req, { cache: 'no-cache' }).then(res => { if (res && res.ok) c.put(req, res.clone()); return res; }).catch(() => null);
    if (hit) { e.waitUntil(net); return hit; }
    return (await net) || (req.mode === 'navigate' ? c.match('index.html') : Response.error());
  }));
});
