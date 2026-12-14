/* Contabilidad: facturas recibidas y emitidas, banco, conciliación, bandeja, impuestos y paquete para la gestoría. */
(function () {
  "use strict";
  const P = window.Portal;
  const $ = P.$, el = P.el, esc = P.esc;
  const C = { sesion: null, empresa: {}, quien: "", trimestre: "", resumen: null, terceros: [], recibidas: [], emitidas: [], banco: [], bandeja: [], editando: null, bandejaId: null, archivo: null };

  const eur = n => (Number(n) || 0).toLocaleString("es-ES", { style: "currency", currency: "EUR" });
  const r2 = n => Math.round((Number(n) || 0) * 100) / 100;
  const hoyIso = () => new Date().toISOString().slice(0, 10);
  const fechaIsoCorta = d => d ? String(d).slice(0, 10) : "";
  function errorEn(id, msg) { const n = $("#" + id); if (!msg) { n.classList.add("oculto"); return; } n.textContent = msg; n.classList.remove("oculto"); }
  function avisoEn(id, msg, clase) { const n = $("#" + id); n.className = "aviso-caja " + (clase || "info"); n.textContent = msg; n.classList.toggle("oculto", !msg); }
  function opciones(sel, lista, vacio) { sel.innerHTML = ""; if (vacio !== undefined) sel.appendChild(el("option", { value: "", text: vacio })); lista.forEach(v => sel.appendChild(el("option", { value: v, text: v }))); }
  function pestana(p) {
    P.$$(".pestanas button").forEach(b => b.classList.toggle("activa", b.dataset.p === p));
    P.$$(".tab").forEach(t => t.classList.toggle("oculto", t.id !== "t-" + p));
    ({ recibidas: cargarRecibidas, emitidas: cargarEmitidas, banco: cargarBanco, bandeja: cargarBandeja, impuestos: cargarImpuestos, terceros: cargarTerceros })[p]?.();
  }
  async function api(accion, datos) { return P.api(accion, Object.assign({ sesion: C.sesion, por: C.quien }, datos || {}), { timeoutMs: 180000 }); }

  // ---------- Sesión ----------
  async function login() {
    const clave = $("#clave").value, quien = $("#quien").value.trim();
    if (!clave) return;
    if (!quien) { errorEn("login-error", "Escribe tu nombre."); return; }
    const btn = $("#btn-login"); P.ocupado(btn, true, "Entrando");
    try {
      const r = await P.api("adminLogin", { clave: clave });
      C.sesion = r.sesion; C.empresa = r.empresa; C.quien = quien;
      P.almacen.set("adminSesion", { sesion: r.sesion, hasta: Date.now() + 5.5 * 3600 * 1000 });
      P.almacen.set("contaQuien", quien);
      $("#clave").value = "";
      await abrir();
    } catch (e) { errorEn("login-error", e.message); }
    P.ocupado(btn, false);
  }
  async function reanudar() {
    const s = P.almacen.get("adminSesion", null);
    if (!s || s.hasta < Date.now()) return false;
    try {
      const r = await P.api("adminLogin", { sesion: s.sesion });
      C.sesion = r.sesion; C.empresa = r.empresa; C.quien = P.almacen.get("contaQuien", "") || "";
      if (!C.quien) { C.quien = prompt("¿Quién registra? (tu nombre)") || "Administración"; P.almacen.set("contaQuien", C.quien); }
      await abrir();
      return true;
    } catch (e) { P.almacen.del("adminSesion"); return false; }
  }
  function cerrar() { C.sesion = null; P.almacen.del("adminSesion"); $("#p-panel").classList.add("oculto"); $("#p-login").classList.remove("oculto"); }

  async function abrir() {
    $("#p-login").classList.add("oculto"); $("#p-panel").classList.remove("oculto");
    $("#c-empresa").textContent = C.empresa.nombreComercial || ""; $("#c-quien").textContent = C.quien;
    await recargar();
  }
  async function recargar() {
    try {
      const r = await api("contaResumen", { trimestre: C.trimestre || undefined });
      C.resumen = r; C.trimestre = r.trimestre;
      const sel = $("#c-trimestre"); opciones(sel, r.trimestres); sel.value = r.trimestre;
      opciones($("#r-tipo"), r.tiposRecibida); opciones($("#r-categoria"), r.categoriasGasto); opciones($("#e-tipo"), r.tiposEmitida); opciones($("#e-forma"), r.formasPago);
      opciones($("#tc-categoria"), r.categoriasGasto, ""); opciones($("#tc-tipodef"), r.tiposRecibida, "");
      $("#bd-etiqueta").textContent = r.etiquetaGmail || "(sin configurar)";
      $("#n-banco").textContent = r.banco.sinCasar; $("#n-banco").classList.toggle("oculto", !r.banco.sinCasar);
      $("#n-bandeja").textContent = r.bandeja; $("#n-bandeja").classList.toggle("oculto", !r.bandeja);
      pintarPanel(r);
      const activa = P.$(".pestanas button.activa")?.dataset.p;
      if (activa && activa !== "panel") pestana(activa);
      if (!C.terceros.length) cargarTerceros(true);
    } catch (e) { P.toast(e.message, "error"); if (/sesión/i.test(e.message)) cerrar(); }
  }

  function pintarPanel(r) {
    const k = $("#kpis"); k.innerHTML = "";
    const kpi = (v, l, s) => k.appendChild(el("div", { class: "kpi" }, [el("div", { class: "v", text: v }), el("div", { class: "l", text: l }), s ? el("div", { class: "s", text: s }) : null]));
    kpi(eur(r.emitidas.total), "Ventas " + r.trimestre, r.emitidas.n + " facturas · IVA " + eur(r.emitidas.iva));
    kpi(eur(r.recibidas.total), "Compras y gastos", r.recibidas.n + " facturas · IVA " + eur(r.recibidas.iva));
    kpi(eur(r.emitidas.iva - r.recibidas.iva), "IVA estimado a pagar", "ventas menos compras (orientativo)");
    kpi(String(r.recibidas.pendientesPago), "Facturas pendientes de pago", "");
    if (r.ia) { const u = r.ia.usoMes || {}; kpi(r.ia.disponible ? String(u.docs || 0) : "Sin activar", "Lectura con IA este mes", r.ia.disponible ? (u.costeUSD !== null && u.costeUSD !== undefined ? "coste aproximado " + u.costeUSD.toFixed(2) + " USD" : "documentos leídos") : "usa el lector local del navegador"); }
    kpi(String(r.banco.sinCasar), "Movimientos sin conciliar", r.banco.ultimaFecha ? "último movimiento " + P.fechaCorta(r.banco.ultimaFecha) : "sin extracto importado");
    kpi(String(r.bandeja), "Documentos en bandeja", "pendientes de registrar");
    const pl = $("#plazos"); pl.innerHTML = "";
    if (!r.plazos.length) pl.textContent = "Sin plazos próximos.";
    r.plazos.forEach(p => pl.appendChild(el("div", { class: "aviso-caja " + (p.dias <= 7 ? "aviso" : "info"), text: "Modelos " + p.modelo + " · periodo " + p.periodo + " · del " + P.fechaCorta(p.desde) + " al " + P.fechaCorta(p.hasta) + " (" + (p.dias <= 0 ? "hoy es el último día" : "quedan " + p.dias + " días") + ")" })));
  }

  // ---------- Archivos ----------
  function leerArchivo(file) {
    return new Promise((ok, ko) => {
      if (/^image\//.test(file.type)) {
        const img = new Image(); const url = URL.createObjectURL(file);
        img.onload = () => {
          const max = 1800, esc2 = Math.min(1, max / Math.max(img.width, img.height));
          const c = document.createElement("canvas"); c.width = Math.round(img.width * esc2); c.height = Math.round(img.height * esc2);
          c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
          const dataUrl = c.toDataURL("image/jpeg", 0.85); URL.revokeObjectURL(url);
          ok({ nombre: file.name.replace(/\.[^.]+$/, "") + ".jpg", tipo: "image/jpeg", base64: dataUrl.split(",")[1], dataUrl: dataUrl });
        };
        img.onerror = () => ko(new Error("No se pudo leer la imagen.")); img.src = url;
      } else {
        const fr = new FileReader();
        fr.onload = () => ok({ nombre: file.name, tipo: file.type || "application/pdf", base64: String(fr.result).split(",")[1], dataUrl: fr.result });
        fr.onerror = () => ko(new Error("No se pudo leer el archivo.")); fr.readAsDataURL(file);
      }
    });
  }
  function pintarPreview(cont, tipo, dataUrl) {
    cont.innerHTML = ""; cont.classList.remove("oculto");
    if (/^image\//.test(tipo)) cont.appendChild(el("img", { src: dataUrl }));
    else cont.appendChild(el("iframe", { src: dataUrl }));
  }

  // ---------- Facturas recibidas ----------
  function camposR() { return ["base21", "cuota21", "base10", "cuota10", "base4", "cuota4", "baseExenta", "porcRetencion", "total"]; }
  function recalcularR(origen) {
    const v = id => Number($("#r-" + id).value) || 0;
    const tipo = $("#r-tipo").value;
    const sinCuota = ["INTRACOMUNITARIA", "SIN_IVA"].includes(tipo);
    if (origen && /^base(21|10|4)$/.test(origen)) { const t = origen.replace("base", ""); $("#r-cuota" + t).value = sinCuota ? 0 : r2(v(origen) * Number(t) / 100); }
    if (origen === "tipo") { if (tipo === "ALQUILER" && !v("porcRetencion")) $("#r-porcRetencion").value = 19; if (tipo === "PROFESIONAL" && !v("porcRetencion")) $("#r-porcRetencion").value = 15; if (sinCuota) ["21", "10", "4"].forEach(t => $("#r-cuota" + t).value = 0); }
    const base = r2(v("base21") + v("base10") + v("base4") + v("baseExenta"));
    const cuota = sinCuota ? 0 : r2(v("cuota21") + v("cuota10") + v("cuota4"));
    const ret = r2(base * v("porcRetencion") / 100);
    const total = r2(base + cuota - ret);
    if (origen !== "total") $("#r-total").value = total || "";
    const dif = r2(Math.abs((Number($("#r-total").value) || 0) - total));
    $("#r-calculo").textContent = "Base " + eur(base) + " + IVA " + eur(cuota) + (ret ? " − retención " + eur(ret) : "") + " = " + eur(total) + (dif > 0.05 ? " · ATENCIÓN: el total escrito difiere en " + eur(dif) : "");
    if (origen === "total" && base === 0 && Number($("#r-total").value) && !sinCuota) {
      // Solo han escrito el total: se asume IVA 21 %.
      const t = Number($("#r-total").value); const b = r2(t / 1.21); $("#r-base21").value = b; $("#r-cuota21").value = r2(t - b);
      $("#r-calculo").textContent = "Desglose calculado al 21 %: base " + eur(b) + " + IVA " + eur(t - b) + ". Corrígelo si la factura es distinta.";
    }
  }
  function limpiarR() {
    C.editando = null; C.bandejaId = null; C.archivo = null; C.ultimoDoc = null; lecturaEnCurso++; P.$$("#t-recibidas .auto, #t-recibidas .dudoso").forEach(n => n.classList.remove("auto", "dudoso")); $("#r-lectura").classList.add("oculto"); $("#r-releer").classList.add("oculto");
    ["fecha", "num", "nif", "proveedor", "notas"].forEach(id => $("#r-" + id).value = "");
    camposR().forEach(id => $("#r-" + id).value = "");
    $("#r-fecha").value = hoyIso(); $("#r-estado").value = "PENDIENTE"; $("#r-deducible").value = "SI"; $("#r-archivo").value = "";
    $("#r-preview").classList.add("oculto"); $("#r-preview").innerHTML = ""; $("#r-form-titulo").textContent = "Nueva factura recibida"; $("#r-calculo").textContent = ""; errorEn("r-error", "");
  }
  function autocompletarTercero() {
    const nif = $("#r-nif").value.trim().toUpperCase().replace(/[\s\-.]/g, ""), nombre = $("#r-proveedor").value.trim().toLowerCase();
    const t = C.terceros.find(x => (nif && String(x.nif).toUpperCase() === nif) || (nombre && String(x.nombre).toLowerCase() === nombre));
    if (!t) return;
    if (!$("#r-nif").value) $("#r-nif").value = t.nif || ""; if (!$("#r-proveedor").value) $("#r-proveedor").value = t.nombre || "";
    if (t.categoriaDefecto) $("#r-categoria").value = t.categoriaDefecto; if (t.tipoDefecto) $("#r-tipo").value = t.tipoDefecto; if (t.retencionDefecto) $("#r-porcRetencion").value = t.retencionDefecto;
  }
  // ---------- Lectura automática del documento ----------
  let lecturaEnCurso = 0;
  function marcarAuto(id) { const n = $("#r-" + id); if (n) { n.classList.add("auto"); n.addEventListener("input", () => n.classList.remove("auto"), { once: true }); } }
  function poner(id, v) { const n = $("#r-" + id); if (!n || v === undefined || v === null || v === "") return; n.value = v; marcarAuto(id); }
  function aplicarLectura(res) {
    P.$$("#t-recibidas .auto").forEach(n => n.classList.remove("auto"));
    // El tipo primero: decide si hay cuota y retención por defecto.
    if (res.tipo) { $("#r-tipo").value = res.tipo; recalcularR("tipo"); marcarAuto("tipo"); }
    poner("fecha", res.fecha); poner("num", res.numFactura); poner("nif", res.nif); poner("proveedor", res.proveedor);
    if (res.categoria) { $("#r-categoria").value = res.categoria; marcarAuto("categoria"); }
    ["base21", "cuota21", "base10", "cuota10", "base4", "cuota4", "baseExenta", "porcRetencion"].forEach(k => poner(k, res[k]));
    if (res.total) { $("#r-total").value = res.total; marcarAuto("total"); }
    const sinDesglose = res.total && !["base21", "base10", "base4", "baseExenta"].some(k => res[k]);
    recalcularR(sinDesglose ? "total" : undefined);
    if (sinDesglose) ["base21", "cuota21"].forEach(marcarAuto);
    // Si el proveedor ya era conocido, se respetan sus ajustes (categoría, tipo, retención).
    const antes = { ret: $("#r-porcRetencion").value };
    autocompletarTercero();
    if (res.tipo && res.tipo !== "NACIONAL") { $("#r-tipo").value = res.tipo; if (antes.ret) $("#r-porcRetencion").value = antes.ret; recalcularR(); }
  }
  // IA (servidor) -> mismo formato que el lector local
  const CAMPOS_DUDA = { fecha: ["fecha"], numFactura: ["num"], proveedor: ["proveedor"], nif: ["nif"], tipo: ["tipo"], categoria: ["categoria"], iva: ["base21", "cuota21", "base10", "cuota10", "base4", "cuota4", "baseExenta"], retencion: ["porcRetencion"], total: ["total"] };
  function resultadoDeIA(d) {
    const res = { metodo: "ia", detectados: [], avisos: [], dudas: d.dudas || [] };
    ["tipo", "categoria", "fecha", "numFactura", "nif", "proveedor", "base21", "cuota21", "base10", "cuota10", "base4", "cuota4", "baseExenta", "porcRetencion", "total"].forEach(k => {
      if (d[k] !== null && d[k] !== undefined && d[k] !== "") { res[k] = d[k]; res.detectados.push(k); }
    });
    if (d.notas) res.notas = String(d.notas).slice(0, 300);
    return res;
  }
  function marcarDudas(dudas) {
    (dudas || []).forEach(k => (CAMPOS_DUDA[k] || []).forEach(id => { const n = $("#r-" + id); if (n && n.value !== "") { n.classList.remove("auto"); n.classList.add("dudoso"); n.addEventListener("input", () => n.classList.remove("dudoso"), { once: true }); } }));
  }
  async function leerDocumento(dataUrl, tipoMime) {
    const turno = ++lecturaEnCurso, btn = $("#r-releer");
    btn.classList.add("oculto");
    P.$$("#t-recibidas .dudoso").forEach(n => n.classList.remove("dudoso"));
    const usarIA = !!(C.resumen && C.resumen.ia && C.resumen.ia.disponible) && /^(application\/pdf|image\/jpeg|image\/png)$/.test(tipoMime);
    let motivoIA = "";
    if (usarIA) {
      avisoEn("r-lectura", "Leyendo el documento con IA...", "info");
      try {
        const r = await api("contaLeerIA", { archivo: { tipo: tipoMime, base64: dataUrl.split(",")[1] } });
        if (turno !== lecturaEnCurso) return;
        const d = r.datos;
        if (d && d.legible !== false) {
          const res = resultadoDeIA(d);
          aplicarLectura(res); marcarDudas(res.dudas);
          if (res.notas && !$("#r-notas").value) poner("notas", res.notas);
          if (C.resumen.ia.usoMes) C.resumen.ia.usoMes.docs++;
          const dud = res.dudas.length ? " Revisa con atención los campos en naranja: la IA no está segura." : "";
          avisoEn("r-lectura", "Documento leído con IA. Los campos en amarillo se han rellenado solos: revísalos antes de guardar." + dud, res.dudas.length ? "aviso" : "ok");
          btn.classList.remove("oculto");
          return;
        }
        motivoIA = "La IA no ha podido leer el documento.";
      } catch (e) {
        if (turno !== lecturaEnCurso) return;
        motivoIA = "La IA no está disponible (" + e.message + ").";
      }
    }
    avisoEn("r-lectura", (motivoIA ? motivoIA + " Se usa el lector local. " : "") + "Leyendo el documento...", "info");
    try {
      const res = await window.Extraccion.leer({ dataUrl: dataUrl, tipo: tipoMime, nifPropio: (C.empresa && C.empresa.cif) || "", onProgreso: t => { if (turno === lecturaEnCurso) avisoEn("r-lectura", t + "...", "info"); } });
      if (turno !== lecturaEnCurso) return;
      aplicarLectura(res);
      const n = res.detectados.length;
      const avisos = res.avisos.length ? " " + res.avisos.join(" ") : "";
      avisoEn("r-lectura", (motivoIA ? motivoIA + " " : "") + (n ? "Documento leído (" + (res.metodo === "pdf" ? "texto del PDF" : "reconocimiento de la imagen") + "). Los campos en amarillo se han rellenado solos: revísalos antes de guardar." : "No se ha podido reconocer ningún dato en el documento. Rellénalo a mano.") + avisos, n && !res.avisos.length && !motivoIA ? "ok" : "aviso");
    } catch (e) {
      if (turno === lecturaEnCurso) avisoEn("r-lectura", "No se pudo leer el documento automáticamente (" + e.message + "). Rellénalo a mano.", "aviso");
    }
    if (turno === lecturaEnCurso) btn.classList.remove("oculto");
  }

  async function guardarR() {
    const btn = $("#r-guardar"); errorEn("r-error", "");
    const f = { id: C.editando, fecha: $("#r-fecha").value, numFactura: $("#r-num").value, nif: $("#r-nif").value, proveedor: $("#r-proveedor").value, tipo: $("#r-tipo").value, categoria: $("#r-categoria").value, estado: $("#r-estado").value, deducible: $("#r-deducible").value, notas: $("#r-notas").value, bandejaId: C.bandejaId };
    camposR().forEach(id => f[id] = $("#r-" + id).value);
    if (C.archivo) f.archivo = C.archivo;
    P.ocupado(btn, true, "Guardando");
    try {
      const r = await api("contaGuardarRecibida", { factura: f });
      P.toast("Factura guardada (" + eur(r.total) + ").", "ok");
      limpiarR(); await cargarRecibidas(); cargarTerceros(true); if (C.bandejaId) cargarBandeja();
      api("contaResumen", {}).then(pintarPanel).catch(() => {});
    } catch (e) { errorEn("r-error", e.message); }
    P.ocupado(btn, false);
  }
  async function cargarRecibidas() {
    try { const r = await api("contaListar", { tabla: "Recibidas", trimestre: C.trimestre, estado: $("#r-filtro").value, texto: $("#r-buscar").value }); C.recibidas = r.filas; pintarRecibidas(); } catch (e) { P.toast(e.message, "error"); }
  }
  function pintarRecibidas() {
    const t = $("#r-tabla"); t.innerHTML = "";
    t.appendChild(el("thead", {}, [el("tr", {}, ["Fecha", "Nº", "Proveedor", "Tipo", "Base", "IVA", "Total", "Estado", "Doc.", ""].map(h => el("th", { text: h })))]));
    const tb = el("tbody");
    if (!C.recibidas.length) tb.appendChild(el("tr", {}, [el("td", { colspan: 10, text: "No hay facturas en este trimestre." })]));
    C.recibidas.forEach(f => {
      const acc = el("td", { class: "acc" }, [
        el("button", { class: "btn secundario peq", text: "Editar", onclick: () => editarR(f) }),
        el("button", { class: "btn secundario peq", text: f.estado === "PAGADA" ? "Marcar pendiente" : "Marcar pagada", onclick: () => cambiarEstado("RECIBIDA", f.id, f.estado === "PAGADA" ? "PENDIENTE" : "PAGADA") }),
        el("button", { class: "btn fantasma peq", text: "Borrar", onclick: () => borrar("RECIBIDA", f) })
      ]);
      tb.appendChild(el("tr", {}, [el("td", { text: P.fechaCorta(f.fecha) }), el("td", { text: f.numFactura }), el("td", {}, [el("strong", { text: f.proveedor }), el("div", { class: "peq", text: (f.nif || "") + " · " + f.categoria })]), el("td", { text: f.tipo }), el("td", { class: "num", text: eur(f.baseTotal) }), el("td", { class: "num", text: eur(f.cuotaIVA) }), el("td", { class: "num" }, [el("strong", { text: eur(f.total) })]), el("td", {}, [el("span", { class: "chip " + (f.estado === "PAGADA" ? "ok" : "aviso"), text: f.estado === "PAGADA" ? "Pagada" : "Pendiente" })]), el("td", {}, [f.url ? el("a", { href: f.url, target: "_blank", text: "Ver" }) : el("span", { class: "chip error", text: "Sin doc." })]), acc]));
    });
    t.appendChild(tb);
  }
  function editarR(f) {
    limpiarR(); C.editando = f.id; $("#r-form-titulo").textContent = "Editar factura " + (f.numFactura || "");
    $("#r-fecha").value = fechaIsoCorta(f.fecha); $("#r-num").value = f.numFactura || ""; $("#r-nif").value = f.nif || ""; $("#r-proveedor").value = f.proveedor || ""; $("#r-tipo").value = f.tipo; $("#r-categoria").value = f.categoria; $("#r-notas").value = f.notas || ""; $("#r-deducible").value = f.deducible || "SI"; $("#r-estado").value = f.estado;
    camposR().forEach(id => { const k = id === "porcRetencion" ? "porcRetencion" : id; $("#r-" + id).value = f[k] === 0 ? "" : (f[k] ?? ""); });
    $("#r-total").value = f.total; recalcularR();
    window.scrollTo({ top: 0, behavior: "smooth" });
  }
  async function cambiarEstado(tipo, id, estado) { try { await api("contaEstadoFactura", { tipo: tipo, id: id, estado: estado }); tipo === "EMITIDA" ? cargarEmitidas() : cargarRecibidas(); } catch (e) { P.toast(e.message, "error"); } }
  async function borrar(tipo, f) {
    if (!confirm("¿Borrar la factura " + (f.numFactura || "") + " de " + (f.proveedor || f.cliente) + "? El documento se conserva en Drive.")) return;
    try { await api("contaEstadoFactura", { tipo: tipo, id: f.id, borrar: true }); tipo === "EMITIDA" ? cargarEmitidas() : cargarRecibidas(); } catch (e) { P.toast(e.message, "error"); }
  }

  // ---------- Importación con mapeo de columnas (Excel o CSV) ----------
  function leerTabla(file) {
    return new Promise((ok, ko) => {
      const fr = new FileReader();
      fr.onload = () => {
        try {
          const wb = XLSX.read(fr.result, { type: "array", cellDates: false, raw: false });
          const hoja = wb.Sheets[wb.SheetNames[0]];
          const filas = XLSX.utils.sheet_to_json(hoja, { header: 1, defval: "", raw: false });
          // Primera fila con al menos dos celdas no vacías = cabecera.
          let ic = filas.findIndex(f => f.filter(c => String(c).trim()).length >= 2);
          if (ic < 0) throw new Error("El archivo está vacío.");
          const cab = filas[ic].map((c, i) => String(c).trim() || "Columna " + (i + 1));
          const datos = filas.slice(ic + 1).filter(f => f.some(c => String(c).trim()));
          ok({ cabeceras: cab, filas: datos });
        } catch (e) { ko(new Error("No se pudo leer el archivo: " + e.message)); }
      };
      fr.onerror = () => ko(new Error("No se pudo leer el archivo.")); fr.readAsArrayBuffer(file);
    });
  }
  function adivinar(cabeceras, pistas) {
    const norm = s => String(s).toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
    for (const p of pistas) { const i = cabeceras.findIndex(c => norm(c).includes(p)); if (i >= 0) return i; }
    return -1;
  }
  function mapeoUI(cont, clave, tabla, campos, alImportar) {
    const guardado = P.almacen.get("mapeo_" + clave, null);
    cont.innerHTML = ""; cont.classList.remove("oculto"); cont.classList.add("mapeo");
    cont.appendChild(el("p", { class: "peq", text: tabla.filas.length + " filas leídas. Indica qué columna del archivo corresponde a cada dato:" }));
    const tablaMap = el("table"); const selects = {};
    campos.forEach(c => {
      const sel = el("select"); sel.appendChild(el("option", { value: "-1", text: "— no está —" }));
      tabla.cabeceras.forEach((h, i) => sel.appendChild(el("option", { value: String(i), text: h + "  (ej.: " + String((tabla.filas[0] || [])[i] || "").slice(0, 24) + ")" })));
      let idx = guardado && guardado[c.id] !== undefined && guardado[c.id] < tabla.cabeceras.length && tabla.cabeceras[guardado[c.id]] === (guardado._cab || {})[c.id] ? guardado[c.id] : adivinar(tabla.cabeceras, c.pistas);
      sel.value = String(idx); selects[c.id] = sel;
      tablaMap.appendChild(el("tr", {}, [el("td", {}, [el("strong", { text: c.etiqueta + (c.requerido ? " *" : "") })]), el("td", {}, [sel])]));
    });
    cont.appendChild(tablaMap);
    const info = el("div", { class: "aviso-caja info oculto" }); cont.appendChild(info);
    const btn = el("button", { class: "btn", text: "Importar", onclick: async () => {
      const mapa = {}, cab = {};
      for (const c of campos) { const i = Number(selects[c.id].value); if (c.requerido && i < 0) { info.textContent = "Falta indicar la columna de " + c.etiqueta + "."; info.classList.remove("oculto"); return; } mapa[c.id] = i; cab[c.id] = tabla.cabeceras[i]; }
      P.almacen.set("mapeo_" + clave, Object.assign({ _cab: cab }, mapa));
      const filas = tabla.filas.map(f => { const o = {}; campos.forEach(c => { if (mapa[c.id] >= 0) o[c.id] = f[mapa[c.id]]; }); return o; });
      P.ocupado(btn, true, "Importando"); info.classList.add("oculto");
      try { const res = await alImportar(filas); info.className = "aviso-caja ok"; info.textContent = res; }
      catch (e) { info.className = "aviso-caja error"; info.textContent = e.message; }
      P.ocupado(btn, false);
    } });
    cont.appendChild(btn);
  }
  async function enTrozos(filas, n, fn) { const res = []; for (let i = 0; i < filas.length; i += n) res.push(await fn(filas.slice(i, i + n))); return res; }

  // ---------- Facturas emitidas ----------
  async function importarEmitidas(file) {
    try {
      const tabla = await leerTabla(file);
      mapeoUI($("#e-mapeo"), "servibikes", tabla, [
        { id: "fecha", etiqueta: "Fecha", requerido: true, pistas: ["fecha", "date"] }, { id: "numFactura", etiqueta: "Nº factura o ticket", requerido: true, pistas: ["numero", "núm", "nº", "factura", "ticket", "num"] },
        { id: "cliente", etiqueta: "Cliente", pistas: ["cliente", "nombre"] }, { id: "nif", etiqueta: "NIF del cliente", pistas: ["nif", "cif", "dni"] },
        { id: "base21", etiqueta: "Base imponible 21 %", pistas: ["base 21", "base21", "base imponible", "base"] }, { id: "cuota21", etiqueta: "Cuota IVA 21 %", pistas: ["cuota 21", "iva 21", "cuota", "iva"] },
        { id: "base10", etiqueta: "Base 10 %", pistas: ["base 10", "base10"] }, { id: "cuota10", etiqueta: "Cuota 10 %", pistas: ["cuota 10", "iva 10"] }, { id: "baseExenta", etiqueta: "Base exenta", pistas: ["exent"] },
        { id: "total", etiqueta: "Total", requerido: true, pistas: ["total", "importe"] }, { id: "formaPago", etiqueta: "Forma de pago", pistas: ["forma", "pago", "medio"] }
      ], async filas => {
        const res = await enTrozos(filas, 300, t => api("contaImportarEmitidas", { filas: t, ivaPorDefecto: Number($("#e-iva").value) }));
        const tot = res.reduce((a, r) => ({ importadas: a.importadas + r.importadas, duplicadas: a.duplicadas + r.duplicadas, errores: a.errores.concat(r.errores) }), { importadas: 0, duplicadas: 0, errores: [] });
        cargarEmitidas(); recargar();
        return "Importadas " + tot.importadas + " facturas. Repetidas ignoradas: " + tot.duplicadas + "." + (tot.errores.length ? " Errores: " + tot.errores.join(" ") : "");
      });
    } catch (e) { P.toast(e.message, "error"); }
  }
  async function guardarE() {
    errorEn("e-error", ""); const btn = $("#e-guardar"); P.ocupado(btn, true, "Guardando");
    try {
      await api("contaGuardarEmitida", { factura: { fecha: $("#e-fecha").value, numFactura: $("#e-num").value, nif: $("#e-nif").value, cliente: $("#e-cliente").value, tipo: $("#e-tipo").value, base21: $("#e-base21").value, base10: $("#e-base10").value, baseExenta: $("#e-baseExenta").value, total: $("#e-total").value, formaPago: $("#e-forma").value } });
      ["num", "nif", "cliente", "base21", "base10", "baseExenta", "total"].forEach(id => $("#e-" + id).value = "");
      P.toast("Factura emitida guardada.", "ok"); cargarEmitidas();
    } catch (e) { errorEn("e-error", e.message); }
    P.ocupado(btn, false);
  }
  async function cargarEmitidas() {
    try { const r = await api("contaListar", { tabla: "Emitidas", trimestre: C.trimestre, texto: $("#e-buscar").value }); C.emitidas = r.filas; pintarEmitidas(); } catch (e) { P.toast(e.message, "error"); }
  }
  function pintarEmitidas() {
    const t = $("#e-tabla"); t.innerHTML = "";
    t.appendChild(el("thead", {}, [el("tr", {}, ["Fecha", "Nº", "Cliente", "Base", "IVA", "Total", "Pago", "Estado", ""].map(h => el("th", { text: h })))]));
    const tb = el("tbody");
    if (!C.emitidas.length) tb.appendChild(el("tr", {}, [el("td", { colspan: 9, text: "No hay facturas emitidas en este trimestre." })]));
    C.emitidas.forEach(f => tb.appendChild(el("tr", {}, [el("td", { text: P.fechaCorta(f.fecha) }), el("td", { text: f.numFactura }), el("td", {}, [el("strong", { text: f.cliente }), el("div", { class: "peq", text: f.nif || "" })]), el("td", { class: "num", text: eur(f.baseTotal) }), el("td", { class: "num", text: eur(f.cuotaIVA) }), el("td", { class: "num" }, [el("strong", { text: eur(f.total) })]), el("td", { text: f.formaPago }), el("td", {}, [el("span", { class: "chip " + (f.estado === "COBRADA" ? "ok" : "aviso"), text: f.estado === "COBRADA" ? "Cobrada" : "Pendiente" })]), el("td", { class: "acc" }, [el("button", { class: "btn secundario peq", text: f.estado === "COBRADA" ? "Pendiente" : "Cobrada", onclick: () => cambiarEstado("EMITIDA", f.id, f.estado === "COBRADA" ? "PENDIENTE" : "COBRADA") }), el("button", { class: "btn fantasma peq", text: "Borrar", onclick: () => borrar("EMITIDA", f) })])])));
    t.appendChild(tb);
  }

  // ---------- Banco ----------
  async function importarBanco(file) {
    try {
      const tabla = await leerTabla(file);
      mapeoUI($("#b-mapeo"), "bbva", tabla, [
        { id: "fecha", etiqueta: "Fecha", requerido: true, pistas: ["fecha operac", "f. operac", "fecha", "date"] }, { id: "fechaValor", etiqueta: "Fecha valor", pistas: ["valor"] },
        { id: "concepto", etiqueta: "Concepto", requerido: true, pistas: ["concepto", "descripcion", "observaciones", "movimiento"] }, { id: "importe", etiqueta: "Importe", requerido: true, pistas: ["importe", "cantidad", "amount"] }, { id: "saldo", etiqueta: "Saldo", pistas: ["saldo", "disponible", "balance"] }
      ], async filas => {
        const res = await enTrozos(filas, 400, t => api("contaImportarBanco", { filas: t }));
        const tot = res.reduce((a, r) => ({ importados: a.importados + r.importados, duplicados: a.duplicados + r.duplicados, auto: a.auto + (r.casadosAutomaticamente || 0), errores: a.errores.concat(r.errores) }), { importados: 0, duplicados: 0, auto: 0, errores: [] });
        cargarBanco(); recargar();
        return "Importados " + tot.importados + " movimientos (" + tot.duplicados + " repetidos ignorados). Casados automáticamente con facturas: " + tot.auto + "." + (tot.errores.length ? " Errores: " + tot.errores.join(" ") : "");
      });
    } catch (e) { P.toast(e.message, "error"); }
  }
  async function cargarBanco() {
    try { const r = await api("contaListar", { tabla: "Banco", trimestre: C.trimestre, estado: $("#b-filtro").value, texto: $("#b-buscar").value }); C.banco = r.filas; pintarBanco(); } catch (e) { P.toast(e.message, "error"); }
  }
  function pintarBanco() {
    const t = $("#b-tabla"); t.innerHTML = "";
    t.appendChild(el("thead", {}, [el("tr", {}, ["Fecha", "Concepto", "Importe", "Saldo", "Estado", ""].map(h => el("th", { text: h })))]));
    const tb = el("tbody");
    if (!C.banco.length) tb.appendChild(el("tr", {}, [el("td", { colspan: 6, text: "No hay movimientos con ese filtro." })]));
    C.banco.forEach(m => {
      const estado = m.estado === "CASADO" ? el("span", { class: "chip ok", text: "Casado · " + m.docIds }) : m.estado === "SIN_FACTURA" ? el("span", { class: "chip neutro", text: m.categoria }) : el("span", { class: "chip aviso", text: "Sin conciliar" });
      const acc = el("td", { class: "acc" }, m.estado === "SIN_CASAR" ? [el("button", { class: "btn peq", text: "Casar con factura", onclick: () => abrirCasar(m) }), el("button", { class: "btn secundario peq", text: "Sin factura", onclick: () => clasificar(m) })] : [el("button", { class: "btn secundario peq", text: "Deshacer", onclick: () => descasar(m) })]);
      tb.appendChild(el("tr", {}, [el("td", { text: P.fechaCorta(m.fecha) }), el("td", {}, [el("div", { text: m.concepto }), m.nota ? el("div", { class: "peq", text: m.nota }) : null]), el("td", { class: "num " + (m.importe < 0 ? "neg" : "pos"), text: eur(m.importe) }), el("td", { class: "num peq", text: m.saldo === "" ? "" : eur(m.saldo) }), el("td", {}, [estado]), acc]));
    });
    t.appendChild(tb);
  }
  async function abrirCasar(m) {
    const caja = $("#b-casar"); caja.classList.remove("oculto"); caja.innerHTML = ""; caja.appendChild(el("p", { text: "Buscando facturas..." }));
    try {
      const r = await api("contaSugerencias", { movimientoId: m.id });
      caja.innerHTML = "";
      caja.appendChild(el("h2", { text: "Casar movimiento de " + eur(m.importe) + " (" + P.fechaCorta(m.fecha) + ")" }));
      caja.appendChild(el("p", { class: "peq", text: m.concepto }));
      if (!r.sugerencias.length) caja.appendChild(el("div", { class: "aviso-caja aviso", text: "No hay facturas pendientes que encajen. Registra primero la factura (o clasifica el movimiento como sin factura)." }));
      const marcadas = new Set();
      r.sugerencias.forEach((s, i) => {
        const chk = el("input", { type: "checkbox" }); chk.addEventListener("change", () => { s.id.split(",").forEach(id => chk.checked ? marcadas.add(id) : marcadas.delete(id)); });
        if (i === 0 && s.puntos >= 60) { chk.checked = true; s.id.split(",").forEach(id => marcadas.add(id)); }
        caja.appendChild(el("label", { class: "sug " + (s.puntos >= 85 ? "alta" : "") }, [chk, el("div", {}, [el("strong", { text: s.nombre + " · " + s.numFactura + " · " + eur(s.total) }), el("div", { class: "peq", text: P.fechaCorta(s.fecha) + " · " + s.motivos.join(", ") })])]));
      });
      const forzar = el("input", { type: "checkbox" });
      caja.appendChild(el("label", { class: "peq" }, [forzar, " Casar aunque el importe no cuadre (pago parcial o con comisión)"]));
      caja.appendChild(el("div", { class: "fila compacta", style: "margin-top:10px" }, [
        el("button", { class: "btn", text: "Casar", onclick: async () => { try { const res = await api("contaCasar", { movimientoId: m.id, docTipo: m.importe < 0 ? "RECIBIDA" : "EMITIDA", docIds: Array.from(marcadas), forzar: forzar.checked }); P.toast("Casado con " + res.casadas + " factura(s).", "ok"); caja.classList.add("oculto"); cargarBanco(); recargar(); } catch (e) { P.toast(e.message, "error"); } } }),
        el("button", { class: "btn secundario", text: "Cancelar", onclick: () => caja.classList.add("oculto") })
      ]));
      caja.scrollIntoView({ behavior: "smooth" });
    } catch (e) { P.toast(e.message, "error"); }
  }
  function clasificar(m) {
    const caja = $("#b-casar"); caja.classList.remove("oculto"); caja.innerHTML = "";
    caja.appendChild(el("h2", { text: "Movimiento sin factura: " + eur(m.importe) }));
    caja.appendChild(el("p", { class: "peq", text: m.concepto }));
    const sel = el("select"); opciones(sel, C.resumen.categoriasBanco);
    const nota = el("input", { type: "text", placeholder: "Nota (opcional)" });
    const similares = el("input", { type: "checkbox", checked: true });
    caja.appendChild(el("div", { class: "fila" }, [el("div", { class: "campo" }, [el("label", { text: "Categoría" }), sel]), el("div", { class: "campo", style: "flex:2 1 240px" }, [el("label", { text: "Nota" }), nota])]));
    caja.appendChild(el("label", { class: "peq" }, [similares, " Aplicar también a los movimientos pendientes con el mismo concepto"]));
    caja.appendChild(el("div", { class: "fila compacta", style: "margin-top:10px" }, [el("button", { class: "btn", text: "Guardar", onclick: async () => { try { const r = await api("contaClasificarMovimiento", { movimientoId: m.id, categoria: sel.value, nota: nota.value, aplicarSimilares: similares.checked }); P.toast("Clasificado" + (r.similares ? " (+" + r.similares + " similares)" : "") + ".", "ok"); caja.classList.add("oculto"); cargarBanco(); recargar(); } catch (e) { P.toast(e.message, "error"); } } }), el("button", { class: "btn secundario", text: "Cancelar", onclick: () => caja.classList.add("oculto") })]));
    caja.scrollIntoView({ behavior: "smooth" });
  }
  async function descasar(m) { if (!confirm("¿Deshacer la conciliación de este movimiento?")) return; try { await api("contaDescasar", { movimientoId: m.id }); cargarBanco(); recargar(); } catch (e) { P.toast(e.message, "error"); } }

  // ---------- Bandeja ----------
  async function cargarBandeja() {
    try { const r = await api("contaListar", { tabla: "Bandeja", estado: "PENDIENTE" }); C.bandeja = r.filas; pintarBandeja(); } catch (e) { P.toast(e.message, "error"); }
  }
  function pintarBandeja() {
    const t = $("#bd-tabla"); t.innerHTML = "";
    t.appendChild(el("thead", {}, [el("tr", {}, ["Fecha", "Origen", "Documento", ""].map(h => el("th", { text: h })))]));
    const tb = el("tbody");
    if (!C.bandeja.length) tb.appendChild(el("tr", {}, [el("td", { colspan: 4, text: "No hay documentos pendientes." })]));
    C.bandeja.forEach(b => tb.appendChild(el("tr", {}, [el("td", { text: P.fechaCorta(b.fecha) }), el("td", {}, [el("div", { text: b.origen === "EMAIL" ? "Correo" : "Subida" }), el("div", { class: "peq", text: (b.remitente || "") + (b.asunto ? " · " + b.asunto : "") })]), el("td", {}, [el("a", { href: b.url, target: "_blank", text: b.nombre || "Ver" })]), el("td", { class: "acc" }, [el("button", { class: "btn peq", text: "Registrar factura", onclick: () => registrarDesdeBandeja(b) }), el("button", { class: "btn fantasma peq", text: "Descartar", onclick: async () => { if (!confirm("¿Descartar este documento?")) return; await api("contaBandejaDescartar", { id: b.id }); cargarBandeja(); recargar(); } })])])));
    t.appendChild(tb);
  }
  async function registrarDesdeBandeja(b) {
    limpiarR(); C.bandejaId = b.id; pestana("recibidas"); $("#r-form-titulo").textContent = "Registrar factura del documento: " + (b.nombre || "");
    if (b.remitente) { const m = String(b.remitente).match(/^"?([^"<]+)"?\s*</); if (m) $("#r-proveedor").value = m[1].trim(); autocompletarTercero(); }
    try { const a = await api("contaArchivo", { archivoId: b.archivoId }); const du = "data:" + a.tipo + ";base64," + a.base64; pintarPreview($("#r-preview"), a.tipo, du); C.ultimoDoc = { dataUrl: du, tipo: a.tipo }; leerDocumento(du, a.tipo); } catch (e) { P.toast("No se pudo previsualizar: " + e.message, "error"); }
    window.scrollTo({ top: 0, behavior: "smooth" });
  }
  async function subirABandeja(files) {
    let n = 0;
    for (const f of files) { try { const a = await leerArchivo(f); await api("contaSubirBandeja", { archivo: { nombre: a.nombre, tipo: a.tipo, base64: a.base64 }, nombre: f.name }); n++; } catch (e) { P.toast(e.message, "error"); } }
    avisoEn("bd-info", n + " documento(s) subidos a la bandeja.", "ok"); cargarBandeja(); recargar();
  }

  // ---------- Impuestos ----------
  async function cargarImpuestos() {
    $("#i-trim").textContent = C.trimestre; $("#i-contenido").innerHTML = "Calculando...";
    try {
      const r = await api("contaImpuestos", { trimestre: C.trimestre });
      const c = $("#i-contenido"); c.innerHTML = "";
      const fila = (a, b, destacado) => el("tr", {}, [el("td", { text: a }), el("td", { class: "num" }, [destacado ? el("strong", { text: typeof b === "number" ? eur(b) : b }) : el("span", { text: typeof b === "number" ? eur(b) : b })])]);
      const tabla = (titulo, filas) => el("div", { style: "margin-bottom:18px" }, [el("h2", { text: titulo }), el("table", { class: "tabla" }, [el("tbody", {}, filas)])]);
      const d = r.m303.devengado, de = r.m303.deducible;
      c.appendChild(tabla("Modelo 303 · IVA (" + r.nEmitidas + " facturas emitidas, " + r.nRecibidas + " recibidas)", [
        fila("Ventas base 21 % / cuota", eur(d.base21) + " / " + eur(d.cuota21)), fila("Ventas base 10 % / cuota", eur(d.base10) + " / " + eur(d.cuota10)), fila("Ventas base 4 % / cuota", eur(d.base4) + " / " + eur(d.cuota4)),
        fila("Adquisiciones intracomunitarias base / cuota autorrepercutida", eur(d.baseAic) + " / " + eur(d.cuotaAic)), fila("Total IVA devengado", d.total, true),
        fila("Compras interiores deducibles base / cuota", eur(de.baseInterior) + " / " + eur(de.cuotaInterior)), fila("Intracomunitarias deducible cuota", de.cuotaAic), fila("Importaciones deducible cuota", de.cuotaImportacion), fila("Total IVA deducible", de.total, true),
        fila(r.m303.resultado >= 0 ? "RESULTADO: a ingresar" : "RESULTADO: a compensar o devolver", Math.abs(r.m303.resultado), true)
      ]));
      c.appendChild(tabla("Modelo 115 · retenciones del alquiler", [fila("Perceptores", String(r.m115.perceptores.length)), fila("Base", r.m115.base), fila("Retención a ingresar", r.m115.retencion, true)]));
      if (r.m111.perceptores.length) c.appendChild(tabla("Modelo 111 · retenciones a profesionales", [fila("Perceptores", String(r.m111.perceptores.length)), fila("Base", r.m111.base), fila("Retención a ingresar", r.m111.retencion, true)]));
      c.appendChild(tabla("Modelo 349 · operaciones intracomunitarias", r.m349.adquisiciones.length ? r.m349.adquisiciones.map(x => fila("A · " + x.nombre + " (" + x.nif + ")", x.base)) : [fila("Sin adquisiciones intracomunitarias este trimestre", "")]));
      c.appendChild(tabla("Modelo 347 · acumulado anual por tercero (más de " + eur(r.umbral347) + ")", r.m347.length ? r.m347.map(x => fila(x.clave + " · " + x.nombre + " (" + x.nif + ")", eur(x.total) + " (" + [x.T1, x.T2, x.T3, x.T4].map(eur).join(" / ") + ")")) : [fila("Nadie supera el umbral por ahora", "")]));
      const p = r.pendientes;
      const avisos = [];
      if (p.recibidasSinArchivo) avisos.push(p.recibidasSinArchivo + " factura(s) recibida(s) sin documento adjunto");
      if (p.recibidasSinNif) avisos.push(p.recibidasSinNif + " sin NIF (no entran en el 347)");
      if (p.bancoSinCasar) avisos.push(p.bancoSinCasar + " movimiento(s) bancario(s) sin conciliar");
      avisoEn("i-aviso", avisos.length ? "Antes de enviar a la gestoría, revisa: " + avisos.join("; ") + "." : "", "aviso");
    } catch (e) { $("#i-contenido").textContent = e.message; }
  }
  async function generarPaquete() {
    const btn = $("#i-paquete"); if (!confirm("Se generará el Excel del trimestre " + C.trimestre + ($("#i-enviar").checked ? " y se enviará por email a la gestoría" : "") + ". ¿Continuar?")) return;
    P.ocupado(btn, true, "Generando"); errorEn("i-paquete-res", "");
    try {
      const r = await api("contaPaquete", { trimestre: C.trimestre, enviar: $("#i-enviar").checked });
      const caja = $("#i-paquete-res"); caja.innerHTML = ""; caja.classList.remove("oculto");
      caja.appendChild(el("div", {}, ["Paquete generado. ", el("a", { href: r.excelUrl || r.hojaUrl, target: "_blank", text: "Descargar Excel" }), " · ", el("a", { href: r.hojaUrl, target: "_blank", text: "Hoja en línea" }), " · ", el("a", { href: r.carpetaUrl, target: "_blank", text: "Carpeta en Drive" }), r.enviadoA ? el("div", { class: "peq", text: "Enviado a: " + r.enviadoA }) : el("div", { class: "peq", text: "No enviado por email." })]));
    } catch (e) { P.toast(e.message, "error"); }
    P.ocupado(btn, false);
  }

  // ---------- Terceros ----------
  async function cargarTerceros(silencioso) {
    try {
      const r = await api("contaListar", { tabla: "Terceros", limite: 1000 }); C.terceros = r.filas;
      const dl = $("#dl-terceros"), dn = $("#dl-nombres"); dl.innerHTML = ""; dn.innerHTML = "";
      C.terceros.forEach(t => { if (t.nif) dl.appendChild(el("option", { value: t.nif, text: t.nombre })); dn.appendChild(el("option", { value: t.nombre })); });
      if (silencioso) return;
      const t = $("#tc-tabla"); t.innerHTML = "";
      t.appendChild(el("thead", {}, [el("tr", {}, ["NIF", "Nombre", "Tipo", "Alias banco", "Categoría", "Operación", "% ret.", ""].map(h => el("th", { text: h })))]));
      const tb = el("tbody");
      C.terceros.sort((a, b) => String(a.nombre).localeCompare(String(b.nombre))).forEach(x => tb.appendChild(el("tr", {}, [el("td", { text: x.nif }), el("td", { text: x.nombre }), el("td", { text: x.tipo }), el("td", { text: x.alias }), el("td", { text: x.categoriaDefecto }), el("td", { text: x.tipoDefecto }), el("td", { text: x.retencionDefecto }), el("td", {}, [el("button", { class: "btn secundario peq", text: "Editar", onclick: () => { $("#tc-nif").value = x.nif; $("#tc-nombre").value = x.nombre; $("#tc-tipo").value = x.tipo || "PROVEEDOR"; $("#tc-pais").value = x.pais || "ES"; $("#tc-alias").value = x.alias || ""; $("#tc-categoria").value = x.categoriaDefecto || ""; $("#tc-tipodef").value = x.tipoDefecto || ""; $("#tc-ret").value = x.retencionDefecto || ""; window.scrollTo({ top: 0, behavior: "smooth" }); } })])])));
      t.appendChild(tb);
    } catch (e) { if (!silencioso) P.toast(e.message, "error"); }
  }
  async function guardarTercero() {
    try { await api("contaTerceroGuardar", { tercero: { nif: $("#tc-nif").value, nombre: $("#tc-nombre").value, tipo: $("#tc-tipo").value, pais: $("#tc-pais").value, alias: $("#tc-alias").value, categoriaDefecto: $("#tc-categoria").value, tipoDefecto: $("#tc-tipodef").value, retencionDefecto: $("#tc-ret").value } }); P.toast("Guardado.", "ok"); ["nif", "nombre", "alias", "ret"].forEach(id => $("#tc-" + id).value = ""); cargarTerceros(); } catch (e) { P.toast(e.message, "error"); }
  }

  // ---------- Arranque ----------
  function arrancar() {
    $("#version").textContent = window.CONFIG.VERSION || "";
    $("#quien").value = P.almacen.get("contaQuien", "") || "";
    $("#btn-login").addEventListener("click", login);
    $("#clave").addEventListener("keydown", e => { if (e.key === "Enter") login(); });
    $("#btn-cerrar").addEventListener("click", cerrar);
    $("#btn-recargar").addEventListener("click", recargar);
    $("#c-trimestre").addEventListener("change", e => { C.trimestre = e.target.value; recargar(); });
    $("#pestanas").addEventListener("click", e => { const b = e.target.closest("button"); if (b) pestana(b.dataset.p); });
    $("#q-recibida").addEventListener("click", () => { pestana("recibidas"); limpiarR(); });
    $("#q-foto").addEventListener("click", () => { pestana("bandeja"); $("#bd-archivo").click(); });
    $("#q-banco").addEventListener("click", () => { pestana("banco"); $("#b-import").click(); });
    $("#q-emitidas").addEventListener("click", () => { pestana("emitidas"); $("#e-import").click(); });
    // Recibidas
    $("#r-archivo").addEventListener("change", async e => { const f = e.target.files[0]; if (!f) return; try { C.archivo = await leerArchivo(f); pintarPreview($("#r-preview"), C.archivo.tipo, C.archivo.dataUrl); if (!C.editando) leerDocumento(C.archivo.dataUrl, C.archivo.tipo); } catch (err) { P.toast(err.message, "error"); } });
    camposR().forEach(id => $("#r-" + id).addEventListener("input", () => recalcularR(id)));
    $("#r-tipo").addEventListener("change", () => recalcularR("tipo"));
    $("#r-nif").addEventListener("change", autocompletarTercero); $("#r-proveedor").addEventListener("change", autocompletarTercero);
    $("#r-releer").addEventListener("click", () => { const d = C.archivo ? { dataUrl: C.archivo.dataUrl, tipo: C.archivo.tipo } : C.ultimoDoc; if (d) leerDocumento(d.dataUrl, d.tipo); });
    $("#r-guardar").addEventListener("click", guardarR); $("#r-limpiar").addEventListener("click", limpiarR);
    $("#r-buscar").addEventListener("input", () => { clearTimeout(C._t); C._t = setTimeout(cargarRecibidas, 400); }); $("#r-filtro").addEventListener("change", cargarRecibidas);
    // Emitidas
    $("#e-import").addEventListener("change", e => { if (e.target.files[0]) importarEmitidas(e.target.files[0]); e.target.value = ""; });
    $("#e-guardar").addEventListener("click", guardarE); $("#e-fecha").value = hoyIso();
    $("#e-buscar").addEventListener("input", () => { clearTimeout(C._t2); C._t2 = setTimeout(cargarEmitidas, 400); });
    // Banco
    $("#b-import").addEventListener("change", e => { if (e.target.files[0]) importarBanco(e.target.files[0]); e.target.value = ""; });
    $("#b-filtro").addEventListener("change", cargarBanco); $("#b-buscar").addEventListener("input", () => { clearTimeout(C._t3); C._t3 = setTimeout(cargarBanco, 400); });
    // Bandeja
    $("#bd-archivo").addEventListener("change", e => { if (e.target.files.length) subirABandeja(Array.from(e.target.files)); e.target.value = ""; });
    $("#bd-correo").addEventListener("click", async () => { const b = $("#bd-correo"); P.ocupado(b, true, "Revisando"); try { const r = await api("contaBandejaRevisarCorreo", {}); avisoEn("bd-info", r.nuevas + " documento(s) nuevo(s) desde el correo.", "ok"); cargarBandeja(); recargar(); } catch (e) { P.toast(e.message, "error"); } P.ocupado(b, false); });
    // Impuestos y terceros
    $("#i-paquete").addEventListener("click", generarPaquete);
    $("#tc-guardar").addEventListener("click", guardarTercero);
    limpiarR();
    if (P.modoDemo()) { errorEn("login-error", "La web no está conectada al servidor todavía."); return; }
    reanudar();
  }
  document.addEventListener("DOMContentLoaded", arrancar);
})();
