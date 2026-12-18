/* 2.4.0 · Clientes: panel del superadministrador del producto y asistente de alta en diez pasos.
   Solo aparece si el servidor responde que la sesión es de un superadministrador (superEstado); ocultar el menú
   no es la protección: cada acción la comprueba el servidor. Nada de aquí envía correos al cliente.
   2.6.0: «Invitar cliente» crea un enlace para que el cliente rellene su alta y firme los contratos (alta.html);
   aquí se revisa la solicitud y se aprueba (se crea su portal con sus datos) o se devuelve para corregir.
   El fichero de la plantilla se lee en el navegador y no se guarda en ningún sitio. */
(function () {
  "use strict";
  const P = window.Portal; if (!P) return;
  const el = P.el;
  const PA = () => window.PanelAdmin;
  const K = { super: false, capacidad: null, empresas: null, actual: null, centros: [], geolocalizacion: "NO" };
  const PASOS = ["Empresa", "Preparación", "Administración", "Marca", "Centros", "Horario", "Festivos", "Documentos", "Plantilla", "Entrega"];
  const ESTADOS = { INVITADA: ["Invitado", "neutro"], PENDIENTE_REVISION: ["Pendiente de revisar", "aviso"], BORRADOR: ["Borrador", "neutro"], PREPARADA: ["Preparada", "aviso"], EN_CONFIGURACION: ["En configuración", "aviso"], ENTREGADA: ["Entregada", "ok"], SUSPENDIDA: ["Suspendida", "error"] };
  const textoPlan = v => v ? P.textoPlan(v) : "–";
  const CORREO = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  const LETRAS = "TRWAGMYFPDXBNJZSQVHLCKE";
  function dniValido(v) {
    v = String(v || "").toUpperCase().replace(/[\s.-]/g, "");
    let m = v.match(/^(\d{8})([A-Z])$/); if (m) return LETRAS[Number(m[1]) % 23] === m[2];
    m = v.match(/^([XYZ])(\d{7})([A-Z])$/); if (m) return LETRAS[Number("XYZ".indexOf(m[1]) + m[2]) % 23] === m[3];
    return false;
  }
  function cifValido(v) {
    v = String(v || "").toUpperCase().replace(/[\s.-]/g, "");
    if (dniValido(v)) return true;
    const m = v.match(/^([ABCDEFGHJNPQRSUVW])(\d{7})([0-9A-J])$/); if (!m) return false;
    let s = 0; for (let i = 0; i < 7; i++) { let n = Number(m[2][i]); if (i % 2 === 0) { n *= 2; s += Math.floor(n / 10) + n % 10; } else s += n; }
    const c = (10 - s % 10) % 10, l = "JABCDEFGHI"[c];
    if ("KPQRSNW".indexOf(m[1]) >= 0) return m[3] === l;
    if ("ABEH".indexOf(m[1]) >= 0) return m[3] === String(c);
    return m[3] === String(c) || m[3] === l;
  }
  function contraste(hex) {
    if (!/^#[0-9A-Fa-f]{6}$/.test(hex || "")) return null;
    const c = [1, 3, 5].map(i => { const x = parseInt(hex.slice(i, i + 2), 16) / 255; return x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4); });
    const l = 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
    return Math.round(1.05 / (l + 0.05) * 100) / 100;
  }
  const consulta = cod => "?empresa=" + encodeURIComponent(cod) + (window.CONFIG && window.CONFIG.ENTORNO === "PRUEBAS" ? "&entorno=pruebas" : "");

  function arrancar() {
    const A = PA(); if (!A || !A.ganchos) return;
    A.registrarVista("clientes", pintar);
    A.ganchos.trasEntrar.push(async () => {
      try { const r = await A.api("superEstado", {}); K.super = !!(r && r.super); K.capacidad = r && r.capacidad || null; } catch (e) { K.super = false; }
      const m = document.getElementById("menu-clientes"); if (m) m.classList.toggle("oculto", !K.super);
    });
  }

  // ---------- Vista ----------
  async function pintar(cont, recargando, params) {
    const A = PA(), U = A.ui;
    cont.innerHTML = "";
    if (!K.super) {
      U.cargandoEn(cont, "Comprobando permisos");
      try { const r = await A.api("superEstado", {}); K.super = !!(r && r.super); K.capacidad = r && r.capacidad; } catch (e) { K.super = false; }
      cont.innerHTML = "";
      if (!K.super) { cont.appendChild(U.cabecera("Clientes", "Alta y seguimiento de empresas cliente.")); cont.appendChild(el("div", { class: "tarjeta" }, [el("p", { style: "padding:18px", text: "Esta sección es solo para quien gestiona el producto. Entra con tu correo y el código." })])); return; }
    }
    if (params && params[0] === "nuevo") { K.actual = null; return asistente(cont, 1); }
    if (params && params[0] === "invitar") return formInvitar(cont);
    if (params && params[0] === "pack" && params[1]) return formPack(cont, params[1]);
    if (params && params[0] === "solicitud" && params[1]) return revisarSolicitud(cont, params[1]);
    if (params && params[0] === "alta" && params[1]) {
      if (!K.empresas) await cargarEmpresas();
      K.actual = (K.empresas || []).find(e => e.codigo === params[1]) || null;
      if (!K.actual) { A.ir("clientes"); return; }
      if (/^(INVITADA|PENDIENTE_REVISION)$/.test(K.actual.estado)) { A.ir("clientes", "solicitud/" + K.actual.codigo); return; }
      return asistente(cont, Math.min(10, Math.max(1, Number(params[2]) || Math.min(10, (K.actual.paso || 1) + (K.actual.paso >= 10 ? 0 : 1)))));
    }
    listado(cont);
  }
  async function cargarEmpresas() {
    const r = await PA().api("superEmpresas", {}, { timeoutMs: 120000 });
    K.empresas = r.empresas || []; K.capacidad = r.capacidad || K.capacidad;
    return r;
  }
  async function listado(cont) {
    const A = PA(), U = A.ui;
    cont.appendChild(U.cabecera("Clientes", "Empresas que usan el portal en esta instalación. Cada una con su hoja, su carpeta y sus datos separados.", [U.boton("Alta manual", "secundario", () => A.ir("clientes", "nuevo"), "editar"), U.boton("Invitar cliente", "", () => A.ir("clientes", "invitar"), "mas")]));
    const caja = el("div"); cont.appendChild(caja);
    U.cargandoEn(caja, "Cargando clientes");
    try { await cargarEmpresas(); } catch (e) { caja.innerHTML = ""; caja.appendChild(el("div", { class: "nota-cajon error", text: e.message })); return; }
    caja.innerHTML = "";
    const c = K.capacidad || {};
    caja.appendChild(el("div", { class: "rejilla-datos capacidad" + (c.aviso ? " aviso" : "") }, [
      dato(String(c.minutosHoy || 0).replace(".", ",") + " de " + (c.limiteMin || 90) + " min", "Tareas automáticas hoy", c.aviso ? "Por encima del 60 %: revisa antes de dar más altas." : (c.porcentaje || 0) + " % del límite diario"),
      dato(c.correosRestantes === null || c.correosRestantes === undefined ? "–" : String(c.correosRestantes), "Correos que quedan hoy", "Compartidos entre todos los clientes"),
      dato(K.empresas.length + " de " + (c.maxEmpresas || 5), "Clientes", "Tope de la instalación (propiedad MAX_EMPRESAS)")]));
    const tb = U.tabla(["Cliente", "Estado", "Plan", { text: "Personas", class: "num" }, "Último acceso", { text: "Consumo hoy", class: "num" }, ""]);
    K.empresas.forEach(e => {
      const est = ESTADOS[e.estado] || [e.estado, "neutro"];
      const acciones = [];
      if (e.estado === "INVITADA") { acciones.push(U.boton("Ver solicitud", "mini secundario", () => A.ir("clientes", "solicitud/" + e.codigo), "ver")); acciones.push(U.boton("Enlace nuevo", "mini blanco", b => renovarEnlace(b, e), "enlace")); }
      else if (e.estado === "PENDIENTE_REVISION") acciones.push(U.boton("Revisar solicitud", "mini", () => A.ir("clientes", "solicitud/" + e.codigo), "check"));
      else if (e.estado !== "ENTREGADA" && e.estado !== "SUSPENDIDA") acciones.push(U.boton("Continuar alta", "mini", () => A.ir("clientes", "alta/" + e.codigo), "editar"));
      else acciones.push(U.boton("Comprobaciones", "mini secundario", () => A.ir("clientes", "alta/" + e.codigo + "/10"), "check"));
      if (e.preparada && e.activa) acciones.push(el("a", { class: "btn mini blanco", href: "panel.html" + consulta(e.codigo), target: "_blank", rel: "noopener", text: "Abrir su panel" }));
      if (e.activa && e.preparada) acciones.push(U.boton("Suspender", "mini blanco", b => cambiarEstado(b, e, "SUSPENDER"), "cerrar"));
      if (!e.activa && e.preparada) acciones.push(U.boton("Reactivar", "mini secundario", b => cambiarEstado(b, e, "REACTIVAR"), "check"));
      if (e.preparada) acciones.push(U.boton("Cambiar pack", "mini blanco", () => A.ir("clientes", "pack/" + e.codigo), "editar"));
      if (e.preparada) acciones.push(U.boton("Exportar jornada", "mini blanco", b => exportarJornada(b, e), "descargar"));
      tb.tBodies[0].appendChild(U.fila([el("td", {}, [el("strong", { text: e.nombre }), el("div", { class: "peq", text: e.codigo + (e.cif ? " · " + e.cif : "") })]), el("td", {}, [U.chip(est[0], est[1]), e.estado === "INVITADA" && e.invitacionCaduca ? el("div", { class: "peq", text: (new Date(e.invitacionCaduca) < new Date() ? "Enlace caducado el " : "Enlace hasta el ") + P.fechaCorta(e.invitacionCaduca) + (e.devolucion ? " · devuelta para corregir" : "") }) : e.estado === "PENDIENTE_REVISION" && e.enviada ? el("div", { class: "peq", text: "Enviada el " + P.fechaCorta(e.enviada) }) : null]), { text: textoPlan(e.plan) },
        { class: "num", text: e.personas === null || e.personas === undefined ? "–" : String(e.personas) }, { text: e.ultimoAccesoAdmin ? P.fechaCorta(e.ultimoAccesoAdmin) : "–" }, { class: "num", text: Math.round((e.consumoSegundos || 0) / 6) / 10 + " min" }, el("td", {}, [el("div", { class: "chips" }, acciones)])]));
    });
    U.vacia(tb.tBodies[0], 7, "Todavía no hay clientes. Pulsa «Invitar cliente» para que el primero rellene su alta.");
    caja.appendChild(el("div", { class: "tarjeta" }, [el("div", { class: "tabla-scroll" }, [tb])]));
    caja.appendChild(el("p", { class: "peq", text: "Baja de un cliente: suspéndelo, exporta su registro de jornada, su hoja y su carpeta, entrégaselas y bórralo todo a los 30 días (también copias, papelera y propiedades) con su certificado de supresión, salvo obligación de conservación (ver el manual de operación)." }));
  }
  // Registro de jornada completo, con su huella; funciona también con el cliente suspendido (solo lectura).
  async function exportarJornada(btn, e) {
    const A = PA();
    const hoy = new Date().toISOString().slice(0, 10);
    const desde = await A.dialogo.preguntar("Exportar el registro de jornada de " + e.nombre, "Desde qué día (AAAA-MM-DD). Se exporta hasta hoy, con la huella SHA-256 del contenido.", { etiqueta: "Desde", requerido: true, ok: "Exportar", tipo: "date", valor: (e.creada || hoy).slice(0, 10) });
    if (!desde) return;
    const r = await A.llamar(btn, "superEmpresaExportar", { codigo: e.codigo, desde: String(desde).trim(), hasta: hoy });
    if (!r) return;
    P.descargarBase64(r.nombre || ("registro-jornada-" + e.codigo + ".csv"), "text/csv", btoa(unescape(encodeURIComponent(r.csv || ""))));
    P.toast("Registro exportado (" + (r.fichajes || 0) + " fichajes). Huella " + String(r.huella || "").slice(0, 16) + "…", 7000);
  }
  function dato(v, l, s) { return el("div", { class: "mes-dato" }, [el("div", { class: "v", text: v }), el("div", { class: "l", text: l }), el("div", { class: "s", text: s })]); }
  async function cambiarEstado(btn, e, accion) {
    const A = PA();
    let motivo = "";
    if (accion === "SUSPENDER") {
      motivo = await A.dialogo.preguntar("Suspender " + e.nombre, "Nadie de esta empresa podrá entrar ni fichar hasta que se reactive. Los datos no se borran.", { etiqueta: "Motivo", requerido: true, ok: "Suspender", peligro: true });
      if (!motivo) return;
    } else if (!await A.dialogo.confirmar("Reactivar " + e.nombre, "La empresa vuelve a funcionar con sus datos de siempre.", { ok: "Reactivar" })) return;
    const r = await A.llamar(btn, "superEmpresaEstado", { codigo: e.codigo, accion: accion, motivo: motivo });
    if (!r) return;
    P.toast(accion === "SUSPENDER" ? "Cliente suspendido." : "Cliente reactivado.");
    K.empresas = null; pintar(document.getElementById("v-clientes"), true, []);
  }

  // ---------- 2.6.0: alta por autoservicio ----------
  function cajaEnlace(enlace, caduca, nombre) {
    const A = PA(), U = A.ui;
    const inp = U.entrada("text", enlace, { readonly: true, "aria-label": "Enlace de alta" });
    inp.addEventListener("focus", () => inp.select());
    const copiar = U.boton("Copiar enlace", "", async () => {
      try { await navigator.clipboard.writeText(enlace); P.toast("Enlace copiado."); } catch (e) { inp.select(); P.toast("Selecciona el enlace y cópialo.", 5000); }
    }, "copiar");
    return el("div", { class: "tarjeta", style: "padding:18px" }, [
      el("h2", { text: "Enlace de alta de " + nombre }),
      el("p", { text: "Envíaselo tú por correo o por mensaje: desde aquí no se manda nada. Con este enlace rellena sus datos y firma los contratos sin entrar en el panel. Vale hasta el " + P.fechaLarga(caduca) + "." }),
      U.campo("Enlace", inp), el("div", { class: "chips" }, [copiar, U.boton("Volver a clientes", "secundario", () => { K.empresas = null; A.ir("clientes"); }, "izq")]),
      el("p", { class: "peq", text: "Quien tenga el enlace puede rellenar el alta: no lo publiques. Si se pierde o caduca, pulsa «Enlace nuevo» en la lista y el anterior deja de valer." })]);
  }
  function formInvitar(cont) {
    const A = PA(), U = A.ui;
    cont.innerHTML = "";
    cont.appendChild(U.cabecera("Invitar cliente", "El cliente rellena él mismo su alta con un enlace personal. Tú solo pones el código, el nombre y su correo; después revisas lo que envíe."));
    const cu = el("div", { class: "tarjeta", style: "padding:18px" }); cont.appendChild(cu);
    const fCod = U.entrada("text", "", { placeholder: "ciclos-ejemplo", maxlength: "30", autocapitalize: "off" });
    const fNom = U.entrada("text", "", { maxlength: "80" }), fMail = U.entrada("email", "", { maxlength: "120" });
    const sPlan = P.SelectorPack("");
    fCod.addEventListener("input", () => { fCod.value = fCod.value.toLowerCase().replace(/[^a-z0-9-]/g, ""); });
    cu.appendChild(el("div", { class: "dos" }, [U.campo("Código del cliente", fCod, "Minúsculas, números y guiones. Va en sus enlaces y no se puede cambiar."), U.campo("Nombre comercial", fNom)]));
    cu.appendChild(U.campo("Correo de contacto", fMail, "Para tu control: el enlace se lo envías tú."));
    cu.appendChild(el("h3", { text: "Pack", style: "margin:14px 0 6px;font-size:1rem" }));
    cu.appendChild(el("p", { class: "peq", text: "Opcional: si ya lo habéis hablado, márcalo y le aparecerá elegido. Si no, lo elige el cliente en su alta." }));
    cu.appendChild(sPlan.nodo);
    cu.appendChild(el("div", { class: "chips", style: "margin-top:10px" }, [U.boton("Crear enlace de alta", "", async b => {
      const x = { codigo: fCod.value.trim(), nombre: fNom.value.trim(), email: fMail.value.trim(), plan: sPlan.valor() };
      if (!/^[a-z0-9-]{2,30}$/.test(x.codigo)) return errorEn(cu, "El código solo admite minúsculas, números y guiones (de 2 a 30).");
      if (!x.nombre) return errorEn(cu, "Escribe el nombre comercial.");
      if (!CORREO.test(x.email)) return errorEn(cu, "Revisa el correo de contacto.");
      errorEn(cu, "");
      const r = await A.llamar(b, "superInvitacionCrear", { invitacion: x });
      if (!r) return;
      K.empresas = null;
      cont.innerHTML = ""; cont.appendChild(U.cabecera("Invitar cliente", "Invitación creada para " + x.nombre + "."));
      cont.appendChild(cajaEnlace(r.enlace, r.caduca, x.nombre));
    }, "enlace"), U.boton("Cancelar", "secundario", () => A.ir("clientes"), "cerrar")]));
  }
  async function renovarEnlace(btn, e) {
    const A = PA();
    if (!await A.dialogo.confirmar("Enlace nuevo para " + e.nombre, "El enlace anterior deja de valer. Lo que el cliente ya haya rellenado se conserva.", { ok: "Crear enlace nuevo" })) return;
    const r = await A.llamar(btn, "superInvitacionRenovar", { codigo: e.codigo });
    if (!r) return;
    const cont = document.getElementById("v-clientes");
    cont.innerHTML = ""; cont.appendChild(A.ui.cabecera("Enlace nuevo", e.nombre));
    cont.appendChild(cajaEnlace(r.enlace, r.caduca, e.nombre));
  }
  async function revisarSolicitud(cont, codigo) {
    const A = PA(), U = A.ui;
    cont.innerHTML = "";
    U.cargandoEn(cont, "Cargando la solicitud");
    let r;
    try { r = await A.api("superSolicitud", { codigo: codigo }, { timeoutMs: 120000 }); } catch (err) { cont.innerHTML = ""; cont.appendChild(el("div", { class: "nota-cajon error", text: err.message })); return; }
    cont.innerHTML = "";
    const e = r.empresa, sol = r.solicitud, S = sol.secciones || {};
    const pendiente = e.estado === "PENDIENTE_REVISION";
    cont.appendChild(U.cabecera("Solicitud de " + e.nombre, pendiente ? "El cliente ha rellenado su alta y ha firmado los contratos. Revísala y apruébala o devuélvela para corregir." : "El cliente todavía no ha enviado su alta. Esto es lo que lleva rellenado.", [U.boton("Volver", "secundario", () => { K.empresas = null; A.ir("clientes"); }, "izq")]));
    const cu = el("div", { class: "tarjeta", style: "padding:18px" }); cont.appendChild(cu);
    const dl = filas => el("dl", { class: "resumen-alta" }, filas.filter(x => x).map(x => [el("dt", { text: x[0] }), el("dd", { text: x[1] || "–" })]).flat());
    const bloque = (titulo, contenido) => { cu.appendChild(el("h3", { text: titulo })); cu.appendChild(contenido || el("p", { class: "peq", text: "Sin rellenar." })); };
    if (sol.devolucion && !pendiente) cu.appendChild(el("div", { class: "nota-cajon aviso", text: "Devuelta el " + P.fechaCorta(sol.devolucion.fecha) + ": " + sol.devolucion.motivo }));
    const em = S.empresa, ad = S.administracion, rp = ad && ad.representante;
    bloque("Pack", el("p", { text: S.servicio && S.servicio.plan ? textoPlan(S.servicio.plan) + (sol.invitacion && sol.invitacion.plan && sol.invitacion.plan !== S.servicio.plan ? " (en la invitación: " + textoPlan(sol.invitacion.plan) + ")" : "") : (sol.invitacion && sol.invitacion.plan ? textoPlan(sol.invitacion.plan) + " (de la invitación)" : "Sin elegir.") }));
    bloque("Empresa", em && dl([["Razón social", em.razonSocial], ["CIF", em.cif], ["Domicilio fiscal", em.direccion], ["Teléfono", em.telefono], ["Web", em.web], ["Protección de datos", em.emailDatos], ["Delegado de protección de datos", em.dpd || "No designado"]]));
    bloque("Quién firma y administra", ad && dl([["Representante", rp.nombre + " · " + rp.dni], ["Cargo", rp.cargo], ["Correo del representante", rp.email], ["Administración", ad.adminsEmails], ["Avisos del personal", ad.avisosPersonalEmails], ["Gestoría", [ad.gestoria, ad.gestoriaEmail].filter(Boolean).join(" · ")]]));
    const mc = S.marca;
    bloque("Marca", mc && el("div", {}, [dl([["Nombre", mc.nombre], ["Color", mc.color]]), mc.logo ? el("img", { src: mc.logo, alt: "Logo del cliente", style: "max-height:60px;max-width:200px" }) : null]));
    const ce = S.centros;
    bloque("Centros", ce && el("div", {}, [el("p", { class: "peq", text: ce.ubicacion === "SI" ? "Pide la ubicación al fichar." : "No pide la ubicación al fichar." }), el("ul", {}, ce.lista.map(c => el("li", { text: c.nombre + " · " + [c.direccion, c.localidad, c.provincia].filter(Boolean).join(", ") + (c.festivos.length ? " · " + c.festivos.length + " festivo(s) local(es): " + c.festivos.map(f => P.fechaCorta(f.fecha) + " " + f.descripcion).join(", ") : " · sin festivos locales") })))]));
    const ho = S.horario;
    bloque("Horario", ho && el("p", { text: ho.plantilla === "PROPIO" ? ho.nombre + ": " + ho.dias.map((t, i) => ["L", "M", "X", "J", "V", "S", "D"][i] + " " + (t || "libre")).join(" · ") : (ho.plantilla === "COMERCIO" ? "Comercio (partida, lunes a sábado)" : ho.plantilla === "OFICINA" ? "Oficina (lunes a viernes)" : "Jornada intensiva (lunes a viernes)") }));
    const dc = S.documentos;
    bloque("Documentos", el("p", { text: dc ? dc.ids.map(id => (r.catalogo.find(x => x.id === id) || { titulo: id }).titulo).join(" · ") : "Los recomendados (no ha elegido)." }));
    const co = sol.contratos;
    bloque("Contratos firmados", co && el("div", {}, [
      dl([["Firmados por", co.firmante], ["Correo verificado", co.email], ["Fecha", P.fechaLarga(co.fecha) + " " + P.horaCorta(co.fecha)], ["Dirección IP", co.ip || "No disponible"]]),
      co.borrador ? el("div", { class: "nota-cajon aviso", text: "Se firmó sobre un borrador de los contratos: no vale como contrato firmado. Al aprobar, tendrás que marcarlo a mano en las comprobaciones cuando haya contratos definitivos firmados." }) : null,
      el("ul", {}, co.documentos.map(d => el("li", {}, [el("a", { href: d.url, target: "_blank", rel: "noopener", text: d.titulo }), el("span", { class: "peq", text: " · huella " + String(d.hash).slice(0, 16) + "…" })])))]));
    const pie = el("div", { class: "chips", style: "margin-top:16px" }); cu.appendChild(pie);
    if (!pendiente) { pie.appendChild(U.boton("Enlace nuevo", "secundario", b => renovarEnlace(b, e), "enlace")); return; }
    pie.appendChild(U.boton("Aprobar y crear su portal", "", async b => {
      if (!await A.dialogo.confirmar("Aprobar el alta de " + e.nombre, "Se crean su hoja y su carpeta y se cargan sus datos, centros, horario, festivos y documentos. Al cliente no se le envía nada.", { ok: "Aprobar" })) return;
      const estado = el("div", { class: "nota-cajon", role: "status", text: "Creando su hoja y su carpeta (puede tardar un minuto)…" }); cu.appendChild(estado);
      const r1 = await A.llamar(b, "superSolicitudAprobar", { codigo: e.codigo, fase: "empresa" }, null, { timeoutMs: 300000 });
      if (!r1) { estado.remove(); return; }
      estado.textContent = "Cargando centros, horario, festivos y documentos…";
      const r2 = await A.llamar(b, "superSolicitudAprobar", { codigo: e.codigo, fase: "organizacion" }, null, { timeoutMs: 300000 });
      if (!r2) { estado.textContent = "La empresa está creada, pero falta cargar su organización. Pulsa otra vez «Aprobar» para terminar."; return; }
      K.empresas = null;
      P.toast("Alta aprobada." + (r2.avisos && r2.avisos.length ? " " + r2.avisos.join(" ") : ""), 9000);
      A.ir("clientes", "alta/" + e.codigo + "/" + (r2.avisos && r2.avisos.length ? "5" : "9"));
    }, "check"));
    pie.appendChild(U.boton("Devolver para corregir", "secundario", async b => {
      const motivo = await A.dialogo.preguntar("Devolver a " + e.nombre, "El cliente verá este texto al abrir su enlace y tendrá que volver a firmar. Avísale tú: desde aquí no se le envía nada.", { etiqueta: "Qué tiene que corregir", requerido: true, ok: "Devolver" });
      if (!motivo) return;
      const r3 = await A.llamar(b, "superSolicitudDevolver", { codigo: e.codigo, motivo: motivo });
      if (r3) { P.toast("Solicitud devuelta. Avisa al cliente para que la corrija con su enlace."); K.empresas = null; A.ir("clientes"); }
    }, "izq"));
  }

  // ---------- Asistente ----------
  function asistente(cont, paso) {
    const A = PA(), U = A.ui, e = K.actual;
    cont.innerHTML = "";
    cont.appendChild(U.cabecera(e ? "Alta de " + e.nombre : "Nuevo cliente", "Cada paso se guarda al pulsar Continuar. Puedes dejarlo a medias y seguir otro día.", [U.boton("Guardar y salir", "secundario", () => { K.empresas = null; A.ir("clientes"); }, "cerrar")]));
    const hecho = e ? (e.paso || 0) : 0;
    cont.appendChild(el("ol", { class: "pasos-alta", "aria-label": "Pasos del alta" }, PASOS.map((t, i) => {
      const n = i + 1, li = el("li", { class: (n === paso ? "actual" : n <= hecho ? "hecho" : "") }, [el("span", { class: "num", text: String(n) }), el("span", { class: "txt", text: t })]);
      if (e && n !== paso && (n <= hecho + 1)) { li.classList.add("pulsable"); li.tabIndex = 0; li.setAttribute("role", "link"); li.addEventListener("click", () => A.ir("clientes", "alta/" + e.codigo + "/" + n)); li.addEventListener("keydown", ev => { if (ev.key === "Enter") A.ir("clientes", "alta/" + e.codigo + "/" + n); }); }
      if (n === paso) li.setAttribute("aria-current", "step");
      return li;
    })));
    const tarjeta = el("div", { class: "tarjeta paso-alta" }), cuerpo = el("div", { class: "cuerpo-paso" }), pie = el("div", { class: "pie-paso" });
    tarjeta.appendChild(el("div", { class: "cab-tarjeta" }, [el("h2", { text: paso + ". " + PASOS[paso - 1] })]));
    tarjeta.appendChild(cuerpo); tarjeta.appendChild(pie); cont.appendChild(tarjeta);
    const siguiente = () => { if (K.actual) { K.actual.paso = Math.max(K.actual.paso || 0, paso); A.ir("clientes", "alta/" + K.actual.codigo + "/" + Math.min(10, paso + 1)); } };
    const atras = paso > 1 && e ? U.boton("Atrás", "secundario", () => A.ir("clientes", "alta/" + e.codigo + "/" + (paso - 1)), "izq") : null;
    const ponerPie = botones => { pie.innerHTML = ""; [atras].concat(botones).forEach(b => { if (b) pie.appendChild(b); }); };
    [null, paso1, paso2, paso3, paso4, paso5, paso6, paso7, paso8, paso9, paso10][paso](cuerpo, ponerPie, siguiente);
  }
  const campoTexto = (U, etiqueta, valor, attrs, ayuda) => { const i = U.entrada(attrs && attrs.type || "text", valor || "", attrs); return { i, c: U.campo(etiqueta, i, ayuda) }; };
  // 2.6.0: cambiar el pack de un cliente ya creado. Su panel muestra solo lo contratado la próxima vez que entre.
  async function formPack(cont, codigo) {
    const A = PA(), U = A.ui;
    if (!K.empresas) await cargarEmpresas();
    const e = (K.empresas || []).find(x => x.codigo === codigo);
    cont.innerHTML = "";
    if (!e) { A.ir("clientes"); return; }
    cont.appendChild(U.cabecera("Pack de " + e.nombre, "Ahora: " + textoPlan(e.plan || "COMPLETO") + ". Su panel y la app de su plantilla muestran solo lo contratado; lo que quites se oculta pero sus datos no se borran."));
    const cu = el("div", { class: "tarjeta", style: "padding:18px" }); cont.appendChild(cu);
    const sel = P.SelectorPack(/^(COMPLETO|MODULOS:)/.test(e.plan || "") ? e.plan : "COMPLETO");
    cu.appendChild(sel.nodo);
    cu.appendChild(el("div", { class: "chips", style: "margin-top:14px" }, [U.boton("Guardar pack", "", async b => {
      const plan = sel.valor();
      if (!plan) return errorEn(cu, "Elige Completo o Por módulos con al menos un módulo.");
      errorEn(cu, "");
      await A.llamar(b, "superEmpresaPlan", { codigo: e.codigo, plan: plan }, r => { e.plan = r.plan; P.toast("Pack guardado: " + r.texto + ".", 6000); A.ir("clientes"); });
    }, "check"), U.boton("Cancelar", "secundario", () => A.ir("clientes"), "cerrar")]));
  }
  function errorEn(cu, texto) { let n = cu.querySelector(".error-paso"); if (!n) { n = el("div", { class: "nota-cajon error error-paso", role: "alert" }); cu.prepend(n); } n.textContent = texto; n.classList.toggle("oculto", !texto); if (texto) n.scrollIntoView({ block: "nearest" }); }

  function paso1(cu, pie, sig) {
    const A = PA(), U = A.ui, e = K.actual;
    if (e) {
      cu.appendChild(el("dl", { class: "resumen-alta" }, [["Código", e.codigo], ["Nombre comercial", e.nombre], ["Razón social", e.razonSocial], ["CIF", e.cif], ["Pack", textoPlan(e.plan)], ["Administración", e.adminEmail]].map(x => [el("dt", { text: x[0] }), el("dd", { text: x[1] || "–" })]).flat()));
      cu.appendChild(el("p", { class: "peq", text: "El código no se puede cambiar. Los demás datos fiscales se corrigen en el paso 3 o, después de la entrega, desde el panel del cliente." }));
      pie([U.boton("Continuar", "", sig, "der")]); return;
    }
    const f = {};
    const g = (k, et, attrs, ay) => { const x = campoTexto(U, et, "", attrs, ay); f[k] = x.i; return x.c; };
    const sPlan = P.SelectorPack("COMPLETO");
    cu.appendChild(el("div", { class: "dos" }, [g("codigo", "Código del cliente", { placeholder: "talleres-ejemplo", maxlength: "30", autocapitalize: "off" }, "Minúsculas, números y guiones. Va en los enlaces y no se puede cambiar."), g("nombre", "Nombre comercial", { maxlength: "80" })]));
    cu.appendChild(el("div", { class: "dos" }, [g("razonSocial", "Razón social", { maxlength: "120" }), g("cif", "CIF o NIF", { maxlength: "12", autocapitalize: "characters" })]));
    cu.appendChild(g("direccion", "Domicilio fiscal", { maxlength: "200" }));
    cu.appendChild(el("div", { class: "dos" }, [g("telefono", "Teléfono", { type: "tel", maxlength: "30" }), g("web", "Web", { type: "url", placeholder: "https://", maxlength: "200" })]));
    cu.appendChild(el("div", { class: "dos" }, [g("adminEmail", "Correo de quien lo administrará", { type: "email" }, "Entrará al panel con un código que le llega a este correo."), g("emailDatos", "Correo para protección de datos", { type: "email" }, "Vacío: el de administración.")]));
    cu.appendChild(el("h3", { text: "Pack contratado", style: "margin:14px 0 6px;font-size:1rem" }));
    cu.appendChild(sPlan.nodo);
    f.codigo.addEventListener("input", () => { f.codigo.value = f.codigo.value.toLowerCase().replace(/[^a-z0-9-]/g, ""); });
    pie([U.boton("Crear y continuar", "", async b => {
      const x = {}; Object.keys(f).forEach(k => { x[k] = f[k].value.trim(); }); x.plan = sPlan.valor();
      if (!x.plan) return errorEn(cu, "Elige el pack: Completo o Por módulos con al menos un módulo.");
      if (!/^[a-z0-9-]{2,30}$/.test(x.codigo)) return errorEn(cu, "El código solo admite minúsculas, números y guiones (de 2 a 30).");
      if (!x.nombre || !x.razonSocial) return errorEn(cu, "Escribe el nombre comercial y la razón social.");
      if (!cifValido(x.cif)) return errorEn(cu, "El CIF o NIF no es válido: revisa la letra o el dígito de control.");
      if (!CORREO.test(x.adminEmail) || (x.emailDatos && !CORREO.test(x.emailDatos))) return errorEn(cu, "Revisa los correos.");
      errorEn(cu, "");
      const r = await A.llamar(b, "superEmpresaCrear", { datosEmpresa: x });
      if (!r) return;
      K.actual = { codigo: r.codigo, nombre: x.nombre, razonSocial: x.razonSocial, cif: x.cif.toUpperCase(), plan: x.plan, adminEmail: x.adminEmail, estado: "BORRADOR", paso: 1, activa: false, preparada: false };
      K.empresas = [K.actual];
      A.ir("clientes", "alta/" + r.codigo + "/2");
    }, "der")]);
  }
  function paso2(cu, pie, sig) {
    const A = PA(), U = A.ui, e = K.actual;
    const estado = el("div", { class: "estado-preparacion", role: "status" });
    cu.appendChild(el("p", { text: "Se crea la hoja de datos del cliente, su carpeta en Drive, su clave de emergencia y los catálogos (tipos de ausencia, festivos nacionales). Tarda alrededor de un minuto. Si se corta, vuelve a pulsar: no se duplica nada." }));
    cu.appendChild(estado);
    if (e.preparada) estado.appendChild(el("p", {}, [U.chip("Preparada", "ok"), " La hoja y la carpeta ya existen. Puedes repetirlo si algo falló."]));
    const preparar = U.boton(e.preparada ? "Repetir la preparación" : "Preparar", e.preparada ? "secundario" : "", async b => {
      estado.innerHTML = ""; estado.appendChild(el("p", {}, [el("span", { class: "cargando" }), " Preparando la hoja y la carpeta. No cierres esta pestaña."]));
      const r = await A.llamar(b, "superEmpresaPreparar", { codigo: e.codigo }, null, { timeoutMs: 330000 });
      estado.innerHTML = "";
      if (!r) { estado.appendChild(el("p", { class: "nota-cajon error", text: "No se ha terminado. Vuelve a pulsar Preparar: lo hecho no se repite." })); return; }
      e.preparada = true; e.activa = true; e.estado = r.estado || "PREPARADA"; e.paso = Math.max(e.paso || 0, 2);
      estado.appendChild(el("p", {}, [U.chip("Preparada", "ok"), " Todo listo para configurar."]));
      ponerSeguir();
    }, "organizacion");
    const ponerSeguir = () => pie([preparar, e.preparada ? U.boton("Continuar", "", sig, "der") : null]);
    ponerSeguir();
  }
  function paso3(cu, pie, sig) {
    const A = PA(), U = A.ui, e = K.actual, f = {};
    const g = (k, et, v, attrs, ay) => { const x = campoTexto(U, et, v, attrs, ay); f[k] = x.i; return x.c; };
    cu.appendChild(el("h3", { text: "Administración" }));
    cu.appendChild(el("div", { class: "dos" }, [g("adminsEmails", "Correos de administración", e.adminEmail, {}, "Separados por comas. Entran al panel con un código por correo."), g("avisosPersonalEmails", "Correos para avisos", e.adminEmail, {}, "Reciben los avisos de personal (ausencias, olvidos de fichaje).")]));
    cu.appendChild(el("h3", { text: "Persona que firma por la empresa" }));
    cu.appendChild(el("div", { class: "dos" }, [g("firmanteNombre", "Nombre y apellidos", "", { maxlength: "120" }), g("firmanteDni", "DNI o NIE", "", { maxlength: "12" })]));
    cu.appendChild(el("div", { class: "dos" }, [g("firmanteCargo", "Cargo", "", { maxlength: "80", placeholder: "Administradora única" }), g("firmanteEmail", "Correo", e.adminEmail, { type: "email" })]));
    cu.appendChild(el("h3", { text: "Gestoría (opcional)" }));
    cu.appendChild(el("div", { class: "dos" }, [g("gestoria", "Nombre", "", { maxlength: "120" }), g("gestoriaEmail", "Correo", "", { type: "email" }, "Los envíos a la gestoría siempre son manuales, con el visto bueno del cliente.")]));
    pie([U.boton("Continuar", "", async b => {
      const c = {}; Object.keys(f).forEach(k => { c[k] = f[k].value.trim(); });
      const correos = c.adminsEmails.split(/[\s,;]+/).filter(Boolean).concat(c.avisosPersonalEmails.split(/[\s,;]+/).filter(Boolean));
      if (!c.adminsEmails || correos.some(x => !CORREO.test(x))) return errorEn(cu, "Revisa los correos de administración y avisos.");
      if (!c.firmanteNombre || !dniValido(c.firmanteDni) || !c.firmanteCargo || !CORREO.test(c.firmanteEmail)) return errorEn(cu, "Completa los datos de la persona firmante (el DNI con su letra correcta).");
      if (c.gestoriaEmail && !CORREO.test(c.gestoriaEmail)) return errorEn(cu, "El correo de la gestoría no es válido.");
      errorEn(cu, "");
      const r = await A.llamar(b, "superEmpresaConfig", { codigo: e.codigo, config: c });
      if (r) sig();
    }, "der")]);
  }
  function paso4(cu, pie, sig) {
    const A = PA(), U = A.ui, e = K.actual;
    const fNombre = U.entrada("text", e.nombre, { maxlength: "80" });
    const fColor = U.entrada("color", "#1A5FB4"), fColorT = U.entrada("text", "#1A5FB4", { maxlength: "7", "aria-label": "Color principal en hexadecimal" });
    const fOsc = U.entrada("color", window.oscurecerColor ? window.oscurecerColor("#1A5FB4") : "#144A8C"), fOscT = U.entrada("text", fOsc.value.toUpperCase(), { maxlength: "7", "aria-label": "Color oscuro en hexadecimal" });
    const fLogoUrl = U.entrada("url", "", { placeholder: "https://… (opcional)" });
    const fLogo = el("input", { type: "file", accept: "image/png,image/jpeg,image/webp" });
    let logo = "", oscuroTocado = false;
    const aviso = el("div", { class: "nota-cajon", role: "status" });
    const vista = el("div", { class: "vista-marca", "aria-label": "Vista previa de la marca" });
    const pintarVista = () => {
      const col = fColorT.value.trim();
      vista.innerHTML = "";
      const imgLogo = (logo || fLogoUrl.value.trim()) ? el("img", { src: logo || fLogoUrl.value.trim(), alt: "Logo" }) : el("strong", { text: fNombre.value || e.nombre });
      vista.appendChild(el("div", { class: "vm-lateral" }, [el("div", { class: "vm-logo" }, [imgLogo]), el("div", { class: "vm-item activa", text: "Inicio" }), el("div", { class: "vm-item", text: "Personas" }), el("div", { class: "vm-item", text: "Jornada" })]));
      vista.appendChild(el("div", { class: "vm-cuerpo" }, [el("div", { class: "vm-titulo", text: "Hoy" }), el("button", { type: "button", class: "btn", text: "Fichar entrada", tabindex: "-1" }), el("button", { type: "button", class: "btn secundario", text: "Ver informe", tabindex: "-1" })]));
      if (window.coloresMarcaEn) window.coloresMarcaEn(vista, { color: col, colorOscuro: fOscT.value.trim() });
      const c = contraste(col);
      aviso.className = "nota-cajon" + (c !== null && c < 4.5 ? " aviso" : "");
      aviso.textContent = c === null ? "Escribe el color como #RRGGBB." : c >= 4.5 ? "Contraste del texto blanco sobre el color: " + String(c).replace(".", ",") + " a 1. Suficiente (AA)." : "Contraste del texto blanco sobre el color: " + String(c).replace(".", ",") + " a 1. No llega al mínimo AA (4,5): elige un tono más oscuro.";
    };
    const sincronizar = (desdeTexto) => {
      if (desdeTexto && /^#[0-9A-Fa-f]{6}$/.test(fColorT.value.trim())) fColor.value = fColorT.value.trim(); else if (!desdeTexto) fColorT.value = fColor.value.toUpperCase();
      if (!oscuroTocado && window.oscurecerColor) { const o = window.oscurecerColor(fColorT.value.trim()); if (o) { fOsc.value = o; fOscT.value = o; } }
      pintarVista();
    };
    fColor.addEventListener("input", () => sincronizar(false)); fColorT.addEventListener("input", () => sincronizar(true));
    fOsc.addEventListener("input", () => { oscuroTocado = true; fOscT.value = fOsc.value.toUpperCase(); pintarVista(); });
    fOscT.addEventListener("input", () => { oscuroTocado = true; if (/^#[0-9A-Fa-f]{6}$/.test(fOscT.value.trim())) fOsc.value = fOscT.value.trim(); pintarVista(); });
    fNombre.addEventListener("input", pintarVista); fLogoUrl.addEventListener("input", () => { if (fLogoUrl.value.trim()) logo = ""; pintarVista(); });
    fLogo.addEventListener("change", async () => {
      const file = fLogo.files && fLogo.files[0]; if (!file) return;
      try { logo = await reducirLogo(file); fLogoUrl.value = ""; pintarVista(); P.toast("Logo reducido a " + Math.round(logo.length / 1024) + " KB."); }
      catch (err) { P.toast(err.message, 6000); }
    });
    cu.appendChild(el("div", { class: "dos" }, [U.campo("Nombre que se muestra", fNombre), el("div", {}, [U.campo("Logo (PNG, JPEG o WEBP)", fLogo, "Se reduce en este navegador a 240 píxeles antes de guardarlo."), U.campo("O la dirección del logo", fLogoUrl)])]));
    cu.appendChild(el("div", { class: "dos" }, [el("div", { class: "campo" }, [el("label", { text: "Color principal" }), el("div", { class: "fila-color" }, [fColor, fColorT])]), el("div", { class: "campo" }, [el("label", { text: "Color oscuro (se propone solo)" }), el("div", { class: "fila-color" }, [fOsc, fOscT])])]));
    cu.appendChild(aviso); cu.appendChild(vista);
    pintarVista();
    pie([U.boton("Continuar", "", async b => {
      const col = fColorT.value.trim(), osc = fOscT.value.trim();
      if (!/^#[0-9A-Fa-f]{6}$/.test(col) || !/^#[0-9A-Fa-f]{6}$/.test(osc)) return errorEn(cu, "Escribe los colores como #RRGGBB.");
      const url = fLogoUrl.value.trim();
      if (url && !/^https:\/\/[^\s"'<>]+$/.test(url)) return errorEn(cu, "La dirección del logo debe empezar por https://");
      errorEn(cu, "");
      const r = await A.llamar(b, "superEmpresaMarca", { codigo: e.codigo, marca: { nombre: fNombre.value.trim(), color: col, colorOscuro: osc, logo: logo || url } });
      if (r) { e.nombre = fNombre.value.trim() || e.nombre; sig(); }
    }, "der")]);
  }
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
          if (url.length > 40000) { mal(new Error("No se ha podido dejar el logo por debajo de 40 KB. Usa una imagen más sencilla o una dirección https.")); return; }
          ok(url);
        };
        img.src = fr.result;
      };
      fr.readAsDataURL(file);
    });
  }
  async function cargarCentros(e) {
    const r = await PA().api("superEmpresaCentro", { codigo: e.codigo, listar: true });
    K.centros = r.centros || []; K.geolocalizacion = r.geolocalizacion || "NO";
    return K.centros;
  }
  function paso5(cu, pie, sig) {
    const A = PA(), U = A.ui, e = K.actual;
    const lista = el("div", { class: "lista-centros" });
    const pintarLista = () => {
      lista.innerHTML = "";
      if (!K.centros.length) { lista.appendChild(el("p", { class: "peq", text: "Todavía no hay centros." })); return; }
      const tb = U.tabla(["Centro", "Localidad", "Festivos", "Ubicación"]);
      K.centros.forEach(c => tb.tBodies[0].appendChild(U.fila([{ text: c.nombre }, { text: c.localidad || "" }, { text: c.festivos || "" }, { text: c.latitud !== "" && c.latitud !== undefined && c.latitud !== null ? "Sí, radio " + (c.radioM || 250) + " m" : "Sin coordenadas" }])));
      lista.appendChild(el("div", { class: "tabla-scroll" }, [tb]));
    };
    const f = {};
    const g = (k, et, v, attrs, ay) => { const x = campoTexto(U, et, v, attrs, ay); f[k] = x.i; return x.c; };
    cu.appendChild(lista);
    cu.appendChild(el("h3", { text: "Añadir un centro" }));
    cu.appendChild(el("div", { class: "dos" }, [g("nombre", "Nombre del centro", "", { maxlength: "80" }), g("festivos", "Calendarios de festivos", "Nacional", {}, "Separados por comas: Nacional, la comunidad y la localidad. Los festivos se cargan en el paso 7.")]));
    cu.appendChild(el("div", { class: "dos" }, [g("direccion", "Dirección", ""), g("localidad", "Localidad", "")]));
    cu.appendChild(el("div", { class: "dos" }, [g("provincia", "Provincia", ""), g("radioM", "Radio para fichar (metros)", "250", { type: "number", min: "20", max: "5000" })]));
    cu.appendChild(el("div", { class: "dos" }, [g("latitud", "Latitud", "", { inputmode: "decimal" }), g("longitud", "Longitud", "", { inputmode: "decimal" })]));
    const nota = el("p", { class: "peq" }); cu.appendChild(nota);
    const localizar = U.boton("Localizar en el mapa", "secundario", async b => {
      const r = await A.llamar(b, "superEmpresaCentro", { codigo: e.codigo, localizar: true, centro: { direccion: f.direccion.value, localidad: f.localidad.value, provincia: f.provincia.value } });
      if (!r || !r.geo) return;
      f.latitud.value = r.geo.latitud; f.longitud.value = r.geo.longitud;
      nota.textContent = "Encontrado: " + r.geo.direccion + (r.geo.aproximado ? ". Es aproximado: compruébalo antes de guardar." : ".");
    }, "centro");
    const anadir = U.boton("Añadir centro", "secundario", async b => {
      if (!f.nombre.value.trim()) return errorEn(cu, "Escribe el nombre del centro.");
      errorEn(cu, "");
      const c = { nombre: f.nombre.value.trim(), direccion: f.direccion.value.trim(), localidad: f.localidad.value.trim(), provincia: f.provincia.value.trim(), festivos: f.festivos.value.trim(), radioM: f.radioM.value, latitud: f.latitud.value.replace(",", "."), longitud: f.longitud.value.replace(",", ".") };
      const r = await A.llamar(b, "superEmpresaCentro", { codigo: e.codigo, centro: c });
      if (!r) return;
      K.centros = r.centros || K.centros; pintarLista();
      ["nombre", "direccion", "latitud", "longitud"].forEach(k => { f[k].value = ""; }); nota.textContent = "";
      P.toast("Centro añadido.");
    }, "mas");
    pie([localizar, anadir, U.boton("Continuar", "", () => { if (!K.centros.length) return errorEn(cu, "Añade al menos un centro."); sig(); }, "der")]);
    pintarLista();
    cargarCentros(e).then(pintarLista).catch(() => {});
  }
  function paso6(cu, pie, sig) {
    const A = PA(), U = A.ui, e = K.actual;
    const opciones = [["COMERCIO", "Comercio", "Jornada partida de lunes a sábado: 9:30 a 13:30 y 17:00 a 20:30; sábado de 10:00 a 14:00."], ["OFICINA", "Oficina", "Lunes a viernes: 8:00 a 14:00 y 15:00 a 17:00."], ["INTENSIVA", "Jornada intensiva", "Lunes a viernes de 8:00 a 15:00."], ["BLANCO", "Empezar en blanco", "Escribe los tramos de cada día."]];
    let elegida = "COMERCIO";
    const DIAS = ["Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado", "Domingo"];
    const fNombre = U.entrada("text", "Horario general", { maxlength: "80" });
    const fDias = DIAS.map((d, i) => U.entrada("text", i < 5 ? "09:00-14:00, 16:00-19:00" : "", { placeholder: "Libre", "aria-label": "Tramos del " + d.toLowerCase() }));
    const blanco = el("div", { class: "oculto" }, [U.campo("Nombre del horario", fNombre)].concat(DIAS.map((d, i) => U.campo(d, fDias[i]))));
    const grupo = el("div", { class: "opciones-horario", role: "radiogroup", "aria-label": "Plantilla de horario" });
    opciones.forEach(o => {
      const r = el("input", { type: "radio", name: "plantilla-horario", value: o[0] }); r.checked = o[0] === elegida;
      r.addEventListener("change", () => { elegida = o[0]; blanco.classList.toggle("oculto", elegida !== "BLANCO"); });
      grupo.appendChild(el("label", { class: "chk bloque" }, [r, el("span", {}, [el("strong", { text: o[1] }), el("span", { class: "peq", text: o[2] })])]));
    });
    cu.appendChild(el("p", { text: "Es el horario que se aplica a quien no tenga uno propio ni de su centro. Después se puede retocar en Organización, Horarios." }));
    cu.appendChild(grupo); cu.appendChild(blanco);
    pie([U.boton("Continuar", "", async b => {
      const datos = { codigo: e.codigo };
      if (elegida === "BLANCO") datos.horario = { nombre: fNombre.value.trim() || "Horario general", dias: [fDias.map(x => x.value.trim() ? { t: x.value.trim() } : {})] };
      else datos.plantilla = elegida;
      const r = await A.llamar(b, "superEmpresaHorario", datos);
      if (r) sig();
    }, "der")]);
  }
  function paso7(cu, pie, sig) {
    const A = PA(), U = A.ui, e = K.actual;
    const anio = new Date().getFullYear();
    const fCal = U.entrada("text", "", { maxlength: "60", placeholder: "Por ejemplo, Andalucía o el nombre de la localidad" });
    const fTexto = el("textarea", { rows: "8", placeholder: "2027-02-28;Día de Andalucía\n2027-09-08;Feria local" });
    const resumen = el("div", { class: "resumen-festivos" }), previa = el("div");
    cu.appendChild(el("p", { text: "Los festivos nacionales ya están cargados. Pega aquí los de la comunidad y los dos locales de cada localidad, uno por línea: fecha;descripción. El nombre del calendario debe coincidir con el que pusiste en el centro (paso 5)." }));
    cu.appendChild(resumen);
    cu.appendChild(el("div", { class: "dos" }, [U.campo("Calendario", fCal), el("div")]));
    cu.appendChild(U.campo("Festivos", fTexto));
    cu.appendChild(previa);
    const pintarResumen = r => {
      resumen.innerHTML = "";
      const cals = Object.keys(r.calendarios || {});
      resumen.appendChild(el("p", { class: "peq", text: cals.length ? "Calendarios: " + cals.map(c => c + " (" + r.calendarios[c].total + ", " + r.calendarios[c].anioActual + " de " + anio + ")").join(" · ") : "Sin festivos todavía." }));
      if (!r.hayAnioActual) resumen.appendChild(el("div", { class: "nota-cajon aviso", text: "No hay festivos de " + anio + ". Los nacionales que trae el portal son de 2027: añade los del año en curso." }));
    };
    const pintarPrevia = r => {
      previa.innerHTML = "";
      const tb = U.tabla(["Línea", "Fecha", "Descripción", "Estado"]);
      (r.filas || []).forEach(f => tb.tBodies[0].appendChild(U.fila([{ text: String(f.linea) }, { text: f.fecha }, { text: f.descripcion }, el("td", {}, [f.error ? U.chip(f.error, "error") : f.guardado ? U.chip("Guardado", "ok") : f.yaEsta ? U.chip("Ya estaba", "neutro") : U.chip("Correcto", "ok")])])));
      if ((r.filas || []).length) previa.appendChild(el("div", { class: "tabla-scroll" }, [tb]));
    };
    A.api("superEmpresaFestivos", { codigo: e.codigo, texto: "", vistaPrevia: true }).then(pintarResumen).catch(() => {});
    pie([U.boton("Ver cómo queda", "secundario", async b => { const r = await A.llamar(b, "superEmpresaFestivos", { codigo: e.codigo, calendario: fCal.value.trim(), texto: fTexto.value, vistaPrevia: true }); if (r) { pintarPrevia(r); pintarResumen(r); } }, "ver"),
      U.boton("Guardar festivos", "secundario", async b => {
        if (!fCal.value.trim()) return errorEn(cu, "Escribe el nombre del calendario.");
        errorEn(cu, "");
        const r = await A.llamar(b, "superEmpresaFestivos", { codigo: e.codigo, calendario: fCal.value.trim(), texto: fTexto.value });
        if (r) { pintarPrevia(r); pintarResumen(r); P.toast((r.guardados || 0) + " festivo(s) guardados."); fTexto.value = ""; }
      }, "check"),
      U.boton("Continuar", "", sig, "der")]);
  }
  function paso8(cu, pie, sig) {
    const A = PA(), U = A.ui, e = K.actual;
    U.cargandoEn(cu, "Cargando el catálogo");
    A.api("superEmpresaDocumentos", { codigo: e.codigo }).then(r => {
      cu.innerHTML = "";
      const activos = String(r.activos || "").split(/[\s,;]+/).filter(Boolean);
      cu.appendChild(el("p", { text: "Documentos que el cliente podrá enviar a firmar a su plantilla. Revisa con el cliente que los textos encajan con su empresa antes de activarlos." }));
      const chks = [];
      r.catalogo.forEach(d => {
        const c = el("input", { type: "checkbox", value: d.id }); c.checked = activos.length ? activos.indexOf(d.id) >= 0 : true; chks.push(c);
        cu.appendChild(el("label", { class: "chk bloque" }, [c, el("span", {}, [el("strong", { text: d.titulo }), d.obligatorio ? el("span", { class: "peq", text: "Marcado como obligatorio en el portal: lo exige la normativa (registro de jornada, protección de datos, prevención de riesgos) o es necesario para la nómina. Conviene dejarlo activo." }) : el("span", { class: "peq", text: "Opcional." })])]));
      });
      pie([U.boton("Continuar", "", async b => {
        const ids = chks.filter(c => c.checked).map(c => c.value);
        if (!ids.length) return errorEn(cu, "Elige al menos un documento.");
        const r2 = await A.llamar(b, "superEmpresaDocumentos", { codigo: e.codigo, ids: ids });
        if (r2) sig();
      }, "der")]);
    }).catch(err => { cu.innerHTML = ""; errorEn(cu, err.message); });
  }

  const CABECERAS_IMPORT = ["nombre", "apellidos", "dni", "email", "movil", "puesto", "centro", "departamento", "fechaAlta", "jornada", "porcentaje", "vacacionesDias", "codigoNomina"];
  const norm = s => String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]/g, "");
  function fechaImport(v) {
    v = String(v || "").trim(); if (!v) return "";
    let m = v.match(/^(\d{4})-(\d{2})-(\d{2})$/); if (m) return v;
    m = v.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/); if (m) return m[3] + "-" + ("0" + m[2]).slice(-2) + "-" + ("0" + m[1]).slice(-2);
    return null;
  }
  function validarFilas(filas, centros) {
    const vistosDni = {}, vistosEmail = {}, nombresCentro = centros.map(c => norm(c.nombre));
    return filas.map((f, i) => {
      const err = [];
      ["nombre", "apellidos", "dni", "email", "puesto"].forEach(k => { if (!String(f[k] || "").trim()) err.push("falta " + k); });
      if (f.dni && !dniValido(f.dni)) err.push("DNI o NIE no válido");
      if (f.email && !CORREO.test(String(f.email).trim())) err.push("correo no válido");
      const dn = String(f.dni || "").toUpperCase().replace(/[\s.-]/g, ""), em = String(f.email || "").trim().toLowerCase();
      if (dn && vistosDni[dn]) err.push("DNI repetido en la fila " + vistosDni[dn]); else if (dn) vistosDni[dn] = f.fila;
      if (em && vistosEmail[em]) err.push("correo repetido en la fila " + vistosEmail[em]); else if (em) vistosEmail[em] = f.fila;
      if (f.centro && nombresCentro.indexOf(norm(f.centro)) < 0) err.push("el centro no existe");
      const fa = fechaImport(f.fechaAlta); if (fa === null) err.push("fecha de alta no válida"); else f.fechaAlta = fa;
      if (f.porcentaje !== "" && f.porcentaje !== undefined && (isNaN(Number(String(f.porcentaje).replace(",", "."))) || Number(String(f.porcentaje).replace(",", ".")) <= 0 || Number(String(f.porcentaje).replace(",", ".")) > 100)) err.push("porcentaje de 1 a 100");
      f.dni = dn; f.email = em;
      return { fila: f, errores: err };
    });
  }
  function paso9(cu, pie, sig) {
    const A = PA(), U = A.ui, e = K.actual;
    let validadas = [];
    const fArch = el("input", { type: "file", accept: ".csv,.xlsx,.xls,text/csv" });
    const tabla = el("div"), resumen = el("div", { role: "status" });
    cu.appendChild(el("p", {}, ["Descarga la ", el("a", { href: "assets/plantilla-importacion.csv", download: "plantilla-importacion.csv", text: "plantilla de importación" }), ", rellénala con una persona por fila y súbela aquí (CSV o Excel). El fichero se lee en este navegador y no se guarda. No se envía ningún correo a la plantilla: los enlaces de PIN y de firma los lanza después el administrador del cliente."]));
    cu.appendChild(U.campo("Fichero con la plantilla", fArch));
    cu.appendChild(resumen); cu.appendChild(tabla);
    const pintarTabla = (resultados) => {
      tabla.innerHTML = "";
      const tb = U.tabla(["Fila", "Persona", "DNI", "Correo", "Centro", "Estado"]);
      validadas.forEach(v => {
        const res = resultados && resultados[v.fila.fila];
        const est = res ? (res.ok ? U.chip("Creada", "ok") : U.chip(res.error, "error")) : v.errores.length ? U.chip(v.errores.join("; "), "error") : U.chip("Correcta", "ok");
        tb.tBodies[0].appendChild(U.fila([{ text: String(v.fila.fila) }, { text: v.fila.nombre + " " + v.fila.apellidos }, { text: v.fila.dni }, { text: v.fila.email }, { text: v.fila.centro || "" }, el("td", {}, [est])], { class: v.errores.length ? "fila-error" : "" }));
      });
      tabla.appendChild(el("div", { class: "tabla-scroll" }, [tb]));
    };
    const importar = U.boton("Importar", "", async b => {
      const buenas = validadas.filter(v => !v.errores.length).map(v => v.fila);
      if (!buenas.length) return errorEn(cu, "No hay filas correctas que importar.");
      errorEn(cu, "");
      const resultados = {}; let creadas = 0;
      for (let i = 0; i < buenas.length; i += 25) {
        resumen.textContent = "Importando " + Math.min(buenas.length, i + 25) + " de " + buenas.length + "…";
        const r = await A.llamar(b, "superImportarTrabajadores", { codigo: e.codigo, filas: buenas.slice(i, i + 25) }, null, { timeoutMs: 300000 });
        if (!r) break;
        (r.resultados || []).forEach(x => { resultados[x.fila] = x; if (x.ok) creadas++; });
      }
      resumen.textContent = creadas + " persona(s) creadas. Revisa en la tabla las que han dado error.";
      pintarTabla(resultados);
    }, "subir");
    fArch.addEventListener("change", async () => {
      const file = fArch.files && fArch.files[0]; if (!file) return;
      if (!window.XLSX) return errorEn(cu, "No se ha podido cargar la librería de Excel. Vuelve a cargar la página.");
      try {
        if (!K.centros.length) await cargarCentros(e).catch(() => []);
        const buf = await file.arrayBuffer();
        const wb = XLSX.read(buf, { type: "array", raw: false }), hoja = wb.Sheets[wb.SheetNames[0]];
        const filas = XLSX.utils.sheet_to_json(hoja, { header: 1, defval: "", raw: false });
        if (filas.length < 2) return errorEn(cu, "El fichero no tiene filas.");
        const cab = filas[0].map(norm), mapa = {};
        CABECERAS_IMPORT.forEach(k => { const i = cab.indexOf(norm(k)); if (i >= 0) mapa[k] = i; });
        const faltan = ["nombre", "apellidos", "dni", "email", "puesto"].filter(k => mapa[k] === undefined);
        if (faltan.length) return errorEn(cu, "Faltan columnas en la cabecera: " + faltan.join(", ") + ". Usa la plantilla.");
        if (filas.length > 501) return errorEn(cu, "Como mucho 500 personas por fichero.");
        errorEn(cu, "");
        const datos = filas.slice(1).map((r, i) => { const o = { fila: i + 2 }; CABECERAS_IMPORT.forEach(k => { o[k] = mapa[k] === undefined ? "" : String(r[mapa[k]] || "").trim(); }); return o; }).filter(o => CABECERAS_IMPORT.some(k => o[k]));
        validadas = validarFilas(datos, K.centros);
        const malas = validadas.filter(v => v.errores.length).length;
        resumen.textContent = validadas.length + " fila(s) leídas: " + (validadas.length - malas) + " correctas y " + malas + " con errores. Solo se importan las correctas, en lotes de 25.";
        pintarTabla(null);
      } catch (err) { errorEn(cu, "No se ha podido leer el fichero: " + err.message); }
      finally { fArch.value = ""; }
    });
    pie([importar, U.boton("Continuar", "", sig, "der")]);
  }
  function paso10(cu, pie) {
    const A = PA(), U = A.ui, e = K.actual;
    U.cargandoEn(cu, "Comprobando");
    const cargar = manuales => A.api("superEmpresaComprobar", Object.assign({ codigo: e.codigo }, manuales ? { manuales: manuales } : {}), { timeoutMs: 120000 }).then(r => pintar10(r)).catch(err => { cu.innerHTML = ""; errorEn(cu, err.message); });
    const pintar10 = r => {
      cu.innerHTML = "";
      if (r.empresa) Object.assign(e, r.empresa);
      const auto = r.comprobaciones.filter(c => c.auto), man = r.comprobaciones.filter(c => !c.auto);
      cu.appendChild(el("h3", { text: "Comprobaciones automáticas" }));
      cu.appendChild(el("ul", { class: "lista-comprobacion" }, auto.map(c => el("li", { class: c.ok ? "ok" : "falta" }, [U.ico(c.ok ? "check" : "aviso"), el("span", {}, [el("strong", { text: c.texto }), c.detalle ? el("span", { class: "peq", text: " " + c.detalle }) : null])]))));
      cu.appendChild(el("h3", { text: "Comprobaciones manuales" }));
      man.forEach(c => {
        const x = el("input", { type: "checkbox" }); x.checked = c.ok;
        x.addEventListener("change", () => { const m = {}; m[c.id] = x.checked; cargar(m); });
        cu.appendChild(el("label", { class: "chk bloque" }, [x, el("span", { text: c.texto })]));
      });
      if (r.enlaces) {
        const lineas = ["Portal del personal de " + e.nombre, "", "Personal (firmar y entrar): " + r.enlaces.index, "Fichar: " + r.enlaces.jornada, "Panel de administración: " + r.enlaces.panel, "Tableta del centro: " + r.enlaces.tableta, "",
          "El administrador entra con su correo (" + (e.adminEmail || "") + ") y un código que le llega por correo.", "Los envíos a la gestoría son siempre manuales, con vuestro visto bueno."];
        cu.appendChild(el("h3", { text: "Enlaces de acceso" }));
        cu.appendChild(el("pre", { class: "hoja-entrega", text: lineas.join("\n") }));
        cu.appendChild(el("div", { class: "chips" }, [U.boton("Copiar todo", "mini secundario", async () => { try { await navigator.clipboard.writeText(lineas.join("\n")); P.toast("Copiado."); } catch (x) { P.toast("No se ha podido copiar: selecciona el texto.", 5000); } }, "copiar"),
          U.boton("Descargar hoja de entrega", "mini secundario", () => U.descargarTexto("entrega-" + e.codigo + ".txt", lineas.join("\r\n"), "text/plain;charset=utf-8"), "descargar")]));
        cu.appendChild(el("p", { class: "peq", text: "Desde aquí no se envía nada al cliente: envíale la hoja de entrega cuando quieras." }));
      }
      const listo = man.filter(c => c.id === "contrato" || c.id === "encargo").every(c => c.ok);
      pie([e.estado !== "ENTREGADA" ? U.boton("Marcar como entregada", listo ? "" : "secundario", async b => {
        if (!listo) return errorEn(cu, "Antes de entregar, marca como firmados el contrato de servicio y el de encargo del tratamiento.");
        const r2 = await A.llamar(b, "superEmpresaEstado", { codigo: e.codigo, accion: "ENTREGAR" });
        if (r2) { P.toast("Cliente entregado."); K.empresas = null; A.ir("clientes"); }
      }, "check") : U.chip("Entregada", "ok"), U.boton("Volver a la lista", "secundario", () => { K.empresas = null; A.ir("clientes"); })]);
    };
    cargar(null);
  }

  arrancar();
})();
