/* 2.4.0 · Respuestas de demostración para las pantallas nuevas (calendario del equipo con solapes, correcciones
   de fichajes con horas, incidencias para nóminas y alta de clientes). Funciona con las dos demos
   (?demo=1 y ?demo=bikephy) a partir de window.DEMO_24. Todos los datos son inventados. */
(function () {
  "use strict";
  var D = window.DEMO_24; if (!D) return;
  var A = D.A, RD = D.RD, HOY = D.HOY;
  var p2 = function (n) { return String(n).padStart(2, "0"); };
  var hm = function (m) { return p2(Math.floor(m / 60)) + ":" + p2(m % 60); };
  var minDe = function (h) { var p = String(h).split(":"); return +p[0] * 60 + +p[1]; };
  var horaIso = function (s) { var d = new RD(s); return p2(d.getHours()) + ":" + p2(d.getMinutes()); };
  var dsem = function (k) { return new RD(+k.slice(0, 4), +k.slice(5, 7) - 1, +k.slice(8, 10), 12).getDay(); };
  var laborableDesde = function (k, n) { var x = k, c = 0; while (c < n) { x = D.sumarK(x, 1); if (dsem(x) >= 1 && dsem(x) <= 5) c++; } return x; };
  var laborableAntes = function (k) { var x = D.sumarK(k, -1); while (dsem(x) === 0 || dsem(x) === 6 || D.diaPersona(D.trabajadores[0].id, x).festivo) x = D.sumarK(x, -1); return x; };
  var activos = D.trabajadores.filter(function (t) { return t.estado === "ACTIVO"; });

  // ---------- Dos solapes en el mes actual ----------
  var porCentro = {}; activos.forEach(function (t) { (porCentro[t.centroId] = porCentro[t.centroId] || []).push(t); });
  var grupoSol = Object.keys(porCentro).filter(function (c) { return porCentro[c].length >= 2; })[0];
  if (grupoSol) {
    var a1 = laborableDesde(HOY, 4), a2 = laborableDesde(a1, 1);
    if (a2.slice(0, 7) !== HOY.slice(0, 7)) { a1 = D.sumarK(HOY, -8); while (dsem(a1) === 0 || dsem(a1) >= 5) a1 = D.sumarK(a1, 1); a2 = laborableDesde(a1, 1); }
    var pA = porCentro[grupoSol][0], pB = porCentro[grupoSol][1];
    D.ausencias.push({ id: "A24a", trabajadorId: pA.id, tipoId: "VAC", desde: a1, hasta: a2, dias: 2, estado: "APROBADA", nota: "Puente", solicitadoPor: pA.email, resueltoPor: "administracion@ejemplo.es", creado: new RD().toISOString() });
    D.ausencias.push({ id: "A24b", trabajadorId: pB.id, tipoId: "VAC", desde: a1, hasta: a2, dias: 2, estado: "SOLICITADA", nota: "Boda de un familiar", solicitadoPor: pB.email, creado: new RD().toISOString() });
  }
  var letra = function (t, k) { var x = D.diaPersona(t.id, k); if (x.fueraContrato) return "X"; if (x.festivo) return "F"; return x.teoricoMin > 0 ? "L" : "-"; };
  // Quien está en varios departamentos sale en el grupo de cada uno.
  var clavesGrupo = function (t, modo) { var ds = (t.departamentoIds || [t.departamentoId]).filter(Boolean); if (!ds.length) ds = ["-"]; return modo === "DEPARTAMENTO" ? ds : modo === "CENTRO_DEPARTAMENTO" ? ds.map(function (x) { return (t.centroId || "-") + "|" + x; }) : [modo === "NINGUNO" ? "todos" : (t.centroId || "-")]; };
  var nombreGrupo = function (c, modo) { if (modo === "NINGUNO") return "Toda la plantilla"; if (modo === "DEPARTAMENTO") return D.nombreDep(c) || "Sin departamento"; if (modo === "CENTRO_DEPARTAMENTO") { var p = c.split("|"); return (D.nombreCentro(p[0]) || "Sin centro") + " · " + (D.nombreDep(p[1]) || "Sin departamento"); } return D.nombreCentro(c) || "Sin centro"; };
  A.adminCalendarioEquipo = function (d) {
    var mes = d.mes || HOY.slice(0, 7), desde = mes + "-01", hasta = D.finMes(mes), modo = String(d.agrupar || "CENTRO").toUpperCase(), umbral = 2;
    var dias = []; for (var k = desde; k <= hasta; k = D.sumarK(k, 1)) dias.push(k);
    var lista = D.visibles(d), grupos = {}, orden = [], solapes = [];
    lista.slice().sort(function (a, b) { return D.nombreDe(a).localeCompare(D.nombreDe(b)); }).forEach(function (t) { clavesGrupo(t, modo).forEach(function (c) {
      if (!grupos[c]) { grupos[c] = { id: c, nombre: nombreGrupo(c, modo), personas: [], festivos: {} }; orden.push(c); }
      var g = grupos[c];
      var aus = D.ausencias.filter(function (a) { return a.trabajadorId === t.id && (a.estado === "APROBADA" || a.estado === "SOLICITADA") && a.desde <= hasta && a.hasta >= desde; }).map(function (a) {
        var tp = D.tipoAus(a.tipoId);
        return { id: a.id, trabajadorId: t.id, nombre: D.nombreDe(t), tipoId: a.tipoId, tipo: tp.nombre, color: tp.color || "#6B6466", desde: a.desde < desde ? desde : a.desde, hasta: a.hasta > hasta ? hasta : a.hasta, desdeReal: a.desde, hastaReal: a.hasta, horaDesde: a.horaDesde || "", horaHasta: a.horaHasta || "", dias: a.dias, estado: a.estado, nota: a.nota || "" };
      });
      g.personas.push({ trabajadorId: t.id, nombre: D.nombreDe(t), centroId: t.centroId, departamentoId: t.departamentoId, dias: dias.map(function (k) { var x = D.diaPersona(t.id, k); if (x.festivo) g.festivos[k] = x.festivo; return letra(t, k); }).join(""), ausencias: aus });
    }); });
    var salida = orden.sort(function (a, b) { return grupos[a].nombre.localeCompare(grupos[b].nombre); }).map(function (c) {
      var g = grupos[c]; g.plantilla = g.personas.length;
      g.cobertura = dias.map(function (k, i) {
        var lab = 0, au = 0, pe = 0, nombres = [];
        g.personas.forEach(function (p) { if (p.dias.charAt(i) !== "L") return; lab++; var a = p.ausencias.filter(function (x) { return x.desde <= k && x.hasta >= k; }); if (a.some(function (x) { return x.estado === "APROBADA"; })) { au++; nombres.push(p.nombre); } else if (a.length) { pe++; nombres.push(p.nombre + " (pendiente)"); } });
        var o = { dia: k, laborables: lab, ausentes: au, pendientes: pe, alerta: au + pe >= umbral, nombres: nombres };
        if (o.alerta) solapes.push({ dia: k, grupo: g.nombre, grupoId: g.id, nombres: nombres.slice() });
        return o;
      });
      return g;
    });
    return { mes: mes, desde: desde, hasta: hasta, dias: dias, agrupar: modo, umbral: umbral, grupos: salida, solapes: solapes, tipos: D.org.tiposAusencia,
      vacaciones: [], pendientes: D.ausencias.filter(function (a) { return a.estado === "SOLICITADA"; }).map(function (a) { var t = D.trab(a.trabajadorId); return { id: a.id, trabajadorId: a.trabajadorId, nombre: t ? D.nombreDe(t) : "", tipoId: a.tipoId, tipo: D.tipoAus(a.tipoId).nombre, desde: a.desde, hasta: a.hasta, estado: a.estado, dias: a.dias }; }) };
  };

  // ---------- Dos correcciones con horas pendientes ----------
  function datosDia(marcas, k) {
    var trab = 0, pausa = 0, ab = null, pd = null, tramos = [], inc = "";
    marcas.slice().sort(function (a, b) { return minDe(a.hora) - minDe(b.hora); }).forEach(function (m) {
      var x = minDe(m.hora);
      if (m.tipo === "ENTRADA") ab = x;
      else if (m.tipo === "PAUSA") { if (ab !== null) { trab += x - ab; tramos.push([ab, x]); } ab = null; pd = x; }
      else if (m.tipo === "REANUDAR") { if (pd !== null) pausa += x - pd; pd = null; ab = x; }
      else if (m.tipo === "SALIDA") { if (ab !== null) { trab += x - ab; tramos.push([ab, x]); } ab = null; }
    });
    if (ab !== null) inc = "SIN_SALIDA";
    return { marcas: marcas, trabajadoMin: trab, pausaMin: pausa, incidencia: inc, estado: inc ? "ABIERTA" : "CERRADA", tramosTrabajados: tramos };
  }
  function marcasDe(t, k) { var x = D.diaPersona(t.id, k); return (x.fichajes || []).map(function (f, i) { return { id: "J" + t.id + k.replace(/-/g, "") + i, tipo: f.tipo, hora: horaIso(f.hora), origen: f.canal === "TABLETA" ? "TABLETA" : "WEB" }; }); }
  var correcciones = [];
  (function () {
    var conH = activos.filter(function (t) { var k = laborableAntes(HOY); return marcasDe(t, k).length >= 2; });
    if (conH.length < 2) return;
    var k1 = laborableAntes(HOY), k2 = laborableAntes(k1);
    var t1 = conH[0], t2 = conH[1];
    var m1 = marcasDe(t1, k1), m2 = marcasDe(t2, k2);
    if (!m1.length || m2.length < 2) return;
    var ent = m1[0], nuevaHora = hm(Math.max(0, minDe(ent.hora) - 25));
    correcciones.push({ id: "S24a", fecha: new RD().toISOString(), trabajadorId: t1.id, nombre: D.nombreDe(t1), dia: k1, estado: "PENDIENTE", motivo: "Llegué antes para abrir la tienda y fiché tarde porque la tableta no respondía.",
      cambios: [{ accion: "CAMBIAR", registroId: ent.id, tipo: "ENTRADA", hora: nuevaHora, tipoAntes: "ENTRADA", horaAntes: ent.hora }], antesM: m1, despuesM: m1.map(function (m) { return m.id === ent.id ? { id: m.id, tipo: m.tipo, hora: nuevaHora, origen: "CAMBIADA" } : m; }),
      resumen: "Cambiar la entrada de las " + ent.hora + " a las " + nuevaHora });
    var ultima = m2[m2.length - 1], sinUlt = m2.slice(0, -1), horaS = ultima.hora;
    correcciones.push({ id: "S24b", fecha: new RD().toISOString(), trabajadorId: t2.id, nombre: D.nombreDe(t2), dia: k2, estado: "PENDIENTE", motivo: "Se me olvidó fichar la salida al cerrar.",
      cambios: [{ accion: "ANADIR", tipo: "SALIDA", hora: horaS }], antesM: sinUlt, despuesM: sinUlt.concat([{ id: "", tipo: "SALIDA", hora: horaS, origen: "NUEVA" }]), resumen: "Añadir salida a las " + horaS });
  })();
  A.adminCorrecciones = function (d) {
    var est = d.estado === undefined ? "PENDIENTE" : d.estado;
    return { correcciones: correcciones.filter(function (c) { return !est || c.estado === est; }).map(function (c) {
      var x = D.diaPersona(c.trabajadorId, c.dia);
      return { id: c.id, fecha: c.fecha, trabajadorId: c.trabajadorId, nombre: c.nombre, dia: c.dia, texto: c.resumen + ". Motivo: " + c.motivo, motivo: c.motivo, estado: c.estado, respuesta: c.respuesta || "", cambios: c.cambios, resumen: c.resumen,
        teorico: { min: x.teoricoMin, tramos: String(x.tramosTeoricos || "").split(",").filter(Boolean).map(function (s) { var p = s.trim().split("-"); return [minDe(p[0]), minDe(p[1])]; }), texto: x.tramosTeoricos, festivo: x.festivo, ausencia: x.ausencia },
        antes: datosDia(c.antesM, c.dia), despues: c.estado === "PENDIENTE" ? datosDia(c.despuesM, c.dia) : null };
    }) };
  };
  A.adminValidarCorreccion = function (d) {
    var c = correcciones.filter(function (x) { return x.id === d.id; })[0]; if (!c) throw new Error("Solicitud no encontrada.");
    if (c.estado !== "PENDIENTE") throw new Error("Esta solicitud ya está resuelta.");
    if (d.aprobar !== true) { if (String(d.respuesta || "").trim().length < 5) throw new Error("Explica a la persona por qué se rechaza."); c.estado = "RECHAZADA"; c.respuesta = d.respuesta; return { estado: "RECHAZADA" }; }
    c.estado = "RESUELTA"; return { estado: "RESUELTA", creadas: (d.cambios || c.cambios).length, resumen: c.resumen };
  };

  // ---------- Incidencias para nóminas ----------
  var CLASES = { VACACIONES: "Vacaciones", IT_COMUN: "Incapacidad temporal por contingencias comunes", IT_ACCIDENTE: "Incapacidad temporal por accidente de trabajo", NACIMIENTO: "Nacimiento y cuidado de menor", PERMISO_RETRIBUIDO: "Permiso retribuido", PERMISO_NO_RETRIBUIDO: "Permiso no retribuido", COMPENSACION: "Compensación de horas", OTRO: "Otra ausencia" };
  var claseDe = function (tp) { if (tp.clase) return tp.clase; if (tp.id === "VAC" || tp.descuentaVacaciones) return "VACACIONES"; if (tp.id === "IT") return "IT_COMUN"; if (tp.id === "COMP" || tp.cubre === false) return "COMPENSACION"; if (tp.retribuido === false) return "PERMISO_NO_RETRIBUIDO"; return "PERMISO_RETRIBUIDO"; };
  var NOM = { programa: "GENERICO", codigoEmpresa: "", adjuntar: "NO", codigos: {}, mapa: null };
  activos.forEach(function (t, i) { if (i % 4 !== 3) NOM.codigos[t.id] = p2(10 + i) + "00" + (i + 1); });
  var CLAVES = [["HORAS_EXCESO", "Horas de exceso sobre el horario (no son horas extra salvo que la empresa lo decida)", "HORAS"], ["HORAS_FESTIVO", "Horas trabajadas en festivo", "HORAS"], ["HORAS_NOCTURNAS", "Horas nocturnas (22:00 a 6:00)", "HORAS"], ["HORAS_NO_RETRIBUIDAS", "Horas de ausencias no retribuidas", "HORAS"], ["DIAS_NO_RETRIBUIDOS", "Días de permiso no retribuido", "DIAS"]].concat(Object.keys(CLASES).map(function (c) { return [c, CLASES[c], "DIAS"]; }));
  var mapa = function () { if (!NOM.mapa) NOM.mapa = CLAVES.map(function (k) { return { clave: k[0], descripcion: k[1], programa: "", codigo: k[0] === "HORAS_EXCESO" ? "021" : k[0] === "VACACIONES" ? "" : "", unidad: k[2], activo: true, nota: "Pedir el código a la gestoría" }; }).concat([{ clave: "SAGE_COLUMNAS", descripcion: "Columnas de la plantilla de Sage, en orden", programa: "SAGE", codigo: "EMPRESA,EMPLEADO,ANIO,MES,CONCEPTO,CUANTIA,PRECIO,IMPORTE", unidad: "", activo: true, nota: "" }]); return NOM.mapa; };
  var h2 = function (m) { return Math.round(m / 60 * 100) / 100; };
  function mesAnterior(m) { var d = new RD(+m.slice(0, 4), +m.slice(5, 7) - 2, 1); return d.getFullYear() + "-" + p2(d.getMonth() + 1); }
  function personasNomina(d) {
    var mes = d.mes || mesAnterior(HOY.slice(0, 7)), desde = mes + "-01", hasta = D.finMes(mes);
    return D.visibles(d, true).filter(function (t) { return (!t.fechaAlta || t.fechaAlta <= hasta) && !(t.estado === "BAJA" && t.fechaBaja && t.fechaBaja < desde); }).map(function (t) {
      var x = { teo: 0, trab: 0, ord: 0, exc: 0, fest: 0, libre: 0, ausR: 0, ausN: 0 }, lab = 0, dt = 0, nat = 0;
      for (var k = desde; k <= hasta; k = D.sumarK(k, 1)) {
        var p = D.diaPersona(t.id, k); if (p.fueraContrato) continue; nat++;
        x.teo += p.teoricoMin; x.trab += p.trabajadoMin; if (p.teoricoMin > 0) lab++; if (p.trabajadoMin > 0) dt++;
        if (p.festivo) x.fest += p.trabajadoMin; else if (!p.teoricoMin) x.libre += p.trabajadoMin; else { var obj = Math.max(0, p.teoricoMin - p.cubiertoMin); x.ord += Math.min(p.trabajadoMin, obj); x.exc += Math.max(0, p.trabajadoMin - obj); }
        x.ausR += p.cubiertoMin;
      }
      var porClase = {}, detalle = [];
      D.ausencias.filter(function (a) { return a.trabajadorId === t.id && a.estado === "APROBADA" && a.desde <= hasta && a.hasta >= desde; }).forEach(function (a) {
        var tp = D.tipoAus(a.tipoId), cl = claseDe(tp), d0 = a.desde < desde ? desde : a.desde, d1 = a.hasta > hasta ? hasta : a.hasta, n = 0, l = 0;
        for (var k2 = d0; k2 <= d1; k2 = D.sumarK(k2, 1)) { n++; if (D.diaPersona(t.id, k2).teoricoMin > 0 || dsem(k2) % 6) l++; }
        var c = porClase[cl] = porClase[cl] || { diasNaturales: 0, diasLaborables: 0, horas: 0 }; c.diasNaturales += n; c.diasLaborables += l;
        detalle.push({ trabajadorId: t.id, codigoNomina: NOM.codigos[t.id] || "", nombre: D.nombreDe(t), tipo: tp.nombre, tipoId: a.tipoId, clase: cl, desde: d0, hasta: d1, desdeReal: a.desde, hastaReal: a.hasta, diasNaturales: n, diasLaborables: l, horas: 0, retribuida: tp.retribuido !== false, vieneDeAntes: a.desde < desde, sigueDespues: a.hasta > hasta, claseDeducida: !tp.clase });
      });
      var cerrado = !!D.cierres[mes + "|" + t.id], avisos = [];
      if (!cerrado) avisos.push("Mes abierto"); if (!NOM.codigos[t.id]) avisos.push("Sin código de nómina"); if (detalle.some(function (a) { return a.claseDeducida; })) avisos.push("Tipo de ausencia sin clase (se ha deducido)");
      return { trabajadorId: t.id, codigo: t.codigo || "", codigoNomina: NOM.codigos[t.id] || "", nombre: D.nombreDe(t), dni: t.dni, centroId: t.centroId, centro: D.nombreCentro(t.centroId), departamento: (t.departamentoIds || [t.departamentoId]).map(D.nombreDep).filter(Boolean).join(", "), porcentaje: t.porcentaje, alta: t.fechaAlta >= desde && t.fechaAlta <= hasta ? t.fechaAlta : "", baja: "",
        dias: { naturales: nat, laborables: lab, trabajados: dt, festivosTrabajados: 0 },
        minutos: {}, horas: { teoricas: h2(x.teo), trabajadas: h2(x.trab), ordinarias: h2(x.ord), exceso: h2(x.exc), festivo: h2(x.fest), libre: h2(x.libre), nocturnas: 0, ausRetribuidas: h2(x.ausR), ausNoRetribuidas: h2(x.ausN), saldo: h2(x.trab + x.ausR - x.teo) },
        ausencias: porClase, detalle: detalle, control: { estadoMes: cerrado ? "CERRADO" : "ABIERTO", conformidad: "Pendiente", correcciones: 0 }, avisos: avisos };
    });
  }
  function conceptos(personas) {
    var out = [];
    personas.forEach(function (p) {
      var v = { HORAS_EXCESO: p.horas.exceso, HORAS_FESTIVO: p.horas.festivo };
      Object.keys(p.ausencias).forEach(function (c) { v[c] = p.ausencias[c].diasNaturales; });
      mapa().forEach(function (m) { if (m.clave === "SAGE_COLUMNAS" || !m.activo || !v[m.clave]) return; out.push({ trabajadorId: p.trabajadorId, codigoNomina: p.codigoNomina, nombre: p.nombre, dni: p.dni, centroId: p.centroId, clave: m.clave, descripcion: m.descripcion, unidades: v[m.clave], unidad: m.unidad, codigo: m.codigo }); });
    });
    return out;
  }
  function avisos(personas, cs) {
    var av = [], ab = personas.filter(function (p) { return p.control.estadoMes !== "CERRADO"; }), sc = personas.filter(function (p) { return !p.codigoNomina; }), sin = {};
    if (ab.length) av.push("Mes abierto para " + ab.length + " persona(s): " + ab.map(function (p) { return p.nombre; }).join(", ") + ".");
    if (sc.length) av.push("Sin código de nómina: " + sc.map(function (p) { return p.nombre; }).join(", ") + ".");
    cs.forEach(function (x) { if (!x.codigo) sin[x.clave] = true; });
    if (Object.keys(sin).length) av.push("Conceptos sin código en el mapa (solo salen en el Excel genérico): " + Object.keys(sin).join(", ") + ".");
    if (!NOM.codigoEmpresa) av.push("Falta el código de la empresa en el programa de nóminas.");
    return av;
  }
  var huella = function (s) { var h = 0; for (var i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0; var x = h.toString(16); while (x.length < 64) x += (h = (h * 1103515245 + 12345) >>> 0).toString(16); return x.slice(0, 64); };
  var b64 = function (txt) { return btoa(unescape(encodeURIComponent(txt))); };
  A.adminNominaDatos = function (d) {
    var ps = personasNomina(d), cs = conceptos(ps), mes = d.mes || mesAnterior(HOY.slice(0, 7));
    var r = { mes: mes, programa: NOM.programa, codigoEmpresa: NOM.codigoEmpresa, empresa: D.empresa === "bikephy" ? "BIKE PHILOSOPHY (demostración)" : "Empresa de demostración", cif: "B00000000", personas: ps, conceptos: cs, mapa: mapa(), avisos: avisos(ps, cs), clases: CLASES,
      huella: huella(JSON.stringify(ps)), generado: new RD().toISOString(), por: "administracion@ejemplo.es", abiertos: ps.filter(function (p) { return p.control.estadoMes !== "CERRADO"; }).map(function (p) { return p.nombre; }) };
    if (d.enviar) r.enviadoA = "administracion@ejemplo.es";
    return r;
  };
  A.adminNominaFichero = function (d) {
    var ps = personasNomina(d), cs = conceptos(ps), mes = d.mes || mesAnterior(HOY.slice(0, 7)), f = String(d.formato || "").toUpperCase();
    var r = { mes: mes, formato: f, avisos: avisos(ps, cs), borrador: true };
    if (f === "A3NOM") {
      var faltan = []; if (!/^\d{1,5}$/.test(NOM.codigoEmpresa)) faltan.push("Código de la empresa en a3nom (numérico, hasta 5 cifras): Organización, Gestoría (nóminas).");
      ps.forEach(function (p) { if (!p.codigoNomina) faltan.push(p.nombre + ": falta el código de trabajador de a3nom (hasta 6 caracteres) o no es válido."); });
      if (faltan.length) { r.faltan = faltan; return r; }
      var emp = ("00000" + NOM.codigoEmpresa).slice(-5), lineas = [];
      cs.forEach(function (x) { if (!/^\d{1,3}$/.test(x.codigo)) return; var u = String(Math.round(x.unidades * 100)); lineas.push({ texto: "03" + emp + "00000" + (x.codigoNomina + "      ").slice(0, 6) + D.finMes(mes).replace(/-/g, "") + "001" + ("000" + x.codigo).slice(-3) + "0000000+" + ("000000000" + u).slice(-9) + "+", explicacion: x.nombre + ": concepto " + x.codigo + " (" + x.descripcion + "), " + x.unidades + " " + x.unidad.toLowerCase() }); });
      var txt = lineas.map(function (l) { return l.texto; }).join("\r\n") + "\r\n";
      r.nombre = "a3nom-incidencias-" + mes + ".txt"; r.lineas = lineas; r.base64 = b64(txt); r.mime = "text/plain"; r.huella = huella(txt); r.aviso = "Borrador: pídele a tu gestoría que lo cargue con Simular antes de procesarlo.";
    } else {
      var cols = (mapa().filter(function (m) { return m.clave === "SAGE_COLUMNAS"; })[0].codigo || "").split(",");
      var nombres = { EMPRESA: "Empresa", EMPLEADO: "Empleado", NOMBRE: "Nombre", DNI: "DNI", ANIO: "Año", MES: "Mes", CONCEPTO: "Concepto", DESCRIPCION: "Descripción", CUANTIA: "Cuantía", PRECIO: "Precio", IMPORTE: "Importe" };
      var filas = cs.filter(function (x) { return x.codigo; }).map(function (x) { return cols.map(function (c) { return { EMPRESA: NOM.codigoEmpresa, EMPLEADO: x.codigoNomina, NOMBRE: x.nombre, DNI: x.dni, ANIO: mes.slice(0, 4), MES: +mes.slice(5, 7), CONCEPTO: x.codigo, DESCRIPCION: x.descripcion, CUANTIA: x.unidades, PRECIO: "", IMPORTE: "" }[c]; }); });
      r.nombre = "sage-incidencias-" + mes + ".xlsx"; r.conceptos = { columnas: cols.map(function (c) { return nombres[c] || c; }), claves: cols, filas: filas }; r.ausenciasSage = { columnas: ["Empresa", "Empleado", "Tipo", "Fecha de inicio", "Fecha de fin", "Cuantía"], filas: [] };
      r.aviso = "Plantilla para copiar en la que genere Sage: confirma las columnas con la gestoría."; r.huella = huella(JSON.stringify(filas)); r.base64 = b64("demo"); r.mime = "text/csv";
    }
    if (d.enviar) { r.enviadoA = "administracion@ejemplo.es"; delete r.base64; }
    return r;
  };
  A.adminNominaMapa = function () {
    return { programa: NOM.programa, codigoEmpresa: NOM.codigoEmpresa, adjuntarEnGestoria: NOM.adjuntar, mapa: mapa(), clases: CLASES,
      tipos: D.org.tiposAusencia.map(function (t) { return { id: t.id, nombre: t.nombre, clase: claseDe(t), claseGuardada: t.clase || "", codigoNomina: t.codigoNomina || "", activo: t.activo }; }),
      centros: ((D.org && D.org.centros) || []).map(function (c) { return { id: c.id, nombre: c.nombre, codigo: (NOM.centros || {})[c.id] || "" }; }),
      personas: activos.map(function (t) { return { id: t.id, nombre: D.nombreDe(t), centroId: t.centroId, codigoNomina: NOM.codigos[t.id] || "" }; }) };
  };
  A.adminGuardarNominaMapa = function (d) {
    if (d.programa) NOM.programa = d.programa; if (d.codigoEmpresa !== undefined) NOM.codigoEmpresa = String(d.codigoEmpresa || ""); if (d.adjuntarEnGestoria !== undefined) NOM.adjuntar = d.adjuntarEnGestoria ? "SI" : "NO";
    (d.mapa || []).forEach(function (x) { if (/^CENTRO:/.test(x.clave)) { NOM.centros = NOM.centros || {}; NOM.centros[x.clave.slice(7)] = x.codigo || ""; return; } var m = mapa().filter(function (y) { return y.clave === x.clave; })[0]; if (m) { m.codigo = x.codigo || ""; if (x.unidad) m.unidad = x.unidad; m.activo = x.activo !== false; } });
    return { guardados: (d.mapa || []).length };
  };
  A.adminCodigoNomina = function (d) { NOM.codigos[d.trabajadorId] = String(d.codigo || ""); return {}; };

  // ---------- Alta de clientes ----------
  var EMPRESAS = [
    { codigo: "talleres-ejemplo", nombre: "Talleres Ejemplo", razonSocial: "TALLERES EJEMPLO S.L.", cif: "B00000000", plan: "COMPLETO", estado: "ENTREGADA", paso: 10, activa: true, creada: "2026-11-02T10:00:00Z", preparada: true, adminEmail: "gerencia@talleres-ejemplo.ejemplo.es", contratoFirmado: true, encargoFirmado: true, consumoSegundos: 312, personas: 14, ultimoAccesoAdmin: new RD().toISOString() },
    { codigo: "ciclos-norte", nombre: "Ciclos Norte", razonSocial: "CICLOS NORTE DEMO S.L.", cif: "B00000000", plan: "MODULOS:FICHAJE", estado: "EN_CONFIGURACION", paso: 5, activa: true, creada: new RD().toISOString(), preparada: true, adminEmail: "direccion@ciclos-norte.ejemplo.es", contratoFirmado: false, encargoFirmado: false, consumoSegundos: 41, personas: 0, ultimoAccesoAdmin: "" },
    // 2.6.0: altas por autoservicio (datos inventados)
    { codigo: "bicis-del-sur", nombre: "Bicis del Sur", razonSocial: "BICIS DEL SUR DEMO S.L.", cif: "B00000000", plan: "COMPLETO", estado: "PENDIENTE_REVISION", paso: 0, activa: false, creada: new Date().toISOString(), preparada: false, adminEmail: "gerencia@bicis-sur.ejemplo.es", consumoSegundos: 0, personas: null, ultimoAccesoAdmin: "", autoservicio: true, enviada: new Date().toISOString(), contacto: "gerencia@bicis-sur.ejemplo.es" },
    { codigo: "ruedas-centro", nombre: "Ruedas Centro", razonSocial: "", cif: "", plan: "MODULOS:FICHAJE", estado: "INVITADA", paso: 0, activa: false, creada: new Date().toISOString(), preparada: false, adminEmail: "hola@ruedas-centro.ejemplo.es", consumoSegundos: 0, personas: null, ultimoAccesoAdmin: "", autoservicio: true, invitacionCaduca: new Date(Date.now() + 26 * 864e5).toISOString(), contacto: "hola@ruedas-centro.ejemplo.es" }
  ];
  var SOLICITUDES = {
    "bicis-del-sur": { secciones: {
      servicio: { plan: "MODULOS:FICHAJE,FIRMAS" },
      empresa: { razonSocial: "BICIS DEL SUR DEMO S.L.", cif: "B00000000", direccion: "Avenida Inventada 12, 41000 Villaejemplo", telefono: "600 000 000", web: "https://bicis-sur.ejemplo.es", emailDatos: "datos@bicis-sur.ejemplo.es", dpd: "" },
      administracion: { representante: { nombre: "Lucía Ejemplo Ficticia", dni: "00000000T", cargo: "Administradora única", email: "gerencia@bicis-sur.ejemplo.es" }, adminsEmails: "gerencia@bicis-sur.ejemplo.es, oficina@bicis-sur.ejemplo.es", avisosPersonalEmails: "oficina@bicis-sur.ejemplo.es", gestoria: "Asesoría Inventada", gestoriaEmail: "asesoria@ejemplo.es" },
      marca: { nombre: "Bicis del Sur", color: "#0B7A5C", colorOscuro: "#095F48", logo: "" },
      centros: { ubicacion: "SI", lista: [{ nombre: "Tienda Villaejemplo", direccion: "Avenida Inventada 12", localidad: "Villaejemplo", provincia: "Sevilla", festivos: [{ fecha: "2027-09-08", descripcion: "Feria local" }, { fecha: "2027-05-15", descripcion: "San Isidro" }] }, { nombre: "Taller", direccion: "Polígono Ficticio 3", localidad: "Villaejemplo", provincia: "Sevilla", festivos: [] }] },
      horario: { plantilla: "COMERCIO" },
      documentos: { ids: ["REGISTRO_JORNADA", "POLITICA_DATOS", "CONFIDENCIALIDAD"] } },
      contratos: { fecha: new Date().toISOString(), firmante: "Lucía Ejemplo Ficticia · Administradora única", email: "gerencia@bicis-sur.ejemplo.es", borrador: true, ip: "192.0.2.10", documentos: [{ titulo: "Contrato de servicio", url: "#", hash: "3f5a9c0e1b2d4f6a8c0e1b2d4f6a8c0e" }, { titulo: "Contrato de encargo del tratamiento de datos", url: "#", hash: "9b1d3f5a7c9e1b3d5f7a9c1e3b5d7f9a" }] } },
    "ruedas-centro": { secciones: { empresa: { razonSocial: "RUEDAS CENTRO DEMO S.L.", cif: "B00000000", direccion: "Calle Ficticia 4, Villaejemplo", emailDatos: "hola@ruedas-centro.ejemplo.es" } }, contratos: null }
  };
  var CENTROS_SUPER = { "talleres-ejemplo": [{ id: "C1", nombre: "Taller principal", localidad: "Villaejemplo", festivos: "Nacional", latitud: 37.1, longitud: -5.9, radioM: 250, activo: true }], "ciclos-norte": [] };
  var MANUALES = {};
  var cap = function () { return { minutosHoy: 6.2, limiteMin: 90, porcentaje: 7, aviso: false, correosRestantes: 86, porEmpresa: {}, maxEmpresas: 10 }; };
  var emp = function (c) { var e = EMPRESAS.filter(function (x) { return x.codigo === c; })[0]; if (!e) throw new Error("No existe un cliente con ese código."); return e; };
  var paso = function (e, n, est) { e.paso = Math.max(e.paso || 0, n); if (est && e.estado !== "ENTREGADA") e.estado = est; };
  A.superEstado = function () { return { super: /[?&]clientes=1(&|$)/.test(location.search), email: "administracion@ejemplo.es", capacidad: cap() }; };
  A.superEmpresas = function () { return { empresas: EMPRESAS, capacidad: cap(), planes: ["BASICO", "COMPLETO", "A_MEDIDA"] }; };
  A.superInvitacionCrear = function (d) {
    var x = d.invitacion || {};
    if (!/^[a-z0-9-]{2,30}$/.test(x.codigo || "") || ["principal", "demo", "pruebas", "admin"].indexOf(x.codigo) >= 0) throw new Error("Ese código no es válido o está reservado.");
    if (EMPRESAS.some(function (e) { return e.codigo === x.codigo; })) throw new Error("Ya existe un cliente con ese código.");
    var caduca = new Date(Date.now() + 30 * 864e5).toISOString();
    EMPRESAS.push({ codigo: x.codigo, nombre: x.nombre, razonSocial: "", cif: "", plan: x.plan, estado: "INVITADA", paso: 0, activa: false, creada: new Date().toISOString(), preparada: false, adminEmail: x.email, consumoSegundos: 0, personas: null, ultimoAccesoAdmin: "", autoservicio: true, invitacionCaduca: caduca, contacto: x.email });
    SOLICITUDES[x.codigo] = { secciones: {}, contratos: null };
    return { codigo: x.codigo, estado: "INVITADA", enlace: "https://ejemplo.es/alta.html?t=enlace-de-demostracion", caduca: caduca };
  };
  A.superInvitacionRenovar = function (d) { var e = emp(d.codigo); e.invitacionCaduca = new Date(Date.now() + 30 * 864e5).toISOString(); return { enlace: "https://ejemplo.es/alta.html?t=enlace-nuevo-de-demostracion", caduca: e.invitacionCaduca }; };
  A.superSolicitud = function (d) {
    var e = emp(d.codigo), sol = SOLICITUDES[e.codigo] || { secciones: {}, contratos: null };
    return { empresa: e, solicitud: { secciones: sol.secciones, contratos: sol.contratos, devolucion: e.devolucion || null, enviada: e.enviada || "" },
      catalogo: [{ id: "REGISTRO_JORNADA", titulo: "Información sobre el registro de jornada" }, { id: "POLITICA_DATOS", titulo: "Información sobre protección de datos" }, { id: "CONFIDENCIALIDAD", titulo: "Compromiso de confidencialidad" }] };
  };
  A.superSolicitudDevolver = function (d) { var e = emp(d.codigo); e.estado = "INVITADA"; e.devolucion = { motivo: d.motivo, fecha: new Date().toISOString() }; e.invitacionCaduca = new Date(Date.now() + 14 * 864e5).toISOString(); (SOLICITUDES[e.codigo] || {}).contratos = null; return { estado: "INVITADA" }; };
  A.superSolicitudAprobar = function (d) {
    var e = emp(d.codigo), sol = SOLICITUDES[e.codigo];
    if (d.fase === "empresa") { e.preparada = true; e.activa = true; e.personas = 0; e.razonSocial = sol.secciones.empresa.razonSocial; e.estado = "EN_CONFIGURACION"; e.paso = 3; return { fase: "empresa", siguiente: "organizacion" }; }
    CENTROS_SUPER[e.codigo] = sol.secciones.centros.lista.map(function (c, i) { return { id: "C" + (i + 1), nombre: c.nombre, localidad: c.localidad, festivos: "Nacional" + (c.festivos.length ? ", " + c.localidad : ""), latitud: 37.1 + i / 100, longitud: -5.9, radioM: 250, activo: true }; });
    e.paso = 8; return { fase: "organizacion", avisos: [], contratosBorrador: true };
  };
  A.superEmpresaPlan = function (x) { const e = EMPRESAS.find(y => y.codigo === x.codigo); e.plan = x.plan; return { codigo: e.codigo, plan: x.plan, texto: window.Portal.textoPlan(x.plan) }; };
  A.superEmpresaCrear = function (d) {
    var x = d.datosEmpresa || {};
    if (!/^[a-z0-9-]{2,30}$/.test(x.codigo || "") || ["principal", "demo", "pruebas", "admin"].indexOf(x.codigo) >= 0) throw new Error("Ese código no es válido o está reservado.");
    if (EMPRESAS.some(function (e) { return e.codigo === x.codigo; })) throw new Error("Ya existe un cliente con ese código.");
    if (EMPRESAS.length >= 10) throw new Error("Se ha alcanzado el máximo de 10 clientes de esta instalación.");
    EMPRESAS.push({ codigo: x.codigo, nombre: x.nombre, razonSocial: x.razonSocial, cif: String(x.cif).toUpperCase(), plan: x.plan, estado: "BORRADOR", paso: 1, activa: false, creada: new RD().toISOString(), preparada: false, adminEmail: x.adminEmail, consumoSegundos: 0, personas: null, ultimoAccesoAdmin: "" });
    CENTROS_SUPER[x.codigo] = [];
    return { codigo: x.codigo, estado: "BORRADOR" };
  };
  A.superEmpresaPreparar = function (d) { var e = emp(d.codigo); e.preparada = true; e.activa = true; e.personas = 0; paso(e, 2, e.estado === "BORRADOR" ? "PREPARADA" : null); return { codigo: e.codigo, hojaId: "hoja-demo", estado: e.estado }; };
  A.superEmpresaConfig = function (d) { var e = emp(d.codigo); paso(e, 3, "EN_CONFIGURACION"); var ok = [], ig = []; Object.keys(d.config || {}).forEach(function (k) { (/^(envioGestoria)$/.test(k) ? ig : ok).push(k); }); return { guardadas: ok, ignoradas: ig }; };
  A.superEmpresaMarca = function (d) { var e = emp(d.codigo); paso(e, 4, "EN_CONFIGURACION"); return { contraste: 5.1 }; };
  A.superEmpresaCentro = function (d) {
    var e = emp(d.codigo), l = CENTROS_SUPER[e.codigo] = CENTROS_SUPER[e.codigo] || [];
    if (d.listar) return { centros: l, geolocalizacion: "SI" };
    if (d.localizar) return { geo: { latitud: 37.389, longitud: -5.984, direccion: [d.centro.direccion, d.centro.localidad].filter(Boolean).join(", ") || "Dirección de ejemplo", aproximado: true } };
    if (!d.centro || !d.centro.nombre) throw new Error("Escribe el nombre del centro.");
    l.push({ id: D.id("C"), nombre: d.centro.nombre, localidad: d.centro.localidad, festivos: d.centro.festivos, latitud: d.centro.latitud, longitud: d.centro.longitud, radioM: d.centro.radioM || 250, activo: true });
    paso(e, 5, "EN_CONFIGURACION"); return { id: l[l.length - 1].id, centros: l };
  };
  A.superEmpresaHorario = function (d) { var e = emp(d.codigo); paso(e, 6, "EN_CONFIGURACION"); return { id: D.id("H") }; };
  A.superEmpresaFestivos = function (d) {
    var e = emp(d.codigo);
    var filas = String(d.texto || "").split(/\r?\n/).map(function (l) { return l.trim(); }).filter(Boolean).map(function (l, i) { var p = l.split(";"), f = p[0].trim(), m = f.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/); if (m) f = m[3] + "-" + p2(m[2]) + "-" + p2(m[1]); return { linea: i + 1, fecha: f, descripcion: (p[1] || "Festivo").trim(), error: /^\d{4}-\d{2}-\d{2}$/.test(f) ? "" : "Fecha no válida (usa AAAA-MM-DD o DD/MM/AAAA)" }; });
    var r = { filas: filas, calendarios: { Nacional: { total: 12, anioActual: 0 } }, anioActual: String(new RD().getFullYear()), hayAnioActual: false };
    if (!d.vistaPrevia && filas.length) { r.guardados = filas.filter(function (f) { return !f.error; }).length; filas.forEach(function (f) { if (!f.error) f.guardado = true; }); r.calendarios[d.calendario] = { total: r.guardados, anioActual: r.guardados }; r.hayAnioActual = true; paso(e, 7, "EN_CONFIGURACION"); }
    return r;
  };
  A.superEmpresaDocumentos = function (d) {
    var e = emp(d.codigo);
    if (d.ids === undefined) return { catalogo: [["REGISTRO_JORNADA", "Información sobre el registro de jornada", true], ["POLITICA_DATOS", "Información sobre protección de datos", true], ["FICHA_PRL", "Entrega de información sobre los riesgos del puesto de trabajo", true], ["MODELO_145", "Modelo 145. Comunicación de datos al pagador (IRPF)", true], ["CONSENTIMIENTO_IMAGEN", "Consentimiento para el uso de la imagen", false], ["DATOS_ALTA", "Datos para el alta", false]].map(function (x) { return { id: x[0], titulo: x[1], obligatorio: x[2] }; }), activos: "" };
    paso(e, 8, "EN_CONFIGURACION"); return { activos: d.ids };
  };
  A.superImportarTrabajadores = function (d) {
    var e = emp(d.codigo), vistos = {}, res = (d.filas || []).map(function (f) { if (vistos[f.dni]) return { fila: f.fila, ok: false, error: "Ya existe un trabajador con ese DNI." }; vistos[f.dni] = 1; return { fila: f.fila, ok: true, id: D.id("T") }; });
    e.personas = (e.personas || 0) + res.filter(function (r) { return r.ok; }).length; paso(e, 9, "EN_CONFIGURACION");
    return { resultados: res, creadas: res.filter(function (r) { return r.ok; }).length };
  };
  A.superEmpresaComprobar = function (d) {
    var e = emp(d.codigo), m = MANUALES[e.codigo] = MANUALES[e.codigo] || { contrato: e.contratoFirmado, encargo: e.encargoFirmado, avisoPlantilla: e.estado === "ENTREGADA", adminEntro: e.estado === "ENTREGADA", pruebaFichaje: e.estado === "ENTREGADA", gestoriaManual: e.estado === "ENTREGADA" };
    if (d.manuales) Object.keys(d.manuales).forEach(function (k) { m[k] = !!d.manuales[k]; });
    e.contratoFirmado = !!m.contrato; e.encargoFirmado = !!m.encargo; paso(e, 10, null);
    var c = CENTROS_SUPER[e.codigo] || [];
    var auto = [["hoja", "Hoja y carpeta creadas", e.preparada], ["config", "Configuración sin datos de otra empresa", true], ["admin", "Al menos un administrador con correo válido", true], ["firmante", "Firmante completo (nombre, DNI, cargo y correo)", e.paso >= 3],
      ["centros", "Al menos un centro", c.length > 0, c.length + " centro(s)"], ["coordenadas", "Coordenadas de los centros (si se pide ubicación al fichar)", c.every(function (x) { return x.latitud !== "" && x.latitud !== undefined; })], ["horario", "Horario por defecto elegido", e.paso >= 6],
      ["festivos", "Festivos del año en curso cargados", e.paso >= 7], ["personas", "Personas importadas", (e.personas || 0) > 0, String(e.personas || 0)], ["codigos", "Códigos de fichaje asignados", (e.personas || 0) > 0], ["marca", "Marca con contraste suficiente", true, "Contraste 5,1 a 1"],
      ["disparadores", "Disparadores instalados", true], ["consumo", "Consumo del día por debajo del 60 %", true, "6,2 de 90 minutos"]].map(function (x) { return { id: x[0], texto: x[1], ok: !!x[2], auto: true, detalle: x[3] || "" }; });
    var man = [["contrato", "Contrato de servicio firmado"], ["encargo", "Contrato de encargo del tratamiento firmado"], ["avisoPlantilla", "El cliente ha informado a su plantilla (y a su representación, si la hay) del registro de jornada y, si aplica, de la ubicación"], ["adminEntro", "El administrador del cliente ha entrado con su código"], ["pruebaFichaje", "Prueba de fichaje hecha con una persona de prueba"], ["gestoriaManual", "El cliente sabe que los envíos a su gestoría son manuales"]].map(function (x) { return { id: x[0], texto: x[1], ok: !!m[x[0]], auto: false }; });
    var base = "https://ejemplo.es/portal/";
    return { comprobaciones: auto.concat(man), enlaces: e.preparada ? { index: base + "index.html?empresa=" + e.codigo, panel: base + "panel.html?empresa=" + e.codigo, jornada: base + "jornada.html?empresa=" + e.codigo, tableta: base + "tableta.html?empresa=" + e.codigo } : null, empresa: e };
  };
  A.superEmpresaExportar = function (d) { return { nombre: "registro-jornada-" + d.codigo + ".csv", csv: "Registro de jornada (demostración)\r\n", huella: "0".repeat(64), fichajes: 0 }; };
  A.superEmpresaEstado = function (d) {
    var e = emp(d.codigo), a = String(d.accion || "").toUpperCase();
    if (a === "SUSPENDER") { if (String(d.motivo || "").trim().length < 5) throw new Error("Explica el motivo de la suspensión."); e.activa = false; e.estado = "SUSPENDIDA"; }
    else if (a === "REACTIVAR") { e.activa = true; e.estado = e.contratoFirmado && e.encargoFirmado ? "ENTREGADA" : "EN_CONFIGURACION"; }
    else if (a === "ENTREGAR") { if (!e.contratoFirmado || !e.encargoFirmado) throw new Error("Antes de entregar, marca como firmados el contrato de servicio y el de encargo del tratamiento."); e.estado = "ENTREGADA"; e.activa = true; }
    return { empresa: e };
  };
})();
