/* Vista «Tienda»: lo que administración vigila del gestor de tareas (dinero, atrasos, taller y accesos).
   Solo la ve un administrador general y solo si el servidor dice que la tienda está activa. */
(function () {
  "use strict";
  const P = window.Portal, A = window.PanelAdmin; if (!P || !A) return;
  const el = P.el, U = A.ui, D = A.datos, F = A.fechas, S = A.S, DEMO = /[?&]demo=/.test(location.search);
  const MEDIOS = { EFECTIVO: "Efectivo", TARJETA: "Tarjeta", BIZUM: "Bizum", TRANSFERENCIA: "Transferencia", FINANCIADO: "Financiado", OTRO: "Sin indicar" };
  const eur = c => (Number(c || 0) / 100).toLocaleString("es-ES", { style: "currency", currency: "EUR", useGrouping: "always" });
  const plural = (n, uno, varios) => n + " " + (n === 1 ? uno : varios);
  const lista = l => l.length < 2 ? l.join("") : l.slice(0, -1).join(", ") + " y " + l[l.length - 1];
  const haceDias = n => n <= 0 ? "hoy" : n === 1 ? "ayer" : "hace " + n + " días";
  const activa = () => D.global() && !!(S.login && S.login.tienda);
  let mes = "", turno = 0;

  /** Abre el gestor en otra pestaña, ya identificado con esta sesión. */
  function url(ruta) {
    const q = DEMO ? "?demo=1" : (P.consultaEnlace() ? P.consultaEnlace() + "&" : "?") + "panel=1";
    return "tienda.html" + q + "#" + (ruta || "hoy");
  }
  const abrir = ruta => window.open(url(ruta), "_blank");
  const enlace = (texto, ruta, clase) => el("a", { class: clase || "enlace-ver", href: url(ruta), target: "_blank", rel: "noopener", text: texto });
  const resumen = m => D.conCache("tienda|" + (m || ""), 60000, () => A.api("adminTiendaResumen", { mes: m || "" }, { timeoutMs: 90000 }));

  // ---------- Lo que sale en «Hoy» ----------
  async function pendientesHoy() {
    const r = await resumen(F.mesK()), out = [];
    const pon = (p, icono, clase, quien, que, boton, ruta) => out.push({ p, fecha: "", icono, clase, quien, que, acciones: [U.boton(boton, "mini secundario", () => ruta === "vista" ? A.ir("tienda") : abrir(ruta), "ver")] });
    (r.sinTaller || []).slice(0, 1).forEach(k => pon(1, "calendario", "error", "Nadie en el taller el " + F.diaLargo(k), "Están de vacaciones o ausentes los que llevan el taller y la agenda sigue abierta.", "Ver la agenda", "agenda"));
    if (r.urgentes.n) pon(1, "aviso", "error", "Tienda: " + plural(r.urgentes.n, "asunto atrasado", "asuntos atrasados"), "Lo más antiguo: " + r.urgentes.lista.slice(0, 2).map(x => (x.quien ? x.quien + ", " : "") + x.que).join("; ") + ".", "Ver", "vista");
    if (r.porCobrar.vencido) pon(2, "euro", "aviso", "Tienda: " + eur(r.porCobrar.vencido) + " por cobrar con retraso", "En total os deben " + eur(r.porCobrar.total) + ".", "Ver quién", "vista");
    if (r.revisar.length) pon(2, "euro", "aviso", plural(r.revisar.length, "cobro de la tienda por revisar", "cobros de la tienda por revisar"), "Pueden estar repetidos o pasarse del importe.", "Ver", "vista");
    if (r.presus.tocan) pon(2, "documentos", "azul", plural(r.presus.tocan, "presupuesto espera", "presupuestos esperan") + " una llamada", "Hay " + eur(r.presus.suma) + " en presupuestos sin respuesta.", "Ver", "vista");
    return out;
  }

  // ---------- La vista ----------
  async function pintar(cont, recargando, params) {
    const yo = ++turno, sub = params && params[0] === "accesos" ? "accesos" : "resumen";
    cont.innerHTML = "";
    cont.appendChild(U.cabecera("Tienda", "Dinero, atrasos y taller, sacados del gestor de tareas.", [activa() ? el("a", { class: "btn medio", href: url(), target: "_blank", rel: "noopener", text: "Abrir el gestor de tareas" }) : null].filter(Boolean)));
    if (!activa()) { cont.appendChild(el("div", { class: "tarjeta" }, [el("p", { text: "Esta sección es para los administradores generales de las empresas que usan el gestor de tareas. Si acabas de activarlo, sal y vuelve a entrar." })])); return; }
    cont.appendChild(U.subpestanas([["resumen", "Resumen"], ["accesos", "Quién entra"]], sub, x => A.ir("tienda", x === "resumen" ? "" : x)));
    const caja = el("div"); cont.appendChild(caja); U.cargandoEn(caja, "Leyendo la tienda");
    try { if (sub === "accesos") await pintarAccesos(caja, () => yo === turno); else { const r = await resumen(mes || F.mesK()); if (yo === turno) pintarResumen(caja, r, () => pintar(cont, true, params)); } }
    catch (e) { if (yo !== turno) return; caja.innerHTML = ""; caja.appendChild(el("div", { class: "nota-cajon error" }, ["No se ha podido leer la tienda: " + e.message + " ", U.boton("Reintentar", "mini blanco", () => pintar(cont, true, params), "actualizar")])); }
  }
  const kpi = (cifra, etiqueta, detalle, color) => el("div", { class: "kpi-tarjeta", style: "--c:" + color }, [el("div", {}, [el("div", { class: "cifra", text: cifra }), el("div", { class: "etiqueta", text: etiqueta }), detalle ? el("span", { class: "peq", text: detalle }) : null])]);
  const tarjeta = (titulo, hijos, accion) => el("section", { class: "tarjeta", "aria-label": titulo }, [el("div", { class: "cab-tarjeta" }, [el("h2", { text: titulo }), accion || null])].concat(hijos));
  function tablaDe(cab, filas, vacio) {
    if (!filas.length) return el("p", { class: "peq", text: vacio });
    const t = U.tabla(cab); filas.forEach(f => t.tBodies[0].appendChild(U.fila(f))); return el("div", { class: "tabla-scroll" }, [t]);
  }

  function pintarResumen(c, r, repintar) {
    c.innerHTML = "";
    const medios = x => Object.keys(x.medios).filter(k => x.medios[k]).map(k => (MEDIOS[k] || k) + " " + eur(x.medios[k])).join(", ");
    c.appendChild(el("div", { class: "conta-kpis" }, [
      kpi(eur(r.cobradoHoy.total), "Cobrado hoy", plural(r.cobradoHoy.n, "movimiento", "movimientos"), "var(--ok)"),
      kpi(eur(r.cobradoMes.total), "Cobrado en " + F.mesTexto(r.mes).split(" ")[0], plural(r.cobradoMes.n, "movimiento", "movimientos"), "var(--ok)"),
      kpi(eur(r.porCobrar.total), "Os deben", r.porCobrar.vencido ? eur(r.porCobrar.vencido) + " con retraso" : "Nada con retraso", r.porCobrar.vencido ? "var(--error)" : "var(--gris)"),
      kpi(String(r.urgentes.n), "Asuntos atrasados", r.urgentes.n ? "Lista más abajo" : "Todo al día", r.urgentes.n ? "var(--error)" : "var(--gris)"),
      kpi(String(r.taller.bicis), "Bicis en el taller", plural(r.taller.listas, "lista para recoger", "listas para recoger"), "var(--gris)")]));
    if (window.PanelNuevo) window.PanelNuevo.graficas(c, r);
    if ((r.sinTaller || []).length) c.appendChild(el("div", { class: "nota-cajon error" }, ["Sin nadie en el taller y con la agenda abierta: " + lista(r.sinTaller.map(F.diaLargo)) + ". ", enlace("Abrir la agenda", "agenda")]));

    c.appendChild(tarjeta("Atrasado", [tablaDe(["De quién", "Qué", "Por qué", "Quién lo lleva", ""], r.urgentes.lista.map(x => [x.quien || "Sin cliente", x.que, x.motivo, x.lleva || "Nadie", el("td", {}, [enlace("Abrir", "f/" + x.ficha)])]), "Nada atrasado.")]));

    const maxDia = Math.max.apply(null, [1].concat(Object.keys(r.dias).map(k => r.dias[k])));
    c.appendChild(el("div", { class: "dos-columnas" }, [
      tarjeta("Cobros del mes", [
        tablaDe(["Cómo", { text: "Importe", class: "num" }], Object.keys(r.cobradoMes.medios).sort((a, b) => r.cobradoMes.medios[b] - r.cobradoMes.medios[a]).map(k => [MEDIOS[k] || k, { text: eur(r.cobradoMes.medios[k]), class: "num" }]), "Sin cobros este mes."),
        Object.keys(r.dias).length ? el("details", { class: "tienda-dias" }, [el("summary", { text: "Ver día a día" }), el("ul", {}, Object.keys(r.dias).sort().reverse().map(k => el("li", {}, [el("span", { text: F.diaLargo(k) }), el("span", { class: "barra", "aria-hidden": "true" }, [el("i", { style: "width:" + Math.max(0, Math.round(r.dias[k] / maxDia * 100)) + "%" })]), el("strong", { text: eur(r.dias[k]) })])))]) : null,
        el("p", { class: "peq", text: "Hoy: " + (medios(r.cobradoHoy) || "nada todavía") + ". Las devoluciones ya están restadas. Estos cobros no son facturas: la contabilidad va aparte." })].filter(Boolean),
      U.navMes(r.mes, m => { mes = m; repintar(); })),
      tarjeta("Quién debe", [tablaDe(["Cliente", "De qué", "Desde", { text: "Debe", class: "num" }], r.porCobrar.lista.slice(0, 12).map(x => [el("td", {}, [enlace(x.quien || "Sin nombre", "f/" + x.ficha)]), x.que, haceDias(x.dias), { text: eur(x.cent), class: "num" }]), "Nadie os debe nada."),
        r.porCobrar.n > 12 ? el("p", { class: "peq", text: "Y " + (r.porCobrar.n - 12) + " más. En el gestor, filtro «Cobros»." }) : null,
        r.aFavor.n || r.perdido.n ? el("p", { class: "peq", text: [r.aFavor.n ? "A favor de clientes: " + eur(r.aFavor.total) + "." : "", r.perdido.n ? "Dado por perdido: " + eur(r.perdido.total) + "." : ""].filter(Boolean).join(" ") }) : null].filter(Boolean))]));

    c.appendChild(el("div", { class: "dos-columnas" }, [
      tarjeta("Taller los próximos días", [tablaDe(["Día", "Citas", "Ocupado", "Falta"], r.carga.map(x => [F.diaLargo(x.dia), String(x.citas), x.cerradas >= x.horas ? "Cerrado" : el("td", {}, [el("span", { class: "tienda-carga", title: x.ocupadas + " de " + (x.horas - x.cerradas) + " medias horas" }, [el("i", { style: "width:" + Math.round(x.ocupadas / Math.max(1, x.horas - x.cerradas) * 100) + "%" })]), Math.round(x.ocupadas / Math.max(1, x.horas - x.cerradas) * 100) + " %"]), lista(x.falta || []) || "Nadie"]), "Sin días abiertos."),
        el("p", { class: "peq", text: r.taller.pasos.map(x => x[0] + ": " + x[1]).join(". ") + (r.taller.pasos.length ? "." : "") })], enlace("Agenda", "agenda")),
      tarjeta("Quién lleva qué", [tablaDe(["Persona", { text: "Abierto", class: "num" }, { text: "Le toca ya", class: "num" }, { text: "Atrasado", class: "num" }], r.personas.map(x => [x.nombre, { text: String(x.abiertas), class: "num" }, { text: String(x.tocan), class: "num" }, { text: String(x.urgentes), class: "num" }]), "Nadie tiene nada abierto."),
        r.sinDueno ? el("p", { class: "peq", text: plural(r.sinDueno, "asunto no lo lleva nadie", "asuntos no los lleva nadie") + ". El reparto se cambia en el gestor, tocando tu nombre arriba." }) : null,
        el("p", { class: "peq", text: "Si un área la llevan dos personas, el asunto cuenta en las dos." })].filter(Boolean))]));

    const p = r.presus;
    c.appendChild(tarjeta("Presupuestos", [el("p", { text: (p.abiertos ? plural(p.abiertos, "presupuesto sin respuesta", "presupuestos sin respuesta") + ", " + eur(p.suma) + "." : "Ningún presupuesto sin respuesta.") + (p.tocan ? " Toca llamar en " + p.tocan + "." : "") }),
      p.si || p.no || p.archivados ? el("p", { class: "peq", text: "Últimos 90 días: " + plural(p.si, "aceptado", "aceptados") + " (" + eur(p.sumaSi) + "), " + plural(p.no, "rechazado", "rechazados") + " y " + p.archivados + " sin respuesta." }) : null].filter(Boolean)));
    if (r.revisar.length) c.appendChild(tarjeta("Cobros por revisar", [tablaDe(["Cliente", "De qué", { text: "Cobrado", class: "num" }, ""], r.revisar.map(x => [x.quien || "Sin nombre", x.que, { text: eur(x.cent), class: "num" }, el("td", {}, [enlace("Abrir", "f/" + x.ficha)])]), "")]));
  }

  // ---------- Quién entra ----------
  async function pintarAccesos(c, vigente) {
    const r = await A.api("adminTiendaEquipo", {}); if (!vigente()) return;
    c.innerHTML = "";
    const otra = () => pintarAccesos(c, vigente).catch(e => P.aviso ? P.aviso(e.message) : alert(e.message));
    c.appendChild(tarjeta("Personas", [el("p", { class: "peq", text: "En los dispositivos de abajo entran con su correo y el PIN con el que fichan. En su propio móvil, desde su portal y solo mientras trabajan: con la entrada fichada en la tienda. En pausa o al salir se cierra. Los administradores generales entran siempre." }),
      tablaDe(["Persona", "Acceso", ""], r.personas.map(p => [p.nombre + (p.pin ? "" : " (todavía sin PIN)"), el("td", {}, [U.chip(p.activo ? "Entra" : "No entra", p.activo ? "ok" : "neutro")]), el("td", {}, [U.boton(p.activo ? "Quitar" : "Dar acceso", "mini secundario", b => A.llamar(b, "adminTiendaAcceso", { trabajadorId: p.id, activo: !p.activo }, otra))])]), "No hay nadie dado de alta.")]));
    const nombre = U.entrada("text", "", { placeholder: "Mostrador, móvil del taller…", maxlength: "80" });
    c.appendChild(tarjeta("Dispositivos", [tablaDe(["Dispositivo", "Último uso", "WhatsApp a clientes", ""], r.dispositivos.map(x => [x.nombre, x.uso ? P.fechaCorta(x.uso) : "Sin usar", el("td", {}, [x.whats ? U.chip("Manda los WhatsApp", "ok") : U.boton("Usar para WhatsApp", "mini secundario", b => A.llamar(b, "adminTiendaWhatsapp", { id: x.id }, otra))]), el("td", {}, [U.boton("Quitar", "mini secundario", b => { if (confirm("«" + x.nombre + "» dejará de poder entrar en la tienda." + (x.whats ? " Es el que manda los WhatsApp a los clientes: tendrás que elegir otro." : "") + " ¿Lo quitas?")) A.llamar(b, "adminTiendaQuitarDispositivo", { id: x.id }, otra); })])]), "Todavía no hay ninguno. Hasta que autorices uno, solo entran los administradores."),
      U.campo("Autorizar otro", nombre), U.boton("Autorizar", "medio", b => A.llamar(b, "adminTiendaDispositivo", { nombre: nombre.value }, async x => {
        await otra(); const t = el("textarea", { rows: "3", readonly: "readonly", "aria-label": "Enlace de activación" }); t.value = x.url;
        c.insertBefore(tarjeta("Enlace de activación", [el("p", { text: "Ábrelo una sola vez en ese dispositivo. No se vuelve a enseñar y vale como llave: no lo compartas con nadie más." }), t]), c.firstChild); t.focus(); t.select();
      }), "mas")]));
  }

  A.registrarVista("tienda", pintar);
  A.ganchos.trasEntrar.unshift(() => { const m = document.getElementById("menu-tienda"); if (m) m.classList.toggle("oculto", !activa()); });
  window.PanelTienda = { activa, pendientesHoy, resumen: () => resumen(F.mesK()) };
})();
