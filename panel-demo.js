/* Modo demostración del panel: simula el servidor con datos inventados y un reloj fijo
   (miércoles 10 de febrero de 2027, 11:20). Solo se activa con ?demo=1. Ningún dato es real.
   Incluye la contabilidad (facturas, banco, bandeja, impuestos) con proveedores y clientes ficticios. */
(function () {
  "use strict";
  // 2.6.0: ?demo=1&modulos=FICHAJE,FIRMAS enseña el panel de un cliente que solo tiene esos módulos.
  function modulosDemo() { try { const m = new URLSearchParams(location.search).get("modulos"); return m ? m.toUpperCase().split(",").filter(Boolean) : undefined; } catch (e) { return undefined; } }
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
    "Sevilla": [["2027-09-17", "Fiesta local"], ["2027-09-20", "Fiesta local"]]
  };
  var festivoDe = function (k) { var out = ""; Object.keys(FESTIVOS).forEach(function (c) { FESTIVOS[c].forEach(function (f) { if (f[0] === k) out = f[1]; }); }); return out; };
  var org = {
    centros: [{ id: "C1", nombre: "Tienda Centro", direccion: "Calle Mayor 12", localidad: "Sevilla", provincia: "Sevilla", festivos: "Nacional, Andalucía, Sevilla", horarioId: "H1", latitud: 37.3886, longitud: -5.9953, radioM: 150, ajustes: { geolocalizacion: "OPCIONAL" }, activo: true },
      { id: "C2", nombre: "Taller polígono", direccion: "Polígono Norte, nave 4", localidad: "Sevilla", provincia: "Sevilla", festivos: "Nacional, Andalucía, Sevilla", horarioId: "H1", latitud: "", longitud: "", radioM: "", ajustes: {}, activo: true }],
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
    ajustes: { horarioPorDefecto: "H1", festivosPorDefecto: "Nacional, Andalucía, Sevilla", inicioSaldos: "2027-01-01", saldoPeriodo: "ANUAL", mostrarSaldoTrabajador: "SI", margenFlexibilidadMin: "10", avisoExcesoDiarioMin: "30", avisoExcesoSemanalMin: "60", avisoNoLlegadaMin: "20", avisosActivos: "RETRASO,MAS_9H,NO_LLEGADA", recordatorioFichar: "MOVIL", avisoHoraFichaje: "SI", avisoFinJornadaMin: "10", avisoNoLlegadaInmediato: "NO", vacacionesDias: "30", vacacionesTipo: "NATURALES", vacacionesArrastreHasta: "", ausenciasAvisoSolapes: "2", geolocalizacion: "OPCIONAL", canalesFichaje: "WEB,TABLETA", intercambiosTurno: "SI", conformidadMensual: "SI", avisosMovil: "SI" },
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
    { id: "T2", nombre: "Carlos", apellidos: "Gómez Díaz", dni: "87654321X", email: "carlos@ejemplo.es", movil: "600 333 444", puesto: "Mecánico", centro: "", centroId: "C2", departamentoId: "D2", departamentoIds: ["D2", "D1"], estado: "ACTIVO", fechaAlta: "2027-01-04", fechaBaja: "", tienePin: true, bloqueoMin: 0, jornada: "COMPLETA", porcentaje: 100, vacacionesDias: "", codigo: "1002", ajustes: {}, docs: docsCon(function (d) { return d.id === "CONTRATO" || d.id === "CONSENTIMIENTO_IMAGEN" ? "NO_APLICA" : d.firmaEmpresa ? "PENDIENTE_EMPRESA" : "OK"; }, "2027-01-05T17:15:00Z") },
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
    return trabajadores.filter(function (t) { return (conBajas || t.estado === "ACTIVO") && (!d.centroId || t.centroId === d.centroId) && (!d.departamentoId || (t.departamentoIds || [t.departamentoId]).indexOf(d.departamentoId) >= 0) && (!d.trabajadorId || t.id === d.trabajadorId); });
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
      return { trabajadorId: t.id, nombre: nombreDe(t), centro: nombreCentro(t.centroId), departamento: (t.departamentoIds || [t.departamentoId]).map(nombreDep).filter(Boolean).join(", "), grupo: grupo, ausencia: d.ausencia, festivo: d.festivo, tramosTeoricos: tr, textoHorario: d.tramosTeoricos, horario: d.horario, tramosTrabajados: trabajados, trabajadoMin: d.trabajadoMin, fichajes: f };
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
    empresa: function () { return { empresa: { nombreComercial: "Empresa de demostración" } }; },
    adminPedirAcceso: function () { return { mensaje: "Modo demostración: entra con cualquier código." }; },
    adminLogin: function () { return { sesion: "DEMO", email: "administracion@ejemplo.es", admins: ["administracion@ejemplo.es", "responsable.taller@ejemplo.es"], empresa: { nombreComercial: "Empresa de demostración", razonSocial: "BICICLETAS EJEMPLO S.L.", cif: "B00000000", direccion: "Calle Mayor 12, Sevilla", emailDatos: "datos@ejemplo.es", firmanteNombre: "Ana Pérez Ejemplo", firmanteDni: "00000000T", firmanteCargo: "Administradora", firmanteEmail: "firmante@ejemplo.es", servicioPrevencion: "Prevención Ejemplo S.L.", gestoria: "Asesoría Ejemplo", modulos: modulosDemo() }, catalogo: catalogo, org: org, ambito: { global: true, centros: [], departamentos: [] } }; },
    adminSalir: function () { return {}; },
    adminResumen: function () { return { trabajadores: trabajadores, pendientesEmpresa: pendientesEmpresa, enlaces: enlaces, alertas: alertas, cuotaEmail: 96, urlWeb: "https://ejemplo.es/" }; },
    adminOrganizacion: function () { return org; },
    adminPresencia: function (d) { return presencia(visibles(d)); },
    adminTrabajador: function (d) {
      var t = d.trabajador || {};
      if (!t.nombre || !t.apellidos || !t.dni || !t.email || !t.puesto) throw new Error("Faltan campos obligatorios.");
      var ex = t.id ? trab(t.id) : null;
      if (!ex) { ex = { id: id("T"), tienePin: false, bloqueoMin: 0, docs: docsCon(function (d) { return d.obligatorio ? "FALTA" : "NO_APLICA"; }, ""), ajustes: {} }; trabajadores.push(ex); asignaciones[ex.id] = []; }
      ["nombre", "apellidos", "dni", "email", "movil", "puesto", "centro", "centroId", "departamentoId", "departamentoIds", "fechaAlta", "estado", "fechaBaja", "jornada", "porcentaje", "vacacionesDias", "codigo", "ajustes"].forEach(function (k) { if (t[k] !== undefined) ex[k] = t[k]; });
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
      return { mes: mes, asignaciones: (asignaciones[t.id] || []).map(function (a) { return { horario: (org.horarios.filter(function (h) { return h.id === a.horarioId; })[0] || {}).nombre, horarioId: a.horarioId, desde: a.desde, hasta: a.hasta }; }), calendario: calendarioMes(t.id, mes), festivos: ["Nacional", "Andalucía", "Sevilla"], vacaciones: vacacionesDe(t, +mes.slice(0, 4)), ajustesSaldo: ajustesSaldo.filter(function (a) { return a.trabajadorId === t.id; }) };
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
    adminGeocodificarCentro: function (d) { if (!d.direccion && !d.localidad) throw new Error("Escribe al menos la dirección o la localidad del centro."); return { latitud: 37.3886, longitud: -5.9953, direccion: (d.direccion || "") + ", " + (d.localidad || "") + " (demostración)", aproximado: true }; },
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

  // ---------- Contabilidad (datos inventados: proveedores y clientes ficticios, ningún dato real) ----------
  var trimDe = function (k) { k = String(k); return k.slice(0, 4) + "-T" + (Math.floor((+k.slice(5, 7) - 1) / 3) + 1); };
  var r2 = function (n) { return Math.round((Number(n) || 0) * 100) / 100; };
  var num = function (v) { if (typeof v === "number") return v; var s = String(v === undefined || v === null ? "" : v).replace(/[€\s]/g, ""); if (s.indexOf(",") >= 0 && s.indexOf(".") >= 0) s = s.lastIndexOf(",") > s.lastIndexOf(".") ? s.replace(/\./g, "").replace(",", ".") : s.replace(/,/g, ""); else if (s.indexOf(",") >= 0) s = s.replace(/\./g, "").replace(",", "."); var n = parseFloat(s); return isNaN(n) ? 0 : n; };
  var fechaDemo = function (v) { if (!v) return ""; var s = String(v).trim(); var m = s.match(/^(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{2,4})/); if (m) return (m[3].length === 2 ? "20" + m[3] : m[3]) + "-" + p2(+m[2]) + "-" + p2(+m[1]) + "T12:00:00.000Z"; m = s.match(/^(\d{4})-(\d{2})-(\d{2})/); if (m) return m[1] + "-" + m[2] + "-" + m[3] + "T12:00:00.000Z"; return ""; };
  var CAT_GASTO = ["Compra de mercancía", "Recambios y taller", "Alquiler del local", "Suministros (luz, agua, gas)", "Telefonía e internet", "Seguros", "Gestoría y profesionales", "Publicidad y marketing", "Material de oficina", "Transporte y envíos", "Mantenimiento y reparaciones", "Software y cuotas", "Vehículo y combustible", "Comisiones bancarias", "Formación", "Otros gastos"];
  var CAT_BANCO = ["Ingreso TPV / tarjeta", "Ingreso efectivo", "Bizum", "Financiación de clientes", "Nómina", "Seguridad Social", "Impuestos (AEAT)", "Comisión bancaria", "Préstamo o leasing", "Traspaso entre cuentas", "Devolución", "Otros"];
  var terceros = [
    { nif: "B10000001", nombre: "Bicicletas Sierra Sur S.L.", tipo: "PROVEEDOR", pais: "ES", alias: "sierra sur", categoriaDefecto: "Compra de mercancía", tipoDefecto: "NACIONAL", retencionDefecto: "", actualizado: iso("2027-01-05", "10:00") },
    { nif: "A10000002", nombre: "Componentes Guadaíra S.A.", tipo: "PROVEEDOR", pais: "ES", alias: "guadaira", categoriaDefecto: "Recambios y taller", tipoDefecto: "NACIONAL", retencionDefecto: "", actualizado: iso("2027-01-08", "10:00") },
    { nif: "DE123456789", nombre: "Transmisiones Nord GmbH", tipo: "PROVEEDOR", pais: "DE", alias: "nord gmbh, transmisiones nord", categoriaDefecto: "Compra de mercancía", tipoDefecto: "INTRACOMUNITARIA", retencionDefecto: "", actualizado: iso("2027-01-22", "10:00") },
    { nif: "B10000003", nombre: "Neumáticos del Aljarafe S.L.", tipo: "PROVEEDOR", pais: "ES", alias: "aljarafe", categoriaDefecto: "Recambios y taller", tipoDefecto: "NACIONAL", retencionDefecto: "", actualizado: iso("2027-02-03", "10:00") },
    { nif: "B10000004", nombre: "Inmuebles Plaza Nueva S.L.", tipo: "PROVEEDOR", pais: "ES", alias: "plaza nueva, alquiler", categoriaDefecto: "Alquiler del local", tipoDefecto: "ALQUILER", retencionDefecto: 19, actualizado: iso("2027-02-01", "10:00") },
    { nif: "B10000005", nombre: "Asesoría Ejemplo S.L.P.", tipo: "PROVEEDOR", pais: "ES", alias: "asesoria ejemplo", categoriaDefecto: "Gestoría y profesionales", tipoDefecto: "PROFESIONAL", retencionDefecto: 15, actualizado: iso("2027-01-31", "10:00") },
    { nif: "A10000006", nombre: "Energía Ejemplo S.A.", tipo: "PROVEEDOR", pais: "ES", alias: "energia ejemplo", categoriaDefecto: "Suministros (luz, agua, gas)", tipoDefecto: "NACIONAL", retencionDefecto: "", actualizado: iso("2027-01-15", "10:00") },
    { nif: "B10000007", nombre: "Telecom Ejemplo S.L.", tipo: "PROVEEDOR", pais: "ES", alias: "telecom ejemplo", categoriaDefecto: "Telefonía e internet", tipoDefecto: "NACIONAL", retencionDefecto: "", actualizado: iso("2027-01-28", "10:00") },
    { nif: "G10000008", nombre: "Club Ciclista Ejemplo", tipo: "CLIENTE", pais: "ES", alias: "club ciclista", categoriaDefecto: "", tipoDefecto: "", retencionDefecto: "", actualizado: iso("2027-01-14", "10:00") },
    { nif: "B10000009", nombre: "Hotel Rural Ejemplo S.L.", tipo: "CLIENTE", pais: "ES", alias: "hotel rural", categoriaDefecto: "", tipoDefecto: "", retencionDefecto: "", actualizado: iso("2027-02-02", "10:00") }
  ];
  function facturaR(id, k, numF, nif, prov, tipo, cat, b21, c21, bEx, ret, estado, extra) {
    var base = r2(b21 + (bEx || 0)), cuota = r2(c21 || 0), reten = r2(base * (ret || 0) / 100);
    return Object.assign({ id: id, fecha: iso(k, "12:00"), numFactura: numF, nif: nif, proveedor: prov, tipo: tipo, categoria: cat, base21: b21, cuota21: cuota, base10: 0, cuota10: 0, base4: 0, cuota4: 0, baseExenta: bEx || 0, baseTotal: base, cuotaIVA: cuota, porcRetencion: ret || 0, retencion: reten, total: r2(base + cuota - reten), deducible: "SI", estado: estado, movimientoId: "", fechaPago: estado === "PAGADA" ? iso(k, "12:00") : "", archivoId: "demo-pdf", url: "https://ejemplo.es/doc-demo.pdf", trimestre: trimDe(k), notas: "", por: "administracion@ejemplo.es", origen: "MANUAL", registrado: iso(k, "18:00") }, extra || {});
  }
  var recibidas = [
    facturaR("R1", "2027-01-05", "F-27/0012", "B10000001", "Bicicletas Sierra Sur S.L.", "NACIONAL", "Compra de mercancía", 4850, 1018.5, 0, 0, "PAGADA", { movimientoId: "B4", fechaPago: iso("2027-01-20", "12:00") }),
    facturaR("R2", "2027-01-08", "2027-00341", "A10000002", "Componentes Guadaíra S.A.", "NACIONAL", "Recambios y taller", 1240, 260.4, 0, 0, "PAGADA", { movimientoId: "B3", fechaPago: iso("2027-01-12", "12:00") }),
    facturaR("R3", "2027-01-01", "ALQ-01/27", "B10000004", "Inmuebles Plaza Nueva S.L.", "ALQUILER", "Alquiler del local", 900, 189, 0, 19, "PAGADA", { movimientoId: "B1", fechaPago: iso("2027-01-02", "12:00") }),
    facturaR("R4", "2027-01-31", "A-2027-0107", "B10000005", "Asesoría Ejemplo S.L.P.", "PROFESIONAL", "Gestoría y profesionales", 180, 37.8, 0, 15, "PENDIENTE"),
    facturaR("R5", "2027-01-22", "INV-2027-0288", "DE123456789", "Transmisiones Nord GmbH", "INTRACOMUNITARIA", "Compra de mercancía", 0, 0, 2310, 0, "PENDIENTE", { origen: "EMAIL" }),
    facturaR("R6", "2027-02-01", "ALQ-02/27", "B10000004", "Inmuebles Plaza Nueva S.L.", "ALQUILER", "Alquiler del local", 900, 189, 0, 19, "PENDIENTE"),
    facturaR("R7", "2027-02-03", "F-27/0188", "B10000003", "Neumáticos del Aljarafe S.L.", "NACIONAL", "Recambios y taller", 640, 134.4, 0, 0, "PENDIENTE", { archivoId: "", url: "", origen: "FOTO" }),
    facturaR("R8", "2027-01-15", "L-2027-01", "A10000006", "Energía Ejemplo S.A.", "NACIONAL", "Suministros (luz, agua, gas)", 142.3, 29.88, 0, 0, "PAGADA", { movimientoId: "B6", origen: "EMAIL" }),
    facturaR("R9", "2027-01-28", "T-0127", "B10000007", "Telecom Ejemplo S.L.", "NACIONAL", "Telefonía e internet", 49.5, 10.4, 0, 0, "PENDIENTE", { origen: "EMAIL" }),
    facturaR("R10", "2026-12-10", "F-26/0931", "B10000001", "Bicicletas Sierra Sur S.L.", "NACIONAL", "Compra de mercancía", 3200, 672, 0, 0, "PAGADA"),
    facturaR("R11", "2026-12-01", "ALQ-12/26", "B10000004", "Inmuebles Plaza Nueva S.L.", "ALQUILER", "Alquiler del local", 900, 189, 0, 19, "PAGADA"),
    facturaR("R12", "2026-12-18", "2026-01211", "A10000002", "Componentes Guadaíra S.A.", "NACIONAL", "Recambios y taller", 410, 86.1, 0, 0, "PAGADA")
  ];
  function facturaE(id, k, numF, nif, cli, b21, c21, pago, estado, extra) {
    return Object.assign({ id: id, fecha: iso(k, "12:00"), numFactura: numF, nif: nif, cliente: cli, tipo: "NACIONAL", base21: b21, cuota21: c21, base10: 0, cuota10: 0, base4: 0, cuota4: 0, baseExenta: 0, baseTotal: b21, cuotaIVA: c21, total: r2(b21 + c21), formaPago: pago, estado: estado, movimientoId: "", fechaCobro: estado === "COBRADA" ? iso(k, "12:00") : "", archivoId: "", url: "", trimestre: trimDe(k), notas: "", por: "administracion@ejemplo.es", origen: "IMPORT", hash: id, registrado: iso("2027-02-07", "19:00") }, extra || {});
  }
  var emitidas = [
    facturaE("E1", "2027-01-03", "T-27-0001", "", "Cliente particular", 1239.67, 260.33, "TARJETA", "COBRADA"),
    facturaE("E2", "2027-01-09", "T-27-0002", "", "Cliente particular", 70.25, 14.75, "EFECTIVO", "COBRADA"),
    facturaE("E3", "2027-01-14", "F-27-0003", "G10000008", "Club Ciclista Ejemplo", 2066.12, 433.88, "TRANSFERENCIA", "COBRADA", { movimientoId: "B7" }),
    facturaE("E4", "2027-01-21", "T-27-0004", "", "Cliente particular", 578.51, 121.49, "FINANCIACION", "COBRADA"),
    facturaE("E5", "2027-01-27", "T-27-0005", "", "Cliente particular", 24.79, 5.21, "BIZUM", "COBRADA"),
    facturaE("E6", "2027-02-02", "F-27-0006", "B10000009", "Hotel Rural Ejemplo S.L.", 991.74, 208.26, "TRANSFERENCIA", "PENDIENTE", { origen: "MANUAL" }),
    facturaE("E7", "2027-02-06", "T-27-0007", "", "Cliente particular", 371.9, 78.1, "TARJETA", "COBRADA"),
    facturaE("E8", "2027-02-09", "T-27-0008", "", "Cliente particular", 165.29, 34.71, "TARJETA", "COBRADA"),
    facturaE("E9", "2026-12-20", "T-26-0412", "", "Cliente particular", 826.45, 173.55, "TARJETA", "COBRADA")
  ];
  function mov(id, k, concepto, importe, saldo, estado, extra) { return Object.assign({ id: id, fecha: iso(k, "12:00"), fechaValor: iso(k, "12:00"), concepto: concepto, importe: importe, saldo: saldo, categoria: "", estado: estado, docTipo: "", docIds: "", nota: "", hash: id, importado: iso("2027-02-09", "09:00") }, extra || {}); }
  var banco = [
    mov("B1", "2027-01-02", "RECIBO INMUEBLES PLAZA NUEVA SL ALQUILER ENERO", -918, 11482.3, "CASADO", { docTipo: "RECIBIDA", docIds: "R3" }),
    mov("B2", "2027-01-05", "ABONO TPV COMERCIOS LIQUIDACION", 1487.3, 12969.6, "SIN_FACTURA", { categoria: "Ingreso TPV / tarjeta" }),
    mov("B3", "2027-01-12", "TRANSFERENCIA A COMPONENTES GUADAIRA SA FRA 2027-00341", -1500.4, 11469.2, "CASADO", { docTipo: "RECIBIDA", docIds: "R2" }),
    mov("B4", "2027-01-20", "TRANSFERENCIA A BICICLETAS SIERRA SUR SL F-27/0012", -5868.5, 5600.7, "CASADO", { docTipo: "RECIBIDA", docIds: "R1", nota: "Casado automáticamente" }),
    mov("B5", "2027-01-16", "TRANSFERENCIA RECIBIDA CLUB CICLISTA EJEMPLO F-27-0003", 2500, 8100.7, "CASADO", { docTipo: "EMITIDA", docIds: "E3" }),
    mov("B6", "2027-01-15", "RECIBO ENERGIA EJEMPLO SA CONTRATO 0001", -172.18, 11297.02, "CASADO", { docTipo: "RECIBIDA", docIds: "R8", nota: "Casado automáticamente" }),
    mov("B7", "2027-01-29", "NOMINA ENERO", -1650, 6450.7, "SIN_FACTURA", { categoria: "Nómina" }),
    mov("B8", "2027-01-30", "RECIBO TELECOM EJEMPLO SL", -59.9, 6390.8, "SIN_CASAR"),
    mov("B9", "2027-02-02", "RECIBO INMUEBLES PLAZA NUEVA SL ALQUILER FEBRERO", -918, 5472.8, "SIN_CASAR"),
    mov("B10", "2027-02-03", "COMISION MANTENIMIENTO CUENTA", -12.5, 5460.3, "SIN_CASAR"),
    mov("B11", "2027-02-05", "ABONO TPV COMERCIOS LIQUIDACION", 2104.6, 7564.9, "SIN_CASAR"),
    mov("B12", "2027-02-08", "TRANSFERENCIA SEPA TRANSMISIONES NORD GMBH INV-2027-0288", -2310, 5254.9, "SIN_CASAR"),
    mov("B13", "2026-12-28", "ABONO TPV COMERCIOS LIQUIDACION", 1890.4, 12400.3, "SIN_FACTURA", { categoria: "Ingreso TPV / tarjeta" })
  ];
  var bandejaDocs = [
    { id: "P1", fecha: iso("2027-02-09", "08:42"), origen: "EMAIL", remitente: "\"Componentes Guadaíra\" <facturacion@ejemplo.es>", asunto: "Factura 2027-00402", nombre: "Factura 2027-00402.pdf", archivoId: "demo-pdf", url: "https://ejemplo.es/doc-demo.pdf", estado: "PENDIENTE", facturaId: "", mensajeId: "m1" },
    { id: "P2", fecha: iso("2027-02-08", "13:10"), origen: "FOTO", remitente: "administracion@ejemplo.es", asunto: "", nombre: "Ticket gasolinera.jpg", archivoId: "demo-pdf", url: "https://ejemplo.es/doc-demo.pdf", estado: "PENDIENTE", facturaId: "", mensajeId: "" },
    { id: "P3", fecha: iso(HOY, "09:05"), origen: "EMAIL", remitente: "\"Neumáticos del Aljarafe\" <administracion@ejemplo.es>", asunto: "Su factura F-27/0201", nombre: "F-27-0201.pdf", archivoId: "demo-pdf", url: "https://ejemplo.es/doc-demo.pdf", estado: "PENDIENTE", facturaId: "", mensajeId: "m2" }
  ];
  var sumaC = function (l, k) { return r2(l.reduce(function (s, f) { return s + (Number(f[k]) || 0); }, 0)); };
  function plazosDemo() {
    var ahora = new RD(RD.now() + OFF), a = ahora.getFullYear();
    var lista = [
      { modelo: "303 / 349 / 115 / 111", periodo: a + "-T1", hasta: new RD(a, 3, 20), desde: new RD(a, 3, 1) }, { modelo: "303 / 349 / 115 / 111", periodo: a + "-T2", hasta: new RD(a, 6, 20), desde: new RD(a, 6, 1) },
      { modelo: "303 / 349 / 115 / 111", periodo: a + "-T3", hasta: new RD(a, 9, 20), desde: new RD(a, 9, 1) }, { modelo: "303 / 349 / 115 / 111 (4T) y 390 / 180 / 190 (anual)", periodo: a + "-T4", hasta: new RD(a + 1, 0, 30), desde: new RD(a + 1, 0, 1) },
      { modelo: "347 (operaciones con terceros)", periodo: String(a - 1), hasta: new RD(a, 1, 28), desde: new RD(a, 1, 1) }, { modelo: "303 / 349 / 115 / 111 (4T anterior) y 390 / 180 / 190", periodo: (a - 1) + "-T4", hasta: new RD(a, 0, 30), desde: new RD(a, 0, 1) }
    ];
    return lista.filter(function (p) { return p.hasta.getTime() >= ahora.getTime() - 86400000; }).sort(function (x, y) { return x.hasta - y.hasta; }).slice(0, 3).map(function (p) { return { modelo: p.modelo, periodo: p.periodo, desde: p.desde.toISOString(), hasta: p.hasta.toISOString(), dias: Math.ceil((p.hasta.getTime() - ahora.getTime()) / 86400000) }; });
  }
  function sugerenciasDemo(m) {
    var abs = Math.abs(m.importe), lista = m.importe < 0 ? recibidas.filter(function (f) { return f.estado === "PENDIENTE"; }) : emitidas.filter(function (f) { return f.estado === "PENDIENTE"; });
    var concepto = m.concepto.toLowerCase(), fm = new RD(m.fecha).getTime();
    return lista.map(function (f) {
      var puntos = 0, motivos = [], nombre = String(f.proveedor || f.cliente || "").toLowerCase();
      if (r2(Math.abs(f.total - abs)) <= 0.01) { puntos += 60; motivos.push("mismo importe"); } else if (Math.abs(f.total - abs) / abs < 0.03) { puntos += 20; motivos.push("importe parecido"); }
      if (nombre.split(/\s+/).some(function (w) { return w.length > 3 && concepto.indexOf(w.normalize("NFD").replace(/[̀-ͯ]/g, "")) >= 0; })) { puntos += 25; motivos.push("nombre en el concepto"); }
      var t = terceros.filter(function (x) { return x.nif === f.nif; })[0];
      if (t && t.alias && t.alias.split(",").some(function (a) { return a.trim() && concepto.indexOf(a.trim()) >= 0; })) { puntos += 30; motivos.push("alias del tercero"); }
      var dias = Math.abs(new RD(f.fecha).getTime() - fm) / 86400000; if (dias <= 10) { puntos += 15; motivos.push("fecha cercana"); } else if (dias <= 45) puntos += 8; else if (dias > 120) puntos -= 15;
      return { id: f.id, tipo: m.importe < 0 ? "RECIBIDA" : "EMITIDA", fecha: f.fecha, numFactura: f.numFactura, nombre: f.proveedor || f.cliente, total: f.total, puntos: puntos, motivos: motivos };
    }).filter(function (s) { return s.puntos > 0; }).sort(function (a, b) { return b.puntos - a.puntos; });
  }
  function impuestosDemo(t) {
    var rec = recibidas.filter(function (f) { return f.trimestre === t; }), emi = emitidas.filter(function (f) { return f.trimestre === t; });
    var emiNac = emi.filter(function (f) { return f.tipo === "NACIONAL"; }), recDed = rec.filter(function (f) { return f.deducible !== "NO" && ["NACIONAL", "ALQUILER", "PROFESIONAL"].indexOf(f.tipo) >= 0; }), aic = rec.filter(function (f) { return f.tipo === "INTRACOMUNITARIA"; });
    var baseAic = sumaC(aic, "baseTotal"), cuotaAic = r2(baseAic * 0.21);
    var dev = { base21: sumaC(emiNac, "base21"), cuota21: sumaC(emiNac, "cuota21"), base10: sumaC(emiNac, "base10"), cuota10: sumaC(emiNac, "cuota10"), base4: 0, cuota4: 0, baseAic: baseAic, cuotaAic: cuotaAic }; dev.total = r2(dev.cuota21 + dev.cuota10 + cuotaAic);
    var ded = { baseInterior: sumaC(recDed, "baseTotal"), cuotaInterior: sumaC(recDed, "cuotaIVA"), baseAic: baseAic, cuotaAic: cuotaAic, baseImportacion: 0, cuotaImportacion: 0 }; ded.total = r2(ded.cuotaInterior + cuotaAic);
    var porNif = function (l) { var o = {}; l.forEach(function (f) { var k = f.nif || f.proveedor; o[k] = o[k] || { nif: f.nif, nombre: f.proveedor || f.cliente, base: 0, cuota: 0, retencion: 0, total: 0, n: 0 }; o[k].base = r2(o[k].base + f.baseTotal); o[k].cuota = r2(o[k].cuota + f.cuotaIVA); o[k].retencion = r2(o[k].retencion + (f.retencion || 0)); o[k].total = r2(o[k].total + f.total); o[k].n++; }); return Object.keys(o).map(function (k) { return o[k]; }); };
    var alq = rec.filter(function (f) { return f.tipo === "ALQUILER"; }), prof = rec.filter(function (f) { return f.tipo === "PROFESIONAL"; });
    var anio = t.slice(0, 4), acum = {};
    var acumula = function (l, clave) { l.forEach(function (f) { if (f.trimestre.indexOf(anio + "-") !== 0 || !f.nif || ["NACIONAL", "SIN_IVA"].indexOf(f.tipo) < 0) return; var k = clave + "|" + f.nif; acum[k] = acum[k] || { clave: clave, nif: f.nif, nombre: f.proveedor || f.cliente, total: 0, T1: 0, T2: 0, T3: 0, T4: 0 }; var q = f.trimestre.split("-")[1]; acum[k].total = r2(acum[k].total + f.total); acum[k][q] = r2(acum[k][q] + f.total); }); };
    acumula(recibidas, "A (compras)"); acumula(emitidas, "B (ventas)");
    var m347 = Object.keys(acum).map(function (k) { return acum[k]; }).filter(function (x) { return x.total > 3005.06; }).sort(function (a, b) { return b.total - a.total; });
    return { trimestre: t, m303: { devengado: dev, deducible: ded, resultado: r2(dev.total - ded.total), ventasExentas: sumaC(emi.filter(function (f) { return f.tipo !== "NACIONAL"; }), "baseTotal") }, m349: { adquisiciones: porNif(aic).map(function (x) { return { nif: x.nif, nombre: x.nombre, base: x.base, n: x.n }; }), entregas: [] }, m115: { perceptores: porNif(alq), base: sumaC(alq, "baseTotal"), retencion: sumaC(alq, "retencion") }, m111: { perceptores: porNif(prof), base: sumaC(prof, "baseTotal"), retencion: sumaC(prof, "retencion") }, m347: m347, umbral347: 3005.06,
      pendientes: { recibidasSinArchivo: rec.filter(function (f) { return !f.archivoId; }).length, recibidasSinNif: rec.filter(function (f) { return !f.nif; }).length, bancoSinCasar: banco.filter(function (b) { return b.estado === "SIN_CASAR" && trimDe(b.fecha) === t; }).length }, nRecibidas: rec.length, nEmitidas: emi.length };
  }
  function importesDemo(f, esRecibida) {
    var tipo = String(f.tipo || "NACIONAL").toUpperCase(), sinCuota = ["INTRACOMUNITARIA", "SIN_IVA", "EXENTA", "EXPORTACION"].indexOf(tipo) >= 0;
    var b21 = r2(num(f.base21)), b10 = r2(num(f.base10)), b4 = r2(num(f.base4)), bx = r2(num(f.baseExenta));
    var c21 = sinCuota ? 0 : r2(f.cuota21 !== undefined && f.cuota21 !== "" ? num(f.cuota21) : b21 * 0.21), c10 = sinCuota ? 0 : r2(f.cuota10 !== undefined && f.cuota10 !== "" ? num(f.cuota10) : b10 * 0.1), c4 = sinCuota ? 0 : r2(f.cuota4 !== undefined && f.cuota4 !== "" ? num(f.cuota4) : b4 * 0.04);
    var base = r2(b21 + b10 + b4 + bx), cuota = r2(c21 + c10 + c4), porc = esRecibida ? r2(num(f.porcRetencion)) : 0, ret = r2(base * porc / 100);
    var total = num(f.total) ? r2(num(f.total)) : r2(base + cuota - ret);
    return { base21: b21, cuota21: c21, base10: b10, cuota10: c10, base4: b4, cuota4: c4, baseExenta: bx, baseTotal: base, cuotaIVA: cuota, porcRetencion: porc, retencion: ret, total: total, descuadre: r2(Math.abs(total - (base + cuota - ret))) };
  }
  var CONTA = {
    contaResumen: function (d) {
      var t = d.trimestre || trimDe(HOY), recT = recibidas.filter(function (f) { return f.trimestre === t; }), emiT = emitidas.filter(function (f) { return f.trimestre === t; }), banT = banco.filter(function (b) { return trimDe(b.fecha) === t; });
      return { trimestre: t, trimestres: ["2027-T1", "2026-T4", "2026-T3", "2026-T2", "2026-T1", "2025-T4", "2025-T3", "2025-T2"],
        recibidas: { n: recT.length, total: sumaC(recT, "total"), base: sumaC(recT, "baseTotal"), iva: sumaC(recT, "cuotaIVA"), pendientesPago: recT.filter(function (f) { return f.estado === "PENDIENTE"; }).length },
        emitidas: { n: emiT.length, total: sumaC(emiT, "total"), base: sumaC(emiT, "baseTotal"), iva: sumaC(emiT, "cuotaIVA"), pendientesCobro: emiT.filter(function (f) { return f.estado === "PENDIENTE"; }).length },
        banco: { n: banT.length, sinCasar: banT.filter(function (b) { return b.estado === "SIN_CASAR"; }).length, ultimaFecha: banco.map(function (b) { return b.fecha; }).sort().reverse()[0] || "" },
        bandeja: bandejaDocs.filter(function (b) { return b.estado === "PENDIENTE"; }).length, plazos: plazosDemo(),
        categoriasGasto: CAT_GASTO, categoriasBanco: CAT_BANCO, tiposRecibida: ["NACIONAL", "INTRACOMUNITARIA", "IMPORTACION", "ALQUILER", "PROFESIONAL", "SIN_IVA"], tiposEmitida: ["NACIONAL", "INTRACOMUNITARIA", "EXPORTACION", "EXENTA"], formasPago: ["TARJETA", "EFECTIVO", "TRANSFERENCIA", "BIZUM", "FINANCIACION", "OTRO"],
        ia: { disponible: true, modelo: "demo", usoMes: { docs: 6, tokensEntrada: 0, tokensSalida: 0, costeUSD: 0.42 } }, gestoriaEmail: "gestoria@ejemplo.es", gestoria: "Asesoría Ejemplo", etiquetaGmail: "Facturas" };
    },
    contaListar: function (d) {
      var tablas = { Recibidas: recibidas, Emitidas: emitidas, Banco: banco, Bandeja: bandejaDocs, Terceros: terceros };
      var filas = tablas[d.tabla]; if (!filas) throw new Error("Tabla no válida.");
      if (d.trimestre && d.tabla !== "Terceros" && d.tabla !== "Bandeja") filas = filas.filter(function (f) { return d.tabla === "Banco" ? trimDe(f.fecha) === d.trimestre : f.trimestre === d.trimestre; });
      if (d.estado) filas = filas.filter(function (f) { return f.estado === d.estado; });
      if (d.texto) { var q = String(d.texto).toLowerCase(); filas = filas.filter(function (f) { return Object.keys(f).some(function (k) { return String(f[k]).toLowerCase().indexOf(q) >= 0; }); }); }
      filas = filas.slice().sort(function (a, b) { return String(a.fecha || a.actualizado) < String(b.fecha || b.actualizado) ? 1 : -1; }).slice(0, Number(d.limite || 400));
      return { filas: filas, total: filas.length };
    },
    contaGuardarRecibida: function (d) {
      var f = d.factura || {}, fecha = fechaDemo(f.fecha); if (!fecha) throw new Error("Falta la fecha de la factura."); if (!String(f.proveedor || "").trim()) throw new Error("Falta el nombre del proveedor.");
      var imp = importesDemo(f, true); if (!imp.baseTotal && !imp.total) throw new Error("Indica al menos la base imponible o el total."); if (imp.descuadre > 0.05) throw new Error("El total no cuadra con bases, IVA y retención (diferencia " + imp.descuadre + " €). Revisa los importes.");
      var ex = f.id ? recibidas.filter(function (r) { return r.id === f.id; })[0] : null;
      var fila = Object.assign(ex || { id: id("R"), estado: f.estado === "PAGADA" ? "PAGADA" : "PENDIENTE", fechaPago: f.estado === "PAGADA" ? fecha : "", movimientoId: "", origen: f.bandejaId ? "EMAIL" : (f.archivo && /^image/.test(f.archivo.tipo || "") ? "FOTO" : "MANUAL"), registrado: new RD().toISOString(), por: "administracion@ejemplo.es", archivoId: "", url: "" }, { fecha: fecha, numFactura: String(f.numFactura || ""), nif: String(f.nif || "").toUpperCase().replace(/[\s\-.]/g, ""), proveedor: String(f.proveedor).trim(), tipo: f.tipo || "NACIONAL", categoria: f.categoria || "Otros gastos", deducible: f.deducible === "NO" ? "NO" : "SI", trimestre: trimDe(fecha), notas: String(f.notas || "") }, imp);
      if (ex) { fila.estado = f.estado === "PAGADA" ? "PAGADA" : "PENDIENTE"; }
      if (f.archivo && f.archivo.base64 || f.bandejaId) { fila.archivoId = "demo-pdf"; fila.url = "https://ejemplo.es/doc-demo.pdf"; }
      if (!ex) recibidas.unshift(fila);
      if (f.bandejaId) bandejaDocs.forEach(function (b) { if (b.id === f.bandejaId) { b.estado = "REGISTRADA"; b.facturaId = fila.id; } });
      if (fila.nif && !terceros.some(function (t) { return t.nif === fila.nif; })) terceros.push({ nif: fila.nif, nombre: fila.proveedor, tipo: "PROVEEDOR", pais: "ES", alias: "", categoriaDefecto: fila.categoria, tipoDefecto: fila.tipo, retencionDefecto: imp.porcRetencion || "", actualizado: new RD().toISOString() });
      return { id: fila.id, total: imp.total, url: fila.url };
    },
    contaGuardarEmitida: function (d) {
      var f = d.factura || {}, fecha = fechaDemo(f.fecha); if (!fecha) throw new Error("Falta la fecha."); var imp = importesDemo(f, false); if (!imp.total) throw new Error("Falta el total.");
      var fila = Object.assign({ id: id("E"), fecha: fecha, numFactura: String(f.numFactura || ""), nif: String(f.nif || "").toUpperCase(), cliente: String(f.cliente || "Cliente particular"), tipo: f.tipo || "NACIONAL", formaPago: f.formaPago || "OTRO", estado: f.estado === "PENDIENTE" ? "PENDIENTE" : "COBRADA", fechaCobro: f.estado === "PENDIENTE" ? "" : fecha, movimientoId: "", archivoId: "", url: "", trimestre: trimDe(fecha), notas: "", por: "administracion@ejemplo.es", origen: "MANUAL", registrado: new RD().toISOString() }, imp);
      emitidas.unshift(fila); return { id: fila.id, total: imp.total };
    },
    contaImportarEmitidas: function (d) {
      var n = 0, dup = 0, errores = [];
      (d.filas || []).forEach(function (f, i) { var fecha = fechaDemo(f.fecha); if (!fecha) { errores.push("Fila " + (i + 1) + ": fecha no válida."); return; } var total = r2(num(f.total)); if (!total) { errores.push("Fila " + (i + 1) + ": total vacío."); return; } if (emitidas.some(function (e) { return e.numFactura === String(f.numFactura || "").trim() && e.fecha === fecha; })) { dup++; return; } if (!(num(f.base21) || num(f.base10) || num(f.baseExenta))) { var iva = Number(d.ivaPorDefecto || 21), base = r2(total / (1 + iva / 100)); f["base" + iva] = base; f["cuota" + iva] = r2(total - base); if (!iva) f.baseExenta = total; } var imp = importesDemo(f, false); imp.total = total; emitidas.unshift(Object.assign({ id: id("E"), fecha: fecha, numFactura: String(f.numFactura || "").trim(), nif: String(f.nif || "").toUpperCase(), cliente: String(f.cliente || "Cliente particular"), tipo: "NACIONAL", formaPago: String(f.formaPago || "OTRO").toUpperCase(), estado: "COBRADA", fechaCobro: fecha, movimientoId: "", archivoId: "", url: "", trimestre: trimDe(fecha), notas: "", por: "", origen: "IMPORT", registrado: new RD().toISOString() }, imp)); n++; });
      return { importadas: n, duplicadas: dup, errores: errores.slice(0, 20) };
    },
    contaImportarBanco: function (d) {
      var n = 0, dup = 0, errores = [];
      (d.filas || []).forEach(function (f, i) { var fecha = fechaDemo(f.fecha); if (!fecha) { errores.push("Fila " + (i + 1) + ": fecha no válida."); return; } var importe = r2(num(f.importe)); if (!importe) { dup++; return; } var concepto = String(f.concepto || "").trim(); if (banco.some(function (b) { return b.fecha === fecha && b.concepto.toLowerCase() === concepto.toLowerCase() && b.importe === importe; })) { dup++; return; } banco.unshift(mov(id("B"), fecha.slice(0, 10), concepto, importe, f.saldo === undefined || f.saldo === "" ? "" : r2(num(f.saldo)), "SIN_CASAR")); n++; });
      var auto = 0;
      banco.filter(function (b) { return b.estado === "SIN_CASAR"; }).forEach(function (b) { var s = sugerenciasDemo(b); if (s.length && s[0].puntos >= 85 && !(s[1] && s[1].puntos >= 85)) { CONTA.contaCasar({ movimientoId: b.id, docTipo: s[0].tipo, docIds: [s[0].id] }); b.nota = "Casado automáticamente"; auto++; } });
      return { importados: n, duplicados: dup, errores: errores.slice(0, 20), casadosAutomaticamente: auto };
    },
    contaSugerencias: function (d) { var m = banco.filter(function (b) { return b.id === d.movimientoId; })[0]; if (!m) throw new Error("Movimiento no encontrado."); return { movimiento: m, sugerencias: sugerenciasDemo(m).slice(0, 12) }; },
    contaCasar: function (d) {
      var m = banco.filter(function (b) { return b.id === d.movimientoId; })[0]; if (!m) throw new Error("Movimiento no encontrado.");
      var ids = (d.docIds || []).map(String); if (!ids.length) throw new Error("Selecciona al menos una factura.");
      var lista = d.docTipo === "EMITIDA" ? emitidas : recibidas, filas = lista.filter(function (f) { return ids.indexOf(f.id) >= 0; });
      var suma = r2(filas.reduce(function (s, f) { return s + f.total; }, 0)), dif = r2(Math.abs(Math.abs(m.importe) - suma));
      if (dif > 0.05 && !d.forzar) throw new Error("La suma de las facturas (" + suma + " €) no coincide con el movimiento (" + Math.abs(m.importe) + " €). Marca «casar aunque no cuadre» si es correcto.");
      m.estado = "CASADO"; m.docTipo = d.docTipo === "EMITIDA" ? "EMITIDA" : "RECIBIDA"; m.docIds = ids.join(","); if (dif > 0.05) m.nota = "Diferencia " + dif + " €";
      filas.forEach(function (f) { f.estado = d.docTipo === "EMITIDA" ? "COBRADA" : "PAGADA"; f.movimientoId = m.id; if (d.docTipo === "EMITIDA") f.fechaCobro = m.fecha; else f.fechaPago = m.fecha; });
      return { casadas: filas.length, diferencia: dif };
    },
    contaDescasar: function (d) {
      var m = banco.filter(function (b) { return b.id === d.movimientoId; })[0]; if (!m) throw new Error("Movimiento no encontrado.");
      var lista = m.docTipo === "EMITIDA" ? emitidas : recibidas; String(m.docIds || "").split(",").forEach(function (idd) { lista.forEach(function (f) { if (f.id === idd) { f.estado = "PENDIENTE"; f.movimientoId = ""; f.fechaPago = ""; f.fechaCobro = ""; } }); });
      m.estado = "SIN_CASAR"; m.docTipo = ""; m.docIds = ""; m.categoria = ""; m.nota = ""; return {};
    },
    contaClasificarMovimiento: function (d) {
      var m = banco.filter(function (b) { return b.id === d.movimientoId; })[0]; if (!m) throw new Error("Movimiento no encontrado."); if (!d.categoria) throw new Error("Indica la categoría.");
      m.estado = "SIN_FACTURA"; m.categoria = d.categoria; m.nota = d.nota || ""; var n = 0;
      if (d.aplicarSimilares) { var clave = m.concepto.toLowerCase().replace(/[0-9]/g, "").trim(); banco.forEach(function (b) { if (b.id !== m.id && b.estado === "SIN_CASAR" && Math.sign(b.importe) === Math.sign(m.importe) && b.concepto.toLowerCase().replace(/[0-9]/g, "").trim() === clave) { b.estado = "SIN_FACTURA"; b.categoria = d.categoria; n++; } }); return { similares: n }; }
      return {};
    },
    contaEstadoFactura: function (d) {
      var lista = d.tipo === "EMITIDA" ? emitidas : recibidas, i = lista.findIndex(function (f) { return f.id === d.id; }); if (i < 0) throw new Error("Factura no encontrada.");
      if (d.borrar) { if (lista[i].movimientoId) throw new Error("Deshaz primero la conciliación del movimiento bancario."); lista.splice(i, 1); return { borrada: true }; }
      var f = lista[i], est = String(d.estado || "").toUpperCase();
      if (d.tipo === "EMITIDA") { f.estado = est === "PENDIENTE" ? "PENDIENTE" : "COBRADA"; f.fechaCobro = est === "PENDIENTE" ? "" : new RD().toISOString(); } else { f.estado = est === "PENDIENTE" ? "PENDIENTE" : "PAGADA"; f.fechaPago = est === "PENDIENTE" ? "" : new RD().toISOString(); }
      return {};
    },
    contaSubirBandeja: function (d) { if (!d.archivo || !d.archivo.base64) throw new Error("Falta el archivo."); var b = { id: id("P"), fecha: new RD().toISOString(), origen: "FOTO", remitente: "administracion@ejemplo.es", asunto: "", nombre: String(d.nombre || "documento"), archivoId: "demo-pdf", url: "https://ejemplo.es/doc-demo.pdf", estado: "PENDIENTE", facturaId: "", mensajeId: "" }; bandejaDocs.unshift(b); return { id: b.id, url: b.url }; },
    contaBandejaDescartar: function (d) { bandejaDocs.forEach(function (b) { if (b.id === d.id) b.estado = "DESCARTADA"; }); return {}; },
    contaBandejaRevisarCorreo: function () { bandejaDocs.unshift({ id: id("P"), fecha: new RD().toISOString(), origen: "EMAIL", remitente: "\"Energía Ejemplo\" <facturas@ejemplo.es>", asunto: "Factura L-2027-02", nombre: "L-2027-02.pdf", archivoId: "demo-pdf", url: "https://ejemplo.es/doc-demo.pdf", estado: "PENDIENTE", facturaId: "", mensajeId: "m" + nId }); return { nuevas: 1 }; },
    contaArchivo: function () { return { nombre: "documento-demo.pdf", tipo: "application/pdf", base64: PDF_DEMO, url: "https://ejemplo.es/doc-demo.pdf" }; },
    contaLeerIA: function () { return { datos: { legible: true, tipoDocumento: "Factura completa", fecha: "2027-02-09", numFactura: "2027-00402", proveedor: "Componentes Guadaíra S.A.", nif: "A10000002", moneda: "EUR", tipo: "NACIONAL", categoria: "Recambios y taller", base21: 318.2, cuota21: 66.82, base10: null, cuota10: null, base4: null, cuota4: null, baseExenta: null, porcRetencion: null, total: 385.02, dudas: ["numFactura"], notas: "Lectura de demostración: los datos son inventados." } }; },
    contaTerceroGuardar: function (d) { var t = d.tercero || {}, nif = String(t.nif || "").toUpperCase().replace(/[\s\-.]/g, ""); var ex = terceros.filter(function (x) { return nif ? x.nif === nif : x.nombre.toLowerCase() === String(t.nombre || "").toLowerCase(); })[0]; var datos = { nif: nif, nombre: String(t.nombre || "").trim(), tipo: t.tipo || "PROVEEDOR", pais: t.pais || "ES", alias: String(t.alias || ""), categoriaDefecto: t.categoriaDefecto || "", tipoDefecto: t.tipoDefecto || "", retencionDefecto: t.retencionDefecto || "", actualizado: new RD().toISOString() }; if (ex) Object.assign(ex, datos); else terceros.push(datos); return {}; },
    contaImpuestos: function (d) { return impuestosDemo(d.trimestre || trimDe(HOY)); },
    contaPaquete: function (d) { var t = d.trimestre || trimDe(HOY); return { hojaUrl: "https://ejemplo.es/hoja-demo", excelUrl: "https://ejemplo.es/paquete-demo.xlsx", carpetaUrl: "https://ejemplo.es/carpeta-demo", enviadoA: d.enviar ? "gestoria@ejemplo.es,administracion@ejemplo.es" : "", resultado303: impuestosDemo(t).m303.resultado }; }
  };
  Object.keys(CONTA).forEach(function (k) { A[k] = CONTA[k]; });

  // 2.4.0: datos para las respuestas de demostración de las pantallas nuevas (panel-demo-24.js).
  window.DEMO_24 = { empresa: "jolar", A: A, trabajadores: trabajadores, org: org, ausencias: ausencias, HOY: HOY, nombreDe: nombreDe, trab: trab, nombreCentro: nombreCentro, nombreDep: nombreDep,
    visibles: visibles, diaPersona: diaPersona, tipoAus: tipoAus, sumarK: sumarK, finMes: finMes, iso: iso, cierres: cierres, id: id, RD: RD, catalogo: catalogo };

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
