/* Offline gyorsítótár. Új kiadásnál emeld a verziót, hogy a telefonok frissüljenek. */
const VERSION = "arnold-v5";
const FILES = ["./", "index.html", "css/style.css", "js/app.js", "data/questions.js", "manifest.webmanifest",
  "icons/icon.svg", "img/nyito.webp", "icons/icon-180.png", "icons/icon-192.png", "icons/icon-512.png",
  "fonts/caveat-latin-500-normal.woff2", "fonts/caveat-latin-700-normal.woff2",
  "fonts/caveat-latin-ext-500-normal.woff2", "fonts/caveat-latin-ext-700-normal.woff2",
  "img/fejezet/01.webp", "img/fejezet/02.webp", "img/fejezet/03.webp", "img/fejezet/04.webp", "img/fejezet/05.webp",
  "img/fejezet/06.webp", "img/fejezet/07.webp", "img/fejezet/08.webp", "img/fejezet/09.webp", "img/fejezet/10.webp"];
self.addEventListener("install", e => { e.waitUntil(caches.open(VERSION).then(c => c.addAll(FILES))); self.skipWaiting(); });
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== VERSION).map(k => caches.delete(k)))));
  self.clients.claim();
});
/* Hálózat először, a böngésző gyorsítótárát megkerülve (no-cache: mindig rákérdez a szerverre),
   így mindig a friss változat jön; ha nincs net, a tárolt változat. */
self.addEventListener("fetch", e => {
  if (e.request.method !== "GET") return;
  e.respondWith(fetch(e.request, { cache: "no-cache" }).then(r => {
    const copy = r.clone(); caches.open(VERSION).then(c => c.put(e.request, copy)); return r;
  }).catch(() => caches.match(e.request, { ignoreSearch: true })));
});
