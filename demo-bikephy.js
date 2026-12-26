/* Demostración completa de Bike Philosophy (?demo=bikephy). La web de reservas, el alquiler, el contrato del cliente y el portal
   de cada trabajador comparten aquí la misma flota, así que lo que se hace en una pantalla se ve al momento en las demás.
   Personas, precios, flota y reservas inventados. Todo se queda en este navegador: no sale nada ni llega nada. */
(function () {
  "use strict";
  if (!window.BIKEPHY_DEMO && !/[?&]demo=bikephy(&|$)/.test(location.search)) return;

  // ---------- El mismo día que el panel: miércoles 16 de diciembre de 2026, 11:20 ----------
  const RD = Date;
  if (!window.PANEL_DEMO) {
    const OFF = new RD(2026, 11, 16, 11, 20, 0).getTime() - RD.now();
    const FD = function (...a) { return a.length ? new RD(...a) : new RD(RD.now() + OFF); };
    FD.prototype = RD.prototype; FD.now = () => RD.now() + OFF; FD.parse = RD.parse; FD.UTC = RD.UTC; window.Date = FD;
  }

  const K = "zuuma_demo_bikephy_2", SITIOS = [{ id: "mlg", n: "Málaga", resp: ["Paula"] }, { id: "mar", n: "Marbella", resp: ["Laura"] }, { id: "vel", n: "Vélez-Málaga", resp: ["Nuria"] }];
  const PERSONAS = {
    paula: { id: "paula", nombre: "Paula", completo: "Paula Navarro Ibáñez", mail: "paula.navarro@ejemplo.es", sitio: "mlg" },
    laura: { id: "laura", nombre: "Laura", completo: "Laura Cabrera Santos", mail: "laura.cabrera@ejemplo.es", sitio: "mar" },
    nuria: { id: "nuria", nombre: "Nuria", completo: "Nuria Delgado Prieto", mail: "nuria.delgado@ejemplo.es", sitio: "vel" }
  };
  const copia = x => JSON.parse(JSON.stringify(x));
  let memoria = null;

  // ---------- La flota y las reservas de partida ----------
  function crear() {
    const R = window.AlquilerReglas, st = R.vacio(), hoy = R.dia(new Date()), d = x => R.sumar(hoy, x); let n = 0;
    const op = (o, dia, por) => { const r = R.aplicar(st, Object.assign({ opId: "b" + n++, por: por || "Gerencia", hoy: dia || hoy, hecho: (dia || hoy) + "T09:" + String(10 + n % 49) + ":00" }, o)); if (r.error) console.warn("Demo:", o.op, o.id || o.reserva || "", r.error); return r; };
    op({ op: "ajuste", clave: "sitios", valor: SITIOS });
    op({ op: "ajuste", clave: "condiciones", valor: R.condicionesDe(st).replace("Se recoge y se devuelve en la tienda, en su horario.", "Se recoge y se devuelve en las tiendas que dice la reserva, en su horario.") });
    window.ALQUILER_EJEMPLOS.forEach(m => {
      op({ op: "modelo", id: m.id, campos: Object.assign({}, m, { url: "" }) });
      SITIOS.forEach(s => [...new Set(m.tallas)].forEach(t => op({ op: "bici", id: m.id + "-" + s.id + "-" + t, campos: { modelo: m.id, talla: t, sitio: s.id } })));
    });
    // [modelo, talla, sale de, vuelve a, desde, hasta, cliente, la apuntó gerencia, hasta qué paso llega]
    [["ej-1395", "M", "mlg", "mlg", 0, 4, "Thomas Weber", 1, ""], ["ej-2230", "L", "mlg", "mlg", 0, 1, "Lucía Ferrer", 0, ""], ["ej-3306", "M", "mlg", "mlg", -2, 0, "Raúl Medina", 0, "fuera"], ["ej-752", "L", "mlg", "mlg", -4, -1, "Iván Castaño", 0, "fuera"], ["ej-2705", "M", "mlg", "mlg", 2, 5, "Joana Pinto", 1, ""],
      ["ej-1395", "L", "mlg", "mar", -3, 0, "Sophie Martin", 1, "fuera"], ["ej-1466", "M", "mar", "mar", 0, 6, "Pierre Lambert", 1, ""], ["ej-3306", "L", "mar", "mar", -1, 2, "Sonia Prieto", 1, "fuera"], ["ej-2751", "M", "mar", "mar", -6, -1, "Nora Soler", 0, "revision"], ["ej-1395", "S", "mar", "mlg", 3, 9, "Anna Schmidt", 1, ""], ["ej-1790", "M", "mar", "mar", 5, 11, "James Porter", 1, ""],
      ["ej-2230", "M", "vel", "vel", 0, 2, "Alberto Vidal", 1, ""], ["ej-2021", "L", "vel", "vel", -2, 0, "Elena Robles", 0, "fuera"], ["ej-2705", "L", "vel", "vel", 4, 8, "Grupo Axarquía", 0, ""], ["ej-1395", "M", "vel", "vel", -9, -3, "Mats Lindgren", 1, "fin"], ["ej-2230", "XL", "vel", "vel", 1, 3, "Óscar Rey", 1, ""]
    ].forEach((x, i) => {
      const id = "bp-" + (10 + i), sale = d(x[4]), vuelve = d(Math.min(0, x[5])), resp = SITIOS.find(s => s.id === x[2]).resp[0];
      op({ op: "reservar", id, datos: { modelo: x[0], talla: x[1], sitio: x[2], vuelveEn: x[3], d: sale, h: d(x[5]), nombre: x[6], tel: "600 000 " + (110 + i * 7), extras: i % 2 ? [{ id: "casco", c: 1 }] : [{ id: "casco", c: 1 }, { id: "candado", c: 1 }] } }, d(Math.min(x[4] - 5, -1)), x[7] ? "Gerencia" : resp);
      if (!x[8]) return; const r = st.reservas[id];
      op({ op: "contrato", reserva: id, papel: true }, sale, resp); op({ op: "fianza", reserva: id, cent: r.pide, medio: "TARJETA" }, sale, resp); op({ op: "pago", reserva: id, id: "bp-p" + i, cent: R.debe(r), medio: "TARJETA" }, sale, resp); op({ op: "entregar", reserva: id, igual: true }, sale, resp);
      if (x[8] === "fuera") return;
      op({ op: "devolver", reserva: id, danos: x[8] === "revision" ? "Roce en el cambio" : "" }, vuelve, resp);
      if (x[8] === "fin") { op({ op: "fianza", reserva: id, devolver: true, cent: r.pide }, vuelve, resp); op({ op: "lista", bici: r.bici }, vuelve, resp); }
    });
    op({ op: "bloquear", bici: "ej-1790-mar-L", id: "bp-b1", d: d(4), h: d(7), motivo: "Ruta guiada" });
    return { st, minis: {}, ultima: "" };
  }

  // ---------- Lo que comparten todas las pantallas ----------
  function leer() {
    let x = null; try { x = JSON.parse(localStorage.getItem(K)); } catch (e) {}
    x = x && x.st ? x : memoria; if (!x) { x = crear(); escribir(x); } return copia(x);
  }
  function escribir(x) { memoria = copia(x); try { localStorage.setItem(K, JSON.stringify(x)); } catch (e) { try { x.minis = {}; localStorage.setItem(K, JSON.stringify(x)); } catch (z) {} } }
  function guardar(st, minis, ultima) { const x = leer(); escribir({ st, minis: Object.assign(x.minis, minis || {}), ultima: ultima || x.ultima }); }
  /** Un cambio hecho fuera de la pantalla de alquiler: la firma del cliente. */
  function hacer(o, minis) {
    const x = leer(), R = window.AlquilerReglas, r = R.aplicar(x.st, Object.assign({ opId: "w" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), hoy: R.dia(new Date()), hecho: new Date().toISOString(), por: "Cliente" }, o));
    if (!r.error) guardar(x.st, minis, r.nueva); return r;
  }
  /** Avisa cuando otra pantalla ha cambiado algo. Si es una reserva nueva, dice cuál. */
  function alCambiar(fn) {
    let vista = leer().ultima; window.addEventListener("storage", e => { if (e.key !== K) return; memoria = null; const u = leer().ultima, nueva = u && u !== vista ? u : ""; vista = u; fn(nueva); });
  }
  function reiniciar() { memoria = null; try { localStorage.removeItem(K); } catch (e) {} leer(); }
  const persona = () => PERSONAS[(/[?&]como=([a-z]+)/.exec(location.search) || [])[1]] || null;
  // Bike Philosophy no tiene reservas ni citas por internet: aquí no se enseña nada de eso.
  window.BPDemo = { SITIOS, PERSONAS, equipo: ["Paula", "Laura", "Nuria", "Sergio"], leer, guardar, hacer, alCambiar, reiniciar, persona };

  // ---------- Franja para pasar de una pantalla a otra ----------
  if (window.top !== window || window.BIKEPHY_DEMO) return;
  const L = [["bikephy.html", "Guía"], ["bikephy-directo.html", "En directo"], ["alquiler.html?demo=bikephy", "Alquiler"], ["tienda.html?demo=bikephy", "Taller"], ["jornada.html?demo=bikephy&como=laura", "Trabajador"], ["panel.html?demo=bikephy", "Administración"]];
  document.addEventListener("DOMContentLoaded", () => {
    const f = document.createElement("nav"), aqui = location.pathname.split("/").pop(); f.className = "bp-franja"; f.setAttribute("aria-label", "Demostración de Bike Philosophy");
    f.innerHTML = "<span>Demostración con datos inventados</span>" + L.map(x => `<a href="${x[0]}"${x[0].split("?")[0] === aqui ? ' aria-current="page"' : ""}>${x[1]}</a>`).join("");
    const e = document.createElement("style"); e.textContent = ".bp-franja{position:sticky;top:0;z-index:40;display:flex;gap:2px;align-items:center;overflow-x:auto;background:#DDD6FB;color:#1B1530;padding:0 14px;font-size:14px;white-space:nowrap;border-bottom:1px solid #c3b8f5}.bp-franja span{font-weight:700;margin-right:10px}.bp-franja a{color:#1B1530;text-decoration:none;padding:0 10px;min-height:40px;display:inline-flex;align-items:center;font-weight:600}.bp-franja a:hover{text-decoration:underline}.bp-franja a[aria-current]{background:#5B3DF5;color:#fff}@media(max-width:760px){.bp-franja span{display:none}}";
    document.head.appendChild(e); document.body.prepend(f); const m = () => document.documentElement.style.setProperty("--franja", f.offsetHeight + "px"); m(); addEventListener("resize", m);
  });
})();
