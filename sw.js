/* Service worker mínimo para poder instalar la página de fichar como aplicación.
   Solo guarda la "cáscara" (páginas, estilos, scripts e imágenes) para que abra rápido;
   las llamadas al servidor (script.google.com) nunca se guardan: siempre van a la red. */
const CACHE = "portal-v2.0.0";
const BASE = ["jornada.html", "styles.css?v=4", "config.js?v=4", "common.js?v=3", "jornada.js?v=4", "assets/logo-oscuro.png?v=2", "assets/favicon.png", "assets/icono-192.png"];
self.addEventListener("install", e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(BASE)).then(() => self.skipWaiting())); });
self.addEventListener("activate", e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener("fetch", e => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET" || url.origin !== location.origin) return;
  // Red primero; si no hay conexión, la copia guardada.
  e.respondWith(fetch(e.request).then(r => { const copia = r.clone(); if (r.ok) caches.open(CACHE).then(c => c.put(e.request, copia)); return r; }).catch(() => caches.match(e.request)));
});
