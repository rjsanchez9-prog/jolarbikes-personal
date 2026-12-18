/* Alta de una empresa por autoservicio (2.6.0). El cliente abre el enlace personal (alta.html?t=...),
   rellena sus datos paso a paso y firma los contratos. No usa sesión: el enlace es la llave, y caduca. */
(function () {
  "use strict";
  const P = window.Portal, C = window.CONFIG || {}, el = P.el, $ = P.$;
  C.EMPRESA = ""; // el alta siempre va a la instalación principal, aunque este navegador recuerde otra empresa
  const T = new URLSearchParams(location.search).get("t") || "";
  const PASOS = [
    { id: "servicio", titulo: "Pack" },
    { id: "empresa", titulo: "Empresa" },
    { id: "administracion", titulo: "Quién firma y administra" },
    { id: "marca", titulo: "Marca", opcional: true },
    { id: "centros", titulo: "Centros" },
    { id: "horario", titulo: "Horario" },
    { id: "documentos", titulo: "Documentos" },
    { id: "firma", titulo: "Revisar y firmar" }
  ];
  const DIAS = ["Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado", "Domingo"];
  let INFO = null, actual = 0;
  // Demostración sin servidor (alta.html?t=demostracion): datos inventados en memoria, nada se guarda.
  const DEMO = T === "demostracion";
  const DEMO_SRV = {
    info: { codigo: "ciclos-ejemplo", nombre: "Ciclos Ejemplo", estado: "INVITADA", caduca: new Date(Date.now() + 26 * 864e5).toISOString(), contacto: "ge***@ejemplo.es", secciones: {}, completas: [], obligatorias: ["empresa", "administracion", "centros", "horario"], firmado: null, devolucion: null, planInvitacion: "MODULOS:FICHAJE",
      catalogo: [{ id: "REGISTRO_JORNADA", titulo: "Información sobre el registro de jornada", obligatorio: true }, { id: "POLITICA_DATOS", titulo: "Información sobre protección de datos", obligatorio: true }, { id: "MODELO_145", titulo: "Modelo 145 (datos para la retención del IRPF)", obligatorio: false }, { id: "CONFIDENCIALIDAD", titulo: "Compromiso de confidencialidad", obligatorio: false }],
      plantillas: [{ id: "COMERCIO", nombre: "Comercio (partida, lunes a sábado)", dias: ["09:30-13:30, 17:00-20:30", "09:30-13:30, 17:00-20:30", "09:30-13:30, 17:00-20:30", "09:30-13:30, 17:00-20:30", "09:30-13:30, 17:00-20:30", "10:00-14:00", ""] }, { id: "OFICINA", nombre: "Oficina (lunes a viernes)", dias: ["08:00-14:00, 15:00-17:00", "08:00-14:00, 15:00-17:00", "08:00-14:00, 15:00-17:00", "08:00-14:00, 15:00-17:00", "08:00-14:00, 15:00-17:00", "", ""] }, { id: "INTENSIVA", nombre: "Jornada intensiva (lunes a viernes)", dias: ["08:00-15:00", "08:00-15:00", "08:00-15:00", "08:00-15:00", "08:00-15:00", "", ""] }] },
    altaInfo() { return JSON.parse(JSON.stringify(this.info)); },
    altaGuardar(d) {
      if (d.seccion === "empresa" && !d.datos.razonSocial) throw new Error("Escribe la razón social.");
      if (d.seccion === "centros") d.datos.lista.forEach(c => { c.festivos = String(c.festivosTexto || "").split(/\n/).filter(x => x.trim()).map(l => ({ fecha: l.split(";")[0].trim(), descripcion: (l.split(";")[1] || "Festivo local").trim() })); });
      this.info.secciones[d.seccion] = d.datos; return { guardado: d.seccion, datos: d.datos, completas: Object.keys(this.info.secciones) };
    },
    altaContratos() {
      const s = this.info.secciones, r = s.administracion.representante, e = s.empresa;
      const html = t => '<section class="contrato-parte"><h2>' + t + '</h2><p>En <mark class="hueco">[LUGAR]</mark>, a ' + new Date().toLocaleDateString("es-ES", { day: "numeric", month: "long", year: "numeric" }) + '.</p><p>De otra parte, <strong>' + P.esc(e.razonSocial) + '</strong>, con CIF ' + P.esc(e.cif) + ', representada por ' + P.esc(r.nombre) + ', con DNI ' + P.esc(r.dni) + ', en calidad de ' + P.esc(r.cargo) + '.</p><p>(En la demostración se muestra solo el principio del contrato.)</p></section>';
      return { contratos: [{ titulo: "Contrato de servicio", borrador: true, html: html("Contrato de prestación del servicio Zuuma") }, { titulo: "Contrato de encargo del tratamiento de datos", borrador: true, html: html("Contrato de encargo del tratamiento") }], firmante: r.nombre, email: "ge***@ejemplo.es" };
    },
    altaPedirCodigo() { return { email: "ge***@ejemplo.es" }; },
    altaFirmar() { this.info.estado = "PENDIENTE_REVISION"; return { estado: "PENDIENTE_REVISION", documentos: [{ titulo: "Contrato de servicio", borrador: true }, { titulo: "Contrato de encargo del tratamiento de datos", borrador: true }] }; }
  };
  async function api(accion, datos) {
    if (!DEMO) return P.api(accion, Object.assign({ t: T }, datos || {}), { timeoutMs: 120000 });
    await new Promise(r => setTimeout(r, 250));
    return DEMO_SRV[accion](datos || {});
  }

  function mostrar(id) { ["cargando", "sin-enlace", "enviada", "asistente"].forEach(x => $("#" + x).classList.toggle("oculto", x !== id)); }
  function sinEnlace(msg) { if (msg) $("#sin-enlace-texto").textContent = msg; mostrar("sin-enlace"); }
  function campo(etiqueta, control, ayuda) {
    if (!control.id) control.id = "c-" + Math.random().toString(36).slice(2, 8);
    return el("div", { class: "campo" }, [el("label", { for: control.id, text: etiqueta }), control].concat(ayuda ? [el("div", { class: "ayuda", text: ayuda })] : []));
  }
  function entrada(tipo, valor, attrs) { const n = el(tipo === "area" ? "textarea" : "input", Object.assign(tipo === "area" ? {} : { type: tipo }, attrs || {})); n.value = valor || ""; return n; }
  /** Color oscuro para la barra lateral: el mismo tono al 78 % de luz. */
  function oscurecer(hex) { const m = /^#([0-9a-f]{6})$/i.exec(hex || ""); if (!m) return ""; const n = parseInt(m[1], 16); return "#" + [16, 8, 0].map(s => Math.round(((n >> s) & 255) * 0.78).toString(16).padStart(2, "0")).join("").toUpperCase(); }
  function caja(tipo) { return el("div", { class: "aviso-caja " + tipo + " oculto", role: tipo === "error" ? "alert" : "status" }); }
  function decir(c, texto) { c.textContent = texto || ""; c.classList.toggle("oculto", !texto); }
  async function llamar(boton, accion, datos, err) {
    P.ocupado(boton, true);
    try { return await api(accion, datos); }
    catch (e) { if (err) decir(err, e.message); else P.toast(e.message, 6000); return null; }
    finally { P.ocupado(boton, false); }
  }

  async function arrancar() {
    if (!DEMO && !/^[A-Za-z0-9]{24,64}$/.test(T)) { sinEnlace(); return; }
    try { INFO = await api("altaInfo"); }
    catch (e) { sinEnlace(e.message); return; }
    $("#titulo-alta").textContent = "Alta de " + (INFO.nombre || "tu empresa");
    document.title = "Alta de " + (INFO.nombre || "tu empresa") + " · Zuuma";
    if (INFO.estado !== "INVITADA") { pintarEnviada(); return; }
    $("#caduca").textContent = P.fechaLarga(INFO.caduca);
    if (INFO.devolucion) { const d = $("#aviso-devolucion"); d.textContent = "Te hemos devuelto el alta para corregir esto: " + INFO.devolucion.motivo + " Corrígelo y vuelve a firmar en el último paso."; d.classList.remove("oculto"); }
    mostrar("asistente");
    const primero = PASOS.findIndex(p => p.id !== "firma" && !p.opcional && !INFO.secciones[p.id]);
    ir(primero < 0 ? PASOS.length - 1 : primero);
  }
  function pintarEnviada(docs) {
    const s = $("#enviada"); s.innerHTML = "";
    if (INFO.estado === "PENDIENTE_REVISION") {
      s.appendChild(el("h1", { text: "Alta enviada" }));
      s.appendChild(el("div", { class: "aviso-caja ok", text: "Hemos recibido los datos de " + (INFO.nombre || "tu empresa") + (INFO.firmado ? " y los contratos firmados por " + INFO.firmado.nombre + " el " + P.fechaLarga(INFO.firmado.fecha) : "") + ". Te hemos enviado una copia en PDF por correo. Revisaremos tu alta y te avisaremos cuando tu portal esté listo." }));
      if (docs && docs.some(d => d.borrador)) s.appendChild(el("p", { class: "peq", text: "Los contratos firmados eran un borrador: te enviaremos la versión definitiva para firmar." }));
    } else {
      s.appendChild(el("h1", { text: "Tu alta ya está hecha" }));
      s.appendChild(el("p", { text: "Este enlace ya no hace falta. Entra en tu panel de administración con tu correo para cambiar cualquier dato." }));
    }
    mostrar("enviada");
  }

  function pintarPasos() {
    const ol = $("#pasos"); ol.innerHTML = "";
    PASOS.forEach((p, i) => {
      const hecho = p.id !== "firma" && !!INFO.secciones[p.id];
      const b = el("button", { type: "button", class: hecho ? "hecho" : "", text: (i + 1) + ". " + p.titulo + (p.opcional ? " (opcional)" : "") });
      if (i === actual) b.setAttribute("aria-current", "step");
      b.addEventListener("click", () => ir(i));
      ol.appendChild(el("li", {}, [b]));
    });
  }
  function ir(i) {
    actual = Math.max(0, Math.min(PASOS.length - 1, i));
    pintarPasos();
    const cu = $("#paso"); cu.innerHTML = "";
    const p = PASOS[actual];
    cu.appendChild(el("h2", { text: (actual + 1) + ". " + p.titulo }));
    const err = caja("error");
    const pie = botones => cu.appendChild(el("div", { class: "fila compacta", style: "margin-top:14px;justify-content:space-between" }, botones));
    PINTAR[p.id](cu, err, pie, INFO.secciones[p.id] || null);
    cu.appendChild(err);
    window.scrollTo({ top: 0, behavior: "smooth" });
    const f = cu.querySelector("input, select, textarea"); if (f) setTimeout(() => f.focus({ preventScroll: true }), 50);
  }
  async function guardar(boton, seccion, datos, err) {
    decir(err, "");
    const r = await llamar(boton, "altaGuardar", { seccion: seccion, datos: datos }, err);
    if (!r) return false;
    INFO.secciones[seccion] = r.datos; INFO.completas = r.completas;
    P.toast("Guardado.");
    ir(actual + 1);
    return true;
  }
  function botonAtras() { return actual > 0 ? el("button", { type: "button", class: "btn secundario", text: "Atrás", onclick: () => ir(actual - 1) }) : el("span"); }
  function botonGuardar(fn) { const b = el("button", { type: "button", class: "btn", text: "Guardar y seguir" }); b.addEventListener("click", () => fn(b)); return b; }

  const PINTAR = {
    servicio(cu, err, pie, v) {
      const inicial = (v && v.plan) || INFO.planInvitacion || "";
      cu.appendChild(el("p", { class: "peq", text: "Elige qué quieres contratar. Con el pack por módulos eliges el primero y, si quieres, vas añadiendo otros." }));
      const sel = P.SelectorPack(/^(COMPLETO|MODULOS:)/.test(inicial) ? inicial : "");
      cu.appendChild(sel.nodo);
      if (INFO.planInvitacion && /^(COMPLETO|MODULOS:)/.test(INFO.planInvitacion) && !(v && v.plan)) cu.appendChild(el("p", { class: "peq", text: "Viene marcado lo que hablamos contigo. Puedes cambiarlo." }));
      pie([botonAtras(), botonGuardar(b => {
        const plan = sel.valor();
        if (!plan) return decir(err, "Elige Completo o Por módulos, y en ese caso al menos un módulo.");
        guardar(b, "servicio", { plan: plan }, err);
      })]);
    },
    empresa(cu, err, pie, v) {
      v = v || {};
      const f = { razonSocial: entrada("text", v.razonSocial, { maxlength: "120", autocomplete: "organization" }), cif: entrada("text", v.cif, { maxlength: "12" }), direccion: entrada("text", v.direccion, { maxlength: "200", autocomplete: "street-address" }),
        telefono: entrada("tel", v.telefono, { maxlength: "30" }), web: entrada("url", v.web, { maxlength: "200", placeholder: "https://" }), emailDatos: entrada("email", v.emailDatos, { maxlength: "120" }), dpd: entrada("text", v.dpd, { maxlength: "160" }) };
      cu.appendChild(el("p", { class: "peq", text: "Los datos fiscales de la empresa: van en los contratos y en los documentos que firma tu plantilla." }));
      cu.appendChild(el("div", { class: "dos" }, [campo("Razón social", f.razonSocial), campo("CIF o NIF", f.cif)]));
      cu.appendChild(campo("Domicilio fiscal", f.direccion, "Calle, número, código postal y localidad."));
      cu.appendChild(el("div", { class: "dos" }, [campo("Teléfono", f.telefono), campo("Web de la empresa", f.web, "Opcional.")]));
      cu.appendChild(el("div", { class: "dos" }, [campo("Correo para protección de datos", f.emailDatos, "Donde tu plantilla puede ejercer sus derechos."), campo("Delegado de protección de datos", f.dpd, "Si no tienes, déjalo vacío.")]));
      pie([botonAtras(), botonGuardar(b => guardar(b, "empresa", { razonSocial: f.razonSocial.value, cif: f.cif.value, direccion: f.direccion.value, telefono: f.telefono.value, web: f.web.value.trim(), emailDatos: f.emailDatos.value, dpd: f.dpd.value }, err))]);
    },
    administracion(cu, err, pie, v) {
      v = v || {}; const r = v.representante || {};
      const f = { nombre: entrada("text", r.nombre, { maxlength: "120", autocomplete: "name" }), dni: entrada("text", r.dni, { maxlength: "12" }), cargo: entrada("text", r.cargo, { maxlength: "80", placeholder: "Por ejemplo, Administradora única" }), email: entrada("email", r.email, { maxlength: "120" }),
        admins: entrada("text", v.adminsEmails, { maxlength: "400" }), avisos: entrada("text", v.avisosPersonalEmails, { maxlength: "400" }), gestoria: entrada("text", v.gestoria, { maxlength: "120" }), gestoriaEmail: entrada("email", v.gestoriaEmail, { maxlength: "120" }) };
      cu.appendChild(el("h3", { text: "Quién firma por la empresa" }));
      cu.appendChild(el("p", { class: "peq", text: "Esta persona firma los contratos al final del alta y los documentos de la empresa que firma tu plantilla. Le enviaremos un código a su correo para comprobar que es ella." }));
      cu.appendChild(el("div", { class: "dos" }, [campo("Nombre y apellidos", f.nombre), campo("DNI o NIE", f.dni)]));
      cu.appendChild(el("div", { class: "dos" }, [campo("Cargo", f.cargo), campo("Correo", f.email)]));
      cu.appendChild(el("h3", { text: "Administración del portal" }));
      cu.appendChild(campo("Correos de administración", f.admins, "Quienes entrarán al panel. Hasta 5, separados por comas."));
      cu.appendChild(campo("Correos para avisos del personal", f.avisos, "Opcional: quién recibe los avisos de firmas, ausencias y fichajes. Si lo dejas vacío, los recibe administración."));
      cu.appendChild(el("h3", { text: "Gestoría o asesoría" }));
      cu.appendChild(el("p", { class: "peq", text: "Opcional. Nunca se le envía nada sin que lo decidas tú desde el panel." }));
      cu.appendChild(el("div", { class: "dos" }, [campo("Nombre", f.gestoria), campo("Correo", f.gestoriaEmail)]));
      pie([botonAtras(), botonGuardar(b => guardar(b, "administracion", { representante: { nombre: f.nombre.value, dni: f.dni.value, cargo: f.cargo.value, email: f.email.value }, adminsEmails: f.admins.value || f.email.value, avisosPersonalEmails: f.avisos.value, gestoria: f.gestoria.value, gestoriaEmail: f.gestoriaEmail.value }, err))]);
    },
    marca(cu, err, pie, v) {
      v = v || {};
      let logo = /^data:/.test(v.logo || "") ? v.logo : "";
      const fNombre = entrada("text", v.nombre || INFO.nombre, { maxlength: "80" });
      const fColor = entrada("color", v.color || "#1A5FB4"), fColorT = entrada("text", v.color || "#1A5FB4", { maxlength: "7", "aria-label": "Color en hexadecimal" });
      const fLogo = el("input", { type: "file", accept: "image/png,image/jpeg,image/webp" });
      const fLogoUrl = entrada("url", /^https:/.test(v.logo || "") ? v.logo : "", { placeholder: "https://… (opcional)" });
      const previo = el("div");
      const verLogo = () => { previo.innerHTML = ""; const src = logo || fLogoUrl.value.trim(); if (src) previo.appendChild(el("img", { class: "logo-previo", src: src, alt: "Vista previa del logo" })); };
      fColor.addEventListener("input", () => { fColorT.value = fColor.value.toUpperCase(); });
      fColorT.addEventListener("input", () => { if (/^#[0-9A-Fa-f]{6}$/.test(fColorT.value.trim())) fColor.value = fColorT.value.trim(); });
      fLogoUrl.addEventListener("input", () => { if (fLogoUrl.value.trim()) logo = ""; verLogo(); });
      fLogo.addEventListener("change", async () => { const file = fLogo.files && fLogo.files[0]; if (!file) return; try { logo = await reducirLogo(file); fLogoUrl.value = ""; verLogo(); } catch (e) { decir(err, e.message); } });
      cu.appendChild(el("p", { class: "peq", text: "Opcional. Así verá tu plantilla el portal. Si lo dejas, se usa un aspecto neutro y lo puedes cambiar después." }));
      cu.appendChild(campo("Nombre que se muestra", fNombre));
      cu.appendChild(el("div", { class: "dos" }, [campo("Logo (PNG, JPEG o WEBP)", fLogo, "Se reduce en tu navegador antes de enviarlo."), campo("O la dirección de tu logo", fLogoUrl)]));
      cu.appendChild(previo);
      cu.appendChild(el("div", { class: "campo" }, [el("label", { text: "Color principal" }), el("div", { class: "fila-color" }, [fColor, fColorT])]));
      verLogo();
      const saltar = el("button", { type: "button", class: "btn secundario", text: "Saltar este paso", onclick: () => ir(actual + 1) });
      pie([botonAtras(), el("div", { class: "fila compacta" }, [saltar, botonGuardar(b => {
        const col = fColorT.value.trim();
        if (!/^#[0-9A-Fa-f]{6}$/.test(col)) return decir(err, "Escribe el color como #RRGGBB.");
        const url = fLogoUrl.value.trim();
        if (url && !/^https:\/\/[^\s"'<>]+$/.test(url)) return decir(err, "La dirección del logo debe empezar por https://");
        guardar(b, "marca", { nombre: fNombre.value, color: col, colorOscuro: oscurecer(col), logo: logo || url }, err);
      })])]);
    },
    centros(cu, err, pie, v) {
      v = v || {};
      let lista = (v.lista || []).map(c => Object.assign({}, c));
      if (!lista.length) { const e = INFO.secciones.empresa || {}; lista = [{ nombre: "", direccion: e.direccion || "", localidad: "", provincia: "", festivosTexto: "" }]; }
      const ubic = el("select", {}, [el("option", { value: "NO", text: "No, solo la hora" }), el("option", { value: "SI", text: "Sí, comprobar que fichan en el centro" })]);
      ubic.value = v.ubicacion || "NO";
      const cont = el("div");
      const pintar = () => {
        cont.innerHTML = "";
        lista.forEach((c, i) => {
          const f = { nombre: entrada("text", c.nombre, { maxlength: "80", placeholder: "Por ejemplo, Tienda centro" }), direccion: entrada("text", c.direccion, { maxlength: "160" }), localidad: entrada("text", c.localidad, { maxlength: "80" }), provincia: entrada("text", c.provincia, { maxlength: "60" }),
            festivos: entrada("area", c.festivosTexto, { rows: "3", placeholder: "08/09/2027; Feria local\n15/05/2027; San Isidro" }) };
          Object.keys(f).forEach(k => f[k].addEventListener("input", () => { c[k === "festivos" ? "festivosTexto" : k] = f[k].value; }));
          const quitar = lista.length > 1 ? el("button", { type: "button", class: "btn secundario peq", text: "Quitar", onclick: () => { lista.splice(i, 1); pintar(); } }) : el("span");
          cont.appendChild(el("div", { class: "centro-caja" }, [el("h3", {}, [el("span", { text: "Centro " + (i + 1) }), quitar]),
            el("div", { class: "dos" }, [campo("Nombre del centro", f.nombre), campo("Dirección", f.direccion)]),
            el("div", { class: "dos" }, [campo("Localidad", f.localidad), campo("Provincia", f.provincia)]),
            campo("Festivos locales de este año", f.festivos, "Uno por línea: fecha; nombre. Los festivos nacionales ya están puestos. Si no los sabes aún, déjalo vacío.")]));
        });
      };
      pintar();
      cu.appendChild(el("p", { class: "peq", text: "Cada lugar donde ficha tu plantilla. La ubicación exacta de cada centro la buscamos nosotros en el mapa con la dirección." }));
      cu.appendChild(cont);
      cu.appendChild(el("button", { type: "button", class: "btn secundario peq", text: "Añadir otro centro", onclick: () => { lista.push({ nombre: "", direccion: "", localidad: "", provincia: "", festivosTexto: "" }); pintar(); } }));
      cu.appendChild(el("div", { class: "espacio" }));
      cu.appendChild(campo("¿Pedir la ubicación al fichar?", ubic, "Si dices que sí, el móvil solo deja fichar dentro del centro. Tendrás que informar antes a tu plantilla."));
      pie([botonAtras(), botonGuardar(b => guardar(b, "centros", { ubicacion: ubic.value, lista: lista }, err))]);
    },
    horario(cu, err, pie, v) {
      v = v || {};
      const sel = el("select", {}, INFO.plantillas.map(p => el("option", { value: p.id, text: p.nombre })).concat([el("option", { value: "PROPIO", text: "Otro horario (lo escribo yo)" })]));
      sel.value = v.plantilla || INFO.plantillas[0].id;
      const nombre = entrada("text", v.nombre || "Horario general", { maxlength: "60" });
      const dias = DIAS.map((d, i) => entrada("text", (v.dias || [])[i] || "", { maxlength: "80", placeholder: i < 5 ? "09:00-14:00, 17:00-20:00" : "Libre" }));
      const propio = el("div", { class: "dias-horario" }, [campo("Nombre del horario", nombre)].concat(dias.map((x, i) => campo(DIAS[i], x))));
      const vista = el("ul", { class: "resumen-lista peq" });
      const actualizar = () => {
        const p = INFO.plantillas.find(x => x.id === sel.value);
        propio.classList.toggle("oculto", sel.value !== "PROPIO");
        vista.innerHTML = ""; vista.classList.toggle("oculto", !p);
        if (p) p.dias.forEach((t, i) => vista.appendChild(el("li", { text: DIAS[i] + ": " + (t || "libre") })));
      };
      sel.addEventListener("change", () => {
        if (sel.value === "PROPIO" && !dias.some(x => x.value)) { const base = INFO.plantillas[0]; base.dias.forEach((t, i) => { dias[i].value = t; }); }
        actualizar();
      });
      cu.appendChild(el("p", { class: "peq", text: "El horario habitual de tu plantilla. Después, desde el panel, puedes poner horarios distintos por centro o por persona, y turnos." }));
      cu.appendChild(campo("Horario", sel));
      cu.appendChild(vista); cu.appendChild(propio);
      actualizar();
      pie([botonAtras(), botonGuardar(b => guardar(b, "horario", sel.value === "PROPIO" ? { plantilla: "PROPIO", nombre: nombre.value, dias: dias.map(x => x.value) } : { plantilla: sel.value }, err))]);
    },
    documentos(cu, err, pie, v) {
      const elegidos = new Set(v && v.ids ? v.ids : INFO.catalogo.filter(d => d.obligatorio).map(d => d.id));
      cu.appendChild(el("p", { class: "peq", text: "Los documentos que tu plantilla firmará desde el portal. Los marcados como recomendados cubren lo que pide la ley. Después podrás subir tus propios documentos." }));
      INFO.catalogo.forEach(d => {
        const chk = el("input", { type: "checkbox" }); chk.checked = elegidos.has(d.id);
        chk.addEventListener("change", () => { if (chk.checked) elegidos.add(d.id); else elegidos.delete(d.id); });
        cu.appendChild(el("label", { class: "check" }, [chk, el("span", { text: d.titulo + (d.obligatorio ? " (recomendado)" : "") })]));
      });
      pie([botonAtras(), botonGuardar(b => guardar(b, "documentos", { ids: Array.from(elegidos) }, err))]);
    },
    firma(cu, err, pie) {
      const faltan = PASOS.filter(p => p.id !== "firma" && !p.opcional && !INFO.secciones[p.id]);
      if (faltan.length) {
        cu.appendChild(el("div", { class: "aviso-caja aviso", text: "Antes de firmar te falta completar: " + faltan.map(p => p.titulo).join(", ") + "." }));
        pie([botonAtras(), el("button", { type: "button", class: "btn", text: "Ir a " + faltan[0].titulo, onclick: () => ir(PASOS.indexOf(faltan[0])) })]);
        return;
      }
      const s = INFO.secciones, rep = s.administracion.representante;
      cu.appendChild(el("h3", { text: "Resumen" }));
      cu.appendChild(el("ul", { class: "resumen-lista" }, [
        el("li", { text: "Pack: " + P.textoPlan((s.servicio && s.servicio.plan) || INFO.planInvitacion) }),
        el("li", { text: s.empresa.razonSocial + " · " + s.empresa.cif }),
        el("li", { text: "Firma: " + rep.nombre + " (" + rep.cargo + ")" }),
        el("li", { text: "Administración: " + s.administracion.adminsEmails }),
        el("li", { text: s.centros.lista.length + " centro(s): " + s.centros.lista.map(c => c.nombre).join(", ") + (s.centros.ubicacion === "SI" ? " · con ubicación al fichar" : "") }),
        el("li", { text: "Horario: " + (s.horario.plantilla === "PROPIO" ? s.horario.nombre : (INFO.plantillas.find(p => p.id === s.horario.plantilla) || {}).nombre) }),
        el("li", { text: (s.documentos ? s.documentos.ids.length : "Los recomendados") + " documento(s) para la plantilla" })]));
      const zona = el("div", {}, [el("p", { text: "Cargando los contratos…" })]);
      cu.appendChild(zona);
      pie([botonAtras(), el("span")]);
      cargarContratos(zona, err);
    }
  };

  async function cargarContratos(zona, err) {
    let r;
    try { r = await api("altaContratos"); } catch (e) { zona.innerHTML = ""; decir(err, e.message); return; }
    zona.innerHTML = "";
    const borrador = r.contratos.some(c => c.borrador);
    if (borrador) zona.appendChild(el("div", { class: "aviso-caja aviso", text: "Estos contratos son todavía un borrador (los huecos en amarillo están por completar). Puedes firmar para enviar tu alta, pero esta firma no tiene valor de contrato: te enviaremos la versión definitiva." }));
    r.contratos.forEach(c => {
      zona.appendChild(el("h3", { text: c.titulo }));
      const div = el("div", { class: "contrato", tabindex: "0", role: "region", "aria-label": c.titulo });
      div.innerHTML = c.html; // texto del servidor: plantilla propia con los datos del cliente ya escapados
      zona.appendChild(div);
    });
    const chk = el("input", { type: "checkbox" });
    zona.appendChild(el("div", { class: "espacio" }));
    zona.appendChild(el("label", { class: "check" }, [chk, el("span", { text: "He leído los dos contratos y, en nombre de " + INFO.secciones.empresa.razonSocial + ", los acepto y los firmo electrónicamente." })]));
    zona.appendChild(el("p", { class: "peq", text: "Si quieres, dibuja también tu firma. Es opcional: la casilla y el código de tu correo ya son tu firma electrónica." }));
    const panelFirma = el("div"); zona.appendChild(panelFirma);
    const firma = P.PanelFirma(panelFirma);
    zona.appendChild(el("div", { class: "fila compacta", style: "margin-top:8px" }, [el("button", { type: "button", class: "btn secundario peq", text: "Borrar firma", onclick: () => firma.limpiar() })]));
    zona.appendChild(el("div", { class: "aviso-caja info peq", text: "Al firmar se guardan la fecha y hora, el correo verificado, el navegador y la dirección IP (tu navegador la consulta en el servicio ipify), y una huella digital de cada contrato. Recibirás los dos contratos en PDF por correo." }));
    const pedir = el("button", { type: "button", class: "btn", text: "Enviarme el código a " + r.email });
    const zonaCodigo = el("div", { class: "oculto" });
    const codigo = entrada("text", "", { inputmode: "numeric", maxlength: "6", autocomplete: "one-time-code", class: "codigo-otp" });
    const firmar = el("button", { type: "button", class: "btn grande", text: "Firmar y enviar mi alta" });
    zonaCodigo.appendChild(campo("Código de 6 cifras", codigo, "Caduca en 10 minutos."));
    zonaCodigo.appendChild(firmar);
    zona.appendChild(pedir); zona.appendChild(zonaCodigo);
    pedir.addEventListener("click", async () => {
      decir(err, "");
      const x = await llamar(pedir, "altaPedirCodigo", {}, err);
      if (!x) return;
      pedir.textContent = "Enviar otro código"; pedir.classList.add("secundario");
      zonaCodigo.classList.remove("oculto"); codigo.focus();
      P.toast("Código enviado a " + x.email + ".");
    });
    firmar.addEventListener("click", async () => {
      decir(err, "");
      if (!chk.checked) return decir(err, "Marca la casilla de aceptación para firmar.");
      if (!/^\d{6}$/.test(codigo.value.trim())) return decir(err, "Escribe el código de 6 cifras que te hemos enviado.");
      P.ocupado(firmar, true);
      let ev = {};
      try { ev = await P.evidencias(); } catch (e) {}
      P.ocupado(firmar, false);
      const x = await llamar(firmar, "altaFirmar", { aceptado: true, codigo: codigo.value.trim(), firma: firma.vacia() ? "" : firma.imagen(), evidencias: ev }, err);
      if (!x) return;
      INFO.estado = x.estado; INFO.firmado = { nombre: rep(), fecha: new Date().toISOString() };
      pintarEnviada(x.documentos);
      window.scrollTo({ top: 0 });
    });
  }
  function rep() { return INFO.secciones.administracion.representante.nombre; }

  function reducirLogo(file) {
    return new Promise((ok, mal) => {
      if (!/^image\/(png|jpeg|webp)$/.test(file.type)) { mal(new Error("El logo debe ser PNG, JPEG o WEBP.")); return; }
      const fr = new FileReader();
      fr.onerror = () => mal(new Error("No se pudo leer la imagen."));
      fr.onload = () => {
        const img = new Image();
        img.onerror = () => mal(new Error("No se pudo leer la imagen."));
        img.onload = () => {
          let lado = 240, calidad = 0.9, url = "";
          for (let i = 0; i < 6; i++) {
            const k = Math.min(1, lado / Math.max(img.width, img.height));
            const cv = document.createElement("canvas"); cv.width = Math.max(1, Math.round(img.width * k)); cv.height = Math.max(1, Math.round(img.height * k));
            cv.getContext("2d").drawImage(img, 0, 0, cv.width, cv.height);
            url = cv.toDataURL("image/png");
            if (url.length > 30000) url = cv.toDataURL("image/webp", calidad);
            if (!/^data:image\/(png|webp|jpeg)/.test(url)) url = cv.toDataURL("image/jpeg", calidad);
            if (url.length <= 38000) break;
            lado = Math.round(lado * 0.8); calidad -= 0.1;
          }
          if (url.length > 40000) { mal(new Error("No se ha podido reducir el logo lo suficiente. Usa una imagen más sencilla o una dirección https.")); return; }
          ok(url);
        };
        img.src = fr.result;
      };
      fr.readAsDataURL(file);
    });
  }

  arrancar();
})();
