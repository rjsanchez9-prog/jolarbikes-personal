/* Modo demostración del panel con la marca de Bike Philosophy: simula el servidor con datos
   TOTALMENTE INVENTADOS (empresa, centros, personas, fichajes, ausencias, documentos y contabilidad)
   y un reloj fijo (miércoles 16 de diciembre de 2026, 11:20). Solo se activa con ?demo=bikephy.
   Los datos se generan con una semilla fija: cada carga enseña exactamente lo mismo, para que las
   capturas no cambien. Ningún nombre, dirección, NIF ni cifra corresponde a nadie real. */
(function () {
  "use strict";
  var Q; try { Q = new URLSearchParams(location.search); } catch (e) { return; }
  if (Q.get("demo") !== "bikephy") return;
  window.PANEL_DEMO = true;
  window.PANEL_DEMO_MARCA = "bikephy";

  // ---------- Reloj fijo ----------
  var RD = Date;
  var OFF = new RD(2026, 11, 16, 11, 20, 0).getTime() - RD.now();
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
  var numDia = function (k) { return Math.round(new RD(+k.slice(0, 4), +k.slice(5, 7) - 1, +k.slice(8, 10), 12).getTime() / 86400000); };
  var finMes = function (mes) { var d = new RD(+mes.slice(0, 4), +mes.slice(5, 7), 0); return K(d.getFullYear(), d.getMonth() + 1, d.getDate()); };
  var copia = function (o) { return JSON.parse(JSON.stringify(o)); };
  var HOY = "2026-12-16", AHORA_MIN = 11 * 60 + 20, MES_HOY = "2026-12", INICIO_SALDOS = "2026-11";
  var nId = 100; var id = function (p) { return p + (++nId); };
  // Azar determinista: el mismo (persona, día, índice) devuelve siempre el mismo número entre 0 y 1.
  var SEMILLA = 20261216;
  function rnd(a, b, c) {
    var x = (SEMILLA + a * 1000003 + b * 7919 + (c || 0) * 104729) | 0;
    x = Math.imul(x ^ (x >>> 15), 0x2C1B3C6D); x = Math.imul(x ^ (x >>> 12), 0x297A2D39); x ^= x >>> 15;
    return (x >>> 0) / 4294967296;
  }
  var dni = function (n) { return String(n) + "TRWAGMYFPDXBNJZSQVHLCKE"[n % 23]; };

  // ---------- Festivos (Andalucía 2026 y 2027 y locales de Málaga, Marbella y Vélez-Málaga) ----------
  var FESTIVOS = {
    "Nacional": [["2026-01-01", "Año Nuevo"], ["2026-01-06", "Epifanía del Señor"], ["2026-04-03", "Viernes Santo"], ["2026-05-01", "Fiesta del Trabajo"], ["2026-08-15", "Asunción de la Virgen"], ["2026-10-12", "Fiesta Nacional de España"], ["2026-11-02", "Todos los Santos (traslado)"], ["2026-12-07", "Día de la Constitución (traslado)"], ["2026-12-08", "Inmaculada Concepción"], ["2026-12-25", "Navidad"],
      ["2027-01-01", "Año Nuevo"], ["2027-01-06", "Epifanía del Señor"], ["2027-03-26", "Viernes Santo"], ["2027-05-01", "Fiesta del Trabajo"], ["2027-08-16", "Asunción de la Virgen (traslado)"], ["2027-10-12", "Fiesta Nacional de España"], ["2027-11-01", "Todos los Santos"], ["2027-12-06", "Día de la Constitución"], ["2027-12-08", "Inmaculada Concepción"], ["2027-12-25", "Navidad"]],
    "Andalucía": [["2026-02-28", "Día de Andalucía"], ["2026-04-02", "Jueves Santo"], ["2027-03-01", "Día de Andalucía (traslado)"], ["2027-03-25", "Jueves Santo"]],
    "Málaga": [["2026-08-19", "Fiesta local"], ["2026-09-08", "Virgen de la Victoria"], ["2027-08-19", "Fiesta local"], ["2027-09-08", "Virgen de la Victoria"]],
    "Marbella": [["2026-06-11", "San Bernabé"], ["2026-10-19", "San Pedro de Alcántara"], ["2027-06-11", "San Bernabé"], ["2027-10-19", "San Pedro de Alcántara"]],
    "Vélez-Málaga": [["2026-07-24", "Fiesta local"], ["2026-10-02", "Feria de San Miguel"], ["2027-07-26", "Fiesta local"], ["2027-10-01", "Feria de San Miguel"]]
  };

  // ---------- Organización ----------
  var TIENDA = "09:30-14:00, 16:30-19:30", SABADO = "10:00-14:00", TALLER = "07:00-15:00", ADMIN = "08:00-16:00", ONLINE = "09:00-14:00, 15:00-18:00", ONLINE_V = "09:00-15:00", MEDIA = "09:30-13:30", VERANO = "09:00-15:00", ALQUILER = "10:00-14:00, 16:00-19:00", TARDE = "13:00-16:30, 17:00-20:00";
  var fila = function (t, dias) { return [0, 1, 2, 3, 4, 5, 6].map(function (i) { return dias.indexOf(i) >= 0 ? { t: t } : {}; }); };
  var LV = [0, 1, 2, 3, 4];
  var org = {
    centros: [
      { id: "C1", nombre: "Tienda Málaga", direccion: "Calle Trinidad Grund 27", localidad: "Málaga", provincia: "Málaga", festivos: "Nacional, Andalucía, Málaga", horarioId: "H1", latitud: 36.7172, longitud: -4.4233, radioM: 250, ajustes: { geolocalizacion: "OBLIGATORIA" }, activo: true },
      { id: "C2", nombre: "Tienda Marbella", direccion: "Calle Jacinto Benavente 22", localidad: "Marbella", provincia: "Málaga", festivos: "Nacional, Andalucía, Marbella", horarioId: "H1", latitud: 36.5121, longitud: -4.8863, radioM: 250, ajustes: { geolocalizacion: "OBLIGATORIA" }, activo: true },
      { id: "C3", nombre: "Tienda Vélez-Málaga", direccion: "Avenida Vivar Téllez 58", localidad: "Vélez-Málaga", provincia: "Málaga", festivos: "Nacional, Andalucía, Vélez-Málaga", horarioId: "H1", latitud: 36.7786, longitud: -4.1007, radioM: 250, ajustes: { geolocalizacion: "OBLIGATORIA" }, activo: true },
      { id: "C4", nombre: "Tienda online", direccion: "Polígono Guadalhorce, calle Diderot 3, nave 7", localidad: "Málaga", provincia: "Málaga", festivos: "Nacional, Andalucía, Málaga", horarioId: "H4", latitud: 36.6948, longitud: -4.4671, radioM: 250, ajustes: { geolocalizacion: "OPCIONAL" }, activo: true },
      { id: "C5", nombre: "Alquiler Marbella", direccion: "Paseo Marítimo 110", localidad: "Marbella", provincia: "Málaga", festivos: "Nacional, Andalucía, Marbella", horarioId: "H7", latitud: 36.5069, longitud: -4.8921, radioM: 250, ajustes: { geolocalizacion: "OBLIGATORIA" }, activo: true }],
    departamentos: [{ id: "D1", nombre: "Taller", activo: true }, { id: "D2", nombre: "Ventas", activo: true }, { id: "D3", nombre: "Tienda online", activo: true }, { id: "D4", nombre: "Administración", activo: true }],
    horarios: [
      { id: "H1", nombre: "Tienda (partida, sábado alterno)", color: "#67AF23", semanas: 2, inicioCiclo: "2026-11-02", margenMin: "", dias: [fila(TIENDA, LV).map(function (d, i) { return i === 5 ? { t: SABADO } : d; }), fila(TIENDA, LV)], activo: true, minSemana: [2490, 2250] },
      { id: "H2", nombre: "Taller (continuo de mañana)", color: "#2E86DE", semanas: 1, inicioCiclo: "", margenMin: "", dias: [fila(TALLER, LV)], activo: true, minSemana: [2400] },
      { id: "H3", nombre: "Administración", color: "#8E44AD", semanas: 1, inicioCiclo: "", margenMin: "", dias: [fila(ADMIN, LV)], activo: true, minSemana: [2400] },
      { id: "H4", nombre: "Tienda online (viernes corto)", color: "#E8731B", semanas: 1, inicioCiclo: "", margenMin: "", dias: [fila(ONLINE, [0, 1, 2, 3]).map(function (d, i) { return i === 4 ? { t: ONLINE_V } : d; })], activo: true, minSemana: [2280] },
      { id: "H5", nombre: "Media jornada de mañana", color: "#16A085", semanas: 1, inicioCiclo: "", margenMin: "", dias: [fila(MEDIA, LV)], activo: true, minSemana: [1200] },
      { id: "H6", nombre: "Verano intensivo (15 jun a 15 sep)", color: "#B7791F", semanas: 1, inicioCiclo: "", margenMin: "", dias: [fila(VERANO, LV).map(function (d, i) { return i === 5 ? { t: SABADO } : d; })], activo: true, minSemana: [2040] },
      { id: "H7", nombre: "Alquiler (martes a sábado)", color: "#0277BD", semanas: 1, inicioCiclo: "", margenMin: "", dias: [fila(ALQUILER, [1, 2, 3, 4, 5])], activo: true, minSemana: [2100] },
      { id: "H8", nombre: "Tienda (turno de tarde)", color: "#6D4C41", semanas: 1, inicioCiclo: "", margenMin: "", dias: [fila(TARDE, LV)], activo: true, minSemana: [1950] }],
    calendarios: {},
    tiposAusencia: [
      { id: "VAC", nombre: "Vacaciones", color: "#2E86DE", validacion: true, descuentaVacaciones: true, retribuido: true, cubre: true, porHoras: false, diasReferencia: "", justificante: false, activo: true, orden: 1 },
      { id: "AP", nombre: "Asuntos propios", color: "#16A085", validacion: true, descuentaVacaciones: false, retribuido: false, cubre: true, porHoras: false, diasReferencia: "", justificante: false, activo: true, orden: 2 },
      { id: "MED", nombre: "Consulta médica", color: "#E8731B", validacion: true, descuentaVacaciones: false, retribuido: true, cubre: true, porHoras: true, diasReferencia: "", justificante: true, activo: true, orden: 3 },
      { id: "IT", nombre: "Baja médica", color: "#8E44AD", validacion: false, descuentaVacaciones: false, retribuido: true, cubre: true, porHoras: false, diasReferencia: "", justificante: true, activo: true, orden: 4 },
      { id: "COMP", nombre: "Compensación de horas", color: "#0277BD", validacion: true, descuentaVacaciones: false, retribuido: true, cubre: false, porHoras: true, diasReferencia: "", justificante: false, activo: true, orden: 5 }],
    ajustes: { horarioPorDefecto: "H1", festivosPorDefecto: "Nacional, Andalucía, Málaga", inicioSaldos: "2026-11-01", saldoPeriodo: "ANUAL", mostrarSaldoTrabajador: "SI", margenFlexibilidadMin: "10", avisoExcesoDiarioMin: "30", avisoExcesoSemanalMin: "60", avisoNoLlegadaMin: "20", avisosActivos: "RETRASO,MAS_9H,NO_LLEGADA,FUERA_RADIO", recordatorioFichar: "MOVIL", avisoHoraFichaje: "SI", avisoFinJornadaMin: "10", avisoNoLlegadaInmediato: "NO", vacacionesDias: "30", vacacionesTipo: "NATURALES", vacacionesArrastreHasta: "2027-01-31", ausenciasAvisoSolapes: "2", geolocalizacion: "OBLIGATORIA", canalesFichaje: "WEB,TABLETA,MOVIL", intercambiosTurno: "SI", conformidadMensual: "SI", avisosMovil: "SI" },
    descripcionAjustes: { margenFlexibilidadMin: "Minutos de cortesía antes de contar un retraso o una salida anticipada.", avisoNoLlegadaMin: "Pasados estos minutos desde la hora de entrada sin fichar, la persona aparece como «No ha llegado».", inicioSaldos: "Los fichajes anteriores a esta fecha no cuentan para el saldo de horas." },
    ambitos: [{ email: "responsable.marbella@ejemplo.es", centros: ["C2", "C5"], departamentos: [] }, { email: "responsable.velez@ejemplo.es", centros: ["C3"], departamentos: [] }, { email: "jefe.taller@ejemplo.es", centros: [], departamentos: ["D1"] }],
    tiposIncidencia: { RETRASO: "Entrada con retraso", SALIDA_ANTICIPADA: "Salida anticipada", MAS_9H: "Más de 9 horas", SIN_DESCANSO: "Sin descanso", DESCANSO_12H: "Menos de 12 h entre jornadas", NO_LLEGADA: "No ha llegado", SIN_SALIDA: "Sin fichar la salida", FUERA_RADIO: "Fichaje lejos del centro", SIN_UBICACION: "Fichaje sin ubicación" },
    dispositivos: [{ id: "TB1", nombre: "Tableta mostrador Málaga", centroId: "C1", creado: "2026-10-05T10:00:00Z", ultimoUso: iso(HOY, "09:31"), activo: true }, { id: "TB2", nombre: "Tableta mostrador Marbella", centroId: "C2", creado: "2026-10-05T10:20:00Z", ultimoUso: iso(HOY, "09:28"), activo: true }, { id: "TB3", nombre: "Tableta mostrador Vélez", centroId: "C3", creado: "2026-10-06T09:00:00Z", ultimoUso: iso(HOY, "09:34"), activo: true }, { id: "TB4", nombre: "Tableta taller Málaga", centroId: "C1", creado: "2026-10-06T09:30:00Z", ultimoUso: iso(HOY, "06:58"), activo: true }],
    ambito: { global: true }
  };
  Object.keys(FESTIVOS).forEach(function (c) { org.calendarios[c] = FESTIVOS[c].map(function (f) { return { fecha: f[0], descripcion: f[1] }; }); });
  var tipoAus = function (tid) { return org.tiposAusencia.filter(function (t) { return t.id === tid; })[0] || {}; };
  var centro = function (cid) { return org.centros.filter(function (c) { return c.id === cid; })[0]; };
  var calendariosDe = function (cid) { var c = centro(cid); return String(c && c.festivos || org.ajustes.festivosPorDefecto).split(",").map(function (s) { return s.trim(); }).filter(Boolean); };
  var festivoDe = function (k, cid) { var out = ""; calendariosDe(cid).forEach(function (c) { (FESTIVOS[c] || []).forEach(function (f) { if (f[0] === k) out = f[1]; }); }); return out; };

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
  var docsOk = function (d) { return d.id === "CONSENTIMIENTO_IMAGEN" ? "NO_APLICA" : "OK"; };
  var sinImagen = function (d) { return d.id === "CONTRATO" || d.id === "CONSENTIMIENTO_IMAGEN"; };
  var DOCS = {
    T10: function (d) { return sinImagen(d) ? "NO_APLICA" : d.id === "MODELO_145" || d.id === "EPIS" ? "FALTA" : "OK"; },
    T14: function (d) { return sinImagen(d) ? "NO_APLICA" : d.firmaEmpresa ? "PENDIENTE_EMPRESA" : "OK"; },
    T18: function (d) { return d.id === "CONSENTIMIENTO_IMAGEN" ? "NO_APLICA" : d.id === "REGISTRO_JORNADA" ? "PENDIENTE_EMPRESA" : "OK"; },
    T16: function (d) { return d.id === "CONSENTIMIENTO_IMAGEN" ? "OK" : "OK"; }
  };
  // id, nombre, apellidos, puesto, centro, departamento, horario, alta, jornada, porcentaje, canal, sesgo entrada, sesgo salida
  var TABLA = [
    ["T1", "Lucía", "Herrera Campos", "Dependienta", "C1", "D2", "H1", "2022-03-01", "COMPLETA", 100, "TABLETA", -3, 6],
    ["T2", "Marcos", "Vidal Serrano", "Mecánico", "C1", "D1", "H2", "2021-09-13", "COMPLETA", 100, "TABLETA", -4, 3],
    ["T3", "Paula", "Navarro Ibáñez", "Responsable de tienda", "C1", "D2", "H1", "2019-05-06", "COMPLETA", 100, "WEB", -8, 14],
    ["T4", "Hugo", "Benítez Lara", "Mecánico", "C1", "D1", "H2", "2024-02-12", "COMPLETA", 100, "TABLETA", 4, -2],
    ["T5", "Carmen", "Ortega Pastor", "Administrativa", "C1", "D4", "H3", "2020-01-07", "COMPLETA", 100, "WEB", -2, 8],
    ["T6", "Daniel", "Rubio Esteban", "Dependiente", "C1", "D2", "H8", "2025-06-02", "COMPLETA", 100, "TABLETA", 6, -4],
    ["T7", "Irene", "Castillo Mora", "Dependienta", "C2", "D2", "H1", "2023-04-03", "COMPLETA", 100, "TABLETA", -2, 2],
    ["T8", "Álvaro", "Peña Cordero", "Mecánico", "C2", "D1", "H2", "2022-11-14", "COMPLETA", 100, "TABLETA", -1, 1],
    ["T9", "Sara", "Molina Vega", "Responsable de tienda", "C2", "D2", "H1", "2018-10-01", "COMPLETA", 100, "WEB", -6, 10],
    ["T10", "Pablo", "Fuentes Arroyo", "Dependiente (media jornada)", "C2", "D2", "H5", "2026-09-15", "PARCIAL", 50, "MOVIL", 3, 0],
    ["T11", "Elena", "Bravo Quintana", "Dependienta", "C3", "D2", "H1", "2021-02-01", "COMPLETA", 100, "TABLETA", -3, 4],
    ["T12", "Jorge", "Cano Salgado", "Mecánico", "C3", "D1", "H2", "2023-07-10", "COMPLETA", 100, "TABLETA", -5, 12],
    ["T13", "Nuria", "Delgado Prieto", "Responsable de tienda", "C3", "D2", "H1", "2020-06-15", "COMPLETA", 100, "WEB", -4, 9],
    ["T14", "Adrián", "Soler Montes", "Dependiente", "C3", "D2", "H8", "2026-11-03", "COMPLETA", 100, "TABLETA", 7, -5],
    ["T15", "Marta", "Gallardo Rey", "Gestión de pedidos", "C4", "D3", "H4", "2022-01-10", "COMPLETA", 100, "WEB", -2, 5],
    ["T16", "Rubén", "Lozano Ferrer", "Atención al cliente (remoto)", "C4", "D3", "H4", "2024-05-20", "COMPLETA", 100, "MÓVIL, sin ubicación", 1, 2],
    ["T17", "Cristina", "Márquez Belmonte", "Marketing y contenidos", "C4", "D3", "H4", "2023-03-06", "COMPLETA", 100, "WEB", -3, 7],
    ["T18", "Víctor", "Aguilar Nieto", "Preparación de envíos", "C4", "D3", "H4", "2026-02-02", "COMPLETA", 100, "MOVIL", 5, -6],
    ["T19", "Laura", "Cabrera Santos", "Alquiler y rutas guiadas", "C5", "D2", "H7", "2022-04-04", "COMPLETA", 100, "MOVIL", -2, 11],
    ["T20", "Sergio", "Pardo Villalba", "Alquiler y mantenimiento", "C5", "D1", "H7", "2024-03-18", "COMPLETA", 100, "MOVIL", 2, -3],
    ["T21", "Ana", "Crespo Montes", "Administración y nóminas", "C1", "D4", "H3", "2017-09-01", "REDUCIDA", 90, "WEB", -5, 3],
    ["T22", "Tomás", "Iglesias Rueda", "Mecánico", "C2", "D1", "H2", "2021-05-03", "COMPLETA", 100, "TABLETA", 0, 0]
  ];
  var trabajadores = TABLA.map(function (x, i) {
    var t = { id: x[0], nombre: x[1], apellidos: x[2], dni: dni(40000001 + i * 137), email: (x[1] + "." + x[2].split(" ")[0]).toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "") + "@ejemplo.es", movil: "6" + p2(10 + i) + " " + p2(30 + (i * 7) % 60) + "0 " + p2((i * 13) % 90) + "1", puesto: x[3], centro: "", centroId: x[4], departamentoId: x[5], estado: "ACTIVO", fechaAlta: x[7], fechaBaja: "", tienePin: true, bloqueoMin: 0, jornada: x[8], porcentaje: x[9], vacacionesDias: "", codigo: String(1001 + i), ajustes: {}, canal: x[10], sesgoE: x[11], sesgoS: x[12], docs: docsCon(DOCS[x[0]] || docsOk, x[7] + "T10:30:00Z") };
    return t;
  });
  trabajadores[15].ajustes = { geolocalizacion: "NO", canalesFichaje: "WEB,MOVIL" }; // Rubén trabaja en remoto: puede fichar sin ubicación.
  trabajadores[9].tienePin = false; trabajadores[17].tienePin = false;
  (function () { var t = trabajadores[21]; t.estado = "BAJA"; t.fechaBaja = "2026-10-31"; t.archivado = "2026-11-01T08:00:00Z"; t.suprimirDesde = "2030-11-01T00:00:00Z"; t.tienePin = false; })();
  var nombreDe = function (t) { return t.nombre + " " + t.apellidos; };
  var trab = function (tid) { return trabajadores.filter(function (t) { return t.id === tid; })[0]; };
  var nombreCentro = function (cid) { return (centro(cid) || {}).nombre || ""; };
  var nombreDep = function (did) { return (org.departamentos.filter(function (c) { return c.id === did; })[0] || {}).nombre || ""; };
  var emailDe = function (tid) { var t = trab(tid); return t ? t.email : ""; };

  // ---------- Ausencias, solicitudes, cambios ----------
  var ausencias = [
    { id: "A1", trabajadorId: "T7", tipoId: "VAC", desde: "2026-12-28", hasta: "2026-12-31", dias: 4, estado: "SOLICITADA", nota: "Navidad en familia", solicitadoPor: emailDe("T7"), creado: "2026-12-14T18:30:00Z" },
    { id: "A2", trabajadorId: "T2", tipoId: "VAC", desde: "2026-11-23", hasta: "2026-11-27", dias: 5, estado: "APROBADA", nota: "", solicitadoPor: emailDe("T2"), resueltoPor: "administracion@ejemplo.es", creado: "2026-11-02T09:00:00Z" },
    { id: "A3", trabajadorId: "T13", tipoId: "MED", desde: "2026-12-17", hasta: "2026-12-17", dias: 0.5, horaDesde: "10:00", horaHasta: "12:00", estado: "SOLICITADA", nota: "Revisión en el centro de salud, llevaré el justificante", solicitadoPor: emailDe("T13"), creado: "2026-12-15T08:10:00Z" },
    { id: "A4", trabajadorId: "T8", tipoId: "IT", desde: "2026-12-09", hasta: "2026-12-19", dias: 11, estado: "APROBADA", nota: "Baja por enfermedad común. Parte entregado.", solicitadoPor: "administracion@ejemplo.es", resueltoPor: "administracion@ejemplo.es", creado: "2026-12-09T10:05:00Z" },
    { id: "A5", trabajadorId: "T15", tipoId: "AP", desde: "2026-12-04", hasta: "2026-12-04", dias: 1, estado: "APROBADA", nota: "Mudanza", solicitadoPor: emailDe("T15"), resueltoPor: "administracion@ejemplo.es", creado: "2026-11-26T20:05:00Z" },
    { id: "A6", trabajadorId: "T19", tipoId: "VAC", desde: "2027-01-11", hasta: "2027-01-15", dias: 5, estado: "RECHAZADA", nota: "", respuesta: "En enero solo hay dos personas en Alquiler; propón otra semana.", solicitadoPor: emailDe("T19"), resueltoPor: "responsable.marbella@ejemplo.es", creado: "2026-12-10T21:00:00Z" },
    { id: "A7", trabajadorId: "T11", tipoId: "VAC", desde: "2026-12-21", hasta: "2026-12-24", dias: 4, estado: "APROBADA", nota: "", solicitadoPor: emailDe("T11"), resueltoPor: "responsable.velez@ejemplo.es", creado: "2026-11-30T12:00:00Z" }
  ];
  // Vacaciones de verano ya disfrutadas (para que los saldos de vacaciones tengan sentido).
  [["T1", "2026-07-06", "2026-07-19", 14], ["T2", "2026-08-03", "2026-08-16", 14], ["T3", "2026-08-17", "2026-08-30", 14], ["T4", "2026-07-20", "2026-08-02", 14], ["T5", "2026-08-10", "2026-08-23", 14], ["T6", "2026-08-24", "2026-09-06", 14], ["T7", "2026-07-13", "2026-07-26", 14], ["T8", "2026-08-31", "2026-09-13", 14], ["T9", "2026-08-03", "2026-08-16", 14], ["T11", "2026-07-27", "2026-08-09", 14], ["T12", "2026-08-17", "2026-08-30", 14], ["T13", "2026-07-06", "2026-07-19", 14], ["T15", "2026-08-10", "2026-08-23", 14], ["T16", "2026-07-20", "2026-08-02", 14], ["T17", "2026-08-24", "2026-09-06", 14], ["T18", "2026-09-14", "2026-09-27", 14], ["T19", "2026-10-05", "2026-10-18", 14], ["T20", "2026-11-09", "2026-11-15", 7], ["T21", "2026-07-06", "2026-07-26", 21]]
    .forEach(function (v, i) { ausencias.push({ id: "AV" + (i + 1), trabajadorId: v[0], tipoId: "VAC", desde: v[1], hasta: v[2], dias: v[3], estado: "APROBADA", nota: "", solicitadoPor: emailDe(v[0]), resueltoPor: "administracion@ejemplo.es", creado: "2026-05-15T10:00:00Z" }); });
  var ausenciaDe = function (tid, k) { return ausencias.filter(function (a) { return a.trabajadorId === tid && a.estado === "APROBADA" && a.desde <= k && a.hasta >= k && !a.horaDesde; })[0]; };
  var cambiosDia = { "T9|2026-12-18": { tramos: "09:30-14:00", motivo: "Formación de producto por la tarde" } }; // "T1|2026-12-19": {tramos, motivo}
  var asignaciones = {};
  trabajadores.forEach(function (t) { asignaciones[t.id] = [{ horarioId: t.horarioId || TABLA.filter(function (x) { return x[0] === t.id; })[0][6], desde: t.fechaAlta < "2026-01-01" ? "2026-01-01" : t.fechaAlta, hasta: "" }]; });
  ["T1", "T7", "T11", "T13"].forEach(function (tid) { var a = asignaciones[tid]; a[0].hasta = "2026-06-14"; a.push({ horarioId: "H6", desde: "2026-06-15", hasta: "2026-09-15" }); a.push({ horarioId: "H1", desde: "2026-09-16", hasta: "" }); });
  asignaciones.T22[0].hasta = "2026-10-31";
  var solicitudes = [
    { id: "S1", fecha: "2026-12-15T21:10:00Z", trabajadorId: "T4", dia: "2026-12-15", texto: "Ayer salí a las 15:05 y se me olvidó fichar la salida en la tableta.", estado: "PENDIENTE" },
    { id: "S2", fecha: "2026-12-10T14:02:00Z", trabajadorId: "T11", dia: "2026-12-09", texto: "La app no cargaba y fiché la entrada a las 9:48, pero entré a las 9:30.", estado: "RESUELTA", respuesta: "Corregido, gracias por avisar." }
  ];
  var intercambios = [{ id: "I1", solicitanteId: "T1", solicitante: "Lucía Herrera Campos", companeroId: "T6", companero: "Daniel Rubio Esteban", diaSolicitante: "2026-12-19", diaCompanero: "2026-12-21", motivo: "Boda de una amiga el sábado 19; Daniel hace el sábado y Lucía el lunes de tarde", estado: "ACEPTADO", creado: "2026-12-14T13:00:00Z" }];
  var incidencias = [
    { clave: "x1", trabajadorId: "T4", dia: "2026-12-15", tipo: "SIN_SALIDA", texto: "No fichó la salida.", revisada: null },
    { clave: "x2", trabajadorId: "T14", dia: "2026-12-14", tipo: "RETRASO", texto: "Entró a las 13:24 (horario 13:00).", revisada: null },
    { clave: "x3", trabajadorId: "T10", dia: "2026-12-12", tipo: "FUERA_RADIO", texto: "Fichó la entrada a 1,9 km de Tienda Marbella (radio 250 m). El fichaje quedó rechazado y lo repitió a las 09:41 desde la tienda.", revisada: null },
    { clave: "x4", trabajadorId: "T9", dia: "2026-12-11", tipo: "SALIDA_ANTICIPADA", texto: "Salió a las 18:52 (horario hasta 19:30).", revisada: null },
    { clave: "x5", trabajadorId: "T1", dia: "2026-12-11", tipo: "MAS_9H", texto: "Jornada de 9 h 25 min.", revisada: { por: "administracion@ejemplo.es", fecha: "2026-12-12T09:00:00Z", nota: "Inventario de Navidad" } },
    { clave: "x6", trabajadorId: "T12", dia: "2026-12-10", tipo: "DESCANSO_12H", texto: "Entre la salida del día 9 (21:10) y la entrada del 10 (07:02) hubo 9 h 52 min.", revisada: null },
    { clave: "x7", trabajadorId: "T18", dia: "2026-12-15", tipo: "RETRASO", texto: "Entró a las 09:27 (horario 09:00).", revisada: { por: "administracion@ejemplo.es", fecha: "2026-12-15T12:00:00Z", nota: "Avisó por teléfono: atasco en la ronda" } },
    { clave: "x8", trabajadorId: "T20", dia: "2026-12-04", tipo: "SIN_SALIDA", texto: "No fichó la salida.", revisada: { por: "responsable.marbella@ejemplo.es", fecha: "2026-12-05T09:30:00Z", nota: "Añadida la salida a las 19:05" } }
  ];
  var cierres = {}; // "2026-11|T1": {por, fecha}
  ["T1", "T2", "T3", "T4", "T5", "T6", "T21"].forEach(function (tid) { cierres["2026-11|" + tid] = { por: "administracion@ejemplo.es", fecha: "2026-12-03T10:15:00Z" }; });
  var conformidad = {};
  trabajadores.forEach(function (t) { if (t.estado === "ACTIVO") conformidad["2026-11|" + t.id] = { estado: "CONFORME", fecha: "2026-12-0" + (1 + (t.id.length % 3)) + "T" + p2(8 + (+t.id.slice(1) % 9)) + ":" + p2((+t.id.slice(1) * 17) % 60) + ":00Z" }; });
  ["T6", "T14", "T18", "T10"].forEach(function (tid) { conformidad["2026-11|" + tid] = { estado: "PENDIENTE" }; });
  conformidad["2026-11|T12"] = { estado: "NO_CONFORME", fecha: "2026-12-02T19:40:00Z", comentario: "El día 18 me quedé una hora más por una urgencia del taller y no aparece." };
  var ajustesSaldo = [{ id: "AJ1", trabajadorId: "T5", fecha: "2026-11-30", minutos: 120, motivo: "Horas del inventario de octubre pactadas", anulado: false, por: "administracion@ejemplo.es" }]; // {id, trabajadorId, fecha, minutos, motivo, anulado}
  var ajustesVac = { "T21|2026": 2 }; // "T1|2026": dias
  var fichajesExtra = { "T11|2026-12-09": [{ tipo: "ENTRADA", hora: iso("2026-12-09", "09:30"), canal: "ADMIN" }] }; // "T2|2026-12-09": [{tipo, hora}]
  var enlaces = [
    { token: "demo-token-pablo-0001", trabajadorId: "T10", nombre: "Pablo Fuentes Arroyo", docs: ["MODELO_145", "EPIS"], soloPin: false, creado: "2026-12-14T13:00:00Z", caduca: "2026-12-21T23:59:00Z", estado: "ACTIVO", url: "https://ejemplo.es/firmar?t=demo" },
    { token: "demo-token-victor-0002", trabajadorId: "T18", nombre: "Víctor Aguilar Nieto", docs: [], soloPin: true, creado: "2026-12-15T09:05:00Z", caduca: "2026-12-22T23:59:00Z", estado: "ACTIVO", url: "https://ejemplo.es/firmar?t=demo-pin" },
    { token: "demo-token-adrian-0003", trabajadorId: "T14", nombre: "Adrián Soler Montes", docs: ["RECONOCIMIENTO_MEDICO", "EPIS", "FICHA_PRL", "MODELO_145", "CONFIDENCIALIDAD", "POLITICA_DATOS", "REGISTRO_JORNADA"], soloPin: false, creado: "2026-11-03T09:00:00Z", caduca: "2026-11-10T23:59:00Z", estado: "COMPLETADO", url: "https://ejemplo.es/firmar?t=demo-ok" }
  ];
  var pendientesEmpresa = [["EPIS", "T14", "2026-11-04T17:12:00Z"], ["CONFIDENCIALIDAD", "T14", "2026-11-04T17:15:00Z"], ["POLITICA_DATOS", "T14", "2026-11-04T17:16:00Z"], ["REGISTRO_JORNADA", "T14", "2026-11-04T17:18:00Z"], ["REGISTRO_JORNADA", "T18", "2026-12-11T11:40:00Z"]]
    .map(function (x, i) { return { firmaId: "F" + (i + 1), docId: x[0], trabajadorId: x[1], nombre: nombreDe(trab(x[1])), titulo: docPorId(x[0]).titulo, fecha: x[2] }; });
  var alertas = [
    { fecha: "2026-12-15T21:10:00Z", tipo: "SOLICITUD_CORRECCION", trabajador: "Hugo Benítez Lara", detalle: "Solicitud de corrección del 15/12/2026." },
    { fecha: "2026-12-15T09:05:00Z", tipo: "ENLACE_PIN", trabajador: "Víctor Aguilar Nieto", detalle: "Enlace para crear el PIN enviado." },
    { fecha: "2026-12-12T09:33:00Z", tipo: "FICHAJE_RECHAZADO", trabajador: "Pablo Fuentes Arroyo", detalle: "Fichaje rechazado a 1,9 km de Tienda Marbella." },
    { fecha: "2026-12-02T19:40:00Z", tipo: "CONFORMIDAD_NO", trabajador: "Jorge Cano Salgado", detalle: "No conforme con el registro de noviembre de 2026." }
  ];

  // ---------- Calendario y fichajes de una persona ----------
  function horarioEnDia(tid, k) {
    var cambio = cambiosDia[tid + "|" + k];
    if (cambio) return { tramos: cambio.tramos === "LIBRE" ? "" : cambio.tramos, horario: "Cambio de día", color: "#E8731B", cambio: cambio.motivo || "Cambio de día" };
    var as = (asignaciones[tid] || []).filter(function (a) { return a.desde <= k && (!a.hasta || a.hasta >= k); })[0];
    var h = as ? org.horarios.filter(function (x) { return x.id === as.horarioId; })[0] : null;
    if (!h) return { tramos: "", horario: "", color: "" };
    var wd = (diaSemana(k) + 6) % 7, sem = 0;
    if (h.semanas > 1) { var n = Math.floor((numDia(k) - numDia(h.inicioCiclo || "2026-01-05")) / 7); sem = ((n % h.semanas) + h.semanas) % h.semanas; }
    var d = (h.dias[sem] || h.dias[0])[wd] || {};
    return { tramos: d.t || "", horario: h.nombre, color: h.color, cambio: "" };
  }
  function minutosTramos(t) { if (!t) return 0; return t.split(",").reduce(function (s, x) { var m = x.trim().match(/^(\d{1,2}):(\d{2})-(\d{1,2}):(\d{2})$/); return m ? s + (+m[3] * 60 + +m[4]) - (+m[1] * 60 + +m[2]) : s; }, 0); }
  function tramosLista(t) { if (!t) return []; return t.split(",").map(function (x) { var m = x.trim().match(/^(\d{1,2}):(\d{2})-(\d{1,2}):(\d{2})$/); return m ? [+m[1] * 60 + +m[2], +m[3] * 60 + +m[4]] : null; }).filter(Boolean); }
  var hm = function (min) { return p2(Math.floor(min / 60)) + ":" + p2(min % 60); };
  // Días con fichajes escritos a mano (los de la bandeja de pendientes y los de hoy que no siguen la pauta).
  var ESPECIALES = {
    "T4|2026-12-15": [["ENTRADA", "07:04"], ["PAUSA", "09:35"], ["REANUDAR", "09:58"]],
    "T14|2026-12-14": [["ENTRADA", "13:24"], ["PAUSA", "16:31"], ["REANUDAR", "17:02"], ["SALIDA", "20:03"]],
    "T10|2026-12-12": [["ENTRADA", "09:41"], ["SALIDA", "13:32"]],
    "T9|2026-12-11": [["ENTRADA", "09:24"], ["PAUSA", "14:02"], ["REANUDAR", "16:28"], ["SALIDA", "18:52"]],
    "T1|2026-12-11": [["ENTRADA", "09:26"], ["PAUSA", "14:05"], ["REANUDAR", "16:20"], ["SALIDA", "21:06"]],
    "T12|2026-12-09": [["ENTRADA", "06:58"], ["PAUSA", "09:31"], ["REANUDAR", "09:55"], ["SALIDA", "21:10"]],
    "T12|2026-12-10": [["ENTRADA", "07:02"], ["PAUSA", "09:40"], ["REANUDAR", "10:02"], ["SALIDA", "15:01"]],
    "T18|2026-12-15": [["ENTRADA", "09:27"], ["PAUSA", "14:01"], ["REANUDAR", "15:00"], ["SALIDA", "18:02"]],
    "T20|2026-12-04": [["ENTRADA", "09:58"], ["PAUSA", "14:03"], ["REANUDAR", "15:57"]],
    "T11|2026-12-09": [["ENTRADA", "09:48"], ["PAUSA", "14:01"], ["REANUDAR", "16:29"], ["SALIDA", "19:33"]],
    // Hoy, 16 de diciembre, 11:20
    "T2|2026-12-16": [["ENTRADA", "06:57"], ["PAUSA", "09:30"], ["REANUDAR", "09:52"]],
    "T3|2026-12-16": [["ENTRADA", "09:21"], ["PAUSA", "11:05"]],
    "T4|2026-12-16": [["ENTRADA", "07:06"]],
    "T18|2026-12-16": [],
    "T16|2026-12-16": [["ENTRADA", "09:01"]],
    "T19|2026-12-16": [["ENTRADA", "09:55"]],
    "T20|2026-12-16": [["ENTRADA", "10:08"]]
  };
  function fichajesDia(tid, k) {
    var t = trab(tid), h = horarioEnDia(tid, k), tr = tramosLista(h.tramos);
    if (!t || k > HOY || (t.fechaAlta && k < t.fechaAlta) || (t.estado === "BAJA" && t.fechaBaja && k > t.fechaBaja)) return [];
    var canal = t.canal || "WEB";
    var esp = ESPECIALES[tid + "|" + k];
    if (esp) return esp.map(function (f) { return { tipo: f[0], hora: iso(k, f[1]), canal: canal }; });
    if (!tr.length || ausenciaDe(tid, k) || festivoDe(k, t.centroId)) return [];
    var a = +tid.slice(1), b = numDia(k), out = [];
    if (k === HOY) {
      if (tr[0][0] + 5 < AHORA_MIN) {
        out.push({ tipo: "ENTRADA", hora: iso(k, hm(tr[0][0] + t.sesgoE + Math.floor(rnd(a, b, 1) * 5) - 2)), canal: canal });
        if (tr[0][0] + 150 < AHORA_MIN && tr[0][1] - tr[0][0] >= 420 && rnd(a, b, 2) < 0.7) { var pz = tr[0][0] + 150 + Math.floor(rnd(a, b, 3) * 30); out.push({ tipo: "PAUSA", hora: iso(k, hm(pz)), canal: canal }); out.push({ tipo: "REANUDAR", hora: iso(k, hm(pz + 20 + Math.floor(rnd(a, b, 4) * 10))), canal: canal }); }
      }
      return out;
    }
    var retraso = rnd(a, b, 0) < 0.05;
    var dE = retraso ? 12 + Math.floor(rnd(a, b, 1) * 18) : t.sesgoE + Math.floor(rnd(a, b, 1) * 7) - 3;
    var dS = t.sesgoS + Math.floor(rnd(a, b, 2) * 9) - 3;
    var sinSalida = rnd(a, b, 3) < 0.012 && k < sumarK(HOY, -1);
    tr.forEach(function (x, i) {
      var ultimo = i === tr.length - 1;
      out.push({ tipo: i ? "REANUDAR" : "ENTRADA", hora: iso(k, hm(x[0] + (i ? Math.floor(rnd(a, b, 10 + i) * 4) : dE))), canal: canal });
      if (x[1] - x[0] >= 420 && rnd(a, b, 20 + i) < 0.7) { var p = x[0] + 140 + Math.floor(rnd(a, b, 30 + i) * 40); out.push({ tipo: "PAUSA", hora: iso(k, hm(p)), canal: canal }); out.push({ tipo: "REANUDAR", hora: iso(k, hm(p + 18 + Math.floor(rnd(a, b, 40 + i) * 12))), canal: canal }); }
      if (!(ultimo && sinSalida)) out.push({ tipo: ultimo ? "SALIDA" : "PAUSA", hora: iso(k, hm(x[1] + (ultimo ? dS : Math.floor(rnd(a, b, 50 + i) * 5) - 2))), canal: canal });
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
    var fest = festivoDe(k, t.centroId), aus = ausenciaDe(tid, k);
    var teorico = fuera || fest ? 0 : minutosTramos(h.tramos);
    var f = fichajesDia(tid, k), r = resumenFichajes(f, k);
    var cubierto = aus && tipoAus(aus.tipoId).cubre ? teorico : 0;
    var pasado = k < HOY;
    var computa = !fuera && pasado && k >= org.ajustes.inicioSaldos;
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
    var acumulado = 0; var m = INICIO_SALDOS; while (m <= mes) { var c = calendarioMes(t.id, m); c.forEach(function (d) { if (d.computa) acumulado += d.trabajadoMin + d.cubiertoMin - d.teoricoMin; }); m = sumarK(m + "-01", 32).slice(0, 7); }
    var ci = cierres[mes + "|" + t.id];
    return { trabajadorId: t.id, nombre: nombreDe(t), teoricoMin: teo, trabajadoMin: trabajado, cubiertoMin: cub, saldoMin: trabajado + cub - teo, acumuladoMin: acumulado + ajuste, ajusteMin: ajuste, incidencias: inc, sinHorario: false, estado: ci ? (ci.reabierto ? "REABIERTO" : "CERRADO") : "ABIERTO", por: ci && ci.por, fecha: ci && ci.fecha, motivo: ci && ci.motivo, conformidad: conformidad[mes + "|" + t.id] || (mes < MES_HOY ? { estado: "PENDIENTE" } : null) };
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
  var EMPRESA = { nombreComercial: "Bike Philosophy", razonSocial: "Bike Philosophy Demo, S.L.", cif: "B00000000", direccion: "Calle Trinidad Grund 27, Málaga", emailDatos: "datos@ejemplo.es", firmanteNombre: "Andrea Ejemplo Demo", firmanteDni: "00000000T", firmanteCargo: "Administradora", firmanteEmail: "firmante@ejemplo.es", servicioPrevencion: "Prevención Demo S.L.", gestoria: "Asesoría Demo" };

  // ---------- Respuestas ----------
  // ---------- Respuestas ----------
  var A = {
    empresa: function () { return { empresa: { nombreComercial: EMPRESA.nombreComercial } }; },
    adminPedirAcceso: function () { return { mensaje: "Modo demostración: entra con cualquier código." }; },
    adminLogin: function () { return { sesion: "DEMO", email: "administracion@ejemplo.es", admins: ["administracion@ejemplo.es", "responsable.marbella@ejemplo.es", "responsable.velez@ejemplo.es", "jefe.taller@ejemplo.es"], empresa: EMPRESA, catalogo: catalogo, org: org, ambito: { global: true, centros: [], departamentos: [] } }; },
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
      if (ex.estado === "BAJA" && !ex.archivado) { ex.archivado = new RD().toISOString(); ex.suprimirDesde = "2030-12-16T00:00:00Z"; return { archivado: { suprimirDesde: ex.suprimirDesde, enlacesAnulados: false } }; }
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
    adminPedirCodigoEmpresa: function (d) { if (d.email !== "firmante@ejemplo.es") throw new Error("Solo " + EMPRESA.firmanteNombre + " puede firmar por la empresa."); return {}; },
    adminFirmarEmpresa: function (d) {
      if (String(d.codigo).length !== 6) throw new Error("Introduce el código de 6 cifras.");
      var n = 0;
      (d.firmaIds || []).forEach(function (fid) { var i = pendientesEmpresa.findIndex(function (p) { return p.firmaId === fid; }); if (i < 0) return; var p = pendientesEmpresa.splice(i, 1)[0]; var t = trab(p.trabajadorId); if (t && t.docs[p.docId]) t.docs[p.docId].estado = "OK"; n++; });
      return { firmadas: n };
    },
    adminLeerFirmado: function () { var t1 = trab("T1"); return { modelo: "demo", trabajadorId: "T1", coincidencia: "dni", propuesta: { trabajadorNombre: nombreDe(t1), trabajadorDni: t1.dni, documento: "CONTRATO", fechaFirma: "2022-03-01", firmadoTrabajador: true, firmadoEmpresa: true, datosClave: ["Contrato indefinido", "Jornada completa"], dudas: [], legible: true, notas: "" } }; },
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
      return { mes: mes, asignaciones: (asignaciones[t.id] || []).map(function (a) { return { horario: (org.horarios.filter(function (h) { return h.id === a.horarioId; })[0] || {}).nombre, horarioId: a.horarioId, desde: a.desde, hasta: a.hasta }; }), calendario: calendarioMes(t.id, mes), festivos: calendariosDe(t.centroId), vacaciones: vacacionesDe(t, +mes.slice(0, 4)), ajustesSaldo: ajustesSaldo.filter(function (a) { return a.trabajadorId === t.id; }) };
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
    adminGeocodificarCentro: function (d) { if (!d.direccion && !d.localidad) throw new Error("Escribe al menos la dirección o la localidad del centro."); return { latitud: 36.7194, longitud: -4.4200, direccion: (d.direccion || "") + ", " + (d.localidad || "") + " (demostración)", aproximado: true }; },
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
    adminAlertas: function () { var s = solicitudes.filter(function (x) { return x.estado === "PENDIENTE"; }).length; return { informe: "Revisión de " + HOY + ": sin accesos sospechosos. 1 fichaje rechazado fuera del radio (Tienda Marbella, 12/12). " + s + " solicitud de corrección pendiente. " + pendientesEmpresa.length + " documentos pendientes de la firma de la empresa." }; },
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
    { nif: "B10000001", nombre: "Ciclos Axarquía S.L.", tipo: "PROVEEDOR", pais: "ES", alias: "axarquia, ciclos axarquia", categoriaDefecto: "Compra de mercancía", tipoDefecto: "NACIONAL", retencionDefecto: "", actualizado: iso("2026-10-05", "10:00") },
    { nif: "A10000002", nombre: "Componentes Costa del Sol S.A.", tipo: "PROVEEDOR", pais: "ES", alias: "costa del sol", categoriaDefecto: "Recambios y taller", tipoDefecto: "NACIONAL", retencionDefecto: "", actualizado: iso("2026-10-08", "10:00") },
    { nif: "DE123456789", nombre: "Transmisiones Nord GmbH", tipo: "PROVEEDOR", pais: "DE", alias: "nord gmbh, transmisiones nord", categoriaDefecto: "Compra de mercancía", tipoDefecto: "INTRACOMUNITARIA", retencionDefecto: "", actualizado: iso("2026-11-22", "10:00") },
    { nif: "B10000003", nombre: "Cubiertas Guadalmedina S.L.", tipo: "PROVEEDOR", pais: "ES", alias: "guadalmedina", categoriaDefecto: "Recambios y taller", tipoDefecto: "NACIONAL", retencionDefecto: "", actualizado: iso("2026-12-03", "10:00") },
    { nif: "B10000004", nombre: "Inmuebles Marbella Centro S.L.", tipo: "PROVEEDOR", pais: "ES", alias: "marbella centro, alquiler", categoriaDefecto: "Alquiler del local", tipoDefecto: "ALQUILER", retencionDefecto: 19, actualizado: iso("2026-12-01", "10:00") },
    { nif: "B10000005", nombre: "Asesoría Demo S.L.P.", tipo: "PROVEEDOR", pais: "ES", alias: "asesoria demo", categoriaDefecto: "Gestoría y profesionales", tipoDefecto: "PROFESIONAL", retencionDefecto: 15, actualizado: iso("2026-11-30", "10:00") },
    { nif: "A10000006", nombre: "Energía Demo S.A.", tipo: "PROVEEDOR", pais: "ES", alias: "energia demo", categoriaDefecto: "Suministros (luz, agua, gas)", tipoDefecto: "NACIONAL", retencionDefecto: "", actualizado: iso("2026-11-15", "10:00") },
    { nif: "B10000007", nombre: "Telecom Demo S.L.", tipo: "PROVEEDOR", pais: "ES", alias: "telecom demo", categoriaDefecto: "Telefonía e internet", tipoDefecto: "NACIONAL", retencionDefecto: "", actualizado: iso("2026-11-28", "10:00") },
    { nif: "B10000010", nombre: "Bicicletas Eléctricas Levante S.L.", tipo: "PROVEEDOR", pais: "ES", alias: "levante, electricas levante", categoriaDefecto: "Compra de mercancía", tipoDefecto: "NACIONAL", retencionDefecto: "", actualizado: iso("2026-11-10", "10:00") },
    { nif: "B10000011", nombre: "Cascos y Textil Sur S.L.", tipo: "PROVEEDOR", pais: "ES", alias: "textil sur", categoriaDefecto: "Compra de mercancía", tipoDefecto: "NACIONAL", retencionDefecto: "", actualizado: iso("2026-10-20", "10:00") },
    { nif: "G10000008", nombre: "Club Ciclista Axarquía", tipo: "CLIENTE", pais: "ES", alias: "club ciclista", categoriaDefecto: "", tipoDefecto: "", retencionDefecto: "", actualizado: iso("2026-11-14", "10:00") },
    { nif: "B10000009", nombre: "Hotel Costa Demo S.L.", tipo: "CLIENTE", pais: "ES", alias: "hotel costa", categoriaDefecto: "", tipoDefecto: "", retencionDefecto: "", actualizado: iso("2026-12-02", "10:00") }
  ];
  function facturaR(id, k, numF, nif, prov, tipo, cat, b21, c21, bEx, ret, estado, extra) {
    var base = r2(b21 + (bEx || 0)), cuota = r2(c21 || 0), reten = r2(base * (ret || 0) / 100);
    return Object.assign({ id: id, fecha: iso(k, "12:00"), numFactura: numF, nif: nif, proveedor: prov, tipo: tipo, categoria: cat, base21: b21, cuota21: cuota, base10: 0, cuota10: 0, base4: 0, cuota4: 0, baseExenta: bEx || 0, baseTotal: base, cuotaIVA: cuota, porcRetencion: ret || 0, retencion: reten, total: r2(base + cuota - reten), deducible: "SI", estado: estado, movimientoId: "", fechaPago: estado === "PAGADA" ? iso(k, "12:00") : "", archivoId: "demo-pdf", url: "https://ejemplo.es/doc-demo.pdf", trimestre: trimDe(k), notas: "", por: "administracion@ejemplo.es", origen: "MANUAL", registrado: iso(k, "18:00") }, extra || {});
  }
  var recibidas = [
    facturaR("R1", "2026-10-05", "F-26/0912", "B10000001", "Ciclos Axarquía S.L.", "NACIONAL", "Compra de mercancía", 6850, 1438.5, 0, 0, "PAGADA", { movimientoId: "B4", fechaPago: iso("2026-10-20", "12:00") }),
    facturaR("R2", "2026-10-08", "2026-01641", "A10000002", "Componentes Costa del Sol S.A.", "NACIONAL", "Recambios y taller", 1240, 260.4, 0, 0, "PAGADA", { movimientoId: "B3", fechaPago: iso("2026-10-12", "12:00") }),
    facturaR("R3", "2026-10-01", "ALQ-10/26", "B10000004", "Inmuebles Marbella Centro S.L.", "ALQUILER", "Alquiler del local", 1400, 294, 0, 19, "PAGADA", { movimientoId: "B1", fechaPago: iso("2026-10-02", "12:00") }),
    facturaR("R4", "2026-11-30", "A-2026-1107", "B10000005", "Asesoría Demo S.L.P.", "PROFESIONAL", "Gestoría y profesionales", 240, 50.4, 0, 15, "PENDIENTE"),
    facturaR("R5", "2026-11-22", "INV-2026-1288", "DE123456789", "Transmisiones Nord GmbH", "INTRACOMUNITARIA", "Compra de mercancía", 0, 0, 3120, 0, "PENDIENTE", { origen: "EMAIL" }),
    facturaR("R6", "2026-12-01", "ALQ-12/26", "B10000004", "Inmuebles Marbella Centro S.L.", "ALQUILER", "Alquiler del local", 1400, 294, 0, 19, "PENDIENTE"),
    facturaR("R7", "2026-12-03", "F-26/0188", "B10000003", "Cubiertas Guadalmedina S.L.", "NACIONAL", "Recambios y taller", 640, 134.4, 0, 0, "PENDIENTE", { archivoId: "", url: "", origen: "FOTO" }),
    facturaR("R8", "2026-11-15", "L-2026-11", "A10000006", "Energía Demo S.A.", "NACIONAL", "Suministros (luz, agua, gas)", 412.3, 86.58, 0, 0, "PAGADA", { movimientoId: "B6", origen: "EMAIL" }),
    facturaR("R9", "2026-11-28", "T-1126", "B10000007", "Telecom Demo S.L.", "NACIONAL", "Telefonía e internet", 149.5, 31.4, 0, 0, "PENDIENTE", { origen: "EMAIL" }),
    facturaR("R10", "2026-11-10", "EL-26/0431", "B10000010", "Bicicletas Eléctricas Levante S.L.", "NACIONAL", "Compra de mercancía", 9200, 1932, 0, 0, "PAGADA", { movimientoId: "B14", fechaPago: iso("2026-11-25", "12:00") }),
    facturaR("R11", "2026-11-01", "ALQ-11/26", "B10000004", "Inmuebles Marbella Centro S.L.", "ALQUILER", "Alquiler del local", 1400, 294, 0, 19, "PAGADA", { movimientoId: "B15", fechaPago: iso("2026-11-02", "12:00") }),
    facturaR("R12", "2026-10-20", "CT-26-2210", "B10000011", "Cascos y Textil Sur S.L.", "NACIONAL", "Compra de mercancía", 2150, 451.5, 0, 0, "PAGADA"),
    facturaR("R13", "2026-09-10", "F-26/0831", "B10000001", "Ciclos Axarquía S.L.", "NACIONAL", "Compra de mercancía", 4300, 903, 0, 0, "PAGADA"),
    facturaR("R14", "2026-09-18", "2026-01511", "A10000002", "Componentes Costa del Sol S.A.", "NACIONAL", "Recambios y taller", 510, 107.1, 0, 0, "PAGADA")
  ];
  function facturaE(id, k, numF, nif, cli, b21, c21, pago, estado, extra) {
    return Object.assign({ id: id, fecha: iso(k, "12:00"), numFactura: numF, nif: nif, cliente: cli, tipo: "NACIONAL", base21: b21, cuota21: c21, base10: 0, cuota10: 0, base4: 0, cuota4: 0, baseExenta: 0, baseTotal: b21, cuotaIVA: c21, total: r2(b21 + c21), formaPago: pago, estado: estado, movimientoId: "", fechaCobro: estado === "COBRADA" ? iso(k, "12:00") : "", archivoId: "", url: "", trimestre: trimDe(k), notas: "", por: "administracion@ejemplo.es", origen: "IMPORT", hash: id, registrado: iso("2026-12-14", "19:00") }, extra || {});
  }
  var emitidas = [
    facturaE("E1", "2026-10-03", "T-26-0901", "", "Cliente particular", 2479.34, 520.66, "TARJETA", "COBRADA"),
    facturaE("E2", "2026-10-09", "T-26-0902", "", "Cliente particular", 70.25, 14.75, "EFECTIVO", "COBRADA"),
    facturaE("E3", "2026-11-14", "F-26-0903", "G10000008", "Club Ciclista Axarquía", 2066.12, 433.88, "TRANSFERENCIA", "COBRADA", { movimientoId: "B5" }),
    facturaE("E4", "2026-11-21", "T-26-0904", "", "Cliente particular", 1578.51, 331.49, "FINANCIACION", "COBRADA"),
    facturaE("E5", "2026-11-27", "T-26-0905", "", "Cliente particular", 24.79, 5.21, "BIZUM", "COBRADA"),
    facturaE("E6", "2026-12-02", "F-26-0906", "B10000009", "Hotel Costa Demo S.L.", 1991.74, 418.26, "TRANSFERENCIA", "PENDIENTE", { origen: "MANUAL", notas: "Alquiler de 12 bicicletas para huéspedes, temporada de invierno" }),
    facturaE("E7", "2026-12-06", "T-26-0907", "", "Cliente particular", 371.9, 78.1, "TARJETA", "COBRADA"),
    facturaE("E8", "2026-12-15", "T-26-0908", "", "Cliente particular", 165.29, 34.71, "TARJETA", "COBRADA"),
    facturaE("E9", "2026-09-20", "T-26-0812", "", "Cliente particular", 826.45, 173.55, "TARJETA", "COBRADA"),
    facturaE("E10", "2026-10-31", "RES-26-10", "", "Ventas de mostrador (resumen mensual de tickets)", 28512.4, 5987.6, "TARJETA", "COBRADA", { notas: "Resumen de facturas simplificadas de octubre: tiendas y alquiler" }),
    facturaE("E11", "2026-11-30", "RES-26-11", "", "Ventas de mostrador (resumen mensual de tickets)", 31240.5, 6560.51, "TARJETA", "COBRADA", { notas: "Resumen de facturas simplificadas de noviembre: tiendas y alquiler" }),
    facturaE("E12", "2026-11-30", "WEB-26-11", "", "Tienda online (resumen mensual de pedidos)", 9876.03, 2073.97, "TARJETA", "COBRADA", { notas: "Pedidos de la tienda online de noviembre" })
  ];
  function mov(id, k, concepto, importe, saldo, estado, extra) { return Object.assign({ id: id, fecha: iso(k, "12:00"), fechaValor: iso(k, "12:00"), concepto: concepto, importe: importe, saldo: saldo, categoria: "", estado: estado, docTipo: "", docIds: "", nota: "", hash: id, importado: iso("2026-12-15", "09:00") }, extra || {}); }
  var banco = [
    mov("B1", "2026-10-02", "RECIBO INMUEBLES MARBELLA CENTRO SL ALQUILER OCTUBRE", -1428, 21482.3, "CASADO", { docTipo: "RECIBIDA", docIds: "R3" }),
    mov("B2", "2026-10-05", "ABONO TPV COMERCIOS LIQUIDACION", 3487.3, 24969.6, "SIN_FACTURA", { categoria: "Ingreso TPV / tarjeta" }),
    mov("B3", "2026-10-12", "TRANSFERENCIA A COMPONENTES COSTA DEL SOL SA FRA 2026-01641", -1500.4, 23469.2, "CASADO", { docTipo: "RECIBIDA", docIds: "R2" }),
    mov("B4", "2026-10-20", "TRANSFERENCIA A CICLOS AXARQUIA SL F-26/0912", -8288.5, 15180.7, "CASADO", { docTipo: "RECIBIDA", docIds: "R1", nota: "Casado automáticamente" }),
    mov("B5", "2026-11-16", "TRANSFERENCIA RECIBIDA CLUB CICLISTA AXARQUIA F-26-0903", 2500, 17680.7, "CASADO", { docTipo: "EMITIDA", docIds: "E3" }),
    mov("B6", "2026-11-15", "RECIBO ENERGIA DEMO SA CONTRATO 0001", -498.88, 15178.02, "CASADO", { docTipo: "RECIBIDA", docIds: "R8", nota: "Casado automáticamente" }),
    mov("B7", "2026-11-30", "NOMINAS NOVIEMBRE", -31650, 8530.7, "SIN_FACTURA", { categoria: "Nómina" }),
    mov("B8", "2026-11-30", "RECIBO TELECOM DEMO SL", -180.9, 8349.8, "SIN_CASAR"),
    mov("B9", "2026-12-02", "RECIBO INMUEBLES MARBELLA CENTRO SL ALQUILER DICIEMBRE", -1428, 6921.8, "SIN_CASAR"),
    mov("B10", "2026-12-03", "COMISION MANTENIMIENTO CUENTA", -12.5, 6909.3, "SIN_CASAR"),
    mov("B11", "2026-12-05", "ABONO TPV COMERCIOS LIQUIDACION", 4104.6, 11013.9, "SIN_CASAR"),
    mov("B12", "2026-12-09", "TRANSFERENCIA SEPA TRANSMISIONES NORD GMBH INV-2026-1288", -3120, 7893.9, "SIN_CASAR"),
    mov("B13", "2026-09-28", "ABONO TPV COMERCIOS LIQUIDACION", 2890.4, 22400.3, "SIN_FACTURA", { categoria: "Ingreso TPV / tarjeta" }),
    mov("B14", "2026-11-25", "TRANSFERENCIA A BICICLETAS ELECTRICAS LEVANTE SL EL-26/0431", -11132, 12180.7, "CASADO", { docTipo: "RECIBIDA", docIds: "R10" }),
    mov("B15", "2026-11-02", "RECIBO INMUEBLES MARBELLA CENTRO SL ALQUILER NOVIEMBRE", -1428, 13752.7, "CASADO", { docTipo: "RECIBIDA", docIds: "R11" }),
    mov("B16", "2026-12-12", "ABONO TPV COMERCIOS LIQUIDACION", 5230.1, 13124, "SIN_CASAR")
  ];
  var bandejaDocs = [
    { id: "P1", fecha: iso("2026-12-15", "08:42"), origen: "EMAIL", remitente: "\"Componentes Costa del Sol\" <facturacion@ejemplo.es>", asunto: "Factura 2026-01877", nombre: "Factura 2026-01877.pdf", archivoId: "demo-pdf", url: "https://ejemplo.es/doc-demo.pdf", estado: "PENDIENTE", facturaId: "", mensajeId: "m1" },
    { id: "P2", fecha: iso("2026-12-14", "13:10"), origen: "FOTO", remitente: "administracion@ejemplo.es", asunto: "", nombre: "Ticket gasolinera furgoneta.jpg", archivoId: "demo-pdf", url: "https://ejemplo.es/doc-demo.pdf", estado: "PENDIENTE", facturaId: "", mensajeId: "" },
    { id: "P3", fecha: iso(HOY, "09:05"), origen: "EMAIL", remitente: "\"Cubiertas Guadalmedina\" <administracion@ejemplo.es>", asunto: "Su factura F-26/0201", nombre: "F-26-0201.pdf", archivoId: "demo-pdf", url: "https://ejemplo.es/doc-demo.pdf", estado: "PENDIENTE", facturaId: "", mensajeId: "m2" }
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
      return { trimestre: t, trimestres: ["2026-T4", "2026-T3", "2026-T2", "2026-T1", "2025-T4", "2025-T3", "2025-T2", "2025-T1"],
        recibidas: { n: recT.length, total: sumaC(recT, "total"), base: sumaC(recT, "baseTotal"), iva: sumaC(recT, "cuotaIVA"), pendientesPago: recT.filter(function (f) { return f.estado === "PENDIENTE"; }).length },
        emitidas: { n: emiT.length, total: sumaC(emiT, "total"), base: sumaC(emiT, "baseTotal"), iva: sumaC(emiT, "cuotaIVA"), pendientesCobro: emiT.filter(function (f) { return f.estado === "PENDIENTE"; }).length },
        banco: { n: banT.length, sinCasar: banT.filter(function (b) { return b.estado === "SIN_CASAR"; }).length, ultimaFecha: banco.map(function (b) { return b.fecha; }).sort().reverse()[0] || "" },
        bandeja: bandejaDocs.filter(function (b) { return b.estado === "PENDIENTE"; }).length, plazos: plazosDemo(),
        categoriasGasto: CAT_GASTO, categoriasBanco: CAT_BANCO, tiposRecibida: ["NACIONAL", "INTRACOMUNITARIA", "IMPORTACION", "ALQUILER", "PROFESIONAL", "SIN_IVA"], tiposEmitida: ["NACIONAL", "INTRACOMUNITARIA", "EXPORTACION", "EXENTA"], formasPago: ["TARJETA", "EFECTIVO", "TRANSFERENCIA", "BIZUM", "FINANCIACION", "OTRO"],
        ia: { disponible: true, modelo: "demo", usoMes: { docs: 6, tokensEntrada: 0, tokensSalida: 0, costeUSD: 0.42 } }, gestoriaEmail: "gestoria@ejemplo.es", gestoria: "Asesoría Demo", etiquetaGmail: "Facturas" };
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
    contaBandejaRevisarCorreo: function () { bandejaDocs.unshift({ id: id("P"), fecha: new RD().toISOString(), origen: "EMAIL", remitente: "\"Energía Demo\" <facturas@ejemplo.es>", asunto: "Factura L-2026-12", nombre: "L-2026-12.pdf", archivoId: "demo-pdf", url: "https://ejemplo.es/doc-demo.pdf", estado: "PENDIENTE", facturaId: "", mensajeId: "m" + nId }); return { nuevas: 1 }; },
    contaArchivo: function () { return { nombre: "documento-demo.pdf", tipo: "application/pdf", base64: PDF_DEMO, url: "https://ejemplo.es/doc-demo.pdf" }; },
    contaLeerIA: function () { return { datos: { legible: true, tipoDocumento: "Factura completa", fecha: "2026-12-15", numFactura: "2026-01877", proveedor: "Componentes Costa del Sol S.A.", nif: "A10000002", moneda: "EUR", tipo: "NACIONAL", categoria: "Recambios y taller", base21: 318.2, cuota21: 66.82, base10: null, cuota10: null, base4: null, cuota4: null, baseExenta: null, porcRetencion: null, total: 385.02, dudas: ["numFactura"], notas: "Lectura de demostración: los datos son inventados." } }; },
    contaTerceroGuardar: function (d) { var t = d.tercero || {}, nif = String(t.nif || "").toUpperCase().replace(/[\s\-.]/g, ""); var ex = terceros.filter(function (x) { return nif ? x.nif === nif : x.nombre.toLowerCase() === String(t.nombre || "").toLowerCase(); })[0]; var datos = { nif: nif, nombre: String(t.nombre || "").trim(), tipo: t.tipo || "PROVEEDOR", pais: t.pais || "ES", alias: String(t.alias || ""), categoriaDefecto: t.categoriaDefecto || "", tipoDefecto: t.tipoDefecto || "", retencionDefecto: t.retencionDefecto || "", actualizado: new RD().toISOString() }; if (ex) Object.assign(ex, datos); else terceros.push(datos); return {}; },
    contaImpuestos: function (d) { return impuestosDemo(d.trimestre || trimDe(HOY)); },
    contaPaquete: function (d) { var t = d.trimestre || trimDe(HOY); return { hojaUrl: "https://ejemplo.es/hoja-demo", excelUrl: "https://ejemplo.es/paquete-demo.xlsx", carpetaUrl: "https://ejemplo.es/carpeta-demo", enviadoA: d.enviar ? "gestoria@ejemplo.es,administracion@ejemplo.es" : "", resultado303: impuestosDemo(t).m303.resultado }; }
  };
  Object.keys(CONTA).forEach(function (k) { A[k] = CONTA[k]; });

  // 2.4.0: datos para las respuestas de demostración de las pantallas nuevas (panel-demo-24.js).
  window.DEMO_24 = { empresa: "bikephy", A: A, trabajadores: trabajadores, org: org, ausencias: ausencias, HOY: HOY, nombreDe: nombreDe, trab: trab, nombreCentro: nombreCentro, nombreDep: nombreDep,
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
