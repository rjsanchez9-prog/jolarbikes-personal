/* Fichaje del trabajador: email + PIN una sola vez, después una sesión corta (15 min sin uso);
   entrada, pausa, reanudar, salida; resumen del día y del mes. El PIN no se guarda en la página. */
(function () {
  "use strict";
  const P = window.Portal;
  const $ = P.$;
  const estado = { email: "", sesion: "", nombre: "", hoy: [], mes: null, reloj: null, extras: {}, tipos: [], intercambios: null };

  const TIPOS = { ENTRADA: "Entrada", PAUSA: "Inicio de pausa", REANUDAR: "Fin de pausa", SALIDA: "Salida" };

  function mostrar(id) { P.$$("main > section").forEach(s => s.classList.add("oculto")); $("#" + id).classList.remove("oculto"); }

  async function entrar() {
    const email = $("#email").value.trim().toLowerCase(), pin = $("#pin").value.trim();
    const err = $("#id-error");
    if (!email || !/^\d{4}$/.test(pin)) { err.textContent = "Escribe tu email y un PIN de 4 cifras."; err.classList.remove("oculto"); return; }
    err.classList.add("oculto");
    const btn = $("#btn-entrar");
    P.ocupado(btn, true, "Comprobando");
    try {
      const r = await P.api("miJornada", { email: email, pin: pin, mes: mesActual() });
      estado.email = email; estado.sesion = r.sesion || ""; estado.nombre = r.nombre;
      if ($("#recordar").checked) P.almacen.set("email", email); else P.almacen.del("email");
      $("#pin").value = "";
      pintar(r);
      mostrar("p-fichar");
      cargarResto(r);
    } catch (e) { err.textContent = e.message; err.classList.remove("oculto"); }
    P.ocupado(btn, false);
  }

  // Lo secundario viaja en una sola petición; lo que no llegue se pide aparte.
  async function cargarResto(r) {
    const conInt = tiene("FICHAJE") && r.extras && r.extras.intercambios;
    if (!conInt) $("#int-caja").classList.add("oculto");
    let d = {};
    try { d = await P.api("misDatos", { sesion: estado.sesion, mes: $("#f-mes").value || mesActual(), anio: new Date().getFullYear() }); } catch (e) { if (!estado.sesion) return; }
    if (tiene("AUSENCIAS")) cargarAusencias(d.ausencias);
    cargarCalendario(d.calendario);
    if (tiene("FICHAJE")) cargarSolicitudes(d.correcciones);
    if (conInt) cargarIntercambios(d.intercambios);
  }

  // Vuelta desde la firma: entra sin repetir el PIN si la sesión sigue viva.
  async function volver(paso) {
    const btn = $("#btn-entrar");
    P.ocupado(btn, true, "Entrando");
    estado.sesion = paso.sesion; estado.email = paso.email;
    try {
      const r = await P.api("miJornada", { sesion: paso.sesion, mes: mesActual() });
      estado.nombre = r.nombre; pintar(r); mostrar("p-fichar"); cargarResto(r);
    } catch (e) { if (estado.sesion) { estado.sesion = ""; $("#id-error").textContent = e.message; $("#id-error").classList.remove("oculto"); } }
    P.ocupado(btn, false);
  }

  // Documentos pendientes de firma: cada enlace vigente, con su botón.
  function pintarFirmas(l) {
    const n = l.reduce((s, x) => s + x.titulos.length, 0), caja = $("#firmar-caja");
    caja.classList.toggle("oculto", !n); if (!n) return;
    $("#firmar-titulo").textContent = n === 1 ? "Tienes 1 documento por firmar" : "Tienes " + n + " documentos por firmar";
    const ul = $("#firmar-lista"), bs = $("#firmar-botones"); ul.innerHTML = ""; bs.innerHTML = "";
    l.forEach(x => x.titulos.forEach(t => ul.appendChild(P.el("li", { text: t }))));
    l.forEach((x, i) => bs.appendChild(P.el("button", { class: "btn grande", type: "button", text: l.length === 1 ? "Leer y firmar" : "Leer y firmar (envío " + (i + 1) + ")", onclick: () => {
      P.pasoFichar.guardar(estado.sesion, estado.email);
      const q = P.consultaEnlace();
      location.href = "firmar.html" + (q ? q + "&" : "?") + "t=" + encodeURIComponent(x.token) + (window.DEMO_Q ? "&" + window.DEMO_Q : "");
    } })));
  }

  /** Cómo se abren la tienda y el alquiler desde aquí: en un equipo autorizado, siempre; en el móvil de cada uno, mientras trabaja. */
  function puertaTienda(movil, pagina) {
    const demo = !!window.DEMO_Q, adm = (P.almacen.get("adminSesion", null) || {}).hasta > Date.now(), propio = !!movil && !adm && !P.almacen.get("tiendaDispositivo", ""), q = demo ? "?" + window.DEMO_Q : P.consultaEnlace();
    return { demo, adm, propio, abre: !propio || movil.abierta, url: pagina + q + (propio && !demo ? (q ? "&" : "?") + "turno=1" : "") };
  }
  // Las tareas de alquiler de esta persona. Sin nombres de clientes: esta pantalla puede quedarse abierta en su móvil.
  async function pintarAlquiler(entra, movil) {
    $("#alq-caja").classList.toggle("oculto", !entra); if (!entra) return;
    const p = puertaTienda(movil, "alquiler.html"), url = p.url + (p.demo && !window.BPDemo ? "&como=equipo" : ""), t = $("#alq-texto"), ul = $("#alq-lista"), b = $("#btn-alquiler"), pasa = () => { if (p.propio) P.pasoFichar.guardar(estado.sesion, estado.email); };
    b.href = url; b.onclick = pasa; b.classList.toggle("oculto", !p.abre); const pie = p.abre ? "" : " " + movil.motivo.replace(/a la tienda/g, "al alquiler"); if (!ul.children.length) t.textContent = "Mirando tus tareas." + pie;
    try {
      const d = await P.api("miAlquiler", { sesion: estado.sesion }), man = d.tareas.filter(x => x.t === "MANANA").length, ya = d.total - man, corto = k => P.fechaDeClave(k).toLocaleDateString("es-ES", { day: "numeric", month: "short" });
      const QUE = { SALE: "Entregar", VUELVE: "Recoger", CERRAR: "Cerrar", MANANA: "Preparar para mañana" }, PASO = { firma: "contrato", fianza: "fianza", cobro: "cobro", fotos: "fotos de salida", fotosVuelta: "fotos de vuelta", devolverFianza: "devolver la fianza" };
      t.textContent = (ya ? "Tienes " + ya + (ya === 1 ? " tarea" : " tareas") + " de alquiler." : "No tienes nada pendiente hoy.") + pie; ul.innerHTML = "";
      d.tareas.forEach(x => {
        const cu = x.t === "MANANA" || x.t === "CERRAR" ? "" : x.tarde ? (x.t === "SALE" ? "Era el " + corto(x.d) : "Tenía que volver el " + corto(x.h)) : "Hoy", dentro = [P.el("strong", { text: (QUE[x.t] || "") + ": " + x.bici })];
        const mas = [cu, x.sitio ? "En " + x.sitio : "", x.falta.length ? "Falta: " + x.falta.map(k => PASO[k] || k).join(", ") : x.t === "VUELVE" ? "" : "Todo listo"].filter(Boolean).join(". "); if (mas) dentro.push(P.el("small", { class: x.tarde ? "tarde" : "", text: mas }));
        ul.appendChild(P.el("li", {}, [p.abre ? P.el("a", { href: url + "#r/" + x.id, onclick: pasa }, dentro) : P.el("div", {}, dentro)]));
      });
      if (d.total > d.tareas.length) ul.appendChild(P.el("li", { text: "Y " + (d.total - d.tareas.length) + " más." }));
    } catch (e) { ul.innerHTML = ""; t.textContent = "No se han podido leer tus tareas." + pie; }
  }

  // Tareas que mandan gerencia o la persona responsable de la tienda. Se marcan aunque no se haya fichado.
  async function pintarTareas(hay) {
    const caja = $("#tar-caja"); caja.classList.toggle("oculto", !hay); if (!hay) return;
    if (!$("#tar-lista").children.length) $("#tar-texto").textContent = "Mirando tus tareas.";
    try { dibujarTareas(await P.api("misTareas", { sesion: estado.sesion })); } catch (e) { $("#tar-lista").innerHTML = ""; $("#tar-texto").textContent = "No se han podido leer tus tareas."; }
  }
  function dibujarTareas(d) {
    const ul = $("#tar-lista"), quedan = d.tareas.filter(x => !x.hecho).length, corto = k => P.fechaDeClave(k).toLocaleDateString("es-ES", { day: "numeric", month: "long" });
    $("#tar-texto").textContent = quedan ? "Tienes " + quedan + (quedan === 1 ? " tarea pendiente." : " tareas pendientes.") : "No tienes tareas pendientes."; ul.innerHTML = "";
    const marcar = async (b, x, hecho, nota) => { P.ocupado(b, true, ""); try { dibujarTareas(await P.api("marcarTarea", { sesion: estado.sesion, id: x.id, hecho, nota })); P.toast(hecho ? "Tarea hecha." : "La tarea vuelve a estar pendiente."); } catch (e) { P.ocupado(b, false); P.toast(e.message, 6000); } };
    d.tareas.forEach(x => {
      const cuando = x.hecho ? "Hecha" : x.limite ? (x.tarde ? "Era para el " + corto(x.limite) : x.limite === d.hoy ? "Para hoy" : "Para el " + corto(x.limite)) : "", linea = [x.urgente && !x.hecho ? "Urgente" : "", cuando, "De " + x.por, x.bastaUna && !x.hecho ? "Basta con que la haga una persona" : ""].filter(Boolean).join(". ") + ".";
      const nota = P.el("input", { type: "text", maxlength: "400", class: "oculto", placeholder: "Escribe la nota", "aria-label": "Nota para " + x.titulo }), otra = P.el("button", { type: "button", class: "btn secundario peq", text: "Añadir nota", onclick: () => { nota.classList.remove("oculto"); otra.remove(); nota.focus(); } });
      const bot = P.el("button", { type: "button", class: "btn peq" + (x.hecho ? " secundario" : ""), text: x.hecho ? "Deshacer" : "Marcar como hecha", "aria-label": (x.hecho ? "Deshacer: " : "Marcar como hecha: ") + x.titulo, onclick: () => marcar(bot, x, !x.hecho, nota.value.trim()) });
      ul.appendChild(P.el("li", {}, [P.el("div", {}, [P.el("strong", { text: x.titulo }), P.el("small", { class: x.tarde || (x.urgente && !x.hecho) ? "tarde" : "", text: linea }), x.texto && !x.hecho ? P.el("p", { class: "tar-detalle", text: x.texto }) : null, x.hecho && x.nota ? P.el("p", { class: "tar-detalle", text: "Nota: " + x.nota }) : null, x.hecho ? null : nota, P.el("div", { class: "fila compacta" }, x.hecho ? [bot] : [bot, otra])].filter(Boolean))]));
    });
  }

  // Quien trabaja en la tienda ve cuánto tiene pendiente allí. Solo números: este móvil puede ser suyo.
  async function pintarTienda(entra, movil) {
    $("#tienda-caja").classList.toggle("oculto", !entra); if (!entra) return;
    // En un equipo de la tienda se entra como siempre. En el móvil de cada uno, solo mientras trabaja: lo decide el servidor.
    const { propio, abre, adm, demo, url } = puertaTienda(movil, "tienda.html");
    [["#btn-tienda", ""], ["#btn-tienda-foto", "#fotos"]].forEach(x => { const b = $(x[0]); b.href = url + x[1]; b.classList.toggle("oculto", !abre || (x[1] && !propio && !(movil && adm))); b.onclick = () => { if (propio) P.pasoFichar.guardar(estado.sesion, estado.email); }; });
    const t = $("#tienda-texto"), quedan = propio ? sinSubir() : 0, malas = propio ? Number(P.almacen.get("tiendaFotosMal", 0)) || 0 : 0, pie = !propio ? " Se abre en los equipos autorizados, con tu mismo correo y PIN." : (abre ? " Se cierra al fichar la pausa o la salida, y 45 minutos después de tu horario." : " " + movil.motivo) + (quedan ? " Tienes " + quedan + (quedan === 1 ? " foto o cambio" : " fotos o cambios") + " por subir: " + (abre ? "abre el gestor para que se suban." : "se suben cuando vuelvas a trabajar y abras el gestor.") : "") + (malas ? " " + (malas === 1 ? "Hay 1 foto que no se puede subir" : "Hay " + malas + " fotos que no se pueden subir") + ": abre el gestor y toca el aviso de arriba." : ""); t.textContent = "Reparaciones, pedidos y cobros." + pie;
    try {
      const d = await P.api("miTienda", { sesion: estado.sesion });
      const n = (x, uno, varios) => x + " " + (x === 1 ? uno : varios);
      t.textContent = (d.tocan ? "Tienes " + n(d.tocan, "cosa", "cosas") + " por hacer" + (d.urgentes ? ", " + n(d.urgentes, "atrasada", "atrasadas") : "") + "." : "No tienes nada pendiente.") + (d.citasHoy ? " Hoy " + (d.citasHoy === 1 ? "hay 1 cita" : "hay " + d.citasHoy + " citas") + " de taller." : "") + pie;
    } catch (e) {}
  }

  const diaLargo = k => P.fechaDeClave(k).toLocaleDateString("es-ES", { weekday: "long", day: "numeric", month: "long" }).replace(",", "");
  // Un día sin salida: se cerró solo a las 23:59 y falta el horario de verdad.
  function pintarOlvido() {
    const o = estado.olvido, caja = $("#olvido-caja"); caja.classList.toggle("oculto", !o);
    if (!o || caja.dataset.dia === o.fecha + o.cierreId + o.rechazo) return;
    caja.dataset.dia = o.fecha + o.cierreId + o.rechazo;
    const ayer = new Date(); ayer.setDate(ayer.getDate() - 1);
    $("#olvido-titulo").textContent = (o.fecha === P.claveDia(ayer) ? "Ayer" : "El " + diaLargo(o.fecha)) + " no fichaste la salida";
    $("#olvido-texto").textContent = "La jornada del " + diaLargo(o.fecha) + " se cerró sola a las 23:59. " + (o.propuesta.salida ? "Según tu horario, te proponemos estas horas. Cámbialas si no fueron así." : "Dinos a qué hora saliste.");
    $("#olvido-rechazo").textContent = "Administración no validó lo que enviaste: " + o.rechazo; $("#olvido-rechazo").classList.toggle("oculto", !o.rechazo);
    const ul = $("#olvido-marcas"); ul.innerHTML = "";
    ul.appendChild(P.el("li", { text: "Lo que fichaste: " + o.marcas.map(m => (TIPOS[m.tipo] || m.tipo).toLowerCase() + " " + m.hora).join(", ") + "." }));
    if (o.horario) ul.appendChild(P.el("li", { text: "Tu horario de ese día: " + o.horario + "." }));
    [["desde", !o.enPausa, o.propuesta.pausaDesde], ["hasta", !o.enPausa, o.propuesta.pausaHasta], ["vuelta", o.enPausa, o.propuesta.vuelta]].forEach(x => { $("#olvido-c-" + x[0]).classList.toggle("oculto", !x[1]); $("#olvido-" + x[0]).value = x[2] || ""; });
    $("#olvido-salida").value = o.propuesta.salida || ""; $("#olvido-nota").value = "";
    $("#olvido-ayuda").textContent = (o.enPausa ? "Si no volviste de la pausa, deja esa hora en blanco y pon como salida la hora de la pausa." : "Si no hubo pausa, deja esas dos horas en blanco.") + " Si saliste pasada la medianoche, pon 23:59 y dilo en el comentario. Administración lo revisa y te avisa.";
    $("#olvido-error").classList.add("oculto");
  }
  async function enviarOlvido(btn) {
    const err = $("#olvido-error"), v = id => $("#olvido-" + id).value; err.classList.add("oculto");
    P.ocupado(btn, true, "Enviando");
    try {
      const r = await P.api("indicarHorario", { sesion: estado.sesion, fecha: estado.olvido.fecha, salida: v("salida"), pausaDesde: v("desde"), pausaHasta: v("hasta"), vuelta: v("vuelta"), nota: v("nota").trim() });
      P.toast("Horario enviado a administración." + (r.olvido ? "" : " Ya puedes fichar."), 5000);
      pintar(await P.api("miJornada", { sesion: estado.sesion, mes: $("#f-mes").value || mesActual() })); cargarSolicitudes();
    } catch (e) { err.textContent = e.message; err.classList.remove("oculto"); }
    P.ocupado(btn, false);
  }

  /** Pregunta antes de fichar si queda algo de la tienda por subir. Devuelve true si se ficha ya. */
  function preguntaSubir(n) {
    return new Promise(ok => {
      const que = n === 1 ? "1 foto o cambio" : n + " fotos o cambios", movil = estado.tiendaMovil, p = puertaTienda(movil, "tienda.html"), puede = p.propio && p.abre && !p.demo;
      const fin = v => { d.close(); d.remove(); ok(v); }, b = (texto, clase, f) => P.el("button", { type: "button", class: "btn " + clase, text: texto, onclick: f });
      const d = P.el("dialog", { "aria-labelledby": "subir-t", style: "max-width:400px;width:calc(100% - 40px);border:0;border-radius:16px;padding:22px" }, [
        P.el("h2", { id: "subir-t", text: "Falta por subir " + que + " de la tienda", style: "margin-top:0" }),
        P.el("p", { text: (puede ? "Tarda unos segundos y vuelves aquí para fichar." : "Se subirá cuando vuelvas a trabajar y abras el gestor.") + " Puedes fichar sin subirlo: no se pierde, se queda guardado en este móvil." }),
        P.el("div", { style: "display:grid;gap:10px" }, [
          puede ? b("Subir ahora", "", () => { P.pasoFichar.guardar(estado.sesion, estado.email); location.href = p.url + "&subir=1"; }) : null,
          b("Fichar sin subir", puede ? "secundario" : "", () => fin(true)), b("Cancelar", "secundario", () => fin(false))].filter(Boolean))]);
      d.addEventListener("cancel", e => { e.preventDefault(); fin(false); });
      document.body.appendChild(d); d.showModal();
    });
  }
  const sinSubir = () => Number(P.almacen.get("tiendaSinSubir", 0)) || 0;

  /** Para el asistente (zumi.js): quién está dentro y si la empresa lo tiene encendido. */
  function avisarSesion() { document.dispatchEvent(new CustomEvent("zuuma:sesion", { detail: { sesion: estado.sesion, zumi: !!estado.zumi } })); }
  document.addEventListener("zuuma:refrescar", async () => {
    if (!estado.sesion) return;
    try { const r = await P.api("miJornada", { sesion: estado.sesion, mes: $("#f-mes").value || mesActual() }); if (estado.sesion) { pintar(r); cargarResto(r); } } catch (e) {}
  });

  function cerrarSesion(aviso) {
    estado.sesion = ""; clearInterval(estado.reloj); avisarSesion();
    P.$$("#p-fichar .btn").forEach(b => P.ocupado(b, false));
    const err = $("#id-error");
    if (aviso) { err.textContent = aviso; err.classList.remove("oculto"); } else err.classList.add("oculto");
    mostrar("p-identificar"); $("#pin").focus();
  }

  function mesActual() { const d = new Date(); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0"); }

  function situacion(hoy) {
    // Devuelve el estado actual a partir de los registros del día (ordenados por hora).
    let s = "SIN_FICHAR";
    hoy.forEach(r => {
      if (r.tipo === "ENTRADA") s = "TRABAJANDO";
      else if (r.tipo === "PAUSA") s = "EN_PAUSA";
      else if (r.tipo === "REANUDAR") s = "TRABAJANDO";
      else if (r.tipo === "SALIDA") s = "CERRADA";
    });
    return s;
  }

  function minutosHoy(hoy) {
    let total = 0, inicio = null;
    hoy.forEach(r => {
      const t = new Date(r.hora).getTime();
      if (r.tipo === "ENTRADA" || r.tipo === "REANUDAR") inicio = t;
      else if ((r.tipo === "PAUSA" || r.tipo === "SALIDA") && inicio !== null) { total += (t - inicio) / 60000; inicio = null; }
    });
    if (inicio !== null) total += (Date.now() - inicio) / 60000;
    return total;
  }

  // 2.6.0: solo lo que la empresa tiene contratado (sin lista, todo).
  function tiene(m) { return !Array.isArray(estado.modulos) || estado.modulos.includes(m); }
  function aplicarModulos() {
    ["olvido-caja", "fichar-caja", "hoy-caja", "mes-caja", "corr-caja", "sol-caja", "conf-caja", "f-proximos-caja"].forEach(id => { const n = document.getElementById(id); if (n) n.classList.toggle("sin-modulo", !tiene("FICHAJE")); });
    const a = document.getElementById("aus-caja"); if (a) a.classList.toggle("sin-modulo", !tiene("AUSENCIAS"));
  }
  function pintar(r) {
    if (Array.isArray(r.modulos)) estado.modulos = r.modulos;
    if (r.zumi !== undefined) estado.zumi = !!r.zumi;
    avisarSesion();
    aplicarModulos();
    estado.hoy = r.hoy || [];
    estado.mes = r.mes || null;
    estado.extras = r.extras || {};
    if (Array.isArray(r.porFirmar)) pintarFirmas(r.porFirmar);
    if (r.olvido !== undefined) estado.olvido = r.olvido;
    pintarOlvido();
    if (r.conTareas !== undefined) pintarTareas(!!r.conTareas && tiene("FICHAJE"));
    if (r.tienda !== undefined) { estado.tiendaMovil = r.tiendaMovil; pintarTienda(!!r.tienda, r.tiendaMovil); pintarAlquiler(!!r.alquiler, r.tiendaMovil); estado.verAlquiler = () => pintarAlquiler(!!r.alquiler, r.tiendaMovil); }
    if (!estado.oyeAlquiler) { estado.oyeAlquiler = 1; document.addEventListener("zuuma:alquiler", () => { if (estado.sesion && estado.verAlquiler) estado.verAlquiler(); }); }
    pintarExtras();
    document.querySelectorAll("[data-ir]").forEach(b => { const c = document.getElementById(b.dataset.ir); b.classList.toggle("oculto", c.classList.contains("oculto") || c.classList.contains("sin-modulo")); });
    $("#f-nombre").textContent = r.nombre;
    $("#f-fecha").textContent = P.fechaLarga(new Date());
    const s = situacion(estado.hoy);
    const textos = { SIN_FICHAR: "Todavía no has fichado hoy", TRABAJANDO: "Trabajando", EN_PAUSA: "En pausa", CERRADA: "Jornada cerrada" };
    $("#f-estado").textContent = textos[s];
    const botones = $("#f-botones"); botones.innerHTML = "";
    const def = {
      SIN_FICHAR: [["ENTRADA", "Entrada", "ok"]],
      TRABAJANDO: [["PAUSA", "Pausa", "aviso"], ["SALIDA", "Salida", ""]],
      EN_PAUSA: [["REANUDAR", "Reanudar", "ok"], ["SALIDA", "Salida", ""]],
      CERRADA: [["ENTRADA", "Nueva entrada", "ok"]]
    }[s];
    def.forEach(([tipo, texto, clase]) => botones.appendChild(P.el("button", { class: "btn " + clase, text: texto, onclick: e => fichar(tipo, e.currentTarget) })));
    // Antes de una entrada nueva hay que decir a qué hora se salió el día que quedó abierto.
    const falta = estado.olvido && (s === "SIN_FICHAR" || s === "CERRADA");
    if (falta) { botones.innerHTML = ""; $("#f-aviso").textContent = "Indica arriba tu horario del " + diaLargo(estado.olvido.fecha) + " y podrás fichar la entrada."; $("#f-aviso").classList.remove("oculto"); }
    else if (s === "CERRADA") { $("#f-aviso").textContent = "Si vuelves a trabajar hoy, registra una nueva entrada. Para la parada del mediodía usa Pausa y Reanudar, no Salida."; $("#f-aviso").classList.remove("oculto"); }
    else $("#f-aviso").classList.add("oculto");

    const tb = $("#f-hoy"); tb.innerHTML = "";
    estado.hoy.forEach(reg => tb.appendChild(P.el("tr", {}, [
      P.el("td", { text: P.horaCorta(reg.hora) }),
      P.el("td", { text: TIPOS[reg.tipo] || reg.tipo }),
      P.el("td", { text: reg.origen === "ADMIN" ? "Corrección de administración" : "Tú" })
    ])));
    if (!estado.hoy.length) tb.appendChild(P.el("tr", {}, [P.el("td", { colspan: 3, class: "peq", text: "Sin registros hoy." })]));
    actualizarReloj();
    clearInterval(estado.reloj);
    estado.reloj = setInterval(actualizarReloj, 30000);
    pintarMes();
  }

  function actualizarReloj() {
    const min = minutosHoy(estado.hoy);
    $("#f-reloj").textContent = P.minutosATexto(min);
    $("#f-hoy-total").textContent = "Tiempo trabajado hoy: " + P.minutosATexto(min) + ".";
  }

  function pintarExtras() {
    const x = estado.extras || {};
    const h = x.horarioHoy || {};
    $("#f-horario").textContent = h.ausencia ? "Hoy: " + h.ausencia + "." : h.festivo ? "Hoy es festivo: " + h.festivo + "." : h.texto ? "Tu horario de hoy: " + h.texto + "." : h.libre ? "Hoy no tienes horario de trabajo." : "";
    const g = $("#f-geo");
    if (x.geolocalizacion === "OPCIONAL" || x.geolocalizacion === "OBLIGATORIA") { g.textContent = x.geolocalizacion === "OBLIGATORIA" ? "Para fichar hay que permitir la ubicación y estar cerca de tu centro; si el fichaje se rechaza por distancia, espera a que el móvil afine y vuelve a intentarlo. Solo se guarda la ubicación en el momento de fichar, no se sigue en ningún otro momento." : "Al fichar se guarda tu ubicación en ese momento, si la permites. No se sigue tu ubicación en ningún otro momento."; g.classList.remove("oculto"); }
    else g.classList.add("oculto");
    const sal = $("#f-saldo");
    if (x.verSaldo && typeof x.saldoAcumuladoMin === "number") {
      sal.innerHTML = "";
      sal.appendChild(P.el("div", { class: "kpi" }, [P.el("div", { class: "l", text: "Saldo de horas hasta ayer" }), P.el("div", { class: "v " + (x.saldoAcumuladoMin < 0 ? "neg" : "pos"), text: P.saldoATexto(x.saldoAcumuladoMin) }), P.el("div", { class: "s", text: x.saldoPeriodo === "CONTINUO" ? "Acumulado" : "Desde el 1 de enero" })]));
      sal.classList.remove("oculto");
    } else sal.classList.add("oculto");
    const ay = $("#f-saldo-ayuda");
    if (x.verSaldo && x.saldoAcumuladoMin > 0) { ay.textContent = "Si quieres librar horas a cambio de tu saldo, pídelo en Vacaciones y ausencias eligiendo Compensación de horas."; ay.classList.remove("oculto"); }
    else ay.classList.add("oculto");
    pintarConformidad(x.conformidad);
    pintarAvisos(x.avisosMovil);
    const tb = $("#f-proximos"); tb.innerHTML = "";
    (x.proximos || []).forEach(d => tb.appendChild(P.el("tr", {}, [P.el("td", { text: P.diaCorto(d.dia) }), P.el("td", { text: d.ausencia || d.festivo || d.texto || (d.sinHorario ? "Sin horario asignado" : "Libre") })])));
    $("#f-proximos-caja").classList.toggle("oculto", !(x.proximos || []).some(d => !d.sinHorario || d.ausencia || d.festivo));
  }

  // ---------- Conformidad con el registro del mes ----------
  function mesLargo(m) { return P.fechaDeClave(m + "-01").toLocaleDateString("es-ES", { month: "long", year: "numeric" }); }
  function pintarConformidad(c) {
    const caja = $("#conf-caja");
    if (!c || c.estado === "CONFORME") { caja.classList.add("oculto"); return; }
    estado.conformidad = c;
    $("#conf-titulo").textContent = "Tu registro de " + mesLargo(c.mes);
    $("#conf-texto").textContent = c.estado === "NO_CONFORME" ? "Indicaste que no estabas conforme. Cuando administración lo revise, podrás confirmarlo de nuevo." :
      c.estado === "DESACTUALIZADA" ? "Tu registro de ese mes se ha corregido después de que lo confirmaras. Revísalo y confírmalo otra vez." :
      "Revisa tu registro de ese mes (puedes verlo abajo, en Mi mes) y confirma si es correcto. Tu respuesta queda guardada con la fecha.";
    const k = $("#conf-resumen"); k.innerHTML = "";
    const kpi = (l, v, cl) => k.appendChild(P.el("div", { class: "kpi" }, [P.el("div", { class: "l", text: l }), P.el("div", { class: "v " + (cl || ""), text: v })]));
    kpi("Trabajado", P.minutosATexto(c.trabajadoMin));
    if (c.teoricoMin) kpi("Según tu horario", P.minutosATexto(c.teoricoMin));
    if (c.cubiertoMin) kpi("Ausencias justificadas", P.minutosATexto(c.cubiertoMin));
    if (c.teoricoMin && estado.extras.verSaldo !== false) kpi("Saldo del mes", P.saldoATexto(c.saldoMin), c.saldoMin < 0 ? "neg" : "pos");
    $("#conf-no-caja").classList.add("oculto");
    caja.classList.remove("oculto");
  }
  async function enviarConformidad(conforme, btn) {
    const err = $("#conf-error"); err.classList.add("oculto");
    const c = estado.conformidad; if (!c) return;
    const comentario = $("#conf-comentario").value.trim();
    if (!conforme && comentario.length < 10) { err.textContent = "Explica qué no es correcto (al menos 10 letras)."; err.classList.remove("oculto"); return; }
    P.ocupado(btn, true);
    try {
      const r = await P.api("firmarConformidad", { sesion: estado.sesion, mes: c.mes, conforme: conforme, comentario: comentario, dispositivo: navigator.userAgent.slice(0, 200) });
      $("#conf-comentario").value = "";
      P.toast(conforme ? "Gracias. Queda guardado que estás conforme con " + mesLargo(c.mes) + "." : "Enviado. Administración revisará tu registro.", 6000);
      pintarConformidad(r.conformidad && r.conformidad.estado === "CONFORME" ? null : Object.assign({}, c, r.conformidad));
    } catch (e) { err.textContent = e.message; err.classList.remove("oculto"); }
    P.ocupado(btn, false);
  }

  // ---------- Avisos en el móvil ----------
  async function pintarAvisos(permitidos) {
    const caja = $("#avisos-caja");
    if (!permitidos) { caja.classList.add("oculto"); return; }
    const activos = await P.avisosActivos();
    $("#btn-avisos").textContent = activos ? "Quitar los avisos de este dispositivo" : "Activar avisos";
    $("#avisos-texto").textContent = activos ? "Los avisos están activados en este dispositivo." : (!P.avisosSoportados() && P.esIOS() ? "En iPhone, para recibir avisos primero añade el portal a la pantalla de inicio (botón Compartir, Añadir a pantalla de inicio) y ábrelo desde ese icono." : "Recibe aquí los recordatorios para fichar y las respuestas a tus solicitudes. Solo en este dispositivo; puedes quitarlos cuando quieras.");
    caja.classList.remove("oculto");
  }
  async function cambiarAvisos(btn) {
    const err = $("#avisos-error"); err.classList.add("oculto");
    P.ocupado(btn, true);
    try {
      if (await P.avisosActivos()) { await P.desactivarAvisos(); P.toast("Avisos quitados de este dispositivo."); }
      else { await P.activarAvisos("suscribirAvisos", { sesion: estado.sesion }, "jornada.html"); P.toast("Avisos activados en este dispositivo."); }
    } catch (e) { err.textContent = e.message; err.classList.remove("oculto"); }
    P.ocupado(btn, false);
    pintarAvisos(true);
  }

  function pintarMes() {
    const m = estado.mes; const tb = $("#f-mes-tabla"); tb.innerHTML = "";
    if (!m) return;
    const todos = $("#f-mes-todos").checked && m.calendario;
    const verSaldo = estado.extras.verSaldo !== false && !m.sinHorario;
    $("#f-col-saldo").classList.toggle("oculto", !verSaldo);
    (todos ? m.calendario : (m.dias || [])).forEach(d => tb.appendChild(P.el("tr", d.incidencia ? { class: "falta" } : {}, [
      P.el("td", {}, [P.diaCorto(d.fecha), d.incidencia ? P.el("div", { class: "peq", text: d.incidencia }) : null]),
      P.el("td", { class: "peq", text: d.ausencia || d.festivo || d.tramosTeoricos || (d.flexible ? P.minutosATexto(d.teoricoMin) : "") }),
      P.el("td", { text: d.entrada ? P.horaCorta(d.entrada) : "" }),
      P.el("td", { text: d.salida ? P.horaCorta(d.salida) : "" }),
      P.el("td", { text: d.pausaMin ? P.minutosATexto(d.pausaMin) : "" }),
      P.el("td", { class: "num", text: d.registros ? P.minutosATexto(d.trabajadoMin) : "" }),
      verSaldo ? P.el("td", { class: "num " + (d.saldoMin < 0 ? "neg" : d.saldoMin > 0 ? "pos" : ""), text: d.computa && d.saldoMin ? P.saldoATexto(d.saldoMin) : "" }) : null,
      P.el("td", {}, [d.corregido ? P.el("span", { class: "chip neutro", text: "corregido" }) : null, d.ajusteMin ? P.el("span", { class: "chip neutro", text: "ajuste " + P.saldoATexto(d.ajusteMin) }) : null])
    ])));
    $("#f-mes-total").textContent = "Total del mes: " + P.minutosATexto(m.totalMin || 0) + " en " + (m.dias || []).length + ((m.dias || []).length === 1 ? " día." : " días.") + (verSaldo && m.teoricoMin ? " Según tu horario: " + P.minutosATexto(m.teoricoMin) + " (saldo del mes " + P.saldoATexto(m.saldoMin) + ")." : "") + (estado.extras.cerrado ? " Mes cerrado por administración." : "");
    pintarCalendario();
  }

  function ubicacion() {
    const modo = estado.extras.geolocalizacion;
    if (modo !== "OPCIONAL" && modo !== "OBLIGATORIA") return Promise.resolve(null);
    if (!navigator.geolocation) return Promise.resolve(null);
    // Con ubicación obligatoria se pide una posición nueva (sin caché) y se espera más, para que el móvil afine.
    const obligatoria = modo === "OBLIGATORIA";
    return new Promise(ok => navigator.geolocation.getCurrentPosition(p => ok({ lat: p.coords.latitude, lon: p.coords.longitude, precision: p.coords.accuracy }), () => ok(null), { enableHighAccuracy: true, timeout: obligatoria ? 15000 : 10000, maximumAge: obligatoria ? 0 : 60000 }));
  }

  // ---------- Vacaciones y ausencias ----------
  const ESTADOS_AUS = { SOLICITADA: ["Pendiente", "aviso"], APROBADA: ["Aprobada", "ok"], RECHAZADA: ["Rechazada", "error"], ANULADA: ["Anulada", "neutro"] };
  function textoFechas(a) { return a.horaDesde ? P.fechaCorta(P.fechaDeClave(a.desde)) + " de " + a.horaDesde + " a " + a.horaHasta : a.desde === a.hasta ? P.fechaCorta(P.fechaDeClave(a.desde)) : P.fechaCorta(P.fechaDeClave(a.desde)) + " al " + P.fechaCorta(P.fechaDeClave(a.hasta)) + (a.dias ? " (" + a.dias + " d)" : ""); }
  async function cargarAusencias(datos) {
    try {
      const r = datos || await P.api("misAusencias", { sesion: estado.sesion, anio: new Date().getFullYear() });
      estado.tipos = r.tipos || [];
      const v = r.vacaciones || {};
      const kp = $("#aus-vac"); kp.innerHTML = "";
      [["Vacaciones " + v.anio, v.total + " días", (v.tipo === "LABORABLES" ? "laborables" : "naturales") + (v.arrastre ? " · " + v.arrastre + " del año anterior" : "")], ["Disfrutadas", v.disfrutados + " días", ""], ["Pedidas sin aprobar", v.solicitados + " días", ""], ["Te quedan", v.pendientes + " días", ""]]
        .forEach(k => kp.appendChild(P.el("div", { class: "kpi" }, [P.el("div", { class: "l", text: k[0] }), P.el("div", { class: "v", text: k[1] }), k[2] ? P.el("div", { class: "s", text: k[2] }) : null])));
      const sel = $("#aus-tipo"); const actual = sel.value; sel.innerHTML = "";
      estado.tipos.forEach(t => sel.appendChild(P.el("option", { value: t.id, text: t.nombre })));
      if (actual) sel.value = actual;
      tipoCambiado();
      const tb = $("#aus-lista"); tb.innerHTML = "";
      (r.ausencias || []).forEach(a => {
        const e = ESTADOS_AUS[a.estado] || [a.estado, "neutro"];
        tb.appendChild(P.el("tr", {}, [P.el("td", { text: a.tipo }), P.el("td", { text: textoFechas(a) }), P.el("td", {}, [P.el("span", { class: "chip " + e[1], text: e[0] }), a.respuesta ? P.el("div", { class: "peq", text: a.respuesta }) : null]),
          P.el("td", {}, [a.estado === "SOLICITADA" ? P.el("button", { class: "btn secundario peq", text: "Anular", onclick: ev => anularAusencia(a.id, ev.currentTarget) }) : null])]));
      });
      if (!tb.children.length) tb.appendChild(P.el("tr", {}, [P.el("td", { colspan: 4, class: "peq", text: "No tienes ausencias registradas." })]));
    } catch (e) { $("#aus-vac").innerHTML = "<p class='peq'>" + P.esc(e.message) + "</p>"; }
  }
  function tipoCambiado() {
    const t = estado.tipos.find(x => x.id === $("#aus-tipo").value) || {};
    $("#aus-horas").classList.toggle("oculto", !t.porHoras);
    $("#aus-tipo-ayuda").textContent = [t.validacion === false ? "Se registra directamente, sin aprobación." : "Lo revisa administración.", t.diasReferencia ? "Referencia legal: " + t.diasReferencia + " día(s); revisa tu convenio." : "", t.justificante ? "Adjunta el justificante." : "", t.porHoras ? "Si es solo una parte del día, indica las horas." : ""].filter(Boolean).join(" ");
  }
  async function enviarAusencia(btn) {
    const err = $("#aus-error"); err.classList.add("oculto");
    const d = { sesion: estado.sesion, tipoId: $("#aus-tipo").value, desde: $("#aus-desde").value, hasta: $("#aus-hasta").value || $("#aus-desde").value, nota: $("#aus-nota").value.trim() };
    if (!$("#aus-horas").classList.contains("oculto") && $("#aus-hd").value && $("#aus-hh").value) { d.horaDesde = $("#aus-hd").value; d.horaHasta = $("#aus-hh").value; d.hasta = d.desde; }
    if (!d.tipoId || !d.desde) { err.textContent = "Elige el tipo y las fechas."; err.classList.remove("oculto"); return; }
    P.ocupado(btn, true, "Enviando");
    try {
      d.justificante = await P.leerArchivoBase64($("#aus-just").files[0], 5);
      const r = await P.api("solicitarAusencia", d);
      P.toast(r.ausencia.estado === "APROBADA" ? "Ausencia registrada." : "Solicitud enviada. Te avisaremos por correo.", 6000);
      ["#aus-nota", "#aus-just", "#aus-hd", "#aus-hh"].forEach(s => { $(s).value = ""; });
      $("#aus-form-caja").open = false;
      await cargarAusencias();
    } catch (e) { err.textContent = e.message; err.classList.remove("oculto"); }
    P.ocupado(btn, false);
  }
  async function anularAusencia(id, btn) {
    if (!confirm("¿Anular esta solicitud?")) return;
    P.ocupado(btn, true, "");
    try { await P.api("anularMiAusencia", { sesion: estado.sesion, id: id }); P.toast("Solicitud anulada."); await cargarAusencias(); } catch (e) { P.toast(e.message, 6000); P.ocupado(btn, false); }
  }

  // ---------- Intercambios de turno ----------
  const ESTADOS_INT = { PROPUESTO: "Esperando respuesta", ACEPTADO: "Aceptado, falta validar", VALIDADO: "Validado", RECHAZADO: "No validado", RECHAZADO_COMPANERO: "Rechazado" };
  async function cargarIntercambios(datos) {
    try {
      const r = datos || await P.api("misIntercambios", { sesion: estado.sesion });
      $("#int-caja").classList.toggle("oculto", !r.activos);
      const sel = $("#int-comp"); sel.innerHTML = "";
      (r.companeros || []).forEach(c => sel.appendChild(P.el("option", { value: c.id, text: c.nombre })));
      const tb = $("#int-lista"); tb.innerHTML = "";
      (r.lista || []).forEach(x => {
        const recibido = x.companeroId === r.yo;
        tb.appendChild(P.el("tr", {}, [P.el("td", { text: recibido ? x.solicitante + " te propone" : "Con " + x.companero }), P.el("td", { text: x.diaSolicitante === x.diaCompanero ? P.diaCorto(x.diaSolicitante) : P.diaCorto(x.diaSolicitante) + " por " + P.diaCorto(x.diaCompanero) }),
          P.el("td", {}, [recibido && x.estado === "PROPUESTO" ? P.el("span", {}, [P.el("button", { class: "btn ok peq", text: "Aceptar", onclick: ev => responderIntercambio(x.id, true, ev.currentTarget) }), " ", P.el("button", { class: "btn secundario peq", text: "Rechazar", onclick: ev => responderIntercambio(x.id, false, ev.currentTarget) })]) : P.el("span", { class: "chip neutro", text: ESTADOS_INT[x.estado] || x.estado })])]));
      });
    } catch (e) { $("#int-caja").classList.add("oculto"); }
  }
  async function proponerIntercambio(btn) {
    const err = $("#int-error"); err.classList.add("oculto");
    const d = { sesion: estado.sesion, companeroId: $("#int-comp").value, diaSolicitante: $("#int-mio").value, diaCompanero: $("#int-suyo").value || $("#int-mio").value, motivo: $("#int-motivo").value.trim() };
    if (!d.companeroId || !d.diaSolicitante) { err.textContent = "Elige con quién y qué día."; err.classList.remove("oculto"); return; }
    P.ocupado(btn, true, "Enviando");
    try { await P.api("proponerIntercambio", d); P.toast("Propuesta enviada."); $("#int-motivo").value = ""; await cargarIntercambios(); } catch (e) { err.textContent = e.message; err.classList.remove("oculto"); }
    P.ocupado(btn, false);
  }
  async function responderIntercambio(id, acepta, btn) {
    P.ocupado(btn, true, "");
    try { await P.api("responderIntercambio", { sesion: estado.sesion, id: id, acepta: acepta }); P.toast(acepta ? "Aceptado. Ahora lo valida administración." : "Propuesta rechazada."); await cargarIntercambios(); } catch (e) { P.toast(e.message, 6000); P.ocupado(btn, false); }
  }

  async function fichar(tipo, btn) {
    if ((tipo === "PAUSA" || tipo === "SALIDA") && sinSubir() && !await preguntaSubir(sinSubir())) return;
    P.ocupado(btn, true, "Registrando");
    try {
      const geo = await ubicacion();
      if (!geo && estado.extras.geolocalizacion === "OBLIGATORIA") throw new Error("Para fichar hay que permitir la ubicación. Actívala en el navegador y vuelve a intentarlo.");
      const r = await P.api("fichar", { sesion: estado.sesion, tipo: tipo, mes: mesActual(), dispositivo: navigator.userAgent, geo: geo });
      P.toast(TIPOS[tipo] + " registrada a las " + P.horaCorta(r.hora) + ".");
      pintar(r);
    } catch (e) {
      P.toast(e.message, 6000); P.ocupado(btn, false);
      // Página abierta desde ayer: se vuelve a leer para enseñar lo que falta.
      if (/no fichaste la salida|Ahora no puedes registrar/.test(e.message)) try { pintar(await P.api("miJornada", { sesion: estado.sesion, mes: mesActual() })); $("#olvido-caja").scrollIntoView({ block: "nearest" }); } catch (x) {}
    }
  }

  async function cambiarMes() {
    const mes = $("#f-mes").value;
    if (!mes) return;
    try {
      const r = await P.api("miJornada", { sesion: estado.sesion, mes: mes });
      estado.mes = r.mes; if (r.extras) estado.extras = r.extras; pintarMes();
      cargarCalendario();
    } catch (e) { P.toast(e.message, 6000); }
  }

  async function olvide(btn) {
    const email = $("#email").value.trim().toLowerCase();
    const err = $("#id-error");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { err.textContent = "Escribe primero tu email."; err.classList.remove("oculto"); $("#email").focus(); return; }
    err.classList.add("oculto");
    P.ocupado(btn, true, "Enviando");
    try {
      const r = await P.api("olvidePin", { email: email });
      const ok = $("#olvide-ok"); ok.textContent = r.mensaje; ok.classList.remove("oculto");
    } catch (e) { err.textContent = e.message; err.classList.remove("oculto"); }
    P.ocupado(btn, false);
  }

  async function corregir(btn) {
    const fecha = $("#c-fecha").value, texto = $("#c-texto").value.trim();
    const err = $("#c-error");
    if (!fecha || texto.length < 5) { err.textContent = "Indica el día y explica qué hay que corregir."; err.classList.remove("oculto"); return; }
    err.classList.add("oculto");
    P.ocupado(btn, true, "Enviando");
    try {
      await P.api("solicitarCorreccion", { sesion: estado.sesion, fecha: fecha, texto: texto });
      $("#c-texto").value = "";
      P.toast("Solicitud enviada. Recibirás un acuse por email.", 6000);
      cargarSolicitudes();
    } catch (e) { err.textContent = e.message; err.classList.remove("oculto"); }
    P.ocupado(btn, false);
  }

  // ---------- Mi calendario ----------
  const DIAS_SEM = ["L", "M", "X", "J", "V", "S", "D"];
  const hoyClave = () => P.claveDia(new Date());
  async function cargarCalendario(datos) {
    const mes = $("#f-mes").value || mesActual();
    try { estado.cal = datos || await P.api("miCalendario", { sesion: estado.sesion, mes: mes }); } catch (e) { estado.cal = null; }
    pintarCalendario();
  }
  function solicitadaEn(k) { return ((estado.cal && estado.cal.solicitadas) || []).find(a => a.desde <= k && a.hasta >= k); }
  function pintarCalendario() {
    const m = estado.mes, caja = $("#cal-rejilla");
    if (!caja) return;
    caja.innerHTML = "";
    if (!m || !m.calendario || !m.calendario.length) return;
    DIAS_SEM.forEach(d => caja.appendChild(P.el("div", { class: "cal-cab", role: "columnheader", text: d })));
    const primero = P.fechaDeClave(m.calendario[0].fecha);
    for (let i = 0; i < (primero.getDay() + 6) % 7; i++) caja.appendChild(P.el("div", { class: "cal-vacia" }));
    const hoy = hoyClave(), comp = (estado.cal && estado.cal.companeros) || {};
    let hayComp = false;
    m.calendario.forEach(d => {
      const sol = solicitadaEn(d.fecha), libre = !d.teoricoMin && !d.festivo && !d.ausencia && !d.registros;
      const clases = ["cal-celda"];
      if (libre) clases.push("libre"); if (d.festivo) clases.push("festivo"); if (d.ausencia) clases.push("ausencia"); if (sol) clases.push("solicitada");
      if (d.registros) clases.push("fichado"); if (d.incidencia) clases.push("incidencia"); if (d.fecha === hoy) clases.push("hoy"); if (d.fecha > hoy) clases.push("futura");
      const texto = d.ausencia || d.festivo || (sol ? sol.tipo + " (pendiente)" : "") || d.tramosTeoricos || (libre ? "Libre" : "");
      const nombres = comp[d.fecha] || [];
      if (nombres.length) hayComp = true;
      const etiqueta = P.diaCorto(d.fecha) + ": " + [texto, d.registros ? "fichado " + P.minutosATexto(d.trabajadoMin) : "", d.incidencia, nombres.length ? "ausentes de tu centro: " + nombres.join(", ") : ""].filter(Boolean).join(", ");
      const b = P.el("button", { type: "button", class: clases.join(" "), "aria-label": etiqueta, title: etiqueta, style: d.ausencia && d.colorAusencia ? "--c:" + d.colorAusencia : sol ? "--c:" + sol.color : null, onclick: () => abrirDia(d) }, [
        P.el("span", { class: "n", text: String(Number(d.fecha.slice(8))) }),
        P.el("span", { class: "t", text: texto }),
        P.el("span", { class: "marcas" }, [d.registros ? P.el("span", { class: "punto fichado", title: "Con fichajes" }) : null, d.incidencia ? P.el("span", { class: "punto incidencia", title: d.incidencia }) : null, nombres.length ? P.el("span", { class: "punto equipo", title: nombres.length + " ausente(s) de tu centro" }) : null])
      ]);
      caja.appendChild(b);
    });
    const ley = $("#cal-leyenda"); ley.innerHTML = "";
    [["ausencia", "Ausencia aprobada"], ["solicitada", "Pedida, sin aprobar"], ["festivo", "Festivo"], ["libre", "Libre"], ["fichado", "Con fichajes"], ["incidencia", "Con aviso"]].concat(hayComp ? [["equipo", "Compañeros ausentes"]] : [])
      .forEach(x => ley.appendChild(P.el("span", {}, [P.el("span", { class: "muestra " + x[0] }), x[1]])));
  }
  function abrirDia(d) {
    const caja = $("#cal-dia"), hoy = hoyClave();
    const sol = solicitadaEn(d.fecha), nombres = ((estado.cal && estado.cal.companeros) || {})[d.fecha] || [];
    caja.innerHTML = "";
    const filas = [["Horario", d.festivo ? "Festivo: " + d.festivo : d.tramosTeoricos || (d.flexible ? P.minutosATexto(d.teoricoMin) : "Libre")]];
    if (d.ausencia) filas.push(["Ausencia", d.ausencia]);
    if (sol) filas.push(["Pedida", sol.tipo + ", pendiente de aprobar"]);
    if (d.registros) filas.push(["Fichado", (d.entrada ? P.horaCorta(d.entrada) : "") + (d.salida ? " a " + P.horaCorta(d.salida) : "") + " · " + P.minutosATexto(d.trabajadoMin)]);
    if (d.incidencia) filas.push(["Aviso", d.incidencia]);
    if (nombres.length) filas.push(["Ausentes de tu centro", nombres.join(", ")]);
    caja.appendChild(P.el("h3", { text: P.fechaLarga(P.fechaDeClave(d.fecha)).split(" a las")[0] }));
    caja.appendChild(P.el("dl", { class: "cal-datos" }, [].concat.apply([], filas.map(f => [P.el("dt", { text: f[0] }), P.el("dd", { text: f[1] })]))));
    const acciones = P.el("div", { class: "fila" });
    acciones.appendChild(P.el("button", { type: "button", class: "btn secundario peq", text: "Pedir ausencia este día", onclick: () => { $("#aus-desde").value = d.fecha; $("#aus-hasta").value = d.fecha; $("#aus-form-caja").open = true; $("#aus-caja").scrollIntoView({ behavior: "smooth" }); $("#aus-tipo").focus(); } }));
    if (d.fecha <= hoy) acciones.appendChild(P.el("button", { type: "button", class: "btn secundario peq", text: "Corregir fichajes de este día", onclick: () => { $("#c-fecha").value = d.fecha; $("#corr-caja").scrollIntoView({ behavior: "smooth" }); cargarDiaCorreccion(); } }));
    caja.appendChild(acciones);
    caja.classList.remove("oculto");
  }

  // ---------- Corregir fichajes con horas ----------
  const CORR = { dia: null, nuevas: [], controles: [] };
  async function cargarDiaCorreccion(btn) {
    const fecha = $("#c-fecha").value, err = $("#corr-error");
    err.classList.add("oculto");
    if (!fecha) { err.textContent = "Elige el día."; err.classList.remove("oculto"); return; }
    if (btn) P.ocupado(btn, true, "Cargando");
    try { CORR.dia = await P.api("misFichajesDia", { sesion: estado.sesion, fecha: fecha }); CORR.nuevas = []; pintarCorreccion(); }
    catch (e) { err.textContent = e.message; err.classList.remove("oculto"); $("#corr-editor").innerHTML = ""; }
    if (btn) P.ocupado(btn, false);
  }
  function pintarCorreccion() {
    const d = CORR.dia, ed = $("#corr-editor");
    ed.innerHTML = ""; CORR.controles = [];
    if (!d) return;
    ed.appendChild(P.el("p", { class: "peq", text: "Horario previsto: " + (d.festivo ? "festivo (" + d.festivo + ")" : d.horario || "libre") + (d.ausencia ? " · " + d.ausencia : "") + ". Trabajado según tus fichajes: " + P.minutosATexto(d.trabajadoMin) + "." }));
    if (d.pendiente) ed.appendChild(P.el("div", { class: "aviso-caja aviso", text: "Ya tienes una solicitud pendiente para este día. Espera a que administración la resuelva." }));
    const tb = P.el("tbody");
    d.marcas.forEach(m => {
      const hora = P.el("input", { type: "time", value: m.hora, "aria-label": "Hora de " + (TIPOS[m.tipo] || m.tipo).toLowerCase() });
      const quitar = P.el("input", { type: "checkbox", "aria-label": "Quitar " + (TIPOS[m.tipo] || m.tipo).toLowerCase() + " de las " + m.hora });
      quitar.addEventListener("change", () => { hora.disabled = quitar.checked; });
      CORR.controles.push({ m, hora, quitar });
      tb.appendChild(P.el("tr", {}, [P.el("td", { text: TIPOS[m.tipo] || m.tipo }), P.el("td", {}, [hora]), P.el("td", {}, [P.el("label", { class: "check" }, [quitar, P.el("span", { text: "Quitar" })])])]));
    });
    CORR.nuevas.forEach((n, i) => tb.appendChild(P.el("tr", { class: "nueva" }, [P.el("td", { text: (TIPOS[n.tipo] || n.tipo) + " (nuevo)" }), P.el("td", { text: n.hora }), P.el("td", {}, [P.el("button", { type: "button", class: "btn secundario peq", text: "Deshacer", onclick: () => { CORR.nuevas.splice(i, 1); pintarCorreccion(); } })])])));
    if (!tb.children.length) tb.appendChild(P.el("tr", {}, [P.el("td", { colspan: 3, class: "peq", text: "No hay fichajes ese día. Añade los que faltan." })]));
    ed.appendChild(P.el("div", { class: "tabla-scroll" }, [P.el("table", { class: "tabla" }, [P.el("thead", {}, [P.el("tr", {}, [P.el("th", { text: "Fichaje" }), P.el("th", { text: "Hora" }), P.el("th", { text: "" })])]), tb])]));
    const sTipo = P.el("select", { "aria-label": "Fichaje que falta" }, Object.keys(TIPOS).map(k => P.el("option", { value: k, text: TIPOS[k] })));
    // Se propone el que falta según lo último que consta ese día.
    { const u = d.marcas.map(m => ({ t: m.tipo, h: m.hora })).concat(CORR.nuevas.map(m => ({ t: m.tipo, h: m.hora }))).sort((a, b) => a.h.localeCompare(b.h)).pop(); sTipo.value = !u || u.t === "SALIDA" ? "ENTRADA" : u.t === "PAUSA" ? "REANUDAR" : "SALIDA"; }
    const hNueva = P.el("input", { type: "time", "aria-label": "Hora del fichaje que falta" });
    ed.appendChild(P.el("div", { class: "fila corr-anadir" }, [P.el("div", { class: "campo" }, [P.el("label", { text: "Falta un fichaje" }), sTipo]), P.el("div", { class: "campo" }, [P.el("label", { text: "Hora" }), hNueva]),
      P.el("div", { class: "campo", style: "align-self:flex-end" }, [P.el("button", { type: "button", class: "btn secundario", text: "Añadir", onclick: () => { if (!/^\d{2}:\d{2}$/.test(hNueva.value)) { hNueva.focus(); return; } CORR.nuevas.push({ tipo: sTipo.value, hora: hNueva.value }); pintarCorreccion(); } })])]));
    const motivo = P.el("textarea", { id: "corr-motivo", maxlength: "400", placeholder: "Por ejemplo: entré a las 9:00 y el móvil no tenía cobertura." });
    ed.appendChild(P.el("div", { class: "campo" }, [P.el("label", { for: "corr-motivo", text: "Motivo" }), motivo]));
    const previa = P.el("div", { class: "aviso-caja info oculto", "aria-live": "polite" });
    ed.appendChild(previa);
    ed.appendChild(P.el("div", { class: "fila" }, [
      P.el("button", { type: "button", class: "btn secundario", text: "Ver cómo queda", onclick: ev => enviarCorreccion(ev.currentTarget, true, previa) }),
      P.el("button", { type: "button", class: "btn", text: "Enviar a administración", disabled: d.pendiente ? "disabled" : null, onclick: ev => enviarCorreccion(ev.currentTarget, false, previa) })]));
  }
  function leerCambios() {
    const cambios = [];
    CORR.controles.forEach(c => {
      if (c.quitar.checked) cambios.push({ accion: "QUITAR", registroId: c.m.id });
      else if (c.hora.value && c.hora.value !== c.m.hora) cambios.push({ accion: "CAMBIAR", registroId: c.m.id, hora: c.hora.value });
    });
    CORR.nuevas.forEach(n => cambios.push({ accion: "ANADIR", tipo: n.tipo, hora: n.hora }));
    return cambios;
  }
  async function enviarCorreccion(btn, simular, previa) {
    const err = $("#corr-error"); err.classList.add("oculto");
    const cambios = leerCambios(), motivo = ($("#corr-motivo").value || "").trim();
    if (!cambios.length) { err.textContent = "No has cambiado nada: cambia una hora, marca «Quitar» o añade el fichaje que falta."; err.classList.remove("oculto"); return; }
    if (!simular && motivo.length < 5) { err.textContent = "Explica el motivo de la corrección."; err.classList.remove("oculto"); $("#corr-motivo").focus(); return; }
    P.ocupado(btn, true, simular ? "Calculando" : "Enviando");
    try {
      const r = await P.api("proponerCorreccion", { sesion: estado.sesion, fecha: CORR.dia.fecha, cambios: cambios, motivo: motivo, simular: simular });
      previa.textContent = r.resumen + ". Trabajado: " + P.minutosATexto(r.antes.trabajadoMin) + " ahora, " + P.minutosATexto(r.despues.trabajadoMin) + " con la corrección. Fichajes: " + r.despues.marcas.map(m => (TIPOS[m.tipo] || m.tipo) + " " + m.hora).join(", ") + ".";
      previa.classList.remove("oculto");
      if (!simular) { P.toast("Corrección enviada. Te avisaremos cuando la validen.", 6000); CORR.dia = null; $("#corr-editor").innerHTML = ""; cargarSolicitudes(); }
    } catch (e) { err.textContent = e.message; err.classList.remove("oculto"); }
    P.ocupado(btn, false);
  }
  const ESTADOS_SOL = { PENDIENTE: ["Pendiente", "aviso"], RESUELTA: ["Resuelta", "ok"], RECHAZADA: ["Rechazada", "error"] };
  // Corrección validada con un ajuste de administración: la persona ve lo propuesto y lo aplicado y da (o no) su conformidad.
  const TEXTO_CONF = { CONFORME: "Diste tu conformidad al ajuste.", NO_CONFORME: "Dijiste que no estás de acuerdo con el ajuste." };
  function cajaAjuste(x) {
    const aj = x.ajuste;
    const caja = P.el("div", { class: "peq", style: "margin-top:6px" }, [P.el("strong", { text: "Ajustada por administración." }), P.el("div", { text: "Propusiste: " + aj.propuesta }), P.el("div", { text: "Se aplicó: " + aj.aplicado })]);
    if (aj.conformidad !== "PENDIENTE") { caja.appendChild(P.el("div", { text: TEXTO_CONF[aj.conformidad] || "" })); return caja; }
    const si = P.el("button", { class: "btn mini ok", type: "button", text: "Estoy de acuerdo" });
    const no = P.el("button", { class: "btn mini blanco", type: "button", text: "No estoy de acuerdo" });
    const responder = async (conforme, btn) => {
      let comentario = "";
      if (!conforme) { comentario = (window.prompt("Explica en qué no estás de acuerdo (le llega a administración):") || "").trim(); if (comentario.length < 5) return; }
      P.ocupado(btn, true);
      try { await P.api("conformidadAjusteCorreccion", { sesion: estado.sesion, id: x.id, conforme: conforme, comentario: comentario }); P.toast(conforme ? "Gracias, queda anotado." : "Enviado a administración. Si quieres, propón otra corrección.", 6000); cargarSolicitudes(); }
      catch (e) { P.toast(e.message, 6000); P.ocupado(btn, false); }
    };
    si.addEventListener("click", () => responder(true, si));
    no.addEventListener("click", () => responder(false, no));
    caja.appendChild(P.el("div", { style: "margin-top:4px;display:flex;gap:6px;flex-wrap:wrap" }, [si, no]));
    return caja;
  }
  async function cargarSolicitudes(datos) {
    const tb = $("#sol-lista"); if (!tb) return;
    try {
      const r = datos || await P.api("misCorrecciones", { sesion: estado.sesion });
      tb.innerHTML = "";
      (r.solicitudes || []).forEach(x => { const e = ESTADOS_SOL[x.estado] || [x.estado, "neutro"]; tb.appendChild(P.el("tr", {}, [P.el("td", { text: x.dia ? P.diaCorto(x.dia) : "" }), P.el("td", { class: "peq", text: x.texto }), P.el("td", {}, [P.el("span", { class: "chip " + e[1], text: e[0] }), x.respuesta ? P.el("div", { class: "peq", text: x.respuesta }) : null, x.ajuste ? cajaAjuste(x) : null])])); });
      if (!tb.children.length) tb.appendChild(P.el("tr", {}, [P.el("td", { colspan: 3, class: "peq", text: "No has enviado solicitudes." })]));
    } catch (e) { tb.innerHTML = ""; }
  }

  document.addEventListener("DOMContentLoaded", () => {
    document.querySelectorAll("[data-ir]").forEach(b => b.addEventListener("click", () => document.getElementById(b.dataset.ir).scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" })));
    $("#btn-corr-cargar").addEventListener("click", e => cargarDiaCorreccion(e.currentTarget));
    $("#btn-olvide").addEventListener("click", e => olvide(e.currentTarget));
    $("#btn-corregir").addEventListener("click", e => corregir(e.currentTarget));
    $("#c-fecha").value = P.claveDia(new Date());
    $("#c-fecha").max = P.claveDia(new Date());
    $("#email").value = P.almacen.get("email", "") || "";
    $("#f-mes").value = mesActual();
    $("#btn-entrar").addEventListener("click", entrar);
    $("#pin").addEventListener("keydown", e => { if (e.key === "Enter") entrar(); });
    $("#btn-salir").addEventListener("click", () => { if (estado.sesion) P.api("jornadaSalir", { sesion: estado.sesion }).catch(() => {}); cerrarSesion(""); });
    P.alCaducar = () => cerrarSesion("Por seguridad, la sesión se cierra tras 15 minutos sin uso. Vuelve a escribir tu PIN.");
    $("#f-mes").addEventListener("change", cambiarMes);
    $("#f-mes-todos").addEventListener("change", pintarMes);
    $("#aus-tipo").addEventListener("change", tipoCambiado);
    $("#aus-desde").addEventListener("change", () => { if (!$("#aus-hasta").value || $("#aus-hasta").value < $("#aus-desde").value) $("#aus-hasta").value = $("#aus-desde").value; });
    $("#btn-aus-enviar").addEventListener("click", e => enviarAusencia(e.currentTarget));
    $("#btn-int-enviar").addEventListener("click", e => proponerIntercambio(e.currentTarget));
    $("#btn-conf-si").addEventListener("click", e => enviarConformidad(true, e.currentTarget));
    $("#btn-conf-no").addEventListener("click", () => { $("#conf-no-caja").classList.remove("oculto"); $("#conf-comentario").focus(); });
    $("#btn-conf-enviar").addEventListener("click", e => enviarConformidad(false, e.currentTarget));
    $("#btn-olvido").addEventListener("click", e => enviarOlvido(e.currentTarget));
    $("#btn-avisos").addEventListener("click", e => cambiarAvisos(e.currentTarget));
    if (P.modoDemo()) { $("#id-error").textContent = "La web no está conectada al servidor todavía."; $("#id-error").classList.remove("oculto"); return; }
    const paso = P.pasoFichar.tomar(); if (paso) volver(paso); else P.despertar();
  });
})();
