/* Offline gyorsítótár. Új kiadásnál emeld a verziót, hogy a telefonok frissüljenek. */
const VERSION = "arnold-v37";
const FILES = ["./", "index.html", "css/style.css", "js/app.js", "data/questions.js", "manifest.webmanifest",
  "fonts/playfair-display-latin-400-italic.woff2", "fonts/playfair-display-latin-ext-400-italic.woff2",
  "fonts/nunito-sans-latin-wght-normal.woff2", "fonts/nunito-sans-latin-ext-wght-normal.woff2",
  "fonts/josefin-sans-latin-wght-normal.woff2", "fonts/josefin-sans-latin-ext-wght-normal.woff2",
  "icons/icon.svg", "img/nyito.webp", "icons/icon-180.png", "icons/icon-192.png", "icons/icon-512.png",
  "img/fejezet/01.webp", "img/fejezet/02.webp", "img/fejezet/03.webp", "img/fejezet/04.webp", "img/fejezet/05.webp",
  "img/fejezet/06.webp", "img/fejezet/07.webp", "img/fejezet/08.webp", "img/fejezet/09.webp", "img/fejezet/10.webp", "img/fejezet/11.webp"];
/* Telepítéskor minden letöltődik, a kérdések ábrái is (a listájuk a questions.js-ből jön),
   így az app net nélkül is teljesen működik. */
self.addEventListener("install", e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(FILES)
    .then(() => fetch("data/questions.js", { cache: "no-cache" }))
    .then(r => r.text())
    .then(t => {
      const imgs = Array.from(new Set((t.match(/"img":"[^"]+"/g) || []).map(m => m.slice(7, -1))));
      return c.addAll(imgs);
    })));
  self.skipWaiting();
});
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
