/* Artículos de la caja para elegir piezas en una reparación, un presupuesto, una venta o un pedido.
   La lista llega del servidor de Zuuma, que la recibe de la caja: nombre, referencia, código, precio y cuántos quedan sin apartar. Nunca costes.
   Vive solo en memoria. Si la caja no está conectada o esto falla, se sigue escribiendo a mano como siempre. */
(function () {
  "use strict";
  const R = window.TiendaReglas, P = window.Portal, D = window.TiendaDatos, CADA = 2 * 60000;
  let rev = "", bloques = {}, por = {}, lista = [], sesion = "", bien = 0, espera = 0, yendo = null;
  const vacia = () => { rev = ""; bloques = {}; por = {}; lista = []; bien = 0; };
  function monta() {
    por = {}; lista = [];
    Object.keys(bloques).forEach(b => bloques[b].forEach(a => { const x = { id: "caja-" + a[0], ref: a[1], n: a[2], cod: String(a[3] || "").toLowerCase().split(" ").filter(Boolean), p: a[4], libres: a[5], min: a[6] }; x.t = R.normal([x.ref, x.n].join(" ")); x.r = R.normal(x.ref); por[x.id] = x; lista.push(x); }));
  }
  /** Trae lo que haya cambiado. Nunca lanza: si no se puede, se queda lo que hubiera. */
  function carga(ya) {
    if (D.DEMO) return Promise.resolve();
    const s = D.sesionNotas; if (s !== sesion) { sesion = s; vacia(); espera = 0; } if (!s || !D.dentro) return Promise.resolve();
    if (yendo) return yendo; if (Date.now() < espera || (!ya && Date.now() - bien < CADA) || Date.now() - bien < 15000) return Promise.resolve();
    yendo = P.api("tiendaPiezas", { sesion: s, desde: rev }).then(r => {
      if (s !== D.sesionNotas) return; if (!r.activo) { vacia(); espera = Date.now() + 5 * 60000; return; }
      if (r.entero) bloques = {}; Object.keys(r.bloques || {}).forEach(b => { if (r.bloques[b].length) bloques[b] = r.bloques[b]; else delete bloques[b]; });
      if (r.entero || Object.keys(r.bloques || {}).length) monta(); rev = r.rev; bien = Date.now();
    }).catch(() => { espera = Date.now() + 60000; }).then(() => { yendo = null; });
    return yendo;
  }
  /** Por nombre, referencia o código de barras. Primero lo que coincide del todo y después lo que queda en la tienda. */
  function busca(q, max) {
    const n = R.normal(q), c = String(q).trim().toLowerCase(), pal = n.split(" ").filter(Boolean); if (!pal.length) return [];
    const pes = x => x.r === n || x.cod.includes(c) ? 0 : x.libres > 0 ? (x.t.startsWith(n) || x.r.startsWith(n) ? 1 : 2) : 3;
    return lista.filter(x => x.cod.includes(c) || pal.every(p => x.t.includes(p))).map(x => [pes(x), x]).sort((a, b) => a[0] - b[0] || a[1].n.localeCompare(b[1].n, "es")).slice(0, max || 8).map(y => y[1]);
  }
  /** Lo que ha leído el lector de códigos o una referencia escrita entera, si es de un solo artículo. */
  function exacta(q) { const c = String(q).trim().toLowerCase(), n = R.normal(q), l = c ? lista.filter(x => x.cod.includes(c) || (n && x.r === n)) : []; return l.length === 1 ? l[0] : null; }
  /** Cuántas quedan, en palabras. tono: "" bien, "poco" o "no". */
  function quedan(x) { return x.libres <= 0 ? { tono: "no", t: "No queda" } : x.libres <= x.min ? { tono: "poco", t: x.libres === 1 ? "Queda 1" : "Quedan pocas: " + x.libres } : { tono: "", t: x.libres === 1 ? "Queda 1" : "Quedan " + x.libres }; }
  /** Cómo se queda el artículo con lo apuntado en la ficha. nuevas: unidades que la caja todavía no ha apartado para ella. */
  function aviso(id, nuevas) {
    const x = por[id]; if (!x || nuevas <= 0) return null; const q = x.libres - nuevas;
    return q < 0 ? { tono: "no", t: (x.libres > 0 ? "En la caja solo " + (x.libres === 1 ? "queda 1" : "quedan " + x.libres) : "No queda según la caja") + ". Si la tienes en la mano, apúntala igual: se avisa para revisar el stock." } : q === 0 ? { tono: "poco", t: "Con esto no queda ninguna más" } : q <= x.min ? { tono: "poco", t: q === 1 ? "Quedará 1" : "Quedarán pocas: " + q } : null;
  }
  if (D.DEMO && /[?&]piezas=1/.test(location.search)) { // artículos inventados, para enseñarlo
    bloques = { 0: [[1, "CAD-11", "Cadena 11 velocidades", "8400000000011", 2990, 6, 2], [2, "CAD-12", "Cadena 12 velocidades", "8400000000012", 4490, 2, 2], [3, "PAS-01", "Pastillas de freno orgánicas", "8400000000013", 1490, 14, 4], [4, "PAS-02", "Pastillas de freno metálicas", "8400000000014", 1890, 0, 4], [5, "CUB-29", "Cubierta de montaña 29 (2.40)", "8400000000015", 4995, 3, 3], [6, "CAM-29", "Cámara 29 válvula fina", "8400000000016", 695, 25, 10], [7, "CAM-700", "Cámara 700 válvula fina", "8400000000017", 650, 1, 10], [8, "CAS-12", "Cassette 12 velocidades 10-51", "8400000000018", 9990, 1, 1], [9, "LIQ-01", "Líquido tubeless 250 ml", "8400000000019", 1250, 8, 3], [10, "PUN-01", "Puños de silicona (Negro)", "8400000000020", 1990, 5, 2]] }; monta();
  }
  window.TiendaPiezas = { carga, busca, exacta, quedan, aviso, hay: () => lista.length > 0, de: id => por[id] || null, /** Si hace rato que no llega nada, la hora de lo último. */ get vieja() { return !D.DEMO && lista.length && Date.now() - bien > 10 * 60000 ? new Date(bien).toLocaleTimeString("es-ES", { hour: "2-digit", minute: "2-digit" }) : ""; } };
  if (!D.DEMO) { setInterval(() => { if (!document.hidden) carga(); }, 20000); setTimeout(carga, 3000); }
})();
