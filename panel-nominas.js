/* 2.4.0 · Incidencias para nóminas en el panel: tarjeta en Informes (vista previa, Excel genérico, borrador
   para a3nom y plantilla para Sage) y pestaña "Nóminas" en Organización (programa, código de empresa, mapa de
   conceptos y código de cada persona). Nada se envía a la gestoría desde aquí: se descarga o va a tu correo.
   Se apoya en window.PanelAdmin y en SheetJS (vendor/xlsx.full.min.js), que el panel ya carga. */
(function () {
  "use strict";
  const P = window.Portal; if (!P) return;
  const el = P.el;
  const PA = () => window.PanelAdmin;
  const N = { mes: "", formato: "GENERICO" };
  const FORMATOS = [["GENERICO", "Excel genérico (cualquier gestoría)"], ["A3NOM", "a3nom: fichero de enlace (borrador)"], ["SAGE", "Sage: plantilla para copiar (borrador)"]];
  const UNIDADES = [["HORAS", "Horas"], ["DIAS", "Días naturales"], ["DIAS_LABORABLES", "Días laborables"], ["IMPORTE", "Importe"]];
  const CAB = ["Código", "Código nómina", "Persona", "DNI", "Centro", "Departamento", "% jornada", "Alta en el mes", "Baja en el mes", "Días naturales", "Días laborables", "Días trabajados", "Festivos trabajados",
    "Horas teóricas", "Horas trabajadas", "Ordinarias", "Exceso sobre horario", "En festivo", "En día libre", "Nocturnas", "Ausencias retribuidas (h)", "Ausencias no retribuidas (h)", "Saldo del mes (h)",
    "Vacaciones (días)", "IT común (días)", "IT accidente (días)", "Nacimiento (días)", "Permiso retribuido (días)", "Permiso no retribuido (días)", "Compensación (h)", "Estado del mes", "Conformidad", "Correcciones", "Avisos"];
  const fila = p => { const a = (c, k) => (p.ausencias[c] || {})[k || "diasNaturales"] || 0; return [p.codigo, p.codigoNomina, p.nombre, p.dni, p.centro, p.departamento, p.porcentaje, p.alta, p.baja, p.dias.naturales, p.dias.laborables, p.dias.trabajados, p.dias.festivosTrabajados,
    p.horas.teoricas, p.horas.trabajadas, p.horas.ordinarias, p.horas.exceso, p.horas.festivo, p.horas.libre, p.horas.nocturnas, p.horas.ausRetribuidas, p.horas.ausNoRetribuidas, p.horas.saldo,
    a("VACACIONES"), a("IT_COMUN"), a("IT_ACCIDENTE"), a("NACIMIENTO"), a("PERMISO_RETRIBUIDO"), a("PERMISO_NO_RETRIBUIDO"), a("COMPENSACION", "horas"), p.control.estadoMes, p.control.conformidad, p.control.correcciones, p.avisos.join("; ")]; };

  function arrancar() {
    const A = PA(); if (!A || !A.ganchos) return;
    A.ganchos.informes.push((...x) => A.datos.tiene("NOMINAS") ? tarjetaInformes(...x) : null);
    A.ganchos.organizacion.push(() => A.datos.global() && A.datos.tiene("NOMINAS") ? { id: "nominas", texto: "Nóminas", pintar: pintarOrganizacion } : null);
  }

  // ---------- Informes ----------
  function tarjetaInformes(rejilla) {
    const A = PA(), U = A.ui, F = A.fechas;
    if (!N.mes) N.mes = F.mesAnterior();
    const fMes = U.entrada("month", N.mes, { "aria-label": "Mes de las incidencias" });
    fMes.addEventListener("change", () => { if (fMes.value) N.mes = fMes.value; });
    const sFmt = U.selector(FORMATOS, N.formato, null, { "aria-label": "Formato" });
    sFmt.addEventListener("change", () => { N.formato = sFmt.value; });
    const acciones = el("div", { class: "acciones" }, [
      U.boton("Vista previa", "medio", b => vistaPrevia(b), "ver"),
      U.boton("Descargar", "blanco medio", b => descargar(b), "descargar"),
      U.boton("Enviar a mi correo", "blanco medio", b => descargar(b, true), "correo")]);
    rejilla.appendChild(el("div", { class: "informe destacado nomina" }, [
      el("div", { class: "cab-informe" }, [U.circulo("nomina", "aviso"), el("h3", { text: "Incidencias para nóminas" })]),
      el("p", { text: "Horas, ausencias y avisos del mes de cada persona, para la gestoría. Se descarga o te llega a ti; a la gestoría solo va con el envío mensual y el visto bueno de la dirección." }),
      el("div", { class: "dos" }, [U.campo("Mes", fMes), U.campo("Formato", sFmt)]), acciones]));
  }
  async function pedir(btn, formato, enviar, previa) {
    const A = PA(), f = A.datos.filtros();
    const datos = Object.assign({ mes: N.mes }, f, enviar ? { enviar: true } : {}, previa ? { vistaPrevia: true } : {});
    if (formato === "GENERICO") return A.llamar(btn, "adminNominaDatos", datos, null, { timeoutMs: 180000 });
    return A.llamar(btn, "adminNominaFichero", Object.assign({ formato: formato }, datos), null, { timeoutMs: 180000 });
  }
  async function confirmarAbiertos(r) {
    const A = PA();
    const ab = (r.abiertos || []);
    if (!ab.length) return true;
    return A.dialogo.confirmar("El mes sigue abierto", "El mes no está cerrado para " + ab.length + " persona(s): " + ab.slice(0, 8).join(", ") + (ab.length > 8 ? "…" : "") + ". Las cifras pueden cambiar si alguien corrige sus fichajes. ¿Seguir igualmente?", { ok: "Seguir" });
  }
  async function descargar(btn, enviar) {
    const A = PA();
    if (N.formato === "GENERICO") {
      if (enviar) { const r = await pedir(btn, "GENERICO", true); if (r) P.toast("Enviado a " + r.enviadoA + ". Solo te llega a ti.", 6000); return; }
      const r = await pedir(btn, "GENERICO"); if (!r) return;
      if (!await confirmarAbiertos(r)) return;
      excelGenerico(r); return;
    }
    const r = await pedir(btn, N.formato, enviar); if (!r) return;
    if (r.faltan) { faltan(r); return; }
    if (enviar) { P.toast("Enviado a " + r.enviadoA + ". Solo te llega a ti.", 6000); return; }
    if (N.formato === "A3NOM") P.descargarBase64(r.nombre, "text/plain", r.base64);
    else excelSage(r);
    P.toast(r.aviso || "Descargado.", 8000);
  }
  function faltan(r) {
    const A = PA();
    A.cajon.abrir({ titulo: "Faltan datos para el fichero", sub: "Incidencias para nóminas", icono: "nomina", claseIcono: "aviso", pintar: cu => {
      cu.appendChild(el("div", { class: "nota-cajon", text: "Complétalos en Organización, pestaña Nóminas, o en la ficha de cada persona. Mientras tanto puedes usar el Excel genérico." }));
      cu.appendChild(el("ul", { class: "lista-avisos" }, r.faltan.map(t => el("li", { text: t }))));
      A.cajon.pie([A.ui.boton("Ir a Nóminas", "", () => { A.cajon.cerrar(); A.ir("organizacion", "nominas"); }, "nomina")]);
    } });
  }
  async function vistaPrevia(btn) {
    const A = PA(), U = A.ui;
    const r = await pedir(btn, "GENERICO", false, true); if (!r) return;
    let fichero = null;
    if (N.formato !== "GENERICO") fichero = await pedir(null, N.formato, false, true);
    A.cajon.abrir({ titulo: "Incidencias de " + A.fechas.mesTexto(r.mes), sub: FORMATOS.find(f => f[0] === N.formato)[1], icono: "nomina", claseIcono: "aviso", pintar: cu => {
      if ((r.avisos || []).length) cu.appendChild(el("div", { class: "nota-cajon aviso" }, [el("strong", { text: "Revisa antes de usarlo" }), el("ul", { class: "lista-avisos" }, r.avisos.map(t => el("li", { text: t })))]));
      const tb = U.tabla(["Persona", { text: "Laborables", class: "num" }, { text: "Trabajadas", class: "num" }, { text: "Exceso", class: "num" }, { text: "Vacaciones", class: "num" }, { text: "IT", class: "num" }, "Avisos"]);
      r.personas.forEach(p => tb.tBodies[0].appendChild(U.fila([{ text: p.nombre + (p.codigoNomina ? " (" + p.codigoNomina + ")" : "") }, { class: "num", text: String(p.dias.laborables) }, { class: "num", text: String(p.horas.trabajadas).replace(".", ",") }, { class: "num", text: String(p.horas.exceso).replace(".", ",") }, { class: "num", text: String((p.ausencias.VACACIONES || {}).dias || (p.ausencias.VACACIONES || {}).diasNaturales || "") }, { class: "num", text: String(((p.ausencias.IT_COMUN || {}).diasNaturales || 0) + ((p.ausencias.IT_ACCIDENTE || {}).diasNaturales || 0) || "") }, { class: "peq", text: p.avisos.join("; ") }])));
      U.vacia(tb.tBodies[0], 7, "No hay personas en alta ese mes en esta selección.");
      cu.appendChild(el("div", { class: "tabla-scroll" }, [tb]));
      if (fichero && fichero.faltan) cu.appendChild(el("div", { class: "nota-cajon error" }, [el("strong", { text: "No se puede generar el fichero todavía" }), el("ul", { class: "lista-avisos" }, fichero.faltan.map(t => el("li", { text: t })))]));
      else if (fichero && fichero.lineas) {
        cu.appendChild(el("h3", { text: "Líneas del fichero (" + fichero.lineas.length + ")" }));
        cu.appendChild(el("div", { class: "nota-cajon aviso", text: fichero.aviso }));
        cu.appendChild(el("pre", { class: "fichero-a3" }, fichero.lineas.map(l => el("div", {}, [el("code", { text: l.texto }), el("span", { class: "peq", text: "  " + l.explicacion })]))));
      } else if (fichero && fichero.conceptos) {
        cu.appendChild(el("div", { class: "nota-cajon aviso", text: fichero.aviso }));
        const ts = U.tabla(fichero.conceptos.columnas);
        fichero.conceptos.filas.forEach(f => ts.tBodies[0].appendChild(U.fila(f.map(v => ({ text: String(v) })))));
        U.vacia(ts.tBodies[0], fichero.conceptos.columnas.length, "Ningún concepto tiene código todavía.");
        cu.appendChild(el("div", { class: "tabla-scroll" }, [ts]));
      }
      cu.appendChild(el("p", { class: "peq", text: "Huella del contenido: " + r.huella.slice(0, 16) + "… · Generado por " + r.por + "." }));
      A.cajon.pie([U.boton("Cerrar", "secundario", () => A.cajon.cerrar()), U.boton("Descargar", "", b => descargar(b), "descargar")]);
    } });
  }
  function libro() { if (!window.XLSX) throw new Error("No se ha podido cargar la librería de Excel. Vuelve a cargar la página."); return XLSX.utils.book_new(); }
  function hoja(wb, nombre, filas) { XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(filas), nombre.slice(0, 31)); }
  function excelGenerico(r) {
    try {
      const wb = libro(), CL = r.clases || {};
      hoja(wb, "Resumen por persona", [CAB].concat(r.personas.map(fila)));
      hoja(wb, "Ausencias (detalle)", [["Código nómina", "Persona", "Tipo", "Clase", "Desde", "Hasta", "Días naturales", "Días laborables", "Horas", "Retribuida", "Viene del mes anterior", "Sigue el mes siguiente"]]
        .concat([].concat.apply([], r.personas.map(p => p.detalle.map(a => [a.codigoNomina, a.nombre, a.tipo, CL[a.clase] || a.clase, a.desde, a.hasta, a.diasNaturales, a.diasLaborables, a.horas, a.retribuida ? "sí" : "no", a.vieneDeAntes ? "sí" : "", a.sigueDespues ? "sí" : ""])))));
      hoja(wb, "Conceptos variables", [["Código nómina", "Persona", "Clave", "Descripción", "Unidades", "Unidad", "Código en el programa"]].concat(r.conceptos.map(x => [x.codigoNomina, x.nombre, x.clave, x.descripcion, x.unidades, x.unidad.toLowerCase(), x.codigo])));
      hoja(wb, "Leyenda y avisos", [["Incidencias mensuales para nóminas"], ["Empresa", r.empresa, "CIF", r.cif], ["Mes", r.mes], ["Generado", new Date(r.generado).toLocaleString("es-ES"), "Por", r.por], ["Huella SHA-256 del contenido", r.huella], [],
        ["Cómo se calcula"], ["Horas en decimal: 1,50 son 1 h 30 min."], ["Ordinarias: trabajado dentro del horario previsto del día (descontando lo cubierto por ausencias)."], ["Exceso sobre horario: tiempo trabajado por encima del horario previsto. Que sea hora extraordinaria, compensable o flexibilidad lo decide la empresa; solo pasa a un concepto de nómina si el mapa lo indica."],
        ["En festivo y en día libre: trabajado en un festivo de su calendario o en un día sin horario."], ["Nocturnas: entre las 22:00 y las 6:00."], ["Ausencias: solo las aprobadas, recortadas al mes y al contrato. Las ausencias por horas suman horas, no días."], [],
        ["Avisos"]].concat((r.avisos || []).map(a => [a])));
      XLSX.writeFile(wb, "incidencias-nomina-" + r.mes + ".xlsx");
      P.toast("Excel descargado (" + r.personas.length + " personas).");
    } catch (e) { P.toast(e.message, 7000); }
  }
  function excelSage(r) {
    try {
      const wb = libro();
      hoja(wb, "Conceptos", [r.conceptos.columnas].concat(r.conceptos.filas));
      hoja(wb, "Ausencias", [r.ausenciasSage.columnas].concat(r.ausenciasSage.filas));
      hoja(wb, "Leyenda", [[r.aviso], ["Mes", r.mes], ["Huella SHA-256", r.huella]].concat((r.avisos || []).map(a => [a])));
      XLSX.writeFile(wb, r.nombre);
    } catch (e) { P.toast(e.message, 7000); }
  }

  // ---------- Organización, pestaña Nóminas ----------
  async function pintarOrganizacion(caja) {
    const A = PA(), U = A.ui;
    U.cargandoEn(caja, "Cargando el mapa de nóminas");
    let r;
    try { r = await A.api("adminNominaMapa", {}); } catch (e) { caja.innerHTML = ""; caja.appendChild(el("div", { class: "nota-cajon error", text: e.message })); return; }
    caja.innerHTML = "";
    const sProg = U.selector([["GENERICO", "Excel genérico"], ["A3NOM", "a3nom (Wolters Kluwer)"], ["SAGE", "Sage"]], r.programa, null);
    const fEmp = U.entrada("text", r.codigoEmpresa, { maxlength: "10", placeholder: "Lo facilita la gestoría" });
    const chkAdj = el("input", { type: "checkbox" }); chkAdj.checked = r.adjuntarEnGestoria === "SI";
    caja.appendChild(el("div", { class: "tarjeta" }, [el("div", { class: "cab-tarjeta" }, [el("h2", {}, ["Programa de nóminas de la gestoría", U.ayuda("Qué programa usa la gestoría y el código de la empresa en él. Mientras no se confirme con la gestoría, usa el Excel genérico: los formatos de a3nom y Sage son borradores.")])]),
      el("div", { class: "dos", style: "padding:0 18px" }, [U.campo("Programa", sProg), U.campo("Código de la empresa en el programa", fEmp)]),
      el("label", { class: "chk bloque", style: "margin:0 18px 14px" }, [chkAdj, el("span", {}, [el("strong", { text: "Adjuntar las incidencias al envío mensual a la gestoría" }), el("span", { class: "peq", text: "Solo cuando la dirección pulsa «Enviar a la gestoría» y lo confirma. Nunca se envía nada solo." })])])]));
    const tm = U.tabla(["Concepto", "Código en el programa", "Unidad", "Activo"]);
    const ctrl = [];
    r.mapa.filter(m => m.clave !== "SAGE_COLUMNAS" && m.clave.indexOf("CENTRO:") !== 0).forEach(m => {
      const c = U.entrada("text", m.codigo, { maxlength: "12", "aria-label": "Código de " + m.descripcion, placeholder: "Pedir a la gestoría" });
      const u = U.selector(UNIDADES, m.unidad || "DIAS", null, { "aria-label": "Unidad de " + m.descripcion });
      const a = el("input", { type: "checkbox", "aria-label": "Activo: " + m.descripcion }); a.checked = m.activo !== false;
      ctrl.push(() => ({ clave: m.clave, descripcion: m.descripcion, codigo: c.value.trim(), unidad: u.value, activo: a.checked, programa: m.programa, nota: m.nota }));
      tm.tBodies[0].appendChild(U.fila([el("td", {}, [el("strong", { text: m.descripcion }), el("div", { class: "peq", text: m.clave })]), el("td", {}, [c]), el("td", {}, [u]), el("td", {}, [a])]));
    });
    const sage = r.mapa.find(m => m.clave === "SAGE_COLUMNAS") || { codigo: "EMPRESA,EMPLEADO,ANIO,MES,CONCEPTO,CUANTIA,PRECIO,IMPORTE" };
    const fSage = U.entrada("text", sage.codigo, { "aria-label": "Columnas de la plantilla de Sage" });
    caja.appendChild(el("div", { class: "tarjeta" }, [el("div", { class: "cab-tarjeta" }, [el("h2", {}, ["Mapa de conceptos", U.ayuda("Cada línea es un dato del portal y el código que tiene en el programa de la gestoría. Una línea sin código solo sale en el Excel genérico.")])]), el("div", { class: "tabla-scroll" }, [tm]),
      el("div", { style: "padding:0 18px 14px" }, [U.campo("Columnas de la plantilla de Sage, en orden", fSage, "Separadas por comas. Posibles: EMPRESA, EMPLEADO, NOMBRE, DNI, ANIO, MES, CONCEPTO, DESCRIPCION, CUANTIA, PRECIO, IMPORTE.")])]));
    // Códigos de centro (a3nom): se guardan en el mapa como CENTRO:<id del centro>, con el id tal cual.
    const tc = U.tabla(["Centro", "Código del centro en el programa"]);
    const ctrlCentros = [];
    (r.centros || []).forEach(c => {
      const e = U.entrada("text", c.codigo || "", { maxlength: "5", inputmode: "numeric", "aria-label": "Código de nómina del centro " + c.nombre, placeholder: "Hasta 5 cifras" });
      ctrlCentros.push(() => ({ clave: "CENTRO:" + c.id, codigo: e.value.trim(), descripcion: "Centro " + c.nombre, programa: "A3NOM", unidad: "" }));
      tc.tBodies[0].appendChild(U.fila([{ text: c.nombre }, el("td", {}, [e])]));
    });
    U.vacia(tc.tBodies[0], 2, "No hay centros dados de alta.");
    caja.appendChild(el("div", { class: "tarjeta" }, [el("div", { class: "cab-tarjeta" }, [el("h2", {}, ["Código de cada centro", U.ayuda("Para el fichero de a3nom: el código del centro de trabajo en el programa de la gestoría. Si se deja vacío, las líneas salen con el centro 00000.")])]), el("div", { class: "tabla-scroll" }, [tc])]));
    const tp = U.tabla(["Persona", "Centro", "Código de nómina"]);
    const cods = [];
    r.personas.forEach(p => { const c = U.entrada("text", p.codigoNomina, { maxlength: "12", "aria-label": "Código de nómina de " + p.nombre }); cods.push({ p, c }); tp.tBodies[0].appendChild(U.fila([{ text: p.nombre }, { text: A.datos.nombreCentro(p.centroId) || "" }, el("td", {}, [c])])); });
    U.vacia(tp.tBodies[0], 3, "No hay personas en activo.");
    caja.appendChild(el("div", { class: "tarjeta" }, [el("div", { class: "cab-tarjeta" }, [el("h2", { text: "Código de cada persona" })]), el("div", { class: "tabla-scroll" }, [tp])]));
    caja.appendChild(el("div", { class: "tarjeta" }, [el("div", { class: "cab-tarjeta" }, [el("h2", { text: "Qué pedir a la gestoría" })]), el("ul", { class: "lista-avisos", style: "padding:0 18px 14px 36px" }, [
      "Qué programa de nóminas usan y qué versión.", "Si prefieren teclear desde un Excel, importar un fichero o pegar en su plantilla.", "El código de la empresa, de cada centro y de cada persona en su programa.",
      "Los códigos de concepto para horas de exceso, festivas, nocturnas y descuentos por ausencias no retribuidas, y si se informan en horas, días o importe.", "Para a3nom: que carguen el fichero con «Simular» antes de procesarlo.", "Para Sage: la plantilla de conceptos que genera su programa."].map(t => el("li", { text: t })))]));
    caja.appendChild(el("div", { class: "barra-herramientas", style: "justify-content:flex-end" }, [U.boton("Guardar", "", async b => {
      const mapa = ctrl.map(f => f()).concat(ctrlCentros.map(f => f())).concat([{ clave: "SAGE_COLUMNAS", codigo: fSage.value.trim(), descripcion: "Columnas de la plantilla de Sage, en orden", programa: "SAGE" }]);
      const ok = await A.llamar(b, "adminGuardarNominaMapa", { programa: sProg.value, codigoEmpresa: fEmp.value.trim(), adjuntarEnGestoria: chkAdj.checked, mapa: mapa });
      if (!ok) return;
      const cambiados = cods.filter(x => x.c.value.trim() !== (x.p.codigoNomina || ""));
      for (const x of cambiados) { const r2 = await A.llamar(b, "adminCodigoNomina", { trabajadorId: x.p.id, codigo: x.c.value.trim() }); if (!r2) return; }
      P.toast("Guardado" + (cambiados.length ? " (" + cambiados.length + " código(s) de persona)" : "") + ".");
      A.datos.cacheBorrar(); pintarOrganizacion(caja);
    }, "check")]));
  }

  arrancar();
})();
