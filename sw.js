// Offline copy of the game. Serves from the cache straight away, and fetches a fresh copy
// in the background whenever there's a connection, so the next launch has the latest version.
const CACHE = 'dezzie-v8';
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
  'maps/donegal.js',
  'maps/donegal-cars.js',
  'maps/capetown.js',
  'maps/capetown-cars.js',
  'maps/mamore.js',
  'accounts/client.js',
  "vendor/three/jsm/postprocessing/EffectComposer.js",
  "vendor/three/jsm/postprocessing/MaskPass.js",
  "vendor/three/jsm/postprocessing/OutputPass.js",
  "vendor/three/jsm/postprocessing/Pass.js",
  "vendor/three/jsm/postprocessing/RenderPass.js",
  "vendor/three/jsm/postprocessing/ShaderPass.js",
  "vendor/three/jsm/postprocessing/UnrealBloomPass.js",
  "vendor/three/jsm/shaders/CopyShader.js",
  "vendor/three/jsm/shaders/LuminosityHighPassShader.js",
  "vendor/three/jsm/shaders/OutputShader.js",
  "vendor/three/jsm/utils/BufferGeometryUtils.js",
  "vendor/three/three.module.min.js",
];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(CORE)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  e.respondWith(caches.open(CACHE).then(async c => {
    const hit = await c.match(req, { ignoreSearch: true });
    const net = fetch(req).then(res => { if (res && res.ok) c.put(req, res.clone()); return res; }).catch(() => null);
    if (hit) { e.waitUntil(net); return hit; }
    return (await net) || (req.mode === 'navigate' ? c.match('index.html') : Response.error());
  }));
});
