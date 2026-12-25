/* Flujo de firma del trabajador: enlace personal, código por email, documentos, PIN. */
(function () {
  "use strict";
  const P = window.Portal;
  const $ = P.$;

  const token = new URLSearchParams(location.search).get("t") || "";
  const estado = { sesion: null, trabajador: null, documentos: [], indice: 0, pinPendiente: false, formulario: null, firma: null };

  function mostrar(id) {
    P.$$("main > section").forEach(s => s.classList.add("oculto"));
    $("#" + id).classList.remove("oculto");
    window.scrollTo(0, 0);
  }
  function error(msg) { $("#error-texto").textContent = msg; mostrar("p-error"); }

  async function cargarEnlace() {
    if (!token) { mostrar("p-sin-enlace"); return; }
    if (P.modoDemo()) { error("La web no está conectada al servidor todavía."); return; }
    try {
      const r = await P.api("tokenInfo", { t: token });
      $("#nombre").textContent = r.nombre;
      $("#n-pendientes").textContent = r.pendientes.length; $("#t-pendientes").textContent = r.pendientes.length === 1 ? "documento pendiente" : "documentos pendientes";
      $("#email-oculto").textContent = r.emailOculto;
      $("#email-oculto-2").textContent = r.emailOculto;
      $("#caduca").textContent = P.fechaLarga(r.caduca);
      $("#lista-pendientes").innerHTML = "<strong>Documentos:</strong><br>" + r.pendientes.map(d => "· " + P.esc(d.titulo)).join("<br>");
      if (r.soloPin) {
        estado.soloPin = true;
        $("#inicio-texto").innerHTML = "Este enlace sirve para " + (r.cambioPin ? "elegir un <strong>PIN nuevo</strong> para fichar" : "crear tu <strong>PIN de fichaje</strong>") + ". Para comprobar que eres tú, te enviaremos un código de verificación a <strong>" + P.esc(r.emailOculto) + "</strong>.";
        $("#lista-pendientes").innerHTML = r.pinPendiente ? "Después de escribir el código elegirás tu PIN de 4 cifras. Con tu email y ese PIN registrarás tu jornada." : "Ya tienes un PIN creado. Si lo has olvidado, pide a administración que te envíe un enlace nuevo.";
        if (!r.pinPendiente) $("#btn-pedir").disabled = true;
      } else if (!r.pendientes.length) { $("#lista-pendientes").innerHTML = "No tienes documentos pendientes con este enlace."; $("#btn-pedir").disabled = true; }
      mostrar("p-inicio");
    } catch (e) { error(e.message); }
  }

  async function pedirCodigo(btn) {
    P.ocupado(btn, true, "Enviando");
    try {
      await P.api("pedirCodigo", { t: token });
      P.toast("Código enviado. Revisa tu email.");
      mostrar("p-codigo");
      setTimeout(() => $("#codigo").focus(), 100);
    } catch (e) { P.toast(e.message, 6000); }
    P.ocupado(btn, false);
  }

  async function verificar() {
    const codigo = $("#codigo").value.replace(/\D/g, "");
    if (codigo.length !== 6) { P.toast("El código tiene 6 cifras."); return; }
    const btn = $("#btn-verificar");
    P.ocupado(btn, true, "Comprobando");
    try {
      const r = await P.api("verificarCodigo", { t: token, codigo: codigo });
      estado.sesion = r.sesion;
      estado.trabajador = r.trabajador;
      estado.documentos = r.documentos;
      estado.pinPendiente = !!r.pinPendiente;
      estado.indice = 0;
      siguiente();
    } catch (e) { P.toast(e.message, 6000); }
    P.ocupado(btn, false);
  }

  function siguiente() {
    if (estado.indice < estado.documentos.length) { mostrarDocumento(estado.documentos[estado.indice]); return; }
    if (estado.pinPendiente) { mostrar("p-pin"); return; }
    terminar();
  }
  // Al acabar se entra a fichar directamente: el código del correo ya ha comprobado quién es.
  function terminar(sesion) {
    if (sesion || estado.sesionFichar) P.pasoFichar.guardar(sesion || estado.sesionFichar, estado.trabajador.email);
    mostrar("p-fin");
  }

  function pintarProgreso() {
    const p = $("#progreso"); p.innerHTML = "";
    const total = estado.documentos.length + (estado.pinPendiente ? 1 : 0);
    for (let i = 0; i < total; i++) {
      const s = document.createElement("span");
      if (i < estado.indice) s.className = "hecho"; else if (i === estado.indice) s.className = "actual";
      p.appendChild(s);
    }
  }

  function mostrarDocumento(doc) {
    pintarProgreso();
    $("#doc-contador").textContent = "Documento " + (estado.indice + 1) + " de " + estado.documentos.length + " · versión " + doc.version;
    $("#doc-titulo").textContent = doc.titulo;
    $("#doc-intro").textContent = doc.intro || "";
    const texto = $("#doc-texto");
    texto.innerHTML = doc.html || "";
    texto.scrollTop = 0;

    const pdfCaja = $("#doc-pdf");
    if (doc.archivo && doc.archivo.base64) {
      const url = "data:application/pdf;base64," + doc.archivo.base64;
      $("#doc-pdf-visor").setAttribute("data", url);
      const a = $("#doc-pdf-descarga"); a.href = url; a.download = doc.archivo.nombre || "documento.pdf";
      pdfCaja.classList.remove("oculto");
    } else {
      pdfCaja.classList.add("oculto");
      $("#doc-pdf-visor").removeAttribute("data");
    }

    const campos = doc.campos || [];
    const caja = $("#doc-campos-caja");
    // Datos que ya conocemos (Modelo 145): se precargan y la persona solo los revisa.
    const tr = estado.trabajador || {}, conocidos = { nif: tr.dni, nombre: tr.nombre, apellidos: tr.apellidos }, iniciales = Object.assign({}, doc.iniciales || {});
    campos.forEach(c => { if (conocidos[c.id] && c.tipo === "texto") iniciales[c.id] = conocidos[c.id]; });
    if (campos.length) { caja.classList.remove("oculto"); estado.formulario = P.Formulario($("#doc-campos"), campos, iniciales); }
    else { caja.classList.add("oculto"); estado.formulario = null; }

    $("#chk-leido").checked = false;
    $("#chk-acepto").checked = false;
    $("#chk-acepto-texto").textContent = doc.textoAceptacion || "Acepto su contenido y firmo electrónicamente.";
    $("#doc-error").classList.add("oculto");
    estado.firma = P.PanelFirma($("#firma-panel"));
    $("#btn-firmar").textContent = estado.indice + 1 < estado.documentos.length ? "Firmar y continuar" : (estado.pinPendiente ? "Firmar y continuar" : "Firmar y terminar");
    mostrar("p-documento");
  }

  async function firmar() {
    const doc = estado.documentos[estado.indice];
    const errores = [];
    let valores = {};
    if (estado.formulario) {
      const faltan = estado.formulario.validar();
      if (faltan.length) errores.push("Falta por rellenar: " + faltan.join(", ") + ".");
      errores.push(...estado.formulario.formatos());
      valores = estado.formulario.leer();
    }
    if (!$("#chk-leido").checked) errores.push("Marca que has leído el documento.");
    if (!$("#chk-acepto").checked) errores.push("Marca la casilla de aceptación.");
    const cajaError = $("#doc-error");
    if (errores.length) { cajaError.innerHTML = errores.map(P.esc).join("<br>"); cajaError.classList.remove("oculto"); return; }
    cajaError.classList.add("oculto");

    const btn = $("#btn-firmar");
    P.ocupado(btn, true, "Generando el documento firmado");
    try {
      const ev = await P.evidencias();
      const r = await P.api("firmar", {
        sesion: estado.sesion,
        docId: doc.id,
        instancia: doc.instancia || "",
        valores: valores,
        firma: estado.firma.vacia() ? "" : estado.firma.imagen(),
        aceptado: true,
        evidencias: ev
      }, { timeoutMs: 120000 });
      P.toast("Firmado. Huella: " + (r.hash || "").slice(0, 12) + "…");
      if (r.sesionFichar) estado.sesionFichar = r.sesionFichar;
      estado.indice++;
      siguiente();
    } catch (e) {
      cajaError.textContent = e.message; cajaError.classList.remove("oculto");
    }
    P.ocupado(btn, false);
  }

  async function guardarPin() {
    const a = $("#pin1").value, b = $("#pin2").value;
    const err = $("#pin-error");
    if (!/^\d{4}$/.test(a)) { err.textContent = "El PIN debe tener exactamente 4 cifras."; err.classList.remove("oculto"); return; }
    if (a !== b) { err.textContent = "Los dos PIN no coinciden."; err.classList.remove("oculto"); return; }
    if (/^(\d)\1{3}$/.test(a) || a === "1234" || a === "0000") { err.textContent = "Elige un PIN menos evidente."; err.classList.remove("oculto"); return; }
    err.classList.add("oculto");
    const btn = $("#btn-pin");
    P.ocupado(btn, true, "Guardando");
    try {
      const r = await P.api("fijarPin", { sesion: estado.sesion, pin: a });
      estado.pinPendiente = false;
      P.almacen.set("email", estado.trabajador.email);
      if (estado.soloPin) { $("#fin-titulo").textContent = "PIN guardado"; $("#fin-texto").textContent = "Ya puedes fichar. Entra en la página de jornada con tu email y tu PIN para registrar tu entrada, tus pausas y tu salida."; }
      terminar(r.sesionFichar);
    } catch (e) { err.textContent = e.message; err.classList.remove("oculto"); }
    P.ocupado(btn, false);
  }

  document.addEventListener("DOMContentLoaded", () => {
    $("#btn-pedir").addEventListener("click", e => pedirCodigo(e.currentTarget));
    $("#btn-reenviar").addEventListener("click", e => pedirCodigo(e.currentTarget));
    $("#btn-verificar").addEventListener("click", verificar);
    $("#codigo").addEventListener("keydown", e => { if (e.key === "Enter") verificar(); });
    $("#btn-firmar").addEventListener("click", firmar);
    $("#btn-firma-limpiar").addEventListener("click", () => estado.firma && estado.firma.limpiar());
    $("#btn-pin").addEventListener("click", guardarPin);
    $("#volver-fichar").classList.toggle("oculto", !P.pasoFichar.hay());
    cargarEnlace();
  });
})();
