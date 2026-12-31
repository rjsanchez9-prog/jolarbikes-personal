/* Datos de la tienda en este dispositivo. Todo cambio se ve al momento, se guarda aquí y se sube después.
   base = lo que dice el servidor; cola = lo hecho aquí y aún sin subir; vista = base con la cola aplicada. */
(function () {
  "use strict";
  const R = window.TiendaReglas, P = window.Portal, DEMO = (/[?&]demo=([a-z0-9]+)/.exec(location.search) || [])[1] || "";
  const BD = "tienda" + (window.CONFIG.ENTORNO ? "-pruebas" : "") + (window.CONFIG.EMPRESA ? "-" + window.CONFIG.EMPRESA : "");
  const CADUCA = 14 * 86400000, LOTE = 50;
  let base = R.vacio(), vista = R.vacio(), cola = [], rechazados = [], rev = 0, yo = "", equipo = [], tienda = "", sesion = "", ultima = 0, admin = false, faltas = [], whats = false, zumi = false, vServidor = "";
  // En el móvil de cada uno (abierta desde «Mi portal») no se guarda copia de los datos, solo lo que falta por subir, y se cierra al acabar el turno.
  let alquiler = DEMO, movil = false, hasta = 0, visto = 0, tapada = false, epoca = 0; const SIN_NOTICIAS = 15 * 60000;
  let avisar = function () {}, subiendo = null, fallo = "", temporizador = null, ultimoId = 0, recientes = [], porSubir = {}, apartadas = {}, minis = {}, enteras = {};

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
  async function todo(prefijo) { const d = await abrir(); return new Promise((ok, no) => { const q = d.transaction("kv").objectStore("kv").getAll(IDBKeyRange.bound(prefijo, prefijo + "\uffff")); q.onsuccess = () => ok(q.result); q.onerror = () => no(q.error); }); }
  async function borrar(claves) { const d = await abrir(); return new Promise(ok => { const t = d.transaction("kv", "readwrite"); claves.forEach(k => t.objectStore("kv").delete(k)); t.oncomplete = ok; t.onerror = ok; }); }
  let guardado = Promise.resolve(), sinDisco = false;
  const disco = f => { if (DEMO) return Promise.resolve(); guardado = guardado.then(f).then(() => { sinDisco = false; }).catch(() => { if (!sinDisco) { sinDisco = true; avisar(); } }); return guardado; };
  function guardar(conBase) {
    // Cada cambio pendiente tiene su propia clave (op|…): dos pestañas abiertas no se pisan la cola.
    const x = { meta: { yo, equipo, tienda, sesion, admin, movil, whats, alquiler, hasta, faltas, uso: Date.now() } };
    if (conBase && !movil) x.base = Object.assign({}, base, { rev });
    return disco(() => escribir(x));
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
    o = Object.assign({ opId: id("o"), por: yo, hecho: new Date().toISOString(), sec: Date.now() * 1000 + (ultimoId % 1000) }, o); if (o.op === "olvidar") o.admin = admin;
    if ((o.op === "estado" || o.op === "convertir") && !o.antes && vista.fichas[o.ficha]) o.antes = vista.fichas[o.ficha].estado;
    const r = R.aplicar(vista, o);
    if (r.error) return r;
    if (DEMO && window.BPDemo && o.op === "estado" && o.estado === "HECHA") { const b = Object.values(window.BPDemo.leer().st.bicis).find(x => x.rev && x.rev.ficha === o.ficha); if (b) window.BPDemo.hacer({ op: "lista", bici: b.id }); }
    const nuevos = vista.hist.filter(h => h.opId === o.opId); recientes = recientes.concat(nuevos);
    if (r.tocados.length || nuevos.length) { if (r.aviso) o.aviso = r.aviso; cola.push(o); disco(() => escribir({ ["op|" + o.opId]: o })); programar(400); }
    avisar();
    return Object.assign(r, { op: o });
  }

  /** Demostración de Bike Philosophy: lo mismo que hace el servidor. Cada bici de alquiler que vuelve a Málaga llega al taller como tarea, y no se alquila hasta que está lista. */
  function conAlquiler() {
    const A = window.AlquilerReglas, st = window.BPDemo.leer().st, l = A.enRevision(st).filter(b => b.sitio === "mlg");
    l.forEach(b => { if (!vista.fichas[b.rev.ficha]) R.aplicar(vista, { op: "crear", opId: "aq-" + b.rev.ficha, id: b.rev.ficha, por: "Alquiler", hecho: b.rev.f, datos: { tipo: "TAREA", interno: true, minutos: 30, texto: "Revisar bici de alquiler: " + A.nombreBici(st, b) + (b.rev.danos ? ". Ha vuelto con: " + b.rev.danos : ""), origen: "alquiler" } }); });
    Object.values(vista.fichas).forEach(f => { if (f.origen === "alquiler" && f.estado === "PENDIENTE" && !l.some(b => b.rev.ficha === f.id)) R.aplicar(vista, { op: "estado", opId: "ac-" + f.id, ficha: f.id, por: "Alquiler", hecho: new Date().toISOString(), estado: "HECHA" }); });
  }

  // ---------- Subir y bajar ----------
  function programar(ms) { if (DEMO) return; clearTimeout(temporizador); temporizador = setTimeout(sincronizar, ms); }
  function sincronizar() {
    if (DEMO || !sesion) return Promise.resolve();
    if (subiendo) return subiendo;
    let vale = true; subiendo = pasada().then(x => { vale = x !== false; }).finally(() => { subiendo = null; avisar(); if (!vale || (cola.length && !fallo)) programar(200); else programar(fallo ? 20000 : 60000); });
    avisar();
    return subiendo;
  }
  async function pasada() {
    // Si mientras se espera cambia la sesión o se vacía el móvil, esa respuesta ya no vale: repetir los cambios no los duplica.
    const lote = cola.slice(0, LOTE), mia = sesion, vez = epoca, otra = () => sesion !== mia || epoca !== vez;
    try {
      const r = await P.api("tiendaSync", { sesion, desde: rev, ops: lote }); if (otra()) return false; if (r.v) vServidor = r.v;
      if (r.reinicio) base = R.vacio();
      ["clientes", "fichas", "movs"].forEach(t => (r.cambios[t] || []).forEach(x => { base[t][x.id] = x; }));
      if (r.ajustes) base.ajustes = r.ajustes; if (r.plantillas) base.plantillas = r.plantillas; if (r.equipo) equipo = r.equipo; if (r.faltas) faltas = r.faltas;
      whats = !!r.whats; alquiler = !!r.alquiler; zumi = !!r.zumi; rev = r.rev; ultima = visto = Date.now(); fallo = ""; tapada = false; if (movil) hasta = Date.now() + (r.resta || 0);
      const hechos = {}, fuera = []; (r.resultados || []).forEach(x => { hechos[x.opId] = x; });
      lote.forEach(o => { const x = hechos[o.opId]; if (x && x.error) { const m = { op: o, error: x.error, cuando: Date.now() }; rechazados.push(m); disco(() => escribir({ ["mal|" + o.opId]: m })); recientes = recientes.filter(h => h.opId !== o.opId); } });
      lote.forEach(o => { const x = hechos[o.opId]; if (x) fuera.push("op|" + o.opId); if (x && x.aviso && x.aviso !== o.aviso) avisar(x.aviso); });
      cola = cola.filter(o => !hechos[o.opId]);
      // Primero se guarda lo confirmado y después se quita de la cola.
      rehacer();
      // Lo rechazado de un cliente que pidió borrar sus datos no se queda guardado en este dispositivo.
      const borr = {}, suyo = o => { const f = base.fichas[o.ficha], c = base.clientes[R.destino(base, f ? f.cliente : o.cliente || (o.datos && o.datos.cliente) || o.de || o.id)]; return !!(c && c.borrado) || !!borr[o.ficha]; };
      rechazados.forEach(m => { if (m.op.op === "crear" && (m.limpio || suyo(m.op))) borr[m.op.id] = 1; });
      for (const m of rechazados.filter(m => !m.limpio && suyo(m.op))) {
        const k = "mal|" + m.op.opId, d = m.op.datos;
        // Un trabajo o un cobro de verdad no se puede perder: se queda para apuntarlo otra vez, sin decir de quién era.
        if (m.op.op === "crear" || m.op.op === "dinero") {
          const que = d ? [d.texto || (d.trabajos || []).map(t => t.n).join(", "), d.bici, d.importe ? R.euros(d.importe) : ""] : ["cobro de " + R.euros(Math.abs(m.op.cent || 0))];
          Object.assign(m, { limpio: true, error: `Ese cliente pidió borrar sus datos. Apúntalo otra vez con un cliente nuevo: ${que.filter(Boolean).join(" · ")}.`, op: d ? { op: "crear", opId: m.op.opId, id: m.op.id, por: m.op.por, datos: { tipo: d.tipo, texto: d.texto, bici: d.bici, importe: d.importe } } : { op: "dinero", opId: m.op.opId, por: m.op.por, ficha: m.op.ficha, clase: m.op.clase, cent: m.op.cent, medio: m.op.medio } });
          await disco(() => escribir({ [k]: m }));
        } else { rechazados = rechazados.filter(x => x !== m); fuera.push(k); avisar("Un cambio no se ha guardado: ese cliente pidió borrar sus datos."); }
      }
      await guardar(true); await disco(() => borrar(fuera));
      // Los datos ya están: en el móvil se puede trabajar mientras las fotos terminan de subir.
      if (!cola.length && Object.keys(porSubir).length) avisar();
      await subirFotos();
    } catch (e) {
      if (otra()) return false;
      fallo = e.message || "Sin conexión";
      if (/desactivado este dispositivo/i.test(fallo)) { base = R.vacio(); rev = 0; rehacer(); await guardar(true); }
      if (/sesi[oó]n|desactivado|acceso/i.test(fallo) && !/conexi[oó]n con el servidor/i.test(fallo)) { sesion = ""; if (movil) vaciarMovil(); guardar(); }
    }
  }

  /** Enlace para que el cliente confirme lo que deja. La ficha tiene que haber subido antes, o el enlace no llevaría a nada. */
  async function enlace(ficha, para) {
    if (DEMO) return new URL("recepcion.html?demo=" + DEMO + (para === "ESTADO" ? "&ver=estado" : para === "EXTRA" ? "&ver=extra" : para && para !== "RECEPCION" ? "&ver=presu" : ""), location.href).href;
    for (let i = 0; i < 5 && cola.length; i++) { await sincronizar(); if (fallo && cola.length) throw new Error(fallo); }
    if (!base.fichas[ficha]) throw new Error("La ficha todavía no ha llegado al servidor.");
    return (await P.api("tiendaEnlace", { sesion, ficha, para })).url;
  }

  // ---------- En el móvil de cada uno ----------
  /** Quita de la memoria todo lo de la tienda, menos lo que falta por subir. */
  function vaciarMovil() {
    epoca++; base = R.vacio(); rev = 0; recientes = []; Object.keys(minis).forEach(k => { if (!porSubir[k] && !apartadas[k]) delete minis[k]; }); Object.keys(enteras).forEach(k => { if (!porSubir[k] && !apartadas[k]) delete enteras[k]; });
    rehacer();
  }
  /** Hay versión nueva si el servidor va por delante de esta página. Si tras recargar sigue igual, es que la web todavía no se ha publicado: se vuelve a avisar pasada una hora. */
  const nueva = () => { const n = v => String(v || "").split(".").reduce((s, x) => s * 1000 + (Number(x) || 0), 0); let ya = ""; try { const g = (sessionStorage.getItem("tiendaVersion") || "").split("|"); if (Date.now() - g[1] < 3600000) ya = g[0]; } catch (e) {} return n(vServidor) > n((window.CONFIG || {}).VERSION) && ya !== vServidor; };
  function actualizar() { try { sessionStorage.setItem("tiendaVersion", vServidor + "|" + Date.now()); } catch (e) {} location.reload(); }
  function vigilarMovil() {
    if (!movil || !sesion) return;
    if (Date.now() >= hasta) { fallo = "Tu horario ha terminado y el acceso a la tienda desde el móvil se ha cerrado."; sesion = ""; vaciarMovil(); guardar(); avisar(); }
    else if (!tapada && Date.now() - visto > SIN_NOTICIAS) tapar();
  }
  /** Sin noticias del servidor no se sabe si sigue trabajando: se quita todo de la pantalla y vuelve solo al comprobarlo. */
  function tapar() { if (!movil || !sesion) return; tapada = true; fallo = "Comprobando que sigues trabajando. Si no hay conexión, la tienda se abre sola en cuanto vuelva."; vaciarMovil(); avisar(); programar(50); }

  // ---------- Fotos ----------
  // La foto se ve y se apunta al momento; la imagen se queda aquí hasta que se ha subido.
  function foto(ficha, nota, base64, mini) {
    const i = id("p"); let r;
    if (movil && !vista.fichas[ficha] && yo) {
      // La tienda se cerró con la cámara abierta: la foto se guarda igual y sube al volver a entrar.
      const o = { opId: id("o"), por: yo, hecho: new Date().toISOString(), sec: Date.now() * 1000 + (ultimoId % 1000), op: "foto", ficha, id: i, nota }; cola.push(o); disco(() => escribir({ ["op|" + o.opId]: o })); r = { ok: true, guardada: true, op: o };
    } else r = hacer({ op: "foto", ficha, id: i, nota });
    if (r.error) return r;
    const x = { id: i, ficha, base64, mini, sec: Date.now() }; minis[i] = mini; enteras[i] = base64;
    if (!DEMO) { porSubir[i] = 1; disco(() => escribir({ ["foto|" + i]: x })); }
    avisar(); return Object.assign({}, r, { foto: i });
  }
  async function subirFotos() {
    // Primero sube la ficha y después sus fotos.
    if (cola.length || !Object.keys(porSubir).length) return; await guardado;
    let fallo = null;
    for (const k of Object.keys(porSubir)) {
      let x = await leer("foto|" + k).catch(() => null);
      if (!x && enteras[k] && minis[k]) { const f = Object.values(vista.fichas).find(g => (g.fotos || []).some(y => y.id === k)); if (f) x = { id: k, ficha: f.id, base64: enteras[k], mini: minis[k] }; }
      if (!x) { delete porSubir[k]; continue; }
      try { await P.api("tiendaFoto", { sesion, ficha: x.ficha, id: x.id, base64: x.base64, mini: x.mini }, { timeoutMs: 120000 }); }
      catch (e) {
        // Sin conexión o sin sesión se espera. Si la que no vale es la foto, se aparta y las demás siguen; se vuelve a probar al abrir la tienda.
        if (!/Esa foto no se puede|Esa ficha no est|Foto no válida/.test(e.message || "")) { if (/conexi|sesi/i.test(e.message || "")) throw e; fallo = e; continue; }
        apartadas[k] = { id: k, ficha: x.ficha, motivo: e.message }; delete porSubir[k]; avisar("Una foto no se ha podido subir y se queda solo en este dispositivo. " + e.message); continue;
      }
      delete porSubir[k]; await disco(() => borrar(["foto|" + k])); avisar();
    }
    if (fallo) throw fallo;
  }
  /** Una foto que el servidor no admite: se vuelve a probar o se descarta. Si estaba apuntada en su ficha, se quita también de allí. */
  function reintentarFoto(i) { if (!apartadas[i]) return; delete apartadas[i]; porSubir[i] = 1; avisar(); programar(50); }
  function descartarFoto(i) {
    const m = apartadas[i]; if (!m) return; delete apartadas[i]; delete minis[i]; delete enteras[i]; disco(() => borrar(["foto|" + i]));
    const f = vista.fichas[m.ficha]; if (f && (f.fotos || []).some(x => x.id === i && !x.oculta)) hacer({ op: "fotoOculta", ficha: m.ficha, id: i }); else avisar();
  }
  /** Miniaturas de una ficha: las de aquí y las del servidor. */
  async function verMinis(f) {
    const faltan = (f.fotos || []).some(x => !minis[x.id]); if (faltan && !DEMO) { const r = await P.api("tiendaFotos", { sesion, ficha: f.id }); Object.assign(minis, r.minis); } return minis;
  }
  async function verFoto(i) {
    if (enteras[i]) return enteras[i]; const x = await leer("foto|" + i).catch(() => null); if (x) return (enteras[i] = x.base64);
    const r = await P.api("tiendaFotoVer", { sesion, id: i }); const l = Object.keys(enteras).filter(k => !porSubir[k] && !apartadas[k]); if (l.length > 12) delete enteras[l[0]]; return (enteras[i] = r.base64);
  }

  // ---------- Entrar y salir ----------
  function recibir(r) { sesion = r.sesion; yo = r.persona; equipo = r.equipo || []; tienda = r.tienda || ""; admin = !!r.admin; movil = !!r.movil; whats = !!r.whats; alquiler = !!r.alquiler; zumi = !!r.zumi; hasta = Date.now() + (r.resta || 0); visto = Date.now(); fallo = ""; tapada = false; epoca++; if (movil) disco(() => borrar(["base"])); }
  async function entrar(datos) {
    // En el ordenador compartido se cambia de persona sin vaciar nada: los datos son los mismos y lo que falta por subir va a nombre de quien lo hizo.
    const cambio = "seguido" in datos, antes = datos.seguido, vieja = sesion; if (cambio) { datos = Object.assign({}, datos); delete datos.seguido; }
    if (DEMO) { yo = datos.email; admin = false; sesion = "demo-" + yo; avisar(); return; }
    if (datos.sesionAdmin) datos = Object.assign({ dispositivo: P.almacen.get("tiendaDispositivo", "") }, datos); const r = await P.api("tiendaEntrar", datos); if (yo && yo !== r.persona && cola.length) cola.forEach(o => { o.por = o.por || yo; }); recibir(r); await guardar();
    if (cambio && vieja && vieja !== sesion && antes !== yo) P.api("tiendaSalir", { sesion: vieja }).catch(() => {});
    if (cambio && rev) return programar(50);
    if (subiendo) await subiendo; await sincronizar();
  }
  async function salir() { const s = sesion; sesion = ""; base = R.vacio(); vista = R.vacio(); cola = []; rechazados = []; porSubir = {}; apartadas = {}; minis = {}; enteras = {}; rev = 0; yo = ""; movil = false; if (!DEMO) { await guardado; await vaciar(); if (s) P.api("tiendaSalir", { sesion: s }).catch(() => {}); } }
  async function iniciar(alCambiar) {
    avisar = alCambiar;
    if (DEMO) { const d = window.TiendaDemo(R); base = d.estado; yo = d.yo; equipo = d.equipo; tienda = d.tienda; faltas = d.faltas || []; (d.fotos || []).forEach(x => { minis[x.id] = x.mini; enteras[x.id] = x.grande.split(",")[1]; }); admin = true; whats = true; sesion = "demo"; vista = copia(base); if (window.BPDemo) { conAlquiler(); window.BPDemo.alCambiar(() => { conAlquiler(); avisar(); }); } return; }
    try {
      const m = await leer("meta");
      cola = (await todo("op|")).sort((a, b) => a.sec - b.sec); rechazados = await todo("mal|"); (await todo("foto|")).forEach(x => { porSubir[x.id] = 1; minis[x.id] = x.mini; });
      // Tras 14 días sin usarse se borra la copia de los datos, nunca lo que falta por subir.
      if (m && Date.now() - m.uso > CADUCA) { yo = m.yo; await borrar(["base", "meta"]); }
      else if (m) { yo = m.yo; equipo = m.equipo || []; tienda = m.tienda || ""; sesion = m.sesion || ""; admin = !!m.admin; faltas = m.faltas || []; movil = !!m.movil; whats = !!m.whats; alquiler = !!m.alquiler; hasta = m.hasta || 0; visto = Date.now(); if (!movil) { base = (await leer("base")) || base; rev = base.rev || 0; } rehacer(); }
    } catch (e) { sinDisco = true; }
    window.addEventListener("online", () => programar(100));
    document.addEventListener("visibilitychange", () => { if (!document.hidden && Date.now() - ultima > 15000) programar(100); });
    setInterval(vigilarMovil, 15000); document.addEventListener("visibilitychange", () => { if (!document.hidden) vigilarMovil(); }); window.addEventListener("pageshow", e => { if (e.persisted) tapar(); });
    if (sesion) programar(50);
  }

  window.TiendaDatos = {
    DEMO, id, iniciar, actualizar, get nueva() { return !DEMO && nueva(); }, /** Si el servidor ya es de esa versión o posterior: la web puede publicarse antes que él. */ servidorDesde(v) { const n = x => String(x).split(".").reduce((a, y) => a * 1000 + (+y || 0), 0); return !!DEMO || (!!vServidor && n(vServidor) >= n(v)); }, hacer, entrar, salir, sincronizar, enlace, foto, verMinis, verFoto, reintentarFoto, descartarFoto, minis: i => minis[i], sinSubir: i => !!(porSubir[i] || apartadas[i]),
    get st() { return vista; }, get rev() { return rev; }, get yo() { return yo; }, get equipo() { return equipo; }, get tienda() { return tienda; }, get dentro() { return !!sesion && !tapada; }, get admin() { return admin; }, get movil() { return movil; },
    // A los clientes solo se les escribe desde el terminal de la tienda, que tiene su WhatsApp. Lo dice el servidor.
    get alquiler() { return alquiler; },
    // La sesión para el asistente, solo si está encendido en la tienda y esto se puede ver ahora.
    // Para las notas con contraseña, que hablan con el servidor por su cuenta.
    get sesionNotas() { return sesion; },
    get zumi() { return zumi && sesion && !tapada ? sesion : ""; },
    // El alquiler se abre con esta misma sesión, sin volver a pedir el PIN. Solo vale para esta pestaña.
    pase() { if (!DEMO && sesion) try { sessionStorage.setItem("zuuma_alquiler", JSON.stringify({ sesion, movil, info: { persona: yo, equipo, tienda, admin, whats } })); } catch (e) {} },
    get whats() { return whats && !movil; }, get faltas() { return faltas; },
    get estado() { return { pendientes: cola.length + Object.keys(porSubir).length + Object.keys(apartadas).length, cambios: cola.length, fotos: Object.keys(porSubir).length, fotosMal: Object.values(apartadas), rechazados, subiendo: !!subiendo, fallo, sinDisco, ultima }; },
    // Personas y dispositivos se tocan con la sesión de administración, no con la de la tienda.
    gestion: (a, d) => { if (DEMO) return Promise.reject(new Error("En la demostración no se cambian los accesos.")); const s = P.almacen.get("adminSesion", null); return s && s.hasta > Date.now() ? P.api(a, Object.assign({ sesion: s.sesion }, d)) : Promise.reject(new Error("Entra primero en Administración y vuelve a abrir esta ventana.")); },
    descartar(i) { const m = rechazados.splice(i, 1)[0]; disco(() => borrar(["mal|" + m.op.opId])); avisar(); },
    historial: (f, c) => DEMO ? Promise.resolve({ hist: [] }) : P.api("tiendaFicha", { sesion, ficha: f || "", cliente: c || "" })
  };
})();
