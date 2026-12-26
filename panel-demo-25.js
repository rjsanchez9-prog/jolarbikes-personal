/* 2.5.0 · Respuestas de demostración para los documentos tipo de la empresa y para elegir a quién se pide
   cada documento. Funciona con las dos demos (?demo=1 y ?demo=bikephy) a partir de window.DEMO_24.
   Todos los datos son inventados. */
(function () {
  "use strict";
  var D = window.DEMO_24; if (!D || !D.catalogo) return;
  var A = D.A, RD = D.RD, cat = D.catalogo;
  var PDF = "JVBERi0xLjQKMSAwIG9iago8PCAvVHlwZSAvQ2F0YWxvZyAvUGFnZXMgMiAwIFIgPj4KZW5kb2JqCjIgMCBvYmoKPDwgL1R5cGUgL1BhZ2VzIC9LaWRzIFszIDAgUl0gL0NvdW50IDEgPj4KZW5kb2JqCjMgMCBvYmoKPDwgL1R5cGUgL1BhZ2UgL1BhcmVudCAyIDAgUiAvTWVkaWFCb3ggWzAgMCA1OTUgODQyXSAvQ29udGVudHMgNCAwIFIgL1Jlc291cmNlcyA8PCAvRm9udCA8PCAvRjEgNSAwIFIgPj4gPj4gPj4KZW5kb2JqCjQgMCBvYmoKPDwgL0xlbmd0aCAxNTIgPj4Kc3RyZWFtCkJUIC9GMSAxOCBUZiA3MiA3NjAgVGQgKERvY3VtZW50byBkZSBkZW1vc3RyYWNpb24pIFRqIDAgLTI4IFRkIC9GMSAxMSBUZiAoRGF0b3MgaW52ZW50YWRvcy4gRW4gZWwgcG9ydGFsIHJlYWwgYXF1aSB2YSBlbCBQREYgcXVlIHN1YmUgbGEgZW1wcmVzYS4pIFRqIEVUCmVuZHN0cmVhbQplbmRvYmoKNSAwIG9iago8PCAvVHlwZSAvRm9udCAvU3VidHlwZSAvVHlwZTEgL0Jhc2VGb250IC9IZWx2ZXRpY2EgPj4KZW5kb2JqCnhyZWYKMCA2CjAwMDAwMDAwMDAgNjU1MzUgZiAKMDAwMDAwMDAwOSAwMDAwMCBuIAowMDAwMDAwMDU4IDAwMDAwIG4gCjAwMDAwMDAxMTUgMDAwMDAgbiAKMDAwMDAwMDI0MSAwMDAwMCBuIAowMDAwMDAwNDQ0IDAwMDAwIG4gCnRyYWlsZXIKPDwgL1NpemUgNiAvUm9vdCAxIDAgUiA+PgpzdGFydHhyZWYKNTE0CiUlRU9GCg==";
  var nid = 1;
  var propios = [], alcances = {};
  var nuevoProp = function (titulo, corto, ob, emp, vig, alta) {
    var d = { id: "DE_DEMO" + (nid++), titulo: titulo, corto: corto || titulo.slice(0, 14), version: "1", obligatorio: !!ob, firmaEmpresa: !!emp, repetible: false, vigenciaMeses: Number(vig) || 0, paqueteAlta: !!alta, tipo: "archivo", propio: true, activo: true, nombreArchivo: "documento-demo.pdf", tamano: 697, actualizado: new RD().toISOString() };
    propios.push(d); cat.splice(cat.length - 1, 0, d);
    D.trabajadores.forEach(function (t) { if (!t.docs) return; t.docs[d.id] = { estado: d.obligatorio ? "FALTA" : "NO_APLICA" }; });
    return d;
  };
  // Un documento tipo de ejemplo, firmado por casi toda la plantilla.
  var ej = nuevoProp("Protocolo para la prevención del acoso laboral", "Acoso", true, false, 0, true);
  D.trabajadores.forEach(function (t, i) { if (t.docs && t.estado === "ACTIVO" && i % 4 !== 1) t.docs[ej.id] = { estado: "OK", fecha: "2027-01-12T10:00:00Z" }; });
  // Los EPIs solo al taller (si la demo tiene un departamento de taller).
  var taller = (D.org.departamentos || []).filter(function (x) { return /taller/i.test(x.nombre); })[0];
  if (taller) alcances.EPIS = { todos: false, centros: [], departamentos: [taller.id], personas: [], excluidas: [] };

  var base = function (a) { return a || { todos: true, centros: [], departamentos: [], personas: [], excluidas: [] }; };
  var aplica = function (a, t) {
    if (!a) return true;
    if (a.excluidas.indexOf(t.id) >= 0) return false;
    if (a.todos || a.personas.indexOf(t.id) >= 0) return true;
    return a.centros.indexOf(t.centroId) >= 0 || (t.departamentoIds || [t.departamentoId]).some(function (x) { return a.departamentos.indexOf(x) >= 0; });
  };
  var estados = function (t) {
    if (!t.docs) return t.docs;
    Object.keys(t.docs).forEach(function (k) {
      var e = t.docs[k], d = cat.filter(function (c) { return c.id === k; })[0]; if (!d) return;
      if (!t._base) t._base = {};
      if (!t._base[k]) t._base[k] = { estado: e.estado, fecha: e.fecha };
      var b = t._base[k];
      if (aplica(alcances[k], t)) t.docs[k] = { estado: b.estado, fecha: b.fecha };
      else t.docs[k] = { estado: ["FALTA", "CADUCADO", "VERSION_ANTIGUA", "NO_APLICA"].indexOf(b.estado) >= 0 ? "NO_APLICA" : b.estado, fecha: b.fecha, noCorresponde: true };
    });
    return t.docs;
  };
  var catalogoPub = function () { cat.forEach(function (d) { if (d.id !== "ARCHIVO") d.alcance = base(alcances[d.id]); }); return cat.filter(function (d) { return !d.propio || d.activo; }); };
  catalogoPub();
  var publico = function (d) { return { id: d.id, titulo: d.titulo, corto: d.corto, version: d.version, obligatorio: d.obligatorio, firmaEmpresa: d.firmaEmpresa, vigenciaMeses: d.vigenciaMeses, paqueteAlta: d.paqueteAlta, activo: d.activo, nombreArchivo: d.nombreArchivo, tamano: d.tamano, actualizado: d.actualizado }; };
  var opciones = function (d, x) {
    var t = String(x.titulo || "").trim(); if (t.length < 3) throw new Error("Pon un título al documento (mínimo 3 letras).");
    d.titulo = t; d.corto = String(x.corto || "").trim().slice(0, 14) || t.slice(0, 14); d.obligatorio = !!x.obligatorio; d.firmaEmpresa = !!x.firmaEmpresa; d.paqueteAlta = !!x.paqueteAlta; d.vigenciaMeses = Number(x.vigenciaMeses) || 0; d.actualizado = new RD().toISOString();
  };
  var porId = function (id) { return propios.filter(function (d) { return d.id === id; })[0]; };

  var resumen = A.adminResumen;
  A.adminResumen = function (d) { var r = resumen(d); (r.trabajadores || []).forEach(estados); r.catalogo = catalogoPub(); return r; };
  A.adminDocsEmpresa = function () { var al = {}; catalogoPub().forEach(function (d) { if (d.id !== "ARCHIVO") al[d.id] = base(alcances[d.id]); }); return { documentos: propios.map(publico), alcances: al }; };
  A.adminCrearDocEmpresa = function (x) {
    if (!x.archivo || !x.archivo.base64) throw new Error("Adjunta el PDF del documento.");
    var d = nuevoProp(String(x.titulo || "x"), x.corto, x.obligatorio, x.firmaEmpresa, x.vigenciaMeses, x.paqueteAlta); opciones(d, x);
    d.nombreArchivo = x.archivo.nombre || "documento.pdf"; d._pdf = x.archivo.base64;
    D.trabajadores.forEach(function (t) { if (t.docs) { t.docs[d.id] = { estado: d.obligatorio ? "FALTA" : "NO_APLICA" }; if (t._base) delete t._base[d.id]; } });
    return { documento: publico(d) };
  };
  A.adminEditarDocEmpresa = function (x) {
    var d = porId(x.id); if (!d) throw new Error("Documento desconocido.");
    opciones(d, x);
    var nueva = !!(x.archivo && x.archivo.base64);
    if (nueva) {
      d.version = String((Number(d.version) || 1) + 1); d.nombreArchivo = x.archivo.nombre || d.nombreArchivo; d._pdf = x.archivo.base64;
      D.trabajadores.forEach(function (t) { if (t._base && t._base[d.id] && t._base[d.id].estado === "OK") t._base[d.id].estado = "VERSION_ANTIGUA"; });
    }
    return { documento: publico(d), versionNueva: nueva };
  };
  A.adminRetirarDocEmpresa = function (x) {
    var d = porId(x.id); if (!d) throw new Error("Documento desconocido.");
    d.activo = false; var i = cat.indexOf(d); if (i >= 0) cat.splice(i, 1);
    D.trabajadores.forEach(function (t) { if (t.docs) delete t.docs[d.id]; });
    return { documento: publico(d) };
  };
  A.adminVerDocEmpresa = function (x) { var d = porId(x.id); if (!d) throw new Error("Documento desconocido."); return { nombre: d.nombreArchivo || "documento-demo.pdf", base64: d._pdf || PDF }; };
  A.adminAlcanceDoc = function (x) {
    var a = x.alcance || {}, prev = base(alcances[x.docId]);
    var n = { todos: a.todos !== false, centros: a.centros || [], departamentos: a.departamentos || [], personas: a.personas || [], excluidas: a.excluidas !== undefined ? a.excluidas : prev.excluidas };
    if (n.todos) { n.centros = []; n.departamentos = []; n.personas = []; }
    else if (!n.centros.length && !n.departamentos.length && !n.personas.length) throw new Error("Elige al menos un centro, un departamento o una persona, o marca toda la plantilla.");
    alcances[x.docId] = n;
    return { docId: x.docId, alcance: n };
  };
  A.adminDocPersona = function (x) {
    var t = D.trab(x.trabajadorId); if (!t) throw new Error("Trabajador no encontrado.");
    var a = alcances[x.docId] = base(alcances[x.docId]);
    var quitar = function (l) { return l.filter(function (y) { return y !== t.id; }); };
    if (x.corresponde === false) { if (a.excluidas.indexOf(t.id) < 0) a.excluidas.push(t.id); a.personas = quitar(a.personas); }
    else { a.excluidas = quitar(a.excluidas); if (!aplica(a, t)) a.personas.push(t.id); }
    return { docs: estados(t) };
  };
})();

