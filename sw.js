// Guarda o app no aparelho para abrir rápido e até sem internet.
var CACHE = "leal-gestao-v11";
var ARQ = ["./", "index.html", "app.css?v=8", "config.js?v=1", "app.js?v=11", "skin.css?v=3", "icone.svg", "manifest.webmanifest"];
self.addEventListener("install", function (e) { e.waitUntil(caches.open(CACHE).then(function (c) { return c.addAll(ARQ); })); self.skipWaiting(); });
self.addEventListener("activate", function (e) { e.waitUntil(caches.keys().then(function (ks) { return Promise.all(ks.filter(function (k) { return k !== CACHE; }).map(function (k) { return caches.delete(k); })); })); self.clients.claim(); });
self.addEventListener("fetch", function (e) {
  var u = new URL(e.request.url);
  if (e.request.method !== "GET" || (u.origin !== self.location.origin && u.hostname.indexOf("fonts.") !== 0)) return; // o banco de dados nunca passa pelo cache
  e.respondWith(fetch(e.request).then(function (r) { var cp = r.clone(); caches.open(CACHE).then(function (c) { c.put(e.request, cp); }); return r; }).catch(function () { return caches.match(e.request, { ignoreSearch: false }).then(function (r) { return r || caches.match("index.html"); }); }));
});
