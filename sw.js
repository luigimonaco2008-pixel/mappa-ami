/* Mappa L6e service worker: app shell in cache, tile viste in cache runtime.
   Offline dichiarato: senza rete restano app, luoghi salvati e tile gia viste;
   percorsi, colonnine, meteo e ricerca richiedono internet. */
const SHELL = 'mappa-l6e-shell-v19';
const TILE = 'mappa-l6e-tile-v19';
const FILES = ['./', './index.html', './manifest.webmanifest', './icon-192.png', './icon-512.png'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(SHELL).then((c) => c.addAll(FILES)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== SHELL && k !== TILE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET') return; /* percorsi/colonnine POST: sempre rete */
  /* API sempre da rete, mai da cache: Valhalla, Overpass, Photon,
     Open-Meteo, MapLibre/OpenFreeMap, Firebase */
  if (/valhalla|overpass|photon\.komoot|open-meteo|unpkg\.com|openfreemap|firebase|googleapis\.com/.test(url.hostname)) return;
  const isTile = /basemaps\.cartocdn\.com|server\.arcgisonline\.com|tile\.openstreetmap\.org/.test(url.hostname);
  if (isTile) {
    e.respondWith(
      caches.open(TILE).then(async (cache) => {
        const hit = await cache.match(e.request);
        if (hit) return hit;
        const res = await fetch(e.request);
        if (res.ok) cache.put(e.request, res.clone());
        return res;
      })
    );
    return;
  }
  if (url.origin === self.location.origin) {
    e.respondWith(
      fetch(e.request)
        .then((res) => {
          const copy = res.clone();
          caches.open(SHELL).then((c) => c.put(e.request, copy));
          return res;
        })
        .catch(() => caches.match(e.request, { ignoreSearch: true }).then((r) => r || caches.match('./index.html')))
    );
  }
});
