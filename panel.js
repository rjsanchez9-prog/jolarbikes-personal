/* Panel de administración (propuesta): un solo cuadro de mando con menú lateral, bandeja de pendientes
   y fichas laterales. Usa el mismo servidor y la misma sesión que la contabilidad. Con ?demo=1 simula el servidor. */
(function () {
  "use strict";
  const P = window.Portal, C = window.CONFIG || {};
  const $ = P.$, $$ = P.$$, el = P.el, esc = P.esc;
  const DEMO = !!window.PANEL_DEMO;
  // Pantalla «Hoy» única (panel-hoy.js): sustituye a Inicio y Hoy y oculta las versiones clásicas.
  // Activa en todas partes desde el 23/12/2026. Para volver a la pantalla anterior: panel.html?hoy=0
  const HOY_UNICO = !/[?&]hoy=0(&|$)/.test(location.search);

  // ---------- Estado ----------
  const S = { sesion: null, email: "", empresa: {}, catalogo: [], org: null, ambito: { global: true }, resumen: null, presencia: null, vista: "", sub: {}, cache: {}, timerHoy: null, cambios: 0, login: null, filtros: { centroId: "", departamentoId: "" } };
  const TEXTO_DOC = { OK: "Completo", PENDIENTE_EMPRESA: "Falta la firma de la empresa", FALTA: "Falta", CADUCADO: "Caducado", VERSION_ANTIGUA: "Versión antigua", NO_APLICA: "No aplica" };
  // 2.5.0: documentos que no se piden a una persona (por su centro, departamento o una excepción en su ficha).
  const textoEstado = e => !e.noCorresponde ? (TEXTO_DOC[e.estado] || e.estado) : e.estado === "NO_APLICA" ? "No le corresponde" : (TEXTO_DOC[e.estado] || e.estado) + " (ya no se le pide)";
  const claseEstado = e => e.noCorresponde && e.estado === "NO_APLICA" ? "fuera" : (CLASE_DOC[e.estado] || "neutro");
  const docsMatriz = () => S.catalogo.filter(d => d.id !== "ARCHIVO" && (d.tipo !== "archivo" || d.id === "CONTRATO" || d.propio));
  const CLASE_DOC = { OK: "ok", PENDIENTE_EMPRESA: "aviso", FALTA: "error", CADUCADO: "error", VERSION_ANTIGUA: "error", NO_APLICA: "neutro" };
  const GRUPOS = { TRABAJANDO: ["Trabajando", "ok"], EN_PAUSA: ["En pausa", "aviso"], NO_HA_LLEGADO: ["No ha llegado", "error"], PENDIENTE: ["Aún no empieza", "neutro"], TERMINADO: ["Ha terminado", "neutro"], AUSENTE: ["Ausente", "azul"], LIBRE: ["Libre hoy", "neutro"] };
  const CONFORMIDAD = { PENDIENTE: ["Pendiente", "neutro"], CONFORME: ["Conforme", "ok"], NO_CONFORME: ["No conforme", "error"], DESACTUALIZADA: ["Por reconfirmar", "aviso"] };
  // Puntos de enganche para los módulos que se cargan aparte (panel-ausencias.js, panel-nominas.js, panel-clientes.js).
  // Sin módulos, las listas están vacías y el panel se comporta igual que antes.
  const GANCHOS = { ausencias: [], pendientesJornada: [], informes: [], menuSesion: [], trasEntrar: [], organizacion: [] };
  const conGanchos = (nombre, fn) => GANCHOS[nombre].forEach(g => { try { fn(g); } catch (e) { console.error(e); } });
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
  // Una persona puede estar en varios departamentos. Los servidores anteriores a la 2.20.0 solo mandan el primero.
  const depsDe = t => t.departamentoIds || (t.departamentoId ? [t.departamentoId] : []);
  const nombresDeps = t => depsDe(t).map(nombreDep).filter(Boolean).join(", ");
  const nombreDep = id => ((S.org && S.org.departamentos || []).find(c => c.id === id) || {}).nombre || "";
  const nombreHorario = id => ((S.org && S.org.horarios || []).find(c => c.id === id) || {}).nombre || "";
  const hayCentros = () => !!(S.org && (S.org.centros || []).filter(c => c.activo).length);
  function filtros() { return { centroId: S.filtros.centroId, departamentoId: S.filtros.departamentoId }; }
  function enFiltro(t) { const f = S.filtros; return (!f.centroId || t.centroId === f.centroId) && (!f.departamentoId || depsDe(t).indexOf(f.departamentoId) >= 0); }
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
  function boton(texto, clase, fn, icono) { const b = el("button", { type: "button", class: "btn " + (clase === undefined ? "secundario" : clase) }, [icono ? ico(icono) : null, texto]); if (fn) b.addEventListener("click", e => fn(e.currentTarget, e)); return b; }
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
    const txt = el("strong", { text: mesTexto(mes).replace(/^./, x => x.toUpperCase()) });
    const inp = entrada("month", mes, { "aria-label": "Mes" });
    const n = el("span", { class: "nav-mes" }, [
      el("button", { type: "button", class: "btn-icono redondo", "aria-label": "Mes anterior", onclick: () => alCambiar(mesAnterior(inp.value)) }, [ico("izq")]),
      el("button", { type: "button", class: "btn blanco medio", style: "padding:6px 10px;min-height:0", "aria-label": "Elegir mes", onclick: () => { try { inp.showPicker(); } catch (e) { inp.focus(); } } }, [txt]), inp,
      el("button", { type: "button", class: "btn-icono redondo", "aria-label": "Mes siguiente", onclick: () => alCambiar(mesSiguiente(inp.value)) }, [ico("der")])]);
    inp.addEventListener("change", () => { if (inp.value) alCambiar(inp.value); });
    return n;
  }

  // ---------- Servidor ----------
  // 2.7.0: las lecturas que se piden a la vez viajan juntas (una para personal y otra para contabilidad). Cada una responde o falla por su cuenta.
  const EN_LOTE = ["adminResumen", "adminPresencia", "adminSolicitudes", "adminCorrecciones", "adminAusencias", "adminIncidencias", "adminSaldos", "contaResumen", "contaListar"];
  const cola = {};
  const directa = (accion, datos, op) => P.api(accion, Object.assign({ sesion: S.sesion }, datos || {}), op);
  function api(accion, datos, op) {
    if (EN_LOTE.indexOf(accion) < 0) S.cambios++; // puede haber cambiado algo: lo que se esté leyendo se da por antiguo
    if (DEMO || EN_LOTE.indexOf(accion) < 0) return directa(accion, datos, op);
    return new Promise((ok, ko) => {
      const g = accion.indexOf("conta") === 0 ? "conta" : "personal";
      if (!cola[g]) { cola[g] = []; setTimeout(() => { const l = cola[g]; delete cola[g]; while (l.length) enviarLote(l.splice(0, 10)); }, 0); }
      const igual = cola[g].find(x => x.accion === accion && JSON.stringify(x.datos) === JSON.stringify(datos || {}));
      if (igual) { const o = igual.ok, k = igual.ko; igual.ok = v => { o(v); ok(v); }; igual.ko = e => { k(e); ko(e); }; return; }
      cola[g].push({ accion, datos: datos || {}, op: op || {}, ok, ko });
    });
  }
  async function enviarLote(l) {
    const sueltas = () => l.forEach(x => directa(x.accion, x.datos, x.op).then(x.ok, x.ko));
    if (l.length === 1) return sueltas();
    try {
      const r = await directa("adminLote", { lote: l.map(x => ({ a: x.accion, d: x.datos })) }, { timeoutMs: Math.max.apply(null, l.map(x => x.op.timeoutMs || 60000)) });
      l.forEach((x, i) => { const y = r.lote[i]; if (y && y.ok) x.ok(y); else x.ko(new Error((y && y.error) || "Error desconocido del servidor.")); });
    } catch (e) { if (/desconocida/i.test(e.message)) sueltas(); else l.forEach(x => x.ko(e)); }
  }
  async function llamar(btn, accion, datos, ok, op) {
    if (btn) P.ocupado(btn, true, "");
    try { const r = await api(accion, datos, op); if (ok) await ok(r); return r; }
    catch (e) { P.toast(e.message, 7000); return null; }
    finally { if (btn) P.ocupado(btn, false); }
  }
  function cacheGet(clave, maxMs) { const c = S.cache[clave]; return c && Date.now() - c.t < (maxMs || 60000) ? c.v : null; }
  function cachePut(clave, v) { S.cache[clave] = { t: Date.now(), v: v }; return v; }
  // Si se borra mientras se está leyendo, lo leído no se guarda (podría ser anterior al cambio).
  function cacheBorrar(prefijo) { S.borrados = (S.borrados || 0) + 1; Object.keys(S.cache).forEach(k => { if (!prefijo || k.indexOf(prefijo) === 0) delete S.cache[k]; }); }
  // Pasado ese tiempo se enseña al momento lo último que se leyó y se pide lo nuevo por detrás; si algo ha cambiado, la pantalla se repinta sola.
  // Cualquier cambio hecho desde aquí borra lo guardado, así que nunca se ve lo anterior a un cambio propio. Con «exacto» se espera siempre al servidor.
  const VALE_LO_ULTIMO = 45 * 60000, vuelos = {}; let repinta = null;
  function leer(clave, fn) {
    if (vuelos[clave] && vuelos[clave].n === S.borrados) return vuelos[clave].p;
    const n = S.borrados, x = { n, p: fn().then(v => S.borrados === n ? cachePut(clave, v) : v).finally(() => { if (vuelos[clave] === x) delete vuelos[clave]; }) }; vuelos[clave] = x; return x.p;
  }
  async function conCache(clave, maxMs, fn, exacto) {
    const c = S.cache[clave], edad = c ? Date.now() - c.t : 1 / 0; if (c && edad < (maxMs || 60000)) return c.v;
    if (!c || exacto || edad > VALE_LO_ULTIMO) return leer(clave, fn);
    const n = S.borrados, vista = S.vista, antes = JSON.stringify(c.v), b = $("#btn-recargar"); b.classList.add("girando");
    leer(clave, fn).then(v => { if (S.borrados === n && JSON.stringify(v) !== antes) repintarLuego(vista, n); }).catch(e => { if (S.sesion && S.vista === vista && !/sesi/i.test(e.message)) P.toast("Ves los últimos datos leídos. No se han podido poner al día: " + e.message, 7000); }).finally(() => { if (!Object.keys(vuelos).length) b.classList.remove("girando"); });
    return c.v;
  }
  /** Repinta la pantalla en cuanto no moleste: ni con una ficha, un menú o una pregunta abiertos, ni mientras se escribe. */
  function repintarLuego(vista, n) {
    clearTimeout(repinta); repinta = setTimeout(() => {
      if (!S.sesion || S.vista !== vista || S.borrados !== n) return; const v = $("#v-" + vista), a = document.activeElement;
      if (cajon.abierto() || menuAbierto || $("#dialogo").open || document.hidden || (v && v.contains(a) && /INPUT|TEXTAREA|SELECT/.test(a.tagName))) return repintarLuego(vista, n);
      const y = window.scrollY; pintarVista(vista, true); window.scrollTo(0, y);
    }, 400);
  }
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
      quitar: () => cerrar(null),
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
    let actual = null, ultimoFoco = null, tocado = false;
    ["input", "change", "drop"].forEach(ev => cuerpo.addEventListener(ev, () => { tocado = true; }, true));
    cuerpo.addEventListener("pointerdown", e => { if (e.target.tagName === "CANVAS") tocado = true; }); // una firma dibujada también es algo escrito
    const titulo = (t, sub) => { $("#cajon-titulo").innerHTML = esc(t || "") + (sub ? "<span class='sub'>" + esc(sub) + "</span>" : ""); };
    function abrir(op) {
      actual = op; tocado = false; ultimoFoco = document.activeElement;
      titulo(op.titulo, op.sub);
      const ic = $("#cajon-icono"); ic.innerHTML = ""; ic.className = "icono-circulo " + (op.claseIcono || ""); ic.appendChild(ico(op.icono || "personas"));
      n.classList.toggle("ancho", !!op.ancho);
      pest.innerHTML = ""; pest.classList.toggle("oculto", !(op.pestanas && op.pestanas.length));
      (op.pestanas || []).forEach(p => pest.appendChild(el("button", { type: "button", role: "tab", "data-p": p.id, text: p.texto, onclick: async () => { if (actual && p.id !== actual.pestanaActual && await dejaCambios() && actual === op) pestana(p.id); } })));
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
      actual.pestanaActual = p.id; tocado = false;
      p.pintar(cuerpo, pie);
    }
    // Vuelve a pintar la ficha abierta si han cambiado sus datos, sin mover a la persona de donde está.
    function alDia() {
      if (!actual || !actual.alDia || !actual.alDia(tocado, actual.pestanaActual)) return;
      const y = cuerpo.scrollTop, abiertos = $$("details[open] > summary", cuerpo).map(x => x.textContent), conFoco = cuerpo.contains(document.activeElement);
      pestana(actual.pestanaActual);
      $$("details > summary", cuerpo).forEach(x => { if (abiertos.indexOf(x.textContent) >= 0) x.parentNode.open = true; });
      cuerpo.scrollTop = y;
      if (conFoco) { const f = cuerpo.querySelector("input:not([type=hidden]), select, textarea, button"); if (f) f.focus({ preventScroll: true }); }
    }
    function piePoner(nodos) { pie.innerHTML = ""; nodos.filter(Boolean).forEach(x => pie.appendChild(x)); pie.classList.toggle("oculto", !nodos.length); }
    function cerrar() { if (!actual) return; const op = actual; actual = null; if (preguntando) dialogo.quitar(); n.classList.remove("abierto"); n.setAttribute("aria-hidden", "true"); velo.classList.remove("visible"); document.body.style.overflow = ""; if (op.alCerrar) op.alCerrar(); if (ultimoFoco && ultimoFoco.focus) ultimoFoco.focus(); }
    // Un toque fuera o la tecla Esc no se llevan por delante lo que se estaba escribiendo.
    let preguntando = false;
    async function dejaCambios() { if (!tocado || pie.classList.contains("oculto")) return true; preguntando = true; const si = await dialogo.confirmar("¿Salir sin guardar?", "Lo que has escrito se perderá.", { ok: "Salir sin guardar" }); preguntando = false; return si; }
    async function salirSiQuiere() { if (!actual) return; const op = actual; if (await dejaCambios() && actual === op) cerrar(); }
    $("#cajon-cerrar").addEventListener("click", cerrar); velo.addEventListener("click", salirSiQuiere);
    document.addEventListener("keydown", e => { if (e.key === "Escape" && actual && !menuAbierto && !$("#dialogo").open) { e.preventDefault(); salirSiQuiere(); } });
    n.addEventListener("keydown", e => {
      if (e.key !== "Tab") return;
      const f = $$("a[href], button:not([disabled]), input:not([disabled]):not([type=hidden]), select:not([disabled]), textarea:not([disabled])", n).filter(x => x.offsetParent !== null);
      if (!f.length) return;
      if (e.shiftKey && document.activeElement === f[0]) { e.preventDefault(); f[f.length - 1].focus(); }
      else if (!e.shiftKey && document.activeElement === f[f.length - 1]) { e.preventDefault(); f[0].focus(); }
    });
    return { abrir, cerrar, pestana, titulo, alDia, pie: piePoner, cuerpo: () => cuerpo, abierto: () => !!actual, actual: () => actual, repintar: () => { if (actual && actual.pestanas) pestana(actual.pestanaActual); else if (actual && actual.pintar) { cuerpo.innerHTML = ""; actual.pintar(cuerpo, pie); } } };
  })();

  // ---------- Sesión ----------
  // Con la entrada ya vienen los datos de la primera pantalla.
  const loteEntrada = () => ({ lote: [{ a: "adminResumen" }, { a: "adminPresencia", d: { centroId: S.filtros.centroId, departamentoId: S.filtros.departamentoId } }] });
  function ponerSesion(r) {
    S.login = Object.assign({}, r); delete S.login.lote;
    S.sesion = r.sesion; S.email = r.email || ""; S.empresa = r.empresa || {}; S.catalogo = r.catalogo || []; S.admins = r.admins || []; S.org = r.org || null; S.ambito = r.ambito || { global: true };
    $("#a-empresa").textContent = S.empresa.nombreComercial || C.NOMBRE_COMERCIAL || "Empresa";
    document.title = "Panel de administración · Zuuma";
    $("#a-quien").textContent = S.email || "Administración"; $("#a-avatar").textContent = iniciales(S.email.split("@")[0].replace(/[._-]/g, " ")) || "A";
    $("#menu-org").classList.toggle("oculto", !global());
    aplicarModulos();
    $("#version").textContent = "Zuuma v" + (C.VERSION || "") + (DEMO ? " · demostración" : "") + (C.ENTORNO === "PRUEBAS" ? " · pruebas" : "");
    pintarFiltros();
  }
  async function entrarConRespuesta(r, foto) {
    ponerSesion(r);
    $("#p-login").classList.add("oculto"); $("#p-app").classList.remove("oculto");
    if (foto) { S.resumen = foto.resumen; S.presencia = foto.presencia; if (S.resumen && S.resumen.catalogo) S.catalogo = S.resumen.catalogo; pintarInsignias(); }
    else await recargar(null, r.lote);
    if (!S.sesion) return;
    enrutar();
    // Con «Hoy» ya en pantalla, se adelanta la carga del registro de jornada para que abra al momento.
    if (!DEMO && tiene("FICHAJE")) setTimeout(() => { if (S.sesion && S.vista === "hoy" && !document.hidden) conCache("jornada" + JF.mes + "|" + JF.trabajadorId + claveF(), 60000, () => api("adminJornada", Object.assign({ mes: JF.mes, trabajadorId: JF.trabajadorId }, filtros()), { timeoutMs: 120000 })).catch(() => {}); }, 4000);
    conGanchos("trasEntrar", g => Promise.resolve(g(S)).catch(e => console.error(e)));
  }
  async function reanudar() {
    const s = P.almacen.get("adminSesion", null);
    if (!s || s.hasta < Date.now()) return false;
    const foto = leerFoto(s.sesion);
    if (foto) {
      S.cache = {}; Object.keys(foto.cache || {}).forEach(k => cachePut(k, foto.cache[k]));
      if (window.PanelContabilidad && foto.conta) window.PanelContabilidad.K.hoy = { t: Date.now(), v: foto.conta };
      await entrarConRespuesta(foto.login, foto);
      ponerAlDia(s.sesion);
      return true;
    }
    try { await entrarConRespuesta(await P.api("adminLogin", Object.assign({ sesion: s.sesion }, loteEntrada()))); return true; }
    catch (e) { P.almacen.del("adminSesion"); return false; }
  }

  // ---------- Última pantalla guardada ----------
  // Al volver a abrir o recargar esta pestaña se ve al momento lo último y se pone al día por detrás.
  // Solo vive en esta pestaña (se borra al cerrarla o al salir) y solo vale para la misma sesión.
  const CLAVE_FOTO = "zuuma_panel_foto";
  const borrarFoto = () => { try { sessionStorage.removeItem(CLAVE_FOTO); } catch (e) {} };
  function guardarFoto() {
    if (DEMO || !S.sesion || !S.resumen || !S.login) return;
    try {
      const K = window.PanelContabilidad && window.PanelContabilidad.K, cache = {};
      cargasHoy().forEach(c => { const v = cacheGet(c[0], 12 * 3600000); if (v) cache[c[0]] = v; });
      sessionStorage.setItem(CLAVE_FOTO, JSON.stringify({ t: Date.now(), v: C.VERSION, dia: hoyK(), login: S.login, resumen: S.resumen, presencia: S.filtros.centroId || S.filtros.departamentoId ? null : S.presencia, cache, conta: K && K.hoy ? K.hoy.v : null }));
    } catch (e) { borrarFoto(); }
  }
  function leerFoto(sesion) {
    try { const f = JSON.parse(sessionStorage.getItem(CLAVE_FOTO)); return f && f.v === C.VERSION && f.dia === hoyK() && f.login.sesion === sesion && f.presencia ? f : null; } catch (e) { return null; }
  }
  async function ponerAlDia(sesion) {
    const b = $("#btn-recargar"); b.classList.add("girando"); b.title = "Poniendo los datos al día";
    try {
      const antes = S.cambios, [r] = await Promise.all([
        P.api("adminLogin", Object.assign({ sesion: sesion }, loteEntrada())),
        S.vista === "hoy" ? Promise.all(cargasHoy().map(c => api(c[1], c[2], c[3]).then(v => { if (S.cambios === antes) cachePut(c[0], v); else delete S.cache[c[0]]; }, () => { delete S.cache[c[0]]; }))) : null,
        S.vista === "hoy" && tiene("CONTABILIDAD") && global() && window.PanelContabilidad ? window.PanelContabilidad.pendientesHoy(true).catch(() => { window.PanelContabilidad.K.hoy = null; }) : null
      ]);
      if (S.sesion !== sesion) return;
      if (S.vista !== "hoy") cacheBorrar();
      ponerSesion(r);
      const l = (r.lote || []).map(x => x && x.ok ? x : null);
      // Si mientras tanto se ha cambiado algo, lo leído puede ser anterior a ese cambio: se vuelve a pedir.
      if (S.cambios !== antes || !l[0]) { if (window.PanelContabilidad) window.PanelContabilidad.K.hoy = null; await recargar(); return; }
      S.resumen = l[0]; if (l[1]) S.presencia = l[1]; if (l[0].catalogo) S.catalogo = l[0].catalogo;
      pintarInsignias(); cajon.alDia();
      const v = $("#v-" + S.vista);
      if (S.vista && !(v && v.contains(document.activeElement) && /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName))) pintarVista(S.vista, true);
    } catch (e) {
      if (!S.sesion) return; // la sesión había caducado: ya se ha vuelto a la entrada
      if (/sesi/i.test(e.message)) { P.alCaducar(); return; }
      P.toast("Ves los últimos datos guardados. No se han podido poner al día: " + e.message, 9000);
    } finally { b.classList.remove("girando"); b.title = "Volver a cargar los datos"; }
  }
  function salir() {
    if (S.sesion && !DEMO) P.api("adminSalir", { sesion: S.sesion }).catch(() => {});
    S.sesion = null; S.login = null; document.dispatchEvent(new CustomEvent("zuuma:sesion", { detail: {} })); borrarFoto(); if (!DEMO) P.almacen.del("adminSesion");
    clearInterval(S.timerHoy); cajon.cerrar();
    $("#p-app").classList.add("oculto"); $("#p-login").classList.remove("oculto");
    if (DEMO) location.reload();
  }
  async function recargar(btn, lote) {
    cacheBorrar();
    if (btn) P.ocupado(btn, true, "");
    try {
      const l = (lote || []).map(x => x && x.ok ? x : null);
      const [r, p] = l[0] ? [l[0], l[1] || null] : await Promise.all([api("adminResumen"), tiene("FICHAJE") || tiene("AUSENCIAS") ? api("adminPresencia", filtros()).catch(() => null) : null]);
      S.resumen = r; S.presencia = p;
      if (r && r.catalogo) S.catalogo = r.catalogo;
      if (!S.org) { try { S.org = await api("adminOrganizacion"); pintarFiltros(); } catch (e) {} }
      pintarInsignias(); cajon.alDia();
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
    const firmas = tiene("FIRMAS") ? (S.resumen && S.resumen.pendientesEmpresa || []).length : 0;
    const fi = tiene("FICHAJE") ? 1 : 0, au = tiene("AUSENCIAS") ? 1 : 0;
    p.solicitudes = fi * (p.solicitudes || 0); p.intercambios = fi * (p.intercambios || 0); p.incidencias = fi * (p.incidencias || 0); p.ausencias = au * (p.ausencias || 0);
    return { solicitudes: p.solicitudes || 0, ausencias: p.ausencias || 0, intercambios: p.intercambios || 0, incidencias: p.incidencias || 0, firmas: firmas, total: (p.solicitudes || 0) + (p.ausencias || 0) + (p.intercambios || 0) + (p.incidencias || 0) + firmas };
  }
  function insignia(nombre, n) { $$("[data-insignia='" + nombre + "']").forEach(x => { x.textContent = n || ""; x.classList.toggle("vacia", !n); }); }
  function pintarInsignias() {
    const p = pendientesTotales();
    insignia("inicio", p.total); insignia("total", p.total);
    insignia("hoy", S.presencia ? (S.presencia.grupos || {}).NO_HA_LLEGADO : 0);
    if (HOY_UNICO) { const n = S.totalHoy === undefined ? p.total : S.totalHoy; insignia("hoy", n); insignia("total", n); }
    insignia("jornada", p.solicitudes + p.intercambios + p.incidencias);
    insignia("ausencias", p.ausencias); insignia("documentos", p.firmas);
  }

  // ---------- Navegación ----------
  // 2.6.0: cada cliente ve solo los módulos que tiene contratados.
  const VISTA_MODULOS = { hoy: ["FICHAJE"], jornada: ["FICHAJE"], ausencias: ["AUSENCIAS"], documentos: ["FIRMAS"], informes: ["FICHAJE", "AUSENCIAS"], contabilidad: ["CONTABILIDAD"] };
  if (HOY_UNICO) delete VISTA_MODULOS.hoy;
  // 2.6.2: la contabilidad es solo de los administradores generales (el servidor también lo impide).
  function tiene(m) { if (m === "CONTABILIDAD" && !global()) return false; const l = S.empresa && S.empresa.modulos; return !Array.isArray(l) || l.includes(m); }
  function vistaPermitida(v) { const n = VISTA_MODULOS[v]; return !n || n.some(tiene); }
  function aplicarModulos() {
    $$("#menu a[data-vista], nav.pie-menu a[data-vista]").forEach(a => a.classList.toggle("sin-modulo", !vistaPermitida(a.dataset.vista)));
    const g = $("#grupo-conta"); if (g) g.classList.toggle("sin-modulo", !tiene("CONTABILIDAD"));
  }
  function ir(vista, sub) { location.hash = "#" + vista + (sub ? "/" + sub : ""); }
  function enrutar() {
    if (!S.sesion) return;
    const h = location.hash.replace(/^#/, "").split("/");
    let vista = $("#v-" + h[0]) ? h[0] : "inicio";
    if (HOY_UNICO && vista === "inicio") vista = "hoy";
    if (vista === "organizacion" && !global()) { ir("inicio"); return; }
    if (!vistaPermitida(vista)) { ir("inicio"); return; }
    cerrarMenu();
    $$("#menu a, nav.pie-menu a").forEach(a => { const act = a.dataset.vista === vista; a.classList.toggle("activa", act); if (act) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current"); });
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
    cont.appendChild(cabecera("Buenos días", DIAS[(hoy.getDay() + 6) % 7] + " " + hoy.getDate() + " de " + MESES[hoy.getMonth()] + " de " + hoy.getFullYear(), [tiene("FICHAJE") ? boton("Añadir fichaje", "blanco medio", () => abrirFichajeManual(), "reloj-mas") : null, tiene("AUSENCIAS") ? boton("Registrar ausencia", "blanco medio", () => abrirAusenciaNueva(), "ausencias") : null, boton("Nueva persona", "medio", () => abrirFicha(null), "mas")].filter(Boolean)));
    const kp = el("div", { class: "kpis-inicio" }); cont.appendChild(kp);
    const rej = el("div", { class: "inicio-rejilla" }); cont.appendChild(rej);
    const cBandeja = el("section", { class: "tarjeta", "aria-labelledby": "t-bandeja" }), cHoy = el("section", { class: "tarjeta", "aria-labelledby": "t-hoy" }), cSemana = el("section", { class: "tarjeta", "aria-labelledby": "t-semana" }), cMes = el("section", { class: "tarjeta", "aria-labelledby": "t-mes" });
    rej.appendChild(cBandeja);
    if (tiene("FICHAJE")) { rej.appendChild(cHoy); rej.appendChild(cSemana); rej.appendChild(cMes); }
    pintarKpis(kp);
    cargarBandeja(cBandeja);
    if (tiene("FICHAJE")) { pintarHoyCompacto(cHoy); cargarSemana(cSemana); cargarMes(cMes); }
  }
  function pintarKpis(kp) {
    const g = (S.presencia && S.presencia.grupos) || {}, p = pendientesTotales();
    kp.innerHTML = "";
    [tiene("FICHAJE") && ["#1E8E4E", "hoy", "hoy", g.TRABAJANDO || 0, "Trabajando ahora", g.EN_PAUSA ? g.EN_PAUSA + " en pausa" : ""],
      tiene("FICHAJE") && ["#C1121F", "aviso", "hoy", g.NO_HA_LLEGADO || 0, "No han llegado", ""],
      tiene("AUSENCIAS") && ["#2E86DE", "ausencias", "ausencias", g.AUSENTE || 0, "Ausentes hoy", ""],
      ["#E8731B", "campana", "inicio", p.total - p.firmas, "Pendientes de atender", ""],
      tiene("FIRMAS") && ["#B7791F", "firmar", "documentos/firma", p.firmas, "Firmas de empresa", ""]
    ].filter(Boolean).forEach(k => kp.appendChild(el("a", { class: "kpi-tarjeta", href: "#" + k[2], style: "--c:" + k[0] }, [circulo(k[1]), el("div", {}, [el("div", { class: "cifra", text: String(k[3]) }), el("div", { class: "etiqueta", text: k[4] + (k[5] ? " · " + k[5] : "") })])])));
  }
  // Reúne lo pendiente de personal. `tipo` y `p` (1 = primero) los usa la pantalla «Hoy» única; `fallos`, lo que no se ha podido leer.
  // Lecturas de la pantalla «Hoy»: [clave, acción, datos, opciones].
  function cargasHoy() {
    const mesAnt = mesAnterior(), desde7 = sumarDias(hoyK(), -7), l = [];
    if (tiene("FICHAJE")) l.push(["solicitudes", "adminSolicitudes", { estado: "PENDIENTE" }], ["correcciones", "adminCorrecciones", { estado: "PENDIENTE" }],
      ["incidencias" + desde7 + claveF(), "adminIncidencias", Object.assign({ desde: desde7, hasta: hoyK() }, filtros()), { timeoutMs: 120000 }],
      ["saldos" + mesAnt + claveF(), "adminSaldos", Object.assign({ mes: mesAnt }, filtros()), { timeoutMs: 120000 }]);
    if (tiene("AUSENCIAS")) l.push(["ausencias" + mesK() + claveF(), "adminAusencias", Object.assign({ mes: mesK() }, filtros()), { timeoutMs: 90000 }]);
    return l;
  }
  async function reunirPendientes(despues, fallos) {
    const mesAnt = mesAnterior(), desde7 = sumarDias(hoyK(), -7);
    const mal = texto => () => { if (fallos) fallos.push(texto); return null; };
    const correcciones = Promise.all(GANCHOS.pendientesJornada.map(g => Promise.resolve(g({ despues: despues, inicio: true })).catch(() => { mal("las correcciones de fichajes")(); return []; })));
    const [sol, aus, inc, sal] = await Promise.all([
      tiene("FICHAJE") ? conCache("solicitudes", 60000, () => api("adminSolicitudes", { estado: "PENDIENTE" })).catch(mal("las solicitudes de la plantilla")) : null,
      tiene("AUSENCIAS") ? conCache("ausencias" + mesK() + claveF(), 60000, () => api("adminAusencias", Object.assign({ mes: mesK() }, filtros()), { timeoutMs: 90000 })).catch(mal("las ausencias")) : null,
      tiene("FICHAJE") ? conCache("incidencias" + desde7 + claveF(), 60000, () => api("adminIncidencias", Object.assign({ desde: desde7, hasta: hoyK() }, filtros()), { timeoutMs: 120000 })).catch(mal("los avisos de jornada")) : null,
      tiene("FICHAJE") ? conCache("saldos" + mesAnt + claveF(), 120000, () => api("adminSaldos", Object.assign({ mes: mesAnt }, filtros()), { timeoutMs: 120000 })).catch(mal("el cierre del mes")) : null
    ]);
    const items = [];
    const extra = await correcciones;
    extra.forEach(l => (l || []).forEach(it => items.push(it)));
    (sol && sol.solicitudes || []).filter(s => !(s.tienePropuesta && GANCHOS.pendientesJornada.length)).forEach(s => items.push({ fecha: s.fecha, icono: "editar", clase: "aviso", quien: s.nombre, que: "Pide corregir el " + P.diaCorto(s.dia) + ": " + s.texto, acciones: [boton("Añadir fichaje", "mini", () => abrirFichajeManual({ trabajadorId: s.trabajadorId, fecha: s.dia, nota: "Solicitud del trabajador: " + String(s.texto).slice(0, 150), solicitudId: s.id }, despues), "reloj-mas"), boton("Ya está", "mini secundario", b => resolverSolicitud(s, "RESUELTA", b, despues), "check"), boton("Rechazar", "mini blanco", b => resolverSolicitud(s, "RECHAZADA", b, despues), "cerrar")] }));
    (sol && sol.intercambios || []).filter(x => x.estado === "ACEPTADO").forEach(x => items.push({ fecha: x.creado || hoyK(), icono: "intercambio", clase: "azul", quien: x.solicitante + " y " + x.companero, que: "Se cambian el turno: " + P.diaCorto(x.diaSolicitante) + " por " + P.diaCorto(x.diaCompanero) + (x.motivo ? ". " + x.motivo : ""), acciones: [boton("Validar", "mini ok", b => validarIntercambio(x, true, b, despues), "check"), boton("Rechazar", "mini blanco", b => validarIntercambio(x, false, b, despues), "cerrar")] }));
    (aus && aus.pendientes || []).forEach(a => items.push({ fecha: a.creado || a.desde, icono: "ausencias", clase: "azul", quien: a.nombre, que: a.tipo + " " + textoFechas(a) + (a.nota ? ". " + a.nota : ""), acciones: [boton("Aprobar", "mini ok", b => resolverAusencia(a, "APROBADA", b, despues), "check"), boton("Rechazar", "mini blanco", b => resolverAusencia(a, "RECHAZADA", b, despues), "cerrar")] }));
    const porPersona = {};
    (tiene("FIRMAS") && S.resumen && S.resumen.pendientesEmpresa || []).forEach(p => { (porPersona[p.nombre] = porPersona[p.nombre] || []).push(p); });
    Object.keys(porPersona).forEach(n => { const l = porPersona[n]; items.push({ fecha: l[0].fecha, icono: "firmar", clase: "error", tipo: "firma", docs: l.length, quien: n, que: l.length === 1 ? "Ha firmado «" + l[0].titulo + "». Falta la firma de la empresa." : l.length + " documentos firmados esperan la firma de la empresa.", acciones: [boton("Firmar", "mini", () => abrirFirmaEmpresa(l.map(x => x.firmaId)), "firmar")] }); });
    (inc && inc.incidencias || []).filter(i => !i.revisada).forEach(i => items.push({ fecha: i.dia, icono: "aviso", clase: "aviso", tipo: "incidencia", p: 2, quien: i.nombre, que: i.titulo + " el " + P.diaCorto(i.dia) + ". " + i.texto, acciones: [boton("Revisado", "mini secundario", b => revisarIncidencia(i, b, despues), "check")] }));
    if (sal && sal.filas) {
      sal.filas.filter(f => f.conformidad && f.conformidad.estado === "NO_CONFORME").forEach(f => items.push({ fecha: f.conformidad.fecha || mesAnt + "-28", icono: "calendario", clase: "error", quien: f.nombre, que: "No está conforme con su registro de " + mesTexto(mesAnt) + (f.conformidad.comentario ? ": «" + f.conformidad.comentario + "»" : "."), acciones: [boton("Ver jornada", "mini secundario", () => ir("jornada", "registro/" + mesAnt + "/" + f.trabajadorId), "ver"), boton("Añadir fichaje", "mini blanco", () => abrirFichajeManual({ trabajadorId: f.trabajadorId, fecha: mesAnt + "-01" }, despues), "reloj-mas")] }));
      const abiertos = sal.filas.filter(f => f.estado !== "CERRADO" && (f.trabajadoMin > 0 || f.teoricoMin > 0));
      if (abiertos.length) items.push({ fecha: mesAnt + "-28", icono: "candado", clase: "neutro", p: 2, quien: mesTexto(mesAnt).replace(/^./, x => x.toUpperCase()), que: "Sigue sin cerrar para " + abiertos.length + " persona" + (abiertos.length > 1 ? "s" : "") + ". Al cerrar, nadie puede cambiar esos fichajes.", acciones: [boton("Cerrar el mes", "mini secundario", b => cerrarMes(mesAnt, b, despues), "candado")] });
    }
    return items;
  }
  async function cargarBandeja(c) {
    c.innerHTML = ""; c.appendChild(el("div", { class: "cab-tarjeta" }, [el("h2", { id: "t-bandeja" }, ["Pendientes de atender", ayuda("Todo lo que espera una decisión: correcciones, ausencias, intercambios, firmas, avisos y meses por cerrar. Las acciones se hacen desde aquí mismo.")])]));
    const lista = el("div", { class: "lista-scroll" }); c.appendChild(lista); cargandoEn(lista, "Buscando pendientes");
    const recargarBandeja = () => cargarBandeja(c);
    const despues = async () => { pintarKpis($(".kpis-inicio")); await recargarBandeja(); };
    const items = await reunirPendientes(despues);
    items.sort((a, b) => String(a.fecha) < String(b.fecha) ? -1 : 1);
    lista.innerHTML = "";
    if (!items.length) { lista.appendChild(vacio("Todo al día. No hay nada pendiente de atender.")); return; }
    const ul = el("ul", { class: "bandeja" });
    items.forEach(it => ul.appendChild(el("li", {}, [circulo(it.icono, it.clase), el("div", { class: "que" }, [el("strong", { text: it.quien }), el("span", { text: it.que }), it.detalle || null, el("span", { class: "peq cuando", text: hace(/^\d{4}-\d{2}-\d{2}$/.test(it.fecha) ? P.fechaDeClave(it.fecha).toISOString() : it.fecha) })]), el("div", { class: "acciones" }, it.acciones)])));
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
    c.appendChild(el("div", { class: "escala-hoy" }, [el("span", { text: hh(e.ini) }), el("span", { text: "Claro: horario previsto. Oscuro: fichado. Raya: ahora." }), el("span", { text: hh(e.fin) })]));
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
    cont.appendChild(cabecera(HOY_UNICO ? "Equipo en tiempo real" : "Hoy", "Presencia en tiempo real. Se actualiza cada minuto.", (HOY_UNICO ? [boton("Volver a Hoy", "blanco medio", () => ir("hoy"), "izq")] : []).concat([boton("Añadir fichaje", "blanco medio", () => abrirFichajeManual(), "reloj-mas"), boton("Actualizar", "blanco medio", b => cargarHoy(cont, b), "actualizar")])));
    const caja = el("div"); cont.appendChild(caja);
    cargarHoy(cont);
    clearInterval(S.timerHoy);
    S.timerHoy = setInterval(() => { if (!document.hidden && S.vista === "hoy") cargarHoy(cont); }, 60000);
  }
  async function cargarHoy(cont, btn) {
    const destino = cont.children[1];
    if (btn) P.ocupado(btn, true, "");
    try { S.presencia = await api("adminPresencia", filtros()); pintarInsignias(); } catch (e) { P.toast(e.message, 6000); }
    if (btn) P.ocupado(btn, false);
    const r = S.presencia; if (!r || S.vista !== "hoy" || cont.children[1] !== destino) return;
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
    caja.appendChild(el("div", { class: "tarjeta sin-relleno" }, [el("div", { class: "tabla-scroll" }, [t]), el("div", { class: "leyenda" }, [el("span", {}, [el("span", { class: "muestra", style: "background:var(--marca-suave)" }), "Horario previsto"]), el("span", {}, [el("span", { class: "muestra", style: "background:var(--negro)" }), "Tiempo fichado"]), el("span", {}, [el("span", { class: "muestra", style: "background:var(--rojo);width:3px" }), "Ahora"]), el("span", { class: "peq", text: "Actualizado a las " + new Date().toLocaleTimeString("es-ES", { hour: "2-digit", minute: "2-digit" }) })])]));
  }

  // ---------- Personas ----------
  const PF = { texto: "", estado: "ACTIVO", centroId: "", departamentoId: "" };
  function pintarPersonas(cont, recargando, params) {
    cont.innerHTML = "";
    const lista = trabajadores().filter(t => !t.suprimido);
    cont.appendChild(cabecera("Personas", lista.filter(t => t.estado === "ACTIVO").length + " en activo", [boton("Nueva persona", "medio", () => abrirFicha(null), "mas")]));
    const barra = el("div", { class: "barra-herramientas" });
    const inp = entrada("search", PF.texto, { placeholder: "Buscar por nombre, DNI o email", "aria-label": "Buscar", style: "min-width:240px" });
    inp.addEventListener("input", () => { PF.texto = inp.value; pintarTablaPersonas(caja); });
    barra.appendChild(inp);
    const chipsEstado = el("div", { class: "chips", role: "group", "aria-label": "Estado" });
    [["ACTIVO", "En activo"], ["BAJA", "De baja"], ["", "Todas"]].forEach(x => chipsEstado.appendChild(el("button", { type: "button", class: "chip pulsable" + (PF.estado === x[0] ? " activa" : ""), text: x[1], "aria-pressed": PF.estado === x[0] ? "true" : "false", onclick: () => { PF.estado = x[0]; pintarPersonas(cont); } })));
    barra.appendChild(chipsEstado);
    const centros = (S.org && S.org.centros || []).filter(c => c.activo), deps = (S.org && S.org.departamentos || []).filter(c => c.activo);
    if (centros.length > 1) { const ch = el("div", { class: "chips", role: "group", "aria-label": "Centro" }); [{ id: "", nombre: "Todos los centros" }].concat(centros).forEach(c => ch.appendChild(el("button", { type: "button", class: "chip pulsable" + (PF.centroId === c.id ? " activa" : ""), text: c.nombre, onclick: () => { PF.centroId = c.id; pintarPersonas(cont); } }))); barra.appendChild(ch); }
    if (deps.length) { const ch = el("div", { class: "chips", role: "group", "aria-label": "Departamento" }); [{ id: "", nombre: "Todos los departamentos" }].concat(deps).forEach(c => ch.appendChild(el("button", { type: "button", class: "chip pulsable" + (PF.departamentoId === c.id ? " activa" : ""), text: c.nombre, onclick: () => { PF.departamentoId = c.id; pintarPersonas(cont); } }))); barra.appendChild(ch); }
    cont.appendChild(barra);
    const caja = el("div", { class: "tarjeta sin-relleno" }); cont.appendChild(caja);
    pintarTablaPersonas(caja);
    if (params && params[0] && !recargando) { if (params[0] === "nueva") abrirFicha(null); else { const t = trabajadorPorId(params[0]); if (t) abrirFicha(t); } history.replaceState(null, "", "#personas"); }
  }
  function docsPendientes(t) { return docsMatriz().filter(d => { const e = t.docs && t.docs[d.id]; const est = e ? e.estado : (d.obligatorio ? "FALTA" : "NO_APLICA"); return ["FALTA", "CADUCADO", "VERSION_ANTIGUA", "PENDIENTE_EMPRESA"].indexOf(est) >= 0; }).length; }
  function pintarTablaPersonas(caja) {
    const q = PF.texto.trim().toLowerCase();
    const lista = trabajadores().filter(t => !t.suprimido && (!PF.estado || t.estado === PF.estado) && (!PF.centroId || t.centroId === PF.centroId) && (!PF.departamentoId || depsDe(t).indexOf(PF.departamentoId) >= 0) && (!q || (nombreCompleto(t) + " " + t.dni + " " + t.email).toLowerCase().indexOf(q) >= 0));
    const t = tabla(["Persona", hayCentros() ? "Centro · departamento" : "Departamento", "Alta", "Documentos", "PIN de fichaje", "Estado", ""]);
    const tb = t.tBodies[0];
    lista.forEach(x => {
      const pend = docsPendientes(x);
      const tr = fila([celdaPersona(nombreCompleto(x), x.puesto || ""), { text: [nombreCentro(x.centroId) || x.centro, nombresDeps(x)].filter(Boolean).join(" · ") }, { text: x.fechaAlta ? P.fechaCorta(x.fechaAlta) : "" },
        el("td", {}, [chip(pend ? pend + " pendiente" + (pend > 1 ? "s" : "") : "Al día", pend ? "error" : "ok")]),
        el("td", {}, [chip(x.bloqueoMin ? "Bloqueado" : x.tienePin ? "Tiene PIN" : "Sin PIN", x.bloqueoMin ? "error" : x.tienePin ? "ok" : "aviso")]),
        el("td", {}, [chip(x.estado === "ACTIVO" ? "En activo" : x.archivado ? "Baja (archivado)" : "Baja", x.estado === "ACTIVO" ? "ok" : "neutro")]),
        el("td", { class: "derecha" }, [ico("der")])], { class: "pulsable", tabindex: "0", role: "button", "aria-label": "Abrir la ficha de " + nombreCompleto(x) });
      tr.addEventListener("click", () => abrirFicha(x));
      tr.addEventListener("keydown", e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); abrirFicha(x); } });
      tb.appendChild(tr);
    });
    vacia(tb, 7, q ? "Nadie coincide con la búsqueda." : "No hay personas con estos filtros.");
    caja.innerHTML = ""; caja.appendChild(el("div", { class: "tabla-scroll" }, [t]));
  }

  // ---------- Ficha de una persona (cajón) ----------
  function abrirFicha(t, pestanaInicial) {
    const nuevo = !t || !t.id;
    t = t || {};
    if (!nuevo) t = trabajadorPorId(t.id) || t; // la lista puede llevar un rato en pantalla: siempre lo último que se sabe
    const pestanas = [{ id: "datos", texto: "Datos", pintar: (c, p) => pintarFichaDatos(c, p, t) }];
    if (!nuevo) [tiene("FICHAJE") && { id: "horario", texto: "Horario", pintar: (c, p) => pintarFichaHorario(c, p, t) }, tiene("FIRMAS") && { id: "documentos", texto: "Documentos", pintar: (c, p) => pintarFichaDocumentos(c, p, t) }, tiene("FICHAJE") && { id: "jornada", texto: "Jornada", pintar: (c, p) => pintarFichaJornada(c, p, t) }, tiene("AUSENCIAS") && { id: "ausencias", texto: "Ausencias", pintar: (c, p) => pintarFichaAusencias(c, p, t) }].filter(Boolean).forEach(x => pestanas.push(x));
    const sub = () => [t.puesto, nombreCentro(t.centroId) || t.centro, t.estado === "BAJA" ? "de baja" : ""].filter(Boolean).join(" · ");
    const enlaces = () => (S.resumen && S.resumen.enlaces || []).filter(e => e.trabajadorId === t.id);
    const huella = x => JSON.stringify([x, enlaces()]);
    let vista = huella(t);
    cajon.abrir({ titulo: nuevo ? "Nueva persona" : nombreCompleto(t), sub: nuevo ? "Alta en el portal" : sub(), icono: "personas", pestanas: pestanas, pestanaInicial: pestanaInicial,
      // Han llegado datos nuevos con la ficha abierta: se enseñan, salvo que se esté escribiendo en ella.
      alDia: nuevo ? null : (escribiendo, pestana) => {
        const n = trabajadorPorId(t.id); if (!n || huella(n) === vista) return false;
        vista = huella(n);
        if (escribiendo) { P.toast("Hay datos más recientes de " + n.nombre + ". Cierra la ficha y vuelve a abrirla antes de guardar.", 9000); return false; }
        t = n; cajon.titulo(nombreCompleto(t), sub());
        return pestana === "datos" || pestana === "documentos";
      } });
  }
  // Lo que la persona escribió y firmó en su alta: se consulta, no se vuelve a escribir. Solo administradores generales.
  function cajaDatosAlta(t) {
    const cu = el("div", { style: "margin-top:10px" }), d = el("details", { class: "avanzado" }, [el("summary", { text: "Datos que dio en su alta (cuenta, Seguridad Social, dirección)" }), cu]);
    let pedido = false;
    d.addEventListener("toggle", async () => {
      if (!d.open || pedido) return; pedido = true; cargandoEn(cu, "Buscando sus datos");
      try {
        const r = await api("adminDatosPersona", { trabajadorId: t.id }); cu.innerHTML = "";
        if (!r.datos.length) { cu.appendChild(el("p", { class: "peq", text: r.fecha ? "Firmó sus datos el " + P.fechaCorta(r.fecha) + ". Están en el PDF firmado, en la pestaña Documentos." : "Todavía no ha firmado sus datos." })); return; }
        const tb = tabla(["Dato", "Valor", ""]);
        r.datos.forEach(x => tb.tBodies[0].appendChild(fila([x.etiqueta, { text: x.valor }, el("td", {}, [boton("Copiar", "mini blanco", () => navigator.clipboard.writeText(x.valor).then(() => P.toast("Copiado: " + x.etiqueta), () => P.toast("No se ha podido copiar.")))])])));
        cu.appendChild(el("div", { class: "tabla-scroll" }, [tb]));
        cu.appendChild(el("p", { class: "peq", text: "Los escribió y firmó la persona el " + P.fechaCorta(r.fecha) + ". Si cambia algo, envíale de nuevo el documento «" + ((S.catalogo.find(x => x.id === "DATOS_ALTA") || {}).titulo || "Datos del alta") + "»: le saldrá relleno y solo tendrá que corregirlo." }));
      } catch (e) { pedido = false; cu.innerHTML = ""; cu.appendChild(el("p", { class: "peq", text: e.message })); }
    });
    return d;
  }
  function pintarFichaDatos(c, pie, t) {
    const org = S.org || { centros: [], departamentos: [] };
    const f = {};
    const V = (k, d) => t[k] === undefined || t[k] === null ? (d === undefined ? "" : d) : t[k];
    f.nombre = entrada("text", V("nombre"), { autocomplete: "off", required: true }); f.apellidos = entrada("text", V("apellidos")); f.dni = entrada("text", V("dni")); f.email = entrada("email", V("email")); f.movil = entrada("tel", V("movil")); f.puesto = entrada("text", V("puesto"));
    f.fechaAlta = entrada("date", String(V("fechaAlta")).slice(0, 10)); f.estado = selector([["ACTIVO", "En activo"], ["BAJA", "Baja"]], V("estado", "ACTIVO"), null); f.fechaBaja = entrada("date", String(V("fechaBaja")).slice(0, 10));
    f.centroId = selector((org.centros || []).filter(x => x.activo || x.id === t.centroId), V("centroId"), "Sin centro"); f.centro = entrada("text", V("centro"));
    const deps = (org.departamentos || []).filter(x => x.activo || depsDe(t).indexOf(x.id) >= 0);
    f.deps = deps.map(x => { const i = el("input", { type: "checkbox", value: x.id }); i.checked = depsDe(t).indexOf(x.id) >= 0; return i; });
    f.jornada = selector([["COMPLETA", "Completa"], ["PARCIAL", "Parcial"], ["REDUCIDA", "Reducida"]], V("jornada"), "Sin indicar"); f.porcentaje = entrada("number", V("porcentaje"), { min: 1, max: 100, placeholder: "100" }); f.vacacionesDias = entrada("number", V("vacacionesDias"), { placeholder: "Los de la empresa" }); f.codigo = entrada("text", V("codigo"), { placeholder: "Para la tableta" }); f.codigoNomina = entrada("text", V("codigoNomina"), { placeholder: "El de la gestoría", maxlength: "12" });
    const aj = t.ajustes || {};
    f.canales = selector([["WEB,TABLETA", "Móvil o tableta"], ["WEB", "Solo su móvil u ordenador"], ["TABLETA", "Solo la tableta del centro"]], aj.canalesFichaje || "", "Como su centro"); f.geo = selector([["NO", "Puede fichar sin ubicación (remoto o sin centro fijo)"], ["OPCIONAL", "Se guarda si la permite"], ["OBLIGATORIA", "Obligatoria: solo cerca de su centro"]], aj.geolocalizacion || "", "Como su centro"); f.saldo = selector([["SI", "Sí"], ["NO", "No"]], aj.mostrarSaldoTrabajador || "", "Como su centro"); f.rec = selector([["SI", "Sí"], ["NO", "No"]], aj.recordatorioFichar || "", "Como su centro"); f.avHora = selector([["SI", "Sí"], ["NO", "No"]], aj.avisoHoraFichaje || "", "Como su centro"); f.fest = entrada("text", aj.festivosCalendarios || "", { placeholder: "Los de su centro" });
    const error = el("div", { class: "nota-cajon error oculto", role: "alert" });
    c.appendChild(error);
    if (t.suprimido) c.appendChild(el("div", { class: "nota-cajon", text: "Expediente suprimido: los datos personales se han borrado y la ficha ya no se puede editar." }));
    else if (t.archivado) { const puede = t.suprimirDesde && new Date(t.suprimirDesde) <= new Date(); c.appendChild(el("div", { class: "nota-cajon", text: "Expediente archivado el " + P.fechaCorta(t.archivado) + ". Se conserva bloqueado hasta el " + P.fechaCorta(t.suprimirDesde) + (puede ? ". El plazo ya se ha cumplido: se puede suprimir." : ". Si vuelve a trabajar, cambia el estado a En activo.") })); }
    c.appendChild(el("div", { class: "dos" }, [campo("Nombre *", f.nombre), campo("Apellidos *", f.apellidos)]));
    c.appendChild(el("div", { class: "dos" }, [campo("DNI o NIE *", f.dni), campo("Email *", f.email)]));
    c.appendChild(el("div", { class: "dos" }, [campo("Móvil", f.movil), campo("Puesto *", f.puesto)]));
    c.appendChild(el("div", { class: "dos" }, [campo("Fecha de alta", f.fechaAlta), hayCentros() ? campo("Centro", f.centroId) : campo("Centro", f.centro)]));
    if (deps.length) c.appendChild(el("fieldset", { class: "campo marcas-dep" }, [el("legend", {}, ["Departamentos", ayuda("Sirven para filtrar la plantilla, agrupar las ausencias, mandar tareas o documentos a un grupo y dar acceso a un responsable solo a su equipo. No cambian el horario ni el sueldo.")]),
      el("div", { class: "lista-marcas" }, deps.map((x, i) => el("label", { class: "chk" }, [f.deps[i], " " + x.nombre]))), el("small", { class: "ayuda", text: "Marca todos en los que trabaja." })]));
    if (t.id) c.appendChild(el("div", { class: "dos" }, [campo("Estado", f.estado), campo("Fecha de baja", f.fechaBaja)]));
    c.appendChild(campo("Ubicación al fichar", f.geo, "A quien trabaje en remoto, se mueva entre clientes o no tenga centro fijo, márcale «Puede fichar sin ubicación». Con «Como su centro» se aplica lo que tenga configurado su centro (si es obligatoria, solo podrá fichar cerca de él)."));
    c.appendChild(el("details", { class: "avanzado" }, [el("summary", { text: "Jornada, vacaciones y ajustes" }),
      el("div", { class: "tres", style: "margin-top:10px" }, [campo("Tipo de jornada", f.jornada), campo("Porcentaje", f.porcentaje), campo("Vacaciones al año", f.vacacionesDias)]),
      el("div", { class: "dos" }, [campo("Código de fichaje", f.codigo, "Número corto para fichar en la tableta."), campo("Cómo ficha", f.canales)]),
      campo("Código en el programa de nóminas", f.codigoNomina, "Lo facilita la gestoría. Se usa en la exportación de incidencias para nóminas."),
      el("div", { class: "dos" }, [campo("Ve su saldo", f.saldo), campo("Recordatorio", f.rec)]),
      campo("Aviso a la hora de fichar", f.avHora, "Le llega al móvil a la hora de su entrada, pausa, vuelta y salida según su horario, si tiene los avisos activados en su dispositivo."),
      campo("Calendarios de festivos", f.fest, "Separados por comas. Vacío: los de su centro.")]));
    if (t.id && !t.suprimido && tiene("FIRMAS") && global() && t.docs && t.docs.DATOS_ALTA && t.docs.DATOS_ALTA.fecha) c.appendChild(cajaDatosAlta(t));
    const guardar = boton("Guardar", "", async b => {
      const d = { id: t.id || "", nombre: f.nombre.value.trim(), apellidos: f.apellidos.value.trim(), dni: f.dni.value.trim().toUpperCase(), email: f.email.value.trim().toLowerCase(), movil: f.movil.value.trim(), puesto: f.puesto.value.trim(), centro: f.centro.value.trim(), fechaAlta: f.fechaAlta.value, estado: f.estado.value, fechaBaja: f.fechaBaja.value, departamentoIds: f.deps.filter(i => i.checked).map(i => i.value), jornada: f.jornada.value, porcentaje: f.porcentaje.value, vacacionesDias: f.vacacionesDias.value, codigo: f.codigo.value.trim(), codigoNomina: f.codigoNomina.value.trim(), ajustes: Object.assign({}, aj, { canalesFichaje: f.canales.value, geolocalizacion: f.geo.value, mostrarSaldoTrabajador: f.saldo.value, recordatorioFichar: f.rec.value, avisoHoraFichaje: f.avHora.value, festivosCalendarios: f.fest.value.trim() }) };
      d.departamentoId = d.departamentoIds[0] || "";
      if (hayCentros()) d.centroId = f.centroId.value;
      if (!d.nombre || !d.apellidos || !d.dni || !d.email || !d.puesto) { error.textContent = "Faltan campos obligatorios: nombre, apellidos, DNI, email y puesto."; error.classList.remove("oculto"); return; }
      error.classList.add("oculto");
      const dni = d.dni.replace(/[\s.-]/g, ""), n = /^[XYZ]?\d{7,8}[A-Z]$/.test(dni) && dni.replace(/^[XYZ]/, x => "XYZ".indexOf(x));
      const era = String(t.dni || "").toUpperCase().replace(/[\s.-]/g, ""); if (n) d.dni = dni; // sin puntos ni guiones, para que no haya dos iguales escritos distinto
      if (n && dni !== era && "TRWAGMYFPDXBNJZSQVHLCKE"[parseInt(n, 10) % 23] !== n.slice(-1)) { error.textContent = "La letra del DNI o NIE no corresponde a ese número. Compruébalo."; error.classList.remove("oculto"); return; }
      if (!n && dni !== era && !await dialogo.confirmar("¿Es un pasaporte?", "«" + d.dni + "» no tiene forma de DNI ni de NIE. Este número va al contrato y a los documentos que firma.", { ok: "Sí, guardar" })) return;
      P.ocupado(b, true, "Guardando");
      try {
        const r = await api("adminTrabajador", { trabajador: d });
        if (r.archivado) P.toast("Guardado. Expediente archivado y bloqueado hasta el " + P.fechaCorta(r.archivado.suprimirDesde) + ".", 8000);
        else if (r.reactivado) P.toast("Guardado. Expediente reactivado: necesitará un PIN nuevo para fichar.", 8000);
        else P.toast(t.id ? "Datos guardados." : "Persona dada de alta. Ahora puedes enviarle el paquete de documentos.");
        cajon.cerrar(); await recargar();
        if (!t.id) { const nuevo = trabajadores().find(x => x.email === d.email); if (nuevo) abrirFicha(nuevo, "documentos"); }
      } catch (e) { error.textContent = e.message; error.classList.remove("oculto"); P.ocupado(b, false); }
    });
    guardar.disabled = !!t.suprimido;
    const mas = t.id && !t.suprimido ? el("button", { type: "button", class: "btn blanco", onclick: e => menuEmergente(e.currentTarget, [
      t.estado !== "BAJA" ? { texto: t.tienePin ? "Enviar enlace para cambiar el PIN" : "Enviar enlace para crear el PIN", icono: "enlace", fn: () => enlacePin(t) } : null,
      t.bloqueoMin ? { texto: "Desbloquear el fichaje (" + t.bloqueoMin + " min)", icono: "candado", fn: () => desbloquear(t) } : null,
      global() && t.archivado && t.suprimirDesde && new Date(t.suprimirDesde) <= new Date() ? { texto: "Suprimir el expediente", icono: "cerrar", clase: "peligro", fn: () => suprimir(t) } : null
    ].filter(Boolean), "Más acciones") }, [ico("puntos"), "Más"]) : null;
    cajon.pie([mas ? el("div", { class: "izq" }, [mas]) : null, boton("Cancelar", "secundario", () => cajon.cerrar()), guardar]);
  }
  async function enlacePin(t) {
    if (t.tienePin && !await dialogo.confirmar("Cambiar el PIN", t.nombre + " ya tiene PIN. Se borrará el actual y recibirá un enlace para elegir otro. Si solo lo ha olvidado, también puede pedirlo desde la página de fichar.", { ok: "Enviar enlace" })) return;
    await llamar(null, "adminEnlacePin", { trabajadorId: t.id, restablecer: !!t.tienePin }, async r => { P.toast("Enlace enviado a " + (r.email || t.email) + ".", 6000); await recargar(); });
  }
  async function desbloquear(t) {
    if (!await dialogo.confirmar("Desbloquear el fichaje", "Se ponen a cero los intentos fallidos de PIN de " + t.nombre + " y podrá volver a fichar. Hazlo solo si has comprobado que es esa persona quien lo pide.", { ok: "Desbloquear" })) return;
    await llamar(null, "adminDesbloquearFichaje", { trabajadorId: t.id }, async () => { P.toast(t.nombre + " ya puede volver a fichar.", 6000); cajon.cerrar(); await recargar(); });
  }
  async function suprimir(t) {
    const dni = await dialogo.preguntar("Suprimir el expediente", "Se borrarán los datos personales de " + nombreCompleto(t) + " y su carpeta irá a la papelera (30 días). No se puede deshacer desde el portal. Antes, comprueba que no hay reclamaciones ni inspecciones abiertas.\n\nPara confirmar, escribe su DNI.", { etiqueta: "DNI", requerido: true, ok: "Suprimir", peligro: true });
    if (!dni) return;
    await llamar(null, "adminSuprimirExpediente", { trabajadorId: t.id, dni: dni }, async () => { P.toast("Expediente suprimido.", 6000); cajon.cerrar(); await recargar(); });
  }

  // Horario de la persona
  async function pintarFichaHorario(c, pie, t) {
    const estado = S.sub["ht" + t.id] = S.sub["ht" + t.id] || { mes: mesK() };
    c.appendChild(el("div", { class: "barra-herramientas" }, [navMes(estado.mes, m => { estado.mes = m; cajon.repintar(); })]));
    const caja = el("div"); c.appendChild(caja); cargandoEn(caja, "Cargando el horario");
    const r = await llamar(null, "adminHorarioPersona", { trabajadorId: t.id, mes: estado.mes });
    if (!r) { caja.innerHTML = ""; return; }
    caja.innerHTML = "";
    caja.appendChild(el("p", { class: "peq", html: r.asignaciones.length ? "<strong>Plantillas asignadas:</strong> " + r.asignaciones.map(a => esc(a.horario) + " desde el " + esc(fechaK(a.desde)) + (a.hasta ? " hasta el " + esc(fechaK(a.hasta)) : "")).join(" · ") : "Sin plantilla propia: usa la de su centro o la de la empresa." }));
    const cal = el("div", { class: "calendario", role: "grid" });
    DIAS.forEach(d => cal.appendChild(el("div", { class: "cal-cab", text: d.slice(0, 3) })));
    const primero = P.fechaDeClave(r.calendario[0].fecha).getDay();
    for (let i = 0; i < (primero + 6) % 7; i++) cal.appendChild(el("div", { class: "cal-dia vacio" }));
    const fFecha = entrada("date", ""), fTramos = entrada("text", "", { placeholder: "09:30-13:30, 17:00-20:00 o LIBRE" }), fMotivo = entrada("text", "", { placeholder: "Opcional" });
    r.calendario.forEach(d => {
      const clase = d.fueraContrato ? "fuera" : d.ausencia ? "ausencia" : d.festivo ? "festivo" : d.teoricoMin ? "trabajo" : "libre";
      const texto = d.ausencia || d.festivo || d.tramosTeoricos || (d.flexible && d.teoricoMin ? P.minutosATexto(d.teoricoMin) : d.sinHorario ? "" : "Libre");
      cal.appendChild(el("div", { class: "cal-dia " + clase + (d.cambio ? " cambiado" : ""), role: "gridcell", tabindex: "0", title: (d.horario ? "Horario: " + d.horario : "") + (d.cambio ? "\nCambio: " + d.cambio : "") + "\nPulsa para cambiar solo este día", style: d.colorAusencia ? "border-left-color:" + d.colorAusencia : d.colorHorario && d.teoricoMin ? "border-left-color:" + d.colorHorario : "",
        onclick: () => { fFecha.value = d.fecha; fTramos.value = d.tramosTeoricos || (d.teoricoMin ? "" : "LIBRE"); fTramos.focus(); fTramos.scrollIntoView({ block: "center", behavior: "smooth" }); }, onkeydown: e => { if (e.key === "Enter") e.currentTarget.click(); } }, [
        el("div", { class: "n", text: String(Number(d.fecha.slice(8))) }), el("div", { class: "t", text: texto }),
        d.registros ? el("div", { class: "f", text: P.minutosATexto(d.trabajadoMin) }) : null]));
    });
    caja.appendChild(cal);
    caja.appendChild(el("p", { class: "peq", style: "margin-top:8px", text: "Festivos: " + (r.festivos || []).join(", ") + ". Pulsa un día para cambiar solo ese día." }));
    const err = el("div", { class: "nota-cajon error oculto", role: "alert" }); caja.appendChild(err);
    const mostrarError = m => { err.textContent = m; err.classList.toggle("oculto", !m); };
    caja.appendChild(el("h3", { text: "Cambiar un día" }));
    caja.appendChild(el("div", { class: "tres" }, [campo("Día", fFecha), campo("Horas", fTramos), campo("Motivo", fMotivo)]));
    caja.appendChild(boton("Guardar el cambio", "medio", async b => {
      const d = { trabajadorId: t.id, fecha: fFecha.value, tramos: fTramos.value.trim(), motivo: fMotivo.value.trim() };
      if (!d.fecha) { mostrarError("Elige el día."); return; }
      if (!d.tramos) { if (!await dialogo.confirmar("Quitar el cambio", "¿Quitar el cambio de ese día y volver a su horario normal?", { ok: "Quitar" })) return; d.anular = true; }
      mostrarError("");
      await llamar(b, "adminCambioDia", d, () => { P.toast(d.anular ? "Cambio quitado." : "Cambio guardado."); cacheBorrar("plan"); cajon.repintar(); });
    }, "check"));
    caja.appendChild(el("h3", { text: "Asignar una plantilla de horario" }));
    const sHor = selector((S.org && S.org.horarios || []).filter(h => h.activo), "", null), fDesde = entrada("date", hoyK()), fHasta = entrada("date", "");
    caja.appendChild(el("div", { class: "tres" }, [campo("Plantilla", sHor), campo("Desde", fDesde), campo("Hasta (opcional)", fHasta)]));
    caja.appendChild(boton("Asignar", "medio secundario", async b => {
      const d = { trabajadorId: t.id, horarioId: sHor.value, desde: fDesde.value, hasta: fHasta.value };
      if (!d.horarioId || !d.desde) { mostrarError("Elige la plantilla y desde cuándo."); return; }
      mostrarError("");
      await llamar(b, "adminAsignarHorario", d, () => { P.toast("Plantilla asignada."); cacheBorrar("plan"); cajon.repintar(); });
    }, "check"));
    if ((r.ajustesSaldo || []).length) {
      caja.appendChild(el("h3", { text: "Ajustes del saldo de horas" }));
      const ul = el("ul", { class: "lista-simple" });
      r.ajustesSaldo.forEach(a => ul.appendChild(el("li", {}, [el("span", { text: fechaK(a.fecha) + " · " + P.saldoATexto(a.minutos) + " · " + a.motivo + (a.anulado ? " (anulado)" : "") }), a.anulado ? null : boton("Anular", "mini blanco", async b => { const m = await dialogo.preguntar("Anular el ajuste", "Motivo para anular el ajuste de " + P.saldoATexto(a.minutos) + " del " + fechaK(a.fecha) + ".", { etiqueta: "Motivo", requerido: true, ok: "Anular", peligro: true }); if (!m) return; await llamar(b, "adminAnularAjusteSaldo", { id: a.id, motivo: m }, () => { P.toast("Ajuste anulado."); cacheBorrar("saldos"); cajon.repintar(); }); })])));
      caja.appendChild(ul);
    }
    const v = r.vacaciones; if (v) caja.appendChild(el("p", { class: "peq", style: "margin-top:12px", text: "Vacaciones " + v.anio + ": " + v.total + " días, " + v.disfrutados + " disfrutados, " + v.pendientes + " pendientes." }));
  }

  // Documentos de la persona
  function estadoDoc(t, d) { const e = t.docs && t.docs[d.id]; return e || { estado: d.obligatorio ? "FALTA" : "NO_APLICA" }; }
  async function pintarFichaDocumentos(c, pie, t) {
    const docs = S.catalogo.filter(d => d.id !== "ARCHIVO");
    const ul = el("ul", { class: "lista-docs" });
    docs.forEach(d => { const e = estadoDoc(t, d); ul.appendChild(el("li", {}, [el("div", {}, [el("strong", { text: d.titulo }), el("span", { class: "peq", text: "Versión " + d.version + (d.obligatorio ? " · obligatorio" : "") + (d.firmaEmpresa ? " · firma la empresa" : "") + (e.fecha ? " · " + P.fechaCorta(e.fecha) : "") })]), el("div", { class: "chips" }, [chip(textoEstado(e), claseEstado(e) === "fuera" ? "neutro" : claseEstado(e)), boton(e.noCorresponde ? "Le corresponde" : "No le corresponde", "mini blanco", b => cambiarCorresponde(t, d, !!e.noCorresponde, b))])])); });
    c.appendChild(ul);
    const activosEn = (S.resumen && S.resumen.enlaces || []).filter(e => e.trabajadorId === t.id && e.estado === "ACTIVO");
    if (activosEn.length) {
      c.appendChild(el("h3", { text: "Enlaces de firma activos" }));
      activosEn.forEach(en => c.appendChild(el("div", { class: "lista-docs" }, [el("li", {}, [el("div", {}, [el("strong", { text: en.soloPin ? "Crear el PIN de fichaje" : (en.docs || []).map(x => (S.catalogo.find(k => k.id === x) || { corto: x }).corto || x).join(", ") }), el("span", { class: "peq", text: "Enviado el " + P.fechaCorta(en.creado) + " · caduca el " + P.fechaCorta(en.caduca) })]), el("div", { class: "chips" }, [boton("Reenviar", "mini secundario", b => llamar(b, "adminReenviarEnlace", { token: en.token }, () => P.toast("Reenviado por correo.")), "correo"), boton("Anular", "mini blanco", async b => { if (!await dialogo.confirmar("Anular el enlace", "El enlace dejará de funcionar.", { ok: "Anular", peligro: true })) return; await llamar(b, "adminAnularEnlace", { token: en.token }, async () => { await recargar(); cajon.repintar(); }); }, "cerrar")])])])));
    }
    const firmas = el("div"); c.appendChild(firmas);
    const verFirmas = boton("Ver documentos firmados", "blanco", async b => {
      P.ocupado(b, true, "");
      const r = await llamar(null, "adminFirmas", { trabajadorId: t.id });
      P.ocupado(b, false); if (!r) return;
      firmas.innerHTML = ""; firmas.appendChild(el("h3", { text: "Documentos firmados" }));
      const tb = tabla(["Fecha", "Documento", "Estado", ""]);
      r.firmas.forEach(f => tb.tBodies[0].appendChild(fila([P.fechaCorta(f.fecha), { text: f.titulo + " (v" + f.version + ")" }, el("td", {}, [chip(f.estado === "COMPLETO" ? (f.externo ? "Firmado fuera" : "Completo") : "Falta firma empresa", f.estado === "COMPLETO" ? "ok" : "aviso")]), el("td", {}, [f.url ? el("a", { href: f.url, target: "_blank", rel: "noopener", class: "btn mini blanco" }, [ico("ver"), "Abrir PDF"]) : null])])));
      vacia(tb.tBodies[0], 4, "Sin documentos firmados.");
      firmas.appendChild(el("div", { class: "tabla-scroll" }, [tb]));
      b.remove();
    }, "ver");
    const pend = docs.filter(d => ["FALTA", "CADUCADO", "VERSION_ANTIGUA"].indexOf(estadoDoc(t, d).estado) >= 0 && d.obligatorio).map(d => d.id);
    cajon.pie([el("div", { class: "izq" }, [verFirmas, boton("Subir documento firmado fuera", "blanco", () => { cajon.cerrar(); ir("documentos", "externa/" + t.id); }, "subir")]), t.estado === "ACTIVO" ? boton(pend.length ? "Enviar enlace de firma (" + pend.length + ")" : "Enviar enlace de firma", "", () => abrirEnlaceNuevo({ trabajadorId: t.id, docs: pend }, () => abrirFicha(trabajadorPorId(t.id) || t, "documentos")), "enlace") : null]);
  }

  // Jornada de la persona
  async function pintarFichaJornada(c, pie, t) {
    const estado = S.sub["hj" + t.id] = S.sub["hj" + t.id] || { mes: mesK() };
    c.appendChild(el("div", { class: "barra-herramientas" }, [navMes(estado.mes, m => { estado.mes = m; cajon.repintar(); })]));
    const caja = el("div"); c.appendChild(caja); cargandoEn(caja, "Cargando la jornada");
    const r = await llamar(null, "adminJornada", { mes: estado.mes, trabajadorId: t.id });
    if (!r) { caja.innerHTML = ""; return; }
    const res = (r.resumen || [])[0];
    caja.innerHTML = "";
    if (!res) { caja.appendChild(el("p", { class: "peq", text: "Sin datos en este mes." })); return; }
    caja.appendChild(el("div", { class: "resumen-persona" }, [
      el("div", { class: "mes-dato" }, [el("div", { class: "v", text: P.minutosATexto(res.totalMin) }), el("div", { class: "l", text: "Trabajado" })]),
      el("div", { class: "mes-dato" }, [el("div", { class: "v", text: res.sinHorario ? "–" : P.minutosATexto(res.teoricoMin) }), el("div", { class: "l", text: "Previsto" })]),
      el("div", { class: "mes-dato" }, [el("div", { class: "v " + (res.saldoMin < 0 ? "neg" : res.saldoMin > 0 ? "pos" : ""), text: res.sinHorario ? "–" : P.saldoATexto(res.saldoMin) }), el("div", { class: "l", text: "Saldo del mes" + (res.cerrado ? " · cerrado" : "") })])]));
    caja.appendChild(tablaMes(res, true));
    cajon.pie([boton("Añadir fichaje", "", () => abrirFichajeManual({ trabajadorId: t.id, fecha: estado.mes === mesK() ? hoyK() : estado.mes + "-01" }, () => abrirFicha(t, "jornada")), "reloj-mas")]);
  }
  function tablaMes(res, compacta) {
    const t = tabla(compacta ? ["Día", "Horario", "Entrada", "Salida", { text: "Trabajado", class: "num" }, { text: "Saldo", class: "num" }, ""] : ["Día", "Horario", "Entrada", "Salida", "Pausas", { text: "Trabajado", class: "num" }, { text: "Saldo", class: "num" }, "Incidencias"], "tabla-mes");
    const tb = t.tBodies[0];
    (res.calendario && res.calendario.length ? res.calendario.filter(d => !d.fueraContrato) : res.dias || []).forEach(d => {
      const wd = P.fechaDeClave(d.fecha).getDay();
      const clase = d.fecha === hoyK() ? "hoy" : d.ausencia ? "ausencia" : d.festivo ? "festivo" : (wd === 0 || wd === 6) && !d.registros ? "finde" : "";
      const marcas = el("td", {}, [d.incidencia ? chip(d.incidencia, "aviso") : null, d.corregido ? chip("corregido", "neutro") : null, d.cambio ? chip("cambio de horario", "neutro", d.cambio) : null]);
      const celdas = [el("td", { class: "dia-col" }, [String(Number(d.fecha.slice(8))), el("small", { text: DIAS[(wd + 6) % 7].slice(0, 3) })]),
        { class: "peq", text: d.ausencia || d.festivo || d.tramosTeoricos || (d.flexible ? P.minutosATexto(d.teoricoMin) + " flex." : "") },
        { text: d.entrada ? P.horaCorta(d.entrada) : "" }, { text: d.salida ? P.horaCorta(d.salida) : "" }];
      if (!compacta) celdas.push({ text: d.pausaMin ? P.minutosATexto(d.pausaMin) : "" });
      celdas.push({ class: "num", text: d.registros ? P.minutosATexto(d.trabajadoMin) : "" }, { class: "num " + (d.saldoMin < 0 ? "neg" : d.saldoMin > 0 ? "pos" : ""), text: d.computa && d.saldoMin ? P.saldoATexto(d.saldoMin) : "" }, marcas);
      tb.appendChild(fila(celdas, { class: clase }));
    });
    vacia(tb, compacta ? 7 : 8, "Sin registros en este mes.");
    return el("div", { class: "tabla-scroll" }, [t]);
  }

  // Ausencias de la persona
  async function pintarFichaAusencias(c, pie, t) {
    const anio = hoyK().slice(0, 4);
    const caja = el("div"); c.appendChild(caja); cargandoEn(caja, "Cargando ausencias");
    const r = await llamar(null, "adminAusencias", { desde: anio + "-01-01", hasta: anio + "-12-31", trabajadorId: t.id, incluirAnuladas: true }, null, { timeoutMs: 90000 });
    if (!r) { caja.innerHTML = ""; return; }
    caja.innerHTML = "";
    const v = (r.vacaciones || []).find(x => x.trabajadorId === t.id);
    if (v) caja.appendChild(el("div", { class: "resumen-persona" }, [
      el("div", { class: "mes-dato" }, [el("div", { class: "v", text: String(v.total) }), el("div", { class: "l", text: "Días de vacaciones " + v.anio })]),
      el("div", { class: "mes-dato" }, [el("div", { class: "v", text: String(v.disfrutados) + (v.solicitados ? " + " + v.solicitados : "") }), el("div", { class: "l", text: "Disfrutados" + (v.solicitados ? " + pedidos" : "") })]),
      el("div", { class: "mes-dato" }, [el("div", { class: "v " + (v.pendientes < 0 ? "neg" : ""), text: String(v.pendientes) }), el("div", { class: "l", text: "Pendientes" })])]));
    const tb = tabla(["Tipo", "Fechas", "Estado", ""]);
    (r.ausencias || []).filter(a => a.trabajadorId === t.id).sort((a, b) => a.desde < b.desde ? 1 : -1).forEach(a => { const e = ESTADOS_AUS[a.estado] || [a.estado, "neutro"]; tb.tBodies[0].appendChild(fila([{ text: a.tipo }, { text: textoFechas(a) }, el("td", {}, [chip(e[0], e[1], a.respuesta || a.nota)]), el("td", {}, [a.estado === "SOLICITADA" ? boton("Aprobar", "mini ok", b => resolverAusencia(a, "APROBADA", b, () => cajon.repintar()), "check") : null, " ", a.estado === "APROBADA" || a.estado === "SOLICITADA" ? boton("Anular", "mini blanco", b => anularAusencia(a, b, () => cajon.repintar()), "cerrar") : null])])); });
    vacia(tb.tBodies[0], 4, "Sin ausencias en " + anio + ".");
    caja.appendChild(el("div", { class: "tabla-scroll" }, [tb]));
    cajon.pie([el("div", { class: "izq" }, [v ? boton("Ajustar vacaciones", "blanco", b => ajustarVacaciones(v, b, () => cajon.repintar()), "editar") : null]), boton("Registrar ausencia", "", () => abrirAusenciaNueva({ trabajadorId: t.id }, () => abrirFicha(t, "ausencias")), "ausencias")]);
  }
  async function anularAusencia(a, btn, despues) {
    const motivo = await dialogo.preguntar("Anular la ausencia", "Motivo para anular la ausencia de " + a.nombre + " (" + a.tipo + ", " + textoFechas(a) + ").", { etiqueta: "Motivo", requerido: true, ok: "Anular", peligro: true });
    if (!motivo) return;
    await llamar(btn, "adminAnularAusencia", { id: a.id, motivo: motivo }, async () => { P.toast("Ausencia anulada."); await trasCambioPendientes(despues); });
  }
  async function ajustarVacaciones(v, btn, despues) {
    const dias = await dialogo.preguntar("Ajustar las vacaciones de " + v.anio, "Días que se suman a las vacaciones de " + v.nombre + ". Con signo menos se restan.", { etiqueta: "Días", requerido: true, ok: "Continuar" });
    if (dias === null || dias === "" || isNaN(Number(dias.replace(",", ".")))) return;
    const motivo = await dialogo.preguntar("Motivo del ajuste", "Queda registrado junto al ajuste.", { etiqueta: "Motivo", requerido: true, ok: "Guardar" });
    if (!motivo) return;
    await llamar(btn, "adminAjusteVacaciones", { trabajadorId: v.trabajadorId, anio: v.anio, dias: Number(dias.replace(",", ".")), motivo: motivo }, async () => { P.toast("Ajuste guardado."); cacheBorrar("ausencias"); if (despues) await despues(); });
  }

  // ---------- Fichaje manual (cajón) ----------
  function abrirFichajeManual(d, despues) {
    d = d || {};
    cajon.abrir({ titulo: "Añadir fichaje", sub: "Corrección manual con aviso a la persona", icono: "reloj-mas", claseIcono: "aviso", pintar: (c) => {
      const sT = selector(activos().concat(trabajadores().filter(t => t.estado !== "ACTIVO" && t.id === d.trabajadorId)).map(t => ({ id: t.id, nombre: nombreCompleto(t) })), d.trabajadorId || "", "Elige la persona");
      const fF = entrada("date", d.fecha || hoyK()), fH = entrada("time", d.hora || ""), sTipo = selector([["ENTRADA", "Entrada"], ["PAUSA", "Inicio de pausa"], ["REANUDAR", "Fin de pausa"], ["SALIDA", "Salida"]], d.tipo || "ENTRADA", null), fN = el("textarea", { placeholder: "Por ejemplo: olvidó fichar la salida" });
      fN.value = d.nota || "";
      // Lo que esa persona fichó ese día, y el tipo que parece faltar.
      const veDia = el("p", { class: "peq", "aria-live": "polite" }); let elegido = !!d.tipo; sTipo.addEventListener("change", () => { elegido = true; });
      const mira = async () => {
        veDia.textContent = ""; const id = sT.value, k = fF.value; if (!id || !k) return;
        const r = await conCache("dia" + id + k.slice(0, 7), 60000, () => api("adminJornada", { mes: k.slice(0, 7), trabajadorId: id }), true).catch(() => null); if (!r || sT.value !== id || fF.value !== k) return;
        const x = ((r.resumen || [])[0] || {}).dias || [], y = x.find(z => z.fecha === k);
        const fin = y && !y.salidaAuto && y.salida; // la de las 23:59 la pone el servidor: a esa persona le falta su salida
        veDia.textContent = !y ? "Ese día no consta ningún fichaje." : "Ese día consta: " + [y.entrada ? "entrada " + P.horaCorta(y.entrada) : "sin entrada", y.pausaMin ? "pausa de " + P.minutosATexto(y.pausaMin) : "", fin ? "salida " + P.horaCorta(fin) : y.salidaAuto ? "sin salida (se cerró sola a las 23:59)" : "sin salida"].filter(Boolean).join(", ") + ".";
        if (!elegido) sTipo.value = y && y.entrada && !fin ? "SALIDA" : /salida|sal[ií]/i.test(d.nota || "") ? "SALIDA" : "ENTRADA";
      };
      sT.addEventListener("change", mira); fF.addEventListener("change", mira); mira();
      const err = el("div", { class: "nota-cajon error oculto", role: "alert" });
      c.appendChild(el("div", { class: "nota-cajon", text: "El fichaje se añade al registro con tu nombre y la persona recibe un correo con la corrección." + (d.solicitudId ? " Al guardar, su solicitud queda resuelta." : "") }));
      c.appendChild(err);
      c.appendChild(campo("Persona", sT)); c.appendChild(el("div", { class: "tres" }, [campo("Día", fF), campo("Hora", fH), campo("Tipo", sTipo)])); c.appendChild(veDia); c.appendChild(campo("Motivo *", fN));
      cajon.pie([boton("Cancelar", "secundario", () => cajon.cerrar()), boton("Guardar el fichaje", "", async b => {
        const x = { trabajadorId: sT.value, fecha: fF.value, hora: fH.value, tipo: sTipo.value, nota: fN.value.trim(), solicitudId: d.solicitudId || "" };
        if (!x.trabajadorId || !x.fecha || !x.hora || !x.nota) { err.textContent = "Rellena persona, día, hora y motivo."; err.classList.remove("oculto"); return; }
        err.classList.add("oculto");
        await llamar(b, "adminFicharManual", x, async () => { P.toast(x.solicitudId ? "Fichaje guardado y solicitud resuelta." : "Fichaje guardado."); cacheBorrar(); cajon.cerrar(); await trasCambioPendientes(despues); });
      }, "check")]);
    } });
  }

  // ---------- Ausencia nueva (cajón) ----------
  function abrirAusenciaNueva(d, despues) {
    d = d || {};
    cajon.abrir({ titulo: "Registrar ausencia", sub: "Queda aprobada directamente", icono: "ausencias", claseIcono: "azul", pintar: async (c) => {
      const tipos = (S.org && S.org.tiposAusencia || []).filter(t => t.activo);
      const sT = selector(activos().map(t => ({ id: t.id, nombre: nombreCompleto(t) })), d.trabajadorId || "", "Elige la persona"), sTipo = selector(tipos, d.tipoId || "", null);
      const fD = entrada("date", d.desde || hoyK()), fH = entrada("date", d.hasta || d.desde || hoyK()), hD = entrada("time", ""), hH = entrada("time", ""), fN = el("textarea", { placeholder: "Opcional" }), fJ = entrada("file", "", { accept: ".pdf,.jpg,.jpeg,.png" });
      fD.addEventListener("change", () => { if (!fH.value || fH.value < fD.value) fH.value = fD.value; });
      const err = el("div", { class: "nota-cajon error oculto", role: "alert" });
      c.appendChild(err);
      c.appendChild(campo("Persona", sT)); c.appendChild(campo("Tipo", sTipo));
      c.appendChild(el("div", { class: "dos" }, [campo("Desde", fD), campo("Hasta", fH)]));
      c.appendChild(el("div", { class: "dos" }, [campo("De (solo si es por horas)", hD), campo("A", hH)]));
      c.appendChild(campo("Nota", fN)); c.appendChild(campo("Justificante (PDF o foto, 5 MB)", fJ));
      cajon.pie([boton("Cancelar", "secundario", () => cajon.cerrar()), boton("Registrar", "", async b => {
        const x = { trabajadorId: sT.value, tipoId: sTipo.value, desde: fD.value, hasta: fH.value || fD.value, nota: fN.value.trim() };
        if (hD.value && hH.value) { x.horaDesde = hD.value; x.horaHasta = hH.value; x.hasta = x.desde; }
        if (!x.trabajadorId || !x.tipoId || !x.desde) { err.textContent = "Elige persona, tipo y fechas."; err.classList.remove("oculto"); return; }
        try { x.justificante = await P.leerArchivoBase64(fJ.files[0], 5); } catch (e) { err.textContent = e.message; err.classList.remove("oculto"); return; }
        err.classList.add("oculto");
        await llamar(b, "adminGuardarAusencia", x, async () => { P.toast("Ausencia registrada."); cacheBorrar(); cajon.cerrar(); await trasCambioPendientes(despues); });
      }, "check")]);
    } });
  }

  // ---------- Documentos ----------
  const DF = { sub: "estado" };
  function pintarDocumentos(cont, recargando, params) {
    if (params && params[0]) DF.sub = params[0];
    const firmaEmpresa = global() || (!!S.empresa.firmanteEmail && String(S.email).toLowerCase() === S.empresa.firmanteEmail);
    if (DF.sub === "firma" && !firmaEmpresa) DF.sub = "estado";
    cont.innerHTML = "";
    const firmas = (S.resumen && S.resumen.pendientesEmpresa || []).length, enlacesAct = (S.resumen && S.resumen.enlaces || []).filter(e => e.estado === "ACTIVO").length;
    cont.appendChild(cabecera("Documentos", "Documentación laboral firmada en el portal.", [S.ambito.global !== false ? boton("Añadir documento tipo", "medio blanco", () => abrirDocEmpresa(null), "subir") : null, boton("Nuevo enlace de firma", "medio", () => abrirEnlaceNuevo({}), "enlace")]));
    const subs = el("div", { class: "subpestanas", role: "tablist" });
    [["estado", "Estado", 0], ["firma", "Firma de la empresa", firmas], ["enlaces", "Enlaces", enlacesAct], ["catalogo", "Qué se firma", 0], ["externa", "Documentación externa", 0]].filter(s => s[0] !== "firma" || firmaEmpresa).forEach(s => subs.appendChild(el("button", { type: "button", role: "tab", class: DF.sub === s[0] ? "activa" : "", "aria-selected": DF.sub === s[0] ? "true" : "false", onclick: () => { DF.sub = s[0]; history.replaceState(null, "", "#documentos/" + s[0]); pintarDocumentos(cont, true); } }, [s[1], s[2] ? el("span", { class: "insignia", text: String(s[2]) }) : null])));
    cont.appendChild(subs);
    const caja = el("div"); cont.appendChild(caja);
    if (DF.sub === "estado") pintarMatriz(caja);
    else if (DF.sub === "firma") pintarFirmaEmpresa(caja);
    else if (DF.sub === "enlaces") pintarEnlaces(caja);
    else if (DF.sub === "catalogo") pintarCatalogoDocs(caja);
    else pintarExterna(caja, params && params[1]);
  }
  function pintarMatriz(caja) {
    const docs = docsMatriz();
    const t = el("table", { class: "tabla" });
    t.appendChild(el("thead", {}, [el("tr", {}, [el("th", { text: "Persona" })].concat(docs.map(d => el("th", { class: "celda-estado", text: d.corto || d.titulo, title: d.titulo }))).concat([el("th", { text: "Pendientes" })]))]));
    const tb = el("tbody");
    activos().forEach(tr => {
      let pend = 0;
      const celdas = docs.map(d => {
        const e = estadoDoc(tr, d);
        if (["FALTA", "CADUCADO", "VERSION_ANTIGUA", "PENDIENTE_EMPRESA"].indexOf(e.estado) >= 0) pend++;
        const titulo = d.titulo + ": " + textoEstado(e).toLowerCase() + (e.fecha ? " (" + P.fechaCorta(e.fecha) + ")" : "");
        return el("td", { class: "celda-estado" }, [el("button", { type: "button", title: titulo, "aria-label": titulo, onclick: ev => menuDocumento(ev.currentTarget, tr, d, e) }, [el("span", { class: "semaforo " + claseEstado(e) })])]);
      });
      tb.appendChild(el("tr", {}, [celdaPersona(nombreCompleto(tr), tr.puesto || "")].concat(celdas).concat([el("td", {}, [chip(pend ? pend + " pendiente" + (pend > 1 ? "s" : "") : "Al día", pend ? "error" : "ok")])])));
    });
    vacia(tb, docs.length + 2, "Todavía no hay personas en activo.");
    t.appendChild(tb);
    caja.appendChild(el("div", { class: "tarjeta sin-relleno" }, [el("div", { class: "tabla-scroll" }, [t]), el("div", { class: "leyenda" }, [el("span", {}, [el("span", { class: "semaforo ok" }), "Completo"]), el("span", {}, [el("span", { class: "semaforo aviso" }), "Falta la firma de la empresa"]), el("span", {}, [el("span", { class: "semaforo error" }), "Falta, caducado o versión antigua"]), el("span", {}, [el("span", { class: "semaforo neutro" }), "Voluntario sin firmar"]), el("span", {}, [el("span", { class: "semaforo fuera" }), "No le corresponde"]), el("span", { class: "peq", text: "Pulsa un círculo para ver las acciones." })])]));
  }
  function menuDocumento(ancla, t, d, e) {
    const items = [];
    const enlace = (S.resumen.enlaces || []).find(x => x.estado === "ACTIVO" && x.trabajadorId === t.id && (x.docs || []).indexOf(d.id) >= 0);
    if (["FALTA", "CADUCADO", "VERSION_ANTIGUA"].indexOf(e.estado) >= 0 || e.estado === "NO_APLICA") items.push({ texto: "Enviar enlace de firma", icono: "enlace", fn: () => abrirEnlaceNuevo({ trabajadorId: t.id, docs: [d.id] }) });
    if (enlace) items.push({ texto: "Reenviar el enlace pendiente", icono: "correo", fn: () => llamar(null, "adminReenviarEnlace", { token: enlace.token }, () => P.toast("Reenviado por correo.")) });
    if (e.estado === "PENDIENTE_EMPRESA") { const p = (S.resumen.pendientesEmpresa || []).filter(x => x.nombre === nombreCompleto(t) && (!x.docId || x.docId === d.id)); if (p.length) items.push({ texto: "Firmar como empresa", icono: "firmar", fn: () => abrirFirmaEmpresa(p.map(x => x.firmaId)) }); }
    if (e.estado === "OK" || e.estado === "PENDIENTE_EMPRESA") items.push({ texto: "Ver el PDF firmado", icono: "ver", fn: async () => { const r = await llamar(null, "adminFirmas", { trabajadorId: t.id }); const f = r && r.firmas.find(x => x.docId === d.id && x.url); if (f) window.open(f.url, "_blank", "noopener"); else P.toast("No se ha encontrado el PDF."); } });
    items.push({ texto: "Subir documento firmado fuera", icono: "subir", fn: () => { DF.sub = "externa"; pintarDocumentos($("#v-documentos"), true, ["externa", t.id, d.id]); } });
    items.push(e.noCorresponde ? { texto: "Sí le corresponde", icono: "check", fn: () => cambiarCorresponde(t, d, true) } : { texto: "No le corresponde", icono: "cerrar", fn: () => cambiarCorresponde(t, d, false) });
    items.push("-", { texto: "Ver la ficha de " + t.nombre, icono: "personas", fn: () => abrirFicha(t, "documentos") });
    menuEmergente(ancla, items, nombreCompleto(t) + " · " + (d.corto || d.titulo) + " · " + textoEstado(e));
  }


  // ---------- 2.5.0: documentos tipo de la empresa y a quién se pide cada documento ----------
  async function cambiarCorresponde(t, d, corresponde, btn) {
    if (!corresponde && !await dialogo.confirmar("No le corresponde", "Dejará de pedirse «" + d.titulo + "» a " + nombreCompleto(t) + ". Lo que ya haya firmado se conserva en su expediente.", { ok: "No le corresponde" })) return;
    await llamar(btn || null, "adminDocPersona", { trabajadorId: t.id, docId: d.id, corresponde: corresponde }, async r => {
      t.docs = r.docs; const x = trabajadorPorId(t.id); if (x) x.docs = r.docs;
      P.toast(corresponde ? "Se le pedirá «" + d.titulo + "»." : "Ya no se le pedirá «" + d.titulo + "».");
      await recargar(); if (cajon.abierto()) cajon.repintar();
    });
  }
  function nombresDe(lista, ids, persona) { return (ids || []).map(id => { const x = (lista || []).find(o => o.id === id); return x ? (persona ? nombreCompleto(x) : x.nombre) : null; }).filter(Boolean); }
  function textoAlcance(a) {
    if (!a) return "Toda la plantilla";
    const o = S.org || {}, partes = [];
    if (a.todos) partes.push("Toda la plantilla");
    else {
      const c = nombresDe(o.centros, a.centros), dd = nombresDe(o.departamentos, a.departamentos), p = nombresDe(trabajadores(), a.personas, true);
      if (c.length) partes.push((c.length > 1 ? "Centros: " : "Centro: ") + c.join(", "));
      if (dd.length) partes.push((dd.length > 1 ? "Departamentos: " : "Departamento: ") + dd.join(", "));
      if (p.length) partes.push(p.length > 3 ? p.length + " personas" : p.join(", "));
      if (!partes.length) partes.push("Nadie");
    }
    const ex = (a.excluidas || []).length;
    return partes.join(" · ") + (ex ? " · salvo " + ex + (ex > 1 ? " personas" : " persona") : "");
  }
  async function pintarCatalogoDocs(caja) {
    caja.appendChild(el("p", { class: "peq", text: "Cada documento se pide a quien corresponda: a toda la plantilla, a ciertos centros o departamentos, o a personas concretas. En la ficha de cada persona también puedes marcar un documento como «No le corresponde»." }));
    const carga = el("div", { class: "peq", text: "Cargando…" }); caja.appendChild(carga);
    let r; try { r = await api("adminDocsEmpresa", {}); } catch (e) { carga.textContent = e.message; return; }
    carga.remove();
    const global = S.ambito.global !== false;
    const docs = S.catalogo.filter(d => d.id !== "ARCHIVO");
    const t = tabla(["Documento", "Opciones", "A quién se pide", ""]);
    docs.forEach(d => {
      const a = r.alcances[d.id] || d.alcance, p = d.propio ? (r.documentos.find(x => x.id === d.id) || {}) : null;
      const ops = [d.obligatorio ? "Obligatorio" : "Voluntario", d.firmaEmpresa ? "firma la empresa" : null, d.vigenciaMeses ? "caduca a los " + d.vigenciaMeses + " meses" : null, d.paqueteAlta ? "paquete de alta" : null].filter(Boolean).join(" · ");
      const acciones = [];
      if (global) acciones.push({ texto: "A quién se pide", icono: "personas", fn: () => abrirAlcance(d, a) });
      if (d.propio) {
        acciones.push({ texto: "Ver el PDF", icono: "ver", fn: () => llamar(null, "adminVerDocEmpresa", { id: d.id }, x => P.descargarBase64(x.nombre, "application/pdf", x.base64)) });
        if (global) acciones.push({ texto: "Cambiar opciones o subir versión nueva", icono: "editar", fn: () => abrirDocEmpresa(Object.assign({}, d, p)) }, "-", { texto: "Retirar", icono: "cerrar", clase: "peligro", fn: () => retirarDocEmpresa(d) });
      }
      t.tBodies[0].appendChild(fila([
        el("td", {}, [el("strong", { text: d.titulo }), el("div", { class: "peq", text: "Versión " + d.version + (d.propio ? " · documento de la empresa" + (p && p.nombreArchivo ? " · " + p.nombreArchivo : "") : " · del portal") })]),
        { text: ops, class: "peq" }, { text: textoAlcance(a) },
        el("td", {}, acciones.length ? [el("button", { type: "button", class: "btn-icono redondo", "aria-label": "Acciones de " + d.titulo, onclick: ev => menuEmergente(ev.currentTarget, acciones, d.titulo) }, [ico("puntos")])] : [])
      ]));
    });
    vacia(t.tBodies[0], 4, "No hay documentos.");
    caja.appendChild(el("div", { class: "tarjeta sin-relleno" }, [el("div", { class: "tabla-scroll" }, [t])]));
    const retirados = r.documentos.filter(x => !x.activo);
    if (retirados.length) caja.appendChild(el("p", { class: "peq", text: "Retirados (ya no se piden; sus firmas siguen en los expedientes): " + retirados.map(x => x.titulo + " v" + x.version).join(", ") + "." }));
    if (global) caja.appendChild(el("div", { style: "margin-top:12px" }, [boton("Añadir documento tipo", "medio", () => abrirDocEmpresa(null), "subir")]));
  }
  function abrirDocEmpresa(doc) {
    const nuevo = !doc;
    cajon.abrir({ titulo: nuevo ? "Añadir documento tipo" : "Documento de la empresa", sub: nuevo ? "Súbelo una vez y envíalo a quien tenga que firmarlo" : doc.titulo + " · versión " + doc.version, icono: "documentos", pintar: (c) => {
      const err = el("div", { class: "nota-cajon error oculto", role: "alert" }); c.appendChild(err);
      const mostrarError = m => { err.textContent = m; err.classList.toggle("oculto", !m); };
      c.appendChild(el("div", { class: "nota-cajon", text: nuevo ? "Por ejemplo, un protocolo o una norma que la ley obliga a firmar. El portal guarda el PDF y lo identifica por su huella; la persona lo lee y firma desde el móvil, igual que el resto de documentos." : "Si subes un PDF nuevo se publica la versión " + ((Number(doc.version) || 1) + 1) + " y se pedirá volver a firmarlo a quien firmó la anterior. Las firmas anteriores se conservan." }));
      const fTit = entrada("text", nuevo ? "" : doc.titulo, { maxlength: "120", placeholder: "Protocolo para la prevención del acoso" });
      const fCorto = entrada("text", nuevo ? "" : (doc.corto || ""), { maxlength: "14", placeholder: "Acoso" });
      c.appendChild(campo("Título", fTit)); c.appendChild(campo("Nombre corto para la tabla (opcional)", fCorto, "Máximo 14 letras. Es el que sale en la cabecera de la tabla de estado."));
      const fPdf = entrada("file", "", { accept: "application/pdf,.pdf" });
      c.appendChild(campo(nuevo ? "PDF del documento" : "PDF de la versión nueva (opcional)", fPdf, "Máximo 4 MB."));
      const fMotivo = entrada("text", "", { maxlength: "300", placeholder: "Cambio de la normativa" });
      if (!nuevo) c.appendChild(campo("Motivo de la versión nueva (opcional)", fMotivo));
      const chk = (texto, v, ayuda) => { const i = el("input", { type: "checkbox" }); i.checked = !!v; c.appendChild(el("label", { class: "check", style: "margin:8px 0" }, [i, el("span", { html: esc(texto) + (ayuda ? " <small>" + esc(ayuda) + "</small>" : "") })])); return i; };
      c.appendChild(el("h3", { text: "Opciones" }));
      const cOb = chk("Obligatorio", nuevo ? true : doc.obligatorio, "Sale en pendientes y en el resumen diario hasta que se firme.");
      const cEmp = chk("Firma también la empresa", nuevo ? false : doc.firmaEmpresa, "Después de la persona, firma " + (S.empresa.firmanteNombre || "la persona firmante") + ".");
      const cAlta = chk("Va en el paquete de alta", nuevo ? true : doc.paqueteAlta, "Se marca solo al enviar los documentos de alta a una persona nueva.");
      const fVig = entrada("number", nuevo ? "0" : String(doc.vigenciaMeses || 0), { min: "0", max: "120", step: "1" });
      c.appendChild(campo("Caduca a los (meses)", fVig, "0 = no caduca. Pasado ese tiempo se pide volver a firmarlo."));
      cajon.pie([boton("Cancelar", "secundario", () => cajon.cerrar()), boton(nuevo ? "Crear el documento" : "Guardar", "", async b => {
        mostrarError("");
        const titulo = fTit.value.trim();
        if (titulo.length < 3) { mostrarError("Pon un título al documento."); return; }
        let archivo = null;
        try { archivo = await P.leerArchivoBase64(fPdf.files[0], 4); } catch (e) { mostrarError(e.message); return; }
        if (archivo && !/\.pdf$/i.test(archivo.nombre)) { mostrarError("El archivo tiene que ser un PDF."); return; }
        if (nuevo && !archivo) { mostrarError("Adjunta el PDF del documento."); return; }
        if (!nuevo && archivo && !await dialogo.confirmar("Publicar versión nueva", "Se pedirá volver a firmar «" + titulo + "» a quien firmó la versión " + doc.version + ".", { ok: "Publicar" })) return;
        const datos = { titulo: titulo, corto: fCorto.value.trim(), obligatorio: cOb.checked, firmaEmpresa: cEmp.checked, paqueteAlta: cAlta.checked, vigenciaMeses: Number(fVig.value || 0), archivo: archivo, motivo: fMotivo.value.trim() };
        if (!nuevo) datos.id = doc.id;
        await llamar(b, nuevo ? "adminCrearDocEmpresa" : "adminEditarDocEmpresa", datos, async x => {
          P.toast(nuevo ? "Documento creado. Ahora puedes elegir a quién se pide." : (x.versionNueva ? "Versión " + x.documento.version + " publicada." + (x.enlacesActualizados ? " " + x.enlacesActualizados + " enlace(s) pendientes ya no lo piden: envía uno nuevo con la versión actual." : "") : "Cambios guardados."), 8000);
          cajon.cerrar(); await recargar(); DF.sub = "catalogo"; ir("documentos", "catalogo");
          if (nuevo) { const d = S.catalogo.find(k => k.id === x.documento.id); if (d) abrirAlcance(d, d.alcance); }
        }, { timeoutMs: 120000 });
      }, nuevo ? "subir" : "check")]);
    } });
  }
  async function retirarDocEmpresa(d) {
    if (!await dialogo.confirmar("Retirar el documento", "«" + d.titulo + "» dejará de pedirse y de salir en la tabla. Las firmas hechas y sus PDF se conservan en los expedientes.", { ok: "Retirar", peligro: true })) return;
    await llamar(null, "adminRetirarDocEmpresa", { id: d.id }, async () => { P.toast("Documento retirado."); await recargar(); });
  }
  function abrirAlcance(d, a) {
    a = a || { todos: true, centros: [], departamentos: [], personas: [], excluidas: [] };
    cajon.abrir({ titulo: "A quién se pide", sub: d.titulo, icono: "personas", pintar: (c) => {
      const err = el("div", { class: "nota-cajon error oculto", role: "alert" }); c.appendChild(err);
      const o = S.org || {}, centros = (o.centros || []).filter(x => x.activo), deps = (o.departamentos || []).filter(x => x.activo);
      const rTodos = el("input", { type: "radio", name: "alc-modo", value: "todos" }), rSolo = el("input", { type: "radio", name: "alc-modo", value: "solo" });
      rTodos.checked = a.todos !== false; rSolo.checked = !rTodos.checked;
      c.appendChild(el("label", { class: "check", style: "margin:6px 0" }, [rTodos, el("span", { text: "A toda la plantilla" })]));
      c.appendChild(el("label", { class: "check", style: "margin:6px 0" }, [rSolo, el("span", { text: "Solo a ciertos centros, departamentos o personas" })]));
      const grupos = el("div", { style: "margin:8px 0 0 26px" }); c.appendChild(grupos);
      const marcas = { centros: {}, departamentos: {}, personas: {} };
      const bloque = (titulo, lista, clave, elegidos) => {
        if (!lista.length) return;
        grupos.appendChild(el("h3", { text: titulo }));
        const caja = el("div", { class: "rejilla-checks" });
        lista.forEach(x => { const i = el("input", { type: "checkbox", value: x.id }); i.checked = (elegidos || []).indexOf(x.id) >= 0; marcas[clave][x.id] = i; caja.appendChild(el("label", { class: "check", style: "margin:4px 0" }, [i, el("span", { text: clave === "personas" ? nombreCompleto(x) : x.nombre })])); });
        grupos.appendChild(caja);
      };
      bloque("Centros", centros, "centros", a.centros);
      bloque("Departamentos", deps, "departamentos", a.departamentos);
      bloque("Personas", activos(), "personas", a.personas);
      const pinta = () => grupos.classList.toggle("oculto", rTodos.checked);
      rTodos.addEventListener("change", pinta); rSolo.addEventListener("change", pinta); pinta();
      const excl = el("div"); c.appendChild(excl);
      const exMarcas = {};
      if ((a.excluidas || []).length) {
        excl.appendChild(el("h3", { text: "Excepciones" }));
        excl.appendChild(el("p", { class: "peq", text: "A estas personas se marcó en su ficha que no les corresponde. Desmarca para volver a pedírselo." }));
        a.excluidas.forEach(id => { const t = trabajadorPorId(id); const i = el("input", { type: "checkbox", value: id }); i.checked = true; exMarcas[id] = i; excl.appendChild(el("label", { class: "check", style: "margin:4px 0" }, [i, el("span", { text: t ? nombreCompleto(t) : "Persona de baja o fuera de tu ámbito" })])); });
      }
      cajon.pie([boton("Cancelar", "secundario", () => cajon.cerrar()), boton("Guardar", "", async b => {
        const elegidos = k => Object.keys(marcas[k]).filter(id => marcas[k][id].checked);
        // Las personas que no salen en la lista (de baja o fuera de los filtros) se conservan.
        const ocultas = (a.personas || []).filter(id => !marcas.personas[id]);
        const alcance = { todos: rTodos.checked, centros: elegidos("centros"), departamentos: elegidos("departamentos"), personas: elegidos("personas").concat(ocultas), excluidas: Object.keys(exMarcas).filter(id => exMarcas[id].checked) };
        if (!alcance.todos && !alcance.centros.length && !alcance.departamentos.length && !alcance.personas.length) { err.textContent = "Marca al menos un centro, un departamento o una persona."; err.classList.remove("oculto"); return; }
        await llamar(b, "adminAlcanceDoc", { docId: d.id, alcance: alcance }, async () => { P.toast("Guardado: " + textoAlcance(alcance) + "."); cajon.cerrar(); await recargar(); });
      }, "check")]);
    } });
  }

  // Firma de la empresa
  function pintarFirmaEmpresa(caja) {
    const pend = (S.resumen && S.resumen.pendientesEmpresa) || [];
    const t = tabla([{ html: "<input type='checkbox' id='fe-todos' aria-label='Marcar todos'>" }, "Persona", "Documento", "Firmado por la persona"]);
    pend.forEach(p => t.tBodies[0].appendChild(fila([el("td", {}, [el("input", { type: "checkbox", class: "fe-chk", value: p.firmaId, "aria-label": "Marcar " + p.titulo })]), celdaPersona(p.nombre), { text: p.titulo }, { text: P.fechaCorta(p.fecha) + " " + P.horaCorta(p.fecha) }])));
    vacia(t.tBodies[0], 4, "No hay documentos pendientes de la firma de la empresa.");
    const firmante = S.empresa.firmanteNombre || "la persona firmante";
    caja.appendChild(el("div", { class: "tarjeta sin-relleno" }, [el("div", { class: "tabla-scroll" }, [t]), el("div", { class: "leyenda", style: "justify-content:space-between" }, [el("span", { text: "Solo " + firmante + " puede firmar por la empresa, con un código que recibe en su correo." }), pend.length ? boton("Firmar los marcados", "medio", () => { const ids = $$(".fe-chk:checked").map(i => i.value); if (!ids.length) { P.toast("Marca al menos un documento."); return; } abrirFirmaEmpresa(ids); }, "firmar") : null])]));
    const todos = $("#fe-todos"); if (todos) todos.addEventListener("change", e => $$(".fe-chk").forEach(c => { c.checked = e.target.checked; }));
  }
  function abrirFirmaEmpresa(ids) {
    ids = ids || [];
    const pend = ((S.resumen && S.resumen.pendientesEmpresa) || []).filter(p => !ids.length || ids.indexOf(p.firmaId) >= 0);
    if (!pend.length) { ir("documentos", "firma"); return; }
    cajon.abrir({ titulo: "Firmar por la empresa", sub: pend.length + " documento" + (pend.length > 1 ? "s" : ""), icono: "firmar", claseIcono: "error", pintar: (c) => {
      const email = S.empresa.firmanteEmail || "";
      c.appendChild(el("div", { class: "nota-cajon", text: "Firma " + (S.empresa.firmanteNombre || "la persona firmante") + " (" + email + "). Pide el código, dibuja la firma y confirma. Cada firma lleva fecha, código y huella del documento." }));
      const ul = el("ul", { class: "lista-docs" }); pend.forEach(p => ul.appendChild(el("li", {}, [el("div", {}, [el("strong", { text: p.titulo }), el("span", { class: "peq", text: p.nombre + " · firmado el " + P.fechaCorta(p.fecha) })]), chip("Pendiente", "aviso")]))); c.appendChild(ul);
      const err = el("div", { class: "nota-cajon error oculto", role: "alert", style: "margin-top:12px" }); c.appendChild(err);
      const mostrarError = m => { err.textContent = m; err.classList.toggle("oculto", !m); };
      const fCod = entrada("text", "", { class: "codigo", inputmode: "numeric", maxlength: "6", autocomplete: "one-time-code" });
      const pedir = boton("Enviarme el código", "blanco", b => llamar(b, "adminPedirCodigoEmpresa", { email: email }, () => { P.toast("Código enviado a " + email + "."); fCod.focus(); }), "correo");
      c.appendChild(el("h3", { text: "1. Código de firma" }));
      c.appendChild(el("div", { class: "dos" }, [el("div", { class: "campo" }, [el("label", { text: " " }), pedir]), campo("Código recibido", fCod)]));
      c.appendChild(el("h3", { text: "2. Firma manuscrita" }));
      const cajaFirma = el("div"); c.appendChild(cajaFirma);
      const panel = P.PanelFirma(cajaFirma);
      c.appendChild(el("div", { style: "margin-top:8px" }, [boton("Borrar la firma", "mini blanco", () => panel.limpiar(), "cerrar")]));
      cajon.pie([boton("Cancelar", "secundario", () => cajon.cerrar()), boton("Firmar " + pend.length + " documento" + (pend.length > 1 ? "s" : ""), "", async b => {
        const codigo = fCod.value.replace(/\D/g, "");
        if (codigo.length !== 6) { mostrarError("Introduce el código de 6 cifras que has recibido."); return; }
        if (panel.vacia()) { mostrarError("Dibuja la firma."); return; }
        mostrarError(""); P.ocupado(b, true, "Firmando");
        try {
          const ev = await P.evidencias();
          const r = await api("adminFirmarEmpresa", { email: email, codigo: codigo, firma: panel.imagen(), firmaIds: pend.map(p => p.firmaId), evidencias: ev }, { timeoutMs: 300000 });
          P.toast((r.firmadas === 1 ? "Firmado 1 documento." : "Firmados " + r.firmadas + " documentos.") + (r.errores && r.errores.length ? " No se pudo firmar: " + r.errores.join(", ") + "." : ""), r.errores && r.errores.length ? 9000 : 4000); cajon.cerrar(); await recargar();
        } catch (e) { mostrarError(e.message); P.ocupado(b, false); }
      }, "firmar")]);
    } });
  }

  // Enlaces
  function pintarEnlaces(caja) {
    const lista = (S.resumen && S.resumen.enlaces) || [];
    const t = tabla(["Persona", "Qué firma", "Enviado", "Caduca", "Estado", ""]);
    lista.forEach(en => t.tBodies[0].appendChild(fila([celdaPersona(en.nombre), { text: en.soloPin ? "Crear el PIN de fichaje" : (en.docs || []).map(x => (S.catalogo.find(k => k.id === x) || {}).corto || x).join(", ") }, { text: P.fechaCorta(en.creado) }, { text: P.fechaCorta(en.caduca) },
      el("td", {}, [chip(en.estado === "ACTIVO" ? "Activo" : en.estado === "COMPLETADO" ? "Completado" : en.estado === "ANULADO" ? "Anulado" : en.estado, en.estado === "ACTIVO" ? "ok" : en.estado === "COMPLETADO" ? "neutro" : "error")]),
      el("td", {}, en.estado === "ACTIVO" ? [el("button", { type: "button", class: "btn-icono redondo", "aria-label": "Acciones", onclick: ev => menuEmergente(ev.currentTarget, [
        { texto: "Reenviar por correo", icono: "correo", fn: () => llamar(null, "adminReenviarEnlace", { token: en.token }, () => P.toast("Reenviado.")) },
        { texto: "Copiar el enlace", icono: "copiar", fn: () => { if (navigator.clipboard) navigator.clipboard.writeText(en.url); P.toast("Enlace copiado."); } },
        "-", { texto: "Anular", icono: "cerrar", clase: "peligro", fn: async () => { if (!await dialogo.confirmar("Anular el enlace", "El enlace de " + en.nombre + " dejará de funcionar.", { ok: "Anular", peligro: true })) return; await llamar(null, "adminAnularEnlace", { token: en.token }, () => recargar()); } }], en.nombre) }, [ico("puntos")])] : [])])));
    vacia(t.tBodies[0], 6, "No hay enlaces.");
    caja.appendChild(el("div", { class: "tarjeta sin-relleno" }, [el("div", { class: "tabla-scroll" }, [t])]));
  }
  function abrirEnlaceNuevo(d, despues) {
    d = d || {};
    cajon.abrir({ titulo: "Enlace de firma", sub: "La persona recibe un correo con el enlace y firma desde su móvil", icono: "enlace", pintar: (c) => {
      const sT = selector(activos().map(t => ({ id: t.id, nombre: nombreCompleto(t) })), d.trabajadorId || "", "Elige la persona");
      const err = el("div", { class: "nota-cajon error oculto", role: "alert" }); c.appendChild(err);
      c.appendChild(campo("Persona", sT));
      const marcas = {};
      const lista = el("div", { style: "margin:4px 0 10px" });
      const notasNo = {};
      S.catalogo.forEach(doc => { const i = el("input", { type: "checkbox", value: doc.id }); marcas[doc.id] = i; notasNo[doc.id] = el("small", { class: "oculto", text: " · no le corresponde" }); lista.appendChild(el("label", { class: "check", style: "margin:6px 0" }, [i, el("span", { html: esc(doc.titulo) + " <small>v" + esc(doc.version) + (doc.obligatorio ? " · obligatorio" : "") + (doc.firmaEmpresa ? " · firma la empresa" : "") + (doc.propio ? " · documento de la empresa" : "") + "</small>" }, []), notasNo[doc.id]])); });
      const marcarNo = () => { const t = trabajadorPorId(sT.value); Object.keys(notasNo).forEach(k => { const d = S.catalogo.find(x => x.id === k); notasNo[k].classList.toggle("oculto", !(t && d && d.id !== "ARCHIVO" && estadoDoc(t, d).noCorresponde)); }); };
      sT.addEventListener("change", marcarNo); marcarNo();
      const marcar = ids => { Object.keys(marcas).forEach(k => { marcas[k].checked = ids.indexOf(k) >= 0; }); extras(); };
      const pendientesDe = () => { const t = trabajadorPorId(sT.value); if (!t) return []; return S.catalogo.filter(doc => doc.obligatorio && ["FALTA", "CADUCADO", "VERSION_ANTIGUA"].indexOf(estadoDoc(t, doc).estado) >= 0).map(doc => doc.id); };
      c.appendChild(el("div", { class: "chips", style: "margin-bottom:6px" }, [el("span", { class: "peq", text: "Marcar:" }), boton("Paquete de alta", "mini blanco", () => { const t = trabajadorPorId(sT.value); marcar(S.catalogo.filter(x => x.paqueteAlta && !(t && estadoDoc(t, x).noCorresponde)).map(x => x.id)); }), boton("Lo que le falta", "mini blanco", () => marcar(pendientesDe())), boton("Ninguno", "mini blanco", () => marcar([]))]));
      c.appendChild(lista);
      const fEpis = el("textarea", { placeholder: "Un equipo por línea: casco, 1" }), fContrato = entrada("file", "", { accept: ".pdf" }), fArchivo = entrada("file", "", { accept: ".pdf" }), fTitulo = entrada("text", "", { placeholder: "Título del documento" });
      const cEpis = campo("Equipos de protección entregados (uno por línea: equipo, unidades)", fEpis), cContrato = campo("PDF del contrato", fContrato), cArchivo = el("div", {}, [campo("Título del documento externo", fTitulo), campo("PDF del documento", fArchivo)]);
      c.appendChild(cEpis); c.appendChild(cContrato); c.appendChild(cArchivo);
      function extras() { cEpis.classList.toggle("oculto", !marcas.EPIS || !marcas.EPIS.checked); cContrato.classList.toggle("oculto", !marcas.CONTRATO || !marcas.CONTRATO.checked); cArchivo.classList.toggle("oculto", !marcas.ARCHIVO || !marcas.ARCHIVO.checked); }
      lista.addEventListener("change", extras);
      const sDias = selector([["7", "7 días"], ["30", "30 días"]], "7", null), cEnviar = el("input", { type: "checkbox", checked: true });
      c.appendChild(el("div", { class: "dos" }, [campo("Validez del enlace", sDias), el("label", { class: "check", style: "margin-top:26px" }, [cEnviar, el("span", { text: "Enviarlo por correo ahora" })])]));
      const ok = el("div", { class: "nota-cajon ok oculto" }); c.appendChild(ok);
      marcar(d.docs && d.docs.length ? d.docs : (d.trabajadorId ? pendientesDe() : []));
      cajon.pie([boton("Cancelar", "secundario", () => cajon.cerrar()), boton("Crear el enlace", "", async b => {
        const docs = Object.keys(marcas).filter(k => marcas[k].checked), trabajadorId = sT.value;
        const mostrarError = m => { err.textContent = m; err.classList.toggle("oculto", !m); };
        if (!trabajadorId) { mostrarError("Elige la persona."); return; }
        if (!docs.length) { mostrarError("Marca al menos un documento."); return; }
        const datos = {}, archivos = {};
        try {
          if (docs.indexOf("EPIS") >= 0) { const items = fEpis.value.split("\n").map(l => l.trim()).filter(Boolean).map(l => { const p = l.split(","); return { equipo: p[0].trim(), unidades: (p[1] || "1").trim() }; }); if (!items.length) throw new Error("Indica los equipos de protección entregados."); datos.EPIS = { items: items }; }
          if (docs.indexOf("CONTRATO") >= 0) { const a = await P.leerArchivoBase64(fContrato.files[0], 4); if (!a) throw new Error("Adjunta el PDF del contrato."); archivos.CONTRATO = a; }
          if (docs.indexOf("ARCHIVO") >= 0) { const a = await P.leerArchivoBase64(fArchivo.files[0], 4); if (!a) throw new Error("Adjunta el PDF del documento externo."); if (!fTitulo.value.trim()) throw new Error("Pon un título al documento externo."); archivos.ARCHIVO = a; datos.ARCHIVO = { titulo: fTitulo.value.trim() }; }
        } catch (e) { mostrarError(e.message); return; }
        mostrarError("");
        await llamar(b, "adminCrearEnlace", { trabajadorId: trabajadorId, docs: docs, datos: datos, archivos: archivos, diasValidez: Number(sDias.value), enviar: cEnviar.checked }, async r => {
          ok.innerHTML = (r.enviado ? "Enlace creado y enviado por correo. " : "Enlace creado (sin enviar). ") + "Si hace falta pasarlo por otro medio: <a href='" + esc(r.url) + "' target='_blank' rel='noopener'>" + esc(r.url) + "</a>"; ok.classList.remove("oculto");
          P.toast(r.enviado ? "Enlace enviado." : "Enlace creado.");
          await recargar();
          if (despues) { cajon.cerrar(); await despues(); }
        }, { timeoutMs: 120000 });
      }, "enlace")]);
    } });
  }

  // Documentación firmada fuera del portal
  const EX = { archivo: null, ia: null, url: null };
  function leerArchivoEx(file) {
    return new Promise((ok, ko) => {
      if (!/^(application\/pdf|image\/jpeg|image\/png)$/.test(file.type)) return ko(new Error("Solo se admiten PDF, JPG o PNG."));
      if (/^image\//.test(file.type)) {
        const img = new Image(); const url = URL.createObjectURL(file);
        img.onload = () => { const max = 2000, f = Math.min(1, max / Math.max(img.width, img.height)); const cv = document.createElement("canvas"); cv.width = Math.round(img.width * f); cv.height = Math.round(img.height * f); cv.getContext("2d").drawImage(img, 0, 0, cv.width, cv.height); const dataUrl = cv.toDataURL("image/jpeg", 0.85); URL.revokeObjectURL(url); ok({ nombre: file.name.replace(/\.[^.]+$/, "") + ".jpg", tipo: "image/jpeg", base64: dataUrl.split(",")[1] }); };
        img.onerror = () => { URL.revokeObjectURL(url); ko(new Error("No se pudo leer la imagen.")); };
        img.src = url;
      } else {
        if (file.size > 9 * 1024 * 1024) return ko(new Error("El archivo supera 9 MB."));
        const fr = new FileReader(); fr.onload = () => ok({ nombre: file.name, tipo: "application/pdf", base64: String(fr.result).split(",")[1] }); fr.onerror = () => ko(new Error("No se pudo leer el archivo.")); fr.readAsDataURL(file);
      }
    });
  }
  function pintarExterna(caja, trabajadorId, docId) {
    const err = el("div", { class: "aviso-caja error oculto", role: "alert" });
    const fArch = entrada("file", "", { accept: ".pdf,.jpg,.jpeg,.png", "aria-label": "Documento" });
    const bLeer = boton("Leer con la IA y rellenar", "medio", b => leerIA(b), "ver"), bManual = boton("Rellenar a mano", "medio blanco", () => abrirFichaEx({}, trabajadorId || "", ""), "editar");
    bLeer.disabled = true; bManual.disabled = true;
    const ficha = el("div", { class: "ex-dos oculto" });
    caja.appendChild(el("div", { class: "tarjeta" }, [el("h2", {}, ["Guardar un documento firmado fuera del portal", ayuda("Contratos u otros documentos firmados en papel o con otra herramienta. Se guardan en el expediente de la persona con su fecha de firma.")]),
      el("div", { class: "barra-herramientas" }, [fArch, bLeer, bManual]), err, ficha]));
    fArch.addEventListener("change", async () => { err.classList.add("oculto"); EX.archivo = null; EX.ia = null; ficha.classList.add("oculto"); bLeer.disabled = true; bManual.disabled = true; const f = fArch.files && fArch.files[0]; if (!f) return; try { EX.archivo = await leerArchivoEx(f); bLeer.disabled = false; bManual.disabled = false; } catch (e) { err.textContent = e.message; err.classList.remove("oculto"); fArch.value = ""; } });
    async function leerIA(b) {
      if (!EX.archivo) return;
      P.ocupado(b, true, "Leyendo");
      try { const r = await api("adminLeerFirmado", { archivo: EX.archivo }, { timeoutMs: 180000 }); EX.ia = { modelo: r.modelo, propuesta: r.propuesta }; abrirFichaEx(r.propuesta, r.trabajadorId || trabajadorId || "", r.coincidencia); }
      catch (e) { err.textContent = e.message + " Puedes rellenar la ficha a mano."; err.classList.remove("oculto"); }
      P.ocupado(b, false);
    }
    function abrirFichaEx(p, tId, coincidencia) {
      p = p || {};
      ficha.innerHTML = ""; ficha.classList.remove("oculto");
      const sT = selector(trabajadores().filter(t => !t.suprimido).map(t => ({ id: t.id, nombre: nombreCompleto(t) + " · " + t.dni + (t.estado === "BAJA" ? " (baja)" : "") })), tId || "", "Elige la persona");
      const sD = selector(S.catalogo.map(d => ({ id: d.id, nombre: d.id === "ARCHIVO" ? "Otro documento" : d.titulo })), p.documento || docId || "", "Elige el tipo");
      const fT = entrada("text", p.documento === "ARCHIVO" ? (p.tituloDocumento || "") : ""), fF = entrada("date", /^\d{4}-\d{2}-\d{2}$/.test(p.fechaFirma || "") ? p.fechaFirma : ""), cE = el("input", { type: "checkbox" }); cE.checked = p.firmadoEmpresa === true;
      const fD = el("textarea"); fD.value = (p.datosClave || []).join("\n");
      const err2 = el("div", { class: "aviso-caja error oculto", role: "alert" });
      const izq = el("div", {}, [
        EX.ia ? el("div", { class: "aviso-caja " + (p.legible === false ? "aviso" : (p.dudas || []).length ? "aviso" : "ok"), text: p.legible === false ? "La IA no ha podido leer el documento. Rellena la ficha a mano si es correcto." : (p.dudas || []).length ? "Revisa con atención: " + p.dudas.join(", ") + "." : "La IA ha leído el documento sin dudas. Compruébalo con la vista antes de guardar." }) : null,
        campo("Persona", sT, EX.ia ? "Leído: " + ([p.trabajadorNombre, p.trabajadorDni].filter(Boolean).join(" · ") || "nada") + (coincidencia ? " (coincide por " + (coincidencia === "dni" ? "DNI" : "nombre") + ")" : "") : ""),
        campo("Tipo de documento", sD), campo("Título (si es otro documento)", fT), campo("Fecha de firma", fF),
        el("label", { class: "check" }, [cE, el("span", { text: "Ya lleva la firma de la empresa" })]),
        campo("Datos clave (uno por línea)", fD), err2,
        el("div", { class: "chips" }, [boton("Guardar en el expediente", "medio", async b => {
          const datos = { archivo: EX.archivo, trabajadorId: sT.value, docId: sD.value, titulo: fT.value.trim(), fechaFirma: fF.value, firmadoEmpresa: cE.checked, datosClave: fD.value, ia: EX.ia };
          const m = !datos.trabajadorId ? "Elige la persona." : !datos.docId ? "Elige el tipo de documento." : !datos.fechaFirma ? "Indica la fecha de firma." : "";
          if (m) { err2.textContent = m; err2.classList.remove("oculto"); return; }
          const t = trabajadorPorId(datos.trabajadorId);
          if (!await dialogo.confirmar("Guardar el documento", "Se guardará en el expediente de " + (t ? nombreCompleto(t) : "esta persona") + ".", { ok: "Guardar" })) return;
          await llamar(b, "adminGuardarFirmado", datos, async () => { P.toast("Documento guardado en el expediente."); EX.archivo = null; EX.ia = null; fArch.value = ""; ficha.classList.add("oculto"); await recargar(); }, { timeoutMs: 120000 });
        }, "check"), boton("Cancelar", "medio secundario", () => { ficha.classList.add("oculto"); })])]);
      const vista = el("div", { class: "ex-vista" });
      if (EX.archivo) { if (EX.url) URL.revokeObjectURL(EX.url); const bytes = Uint8Array.from(atob(EX.archivo.base64), ch => ch.charCodeAt(0)); EX.url = URL.createObjectURL(new Blob([bytes], { type: EX.archivo.tipo })); vista.appendChild(EX.archivo.tipo === "application/pdf" ? el("iframe", { src: EX.url, title: "Vista del documento" }) : el("img", { src: EX.url, alt: "Vista del documento" })); }
      ficha.appendChild(izq); ficha.appendChild(vista);
    }
    if (trabajadorId) { P.toast("Elige el archivo firmado de " + (trabajadorPorId(trabajadorId) ? nombreCompleto(trabajadorPorId(trabajadorId)) : "la persona") + ".", 5000); }
  }

  /* === JORNADA === */
  const JF = { sub: "registro", mes: mesK(), trabajadorId: "", jornada: null, planDesde: lunesDe(hoyK()), planDias: 7, avDesde: sumarDias(hoyK(), -30), avHasta: hoyK(), avRevisadas: false };
  function descargar(r) { P.descargarBase64(r.nombre, r.mime, r.base64); }
  function itemBandeja(it) { return el("li", {}, [circulo(it.icono, it.clase), el("div", { class: "que" }, [el("strong", { text: it.quien }), el("span", { text: it.que }), it.detalle || null, it.fecha ? el("span", { class: "peq cuando", text: hace(/^\d{4}-\d{2}-\d{2}$/.test(it.fecha) ? P.fechaDeClave(it.fecha).toISOString() : it.fecha) }) : null]), el("div", { class: "acciones" }, it.acciones)]); }
  function subpestanas(lista, actual, alElegir) {
    const subs = el("div", { class: "subpestanas", role: "tablist" });
    lista.forEach(s => subs.appendChild(el("button", { type: "button", role: "tab", class: actual === s[0] ? "activa" : "", "aria-selected": actual === s[0] ? "true" : "false", onclick: () => alElegir(s[0]) }, [s[1], s[2] ? el("span", { class: "insignia", text: String(s[2]) }) : null])));
    return subs;
  }
  function pintarJornada(cont, recargando, params) {
    if (params && params[0]) {
      JF.sub = params[0];
      if (JF.sub === "registro") { if (/^\d{4}-\d{2}$/.test(params[1] || "")) JF.mes = params[1]; if (params[2] !== undefined) JF.trabajadorId = params[2]; }
      else if (JF.sub === "saldos" && /^\d{4}-\d{2}$/.test(params[1] || "")) JF.mes = params[1];
      else if (JF.sub === "planificador" && /^\d{4}-\d{2}-\d{2}$/.test(params[1] || "")) JF.planDesde = params[1];
      history.replaceState(null, "", "#jornada/" + JF.sub);
    }
    cont.innerHTML = "";
    const pend = S.presencia && S.presencia.pendientes || {};
    cont.appendChild(cabecera("Jornada", "Registro de fichajes, saldos, turnos y avisos.", [
      boton("Registro para inspección", "blanco medio", () => abrirInspeccion({}), "descargar"),
      boton("Añadir fichaje", "medio", () => abrirFichajeManual({ trabajadorId: JF.trabajadorId, fecha: JF.mes === mesK() ? hoyK() : JF.mes + "-01" }), "reloj-mas")]));
    cont.appendChild(subpestanas([["registro", "Registro", (pend.solicitudes || 0) + (pend.intercambios || 0)], ["saldos", "Saldos y cierre", 0], ["planificador", "Planificador de turnos", 0], ["avisos", "Avisos", pend.incidencias || 0]], JF.sub, s => { JF.sub = s; history.replaceState(null, "", "#jornada/" + s); pintarJornada(cont, true); }));
    const caja = el("div"); cont.appendChild(caja);
    ({ registro: pintarRegistro, saldos: pintarSaldos, planificador: pintarPlanificador, avisos: pintarAvisos }[JF.sub] || pintarRegistro)(caja);
  }
  const repintarJornada = () => pintarVista("jornada", true);

  // Solicitudes de corrección e intercambios pendientes
  async function pintarPendientesJornada(caja) {
    const r = await conCache("solicitudes", 60000, () => api("adminSolicitudes", { estado: "PENDIENTE" })).catch(() => null);
    if (!r) return;
    const sols = (r.solicitudes || []).filter(s => s.estado === "PENDIENTE" && !(s.tienePropuesta && GANCHOS.pendientesJornada.length)), ints = (r.intercambios || []).filter(x => x.estado === "ACEPTADO");
    const extra = [];
    (await Promise.all(GANCHOS.pendientesJornada.map(g => Promise.resolve(g({ despues: null, inicio: false })).catch(() => [])))).forEach(l => (l || []).forEach(it => extra.push(it)));
    if (!sols.length && !ints.length && !extra.length) return;
    const ul = el("ul", { class: "bandeja" });
    extra.forEach(it => ul.appendChild(itemBandeja(it)));
    sols.forEach(s => ul.appendChild(itemBandeja({ icono: "editar", clase: "aviso", quien: s.nombre, que: "Pide corregir el " + P.diaCorto(s.dia) + ": " + s.texto, fecha: s.fecha, acciones: [
      boton("Añadir fichaje", "mini", () => abrirFichajeManual({ trabajadorId: s.trabajadorId, fecha: s.dia, nota: s.texto, solicitudId: s.id }), "reloj-mas"),
      boton("Ya está", "mini secundario", b => resolverSolicitud(s, "RESUELTA", b), "check"), boton("Rechazar", "mini blanco", b => resolverSolicitud(s, "RECHAZADA", b), "cerrar")] })));
    ints.forEach(x => ul.appendChild(itemBandeja({ icono: "intercambio", clase: "azul", quien: x.solicitante + " y " + x.companero, que: "Se cambian el turno: " + P.diaCorto(x.diaSolicitante) + " por " + P.diaCorto(x.diaCompanero) + (x.motivo ? ". " + x.motivo : "."), fecha: x.diaSolicitante, acciones: [
      boton("Validar", "mini ok", b => validarIntercambio(x, true, b), "check"), boton("Rechazar", "mini blanco", b => validarIntercambio(x, false, b), "cerrar")] })));
    caja.appendChild(el("div", { class: "tarjeta" }, [el("div", { class: "cab-tarjeta" }, [el("h2", {}, ["Pendientes de resolver", ayuda("Correcciones que piden las personas desde su móvil e intercambios de turno aceptados entre compañeros. Al añadir el fichaje desde aquí, la solicitud queda resuelta sola.")])]), ul]));
  }

  // Registro del mes
  function resumenJornada(res) {
    return el("div", { class: "resumen-persona" }, [
      el("div", { class: "mes-dato" }, [el("div", { class: "v", text: P.minutosATexto(res.totalMin) }), el("div", { class: "l", text: "Trabajado" })]),
      el("div", { class: "mes-dato" }, [el("div", { class: "v", text: res.sinHorario ? "–" : P.minutosATexto(res.teoricoMin) }), el("div", { class: "l", text: "Previsto" })]),
      el("div", { class: "mes-dato" }, [el("div", { class: "v " + (res.saldoMin < 0 ? "neg" : res.saldoMin > 0 ? "pos" : ""), text: res.sinHorario ? "–" : P.saldoATexto(res.saldoMin) }), el("div", { class: "l", text: "Saldo del mes" + (res.cerrado ? " · cerrado" : "") })])]);
  }
  async function pintarRegistro(caja) {
    const pendCaja = el("div"); caja.appendChild(pendCaja); pintarPendientesJornada(pendCaja);
    const sel = selector(activos().concat(trabajadores().filter(t => t.estado !== "ACTIVO" && t.id === JF.trabajadorId)).map(t => ({ id: t.id, nombre: nombreCompleto(t) })), JF.trabajadorId, "Todas las personas", { "aria-label": "Persona" });
    sel.addEventListener("change", () => { JF.trabajadorId = sel.value; repintarJornada(); });
    const tarjeta = el("div", { class: "tarjeta" });
    tarjeta.appendChild(el("div", { class: "barra-herramientas" }, [navMes(JF.mes, m => { JF.mes = m; repintarJornada(); }), sel, el("span", { class: "hueco" }),
      JF.mes < mesK() ? boton("Cerrar el mes", "blanco medio", b => cerrarMes(JF.mes, b, repintarJornada), "candado") : null,
      boton("Descargar CSV", "blanco medio", () => descargarCsvJornada(), "descargar")]));
    const cuerpo = el("div"); tarjeta.appendChild(cuerpo); cargandoEn(cuerpo, "Cargando el registro"); caja.appendChild(tarjeta);
    const r = await conCache("jornada" + JF.mes + "|" + JF.trabajadorId + claveF(), 60000, () => api("adminJornada", Object.assign({ mes: JF.mes, trabajadorId: JF.trabajadorId }, filtros()), { timeoutMs: 120000 })).catch(e => { P.toast(e.message, 7000); return null; });
    cuerpo.innerHTML = ""; if (!r) return;
    JF.jornada = r;
    const lista = (r.resumen || []).filter(res => { const t = trabajadorPorId(res.trabajadorId); return JF.trabajadorId || !t || t.estado === "ACTIVO" || res.totalMin > 0; });
    if (JF.trabajadorId) {
      const res = lista[0];
      if (!res) { cuerpo.appendChild(el("p", { class: "peq", text: "Sin datos de esta persona en " + mesTexto(JF.mes) + "." })); return; }
      cuerpo.appendChild(resumenJornada(res));
      cuerpo.appendChild(tablaMes(res, false));
      cuerpo.appendChild(el("div", { class: "leyenda" }, [el("span", { text: "Pulsa «Añadir fichaje» arriba para corregir un día. La persona recibe un correo con cada corrección." })]));
      return;
    }
    const tb = tabla(["Persona", { text: "Previsto", class: "num" }, { text: "Trabajado", class: "num" }, { text: "Saldo", class: "num" }, { text: "Días fichados", class: "num" }, "Avisos", "Estado"]);
    lista.forEach(res => {
      const inc = (res.calendario || res.dias || []).filter(d => d.incidencia).length;
      const tr = fila([celdaPersona(res.nombre, res.sinHorario ? "Sin horario asignado" : ""), { class: "num", text: res.sinHorario ? "" : P.minutosATexto(res.teoricoMin) }, { class: "num", text: P.minutosATexto(res.totalMin) },
        { class: "num " + (res.saldoMin < 0 ? "neg" : res.saldoMin > 0 ? "pos" : ""), text: res.sinHorario ? "" : P.saldoATexto(res.saldoMin) }, { class: "num", text: String((res.dias || (res.calendario || []).filter(d => d.registros)).length) },
        el("td", {}, [inc ? chip(inc + (inc === 1 ? " aviso" : " avisos"), "aviso") : null]), el("td", {}, [res.cerrado ? chip("Cerrado", "ok") : chip("Abierto", "neutro")])], { class: "pulsable", tabindex: "0", role: "button", "aria-label": "Ver el registro de " + res.nombre });
      const abrir = () => { JF.trabajadorId = res.trabajadorId; repintarJornada(); };
      tr.addEventListener("click", abrir); tr.addEventListener("keydown", e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); abrir(); } });
      tb.tBodies[0].appendChild(tr);
    });
    vacia(tb.tBodies[0], 7, "No hay personas en esta selección.");
    cuerpo.appendChild(el("div", { class: "tabla-scroll" }, [tb]));
    cuerpo.appendChild(el("div", { class: "leyenda" }, [el("span", { text: "Pulsa una persona para ver su mes día a día." })]));
  }
  function descargarCsvJornada() {
    const r = JF.jornada; if (!r) { P.toast("Espera a que cargue el registro."); return; }
    const filas = [["Persona", "DNI", "Fecha", "Horario", "Entrada", "Salida", "Pausas (min)", "Trabajado (min)", "Saldo (min)", "Incidencia", "Corregido"]];
    (r.resumen || []).forEach(res => (res.calendario && res.calendario.length ? res.calendario.filter(d => !d.fueraContrato) : res.dias || []).forEach(d => filas.push([res.nombre, res.dni || "", d.fecha.slice(0, 10), d.ausencia || d.festivo || d.tramosTeoricos || "", d.entrada ? P.horaCorta(d.entrada) : "", d.salida ? P.horaCorta(d.salida) : "", Math.round(d.pausaMin || 0), Math.round(d.trabajadoMin || 0), d.computa ? Math.round(d.saldoMin || 0) : "", d.incidencia || "", d.corregido ? "sí" : ""])));
    descargarTexto("jornada-" + JF.mes + (JF.trabajadorId ? "-" + JF.trabajadorId : "") + ".csv", "﻿" + filas.map(f => f.map(v => '"' + String(v).replace(/"/g, '""') + '"').join(";")).join("\r\n"));
    P.toast("CSV descargado (" + (filas.length - 1) + " filas).");
  }

  // Saldos y cierre
  async function pintarSaldos(caja) {
    const tarjeta = el("div", { class: "tarjeta" });
    const terminado = JF.mes < mesK();
    const btnCerrar = boton("Cerrar el mes", "medio", b => cerrarMes(JF.mes, b, repintarJornada), "candado");
    if (!terminado) { btnCerrar.disabled = true; btnCerrar.title = "Solo se cierran meses ya terminados."; }
    tarjeta.appendChild(el("div", { class: "barra-herramientas" }, [navMes(JF.mes, m => { JF.mes = m; repintarJornada(); }),
      ayuda("Previsto: horas del horario. Trabajado: horas fichadas. Cubierto: horas de ausencias que cuentan como trabajadas. Saldo: diferencia del mes. Acumulado: saldo arrastrado desde el inicio, con los ajustes."),
      el("span", { class: "hueco" }), global() ? boton("Enviar a la gestoría", "blanco medio", b => enviarGestoria(JF.mes, b), "correo") : null, btnCerrar]));
    const cuerpo = el("div"); tarjeta.appendChild(cuerpo); cargandoEn(cuerpo, "Calculando los saldos"); caja.appendChild(tarjeta);
    const r = await conCache("saldos" + JF.mes + claveF(), 120000, () => api("adminSaldos", Object.assign({ mes: JF.mes }, filtros()), { timeoutMs: 120000 })).catch(e => { P.toast(e.message, 7000); return null; });
    cuerpo.innerHTML = ""; if (!r) return;
    const filas = r.filas || [];
    const cerrados = filas.filter(f => f.estado === "CERRADO").length, conformes = filas.filter(f => f.conformidad && f.conformidad.estado === "CONFORME").length, noConf = filas.filter(f => f.conformidad && f.conformidad.estado === "NO_CONFORME").length, neg = filas.filter(f => !f.sinHorario && f.acumuladoMin < 0).length;
    cuerpo.appendChild(el("div", { class: "resumen-mes" }, [el("span", {}, [el("strong", { text: cerrados + " de " + filas.length }), " personas con el mes cerrado"]), el("span", {}, [el("strong", { text: String(conformes) }), conformes === 1 ? " conforme" : " conformes"]), noConf ? el("span", { class: "neg" }, [el("strong", { text: String(noConf) }), noConf === 1 ? " no conforme" : " no conformes"]) : null, el("span", {}, [el("strong", { text: String(neg) }), " con saldo acumulado negativo"])]));
    const tb = tabla(["Persona", { text: "Previsto", class: "num" }, { text: "Trabajado", class: "num" }, { text: "Cubierto", class: "num" }, { text: "Saldo del mes", class: "num" }, { text: "Acumulado", class: "num" }, "Avisos", "Estado", "Conformidad", ""]);
    filas.forEach(f => {
      const c = f.conformidad && CONFORMIDAD[f.conformidad.estado] || null;
      const acciones = [{ texto: "Ver el registro", icono: "jornada", fn: () => { JF.sub = "registro"; JF.trabajadorId = f.trabajadorId; history.replaceState(null, "", "#jornada/registro"); repintarJornada(); } }];
      if (f.estado === "CERRADO") acciones.push({ texto: "Reabrir el mes", icono: "candado", fn: () => reabrirMes(f) }); else acciones.push({ texto: "Ajustar el saldo", icono: "editar", fn: () => abrirAjusteSaldo(f, repintarJornada) });
      acciones.push({ texto: "Ver la ficha", icono: "personas", fn: () => { const t = trabajadorPorId(f.trabajadorId); if (t) abrirFicha(t, "jornada"); } });
      tb.tBodies[0].appendChild(fila([celdaPersona(f.nombre, f.sinHorario ? "Sin horario asignado" : f.ajusteMin ? "Ajustes: " + P.saldoATexto(f.ajusteMin) : ""),
        { class: "num", text: f.sinHorario ? "" : P.minutosATexto(f.teoricoMin) }, { class: "num", text: P.minutosATexto(f.trabajadoMin) }, { class: "num", text: f.cubiertoMin ? P.minutosATexto(f.cubiertoMin) : "" },
        { class: "num " + (f.saldoMin < 0 ? "neg" : f.saldoMin > 0 ? "pos" : ""), text: f.sinHorario ? "" : P.saldoATexto(f.saldoMin) }, { class: "num " + (f.acumuladoMin < 0 ? "neg" : f.acumuladoMin > 0 ? "pos" : ""), text: f.sinHorario ? "" : P.saldoATexto(f.acumuladoMin) },
        el("td", {}, [f.incidencias ? chip(f.incidencias + (f.incidencias === 1 ? " día" : " días"), "aviso") : null]),
        el("td", {}, [f.estado === "CERRADO" ? chip("Cerrado", "ok", (f.por || "") + (f.fecha ? " · " + P.fechaCorta(f.fecha) : "")) : f.estado === "REABIERTO" ? chip("Reabierto", "aviso", f.motivo) : chip("Abierto", "neutro")]),
        el("td", {}, [c ? chip(c[0], c[1], (f.conformidad.fecha ? P.fechaCorta(f.conformidad.fecha) : "") + (f.conformidad.comentario ? " · " + f.conformidad.comentario : "")) : null]),
        el("td", {}, [el("button", { type: "button", class: "btn-icono redondo", "aria-label": "Acciones sobre " + f.nombre, onclick: ev => menuEmergente(ev.currentTarget, acciones, f.nombre) }, [ico("puntos")])])]));
    });
    vacia(tb.tBodies[0], 10, "No hay personas en esta selección.");
    cuerpo.appendChild(el("div", { class: "tabla-scroll" }, [tb]));
    cuerpo.appendChild(el("div", { class: "leyenda" }, [el("span", { text: "Conformidad: lo que cada persona respondió al revisar su mes en el móvil." }), el("span", { text: "Cerrar el mes bloquea correcciones; se puede reabrir con un motivo." })]));
  }
  async function reabrirMes(f) {
    const motivo = await dialogo.preguntar("Reabrir " + mesTexto(JF.mes), "El mes de " + f.nombre + " vuelve a admitir correcciones. El motivo queda registrado.", { etiqueta: "Motivo", requerido: true, ok: "Reabrir" });
    if (!motivo) return;
    if (motivo.trim().length < 5) { P.toast("Escribe un motivo de al menos 5 letras."); return; }
    await llamar(null, "adminReabrirMes", { mes: JF.mes, trabajadorId: f.trabajadorId, motivo: motivo.trim() }, async () => { P.toast("Mes reabierto."); cacheBorrar("saldos"); cacheBorrar("jornada"); repintarJornada(); });
  }
  async function enviarGestoria(mes, btn) {
    const g = (S.empresa && S.empresa.gestoria) || "la gestoría";
    if (!await dialogo.confirmar("Enviar a la gestoría", "Se enviará por correo el registro de jornada de " + mesTexto(mes) + " a " + g + ". Este envío es manual y solo debe hacerse con el visto bueno de la dirección. ¿Lo tienes y quieres enviarlo ahora?", { ok: "Sí, enviar" })) return;
    let r = await llamar(btn, "adminEnviarGestoria", { mes: mes, confirmo: true }, null, { timeoutMs: 180000 });
    if (r && r.aviso) {
      if (!await dialogo.confirmar("El mes sigue abierto", r.aviso, { ok: "Enviar igualmente", peligro: true })) return;
      r = await llamar(btn, "adminEnviarGestoria", { mes: mes, confirmo: true, aunqueAbierto: true }, null, { timeoutMs: 180000 });
    }
    if (r && r.enviadoA) P.toast("Enviado a " + r.enviadoA + ".", 8000);
  }
  function abrirAjusteSaldo(f, despues) {
    cajon.abrir({ titulo: "Ajustar el saldo", sub: f.nombre + " · " + mesTexto(JF.mes), icono: "editar", claseIcono: "aviso", pintar: c => {
      const fF = entrada("date", JF.mes === mesK() ? hoyK() : finMesK(JF.mes)), fH = entrada("text", "", { placeholder: "+2:30 o -1:15", inputmode: "text" }), fM = el("textarea", { placeholder: "Por ejemplo: horas de formación fuera del horario" });
      const err = el("div", { class: "nota-cajon error oculto", role: "alert" });
      c.appendChild(el("div", { class: "nota-cajon", text: "Suma o resta horas al saldo acumulado. Queda registrado con tu nombre y el motivo, y se puede anular desde la ficha de la persona (pestaña Horario)." }));
      c.appendChild(err);
      c.appendChild(el("div", { class: "dos" }, [campo("Día del ajuste", fF), campo("Horas (con signo)", fH, "Ejemplos: +2:30 suma dos horas y media; -1 resta una hora.")]));
      c.appendChild(campo("Motivo *", fM));
      cajon.pie([boton("Cancelar", "secundario", () => cajon.cerrar()), boton("Guardar el ajuste", "", async b => {
        const min = horasAMin(fH.value);
        if (!fF.value || isNaN(min) || !min || !fM.value.trim()) { err.textContent = "Indica el día, las horas con signo y el motivo."; err.classList.remove("oculto"); return; }
        err.classList.add("oculto");
        await llamar(b, "adminAjusteSaldo", { trabajadorId: f.trabajadorId, fecha: fF.value, minutos: min, motivo: fM.value.trim() }, async () => { P.toast("Ajuste guardado."); cacheBorrar("saldos"); cacheBorrar("jornada"); cajon.cerrar(); if (despues) await despues(); });
      }, "check")]);
    } });
  }

  // Planificador de turnos
  async function pintarPlanificador(caja) {
    const tarjeta = el("div", { class: "tarjeta" });
    const desde = JF.planDesde, hasta = sumarDias(desde, JF.planDias - 1);
    const nav = el("span", { class: "nav-mes" }, [
      el("button", { type: "button", class: "btn-icono redondo", "aria-label": "Semana anterior", onclick: () => { JF.planDesde = sumarDias(JF.planDesde, -7); repintarJornada(); } }, [ico("izq")]),
      el("strong", { text: "Del " + fechaK(desde) + " al " + fechaK(hasta) }),
      el("button", { type: "button", class: "btn-icono redondo", "aria-label": "Semana siguiente", onclick: () => { JF.planDesde = sumarDias(JF.planDesde, 7); repintarJornada(); } }, [ico("der")])]);
    const selDias = selector([["7", "1 semana"], ["14", "2 semanas"], ["28", "4 semanas"]], String(JF.planDias), null, { "aria-label": "Días a mostrar" });
    selDias.addEventListener("change", () => { JF.planDias = Number(selDias.value); repintarJornada(); });
    tarjeta.appendChild(el("div", { class: "barra-herramientas" }, [nav, selDias, boton("Esta semana", "blanco medio", () => { JF.planDesde = lunesDe(hoyK()); repintarJornada(); }),
      ayuda("Turnos previstos de cada persona según su horario, con festivos y ausencias. Pulsa un día para cambiar el turno de esa persona solo ese día."),
      el("span", { class: "hueco" }), boton("Copiar semana", "blanco medio", b => copiarSemana(b), "copiar"), boton("Imprimir", "blanco medio", () => window.print(), "imprimir")]));
    const cuerpo = el("div"); tarjeta.appendChild(cuerpo); cargandoEn(cuerpo, "Preparando el planificador"); caja.appendChild(tarjeta);
    const r = await conCache("plan" + desde + "|" + JF.planDias + claveF(), 60000, () => api("adminPlanificador", Object.assign({ desde: desde, dias: JF.planDias }, filtros()), { timeoutMs: 120000 })).catch(e => { P.toast(e.message, 7000); return null; });
    cuerpo.innerHTML = ""; if (!r) return;
    const t = el("table", { class: "tabla plan" });
    t.appendChild(el("thead", {}, [el("tr", {}, [el("th", { text: "Persona" })].concat(r.dias.map(k => { const wd = P.fechaDeClave(k).getDay(); return el("th", { class: (wd === 0 || wd === 6 ? "finde" : "") + (k === hoyK() ? " hoy" : ""), text: P.diaCorto(k) }); })).concat([el("th", { class: "num", text: "Horas" })]))]));
    const tb = el("tbody");
    (r.filas || []).forEach(f => {
      tb.appendChild(el("tr", {}, [el("td", {}, [el("strong", { text: f.nombre })])].concat(f.dias.map(d => {
        const clase = d.fueraContrato ? "libre" : d.ausencia ? "ausencia" : d.festivo ? "festivo" : d.min ? "" : "libre";
        const texto = d.fueraContrato ? "" : d.ausencia || (d.festivo ? "Festivo" + (d.min ? " · " + d.texto : "") : "") || d.texto || (d.sinHorario ? "Sin horario" : "Libre");
        const td = el("td", { class: "celda " + clase + (d.cambio ? " cambiado" : ""), style: d.colorAusencia ? "border-left-color:" + d.colorAusencia : d.color && d.min ? "border-left-color:" + d.color : "", tabindex: "0", role: "button",
          title: [d.horario ? "Horario: " + d.horario : "", d.festivo ? "Festivo: " + d.festivo : "", d.cambio ? "Cambio de día: " + (d.motivoCambio || "") : ""].filter(Boolean).join("\n") || "Cambiar este día", "aria-label": f.nombre + ", " + P.diaCorto(d.fecha) + ": " + (texto || "fuera de contrato"), text: texto });
        if (!d.fueraContrato) { td.addEventListener("click", () => abrirCambioDia(f, d)); td.addEventListener("keydown", e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); abrirCambioDia(f, d); } }); }
        return td;
      })).concat([el("td", { class: "num", text: P.minutosATexto(f.totalMin) })])));
    });
    if (!(r.filas || []).length) tb.appendChild(el("tr", {}, [el("td", { colspan: r.dias.length + 2, class: "peq", text: "No hay personas en esta selección." })]));
    else tb.appendChild(el("tr", { class: "cobertura" }, [el("td", { text: "Personas trabajando" })].concat((r.cobertura || []).map(n => el("td", { text: String(n) }))).concat([el("td", {})])));
    t.appendChild(tb);
    cuerpo.appendChild(el("div", { class: "tabla-scroll" }, [t]));
    cuerpo.appendChild(el("div", { class: "leyenda" }, [el("span", {}, [el("span", { class: "muestra", style: "background:#FFF6E0" }), "Festivo"]), el("span", {}, [el("span", { class: "muestra", style: "background:#EEF4FF" }), "Ausencia"]), el("span", { text: "Negrita: día cambiado a mano." }), el("span", { text: "La línea de color de cada día es su plantilla de horario." })]));
  }
  function abrirCambioDia(f, d, despues) {
    cajon.abrir({ titulo: "Cambiar un día", sub: f.nombre + " · " + diaLargo(d.fecha), icono: "calendario", claseIcono: "azul", pintar: c => {
      const fT = entrada("text", d.min && !d.ausencia ? d.texto : "LIBRE", { placeholder: "09:30-13:30, 17:00-20:00 o LIBRE" }), fM = el("textarea", { placeholder: "Por ejemplo: cubre el turno de un compañero" });
      const err = el("div", { class: "nota-cajon error oculto", role: "alert" });
      c.appendChild(el("div", { class: "nota-cajon", text: "Ahora: " + (d.ausencia ? d.ausencia : d.min ? d.texto + (d.horario ? " (" + d.horario + ")" : "") : "libre") + (d.festivo ? " · festivo: " + d.festivo : "") + ". El cambio solo afecta a este día; la persona lo ve en su horario." }));
      c.appendChild(err);
      c.appendChild(campo("Tramos de ese día", fT, "Escribe los tramos separados por comas, o LIBRE para que no trabaje."));
      c.appendChild(campo("Motivo", fM));
      const fin = async () => { cacheBorrar("plan"); cacheBorrar("jornada"); cacheBorrar("saldos"); cajon.cerrar(); if (despues) await despues(); else repintarJornada(); };
      cajon.pie([el("div", { class: "izq" }, [d.cambio ? boton("Quitar el cambio", "blanco", async b => { if (!await dialogo.confirmar("Quitar el cambio", f.nombre + " vuelve a su horario normal el " + P.diaCorto(d.fecha) + ".", { ok: "Quitar" })) return; await llamar(b, "adminCambioDia", { trabajadorId: f.trabajadorId, fecha: d.fecha, anular: true }, async () => { P.toast("Vuelve a su horario normal."); await fin(); }); }, "cerrar") : null]),
        boton("Cancelar", "secundario", () => cajon.cerrar()), boton("Guardar el cambio", "", async b => {
          if (!fT.value.trim()) { err.textContent = "Escribe los tramos o LIBRE."; err.classList.remove("oculto"); return; }
          err.classList.add("oculto");
          await llamar(b, "adminCambioDia", { trabajadorId: f.trabajadorId, fecha: d.fecha, tramos: fT.value.trim(), motivo: fM.value.trim() }, async () => { P.toast("Cambio guardado."); await fin(); });
        }, "check")]);
      setTimeout(() => fT.focus(), 50);
    } });
  }
  async function copiarSemana(btn) {
    const destino = await dialogo.preguntar("Copiar la semana", "Los cambios de día de la semana del " + fechaK(JF.planDesde) + " se copian a la semana que elijas, para las personas de la lista.", { etiqueta: "Lunes de la semana de destino", tipo: "date", valor: sumarDias(JF.planDesde, 7), requerido: true, ok: "Copiar" });
    if (!destino) return;
    await llamar(btn, "adminCopiarSemana", Object.assign({ origen: JF.planDesde, destino: destino }, filtros()), r => { P.toast(r.copiados + " día(s) copiados."); cacheBorrar("plan"); repintarJornada(); });
  }

  // Avisos de jornada
  async function pintarAvisos(caja) {
    const tarjeta = el("div", { class: "tarjeta" });
    const fD = entrada("date", JF.avDesde, { "aria-label": "Desde" }), fH = entrada("date", JF.avHasta, { "aria-label": "Hasta" }), chk = el("input", { type: "checkbox" });
    chk.checked = JF.avRevisadas;
    const aplicar = () => { JF.avDesde = fD.value || JF.avDesde; JF.avHasta = fH.value || JF.avHasta; JF.avRevisadas = chk.checked; repintarJornada(); };
    fD.addEventListener("change", aplicar); fH.addEventListener("change", aplicar); chk.addEventListener("change", aplicar);
    const btnRev = boton("Marcar como revisados", "medio", b => revisarMarcados(b), "check"); btnRev.disabled = true;
    tarjeta.appendChild(el("div", { class: "barra-herramientas" }, [el("span", { class: "peq", text: "Del" }), fD, el("span", { class: "peq", text: "al" }), fH, el("label", { class: "chk" }, [chk, " Ver también los revisados"]),
      ayuda("Avisos que detecta el portal al calcular la jornada: retrasos, salidas sin fichar, jornadas largas o descansos cortos. Márcalos como revisados cuando los hayas visto; la persona no recibe nada."), el("span", { class: "hueco" }), btnRev]));
    const cuerpo = el("div"); tarjeta.appendChild(cuerpo); cargandoEn(cuerpo, "Buscando avisos"); caja.appendChild(tarjeta);
    const r = await conCache("incidencias" + JF.avDesde + "|" + JF.avHasta + "|" + JF.avRevisadas + claveF(), 60000, () => api("adminIncidencias", Object.assign({ desde: JF.avDesde, hasta: JF.avHasta, incluirRevisadas: JF.avRevisadas }, filtros()), { timeoutMs: 120000 })).catch(e => { P.toast(e.message, 7000); return null; });
    cuerpo.innerHTML = ""; if (!r) return;
    const todos = el("input", { type: "checkbox", "aria-label": "Marcar todos" });
    const tb = tabla([el("th", {}, [todos]), "Día", "Persona", "Aviso", "Detalle", "Revisado", ""]);
    const cuenta = () => { const n = $$(".av-chk:checked", tb).length; btnRev.disabled = !n; btnRev.lastChild.textContent = n ? "Marcar como revisados (" + n + ")" : "Marcar como revisados"; };
    (r.incidencias || []).forEach(i => {
      const c = i.revisada ? null : el("input", { type: "checkbox", class: "av-chk", value: i.clave, "aria-label": "Marcar el aviso de " + i.nombre, onchange: cuenta });
      tb.tBodies[0].appendChild(fila([el("td", {}, [c]), P.diaCorto(i.dia), celdaPersona(i.nombre), el("td", {}, [chip(i.titulo, /MAS_9H|SIN_DESCANSO|DESCANSO_12H/.test(i.tipo) ? "error" : "aviso")]), { class: "peq", text: i.texto },
        { class: "peq", text: i.revisada ? (i.revisada.por || "") + (i.revisada.fecha ? " · " + P.fechaCorta(i.revisada.fecha) : "") + (i.revisada.nota ? " · " + i.revisada.nota : "") : "" },
        el("td", {}, [boton("Ver el día", "mini blanco", () => { JF.sub = "registro"; JF.mes = i.dia.slice(0, 7); JF.trabajadorId = i.trabajadorId; history.replaceState(null, "", "#jornada/registro"); repintarJornada(); }, "ver"), " ", /SIN_SALIDA|SIN_ENTRADA|RETRASO/.test(i.tipo) ? boton("Añadir fichaje", "mini blanco", () => abrirFichajeManual({ trabajadorId: i.trabajadorId, fecha: i.dia, tipo: /SALIDA/.test(i.tipo) ? "SALIDA" : "ENTRADA" }), "reloj-mas") : null])]));
    });
    vacia(tb.tBodies[0], 7, "Sin avisos en este periodo.");
    todos.addEventListener("change", () => { $$(".av-chk", tb).forEach(c => { c.checked = todos.checked; }); cuenta(); });
    cuerpo.appendChild(el("div", { class: "tabla-scroll" }, [tb]));
    async function revisarMarcados(btn) {
      const claves = $$(".av-chk:checked", tb).map(c => c.value); if (!claves.length) return;
      const nota = await dialogo.preguntar("Marcar como revisados", claves.length + " aviso(s) quedarán como revisados con tu nombre.", { etiqueta: "Nota (opcional)", ok: "Revisados" });
      if (nota === null) return;
      await llamar(btn, "adminRevisarIncidencias", { claves: claves, nota: nota }, async r2 => { P.toast(r2.revisadas + " aviso(s) marcados como revisados."); await trasCambioPendientes(repintarJornada); });
    }
  }

  // Registro para la Inspección de Trabajo (cajón)
  function abrirInspeccion(d) {
    d = d || {};
    cajon.abrir({ titulo: "Registro para la Inspección de Trabajo", sub: "Fichajes originales, correcciones y huella encadenada", icono: "descargar", claseIcono: "neutro", pintar: c => {
      const fD = entrada("date", d.desde || JF.mes + "-01"), fH = entrada("date", d.hasta || (JF.mes === mesK() ? hoyK() : finMesK(JF.mes)));
      const sT = selector(trabajadores().filter(t => !t.suprimido).map(t => ({ id: t.id, nombre: nombreCompleto(t) + (t.estado !== "ACTIVO" ? " (baja)" : "") })), d.trabajadorId || "", "Todas las personas");
      const err = el("div", { class: "nota-cajon error oculto", role: "alert" });
      c.appendChild(el("div", { class: "nota-cajon", text: "Genera el registro tal y como lo pediría la Inspección: cada fichaje original, cada corrección con quién y cuándo la hizo, el resumen por persona y una huella SHA-256 encadenada que permite comprobar que no se ha alterado. Se descarga como CSV." }));
      c.appendChild(err);
      c.appendChild(el("div", { class: "dos" }, [campo("Desde", fD), campo("Hasta", fH)]));
      c.appendChild(campo("Persona", sT));
      cajon.pie([boton("Cancelar", "secundario", () => cajon.cerrar()), boton("Descargar el registro", "", async b => {
        if (!fD.value || !fH.value || fD.value > fH.value) { err.textContent = "Indica el periodo: fecha de inicio y de fin."; err.classList.remove("oculto"); return; }
        err.classList.add("oculto");
        await llamar(b, "adminJornadaInspeccion", { desde: fD.value, hasta: fH.value, trabajadorId: sT.value }, r => { descargarTexto(r.nombre || "registro-inspeccion.csv", r.csv); P.toast("Registro descargado: " + r.fichajes + " fichajes."); cajon.cerrar(); }, { timeoutMs: 330000 });
      }, "descargar")]);
    } });
  }

  /* === AUSENCIAS === */
  const AF = { mes: mesK() };
  function pintarAusencias(cont, recargando, params) {
    if (params && /^\d{4}-\d{2}$/.test(params[0] || "")) { AF.mes = params[0]; history.replaceState(null, "", "#ausencias"); }
    cont.innerHTML = "";
    cont.appendChild(cabecera("Ausencias", "Vacaciones, permisos y bajas del equipo.", [boton("Registrar ausencia", "medio", () => abrirAusenciaNueva({ desde: AF.mes === mesK() ? hoyK() : AF.mes + "-01" }), "mas")]));
    const caja = el("div"); cont.appendChild(caja); cargarAusenciasVista(caja);
  }
  const repintarAusencias = () => pintarVista("ausencias", true);
  async function cargarAusenciasVista(caja) {
    cargandoEn(caja, "Cargando las ausencias");
    const r = await conCache("ausencias" + AF.mes + claveF(), 60000, () => api("adminAusencias", Object.assign({ mes: AF.mes }, filtros()), { timeoutMs: 90000 })).catch(e => { P.toast(e.message, 7000); return null; });
    caja.innerHTML = ""; if (!r) return;
    const tipos = {}; (r.tipos || []).forEach(t => { tipos[t.id] = t; });
    // Pendientes de aprobar
    const pend = r.pendientes || [];
    if (pend.length) {
      const ul = el("ul", { class: "bandeja" });
      pend.forEach(a => ul.appendChild(itemBandeja({ icono: "ausencias", clase: "aviso", quien: a.nombre, que: a.tipo + ", " + textoFechas(a) + (a.nota ? ". «" + a.nota + "»" : "."), fecha: a.desde, acciones: [
        boton("Aprobar", "mini ok", b => resolverAusencia(a, "APROBADA", b, repintarAusencias), "check"), boton("Rechazar", "mini blanco", b => resolverAusencia(a, "RECHAZADA", b, repintarAusencias), "cerrar"),
        boton("Ficha", "mini blanco", () => { const t = trabajadorPorId(a.trabajadorId); if (t) abrirFicha(t, "ausencias"); }, "personas")] })));
      caja.appendChild(el("div", { class: "tarjeta" }, [el("div", { class: "cab-tarjeta" }, [el("h2", {}, ["Pendientes de aprobar", ayuda("Solicitudes hechas desde el móvil. Al aprobar o rechazar, la persona recibe un correo.")])]), ul]));
    }
    // Calendario del equipo (si hay un módulo enganchado, pinta él el calendario)
    if (GANCHOS.ausencias.length) {
      const cajaCal = el("div"); caja.appendChild(cajaCal);
      conGanchos("ausencias", g => g(cajaCal, { mes: AF.mes, respuesta: r, cambiarMes: m => { AF.mes = m; repintarAusencias(); }, repintar: repintarAusencias }));
    }
    const dias = []; for (let k = r.desde; k <= r.hasta; k = sumarDias(k, 1)) dias.push(k);
    const porPersona = {};
    (r.ausencias || []).filter(a => a.estado === "APROBADA" || a.estado === "SOLICITADA").forEach(a => (porPersona[a.trabajadorId] = porPersona[a.trabajadorId] || []).push(a));
    const cal = el("table", { class: "tabla calendario-aus" });
    cal.appendChild(el("thead", {}, [el("tr", {}, [el("th", { text: "Persona" })].concat(dias.map(k => { const wd = P.fechaDeClave(k).getDay(); return el("th", { class: "centro" + (wd === 0 || wd === 6 ? " finde" : "") + (r.festivos && r.festivos[k] ? " fest" : "") + (k === hoyK() ? " hoy" : ""), title: (r.festivos && r.festivos[k]) || "", text: String(Number(k.slice(8))) }); })))]));
    const cuerpo = el("tbody");
    (r.vacaciones || []).forEach(v => {
      const lista = porPersona[v.trabajadorId] || [];
      const nombre = el("td", { class: "nombre" }, [el("button", { type: "button", class: "enlace-plano", text: v.nombre, onclick: () => { const t = trabajadorPorId(v.trabajadorId); if (t) abrirFicha(t, "ausencias"); } })]);
      cuerpo.appendChild(el("tr", {}, [nombre].concat(dias.map(k => {
        const wd = P.fechaDeClave(k).getDay(), fest = r.festivos && r.festivos[k];
        const a = lista.find(x => x.desde <= k && x.hasta >= k);
        if (!a) return el("td", { class: fest ? "fest" : wd === 0 || wd === 6 ? "finde" : "" });
        const t = tipos[a.tipoId] || {};
        const td = el("td", { class: "marca" + (a.estado === "SOLICITADA" ? " solicitada" : ""), style: "background:" + (t.color || "#6B6466"), tabindex: "0", role: "button", title: a.tipo + (a.estado === "SOLICITADA" ? " (pendiente)" : "") + (a.horaDesde ? " · " + a.horaDesde + "-" + a.horaHasta : ""), "aria-label": v.nombre + ", " + P.diaCorto(k) + ": " + a.tipo + (a.estado === "SOLICITADA" ? " (pendiente)" : "") });
        const menu = ev => menuEmergente(ev.currentTarget, [
          a.estado === "SOLICITADA" ? { texto: "Aprobar", icono: "check", fn: () => resolverAusencia(a, "APROBADA", null, repintarAusencias) } : null,
          a.estado === "SOLICITADA" ? { texto: "Rechazar", icono: "cerrar", fn: () => resolverAusencia(a, "RECHAZADA", null, repintarAusencias) } : null,
          { texto: "Anular la ausencia", icono: "cerrar", clase: "peligro", fn: () => anularAusencia(a, null, repintarAusencias) },
          { texto: "Ver la ficha", icono: "personas", fn: () => { const tr = trabajadorPorId(v.trabajadorId); if (tr) abrirFicha(tr, "ausencias"); } }].filter(Boolean), v.nombre + " · " + a.tipo + ", " + textoFechas(a));
        td.addEventListener("click", menu); td.addEventListener("keydown", e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); menu(e); } });
        return td;
      }))));
    });
    if (!(r.vacaciones || []).length) cuerpo.appendChild(el("tr", {}, [el("td", { colspan: dias.length + 1, class: "peq", text: "No hay personas en esta selección." })]));
    cal.appendChild(cuerpo);
    const ley = el("div", { class: "leyenda" });
    const usados = {}; (r.ausencias || []).forEach(a => { usados[a.tipoId] = true; });
    (r.tipos || []).filter(t => usados[t.id]).forEach(t => ley.appendChild(el("span", {}, [el("span", { class: "muestra", style: "background:" + t.color }), t.nombre])));
    ley.appendChild(el("span", {}, [el("span", { class: "muestra", style: "background:var(--aviso-fondo)" }), "Festivo"]));
    if (Object.keys(usados).length) ley.appendChild(el("span", { text: "Rayado: pendiente de aprobar. Pulsa una marca para actuar." }));
    if (!GANCHOS.ausencias.length) caja.appendChild(el("div", { class: "tarjeta" }, [el("div", { class: "cab-tarjeta" }, [el("h2", { text: "Calendario del equipo" }), navMes(AF.mes, m => { AF.mes = m; repintarAusencias(); })]), el("div", { class: "tabla-scroll" }, [cal]), ley]));
    // Lista del mes y vacaciones
    const tl = tabla(["Persona", "Tipo", "Fechas", "Estado", ""]);
    (r.ausencias || []).slice().sort((a, b) => a.desde < b.desde ? -1 : 1).forEach(a => { const e = ESTADOS_AUS[a.estado] || [a.estado, "neutro"]; tl.tBodies[0].appendChild(fila([celdaPersona(a.nombre, a.resueltoPor || a.solicitadoPor || ""), { text: a.tipo }, { text: textoFechas(a) }, el("td", {}, [chip(e[0], e[1], a.respuesta || a.nota)]), el("td", {}, [a.estado === "APROBADA" || a.estado === "SOLICITADA" ? boton("Anular", "mini blanco", b => anularAusencia(a, b, repintarAusencias), "cerrar") : null])])); });
    vacia(tl.tBodies[0], 5, "Sin ausencias en " + mesTexto(AF.mes) + ".");
    const anio = r.desde.slice(0, 4);
    const tv = tabla(["Persona", { text: "Derecho", class: "num" }, { text: "Disfrutados", class: "num" }, { text: "Pedidos", class: "num" }, { text: "Pendientes", class: "num" }, ""]);
    (r.vacaciones || []).forEach(v => tv.tBodies[0].appendChild(fila([celdaPersona(v.nombre, [v.base ? v.base + " base" : "", v.ajustes ? (v.ajustes > 0 ? "+" : "") + v.ajustes + " ajuste" : "", v.arrastre ? "+" + v.arrastre + " del año anterior" + (v.arrastreHasta ? " hasta " + fechaK(v.arrastreHasta) : "") : ""].filter(Boolean).join(" · ")), { class: "num", text: String(v.total) }, { class: "num", text: String(v.disfrutados) }, { class: "num", text: v.solicitados ? String(v.solicitados) : "" }, el("td", { class: "num" + (v.pendientes < 0 ? " neg" : "") }, [el("strong", { text: String(v.pendientes) })]), el("td", {}, [boton("Ajustar", "mini blanco", b => ajustarVacaciones(v, b, repintarAusencias), "editar")])])));
    vacia(tv.tBodies[0], 6, "No hay personas en esta selección.");
    caja.appendChild(el("div", { class: "dos-columnas" }, [
      el("div", { class: "tarjeta" }, [el("div", { class: "cab-tarjeta" }, [el("h2", { text: "Ausencias de " + mesTexto(AF.mes) })]), el("div", { class: "tabla-scroll" }, [tl])]),
      el("div", { class: "tarjeta" }, [el("div", { class: "cab-tarjeta" }, [el("h2", {}, ["Vacaciones " + anio, ayuda("Derecho: días del año con ajustes y arrastre. Pendientes: lo que queda por disfrutar, descontando lo ya pedido.")])]), el("div", { class: "tabla-scroll" }, [tv])])]));
  }

  /* === INFORMES === */
  const IF = { periodo: "mes", desde: mesK() + "-01", hasta: hoyK(), trabajadorId: "", formato: "csv", bajas: false };
  const INFORMES = [
    { tipo: "DIARIO", titulo: "Resumen diario", texto: "Horario previsto, fichajes y saldo de cada día del periodo.", icono: "hoy" },
    { tipo: "MENSUAL", titulo: "Resumen mensual", texto: "Horas previstas, trabajadas y saldo de cada persona.", icono: "calendario" },
    { tipo: "GESTORIA", titulo: "Paquete para la gestoría", texto: "", icono: "correo", destacado: true },
    { tipo: "INSPECCION", titulo: "Registro para la Inspección de Trabajo", texto: "Fichajes originales, correcciones y huella encadenada, listo para una inspección.", icono: "candado" },
    { tipo: "FICHAJES", titulo: "Fichajes en CSV", texto: "Todos los fichajes del periodo, uno por fila, para abrir en una hoja de cálculo.", icono: "tabla" },
    { tipo: "HORAS", titulo: "Desglose de horas", texto: "Horas ordinarias, de exceso, en festivo y nocturnas por persona.", icono: "jornada" },
    { tipo: "AUSENCIAS", titulo: "Ausencias", texto: "Ausencias del periodo por persona, fecha y tipo.", icono: "ausencias" },
    { tipo: "VACACIONES", titulo: "Vacaciones", texto: "Días de vacaciones de cada persona: derecho, disfrutados y pendientes.", icono: "ausencias" },
    { tipo: "INCIDENCIAS", titulo: "Avisos de jornada", texto: "Retrasos, salidas sin fichar y demás avisos del periodo.", icono: "aviso" },
    { tipo: "PLANTILLA", titulo: "Plantilla", texto: "Personas con su centro, departamento, horario y datos de contacto.", icono: "personas" }];
  function pintarInformes(cont) {
    cont.innerHTML = "";
    cont.appendChild(cabecera("Informes", "Descarga o envía por correo los informes del periodo que elijas."));
    const repintar = () => pintarInformes(cont);
    const fD = entrada("date", IF.desde, { "aria-label": "Desde" }), fH = entrada("date", IF.hasta, { "aria-label": "Hasta" });
    const cambioFecha = () => { IF.periodo = "otro"; IF.desde = fD.value || IF.desde; IF.hasta = fH.value || IF.hasta; repintar(); };
    fD.addEventListener("change", cambioFecha); fH.addEventListener("change", cambioFecha);
    const sT = selector(trabajadores().filter(t => !t.suprimido && (t.estado === "ACTIVO" || IF.bajas)).map(t => ({ id: t.id, nombre: nombreCompleto(t) + (t.estado !== "ACTIVO" ? " (baja)" : "") })), IF.trabajadorId, "Todas las personas", { "aria-label": "Persona" });
    sT.addEventListener("change", () => { IF.trabajadorId = sT.value; });
    const chkB = el("input", { type: "checkbox" }); chkB.checked = IF.bajas; chkB.addEventListener("change", () => { IF.bajas = chkB.checked; if (!IF.bajas && IF.trabajadorId && (trabajadorPorId(IF.trabajadorId) || {}).estado !== "ACTIVO") IF.trabajadorId = ""; repintar(); });
    const chipsPeriodo = el("div", { class: "chips" }, [["mes", "Este mes", mesK() + "-01", hoyK()], ["anterior", "Mes anterior", mesAnterior() + "-01", finMesK(mesAnterior())], ["anio", "Este año", hoyK().slice(0, 4) + "-01-01", hoyK()], ["otro", "Otro periodo"]].map(p => el("button", { type: "button", class: "chip pulsable" + (IF.periodo === p[0] ? " activa" : ""), "aria-pressed": IF.periodo === p[0] ? "true" : "false", text: p[1], onclick: () => { IF.periodo = p[0]; if (p[2]) { IF.desde = p[2]; IF.hasta = p[3]; } repintar(); if (!p[2]) setTimeout(() => $("#if-desde").focus(), 50); } })));
    fD.id = "if-desde";
    const chipsFormato = el("div", { class: "chips" }, [["csv", "CSV (hoja de cálculo)"], ["pdf", "PDF"]].map(f => el("button", { type: "button", class: "chip pulsable" + (IF.formato === f[0] ? " activa" : ""), "aria-pressed": IF.formato === f[0] ? "true" : "false", text: f[1], onclick: () => { IF.formato = f[0]; repintar(); } })));
    cont.appendChild(el("div", { class: "tarjeta" }, [el("div", { class: "barra-herramientas" }, [chipsPeriodo, el("span", { class: "peq", text: "Del" }), fD, el("span", { class: "peq", text: "al" }), fH]),
      el("div", { class: "barra-herramientas", style: "margin-bottom:0" }, [sT, el("label", { class: "chk" }, [chkB, " Incluir personas de baja"]), el("span", { class: "hueco" }), chipsFormato])]));
    const rejilla = el("div", { class: "informes" });
    const g = (S.empresa && S.empresa.gestoria) || "la gestoría";
    INFORMES.forEach(i => {
      if (i.tipo === "GESTORIA" && !global()) return;
      if (["AUSENCIAS", "VACACIONES"].includes(i.tipo) ? !tiene("AUSENCIAS") : i.tipo !== "PLANTILLA" && !tiene("FICHAJE")) return;
      const acciones = el("div", { class: "acciones" });
      let texto = i.texto;
      if (i.tipo === "GESTORIA") { texto = "Registro de jornada de " + mesTexto(IF.desde.slice(0, 7)) + " para " + g + ". Envío manual: solo con el visto bueno de la dirección."; acciones.appendChild(boton("Enviar a la gestoría", "medio aviso", b => enviarGestoria(IF.desde.slice(0, 7), b), "correo")); }
      else if (i.tipo === "INSPECCION") acciones.appendChild(boton("Descargar", "medio", () => abrirInspeccion({ desde: IF.desde, hasta: IF.hasta, trabajadorId: IF.trabajadorId }), "descargar"));
      else { acciones.appendChild(boton("Descargar", "medio", b => informe(b, i.tipo, false), "descargar")); acciones.appendChild(boton("Enviar por correo", "blanco medio", b => informe(b, i.tipo, true), "correo")); }
      rejilla.appendChild(el("div", { class: "informe" + (i.destacado ? " destacado" : "") }, [el("div", { class: "cab-informe" }, [circulo(i.icono, i.destacado ? "aviso" : "neutro"), el("h3", { text: i.titulo })]), el("p", { text: texto }), acciones]));
    });
    conGanchos("informes", g => g(rejilla, { periodo: IF, repintar: repintar }));
    cont.appendChild(rejilla);
    cont.appendChild(el("p", { class: "peq", style: "margin-top:14px", text: "Los informes por correo llegan a tu dirección de administración. El periodo, la persona y el formato de arriba se aplican a todos." }));
  }
  async function informe(btn, tipo, enviar) {
    if (!IF.desde || !IF.hasta || IF.desde > IF.hasta) { P.toast("Indica el periodo: fecha de inicio y de fin."); return; }
    const f = filtros();
    const texto = [nombreCentro(f.centroId), nombreDep(f.departamentoId), IF.trabajadorId ? nombreCompleto(trabajadorPorId(IF.trabajadorId) || {}) : ""].filter(Boolean).join(" · ");
    const d = Object.assign({ tipo: tipo, desde: IF.desde, hasta: IF.hasta, formato: IF.formato, trabajadorId: IF.trabajadorId, incluirBajas: IF.bajas, enviar: !!enviar, filtroTexto: texto }, f);
    await llamar(btn, "adminInforme", d, r => { if (r.enviado) P.toast("Informe enviado a tu correo (" + r.filas + " filas).", 6000); else { descargar(r); P.toast("Informe descargado (" + r.filas + " filas)."); } }, { timeoutMs: 180000 });
  }

  /* === ORGANIZACIÓN === */
  const OF = { sub: "centros" };
  const ETIQUETAS_AJUSTES = {
    horarioPorDefecto: "Horario por defecto de la empresa", festivosPorDefecto: "Calendarios de festivos por defecto", inicioSaldos: "Los saldos cuentan desde",
    saldoPeriodo: "Saldo de horas", mostrarSaldoTrabajador: "Las personas ven su saldo", margenFlexibilidadMin: "Margen de cortesía en entradas y salidas (minutos)",
    avisoExcesoDiarioMin: "Avisar de exceso diario a partir de (minutos; 540 son 9 h)", avisoExcesoSemanalMin: "Avisar de exceso semanal a partir de (minutos; 2400 son 40 h)", avisoNoLlegadaMin: "Considerar que no ha llegado tras (minutos)",
    avisosActivos: "Avisos que se calculan", recordatorioFichar: "Recordatorio a quien no ficha a su hora", avisoHoraFichaje: "Avisar en el móvil a la hora de cada fichaje (entrada, pausa, vuelta y salida)", avisoFinJornadaMin: "Avisar en el móvil antes de que termine la jornada (minutos; 0 es no avisar)", avisoNoLlegadaInmediato: "Avisar a administración al momento de quien no llega",
    vacacionesDias: "Vacaciones al año (días)", vacacionesTipo: "Las vacaciones se cuentan en días", vacacionesArrastreHasta: "Días del año anterior se pueden disfrutar hasta (dd-mm)",
    ausenciasAvisoSolapes: "Avisar si coinciden de vacaciones más de (personas)", geolocalizacion: "Ubicación al fichar", canalesFichaje: "Cómo se ficha", intercambiosTurno: "Intercambios de turno entre compañeros",
    conformidadMensual: "Cada persona confirma su registro al terminar el mes", avisosMovil: "Avisos en el móvil para quien los active"
  };
  const OPCIONES_AJUSTES = {
    saldoPeriodo: [["ANUAL", "Se reinicia cada 1 de enero"], ["CONTINUO", "Se acumula sin reiniciar"]], mostrarSaldoTrabajador: [["SI", "Sí"], ["NO", "No"]],
    recordatorioFichar: [["NO", "No"], ["MOVIL", "Solo aviso en el móvil"], ["SI", "Correo y aviso en el móvil"]], avisoHoraFichaje: [["SI", "Sí, según el horario de cada persona"], ["NO", "No"]], conformidadMensual: [["SI", "Sí"], ["NO", "No"]], avisosMovil: [["SI", "Sí"], ["NO", "No"]], avisoNoLlegadaInmediato: [["NO", "No (va en el resumen diario)"], ["SI", "Sí, por correo al momento"]],
    vacacionesTipo: [["NATURALES", "Naturales"], ["LABORABLES", "Laborables (según horario)"]], geolocalizacion: [["NO", "No se guarda"], ["OPCIONAL", "Se guarda si la permiten (no bloquea)"], ["OBLIGATORIA", "Obligatoria: solo se ficha cerca del centro"]],
    canalesFichaje: [["WEB,TABLETA", "Móvil o tableta del centro"], ["WEB", "Solo móvil u ordenador"], ["TABLETA", "Solo tableta del centro"]], intercambiosTurno: [["NO", "No permitidos"], ["SI", "Permitidos (los valida administración)"]]
  };
  const GRUPOS_AJUSTES = [["Horario y saldos", ["horarioPorDefecto", "festivosPorDefecto", "inicioSaldos", "saldoPeriodo", "mostrarSaldoTrabajador", "margenFlexibilidadMin"]],
    ["Avisos", ["avisosActivos", "avisoExcesoDiarioMin", "avisoExcesoSemanalMin", "avisoNoLlegadaMin", "avisoNoLlegadaInmediato", "recordatorioFichar", "avisoHoraFichaje", "avisoFinJornadaMin", "avisosMovil", "conformidadMensual"]],
    ["Vacaciones y ausencias", ["vacacionesDias", "vacacionesTipo", "vacacionesArrastreHasta", "ausenciasAvisoSolapes", "intercambiosTurno"]],
    ["Fichaje", ["canalesFichaje", "geolocalizacion"]]];
  const OPCIONES_CENTRO = [["canalesFichaje", "Cómo se ficha"], ["geolocalizacion", "Ubicación al fichar"], ["mostrarSaldoTrabajador", "Las personas ven su saldo"], ["recordatorioFichar", "Recordatorio a quien no ficha"], ["avisoHoraFichaje", "Aviso a la hora de cada fichaje"], ["intercambiosTurno", "Intercambios de turno"]];
  async function cargarOrg() { S.org = await api("adminOrganizacion", {}); pintarFiltros(); return S.org; }
  const repintarOrg = async () => { try { await cargarOrg(); } catch (e) { P.toast(e.message, 7000); } cacheBorrar(); pintarVista("organizacion", true); };
  const personasEn = (campo, id) => trabajadores().filter(t => t.estado === "ACTIVO" && (campo === "departamentoId" ? depsDe(t).indexOf(id) >= 0 : t[campo] === id)).length;
  function pintarOrganizacion(cont, recargando, params) {
    if (params && params[0]) { OF.sub = params[0]; history.replaceState(null, "", "#organizacion/" + OF.sub); }
    cont.innerHTML = "";
    cont.appendChild(cabecera("Organización", "Centros, horarios, festivos, tipos de ausencia, ajustes y accesos."));
    const extraOrg = []; conGanchos("organizacion", g => { const x = g(); if (x) [].concat(x).forEach(p => extraOrg.push(p)); });
    cont.appendChild(subpestanas([["centros", "Centros y departamentos"], ["horarios", "Horarios"], ["festivos", "Festivos"]].concat(tiene("AUSENCIAS") ? [["tipos", "Tipos de ausencia"]] : []).concat(extraOrg.map(p => [p.id, p.texto])).concat([["ajustes", "Ajustes"], ["accesos", "Accesos"], ["empresa", "Empresa y seguridad"]]), OF.sub, s => { OF.sub = s; history.replaceState(null, "", "#organizacion/" + s); pintarOrganizacion(cont, true); }));
    const caja = el("div"); cont.appendChild(caja);
    if (!S.org) { cargandoEn(caja, "Cargando la organización"); cargarOrg().then(() => pintarOrganizacion(cont, true)).catch(e => { caja.innerHTML = ""; P.toast(e.message, 7000); }); return; }
    const pinOrg = { centros: pintarCentros, horarios: pintarHorarios, festivos: pintarFestivos, tipos: pintarTipos, ajustes: pintarAjustes, accesos: pintarAccesos, empresa: pintarEmpresa };
    extraOrg.forEach(p => { pinOrg[p.id] = p.pintar; });
    if (OF.sub === "tipos" && !tiene("AUSENCIAS")) OF.sub = "centros";
    (pinOrg[OF.sub] || pintarCentros)(caja);
  }
  function filaPulsable(celdas, abrir, etiqueta) {
    const tr = fila(celdas, { class: "pulsable", tabindex: "0", role: "button", "aria-label": etiqueta });
    tr.addEventListener("click", e => { if (e.target.closest("button, a")) return; abrir(); });
    tr.addEventListener("keydown", e => { if ((e.key === "Enter" || e.key === " ") && e.target === tr) { e.preventDefault(); abrir(); } });
    return tr;
  }

  // Centros y departamentos
  function pintarCentros(caja) {
    const o = S.org;
    const tb = tabla(["Centro", "Horario", "Festivos", "Ubicación", { text: "Personas", class: "num" }, ""]);
    (o.centros || []).forEach(c => tb.tBodies[0].appendChild(filaPulsable([
      el("td", {}, [el("strong", { text: c.nombre }), c.activo === false ? chip("inactivo", "neutro") : null, el("div", { class: "peq", text: [c.direccion, c.localidad].filter(Boolean).join(", ") })]),
      { text: nombreHorario(c.horarioId) || "El de la empresa" }, { class: "peq", text: c.festivos || "Los de la empresa" },
      el("td", {}, [c.latitud !== "" && c.latitud !== undefined && c.latitud !== null ? chip("Sí · " + (c.radioM || 250) + " m", "ok") : chip("No", "neutro")]),
      { class: "num", text: String(personasEn("centroId", c.id)) },
      el("td", {}, [boton("Editar", "mini blanco", () => abrirCentro(c), "editar")])], () => abrirCentro(c), "Editar el centro " + c.nombre)));
    vacia(tb.tBodies[0], 6, "Sin centros. Crea al menos uno para organizar a las personas por tienda o taller.");
    caja.appendChild(el("div", { class: "tarjeta" }, [el("div", { class: "cab-tarjeta" }, [el("h2", {}, ["Centros", ayuda("Cada tienda, taller u oficina. Un centro puede tener su propio horario, sus festivos y su ubicación para el fichaje.")]), boton("Nuevo centro", "medio", () => abrirCentro(null), "mas")]), el("div", { class: "tabla-scroll" }, [tb])]));
    const chips = el("div", { class: "chips" });
    (o.departamentos || []).forEach(d => chips.appendChild(el("button", { type: "button", class: "chip pulsable" + (d.activo === false ? " neutro" : ""), text: d.nombre + " · " + personasEn("departamentoId", d.id), title: "Pulsa para renombrar o desactivar", onclick: () => editarDepartamento(d) })));
    if (!(o.departamentos || []).length) chips.appendChild(el("span", { class: "peq", text: "Sin departamentos." }));
    caja.appendChild(el("div", { class: "tarjeta" }, [el("div", { class: "cab-tarjeta" }, [el("h2", {}, ["Departamentos", ayuda("Tienda, taller, administración... Sirven para filtrar la plantilla, agrupar las ausencias, mandar tareas o documentos a un grupo y dar acceso a un responsable solo a su equipo. Una persona puede estar en varios: se marcan en su ficha.")]), boton("Nuevo departamento", "blanco medio", async b => { const n = await dialogo.preguntar("Nuevo departamento", "Nombre del departamento.", { etiqueta: "Nombre", requerido: true, ok: "Crear" }); if (!n) return; await llamar(b, "adminGuardarDepartamento", { departamento: { nombre: n, activo: true } }, async () => { P.toast("Departamento creado."); await repintarOrg(); }); }, "mas")]), chips]));
  }
  async function editarDepartamento(d) {
    const n = await dialogo.preguntar("Departamento " + d.nombre, "Cambia el nombre, o déjalo vacío para desactivarlo.", { etiqueta: "Nombre", valor: d.nombre, ok: "Guardar" });
    if (n === null) return;
    await llamar(null, "adminGuardarDepartamento", { departamento: { id: d.id, nombre: n.trim() || d.nombre, activo: !!n.trim() } }, async () => { P.toast(n.trim() ? "Departamento guardado." : "Departamento desactivado."); await repintarOrg(); });
  }
  function aj0(c) { return (c && c.ajustes) || {}; }
  function abrirCentro(c) {
    const nuevo = !c; c = c || { activo: true, ajustes: {} };
    cajon.abrir({ titulo: nuevo ? "Nuevo centro" : c.nombre, sub: nuevo ? "Tienda, taller u oficina" : "Centro de trabajo", icono: "centro", claseIcono: "azul", pintar: cu => {
      const fN = entrada("text", c.nombre || ""), fDir = entrada("text", c.direccion || ""), fLoc = entrada("text", c.localidad || ""), fProv = entrada("text", c.provincia || "");
      const fH = selector((S.org.horarios || []).filter(h => h.activo || h.id === c.horarioId), c.horarioId || "", "El de la empresa"), fFest = entrada("text", c.festivos || "", { placeholder: "Nacional, Andalucía, Sevilla" });
      const fLat = entrada("text", c.latitud === undefined || c.latitud === null ? "" : c.latitud, { placeholder: "37.1221", inputmode: "decimal" }), fLon = entrada("text", c.longitud === undefined || c.longitud === null ? "" : c.longitud, { placeholder: "-5.4537", inputmode: "decimal" }), fRad = entrada("number", c.radioM || "", { placeholder: "250", min: "20" }), fFin = entrada("number", aj0(c).avisoFinJornadaMin || "", { placeholder: "Como la empresa", min: "0" });
      const aj = c.ajustes || {}, selAj = {};
      const err = el("div", { class: "nota-cajon error oculto", role: "alert" });
      cu.appendChild(err);
      cu.appendChild(campo("Nombre *", fN)); cu.appendChild(campo("Dirección", fDir)); cu.appendChild(el("div", { class: "dos" }, [campo("Localidad", fLoc), campo("Provincia", fProv)]));
      cu.appendChild(el("h3", { text: "Horario y festivos" }));
      cu.appendChild(campo("Horario por defecto del centro", fH, "Se aplica a quien no tenga una plantilla propia."));
      cu.appendChild(campo("Calendarios de festivos", fFest, "Nombres de los calendarios separados por comas. Vacío: los de la empresa."));
      cu.appendChild(el("h3", { text: "Ubicación para el fichaje" }));
      cu.appendChild(el("div", { class: "nota-cajon", text: "Con la ubicación del centro, cada fichaje desde el móvil guarda a qué distancia se hizo. Si la ubicación al fichar es obligatoria (ajuste de la empresa, del centro o de la persona), no se puede fichar fuera del radio: el portal lo rechaza y pide acercarse o avisar a administración. Si es opcional, solo queda anotado como aviso. Sin coordenadas no se comprueba nada. Radio recomendado: 250 m." }));
      cu.appendChild(el("div", { class: "tres" }, [campo("Latitud", fLat), campo("Longitud", fLon), campo("Radio (m)", fRad, "Vacío: 250 m")]));
      cu.appendChild(el("div", { class: "acciones-linea" }, [boton("Buscar en el mapa por la dirección", "blanco", async b => {
        const dir = fDir.value.trim(), loc = fLoc.value.trim();
        if (!dir && !loc) { P.toast("Escribe antes la dirección y la localidad del centro."); return; }
        P.ocupado(b, true, "Buscando");
        try {
          const g = await api("adminGeocodificarCentro", { direccion: dir, localidad: loc, provincia: fProv.value.trim() });
          fLat.value = g.latitud; fLon.value = g.longitud; if (!fRad.value) fRad.value = 250;
          P.ocupado(b, false); P.toast("Encontrado: " + (g.direccion || "coordenadas tomadas") + (g.aproximado ? " (posición aproximada, compruébala en el mapa)." : "."), 7000);
        } catch (e) { P.ocupado(b, false); P.toast(e.message, 7000); }
      }, "buscar"), boton("Usar mi ubicación actual", "blanco", b => {
        if (!navigator.geolocation) { P.toast("Este navegador no da la ubicación."); return; }
        P.ocupado(b, true, "Localizando");
        navigator.geolocation.getCurrentPosition(p => { fLat.value = p.coords.latitude.toFixed(6); fLon.value = p.coords.longitude.toFixed(6); if (!fRad.value) fRad.value = 250; P.ocupado(b, false); P.toast("Ubicación tomada (precisión " + Math.round(p.coords.accuracy) + " m)."); },
          e => { P.ocupado(b, false); P.toast("No se pudo obtener la ubicación: " + e.message, 6000); }, { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 });
      }, "centro")]));
      const det = el("details", { class: "avanzado" }, [el("summary", { text: "Ajustes propios de este centro" }), el("p", { class: "peq", text: "Por defecto cada centro usa los ajustes de la empresa. Cambia aquí solo lo que sea distinto." })]);
      OPCIONES_CENTRO.forEach(op => { const s = selector(OPCIONES_AJUSTES[op[0]], aj[op[0]] || "", "Como la empresa"); selAj[op[0]] = s; det.appendChild(campo(op[1], s)); });
      det.appendChild(campo("Avisar en el móvil antes de que termine la jornada (min)", fFin, "Minutos antes de la hora de fin de cada tramo. 0 = sin aviso. Vacío: como la empresa."));
      cu.appendChild(det);
      const chkA = el("input", { type: "checkbox" }); chkA.checked = c.activo !== false;
      if (!nuevo) cu.appendChild(el("label", { class: "chk" }, [chkA, " Centro activo"]));
      cajon.pie([boton("Cancelar", "secundario", () => cajon.cerrar()), boton(nuevo ? "Crear el centro" : "Guardar", "", async b => {
        const x = { id: c.id || "", nombre: fN.value.trim(), direccion: fDir.value.trim(), localidad: fLoc.value.trim(), provincia: fProv.value.trim(), festivos: fFest.value.trim(), horarioId: fH.value, latitud: fLat.value.trim(), longitud: fLon.value.trim(), radioM: fRad.value, activo: chkA.checked, ajustes: {} };
        OPCIONES_CENTRO.forEach(op => { x.ajustes[op[0]] = selAj[op[0]].value; });
        x.ajustes.avisoFinJornadaMin = fFin.value.trim();
        if (!x.nombre) { err.textContent = "Escribe el nombre del centro."; err.classList.remove("oculto"); return; }
        if ((x.latitud && !x.longitud) || (!x.latitud && x.longitud)) { err.textContent = "Indica latitud y longitud, o ninguna de las dos."; err.classList.remove("oculto"); return; }
        err.classList.add("oculto");
        await llamar(b, "adminGuardarCentro", { centro: x }, async () => { P.toast("Centro guardado."); cajon.cerrar(); await repintarOrg(); });
      }, "check")]);
      setTimeout(() => fN.focus(), 50);
    } });
  }

  // Horarios
  function textoDia(d) { return d && d.t ? d.t : d && d.m ? String(Math.round(d.m / 60 * 100) / 100).replace(".", ",") + "h" : ""; }
  function leerDia(txt) {
    txt = String(txt || "").trim().replace(/\s+/g, " ");
    if (!txt || /^libre$/i.test(txt)) return {};
    const m = txt.match(/^(\d+(?:[.,]\d+)?)\s*h$/i);
    if (m) return { m: Math.round(Number(m[1].replace(",", ".")) * 60) };
    return { t: txt };
  }
  function minutosDia(d) {
    if (d.m) return d.m;
    if (!d.t) return 0;
    return d.t.split(",").reduce((s, tr) => { const m = tr.trim().match(/^(\d{1,2}):(\d{2})\s*-\s*(\d{1,2}):(\d{2})$/); return m ? s + Math.max(0, (Number(m[3]) * 60 + Number(m[4])) - (Number(m[1]) * 60 + Number(m[2]))) : NaN; }, 0);
  }
  function pintarHorarios(caja) {
    const o = S.org;
    const usos = id => (o.centros || []).filter(c => c.horarioId === id).map(c => c.nombre).concat(trabajadores().filter(t => t.estado === "ACTIVO" && t.horarioId === id).map(t => nombreCompleto(t)));
    const tb = tabla(["Plantilla", { text: "Semanas", class: "num" }, { text: "Horas por semana", class: "num" }, "Margen", "Usada en", ""]);
    (o.horarios || []).forEach(h => tb.tBodies[0].appendChild(filaPulsable([
      el("td", {}, [el("span", { class: "muestra", style: "background:" + (h.color || "#999") }), " ", el("strong", { text: h.nombre }), h.activo === false ? chip("inactiva", "neutro") : null, o.ajustes && o.ajustes.horarioPorDefecto === h.id ? chip("por defecto", "ok") : null]),
      { class: "num", text: h.semanas > 1 ? h.semanas + " (rota)" : "1" }, { class: "num", text: (h.minSemana || []).map(m => P.minutosATexto(m)).join(" / ") }, { text: h.margenMin === "" || h.margenMin === undefined ? "El de la empresa" : h.margenMin + " min" }, { class: "peq", text: usos(h.id).join(", ") },
      el("td", {}, [el("button", { type: "button", class: "btn-icono redondo", "aria-label": "Acciones sobre " + h.nombre, onclick: ev => menuEmergente(ev.currentTarget, [{ texto: "Editar", icono: "editar", fn: () => abrirHorario(h) }, { texto: "Duplicar", icono: "copiar", fn: () => abrirHorario(Object.assign({}, h, { id: "", nombre: h.nombre + " (copia)" })) }, { texto: "Asignar a personas", icono: "personas", fn: () => abrirAsignarHorario(h.id) }], h.nombre) }, [ico("puntos")])])], () => abrirHorario(h), "Editar la plantilla " + h.nombre)));
    vacia(tb.tBodies[0], 6, "Sin plantillas de horario. Crea una para poder calcular saldos y avisos.");
    caja.appendChild(el("div", { class: "tarjeta" }, [el("div", { class: "cab-tarjeta" }, [el("h2", {}, ["Plantillas de horario", ayuda("Una plantilla es la semana tipo de una persona o un centro. Puede rotar varias semanas. Se asigna desde la ficha de cada persona o a varias a la vez.")]), el("div", { class: "acciones" }, [boton("Asignar a varias personas", "blanco medio", () => abrirAsignarHorario(""), "personas"), boton("Nueva plantilla", "medio", () => abrirHorario(null), "mas")])]), el("div", { class: "tabla-scroll" }, [tb]),
      el("div", { class: "leyenda" }, [el("span", { text: "Formato de cada día: 09:30-13:30, 17:00-20:00 (tramos), 8h (horas flexibles) o vacío (libre)." })])]));
  }
  function abrirHorario(h) {
    const nuevo = !h || !h.id; h = h || { nombre: "", color: "#5B3DF5", margenMin: "", semanas: 1, inicioCiclo: "", dias: [[{}, {}, {}, {}, {}, {}, {}]] };
    cajon.abrir({ titulo: nuevo ? "Nueva plantilla de horario" : h.nombre, sub: "Semana tipo", icono: "jornada", claseIcono: "aviso", ancho: true, pintar: cu => {
      const fN = entrada("text", h.nombre || ""), fC = entrada("color", h.color || "#5B3DF5"), fM = entrada("number", h.margenMin === "" || h.margenMin === undefined ? "" : h.margenMin, { placeholder: "El de la empresa", min: "0" });
      const fS = selector([["1", "1 semana"], ["2", "2 semanas (rota)"], ["3", "3 semanas"], ["4", "4 semanas"]], String((h.dias || []).length || 1), null), fI = entrada("date", h.inicioCiclo || "");
      const campoInicio = campo("Lunes en que empieza la semana 1", fI, "Solo con varias semanas: desde ese lunes se cuenta el ciclo.");
      const err = el("div", { class: "nota-cajon error oculto", role: "alert" }), total = el("p", { class: "peq", "aria-live": "polite" });
      let dias = JSON.parse(JSON.stringify(h.dias || [[{}, {}, {}, {}, {}, {}, {}]]));
      const rej = el("div", { class: "tabla-scroll" });
      const leerRejilla = () => { const out = []; $$("input.ho-dia", rej).forEach(i => { const s = Number(i.dataset.s), d = Number(i.dataset.d); out[s] = out[s] || []; out[s][d] = leerDia(i.value); }); return out.map(sem => { for (let j = 0; j < 7; j++) sem[j] = sem[j] || {}; return sem; }); };
      const calcular = () => { const ds = leerRejilla(); const tot = ds.map(sem => sem.reduce((s, d) => s + minutosDia(d), 0)); total.textContent = tot.some(isNaN) ? "Revisa el formato de algún día: 09:00-14:00, 17:00-20:00 o 8h." : "Horas por semana: " + tot.map(m => P.minutosATexto(m)).join(" / ") + "."; };
      const pintarRejilla = () => {
        rej.innerHTML = "";
        const t = el("table", { class: "tabla rejilla-horario" });
        t.appendChild(el("thead", {}, [el("tr", {}, [el("th", { text: "" })].concat(DIAS.map(d => el("th", { text: d.slice(0, 3) }))))]));
        const tbody = el("tbody");
        dias.forEach((sem, i) => tbody.appendChild(el("tr", {}, [el("th", { text: dias.length > 1 ? "Semana " + (i + 1) : "" })].concat(sem.map((d, j) => el("td", {}, [el("input", { type: "text", class: "ho-dia", "data-s": i, "data-d": j, value: textoDia(d), placeholder: i === 0 && j === 0 ? "09:00-14:00" : "", "aria-label": DIAS[j] + (dias.length > 1 ? ", semana " + (i + 1) : ""), oninput: calcular })]))))));
        t.appendChild(tbody); rej.appendChild(t); calcular();
      };
      fS.addEventListener("change", () => { const actual = leerRejilla(), n = Number(fS.value) || 1; while (actual.length < n) actual.push(JSON.parse(JSON.stringify(actual[actual.length - 1] || [{}, {}, {}, {}, {}, {}, {}]))); dias = actual.slice(0, n); campoInicio.classList.toggle("oculto", n < 2); pintarRejilla(); });
      campoInicio.classList.toggle("oculto", dias.length < 2);
      cu.appendChild(err);
      cu.appendChild(el("div", { class: "tres" }, [campo("Nombre *", fN), campo("Color", fC), campo("Margen de cortesía (min)", fM)]));
      cu.appendChild(el("div", { class: "dos" }, [campo("Semanas del ciclo", fS), campoInicio]));
      cu.appendChild(el("h3", { text: "Días de la semana" }));
      cu.appendChild(el("p", { class: "peq", text: "Escribe los tramos de cada día (09:30-13:30, 17:00-20:00), las horas si son flexibles (8h) o déjalo vacío si es libre." }));
      cu.appendChild(rej); cu.appendChild(total);
      pintarRejilla();
      cajon.pie([boton("Cancelar", "secundario", () => cajon.cerrar()), boton(nuevo ? "Crear la plantilla" : "Guardar", "", async b => {
        const x = { id: h.id || "", nombre: fN.value.trim(), color: fC.value, margenMin: fM.value, inicioCiclo: fI.value, dias: leerRejilla(), activo: h.activo !== false };
        if (!x.nombre) { err.textContent = "Escribe el nombre de la plantilla."; err.classList.remove("oculto"); return; }
        if (x.dias.length > 1 && !x.inicioCiclo) { err.textContent = "Con varias semanas, indica el lunes en que empieza la semana 1."; err.classList.remove("oculto"); return; }
        if (x.dias.some(sem => sem.some(d => isNaN(minutosDia(d))))) { err.textContent = "Revisa el formato de algún día."; err.classList.remove("oculto"); return; }
        err.classList.add("oculto");
        await llamar(b, "adminGuardarHorario", { horario: x }, async () => { P.toast("Plantilla guardada."); cajon.cerrar(); await repintarOrg(); });
      }, "check")]);
      setTimeout(() => fN.focus(), 50);
    } });
  }
  function abrirAsignarHorario(horarioId) {
    cajon.abrir({ titulo: "Asignar una plantilla", sub: "A varias personas a la vez", icono: "personas", claseIcono: "azul", pintar: cu => {
      const fH = selector((S.org.horarios || []).filter(h => h.activo !== false), horarioId || "", "Elige la plantilla"), fD = entrada("date", hoyK()), fHa = entrada("date", "");
      const err = el("div", { class: "nota-cajon error oculto", role: "alert" });
      const lista = el("div", { class: "lista-marcas" });
      const personas = activos();
      personas.forEach(t => lista.appendChild(el("label", { class: "chk" }, [el("input", { type: "checkbox", class: "ha-chk", value: t.id }), " " + nombreCompleto(t), el("span", { class: "peq", text: " · " + (nombreHorario(t.horarioId) || "sin plantilla") })])));
      if (!personas.length) lista.appendChild(el("p", { class: "peq", text: "No hay personas en activo en la selección actual." }));
      cu.appendChild(err);
      cu.appendChild(campo("Plantilla", fH)); cu.appendChild(el("div", { class: "dos" }, [campo("Desde", fD), campo("Hasta (opcional)", fHa)]));
      cu.appendChild(el("h3", { text: "Personas" }));
      cu.appendChild(el("div", { class: "chips", style: "margin-bottom:8px" }, [boton("Marcar todas", "mini blanco", () => $$(".ha-chk", lista).forEach(c => { c.checked = true; })), boton("Ninguna", "mini blanco", () => $$(".ha-chk", lista).forEach(c => { c.checked = false; }))]));
      cu.appendChild(lista);
      cajon.pie([boton("Cancelar", "secundario", () => cajon.cerrar()), boton("Asignar", "", async b => {
        const ids = $$(".ha-chk:checked", lista).map(c => c.value);
        if (!ids.length || !fH.value || !fD.value) { err.textContent = "Marca las personas, la plantilla y la fecha de inicio."; err.classList.remove("oculto"); return; }
        err.classList.add("oculto");
        await llamar(b, "adminAsignarHorario", { trabajadorIds: ids, horarioId: fH.value, desde: fD.value, hasta: fHa.value }, async () => { P.toast("Plantilla asignada a " + ids.length + " persona(s)."); cacheBorrar(); cajon.cerrar(); await recargar(); pintarVista(S.vista, true); });
      }, "check")]);
    } });
  }

  // Festivos
  function pintarFestivos(caja) {
    const o = S.org, cal = o.calendarios || {}, nombres = Object.keys(cal).sort(), anio = hoyK().slice(0, 4);
    const sel = selector([[anio, anio], [String(Number(anio) + 1), String(Number(anio) + 1)], [String(Number(anio) - 1), String(Number(anio) - 1)]], OF.anioFest || anio, null, { "aria-label": "Año" });
    sel.addEventListener("change", () => { OF.anioFest = sel.value; pintarVista("organizacion", true); });
    const a = OF.anioFest || anio;
    const cont = el("div", { class: "festivos" });
    nombres.forEach(c => {
      const fs = (cal[c] || []).filter(f => f.fecha.slice(0, 4) === a);
      const tb = tabla(["Día", "Festivo", ""]);
      fs.forEach(f => tb.tBodies[0].appendChild(fila([{ text: P.diaCorto(f.fecha) + " · " + fechaK(f.fecha) }, { text: f.descripcion }, el("td", {}, [boton("Quitar", "mini blanco", async b => { if (!await dialogo.confirmar("Quitar el festivo", "Se quita el " + fechaK(f.fecha) + " (" + f.descripcion + ") del calendario " + c + ".", { ok: "Quitar", peligro: true })) return; await llamar(b, "adminBorrarFestivo", { calendario: c, fecha: f.fecha }, async () => { P.toast("Festivo quitado."); await repintarOrg(); }); }, "cerrar")])])));
      vacia(tb.tBodies[0], 3, "Sin festivos en " + a + ".");
      cont.appendChild(el("div", { class: "tarjeta" }, [el("div", { class: "cab-tarjeta" }, [el("h2", { text: c }), el("span", { class: "peq", text: fs.length + " festivo(s) en " + a })]), el("div", { class: "tabla-scroll" }, [tb])]));
    });
    if (!nombres.length) cont.appendChild(el("div", { class: "tarjeta" }, [el("p", { class: "peq", text: "Sin festivos cargados. Añade los nacionales, los de tu comunidad y los locales." })]));
    caja.appendChild(el("div", { class: "barra-herramientas" }, [sel, ayuda("Los calendarios se combinan: cada centro usa los suyos (por ejemplo Nacional, Andalucía y Sevilla). Los festivos no cuentan como horas previstas."), el("span", { class: "hueco" }), boton("Añadir festivo", "medio", () => abrirFestivo(nombres), "mas")]));
    caja.appendChild(cont);
  }
  function abrirFestivo(nombres) {
    cajon.abrir({ titulo: "Añadir un festivo", sub: "A uno de los calendarios", icono: "calendario", claseIcono: "aviso", pintar: cu => {
      const dl = el("datalist", { id: "lista-calendarios" }, nombres.map(n => el("option", { value: n })));
      const fC = entrada("text", nombres[0] || "", { list: "lista-calendarios", placeholder: "Nacional, Andalucía, Sevilla..." }), fF = entrada("date", ""), fD = entrada("text", "", { placeholder: "Día de Andalucía" });
      const err = el("div", { class: "nota-cajon error oculto", role: "alert" });
      cu.appendChild(err); cu.appendChild(dl);
      cu.appendChild(campo("Calendario", fC, "Escribe un nombre nuevo para crear otro calendario."));
      cu.appendChild(el("div", { class: "dos" }, [campo("Fecha", fF), campo("Nombre del festivo", fD)]));
      cajon.pie([boton("Cancelar", "secundario", () => cajon.cerrar()), boton("Añadir", "", async b => {
        const x = { calendario: fC.value.trim(), fecha: fF.value, descripcion: fD.value.trim() };
        if (!x.calendario || !x.fecha || !x.descripcion) { err.textContent = "Indica calendario, fecha y nombre."; err.classList.remove("oculto"); return; }
        err.classList.add("oculto"); OF.anioFest = x.fecha.slice(0, 4);
        await llamar(b, "adminGuardarFestivo", { festivo: x }, async () => { P.toast("Festivo añadido."); cajon.cerrar(); await repintarOrg(); });
      }, "check")]);
    } });
  }

  // Tipos de ausencia
  const CLASES_NOMINA = [["VACACIONES", "Vacaciones"], ["IT_COMUN", "IT por enfermedad común"], ["IT_ACCIDENTE", "IT por accidente de trabajo"], ["NACIMIENTO", "Nacimiento y cuidado de menor"], ["PERMISO_RETRIBUIDO", "Permiso retribuido"], ["PERMISO_NO_RETRIBUIDO", "Permiso no retribuido"], ["COMPENSACION", "Compensación de horas"], ["OTRO", "Otra"]];
  const PROPS_TIPO = [["validacion", "Necesita aprobación", "La persona lo solicita y administración lo aprueba o rechaza."], ["descuentaVacaciones", "Descuenta vacaciones", "Resta días del saldo de vacaciones."], ["retribuido", "Retribuido", "Se cobra."], ["cubre", "Cuenta como trabajado", "Las horas previstas de esos días se dan por cubiertas en el saldo."], ["porHoras", "Puede ser por horas", "Permite indicar hora de inicio y fin."], ["justificante", "Pide justificante", "La persona debe adjuntar un documento."], ["activo", "Activo", "Si se desactiva, deja de poder elegirse."]];
  function pintarTipos(caja) {
    const si = v => v ? chip("Sí", "ok") : el("span", { class: "peq", text: "No" });
    const tb = tabla(["Tipo", "Aprobación", "Descuenta vacaciones", "Retribuido", "Cuenta como trabajado", "Por horas", "Justificante", ""]);
    (S.org.tiposAusencia || []).forEach(t => tb.tBodies[0].appendChild(filaPulsable([
      el("td", {}, [el("span", { class: "muestra", style: "background:" + (t.color || "#999") }), " ", el("strong", { text: t.nombre }), t.activo === false ? chip("inactivo", "neutro") : null, t.diasReferencia !== "" && t.diasReferencia !== undefined ? el("div", { class: "peq", text: t.diasReferencia + " días de referencia" }) : null]),
      el("td", {}, [si(t.validacion)]), el("td", {}, [si(t.descuentaVacaciones)]), el("td", {}, [si(t.retribuido)]), el("td", {}, [si(t.cubre)]), el("td", {}, [si(t.porHoras)]), el("td", {}, [si(t.justificante)]),
      el("td", {}, [boton("Editar", "mini blanco", () => abrirTipo(t), "editar")])], () => abrirTipo(t), "Editar el tipo " + t.nombre)));
    vacia(tb.tBodies[0], 8, "Sin tipos de ausencia.");
    caja.appendChild(el("div", { class: "tarjeta" }, [el("div", { class: "cab-tarjeta" }, [el("h2", {}, ["Tipos de ausencia", ayuda("Vacaciones, permisos, bajas... Cada tipo decide si necesita aprobación, si descuenta vacaciones y si cuenta como horas trabajadas.")]), boton("Nuevo tipo", "medio", () => abrirTipo(null), "mas")]), el("div", { class: "tabla-scroll" }, [tb])]));
  }
  function abrirTipo(t) {
    const nuevo = !t; t = t || { nombre: "", color: "#6B6466", validacion: true, descuentaVacaciones: false, retribuido: true, cubre: true, porHoras: false, justificante: false, activo: true, diasReferencia: "", claseGuardada: "", codigoNomina: "" };
    cajon.abrir({ titulo: nuevo ? "Nuevo tipo de ausencia" : t.nombre, sub: "Tipo de ausencia", icono: "ausencias", claseIcono: "azul", pintar: cu => {
      const fN = entrada("text", t.nombre || ""), fC = entrada("color", t.color || "#6B6466"), fD = entrada("number", t.diasReferencia === undefined ? "" : t.diasReferencia, { placeholder: "Opcional", min: "0" });
      const chks = {};
      const err = el("div", { class: "nota-cajon error oculto", role: "alert" });
      cu.appendChild(err);
      cu.appendChild(el("div", { class: "tres" }, [campo("Nombre *", fN), campo("Color", fC), campo("Días de referencia", fD, "Orientativo, por ejemplo 15 para matrimonio.")]));
      cu.appendChild(el("h3", { text: "Cómo funciona" }));
      const sClase = selector(CLASES_NOMINA, t.claseGuardada || "", "Deducir de lo de arriba" + (t.clase ? " (ahora: " + (CLASES_NOMINA.find(c => c[0] === t.clase) || ["", t.clase])[1].toLowerCase() + ")" : "")), fCod = entrada("text", t.codigoNomina || "", { placeholder: "El de la gestoría", maxlength: "12" });
      PROPS_TIPO.forEach(p => { if (p[0] === "activo" && nuevo) return; const c = el("input", { type: "checkbox" }); c.checked = !!t[p[0]]; chks[p[0]] = c; cu.appendChild(el("label", { class: "chk bloque" }, [c, el("span", {}, [el("strong", { text: p[1] }), el("span", { class: "peq", text: p[2] })])])); });
      cu.appendChild(el("h3", { text: "Para nóminas" }));
      cu.appendChild(el("div", { class: "dos" }, [campo("Clase para nóminas", sClase, "Si quieres separar el accidente de trabajo de la enfermedad común, crea un tipo propio con la clase «IT por accidente de trabajo»."), campo("Código en el programa de nóminas", fCod, "Opcional. Lo facilita la gestoría.")]));
      cajon.pie([boton("Cancelar", "secundario", () => cajon.cerrar()), boton(nuevo ? "Crear el tipo" : "Guardar", "", async b => {
        const x = { id: t.id || "", nombre: fN.value.trim(), color: fC.value, diasReferencia: fD.value, clase: sClase.value, codigoNomina: fCod.value.trim() };
        PROPS_TIPO.forEach(p => { x[p[0]] = chks[p[0]] ? chks[p[0]].checked : !!t[p[0]]; });
        if (nuevo) x.activo = true;
        if (!x.nombre) { err.textContent = "Escribe el nombre."; err.classList.remove("oculto"); return; }
        err.classList.add("oculto");
        await llamar(b, "adminGuardarTipoAusencia", { tipo: x }, async () => { P.toast("Tipo guardado."); cajon.cerrar(); await repintarOrg(); });
      }, "check")]);
      setTimeout(() => fN.focus(), 50);
    } });
  }

  // Ajustes de la empresa
  function pintarAjustes(caja) {
    const o = S.org, aj = o.ajustes || {}, desc = o.descripcionAjustes || {}, tipos = o.tiposIncidencia || {}, controles = {};
    GRUPOS_AJUSTES.forEach(g => {
      const campos = g[1].filter(k => k in aj);
      if (!campos.length) return;
      const rej = el("div", { class: "dos" });
      campos.forEach(k => {
        const v = aj[k]; let control;
        if (k === "horarioPorDefecto") control = selector((o.horarios || []).filter(h => h.activo !== false), v || "", "Ninguno");
        else if (k === "avisosActivos") {
          const act = String(v || "").split(",").map(x => x.trim().toUpperCase());
          control = el("div", { class: "lista-marcas compacta" }, Object.keys(tipos).filter(t => t !== "NO_LLEGADA").map(t => { const c = el("input", { type: "checkbox", value: t }); c.checked = act.indexOf(t) >= 0; return el("label", { class: "chk" }, [c, " " + tipos[t]]); }));
          control.leer = () => $$("input:checked", control).map(i => i.value).join(",");
        } else if (OPCIONES_AJUSTES[k]) { control = selector(OPCIONES_AJUSTES[k], v || OPCIONES_AJUSTES[k][0][0], null); }
        else control = entrada(k === "inicioSaldos" ? "date" : /Min$|Dias$|Solapes$/.test(k) ? "number" : "text", v === undefined || v === null ? "" : v);
        controles[k] = control;
        const c = campo(ETIQUETAS_AJUSTES[k] || k, control, desc[k] || "");
        if (k === "avisosActivos" || k === "festivosPorDefecto") c.classList.add("ancho");
        rej.appendChild(c);
      });
      caja.appendChild(el("div", { class: "tarjeta" }, [el("div", { class: "cab-tarjeta" }, [el("h2", { text: g[0] })]), rej]));
    });
    const btn = boton("Guardar los ajustes", "", async b => {
      const cambios = {};
      Object.keys(controles).forEach(k => { const c = controles[k]; const val = c.leer ? c.leer() : c.value; if (val !== String(aj[k] === undefined || aj[k] === null ? "" : aj[k])) cambios[k] = val; });
      if (!Object.keys(cambios).length) { P.toast("No hay cambios."); return; }
      await llamar(b, "adminGuardarAjustes", { ajustes: cambios }, async r => { P.toast(r.cambiados + " ajuste(s) guardados."); await repintarOrg(); });
    }, "check");
    caja.appendChild(el("div", { class: "barra-herramientas", style: "justify-content:flex-end" }, [el("span", { class: "peq", text: "Los cambios se aplican a partir de ahora; no recalculan meses ya cerrados." }), btn]));
  }

  // Accesos: responsables y tabletas
  function pintarAccesos(caja) {
    const o = S.org;
    const tb = tabla(["Responsable", "Centros", "Departamentos", ""]);
    (o.ambitos || []).forEach(a => tb.tBodies[0].appendChild(filaPulsable([{ text: a.email }, { text: (a.centros || []).map(nombreCentro).filter(Boolean).join(", ") || "Todos" }, { text: (a.departamentos || []).map(nombreDep).filter(Boolean).join(", ") || "Todos" }, el("td", {}, [boton("Editar", "mini blanco", () => abrirAmbito(a), "editar")])], () => abrirAmbito(a), "Editar el acceso de " + a.email)));
    vacia(tb.tBodies[0], 4, "Todos los administradores ven toda la empresa.");
    caja.appendChild(el("div", { class: "tarjeta" }, [el("div", { class: "cab-tarjeta" }, [el("h2", {}, ["Responsables por centro o departamento", ayuda("Un responsable solo ve y gestiona las personas de sus centros o departamentos. Para que pueda entrar, su correo debe estar además en la lista de administradores del servidor.")]), boton("Nuevo responsable", "medio", () => abrirAmbito(null), "mas")]), el("div", { class: "tabla-scroll" }, [tb]),
      el("div", { class: "leyenda" }, [el("span", { text: "Administradores con acceso total: " + (S.admins || []).join(", ") })])]));
    const tt = tabla(["Tableta", "Centro", "Creada", "Último uso", ""]);
    (o.dispositivos || []).forEach(d => tt.tBodies[0].appendChild(fila([el("td", {}, [el("strong", { text: d.nombre }), d.activo === false ? chip("desactivada", "neutro") : chip("activa", "ok")]), { text: nombreCentro(d.centroId) || "Cualquier centro" }, { text: d.creado ? P.fechaCorta(d.creado) : "" }, { text: d.ultimoUso ? P.fechaCorta(d.ultimoUso) + " " + P.horaCorta(d.ultimoUso) : "Sin uso" },
      el("td", {}, [d.activo !== false ? boton("Desactivar", "mini blanco", async b => { if (!await dialogo.confirmar("Desactivar la tableta", d.nombre + " dejará de poder fichar.", { ok: "Desactivar", peligro: true })) return; await llamar(b, "adminDesactivarDispositivo", { id: d.id }, async () => { P.toast("Tableta desactivada."); await repintarOrg(); }); }, "cerrar") : null])])));
    vacia(tt.tBodies[0], 5, "Sin tabletas. Una tableta en el mostrador permite fichar con código y PIN sin móvil.");
    caja.appendChild(el("div", { class: "tarjeta" }, [el("div", { class: "cab-tarjeta" }, [el("h2", {}, ["Tabletas del centro", ayuda("Una tableta o un ordenador fijo del centro donde las personas fichan con su código y su PIN. Se activa abriendo un enlace una sola vez en ese dispositivo.")]), boton("Nueva tableta", "medio", () => abrirTableta(), "movil")]), el("div", { class: "tabla-scroll" }, [tt])]));
  }
  function abrirAmbito(a) {
    const nuevo = !a; a = a || { email: "", centros: [], departamentos: [] };
    cajon.abrir({ titulo: nuevo ? "Nuevo responsable" : a.email, sub: "Acceso limitado a su equipo", icono: "candado", claseIcono: "azul", pintar: cu => {
      const fE = entrada("email", a.email || "", { placeholder: "responsable@empresa.es" }); if (!nuevo) fE.readOnly = true;
      const err = el("div", { class: "nota-cajon error oculto", role: "alert" });
      const marcas = (lista, sel) => el("div", { class: "lista-marcas" }, lista.map(x => { const c = el("input", { type: "checkbox", value: x.id }); c.checked = sel.indexOf(x.id) >= 0; return el("label", { class: "chk" }, [c, " " + x.nombre]); }));
      const mC = marcas((S.org.centros || []).filter(c => c.activo !== false), a.centros || []), mD = marcas((S.org.departamentos || []).filter(c => c.activo !== false), a.departamentos || []);
      cu.appendChild(err);
      cu.appendChild(el("div", { class: "nota-cajon", text: "Sin marcar nada en centros o departamentos, el responsable ve todos. El correo debe estar además en la lista de administradores del servidor para poder entrar." }));
      cu.appendChild(campo("Correo del responsable *", fE));
      cu.appendChild(el("h3", { text: "Centros" })); cu.appendChild(mC);
      cu.appendChild(el("h3", { text: "Departamentos" })); cu.appendChild(mD);
      cajon.pie([boton("Cancelar", "secundario", () => cajon.cerrar()), boton("Guardar", "", async b => {
        const x = { email: fE.value.trim().toLowerCase(), centros: $$("input:checked", mC).map(i => i.value), departamentos: $$("input:checked", mD).map(i => i.value) };
        if (!x.email || x.email.indexOf("@") < 0) { err.textContent = "Escribe el correo del responsable."; err.classList.remove("oculto"); return; }
        err.classList.add("oculto");
        if ((S.admins || []).indexOf(x.email) < 0) P.toast("Recuerda añadir este correo a la lista de administradores del servidor para que pueda entrar.", 8000);
        await llamar(b, "adminGuardarAmbito", { ambito: x }, async () => { P.toast("Responsable guardado."); cajon.cerrar(); await repintarOrg(); });
      }, "check")]);
    } });
  }
  function abrirTableta() {
    cajon.abrir({ titulo: "Nueva tableta", sub: "Fichaje con código y PIN en el centro", icono: "movil", claseIcono: "neutro", pintar: cu => {
      const fN = entrada("text", "", { placeholder: "Tableta mostrador" }), fC = selector((S.org.centros || []).filter(c => c.activo !== false), "", "Cualquier centro");
      const err = el("div", { class: "nota-cajon error oculto", role: "alert" }), ok = el("div", { class: "oculto" });
      cu.appendChild(err);
      cu.appendChild(el("div", { class: "nota-cajon", text: "Al crearla recibirás un enlace para abrir una sola vez en la tableta. No lo compartas: quien lo tenga puede usarla para fichar. Por seguridad no se vuelve a mostrar." }));
      cu.appendChild(campo("Nombre *", fN)); cu.appendChild(campo("Centro", fC)); cu.appendChild(ok);
      cajon.pie([boton("Cancelar", "secundario", () => cajon.cerrar()), boton("Crear la tableta", "", async b => {
        if (!fN.value.trim()) { err.textContent = "Pon un nombre a la tableta."; err.classList.remove("oculto"); return; }
        err.classList.add("oculto");
        await llamar(b, "adminCrearDispositivo", { nombre: fN.value.trim(), centroId: fC.value }, async r => {
          ok.innerHTML = ""; ok.classList.remove("oculto");
          ok.appendChild(el("div", { class: "nota-cajon ok", text: "Tableta creada. Abre este enlace en la tableta una sola vez:" }));
          const inp = entrada("text", r.url, { readonly: true, onclick: e => e.target.select() }); ok.appendChild(inp);
          ok.appendChild(el("div", { class: "chips", style: "margin-top:8px" }, [boton("Copiar el enlace", "blanco", () => navigator.clipboard.writeText(r.url).then(() => P.toast("Copiado."), () => { inp.select(); P.toast("Selecciona y copia el enlace."); }), "copiar")]));
          cajon.pie([boton("Cerrar", "", async () => { cajon.cerrar(); await repintarOrg(); })]);
        });
      }, "check")]);
      setTimeout(() => fN.focus(), 50);
    } });
  }

  // Empresa y seguridad
  function pintarEmpresa(caja) {
    const e = S.empresa || {};
    const datos = [["Nombre comercial", e.nombreComercial], ["Razón social", e.razonSocial], ["CIF", e.cif], ["Dirección", e.direccion], ["Correo para protección de datos", e.emailDatos], ["Firmante por la empresa", [e.firmanteNombre, e.firmanteDni ? "DNI " + e.firmanteDni : "", e.firmanteCargo].filter(Boolean).join(" · ")], ["Correo del firmante", e.firmanteEmail], ["Servicio de prevención", e.servicioPrevencion], ["Gestoría", e.gestoria]];
    const dl = el("dl", { class: "datos-empresa" });
    datos.forEach(d => { if (!d[1]) return; dl.appendChild(el("dt", { text: d[0] })); dl.appendChild(el("dd", { text: d[1] })); });
    caja.appendChild(el("div", { class: "tarjeta" }, [el("div", { class: "cab-tarjeta" }, [el("h2", {}, ["Datos de la empresa", ayuda("Aparecen en los documentos que se firman y en los informes. Se cambian en la configuración del servidor, no desde aquí.")])]), dl]));
    const alertas = (S.resumen && S.resumen.alertas || []).slice(0, 50);
    const tb = tabla(["Cuándo", "Qué", "Persona", "Detalle"]);
    alertas.forEach(a => tb.tBodies[0].appendChild(fila([{ class: "peq", text: P.fechaCorta(a.fecha) + " " + P.horaCorta(a.fecha) }, el("td", {}, [chip(String(a.tipo || "").replace(/_/g, " ").toLowerCase(), "neutro")]), { text: a.trabajador || "" }, { class: "peq", text: a.detalle || "" }])));
    vacia(tb.tBodies[0], 4, "Sin alertas registradas.");
    const informe = el("div", { class: "nota-cajon oculto", style: "margin:0 18px 14px; white-space:pre-line" });
    caja.appendChild(el("div", { class: "tarjeta" }, [el("div", { class: "cab-tarjeta" }, [el("h2", {}, ["Seguridad", ayuda("Registro de accesos y acciones sensibles: enlaces enviados, firmas, correcciones, intentos fallidos. Revisar ahora genera un informe del día.")]), boton("Revisar ahora", "blanco medio", b => llamar(b, "adminAlertas", {}, r => { informe.textContent = r.informe || "Sin novedades."; informe.classList.remove("oculto"); }, { timeoutMs: 120000 }), "aviso")]), informe, el("div", { class: "tabla-scroll" }, [tb])]));
    if (S.resumen && S.resumen.cuotaEmail !== undefined) caja.appendChild(el("p", { class: "peq", text: "Correos que el servidor puede enviar hoy todavía: " + S.resumen.cuotaEmail + "." }));
  }

  /* === VISTAS ADICIONALES === */
  async function cerrarMes(mes, btn, despues) {
    if (btn) btn.disabled = true;
    const sal = await conCache("saldos" + mes + claveF(), 120000, () => api("adminSaldos", Object.assign({ mes: mes }, filtros()), { timeoutMs: 120000 }), true).catch(() => null);
    const de = e => (sal && sal.filas || []).filter(f => f.estado !== "CERRADO" && f.conformidad && f.conformidad.estado === e).map(f => f.nombre).join(", "), no = de("NO_CONFORME"), sin = de("PENDIENTE"), otra = de("DESACTUALIZADA"); if (btn) btn.disabled = false;
    if (!await dialogo.confirmar("Cerrar " + mesTexto(mes), (no ? "No están conformes con su registro: " + no + ". " : "") + (sin ? "No han respondido todavía: " + sin + ". " : "") + (otra ? "Tienen que volver a confirmarlo porque cambió después: " + otra + ". " : "") + (sal ? "" : "No se ha podido comprobar quién está conforme. ") + "Se cerrará el mes para las personas de la selección actual. Después no se podrán corregir sus fichajes sin reabrirlo con un motivo.", { ok: "Cerrar el mes" })) return;
    await llamar(btn, "adminCerrarMes", Object.assign({ mes: mes }, filtros()), async r => { P.toast(r.cerrados === 1 ? "Mes cerrado para 1 persona." : "Mes cerrado para " + r.cerrados + " personas."); cacheBorrar("saldos"); if (despues) await despues(); else pintarVista(S.vista, true); }, { timeoutMs: 120000 });
  }
  const VISTAS = { inicio: pintarInicio, hoy: pintarHoy, personas: pintarPersonas, jornada: pintarJornada, ausencias: pintarAusencias, documentos: pintarDocumentos, informes: pintarInformes, organizacion: pintarOrganizacion };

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
      global() ? { texto: "Organización", icono: "organizacion", href: "#organizacion" } : null,
      { texto: "Guía de administración", icono: "ayuda", href: "guia-administracion.html" }
    ].filter(Boolean).concat((() => { const x = []; conGanchos("menuSesion", g => { const r = g(); if (r) [].concat(r).forEach(i => x.push(i)); }); return x; })()).concat([
      "-", { texto: "Salir", icono: "salir", clase: "peligro", fn: salir }
    ]), S.email || "Sesión de administración");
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
    document.body.classList.toggle("hoy-unico", HOY_UNICO);
    $("#menu-contabilidad").href = "contabilidad.html" + P.consultaEnlace();
    buscador();
    if (DEMO) {
      try { await entrarConRespuesta(await P.api("adminLogin", { clave: "demo" })); } catch (e) { P.toast(e.message, 8000); }
      return;
    }
    const acceso = P.loginAdmin(entrarConRespuesta, loteEntrada);
    window.addEventListener("pagehide", guardarFoto);
    document.addEventListener("visibilitychange", () => { if (document.hidden) guardarFoto(); });
    P.alCaducar = () => { salir(); acceso.error("La sesión ha caducado. Vuelve a entrar."); };
    if (P.modoDemo()) { acceso.error("La web no está conectada al servidor todavía (falta API_URL en config.js)."); return; }
    if (!P.almacen.get("adminSesion", null)) P.despertar();
    await reanudar();
  });

  window.PanelAdmin = {
    HOY_UNICO, GRUPOS, reunirPendientes, pintarInsignias, pintarEquipo: pintarHoy,
    S, api, llamar, ir, cajon, dialogo, menuEmergente, recargar,
    ui: { boton, chip, ico, circulo, avatar, ayuda, campo, entrada, selector, tabla, fila, vacia, vacio, cargandoEn, celdaPersona, navMes, cabecera, itemBandeja, subpestanas, descargar, descargarTexto, barraDia, escalaDia, textoFechas, nombreCompleto },
    datos: { trabajadores, trabajadorPorId, activos, filtros, nombreCentro, nombreDep, depsDe, global, conCache, cacheBorrar, tiene },
    fechas: { hoyK, mesK, mesAnterior, mesSiguiente, sumarDias, finMesK, mesTexto, fechaK, diaLargo },
    acciones: { abrirFicha, abrirAusenciaNueva, abrirFichajeManual, resolverAusencia, anularAusencia, resolverSolicitud, trasCambioPendientes },
    ganchos: GANCHOS,
    registrarVista: (nombre, fn) => { VISTAS[nombre] = fn; }
  };
})();
