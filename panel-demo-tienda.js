/* La tienda dentro de la demostración del panel. Usa los mismos datos inventados que tienda.html?demo=1. */
(function () {
  "use strict";
  var D = window.DEMO_24, R = window.TiendaReglas; if (!D || !R || !window.TiendaDemo) return;
  var A = D.A, T = null, login = A.adminLogin, disp = [{ id: "TD1", nombre: "Mostrador", uso: D.HOY + "T09:05:00Z" }, { id: "TD2", nombre: "Tableta del taller", uso: D.HOY + "T09:40:00Z" }], con = {};
  var tienda = function () { return T = T || window.TiendaDemo(R); };
  A.adminLogin = function (d) { var r = login(d); r.tienda = !r.ambito || r.ambito.global !== false; return r; };
  A.adminTiendaResumen = function (d) {
    var t = tienda(), r = R.resumenAdmin(t.estado, D.HOY, d.mes); r.faltas = t.faltas; r.web = true; r.sinTaller = [];
    r.carga.forEach(function (x) { x.falta = R.faltan(t.faltas, x.dia); if (x.cerradas < x.horas && R.sinTaller(t.estado, t.faltas, x.dia)) r.sinTaller.push(x.dia); });
    return r;
  };
  A.adminTiendaEquipo = function () {
    return { personas: D.trabajadores.filter(function (t) { return t.estado === "ACTIVO"; }).map(function (t, i) { if (con[t.id] === undefined) con[t.id] = i < 3; return { id: t.id, nombre: D.nombreDe(t), activo: con[t.id], pin: t.tienePin !== false }; }), dispositivos: disp };
  };
  A.adminTiendaAcceso = function (d) { con[d.trabajadorId] = !!d.activo; return {}; };
  A.adminTiendaDispositivo = function (d) { if (!String(d.nombre || "").trim()) throw new Error("Pon un nombre al dispositivo, por ejemplo «Mostrador»."); disp.push({ id: "TD" + (disp.length + 5), nombre: d.nombre, uso: "" }); return { url: "https://ejemplo.es/portal/tienda.html#activar=enlace-de-la-demostracion" }; };
  A.adminTiendaCarga = function (d) { return { clientes: (d.clientes || []).length, fichas: (d.fichas || []).length, yaEstaban: 0, errores: [], parecidos: [] }; };
  A.adminTiendaWhatsapp = function (d) { disp.forEach(function (x) { x.whats = x.id === d.id; }); return {}; };
  A.adminTiendaQuitarDispositivo = function (d) { disp = disp.filter(function (x) { return x.id !== d.id; }); return {}; };
})();
