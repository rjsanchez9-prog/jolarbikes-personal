/* Pantalla «Hoy» única: quién está y una sola lista con lo pendiente de personal y de contabilidad.
   Sustituye a Inicio y a Hoy cuando PanelAdmin.HOY_UNICO es verdadero (siempre, salvo con ?hoy=0).
   No resuelve nada por su cuenta: usa las mismas acciones y pantallas del panel. */
(function () {
  "use strict";
  const P = window.Portal; if (!P) return;
  const el = P.el, A = window.PanelAdmin;
  if (!A || !A.HOY_UNICO) return;
  const U = A.ui, D = A.datos, F = A.fechas, S = A.S;
  let turno = 0, sub = "";
  const eur = n => (Number(n) || 0).toLocaleString("es-ES", { style: "currency", currency: "EUR" });
  const plural = (n, uno, varios) => n + " " + (n === 1 ? uno : varios);
  const conta = () => D.tiene("CONTABILIDAD") && D.global() && window.PanelContabilidad;
  // Con la hora local: el servidor manda las fechas en hora universal y el día 1 podría caer en el trimestre anterior.
  const trimestre = f => { const d = new Date(f); return f && !isNaN(d.getTime()) ? d.getFullYear() + "-T" + (Math.floor(d.getMonth() / 3) + 1) : ""; };
  const conTienda = () => window.PanelTienda && window.PanelTienda.activa();
  const nombres = l => { const u = l.filter((x, i) => x && l.indexOf(x) === i); return u.length > 3 ? u.slice(0, 3).join(", ") + " y " + (u.length - 3) + " más" : u.join(", ").replace(/, ([^,]*)$/, " y $1"); };

  function pintar(cont, recargando, params) {
    if (!recargando) sub = (params && params[0]) || "";
    if (sub === "equipo" && D.tiene("FICHAJE")) { turno++; A.pintarEquipo(cont); return; }
    clearInterval(S.timerHoy);
    cont.innerHTML = "";
    cont.appendChild(U.cabecera("Hoy", F.diaLargo(F.hoyK()).replace(/^./, x => x.toUpperCase()), [
      D.tiene("FICHAJE") ? U.boton("Añadir fichaje", "blanco medio", () => A.acciones.abrirFichajeManual(null, refrescar), "reloj-mas") : null,
      D.tiene("AUSENCIAS") ? U.boton("Registrar ausencia", "blanco medio", () => A.acciones.abrirAusenciaNueva(null, refrescar), "ausencias") : null,
      conta() ? U.boton("Nueva factura", "blanco medio", () => A.ir("contabilidad", "recibidas/nueva"), "factura") : null].filter(Boolean)));
    if (window.PanelNuevo && conTienda()) window.PanelNuevo.resumenHoy(cont, recargando);
    const quien = el("section", { class: "tarjeta hoy-quien", "aria-label": "Quién está" }), lista = el("section", { class: "tarjeta", "aria-label": "Pendiente" });
    if (D.tiene("FICHAJE") || D.tiene("AUSENCIAS")) { cont.appendChild(quien); pintarQuien(quien); }
    cont.appendChild(lista);
    cargarLista(lista);
    if (D.tiene("FICHAJE")) S.timerHoy = setInterval(async () => {
      if (document.hidden || S.vista !== "hoy" || sub) return;
      try { S.presencia = await A.api("adminPresencia", D.filtros()); if (quien.isConnected) pintarQuien(quien); } catch (e) {}
    }, 60000);
    async function refrescar() { if (quien.isConnected) pintarQuien(quien); await cargarLista(lista); }
  }

  // ---------- Quién está ----------
  function pintarQuien(c) {
    c.innerHTML = "";
    c.appendChild(el("div", { class: "cab-tarjeta" }, [el("h2", { text: "Quién está" }), D.tiene("FICHAJE") ? el("a", { class: "enlace-ver", href: "#hoy/equipo", text: "Ver el detalle" }) : null].filter(Boolean)));
    const r = S.presencia;
    if (!r) { c.appendChild(el("p", { class: "peq", text: "No se ha podido leer quién está. Pulsa Actualizar para volver a intentarlo." })); return; }
    const ul = el("ul", { class: "hoy-grupos" });
    ["NO_HA_LLEGADO", "TRABAJANDO", "EN_PAUSA", "PENDIENTE", "AUSENTE", "TERMINADO", "LIBRE"].forEach(g => {
      const l = r.personas.filter(x => x.grupo === g); if (!l.length) return;
      ul.appendChild(el("li", {}, [U.chip(A.GRUPOS[g][0] + " · " + l.length, A.GRUPOS[g][1]), el("span", { text: l.map(x => x.nombre + (x.ausencia ? " (" + x.ausencia.toLowerCase() + ")" : "")).join(", ") })]));
    });
    c.appendChild(ul.children.length ? ul : el("p", { class: "peq", text: "No hay personas en esta selección." }));
  }

  // ---------- La lista ----------
  function agrupar(items) {
    const firmas = items.filter(i => i.tipo === "firma"), inc = items.filter(i => i.tipo === "incidencia");
    const resto = items.filter(i => i.tipo !== "firma" && i.tipo !== "incidencia");
    if (firmas.length) {
      const n = firmas.reduce((s, i) => s + i.docs, 0), firmante = String(S.empresa.firmanteNombre || "la persona firmante").split(" ")[0];
      const mia = !S.empresa.firmanteEmail || String(S.email).toLowerCase() === S.empresa.firmanteEmail;
      resto.push({ p: mia ? 1 : 2, fecha: firmas[0].fecha, icono: "firmar", clase: mia ? "error" : "neutro", quien: plural(n, "documento espera", "documentos esperan") + " la firma de la empresa", que: "De " + nombres(firmas.map(i => i.quien)) + "." + (mia ? "" : " Lo firma " + firmante + "."),
        acciones: [U.boton(mia ? "Firmar" : "Ver", mia ? "mini" : "mini secundario", () => A.ir("documentos", "firma"), mia ? "firmar" : "ver")] });
    }
    if (inc.length === 1) resto.push(inc[0]);
    else if (inc.length) resto.push({ p: 2, fecha: inc.map(i => i.fecha).sort()[0], icono: "aviso", clase: "aviso", quien: inc.length + " avisos de jornada por revisar", que: "De " + nombres(inc.map(i => i.quien)) + ".", acciones: [U.boton("Revisar", "mini secundario", () => A.ir("jornada", "avisos"), "ver")] });
    return resto;
  }
  function deContabilidad(c) {
    const items = [], K = window.PanelContabilidad;
    const bloque = (filas, sec, icono, clase, uno, varios, texto, accion) => {
      if (!filas.length) return;
      const fechas = filas.map(f => String(f.fecha || "")).filter(Boolean).sort(), primero = trimestre(fechas[0]);
      items.push({ p: 2, fecha: fechas[0] || "", icono, clase, quien: plural(filas.length, uno, varios), que: texto, acciones: [U.boton(accion, "mini secundario", () => K.irA(sec, sec === "bandeja" ? "" : primero), "ver")] });
    };
    (c.plazos || []).filter(p => p.dias <= 30).slice(0, 1).forEach(p => items.push({ p: p.dias <= 7 ? 1 : 2, fecha: "", icono: "porcentaje", clase: p.dias <= 7 ? "error" : "azul", quien: p.dias <= 0 ? "Los impuestos vencen hoy" : "Impuestos: " + (p.dias === 1 ? "queda 1 día" : "quedan " + p.dias + " días"), que: "Modelos " + p.modelo + ", hasta el " + P.fechaCorta(p.hasta) + ". Los presenta la gestoría.", acciones: [U.boton("Ver", "mini secundario", () => K.irA("impuestos"), "ver")] }));
    bloque(c.bandeja, "bandeja", "bandeja", "aviso", "factura o documento por registrar", "facturas o documentos por registrar", "Han llegado por correo o los habéis subido.", "Registrar");
    bloque(c.banco, "banco", "banco", "azul", "movimiento del banco por revisar", "movimientos del banco por revisar", "Falta unirlos con su factura.", "Revisar");
    bloque(c.recibidas, "recibidas", "factura", "neutro", "factura por pagar", "facturas por pagar", "En total, " + eur(c.recibidas.reduce((s, f) => s + Number(f.total || 0), 0)) + ".", "Ver");
    return items;
  }
  async function cargarLista(c) {
    const yo = ++turno, fallos = [], vigente = () => yo === turno && c.isConnected;
    const despues = async () => { const q = c.parentNode && c.parentNode.querySelector(".hoy-quien"); if (q) pintarQuien(q); await cargarLista(c); };
    let personal = null, cuentas = conta() ? null : [], tienda = conTienda() ? null : [];
    const dibujar = () => {
      if (!vigente()) return;
      // Tras resolver algo, la lista anterior se queda atenuada (y sin poder pulsarse) hasta que llega la nueva.
      if (!personal && c.querySelector(".bandeja")) { c.inert = true; c.classList.add("poniendose"); return; }
      c.inert = false; c.classList.remove("poniendose");
      const items = agrupar(personal || []).concat(cuentas || [], tienda || []), cargando = !personal || !cuentas || !tienda;
      c.innerHTML = "";
      c.appendChild(el("div", { class: "cab-tarjeta" }, [el("h2", { text: "Pendiente" })]));
      [[1, "Primero"], [2, "Cuando puedas"]].forEach(g => {
        const l = items.filter(i => (i.p || 1) === g[0]).sort((a, b) => String(a.fecha) < String(b.fecha) ? -1 : 1); if (!l.length) return;
        c.appendChild(el("h3", { class: "hoy-orden", text: g[1] }));
        c.appendChild(el("ul", { class: "bandeja" }, l.map(U.itemBandeja)));
      });
      if (cargando) { const x = el("div"); U.cargandoEn(x, !personal ? "Buscando lo pendiente" : !cuentas ? "Mirando la contabilidad" : "Mirando la tienda"); c.appendChild(x); return; }
      if (fallos.length) c.appendChild(el("div", { class: "nota-cajon error" }, ["No se ha podido leer: " + fallos.join(", ") + ". Puede faltar algo en esta lista. ", U.boton("Reintentar", "mini blanco", () => cargarLista(c), "actualizar")]));
      else if (!items.length) c.appendChild(U.vacio("Todo al día. No hay nada pendiente."));
      S.totalHoy = items.length; A.pintarInsignias();
    };
    dibujar();
    await Promise.all([
      A.reunirPendientes(despues, fallos).catch(() => { fallos.push("lo pendiente de personal"); return []; }).then(l => { personal = l; dibujar(); }),
      cuentas ? null : window.PanelContabilidad.pendientesHoy().then(deContabilidad).catch(() => { fallos.push("la contabilidad"); return []; }).then(l => { cuentas = l; dibujar(); }),
      tienda ? null : window.PanelTienda.pendientesHoy().catch(() => { fallos.push("la tienda"); return []; }).then(l => { tienda = l; dibujar(); })
    ]);
  }

  A.registrarVista("hoy", pintar);
})();