/* 2.7.0 · Datos que la persona dio en su alta, en su ficha. Inventados. */
(function () {
  "use strict";
  var D = window.DEMO_24; if (!D) return;
  D.trabajadores.forEach(function (t) { if (t.docs && t.estado === "ACTIVO") t.docs.DATOS_ALTA = { estado: "OK", fecha: "2027-01-04T10:00:00Z" }; });
  D.A.adminDatosPersona = function (d) {
    var t = D.trabajadores.filter(function (x) { return x.id === d.trabajadorId; })[0];
    return { fecha: "2027-01-04T10:00:00Z", datos: [["direccion", "Domicilio completo", "Calle de Ejemplo, 12"], ["fechaNacimiento", "Fecha de nacimiento", "12/05/1994"], ["numSS", "Número de afiliación a la Seguridad Social", "00 0000000000 00"], ["iban", "IBAN para el ingreso de la nómina", "ES00 0000 0000 0000 0000 0000"], ["titularCuenta", "Titular de la cuenta", D.nombreDe(t)], ["emergenciaNombre", "Contacto de emergencia", "Persona de Ejemplo"], ["emergenciaTelefono", "Teléfono de emergencia", "600 000 000"]].map(function (x) { return { id: x[0], etiqueta: x[1], valor: x[2] }; }) };
  };
})();

