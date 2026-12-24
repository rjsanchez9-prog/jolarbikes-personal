/* Datos de la tienda en este dispositivo. Todo cambio se ve al momento, se guarda aquí y se sube después.
   base = lo que dice el servidor; cola = lo hecho aquí y aún sin subir; vista = base con la cola aplicada. */
(function () {
  "use strict";
  const R = window.TiendaReglas, P = window.Portal, DEMO = /[?&]demo=/.test(location.search);
  const BD = "tienda" + (window.CONFIG.ENTORNO ? "-pruebas" : "") + (window.CONFIG.EMPRESA ? "-" + window.CONFIG.EMPRESA : "");
  const CADUCA = 14 * 86400000, LOTE = 50;
  let base = R.vacio(), vista = R.vacio(), cola = [], rechazados = [], rev = 0, yo = "", equipo = [], tienda = "", sesion = "", ultima = 0, admin = false;
  let avisar = function () {}, subiendo = null, fallo = "", temporizador = null, ultimoId = 0, recientes = [];

  const id = p => p + Date.now().toString(36) + (++ultimoId).toString(36) + Array.from(crypto.getRandomValues(new Uint8Array(5)), b => (b % 36).toString(36)).join("");
  const copia = x => typeof structuredClone === "function" ? structuredClone(x) : JSON.parse(JSON.stringify(x));

  // ---------- Almacén del navegador ----------
  let bd = null;
  function abrir() {
    if (bd) return Promise.resolve(bd);
    return new Promise((ok, no) => {
      const p = indexedDB.open(BD, 1);
      p.onupgradeneeded = () => p.result.createObjectStore("kv");
      p.onsuccess = () => { bd = p.result; ok(bd); };
      p.onerror = () => no(p.error);
    });
  }
  async function leer(k) { const d = await abrir(); return new Promise((ok, no) => { const q = d.transaction("kv").objectStore("kv").get(k); q.onsuccess = () => ok(q.result); q.onerror = () => no(q.error); }); }
  async function escribir(pares) { const d = await abrir(); return new Promise((ok, no) => { const t = d.transaction("kv", "readwrite"), s = t.objectStore("kv"); Object.keys(pares).forEach(k => s.put(pares[k], k)); t.oncomplete = ok; t.onerror = () => no(t.error); t.onabort = () => no(t.error); }); }
  async function vaciar() { const d = await abrir(); return new Promise(ok => { const t = d.transaction("kv", "readwrite"); t.objectStore("kv").clear(); t.oncomplete = ok; t.onerror = ok; }); }
  let guardado = Promise.resolve(), sinDisco = false;
  function guardar(conBase) {
    if (DEMO) return Promise.resolve();
    const x = { cola: cola.slice(), rechazados: rechazados.slice(), meta: { rev, yo, equipo, tienda, sesion, admin, uso: Date.now() } };
    if (conBase) x.base = base;
    guardado = guardado.then(() => escribir(x)).then(() => { sinDisco = false; }).catch(() => { if (!sinDisco) { sinDisco = true; avisar(); } });
    return guardado;
  }

  // ---------- Cambios ----------
  function rehacer() {
    // El historial de lo hecho aquí se conserva aparte: el servidor solo lo manda cuando se abre la ficha.
    vista = copia(base); vista.hist = [];
    cola.forEach(o => R.aplicar(vista, o));
    vista.hist = recientes.slice(-500);
  }
  /** Hace un cambio ahora mismo. Devuelve { error } si las reglas no lo permiten. */
  function hacer(o) {
    o = Object.assign({ opId: id("o"), por: yo, hecho: new Date().toISOString() }, o);
    const r = R.aplicar(vista, o);
    if (r.error) return r;
    const nuevos = vista.hist.filter(h => h.opId === o.opId); recientes = recientes.concat(nuevos);
    if (r.tocados.length || nuevos.length) { cola.push(o); guardar(); programar(400); }
    avisar();
    return Object.assign(r, { op: o });
  }

  // ---------- Subir y bajar ----------
  function programar(ms) { if (DEMO) return; clearTimeout(temporizador); temporizador = setTimeout(sincronizar, ms); }
  function sincronizar() {
    if (DEMO || !sesion) return Promise.resolve();
    if (subiendo) return subiendo;
    subiendo = pasada().finally(() => { subiendo = null; avisar(); if (cola.length && !fallo) programar(200); else programar(fallo ? 20000 : 60000); });
    avisar();
    return subiendo;
  }
  async function pasada() {
    const lote = cola.slice(0, LOTE);
    try {
      const r = await P.api("tiendaSync", { sesion, desde: rev, ops: lote });
      if (r.reinicio) base = R.vacio();
      ["clientes", "fichas", "movs"].forEach(t => (r.cambios[t] || []).forEach(x => { base[t][x.id] = x; }));
      if (r.ajustes) base.ajustes = r.ajustes; if (r.plantillas) base.plantillas = r.plantillas; if (r.equipo) equipo = r.equipo;
      rev = r.rev; ultima = Date.now(); fallo = "";
      const hechos = {}; (r.resultados || []).forEach(x => { hechos[x.opId] = x; });
      lote.forEach(o => { const x = hechos[o.opId]; if (x && x.error) { rechazados.push({ op: o, error: x.error, cuando: Date.now() }); recientes = recientes.filter(h => h.opId !== o.opId); } });
      cola = cola.filter(o => !hechos[o.opId]);
      rehacer(); await guardar(true);
    } catch (e) {
      fallo = e.message || "Sin conexión";
      if (/desactivado este dispositivo/i.test(fallo)) { await vaciar(); base = R.vacio(); cola = []; rehacer(); }
      if (/sesi[oó]n|desactivado|acceso/i.test(fallo) && !/conexi[oó]n con el servidor/i.test(fallo)) { sesion = ""; guardar(); }
    }
  }

  // ---------- Entrar y salir ----------
  function recibir(r) { sesion = r.sesion; yo = r.persona; equipo = r.equipo || []; tienda = r.tienda || ""; admin = !!r.admin; fallo = ""; }
  async function entrar(datos) { const r = await P.api("tiendaEntrar", datos); if (yo && yo !== r.persona && cola.length) cola.forEach(o => { o.por = o.por || yo; }); recibir(r); await guardar(); await sincronizar(); }
  async function salir() { const s = sesion; sesion = ""; base = R.vacio(); vista = R.vacio(); cola = []; rechazados = []; rev = 0; yo = ""; if (!DEMO) { await guardado; await vaciar(); if (s) P.api("tiendaSalir", { sesion: s }).catch(() => {}); } }
  async function iniciar(alCambiar) {
    avisar = alCambiar;
    if (DEMO) { const d = window.TiendaDemo(R); base = d.estado; yo = d.yo; equipo = d.equipo; tienda = d.tienda; sesion = "demo"; vista = copia(base); return; }
    try {
      const m = await leer("meta");
      if (m && Date.now() - m.uso > CADUCA) await vaciar();
      else if (m) { rev = m.rev; yo = m.yo; equipo = m.equipo || []; tienda = m.tienda || ""; sesion = m.sesion || ""; admin = !!m.admin; base = (await leer("base")) || base; cola = (await leer("cola")) || []; rechazados = (await leer("rechazados")) || []; if (!Object.keys(base.fichas).length) rev = 0; rehacer(); }
    } catch (e) { sinDisco = true; }
    window.addEventListener("online", () => programar(100));
    document.addEventListener("visibilitychange", () => { if (!document.hidden && Date.now() - ultima > 15000) programar(100); });
    if (sesion) programar(50);
  }

  window.TiendaDatos = {
    DEMO, id, iniciar, hacer, entrar, salir, sincronizar,
    get st() { return vista; }, get rev() { return rev; }, get yo() { return yo; }, get equipo() { return equipo; }, get tienda() { return tienda; }, get dentro() { return !!sesion; }, get admin() { return admin; },
    get estado() { return { pendientes: cola.length, rechazados, subiendo: !!subiendo, fallo, sinDisco, ultima }; },
    // Personas y dispositivos se tocan con la sesión de administración, no con la de la tienda.
    gestion: (a, d) => { const s = P.almacen.get("adminSesion", null); return s && s.hasta > Date.now() ? P.api(a, Object.assign({ sesion: s.sesion }, d)) : Promise.reject(new Error("Entra primero en Administración y vuelve a abrir esta ventana.")); },
    descartar(i) { rechazados.splice(i, 1); guardar(); avisar(); },
    historial: (f, c) => DEMO ? Promise.resolve({ hist: [] }) : P.api("tiendaFicha", { sesion, ficha: f || "", cliente: c || "" })
  };
})();
