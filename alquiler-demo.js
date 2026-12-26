/* Datos inventados del alquiler para ?demo=1. Ninguna persona ni teléfono es real y nada sale del navegador. */
window.AlquilerDemo = function (R) {
  "use strict";
  const st = R.vacio(), hoy = R.dia(new Date()), d = x => R.sumar(hoy, x); let n = 0;
  const op = (o, dia, por) => { const r = R.aplicar(st, Object.assign({ opId: "d" + n++, por: por || "Marta", hoy: dia || hoy, hecho: (dia || hoy) + "T10:" + String(10 + n % 49) + ":00" }, o)); if (r.error) console.warn(o.op, r.error); return r; };
  op({ op: "ajuste", clave: "responsables", valor: ["Curro", "Inés"] });
  window.ALQUILER_EJEMPLOS.forEach(m => { op({ op: "modelo", id: m.id, campos: m }); m.tallas.forEach((t, i) => op({ op: "bici", id: m.id + "-" + (i + 1), campos: { modelo: m.id, talla: t } })); });
  // [modelo, talla, desde, hasta, nombre, teléfono, web, hasta qué paso llega]
  [["ej-1395", "M", -9, -3, "Elena Robles", 1, 1, "fin"], ["ej-1395", "M", 0, 6, "Thomas Weber", 2, 1, ""], ["ej-1395", "L", -2, 0, "Raúl Medina", 3, 0, "fuera"], ["ej-3306", "M", -1, 2, "Sonia Prieto", 4, 1, "fuera"], ["ej-3306", "L", -4, -1, "Iván Castaño", 5, 0, "fuera"],
    ["ej-2230", "M", 0, 1, "Lucía Ferrer", 6, 0, ""], ["ej-2230", "L", 3, 9, "Grupo Los Alcores", 7, 0, ""], ["ej-2705", "M", 2, 5, "Joana Pinto", 8, 1, ""], ["ej-1466", "M", 5, 11, "Pierre Lambert", 9, 1, ""], ["ej-2751", "M", -6, -1, "Nuria Soler", 10, 0, "revision"], ["ej-752", "L", 1, 3, "Alberto Vidal", 11, 1, ""], ["ej-1395", "S", 8, 14, "Anna Schmidt", 12, 1, ""]
  ].forEach((x, i) => {
    const id = "dr-" + (10 + i), antes = d(x[2] - 4), sale = d(x[2]), vuelve = d(Math.min(0, x[3])); op({ op: "reservar", id, web: !!x[6], datos: { modelo: x[0], talla: x[1], d: d(x[2]), h: d(x[3]), nombre: x[4], tel: "600 000 " + String(100 + x[5]), extras: i % 2 ? [{ id: "casco", c: 1 }] : [] } }, antes, x[6] ? "Web" : "Curro");
    if (!x[7]) return; const r = st.reservas[id];
    op({ op: "contrato", reserva: id, papel: true }, sale); op({ op: "fianza", reserva: id, cent: r.pide, medio: "TARJETA" }, sale); op({ op: "pago", reserva: id, id: "dp-" + i, cent: R.debe(r), medio: "TARJETA" }, sale); op({ op: "entregar", reserva: id, igual: true }, sale, "Inés");
    if (x[7] === "fuera") return; op({ op: "devolver", reserva: id, danos: x[7] === "revision" ? "Roce en el cambio" : "" }, vuelve, "Inés"); if (x[7] === "fin") { op({ op: "fianza", reserva: id, devolver: true, cent: r.pide }, vuelve); op({ op: "lista", bici: r.bici }, vuelve); }
  });
  op({ op: "bloquear", bici: "ej-1790-2", id: "db-1", d: d(4), h: d(7), motivo: "Prestada al club" });
  return st;
};
