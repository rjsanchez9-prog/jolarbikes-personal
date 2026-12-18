/* 2.4.0 · Ausencias en el panel: calendario del equipo agrupado por centro o departamento, con la fila de
   cobertura y el aviso de solapes, y validación de las correcciones de fichajes que proponen las personas.
   No modifica panel.js: usa lo que expone window.PanelAdmin (constructores, datos, acciones y ganchos). */
(function () {
  "use strict";
  const P = window.Portal; if (!P) return;
  const el = P.el;
  const PA = () => window.PanelAdmin;
  const TIPOS_F = { ENTRADA: "Entrada", PAUSA: "Inicio de pausa", REANUDAR: "Vuelta de pausa", SALIDA: "Salida" };
  const LETRAS = { L: "laborable", "-": "libre por horario", F: "festivo", X: "fuera de contrato" };
  const E = { agrupar: "" };

  function arrancar() {
    const A = PA(); if (!A || !A.ganchos) return;
    A.ganchos.ausencias.push(pintarCalendario);
    A.ganchos.pendientesJornada.push(o => A.datos.tiene("FICHAJE") ? itemsCorrecciones(o) : []);
  }

  // ---------- Calendario del equipo ----------
  async function pintarCalendario(caja, ctx) {
    const A = PA(), U = A.ui, D = A.datos, F = A.fechas;
    const tarjeta = el("div", { class: "tarjeta" });
    caja.appendChild(tarjeta);
    const sAgr = U.selector([["CENTRO", "Por centro"], ["DEPARTAMENTO", "Por departamento"], ["CENTRO_DEPARTAMENTO", "Por centro y departamento"], ["NINGUNO", "Sin agrupar"]], E.agrupar || "", "Agrupar como en los ajustes", { "aria-label": "Agrupar por" });
    sAgr.addEventListener("change", () => { E.agrupar = sAgr.value; D.cacheBorrar("calequipo"); ctx.repintar(); });
    tarjeta.appendChild(el("div", { class: "cab-tarjeta" }, [el("h2", {}, ["Calendario del equipo", U.ayuda("Una fila por persona y una columna por día. La última fila de cada grupo cuenta cuántas personas faltan ese día; se marca en naranja cuando llega al número de aviso de solapes de los ajustes. Pulsa un día vacío para registrar una ausencia.")]), el("div", { class: "acciones-cab" }, [sAgr, U.navMes(ctx.mes, ctx.cambiarMes)])]));
    const cuerpo = el("div"); tarjeta.appendChild(cuerpo);
    U.cargandoEn(cuerpo, "Preparando el calendario");
    const f = D.filtros();
    let r;
    try { r = await D.conCache("calequipo" + ctx.mes + (f.centroId || "") + "|" + (f.departamentoId || "") + "|" + E.agrupar, 60000, () => A.api("adminCalendarioEquipo", Object.assign({ mes: ctx.mes, agrupar: E.agrupar }, f), { timeoutMs: 120000 })); }
    catch (e) { cuerpo.innerHTML = ""; cuerpo.appendChild(el("div", { class: "nota-cajon error", text: e.message })); return; }
    cuerpo.innerHTML = "";
    const hoy = F.hoyK();
    const tipos = {}; (r.tipos || []).forEach(t => { tipos[t.id] = t; });
    // Aviso de solapes
    if ((r.solapes || []).length) {
      const dias = {}; r.solapes.forEach(s => { dias[s.dia] = true; });
      const n = Object.keys(dias).length;
      const lista = el("ul", { class: "lista-solapes" }, r.solapes.map(s => el("li", {}, [el("strong", { text: F.diaLargo(s.dia).replace(/^./, x => x.toUpperCase()) }), " · " + s.grupo + ": " + s.nombres.join(", ")])));
      cuerpo.appendChild(el("details", { class: "aviso-solapes" }, [el("summary", { text: "Hay " + n + " día" + (n > 1 ? "s" : "") + " con solapes en este mes (a partir de " + r.umbral + " personas ausentes o pendientes en el mismo grupo)" }), lista]));
    }
    const tabla = el("table", { class: "tabla calendario-aus calendario-equipo" });
    tabla.appendChild(el("thead", {}, [el("tr", {}, [el("th", { text: "Persona", scope: "col" })].concat(r.dias.map(k => { const wd = P.fechaDeClave(k).getDay(); return el("th", { scope: "col", class: "centro" + (wd === 0 || wd === 6 ? " finde" : "") + (k === hoy ? " hoy" : ""), title: F.diaLargo(k), text: String(Number(k.slice(8))) }); })))]));
    const tb = el("tbody");
    let usados = {};
    (r.grupos || []).forEach(g => {
      tb.appendChild(el("tr", { class: "grupo-cab" }, [el("th", { colspan: r.dias.length + 1, scope: "rowgroup" }, [g.nombre, el("span", { class: "peq", text: " · " + g.plantilla + " persona" + (g.plantilla === 1 ? "" : "s") })])]));
      g.personas.forEach(p => {
        const nombre = el("td", { class: "nombre" }, [el("button", { type: "button", class: "enlace-plano", text: p.nombre, onclick: () => { const t = D.trabajadorPorId(p.trabajadorId); if (t) A.acciones.abrirFicha(t, "ausencias"); } })]);
        tb.appendChild(el("tr", {}, [nombre].concat(r.dias.map((k, i) => celda(p, k, p.dias.charAt(i), g, ctx, tipos, usados)))));
      });
      tb.appendChild(el("tr", { class: "fila-cobertura" }, [el("td", { class: "nombre peq", text: "Ausentes" })].concat(g.cobertura.map(c => {
        const n = c.ausentes + c.pendientes;
        return el("td", { class: "centro" + (c.alerta ? " alerta" : ""), title: n ? c.nombres.join(", ") : "", "aria-label": F.diaLargo(c.dia) + ": " + c.ausentes + " ausentes y " + c.pendientes + " pendientes de " + c.laborables + " que trabajan", text: n ? String(n) : "" });
      }))));
    });
    if (!(r.grupos || []).length) tb.appendChild(el("tr", {}, [el("td", { colspan: r.dias.length + 1, class: "peq", text: "No hay personas en esta selección." })]));
    tabla.appendChild(tb);
    cuerpo.appendChild(el("div", { class: "tabla-scroll" }, [tabla]));
    const ley = el("div", { class: "leyenda" });
    (r.tipos || []).filter(t => usados[t.id]).forEach(t => ley.appendChild(el("span", {}, [el("span", { class: "muestra", style: "background:" + t.color }), t.nombre])));
    ley.appendChild(el("span", {}, [el("span", { class: "muestra", style: "background:var(--aviso-fondo)" }), "Festivo"]));
    ley.appendChild(el("span", {}, [el("span", { class: "muestra libre" }), "Libre por horario"]));
    ley.appendChild(el("span", {}, [el("span", { class: "muestra rayada" }), "Pendiente de aprobar"]));
    ley.appendChild(el("span", {}, [el("span", { class: "muestra alerta" }), "Solape"]));
    cuerpo.appendChild(ley);
  }

  function celda(p, k, letra, g, ctx, tipos, usados) {
    const A = PA(), F = A.fechas;
    const wd = P.fechaDeClave(k).getDay();
    const a = p.ausencias.find(x => x.desde <= k && x.hasta >= k);
    const fest = g.festivos && g.festivos[k];
    const base = (letra === "F" ? " fest" : letra === "-" ? " libre" : letra === "X" ? " fuera" : "") + (wd === 0 || wd === 6 ? " finde" : "") + (k === F.hoyK() ? " hoy" : "");
    if (a) {
      usados[a.tipoId] = true;
      const t = tipos[a.tipoId] || {};
      const pend = a.estado === "SOLICITADA";
      const etiqueta = p.nombre + ", " + F.diaLargo(k) + ": " + a.tipo + (pend ? " (pendiente)" : "") + (a.horaDesde ? ", de " + a.horaDesde + " a " + a.horaHasta : "");
      const td = el("td", { class: "marca" + (pend ? " solicitada" : "") + base, style: "background:" + (t.color || a.color || "#6B6466"), tabindex: "0", role: "button", title: etiqueta, "aria-label": etiqueta });
      const real = Object.assign({}, a, { desde: a.desdeReal || a.desde, hasta: a.hastaReal || a.hasta });
      const menu = ev => A.menuEmergente(ev.currentTarget, [
        pend ? { texto: "Aprobar", icono: "check", fn: () => A.acciones.resolverAusencia(real, "APROBADA", null, ctx.repintar) } : null,
        pend ? { texto: "Rechazar", icono: "cerrar", fn: () => A.acciones.resolverAusencia(real, "RECHAZADA", null, ctx.repintar) } : null,
        { texto: "Anular la ausencia", icono: "cerrar", clase: "peligro", fn: () => A.acciones.anularAusencia(real, null, ctx.repintar) },
        { texto: "Ver la ficha", icono: "personas", fn: () => { const tr = A.datos.trabajadorPorId(p.trabajadorId); if (tr) A.acciones.abrirFicha(tr, "ausencias"); } }].filter(Boolean), p.nombre + " · " + a.tipo + ", " + A.ui.textoFechas(real));
      activar(td, menu);
      return td;
    }
    const etiqueta = p.nombre + ", " + F.diaLargo(k) + ": " + (fest ? "festivo, " + fest : LETRAS[letra] || "");
    if (letra !== "L") return el("td", { class: base.trim(), title: etiqueta, "aria-label": etiqueta });
    const td = el("td", { class: "vacia-pulsable" + base, tabindex: "0", role: "button", title: etiqueta + ". Pulsa para registrar una ausencia.", "aria-label": etiqueta + ". Registrar una ausencia" });
    activar(td, () => A.acciones.abrirAusenciaNueva({ trabajadorId: p.trabajadorId, desde: k, hasta: k }, ctx.repintar));
    return td;
  }
  function activar(td, fn) {
    td.addEventListener("click", fn);
    td.addEventListener("keydown", e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); fn(e); } });
  }

  // ---------- Correcciones de fichajes con horas ----------
  async function itemsCorrecciones(op) {
    const A = PA(), U = A.ui;
    const r = await A.datos.conCache("correcciones", 60000, () => A.api("adminCorrecciones", { estado: "PENDIENTE" }));
    return (r.correcciones || []).map(c => ({
      fecha: c.fecha, icono: "editar", clase: "aviso", quien: c.nombre,
      que: "Propone corregir el " + P.diaCorto(c.dia) + ": " + c.resumen + "." + (c.motivo ? " «" + c.motivo + "»" : ""),
      detalle: comparacion(c),
      acciones: c.error ? [U.chip("Los fichajes han cambiado", "error", c.error), U.boton("Rechazar", "mini blanco", b => rechazar(c, b, op.despues), "cerrar")] : [
        U.boton("Validar", "mini ok", b => validar(c, null, b, op.despues), "check"),
        U.boton("Ajustar", "mini secundario", () => ajustar(c, op.despues), "editar"),
        U.boton("Rechazar", "mini blanco", b => rechazar(c, b, op.despues), "cerrar")]
    }));
  }
  function comparacion(c) {
    const A = PA(), U = A.ui;
    const teo = (c.teorico && c.teorico.tramos) || [];
    const antes = { tramosTeoricos: teo, tramosTrabajados: c.antes.tramosTrabajados || [], fichajes: [] };
    const despues = { tramosTeoricos: teo, tramosTrabajados: (c.despues && c.despues.tramosTrabajados) || [], fichajes: [] };
    const r = { personas: [antes, despues], ahoraMin: 0 };
    const esc = U.escalaDia(r);
    const fila = (txt, x, d) => {
      const b = U.barraDia(x, r, esc);
      b.title = d.marcas.map(m => (TIPOS_F[m.tipo] || m.tipo) + " " + m.hora).join(" · ") || "Sin fichajes";
      return el("div", { class: "comp-fila" }, [el("span", { class: "comp-et", text: txt }), b, el("span", { class: "comp-min", text: P.minutosATexto(d.trabajadoMin) })]);
    };
    const filas = [fila("Ahora", antes, c.antes)];
    if (c.despues) filas.push(fila("Propuesta", despues, c.despues));
    return el("div", { class: "comparacion" }, filas.concat([el("div", { class: "peq", text: "Previsto: " + (c.teorico.texto || (c.teorico.festivo ? "festivo" : "libre")) + ". " + (c.despues ? "Fichajes con la corrección: " + c.despues.marcas.map(m => (TIPOS_F[m.tipo] || m.tipo).toLowerCase() + " " + m.hora).join(", ") + "." : "") })]));
  }
  async function despuesDe(despues) {
    const A = PA();
    A.datos.cacheBorrar("correcciones"); A.datos.cacheBorrar("solicitudes"); A.datos.cacheBorrar("saldos"); A.datos.cacheBorrar("incidencias");
    await A.acciones.trasCambioPendientes(despues);
  }
  async function validar(c, cambios, btn, despues) {
    const A = PA();
    await A.llamar(btn, "adminValidarCorreccion", { id: c.id, aprobar: true, cambios: cambios || undefined }, async () => { P.toast("Corrección validada. " + c.nombre + " recibe el aviso."); A.cajon.cerrar(); await despuesDe(despues); });
  }
  async function rechazar(c, btn, despues) {
    const A = PA();
    const motivo = await A.dialogo.preguntar("Rechazar la corrección", "Explica a " + c.nombre + " por qué se rechaza. Le llega por correo.", { etiqueta: "Motivo", requerido: true, ok: "Rechazar", peligro: true });
    if (!motivo) return;
    await A.llamar(btn, "adminValidarCorreccion", { id: c.id, aprobar: false, respuesta: motivo }, async () => { P.toast("Corrección rechazada."); await despuesDe(despues); });
  }
  function ajustar(c, despues) {
    const A = PA(), U = A.ui;
    A.cajon.abrir({ titulo: "Ajustar la corrección", sub: c.nombre + " · " + P.diaCorto(c.dia), icono: "editar", claseIcono: "aviso", pintar: cu => {
      cu.appendChild(el("div", { class: "nota-cajon", text: "Cambia la hora de lo que propone la persona antes de validarlo. Los fichajes originales no se tocan: se añade la corrección con tu nombre." }));
      const controles = [];
      c.cambios.forEach(x => {
        if (x.accion === "QUITAR") { cu.appendChild(el("p", { text: "Quitar " + (TIPOS_F[x.tipoAntes] || x.tipoAntes).toLowerCase() + " de las " + x.horaAntes })); controles.push(() => x); return; }
        const h = U.entrada("time", x.hora);
        cu.appendChild(U.campo((x.accion === "ANADIR" ? "Añadir " + (TIPOS_F[x.tipo] || x.tipo).toLowerCase() : "Cambiar " + (TIPOS_F[x.tipoAntes] || x.tipoAntes).toLowerCase() + " de las " + x.horaAntes + " a"), h));
        controles.push(() => Object.assign({}, x, { hora: h.value }));
      });
      cu.appendChild(el("p", { class: "peq", text: "Motivo de la persona: " + (c.motivo || "") }));
      A.cajon.pie([U.boton("Cancelar", "secundario", () => A.cajon.cerrar()), U.boton("Validar con estas horas", "", b => validar(c, controles.map(f => f()), b, despues), "check")]);
    } });
  }

  arrancar();
})();
