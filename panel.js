/* Panel de administración (propuesta): un solo cuadro de mando con menú lateral, bandeja de pendientes
   y fichas laterales. Usa el mismo servidor y la misma sesión que admin.html. Con ?demo=1 simula el servidor. */
(function () {
  "use strict";
  const P = window.Portal, C = window.CONFIG || {};
  const $ = P.$, $$ = P.$$, el = P.el, esc = P.esc;
  const DEMO = !!window.PANEL_DEMO;

  // ---------- Estado ----------
  const S = { sesion: null, email: "", empresa: {}, catalogo: [], org: null, ambito: { global: true }, resumen: null, presencia: null, vista: "", sub: {}, cache: {}, timerHoy: null, filtros: { centroId: "", departamentoId: "" } };
  const TEXTO_DOC = { OK: "Completo", PENDIENTE_EMPRESA: "Falta la firma de la empresa", FALTA: "Falta", CADUCADO: "Caducado", VERSION_ANTIGUA: "Versión antigua", NO_APLICA: "No aplica" };
  const CLASE_DOC = { OK: "ok", PENDIENTE_EMPRESA: "aviso", FALTA: "error", CADUCADO: "error", VERSION_ANTIGUA: "error", NO_APLICA: "neutro" };
  const GRUPOS = { TRABAJANDO: ["Trabajando", "ok"], EN_PAUSA: ["En pausa", "aviso"], NO_HA_LLEGADO: ["No ha llegado", "error"], PENDIENTE: ["Aún no empieza", "neutro"], TERMINADO: ["Ha terminado", "neutro"], AUSENTE: ["Ausente", "azul"], LIBRE: ["Libre hoy", "neutro"] };
  const CONFORMIDAD = { PENDIENTE: ["Pendiente", "neutro"], CONFORME: ["Conforme", "ok"], NO_CONFORME: ["No conforme", "error"], DESACTUALIZADA: ["Por reconfirmar", "aviso"] };
  const ESTADOS_AUS = { SOLICITADA: ["Pendiente", "aviso"], APROBADA: ["Aprobada", "ok"], RECHAZADA: ["Rechazada", "error"], ANULADA: ["Anulada", "neutro"] };
  const DIAS = ["Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado", "Domingo"];
  const MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];

  // ---------- Ayudantes ----------
  const hoyK = () => P.claveDia(new Date());
  const mesK = () => hoyK().slice(0, 7);
  const mesAnterior = m => { const d = P.fechaDeClave((m || mesK()) + "-01"); d.setMonth(d.getMonth() - 1); return P.claveDia(d).slice(0, 7); };
  const mesSiguiente = m => { const d = P.fechaDeClave((m || mesK()) + "-01"); d.setMonth(d.getMonth() + 1); return P.claveDia(d).slice(0, 7); };
  const sumarDias = (k, n) => { const d = P.fechaDeClave(k); d.setDate(d.getDate() + n); return P.claveDia(d); };
  const lunesDe = k => { const d = P.fechaDeClave(k); d.setDate(d.getDate() - (d.getDay() + 6) % 7); return P.claveDia(d); };
  const finMesK = m => P.claveDia(new Date(Number(m.slice(0, 4)), Number(m.slice(5, 7)), 0, 12));
  const mesTexto = m => MESES[Number(m.slice(5, 7)) - 1] + " de " + m.slice(0, 4);
  const mesCorto = m => MESES[Number(m.slice(5, 7)) - 1].slice(0, 3) + " " + m.slice(0, 4);
  const fechaK = k => P.fechaCorta(P.fechaDeClave(k));
  const diaLargo = k => { const d = P.fechaDeClave(k); return DIAS[(d.getDay() + 6) % 7].toLowerCase() + " " + d.getDate() + " de " + MESES[d.getMonth()]; };
  const global = () => !S.ambito || S.ambito.global !== false;
  const nombreCompleto = t => (t.nombre || "") + " " + (t.apellidos || "");
  const trabajadores = () => (S.resumen && S.resumen.trabajadores) || [];
  const trabajadorPorId = id => trabajadores().find(t => t.id === id);
  const nombreCentro = id => ((S.org && S.org.centros || []).find(c => c.id === id) || {}).nombre || "";
  const nombreDep = id => ((S.org && S.org.departamentos || []).find(c => c.id === id) || {}).nombre || "";
  const nombreHorario = id => ((S.org && S.org.horarios || []).find(c => c.id === id) || {}).nombre || "";
  const hayCentros = () => !!(S.org && (S.org.centros || []).filter(c => c.activo).length);
  function filtros() { return { centroId: S.filtros.centroId, departamentoId: S.filtros.departamentoId }; }
  function enFiltro(t) { const f = S.filtros; return (!f.centroId || t.centroId === f.centroId) && (!f.departamentoId || t.departamentoId === f.departamentoId); }
  function activos() { return trabajadores().filter(t => t.estado === "ACTIVO" && !t.suprimido && enFiltro(t)); }
  function iniciales(n) { return String(n || "").trim().split(/\s+/).slice(0, 2).map(x => x[0] || "").join("").toUpperCase(); }
  function colorDe(s) { let h = 0; for (let i = 0; i < String(s).length; i++) h = (h * 31 + String(s).charCodeAt(i)) % 6; return "c" + h; }
  function hace(iso) {
    const d = new Date(iso), ms = Date.now() - d.getTime(), min = Math.round(ms / 60000);
    if (isNaN(min)) return "";
    if (min < 1) return "ahora mismo";
    if (min < 60) return "hace " + min + " min";
    const h = Math.round(min / 60); if (h < 24) return "hace " + h + " h";
    const dias = Math.round(h / 24); if (dias === 1) return "ayer";
    if (dias < 7) return "hace " + dias + " días";
    return P.fechaCorta(d);
  }
  function textoFechas(a) { return a.horaDesde ? fechaK(a.desde) + ", de " + a.horaDesde + " a " + a.horaHasta : a.desde === a.hasta ? fechaK(a.desde) : "del " + fechaK(a.desde) + " al " + fechaK(a.hasta) + (a.dias ? " (" + a.dias + " d)" : ""); }
  function horasAMin(txt) { const s = String(txt || "").trim().replace(",", "."); const m = s.match(/^([+-]?)(\d{1,4})(?::(\d{1,2}))?$/); if (m) return (m[1] === "-" ? -1 : 1) * (Number(m[2]) * 60 + Number(m[3] || 0)); const n = Number(s); return isNaN(n) ? NaN : Math.round(n * 60); }
  function descargarTexto(nombre, texto, mime) { const a = el("a", { href: URL.createObjectURL(new Blob([texto], { type: mime || "text/csv;charset=utf-8" })), download: nombre }); document.body.appendChild(a); a.click(); a.remove(); }

  // ---------- Pequeños constructores de interfaz ----------
  function ico(id, clase) { const s = document.createElementNS("http://www.w3.org/2000/svg", "svg"); s.setAttribute("class", "ico" + (clase ? " " + clase : "")); s.setAttribute("aria-hidden", "true"); const u = document.createElementNS("http://www.w3.org/2000/svg", "use"); u.setAttribute("href", "#i-" + id); s.appendChild(u); return s; }
  function chip(texto, clase, titulo) { return el("span", { class: "chip " + (clase || "neutro"), text: texto, title: titulo || null }); }
  function boton(texto, clase, fn, icono) { const b = el("button", { type: "button", class: "btn " + (clase || "secundario") }, [icono ? ico(icono) : null, texto]); if (fn) b.addEventListener("click", e => fn(e.currentTarget, e)); return b; }
  function circulo(icono, clase) { return el("span", { class: "icono-circulo " + (clase || "") }, [ico(icono)]); }
  function avatar(nombre) { return el("span", { class: "avatar-peq " + colorDe(nombre), text: iniciales(nombre), "aria-hidden": "true" }); }
  function ayuda(texto) { return el("button", { type: "button", class: "ayuda-ico", "data-tip": texto, "aria-label": texto, text: "?" }); }
  function campo(etiqueta, input, extra) { const id = input.id || ("c" + Math.random().toString(36).slice(2, 8)); input.id = id; return el("div", { class: "campo" }, [el("label", { for: id, text: etiqueta }), input, extra ? el("div", { class: "ayuda", text: extra }) : null]); }
  function entrada(tipo, valor, attrs) { const i = el("input", Object.assign({ type: tipo || "text" }, attrs || {})); if (valor !== undefined && valor !== null) i.value = valor; return i; }
  function selector(lista, valor, vacio, attrs) { const s = el("select", attrs || {}); if (vacio !== null && vacio !== undefined) s.appendChild(el("option", { value: "", text: vacio })); (lista || []).forEach(o => s.appendChild(el("option", { value: o.id !== undefined ? o.id : o[0], text: o.nombre !== undefined ? o.nombre : o[1] }))); s.value = valor || ""; if (s.selectedIndex < 0 && s.options.length) s.selectedIndex = 0; return s; }
  function tabla(cabeceras, clase) { const t = el("table", { class: "tabla " + (clase || "") }); t.appendChild(el("thead", {}, [el("tr", {}, cabeceras.map(h => typeof h === "string" ? el("th", { text: h }) : el("th", h)))])); t.appendChild(el("tbody")); return t; }
  function fila(celdas, attrs) { return el("tr", attrs || {}, celdas.map(c => c && c.nodeType ? c : el("td", typeof c === "object" && c !== null ? c : { text: c === undefined || c === null ? "" : String(c) }))); }
  function vacia(tb, n, texto) { if (!tb.children.length) tb.appendChild(el("tr", {}, [el("td", { colspan: n, class: "peq", text: texto })])); }
  function cargandoEn(nodo, texto) { nodo.innerHTML = ""; nodo.appendChild(el("div", { class: "cargando-caja" }, [el("span", { class: "cargando" }), texto || "Cargando"])); }
  function vacio(texto, icono) { return el("div", { class: "vacio" }, [circulo(icono || "check", "ok"), el("span", { text: texto })]); }
  function celdaPersona(nombre, sub) { return el("td", {}, [el("div", { class: "persona-celda" }, [avatar(nombre), el("div", {}, [el("strong", { text: nombre }), sub ? el("div", { class: "peq", text: sub }) : null])])]); }
  function navMes(mes, alCambiar) {
    const txt = el("strong", { text: mesTexto(mes) });
    const inp = entrada("month", mes, { "aria-label": "Mes" });
    const n = el("span", { class: "nav-mes" }, [
      el("button", { type: "button", class: "btn-icono redondo", "aria-label": "Mes anterior", onclick: () => alCambiar(mesAnterior(inp.value)) }, [ico("izq")]),
      el("button", { type: "button", class: "btn blanco medio", style: "padding:6px 10px;min-height:0", "aria-label": "Elegir mes", onclick: () => { try { inp.showPicker(); } catch (e) { inp.focus(); } } }, [txt]), inp,
      el("button", { type: "button", class: "btn-icono redondo", "aria-label": "Mes siguiente", onclick: () => alCambiar(mesSiguiente(inp.value)) }, [ico("der")])]);
    inp.addEventListener("change", () => { if (inp.value) alCambiar(inp.value); });
    return n;
  }

  // ---------- Servidor ----------
  async function api(accion, datos, op) { return P.api(accion, Object.assign({ sesion: S.sesion }, datos || {}), op); }
  async function llamar(btn, accion, datos, ok, op) {
    if (btn) P.ocupado(btn, true, "");
    try { const r = await api(accion, datos, op); if (ok) await ok(r); return r; }
    catch (e) { P.toast(e.message, 7000); return null; }
    finally { if (btn) P.ocupado(btn, false); }
  }
  function cacheGet(clave, maxMs) { const c = S.cache[clave]; return c && Date.now() - c.t < (maxMs || 60000) ? c.v : null; }
  function cachePut(clave, v) { S.cache[clave] = { t: Date.now(), v: v }; return v; }
  function cacheBorrar(prefijo) { Object.keys(S.cache).forEach(k => { if (!prefijo || k.indexOf(prefijo) === 0) delete S.cache[k]; }); }
  async function conCache(clave, maxMs, fn) { const c = cacheGet(clave, maxMs); if (c) return c; return cachePut(clave, await fn()); }
  const claveF = () => "|" + S.filtros.centroId + "|" + S.filtros.departamentoId;

  // ---------- Diálogos ----------
  const dialogo = (function () {
    const d = $("#dialogo"), si = $("#dialogo-si"), no = $("#dialogo-no"), campoD = $("#dialogo-campo"), input = $("#dialogo-input");
    let resolver = null;
    function abrir(op) {
      $("#dialogo-titulo").textContent = op.titulo || "";
      $("#dialogo-texto").textContent = op.texto || "";
      si.textContent = op.ok || "Aceptar"; si.className = "btn " + (op.peligro ? "peligro" : "");
      no.textContent = op.cancelar || "Cancelar";
      campoD.classList.toggle("oculto", !op.pregunta);
      if (op.pregunta) { $("#dialogo-etiqueta").textContent = op.etiqueta || ""; input.value = op.valor || ""; input.type = op.tipo || "text"; }
      return new Promise(res => { resolver = res; d.showModal(); if (op.pregunta) input.focus(); else si.focus(); });
    }
    function cerrar(v) { if (!resolver) return; const r = resolver; resolver = null; d.close(); r(v); }
    si.addEventListener("click", () => { if (!campoD.classList.contains("oculto")) { const v = input.value.trim(); if (input.required && !v) { input.focus(); return; } cerrar(v); } else cerrar(true); });
    no.addEventListener("click", () => cerrar(null));
    d.addEventListener("cancel", e => { e.preventDefault(); cerrar(null); });
    input.addEventListener("keydown", e => { if (e.key === "Enter") { e.preventDefault(); si.click(); } });
    return {
      confirmar: (titulo, texto, op) => abrir(Object.assign({ titulo, texto }, op || {})).then(v => v === true),
      preguntar: (titulo, texto, op) => { input.required = !!(op && op.requerido); return abrir(Object.assign({ titulo, texto, pregunta: true }, op || {})); }
    };
  })();

  // ---------- Menú emergente ----------
  let menuAbierto = null;
  function cerrarMenu() { if (menuAbierto) { menuAbierto.remove(); menuAbierto = null; } }
  function menuEmergente(ancla, items, titulo) {
    cerrarMenu();
    const m = el("div", { class: "menu-emergente", role: "menu" });
    if (titulo) m.appendChild(el("div", { class: "titulo", text: titulo }));
    items.forEach(it => {
      if (it === "-") { m.appendChild(el("div", { class: "sep" })); return; }
      const n = it.href ? el("a", { href: it.href, role: "menuitem", class: it.clase || "" }, [it.icono ? ico(it.icono) : null, it.texto]) : el("button", { type: "button", role: "menuitem", class: it.clase || "" }, [it.icono ? ico(it.icono) : null, it.texto]);
      if (it.fn) n.addEventListener("click", () => { cerrarMenu(); it.fn(); });
      m.appendChild(n);
    });
    document.body.appendChild(m);
    const r = ancla.getBoundingClientRect(), mw = m.offsetWidth, mh = m.offsetHeight;
    let left = r.left + window.scrollX, top = r.bottom + window.scrollY + 4;
    if (left + mw > window.innerWidth - 8) left = Math.max(8, window.innerWidth - mw - 8 + window.scrollX);
    if (r.bottom + mh > window.innerHeight - 8) top = r.top + window.scrollY - mh - 4;
    m.style.left = left + "px"; m.style.top = top + "px";
    menuAbierto = m;
    const primero = m.querySelector("button, a"); if (primero) primero.focus();
    setTimeout(() => document.addEventListener("click", cerrarMenu, { once: true }), 0);
    m.addEventListener("keydown", e => { if (e.key === "Escape") { cerrarMenu(); ancla.focus(); } });
  }

  // ---------- Cajón lateral ----------
  const cajon = (function () {
    const n = $("#cajon"), velo = $("#velo"), cuerpo = $("#cajon-cuerpo"), pie = $("#cajon-pie"), pest = $("#cajon-pestanas");
    let actual = null, ultimoFoco = null;
    function abrir(op) {
      actual = op; ultimoFoco = document.activeElement;
      $("#cajon-titulo").innerHTML = esc(op.titulo || "") + (op.sub ? "<span class='sub'>" + esc(op.sub) + "</span>" : "");
      const ic = $("#cajon-icono"); ic.innerHTML = ""; ic.className = "icono-circulo " + (op.claseIcono || ""); ic.appendChild(ico(op.icono || "personas"));
      n.classList.toggle("ancho", !!op.ancho);
      pest.innerHTML = ""; pest.classList.toggle("oculto", !(op.pestanas && op.pestanas.length));
      (op.pestanas || []).forEach(p => pest.appendChild(el("button", { type: "button", role: "tab", "data-p": p.id, text: p.texto, onclick: () => pestana(p.id) })));
      cuerpo.innerHTML = ""; pie.innerHTML = ""; pie.classList.add("oculto");
      n.classList.add("abierto"); n.setAttribute("aria-hidden", "false"); velo.classList.add("visible"); document.body.style.overflow = "hidden";
      if (op.pestanas && op.pestanas.length) pestana(op.pestanaInicial || op.pestanas[0].id);
      else if (op.pintar) op.pintar(cuerpo, pie);
      setTimeout(() => { const f = cuerpo.querySelector("input:not([type=hidden]), select, textarea, button"); (f || $("#cajon-cerrar")).focus(); }, 120);
    }
    function pestana(id) {
      if (!actual || !actual.pestanas) return;
      const p = actual.pestanas.find(x => x.id === id) || actual.pestanas[0];
      $$("button", pest).forEach(b => { b.classList.toggle("activa", b.dataset.p === p.id); b.setAttribute("aria-selected", b.dataset.p === p.id ? "true" : "false"); });
      cuerpo.innerHTML = ""; pie.innerHTML = ""; pie.classList.add("oculto"); cuerpo.scrollTop = 0;
      actual.pestanaActual = p.id;
      p.pintar(cuerpo, pie);
    }
    function piePoner(nodos) { pie.innerHTML = ""; nodos.filter(Boolean).forEach(x => pie.appendChild(x)); pie.classList.toggle("oculto", !nodos.length); }
    function cerrar() { if (!actual) return; const op = actual; actual = null; n.classList.remove("abierto"); n.setAttribute("aria-hidden", "true"); velo.classList.remove("visible"); document.body.style.overflow = ""; if (op.alCerrar) op.alCerrar(); if (ultimoFoco && ultimoFoco.focus) ultimoFoco.focus(); }
    $("#cajon-cerrar").addEventListener("click", cerrar); velo.addEventListener("click", cerrar);
    document.addEventListener("keydown", e => { if (e.key === "Escape" && actual && !menuAbierto && !$("#dialogo").open) cerrar(); });
    n.addEventListener("keydown", e => {
      if (e.key !== "Tab") return;
      const f = $$("a[href], button:not([disabled]), input:not([disabled]):not([type=hidden]), select:not([disabled]), textarea:not([disabled])", n).filter(x => x.offsetParent !== null);
      if (!f.length) return;
      if (e.shiftKey && document.activeElement === f[0]) { e.preventDefault(); f[f.length - 1].focus(); }
      else if (!e.shiftKey && document.activeElement === f[f.length - 1]) { e.preventDefault(); f[0].focus(); }
    });
    return { abrir, cerrar, pestana, pie: piePoner, cuerpo: () => cuerpo, abierto: () => !!actual, actual: () => actual, repintar: () => { if (actual && actual.pestanas) pestana(actual.pestanaActual); else if (actual && actual.pintar) { cuerpo.innerHTML = ""; actual.pintar(cuerpo, pie); } } };
  })();

  // ---------- Sesión ----------
  async function entrarConRespuesta(r) {
    S.sesion = r.sesion; S.email = r.email || ""; S.empresa = r.empresa || {}; S.catalogo = r.catalogo || []; S.admins = r.admins || []; S.org = r.org || null; S.ambito = r.ambito || { global: true };
    $("#p-login").classList.add("oculto"); $("#p-app").classList.remove("oculto");
    $("#a-empresa").textContent = S.empresa.nombreComercial || C.NOMBRE_COMERCIAL || "Empresa";
    document.title = (S.empresa.nombreComercial || "Panel") + " · Panel de administración";
    $("#a-quien").textContent = S.email || "Administración"; $("#a-avatar").textContent = iniciales(S.email.split("@")[0].replace(/[._-]/g, " ")) || "A";
    $("#menu-org").classList.toggle("oculto", !global());
    $("#version").textContent = "Portal del personal v" + (C.VERSION || "") + (DEMO ? " · demostración" : "") + (C.ENTORNO === "PRUEBAS" ? " · pruebas" : "");
    pintarFiltros();
    await recargar();
    enrutar();
  }
  async function reanudar() {
    const s = P.almacen.get("adminSesion", null);
    if (!s || s.hasta < Date.now()) return false;
    try { await entrarConRespuesta(await P.api("adminLogin", { sesion: s.sesion })); return true; }
    catch (e) { P.almacen.del("adminSesion"); return false; }
  }
  function salir() {
    if (S.sesion && !DEMO) P.api("adminSalir", { sesion: S.sesion }).catch(() => {});
    S.sesion = null; if (!DEMO) P.almacen.del("adminSesion");
    clearInterval(S.timerHoy); cajon.cerrar();
    $("#p-app").classList.add("oculto"); $("#p-login").classList.remove("oculto");
    if (DEMO) location.reload();
  }
  async function recargar(btn) {
    cacheBorrar();
    if (btn) P.ocupado(btn, true, "");
    try {
      const [r, p] = await Promise.all([api("adminResumen"), api("adminPresencia", filtros()).catch(() => null)]);
      S.resumen = r; S.presencia = p;
      if (!S.org) { try { S.org = await api("adminOrganizacion"); pintarFiltros(); } catch (e) {} }
      pintarInsignias();
      if (S.vista) pintarVista(S.vista, true);
    } catch (e) { P.toast(e.message, 6000); if (/sesi/i.test(e.message)) salir(); }
    if (btn) P.ocupado(btn, false);
  }

  // ---------- Filtros de centro y departamento ----------
  function pintarFiltros() {
    const o = S.org || { centros: [], departamentos: [] };
    const centros = (o.centros || []).filter(c => c.activo), deps = (o.departamentos || []).filter(c => c.activo);
    const fc = $("#f-centro"), fd = $("#f-dep");
    fc.innerHTML = ""; fc.appendChild(el("option", { value: "", text: "Todos los centros" })); centros.forEach(c => fc.appendChild(el("option", { value: c.id, text: c.nombre }))); fc.value = S.filtros.centroId;
    fd.innerHTML = ""; fd.appendChild(el("option", { value: "", text: "Todos los departamentos" })); deps.forEach(c => fd.appendChild(el("option", { value: c.id, text: c.nombre }))); fd.value = S.filtros.departamentoId;
    fc.classList.toggle("oculto", centros.length < 2); fd.classList.toggle("oculto", !deps.length);
    $("#filtros-sup").classList.toggle("oculto", centros.length < 2 && !deps.length);
  }
  function filtrosCambiados() {
    S.filtros = { centroId: $("#f-centro").value, departamentoId: $("#f-dep").value };
    cacheBorrar();
    api("adminPresencia", filtros()).then(p => { S.presencia = p; pintarInsignias(); if (S.vista) pintarVista(S.vista, true); }).catch(e => P.toast(e.message));
  }

  // ---------- Números pendientes en el menú ----------
  function pendientesTotales() {
    const p = (S.presencia && S.presencia.pendientes) || {};
    const firmas = (S.resumen && S.resumen.pendientesEmpresa || []).length;
    return { solicitudes: p.solicitudes || 0, ausencias: p.ausencias || 0, intercambios: p.intercambios || 0, incidencias: p.incidencias || 0, firmas: firmas, total: (p.solicitudes || 0) + (p.ausencias || 0) + (p.intercambios || 0) + (p.incidencias || 0) + firmas };
  }
  function insignia(nombre, n) { $$("[data-insignia='" + nombre + "']").forEach(x => { x.textContent = n || ""; x.classList.toggle("vacia", !n); }); }
  function pintarInsignias() {
    const p = pendientesTotales();
    insignia("inicio", p.total); insignia("total", p.total);
    insignia("hoy", S.presencia ? (S.presencia.grupos || {}).NO_HA_LLEGADO : 0);
    insignia("jornada", p.solicitudes + p.intercambios + p.incidencias);
    insignia("ausencias", p.ausencias); insignia("documentos", p.firmas);
  }

  // ---------- Navegación ----------
  function ir(vista, sub) { location.hash = "#" + vista + (sub ? "/" + sub : ""); }
  function enrutar() {
    if (!S.sesion) return;
    const h = location.hash.replace(/^#/, "").split("/");
    const vista = $("#v-" + h[0]) ? h[0] : "inicio";
    if (vista === "organizacion" && !global()) { ir("inicio"); return; }
    cerrarMenu();
    $$("#menu a, nav.pie a").forEach(a => { const act = a.dataset.vista === vista; a.classList.toggle("activa", act); if (act) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current"); });
    $$(".vista").forEach(v => v.classList.toggle("activa", v.dataset.vista === vista));
    clearInterval(S.timerHoy);
    S.vista = vista;
    pintarVista(vista, false, h.slice(1));
    window.scrollTo(0, 0);
  }
  function pintarVista(vista, recargando, params) {
    const v = VISTAS[vista]; if (!v) return;
    v(S["v-" + vista] = $("#v-" + vista), recargando, params || []);
  }
  function cabecera(titulo, sub, acciones) { return el("div", { class: "cab-vista" }, [el("div", {}, [el("h1", { text: titulo }), sub ? el("p", { class: "sub", text: sub }) : null]), el("div", { class: "acciones" }, acciones || [])]); }

  // ---------- Barra del día (horario previsto y tiempo fichado) ----------
  function escalaDia(r) {
    let ini = 24 * 60, fin = 0;
    (r.personas || []).forEach(x => (x.tramosTeoricos || []).concat(x.tramosTrabajados || []).forEach(t => { ini = Math.min(ini, t[0]); fin = Math.max(fin, t[1]); }));
    if (ini >= fin) { ini = 8 * 60; fin = 21 * 60; }
    ini = Math.max(0, Math.floor(ini / 60) * 60 - 60); fin = Math.min(24 * 60, Math.ceil(fin / 60) * 60 + 60);
    fin = Math.max(fin, Math.min(24 * 60, r.ahoraMin + 30));
    return { ini, fin, pct: m => ((Math.min(Math.max(m, ini), fin) - ini) / (fin - ini) * 100).toFixed(2) + "%", ancho: t => ((Math.min(t[1], fin) - Math.max(t[0], ini)) / (fin - ini) * 100).toFixed(2) + "%" };
  }
  function barraDia(x, r, esc_) {
    const e = esc_ || escalaDia(r);
    const b = el("div", { class: "linea-tiempo", title: (x.fichajes || []).map(f => P.horaCorta(f.hora) + " " + f.tipo.toLowerCase() + (f.canal ? " (" + f.canal.toLowerCase() + ")" : "")).join("\n") || "Sin fichajes hoy" });
    (x.tramosTeoricos || []).forEach(t => b.appendChild(el("span", { class: "lt-teo", style: "left:" + e.pct(t[0]) + ";width:" + e.ancho(t) })));
    (x.tramosTrabajados || []).forEach(t => b.appendChild(el("span", { class: "lt-trab", style: "left:" + e.pct(t[0]) + ";width:" + e.ancho(t) })));
    b.appendChild(el("span", { class: "lt-ahora", style: "left:" + e.pct(r.ahoraMin) }));
    return b;
  }
  const hh = m => String(Math.floor(m / 60)).padStart(2, "0") + ":00";

  // ---------- Acciones compartidas sobre pendientes ----------
  async function resolverSolicitud(s, estado, btn, despues) {
    let respuesta = "";
    if (estado === "RECHAZADA") { respuesta = await dialogo.preguntar("Rechazar la solicitud", "Explica a " + s.nombre + " por qué se rechaza. Le llega por correo.", { etiqueta: "Motivo", requerido: true, ok: "Rechazar", peligro: true }); if (!respuesta) return; }
    else { respuesta = await dialogo.preguntar("Marcar como resuelta", "La solicitud de " + s.nombre + " quedará resuelta y recibirá un aviso.", { etiqueta: "Comentario (opcional)", ok: "Resolver" }); if (respuesta === null) return; }
    await llamar(btn, "adminResolverSolicitud", { id: s.id, estado: estado, respuesta: respuesta }, async () => { P.toast(estado === "RESUELTA" ? "Solicitud resuelta." : "Solicitud rechazada."); await trasCambioPendientes(despues); });
  }
  async function validarIntercambio(x, aprobar, btn, despues) {
    let respuesta = "";
    if (!aprobar) { respuesta = await dialogo.preguntar("Rechazar el intercambio", "Motivo para " + x.solicitante + " y " + x.companero + " (les llega por correo).", { etiqueta: "Motivo", ok: "Rechazar", peligro: true }); if (respuesta === null) return; }
    else if (!await dialogo.confirmar("Validar el intercambio", x.solicitante + " y " + x.companero + " se cambian el turno: " + P.diaCorto(x.diaSolicitante) + " por " + P.diaCorto(x.diaCompanero) + ". Quedará en el horario de las dos personas.", { ok: "Validar" })) return;
    await llamar(btn, "adminValidarIntercambio", { id: x.id, aprobar: aprobar, respuesta: respuesta }, async () => { P.toast(aprobar ? "Intercambio validado." : "Intercambio rechazado."); await trasCambioPendientes(despues); });
  }
  async function resolverAusencia(a, decision, btn, despues, forzar) {
    let respuesta = "";
    if (decision === "RECHAZADA") { respuesta = await dialogo.preguntar("Rechazar la ausencia", "Motivo del rechazo para " + a.nombre + " (le llega por correo).", { etiqueta: "Motivo", requerido: true, ok: "Rechazar", peligro: true }); if (!respuesta) return; }
    const r = await llamar(btn, "adminResolverAusencia", { id: a.id, decision: decision, respuesta: respuesta, forzar: !!forzar });
    if (!r) return;
    if (r.aviso) { if (await dialogo.confirmar("Aviso", r.aviso + "\n\n¿Aprobarla igualmente?", { ok: "Aprobar igualmente" })) return resolverAusencia(a, decision, btn, despues, true); return; }
    P.toast(decision === "APROBADA" ? "Aprobada. La persona recibe el aviso." : "Rechazada.");
    await trasCambioPendientes(despues);
  }
  async function revisarIncidencia(i, btn, despues) {
    const nota = await dialogo.preguntar("Marcar como revisado", i.nombre + ", " + P.diaCorto(i.dia) + ": " + i.titulo + ". " + i.texto, { etiqueta: "Nota (opcional)", ok: "Revisado" });
    if (nota === null) return;
    await llamar(btn, "adminRevisarIncidencias", { claves: [i.clave], nota: nota }, async () => { P.toast("Aviso marcado como revisado."); await trasCambioPendientes(despues); });
  }
  async function trasCambioPendientes(despues) {
    cacheBorrar();
    try { S.presencia = await api("adminPresencia", filtros()); } catch (e) {}
    pintarInsignias();
    if (despues) await despues(); else pintarVista(S.vista, true);
  }

  // ---------- Inicio ----------
  function pintarInicio(cont) {
    cont.innerHTML = "";
    const hoy = new Date();
    cont.appendChild(cabecera("Buenos días", DIAS[(hoy.getDay() + 6) % 7] + " " + hoy.getDate() + " de " + MESES[hoy.getMonth()] + " de " + hoy.getFullYear(), [boton("Añadir fichaje", "blanco medio", () => abrirFichajeManual(), "reloj-mas"), boton("Registrar ausencia", "blanco medio", () => abrirAusenciaNueva(), "ausencias"), boton("Nueva persona", "medio", () => abrirFicha(null), "mas")]));
    const kp = el("div", { class: "kpis-inicio" }); cont.appendChild(kp);
    const rej = el("div", { class: "inicio-rejilla" }); cont.appendChild(rej);
    const cBandeja = el("section", { class: "tarjeta", "aria-labelledby": "t-bandeja" }), cHoy = el("section", { class: "tarjeta", "aria-labelledby": "t-hoy" }), cSemana = el("section", { class: "tarjeta", "aria-labelledby": "t-semana" }), cMes = el("section", { class: "tarjeta", "aria-labelledby": "t-mes" });
    rej.appendChild(cBandeja); rej.appendChild(cHoy); rej.appendChild(cSemana); rej.appendChild(cMes);
    pintarKpis(kp); pintarHoyCompacto(cHoy);
    cargarBandeja(cBandeja); cargarSemana(cSemana); cargarMes(cMes);
  }
  function pintarKpis(kp) {
    const g = (S.presencia && S.presencia.grupos) || {}, p = pendientesTotales();
    kp.innerHTML = "";
    [["#1E8E4E", "hoy", "hoy", g.TRABAJANDO || 0, "Trabajando ahora", g.EN_PAUSA ? g.EN_PAUSA + " en pausa" : ""],
      ["#C1121F", "aviso", "hoy", g.NO_HA_LLEGADO || 0, "No han llegado", ""],
      ["#2E86DE", "ausencias", "ausencias", g.AUSENTE || 0, "Ausentes hoy", ""],
      ["#E8731B", "campana", "inicio", p.total - p.firmas, "Pendientes de atender", ""],
      ["#B7791F", "firmar", "documentos/firma", p.firmas, "Firmas de empresa", ""]
    ].forEach(k => kp.appendChild(el("a", { class: "kpi-tarjeta", href: "#" + k[2], style: "--c:" + k[0] }, [circulo(k[1]), el("div", {}, [el("div", { class: "cifra", text: String(k[3]) }), el("div", { class: "etiqueta", text: k[4] + (k[5] ? " · " + k[5] : "") })])])));
  }
  async function cargarBandeja(c) {
    c.innerHTML = ""; c.appendChild(el("div", { class: "cab-tarjeta" }, [el("h2", { id: "t-bandeja" }, ["Pendientes de atender", ayuda("Todo lo que espera una decisión: correcciones, ausencias, intercambios, firmas, avisos y meses por cerrar. Las acciones se hacen desde aquí mismo.")])]));
    const lista = el("div", { class: "lista-scroll" }); c.appendChild(lista); cargandoEn(lista, "Buscando pendientes");
    const mesAnt = mesAnterior(), desde7 = sumarDias(hoyK(), -7);
    const [sol, aus, inc, sal] = await Promise.all([
      conCache("solicitudes", 60000, () => api("adminSolicitudes", { estado: "PENDIENTE" })).catch(() => null),
      conCache("ausencias" + mesK() + claveF(), 60000, () => api("adminAusencias", Object.assign({ mes: mesK() }, filtros()), { timeoutMs: 90000 })).catch(() => null),
      conCache("incidencias" + desde7 + claveF(), 60000, () => api("adminIncidencias", Object.assign({ desde: desde7, hasta: hoyK() }, filtros()), { timeoutMs: 120000 })).catch(() => null),
      conCache("saldos" + mesAnt + claveF(), 120000, () => api("adminSaldos", Object.assign({ mes: mesAnt }, filtros()), { timeoutMs: 120000 })).catch(() => null)
    ]);
    const items = [];
    const recargarBandeja = () => cargarBandeja(c);
    const despues = async () => { pintarKpis($(".kpis-inicio")); await recargarBandeja(); };
    (sol && sol.solicitudes || []).forEach(s => items.push({ fecha: s.fecha, icono: "editar", clase: "aviso", quien: s.nombre, que: "Pide corregir el " + P.diaCorto(s.dia) + ": " + s.texto, acciones: [boton("Corregir", "mini", () => abrirFichajeManual({ trabajadorId: s.trabajadorId, fecha: s.dia, nota: "Solicitud del trabajador: " + String(s.texto).slice(0, 150), solicitudId: s.id }, despues), "reloj-mas"), boton("Ya está", "mini secundario", b => resolverSolicitud(s, "RESUELTA", b, despues), "check"), boton("Rechazar", "mini blanco", b => resolverSolicitud(s, "RECHAZADA", b, despues), "cerrar")] }));
    (sol && sol.intercambios || []).filter(x => x.estado === "ACEPTADO").forEach(x => items.push({ fecha: x.creado || hoyK(), icono: "intercambio", clase: "azul", quien: x.solicitante + " y " + x.companero, que: "Se cambian el turno: " + P.diaCorto(x.diaSolicitante) + " por " + P.diaCorto(x.diaCompanero) + (x.motivo ? ". " + x.motivo : ""), acciones: [boton("Validar", "mini ok", b => validarIntercambio(x, true, b, despues), "check"), boton("Rechazar", "mini blanco", b => validarIntercambio(x, false, b, despues), "cerrar")] }));
    (aus && aus.pendientes || []).forEach(a => items.push({ fecha: a.creado || a.desde, icono: "ausencias", clase: "azul", quien: a.nombre, que: a.tipo + " " + textoFechas(a) + (a.nota ? ". " + a.nota : ""), acciones: [boton("Aprobar", "mini ok", b => resolverAusencia(a, "APROBADA", b, despues), "check"), boton("Rechazar", "mini blanco", b => resolverAusencia(a, "RECHAZADA", b, despues), "cerrar")] }));
    const porPersona = {};
    (S.resumen && S.resumen.pendientesEmpresa || []).forEach(p => { (porPersona[p.nombre] = porPersona[p.nombre] || []).push(p); });
    Object.keys(porPersona).forEach(n => { const l = porPersona[n]; items.push({ fecha: l[0].fecha, icono: "firmar", clase: "error", quien: n, que: l.length === 1 ? "Ha firmado «" + l[0].titulo + "». Falta la firma de la empresa." : l.length + " documentos firmados esperan la firma de la empresa.", acciones: [boton("Firmar", "mini", () => abrirFirmaEmpresa(l.map(x => x.firmaId)), "firmar")] }); });
    (inc && inc.incidencias || []).filter(i => !i.revisada).forEach(i => items.push({ fecha: i.dia, icono: "aviso", clase: "aviso", quien: i.nombre, que: i.titulo + " el " + P.diaCorto(i.dia) + ". " + i.texto, acciones: [boton("Revisado", "mini secundario", b => revisarIncidencia(i, b, despues), "check")] }));
    if (sal && sal.filas) {
      sal.filas.filter(f => f.conformidad && f.conformidad.estado === "NO_CONFORME").forEach(f => items.push({ fecha: f.conformidad.fecha || mesAnt + "-28", icono: "calendario", clase: "error", quien: f.nombre, que: "No está conforme con su registro de " + mesTexto(mesAnt) + (f.conformidad.comentario ? ": «" + f.conformidad.comentario + "»" : "."), acciones: [boton("Ver jornada", "mini secundario", () => ir("jornada", "registro/" + mesAnt + "/" + f.trabajadorId), "ver"), boton("Añadir fichaje", "mini blanco", () => abrirFichajeManual({ trabajadorId: f.trabajadorId, fecha: mesAnt + "-01" }, despues), "reloj-mas")] }));
      const abiertos = sal.filas.filter(f => f.estado !== "CERRADO" && (f.trabajadoMin > 0 || f.teoricoMin > 0));
      if (abiertos.length) items.push({ fecha: mesAnt + "-28", icono: "candado", clase: "neutro", quien: mesTexto(mesAnt).replace(/^./, x => x.toUpperCase()), que: "Sigue sin cerrar para " + abiertos.length + " persona" + (abiertos.length > 1 ? "s" : "") + ". Al cerrar, nadie puede cambiar esos fichajes.", acciones: [boton("Cerrar el mes", "mini secundario", b => cerrarMes(mesAnt, b, despues), "candado")] });
    }
    items.sort((a, b) => String(a.fecha) < String(b.fecha) ? -1 : 1);
    lista.innerHTML = "";
    if (!items.length) { lista.appendChild(vacio("Todo al día. No hay nada pendiente de atender.")); return; }
    const ul = el("ul", { class: "bandeja" });
    items.forEach(it => ul.appendChild(el("li", {}, [circulo(it.icono, it.clase), el("div", { class: "que" }, [el("strong", { text: it.quien }), el("span", { text: it.que }), el("span", { class: "peq cuando", text: hace(/^\d{4}-\d{2}-\d{2}$/.test(it.fecha) ? P.fechaDeClave(it.fecha).toISOString() : it.fecha) })]), el("div", { class: "acciones" }, it.acciones)])));
    lista.appendChild(ul);
  }
  function pintarHoyCompacto(c) {
    c.innerHTML = "";
    c.appendChild(el("div", { class: "cab-tarjeta" }, [el("h2", { id: "t-hoy", text: "Hoy en el centro" }), el("a", { class: "enlace-ver", href: "#hoy", text: "Ver todo" })]));
    const r = S.presencia;
    if (!r) { c.appendChild(el("p", { class: "peq", text: "Sin datos de presencia." })); return; }
    const e = escalaDia(r), ul = el("ul", { class: "hoy-compacto" });
    const orden = ["NO_HA_LLEGADO", "TRABAJANDO", "EN_PAUSA", "PENDIENTE", "TERMINADO", "AUSENTE", "LIBRE"];
    r.personas.slice().sort((a, b) => orden.indexOf(a.grupo) - orden.indexOf(b.grupo)).forEach(x => {
      const g = GRUPOS[x.grupo] || [x.grupo, "neutro"];
      ul.appendChild(el("li", {}, [
        el("div", { class: "nombre" }, [el("span", { class: "punto " + g[1] }), x.nombre, el("small", { text: x.ausencia || (x.grupo === "LIBRE" ? "" : x.textoHorario || "") })]),
        chip(g[0], g[1]), el("div", { class: "barra" }, [barraDia(x, r, e)])]));
    });
    if (!r.personas.length) ul.appendChild(el("li", { class: "peq", text: "No hay personas en esta selección." }));
    c.appendChild(el("div", { class: "lista-scroll" }, [ul]));
    c.appendChild(el("div", { class: "escala-hoy" }, [el("span", { text: hh(e.ini) }), el("span", { text: "Rosa: horario previsto. Negro: fichado. Rojo: ahora." }), el("span", { text: hh(e.fin) })]));
  }
  async function cargarSemana(c) {
    const lunes = lunesDe(hoyK());
    c.innerHTML = ""; c.appendChild(el("div", { class: "cab-tarjeta" }, [el("h2", { id: "t-semana", text: "Esta semana" }), el("a", { class: "enlace-ver", href: "#jornada/planificador", text: "Planificador" })]));
    const caja = el("div"); c.appendChild(caja); cargandoEn(caja, "Cargando la semana");
    const r = await conCache("plan" + lunes + claveF(), 120000, () => api("adminPlanificador", Object.assign({ desde: lunes, dias: 7 }, filtros()), { timeoutMs: 120000 })).catch(e => { caja.innerHTML = ""; caja.appendChild(el("p", { class: "peq", text: e.message })); return null; });
    if (!r) return;
    caja.innerHTML = "";
    const g = el("div", { class: "semana" });
    r.dias.forEach((k, j) => {
      const d = P.fechaDeClave(k), wd = d.getDay();
      const caja2 = el("div", { class: "dia" + (k === hoyK() ? " hoy" : "") + (wd === 0 || wd === 6 ? " finde" : "") }, [el("div", { class: "n" }, [String(d.getDate()), el("small", { text: DIAS[(wd + 6) % 7].slice(0, 3) })])]);
      let fest = ""; const etiquetas = [];
      r.filas.forEach(f => { const x = f.dias[j]; if (x.festivo) fest = x.festivo; if (x.fueraContrato) return; if (x.ausencia) etiquetas.push([f.nombre.split(" ")[0], x.ausencia, x.colorAusencia || "#2E86DE"]); else if (!x.min && !x.festivo && wd !== 0 && wd !== 6) etiquetas.push([f.nombre.split(" ")[0], "Libra", "#C9C0BC"]); });
      if (fest) caja2.appendChild(el("span", { class: "etq festivo", text: fest, title: "Festivo: " + fest }));
      etiquetas.forEach(e => caja2.appendChild(el("span", { class: "etq", style: "--c:" + e[2], text: e[0] + " · " + e[1], title: e[0] + ": " + e[1] })));
      if (!fest && !etiquetas.length) caja2.appendChild(el("div", { class: "nada", text: wd === 0 || wd === 6 ? "" : "Todos" }));
      g.appendChild(caja2);
    });
    caja.appendChild(g);
  }
  async function cargarMes(c) {
    const mes = mesK(), ant = mesAnterior();
    c.innerHTML = ""; c.appendChild(el("div", { class: "cab-tarjeta" }, [el("h2", { id: "t-mes", text: "El mes: " + mesTexto(mes) }), el("a", { class: "enlace-ver", href: "#jornada/saldos", text: "Saldos y cierre" })]));
    const caja = el("div"); c.appendChild(caja); cargandoEn(caja, "Calculando horas");
    const [r, ra] = await Promise.all([
      conCache("saldos" + mes + claveF(), 120000, () => api("adminSaldos", Object.assign({ mes: mes }, filtros()), { timeoutMs: 120000 })).catch(() => null),
      conCache("saldos" + ant + claveF(), 120000, () => api("adminSaldos", Object.assign({ mes: ant }, filtros()), { timeoutMs: 120000 })).catch(() => null)]);
    caja.innerHTML = "";
    if (!r) { caja.appendChild(el("p", { class: "peq", text: "No se han podido calcular los saldos." })); return; }
    const filas = r.filas.filter(f => !f.sinHorario);
    const teo = filas.reduce((s, f) => s + f.teoricoMin, 0), trab = filas.reduce((s, f) => s + f.trabajadoMin + (f.cubiertoMin || 0), 0);
    const neg = filas.filter(f => f.acumuladoMin < -29);
    const conf = ra ? ra.filas.filter(f => f.conformidad) : [];
    const conformes = conf.filter(f => f.conformidad.estado === "CONFORME").length, noConf = conf.filter(f => f.conformidad.estado === "NO_CONFORME").length;
    const cerrados = ra ? ra.filas.filter(f => f.estado === "CERRADO").length : 0;
    const rej = el("div", { class: "mes-rejilla" }, [
      el("div", { class: "mes-dato" }, [el("div", { class: "v", text: P.minutosATexto(trab) }), el("div", { class: "l", text: "Horas trabajadas" }), el("div", { class: "s", text: "de " + P.minutosATexto(teo) + " previstas hasta hoy" }), el("div", { class: "barra-h" }, [el("span", { style: "width:" + (teo ? Math.min(100, Math.round(trab / teo * 100)) : 0) + "%" })])]),
      el("div", { class: "mes-dato" }, [el("div", { class: "v " + (neg.length ? "neg" : "pos"), text: String(neg.length) }), el("div", { class: "l", text: "Con saldo negativo" }), el("div", { class: "s", text: neg.length ? neg.map(f => f.nombre.split(" ")[0] + " " + P.saldoATexto(f.acumuladoMin)).join(", ") : "Nadie debe horas" })]),
      el("div", { class: "mes-dato" }, [el("div", { class: "v " + (noConf ? "neg" : ""), text: conf.length ? conformes + " de " + conf.length : "–" }), el("div", { class: "l", text: "Conformes con " + mesCorto(ant) }), el("div", { class: "s", text: noConf ? noConf + " no conforme" + (noConf > 1 ? "s" : "") : conf.length ? (conf.length - conformes) + " sin confirmar" : "Sin datos" })]),
      el("div", { class: "mes-dato" }, [el("div", { class: "v " + (ra && cerrados === ra.filas.length && ra.filas.length ? "pos" : ""), text: ra ? cerrados + " de " + ra.filas.length : "–" }), el("div", { class: "l", text: mesCorto(ant) + " cerrado" }), el("div", { class: "s", text: ra && cerrados < ra.filas.length ? "Cierra el mes cuando esté revisado" : "Mes cerrado" })])
    ]);
    caja.appendChild(rej);
  }

  // ---------- Hoy ----------
  function pintarHoy(cont) {
    cont.innerHTML = "";
    cont.appendChild(cabecera("Hoy", "Presencia en tiempo real. Se actualiza cada minuto.", [boton("Añadir fichaje", "blanco medio", () => abrirFichajeManual(), "reloj-mas"), boton("Actualizar", "blanco medio", b => cargarHoy(cont, b), "actualizar")]));
    const caja = el("div"); cont.appendChild(caja);
    cargarHoy(cont);
    clearInterval(S.timerHoy);
    S.timerHoy = setInterval(() => { if (!document.hidden && S.vista === "hoy") cargarHoy(cont); }, 60000);
  }
  async function cargarHoy(cont, btn) {
    if (btn) P.ocupado(btn, true, "");
    try { S.presencia = await api("adminPresencia", filtros()); pintarInsignias(); } catch (e) { P.toast(e.message, 6000); }
    if (btn) P.ocupado(btn, false);
    const r = S.presencia; if (!r || S.vista !== "hoy") return;
    const caja = cont.children[1]; caja.innerHTML = "";
    const kp = el("div", { class: "kpis-inicio" });
    [["TRABAJANDO", "#1E8E4E"], ["EN_PAUSA", "#B7791F"], ["NO_HA_LLEGADO", "#C1121F"], ["AUSENTE", "#2E86DE"], ["TERMINADO", "#6B6466"]].forEach(k => kp.appendChild(el("div", { class: "kpi-tarjeta", style: "--c:" + k[1] }, [el("div", {}, [el("div", { class: "cifra", text: String(r.grupos[k[0]] || 0) }), el("div", { class: "etiqueta", text: GRUPOS[k[0]][0] })])])));
    caja.appendChild(kp);
    const e = escalaDia(r);
    const t = tabla(["Persona", "Estado", "Horario", { text: "Día (" + hh(e.ini) + " a " + hh(e.fin) + ")", style: "min-width:260px" }, { text: "Trabajado", class: "num" }, "Fichajes", ""]);
    const tb = t.tBodies[0];
    r.personas.forEach(x => {
      const g = GRUPOS[x.grupo] || [x.grupo, "neutro"];
      const tr = fila([celdaPersona(x.nombre, [x.centro, x.departamento].filter(Boolean).join(" · ")),
        el("td", {}, [chip(g[0], g[1]), x.ausencia ? el("div", { class: "peq", text: x.ausencia }) : null, x.festivo ? el("div", { class: "peq", text: "Festivo: " + x.festivo }) : null]),
        { class: "peq", text: x.textoHorario || (x.horario ? "Libre" : "Sin horario") }, el("td", {}, [barraDia(x, r, e)]),
        { class: "num", text: x.trabajadoMin ? P.minutosATexto(x.trabajadoMin) : "" },
        { class: "peq", text: (x.fichajes || []).map(f => P.horaCorta(f.hora) + " " + ({ ENTRADA: "entrada", SALIDA: "salida", PAUSA: "pausa", REANUDAR: "vuelve" }[f.tipo] || f.tipo.toLowerCase())).join(" · ") },
        el("td", {}, [el("button", { type: "button", class: "btn-icono redondo", "aria-label": "Acciones", onclick: ev => menuEmergente(ev.currentTarget, [{ texto: "Añadir fichaje", icono: "reloj-mas", fn: () => abrirFichajeManual({ trabajadorId: x.trabajadorId, fecha: hoyK() }) }, { texto: "Ver ficha", icono: "personas", fn: () => abrirFicha(trabajadorPorId(x.trabajadorId)) }, { texto: "Registrar ausencia", icono: "ausencias", fn: () => abrirAusenciaNueva({ trabajadorId: x.trabajadorId }) }], x.nombre) }, [ico("puntos")])])]);
      tb.appendChild(tr);
    });
    vacia(tb, 7, "No hay personas en esta selección.");
    caja.appendChild(el("div", { class: "tarjeta sin-relleno" }, [el("div", { class: "tabla-scroll" }, [t]), el("div", { class: "leyenda" }, [el("span", {}, [el("span", { class: "muestra", style: "background:#F3D3D9" }), "Horario previsto"]), el("span", {}, [el("span", { class: "muestra", style: "background:#140609" }), "Tiempo fichado"]), el("span", {}, [el("span", { class: "muestra", style: "background:#DD183B;width:3px" }), "Ahora"]), el("span", { class: "peq", text: "Actualizado a las " + new Date().toLocaleTimeString("es-ES", { hour: "2-digit", minute: "2-digit" }) })])]));
  }

  /* === VISTAS ADICIONALES === */
  function pintarPendiente(nombre) { return cont => { cont.innerHTML = ""; cont.appendChild(cabecera(nombre)); cont.appendChild(el("div", { class: "tarjeta" }, [el("p", { class: "peq", text: "Este apartado se construye en la siguiente fase de la propuesta." })])); }; }
  function abrirFicha(t) { P.toast("La ficha de persona llega en la siguiente fase."); }
  function abrirFichajeManual(d, despues) { P.toast("El fichaje manual llega en la siguiente fase."); }
  function abrirAusenciaNueva(d) { P.toast("El registro de ausencias llega en la siguiente fase."); }
  function abrirFirmaEmpresa(ids) { ir("documentos", "firma"); }
  async function cerrarMes(mes, btn, despues) {
    if (!await dialogo.confirmar("Cerrar " + mesTexto(mes), "Se cerrará el mes para las personas de la selección actual. Después no se podrán corregir sus fichajes sin reabrirlo con un motivo.", { ok: "Cerrar el mes" })) return;
    await llamar(btn, "adminCerrarMes", Object.assign({ mes: mes }, filtros()), async r => { P.toast(r.cerrados + " persona(s) cerradas."); cacheBorrar("saldos"); if (despues) await despues(); else pintarVista(S.vista, true); }, { timeoutMs: 120000 });
  }
  const VISTAS = { inicio: pintarInicio, hoy: pintarHoy, personas: pintarPendiente("Personas"), jornada: pintarPendiente("Jornada"), ausencias: pintarPendiente("Ausencias"), documentos: pintarPendiente("Documentos"), informes: pintarPendiente("Informes"), organizacion: pintarPendiente("Organización") };

  // ---------- Buscador de personas ----------
  function buscador() {
    const inp = $("#buscar"), lista = $("#buscar-lista");
    let activa = -1;
    function cerrar() { lista.classList.add("oculto"); lista.innerHTML = ""; activa = -1; inp.setAttribute("aria-expanded", "false"); }
    function pintar() {
      const q = inp.value.trim().toLowerCase();
      if (!q) { cerrar(); return; }
      const res = trabajadores().filter(t => !t.suprimido && (nombreCompleto(t).toLowerCase().indexOf(q) >= 0 || (t.dni || "").toLowerCase().indexOf(q) >= 0 || (t.email || "").toLowerCase().indexOf(q) >= 0)).slice(0, 8);
      lista.innerHTML = "";
      if (!res.length) { lista.appendChild(el("div", { class: "peq", style: "padding:8px 10px", text: "Nadie coincide con «" + q + "»." })); }
      res.forEach((t, i) => lista.appendChild(el("button", { type: "button", role: "option", class: i === activa ? "activa" : "", onclick: () => { cerrar(); inp.value = ""; abrirFicha(t); } }, [avatar(nombreCompleto(t)), el("span", {}, [nombreCompleto(t), el("small", { text: " · " + (t.puesto || "") + (t.estado === "BAJA" ? " · baja" : "") })])])));
      lista.classList.remove("oculto"); inp.setAttribute("aria-expanded", "true");
    }
    inp.addEventListener("input", () => { activa = -1; pintar(); });
    inp.addEventListener("focus", pintar);
    inp.addEventListener("keydown", e => {
      const bs = $$("button", lista);
      if (e.key === "ArrowDown") { e.preventDefault(); activa = Math.min(bs.length - 1, activa + 1); pintar(); }
      else if (e.key === "ArrowUp") { e.preventDefault(); activa = Math.max(0, activa - 1); pintar(); }
      else if (e.key === "Enter") { e.preventDefault(); const b = bs[activa >= 0 ? activa : 0]; if (b) b.click(); }
      else if (e.key === "Escape") cerrar();
    });
    document.addEventListener("click", e => { if (!e.target.closest(".buscador")) cerrar(); });
  }

  // ---------- Menú de la sesión ----------
  async function menuSesion(btn) {
    const activos = await P.avisosActivos().catch(() => false);
    menuEmergente(btn, [
      { texto: activos ? "Quitar los avisos de este dispositivo" : "Recibir avisos en este dispositivo", icono: "movil", fn: () => cambiarAvisos(activos) },
      { texto: "Administración clásica", icono: "tabla", href: "admin.html" },
      { texto: "Guía de administración", icono: "ayuda", href: "guia-administracion.html" },
      "-", { texto: "Salir", icono: "salir", clase: "peligro", fn: salir }
    ], S.email || "Sesión de administración");
  }
  async function cambiarAvisos(activos) {
    try {
      if (activos) { await P.desactivarAvisos(); P.toast("Avisos quitados de este dispositivo."); }
      else { await P.activarAvisos("adminSuscribirAvisos", { sesion: S.sesion }, "panel.html"); P.toast("Avisos activados en este dispositivo."); }
    } catch (e) { P.toast(e.message, 8000); }
  }

  // ---------- Arranque ----------
  document.addEventListener("DOMContentLoaded", async () => {
    window.addEventListener("hashchange", enrutar);
    $("#btn-salir").addEventListener("click", salir);
    $("#btn-recargar").addEventListener("click", e => recargar(e.currentTarget));
    $("#btn-campana").addEventListener("click", () => ir("inicio"));
    $("#btn-quien").addEventListener("click", e => menuSesion(e.currentTarget));
    $("#f-centro").addEventListener("change", filtrosCambiados); $("#f-dep").addEventListener("change", filtrosCambiados);
    $("#menu-contabilidad").href = "contabilidad.html" + P.consultaEnlace();
    buscador();
    if (DEMO) {
      try { await entrarConRespuesta(await P.api("adminLogin", { clave: "demo" })); } catch (e) { P.toast(e.message, 8000); }
      return;
    }
    const acceso = P.loginAdmin(entrarConRespuesta);
    P.alCaducar = () => { salir(); acceso.error("La sesión ha caducado. Vuelve a entrar."); };
    if (P.modoDemo()) { acceso.error("La web no está conectada al servidor todavía (falta API_URL en config.js)."); return; }
    await reanudar();
  });

  window.PanelAdmin = { S, api, llamar, ir, cajon, dialogo, menuEmergente, recargar };
})();