/* 2.6.2 · La demo vista por la persona responsable de un solo centro: ?demo=1&como=responsable */
(function () {
  "use strict";
  var D = window.DEMO_24;
  if (!D || D.empresa !== "jolar" || !/[?&]como=responsable(&|$)/.test(location.search)) return;
  var A = D.A, CENTRO = "C2", amb = { global: false, centros: [CENTRO], departamentos: [] };
  var ajeno = {}, nombres = {};
  D.trabajadores.forEach(function (t) { if (t.centroId !== CENTRO) { ajeno[t.id] = true; nombres[D.nombreDe(t)] = true; } });
  var fuera = function (x) { return !!x && typeof x === "object" && (ajeno[x.trabajadorId] || ajeno[x.solicitanteId] || ajeno[x.companeroId] || (x.dni && ajeno[x.id]) || nombres[x.nombre] || nombres[x.trabajador] || nombres[x.solicitante] || nombres[x.companero]); };
  var limpiar = function (r) {
    if (Array.isArray(r)) return r.filter(function (x) { return !fuera(x); }).map(limpiar);
    if (r && typeof r === "object") Object.keys(r).forEach(function (k) { r[k] = limpiar(r[k]); });
    return r;
  };
  var recortar = function (o) { o.centros = o.centros.filter(function (c) { return c.id === CENTRO; }); o.ambitos = []; o.dispositivos = []; o.ambito = amb; return o; };
  Object.keys(A).forEach(function (k) {
    var fn = A[k];
    A[k] = function (d) {
      if (/^conta/.test(k)) throw new Error("La contabilidad solo la puede ver un administrador general.");
      d = d || {};
      if (/^admin/.test(k) && !d.centroId) d.centroId = CENTRO;
      var r = limpiar(JSON.parse(JSON.stringify(fn(d) || {})));
      if (k === "adminLogin") { r.email = "responsable.taller@ejemplo.es"; r.ambito = amb; r.admins = []; if (r.org) recortar(r.org); }
      if (k === "adminOrganizacion") recortar(r);
      if (k === "adminResumen") r.pendientesEmpresa = [];
      if (k === "adminResumen") r.alertas = (r.alertas || []).filter(function (a) { return a.trabajador; });
      if (k === "adminPresencia" && r.pendientes) {
        var so = A.adminSolicitudes ? A.adminSolicitudes({ estado: "PENDIENTE" }) : {}, au = A.adminAusencias ? A.adminAusencias({}) : {}, inc = A.adminIncidencias ? A.adminIncidencias({}) : {};
        r.pendientes = { solicitudes: (so.solicitudes || []).length, intercambios: (so.intercambios || []).filter(function (x) { return x.estado === "ACEPTADO"; }).length, ausencias: (au.pendientes || []).length, incidencias: (inc.incidencias || []).filter(function (x) { return !x.revisada; }).length };
      }
      return r;
    };
  });
})();
