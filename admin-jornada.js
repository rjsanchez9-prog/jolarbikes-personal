/* Panel de administración · módulo de jornada: presencia de hoy, saldos y cierre, pendientes, avisos,
   ausencias y vacaciones, informes y organización (centros, horarios, festivos, tipos, ajustes, responsables y tabletas). */
(function () {
  "use strict";
  const P = window.Portal;
  const $ = P.$, el = P.el, esc = P.esc;
  const AP = () => window.AdminPortal;
  const S = () => AP().A.sesion;
  const J = { org: null, presencia: null, saldos: null, ausencias: null, sub: { jornada: "registro", org: "centros" }, timerHoy: null, editHorario: null, plan: null, planCelda: null, ajuste: null };
  const CONFORMIDAD = { PENDIENTE: ["Pendiente", "neutro"], CONFORME: ["Conforme", "ok"], NO_CONFORME: ["No conforme", "error"], DESACTUALIZADA: ["Por reconfirmar", "aviso"] };
  const DIAS = ["Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado", "Domingo"];
  const GRUPOS = {
    NO_HA_LLEGADO: ["No ha llegado", "error"], TRABAJANDO: ["Trabajando", "ok"], EN_PAUSA: ["En pausa", "aviso"], PENDIENTE: ["Aún no empieza", "neutro"],
    TERMINADO: ["Ha terminado", "neutro"], AUSENTE: ["Ausente", "neutro"], LIBRE: ["Libre hoy", "neutro"]
  };
  const ESTADOS_AUS = { SOLICITADA: ["Pendiente", "aviso"], APROBADA: ["Aprobada", "ok"], RECHAZADA: ["Rechazada", "error"], ANULADA: ["Anulada", "neutro"] };
  const ETIQUETAS_AJUSTES = {
    horarioPorDefecto: "Horario por defecto de la empresa", festivosPorDefecto: "Calendarios de festivos por defecto", inicioSaldos: "Fecha desde la que cuentan los saldos (aaaa-mm-dd)",
    saldoPeriodo: "Saldo de horas", mostrarSaldoTrabajador: "Las personas ven su saldo", margenFlexibilidadMin: "Margen de cortesía en entradas y salidas (min)",
    avisoExcesoDiarioMin: "Avisar de exceso diario a partir de (min)", avisoExcesoSemanalMin: "Avisar de exceso semanal a partir de (min)", avisoNoLlegadaMin: "Considerar que no ha llegado tras (min)",
    avisosActivos: "Avisos que se calculan", recordatorioFichar: "Recordatorio a quien no ficha a su hora", avisoHoraFichaje: "Avisar en el móvil a la hora de cada fichaje (entrada, pausa, vuelta y salida)", avisoNoLlegadaInmediato: "Avisar a administración al momento de quien no llega",
    vacacionesDias: "Vacaciones al año (días)", vacacionesTipo: "Las vacaciones se cuentan en días", vacacionesArrastreHasta: "Días del año anterior se pueden disfrutar hasta (dd-mm, vacío = no)",
    ausenciasAvisoSolapes: "Avisar si coinciden de vacaciones más de (personas del mismo centro)", geolocalizacion: "Ubicación al fichar", canalesFichaje: "Cómo se ficha", intercambiosTurno: "Intercambios de turno entre compañeros",
    cierreAutomatico: "Cerrar a las 23:59 la jornada de quien no fichó la salida", conformidadMensual: "Cada persona confirma su registro al terminar el mes", avisosMovil: "Avisos en el móvil para quien los active"
  };
  const OPCIONES_AJUSTES = {
    saldoPeriodo: [["ANUAL", "Se reinicia cada 1 de enero"], ["CONTINUO", "Se acumula sin reiniciar"]], mostrarSaldoTrabajador: [["SI", "Sí"], ["NO", "No"]],
    recordatorioFichar: [["NO", "No"], ["MOVIL", "Solo aviso en el móvil"], ["SI", "Correo y aviso en el móvil"]], avisoHoraFichaje: [["SI", "Sí"], ["NO", "No"]], cierreAutomatico: [["SI", "Sí"], ["NO", "No"]], conformidadMensual: [["SI", "Sí"], ["NO", "No"]], avisosMovil: [["SI", "Sí"], ["NO", "No"]], avisoNoLlegadaInmediato: [["NO", "No (va en el resumen diario)"], ["SI", "Sí, por correo al momento"]],
    vacacionesTipo: [["NATURALES", "Naturales"], ["LABORABLES", "Laborables (según horario)"]], geolocalizacion: [["NO", "No se guarda"], ["OPCIONAL", "Si la permiten"], ["OBLIGATORIA", "Obligatoria"]],
    canalesFichaje: [["WEB,TABLETA", "Móvil o tableta del centro"], ["WEB", "Solo móvil u ordenador"], ["TABLETA", "Solo tableta del centro"]], intercambiosTurno: [["NO", "No permitidos"], ["SI", "Permitidos (los valida administración)"]]
  };

  const err = (id, m) => AP().errorEn(id, m);
  const hoyK = () => P.claveDia(new Date());
  const mesK = () => hoyK().slice(0, 7);
  const global = () => { const a = AP().A.ambito; return !a || a.global !== false; };
  const nombreCentroId = id => { const c = (J.org && J.org.centros || []).find(x => x.id === id); return c ? c.nombre : ""; };
  const nombreHorarioId = id => { const h = (J.org && J.org.horarios || []).find(x => x.id === id); return h ? h.nombre : ""; };
  const trabajadores = () => (AP().A.resumen && AP().A.resumen.trabajadores || []);
  function filtros() { return { centroId: $("#f-centro").value, departamentoId: $("#f-dep").value }; }
  function descargar(r) { P.descargarBase64(r.nombre, r.mime, r.base64); }
  function mesTexto(m) { return P.fechaDeClave(m + "-01").toLocaleDateString("es-ES", { month: "long", year: "numeric" }); }
  function fila(celdas) { return el("tr", {}, celdas.map(c => (c && c.nodeType) ? c : el("td", typeof c === "object" && c !== null ? c : { text: c === undefined || c === null ? "" : String(c) }))); }
  function vacia(tb, n, texto) { if (!tb.children.length) tb.appendChild(el("tr", {}, [el("td", { colspan: n, class: "peq", text: texto })])); }
  function chip(texto, clase, titulo) { return el("span", { class: "chip " + (clase || "neutro"), text: texto, title: titulo || "" }); }
  function boton(texto, clase, fn) { return el("button", { class: "btn peq " + (clase || "secundario"), text: texto, onclick: e => fn(e.currentTarget) }); }
  async function llamar(btn, accion, datos, ok, opciones) {
    if (btn) P.ocupado(btn, true, "");
    try { const r = await P.api(accion, Object.assign({ sesion: S() }, datos || {}), opciones); if (ok) await ok(r); return r; }
    catch (e) { P.toast(e.message, 7000); return null; }
    finally { if (btn) P.ocupado(btn, false); }
  }

  // ---------- Organización (datos comunes) ----------
  async function cargarOrg() {
    try { J.org = await P.api("adminOrganizacion", { sesion: S() }); AP().A.org = J.org; pintarFiltros(); return J.org; }
    catch (e) { P.toast(e.message, 6000); return null; }
  }
  function pintarFiltros() {
    const o = J.org || { centros: [], departamentos: [] };
    const fc = $("#f-centro"), fd = $("#f-dep"), vc = fc.value, vd = fd.value;
    AP().opciones("#f-centro", (o.centros || []).filter(c => c.activo), "Todos los centros", vc);
    AP().opciones("#f-dep", (o.departamentos || []).filter(c => c.activo), "Todos los departamentos", vd);
    fc.classList.toggle("oculto", (o.centros || []).length < 2); fd.classList.toggle("oculto", !(o.departamentos || []).length);
    $("#filtros-org").classList.toggle("oculto", (o.centros || []).length < 2 && !(o.departamentos || []).length);
    $("#pest-org").classList.toggle("oculto", !global());
  }

  // ---------- Hoy: presencia y pendientes ----------
  async function cargarHoy() {
    const r = await llamar(null, "adminPresencia", filtros());
    if (!r) return;
    J.presencia = r; pintarHoy();
  }
  function pintarHoy() {
    const r = J.presencia; if (!r) return;
    $("#hoy-hora").textContent = "Actualizado a las " + new Date().toLocaleTimeString("es-ES", { hour: "2-digit", minute: "2-digit" });
    const k = $("#hoy-kpis"); k.innerHTML = "";
    ["TRABAJANDO", "EN_PAUSA", "NO_HA_LLEGADO", "PENDIENTE", "TERMINADO", "AUSENTE"].forEach(g => k.appendChild(el("div", { class: "kpi" + (g === "NO_HA_LLEGADO" && r.grupos[g] ? " alerta" : "") }, [el("div", { class: "l", text: GRUPOS[g][0] }), el("div", { class: "v", text: String(r.grupos[g] || 0) })])));
    const p = r.pendientes || {}, pend = $("#hoy-pendientes"); pend.innerHTML = "";
    const items = [[p.solicitudes, "solicitud(es) de corrección", () => irJornada("pendientes")], [p.ausencias, "ausencia(s) por aprobar", () => AP().pestana("ausencias")], [p.intercambios, "intercambio(s) por validar", () => irJornada("pendientes")], [p.incidencias, "aviso(s) de jornada sin revisar (7 días)", () => irJornada("avisos")]];
    items.filter(x => x[0]).forEach(x => pend.appendChild(el("button", { class: "btn aviso peq", text: x[0] + " " + x[1], onclick: x[2] })));
    if (!pend.children.length) pend.appendChild(el("span", { class: "chip ok", text: "Nada pendiente de revisar" }));
    const total = (p.solicitudes || 0) + (p.ausencias || 0) + (p.intercambios || 0);
    const np = $("#n-pendientes"); np.textContent = total; np.classList.toggle("oculto", !total);
    // Escala de la línea de tiempo: de la primera hora prevista o fichada a la última, con margen.
    let ini = 24 * 60, fin = 0;
    r.personas.forEach(x => (x.tramosTeoricos || []).concat(x.tramosTrabajados || []).forEach(t => { ini = Math.min(ini, t[0]); fin = Math.max(fin, t[1]); }));
    if (ini >= fin) { ini = 8 * 60; fin = 21 * 60; }
    ini = Math.max(0, Math.floor(ini / 60) * 60 - 60); fin = Math.min(24 * 60, Math.ceil(fin / 60) * 60 + 60);
    fin = Math.max(fin, Math.min(24 * 60, r.ahoraMin + 30));
    const pct = m => ((Math.min(Math.max(m, ini), fin) - ini) / (fin - ini) * 100).toFixed(2) + "%";
    const ancho = t => ((Math.min(t[1], fin) - Math.max(t[0], ini)) / (fin - ini) * 100).toFixed(2) + "%";
    $("#hoy-escala").textContent = "(" + String(ini / 60).padStart(2, "0") + ":00 a " + String(fin / 60).padStart(2, "0") + ":00)";
    const tb = $("#tabla-hoy tbody"); tb.innerHTML = "";
    r.personas.forEach(x => {
      const g = GRUPOS[x.grupo] || [x.grupo, "neutro"];
      const barra = el("div", { class: "linea-tiempo" });
      (x.tramosTeoricos || []).forEach(t => barra.appendChild(el("span", { class: "lt-teo", style: "left:" + pct(t[0]) + ";width:" + ancho(t) })));
      (x.tramosTrabajados || []).forEach(t => barra.appendChild(el("span", { class: "lt-trab", style: "left:" + pct(t[0]) + ";width:" + ancho(t) })));
      barra.appendChild(el("span", { class: "lt-ahora", style: "left:" + pct(r.ahoraMin) }));
      tb.appendChild(fila([
        { html: "<strong>" + esc(x.nombre) + "</strong>" + (x.centro || x.departamento ? "<br><small>" + esc([x.centro, x.departamento].filter(Boolean).join(" · ")) + "</small>" : "") },
        el("td", {}, [chip(g[0], g[1]), x.ausencia ? el("div", { class: "peq", text: x.ausencia }) : null, x.festivo ? el("div", { class: "peq", text: "Festivo: " + x.festivo }) : null]),
        { class: "peq", text: x.textoHorario || (x.horario ? "Libre" : "Sin horario") },
        el("td", { title: (x.fichajes || []).map(f => P.horaCorta(f.hora) + " " + f.tipo + (f.canal ? " (" + f.canal + ")" : "")).join("\n") }, [barra]),
        { class: "num", text: x.trabajadoMin ? P.minutosATexto(x.trabajadoMin) : "" }
      ]));
    });
    vacia(tb, 5, "No hay personas en esta selección.");
  }
  function irJornada(sub) { AP().pestana("jornada"); subpestana("jornada", sub); }

  // ---------- Subpestañas ----------
  function subpestana(grupo, s) {
    const cont = grupo === "jornada" ? $("#t-jornada") : $("#t-organizacion");
    J.sub[grupo] = s;
    P.$$("#" + (grupo === "jornada" ? "jo-sub" : "org-sub") + " button").forEach(b => b.classList.toggle("activa", b.dataset.s === s));
    P.$$("[data-sub]", cont).forEach(n => n.classList.toggle("oculto", n.dataset.sub !== s));
    if (grupo === "jornada") {
      if (s === "saldos") cargarSaldos();
      if (s === "pendientes") cargarPendientes();
      if (s === "avisos") cargarAvisos();
      if (s === "planificador") cargarPlan();
    } else pintarOrg();
  }

  // ---------- Saldos y cierre ----------
  async function cargarSaldos() {
    const mes = $("#sc-mes").value || mesK();
    const tb = $("#tabla-saldos tbody"); tb.innerHTML = "<tr><td colspan='10' class='peq'>Calculando...</td></tr>";
    const r = await llamar(null, "adminSaldos", Object.assign({ mes: mes }, filtros()), null, { timeoutMs: 120000 });
    if (!r) { tb.innerHTML = ""; return; }
    J.saldos = r; tb.innerHTML = "";
    r.filas.forEach(f => tb.appendChild(fila([
      { html: "<strong>" + esc(f.nombre) + "</strong>" + (f.sinHorario ? "<br><small>Sin horario asignado</small>" : "") },
      { class: "num", text: f.sinHorario ? "" : P.minutosATexto(f.teoricoMin) }, { class: "num", text: P.minutosATexto(f.trabajadoMin) },
      { class: "num", text: f.cubiertoMin ? P.minutosATexto(f.cubiertoMin) : "" },
      { class: "num " + (f.saldoMin < 0 ? "neg" : f.saldoMin > 0 ? "pos" : ""), text: f.sinHorario ? "" : P.saldoATexto(f.saldoMin) },
      { class: "num " + (f.acumuladoMin < 0 ? "neg" : f.acumuladoMin > 0 ? "pos" : ""), text: f.sinHorario ? "" : P.saldoATexto(f.acumuladoMin) },
      el("td", {}, [f.incidencias ? chip(f.incidencias + " día(s)", "aviso") : null]),
      el("td", {}, [f.estado === "CERRADO" ? chip("Cerrado", "ok", (f.por || "") + (f.fecha ? " · " + P.fechaCorta(f.fecha) : "")) : f.estado === "REABIERTO" ? chip("Reabierto", "aviso", f.motivo) : chip("Abierto", "neutro")]),
      el("td", {}, [f.conformidad ? chip(CONFORMIDAD[f.conformidad.estado][0], CONFORMIDAD[f.conformidad.estado][1], (f.conformidad.fecha ? P.fechaCorta(f.conformidad.fecha) : "") + (f.conformidad.comentario ? " · " + f.conformidad.comentario : "")) : null]),
      el("td", {}, [f.estado === "CERRADO" ? boton("Reabrir", "secundario", b => reabrir(f, b)) : boton("Ajustar saldo", "secundario", () => abrirAjuste(f)), f.ajusteMin ? el("div", { class: "peq", text: "Ajustes: " + P.saldoATexto(f.ajusteMin) }) : null])
    ])));
    vacia(tb, 10, "No hay personas en esta selección.");
    const terminado = mes < mesK();
    $("#btn-sc-cerrar").disabled = !terminado; $("#btn-sc-cerrar").title = terminado ? "" : "Solo se pueden cerrar meses ya terminados.";
    $("#btn-sc-gestoria").classList.toggle("oculto", !global());
  }
  // ---------- Ajustes del saldo ----------
  function horasAMin(txt) {
    const s = String(txt || "").trim().replace(",", ".");
    const m = s.match(/^([+-]?)(\d{1,4})(?::(\d{1,2}))?$/);
    if (m) return (m[1] === "-" ? -1 : 1) * (Number(m[2]) * 60 + Number(m[3] || 0));
    const n = Number(s);
    return isNaN(n) ? NaN : Math.round(n * 60);
  }
  function abrirAjuste(f) {
    J.ajuste = f;
    $("#sc-aj-nombre").textContent = f.nombre;
    const mes = (J.saldos && J.saldos.mes) || mesK();
    const fin = P.claveDia(new Date(Number(mes.slice(0, 4)), Number(mes.slice(5, 7)), 0));
    $("#sc-aj-fecha").value = fin > hoyK() ? hoyK() : fin;
    $("#sc-aj-horas").value = f.acumuladoMin > 0 ? "-" + Math.floor(f.acumuladoMin / 60) + ":" + String(f.acumuladoMin % 60).padStart(2, "0") : "";
    $("#sc-aj-motivo").value = "";
    $("#sc-aj").classList.remove("oculto");
    $("#sc-aj-horas").focus();
  }
  async function guardarAjuste(btn) {
    const f = J.ajuste; if (!f) return;
    const min = horasAMin($("#sc-aj-horas").value);
    if (!min || isNaN(min)) { err("sc-error", "Escribe las horas del ajuste, por ejemplo -5:30 o 2."); return; }
    err("sc-error", "");
    await llamar(btn, "adminAjusteSaldo", { trabajadorId: f.trabajadorId, fecha: $("#sc-aj-fecha").value, minutos: min, motivo: $("#sc-aj-motivo").value.trim() }, () => {
      P.toast("Ajuste anotado. " + f.nombre + " recibe un correo con el detalle.", 6000);
      $("#sc-aj").classList.add("oculto"); J.ajuste = null;
      return cargarSaldos();
    }, { errorEn: "sc-error" });
  }
  async function anularAjuste(a, btn) {
    const motivo = prompt("Motivo para anular el ajuste de " + P.saldoATexto(a.minutos) + " del " + P.fechaCorta(P.fechaDeClave(a.fecha)) + ":");
    if (!motivo || motivo.trim().length < 5) { if (motivo !== null) P.toast("Escribe un motivo de al menos 5 letras."); return; }
    await llamar(btn, "adminAnularAjusteSaldo", { id: a.id, motivo: motivo.trim() }, () => { P.toast("Ajuste anulado."); return cargarHorarioPersona(); });
  }

  // ---------- Planificador de turnos ----------
  function lunesDe(k) { const d = P.fechaDeClave(k); const dia = (d.getDay() + 6) % 7; d.setDate(d.getDate() - dia); return P.claveDia(d); }
  function sumarDias(k, n) { const d = P.fechaDeClave(k); d.setDate(d.getDate() + n); return P.claveDia(d); }
  async function cargarPlan() {
    if (!$("#pl-desde").value) $("#pl-desde").value = lunesDe(hoyK());
    err("pl-error", "");
    const tabla = $("#tabla-plan");
    tabla.tBodies[0].innerHTML = "<tr><td class='peq'>Cargando...</td></tr>";
    const r = await llamar(null, "adminPlanificador", Object.assign({ desde: $("#pl-desde").value, dias: Number($("#pl-dias").value) }, filtros()), null, { timeoutMs: 120000, errorEn: "pl-error" });
    if (!r) { tabla.tBodies[0].innerHTML = ""; return; }
    J.plan = r;
    const th = tabla.tHead; th.innerHTML = "";
    th.appendChild(el("tr", {}, [el("th", { text: "Persona" })].concat(r.dias.map(k => el("th", { text: P.diaCorto(k) }))).concat([el("th", { class: "num", text: "Horas" })])));
    const tb = tabla.tBodies[0]; tb.innerHTML = "";
    r.filas.forEach(f => {
      tb.appendChild(el("tr", {}, [el("td", { html: "<strong>" + esc(f.nombre) + "</strong>" })].concat(f.dias.map(d => {
        const clase = d.fueraContrato ? "libre" : d.ausencia ? "ausencia" : d.festivo ? "festivo" : d.min ? "" : "libre";
        const texto = d.fueraContrato ? "" : d.ausencia || (d.festivo ? "Festivo" + (d.min ? " · " + d.texto : "") : "") || d.texto || (d.sinHorario ? "Sin horario" : "Libre");
        return el("td", { class: "celda " + clase + (d.cambio ? " cambiado" : ""), style: d.colorAusencia ? "border-left-color:" + d.colorAusencia : d.color && d.min ? "border-left-color:" + d.color : "",
          title: [d.horario ? "Horario: " + d.horario : "", d.festivo ? "Festivo: " + d.festivo : "", d.cambio ? "Cambio de día: " + d.motivoCambio : ""].filter(Boolean).join("\n"),
          text: texto, onclick: () => editarCelda(f, d) });
      })).concat([el("td", { class: "num", text: P.minutosATexto(f.totalMin) })])));
    });
    if (!r.filas.length) tb.appendChild(el("tr", {}, [el("td", { colspan: r.dias.length + 2, class: "peq", text: "No hay personas en esta selección." })]));
    else tb.appendChild(el("tr", { class: "cobertura" }, [el("td", { text: "Personas trabajando" })].concat(r.cobertura.map(n => el("td", { text: String(n) }))).concat([el("td", {})])));
    $("#pl-copia-destino").value = sumarDias($("#pl-desde").value, 7);
  }
  function editarCelda(f, d) {
    J.planCelda = { f: f, d: d };
    $("#pl-ed-nombre").textContent = f.nombre;
    $("#pl-ed-dia").textContent = P.diaCorto(d.fecha);
    $("#pl-ed-tramos").value = d.min && !d.ausencia ? d.texto : "LIBRE";
    $("#pl-ed-motivo").value = "";
    $("#btn-pl-ed-quitar").classList.toggle("oculto", !d.cambio);
    $("#pl-edit").classList.remove("oculto");
    $("#pl-ed-tramos").focus();
  }
  async function guardarCelda(btn, quitar) {
    const c = J.planCelda; if (!c) return;
    const datos = quitar ? { trabajadorId: c.f.trabajadorId, fecha: c.d.fecha, anular: true } : { trabajadorId: c.f.trabajadorId, fecha: c.d.fecha, tramos: $("#pl-ed-tramos").value.trim(), motivo: $("#pl-ed-motivo").value.trim() };
    await llamar(btn, "adminCambioDia", datos, () => { $("#pl-edit").classList.add("oculto"); J.planCelda = null; P.toast(quitar ? "Vuelve a su horario normal." : "Cambio guardado."); return cargarPlan(); }, { errorEn: "pl-error" });
  }
  async function copiarSemana(btn) {
    const origen = $("#pl-desde").value, destino = $("#pl-copia-destino").value;
    if (!confirm("Se copiarán los cambios de día de la semana del " + P.fechaCorta(P.fechaDeClave(origen)) + " a la semana del " + P.fechaCorta(P.fechaDeClave(destino)) + " para las personas de la lista. ¿Continuar?")) return;
    await llamar(btn, "adminCopiarSemana", Object.assign({ origen: origen, destino: destino }, filtros()), r => { P.toast(r.copiados + " día(s) copiados."); }, { errorEn: "pl-error" });
  }

  // ---------- Avisos en este dispositivo (administración) ----------
  async function pintarAvisosAdmin() {
    const b = $("#btn-adm-avisos"); if (!b) return;
    const activos = await P.avisosActivos();
    b.textContent = activos ? "Quitar los avisos de este dispositivo" : "Recibir avisos en este dispositivo";
    $("#adm-avisos-texto").textContent = activos ? "Recibes aquí las solicitudes, ausencias y avisos de presencia." : "";
  }
  async function cambiarAvisosAdmin(btn) {
    P.ocupado(btn, true);
    try {
      if (await P.avisosActivos()) { await P.desactivarAvisos(); P.toast("Avisos quitados de este dispositivo."); }
      else { await P.activarAvisos("adminSuscribirAvisos", { sesion: S() }, "admin.html"); P.toast("Avisos activados en este dispositivo."); }
    } catch (e) { P.toast(e.message, 8000); }
    P.ocupado(btn, false);
    pintarAvisosAdmin();
  }

  async function cerrarMes(btn) {
    const mes = $("#sc-mes").value;
    if (!confirm("Se cerrará " + mesTexto(mes) + " para las personas de la lista. Después no se podrán corregir sus fichajes de ese mes sin reabrirlo con un motivo. ¿Continuar?")) return;
    await llamar(btn, "adminCerrarMes", Object.assign({ mes: mes }, filtros()), r => { P.toast(r.cerrados + " persona(s) cerradas."); return cargarSaldos(); }, { timeoutMs: 120000 });
  }
  async function reabrir(f, btn) {
    const motivo = prompt("Motivo para reabrir " + mesTexto(J.saldos.mes) + " de " + f.nombre + " (queda registrado):");
    if (!motivo || motivo.trim().length < 5) { if (motivo !== null) P.toast("Escribe un motivo de al menos 5 letras."); return; }
    await llamar(btn, "adminReabrirMes", { mes: J.saldos.mes, trabajadorId: f.trabajadorId, motivo: motivo.trim() }, () => { P.toast("Mes reabierto."); return cargarSaldos(); });
  }
  async function enviarGestoria(btn) {
    const mes = $("#sc-mes").value;
    const g = (AP().A.empresa || {}).gestoria || "la gestoría";
    if (!confirm("Se enviará el registro de jornada de " + mesTexto(mes) + " a " + g + " por correo. Este envío solo debe hacerse con el visto bueno de la dirección de la empresa. ¿Confirmas que lo tienes y quieres enviarlo ahora?")) return;
    let r = await llamar(btn, "adminEnviarGestoria", { mes: mes, confirmo: true }, null, { timeoutMs: 180000 });
    if (r && r.aviso) {
      if (!confirm(r.aviso)) return;
      r = await llamar(btn, "adminEnviarGestoria", { mes: mes, confirmo: true, aunqueAbierto: true }, null, { timeoutMs: 180000 });
    }
    if (r && r.enviadoA) P.toast("Enviado a " + r.enviadoA + ".", 8000);
  }

  // ---------- Pendientes: solicitudes e intercambios ----------
  async function cargarPendientes() {
    const r = await llamar(null, "adminSolicitudes", { estado: "PENDIENTE" });
    if (!r) return;
    const tb = $("#tabla-solicitudes tbody"); tb.innerHTML = "";
    r.solicitudes.forEach(s => tb.appendChild(fila([
      P.fechaCorta(s.fecha) + " " + P.horaCorta(s.fecha), { html: "<strong>" + esc(s.nombre) + "</strong>" }, P.diaCorto(s.dia) + " · " + P.fechaCorta(P.fechaDeClave(s.dia)), s.texto,
      el("td", {}, [boton("Corregir", "", () => prepararCorreccion(s)), " ", boton("Ya está", "secundario", b => resolverSolicitud(s, "RESUELTA", b)), " ", boton("Rechazar", "fantasma", b => resolverSolicitud(s, "RECHAZADA", b))])
    ])));
    vacia(tb, 5, "No hay solicitudes pendientes.");
    const ti = $("#tabla-intercambios tbody"); ti.innerHTML = "";
    r.intercambios.filter(x => x.estado === "ACEPTADO").forEach(x => ti.appendChild(fila([
      x.solicitante + " y " + x.companero, x.diaSolicitante === x.diaCompanero ? P.diaCorto(x.diaSolicitante) : P.diaCorto(x.diaSolicitante) + " por " + P.diaCorto(x.diaCompanero), x.motivo || "",
      el("td", {}, [boton("Validar", "ok", b => validarIntercambio(x, true, b)), " ", boton("Rechazar", "fantasma", b => validarIntercambio(x, false, b))])
    ])));
    vacia(ti, 4, "No hay intercambios pendientes.");
    const n = r.solicitudes.length + r.intercambios.filter(x => x.estado === "ACEPTADO").length;
    const c = $("#n-jo-pend"); c.textContent = n; c.classList.toggle("oculto", !n);
  }
  function prepararCorreccion(s) {
    subpestana("jornada", "inspeccion");
    $("#jm-trab").value = s.trabajadorId; $("#jm-fecha").value = s.dia; $("#jm-nota").value = "Solicitud del trabajador: " + String(s.texto).slice(0, 150); $("#jm-solicitud").value = s.id;
    $("#jm-caja").scrollIntoView({ behavior: "smooth" }); $("#jm-hora").focus();
    P.toast("Indica la hora y el tipo. Al guardar, la solicitud queda resuelta y la persona recibe el aviso.", 7000);
  }
  async function resolverSolicitud(s, estado, btn) {
    let respuesta = "";
    if (estado === "RECHAZADA") { respuesta = prompt("Explica a " + s.nombre + " por qué se rechaza (le llega por correo):"); if (!respuesta) return; }
    else respuesta = prompt("Comentario para " + s.nombre + " (opcional):", "") || "";
    await llamar(btn, "adminResolverSolicitud", { id: s.id, estado: estado, respuesta: respuesta }, () => { P.toast("Solicitud " + (estado === "RESUELTA" ? "resuelta." : "rechazada.")); return cargarPendientes(); });
  }
  async function validarIntercambio(x, aprobar, btn) {
    const respuesta = aprobar ? "" : prompt("Motivo (les llega por correo):", "");
    if (!aprobar && respuesta === null) return;
    await llamar(btn, "adminValidarIntercambio", { id: x.id, aprobar: aprobar, respuesta: respuesta }, () => { P.toast(aprobar ? "Intercambio validado: ya está en el horario de las dos personas." : "Intercambio rechazado."); return cargarPendientes(); });
  }
  function refrescarPendientes() { if (J.sub.jornada === "pendientes") cargarPendientes(); }

  // ---------- Avisos de jornada ----------
  async function cargarAvisos() {
    const tb = $("#tabla-avisos tbody"); tb.innerHTML = "<tr><td colspan='6' class='peq'>Calculando...</td></tr>";
    const r = await llamar(null, "adminIncidencias", Object.assign({ desde: $("#av-desde").value, hasta: $("#av-hasta").value, incluirRevisadas: $("#av-revisadas").checked }, filtros()), null, { timeoutMs: 120000 });
    tb.innerHTML = "";
    if (!r) return;
    r.incidencias.forEach(i => tb.appendChild(fila([
      el("td", {}, [i.revisada ? null : el("input", { type: "checkbox", class: "av-chk", value: i.clave, "aria-label": "Marcar" })]),
      P.diaCorto(i.dia), i.nombre, el("td", {}, [chip(i.titulo, /MAS_9H|SIN_DESCANSO|DESCANSO_12H/.test(i.tipo) ? "error" : "aviso")]), { class: "peq", text: i.texto },
      { class: "peq", text: i.revisada ? (i.revisada.por || "") + (i.revisada.fecha ? " · " + P.fechaCorta(i.revisada.fecha) : "") + (i.revisada.nota ? " · " + i.revisada.nota : "") : "" }
    ])));
    vacia(tb, 6, "Sin avisos en este periodo.");
    $("#av-todos").checked = false;
  }
  async function revisarAvisos(btn) {
    const claves = P.$$(".av-chk:checked").map(c => c.value);
    if (!claves.length) { P.toast("Marca los avisos que has revisado."); return; }
    await llamar(btn, "adminRevisarIncidencias", { claves: claves, nota: $("#av-nota").value.trim() }, r => { P.toast(r.revisadas + " aviso(s) marcados como revisados."); $("#av-nota").value = ""; return cargarAvisos(); });
  }

  // ---------- Horario de una persona (desde su ficha) ----------
  async function horarioPersona(t) {
    const caja = $("#horario-trab-caja");
    if (!t || !t.id) { caja.classList.add("oculto"); return; }
    J.persona = t;
    $("#ht-nombre").textContent = AP().nombreCompleto(t);
    if (!$("#ht-mes").value) $("#ht-mes").value = mesK();
    if (!$("#ht-desde").value) $("#ht-desde").value = hoyK();
    AP().opciones("#ht-horario", (J.org && J.org.horarios || []).filter(h => h.activo), null, "");
    caja.classList.remove("oculto");
    await cargarHorarioPersona();
  }
  async function cargarHorarioPersona() {
    const t = J.persona; if (!t) return;
    err("ht-error", "");
    const r = await llamar(null, "adminHorarioPersona", { trabajadorId: t.id, mes: $("#ht-mes").value });
    if (!r) return;
    const as = $("#ht-asignaciones"); as.innerHTML = "";
    if (r.asignaciones.length) as.appendChild(el("p", { html: "<strong>Horarios asignados:</strong> " + r.asignaciones.map(a => esc(a.horario) + " desde el " + esc(P.fechaCorta(P.fechaDeClave(a.desde))) + (a.hasta ? " hasta el " + esc(P.fechaCorta(P.fechaDeClave(a.hasta))) : "")).join(" · ") }));
    else as.appendChild(el("p", { text: "Sin horario propio: usa el de su centro o el de la empresa, si hay." }));
    const cal = $("#ht-calendario"); cal.innerHTML = "";
    DIAS.forEach(d => cal.appendChild(el("div", { class: "cal-cab", text: d.slice(0, 3) })));
    const primero = P.fechaDeClave(r.calendario[0].fecha).getDay();
    for (let i = 0; i < (primero + 6) % 7; i++) cal.appendChild(el("div", { class: "cal-dia vacio" }));
    r.calendario.forEach(d => {
      const clase = d.fueraContrato ? "fuera" : d.ausencia ? "ausencia" : d.festivo ? "festivo" : d.teoricoMin ? "trabajo" : "libre";
      const texto = d.ausencia || d.festivo || d.tramosTeoricos || (d.flexible && d.teoricoMin ? P.minutosATexto(d.teoricoMin) : d.sinHorario ? "" : "Libre");
      cal.appendChild(el("div", { class: "cal-dia " + clase + (d.cambio ? " cambiado" : ""), title: (d.horario ? "Horario: " + d.horario : "") + (d.cambio ? "\nCambio: " + d.cambio : ""), style: d.colorAusencia ? "border-left-color:" + d.colorAusencia : d.colorHorario && d.teoricoMin ? "border-left-color:" + d.colorHorario : "", onclick: () => { $("#hc-fecha").value = d.fecha; $("#hc-tramos").value = d.tramosTeoricos || (d.teoricoMin ? "" : "LIBRE"); $("#hc-tramos").focus(); } }, [
        el("div", { class: "n", text: String(Number(d.fecha.slice(8))) }), el("div", { class: "t", text: texto }),
        d.registros ? el("div", { class: "f", text: P.minutosATexto(d.trabajadoMin) + (d.computa && d.saldoMin ? " (" + P.saldoATexto(d.saldoMin) + ")" : "") }) : null
      ]));
    });
    const v = r.vacaciones;
    const aj = $("#ht-ajustes"); aj.innerHTML = "";
    if ((r.ajustesSaldo || []).length) {
      aj.appendChild(el("p", { html: "<strong>Ajustes del saldo</strong>" }));
      r.ajustesSaldo.forEach(a => aj.appendChild(el("div", { class: "fila compacta" }, [
        el("span", { text: P.fechaCorta(P.fechaDeClave(a.fecha)) + " · " + P.saldoATexto(a.minutos) + " · " + a.motivo + (a.anulado ? " (anulado: " + a.anuladoPor + ")" : "") }),
        a.anulado ? null : boton("Anular", "secundario", b => anularAjuste(a, b))
      ])));
    }
    $("#ht-pie").textContent = "Festivos: " + (r.festivos || []).join(", ") + ". Vacaciones " + v.anio + ": " + v.total + " días, " + v.disfrutados + " disfrutados, " + v.pendientes + " pendientes. Pulsa un día para cambiar solo ese día.";
  }
  async function asignarHorarioPersona(btn) {
    err("ht-error", "");
    const d = { trabajadorId: J.persona.id, horarioId: $("#ht-horario").value, desde: $("#ht-desde").value, hasta: $("#ht-hasta").value };
    if (!d.horarioId || !d.desde) { err("ht-error", "Elige el horario y desde cuándo."); return; }
    await llamar(btn, "adminAsignarHorario", d, () => { P.toast("Horario asignado."); return cargarHorarioPersona(); });
  }
  async function cambiarDia(btn) {
    err("ht-error", "");
    const d = { trabajadorId: J.persona.id, fecha: $("#hc-fecha").value, tramos: $("#hc-tramos").value.trim(), motivo: $("#hc-motivo").value.trim() };
    if (!d.fecha) { err("ht-error", "Elige el día."); return; }
    if (!d.tramos) { if (!confirm("¿Quitar el cambio de ese día y volver a su horario normal?")) return; d.anular = true; }
    await llamar(btn, "adminCambioDia", d, () => { P.toast(d.anular ? "Cambio quitado." : "Cambio guardado."); $("#hc-motivo").value = ""; return cargarHorarioPersona(); });
  }

  // ---------- Ausencias ----------
  async function cargarAusencias() {
    const mes = $("#au-mes").value || mesK();
    const r = await llamar(null, "adminAusencias", Object.assign({ mes: mes }, filtros()), null, { timeoutMs: 90000 });
    if (!r) return;
    J.ausencias = r;
    // Pendientes
    const tp = $("#tabla-au-pend tbody"); tp.innerHTML = "";
    r.pendientes.forEach(a => tp.appendChild(fila([{ html: "<strong>" + esc(a.nombre) + "</strong>" }, a.tipo, textoFechas(a), { class: "peq", text: a.nota || "" },
      el("td", {}, [boton("Aprobar", "ok", b => resolverAusencia(a, "APROBADA", b)), " ", boton("Rechazar", "fantasma", b => resolverAusencia(a, "RECHAZADA", b))])])));
    $("#au-pend-caja").classList.toggle("oculto", !r.pendientes.length);
    // Calendario del mes: una fila por persona, una columna por día.
    const dias = []; for (let k = r.desde; k <= r.hasta; k = P.claveDia(new Date(P.fechaDeClave(k).getTime() + 86400000))) dias.push(k);
    const porPersona = {};
    r.ausencias.filter(a => a.estado === "APROBADA" || a.estado === "SOLICITADA").forEach(a => (porPersona[a.trabajadorId] = porPersona[a.trabajadorId] || []).push(a));
    const tipos = {}; r.tipos.forEach(t => { tipos[t.id] = t; });
    const cal = $("#tabla-au-cal"); cal.innerHTML = "";
    cal.appendChild(el("thead", {}, [el("tr", {}, [el("th", { text: "Persona" })].concat(dias.map(k => { const d = P.fechaDeClave(k).getDay(); return el("th", { class: "centro" + (d === 0 || d === 6 ? " finde" : "") + (r.festivos[k] ? " fest" : ""), title: r.festivos[k] || "", text: String(Number(k.slice(8))) }); })))]));
    const cuerpo = el("tbody");
    r.vacaciones.forEach(v => {
      const lista = porPersona[v.trabajadorId] || [];
      cuerpo.appendChild(el("tr", {}, [el("td", { class: "nombre", text: v.nombre })].concat(dias.map(k => {
        const a = lista.find(x => x.desde <= k && x.hasta >= k);
        if (!a) return el("td", { class: r.festivos[k] ? "fest" : "" });
        const t = tipos[a.tipoId] || {};
        return el("td", { class: "marca" + (a.estado === "SOLICITADA" ? " solicitada" : ""), style: "background:" + (t.color || "#6B6466"), title: a.tipo + (a.estado === "SOLICITADA" ? " (pendiente)" : "") + (a.horaDesde ? " · " + a.horaDesde + "-" + a.horaHasta : "") });
      }))));
    });
    cal.appendChild(cuerpo);
    const ley = $("#au-leyenda"); ley.innerHTML = "";
    const usados = {}; r.ausencias.forEach(a => { usados[a.tipoId] = true; });
    r.tipos.filter(t => usados[t.id]).forEach(t => ley.appendChild(el("span", {}, [el("span", { class: "muestra", style: "background:" + t.color }), " " + t.nombre])));
    if (ley.children.length) ley.appendChild(el("span", { text: "Rayado: pendiente de aprobar." }));
    // Lista del mes
    const tl = $("#tabla-au-lista tbody"); tl.innerHTML = "";
    r.ausencias.forEach(a => { const e = ESTADOS_AUS[a.estado] || [a.estado, "neutro"]; tl.appendChild(fila([a.nombre, a.tipo, textoFechas(a), el("td", {}, [chip(e[0], e[1], a.respuesta)]), { class: "peq", text: a.resueltoPor || a.solicitadoPor || "" },
      el("td", {}, [a.estado === "APROBADA" || a.estado === "SOLICITADA" ? boton("Anular", "fantasma", b => anularAusencia(a, b)) : null])])); });
    vacia(tl, 6, "Sin ausencias este mes.");
    // Vacaciones
    $("#au-anio").textContent = r.desde.slice(0, 4);
    const tv = $("#tabla-au-vac tbody"); tv.innerHTML = "";
    r.vacaciones.forEach(v => tv.appendChild(fila([v.nombre, { class: "num", text: v.base }, { class: "num", text: v.derecho }, { class: "num", text: v.ajustes || "" }, { class: "num", text: v.arrastre ? v.arrastre + " (hasta " + P.fechaCorta(P.fechaDeClave(v.arrastreHasta)) + ")" : "" },
      { class: "num", text: v.disfrutados }, { class: "num", text: v.solicitados || "" }, { class: "num" + (v.pendientes < 0 ? " neg" : ""), html: "<strong>" + esc(v.pendientes) + "</strong>" },
      el("td", {}, [boton("Ajustar", "secundario", b => ajustarVacaciones(v, b))])])));
    vacia(tv, 9, "No hay personas en esta selección.");
    // Formulario
    const selT = $("#au-trab"), vt = selT.value; selT.innerHTML = "";
    trabajadores().filter(t => t.estado === "ACTIVO").forEach(t => selT.appendChild(el("option", { value: t.id, text: AP().nombreCompleto(t) }))); if (vt) selT.value = vt;
    AP().opciones("#au-tipo", r.tipos.filter(t => t.activo), null, $("#au-tipo").value);
  }
  function textoFechas(a) {
    const f = k => P.fechaCorta(P.fechaDeClave(k));
    return a.horaDesde ? f(a.desde) + ", de " + a.horaDesde + " a " + a.horaHasta : a.desde === a.hasta ? f(a.desde) : f(a.desde) + " al " + f(a.hasta) + (a.dias ? " (" + a.dias + " d)" : "");
  }
  async function resolverAusencia(a, decision, btn, forzar) {
    let respuesta = "";
    if (decision === "RECHAZADA") { respuesta = prompt("Motivo del rechazo para " + a.nombre + " (le llega por correo):"); if (!respuesta) return; }
    const r = await llamar(btn, "adminResolverAusencia", { id: a.id, decision: decision, respuesta: respuesta, forzar: !!forzar });
    if (!r) return;
    if (r.aviso) { if (confirm(r.aviso + "\n\n¿Aprobarla igualmente?")) return resolverAusencia(a, decision, btn, true); return; }
    P.toast(decision === "APROBADA" ? "Aprobada. La persona recibe el aviso." : "Rechazada."); cargarAusencias();
  }
  async function anularAusencia(a, btn) {
    const motivo = prompt("Motivo para anular la ausencia de " + a.nombre + ":");
    if (!motivo) return;
    await llamar(btn, "adminAnularAusencia", { id: a.id, motivo: motivo }, () => { P.toast("Ausencia anulada."); return cargarAusencias(); });
  }
  async function guardarAusencia(btn) {
    err("au-error", "");
    const d = { trabajadorId: $("#au-trab").value, tipoId: $("#au-tipo").value, desde: $("#au-desde").value, hasta: $("#au-hasta").value || $("#au-desde").value, nota: $("#au-nota").value.trim() };
    if ($("#au-hd").value && $("#au-hh").value) { d.horaDesde = $("#au-hd").value; d.horaHasta = $("#au-hh").value; d.hasta = d.desde; }
    if (!d.trabajadorId || !d.tipoId || !d.desde) { err("au-error", "Elige persona, tipo y fechas."); return; }
    try { d.justificante = await P.leerArchivoBase64($("#au-just").files[0], 5); } catch (e) { err("au-error", e.message); return; }
    await llamar(btn, "adminGuardarAusencia", d, () => { P.toast("Ausencia registrada."); ["#au-nota", "#au-just", "#au-hd", "#au-hh"].forEach(s => { $(s).value = ""; }); return cargarAusencias(); });
  }
  async function ajustarVacaciones(v, btn) {
    const dias = prompt("Días que se suman (o se restan con signo menos) a las vacaciones de " + v.anio + " de " + v.nombre + ":", "");
    if (dias === null || dias.trim() === "" || isNaN(Number(dias.replace(",", ".")))) return;
    const motivo = prompt("Motivo del ajuste (queda registrado):", "");
    if (!motivo) return;
    await llamar(btn, "adminAjusteVacaciones", { trabajadorId: v.trabajadorId, anio: v.anio, dias: Number(dias.replace(",", ".")), motivo: motivo }, () => { P.toast("Ajuste guardado."); return cargarAusencias(); });
  }

  // ---------- Informes ----------
  const INFORMES = [["DIARIO", "Resumen diario con horario y saldo"], ["MENSUAL", "Resumen mensual por persona"], ["FICHAJES", "Fichajes (detalle de cada registro)"], ["HORAS", "Desglose de horas (ordinarias, exceso, festivas, nocturnas)"],
    ["AUSENCIAS", "Ausencias por fecha y tipo"], ["VACACIONES", "Saldo de vacaciones"], ["INCIDENCIAS", "Avisos e incidencias de jornada"], ["PLANTILLA", "Plantilla (datos de organización)"]];
  function pintarInformes() {
    const s = $("#in-tipo"); if (!s.children.length) INFORMES.forEach(x => s.appendChild(el("option", { value: x[0], text: x[1] })));
    const t = $("#in-trab"), v = t.value; t.innerHTML = ""; t.appendChild(el("option", { value: "", text: "Todas las personas" }));
    trabajadores().forEach(x => t.appendChild(el("option", { value: x.id, text: AP().nombreCompleto(x) }))); t.value = v;
    if (!$("#in-desde").value) { $("#in-desde").value = mesK() + "-01"; $("#in-hasta").value = hoyK(); }
  }
  async function informe(btn, enviar) {
    err("in-error", "");
    const f = filtros();
    const texto = [nombreCentroId(f.centroId), (J.org && (J.org.departamentos || []).find(x => x.id === f.departamentoId) || {}).nombre, $("#in-trab").value ? $("#in-trab").selectedOptions[0].text : ""].filter(Boolean).join(" · ");
    const d = Object.assign({ tipo: $("#in-tipo").value, desde: $("#in-desde").value, hasta: $("#in-hasta").value, formato: $("#in-formato").value, trabajadorId: $("#in-trab").value, incluirBajas: $("#in-bajas").checked, enviar: !!enviar, filtroTexto: texto }, f);
    if (!d.desde || !d.hasta || d.desde > d.hasta) { err("in-error", "Indica el periodo."); return; }
    const r = await llamar(btn, "adminInforme", d, null, { timeoutMs: 180000 });
    if (!r) return;
    if (r.enviado) P.toast("Informe enviado a tu correo (" + r.filas + " filas).", 6000); else { descargar(r); P.toast("Informe descargado (" + r.filas + " filas)."); }
  }

  // ---------- Organización ----------
  async function abrirOrg() { await cargarOrg(); subpestana("org", J.sub.org); }
  function pintarOrg() {
    const o = J.org; if (!o) return;
    const s = J.sub.org;
    if (s === "centros") pintarCentros();
    if (s === "horarios") pintarHorarios();
    if (s === "festivos") pintarFestivos();
    if (s === "tipos") pintarTipos();
    if (s === "ajustes") pintarAjustes();
    if (s === "accesos") pintarAccesos();
  }
  const personasEn = campo => id => trabajadores().filter(t => t.estado === "ACTIVO" && t[campo] === id).length;
  function pintarCentros() {
    const o = J.org, tb = $("#tabla-centros tbody"); tb.innerHTML = "";
    o.centros.forEach(c => tb.appendChild(fila([{ html: "<strong>" + esc(c.nombre) + "</strong>" + (c.activo ? "" : " <span class='chip neutro'>inactivo</span>") }, c.localidad, { class: "peq", text: c.festivos || "Los de la empresa" },
      nombreHorarioId(c.horarioId) || "", c.latitud !== "" ? "Sí (" + (c.radioM || 150) + " m)" : "", { class: "num", text: personasEn("centroId")(c.id) }, el("td", {}, [boton("Editar", "secundario", () => editarCentro(c))])])));
    vacia(tb, 7, "Sin centros. Crea al menos uno para organizar a las personas por tienda o taller.");
    const ld = $("#lista-deps"); ld.innerHTML = "";
    o.departamentos.forEach(d => ld.appendChild(el("span", { class: "chip " + (d.activo ? "neutro" : ""), text: d.nombre + " · " + personasEn("departamentoId")(d.id), title: "Pulsa para renombrar o desactivar", style: "cursor:pointer", onclick: () => editarDepartamento(d) })));
    if (!o.departamentos.length) ld.appendChild(el("span", { class: "peq", text: "Sin departamentos." }));
  }
  function editarCentro(c) {
    c = c || { activo: true, ajustes: {} };
    $("#ce-id").value = c.id || ""; $("#ce-nombre").value = c.nombre || ""; $("#ce-direccion").value = c.direccion || ""; $("#ce-localidad").value = c.localidad || ""; $("#ce-provincia").value = c.provincia || "";
    $("#ce-festivos").value = c.festivos || ""; AP().opciones("#ce-horario", J.org.horarios.filter(h => h.activo || h.id === c.horarioId), "El de la empresa", c.horarioId);
    $("#ce-lat").value = c.latitud === undefined ? "" : c.latitud; $("#ce-lon").value = c.longitud === undefined ? "" : c.longitud; $("#ce-radio").value = c.radioM || "";
    const aj = c.ajustes || {};
    $("#ce-aj-canales").value = aj.canalesFichaje || ""; $("#ce-aj-geo").value = aj.geolocalizacion || ""; $("#ce-aj-saldo").value = aj.mostrarSaldoTrabajador || ""; $("#ce-aj-rec").value = aj.recordatorioFichar || ""; $("#ce-aj-int").value = aj.intercambiosTurno || "";
    $("#ce-activo").checked = c.activo !== false; err("ce-error", "");
    $("#ce-form").classList.remove("oculto"); $("#ce-nombre").focus();
  }
  async function guardarCentro(btn) {
    const c = { id: $("#ce-id").value, nombre: $("#ce-nombre").value.trim(), direccion: $("#ce-direccion").value.trim(), localidad: $("#ce-localidad").value.trim(), provincia: $("#ce-provincia").value.trim(),
      festivos: $("#ce-festivos").value.trim(), horarioId: $("#ce-horario").value, latitud: $("#ce-lat").value, longitud: $("#ce-lon").value, radioM: $("#ce-radio").value, activo: $("#ce-activo").checked,
      ajustes: { canalesFichaje: $("#ce-aj-canales").value, geolocalizacion: $("#ce-aj-geo").value, mostrarSaldoTrabajador: $("#ce-aj-saldo").value, recordatorioFichar: $("#ce-aj-rec").value, intercambiosTurno: $("#ce-aj-int").value } };
    if (!c.nombre) { err("ce-error", "Escribe el nombre del centro."); return; }
    await llamar(btn, "adminGuardarCentro", { centro: c }, async () => { P.toast("Centro guardado."); $("#ce-form").classList.add("oculto"); await cargarOrg(); pintarOrg(); });
  }
  function ubicacionActual(btn) {
    if (!navigator.geolocation) { P.toast("Este navegador no da la ubicación."); return; }
    P.ocupado(btn, true, "Localizando");
    navigator.geolocation.getCurrentPosition(p => { $("#ce-lat").value = p.coords.latitude.toFixed(6); $("#ce-lon").value = p.coords.longitude.toFixed(6); if (!$("#ce-radio").value) $("#ce-radio").value = 150; P.ocupado(btn, false); P.toast("Ubicación tomada (precisión " + Math.round(p.coords.accuracy) + " m)."); },
      e => { P.ocupado(btn, false); P.toast("No se pudo obtener la ubicación: " + e.message, 6000); }, { enableHighAccuracy: true, timeout: 15000 });
  }
  async function editarDepartamento(d) {
    const nombre = prompt("Nombre del departamento (déjalo vacío para desactivarlo):", d.nombre);
    if (nombre === null) return;
    await llamar(null, "adminGuardarDepartamento", { departamento: { id: d.id, nombre: nombre.trim() || d.nombre, activo: !!nombre.trim() } }, async () => { await cargarOrg(); pintarOrg(); });
  }
  async function nuevoDepartamento(btn) {
    const nombre = $("#dep-nombre").value.trim(); if (!nombre) return;
    await llamar(btn, "adminGuardarDepartamento", { departamento: { nombre: nombre, activo: true } }, async () => { $("#dep-nombre").value = ""; await cargarOrg(); pintarOrg(); });
  }

  // Horarios
  function pintarHorarios() {
    const o = J.org, tb = $("#tabla-horarios tbody"); tb.innerHTML = "";
    const usos = id => o.centros.filter(c => c.horarioId === id).map(c => "centro " + c.nombre);
    o.horarios.forEach(h => tb.appendChild(fila([{ html: "<span class='muestra' style='background:" + esc(h.color) + "'></span> <strong>" + esc(h.nombre) + "</strong>" + (h.activo ? "" : " <span class='chip neutro'>inactivo</span>") + (o.ajustes.horarioPorDefecto === h.id ? " <span class='chip ok'>por defecto</span>" : "") },
      h.semanas > 1 ? h.semanas + " (rota)" : "1", { class: "num", text: h.minSemana.map(m => P.minutosATexto(m)).join(" / ") }, h.margenMin === "" ? "El de la empresa" : h.margenMin + " min", { class: "peq", text: (usos(h.id) || []).join(", ") },
      el("td", {}, [boton("Editar", "secundario", () => editarHorario(h)), " ", boton("Duplicar", "fantasma", () => editarHorario(Object.assign({}, h, { id: "", nombre: h.nombre + " (copia)" })))])])));
    vacia(tb, 6, "Sin horarios. Crea uno para poder calcular el saldo de horas y los avisos.");
    AP().opciones("#ha-horario", o.horarios.filter(h => h.activo), null, $("#ha-horario").value);
    if (!$("#ha-desde").value) $("#ha-desde").value = hoyK();
    const hp = $("#ha-personas"); hp.innerHTML = "";
    const f = filtros();
    trabajadores().filter(t => t.estado === "ACTIVO" && (!f.centroId || t.centroId === f.centroId) && (!f.departamentoId || t.departamentoId === f.departamentoId))
      .forEach(t => hp.appendChild(el("label", { class: "check" }, [el("input", { type: "checkbox", class: "ha-chk", value: t.id }), el("span", { text: AP().nombreCompleto(t) })])));
  }
  function editarHorario(h) {
    h = h || { nombre: "", color: "#5B3DF5", margenMin: "", semanas: 1, inicioCiclo: "", dias: [[{}, {}, {}, {}, {}, {}, {}]] };
    J.editHorario = h;
    $("#ho-id").value = h.id || ""; $("#ho-nombre").value = h.nombre; $("#ho-color").value = h.color || "#5B3DF5"; $("#ho-margen").value = h.margenMin === "" ? "" : h.margenMin;
    $("#ho-semanas").value = String(h.dias.length); $("#ho-inicio").value = h.inicioCiclo || "";
    rejillaHorario(h.dias); err("ho-error", "");
    $("#ho-form").classList.remove("oculto"); $("#ho-nombre").focus();
  }
  function textoDia(d) { return d && d.t ? d.t : d && d.m ? String(Math.round(d.m / 60 * 100) / 100).replace(".", ",") + "h" : ""; }
  function leerDia(txt) {
    txt = String(txt || "").trim().replace(/\s+/g, " ");
    if (!txt || /^libre$/i.test(txt)) return {};
    const m = txt.match(/^(\d+(?:[.,]\d+)?)\s*h$/i);
    if (m) return { m: Math.round(Number(m[1].replace(",", ".")) * 60) };
    return { t: txt };
  }
  function rejillaHorario(dias) {
    const t = $("#ho-rejilla"); t.innerHTML = "";
    t.appendChild(el("thead", {}, [el("tr", {}, [el("th", { text: "" })].concat(DIAS.map(d => el("th", { text: d }))))]));
    const tb = el("tbody");
    dias.forEach((sem, i) => tb.appendChild(el("tr", {}, [el("th", { text: dias.length > 1 ? "Semana " + (i + 1) : "" })].concat(sem.map((d, j) => el("td", {}, [el("input", { type: "text", class: "ho-dia", "data-s": i, "data-d": j, value: textoDia(d), placeholder: i === 0 && j === 0 ? "09:00-14:00" : "", title: "Vacío = libre", oninput: totalHorario })]))))));
    t.appendChild(tb);
    totalHorario();
  }
  function leerRejilla() {
    const n = Number($("#ho-semanas").value) || 1, dias = [];
    for (let i = 0; i < n; i++) { dias.push([]); for (let j = 0; j < 7; j++) { const inp = P.$$(".ho-dia").find(x => Number(x.dataset.s) === i && Number(x.dataset.d) === j); dias[i].push(leerDia(inp ? inp.value : "")); } }
    return dias;
  }
  function minutosDia(d) {
    if (d.m) return d.m;
    if (!d.t) return 0;
    return d.t.split(",").reduce((s, tr) => { const m = tr.trim().match(/^(\d{1,2}):(\d{2})\s*-\s*(\d{1,2}):(\d{2})$/); return m ? s + Math.max(0, (Number(m[3]) * 60 + Number(m[4])) - (Number(m[1]) * 60 + Number(m[2]))) : NaN; }, 0);
  }
  function totalHorario() {
    const dias = leerRejilla();
    const tot = dias.map(sem => sem.reduce((s, d) => s + minutosDia(d), 0));
    $("#ho-total").textContent = tot.some(isNaN) ? "Revisa el formato de algún día: 09:00-14:00, 17:00-20:00 o 8h." : "Horas por semana: " + tot.map(m => P.minutosATexto(m)).join(" / ") + ".";
  }
  function cambiarSemanas() {
    const actual = leerRejilla(), n = Number($("#ho-semanas").value) || 1;
    while (actual.length < n) actual.push(JSON.parse(JSON.stringify(actual[actual.length - 1] || [{}, {}, {}, {}, {}, {}, {}])));
    rejillaHorario(actual.slice(0, n));
  }
  async function guardarHorario(btn) {
    const h = { id: $("#ho-id").value, nombre: $("#ho-nombre").value.trim(), color: $("#ho-color").value, margenMin: $("#ho-margen").value, inicioCiclo: $("#ho-inicio").value, dias: leerRejilla(), activo: true };
    if (!h.nombre) { err("ho-error", "Escribe el nombre del horario."); return; }
    if (h.dias.length > 1 && !h.inicioCiclo) { err("ho-error", "Con varias semanas, indica el lunes en que empieza la semana 1 del ciclo."); return; }
    await llamar(btn, "adminGuardarHorario", { horario: h }, async () => { P.toast("Horario guardado."); $("#ho-form").classList.add("oculto"); await cargarOrg(); pintarOrg(); });
  }
  async function asignarVarios(btn) {
    err("ha-error", "");
    const ids = P.$$(".ha-chk:checked").map(c => c.value);
    const d = { trabajadorIds: ids, horarioId: $("#ha-horario").value, desde: $("#ha-desde").value, hasta: $("#ha-hasta").value };
    if (!ids.length || !d.horarioId || !d.desde) { err("ha-error", "Marca las personas, el horario y la fecha de inicio."); return; }
    await llamar(btn, "adminAsignarHorario", d, () => { P.toast("Horario asignado a " + ids.length + " persona(s)."); P.$$(".ha-chk").forEach(c => { c.checked = false; }); });
  }

  // Festivos
  function pintarFestivos() {
    const o = J.org, lista = $("#lista-festivos"); lista.innerHTML = "";
    const dl = $("#fe-cal-lista"); dl.innerHTML = "";
    const nombres = Object.keys(o.calendarios).sort();
    nombres.forEach(c => dl.appendChild(el("option", { value: c })));
    const anio = String(new Date().getFullYear());
    nombres.forEach(c => {
      const fs = o.calendarios[c].filter(f => f.fecha >= anio);
      const tabla = el("table", { class: "tabla" }, [el("tbody", {}, fs.map(f => fila([P.diaCorto(f.fecha) + " · " + P.fechaCorta(P.fechaDeClave(f.fecha)), f.descripcion, el("td", {}, [boton("Quitar", "fantasma", b => borrarFestivo(c, f.fecha, b))])])))]);
      lista.appendChild(el("details", { open: nombres.length < 4 }, [el("summary", { html: "<strong>" + esc(c) + "</strong> · " + fs.length + " festivo(s) desde " + anio }), tabla]));
    });
    if (!nombres.length) lista.appendChild(el("p", { class: "peq", text: "Sin festivos cargados." }));
  }
  async function guardarFestivo(btn) {
    err("fe-error2", "");
    const f = { calendario: $("#fe-cal").value.trim(), fecha: $("#fe-fecha").value, descripcion: $("#fe-desc").value.trim() };
    if (!f.calendario || !f.fecha || !f.descripcion) { err("fe-error2", "Indica calendario, fecha y descripción."); return; }
    await llamar(btn, "adminGuardarFestivo", { festivo: f }, async () => { $("#fe-desc").value = ""; P.toast("Festivo añadido."); await cargarOrg(); pintarOrg(); });
  }
  async function borrarFestivo(cal, fecha, btn) {
    if (!confirm("¿Quitar el festivo del " + P.fechaCorta(P.fechaDeClave(fecha)) + " del calendario " + cal + "?")) return;
    await llamar(btn, "adminBorrarFestivo", { calendario: cal, fecha: fecha }, async () => { await cargarOrg(); pintarOrg(); });
  }

  // Tipos de ausencia
  function pintarTipos() {
    const tb = $("#tabla-tipos tbody"); tb.innerHTML = "";
    const si = v => v ? "Sí" : "";
    J.org.tiposAusencia.forEach(t => tb.appendChild(fila([{ html: "<span class='muestra' style='background:" + esc(t.color) + "'></span> " + esc(t.nombre) + (t.activo ? "" : " <span class='chip neutro'>inactivo</span>") }, si(t.validacion), si(t.descuentaVacaciones), si(t.retribuido), si(t.cubre), si(t.porHoras), t.diasReferencia === "" ? "" : String(t.diasReferencia),
      el("td", {}, [boton("Editar", "secundario", () => editarTipo(t))])])));
  }
  function editarTipo(t) {
    t = t || { nombre: "", color: "#6B6466", validacion: true, descuentaVacaciones: false, retribuido: true, cubre: true, porHoras: false, justificante: false, activo: true, diasReferencia: "" };
    $("#ta-id").value = t.id || ""; $("#ta-nombre").value = t.nombre; $("#ta-color").value = t.color || "#6B6466"; $("#ta-dias").value = t.diasReferencia;
    [["validacion", "validacion"], ["vac", "descuentaVacaciones"], ["retr", "retribuido"], ["cubre", "cubre"], ["horas", "porHoras"], ["just", "justificante"], ["activo", "activo"]].forEach(p => { $("#ta-" + p[0]).checked = !!t[p[1]]; });
    err("ta-error", ""); $("#ta-form").classList.remove("oculto"); $("#ta-nombre").focus();
  }
  async function guardarTipo(btn) {
    const t = { id: $("#ta-id").value, nombre: $("#ta-nombre").value.trim(), color: $("#ta-color").value, diasReferencia: $("#ta-dias").value, validacion: $("#ta-validacion").checked, descuentaVacaciones: $("#ta-vac").checked,
      retribuido: $("#ta-retr").checked, cubre: $("#ta-cubre").checked, porHoras: $("#ta-horas").checked, justificante: $("#ta-just").checked, activo: $("#ta-activo").checked };
    if (!t.nombre) { err("ta-error", "Escribe el nombre."); return; }
    await llamar(btn, "adminGuardarTipoAusencia", { tipo: t }, async () => { P.toast("Tipo guardado."); $("#ta-form").classList.add("oculto"); await cargarOrg(); pintarOrg(); });
  }

  // Ajustes
  function pintarAjustes() {
    const o = J.org, c = $("#aj-campos"); c.innerHTML = "";
    const tipos = o.tiposIncidencia || {};
    Object.keys(ETIQUETAS_AJUSTES).forEach(k => {
      if (!(k in o.ajustes)) return;
      const v = o.ajustes[k];
      let control;
      if (k === "horarioPorDefecto") { control = el("select", { id: "aj-" + k }); control.appendChild(el("option", { value: "", text: "Ninguno" })); o.horarios.filter(h => h.activo).forEach(h => control.appendChild(el("option", { value: h.id, text: h.nombre }))); control.value = v; }
      else if (k === "avisosActivos") {
        const act = v.split(",").map(x => x.trim().toUpperCase());
        control = el("div", { id: "aj-" + k, class: "fila compacta" }, Object.keys(tipos).filter(t => t !== "NO_LLEGADA").map(t => el("label", { class: "check" }, [el("input", { type: "checkbox", value: t, checked: act.indexOf(t) >= 0 }), el("span", { text: tipos[t] })])));
      } else if (OPCIONES_AJUSTES[k]) { control = el("select", { id: "aj-" + k }, OPCIONES_AJUSTES[k].map(op => el("option", { value: op[0], text: op[1] }))); control.value = v || OPCIONES_AJUSTES[k][0][0]; }
      else control = el("input", { type: k === "inicioSaldos" ? "date" : /Min$|Dias$|Solapes$/.test(k) ? "number" : "text", id: "aj-" + k, value: v });
      c.appendChild(el("div", { class: "campo" }, [el("label", { for: "aj-" + k, text: ETIQUETAS_AJUSTES[k] }), control, o.descripcionAjustes[k] ? el("div", { class: "ayuda", text: o.descripcionAjustes[k] }) : null]));
    });
  }
  async function guardarAjustes(btn) {
    err("aj-error", "");
    const aj = {};
    Object.keys(ETIQUETAS_AJUSTES).forEach(k => {
      const n = $("#aj-" + k); if (!n) return;
      aj[k] = k === "avisosActivos" ? P.$$("input:checked", n).map(i => i.value).join(",") : n.value;
      if (aj[k] === String(J.org.ajustes[k])) delete aj[k];
    });
    if (!Object.keys(aj).length) { P.toast("No hay cambios."); return; }
    await llamar(btn, "adminGuardarAjustes", { ajustes: aj }, async r => { P.toast(r.cambiados + " ajuste(s) guardados."); await cargarOrg(); pintarOrg(); });
  }

  // Responsables y tabletas
  function pintarAccesos() {
    const o = J.org, tb = $("#tabla-ambitos tbody"); tb.innerHTML = "";
    const nd = id => ((o.departamentos || []).find(x => x.id === id) || {}).nombre || id;
    o.ambitos.forEach(a => tb.appendChild(fila([a.email, a.centros.map(nombreCentroId).join(", ") || "Todos", a.departamentos.map(nd).join(", ") || "Todos",
      el("td", {}, [boton("Editar", "secundario", () => editarAmbito(a))])])));
    vacia(tb, 4, "Todos los administradores ven toda la empresa.");
    const marcas = (id, lista, sel) => { const n = $(id); n.innerHTML = ""; lista.forEach(x => n.appendChild(el("label", { class: "check" }, [el("input", { type: "checkbox", value: x.id, checked: sel.indexOf(x.id) >= 0 }), el("span", { text: x.nombre })]))); };
    marcas("#am-centros", o.centros.filter(c => c.activo), []); marcas("#am-deps", o.departamentos.filter(c => c.activo), []);
    const tt = $("#tabla-tabletas tbody"); tt.innerHTML = "";
    (o.dispositivos || []).forEach(d => tt.appendChild(fila([d.nombre + (d.activo ? "" : " (desactivada)"), nombreCentroId(d.centroId) || "Todos", d.creado ? P.fechaCorta(d.creado) : "", d.ultimoUso ? P.fechaCorta(d.ultimoUso) + " " + P.horaCorta(d.ultimoUso) : "Sin uso",
      el("td", {}, [d.activo ? boton("Desactivar", "fantasma", b => desactivarTableta(d, b)) : null])])));
    vacia(tt, 5, "Sin tabletas.");
    AP().opciones("#tb-centro", o.centros.filter(c => c.activo), "Cualquier centro", $("#tb-centro").value);
  }
  function editarAmbito(a) {
    $("#am-email").value = a.email;
    P.$$("#am-centros input").forEach(i => { i.checked = a.centros.indexOf(i.value) >= 0; });
    P.$$("#am-deps input").forEach(i => { i.checked = a.departamentos.indexOf(i.value) >= 0; });
    $("#am-email").focus();
  }
  async function guardarAmbito(btn) {
    err("am-error", "");
    const a = { email: $("#am-email").value.trim().toLowerCase(), centros: P.$$("#am-centros input:checked").map(i => i.value), departamentos: P.$$("#am-deps input:checked").map(i => i.value) };
    if (!a.email) { err("am-error", "Escribe el email del responsable."); return; }
    if ((AP().A.admins || []).indexOf(a.email) < 0) P.toast("Recuerda añadir este email a adminsEmails en la hoja Config para que pueda entrar.", 8000);
    await llamar(btn, "adminGuardarAmbito", { ambito: a }, async () => { P.toast("Responsable guardado."); $("#am-email").value = ""; await cargarOrg(); pintarOrg(); });
  }
  async function crearTableta(btn) {
    const nombre = $("#tb-nombre").value.trim(); if (!nombre) { P.toast("Pon un nombre a la tableta."); return; }
    await llamar(btn, "adminCrearDispositivo", { nombre: nombre, centroId: $("#tb-centro").value }, async r => {
      const ok = $("#tb-ok"); ok.innerHTML = "";
      ok.appendChild(el("p", { html: "<strong>Tableta creada.</strong> Abre este enlace una sola vez en la tableta (no lo compartas: quien lo tenga puede usarla para fichar con código y PIN). Por seguridad no se vuelve a mostrar." }));
      ok.appendChild(el("input", { type: "text", value: r.url, readonly: true, onclick: e => e.target.select(), style: "width:100%" }));
      ok.appendChild(boton("Copiar enlace", "", () => { navigator.clipboard.writeText(r.url).then(() => P.toast("Copiado.")); }));
      ok.classList.remove("oculto"); $("#tb-nombre").value = "";
      await cargarOrg(); pintarOrg();
    });
  }
  async function desactivarTableta(d, btn) {
    if (!confirm("¿Desactivar la tableta " + d.nombre + "? Dejará de poder fichar.")) return;
    await llamar(btn, "adminDesactivarDispositivo", { id: d.id }, async () => { await cargarOrg(); pintarOrg(); });
  }

  // ---------- Integración con admin.js ----------
  function alAbrir(p) {
    clearInterval(J.timerHoy);
    if (p === "hoy") { pintarAvisosAdmin(); cargarHoy(); J.timerHoy = setInterval(() => { if (!document.hidden) cargarHoy(); }, 60000); }
    if (p === "jornada") subpestana("jornada", J.sub.jornada);
    if (p === "ausencias") cargarAusencias();
    if (p === "informes") pintarInformes();
    if (p === "organizacion") abrirOrg();
  }
  function trasRecargar() {
    if (!J.org) cargarOrg().then(() => { if (AP().A.resumen) AP().pintarTrabajadores(); });
    // Contador de pendientes en la pestaña Hoy aunque no esté abierta.
    P.api("adminPresencia", Object.assign({ sesion: S() }, filtros())).then(r => { J.presencia = r; const p = r.pendientes || {}; const n = (p.solicitudes || 0) + (p.ausencias || 0) + (p.intercambios || 0); const c = $("#n-pendientes"); c.textContent = n; c.classList.toggle("oculto", !n); }).catch(() => {});
  }
  function filtrosCambiados() {
    const activa = (P.$$(".pestanas button.activa")[0] || {}).dataset;
    const p = activa ? activa.p : "";
    if (p === "hoy") cargarHoy();
    if (p === "jornada") { AP().cargarJornada(); if (J.sub.jornada === "saldos") cargarSaldos(); if (J.sub.jornada === "avisos") cargarAvisos(); if (J.sub.jornada === "planificador") cargarPlan(); }
    if (p === "ausencias") cargarAusencias();
    if (p === "organizacion" && J.sub.org === "horarios") pintarHorarios();
  }

  document.addEventListener("DOMContentLoaded", () => {
    const hoy = new Date();
    $("#sc-mes").value = P.claveDia(new Date(hoy.getFullYear(), hoy.getMonth() - 1, 15)).slice(0, 7);
    $("#au-mes").value = mesK();
    $("#av-hasta").value = P.claveDia(new Date(hoy.getTime() - 86400000)); $("#av-desde").value = P.claveDia(new Date(hoy.getTime() - 14 * 86400000));
    $("#jo-sub").addEventListener("click", e => { const b = e.target.closest("button"); if (b) subpestana("jornada", b.dataset.s); });
    $("#org-sub").addEventListener("click", e => { const b = e.target.closest("button"); if (b) subpestana("org", b.dataset.s); });
    $("#f-centro").addEventListener("change", filtrosCambiados); $("#f-dep").addEventListener("change", filtrosCambiados);
    $("#btn-sc-cargar").addEventListener("click", cargarSaldos); $("#sc-mes").addEventListener("change", cargarSaldos);
    $("#btn-sc-cerrar").addEventListener("click", e => cerrarMes(e.currentTarget));
    $("#btn-sc-gestoria").addEventListener("click", e => enviarGestoria(e.currentTarget));
    $("#btn-sc-aj-guardar").addEventListener("click", e => guardarAjuste(e.currentTarget));
    $("#btn-sc-aj-cancelar").addEventListener("click", () => { $("#sc-aj").classList.add("oculto"); J.ajuste = null; });
    $("#pl-desde").addEventListener("change", () => { $("#pl-desde").value = lunesDe($("#pl-desde").value || hoyK()); cargarPlan(); });
    $("#pl-dias").addEventListener("change", cargarPlan);
    $("#btn-pl-ant").addEventListener("click", () => { $("#pl-desde").value = sumarDias($("#pl-desde").value || lunesDe(hoyK()), -7); cargarPlan(); });
    $("#btn-pl-sig").addEventListener("click", () => { $("#pl-desde").value = sumarDias($("#pl-desde").value || lunesDe(hoyK()), 7); cargarPlan(); });
    $("#btn-pl-imprimir").addEventListener("click", () => window.print());
    $("#btn-pl-ed-guardar").addEventListener("click", e => guardarCelda(e.currentTarget, false));
    $("#btn-pl-ed-quitar").addEventListener("click", e => guardarCelda(e.currentTarget, true));
    $("#btn-pl-ed-cancelar").addEventListener("click", () => { $("#pl-edit").classList.add("oculto"); J.planCelda = null; });
    $("#btn-pl-copiar").addEventListener("click", e => copiarSemana(e.currentTarget));
    $("#btn-adm-avisos").addEventListener("click", e => cambiarAvisosAdmin(e.currentTarget));
    $("#btn-av-cargar").addEventListener("click", cargarAvisos); $("#av-revisadas").addEventListener("change", cargarAvisos);
    $("#av-todos").addEventListener("change", e => P.$$(".av-chk").forEach(c => { c.checked = e.target.checked; }));
    $("#btn-av-revisar").addEventListener("click", e => revisarAvisos(e.currentTarget));
    $("#ht-mes").addEventListener("change", cargarHorarioPersona);
    $("#btn-ht-asignar").addEventListener("click", e => asignarHorarioPersona(e.currentTarget));
    $("#btn-hc-guardar").addEventListener("click", e => cambiarDia(e.currentTarget));
    $("#btn-au-cargar").addEventListener("click", cargarAusencias); $("#au-mes").addEventListener("change", cargarAusencias);
    $("#btn-au-guardar").addEventListener("click", e => guardarAusencia(e.currentTarget));
    $("#au-desde").addEventListener("change", () => { if (!$("#au-hasta").value || $("#au-hasta").value < $("#au-desde").value) $("#au-hasta").value = $("#au-desde").value; });
    $("#btn-in-descargar").addEventListener("click", e => informe(e.currentTarget, false));
    $("#btn-in-enviar").addEventListener("click", e => informe(e.currentTarget, true));
    $("#btn-ce-nuevo").addEventListener("click", () => editarCentro(null));
    $("#btn-ce-guardar").addEventListener("click", e => guardarCentro(e.currentTarget));
    $("#btn-ce-cancelar").addEventListener("click", () => $("#ce-form").classList.add("oculto"));
    $("#btn-ce-aqui").addEventListener("click", e => ubicacionActual(e.currentTarget));
    $("#btn-dep-guardar").addEventListener("click", e => nuevoDepartamento(e.currentTarget));
    $("#btn-ho-nuevo").addEventListener("click", () => editarHorario(null));
    $("#ho-semanas").addEventListener("change", cambiarSemanas);
    $("#btn-ho-guardar").addEventListener("click", e => guardarHorario(e.currentTarget));
    $("#btn-ho-cancelar").addEventListener("click", () => $("#ho-form").classList.add("oculto"));
    $("#btn-ha-asignar").addEventListener("click", e => asignarVarios(e.currentTarget));
    $("#btn-fe-guardar").addEventListener("click", e => guardarFestivo(e.currentTarget));
    $("#btn-ta-nuevo").addEventListener("click", () => editarTipo(null));
    $("#btn-ta-guardar").addEventListener("click", e => guardarTipo(e.currentTarget));
    $("#btn-ta-cancelar").addEventListener("click", () => $("#ta-form").classList.add("oculto"));
    $("#btn-aj-guardar").addEventListener("click", e => guardarAjustes(e.currentTarget));
    $("#btn-am-guardar").addEventListener("click", e => guardarAmbito(e.currentTarget));
    $("#btn-tb-crear").addEventListener("click", e => crearTableta(e.currentTarget));
    subpestana("jornada", "registro"); subpestana("org", "centros");
  });

  window.AdminJornada = { alAbrir, trasRecargar, filtros, horarioPersona, refrescarPendientes };
})();
