/* Alquiler: datos de la pantalla. Se abre con la copia de este dispositivo y se pone al día por detrás. Los cambios se ven al momento;
   si el servidor los rechaza (por ejemplo, alguien ha reservado esa bici en la web un segundo antes), se deshacen y se dice. */
(function () {
  "use strict";
  const R = window.AlquilerReglas, P = window.Portal, DEMO = (/[?&]demo=([a-z0-9]+)/.exec(location.search) || [])[1] || "", BP = DEMO && window.BPDemo;
  const CADUCA = 14 * 864e5, BD = "alquiler" + (window.CONFIG.ENTORNO === "PRUEBAS" ? "-pruebas" : "") + (window.CONFIG.EMPRESA ? "-" + window.CONFIG.EMPRESA : "");
  let base = R.vacio(), vista = R.vacio(), rev = 0, sesion = "", info = {}, movil = false, hoy = R.dia(new Date()), avisar = () => {}, cola = [], enviando = null, fallo = "", ultima = 0, minis = {}, n = 0;
  const copia = x => JSON.parse(JSON.stringify(x));
  const id = p => p + "-" + Date.now().toString(36) + (++n).toString(36) + Math.random().toString(36).slice(2, 7);

  // ---------- Copia en el dispositivo ----------
  const bd = () => new Promise((ok, ko) => { const r = indexedDB.open(BD, 1); r.onupgradeneeded = () => r.result.createObjectStore("c"); r.onsuccess = () => ok(r.result); r.onerror = () => ko(r.error); });
  async function disco(modo, fn) { try { const d = await bd(); return await new Promise((ok, ko) => { const t = d.transaction("c", modo), r = fn(t.objectStore("c")); t.oncomplete = () => { ok(r && r.result); d.close(); }; t.onerror = () => { ko(t.error); d.close(); }; }); } catch (e) { return null; } }
  // En el móvil de cada persona no se guarda nada: allí hay nombres y teléfonos de clientes.
  const guardar = () => DEMO || movil ? null : disco("readwrite", s => s.put({ base, rev, sesion, info, uso: Date.now() }, "todo"));
  const vaciar = () => disco("readwrite", s => s.clear());

  /** Lo confirmado por el servidor más lo que se acaba de hacer y todavía no ha contestado. */
  function rehacer() { vista = copia(base); cola.forEach(o => { R.aplicar(vista, Object.assign(copia(o), { hoy })); }); }

  async function enviar() {
    if (enviando || !sesion || DEMO) return enviando;
    const ops = cola.slice(0, 40);
    enviando = (async () => {
      try {
        const r = await P.api("alquilerSync", { sesion, desde: rev, ops: ops.map(o => { const c = copia(o); delete c.hecho; return c; }) }, { timeoutMs: 90000 });
        hoy = r.hoy || hoy; if (r.st) { base = r.st; ["modelos", "bicis", "reservas", "ajustes"].forEach(k => { base[k] = base[k] || {}; }); } rev = r.rev; fallo = ""; ultima = Date.now();
        info = Object.assign(info, { equipo: r.equipo, whats: r.whats, admin: r.admin, persona: r.persona, ejemplos: r.ejemplos, importa: r.importa, v: r.v, zumi: r.zumi });
        const mal = (r.resultados || []).filter(x => x.error), bien = (r.resultados || []).filter(x => x.aviso);
        cola = cola.filter(o => ops.indexOf(o) < 0); rehacer(); guardar();
        ops.forEach((o, i) => { const y = (r.resultados || [])[i] || {}; if (o._fin) o._fin(y); });
        avisar(mal.length ? "No se ha guardado: " + mal[0].error : bien.length ? bien[0].aviso : "", !!mal.length);
      } catch (e) {
        if (/sesi[oó]n|acceso|trabajando|fichad|horario/i.test(e.message)) { sesion = ""; if (movil) { base = R.vacio(); vista = R.vacio(); } fallo = e.message; cola.forEach(o => o._fin && o._fin({ error: e.message })); cola = []; if (/acceso al alquiler/.test(e.message)) { base = R.vacio(); vista = R.vacio(); rev = 0; minis = {}; vaciar(); } else guardar(); }
        else if (ops.length && !e.sinConexion && !/conexi|tarda|ocupado|internet/i.test(e.message)) { cola = cola.filter(o => ops.indexOf(o) < 0); rehacer(); ops.forEach(o => o._fin && o._fin({ error: e.message })); fallo = ""; enviando = null; avisar("No se ha guardado: " + e.message, true); return; }
        else fallo = "Sin conexión con Zuuma";
        avisar("");
      }
    })();
    await enviando; enviando = null;
    if (cola.length && sesion) setTimeout(enviar, fallo ? 6000 : 0);
  }
  /** Prueba el cambio aquí con las mismas reglas y lo manda. Devuelve el error, si lo hay, sin esperar al servidor. */
  function hacer(o) {
    if (BP) { vista = base = BP.leer().st; }
    o = Object.assign({ opId: id("o") }, o); const p = info.persona || "", prueba = copia(vista), c = Object.assign(copia(o), { por: p, hoy }), r = R.aplicar(prueba, c);
    if (r.error) return r;
    if (DEMO) { vista = base = prueba; if (BP) BP.guardar(prueba, minis, r.nueva); if (r.fichaLista) r.fichaLista = ""; avisar(r.aviso || ""); return Object.assign(r, { fin: Promise.resolve({ ok: true }) }); }
    o.por = p; const fin = new Promise(ok => { Object.defineProperty(o, "_fin", { value: ok, enumerable: false }); });
    cola.push(o); vista = prueba; enviar(); return Object.assign(r, { fin });
  }

  // ---------- Fotos ----------
  const imagen = f => new Promise((ok, ko) => { const i = new Image(), u = URL.createObjectURL(f); i.onload = () => { URL.revokeObjectURL(u); ok(i); }; i.onerror = () => ko(new Error("No se puede leer esa foto.")); i.src = u; });
  const encoger = (i, max, q) => { const e = Math.min(1, max / Math.max(i.naturalWidth, i.naturalHeight)), c = document.createElement("canvas"); c.width = Math.round(i.naturalWidth * e); c.height = Math.round(i.naturalHeight * e); const x = c.getContext("2d"); x.fillStyle = "#fff"; x.fillRect(0, 0, c.width, c.height); x.drawImage(i, 0, 0, c.width, c.height); return c.toDataURL("image/jpeg", q); };
  async function foto(de, archivo) {
    const i = await imagen(archivo), k = id("f"); let mini = encoger(i, 520, .7); if (mini.length > 44000) mini = encoger(i, 360, .6); if (mini.length > 44000) mini = encoger(i, 240, .5);
    const g = encoger(i, 1600, .82); if (!DEMO) await P.api("alquilerFoto", { sesion, de, id: k, base64: g.split(",")[1], mini }, { timeoutMs: 120000 });
    minis[k] = mini; return k;
  }
  /** La firma de quien devuelve la bici, dibujada en esta pantalla. */
  async function firma(de, jpeg) { const k = id("f"); if (!DEMO) await P.api("alquilerFoto", { sesion, de, id: k, base64: jpeg.split(",")[1], mini: jpeg }, { timeoutMs: 120000 }); minis[k] = jpeg; return k; }
  async function verMinis(de) { if (DEMO || !de.length) return; const r = await P.api("alquilerFotos", { sesion, de }); Object.assign(minis, r.minis); avisar(""); }
  const verFoto = async k => DEMO ? minis[k] : "data:image/jpeg;base64," + (await P.api("alquilerFotoVer", { sesion, id: k })).base64;

  // ---------- Entrar ----------
  async function entrar(d) {
    // En el ordenador compartido, lo que falta por subir se manda antes de cambiar de persona: el servidor lo firma con la sesión.
    const cambio = "seguido" in d, antes = d.seguido, vieja = sesion; if (cambio) { d = Object.assign({}, d); delete d.seguido; }
    if (DEMO) { info = Object.assign({}, info, { persona: d.email, admin: false }); sesion = "demo"; return; }
    if (cola.length && sesion) { await enviar(); if (cola.length) throw new Error("Hay cambios sin subir. Prueba otra vez en unos segundos."); }
    if (d.sesionAdmin) d = Object.assign({ dispositivo: P.almacen.get("tiendaDispositivo", "") }, d);
    const r = await P.api("tiendaEntrar", d); if (!r.alquiler) throw new Error("El alquiler no está disponible.");
    sesion = r.sesion; movil = !!r.movil; info = { persona: r.persona, equipo: r.equipo, tienda: r.tienda, admin: r.admin, whats: r.whats, zumi: r.zumi }; fallo = ""; if (cambio && vieja && vieja !== sesion && antes !== info.persona) P.api("tiendaSalir", { sesion: vieja }).catch(() => {});
    if (enviando) await enviando; await enviar(); if (!sesion) throw new Error(fallo);
  }
  /** Sesión que deja la tienda en esta pestaña al pulsar «Alquiler». */
  async function conPase() {
    let p = null; try { p = JSON.parse(sessionStorage.getItem("zuuma_alquiler")); sessionStorage.removeItem("zuuma_alquiler"); } catch (e) {}
    if (!p || !p.sesion || DEMO) return false; if (sesion && info.persona === p.info.persona) return true;
    sesion = p.sesion; movil = !!p.movil; info = p.info; if (movil) { base = R.vacio(); vista = R.vacio(); rev = 0; } fallo = ""; await enviar(); return !!sesion;
  }
  async function salir() { const s = sesion; sesion = ""; base = R.vacio(); vista = R.vacio(); rev = 0; info = {}; minis = {}; await vaciar(); if (s) P.api("tiendaSalir", { sesion: s }).catch(() => {}); }
  async function iniciar(cb) {
    avisar = cb;
    if (BP) {
      const q = BP.persona(), lee = () => { const x = BP.leer(); base = vista = x.st; Object.assign(minis, x.minis); }; lee(); info = Object.assign({ equipo: BP.equipo, tienda: "Bike Philosophy", whats: true, importa: false }, q ? { persona: q.nombre, admin: false } : { persona: "Gerencia", admin: true }); sesion = "demo";
      BP.alCambiar(n => { lee(); const r = n && vista.reservas[n]; avisar(r && r.por !== info.persona && (!q || R.esDe(vista, r, q.nombre)) ? "Reserva nueva: " + R.nombreBici(vista, vista.bicis[r.bici]) + ", " + R.nombreSitio(vista, r.sitio) : ""); }); return;
    }
    if (DEMO) { base = window.AlquilerDemo(R); vista = base; info = { persona: "Marta", equipo: ["Marta", "Curro", "Inés"], tienda: "Bicis El Molino", admin: true, whats: true, importa: false }; if (/[?&]como=equipo/.test(location.search)) Object.assign(info, { persona: "Inés", admin: false, whats: false }); sesion = "demo"; return; }
    const m = await disco("readonly", s => s.get("todo"));
    if (m && Date.now() - m.uso < CADUCA) { base = m.base; rev = m.rev; sesion = m.sesion; info = m.info || {}; rehacer(); } else if (m) vaciar();
    document.addEventListener("visibilitychange", () => { if (!document.hidden && Date.now() - ultima > 4000) enviar(); });
    window.addEventListener("online", enviar); setInterval(() => { if (!document.hidden) enviar(); }, 60000);
    window.addEventListener("beforeunload", e => { if (cola.length) { e.preventDefault(); e.returnValue = ""; } });
    if (sesion) enviar();
  }

  window.AlquilerDatos = {
    DEMO, id, iniciar, hacer, entrar, conPase, salir, foto, firma, verMinis, verFoto, refrescar: enviar, mini: k => minis[k],
    get st() { return vista; }, get hoy() { return hoy; }, get dentro() { return !!sesion; }, get info() { return info; }, get zumi() { return info.zumi && sesion ? sesion : ""; }, get fallo() { return fallo; }, get pendientes() { return cola.length; }, get movil() { return movil; }, get cargado() { return DEMO || !!rev || !!ultima; },
    enviandose: k => cola.some(o => o.reserva === k || o.id === k),
    enlace: (reserva, para) => DEMO ? Promise.resolve({ url: location.origin + location.pathname.replace("alquiler.html", "alquiler-cliente.html") + "?demo=" + DEMO + (BP ? "&res=" + encodeURIComponent(reserva) : "") }) : P.api("alquilerEnlace", { sesion, reserva, para }),
    correo: reserva => P.api("alquilerCorreo", { sesion, reserva }, { timeoutMs: 60000 }),
    importar: url => P.api("alquilerImportar", { sesion, url })
  };
})();
