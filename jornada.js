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
      cargarAusencias();
      if (r.extras && r.extras.intercambios) cargarIntercambios(); else $("#int-caja").classList.add("oculto");
    } catch (e) { err.textContent = e.message; err.classList.remove("oculto"); }
    P.ocupado(btn, false);
  }

  function cerrarSesion(aviso) {
    estado.sesion = ""; clearInterval(estado.reloj);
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

  function pintar(r) {
    estado.hoy = r.hoy || [];
    estado.mes = r.mes || null;
    estado.extras = r.extras || {};
    pintarExtras();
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
    if (s === "CERRADA") { $("#f-aviso").textContent = "Si vuelves a trabajar hoy (por ejemplo, turno partido), registra una nueva entrada."; $("#f-aviso").classList.remove("oculto"); }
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
    (todos ? m.calendario : (m.dias || [])).forEach(d => tb.appendChild(P.el("tr", {}, [
      P.el("td", { text: P.diaCorto(d.fecha) }),
      P.el("td", { class: "peq", text: d.ausencia || d.festivo || d.tramosTeoricos || (d.flexible ? P.minutosATexto(d.teoricoMin) : "") }),
      P.el("td", { text: d.entrada ? P.horaCorta(d.entrada) : "" }),
      P.el("td", { text: d.salida ? P.horaCorta(d.salida) : "" }),
      P.el("td", { text: d.pausaMin ? P.minutosATexto(d.pausaMin) : "" }),
      P.el("td", { class: "num", text: d.registros ? P.minutosATexto(d.trabajadoMin) : "" }),
      verSaldo ? P.el("td", { class: "num " + (d.saldoMin < 0 ? "neg" : d.saldoMin > 0 ? "pos" : ""), text: d.computa && d.saldoMin ? P.saldoATexto(d.saldoMin) : "" }) : null,
      P.el("td", {}, [d.incidencia ? P.el("span", { class: "chip aviso", text: d.incidencia }) : null, d.corregido ? P.el("span", { class: "chip neutro", text: "corregido" }) : null, d.ajusteMin ? P.el("span", { class: "chip neutro", text: "ajuste " + P.saldoATexto(d.ajusteMin) }) : null])
    ])));
    $("#f-mes-total").textContent = "Total del mes: " + P.minutosATexto(m.totalMin || 0) + " en " + (m.dias || []).length + " día(s)." + (verSaldo && m.teoricoMin ? " Según tu horario: " + P.minutosATexto(m.teoricoMin) + " (saldo del mes " + P.saldoATexto(m.saldoMin) + ")." : "") + (estado.extras.cerrado ? " Mes cerrado por administración." : "");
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
  async function cargarAusencias() {
    try {
      const r = await P.api("misAusencias", { sesion: estado.sesion, anio: new Date().getFullYear() });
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
  async function cargarIntercambios() {
    try {
      const r = await P.api("misIntercambios", { sesion: estado.sesion });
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
    P.ocupado(btn, true, "Registrando");
    try {
      const geo = await ubicacion();
      if (!geo && estado.extras.geolocalizacion === "OBLIGATORIA") throw new Error("Para fichar hay que permitir la ubicación. Actívala en el navegador y vuelve a intentarlo.");
      const r = await P.api("fichar", { sesion: estado.sesion, tipo: tipo, mes: mesActual(), dispositivo: navigator.userAgent, geo: geo });
      P.toast(TIPOS[tipo] + " registrada a las " + P.horaCorta(r.hora) + ".");
      pintar(r);
    } catch (e) { P.toast(e.message, 6000); P.ocupado(btn, false); }
  }

  async function cambiarMes() {
    const mes = $("#f-mes").value;
    if (!mes) return;
    try {
      const r = await P.api("miJornada", { sesion: estado.sesion, mes: mes });
      estado.mes = r.mes; if (r.extras) estado.extras = r.extras; pintarMes();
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
    } catch (e) { err.textContent = e.message; err.classList.remove("oculto"); }
    P.ocupado(btn, false);
  }

  document.addEventListener("DOMContentLoaded", () => {
    $("#btn-olvide").addEventListener("click", e => olvide(e.currentTarget));
    $("#btn-corregir").addEventListener("click", e => corregir(e.currentTarget));
    $("#c-fecha").value = new Date().toISOString().slice(0, 10);
    $("#c-fecha").max = new Date().toISOString().slice(0, 10);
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
    $("#btn-avisos").addEventListener("click", e => cambiarAvisos(e.currentTarget));
    if (P.modoDemo()) { $("#id-error").textContent = "La web no está conectada al servidor todavía."; $("#id-error").classList.remove("oculto"); }
  });
})();
