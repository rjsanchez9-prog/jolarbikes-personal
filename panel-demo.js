/* Modo demostración del panel: simula el servidor con datos inventados y un reloj fijo
   (miércoles 10 de febrero de 2027, 11:20). Solo se activa con ?demo=1. Ningún dato es real. */
(function () {
  "use strict";
  var Q; try { Q = new URLSearchParams(location.search); } catch (e) { return; }
  if (Q.get("demo") !== "1") return;
  window.PANEL_DEMO = true;

  // ---------- Reloj fijo ----------
  var RD = Date;
  var OFF = new RD(2027, 1, 10, 11, 20, 0).getTime() - RD.now();
  function FD() {
    if (!arguments.length) return new RD(RD.now() + OFF);
    var a = arguments;
    switch (a.length) {
      case 1: return new RD(a[0]);
      case 2: return new RD(a[0], a[1]);
      case 3: return new RD(a[0], a[1], a[2]);
      case 4: return new RD(a[0], a[1], a[2], a[3]);
      case 5: return new RD(a[0], a[1], a[2], a[3], a[4]);
      case 6: return new RD(a[0], a[1], a[2], a[3], a[4], a[5]);
      default: return new RD(a[0], a[1], a[2], a[3], a[4], a[5], a[6]);
    }
  }
  FD.prototype = RD.prototype;
  FD.now = function () { return RD.now() + OFF; };
  FD.parse = RD.parse; FD.UTC = RD.UTC;
  window.Date = FD;

  // ---------- Utilidades ----------
  var p2 = function (n) { return String(n).padStart(2, "0"); };
  var K = function (y, m, d) { return y + "-" + p2(m) + "-" + p2(d); };
  var iso = function (k, hm) { var h = hm.split(":"); return new RD(+k.slice(0, 4), +k.slice(5, 7) - 1, +k.slice(8, 10), +h[0], +h[1]).toISOString(); };
  var sumarK = function (k, n) { var d = new RD(+k.slice(0, 4), +k.slice(5, 7) - 1, +k.slice(8, 10), 12); d.setDate(d.getDate() + n); return K(d.getFullYear(), d.getMonth() + 1, d.getDate()); };
  var diaSemana = function (k) { return new RD(+k.slice(0, 4), +k.slice(5, 7) - 1, +k.slice(8, 10), 12).getDay(); };
  var finMes = function (mes) { var d = new RD(+mes.slice(0, 4), +mes.slice(5, 7), 0); return K(d.getFullYear(), d.getMonth() + 1, d.getDate()); };
  var copia = function (o) { return JSON.parse(JSON.stringify(o)); };
  var HOY = "2027-02-10", AHORA_MIN = 11 * 60 + 20;
  var TIENDA = "09:30-13:30, 17:00-20:00", MARTES = "13:00-20:00";
  var nId = 100; var id = function (p) { return p + (++nId); };

  // ---------- Organización ----------
  var FESTIVOS = {
    "Nacional": [["2027-01-01", "Año Nuevo"], ["2027-01-06", "Epifanía del Señor"], ["2027-03-26", "Viernes Santo"], ["2027-05-01", "Fiesta del Trabajo"], ["2027-08-16", "Asunción (traslado)"], ["2027-10-12", "Fiesta Nacional"], ["2027-11-01", "Todos los Santos"], ["2027-12-06", "Día de la Constitución"], ["2027-12-08", "Inmaculada Concepción"], ["2027-12-25", "Navidad"]],
    "Andalucía": [["2027-03-01", "Día de Andalucía"], ["2027-03-25", "Jueves Santo"]],
    "Morón de la Frontera": [["2027-09-17", "Fiesta local (Feria)"], ["2027-09-20", "Fiesta local (Feria)"]]
  };
  var festivoDe = function (k) { var out = ""; Object.keys(FESTIVOS).forEach(function (c) { FESTIVOS[c].forEach(function (f) { if (f[0] === k) out = f[1]; }); }); return out; };
  var org = {
    centros: [{ id: "C1", nombre: "Tienda Morón", direccion: "Calle Mayor 12", localidad: "Morón de la Frontera", provincia: "Sevilla", festivos: "Nacional, Andalucía, Morón de la Frontera", horarioId: "H1", latitud: 37.1221, longitud: -5.4537, radioM: 150, ajustes: { geolocalizacion: "OPCIONAL" }, activo: true },
      { id: "C2", nombre: "Taller polígono", direccion: "Polígono El Fontanal, nave 4", localidad: "Morón de la Frontera", provincia: "Sevilla", festivos: "Nacional, Andalucía, Morón de la Frontera", horarioId: "H1", latitud: "", longitud: "", radioM: "", ajustes: {}, activo: true }],
    departamentos: [{ id: "D1", nombre: "Tienda", activo: true }, { id: "D2", nombre: "Taller", activo: true }],
    horarios: [
      { id: "H1", nombre: "Tienda", color: "#DD183B", semanas: 1, inicioCiclo: "", margenMin: "", dias: [[{ t: TIENDA }, { t: TIENDA }, { t: TIENDA }, { t: TIENDA }, { t: TIENDA }, {}, {}]], activo: true, minSemana: [2100] },
      { id: "H2", nombre: "Tienda (martes de tarde)", color: "#2E86DE", semanas: 1, inicioCiclo: "", margenMin: "", dias: [[{ t: TIENDA }, { t: MARTES }, { t: TIENDA }, { t: TIENDA }, { t: TIENDA }, {}, {}]], activo: true, minSemana: [2100] }],
    calendarios: {},
    tiposAusencia: [
      { id: "VAC", nombre: "Vacaciones", color: "#2E86DE", validacion: true, descuentaVacaciones: true, retribuido: true, cubre: true, porHoras: false, diasReferencia: "", justificante: false, activo: true, orden: 1 },
      { id: "AP", nombre: "Asuntos propios", color: "#16A085", validacion: true, descuentaVacaciones: false, retribuido: false, cubre: true, porHoras: false, diasReferencia: "", justificante: false, activo: true, orden: 2 },
      { id: "MED", nombre: "Consulta médica", color: "#E8731B", validacion: true, descuentaVacaciones: false, retribuido: true, cubre: true, porHoras: true, diasReferencia: "", justificante: true, activo: true, orden: 3 },
      { id: "IT", nombre: "Baja médica", color: "#8E44AD", validacion: false, descuentaVacaciones: false, retribuido: true, cubre: true, porHoras: false, diasReferencia: "", justificante: true, activo: true, orden: 4 },
      { id: "COMP", nombre: "Compensación de horas", color: "#0277BD", validacion: true, descuentaVacaciones: false, retribuido: true, cubre: false, porHoras: true, diasReferencia: "", justificante: false, activo: true, orden: 5 }],
    ajustes: { horarioPorDefecto: "H1", festivosPorDefecto: "Nacional, Andalucía, Morón de la Frontera", inicioSaldos: "2027-01-01", saldoPeriodo: "ANUAL", mostrarSaldoTrabajador: "SI", margenFlexibilidadMin: "10", avisoExcesoDiarioMin: "30", avisoExcesoSemanalMin: "60", avisoNoLlegadaMin: "20", avisosActivos: "RETRASO,MAS_9H,NO_LLEGADA", recordatorioFichar: "MOVIL", avisoFinJornadaMin: "10", avisoNoLlegadaInmediato: "NO", vacacionesDias: "30", vacacionesTipo: "NATURALES", vacacionesArrastreHasta: "", ausenciasAvisoSolapes: "2", geolocalizacion: "OPCIONAL", canalesFichaje: "WEB,TABLETA", intercambiosTurno: "SI", conformidadMensual: "SI", avisosMovil: "SI" },
    descripcionAjustes: { margenFlexibilidadMin: "Minutos de cortesía antes de contar un retraso o una salida anticipada.", avisoNoLlegadaMin: "Pasados estos minutos desde la hora de entrada sin fichar, la persona aparece como «No ha llegado».", inicioSaldos: "Los fichajes anteriores a esta fecha no cuentan para el saldo de horas." },
    ambitos: [{ email: "responsable.taller@ejemplo.es", centros: ["C2"], departamentos: [] }],
    tiposIncidencia: { RETRASO: "Entrada con retraso", SALIDA_ANTICIPADA: "Salida anticipada", MAS_9H: "Más de 9 horas", SIN_DESCANSO: "Sin descanso", DESCANSO_12H: "Menos de 12 h entre jornadas", NO_LLEGADA: "No ha llegado", SIN_SALIDA: "Sin fichar la salida" },
    dispositivos: [{ id: "TB1", nombre: "Tableta mostrador", centroId: "C1", creado: "2027-01-04T10:00:00Z", ultimoUso: iso(HOY, "09:31"), activo: true }],
    ambito: { global: true }
  };
  Object.keys(FESTIVOS).forEach(function (c) { org.calendarios[c] = FESTIVOS[c].map(function (f) { return { fecha: f[0], descripcion: f[1] }; }); });
  var tipoAus = function (tid) { return org.tiposAusencia.filter(function (t) { return t.id === tid; })[0] || {}; };

  // ---------- Documentos y personas ----------
  var catalogo = [
    ["RECONOCIMIENTO_MEDICO", "Vigilancia de la salud: aceptación o renuncia al reconocimiento médico", "Recon. médico", true, false],
    ["EPIS", "Registro de entrega de equipos de protección individual (EPI)", "EPIs", true, true],
    ["FICHA_PRL", "Entrega de información sobre los riesgos del puesto de trabajo", "Ficha PRL", true, false],
    ["CONSENTIMIENTO_IMAGEN", "Consentimiento para el uso de la imagen", "Imagen", false, false],
    ["MODELO_145", "Modelo 145. Comunicación de datos al pagador (IRPF)", "Modelo 145", true, false],
    ["CONFIDENCIALIDAD", "Compromiso de confidencialidad y normas de uso de los medios informáticos", "Confidenc.", true, true],
    ["POLITICA_DATOS", "Información sobre el tratamiento de los datos personales de las personas trabajadoras", "Pol. datos", true, true],
    ["REGISTRO_JORNADA", "Registro de la jornada de trabajo: información y normas de uso", "Reg. jornada", true, true],
    ["CONTRATO", "Contrato de trabajo", "Contrato", false, true],
    ["ARCHIVO", "Otro documento (PDF)", "Otro", false, false]
  ].map(function (x) { return { id: x[0], titulo: x[1], corto: x[2], version: "1.0", obligatorio: x[3], firmaEmpresa: x[4], paqueteAlta: x[0] !== "ARCHIVO" && x[0] !== "CONTRATO", tipo: x[0] === "CONTRATO" || x[0] === "ARCHIVO" ? "archivo" : "texto" }; });
  var docPorId = function (d) { return catalogo.filter(function (c) { return c.id === d; })[0]; };
  function docsCon(fn, fecha) { var o = {}; catalogo.forEach(function (d) { if (d.id === "ARCHIVO") return; var est = fn(d); o[d.id] = { estado: est, fecha: est === "FALTA" || est === "NO_APLICA" ? "" : fecha }; }); return o; }
  var trabajadores = [
    { id: "T1", nombre: "Laura", apellidos: "Martín Ruiz", dni: "12345678Z", email: "laura@ejemplo.es", movil: "600 111 222", puesto: "Dependienta", centro: "", centroId: "C1", departamentoId: "D1", estado: "ACTIVO", fechaAlta: "2027-01-04", fechaBaja: "", tienePin: true, bloqueoMin: 0, jornada: "COMPLETA", porcentaje: 100, vacacionesDias: "", codigo: "1001", ajustes: {}, docs: docsCon(function (d) { return d.id === "CONTRATO" ? "OK" : d.id === "CONSENTIMIENTO_IMAGEN" ? "NO_APLICA" : "OK"; }, "2027-01-05T10:12:00Z") },
    { id: "T2", nombre: "Carlos", apellidos: "Gómez Díaz", dni: "87654321X", email: "carlos@ejemplo.es", movil: "600 333 444", puesto: "Mecánico", centro: "", centroId: "C2", departamentoId: "D2", estado: "ACTIVO", fechaAlta: "2027-01-04", fechaBaja: "", tienePin: true, bloqueoMin: 0, jornada: "COMPLETA", porcentaje: 100, vacacionesDias: "", codigo: "1002", ajustes: {}, docs: docsCon(function (d) { return d.id === "CONTRATO" || d.id === "CONSENTIMIENTO_IMAGEN" ? "NO_APLICA" : d.firmaEmpresa ? "PENDIENTE_EMPRESA" : "OK"; }, "2027-01-05T17:15:00Z") },
    { id: "T3", nombre: "Marta", apellidos: "Sánchez López", dni: "11223344B", email: "marta@ejemplo.es", movil: "600 555 666", puesto: "Dependienta", centro: "", centroId: "C1", departamentoId: "D1", estado: "ACTIVO", fechaAlta: "2027-02-08", fechaBaja: "", tienePin: false, bloqueoMin: 0, jornada: "PARCIAL", porcentaje: 100, vacacionesDias: "", codigo: "1003", ajustes: {}, docs: docsCon(function (d) { return d.id === "CONTRATO" || d.id === "CONSENTIMIENTO_IMAGEN" ? "NO_APLICA" : d.id === "MODELO_145" || d.id === "EPIS" ? "FALTA" : "OK"; }, "2027-02-08T12:40:00Z") },
    { id: "T4", nombre: "Javier", apellidos: "Romero Peña", dni: "99887766C", email: "javier@ejemplo.es", movil: "", puesto: "Mecánico", centro: "", centroId: "C2", departamentoId: "D2", estado: "BAJA", fechaAlta: "2026-06-01", fechaBaja: "2026-12-31", tienePin: false, bloqueoMin: 0, jornada: "COMPLETA", porcentaje: 100, vacacionesDias: "", codigo: "1004", ajustes: {}, archivado: "2027-01-01T08:00:00Z", suprimirDesde: "2031-01-01T00:00:00Z", docs: docsCon(function (d) { return d.id === "CONTRATO" || d.id === "CONSENTIMIENTO_IMAGEN" ? "NO_APLICA" : "OK"; }, "2026-06-02T10:00:00Z") }
  ];
  var nombreDe = function (t) { return t.nombre + " " + t.apellidos; };
  var trab = function (tid) { return trabajadores.filter(function (t) { return t.id === tid; })[0]; };
  var nombreCentro = function (cid) { return (org.centros.filter(function (c) { return c.id === cid; })[0] || {}).nombre || ""; };
  var nombreDep = function (did) { return (org.departamentos.filter(function (c) { return c.id === did; })[0] || {}).nombre || ""; };

  // ---------- Ausencias, solicitudes, cambios ----------
  var ausencias = [
    { id: "A1", trabajadorId: "T1", tipoId: "VAC", desde: "2027-01-25", hasta: "2027-01-27", dias: 3, estado: "APROBADA", nota: "", solicitadoPor: "laura@ejemplo.es", resueltoPor: "administracion@ejemplo.es", creado: "2027-01-10T09:00:00Z" },
    { id: "A2", trabajadorId: "T1", tipoId: "VAC", desde: "2027-02-22", hasta: "2027-02-26", dias: 5, estado: "SOLICITADA", nota: "Viaje familiar", solicitadoPor: "laura@ejemplo.es", creado: "2027-02-08T18:30:00Z" },
    { id: "A3", trabajadorId: "T3", tipoId: "MED", desde: HOY, hasta: HOY, dias: 1, horaDesde: "", horaHasta: "", estado: "APROBADA", nota: "Revisión en el centro de salud", solicitadoPor: "marta@ejemplo.es", resueltoPor: "administracion@ejemplo.es", creado: "2027-02-09T08:10:00Z" },
    { id: "A4", trabajadorId: "T2", tipoId: "AP", desde: "2027-02-19", hasta: "2027-02-19", dias: 1, estado: "SOLICITADA", nota: "", solicitadoPor: "carlos@ejemplo.es", creado: "2027-02-09T20:05:00Z" },
    { id: "A5", trabajadorId: "T2", tipoId: "VAC", desde: "2027-03-29", hasta: "2027-04-02", dias: 5, estado: "APROBADA", nota: "Semana Santa", solicitadoPor: "carlos@ejemplo.es", resueltoPor: "administracion@ejemplo.es", creado: "2027-01-20T11:00:00Z" }
  ];
  var ausenciaDe = function (tid, k) { return ausencias.filter(function (a) { return a.trabajadorId === tid && a.estado === "APROBADA" && a.desde <= k && a.hasta >= k; })[0]; };
  var cambiosDia = {}; // "T1|2027-02-19": {tramos, motivo}
  var asignaciones = { T1: [{ horarioId: "H1", desde: "2027-01-01", hasta: "" }], T2: [{ horarioId: "H2", desde: "2027-01-01", hasta: "" }], T3: [{ horarioId: "H1", desde: "2027-02-08", hasta: "" }], T4: [] };
  var solicitudes = [{ id: "S1", fecha: "2027-02-09T21:10:00Z", trabajadorId: "T2", dia: "2027-02-09", texto: "Ayer salí a las 20:00 y se me olvidó fichar la salida.", estado: "PENDIENTE" }];
  var intercambios = [{ id: "I1", solicitanteId: "T1", solicitante: "Laura Martín Ruiz", companeroId: "T3", companero: "Marta Sánchez López", diaSolicitante: "2027-02-16", diaCompanero: "2027-02-18", motivo: "Cita en el banco", estado: "ACEPTADO", creado: "2027-02-09T13:00:00Z" }];
  var incidencias = [
    { clave: "x1", trabajadorId: "T2", dia: "2027-02-09", tipo: "RETRASO", texto: "Entró a las 09:52 (horario 09:30).", revisada: null },
    { clave: "x2", trabajadorId: "T2", dia: "2027-02-09", tipo: "SIN_SALIDA", texto: "No fichó la salida.", revisada: null },
    { clave: "x3", trabajadorId: "T1", dia: "2027-02-03", tipo: "MAS_9H", texto: "Jornada de 9 h 20 min.", revisada: { por: "administracion@ejemplo.es", fecha: "2027-02-04T09:00:00Z", nota: "Inventario de temporada" } }
  ];
  var cierres = {}; // "2027-01|T1": {por, fecha}
  var conformidad = { "2027-01|T1": { estado: "CONFORME", fecha: "2027-02-01T09:40:00Z" }, "2027-01|T2": { estado: "NO_CONFORME", fecha: "2027-02-01T10:02:00Z", comentario: "El día 14 salí a las 20:30 y no lo registré." }, "2027-01|T3": { estado: "PENDIENTE" } };
  var ajustesSaldo = []; // {id, trabajadorId, fecha, minutos, motivo, anulado}
  var ajustesVac = {}; // "T1|2027": dias
  var fichajesExtra = {}; // "T2|2027-02-09": [{tipo, hora}]
  var enlaces = [
    { token: "demo-token-marta-0001", trabajadorId: "T3", nombre: "Marta Sánchez López", docs: ["MODELO_145", "EPIS"], soloPin: false, creado: "2027-02-08T13:00:00Z", caduca: "2027-02-15T23:59:00Z", estado: "ACTIVO", url: "https://ejemplo.es/firmar?t=demo" },
    { token: "demo-token-marta-0002", trabajadorId: "T3", nombre: "Marta Sánchez López", docs: [], soloPin: true, creado: "2027-02-08T13:05:00Z", caduca: "2027-02-15T23:59:00Z", estado: "ACTIVO", url: "https://ejemplo.es/firmar?t=demo-pin" },
    { token: "demo-token-laura-0003", trabajadorId: "T1", nombre: "Laura Martín Ruiz", docs: ["RECONOCIMIENTO_MEDICO", "EPIS", "FICHA_PRL", "MODELO_145", "CONFIDENCIALIDAD", "POLITICA_DATOS", "REGISTRO_JORNADA"], soloPin: false, creado: "2027-01-04T09:00:00Z", caduca: "2027-01-11T23:59:00Z", estado: "COMPLETADO", url: "https://ejemplo.es/firmar?t=demo-ok" }
  ];
  var pendientesEmpresa = [["EPIS", "Registro de entrega de equipos de protección individual (EPI)", "2027-01-05T17:12:00Z"], ["CONFIDENCIALIDAD", "Compromiso de confidencialidad y normas de uso de los medios informáticos", "2027-01-05T17:15:00Z"], ["POLITICA_DATOS", "Información sobre el tratamiento de los datos personales de las personas trabajadoras", "2027-01-05T17:16:00Z"], ["REGISTRO_JORNADA", "Registro de la jornada de trabajo: información y normas de uso", "2027-01-05T17:18:00Z"]]
    .map(function (x, i) { return { firmaId: "F" + (i + 1), docId: x[0], trabajadorId: "T2", nombre: "Carlos Gómez Díaz", titulo: x[1], fecha: x[2] }; });
  var alertas = [
    { fecha: "2027-02-09T21:10:00Z", tipo: "SOLICITUD_CORRECCION", trabajador: "Carlos Gómez Díaz", detalle: "Solicitud de corrección del 09/02/2027." },
    { fecha: "2027-02-08T13:05:00Z", tipo: "ENLACE_PIN", trabajador: "Marta Sánchez López", detalle: "Enlace para crear el PIN enviado." },
    { fecha: "2027-02-01T10:02:00Z", tipo: "CONFORMIDAD_NO", trabajador: "Carlos Gómez Díaz", detalle: "No conforme con el registro de enero de 2027." }
  ];

  // ---------- Calendario y fichajes de una persona ----------
  function horarioEnDia(tid, k) {
    var cambio = cambiosDia[tid + "|" + k];
    if (cambio) return { tramos: cambio.tramos === "LIBRE" ? "" : cambio.tramos, horario: "Cambio de día", color: "#E8731B", cambio: cambio.motivo || "Cambio de día" };
    var as = (asignaciones[tid] || []).filter(function (a) { return a.desde <= k && (!a.hasta || a.hasta >= k); })[0];
    var h = as ? org.horarios.filter(function (x) { return x.id === as.horarioId; })[0] : org.horarios[0];
    if (!h) return { tramos: "", horario: "", color: "" };
    var wd = (diaSemana(k) + 6) % 7;
    var d = h.dias[0][wd] || {};
    return { tramos: d.t || "", horario: h.nombre, color: h.color, cambio: "" };
  }
  function minutosTramos(t) { if (!t) return 0; return t.split(",").reduce(function (s, x) { var m = x.trim().match(/^(\d{1,2}):(\d{2})-(\d{1,2}):(\d{2})$/); return m ? s + (+m[3] * 60 + +m[4]) - (+m[1] * 60 + +m[2]) : s; }, 0); }
  function tramosLista(t) { if (!t) return []; return t.split(",").map(function (x) { var m = x.trim().match(/^(\d{1,2}):(\d{2})-(\d{1,2}):(\d{2})$/); return m ? [+m[1] * 60 + +m[2], +m[3] * 60 + +m[4]] : null; }).filter(Boolean); }
  var hm = function (min) { return p2(Math.floor(min / 60)) + ":" + p2(min % 60); };
  function fichajesDia(tid, k) {
    var t = trab(tid), h = horarioEnDia(tid, k), tr = tramosLista(h.tramos);
    if (!t || !tr.length || k > HOY || (t.fechaAlta && k < t.fechaAlta) || (t.estado === "BAJA" && t.fechaBaja && k > t.fechaBaja)) return [];
    if (ausenciaDe(tid, k) || festivoDe(k)) return [];
    var semilla = (tid.charCodeAt(1) * 7 + +k.slice(8)) % 5;
    var dE = [-2, 1, -5, 3, -1][semilla], dS = [2, 0, 5, -2, 1][semilla];
    var out = [];
    if (k === HOY) {
      if (tid === "T1") out.push({ tipo: "ENTRADA", hora: iso(k, "09:29"), canal: "WEB" });
      return out;
    }
    if (tid === "T2" && k === "2027-02-09") return [{ tipo: "ENTRADA", hora: iso(k, "09:52"), canal: "TABLETA" }, { tipo: "PAUSA", hora: iso(k, "13:30"), canal: "TABLETA" }, { tipo: "REANUDAR", hora: iso(k, "17:00"), canal: "TABLETA" }];
    tr.forEach(function (x, i) {
      out.push({ tipo: i ? "REANUDAR" : "ENTRADA", hora: iso(k, hm(x[0] + (i ? 0 : dE))), canal: tid === "T2" ? "TABLETA" : "WEB" });
      out.push({ tipo: i === tr.length - 1 ? "SALIDA" : "PAUSA", hora: iso(k, hm(x[1] + (i === tr.length - 1 ? dS : 0))), canal: tid === "T2" ? "TABLETA" : "WEB" });
    });
    (fichajesExtra[tid + "|" + k] || []).forEach(function (f) { out.push(f); });
    out.sort(function (a, b) { return a.hora < b.hora ? -1 : 1; });
    return out;
  }
  function resumenFichajes(f, k) {
    var trabajado = 0, pausa = 0, abierto = null, pausaDesde = null, entrada = "", salida = "";
    f.forEach(function (x) {
      var m = new RD(x.hora); var min = m.getHours() * 60 + m.getMinutes();
      if (x.tipo === "ENTRADA") { abierto = min; entrada = entrada || x.hora; }
      if (x.tipo === "PAUSA") { if (abierto !== null) trabajado += min - abierto; abierto = null; pausaDesde = min; }
      if (x.tipo === "REANUDAR") { if (pausaDesde !== null) pausa += min - pausaDesde; pausaDesde = null; abierto = min; }
      if (x.tipo === "SALIDA") { if (abierto !== null) trabajado += min - abierto; abierto = null; salida = x.hora; }
    });
    var sinSalida = f.length && abierto !== null && k !== HOY;
    if (k === HOY && abierto !== null) trabajado += AHORA_MIN - abierto;
    return { trabajadoMin: trabajado, pausaMin: pausa, entrada: entrada, salida: salida, sinSalida: !!sinSalida, abierto: abierto !== null };
  }
  function diaPersona(tid, k) {
    var t = trab(tid), h = horarioEnDia(tid, k);
    var fuera = (t.fechaAlta && k < t.fechaAlta) || (t.estado === "BAJA" && t.fechaBaja && k > t.fechaBaja);
    var fest = festivoDe(k), aus = ausenciaDe(tid, k);
    var teorico = fuera || fest ? 0 : minutosTramos(h.tramos);
    var f = fichajesDia(tid, k), r = resumenFichajes(f, k);
    var cubierto = aus && tipoAus(aus.tipoId).cubre ? teorico : 0;
    var pasado = k < HOY;
    var computa = !fuera && pasado;
    var saldo = computa ? r.trabajadoMin + cubierto - teorico : 0;
    var inc = "";
    if (r.sinSalida) inc = "Sin fichar la salida";
    else if (pasado && teorico && !aus && r.entrada) { var e = new RD(r.entrada); var em = e.getHours() * 60 + e.getMinutes(); var tr = tramosLista(h.tramos); if (tr.length && em > tr[0][0] + 10) inc = "Entrada con retraso"; }
    else if (pasado && teorico && !aus && !f.length) inc = "Sin fichajes";
    return { fecha: k, entrada: r.entrada, salida: r.salida, pausaMin: r.pausaMin, trabajadoMin: r.trabajadoMin, registros: f.length, incidencia: inc, corregido: !!fichajesExtra[tid + "|" + k], teoricoMin: teorico, cubiertoMin: cubierto, tramosTeoricos: fuera ? "" : h.tramos, horario: h.horario, colorHorario: h.color, festivo: fest, ausencia: aus ? tipoAus(aus.tipoId).nombre : "", colorAusencia: aus ? tipoAus(aus.tipoId).color : "", cambio: h.cambio || "", flexible: false, sinHorario: !h.horario, fueraContrato: !!fuera, computa: computa, saldoMin: saldo, fichajes: f };
  }
  function calendarioMes(tid, mes) { var out = [], k = mes + "-01", fin = finMes(mes); while (k <= fin) { out.push(diaPersona(tid, k)); k = sumarK(k, 1); } return out; }
  function visibles(d, conBajas) {
    return trabajadores.filter(function (t) { return (conBajas || t.estado === "ACTIVO") && (!d.centroId || t.centroId === d.centroId) && (!d.departamentoId || t.departamentoId === d.departamentoId) && (!d.trabajadorId || t.id === d.trabajadorId); });
  }
  function filaSaldo(t, mes) {
    var cal = calendarioMes(t.id, mes);
    var teo = 0, trabajado = 0, cub = 0, inc = 0;
    cal.forEach(function (d) { if (!d.computa) return; teo += d.teoricoMin; trabajado += d.trabajadoMin; cub += d.cubiertoMin; if (d.incidencia) inc++; });
    var ajuste = ajustesSaldo.filter(function (a) { return a.trabajadorId === t.id && !a.anulado && a.fecha.slice(0, 7) <= mes; }).reduce(function (s, a) { return s + a.minutos; }, 0);
    var acumulado = 0; var m = "2027-01"; while (m <= mes) { var c = calendarioMes(t.id, m); c.forEach(function (d) { if (d.computa) acumulado += d.trabajadoMin + d.cubiertoMin - d.teoricoMin; }); m = sumarK(m + "-01", 32).slice(0, 7); }
    var ci = cierres[mes + "|" + t.id];
    return { trabajadorId: t.id, nombre: nombreDe(t), teoricoMin: teo, trabajadoMin: trabajado, cubiertoMin: cub, saldoMin: trabajado + cub - teo, acumuladoMin: acumulado + ajuste, ajusteMin: ajuste, incidencias: inc, sinHorario: false, estado: ci ? (ci.reabierto ? "REABIERTO" : "CERRADO") : "ABIERTO", por: ci && ci.por, fecha: ci && ci.fecha, motivo: ci && ci.motivo, conformidad: conformidad[mes + "|" + t.id] || (mes < "2027-02" ? { estado: "PENDIENTE" } : null) };
  }
  function presencia(lista) {
    var grupos = { TRABAJANDO: 0, EN_PAUSA: 0, TERMINADO: 0, NO_HA_LLEGADO: 0, AUSENTE: 0, LIBRE: 0, PENDIENTE: 0 };
    var personas = lista.map(function (t) {
      var d = diaPersona(t.id, HOY), tr = tramosLista(d.tramosTeoricos), f = d.fichajes;
      var grupo;
      if (d.ausencia) grupo = "AUSENTE";
      else if (!tr.length || d.festivo) grupo = "LIBRE";
      else if (!f.length) grupo = AHORA_MIN > tr[0][0] + 20 ? "NO_HA_LLEGADO" : "PENDIENTE";
      else { var u = f[f.length - 1].tipo; grupo = u === "SALIDA" ? "TERMINADO" : u === "PAUSA" ? "EN_PAUSA" : "TRABAJANDO"; }
      grupos[grupo]++;
      var trabajados = []; var abierto = null;
      f.forEach(function (x) { var m = new RD(x.hora), min = m.getHours() * 60 + m.getMinutes(); if (x.tipo === "ENTRADA" || x.tipo === "REANUDAR") abierto = min; else if (abierto !== null) { trabajados.push([abierto, min]); abierto = null; } });
      if (abierto !== null) trabajados.push([abierto, AHORA_MIN]);
      return { trabajadorId: t.id, nombre: nombreDe(t), centro: nombreCentro(t.centroId), departamento: nombreDep(t.departamentoId), grupo: grupo, ausencia: d.ausencia, festivo: d.festivo, tramosTeoricos: tr, textoHorario: d.tramosTeoricos, horario: d.horario, tramosTrabajados: trabajados, trabajadoMin: d.trabajadoMin, fichajes: f };
    });
    return { dia: HOY, ahoraMin: AHORA_MIN, grupos: grupos, personas: personas, pendientes: { solicitudes: solicitudes.filter(function (s) { return s.estado === "PENDIENTE"; }).length, ausencias: ausencias.filter(function (a) { return a.estado === "SOLICITADA"; }).length, intercambios: intercambios.filter(function (x) { return x.estado === "ACEPTADO"; }).length, incidencias: incidencias.filter(function (i) { return !i.revisada && i.dia >= sumarK(HOY, -7); }).length } };
  }
  function ausenciaSalida(a) { var t = trab(a.trabajadorId), tp = tipoAus(a.tipoId); return { id: a.id, trabajadorId: a.trabajadorId, nombre: t ? nombreDe(t) : "", tipoId: a.tipoId, tipo: tp.nombre, color: tp.color, desde: a.desde, hasta: a.hasta, dias: a.dias, horaDesde: a.horaDesde || "", horaHasta: a.horaHasta || "", estado: a.estado, nota: a.nota || "", respuesta: a.respuesta || "", solicitadoPor: a.solicitadoPor || "", resueltoPor: a.resueltoPor || "", creado: a.creado }; }
  function vacacionesDe(t, anio) {
    var base = 30, ajustes = ajustesVac[t.id + "|" + anio] || 0;
    var derecho = t.fechaAlta && t.fechaAlta.slice(0, 4) === String(anio) ? Math.round(base * (366 - (new RD(t.fechaAlta).getTime() - new RD(anio, 0, 1).getTime()) / 86400000) / 365 * 2) / 2 : base;
    var disf = 0, sol = 0;
    ausencias.filter(function (a) { return a.trabajadorId === t.id && a.tipoId === "VAC" && a.desde.slice(0, 4) === String(anio); }).forEach(function (a) { if (a.estado === "APROBADA") disf += a.dias; else if (a.estado === "SOLICITADA") sol += a.dias; });
    var total = derecho + ajustes;
    return { trabajadorId: t.id, nombre: nombreDe(t), anio: anio, base: base, derecho: derecho, ajustes: ajustes, arrastre: 0, arrastreHasta: "", total: total, disfrutados: disf, solicitados: sol, pendientes: total - disf - sol, tipo: "NATURALES" };
  }
  function csvBase64(filas) { var csv = "﻿" + filas.map(function (f) { return f.map(function (v) { return '"' + String(v).replace(/"/g, '""') + '"'; }).join(";"); }).join("\r\n"); return btoa(unescape(encodeURIComponent(csv))); }
  function cuentaDias(desde, hasta) { var n = 0, k = desde; while (k <= hasta) { n++; k = sumarK(k, 1); } return n; }

  // ---------- Respuestas ----------
  var A = {
    empresa: function () { return { empresa: { nombreComercial: "Probikes Morón" } }; },
    adminPedirAcceso: function () { return { mensaje: "Modo demostración: entra con cualquier código." }; },
    adminLogin: function () { return { sesion: "DEMO", email: "administracion@ejemplo.es", admins: ["administracion@ejemplo.es", "responsable.taller@ejemplo.es"], empresa: { nombreComercial: "Probikes Morón", razonSocial: "BICICLETAS EJEMPLO S.L.", cif: "B00000000", direccion: "Calle Mayor 12, Morón de la Frontera", emailDatos: "datos@ejemplo.es", firmanteNombre: "Ana Pérez Ejemplo", firmanteDni: "00000000T", firmanteCargo: "Administradora", firmanteEmail: "firmante@ejemplo.es", servicioPrevencion: "Prevención Ejemplo S.L.", gestoria: "Asesoría Ejemplo" }, catalogo: catalogo, org: org, ambito: { global: true, centros: [], departamentos: [] } }; },
    adminSalir: function () { return {}; },
    adminResumen: function () { return { trabajadores: trabajadores, pendientesEmpresa: pendientesEmpresa, enlaces: enlaces, alertas: alertas, cuotaEmail: 96, urlWeb: "https://ejemplo.es/" }; },
    adminOrganizacion: function () { return org; },
    adminPresencia: function (d) { return presencia(visibles(d)); },
    adminTrabajador: function (d) {
      var t = d.trabajador || {};
      if (!t.nombre || !t.apellidos || !t.dni || !t.email || !t.puesto) throw new Error("Faltan campos obligatorios.");
      var ex = t.id ? trab(t.id) : null;
      if (!ex) { ex = { id: id("T"), tienePin: false, bloqueoMin: 0, docs: docsCon(function (d) { return d.obligatorio ? "FALTA" : "NO_APLICA"; }, ""), ajustes: {} }; trabajadores.push(ex); asignaciones[ex.id] = []; }
      ["nombre", "apellidos", "dni", "email", "movil", "puesto", "centro", "centroId", "departamentoId", "fechaAlta", "estado", "fechaBaja", "jornada", "porcentaje", "vacacionesDias", "codigo", "ajustes"].forEach(function (k) { if (t[k] !== undefined) ex[k] = t[k]; });
      if (ex.estado === "BAJA" && !ex.archivado) { ex.archivado = new RD().toISOString(); ex.suprimirDesde = "2031-02-10T00:00:00Z"; return { archivado: { suprimirDesde: ex.suprimirDesde, enlacesAnulados: false } }; }
      if (ex.estado === "ACTIVO" && ex.archivado) { delete ex.archivado; delete ex.suprimirDesde; ex.tienePin = false; return { reactivado: true }; }
      return {};
    },
    adminFirmas: function (d) {
      var t = trab(d.trabajadorId); if (!t) throw new Error("Trabajador no encontrado.");
      var out = [];
      Object.keys(t.docs).forEach(function (k) { var e = t.docs[k]; if (e.estado !== "OK" && e.estado !== "PENDIENTE_EMPRESA") return; var c = docPorId(k); out.push({ id: "F-" + t.id + "-" + k, fecha: e.fecha, docId: k, titulo: c ? c.titulo : k, version: "1.0", estado: e.estado === "OK" ? "COMPLETO" : "FIRMADO_TRABAJADOR", hash: "9f2c71e0a4b3d8c5" + k.length, hashFinal: e.estado === "OK" ? "c8d1a0f7e3b2c491" + k.length : "", url: "https://ejemplo.es/pdf-demo", externo: k === "CONTRATO" }); });
      return { firmas: out };
    },
    adminSuprimirExpediente: function (d) { var t = trab(d.trabajadorId); if (!t) throw new Error("Trabajador no encontrado."); if (String(d.dni).toUpperCase() !== t.dni) throw new Error("El DNI no coincide."); t.suprimido = true; t.nombre = "Expediente"; t.apellidos = "suprimido"; t.email = ""; t.dni = ""; return {}; },
    adminDesbloquearFichaje: function (d) { var t = trab(d.trabajadorId); if (t) t.bloqueoMin = 0; return {}; },
    adminEnlacePin: function (d) { var t = trab(d.trabajadorId); if (!t) throw new Error("Trabajador no encontrado."); enlaces.unshift({ token: id("tok-"), trabajadorId: t.id, nombre: nombreDe(t), docs: [], soloPin: true, creado: new RD().toISOString(), caduca: sumarK(HOY, 7) + "T23:59:00Z", estado: "ACTIVO", url: "https://ejemplo.es/firmar?t=demo-pin" }); if (d.restablecer) t.tienePin = false; return { email: t.email, enviado: true }; },
    adminCrearEnlace: function (d) {
      var t = trab(d.trabajadorId); if (!t) throw new Error("Selecciona un trabajador.");
      if (!(d.docs || []).length) throw new Error("Marca al menos un documento.");
      enlaces.unshift({ token: id("tok-"), trabajadorId: t.id, nombre: nombreDe(t), docs: d.docs.slice(), soloPin: false, creado: new RD().toISOString(), caduca: sumarK(HOY, Number(d.diasValidez || 7)) + "T23:59:00Z", estado: "ACTIVO", url: "https://ejemplo.es/firmar?t=demo-nuevo" });
      return { url: "https://ejemplo.es/firmar?t=demo-nuevo", enviado: d.enviar !== false };
    },
    adminReenviarEnlace: function () { return {}; },
    adminAnularEnlace: function (d) { enlaces.forEach(function (e) { if (e.token === d.token) e.estado = "ANULADO"; }); return {}; },
    adminPedirCodigoEmpresa: function (d) { if (d.email !== "firmante@ejemplo.es") throw new Error("Solo Ana Pérez Ejemplo puede firmar por la empresa."); return {}; },
    adminFirmarEmpresa: function (d) {
      if (String(d.codigo).length !== 6) throw new Error("Introduce el código de 6 cifras.");
      var n = 0;
      (d.firmaIds || []).forEach(function (fid) { var i = pendientesEmpresa.findIndex(function (p) { return p.firmaId === fid; }); if (i < 0) return; var p = pendientesEmpresa.splice(i, 1)[0]; var t = trab(p.trabajadorId); if (t && t.docs[p.docId]) t.docs[p.docId].estado = "OK"; n++; });
      return { firmadas: n };
    },
    adminLeerFirmado: function () { return { modelo: "demo", trabajadorId: "T1", coincidencia: "dni", propuesta: { trabajadorNombre: "Laura Martín Ruiz", trabajadorDni: "12345678Z", documento: "CONTRATO", fechaFirma: "2027-01-04", firmadoTrabajador: true, firmadoEmpresa: true, datosClave: ["Contrato indefinido", "Jornada completa"], dudas: [], legible: true, notas: "" } }; },
    adminGuardarFirmado: function (d) { var t = trab(d.trabajadorId); if (!t) throw new Error("Elige el trabajador."); if (t.docs[d.docId]) t.docs[d.docId] = { estado: "OK", fecha: d.fechaFirma + "T12:00:00Z" }; return {}; },
    adminJornada: function (d) {
      var mes = d.mes || HOY.slice(0, 7);
      return { mes: mes, resumen: visibles({ centroId: d.centroId, departamentoId: d.departamentoId, trabajadorId: d.trabajadorId }, true).map(function (t) {
        var cal = calendarioMes(t.id, mes);
        var tot = 0, teo = 0; cal.forEach(function (x) { tot += x.trabajadoMin; if (x.computa) teo += x.teoricoMin - x.cubiertoMin; });
        return { trabajadorId: t.id, nombre: nombreDe(t), dni: t.dni, dias: cal.filter(function (x) { return x.registros; }), calendario: cal, totalMin: tot, teoricoMin: teo, saldoMin: tot - teo, sinHorario: false, cerrado: !!cierres[mes + "|" + t.id] };
      }) };
    },
    adminJornadaInspeccion: function (d) {
      var filas = [["Trabajador", "DNI", "Fecha", "Hora", "Tipo", "Canal", "Corregido"]]; var n = 0;
      visibles({ trabajadorId: d.trabajadorId }, true).forEach(function (t) { var k = d.desde; while (k <= d.hasta) { fichajesDia(t.id, k).forEach(function (f) { n++; filas.push([nombreDe(t), t.dni, k, f.hora.slice(11, 16), f.tipo, f.canal || "", ""]); }); k = sumarK(k, 1); } });
      return { csv: "﻿" + filas.map(function (f) { return f.join(";"); }).join("\r\n"), nombre: "registro-inspeccion-" + d.desde + "-" + d.hasta + ".csv", fichajes: n };
    },
    adminFicharManual: function (d) {
      var t = trab(d.trabajadorId); if (!t) throw new Error("Elige la persona.");
      if (!d.fecha || !d.hora || !d.nota) throw new Error("Rellena persona, fecha, hora y motivo.");
      var k = d.trabajadorId + "|" + d.fecha; (fichajesExtra[k] = fichajesExtra[k] || []).push({ tipo: d.tipo, hora: iso(d.fecha, d.hora), canal: "ADMIN" });
      if (d.solicitudId) solicitudes.forEach(function (s) { if (s.id === d.solicitudId) s.estado = "RESUELTA"; });
      incidencias.forEach(function (i) { if (i.trabajadorId === d.trabajadorId && i.dia === d.fecha && i.tipo === "SIN_SALIDA" && d.tipo === "SALIDA") i.revisada = { por: "administracion@ejemplo.es", fecha: new RD().toISOString(), nota: "Corregido" }; });
      return {};
    },
    adminSolicitudes: function (d) {
      return { solicitudes: solicitudes.filter(function (s) { return !d.estado || s.estado === d.estado; }).map(function (s) { var t = trab(s.trabajadorId); return { id: s.id, fecha: s.fecha, trabajadorId: s.trabajadorId, nombre: t ? nombreDe(t) : "", dia: s.dia, texto: s.texto, estado: s.estado, respuesta: s.respuesta || "" }; }),
        intercambios: intercambios.filter(function (x) { return !d.estado || x.estado === "ACEPTADO"; }).map(function (x) { return copia(x); }) };
    },
    adminResolverSolicitud: function (d) { solicitudes.forEach(function (s) { if (s.id === d.id) { s.estado = d.estado; s.respuesta = d.respuesta || ""; } }); return {}; },
    adminValidarIntercambio: function (d) {
      intercambios.forEach(function (x) { if (x.id !== d.id) return; x.estado = d.aprobar ? "VALIDADO" : "RECHAZADO"; if (d.aprobar) { var hA = horarioEnDia(x.solicitanteId, x.diaSolicitante).tramos, hB = horarioEnDia(x.companeroId, x.diaCompanero).tramos; cambiosDia[x.solicitanteId + "|" + x.diaSolicitante] = { tramos: hB || "LIBRE", motivo: "Intercambio con " + x.companero }; cambiosDia[x.companeroId + "|" + x.diaCompanero] = { tramos: hA || "LIBRE", motivo: "Intercambio con " + x.solicitante }; } });
      return {};
    },
    adminIncidencias: function (d) {
      var desde = d.desde || sumarK(HOY, -14), hasta = d.hasta || HOY;
      var ids = {}; visibles(d).forEach(function (t) { ids[t.id] = true; });
      return { desde: desde, hasta: hasta, tipos: org.tiposIncidencia, incidencias: incidencias.filter(function (i) { return ids[i.trabajadorId] && i.dia >= desde && i.dia <= hasta && (d.incluirRevisadas || !i.revisada); }).map(function (i) { return { clave: i.clave, trabajadorId: i.trabajadorId, nombre: nombreDe(trab(i.trabajadorId)), dia: i.dia, tipo: i.tipo, titulo: org.tiposIncidencia[i.tipo] || i.tipo, texto: i.texto, revisada: i.revisada }; }) };
    },
    adminRevisarIncidencias: function (d) { var n = 0; incidencias.forEach(function (i) { if ((d.claves || []).indexOf(i.clave) >= 0 && !i.revisada) { i.revisada = { por: "administracion@ejemplo.es", fecha: new RD().toISOString(), nota: d.nota || "" }; n++; } }); return { revisadas: n }; },
    adminSaldos: function (d) { var mes = d.mes || HOY.slice(0, 7); return { mes: mes, filas: visibles(d).map(function (t) { return filaSaldo(t, mes); }) }; },
    adminAjusteSaldo: function (d) { if (!d.minutos) throw new Error("Indica las horas del ajuste."); ajustesSaldo.push({ id: id("AJ"), trabajadorId: d.trabajadorId, fecha: d.fecha || HOY, minutos: Number(d.minutos), motivo: d.motivo || "", anulado: false, por: "administracion@ejemplo.es" }); return {}; },
    adminAnularAjusteSaldo: function (d) { ajustesSaldo.forEach(function (a) { if (a.id === d.id) { a.anulado = true; a.anuladoPor = "administracion@ejemplo.es"; } }); return {}; },
    adminCerrarMes: function (d) { var n = 0; visibles(d).forEach(function (t) { if (!cierres[d.mes + "|" + t.id]) { cierres[d.mes + "|" + t.id] = { por: "administracion@ejemplo.es", fecha: new RD().toISOString() }; n++; } }); return { cerrados: n }; },
    adminReabrirMes: function (d) { var c = cierres[d.mes + "|" + d.trabajadorId]; if (c) { c.reabierto = true; c.motivo = d.motivo; } return {}; },
    adminEnviarGestoria: function (d) { var abiertos = visibles({}).filter(function (t) { return !cierres[d.mes + "|" + t.id]; }); if (abiertos.length && !d.aunqueAbierto) return { aviso: "El mes " + d.mes + " sigue abierto para: " + abiertos.map(nombreDe).join(", ") + ". Ciérralo antes o confirma que quieres enviarlo igualmente." }; return { enviadoA: "gestoria@ejemplo.es", mes: d.mes }; },
    adminPlanificador: function (d) {
      var desde = d.desde || HOY, n = Number(d.dias || 7), dias = []; for (var i = 0; i < n; i++) dias.push(sumarK(desde, i));
      var filas = visibles(d).map(function (t) {
        var tot = 0;
        var ds = dias.map(function (k) { var x = diaPersona(t.id, k); tot += x.fueraContrato ? 0 : (x.ausencia ? 0 : x.teoricoMin); return { fecha: k, texto: x.tramosTeoricos, min: x.teoricoMin, horario: x.horario, color: x.colorHorario, festivo: x.festivo, ausencia: x.ausencia, colorAusencia: x.colorAusencia, cambio: !!x.cambio, motivoCambio: x.cambio, fueraContrato: x.fueraContrato, sinHorario: x.sinHorario }; });
        return { trabajadorId: t.id, nombre: nombreDe(t), dias: ds, totalMin: tot };
      });
      var cob = dias.map(function (k, j) { return filas.filter(function (f) { var x = f.dias[j]; return x.min && !x.ausencia && !x.festivo && !x.fueraContrato; }).length; });
      return { desde: desde, dias: dias, filas: filas, cobertura: cob };
    },
    adminCambioDia: function (d) { var k = d.trabajadorId + "|" + d.fecha; if (d.anular) delete cambiosDia[k]; else { if (!d.tramos) throw new Error("Escribe los tramos o LIBRE."); cambiosDia[k] = { tramos: d.tramos, motivo: d.motivo || "" }; } return {}; },
    adminCopiarSemana: function (d) { var n = 0; Object.keys(cambiosDia).forEach(function (k) { var p = k.split("|"); if (p[1] >= d.origen && p[1] < sumarK(d.origen, 7)) { var dest = sumarK(p[1], cuentaDias(d.origen, d.destino) - 1); cambiosDia[p[0] + "|" + dest] = copia(cambiosDia[k]); n++; } }); return { copiados: n }; },
    adminHorarioPersona: function (d) {
      var t = trab(d.trabajadorId); if (!t) throw new Error("Trabajador no encontrado.");
      var mes = d.mes || HOY.slice(0, 7);
      return { mes: mes, asignaciones: (asignaciones[t.id] || []).map(function (a) { return { horario: (org.horarios.filter(function (h) { return h.id === a.horarioId; })[0] || {}).nombre, horarioId: a.horarioId, desde: a.desde, hasta: a.hasta }; }), calendario: calendarioMes(t.id, mes), festivos: ["Nacional", "Andalucía", "Morón de la Frontera"], vacaciones: vacacionesDe(t, +mes.slice(0, 4)), ajustesSaldo: ajustesSaldo.filter(function (a) { return a.trabajadorId === t.id; }) };
    },
    adminAsignarHorario: function (d) { var ids = d.trabajadorIds || [d.trabajadorId]; if (!d.horarioId || !d.desde) throw new Error("Elige el horario y desde cuándo."); ids.forEach(function (tid) { (asignaciones[tid] = asignaciones[tid] || []).forEach(function (a) { if (!a.hasta && a.desde < d.desde) a.hasta = sumarK(d.desde, -1); }); asignaciones[tid].push({ horarioId: d.horarioId, desde: d.desde, hasta: d.hasta || "" }); }); return {}; },
    adminAusencias: function (d) {
      var mes = d.mes || HOY.slice(0, 7), desde = d.desde || mes + "-01", hasta = d.hasta || finMes(mes);
      var lista = visibles(d), ids = {}; lista.forEach(function (t) { ids[t.id] = true; });
      var fest = {}; var k = desde; while (k <= hasta) { var f = festivoDe(k); if (f) fest[k] = f; k = sumarK(k, 1); }
      return { desde: desde, hasta: hasta, tipos: org.tiposAusencia, festivos: fest,
        ausencias: ausencias.filter(function (a) { return ids[a.trabajadorId] && a.desde <= hasta && a.hasta >= desde && (d.incluirAnuladas || a.estado !== "ANULADA"); }).map(ausenciaSalida),
        pendientes: ausencias.filter(function (a) { return a.estado === "SOLICITADA"; }).map(ausenciaSalida),
        vacaciones: lista.map(function (t) { return vacacionesDe(t, +desde.slice(0, 4)); }) };
    },
    adminGuardarAusencia: function (d) {
      var t = trab(d.trabajadorId); if (!t || !d.tipoId || !d.desde) throw new Error("Elige persona, tipo y fechas.");
      var a = { id: id("A"), trabajadorId: t.id, tipoId: d.tipoId, desde: d.desde, hasta: d.hasta || d.desde, horaDesde: d.horaDesde || "", horaHasta: d.horaHasta || "", dias: d.horaDesde ? 0.5 : cuentaDias(d.desde, d.hasta || d.desde), estado: "APROBADA", nota: d.nota || "", solicitadoPor: "administracion@ejemplo.es", resueltoPor: "administracion@ejemplo.es", creado: new RD().toISOString() };
      ausencias.push(a); return { ausencia: ausenciaSalida(a) };
    },
    adminResolverAusencia: function (d) {
      var a = ausencias.filter(function (x) { return x.id === d.id; })[0]; if (!a) throw new Error("Ausencia no encontrada.");
      if (d.decision === "APROBADA" && !d.forzar) { var otras = ausencias.filter(function (x) { return x.id !== a.id && x.estado === "APROBADA" && x.tipoId === "VAC" && x.desde <= a.hasta && x.hasta >= a.desde; }); if (otras.length >= 2) return { aviso: "Ya hay " + otras.length + " personas de vacaciones esos días." }; }
      a.estado = d.decision; a.respuesta = d.respuesta || ""; a.resueltoPor = "administracion@ejemplo.es"; return {};
    },
    adminAnularAusencia: function (d) { ausencias.forEach(function (a) { if (a.id === d.id) { a.estado = "ANULADA"; a.respuesta = d.motivo || ""; } }); return {}; },
    adminAjusteVacaciones: function (d) { var k = d.trabajadorId + "|" + d.anio; ajustesVac[k] = (ajustesVac[k] || 0) + Number(d.dias); return {}; },
    adminInforme: function (d) {
      var filas = [["Persona", "Centro", "Fecha", "Horario", "Trabajado", "Saldo"]];
      visibles(d, d.incluirBajas).forEach(function (t) { var k = d.desde; while (k <= d.hasta) { var x = diaPersona(t.id, k); if (!x.fueraContrato) filas.push([nombreDe(t), nombreCentro(t.centroId), k, x.tramosTeoricos, x.trabajadoMin, x.saldoMin]); k = sumarK(k, 1); } });
      if (d.enviar) return { enviado: true, filas: filas.length - 1 };
      if (d.formato === "pdf") return { nombre: "informe-" + String(d.tipo).toLowerCase() + ".pdf", mime: "application/pdf", base64: PDF_DEMO, filas: filas.length - 1 };
      return { nombre: "informe-" + String(d.tipo).toLowerCase() + "-" + d.desde + "-" + d.hasta + ".csv", mime: "text/csv", base64: csvBase64(filas), filas: filas.length - 1 };
    },
    adminGeocodificarCentro: function (d) { if (!d.direccion && !d.localidad) throw new Error("Escribe al menos la dirección o la localidad del centro."); return { latitud: 37.1221, longitud: -5.4537, direccion: (d.direccion || "") + ", " + (d.localidad || "") + " (demostración)", aproximado: true }; },
    adminGuardarCentro: function (d) { var c = d.centro; if (!c.nombre) throw new Error("Escribe el nombre del centro."); var ex = org.centros.filter(function (x) { return x.id === c.id; })[0]; if (ex) Object.assign(ex, c); else { c.id = id("C"); org.centros.push(c); } return {}; },
    adminGuardarDepartamento: function (d) { var x = d.departamento; var ex = org.departamentos.filter(function (y) { return y.id === x.id; })[0]; if (ex) Object.assign(ex, x); else org.departamentos.push({ id: id("D"), nombre: x.nombre, activo: true }); return {}; },
    adminGuardarHorario: function (d) { var h = d.horario; if (!h.nombre) throw new Error("Escribe el nombre del horario."); h.minSemana = h.dias.map(function (s) { return s.reduce(function (a, x) { return a + (x.m || minutosTramos(x.t)); }, 0); }); h.semanas = h.dias.length; var ex = org.horarios.filter(function (x) { return x.id === h.id; })[0]; if (ex) Object.assign(ex, h); else { h.id = id("H"); h.activo = true; org.horarios.push(h); } return {}; },
    adminGuardarFestivo: function (d) { var f = d.festivo; (org.calendarios[f.calendario] = org.calendarios[f.calendario] || []).push({ fecha: f.fecha, descripcion: f.descripcion }); org.calendarios[f.calendario].sort(function (a, b) { return a.fecha < b.fecha ? -1 : 1; }); FESTIVOS[f.calendario] = org.calendarios[f.calendario].map(function (x) { return [x.fecha, x.descripcion]; }); return {}; },
    adminBorrarFestivo: function (d) { org.calendarios[d.calendario] = (org.calendarios[d.calendario] || []).filter(function (f) { return f.fecha !== d.fecha; }); FESTIVOS[d.calendario] = org.calendarios[d.calendario].map(function (x) { return [x.fecha, x.descripcion]; }); return {}; },
    adminGuardarTipoAusencia: function (d) { var t = d.tipo; var ex = org.tiposAusencia.filter(function (x) { return x.id === t.id; })[0]; if (ex) Object.assign(ex, t); else { t.id = id("TA"); t.orden = org.tiposAusencia.length + 1; org.tiposAusencia.push(t); } return {}; },
    adminGuardarAjustes: function (d) { var n = 0; Object.keys(d.ajustes || {}).forEach(function (k) { org.ajustes[k] = d.ajustes[k]; n++; }); return { cambiados: n }; },
    adminGuardarAmbito: function (d) { var a = d.ambito; var ex = org.ambitos.filter(function (x) { return x.email === a.email; })[0]; if (ex) Object.assign(ex, a); else org.ambitos.push(a); return {}; },
    adminCrearDispositivo: function (d) { org.dispositivos.push({ id: id("TB"), nombre: d.nombre, centroId: d.centroId || "", creado: new RD().toISOString(), ultimoUso: "", activo: true }); return { url: "https://ejemplo.es/tableta.html?d=demo" }; },
    adminDesactivarDispositivo: function (d) { org.dispositivos.forEach(function (x) { if (x.id === d.id) x.activo = false; }); return {}; },
    adminAlertas: function () { return { informe: "Revisión de " + HOY + ": sin accesos sospechosos. 1 solicitud de corrección pendiente. 4 documentos pendientes de la firma de la empresa." }; },
    adminSuscribirAvisos: function () { throw new Error("Los avisos en el móvil no están disponibles en la demostración."); },
    claveAvisosMovil: function () { return { clave: "" }; }
  };
  var PDF_DEMO = "JVBERi0xLjQKMSAwIG9iago8PC9UeXBlL0NhdGFsb2cvUGFnZXMgMiAwIFI+PgplbmRvYmoKMiAwIG9iago8PC9UeXBlL1BhZ2VzL0tpZHNbMyAwIFJdL0NvdW50IDE+PgplbmRvYmoKMyAwIG9iago8PC9UeXBlL1BhZ2UvUGFyZW50IDIgMCBSL01lZGlhQm94WzAgMCAzMDAgMTUwXS9Db250ZW50cyA0IDAgUi9SZXNvdXJjZXM8PC9Gb250PDwvRjEgNSAwIFI+Pj4+Pj4KZW5kb2JqCjQgMCBvYmoKPDwvTGVuZ3RoIDY1Pj4Kc3RyZWFtCkJUIC9GMSAxOCBUZiAyMCA3MCBUZCAoSW5mb3JtZSBkZSBkZW1vc3RyYWNpb24pIFRqIEVUCmVuZHN0cmVhbQplbmRvYmoKNSAwIG9iago8PC9UeXBlL0ZvbnQvU3VidHlwZS9UeXBlMS9CYXNlRm9udC9IZWx2ZXRpY2E+PgplbmRvYmoKdHJhaWxlcgo8PC9Sb290IDEgMCBSPj4KJSVFT0YK";

  // ---------- Sustitución de fetch ----------
  var fetchReal = window.fetch;
  window.fetch = function (url, op) {
    if (!/script\.google\.com/.test(String(url))) return fetchReal.apply(window, arguments);
    return new Promise(function (resolver) {
      setTimeout(function () {
        var cuerpo;
        try {
          var d = JSON.parse(op.body);
          if (!A[d.action]) throw new Error("Esta acción no está en la demostración: " + d.action);
          cuerpo = Object.assign({ ok: true }, copia(A[d.action](d) || {}));
        } catch (e) { cuerpo = { ok: false, error: e.message }; }
        resolver(new Response(JSON.stringify(cuerpo), { headers: { "Content-Type": "application/json" } }));
      }, 120 + Math.random() * 200);
    });
  };
})();
