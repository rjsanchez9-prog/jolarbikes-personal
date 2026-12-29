/* Vista «Tienda»: lo que administración vigila del gestor de tareas (dinero, atrasos, taller y accesos).
   Solo la ve un administrador general y solo si el servidor dice que la tienda está activa. */
(function () {
  "use strict";
  const P = window.Portal, A = window.PanelAdmin; if (!P || !A) return;
  const el = P.el, U = A.ui, D = A.datos, F = A.fechas, S = A.S, DEMO = (/[?&]demo=([a-z0-9]+)/.exec(location.search) || [])[1] || "";
  const MEDIOS = { EFECTIVO: "Efectivo", TARJETA: "Tarjeta", BIZUM: "Bizum", TRANSFERENCIA: "Transferencia", FINANCIADO: "Financiado", OTRO: "Sin indicar" };
  const eur = c => (Number(c || 0) / 100).toLocaleString("es-ES", { style: "currency", currency: "EUR", useGrouping: "always" });
  const plural = (n, uno, varios) => n + " " + (n === 1 ? uno : varios);
  const lista = l => l.length < 2 ? l.join("") : l.slice(0, -1).join(", ") + " y " + l[l.length - 1];
  const haceDias = n => n <= 0 ? "hoy" : n === 1 ? "ayer" : "hace " + n + " días";
  const activa = () => D.global() && !!(S.login && S.login.tienda);
  let mes = "", turno = 0;

  /** Abre el gestor en otra pestaña, ya identificado con esta sesión. */
  function url(ruta) {
    const q = DEMO ? "?demo=" + DEMO : (P.consultaEnlace() ? P.consultaEnlace() + "&" : "?") + "panel=1";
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
    cont.appendChild(U.cabecera("Tienda", "Dinero, atrasos y taller, sacados del gestor de tareas.", [activa() ? el("a", { class: "btn medio", href: url(), target: "_blank", rel: "noopener", text: "Abrir el gestor de tareas" }) : null, activa() && (S.login.alquiler || DEMO) ? el("a", { class: "btn medio secundario", href: url("hoy").replace("tienda.html", "alquiler.html"), target: "_blank", rel: "noopener", text: "Alquiler de bicis" }) : null].filter(Boolean)));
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
    // Lo que se mide para el reto del mes. Lo calcula el servidor (desde la 2.27.0).
    if ((r.retos || []).length) {
      const R0 = r.retos.filter(x => x.mes === r.retos.reduce((a, y) => y.mes > a ? y.mes : a, "") || x.n || x.sinSaber || x.debe || x.si || x.no).sort((a, b) => b.mes.localeCompare(a.mes)), u = R0[0], sin = R0.reduce((a, x) => a + x.sinSaber, 0), num = t => ({ text: t, class: "num" });
      c.appendChild(tarjeta("Cómo va el taller, mes a mes", [
        tablaDe(["Mes", num("Mano de obra"), num("Reparaciones"), num("Os debían"), num("Presupuestos aceptados"), num("En fecha")], R0.map(x => [F.mesTexto(x.mes) + (x === u ? ", hasta hoy" : ""), num(eur(x.mano)), num(String(x.n + x.sinSaber)), num(eur(x.debe)), num(x.pct === null ? "Sin datos" : x.pct + " % (" + x.si + " de " + (x.enviados === undefined ? x.si + x.no : x.enviados) + ")"), num(x.puntual === null ? "Sin datos" : x.puntual + " %")]), ""),
        el("p", { class: "peq", text: "Mano de obra con IVA, sin piezas, de reparaciones entregadas y cobradas enteras ese mes. «Os debían» es a fin de mes e incluye lo dado por perdido." + (sin ? " Hay " + plural(sin, "reparación que solo tiene", "reparaciones que solo tienen") + " el total, sin los trabajos: no " + (sin === 1 ? "suma" : "suman") + " en mano de obra." : "") }),
        el("p", { class: "peq", text: !u.meta ? "Este mes no hay reto. Se pone en el gestor de tareas, en Ajustes." : "Reto: " + eur(u.meta) + " al mes" + (u.premio ? ", " + eur(u.premio) + " para cada persona" : "") + ", " + u.presu + " % de presupuestos aceptados con un mínimo de " + u.min + " enviados" + (u.varia ? " y " + u.varia.meta + " reseñas nuevas en Google (van " + Math.max(0, u.resenas || 0) + ")" : "") + ". " + (u.ver ? "Lo ve todo el equipo." : "De momento solo lo ve administración.") })], enlace("Abrir el gestor", "hoy")));
    }
    // Desde la 2.29.0: lo que se tarda de verdad en cada trabajo.
    if (r.tiempos) {
      const T = r.tiempos, dur = m => m < 60 ? m + " min" : Math.floor(m / 60) + " h" + (m % 60 ? " " + m % 60 + " min" : ""), num = t => ({ text: t, class: "num" });
      c.appendChild(tarjeta("Lo que se tarda en cada trabajo", [
        T.n ? el("p", { text: "De media, la hora de taller sale a " + eur(T.hora) + " con IVA, en " + plural(T.n, "reparación medida", "reparaciones medidas") + "." }) : null,
        tablaDe(["Trabajo", num("Veces"), num("Previsto"), num("De verdad"), num("Sale la hora a")], T.lista.map(x => [x.n + (x.veces < 3 ? " (pocos datos)" : ""), num(String(x.veces)), num(x.prev ? dur(x.prev) : "Sin tiempo"), num(dur(x.real)), num(x.hora === null ? "Sin datos" : eur(x.hora))]), "Todavía no hay tiempos. Salen solos cuando en el taller se pulsa «Empezar» y «Parar» en cada bici."),
        el("p", { class: "peq", text: "Último año, en reparaciones terminadas, de lo que menos deja por hora a lo que más. Mano de obra sin piezas. Si una bici lleva varios trabajos, su tiempo se reparte según lo previsto. No se guarda quién hizo cada una." + (T.revisar ? " Hay " + plural(T.revisar, "reparación que se quedó", "reparaciones que se quedaron") + " con el tiempo en marcha: no cuentan hasta que se corrijan en su ficha." : "") })].filter(Boolean), enlace("Abrir el tablero", "tablero")));
    }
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
    c.appendChild(tarjetaCarga());
  }

  // ---------- Traer los clientes y el historial de otro programa ----------
  /** El archivo se lee aquí y se manda por partes. Repetirlo no duplica nada: lo que ya está se salta. */
  function tarjetaCarga() {
    const salida = el("div", { "aria-live": "polite" }), arch = el("input", { type: "file", accept: ".json,application/json", "aria-label": "Archivo de carga" }); let datos = null;
    const partes = () => { const l = []; ["clientes", "fichas"].forEach(t => { for (let i = 0; i < datos[t].length; i += 200) l.push({ [t]: datos[t].slice(i, i + 200) }); }); return l; };
    const suma = favor => datos.fichas.reduce((a, f) => a + ((f.tipo === "A_FAVOR") === favor ? f.importe || 0 : 0), 0), dinero = () => [[suma(false), "Deudas: "], [suma(true), "A favor de clientes: "]].filter(x => x[0]).map(x => " " + x[1] + eur(x[0]) + ".").join("");
    const di = (x, malo) => { salida.innerHTML = ""; salida.appendChild(el("p", { class: malo ? "nota-cajon error" : "", text: x })); };
    const cargar = U.boton("Cargar en la tienda", "medio", async b => {
      if (!datos || !await A.dialogo.confirmar("Cargar en la tienda", "Van a entrar " + plural(datos.clientes.length, "cliente", "clientes") + " y " + plural(datos.fichas.length, "ficha", "fichas") + "." + dinero() + " No se borra ni se cambia nada de lo que ya hay.", { ok: "Cargar" })) return;
      const l = partes(), t = { clientes: 0, fichas: 0, yaEstaban: 0, errores: [], parecidos: [] }; P.ocupado(b, true, ""); arch.disabled = true;
      try {
        for (let i = 0; i < l.length; i++) {
          di("Cargando, parte " + (i + 1) + " de " + l.length + ". No cierres esta pantalla.");
          const r = await A.api("adminTiendaCarga", l[i], { timeoutMs: 180000 }); ["clientes", "fichas", "yaEstaban"].forEach(k => { t[k] += r[k]; }); t.errores = t.errores.concat(r.errores); t.parecidos = t.parecidos.concat(r.parecidos);
        }
        di("Terminado. Han entrado " + plural(t.clientes, "cliente", "clientes") + " y " + plural(t.fichas, "ficha", "fichas") + "." + (t.yaEstaban ? " Ya estaban " + t.yaEstaban + "." : ""));
        if (t.errores.length) salida.appendChild(el("p", { class: "nota-cajon error", text: "No han entrado " + t.errores.length + ": " + t.errores.slice(0, 10).map(x => x[0] + " (" + x[1] + ")").join(", ") }));
        if (t.parecidos.length) salida.appendChild(el("p", { class: "peq", text: "Tienen el mismo teléfono que un cliente que ya estaba. Únelos en el gestor: " + t.parecidos.slice(0, 30).join(", ") + "." }));
        D.cacheBorrar("tienda|");
      } catch (e) { di("Se ha cortado: " + e.message + " Vuelve a pulsar «Cargar en la tienda»: sigue donde iba y no repite nada.", true); }
      finally { P.ocupado(b, false); arch.disabled = false; }
    }, "subir");
    cargar.disabled = true;
    arch.addEventListener("change", async () => {
      datos = null; cargar.disabled = true; const f = arch.files[0]; if (!f) return;
      try { const x = JSON.parse(await f.text()); if (x.formato !== "zuuma-carga-1" || !Array.isArray(x.clientes) || !Array.isArray(x.fichas)) throw 0; datos = x; cargar.disabled = false; di(plural(x.clientes.length, "cliente", "clientes") + " y " + plural(x.fichas.length, "ficha", "fichas") + " en el archivo." + dinero()); }
      catch (e) { di("Ese archivo no es una carga de Zuuma.", true); }
    });
    return tarjeta("Traer clientes e historial", [el("p", { class: "peq", text: "Para pasar aquí los datos de otro programa. Lo que ya está no se toca y no se crean cobros. Lo que alguien debía o tenía a favor entra solo si viene con su importe." }), arch, salida, cargar]);
  }

  A.registrarVista("tienda", pintar);
  A.ganchos.trasEntrar.unshift(() => { const m = document.getElementById("menu-tienda"); if (m) m.classList.toggle("oculto", !activa()); });
  window.PanelTienda = { activa, pendientesHoy, resumen: () => resumen(F.mesK()) };
})();
