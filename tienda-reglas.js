// ============================================================================
// TIENDA · REGLAS (las mismas en el servidor y en la web)
// Este archivo se copia tal cual a web/tienda-reglas.js con servidor/construir.sh. No usa nada de Google ni del navegador.
// Una ficha es un trabajo que avanza (entra, está listo, se entrega, se cobra). Lo que se debe no es un tipo: se calcula.
// El dinero va en céntimos enteros y solo se añaden movimientos. Nada se borra: una ficha se anula y queda en el historial.
// ============================================================================
var TiendaReglas = (function () {
  var TIPOS = {
    TALLER: { nombre: 'Taller', inicio: 'ENTRADA', fin: 'ENTREGADA', pasos: [['CITA', 'Cita'], ['ENTRADA', 'Entrada'], ['EN_MARCHA', 'En marcha'], ['ESPERA_PIEZA', 'Espera pieza'], ['LISTA', 'Lista'], ['ENTREGADA', 'Entregada']] },
    VENTA: { nombre: 'Venta', inicio: 'RESERVADA', fin: 'ENTREGADA', pasos: [['RESERVADA', 'Reservada'], ['LISTA', 'Lista'], ['ENTREGADA', 'Entregada']] },
    PEDIDO: { nombre: 'Pedido', inicio: 'POR_PEDIR', fin: 'ENTREGADA', pasos: [['POR_PEDIR', 'Por pedir'], ['PEDIDO', 'Pedido'], ['RECIBIDO', 'Recibido'], ['ENTREGADA', 'Entregado']] },
    PRESUPUESTO: { nombre: 'Presupuesto', inicio: 'POR_HACER', fin: 'RECHAZADO', pasos: [['POR_HACER', 'Por hacer'], ['ENVIADO', 'Enviado'], ['RECHAZADO', 'No lo quiere']] },
    ENVIO: { nombre: 'Pedido web', inicio: 'POR_PREPARAR', fin: 'ENVIADO', pasos: [['POR_PREPARAR', 'Por preparar'], ['PREPARADO', 'Preparado'], ['ENVIADO', 'Enviado']] },
    GARANTIA: { nombre: 'Garantía', inicio: 'POR_TRAMITAR', fin: 'ENTREGADA', pasos: [['POR_TRAMITAR', 'Por tramitar'], ['TRAMITADA', 'Tramitada'], ['RESUELTA', 'Resuelta'], ['ENTREGADA', 'Entregada']] },
    REVISION: { nombre: 'Revisión', inicio: 'PENDIENTE', fin: 'HECHA', pasos: [['PENDIENTE', 'Por ofrecer'], ['HECHA', 'Hecha']] },
    A_FAVOR: { nombre: 'A favor', inicio: 'DISPONIBLE', fin: 'USADO', pasos: [['DISPONIBLE', 'Disponible'], ['USADO', 'Usado']] },
    TAREA: { nombre: 'Tarea', inicio: 'PENDIENTE', fin: 'HECHA', pasos: [['PENDIENTE', 'Pendiente'], ['HECHA', 'Hecha']] }
  };
  var MEDIOS = [['EFECTIVO', 'Efectivo'], ['TARJETA', 'Tarjeta'], ['BIZUM', 'Bizum'], ['TRANSFERENCIA', 'Transferencia'], ['FINANCIADO', 'Financiado']];
  // Días sin moverse a partir de los que un trabajo vuelve a tocaros: [primer aviso, urgente].
  var AJUSTES = { recoger: [3, 7], deuda: [7, 30], proveedor: [17, 30], presupuesto: [7, 20], taller: [3, 7] };
  // Horario del taller y bicis por hueco. Cuando la web está conectada manda el suyo y sustituye a este.
  var AGENDA = { capacidad: 2, intervalo: 30, invierno: [['09:30', '13:30'], ['17:00', '20:00']], verano: [['09:30', '13:30'], ['17:30', '20:30']], dias: [1, 2, 3, 4, 5], verano_desde: '', verano_hasta: '', cerrado: [], solo_manana: ['12-24', '12-31'] };
  var PLANTILLAS = {
    LISTA: 'Hola {nombre}, tu bici ya está lista. Puedes pasar a recogerla cuando quieras.{importe} {tienda}',
    RECIBIDO: 'Hola {nombre}, ya ha llegado lo que pediste: {texto}. Te lo guardamos en la tienda.{importe} {tienda}',
    RECOGER: 'Hola {nombre}, te recordamos que tienes esto listo en la tienda: {texto}.{importe} {tienda}',
    DEUDA: 'Hola {nombre}, te escribimos por un pago pendiente de {pendiente} ({texto}). Cuando puedas, pásate o haznos un Bizum. Gracias. {tienda}',
    PRESUPUESTO: 'Hola {nombre}, ¿pudiste ver el presupuesto que te pasamos? {texto}, {total}. Si tienes alguna duda, dinos. {tienda}',
    REVISION: 'Hola {nombre}, ya toca la revisión de tu bici ({texto}). ¿Qué día te viene bien traerla? {tienda}',
    PRESU_TALLER: 'Hola {nombre}, este es el presupuesto para tu bici:\n{lineas}\nTotal: {total}, IVA incluido. Si al abrirla hace falta algo más, te avisamos antes. ¿Te parece bien? Contesta a este mensaje y nos ponemos con ella. {tienda}',
    AVANCE: 'Hola {nombre}, te contamos cómo va tu bici. {avance} {tienda}',
    CITA: 'Hola {nombre}, te esperamos el {fecha} para dejar la bici en el taller. Si no puedes venir, avísanos. {tienda}',
    LIBRE: 'Hola {nombre}, '
  };
  var CAMPOS_FICHA = ['texto', 'cliente', 'clienteTexto', 'bici', 'importe', 'fecha', 'hora', 'resp', 'proveedor', 'entrega', 'entregaHora', 'maximo', 'deja', 'llega', 'serie', 'rdia', 'rhora'];
  var CAMPOS_CLIENTE = ['n', 'ap', 'tel', 'tel2', 'mail', 'notas'];

  function dia(v) {
    if (/^\d{4}-\d{2}-\d{2}$/.test(String(v || ''))) return String(v);
    var d = v ? new Date(v) : null;
    if (!d || isNaN(d.getTime())) return '';
    var p = function (n) { return (n < 10 ? '0' : '') + n; };
    return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate());
  }
  function num(k) { var p = k.split('-'); return Date.UTC(Number(p[0]), Number(p[1]) - 1, Number(p[2])) / 86400000; }
  function dias(desde, hoy) { var a = dia(desde); return a ? Math.max(0, num(dia(hoy)) - num(a)) : 0; }
  function sumar(hoy, n) { var d = new Date((num(dia(hoy)) + n) * 86400000); return d.toISOString().slice(0, 10); }
  function limpio(s, max) { return String(s === null || s === undefined ? '' : s).replace(/[\u0000-\u0008\u000b-\u001f]/g, '').trim().slice(0, max || 300); }
  function normal(s) { return String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ').trim(); }
  function telefono(s) { var d = String(s || '').replace(/\D/g, ''); if (d.length > 9 && d.indexOf('0034') === 0) d = d.slice(4); if (d.length === 11 && d.indexOf('34') === 0) d = d.slice(2); return d; }
  function nombrePaso(tipo, estado) {
    if (estado === 'ANULADA') return 'Anulada';
    var p = TIPOS[tipo] ? TIPOS[tipo].pasos.filter(function (x) { return x[0] === estado; })[0] : null;
    return p ? p[1] : estado;
  }

  // ---------- Quién lo lleva ----------
  // Cada parte del trabajo tiene sus personas, y la ficha cambia de manos sola según avanza. «Lo lleva», si se pone, manda.
  var AREAS = { recepcion: 'Recepción de taller y citas', taller: 'Taller, recambios y montaje', proveedores: 'Pedidos a proveedores', atencion: 'Atención al cliente, garantías y pedidos web' };
  function area(f) {
    if (f.tipo === 'TAREA') return '';
    if (f.tipo === 'TALLER' && !debe(f)) { if (f.estado === 'CITA') return 'recepcion'; if (['ENTRADA', 'EN_MARCHA', 'ESPERA_PIEZA'].indexOf(f.estado) >= 0) return 'taller'; }
    if (f.tipo === 'PEDIDO' && (f.estado === 'POR_PEDIR' || f.estado === 'PEDIDO')) return 'proveedores';
    if (montaje(f) && (f.estado === 'POR_PREPARAR' || f.estado === 'RESERVADA')) return 'taller';
    return 'atencion';
  }
  function repartoDe(st) { var g = (st.ajustes && st.ajustes.reparto) || {}, r = {}; Object.keys(AREAS).forEach(function (k) { r[k] = g[k] || []; }); return r; }
  /** Nombres de quienes lo llevan ahora. Vacío: cualquiera. */
  function quienes(f, st) { return f.resp ? [f.resp] : area(f) ? repartoDe(st)[area(f)] : []; }
  function deWeb(f) { return /^web:/.test(f.origen || ''); }
  function montaje(f) { return /^web:[^:]*:bici/.test(f.origen || ''); }

  // ---------- Agenda del taller ----------
  function agendaDe(st) { var g = (st.ajustes && st.ajustes.agenda) || {}, r = {}; Object.keys(AGENDA).forEach(function (k) { r[k] = g[k] === undefined ? AGENDA[k] : g[k]; }); return r; }
  function ultimoDomingo(ano, mes) { var d = new Date(Date.UTC(ano, mes, 0)); d.setUTCDate(d.getUTCDate() - d.getUTCDay()); return d.toISOString().slice(0, 10); }
  function esVerano(ag, k) {
    var a = ag.verano_desde, b = ag.verano_hasta, md = k.slice(5);
    if (a && b) return a <= b ? md >= a && md <= b : md >= a || md <= b;
    return k >= ultimoDomingo(Number(k.slice(0, 4)), 3) && k < ultimoDomingo(Number(k.slice(0, 4)), 10);
  }
  function enMinutos(h) { return Number(h.slice(0, 2)) * 60 + Number(h.slice(3)); }
  /** Horas a las que se puede dejar una bici ese día, según el horario. Vacío si está cerrado. */
  function horasDia(ag, k) {
    var ds = (num(k) + 3) % 7 + 1, out = [], min = enMinutos, p = function (n) { return (n < 10 ? '0' : '') + n; };
    if (ag.dias.map(Number).indexOf(ds) < 0 || ag.cerrado.indexOf(k) >= 0) return out;
    (esVerano(ag, k) ? ag.verano : ag.invierno).forEach(function (t) {
      if (ag.solo_manana.indexOf(k.slice(5)) >= 0 && t[0] >= '14:00') return;
      for (var m = min(t[0]); m + ag.intervalo <= min(t[1]); m += ag.intervalo) out.push(p(Math.floor(m / 60)) + ':' + p(m % 60));
    });
    return out;
  }
  // Una reparación con trabajos apuntados ocupa la agenda seguido desde su hora, saltando el mediodía, las horas cerradas y los
  // días sin taller. Mientras hay tantas reparaciones como se pueden hacer a la vez, esa hora no se da a nadie más.
  var MARGEN = 30;
  function mecanicos(st) { return (st.ajustes && st.ajustes.mecanicos) || 1; }
  /** Minutos de una lista de trabajos. Con bici eléctrica o con más de tres trabajos, 30 minutos de margen (una sola vez). */
  function minutosLista(l, elec) {
    var con = (l || []).filter(function (x) { return x.m > 0; }), n = con.reduce(function (a, x) { return a + x.m * x.c; }, 0);
    return n ? n + (elec || con.length > 3 ? MARGEN : 0) : 0;
  }
  function sumaLista(l) { return (l || []).reduce(function (a, x) { return a + x.p * x.c; }, 0); }
  function minutosDe(f) { return f.minutos || minutosLista(f.trabajos, f.elec); }
  /** Desde cuándo ocupa la agenda: [día, hora], o null si no ocupa. Esperando pieza o ya lista, deja libre su sitio. */
  function inicioDe(f) {
    if (f.tipo !== 'TALLER' || !minutosDe(f)) return null;
    var r = f.estado === 'CITA' ? [f.fecha, f.hora] : f.estado === 'ENTRADA' || f.estado === 'EN_MARCHA' ? [f.rdia, f.rhora] : ['', ''];
    return r[0] && r[1] ? r : null;
  }
  /** Huecos seguidos de taller que hacen falta para esos minutos: ['2026-12-28 12:30', ...]. */
  function tramos(st, k, h, min) {
    var ag = agendaDe(st), bl = (st.ajustes && st.ajustes.bloqueos) || {}, n = Math.ceil(min / ag.intervalo), out = [], i, d, b, ini = enMinutos(h);
    var mira = function (x) { if (out.length < n && !b[x] && (i || enMinutos(x) + ag.intervalo > ini)) out.push(d + ' ' + x); };
    for (i = 0; i < 90 && out.length < n; i++) { d = sumar(k, i); b = bl[d] || {}; if (!b['*']) horasDia(ag, d).forEach(mira); }
    return out;
  }
  function tramosDe(st, f) { var a = inicioDe(f); return a ? tramos(st, a[0], a[1], minutosDe(f)) : []; }
  /** Qué reparaciones ocupan cada hueco: { '2026-12-28 12:30': [ficha, ...] }. */
  function ocupacion(st, menos) {
    var r = {}; Object.keys(st.fichas).forEach(function (id) { if (id === menos) return; tramosDe(st, st.fichas[id]).forEach(function (x) { (r[x] = r[x] || []).push(st.fichas[id]); }); }); return r;
  }
  /** El día por huecos: [{ hora, citas, trabajos, libres, cerrado, fuera }]. «trabajos» son las reparaciones que ocupan ese hueco; «fuera», una cita a una hora que no está en el horario. */
  function huecosDia(st, k, oc) {
    oc = oc || ocupacion(st);
    var ag = agendaDe(st), b = ((st.ajustes && st.ajustes.bloqueos) || {})[k] || {}, hs = {}, mec = mecanicos(st), nuevo = function (h, c, fu) { return { hora: h, citas: [], trabajos: oc[k + ' ' + h] || [], cerrado: c, fuera: fu }; };
    horasDia(ag, k).forEach(function (h) { hs[h] = nuevo(h, b['*'] || b[h] || '', false); });
    Object.keys(st.fichas).forEach(function (id) { var f = st.fichas[id]; if (f.tipo !== 'TALLER' || f.estado !== 'CITA' || f.fecha !== k) return; var h = f.hora || ''; (hs[h] = hs[h] || nuevo(h, '', true)).citas.push(f); });
    return Object.keys(hs).sort().map(function (h) {
      var x = hs[h], otras = x.trabajos.filter(function (f) { return x.citas.indexOf(f) < 0; }).length;
      x.libres = x.cerrado || x.fuera || x.trabajos.length >= mec ? 0 : Math.max(0, ag.capacidad - x.citas.length - otras); return x;
    });
  }
  function hayHueco(st, k, hora, oc) { return huecosDia(st, k, oc).some(function (x) { return x.hora === hora && x.libres > 0; }); }
  /** Cabe entera esa reparación empezando ahí, sin pisar otra. */
  function cabe(st, k, h, min, menos, oc) {
    oc = oc || ocupacion(st, menos); var t = tramos(st, k, h, min), mec = mecanicos(st);
    return t.length >= Math.ceil(min / agendaDe(st).intervalo) && t[0] === k + ' ' + h && t.every(function (x) { return (oc[x] || []).length < mec; });
  }
  /** Primer sitio en el que cabe, desde ese día y esa hora: [día, hora] o null. */
  function primerSitio(st, k, desde, min, menos) {
    var oc = ocupacion(st, menos), i, d, l, j;
    for (i = 0; i < 60; i++) { d = sumar(k, i); l = horasDia(agendaDe(st), d); for (j = 0; j < l.length; j++) if ((i || l[j] >= desde) && cabe(st, d, l[j], min, menos, oc)) return [d, l[j]]; }
    return null;
  }
  /** Los huecos seguidos, juntos: [[día, desde, hasta], ...]. */
  function franjas(st, lista) {
    var iv = agendaDe(st).intervalo, p = function (n) { return (n < 10 ? '0' : '') + n; }, r = [];
    lista.forEach(function (x) { var d = x.slice(0, 10), h = x.slice(11), u = r[r.length - 1], m = enMinutos(h) + iv, fin = p(Math.floor(m / 60)) + ':' + p(m % 60); if (u && u[0] === d && u[2] === h) u[2] = fin; else r.push([d, h, fin]); });
    return r;
  }
  function limpiaTrabajos(l, viejos) {
    if (!Array.isArray(l) || l.length > 40) return null;
    var r = [], ks = {}, i, x, y, k, v = {}; (viejos || []).forEach(function (z) { v[z.k] = z.h; });
    for (i = 0; i < l.length; i++) {
      x = l[i] || {}; k = String(x.k || ''); y = { k: k, id: limpio(x.id, 40), n: limpio(x.n, 120), p: centimos(x.p || 0), m: Number(x.m || 0), c: Number(x.c || 1), h: v[k] || '' };
      if (!/^[A-Za-z0-9_-]{1,40}$/.test(k) || ks[k] || !y.n || y.p === null || y.p < 0 || !(y.m >= 0 && y.m <= 2880) || Math.floor(y.m) !== y.m || !(y.c >= 1 && y.c <= 50) || Math.floor(y.c) !== y.c) return null;
      ks[k] = 1; r.push(y);
    }
    return sumaLista(r) <= 100000000 ? r : null;
  }
  var TBICI = { carretera: 'Carretera', gravel: 'Gravel', rigida: 'Montaña rígida', doble: 'Doble suspensión', urbana: 'Paseo o urbana', infantil: 'Infantil' };
  /** Pone en la ficha los trabajos, el tipo de bici, el tiempo y la reserva. Devuelve un texto si algo no vale; entonces no cambia nada. */
  function ponTrabajos(f, d) {
    var l = limpiaTrabajos(d.trabajos || [], f.trabajos), m = Number(d.minutos || 0);
    if (!l) return 'Hay un trabajo que no es válido. Mira los precios y los tiempos.';
    if (!(m >= 0 && m <= 14400) || Math.floor(m) !== m) return 'El tiempo no es válido.';
    if (d.tbici && !Object.prototype.hasOwnProperty.call(TBICI, d.tbici)) return 'El tipo de bici no es válido.';
    f.trabajos = l; f.tbici = d.tbici || ''; f.elec = !!d.elec; f.minutos = m;
    if (d.rdia !== undefined) { f.rdia = d.rdia ? dia(d.rdia) : ''; f.rhora = f.rdia && /^\d{2}:\d{2}$/.test(d.rhora || '') ? d.rhora : ''; if (!f.rhora) f.rdia = ''; }
    return '';
  }
  function duracion(m) { var h = Math.floor(m / 60), r = m % 60; return h ? h + ' h' + (r ? ' ' + r + ' min' : '') : r + ' min'; }

  /** La reparación coincide con más de las que se pueden hacer a la vez. */
  function pisa(st, f) { var oc, mec = mecanicos(st), t = tramosDe(st, f); if (!t.length) return false; oc = ocupacion(st, f.id); return t.some(function (x) { return (oc[x] || []).length >= mec; }); }

  // ---------- Dinero ----------
  function resto(f) { return (f.importe || 0) - (f.cobrado || 0); }
  function entregada(f) { return f.estado === TIPOS[f.tipo].fin && ['TALLER', 'VENTA', 'PEDIDO', 'GARANTIA', 'REVISION'].indexOf(f.tipo) >= 0; }
  /** Entregado y sin pagar del todo, aunque se haya dado por perdido. Nada puede hacer que esto desaparezca sin dejar motivo. */
  function deudaViva(f) { return entregada(f) && resto(f) > 0; }
  function debia(f) { return deudaViva(f) || (!!f.debia && resto(f) > 0 && f.estado !== 'ANULADA'); }
  /** Céntimos que debe el cliente por esta ficha: solo cuenta cuando ya se lo ha llevado. */
  function debe(f) { return f.tipo !== 'A_FAVOR' && entregada(f) && !f.perdido ? Math.max(0, resto(f)) : 0; }
  /** Céntimos que la tienda le tiene al cliente: saldo a favor sin gastar, o lo cobrado de algo anulado o de más. */
  function favor(f) {
    if (f.tipo === 'A_FAVOR') return f.estado === 'ANULADA' ? 0 : Math.max(0, resto(f));
    if (f.estado === 'ANULADA' || (f.tipo === 'PRESUPUESTO' && f.estado === 'RECHAZADO')) return Math.max(0, f.cobrado || 0);
    return f.importe > 0 || entregada(f) ? Math.max(0, -resto(f)) : 0;
  }
  function cerrada(f) {
    if (f.estado === 'ANULADA') return favor(f) === 0;
    return f.estado === TIPOS[f.tipo].fin && debe(f) === 0 && favor(f) === 0;
  }

  /**
   * Qué toca hacer con una ficha: { bloque: TIENDA | CLIENTE | PROVEEDOR | LUEGO | CERRADA, boton, accion, motivo, nivel }.
   * nivel 0 normal, 1 aviso, 2 urgente. Lo que espera a otro vuelve a TIENDA cuando pasa el plazo de los ajustes.
   */
  function toca(f, hoy, aj) {
    aj = aj || AJUSTES;
    var d = dias(f.movido, hoy), dAviso = f.ultimoAviso ? dias(f.ultimoAviso, hoy) : null;
    var espera = dAviso === null ? d : Math.min(d, dAviso);
    var nivel = function (u, n) { return n >= u[1] ? 2 : n >= u[0] ? 1 : 0; };
    var r = function (bloque, accion, boton, motivo, n) { return { bloque: bloque, accion: accion, boton: boton, motivo: motivo || '', nivel: n || 0 }; };
    if (cerrada(f)) return r('CERRADA', '', '');
    if (f.fecha && dia(f.fecha) > dia(hoy) && !debe(f)) return r('LUEGO', f.estado === 'CITA' ? 'avanzar' : '', f.estado === 'CITA' ? 'Ha llegado' : '');
    var vence = f.fecha && dia(f.fecha) < dia(hoy) ? 1 : 0;
    if (debe(f)) {
      var nd = nivel(aj.deuda, d);
      return espera >= aj.deuda[0] ? r('TIENDA', 'recordar', 'Recordar pago', 'Falta que pague', nd) : r('CLIENTE', 'cobrar', 'Cobrar', '', nd);
    }
    if (f.tipo !== 'A_FAVOR' && favor(f)) return r('TIENDA', 'devolver', 'Devolver', f.estado === 'ANULADA' ? 'Hay que devolverle lo que pagó' : 'Pagó de más', 1);
    switch (f.tipo + '.' + f.estado) {
      case 'TALLER.CITA': return r('TIENDA', 'avanzar', 'Ha llegado', vence ? 'Tenía cita y no consta que viniera' : 'Tiene cita hoy', vence);
      case 'TALLER.ENTRADA': case 'TALLER.EN_MARCHA':
        if (f.presu && f.presu.e === 'ENVIADO') {
          var dp = Math.min(dias(f.presu.fecha, hoy), dAviso === null ? 999 : dAviso);
          return dp >= 2 ? r('TIENDA', 'recordar', 'Preguntar', 'Presupuesto enviado y sin respuesta', dias(f.presu.fecha, hoy) >= 5 ? 2 : 1) : r('CLIENTE', 'presuOk', 'Ha dicho que sí', 'Falta que acepte el presupuesto');
        }
        if (f.presu && f.presu.e === 'RECHAZADO') return r('TIENDA', 'lista', 'Lista para recoger', 'No quiere la reparación', 1);
        // Con fecha prometida manda esa fecha; sin ella, los días que lleva en el taller.
        if (f.entrega) return r('TIENDA', 'lista', 'Ya está lista', prometida(f, hoy), f.entrega < dia(hoy) ? 2 : f.entrega === dia(hoy) ? 1 : 0);
        return r('TIENDA', 'lista', 'Ya está lista', '', Math.max(vence, nivel(aj.taller, d)));
      case 'TALLER.ESPERA_PIEZA': if (f.entrega && f.entrega <= dia(hoy)) return r('TIENDA', 'avanzar', 'Ha llegado', prometida(f, hoy) + ' y falta la pieza', 2); return d >= aj.proveedor[0] ? r('TIENDA', 'avanzar', 'Ha llegado', 'La pieza no ha llegado', nivel(aj.proveedor, d)) : r('PROVEEDOR', 'avanzar', 'Ha llegado', '', 0);
      case 'PEDIDO.POR_PEDIR': return r('TIENDA', 'avanzar', 'Ya pedido', '', Math.max(vence, nivel([2, 5], d)));
      case 'PEDIDO.PEDIDO': return d >= aj.proveedor[0] ? r('TIENDA', 'avanzar', 'Ha llegado', 'Pedido y sin recibir', nivel(aj.proveedor, d)) : r('PROVEEDOR', 'avanzar', 'Ha llegado', '', 0);
      case 'VENTA.RESERVADA': return r('TIENDA', 'avanzar', 'Ya está listo', montaje(f) ? 'Montaje pendiente, viene a recogerla' : deWeb(f) ? 'Pedido web, viene a recogerlo' : '', deWeb(f) ? nivel([1, 2], d) : vence);
      case 'ENVIO.POR_PREPARAR': return r('TIENDA', 'avanzar', montaje(f) ? 'Ya está montada' : 'Ya preparado', montaje(f) ? 'Montaje pendiente para envío' : 'Pedido web por preparar', nivel([1, 2], d));
      case 'ENVIO.PREPARADO': return r('TIENDA', 'avanzar', 'Ya enviado', 'Preparado y sin enviar', nivel([1, 2], d));
      case 'TALLER.LISTA': case 'VENTA.LISTA': case 'PEDIDO.RECIBIDO': case 'GARANTIA.RESUELTA':
        if (!f.avisos) return r('TIENDA', 'avisar', 'Avisar', 'Está listo y no se le ha avisado', nivel(aj.recoger, d));
        return espera >= aj.recoger[0] ? r('TIENDA', 'recordar', 'Recordar', 'Listo y sin recoger', nivel(aj.recoger, d)) : r('CLIENTE', 'entregar', 'Entregar', '', nivel(aj.recoger, d));
      case 'PRESUPUESTO.POR_HACER': return r('TIENDA', 'avanzar', 'Ya enviado', '', Math.max(vence, nivel([1, 3], d)));
      case 'PRESUPUESTO.ENVIADO': return espera >= aj.presupuesto[0] ? r('TIENDA', 'recordar', 'Preguntar', 'Sin respuesta', nivel(aj.presupuesto, d)) : r('CLIENTE', 'aceptar', 'Aceptado', '', 0);
      case 'GARANTIA.POR_TRAMITAR': return r('TIENDA', 'avanzar', 'Ya tramitada', '', nivel([2, 7], d));
      case 'GARANTIA.TRAMITADA': return d >= aj.proveedor[0] ? r('TIENDA', 'avanzar', 'Ya resuelta', 'La marca no ha contestado', nivel(aj.proveedor, d)) : r('PROVEEDOR', 'avanzar', 'Ya resuelta', '', 0);
      case 'REVISION.PENDIENTE': return f.avisos && dAviso < aj.presupuesto[0] ? r('CLIENTE', 'avanzar', 'Ya hecha', '', 0) : r('TIENDA', f.avisos ? 'recordar' : 'avisar', f.avisos ? 'Recordar' : 'Ofrecer', 'Toca la revisión después de la compra', 0);
      case 'A_FAVOR.DISPONIBLE': return r('CLIENTE', 'usar', 'Usar', '', 0);
      default: return r('TIENDA', 'avanzar', 'Ya hecha', vence ? 'Era para el ' + dia(f.fecha).split('-').reverse().slice(0, 2).join('/') : '', vence);
    }
  }
  /** Lo que se le prometió al cliente que deja una bici: «Es para hoy», «Era para el 03/01». */
  function prometida(f, hoy) { var k = f.entrega, h = f.entregaHora ? ' a las ' + f.entregaHora : ''; return !k ? '' : k === dia(hoy) ? 'Es para hoy' + h : k === sumar(hoy, 1) ? 'Es para mañana' + h : k < dia(hoy) ? 'Era para el ' + k.split('-').reverse().slice(0, 2).join('/') : ''; }
  /** Paso siguiente natural. ESPERA_PIEZA vuelve a EN_MARCHA. */
  function siguiente(f) {
    if (f.tipo === 'TALLER') return { CITA: 'ENTRADA', ENTRADA: 'EN_MARCHA', EN_MARCHA: 'LISTA', ESPERA_PIEZA: 'EN_MARCHA', LISTA: 'ENTREGADA' }[f.estado] || '';
    var p = TIPOS[f.tipo].pasos.map(function (x) { return x[0]; });
    return p[p.indexOf(f.estado) + 1] || '';
  }
  /** Qué mensaje corresponde ahora mismo. */
  function plantillaDe(f) {
    if (debe(f)) return 'DEUDA';
    if (f.presu && f.presu.e === 'ENVIADO' && ['CITA', 'ENTRADA', 'EN_MARCHA'].indexOf(f.estado) >= 0) return 'PRESU_TALLER';
    if (f.estado === 'CITA') return 'CITA';
    if (f.tipo === 'PRESUPUESTO') return 'PRESUPUESTO';
    if (f.tipo === 'REVISION') return 'REVISION';
    if (f.tipo === 'PEDIDO' && f.estado === 'RECIBIDO') return f.avisos ? 'RECOGER' : 'RECIBIDO';
    if (f.tipo === 'TALLER' && f.estado === 'LISTA') return f.avisos ? 'RECOGER' : 'LISTA';
    if (f.estado === 'LISTA' || f.estado === 'RESUELTA') return 'RECOGER';
    return 'LIBRE';
  }
  function euros(c) {
    var n = Math.abs(Math.round(c || 0)), e = String(Math.floor(n / 100)).replace(/\B(?=(\d{3})+(?!\d))/g, '.'), r = n % 100;
    return (c < 0 ? '-' : '') + e + (r ? ',' + (r < 10 ? '0' : '') + r : '') + ' €';
  }
  /** El presupuesto por líneas, para el mensaje. */
  function lineas(f) { return !f ? '' : f.trabajos && f.trabajos.length ? f.trabajos.map(function (x) { return '- ' + x.n + (x.c > 1 ? ' (' + x.c + ')' : '') + ': ' + euros(x.p * x.c); }).join('\n') : '- ' + limpio(f.texto) + ': ' + euros(f.importe); }
  function avance(f) {
    var l = (f && f.trabajos) || [], n = function (x) { return x.n.charAt(0).toLowerCase() + x.n.slice(1); }, si = l.filter(function (x) { return x.h; }).map(n), no = l.filter(function (x) { return !x.h; }).map(n);
    return (si.length ? 'Ya está hecho: ' + si.join(', ') + '.' : 'Ya estamos con ella.') + (si.length && no.length ? ' Queda: ' + no.join(', ') + '.' : '');
  }
  function mensaje(f, cliente, tienda, plantillas, clave) {
    clave = clave || plantillaDe(f);
    var t = (plantillas && plantillas[clave]) || PLANTILLAS[clave], n = cliente ? limpio(cliente.n || cliente.ap).split(' ')[0].toLowerCase().replace(/(^|[-'])\S/g, function (x) { return x.toUpperCase(); }) : '';
    var porPagar = f && f.tipo !== 'PRESUPUESTO' ? Math.max(0, resto(f)) : 0;
    var v = { nombre: n, texto: f ? limpio(f.texto) : '', tienda: tienda || '', pendiente: euros(porPagar), total: f ? euros(f.importe) : '', fecha: f && f.fecha ? dia(f.fecha).split('-').reverse().slice(0, 2).join('/') + (f.hora ? ' a las ' + f.hora : '') : '', importe: porPagar ? ' Son ' + euros(porPagar) + '.' : '', lineas: lineas(f), avance: avance(f) };
    return t.replace(/\{(\w+)\}/g, function (x, k) { return v[k] === undefined ? '' : v[k]; }).replace(/ {2,}/g, ' ').replace(/ ,/g, ',').replace(/ \(\)/g, '').trim();
  }

  // ---------- Cambios ----------
  function vacio() { return { clientes: {}, fichas: {}, movs: {}, hist: [], ajustes: {}, plantillas: {} }; }
  function fallo(m) { return { error: m }; }
  /** Se puede hacer, pero diciendo por qué: queda escrito en el historial. */
  function pideMotivo(m) { return { error: m, motivo: true }; }
  function centimos(v) { return typeof v === 'number' && isFinite(v) && Math.floor(v) === v && Math.abs(v) <= 100000000 ? v : null; }
  function idBueno(id) { return /^[A-Za-z0-9_-]{4,60}$/.test(String(id || '')); }

  /**
   * Aplica un cambio sobre el estado. Devuelve { ok, tocados: [[tabla, id]], aviso } o { error }.
   * o: { op, id, opId, por, hecho, ... }. Repetir un cambio que crea algo (mismo id) no hace nada.
   */
  function aplicar(st, o) {
    var ahora = o.hecho || new Date().toISOString(), tocados = [], aviso = '';
    var apunta = function (accion, ficha, cliente, antes, despues, texto) {
      st.hist.push({ id: (o.opId || o.id) + '-' + st.hist.length, opId: o.opId || '', fecha: ahora, ficha: ficha || '', cliente: cliente || '', accion: accion, antes: antes === undefined ? '' : String(antes), despues: despues === undefined ? '' : String(despues), texto: texto || '', por: o.por || '' });
    };
    var f = o.ficha ? st.fichas[o.ficha] : null;
    var toca1 = function (t, x) { x.act = ahora; if (t === 'fichas' && o.opId) x.ops = (x.ops || []).concat(o.opId).slice(-8); tocados.push([t, x.id]); };
    var hace15 = function (d) { return Math.abs(new Date(ahora) - new Date(d)) < 900000; };
    if (o.ficha && !f) return fallo('No se encuentra la ficha.');
    // Un reenvío después de una escritura cortada: ya está aplicado en la ficha.
    if (f && o.opId && f.ops && f.ops.indexOf(o.opId) >= 0) return { ok: true, repetida: true, tocados: [['fichas', f.id]] };
    // Algo hecho sin conexión que llega cuando otra persona ya ha movido la ficha: manda lo más reciente.
    if ((o.op === 'estado' || o.op === 'convertir') && o.antes && o.antes !== f.estado && new Date(ahora) < new Date(f.movido)) {
      apunta('TARDE', f.id, f.cliente, nombrePaso(f.tipo, o.antes), nombrePaso(o.tipo || f.tipo, o.estado || TIPOS[o.tipo].inicio));
      return { ok: true, tocados: [], aviso: 'Un cambio tuyo llegó tarde: ' + (f.texto || 'la ficha') + ' ya estaba en «' + nombrePaso(f.tipo, f.estado) + '» y se ha quedado así.' };
    }

    switch (o.op) {
      case 'cliente': {
        if (!idBueno(o.id)) return fallo('Cliente no válido.');
        var c = st.clientes[o.id], nuevo = !c, v = {};
        CAMPOS_CLIENTE.forEach(function (k) { if (o.campos && o.campos[k] !== undefined) v[k] = limpio(o.campos[k], k === 'notas' ? 2000 : 120); });
        if (nuevo) c = { id: o.id, n: '', ap: '', tel: '', tel2: '', mail: '', notas: '', unido: '', creado: ahora };
        if (c.unido) return fallo('Ese contacto está unido a otro.');
        if (!(v.n === undefined ? c.n : v.n) && !(v.ap === undefined ? c.ap : v.ap)) return fallo('Pon el nombre o el apodo.');
        var cambios = CAMPOS_CLIENTE.filter(function (k) { return v[k] !== undefined && v[k] !== (c[k] || ''); });
        if (!cambios.length && !nuevo) return { ok: true, tocados: [] };
        if (nuevo) apunta('CLIENTE_NUEVO', '', o.id, '', v.n || v.ap); else cambios.forEach(function (k) { apunta('CLIENTE_' + k.toUpperCase(), '', o.id, c[k], v[k]); });
        cambios.forEach(function (k) { c[k] = v[k]; });
        st.clientes[o.id] = c; toca1('clientes', c); break;
      }
      case 'crear': {
        if (!idBueno(o.id)) return fallo('Ficha no válida.');
        if (st.fichas[o.id]) return { ok: true, repetida: true, tocados: [] };
        var d = o.datos || {}, T = TIPOS[d.tipo];
        if (!T) return fallo('Elige qué es.');
        if (!limpio(d.texto)) return fallo('Escribe algo.');
        if (d.cliente && !st.clientes[d.cliente]) return fallo('No se encuentra el cliente.');
        var imp = d.importe ? centimos(d.importe) : 0;
        if (imp === null || imp < 0) return fallo('El importe no es válido.');
        var est = d.estado || T.inicio;
        if (!T.pasos.some(function (p) { return p[0] === est; })) return fallo('Ese paso no existe.');
        if (d.tipo === 'VENTA' && est === 'ENTREGADA' && !imp) return fallo('¿Cuánto debe? Pon el importe.');
        f = { id: o.id, tipo: d.tipo, estado: est, texto: limpio(d.texto), cliente: destino(st, d.cliente), clienteTexto: limpio(d.clienteTexto, 120), bici: limpio(d.bici, 120), importe: imp, cobrado: 0, fecha: d.fecha ? dia(d.fecha) : '', hora: /^\d{2}:\d{2}$/.test(d.hora || '') ? d.hora : '', resp: limpio(d.resp, 60), proveedor: limpio(d.proveedor, 80), avisos: 0, ultimoAviso: '', perdido: '', origen: limpio(d.origen, 40), dudoso: false, creado: ahora, por: o.por || '', movido: ahora };
        if (d.tipo === 'TALLER') {
          var mx = d.maximo ? centimos(d.maximo) : 0; if (mx === null || mx < 0) return fallo('El importe máximo no es válido.');
          f.entrega = d.entrega ? dia(d.entrega) : ''; f.entregaHora = f.entrega && /^\d{2}:\d{2}$/.test(d.entregaHora || '') ? d.entregaHora : ''; f.maximo = mx; f.deja = limpio(d.deja, 200); f.llega = limpio(d.llega, 300); f.serie = limpio(d.serie, 60);
        }
        if ((d.tipo === 'TALLER' || d.tipo === 'PRESUPUESTO') && (d.trabajos || d.tbici || d.elec)) { var mt = ponTrabajos(f, d); if (mt) return fallo(mt); if (f.trabajos.length) f.importe = sumaLista(f.trabajos); }
        if (est === 'CITA' && f.fecha && f.hora && !hayHueco(st, f.fecha, f.hora)) {
          if (o.por === 'Web' && !o.forzar) return { error: 'Esa hora ya no está libre.', lleno: true };
          aviso = 'Guardada, pero esa hora ya estaba llena o cerrada.';
        } else if (pisa(st, f)) aviso = 'Guardada, pero se pisa con otra reparación en la agenda.';
        st.fichas[f.id] = f; apunta('CREAR', f.id, f.cliente, '', T.nombre + ' · ' + nombrePaso(f.tipo, f.estado), f.texto); toca1('fichas', f); break;
      }
      case 'campos': {
        var cc = o.campos || {}, algo = false, van = [], i, k, val;
        for (i = 0; i < CAMPOS_FICHA.length; i++) {
          k = CAMPOS_FICHA[i]; if (cc[k] === undefined) continue;
          val = cc[k];
          if (k === 'importe' || k === 'maximo') { val = centimos(val); if (val === null || val < 0) return fallo('El importe no es válido.'); }
          else if (k === 'cliente') { if (val && !st.clientes[val]) return fallo('No se encuentra el cliente.'); val = destino(st, val); }
          else if (k === 'fecha' || k === 'entrega' || k === 'rdia') val = val ? dia(val) : '';
          else if (k === 'hora' || k === 'entregaHora' || k === 'rhora') { val = String(val || ''); if (val && !/^\d{2}:\d{2}$/.test(val)) return fallo('La hora no es válida.'); }
          else val = limpio(val, k === 'texto' || k === 'llega' ? 300 : k === 'deja' ? 200 : 120);
          if (k === 'importe' && val < f.importe && (debia(f) || (f.tipo === 'A_FAVOR' && resto(f) > 0)) && !limpio(o.motivo) && !hace15(f.creado)) return pideMotivo(f.tipo === 'A_FAVOR' ? 'Vas a bajar el saldo a favor.' : 'Vas a bajar lo que debe.');
          if (k === 'texto' && !val) return fallo('El texto no puede quedar vacío.');
          if (val === f[k] || (!val && !f[k])) continue;
          van.push([k, val]);
        }
        // Primero se comprueba todo y después se cambia: o entra entero o no entra nada.
        for (i = 0; i < van.length; i++) {
          k = van[i][0]; val = van[i][1];
          if (o.antes && o.antes[k] !== undefined && o.antes[k] !== f[k]) aviso = 'Otra persona también cambió esta ficha. Se ha quedado lo último y lo anterior está en el historial.';
          apunta('CAMPO_' + k.toUpperCase(), f.id, f.cliente, f[k], val, k === 'importe' ? limpio(o.motivo) : ''); f[k] = val; algo = true;
        }
        if (algo) { toca1('fichas', f); if (!aviso && (cc.rdia !== undefined || cc.rhora !== undefined || cc.fecha !== undefined || cc.hora !== undefined) && pisa(st, f)) aviso = 'Guardado, pero se pisa con otra reparación en la agenda.'; } break;
      }
      case 'estado': {
        if (!TIPOS[f.tipo].pasos.some(function (p) { return p[0] === o.estado; })) return fallo('Ese paso no existe.');
        if (f.estado === o.estado) return { ok: true, tocados: [] };
        if (f.tipo === 'A_FAVOR' && o.estado === 'USADO' && resto(f) > 0) return fallo('Todavía le quedan ' + euros(resto(f)) + ' a favor.');
        if (f.estado === 'ANULADA') return fallo('Está anulada. Recupérala primero.');
        if (deudaViva(f) && !hace15(f.movido)) { if (!limpio(o.motivo)) return pideMotivo('Estaba entregada y sin pagar.'); f.debia = true; }
        if (o.estado === TIPOS[f.tipo].fin) f.debia = false;
        apunta('ESTADO', f.id, f.cliente, nombrePaso(f.tipo, f.estado), nombrePaso(f.tipo, o.estado), limpio(o.motivo));
        // El tiempo reservado con la cita se queda en la agenda cuando llega la bici.
        if (f.estado === 'CITA' && minutosDe(f) && f.fecha && f.hora) { f.rdia = f.fecha; f.rhora = f.hora; }
        var eraCita = f.estado === 'CITA'; f.estado = o.estado; f.movido = ahora; f.avisos = 0; f.ultimoAviso = ''; if (f.perdido && !entregada(f)) f.perdido = '';
        // El día de la cita deja de contar en cuanto llega la bici, aunque llegue antes de tiempo.
        if (o.fecha !== undefined) f.fecha = o.fecha ? dia(o.fecha) : ''; else if (f.fecha && (eraCita || dia(f.fecha) <= dia(ahora))) f.fecha = '';
        toca1('fichas', f); break;
      }
      case 'trabajos': {
        if (f.tipo !== 'TALLER' && f.tipo !== 'PRESUPUESTO') return fallo('Los trabajos se apuntan en una reparación o en un presupuesto.');
        if (f.estado === 'ANULADA') return fallo('Está anulada. Recupérala primero.');
        var g = { trabajos: f.trabajos }, mg = ponTrabajos(g, o); if (mg) return fallo(mg);
        var antesT = f.trabajos || [], imp2 = g.trabajos.length ? sumaLista(g.trabajos) : antesT.length ? 0 : f.importe;
        if (imp2 < f.importe && debia(f) && !limpio(o.motivo) && !hace15(f.creado)) return pideMotivo('Vas a bajar lo que debe.');
        // La lista entera se cambia de una vez: si otra persona la tocó mientras, se avisa y lo de antes queda en el historial.
        if (o.antes !== undefined && o.antes !== firmaTrabajos(antesT)) aviso = 'Otra persona también cambió los trabajos. Se ha quedado lo último y lo anterior está en el historial.';
        var res = function (l) { return limpio(l.map(function (x) { return (x.c > 1 ? x.c + ' x ' : '') + x.n + ' ' + euros(x.p * x.c); }).join(', '), 1500); };
        if (firmaTrabajos(antesT) !== firmaTrabajos(g.trabajos)) apunta('TRABAJOS', f.id, f.cliente, res(antesT), res(g.trabajos), limpio(o.motivo));
        else if (imp2 !== f.importe) apunta('CAMPO_IMPORTE', f.id, f.cliente, f.importe, imp2, limpio(o.motivo));
        ['trabajos', 'tbici', 'elec', 'minutos'].forEach(function (x) { f[x] = g[x]; }); if (o.rdia !== undefined) { if ((f.rdia || '') + (f.rhora || '') !== g.rdia + g.rhora) apunta('RESERVA', f.id, f.cliente, limpio((f.rdia || '') + ' ' + (f.rhora || '')), limpio(g.rdia + ' ' + g.rhora)); f.rdia = g.rdia; f.rhora = g.rhora; }
        f.importe = imp2; toca1('fichas', f); if (!aviso && pisa(st, f)) aviso = 'Guardado, pero se pisa con otra reparación en la agenda.'; break;
      }
      case 'hecho': {
        var tr = (f.trabajos || []).filter(function (x) { return x.k === o.k; })[0]; if (!tr) return fallo('Ese trabajo ya no está en la ficha.');
        if (!!tr.h === !o.quitar) return { ok: true, tocados: [] };
        tr.h = o.quitar ? '' : ahora; apunta(o.quitar ? 'HECHO_NO' : 'HECHO', f.id, f.cliente, '', tr.n); toca1('fichas', f); break;
      }
      case 'presu': {
        if (['ENVIADO', 'ACEPTADO', 'RECHAZADO', ''].indexOf(o.valor) < 0) return fallo('Cambio no válido.');
        if (f.tipo !== 'TALLER' || f.estado === 'ANULADA') return fallo('El presupuesto va en una reparación abierta.');
        if (((f.presu && f.presu.e) || '') === o.valor && o.valor !== 'ENVIADO') return { ok: true, tocados: [] };
        f.presu = o.valor ? { e: o.valor, fecha: ahora, cent: o.valor === 'ENVIADO' || !f.presu ? f.importe : f.presu.cent } : null;
        apunta('PRESU', f.id, f.cliente, '', { ENVIADO: 'Presupuesto enviado', ACEPTADO: 'Presupuesto aceptado', RECHAZADO: 'No acepta el presupuesto', '': 'Sin presupuesto' }[o.valor], euros(f.importe)); toca1('fichas', f); break;
      }
      case 'foto': {
        // Aquí solo se apunta. La imagen se sube aparte y se guarda en la carpeta privada de la tienda.
        if (!idBueno(o.id)) return fallo('Foto no válida.');
        var fs = f.fotos || []; if (fs.some(function (x) { return x.id === o.id; })) return { ok: true, repetida: true, tocados: [['fichas', f.id]] };
        if (fs.length >= 60) return fallo('Esta ficha ya tiene 60 fotos.');
        f.fotos = fs.concat({ id: o.id, fecha: ahora, por: o.por || '', nota: limpio(o.nota, 120), oculta: false }); apunta('FOTO', f.id, f.cliente, '', '', limpio(o.nota, 120)); toca1('fichas', f); break;
      }
      case 'fotoOculta': {
        var fo = (f.fotos || []).filter(function (x) { return x.id === o.id; })[0]; if (!fo) return fallo('No se encuentra esa foto.');
        if (fo.oculta === !o.quitar) return { ok: true, tocados: [] };
        fo.oculta = !o.quitar; apunta(o.quitar ? 'FOTO_SI' : 'FOTO_NO', f.id, f.cliente); toca1('fichas', f); break;
      }
      case 'convertir': {
        var T2 = TIPOS[o.tipo]; if (!T2) return fallo('Elige qué es.');
        var e2 = o.estado || T2.inicio; if (!T2.pasos.some(function (p) { return p[0] === e2; })) return fallo('Ese paso no existe.');
        if (f.tipo === o.tipo && f.estado === e2) return { ok: true, tocados: [] };
        if ((f.tipo === 'A_FAVOR') !== (o.tipo === 'A_FAVOR') && (f.cobrado || 0)) return fallo('Ya tiene movimientos de dinero: crea una ficha nueva.');
        if (f.estado === 'ANULADA') return fallo('Está anulada. Recupérala primero.');
        if ((f.cobrado || 0) && (o.tipo === 'TAREA' || o.tipo === 'REVISION')) return fallo('Tiene dinero cobrado y no puede pasar a ' + T2.nombre.toLowerCase() + '.');
        if (deudaViva(f)) e2 = 'ENTREGADA';
        if (debia(f) && !(o.tipo === 'VENTA' || o.tipo === 'TALLER' || o.tipo === 'PEDIDO')) return fallo('Esta ficha tiene dinero pendiente y no puede cambiar a ese tipo.');
        apunta('TIPO', f.id, f.cliente, TIPOS[f.tipo].nombre + ' · ' + nombrePaso(f.tipo, f.estado), T2.nombre + ' · ' + nombrePaso(o.tipo, e2));
        f.tipo = o.tipo; f.estado = e2; f.movido = ahora; f.avisos = 0; f.ultimoAviso = ''; if (f.perdido && !entregada(f)) f.perdido = ''; toca1('fichas', f); break;
      }
      case 'dinero': {
        if (!idBueno(o.id)) return fallo('Movimiento no válido.');
        if (st.movs[o.id]) return { ok: true, repetida: true, tocados: [['fichas', f.id]] };
        var q = centimos(o.cent); if (!q) return fallo('Pon el importe.');
        if (o.clase !== 'COBRO' && o.clase !== 'DEVOLUCION') return fallo('Movimiento no válido.');
        if (q < 0) return fallo('Pon el importe sin signo.');
        if (o.clase === 'DEVOLUCION' && q > (f.cobrado || 0)) return fallo('No se puede devolver más de lo cobrado.');
        if (f.tipo === 'A_FAVOR' && o.clase === 'COBRO' && q > resto(f)) return fallo('Solo le quedan ' + euros(resto(f)) + ' a favor.');
        var signo = o.clase === 'COBRO' ? q : -q, dudoso = false;
        if (o.clase === 'COBRO') Object.keys(st.movs).forEach(function (m) { var x = st.movs[m]; if (x.ficha === f.id && x.cent === q && !x.anula && !x.anulado && x.por !== (o.por || '') && Math.abs(new Date(x.fecha) - new Date(ahora)) < 600000) dudoso = true; });
        if (o.clase === 'COBRO' && f.importe && (f.cobrado || 0) + q > f.importe) dudoso = true;
        st.movs[o.id] = { id: o.id, opId: o.opId || '', ficha: f.id, cliente: f.cliente, fecha: ahora, clase: o.clase, cent: signo, medio: limpio(o.medio, 20), nota: limpio(o.nota), por: o.por || '', anula: '', anulado: false, dudoso: dudoso };
        tocados.push(['movs', o.id]);
        f.cobrado = (f.cobrado || 0) + signo; if (dudoso) { f.dudoso = true; aviso = 'Mira este cobro: puede estar repetido o pasarse del importe.'; }
        if (f.tipo === 'A_FAVOR') { var fin = resto(f) <= 0 ? 'USADO' : 'DISPONIBLE'; f.estado = fin; }
        apunta(o.clase, f.id, f.cliente, '', euros(q), limpio(o.medio, 20) + (o.nota ? ' · ' + limpio(o.nota) : '')); toca1('fichas', f); break;
      }
      case 'anularMov': {
        if (!idBueno(o.id)) return fallo('Movimiento no válido.');
        if (st.movs[o.id]) return { ok: true, repetida: true, tocados: [['fichas', st.movs[o.id].ficha]] };
        var mv = st.movs[o.mov]; if (!mv) return fallo('No se encuentra ese cobro.');
        if (mv.anulado || mv.anula) return fallo('Ese movimiento ya está anulado.');
        f = st.fichas[mv.ficha]; if (f.cobrado - mv.cent < 0) return fallo('Ese dinero ya se devolvió. Quita antes la devolución.');
        mv.anulado = true;
        st.movs[o.id] = { id: o.id, opId: o.opId || '', ficha: mv.ficha, cliente: mv.cliente, fecha: ahora, clase: 'ANULACION', cent: -mv.cent, medio: mv.medio, nota: limpio(o.nota), por: o.por || '', anula: mv.id, anulado: false, dudoso: false };
        tocados.push(['movs', mv.id], ['movs', o.id]);
        f.cobrado -= mv.cent; f.dudoso = false; if (f.tipo === 'A_FAVOR') f.estado = resto(f) <= 0 ? 'USADO' : 'DISPONIBLE';
        apunta('ANULACION', f.id, f.cliente, '', euros(Math.abs(mv.cent)), limpio(o.nota)); toca1('fichas', f); break;
      }
      case 'revisado': { if (!f.dudoso) return { ok: true, tocados: [] }; f.dudoso = false; apunta('REVISADO', f.id, f.cliente); toca1('fichas', f); break; }
      case 'perdido': {
        if (o.quitar) { if (!f.perdido) return { ok: true, tocados: [] }; apunta('PERDIDO_NO', f.id, f.cliente, f.perdido, ''); f.perdido = ''; f.movido = ahora; toca1('fichas', f); break; }
        if (f.perdido && f.perdido === limpio(o.motivo)) return { ok: true, tocados: [] };
        if (!debe(f)) return fallo('Esta ficha no tiene nada pendiente de cobrar.');
        if (!limpio(o.motivo)) return fallo('Escribe el motivo.');
        apunta('PERDIDO', f.id, f.cliente, '', euros(debe(f)), limpio(o.motivo)); f.perdido = limpio(o.motivo); toca1('fichas', f); break;
      }
      case 'anular': {
        if (f.estado === 'ANULADA') return { ok: true, tocados: [] };
        var reciente = hace15(f.creado);
        if (f.tipo === 'A_FAVOR' && resto(f) > 0 && !reciente && !limpio(o.motivo)) return pideMotivo('Todavía le quedan ' + euros(resto(f)) + ' a favor.');
        if (debia(f) && !(reciente && !f.cobrado)) return fallo('Un impago no se puede anular. Cóbralo, corrige el importe o dalo por perdido con su motivo.');
        apunta('ESTADO', f.id, f.cliente, nombrePaso(f.tipo, f.estado), 'Anulada', limpio(o.motivo)); f.estado = 'ANULADA'; f.movido = ahora; toca1('fichas', f); break;
      }
      case 'recuperar': { if (f.estado !== 'ANULADA') return { ok: true, tocados: [] }; f.estado = TIPOS[f.tipo].inicio; f.movido = ahora; apunta('ESTADO', f.id, f.cliente, 'Anulada', nombrePaso(f.tipo, f.estado)); toca1('fichas', f); break; }
      case 'nota': {
        if (!limpio(o.texto)) return fallo('Escribe la nota.');
        if (!f && !st.clientes[o.cliente]) return fallo('No se sabe de quién es la nota.');
        apunta('NOTA', f ? f.id : '', f ? f.cliente : o.cliente, '', '', limpio(o.texto, 2000)); if (f) toca1('fichas', f); break;
      }
      case 'aviso': { f.avisos = (f.avisos || 0) + 1; f.ultimoAviso = ahora; apunta('AVISO', f.id, f.cliente, '', '', limpio(o.clave, 20)); toca1('fichas', f); break; }
      case 'avisoNo': { if (!f.avisos) return { ok: true, tocados: [] }; f.avisos--; f.ultimoAviso = o.anterior || ''; apunta('AVISO_NO', f.id, f.cliente); toca1('fichas', f); break; }
      case 'unir': {
        var a = st.clientes[o.de], b = st.clientes[o.a];
        if (!a || !b || o.de === o.a) return fallo('Elige dos contactos distintos.');
        if (a.unido === o.a) return { ok: true, repetida: true, tocados: [['clientes', a.id], ['clientes', b.id]].concat(Object.keys(st.fichas).filter(function (x) { return st.fichas[x].cliente === b.id; }).map(function (x) { return ['fichas', x]; })) };
        if (a.unido || b.unido) return fallo('Uno de los dos ya está unido a otro contacto.');
        Object.keys(st.fichas).forEach(function (x) { var g = st.fichas[x]; if (g.cliente === a.id) { g.cliente = b.id; toca1('fichas', g); } });
        Object.keys(st.clientes).forEach(function (x) { if (st.clientes[x].unido === a.id) { st.clientes[x].unido = b.id; toca1('clientes', st.clientes[x]); } });
        if (!b.ap) b.ap = a.ap && normal(a.ap) !== normal(b.n) ? a.ap : normal(a.n) !== normal(b.n) ? a.n : '';
        if (!b.tel) b.tel = a.tel; else if (!b.tel2 && a.tel && telefono(a.tel) !== telefono(b.tel)) b.tel2 = a.tel;
        if (!b.mail) b.mail = a.mail; if (a.notas) b.notas = (b.notas ? b.notas + '\n' : '') + a.notas;
        a.unido = b.id; apunta('UNIR', '', b.id, a.n || a.ap, b.n || b.ap, a.id); toca1('clientes', a); toca1('clientes', b); break;
      }
      case 'firma': {
        if (o.momento !== 'ENTRADA' && o.momento !== 'ENTREGA') return fallo('Firma no válida.');
        if (!/^(?:[ML]\d{1,3} \d{1,3}){2,600}$/.test(String(o.trazo || ''))) return fallo('No se ha podido leer la firma. Prueba otra vez.');
        f.firmas = f.firmas || {};
        if (f.firmas[o.momento] && !hace15(f.firmas[o.momento].fecha)) return fallo('Ya está firmada.');
        f.firmas[o.momento] = { trazo: o.trazo, fecha: ahora, por: o.por || '' };
        apunta('FIRMA', f.id, f.cliente, '', o.momento === 'ENTRADA' ? 'Al dejar la bici' : 'Al recogerla'); toca1('fichas', f); break;
      }
      case 'bloqueo': {
        // Horas del taller cerradas a mano. '*' es el día entero.
        var kd = dia(o.dia), hb = Array.isArray(o.horas) ? o.horas : [];
        if (!kd || !hb.length || hb.length > 60 || !hb.every(function (h) { return h === '*' || /^\d{2}:\d{2}$/.test(h); })) return fallo('Elige el día y la hora.');
        var bl = {}, viejos = st.ajustes.bloqueos || {}, limite = sumar(dia(ahora), -7);
        Object.keys(viejos).forEach(function (x) { if (x >= limite) bl[x] = Object.assign({}, viejos[x]); });
        bl[kd] = bl[kd] || {};
        hb.forEach(function (h) { if (o.quitar) delete bl[kd][h]; else bl[kd][h] = limpio(o.motivo, 60) || 'Cerrado'; });
        if (!Object.keys(bl[kd]).length) delete bl[kd];
        st.ajustes.bloqueos = bl; apunta(o.quitar ? 'BLOQUEO_NO' : 'BLOQUEO', '', '', kd, hb.join(' '), limpio(o.motivo, 60)); tocados.push(['ajustes', 'bloqueos']); break;
      }
      case 'ajuste': {
        if (o.clave === 'reparto') {
          var rp = o.valor || {}, ln = function (x) { return (Array.isArray(x) ? x : []).map(function (n) { return limpio(n, 40); }).filter(Boolean).slice(0, 6); };
          st.ajustes.reparto = {}; Object.keys(AREAS).forEach(function (k) { st.ajustes.reparto[k] = ln(rp[k]); });
        } else if (o.clave === 'agenda' && o.por === 'Web') {
          var ga = o.valor || {}, tramos = function (x) { return Array.isArray(x) && x.length <= 6 && x.every(function (t) { return Array.isArray(t) && /^\d{2}:\d{2}$/.test(t[0]) && /^\d{2}:\d{2}$/.test(t[1]) && t[0] < t[1]; }); }, ls = function (x, re, n) { return Array.isArray(x) && x.length <= n && x.every(function (y) { return re.test(y); }); };
          if (!(ga.capacidad >= 1 && ga.capacidad <= 20 && ga.intervalo >= 15 && ga.intervalo <= 60 && tramos(ga.invierno) && tramos(ga.verano) && ls(ga.dias, /^[1-7]$/, 7) && ls(ga.cerrado, /^\d{4}-\d{2}-\d{2}$/, 400) && ls(ga.solo_manana, /^\d{2}-\d{2}$/, 60) && /^(\d{2}-\d{2})?$/.test(ga.verano_desde) && /^(\d{2}-\d{2})?$/.test(ga.verano_hasta))) return fallo('El horario que manda la web no es válido.');
          var gn = {}; Object.keys(AGENDA).forEach(function (k) { gn[k] = ga[k]; }); st.ajustes.agenda = gn;
        } else if (o.clave === 'mecanicos') {
          if (!(o.valor >= 1 && o.valor <= 10 && Math.floor(o.valor) === o.valor)) return fallo('Pon cuántas reparaciones se hacen a la vez, de 1 a 10.');
          st.ajustes.mecanicos = o.valor;
        } else if (o.clave === 'tarifa') {
          // Solo lo que la tienda cambia sobre la tarifa de serie: { id: [precio, minutos, quitado] }, y los trabajos propios.
          var vt = o.valor || {}, ct = {}, pr = Array.isArray(vt.propios) ? vt.propios : [], mal = pr.length > 150, bien = function (p, m) { return centimos(p) !== null && p >= 0 && m >= 0 && m <= 2880 && Math.floor(m) === m; };
          Object.keys(vt.cambios || {}).slice(0, 600).forEach(function (k) { var x = vt.cambios[k]; if (!/^[a-z0-9-]{2,60}$/.test(k) || !Array.isArray(x) || !bien(x[0], x[1])) mal = true; else ct[k] = [x[0], x[1], x[2] ? 1 : 0]; });
          pr = pr.map(function (x) { x = x || {}; if (!idBueno(x.id) || !limpio(x.n) || !bien(x.p, x.m)) mal = true; return { id: String(x.id), n: limpio(x.n, 80), p: x.p, m: x.m }; });
          if (mal || JSON.stringify([ct, pr]).length > 40000) return fallo('Hay un precio o un tiempo que no vale.');
          st.ajustes.tarifa = { cambios: ct, propios: pr };
        } else if (PLANTILLAS[o.clave] !== undefined) { st.plantillas[o.clave] = limpio(o.valor, 600); }
        else if (AJUSTES[o.clave] && Array.isArray(o.valor) && o.valor.length === 2 && o.valor.every(function (n) { return n >= 1 && n <= 365 && Math.floor(n) === n; }) && o.valor[0] <= o.valor[1]) { st.ajustes[o.clave] = o.valor; }
        else return fallo('Ese ajuste no es válido.');
        apunta('AJUSTE', '', '', o.clave, o.clave === 'tarifa' ? 'Tarifa del taller' : JSON.stringify(o.valor)); tocados.push(['ajustes', o.clave]); break;
      }
      default: return fallo('Cambio desconocido.');
    }
    return { ok: true, tocados: tocados, aviso: aviso };
  }
  /** Para saber si dos listas de trabajos son iguales, sin contar lo que ya está hecho. */
  function firmaTrabajos(l) { return JSON.stringify((l || []).map(function (x) { return [x.k, x.n, x.p, x.m, x.c]; })); }
  /** Si el contacto se unió a otro, el que vale. */
  function destino(st, id) { var n = 0; while (id && st.clientes[id] && st.clientes[id].unido && n++ < 10) id = st.clientes[id].unido; return id || ''; }
  function ajustesDe(st) { var r = {}; Object.keys(AJUSTES).forEach(function (k) { r[k] = (st.ajustes && st.ajustes[k]) || AJUSTES[k]; }); return r; }

  return { AREAS: AREAS, area: area, repartoDe: repartoDe, quienes: quienes, deWeb: deWeb, montaje: montaje, agendaDe: agendaDe, horasDia: horasDia, huecosDia: huecosDia, hayHueco: hayHueco, TBICI: TBICI, mecanicos: mecanicos, minutosLista: minutosLista, sumaLista: sumaLista, minutosDe: minutosDe, inicioDe: inicioDe, tramos: tramos, tramosDe: tramosDe, ocupacion: ocupacion, cabe: cabe, primerSitio: primerSitio, franjas: franjas, duracion: duracion, firmaTrabajos: firmaTrabajos, pisa: pisa, TIPOS: TIPOS, MEDIOS: MEDIOS, AJUSTES: AJUSTES, PLANTILLAS: PLANTILLAS, dia: dia, dias: dias, sumar: sumar, normal: normal, limpio: limpio, telefono: telefono, nombrePaso: nombrePaso, prometida: prometida, resto: resto, entregada: entregada, deudaViva: deudaViva, debe: debe, favor: favor, cerrada: cerrada, toca: toca, siguiente: siguiente, plantillaDe: plantillaDe, mensaje: mensaje, euros: euros, vacio: vacio, aplicar: aplicar, destino: destino, ajustesDe: ajustesDe };
})();
