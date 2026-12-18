/* Panel de administración: trabajadores, enlaces de firma, firma de la empresa, jornada y alertas. */
(function () {
  "use strict";
  const P = window.Portal;
  const $ = P.$, el = P.el, esc = P.esc;
  const A = { sesion: null, catalogo: [], empresa: {}, admins: [], resumen: null, firmaEmpresa: null, jornada: null };

  const ESTADO_TEXTO = { OK: "Completo", PENDIENTE_EMPRESA: "Falta firma empresa", FALTA: "Falta", CADUCADO: "Caducado", VERSION_ANTIGUA: "Versión antigua", NO_APLICA: "No aplica" };
  const ESTADO_CLASE = { OK: "ok", PENDIENTE_EMPRESA: "aviso", FALTA: "error", CADUCADO: "error", VERSION_ANTIGUA: "error", NO_APLICA: "neutro" };

  function errorEn(id, msg) { const n = $("#" + id); if (!msg) { n.classList.add("oculto"); return; } n.textContent = msg; n.classList.remove("oculto"); }
  function pestana(p) {
    P.$$(".pestanas button").forEach(b => { b.classList.toggle("activa", b.dataset.p === p); b.setAttribute("aria-selected", b.dataset.p === p ? "true" : "false"); });
    P.$$(".tab").forEach(t => t.classList.toggle("oculto", t.id !== "t-" + p));
    if (p === "jornada" && !A.jornada) cargarJornada();
    if (p === "externos") pintarSelectoresEx();
    if (window.AdminJornada) window.AdminJornada.alAbrir(p);
  }
  function nombreCompleto(t) { return t.nombre + " " + t.apellidos; }
  function nombreCentro(t) { const c = A.org && (A.org.centros || []).find(x => x.id === t.centroId); return c ? c.nombre : (t.centro || ""); }
  function hayCentros() { return !!(A.org && (A.org.centros || []).length); }
  function opciones(sel, lista, vacio, actual) { const s = $(sel); s.innerHTML = ""; if (vacio !== null) s.appendChild(el("option", { value: "", text: vacio })); lista.forEach(o => s.appendChild(el("option", { value: o.id, text: o.nombre }))); s.value = actual || ""; if (s.selectedIndex < 0 && s.options.length) s.selectedIndex = 0; }
  function trabajadorPorId(id) { return (A.resumen.trabajadores || []).find(t => t.id === id); }

  // ---------- Sesión ----------
  async function entrarConRespuesta(r) {
    A.sesion = r.sesion; A.catalogo = r.catalogo; A.empresa = r.empresa; A.admins = r.admins; A.email = r.email || "";
    A.org = r.org || null; A.ambito = r.ambito || { global: true };
    await abrirPanel();
  }

  async function reanudar() {
    const s = P.almacen.get("adminSesion", null);
    if (!s || s.hasta < Date.now()) return false;
    try {
      const r = await P.api("adminLogin", { sesion: s.sesion });
      await entrarConRespuesta(r);
      return true;
    } catch (e) { P.almacen.del("adminSesion"); return false; }
  }

  function cerrar() { if (A.sesion) P.api("adminSalir", { sesion: A.sesion }).catch(() => {}); A.sesion = null; P.almacen.del("adminSesion"); $("#p-panel").classList.add("oculto"); $("#p-login").classList.remove("oculto"); }

  async function abrirPanel() {
    $("#p-login").classList.add("oculto"); $("#p-panel").classList.remove("oculto");
    $("#a-empresa").textContent = A.empresa.nombreComercial || "";
    const sel = $("#fe-email"); sel.innerHTML = "";
    if (A.empresa.firmanteEmail) sel.appendChild(el("option", { value: A.empresa.firmanteEmail, text: (A.empresa.firmanteNombre || "") + " · " + A.empresa.firmanteEmail }));
    $("#a-quien").textContent = A.email ? "· " + A.email : "";
    pintarEmpresa();
    await recargar();
  }

  async function recargar() {
    try {
      const r = await P.api("adminResumen", { sesion: A.sesion });
      A.resumen = r;
      $("#a-cuota").textContent = "· emails disponibles hoy: " + (r.cuotaEmail === undefined ? "?" : r.cuotaEmail);
      pintarMatriz(); pintarTrabajadores(); pintarSelectores(); pintarEnlaces(); pintarPendientes(); pintarAlertas();
      if (window.AdminJornada) window.AdminJornada.trasRecargar();
    } catch (e) { P.toast(e.message, 6000); if (/sesi/i.test(e.message)) cerrar(); }
  }

  // ---------- Resumen ----------
  function pintarMatriz() {
    const t = $("#tabla-matriz"); t.innerHTML = "";
    const docs = A.catalogo.filter(d => d.tipo !== "archivo" || d.id === "CONTRATO" || d.propio);
    const thead = el("thead", {}, [el("tr", {}, [el("th", { text: "Trabajador" })].concat(docs.map(d => el("th", { text: d.corto || d.titulo, title: d.titulo })).concat([el("th", { text: "Pendientes" })])))]);
    const tbody = el("tbody");
    (A.resumen.trabajadores || []).filter(x => x.estado === "ACTIVO").forEach(tr => {
      let pendientes = 0;
      const celdas = docs.map(d => {
        const e = (tr.docs && tr.docs[d.id]) || { estado: d.obligatorio ? "FALTA" : "NO_APLICA" };
        if (["FALTA", "CADUCADO", "VERSION_ANTIGUA", "PENDIENTE_EMPRESA"].indexOf(e.estado) >= 0) pendientes++;
        const titulo = ESTADO_TEXTO[e.estado] + (e.fecha ? " · " + P.fechaCorta(e.fecha) : "");
        return el("td", { class: "centro", title: titulo }, [el("span", { class: "semaforo " + ESTADO_CLASE[e.estado] })]);
      });
      tbody.appendChild(el("tr", {}, [el("td", { html: "<strong>" + esc(nombreCompleto(tr)) + "</strong><br><small>" + esc(tr.puesto || "") + "</small>" })].concat(celdas).concat([el("td", {}, [el("span", { class: "chip " + (pendientes ? "error" : "ok"), text: pendientes ? pendientes + " pendiente(s)" : "Al día" })])])));
    });
    if (!tbody.children.length) tbody.appendChild(el("tr", {}, [el("td", { colspan: docs.length + 2, class: "peq", text: "Todavía no hay trabajadores activos. Añádelos en la pestaña Trabajadores." })]));
    t.appendChild(thead); t.appendChild(tbody);
  }

  // ---------- Trabajadores ----------
  function pintarTrabajadores() {
    const tb = $("#tabla-trab tbody"); tb.innerHTML = "";
    (A.resumen.trabajadores || []).forEach(t => tb.appendChild(el("tr", {}, [
      el("td", { html: "<strong>" + esc(nombreCompleto(t)) + "</strong>" }),
      el("td", { text: t.dni }), el("td", { text: t.email }), el("td", { text: t.puesto || "" }), el("td", { text: nombreCentro(t) }),
      el("td", { text: t.fechaAlta ? P.fechaCorta(t.fechaAlta) : "" }),
      el("td", {}, [el("span", { class: "chip " + (t.estado === "ACTIVO" ? "ok" : "neutro"), text: t.suprimido ? "SUPRIMIDO" : t.archivado ? "BAJA (archivado)" : t.estado })]),
      el("td", {}, [el("span", { class: "chip " + (t.bloqueoMin ? "error" : t.tienePin ? "ok" : "aviso"), text: t.bloqueoMin ? "Bloqueado" : t.tienePin ? "Sí" : "No" })]),
      el("td", {}, [el("button", { class: "btn secundario peq", text: "Editar", onclick: () => editarTrabajador(t) }), " ", el("button", { class: "btn secundario peq", text: "Firmas", onclick: () => verFirmas(t) })])
    ])));
  }
  function editarTrabajador(t) {
    t = t || {};
    $("#form-trab-titulo").textContent = t.id ? "Editar trabajador" : "Nuevo trabajador";
    $("#tr-id").value = t.id || ""; $("#tr-nombre").value = t.nombre || ""; $("#tr-apellidos").value = t.apellidos || "";
    $("#tr-dni").value = t.dni || ""; $("#tr-email").value = t.email || ""; $("#tr-movil").value = t.movil || "";
    $("#tr-puesto").value = t.puesto || ""; $("#tr-centro").value = t.centro || ""; $("#tr-alta").value = (t.fechaAlta || "").slice(0, 10);
    $("#tr-estado").value = t.estado || "ACTIVO"; $("#tr-baja").value = (t.fechaBaja || "").slice(0, 10);
    const org = A.org || { centros: [], departamentos: [] };
    $("#tr-centro-texto").classList.toggle("oculto", hayCentros()); $("#tr-centro-lista").classList.toggle("oculto", !hayCentros());
    opciones("#tr-centro-id", (org.centros || []).filter(c => c.activo || c.id === t.centroId), "Sin centro", t.centroId);
    opciones("#tr-dep", (org.departamentos || []).filter(c => c.activo || c.id === t.departamentoId), "Sin departamento", t.departamentoId);
    $("#tr-jornada").value = t.jornada || ""; $("#tr-porcentaje").value = t.porcentaje === undefined ? "" : t.porcentaje; $("#tr-vac").value = t.vacacionesDias === undefined ? "" : t.vacacionesDias; $("#tr-codigo").value = t.codigo || "";
    const aj = t.ajustes || {};
    $("#tr-aj-canales").value = aj.canalesFichaje || ""; $("#tr-aj-geo").value = aj.geolocalizacion || ""; $("#tr-aj-saldo").value = aj.mostrarSaldoTrabajador || ""; $("#tr-aj-rec").value = aj.recordatorioFichar || ""; $("#tr-aj-fest").value = aj.festivosCalendarios || "";
    A.editando = t;
    if (window.AdminJornada) window.AdminJornada.horarioPersona(t);
    const bp = $("#btn-pin-trab"); bp.classList.toggle("oculto", !t.id || t.estado === "BAJA");
    bp.textContent = t.tienePin ? "Enviar enlace para cambiar el PIN" : "Enviar enlace para crear el PIN";
    const ar = $("#tr-archivo"), bs = $("#btn-suprimir-trab");
    const puedeSuprimir = !!(t.archivado && !t.suprimido && t.suprimirDesde && new Date(t.suprimirDesde) <= new Date());
    ar.classList.toggle("oculto", !t.archivado && !t.suprimido);
    ar.textContent = t.suprimido ? "Expediente suprimido: los datos personales se han borrado y la ficha ya no se puede editar."
      : t.archivado ? "Expediente archivado el " + P.fechaCorta(t.archivado) + ". Se conserva bloqueado hasta el " + P.fechaCorta(t.suprimirDesde) + (puedeSuprimir ? "; el plazo ya se ha cumplido y se puede suprimir." : "; hasta entonces no se puede suprimir.") + " Si vuelve a trabajar, cambia el estado a Activo."
      : "";
    bs.classList.toggle("oculto", !puedeSuprimir);
    $("#btn-guardar-trab").disabled = !!t.suprimido;
    const bd = $("#btn-desbloquear-trab"); bd.classList.toggle("oculto", !t.id || t.estado === "BAJA" || !t.bloqueoMin);
    bd.textContent = t.bloqueoMin ? "Desbloquear el fichaje (bloqueado " + t.bloqueoMin + " min más)" : "Desbloquear el fichaje";
    errorEn("tr-error", "");
    $("#form-trab-caja").classList.remove("oculto"); $("#firmas-trab-caja").classList.add("oculto");
    if (!t.id) $("#horario-trab-caja").classList.add("oculto");
    $("#form-trab-caja").scrollIntoView({ behavior: "smooth" });
  }
  async function guardarTrabajador() {
    const t = { id: $("#tr-id").value, nombre: $("#tr-nombre").value.trim(), apellidos: $("#tr-apellidos").value.trim(), dni: $("#tr-dni").value.trim().toUpperCase(), email: $("#tr-email").value.trim().toLowerCase(), movil: $("#tr-movil").value.trim(), puesto: $("#tr-puesto").value.trim(), centro: $("#tr-centro").value.trim(), fechaAlta: $("#tr-alta").value, estado: $("#tr-estado").value, fechaBaja: $("#tr-baja").value,
      departamentoId: $("#tr-dep").value, jornada: $("#tr-jornada").value, porcentaje: $("#tr-porcentaje").value, vacacionesDias: $("#tr-vac").value, codigo: $("#tr-codigo").value.trim(),
      ajustes: { canalesFichaje: $("#tr-aj-canales").value, geolocalizacion: $("#tr-aj-geo").value, mostrarSaldoTrabajador: $("#tr-aj-saldo").value, recordatorioFichar: $("#tr-aj-rec").value, festivosCalendarios: $("#tr-aj-fest").value.trim() } };
    if (hayCentros()) t.centroId = $("#tr-centro-id").value;
    if (!t.nombre || !t.apellidos || !t.dni || !t.email || !t.puesto) { errorEn("tr-error", "Faltan campos obligatorios."); return; }
    const btn = $("#btn-guardar-trab");
    P.ocupado(btn, true, "Guardando");
    try {
      const r = await P.api("adminTrabajador", { sesion: A.sesion, trabajador: t });
      if (r.archivado) P.toast("Guardado. Expediente archivado y bloqueado hasta el " + P.fechaCorta(r.archivado.suprimirDesde) + (r.archivado.enlacesAnulados ? "; enlaces pendientes anulados" : "") + ".", 8000);
      else if (r.reactivado) P.toast("Guardado. Expediente reactivado: necesitará un PIN nuevo para fichar.", 8000);
      else P.toast("Trabajador guardado.");
      $("#form-trab-caja").classList.add("oculto");
      await recargar();
    } catch (e) { errorEn("tr-error", e.message); }
    P.ocupado(btn, false);
  }
  async function enlacePinTrabajador(btn) {
    const t = A.editando; if (!t || !t.id) return;
    let restablecer = false;
    if (t.tienePin) {
      if (!confirm(t.nombre + " ya tiene PIN. Se borrará el actual y recibirá un enlace para elegir otro. (Si solo lo ha olvidado, también puede pedirlo él desde la página de fichar.) ¿Continuar?")) return;
      restablecer = true;
    }
    P.ocupado(btn, true, "Enviando");
    try {
      const r = await P.api("adminEnlacePin", { sesion: A.sesion, trabajadorId: t.id, restablecer: restablecer });
      P.toast("Enlace enviado a " + (r.email || t.email) + ".", 6000);
      await recargar();
    } catch (e) { errorEn("tr-error", e.message); }
    P.ocupado(btn, false);
  }
  async function suprimirTrabajador(btn) {
    const t = A.editando; if (!t || !t.id) return;
    const dni = prompt("Vas a suprimir el expediente de " + nombreCompleto(t) + ". La carpeta irá a la papelera de Drive (30 días para recuperarla) y sus datos personales se borrarán de la hoja. Esto no se puede deshacer desde el portal.\n\nAntes, comprueba que no hay ninguna reclamación, inspección ni procedimiento abierto con esta persona.\n\nPara confirmar, escribe su DNI:");
    if (dni === null) return;
    P.ocupado(btn, true, "Suprimiendo");
    try {
      await P.api("adminSuprimirExpediente", { sesion: A.sesion, trabajadorId: t.id, dni: dni });
      P.toast("Expediente suprimido.", 6000);
      $("#form-trab-caja").classList.add("oculto");
      await recargar();
    } catch (e) { errorEn("tr-error", e.message); }
    P.ocupado(btn, false);
  }
  async function desbloquearTrabajador(btn) {
    const t = A.editando; if (!t || !t.id) return;
    if (!confirm("Se ponen a cero los intentos fallidos de PIN de " + t.nombre + " y podrá volver a fichar en el momento. Hazlo solo si has comprobado que es esa persona quien lo pide. ¿Continuar?")) return;
    P.ocupado(btn, true, "Desbloqueando");
    try {
      await P.api("adminDesbloquearFichaje", { sesion: A.sesion, trabajadorId: t.id });
      P.toast(t.nombre + " ya puede volver a fichar.", 6000);
      btn.classList.add("oculto");
      await recargar();
    } catch (e) { errorEn("tr-error", e.message); }
    P.ocupado(btn, false);
  }
  async function verFirmas(t) {
    $("#firmas-trab-nombre").textContent = nombreCompleto(t);
    const tb = $("#tabla-firmas tbody"); tb.innerHTML = "<tr><td colspan='6' class='peq'>Cargando...</td></tr>";
    $("#firmas-trab-caja").classList.remove("oculto"); $("#form-trab-caja").classList.add("oculto");
    try {
      const r = await P.api("adminFirmas", { sesion: A.sesion, trabajadorId: t.id });
      tb.innerHTML = "";
      (r.firmas || []).forEach(f => tb.appendChild(el("tr", {}, [
        el("td", { text: P.fechaCorta(f.fecha) + " " + P.horaCorta(f.fecha) }), el("td", { text: f.titulo }), el("td", { text: f.version }),
        el("td", {}, [el("span", { class: "chip " + (f.estado === "COMPLETO" ? "ok" : "aviso"), text: f.estado === "COMPLETO" ? (f.externo ? "Firmado fuera del portal" : "Completo") : "Falta firma empresa" })]),
        el("td", { html: "<code style='font-size:0.75rem'>" + esc((f.hashFinal || f.hash || "").slice(0, 16)) + "…</code>" }),
        el("td", {}, [f.url ? el("a", { href: f.url, target: "_blank", rel: "noopener", text: f.externo ? "Abrir documento" : "Abrir PDF" }) : null])
      ])));
      if (!tb.children.length) tb.innerHTML = "<tr><td colspan='6' class='peq'>Sin documentos firmados.</td></tr>";
    } catch (e) { tb.innerHTML = "<tr><td colspan='6'>" + esc(e.message) + "</td></tr>"; }
  }

  // ---------- Documentación ya firmada ----------
  const EX = { archivo: null, ia: null, url: null };
  const DUDA_TEXTO = { trabajador: "el trabajador", documento: "el tipo de documento", fechaFirma: "la fecha de firma", firmas: "las firmas" };
  function leerArchivoEx(file) {
    return new Promise((ok, ko) => {
      if (!/^(application\/pdf|image\/jpeg|image\/png)$/.test(file.type)) return ko(new Error("Solo se admiten PDF, JPG o PNG."));
      if (/^image\//.test(file.type)) {
        const img = new Image(); const url = URL.createObjectURL(file);
        img.onload = () => {
          const max = 2000, f = Math.min(1, max / Math.max(img.width, img.height));
          const c = document.createElement("canvas"); c.width = Math.round(img.width * f); c.height = Math.round(img.height * f);
          c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
          const dataUrl = c.toDataURL("image/jpeg", 0.85); URL.revokeObjectURL(url);
          ok({ nombre: file.name.replace(/\.[^.]+$/, "") + ".jpg", tipo: "image/jpeg", base64: dataUrl.split(",")[1] });
        };
        img.onerror = () => { URL.revokeObjectURL(url); ko(new Error("No se pudo leer la imagen.")); };
        img.src = url;
      } else {
        if (file.size > 9 * 1024 * 1024) return ko(new Error("El archivo supera 9 MB."));
        const fr = new FileReader();
        fr.onload = () => ok({ nombre: file.name, tipo: "application/pdf", base64: String(fr.result).split(",")[1] });
        fr.onerror = () => ko(new Error("No se pudo leer el archivo.")); fr.readAsDataURL(file);
      }
    });
  }
  function vistaEx() {
    const v = $("#ex-vista"); v.innerHTML = "";
    if (EX.url) URL.revokeObjectURL(EX.url);
    const bytes = Uint8Array.from(atob(EX.archivo.base64), c => c.charCodeAt(0));
    EX.url = URL.createObjectURL(new Blob([bytes], { type: EX.archivo.tipo }));
    v.appendChild(EX.archivo.tipo === "application/pdf" ? el("iframe", { src: EX.url, title: "Vista del documento" }) : el("img", { src: EX.url, alt: "Vista del documento" }));
  }
  function pintarSelectoresEx() {
    const s = $("#ex-trab"); const actual = s.value; s.innerHTML = "";
    s.appendChild(el("option", { value: "", text: "Elige el trabajador" }));
    ((A.resumen && A.resumen.trabajadores) || []).filter(t => !t.suprimido).forEach(t => s.appendChild(el("option", { value: t.id, text: nombreCompleto(t) + " · " + t.dni + (t.estado === "BAJA" ? " (baja)" : "") })));
    s.value = actual;
    const d = $("#ex-doc"); if (d.children.length) return;
    d.appendChild(el("option", { value: "", text: "Elige el tipo" }));
    A.catalogo.forEach(c => d.appendChild(el("option", { value: c.id, text: c.id === "ARCHIVO" ? "Otro documento" : c.titulo })));
  }
  function abrirFichaEx(p, trabajadorId, coincidencia) {
    pintarSelectoresEx();
    p = p || {};
    $("#ex-trab").value = trabajadorId || "";
    $("#ex-doc").value = p.documento || "";
    $("#ex-titulo").value = p.documento === "ARCHIVO" ? (p.tituloDocumento || "") : "";
    $("#ex-fecha").value = /^\d{4}-\d{2}-\d{2}$/.test(p.fechaFirma || "") ? p.fechaFirma : "";
    $("#ex-empresa").checked = p.firmadoEmpresa === true;
    $("#ex-datos").value = (p.datosClave || []).join("\n");
    $("#ex-leido-trab").textContent = EX.ia ? "Leído: " + ([p.trabajadorNombre, p.trabajadorDni].filter(Boolean).join(" · ") || "nada") + (coincidencia ? " (coincide por " + (coincidencia === "dni" ? "DNI" : "nombre") + ")" : " (sin coincidencia: elígelo)") : "";
    $("#ex-leido-firmas").textContent = EX.ia ? "Leído: firma del trabajador " + (p.firmadoTrabajador ? "visible" : "no visible") + ", de la empresa " + (p.firmadoEmpresa ? "visible" : "no visible") + "." : "";
    $("#ex-notas").textContent = p.notas ? "Nota de la IA: " + p.notas : "";
    const dudas = (p.dudas || []).slice();
    if (EX.ia && !p.firmadoTrabajador && dudas.indexOf("firmas") < 0) dudas.push("firmas");
    P.$$("#ex-ficha [data-duda]").forEach(c => c.classList.toggle("duda", dudas.indexOf(c.dataset.duda) >= 0));
    const aviso = $("#ex-aviso");
    if (EX.ia && p.legible === false) { aviso.textContent = "La IA no ha podido leer el documento o no parece un documento laboral. Rellena la ficha a mano si es correcto."; aviso.classList.remove("oculto"); }
    else if (dudas.length) { aviso.textContent = "Revisa con atención: " + dudas.map(x => DUDA_TEXTO[x] || x).join(", ") + "."; aviso.classList.remove("oculto"); }
    else if (EX.ia) { aviso.textContent = "La IA ha leído el documento sin dudas. Compruébalo con la vista de la derecha antes de guardar."; aviso.classList.remove("oculto"); }
    else aviso.classList.add("oculto");
    errorEn("ex-error2", "");
    vistaEx();
    $("#ex-ficha").classList.remove("oculto");
    $("#ex-ficha").scrollIntoView({ behavior: "smooth", block: "start" });
  }
  async function elegirArchivoEx(input) {
    errorEn("ex-error", ""); EX.archivo = null; EX.ia = null;
    $("#ex-ficha").classList.add("oculto");
    $("#btn-ex-leer").disabled = true; $("#btn-ex-manual").disabled = true;
    const f = input.files && input.files[0]; if (!f) return;
    try { EX.archivo = await leerArchivoEx(f); $("#btn-ex-leer").disabled = false; $("#btn-ex-manual").disabled = false; }
    catch (e) { errorEn("ex-error", e.message); input.value = ""; }
  }
  async function leerConIAEx(btn) {
    if (!EX.archivo) return;
    errorEn("ex-error", ""); P.ocupado(btn, true, "Leyendo");
    try {
      const r = await P.api("adminLeerFirmado", { sesion: A.sesion, archivo: EX.archivo }, { timeoutMs: 180000 });
      EX.ia = { modelo: r.modelo, propuesta: r.propuesta };
      abrirFichaEx(r.propuesta, r.trabajadorId, r.coincidencia);
    } catch (e) { errorEn("ex-error", e.message + " Puedes rellenar la ficha a mano."); }
    P.ocupado(btn, false);
  }
  async function guardarEx(btn) {
    errorEn("ex-error2", "");
    const datos = { sesion: A.sesion, archivo: EX.archivo, trabajadorId: $("#ex-trab").value, docId: $("#ex-doc").value, titulo: $("#ex-titulo").value.trim(),
      fechaFirma: $("#ex-fecha").value, firmadoEmpresa: $("#ex-empresa").checked, datosClave: $("#ex-datos").value, ia: EX.ia };
    if (!datos.trabajadorId) return errorEn("ex-error2", "Elige el trabajador.");
    if (!datos.docId) return errorEn("ex-error2", "Elige el tipo de documento.");
    if (!datos.fechaFirma) return errorEn("ex-error2", "Indica la fecha de firma.");
    const t = trabajadorPorId(datos.trabajadorId);
    if (!confirm("¿Guardar este documento en el expediente de " + (t ? nombreCompleto(t) : "este trabajador") + "?")) return;
    P.ocupado(btn, true, "Guardando");
    try {
      await P.api("adminGuardarFirmado", datos, { timeoutMs: 120000 });
      P.toast("Documento guardado en el expediente de " + (t ? nombreCompleto(t) : "el trabajador") + ".", 6000);
      cancelarEx();
      await recargar();
    } catch (e) { errorEn("ex-error2", e.message); }
    P.ocupado(btn, false);
  }
  function cancelarEx() {
    EX.archivo = null; EX.ia = null;
    if (EX.url) { URL.revokeObjectURL(EX.url); EX.url = null; }
    $("#ex-archivo").value = ""; $("#ex-ficha").classList.add("oculto"); $("#ex-vista").innerHTML = "";
    $("#btn-ex-leer").disabled = true; $("#btn-ex-manual").disabled = true;
  }

  // ---------- Enlaces ----------
  function pintarSelectores() {
    ["#en-trab", "#jm-trab"].forEach(sel => {
      const s = $(sel); s.innerHTML = "";
      (A.resumen.trabajadores || []).filter(t => t.estado === "ACTIVO").forEach(t => s.appendChild(el("option", { value: t.id, text: nombreCompleto(t) })));
    });
    const jo = $("#jo-trab"); const actual = jo.value; jo.innerHTML = ""; jo.appendChild(el("option", { value: "", text: "Todos los trabajadores" }));
    (A.resumen.trabajadores || []).forEach(t => jo.appendChild(el("option", { value: t.id, text: nombreCompleto(t) })));
    jo.value = actual;
    const ji = $("#ji-trab"); const actualJi = ji.value; ji.innerHTML = ""; ji.appendChild(el("option", { value: "", text: "Todos los trabajadores" }));
    (A.resumen.trabajadores || []).forEach(t => ji.appendChild(el("option", { value: t.id, text: nombreCompleto(t) })));
    ji.value = actualJi;
    const docs = $("#en-docs"); docs.innerHTML = "";
    A.catalogo.forEach(d => {
      const input = el("input", { type: "checkbox", value: d.id, id: "en-doc-" + d.id });
      docs.appendChild(el("label", { class: "check" }, [input, el("span", { html: esc(d.titulo) + " <small>v" + esc(d.version) + (d.obligatorio ? " · obligatorio" : "") + (d.firmaEmpresa ? " · firma empresa" : "") + "</small>" })]));
    });
    docs.addEventListener("change", actualizarDatosEnlace);
    actualizarDatosEnlace();
  }
  function docsMarcados() { return P.$$("#en-docs input:checked").map(i => i.value); }
  function actualizarDatosEnlace() {
    const m = docsMarcados();
    $("#en-datos-epis").classList.toggle("oculto", m.indexOf("EPIS") < 0);
    $("#en-datos-contrato").classList.toggle("oculto", m.indexOf("CONTRATO") < 0);
    $("#en-datos-archivo").classList.toggle("oculto", m.indexOf("ARCHIVO") < 0);
  }
  function marcarDocs(ids) { P.$$("#en-docs input").forEach(i => { i.checked = ids.indexOf(i.value) >= 0; }); actualizarDatosEnlace(); }
  function marcarPendientes() {
    const t = trabajadorPorId($("#en-trab").value); if (!t) return;
    marcarDocs(A.catalogo.filter(d => { const e = t.docs && t.docs[d.id]; return d.obligatorio && (!e || ["FALTA", "CADUCADO", "VERSION_ANTIGUA"].indexOf(e.estado) >= 0); }).map(d => d.id));
  }
  function leerArchivo(input, maxMb) {
    return new Promise((res, rej) => {
      const f = input.files && input.files[0];
      if (!f) return res(null);
      if (f.size > maxMb * 1024 * 1024) return rej(new Error("El archivo supera " + maxMb + " MB."));
      const r = new FileReader();
      r.onload = () => res({ nombre: f.name, base64: String(r.result).split(",")[1] });
      r.onerror = () => rej(new Error("No se pudo leer el archivo."));
      r.readAsDataURL(f);
    });
  }
  async function crearEnlace() {
    errorEn("en-error", ""); $("#en-ok").classList.add("oculto");
    const docs = docsMarcados();
    const trabajadorId = $("#en-trab").value;
    if (!trabajadorId) { errorEn("en-error", "Selecciona un trabajador."); return; }
    if (!docs.length) { errorEn("en-error", "Marca al menos un documento."); return; }
    const datos = {}, archivos = {};
    try {
      if (docs.indexOf("EPIS") >= 0) {
        const items = $("#en-epis").value.split("\n").map(l => l.trim()).filter(Boolean).map(l => { const p = l.split(","); return { equipo: p[0].trim(), unidades: (p[1] || "1").trim() }; });
        if (!items.length) throw new Error("Indica los equipos de protección entregados.");
        datos.EPIS = { items: items };
      }
      if (docs.indexOf("CONTRATO") >= 0) { const a = await leerArchivo($("#en-contrato"), 4); if (!a) throw new Error("Adjunta el PDF del contrato."); archivos.CONTRATO = a; }
      if (docs.indexOf("ARCHIVO") >= 0) {
        const a = await leerArchivo($("#en-archivo"), 4); if (!a) throw new Error("Adjunta el PDF del documento externo.");
        const titulo = $("#en-archivo-titulo").value.trim(); if (!titulo) throw new Error("Pon un título al documento externo.");
        archivos.ARCHIVO = a; datos.ARCHIVO = { titulo: titulo };
      }
    } catch (e) { errorEn("en-error", e.message); return; }
    const btn = $("#btn-crear-enlace");
    P.ocupado(btn, true, "Creando");
    try {
      const r = await P.api("adminCrearEnlace", { sesion: A.sesion, trabajadorId: trabajadorId, docs: docs, datos: datos, archivos: archivos, diasValidez: Number($("#en-dias").value), enviar: $("#en-enviar").checked }, { timeoutMs: 120000 });
      const ok = $("#en-ok");
      ok.innerHTML = (r.enviado ? "Enlace creado y enviado por email. " : "Enlace creado (no enviado). ") + "Si necesitas pasarlo por otro medio: <a href='" + esc(r.url) + "' target='_blank' rel='noopener'>" + esc(r.url) + "</a>";
      ok.classList.remove("oculto");
      $("#en-contrato").value = ""; $("#en-archivo").value = "";
      await recargar();
    } catch (e) { errorEn("en-error", e.message); }
    P.ocupado(btn, false);
  }
  function pintarEnlaces() {
    const tb = $("#tabla-enlaces tbody"); tb.innerHTML = "";
    (A.resumen.enlaces || []).forEach(en => tb.appendChild(el("tr", {}, [
      el("td", { text: en.nombre }), el("td", { text: en.soloPin ? "Crear PIN de fichaje" : (en.docs || []).join(", ") }),
      el("td", { text: P.fechaCorta(en.creado) }), el("td", { text: P.fechaCorta(en.caduca) }),
      el("td", {}, [el("span", { class: "chip " + (en.estado === "ACTIVO" ? "ok" : en.estado === "COMPLETADO" ? "neutro" : "error"), text: en.estado })]),
      el("td", {}, en.estado === "ACTIVO" ? [
        el("button", { class: "btn secundario peq", text: "Reenviar", onclick: async e => { P.ocupado(e.currentTarget, true, "Enviando"); try { await P.api("adminReenviarEnlace", { sesion: A.sesion, token: en.token }); P.toast("Reenviado."); } catch (err) { P.toast(err.message, 6000); } await recargar(); } }), " ",
        el("button", { class: "btn secundario peq", text: "Copiar", onclick: () => { navigator.clipboard && navigator.clipboard.writeText(en.url); P.toast("Enlace copiado."); } }), " ",
        el("button", { class: "btn secundario peq", text: "Anular", onclick: async () => { if (!confirm("¿Anular este enlace?")) return; try { await P.api("adminAnularEnlace", { sesion: A.sesion, token: en.token }); await recargar(); } catch (err) { P.toast(err.message, 6000); } } })
      ] : [])
    ])));
    if (!tb.children.length) tb.innerHTML = "<tr><td colspan='6' class='peq'>No hay enlaces.</td></tr>";
  }

  // ---------- Firma de la empresa ----------
  function pintarPendientes() {
    const pend = A.resumen.pendientesEmpresa || [];
    const chip = $("#n-empresa"); chip.textContent = pend.length; chip.classList.toggle("oculto", !pend.length);
    const tb = $("#tabla-pend tbody"); tb.innerHTML = "";
    pend.forEach(p => tb.appendChild(el("tr", {}, [
      el("td", {}, [el("input", { type: "checkbox", value: p.firmaId, class: "pend-chk" })]),
      el("td", { text: p.nombre }), el("td", { text: p.titulo }), el("td", { text: P.fechaCorta(p.fecha) + " " + P.horaCorta(p.fecha) })
    ])));
    if (!pend.length) tb.innerHTML = "<tr><td colspan='4' class='peq'>No hay documentos pendientes de la firma de la empresa.</td></tr>";
    if (!A.firmaEmpresa) A.firmaEmpresa = P.PanelFirma($("#fe-firma"));
  }
  async function pedirCodigoEmpresa(btn) {
    const email = $("#fe-email").value;
    P.ocupado(btn, true, "Enviando");
    try { await P.api("adminPedirCodigoEmpresa", { sesion: A.sesion, email: email }); P.toast("Código enviado a " + email + "."); } catch (e) { errorEn("fe-error", e.message); }
    P.ocupado(btn, false);
  }
  async function firmarEmpresa() {
    errorEn("fe-error", "");
    const ids = P.$$(".pend-chk:checked").map(i => i.value);
    const codigo = $("#fe-codigo").value.replace(/\D/g, "");
    if (!ids.length) { errorEn("fe-error", "Selecciona al menos un documento."); return; }
    if (codigo.length !== 6) { errorEn("fe-error", "Introduce el código de 6 cifras que has recibido."); return; }
    if (A.firmaEmpresa.vacia()) { errorEn("fe-error", "Dibuja la firma."); return; }
    const btn = $("#btn-fe-firmar");
    P.ocupado(btn, true, "Firmando " + ids.length + " documento(s)");
    try {
      const ev = await P.evidencias();
      const r = await P.api("adminFirmarEmpresa", { sesion: A.sesion, email: $("#fe-email").value, codigo: codigo, firma: A.firmaEmpresa.imagen(), firmaIds: ids, evidencias: ev }, { timeoutMs: 300000 });
      P.toast("Firmados " + r.firmadas + " documento(s).");
      $("#fe-codigo").value = ""; A.firmaEmpresa.limpiar();
      await recargar();
    } catch (e) { errorEn("fe-error", e.message); }
    P.ocupado(btn, false);
  }

  // ---------- Jornada ----------
  async function cargarJornada() {
    const mes = $("#jo-mes").value, trabajadorId = $("#jo-trab").value;
    const tb = $("#tabla-jornada tbody"); tb.innerHTML = "<tr><td colspan='9' class='peq'>Cargando...</td></tr>";
    try {
      const f = window.AdminJornada ? window.AdminJornada.filtros() : {};
      const r = await P.api("adminJornada", Object.assign({ sesion: A.sesion, mes: mes, trabajadorId: trabajadorId }, f));
      A.jornada = r; pintarJornada();
    } catch (e) { tb.innerHTML = "<tr><td colspan='9'>" + esc(e.message) + "</td></tr>"; }
  }
  function pintarJornada() {
    const r = A.jornada; if (!r) return;
    const tb = $("#tabla-jornada tbody"); tb.innerHTML = "";
    const todos = $("#jo-todos").checked;
    let total = 0;
    (r.resumen || []).forEach(res => ((todos && res.calendario) ? res.calendario.filter(d => !d.fueraContrato) : (res.dias || [])).forEach(d => {
      total += d.trabajadoMin || 0;
      tb.appendChild(el("tr", {}, [
        el("td", { text: res.nombre }), el("td", { text: P.diaCorto(d.fecha) + " · " + P.fechaCorta(P.fechaDeClave(d.fecha)) }),
        el("td", { class: "peq", text: d.ausencia || d.festivo || d.tramosTeoricos || (d.flexible ? P.minutosATexto(d.teoricoMin) + " flex." : "") }),
        el("td", { text: d.entrada ? P.horaCorta(d.entrada) : "" }), el("td", { text: d.salida ? P.horaCorta(d.salida) : "" }),
        el("td", { text: d.pausaMin ? P.minutosATexto(d.pausaMin) : "" }), el("td", { class: "num", text: d.registros ? P.minutosATexto(d.trabajadoMin) : "" }),
        el("td", { class: "num " + (d.saldoMin < 0 ? "neg" : d.saldoMin > 0 ? "pos" : ""), text: d.computa && d.saldoMin ? P.saldoATexto(d.saldoMin) : "" }),
        el("td", {}, [d.incidencia ? el("span", { class: "chip aviso", text: d.incidencia }) : null, d.corregido ? el("span", { class: "chip neutro", text: "corregido" }) : null, d.cambio ? el("span", { class: "chip neutro", text: "cambio de horario", title: d.cambio }) : null])
      ]));
    }));
    if (!tb.children.length) tb.innerHTML = "<tr><td colspan='9' class='peq'>Sin registros en este mes.</td></tr>";
    $("#jo-totales").textContent = "Total: " + P.minutosATexto(total) + ". " + (r.resumen || []).map(x => x.nombre + ": " + P.minutosATexto(x.totalMin) + (x.sinHorario ? "" : " (saldo del mes " + P.saldoATexto(x.saldoMin) + ")") + (x.cerrado ? " · cerrado" : "")).join(" · ");
  }
  function descargarCsv() {
    if (!A.jornada) return;
    const filas = [["Trabajador", "DNI", "Fecha", "Entrada", "Salida", "Pausas (min)", "Trabajado (min)", "Incidencia", "Corregido"]];
    (A.jornada.resumen || []).forEach(res => (res.dias || []).forEach(d => filas.push([res.nombre, res.dni || "", d.fecha.slice(0, 10), d.entrada ? P.horaCorta(d.entrada) : "", d.salida ? P.horaCorta(d.salida) : "", Math.round(d.pausaMin || 0), Math.round(d.trabajadoMin || 0), d.incidencia || "", d.corregido ? "sí" : ""])));
    const csv = "﻿" + filas.map(f => f.map(v => '"' + String(v).replace(/"/g, '""') + '"').join(";")).join("\r\n");
    const a = el("a", { href: URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" })), download: "jornada-" + $("#jo-mes").value + ".csv" });
    document.body.appendChild(a); a.click(); a.remove();
  }
  async function descargarInspeccion(btn) {
    errorEn("ji-error", "");
    const desde = $("#ji-desde").value, hasta = $("#ji-hasta").value;
    if (!desde || !hasta || desde > hasta) { errorEn("ji-error", "Indica el periodo: fecha de inicio y de fin."); return; }
    btn.disabled = true;
    try {
      const r = await P.api("adminJornadaInspeccion", { sesion: A.sesion, desde: desde, hasta: hasta, trabajadorId: $("#ji-trab").value });
      const a = el("a", { href: URL.createObjectURL(new Blob([r.csv], { type: "text/csv;charset=utf-8" })), download: r.nombre });
      document.body.appendChild(a); a.click(); a.remove();
      P.toast("Registro descargado: " + r.fichajes + " fichajes.");
    } catch (e) { errorEn("ji-error", e.message); }
    btn.disabled = false;
  }
  async function guardarManual() {
    errorEn("jm-error", "");
    const d = { trabajadorId: $("#jm-trab").value, fecha: $("#jm-fecha").value, hora: $("#jm-hora").value, tipo: $("#jm-tipo").value, nota: $("#jm-nota").value.trim(), solicitudId: $("#jm-solicitud").value };
    if (!d.trabajadorId || !d.fecha || !d.hora || !d.nota) { errorEn("jm-error", "Rellena trabajador, fecha, hora y motivo."); return; }
    const btn = $("#btn-jm-guardar");
    P.ocupado(btn, true, "Guardando");
    try { await P.api("adminFicharManual", Object.assign({ sesion: A.sesion }, d)); P.toast(d.solicitudId ? "Corrección guardada y solicitud resuelta." : "Corrección guardada."); $("#jm-nota").value = ""; $("#jm-solicitud").value = ""; A.jornada = null; await cargarJornada(); if (window.AdminJornada) window.AdminJornada.refrescarPendientes(); } catch (e) { errorEn("jm-error", e.message); }
    P.ocupado(btn, false);
  }

  // ---------- Alertas y empresa ----------
  function pintarAlertas() {
    const tb = $("#tabla-alertas tbody"); tb.innerHTML = "";
    (A.resumen.alertas || []).forEach(a => tb.appendChild(el("tr", {}, [el("td", { text: P.fechaCorta(a.fecha) + " " + P.horaCorta(a.fecha) }), el("td", { text: a.tipo }), el("td", { text: a.trabajador || "" }), el("td", { text: a.detalle })])));
    if (!tb.children.length) tb.innerHTML = "<tr><td colspan='4' class='peq'>Sin alertas registradas.</td></tr>";
  }
  async function revisarAlertas(btn) {
    P.ocupado(btn, true, "Revisando");
    try { const r = await P.api("adminAlertas", { sesion: A.sesion }, { timeoutMs: 120000 }); const n = $("#alertas-informe"); n.innerHTML = esc(r.informe).replace(/\n/g, "<br>"); n.classList.remove("oculto"); await recargar(); } catch (e) { P.toast(e.message, 6000); }
    P.ocupado(btn, false);
  }
  function pintarEmpresa() {
    const e = A.empresa || {};
    $("#empresa-datos").innerHTML = ["nombreComercial", "razonSocial", "cif", "direccion", "emailDatos", "firmanteNombre", "firmanteDni", "firmanteCargo", "firmanteEmail", "servicioPrevencion", "gestoria"].map(k => "<strong>" + k + ":</strong> " + esc(e[k] || "")).join("<br>");
  }

  window.AdminPortal = { A: A, recargar: recargar, pintarTrabajadores: pintarTrabajadores, nombreCompleto: nombreCompleto, nombreCentro: nombreCentro, errorEn: errorEn, pestana: pestana, cargarJornada: cargarJornada, opciones: opciones };

  // ---------- Arranque ----------
  document.addEventListener("DOMContentLoaded", async () => {
    const acceso = P.loginAdmin(entrarConRespuesta);
    P.alCaducar = () => { cerrar(); acceso.error("La sesión ha caducado. Vuelve a entrar."); };
    $("#btn-cerrar").addEventListener("click", cerrar);
    $("#btn-recargar").addEventListener("click", recargar);
    $("#pestanas").addEventListener("click", e => { const b = e.target.closest("button"); if (b) pestana(b.dataset.p); });
    $("#btn-nuevo-trab").addEventListener("click", () => editarTrabajador(null));
    $("#btn-guardar-trab").addEventListener("click", guardarTrabajador);
    $("#btn-cancelar-trab").addEventListener("click", () => $("#form-trab-caja").classList.add("oculto"));
    $("#btn-pin-trab").addEventListener("click", e => enlacePinTrabajador(e.currentTarget));
    $("#btn-desbloquear-trab").addEventListener("click", e => desbloquearTrabajador(e.currentTarget));
    $("#btn-suprimir-trab").addEventListener("click", e => suprimirTrabajador(e.currentTarget));
    $("#btn-docs-pendientes").addEventListener("click", marcarPendientes);
    $("#btn-docs-alta").addEventListener("click", () => marcarDocs(A.catalogo.filter(d => d.paqueteAlta).map(d => d.id)));
    $("#btn-docs-ninguno").addEventListener("click", () => marcarDocs([]));
    $("#btn-crear-enlace").addEventListener("click", crearEnlace);
    $("#pend-todos").addEventListener("change", e => P.$$(".pend-chk").forEach(c => { c.checked = e.target.checked; }));
    $("#btn-fe-codigo").addEventListener("click", e => pedirCodigoEmpresa(e.currentTarget));
    $("#btn-fe-limpiar").addEventListener("click", () => A.firmaEmpresa && A.firmaEmpresa.limpiar());
    $("#btn-fe-firmar").addEventListener("click", firmarEmpresa);
    const d = new Date(); $("#jo-mes").value = d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0"); $("#jm-fecha").value = d.toISOString().slice(0, 10);
    $("#btn-jo-cargar").addEventListener("click", cargarJornada);
    $("#btn-jo-csv").addEventListener("click", descargarCsv);
    $("#jo-todos").addEventListener("change", pintarJornada);
    $("#btn-jm-guardar").addEventListener("click", guardarManual);
    $("#ji-desde").value = d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-01"; $("#ji-hasta").value = d.toISOString().slice(0, 10);
    $("#btn-ji-descargar").addEventListener("click", e => descargarInspeccion(e.currentTarget));
    $("#btn-alertas").addEventListener("click", e => revisarAlertas(e.currentTarget));
    $("#ex-archivo").addEventListener("change", e => elegirArchivoEx(e.target));
    $("#btn-ex-leer").addEventListener("click", e => leerConIAEx(e.currentTarget));
    $("#btn-ex-manual").addEventListener("click", () => { EX.ia = null; abrirFichaEx({}, "", ""); });
    $("#btn-ex-guardar").addEventListener("click", e => guardarEx(e.currentTarget));
    $("#btn-ex-cancelar").addEventListener("click", cancelarEx);
    if (P.modoDemo()) { acceso.error("La web no está conectada al servidor todavía (falta API_URL en config.js)."); return; }
    await reanudar();
  });
})();
