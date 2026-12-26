/* Zumi, el asistente de Zuuma: «Lo de hoy», chat y botones de confirmar. Vale para el portal del trabajador, para el panel y para la tienda y el alquiler (ahí, solo preguntar).
   Aquí no se decide nada: qué ve cada persona y qué puede hacer lo dice el servidor según su sesión. La conversación
   vive solo en esta página: no se guarda y se borra al salir. No se carga en la tableta compartida. */
(function () {
  "use strict";
  const P = window.Portal, C = window.CONFIG || {}; if (!P) return;
  const DEMO = /[?&]demo=1(&|$)/.test(location.search);
  // Mientras José Mari no dé el sí al real, solo se enseña en el entorno de pruebas y en la demostración.
  // La tienda y el alquiler llevan su propio permiso: ahí las preguntas son sobre clientes.
  const TIENDA = document.body.classList.contains("tienda");
  if (DEMO ? TIENDA && !window.ZumiDemo : !(C.ENTORNO === "PRUEBAS" || (TIENDA ? C.ZUMI_TIENDA_REAL : C.ZUMI_REAL))) return;
  const el = P.el, PANEL = !!window.PanelAdmin, ALQ = document.body.classList.contains("alq"), pre = PANEL ? "adminZumi" : TIENDA ? "tiendaZumi" : "miZumi", MAX = 2000;
  let ses = "", charla = [], hoy = null, chat = true, general = false, ocupada = false, vista = "chat", turno = 0, puesto = false;

  const api = (que, datos, ms) => DEMO && window.ZumiDemo ? window.ZumiDemo(que, datos || {}) : P.api(pre + que, Object.assign({ sesion: ses }, datos || {}), { timeoutMs: ms || 60000 });
  const OPC = TIENDA ? "Privacidad" : "Opciones";
  const boton = (texto, clase, fn) => el("button", { type: "button", class: clase, onclick: fn }, [texto]);

  /** La mascota: una abeja con los colores de Zuuma. Es un adorno: lo que cuenta va siempre escrito al lado. */
  const mascota = (pose, clase) => el("img", { src: "assets/zumi/zumi-" + pose + ".svg?v=1", alt: "", "aria-hidden": "true", class: clase || "zumi-pose" });

  // ---------- Piezas ----------
  const burbuja = el("button", { type: "button", id: "zumi-burbuja", class: "oculto", "aria-haspopup": "dialog", "aria-expanded": "false", onclick: () => ventana.classList.contains("oculto") ? abrir() : cerrar() }, [el("span", { class: "zumi-cara", "aria-hidden": "true" }, [mascota("cara", "")]), el("span", { text: "Zumi" }), el("span", { class: "zumi-n oculto" })]);
  const cuerpo = el("div", { class: "zumi-cuerpo" }), cajaHoy = el("section", { class: "zumi-hoy", "aria-label": "Lo de hoy" }), hilo = el("div", { class: "zumi-hilo", role: "log", "aria-live": "polite", "aria-label": "Conversación con Zumi" }), ideas = el("div", { class: "zumi-ideas" }), otra = el("div", { class: "zumi-otra oculto" });
  const texto = el("textarea", { id: "zumi-texto", rows: "1", maxlength: String(MAX), placeholder: "Escribe tu pregunta", "aria-label": "Tu pregunta para Zumi", onkeydown: e => { if (e.key === "Enter" && !e.shiftKey && !e.isComposing) { e.preventDefault(); enviar(); } }, oninput: () => crecer() });
  const mandar = el("button", { type: "submit", class: "btn", text: "Enviar" }), pie = el("form", { class: "zumi-pie", onsubmit: e => { e.preventDefault(); enviar(); } }, [texto, mandar]);
  const nota = el("p", { class: "zumi-nota", text: TIENDA ? "Zumi es una inteligencia artificial y puede equivocarse: mira la ficha antes de cobrar o entregar. No escribas teléfonos, DNI ni claves. La conversación no se guarda." : "Zumi es una inteligencia artificial y puede equivocarse. No escribas datos de salud ni bancarios. La conversación no se guarda." });
  const bAjustes = boton(OPC, "zumi-enlace", () => vista === "chat" ? opciones() : volver());
  const ventana = el("div", { id: "zumi", class: "oculto", role: "dialog", "aria-labelledby": "zumi-titulo", tabindex: "-1" }, [
    el("div", { class: "zumi-cab" }, [el("span", { class: "zumi-cara", "aria-hidden": "true" }, [mascota("cara", "")]), el("div", {}, [el("h2", { id: "zumi-titulo", text: "Zumi" }), el("p", { text: "Asistente con IA" })]), bAjustes, el("button", { type: "button", class: "zumi-cerrar", "aria-label": "Cerrar Zumi", onclick: () => cerrar(), text: "×" })]),
    cuerpo, pie, nota]);
  [cajaHoy, hilo].forEach(x => cuerpo.appendChild(x)); ventana.insertBefore(otra, pie); ventana.insertBefore(ideas, pie);
  // En la tienda y el alquiler el botón va en la barra de arriba: flotando taparía «Cobrar», «Entregar» o el menú del móvil.
  const barra = TIENDA && document.querySelector(".barra");
  if (barra) { burbuja.classList.add("yo"); burbuja.setAttribute("aria-label", "Zumi, el asistente"); barra.insertBefore(burbuja, barra.querySelector("#ayuda, #yo")); cajaHoy.classList.add("oculto"); } else document.body.appendChild(burbuja);
  document.body.appendChild(ventana);
  // Lo que haya pegado arriba (la franja de pruebas, la barra de la demostración) no puede tapar la cabecera.
  function hueco() { const y = [...document.body.children].filter(x => x !== ventana && x !== burbuja && getComputedStyle(x).position === "sticky" && Number(getComputedStyle(x).zIndex) > 50).reduce((m, x) => Math.max(m, x.getBoundingClientRect().bottom), 0); ventana.style.setProperty("--zumi-arriba", Math.max(0, Math.round(y)) + "px"); }
  addEventListener("resize", hueco); addEventListener("scroll", () => { if (!ventana.classList.contains("oculto")) hueco(); }, { passive: true });
  const movil = () => matchMedia("(max-width: 700px)").matches;
  function crecer() { texto.style.height = "auto"; const h = texto.scrollHeight + 2; texto.style.height = Math.min(h, 130) + "px"; texto.style.overflowY = h > 130 ? "auto" : "hidden"; }

  function abrir() {
    hueco(); ventana.classList.remove("oculto"); burbuja.classList.toggle("oculto", !TIENDA); burbuja.setAttribute("aria-expanded", "true");
    ventana.setAttribute("aria-modal", movil() ? "true" : "false"); document.documentElement.classList.toggle("zumi-abierto", movil());
    (movil() ? ventana : texto).focus(); if (!TIENDA) { if (!hoy) cargarHoy(); else pintarHoy(); } pintarIdeas();
  }
  function cerrar() { ventana.classList.add("oculto"); if (vista !== "chat") volver(); burbuja.classList.toggle("oculto", !puesto); burbuja.setAttribute("aria-expanded", "false"); document.documentElement.classList.remove("zumi-abierto"); if (puesto) burbuja.focus(); }
  ventana.addEventListener("keydown", e => {
    if (e.key === "Escape") { e.stopPropagation(); if (vista === "chat") cerrar(); else volver(); return; }
    if (e.key !== "Tab" || !movil()) return;
    const f = [...ventana.querySelectorAll("button, textarea, input, a[href]")].filter(x => !x.disabled && x.offsetParent !== null), a = f[0], z = f[f.length - 1];
    if (e.shiftKey && (document.activeElement === a || document.activeElement === ventana)) { e.preventDefault(); z.focus(); } else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus(); }
  });

  // ---------- Lo de hoy ----------
  async function cargarHoy(fresco) {
    const yo = ++turno, b = cajaHoy.querySelector("button.zumi-enlace");
    if (!hoy) { cajaHoy.innerHTML = ""; cajaHoy.appendChild(el("p", { class: "zumi-espera" }, [el("span", { class: "cargando" }), " Mirando cómo va el día"])); } else if (b) b.disabled = true;
    try { const r = await api("Hoy", fresco ? { fresco: true } : {}, 120000); if (yo !== turno) return; hoy = r; chat = r.chat !== false; pintarHoy(); pintarIdeas(); }
    catch (e) { if (yo !== turno) return; cajaHoy.innerHTML = ""; cajaHoy.appendChild(el("p", {}, ["No he podido mirar cómo va el día. " + e.message + " ", boton("Reintentar", "zumi-enlace", () => cargarHoy(true))])); }
  }
  function pintarHoy() {
    const h = hoy, abiertos = [...cajaHoy.querySelectorAll("details")].reduce((o, d) => { o[d.dataset.g] = d.open; return o; }, {}); cajaHoy.innerHTML = "";
    cajaHoy.appendChild(el("div", { class: "zumi-fila" }, [el("h3", { text: "Lo de hoy" }), el("span", { class: "zumi-gris", text: "A las " + P.horaCorta(h.calculado) }), boton("Actualizar", "zumi-enlace", () => cargarHoy(true))]));
    cajaHoy.appendChild(el("div", { class: "zumi-saludo" }, [mascota("saluda"), el("p", { text: "Hola" + (h.nombre ? ", " + h.nombre : "") + ". " + (h.resumen || "Esto es lo que tienes.") })]));
    h.grupos.forEach(g => {
      const n = g.items.reduce((s, x) => s + x.n, 0), d = el("details", { "data-g": g.id, class: "zumi-g " + g.id.toLowerCase() }, [el("summary", {}, [el("span", { text: g.titulo }), el("span", { class: "zumi-chip", text: String(n) })]),
        el("ul", {}, g.items.map(x => el("li", {}, [x.ir && existe(x.ir) ? boton(x.t, "zumi-ir", () => ir(x.ir)) : el("strong", { text: x.t }), x.d ? el("span", { text: x.d }) : null])))]);
      d.open = g.id in abiertos ? abiertos[g.id] : g.id === "ATRASADO" || g.id === "HOY"; cajaHoy.appendChild(d);
    });
    if (!h.pendientes) cajaHoy.appendChild(el("div", { class: "zumi-libre" }, [mascota("duerme"), el("p", { class: "zumi-bien", text: "No tienes nada atrasado ni pendiente para hoy." })]));
    if (h.fallos && h.fallos.length) cajaHoy.appendChild(el("p", { class: "zumi-gris", text: "No he podido leer: " + h.fallos.join(", ") + "." }));
    const s = burbuja.querySelector(".zumi-n"); s.textContent = h.pendientes; s.classList.toggle("oculto", !h.pendientes);
  }
  function existe(k) { if (PANEL) return true; const c = document.getElementById(k); return !!c && !c.classList.contains("oculto") && !c.classList.contains("sin-modulo"); }
  function ir(k) {
    if (movil() || PANEL) cerrar();
    if (PANEL) { const p = k.split("/"); window.PanelAdmin.ir(p[0], p.slice(1).join("/")); return; }
    const c = document.getElementById(k); if (c) c.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" });
  }

  // ---------- Conversación ----------
  function pintarIdeas() {
    ideas.innerHTML = ""; if (charla.length || !chat) { if (!chat) ideas.appendChild(el("p", { class: "zumi-gris", text: "El chat todavía no está conectado. «Lo de hoy» funciona igual." })); pie.classList.toggle("oculto", !chat || vista !== "chat"); return; }
    pie.classList.toggle("oculto", vista !== "chat");
    (TIENDA ? (ALQ ? ["¿Qué bicis salen mañana?", "¿Qué hay libre este fin de semana?", "¿Qué falta por devolver?"] : ["¿Qué hay que entregar mañana?", "¿Qué citas hay mañana?", "¿Quién nos debe dinero?", "¿Qué corre prisa?"]) : PANEL ? ["¿Cómo va el día?", "¿Qué tengo atrasado?", general ? "¿Qué impuestos vencen pronto?" : "¿Quién falta por llegar?", "¿Cómo cierro el mes?"] : ["¿Qué tengo pendiente?", "¿Cuántas vacaciones me quedan?", "Se me olvidó fichar", "Quiero pedir vacaciones"]).forEach(t => ideas.appendChild(boton(t, "zumi-idea", () => { texto.value = t; enviar(); })));
  }
  /** Texto de la IA: siempre como texto. Solo se entienden párrafos, listas y negrita. */
  function escribir(caja, t) {
    const negrita = s => s.split(/\*\*([^*]+)\*\*/).map((x, i) => i % 2 ? el("strong", { text: x }) : x); let lista = null, tipo = "";
    String(t).split("\n").forEach(l => {
      const m = /^\s*(?:([-*•])|(\d{1,2})[.)])\s+(.+)$/.exec(l), k = m ? m[1] ? "ul" : "ol" : "";
      if (!l.trim()) { if (tipo !== "ol") { lista = null; tipo = ""; } return; }
      if (!m) { lista = null; tipo = ""; caja.appendChild(el("p", {}, negrita(l.replace(/^#+\s*/, "")))); return; }
      if (k !== tipo) { lista = el(k, k === "ol" && m[2] !== "1" ? { start: m[2] } : {}); tipo = k; caja.appendChild(lista); } lista.appendChild(el("li", {}, negrita(m[3])));
    });
  }
  function poner(de, t) { const c = el("div", { class: "zumi-m " + de }, [el("span", { class: "zumi-solo-lector", text: de === "yo" ? "Tú: " : "Zumi: " })]); if (de === "yo") c.appendChild(el("p", { text: t })); else escribir(c, t); hilo.appendChild(c); c.scrollIntoView({ block: "nearest" }); return c; }
  async function enviar() {
    const t = texto.value.trim(); if (!t || ocupada || !ses) return;
    const con = ses; ocupada = true; mandar.disabled = true; texto.value = ""; crecer(); ideas.innerHTML = ""; poner("yo", t);
    const historial = charla.slice(-8).map(x => ({ de: x.de, texto: x.texto.slice(0, 1500) })), espera = el("div", { class: "zumi-m zumi zumi-pensando" }, [mascota("piensa"), " Pensando"]); hilo.appendChild(espera); espera.scrollIntoView({ block: "nearest" });
    const lento = setTimeout(() => { espera.lastChild.textContent = " Estoy consultando los datos, un momento"; }, 9000);
    try {
      const r = await api("Preguntar", { texto: t, historial: historial, pantalla: PANEL ? (location.hash.replace("#", "").split("/")[0] || "hoy") : TIENDA ? (ALQ ? "alquiler" : "tienda") : "fichar" }, 150000);
      if (con !== ses) return; espera.remove(); const m = poner("zumi", r.texto); (r.propuestas || []).forEach(p => m.appendChild(tarjeta(p))); m.scrollIntoView({ block: "nearest" });
      charla.push({ de: "yo", texto: t }, { de: "zumi", texto: r.texto });
    } catch (e) { if (con !== ses) return; espera.remove(); const m = poner("zumi", e.message); m.classList.add("error"); m.appendChild(boton("Volver a preguntar", "zumi-enlace", () => { if (ocupada) return; m.remove(); texto.value = t; enviar(); })); }
    finally { clearTimeout(lento); if (con === ses) { ocupada = false; mandar.disabled = false; if (!movil()) texto.focus(); } }
  }
  /** Lo que se va a hacer, con los datos que ha puesto el servidor. Nada ocurre hasta pulsar. */
  function tarjeta(p) {
    const caja = el("div", { class: "zumi-tarjeta", role: "group", "aria-label": p.titulo }), fin = (t, mal) => { caja.classList.add("hecha"); botones.remove(); caja.appendChild(el("p", { class: mal ? "zumi-mal" : "zumi-bien", role: "status", text: t })); };
    const llama = async (b, datos) => {
      const con = ses; [...botones.children].forEach(x => { x.disabled = true; }); P.ocupado(b, true, "");
      try { const r = await api("Confirmar", Object.assign({ codigo: p.codigo }, datos), 90000); if (con !== ses) return; fin(r.texto, r.hecho === false); if (r.hecho) caja.insertBefore(mascota("celebra"), caja.firstChild); charla.push({ de: "yo", texto: datos.cancelar ? "He cancelado: " + p.titulo : "He pulsado el botón de: " + p.titulo }, { de: "zumi", texto: r.texto }); if (r.hecho) { refrescar(); cargarHoy(true); } }
      catch (e) { if (con === ses) fin(e.message, true); }
    };
    const botones = el("div", { class: "zumi-botones" }, [boton(p.boton, "btn peq", e => llama(e.currentTarget, {})), boton("Cancelar", "btn peq secundario", e => llama(e.currentTarget, { cancelar: true }))]);
    caja.appendChild(el("h4", { text: p.titulo })); p.lineas.forEach(l => caja.appendChild(el("p", { text: l }))); caja.appendChild(botones);
    setTimeout(() => { if (botones.isConnected && !botones.firstChild.disabled) fin("Este botón ha caducado. Vuelve a pedírmelo si lo necesitas.", true); }, Math.max(0, new Date(p.caduca) - new Date()));
    return caja;
  }
  function refrescar() { if (PANEL) window.PanelAdmin.acciones.trasCambioPendientes(); else document.dispatchEvent(new CustomEvent("zuuma:refrescar")); }

  // ---------- Opciones: aviso del móvil y, para gerencia, consumo y ajustes ----------
  function volver() { vista = "chat"; otra.classList.add("oculto"); cuerpo.classList.remove("oculto"); ideas.classList.remove("oculto"); nota.classList.remove("oculto"); bAjustes.textContent = OPC; pintarIdeas(); }
  function interruptor(t, ayuda, si, fn) {
    const i = el("input", { type: "checkbox", onchange: async () => { const v = i.checked; i.disabled = true; try { await fn(v); P.toast("Guardado."); } catch (e) { i.checked = !v; P.toast(e.message, 6000); } i.disabled = false; } }); i.checked = si;
    return el("label", { class: "zumi-si" }, [i, el("span", {}, [el("strong", { text: t }), el("span", { text: ayuda })])]);
  }
  const usd = n => (Number(n) || 0).toLocaleString("es-ES", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + " $";
  async function opciones() {
    vista = "opciones"; cuerpo.classList.add("oculto"); ideas.classList.add("oculto"); pie.classList.add("oculto"); nota.classList.add("oculto"); otra.classList.remove("oculto"); bAjustes.textContent = "Volver"; otra.innerHTML = "";
    const mia = el("section", {}, [el("h3", { text: "Mis avisos" }), el("p", { class: "zumi-espera" }, [el("span", { class: "cargando" })])]), gasto = general ? el("section") : null, con = ses; if (!TIENDA) otra.appendChild(mia); if (gasto) otra.appendChild(gasto);
    otra.appendChild(el("section", {}, [el("h3", { text: "Privacidad" }), el("p", { text: TIENDA ? "Zumi es una inteligencia artificial (Claude, de Anthropic, en Estados Unidos). Aquí solo consulta: no apunta, no cobra, no manda mensajes y no borra nada. Para contestar recibe el nombre del cliente, la bici, el trabajo en corto, las fechas y los importes. No recibe su teléfono, correo, DNI, dirección, notas ni fotos. Las conversaciones no se guardan en Zuuma." : "Zumi es una inteligencia artificial (Claude, de Anthropic). Solo consulta lo que tú ya puedes ver. Antes de enviar nada se tapan DNI, cuentas, teléfonos, correos, domicilios y datos de salud, pero el filtro puede no detectarlo todo: no los escribas. " + (PANEL ? "Si preguntas por clientes de la tienda, recibe su nombre, la bici, el trabajo en corto, las fechas y los importes, pero no su ficha de contacto ni sus notas. " : "") + "Tus conversaciones no se guardan en Zuuma y nadie de la empresa puede leerlas." }), el("a", { href: "privacidad.html", target: "_blank", rel: "noopener", text: "Información sobre protección de datos" })]));
    const activo = !S0() || S0().zumi;
    if (!TIENDA && (activo || DEMO)) api("Avisos").then(r => { if (con !== ses) return; mia.lastChild.remove(); mia.appendChild(interruptor("Un aviso al día en el móvil", PANEL ? "Con lo atrasado y lo de hoy. Necesita tener los avisos del móvil activados." : "Con lo atrasado y lo de hoy, solo dentro de tu jornada. Necesita tener los avisos del móvil activados.", r.recibir, v => api("Avisos", { recibir: v }))); if (!r.empresa) mia.appendChild(el("p", { class: "zumi-gris", text: "Ahora mismo la empresa tiene apagados estos avisos para todos." })); }).catch(e => { mia.lastChild.textContent = e.message; }); else mia.remove();
    if (gasto) api("Consumo").then(r => { if (con === ses) pintarConsumo(gasto, r); }).catch(e => { gasto.appendChild(el("p", { text: e.message })); });
  }
  const S0 = () => PANEL ? window.PanelAdmin.S.login : null;
  function pintarConsumo(c, r) {
    const guarda = d => api("Ajustes", d).then(x => { if ("activo" in d && S0()) { S0().zumi = puesto = x.activo; if (x.activo && !hoy) cargarHoy(); } pintarConsumo(c, x); }), m = r.meses[0], tope = el("input", { type: "text", inputmode: "decimal", id: "zumi-tope", value: String(r.topeUSD).replace(".", ",") });
    c.innerHTML = ""; c.appendChild(el("h3", { text: "Consumo y ajustes" }));
    c.appendChild(el("p", {}, [el("strong", { class: "zumi-cifra", text: usd(m.costeUSD) }), " este mes, con " + m.preguntas + (m.preguntas === 1 ? " pregunta." : " preguntas.")]));
    if (m.papel.length) c.appendChild(el("ul", {}, m.papel.map(p => el("li", { text: ({ trabajador: "Plantilla", responsable: "Responsables", gerencia: "Gerencia", tienda: "Tienda y alquiler" }[p.papel] || p.papel) + ": " + p.preguntas + (p.preguntas === 1 ? " pregunta, " : " preguntas, ") + usd(p.costeUSD) }))));
    if (r.meses.length > 1) c.appendChild(el("details", {}, [el("summary", { text: "Meses anteriores" }), el("ul", {}, r.meses.slice(1).map(x => el("li", { text: x.mes.slice(5) + "/" + x.mes.slice(0, 4) + ": " + usd(x.costeUSD) + ", " + x.preguntas + " preguntas" })))]));
    if (!r.conPrecio || m.sinPrecio) c.appendChild(el("p", { class: "zumi-mal", text: "Falta el precio del modelo que se está usando: el coste de arriba está incompleto." }));
    if (!r.conClave) c.appendChild(el("p", { class: "zumi-mal", text: "Falta la clave de la IA en el servidor. Sin ella solo funciona «Lo de hoy»." }));
    c.appendChild(el("p", { class: "zumi-gris", text: "Coste calculado con el precio de Anthropic, en dólares y sin impuestos. Modelo: " + r.modelo + ". No se guarda quién pregunta ni qué." }));
    c.appendChild(interruptor("Zumi encendido en la empresa", "Si lo apagas, deja de verlo todo el mundo.", r.activo, v => guarda({ activo: v })));
    c.appendChild(interruptor("Aviso diario en el móvil", "Cada persona puede quitarse el suyo.", r.avisos, v => guarda({ avisos: v })));
    c.appendChild(el("form", { class: "zumi-tope", onsubmit: e => { e.preventDefault(); guarda({ topeUSD: tope.value.trim() || "0" }).then(() => P.toast("Guardado."), x => P.toast(x.message, 6000)); } }, [el("label", { for: "zumi-tope", text: "Gasto máximo al mes, en dólares (0 = sin límite)" }), el("div", {}, [tope, el("button", { type: "submit", class: "btn peq", text: "Guardar" })])]));
  }

  // ---------- Entrar y salir ----------
  function entra(s, activo) {
    if (s !== ses) { charla = []; hoy = null; ocupada = false; mandar.disabled = false; hilo.innerHTML = ""; cajaHoy.innerHTML = ""; if (vista !== "chat") volver(); turno++; }
    ses = activo ? s : ""; puesto = !!ses; if (!ses) { ventana.classList.add("oculto"); document.documentElement.classList.remove("zumi-abierto"); burbuja.querySelector(".zumi-n").classList.add("oculto"); }
    burbuja.classList.toggle("oculto", !ses || (!TIENDA && !ventana.classList.contains("oculto")));
  }
  if (PANEL) {
    const A = window.PanelAdmin; document.documentElement.classList.add("zumi-panel");
    A.ganchos.trasEntrar.push(S => { general = A.datos.global(); entra(S.sesion, DEMO || !!(S.login && S.login.zumi)); });
    // Gerencia puede encenderlo aunque esté apagado: la entrada está en el menú de su inicial.
    A.ganchos.menuSesion.push(() => A.datos.global() && (DEMO || (S0() && S0().zumi !== undefined)) ? { icono: "chispa", texto: "Zumi: consumo y ajustes", fn: () => { general = true; ses = A.S.sesion; abrirAjustes(); } } : null);
  }
  function abrirAjustes() { hueco(); ventana.classList.remove("oculto"); burbuja.classList.add("oculto"); ventana.setAttribute("aria-modal", movil() ? "true" : "false"); opciones(); ventana.focus(); }
  document.addEventListener("zuuma:sesion", e => { const d = e.detail || {}; entra(d.sesion || "", !!d.sesion && (DEMO || !!d.zumi)); });
})();
