/* Tareas: gerencia las manda a toda la empresa, a una tienda, a un departamento o a personas concretas. Quien lleva una
   tienda, solo a su gente (lo decide el servidor). Con un servidor anterior la sección no aparece. */
(function () {
  "use strict";
  const P = window.Portal, A = window.PanelAdmin; if (!P || !A) return;
  const el = P.el, U = A.ui, D = A.datos, F = A.fechas, S = A.S;
  const activa = () => !!(S.login && S.login.tareas) && D.tiene("FICHAJE");
  const plural = (n, uno, varios) => n + " " + (n === 1 ? uno : varios), nuevoId = () => "ta-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 10);
  let sub = "", turno = 0;

  async function pintar(cont, recargando, params) {
    if (!recargando) sub = params && params[0] === "hechas" ? "hechas" : "";
    const yo = ++turno, otra = () => { D.cacheBorrar("tareas"); return pintar(cont, true); };
    if (!recargando || !cont.querySelector(".tareas-lista")) { cont.innerHTML = ""; U.cargandoEn(cont, "Leyendo las tareas"); }
    let r; try { r = await D.conCache("tareas", 30000, () => A.api("adminTareas", {})); }
    catch (e) { if (yo !== turno) return; cont.innerHTML = ""; cont.appendChild(U.cabecera("Tareas")); cont.appendChild(el("div", { class: "nota-cajon error" }, ["No se han podido leer las tareas: " + e.message + " ", U.boton("Reintentar", "mini blanco", otra, "actualizar")])); return; }
    if (yo !== turno) return;
    cont.innerHTML = "";
    cont.appendChild(U.cabecera("Tareas", D.global() ? "Para cualquier persona de la empresa. Les llegan a su portal y a su móvil." : "Para las personas que gestionas. Les llegan a su portal y a su móvil.", [U.boton("Nueva tarea", "medio", () => nueva(otra), "mas")]));
    cont.appendChild(U.subpestanas([["", "Pendientes", r.abiertas.length], ["hechas", "Hechas"]], sub, x => A.ir("tareas", x)));
    const l = sub ? r.hechas : r.abiertas, caja = el("section", { class: "tarjeta tareas-lista", "aria-label": sub ? "Tareas hechas" : "Tareas pendientes" });
    caja.appendChild(l.length ? el("ul", { class: "bandeja" }, l.map(x => fila(x, otra))) : U.vacio(sub ? "Todavía no hay tareas hechas." : "No hay tareas pendientes.")); cont.appendChild(caja);
  }
  function fila(x, otra) {
    const hechas = x.personas.filter(p => p.hecho).length, n = x.personas.length;
    const cuanto = x.hecha ? "Hecha" + (x.bastaUna ? " por " + x.personas.filter(p => p.hecho).map(p => p.nombre).join(", ") : "") : x.bastaUna && n > 1 ? "Basta con que la haga una persona" : n > 1 ? "Hecha por " + hechas + " de " + n : x.personas[0].visto ? "Vista, sin hacer" : "Sin ver todavía";
    return U.itemBandeja({ icono: x.hecha ? "check" : x.tarde ? "aviso" : "bandeja", clase: x.hecha ? "ok" : x.tarde ? "error" : x.urgente ? "aviso" : "azul", quien: x.titulo,
      que: "Para " + x.para.replace(/^Tod/, "tod") + ". " + (x.limite ? (x.tarde ? "Era para el " : "Para el ") + F.fechaK(x.limite) + ". " : "") + cuanto + ".",
      detalle: x.urgente && !x.hecha ? U.chip("Urgente", "aviso") : null, acciones: [U.boton("Ver", "mini secundario", () => ver(x, otra), "ver")] });
  }
  function ver(x, otra) {
    A.cajon.abrir({ titulo: x.titulo, sub: "La manda " + x.por + " el " + P.fechaCorta(x.creado), icono: "bandeja", claseIcono: "azul", pintar: c => {
      if (x.texto) c.appendChild(el("p", { class: "tarea-texto", text: x.texto }));
      c.appendChild(el("p", { class: "peq", text: (x.limite ? "Para el " + F.fechaK(x.limite) + ". " : "Sin fecha límite. ") + (x.bastaUna ? "Basta con que la haga una persona." : "") }));
      const t = U.tabla(["Persona", "Cómo va"]); x.personas.forEach(p => t.tBodies[0].appendChild(U.fila([p.nombre, el("td", {}, [U.chip(p.hecho ? "Hecha" : p.visto ? "Vista" : "Sin ver", p.hecho ? "ok" : p.visto ? "azul" : "neutro"), p.hecho ? el("div", { class: "peq", text: P.fechaCorta(p.hecho) + " " + P.horaCorta(p.hecho) }) : null, p.nota ? el("div", { class: "peq", text: "«" + p.nota + "»" }) : null])]))); c.appendChild(t);
      if (!x.mia) { c.appendChild(el("p", { class: "peq", text: "La ha mandado otra persona: solo la puede retirar o recordar ella o la administración general." })); return; }
      A.cajon.pie([U.boton("Retirar", "blanco", async b => { if (await A.dialogo.confirmar("Retirar la tarea", "Deja de salirle a todos. No se puede volver a poner.", { ok: "Retirar" })) A.llamar(b, "adminRetirarTarea", { id: x.id }, async () => { P.toast("Tarea retirada."); A.cajon.cerrar(); await otra(); }); }),
        x.hecha ? null : U.boton("Recordar", "", b => A.llamar(b, "adminRecordarTarea", { id: x.id }, r => P.toast(r.moviles ? "Recordatorio enviado al móvil." : "Ninguna de esas personas tiene los avisos del móvil activados. La ven en su portal.", 6000)), "campana")]);
    } });
  }
  function nueva(otra) {
    const id = nuevoId(); // el mismo en cada intento: si se corta la conexión y se repite, no sale dos veces
    A.cajon.abrir({ titulo: "Nueva tarea", sub: "Sale en el portal de cada persona", icono: "bandeja", claseIcono: "azul", pintar: c => {
      // Toda su gente, aunque arriba haya un centro elegido: el servidor manda a todos.
      const gente = D.trabajadores().filter(t => t.estado === "ACTIVO" && !t.suprimido), con = de => { const h = {}; gente.forEach(t => de(t).forEach(x => { h[x] = 1; })); return h; }, hc = con(t => t.centroId ? [t.centroId] : []), hd = con(D.depsDe);
      const centros = (S.org && S.org.centros || []).filter(x => hc[x.id]), deps = (S.org && S.org.departamentos || []).filter(x => hd[x.id]);
      const op = [["TODOS", (D.global() ? "Toda la empresa" : "Todo mi equipo") + " (" + gente.length + ")"]].concat(centros.length > 1 ? centros.map(x => ["CENTRO|" + x.id, x.nombre]) : [], deps.length > 1 ? deps.map(x => ["DEPARTAMENTO|" + x.id, "Departamento: " + x.nombre]) : [], [["PERSONAS", "Elegir personas"]]);
      const que = U.entrada("text", "", { maxlength: "120", placeholder: "Por ejemplo: revisar el escaparate" }), txt = el("textarea", { rows: "3", maxlength: "1500", placeholder: "Opcional" }), para = U.selector(op, "TODOS", null), lim = U.entrada("date", "", { min: F.hoyK() });
      const err = el("div", { class: "nota-cajon error oculto", role: "alert" }), marca = (t, v) => { const i = el("input", { type: "checkbox", value: v || "" }); return [i, el("label", { class: "check tarea-marca", style: "margin:8px 0" }, [i, el("span", { text: t })])]; };
      const pers = gente.map(t => marca(U.nombreCompleto(t), t.id)), lista = el("fieldset", { class: "tareas-gente oculto" }, [el("legend", { text: "Quiénes" })].concat(pers.map(x => x[1]))), urg = marca("Es urgente"), una = marca("Basta con que la haga una persona");
      para.addEventListener("change", () => lista.classList.toggle("oculto", para.value !== "PERSONAS"));
      [err, U.campo("Qué hay que hacer", que), U.campo("Para quién", para), lista, U.campo("Detalles", txt), U.campo("Fecha límite (opcional)", lim), urg[1], una[1]].forEach(x => c.appendChild(x));
      A.cajon.pie([U.boton("Cancelar", "secundario", () => A.cajon.cerrar()), U.boton("Enviar", "", async b => {
        const v = para.value.split("|"), d = { id, titulo: que.value.trim(), texto: txt.value.trim(), limite: lim.value, urgente: urg[0].checked, bastaUna: una[0].checked, para: { tipo: v[0], id: v[1] || "" } };
        if (v[0] === "PERSONAS") d.para.ids = pers.filter(x => x[0].checked).map(x => x[0].value);
        const falta = d.titulo.length < 3 ? "Escribe qué hay que hacer." : d.para.ids && !d.para.ids.length ? "Marca al menos una persona." : ""; err.textContent = falta; err.classList.toggle("oculto", !falta); if (falta) return;
        await A.llamar(b, "adminCrearTarea", d, async r => { P.toast("Tarea enviada a " + plural(r.personas, "persona", "personas") + "."); A.cajon.cerrar(); if (sub) A.ir("tareas"); else await otra(); });
      }, "check")]);
      que.focus();
    } });
  }
  A.registrarVista("tareas", pintar);
  A.ganchos.trasEntrar.unshift(() => { const m = document.getElementById("menu-tareas"); if (m) m.classList.toggle("oculto", !activa()); });
})();
