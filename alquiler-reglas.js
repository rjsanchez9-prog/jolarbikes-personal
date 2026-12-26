// ============================================================================
// ALQUILER · REGLAS (las mismas en el servidor y en la web)
// Este archivo se copia tal cual a web/alquiler-reglas.js con servidor/construir.sh. No usa nada de Google ni del navegador.
// Un modelo es lo que elige el cliente (fotos, datos y precio). Una bici es cada unidad física, con su talla y su calendario.
// Solo hay días completos: una reserva ocupa desde el día de recogida hasta el de devolución, los dos incluidos.
// El dinero va en céntimos enteros. Nada se borra: una reserva se anula y un modelo o una bici se retira.
// ============================================================================
var AlquilerReglas = (function () {
  // El orden es el del menú. Las eléctricas llevan submenú.
  var FAMILIAS = [
    { id: 'EM', nombre: 'Montaña eléctrica', corto: 'Montaña', grupo: 'E', dia: 6500, semana: 32500, fianza: 30000 },
    { id: 'EC', nombre: 'Carretera eléctrica', corto: 'Carretera', grupo: 'E', dia: 7000, semana: 35000, fianza: 30000 },
    { id: 'CA', nombre: 'Carretera', corto: 'Carretera', grupo: 'CA', dia: 5500, semana: 27500, fianza: 20000 },
    { id: 'MO', nombre: 'Montaña', corto: 'Montaña', grupo: 'MO', dia: 3000, semana: 15000, fianza: 15000 },
    { id: 'GR', nombre: 'Gravel', corto: 'Gravel', grupo: 'GR', dia: 4000, semana: 20000, fianza: 15000 }
  ];
  var GRUPOS = [{ id: 'E', nombre: 'Eléctricas' }, { id: 'CA', nombre: 'Carretera' }, { id: 'MO', nombre: 'Montaña' }, { id: 'GR', nombre: 'Gravel' }];
  var TALLAS = ['XXS', 'XS', 'S', 'M', 'L', 'XL', 'XXL', 'Única'];
  var ESTADOS = { RESERVADA: 'Reservada', ENTREGADA: 'Fuera', DEVUELTA: 'Devuelta', NO_RECOGIDA: 'No recogida', ANULADA: 'Anulada' };
  var MEDIOS = { EFECTIVO: 'Efectivo', TARJETA: 'Tarjeta', BIZUM: 'Bizum', TRANSFERENCIA: 'Transferencia' };
  var MAX_DIAS = 60, MAX_VISTA = 365;
  // Texto de partida. Se cambia en Ajustes; lo que acepta cada cliente queda copiado en su reserva.
  var CONDICIONES = [
    'La bici se alquila por días completos y es solo para la persona que firma. No se puede prestar ni volver a alquilar.',
    'Se recoge y se devuelve en la tienda, en su horario. Cada día de retraso se cobra al precio de un día.',
    'Quien alquila comprueba la bici al recogerla y la devuelve en el mismo estado, salvo el desgaste normal del uso.',
    'La tienda entrega la bici revisada y en perfectas condiciones de uso. Los pedales van incluidos en el precio.',
    'Quien alquila es responsable del uso que hace de la bici. Se compromete a usar casco, a cumplir las normas de tráfico y de la vía pública y a no usarla en competiciones.',
    'El alquiler no incluye ningún seguro fuera de la tienda. Quien alquila responde de los daños que cause a otras personas o a sus cosas y de las multas que reciba.',
    'La fianza se deja al recoger la bici y se devuelve al entregarla. De ella se descuentan los daños, las piezas que falten y los días de retraso, siempre con su detalle.',
    'Los pinchazos y los daños por un mal uso, una caída o un golpe los paga quien alquila, según el precio de la tienda.',
    'Si roban la bici, hay que denunciarlo y avisar a la tienda el mismo día. Quien alquila responde de su valor. La bici se deja siempre atada o en un lugar cerrado.',
    'La reserva se puede anular sin coste hasta el día antes de la recogida.'
  ].join('\n');
  var EXTRAS = [
    { id: 'casco', n: 'Casco', p: 300, por: 'dia', on: true },
    { id: 'candado', n: 'Candado', p: 300, por: 'dia', on: true },
    { id: 'seguro', n: 'Seguro de daños', p: 500, por: 'dia', on: false }
  ];
  var AJUSTES = { responsables: [], sitios: [], extras: EXTRAS, condiciones: CONDICIONES, antelacion: 1, vista: 180, web: true };

  function dos(n) { return (n < 10 ? '0' : '') + n; }
  function dia(v) { if (/^\d{4}-\d{2}-\d{2}$/.test(v)) return v; var d = v instanceof Date ? v : new Date(v); return isNaN(d.getTime()) ? '' : d.getFullYear() + '-' + dos(d.getMonth() + 1) + '-' + dos(d.getDate()); }
  function num(k) { return Math.round(Date.UTC(+k.slice(0, 4), +k.slice(5, 7) - 1, +k.slice(8, 10)) / 86400000); }
  function sumar(k, n) { return new Date((num(k) + n) * 86400000).toISOString().slice(0, 10); }
  function bueno(k) { return /^\d{4}-\d{2}-\d{2}$/.test(String(k || '')) && sumar(k, 0) === k; }
  function cuantos(d, h) { return num(h) - num(d) + 1; }
  function limpio(s, max) { return String(s === null || s === undefined ? '' : s).replace(/[\u0000-\u0008\u000b-\u001f]/g, '').trim().slice(0, max || 200); }
  function parrafo(s, max) { return String(s === null || s === undefined ? '' : s).replace(/\r/g, '').replace(/[\u0000-\u0008\u000b-\u001f]/g, '').trim().slice(0, max || 1500); }
  function cent(v, max) { return typeof v === 'number' && isFinite(v) && Math.floor(v) === v && v >= 0 && v <= (max || 10000000) ? v : null; }
  function idBueno(id) { return /^[A-Za-z0-9_-]{2,60}$/.test(String(id || '')); }
  function euros(c) { var x = (Math.abs(c) / 100).toFixed(2).split('.'); return (c < 0 ? '-' : '') + x[0].replace(/\B(?=(\d{3})+(?!\d))/g, '.') + (x[1] === '00' ? '' : ',' + x[1]) + ' €'; }
  function familia(id) { return FAMILIAS.filter(function (f) { return f.id === id; })[0] || null; }
  function vacio() { return { modelos: {}, bicis: {}, reservas: {}, ajustes: {} }; }
  function ajustesDe(st) { var g = st.ajustes || {}, r = {}; Object.keys(AJUSTES).forEach(function (k) { r[k] = g[k] === undefined || g[k] === null ? AJUSTES[k] : g[k]; }); return r; }

  // ---------- Precio ----------
  /** Cada semana completa va a su precio. Los días sueltos nunca cuestan más que otra semana. */
  function precio(m, n) { var s = Math.floor(n / 7), r = n % 7; return s * m.semana + Math.min(r * m.dia, m.semana); }
  function ahorro(m, n) { return Math.max(0, n * m.dia - precio(m, n)); }
  function precioExtra(e, n, m) { return e.por === 'dia' ? precio({ dia: e.p, semana: e.p * 5 }, n) * (m || 1) : e.p * (m || 1); }
  function total(r) { return r.alquiler + (r.extras || []).reduce(function (s, e) { return s + e.t; }, 0); }
  function pagado(r) { return (r.pagos || []).reduce(function (s, p) { return s + p.cent; }, 0); }
  function debe(r) { return r.estado === 'ANULADA' || r.estado === 'NO_RECOGIDA' ? 0 : Math.max(0, total(r) + (r.cargo || 0) - pagado(r)); }
  function fianzaDentro(r) { return !!(r.fianza && r.fianza.cent && !r.fianza.vuelta); }

  // ---------- Calendario de cada bici ----------
  /** Días que ocupa una reserva, o null. Si no la han devuelto a tiempo, sigue ocupada hasta que vuelva. */
  function ocupa(r, hoy) {
    if (r.estado === 'RESERVADA') return [r.d, r.h];
    if (r.estado === 'ENTREGADA') return [r.d, r.h < hoy ? hoy : r.h];
    if (r.estado === 'DEVUELTA') return [r.d, r.vuelta && r.vuelta >= r.d ? r.vuelta : r.h];
    return null;
  }
  /** Todo lo que tapa el calendario de una bici: [desde, hasta, clase, id]. Mientras está en revisión no sale ni hoy ni mañana. */
  function ocupados(st, bici, hoy, menos) {
    var b = st.bicis[bici], l = [];
    Object.keys(st.reservas).forEach(function (id) { var r = st.reservas[id], o = r.bici === bici && id !== menos ? ocupa(r, hoy) : null; if (o) l.push([o[0], o[1], r.estado === 'DEVUELTA' ? 'HECHA' : r.estado, id]); });
    ((b && b.bloqueos) || []).forEach(function (x) { l.push([x.d, x.h, 'BLOQUEO', x.id]); });
    if (b && b.rev) l.push([hoy, sumar(hoy, 1), 'REVISION', '']);
    return l.sort(function (x, y) { return x[0] < y[0] ? -1 : x[0] > y[0] ? 1 : 0; });
  }
  function choca(st, bici, d, h, hoy, menos) { return ocupados(st, bici, hoy, menos).filter(function (o) { return o[2] !== 'HECHA' && o[0] <= h && o[1] >= d; })[0] || null; }
  function bicisDe(st, modelo, talla) { return Object.keys(st.bicis).map(function (k) { return st.bicis[k]; }).filter(function (b) { return b.modelo === modelo && !b.baja && (!talla || b.talla === talla); }).sort(function (a, b) { return TALLAS.indexOf(a.talla) - TALLAS.indexOf(b.talla) || a.n - b.n; }); }
  // ---------- Varias tiendas (solo si en Ajustes hay más de una) ----------
  function sitio(st, id) { return ajustesDe(st).sitios.filter(function (x) { return x.id === id; })[0] || null; }
  function nombreSitio(st, id) { var x = id && sitio(st, id); return x ? x.n : ''; }
  /** En qué tienda está una bici un día: donde la dejó la última reserva que ya haya terminado, o en la suya. */
  function donde(st, bici, d, menos) {
    var u = null; Object.keys(st.reservas).forEach(function (k) { var r = st.reservas[k]; if (k !== menos && r.bici === bici && r.vuelveEn && r.vuelveEn !== r.sitio && (r.estado === 'RESERVADA' || r.estado === 'ENTREGADA') && r.h < d && (!u || r.h > u.h)) u = r; });
    return u ? u.vuelveEn : (st.bicis[bici] || {}).sitio || '';
  }
  /** ¿Está la bici en esa tienda ese día y, si se deja en otra, sale de allí la siguiente reserva? */
  function encaja(st, bici, d, h, s, v, menos) {
    if (!s) return true; if (donde(st, bici, d, menos) !== s) return false; var sig = null;
    Object.keys(st.reservas).forEach(function (k) { var r = st.reservas[k]; if (k !== menos && r.bici === bici && r.estado === 'RESERVADA' && r.d > h && (!sig || r.d < sig.d)) sig = r; });
    return !sig || !sig.sitio || sig.sitio === (v || s);
  }
  /** La bici libre que deja menos hueco suelto antes de la reserva: así quedan enteras las demás. */
  function libre(st, modelo, talla, d, h, hoy, s, v) {
    var l = bicisDe(st, modelo, talla).filter(function (b) { return !b.vend && !choca(st, b.id, d, h, hoy) && encaja(st, b.id, d, h, s, v); }).map(function (b) {
      var antes = ocupados(st, b.id, hoy).filter(function (o) { return o[1] < d; }).reduce(function (m, o) { return o[1] > m ? o[1] : m; }, '');
      return { b: b, hueco: antes ? num(d) - num(antes) : 9999 };
    });
    l.sort(function (a, b) { return a.hueco - b.hueco || a.b.n - b.b.n; });
    return l.length ? l[0].b : null;
  }
  function nombreBici(st, b) { var m = b && st.modelos[b.modelo]; return b ? (m ? m.nombre : 'Bici') + ', talla ' + b.talla + ', n.º ' + b.n : ''; }
  /** Bicis que han vuelto y esperan la revisión del taller. */
  function enRevision(st) { return Object.keys(st.bicis).map(function (k) { return st.bicis[k]; }).filter(function (b) { return b.rev && !b.baja; }); }

  function condicionesDe(st) { return parrafo(ajustesDe(st).condiciones, 8000); }
  /** Lo que acepta el cliente, resumido en un número: si cambia algo de esto, tiene que volver a aceptarlo. */
  function huella(st, r) {
    var s = JSON.stringify([r.modelo, st.bicis[r.bici] ? st.bicis[r.bici].talla : '', r.d, r.h, total(r), r.pide, (r.extras || []).map(function (e) { return [e.id, e.c]; })]), a = 5381, i;
    for (i = 0; i < s.length; i++) a = ((a * 33) ^ s.charCodeAt(i)) >>> 0;
    return a.toString(36);
  }
  function aceptado(st, r) { return !!r.contrato && (r.contrato.papel || r.contrato.k === huella(st, r)); }

  // ---------- Cambios ----------
  function fallo(t, mas) { var r = { error: t }; Object.keys(mas || {}).forEach(function (k) { r[k] = mas[k]; }); return r; }
  function aplicar(st, o) {
    var ahora = o.hecho || new Date().toISOString(), hoy = o.hoy || dia(ahora), tocados = [], aviso = '', extra = {};
    var r = o.reserva ? st.reservas[o.reserva] : null, b, m, v, l, i;
    var toca = function (t, x) { x.act = ahora; tocados.push([t, x.id]); };
    var apunta = function (t) { r.hist = (r.hist || []).concat([{ f: ahora, t: limpio(t, 300), por: o.por || '' }]).slice(-80); };
    if (o.reserva && !r) return fallo('No se encuentra la reserva.');
    if (r && r.ops && o.opId && r.ops.indexOf(o.opId) >= 0) return { ok: true, repetida: true, tocados: [] };
    var rango = function (d, h) {
      if (!bueno(d) || !bueno(h) || h < d) return 'Revisa las fechas.';
      if (cuantos(d, h) > MAX_DIAS) return 'Como mucho, ' + MAX_DIAS + ' días.';
      return '';
    };
    var ponExtras = function (lista, n) {
      var cat = {}, out = []; ajustesDe(st).extras.forEach(function (e) { cat[e.id] = e; });
      (r && r.extras || []).forEach(function (e) { if (!cat[e.id] || !cat[e.id].on) cat[e.id] = { id: e.id, n: e.n, p: e.p, por: e.por, on: true }; });
      (Array.isArray(lista) ? lista : []).slice(0, 12).forEach(function (x) { var e = cat[x && x.id], c = Math.floor(Number(x && x.c) || 1); if (!e || !e.on || c < 1 || out.some(function (y) { return y.id === e.id; })) return; c = Math.min(c, 9); out.push({ id: e.id, n: e.n, p: e.p, por: e.por, c: c, t: precioExtra(e, n, c) }); });
      return out;
    };

    // Si la bici vuelve a otra tienda, la vuelta es cosa de la responsable de allí.
    var pasaA = function () { var q = r.vuelveEn && sitio(st, r.vuelveEn); if (q && q.resp.length && (r.vuelveEn !== r.sitio || r.estado === 'ENTREGADA') && q.resp.join() !== (r.resp || []).join()) { r.resp = q.resp.slice(0); apunta('La vuelta la lleva ' + q.resp.join(' y ') + ', de ' + q.n); } };
    switch (o.op) {
      // ----- Catálogo -----
      case 'modelo': {
        if (!idBueno(o.id)) return fallo('Modelo no válido.');
        m = st.modelos[o.id]; v = o.campos || {}; var nuevo = !m, F;
        F = familia(v.fam || (m && m.fam)); if (!F) return fallo('Elige qué tipo de bici es.');
        if (nuevo) m = { id: o.id, fam: F.id, marca: '', nombre: '', texto: '', datos: [], fotos: [], dia: F.dia, semana: F.semana, fianza: F.fianza, web: true, baja: false, url: '', creado: ahora };
        var x = JSON.parse(JSON.stringify(m)); x.fam = F.id;
        ['marca', 'nombre'].forEach(function (k) { if (v[k] !== undefined) x[k] = limpio(v[k], 80); });
        if (v.texto !== undefined) x.texto = parrafo(v.texto, 1500);
        if (v.url !== undefined) x.url = /^https:\/\/[^\s"'<>]{4,300}$/.test(v.url) ? v.url : '';
        if (v.datos !== undefined) x.datos = (Array.isArray(v.datos) ? v.datos : []).map(function (t) { return limpio(t, 160); }).filter(Boolean).slice(0, 20);
        if (v.fotos !== undefined) x.fotos = (Array.isArray(v.fotos) ? v.fotos : []).filter(function (t) { return /^https:\/\/[^\s"'<>]{4,400}$/.test(t) || /^foto:[A-Za-z0-9_-]{4,60}$/.test(t); }).slice(0, 10);
        for (i = 0, l = ['dia', 'semana', 'fianza']; i < 3; i++) if (v[l[i]] !== undefined) { x[l[i]] = cent(v[l[i]], 1000000); if (x[l[i]] === null) return fallo('Ese importe no es válido.'); }
        if (v.web !== undefined) x.web = !!v.web;
        if (v.baja !== undefined) x.baja = !!v.baja;
        if (!x.nombre) return fallo('Pon el nombre del modelo.');
        if (!x.dia || !x.semana) return fallo('Pon el precio por día y por semana.');
        if (x.semana > x.dia * 7) return fallo('La semana no puede costar más que siete días sueltos.');
        st.modelos[o.id] = x; toca('modelos', x); break;
      }
      case 'bici': {
        if (!idBueno(o.id)) return fallo('Bici no válida.');
        b = st.bicis[o.id]; v = o.campos || {};
        if (!b) {
          if (!st.modelos[v.modelo]) return fallo('No se encuentra el modelo.');
          var n = 0; Object.keys(st.bicis).forEach(function (k) { if (st.bicis[k].modelo === v.modelo) n = Math.max(n, st.bicis[k].n); });
          b = { id: o.id, modelo: v.modelo, talla: '', n: n + 1, serie: '', nota: '', baja: false, rev: null, bloqueos: [], creado: ahora };
        }
        if (v.talla !== undefined && TALLAS.indexOf(v.talla) < 0) return fallo('Elige la talla.');
        if (v.baja && !b.baja && Object.keys(st.reservas).some(function (k) { var y = st.reservas[k]; return y.bici === o.id && (y.estado === 'RESERVADA' || y.estado === 'ENTREGADA'); })) return fallo('Esta bici tiene reservas. Pásalas a otra o anúlalas antes de retirarla.');
        if (v.talla !== undefined) b.talla = v.talla; if (!b.talla) return fallo('Elige la talla.');
        if (v.sitio !== undefined) { if (v.sitio && !sitio(st, v.sitio)) return fallo('Esa tienda no existe.'); b.sitio = v.sitio; }
        if (v.serie !== undefined) b.serie = limpio(v.serie, 60); if (v.nota !== undefined) b.nota = limpio(v.nota, 300); if (v.baja !== undefined) b.baja = !!v.baja;
        // vend: la pone y la quita solo la web de la tienda, cuando esa unidad deja de estar allí.
        if (v.baja !== undefined || v.vend !== undefined) b.vend = !!(v.vend && o.flota);
        st.bicis[o.id] = b; toca('bicis', b); break;
      }
      case 'bloquear': {
        b = st.bicis[o.bici]; if (!b) return fallo('No se encuentra la bici.');
        if (o.quitar) { b.bloqueos = b.bloqueos.filter(function (y) { return y.id !== o.quitar; }); toca('bicis', b); break; }
        v = rango(o.d, o.h); if (v && !/Como mucho/.test(v)) return fallo(v);
        if (!idBueno(o.id)) return fallo('Bloqueo no válido.');
        if (b.bloqueos.some(function (y) { return y.id === o.id; })) return { ok: true, tocados: [] };
        l = choca(st, b.id, o.d, o.h, hoy); if (l && l[2] !== 'REVISION') return fallo('Esos días ya están ocupados.');
        b.bloqueos = b.bloqueos.filter(function (y) { return y.h >= sumar(hoy, -60); }).concat([{ id: o.id, d: o.d, h: o.h, t: limpio(o.motivo, 80) }]); toca('bicis', b); break;
      }
      case 'lista': {
        b = st.bicis[o.bici]; if (!b) return fallo('No se encuentra la bici.');
        if (!b.rev) return { ok: true, tocados: [] };
        extra.fichaLista = b.rev.ficha || ''; b.rev = null; toca('bicis', b); break;
      }
      // ----- Reservas -----
      case 'reservar': {
        if (!idBueno(o.id)) return fallo('Reserva no válida.');
        if (st.reservas[o.id]) return { ok: true, repetida: true, tocados: [] };
        var d = o.datos || {}; v = rango(d.d, d.h); if (v) return fallo(v);
        if (d.d < hoy) return fallo('Ese día ya ha pasado.');
        if (d.d > sumar(hoy, MAX_VISTA)) return fallo('Como mucho, con un año de antelación.');
        var sale = d.sitio || '', deja = d.vuelveEn || sale; if ((sale && !sitio(st, sale)) || (deja && !sitio(st, deja))) return fallo('Esa tienda no existe.');
        if (d.bici) { b = st.bicis[d.bici]; if (!b || b.baja) return fallo('No se encuentra la bici.'); if (b.vend) return fallo('Esa bici se ha vendido en la web.', { lleno: true }); if (choca(st, b.id, d.d, d.h, hoy)) return fallo('Esa bici ya está ocupada esos días.', { lleno: true }); if (!sale) sale = donde(st, b.id, d.d); if (!deja) deja = sale; if (!encaja(st, b.id, d.d, d.h, sale, deja)) return fallo('Esa bici no está en esa tienda esos días.', { lleno: true }); }
        else { b = libre(st, d.modelo, d.talla, d.d, d.h, hoy, sale, deja); if (!b) return fallo('No queda ninguna libre esos días.', { lleno: true }); }
        m = st.modelos[b.modelo]; if (!m || m.baja) return fallo('Ese modelo ya no se alquila.');
        if (o.web && (!m.web || !ajustesDe(st).web)) return fallo('Ese modelo no se alquila por la web.');
        if (o.web && d.d < sumar(hoy, ajustesDe(st).antelacion)) return fallo('Para esos días, llama a la tienda.', { lleno: true });
        if (!limpio(d.nombre, 120)) return fallo('Pon el nombre del cliente.');
        if (String(d.tel || '').replace(/\D/g, '').length < 9) return fallo('Pon un teléfono de contacto.');
        n = cuantos(d.d, d.h); var p = precio(m, n), mano = o.web || d.alquiler === undefined ? null : cent(d.alquiler);
        if (!o.web && d.alquiler !== undefined && mano === null) return fallo('Ese precio no es válido.');
        r = { id: o.id, bici: b.id, modelo: m.id, d: d.d, h: d.h, estado: 'RESERVADA', nombre: limpio(d.nombre, 120), tel: limpio(d.tel, 40), mail: limpio(d.mail, 120), nota: parrafo(d.nota, 600), altura: limpio(d.altura, 20),
          alquiler: mano === null ? p : mano, tarifa: p, extras: [], pide: m.fianza, fianza: null, cargo: 0, pagos: [], fotos: [], contrato: null, s: 0, vuelta: '',
          resp: ajustesDe(st).responsables.slice(0), origen: o.web ? 'WEB' : 'TIENDA', idioma: d.idioma === 'pt' ? 'pt' : 'es', creado: ahora, por: o.por || '', hist: [], ops: o.opId ? [o.opId] : [] };
        if (sale || b.sitio) { r.sitio = sale || donde(st, b.id, d.d); r.vuelveEn = deja || r.sitio; i = sitio(st, r.sitio); if (i && i.resp.length) r.resp = i.resp.slice(0); }
        r.extras = ponExtras(d.extras, n);
        st.reservas[o.id] = r; apunta(o.web ? 'Reservada en la web' : 'Reservada en la tienda'); toca('reservas', r); extra.nueva = r.id; break;
      }
      case 'cambiar': {
        // Fechas, bici, precio, extras o datos del cliente. Todo o nada.
        v = o.campos || {}; if (r.estado !== 'RESERVADA' && r.estado !== 'ENTREGADA') return fallo('Esta reserva ya está cerrada.');
        var nd = v.d || r.d, nh = v.h || r.h, nb = v.bici || r.bici, nv = v.vuelveEn || r.vuelveEn, mueve = nd !== r.d || nh !== r.h || nb !== r.bici || nv !== r.vuelveEn; l = [];
        if (mueve) {
          i = rango(nd, nh); if (i) return fallo(i);
          if (r.estado === 'ENTREGADA' && (nd !== r.d || nb !== r.bici)) return fallo('La bici ya está fuera: solo se puede cambiar el día de vuelta.');
          if (nd !== r.d && nd < hoy) return fallo('Ese día ya ha pasado.');
          b = st.bicis[nb]; if (!b || (b.baja && nb !== r.bici)) return fallo('No se encuentra la bici.');
          if (choca(st, nb, nd, nh, hoy, r.id)) return fallo('Esa bici ya está ocupada esos días.', { lleno: true });
          if (nv && !sitio(st, nv)) return fallo('Esa tienda no existe.');
          if (r.estado === 'RESERVADA' && !encaja(st, nb, nd, nh, r.sitio, nv, r.id)) return fallo('Esa bici no está en ' + nombreSitio(st, r.sitio) + ' esos días.', { lleno: true });
        }
        if (v.alquiler !== undefined && cent(v.alquiler) === null) return fallo('Ese precio no es válido.');
        if (v.pide !== undefined && cent(v.pide, 1000000) === null) return fallo('Esa fianza no es válida.');
        if (v.nombre !== undefined && !limpio(v.nombre, 120)) return fallo('Pon el nombre del cliente.');
        if (v.tel !== undefined && String(v.tel).replace(/\D/g, '').length < 9) return fallo('Pon un teléfono de contacto.');
        if (mueve) {
          var igual = r.alquiler === r.tarifa; m = st.modelos[st.bicis[nb].modelo];
          if (nd !== r.d || nh !== r.h) l.push('Fechas: ' + corto(nd) + ' a ' + corto(nh)); if (nb !== r.bici) l.push('Bici: ' + nombreBici(st, st.bicis[nb]));
          if (m.id !== r.modelo && !r.fianza) r.pide = m.fianza;
          if (nv !== r.vuelveEn) { l.push('Se devuelve en ' + nombreSitio(st, nv)); r.vuelveEn = nv; if (r.estado === 'ENTREGADA') pasaA(); }
          r.d = nd; r.h = nh; r.bici = nb; r.modelo = m.id; n = cuantos(nd, nh); r.tarifa = precio(m, n);
          // Un precio puesto a mano se respeta; si era el de tarifa, se vuelve a calcular.
          if (igual) r.alquiler = r.tarifa; r.extras = ponExtras(v.extras || r.extras, n);
        } else if (v.extras) r.extras = ponExtras(v.extras, cuantos(r.d, r.h));
        if (v.extras) l.push('Extras');
        if (v.alquiler !== undefined && v.alquiler !== r.alquiler) { l.push('Precio: ' + euros(r.alquiler) + ' a ' + euros(v.alquiler)); r.alquiler = v.alquiler; }
        if (v.pide !== undefined && v.pide !== r.pide) { l.push('Fianza: ' + euros(v.pide)); r.pide = v.pide; }
        ['nombre', 'tel', 'mail', 'altura'].forEach(function (k) { if (v[k] !== undefined && limpio(v[k], 120) !== r[k]) { r[k] = limpio(v[k], 120); l.push({ nombre: 'Nombre', tel: 'Teléfono', mail: 'Correo', altura: 'Altura' }[k] + ' cambiado'); if (k === 'nombre' || k === 'tel') r.s++; } });
        if (v.nota !== undefined) r.nota = parrafo(v.nota, 600);
        if (v.resp !== undefined) { r.resp = (Array.isArray(v.resp) ? v.resp : []).map(function (t) { return limpio(t, 40); }).filter(Boolean).slice(0, 6); l.push('La lleva: ' + (r.resp.join(' y ') || 'cualquiera')); }
        if (l.length) apunta(l.join('. ')); toca('reservas', r); break;
      }
      case 'anular': case 'noRecogida': {
        if (r.estado === 'ANULADA' || r.estado === 'NO_RECOGIDA') return { ok: true, tocados: [] };
        if (r.estado !== 'RESERVADA') return fallo('La bici ya ha salido: apunta la devolución.');
        if (o.op === 'noRecogida' && r.d > hoy) return fallo('Todavía no ha llegado el día de la recogida.');
        r.estado = o.op === 'anular' ? 'ANULADA' : 'NO_RECOGIDA'; r.cerrada = ahora;
        if (pagado(r) > 0 || fianzaDentro(r)) aviso = 'La bici queda libre. Hay dinero cobrado: devuélvelo y apúntalo.';
        if (r.vuelveEn && r.vuelveEn !== r.sitio && Object.keys(st.reservas).some(function (k) { var y = st.reservas[k]; return y.bici === r.bici && y.estado === 'RESERVADA' && y.d > r.h && y.sitio === r.vuelveEn; })) aviso = (aviso ? aviso + ' ' : '') + 'Esta bici iba a quedarse en ' + nombreSitio(st, r.vuelveEn) + ' y allí tiene otra reserva: pásala a otra bici o llévala.';
        apunta((o.op === 'anular' ? (o.delCliente ? 'Anulada por el cliente' : 'Anulada') : 'No la han recogido') + (limpio(o.motivo, 200) ? ': ' + limpio(o.motivo, 200) : '')); toca('reservas', r); break;
      }
      case 'recuperar': {
        if (r.estado !== 'ANULADA' && r.estado !== 'NO_RECOGIDA') return fallo('Esta reserva no está anulada.');
        if (r.h < hoy) return fallo('Esos días ya han pasado.');
        // Si su bici se ha dado a otra persona, vale otra igual que esté libre.
        if (choca(st, r.bici, r.d, r.h, hoy, r.id) || !encaja(st, r.bici, r.d, r.h, r.sitio, r.vuelveEn, r.id)) { b = libre(st, r.modelo, st.bicis[r.bici].talla, r.d, r.h, hoy, r.sitio, r.vuelveEn); if (!b) return fallo('Ya no queda ninguna libre esos días.', { lleno: true }); r.bici = b.id; }
        r.estado = 'RESERVADA'; r.cerrada = ''; apunta('Recuperada con la bici n.º ' + st.bicis[r.bici].n); toca('reservas', r); break;
      }
      case 'contrato': {
        // Lo acepta el cliente desde su enlace, o firma en papel y se apunta aquí.
        if (r.estado !== 'RESERVADA' && r.estado !== 'ENTREGADA') return fallo('Esta reserva ya está cerrada.');
        if (o.papel) { r.contrato = { f: ahora, papel: true, nombre: r.nombre, dni: limpio(o.dni, 20), por: o.por || '' }; apunta('Contrato firmado en papel'); toca('reservas', r); break; }
        if (!o.delCliente) return fallo('Las condiciones las acepta el cliente.');
        if (o.huella !== huella(st, r)) return fallo('Ha cambiado algo de la reserva. Vuelve a mirarla.', { cambiado: true });
        if (limpio(o.nombre, 120).length < 5) return fallo('Escribe tu nombre y apellidos.');
        if (limpio(o.dni, 20).replace(/[^A-Za-z0-9]/g, '').length < 6) return fallo('Escribe tu DNI, NIE o pasaporte.');
        if (!o.acepto) return fallo('Marca la casilla para aceptar las condiciones.');
        if (!idBueno(o.firma)) return fallo('Falta tu firma.');
        r.contrato = { f: ahora, k: o.huella, nombre: limpio(o.nombre, 120), dni: limpio(o.dni, 20).toUpperCase(), dir: limpio(o.dir, 160), texto: condicionesDe(st), total: total(r), fianza: r.pide, firma: o.firma };
        apunta('El cliente acepta las condiciones y firma'); toca('reservas', r); extra.contrato = 1; break;
      }
      case 'fianza': {
        if (o.devolver) {
          if (!fianzaDentro(r)) return fallo('No hay ninguna fianza por devolver.');
          if (r.estado === 'ENTREGADA') return fallo('La bici sigue fuera. Apunta primero la devolución.');
          v = cent(o.cent); if (v === null || v > r.fianza.cent) return fallo('No se puede devolver más de lo que dejó.');
          if (v < r.fianza.cent && !limpio(o.motivo, 200)) return fallo('Escribe por qué no se devuelve entera.');
          r.fianza.vuelta = ahora; r.fianza.dev = v; r.fianza.motivo = limpio(o.motivo, 200); r.fianza.porVuelta = o.por || '';
          apunta('Fianza devuelta: ' + euros(v) + (v < r.fianza.cent ? ' de ' + euros(r.fianza.cent) + ' (' + r.fianza.motivo + ')' : '')); toca('reservas', r); break;
        }
        if (r.estado !== 'RESERVADA' && r.estado !== 'ENTREGADA') return fallo('Esta reserva ya está cerrada.');
        if (r.fianza) return fallo('La fianza ya está apuntada.');
        v = cent(o.cent, 1000000); if (!v) return fallo('Pon el importe de la fianza.'); if (!MEDIOS[o.medio]) return fallo('Elige cómo la deja.');
        r.fianza = { cent: v, medio: o.medio, f: ahora, por: o.por || '' }; apunta('Fianza recibida: ' + euros(v) + ', ' + MEDIOS[o.medio].toLowerCase()); toca('reservas', r); break;
      }
      case 'pago': {
        if (!idBueno(o.id)) return fallo('Cobro no válido.');
        if (r.pagos.some(function (y) { return y.id === o.id; })) return { ok: true, tocados: [] };
        v = typeof o.cent === 'number' && Math.floor(o.cent) === o.cent && Math.abs(o.cent) <= 10000000 ? o.cent : 0; if (!v) return fallo('Pon el importe.'); if (!MEDIOS[o.medio]) return fallo('Elige cómo se paga.');
        if (v < 0 && -v > pagado(r)) return fallo('No se puede devolver más de lo cobrado.');
        if (v > 0 && v > debe(r)) return fallo('Solo quedan por pagar ' + euros(debe(r)) + '.');
        r.pagos.push({ id: o.id, cent: v, medio: o.medio, f: ahora, por: o.por || '' }); apunta((v < 0 ? 'Devuelto: ' : 'Cobrado: ') + euros(Math.abs(v)) + ', ' + MEDIOS[o.medio].toLowerCase()); toca('reservas', r); break;
      }
      case 'entregar': {
        if (r.estado === 'ENTREGADA') return { ok: true, tocados: [] };
        if (r.estado !== 'RESERVADA') return fallo('Esta reserva ya está cerrada.');
        b = st.bicis[r.bici]; if (b.rev) return fallo('Esta bici espera la revisión del taller. Márcala como lista o cambia la reserva a otra bici.');
        l = Object.keys(st.reservas).filter(function (k) { return k !== r.id && st.reservas[k].bici === r.bici && st.reservas[k].estado === 'ENTREGADA'; })[0]; if (l) return fallo('Esta bici sigue fuera con otra persona. Apunta primero su devolución.');
        if (r.d > hoy) { if (choca(st, r.bici, hoy, r.h, hoy, r.id)) return fallo('Todavía no es el día de la recogida y la bici está ocupada antes.'); return fallo('La reserva empieza el ' + corto(r.d) + '. Cambia las fechas si se la lleva antes.'); }
        // Sin contrato o sin fianza se puede entregar, pero alguien lo decide y queda escrito.
        var falta = []; if (!aceptado(st, r)) falta.push('sin contrato aceptado'); if (r.pide && !r.fianza) falta.push('sin fianza');
        if (falta.length && !o.igual) return fallo('Se va ' + falta.join(' y ') + '.', { falta: falta });
        r.estado = 'ENTREGADA'; r.salida = ahora; pasaA(); apunta('Entregada' + (falta.length ? ' ' + falta.join(' y ') : '')); toca('reservas', r); break;
      }
      case 'devolver': {
        if (r.estado === 'DEVUELTA') return { ok: true, tocados: [] };
        if (r.estado !== 'ENTREGADA') return fallo('La bici no ha salido.');
        v = o.cargo === undefined ? 0 : cent(o.cargo, 1000000); if (v === null) return fallo('Ese importe no es válido.');
        if (v && !limpio(o.motivo, 200)) return fallo('Escribe a qué se debe el cargo.');
        if (o.firma && !idBueno(o.firma)) return fallo('Firma no válida.');
        r.firmaVuelta = o.firma ? { id: o.firma, f: ahora } : null;
        r.estado = 'DEVUELTA'; r.vuelta = hoy; r.regreso = ahora; r.cerrada = ahora; r.cargo = v; r.cargoPor = limpio(o.motivo, 200); r.danos = parrafo(o.danos, 600);
        apunta('Devuelta' + (hoy > r.h ? ' con ' + (cuantos(r.h, hoy) - 1) + ' días de retraso' : '') + (r.danos ? '. Daños: ' + r.danos : '') + (v ? '. Cargo de ' + euros(v) + ': ' + r.cargoPor : '') + (o.firma ? '. Firmado por el cliente' : '')); toca('reservas', r);
        b = st.bicis[r.bici]; if (r.vuelveEn) b.sitio = r.vuelveEn; b.rev = { f: ahora, reserva: r.id, ficha: 'alq-rev-' + r.id.slice(0, 40), danos: r.danos }; toca('bicis', b); extra.revision = { bici: b.id, reserva: r.id }; break;
      }
      case 'foto': {
        if (!idBueno(o.id)) return fallo('Foto no válida.'); if (r.fotos.some(function (y) { return y.id === o.id; })) return { ok: true, tocados: [] };
        if (r.fotos.length >= 24) return fallo('Ya hay 24 fotos en esta reserva.');
        r.fotos.push({ id: o.id, c: o.cuando === 'VUELTA' ? 'VUELTA' : 'SALIDA', f: ahora, por: o.por || '' }); toca('reservas', r); break;
      }
      // Lo apunta solo el servidor, cuando el correo ha salido o ha fallado.
      case 'correo': { if (!o.correo) return fallo('Cambio no válido.'); apunta(o.sale ? 'Reserva enviada por correo a ' + r.mail : 'No ha salido el correo a ' + r.mail); toca('reservas', r); break; }
      case 'nota': { if (!limpio(o.texto)) return fallo('Escribe algo.'); apunta('Nota: ' + limpio(o.texto, 290)); toca('reservas', r); break; }
      case 'ajuste': {
        if (o.clave === 'responsables') v = (Array.isArray(o.valor) ? o.valor : []).map(function (t) { return limpio(t, 40); }).filter(Boolean).slice(0, 6);
        else if (o.clave === 'condiciones') { v = parrafo(o.valor, 8000); if (v.length < 40) return fallo('Escribe las condiciones.'); }
        else if (o.clave === 'antelacion') { v = Number(o.valor); if (!(v >= 0 && v <= 30) || Math.floor(v) !== v) return fallo('Entre 0 y 30 días.'); }
        else if (o.clave === 'vista') { v = Number(o.valor); if (!(v >= 7 && v <= MAX_VISTA) || Math.floor(v) !== v) return fallo('Entre 7 y ' + MAX_VISTA + ' días.'); }
        else if (o.clave === 'web') v = !!o.valor;
        else if (o.clave === 'sitios') {
          v = []; for (i = 0, l = Array.isArray(o.valor) ? o.valor.slice(0, 20) : []; i < l.length; i++) { var q = l[i] || {}; if (!idBueno(q.id) || !limpio(q.n, 60)) return fallo('Pon el nombre de cada tienda.'); v.push({ id: q.id, n: limpio(q.n, 60), resp: (Array.isArray(q.resp) ? q.resp : []).map(function (t) { return limpio(t, 40); }).filter(Boolean).slice(0, 6) }); }
          if (Object.keys(st.bicis).some(function (k) { var y = st.bicis[k]; return y.sitio && !y.baja && !v.some(function (z) { return z.id === y.sitio; }); })) return fallo('Hay bicis en la tienda que quieres quitar. Pásalas antes a otra.');
        }
        else if (o.clave === 'extras') {
          v = []; for (i = 0, l = Array.isArray(o.valor) ? o.valor.slice(0, 12) : []; i < l.length; i++) { var e = l[i] || {}, pe = cent(e.p, 100000); if (!idBueno(e.id) || !limpio(e.n, 60) || pe === null) return fallo('Revisa el nombre y el precio de los extras.'); v.push({ id: e.id, n: limpio(e.n, 60), p: pe, por: e.por === 'dia' ? 'dia' : 'vez', on: !!e.on }); }
        } else return fallo('Ese ajuste no existe.');
        st.ajustes[o.clave] = v; tocados.push(['ajustes', o.clave]); break;
      }
      default: return fallo('Ese cambio no existe.');
    }
    if (r && o.opId && o.op !== 'reservar') r.ops = (r.ops || []).concat(o.opId).slice(-10);
    extra.ok = true; extra.tocados = tocados; extra.aviso = aviso; return extra;
  }
  var MES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sept', 'oct', 'nov', 'dic'];
  function corto(k) { return k ? +k.slice(8, 10) + ' ' + MES[+k.slice(5, 7) - 1] : ''; }

  // ---------- Lo que toca hoy ----------
  function agenda(st, hoy) {
    var r = { salen: [], vuelven: [], tarde: [], sinRecoger: [], fuera: [], proximas: [], fianzas: [], cobros: [], revision: enRevision(st) };
    Object.keys(st.reservas).forEach(function (k) {
      var x = st.reservas[k];
      if (x.estado === 'RESERVADA') { if (x.d < hoy) r.sinRecoger.push(x); else if (x.d === hoy) r.salen.push(x); else r.proximas.push(x); }
      if (x.estado === 'ENTREGADA') { if (x.h < hoy) r.tarde.push(x); else if (x.h === hoy) r.vuelven.push(x); else r.fuera.push(x); }
      if (x.estado !== 'RESERVADA' && x.estado !== 'ENTREGADA') { if (fianzaDentro(x)) r.fianzas.push(x); if (debe(x) > 0) r.cobros.push(x); }
    });
    Object.keys(r).forEach(function (k) { if (k !== 'revision') r[k].sort(function (a, b) { return a.d < b.d ? -1 : a.d > b.d ? 1 : a.creado < b.creado ? -1 : 1; }); });
    return r;
  }
  /** Lo que hay que hacer con una reserva, en orden. En la que ya está fuera o devuelta solo sale lo que quedó sin hacer. */
  function pasos(st, r) {
    var l = [], fuera = r.estado === 'ENTREGADA', pon = function (k, ok) { l.push({ k: k, ok: !!ok }); }, hay = function (c) { return (r.fotos || []).some(function (f) { return f.c === c; }); };
    if (r.estado === 'RESERVADA' || fuera) {
      if (!fuera || !aceptado(st, r)) pon('firma', aceptado(st, r));
      if (r.pide && (!fuera || !r.fianza)) pon('fianza', r.fianza);
      if (!fuera || debe(r)) pon('cobro', !debe(r));
      if (fuera) pon('fotosVuelta', hay('VUELTA')); else pon('fotos', hay('SALIDA'));
    } else if (r.estado === 'DEVUELTA') { if (debe(r)) pon('cobro', false); if (fianzaDentro(r)) pon('devolverFianza', false); }
    return l;
  }
  /** Todas las personas que llevan alquiler, en general o en una tienda. */
  function responsables(st) { var g = ajustesDe(st), l = []; g.sitios.reduce(function (s, x) { return s.concat(x.resp); }, g.responsables).forEach(function (n) { if (l.indexOf(n) < 0) l.push(n); }); return l; }
  /** Una reserva es de quien la lleva. Si quien la llevaba ya no está en el alquiler, o no la lleva nadie, es de todos. */
  function esDe(st, r, quien) { var dep = responsables(st), l = (r.resp || []).filter(function (n) { return dep.indexOf(n) >= 0; }); return !l.length || l.indexOf(quien) >= 0; }
  /** Las tareas de una persona: lo atrasado, lo de hoy, lo que falta por cerrar y las entregas de mañana. Sin datos del cliente. */
  function tareas(st, quien, hoy) {
    var a = agenda(st, hoy), l = [], ya = {}, man = sumar(hoy, 1), pon = function (rs, t, tarde) { rs.forEach(function (r) { if (ya[r.id] || !esDe(st, r, quien)) return; ya[r.id] = 1; l.push({ id: r.id, t: t, bici: nombreBici(st, st.bicis[r.bici]), d: r.d, h: r.h, sitio: nombreSitio(st, t === 'VUELVE' ? r.vuelveEn : r.sitio), tarde: !!tarde, falta: pasos(st, r).filter(function (p) { return !p.ok; }).map(function (p) { return p.k; }) }); }); };
    pon(a.tarde, 'VUELVE', true); pon(a.sinRecoger, 'SALE', true); pon(a.salen, 'SALE'); pon(a.vuelven, 'VUELVE'); pon(a.fianzas, 'CERRAR'); pon(a.cobros, 'CERRAR'); pon(a.proximas.filter(function (r) { return r.d === man; }), 'MANANA');
    return l;
  }
  /** Lo que ve la web: catálogo, precios y días ocupados de cada bici. Sin nombres ni nada de nadie. */
  function paraWeb(st, hoy) {
    var a = ajustesDe(st), hasta = sumar(hoy, a.vista + MAX_DIAS), res = {};
    var l = Object.keys(st.modelos).map(function (k) { return st.modelos[k]; }).filter(function (m) { return a.web && m.web && !m.baja; }).map(function (m) {
      return { id: m.id, fam: m.fam, marca: m.marca, nombre: m.nombre, texto: m.texto, datos: m.datos, fotos: m.fotos, dia: m.dia, semana: m.semana, fianza: m.fianza,
        bicis: bicisDe(st, m.id).filter(function (b) { return !b.vend; }).map(function (b) { return { talla: b.talla, oc: ocupados(st, b.id, hoy).filter(function (o) { return o[2] !== 'HECHA' && o[1] >= hoy && o[0] <= hasta; }).map(function (o) { return [o[0] < hoy ? hoy : o[0], o[1]]; }) }; }) };
    }).filter(function (m) { return m.bicis.length; });
    var limite = sumar(hoy, -90);
    Object.keys(st.reservas).forEach(function (k) { var r = st.reservas[k]; if (k.indexOf('web-') === 0 && r.h >= limite) res[k.slice(4)] = [r.estado, r.d, r.h, total(r)]; });
    return { hoy: hoy, modelos: l, extras: a.extras.filter(function (e) { return e.on; }).map(function (e) { return { id: e.id, n: e.n, p: e.p, por: e.por }; }), condiciones: condicionesDe(st), antelacion: a.antelacion, vista: a.vista, maxDias: MAX_DIAS, reservas: res };
  }

  return { FAMILIAS: FAMILIAS, GRUPOS: GRUPOS, TALLAS: TALLAS, ESTADOS: ESTADOS, MEDIOS: MEDIOS, MAX_DIAS: MAX_DIAS, familia: familia, vacio: vacio, ajustesDe: ajustesDe, aplicar: aplicar, precio: precio, ahorro: ahorro, precioExtra: precioExtra, total: total, pagado: pagado, debe: debe, fianzaDentro: fianzaDentro, ocupados: ocupados, choca: choca, bicisDe: bicisDe, libre: libre, donde: donde, encaja: encaja, nombreSitio: nombreSitio, nombreBici: nombreBici, enRevision: enRevision, huella: huella, aceptado: aceptado, condicionesDe: condicionesDe, agenda: agenda, pasos: pasos, esDe: esDe, responsables: responsables, tareas: tareas, paraWeb: paraWeb, dia: dia, sumar: sumar, cuantos: cuantos, corto: corto, euros: euros, limpio: limpio, bueno: bueno };
})();
