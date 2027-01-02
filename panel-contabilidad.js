/* Contabilidad dentro del panel de administración: resumen del trimestre, facturas recibidas y emitidas,
   banco y conciliación, bandeja de documentos, impuestos y paquete para la gestoría, proveedores y clientes.
   Usa las mismas acciones del servidor (conta*) que contabilidad.html y se apoya en lo que panel.js expone en
   window.PanelAdmin (estado, api, cajón lateral, diálogos y menús). No modifica panel.js: se engancha a la
   sección #v-contabilidad cuando el router del panel la activa y añade su tarjeta al Inicio cuando éste se pinta. */
(function () {
  "use strict";
  const PROGRAMA = /[?&]demo=/.test(location.search) ? "tu programa de ventas" : "Servibikes"; // en la demo no se nombra el de la tienda
  const P = window.Portal; if (!P) return;
  const $ = P.$, $$ = P.$$, el = P.el;
  const PA = () => window.PanelAdmin || {};
  const S = () => PA().S || {};

  // ---------- Estado ----------
  const K = { sec: "resumen", pintada: "", trimestre: "", resumen: null, terceros: [], impuestos: {}, f: { rec: { estado: "", texto: "" }, emi: { texto: "" }, ban: { estado: "SIN_CASAR", texto: "" }, ter: { tipo: "", texto: "" } }, timers: {} };
  const SECCIONES = [
    { id: "resumen", texto: "Resumen", icono: "contabilidad", sub: "Cifras del trimestre, plazos de impuestos y pendientes." },
    { id: "recibidas", texto: "Facturas recibidas", icono: "factura", sub: "Compras y gastos. Cada factura con su documento.", insignia: r => r.recibidas.pendientesPago },
    { id: "emitidas", texto: "Facturas emitidas", icono: "euro", sub: "Ventas: a mano o importadas de " + PROGRAMA + "." },
    { id: "banco", texto: "Banco", icono: "banco", sub: "Movimientos del extracto y su conciliación con las facturas.", insignia: r => r.banco.sinCasar },
    { id: "bandeja", texto: "Bandeja", icono: "bandeja", sub: "Documentos que llegan por correo o se suben desde el móvil, pendientes de registrar.", insignia: r => r.bandeja },
    { id: "impuestos", texto: "Impuestos y gestoría", icono: "porcentaje", sub: "Modelos del trimestre y paquete de documentación para la gestoría." },
    { id: "terceros", texto: "Proveedores y clientes", icono: "personas", sub: "Se crean solos al registrar facturas. Aquí se ajustan sus valores por defecto." }
  ];
  const TXT_TIPO_R = { NACIONAL: "Nacional", INTRACOMUNITARIA: "Intracomunitaria (UE)", IMPORTACION: "Importación", ALQUILER: "Alquiler (con retención)", PROFESIONAL: "Profesional (con retención)", SIN_IVA: "Sin IVA" };
  const TXT_TIPO_E = { NACIONAL: "Nacional", INTRACOMUNITARIA: "Intracomunitaria (UE)", EXPORTACION: "Exportación", EXENTA: "Exenta" };
  const TXT_PAGO = { TARJETA: "Tarjeta", EFECTIVO: "Efectivo", TRANSFERENCIA: "Transferencia", BIZUM: "Bizum", FINANCIACION: "Financiación", OTRO: "Otro" };
  const TXT_TERCERO = { PROVEEDOR: "Proveedor", CLIENTE: "Cliente", AMBOS: "Proveedor y cliente" };
  const etiqueta = (mapa, v) => mapa[v] || String(v || "").toLowerCase().replace(/_/g, " ").replace(/^./, x => x.toUpperCase());

  // ---------- Ayudantes ----------
  const eur = n => (Number(n) || 0).toLocaleString("es-ES", { style: "currency", currency: "EUR" });
  const r2 = n => Math.round((Number(n) || 0) * 100) / 100;
  const hoyIso = () => P.claveDia(new Date());
  const isoCorta = d => d ? String(d).slice(0, 10) : "";
  const fecha = d => d ? P.fechaCorta(d) : "";
  const trimCorto = t => { const m = String(t || "").match(/^(\d{4})-T([1-4])$/); return m ? m[2] + "T " + m[1] : String(t || ""); };
  const trimLargo = t => { const m = String(t || "").match(/^(\d{4})-T([1-4])$/); return m ? ["primer", "segundo", "tercer", "cuarto"][Number(m[2]) - 1] + " trimestre de " + m[1] : String(t || ""); };
  const retraso = (clave, fn, ms) => { clearTimeout(K.timers[clave]); K.timers[clave] = setTimeout(fn, ms || 350); };
  function ico(id, clase) { const s = document.createElementNS("http://www.w3.org/2000/svg", "svg"); s.setAttribute("class", "ico" + (clase ? " " + clase : "")); s.setAttribute("aria-hidden", "true"); const u = document.createElementNS("http://www.w3.org/2000/svg", "use"); u.setAttribute("href", "#i-" + id); s.appendChild(u); return s; }
  function chip(texto, clase, titulo) { return el("span", { class: "chip " + (clase || "neutro"), text: texto, title: titulo || null }); }
  function boton(texto, clase, fn, icono) { const b = el("button", { type: "button", class: "btn " + (clase === undefined ? "secundario" : clase) }, [icono ? ico(icono) : null, texto]); if (fn) b.addEventListener("click", e => fn(e.currentTarget, e)); return b; }
  function circulo(icono, clase) { return el("span", { class: "icono-circulo " + (clase || "") }, [ico(icono)]); }
  function ayuda(texto) { return el("button", { type: "button", class: "ayuda-ico", "data-tip": texto, "aria-label": texto, text: "?" }); }
  function campo(etq, input, extra) { const id = input.id || ("cc" + Math.random().toString(36).slice(2, 8)); input.id = id; return el("div", { class: "campo" }, [el("label", { for: id, text: etq }), input, extra ? el("div", { class: "ayuda", text: extra }) : null]); }
  function entrada(tipo, valor, attrs) { const i = el("input", Object.assign({ type: tipo || "text" }, attrs || {})); if (valor !== undefined && valor !== null) i.value = valor; return i; }
  function selector(lista, valor, vacio, attrs) { const s = el("select", attrs || {}); if (vacio !== null && vacio !== undefined) s.appendChild(el("option", { value: "", text: vacio })); (lista || []).forEach(o => { const v = Array.isArray(o) ? o[0] : o, t = Array.isArray(o) ? o[1] : o; s.appendChild(el("option", { value: v, text: t })); }); s.value = valor || ""; if (s.selectedIndex < 0 && s.options.length) s.selectedIndex = 0; return s; }
  function tabla(cabeceras, clase) { const t = el("table", { class: "tabla " + (clase || "") }); t.appendChild(el("thead", {}, [el("tr", {}, cabeceras.map(h => typeof h === "string" ? el("th", { text: h }) : el("th", h)))])); t.appendChild(el("tbody")); return t; }
  function fila(celdas, attrs) { return el("tr", attrs || {}, celdas.map(c => c && c.nodeType ? c : el("td", typeof c === "object" && c !== null ? c : { text: c === undefined || c === null ? "" : String(c) }))); }
  function vacia(tb, n, texto) { if (!tb.children.length) tb.appendChild(el("tr", {}, [el("td", { colspan: n, class: "peq", text: texto })])); }
  function cargandoEn(nodo, texto) { nodo.innerHTML = ""; nodo.appendChild(el("div", { class: "cargando-caja" }, [el("span", { class: "cargando" }), texto || "Cargando"])); }
  function vacio(texto, icono) { return el("div", { class: "vacio" }, [circulo(icono || "check", "ok"), el("span", { text: texto })]); }
  function cabecera(titulo, sub, acciones) { return el("div", { class: "cab-vista" }, [el("div", {}, [el("h1", { text: titulo }), sub ? el("p", { class: "sub", text: sub }) : null]), el("div", { class: "acciones" }, (acciones || []).filter(Boolean))]); }
  function buscador(valor, placeholder, alCambiar) { const i = el("input", { type: "search", placeholder: placeholder, "aria-label": placeholder, autocomplete: "off" }); i.value = valor || ""; i.addEventListener("input", () => alCambiar(i.value)); return el("div", { class: "buscador" }, [ico("buscar"), i]); }
  function chips(lista, actual, fn) { return el("div", { class: "chips", role: "group" }, lista.map(x => el("button", { type: "button", class: "chip pulsable" + (actual === x[0] ? " activa" : ""), "aria-pressed": actual === x[0] ? "true" : "false", text: x[1], onclick: () => fn(x[0]) }))); }
  function menuFila(items, titulo) { const b = el("button", { type: "button", class: "btn-icono redondo menu-fila", "aria-label": "Más acciones", "aria-haspopup": "menu" }, [ico("puntos")]); b.addEventListener("click", e => { e.stopPropagation(); PA().menuEmergente(b, items, titulo); }); return b; }
  function nota(texto, clase) { return el("div", { class: "nota-cajon " + (clase || ""), text: texto }); }
  function enlaceDoc(url, titulo) { return url ? el("a", { class: "doc-enlace", href: url, target: "_blank", rel: "noopener", title: titulo || "Abrir el documento", "aria-label": titulo || "Abrir el documento" }, [ico("archivo")]) : el("span", { class: "sin-doc", title: "Sin documento", text: "–" }); }
  function itemBandeja(it) { return el("li", {}, [circulo(it.icono, it.clase), el("div", { class: "que" }, [el("strong", { text: it.quien }), el("span", { text: it.que }), it.cuando ? el("span", { class: "peq cuando", text: it.cuando }) : null]), el("div", { class: "acciones" }, it.acciones)]); }

  // ---------- Servidor ----------
  const cajon = () => PA().cajon, dialogo = () => PA().dialogo;
  async function api(accion, datos, op) { return PA().api(accion, Object.assign({ por: S().email || "" }, datos || {}), Object.assign({ timeoutMs: 180000 }, op || {})); }
  async function llamar(btn, accion, datos, ok, op) { return PA().llamar(btn, accion, Object.assign({ por: S().email || "" }, datos || {}), ok, Object.assign({ timeoutMs: 180000 }, op || {})); }
  async function cargarResumen(fuerza) {
    if (K.resumen && !fuerza && (!K.trimestre || K.resumen.trimestre === K.trimestre)) return K.resumen;
    const r = await api("contaResumen", { trimestre: K.trimestre || undefined });
    K.resumen = r; K.trimestre = r.trimestre; pintarInsignias(); return r;
  }
  async function listar(tablaNombre, extra) { const r = await api("contaListar", Object.assign({ tabla: tablaNombre }, extra || {})); return r.filas || []; }
  async function cargarTerceros(fuerza) {
    if (K.terceros.length && !fuerza) return K.terceros;
    K.terceros = await listar("Terceros", { limite: 1000 });
    let dn = $("#conta-dl-nif"), dm = $("#conta-dl-nombres");
    if (!dn) { dn = el("datalist", { id: "conta-dl-nif" }); dm = el("datalist", { id: "conta-dl-nombres" }); document.body.appendChild(dn); document.body.appendChild(dm); }
    dn.innerHTML = ""; dm.innerHTML = "";
    K.terceros.forEach(t => { if (t.nif) dn.appendChild(el("option", { value: t.nif, text: t.nombre })); if (t.nombre) dm.appendChild(el("option", { value: t.nombre })); });
    return K.terceros;
  }
  function invalidar() { K.resumen = null; K.impuestos = {}; K.hoy = null; }
  // Para la pantalla «Hoy» única: todo lo pendiente, también lo de trimestres anteriores.
  async function pendientesHoy(fuerza) {
    if (!fuerza && K.hoy && Date.now() - K.hoy.t < 300000) return K.hoy.v;
    const [r, recibidas, banco, bandeja] = await Promise.all([cargarResumen(fuerza), listar("Recibidas", { estado: "PENDIENTE", limite: 2000 }), listar("Banco", { estado: "SIN_CASAR", limite: 2000 }), listar("Bandeja", { estado: "PENDIENTE", limite: 2000 })]);
    const v = { plazos: r.plazos || [], recibidas, banco, bandeja };
    K.hoy = { t: Date.now(), v }; return v;
  }
  function irA(sec, trimestre) { if (trimestre && trimestre !== K.trimestre) { K.trimestre = trimestre; K.resumen = null; } K.pintada = ""; ir(sec); }
  async function trasCambio(btnMantener) { invalidar(); try { await cargarResumen(true); } catch (e) {} if (activa()) await pintar(cont()); }

  // ---------- Insignias del menú ----------
  function insignia(nombre, n) { $$("[data-insignia='" + nombre + "']").forEach(x => { x.textContent = n || ""; x.classList.toggle("vacia", !n); }); }
  function pintarInsignias() {
    const r = K.resumen; if (!r) return;
    const pp = Number(r.recibidas.pendientesPago || 0), sc = Number(r.banco.sinCasar || 0), bd = Number(r.bandeja || 0);
    insignia("contabilidad", pp + sc + bd); insignia("conta-recibidas", pp); insignia("conta-banco", sc); insignia("conta-bandeja", bd);
  }

  // ---------- Navegación ----------
  const cont = () => $("#v-contabilidad");
  const activa = () => { const c = cont(); return !!(c && c.classList.contains("activa") && S().sesion); };
  function seccionDeHash() { const h = location.hash.replace(/^#/, "").split("/"); if (h[0] !== "contabilidad") return null; return { sec: SECCIONES.some(s => s.id === h[1]) ? h[1] : "resumen", extra: h.slice(2) }; }
  function marcarMenu() {
    const g = $("#grupo-conta"); if (!g) return;
    const act = activa();
    g.classList.toggle("abierto", act);
    $$("#menu-conta a[data-seccion]").forEach(a => { const on = act && a.dataset.seccion === K.sec; a.classList.toggle("activa", on); if (on) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current"); });
  }
  function ir(sec, extra) { location.hash = "#contabilidad/" + sec + (extra ? "/" + extra : ""); }
  async function comprobar(forzar) {
    const c = cont(); if (!c || !S().sesion) return;
    const d = seccionDeHash();
    if (d) K.sec = d.sec;
    marcarMenu();
    if (!activa() || !d) return;
    if (d.extra.length) history.replaceState(null, "", "#contabilidad/" + d.sec);
    if (forzar || K.pintada !== d.sec || !c.children.length) { K.pintada = d.sec; await pintar(c); }
    if (d.extra[0]) accionExtra(d.sec, d.extra);
  }
  function accionExtra(sec, extra) {
    if (sec === "recibidas" && extra[0] === "nueva") abrirRecibida(null);
    else if (sec === "emitidas" && extra[0] === "importar") abrirImportarEmitidas();
    else if (sec === "emitidas" && extra[0] === "nueva") abrirEmitida();
    else if (sec === "banco" && extra[0] === "importar") abrirImportarBanco();
    else if (sec === "bandeja" && extra[0] === "subir") { const i = $("#conta-subir-bandeja"); if (i) i.click(); }
    else if (sec === "impuestos" && extra[0] === "paquete") abrirPaquete();
  }

  // ---------- Vista ----------
  async function pintar(c) {
    c.innerHTML = ""; cargandoEn(c, "Cargando la contabilidad");
    let r;
    try { r = await cargarResumen(); } catch (e) { c.innerHTML = ""; c.appendChild(cabecera("Contabilidad", "")); c.appendChild(el("div", { class: "tarjeta" }, [nota(e.message, "error"), boton("Reintentar", "medio", () => pintar(c), "actualizar")])); return; }
    const sec = SECCIONES.find(s => s.id === K.sec) || SECCIONES[0];
    c.innerHTML = "";
    const conTrimestre = ["resumen", "recibidas", "emitidas", "banco", "impuestos"].indexOf(sec.id) >= 0;
    const selT = selector((r.trimestres || [r.trimestre]).map(t => [t, trimCorto(t)]), K.trimestre, null, { class: "trimestre", "aria-label": "Trimestre" });
    selT.addEventListener("change", () => { K.trimestre = selT.value; invalidar(); pintar(c); });
    const acciones = { resumen: [boton("Nueva factura", "medio", () => abrirRecibida(null), "mas")],
      recibidas: [boton("Nueva factura", "medio", () => abrirRecibida(null), "mas")],
      emitidas: [boton("Añadir a mano", "blanco medio", () => abrirEmitida(), "editar"), boton((PROGRAMA === "Servibikes" ? "Importar ventas de Servibikes" : "Importar ventas"), "medio", () => abrirImportarEmitidas(), "subir")],
      banco: [boton("Importar extracto", "medio", () => abrirImportarBanco(), "subir")],
      bandeja: [boton("Revisar el correo ahora", "blanco medio", b => revisarCorreo(b), "correo"), boton("Subir documentos", "medio", () => { const i = $("#conta-subir-bandeja"); if (i) i.click(); }, "subir")],
      impuestos: [boton("Generar paquete para la gestoría", "medio", () => abrirPaquete(), "paquete")],
      terceros: [boton("Nuevo proveedor o cliente", "medio", () => abrirTercero(null), "mas")] }[sec.id];
    c.appendChild(cabecera(sec.id === "resumen" ? "Contabilidad" : sec.texto, sec.id === "resumen" ? trimLargo(r.trimestre).replace(/^./, x => x.toUpperCase()) + ". " + sec.sub : sec.sub, [conTrimestre ? selT : null].concat(acciones)));
    const nav = el("div", { class: "conta-nav" }, [el("div", { class: "subpestanas", role: "tablist" }, SECCIONES.map(s => { const n = s.insignia ? s.insignia(r) : 0; return el("button", { type: "button", role: "tab", class: s.id === sec.id ? "activa" : "", "aria-selected": s.id === sec.id ? "true" : "false", onclick: () => ir(s.id) }, [s.texto, n ? el("span", { class: "insignia", text: String(n) }) : null]); }))]);
    c.appendChild(nav);
    const caja = el("div"); c.appendChild(caja);
    await ({ resumen: pintarResumen, recibidas: pintarRecibidas, emitidas: pintarEmitidas, banco: pintarBanco, bandeja: pintarBandeja, impuestos: pintarImpuestos, terceros: pintarTerceros })[sec.id](caja, r);
    marcarMenu();
  }

  // ---------- Resumen ----------
  async function pintarResumen(caja, r) {
    const kp = el("div", { class: "conta-kpis" }); caja.appendChild(kp);
    const rej = el("div", { class: "conta-rejilla" }); caja.appendChild(rej);
    const cPend = el("section", { class: "tarjeta" }), col = el("div", { class: "columna" }), cPlazos = el("section", { class: "tarjeta" }), cCifras = el("section", { class: "tarjeta" });
    rej.appendChild(cPend); rej.appendChild(col); col.appendChild(cPlazos); col.appendChild(cCifras);
    cargandoEn(kp, "Calculando"); cargandoEn(cPend, "Buscando pendientes");
    const [pend, sinCasar, bandeja] = await Promise.all([
      listar("Recibidas", { trimestre: r.trimestre, estado: "PENDIENTE" }).catch(() => []),
      listar("Banco", { trimestre: r.trimestre, estado: "SIN_CASAR" }).catch(() => []),
      listar("Bandeja", { estado: "PENDIENTE" }).catch(() => [])
    ]);
    const porPagar = r2(pend.reduce((s, f) => s + Number(f.total || 0), 0));
    const ivaRes = r2(Number(r.emitidas.iva || 0) - Number(r.recibidas.iva || 0));
    kp.innerHTML = "";
    [["#C1121F", "factura", "recibidas", pend.length, "Facturas por pagar", eur(porPagar)],
      ["#1E8E4E", "euro", "emitidas", eur(r.emitidas.total), "Ventas del trimestre", r.emitidas.n + " facturas"],
      [ivaRes >= 0 ? "#E8731B" : "#2E86DE", "porcentaje", "impuestos", eur(Math.abs(ivaRes)), ivaRes >= 0 ? "IVA a pagar (estimado)" : "IVA a devolver (estimado)", "repercutido " + eur(r.emitidas.iva) + " · soportado " + eur(r.recibidas.iva)],
      ["#B7791F", "banco", "banco", sinCasar.length, "Movimientos sin conciliar", r.banco.ultimaFecha ? "último " + fecha(r.banco.ultimaFecha) : "sin extracto importado"],
      ["#8E44AD", "bandeja", "bandeja", bandeja.length, "Documentos en la bandeja", bandeja.length ? "pendientes de registrar" : "nada pendiente"]
    ].forEach(k => kp.appendChild(el("a", { class: "kpi-tarjeta", href: "#contabilidad/" + k[2], style: "--c:" + k[0] }, [circulo(k[1]), el("div", {}, [el("div", { class: "cifra", text: String(k[3]) }), el("div", { class: "etiqueta", text: k[4] }), k[5] ? el("span", { class: "peq", text: k[5] }) : null])])));
    // Pendientes de atender
    cPend.innerHTML = "";
    cPend.appendChild(el("div", { class: "cab-tarjeta" }, [el("h2", {}, ["Pendientes de atender", ayuda("Documentos de la bandeja por registrar, movimientos del banco sin conciliar y facturas pendientes de pago. Las acciones se hacen desde aquí mismo.")])]));
    const items = [];
    bandeja.forEach(b => items.push({ fecha: b.fecha, icono: "bandeja", clase: "aviso", quien: b.origen === "EMAIL" ? "Documento recibido por correo" : "Documento subido", que: (b.nombre || "Documento") + (b.remitente ? " · " + remitenteCorto(b.remitente) : "") + (b.asunto ? " · " + b.asunto : ""), acciones: [boton("Registrar", "mini", () => abrirRecibida(null, { bandeja: b }), "factura")] }));
    sinCasar.forEach(m => items.push({ fecha: m.fecha, icono: "banco", clase: "azul", quien: eur(m.importe) + " · " + fecha(m.fecha), que: m.concepto, acciones: [boton("Conciliar", "mini", () => abrirConciliar(m), "check")] }));
    pend.forEach(f => items.push({ fecha: f.fecha, icono: "factura", clase: "error", quien: f.proveedor, que: "Factura " + (f.numFactura || "") + " del " + fecha(f.fecha) + " · " + eur(f.total) + " pendiente de pago", acciones: [boton("Marcar pagada", "mini secundario", b => cambiarEstado("RECIBIDA", f, "PAGADA", b), "check"), boton("Ver", "mini blanco", () => abrirRecibida(f), "ver")] }));
    items.sort((a, b) => String(a.fecha) < String(b.fecha) ? -1 : 1);
    if (!items.length) cPend.appendChild(vacio("Todo al día. No hay nada pendiente en contabilidad."));
    else { const ul = el("ul", { class: "bandeja" }); items.slice(0, 40).forEach(it => ul.appendChild(itemBandeja(Object.assign({ cuando: fecha(it.fecha) }, it)))); cPend.appendChild(el("div", { class: "lista-scroll", style: "max-height:560px" }, [ul])); if (items.length > 40) cPend.appendChild(el("p", { class: "peq", text: "Se muestran los 40 más antiguos de " + items.length + "." })); }
    // Plazos
    cPlazos.appendChild(el("div", { class: "cab-tarjeta" }, [el("h2", { text: "Próximos plazos de impuestos" }), el("a", { class: "enlace-ver", href: "#contabilidad/impuestos", text: "Impuestos" })]));
    cPlazos.appendChild(listaPlazos(r.plazos));
    // Cifras del trimestre
    cCifras.appendChild(el("div", { class: "cab-tarjeta" }, [el("h2", { text: "Cifras del " + trimLargo(r.trimestre) })]));
    const dato = (v, l, s, clase) => el("div", { class: "mes-dato" }, [el("div", { class: "v " + (clase || ""), text: v }), el("div", { class: "l", text: l }), s ? el("div", { class: "s", text: s }) : null]);
    cCifras.appendChild(el("div", { class: "mes-rejilla" }, [
      dato(eur(r.emitidas.total), "Ventas", r.emitidas.n + " facturas · IVA " + eur(r.emitidas.iva)),
      dato(eur(r.recibidas.total), "Compras y gastos", r.recibidas.n + " facturas · IVA " + eur(r.recibidas.iva)),
      dato(eur(Math.abs(ivaRes)), ivaRes >= 0 ? "IVA a ingresar" : "IVA a compensar", "orientativo, ventas menos compras", ivaRes >= 0 ? "neg" : "pos"),
      r.ia ? dato(r.ia.disponible ? String((r.ia.usoMes || {}).docs || 0) : "No", "Lecturas con IA este mes", r.ia.disponible ? (r.ia.usoMes && r.ia.usoMes.costeUSD !== null && r.ia.usoMes.costeUSD !== undefined ? "coste aproximado " + Number(r.ia.usoMes.costeUSD).toFixed(2).replace(".", ",") + " USD" : "") : "se usa el lector del navegador") : dato(String(r.recibidas.pendientesPago || 0), "Por pagar", "")
    ]));
  }
  function listaPlazos(plazos) {
    const ul = el("ul", { class: "plazos" });
    (plazos || []).forEach(p => ul.appendChild(el("li", {}, [el("div", {}, [el("strong", { text: "Modelos " + p.modelo }), el("span", { class: "peq", text: "Periodo " + p.periodo + " · del " + fecha(p.desde) + " al " + fecha(p.hasta) })]), chip(p.dias <= 0 ? "Último día" : "Quedan " + p.dias + " días", p.dias <= 7 ? "aviso" : "neutro")])));
    if (!ul.children.length) ul.appendChild(el("li", { class: "peq", text: "Sin plazos próximos." }));
    return ul;
  }
  function remitenteCorto(r) { const m = String(r || "").match(/^"?([^"<]+)"?\s*</); return m ? m[1].trim() : String(r || ""); }

  // ---------- Facturas recibidas ----------
  async function pintarRecibidas(caja, r) {
    const f = K.f.rec, t = el("div", { class: "tarjeta sin-relleno" }), barra = el("div", { class: "barra-herramientas", style: "padding:12px 16px 0" }), cuerpo = el("div", { class: "tabla-scroll horizontal" });
    const repintar = () => pintarRecibidas(caja, r);
    barra.appendChild(buscador(f.texto, "Buscar proveedor, número, NIF", v => { f.texto = v; retraso("rec", () => cargarRecibidas(cuerpo), 400); }));
    barra.appendChild(chips([["PENDIENTE", "Pendientes de pago"], ["PAGADA", "Pagadas"], ["", "Todas"]], f.estado, v => { f.estado = v; repintar(); }));
    barra.appendChild(el("span", { class: "hueco" }));
    barra.appendChild(el("span", { class: "peq", text: trimCorto(r.trimestre) + " · " + r.recibidas.n + " facturas · " + eur(r.recibidas.total) }));
    t.appendChild(barra); t.appendChild(cuerpo); caja.innerHTML = ""; caja.appendChild(t);
    await cargarRecibidas(cuerpo);
  }
  async function cargarRecibidas(cuerpo) {
    cargandoEn(cuerpo, "Cargando facturas");
    const f = K.f.rec;
    let filas; try { filas = await listar("Recibidas", { trimestre: K.trimestre, estado: f.estado, texto: f.texto }); } catch (e) { cuerpo.innerHTML = ""; cuerpo.appendChild(nota(e.message, "error")); return; }
    const tb = tabla(["Fecha", "Nº", "Proveedor", { text: "Tipo", class: "oc-m" }, { text: "Base", class: "num oc-m" }, { text: "IVA", class: "num oc-m" }, { text: "Total", class: "num" }, "Estado", { text: "Doc.", class: "celda-estado" }, ""]);
    filas.forEach(x => {
      const pagada = x.estado === "PAGADA";
      const menu = menuFila([
        { texto: "Ver o editar", icono: "editar", fn: () => abrirRecibida(x) },
        { texto: pagada ? "Marcar pendiente de pago" : "Marcar pagada", icono: "check", fn: () => cambiarEstado("RECIBIDA", x, pagada ? "PENDIENTE" : "PAGADA") },
        x.url ? { texto: "Abrir el documento", icono: "archivo", href: x.url } : null,
        "-", { texto: "Borrar la factura", icono: "cerrar", clase: "peligro", fn: () => borrarFactura("RECIBIDA", x) }
      ].filter(Boolean), (x.numFactura || "Factura") + " · " + x.proveedor);
      const tr = fila([{ text: fecha(x.fecha), class: "peq" }, { text: x.numFactura || "" }, el("td", { class: "ajustable" }, [el("strong", { text: x.proveedor || "" }), el("div", { class: "nif", text: [x.nif, x.categoria].filter(Boolean).join(" · ") })]),
        { text: etiqueta(TXT_TIPO_R, x.tipo), class: "peq oc-m" }, { text: eur(x.baseTotal), class: "num oc-m" }, { text: eur(x.cuotaIVA), class: "num oc-m" }, el("td", { class: "num" }, [el("strong", { text: eur(x.total) })]),
        el("td", {}, [chip(pagada ? "Pagada" : "Pendiente", pagada ? "ok" : "aviso", pagada && x.fechaPago ? "Pagada el " + fecha(x.fechaPago) : null)]), el("td", { class: "celda-estado" }, [enlaceDoc(x.url)]), el("td", { class: "acciones-fila" }, [menu])], { class: "pulsable", tabindex: "0" });
      tr.addEventListener("click", e => { if (e.target.closest("a, button")) return; abrirRecibida(x); });
      tr.addEventListener("keydown", e => { if (e.key === "Enter") abrirRecibida(x); });
      tb.tBodies[0].appendChild(tr);
    });
    vacia(tb.tBodies[0], 10, f.texto || f.estado ? "Ninguna factura coincide con el filtro." : "No hay facturas recibidas en este trimestre. Pulsa «Nueva factura» para registrar la primera.");
    cuerpo.innerHTML = ""; cuerpo.appendChild(tb);
  }
  async function cambiarEstado(tipo, f, estado, btn) {
    await llamar(btn, "contaEstadoFactura", { tipo: tipo, id: f.id, estado: estado }, async () => { P.toast(estado === "PAGADA" ? "Factura marcada como pagada." : estado === "COBRADA" ? "Factura marcada como cobrada." : "Factura marcada como pendiente."); await trasCambio(); });
  }
  async function borrarFactura(tipo, f) {
    if (!await dialogo().confirmar("Borrar la factura", "Se borra la factura " + (f.numFactura || "") + " de " + (f.proveedor || f.cliente || "") + " del libro. El documento se conserva en Drive.", { ok: "Borrar", peligro: true })) return;
    await llamar(null, "contaEstadoFactura", { tipo: tipo, id: f.id, borrar: true }, async () => { P.toast("Factura borrada."); await trasCambio(); });
  }

  // Cajón de factura recibida (nueva, edición o desde la bandeja)
  const CAMPOS_IMP = ["base21", "cuota21", "base10", "cuota10", "base4", "cuota4", "baseExenta", "porcRetencion", "total"];
  const CAMPOS_DUDA = { fecha: ["fecha"], numFactura: ["num"], proveedor: ["proveedor"], nif: ["nif"], tipo: ["tipo"], categoria: ["categoria"], iva: ["base21", "cuota21", "base10", "cuota10", "base4", "cuota4", "baseExenta"], retencion: ["porcRetencion"], total: ["total"] };
  async function abrirRecibida(f, op) {
    op = op || {};
    const r = K.resumen || {};
    try { await cargarTerceros(); } catch (e) {}
    const F = { editando: f ? f.id : null, bandejaId: op.bandeja ? op.bandeja.id : null, archivo: null, ultimoDoc: null, turno: 0, c: {} };
    cajon().abrir({ titulo: f ? "Factura " + (f.numFactura || "recibida") : op.bandeja ? "Registrar la factura" : "Nueva factura recibida", sub: f ? f.proveedor : op.bandeja ? "Documento: " + (op.bandeja.nombre || "sin nombre") : "Compra o gasto con su documento", icono: "factura", claseIcono: "aviso", ancho: true, pintar: (cu, pie) => {
      const c = F.c;
      // Columna del documento
      const inpA = el("input", { type: "file", accept: "application/pdf,image/*" }), inpF = el("input", { type: "file", accept: "image/*", capture: "environment" });
      const zona = el("div", { class: "zona-doc" }, [circulo("subir", "neutro"), el("p", { text: f && f.url ? "Hay un documento guardado. Si subes otro, lo sustituye." : "PDF o foto de la factura. Se lee sola y rellena los campos; después se guarda en Drive junto a la factura." }),
        el("div", { class: "botones-doc" }, [boton("Elegir archivo", "blanco medio", () => inpA.click(), "archivo"), boton("Hacer foto", "blanco medio solo-movil", () => inpF.click(), "camara"), f && f.url ? el("a", { class: "btn blanco medio", href: f.url, target: "_blank", rel: "noopener" }, [ico("ver"), "Ver el guardado"]) : null]), inpA, inpF]);
      const lectura = el("div", { class: "nota-cajon info oculto", role: "status" });
      const bReleer = boton("Leer otra vez", "mini blanco oculto", () => { const d = F.archivo || F.ultimoDoc; if (d) leerLocal(F, d.dataUrl, d.tipo); }, "actualizar");
      const bIA = boton("Leer con IA", "mini oculto", b => { const d = F.archivo || F.ultimoDoc; if (d) leerIA(F, d, b); }, "chispa");
      const preview = el("div", { class: "conta-preview oculto" });
      const colDoc = el("div", {}, [zona, el("div", { class: "conta-lectura" }, [lectura, el("div", { class: "chips" }, [bReleer, bIA])]), preview]);
      F.ui = { lectura, bReleer, bIA, preview, cu };
      const alArchivo = async file => { if (!file) return; try { F.archivo = await leerArchivo(file); pintarPreview(preview, F.archivo.tipo, F.archivo.dataUrl); if (!F.editando) leerLocal(F, F.archivo.dataUrl, F.archivo.tipo); else { bReleer.classList.remove("oculto"); bIA.classList.toggle("oculto", !(r.ia && r.ia.disponible)); } } catch (e) { P.toast(e.message, 6000); } };
      inpA.addEventListener("change", () => { alArchivo(inpA.files[0]); inpA.value = ""; }); inpF.addEventListener("change", () => { alArchivo(inpF.files[0]); inpF.value = ""; });
      ["dragenter", "dragover"].forEach(ev => zona.addEventListener(ev, e => { e.preventDefault(); zona.classList.add("sobre"); }));
      ["dragleave", "drop"].forEach(ev => zona.addEventListener(ev, e => { e.preventDefault(); zona.classList.remove("sobre"); if (ev === "drop" && e.dataTransfer.files[0]) alArchivo(e.dataTransfer.files[0]); }));
      // Columna de campos
      c.fecha = entrada("date", f ? isoCorta(f.fecha) : hoyIso()); c.num = entrada("text", f ? f.numFactura : "", { autocomplete: "off" });
      c.nif = entrada("text", f ? f.nif : "", { list: "conta-dl-nif", autocomplete: "off", autocapitalize: "characters" }); c.proveedor = entrada("text", f ? f.proveedor : "", { list: "conta-dl-nombres", autocomplete: "off" });
      c.tipo = selector((r.tiposRecibida || Object.keys(TXT_TIPO_R)).map(x => [x, etiqueta(TXT_TIPO_R, x)]), f ? f.tipo : "NACIONAL", null);
      c.categoria = selector(r.categoriasGasto || [], f ? f.categoria : "", null);
      CAMPOS_IMP.forEach(k => { c[k] = entrada("number", f && f[k] !== undefined && f[k] !== "" && !(f[k] === 0 && k !== "total") ? f[k] : "", { step: "0.01", inputmode: "decimal" }); });
      c.total.style.fontWeight = "700";
      c.estado = selector([["PENDIENTE", "Pendiente de pago"], ["PAGADA", "Pagada"]], f ? f.estado : "PENDIENTE", null);
      c.deducible = selector([["SI", "Sí"], ["NO", "No"]], f ? f.deducible || "SI" : "SI", null);
      c.notas = entrada("text", f ? f.notas : "");
      F.calc = el("div", { class: "calculo" });
      const err = el("div", { class: "nota-cajon error oculto", role: "alert" }); F.err = err;
      const colCampos = el("div", {}, [err,
        el("div", { class: "dos" }, [campo("Fecha de la factura *", c.fecha), campo("Nº de factura", c.num)]),
        el("div", { class: "dos" }, [campo("NIF del proveedor", c.nif), campo("Proveedor *", c.proveedor)]),
        el("div", { class: "dos" }, [campo("Tipo de operación", c.tipo), campo("Categoría de gasto", c.categoria)]),
        el("h3", { text: "Importes" }),
        el("div", { class: "tres" }, [campo("Base 21 %", c.base21), campo("Cuota 21 %", c.cuota21), campo("Base exenta o sin IVA", c.baseExenta)]),
        el("div", { class: "tres" }, [campo("Base 10 %", c.base10), campo("Cuota 10 %", c.cuota10), campo("% retención IRPF", c.porcRetencion)]),
        el("div", { class: "tres" }, [campo("Base 4 %", c.base4), campo("Cuota 4 %", c.cuota4), campo("Total factura *", c.total)]),
        F.calc,
        el("div", { class: "dos" }, [campo("Estado", c.estado), campo("IVA deducible", c.deducible)]),
        campo("Notas", c.notas)]);
      cu.appendChild(el("div", { class: "conta-doc-form" }, [colDoc, colCampos]));
      CAMPOS_IMP.forEach(k => c[k].addEventListener("input", () => recalcular(F, k)));
      c.tipo.addEventListener("change", () => recalcular(F, "tipo"));
      c.nif.addEventListener("change", () => autocompletarTercero(F)); c.proveedor.addEventListener("change", () => autocompletarTercero(F));
      recalcular(F);
      cajon().pie([boton("Cancelar", "secundario", () => cajon().cerrar()), boton(f ? "Guardar cambios" : "Guardar factura", "", b => guardarRecibida(F, b), "check")]);
      // Documento que viene de la bandeja
      if (op.bandeja) {
        const b = op.bandeja;
        if (b.remitente && !c.proveedor.value) { c.proveedor.value = remitenteCorto(b.remitente); autocompletarTercero(F); }
        avisoLectura(F, "Cargando el documento...", "info");
        api("contaArchivo", { archivoId: b.archivoId }).then(a => { const du = "data:" + a.tipo + ";base64," + a.base64; pintarPreview(preview, a.tipo, du); F.ultimoDoc = { dataUrl: du, tipo: a.tipo, base64: a.base64 }; leerLocal(F, du, a.tipo); }).catch(e => avisoLectura(F, "No se pudo cargar el documento (" + e.message + "). Puedes abrirlo desde la bandeja y rellenar los datos a mano.", "aviso"));
      }
    } });
  }
  function avisoLectura(F, texto, clase) { const n = F.ui.lectura; n.className = "nota-cajon " + (clase || "info"); n.textContent = texto; n.classList.toggle("oculto", !texto); }
  function marcarAuto(n) { if (!n) return; n.classList.add("auto"); n.addEventListener("input", () => n.classList.remove("auto"), { once: true }); }
  function poner(F, id, v) { const n = F.c[id]; if (!n || v === undefined || v === null || v === "") return; n.value = v; marcarAuto(n); }
  function recalcular(F, origen) {
    const c = F.c, v = id => Number(c[id].value) || 0, tipo = c.tipo.value, sinCuota = ["INTRACOMUNITARIA", "SIN_IVA"].indexOf(tipo) >= 0;
    if (origen && /^base(21|10|4)$/.test(origen)) { const t = origen.replace("base", ""); c["cuota" + t].value = sinCuota ? 0 : r2(v(origen) * Number(t) / 100); }
    if (origen === "tipo") { if (tipo === "ALQUILER" && !v("porcRetencion")) c.porcRetencion.value = 19; if (tipo === "PROFESIONAL" && !v("porcRetencion")) c.porcRetencion.value = 15; if (sinCuota) ["21", "10", "4"].forEach(t => c["cuota" + t].value = 0); }
    const base = r2(v("base21") + v("base10") + v("base4") + v("baseExenta")), cuota = sinCuota ? 0 : r2(v("cuota21") + v("cuota10") + v("cuota4")), ret = r2(base * v("porcRetencion") / 100), total = r2(base + cuota - ret);
    if (origen !== "total") c.total.value = total || "";
    const dif = r2(Math.abs((Number(c.total.value) || 0) - total));
    F.calc.className = "calculo" + (dif > 0.05 ? " mal" : "");
    F.calc.textContent = base || cuota || Number(c.total.value) ? "Base " + eur(base) + " + IVA " + eur(cuota) + (ret ? " − retención " + eur(ret) : "") + " = " + eur(total) + (dif > 0.05 ? ". El total escrito difiere en " + eur(dif) + ": revisa los importes." : "") : "";
    if (origen === "total" && base === 0 && Number(c.total.value) && !sinCuota) {
      const t = Number(c.total.value), b = r2(t / 1.21); c.base21.value = b; c.cuota21.value = r2(t - b);
      F.calc.className = "calculo"; F.calc.textContent = "Desglose calculado al 21 %: base " + eur(b) + " + IVA " + eur(t - b) + ". Corrígelo si la factura es distinta.";
    }
  }
  function autocompletarTercero(F) {
    const c = F.c, nif = c.nif.value.trim().toUpperCase().replace(/[\s\-.]/g, ""), nombre = c.proveedor.value.trim().toLowerCase();
    const t = K.terceros.find(x => (nif && String(x.nif).toUpperCase() === nif) || (nombre && String(x.nombre).toLowerCase() === nombre));
    if (!t) return;
    if (!c.nif.value) c.nif.value = t.nif || ""; if (!c.proveedor.value) c.proveedor.value = t.nombre || "";
    if (t.categoriaDefecto) c.categoria.value = t.categoriaDefecto; if (t.tipoDefecto) c.tipo.value = t.tipoDefecto; if (t.retencionDefecto) c.porcRetencion.value = t.retencionDefecto;
  }
  function aplicarLectura(F, res) {
    Object.keys(F.c).forEach(k => F.c[k].classList.remove("auto", "dudoso"));
    if (res.tipo) { F.c.tipo.value = res.tipo; recalcular(F, "tipo"); marcarAuto(F.c.tipo); }
    poner(F, "fecha", res.fecha); poner(F, "num", res.numFactura); poner(F, "nif", res.nif); poner(F, "proveedor", res.proveedor);
    if (res.categoria) { F.c.categoria.value = res.categoria; marcarAuto(F.c.categoria); }
    ["base21", "cuota21", "base10", "cuota10", "base4", "cuota4", "baseExenta", "porcRetencion"].forEach(k => poner(F, k, res[k]));
    if (res.total) { F.c.total.value = res.total; marcarAuto(F.c.total); }
    const sinDesglose = res.total && !["base21", "base10", "base4", "baseExenta"].some(k => res[k]);
    recalcular(F, sinDesglose ? "total" : undefined);
    if (sinDesglose) ["base21", "cuota21"].forEach(k => marcarAuto(F.c[k]));
    const antes = F.c.porcRetencion.value;
    autocompletarTercero(F);
    if (res.tipo && res.tipo !== "NACIONAL") { F.c.tipo.value = res.tipo; if (antes) F.c.porcRetencion.value = antes; recalcular(F); }
    if (res.notas && !F.c.notas.value) poner(F, "notas", res.notas);
    (res.dudas || []).forEach(k => (CAMPOS_DUDA[k] || []).forEach(id => { const n = F.c[id]; if (n && n.value !== "") { n.classList.remove("auto"); n.classList.add("dudoso"); n.addEventListener("input", () => n.classList.remove("dudoso"), { once: true }); } }));
  }
  async function leerLocal(F, dataUrl, tipoMime) {
    const turno = ++F.turno, ia = K.resumen && K.resumen.ia && K.resumen.ia.disponible;
    F.ui.bReleer.classList.add("oculto"); F.ui.bIA.classList.add("oculto");
    avisoLectura(F, "Leyendo el documento...", "info");
    try {
      if (!window.Extraccion) throw new Error("el lector local no está cargado");
      const res = await window.Extraccion.leer({ dataUrl: dataUrl, tipo: tipoMime, nifPropio: (S().empresa && S().empresa.cif) || "", onProgreso: t => { if (turno === F.turno) avisoLectura(F, t + "...", "info"); } });
      if (turno !== F.turno) return;
      aplicarLectura(F, res);
      const n = res.detectados.length, avisos = res.avisos.length ? " " + res.avisos.join(" ") : "";
      avisoLectura(F, (n ? "Documento leído (" + (res.metodo === "pdf" ? "texto del PDF" : "reconocimiento de la imagen") + "). Los campos en amarillo se han rellenado solos: revísalos antes de guardar." : "No se ha reconocido ningún dato en el documento. Rellénalo a mano" + (ia ? " o prueba la lectura con IA." : ".")) + avisos, n && !res.avisos.length ? "ok" : "aviso");
    } catch (e) { if (turno === F.turno) avisoLectura(F, "No se pudo leer el documento automáticamente (" + e.message + "). Rellénalo a mano" + (ia ? " o prueba la lectura con IA." : "."), "aviso"); }
    if (turno === F.turno) { F.ui.bReleer.classList.remove("oculto"); F.ui.bIA.classList.toggle("oculto", !ia); }
  }
  async function leerIA(F, doc, btn) {
    const turno = ++F.turno;
    P.ocupado(btn, true, "Leyendo con IA"); avisoLectura(F, "Leyendo el documento con IA. Cada lectura cuesta unos céntimos.", "info");
    try {
      const r = await api("contaLeerIA", { archivo: { tipo: doc.tipo, base64: doc.base64 || String(doc.dataUrl).split(",")[1] } });
      if (turno !== F.turno) return;
      const d = r.datos;
      if (!d || d.legible === false) { avisoLectura(F, "La IA no ha podido leer el documento. Rellénalo a mano.", "aviso"); return; }
      const res = { detectados: [], avisos: [], dudas: d.dudas || [] };
      ["tipo", "categoria", "fecha", "numFactura", "nif", "proveedor", "base21", "cuota21", "base10", "cuota10", "base4", "cuota4", "baseExenta", "porcRetencion", "total"].forEach(k => { if (d[k] !== null && d[k] !== undefined && d[k] !== "") { res[k] = d[k]; res.detectados.push(k); } });
      if (d.notas) res.notas = String(d.notas).slice(0, 300);
      aplicarLectura(F, res);
      if (K.resumen && K.resumen.ia && K.resumen.ia.usoMes) K.resumen.ia.usoMes.docs++;
      avisoLectura(F, "Documento leído con IA. Los campos en amarillo se han rellenado solos; revísalos antes de guardar." + (res.dudas.length ? " Los campos en naranja son dudosos para la IA: míralos con atención." : ""), res.dudas.length ? "aviso" : "ok");
    } catch (e) { if (turno === F.turno) avisoLectura(F, "La lectura con IA no está disponible (" + e.message + ").", "aviso"); }
    P.ocupado(btn, false);
  }
  async function guardarRecibida(F, btn) {
    const c = F.c; F.err.classList.add("oculto");
    const f = { id: F.editando, fecha: c.fecha.value, numFactura: c.num.value, nif: c.nif.value, proveedor: c.proveedor.value, tipo: c.tipo.value, categoria: c.categoria.value, estado: c.estado.value, deducible: c.deducible.value, notas: c.notas.value, bandejaId: F.bandejaId };
    CAMPOS_IMP.forEach(k => f[k] = c[k].value);
    if (!f.fecha || !f.proveedor.trim()) { F.err.textContent = "Faltan la fecha o el proveedor."; F.err.classList.remove("oculto"); return; }
    if (F.archivo) f.archivo = { nombre: F.archivo.nombre, tipo: F.archivo.tipo, base64: F.archivo.base64 };
    P.ocupado(btn, true, "Guardando");
    try {
      const r = await api("contaGuardarRecibida", { factura: f });
      P.toast("Factura guardada (" + eur(r.total) + ")."); cajon().cerrar();
      cargarTerceros(true).catch(() => {}); await trasCambio();
    } catch (e) { F.err.textContent = e.message; F.err.classList.remove("oculto"); F.ui.cu.scrollTop = 0; }
    P.ocupado(btn, false);
  }
  function leerArchivo(file) {
    return new Promise((ok, ko) => {
      if (/^image\//.test(file.type)) {
        const img = new Image(), url = URL.createObjectURL(file);
        img.onload = () => { const max = 1800, e = Math.min(1, max / Math.max(img.width, img.height)), cv = document.createElement("canvas"); cv.width = Math.round(img.width * e); cv.height = Math.round(img.height * e); cv.getContext("2d").drawImage(img, 0, 0, cv.width, cv.height); const du = cv.toDataURL("image/jpeg", 0.85); URL.revokeObjectURL(url); ok({ nombre: file.name.replace(/\.[^.]+$/, "") + ".jpg", tipo: "image/jpeg", base64: du.split(",")[1], dataUrl: du }); };
        img.onerror = () => ko(new Error("No se pudo leer la imagen.")); img.src = url;
      } else {
        const fr = new FileReader();
        fr.onload = () => ok({ nombre: file.name, tipo: file.type || "application/pdf", base64: String(fr.result).split(",")[1], dataUrl: fr.result });
        fr.onerror = () => ko(new Error("No se pudo leer el archivo.")); fr.readAsDataURL(file);
      }
    });
  }
  function pintarPreview(cont_, tipo, dataUrl) { cont_.innerHTML = ""; cont_.classList.remove("oculto"); cont_.appendChild(/^image\//.test(tipo) ? el("img", { src: dataUrl, alt: "Documento" }) : el("iframe", { src: dataUrl, title: "Documento" })); }

  // ---------- Facturas emitidas ----------
  async function pintarEmitidas(caja, r) {
    const f = K.f.emi, t = el("div", { class: "tarjeta sin-relleno" }), barra = el("div", { class: "barra-herramientas", style: "padding:12px 16px 0" }), cuerpo = el("div", { class: "tabla-scroll horizontal" });
    barra.appendChild(buscador(f.texto, "Buscar cliente o número", v => { f.texto = v; retraso("emi", () => cargarEmitidas(cuerpo), 400); }));
    barra.appendChild(el("span", { class: "hueco" }));
    barra.appendChild(el("span", { class: "peq", text: trimCorto(r.trimestre) + " · " + r.emitidas.n + " facturas · " + eur(r.emitidas.total) + " · IVA " + eur(r.emitidas.iva) }));
    t.appendChild(barra); t.appendChild(cuerpo); caja.appendChild(t);
    await cargarEmitidas(cuerpo);
  }
  async function cargarEmitidas(cuerpo) {
    cargandoEn(cuerpo, "Cargando facturas");
    let filas; try { filas = await listar("Emitidas", { trimestre: K.trimestre, texto: K.f.emi.texto }); } catch (e) { cuerpo.innerHTML = ""; cuerpo.appendChild(nota(e.message, "error")); return; }
    const tb = tabla(["Fecha", "Nº", "Cliente", { text: "Base", class: "num oc-m" }, { text: "IVA", class: "num oc-m" }, { text: "Total", class: "num" }, { text: "Pago", class: "oc-m" }, "Estado", ""]);
    filas.forEach(x => {
      const cobrada = x.estado === "COBRADA";
      tb.tBodies[0].appendChild(fila([{ text: fecha(x.fecha), class: "peq" }, { text: x.numFactura || "" }, el("td", { class: "ajustable" }, [el("strong", { text: x.cliente || "" }), el("div", { class: "nif", text: [x.nif, x.origen === "IMPORT" ? "importada" : ""].filter(Boolean).join(" · ") })]),
        { text: eur(x.baseTotal), class: "num oc-m" }, { text: eur(x.cuotaIVA), class: "num oc-m" }, el("td", { class: "num" }, [el("strong", { text: eur(x.total) })]), { text: etiqueta(TXT_PAGO, x.formaPago), class: "peq oc-m" },
        el("td", {}, [chip(cobrada ? "Cobrada" : "Pendiente", cobrada ? "ok" : "aviso")]),
        el("td", { class: "acciones-fila" }, [menuFila([{ texto: cobrada ? "Marcar pendiente de cobro" : "Marcar cobrada", icono: "check", fn: () => cambiarEstado("EMITIDA", x, cobrada ? "PENDIENTE" : "COBRADA") }, x.url ? { texto: "Abrir el documento", icono: "archivo", href: x.url } : null, "-", { texto: "Borrar la factura", icono: "cerrar", clase: "peligro", fn: () => borrarFactura("EMITIDA", x) }].filter(Boolean), (x.numFactura || "Factura") + " · " + (x.cliente || ""))])]));
    });
    vacia(tb.tBodies[0], 9, K.f.emi.texto ? "Ninguna factura coincide con la búsqueda." : "No hay facturas emitidas en este trimestre. Impórtalas de " + PROGRAMA + " o añade una a mano.");
    cuerpo.innerHTML = ""; cuerpo.appendChild(tb);
  }
  function abrirEmitida() {
    const r = K.resumen || {};
    cajon().abrir({ titulo: "Factura emitida a mano", sub: "Venta que no viene de " + PROGRAMA + "", icono: "euro", claseIcono: "ok", pintar: (cu, pie) => {
      const c = {};
      c.fecha = entrada("date", hoyIso()); c.num = entrada("text", ""); c.nif = entrada("text", "", { autocapitalize: "characters" }); c.cliente = entrada("text", "", { placeholder: "Cliente particular" });
      c.tipo = selector((r.tiposEmitida || Object.keys(TXT_TIPO_E)).map(x => [x, etiqueta(TXT_TIPO_E, x)]), "NACIONAL", null);
      c.base21 = entrada("number", "", { step: "0.01", inputmode: "decimal" }); c.base10 = entrada("number", "", { step: "0.01", inputmode: "decimal" }); c.baseExenta = entrada("number", "", { step: "0.01", inputmode: "decimal" }); c.total = entrada("number", "", { step: "0.01", inputmode: "decimal" }); c.total.style.fontWeight = "700";
      c.forma = selector((r.formasPago || Object.keys(TXT_PAGO)).map(x => [x, etiqueta(TXT_PAGO, x)]), "TARJETA", null);
      c.estado = selector([["COBRADA", "Cobrada"], ["PENDIENTE", "Pendiente de cobro"]], "COBRADA", null);
      const calc = el("div", { class: "calculo" }), err = el("div", { class: "nota-cajon error oculto", role: "alert" });
      const recalc = () => { const sin = ["INTRACOMUNITARIA", "EXPORTACION", "EXENTA"].indexOf(c.tipo.value) >= 0, b21 = Number(c.base21.value) || 0, b10 = Number(c.base10.value) || 0, bx = Number(c.baseExenta.value) || 0, cuota = sin ? 0 : r2(b21 * 0.21 + b10 * 0.1); const tot = r2(b21 + b10 + bx + cuota); if (!c.total.dataset.manual) c.total.value = tot || ""; calc.textContent = tot ? "Base " + eur(b21 + b10 + bx) + " + IVA " + eur(cuota) + " = " + eur(tot) : ""; };
      [c.base21, c.base10, c.baseExenta].forEach(i => i.addEventListener("input", recalc)); c.tipo.addEventListener("change", recalc);
      c.total.addEventListener("input", () => { c.total.dataset.manual = "1"; if (!Number(c.base21.value) && !Number(c.base10.value) && !Number(c.baseExenta.value) && Number(c.total.value)) { const t = Number(c.total.value), b = r2(t / 1.21); c.base21.value = b; calc.textContent = "Desglose al 21 %: base " + eur(b) + " + IVA " + eur(t - b) + "."; } });
      cu.appendChild(err);
      cu.appendChild(el("div", { class: "dos" }, [campo("Fecha *", c.fecha), campo("Nº de factura", c.num)]));
      cu.appendChild(el("div", { class: "dos" }, [campo("NIF del cliente", c.nif), campo("Cliente", c.cliente)]));
      cu.appendChild(campo("Tipo", c.tipo));
      cu.appendChild(el("h3", { text: "Importes" }));
      cu.appendChild(el("div", { class: "tres" }, [campo("Base 21 %", c.base21), campo("Base 10 %", c.base10), campo("Base exenta", c.baseExenta)]));
      cu.appendChild(campo("Total *", c.total)); cu.appendChild(calc);
      cu.appendChild(el("div", { class: "dos" }, [campo("Forma de pago", c.forma), campo("Estado", c.estado)]));
      cajon().pie([boton("Cancelar", "secundario", () => cajon().cerrar()), boton("Guardar factura", "", async b => {
        err.classList.add("oculto");
        if (!c.fecha.value || !Number(c.total.value)) { err.textContent = "Faltan la fecha o el total."; err.classList.remove("oculto"); return; }
        P.ocupado(b, true, "Guardando");
        try { await api("contaGuardarEmitida", { factura: { fecha: c.fecha.value, numFactura: c.num.value, nif: c.nif.value, cliente: c.cliente.value, tipo: c.tipo.value, base21: c.base21.value, base10: c.base10.value, baseExenta: c.baseExenta.value, total: c.total.value, formaPago: c.forma.value, estado: c.estado.value } }); P.toast("Factura emitida guardada."); cajon().cerrar(); await trasCambio(); }
        catch (e) { err.textContent = e.message; err.classList.remove("oculto"); }
        P.ocupado(b, false);
      }, "check")]);
    } });
  }

  // ---------- Importación con mapeo de columnas (Excel o CSV) ----------
  async function leerTabla(file) {
    await P.excel();
    return new Promise((ok, ko) => {
      const fr = new FileReader();
      fr.onload = () => {
        try {
          const wb = XLSX.read(fr.result, { type: "array", cellDates: false, raw: false }), hoja = wb.Sheets[wb.SheetNames[0]];
          const filas = XLSX.utils.sheet_to_json(hoja, { header: 1, defval: "", raw: false });
          const ic = filas.findIndex(x => x.filter(c => String(c).trim()).length >= 2);
          if (ic < 0) throw new Error("El archivo está vacío.");
          ok({ cabeceras: filas[ic].map((c, i) => String(c).trim() || "Columna " + (i + 1)), filas: filas.slice(ic + 1).filter(x => x.some(c => String(c).trim())) });
        } catch (e) { ko(new Error("No se pudo leer el archivo: " + e.message)); }
      };
      fr.onerror = () => ko(new Error("No se pudo leer el archivo.")); fr.readAsArrayBuffer(file);
    });
  }
  function adivinar(cabeceras, pistas) { const norm = s => String(s).toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, ""); for (const p of pistas) { const i = cabeceras.findIndex(c => norm(c).includes(p)); if (i >= 0) return i; } return -1; }
  async function enTrozos(filas, n, fn) { const res = []; for (let i = 0; i < filas.length; i += n) res.push(await fn(filas.slice(i, i + n))); return res; }
  /** Cajón genérico de importación: elegir archivo, indicar columnas (se recuerdan) e importar. */
  function abrirImportar(op) {
    cajon().abrir({ titulo: op.titulo, sub: op.sub, icono: "subir", claseIcono: "azul", pintar: (cu, pie) => {
      const inp = el("input", { type: "file", accept: ".xlsx,.xls,.csv" });
      const zona = el("div", { class: "zona-doc" }, [circulo("tabla", "neutro"), el("p", { text: op.intro }), el("div", { class: "botones-doc" }, [boton("Elegir el archivo", "medio", () => inp.click(), "archivo")]), inp]);
      const extras = el("div"); (op.extras || []).forEach(x => extras.appendChild(x));
      const paso2 = el("div", { class: "oculto" }), info = el("div", { class: "nota-cajon oculto", role: "status" });
      cu.appendChild(nota("La primera vez tendrás que indicar qué columna del archivo corresponde a cada dato. Después se recuerda. Lo ya importado no se duplica.", "info"));
      cu.appendChild(zona); cu.appendChild(extras); cu.appendChild(paso2); cu.appendChild(info);
      cajon().pie([boton("Cerrar", "secundario", () => cajon().cerrar())]);
      const alArchivo = async file => {
        if (!file) return;
        info.classList.add("oculto"); paso2.innerHTML = ""; paso2.classList.remove("oculto");
        let t; try { t = await leerTabla(file); } catch (e) { paso2.appendChild(nota(e.message, "error")); return; }
        const guardado = P.almacen.get("mapeo_" + op.clave, null), selects = {};
        paso2.appendChild(el("h3", { text: file.name + " · " + t.filas.length + " filas" }));
        paso2.appendChild(el("p", { class: "peq", text: "Indica qué columna del archivo corresponde a cada dato:" }));
        const tm = el("table", { class: "mapeo-tabla" });
        op.campos.forEach(c => {
          const sel = el("select", { "aria-label": c.etiqueta }); sel.appendChild(el("option", { value: "-1", text: "No está en el archivo" }));
          t.cabeceras.forEach((h, i) => sel.appendChild(el("option", { value: String(i), text: h + " (ej.: " + String((t.filas[0] || [])[i] || "").slice(0, 22) + ")" })));
          const idx = guardado && guardado[c.id] !== undefined && guardado[c.id] < t.cabeceras.length && t.cabeceras[guardado[c.id]] === (guardado._cab || {})[c.id] ? guardado[c.id] : adivinar(t.cabeceras, c.pistas);
          sel.value = String(idx); selects[c.id] = sel;
          tm.appendChild(el("tr", {}, [el("td", { text: c.etiqueta + (c.requerido ? " *" : "") }), el("td", {}, [sel])]));
        });
        paso2.appendChild(tm);
        cajon().pie([boton("Cancelar", "secundario", () => cajon().cerrar()), boton("Importar " + t.filas.length + " filas", "", async b => {
          const mapa = {}, cab = {};
          for (const c of op.campos) { const i = Number(selects[c.id].value); if (c.requerido && i < 0) { info.className = "nota-cajon error"; info.textContent = "Falta indicar la columna de " + c.etiqueta + "."; return; } mapa[c.id] = i; cab[c.id] = t.cabeceras[i]; }
          P.almacen.set("mapeo_" + op.clave, Object.assign({ _cab: cab }, mapa));
          const filas = t.filas.map(x => { const o = {}; op.campos.forEach(c => { if (mapa[c.id] >= 0) o[c.id] = x[mapa[c.id]]; }); return o; });
          P.ocupado(b, true, "Importando"); info.classList.add("oculto");
          try { const res = await op.alImportar(filas); info.className = "nota-cajon ok"; info.textContent = res; cajon().pie([boton("Cerrar", "", async () => { cajon().cerrar(); await trasCambio(); })]); }
          catch (e) { info.className = "nota-cajon error"; info.textContent = e.message; P.ocupado(b, false); }
        }, "check")]);
      };
      inp.addEventListener("change", () => { alArchivo(inp.files[0]); inp.value = ""; });
      ["dragenter", "dragover"].forEach(ev => zona.addEventListener(ev, e => { e.preventDefault(); zona.classList.add("sobre"); }));
      ["dragleave", "drop"].forEach(ev => zona.addEventListener(ev, e => { e.preventDefault(); zona.classList.remove("sobre"); if (ev === "drop" && e.dataTransfer.files[0]) alArchivo(e.dataTransfer.files[0]); }));
    } });
  }
  function abrirImportarEmitidas() {
    const iva = selector([["21", "21 %"], ["10", "10 %"], ["0", "0 % (exentas)"]], "21", null);
    abrirImportar({ titulo: (PROGRAMA === "Servibikes" ? "Importar ventas de Servibikes" : "Importar ventas"), sub: "Facturas y tickets en Excel o CSV", clave: "servibikes", intro: "Exporta las facturas o tickets desde " + PROGRAMA + " (Excel o CSV) y súbelos aquí.",
      extras: [campo("IVA por defecto si el archivo no trae el desglose", iva)],
      campos: [{ id: "fecha", etiqueta: "Fecha", requerido: true, pistas: ["fecha", "date"] }, { id: "numFactura", etiqueta: "Nº factura o ticket", requerido: true, pistas: ["numero", "núm", "nº", "factura", "ticket", "num"] },
        { id: "cliente", etiqueta: "Cliente", pistas: ["cliente", "nombre"] }, { id: "nif", etiqueta: "NIF del cliente", pistas: ["nif", "cif", "dni"] },
        { id: "base21", etiqueta: "Base imponible 21 %", pistas: ["base 21", "base21", "base imponible", "base"] }, { id: "cuota21", etiqueta: "Cuota IVA 21 %", pistas: ["cuota 21", "iva 21", "cuota", "iva"] },
        { id: "base10", etiqueta: "Base 10 %", pistas: ["base 10", "base10"] }, { id: "cuota10", etiqueta: "Cuota 10 %", pistas: ["cuota 10", "iva 10"] }, { id: "baseExenta", etiqueta: "Base exenta", pistas: ["exent"] },
        { id: "total", etiqueta: "Total", requerido: true, pistas: ["total", "importe"] }, { id: "formaPago", etiqueta: "Forma de pago", pistas: ["forma", "pago", "medio"] }],
      alImportar: async filas => {
        const res = await enTrozos(filas, 300, t => api("contaImportarEmitidas", { filas: t, ivaPorDefecto: Number(iva.value) }));
        const tot = res.reduce((a, x) => ({ importadas: a.importadas + x.importadas, duplicadas: a.duplicadas + x.duplicadas, errores: a.errores.concat(x.errores || []) }), { importadas: 0, duplicadas: 0, errores: [] });
        return "Importadas " + tot.importadas + " facturas. Repetidas ignoradas: " + tot.duplicadas + "." + (tot.errores.length ? " Errores: " + tot.errores.join(" ") : "");
      } });
  }
  // Con el programa de tienda llevando el banco, aquí solo se sube el archivo: lo lee y lo cuadra él, y lo que falte se revisa allí.
  const esDeCaja = m => /^C\d+$/.test(String(m.id || ""));
  async function bancoCaja() { try { return await api("contaBancoEstado"); } catch (e) { if (/no conocida|desconocida|no existe|no está en la demostración/i.test(e.message)) return { caja: false }; throw e; } }
  function enlaceCaja(url, texto) { return url ? el("a", { class: "btn medio secundario", href: url, target: "_blank", rel: "noopener", text: texto || "Abrir la caja" }) : null; }
  async function abrirImportarBanco() {
    let est; try { est = await bancoCaja(); } catch (e) { P.toast(e.message, 6000); return; }
    if (est.caja) abrirSubirBanco(est); else abrirImportarAMano();
  }
  function abrirSubirBanco(est) {
    cajon().abrir({ titulo: "Subir movimientos del banco", sub: "Excel (.xlsx), CSV o Norma 43", icono: "subir", claseIcono: "azul", pintar: cu => {
      const NUEVA = "+", sel = selector((est.cuentas || []).map(c => [String(c.id), c.nombre]).concat([[NUEVA, "Otra cuenta (nueva)"]]), est.cuentas && est.cuentas.length === 1 ? String(est.cuentas[0].id) : est.cuentas && est.cuentas.length ? "" : NUEVA, est.cuentas && est.cuentas.length > 1 ? "Elige la cuenta" : null);
      const nombre = entrada("text", "", { maxlength: 60, placeholder: "Por ejemplo, Cuenta principal" }), cn = campo("Nombre de la cuenta nueva", nombre), inp = el("input", { type: "file", accept: ".xlsx,.csv,.txt,.n43,.q43,.aeb,.xls" }), info = el("div", { class: "nota-cajon oculto", role: "status" });
      const ver = () => cn.classList.toggle("oculto", sel.value !== NUEVA); sel.addEventListener("change", ver); ver();
      const di = (clase, texto) => { info.className = "nota-cajon " + clase; info.textContent = texto; };
      cu.appendChild(nota("Súbelo tal como lo descargas del banco, aquí o en la caja: solo una vez. La caja lo lee, lo cuadra y en unos minutos se ve en los dos sitios. Lo que ya estaba no se repite.", "info"));
      cu.appendChild(campo("Cuenta del banco", sel)); cu.appendChild(cn);
      const elegir = boton("Elegir el archivo", "medio", () => inp.click(), "archivo"), zona = el("div", { class: "zona-doc" }, [circulo("tabla", "neutro"), el("p", { text: "Archivo de movimientos" }), el("div", { class: "botones-doc" }, [elegir]), inp]); cu.appendChild(zona); cu.appendChild(info);
      if ((est.archivos || []).length) cu.appendChild(el("div", {}, [el("h3", { text: "Últimos archivos subidos aquí" }), el("ul", { class: "lista-simple" }, est.archivos.map(a => el("li", {}, [el("span", { text: a.nombre + " · " + fecha(a.fecha) }), el("span", { class: "peq", text: a.estado === "PENDIENTE" ? "Esperando a la caja" : a.texto })])))]));
      cajon().pie([boton("Cerrar", "secundario", () => cajon().cerrar())]);
      const esperar = async id => {
        const hasta = Date.now() + 5 * 60000;
        while (Date.now() < hasta) {
          await new Promise(x => setTimeout(x, 10000)); if (!info.isConnected) return;
          let a; try { a = ((await bancoCaja()).archivos || []).find(x => x.id === id); } catch (e) { continue; }
          if (a && a.estado !== "PENDIENTE") { di(a.estado === "LEIDO" ? "ok" : "error", a.texto); if (a.estado === "LEIDO") cajon().pie([boton("Ver los movimientos", "", async () => { cajon().cerrar(); await trasCambio(); })]); elegir.disabled = false; return; }
        }
        di("aviso", "La caja todavía no lo ha leído. El archivo queda guardado y se leerá solo en cuanto se conecte: no hace falta subirlo otra vez."); elegir.disabled = false;
      };
      const subir = async file => {
        if (!file || elegir.disabled) return; if (!sel.value) { di("error", "Elige la cuenta del banco."); return; } if (sel.value === NUEVA && !nombre.value.trim()) { di("error", "Escribe un nombre para la cuenta."); nombre.focus(); return; }
        if (file.size > 8 * 1024 * 1024) { di("error", "El archivo supera 8 MB. Descarga menos meses."); return; } elegir.disabled = true; di("info", "Subiendo " + file.name);
        try { const a = await leerArchivo(file), r = await api("contaBancoSubir", { archivo: { nombre: file.name, base64: a.base64 }, cuenta: sel.value === NUEVA ? "" : Number(sel.value), cuentaNueva: sel.value === NUEVA ? nombre.value.trim() : "" }); di("info", "Subido. La caja lo lee en un par de minutos; puedes cerrar esta ventana."); esperar(r.id); }
        catch (e) { di("error", e.message); elegir.disabled = false; }
      };
      inp.addEventListener("change", () => { subir(inp.files[0]); inp.value = ""; });
      ["dragenter", "dragover"].forEach(ev => zona.addEventListener(ev, e => { e.preventDefault(); zona.classList.add("sobre"); }));
      ["dragleave", "drop"].forEach(ev => zona.addEventListener(ev, e => { e.preventDefault(); zona.classList.remove("sobre"); if (ev === "drop") subir(e.dataTransfer.files[0]); }));
    } });
  }
  function abrirImportarAMano() {
    abrirImportar({ titulo: "Importar extracto bancario", sub: "Movimientos en Excel o CSV", clave: "bbva", intro: "Descarga los movimientos de la cuenta en Excel o CSV y súbelos aquí. Los que ya estén se ignoran y los que encajen con una factura se concilian solos.",
      campos: [{ id: "fecha", etiqueta: "Fecha", requerido: true, pistas: ["fecha operac", "f. operac", "fecha", "date"] }, { id: "fechaValor", etiqueta: "Fecha valor", pistas: ["valor"] },
        { id: "concepto", etiqueta: "Concepto", requerido: true, pistas: ["concepto", "descripcion", "observaciones", "movimiento"] }, { id: "importe", etiqueta: "Importe", requerido: true, pistas: ["importe", "cantidad", "amount"] }, { id: "saldo", etiqueta: "Saldo", pistas: ["saldo", "disponible", "balance"] }],
      alImportar: async filas => {
        const res = await enTrozos(filas, 400, t => api("contaImportarBanco", { filas: t }));
        const tot = res.reduce((a, x) => ({ importados: a.importados + x.importados, duplicados: a.duplicados + x.duplicados, auto: a.auto + (x.casadosAutomaticamente || 0), errores: a.errores.concat(x.errores || []) }), { importados: 0, duplicados: 0, auto: 0, errores: [] });
        return "Importados " + tot.importados + " movimientos (" + tot.duplicados + " repetidos ignorados). Conciliados automáticamente con facturas: " + tot.auto + "." + (tot.errores.length ? " Errores: " + tot.errores.join(" ") : "");
      } });
  }

  // ---------- Banco ----------
  async function pintarBanco(caja, r) {
    const f = K.f.ban, t = el("div", { class: "tarjeta sin-relleno" }), barra = el("div", { class: "barra-herramientas", style: "padding:12px 16px 0" }), cuerpo = el("div", { class: "tabla-scroll horizontal" });
    barra.appendChild(chips([["SIN_CASAR", "Sin conciliar"], ["CASADO", "Casados con factura"], ["SIN_FACTURA", "Clasificados sin factura"], ["", "Todos"]], f.estado, v => { f.estado = v; pintarBanco(caja, r); }));
    barra.appendChild(buscador(f.texto, "Buscar concepto", v => { f.texto = v; retraso("ban", () => cargarBanco(cuerpo), 400); }));
    barra.appendChild(el("span", { class: "hueco" }));
    barra.appendChild(el("span", { class: "peq", text: trimCorto(r.trimestre) + " · " + r.banco.n + " movimientos" + (r.banco.ultimaFecha ? " · último " + fecha(r.banco.ultimaFecha) : "") }));
    t.appendChild(barra); t.appendChild(cuerpo); caja.innerHTML = ""; caja.appendChild(t);
    await cargarBanco(cuerpo);
  }
  async function cargarBanco(cuerpo) {
    cargandoEn(cuerpo, "Cargando movimientos");
    const f = K.f.ban;
    let filas; try { filas = await listar("Banco", { trimestre: K.trimestre, estado: f.estado, texto: f.texto }); } catch (e) { cuerpo.innerHTML = ""; cuerpo.appendChild(nota(e.message, "error")); return; }
    const tb = tabla(["Fecha", "Concepto", { text: "Importe", class: "num" }, { text: "Saldo", class: "num oc-m" }, "Estado", ""]);
    filas.forEach(m => {
      const estado = m.estado === "CASADO" ? chip("Conciliado", "ok", m.docIds ? "Facturas: " + m.docIds : null) : m.estado === "SIN_FACTURA" ? chip(m.categoria || "Sin factura", "neutro") : chip("Sin conciliar", "aviso");
      const acc = esDeCaja(m) ? (m.estado === "SIN_CASAR" ? [boton("Ver", "mini", () => abrirConciliar(m), "ver")] : []) : m.estado === "SIN_CASAR" ? [boton("Conciliar", "mini", () => abrirConciliar(m), "check")] : [menuFila([{ texto: "Deshacer la conciliación", icono: "actualizar", fn: () => descasar(m) }], m.concepto)];
      tb.tBodies[0].appendChild(fila([{ text: fecha(m.fecha), class: "peq" }, el("td", { class: "ajustable" }, [el("div", { text: m.concepto || "" }), m.nota ? el("div", { class: "nif", text: m.nota }) : null]), { text: eur(m.importe), class: "num " + (m.importe < 0 ? "neg" : "pos") }, { text: m.saldo === "" || m.saldo === undefined ? "" : eur(m.saldo), class: "num peq oc-m" }, el("td", {}, [estado]), el("td", { class: "acciones-fila" }, acc)]));
    });
    vacia(tb.tBodies[0], 6, f.estado === "SIN_CASAR" && !f.texto ? "No hay movimientos sin conciliar en este trimestre." : "No hay movimientos con ese filtro.");
    cuerpo.innerHTML = ""; cuerpo.appendChild(tb);
  }
  function resumenMovimiento(m) { return el("dl", { class: "mov-resumen" }, [el("dt", { text: "Importe" }), el("dd", { class: "importe " + (m.importe < 0 ? "num neg" : "num pos"), text: eur(m.importe) }), el("dt", { text: "Fecha" }), el("dd", { text: fecha(m.fecha) }), el("dt", { text: "Concepto" }), el("dd", { text: m.concepto || "" })]); }
  async function abrirConciliar(m) {
    if (esDeCaja(m)) {
      let url = ""; try { url = (await bancoCaja()).url || ""; } catch (e) {}
      cajon().abrir({ titulo: "Movimiento por revisar", sub: eur(m.importe) + " · " + fecha(m.fecha), icono: "banco", claseIcono: "azul", pintar: cu => { cu.appendChild(resumenMovimiento(m)); if (m.nota) cu.appendChild(el("p", { class: "peq", text: m.nota })); cu.appendChild(nota("Se cuadra en la caja, en Compras › Banco, donde están las propuestas. Aquí se verá el resultado en unos minutos.", "info")); cajon().pie([boton("Cerrar", "secundario", () => cajon().cerrar()), enlaceCaja(url)].filter(Boolean)); } });
      return;
    }
    cajon().abrir({ titulo: "Conciliar movimiento", sub: eur(m.importe) + " · " + fecha(m.fecha), icono: "banco", claseIcono: "azul", pestanas: [
      { id: "casar", texto: m.importe < 0 ? "Casar con factura recibida" : "Casar con factura emitida", pintar: async (cu, pie) => {
        cu.appendChild(resumenMovimiento(m));
        const caja = el("div"); cu.appendChild(caja); cargandoEn(caja, "Buscando facturas que encajen");
        cajon().pie([boton("Cancelar", "secundario", () => cajon().cerrar())]);
        let r; try { r = await api("contaSugerencias", { movimientoId: m.id }); } catch (e) { caja.innerHTML = ""; caja.appendChild(nota(e.message, "error")); return; }
        caja.innerHTML = "";
        const marcadas = new Set(), ul = el("ul", { class: "sugerencias-casar" });
        if (!r.sugerencias.length) caja.appendChild(nota("No hay facturas pendientes que encajen con este movimiento. Registra primero la factura o, si no la tiene (nómina, impuestos, comisión), clasifícalo en la pestaña «Sin factura».", "aviso"));
        else caja.appendChild(el("p", { class: "peq", text: "Marca la factura o facturas que paga este movimiento. Las mejores coincidencias van primero." }));
        r.sugerencias.forEach((s, i) => {
          const chk = el("input", { type: "checkbox" }); chk.addEventListener("change", () => s.id.split(",").forEach(id => chk.checked ? marcadas.add(id) : marcadas.delete(id)));
          if (i === 0 && s.puntos >= 60) { chk.checked = true; s.id.split(",").forEach(id => marcadas.add(id)); }
          ul.appendChild(el("li", {}, [el("label", { class: s.puntos >= 85 ? "alta" : "" }, [chk, el("div", {}, [el("strong", { text: s.nombre + " · " + s.numFactura + " · " + eur(s.total) }), el("span", { class: "peq", text: fecha(s.fecha) + " · " + (s.motivos || []).join(", ") })])])]));
        });
        caja.appendChild(ul);
        const forzar = el("input", { type: "checkbox" });
        if (r.sugerencias.length) caja.appendChild(el("label", { class: "chk", style: "margin-top:10px" }, [forzar, " Casar aunque el importe no cuadre (pago parcial o con comisión)"]));
        cajon().pie([boton("Cancelar", "secundario", () => cajon().cerrar()), r.sugerencias.length ? boton("Casar", "", async b => {
          if (!marcadas.size) { P.toast("Marca al menos una factura."); return; }
          await llamar(b, "contaCasar", { movimientoId: m.id, docTipo: m.importe < 0 ? "RECIBIDA" : "EMITIDA", docIds: Array.from(marcadas), forzar: forzar.checked }, async res => { P.toast("Movimiento conciliado con " + res.casadas + " factura" + (res.casadas === 1 ? "" : "s") + "."); cajon().cerrar(); await trasCambio(); });
        }, "check") : boton("Ir a «Sin factura»", "", () => cajon().pestana("clasificar"))]);
      } },
      { id: "clasificar", texto: "Sin factura", pintar: (cu, pie) => {
        cu.appendChild(resumenMovimiento(m));
        cu.appendChild(nota("Para movimientos que no tienen factura: nómina, Seguridad Social, impuestos, comisiones, ingresos del TPV, traspasos.", "info"));
        const sel = selector((K.resumen && K.resumen.categoriasBanco) || [], "", null), nt = entrada("text", "", { placeholder: "Opcional" }), sim = el("input", { type: "checkbox" }); sim.checked = true;
        cu.appendChild(campo("Categoría", sel)); cu.appendChild(campo("Nota", nt));
        cu.appendChild(el("label", { class: "chk" }, [sim, " Aplicar también a los movimientos pendientes con el mismo concepto"]));
        cajon().pie([boton("Cancelar", "secundario", () => cajon().cerrar()), boton("Guardar", "", async b => {
          await llamar(b, "contaClasificarMovimiento", { movimientoId: m.id, categoria: sel.value, nota: nt.value, aplicarSimilares: sim.checked }, async res => { P.toast("Movimiento clasificado" + (res.similares ? " (y " + res.similares + " similares)" : "") + "."); cajon().cerrar(); await trasCambio(); });
        }, "check")]);
      } }
    ] });
  }
  async function descasar(m) {
    if (!await dialogo().confirmar("Deshacer la conciliación", "El movimiento de " + eur(m.importe) + " volverá a quedar sin conciliar y sus facturas, pendientes.", { ok: "Deshacer" })) return;
    await llamar(null, "contaDescasar", { movimientoId: m.id }, async () => { P.toast("Conciliación deshecha."); await trasCambio(); });
  }

  // ---------- Bandeja ----------
  async function pintarBandeja(caja, r) {
    const inp = el("input", { type: "file", id: "conta-subir-bandeja", accept: "application/pdf,image/*", multiple: true, class: "oculto" });
    inp.addEventListener("change", () => { if (inp.files.length) subirABandeja(Array.from(inp.files)); inp.value = ""; });
    caja.appendChild(inp);
    caja.appendChild(el("div", { class: "tarjeta" }, [el("div", { class: "cab-tarjeta" }, [el("h2", {}, ["Cómo llegan los documentos", ayuda("El servidor revisa el correo cada cierto tiempo y trae los adjuntos de los mensajes con esa etiqueta. También puedes subir fotos o PDF desde el móvil con el botón de arriba.")])]),
      el("p", { class: "peq", style: "margin:0", text: "Los adjuntos de los correos con la etiqueta de Gmail «" + (r.etiquetaGmail || "sin configurar") + "» y los archivos que subas aparecen aquí. Desde cada uno se registra la factura con el documento ya adjunto." })]));
    const t = el("div", { class: "tarjeta sin-relleno" }), cuerpo = el("div", { class: "tabla-scroll horizontal" }); t.appendChild(cuerpo); caja.appendChild(t);
    cargandoEn(cuerpo, "Cargando la bandeja");
    let filas; try { filas = await listar("Bandeja", { estado: "PENDIENTE" }); } catch (e) { cuerpo.innerHTML = ""; cuerpo.appendChild(nota(e.message, "error")); return; }
    const tb = tabla(["Fecha", "Origen", "Documento", ""]);
    filas.forEach(b => tb.tBodies[0].appendChild(fila([{ text: fecha(b.fecha), class: "peq" }, el("td", { class: "ajustable" }, [chip(b.origen === "EMAIL" ? "Correo" : "Subido", b.origen === "EMAIL" ? "azul" : "neutro"), el("div", { class: "nif", text: [b.origen === "EMAIL" ? remitenteCorto(b.remitente) : "", b.asunto].filter(Boolean).join(" · ") })]),
      el("td", { class: "ajustable" }, [b.url ? el("a", { href: b.url, target: "_blank", rel: "noopener", text: b.nombre || "Ver documento" }) : el("span", { text: b.nombre || "" })]),
      el("td", { class: "acciones-fila" }, [boton("Registrar factura", "mini", () => abrirRecibida(null, { bandeja: b }), "factura"), menuFila([b.url ? { texto: "Abrir el documento", icono: "archivo", href: b.url } : null, { texto: "Descartar", icono: "cerrar", clase: "peligro", fn: () => descartar(b) }].filter(Boolean), b.nombre || "Documento")])])));
    vacia(tb.tBodies[0], 4, "No hay documentos pendientes en la bandeja.");
    cuerpo.innerHTML = ""; cuerpo.appendChild(tb);
  }
  async function descartar(b) {
    if (!await dialogo().confirmar("Descartar el documento", "«" + (b.nombre || "Documento") + "» dejará de aparecer en la bandeja. El archivo se conserva en Drive.", { ok: "Descartar", peligro: true })) return;
    await llamar(null, "contaBandejaDescartar", { id: b.id }, async () => { P.toast("Documento descartado."); await trasCambio(); });
  }
  async function subirABandeja(files) {
    let n = 0;
    P.toast("Subiendo " + files.length + " documento" + (files.length === 1 ? "" : "s") + "...", 4000);
    for (const f of files) { try { const a = await leerArchivo(f); await api("contaSubirBandeja", { archivo: { nombre: a.nombre, tipo: a.tipo, base64: a.base64 }, nombre: f.name }); n++; } catch (e) { P.toast(e.message, 6000); } }
    P.toast(n + " documento" + (n === 1 ? "" : "s") + " en la bandeja."); await trasCambio();
  }
  async function revisarCorreo(btn) {
    await llamar(btn, "contaBandejaRevisarCorreo", {}, async r => { P.toast(r.nuevas ? r.nuevas + " documento" + (r.nuevas === 1 ? " nuevo" : "s nuevos") + " desde el correo." : "No hay documentos nuevos en el correo."); await trasCambio(); });
  }

  // ---------- Impuestos y gestoría ----------
  async function pintarImpuestos(caja, r) {
    const cuerpo = el("div"); caja.appendChild(cuerpo); cargandoEn(cuerpo, "Calculando los modelos del trimestre");
    let x; try { x = K.impuestos[K.trimestre] || (K.impuestos[K.trimestre] = await api("contaImpuestos", { trimestre: K.trimestre })); } catch (e) { cuerpo.innerHTML = ""; cuerpo.appendChild(nota(e.message, "error")); return; }
    cuerpo.innerHTML = "";
    const p = x.pendientes || {}, avisos = [];
    if (p.recibidasSinArchivo) avisos.push(p.recibidasSinArchivo + " factura" + (p.recibidasSinArchivo === 1 ? " recibida" : "s recibidas") + " sin documento adjunto");
    if (p.recibidasSinNif) avisos.push(p.recibidasSinNif + " sin NIF (no entran en el 347)");
    if (p.bancoSinCasar) avisos.push(p.bancoSinCasar + " movimiento" + (p.bancoSinCasar === 1 ? "" : "s") + " del banco sin conciliar");
    if (avisos.length) cuerpo.appendChild(el("div", { class: "tarjeta", style: "border-left:5px solid var(--aviso)" }, [el("div", { class: "cab-tarjeta" }, [el("h2", {}, [circulo("aviso", "aviso"), "Antes de enviar a la gestoría, revisa"])]), el("ul", { class: "lista-simple" }, avisos.map(a => el("li", { text: a })))]));
    const linea = (a, b) => el("li", {}, [el("span", { text: a }), el("strong", { class: "num", text: typeof b === "number" ? eur(b) : b })]);
    const modelo = (titulo, sub, icono, cifra, cifraTexto, cifraClase, lineas, detalle, destacado) => el("div", { class: "modelo" + (destacado ? " destacado" : "") }, [el("div", { class: "cab-informe" }, [circulo(icono, destacado ? "aviso" : "neutro"), el("h3", {}, [titulo, el("small", { text: sub })])]), el("div", { class: "cifra " + (cifraClase || "") }, [cifra, el("small", { text: cifraTexto })]), lineas && lineas.length ? el("ul", { class: "lista-simple" }, lineas) : null, detalle && detalle.length ? el("details", {}, [el("summary", { text: "Ver el detalle" }), el("ul", { class: "lista-simple" }, detalle)]) : null]);
    const d = x.m303.devengado, de = x.m303.deducible, res303 = Number(x.m303.resultado || 0);
    const rej = el("div", { class: "modelos" });
    rej.appendChild(modelo("Modelo 303", "IVA del trimestre · " + x.nEmitidas + " emitidas, " + x.nRecibidas + " recibidas", "porcentaje", eur(Math.abs(res303)), res303 >= 0 ? "resultado a ingresar" : "resultado a compensar o devolver", res303 >= 0 ? "pos" : "neg",
      [linea("IVA devengado (ventas)", d.total), linea("IVA deducible (compras)", de.total)],
      [linea("Ventas base 21 % / cuota", eur(d.base21) + " / " + eur(d.cuota21)), linea("Ventas base 10 % / cuota", eur(d.base10) + " / " + eur(d.cuota10)), linea("Ventas base 4 % / cuota", eur(d.base4) + " / " + eur(d.cuota4)), linea("Intracomunitarias base / cuota", eur(d.baseAic) + " / " + eur(d.cuotaAic)), linea("Compras interiores base / cuota", eur(de.baseInterior) + " / " + eur(de.cuotaInterior)), linea("Intracomunitarias deducible", de.cuotaAic), linea("Importaciones deducible", de.cuotaImportacion), x.m303.ventasExentas ? linea("Ventas exentas o fuera de España", x.m303.ventasExentas) : null].filter(Boolean), true));
    rej.appendChild(modelo("Modelo 115", "Retenciones del alquiler", "centro", eur(x.m115.retencion), "retención a ingresar", "", [linea("Perceptores", String(x.m115.perceptores.length)), linea("Base", x.m115.base)], x.m115.perceptores.map(q => linea(q.nombre + " (" + q.nif + ")", q.retencion))));
    rej.appendChild(modelo("Modelo 111", "Retenciones a profesionales", "usuario", eur(x.m111.retencion), x.m111.perceptores.length ? "retención a ingresar" : "sin retenciones este trimestre", "", [linea("Perceptores", String(x.m111.perceptores.length)), linea("Base", x.m111.base)], x.m111.perceptores.map(q => linea(q.nombre + " (" + q.nif + ")", q.retencion))));
    rej.appendChild(modelo("Modelo 349", "Operaciones intracomunitarias", "intercambio", String(x.m349.adquisiciones.length + (x.m349.entregas || []).length), "operaciones con la UE", "", x.m349.adquisiciones.length || (x.m349.entregas || []).length ? null : [el("li", { class: "peq", text: "Sin operaciones intracomunitarias este trimestre." })], x.m349.adquisiciones.map(q => linea("Adquisición · " + q.nombre + " (" + q.nif + ")", q.base)).concat((x.m349.entregas || []).map(q => linea("Entrega · " + q.nombre + " (" + q.nif + ")", q.base)))));
    rej.appendChild(modelo("Modelo 347", "Acumulado anual por tercero, más de " + eur(x.umbral347), "personas", String(x.m347.length), x.m347.length ? "terceros superan el umbral" : "nadie supera el umbral por ahora", "", null, x.m347.map(q => linea(q.clave + " · " + q.nombre + " (" + q.nif + ")", eur(q.total) + " (" + [q.T1, q.T2, q.T3, q.T4].map(eur).join(" / ") + ")"))));
    cuerpo.appendChild(rej);
    cuerpo.appendChild(el("div", { class: "conta-rejilla" }, [
      el("div", { class: "tarjeta" }, [el("div", { class: "cab-tarjeta" }, [el("h2", { text: "Próximos plazos" })]), listaPlazos(r.plazos)]),
      el("div", { class: "tarjeta" }, [el("div", { class: "cab-tarjeta" }, [el("h2", { text: "Paquete para " + ((S().empresa && S().empresa.gestoria) || r.gestoria || "la gestoría") })]),
        el("p", { class: "peq", text: "Genera el Excel del trimestre con las facturas recibidas y emitidas, el banco y el resumen de los modelos, con enlace a cada documento. El envío por correo a la gestoría es manual: solo con el visto bueno de la dirección." }),
        el("div", { class: "chips", style: "margin-top:10px" }, [boton("Generar paquete para la gestoría", "medio", () => abrirPaquete(), "paquete")])])]));
  }
  function abrirPaquete() {
    const r = K.resumen || {}, x = K.impuestos[K.trimestre];
    cajon().abrir({ titulo: "Paquete para la gestoría", sub: trimLargo(K.trimestre).replace(/^./, c => c.toUpperCase()), icono: "paquete", claseIcono: "aviso", pintar: (cu, pie) => {
      cu.appendChild(el("dl", { class: "mov-resumen" }, [el("dt", { text: "Trimestre" }), el("dd", { text: trimCorto(K.trimestre) }), el("dt", { text: "Facturas recibidas" }), el("dd", { text: String(x ? x.nRecibidas : r.recibidas.n) }), el("dt", { text: "Facturas emitidas" }), el("dd", { text: String(x ? x.nEmitidas : r.emitidas.n) }), x ? el("dt", { text: "Resultado 303" }) : null, x ? el("dd", { text: eur(x.m303.resultado) }) : null].filter(Boolean)));
      cu.appendChild(el("p", { class: "peq", text: "Se crea una hoja de cálculo y un Excel en la carpeta de Drive del trimestre con el resumen de modelos, las facturas (con enlace a cada documento) y los movimientos del banco." }));
      const nomina = el("input", { type: "checkbox" });
      cu.appendChild(el("label", { class: "chk bloque" }, [nomina, el("span", {}, ["Incluir las incidencias de nómina del trimestre", el("span", { class: "peq", text: "Desmarcado por defecto. Añade una pestaña por mes con horas, ausencias y avisos de cada persona." })])]));
      const enviar = el("input", { type: "checkbox" });
      cu.appendChild(el("label", { class: "chk bloque" }, [enviar, el("span", {}, ["Enviar por correo a la gestoría y a administración", el("span", { class: "peq", text: "Desmarcado por defecto. Si lo marcas, la gestoría recibe el Excel y acceso a la carpeta de documentos." })])]));
      cu.appendChild(nota("El envío a la gestoría se hace solo con el visto bueno de la dirección. Si no lo tienes, genera el paquete sin enviarlo: queda en Drive para revisarlo.", "aviso"));
      const res = el("div", { class: "oculto" }); cu.appendChild(res);
      cajon().pie([boton("Cancelar", "secundario", () => cajon().cerrar()), boton("Generar el paquete", "", async b => {
        if (enviar.checked && !await dialogo().confirmar("Enviar a la gestoría", "El paquete del " + trimLargo(K.trimestre) + " se enviará por correo a la gestoría y a administración. Confirma que tienes el visto bueno de la dirección.", { ok: "Sí, enviar" })) return;
        await llamar(b, "contaPaquete", { trimestre: K.trimestre, enviar: enviar.checked, confirmo: enviar.checked, incluirNomina: nomina.checked }, rr => {
          res.innerHTML = ""; res.classList.remove("oculto");
          res.appendChild(nota(rr.enviadoA ? "Paquete generado y enviado a: " + rr.enviadoA : "Paquete generado. No se ha enviado por correo.", "ok"));
          res.appendChild(el("div", { class: "chips" }, [rr.excelUrl ? el("a", { class: "btn blanco medio", href: rr.excelUrl, target: "_blank", rel: "noopener" }, [ico("descargar"), "Descargar el Excel"]) : null, el("a", { class: "btn blanco medio", href: rr.hojaUrl, target: "_blank", rel: "noopener" }, [ico("tabla"), "Hoja en línea"]), el("a", { class: "btn blanco medio", href: rr.carpetaUrl, target: "_blank", rel: "noopener" }, [ico("archivo"), "Carpeta en Drive"])].filter(Boolean)));
          cajon().pie([boton("Cerrar", "", () => cajon().cerrar())]);
        }, { timeoutMs: 300000 });
      }, "paquete")]);
    } });
  }

  // ---------- Proveedores y clientes ----------
  async function pintarTerceros(caja, r) {
    const f = K.f.ter, t = el("div", { class: "tarjeta sin-relleno" }), barra = el("div", { class: "barra-herramientas", style: "padding:12px 16px 0" }), cuerpo = el("div", { class: "tabla-scroll horizontal" });
    const repintarTabla = () => pintarTablaTerceros(cuerpo);
    barra.appendChild(buscador(f.texto, "Buscar nombre, NIF o alias", v => { f.texto = v; retraso("ter", repintarTabla, 200); }));
    barra.appendChild(chips([["", "Todos"], ["PROVEEDOR", "Proveedores"], ["CLIENTE", "Clientes"]], f.tipo, v => { f.tipo = v; repintarTabla(); }));
    t.appendChild(barra); t.appendChild(cuerpo); caja.appendChild(t);
    caja.appendChild(el("p", { class: "peq", style: "margin-top:12px", text: "El alias ayuda a conciliar el banco: escribe las palabras que aparecen en el concepto del movimiento, separadas por comas. La categoría, el tipo de operación y la retención se rellenan solos en las facturas nuevas de ese proveedor." }));
    cargandoEn(cuerpo, "Cargando");
    try { await cargarTerceros(true); } catch (e) { cuerpo.innerHTML = ""; cuerpo.appendChild(nota(e.message, "error")); return; }
    repintarTabla();
  }
  function pintarTablaTerceros(cuerpo) {
    const f = K.f.ter, q = f.texto.trim().toLowerCase();
    const lista = K.terceros.filter(x => (!f.tipo || x.tipo === f.tipo || x.tipo === "AMBOS") && (!q || [x.nombre, x.nif, x.alias].some(v => String(v || "").toLowerCase().indexOf(q) >= 0))).sort((a, b) => String(a.nombre).localeCompare(String(b.nombre)));
    const tb = tabla(["Nombre", "Tipo", { text: "Alias para el banco", class: "oc-m" }, { text: "Categoría por defecto", class: "oc-m" }, { text: "Operación", class: "oc-m" }, { text: "% ret.", class: "num oc-m" }, ""]);
    lista.forEach(x => {
      const tr = fila([el("td", { class: "ajustable" }, [el("strong", { text: x.nombre || "" }), el("div", { class: "nif", text: [x.nif, x.pais && x.pais !== "ES" ? x.pais : ""].filter(Boolean).join(" · ") })]), el("td", {}, [chip(etiqueta(TXT_TERCERO, x.tipo), x.tipo === "CLIENTE" ? "ok" : x.tipo === "AMBOS" ? "azul" : "neutro")]), { text: x.alias || "", class: "peq oc-m ajustable" }, { text: x.categoriaDefecto || "", class: "peq oc-m" }, { text: x.tipoDefecto ? etiqueta(TXT_TIPO_R, x.tipoDefecto) : "", class: "peq oc-m" }, { text: x.retencionDefecto ? x.retencionDefecto + " %" : "", class: "num peq oc-m" }, el("td", { class: "acciones-fila" }, [boton("Editar", "mini blanco", () => abrirTercero(x), "editar")])], { class: "pulsable", tabindex: "0" });
      tr.addEventListener("click", e => { if (e.target.closest("a, button")) return; abrirTercero(x); });
      tr.addEventListener("keydown", e => { if (e.key === "Enter") abrirTercero(x); });
      tb.tBodies[0].appendChild(tr);
    });
    vacia(tb.tBodies[0], 7, q || f.tipo ? "Nadie coincide con el filtro." : "Todavía no hay proveedores ni clientes. Se crean solos al registrar facturas.");
    cuerpo.innerHTML = ""; cuerpo.appendChild(tb);
  }
  function abrirTercero(x) {
    const r = K.resumen || {};
    cajon().abrir({ titulo: x ? x.nombre : "Nuevo proveedor o cliente", sub: x ? etiqueta(TXT_TERCERO, x.tipo) + (x.nif ? " · " + x.nif : "") : "Datos y valores por defecto", icono: "personas", claseIcono: "neutro", pintar: (cu, pie) => {
      const c = {};
      c.nif = entrada("text", x ? x.nif : "", { autocapitalize: "characters", readonly: !!(x && x.nif) }); c.nombre = entrada("text", x ? x.nombre : "");
      c.tipo = selector(Object.keys(TXT_TERCERO).map(k => [k, TXT_TERCERO[k]]), x ? x.tipo || "PROVEEDOR" : "PROVEEDOR", null); c.pais = entrada("text", x ? x.pais || "ES" : "ES", { maxlength: "2", autocapitalize: "characters" });
      c.alias = entrada("text", x ? x.alias : "", { placeholder: "ejemplo: ciclos sierra, sierra sur" });
      c.categoria = selector(r.categoriasGasto || [], x ? x.categoriaDefecto : "", "Sin valor por defecto"); c.tipodef = selector((r.tiposRecibida || Object.keys(TXT_TIPO_R)).map(k => [k, etiqueta(TXT_TIPO_R, k)]), x ? x.tipoDefecto : "", "Sin valor por defecto"); c.ret = entrada("number", x ? x.retencionDefecto : "", { step: "0.01", inputmode: "decimal" });
      const err = el("div", { class: "nota-cajon error oculto", role: "alert" }); cu.appendChild(err);
      cu.appendChild(el("div", { class: "dos" }, [campo("NIF", c.nif, x && x.nif ? "El NIF identifica al tercero y no se cambia." : ""), campo("Nombre *", c.nombre)]));
      cu.appendChild(el("div", { class: "dos" }, [campo("Tipo", c.tipo), campo("País (código de dos letras)", c.pais)]));
      cu.appendChild(el("h3", { text: "Para el banco" }));
      cu.appendChild(campo("Alias para conciliar (separados por comas)", c.alias, "Palabras que aparecen en el concepto del movimiento bancario."));
      cu.appendChild(el("h3", { text: "Valores por defecto en sus facturas" }));
      cu.appendChild(el("div", { class: "dos" }, [campo("Categoría de gasto", c.categoria), campo("Tipo de operación", c.tipodef)]));
      cu.appendChild(campo("% de retención IRPF", c.ret, "19 para alquileres, 15 para profesionales, vacío si no hay retención."));
      cajon().pie([boton("Cancelar", "secundario", () => cajon().cerrar()), boton("Guardar", "", async b => {
        err.classList.add("oculto");
        if (!c.nombre.value.trim()) { err.textContent = "Escribe el nombre."; err.classList.remove("oculto"); return; }
        await llamar(b, "contaTerceroGuardar", { tercero: { nif: c.nif.value, nombre: c.nombre.value, tipo: c.tipo.value, pais: c.pais.value, alias: c.alias.value, categoriaDefecto: c.categoria.value, tipoDefecto: c.tipodef.value, retencionDefecto: c.ret.value } }, async () => { P.toast("Guardado."); cajon().cerrar(); await cargarTerceros(true); if (activa() && K.sec === "terceros") await pintar(cont()); });
      }, "check")]);
    } });
  }

  const permitida = () => !(PA().datos && PA().datos.tiene && !PA().datos.tiene("CONTABILIDAD"));

  // ---------- Tarjeta de Inicio ----------
  async function tarjetaInicio() {
    const v = $("#v-inicio"), rej = v && v.querySelector(".inicio-rejilla");
    if (!rej || rej.querySelector(".conta-inicio") || !S().sesion) return;
    if (!permitida()) return;
    const t = el("section", { class: "tarjeta conta-inicio", "aria-labelledby": "t-conta" }); rej.appendChild(t);
    t.appendChild(el("div", { class: "cab-tarjeta" }, [el("h2", { id: "t-conta", text: "Contabilidad" }), el("a", { class: "enlace-ver", href: "#contabilidad", text: "Ver el resumen" })]));
    const cuerpo = el("div"); t.appendChild(cuerpo); cuerpo.appendChild(el("div", { class: "esqueleto" })); cuerpo.appendChild(el("div", { class: "esqueleto", style: "width:60%" }));
    let r; try { r = await cargarResumen(); } catch (e) { cuerpo.innerHTML = ""; cuerpo.appendChild(el("p", { class: "peq", text: "No se ha podido cargar la contabilidad: " + e.message })); return; }
    cuerpo.innerHTML = "";
    const dato = (v2, l, href, clase) => el("a", { class: "mes-dato", href: href, style: "text-decoration:none;color:inherit;display:block" }, [el("div", { class: "v " + (clase || ""), text: String(v2) }), el("div", { class: "l", text: l })]);
    cuerpo.appendChild(el("div", { class: "mes-rejilla" }, [dato(r.recibidas.pendientesPago || 0, "Facturas por pagar", "#contabilidad/recibidas", r.recibidas.pendientesPago ? "neg" : ""), dato(r.banco.sinCasar || 0, "Banco sin conciliar", "#contabilidad/banco"), dato(r.bandeja || 0, "En la bandeja", "#contabilidad/bandeja")]));
    const p = (r.plazos || [])[0];
    cuerpo.appendChild(el("p", { class: "plazo", text: p ? "Próximo plazo: modelos " + p.modelo + " (" + p.periodo + ") hasta el " + fecha(p.hasta) + (p.dias <= 0 ? ", hoy es el último día." : ", quedan " + p.dias + " días.") : "Sin plazos de impuestos próximos." }));
  }

  // ---------- Arranque: enganche al panel sin tocar panel.js ----------
  document.addEventListener("DOMContentLoaded", () => {
    const c = cont(); if (!c || !$("#p-app")) return;
    window.addEventListener("hashchange", () => comprobar());
    new MutationObserver(() => comprobar()).observe(c, { attributes: true, attributeFilter: ["class"] });
    new MutationObserver(() => { if (!$("#p-app").classList.contains("oculto") && S().sesion && permitida()) { K.resumen = null; K.terceros = []; K.impuestos = {}; cargarResumen(true).catch(() => {}); } }).observe($("#p-app"), { attributes: true, attributeFilter: ["class"] });
    new MutationObserver(() => tarjetaInicio()).observe($("#v-inicio"), { childList: true });
    $("#btn-recargar").addEventListener("click", () => { invalidar(); K.terceros = []; if (activa()) comprobar(true); else if (permitida()) cargarResumen(true).catch(() => {}); });
    $("#menu-conta").addEventListener("click", e => { const a = e.target.closest("a[data-seccion]"); if (a) K.sec = a.dataset.seccion; });
  });

  window.PanelContabilidad = { K, pendientesHoy, irA, abrirRecibida, abrirConciliar, abrirPaquete, recargar: () => comprobar(true) };
})();
