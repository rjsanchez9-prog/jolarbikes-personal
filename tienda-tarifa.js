/* Tarifa de mano de obra de serie: la media de los talleres españoles que publican la suya (consultados el 25/12/2026), con IVA y sin piezas.
   p, precio en céntimos; m, minutos; t, de cuántos talleres sale; v, lo mismo según el tipo de bici. La tienda cambia lo que quiera en Ajustes. */
window.TiendaTarifa = (function () {
  "use strict";
  const GRUPOS = [["revisiones", "Revisiones y puesta a punto"], ["ruedas", "Ruedas y neumáticos"], ["frenos", "Frenos"], ["transmision", "Transmisión y cambio"], ["direccion", "Dirección, manillar y sillín"], ["suspension", "Suspensión y basculante"], ["electrica", "Bici eléctrica"], ["otros", "Limpieza, montaje y otros"]];
  const TODO = [
    {"id": "rev-basica", "g": "revisiones", "n": "Revisión básica", "p": 3500, "m": 45, "t": 28, "inc": "Ajuste de cambios y frenos, engrase de la transmisión, reapriete de tornillos, presión de ruedas y repaso del desgaste.", "v": {"carretera": [3600, 45, 3], "rigida": [3600, 45, 3], "elec": [4400, 60, 5], "infantil": [2400, 30, 3]}},
    {"id": "rev-media", "g": "revisiones", "n": "Revisión media", "p": 5500, "m": 75, "t": 18, "inc": "La básica, más limpieza, centrado de ruedas, holguras y engrase de tija y potencia.", "v": {"elec": [7800, 120, 4]}},
    {"id": "rev-completa", "g": "revisiones", "n": "Revisión completa", "p": 8300, "m": 120, "t": 23, "inc": "La media, más desmontar, limpiar y engrasar la dirección, el pedalier y los bujes.", "v": {"carretera": [6800, 105, 4], "rigida": [7600, 105, 4], "doble": [8800, 120, 2], "elec": [8500, 120, 3]}},
    {"id": "rep-completa", "g": "revisiones", "n": "Reparación completa", "p": 15700, "m": 225, "t": 12, "inc": "Se desmonta la bici entera: todo lo de la completa, purgado de frenos, cables y rodamientos. En doble suspensión, también el basculante. En eléctrica, también el diagnóstico. Piezas aparte.", "v": {"carretera": [11800, 165, 4], "rigida": [14900, 210, 5], "doble": [17600, 255, 6], "elec": [17500, 255, 4]}},
    {"id": "reapriete", "g": "revisiones", "n": "Reapriete de tornillería", "p": 1300, "m": 15, "t": 5},
    {"id": "pinchazo", "g": "ruedas", "n": "Reparar un pinchazo", "p": 1000, "m": 15, "t": 9},
    {"id": "pinchazo-motor", "g": "ruedas", "n": "Reparar un pinchazo en la rueda del motor", "p": 2300, "m": 30, "t": 7, "solo": ["elec"]},
    {"id": "camara", "g": "ruedas", "n": "Cambiar una cámara", "p": 800, "m": 10, "t": 15},
    {"id": "cubierta", "g": "ruedas", "n": "Cambiar una cubierta", "p": 700, "m": 15, "t": 8},
    {"id": "cubierta-tubeless", "g": "ruedas", "n": "Cambiar una cubierta tubeless", "p": 1200, "m": 20, "t": 6},
    {"id": "tubelizar", "g": "ruedas", "n": "Tubelizar una rueda", "p": 2100, "m": 20, "t": 13},
    {"id": "liquido-tubeless", "g": "ruedas", "n": "Reponer líquido tubeless de una rueda", "p": 1000, "m": 10, "t": 9},
    {"id": "reparar-tubeless", "g": "ruedas", "n": "Reparar un pinchazo tubeless", "p": 1200, "m": 10, "t": 3},
    {"id": "tubular", "g": "ruedas", "n": "Pegar un tubular", "p": 1500, "m": 20, "t": 10, "solo": ["carretera"]},
    {"id": "centrado", "g": "ruedas", "n": "Centrar una rueda", "p": 1800, "m": 20, "t": 21},
    {"id": "cambio-radio", "g": "ruedas", "n": "Cambiar un radio y centrar", "p": 1900, "m": 30, "t": 9},
    {"id": "enradiar", "g": "ruedas", "n": "Enradiar una rueda", "p": 5100, "m": 90, "t": 14},
    {"id": "buje-ajuste", "g": "ruedas", "n": "Ajustar un buje", "p": 1200, "m": 15, "t": 9},
    {"id": "buje-engrase", "g": "ruedas", "n": "Engrasar un buje", "p": 2200, "m": 20, "t": 10},
    {"id": "buje-rodamientos", "g": "ruedas", "n": "Cambiar los rodamientos de un buje", "p": 2300, "m": 45, "t": 7},
    {"id": "nucleo", "g": "ruedas", "n": "Limpiar y engrasar el núcleo", "p": 2100, "m": 30, "t": 10},
    {"id": "freno-ajuste", "g": "frenos", "n": "Ajustar un freno", "p": 1300, "m": 20, "t": 16},
    {"id": "pastillas", "g": "frenos", "n": "Cambiar las pastillas de un freno", "p": 800, "m": 15, "t": 15},
    {"id": "zapatas", "g": "frenos", "n": "Cambiar las zapatas de un freno", "p": 750, "m": 15, "t": 7},
    {"id": "sangrado", "g": "frenos", "n": "Sangrar un freno", "p": 1900, "m": 25, "t": 21},
    {"id": "disco", "g": "frenos", "n": "Cambiar un disco", "p": 700, "m": 10, "t": 10},
    {"id": "pistones", "g": "frenos", "n": "Limpiar y engrasar los pistones", "p": 1100, "m": 15, "t": 2},
    {"id": "latiguillo", "g": "frenos", "n": "Cambiar un latiguillo", "p": 2400, "m": 40, "t": 3},
    {"id": "cable-freno", "g": "frenos", "n": "Cambiar cable y funda de freno", "p": 1600, "m": 15, "t": 8},
    {"id": "cable-freno-interno", "g": "frenos", "n": "Cambiar cable de freno por dentro del cuadro", "p": 1400, "m": 20, "t": 2},
    {"id": "freno-montaje", "g": "frenos", "n": "Montar un freno de disco", "p": 2400, "m": 55, "t": 12},
    {"id": "maneta", "g": "frenos", "n": "Cambiar una maneta de freno", "p": 1600, "m": 25, "t": 5},
    {"id": "cambio-ajuste", "g": "transmision", "n": "Ajustar el cambio", "p": 1600, "m": 25, "t": 19},
    {"id": "cambio-electronico", "g": "transmision", "n": "Ajustar un cambio electrónico", "p": 4200, "m": 60, "t": 1},
    {"id": "cadena", "g": "transmision", "n": "Cambiar la cadena", "p": 950, "m": 15, "t": 14},
    {"id": "cassette", "g": "transmision", "n": "Cambiar el cassette", "p": 1100, "m": 10, "t": 10},
    {"id": "platos", "g": "transmision", "n": "Cambiar un plato", "p": 1300, "m": 15, "t": 8},
    {"id": "bielas", "g": "transmision", "n": "Cambiar las bielas", "p": 1200, "m": 30, "t": 13},
    {"id": "roldanas", "g": "transmision", "n": "Cambiar las roldanas", "p": 950, "m": 10, "t": 11},
    {"id": "cambio-nuevo", "g": "transmision", "n": "Cambiar el cambio o el desviador", "p": 1700, "m": 15, "t": 12},
    {"id": "mando", "g": "transmision", "n": "Cambiar un mando de cambio", "p": 1500, "m": 15, "t": 7},
    {"id": "cable-cambio", "g": "transmision", "n": "Cambiar cable y funda de cambio", "p": 1700, "m": 20, "t": 11},
    {"id": "cable-cambio-interno", "g": "transmision", "n": "Cambiar cable de cambio por dentro del cuadro", "p": 2600, "m": 20, "t": 5},
    {"id": "patilla", "g": "transmision", "n": "Cambiar la patilla", "p": 1100, "m": 30, "t": 7},
    {"id": "patilla-enderezar", "g": "transmision", "n": "Enderezar la patilla", "p": 1600, "m": 25, "t": 8},
    {"id": "pedalier-engrase", "g": "transmision", "n": "Engrasar el pedalier", "p": 2100, "m": 30, "t": 13},
    {"id": "pedalier-cambio", "g": "transmision", "n": "Cambiar el pedalier", "p": 1600, "m": 25, "t": 8},
    {"id": "pedales", "g": "transmision", "n": "Cambiar los pedales", "p": 550, "m": 10, "t": 12},
    {"id": "limpieza-transmision", "g": "transmision", "n": "Limpiar la transmisión", "p": 1900, "m": 15, "t": 8},
    {"id": "transmision-completa", "g": "transmision", "n": "Montar la transmisión completa", "p": 3500, "m": 65, "t": 6, "inc": "Cadena, cassette, platos y cambio."},
    {"id": "grupo", "g": "transmision", "n": "Montar un grupo completo", "p": 7700, "m": 95, "t": 4, "inc": "Cambio, frenos y transmisión."},
    {"id": "direccion-ajuste", "g": "direccion", "n": "Ajustar la dirección", "p": 800, "m": 10, "t": 11},
    {"id": "direccion-engrase", "g": "direccion", "n": "Engrasar la dirección", "p": 2000, "m": 30, "t": 13},
    {"id": "direccion-rodamientos", "g": "direccion", "n": "Cambiar la dirección o sus rodamientos", "p": 1900, "m": 20, "t": 12},
    {"id": "direccion-integrada", "g": "direccion", "n": "Dirección con los cables por dentro", "p": 8700, "m": 120, "t": 2, "inc": "Desmontar, engrasar y volver a pasar los cables."},
    {"id": "manillar", "g": "direccion", "n": "Cambiar el manillar", "p": 2000, "m": 25, "t": 10},
    {"id": "manillar-integrado", "g": "direccion", "n": "Cambiar un manillar integrado", "p": 9800, "m": 90, "t": 3, "solo": ["carretera", "gravel"]},
    {"id": "cinta", "g": "direccion", "n": "Poner cinta de manillar", "p": 1100, "m": 15, "t": 14, "solo": ["carretera", "gravel"]},
    {"id": "punos", "g": "direccion", "n": "Cambiar los puños", "p": 550, "m": 10, "t": 7},
    {"id": "potencia", "g": "direccion", "n": "Cambiar la potencia", "p": 1100, "m": 15, "t": 7},
    {"id": "sillin", "g": "direccion", "n": "Cambiar el sillín", "p": 700, "m": 10, "t": 7},
    {"id": "tija", "g": "direccion", "n": "Cambiar la tija", "p": 750, "m": 10, "t": 2},
    {"id": "tija-telescopica", "g": "direccion", "n": "Montar una tija telescópica", "p": 3000, "m": 45, "t": 9},
    {"id": "tija-mantenimiento", "g": "direccion", "n": "Mantenimiento de tija telescópica", "p": 6300, "m": 90, "t": 3},
    {"id": "basculante-engrase", "g": "suspension", "n": "Engrasar el basculante", "p": 5300, "m": 60, "t": 10, "solo": ["doble"]},
    {"id": "basculante-rodamientos", "g": "suspension", "n": "Cambiar los rodamientos del basculante", "p": 6500, "m": 90, "t": 2, "solo": ["doble"]},
    {"id": "horquilla-montaje", "g": "suspension", "n": "Montar una horquilla", "p": 2800, "m": 40, "t": 14},
    {"id": "software", "g": "electrica", "n": "Actualizar el motor", "p": 2900, "m": 45, "t": 11, "solo": ["elec"]},
    {"id": "motor", "g": "electrica", "n": "Desmontar y montar el motor", "p": 5000, "m": 90, "t": 1, "solo": ["elec"]},
    {"id": "lavado", "g": "otros", "n": "Lavado", "p": 1100, "m": 15, "t": 5},
    {"id": "lavado-engrase", "g": "otros", "n": "Lavado y engrase", "p": 2100, "m": 20, "t": 13},
    {"id": "desmontaje", "g": "otros", "n": "Desmontar la bici entera", "p": 5400, "m": 60, "t": 5},
    {"id": "cuadro", "g": "otros", "n": "Cambiar el cuadro", "p": 14000, "m": 180, "t": 1},
    {"id": "montaje-caja", "g": "otros", "n": "Montar una bici que viene en caja", "p": 3600, "m": 60, "t": 6},
    {"id": "montaje-completo", "g": "otros", "n": "Montar una bici por piezas", "p": 8600, "m": 120, "t": 13, "v": {"carretera": [11800, 165, 4], "rigida": [16500, 240, 2]}},
    {"id": "embalado", "g": "otros", "n": "Embalar una bici para viaje", "p": 4700, "m": 60, "t": 13},
    {"id": "portabultos", "g": "otros", "n": "Montar un portabultos", "p": 1200, "m": 20, "t": 6},
    {"id": "guardabarros", "g": "otros", "n": "Montar guardabarros", "p": 900, "m": 15, "t": 3},
    {"id": "accesorio", "g": "otros", "n": "Montar un accesorio", "p": 600, "m": 10, "t": 10},
    {"id": "calas", "g": "otros", "n": "Montar o ajustar calas", "p": 700, "m": 15, "t": 5},
    {"id": "rosca", "g": "otros", "n": "Reparar una rosca", "p": 2200, "m": 15, "t": 9},
    {"id": "hora", "g": "otros", "n": "Una hora de taller", "p": 4200, "m": 60, "t": 21, "inc": "Para lo que no esté en la lista.", "v": {"elec": [6200, 60, 2]}}
  ];
  const NV = { carretera: "Carretera", rigida: "Montaña rígida", doble: "Doble suspensión", infantil: "Infantil", elec: "Eléctrica" };
  const llano = s => String(s).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  const PALABRAS = {"pinchazo": "parche rueda camara", "camara": "pinchazo rueda", "centrado": "alabeo descentrada llanta", "cambio-radio": "radios roto", "enradiar": "radios montar", "sangrado": "purgar purgado liquido hidraulico", "pastillas": "chirria frenar", "cambio-ajuste": "marchas saltan velocidades", "cadena": "eslabon", "cassette": "pinones casete", "bielas": "eje", "direccion-engrase": "holgura rodamientos", "basculante-engrase": "bieletas doble suspension rodamientos", "basculante-rodamientos": "bieletas doble suspension", "cinta": "encintar", "tubelizar": "tubeless liquido antipinchazos", "rep-completa": "desmontar entera premium general", "rev-basica": "puesta punto general", "rev-completa": "puesta punto general", "rev-media": "puesta punto general", "motor": "bosch shimano", "software": "bosch shimano diagnostico", "lavado": "limpieza limpiar", "lavado-engrase": "limpieza limpiar", "pedalier-engrase": "crujido ruido eje", "pedalier-cambio": "crujido ruido eje", "hora": "mano de obra", "buje-engrase": "rueda eje", "cubierta": "neumatico rueda", "cubierta-tubeless": "neumatico rueda", "roldanas": "cambio poleas", "calas": "zapatillas", "tija-mantenimiento": "telescopica dropper", "tija-telescopica": "dropper"};
  /** Con la eléctrica manda su precio; si no, el del tipo de bici. Una gravel va como una de carretera. */
  function variante(t, tb, elec) { const v = t.v || {}, k = tb === "gravel" ? "carretera" : tb; return elec && v.elec ? "elec" : v[k] ? k : ""; }
  /** La tarifa con los cambios de la tienda. */
  function lista(aj) {
    const c = (aj && aj.cambios) || {};
    return TODO.filter(t => !(c[t.id] && c[t.id][2])).map(t => {
      const b = c[t.id] || [t.p, t.m], v = {}; Object.keys(t.v || {}).forEach(k => { const x = c[t.id + "-" + k] || t.v[k]; if (!(c[t.id + "-" + k] && x[2])) v[k] = [x[0], x[1]]; });
      return Object.assign({}, t, { p: b[0], m: b[1], v });
    }).concat(((aj && aj.propios) || []).map(x => ({ id: x.id, g: "propios", n: x.n, p: x.p, m: x.m })));
  }
  function precio(t, tb, elec) { const k = variante(t, tb, elec); return k ? t.v[k].slice(0, 2) : [t.p, t.m]; }
  /** Se enseña si no se ha dicho el tipo de bici o si es de los suyos. */
  function vale(t, tb, elec) { return !t.solo || (t.solo[0] === "elec" ? elec || !tb : !tb || t.solo.indexOf(tb) >= 0); }
  function busca(l, q) {
    const ps = llano(q).split(/[^a-z0-9]+/).filter(p => p.length > 1 && !/^(de|del|la|el|las|los|un|una|en|con|y)$/.test(p)).map(p => p.length > 4 ? p.replace(/(ados?|adas?|ar|es|e|s|o|a)$/, "") : p), puntua = t => {
      const n = llano(t.n), todo = n + " " + llano(t.inc || "") + " " + (PALABRAS[t.base || t.id] || ""); let s = 0;
      for (const p of ps) { if (n.indexOf(p) >= 0) s += 3; else if (todo.indexOf(p) >= 0) s += 1; else return 0; } return s;
    };
    return ps.length ? l.map((t, i) => [puntua(t), i, t]).filter(x => x[0]).sort((a, b) => b[0] - a[0] || a[1] - b[1]).map(x => x[2]) : l;
  }
  /** Todas las filas para cambiar precios: cada trabajo y cada tipo de bici. */
  function filas() { const r = [], de = n => "media de " + n + (n === 1 ? " taller" : " talleres"); TODO.forEach(t => { r.push({ id: t.id, base: t.id, g: t.g, n: t.n, p: t.p, m: t.m, f: de(t.t) }); Object.keys(t.v || {}).forEach(k => r.push({ id: t.id + "-" + k, base: t.id, g: t.g, n: t.n + ", " + NV[k].toLowerCase(), p: t.v[k][0], m: t.v[k][1], f: de(t.v[k][2]) })); }); return r; }
  return { grupos: GRUPOS, lista, precio, vale, busca, filas };
})();
