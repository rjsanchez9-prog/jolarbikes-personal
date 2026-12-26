/* Tareas en la demostración, con datos inventados. Con &como=tienda se ve lo que ve quien lleva una sola tienda. */
(function () {
  "use strict";
  var D = window.DEMO_24; if (!D) return;
  var A = D.A, corto = /[?&]como=tienda/.test(location.search), CEN = (D.org.centros[1] || D.org.centros[0]).id, login = A.adminLogin, resumen = A.adminResumen, presencia = A.adminPresencia;
  var act = D.trabajadores.filter(function (t) { return t.estado === "ACTIVO"; }), mios = function () { return corto ? act.filter(function (t) { return t.centroId === CEN; }) : act; };
  A.adminLogin = function (d) { var r = login(d); r.tareas = true; if (corto) { r.ambito = { global: false, centros: [CEN], departamentos: [] }; r.tienda = false; r.email = "responsable.taller@ejemplo.es"; } return r; };
  if (corto) {
    A.adminResumen = function (d) { var r = Object.assign({}, resumen(d)); r.trabajadores = mios(); r.pendientesEmpresa = []; r.alertas = []; r.enlaces = []; return r; };
    A.adminPresencia = function (d) { return presencia(Object.assign({}, d, { centroId: CEN })); };
  }
  var hora = function (n, h) { return D.iso(D.sumarK(D.HOY, n), h); }, pon = function (l, vistos, hechos, nota) { return l.map(function (t, i) { return { id: t.id, nombre: D.nombreDe(t), visto: i < vistos ? hora(-1, "10:0" + i % 10) : "", hecho: i < hechos ? hora(0, "09:1" + i % 10) : "", nota: i === 0 && hechos ? nota || "" : "" }; }); };
  var eq = act.filter(function (t) { return t.centroId === CEN; }), uno = eq.slice(0, 1), T = [
    { id: "dt-1", titulo: "Leer el horario de Reyes", texto: "Está en el tablón y en vuestro correo. Decidme si algún día no os cuadra.", para: "Toda la empresa", limite: D.sumarK(D.HOY, 2), urgente: false, bastaUna: false, por: "Administración", creado: hora(-1, "09:30"), g: 1, personas: pon(act.filter(function (t) { return t.centroId !== CEN; }).concat(eq), 2, 1, "Leído, me cuadra") },
    { id: "dt-2", titulo: "Revisar los extintores", texto: "Mirad la fecha de la etiqueta y mandadme la que esté caducada.", para: D.nombreCentro(CEN), limite: D.sumarK(D.HOY, -1), urgente: true, bastaUna: true, por: "Responsable de tienda", creado: hora(-3, "12:00"), personas: pon(eq, 1, 0) },
    { id: "dt-3", titulo: "Ordenar el escaparate", texto: "", para: D.nombreDe(uno[0] || act[0]), limite: "", urgente: false, bastaUna: false, por: "Responsable de tienda", creado: hora(-2, "17:00"), personas: pon(uno.length ? uno : act.slice(0, 1), 1, 1, "Hecho antes de abrir") }];
  var es = function (x) { var h = x.personas.filter(function (p) { return p.hecho; }).length; return x.bastaUna ? h > 0 : h === x.personas.length; };
  A.adminTareas = function () {
    var ids = mios().map(function (t) { return t.id; }), l = T.map(function (x) { var y = Object.assign({}, x); y.personas = x.personas.filter(function (p) { return ids.indexOf(p.id) >= 0; }); y.hecha = es(y); y.tarde = !y.hecha && !!y.limite && y.limite < D.HOY; y.mia = !corto || !x.g; return y; }).filter(function (x) { return x.personas.length; });
    return { hoy: D.HOY, abiertas: l.filter(function (x) { return !x.hecha; }).sort(function (a, b) { return b.tarde - a.tarde; }), hechas: l.filter(function (x) { return x.hecha; }) };
  };
  A.adminCrearTarea = function (d) {
    var p = d.para, l = mios().filter(function (t) { return p.tipo === "TODOS" || (p.tipo === "CENTRO" ? t.centroId === p.id : p.tipo === "DEPARTAMENTO" ? (t.departamentoIds || [t.departamentoId]).indexOf(p.id) >= 0 : p.ids.indexOf(t.id) >= 0); }); if (!l.length) throw new Error("No hay ninguna persona activa ahí.");
    T.unshift({ id: d.id, titulo: d.titulo, texto: d.texto, para: p.tipo === "TODOS" ? (corto ? "Todo mi equipo" : "Toda la empresa") : p.tipo === "CENTRO" ? D.nombreCentro(p.id) : p.tipo === "DEPARTAMENTO" ? D.nombreDep(p.id) : l.length > 3 ? l.length + " personas" : l.map(D.nombreDe).join(", "), limite: d.limite, urgente: d.urgente, bastaUna: d.bastaUna && l.length > 1, por: corto ? "Responsable de tienda" : "Administración", creado: new Date().toISOString(), personas: pon(l, 0, 0) });
    return { personas: l.length, moviles: l.length };
  };
  A.adminRetirarTarea = function (d) { T = T.filter(function (x) { return x.id !== d.id; }); return {}; };
  A.adminRecordarTarea = function () { return { moviles: 1 }; };
})();
