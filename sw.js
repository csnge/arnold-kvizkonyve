/* Offline gyorsítótár. Új kiadásnál emeld a verziót, hogy a telefonok frissüljenek. */
const VERSION = "arnold-v2";
const FILES = ["./", "index.html", "css/style.css", "js/app.js", "data/questions.js", "manifest.webmanifest",
  "icons/icon.svg", "icons/icon-180.png", "icons/icon-192.png", "icons/icon-512.png",
  "fonts/caveat-latin-500-normal.woff2", "fonts/caveat-latin-700-normal.woff2",
  "fonts/caveat-latin-ext-500-normal.woff2", "fonts/caveat-latin-ext-700-normal.woff2"];
self.addEventListener("install", e => { e.waitUntil(caches.open(VERSION).then(c => c.addAll(FILES))); self.skipWaiting(); });
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== VERSION).map(k => caches.delete(k)))));
  self.clients.claim();
});
/* Hálózat először (így mindig a friss kérdések jönnek), ha nincs net, a tárolt változat. */
self.addEventListener("fetch", e => {
  if (e.request.method !== "GET") return;
  e.respondWith(fetch(e.request).then(r => {
    const copy = r.clone(); caches.open(VERSION).then(c => c.put(e.request, copy)); return r;
  }).catch(() => caches.match(e.request, { ignoreSearch: true })));
});
