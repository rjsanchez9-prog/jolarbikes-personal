/* Dos tiendas a la vez: lo que hace una sale en la otra al momento. */
(function () {
  "use strict";
  const R = window.AlquilerReglas, B = window.BPDemo, $ = s => document.querySelector(s), hoy = R.dia(new Date()), P = Object.values(B.PERSONAS);
  const nombre = p => B.SITIOS.find(s => s.id === p.sitio).n, INI = { a: ["paula", "alquiler"], b: ["laura", "alquiler"] };
  let ve = {}, sin = {}, reloj = 0;
  const boton = (texto, si, fn) => { const b = document.createElement("button"); b.type = "button"; b.textContent = texto; b.setAttribute("aria-pressed", String(si)); b.onclick = fn; return b; };
  function botones() {
    Object.keys(ve).forEach(k => {
      const L = $("#" + k); L.querySelector(".quien").replaceChildren(...P.map(p => { const b = boton(nombre(p), p.id === ve[k][0], () => abre(k, p.id)); if (sin[p.id]) { const e = document.createElement("em"); e.textContent = sin[p.id]; b.append(e); b.setAttribute("aria-label", nombre(p) + ", " + sin[p.id] + " sin ver"); } return b; }));
      L.querySelector(".modo").replaceChildren(boton("Alquiler", ve[k][1] === "alquiler", () => abre(k, ve[k][0], "alquiler")), boton("Su portal", ve[k][1] === "jornada", () => abre(k, ve[k][0], "jornada")));
      const t = B.PERSONAS[ve[k][0]]; L.querySelector(".titulo").textContent = t.nombre + ", en " + nombre(t); $(`.cual [data-ve=${k}]`).textContent = nombre(t);
    });
  }
  function abre(k, quien, modo, hash) {
    ve[k] = [quien, modo || ve[k][1]]; if (!hash) sin[quien] = 0; botones();
    const i = document.createElement("iframe"); i.title = "Zuuma, " + B.PERSONAS[quien].nombre; i.src = ve[k][1] + ".html?demo=bikephy&como=" + quien + (hash || (ve[k][1] === "alquiler" ? "#hoy" : "")); $("#" + k + " iframe").replaceWith(i);
  }
  const mira = k => { $(".mesa").dataset.ve = k; document.querySelectorAll(".cual button").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.ve === k))); };
  const limpia = () => document.querySelectorAll(".avisos").forEach(a => a.replaceChildren());
  /** Una reserva hecha en otra tienda: le llega el aviso a quien lleva la tienda donde se recoge, como en su móvil. */
  function llega(id) {
    const st = B.leer().st, r = st.reservas[id], p = r && P.find(x => r.resp.includes(x.nombre)); if (!p || r.por === p.nombre) return;
    const de = Object.keys(ve).find(x => B.PERSONAS[ve[x][0]].nombre === r.por); let k = Object.keys(ve).find(x => ve[x][0] === p.id); if (!k) { k = de === "b" ? "a" : "b"; abre(k, p.id, "alquiler"); }
    sin[p.id] = (sin[p.id] || 0) + 1; botones();
    const b = document.createElement("button"), t = document.createElement("b"); b.type = "button"; b.className = "push"; t.textContent = "Aviso para " + p.nombre + ": reserva nueva";
    b.append(t, R.nombreBici(st, st.bicis[r.bici]) + ". " + (r.d === hoy ? "Hoy" : r.d === R.sumar(hoy, 1) ? "Mañana" : "El " + R.corto(r.d)) + ", se recoge en " + R.nombreSitio(st, r.sitio) + (r.vuelveEn !== r.sitio ? " y se devuelve en " + R.nombreSitio(st, r.vuelveEn) : "") + ". La ha apuntado " + r.por + ".");
    b.onclick = () => { limpia(); sin[p.id] = 0; abre(k, p.id, "alquiler", "#r/" + id); mira(k); }; limpia(); $("#" + k + " .avisos").append(b); clearTimeout(reloj); reloj = setTimeout(limpia, 12000); setTimeout(() => mira(k), 900);
  }
  function empieza() { limpia(); sin = {}; ve = { a: INI.a.slice(), b: INI.b.slice() }; mira("a"); abre("a", INI.a[0]); abre("b", INI.b[0]); }
  B.leer(); B.alCambiar(n => { if (n) llega(n); });
  document.querySelectorAll(".cual button").forEach(b => { b.onclick = () => mira(b.dataset.ve); });
  $("#nuevo").onclick = () => { B.reiniciar(); empieza(); }; empieza();
})();
