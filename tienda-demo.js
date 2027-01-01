/* Datos inventados para ?demo=1. Ninguna persona, teléfono ni importe es real; nada sale del navegador. */
window.TiendaDemo = function (R) {
  "use strict";
  // En la demostración de Bike Philosophy, el mismo día de trabajo con su equipo inventado, su ciudad y marcas que venden.
  const BP = /[?&]demo=bikephy/.test(location.search), CB = [[/Andrés/g, "Paula"], [/Carmen/g, "Lucía"], [/Pablo/g, "Marcos"], [/Luis/g, "Hugo"], [/Morón de la Frontera/g, "Málaga"], [/Sevilla/g, "Málaga"], [/41530/g, "29006"], [/Cube Attain/g, "Orbea Avant"], [/Cube Aim/g, "Megamo Natural"], [/Cube Nuroad/g, "Orbea Terra"], [/Cube Reaction/g, "Specialized Turbo Levo"], [/El Molino/g, "Costa del Sol"]];
  const pon = x => BP ? JSON.parse(CB.reduce((s, c) => s.replace(c[0], c[1]), JSON.stringify(x))) : x;
  if (BP) { const ap0 = R.aplicar; R = Object.assign({}, R, { aplicar: (st, o) => ap0(st, pon(o)) }); }
  const st = R.vacio(), hoy = R.dia(new Date()), hace = (d, h) => { const x = new Date(R.sumar(hoy, -d) + "T00:00:00"); x.setHours(h || 11, (d * 17) % 60); return (x > new Date() ? new Date(Date.now() - 60000) : x).toISOString(); };
  let n = 0;
  const G = [["Marta Olmedo Ruiz", "", 3], ["Francisco Lara Peña", "El Rubio", 1], ["Ignacio Vela Torres", "Nacho el de la panadería", 0], ["Rocío Campos Díaz", "", 0], ["Manuel Heredia Soto", "Lolo", 0], ["Manuel Bravo Gil", "", 0], ["Tomás Rivero Cano", "Tomi", 1], ["Elena Prieto Marín", "", 0], ["Julián Osorio Vega", "El Largo", 0], ["Carmen Lozano Reina", "", 0], ["Adrián Cuesta Mora", "", 0], ["Club Ciclista El Molino", "", 0], ["", "Pantera", 0], ["Beatriz Salas Nieto", "", 0], ["Óscar Medina Polo", "Osqui", 0], ["Lucía Fajardo Rey", "", 0], ["Pablo Arcos León", "", 0], ["Sergio Ibáñez Roca", "El Suizo", 0]];
  const C = G.map((g, i) => { const id = "cli-" + (100 + i); R.aplicar(st, { op: "cliente", id, opId: "d" + n++, por: "Andrés", hecho: hace(300 - i * 9), campos: { n: g[0], ap: g[1], tel: i === 12 ? "" : "600 000 " + (110 + i * 7), mail: i === 0 ? "marta@ejemplo.es" : "", dir: i === 0 ? "Calle Inventada 12" : "", cp: i === 0 ? "41530" : "", pob: i === 0 ? "Morón de la Frontera" : "", prov: i === 0 ? "Sevilla" : "", notas: i === 1 ? "Prefiere que se le escriba, no contesta llamadas." : "" } }); return id; });
  // [días desde que entró, por, datos, [ [días, por, cambio], ... ] ]
  const J = "Luis";
  R.aplicar(st, { op: "ajuste", opId: "d" + n++, por: "Andrés", clave: "reparto", valor: { recepcion: [J], taller: ["Pablo"], proveedores: [J, "Carmen", "Andrés"], atencion: [J, "Carmen"] } });
  R.aplicar(st, { op: "ajuste", opId: "d" + n++, por: "Andrés", clave: "colores", valor: { Carmen: "rosa", Pablo: "azul", [J]: "verde", "Andrés": "naranja" } });
  const a0 = +hoy.slice(0, 4), fiestas = ["01-01", "01-06", "02-28", "05-01", "08-15", "10-12", "11-01", "12-08", "12-25"];
  R.aplicar(st, { op: "ajuste", opId: "d" + n++, por: "Web", clave: "agenda", valor: Object.assign(R.agendaDe(st), { cerrado: [].concat(...[a0, a0 + 1].map(a => fiestas.map(x => a + "-" + x))) }) });
  const abre = (d, k) => { let v = R.sumar(hoy, d); for (let i = 0; i < 40; i++, v = R.sumar(v, 1)) if (R.horasDia(R.agendaDe(st), v).length && !k--) return v; return v; }, prox = abre(1, 0), prox2 = abre(1, 1);
  R.aplicar(st, { op: "bloqueo", opId: "d" + n++, por: "Pablo", dia: prox, horas: ["11:00", "11:30"], motivo: "Montajes" });
  const F = [
    [0, "Carmen", { tipo: "TALLER", estado: "CITA", cliente: C[3], texto: "Revisión general y sangrado de frenos", bici: "Scott Contessa Active 930", fecha: hoy, hora: "17:30", origen: "web:demo0:cita" }],
    [2, "Carmen", { tipo: "TALLER", estado: "CITA", cliente: C[13], texto: "Ruido en el pedalier", bici: "Cube Attain", fecha: prox, hora: "10:00", origen: "web:demo1:cita" }],
    [1, "Pablo", { tipo: "TALLER", cliente: C[1], texto: "Pinchazo trasera y ajustar cambio", bici: "Scott Aspect 950", importe: 2200, entrega: hoy, entregaHora: "19:00", maximo: 4000, deja: "Luces" }, [[0, "Pablo", { op: "estado", estado: "EN_MARCHA" }]]],
    [0, "Luis", { tipo: "TALLER", cliente: C[10], texto: "Le suena el basculante en las subidas", bici: "Scott Spark 960", tbici: "doble", trabajos: [{ k: "t1", id: "basculante-rodamientos", n: "Cambiar los rodamientos del basculante", p: 6500, m: 90, c: 1 }], rdia: prox, rhora: "12:30", entrega: prox, deja: "Luces" }, [[0, "Luis", { op: "presu", valor: "ENVIADO" }]]],
    [4, "Pablo", { tipo: "TALLER", cliente: C[11], texto: "Montar 3 cubiertas tubeless", importe: 14100, entrega: prox }],
    [9, "Pablo", { tipo: "TALLER", cliente: C[6], texto: "Cambiar horquilla, viene con golpe", bici: "Scott Spark 960", importe: 31000 }, [[8, "Pablo", { op: "estado", estado: "ESPERA_PIEZA" }], [8, "Pablo", { op: "nota", texto: "Pedida la horquilla. El distribuidor dice una semana." }]]],
    [3, "Carmen", { tipo: "TALLER", cliente: C[7], texto: "Puesta a punto", bici: "Cube Aim", importe: 4500 }, [[0, "Pablo", { op: "estado", estado: "LISTA" }]]],
    [15, "Pablo", { tipo: "TALLER", cliente: C[8], texto: "Cadena, cassette y pastillas", bici: "Scott Scale 970", importe: 11850 }, [[12, "Pablo", { op: "estado", estado: "LISTA" }], [12, "Carmen", { op: "aviso", clave: "LISTA" }]]],
    [6, "Carmen", { tipo: "TALLER", cliente: C[15], texto: "Centrar rueda delantera", importe: 1500 }, [[1, "Pablo", { op: "estado", estado: "LISTA" }], [1, "Carmen", { op: "aviso", clave: "LISTA" }]]],
    [41, "Andrés", { tipo: "VENTA", estado: "ENTREGADA", cliente: C[4], texto: "Zapatillas y culotte", importe: 18900, resp: "Carmen" }, [[41, "Andrés", { op: "dinero", cent: 6000, clase: "COBRO", medio: "EFECTIVO" }], [20, "Carmen", { op: "aviso", clave: "DEUDA" }]]],
    [101, "Andrés", { tipo: "VENTA", estado: "ENTREGADA", cliente: C[12], texto: "Cubiertas y cámaras", importe: 7400, resp: "Andrés" }],
    [3, "Pablo", { tipo: "TALLER", cliente: C[16], texto: "Pastillas de freno", importe: 2800 }, [[2, "Pablo", { op: "estado", estado: "ENTREGADA" }]]],
    [1, "Andrés", { tipo: "PEDIDO", cliente: C[9], texto: "Casco talla M blanco", importe: 8990, proveedor: "Scott" }],
    [23, "Andrés", { tipo: "PEDIDO", cliente: C[10], texto: "Ruedas de carbono 45 mm", importe: 89000, proveedor: "Syncros" }, [[23, "Andrés", { op: "dinero", cent: 20000, clase: "COBRO", medio: "TARJETA" }], [22, "Andrés", { op: "estado", estado: "PEDIDO" }]]],
    [6, "Carmen", { tipo: "PEDIDO", cliente: C[14], texto: "Maillot de equipo talla L", importe: 6500, proveedor: "Gobik" }, [[5, "Carmen", { op: "estado", estado: "PEDIDO" }]]],
    [9, "Carmen", { tipo: "PEDIDO", cliente: C[0], texto: "Potencia 90 mm", importe: 5400 }, [[8, "Carmen", { op: "estado", estado: "PEDIDO" }], [1, "Carmen", { op: "estado", estado: "RECIBIDO" }]]],
    [11, "Andrés", { tipo: "PRESUPUESTO", estado: "ENVIADO", cliente: C[17], texto: "Scott Addict 30 talla 54", importe: 259900, resp: "Andrés" }],
    [2, "Andrés", { tipo: "PRESUPUESTO", estado: "ENVIADO", cliente: C[5], texto: "Eléctrica para ir a trabajar", importe: 189900, resp: "Andrés" }],
    [9, "Carmen", { tipo: "PRESUPUESTO", estado: "ENVIADO", cliente: C[13], texto: "Rodillo inteligente", importe: 54900 }, [[4, "Carmen", { op: "seguir", valor: "PIENSA" }]]],
    [24, "Andrés", { tipo: "PRESUPUESTO", estado: "ENVIADO", cliente: C[15], texto: "Cube Reaction talla M", importe: 109900 }],
    [30, "Andrés", { tipo: "PRESUPUESTO", estado: "ENVIADO", cliente: C[16], texto: "Ruedas de aluminio", importe: 38000 }, [[26, "Andrés", { op: "presu", valor: "RECHAZADO", no: "PRECIO" }]]],
    [20, "Andrés", { tipo: "PRESUPUESTO", estado: "ENVIADO", cliente: C[3], texto: "Portabicis de bola", importe: 42900 }, [[17, "Andrés", { op: "convertir", tipo: "PEDIDO", aceptado: true }], [16, "Andrés", { op: "estado", estado: "PEDIDO" }], [2, "Andrés", { op: "estado", estado: "RECIBIDO" }]]],
    [1, "Pablo", { tipo: "TAREA", interno: true, minutos: 180, texto: "Montar 3 bicis para la exposición: Scott Aspect", fecha: prox2, hora: "09:30" }],
    [0, "Carmen", { tipo: "PRESUPUESTO", cliente: C[2], texto: "Cambiar a transmisión de 12 velocidades" }],
    [5, "Andrés", { tipo: "VENTA", estado: "RESERVADA", cliente: C[0], texto: "Bici infantil 20 pulgadas roja para Reyes", importe: 32900, fecha: R.sumar(hoy, 9) }, [[5, "Andrés", { op: "dinero", cent: 5000, clase: "COBRO", medio: "BIZUM" }]]],
    [30, "Andrés", { tipo: "GARANTIA", cliente: C[6], texto: "Fisura en la vaina", bici: "Scott Spark 960" }, [[26, "Andrés", { op: "estado", estado: "TRAMITADA" }]]],
    [58, "Andrés", { tipo: "REVISION", cliente: C[10], texto: "Primera revisión", bici: "Scott Scale 940", fecha: hoy }],
    [35, "Carmen", { tipo: "A_FAVOR", cliente: C[7], texto: "Devolvió un ciclocomputador", importe: 6000 }],
    [2, "Carmen", { tipo: "TAREA", texto: "Llamar al transportista por la caja rota", resp: "Carmen" }],
    [0, "Andrés", { tipo: "TALLER", cliente: C[9], texto: "Cambiar cámara", importe: 1200 }, [[0, "Pablo", { op: "estado", estado: "ENTREGADA" }], [0, "Pablo", { op: "dinero", cent: 1200, clase: "COBRO", medio: "EFECTIVO" }]]],
    [120, "Pablo", { tipo: "TALLER", cliente: C[1], texto: "Revisión completa", bici: "Scott Aspect 950", importe: 6000 }, [[118, "Pablo", { op: "estado", estado: "ENTREGADA" }], [118, "Andrés", { op: "dinero", cent: 6000, clase: "COBRO", medio: "TARJETA" }]]],
    [210, "Andrés", { tipo: "VENTA", estado: "ENTREGADA", cliente: C[1], texto: "Luces delantera y trasera", importe: 3990 }, [[210, "Andrés", { op: "dinero", cent: 3990, clase: "COBRO", medio: "EFECTIVO" }]]],
    [0, "Web", { id: "web-p-7901-bici", tipo: "ENVIO", cliente: C[2], texto: "Pedido web 7901: Scott Aspect 950 talla M", bici: "Scott Aspect 950 talla M", origen: "web:7901:bici" }],
    [0, "Web", { id: "web-p-7901-factura", tipo: "TAREA", cliente: C[2], texto: "Hacer el ticket o la factura del pedido web 7901", origen: "web:7901:factura" }],
    [0, "Web", { id: "web-p-7902-resto", tipo: "ENVIO", cliente: C[9], texto: "Pedido web 7902: 2 x Bidón, Casco talla L", origen: "web:7902:resto" }],
    [0, "Web", { id: "web-p-7902-factura", tipo: "TAREA", cliente: C[9], texto: "Hacer el ticket o la factura del pedido web 7902", origen: "web:7902:factura" }],
    [3, "Web", { id: "web-p-7903-bici", tipo: "ENVIO", cliente: C[12], texto: "Pedido web 7903: Scott Scale 970 talla L", bici: "Scott Scale 970 talla L", origen: "web:7903:bici", espera: { de: "Scott" } }],
    [3, "Web", { id: "web-p-7903-factura", tipo: "TAREA", cliente: C[12], texto: "Hacer el ticket o la factura del pedido web 7903", origen: "web:7903:factura", espera: { de: "Scott" } }],
    [1, "Carmen", { tipo: "TALLER", estado: "CITA", cliente: C[5], texto: "Cambiar cubiertas", fecha: prox, hora: "10:00" }],
    [1, "Web", { tipo: "TALLER", estado: "CITA", cliente: C[0], texto: "Revisión y puesta a punto", fecha: prox2, hora: "17:00", origen: "web:demo2:cita" }]
  ];
  F.forEach((x, i) => {
    // Bike Philosophy no tiene citas por internet: sus citas las apunta la tienda y los pedidos web no salen.
    if (BP) { if (x[2].tipo === "ENVIO" || /^web-p-/.test(x[2].id || "")) return; if (x[2].origen) { x[1] = "Carmen"; delete x[2].origen; } }
    const id = x[2].id || "ficha-" + (100 + i), ap = o => { const r = R.aplicar(st, Object.assign({ opId: "d" + n++ }, o)); if (r.error) throw new Error("Demo: " + r.error + " " + x[2].texto); };
    ap({ op: "crear", id, por: x[1], hecho: hace(x[0], 10), datos: x[2], forzar: true }); // forzar: la cita de ejemplo no debe tumbar la demo si ese día la agenda está llena o cerrada
    (x[3] || []).forEach((h, j) => ap(Object.assign({ ficha: id, por: h[1], hecho: hace(h[0], 11 + j), id: "mov-" + i + "-" + j }, h[2])));
  });
  // Dos clientes ya han contestado desde su enlace.
  [["ficha-102", "OK", ""], ["ficha-104", "CAMBIO", "Son dos cubiertas, no tres"]].forEach(x => {
    R.aplicar(st, { op: "aviso", opId: "d" + n++, por: "Carmen", hecho: hace(1, 12), ficha: x[0], clave: "RECEPCION" });
    R.aplicar(st, { op: "recepcion", opId: "d" + n++, por: "Cliente", hecho: hace(1, 13), ficha: x[0], valor: x[1], texto: x[2], huella: R.recepHuella(st.fichas[x[0]]), delCliente: true });
  });
  // Una reparación con piezas en la que ha salido algo más, sin contestar todavía.
  const ap2 = o => { const r = R.aplicar(st, Object.assign({ opId: "d" + n++ }, o)); if (r.error) throw new Error("Demo: " + r.error); };
  ap2({ op: "crear", id: "ficha-190", por: "Carmen", hecho: hace(1, 10), datos: { tipo: "TALLER", cliente: C[14], texto: "Cambiar la cadena", bici: "Cube Nuroad", tbici: "gravel", entrega: prox2, trabajos: [{ k: "e1", id: "", n: "Cambiar la cadena", p: 1200, m: 30, c: 1 }, { k: "e2", id: "", n: "Cadena de 12 velocidades", p: 3800, m: 0, c: 1, z: 1 }] } });
  ap2({ op: "estado", ficha: "ficha-190", por: "Pablo", hecho: hace(0, 9), estado: "EN_MARCHA" });
  ap2({ op: "reloj", ficha: "ficha-102", por: "Pablo", min: 25 }); ap2({ op: "reloj", ficha: "ficha-102", por: "Pablo", hecho: new Date(Date.now() - 12 * 60000).toISOString(), poner: true });
  ap2({ op: "extra", ficha: "ficha-190", por: "Pablo", hecho: hace(0, 10), nota: "El cassette está muy gastado y con la cadena nueva saltaría.", lista: [{ k: "e3", id: "", n: "Cambiar el cassette", p: 1500, m: 30, c: 1 }, { k: "e4", id: "", n: "Cassette de 12 velocidades", p: 6200, m: 0, c: 1, z: 1 }] });
  // Lo que se ve en las fotos de la avería, una ya elegida para el cliente.
  const fotos = window.DemoFotos ? window.DemoFotos() : [];
  if (fotos.length) { ap2({ op: "foto", ficha: "ficha-190", por: "Pablo", hecho: hace(0, 10), id: "foto-demo1", nota: "Cassette gastado" }); ap2({ op: "foto", ficha: "ficha-190", por: "Pablo", hecho: hace(0, 10), id: "foto-demo2", nota: "Cadena" }); ap2({ op: "fotoCliente", ficha: "ficha-190", por: "Pablo", hecho: hace(0, 10), id: "foto-demo1", ks: ["e4"] }); }
  // Bicis a las que les toca revisión. Clientes aparte, sin nada más abierto. La última no quiere avisos.
  [["Nuria Gallardo Pons", "Scott Contessa 20", "rev-basica", "Revisión básica", 190], ["Ramón Tejada Luque", "Cube Attain", "rev-completa", "Revisión completa", 371], ["Inés Cordero Vidal", "Scott Scale 970", "horquilla-retenes", "Horquilla: retenes y aceite", 380], ["Daniel Aranda Cobos", "Cube Aim", "rev-basica", "Revisión básica", 200]].forEach((x, i) => {
    const c = "cli-r" + i, id = "ficha-r" + i; ap2({ op: "cliente", id: c, por: "Andrés", hecho: hace(x[4] + 2), campos: { n: x[0], tel: "600 000 " + (310 + i * 7) } });
    ap2({ op: "crear", id, por: "Pablo", hecho: hace(x[4] + 1, 10), forzar: true, datos: { tipo: "TALLER", cliente: c, texto: x[3], bici: x[1], trabajos: [{ k: "r1", id: x[2], n: x[3], p: 0, m: 60, c: 1 }] } }); ap2({ op: "estado", ficha: id, por: "Pablo", hecho: hace(x[4], 12), estado: "ENTREGADA" });
    if (i === 3) ap2({ op: "clienteAvisos", id: c, por: "Carmen", hecho: hace(30), no: true });
  });
  ap2({ op: "ajuste", por: "Andrés", clave: "revisiones", hecho: hace(0, 8), valor: Object.assign({}, R.ajustesDe(st).revisiones, { ver: true, cita: "https://ejemplo.es/cita" }) });
  // El reto del mes: reparaciones ya cobradas de este mes y de los dos anteriores, repartidas por días. En la de Bike Philosophy no sale.
  if (!BP) {
    const T = [["Puesta a punto", 4500, 1, 1890], ["Purgar los frenos", 3600, 1, 0], ["Cambiar cadena y cassette", 2200, 1, 6400], ["Mantenimiento de horquilla", 6500, 1, 2100], ["Centrar las dos ruedas", 3000, 1, 0], ["Cambiar los rodamientos del basculante", 7500, 1, 3800], ["Montar líquido tubeless", 2400, 1, 1200]];
    for (let d = 1; d <= 92; d++) {
      const k = R.sumar(hoy, -d); if (k.slice(0, 7) < R.sumar(hoy.slice(0, 8) + "01", -32).slice(0, 7) || !R.horasDia(R.agendaDe(st), k).length) continue;
      for (let j = 0; j < (d % 3 ? 4 : 3); j++) {
        const t = T[(d * 3 + j * 2) % T.length], id = "ficha-t" + d + "-" + j, tr = [{ k: "a1", id: "", n: t[0], p: t[1], m: 45, c: 1 }].concat(t[3] ? [{ k: "a2", id: "", n: "Piezas", p: t[3], m: 0, c: 1, z: 1 }] : []);
        ap2({ op: "crear", id, por: "Pablo", hecho: hace(d + 2, 10), datos: { tipo: "TALLER", cliente: C[(d + j * 5) % C.length], texto: t[0], entrega: R.sumar(k, d % 9 ? 0 : -1), trabajos: tr }, forzar: true });
        ap2({ op: "estado", ficha: id, por: "Pablo", hecho: hace(d, 12), estado: "ENTREGADA" });
        ap2({ op: "reloj", ficha: id, por: "Pablo", hecho: hace(d, 12), min: [55, 70, 40, 95, 38, 150, 30][(d * 3 + j * 2) % T.length] + (d % 5) * 3 });
        ap2({ op: "dinero", id: "mov-t" + d + "-" + j, ficha: id, por: "Carmen", hecho: hace(d, 13), cent: t[1] + t[3], clase: "COBRO", medio: j % 2 ? "TARJETA" : "EFECTIVO" });
      }
    }
    // Presupuestos ya contestados, para que se vea el anillo: tres de cada cuatro dicen que sí.
    for (let i = 0; i < Math.min(20, +hoy.slice(8) - 1); i++) {
      const id = "ficha-p" + i, d = i + 1; ap2({ op: "crear", id, por: "Carmen", hecho: hace(d + 1, 10), datos: { tipo: "PRESUPUESTO", estado: "ENVIADO", cliente: C[i % C.length], texto: ["Ruedas de aluminio", "Cambio electrónico", "Portabicis", "Casco y zapatillas"][i % 4], importe: 9900 + i * 1500 } });
      if (i % 5) ap2({ op: "convertir", ficha: id, por: "Carmen", hecho: hace(d, 12), tipo: "PEDIDO", aceptado: true }); else ap2({ op: "presu", ficha: id, por: "Carmen", hecho: hace(d, 12), valor: "RECHAZADO", no: "PRECIO" });
      if (i % 5) { ap2({ op: "dinero", id: "mov-p" + i, ficha: id, por: "Carmen", hecho: hace(d, 13), cent: 9900 + i * 1500, clase: "COBRO", medio: "TARJETA" }); ap2({ op: "estado", ficha: id, por: "Carmen", hecho: hace(d, 13), estado: "ENTREGADA" }); }
    }
    ap2({ op: "ajuste", por: "Andrés", clave: "reto", hecho: R.sumar(hoy.slice(0, 8) + "01", -40) + "T10:00:00.000Z", valor: { ver: true, meta: 300000, premio: 10000, presu: 75, min: 25 } });
    ap2({ op: "ajuste", por: "Andrés", clave: "reto", hecho: hace(0, 8), valor: { ver: true, meta: 300000, premio: 10000, presu: 75, min: 25, varia: 50 } });
    ap2({ op: "ajuste", por: "Web", clave: "resenas", hecho: hoy.slice(0, 8) + "01T06:00:00.000Z", valor: { total: 84, enlace: "https://search.google.com/local/writereview?placeid=demostracion" } });
    ap2({ op: "ajuste", por: "Web", clave: "resenas", hecho: hace(0, 8), valor: { total: 84 + Math.round(+hoy.slice(8) * 1.1) } });
  }
  // Lo mismo que hace el servidor una vez al día.
  R.porArchivar(st, hoy).forEach(id => R.aplicar(st, { op: "seguir", opId: "d" + n++, por: "Automático", ficha: id, valor: "ARCHIVAR", solo: true }));
  return pon({ estado: st, fotos, yo: "Andrés", equipo: ["Andrés", "Carmen", "Pablo", "Luis"], tienda: BP ? "Bike Philosophy Málaga" : "Bicis El Molino", faltas: [["Pablo", abre(1, 3), abre(1, 4)], ["Carmen", abre(1, 1), abre(1, 1)]] });
};
