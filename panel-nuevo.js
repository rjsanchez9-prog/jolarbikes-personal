/* Diseño nuevo del panel: la marca que se desliza por el menú, la entrada de las pantallas y las gráficas de la tienda.
   Solo se carga cuando panel.html enciende DISENO_NUEVO (en todas partes desde el 26/12/2026). No llama al servidor por su cuenta
   más que para el mismo resumen de la tienda que ya usa «Hoy». */
(function () {
  "use strict";
  const P = window.Portal, A = window.PanelAdmin; if (!P || !A) return;
  const el = P.el, U = A.ui, F = A.fechas, S = A.S, raiz = document.documentElement;
  const QUIETO = window.matchMedia("(prefers-reduced-motion: reduce)");
  const eur = (c, corto) => (Number(c || 0) / 100).toLocaleString("es-ES", { style: "currency", currency: "EUR", useGrouping: "always", minimumFractionDigits: corto || c % 100 === 0 ? 0 : 2, maximumFractionDigits: corto ? 0 : 2 });
  const plural = (n, uno, varios) => n + " " + (n === 1 ? uno : varios);
  const mayus = t => t.replace(/^./, x => x.toUpperCase());
  // Un color fijo por paso, comprobados para que se distingan también con daltonismo. El nombre va siempre al lado.
  const PASOS = [["Entrada", "#5B3DF5"], ["En marcha", "#E0592F"], ["Espera pieza", "#1B87C9"], ["Lista", "#C79000"]];
  let cuantos = 6, animar = true;

  // ---------- Menú ----------
  const menu = document.getElementById("menu"), marca = el("i", { class: "pn-marca", "aria-hidden": "true" });
  menu.insertBefore(marca, menu.firstChild);
  function colocar() {
    const a = menu.querySelector("a[data-vista].activa"), ver = !!(a && a.offsetWidth);
    menu.classList.toggle("con-marca", ver); marca.style.display = ver ? "" : "none"; if (!ver) return;
    marca.style.width = a.offsetWidth + "px"; marca.style.height = a.offsetHeight + "px";
    marca.style.transform = "translate(" + a.offsetLeft + "px," + a.offsetTop + "px)";
  }
  // Cambia de sitio al elegir apartado y también cuando el menú crece (se abre Contabilidad o aparece Tienda).
  new MutationObserver(colocar).observe(menu, { subtree: true, attributes: true, attributeFilter: ["class"] });
  new ResizeObserver(colocar).observe(menu);
  let vista = "", reloj = 0;
  function entrar() {
    const v = location.hash.split("/")[0]; if (v === vista) return; vista = v;
    raiz.classList.add("pn-entra"); clearTimeout(reloj); reloj = setTimeout(() => raiz.classList.remove("pn-entra"), 1100);
  }
  window.addEventListener("hashchange", entrar); entrar();

  // ---------- Piezas ----------
  function contar(nodo, fin, escribe) {
    nodo.textContent = escribe(fin); if (!animar || QUIETO.matches || document.hidden || !fin) return;
    const t0 = performance.now(), paso = t => { const k = Math.min(1, Math.max(0, (t - t0) / 700)); nodo.textContent = escribe(k === 1 ? fin : Math.round(fin * (1 - Math.pow(1 - k, 3)))); if (k < 1) requestAnimationFrame(paso); };
    requestAnimationFrame(paso); setTimeout(() => { nodo.textContent = escribe(fin); }, 800);
  }
  function barras(r) {
    const c = el("section", { class: "tarjeta", "aria-label": "Cobrado por meses" });
    function dibujar(nace) {
      const l = r.meses.slice(-cuantos), tope = Math.max.apply(null, l.map(x => x[1])), total = l.reduce((s, x) => s + x[1], 0);
      const corto = x => mayus(F.mesTexto(x[0]).slice(0, 3));
      c.innerHTML = ""; c.classList.toggle("pn-nace", !!nace);
      const seg = el("div", { class: "pn-seg", role: "group", "aria-label": "Cuántos meses" }, [3, 6, 8].map(n => el("button", { type: "button", "aria-pressed": String(n === cuantos), text: n + " meses", onclick: () => { cuantos = n; dibujar(true); c.querySelector("[aria-pressed=true]").focus(); } })));
      c.appendChild(el("div", { class: "cab-tarjeta" }, [el("div", {}, [el("h2", { text: "Cobrado en la tienda" }), el("span", { class: "peq", text: eur(total) + " en " + cuantos + " meses. " + mayus(F.mesTexto(l[l.length - 1][0]).split(" ")[0]) + ", hasta hoy." })]), seg]));
      if (tope <= 0) { c.appendChild(el("p", { class: "peq", text: "Todavía no hay cobros apuntados en estos meses." })); return; }
      c.appendChild(el("ul", { class: "pn-barras" }, l.map((x, i) => el("li", { tabindex: "0", style: "--n:" + i, "aria-label": F.mesTexto(x[0]) + ": " + eur(x[1]), class: i === l.length - 1 ? "ahora fija" : x[1] === tope ? "fija" : "" }, [el("b", { text: eur(x[1], true) }), el("i", { style: "height:" + Math.max(0, x[1] / tope * 84) + "%" })]))));
      c.appendChild(el("div", { class: "pn-meses", "aria-hidden": "true" }, l.map(x => el("span", { text: corto(x) }))));
    }
    dibujar(true); return c;
  }
  function rueda(r) {
    const n = {}; r.taller.pasos.forEach(x => { n[x[0]] = x[1]; });
    const lista = PASOS.map(p => [p[0], p[1], n[p[0]] || 0]), vuelta = 2 * Math.PI * 52, total = r.taller.bicis || 0; let va = 0;
    const arcos = lista.map(x => { const largo = total ? x[2] / total * vuelta : 0, hueco = x[2] === total ? 0 : 3, s = x[2] ? '<circle cx="65" cy="65" r="52" stroke="' + x[1] + '" stroke-dasharray="' + Math.max(0, largo - hueco) + " " + vuelta + '" stroke-dashoffset="' + -va + '"/>' : ""; va += largo; return s; }).join("");
    const g = el("div", { class: "pn-rueda" }); g.innerHTML = '<svg viewBox="0 0 130 130" aria-hidden="true">' + (arcos || '<circle cx="65" cy="65" r="52" stroke="rgba(27,21,48,.1)"/>') + "</svg>";
    g.appendChild(el("div", {}, [el("strong", { text: String(total) }), el("span", { class: "peq", text: total === 1 ? "bici" : "bicis" })]));
    return el("section", { class: "tarjeta", "aria-label": "Bicis en el taller" }, [el("h2", { text: "Bicis en el taller" }), g, el("ul", { class: "pn-leyenda" }, lista.map(x => el("li", {}, [el("i", { style: "background:" + x[1] }), el("span", { text: x[0] }), el("strong", { text: String(x[2]) })])))]);
  }
  /** Las dos gráficas. Con un servidor anterior, que no da los meses, no se pinta nada. */
  function graficas(c, r) { if (r && Array.isArray(r.meses) && r.meses.length) c.appendChild(el("div", { class: "pn-dos pn-nace" }, [barras(r), rueda(r)])); }
  function dato(icono, valor, escribe, etiqueta, detalle, destino) {
    const cifra = el("div", { class: "cifra" }); contar(cifra, valor, escribe);
    return el("a", { class: "kpi-tarjeta", href: "#" + destino }, [U.circulo(icono), cifra, el("div", { class: "etiqueta", text: etiqueta }), el("span", { class: "peq", text: detalle })]);
  }

  // ---------- Arriba en «Hoy» ----------
  let ultimo = null; // al resolver algo se repinta «Hoy»: se deja a la vista lo que había y no se vuelve a animar
  async function resumenHoy(cont, recargando) {
    const c = el("div", { "aria-label": "Resumen de la tienda", role: "region" }); cont.appendChild(c);
    const antes = recargando ? ultimo : null;
    if (antes) pintarResumen(c, antes, false); else U.cargandoEn(c, "Leyendo la tienda");
    let r; try { r = await window.PanelTienda.resumen(); } catch (e) { if (!antes) c.remove(); return; } // el fallo ya lo cuenta la lista de «Pendiente»
    ultimo = r; if (c.isConnected) pintarResumen(c, r, !antes);
  }
  function pintarResumen(c, r, nace) {
    const g = (S.presencia && S.presencia.personas) || null, num = String;
    c.innerHTML = ""; animar = nace; graficas(c, r);
    c.appendChild(el("div", { class: "pn-cuatro pn-nace" }, [
      dato("check", r.taller.listas, num, r.taller.listas === 1 ? "Bici lista" : "Bicis listas", "para recoger", "tienda"),
      dato("euro", r.porCobrar.total, eur, "Os deben", r.porCobrar.vencido ? eur(r.porCobrar.vencido) + " con retraso" : "nada con retraso", "tienda"),
      dato("documentos", r.presus.suma, eur, "En presupuestos", r.presus.abiertos + " sin respuesta", "tienda"),
      g ? dato("personas", g.filter(x => x.grupo === "TRABAJANDO").length, num, "Trabajando ahora", "de " + plural(g.length, "persona", "personas"), "hoy/equipo") : dato("aviso", r.urgentes.n, num, "Asuntos atrasados", "en la tienda", "tienda")]));
    if (!nace) c.querySelectorAll(".pn-nace").forEach(x => x.classList.remove("pn-nace"));
  }

  window.PanelNuevo = { graficas, resumenHoy };
})();
