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
    PRESUPUESTO: { nombre: 'Presupuesto', inicio: 'POR_HACER', fin: 'RECHAZADO', pasos: [['POR_HACER', 'Por hacer'], ['ENVIADO', 'Enviado'], ['RECHAZADO', 'No lo quiere'], ['ARCHIVADO', 'Archivado']] },
    ENVIO: { nombre: 'Pedido web', inicio: 'POR_PREPARAR', fin: 'ENVIADO', pasos: [['POR_PREPARAR', 'Por preparar'], ['PREPARADO', 'Preparado'], ['ENVIADO', 'Enviado']] },
    GARANTIA: { nombre: 'Garantía', inicio: 'POR_TRAMITAR', fin: 'ENTREGADA', pasos: [['POR_TRAMITAR', 'Por tramitar'], ['TRAMITADA', 'Tramitada'], ['RESUELTA', 'Resuelta'], ['ENTREGADA', 'Entregada']] },
    REVISION: { nombre: 'Revisión', inicio: 'PENDIENTE', fin: 'HECHA', pasos: [['PENDIENTE', 'Por ofrecer'], ['HECHA', 'Hecha']] },
    A_FAVOR: { nombre: 'A favor', inicio: 'DISPONIBLE', fin: 'USADO', pasos: [['DISPONIBLE', 'Disponible'], ['USADO', 'Usado']] },
    TAREA: { nombre: 'Tarea', inicio: 'PENDIENTE', fin: 'HECHA', pasos: [['PENDIENTE', 'Pendiente'], ['HECHA', 'Hecha']] }
  };
  var MEDIOS = [['EFECTIVO', 'Efectivo'], ['TARJETA', 'Tarjeta'], ['BIZUM', 'Bizum'], ['TRANSFERENCIA', 'Transferencia'], ['FINANCIADO', 'Financiado']];
  // Días sin moverse a partir de los que un trabajo vuelve a tocaros: [primer aviso, urgente].
  var AJUSTES = { recoger: [3, 7], deuda: [7, 30], proveedor: [17, 30], presupuesto: [7, 20], taller: [3, 7],
    // Presupuestos: días desde que se manda hasta cada contacto, días sin respuesta para archivarlo y días que se mantiene el precio.
    seguimiento: { taller: [1, 3, 7], venta: [2, 7, 12], archivo: 15, valeTaller: 30, valeVenta: 15 },
    // Aviso de la próxima revisión: apagado hasta que administración lo encienda. meses: a los cuántos toca según el trabajo (texto: la revisión que solo está escrita). tope: cuántos se enseñan al día.
    revisiones: { ver: false, tope: 5, cita: '', meses: { 'rev-basica': 6, 'rev-media': 12, 'rev-completa': 12, 'rep-completa': 12, 'horquilla-retenes': 12, 'horquilla-completa': 12, 'amortiguador-aire': 12, 'amortiguador-completo': 12, texto: 12 } } };
  // Por qué se pierde un presupuesto.
  var NOES = { PRECIO: 'Por el precio', PLAZO: 'Por el plazo', OTRO_SITIO: 'Lo ha comprado o arreglado en otro sitio', NO_NECESITA: 'Ya no lo necesita', NO_CONTESTA: 'No contesta', OTRO: 'Otro motivo' };
  // Horario del taller y bicis por hueco. Cuando la web está conectada manda el suyo y sustituye a este.
  var AGENDA = { capacidad: 2, intervalo: 30, invierno: [['09:30', '13:30'], ['17:00', '20:00']], verano: [['09:30', '13:30'], ['17:30', '20:30']], dias: [1, 2, 3, 4, 5], verano_desde: '', verano_hasta: '', cerrado: [], solo_manana: ['12-24', '12-31'] };
  var PLANTILLAS = {
    LISTA: 'Hola {nombre}, tu bici ya está lista. Puedes pasar a recogerla cuando quieras.{importe} {tienda}',
    RECIBIDO: 'Hola {nombre}, ya ha llegado lo que pediste: {texto}. Te lo guardamos en la tienda.{importe} {tienda}',
    RECOGER: 'Hola {nombre}, te recordamos que tienes esto listo en la tienda: {texto}.{importe} {tienda}',
    DEUDA: 'Hola {nombre}, te escribimos por un pago pendiente de {pendiente} ({texto}). Cuando puedas, pásate o haznos un Bizum. Gracias. {tienda}',
    PRESUPUESTO: 'Hola {nombre}, ¿pudiste ver el presupuesto que te pasamos? {texto}, {total}. Puedes verlo y contestar aquí: {enlace} Si tienes alguna duda, dinos. {tienda}',
    REVISION: 'Hola {nombre}, ya toca la revisión de tu bici ({texto}). ¿Qué día te viene bien traerla? {tienda}',
    SEG_2: 'Hola {nombre}, ¿has podido pensar lo del presupuesto? {texto}, {total}.{validez} Puedes verlo y contestar aquí: {enlace} Si quieres cambiar algo, lo miramos. {tienda}',
    SEG_3: 'Hola {nombre}, no te molestamos más con el presupuesto: {texto}, {total}.{validez} Si te interesa, puedes verlo y contestar aquí: {enlace} {tienda}',
    PRESU_VENTA: 'Hola {nombre}, este es el presupuesto que nos pediste:\n{lineas}\nTotal: {total}, IVA incluido.{validez} Si quieres que te lo preparemos, acéptalo aquí: {enlace}\nGuarda el enlace: con él puedes ver después cómo va lo que nos has pedido. {tienda}',
    PRESU_RECOGER: 'Hola {nombre}, puedes pasar a recoger tu bici cuando quieras. No le hemos hecho la reparación del presupuesto.{importe} {tienda}',
    PRESU_TALLER: 'Hola {nombre}, este es el presupuesto para tu bici:\n{lineas}\nTotal: {total}, IVA incluido.{validez} Si al abrirla hace falta algo más, te avisamos antes. Si te parece bien, acéptalo aquí y nos ponemos con ella: {enlace}\nGuarda el enlace: con él puedes ver después cómo va la reparación. {tienda}',
    AVANCE: 'Hola {nombre}, te contamos cómo va tu bici. {avance} {tienda}',
    CITA: 'Hola {nombre}, {cuando} tienes cita de taller.{cancelar} {tienda}',
    RECEPCION: 'Hola {nombre}, ya tenemos tu bici en el taller. Mira si lo que hemos apuntado está bien y confírmalo aquí: {enlace}\nGuarda el enlace: con él puedes ver cuando quieras cómo va la reparación. {tienda}',
    EXTRA: 'Hola {nombre}, al ponernos con tu bici hemos visto algo más:\n{nuevas}\nSon {suma} más y el total quedaría en {total}, IVA incluido. Dinos aquí si lo hacemos: {enlace}\nCon ese mismo enlace puedes ver cuando quieras cómo va la reparación. {tienda}',
    ESTADO: 'Hola {nombre}, aquí puedes ver cómo va lo tuyo ({texto}): {enlace}\nGuarda el enlace y vuelve a abrirlo cuando quieras. {tienda}',
    REV_AVISO: 'Hola {nombre}, hace {meses} que le hicimos esto a tu bici ({bici}) en el taller: {trabajo}. Ya le toca otra revisión.{cita}\n{baja}\n{tienda}',
    LIBRE: 'Hola {nombre}, '
  };
  // Mensajes que llevan el enlace del cliente.
  var CON_ENLACE = ['ESTADO', 'RECEPCION', 'EXTRA', 'PRESU_TALLER', 'PRESU_VENTA', 'PRESUPUESTO', 'SEG_2', 'SEG_3'];
  var CAMPOS_FICHA = ['texto', 'cliente', 'clienteTexto', 'bici', 'importe', 'fecha', 'hora', 'resp', 'proveedor', 'entrega', 'entregaHora', 'maximo', 'deja', 'llega', 'serie', 'rdia', 'rhora', 'minutos'];
  var CAMPOS_CLIENTE = ['n', 'ap', 'tel', 'tel2', 'mail', 'dni', 'nac', 'dir', 'cp', 'pob', 'prov', 'notas'];
  var PROVINCIAS = ['', 'Álava', 'Albacete', 'Alicante', 'Almería', 'Ávila', 'Badajoz', 'Illes Balears', 'Barcelona', 'Burgos', 'Cáceres', 'Cádiz', 'Castellón', 'Ciudad Real', 'Córdoba', 'A Coruña', 'Cuenca', 'Girona', 'Granada', 'Guadalajara', 'Gipuzkoa', 'Huelva', 'Huesca', 'Jaén', 'León', 'Lleida', 'La Rioja', 'Lugo', 'Madrid', 'Málaga', 'Murcia', 'Navarra', 'Ourense', 'Asturias', 'Palencia', 'Las Palmas', 'Pontevedra', 'Salamanca', 'Santa Cruz de Tenerife', 'Cantabria', 'Segovia', 'Sevilla', 'Soria', 'Tarragona', 'Teruel', 'Toledo', 'Valencia', 'Valladolid', 'Bizkaia', 'Zamora', 'Zaragoza', 'Ceuta', 'Melilla'];
  var BORRADO = 'Cliente borrado';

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
  function provinciaDe(cp) { return /^\d{5}$/.test(cp || '') ? PROVINCIAS[Number(cp.slice(0, 2))] || '' : ''; }
  function documento(s) { return String(s || '').toUpperCase().replace(/[\s.\-]/g, ''); }
  /** Solo dice que está mal un DNI o NIE cuya letra no cuadra. Un pasaporte o un CIF se dan por buenos. */
  function dniMal(s) { var m = /^([XYZ]?)(\d{7,8})([A-Z])$/.exec(documento(s)); if (!m || (m[1] ? m[2].length !== 7 : m[2].length !== 8)) return false; return 'TRWAGMYFPDXBNJZSQVHLCKE'[Number((m[1] ? 'XYZ'.indexOf(m[1]) : '') + m[2]) % 23] !== m[3]; }
  /** Lo que conviene mirar en los datos de un cliente. No impide guardar. */
  function revisaCliente(v) {
    return [[v.tel && telefono(v.tel).length < 9, 'Ese teléfono no parece completo.'], [v.dni && dniMal(v.dni), 'La letra del DNI no cuadra. Compruébalo.'], [v.mail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.mail), 'Ese correo no parece completo.'], [v.cp && !/^\d{5}$|^\d{4}-\d{3}$/.test(v.cp), 'El código postal no parece completo.']].filter(function (x) { return x[0]; }).map(function (x) { return x[1]; }).join(' ');
  }
  /**
   * Quita de un texto los datos de esas personas y cualquier teléfono, correo o DNI. Con «bici», deja los nombres de una sola
   * palabra: «Orbea rosa» no habla de Rosa. Las medidas, referencias y códigos de barras no se tocan.
   */
  function limpiador(cs) {
    var frases = [], solas = [], sueltas = [], cifras = [], SEP = '[\\s.\\-()/]*', L = 'A-Za-zÀ-ÖØ-öø-ÿ0-9', V = { a: 'aáàâãä', e: 'eéèêë', i: 'iíìîï', o: 'oóòôõö', u: 'uúùûü', n: 'nñ', c: 'cç' };
    var NO = ['del', 'las', 'los', 'san', 'santa', 'club', 'ciclista', 'ciclismo', 'peña', 'bici', 'bicis', 'rueda', 'ruedas', 'cadena', 'freno', 'frenos', 'sin', 'con', 'casa', 'taller', 'tienda', 'cliente', 'clienta', 'web'].map(normal);
    // Nombres que también son un color o una pieza: solo se quitan con mayúscula.
    var DOBLE = ['rosa', 'blanca', 'blanco', 'negro', 'negra', 'rojo', 'roja', 'azul', 'verde', 'gris', 'amarillo', 'violeta', 'celeste', 'plata', 'oro', 'luz', 'sol', 'mar', 'paz', 'rubio', 'moreno', 'largo', 'corto', 'nuevo', 'nueva', 'bravo', 'pequeño', 'pequeña', 'grande', 'chico', 'chica', 'viejo', 'vieja', 'gordo', 'gorda', 'flaco', 'flaca', 'fino', 'fina', 'alto', 'alta', 'bajo', 'marco', 'naranja', 'morado', 'marrón', 'eléctrico', 'eléctrica', 'manillar', 'sillín', 'pedal', 'plato', 'piñón', 'cable', 'casco', 'cuadro', 'horquilla', 'potencia', 'puño', 'cubierta', 'cámara', 'radio', 'eje', 'buje', 'cadenas', 'scott', 'cube', 'orbea', 'trek', 'giant', 'specialized', 'amflow', 'shimano', 'sram', 'mercurio', 'conor'].map(normal);
    var letras = function (x) { return normal(x).replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/ /g, '\\s+').replace(/[aeiounc]/g, function (y, k, t) { return t[k - 1] === '\\' ? y : '[' + V[y] + ']'; }); };
    cs.forEach(function (c) {
      ['n', 'ap'].forEach(function (k) {
        var x = String(c[k] || '').trim(), p = x.split(/\s+/); if (x.length < 3 || x === BORRADO || x === 'Sin nombre') return;
        if (p.length > 1) frases.push(x); if (p.length > 2) frases.push(p.slice(0, 2).join(' '), p.slice(1).join(' '), p[0] + ' ' + p[2]);
        x = x.replace(/^[^A-Za-zÀ-ÿ0-9]+|[^A-Za-zÀ-ÿ0-9.]+$/g, ''); if (/^[A-Za-zÀ-ÿ]+\.$/.test(x)) x = x.slice(0, -1);
        if (p.length === 1 && x.length >= 3 && NO.indexOf(normal(x)) < 0 && DOBLE.indexOf(normal(x)) < 0) solas.push(x);
        p.forEach(function (y) { y = y.replace(/^[^A-Za-zÀ-ÿ0-9]+/, '').replace(/^([A-Za-zÀ-ÿ]+)[^A-Za-zÀ-ÿ0-9]+$/, '$1'); if (/[^A-Za-zÀ-ÿ]/.test(y) && y.length >= 4 && /[A-Za-zÀ-ÿ]/.test(y)) solas.push(y); y.split(/[^A-Za-zÀ-ÿ]+/).forEach(function (z) { if (z.length >= 3 && NO.indexOf(normal(z)) < 0) sueltas.push(z); }); });
      });
      ['mail', 'dir'].forEach(function (k) { if (String(c[k] || '').trim().length >= 3) frases.push(c[k]); });
      if (documento(c.dni).length >= 6 && documento(c.dni).replace(/\D/g, '').length >= 5) cifras.push(documento(c.dni));
      ['tel', 'tel2'].forEach(function (k) { var d = telefono(c[k]); if (d.length >= 6) cifras.push(d); if (d.length > 9) cifras.push(d.slice(-9)); });
    });
    var une = function (l, g, f) { l = l.filter(function (x, i) { return x && l.indexOf(x) === i; }).sort(function (a, b) { return b.length - a.length; }); return l.length ? new RegExp('(^|[^' + L + '])(?:' + l.map(f).join('|') + ')(?![' + L + '])', g) : null; };
    var reF = une(frases, 'gi', letras), reU = une(solas, 'gi', letras), reC = une(cifras, 'gi', function (x) { return '(?:\\+|00)?' + (/^\d{9}$/.test(x) ? '(?:\\d{2,3}' + SEP + ')?' : '') + x.split('').join(SEP); });
    // Una palabra suelta solo se quita si va con mayúscula, como un nombre.
    var reS = une(sueltas, 'g', function (x) { var m = letras(x), a = normal(x)[0], una = (V[a] || a).toUpperCase(); return '(?=[' + una + '])(?:' + m.replace(/^\[[^\]]*\]|^./, '[' + una + ']') + '|' + m.toUpperCase() + ')'; });
    var X = '$1[borrado]', LISTA = /(?:pedido(?: web)?|ref\.?|referencia|serie|ean|cuadro|c[oó]digo|art[ií]culo|factura|n[ºo°]\.?)[\s:#nº.]*$/i;
    return function (t, bici) {
      t = String(t === null || t === undefined ? '' : t);
      t = t.replace(/[^\s@<>(),;]+@[^\s@<>(),;]+\.[A-Za-z]{2,}/g, '[borrado]');
      [reF, reC, bici ? null : reU, bici ? null : reS].forEach(function (re) { if (re) t = t.replace(re, X).replace(re, X); });
      // Teléfonos de otros: nueve cifras escritas como se escribe un teléfono, o con el + de fuera. Un número de pedido o de serie, no.
      t = t.replace(/(^|[^\d+])((?:(?:\+|00)34[\s.\-]?)?[6-9]\d{2}(?:\d{6}|([\s.\-])\d{3}\3\d{3}|([\s.\-])\d{2}\4\d{2}\4\d{2}|[\s.\-]\d{6}))(?!\d)/g, function (x, a, b, s1, s2, k, todo) { var de = todo.slice(0, k) + a; return (!/^[+0]/.test(b) && LISTA.test(de)) || (s2 && (/^700/.test(b) || /(?:cubiertas?|ruedas?|c[aá]maras?|llantas?)\s*$/i.test(de))) ? x : a + '[borrado]'; });
      t = t.replace(/(^|[^\d+])\+\d(?:[\s.\-]?\d){7,13}(?!\d)/g, X);
      return t.replace(/(^|[^A-Za-z0-9])(\d{8}|[XYZxyz]\d{7})(-?[A-Za-z]| [A-Z])(?![A-Za-z0-9])/g, function (x, a, b, c) { return dniMal(b + c) ? x : a + '[borrado]'; });
    };
  }
  /** Por qué no se pueden borrar todavía los datos de un cliente, o vacío si se puede. */
  function impideOlvidar(st, id) {
    var l = Object.keys(st.fichas).map(function (k) { return st.fichas[k]; }).filter(function (f) { return destino(st, f.cliente) === id; });
    var deuda = l.reduce(function (a, f) { return a + (debia(f) ? resto(f) : 0); }, 0), fav = l.reduce(function (a, f) { return a + favor(f); }, 0), ab = l.filter(function (f) { return !cerrada(f); }).length;
    return deuda > 0 ? 'Debe ' + euros(deuda) + '. Los impagados no se borran: primero hay que cobrarlo.' : fav > 0 ? 'Tiene ' + euros(fav) + ' a su favor. Devuélvelo antes.' : ab ? 'Tiene ' + (ab === 1 ? 'una ficha abierta' : ab + ' fichas abiertas') + '. Ciérralas antes.' : '';
  }
  // Los datos personales de un cliente se guardan cinco años desde la última vez que hubo algo con él (José Mari, 25/12/2026).
  var ANOS_CLIENTE = 5;
  /** Clientes sin nada nuevo en cinco años y sin nada pendiente: [{ id, ultima }]. No borra: lo hace administración con «olvidar». */
  function clientesVencidos(st, hoy) {
    var limite = (+hoy.slice(0, 4) - ANOS_CLIENTE) + hoy.slice(4), ult = {};
    var ve = function (id, l) { id = destino(st, id); if (id) l.forEach(function (v) { var d = v ? dia(v) : ''; if (d && d > (ult[id] || '')) ult[id] = d; }); };
    Object.keys(st.clientes).forEach(function (k) { var c = st.clientes[k]; ve(k, [c.creado, c.act]); });
    Object.keys(st.fichas).forEach(function (k) { var f = st.fichas[k]; ve(f.cliente, [f.creado, f.act, f.movido, f.fecha, f.entrega]); });
    Object.keys(st.movs).forEach(function (k) { var m = st.movs[k], f = st.fichas[m.ficha]; ve((f && f.cliente) || m.cliente, [m.fecha]); });
    return Object.keys(ult).filter(function (id) { var c = st.clientes[id]; return c && !c.unido && !c.borrado && ult[id] < limite && !impideOlvidar(st, id); })
      .sort(function (a, b) { return ult[a] < ult[b] ? -1 : 1; }).map(function (id) { return { id: id, ultima: ult[id] }; });
  }
  function nombrePaso(tipo, estado) {
    if (estado === 'ANULADA') return 'Anulada';
    var p = TIPOS[tipo] ? TIPOS[tipo].pasos.filter(function (x) { return x[0] === estado; })[0] : null;
    return p ? p[1] : estado;
  }

  // ---------- Quién lo lleva ----------
  // Cada parte del trabajo tiene sus personas, y la ficha cambia de manos sola según avanza. «Lo lleva», si se pone, manda.
  var AREAS = { recepcion: 'Recepción de taller y citas', taller: 'Taller, recambios y montaje', proveedores: 'Pedidos a proveedores', atencion: 'Atención al cliente, garantías y pedidos web' };
  function area(f) {
    if (f.tipo === 'TAREA') return interno(f) ? 'taller' : papeles(f) ? 'atencion' : '';
    if (f.espera) return 'proveedores';
    // Hablar con el cliente de un presupuesto no es cosa del taller.
    if (f.estado !== 'CITA' && (presuVivo(f) || presuNo(f))) return 'atencion';
    if (f.tipo === 'TALLER' && !debe(f)) { if (f.estado === 'CITA') return 'recepcion'; if (['ENTRADA', 'EN_MARCHA', 'ESPERA_PIEZA'].indexOf(f.estado) >= 0) return 'taller'; }
    if (f.tipo === 'PEDIDO' && (f.estado === 'POR_PEDIR' || f.estado === 'PEDIDO')) return 'proveedores';
    if (montaje(f) && (f.estado === 'POR_PREPARAR' || f.estado === 'RESERVADA')) return 'taller';
    return 'atencion';
  }
  function repartoDe(st) { var g = (st.ajustes && st.ajustes.reparto) || {}, r = {}; Object.keys(AREAS).forEach(function (k) { r[k] = g[k] || []; }); return r; }
  /** Nombres de quienes lo llevan ahora. Vacío: cualquiera. */
  function quienes(f, st) { return f.resp ? [f.resp] : area(f) ? repartoDe(st)[area(f)] : []; }
  // El color de cada persona. El que no se elige se pone solo, por orden y sin repetir mientras queden.
  var COLORES = ['rosa', 'azul', 'verde', 'naranja', 'morado', 'turquesa', 'amarillo', 'gris'];
  function coloresDe(st, equipo) {
    var g = (st.ajustes && st.ajustes.colores) || {}, r = {}, usados = {}, l = (equipo || []).slice();
    l.forEach(function (n) { if (COLORES.indexOf(g[n]) >= 0) { r[n] = g[n]; usados[g[n]] = 1; } });
    l.forEach(function (n, i) { if (!r[n]) { r[n] = COLORES.filter(function (c) { return !usados[c]; })[0] || COLORES[i % COLORES.length]; usados[r[n]] = 1; } });
    return r;
  }
  // ---------- Tableros ----------
  // Cada uno con sus columnas. Una ficha está en una sola; '' es que no va en el tablero y sale debajo, en la lista.
  var TABLEROS = {
    taller: [['ENTRADA', 'Entrada'], ['EN_MARCHA', 'En marcha'], ['ESPERA_PIEZA', 'Espera pieza'], ['LISTA', 'Lista']],
    presu: [['HACER', 'Por hacer'], ['ENVIADO', 'Enviado'], ['PREGUNTAR', 'Toca preguntar'], ['CONTESTA', 'Ha contestado']],
    pedidos: [['PEDIR', 'Por pedir o preparar'], ['ESPERA', 'Esperando al proveedor'], ['ENTREGAR', 'Para entregar o enviar'], ['PAPELES', 'Ticket o factura']],
    cobros: [['D30', 'Menos de 30 días'], ['D90', 'De 30 a 90 días'], ['MAS', 'Más de 90 días'], ['FAVOR', 'A favor del cliente']],
    mio: [['TIENDA', 'Por hacer'], ['ESPERA', 'Esperando a otros'], ['LUEGO', 'Más adelante']]
  };
  function columna(tab, f, hoy, aj) {
    if (f.dudoso && tab !== 'mio') return '';
    var t = toca(f, hoy, aj), d;
    if (tab === 'taller') return f.tipo === 'TALLER' && ['ENTRADA', 'EN_MARCHA', 'ESPERA_PIEZA', 'LISTA'].indexOf(f.estado) >= 0 ? f.estado : '';
    if (tab === 'presu') return f.acep && f.tipo === 'PRESUPUESTO' || f.duda ? 'CONTESTA' : f.tipo === 'PRESUPUESTO' && f.estado === 'POR_HACER' ? 'HACER' : presuVivo(f) ? (t.bloque === 'TIENDA' && t.accion === 'recordar' ? 'PREGUNTAR' : 'ENVIADO') : '';
    if (tab === 'pedidos') {
      if (f.espera) return f.espera.mano && !papeles(f) ? 'PEDIR' : 'ESPERA';
      if (papeles(f)) return 'PAPELES';
      return { 'PEDIDO.POR_PEDIR': 'PEDIR', 'ENVIO.POR_PREPARAR': 'PEDIR', 'VENTA.RESERVADA': 'PEDIR', 'PEDIDO.PEDIDO': 'ESPERA', 'PEDIDO.RECIBIDO': 'ENTREGAR', 'VENTA.LISTA': 'ENTREGAR', 'ENVIO.PREPARADO': 'ENTREGAR' }[f.tipo + '.' + f.estado] || '';
    }
    if (tab === 'cobros') { if (debe(f)) { d = dias(f.movido, hoy); return d >= 90 ? 'MAS' : d >= 30 ? 'D90' : 'D30'; } return favor(f) ? 'FAVOR' : ''; }
    if (tab === 'mio') return f.dudoso || t.bloque === 'TIENDA' ? 'TIENDA' : t.bloque === 'LUEGO' ? 'LUEGO' : 'ESPERA';
    return '';
  }
  /** Lo que suma una ficha en la cabecera de su columna, en céntimos. */
  function sumaCol(tab, f) { return tab === 'cobros' ? debe(f) || favor(f) : tab === 'presu' ? (f.tipo === 'PRESUPUESTO' ? f.importe : (f.presu && f.presu.cent) || f.importe) || 0 : 0; }
  function interno(f) { return f.tipo === 'TAREA' && !!f.interno; }
  function deWeb(f) { return /^web:/.test(f.origen || ''); }
  function montaje(f) { return /^web:[^:]*:bici/.test(f.origen || ''); }
  /** El ticket o la factura de un pedido web, o su abono si se canceló con la factura ya hecha. */
  function papeles(f) { return f.tipo === 'TAREA' && /^web:[^:]*:(factura|abono)$/.test(f.origen || ''); }
  /** Las demás fichas del mismo pedido web. */
  function delPedido(st, f) { var m = /^web-p-([A-Za-z0-9]+)-(bici|resto|factura)$/.exec(f.id); return !m ? [] : ['bici', 'resto', 'factura'].filter(function (x) { return x !== m[2]; }).map(function (x) { return st.fichas['web-p-' + m[1] + '-' + x]; }).filter(Boolean); }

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
    var t = cuentan(l).filter(function (x) { return !x.z; }), n = t.reduce(function (a, x) { return a + x.m * x.c; }, 0);
    return n ? n + (elec || t.length > 3 ? MARGEN : 0) : 0;
  }
  // En una lista de trabajos, z: 1 es una pieza: tiene precio y no tiempo. a dice que se añadió con la bici ya en el taller:
  // P sin contestar, S el cliente dice que sí, V se hace sin preguntar, N no lo quiere (no cuenta, pero se queda a la vista).
  function cuentan(l) { return (l || []).filter(function (x) { return x.a !== 'N'; }); }
  function deInicio(l) { return (l || []).filter(function (x) { return !x.a; }); }
  function porAceptar(f) { return (f.trabajos || []).filter(function (x) { return x.a === 'P'; }); }
  function anadidos(f) { return (f.trabajos || []).filter(function (x) { return x.a && x.a !== 'N'; }); }
  function sumaLista(l) { return cuentan(l).reduce(function (a, x) { return a + x.p * x.c; }, 0); }
  function minutosDe(f) { return f.minutos || minutosLista(f.trabajos, f.elec); }
  /** Desde cuándo ocupa la agenda: [día, hora], o null si no ocupa. Esperando pieza o ya lista, deja libre su sitio. */
  function inicioDe(f) {
    // Trabajo interno, como montar bicis para la exposición: ocupa la agenda y no tiene cliente ni precio.
    if (interno(f)) return f.estado === 'PENDIENTE' && f.minutos && f.fecha && f.hora ? [f.fecha, f.hora] : null;
    if (f.tipo !== 'TALLER' || !minutosDe(f) || presuNo(f)) return null;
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
  /** Una hora está llena cuando no quedan mecánicos, o cuando se ha reservado para trabajo interno. */
  function llena(l, mec) { return !!l && (l.length >= mec || l.some(interno)); }
  /** Qué hay reservado y dónde, para saber si algo se mueve al cerrar horas: { ficha: 'huecos' }. */
  function sitios(st, desde) { var r = {}; Object.keys(st.fichas).forEach(function (id) { var t = tramosDe(st, st.fichas[id]).filter(function (x) { return x.slice(0, 10) >= desde; }); if (t.length) r[id] = t.join(','); }); return r; }
  function movidos(st, antes, desde) {
    var a = sitios(st, desde), l = Object.keys(antes).filter(function (id) { return a[id] !== antes[id]; }).map(function (id) { var f = st.fichas[id], c = st.clientes[f.cliente]; return (c && (c.n || c.ap)) || f.clienteTexto || f.texto; });
    return l.length ? 'Ojo: ' + (l.length === 1 ? 'se ha movido el trabajo reservado de ' : 'se han movido ' + l.length + ' trabajos reservados: ') + l.slice(0, 4).join(', ') + (l.length > 4 ? '…' : '') + '. Míralo en la agenda.' : '';
  }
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
      x.libres = x.cerrado || x.fuera || llena(x.trabajos, mec) ? 0 : Math.max(0, ag.capacidad - x.citas.length - otras); return x;
    });
  }
  function hayHueco(st, k, hora, oc) { return huecosDia(st, k, oc).some(function (x) { return x.hora === hora && x.libres > 0; }); }
  /** Cabe entera esa reparación empezando ahí, sin pisar otra. */
  function cabe(st, k, h, min, menos, oc, solo) {
    oc = oc || ocupacion(st, menos); var t = tramos(st, k, h, min), mec = mecanicos(st);
    return t.length >= Math.ceil(min / agendaDe(st).intervalo) && t[0] === k + ' ' + h && t.every(function (x) { return solo ? !oc[x] : !llena(oc[x], mec); });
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
    var r = [], ks = {}, i, x, y, k, v = {}; (viejos || []).forEach(function (z) { v[z.k] = z; });
    for (i = 0; i < l.length; i++) {
      x = l[i] || {}; k = String(x.k || ''); y = { k: k, id: limpio(x.id, 40), n: limpio(x.n, 120), p: centimos(x.p || 0), m: Number(x.m || 0), c: Number(x.c || 1), h: (v[k] && v[k].h) || '' };
      if (x.z || (v[k] && v[k].z)) { y.z = 1; y.m = 0; }
      // Lo que el mecánico ha ido marcando dentro del trabajo no se pierde al cambiar precios u otros trabajos.
      if (v[k] && v[k].s && v[k].id === y.id) y.s = v[k].s;
      // Lo que no quiso no se cambia desde aquí. Si se encarece o cambia algo que ya había aceptado, vuelve a estar sin contestar.
      if (v[k] && v[k].a === 'N') continue;
      if (v[k] && v[k].a) y.a = v[k].a === 'S' && (v[k].n !== y.n || y.p * y.c > v[k].p * v[k].c) ? 'P' : v[k].a;
      if (!/^[A-Za-z0-9_-]{1,40}$/.test(k) || ks[k] || !y.n || y.p === null || y.p < 0 || !(y.m >= 0 && y.m <= 2880) || Math.floor(y.m) !== y.m || !(y.c >= 1 && y.c <= 50) || Math.floor(y.c) !== y.c) return null;
      ks[k] = 1; r.push(y);
    }
    return sumaLista(r) <= 100000000 ? r.concat((viejos || []).filter(function (z) { return z.a === 'N'; })) : null;
  }
  var TBICI = { carretera: 'Carretera', gravel: 'Gravel', rigida: 'Montaña rígida', doble: 'Doble suspensión', urbana: 'Paseo o urbana', infantil: 'Infantil' };
  /** Pone en la ficha los trabajos, el tipo de bici, el tiempo y la reserva. Devuelve un texto si algo no vale; entonces no cambia nada. */
  function ponTrabajos(f, d) {
    var l = limpiaTrabajos(d.trabajos || [], f.trabajos), m = Number(d.minutos || 0);
    if (!l) return 'Hay un trabajo o una pieza que no es válida. Mira los precios y los tiempos.';
    if (!(m >= 0 && m <= 14400) || Math.floor(m) !== m) return 'El tiempo no es válido.';
    if (d.tbici && !Object.prototype.hasOwnProperty.call(TBICI, d.tbici)) return 'El tipo de bici no es válido.';
    f.trabajos = l; f.tbici = d.tbici || ''; f.elec = !!d.elec; f.minutos = m;
    if (d.rdia !== undefined) { f.rdia = d.rdia ? dia(d.rdia) : ''; f.rhora = f.rdia && /^\d{2}:\d{2}$/.test(d.rhora || '') ? d.rhora : ''; if (!f.rhora) f.rdia = ''; }
    return '';
  }
  function duracion(m) { var h = Math.floor(m / 60), r = m % 60; return h ? h + ' h' + (r ? ' ' + r + ' min' : '') : r + ' min'; }

  // ---------- El tiempo de cada reparación ----------
  // f.reloj = { s: segundos ya contados, ini y por: solo mientras está en marcha, rev: segundos de una vez que se quedó olvidado }.
  // Mide trabajos, no personas: al parar no queda escrito quién fue.
  var OLVIDO = 4 * 3600;
  function relojCorre(f) { return !!(f.reloj && f.reloj.ini); }
  function relojSeg(f, ahora) { var g = f.reloj || {}; return (g.s || 0) + (g.ini ? Math.max(0, Math.round((new Date(ahora) - new Date(g.ini)) / 1000)) : 0); }
  /** Más de cuatro horas seguidas es que nadie lo paró: ese rato no se suma y se pide el de verdad. */
  function paraReloj(f, ahora) {
    if (!relojCorre(f)) return false; var g = f.reloj, v = Math.max(0, Math.round((new Date(ahora) - new Date(g.ini)) / 1000)), n = { s: g.s || 0 };
    if (g.rev) n.rev = g.rev; if (v > OLVIDO) n.rev = v; else n.s += v; f.reloj = n; return true;
  }
  /** Lo que se tarda de verdad, por trabajo, frente a lo previsto. Con varios trabajos en una bici, el tiempo se reparte según lo previsto. */
  function tiempos(st, hoy, d) {
    var desde = sumar(dia(hoy), -(d || 365)), m = {}, t = { n: 0, real: 0, prev: 0, mano: 0, revisar: 0, lista: [] };
    Object.keys(st.fichas).forEach(function (id) {
      var f = st.fichas[id], g = f.reloj, l, prev; if (!g || g.ini || f.tipo !== 'TALLER' || (f.estado !== 'LISTA' && f.estado !== 'ENTREGADA') || dia(f.movido) < desde) return;
      if (g.rev) { t.revisar++; return; } if (!(g.s > 0)) return;
      l = cuentan(f.trabajos).filter(function (x) { return !x.z && x.n !== 'Lo que ya estaba apuntado'; }); if (!l.length) return;
      prev = l.reduce(function (a, x) { return a + x.m * x.c; }, 0); t.n++;
      l.forEach(function (x) {
        var k = x.id || normal(x.n), q = m[k] = m[k] || { n: x.n, veces: 0, real: 0, prev: 0, mano: 0 }, real = g.s / 60 * (prev ? x.m * x.c / prev : 1 / l.length);
        q.veces += x.c; q.real += real; q.prev += x.m * x.c; q.mano += x.p * x.c; t.real += real; t.prev += x.m * x.c; t.mano += x.p * x.c;
      });
    });
    var hora = function (q) { return q.real >= 1 ? Math.round(q.mano / (q.real / 60)) : null; };
    t.lista = Object.keys(m).map(function (k) { var q = m[k]; return { n: q.n, veces: q.veces, real: Math.round(q.real / q.veces), prev: Math.round(q.prev / q.veces), hora: hora(q) }; }).sort(function (a, b) { return (a.hora === null) - (b.hora === null) || a.hora - b.hora; }).slice(0, 60);
    t.hora = hora(t); t.real = Math.round(t.real); return t;
  }

  /** La reparación coincide con más de las que se pueden hacer a la vez. */
  function pisa(st, f) { var solo = interno(f), oc, mec = mecanicos(st), t = tramosDe(st, f); if (!t.length) return false; oc = ocupacion(st, f.id); return t.some(function (x) { return solo ? !!oc[x] : llena(oc[x], mec); }); }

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
    if (f.estado === 'ANULADA' || (f.tipo === 'PRESUPUESTO' && (f.estado === 'RECHAZADO' || f.estado === 'ARCHIVADO'))) return Math.max(0, f.cobrado || 0);
    return f.importe > 0 || entregada(f) ? Math.max(0, -resto(f)) : 0;
  }
  function cerrada(f) {
    if (f.estado === 'ANULADA') return favor(f) === 0;
    return (f.estado === TIPOS[f.tipo].fin || f.estado === 'ARCHIVADO') && debe(f) === 0 && favor(f) === 0;
  }

  // ---------- Seguimiento de presupuestos ----------
  // Un presupuesto es una ficha propia o va dentro de una reparación (f.presu). Los dos se siguen igual: se manda, se pregunta unas
  // cuantas veces, se apunta lo que dice el cliente y, si no contesta, se archiva solo. Archivar no borra: se puede volver a abrir.
  // f.seg: { env: cuándo se mandó, desde: desde cuándo se cuenta, n: contactos hechos, ult: último contacto, prox: día acordado, dijo }.
  var CLAVES_SEG = ['PRESUPUESTO', 'SEG_2', 'SEG_3'];
  function presuVivo(f) { return f.tipo === 'PRESUPUESTO' ? f.estado === 'ENVIADO' && !f.acep : f.tipo === 'TALLER' && ['CITA', 'ENTRADA', 'EN_MARCHA', 'ESPERA_PIEZA'].indexOf(f.estado) >= 0 && !!f.presu && f.presu.e === 'ENVIADO'; }
  /** Ya se está reparando, espera su pieza o debe dinero: si no contesta se avisa, pero nunca se archiva solo, porque dejaría de cobrarse. */
  function noSeArchiva(f) { return f.tipo === 'TALLER' && (f.estado === 'EN_MARCHA' || f.estado === 'ESPERA_PIEZA' || debia(f) || (f.trabajos || []).some(function (x) { return x.h; })); }
  /** Reparación que el cliente no quiere o a la que no ha contestado. */
  function presuNo(f) { return f.tipo === 'TALLER' && !!f.presu && (f.presu.e === 'RECHAZADO' || f.presu.e === 'ARCHIVADO'); }
  function deTaller(f) { return f.tipo === 'TALLER' || !!(f.trabajos && f.trabajos.some(function (x) { return !x.z; })); }
  function segDe(f) { var v = f.tipo === 'PRESUPUESTO', e = v ? f.movido : (f.presu && f.presu.fecha) || f.movido; return f.seg || { env: e, desde: e, n: v ? f.avisos || 0 : 0, ult: f.ultimoAviso || '', prox: '', dijo: '' }; }
  function seguimiento(f, aj) {
    var a = (aj && aj.seguimiento) || AJUSTES.seguimiento, s = segDe(f), taller = deTaller(f), l = taller ? a.taller : a.venta, base = dia(s.desde), fin, prox = '';
    if (s.prox) { l = [0].concat(l); if (s.prox > base) base = s.prox; }
    fin = base; if (f.tipo === 'PRESUPUESTO' && f.fecha && dia(f.fecha) > fin) fin = dia(f.fecha);
    fin = sumar(fin, a.archivo);
    // Ni antes del día de su cita, ni al poco de haber hablado con él.
    if (f.estado === 'CITA' && f.fecha && sumar(f.fecha, 1) > fin) fin = sumar(f.fecha, 1);
    if (s.ult && sumar(s.ult, 3) > fin) fin = sumar(s.ult, 3);
    // Si un contacto se hizo tarde, el siguiente no se junta con él.
    if (s.n < l.length) { prox = sumar(base, l[s.n]); if (s.ult && sumar(s.ult, 2) > prox) prox = sumar(s.ult, 2); if (prox >= fin) prox = ''; }
    return { n: s.n, total: l.length, proximo: prox, ultimo: s.n >= l.length - 1, archiva: fin, dijo: s.dijo || '', enviado: dia(s.env), vale: valeHasta(f, aj) };
  }
  // ---------- Recordar la cita el día antes ----------
  // f.citaUrl: página donde el cliente puede cancelarla; la pone la caja, y sin ella esto no hace nada. f.citaAv: { k, m }, para qué día y hora se le ha recordado y cómo. Si la cita cambia de día, vuelve a tocar.
  function citaK(f) { return dia(f.fecha) + ' ' + (f.hora || ''); }
  function citaAvisada(f) { return !!f.citaAv && f.citaAv.k === citaK(f); }
  /** Último día abierto antes de la cita: las del lunes, el viernes. Mira los días de apertura, los festivos y lo cerrado a mano. */
  function citaEve(f, aj) {
    var c = (aj && aj.cierre) || {}, ds = (c.dias && c.dias.length ? c.dias : AGENDA.dias).map(Number), cerr = c.cerrado || [], bl = c.bloqueos || {}, k = sumar(f.fecha, -1), i;
    for (i = 0; i < 30; i++, k = sumar(k, -1)) if (ds.indexOf(new Date(num(k) * 86400000).getUTCDay() || 7) >= 0 && cerr.indexOf(k) < 0 && !(bl[k] || {})['*']) return k;
    return sumar(f.fecha, -1);
  }
  function citaToca(f, hoy, aj) { return f.tipo === 'TALLER' && f.estado === 'CITA' && !!f.citaUrl && !!f.fecha && dia(f.fecha) > dia(hoy) && !citaAvisada(f) && citaEve(f, aj) <= dia(hoy); }
  /** «mañana a las 10:00», «el lunes 4 de enero a las 10:00». */
  function citaCuando(f, hoy) {
    if (!f || !f.fecha) return ''; var k = dia(f.fecha), h = dia(hoy), D = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'], M = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
    return (k === h ? 'hoy' : k === sumar(h, 1) ? 'mañana' : 'el ' + D[new Date(num(k) * 86400000).getUTCDay()] + ' ' + Number(k.slice(8)) + ' de ' + M[Number(k.slice(5, 7)) - 1]) + (f.hora ? ' a las ' + f.hora : '');
  }
  function citaCancelar(f) { return f && f.citaUrl ? ' Si no vas a poder venir, cancela tu cita aquí: ' + f.citaUrl : ' Si no puedes venir, avísanos.'; }
  function corto(k) { return k.split('-').reverse().slice(0, 2).join('/'); }
  /** Fichas cuyo presupuesto lleva demasiado sin respuesta. */
  function porArchivar(st, hoy) { var aj = ajustesDe(st); return Object.keys(st.fichas).filter(function (id) { var f = st.fichas[id]; return presuVivo(f) && !f.duda && !noSeArchiva(f) && seguimiento(f, aj).archiva <= dia(hoy); }); }
  /** En qué ha quedado: ABIERTO, SI, NO, ARCHIVADO, o vacío si no hay presupuesto mandado. */
  function resultado(f) {
    var r = function (e, fecha, cent) { return { e: e, fecha: fecha, cent: cent || 0 }; };
    if (f.estado === 'ANULADA') return r('');
    if (presuVivo(f)) return r('ABIERTO', segDe(f).env, f.importe);
    if (f.tipo === 'PRESUPUESTO' && f.estado === 'ENVIADO') return r('SI', f.acep.fecha, f.acep.cent);
    if (f.tipo === 'PRESUPUESTO') return f.estado === 'RECHAZADO' ? r('NO', f.movido, f.importe) : f.estado === 'ARCHIVADO' ? r('ARCHIVADO', f.movido, f.importe) : r('');
    if (f.tipo === 'TALLER' && f.presu) return r({ RECHAZADO: 'NO', ARCHIVADO: 'ARCHIVADO' }[f.presu.e] || 'SI', f.presu.fecha, f.presu.cent);
    return f.presuOk ? r('SI', f.presuOk.fecha, f.presuOk.cent) : r('');
  }
  /** Los números de los presupuestos: lo abierto ahora y en qué han quedado los de los últimos días. */
  function resumenPresus(st, hoy, ndias) {
    var aj = ajustesDe(st), v = { abiertos: 0, suma: 0, tocan: 0, si: 0, sumaSi: 0, no: 0, archivados: 0, pct: null, motivos: [] }, m = {}, desde = sumar(hoy, -(ndias || 90));
    Object.keys(st.fichas).forEach(function (id) {
      var f = st.fichas[id], x = resultado(f), s; if (!x.e) return;
      if (x.e === 'ABIERTO') { v.abiertos++; v.suma += x.cent; s = seguimiento(f, aj); if (s.proximo && s.proximo <= dia(hoy) && !(f.tipo === 'PRESUPUESTO' && f.fecha && dia(f.fecha) > dia(hoy))) v.tocan++; return; }
      if (dia(x.fecha) < desde) return;
      if (x.e === 'SI') { v.si++; v.sumaSi += x.cent; return; }
      if (x.e === 'NO') v.no++; else v.archivados++;
      var k = x.e === 'ARCHIVADO' ? 'NO_CONTESTA' : f.noPor || 'OTRO'; m[k] = (m[k] || 0) + 1;
    });
    var t = v.si + v.no + v.archivados; if (t) v.pct = Math.round(v.si * 100 / t);
    v.motivos = Object.keys(m).map(function (k) { return [k, m[k]]; }).sort(function (a, b) { return b[1] - a[1]; });
    return v;
  }
  /** Lo que hay que cobrar por los trabajos: si no quiere la reparación, solo lo que ya esté hecho. */
  function repuesto(f) { return f.trabajos && f.trabajos.length ? sumaLista(f.trabajos) : f.presu.antes !== undefined ? f.presu.antes : f.presu.cent; }
  function importeDe(f, l) { return sumaLista(presuNo(f) ? l.filter(function (x) { return x.h; }) : l); }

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
    var presu = function (accion) {
      var s = seguimiento(f, aj), k = dia(hoy), fijo = noSeArchiva(f);
      if (fijo && s.archiva <= k) return r('TIENDA', 'recordar', 'Preguntar', 'Se está reparando y no consta que haya dicho que sí', 2);
      if (s.proximo && s.proximo <= k) return r('TIENDA', 'recordar', 'Preguntar', s.dijo === 'OTRODIA' && !s.n ? 'Quedasteis en hablar ' + (s.proximo === k ? 'hoy' : 'el ' + corto(s.proximo)) : s.ultimo ? 'Presupuesto sin respuesta, último contacto' : 'Presupuesto sin respuesta', s.ultimo || dias(s.proximo, k) >= 2 ? 2 : 1);
      return r('CLIENTE', accion, 'Ha dicho que sí', (s.dijo === 'PIENSA' ? 'Se lo está pensando. ' : '') + (s.proximo ? (s.dijo === 'OTRODIA' && !s.n ? 'Quedasteis en hablar el ' : 'Toca preguntar el ') + corto(s.proximo) : fijo ? 'Falta que diga que sí' : 'Si no contesta, se archiva el ' + corto(s.archiva)), 0);
    };
    // Pedido web que tiene que traer el proveedor: hasta que llega no hay nada que preparar.
    if (f.espera) {
      var pv = f.espera.de ? ' a ' + f.espera.de : ' al proveedor';
      if (papeles(f)) return r('PROVEEDOR', '', '', 'Cuando llegue lo pedido' + pv);
      if (f.espera.mano) return r('TIENDA', 'pedidoMano', 'Ya pedido', 'Hay que pedirlo' + pv + ' a mano', nivel([1, 2], d));
      return d >= aj.proveedor[0] ? r('TIENDA', 'llegada', 'Ha llegado', 'Pedido' + pv + ' y sin recibir', nivel(aj.proveedor, d)) : r('PROVEEDOR', 'llegada', 'Ha llegado', 'Pendiente de recibir, pedido' + pv);
    }
    if (f.estado === 'CITA' && f.fecha && dia(f.fecha) > dia(hoy) && presuVivo(f)) { var pc = presu('presuOk'); if (pc.bloque === 'TIENDA') return pc; }
    if (recepDentro(f) && f.recep && f.recep.e === 'CAMBIO') return r('TIENDA', 'recep', 'Ya está hablado', 'El cliente dice que algo de lo apuntado no está bien', 2);
    if (f.duda) return r('TIENDA', 'duda', 'Ya está hablado', 'El cliente ha escrito desde su enlace', 2);
    if (f.tipo === 'PRESUPUESTO' && f.estado === 'ENVIADO' && f.acep) return r('TIENDA', 'aceptar', 'Prepararlo', 'El cliente ha aceptado el presupuesto', 2);
    if (recepDentro(f) && f.extra && f.extra.nuevo) return r('TIENDA', 'extraVisto', 'Visto', { SI: 'El cliente acepta lo añadido', NO: 'El cliente no quiere lo añadido', PARTE: 'El cliente acepta solo una parte de lo añadido' }[f.extra.nuevo], f.extra.nuevo === 'SI' ? 1 : 2);
    if (citaToca(f, hoy, aj) && !debe(f)) return r('TIENDA', 'avisar', 'Recordar cita', 'Tiene cita ' + citaCuando(f, hoy), 0);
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
        if (presuVivo(f)) return presu('presuOk');
        if (presuNo(f)) return r('TIENDA', 'lista', 'Lista para recoger', f.presu.e === 'ARCHIVADO' ? 'No ha contestado al presupuesto y la bici sigue aquí' : 'No quiere la reparación', 1);
        // La hora que tenía reservada ya pasó: no ocupa agenda y hay que buscarle otra.
        if (f.rdia && f.rhora && minutosDe(f) && dias(f.rdia, hoy) > Math.ceil(minutosDe(f) / 360) && (!f.entrega || f.entrega > dia(hoy))) return r('TIENDA', 'lista', 'Ya está lista', 'Tenía hora de taller el ' + corto(f.rdia) + ' y no está hecha. Ponle otra', 1);
        // Con fecha prometida manda esa fecha; sin ella, los días que lleva en el taller.
        if (f.entrega) return r('TIENDA', 'lista', 'Ya está lista', prometida(f, hoy), f.entrega < dia(hoy) ? 2 : f.entrega === dia(hoy) ? 1 : 0);
        return r('TIENDA', 'lista', 'Ya está lista', '', Math.max(vence, nivel(aj.taller, d)));
      case 'TALLER.ESPERA_PIEZA': if (presuVivo(f)) { var pe = presu('presuOk'); if (pe.bloque === 'TIENDA') return pe; } if (f.entrega && f.entrega <= dia(hoy)) return r('TIENDA', 'avanzar', 'Ha llegado', prometida(f, hoy) + ' y falta la pieza', 2); return d >= aj.proveedor[0] ? r('TIENDA', 'avanzar', 'Ha llegado', 'La pieza no ha llegado', nivel(aj.proveedor, d)) : r('PROVEEDOR', 'avanzar', 'Ha llegado', '', 0);
      case 'PEDIDO.POR_PEDIR': return r('TIENDA', 'avanzar', 'Ya pedido', '', Math.max(vence, nivel([2, 5], d)));
      case 'PEDIDO.PEDIDO': return d >= aj.proveedor[0] ? r('TIENDA', 'avanzar', 'Ha llegado', 'Pedido y sin recibir', nivel(aj.proveedor, d)) : r('PROVEEDOR', 'avanzar', 'Ha llegado', '', 0);
      case 'VENTA.RESERVADA': return r('TIENDA', 'avanzar', 'Ya está listo', montaje(f) ? 'Montaje pendiente, viene a recogerla' : deWeb(f) ? 'Pedido web, viene a recogerlo' : '', deWeb(f) ? nivel([1, 2], d) : vence);
      case 'ENVIO.POR_PREPARAR': return r('TIENDA', 'avanzar', montaje(f) ? 'Ya está montada' : 'Ya preparado', montaje(f) ? 'Montaje pendiente para envío' : 'Pedido web por preparar', nivel([1, 2], d));
      case 'ENVIO.PREPARADO': return r('TIENDA', 'avanzar', 'Ya enviado', montaje(f) ? 'Bici montada, falta enviar el paquete' : 'Preparado y sin enviar', nivel([1, 2], d));
      case 'TALLER.LISTA': case 'VENTA.LISTA': case 'PEDIDO.RECIBIDO': case 'GARANTIA.RESUELTA':
        if (!f.avisos) return r('TIENDA', 'avisar', 'Avisar', presuNo(f) ? 'Hay que decirle que puede recogerla' : 'Está listo y no se le ha avisado', nivel(aj.recoger, d));
        return espera >= aj.recoger[0] ? r('TIENDA', 'recordar', 'Recordar', 'Listo y sin recoger', nivel(aj.recoger, d)) : r('CLIENTE', 'entregar', 'Entregar', '', nivel(aj.recoger, d));
      case 'PRESUPUESTO.POR_HACER': return r('TIENDA', 'mandar', 'Mandar', 'Presupuesto por hacer', Math.max(vence, nivel([1, 3], d)));
      case 'PRESUPUESTO.ENVIADO': return presu('aceptar');
      case 'GARANTIA.POR_TRAMITAR': return r('TIENDA', 'avanzar', 'Ya tramitada', '', nivel([2, 7], d));
      case 'GARANTIA.TRAMITADA': return d >= aj.proveedor[0] ? r('TIENDA', 'avanzar', 'Ya resuelta', 'La marca no ha contestado', nivel(aj.proveedor, d)) : r('PROVEEDOR', 'avanzar', 'Ya resuelta', '', 0);
      case 'REVISION.PENDIENTE': return f.avisos && dAviso < aj.presupuesto[0] ? r('CLIENTE', 'avanzar', 'Ya hecha', '', 0) : r('TIENDA', f.avisos ? 'recordar' : 'avisar', f.avisos ? 'Recordar' : 'Ofrecer', 'Toca la revisión después de la compra', 0);
      case 'A_FAVOR.DISPONIBLE': return r('CLIENTE', 'usar', 'Usar', '', 0);
      case 'TAREA.PENDIENTE': if (papeles(f)) return r('TIENDA', 'avanzar', 'Ya hecho', /abono$/.test(f.origen) ? 'Pedido cancelado con la factura ya hecha' : 'Ticket o factura por hacer', nivel([1, 2], d)); // y si no, como cualquier tarea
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
  function presuClave(f) { return deTaller(f) ? 'PRESU_TALLER' : 'PRESU_VENTA'; }
  function plantillaDe(f, aj) {
    if (debe(f)) return 'DEUDA';
    if (presuVivo(f)) { var s = seguimiento(f, aj); return s.ultimo ? 'SEG_3' : s.n || s.dijo ? 'SEG_2' : 'PRESUPUESTO'; }
    if (presuNo(f) && f.estado !== 'CITA' && f.estado !== 'ENTREGADA') return 'PRESU_RECOGER';
    if (f.estado === 'CITA') return 'CITA';
    if (f.tipo === 'PRESUPUESTO') return f.estado === 'POR_HACER' ? presuClave(f) : 'LIBRE';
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
  function renglones(l) { return l.map(function (x) { return '- ' + x.n + (x.c > 1 ? ' (' + x.c + ')' : '') + ': ' + euros(x.p * x.c); }).join('\n'); }
  /** El presupuesto por líneas, para el mensaje. */
  function lineas(f) { return !f ? '' : f.trabajos && f.trabajos.length ? renglones(cuentan(f.trabajos)) : '- ' + limpio(f.texto) + ': ' + euros(f.importe); }
  function avance(f) {
    var l = ((f && f.trabajos) || []).filter(function (x) { return !x.z && x.a !== 'N' && x.a !== 'P'; }), n = function (x) { return x.n.charAt(0).toLowerCase() + x.n.slice(1); }, si = l.filter(function (x) { return x.h; }).map(n), no = l.filter(function (x) { return !x.h; }).map(n);
    return (si.length ? 'Ya está hecho: ' + si.join(', ') + '.' : 'Ya estamos con ella.') + (si.length && no.length ? ' Queda: ' + no.join(', ') + '.' : '');
  }
  // ---------- Fotos que ve el cliente ----------
  // Cada foto guarda en «cli» para qué líneas añadidas se la enseñan. Solo las ve mientras se le pregunta por ellas.
  var FOTOS_CLI = 6;
  function fotosPara(f) { var p = {}; porAceptar(f).forEach(function (x) { p[x.k] = 1; }); return (f.fotos || []).filter(function (x) { return !x.oculta && x.cli; }).map(function (x) { return { id: x.id, ks: x.cli.filter(function (k) { return p[k]; }) }; }).filter(function (x) { return x.ks.length; }); }
  function fotosCliente(f) { return pideCliente(f) === 'EXTRA' ? fotosPara(f) : []; }

  // ---------- Próxima revisión ----------
  // Sale de lo entregado: nada se apunta antes de tiempo. f.rev: { f, por, no } es lo que se hizo con el aviso de esa entrega. c.noRev: el cliente no quiere avisos.
  var REV_ATRAS = 90, REV_CALLA = 30; // pasados esos días ya no se avisa; y a la misma persona, como mucho un aviso cada tantos días
  var BAJA = 'Si prefieres que no te avisemos de las revisiones, contesta NO y no te escribimos más.';
  function sumarMeses(k, n) { var p = k.split('-'), m = Number(p[0]) * 12 + Number(p[1]) - 1 + n, y = Math.floor(m / 12), u = new Date(Date.UTC(y, m % 12 + 1, 0)).getUTCDate(), z = function (x) { return (x < 10 ? '0' : '') + x; }; return y + '-' + z(m % 12 + 1) + '-' + z(Math.min(u, Number(p[2]))); }
  function mesesDesde(k, hoy) { var n = 0; while (n < 240 && sumarMeses(k, n + 1) <= hoy) n++; return n; }
  function cuantoHace(n) { return n < 1 ? 'unas semanas' : n === 1 ? 'un mes' : n < 12 ? n + ' meses' : n === 12 ? 'un año' : n < 24 ? 'más de un año' : 'más de dos años'; }
  /** Cuándo toca revisar otra vez lo que se hizo en esta ficha, o nada. Si se hicieron varias cosas, la que antes vence. */
  function revisionDe(f, aj) {
    if (f.tipo !== 'TALLER' || f.estado !== 'ENTREGADA' || presuNo(f)) return null;
    var ms = ((aj && aj.revisiones) || AJUSTES.revisiones).meses, l = cuentan(f.trabajos).filter(function (x) { return !x.z && x.a !== 'P'; }), mejor = null, k = dia(pasoA(f, ['ENTREGADA']) || f.movido), escrita = function (t) { return /\brevision(es)?\b|puesta a punto/.test(normal(t)); };
    if (!k) return null;
    var mira = function (m, n) { if (m > 0 && (!mejor || m < mejor.m)) mejor = { m: m, n: n }; };
    l.forEach(function (x) { if (ms[x.id] !== undefined) mira(ms[x.id], x.n); else if (!x.id && escrita(x.n)) mira(ms.texto, x.n); });
    if (!l.length && escrita(f.texto)) mira(ms.texto, 'Revisión');
    return mejor && { dia: k, vence: sumarMeses(k, mejor.m), que: mejor.n };
  }
  /** Si dos fichas pueden ser de la misma bici. Ante la duda, sí: es mejor no avisar que avisar de más. */
  function mismaBici(a, b) {
    var sa = normal(a.serie), sb = normal(b.serie); if (sa && sb) return sa === sb;
    var p = function (x) { return normal(x.bici).split(/[^a-z0-9]+/).filter(Boolean); }, x = p(a), y = p(b); if (!x.length || !y.length) return true;
    return x.filter(function (w) { return y.indexOf(w) >= 0; }).length * 2 > Math.min(x.length, y.length);
  }
  /** Las bicis a las que les toca revisión. l: las de hoy, hasta el tope; mas: las que esperan; todas: las fichas de unas y otras; hechas: las ya miradas hoy. */
  function revisiones(st, hoy) {
    var aj = ajustesDe(st), v = aj.revisiones, r = { l: [], mas: 0, hechas: 0, todas: [] }, por = {}, bajas = {}, k = dia(hoy || new Date()); if (!v.ver) return r;
    Object.keys(st.clientes).forEach(function (id) { var c = st.clientes[id]; if (c.noRev && telefono(c.tel)) bajas[telefono(c.tel)] = 1; });
    Object.keys(st.fichas).forEach(function (id) { var f = st.fichas[id]; if (f.rev && dia(f.rev.f) === k) r.hechas++; if (f.cliente && (f.tipo === 'TALLER' || f.tipo === 'REVISION') && f.estado !== 'ANULADA') (por[f.cliente] = por[f.cliente] || []).push(f); });
    Object.keys(por).forEach(function (id) {
      var c = st.clientes[id], l = por[id], t = c && telefono(c.tel), mejor = null; if (!c || c.borrado || c.unido || c.noRev || t.length < 9 || bajas[t]) return;
      if (l.some(function (f) { return f.rev && !f.rev.no && dias(f.rev.f, k) < REV_CALLA; })) return;
      l.forEach(function (f) {
        var x = f.rev ? null : revisionDe(f, aj); if (!x || x.vence > k || sumar(x.vence, REV_ATRAS) < k) return;
        var fin = new Date(pasoA(f, ['ENTREGADA']) || f.movido);
        // La bici ha vuelto, está aquí, tiene cita o ya se le iba a ofrecer.
        if (l.some(function (g) { return g !== f && mismaBici(f, g) && (g.tipo === 'REVISION' ? g.estado === 'PENDIENTE' : g.estado !== 'ENTREGADA' || new Date(pasoA(g, ['ENTREGADA']) || g.movido) > fin); })) return;
        if (!mejor || x.vence < mejor.vence) mejor = { ficha: f.id, cliente: id, dia: x.dia, vence: x.vence, que: x.que, hace: cuantoHace(mesesDesde(x.dia, k)) };
      });
      if (mejor) r.l.push(mejor);
    });
    // Primero las que antes dejan de salir.
    r.l.sort(function (a, b) { return a.vence < b.vence ? -1 : a.vence > b.vence ? 1 : a.ficha < b.ficha ? -1 : 1; });
    r.todas = r.l.map(function (x) { return x.ficha; });
    var n = Math.max(0, v.tope - r.hechas); r.mas = Math.max(0, r.l.length - n); r.l = r.l.slice(0, n); return r;
  }
  /** Ventas y pedidos: su lista es de artículos, sin mano de obra. */
  function deArticulos(f) { return f.tipo === 'VENTA' || f.tipo === 'PEDIDO'; }
  function soloPiezas(l) { return Array.isArray(l) && l.every(function (x) { return !!(x && x.z); }); }
  function deTallerOPresu(f) { return f.tipo === 'TALLER' || f.tipo === 'PRESUPUESTO'; }
  function mensaje(f, cliente, tienda, plantillas, clave, aj, hoy, enlace) {
    clave = clave || plantillaDe(f, aj); hoy = dia(hoy || new Date());
    var t = (plantillas && plantillas[clave]) || PLANTILLAS[clave], n = cliente ? limpio(cliente.n || cliente.ap).split(' ')[0].toLowerCase().replace(/(^|[-'])\S/g, function (x) { return x.toUpperCase(); }) : '';
    var porPagar = f && f.tipo !== 'PRESUPUESTO' ? Math.max(0, resto(f)) : 0;
    var v = { nombre: n, texto: f ? limpio(f.texto) : '', tienda: tienda || '', pendiente: euros(porPagar), total: f ? euros(f.importe) : '', fecha: f && f.fecha ? dia(f.fecha).split('-').reverse().slice(0, 2).join('/') + (f.hora ? ' a las ' + f.hora : '') : '', importe: porPagar ? ' Son ' + euros(porPagar) + '.' : '', lineas: lineas(f), avance: avance(f), validez: '', enlace: enlace || '', cuando: citaCuando(f, hoy), cancelar: citaCancelar(f), nuevas: f ? renglones(porAceptar(f)) : '', suma: f ? euros(sumaLista(porAceptar(f))) : '' };
    if (clave === 'REV_AVISO' && f) { var rv = revisionDe(f, aj), ci = ((aj && aj.revisiones) || AJUSTES.revisiones).cita; v.bici = limpio(f.bici); v.meses = rv ? cuantoHace(mesesDesde(rv.dia, hoy)) : 'un tiempo'; v.trabajo = rv ? rv.que.charAt(0).toLowerCase() + rv.que.slice(1).replace(/: /g, ', ') : 'revisión'; v.baja = BAJA; v.cita = ci ? ' Si quieres que la miremos, puedes pedir hora aquí: ' + ci : ' Si quieres que la miremos, contesta a este mensaje y te damos hora.'; }
    if (f && deTallerOPresu(f)) { var nuevo = clave === 'PRESU_TALLER' || clave === 'PRESU_VENTA', a = (aj && aj.seguimiento) || AJUSTES.seguimiento, vale = nuevo ? sumar(hoy, deTaller(f) ? a.valeTaller : a.valeVenta) : seguimiento(f, aj).vale; if (vale >= hoy) v.validez = ' Te mantenemos el precio hasta el ' + corto(vale) + '.'; }
    if (clave === 'CITA' && f && f.citaUrl && t.indexOf('{cancelar}') < 0) t += '\n{cancelar}'; // un mensaje cambiado por la tienda también lleva el enlace
    return t.replace(/\{(\w+)\}/g, function (x, k) { return v[k] === undefined ? '' : v[k]; }).replace(/ {2,}/g, ' ').replace(/ ,/g, ',').replace(/ \(\)/g, '').replace(/\n +/g, '\n').trim();
  }

  // ---------- Lo que confirma el cliente al dejar la bici ----------
  // f.recep: { e, s, fecha, h, texto }. e: FALTA (sin mandar), ENVIADO, OK, CAMBIO (algo no cuadra), HABLADO. h es la huella de lo que vio; s cambia si la ficha pasa a otro cliente y anula los enlaces de antes.
  // Lo añadido después no entra aquí: se le pregunta aparte y no invalida lo que ya confirmó.
  function linea(x) { var r = { n: x.n, p: x.p, c: x.c }; if (x.z) r.z = 1; return r; }
  function recepDatos(f) { return { texto: f.texto || '', bici: f.bici || '', serie: f.serie || '', trabajos: deInicio(f.trabajos).map(linea), importe: (f.importe || 0) - sumaLista(anadidos(f)), maximo: f.maximo || 0, entrega: f.entrega || '', entregaHora: f.entrega ? f.entregaHora || '' : '', deja: f.deja || '', llega: f.llega || '' }; }
  function recepHuella(f) { return huella(JSON.stringify(recepDatos(f))); }
  function huella(t) {
    var a = 5381, b = 52711, i; for (i = 0; i < t.length; i++) { a = (a * 33 ^ t.charCodeAt(i)) >>> 0; b = (b * 31 + t.charCodeAt(i)) >>> 0; }
    return a.toString(36) + '-' + b.toString(36) + '-' + t.length;
  }
  /** Qué se le pregunta al cliente cuando abre su enlace: lo añadido, el presupuesto o si está bien lo apuntado. */
  function pideCliente(f) { return extraMandado(f) ? 'EXTRA' : presuVivo(f) ? 'PRESU' : recepViva(f) ? 'RECEP' : ''; }
  function extraMandado(f) { return recepViva(f) && !!f.extra && !!f.extra.env && porAceptar(f).length > 0; }
  function enlaceVivo(f, hoy) { return !!pideCliente(f) || (f.tipo === 'PRESUPUESTO' && f.estado === 'ENVIADO') || !!estadoCliente(f, hoy); }
  var DIAS_ENLACE = 30; // cuánto sigue abierto el enlace después de entregar
  // Cómo se le cuenta al cliente cada paso: [lo que pasa ahora, cómo queda en la lista].
  var PASOS_CLI = {
    TALLER: { CITA: ['Tienes cita en el taller', 'Cita en el taller'], ENTRADA: ['Tu bici está en la tienda', 'La bici llega a la tienda'], EN_MARCHA: ['Estamos con tu bici', 'Nos ponemos con ella'], ESPERA_PIEZA: ['Tu bici espera una pieza', 'A la espera de una pieza'], LISTA: ['Tu bici está lista', 'Lista para recoger'], ENTREGADA: ['Bici entregada', 'Entregada'] },
    VENTA: { RESERVADA: ['Lo tenemos reservado', 'Reservado'], LISTA: ['Ya puedes recogerlo', 'Listo para recoger'], ENTREGADA: ['Entregado', 'Entregado'] },
    PEDIDO: { POR_PEDIR: ['Lo vamos a pedir', 'Preparamos el pedido'], PEDIDO: ['Está pedido', 'Pedido al proveedor'], RECIBIDO: ['Ya puedes recogerlo', 'Ha llegado a la tienda'], ENTREGADA: ['Entregado', 'Entregado'] }
  };
  /** Lo que aceptó quien tiene ahora la ficha. Lo que aceptó un cliente anterior no se le enseña a otro. */
  function aceptoCliente(f) { var a = f.acep || (f.tipo === 'TALLER' && f.presu && f.presu.e === 'ACEPTADO' ? f.presu : f.presuOk); return a && a.fecha && !(f.cliDesde && new Date(a.fecha) < new Date(f.cliDesde)) ? a : null; }
  /** Cómo va lo suyo, para enseñárselo al cliente en su enlace. Nada si todavía no hay nada en marcha o si ya hace tiempo que se entregó. */
  function estadoCliente(f, hoy) {
    var P = PASOS_CLI[f.tipo], ps = f.pasos && f.pasos.length ? f.pasos : [[f.estado, f.movido]], si = (f.presu && f.presu.e === 'ACEPTADO') || f.presuOk;
    if (f.tipo === 'PRESUPUESTO') { if (f.estado !== 'ENVIADO' || !f.acep) return null; }
    else if (!P || !P[f.estado] || presuNo(f) || !(si || (f.tipo === 'TALLER' && f.estado !== 'CITA'))) return null;
    if (f.estado === 'ENTREGADA' && dias(ps[ps.length - 1][1] || f.movido, hoy || new Date()) > DIAS_ENLACE) return null;
    var act = [], ult = '';
    ps.forEach(function (p) { var n = P && P[p[0]]; if (!n || p[0] === ult) return; ult = p[0]; act.push({ f: p[1], t: n[1] }); });
    var ac = aceptoCliente(f); if (ac) act.push({ f: ac.fecha, t: 'Presupuesto aceptado' });
    if (f.extra && f.extra.fecha && f.extra.nuevo) act.push({ f: f.extra.fecha, t: { SI: 'Aceptas lo que ha salido después', NO: 'No quieres lo que ha salido después', PARTE: 'Aceptas parte de lo que ha salido después' }[f.extra.nuevo] || '' });
    (f.nov || []).forEach(function (x) { act.push({ f: x.f, t: x.t, nov: 1 }); });
    var orden = f.tipo === 'TALLER' ? ['ENTRADA', 'EN_MARCHA', 'LISTA', 'ENTREGADA'] : [], en = orden.indexOf(f.estado === 'ESPERA_PIEZA' ? 'EN_MARCHA' : f.estado);
    return { e: f.estado, t: P ? P[f.estado][0] : 'Presupuesto aceptado', en: en, desde: (!P && f.acep.fecha) || ps[ps.length - 1][1] || f.movido, dia: f.estado === 'CITA' && f.fecha ? dia(f.fecha) : '', hora: f.estado === 'CITA' && f.fecha ? f.hora || '' : '',
      hechos: f.tipo === 'TALLER' && (f.estado === 'EN_MARCHA' || f.estado === 'ESPERA_PIEZA') ? cuentan(f.trabajos).filter(function (x) { return x.h && !x.z && x.a !== 'P'; }).map(function (x) { return x.n; }) : [],
      act: act.filter(function (x) { return x.t && x.f; }).sort(function (a, b) { return new Date(b.f) - new Date(a.f); }).slice(0, 30) };
  }
  /** Los pasos por los que va, con su hora. Lo que se corrige en unos minutos no se le enseña al cliente como si hubiera pasado. */
  function sigueP(x, ahora) {
    var l = x.pasos || [], u = l[l.length - 1], a = l[l.length - 2]; if (u && u[0] === x.estado) return;
    if (a && a[0] === x.estado && Math.abs(new Date(ahora) - new Date(u[1])) < 600000) x.pasos = l.slice(0, -1);
    else x.pasos = l.concat([[x.estado, u ? ahora : x.movido || ahora]]).slice(-20);
  }
  /** La huella de lo que está viendo: si algo cambia mientras lo mira, su respuesta no vale y se le enseña lo nuevo. */
  function clienteHuella(f, pide) { return pide !== 'EXTRA' ? recepHuella(f) : huella(JSON.stringify([recepDatos(f), f.extra.nota || '', anadidos(f).map(function (x) { return [x.k, x.n, x.p, x.c, x.a]; })])); }
  /** Con la reparación en marcha se puede añadir lo que vaya saliendo. Con un presupuesto sin contestar se cambia el presupuesto. */
  function puedeExtra(f) { return recepViva(f) && !presuVivo(f); }
  /** Hasta cuándo se mantiene el precio que se mandó. */
  function valeHasta(f, aj) { var a = (aj && aj.seguimiento) || AJUSTES.seguimiento; return f.vale || sumar(segDe(f).env, deTaller(f) ? a.valeTaller : a.valeVenta); }
  /** Lo que suma de más sobre lo que aceptó, sin contar lo añadido, que se pregunta aparte. */
  function deMas(f) { return f.presu && f.presu.e === 'ACEPTADO' ? Math.max(0, f.importe - sumaLista(anadidos(f)) - f.presu.cent) : 0; }
  function recepDentro(f) { return f.tipo === 'TALLER' && f.estado !== 'CITA' && f.estado !== 'ANULADA' && f.estado !== 'ENTREGADA'; }
  /** Si no quiso la reparación no hay nada que confirmar. */
  function recepViva(f) { return recepDentro(f) && !presuNo(f); }
  function recepFalta(f) { return recepViva(f) && !presuVivo(f) && f.estado === 'ENTRADA' && !!f.cliente && !!f.recep && f.recep.e === 'FALTA'; }
  function recepCambiada(f) { return !!f.recep && f.recep.e === 'OK' && f.recep.h !== recepHuella(f); }
  function recepTexto(f) {
    var d = recepDatos(f);
    return [d.texto, d.bici, d.serie ? 'Serie ' + d.serie : '', d.trabajos.map(function (x) { return x.n + (x.c > 1 ? ' (' + x.c + ')' : '') + ' ' + euros(x.p * x.c); }).join(', '), d.importe ? 'Total ' + euros(d.importe) : 'Precio por confirmar', d.maximo ? 'Llamar si pasa de ' + euros(d.maximo) : '', d.entrega ? 'Entrega ' + d.entrega.split('-').reverse().join('/') + (d.entregaHora ? ' ' + d.entregaHora : '') : '', d.deja ? 'Deja: ' + d.deja : '', d.llega ? 'Llega: ' + d.llega : ''].filter(Boolean).join(' · ');
  }
  function ponRecep(f, e, mas) { f.recep = Object.assign({ e: e, s: (f.recep && f.recep.s) || 0 }, mas); }

  // ---------- Cambios ----------
  function vacio() { return { clientes: {}, fichas: {}, movs: {}, hist: [], ajustes: {}, plantillas: {} }; }
  function fallo(m) { return { error: m }; }
  /** Se puede hacer, pero diciendo por qué: queda escrito en el historial. */
  function pideMotivo(m) { return { error: m, motivo: true }; }
  function centimos(v) { return typeof v === 'number' && isFinite(v) && Math.floor(v) === v && Math.abs(v) <= 100000000 ? v : null; }
  /** Los saldos a favor de una persona a los que todavía les queda algo, del más antiguo al más nuevo. */
  /** Al repetir algo que se cortó a medias: se vuelven a mandar sus apuntes y fichas, con el estado de los vales al día. */
  function deNuevo(st, movs) {
    var t = []; movs.forEach(function (x) {
      var f = st.fichas[x.ficha]; t.push(['movs', x.id]); if (!f) return;
      if (f.tipo === 'A_FAVOR' && f.estado !== 'ANULADA') f.estado = resto(f) <= 0 ? 'USADO' : 'DISPONIBLE';
      t.push(['fichas', f.id]);
    }); return t;
  }
  function conSaldo(st, cliente) { var c = cliente && destino(st, cliente); return !c ? [] : Object.keys(st.fichas).map(function (k) { return st.fichas[k]; }).filter(function (x) { return x.tipo === 'A_FAVOR' && x.estado !== 'ANULADA' && destino(st, x.cliente) === c && resto(x) > 0; }).sort(function (a, b) { return a.creado < b.creado ? -1 : a.creado > b.creado ? 1 : a.id < b.id ? -1 : 1; }); }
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
    // Las fichas de antes no traen los pasos: se apunta en cuál estaba antes de tocarla.
    if (f && !f.pasos) f.pasos = [[f.estado, f.movido || ahora]];
    var toca1 = function (t, x) { x.act = ahora; if (t === 'fichas') sigueP(x, ahora); if (t === 'fichas' && o.opId) x.ops = (x.ops || []).concat(o.opId).slice(-8); tocados.push([t, x.id]); };
    var hace15 = function (d) { return Math.abs(new Date(ahora) - new Date(d)) < 900000; };
    if (o.ficha && !f) return fallo('No se encuentra la ficha.');
    // Un cliente que pidió que se borraran sus datos no los recupera por algo escrito en otro dispositivo sin conexión.
    var deQuien = st.clientes[destino(st, f ? f.cliente : o.op === 'nota' ? o.cliente : '')];
    if (deQuien && deQuien.borrado) {
      if (o.op === 'nota' || o.op === 'novedad' || o.op === 'firma' || o.op === 'recepcion' || (o.op === 'campos' && o.campos && o.campos.clienteTexto)) return fallo('Los datos de ese cliente se borraron: aquí ya no se apunta nada suyo.');
      if (new Date(ahora) <= new Date(deQuien.borrado)) {
        if (o.op === 'trabajos') return { ok: true, tocados: [], aviso: 'Un cambio llegó tarde: ese cliente pidió borrar sus datos y su ficha se queda como estaba.' };
        o = Object.assign({}, o); if (o.nota) o.nota = ''; if (o.motivo) o.motivo = '[borrado]';
        if (o.campos) { o.campos = Object.assign({}, o.campos); ['texto', 'deja', 'llega', 'bici', 'proveedor'].forEach(function (k) { delete o.campos[k]; }); }
      }
    }
    // Un reenvío después de una escritura cortada: ya está aplicado en la ficha.
    if (f && o.opId && o.op !== 'saldo' && o.op !== 'anularMov' && f.ops && f.ops.indexOf(o.opId) >= 0) return { ok: true, repetida: true, tocados: [['fichas', f.id]] };
    // Algo hecho sin conexión que llega cuando otra persona ya ha movido la ficha: manda lo más reciente.
    if ((o.op === 'estado' || o.op === 'convertir') && f.estado !== 'ARCHIVADO' && o.antes && o.antes !== f.estado && new Date(ahora) < new Date(f.movido)) {
      apunta('TARDE', f.id, f.cliente, nombrePaso(f.tipo, o.antes), nombrePaso(o.tipo || f.tipo, o.estado || TIPOS[o.tipo].inicio));
      return { ok: true, tocados: [], aviso: 'Un cambio tuyo llegó tarde: ' + (f.texto || 'la ficha') + ' ya estaba en «' + nombrePaso(f.tipo, f.estado) + '» y se ha quedado así.' };
    }

    // Si el cliente contestó al presupuesto desde su enlace, algo dicho en la tienda antes o sin haberlo visto no lo cambia.
    if (f && f.cli && !o.delCliente && (o.op === 'presu' || (o.op === 'estado' && f.tipo === 'PRESUPUESTO')) && (new Date(ahora) < new Date(f.cli) || (o.de !== undefined && o.de !== resultado(f).e))) {
      apunta('TARDE', f.id, f.cliente); return { ok: true, tocados: [], aviso: 'El cliente ya había contestado desde su enlace. Mira su ficha: se queda lo que ha dicho él.' };
    }

    // El seguimiento guarda cómo estaba antes, para poder deshacer lo último.
    var sigue = function (c) { var v = segDe(f), g = { env: v.env, desde: v.desde, n: v.n, ult: v.ult || '', prox: v.prox || '', dijo: v.dijo || '' }, a = Object.assign({}, g); Object.keys(c).forEach(function (k) { g[k] = c[k]; }); g.ant = a; f.seg = g; };
    var manda = function () { var va = ajustesDe(st).seguimiento; f.penv = f.penv || (f.seg && f.seg.env) || ahora; f.seg = { env: ahora, desde: ahora, n: 0, ult: '', prox: '', dijo: '' }; f.noPor = ''; f.vale = sumar(ahora, deTaller(f) ? va.valeTaller : va.valeVenta); delete f.acep; delete f.acepAnt; delete f.cli; hablada(); };
    // Lo que ha escrito el cliente solo se da por visto si se escribió antes de esto.
    // Al cambiar de paso los avisos empiezan de cero. Si se deshace el cambio, vuelven los que había: si no, se le avisaría dos veces.
    var movAntes = f && f.movido; // al deshacer, la ficha recupera también los días que llevaba
    var guardaAvisos = function (vuelve) { var a = f.avAnt; if (vuelve && a) { f.avisos = a.n; f.ultimoAviso = a.u; if (a.m) f.movido = a.m; delete f.avAnt; return; } f.avAnt = { n: f.avisos || 0, u: f.ultimoAviso || '', m: movAntes }; f.avisos = 0; f.ultimoAviso = ''; };
    var hablada = function () { if (f.duda && new Date(f.duda.fecha) <= new Date(ahora)) delete f.duda; };
    var vista = function () { return !f.extra || !f.extra.nuevo || new Date(f.extra.fecha) <= new Date(ahora) ? '' : f.extra.nuevo; };
    var res = function (l) { return limpio(l.map(function (x) { return (x.c > 1 ? x.c + ' x ' : '') + x.n + ' ' + euros(x.p * x.c); }).join(', '), 1500); };
    // Cambia lo que se sabe de algo añadido. Lo que no quiere deja de sumar dinero y tiempo.
    var ponA = function (l, a) {
      l.forEach(function (x) {
        var no = a === 'N', t = x.m * x.c; if (no === (x.a === 'N')) { x.a = a; return; }
        // q: el tiempo que se quitó de un total puesto a mano, para devolver justo ese si al final lo quiere.
        if (no) { if (f.minutos) { x.q = f.minutos > t ? t : 0; f.minutos -= x.q; } } else { if (f.minutos) f.minutos = Math.min(14400, f.minutos + (x.q === undefined ? t : x.q)); delete x.q; }
        x.a = a; if (!presuNo(f)) f.importe = Math.max(0, f.importe + (no ? -1 : 1) * x.p * x.c);
      });
      if (presuNo(f)) f.importe = importeDe(f, f.trabajos);
    };
    var hechoYNo = function (l) { return l.some(function (x) { return x.h; }) ? 'Hay algo que ya está hecho y no lo quiere. Hablad con el cliente.' : ''; };
    // El presupuesto se manda entero: lo añadido pasa a formar parte de él.
    var funde = function () { if (f.trabajos && f.trabajos.some(function (x) { return x.a; })) f.trabajos = cuentan(f.trabajos).map(function (x) { delete x.a; return x; }).concat(f.trabajos.filter(function (x) { return x.a === 'N'; })); delete f.extra; };

    // Ha llegado del proveedor: empieza a contar el plazo para prepararlo. La factura se libera cuando ya no falta nada del pedido.
    var haLlegado = function (x) {
      x.esperaAnt = x.espera; delete x.espera; x.movido = ahora; apunta('LLEGADA', x.id, x.cliente, '', x.esperaAnt.de);
      var l = delPedido(st, x); if (l.some(function (y) { return !papeles(y) && y.espera && y.estado !== 'ANULADA'; })) return;
      l.forEach(function (y) { if (papeles(y) && y.espera) { y.esperaAnt = y.espera; delete y.espera; y.movido = ahora; toca1('fichas', y); } });
    };

    switch (o.op) {
      case 'cliente': {
        if (!idBueno(o.id)) return fallo('Cliente no válido.');
        var c = st.clientes[o.id], nuevo = !c, v = {};
        CAMPOS_CLIENTE.forEach(function (k) { if (o.campos && o.campos[k] !== undefined) v[k] = limpio(o.campos[k], k === 'notas' ? 8000 : 120); });
        if (v.dni) v.dni = documento(v.dni).slice(0, 20); if (v.nac !== undefined) v.nac = v.nac && /^\d{4}-\d{2}-\d{2}$/.test(v.nac) && v.nac <= dia(ahora) && v.nac >= '1900-01-01' ? v.nac : '';
        if (nuevo) c = { id: o.id, n: '', ap: '', tel: '', tel2: '', mail: '', notas: '', unido: '', creado: ahora };
        if (c.borrado) return fallo('Los datos de ese cliente se borraron. Si ha vuelto, créalo de nuevo.');
        if (c.unido) return fallo('Ese contacto está unido a otro.');
        if (!(v.n === undefined ? c.n : v.n) && !(v.ap === undefined ? c.ap : v.ap)) return fallo('Pon el nombre o el apodo.');
        var cambios = CAMPOS_CLIENTE.filter(function (k) { return v[k] !== undefined && v[k] !== (c[k] || ''); });
        if (!cambios.length && !nuevo) return { ok: true, tocados: [] };
        if (nuevo) apunta('CLIENTE_NUEVO', '', o.id, '', v.n || v.ap); else cambios.forEach(function (k) { var oc = k === 'dni' || k === 'nac' || k === 'dir'; apunta('CLIENTE_' + k.toUpperCase(), '', o.id, oc ? '' : c[k], oc ? (v[k] ? 'Cambiado' : 'Quitado') : v[k]); });
        cambios.forEach(function (k) { c[k] = v[k]; }); aviso = revisaCliente(v);
        st.clientes[o.id] = c; toca1('clientes', c); break;
      }
      case 'crear': {
        if (!idBueno(o.id)) return fallo('Ficha no válida.');
        if (st.fichas[o.id]) return { ok: true, repetida: true, tocados: [] };
        var d = o.datos || {}, T = TIPOS[d.tipo];
        if (!T) return fallo('Elige qué es.');
        if (!limpio(d.texto)) return fallo('Escribe algo.');
        if (d.cliente && !st.clientes[d.cliente]) return fallo('No se encuentra el cliente.');
        if (d.cliente && st.clientes[destino(st, d.cliente)].borrado) return fallo('Los datos de ese cliente se borraron. Si ha vuelto, créalo de nuevo.');
        var imp = d.importe ? centimos(d.importe) : 0;
        if (imp === null || imp < 0) return fallo('El importe no es válido.');
        var est = d.estado || T.inicio;
        if (!T.pasos.some(function (p) { return p[0] === est; })) return fallo('Ese paso no existe.');
        if (d.tipo === 'VENTA' && est === 'ENTREGADA' && !imp) return fallo('¿Cuánto debe? Pon el importe.');
        f = { id: o.id, tipo: d.tipo, estado: est, texto: limpio(d.texto), cliente: destino(st, d.cliente), clienteTexto: limpio(d.clienteTexto, 120), bici: limpio(d.bici, 120), importe: imp, cobrado: 0, fecha: d.fecha ? dia(d.fecha) : '', hora: /^\d{2}:\d{2}$/.test(d.hora || '') ? d.hora : '', resp: limpio(d.resp, 60), proveedor: limpio(d.proveedor, 80), avisos: 0, ultimoAviso: '', perdido: '', origen: limpio(d.origen, 40), dudoso: false, creado: ahora, por: o.por || '', movido: ahora };
        if (d.tipo === 'TALLER') {
          var mx = d.maximo ? centimos(d.maximo) : 0; if (mx === null || mx < 0) return fallo('El importe máximo no es válido.');
          f.entrega = d.entrega ? dia(d.entrega) : ''; f.entregaHora = f.entrega && /^\d{2}:\d{2}$/.test(d.entregaHora || '') ? d.entregaHora : ''; f.maximo = mx; f.deja = limpio(d.deja, 200); f.llega = limpio(d.llega, 300); f.serie = limpio(d.serie, 60);
          if (est === 'ENTRADA') ponRecep(f, 'FALTA');
        }
        if (deArticulos(d) && d.trabajos && !soloPiezas(d.trabajos)) return fallo('En una venta o un pedido solo van artículos.');
        if ((deTallerOPresu(d) && (d.trabajos || d.tbici || d.elec)) || (deArticulos(d) && d.trabajos && d.trabajos.length)) { var mt = ponTrabajos(f, d); if (mt) return fallo(mt); if (f.trabajos.length) f.importe = sumaLista(f.trabajos); }
        if (d.espera && o.por === 'Web') f.espera = { de: limpio(d.espera.de, 60), mano: !!d.espera.mano, desde: ahora };
        if (d.tipo === 'TAREA' && d.interno) {
          if (!(d.minutos >= 15 && d.minutos <= 14400) || Math.floor(d.minutos) !== d.minutos) return fallo('Pon cuánto tiempo hace falta.');
          f.interno = true; f.minutos = d.minutos; f.cliente = f.clienteTexto = ''; f.importe = 0;
        }
        if (est === 'CITA' && f.fecha && f.hora && !hayHueco(st, f.fecha, f.hora)) {
          if (o.por === 'Web' && !o.forzar) return { error: 'Esa hora ya no está libre.', lleno: true };
          aviso = 'Guardada, pero esa hora ya estaba llena o cerrada.';
        } else if (pisa(st, f)) aviso = 'Guardada, pero se pisa con otra reparación en la agenda.';
        if (f.tipo === 'PRESUPUESTO' && est === 'ENVIADO') manda();
        st.fichas[f.id] = f; apunta('CREAR', f.id, f.cliente, '', T.nombre + ' · ' + nombrePaso(f.tipo, f.estado), f.texto); toca1('fichas', f); break;
      }
      case 'campos': {
        var cc = o.campos || {}, algo = false, van = [], i, k, val;
        for (i = 0; i < CAMPOS_FICHA.length; i++) {
          k = CAMPOS_FICHA[i]; if (cc[k] === undefined) continue;
          val = cc[k];
          if (k === 'importe' || k === 'maximo') { val = centimos(val); if (val === null || val < 0) return fallo('El importe no es válido.'); }
          else if (k === 'cliente') { if (val && !st.clientes[val]) return fallo('No se encuentra el cliente.'); val = destino(st, val); if (val && st.clientes[val].borrado) return fallo('Los datos de ese cliente se borraron.'); }
          else if (k === 'minutos') { if (!interno(f) || !(val >= 15 && val <= 14400) || Math.floor(val) !== val) return fallo('El tiempo no es válido.'); }
          else if (k === 'fecha' || k === 'entrega' || k === 'rdia') val = val ? dia(val) : '';
          else if (k === 'hora' || k === 'entregaHora' || k === 'rhora') { val = String(val || ''); if (val && !/^\d{2}:\d{2}$/.test(val)) return fallo('La hora no es válida.'); }
          else val = limpio(val, k === 'texto' || k === 'llega' ? 300 : k === 'deja' ? 200 : 120);
          if (k === 'importe' && val < f.importe && (debia(f) || (f.tipo === 'A_FAVOR' && resto(f) > 0)) && !limpio(o.motivo) && !hace15(f.creado)) return pideMotivo(f.tipo === 'A_FAVOR' ? 'Vas a bajar el saldo a favor.' : 'Vas a bajar lo que debe.');
          if (k === 'texto' && !val) return fallo('El texto no puede quedar vacío.');
          if (val === f[k] || (!val && !f[k])) continue;
          van.push([k, val, f[k]]);
        }
        // Primero se comprueba todo y después se cambia: o entra entero o no entra nada.
        for (i = 0; i < van.length; i++) {
          k = van[i][0]; val = van[i][1];
          if (o.antes && o.antes[k] !== undefined && o.antes[k] !== f[k]) aviso = 'Otra persona también cambió esta ficha. Se ha quedado lo último y lo anterior está en el historial.';
          apunta('CAMPO_' + k.toUpperCase(), f.id, f.cliente, f[k], val, k === 'importe' ? limpio(o.motivo) : ''); f[k] = val; algo = true;
          if (k === 'cliente') { delete f.citaUrl; delete f.citaAv; delete f.citaAnt; }
          // El enlace que se mandó al de antes deja de valer, y lo que contestó tampoco cuenta.
          if (k === 'cliente' && (f.recep || van[i][2])) { f.recep = { e: f.recep && f.recep.e ? 'FALTA' : '', s: ((f.recep && f.recep.s) || 0) + 1 }; delete f.acep; delete f.acepAnt; delete f.cli; delete f.duda; delete f.nov; delete f.rev; (f.fotos || []).forEach(function (y) { delete y.cli; }); f.cliDesde = ahora; if (f.extra) f.extra = { env: '', nota: f.extra.nota || '' }; }
        }
        if (algo) { toca1('fichas', f); if (!aviso && (cc.rdia !== undefined || cc.rhora !== undefined || cc.fecha !== undefined || cc.hora !== undefined || cc.minutos !== undefined) && pisa(st, f)) aviso = 'Guardado, pero se pisa con otra reparación en la agenda.';
          if (!aviso && f.estado === 'CITA' && (cc.fecha !== undefined || cc.hora !== undefined) && f.fecha && f.hora) { var sin = Object.assign({}, st, { fichas: Object.assign({}, st.fichas) }); delete sin.fichas[f.id]; if (!hayHueco(sin, f.fecha, f.hora)) aviso = 'Guardado, pero esa hora está llena o cerrada.'; } } break;
      }
      case 'estado': {
        if (!TIPOS[f.tipo].pasos.some(function (p) { return p[0] === o.estado; })) return fallo('Ese paso no existe.');
        if (f.estado === o.estado) return { ok: true, tocados: [] };
        if (f.tipo === 'A_FAVOR' && o.estado === 'USADO' && resto(f) > 0) return fallo('Todavía le quedan ' + euros(resto(f)) + ' a favor.');
        if (f.estado === 'ANULADA') return fallo('Está anulada. Recupérala primero.');
        if (deudaViva(f) && !hace15(f.movido)) { if (!limpio(o.motivo)) return pideMotivo('Estaba entregada y sin pagar.'); f.debia = true; }
        if (o.estado === TIPOS[f.tipo].fin) f.debia = false;
        if (o.antes && o.antes !== f.estado) aviso = 'Otra persona la había pasado a «' + nombrePaso(f.tipo, f.estado) + '». Se queda en «' + nombrePaso(f.tipo, o.estado) + '».';
        apunta('ESTADO', f.id, f.cliente, nombrePaso(f.tipo, f.estado), nombrePaso(f.tipo, o.estado), limpio(o.motivo));
        // El tiempo reservado con la cita se queda en la agenda cuando llega la bici.
        if (f.estado === 'CITA' && minutosDe(f) && f.fecha && f.hora) { f.rdia = f.fecha; f.rhora = f.hora; }
        if (f.tipo === 'PRESUPUESTO') { if (o.estado === 'ENVIADO' && !o.sigue) manda(); f.noPor = o.estado === 'RECHAZADO' ? (NOES[o.no] ? o.no : 'OTRO') : o.estado === 'ARCHIVADO' ? 'NO_CONTESTA' : ''; }
        if (f.tipo === 'PRESUPUESTO') {
          // Al deshacer vuelve también lo que había aceptado.
          if (o.sigue && o.estado === 'ENVIADO') { if (f.acepAnt) f.acep = f.acepAnt; delete f.acepAnt; } else if (f.acep) { f.acepAnt = f.acep; delete f.acep; }
          hablada();
        }
        // Un dispositivo sin actualizar no pregunta por lo añadido: queda escrito que se hizo sin su respuesta.
        if (o.estado === 'ENTREGADA' && porAceptar(f).length) { var sinR = porAceptar(f); apunta('EXTRA_SIN', f.id, f.cliente, '', res(sinR)); ponA(sinR, 'V'); if (!aviso) aviso = 'Había algo añadido que el cliente no llegó a contestar. Queda apuntado como hecho sin preguntarle.'; }
        if (f.espera) haLlegado(f);
        if (f.tipo === 'ENVIO' && o.estado === 'ENVIADO' && !aviso && delPedido(st, f).some(function (x) { return papeles(x) && x.estado === 'PENDIENTE'; })) aviso = 'Enviado, pero falta hacer el ticket o la factura de este pedido.';
        var eraCita = f.estado === 'CITA'; f.estado = o.estado; if (eraCita && o.estado === 'ENTRADA') ponRecep(f, 'FALTA');
        // No quiso o no contestó, pero ha traído la bici: el presupuesto vuelve a estar por contestar.
        if (eraCita && o.estado === 'ENTRADA' && presuNo(f)) { f.importe = repuesto(f); f.presu = { e: 'ENVIADO', fecha: ahora, cent: f.presu.cent }; manda(); if (!aviso) aviso = 'Su presupuesto estaba cerrado sin un sí. Pregúntale si quiere la reparación.'; } f.movido = ahora; guardaAvisos(o.deshacer); if (f.perdido && !entregada(f)) f.perdido = '';
        // El día de la cita deja de contar en cuanto llega la bici, aunque llegue antes de tiempo.
        if (o.fecha !== undefined) f.fecha = o.fecha ? dia(o.fecha) : ''; else if (f.fecha && (eraCita || dia(f.fecha) <= dia(ahora))) f.fecha = '';
        toca1('fichas', f); break;
      }
      case 'llegada': {
        if (o.deshacer) {
          if (!f.esperaAnt) return { ok: true, tocados: [] };
          [f].concat(delPedido(st, f).filter(function (x) { return papeles(x) && x.estado === 'PENDIENTE'; })).forEach(function (x) { if (!x.esperaAnt) return; x.espera = x.esperaAnt; delete x.esperaAnt; x.movido = x.espera.desde; toca1('fichas', x); });
          apunta('LLEGADA_NO', f.id, f.cliente); break;
        }
        if (!f.espera) return { ok: true, tocados: [] };
        if (o.mano) { f.espera = Object.assign({}, f.espera, { mano: true }); f.movido = ahora; apunta('PEDIR_MANO', f.id, f.cliente, '', f.espera.de); toca1('fichas', f); break; }
        if (o.pedido) { f.espera = Object.assign({}, f.espera, { mano: false }); f.movido = ahora; apunta('PEDIDO_PROV', f.id, f.cliente, '', f.espera.de); toca1('fichas', f); break; }
        haLlegado(f); toca1('fichas', f); break;
      }
      case 'trabajos': {
        if (!deTallerOPresu(f) && !deArticulos(f)) return fallo('Los trabajos se apuntan en una reparación o en un presupuesto.');
        if (deArticulos(f) && !(f.trabajos || []).some(function (x) { return !x.z; }) && !soloPiezas(o.trabajos)) return fallo('En una venta o un pedido solo van artículos.');
        if (f.estado === 'ANULADA') return fallo('Está anulada. Recupérala primero.');
        var g = { trabajos: f.trabajos }, mg = ponTrabajos(g, o), vio = {}, nuevasT; if (mg) return fallo(mg);
        // Lo añadido mientras otra persona tenía la lista abierta no se pierde porque no lo viera.
        if (o.antes !== undefined && o.antes !== firmaTrabajos(f.trabajos)) {
          try { JSON.parse(o.antes).forEach(function (x) { vio[x[0]] = 1; }); } catch (e) { vio = null; }
          nuevasT = vio ? (f.trabajos || []).filter(function (x) { return x.a && !vio[x.k] && !g.trabajos.some(function (y) { return y.k === x.k; }); }) : [];
          if (nuevasT.length) { g.trabajos = g.trabajos.concat(nuevasT); aviso = 'Mientras tenías abierta la lista se añadió algo a la reparación. Se han guardado las dos cosas.'; }
        }
        // Otros trabajos en una que no quiso: es una propuesta nueva y vuelve a contar entera.
        var antesT = f.trabajos || [], otra = presuNo(f) && g.trabajos.length > 0 && firmaTrabajos(antesT) !== firmaTrabajos(g.trabajos), imp2 = g.trabajos.length ? (otra ? sumaLista : importeDe.bind(null, f))(g.trabajos) : antesT.length ? 0 : f.importe;
        if (imp2 < f.importe && debia(f) && !limpio(o.motivo) && !hace15(f.creado)) return pideMotivo('Vas a bajar lo que debe.');
        // La lista entera se cambia de una vez: si otra persona la tocó mientras, se avisa y lo de antes queda en el historial.
        if (!aviso && o.antes !== undefined && o.antes !== firmaTrabajos(antesT) && o.antes !== JSON.stringify(antesT.map(function (x) { return [x.k, x.n, x.p, x.m, x.c]; }))) aviso = 'Otra persona también cambió los trabajos. Se ha quedado lo último y lo anterior está en el historial.';
        if (firmaTrabajos(antesT) !== firmaTrabajos(g.trabajos)) apunta('TRABAJOS', f.id, f.cliente, res(cuentan(antesT)), res(cuentan(g.trabajos)), limpio(o.motivo));
        else if (imp2 !== f.importe) apunta('CAMPO_IMPORTE', f.id, f.cliente, f.importe, imp2, limpio(o.motivo));
        ['trabajos', 'tbici', 'elec', 'minutos'].forEach(function (x) { f[x] = g[x]; }); if (o.rdia !== undefined) { if ((f.rdia || '') + (f.rhora || '') !== g.rdia + g.rhora) apunta('RESERVA', f.id, f.cliente, limpio((f.rdia || '') + ' ' + (f.rhora || '')), limpio(g.rdia + ' ' + g.rhora)); f.rdia = g.rdia; f.rhora = g.rhora; }
        if (f.extra && f.extra.env && porAceptar(f).length && firmaTrabajos(antesT) !== firmaTrabajos(f.trabajos)) f.extra.mas = true;
        f.importe = imp2; if (otra) { f.presu = null; f.noPor = ''; if (!aviso) aviso = 'Trabajos guardados. El presupuesto de antes ya no cuenta: mándale el nuevo.'; } toca1('fichas', f); if (!aviso && pisa(st, f)) aviso = 'Guardado, pero se pisa con otra reparación en la agenda.'; break;
      }
      case 'hecho': {
        var tr = (f.trabajos || []).filter(function (x) { return x.k === o.k; })[0]; if (!tr) return fallo('Ese trabajo ya no está en la ficha.');
        if (tr.a === 'N' && !o.quitar) return fallo('El cliente no lo quiso.');
        if (!!tr.h === !o.quitar) return { ok: true, tocados: [] };
        tr.h = o.quitar ? '' : ahora; if (presuNo(f) && !entregada(f)) f.importe = importeDe(f, f.trabajos); apunta(o.quitar ? 'HECHO_NO' : 'HECHO', f.id, f.cliente, '', tr.n); toca1('fichas', f); break;
      }
      case 'reloj': {
        if (f.tipo !== 'TALLER') return fallo('El tiempo se cuenta en las reparaciones.');
        if (o.min !== undefined) {
          if (!(o.min >= 0 && o.min <= 6000) || Math.floor(o.min) !== o.min) return fallo('Pon el tiempo en minutos.');
          apunta('TIEMPO', f.id, f.cliente, duracion(Math.round(((f.reloj || {}).s || 0) / 60)), duracion(o.min));
          if (o.min) f.reloj = { s: o.min * 60 }; else delete f.reloj; toca1('fichas', f); break;
        }
        if (!o.poner) { if (!paraReloj(f, ahora)) return { ok: true, tocados: [] }; toca1('fichas', f); break; }
        if (relojCorre(f)) return { ok: true, tocados: [] };
        if (f.estado !== 'EN_MARCHA') return fallo('Para contar el tiempo, pásala a «En marcha».');
        // Nadie arregla dos bicis a la vez: al empezar con una se para la que tuviera.
        Object.keys(st.fichas).forEach(function (k) {
          var x = st.fichas[k]; if (x === f || !relojCorre(x) || x.reloj.por !== (o.por || '')) return;
          paraReloj(x, ahora); toca1('fichas', x); aviso = 'Se ha parado el tiempo de «' + x.texto.slice(0, 60) + '».';
        });
        f.reloj = Object.assign({ s: 0 }, f.reloj, { ini: ahora, por: o.por || '' }); toca1('fichas', f); break;
      }
      case 'paso': {
        // Lo que lleva por dentro un trabajo, como una revisión: s: [[texto, cuándo, quién], ...]. Es interno y no cambia ni el precio ni el tiempo.
        var tp = (f.trabajos || []).filter(function (x) { return x.k === o.k; })[0], pt = limpio(o.paso, 160), ps; if (!tp) return fallo('Ese trabajo ya no está en la ficha.');
        if (f.tipo !== 'TALLER') return fallo('La lista de cosas por hacer es de las reparaciones.');
        if (tp.a === 'N' && !o.quitar) return fallo('El cliente no lo quiso.');
        if (!pt) return fallo('Falta decir qué se ha hecho.');
        ps = (tp.s || []).filter(function (x) { return x[0] !== pt; });
        if (o.quitar ? ps.length === (tp.s || []).length : ps.length < (tp.s || []).length) return { ok: true, tocados: [] };
        if (!o.quitar) ps = ps.concat([[pt, ahora, limpio(o.por, 60)]]);
        if (ps.length > 80 || JSON.stringify(f.trabajos).length > 30000) return fallo('Hay demasiadas cosas marcadas en esta ficha.');
        if (ps.length) tp.s = ps; else delete tp.s; toca1('fichas', f); break;
      }
      case 'presu': {
        if (['ENVIADO', 'ACEPTADO', 'RECHAZADO', 'ARCHIVADO', ''].indexOf(o.valor) < 0) return fallo('Cambio no válido.');
        if (o.no && !Object.prototype.hasOwnProperty.call(NOES, o.no)) return fallo('Ese motivo no existe.');
        if (f.tipo === 'PRESUPUESTO') {
          if (o.valor === 'ACEPTADO') return fallo('Di si es una venta, un pedido o un trabajo de taller.');
          if (o.valor === 'ENVIADO' && f.estado === 'ENVIADO') { manda(); f.movido = ahora; apunta('PRESU', f.id, f.cliente, '', 'Presupuesto enviado otra vez', euros(f.importe)); toca1('fichas', f); break; }
          return aplicar(st, Object.assign({}, o, { op: 'estado', estado: o.valor || 'POR_HACER', sigue: !!o.deshacer, motivo: o.valor === 'RECHAZADO' && o.no ? NOES[o.no] : '' }));
        }
        if (f.tipo !== 'TALLER' || f.estado === 'ANULADA') return fallo('El presupuesto va en una reparación abierta.');
        var pa = (f.presu && f.presu.e) || ''; if (pa === o.valor && o.valor !== 'ENVIADO') return { ok: true, tocados: [] };
        if (entregada(f)) return fallo('La bici ya está entregada.');
        // cent es lo que decía el presupuesto. Si no lo quiere, deja de contar como dinero por cobrar; si vuelve atrás, se repone.
        var eraNo = presuNo(f), ct = eraNo ? repuesto(f) : f.importe, seNiega = o.valor === 'RECHAZADO' || o.valor === 'ARCHIVADO';
        if (seNiega && !eraNo && debia(f) && !limpio(o.motivo)) return pideMotivo('Entregada y sin pagar: si no lo quiere, baja lo que debe.');
        f.presu = o.valor ? { e: o.valor, fecha: ahora, cent: o.valor === 'ENVIADO' || !f.presu ? ct : f.presu.cent } : null; if (seNiega) f.presu.antes = ct;
        if (presuNo(f)) f.importe = importeDe(f, f.trabajos || []); else if (eraNo) f.importe = ct;
        if (o.valor === 'ENVIADO' && !o.deshacer) { funde(); manda(); } else hablada();
        // Estaba apartada para recoger sin reparar: vuelve a la cola del taller.
        if (eraNo && !presuNo(f) && f.estado === 'LISTA') { f.estado = 'ENTRADA'; f.movido = ahora; }
        if (eraNo && pisa(st, f)) aviso = 'Guardado, pero su hora de taller ya la ocupa otra reparación. Ponle otra.';
        f.noPor = o.valor === 'RECHAZADO' ? o.no || 'OTRO' : o.valor === 'ARCHIVADO' ? 'NO_CONTESTA' : '';
        apunta('PRESU', f.id, f.cliente, '', { ENVIADO: o.deshacer ? 'Presupuesto abierto otra vez' : 'Presupuesto enviado', ACEPTADO: 'Presupuesto aceptado', RECHAZADO: 'No acepta el presupuesto', ARCHIVADO: 'Presupuesto archivado sin respuesta', '': 'Sin presupuesto' }[o.valor], euros(ct) + (o.valor === 'RECHAZADO' && o.no ? '. ' + NOES[o.no] : '') + (limpio(o.motivo) ? '. ' + limpio(o.motivo) : '')); toca1('fichas', f); break;
      }
      case 'seguir': {
        // Lo que ha dicho el cliente, o el archivo automático.
        var sg, aS = ajustesDe(st), hoyS = dia(ahora), dicho = '';
        if (o.valor === 'ABRIR') {
          if (presuVivo(f)) return { ok: true, tocados: [] };
          if (!(presuNo(f) && !entregada(f) && f.estado !== 'ANULADA') && !(f.tipo === 'PRESUPUESTO' && (f.estado === 'RECHAZADO' || f.estado === 'ARCHIVADO'))) return fallo('No hay ningún presupuesto que abrir.');
          delete f.acepAnt; delete f.cli; sg = segDe(f); f.seg = { env: sg.env, desde: ahora, n: 0, ult: '', prox: '', dijo: 'PIENSA' };
          return aplicar(st, Object.assign({}, o, { op: 'presu', valor: 'ENVIADO', deshacer: true }));
        }
        if (o.valor === 'ARCHIVAR') {
          if (!presuVivo(f) || (o.solo && (f.duda || noSeArchiva(f) || seguimiento(f, aS).archiva > hoyS))) return { ok: true, tocados: [] };
          return aplicar(st, Object.assign({}, o, { op: 'presu', valor: 'ARCHIVADO' }));
        }
        if (o.valor === 'DESHACER') { if (!f.seg || !f.seg.ant) return { ok: true, tocados: [] }; f.seg = f.seg.ant; apunta('SEGUIR', f.id, f.cliente, '', 'Deshecho'); toca1('fichas', f); break; }
        if (['PIENSA', 'OTRODIA', 'NOCONTESTA'].indexOf(o.valor) < 0) return fallo('Cambio no válido.');
        // Una respuesta apuntada sin conexión puede llegar cuando ya se archivó: se vuelve a abrir.
        if (!presuVivo(f)) { if (o.valor === 'NOCONTESTA' || resultado(f).e !== 'ARCHIVADO') return fallo('Ese presupuesto ya está cerrado.'); sg = aplicar(st, Object.assign({}, o, { op: 'seguir', valor: 'ABRIR' })); if (sg.error) return sg; tocados = tocados.concat(sg.tocados); }
        if (o.valor === 'OTRODIA') { var kp = dia(o.fecha); if (!kp || kp <= hoyS || kp > sumar(hoyS, 365)) return fallo('Elige un día a partir de mañana.'); sigue({ desde: ahora, n: 0, ult: '', prox: kp, dijo: 'OTRODIA' }); dicho = 'Hablar otra vez el ' + corto(kp); }
        else if (o.valor === 'PIENSA') { sigue({ desde: ahora, n: 0, ult: '', prox: '', dijo: 'PIENSA' }); dicho = 'Se lo está pensando'; }
        else { sigue({ n: segDe(f).n + 1, ult: ahora }); dicho = 'Llamado y no contesta'; }
        apunta('SEGUIR', f.id, f.cliente, '', dicho, limpio(o.nota)); toca1('fichas', f); break;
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
        fo.oculta = !o.quitar; delete fo.cli; apunta(o.quitar ? 'FOTO_SI' : 'FOTO_NO', f.id, f.cliente); toca1('fichas', f); break;
      }
      /** Qué fotos ve el cliente junto a lo que se le pregunta. ks: las líneas a las que acompaña; vacío, deja de verla. */
      case 'fotoCliente': {
        var fc = (f.fotos || []).filter(function (x) { return x.id === o.id; })[0], pen = porAceptar(f), kc = Array.isArray(o.ks) ? o.ks : []; if (!fc) return fallo('No se encuentra esa foto.');
        var van2 = pen.filter(function (x) { return kc.indexOf(x.k) >= 0; }), nk = van2.map(function (x) { return x.k; });
        if (!kc.length) { if (!fc.cli) return { ok: true, tocados: [] }; delete fc.cli; apunta('FOTO_CLI_NO', f.id, f.cliente); toca1('fichas', f); break; }
        if (fc.oculta) return fallo('Esa foto está quitada de la ficha.');
        if (!nk.length) return { ok: true, tocados: [], aviso: 'Eso ya no está pendiente de contestar: el cliente no ve la foto.' };
        if (fc.cli && fc.cli.join() === nk.join()) return { ok: true, tocados: [] };
        if (fotosPara(f).filter(function (x) { return x.id !== fc.id; }).length >= FOTOS_CLI) return fallo('Como mucho ' + FOTOS_CLI + ' fotos para el cliente: así se abre rápido en su móvil.');
        fc.cli = nk; apunta('FOTO_CLI', f.id, f.cliente, '', limpio(van2.map(function (x) { return x.n; }).join(', '), 300)); toca1('fichas', f); break;
      }
      /** Qué se hizo con el aviso de revisión de esta entrega. no: esta vez no se le avisa. quitar: se deshace. */
      case 'revAviso': {
        var cr = st.clientes[destino(st, f.cliente)];
        if (o.quitar) { if (!f.rev) return { ok: true, tocados: [] }; delete f.rev; apunta('REV_OTRA', f.id, f.cliente); toca1('fichas', f); break; }
        if (f.tipo !== 'TALLER' || f.estado !== 'ENTREGADA' || !cr) return fallo('El aviso de revisión es para una bici ya entregada y con su cliente.');
        if (!o.no && cr.noRev) return fallo('Este cliente pidió que no le avisemos de las revisiones.');
        if (f.rev && (o.no || !f.rev.no)) return { ok: true, repetida: true, tocados: [], aviso: f.rev.no ? '' : 'Ya se le había avisado de esta revisión.' };
        f.rev = { f: ahora, por: o.por || '' }; if (o.no) f.rev.no = 1; apunta(o.no ? 'REV_NO' : 'REV_AVISO', f.id, f.cliente); toca1('fichas', f); break;
      }
      /** El cliente no quiere que le avisen de las revisiones, o vuelve a quererlo. */
      case 'clienteAvisos': {
        var ca = st.clientes[destino(st, o.id)]; if (!ca || ca.borrado) return fallo('No se encuentra el cliente.');
        if (!!ca.noRev === !!o.no) return { ok: true, tocados: [] };
        if (o.no) ca.noRev = { f: ahora, por: o.por || '' }; else delete ca.noRev;
        apunta(o.no ? 'AVISOS_NO' : 'AVISOS_SI', '', ca.id); toca1('clientes', ca); break;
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
        if (o.tipo === 'PRESUPUESTO') { f.presuOk = null; f.presu = null; funde(); if (e2 !== 'ENVIADO') delete f.acep; }
        // Si lo aceptó él desde su enlace, cuentan su día y su importe.
        else if (o.aceptado && f.tipo === 'PRESUPUESTO') { var ac = f.acep || { fecha: ahora, cent: f.importe }; f.presuOk = { fecha: ac.fecha, cent: ac.cent }; f.noPor = ''; if (o.tipo === 'TALLER') f.presu = { e: 'ACEPTADO', fecha: ac.fecha, cent: ac.cent }; }
        hablada(); delete f.cli; delete f.acepAnt;
        if (o.tipo !== 'TAREA') f.interno = false;
        f.tipo = o.tipo; f.estado = e2; f.movido = ahora; guardaAvisos(o.deshacer); if (f.perdido && !entregada(f)) f.perdido = ''; toca1('fichas', f); break;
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
        var mv = st.movs[o.mov]; if (!mv) return st.movs[o.id] ? { ok: true, repetida: true, tocados: [['fichas', st.movs[o.id].ficha]] } : fallo('No se encuentra ese cobro.');
        if (mv.anula) return fallo('Ese movimiento ya está anulado.');
        // Un pago hecho con saldo son dos apuntes o más: se quitan todos juntos o ninguno.
        var raiz = mv.de || mv.id, juntos = Object.keys(st.movs).map(function (k) { return st.movs[k]; }).filter(function (x) { return x.id === raiz || x.de === raiz; }).sort(function (a, b) { return a.id < b.id ? -1 : 1; }), quita = {}, contra = {};
        // Anulado de verdad es el que tiene su apunte contrario: si algo se cortó a medias, aquí se termina.
        Object.keys(st.movs).forEach(function (k) { if (st.movs[k].anula) contra[st.movs[k].anula] = 1; });
        if (juntos.every(function (x) { return contra[x.id]; })) {
          if (!st.movs[o.id]) return fallo('Ese movimiento ya está anulado.');
          return { ok: true, repetida: true, tocados: deNuevo(st, juntos) };
        }
        juntos.forEach(function (x) { if (contra[x.id]) return; quita[x.ficha] = (quita[x.ficha] || 0) + x.cent; });
        if (Object.keys(quita).some(function (k) { return st.fichas[k].cobrado - quita[k] < 0; })) return fallo('Ese dinero ya se devolvió. Quita antes la devolución.');
        juntos.forEach(function (x, n) {
          if (contra[x.id]) { tocados = tocados.concat(deNuevo(st, [x])); return; }
          var idA = n ? o.id + '-' + n : o.id, fx = st.fichas[x.ficha]; x.anulado = true;
          st.movs[idA] = { id: idA, opId: o.opId || '', ficha: x.ficha, cliente: x.cliente, fecha: ahora, clase: 'ANULACION', cent: -x.cent, medio: x.medio, nota: limpio(o.nota), por: o.por || '', anula: x.id, anulado: false, dudoso: false };
          tocados.push(['movs', x.id], ['movs', idA]);
          fx.cobrado -= x.cent; fx.dudoso = false; if (fx.tipo === 'A_FAVOR') { if (fx.estado === 'ANULADA') aviso = 'El saldo de donde salió estaba anulado y sigue así. Si hay que devolvérselo, apunta uno nuevo.'; else fx.estado = resto(fx) <= 0 ? 'USADO' : 'DISPONIBLE'; }
          apunta('ANULACION', fx.id, fx.cliente, '', euros(Math.abs(x.cent)), limpio(o.nota)); toca1('fichas', fx);
        }); break;
      }
      case 'saldo': {
        // Paga lo que debe con lo que tiene a favor: baja el saldo y la deuda a la vez.
        if (!idBueno(o.id) || String(o.id).length > 50) return fallo('Movimiento no válido.');
        if (st.movs[o.id]) return { ok: true, repetida: true, tocados: deNuevo(st, Object.keys(st.movs).map(function (k) { return st.movs[k]; }).filter(function (x) { return x.id === o.id || x.de === o.id; })) };
        var qs = centimos(o.cent), saldos = conSaldo(st, f.cliente), hay = saldos.reduce(function (s, x) { return s + resto(x); }, 0);
        if (!qs || qs < 0) return fallo('Pon el importe.');
        if (f.tipo === 'A_FAVOR' || f.tipo === 'PRESUPUESTO' || f.estado === 'ANULADA') return fallo('Aquí no se puede usar el saldo.');
        if (qs > resto(f)) return fallo(resto(f) > 0 ? 'Solo quedan ' + euros(resto(f)) + ' por pagar.' : 'No queda nada por pagar.');
        if (qs > hay) return fallo('Solo tiene ' + euros(hay) + ' a favor.');
        var pone = function (idM, fx, c, de) { st.movs[idM] = { id: idM, opId: o.opId || '', ficha: fx.id, cliente: fx.cliente, fecha: ahora, clase: 'COBRO', cent: c, medio: 'SALDO', nota: '', por: o.por || '', anula: '', anulado: false, dudoso: false }; if (de) st.movs[idM].de = de; tocados.push(['movs', idM]); fx.cobrado = (fx.cobrado || 0) + c; apunta('COBRO', fx.id, fx.cliente, '', euros(c), 'SALDO'); toca1('fichas', fx); };
        var falta = qs; pone(o.id, f, qs);
        saldos.forEach(function (x, n) { var c = Math.min(falta, resto(x)); if (!c) return; falta -= c; pone(o.id + '-' + (n + 1), x, c, o.id); x.estado = resto(x) <= 0 ? 'USADO' : 'DISPONIBLE'; }); break;
      }
      case 'revisado': { if (!f.dudoso) return { ok: true, tocados: [] }; f.dudoso = false; apunta('REVISADO', f.id, f.cliente); toca1('fichas', f); break; }
      case 'perdido': {
        if (o.quitar) { if (!f.perdido) return { ok: true, tocados: [] }; apunta('PERDIDO_NO', f.id, f.cliente, f.perdido, ''); f.perdido = ''; if (!o.deshacer) f.movido = ahora; toca1('fichas', f); break; }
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
        apunta('ESTADO', f.id, f.cliente, nombrePaso(f.tipo, f.estado), 'Anulada', limpio(o.motivo)); f.antesAnular = f.estado; f.estado = 'ANULADA'; f.movido = ahora; toca1('fichas', f); break;
      }
      case 'recuperar': { if (f.estado !== 'ANULADA') return { ok: true, tocados: [] }; 
        var vu = TIPOS[f.tipo].pasos.some(function (p) { return p[0] === f.antesAnular; }) ? f.antesAnular : f.tipo === 'TALLER' && f.fecha && f.hora ? 'CITA' : TIPOS[f.tipo].inicio;
        if (vu === 'CITA' && f.fecha && f.hora && !hayHueco(st, f.fecha, f.hora)) aviso = 'Recuperada, pero esa hora ya está llena o cerrada. Llama al cliente y cambia el día.';
        f.estado = vu; f.antesAnular = ''; if (presuVivo(f)) { var sr = segDe(f); f.seg = { env: sr.env, desde: ahora, n: 0, ult: '', prox: '', dijo: sr.dijo || '' }; } if (!aviso && pisa(st, f)) aviso = 'Recuperada, pero se pisa con otra reparación en la agenda.'; f.movido = ahora; apunta('ESTADO', f.id, f.cliente, 'Anulada', nombrePaso(f.tipo, f.estado)); toca1('fichas', f); break; }
      case 'nota': {
        if (!limpio(o.texto)) return fallo('Escribe la nota.');
        if (!f && !st.clientes[o.cliente]) return fallo('No se sabe de quién es la nota.');
        apunta('NOTA', f ? f.id : '', f ? f.cliente : o.cliente, '', '', limpio(o.texto, 2000)); if (f) toca1('fichas', f); break;
      }
      /** Lo que la tienda le cuenta al cliente en su enlace. */
      case 'novedad': {
        var tn = limpio(o.texto, 300); if (!tn) return fallo('Escribe qué quieres contarle.'); if (!idBueno(o.id)) return fallo('Novedad no válida.');
        if (!f.cliente || f.estado === 'ANULADA' || !(PASOS_CLI[f.tipo] || f.tipo === 'PRESUPUESTO')) return fallo('En esta ficha no hay ningún cliente que lo pueda ver.');
        if (o.cliente && destino(st, o.cliente) !== f.cliente) return { ok: true, tocados: [], aviso: 'La ficha ha pasado a otro cliente. No se ha publicado.' };
        if ((f.nov || []).some(function (x) { return x.id === o.id; })) return { ok: true, repetida: true, tocados: [] };
        f.nov = (f.nov || []).concat([{ id: o.id, f: ahora, t: tn }]).slice(-20); apunta('NOVEDAD', f.id, f.cliente, '', '', tn); toca1('fichas', f); break;
      }
      case 'novedadNo': {
        var qn1 = (f.nov || []).filter(function (x) { return x.id === o.id; })[0]; if (!qn1) return { ok: true, tocados: [] };
        f.nov = f.nov.filter(function (x) { return x !== qn1; }); apunta('NOVEDAD_NO', f.id, f.cliente, '', '', qn1.t); toca1('fichas', f); break;
      }
      case 'aviso': {
        if (o.clave === 'ESTADO') {
          if (o.cliente && destino(st, o.cliente) !== f.cliente) return { ok: true, tocados: [], aviso: 'La ficha ha pasado a otro cliente y ese enlace ya no vale. Mándaselo al nuevo.' };
          apunta('AVISO', f.id, f.cliente, '', '', 'ESTADO'); toca1('fichas', f); break;
        }
        if (o.clave === 'RECEPCION') {
          if (!recepViva(f)) return fallo('A esta bici ya no se le manda el enlace: no está en el taller o no quiso la reparación.');
          if (o.cliente && destino(st, o.cliente) !== f.cliente) return { ok: true, tocados: [], aviso: 'La ficha ha pasado a otro cliente y ese enlace ya no vale. Mándaselo al nuevo.' };
          // Si el cliente contestó mientras este aviso esperaba conexión, manda lo que dijo el cliente.
          if (!(f.recep && (f.recep.e === 'OK' || f.recep.e === 'CAMBIO') && new Date(f.recep.fecha) >= new Date(ahora)) && !(f.recep && f.recep.e === 'OK' && !recepCambiada(f))) {
            // Lo que dijo se guarda por si se deshace. Volver a mandárselo cuenta como haberlo hablado.
            var ar = f.recep || {}, vr = ar.e === 'ENVIADO' ? ar.ant : ar.e && ar.e !== 'FALTA' ? { e: ar.e, fecha: ar.fecha, h: ar.h, texto: ar.texto } : null;
            if (ar.e === 'CAMBIO') apunta('RECEP_VISTO', f.id, f.cliente);
            ponRecep(f, 'ENVIADO', vr ? { fecha: ahora, ant: vr } : { fecha: ahora });
          }
          apunta('AVISO', f.id, f.cliente, '', '', 'RECEPCION'); toca1('fichas', f); break;
        }
        if (o.clave === 'EXTRA') {
          if (o.cliente && destino(st, o.cliente) !== f.cliente) return { ok: true, tocados: [], aviso: 'La ficha ha pasado a otro cliente y ese enlace ya no vale. Mándaselo al nuevo.' };
          if (!recepViva(f) || !porAceptar(f).length) return { ok: true, tocados: [], aviso: 'Lo añadido ya no está pendiente de contestar.' };
          f.extra = Object.assign({}, f.extra, { env: ahora, mas: false, nuevo: vista(), ant: { env: (f.extra && f.extra.env) || '', mas: !!(f.extra && f.extra.mas), nuevo: (f.extra && f.extra.nuevo) || '', duda: f.duda || null } }); hablada(); apunta('AVISO', f.id, f.cliente, '', '', 'EXTRA'); toca1('fichas', f); break;
        }
        if (CLAVES_SEG.indexOf(o.clave) >= 0 && presuVivo(f)) hablada(); if (CLAVES_SEG.indexOf(o.clave) >= 0 && presuVivo(f)) sigue({ n: segDe(f).n + 1, ult: ahora }); f.avisos = (f.avisos || 0) + 1; f.ultimoAviso = ahora; if (o.clave === 'CITA') { delete f.citaAnt; if (f.estado === 'CITA' && citaEve(f, ajustesDe(st)) <= dia(ahora)) { f.citaAnt = f.citaAv || 0; f.citaAv = { k: citaK(f), m: 'WHATS' }; } } apunta('AVISO', f.id, f.cliente, '', '', limpio(o.clave, 20)); toca1('fichas', f); break; }
      case 'avisoNo': { if (o.clave === 'ESTADO') { apunta('AVISO_NO', f.id, f.cliente); toca1('fichas', f); break; } if (o.clave === 'EXTRA') { if (!f.extra || !f.extra.env) return { ok: true, tocados: [] }; var ae = f.extra.ant || {}; f.extra.env = ae.env || ''; f.extra.mas = !!ae.mas; f.extra.nuevo = ae.nuevo || ''; if (ae.duda && !f.duda) f.duda = ae.duda; delete f.extra.ant; apunta('AVISO_NO', f.id, f.cliente); toca1('fichas', f); break; } if (o.clave === 'RECEPCION') { if (!f.recep || f.recep.e !== 'ENVIADO') return { ok: true, tocados: [] }; ponRecep(f, 'FALTA', f.recep.ant); apunta('AVISO_NO', f.id, f.cliente); toca1('fichas', f); break; } if (!f.avisos) return { ok: true, tocados: [] }; f.avisos--; f.ultimoAviso = o.anterior || ''; if (o.clave === 'CITA' && f.citaAnt !== undefined) { if (f.citaAnt) f.citaAv = f.citaAnt; else delete f.citaAv; delete f.citaAnt; } if (CLAVES_SEG.indexOf(o.clave) >= 0 && f.seg && f.seg.ant) f.seg = f.seg.ant; apunta('AVISO_NO', f.id, f.cliente); toca1('fichas', f); break; }
      // La caja pone la página donde el cliente cancela su cita, o la quita si se apagan los recordatorios.
      case 'citaEnlace': {
        var cu = String(o.url || ''); if (cu && !/^https:\/\/[a-zA-Z0-9.:-]{1,120}\/tucita#[\w-]{32}$/.test(cu)) return fallo('Ese enlace no es válido.');
        if (f.tipo !== 'TALLER' || f.estado !== 'CITA' || (f.citaUrl || '') === cu || (o.cliente && destino(st, o.cliente) !== f.cliente)) return { ok: true, tocados: [] };
        if (cu) f.citaUrl = cu; else delete f.citaUrl; toca1('fichas', f); break;
      }
      // Ya se le ha recordado de otra manera, o no hace falta. «para» es el día y la hora que tenía: si ha cambiado, no cuenta. El WhatsApp mandado antes de la víspera (al reservarla) tampoco: ese no es el recordatorio.
      case 'citaAviso': {
        if (['WHATS', 'HABLADO', 'NO', ''].indexOf(o.valor) < 0) return fallo('Ese aviso no existe.');
        if (f.tipo !== 'TALLER' || f.estado !== 'CITA' || (o.para !== undefined && o.para !== citaK(f)) || (o.cliente && destino(st, o.cliente) !== f.cliente) || (citaAvisada(f) ? f.citaAv.m : '') === o.valor) return { ok: true, tocados: [] };
        delete f.citaAnt; if (o.valor) f.citaAv = { k: citaK(f), m: o.valor }; else delete f.citaAv; apunta(o.valor ? 'CITA_AV' : 'CITA_AV_NO', f.id, f.cliente, '', '', o.valor); toca1('fichas', f); break;
      }
      // El cliente ha dicho en su enlace que no viene, pero hay dinero o piezas por medio: lo decide una persona.
      case 'citaNo': {
        if (f.tipo !== 'TALLER' || f.estado !== 'CITA' || (o.para !== undefined && o.para !== citaK(f)) || (o.cliente && destino(st, o.cliente) !== f.cliente)) return { ok: true, tocados: [] };
        f.duda = { fecha: ahora, texto: limpio((f.duda ? f.duda.texto + ' · ' : '') + (limpio(o.texto, 300) || 'No puedo ir a la cita.'), 600) }; delete f.citaAnt; f.citaAv = { k: citaK(f), m: 'NO' }; apunta('DUDA', f.id, f.cliente, '', '', f.duda.texto); toca1('fichas', f); break;
      }
      /** Lo que contesta el cliente desde su enlace. Solo lo puede apuntar el servidor. */
      case 'recepcion': {
        if (!o.delCliente) return fallo('Esto solo lo puede contestar el cliente desde su enlace.');
        if (o.pide === 'PRESU' || o.pide === 'EXTRA') {
          var listaDe = function (l) { return (Array.isArray(l) ? l.slice() : []).sort().join(','); }, tp = limpio(o.texto, 300), pd = pideCliente(f), CAMBIADO = { error: 'La tienda acaba de cambiar algo. Míralo otra vez.', cambiado: true }, rp;
          // La misma respuesta otra vez, porque no le llegó la confirmación.
          if (o.valor === 'OK' && o.huella && (o.pide === 'EXTRA' ? f.extra && f.extra.h === o.huella && !porAceptar(f).length && f.extra.si === listaDe(o.si) : (f.tipo === 'PRESUPUESTO' ? f.estado === 'ENVIADO' && f.acep : f.presu && f.presu.e === 'ACEPTADO') && recepHuella(f) === o.huella)) return { ok: true, repetida: true, tocados: [] };
          // Contestó una cosa, no le llegó la confirmación y ahora dice otra: vale la primera hasta que hable con la tienda.
          if (o.pide === 'EXTRA' ? f.extra && f.extra.h === o.huella && !porAceptar(f).length : f.cli && pd !== 'PRESU' && recepHuella(f) === o.huella) return { error: 'Ya nos había llegado tu primera respuesta.', cambiado: true, ya: true };
          if (pd !== o.pide || clienteHuella(f, pd) !== o.huella) return CAMBIADO;
          if (o.valor === 'CAMBIO') {
            if (!tp) return fallo('Escribe tu duda o qué quieres cambiar.');
            if (f.duda && f.duda.texto === tp) return { ok: true, repetida: true, tocados: [] };
            if (pd === 'PRESU') sigue({ desde: ahora, n: 0, ult: '', prox: '', dijo: 'PIENSA' });
            f.duda = { fecha: ahora, texto: tp }; apunta('DUDA', f.id, f.cliente, '', '', tp); toca1('fichas', f); break;
          }
          if (pd === 'EXTRA') {
            var pe = porAceptar(f), ks = Array.isArray(o.si) ? o.si : [], qs = pe.filter(function (x) { return ks.indexOf(x.k) >= 0; }), qn = pe.filter(function (x) { return ks.indexOf(x.k) < 0; });
            if (o.valor !== 'OK' || qs.length !== ks.length) return fallo('Respuesta no válida.');
            ponA(qs, 'S'); ponA(qn, 'N'); f.extra = Object.assign({}, f.extra, { mas: false, h: o.huella, si: listaDe(ks), fecha: ahora, nuevo: !qn.length ? 'SI' : qs.length ? 'PARTE' : 'NO' }); delete f.duda;
            // En la misma página ha visto todo lo demás.
            if (f.recep && f.recep.e === 'OK') f.recep.h = recepHuella(f);
            if (qs.length) apunta('EXTRA_SI', f.id, f.cliente, '', res(qs)); if (qn.length) apunta('EXTRA_NO', f.id, f.cliente, '', res(qn)); aviso = hechoYNo(qn); toca1('fichas', f); break;
          }
          if (o.valor === 'NO') { rp = aplicar(st, Object.assign({}, o, { op: 'presu', valor: 'RECHAZADO', no: Object.prototype.hasOwnProperty.call(NOES, o.no) ? o.no : 'OTRO' })); if (!rp.error) f.cli = ahora; return rp; }
          if (o.valor !== 'OK') return fallo('Respuesta no válida.');
          var vh = valeHasta(f, ajustesDe(st)); if (vh < dia(ahora)) return fallo('El precio valía hasta el ' + corto(vh) + '. Llama a la tienda y te lo actualizamos.');
          if (f.tipo === 'PRESUPUESTO') { f.acep = { fecha: ahora, cent: f.importe, h: o.huella }; delete f.duda; f.movido = ahora; }
          else { rp = aplicar(st, Object.assign({}, o, { op: 'presu', valor: 'ACEPTADO' })); if (rp.error) return rp; f.presu.cent = f.importe; if (recepDentro(f) && !(f.recep && f.recep.e === 'CAMBIO')) ponRecep(f, 'OK', { fecha: ahora, h: recepHuella(f) }); }
          f.cli = ahora;
          apunta('PRESU_SI', f.id, f.cliente, '', recepTexto(f)); toca1('fichas', f); break;
        }
        if (!recepViva(f)) return fallo('Este enlace ya no vale. Si tienes dudas, llama a la tienda.');
        var hu = recepHuella(f), si = o.valor === 'OK', tr = limpio(o.texto, 300), ra = f.recep || {};
        if (o.huella !== hu) return { error: 'La tienda acaba de cambiar algo. Míralo otra vez.', cambiado: true };
        if (!si && o.valor !== 'CAMBIO') return fallo('Respuesta no válida.');
        if (!si && !tr) return fallo('Escribe qué es lo que no está bien.');
        if (ra.h === hu && ra.e === o.valor && (si || ra.texto === tr)) return { ok: true, repetida: true, tocados: [] };
        ponRecep(f, o.valor, si ? { fecha: ahora, h: hu } : { fecha: ahora, h: hu, texto: tr });
        apunta(si ? 'RECEP_OK' : 'RECEP_NO', f.id, f.cliente, '', recepTexto(f), si ? '' : tr); toca1('fichas', f); break;
      }
      case 'recepHablado': {
        if (!f.recep || f.recep.e !== 'CAMBIO') return { ok: true, tocados: [] };
        if (o.vista && o.vista !== f.recep.fecha) return { ok: true, tocados: [], aviso: 'El cliente ha vuelto a escribir. Míralo en su ficha.' };
        ponRecep(f, 'HABLADO', { fecha: ahora, texto: f.recep.texto }); apunta('RECEP_VISTO', f.id, f.cliente); toca1('fichas', f); break;
      }
      case 'dudaHablada': {
        if (!f.duda) return { ok: true, tocados: [] };
        if (o.vista && o.vista !== f.duda.fecha) return { ok: true, tocados: [], aviso: 'El cliente ha vuelto a escribir. Míralo en su ficha.' };
        delete f.duda; if (presuVivo(f)) sigue({ desde: ahora, n: 0, ult: '', prox: '', dijo: 'PIENSA' }); apunta('RECEP_VISTO', f.id, f.cliente); toca1('fichas', f); break;
      }
      /** Lo que sale con la bici ya en el taller: más trabajos o más piezas. Preguntar al cliente es aconsejable, no obligatorio. */
      case 'extra': {
        if (!puedeExtra(f)) return fallo(presuVivo(f) ? 'Todavía no ha contestado al presupuesto: cambia los trabajos y mándaselo otra vez.' : 'Solo se puede añadir a una bici que está en el taller.');
        var le = limpiaTrabajos(o.lista), eran = f.trabajos || []; if (!le) return fallo('Hay un trabajo o una pieza que no es válida.'); if (!le.length) return fallo('Apunta qué hay que añadir.');
        var tengo = {}; eran.forEach(function (x) { tengo[x.k] = 1; }); if (le.some(function (x) { return tengo[x.k]; })) return { ok: true, repetida: true, tocados: [] };
        if (cuentan(eran).length + le.length > 40) return fallo('Ya hay 40 trabajos y piezas en esta ficha.');
        if (f.importe + sumaLista(le) > 100000000) return fallo('El importe no es válido.');
        // Lo que solo tenía un importe a mano pasa a ser su primera línea, para que siga sumando.
        var bien = f.recep && f.recep.e === 'OK' && !recepCambiada(f);
        if (!eran.length && f.importe) eran = [{ k: 'base-' + String(o.opId || le[0].k).slice(0, 30), id: '', n: limpio(f.texto, 120), p: f.importe, m: 0, c: 1, h: '' }];
        f.trabajos = eran; if (bien) f.recep.h = recepHuella(f);
        var fx = f.extra || {}, pend = porAceptar(f).length > 0, habia = pend && fx.env, notaN = o.sin ? '' : limpio(o.nota, 300), notaV = (pend && fx.nota) || '';
        le.forEach(function (x) { x.h = ''; x.a = o.sin ? 'V' : 'P'; }); f.trabajos = eran.concat(le); f.importe += sumaLista(le);
        if (f.minutos) f.minutos = Math.min(14400, f.minutos + le.reduce(function (a, x) { return a + x.m * x.c; }, 0));
        f.extra = Object.assign({}, fx, { env: habia || '', mas: !!habia && (!!fx.mas || !o.sin), nota: limpio([notaV, notaN === notaV ? '' : notaN].filter(Boolean).join(' '), 300) }); delete f.extra.ant;
        apunta(o.sin ? 'EXTRA_SIN' : 'EXTRA', f.id, f.cliente, '', res(le), limpio(o.nota, 300));
        if (o.entrega && dia(o.entrega) !== f.entrega) { apunta('CAMPO_ENTREGA', f.id, f.cliente, f.entrega, dia(o.entrega)); f.entrega = dia(o.entrega); }
        if (f.estado === 'LISTA') { apunta('ESTADO', f.id, f.cliente, nombrePaso(f.tipo, 'LISTA'), nombrePaso(f.tipo, 'EN_MARCHA')); f.estado = 'EN_MARCHA'; f.movido = ahora; f.avisos = 0; f.ultimoAviso = ''; aviso = 'Añadido. La bici estaba lista y vuelve a «En marcha».'; }
        toca1('fichas', f); if (!aviso && pisa(st, f)) aviso = 'Añadido, pero ahora se pisa con otra reparación en la agenda.'; break;
      }
      /** Lo que se sabe de algo añadido, dicho en la tienda. de: cómo estaba cuando se pulsó, por si el cliente contestó a la vez. */
      case 'extraPon': {
        if (['P', 'S', 'V', 'N'].indexOf(o.a) < 0 || !Array.isArray(o.ks)) return fallo('Cambio no válido.');
        if (entregada(f) || f.estado === 'ANULADA') return fallo('La ficha ya está cerrada.');
        var lx = (f.trabajos || []).filter(function (x) { return x.a && x.a !== o.a && o.ks.indexOf(x.k) >= 0; });
        if (o.de && lx.some(function (x) { return x.a !== o.de; })) return { ok: true, tocados: [], aviso: 'El cliente o un compañero ya lo había contestado. Míralo en la ficha.' };
        if (!lx.length) return { ok: true, tocados: [] };
        if (o.a === 'N') aviso = hechoYNo(lx);
        ponA(lx, o.a); if (f.extra) f.extra.nuevo = vista();
        apunta({ P: 'EXTRA_OTRA', S: 'EXTRA_SI', V: 'EXTRA_SIN', N: 'EXTRA_NO' }[o.a], f.id, f.cliente, '', res(lx)); toca1('fichas', f); if (!aviso && o.a !== 'N' && pisa(st, f)) aviso = 'Guardado, pero se pisa con otra reparación en la agenda.'; break;
      }
      case 'extraVisto': { if (!f.extra || !f.extra.nuevo) return { ok: true, tocados: [] }; f.extra.nuevo = ''; toca1('fichas', f); break; }
      case 'unir': {
        var a = st.clientes[o.de], b = st.clientes[o.a];
        if (!a || !b || o.de === o.a) return fallo('Elige dos contactos distintos.');
        if (a.unido === o.a) return { ok: true, repetida: true, tocados: [['clientes', a.id], ['clientes', b.id]].concat(Object.keys(st.fichas).filter(function (x) { return st.fichas[x].cliente === b.id; }).map(function (x) { return ['fichas', x]; })) };
        if (a.unido || b.unido) return fallo('Uno de los dos ya está unido a otro contacto.');
        if (a.borrado || b.borrado) return fallo('Los datos de uno de los dos se borraron.');
        Object.keys(st.fichas).forEach(function (x) { var g = st.fichas[x]; if (g.cliente === a.id) { g.cliente = b.id; toca1('fichas', g); } });
        Object.keys(st.clientes).forEach(function (x) { if (st.clientes[x].unido === a.id) { st.clientes[x].unido = b.id; toca1('clientes', st.clientes[x]); } });
        if (!b.ap) b.ap = a.ap && normal(a.ap) !== normal(b.n) ? a.ap : normal(a.n) !== normal(b.n) ? a.n : '';
        if (!b.tel) b.tel = a.tel; else if (!b.tel2 && a.tel && telefono(a.tel) !== telefono(b.tel)) b.tel2 = a.tel;
        ['mail', 'dni', 'nac'].forEach(function (k) { if (!b[k] && a[k]) b[k] = a[k]; }); if (!b.dir && !b.cp && !b.pob) ['dir', 'cp', 'pob', 'prov'].forEach(function (k) { if (a[k]) b[k] = a[k]; }); if (a.notas) b.notas = (b.notas ? b.notas + '\n' : '') + a.notas;
        if (a.noRev && !b.noRev) b.noRev = a.noRev;
        a.unido = b.id; apunta('UNIR', '', b.id, a.n || a.ap, b.n || b.ap, a.id); toca1('clientes', a); toca1('clientes', b); break;
      }
      // El cliente pide que se borren sus datos, o han pasado cinco años. Se quita quién es; la reparación, los precios y las fechas se quedan. No se puede deshacer.
      case 'olvidar': {
        var co = st.clientes[o.id]; if (!co || co.unido) return fallo('No se encuentra el cliente.');
        var suyos = Object.keys(st.clientes).filter(function (x) { return x !== co.id && destino(st, x) === co.id; }).concat(co.id), idsC = {}, idsF = {}, quitar = []; suyos.forEach(function (x) { idsC[x] = 1; });
        // Si se cortó a medias, puede faltar alguno de los contactos unidos: se sigue hasta acabar.
        if (suyos.every(function (x) { return st.clientes[x].borrado; })) { if (o.admin) apunta('OLVIDAR', '', co.id); return { ok: true, repetida: true, tocados: suyos.map(function (x) { return ['clientes', x]; }) }; }
        if (!o.admin) return fallo('Los datos de un cliente solo los puede borrar administración.');
        var no = impideOlvidar(st, co.id); if (no) return fallo(no);
        Object.keys(st.fichas).forEach(function (x) { if (idsC[st.fichas[x].cliente]) idsF[x] = 1; });
        // También cuentan los nombres y teléfonos que tuvo antes: los que ya están en la hoja los trae el servidor.
        var antes = (Array.isArray(o.antiguos) ? o.antiguos : []).concat(antiguosDe(st.hist, idsC, idsF));
        var lim = limpiador(suyos.map(function (x) { return st.clientes[x]; }).concat(Object.keys(idsF).map(function (x) { return { ap: st.fichas[x].clienteTexto }; }), antes));
        Object.keys(idsF).forEach(function (x) {
          var g = st.fichas[x]; g.clienteTexto = ''; delete g.firmas; if (g.recep) { delete g.recep.texto; delete g.recep.ant; } delete g.duda; delete g.nov; if (g.extra) g.extra.nota = '';
          ['texto', 'deja', 'llega', 'bici', 'perdido', 'proveedor'].forEach(function (k) { if (g[k]) g[k] = lim(g[k], k === 'bici'); });
          (g.trabajos || []).forEach(function (y) { if (y.n) y.n = lim(y.n); });
          // Las fotos que se quitaron de la ficha se borran del todo. Las de la bici se quedan, sin lo escrito en ellas.
          if (g.fotos) { g.fotos.forEach(function (y) { delete y.cli; if (y.oculta) quitar.push(y.id); else if (y.nota) y.nota = lim(y.nota); }); g.fotos = g.fotos.filter(function (y) { return !y.oculta; }); }
          toca1('fichas', g);
        });
        Object.keys(st.movs).forEach(function (x) { var mo = st.movs[x]; if (idsF[mo.ficha] && mo.nota) { mo.nota = lim(mo.nota); tocados.push(['movs', x]); } });
        suyos.forEach(function (x) { var y = st.clientes[x]; CAMPOS_CLIENTE.forEach(function (k) { y[k] = ''; }); delete y.noRev; y.n = BORRADO; y.borrado = y.borrado || ahora; toca1('clientes', y); });
        var olvida = { clientes: idsC, fichas: idsF, fotos: quitar, limpia: lim };
        st.hist.forEach(function (h) { limpiaHist(h, olvida); });
        apunta('OLVIDAR', '', co.id); return { ok: true, tocados: tocados, aviso: '', olvida: olvida };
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
        var antesB = o.quitar ? null : sitios(st, dia(ahora)), citasB = o.quitar ? 0 : Object.keys(st.fichas).filter(function (x) { var g = st.fichas[x]; return g.tipo === 'TALLER' && g.estado === 'CITA' && !minutosDe(g) && g.fecha === kd && (hb.indexOf('*') >= 0 || hb.indexOf(g.hora) >= 0); }).length;
        st.ajustes.bloqueos = bl; if (antesB) aviso = [movidos(st, antesB, dia(ahora)), citasB ? 'Hay ' + (citasB === 1 ? 'una cita' : citasB + ' citas') + ' en lo que has cerrado: avísales.' : ''].filter(Boolean).join(' ');
        apunta(o.quitar ? 'BLOQUEO_NO' : 'BLOQUEO', '', '', kd, hb.join(' '), limpio(o.motivo, 60)); tocados.push(['ajustes', 'bloqueos']); break;
      }
      case 'ajuste': {
        if (o.clave === 'colores') {
          var vc = o.valor, kc = vc && typeof vc === 'object' && !Array.isArray(vc) ? Object.keys(vc) : null, nc = {};
          if (!kc || kc.length > 60 || kc.some(function (k) { return !limpio(k, 80) || COLORES.indexOf(vc[k]) < 0; })) return fallo('Ese color no existe.');
          kc.forEach(function (k) { nc[limpio(k, 80)] = vc[k]; }); st.ajustes.colores = nc;
        } else if (o.clave === 'reparto') {
          var rp = o.valor || {}, ln = function (x) { return (Array.isArray(x) ? x : []).map(function (n) { return limpio(n, 40); }).filter(Boolean).slice(0, 6); };
          st.ajustes.reparto = {}; Object.keys(AREAS).forEach(function (k) { st.ajustes.reparto[k] = ln(rp[k]); });
        } else if (o.clave === 'agenda' && o.por === 'Web') {
          var ga = o.valor || {}, bienT = function (x) { return Array.isArray(x) && x.length <= 6 && x.every(function (t) { return Array.isArray(t) && /^\d{2}:\d{2}$/.test(t[0]) && /^\d{2}:\d{2}$/.test(t[1]) && t[0] < t[1]; }); }, ls = function (x, re, n) { return Array.isArray(x) && x.length <= n && x.every(function (y) { return re.test(y); }); };
          if (!(ga.capacidad >= 1 && ga.capacidad <= 20 && ga.intervalo >= 15 && ga.intervalo <= 60 && bienT(ga.invierno) && bienT(ga.verano) && ls(ga.dias, /^[1-7]$/, 7) && ls(ga.cerrado, /^\d{4}-\d{2}-\d{2}$/, 400) && ls(ga.solo_manana, /^\d{2}-\d{2}$/, 60) && /^(\d{2}-\d{2})?$/.test(ga.verano_desde) && /^(\d{2}-\d{2})?$/.test(ga.verano_hasta))) return fallo('El horario que manda la web no es válido.');
          var gn = {}; Object.keys(AGENDA).forEach(function (k) { gn[k] = ga[k]; }); var antesA = sitios(st, dia(ahora)); st.ajustes.agenda = gn; aviso = movidos(st, antesA, dia(ahora));
        } else if (o.clave === 'mecanicos') {
          if (!(o.valor >= 1 && o.valor <= 10 && Math.floor(o.valor) === o.valor)) return fallo('Pon cuántas reparaciones se hacen a la vez, de 1 a 10.');
          st.ajustes.mecanicos = o.valor;
        } else if (o.clave === 'seguimiento') {
          var vs = o.valor || {}, en = function (n) { return n >= 1 && n <= 365 && Math.floor(n) === n; }, pl = function (l) { return Array.isArray(l) && l.length >= 1 && l.length <= 5 && l.every(function (n, i) { return en(n) && (!i || n > l[i - 1]) && n < vs.archivo; }); };
          if (!en(vs.archivo) || !pl(vs.taller) || !pl(vs.venta) || !en(vs.valeTaller) || !en(vs.valeVenta)) return fallo('Los contactos van en días, de menos a más, y antes de que se archive.');
          st.ajustes.seguimiento = { taller: vs.taller, venta: vs.venta, archivo: vs.archivo, valeTaller: vs.valeTaller, valeVenta: vs.valeVenta };
        } else if (o.clave === 'tarifa') {
          // Solo lo que la tienda cambia sobre la tarifa de serie: { id: [precio, minutos, quitado] }, y los trabajos propios.
          var vt = o.valor || {}, ct = {}, pr = Array.isArray(vt.propios) ? vt.propios : [], mal = pr.length > 150, bien = function (p, m) { return centimos(p) !== null && p >= 0 && m >= 0 && m <= 2880 && Math.floor(m) === m; };
          Object.keys(vt.cambios || {}).slice(0, 600).forEach(function (k) { var x = vt.cambios[k]; if (!/^[a-z0-9-]{2,60}$/.test(k) || !Array.isArray(x) || !bien(x[0], x[1])) mal = true; else ct[k] = [x[0], x[1], x[2] ? 1 : 0]; });
          pr = pr.map(function (x) { x = x || {}; if (!idBueno(x.id) || !limpio(x.n) || !bien(x.p, x.m)) mal = true; return { id: String(x.id), n: limpio(x.n, 80), p: x.p, m: x.m }; });
          if (mal || JSON.stringify([ct, pr]).length > 40000) return fallo('Hay un precio o un tiempo que no vale.');
          st.ajustes.tarifa = { cambios: ct, propios: pr };
        } else if (o.clave === 'reto') {
          // Lo pone solo administración (lo mira el servidor). «ver»: si lo ve el equipo. Cada mes guarda su objetivo: cambiarlo no toca los ya cerrados.
          var vr = o.valor || {}, me = centimos(vr.meta), pm = centimos(vr.premio || 0), ra = retoDe(st), mh = dia(ahora).slice(0, 7), md = /^20\d{2}-(0[1-9]|1[0-2])$/.test(vr.desde || '') && vr.desde > mh ? vr.desde : mh;
          if (!(me > 0 && me <= 10000000)) return fallo('Pon el objetivo de mano de obra al mes.');
          if (pm === null || pm < 0 || pm > 1000000) return fallo('La cantidad para cada persona no es válida.');
          if (!(vr.presu >= 1 && vr.presu <= 100 && Math.floor(vr.presu) === vr.presu)) return fallo('Pon el porcentaje de presupuestos aceptados, de 1 a 100.');
          if (!(vr.min >= 1 && vr.min <= 500 && Math.floor(vr.min) === vr.min)) return fallo('Pon el mínimo de presupuestos enviados al mes, de 1 a 500.');
          // El variable vale solo para ese mes. Sin «varia» (una web de antes) se queda el que hubiera.
          var vv = Object.assign({}, ra && ra.v); if (vr.varia !== undefined) { if (!(vr.varia >= 0 && vr.varia <= 1000 && Math.floor(vr.varia) === vr.varia)) return fallo('Pon cuántas reseñas nuevas, de 0 a 1.000. Con 0 no hay.'); if (vr.varia) vv[md] = { t: 'RESENAS', meta: vr.varia }; else delete vv[md]; }
          st.ajustes.reto = { v: vv, ver: !!vr.ver, l: (ra ? ra.l : []).filter(function (x) { return x.d < md; }).concat([{ d: md, meta: me, premio: pm, presu: vr.presu, min: vr.min }]).slice(-36) };
        } else if (o.clave === 'resenas') {
          // Solo llega de la web de la empresa (lo mira el servidor). Cada mes guarda [las que había al empezar, las que hay].
          var nr = o.valor && o.valor.total, rs = st.ajustes.resenas || {}, mr = dia(ahora).slice(0, 7), mm = Object.assign({}, rs.m), ur = String((o.valor && o.valor.enlace) || '');
          if (!(nr >= 1 && nr <= 1000000 && Math.floor(nr) === nr)) return fallo('El número de reseñas no es válido.');
          mm[mr] = [mm[mr] ? mm[mr][0] : rs.t || nr, nr]; Object.keys(mm).sort().slice(0, -36).forEach(function (k) { delete mm[k]; });
          st.ajustes.resenas = { t: nr, f: ahora, m: mm, u: /^https:\/\/search\.google\.com\/local\/writereview\?placeid=[A-Za-z0-9_-]{10,200}$/.test(ur) ? ur : rs.u || '' };
        } else if (o.clave === 'revisiones') {
          // Lo pone solo administración (lo mira el servidor).
          var rv = o.valor || {}, nm = {}, ks9 = Object.keys(rv.meses || {}), url = String(rv.cita || '').trim();
          if (!(rv.tope >= 1 && rv.tope <= 50 && Math.floor(rv.tope) === rv.tope)) return fallo('Pon cuántos avisos se enseñan al día, de 1 a 50.');
          if (url && !/^https:\/\/[^\s"'<>]{4,200}$/.test(url)) return fallo('La página para pedir cita tiene que empezar por https://');
          if (ks9.length > 60 || ks9.some(function (k) { var m = rv.meses[k]; nm[k] = m; return !/^[A-Za-z0-9_-]{2,60}$/.test(k) || !(m >= 0 && m <= 36) || Math.floor(m) !== m; })) return fallo('Los meses van de 0 a 36. Con 0 no se avisa.');
          st.ajustes.revisiones = { ver: !!rv.ver, tope: rv.tope, cita: url, meses: nm };
        } else if (o.clave === 'pasos') {
          // Qué lleva cada trabajo por dentro. Solo se guarda lo que la tienda cambia: { id: [línea, ...] }; una lista vacía quita la de serie.
          var vp = o.valor, np = {}, malP = !vp || typeof vp !== 'object' || Array.isArray(vp) || Object.keys(vp).length > 200;
          if (!malP) Object.keys(vp).forEach(function (k) { if (!/^[A-Za-z0-9_-]{2,60}$/.test(k) || !Array.isArray(vp[k]) || vp[k].length > 80) malP = true; else np[k] = vp[k].map(function (x) { return limpio(x, 160); }).filter(Boolean); });
          if (malP || JSON.stringify(np).length > 40000) return fallo('La lista no vale o es demasiado larga. Caben 80 líneas por trabajo.');
          st.ajustes.pasos = np;
        } else if (PLANTILLAS[o.clave] !== undefined) { if (o.clave === 'REV_AVISO' && String(o.valor || '').indexOf('{baja}') < 0) return fallo('El aviso de revisión tiene que llevar {baja}: es donde se le dice cómo pedir que no le aviséis más.'); if ((o.clave === 'RECEPCION' || o.clave === 'EXTRA' || o.clave === 'ESTADO') && String(o.valor || '').indexOf('{enlace}') < 0) return fallo(o.clave === 'EXTRA' ? 'El mensaje de lo añadido tiene que llevar {enlace}.' : o.clave === 'ESTADO' ? 'El mensaje de cómo va tiene que llevar {enlace}.' : 'El mensaje de la recepción tiene que llevar {enlace}.'); st.plantillas[o.clave] = limpio(o.valor, 600); }
        else if (Array.isArray(AJUSTES[o.clave]) && Array.isArray(o.valor) && o.valor.length === 2 && o.valor.every(function (n) { return n >= 1 && n <= 365 && Math.floor(n) === n; }) && o.valor[0] <= o.valor[1]) { st.ajustes[o.clave] = o.valor; }
        else return fallo('Ese ajuste no es válido.');
        apunta('AJUSTE', '', '', o.clave, o.clave === 'tarifa' ? 'Tarifa del taller' : o.clave === 'resenas' ? 'Reseñas de Google: ' + o.valor.total : o.clave === 'pasos' ? 'Lo que lleva cada trabajo' : o.clave === 'revisiones' ? 'Aviso de la próxima revisión' : o.clave === 'colores' ? 'Color de cada persona' : JSON.stringify(o.valor)); tocados.push(['ajustes', o.clave]); break;
      }
      default: return fallo('Cambio desconocido.');
    }
    // Al terminarla, al esperar una pieza o al anularla, el tiempo se para solo.
    if (f && f.estado !== 'EN_MARCHA' && st.fichas[f.id] === f) paraReloj(f, ahora);
    return { ok: true, tocados: tocados, aviso: aviso };
  }
  /** Nombres, apodos y teléfonos que ese cliente tuvo antes, sacados del historial. */
  function antiguosDe(hist, idsC, idsF) {
    var l = [], C = { CLIENTE_N: 'n', CLIENTE_AP: 'ap', CLIENTE_TEL: 'tel', CLIENTE_TEL2: 'tel', CLIENTE_MAIL: 'mail', UNIR: 'n', CAMPO_CLIENTETEXTO: 'n' };
    hist.forEach(function (h) { var k = C[h.accion]; if (k && (idsC[h.cliente] || idsF[h.ficha])) [h.antes, h.despues].forEach(function (v) { if (v) { var x = {}; x[k] = v; l.push(x); } }); });
    return l;
  }
  /** Cómo quedarían los textos de un cliente al borrar sus datos, para mirarlos antes. No cambia nada. */
  function vistaOlvidar(st, id) {
    var c = JSON.parse(JSON.stringify(Object.assign({}, st, { hist: [] }))); if (aplicar(c, { op: 'olvidar', id: id, admin: true, opId: 'vista', antiguos: antiguosDe(st.hist || [], idDe(id), {}) }).error) return [];
    return Object.keys(c.fichas).filter(function (k) { return destino(c, c.fichas[k].cliente) === id; }).map(function (k) { var f = c.fichas[k]; return [f.texto, f.bici, (f.trabajos || []).map(function (y) { return y.n; }).join(', '), f.deja, f.llega, f.proveedor, f.perdido].concat((f.fotos || []).map(function (y) { return y.nota; })).filter(Boolean).join(' · '); });
  }
  function idDe(id) { var r = {}; r[id] = 1; return r; }
  /** Quita lo personal de una línea del historial de un cliente borrado. */
  function limpiaHist(h, x) {
    if (!x.clientes[h.cliente] && !x.fichas[h.ficha]) return false;
    var a = [h.antes, h.despues, h.texto].join('|'), dato = /^CAMPO_(?:SERIE|IMPORTE|MAXIMO|FECHA|HORA|ENTREGA|ENTREGAHORA|RDIA|RHORA|MINUTOS|CLIENTE)$/.test(h.accion);
    if (/^CLIENTE_|^UNIR$|^CAMPO_CLIENTETEXTO$/.test(h.accion) || (h.accion === 'NOTA' && !h.ficha)) h.antes = h.despues = h.texto = '';
    // Lo que ponía antes en un texto que se corrigió: lo que vale está en la ficha.
    else if (/^CAMPO_(?:TEXTO|DEJA|LLEGA|BICI|PROVEEDOR)$/.test(h.accion)) h.antes = h.despues = '';
    else if (h.accion === 'CREAR') h.texto = '';
    else if (/^(?:RECEP_NO|DUDA|NOVEDAD|NOVEDAD_NO)$/.test(h.accion)) { h.texto = ''; h.despues = x.limpia(h.despues || ''); }
    else (dato ? ['texto'] : ['antes', 'despues', 'texto']).forEach(function (k) { if (h[k]) h[k] = x.limpia(h[k]); });
    return [h.antes, h.despues, h.texto].join('|') !== a;
  }

  // ---------- El reto del mes ----------
  // Tres cosas: mano de obra cobrada, que no crezca lo que os deben y presupuestos aceptados. Todo sale de lo apuntado; nadie escribe cifras.
  // Una reparación cuenta en el mes en que ya está entregada Y pagada entera, con el IVA dentro, como los precios de la tienda.
  function pasoA(f, estados) { var l = (f.pasos || []).filter(function (p) { return estados.indexOf(p[0]) >= 0; }); return l.length ? l[l.length - 1][1] : estados.indexOf(f.estado) >= 0 ? f.movido : ''; }
  function movsPor(st) { var r = {}; Object.keys(st.movs).forEach(function (id) { var m = st.movs[id]; if (m.anulado || m.anula) return; (r[m.ficha] = r[m.ficha] || []).push(m); }); return r; }
  /** Céntimos de mano de obra de una ficha, o null si no se sabe porque solo tiene el total. */
  function manoDe(f) {
    var l = cuentan(f.trabajos); if (!l.length || l.some(function (x) { return x.n === 'Lo que ya estaba apuntado'; })) return null;
    return Math.min(f.importe || 0, l.reduce(function (a, x) { return a + (x.z ? 0 : x.p * x.c); }, 0));
  }
  function finMes(mes) { return sumar((mes.slice(5) === '12' ? (+mes.slice(0, 4) + 1) + '-01' : mes.slice(0, 5) + ('0' + (+mes.slice(5) + 1)).slice(-2)) + '-01', -1); }
  /** Lo entregado y sin pagar al acabar ese día. Lo dado por perdido sigue contando: así no baja sin cobrarlo. */
  function impagadoA(st, k, mv) {
    mv = mv || movsPor(st);
    return Object.keys(st.fichas).reduce(function (a, id) {
      var f = st.fichas[id], e, c; if (f.tipo === 'A_FAVOR' || !entregada(f)) return a;
      e = pasoA(f, [TIPOS[f.tipo].fin]) || f.creado; if (!e || dia(e) > k) return a;
      // Lo que falta hoy más lo que se pagó después de ese día.
      c = (mv[id] || []).reduce(function (s, m) { return s + (dia(m.fecha) > k ? m.cent : 0); }, 0);
      return a + Math.max(0, resto(f) + c);
    }, 0);
  }
  function retoDe(st) { return (st.ajustes && st.ajustes.reto) || null; }
  /** El objetivo que vale en un mes, o null si todavía no había empezado. */
  function retoEn(st, mes) { var a = retoDe(st), r = null; if (a) a.l.forEach(function (x) { if (x.d <= mes) r = x; }); return r; }
  /** Cuándo se mandó un presupuesto por primera vez: mandarlo otra vez no lo cuenta dos veces. */
  function mandado(f, x) { return f.penv || (f.seg && f.seg.env) || x.fecha; }
  /** El objetivo que cambia cada mes: { t: 'RESENAS', meta: 50 }, o null si ese mes no hay. */
  function variaEn(st, mes) { var a = retoDe(st); return (a && a.v && a.v[mes]) || null; }
  /** Reseñas nuevas de Google en un mes: las que hay menos las que había al empezar. Null si no se sabe. */
  function resenasEn(st, mes) { var s = st.ajustes && st.ajustes.resenas, x = s && s.m && s.m[mes]; return x ? x[1] - x[0] : null; }
  /** Los números de un mes. hoy: para el mes en curso se cuenta hasta hoy. */
  function reto(st, hoy, mes) {
    var k = dia(hoy), aj, mv = movsPor(st), fin, ini, r; mes = mes || k.slice(0, 7); aj = retoEn(st, mes) || {}; fin = finMes(mes); ini = mes + '-01'; if (fin > k) fin = k;
    r = { mes: mes, mano: 0, n: 0, sin: [], sinSaber: 0, sinSaberCent: 0, debe: impagadoA(st, fin, mv), antes: impagadoA(st, sumar(ini, -1), mv), si: 0, no: 0, enviados: 0, pct: null, tocan: 0, conFecha: 0, aTiempo: 0, dias: 0 };
    var en = function (d) { return !!d && dia(d) >= ini && dia(d) <= fin; };
    Object.keys(st.fichas).forEach(function (id) {
      var f = st.fichas[id], x = resultado(f), e, u, m;
      if (x.e && en(mandado(f, x))) r.enviados++;
      if (x.e === 'SI' && en(x.fecha)) r.si++; else if ((x.e === 'NO' || x.e === 'ARCHIVADO') && en(x.fecha)) r.no++;
      if (f.tipo !== 'TALLER' || f.estado !== 'ENTREGADA' || !f.importe) return;
      e = pasoA(f, ['ENTREGADA']);
      if (f.entrega && en(e)) { r.conFecha++; if (dia(pasoA(f, ['LISTA']) || e) <= f.entrega || dia(e) <= f.entrega) r.aTiempo++; }
      if (resto(f) > 0) return;
      u = (mv[id] || []).reduce(function (a, y) { return y.cent > 0 && y.fecha > a ? y.fecha : a; }, e); if (!en(u)) return;
      m = manoDe(f); if (m === null) { r.sin.push(id); r.sinSaber++; r.sinSaberCent += f.importe; } else { r.mano += m; r.n++; }
    });
    // Aceptados este mes sobre enviados este mes. Los aceptados pueden venir de antes: nunca pasa de 100.
    if (r.enviados) r.pct = Math.min(100, Math.floor(r.si * 100 / r.enviados));
    r.tocan = resumenPresus(st, k, 1).tocan; r.puntual = r.conFecha ? Math.round(r.aTiempo * 100 / r.conFecha) : null;
    // Días que quedan de taller, para decir a qué ritmo se llega.
    var ag = agendaDe(st), z = finMes(mes), q; for (q = k; q <= z && q.slice(0, 7) === mes; q = sumar(q, 1)) if (horasDia(ag, q).length) r.dias++;
    r.meta = aj.meta || 0; r.premio = aj.premio || 0; r.presu = aj.presu || 0; r.min = aj.min || 0; r.ver = !!(retoDe(st) || {}).ver; r.contestados = r.si + r.no;
    r.ok = { mano: r.meta > 0 && r.mano >= r.meta, debe: r.debe <= r.antes, presu: r.pct !== null && r.presu > 0 && r.pct >= r.presu && r.enviados >= r.min };
    r.varia = variaEn(st, mes); r.resenas = resenasEn(st, mes); if (r.varia) r.ok.varia = r.resenas !== null && r.resenas >= r.varia.meta;
    r.todo = Object.keys(r.ok).every(function (c) { return r.ok[c]; });
    return r;
  }

  // ---------- Lo que mira administración ----------
  /** Resumen de la tienda para el panel de administración. mes: «2026-12». */
  /** Los últimos n meses, el de hoy al final: [['2026-07', 0], ...]. */
  function ultimosMeses(k, n) { var a = Number(k.slice(0, 4)), m = Number(k.slice(5, 7)), l = []; while (n-- > 0) { l.unshift([a + '-' + (m < 10 ? '0' : '') + m, 0]); if (--m < 1) { m = 12; a--; } } return l; }
  function resumenAdmin(st, hoy, mes) {
    var k = dia(hoy), aj = ajustesDe(st), l = Object.keys(st.fichas).map(function (id) { return st.fichas[id]; }), quien = function (f) { var c = st.clientes[f.cliente]; return (c && (c.n || c.ap)) || f.clienteTexto || ''; };
    var caja = function () { return { total: 0, n: 0, medios: {} }; }, suma = function (c, m) { c.total += m.cent; c.n++; var x = m.medio || 'OTRO'; c.medios[x] = (c.medios[x] || 0) + m.cent; };
    mes = /^\d{4}-\d{2}$/.test(mes || '') ? mes : k.slice(0, 7);
    var r = { hoy: k, mes: mes, cobradoHoy: caja(), cobradoMes: caja(), dias: {}, meses: ultimosMeses(k, 8), porCobrar: { total: 0, vencido: 0, lista: [] }, aFavor: { total: 0, n: 0 }, perdido: { total: 0, n: 0 }, revisar: [], urgentes: { n: 0, lista: [] }, personas: [], sinDueno: 0, taller: { bicis: 0, listas: 0, citasHoy: 0, pasos: [], quien: repartoDe(st).taller, recepcion: repartoDe(st).recepcion }, carga: [], presus: resumenPresus(st, k, 90), tiempos: tiempos(st, k), retos: ultimosMeses(k, 6).map(function (x) { return reto(st, k, x[0]); }) };
    Object.keys(st.movs).forEach(function (id) {
      // Gastar un saldo a favor no es dinero que entre: se cuenta igual que en la pantalla de la tienda.
      var m = st.movs[id], f = st.fichas[m.ficha], d = dia(m.fecha); if ((f && f.tipo === 'A_FAVOR') || m.medio === 'SALDO' || m.anulado || m.anula) return; // lo quitado nunca se cobró
      if (d === k) suma(r.cobradoHoy, m); r.meses.forEach(function (x) { if (x[0] === d.slice(0, 7)) x[1] += m.cent; }); if (d.slice(0, 7) === mes) { suma(r.cobradoMes, m); r.dias[d] = (r.dias[d] || 0) + m.cent; }
    });
    var pers = {}, pasos = {}, deEl = function (n) { return pers[n] = pers[n] || { nombre: n, abiertas: 0, tocan: 0, urgentes: 0 }; };
    l.forEach(function (f) {
      var d = debe(f), a = favor(f), t = toca(f, k, aj), dd = dias(f.movido, k), linea = { ficha: f.id, quien: quien(f), que: f.texto, cent: d, dias: dd };
      if (d) { r.porCobrar.total += d; if (dd >= aj.deuda[1]) r.porCobrar.vencido += d; r.porCobrar.lista.push(linea); }
      if (a) { r.aFavor.total += a; r.aFavor.n++; }
      if (f.perdido && resto(f) > 0) { r.perdido.total += resto(f); r.perdido.n++; }
      if (f.dudoso) r.revisar.push(Object.assign({}, linea, { cent: f.cobrado }));
      if (cerrada(f)) return;
      if (f.tipo === 'TALLER' && ['ENTRADA', 'EN_MARCHA', 'ESPERA_PIEZA', 'LISTA'].indexOf(f.estado) >= 0) { r.taller.bicis++; pasos[f.estado] = (pasos[f.estado] || 0) + 1; if (f.estado === 'LISTA') r.taller.listas++; }
      if (f.tipo === 'TALLER' && f.estado === 'CITA' && f.fecha === k) r.taller.citasHoy++;
      if (t.bloque === 'LUEGO') return;
      var q = quienes(f, st), toc = t.bloque === 'TIENDA', urg = toc && t.nivel === 2;
      q.forEach(function (n) { var p = deEl(n); p.abiertas++; if (toc) p.tocan++; if (urg) p.urgentes++; }); if (toc && !q.length) r.sinDueno++;
      if (urg) { r.urgentes.n++; r.urgentes.lista.push(Object.assign({}, linea, { motivo: t.motivo, lleva: q.join(' o ') })); }
    });
    r.taller.pasos = ['ENTRADA', 'EN_MARCHA', 'ESPERA_PIEZA', 'LISTA'].filter(function (e) { return pasos[e]; }).map(function (e) { return [nombrePaso('TALLER', e), pasos[e]]; });
    r.porCobrar.n = r.porCobrar.lista.length; r.porCobrar.lista.sort(function (a, b) { return b.dias - a.dias; }); r.porCobrar.lista = r.porCobrar.lista.slice(0, 100);
    r.urgentes.lista.sort(function (a, b) { return b.dias - a.dias; }); r.urgentes.lista = r.urgentes.lista.slice(0, 50); r.revisar = r.revisar.slice(0, 50);
    r.personas = Object.keys(pers).map(function (n) { return pers[n]; }).sort(function (a, b) { return b.urgentes - a.urgentes || b.tocan - a.tocan; });
    var oc = ocupacion(st), i, x, h, n = 0;
    for (i = 0; i < 21 && n < 6; i++) { x = sumar(k, i); h = huecosDia(st, x, oc).filter(function (y) { return !y.fuera; }); if (!h.length) continue; n++; r.carga.push({ dia: x, horas: h.length, ocupadas: h.filter(function (y) { return !y.cerrado && !y.libres; }).length, cerradas: h.filter(function (y) { return y.cerrado; }).length, citas: h.reduce(function (s, y) { return s + y.citas.length; }, 0) }); }
    return r;
  }

  // ---------- Quién falta ----------
  /** Personas del equipo que ese día no están. ausencias: [[nombre, desde, hasta], ...]. */
  function faltan(ausencias, k) { return (ausencias || []).filter(function (a) { return a[1] <= k && a[2] >= k; }).map(function (a) { return a[0]; }).filter(function (n, i, l) { return l.indexOf(n) === i; }); }
  /** Ese día no hay nadie de los que llevan el taller. */
  function sinTaller(st, ausencias, k) { var t = repartoDe(st).taller, f = faltan(ausencias, k); return t.length > 0 && t.every(function (n) { return f.indexOf(n) >= 0; }); }

  /** Para saber si dos listas de trabajos son iguales, sin contar lo que ya está hecho. */
  function firmaTrabajos(l) { return JSON.stringify(cuentan(l).map(function (x) { return [x.k, x.n, x.p, x.m, x.c].concat(x.z ? 1 : []); })); }
  /** Si el contacto se unió a otro, el que vale. */
  function destino(st, id) { var n = 0; while (id && st.clientes[id] && st.clientes[id].unido && n++ < 10) id = st.clientes[id].unido; return id || ''; }
  function ajustesDe(st) { var r = {}; Object.keys(AJUSTES).forEach(function (k) { r[k] = (st.ajustes && st.ajustes[k]) || AJUSTES[k]; }); var ag = agendaDe(st); r.cierre = { dias: ag.dias, cerrado: ag.cerrado, bloqueos: (st.ajustes && st.ajustes.bloqueos) || {} }; return r; }

  return { CON_ARTICULOS: true, COLORES: COLORES, coloresDe: coloresDe, TABLEROS: TABLEROS, columna: columna, sumaCol: sumaCol, fotosPara: fotosPara, fotosCliente: fotosCliente, revisionDe: revisionDe, revisiones: revisiones, sumarMeses: sumarMeses, BAJA: BAJA, relojCorre: relojCorre, relojSeg: relojSeg, tiempos: tiempos, papeles: papeles, reto: reto, retoDe: retoDe, retoEn: retoEn, variaEn: variaEn, resenasEn: resenasEn, impagadoA: impagadoA, manoDe: manoDe, clientesVencidos: clientesVencidos, conSaldo: conSaldo, cuentan: cuentan, porAceptar: porAceptar, anadidos: anadidos, linea: linea, pideCliente: pideCliente, enlaceVivo: enlaceVivo, estadoCliente: estadoCliente, aceptoCliente: aceptoCliente, clienteHuella: clienteHuella, puedeExtra: puedeExtra, valeHasta: valeHasta, deMas: deMas, CON_ENLACE: CON_ENLACE, recepDatos: recepDatos, recepHuella: recepHuella, recepViva: recepViva, recepFalta: recepFalta, recepCambiada: recepCambiada, provinciaDe: provinciaDe, documento: documento, revisaCliente: revisaCliente, impideOlvidar: impideOlvidar, limpiaHist: limpiaHist, antiguosDe: antiguosDe, vistaOlvidar: vistaOlvidar, resumenAdmin: resumenAdmin, faltan: faltan, sinTaller: sinTaller, NOES: NOES, llena: llena, interno: interno, presuVivo: presuVivo, noSeArchiva: noSeArchiva, presuNo: presuNo, deTaller: deTaller, seguimiento: seguimiento, porArchivar: porArchivar, resultado: resultado, resumenPresus: resumenPresus, presuClave: presuClave, AREAS: AREAS, area: area, repartoDe: repartoDe, quienes: quienes, deWeb: deWeb, montaje: montaje, agendaDe: agendaDe, horasDia: horasDia, huecosDia: huecosDia, hayHueco: hayHueco, TBICI: TBICI, mecanicos: mecanicos, minutosLista: minutosLista, sumaLista: sumaLista, minutosDe: minutosDe, inicioDe: inicioDe, tramos: tramos, tramosDe: tramosDe, ocupacion: ocupacion, cabe: cabe, primerSitio: primerSitio, franjas: franjas, duracion: duracion, firmaTrabajos: firmaTrabajos, pisa: pisa, TIPOS: TIPOS, MEDIOS: MEDIOS, AJUSTES: AJUSTES, PLANTILLAS: PLANTILLAS, dia: dia, dias: dias, sumar: sumar, normal: normal, limpio: limpio, telefono: telefono, nombrePaso: nombrePaso, prometida: prometida, resto: resto, entregada: entregada, deudaViva: deudaViva, debe: debe, favor: favor, cerrada: cerrada, toca: toca, citaEve: citaEve, citaToca: citaToca, citaAvisada: citaAvisada, citaCuando: citaCuando, siguiente: siguiente, plantillaDe: plantillaDe, mensaje: mensaje, euros: euros, vacio: vacio, aplicar: aplicar, destino: destino, ajustesDe: ajustesDe };
})();
