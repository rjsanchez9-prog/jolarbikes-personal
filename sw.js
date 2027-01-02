/* Service worker del portal: permite instalar la página de fichar como aplicación y recibir avisos.
   Solo guarda la "cáscara" (páginas, estilos, scripts e imágenes) para que abra rápido; las llamadas
   al servidor (script.google.com) nunca se guardan: siempre van a la red.
   Avisos: el servidor manda un aviso sin contenido; aquí se pide el texto al portal con la clave de
   este dispositivo y se muestra. Ningún dato personal pasa por el servicio de avisos del navegador. */
const CACHE = "portal-v2.32.0-a3";
const BASE = ["jornada.html", "styles.css?v=2230", "aspecto.css?v=10", "aspecto.js?v=8", "assets/aspecto-entrada.svg", "marcas.js?v=2230", "config.js?v=2320", "common.js?v=2240", "jornada.js?v=2301", "zumi.css?v=2250", "zumi.js?v=2253", "assets/zumi/zumi-cara.svg?v=1", "assets/logo-oscuro.svg?v=1", "assets/favicon.png?v=2", "assets/icono-192.png"];
// La tienda tiene que abrir sin conexión también justo después de una versión nueva: se guarda la página y lo que nombra.
async function cascara(c, pagina) {
  try {
    const r = await fetch(pagina, { cache: "no-cache" }); if (!r.ok) return; const t = await r.clone().text(); await c.put(pagina, r);
    const l = [...t.matchAll(/<(?:script|link)[^>]*\s(?:src|href)="([^":]+)"/g)].map(m => m[1]).filter(u => u.indexOf("demo") < 0);
    await Promise.all(l.map(u => c.add(u).catch(() => {})));
  } catch (e) {}
}
// Las guías y el lector de Excel pesan mucho y no hacen falta sin conexión.
const PESADO = /\/guia-[^/]*\.html$|\/vendor\/|\.mp4$/;
self.addEventListener("install", e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(BASE).then(() => Promise.all([cascara(c, "tienda.html"), cascara(c, "alquiler.html")]))).then(() => self.skipWaiting())); });
self.addEventListener("activate", e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE && k !== "portal-avisos").map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener("fetch", e => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET" || url.origin !== location.origin) return;
  // Red primero; si no hay conexión, la copia guardada.
  e.respondWith(fetch(e.request).then(r => { const copia = r.clone(); if (r.ok && !url.searchParams.has("t") && !PESADO.test(url.pathname)) caches.open(CACHE).then(c => c.put(e.request, copia)); return r; }).catch(async () => await caches.match(e.request) || (e.request.mode === "navigate" ? caches.match(e.request, { ignoreSearch: true }) : undefined) || Response.error()));
});

async function ajustesAvisos() {
  try { const c = await caches.open("portal-avisos"); const r = await c.match("ajustes-avisos"); return r ? await r.json() : null; } catch (e) { return null; }
}
async function mostrarAvisos() {
  const a = await ajustesAvisos();
  let lista = [];
  if (a && a.api) {
    try {
      const cuerpo = { action: "avisosPendientes", id: a.id, clave: a.clave };
      if (a.empresa) cuerpo.empresa = a.empresa;
      const r = await fetch(a.api, { method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" }, body: JSON.stringify(cuerpo), redirect: "follow" });
      const j = await r.json();
      if (j.ok) lista = j.avisos || [];
    } catch (e) {}
  }
  if (!lista.length) lista = [{ titulo: "Zuuma", texto: "Tienes un aviso nuevo. Ábrelo para verlo.", pagina: (a && a.pagina) || "jornada.html" }];
  const consulta = (a && a.consulta) || "";
  await Promise.all(lista.map((x, i) => self.registration.showNotification(x.titulo, {
    body: x.texto || "", icon: "assets/icono-192.png", badge: "assets/icono-192.png", tag: "portal-" + Date.now() + "-" + i,
    data: { url: (x.pagina || "jornada.html") + consulta }
  })));
}
self.addEventListener("push", e => { e.waitUntil(mostrarAvisos()); });
self.addEventListener("notificationclick", e => {
  e.notification.close();
  const url = new URL((e.notification.data && e.notification.data.url) || "jornada.html", self.registration.scope).href;
  e.waitUntil(clients.matchAll({ type: "window", includeUncontrolled: true }).then(ws => {
    for (const w of ws) if (w.url.split("?")[0] === url.split("?")[0] && "focus" in w) return w.focus();
    return clients.openWindow(url);
  }));
});
