/* Tienda: tres pantallas (Hoy, Agenda y Clientes) y una ficha que se abre al lado. */
(function () {
  "use strict";
  const R = window.TiendaReglas, D = window.TiendaDatos, L = window.TiendaLector, TF = window.TiendaTarifa, P = window.Portal, $ = s => document.querySelector(s);
  const esc = s => String(s === null || s === undefined ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  const ico = n => `<svg class="ico" aria-hidden="true"><use href="#t-${n}"/></svg>`;
  const hoy = () => R.dia(new Date()), plural = (n, a, b) => n + " " + (n === 1 ? a : b);
  // La demostración de Bike Philosophy no habla de citas ni pedidos por la web.
  const WEB = !window.BPDemo; if (!WEB) R.AREAS.atencion = "Atención al cliente, garantías y pedidos";
  const S = { tab: "hoy", filtro: "todo", quien: "", ficha: "", cliente: "", q: "", cq: "", fq: "", cambios: {}, viejas: {}, dia: "", nota: {}, pasos: {} };
  const MESES = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sept", "oct", "nov", "dic"];
  const mia = f => { const q = R.quienes(f, D.st); return !!q.length && q.includes(D.yo); };
  const EN_TALLER = ["ENTRADA", "EN_MARCHA", "ESPERA_PIEZA"];
  const FIL = { todo: () => true, mio: f => mia(f), taller: f => f.tipo === "TALLER" || f.tipo === "GARANTIA" || f.tipo === "REVISION", cobros: f => deDinero(f) || R.debe(f) > 0 || R.favor(f) > 0 || f.dudoso || !!f.perdido, pedidos: f => f.tipo === "PEDIDO" || f.tipo === "ENVIO" || R.papeles(f) || (f.tipo === "VENTA" && f.estado !== "ENTREGADA"), presu: f => f.tipo === "PRESUPUESTO" || R.presuVivo(f) };

  const todas = () => Object.values(D.st.fichas), clientes = () => Object.values(D.st.clientes).filter(c => !c.unido && !c.borrado);
  const cli = id => D.st.clientes[R.destino(D.st, id)] || null, aj = () => R.ajustesDe(D.st), tocaA = f => R.toca(f, hoy(), aj());
  const nom = c => c ? c.n || c.ap : "", nomA = c => c ? esc(c.n || c.ap) + (c.n && c.ap ? ` <span class="apodo">«${esc(c.ap)}»</span>` : "") : "";
  const nomT = c => c ? (c.n || c.ap) + (c.n && c.ap ? ` «${c.ap}»` : "") : "";
  const cuando = d => { const n = R.dias(d, hoy()); return n === 0 ? "hoy" : n === 1 ? "ayer" : n < 60 ? "hace " + n + " días" : "hace " + Math.round(n / 30) + " meses"; };
  const fecha = (d, h) => { const k = R.dia(d), p = k.split("-"); if (!k) return ""; let s = k === hoy() ? "hoy" : k === R.sumar(hoy(), 1) ? "mañana" : +p[2] + " " + MESES[p[1] - 1] + (p[0] !== hoy().slice(0, 4) ? " " + p[0] : ""); if (h) s += typeof h === "string" ? ", " + h : ", " + new Date(d).toTimeString().slice(0, 5); return s; };
  const cent = s => { s = String(s).replace(/[€\s]/g, ""); if (!s) return 0; if (!/^\d{1,3}(\.\d{3})+(,\d{1,2})?$|^\d+([.,]\d{1,2})?$/.test(s)) return null; if (/^\d{1,3}(\.\d{3})+(,|$)/.test(s)) s = s.replace(/\./g, ""); return Math.round(parseFloat(s.replace(",", ".")) * 100); };
  const enCaja = c => c ? R.euros(c).replace(" €", "").replace(".", "") : "";
  // Las fichas se reparten por cliente una vez por pintado: con miles de fichas, buscarlas cliente a cliente se nota al escribir.
  let porCli = null;
  const deCli = id => { if (!porCli) { porCli = {}; todas().forEach(f => { (porCli[f.cliente] = porCli[f.cliente] || []).push(f); }); Object.values(porCli).forEach(l => l.sort((a, b) => b.movido.localeCompare(a.movido))); queueMicrotask(() => { porCli = null; }); } return porCli[id] || []; };
  const saldo = id => deCli(id).reduce((s, f) => { s.debe += R.debe(f); s.favor += R.favor(f); return s; }, { debe: 0, favor: 0 });

  const consulta = () => D.DEMO ? "?demo=" + D.DEMO : P.consultaEnlace();

  // ---------- Avisos y diálogos ----------
  let tAviso;
  function di(texto, deshacer) {
    // Con una ventana abierta el aviso de abajo queda detrás: se dice también dentro.
    const v = $("#dlg"); if (v.open && !deshacer) { let e = v.querySelector(".ojo.err"); if (!e) { e = document.createElement("p"); e.className = "ojo err"; e.setAttribute("role", "alert"); v.insertBefore(e, v.querySelector(".medios, .pie")); } e.textContent = texto; }
    $("#aviso").innerHTML = `<div><span>${esc(texto)}</span>${deshacer ? "<button type=button>Deshacer</button>" : "<span></span>"}</div>`;
    if (deshacer) $("#aviso button").onclick = () => { $("#aviso").innerHTML = ""; deshacer(); };
    // Mientras haya una ventana delante, «Deshacer» espera debajo.
    const quita = () => { if (deshacer && v.open) tAviso = setTimeout(quita, 6000); else $("#aviso").innerHTML = ""; };
    clearTimeout(tAviso); tAviso = setTimeout(quita, deshacer ? 8000 : 4500);
  }
  /** Hace el cambio; si las reglas lo rechazan, lo dice y devuelve null. */
  function haz(o) {
    const r = D.hacer(o); porCli = null;
    if (r.motivo) { setTimeout(() => dialogo(`<h2>¿Por qué?</h2><p>${esc(r.error)} El motivo queda en el historial.</p><label>Motivo<input autocomplete="off"></label><div class="pie"><button type="button" class="b t" data-r="no">Cancelar</button><button type="button" class="b" data-r="si">Seguir</button></div>`, (x, d) => { const v = d.querySelector("input").value.trim(); if (!v) { di("Escribe el motivo."); return false; } haz(Object.assign({}, o, { motivo: v })); }).querySelector("input").focus(), 0); if (!escribiendo()) pintaPanel(); return null; }
    if (r.error) { di(r.error); return null; } if (r.aviso) di(r.aviso); return r;
  }
  let sucio = false, fuera = false;
  const dejar = () => !sucio || confirm("¿Descartar lo escrito?");
  function dialogo(html, alElegir) {
    // La guía no se queda encima de lo que se está rellenando.
    if (!$("#guia").hidden) { $("#guia").hidden = true; $("#guia").innerHTML = ""; document.querySelectorAll(".enfocado").forEach(x => x.classList.remove("enfocado")); P.almacen.set("tiendaGuia", 1); }
    const d = $("#dlg"); d.innerHTML = html; { const t = d.querySelector("h2"); if (t) { t.id = "dlg-t"; d.setAttribute("aria-labelledby", "dlg-t"); } else d.removeAttribute("aria-labelledby"); } d.returnValue = ""; d.classList.remove("larga"); sucio = false;
    // Solo se cierra tocando fuera de la ventana de principio a fin, y nunca se pierde lo escrito sin preguntar.
    const esFuera = e => { const b = d.getBoundingClientRect(); return e.target === d && (e.clientX < b.left || e.clientX > b.right || e.clientY < b.top || e.clientY > b.bottom); };
    d.onpointerdown = e => { fuera = esFuera(e); };
    d.oninput = () => { sucio = true; const e = d.querySelector(".ojo.err"); if (e) e.remove(); };
    d.oncancel = e => { if (e.target === d && !dejar()) e.preventDefault(); };
    d.onkeydown = e => { const t = e.target; if (e.key !== "Enter" || t.tagName !== "INPUT" || /search|checkbox|file/.test(t.type) || d.classList.contains("larga")) return; const b = d.querySelector(".pie [data-r=si]:not([hidden]):not(:disabled)"); if (!b) return; e.preventDefault(); t.blur(); b.click(); };
    d.onclick = e => { if (e.target === d) { if (fuera && esFuera(e) && dejar()) d.close(); return; } const x = e.target.closest("button"), b = e.target.closest("[data-r]"); if (!b) { if (x) { sucio = true; const v = d.querySelector(".ojo.err"); if (v) v.remove(); } return; } if (b.dataset.r === "no") return d.close(); if (alElegir(b.dataset.r, d) !== false) d.close(); else if (b.dataset.r !== "si") sucio = true; };
    if (!d.open) d.showModal(); return d;
  }

  // ---------- Datos de un cliente ----------
  // Ninguno es obligatorio: basta con el nombre o el apodo.
  const MAS = [["mail", "Correo", "email", 120], ["dni", "DNI, NIE o NIF", "text", 20], ["dir", "Dirección", "text", 120], ["cp", "Código postal", "text", 10], ["pob", "Población", "text", 80], ["prov", "Provincia", "text", 60], ["nac", "Fecha de nacimiento", "date", 10]];
  const masHtml = (c, atr) => `<div class="dl mas-d">${MAS.map(m => `<label${m[0] === "dir" ? ` class="ancho"` : ""}>${m[1]}<input ${atr}="${m[0]}" type="${m[2]}" maxlength="${m[3]}" autocomplete="off"${m[0] === "cp" ? ` inputmode="numeric"` : ""}${m[2] === "date" ? ` min="1900-01-01" max="${hoy()}"` : ""} value="${esc(c[m[0]])}"></label>`).join("")}</div>`;
  /** Al escribir el código postal se pone sola la provincia, si estaba vacía. */
  const conProvincia = (z, atr) => z.addEventListener("input", e => { if (e.target.getAttribute(atr) !== "cp") return; const p = z.querySelector(`[${atr}=prov]`), v = R.provinciaDe(e.target.value.trim()); if (v && p && !p.value) p.value = v; });
  const leeMas = (z, atr) => { const v = {}; z.querySelectorAll(`[${atr}]`).forEach(i => { if (i.value.trim()) v[i.getAttribute(atr)] = i.value.trim(); }); return v; };
  /** Contactos que ya tienen ese teléfono, correo o DNI. */
  const repetidos = v => { const t = [v.tel, v.tel2].map(R.telefono).filter(x => x.length >= 9), m = R.normal(v.mail), d = R.documento(v.dni); return clientes().filter(c => [c.tel, c.tel2].some(x => x && t.includes(R.telefono(x))) || (m && R.normal(c.mail) === m) || (d && c.dni === d)).slice(0, 3); };
  function altaCliente(v, sigue) {
    const tel = /^[\d\s+.-]{9,}$/.test(v), d = dialogo(`<h2>Cliente nuevo</h2><p class="sub">Solo hace falta el nombre o el apodo. Lo demás, si lo tienes.</p>
      <div class="dl"><label class="ancho">Nombre y apellidos<input data-k="n" maxlength="120" autocomplete="off" value="${tel ? "" : esc(v)}"></label><label>Apodo<input data-k="ap" maxlength="120" autocomplete="off"></label><label>Teléfono<input data-k="tel" type="tel" maxlength="40" autocomplete="off" value="${tel ? esc(v) : ""}"></label></div>
      <ul class="quienes ya" role="status"></ul>${masHtml({}, "data-k")}
      <div class="dl"><label>Otro teléfono<input data-k="tel2" type="tel" maxlength="40" autocomplete="off"></label></div><label>Notas<textarea data-k="notas" rows="2" maxlength="8000"></textarea></label>
      <div class="pie"><button type="button" class="b t" data-r="no">Cancelar</button><button type="button" class="b" data-r="si">Crear cliente</button></div>`, a => {
      if (/^ya-/.test(a)) { sigue(a.slice(3)); return; }
      const c = leeMas(d, "data-k"); if (!c.n && !c.ap) { if (!c.tel) { di("Pon el nombre o el apodo."); d.querySelector("[data-k=n]").focus(); return false; } c.n = "Sin nombre"; }
      const id = D.id("c"); if (!haz({ op: "cliente", id, campos: c })) return false; sigue(id);
    });
    d.classList.add("larga"); conProvincia(d.querySelector(".mas-d"), "data-k");
    const mira = () => { const l = repetidos(leeMas(d, "data-k")); d.querySelector(".ya").innerHTML = l.map(c => `<li><button type="button" data-r="ya-${esc(c.id)}"><b>Ya existe: ${nomA(c)}</b><span>Usar este</span></button></li>`).join(""); };
    d.querySelectorAll("[data-k]").forEach(i => i.addEventListener("change", mira)); mira(); d.querySelector(tel ? "[data-k=n]" : "[data-k=tel]").focus(); return d;
  }
  /** Un cliente pide que se borren sus datos, o llevan cinco años sin moverse. Solo administración, y no se puede deshacer. */
  function olvida(c) {
    const no = R.impideOlvidar(D.st, c.id); if (no) return dialogo(`<h2>Todavía no se pueden borrar</h2><p>${esc(no)}</p><div class="pie"><button type="button" class="b" data-r="no">Entendido</button></div>`, () => {});
    const viejo = R.clientesVencidos(D.st, hoy()).some(x => x.id === c.id), n = deCli(c.id).length, quedan = R.vistaOlvidar(D.st, c.id), d = dialogo(`<h2>Borrar los datos de ${esc(nom(c))}</h2><p>${viejo ? "Lleva más de cinco años sin nada nuevo" : "Úsalo cuando el cliente lo pida"}. Se borran su nombre, teléfonos, correo, DNI, dirección, notas y firmas${n ? `, y se quitan de ${n === 1 ? "su ficha" : `sus ${n} fichas`}` : ""}.</p><p>Se quedan las reparaciones: la bici, lo que se le hizo, las fechas y los importes, sin saber de quién eran.</p>${quedan.length ? `<details class="mas"><summary>Mira cómo quedan escritas</summary><ul class="quedan">${quedan.map(x => `<li>${esc(x)}</li>`).join("")}</ul><p class="sub">De las notas se quitan solos los nombres, teléfonos, correos y DNI. Si aquí todavía se reconoce a alguien, cancela y cambia ese texto en la ficha.</p></details>` : ""}${WEB ? "<p>Si pidió cita o compró en la web, bórralo también allí: es otro sitio.</p>" : ""}<p class="ojo">No se puede deshacer.</p><label class="cas"><input type="checkbox"> ${viejo ? "He mirado sus fichas y no hace falta guardar sus datos" : `He comprobado que lo ha pedido ${esc(nom(c))}`}</label><div class="pie"><button type="button" class="b t" data-r="no">Cancelar</button><button type="button" class="b" data-r="si">Borrar sus datos</button></div>`, () => {
      if (!d.querySelector("input").checked) { di("Marca la casilla para seguir."); return false; }
      if (haz({ op: "olvidar", id: c.id })) { location.hash = "#clientes"; di("Datos borrados. Las reparaciones se conservan."); }
    });
  }

  // ---------- Etiquetas ----------
  /** Las que traía de Mywoork. Un impagado que ya no debe nada lo dice, para que nadie se lo reclame. */
  const eti = f => (f.eti || []).map(n => { const imp = /impagado/i.test(n), cero = imp && R.cerrada(f) && !R.debe(f); return `<span class="eti${imp && !cero ? " roja" : ""}">${esc(n)}${cero ? ", ya a 0" : ""}</span>`; }).join("");
  const deDinero = f => (f.eti || []).some(n => /impagado|a favor/i.test(n));

  // ---------- El color de cada persona ----------
  const hayTab = () => D.servidorDesde("2.32.0"), TONO = { rosa: "Rosa", azul: "Azul", verde: "Verde", naranja: "Naranja", morado: "Morado", turquesa: "Turquesa", amarillo: "Amarillo", gris: "Gris" };
  const colores = () => R.coloresDe(D.st, D.equipo);
  /** La tarjeta con el color de quien la lleva; si son varios, a partes iguales. */
  function pinta(f) {
    if (!hayTab()) return { c: "", s: "", n: "" }; const k = colores(), q = R.quienes(f, D.st), t = q.map(x => k[x] || "gris"), g = v => t.map((x, i) => `var(--${v}-${x}) ${i * 100 / t.length}% ${(i + 1) * 100 / t.length}%`).join(",");
    return t.length ? { c: " q", s: ` style="--qb:linear-gradient(${g("q")});--qt:linear-gradient(${g("qt")})"`, n: `<span class="qs">${q.map((x, i) => `<span class="q-${t[i]}">${esc(x)}</span>`).join("")}</span>` } : { c: " q sin", s: "", n: `<span class="qs"><span class="q-no">Sin asignar</span></span>` };
  }
  const deQuien = f => { const q = R.quienes(f, D.st); return !S.quien || (S.quien === "-" ? !q.length : q.includes(S.quien)); };
  function personasHtml(l) {
    if (!hayTab() || S.filtro === "mio") return ""; const k = colores(), n = {}; l.forEach(f => { const q = R.quienes(f, D.st); (q.length ? q : ["-"]).forEach(x => { n[x] = (n[x] || 0) + 1; }); });
    const ks = D.equipo.filter(x => n[x] || x === S.quien).concat(Object.keys(n).filter(x => x !== "-" && !D.equipo.includes(x)), n["-"] || S.quien === "-" ? ["-"] : []); if (!ks.length) return "";
    return `<div class="personas" role="group" aria-label="De quién es">${ks.map(x => `<button type="button" data-quien="${esc(x)}" class="q-${x === "-" ? "no" : k[x] || "gris"}" aria-pressed="${S.quien === x}"><i></i>${x === "-" ? "Sin asignar" : esc(x)} <span class="num">${n[x] || 0}</span></button>`).join("")}${S.quien ? `<button type="button" class="enl" data-quien="">Ver todos</button>` : ""}</div>`;
  }

  // ---------- Hoy ----------
  function fila(f, corta) {
    const pq = corta ? { c: "", s: "", n: "" } : pinta(f);
    const c = cli(f.cliente), t = tocaA(f), d = R.debe(f), quien = c ? nomA(c) : esc(f.clienteTexto || ""), q = f.estado === "ANULADA" ? 0 : f.tipo === "A_FAVOR" ? R.resto(f) : f.tipo === "PRESUPUESTO" ? f.importe : d || Math.max(0, R.resto(f));
    const prom = f.tipo === "TALLER" && f.entrega && EN_TALLER.includes(f.estado);
    const dia = prom ? "para " + (f.entrega === hoy() || f.entrega === R.sumar(hoy(), 1) ? "" : "el ") + fecha(f.entrega) : f.fecha && !d && t.bloque !== "CERRADA" ? fecha(f.fecha, f.hora || "") : cuando(f.movido), paso = R.nombrePaso(f.tipo, f.estado);
    const det = t.motivo || (corta || d || f.tipo === "TAREA" ? "" : paso + (f.proveedor && t.bloque === "PROVEEDOR" ? " a " + f.proveedor : "")), lleva = corta || pq.c ? "" : R.quienes(f, D.st).join(" o ");
    return `<li class="fila${S.ficha === f.id ? " aqui" : ""}${pq.c}"${pq.s}>${ico(f.tipo)}<button type="button" class="abre" data-f="${esc(f.id)}">${corta || !quien ? "" : `<b>${quien}</b>`}<span${corta || !quien ? ' style="font-weight:600"' : ""}>${esc(f.texto)}</span>${det || corta || lleva || R.recepFalta(f) ? `<span class="por">${esc(corta ? paso + " · " + fecha(f.movido) : [det, R.recepFalta(f) ? "Falta mandarle el enlace para que confirme" : "", lleva].filter(Boolean).join(" · "))}</span>` : ""}${f.eti ? `<span class="etis">${eti(f)}</span>` : ""}${pq.n}</button>
      <span class="cuanto num">${q ? `<b class="${d && !f.perdido ? "n2" : ""}">${f.tipo === "A_FAVOR" ? "+" : ""}${R.euros(q)}</b>` : ""}${corta ? "" : `<span class="n${t.nivel}">${esc(dia)}</span>`}</span>${t.boton && puede(t) ? `<button type="button" class="b s" data-hacer="${esc(f.id)}">${t.boton}</button>` : ""}</li>`;
  }
  const lista = (l, corta) => `<ul class="fichas">${l.map(f => fila(f, corta)).join("")}</ul>`;
  // ---------- El tablero del taller y el tiempo de cada bici ----------
  const COLS = ["ENTRADA", "EN_MARCHA", "ESPERA_PIEZA", "LISTA"], enTablero = f => f.tipo === "TALLER" && COLS.includes(f.estado);
  const hayReloj = () => D.servidorDesde("2.29.0"), segs = f => R.relojSeg(f, new Date().toISOString()), dura = s => R.duracion(Math.floor(s / 60));
  const previsto = f => R.cuentan(f.trabajos).filter(x => !x.z).reduce((a, x) => a + x.m * x.c, 0);
  function cuentaT(f, poner) {
    const antes = f.estado, dia0 = f.fecha; if (poner && antes !== "EN_MARCHA" && !haz({ op: "estado", ficha: f.id, estado: "EN_MARCHA" })) return;
    const x = haz({ op: "reloj", ficha: f.id, poner: !!poner }), g = D.st.fichas[f.id]; if (!x || x.aviso) return;
    if (!poner) return di(g.reloj && g.reloj.rev ? "Se quedó en marcha demasiado rato. Abre la ficha y pon el tiempo de verdad." : "Parado. Lleva " + dura(segs(g)));
    di("Contando el tiempo", antes === "EN_MARCHA" ? undefined : () => haz({ op: "estado", ficha: f.id, estado: antes, fecha: dia0, sigue: true, deshacer: true, motivo: "Deshecho" }));
  }
  function corrigeT(f) {
    const m = Math.round(((f.reloj || {}).s || 0) / 60);
    dialogo(`<h2>¿Cuánto se ha tardado?</h2><p class="sub">${esc(f.texto)}. En total, contando todos los ratos.</p><div class="dl"><label>Horas<input name="h" type="number" min="0" max="99" class="num" value="${Math.floor(m / 60)}"></label><label>Minutos<input name="m" type="number" min="0" max="59" class="num" value="${m % 60}"></label></div><div class="pie"><button type="button" class="b t" data-r="no">Cancelar</button><button type="button" class="b" data-r="si">Guardar</button></div>`, (r, d) => {
      const v = n => +d.querySelector(`[name=${n}]`).value || 0, min = v("h") * 60 + v("m"); if (haz({ op: "reloj", ficha: f.id, min })) di(min ? "Guardado: " + R.duracion(min) : "Sin tiempo apuntado"); else return false;
    });
  }
  const botonT = f => !hayReloj() || (f.estado !== "ENTRADA" && f.estado !== "EN_MARCHA") ? "" : R.relojCorre(f) ? `<button type="button" class="b s rel on" data-rel="${esc(f.id)}"><i></i>Parar <span class="num" data-seg="${esc(f.id)}">${dura(segs(f))}</span></button>` : `<button type="button" class="b s rel" data-rel="${esc(f.id)}">${segs(f) > 59 ? `Seguir <span class="num">${dura(segs(f))}</span>` : "Empezar"}</button>`;
  function relojHtml(f, an) {
    if (an || f.tipo !== "TALLER" || f.estado === "CITA" || !hayReloj()) return ""; const g = f.reloj || {}, s = segs(f), p = previsto(f), va = R.relojCorre(f); if (f.estado === "ESPERA_PIEZA" && !s && !g.rev) return "";
    return `<div class="sec"><h2>Tiempo</h2>${g.rev ? `<p class="n2">Se quedó en marcha ${dura(g.rev)} seguidas y ese rato no se ha sumado. Pon el tiempo de verdad.</p>` : ""}<p class="tpo num">${s || va ? `<b data-seg="${esc(f.id)}">${dura(s)}</b>` : `<span class="sub">Sin contar.</span>`}${p ? ` <span class="${s / 60 > p ? "n1" : "sub"}">Previsto: ${R.duracion(p)}</span>` : ""}</p><div class="linea">${botonT(f)}<button type="button" class="b t" data-a="tiempo">${s || g.rev ? "Corregir" : "Ponerlo a mano"}</button></div></div>`;
  }
  function tarjetaT(f) {
    const c = cli(f.cliente), t = tocaA(f), quien = c ? nomA(c) : esc(f.clienteTexto || "Sin cliente"), lleva = R.quienes(f, D.st).join(" o "), tarde = f.estado !== "LISTA" && f.entrega && f.entrega < hoy(), d = f.estado === "LISTA" ? Math.max(0, R.resto(f)) : 0;
    const cu = f.estado !== "LISTA" && f.entrega ? (tarde ? "Era para " : "Para ") + (Math.abs(R.dias(f.entrega, hoy())) < 2 && [hoy(), R.sumar(hoy(), 1), R.sumar(hoy(), -1)].includes(f.entrega) ? "" : "el ") + fecha(f.entrega, f.entregaHora) : cuando(f.movido).replace(/^./, x => x.toUpperCase());
    const mv = t.boton && puede(t) ? `<button type="button" class="b s" data-hacer="${esc(f.id)}">${t.boton}</button>` : "";
    const pq = pinta(f);
    return `<li class="tb${S.ficha === f.id ? " aqui" : ""}${tarde ? " tarde" : ""}${R.relojCorre(f) ? " corre" : ""}${pq.c}"${pq.s} draggable="true" data-tb="${esc(f.id)}"><button type="button" class="abre" data-f="${esc(f.id)}"><b>${quien}</b><span>${esc(f.texto)}</span>${f.bici ? `<span class="por">${esc(f.bici)}</span>` : ""}</button>
      <p class="pie-t"><span class="${tarde ? "n2" : f.entrega === hoy() && f.estado !== "LISTA" ? "n1" : ""}">${esc(cu)}</span>${d ? `<b class="num">${R.euros(d)}</b>` : lleva && !pq.c ? `<span>${esc(lleva)}</span>` : ""}</p>${pq.n}${botonT(f) || mv ? `<div class="bts">${botonT(f)}${mv}</div>` : ""}</li>`;
  }
  /** La tarjeta de los demás tableros: quién es, qué es, por qué está ahí, cuánto y su botón. */
  function tarjeta(f, tab, k) {
    const c = cli(f.cliente), t = tocaA(f), quien = c ? nomA(c) : esc(f.clienteTexto || ""), pq = pinta(f), q = tab === "cobros" ? R.sumaCol(tab, f) : f.tipo === "A_FAVOR" ? R.resto(f) : R.sumaCol("presu", f) && R.presuVivo(f) ? R.sumaCol("presu", f) : f.tipo === "PRESUPUESTO" ? f.importe : R.debe(f) || Math.max(0, R.resto(f));
    const cu = f.tipo === "TALLER" && f.entrega && EN_TALLER.includes(f.estado) ? "Para " + (f.entrega === hoy() || f.entrega === R.sumar(hoy(), 1) ? "" : "el ") + fecha(f.entrega) : f.fecha && !R.debe(f) && t.bloque !== "CERRADA" ? fecha(f.fecha, f.hora || "") : cuando(f.movido), bt = (tab === "mio" && f.tipo === "TALLER" ? botonT(f) : "") + (t.boton && puede(t) ? `<button type="button" class="b s" data-hacer="${esc(f.id)}">${t.boton}</button>` : "");
    const por = t.motivo || (tab === "mio" ? R.nombrePaso(f.tipo, f.estado) : "") || (f.proveedor ? (f.estado === "POR_PEDIR" ? "Hay que pedirlo a " : "Pedido a ") + f.proveedor : "");
    return `<li class="tb${S.ficha === f.id ? " aqui" : ""}${pq.c}"${pq.s}${suelta(tab, f) ? ` draggable="true" data-tb="${esc(f.id)}"` : ""}><button type="button" class="abre" data-f="${esc(f.id)}">${quien ? `<b>${quien}</b>` : ""}<span>${esc(f.texto)}</span>${por ? `<span class="por n${t.nivel}">${esc(por)}</span>` : ""}</button>
      <p class="pie-t"><span>${esc(cu.replace(/^./, x => x.toUpperCase()))}</span>${q ? `<b class="num">${R.euros(q)}</b>` : ""}</p>${pq.n}${bt ? `<div class="bts">${bt}</div>` : ""}</li>`;
  }
  /** Lo que se puede hacer arrastrando: { columna: acción }. Lo demás cambia de columna solo, al usar su botón. */
  function suelta(tab, f) {
    if (tab === "pedidos") {
      if (f.espera) return R.papeles(f) ? null : f.espera.mano ? { ESPERA: () => hacer(f.id) } : { PEDIR: () => llega(f) };
      const s = { "PEDIDO.POR_PEDIR": ["ESPERA", "PEDIDO"], "PEDIDO.PEDIDO": ["ENTREGAR", "RECIBIDO"], "PEDIDO.RECIBIDO": ["ESPERA", "PEDIDO"], "ENVIO.POR_PREPARAR": ["ENTREGAR", "PREPARADO"], "VENTA.RESERVADA": ["ENTREGAR", "LISTA"] }[f.tipo + "." + f.estado]; return s ? { [s[0]]: () => mover(f, s[1]) } : null;
    }
    return tab === "presu" && D.whats && R.columna(tab, f, hoy(), aj()) === "HACER" ? { ENVIADO: () => manda(f) } : null;
  }
  const colsHtml = (cs, n) => `<div class="cols" role="group" aria-label="Ir a una columna">${cs.map((c, i) => `<button type="button" data-colir="${c[0]}"${i ? "" : ` aria-current="true"`}>${c[1]} <span class="num">${n[c[0]]}</span></button>`).join("")}</div>`;
  /** El tablero de un apartado. l: sus fichas, ya en orden. */
  function tableroDe(tab, l) {
    const cs = R.TABLEROS[tab].filter(c => WEB || c[0] !== "PAPELES"), h = hoy(), a = aj(), por = {}, n = {}; cs.forEach(c => { por[c[0]] = []; }); l.forEach(f => { const k = R.columna(tab, f, h, a); if (k) por[k].push(f); }); cs.forEach(c => { n[c[0]] = por[c[0]].length; });
    if (tab === "taller") return colsHtml(cs, n) + tableroHtml(l);
    if (tab === "cobros") cs.forEach(c => por[c[0]].sort((x, y) => x.movido.localeCompare(y.movido)));
    return `${colsHtml(cs, n)}<div class="tablero c${cs.length}">${cs.map(c => { const x = por[c[0]], s = x.reduce((z, f) => z + R.sumaCol(tab, f), 0); return `<section data-col="${c[0]}" aria-label="${c[1]}"><h2>${c[1]} <span class="num">${x.length}</span></h2>${s ? `<p class="suma num">${R.euros(s)}</p>` : ""}<ul>${x.map(f => tarjeta(f, tab, c[0])).join("") || `<li class="nada">${tab === "cobros" ? "Nada" : "Ninguno"}</li>`}</ul></section>`; }).join("")}</div>`;
  }
  function tableroHtml(l) {
    const orden = (a, b) => (R.relojCorre(b) - R.relojCorre(a)) || (a.entrega || "9").localeCompare(b.entrega || "9") || a.movido.localeCompare(b.movido);
    return `<div class="tablero">${COLS.map(e => { const x = l.filter(f => f.estado === e).sort(orden); return `<section data-col="${e}" aria-label="${esc(R.nombrePaso("TALLER", e))}"><h2>${R.nombrePaso("TALLER", e)} <span class="num">${x.length}</span></h2><ul>${x.map(tarjetaT).join("") || `<li class="nada">Ninguna</li>`}</ul></section>`; }).join("")}</div>`;
  }
  function pintaHoy() {
    const A = todas().filter(f => f.dudoso || !R.cerrada(f)), v = {}, cuenta = {};
    Object.keys(FIL).forEach(k => { cuenta[k] = A.filter(FIL[k]).length; });
    const conTab = S.tablero && (hayTab() ? !!R.TABLEROS[S.filtro] : S.filtro === "taller"), todo = A.filter(FIL[S.filtro]);
    const l = todo.filter(f => !hayTab() || S.filtro === "mio" || deQuien(f)).filter(f => !conTab || !(hayTab() ? R.columna(S.filtro, f, hoy(), aj()) : enTablero(f))).map(f => ({ f, t: tocaA(f) }));
    const citaHoy = x => x.f.estado === "CITA" && x.f.fecha === hoy(), orden = (a, b) => (b.f.dudoso - a.f.dudoso) || (citaHoy(b) - citaHoy(a)) || (citaHoy(a) && citaHoy(b) ? a.f.hora.localeCompare(b.f.hora) : 0) || (b.t.nivel - a.t.nivel) || (a.f.fecha || a.f.entrega || "9").localeCompare(b.f.fecha || b.f.entrega || "9") || a.f.movido.localeCompare(b.f.movido); l.sort(orden);
    l.forEach(x => { const k = x.f.dudoso ? "TIENDA" : x.t.bloque; (v[k] = v[k] || []).push(x.f); });
    const bloque = (k, t, plegado) => v[k] && v[k].length ? plegado ? `<details class="bloque"${S.luego ? " open" : ""} id="luego"><summary>${t} <span class="num">${v[k].length}</span></summary>${lista(v[k])}</details>` : `<section class="bloque"><h2>${t} <span class="num">${v[k].length}</span></h2>${lista(v[k])}</section>` : "";
    let cab = "", vistas = "";
    if (hayTab() ? R.TABLEROS[S.filtro] : S.filtro === "taller") vistas = `<div class="vistas" role="group" aria-label="Cómo se ve">${[["1", "Tablero"], ["", "Lista"]].map(x => `<button type="button" data-vista="${x[0]}" aria-pressed="${!!x[0] === S.tablero}">${x[1]}</button>`).join("")}</div>${!conTab ? "" : hayTab() ? tableroDe(S.filtro, todo.filter(f => S.filtro === "mio" || deQuien(f)).map(f => ({ f, t: tocaA(f) })).sort(orden).map(x => x.f)) : tableroHtml(A.filter(enTablero))}`;
    if (S.filtro === "cobros") {
      const X = todas(), s = n => X.reduce((a, f) => a + (R.dias(f.movido, hoy()) >= n ? R.debe(f) : 0), 0), per = X.filter(f => f.perdido);
      cab = `<dl class="cuentas num"><div><dt>Os deben</dt><dd>${R.euros(s(0))}</dd></div><div><dt>Más de 30 días</dt><dd>${R.euros(s(30))}</dd></div><div><dt>Más de 90 días</dt><dd>${R.euros(s(90))}</dd></div><div><dt>A favor de clientes</dt><dd>${R.euros(X.reduce((a, f) => a + R.favor(f), 0))}</dd></div></dl>`;
      v.PERDIDO = per;
    }
    if (S.filtro === "presu") {
      const z = R.resumenPresus(D.st, hoy(), 90), desde = R.sumar(hoy(), -90);
      cab = `<dl class="cuentas num"><div><dt>Sin contestar</dt><dd>${z.abiertos}</dd></div><div><dt>Suman</dt><dd>${R.euros(z.suma)}</dd></div><div><dt>Toca preguntar</dt><dd>${z.tocan}</dd></div><div><dt>Dicen que sí</dt><dd>${z.pct === null ? "Sin datos" : z.pct + " %"}</dd></div></dl>${z.pct === null ? "" : `<p class="sub presu-r">Últimos 90 días: ${z.si} que sí (${R.euros(z.sumaSi)}), ${z.no} que no y ${plural(z.archivados, "archivado", "archivados")} sin respuesta.${z.motivos.length ? " Por qué se pierden: " + z.motivos.map(m => `${R.NOES[m[0]].toLowerCase()} (${m[1]})`).join(", ") + "." : ""}</p>`}`;
      v.PRESUNO = todas().filter(f => ["NO", "ARCHIVADO"].includes(R.resultado(f).e) && R.dia(R.resultado(f).fecha) >= desde).sort((a, b) => R.resultado(b).fecha.localeCompare(R.resultado(a).fecha));
    }
    const cuerpo = bloque("TIENDA", "Por hacer") + bloque("CLIENTE", "Esperando al cliente") + bloque("PROVEEDOR", "Esperando al proveedor") + (S.filtro === "todo" || S.filtro === "taller" ? revisionesHtml() : "") + bloque("LUEGO", "Más adelante", true) + (v.PERDIDO && v.PERDIDO.length ? `<section class="bloque"><h2>Dados por perdidos <span class="num">${v.PERDIDO.length}</span></h2>${lista(v.PERDIDO)}</section>` : "");
    const cerrados = v.PRESUNO && v.PRESUNO.length ? `<details class="bloque"><summary>Archivados o que no <span class="num">${v.PRESUNO.length}</span></summary>${lista(v.PRESUNO, 1)}</details>` : "";
    $("#resto").innerHTML = `<details class="bloque dia-m" id="diam"${S.diam ? " open" : ""}><summary>Cómo va el día</summary>${resumenHtml()}</details><div class="filtros" role="group" aria-label="Qué se ve">${[["todo", "Todo"], ["mio", "Lo mío"], ["taller", "Taller"], ["cobros", "Cobros"], ["pedidos", "Pedidos y reservas"], ["presu", "Presupuestos"]].map(([k, n]) => `<button type="button" data-fil="${k}" aria-pressed="${k === S.filtro}">${n}<span class="num">${cuenta[k]}</span></button>`).join("")}</div>${personasHtml(todo)}${cab && conTab ? `<div class="cab-t">${cab}</div>` : cab}${vistas}${cuerpo || (conTab ? "" : `<p class="nada">No hay nada pendiente aquí.</p>`)}${cerrados}`;
  }

  // ---------- Próxima revisión ----------
  const revs = () => D.servidorDesde("2.31.0") ? R.revisiones(D.st, hoy()) : { l: [], mas: 0, todas: [] };
  function revisionesHtml() {
    const r = revs(); if (!r.l.length) return "";
    return `<section class="bloque rev"><h2>Toca revisión <span class="num">${r.l.length}</span></h2><p class="sub">Clientes a los que podéis escribir. No se manda nada solo.${r.mas ? ` ${r.mas === 1 ? "Hay otra, que saldrá" : `Hay ${r.mas} más, que irán saliendo`} los próximos días.` : ""}${D.whats ? "" : " " + SOLO_TERMINAL}</p><ul class="fichas">${r.l.map(x => { const f = D.st.fichas[x.ficha], c = cli(x.cliente); return `<li class="fila${S.ficha === f.id ? " aqui" : ""}">${ico("REVISION")}<button type="button" class="abre" data-f="${esc(f.id)}"><b>${nomA(c)}</b><span>${esc(f.bici || "Bici sin apuntar")}</span><span class="por">${esc(x.que)}, hace ${esc(x.hace)}</span></button>${D.whats ? `<button type="button" class="b s" data-rev="${esc(f.id)}">Avisar</button>` : ""}</li>`; }).join("")}</ul></section>`;
  }
  const conAno = k => esc(new Date(k + "T12:00:00").toLocaleDateString("es-ES", { day: "numeric", month: "long", year: "numeric" }));
  const quienYcuando = x => `${x.por ? esc(x.por) + ", " : ""}${fecha(x.f, 1)}`;
  /** En una bici entregada: si le toca revisión, qué se hizo con el aviso o si no quiere avisos. */
  function revHtml(f, an) {
    const c = cli(f.cliente); if (an || !c || c.borrado || f.tipo !== "TALLER" || f.estado !== "ENTREGADA" || !D.servidorDesde("2.31.0") || (!aj().revisiones.ver && !f.rev)) return "";
    const x = R.revisionDe(f, aj()); if (!x && !f.rev) return ""; const toca = !f.rev && revs().todas.includes(f.id);
    const t = f.rev ? (f.rev.no ? "Esta vez no se le avisa. " : "Avisado por WhatsApp. ") + quienYcuando(f.rev) + "." : c.noRev ? "No quiere que le avisemos de las revisiones. " + quienYcuando(c.noRev) + "." : toca ? `Ya le toca. ${esc(x.que)}, entregada el ${conAno(x.dia)}.` : x.vence > hoy() ? `Le toca el ${conAno(x.vence)}. Saldrá en Hoy.` : ""; if (!t) return "";
    return `<div class="sec"><h2>Próxima revisión</h2><p class="sub">${t}</p><div class="linea">${toca && D.whats ? `<button type="button" class="b" data-rev="${esc(f.id)}">Avisar por WhatsApp</button>` : ""}${toca ? `<button type="button" class="b s" data-a="revNo">Esta vez no</button>` : ""}${f.rev ? `<button type="button" class="b t" data-a="revOtra">Deshacer</button>` : ""}${c.noRev ? `<button type="button" class="b s" data-a="avisosSi">Vuelve a querer avisos</button>` : `<button type="button" class="b s" data-a="avisosNo">No quiere avisos</button>`}</div>${toca && !D.whats ? `<p class="sub">${SOLO_TERMINAL}</p>` : ""}</div>`;
  }
  const revAviso = (f, no) => { if (haz({ op: "revAviso", ficha: f.id, no: !!no })) di(no ? "Esta vez no se le avisa" : D.DEMO ? "Aviso apuntado. En la demostración no se abre WhatsApp" : "Aviso apuntado", () => haz({ op: "revAviso", ficha: f.id, quitar: true })); };
  function avisosCli(id, no) { if (haz({ op: "clienteAvisos", id, no })) di(no ? "Apuntado: no se le avisa de las revisiones" : "Apuntado: vuelve a querer avisos", () => haz({ op: "clienteAvisos", id, no: !no })); }

  // ---------- Incentivos: el reto del mes ----------
  let retoC = ["", null];
  const hayReto = () => { const a = R.retoDe(D.st); return !!a && D.servidorDesde("2.27.0") && (a.ver || D.admin); };
  /** Se calcula una vez por cambio, no cada vez que se pinta la pantalla. */
  function retoMes(mes) {
    const st = D.st, X = todas(), k = [hoy(), X.length, Object.keys(st.movs).length, X.reduce((a, f) => f.movido > a ? f.movido : a, ""), X.reduce((a, f) => a + (f.cobrado || 0) + (f.importe || 0), 0), JSON.stringify([st.ajustes.reto || 0, st.ajustes.resenas || 0])].join("|");
    if (retoC[0] !== k) retoC = [k, {}]; return retoC[1][mes] = retoC[1][mes] || R.reto(st, hoy(), mes);
  }
  const redondo = c => R.euros(Math.ceil(c / 100) * 100), mesNom = m => MESES_L[+m.slice(5) - 1];
  const MESES_L = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
  // De fuera adentro: mano de obra, lo que os deben, presupuestos y, si lo hay, el variable del mes.
  const partes = r => [r.meta ? Math.min(1, r.mano / r.meta) : 0, r.ok.debe ? 1 : Math.max(.04, r.antes / r.debe), r.ok.presu ? 1 : r.pct === null || !r.presu ? 0 : Math.min(1, r.pct / r.presu) * Math.min(1, r.enviados / r.min)].concat(r.varia ? [Math.max(0, Math.min(1, (r.resenas || 0) / r.varia.meta))] : []);
  const anillos = v => { const aro = (i, rad) => { const l = 2 * Math.PI * rad; return `<circle class="ar${i} fondo" cx="60" cy="60" r="${rad}"/>${v[i] ? `<circle class="ar${i}" cx="60" cy="60" r="${rad}" stroke-dasharray="${(l * v[i]).toFixed(1)} ${(l + 1).toFixed(1)}" transform="rotate(-90 60 60)"/>` : ""}`; }; return `<svg viewBox="0 0 120 120" aria-hidden="true">${(v.length > 3 ? [53, 40, 27, 14] : [52, 38, 24]).map((x, i) => aro(i, x)).join("")}</svg>`; };
  function pintaIncentivos() {
    const z = $("#resto"); if (!hayReto()) { z.innerHTML = `<p class="nada">Ahora mismo no hay ningún reto en marcha.</p>`; return; }
    const aj = R.retoDe(D.st), mes = hoy().slice(0, 7), ob = R.retoEn(D.st, mes), solo = aj.ver ? "" : `<p class="ojo">De momento solo lo ve administración. Se enseña al equipo en Ajustes.</p>`, o = ob || aj.l[0];
    const r = retoMes(mes), rv = R.variaEn(D.st, ob ? mes : o.d), nR = Math.max(0, r.resenas || 0), gR = D.st.ajustes.resenas, v = ob ? partes(r) : [0, 0, 0].concat(rv ? [Math.min(1, nR / rv.meta)] : []), f = Math.max(0, r.meta - r.mano), sube = r.debe - r.antes;
    const barra = (i, ok, t, val, sub) => `<li class="${ok ? "ok" : ""}"><div class="lin"><b>${t}</b>${ok ? `<em>Conseguido</em>` : ""}</div><div class="val num">${val}</div><div class="ba" aria-hidden="true"><i class="b${i}" style="width:${Math.round(v[i] * 100)}%"></i></div><small>${sub}</small></li>`;
    const faltaP = Math.max(0, r.min - r.enviados), tot = o.premio ? `${R.euros(o.premio)} para cada uno` : "Objetivo del equipo";
    const frase = !ob ? `Empieza el 1 de ${mesNom(o.d)}. Hasta entonces, dejad apuntado todo lo que os deben para salir con la cuenta al día.`
      : r.todo ? "Ahora mismo lo tenéis. Mantenedlo hasta fin de mes."
      : f ? `Faltan <b class="num">${redondo(f)}</b> de mano de obra${r.dias > 1 ? `, unos <b class="num">${redondo(f / r.dias)}</b> por día de taller` : ""}.` : "La mano de obra ya está. Queda lo que no pone «Conseguido».";
    // Lo que se puede hacer hoy mismo para acercarse.
    const X = todas(), li = X.filter(x => x.tipo === "TALLER" && x.estado === "LISTA"), mano = li.reduce((a, x) => a + (R.manoDe(x) || 0), 0), de = X.filter(x => R.debe(x) > 0), H = [];
    if (li.length) H.push(["taller", `${plural(li.length, "bici lista", "bicis listas")} por entregar y cobrar`, mano ? `Suman ${R.euros(mano)} de mano de obra` : "Avisad para que vengan a por ellas"]);
    if (r.tocan) H.push(["presu", r.tocan === 1 ? "Toca preguntar por 1 presupuesto" : `Toca preguntar por ${r.tocan} presupuestos`, "Cada sí sube el porcentaje de aceptados"]);
    if (de.length) H.push(["cobros", `${plural(de.length, "cobro pendiente", "cobros pendientes")}`, `Os deben ${R.euros(de.reduce((a, x) => a + R.debe(x), 0))}`]);
    if (rv && urlResena()) H.push(["resena", "Pedir una reseña a un cliente", "Elige el cliente y se abre WhatsApp"]);
    const sin = ob ? r.sin.slice(0, 5).map(id => D.st.fichas[id]).filter(Boolean) : [];
    const ant = aj.l.length ? [1, 2, 3, 4, 5, 6].map(n => { const d = new Date(+mes.slice(0, 4), +mes.slice(5) - 1 - n, 1); return d.getFullYear() + "-" + ("0" + (d.getMonth() + 1)).slice(-2); }).filter(m => R.retoEn(D.st, m)).map(retoMes) : [];
    z.innerHTML = `${solo}<section class="reto" aria-label="Reto del mes">${anillos(v)}<div><p class="sub">Reto de ${mesNom(ob ? mes : o.d)}</p><h2>${tot}</h2><p>${frase}</p></div></section>
      <ul class="metas${rv ? " cuatro" : ""}">${ob ? barra(0, r.ok.mano, "Mano de obra cobrada", `${R.euros(r.mano)} <span>de ${R.euros(r.meta)}</span>`, "Suma al entregar la bici y cobrarla entera, con IVA y sin las piezas.")
        + barra(1, r.ok.debe, "Que no crezca lo que os deben", `${R.euros(r.debe)} <span>${"de " + R.euros(r.antes) + " como mucho"}</span>`, `${sube > 0 ? `Hay que cobrar ${R.euros(sube)} más. ` : ""}El tope es lo que os debían al acabar ${mesNom(R.sumar(mes + "-01", -1).slice(0, 7))}.`)
        + barra(2, r.ok.presu, "Presupuestos aceptados", `${r.pct === null ? "Sin datos" : r.pct + " %"} <span>de ${r.presu} %</span>`, `Aceptados ${r.si}, enviados ${r.enviados}. ${faltaP ? `Hay que enviar ${r.min} este mes: ${faltaP === 1 ? "falta 1" : "faltan " + faltaP}.` : `Mínimo de ${r.min} cumplido.`}`)
        : [["Mano de obra cobrada", R.euros(o.meta), "Suma al entregar la bici y cobrarla entera, con IVA y sin las piezas."], ["Que no crezca lo que os deben", `${R.euros(r.debe)} <span>os deben ahora</span>`, `El tope será lo que os deban al acabar ${mesNom(R.sumar(o.d + "-01", -1).slice(0, 7))}.`], ["Presupuestos aceptados", o.presu + " %", `Hay que enviar al menos ${o.min} en el mes.`]].map((x, i) => `<li><div class="lin"><b>${x[0]}</b></div><div class="val num">${x[1]}</div><div class="ba" aria-hidden="true"><i class="b${i}" style="width:0"></i></div><small>${x[2]}</small></li>`).join("")}${rv ? barra(3, ob && r.ok.varia, "Reseñas nuevas en Google", `${r.resenas === null ? "Sin datos" : nR} <span>de ${rv.meta}</span>`, (ob ? `Es el objetivo de ${mesNom(mes)}. ` : `De prueba: el 1 de ${mesNom(o.d)} empieza de cero. `) + (gR ? `En total hay ${gR.t}. Mirado ${R.dia(gR.f) === hoy() ? "hoy" : "el " + fechaLarga(R.dia(gR.f))}.` : "Todavía no ha llegado el dato de Google.")) : ""}</ul>
      ${ob && r.conFecha ? `<p class="reto-p">Entregadas en la fecha prometida: <b class="num">${r.aTiempo} de ${r.conFecha}</b>. No cuenta para el premio, pero los clientes lo notan.</p>` : ""}
      ${H.length ? `<section class="bloque"><h2>Lo que os acerca hoy</h2><ul class="acerca">${H.map(x => `<li><button type="button" data-ir="${x[0]}"><span><b>${x[1]}</b><small>${x[2]}</small></span><i aria-hidden="true"></i></button></li>`).join("")}</ul></section>` : ""}
      ${sin.length ? `<section class="bloque"><h2>No suman por falta de detalle <span class="num">${r.sinSaber}</span></h2><p class="sub">Solo tienen el total. Ponedles los trabajos y contarán.</p>${lista(sin, 1)}</section>` : ""}
      ${ant.length ? `<section class="bloque"><h2>Meses anteriores</h2><ul class="antes">${ant.map(x => `<li><b>${mesNom(x.mes).replace(/^./, c => c.toUpperCase())}</b><span class="num">${R.euros(x.mano)} de ${R.euros(x.meta)}</span>${x.todo ? `<em>Conseguido</em>` : `<span class="sub">Faltó: ${[!x.ok.mano && "mano de obra", !x.ok.debe && "cobrar deudas", !x.ok.presu && "presupuestos", x.ok.varia === false && "reseñas"].filter(Boolean).join(", ")}</span>`}</li>`).join("")}</ul></section>` : ""}
      <details class="bloque reglas"><summary>Cómo se cuenta</summary><ul><li>Es un reto de equipo: se consigue entre todos y tiene que cumplirse todo al acabar el mes.</li><li>Solo cuenta lo que está apuntado aquí.</li><li>Una deuda dada por perdida sigue contando como deuda.</li><li>El porcentaje es el de aceptados en el mes sobre enviados en el mes. Mandar otra vez el mismo no cuenta dos veces.</li>${rv ? "<li>Las reseñas son las que hay en Google menos las que había al empezar el mes. Si Google quita alguna, baja.</li><li>Pedid la reseña a todos los clientes por igual, sin dar nada a cambio y sin decirles qué poner.</li>" : ""}</ul></details>`;
  }

  // ---------- Apuntar paso a paso ----------
  const COSAS = {
    rep: ["TALLER", "", "Dejan una bici para reparar", "¿Qué hay que hacerle?"], cita: ["TALLER", "CITA", "Quieren cita de taller", "¿Qué hay que hacerle?"],
    debe: ["VENTA", "ENTREGADA", "Se lleva algo sin pagar", "¿Qué se lleva?"], reserva: ["VENTA", "", "Guardar algo para un cliente", "¿Qué le guardáis?"],
    pedido: ["PEDIDO", "", "Hay que pedir algo", "¿Qué hay que pedir?"], presu: ["PRESUPUESTO", "", "Pide un presupuesto", "¿De qué?"],
    garantia: ["GARANTIA", "", "Una garantía", "¿Qué le pasa?"], favor: ["A_FAVOR", "", "Le debemos dinero", "¿Por qué?"], montaje: ["TAREA", "", "Montar bicis para la exposición", ""], tarea: ["TAREA", "", "Recordar algo", "¿Qué hay que recordar?"]
  };
  function nuevo(cliente) {
    dialogo(`<h2>¿Qué ha pasado?</h2><ul class="cosas">${Object.keys(COSAS).map(k => `<li><button type="button" data-r="${k}">${ico(COSAS[k][0])}${COSAS[k][2]}</button></li>`).join("")}</ul><div class="pie">${cliente ? "" : `<button type="button" class="b t" data-r="linea">${S.linea ? "Quitar la casilla rápida" : "Prefiero escribirlo en una línea"}</button>`}<button type="button" class="b t" data-r="no">Cancelar</button></div>`, k => {
      if (k === "linea") { S.linea = !S.linea; P.almacen.set("tiendaLinea", S.linea); $("#lista").dataset.tab = ""; location.hash = "#hoy"; pintaTodo(); if (S.linea) setTimeout(() => $("#frase").focus(), 0); return; }
      setTimeout(() => formulario(k, { cliente }), 0);
    });
  }
  const proximos = n => { const l = []; for (let i = 0; i < 60 && l.length < n; i++) { const k = R.sumar(hoy(), i); if (R.horasDia(R.agendaDe(D.st), k).length) l.push(k); } return l; };
  const pasada = (k, h) => k === hoy() && h < new Date().toTimeString().slice(0, 5);
  const libresDe = (k, oc) => R.huecosDia(D.st, k, oc).filter(x => x.libres > 0 && !pasada(k, x.hora));
  const diaLargo = k => k === hoy() ? "Hoy" : k === R.sumar(hoy(), 1) ? "Mañana" : new Date(k + "T12:00:00").toLocaleDateString("es-ES", { weekday: "long", day: "numeric", month: "short" }).replace(/^./, x => x.toUpperCase());
  // ---------- Trabajos con su precio y su tiempo ----------
  const tarifa = () => TF.lista(D.st.ajustes.tarifa), tiempo = m => m ? R.duracion(m) : "sin tiempo";
  const RATOS = [30, 60, 90, 120, 150, 180, 240, 300, 360, 420, 480], vacioT = () => ({ trabajos: [], tbici: "", elec: false, minutos: 0 }), deFicha = f => ({ trabajos: R.cuentan(f.trabajos).map(x => Object.assign({}, x)), tbici: f.tbici || "", elec: !!f.elec, minutos: f.minutos || 0 });
  const minE = E => E.minutos || R.minutosLista(E.trabajos, E.elec);
  const franjaTxt = l => R.franjas(D.st, l).reduce((a, x) => { const u = a[a.length - 1]; if (u && u.d === x[0]) u.t.push(`de ${x[1]} a ${x[2]}`); else a.push({ d: x[0], t: [`de ${x[1]} a ${x[2]}`] }); return a; }, []).map(x => (x.d === hoy() ? "hoy" : x.d === R.sumar(hoy(), 1) ? "mañana" : fechaLarga(x.d)) + " " + x.t.join(" y ")).join("; ");
  /** Buscador de trabajos y piezas, con lo apuntado y la suma. Todo pasa dentro de z; E se va rellenando. Devuelve una función que apunta la pieza que se haya quedado escrita sin añadir. */
  const PZ = window.TiendaPiezas, conCaja = () => !!PZ && PZ.hay(), deArt = f => f.tipo === "VENTA" || f.tipo === "PEDIDO", tono = a => a ? `<small class="pz-${a.tono || "si"}">${esc(a.t)}</small>` : "";
  /** Pasos en los que la caja ya le tiene apartadas las piezas a la ficha. */
  const APARTA = { TALLER: ["ENTRADA", "EN_MARCHA", "ESPERA_PIEZA", "LISTA", "ENTREGADA"], VENTA: ["RESERVADA", "LISTA", "ENTREGADA"], PEDIDO: ["RECIBIDO", "ENTREGADA"] };
  /** m: { art: solo artículos, sin mano de obra; f: la ficha que ya está guardada }. */
  function eligeTrabajos(z, E, alCambiar, corto, m0) {
    let q = "", abierto = ""; const { art, f: fg } = m0 || {}, era = {}; if (fg && (APARTA[fg.tipo] || []).includes(fg.estado)) R.cuentan(fg.trabajos).forEach(x => { era[x.id] = (era[x.id] || 0) + x.c; });
    const nuevasDe = i => E.trabajos.filter(x => x.id === i).reduce((a, x) => a + x.c, 0) - (corto ? 0 : era[i] || 0);
    z.className = "tj"; z.innerHTML = `<div class="fichitas chicas tj-tipo" role="group" aria-label="Tipo de bici"></div><input type="search" class="tj-q" autocomplete="off" placeholder="Busca el trabajo: radio, frenos, revisión…" aria-label="Buscar un trabajo"><div class="tj-l"></div><fieldset class="tj-pz"><legend>${art ? "Artículos" : "Piezas a cambiar"}</legend><label>${art ? "Artículo" : "Pieza"}<input data-pzn autocomplete="off" maxlength="120" placeholder="Cadena, cubierta, pastillas…"></label><label>Precio €<input data-pzp class="num" inputmode="decimal" autocomplete="off" placeholder="0"></label><button type="button" class="b s" data-pieza>Añadir ${art ? "a mano" : "pieza"}</button></fieldset><div class="tj-l pz-l" aria-live="polite"></div><div class="tj-m"></div>`; if (art) z.querySelectorAll(".tj-tipo, .tj-q").forEach(x => { x.hidden = true; });
    const L1 = z.querySelector(".tj-l"), M = z.querySelector(".tj-m"), T = z.querySelector(".tj-tipo");
    const boton = t => { const [p, m] = TF.precio(t, E.tbici, E.elec), n = E.trabajos.filter(x => x.id === t.id).reduce((a, x) => a + x.c, 0); return `<li><button type="button" data-pon="${esc(t.id)}"><span><b>${esc(t.n)}</b>${t.inc ? `<small>${esc(t.inc)}</small>` : ""}</span><span class="num">${R.euros(p)}<small>${tiempo(m)}${n ? ` · <b>${n > 1 ? "puesto " + n + " veces" : "puesto"}</b>` : ""}</small></span></button></li>`; };
    function pintaT() { T.innerHTML = Object.keys(R.TBICI).map(k => `<button type="button" data-tb="${k}" aria-pressed="${E.tbici === k}">${R.TBICI[k]}</button>`).join("") + `<button type="button" data-elec aria-pressed="${E.elec}">Es eléctrica</button>`; }
    const PN = z.querySelector("[data-pzn]"), PL = z.querySelector(".pz-l");
    /** Lo que hay en la caja con lo que se va escribiendo. Sin caja no sale nada y se escribe a mano. */
    function pintaP() {
      if (conCaja()) PN.placeholder = "Nombre, referencia o código"; const v = PN.value.trim(), l = v && conCaja() ? PZ.busca(v, 8) : [];
      PL.innerHTML = l.length ? `<ul>${l.map(x => `<li><button type="button" data-ponpz="${esc(x.id)}"><span><b>${esc(x.n)}</b><small>${esc(x.ref)}</small></span><span class="num">${R.euros(x.p)}${tono(PZ.quedan(x))}</span></button></li>`).join("")}</ul>${PZ.vieja ? `<p class="sub">Cantidades de las ${PZ.vieja}.</p>` : ""}` : v && conCaja() ? `<p class="sub">No está en la caja. Pon el precio y añádela a mano.</p>` : "";
    }
    function ponPz(x) {
      const ya = E.trabajos.find(y => y.id === x.id && y.p === x.p); if (ya) ya.c = Math.min(50, ya.c + 1); else if (E.trabajos.length >= 40) return di("Ya hay 40 trabajos y piezas en esta ficha."); else E.trabajos.push({ k: D.id("p"), id: x.id, n: R.limpio(x.n, 120), p: x.p, m: 0, c: 1, z: 1 });
      PN.value = z.querySelector("[data-pzp]").value = ""; pintaP(); pintaM(); PN.focus();
    }
    function pintaL() {
      if (art) return;
      const l = tarifa().filter(t => TF.vale(t, E.tbici, E.elec));
      if (q.trim()) { const v = TF.busca(l, q); L1.innerHTML = `<ul>${v.slice(0, 12).map(boton).join("")}<li><button type="button" data-otro><span><b>Otra cosa: «${esc(q.trim())}»</b></span><span class="num">Precio a mano</span></button></li></ul>`; return; }
      L1.innerHTML = TF.grupos.concat([["propios", "Vuestros"]]).map(g => { const v = l.filter(t => t.g === g[0]); return v.length ? `<details data-g="${g[0]}" ${abierto === g[0] ? "open" : ""}><summary>${g[1]}</summary><ul>${v.map(boton).join("")}</ul></details>` : ""; }).join("");
    }
    function pintaM() {
      const m = R.minutosLista(E.trabajos, E.elec), pz = E.trabajos.filter(x => x.z), mano = E.trabajos.filter(x => !x.z), mar = m && (E.elec || mano.length > 3);
      M.innerHTML = E.trabajos.length ? `<ul class="tj-p">${mano.concat(pz).map(x => `<li><div><b>${esc(x.n)}</b><small>${x.z ? (PZ && PZ.de(x.id) ? esc(PZ.de(x.id).ref) : art ? "A mano" : "Pieza") : tiempo(x.m * x.c)}</small>${x.z && conCaja() && !(fg && fg.tipo === "PEDIDO") && !(m0 && m0.pedido) ? tono(PZ.aviso(x.id, nuevasDe(x.id))) : ""}</div><label>Cuántos<input type="number" min="1" max="50" value="${x.c}" data-c1="${esc(x.k)}"></label><label>Precio €<input inputmode="decimal" class="num" value="${enCaja(x.p) || "0"}" data-p1="${esc(x.k)}"></label><button type="button" class="x" data-sin="${esc(x.k)}" aria-label="Quitar ${esc(x.n)}">${ico("cerrar")}</button></li>`).join("")}</ul>
        ${pz.length && mano.length ? `<div class="din num"><span>Mano de obra</span><span>${R.euros(R.sumaLista(mano))}</span></div><div class="din num"><span>Piezas</span><span>${R.euros(R.sumaLista(pz))}</span></div>` : ""}<div class="din total num"><span>${corto ? "Se añade" : "Total"}, IVA incluido</span><span>${R.euros(R.sumaLista(E.trabajos))}</span></div>
        ${corto || !mano.length ? "" : `<label class="tj-t">Tiempo de taller${mar ? ` (lleva 30 min de margen por ${E.elec ? "ser eléctrica" : "ser más de tres trabajos"})` : ""}<select data-min><option value="0">${tiempo(m)}, el calculado</option>${RATOS.concat(E.minutos && !RATOS.includes(E.minutos) ? [E.minutos] : []).sort((a, b) => a - b).map(n => `<option value="${n}" ${E.minutos === n ? "selected" : ""}>${tiempo(n)}</option>`).join("")}</select></label>`}` : "";
      if (alCambiar) alCambiar();
    }
    const pon = t => { const [p, m] = TF.precio(t, E.tbici, E.elec), ya = E.trabajos.find(x => x.id === t.id); if (ya) ya.c = Math.min(50, ya.c + 1); else if (E.trabajos.length < 40) E.trabajos.push({ k: D.id("t"), id: t.id, n: t.n, p, m, c: 1 }); else return di("Ya hay 40 trabajos y piezas en esta ficha."); pintaL(); pintaM(); };
    const pieza = () => {
      const n = z.querySelector("[data-pzn]"), p = z.querySelector("[data-pzp]"), v = cent(p.value); if (!n.value.trim() && !p.value.trim()) return true;
      if (!n.value.trim()) { di("Escribe qué pieza es."); n.focus(); return false; } if (v === null || !p.value.trim()) { di("Pon el precio de la pieza, por ejemplo 45 o 45,50."); p.focus(); return false; }
      if (E.trabajos.length >= 40) { di("Ya hay 40 trabajos y piezas en esta ficha."); return false; }
      E.trabajos.push({ k: D.id("p"), id: "", n: R.limpio(n.value, 120), p: v, m: 0, c: 1, z: 1 }); n.value = p.value = ""; pintaP(); pintaM(); return true;
    };
    PN.addEventListener("input", pintaP);
    z.addEventListener("keydown", e => { if (e.key === "Enter" && e.target === PN && conCaja() && !z.querySelector("[data-pzp]").value.trim()) { const v = PN.value.trim(), l = v ? PZ.busca(v, 2) : [], x = v && (PZ.exacta(v) || (l.length === 1 ? l[0] : null)); if (x) { e.preventDefault(); return ponPz(x); } if (l.length) { e.preventDefault(); return; } } if (e.key === "Enter" && (e.target.dataset.pzn !== undefined || e.target.dataset.pzp !== undefined)) { e.preventDefault(); if (pieza()) z.querySelector("[data-pzn]").focus(); } });
    const cambiaTipo = f => { const A = tarifa(), de = x => A.find(t => t.id === x.id), era = E.trabajos.map(x => { const t = de(x); return t ? TF.precio(t, E.tbici, E.elec) : null; }); f(); E.trabajos.forEach((x, i) => { if (!era[i]) return; const n = TF.precio(de(x), E.tbici, E.elec); if (x.p === era[i][0]) x.p = n[0]; if (x.m === era[i][1]) x.m = n[1]; }); pintaT(); pintaL(); pintaM(); };
    z.addEventListener("click", e => {
      const b = e.target.closest("button"); if (!b) return; const d = b.dataset;
      if (d.tb) cambiaTipo(() => { E.tbici = E.tbici === d.tb ? "" : d.tb; }); else if (d.elec !== undefined) cambiaTipo(() => { E.elec = !E.elec; });
      else if (d.pon) { const t = tarifa().find(x => x.id === d.pon); if (t) { if (q) { q = ""; z.querySelector(".tj-q").value = ""; } pon(t); } }
      else if (d.ponpz) { const x = PZ.de(d.ponpz); if (x) ponPz(x); }
      else if (d.pieza !== undefined) { if (pieza()) z.querySelector("[data-pzn]").focus(); }
      else if (d.otro !== undefined) { E.trabajos.push({ k: D.id("t"), id: "", n: R.limpio(q, 120), p: 0, m: 0, c: 1 }); q = ""; z.querySelector(".tj-q").value = ""; pintaL(); pintaM(); const i = [...M.querySelectorAll("[data-p1]")].find(y => y.dataset.p1 === E.trabajos[E.trabajos.length - 1].k); if (i) { i.focus(); i.select(); } }
      else if (d.sin) { E.trabajos = E.trabajos.filter(x => x.k !== d.sin); pintaL(); pintaM(); }
    });
    z.addEventListener("toggle", e => { if (e.target.open) { abierto = e.target.dataset.g; z.querySelectorAll("details").forEach(x => { if (x !== e.target) x.open = false; }); } else if (abierto === e.target.dataset.g) abierto = ""; }, true);
    z.querySelector(".tj-q").oninput = e => { q = e.target.value; pintaL(); };
    z.addEventListener("change", e => {
      const t = e.target, x = E.trabajos.find(y => y.k === (t.dataset.c1 || t.dataset.p1));
      if (t.dataset.min !== undefined) E.minutos = +t.value;
      else if (x && t.dataset.c1) x.c = Math.max(1, Math.min(50, Math.round(+t.value) || 1));
      else if (x && t.dataset.p1) { const v = cent(t.value); if (v === null) di("El importe no se entiende. Escríbelo como 45 o 45,50."); else x.p = v; }
      else return; pintaM();
    });
    pintaT(); pintaL(); pintaM(); pintaP(); if (PZ) PZ.carga(true).then(() => { if (z.isConnected) { pintaP(); if (!M.contains(document.activeElement)) pintaM(); } }); return pieza;
  }
  /** Día y hora en que se hace. V = { dia, hora, tocado }. Propone el primer sitio en el que cabe entera. */
  function pideSitio(z, E, V, menos, alCambiar) {
    const desde = () => new Date().toTimeString().slice(0, 5);
    function pinta() {
      const m = minE(E); if (!m) { z.innerHTML = ""; if (!V.tocado) V.dia = V.hora = ""; if (alCambiar) alCambiar([]); return; }
      const oc = R.ocupacion(D.st, menos);
      if (!V.tocado) { const s = R.primerSitio(D.st, hoy(), desde(), m, menos); V.dia = s ? s[0] : ""; V.hora = s ? s[1] : ""; }
      const horas = k => R.horasDia(R.agendaDe(D.st), k).filter(h => !pasada(k, h) && R.cabe(D.st, k, h, m, menos, oc)), ds = proximos(20).filter(k => k === V.dia || horas(k).length), hs = V.dia ? horas(V.dia) : [];
      const suelta = V.dia && V.hora && !R.cabe(D.st, V.dia, V.hora, m, menos, oc); if (V.dia && V.hora && !hs.includes(V.hora)) hs.push(V.hora); const t = V.dia && V.hora ? R.tramos(D.st, V.dia, V.hora, m) : [];
      z.innerHTML = `<fieldset class="para"><legend>¿Cuándo se hace? Reserva ${tiempo(m)} de taller</legend><div class="dl"><label>Día<select data-sd><option value="">Sin reservar</option>${(V.dia && !ds.includes(V.dia) ? [V.dia] : []).concat(ds).map(k => `<option value="${k}" ${k === V.dia ? "selected" : ""}>${diaLargo(k)}</option>`).join("")}</select></label>${V.dia ? `<label>Empieza a las<select data-sh>${hs.sort().map(h => `<option ${h === V.hora ? "selected" : ""}>${h}</option>`).join("")}</select></label>` : ""}</div>${t.length ? `<p class="${suelta ? "ojo" : "sub"} tj-f">${suelta ? "Se pisa con otra reparación. " : ""}Ocupa ${esc(franjaTxt(t))}.</p>` : `<p class="sub tj-f">${WEB ? "Sin reservar, la web seguirá ofreciendo esas horas." : "Sin reservar, esas horas siguen libres."}</p>`}</fieldset>`;
      if (alCambiar) alCambiar(t);
    }
    z.addEventListener("change", e => {
      const d = e.target.dataset; if (d.sd === undefined && d.sh === undefined) return; V.tocado = true;
      if (d.sd !== undefined) { V.dia = e.target.value; const s = V.dia && R.primerSitio(D.st, V.dia, V.dia === hoy() ? desde() : "", minE(E), menos); V.hora = s && s[0] === V.dia ? s[1] : V.dia ? R.horasDia(R.agendaDe(D.st), V.dia)[0] || "" : ""; if (!V.hora) V.dia = ""; } else V.hora = e.target.value;
      pinta();
    });
    pinta(); return pinta;
  }
  /** Trabajos de una ficha que ya existe. */
  function trabajosDe(f) {
    const E = deFicha(f), art = deArt(f), taller = f.tipo === "TALLER", cita = f.estado === "CITA", activa = taller && (f.estado === "ENTRADA" || f.estado === "EN_MARCHA" || f.estado === "ESPERA_PIEZA"), antes = R.firmaTrabajos(f.trabajos), V = { dia: f.rdia || "", hora: f.rhora || "", tocado: !!f.rdia && f.rdia >= hoy() };
    if (!E.trabajos.length && f.importe) E.trabajos.push({ k: D.id("t"), id: "", n: "Lo que ya estaba apuntado", p: f.importe, m: 0, c: 1, ...(art ? { z: 1 } : {}) });
    let sitio = null, remata = null;
    const d = dialogo(`<h2>${art ? "Artículos" : "Trabajos y piezas"}</h2><p class="sub">${esc([nomT(cli(f.cliente)), f.bici].filter(Boolean).join(" · "))}</p><div class="tj-z"></div><div class="tj-s"></div><div class="pie"><button type="button" class="b t" data-r="no">Cancelar</button>${D.whats && !art && (E.trabajos.length || taller) ? `<button type="button" class="b s" data-r="manda">Guardar y mandar</button>` : ""}<button type="button" class="b" data-r="si">Guardar</button></div>`, a => {
      if (!remata()) return false;
      if (a === "manda" && !E.trabajos.length) { di("Apunta al menos un trabajo o una pieza."); return false; }
      const o = Object.assign({ op: "trabajos", ficha: f.id, antes }, E); if (activa) { o.rdia = V.dia; o.rhora = V.hora; }
      const x = haz(o); if (!x) return; if (!x.aviso) di("Guardado"); if (a === "manda") setTimeout(() => avisa(D.st.fichas[f.id], null, "PRESU_TALLER"), 0);
    });
    d.classList.add("larga"); remata = eligeTrabajos(d.querySelector(".tj-z"), E, () => { if (sitio) sitio(); else if (cita) d.querySelector(".tj-s").innerHTML = minE(E) && f.fecha && f.hora ? `<p class="${R.cabe(D.st, f.fecha, f.hora, minE(E), f.id) ? "sub" : "ojo"}">${R.cabe(D.st, f.fecha, f.hora, minE(E), f.id) ? "" : "Se pisa con otra reparación. "}Ocupa ${esc(franjaTxt(R.tramos(D.st, f.fecha, f.hora, minE(E))))}.</p>` : ""; }, false, { art, f });
    if (activa) sitio = pideSitio(d.querySelector(".tj-s"), E, V, f.id);
  }
  /** Al ponerse con la bici sale algo más. Se suma a lo que había y se le puede preguntar al cliente. */
  function algoMas(f) {
    const E = Object.assign(vacioT(), { tbici: f.tbici || "", elec: !!f.elec }), pide = D.whats && f.cliente, conF = conFotos(f), M = new Map(); let remata = null, fotosZ = null;
    const d = dialogo(`<h2>Añadir a la reparación</h2><p class="sub">${esc([nomT(cli(f.cliente)), f.bici].filter(Boolean).join(" · "))}. Ahora suma ${R.euros(f.importe)}.</p><div class="tj-z"></div><label>Qué habéis visto (se lo enseña al cliente)<textarea rows="2" maxlength="300" data-nota1 placeholder="Al desmontar, el cassette está gastado"></textarea></label>${conF ? `<div class="fc-z"></div>` : ""}<label>Entrega prevista, si cambia<input type="date" data-ent min="${hoy()}" value="${esc(f.entrega || "")}"></label><div class="pie varios"><button type="button" class="b t" data-r="no">Cancelar</button><button type="button" class="b s" data-r="sin">Añadir sin preguntar</button><button type="button" class="b${pide ? " s" : ""}" data-r="luego">Preguntar luego</button>${pide ? `<button type="button" class="b" data-r="manda">Guardar y mandar enlace</button>` : ""}</div>`, a => {
      if (!remata()) return false; if (!E.trabajos.length) { di("Apunta un trabajo o una pieza."); return false; }
      const e = d.querySelector("[data-ent]").value, x = haz({ op: "extra", ficha: f.id, lista: E.trabajos, sin: a === "sin", nota: d.querySelector("[data-nota1]").value.trim(), entrega: e && e !== f.entrega ? e : undefined });
      if (!x) return false; if (a !== "sin") ponFotosCli(f.id, M, E.trabajos.map(y => y.k), true); if (!x.aviso) di(a === "sin" ? "Añadido. Queda apuntado que no se le preguntó" : "Añadido"); if (a === "manda") setTimeout(() => avisa(D.st.fichas[f.id], null, "EXTRA"), 0);
    });
    d.classList.add("larga"); remata = eligeTrabajos(d.querySelector(".tj-z"), E, () => { if (fotosZ) fotosZ(); }, true); if (conF) fotosZ = eligeFotos(d.querySelector(".fc-z"), f, () => E.trabajos, M);
  }
  // ---------- Fotos que ve el cliente junto a lo que se le pregunta ----------
  const conFotos = f => !!f.cliente && D.servidorDesde("2.31.0"), TOPE_F = 6;
  /** Elegir fotos de la ficha o hacer otras, y a qué acompaña cada una. M: foto → línea; «» es a todo lo nuevo. */
  function eligeFotos(z, f, lineasDe, M) {
    const pinta = () => {
      const g = D.st.fichas[f.id], l = visibles(g), ls = lineasDe();
      M.forEach((k, i) => { if (!l.some(x => x.id === i)) M.delete(i); else if (k && !ls.some(x => x.k === k)) M.set(i, ""); });
      z.innerHTML = `<fieldset class="para fc"><legend>Fotos para el cliente (opcional)</legend><p class="sub">${l.length ? "Toca las que quieras que vea en su enlace, junto al precio. Las demás no las ve." : "Las ve en su enlace, junto al precio."}</p>${l.length ? `<div class="fotos">${l.map(x => `<div><button type="button" data-fc="${esc(x.id)}" aria-pressed="${M.has(x.id)}" aria-label="${esc(x.nota || "Foto")}, ${fecha(x.fecha, 1)}">${D.minis(x.id) ? `<img src="${esc(D.minis(x.id))}" alt="">` : `<span class="sub">Cargando</span>`}<small>${M.has(x.id) ? "La ve" : esc(x.nota || fecha(x.fecha))}</small></button>${M.has(x.id) && ls.length > 1 ? `<select data-fk="${esc(x.id)}" aria-label="A qué acompaña esta foto"><option value="">Con todo</option>${ls.map(y => `<option value="${esc(y.k)}"${M.get(x.id) === y.k ? " selected" : ""}>${esc(y.n)}</option>`).join("")}</select>` : ""}</div>`).join("")}</div>` : ""}<div class="linea">${tactil() ? `<button type="button" class="b s" data-fn="1">Hacer foto</button><button type="button" class="b s" data-fn="">Elegir de la galería</button>` : `<button type="button" class="b s" data-fn="">Añadir una foto</button>`}</div></fieldset>`;
    };
    const pon = i => { if (M.size >= TOPE_F) { di(`Como mucho ${TOPE_F} fotos: así se abre rápido en su móvil.`); return false; } M.set(i, ""); return true; };
    z.addEventListener("click", e => {
      const b = e.target.closest("button"); if (!b) return;
      if (b.dataset.fc) { const i = b.dataset.fc; if (M.has(i)) M.delete(i); else pon(i); pinta(); const q = z.querySelector(`[data-fc="${CSS.escape(i)}"]`); if (q) q.focus(); }
      else if (b.dataset.fn !== undefined) pideFoto(f.id, !!b.dataset.fn, l => { l.every(pon); if (z.isConnected) pinta(); });
    });
    z.addEventListener("change", e => { if (e.target.dataset.fk) M.set(e.target.dataset.fk, e.target.value); });
    if (visibles(f).some(x => !D.minis(x.id))) D.verMinis(f).then(() => { if (z.isConnected) pinta(); }).catch(() => {});
    pinta(); return pinta;
  }
  /** Apunta en la ficha qué fotos ve. suma: solo añade, sin tocar las que ya veía para otra cosa. */
  function ponFotosCli(id, M, todas, suma) {
    const f = D.st.fichas[id], ya = {}; R.fotosPara(f).forEach(x => { ya[x.id] = x.ks; });
    visibles(f).forEach(x => { const v = ya[x.id] || [], q = M.has(x.id) ? [...new Set((suma ? v : []).concat(M.get(x.id) ? [M.get(x.id)] : todas))] : suma ? v : []; if (q.slice().sort().join() !== v.slice().sort().join()) haz({ op: "fotoCliente", ficha: id, id: x.id, ks: q }); });
  }
  function fotosCli(f) {
    const ls = R.porAceptar(f), M = new Map(R.fotosPara(f).map(x => [x.id, x.ks.length === 1 && ls.length > 1 ? x.ks[0] : ""]));
    const d = dialogo(`<h2>Fotos para ${esc(nom(cli(f.cliente)))}</h2><div class="fc-z"></div><div class="pie"><button type="button" class="b t" data-r="no">Cancelar</button><button type="button" class="b" data-r="si">Guardar</button></div>`, () => { ponFotosCli(f.id, M, ksDe(f)); di(M.size ? "Guardado. Las ve al abrir su enlace" : "Guardado. No ve ninguna foto"); });
    d.classList.add("larga"); eligeFotos(d.querySelector(".fc-z"), f, () => ls, M);
  }
  const ksDe = f => R.porAceptar(f).map(x => x.k);
  /** Lo que ha dicho el cliente de lo añadido, apuntado por la tienda. */
  function ponExtra(f, ks, a, de) { const x = haz({ op: "extraPon", ficha: f.id, ks, a, de }); if (x && !x.aviso) di({ S: "Apuntado: dice que sí", N: "Apuntado: no lo quiere. Ya no suma", V: "Sigue adelante sin preguntarle" }[a], () => haz({ op: "extraPon", ficha: f.id, ks, a: de, de: a })); return x; }
  function parteExtra(f) {
    dialogo(`<h2>¿Qué quiere que se haga?</h2><p class="sub">Marca lo que ha aceptado. Lo demás deja de sumar.</p><ul class="tareas">${R.porAceptar(f).map(x => `<li><label><input type="checkbox" value="${esc(x.k)}"><span>${esc(x.n)}</span></label><span class="num">${R.euros(x.p * x.c)}</span></li>`).join("")}</ul><div class="pie"><button type="button" class="b t" data-r="no">Cancelar</button><button type="button" class="b" data-r="si">Guardar</button></div>`, (r, d) => {
      const l = [...d.querySelectorAll("input")], si = l.filter(i => i.checked).map(i => i.value), no = l.filter(i => !i.checked).map(i => i.value); if (!si.length) { di("No has marcado nada. Si no quiere nada, usa «No lo quiere»."); return false; }
      haz({ op: "extraPon", ficha: f.id, ks: si, a: "S", de: "P" }); if (no.length) haz({ op: "extraPon", ficha: f.id, ks: no, a: "N", de: "P" }); di("Apuntado");
    });
  }

  // Recepción de una bici: solo hace falta decir quién y qué; lo demás ayuda y va en el resguardo.
  const DEJA = ["Batería", "Cargador", "Llave", "Luces", "Ciclocomputador", "Candado", "Alforjas"];
  const suma = (i, x) => { const l = i.value.split(",").map(y => y.trim()).filter(Boolean), n = l.findIndex(y => R.normal(y) === R.normal(x)); if (n < 0) l.push(x); else l.splice(n, 1); i.value = l.join(", "); };
  const prometidas = k => todas().filter(f => f.tipo === "TALLER" && f.entrega === k && EN_TALLER.includes(f.estado)).length;
  function recepcionHtml(g) {
    const dias = proximos(6), e = (g && g.entrega) || "";
    return `<div class="tj-s"></div><fieldset class="para"><legend>¿Para cuándo se la prometéis?</legend><div class="fichitas">${dias.map(x => { const n = prometidas(x); return `<button type="button" data-r="e-${x}" aria-pressed="${x === e}"><b>${x === hoy() ? "Hoy" : x === R.sumar(hoy(), 1) ? "Mañana" : new Date(x + "T12:00:00").toLocaleDateString("es-ES", { weekday: "short", day: "numeric" }).replace(/^./, y => y.toUpperCase())}</b><span>${n ? plural(n, "bici", "bicis") : "Ninguna"}</span></button>`; }).join("")}</div>
      <div class="dl"><label>Otro día<input type="date" data-n="entrega" min="${hoy()}" value="${esc(e)}"></label><label>Hora (si se ha dicho)<input type="time" data-n="entregaHora" value="${esc((g && g.entregaHora) || "")}"></label></div></fieldset>
      <div class="dl"><label class="a-mano">Precio aproximado<input data-n="importe" class="num" inputmode="decimal" autocomplete="off" placeholder="0" value="${g ? enCaja(g.importe) : ""}"></label><label>Llamar si pasa de<input data-n="maximo" class="num" inputmode="decimal" autocomplete="off" placeholder="Sin límite" value="${g ? enCaja(g.maximo) : ""}"></label></div>
      <label>Qué deja con la bici<input data-n="deja" autocomplete="off" value="${esc((g && g.deja) || "")}"></label><div class="fichitas chicas">${DEJA.map(x => `<button type="button" data-r="d-${x}">${x}</button>`).join("")}</div>
      <label>Cómo llega: golpes, arañazos, algo roto<input data-n="llega" autocomplete="off" value="${esc((g && g.llega) || "")}"></label>
      <div class="dl"><label>Número de serie<input data-n="serie" autocomplete="off" value="${esc((g && g.serie) || "")}"></label><label>Quién la repara<select data-n="resp"><option value="">Según el reparto</option>${D.equipo.map(x => `<option ${g && g.resp === x ? "selected" : ""}>${esc(x)}</option>`).join("")}</select></label></div>`;
  }
  function formulario(k, pre) {
    // g: una cita que ya ha llegado. Se completa la misma ficha en vez de crear otra.
    if (k === "montaje") return montaje();
    const g = pre && pre.ficha, rec = k === "rep";
    const [tipo, estado, titulo, pregunta] = COSAS[k], F = { cli: (g ? g.cliente : pre && pre.cliente) || "", nuevo: false }, tarea = tipo === "TAREA", cita = estado === "CITA";
    const art = (tipo === "VENTA" || tipo === "PEDIDO") && conCaja(), con = rec || cita || tipo === "PRESUPUESTO", lista = con || art, E = g ? deFicha(g) : vacioT(), V = g && g.fecha >= hoy() && R.minutosDe(g) ? { dia: g.fecha, hora: g.hora, tocado: true } : { dia: "", hora: "", tocado: false };
    const horasDe = (x, oc) => libresDe(x, oc).map(h => h.hora).filter(h => !minE(E) || R.cabe(D.st, x, h, minE(E), undefined, oc)), lejos = [], diasDe = () => { const oc = R.ocupacion(D.st); return [...new Set(proximos(20).concat(lejos, (pre && pre.dia) || []))].sort().filter(x => horasDe(x, oc).length || (pre && pre.dia === x)); };
    const dias = cita ? diasDe() : [], opHoras = (x, sel) => { const l = horasDe(x, R.ocupacion(D.st)), v = sel || (pre && pre.hora), pisa = pre && pre.dia === x && pre.hora && !l.includes(pre.hora); if (pisa) l.push(pre.hora); return l.sort().map(h => `<option value="${h}" ${v === h ? "selected" : ""}>${h}${pisa && h === pre.hora ? " (se pisa)" : ""}</option>`).join(""); }, d0 = (pre && pre.dia) || dias[0] || hoy();
    const d = dialogo(`<h2>${g ? "Ha llegado la bici" : titulo}</h2><div class="cli-z"></div>
      ${lista ? `<p class="tj-h">${pregunta}</p><div class="tj-z"></div>` : ""}<label>${lista ? "Algo más que haya dicho el cliente" : pregunta}<textarea rows="2" maxlength="300" data-n="texto">${esc(g ? g.texto : "")}</textarea></label>
      ${tipo === "TALLER" || tipo === "GARANTIA" ? `<label>${rec ? "Bici" : "Bici (si quieres)"}<input data-n="bici" autocomplete="off" placeholder="Marca, modelo y color" list="susbicis" value="${esc(g ? g.bici : "")}"></label><datalist id="susbicis"></datalist>` : ""}
      ${rec ? recepcionHtml(g) : cita ? `<div class="dl"><label>Día<select data-n="dia">${dias.map(x => `<option value="${x}" ${x === d0 ? "selected" : ""}>${diaLargo(x)}</option>`).join("")}</select></label><label>Hora<select data-n="hora">${opHoras(d0)}</select></label><label>Otro día<input type="date" data-n="lejos" min="${hoy()}"></label></div><p class="sub tj-f"></p>` : tarea ? "" : `<label class="a-mano">${k === "debe" ? "¿Cuánto debe?" : k === "favor" ? "¿Cuánto le debéis?" : "Importe (si se sabe)"}<input data-n="importe" class="num" inputmode="decimal" autocomplete="off" placeholder="0"></label>${tipo === "PEDIDO" ? `<label>Proveedor (si se sabe)<input data-n="proveedor" maxlength="80" autocomplete="off"></label>` : ""}`}
      ${rec ? `<p class="sub" style="margin:10px 0 0">${D.whats ? "Al guardar se prepara el WhatsApp con el enlace para que el cliente lo confirme." : "El enlace para que el cliente lo confirme se manda desde el terminal de la tienda."}</p>` : ""}
      <div class="pie"><button type="button" class="b t" data-r="atras">${g ? "Cancelar" : "Volver"}</button>${con && !rec ? `<button type="button" class="b s" data-r="manda" hidden>Guardar y mandar</button>` : ""}<button type="button" class="b" data-r="si">Guardar</button></div>`, a => {
      if (a === "atras") { setTimeout(() => g || (pre && pre.dia) ? null : nuevo(pre && pre.cliente), 0); return; }
      if (a === "otro") { F.cli = ""; F.nuevo = false; pintaCli(""); return false; }
      if (/^c-/.test(a)) { F.cli = a.slice(2); pintaCli(); d.querySelector("[data-n=texto]").focus(); return false; }
      if (a === "alta") { F.nuevo = true; pintaCli(q("nom").value.trim()); (q("tel") || q("nom")).focus(); return false; }
      if (/^e-/.test(a)) { entregaMia = true; q("entrega").value = q("entrega").value === a.slice(2) ? "" : a.slice(2); marca(); return false; }
      if (/^d-/.test(a)) { suma(q("deja"), a.slice(2)); return false; }
      if (a === "si" || a === "manda") return guarda(a === "manda");
    });
    const q = n => d.querySelector(`[data-n=${n}]`), marca = () => d.querySelectorAll("[data-r^='e-']").forEach(b => b.setAttribute("aria-pressed", b.dataset.r.slice(2) === q("entrega").value));
    d.classList.toggle("larga", lista); let remata = null, entregaMia = !!(g && g.entrega); if (rec) q("entrega").onchange = () => { entregaMia = true; marca(); };
    function sugiere() {
      const v = q("nom").value.trim(), ul = d.querySelector(".cli-z .quienes"); if (!ul) return;
      ul.innerHTML = v.length < 2 ? "" : L.buscar(clientes(), v, 5).map(c => `<li><button type="button" data-r="c-${esc(c.id)}"><b>${nomA(c)}</b><span class="num">${esc(c.tel)}</span></button></li>`).join("") + `<li><button type="button" data-r="alta">Es nuevo: ${esc(v)}</button></li>`;
    }
    function pintaCli(v) {
      const z = d.querySelector(".cli-z"), c = F.cli && cli(F.cli), a = c && saldo(c.id);
      z.innerHTML = c ? `<div class="elegido"><span><b>${nomA(c)}</b><br><span class="sub num">${esc(c.tel || "Sin teléfono")}${a.debe ? ` · <span class="debe">debe ${R.euros(a.debe)}</span>` : a.favor ? ` · <span class="favor">${R.euros(a.favor)} a favor</span>` : ""}</span></span><button type="button" class="b t" data-r="otro">Cambiar</button></div>`
        : `<label>${tarea ? "Cliente (si es de alguno)" : "¿Quién es? Nombre, apodo o teléfono"}<input data-n="nom" autocomplete="off" value="${esc(v || "")}"></label>${F.nuevo ? `<label>Teléfono del cliente nuevo<input data-n="tel" type="tel" autocomplete="off"></label><details class="mas"><summary>Correo, DNI, dirección…</summary>${masHtml({}, "data-k")}</details>` : `<ul class="quienes"></ul>`}`;
      if (!c && !F.nuevo) q("nom").oninput = sugiere; if (!c && F.nuevo) conProvincia(z, "data-k");
      const bs = d.querySelector("#susbicis"); if (bs) bs.innerHTML = c ? [...new Set(deCli(c.id).map(x => x.bici).filter(Boolean))].map(b => `<option value="${esc(b)}">`).join("") : "";
    }
    function guarda(yMandar) {
      if (lista && !remata()) return false;
      const nomb = E.trabajos.some(x => !x.z) ? E.trabajos.filter(x => !x.z) : E.trabajos, texto = q("texto").value.trim() || R.limpio(nomb.map((x, i) => i ? x.n.charAt(0).toLowerCase() + x.n.slice(1) : x.n).join(", "), 300), nom0 = q("nom") ? q("nom").value.trim() : "";
      if (!F.cli && !F.nuevo && nom0) { di("Elige al cliente en la lista, o pulsa «Es nuevo»."); sugiere(); return false; }
      if (!F.cli && !nom0 && !tarea && !(g && g.clienteTexto)) { di("Falta decir quién es."); q("nom").focus(); return false; }
      if (yMandar && !E.trabajos.length) { di("Apunta al menos un trabajo o una pieza."); return false; }
      if (!texto) { di("Falta: " + pregunta.toLowerCase()); q("texto").focus(); return false; }
      const imp = E.trabajos.length ? R.sumaLista(E.trabajos) : q("importe") ? cent(q("importe").value) : 0;
      if (imp === null) { di("El importe no se entiende. Escríbelo como 45 o 45,50."); return false; }
      const maximo = rec ? cent(q("maximo").value) : 0; if (maximo === null) { di("El importe máximo no se entiende. Escríbelo como 45 o 45,50."); return false; }
      const mas = rec ? { entrega: q("entrega").value, entregaHora: q("entrega").value ? q("entregaHora").value : "", maximo, deja: q("deja").value.trim(), llega: q("llega").value.trim(), serie: q("serie").value.trim(), resp: q("resp").value } : {};
      const tj = art ? (E.trabajos.length ? { trabajos: E.trabajos } : {}) : con ? Object.assign({}, E, rec ? { rdia: V.dia, rhora: V.hora } : {}) : {}, luego = id => { if (yMandar) setTimeout(() => manda(D.st.fichas[id]), 0); else if (rec && D.whats && D.st.fichas[id].cliente) setTimeout(() => avisa(D.st.fichas[id], null, "RECEPCION"), 0); };
      if (rec && q("entregaHora").value && !mas.entrega) { di("Has puesto la hora de entrega. Falta el día."); return false; }
      if ((k === "debe" || k === "favor") && !imp) { di("Pon el importe."); q("importe").focus(); return false; }
      if (cita && !q("hora").value) { di(minE(E) ? "Ese día no cabe entera. Elige otro." : "Ese día no quedan horas. Elige otro."); return false; }
      if (!F.cli && nom0) { const tn = q("tel").value, solo = /^[\d\s+.-]{9,}$/.test(nom0); const id = D.id("c"); if (!haz({ op: "cliente", id, campos: Object.assign(leeMas(d.querySelector(".cli-z"), "data-k"), solo ? { n: "Sin nombre", tel: nom0 } : { n: nom0, tel: tn }) })) return false; F.cli = id; }
      if (g) {
        const v = Object.assign({ texto, cliente: F.cli, bici: q("bici").value.trim() }, E.trabajos.length ? {} : { importe: imp }, mas), cc = {}; Object.keys(v).forEach(n => { if ((v[n] || "") !== (g[n] || "")) cc[n] = v[n]; });
        const era = { fecha: g.fecha, estado: g.estado }; if (!haz({ op: "estado", ficha: g.id, estado: "ENTRADA" })) return false;
        if (Object.keys(cc).length) haz({ op: "campos", ficha: g.id, campos: cc });
        if (E.trabajos.length || (g.trabajos || []).length) haz(Object.assign({ op: "trabajos", ficha: g.id, antes: R.firmaTrabajos(g.trabajos) }, tj));
        luego(g.id); if (!yMandar) di("Bici recibida", () => haz({ op: "estado", ficha: g.id, estado: era.estado, fecha: era.fecha, deshacer: true, motivo: "Deshecho" })); abre(g.id); return;
      }
      const id = D.id("f"), x = haz({ op: "crear", id, datos: Object.assign({ tipo, estado: estado || undefined, texto, cliente: F.cli, bici: q("bici") ? q("bici").value : "", importe: imp, fecha: cita ? q("dia").value : "", hora: cita ? q("hora").value : "", proveedor: q("proveedor") ? q("proveedor").value : "" }, mas, tj) });
      if (!x) return false;
      const lleva = R.quienes(D.st.fichas[id], D.st).join(" o ");
      if (!x.aviso) di("Guardado" + (lleva ? ". Lo lleva " + lleva : ""), () => haz({ op: "anular", ficha: id, motivo: "Deshecho al momento" }));
      if (rec) abre(id); luego(id);
      if (cita) { S.dia = q("dia").value; if (S.tab === "agenda") pintaTodo(); }
    }
    const ocupa = () => { const p = d.querySelector(".tj-f"), m = minE(E); if (p) p.textContent = m && q("hora").value ? "Ocupa " + franjaTxt(R.tramos(D.st, q("dia").value, q("hora").value, m)) + "." : ""; };
    if (cita) { const pone = () => { const x = q("dia").value; q("dia").innerHTML = diasDe().map(y => `<option value="${y}" ${y === x ? "selected" : ""}>${diaLargo(y)}</option>`).join(""); }; q("lejos").onchange = () => { const k = q("lejos").value; if (!k) return; if (k < hoy() || !horasDe(k, R.ocupacion(D.st)).length) { di("Ese día está cerrado o no cabe. Elige otro."); q("lejos").value = ""; return; } lejos.push(k); pone(); q("dia").value = k; q("dia").onchange(); q("lejos").value = ""; }; q("dia").onchange = () => { q("hora").innerHTML = opHoras(q("dia").value); ocupa(); }; q("hora").onchange = ocupa; }
    if (lista) {
      let sitio = null; if (rec) sitio = pideSitio(d.querySelector(".tj-s"), E, V, g && g.id, t => { if (!entregaMia) { q("entrega").value = t.length ? t[t.length - 1].slice(0, 10) : ""; marca(); } });
      remata = eligeTrabajos(d.querySelector(".tj-z"), E, () => {
        const hay = E.trabajos.length > 0, i = d.querySelector(".a-mano"); const bm = d.querySelector("[data-r=manda]"); if (bm) bm.hidden = !hay || !D.whats; if (i) i.hidden = hay; if (sitio) sitio();
        if (cita) { const x = q("dia").value, h = q("hora").value, l = diasDe(); q("dia").innerHTML = (l.includes(x) || !x ? l : l.concat(x).sort()).map(y => `<option value="${y}" ${y === x ? "selected" : ""}>${diaLargo(y)}</option>`).join(""); q("hora").innerHTML = opHoras(q("dia").value, h); ocupa(); }
      }, false, { art, pedido: tipo === "PEDIDO" });
    }
    pintaCli(""); (q("nom") || q("texto")).focus();
  }

  /** Trabajo interno: ocupa horas del taller, sin cliente ni precio, y en ellas la web no da citas. */
  function montaje(dia) {
    const oc = R.ocupacion(D.st), ds = proximos(20), d = dialogo(`<h2>Montar bicis para la exposición</h2><p class="sub">Es trabajo interno: sin cliente ni precio. ${WEB ? "Esas horas dejan de ofrecerse en la web." : "Esas horas quedan ocupadas en la agenda."}</p>
      <div class="dl"><label>Cuántas bicis<input data-n="bicis" type="number" min="1" max="50" value="1" class="num"></label><label>Minutos por bici<input data-n="min" type="number" min="15" max="600" step="15" value="${+P.almacen.get("tiendaMontaje", 60) || 60}" class="num"></label></div>
      <div class="dl"><label>Día<select data-n="dia"></select></label><label>Desde las<select data-n="hora"></select></label></div><p class="sub m-t" role="status"></p>
      <label>Qué bicis (si quieres)<input data-n="texto" autocomplete="off" placeholder="Modelos o tallas"></label>
      <div class="pie"><button type="button" class="b t" data-r="no">Cancelar</button><button type="button" class="b" data-r="si">Reservar</button></div>`, () => {
      const n = +q("bicis").value, m = +q("min").value, t = total(); if (!t) { di("Pon cuántas bicis y los minutos de cada una."); return false; } if (!q("hora").value) { di("Ese día no cabe. Elige otro."); return false; }
      const id = D.id("f"), que = q("texto").value.trim(), k = q("dia").value, x = haz({ op: "crear", id, datos: { tipo: "TAREA", interno: true, minutos: t, texto: "Montar " + plural(n, "bici", "bicis") + " para la exposición" + (que ? ": " + que : ""), fecha: k, hora: q("hora").value } }); if (!x) return false;
      P.almacen.set("tiendaMontaje", m); S.dia = k; pintaTodo(); if (!x.aviso) di("Horas reservadas", () => haz({ op: "anular", ficha: id, motivo: "Deshecho al momento" }));
    }), q = n => d.querySelector(`[data-n=${n}]`);
    const total = () => { const n = +q("bicis").value, m = +q("min").value; return n >= 1 && n <= 50 && m >= 15 && Number.isInteger(n) && Number.isInteger(m) && n * m <= 14400 ? n * m : 0; };
    const dice = () => { const t = total(), h = q("hora").value, k = q("dia").value; if (!t || !h) { d.querySelector(".m-t").textContent = t ? "No cabe en los próximos días. Repártelo en varias veces." : ""; return; } const l = R.tramos(D.st, k, h, t), c = todas().filter(f => f.tipo === "TALLER" && f.estado === "CITA" && l.includes(f.fecha + " " + f.hora)); d.querySelector(".m-t").textContent = `${tiempo(t)}: ${franjaTxt(l)}.${c.length ? ` Ojo: ya hay ${plural(c.length, "cita", "citas")} en ese rato.` : ""}`; };
    const caben = (k, t) => R.huecosDia(D.st, k, oc).filter(x => !x.cerrado && !x.fuera && !pasada(k, x.hora) && R.cabe(D.st, k, x.hora, t, undefined, oc, true)).map(x => x.hora), conCita = (k, h, t) => { const l = R.tramos(D.st, k, h, t); return todas().some(f => f.tipo === "TALLER" && f.estado === "CITA" && l.includes(f.fecha + " " + f.hora)); };
    // Solo salen los días en los que cabe, y se propone la primera hora que no pisa ninguna cita.
    const horas = () => { const t = total(), v = q("hora").value, l = t ? caben(q("dia").value, t) : [], p = l.includes(v) && v === elegida ? v : l.find(h => !conCita(q("dia").value, h, t)) || l[0]; q("hora").innerHTML = l.map(h => `<option ${h === p ? "selected" : ""}>${h}</option>`).join(""); dice(); };
    let elegida = "", quiere = dia; const dias = () => { const t = total(), l = t ? ds.filter(k => caben(k, t).length) : ds, v = l.includes(quiere) ? quiere : l[0]; q("dia").innerHTML = l.map(x => `<option value="${x}" ${x === v ? "selected" : ""}>${diaLargo(x)}</option>`).join(""); horas(); };
    q("bicis").oninput = q("min").oninput = dias; q("dia").onchange = () => { quiere = q("dia").value; horas(); }; q("hora").onchange = () => { elegida = q("hora").value; dice(); }; dias();
  }

  // ---------- Agenda ----------
  const hasta = f => { const z = R.franjas(D.st, R.tramosDe(D.st, f)); if (!z.length) return ""; const u = z[z.length - 1]; return ` · ${tiempo(R.minutosDe(f))}, hasta ${u[0] === S.dia ? "las " + u[2] : fecha(u[0], u[2])}`; };
  const nombresY = l => l.length < 2 ? l.join("") : l.slice(0, -1).join(", ") + " y " + l[l.length - 1];
  /** Quién no está ese día, según las vacaciones y ausencias aprobadas. Nunca se dice el motivo. */
  function faltaHtml(k) {
    const f = R.faltan(D.faltas, k); if (!f.length) return "";
    const solo = R.sinTaller(D.st, D.faltas, k), abre = R.horasDia(R.agendaDe(D.st), k).length && !((D.st.ajustes.bloqueos || {})[k] || {})["*"];
    return `<p class="falta-p${solo && abre ? " grave" : ""}"><b>${esc(nombresY(f))} no ${f.length > 1 ? "están" : "está"} ese día.</b>${solo && abre ? " No queda nadie para el taller y la agenda sigue abierta. Si no vais a coger bicis, cierra el día entero." : ""}</p>`;
  }
  function pintaAgenda() {
    const ds = proximos(12); if (!S.dia || S.dia < hoy()) S.dia = ds[0] || hoy(); if (!ds.includes(S.dia)) ds.push(S.dia);
    const oc = R.ocupacion(D.st), k = S.dia, H = R.huecosDia(D.st, k, oc), con = !!D.st.ajustes.agenda, b = (D.st.ajustes.bloqueos || {})[k] || {}, man = H.filter(x => !x.fuera && x.hora < "14:00").map(x => x.hora), tar = H.filter(x => !x.fuera && x.hora >= "14:00").map(x => x.hora), cerr = l => l.length && l.every(h => b[h]);
    const mec = R.mecanicos(D.st), choca = f => R.tramosDe(D.st, f).some(t => R.llena((oc[t] || []).filter(g => g.id !== f.id), mec)) ? `<span class="n2">Se pisa con otro trabajo</span>` : "";
    const tramo = (l, n) => l.length && !b["*"] ? `<button type="button" class="b s" data-${cerr(l) ? "abrir" : "cierra"}="${l.join(" ")}">${cerr(l) ? "Abrir" : "Cerrar"} la ${n}</button>` : "";
    $("#resto").innerHTML = `<div class="dias" role="group" aria-label="Día">${ds.map(x => { const n = libresDe(x, oc).reduce((a, h) => a + h.libres, 0); return `<button type="button" data-dia="${x}" aria-pressed="${x === k}"><b>${diaLargo(x)}</b><span>${n ? plural(n, "hueco", "huecos") : R.horasDia(R.agendaDe(D.st), x).length ? "Completo" : "Cerrado"}</span>${R.faltan(D.faltas, x).length ? `<span class="falta-d">${esc(R.faltan(D.faltas, x).join(", "))} no está${R.faltan(D.faltas, x).length > 1 ? "n" : ""}</span>` : ""}</button>`; }).join("")}<label class="otro-d">Otro día<input type="date" data-otrodia min="${hoy()}" value="${ds.indexOf(k) > 11 ? k : ""}"></label></div>
      <p class="sub" style="margin:14px 0 0">${!WEB ? "Lo que se llena o se cierra aquí deja de ofrecerse para dar cita." : con ? "Lo que se llena o se cierra aquí deja de ofrecerse en la web." : "La web de citas todavía no está conectada."}</p>${faltaHtml(k)}
      <div class="linea">${tramo(man, "mañana")}${tramo(tar, "tarde")}<button type="button" class="b s" data-${b["*"] ? "abrir" : "cierra"}="*">${b["*"] ? "Abrir el día" : "Cerrar el día entero"}</button><button type="button" class="b s" data-montaje>Montar bicis nuevas</button></div>
      <ul class="huecos">${H.filter(x => x.citas.length || x.trabajos.length || !pasada(k, x.hora)).map(x => `<li class="${x.cerrado ? "cerrado" : x.trabajos.length ? "ocupado" : ""}"><span class="hora num">${x.hora || "Sin hora"}</span><div class="qs">${x.citas.map(f => `<button type="button" data-f="${esc(f.id)}"><b>${nomA(cli(f.cliente)) || esc(f.clienteTexto || "Sin cliente")}</b><span>${esc(f.texto)}${R.deWeb(f) ? " · pedida en la web" : ""}${esc(hasta(f))}</span>${choca(f)}</button>`).join("")}${x.trabajos.filter(f => !x.citas.includes(f)).map(f => { const i = R.inicioDe(f), t = R.tramosDe(D.st, f), pri = t[0] === k + " " + x.hora; return `<button type="button" data-f="${esc(f.id)}" class="${pri ? "" : "sigue"}"><b>${pri ? "" : "Sigue: "}${nomA(cli(f.cliente)) || esc(f.clienteTexto || f.texto)}</b>${pri ? `<span>${R.interno(f) ? "Trabajo interno" : esc(f.texto)}${esc(hasta(f))}</span>${choca(f)}` : ""}</button>`; }).join("")}${x.cerrado ? `<span class="sub">${x.cerrado === "Cerrado" ? "Cerrado" : "Cerrado: " + esc(x.cerrado)}</span>` : x.fuera ? `<span class="sub">Fuera del horario</span>` : pasada(k, x.hora) ? "" : x.libres ? `<span class="sub">${x.citas.length ? "Cabe " + plural(x.libres, "bici más", "bicis más") : "Libre"}</span>` : x.trabajos.length ? "" : `<span class="sub">Completo</span>`}</div>
        <span class="bs">${x.libres && !pasada(k, x.hora) ? `<button type="button" class="b s" data-citar="${x.hora}">Dar cita</button>` : ""}${x.fuera || b["*"] || pasada(k, x.hora) ? "" : `<button type="button" class="b t" data-${x.cerrado ? "abrir" : "cierra"}="${x.hora}">${x.cerrado ? "Abrir" : "Cerrar"}</button>`}</span></li>`).join("") || `<li class="nada">${H.length ? "Hoy ya no quedan horas." : "Ese día está cerrado."}</li>`}</ul>`;
  }
  function cierra(horas, quitar) { const dia = S.dia, ya = (D.st.ajustes.bloqueos || {})[dia] || {}, h = horas.split(" ").filter(x => !!ya[x] === !!quitar), o = { op: "bloqueo", dia, horas: h }; if (!h.length) return; const x = haz(quitar ? Object.assign({ quitar: true }, o) : o); if (x) di(x.aviso || (quitar ? "Abierto: " : "Cerrado: ") + (horas === "*" ? diaLargo(dia).toLowerCase() : h.length > 1 ? h[0] + " a " + h[h.length - 1] : h[0]), () => haz(quitar ? o : Object.assign({ quitar: true }, o))); }

  // ---------- Guía ----------
  const GUIA = [
    ["#hoy", ".grande", "Empieza siempre por aquí", "Llega un cliente o suena el teléfono: pulsa Apuntar, elige qué ha pasado y rellena lo que sepas: solo son obligatorias dos o tres casillas."],
    ["#hoy", ".fila", "Cada línea es algo pendiente", "Dice de quién es, qué es, cuánto dinero hay por medio y quién lo lleva."],
    ["#hoy", ".fila .b", "El botón hace lo siguiente que toca", "Avisar, cobrar, entregar… Púlsalo cuando esté hecho. Si te equivocas, abajo sale «Deshacer»."],
    ["#hoy", ".filtros", "Para ver solo una parte", "«Lo mío» enseña lo que te toca a ti. En «Cobros» está quién debe y cuánto."],
    ["#tablero", ".tablero", "Las bicis del taller, de un vistazo", "Cada columna es un paso. Arrastra la bici a otra columna o usa sus botones. «Empezar» y «Parar» cuentan cuánto se tarda de verdad."],
    ["#agenda", ".dias", "La agenda del taller", "Cada reparación ocupa aquí el tiempo que lleva. Elige el día, da una cita en una hora libre o cierra las horas que no podáis atender."],
    ["#clientes", ".busca", "Todos los clientes", "Busca por nombre, apodo o teléfono y verás qué tiene abierto, qué debe y qué ha comprado. También encuentra una reparación por la bici o por el número de resguardo."],
    ["#hoy", "#ayuda", "Ya está", "Si te pierdes, pulsa Ayuda y vuelves a ver estos pasos."]
  ];
  function guia(n) {
    const z = $("#guia"); document.querySelectorAll(".enfocado").forEach(x => x.classList.remove("enfocado"));
    if (n < 0 || n >= GUIA.length) { z.hidden = true; z.innerHTML = ""; P.almacen.set("tiendaGuia", 1); if (S.tab !== "hoy") location.hash = "#hoy"; return; }
    const g = GUIA[n]; S.filtro = "todo"; if (location.hash !== g[0]) { history.replaceState(null, "", g[0]); ruta(); }
    const e = $(g[1]); if (e) { e.classList.add("enfocado"); e.scrollIntoView({ block: "center" }); }
    z.hidden = false; z.innerHTML = `<span class="sub num">${n + 1} de ${GUIA.length}</span><h2>${g[2]}</h2><p>${g[3]}</p><div><button type="button" class="b t" data-guia="-1">Cerrar</button>${n ? `<button type="button" class="b s" data-guia="${n - 1}">Atrás</button>` : ""}<button type="button" class="b" data-guia="${n + 1}">${n === GUIA.length - 1 ? "Empezar" : "Siguiente"}</button></div>`;
  }

  // Lo que se va entendiendo de la frase; lo que la persona corrige a mano manda sobre lo leído.
  function entendido() { return Object.assign(L.leer(S.q, clientes(), D.equipo, hoy()), S.cambios); }
  function pintaEntendido() {
    const z = $("#entendido"); if (!z) return;
    if (!S.q.trim()) { z.innerHTML = ""; z.hidden = true; return; }
    const x = entendido(), c = x.cliente ? cli(x.cliente) : null, s = c ? saldo(c.id) : null, hall = c ? [] : x.candidatos;
    const igual = c ? deCli(c.id).filter(f => !R.cerrada(f) && f.tipo === x.tipo && f.tipo !== "TAREA") : [];
    z.hidden = false;
    z.innerHTML = `<div class="entendido"><div class="pastillas">
      <select data-e="tipo" aria-label="Qué es">${Object.keys(R.TIPOS).map(t => `<option value="${t}" ${t === x.tipo ? "selected" : ""}>${R.TIPOS[t].nombre}</option>`).join("")}</select>
      ${x.tipo === "TAREA" || x.tipo === "A_FAVOR" ? "" : `<select data-e="estado" aria-label="En qué punto está">${R.TIPOS[x.tipo].pasos.filter(p => p[0] !== "ARCHIVADO").map(p => `<option value="${p[0]}" ${p[0] === (x.estado || R.TIPOS[x.tipo].inicio) ? "selected" : ""}>${p[0] === "ENTREGADA" && x.importe ? "Debe" : p[1]}</option>`).join("")}</select>`}
      ${c ? `<button type="button" class="quien" data-e="sinCliente" aria-label="Quitar a ${esc(nomT(c))}">${esc(nomT(c))}</button>` : x.nuevo && x.cliNuevo ? `<button type="button" class="quien" data-e="sinCliente">${esc(x.nuevo)} (nuevo)</button>` : x.tipo === "TAREA" && !hall.length ? "" : `<button type="button" class="falta" data-e="foco">${hall.length ? "Elige el cliente" : "Sin cliente"}</button>`}
      <input data-e="importe" class="num" inputmode="decimal" value="${x.importe ? enCaja(x.importe) : ""}" placeholder="Importe €" aria-label="Importe en euros">${x.quiza && !x.importe ? `<button type="button" class="falta num" data-e="quiza" data-v="${x.quiza}">¿${R.euros(x.quiza)}?</button>` : ""}
      <input data-e="fecha" type="date" value="${x.fecha}" aria-label="Día">${x.hora || x.estado === "CITA" ? `<input data-e="hora" type="time" value="${x.hora}" aria-label="Hora">` : ""}</div>
      ${s && s.debe ? `<p class="ojo">Tiene pendientes ${R.euros(s.debe)}.</p>` : ""}${s && s.favor ? `<p class="ojo" style="color:#17713d">Tiene ${R.euros(s.favor)} a favor.</p>` : ""}
      ${igual.length ? `<p class="ojo" style="color:var(--tinta)">Ya hay algo abierto: <button type="button" class="enl" data-f="${esc(igual[0].id)}">${esc(igual[0].texto)}</button></p>` : ""}
      ${c || x.cliNuevo ? "" : `<ul class="quienes">${hall.map(h => { const a = saldo(h.id); return `<li><button type="button" data-elige="${esc(h.id)}"><b>${nomA(h)}</b><span class="num">${a.debe ? `debe ${R.euros(a.debe)}` : esc(h.tel)}</span></button></li>`; }).join("")}${x.nuevo ? `<li><button type="button" data-elige="nuevo">Cliente nuevo: ${esc(x.nuevo)}<span class="num">${esc(x.tel)}</span></button></li>` : ""}${(hall.length || x.nuevo) && !x.sin && x.tipo !== "TAREA" ? `<li><button type="button" data-elige="sin">Guardar sin cliente</button></li>` : ""}</ul>`}
      ${c ? `<ul class="quienes"><li><button type="button" data-c="${esc(c.id)}">Ver la ficha de ${esc(nom(c))}<span class="num">${esc(c.tel)}</span></button></li></ul>` : ""}</div>`;
  }
  function guardarFrase() {
    if (!S.q.trim()) return;
    const x = entendido(); let idc = x.cliente;
    if (x.tipo === "VENTA" && x.estado === "ENTREGADA" && !x.importe) { di("¿Cuánto debe? Pon el importe."); const i = $("[data-e=quiza]") || $("[data-e=importe]"); if (i) i.focus(); return; }
    if (x.importeMal) return di("El importe no se entiende. Escríbelo como 45 o 45,50.");
    if (!idc && (x.candidatos.length || x.nuevo) && !x.cliNuevo && !x.sin && (x.tipo !== "TAREA" || x.candidatos.length && !x.cola)) { di("Elige de quién es, o créalo como cliente nuevo."); const b = $(".quienes button"); if (b) b.focus(); return; }
    if (!idc && x.cliNuevo) { idc = D.id("c"); if (!haz({ op: "cliente", id: idc, campos: { n: x.nuevo, tel: x.tel } })) return; }
    const id = D.id("f"), r = haz({ op: "crear", id, datos: { tipo: x.tipo, estado: x.estado || undefined, texto: L.texto(x, idc ? cli(idc) : null), cliente: idc || "", clienteTexto: idc || x.cola ? "" : x.nuevo, importe: x.importe || 0, fecha: x.fecha, hora: x.hora, resp: x.resp } });
    if (!r) return;
    S.q = ""; S.cambios = {}; $("#frase").value = ""; pintaEntendido(); pintaTodo(); $("#frase").focus();
    const alta = !x.cliente && idc ? nom(cli(idc)) : "";
    di((alta ? "Cliente nuevo: " + alta + ". " : "") + "Guardado en " + R.TIPOS[x.tipo].nombre.toLowerCase(), () => { if (haz({ op: "anular", ficha: id, motivo: "Deshecho al momento" }) && alta) di("Deshecho. " + alta + " se queda en Clientes."); });
  }

  // ---------- Clientes ----------
  /** Fichas por la bici, el trabajo, el proveedor, el número de serie o el resguardo. También las cerradas: es la única forma de volver a ellas si no tienen cliente. */
  function buscaFichas(q) {
    // Vale el resguardo tal como sale en el papel, y mezclar persona y bici: «marta aspect».
    const pal = R.normal(q).replace(/^resguardo\s+(?:de taller\s+)?/, "").replace(/#/g, " ").split(" ").filter(Boolean), n = pal.join(""); if (n.length < 3) return [];
    return todas().filter(f => { const t = R.normal([f.bici, f.texto, f.clienteTexto, f.proveedor, f.serie, f.id.slice(-5)].concat(f.eti || [], (f.trabajos || []).map(x => x.n)).join(" ")); const c = pal.length > 1 && f.cliente && cli(f.cliente), de = c ? R.normal([c.n, c.ap].join(" ")) : ""; return pal.some(p => t.includes(p)) && pal.every(p => t.includes(p) || de.includes(p)); }).sort((a, b) => R.cerrada(a) - R.cerrada(b) || b.movido.localeCompare(a.movido));
  }
  function pintaClientes() {
    const fs = buscaFichas(S.cq), fichas = fs.length ? `<h2 class="tit-b">Reparaciones, ventas y tareas <span class="num">${fs.length}</span></h2>` + fs.slice(0, 20).map(f => `<button type="button" class="per${S.ficha === f.id ? " aqui" : ""}" data-f="${esc(f.id)}"><span><b>${esc(f.bici || f.texto)}</b><br><span class="sub">${[nomT(cli(f.cliente)) || f.clienteTexto || "Sin cliente", f.bici ? f.texto : ""].filter(Boolean).map(esc).join(" · ")}</span></span><span class="der sub">${esc(f.estado === "ANULADA" ? "Anulada" : R.nombrePaso(f.tipo, f.estado))}<br>${esc(fecha(f.movido))}</span></button>`).join("") + (fs.length > 20 ? `<p class="sub" style="margin:10px 8px">Hay ${fs.length - 20} más. Escribe algo más para acercarte.</p>` : "") : "";
    const l = S.cq.trim() ? L.buscar(clientes(), S.cq, 60) : clientes().sort((a, b) => String(b.act).localeCompare(String(a.act))).slice(0, 60);
    const v = D.admin && !S.cq.trim() ? R.clientesVencidos(D.st, hoy()) : [];
    $("#resto").innerHTML = (v.length ? `<details class="mas" style="margin:18px 8px 6px"><summary>${v.length === 1 ? "Un cliente lleva" : v.length + " clientes llevan"} más de cinco años sin nada nuevo</summary><p class="sub">Toca borrar sus datos personales. Las reparaciones se quedan. Abre cada uno y pulsa «Borrar sus datos personales».</p>${v.slice(0, 60).map(x => `<button type="button" class="per" data-c="${esc(x.id)}"><span><b>${nomA(cli(x.id))}</b></span><span class="der sub">${esc(fecha(x.ultima))}</span></button>`).join("")}</details>` : "") + (S.cq.trim() ? "" : `<p class="sub" style="margin:18px 8px 6px">${plural(clientes().length, "cliente", "clientes")}. Primero, los que habéis tocado hace menos.</p>`) + (l.map(c => { const s = saldo(c.id), ab = deCli(c.id).filter(f => !R.cerrada(f)).length; return `<button type="button" class="per${S.cliente === c.id ? " aqui" : ""}" data-c="${esc(c.id)}"><span><b>${nomA(c)}</b><br><span class="sub num">${esc(c.tel || "Sin teléfono")}</span></span><span class="der num">${s.debe ? `<span class="debe">Debe ${R.euros(s.debe)}</span>` : s.favor ? `<span class="favor">${R.euros(s.favor)} a favor</span>` : ""}${ab ? `<br><span class="sub">${plural(ab, "abierta", "abiertas")}</span>` : ""}</span></button>`; }).join("") || `<p class="nada">${fs.length ? "Ningún cliente con esos datos." : "No hay nada con eso, ni clientes ni reparaciones."}</p>`) + fichas + (S.cq.trim() ? `<p style="margin-top:14px"><button type="button" class="b s" data-a="nuevoCli">Crear «${esc(S.cq.trim())}»</button></p>` : "");
  }

  // ---------- Panel ----------
  const cab = (que, i) => `<div class="cab-p"><span class="que">${i ? ico(i) : ""}${que}</span><button type="button" class="x" data-a="cerrar" aria-label="Cerrar">${ico("cerrar")}</button></div>`;
  function pintaPanel() {
    const p = $("#panel"), f = S.ficha && D.st.fichas[S.ficha], c = S.cliente && cli(S.cliente), arriba = p.dataset.de !== S.ficha + S.cliente;
    document.body.classList.toggle("con-panel", !!(f || c));
    p.innerHTML = f ? fichaHtml(f) : c ? clienteHtml(c) : resumenHtml();
    // Los navegadores que no ajustan solos el alto del texto lo reciben calculado.
    const t = p.querySelector(".campo-t"); if (t && !(window.CSS && CSS.supports("field-sizing", "content"))) { t.style.height = "auto"; t.style.height = t.scrollHeight + 2 + "px"; }
    p.dataset.de = S.ficha + S.cliente; if (arriba) p.scrollTop = 0;
  }
  function resumenHtml() {
    const k = hoy(), M = Object.values(D.st.movs).filter(m => R.dia(m.fecha) === k && m.medio !== "SALDO" && !m.anulado && !m.anula && !(D.st.fichas[m.ficha] && D.st.fichas[m.ficha].tipo === "A_FAVOR")), X = todas(), medio = {};
    M.forEach(m => { medio[m.medio] = (medio[m.medio] || 0) + m.cent; });
    const bicis = X.filter(f => f.tipo === "TALLER" && ["ENTRADA", "EN_MARCHA", "ESPERA_PIEZA", "LISTA"].includes(f.estado)), citas = X.filter(f => f.estado === "CITA").sort((a, b) => (a.fecha + a.hora).localeCompare(b.fecha + b.hora));
    const pas = ["ENTRADA", "EN_MARCHA", "ESPERA_PIEZA", "LISTA"].map(e => [R.nombrePaso("TALLER", e), bicis.filter(f => f.estado === e).length]).filter(x => x[1]);
    return `<h1>${new Date().toLocaleDateString("es-ES", { weekday: "long", day: "numeric", month: "long" }).replace(/^./, x => x.toUpperCase())}</h1>
      <div class="sec"><h2>Cobrado hoy</h2>${R.MEDIOS.filter(m => medio[m[0]]).map(m => `<div class="din num"><span>${m[1]}</span><span>${R.euros(medio[m[0]])}</span></div>`).join("")}<div class="din total num"><span>Total</span><span>${R.euros(M.reduce((a, m) => a + m.cent, 0))}</span></div></div>
      <div class="sec"><h2>Bicis en el taller: ${bicis.length}</h2>${pas.map(x => `<div class="din num"><span>${x[0]}</span><span>${x[1]}</span></div>`).join("")}<button type="button" class="b s ver-t" data-ir="taller">Ver el tablero</button></div>
      ${bicis.some(f => f.entrega && f.estado !== "LISTA") ? `<div class="sec"><h2>Prometidas</h2>${bicis.filter(f => f.entrega && f.estado !== "LISTA").sort((a, b) => (a.entrega + a.entregaHora).localeCompare(b.entrega + b.entregaHora)).slice(0, 8).map(f => `<div class="din"><button type="button" class="enl" data-f="${esc(f.id)}">${esc(nom(cli(f.cliente)) || f.clienteTexto || f.texto)}</button><span class="num ${f.entrega < hoy() ? "n2" : ""}">${esc(fecha(f.entrega, f.entregaHora))}</span></div>`).join("")}</div>` : ""}
      <div class="sec"><h2>Próximas citas</h2>${citas.length ? citas.slice(0, 6).map(f => `<div class="din"><button type="button" class="enl" data-f="${esc(f.id)}">${esc(nom(cli(f.cliente)) || f.clienteTexto || f.texto)}</button><span class="num">${esc(fecha(f.fecha, f.hora))}</span></div>`).join("") : `<p class="sub">No hay citas apuntadas.</p>`}</div>`;
  }
  const MEDIO = k => k === "SALDO" ? ["SALDO", "Saldo a favor"] : R.MEDIOS.find(x => x[0] === k);
  const NH = { CREAR: "Creada", LLEGADA: "Recibido del proveedor", LLEGADA_NO: "Vuelve a estar pendiente de recibir", PEDIDO_PROV: "Pedido al proveedor a mano", PEDIR_MANO: "La web no ha podido pedirlo: hay que pedirlo a mano", NOVEDAD: "Contado al cliente en su enlace:", NOVEDAD_NO: "Quitado del enlace del cliente:", ESTADO: "", COBRO: "Cobro", DEVOLUCION: "Devolución", ANULACION: "Cobro anulado", AVISO: "Aviso preparado por WhatsApp", AVISO_NO: "Aviso deshecho", CITA_AV: "Cita recordada al cliente", CITA_AV_NO: "Recordatorio de la cita deshecho", PERDIDO: "Dado por perdido", PERDIDO_NO: "Vuelve a estar pendiente", FIRMA: "Firma del cliente", RECEP_OK: "El cliente confirma lo apuntado:", RECEP_NO: "El cliente dice que algo no está bien:", RECEP_VISTO: "Hablado con el cliente", EXTRA: "Añadido durante la reparación:", EXTRA_SI: "Acepta lo añadido:", EXTRA_NO: "No quiere lo añadido:", EXTRA_SIN: "Se hace sin preguntarle:", EXTRA_OTRA: "Vuelve a estar sin contestar:", PRESU_SI: "El cliente acepta el presupuesto desde su enlace:", DUDA: "El cliente ha escrito desde su enlace:", UNIR: "Contacto unido", TIPO: "", REVISADO: "Cobro revisado", HECHO: "Hecho:", HECHO_NO: "Vuelve a estar sin hacer:", FOTO: "Foto añadida", FOTO_CLI: "El cliente ve una foto junto a:", FOTO_CLI_NO: "El cliente deja de ver una foto", REV_AVISO: "Aviso de la próxima revisión por WhatsApp", REV_NO: "Esta vez no se le avisa de la revisión", REV_OTRA: "Deshecho lo del aviso de revisión", AVISOS_NO: "No quiere que le avisemos de las revisiones", AVISOS_SI: "Vuelve a querer avisos de revisión", FOTO_NO: "Foto quitada de la ficha", FOTO_SI: "Foto recuperada", TARDE: "Un cambio llegó tarde y no se aplicó", CLIENTE_NUEVO: "Cliente creado", OLVIDAR: "Datos personales borrados" };
  const NC = { TEXTO: "Texto", CLIENTE: "Cliente", CLIENTETEXTO: "Cliente", BICI: "Bici", IMPORTE: "Importe", FECHA: "Fecha", HORA: "Hora", RESP: "Lo lleva", PROVEEDOR: "Proveedor", ENTREGA: "Prometida para el", ENTREGAHORA: "Hora de entrega", MAXIMO: "Llamar si pasa de", DEJA: "Deja con la bici", LLEGA: "Cómo llega", SERIE: "Número de serie", RDIA: "Día de taller", RHORA: "Hora de taller", N: "Nombre", AP: "Apodo", TEL: "Teléfono", TEL2: "Otro teléfono", MAIL: "Correo", NOTAS: "Notas", DNI: "DNI", NAC: "Fecha de nacimiento", DIR: "Dirección", CP: "Código postal", POB: "Población", PROV: "Provincia" };
  function histHtml(h) {
    return h.slice().sort((a, b) => b.fecha.localeCompare(a.fecha)).map(x => {
      const m = /^(?:CAMPO|CLIENTE)_(.+)$/.exec(x.accion); let t;
      if (x.accion === "NOTA") return `<li><div class="nota">${esc(x.texto)}</div><small>${esc(x.por)}, ${fecha(x.fecha, 1)}</small></li>`;
      if (m && NC[m[1]]) { const v = s => m[1] === "IMPORTE" || m[1] === "MAXIMO" ? R.euros(+s) : m[1] === "CLIENTE" ? nomT(cli(s)) : m[1] === "FECHA" || m[1] === "ENTREGA" || m[1] === "RDIA" ? fecha(s) : s; t = `${NC[m[1]]}: ${esc(v(x.despues) || "sin poner")}${x.antes && x.antes !== "0" ? ` (antes, ${esc(v(x.antes))})` : ""}`; }
      else if (x.accion === "TIEMPO") t = `Tiempo puesto a mano: ${esc(x.despues)} (antes, ${esc(x.antes)})`;
      else if (x.accion === "TRABAJOS") t = "Trabajos y piezas: " + esc(x.despues || "ninguno") + (x.antes ? ` (antes, ${esc(x.antes)})` : "");
      else if (x.accion === "RESERVA") t = "Reserva de taller: " + (x.despues ? esc(fecha(x.despues.slice(0, 10), x.despues.slice(11))) : "quitada");
      else if (x.accion === "PRESU") t = esc(x.despues) + ", " + esc(x.texto);
      else if (x.accion === "SEGUIR") t = "Presupuesto: " + esc(x.despues.charAt(0).toLowerCase() + x.despues.slice(1)) + (x.texto ? ". " + esc(x.texto) : "");
      else if (x.accion === "RECEP_OK") t = NH.RECEP_OK + " " + esc(x.despues);
      else if (/^NOVEDAD/.test(x.accion)) t = NH[x.accion] + " " + esc(x.texto || "");
      else if (x.accion === "RECEP_NO") t = NH.RECEP_NO + " " + esc(x.texto || "") + `<br><span class="sub">Lo que vio: ${esc(x.despues)}</span>`;
      else if (x.accion === "DUDA") t = NH.DUDA + " " + esc(x.texto || "");
      else if (/^EXTRA|^PRESU_SI$|^FOTO_CLI$/.test(x.accion)) t = NH[x.accion] + " " + esc(x.despues) + (x.texto ? ". " + esc(x.texto) : "");
      else if (/^HECHO/.test(x.accion)) t = NH[x.accion] + " " + esc(x.despues);
      else if (x.accion === "ESTADO" || x.accion === "TIPO") t = `${esc(x.despues)}${x.texto ? ". " + esc(x.texto) : ""}`;
      else if (x.accion === "AVISO" && x.texto === "RESENA") t = "Reseña pedida por WhatsApp";
      else { const md = x.texto && MEDIO(x.texto.split(" · ")[0]); t = [NH[x.accion] || x.accion, /COBRO|DEVOL|ANULACION|FIRMA|PERDIDO$/.test(x.accion) ? x.despues : "", md ? md[1].toLowerCase() : x.accion === "PERDIDO" ? x.texto : ""].filter(Boolean).map(esc).join(", "); }
      return `<li>${t}<small>${esc(x.por)}, ${fecha(x.fecha, 1)}</small></li>`;
    }).join("");
  }
  function historial(clave, filtro) {
    const locales = D.st.hist.filter(filtro), v = S.viejas[clave];
    if (!D.DEMO && (!v || v.rev !== D.rev)) { const rev = D.rev, antes = v; S.viejas[clave] = { rev, hist: v ? v.hist : [] }; const [a, b] = clave.split("|"); D.historial(a, b).then(r => { S.viejas[clave] = { rev, hist: r.hist }; if ((S.ficha || "|" + S.cliente) === clave || S.ficha + "|" === clave) pintaSiQuieto(); }).catch(() => { S.viejas[clave] = { rev, hist: antes ? antes.hist : [] }; }); }
    const ids = {}; return (v ? v.hist : []).concat(locales).filter(h => { const k = h.opId + h.accion + h.despues; if (ids[k]) return false; ids[k] = 1; return true; });
  }
  /** A los clientes se les escribe solo desde el terminal de la tienda: en otro sitio saldría del WhatsApp personal de quien lo abre. */
  const SOLO_TERMINAL = "Los WhatsApp a clientes se mandan solo desde el terminal de la tienda.";
  const puede = t => D.whats || !["avisar", "recordar", "mandar"].includes(t.accion);
  const contacto = c => { const t = R.telefono(c && c.tel); return c && t ? (D.DEMO ? `<button type="button" class="b s" data-a="demoTel">Llamar</button>` : `<a class="b s" href="tel:${t.length === 9 ? "+34" + t : t}">Llamar</a>`) : ""; };
  /** Las tareas de un pedido web, juntas: quién lleva cada una y cómo va. */
  function pedidoHtml(f) {
    const m = /^web-p-([A-Za-z0-9]+)-/.exec(f.id), l = m ? ["bici", "resto", "factura", "abono"].map(x => D.st.fichas[`web-p-${m[1]}-${x}`]).filter(Boolean) : []; if (!l.length || (l.length < 2 && !/-bici$/.test(l[0].id))) return "";
    const rep = R.repartoDe(D.st), q = l => esc(l.join(" o ") || "Nadie"), est = x => x.espera ? "Esperando al proveedor" : esc(x.estado === "ANULADA" ? "Anulada" : R.nombrePaso(x.tipo, x.estado));
    // La bici es una sola ficha con dos tareas seguidas: montarla en el taller y mandar el paquete.
    const filas = [].concat(...l.map(x => {
      const de = q(R.quienes(x, D.st)); if (/-abono$/.test(x.id)) return [[x, "Abono", de, est(x)]]; if (/-factura$/.test(x.id)) return [[x, "Ticket o factura", de, est(x)]];
      if (!/-bici$/.test(x.id)) return [[x, "Preparar el paquete", de, est(x)]]; if (x.estado === "ANULADA") return [[x, "Preparar la bici", de, est(x)]];
      const i = R.TIPOS[x.tipo].pasos.findIndex(p => p[0] === x.estado), f2 = x.tipo === "VENTA" ? "Entregar la bici" : "Enviar el paquete";
      return [[x, "Preparar la bici", i ? q(rep.taller) : x.espera ? q(rep.taller) : de, i ? "Hecha" : x.espera ? est(x) : "Pendiente"], [x, f2, i ? de : q(rep.atencion), x.estado === R.TIPOS[x.tipo].fin ? "Hecha" : i ? "Pendiente" : "Cuando esté montada"]];
    }));
    return `<div class="sec"><h2>Tareas de este pedido</h2>${filas.map(([x, n, de, e]) => `<div class="din"><span>${x.id === f.id ? `<b>${n}</b>` : `<button type="button" class="enl" data-f="${esc(x.id)}">${n}</button>`}<br><small class="sub">${de}</small></span><span style="text-align:right">${e}</span></div>`).join("")}</div>`;
  }
  function fichaHtml(f) {
    const c = cli(f.cliente), t = tocaA(f), T = R.TIPOS[f.tipo], d = R.debe(f), i = T.pasos.findIndex(p => p[0] === f.estado), an = f.estado === "ANULADA", mv = Object.values(D.st.movs).filter(m => m.ficha === f.id).sort((a, b) => a.fecha.localeCompare(b.fecha));
    const h = historial(f.id + "|", x => x.ficha === f.id), favor = f.tipo === "A_FAVOR";
    return cab((R.interno(f) ? "Trabajo interno" : T.nombre) + (an ? ", anulada" : ""), f.tipo) + `
      <h1>${c ? `<button type="button" class="enl" data-c="${esc(c.id)}">${nomA(c)}</button>` : f.clienteTexto ? esc(f.clienteTexto) : R.interno(f) ? "Montaje de bicis" : "Sin cliente"}</h1>
      <p class="sub num" style="margin:2px 0 0">${c ? esc(c.tel || "Sin teléfono") : ""}${f.bici ? (c ? " · " : "") + esc(f.bici) : ""}</p>
      <textarea class="campo-t" data-campo="texto" maxlength="300" rows="1" aria-label="Qué hay que hacer">${esc(f.texto)}</textarea>${f.eti ? `<div class="etis">${eti(f)}</div>` : ""}
      ${an || favor ? "" : `<ol class="pasos">${T.pasos.filter(p => (p[0] !== "CITA" && p[0] !== "ARCHIVADO") || f.estado === p[0]).map(p => { const j = T.pasos.indexOf(p); return `<li><button type="button" data-paso="${p[0]}" class="${j < i && p[0] !== "ESPERA_PIEZA" ? "ya" : ""}" ${j === i ? 'aria-current="step"' : ""}>${p[1]}</button></li>`; }).join("")}</ol>`}
      ${f.dudoso ? `<p class="motivo n2">Mira los cobros: puede haber uno repetido o de más. <button type="button" class="enl" data-a="revisado">Está bien</button></p>` : t.motivo ? `<p class="motivo n${t.nivel}">${esc(t.motivo)}${/cliente|cita|era para|es para|revisión|quedasteis|preguntar|archiva|pensando|presupuesto|no quiere/i.test(t.motivo) || !R.dias(f.movido, hoy()) ? "" : ", " + cuando(f.movido)}.</p>` : ""}
      ${f.entrega && EN_TALLER.includes(f.estado) && !/^E(s|ra) para/.test(t.motivo) ? `<p class="motivo">Prometida para el ${esc(fechaLarga(f.entrega) + (f.entregaHora ? ", a las " + f.entregaHora : ""))}.</p>` : ""}
      ${f.maximo && f.importe > f.maximo && !R.cerrada(f) ? `<p class="motivo n2">Pasa de los ${R.euros(f.maximo)} que dijo. Llámale antes de seguir.</p>` : ""}
      ${R.deMas(f) && !R.cerrada(f) ? `<p class="motivo n2">El presupuesto que aceptó era de ${R.euros(f.presu.cent)} y ahora suma ${R.euros(R.deMas(f))} más. Avísale antes de seguir.</p>` : ""}
      ${f.duda && !an ? `<div class="sec"><h2>El cliente ha escrito</h2><p class="n2">«${esc(f.duda.texto)}»</p><p class="sub">${fecha(f.duda.fecha, 1)}, desde su enlace.</p></div>` : ""}
      <div class="hacer">${!an && c && R.entregada(f) && !d && urlResena() ? `<button type="button" class="b wa" data-a="resena">Pedir reseña</button>` : ""}${an ? `<button type="button" class="b s" data-a="recuperar">Recuperar</button>` : t.boton && puede(t) ? `<button type="button" class="b" data-hacer="${esc(f.id)}">${t.boton}</button>` : ""}${!an && t.accion !== "avisar" && t.accion !== "recordar" && t.accion !== "mandar" && !R.interno(f) ? (D.whats ? `<button type="button" class="b s" data-a="whatsapp">WhatsApp</button>` : "") : !an && R.citaToca(f, hoy(), aj()) ? `<button type="button" class="b s" data-a="citaAvisada">Ya está avisado</button>` : t.accion === "recordar" && d ? `<button type="button" class="b s" data-a="cobrar">Cobrar</button>` : !an && T.fin === "ENTREGADA" && f.estado !== "ENTREGADA" ? `<button type="button" class="b s" data-a="entregar">Entregar</button>` : !an && f.tipo === "PRESUPUESTO" ? `<button type="button" class="b s" data-a="aceptar">Ha dicho que sí</button>` : !an && f.tipo === "REVISION" ? `<button type="button" class="b s" data-paso="HECHA">Hecha</button>` : ""}${contacto(c)}</div>${an || puede(t) ? "" : `<p class="sub">${SOLO_TERMINAL}</p>`}
      ${revHtml(f, an)}${relojHtml(f, an)}${pedidoHtml(f)}${extraHtml(f, an)}${recepHtml(f, an)}${seguirHtml(f, an)}${trabajosHtml(f, an)}${cliHtml(f, an)}${fotosHtml(f, an)}
      ${f.tipo === "TAREA" ? "" : `<div class="sec"><h2>${favor ? "Saldo a favor" : "Dinero"}</h2><div class="din num" style="align-items:center"><span>${f.tipo === "PRESUPUESTO" ? "Presupuesto" : "Importe"}</span>${(f.trabajos || []).length && (f.tipo === "TALLER" || f.tipo === "PRESUPUESTO" || deArt(f)) ? `<b>${R.euros(f.importe)}</b>` : `<input data-campo="importe" inputmode="decimal" value="${enCaja(f.importe)}" placeholder="0" aria-label="Importe en euros" style="width:110px;height:40px;text-align:right;border:1px solid #cfcad9;border-radius:8px;padding:0 10px;background:#fff">`}</div>
      ${mv.map(m => { const md = MEDIO(m.medio); return `<div class="din num"${m.anulado || m.anula ? ' style="color:var(--gris);text-decoration:line-through"' : ""}><span>${m.cent < 0 && !m.anula ? "Devuelto" : favor ? "Usado" : "Cobrado"}${md ? " en " + md[1].toLowerCase() : ""}, ${fecha(m.fecha)}${m.anulado || m.anula ? "" : ` <button type="button" class="enl" data-anulamov="${esc(m.id)}">Quitar</button>`}</span><span>${R.euros(m.cent)}</span></div>`; }).join("")}
      ${(f.importe && f.tipo !== "PRESUPUESTO" && !an) || f.cobrado ? `<div class="din total num"><span>${favor ? "Le queda" : R.resto(f) < 0 ? "Ha pagado de más" : d ? "Debe" : "Queda por pagar"}</span><span class="${d ? "debe" : ""}">${R.euros(Math.abs(R.resto(f)))}</span></div>` : ""}
      <div class="linea">${!an && !favor && R.resto(f) > 0 && f.tipo !== "PRESUPUESTO" ? `<button type="button" class="b s" data-a="${R.entregada(f) ? "cobrar" : "senal"}">${R.entregada(f) ? "Apuntar un pago" : "Apuntar una señal"}</button>` : ""}${d ? `<button type="button" class="b t" data-a="perdido">Dar por perdido</button>` : f.perdido ? `<span class="sub">Dado por perdido: ${esc(f.perdido)}</span><button type="button" class="b t" data-a="noPerdido">Volver a reclamar</button>` : ""}</div></div>`}
      <div class="sec"><h2>Datos</h2><div class="dl">${R.interno(f) ? `<label>Minutos en total<input type="number" min="15" step="15" class="num" data-tiempo value="${f.minutos}"></label>` : `<label>Bici<input data-campo="bici" value="${esc(f.bici)}" list="bicis"></label>`}${f.tipo === "TALLER" && f.estado !== "CITA" ? `<label>Prometida para el<input type="date" data-campo="entrega" value="${esc(f.entrega || "")}"></label><label>Hora de entrega<input type="time" data-campo="entregaHora" value="${esc(f.entregaHora || "")}"></label><label>Llamar si pasa de<input data-campo="maximo" class="num" inputmode="decimal" placeholder="Sin límite" value="${enCaja(f.maximo)}"></label><label>Número de serie<input data-campo="serie" value="${esc(f.serie || "")}"></label><label>Qué deja con la bici<input data-campo="deja" value="${esc(f.deja || "")}"></label><label>Cómo llega<input data-campo="llega" value="${esc(f.llega || "")}"></label>` : ""}${f.tipo !== "TALLER" || f.estado === "CITA" || f.fecha ? `<label>${f.estado === "CITA" ? "Día" : "Dejarlo para el"}<input type="date" data-campo="fecha" value="${esc(f.fecha)}"></label>` : ""}${f.estado === "CITA" || (f.hora && f.tipo !== "TALLER") ? `<label>Hora<input type="time" data-campo="hora" value="${esc(f.hora)}"></label>` : ""}${f.tipo === "PEDIDO" || f.tipo === "GARANTIA" || f.estado === "ESPERA_PIEZA" ? `<label>Proveedor<input data-campo="proveedor" value="${esc(f.proveedor)}"></label>` : ""}<label>Lo lleva<select data-campo="resp"><option value="">${f.resp ? "Según el reparto" : esc(R.quienes(f, D.st).join(" o ")) || "Cualquiera"}</option>${D.equipo.map(e => `<option ${e === f.resp ? "selected" : ""}>${esc(e)}</option>`).join("")}</select></label></div>
      <datalist id="bicis">${c ? [...new Set(deCli(c.id).map(x => x.bici).filter(Boolean))].map(b => `<option value="${esc(b)}">`).join("") : ""}</datalist>
      <div class="linea">${R.interno(f) ? "" : `<button type="button" class="b t" data-a="cambiarCli">${c ? "Cambiar de cliente" : "Poner cliente"}</button>`}${f.tipo === "TALLER" && !an ? `<button type="button" class="b t" data-a="resguardo">Imprimir resguardo</button>` : ""}${f.tipo === "TALLER" && !an && momento(f) === "ENTREGA" && !(f.firmas && f.firmas.ENTREGA) ? `<button type="button" class="b t" data-a="firma">Firma al recogerla (opcional)</button>` : ""}${R.interno(f) ? "" : `<button type="button" class="b t" data-a="tipo">Cambiar de tipo</button>`}${an || d ? "" : `<button type="button" class="b t" data-a="anular">Anular ficha</button>`}</div>${firmasHtml(f)}</div>
      <div class="sec"><h2>Notas e historial</h2><form class="una" data-nota><input name="x" placeholder="Escribe una nota" aria-label="Nota nueva" autocomplete="off" maxlength="2000" value="${esc(S.nota[f.id] || "")}"><button class="b s">Añadir</button></form><ul class="hist">${histHtml(h)}</ul></div>`;
  }
  /** Al dejar la bici, el cliente confirma desde un enlace lo que se ha apuntado. */
  function recepHtml(f, an) {
    const v = f.recep || {}, viva = R.recepViva(f); if (an || f.tipo !== "TALLER" || ((R.presuVivo(f) || R.porAceptar(f).length) && (!v.e || v.e === "FALTA")) || (!viva && v.e !== "OK" && v.e !== "CAMBIO")) return "";
    // Con el presupuesto aceptado o la bici terminada ya no hay nada que confirmar.
    if ((!v.e || v.e === "FALTA") && (f.estado === "LISTA" || (f.presu && f.presu.e === "ACEPTADO"))) return "";
    const mayus = x => x.replace(/^./, y => y.toUpperCase()), falta = !v.e || v.e === "FALTA", t = v.e === "OK" ? `${mayus(fecha(v.fecha, 1))}.${viva && R.recepCambiada(f) ? " Después se ha cambiado algo. Si afecta al precio o a la entrega, mándaselo otra vez." : ""}`
      : v.e === "ENVIADO" ? `Enlace preparado: ${fecha(v.fecha, 1)}. Todavía no ha contestado.` : v.e === "CAMBIO" ? `Dice que algo no está bien (${fecha(v.fecha, 1)}): «${esc(v.texto || "")}»` : v.e === "HABLADO" ? `Dijo que algo no estaba bien y ya está hablado.${v.texto ? ` «${esc(v.texto)}»` : ""} Si has cambiado algo, mándaselo otra vez.` : f.cliente ? "Mándale el enlace para que vea lo apuntado y lo confirme desde su móvil." : "Ponle un cliente a la ficha para poder mandarle el enlace.";
    const b = viva && f.cliente && !(v.e === "OK" && !R.recepCambiada(f)) ? D.whats ? `<button type="button" class="b s" data-a="recepcion">${falta ? "Mandar el enlace" : "Mandárselo otra vez"}</button>` : `<span class="sub">El enlace se manda desde el terminal de la tienda.</span>` : "";
    return `<div class="sec"><h2>${v.e === "OK" ? "Confirmado por el cliente" : "Confirmación del cliente"}</h2><p class="${v.e === "CAMBIO" ? "n2" : "sub"}">${t}</p>${b ? `<div class="linea">${b}</div>` : ""}</div>`;
  }
  /** Cómo va, tal como lo ve el cliente en su enlace, y lo que se le quiera contar. */
  function cliHtml(f, an) {
    const e = !an && f.cliente ? R.estadoCliente(f, hoy()) : null; if (!e) return ""; const l = f.nov || [];
    return `<div class="sec"><h2>Lo que ve el cliente en su enlace</h2><p class="sub">«${esc(e.t)}», desde ${fecha(e.desde, 1)}. Se actualiza solo cada vez que cambiáis de paso.</p>
      ${l.length ? `<ul class="tareas">${l.slice().reverse().map(x => `<li><span>${esc(x.t)} <small class="sub">${fecha(x.f, 1)}</small></span><button type="button" class="enl" data-novno="${esc(x.id)}">Quitar</button></li>`).join("")}</ul>` : ""}
      <form class="una" data-nov style="margin:12px 0"><input name="x" placeholder="Ya ha llegado la pieza" aria-label="Contarle algo al cliente en su enlace" autocomplete="off" maxlength="300" value="${esc(S.nota["nov|" + f.id] || "")}"><button class="b s">Publicar</button></form>
      <p class="sub">No le llega ningún aviso: lo ve al abrir el enlace, que vale hasta 30 días después de entregar.</p>
      ${D.whats && !R.presuVivo(f) && !R.porAceptar(f).length && !R.recepFalta(f) ? `<div class="linea"><button type="button" class="b s" data-a="estadoManda">Mandarle el enlace</button></div>` : ""}</div>`;
  }
  /** Las fotos que el cliente ve junto a lo que se le pregunta. */
  function fotosExtra(f) {
    if (!conFotos(f)) return ""; const l = R.fotosPara(f);
    return `${l.length ? `<div class="fotos">${l.map(x => `<button type="button" data-foto="${esc(x.id)}" aria-label="Foto que ve el cliente">${D.minis(x.id) ? `<img src="${esc(D.minis(x.id))}" alt="">` : `<span class="sub">Cargando</span>`}<small>${esc(x.ks.length === 1 ? (f.trabajos.find(y => y.k === x.ks[0]) || {}).n : "Con todo")}${D.sinSubir(x.id) ? " · sin subir" : ""}</small></button>`).join("")}</div><p class="sub">${l.length === 1 ? "Esta foto la ve" : "Estas fotos las ve"} el cliente en su enlace, junto al precio.</p>` : ""}<div class="linea"><button type="button" class="b s" data-a="fotosCli">${l.length ? "Cambiar las fotos que ve" : "Enseñarle una foto"}</button></div>`;
  }
  /** Lo que ha salido con la bici ya en el taller. */
  function extraHtml(f, an) {
    if (!an && f.tipo === "PRESUPUESTO" && f.acep) return `<div class="sec"><h2>Aceptado por el cliente</h2><p class="sub">${fecha(f.acep.fecha, 1)}, por ${R.euros(f.acep.cent)}, desde su enlace.</p>${R.recepHuella(f) !== f.acep.h ? `<p class="n2">Después se ha cambiado algo. Mándaselo otra vez.</p>` : ""}</div>`;
    const l = R.porAceptar(f), no = (f.trabajos || []).filter(x => x.a === "N"); if (an || f.tipo !== "TALLER" || f.estado === "ENTREGADA" || (!l.length && !no.length)) return "";
    const e = f.extra || {}, fila = (x, b) => `<li><span>${esc(x.n)}${x.c > 1 ? ` (${x.c})` : ""}${x.z ? ` <small class="sub">pieza</small>` : ""}</span><span class="num">${R.euros(x.p * x.c)}${b || ""}</span></li>`;
    return (l.length ? `<div class="sec"><h2>Añadido, sin contestar</h2><ul class="tareas">${l.map(x => fila(x)).join("")}</ul>${e.nota ? `<p class="sub">«${esc(e.nota)}»</p>` : ""}${fotosExtra(f)}
      <p class="${e.mas ? "n2" : "sub"}">${e.mas ? "Has cambiado algo después de mandárselo. Mándaselo otra vez." : e.env ? `Enlace preparado: ${fecha(e.env, 1)}. Todavía no ha contestado.` : "Todavía no se le ha preguntado al cliente."} Ya está sumado en el importe.</p>
      ${D.whats && f.cliente ? `<div class="linea"><button type="button" class="b" data-a="extraManda">${e.env ? "Mandar el enlace otra vez" : "Mandar el enlace"}</button></div>` : f.cliente ? `<p class="sub">El enlace se manda desde el terminal de la tienda.</p>` : ""}
      <div class="medios resp"><button type="button" class="b s" data-a="extraSi">Ha dicho que sí</button><button type="button" class="b s" data-a="extraNo">No lo quiere</button>${l.length > 1 ? `<button type="button" class="b s" data-a="extraParte">Solo una parte</button>` : ""}<button type="button" class="b s" data-a="extraSin">Seguir sin preguntar</button></div></div>` : "")
      + (no.length ? `<div class="sec"><h2>No lo quiere</h2>${no.some(x => x.h) ? `<p class="n2">Hay algo que ya está hecho. Habla con el cliente.</p>` : ""}<ul class="tareas">${no.map(x => fila(x, ` <button type="button" class="enl" data-alfinal="${esc(x.k)}">Al final sí</button>`)).join("")}</ul><p class="sub">No suma en el importe.</p></div>` : "");
  }
  /** Lo que ha dicho el cliente del presupuesto y lo que toca después. */
  function seguirHtml(f, an) {
    const vivo = R.presuVivo(f), x = R.resultado(f).e; if (an || (!vivo && ((x !== "NO" && x !== "ARCHIVADO") || R.entregada(f)))) return "";
    if (f.acep && f.tipo === "PRESUPUESTO") return "";
    if (!vivo) return `<div class="sec"><h2>Presupuesto ${x === "NO" ? "rechazado" : "archivado"}</h2><p class="sub">${x === "NO" ? esc(R.NOES[f.noPor] || "No lo quiere") : "Sin respuesta del cliente"}, ${cuando(R.resultado(f).fecha)}.${f.tipo === "TALLER" ? ` La bici sigue en la tienda hasta que la recoja.${f.importe ? ` Solo se cobra lo que ya está hecho: ${R.euros(f.importe)}.` : ""}` : ""}</p><div class="linea"><button type="button" class="b s" data-a="abrirPresu">Volver a abrirlo</button><button type="button" class="b s" data-a="siPresu">Ha dicho que sí</button></div></div>`;
    const s = R.seguimiento(f, aj()), pasado = s.vale < hoy();
    return `<div class="sec"><h2>¿Qué ha dicho del presupuesto?</h2><div class="medios resp">${f.tipo === "TALLER" && tocaA(f).accion !== "presuOk" ? `<button type="button" class="b s" data-a="siPresu">Ha dicho que sí</button>` : ""}<button type="button" class="b s" data-a="presuNo">No lo quiere</button><button type="button" class="b s" data-seguir="PIENSA">Se lo está pensando</button><button type="button" class="b s" data-a="otroDia">Llamar otro día</button><button type="button" class="b s" data-seguir="NOCONTESTA">No contesta</button></div>
      <p class="sub">Enviado: ${fecha(s.enviado)}. ${s.n ? plural(s.n, "contacto", "contactos") + " después. " : ""}${s.proximo ? "Siguiente: " + fecha(s.proximo) + ". " : ""}${R.noSeArchiva(f) ? "No se archiva solo, porque ya se está trabajando en ella." : "Se archiva solo: " + fecha(s.archiva) + "."}</p><p class="sub${pasado ? " n2" : ""}">${pasado ? "El precio valía hasta el " : "Mantiene el precio hasta el "}${fecha(s.vale)}.${!pasado && R.dias(hoy(), s.vale) <= 3 ? " Le quedan pocos días." : ""}</p></div>`;
  }
  /** Lo que lleva por dentro un trabajo, con lo ya marcado. Lo marcado que ya no esté en la lista también se enseña. */
  function pasosDe(f, x) {
    if (x.z || f.tipo !== "TALLER" || !D.servidorDesde("2.26.0")) return []; const s = x.s || [], l = TF.pasos(x.id, D.st.ajustes.pasos, f.tbici, f.elec).map(p => p.cab ? p : Object.assign({ h: s.find(y => y[0] === p.t) }, p));
    return l.concat(s.filter(y => !l.some(p => !p.cab && p.t === y[0])).map(y => ({ t: y[0], h: y })));
  }
  const faltanPasos = (f, x) => pasosDe(f, x).filter(p => !p.cab && !p.h).length;
  function pasosHtml(f, x, abierta) {
    const l = pasosDe(f, x), n = l.filter(p => !p.cab), h = n.filter(p => p.h).length; if (!n.length) return ""; const c = f.id + "|" + x.k;
    return `<li class="pasos"><details data-pasos="${esc(c)}" ${S.pasos[c] ? "open" : ""}><summary><span>Lo que lleva</span><b class="num">${h} de ${n.length}</b></summary><ul>${l.map(p => p.cab ? `<li class="grupo-p">${esc(p.t)}</li>` : `<li><label><input type="checkbox" data-paso="${esc(p.t)}" data-de="${esc(x.k)}" ${p.h ? "checked" : ""} ${abierta ? "" : "disabled"}><span>${esc(p.t)}</span></label>${p.h && p.h[2] ? `<small>${esc(p.h[2])}, ${cuando(p.h[1])}</small>` : ""}</li>`).join("")}</ul></details></li>`;
  }
  function trabajosHtml(f, an) {
    if (deArt(f)) { const la = R.cuentan(f.trabajos); return !la.length && (an || !conCaja()) ? "" : `<div class="sec"><h2>Artículos</h2>${la.length ? `<ul class="tareas">${la.map(x => `<li><span>${esc(x.n)}${x.c > 1 ? ` (${x.c})` : ""}</span><span class="num">${R.euros(x.p * x.c)}</span></li>`).join("")}</ul>` : `<p class="sub">Elige qué se lleva y bajará del stock al cobrarlo.</p>`}${an ? "" : `<div class="linea"><button type="button" class="b s" data-a="trabajos">${la.length ? "Cambiar artículos" : "Elegir artículos"}</button></div>`}</div>`; }
    if (f.tipo !== "TALLER" && f.tipo !== "PRESUPUESTO") return ""; const l = R.cuentan(f.trabajos), m = R.minutosDe(f), t = R.tramosDe(D.st, f), p = f.presu, abierta = !an && f.estado !== "ENTREGADA";
    const uno = x => `<li>${f.tipo === "TALLER" ? `<label><input type="checkbox" data-hecho="${esc(x.k)}" ${x.h ? "checked" : ""} ${abierta ? "" : "disabled"}><span>${esc(x.n)}${x.c > 1 ? ` (${x.c})` : ""}${x.a ? ` <small class="sub">${{ P: "añadido, sin contestar", S: "añadido, dice que sí", V: "añadido sin preguntar" }[x.a]}</small>` : ""}</span></label>` : `<span>${esc(x.n)}${x.c > 1 ? ` (${x.c})` : ""}</span>`}<span class="num">${R.euros(x.p * x.c)}</span></li>${pasosHtml(f, x, abierta)}`, mano = l.filter(x => !x.z), pz = l.filter(x => x.z);
    return `<div class="sec"><h2>Trabajos</h2>${mano.length ? `<ul class="tareas">${mano.map(uno).join("")}</ul>` : `<p class="sub">${pz.length ? "Ninguno apuntado." : "Elige los trabajos y las piezas, y se suman solos el precio y el tiempo."}</p>`}${pz.length ? `<h2 class="pz">Piezas</h2><ul class="tareas">${pz.map(uno).join("")}</ul>` : ""}
      ${m ? `<p class="sub">${tiempo(m)} de taller. ${t.length ? "Reservado " + esc(franjaTxt(t)) + "." : ["ENTRADA", "EN_MARCHA"].includes(f.estado) ? "Sin hora reservada en la agenda." : f.estado === "ESPERA_PIEZA" ? "Mientras espera la pieza no ocupa la agenda." : ""}</p>` : ""}
      ${p ? `<p class="sub">${{ ENVIADO: "Presupuesto enviado", ACEPTADO: "Presupuesto aceptado", RECHAZADO: "No acepta el presupuesto", ARCHIVADO: "Presupuesto archivado sin respuesta" }[p.e]}, ${cuando(p.fecha)}.</p>` : ""}
      ${an ? "" : `<div class="linea">${R.puedeExtra(f) && f.importe ? `<button type="button" class="b s" data-a="extra">Añadir algo que ha salido</button>` : ""}<button type="button" class="b s" data-a="trabajos">${l.length ? "Cambiar trabajos y piezas" : "Elegir trabajos y piezas"}</button>${D.whats && abierta && f.estado !== "LISTA" && f.importe && !R.porAceptar(f).length ? `<button type="button" class="b s" data-a="presu">${(p && p.e) || f.estado === "ENVIADO" ? "Volver a mandar el presupuesto" : "Mandar presupuesto"}</button>` : ""}</div>`}</div>`;
  }
  // ---------- Fotos ----------
  const visibles = f => (f.fotos || []).filter(x => !x.oculta), pideMinis = {};
  function fotosHtml(f, an) {
    if (f.tipo === "A_FAVOR") return ""; const l = visibles(f), bici = ["TALLER", "GARANTIA", "ENVIO"].includes(f.tipo);
    if (l.some(x => !D.minis(x.id)) && !(pideMinis[f.id] > Date.now() - 20000)) { pideMinis[f.id] = Date.now(); D.verMinis(f).then(() => { if (S.ficha === f.id) pintaSiQuieto(); }).catch(() => {}); }
    return `<div class="sec"><h2>Fotos</h2>${l.length ? `<div class="fotos">${l.map(x => `<button type="button" data-foto="${esc(x.id)}" aria-label="Foto: ${esc(x.nota || "sin nota")}, ${fecha(x.fecha, 1)}">${D.minis(x.id) ? `<img src="${esc(D.minis(x.id))}" alt="">` : `<span class="sub">Cargando</span>`}<small>${esc(x.nota || fecha(x.fecha))}${D.sinSubir(x.id) ? " · sin subir" : ""}</small></button>`).join("")}</div>` : `<p class="sub">${bici ? "Haz fotos de cómo llega y de lo que se va haciendo. Se quedan en el historial de la bici." : "Todavía no tiene fotos."}</p>`}
      ${an ? "" : `<div class="linea">${tactil() ? `<button type="button" class="b s" data-camara="${esc(f.id)}">Hacer foto</button><button type="button" class="b s" data-galeria="${esc(f.id)}">Elegir de la galería</button>` : `<button type="button" class="b s" data-galeria="${esc(f.id)}">Añadir fotos</button>`}${D.whats && l.length && f.cliente ? `<button type="button" class="b s" data-a="mandaFotos">Mandárselas al cliente</button>` : ""}</div>`}</div>`;
  }
  const tactil = () => { try { return matchMedia("(pointer: coarse)").matches; } catch (e) { return false; } };
  /** El selector vive fuera de la lista: así la foto no se pierde si la pantalla se repinta mientras la cámara está abierta. */
  function pideFoto(id, camara, alHacer) {
    const f = D.st.fichas[id], v = $("#saca"); if (!f) return; if (v) v.remove(); const i = document.createElement("input"); i.type = "file"; i.id = "saca"; i.accept = "image/*"; i.hidden = true; if (camara) i.setAttribute("capture", "environment"); else i.multiple = true;
    i.onchange = () => { const l = [...i.files]; i.remove(); if (!l.length) return; guardaFotos(f, l, alHacer); };
    document.body.append(i); i.click();
  }
  /** Lista para hacer la foto en dos toques: se busca la bici y se pulsa «Foto». Primero lo que está en marcha y lo de cada uno. */
  function pintaFotos() {
    const q = S.fq.trim(), limpia = x => String(x || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, ""), pal = limpia(q).split(/\s+/).filter(Boolean), orden = f => (f.tipo === "TAREA" ? 8 : { EN_MARCHA: 0, ENTRADA: 1, LISTA: 2, ESPERA_PIEZA: 3 }[f.estado] || 4) + (mia(f) ? 0 : .5);
    const l = Object.values(D.st.fichas).filter(f => ["TALLER", "GARANTIA", "ENVIO", "TAREA"].includes(f.tipo) && !R.cerrada(f) && (f.estado !== "CITA" || q || f.fecha === hoy())).filter(f => { if (!pal.length) return true; const c = cli(f.cliente) || {}, t = limpia([c.n, c.ap, c.tel, f.clienteTexto, f.bici, f.texto].join(" ")); return pal.every(p => t.includes(p)); }).sort((a, b) => orden(a) - orden(b) || String(b.act || b.fecha || "").localeCompare(String(a.act || a.fecha || "")));
    $("#resto").innerHTML = l.length ? `<ul class="para-foto">${l.slice(0, 60).map(f => { const n = visibles(f).length; return `<li><button type="button" class="cual" data-f="${esc(f.id)}"><b>${esc(f.bici || f.texto)}</b><span>${[nomT(cli(f.cliente)) || f.clienteTexto || "", f.bici ? f.texto : ""].filter(Boolean).map(esc).join(" · ")}</span><small>${esc(R.nombrePaso(f.tipo, f.estado))}${n ? " · " + plural(n, "foto", "fotos") : ""}</small></button><button type="button" class="b" data-${tactil() ? "camara" : "galeria"}="${esc(f.id)}" aria-label="Foto de ${esc(f.bici || f.texto)}">Foto</button></li>`; }).join("")}</ul>` : `<p class="sub" style="margin:18px 0">${q ? "Nada con ese nombre entre lo que está abierto." : "No hay ninguna reparación ni tarea abierta."}</p>`;
  }
  const cargaImg = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error("Esa foto no se puede abrir.")); i.src = src; });
  /** Reduce la foto antes de guardarla: pesa menos y se quedan fuera los datos del móvil, como la ubicación. */
  function encoge(img, lado, cal) { const e = Math.min(1, lado / Math.max(img.naturalWidth, img.naturalHeight)), c = document.createElement("canvas"); c.width = Math.max(1, Math.round(img.naturalWidth * e)); c.height = Math.max(1, Math.round(img.naturalHeight * e)); const g = c.getContext("2d"); g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0, c.width, c.height); return c.toDataURL("image/jpeg", cal); }
  async function guardaFotos(f, archivos, alHacer) {
    let bien = 0; const ids = []; const nota = { CITA: "Antes de venir", ENTRADA: "Al llegar", LISTA: "Terminada", ENTREGADA: "Al entregar" }[f.estado] || "Durante el trabajo";
    for (const a of archivos) { const u = URL.createObjectURL(a); try { const i = await cargaImg(u), g = encoge(i, 1600, .8).split(",")[1] || "", m = encoge(i, 240, .6); if (!g.startsWith("/9j/") || g.length > 3900000 || m.length > 45000) throw new Error("Esa foto no se ha podido preparar. Hazla otra vez."); const x = D.foto(f.id, nota, g, m); if (x.error) { di(x.error); break; } bien++; if (x.foto) ids.push(x.foto); } catch (e) { di(e.message); } finally { URL.revokeObjectURL(u); } }
    if (!D.dentro) { if (bien) { acceso(D.estado.fallo); di("Guardada en este móvil. Sube al volver a entrar."); } return; }
    if (alHacer) { if (ids.length) alHacer(ids); pintaPanel(); return; }
    if (bien) di(D.movil ? (bien === 1 ? "Foto hecha. Se está subiendo: no cierres todavía." : bien + " fotos hechas. Se están subiendo: no cierres todavía.") : bien === 1 ? "Foto guardada" : bien + " fotos guardadas"); if (S.tab === "fotos" && !S.ficha) pintaFotos(); else pintaPanel();
  }
  /** Las fotos que el servidor no admite: cuál es, por qué, y qué se hace con ella. */
  function fotosMal() {
    const l = D.estado.fotosMal; if (!l.length) return;
    dialogo(`<h2>${l.length === 1 ? "Una foto no se puede subir" : "Fotos que no se pueden subir"}</h2><p class="sub">Solo están en este dispositivo. El resto de lo que has hecho se guarda con normalidad.</p>${l.map((x, i) => { const f = D.st.fichas[x.ficha], c = f && cli(f.cliente); return `<div class="foto-mal">${D.minis(x.id) ? `<img src="${esc(D.minis(x.id))}" alt="Foto sin subir">` : ""}<div><b>${esc(f ? f.bici || f.texto : "Su ficha ya no está en la tienda")}</b>${c ? `<span class="sub">${esc(nomT(c))}</span>` : ""}<p>${esc(x.motivo)}</p><button type="button" class="enl" data-r="otra${i}">Probar otra vez</button> ${f ? `<button type="button" class="enl" data-r="repe${i}">Descartarla y hacer otra</button>` : `<button type="button" class="enl" data-r="fuera${i}">Descartarla</button>`}</div></div>`; }).join("")}<div class="pie"><button type="button" class="b" data-r="no">Cerrar</button></div>`, r => {
      const x = l[+r.replace(/\D/g, "")]; if (!x) return;
      if (/^otra/.test(r)) { D.reintentarFoto(x.id); return; }
      if (!confirm("La foto se borra de este dispositivo y no se puede recuperar. ¿Descartarla?")) return false;
      D.descartarFoto(x.id); if (/^repe/.test(r)) { location.hash = "#f/" + x.ficha; di("Foto descartada. Haz la nueva desde esta ficha."); } else di("Foto descartada");
    });
  }
  function verFoto(f, id) {
    const x = (f.fotos || []).find(y => y.id === id); if (!x) return;
    const laVe = R.fotosPara(f).some(y => y.id === id);
    const d = dialogo(`<h2>${esc(x.nota || "Foto")}</h2><p class="sub">${esc(x.por)}, ${fecha(x.fecha, 1)}${laVe ? ". El cliente la ve en su enlace." : ""}</p><div class="grande-f"><img src="${esc(D.minis(id) || "")}" alt="${esc(x.nota || "Foto de la bici")}"></div><div class="pie"><button type="button" class="b t" data-r="quita">Quitar de la ficha</button>${laVe ? `<button type="button" class="b s" data-r="nocli">Que no la vea el cliente</button>` : ""}${D.whats && f.cliente ? `<button type="button" class="b s" data-r="manda">Mandársela</button>` : ""}<button type="button" class="b" data-r="no">Cerrar</button></div>`, a => {
      if (a === "nocli") { const ks = (R.fotosPara(D.st.fichas[f.id]).find(y => y.id === id) || { ks: [] }).ks; if (haz({ op: "fotoCliente", ficha: f.id, id, ks: [] })) di("El cliente ya no la ve", () => haz({ op: "fotoCliente", ficha: f.id, id, ks })); return; }
      if (a === "manda") setTimeout(() => mandaFotos(f, [id]), 0); else if (haz({ op: "fotoOculta", ficha: f.id, id })) di("Foto quitada", () => haz({ op: "fotoOculta", ficha: f.id, id, quitar: true }));
    }), img = d.querySelector("img");
    D.verFoto(id).then(b => { if (d.contains(img)) img.src = "data:image/jpeg;base64," + b; }).catch(e => { if (d.contains(img)) di(e.message); });
  }
  /** WhatsApp no deja adjuntar desde un enlace: en el móvil se comparte y se elige WhatsApp; en el ordenador se descargan y se arrastran. */
  function mandaFotos(f, solo) {
    if (!D.whats) return di(SOLO_TERMINAL);
    const c = cli(f.cliente), l = visibles(f), tel = R.telefono(c && c.tel); if (!c) return di("Ponle un cliente para poder mandárselas.");
    const el = new Set(solo || l.slice(-3).map(x => x.id)), listas = {};
    const archivos = () => [...el].filter(i => listas[i]).map((i, n) => new File([Uint8Array.from(atob(listas[i]), x => x.charCodeAt(0))], `bici-${n + 1}.jpg`, { type: "image/jpeg" }));
    const comparte = () => { try { return !!(navigator.canShare && matchMedia("(pointer: coarse)").matches && navigator.canShare({ files: [new File(["x"], "a.jpg", { type: "image/jpeg" })] })); } catch (e) { return false; } };
    const d = dialogo(`<h2>Fotos para ${esc(nom(c))}</h2><div class="fotos">${l.map(x => `<button type="button" data-r="s-${esc(x.id)}" aria-pressed="${el.has(x.id)}"><img src="${esc(D.minis(x.id) || "")}" alt="${esc(x.nota || "Foto")}"><small>${esc(x.nota || fecha(x.fecha))}</small></button>`).join("")}</div><label style="margin-top:14px">Mensaje<textarea rows="4">${esc(R.mensaje(f, c, D.tienda, D.st.plantillas, "AVANCE", aj(), hoy()))}</textarea></label><p class="sub" style="margin-top:10px">${comparte() ? "Se abre el menú de compartir: elige WhatsApp y su contacto. El mensaje queda copiado por si no sale solo." : "Se abre su chat con el mensaje y las fotos se descargan. Arrástralas al chat."}</p><div class="pie"><button type="button" class="b t" data-r="no">Cancelar</button><button type="button" class="b" data-r="si">Mandar</button></div>`, a => {
      if (/^s-/.test(a)) { const i = a.slice(2); if (el.has(i)) el.delete(i); else el.add(i); d.querySelectorAll("[data-r^='s-']").forEach(b => b.setAttribute("aria-pressed", el.has(b.dataset.r.slice(2)))); prepara(); return false; }
      const txt = d.querySelector("textarea").value.trim(), fs = archivos(); if (!fs.length) { di("Elige al menos una foto."); return false; }
      const hecho = () => { haz({ op: "aviso", ficha: f.id, clave: "AVANCE" }); di("Apuntado en el historial"); };
      if (D.DEMO) { di("En la demostración no se abre WhatsApp"); return; }
      if (comparte()) { try { navigator.clipboard.writeText(txt).catch(() => {}); } catch (e) {} navigator.share({ files: fs, text: txt }).then(hecho).catch(e => { if (e.name !== "AbortError") di("No se han podido compartir. Prueba con menos fotos."); }); return; }
      if (tel.length < 9) { di("Falta su teléfono en la ficha del cliente."); return false; }
      window.open("https://wa.me/" + (tel.length === 9 ? "34" + tel : tel) + "?text=" + encodeURIComponent(txt), "_blank", "noopener");
      fs.forEach((x, n) => setTimeout(() => { const u = URL.createObjectURL(x), z = document.createElement("a"); z.href = u; z.download = x.name; z.click(); setTimeout(() => URL.revokeObjectURL(u), 10000); }, n * 400)); hecho();
    });
    // El móvil solo deja compartir justo al pulsar: las fotos se preparan antes.
    const b = d.querySelector("[data-r=si]"); function prepara() { const faltan = [...el].filter(i => !listas[i]); b.disabled = !!faltan.length; b.textContent = faltan.length ? "Preparando…" : "Mandar"; faltan.forEach(i => D.verFoto(i).then(x => { listas[i] = x; }).catch(e => { el.delete(i); di(e.message); }).then(() => { if (d.contains(b)) { d.querySelectorAll("[data-r^='s-']").forEach(y => y.setAttribute("aria-pressed", el.has(y.dataset.r.slice(2)))); const q = [...el].some(j => !listas[j]); b.disabled = q; b.textContent = q ? "Preparando…" : "Mandar"; } })); }
    d.classList.add("larga"); prepara();
  }
  const momento = f => f.estado === "LISTA" || f.estado === "ENTREGADA" ? "ENTREGA" : "ENTRADA";
  const firmaSvg = x => `<svg class="firma" viewBox="0 0 300 120" role="img" aria-label="Firma"><path d="${esc(x.trazo)}"/></svg>`;
  const firmasHtml = f => ["ENTRADA", "ENTREGA"].filter(k => f.firmas && f.firmas[k]).map(k => `<p class="sub" style="margin:14px 0 4px">Firmado al ${k === "ENTRADA" ? "dejar" : "recoger"} la bici, ${fecha(f.firmas[k].fecha, 1)}</p>${firmaSvg(f.firmas[k])}`).join("");
  function clienteHtml(c) {
    if (c.borrado) return cab("Cliente", "clientes") + `<h1>${esc(c.n)}</h1><p class="sub">Pidió que se borraran sus datos el ${fecha(c.borrado)}. Las reparaciones se conservan sin su nombre.</p><div class="sec"><h2>Historial</h2>${lista(deCli(c.id), 1)}</div>`;
    const l = deCli(c.id), s = saldo(c.id), ab = l.filter(f => !R.cerrada(f)), ce = l.filter(R.cerrada), bicis = [...new Set(l.map(f => f.bici).filter(Boolean))], notas = historial("|" + c.id, x => x.cliente === c.id && !x.ficha && /^(NOTA|AVISOS_..)$/.test(x.accion)).filter(x => !x.ficha && /^(NOTA|AVISOS_..)$/.test(x.accion));
    return cab("Cliente", "clientes") + `<h1>${nomA(c)}</h1>${c.n ? "" : `<p class="sub" style="margin:2px 0 0">Solo se sabe el apodo.</p>`}
      ${s.debe || s.favor ? `<p class="saldo num">${s.debe ? `<span class="debe">Debe ${R.euros(s.debe)}</span>` : ""}${s.debe && s.favor ? " · " : ""}${s.favor ? `<span class="favor">${R.euros(s.favor)} a favor</span>` : ""}</p>` : ""}
      ${c.mail || c.dir || c.pob ? `<p class="sub" style="margin:6px 0 0">${[c.mail, [c.dir, [c.cp, c.pob].filter(Boolean).join(" "), c.prov !== c.pob && c.prov].filter(Boolean).join(", ")].filter(Boolean).map(esc).join("<br>")}</p>` : ""}<div class="linea">${contacto(c)}${R.telefono(c.tel) ? (D.whats ? `<button type="button" class="b s" data-a="whatsappCli">WhatsApp</button>` : "") : `<span class="sub">Sin teléfono. Ponlo abajo para poder escribirle.</span>`}</div>
      <p style="margin:14px 0 0"><button type="button" class="b" data-a="nuevoDe">Apuntarle algo</button></p>
      ${ab.length ? `<div class="sec"><h2>Abierto</h2>${lista(ab, 1)}</div>` : ""}
      ${bicis.length ? `<div class="sec"><h2>Bicis</h2>${bicis.map(b => `<div>${esc(b)}</div>`).join("")}</div>` : ""}
      <div class="sec"><h2>Datos</h2><div class="dl"><label>Nombre<input data-cc="n" value="${esc(c.n)}"></label><label>Apodo<input data-cc="ap" value="${esc(c.ap)}"></label><label>Teléfono<input data-cc="tel" type="tel" value="${esc(c.tel)}"></label><label>Otro teléfono<input data-cc="tel2" type="tel" value="${esc(c.tel2)}"></label></div>${masHtml(c, "data-cc")}<label style="margin-top:12px">Notas<textarea data-cc="notas" rows="2" maxlength="8000">${esc(c.notas)}</textarea></label><div class="linea"><button type="button" class="b t" data-a="unir">Unir con otro contacto</button>${D.admin ? `<button type="button" class="b t" data-a="olvidar">Borrar sus datos personales</button>` : ""}</div></div>
      ${D.servidorDesde("2.31.0") && (aj().revisiones.ver || c.noRev) ? `<div class="sec"><h2>Avisos de revisión</h2><p class="sub">${c.noRev ? `No quiere que le avisemos de las revisiones. ${quienYcuando(c.noRev)}.` : "Se le puede avisar cuando a su bici le toque revisión. Si pide que no, apúntalo aquí."}</p><div class="linea"><button type="button" class="b s" data-a="${c.noRev ? "avisosSi" : "avisosNo"}">${c.noRev ? "Vuelve a querer avisos" : "No quiere avisos"}</button></div></div>` : ""}
      ${notas.length ? `<ul class="hist">${histHtml(notas)}</ul>` : ""}${ce.length ? `<div class="sec"><h2>Historial</h2>${lista(ce, 1)}</div>` : ""}`;
  }

  // ---------- Acciones ----------
  const f0 = () => D.st.fichas[S.ficha];
  /** Lo que tenía que traer el proveedor ya está en la tienda. */
  function llega(f) { if (!haz({ op: "llegada", ficha: f.id })) return; const g = D.st.fichas[f.id], q = R.quienes(g, D.st); di("Recibido" + (q.length ? ". Ahora le toca a " + q.join(" o ") : ""), () => haz({ op: "llegada", ficha: f.id, deshacer: true })); }
  function paso(f, estado, motivo) {
    if (f.espera && !haz({ op: "llegada", ficha: f.id })) return;
    const antes = f.estado, dia0 = f.fecha, r = haz({ op: "estado", ficha: f.id, estado, motivo }); if (!r) return;
    const n = R.nombrePaso(f.tipo, estado);
    di(`${nom(cli(f.cliente)) || f.texto}: ${n.toLowerCase()}`, () => haz({ op: "estado", ficha: f.id, estado: antes, fecha: dia0, sigue: true, deshacer: true, motivo: "Deshecho" }));
    const g = D.st.fichas[f.id], t = tocaA(g);
    if (D.whats && t.accion === "avisar" && g.tipo !== "REVISION") avisa(g);
  }
  function manda(f) { if (!D.whats) return di(SOLO_TERMINAL); if (!f.importe) { abre(f.id); return di("Antes ponle los trabajos o el importe."); } avisa(f, null, R.presuClave(f)); }
  function mover(f, estado) { if (f.tipo === "PRESUPUESTO" && estado === "RECHAZADO") noQuiere(f); else if (f.estado === "CITA" && estado === "ENTRADA") formulario("rep", { ficha: f }); else if (estado === "ENTREGADA") entregar(f); else paso(f, estado); }
  /** Solo pregunta si alguien ha empezado a marcar la lista y se ha quedado a medias: quien no la use no nota nada. */
  function acabada(f) {
    const l = R.cuentan(f.trabajos).filter(x => !x.h && (x.s || []).length && faltanPasos(f, x)); if (!l.length) return paso(f, "LISTA");
    dialogo(`<h2>Queda algo sin marcar</h2><ul class="falta">${l.map(x => `<li><b>${esc(x.n)}</b>: ${pasosDe(f, x).filter(p => !p.cab && !p.h).slice(0, 8).map(p => esc(p.t)).join(", ")}${faltanPasos(f, x) > 8 ? " y más" : ""}.</li>`).join("")}</ul><div class="pie"><button type="button" class="b t" data-r="no">Seguir con ella</button><button type="button" class="b" data-r="si">Está lista</button></div>`, () => { setTimeout(() => paso(D.st.fichas[f.id], "LISTA"), 0); });
  }
  function hacer(id) {
    const f = D.st.fichas[id], t = f && tocaA(f); if (!t) return;
    if (t.accion === "llegada") return llega(f);
    if (t.accion === "pedidoMano") { if (haz({ op: "llegada", ficha: f.id, pedido: true })) di("Apuntado. Queda pendiente de recibir"); return; }
    if (t.accion === "avisar" || t.accion === "recordar") avisa(f, null, t.accion === "avisar" && R.citaToca(f, hoy(), aj()) ? "CITA" : undefined); else if (t.accion === "mandar") manda(f);
    else if (t.accion === "cobrar") cobra(f); else if (t.accion === "entregar") entregar(f); else if (t.accion === "aceptar") acepta(f); else if (t.accion === "presuOk") contesta(f, "ACEPTADO"); else if (t.accion === "usar") cobra(f); else if (t.accion === "devolver") devuelve(f);
    else if (t.accion === "duda") { if (haz({ op: "dudaHablada", ficha: f.id, vista: f.duda.fecha })) { abre(f.id); di("Apuntado. Si cambias algo, mándaselo otra vez"); } } else if (t.accion === "extraVisto") { if (haz({ op: "extraVisto", ficha: f.id })) abre(f.id); }
    else if (t.accion === "lista") acabada(f); else if (t.accion === "recep") { if (haz({ op: "recepHablado", ficha: f.id, vista: f.recep.fecha })) { abre(f.id); di("Apuntado. Si cambias algo, mándaselo otra vez"); } } else mover(f, R.siguiente(f));
  }
  const botonesMedio = () => R.MEDIOS.filter(m => m[0] !== "FINANCIADO").map(m => `<button type="button" class="b s" data-r="${m[0]}">${m[1]}</button>`).join("") + `<button type="button" class="b s ancho" data-r="FINANCIADO">Financiado</button>`;
  /** alAcabar recibe cómo quitar lo que se acaba de cobrar, para que «Deshacer» lo deshaga todo. */
  function cobra(f, alAcabar, titulo, senal, usado) {
    let hecho = false; const favor = f.tipo === "A_FAVOR", resto = Math.max(0, R.resto(f)), ent = titulo && !favor, suyo = favor ? 0 : Math.min(resto, R.conSaldo(D.st, f.cliente).reduce((s, x) => s + R.resto(x), 0));
    const dd = dialogo(`<h2>${senal ? "Señal" : titulo || (favor ? "Usar saldo a favor" : "Cobrar")}</h2><p class="sub">${esc([nomT(cli(f.cliente)), f.texto].filter(Boolean).join(" · "))}${usado ? `. Ya se han usado ${R.euros(usado.cent)} de su saldo.` : ""}</p><label>${senal ? `¿Cuánto deja? Quedan ${R.euros(resto)}` : "Importe en euros"}<input class="cant num" inputmode="decimal" value="${senal ? "" : enCaja(resto)}"></label><div class="medios">${suyo ? `<button type="button" class="b s ancho" data-r="SUYO"><span>Usar ${R.euros(suyo)} que tiene a favor</span></button>` : ""}${favor ? `<button type="button" class="b ancho" data-r="SALDO">Descontar</button>` : botonesMedio()}${ent ? `<button type="button" class="b s ancho" data-r="debe">Se lo lleva y lo deja a deber</button>` : ""}</div><div class="pie"><button type="button" class="b t" data-r="no">Cancelar</button></div>`, (r, d) => {
      if (r === "debe") { hecho = true; alAcabar && alAcabar(); return; }
      if (r === "SUYO") {
        const de = Math.min(suyo, cent(d.querySelector(".cant").value) || suyo), y = haz({ op: "saldo", id: D.id("m"), ficha: f.id, cent: de }); if (!y) return false; hecho = true; const g = D.st.fichas[f.id];
        const quitaS = () => haz({ op: "anularMov", id: D.id("m"), mov: y.op.id });
        // Si el saldo no llega para todo, se sigue cobrando el resto.
        if (R.resto(g) > 0 && alAcabar) { setTimeout(() => cobra(g, v => alAcabar(() => { const a = v ? v() : true; return quitaS() && a; }), titulo, false, { cent: de + (usado ? usado.cent : 0), quita: () => { const a = quitaS(); return (!usado || usado.quita()) && a; } }), 0); return; }
        if (alAcabar) alAcabar(quitaS); else { di("Pagados " + R.euros(de) + " con su saldo", quitaS); if (R.entregada(g)) setTimeout(() => pideResena(D.st.fichas[f.id], true), 0); } return;
      }
      const q = cent(d.querySelector(".cant").value); if (!q) { di("Escribe el importe, por ejemplo 45,50."); return false; }
      if (ent && f.importe === 0) haz({ op: "campos", ficha: f.id, campos: { importe: q } });
      const x = haz({ op: "dinero", id: D.id("m"), ficha: f.id, clase: "COBRO", cent: q, medio: r === "SALDO" ? "" : r }); if (!x) return false; hecho = true; const quita = () => haz({ op: "anularMov", id: D.id("m"), mov: x.op.id });
      if (alAcabar) alAcabar(quita); else if (!x.aviso) di((favor ? "Descontados " : senal ? "Señal apuntada: " : "Cobrados ") + R.euros(q), quita);
      if (!alAcabar && !favor && !senal && R.entregada(D.st.fichas[f.id])) setTimeout(() => pideResena(D.st.fichas[f.id], true), 0);
    }), caja = dd.querySelector(".cant"), bs = dd.querySelector("[data-r=SUYO] span"); caja.select();
    if (bs) caja.addEventListener("input", () => { bs.textContent = "Usar " + R.euros(Math.min(suyo, cent(caja.value) || suyo)) + " que tiene a favor"; });
    // Si lo deja a medias, el saldo ya está gastado: se dice y se puede deshacer.
    if (usado) { const alCerrar = () => { if (dd.open) return; dd.removeEventListener("close", alCerrar); if (!hecho) di("Pagados " + R.euros(usado.cent) + " con su saldo. No se ha entregado", usado.quita); }; dd.addEventListener("close", alCerrar); }
  }
  const vuelve = (f, antes) => () => haz({ op: "presu", ficha: f.id, valor: antes, deshacer: true });
  function contesta(f, valor, no) { const antes = f.tipo === "PRESUPUESTO" ? { ENVIADO: "ENVIADO", RECHAZADO: "RECHAZADO", ARCHIVADO: "ARCHIVADO" }[f.estado] || "" : (f.presu && f.presu.e) || ""; if (haz({ op: "presu", ficha: f.id, valor, no, de: R.resultado(f).e })) di(valor === "ACEPTADO" ? "Presupuesto aceptado" : "Apuntado: no lo quiere", vuelve(f, antes)); }
  function noQuiere(f) { dialogo(`<h2>¿Por qué no lo quiere?</h2><p class="sub">Así se ve por qué se pierden los presupuestos.</p><div class="medios">${Object.keys(R.NOES).map(k => `<button type="button" class="b s" data-r="${k}">${R.NOES[k]}</button>`).join("")}</div><div class="pie"><button type="button" class="b t" data-r="no">Cancelar</button></div>`, k => contesta(f, "RECHAZADO", k)); }
  const siPresu = f => f.tipo === "PRESUPUESTO" ? acepta(f) : contesta(f, "ACEPTADO");
  function sigue(f, valor, dia) { if (haz({ op: "seguir", ficha: f.id, valor, fecha: dia })) di({ PIENSA: "Apuntado: se lo está pensando", NOCONTESTA: "Apuntado: no contesta", OTRODIA: "Os lo recuerda el " + fecha(dia), ABRIR: "Presupuesto abierto otra vez" }[valor], valor === "ABRIR" ? null : () => haz({ op: "seguir", ficha: f.id, valor: "DESHACER" })); }
  function otroDia(f) {
    const m = R.sumar(hoy(), 1), d = dialogo(`<h2>¿Cuándo volvéis a hablar?</h2><div class="medios">${[[1, "Mañana"], [3, "En 3 días"], [7, "En una semana"], [30, "En un mes"]].map(x => `<button type="button" class="b s" data-r="${x[0]}">${x[1]}</button>`).join("")}</div><label style="margin-top:14px">Otro día<input type="date" min="${m}"></label><div class="pie"><button type="button" class="b t" data-r="no">Cancelar</button><button type="button" class="b" data-r="si">Guardar</button></div>`, a => { const k = a === "si" ? d.querySelector("input").value : R.sumar(hoy(), +a); if (!k || k < m) { di("Elige un día a partir de mañana."); return false; } sigue(f, "OTRODIA", k); });
  }
  function entregar(f) {
    // Antes de cobrar, que conste qué dijo de lo añadido.
    if (R.porAceptar(f).length) return dialogo(`<h2>Falta saber qué dijo de lo añadido</h2><ul class="tareas">${R.porAceptar(f).map(x => `<li><span>${esc(x.n)}</span><span class="num">${R.euros(x.p * x.c)}</span></li>`).join("")}</ul><div class="medios"><button type="button" class="b s" data-r="S">Lo acepta</button><button type="button" class="b s" data-r="N">No lo quiere</button></div><div class="pie"><button type="button" class="b t" data-r="no">Cancelar</button></div>`, a => { if (haz({ op: "extraPon", ficha: f.id, ks: ksDe(f), a, de: "P" })) setTimeout(() => entregar(D.st.fichas[f.id]), 0); });
    const sinPrecio = !f.importe, fin = quitaCobro => {
      const antes = f.estado; if (!haz({ op: "estado", ficha: f.id, estado: "ENTREGADA" })) return;
      const g = D.st.fichas[f.id], d = R.debe(g);
      di(d ? "Entregado. Debe " + R.euros(d) : "Entregado", () => { if (!haz({ op: "estado", ficha: f.id, estado: antes, motivo: "Deshecho", deshacer: true })) return; const q = typeof quitaCobro === "function" && quitaCobro(); if (sinPrecio && D.st.fichas[f.id].importe) haz({ op: "campos", ficha: f.id, campos: { importe: 0 } }); if (q) di("Deshecho, y el cobro también"); });
      const luego = () => setTimeout(() => pideResena(D.st.fichas[f.id], true), 0);
      if (f.tipo === "VENTA" && f.importe >= 30000 && f.cliente) setTimeout(() => revision(g, luego), 0); else luego();
    };
    if (R.deWeb(f) && f.tipo === "VENTA" && !f.importe) return fin(); // pagado en la web
    if (R.resto(f) > 0) cobra(f, fin, "Entregar y cobrar");
    else if (!f.importe) dialogo(`<h2>¿Cuánto es?</h2><p class="sub">${esc(f.texto)}</p><label>Importe en euros<input class="cant num" inputmode="decimal" placeholder="0"></label><div class="medios"><button type="button" class="b" data-r="si">Seguir</button><button type="button" class="b s" data-r="nada">No se cobra</button></div>`, (r, d) => { if (r === "nada") return fin(); const q = cent(d.querySelector(".cant").value); if (!q) { di("Escribe el importe, por ejemplo 45,50."); return false; } haz({ op: "campos", ficha: f.id, campos: { importe: q } }); cobra(D.st.fichas[f.id], fin, "Entregar y cobrar"); return false; });
    else fin();
  }
  function revision(f, luego) {
    dialogo(`<h2>¿Le ofrecemos la primera revisión?</h2><p class="sub">Aparecerá en Hoy cuando llegue el día.</p><div class="medios"><button type="button" class="b ancho" data-r="1" autofocus>En 1 mes</button>${[2, 3, 6].map(n => `<button type="button" class="b s" data-r="${n}">En ${plural(n, "mes", "meses")}</button>`).join("")}<button type="button" class="b t" data-r="0">No hace falta</button></div>`, n => { if (luego) luego(); if (+n && haz({ op: "crear", id: D.id("f"), datos: { tipo: "REVISION", texto: "Primera revisión de " + f.texto, cliente: f.cliente, bici: f.bici || f.texto, fecha: R.sumar(hoy(), n * 30) } })) di("Revisión apuntada"); });
  }
  function acepta(f) {
    // Con trabajos del taller no hay nada que preguntar: pasa a reparación y se le busca hora.
    if ((f.trabajos || []).length) { const e = f.estado; if (haz({ op: "convertir", ficha: f.id, tipo: "TALLER", aceptado: true })) { di("Aceptado. Elige la hora del taller", () => haz({ op: "convertir", ficha: f.id, tipo: "PRESUPUESTO", estado: e })); trabajosDe(D.st.fichas[f.id]); } return; }
    dialogo(`<h2>Presupuesto aceptado</h2><p class="sub">${esc(f.texto)}, ${R.euros(f.importe)}. ¿Qué toca ahora?</p><div class="medios"><button type="button" class="b s" data-r="PEDIDO">Hay que pedirlo</button><button type="button" class="b s" data-r="VENTA">Lo tenemos</button><button type="button" class="b s ancho" data-r="TALLER">Es un trabajo de taller</button></div><div class="pie"><button type="button" class="b t" data-r="no">Cancelar</button></div>`, tipo => { const a = f.tipo, e = f.estado; if (haz({ op: "convertir", ficha: f.id, tipo, aceptado: true })) di("Pasa a " + R.TIPOS[tipo].nombre.toLowerCase(), () => haz({ op: "convertir", ficha: f.id, tipo: a, estado: e })); });
  }
  function devuelve(f) { const q = R.favor(f); dialogo(`<h2>Devolver ${R.euros(q)}</h2><p class="sub">${esc([nomT(cli(f.cliente)), f.texto].filter(Boolean).join(" · "))}</p><div class="medios">${botonesMedio()}</div><div class="pie"><button type="button" class="b t" data-r="no">Cancelar</button></div>`, m => { if (haz({ op: "dinero", id: D.id("m"), ficha: f.id, clase: "DEVOLUCION", cent: q, medio: m })) di("Devueltos " + R.euros(q)); }); }

  // ---------- Reseñas de Google ----------
  /** El enlace lo manda la web con el número de reseñas. Se pide solo desde el terminal, como todos los WhatsApp. */
  const urlResena = () => { const g = D.st.ajustes.resenas; return (D.whats && g && g.u) || ""; };
  const msjResena = c => { const n = R.normal(c.n) === "sin nombre" ? "" : R.mensaje(null, c, D.tienda, { LIBRE: "{nombre}" }, "LIBRE", aj(), hoy(), "").trim(); return `Hola${n ? ", " + n : ""}. Gracias por venir a ${D.tienda}. Si quieres contar cómo te ha ido, puedes dejarnos una reseña en Google aquí: ${urlResena()}`; };
  /** Al entregar o cobrar sale sola, a todos los clientes por igual; desde la ficha o Incentivos, al pulsar. Un solo toque abre WhatsApp. */
  function pideResena(f, alAcabar, cliente) {
    const c = cliente || (f && cli(f.cliente)), u = urlResena();
    if (!u || !c || c.borrado || (alAcabar && (!f || !R.entregada(f) || R.debe(f) > 0 || $("#dlg").open))) return;
    const falta = R.telefono(c.tel).length < 9;
    const d = dialogo(`<div class="resena">${alAcabar ? `<p class="hecho-r">Entregado${f.cobrado > 0 ? " y cobrado" : ""}</p>` : ""}<div class="estre" aria-hidden="true">${`<svg viewBox="0 0 24 24"><path d="M12 2.6l2.9 5.9 6.5.9-4.7 4.6 1.1 6.4L12 17.3l-5.8 3.1 1.1-6.4L2.6 9.4l6.5-.9z"/></svg>`.repeat(5)}</div><h2>¿Le pides una reseña a ${esc(nom(c))}?</h2><p class="sub">Se abre WhatsApp con el mensaje y el enlace ya puestos. Solo queda enviarlo.</p>${falta ? `<label>Su teléfono<input type="tel" autocomplete="off"></label>` : ""}<p class="ya-r" role="status"></p><button type="button" class="b wa" data-r="si">Pedir reseña por WhatsApp</button><button type="button" class="b t" data-r="no">Ahora no</button></div>`, (r, v) => {
      let tel = R.telefono(c.tel);
      if (falta) { const t = v.querySelector("input").value.trim(); tel = R.telefono(t); if (tel.length < 9) { di("Ese teléfono no parece completo."); return false; } if (!haz({ op: "cliente", id: c.id, campos: { tel: t } })) return false; }
      if (D.DEMO) di("En la demostración no se abre WhatsApp"); else window.open("https://wa.me/" + (tel.length === 9 ? "34" + tel : tel) + "?text=" + encodeURIComponent(msjResena(c)), "_blank", "noopener");
      if (f) haz({ op: "aviso", ficha: f.id, clave: "RESENA" });
    });
    // Si ya se le pidió, se dice: con una vez basta.
    const mira = h => { const x = h.filter(y => y.accion === "AVISO" && y.texto === "RESENA" && y.cliente === c.id).sort((a, b) => b.fecha.localeCompare(a.fecha))[0], p = d.querySelector(".ya-r"); if (x && p) p.textContent = `Ya se la pedisteis el ${fechaLarga(R.dia(x.fecha))}. Con una vez basta.`; return !!x; };
    if (!mira(D.st.hist)) { const p = d.querySelector(".ya-r"); deCli(c.id).filter(x => R.entregada(x) && x.avisos).slice(0, 4).forEach(x => D.historial(x.id, "").then(r => { if (d.contains(p) && !p.textContent) mira(r.hist || []); }).catch(() => {})); }
  }
  /** Desde Incentivos: se elige el cliente y se apunta en lo último que se llevó. */
  const resenaDe = () => eligeCliente("¿A quién se la pides?", id => { if (id) setTimeout(() => pideResena(deCli(id).filter(f => R.entregada(f)).sort((a, b) => b.movido.localeCompare(a.movido))[0] || null, false, cli(id)), 0); });

  function avisa(f, cliente, clave) {
    if (!D.whats) return di(SOLO_TERMINAL);
    const c = cliente || (f && cli(f.cliente)), tel = R.telefono(c && c.tel), k = clave || (f ? R.plantillaDe(f, aj()) : "LIBRE");
    if (!c) { di("Ponle un cliente para poder avisarle."); if (f) abre(f.id); return; }
    if (c.noRev && (k === "REVISION" || k === "REV_AVISO")) return di("Pidió que no le avisemos de las revisiones.");
    if (tel.length < 9) return dialogo(`<h2>Falta el teléfono</h2><p class="sub">${esc(nomT(c))}</p><label>Teléfono<input type="tel" name="t" autocomplete="off"></label><div class="pie"><button type="button" class="b t" data-r="no">Ahora no</button><button type="button" class="b" data-r="si">Guardar y seguir</button></div>`, (r, d) => { const v = d.querySelector("input").value; if (R.telefono(v).length < 9) { di("Ese teléfono no parece completo."); return false; } if (haz({ op: "cliente", id: c.id, campos: { tel: v } })) avisa(f && D.st.fichas[f.id], cli(c.id), k); return false; });
    const rec = !!f && R.CON_ENLACE.includes(k), fijo = k === "RECEPCION" || k === "EXTRA" || k === "ESTADO", HUECO = "[enlace]"; let url = "", sinE = false;
    const dw = dialogo(`<h2>${k === "RECEPCION" ? `Que ${esc(nom(c))} lo confirme` : k === "EXTRA" ? `Preguntarle a ${esc(nom(c))}` : `WhatsApp a ${esc(nom(c))}`}</h2><p class="sub num">${esc(c.tel)}</p>${rec ? `<p class="sub e-en" role="status">Preparando el enlace…</p>` : ""}${k === "REV_AVISO" ? `<p class="sub">Si te contesta que no, pulsa «No quiere avisos» en su ficha y no volverá a salir.</p>` : ""}<label>Mensaje<textarea rows="6">${esc(R.mensaje(f, c, D.tienda, D.st.plantillas, k, aj(), hoy(), HUECO))}</textarea></label><div class="pie"><button type="button" class="b t" data-r="no">Ahora no</button><button type="button" class="b" data-r="si">Abrir WhatsApp</button></div>`, (r, d) => {
      const txt = d.querySelector("textarea").value.trim(); if (!txt) return false;
      if (txt.includes(HUECO)) { di("Falta el enlace en el mensaje."); return false; }
      if (fijo && !txt.includes(url)) { di("El mensaje tiene que llevar el enlace: " + url); return false; }
      if (k === "REV_AVISO" && !txt.includes(R.BAJA)) { di("Deja la frase que le dice cómo pedir que no le avisemos más."); return false; }
      if (!D.DEMO) window.open("https://wa.me/" + (tel.length === 9 ? "34" + tel : tel) + "?text=" + encodeURIComponent(txt), "_blank", "noopener");
      if (k === "REV_AVISO") return revAviso(f);
      if (!f) { if (D.DEMO) di("En la demostración no se abre WhatsApp"); return; }
      if (k === "PRESU_TALLER" || k === "PRESU_VENTA") haz({ op: "presu", ficha: f.id, valor: "ENVIADO" });
      const ant = f.ultimoAviso || ""; if (haz({ op: "aviso", ficha: f.id, clave: k, cliente: fijo ? f.cliente : undefined })) di(D.DEMO ? "Aviso apuntado. En la demostración no se abre WhatsApp" : "Aviso apuntado", () => haz({ op: "avisoNo", ficha: f.id, clave: k, anterior: ant }));
    });
    if (!rec) return;
    // El enlace se pide con el mensaje ya a la vista: así el botón abre WhatsApp al momento, que es cuando el navegador lo deja.
    const b = dw.querySelector("[data-r=si]"), e = dw.querySelector(".e-en"), ta = dw.querySelector("textarea"), quiere = () => { b.disabled = true; e.textContent = "Preparando el enlace…"; D.enlace(f.id, k).then(u => { if (!dw.contains(b) || sinE) return; url = u; ta.value = ta.value.includes(HUECO) ? ta.value.split(HUECO).join(u) : ta.value + "\n" + u; b.disabled = false; e.textContent = k === "ESTADO" ? "Al abrirlo ve cómo va, el precio y lo que le hayáis contado." : k === "RECEPCION" ? "Al abrirlo ve la bici, los trabajos, el precio y la entrega, y lo confirma." : k === "EXTRA" ? "Al abrirlo ve lo nuevo con su precio y dice qué quiere que se haga." : "Al abrirlo ve el presupuesto y lo acepta, lo rechaza u os escribe."; }).catch(x => { if (dw.contains(b)) { e.innerHTML = `El enlace no se ha podido preparar. ${esc(x.message)}${D.st.fichas[f.id] ? " La bici está apuntada: puedes mandárselo después desde su ficha." : ""} <button type="button" class="enl">Probar otra vez</button>${fijo ? "" : ` <button type="button" class="enl">Mandarlo sin enlace</button>`}`; const bs = e.querySelectorAll("button"); bs[0].onclick = z => { z.stopPropagation(); quiere(); }; if (bs[1]) bs[1].onclick = z => { z.stopPropagation(); sinE = true; ta.value = ta.value.replace(/[^.\n?!]*\[enlace\]/, " Si te parece bien, contesta a este mensaje."); b.disabled = false; e.textContent = "Va sin enlace: cuando conteste, apúntalo en su ficha."; }; } }); }; quiere();
  }
  function eligeCliente(titulo, sigue, quita) {
    const d = dialogo(`<h2>${titulo}</h2><label>Nombre, apodo o teléfono<input type="search" autocomplete="off"></label><ul class="quienes"></ul><div class="pie">${quita ? `<button type="button" class="b t" data-r="quitar">Quitar el cliente</button>` : ""}<button type="button" class="b t" data-r="no">Cancelar</button></div>`, r => { if (r === "nuevo") { const v = i.value.trim(); setTimeout(() => altaCliente(v, sigue), 0); return; } sigue(r === "quitar" ? "" : r); });
    const i = d.querySelector("input");
    i.oninput = () => { d.querySelector("ul").innerHTML = i.value.trim() ? L.buscar(clientes(), i.value, 6).map(c => `<li><button type="button" data-r="${esc(c.id)}"><b>${nomA(c)}</b><span class="num">${esc(c.tel)}</span></button></li>`).join("") + (titulo === "Unir con" ? "" : `<li><button type="button" data-r="nuevo">Crear «${esc(i.value.trim())}»</button></li>`) : ""; };
    i.focus();
  }
  const fechaLarga = k => new Date(k + "T12:00:00").toLocaleDateString("es-ES", { weekday: "long", day: "numeric", month: "long" });
  function resguardo(f) {
    const c = cli(f.cliente), n = f.id.slice(-5).toUpperCase();
    $("#papel").innerHTML = `<h1>${esc(D.tienda)}</h1><div>Resguardo de taller ${esc(n)}</div><table>${[["Fecha de entrada", new Date(f.creado).toLocaleDateString("es-ES")], ["Cliente", nom(c) || f.clienteTexto], ["Teléfono", c && c.tel], ["Bici", f.bici], ["Número de serie", f.serie], ["Trabajo", f.texto]].concat(R.cuentan(f.trabajos).map((x, i) => [i ? " " : "Presupuesto", `${x.n}${x.a === "P" ? " (sin confirmar)" : ""}${x.c > 1 ? ` (${x.c})` : ""}: ${R.euros(x.p * x.c)}`]), [["Entrega prevista", f.entrega ? fechaLarga(f.entrega) + (f.entregaHora ? ", " + f.entregaHora : "") : ""], ["Deja con la bici", f.deja], ["Cómo llega", f.llega], ["Importe previsto", f.importe ? R.euros(f.importe) + ", IVA incluido" : "Por confirmar"], ["Avisar si pasa de", f.maximo ? R.euros(f.maximo) : ""], ["Pagado a cuenta", f.cobrado ? R.euros(f.cobrado) : ""]]).filter(x => x[1]).map(x => `<tr><td>${x[0]}</td><td>${esc(x[1])}</td></tr>`).join("")}</table><div>Presenta este resguardo al recoger la bici.</div>${f.recep && f.recep.e === "OK" && !R.recepCambiada(f) ? `<div>Confirmado por el cliente desde su móvil, ${fecha(f.recep.fecha, 1)}.</div>` : ""}${firmasHtml(f)}`;
    window.print();
  }
  function firma(f) {
    const k = "ENTREGA", t = []; let baja = false;
    const d = dialogo(`<h2>Firma del cliente</h2><p class="sub">Firma con el dedo que se lleva la bici: ${esc(f.texto)}.</p><canvas class="lienzo" width="600" height="240"></canvas><div class="pie"><button type="button" class="b t" data-r="borra">Borrar</button><button type="button" class="b t" data-r="no">Sin firma</button><button type="button" class="b" data-r="si">Guardar</button></div>`, a => {
      if (a === "borra") { t.length = 0; g.clearRect(0, 0, 600, 240); return false; }
      if (t.length < 4) { di("Falta la firma. Si no quiere firmar, pulsa «Sin firma»."); return false; }
      if (haz({ op: "firma", ficha: f.id, momento: k, trazo: t.map(p => p[0] + p[1] + " " + p[2]).join("") })) di("Firma guardada");
    }), c = d.querySelector("canvas"), g = c.getContext("2d");
    g.lineWidth = 5; g.lineCap = g.lineJoin = "round"; g.strokeStyle = "#1b1530";
    const punto = (e, l) => { const b = c.getBoundingClientRect(), x = Math.max(0, Math.min(300, Math.round((e.clientX - b.left) / b.width * 300))), y = Math.max(0, Math.min(120, Math.round((e.clientY - b.top) / b.height * 120))), u = t[t.length - 1]; if (l === "L" && u && Math.hypot(u[1] - x, u[2] - y) < 3) return; if (t.length >= 600) return; t.push([l, x, y]); if (l === "M") { g.beginPath(); g.moveTo(x * 2, y * 2); } else { g.lineTo(x * 2, y * 2); g.stroke(); } };
    c.onpointerdown = e => { baja = true; try { c.setPointerCapture(e.pointerId); } catch (x) {} punto(e, "M"); }; c.onpointermove = e => { if (baja) punto(e, "L"); }; c.onpointerup = c.onpointercancel = () => { baja = false; };
  }
  /** Un cambio contado con palabras, para poder repetirlo si no se guardó. */
  function cuenta(o) {
    const m = D.st.movs[o.mov], f = D.st.fichas[o.ficha || (m && m.ficha)], d = o.datos || {}, c = cli((f && f.cliente) || d.cliente || o.cliente || (o.op === "cliente" ? o.id : "")), md = R.MEDIOS.find(x => x[0] === o.medio);
    const q = { crear: "Ficha nueva", campos: "Cambio de datos", estado: "Pasar a " + (f && o.estado ? R.nombrePaso(f.tipo, o.estado).toLowerCase() : ""), convertir: "Cambio de tipo", dinero: o.clase === "COBRO" ? "Cobro" : "Devolución", anularMov: "Quitar un cobro", saldo: "Pago con su saldo", nota: "Nota: " + (o.texto || ""), aviso: "Aviso por WhatsApp", citaAviso: "Recordatorio de la cita", perdido: "Dar por perdido", anular: "Anular", cliente: "Datos del cliente", unir: "Unir contactos", olvidar: "Borrar los datos de un cliente", ajuste: "Ajustes", llegada: "Recibido del proveedor", firma: "Firma del cliente", recepHablado: "Hablado con el cliente", dudaHablada: "Hablado con el cliente", extra: "Añadido a la reparación", extraPon: "Respuesta a lo añadido", extraVisto: "Visto", trabajos: "Trabajos y piezas de la ficha", hecho: "Trabajo hecho", presu: "Presupuesto", seguir: "Seguimiento del presupuesto", foto: "Foto", fotoOculta: "Quitar una foto", fotoCliente: "Fotos que ve el cliente", revAviso: "Aviso de la próxima revisión", clienteAvisos: "Avisos de revisión de un cliente", bloqueo: o.quitar ? "Abrir horas del taller" : "Cerrar horas del taller" }[o.op] || "Cambio";
    return [q + (o.cent ? " de " + R.euros(o.cent) + (md ? " en " + md[1].toLowerCase() : "") : ""), nomT(c) || (o.campos && (o.campos.n || o.campos.ap)), (f && f.texto) || d.texto, d.importe ? R.euros(d.importe) : "", fecha(o.hecho, 1)].filter(Boolean).join(" · ");
  }
  /** Lo que enseña el formulario del reto: el último objetivo puesto. */
  function retoForm() { const a = R.retoDe(D.st), m = hoy().slice(0, 7), u = a && a.l[a.l.length - 1]; return u ? { ver: a.ver, meta: u.meta, premio: u.premio, presu: u.presu, min: u.min, varia: (R.variaEn(D.st, u.d > m ? u.d : m) || { meta: 0 }).meta, desde: u.d > m ? u.d : m } : { ver: false, meta: 0, premio: 0, presu: 75, min: 25, varia: 0, desde: m }; }
  /** Lo que enseña el formulario de las revisiones. La primera vez, con la página de citas de la casa ya puesta. */
  function revForm() { const v = aj().revisiones; return { ver: !!v.ver, tope: v.tope, cita: v.cita || (!D.st.ajustes.revisiones && !D.DEMO && /jolar|probikes/i.test(D.tienda) ? "https://jolarbikes.com/cita-de-taller/" : ""), meses: v.meses }; }
  const filaMes = (k, m) => { const n = k === "texto" ? "Revisión escrita a mano, sin elegir trabajo" : (tarifa().find(t => t.id === k) || {}).n; return n ? `<div class="din" style="align-items:center;gap:12px"><span>${esc(n)}</span><input class="num" type="number" min="0" max="36" data-rm="${esc(k)}" value="${m}" aria-label="${esc(n)}, meses" style="flex:none;width:76px;height:40px;border:1px solid #cfcad9;border-radius:8px;padding:0 8px"></div>` : ""; };
  function ajustes() {
    const n = { RECEPCION: "Confirmar lo que deja al traer la bici", EXTRA: "Preguntar por algo que ha salido", LISTA: "Bici lista", RECIBIDO: "Pedido recibido", RECOGER: "Recordar que lo recoja", DEUDA: "Pago pendiente", PRESU_TALLER: "Mandar presupuesto de taller", PRESU_VENTA: "Mandar presupuesto de venta", PRESUPUESTO: "Presupuesto: primer contacto", SEG_2: "Presupuesto: siguientes contactos", SEG_3: "Presupuesto: último contacto", PRESU_RECOGER: "Recoger la bici sin reparar", REVISION: "Ofrecer revisión", CITA: "Recordar la cita", AVANCE: "Contarle cómo va", ESTADO: "Mandarle el enlace para ver cómo va" }, z0 = D.servidorDesde("2.31.0") ? (n.REV_AVISO = "Avisar de la próxima revisión") : "", z = { recoger: "Listo y sin recoger", deuda: "Pago pendiente", proveedor: "Proveedor sin contestar", presupuesto: "Revisión ofrecida y sin respuesta", taller: "Bici sin tocar en el taller" }, A = aj(), e = D.estado;
    const guarda = d => {
      const me = Math.round(+d.querySelector("[data-mec]").value); if (me && me !== R.mecanicos(D.st) && !haz({ op: "ajuste", clave: "mecanicos", valor: me })) return false;
      const sg = {}; d.querySelectorAll("[data-seg]").forEach(i => { const l = i.value.split(/[\s,]+/).filter(Boolean).map(Number); sg[i.dataset.seg] = /^(taller|venta)$/.test(i.dataset.seg) ? l : l[0]; });
      if (JSON.stringify(sg) !== JSON.stringify(A.seguimiento) && !haz({ op: "ajuste", clave: "seguimiento", valor: sg })) return false;
      d.querySelectorAll("[data-dias]").forEach(i => { const k = i.dataset.dias, v = +i.value; if (v && v !== A[k][0]) haz({ op: "ajuste", clave: k, valor: [v, Math.max(v, A[k][1])] }); });
      d.querySelectorAll("[data-plantilla]").forEach(i => { const k = i.dataset.plantilla, v = i.value.trim(); if (v && v !== (D.st.plantillas[k] || R.PLANTILLAS[k])) haz({ op: "ajuste", clave: k, valor: v }); });
      if (d.querySelector("[data-reto]")) {
        const x = k => d.querySelector(`[data-reto=${k}]`), nr = { ver: x("ver").checked, meta: cent(x("meta").value), premio: cent(x("premio").value), presu: Math.round(+x("presu").value), min: Math.round(+x("min").value), varia: Math.round(+x("varia").value), desde: x("desde").value }, ya = retoForm();
        if (JSON.stringify(nr) !== JSON.stringify(ya) && (nr.meta || R.retoDe(D.st)) && !haz({ op: "ajuste", clave: "reto", valor: nr })) return false;
      }
      if (d.querySelector("[data-rv=ver]")) {
        const x = k => d.querySelector(`[data-rv=${k}]`), ya = revForm(), nr = { ver: x("ver").checked, tope: Math.round(+x("tope").value), cita: x("cita").value.trim(), meses: Object.assign({}, ya.meses) }; d.querySelectorAll("[data-rm]").forEach(i => { nr.meses[i.dataset.rm] = Math.round(+i.value) || 0; });
        if (JSON.stringify(nr) !== JSON.stringify(ya) && !haz({ op: "ajuste", clave: "revisiones", valor: nr })) return false;
      }
      const rep = R.repartoDe(D.st), nue = {}; Object.keys(R.AREAS).forEach(k => { nue[k] = [...d.querySelectorAll(`[data-area=${k}]:checked`)].map(i => i.value).concat(rep[k].filter(n => !D.equipo.includes(n))); });
      if (JSON.stringify(nue) !== JSON.stringify(rep)) haz({ op: "ajuste", clave: "reparto", valor: nue });
      if (hayTab()) { const ya = colores(), g = Object.assign({}, D.st.ajustes.colores), nc = Object.assign({}, ya); d.querySelectorAll("[data-tono]").forEach(i => { nc[i.dataset.tono] = i.value; }); if (JSON.stringify(nc) !== JSON.stringify(ya)) haz({ op: "ajuste", clave: "colores", valor: Object.assign(g, nc) }); }
      return true;
    };
    dialogo(`<h2>Ajustes</h2><p class="sub">Has entrado como ${esc(D.yo)}.</p>${e.rechazados.length ? `<div class="ojo">No se pudo guardar:</div>${e.rechazados.map((x, i) => `<p>${esc(x.error)}<br><span class="sub">${esc(cuenta(x.op))}</span> <button type="button" class="enl" data-r="tirar${i}">Entendido</button></p>`).join("")}` : ""}
      <h2 style="font-size:1rem">Quién lleva cada cosa</h2>${Object.keys(R.AREAS).map(k => `<fieldset class="reparto"><legend>${R.AREAS[k]}</legend>${D.equipo.map(e => `<label><input type="checkbox" data-area="${k}" value="${esc(e)}" ${R.repartoDe(D.st)[k].includes(e) ? "checked" : ""}>${esc(e)}</label>`).join("")}</fieldset>`).join("")}${hayTab() ? (k => `<h2 style="font-size:1rem;margin-top:14px">El color de cada persona</h2><p class="sub">Con él salen sus tareas. Si una es de varios, lleva el color de todos.</p>${D.equipo.map(e => `<label class="tono"><span>${esc(e)}</span><i class="q-${k[e]}"></i><select data-tono="${esc(e)}" aria-label="Color de ${esc(e)}">${R.COLORES.map(c => `<option value="${c}"${c === k[e] ? " selected" : ""}>${TONO[c]}</option>`).join("")}</select></label>`).join("")}`)(colores()) : ""}
      <h2 style="font-size:1rem;margin-top:14px">Taller</h2><div class="din" style="align-items:center"><span>Reparaciones que se hacen a la vez</span><input class="num" type="number" min="1" max="10" data-mec value="${R.mecanicos(D.st)}" aria-label="Reparaciones que se hacen a la vez" style="width:76px;height:40px;border:1px solid #cfcad9;border-radius:8px;padding:0 8px"></div><p style="margin:8px 0 0"><button type="button" class="b s" data-r="tarifa">Precios y tiempos del taller</button>${D.servidorDesde("2.26.0") ? ` <button type="button" class="b s" data-r="pasos">Lo que lleva cada trabajo</button>` : ""}</p>
      <h2 style="font-size:1rem;margin-top:14px">A los cuántos días os avisa</h2>${Object.keys(z).map(k => `<div class="din" style="align-items:center"><span>${z[k]}</span><input class="num" type="number" min="1" max="365" data-dias="${k}" value="${A[k][0]}" aria-label="${z[k]}, días" style="width:76px;height:40px;border:1px solid #cfcad9;border-radius:8px;padding:0 8px"></div>`).join("")}
      <h2 style="font-size:1rem;margin-top:18px">Presupuestos</h2><p class="sub">Días desde que se manda. Por ejemplo, 1, 3, 7 son tres contactos.</p><div class="dl">${[["taller", "Preguntar en reparaciones"], ["venta", "Preguntar en ventas"], ["archivo", "Archivar si no contesta"], ["valeTaller", "Mantener precio, reparaciones"], ["valeVenta", "Mantener precio, ventas"]].map(x => `<label>${x[1]}<input class="num" inputmode="numeric" data-seg="${x[0]}" value="${[].concat(A.seguimiento[x[0]]).join(", ")}"></label>`).join("")}</div>
      <h2 style="font-size:1rem;margin-top:18px">Mensajes de WhatsApp</h2><p class="sub">Entre llaves va lo que se rellena solo: {nombre}, {texto}, {importe}, {pendiente}, {fecha}, {tienda}. En los presupuestos, {lineas}, {total} y {validez}; en «Contarle cómo va», {avance}. En la cita, {cuando} y {cancelar}, que lleva el enlace para anularla. En lo que ha salido después, {nuevas} y {suma}. {enlace} es la página donde contesta el cliente.${z0 ? " En el de la próxima revisión, {meses}, {bici}, {trabajo}, {cita} y {baja}, que es la frase para pedir que no le aviséis más y no se puede quitar." : ""}</p>${Object.keys(n).map(k => `<label style="margin-top:10px">${n[k]}<textarea rows="3" data-plantilla="${k}">${esc(D.st.plantillas[k] || R.PLANTILLAS[k])}</textarea></label>`).join("")}
      ${D.admin && z0 ? (v => `<h2 style="font-size:1rem;margin-top:18px">Aviso de la próxima revisión</h2><p class="sub">Pasados estos meses desde la entrega, la bici sale en Hoy, en «Toca revisión». No se manda nada solo. No sale si la bici ha vuelto o tiene cita, si ya se avisó, si no hay teléfono o si el cliente no quiere avisos. Solo lo toca administración.</p><label class="reto-ver"><input type="checkbox" data-rv="ver"${v.ver ? " checked" : ""}> Enseñar «Toca revisión»</label><div class="dl"><label>Cuántas al día, como mucho<input class="num" type="number" min="1" max="50" data-rv="tope" value="${v.tope}"></label><label style="grid-column:1/-1">Página para pedir cita (opcional)<input type="url" data-rv="cita" value="${esc(v.cita)}" placeholder="https://"></label></div><p class="sub" style="margin-top:10px">Meses hasta la siguiente. Con 0 no se avisa.</p><div class="rm-l">${Object.keys(v.meses).map(k => filaMes(k, v.meses[k])).join("")}</div><label style="margin-top:10px">Añadir otro trabajo<select data-rmas><option value="">Elige uno</option>${tarifa().filter(t => v.meses[t.id] === undefined).map(t => `<option value="${esc(t.id)}">${esc(t.n)}</option>`).join("")}</select></label>`)(revForm()) : ""}
      ${D.admin && D.servidorDesde("2.27.0") ? (z => `<h2 style="font-size:1rem;margin-top:18px">Incentivos: el reto del mes</h2><p class="sub">Todo a la vez: mano de obra con IVA, entregada y cobrada; que no crezca lo que os deben; presupuestos aceptados sobre enviados, y las reseñas del mes si pones un número. Los meses ya cerrados no cambian. Solo lo toca administración.</p><div class="dl"><label>Mano de obra al mes, en euros<input class="num" inputmode="decimal" data-reto="meta" value="${enCaja(z.meta)}" placeholder="Sin poner"></label><label>Para cada persona, en euros<input class="num" inputmode="decimal" data-reto="premio" value="${enCaja(z.premio)}"></label><label>Presupuestos aceptados, en %<input class="num" type="number" min="1" max="100" data-reto="presu" value="${z.presu}"></label><label>Mínimo de presupuestos enviados<input class="num" type="number" min="1" max="500" data-reto="min" value="${z.min}"></label><label style="grid-column:1/-1">Reseñas nuevas en Google, solo ese mes (0: no se piden)<input class="num" type="number" min="0" max="1000" data-reto="varia" value="${z.varia}"></label><label style="grid-column:1/-1">Desde el mes de<select data-reto="desde">${[0, 1, 2].map(n => { const d = new Date(+hoy().slice(0, 4), +hoy().slice(5, 7) - 1 + n, 1), m = d.getFullYear() + "-" + ("0" + (d.getMonth() + 1)).slice(-2); return `<option value="${m}"${m === z.desde ? " selected" : ""}>${mesNom(m)} de ${m.slice(0, 4)}</option>`; }).join("")}</select></label></div><label class="reto-ver"><input type="checkbox" data-reto="ver"${z.ver ? " checked" : ""}> Que lo vea todo el equipo</label>`)(retoForm()) : ""}
      ${D.admin ? `<p style="margin-top:16px"><button type="button" class="b s" data-r="equipo">Personas y dispositivos</button>${WEB ? ' <button type="button" class="b s" data-r="web">Conectar la web</button>' : ""}</p>` : ""}
      <p class="sub" style="margin-top:16px">Tu jornada: <a class="enl" href="jornada.html${consulta()}">fichar, vacaciones y documentos</a>${D.admin ? ` · <a class="enl" href="panel.html${consulta()}#tienda">Panel de administración</a>` : ""}</p>
      <div class="pie"><button type="button" class="b t" data-r="salir">Salir de este dispositivo</button><button type="button" class="b" data-r="ok">Guardar</button></div>`, (r, d) => {
      // Lo cambiado aquí se guarda antes de pasar a otra ventana.
      if (/^(tirar|equipo|web|tarifa|pasos)/.test(r) && !guarda(d)) return false;
      if (/^tirar/.test(r)) { D.descartar(+r.slice(5)); return; }
      if (r === "equipo") { setTimeout(equipo, 0); return; }
      if (r === "web") { setTimeout(conectaWeb, 0); return; }
      if (r === "tarifa") { setTimeout(editaTarifa, 0); return; }
      if (r === "pasos") { setTimeout(editaPasos, 0); return; }
      if (r === "salir") { if (D.estado.pendientes && !confirm("Hay " + plural(D.estado.pendientes, "cambio", "cambios") + " sin subir y se perderían. ¿Salir de todos modos?")) return false; P.almacen.set("tiendaSalio", 1); P.almacen.set("tiendaSinSubir", 0); D.salir().then(() => location.reload()); return; }
      if (!guarda(d)) return false; di("Ajustes guardados");
    }).classList.add("larga");
    const mas = $("#dlg [data-rmas]"); if (mas) mas.onchange = () => { if (!mas.value) return; $("#dlg .rm-l").insertAdjacentHTML("beforeend", filaMes(mas.value, 12)); mas.querySelector(`option[value="${CSS.escape(mas.value)}"]`).remove(); mas.value = ""; };
  }

  /** Precios y tiempos: se parte de la tarifa de serie y se guarda solo lo que la tienda cambia. */
  function editaTarifa() {
    const A = D.st.ajustes.tarifa || {}, cam = Object.assign({}, A.cambios), pro = (A.propios || []).map(x => Object.assign({}, x)), base = TF.filas(); let q = "", g = "";
    const fila = x => { const v = cam[x.id] || [x.p, x.m, 0]; return `<li class="${v[2] ? "no" : ""}"><div><b>${esc(x.n)}</b>${x.f ? `<small>${esc(x.f)}</small>` : ""}</div><label>Precio €<input inputmode="decimal" class="num" value="${enCaja(v[0]) || "0"}" data-tp="${esc(x.id)}"></label><label>Minutos<input inputmode="numeric" class="num" value="${v[1]}" data-tm="${esc(x.id)}"></label><button type="button" class="b t" data-tq="${esc(x.id)}">${v[2] ? "Poner" : "Quitar"}</button></li>`; };
    const d = dialogo(`<h2>Precios y tiempos del taller</h2><p class="sub">Mano de obra con IVA. De serie va la media de los talleres españoles que publican su tarifa. Cambia lo que quieras: solo afecta a lo que apuntéis desde ahora.</p><input type="search" class="tj-q" placeholder="Buscar un trabajo" aria-label="Buscar un trabajo" autocomplete="off"><div class="tj-l tf"></div><div class="tf-n"><p class="tj-h">Añadir un trabajo vuestro</p><div class="dl"><label>Nombre<input data-nn autocomplete="off"></label><label>Precio €<input data-np inputmode="decimal"></label><label>Minutos<input data-nm inputmode="numeric"></label><button type="button" class="b s" data-r="mas">Añadir</button></div></div><div class="pie"><button type="button" class="b t" data-r="no">Cancelar</button><button type="button" class="b" data-r="si">Guardar</button></div>`, a => {
      if (a === "mas") { const n = d.querySelector("[data-nn]"), p = d.querySelector("[data-np]"), m = d.querySelector("[data-nm]"), c = cent(p.value); if (!n.value.trim() || c === null || !/^\d{0,4}$/.test(m.value.trim())) { di("Pon el nombre, el precio y los minutos en números."); return false; } pro.push({ id: D.id("x"), n: n.value.trim(), p: c, m: +m.value || 0 }); n.value = p.value = m.value = ""; g = "propios"; pinta(); return false; }
      if (mal) { di("Hay un precio o un tiempo que no se entiende."); return false; }
      const lim = {}; base.forEach(x => { const v = cam[x.id]; if (v && (v[0] !== x.p || v[1] !== x.m || v[2])) lim[x.id] = v; }); if (!haz({ op: "ajuste", clave: "tarifa", valor: { cambios: lim, propios: pro } })) return false; di("Tarifa guardada");
    }), z = d.querySelector(".tf"); let mal = false;
    function pinta() { const l = q.trim() ? TF.busca(base, q) : base; z.innerHTML = q.trim() ? `<ul>${l.slice(0, 30).map(fila).join("")}</ul>` : TF.grupos.map(y => `<details data-g="${y[0]}" ${g === y[0] ? "open" : ""}><summary>${y[1]}</summary><ul>${base.filter(x => x.g === y[0]).map(fila).join("")}</ul></details>`).join("") + (pro.length ? `<details data-g="propios" ${g === "propios" ? "open" : ""}><summary>Vuestros</summary><ul>${pro.map(x => `<li><div><b>${esc(x.n)}</b></div><label>Precio €<input inputmode="decimal" class="num" value="${enCaja(x.p) || "0"}" data-tp="${esc(x.id)}"></label><label>Minutos<input inputmode="numeric" class="num" value="${x.m}" data-tm="${esc(x.id)}"></label><button type="button" class="b t" data-tq="${esc(x.id)}">Quitar</button></li>`).join("")}</ul></details>` : ""); }
    d.classList.add("larga"); pinta(); d.querySelector(".tj-q").oninput = e => { q = e.target.value; pinta(); };
    z.addEventListener("toggle", e => { if (e.target.open) g = e.target.dataset.g; else if (g === e.target.dataset.g) g = ""; }, true);
    z.addEventListener("click", e => { const b = e.target.closest("[data-tq]"); if (!b) return; const i = b.dataset.tq, n = pro.findIndex(x => x.id === i); if (n >= 0) pro.splice(n, 1); else { const x = base.find(y => y.id === i), v = cam[i] || [x.p, x.m, 0]; cam[i] = [v[0], v[1], v[2] ? 0 : 1]; } pinta(); });
    z.addEventListener("change", e => { const t = e.target, i = t.dataset.tp || t.dataset.tm; if (!i) return; const p = pro.find(x => x.id === i), x = base.find(y => y.id === i), v = t.dataset.tp ? cent(t.value) : /^\d{1,4}$/.test(t.value.trim()) && +t.value <= 2880 ? +t.value : null; t.setAttribute("aria-invalid", v === null); if (v !== null) { if (p) p[t.dataset.tp ? "p" : "m"] = v; else { const w = (cam[i] || [x.p, x.m, 0]).slice(); w[t.dataset.tp ? 0 : 1] = v; cam[i] = w; } } mal = !!z.querySelector("[aria-invalid=true]"); });
  }

  /** Lo que lleva cada trabajo por dentro: una línea por cosa. Se guarda solo lo que la tienda cambia sobre las listas de serie. */
  function editaPasos() {
    const V = Object.assign({}, D.st.ajustes.pasos), T = tarifa(), con = id => TF.lineas(id, V).length, limpia = v => v.split("\n").map(x => x.trim()).filter(Boolean);
    let id = "rev-completa"; if (!T.some(t => t.id === id)) id = T[0].id;
    const op = () => { const g = TF.grupos.concat([["propios", "Vuestros"]]), o = t => `<option value="${esc(t.id)}" ${t.id === id ? "selected" : ""}>${esc(t.n)}</option>`; return `<optgroup label="Con lista">${T.filter(t => con(t.id)).map(o).join("")}</optgroup>` + g.map(y => { const l = T.filter(t => t.g === y[0] && !con(t.id)); return l.length ? `<optgroup label="${esc(y[1])}, sin lista">${l.map(o).join("")}</optgroup>` : ""; }).join(""); };
    const d = dialogo(`<h2>Lo que lleva cada trabajo</h2><p class="sub">Es la lista que va marcando el mecánico dentro de la ficha. El cliente no la ve.</p><label>Trabajo<select data-cual></select></label><label>Una cosa por línea<textarea rows="14" data-lineas maxlength="12000"></textarea></label><p class="sub">Si una línea acaba en dos puntos, es un título. Si empieza por «Solo doble:» o «Solo eléctrica:», sale solo en esas bicis.</p><p><button type="button" class="b s" data-r="serie">Volver a la lista de serie</button></p><div class="pie"><button type="button" class="b t" data-r="no">Cancelar</button><button type="button" class="b" data-r="si">Guardar</button></div>`, a => {
      if (a === "serie") { delete V[id]; pinta(); return false; }
      coge(); const mal = Object.keys(V).find(k => V[k].length > 80 || V[k].some(x => x.length > 160)); if (mal) { di("Caben 80 líneas por trabajo y 160 letras en cada una."); id = mal; pinta(); return false; }
      if (!haz({ op: "ajuste", clave: "pasos", valor: V })) return false; di("Listas guardadas");
    }), c = d.querySelector("[data-cual]"), z = d.querySelector("[data-lineas]");
    function coge() { const l = limpia(z.value); if (JSON.stringify(l) === JSON.stringify(TF.serie(id))) delete V[id]; else V[id] = l; }
    function pinta() { c.innerHTML = op(); z.value = TF.lineas(id, V).join("\n"); d.querySelector("[data-r=serie]").hidden = !TF.serie(id).length; }
    c.onchange = () => { const n = c.value; coge(); id = n; pinta(); }; d.classList.add("larga"); pinta();
  }

  async function conectaWeb() {
    let x; try { x = await D.gestion("adminTiendaWeb"); } catch (e) { return di(e.message); }
    dialogo(`<h2>Conectar la web</h2><p>${x.conectada ? "La web ya tiene una clave. Si creas otra, la anterior deja de valer." : "Crea la clave y pégala en la web, en WooCommerce › Citas de taller."}</p><div class="pie"><button type="button" class="b t" data-r="no">Cerrar</button><button type="button" class="b" data-r="si">Crear clave</button></div>`, () => { D.gestion("adminTiendaWeb", { crear: true }).then(y => dialogo(`<h2>Clave de la web</h2><p>No se vuelve a mostrar y vale como llave: no la compartas.</p><label>Clave<textarea rows="3" readonly>${esc(y.clave)}</textarea></label><div class="pie"><button type="button" class="b" data-r="no">Hecho</button></div>`, () => {}).querySelector("textarea").select()).catch(e => di(e.message)); return false; });
  }

  async function equipo() {
    let r; try { r = await D.gestion("adminTiendaEquipo"); } catch (e) { return di(e.message); }
    const repetir = p => { p.then(equipo).catch(e => di(e.message)); return false; };
    dialogo(`<h2>Quién entra en la tienda</h2><p class="sub">Entran con su correo y su PIN de fichar, y solo desde los dispositivos de abajo.</p>${r.personas.map(p => `<div class="din" style="align-items:center"><span>${esc(p.nombre)}${p.pin ? "" : ` <span class="sub">(todavía sin PIN)</span>`}</span><button type="button" class="b s" data-r="${p.activo ? "no-" : "si-"}${esc(p.id)}">${p.activo ? "Quitar" : "Dar acceso"}</button></div>`).join("") || `<p class="sub">No hay nadie dado de alta en Zuuma.</p>`}
      <h2 style="margin-top:18px">Dispositivos</h2>${r.dispositivos.map(x => `<div class="din" style="align-items:center"><span>${esc(x.nombre)} <span class="sub">${x.uso ? "usado " + cuando(x.uso) : "sin usar"}</span></span><span class="linea" style="margin:0">${x.whats ? `<b class="sub">Manda los WhatsApp</b>` : `<button type="button" class="b s" data-r="wa-${esc(x.id)}">Usar para WhatsApp</button>`}<button type="button" class="b s" data-r="dq-${esc(x.id)}">Quitar</button></span></div>`).join("")}<p class="sub">${r.dispositivos.some(x => x.whats) ? "Solo ese dispositivo escribe a los clientes. En los demás y en los móviles de los trabajadores no hay WhatsApp." : "Ningún dispositivo manda WhatsApp todavía. Elige el terminal que tiene el WhatsApp de la tienda."}</p><label style="margin-top:8px">Dispositivo nuevo<input placeholder="Mostrador, tableta del taller…" autocomplete="off"></label><div class="pie"><button type="button" class="b t" data-r="no">Cerrar</button><button type="button" class="b" data-r="nuevo">Autorizar</button></div>`, (a, d) => {
      if (a === "nuevo") { D.gestion("adminTiendaDispositivo", { nombre: d.querySelector("input").value }).then(x => dialogo(`<h2>Enlace de activación</h2><p>Ábrelo una vez en ese dispositivo. No se vuelve a mostrar y vale como llave: no lo compartas.</p><label>Enlace<textarea rows="4" readonly>${esc(x.url)}</textarea></label><div class="pie"><button type="button" class="b" data-r="no">Hecho</button></div>`, () => {}).querySelector("textarea").select()).catch(e => di(e.message)); return false; }
      if (/^wa-/.test(a)) return repetir(D.gestion("adminTiendaWhatsapp", { id: a.slice(3) }).then(() => { const s = P.almacen.get("adminSesion", null); return D.admin && s && s.hasta > Date.now() ? D.entrar({ sesionAdmin: s.sesion }) : D.sincronizar(); }));
      if (/^dq-/.test(a)) return repetir(D.gestion("adminTiendaQuitarDispositivo", { id: a.slice(3) }));
      return repetir(D.gestion("adminTiendaAcceso", { trabajadorId: a.slice(3), activo: /^si-/.test(a) }));
    });
  }

  const ACC = {
    tiempo: () => corrigeT(f0()), fotosCli: () => fotosCli(f0()), revNo: () => revAviso(f0(), true), revOtra: () => haz({ op: "revAviso", ficha: S.ficha, quitar: true }), avisosNo: () => avisosCli(S.ficha ? f0().cliente : S.cliente, true), avisosSi: () => avisosCli(S.ficha ? f0().cliente : S.cliente, false),
    cerrar: () => { location.hash = "#" + S.tab; }, demoTel: () => di("En la demostración no se llama a nadie"),
    citaAvisada: () => { const f = f0(); if (haz({ op: "citaAviso", ficha: f.id, valor: "HABLADO" })) di("Apuntado: ya lo sabe", () => haz({ op: "citaAviso", ficha: f.id, valor: "" })); }, whatsapp: () => avisa(f0()), resena: () => pideResena(f0()), recepcion: () => avisa(f0(), null, "RECEPCION"), extra: () => algoMas(f0()), extraManda: () => avisa(f0(), null, "EXTRA"), estadoManda: () => avisa(f0(), null, "ESTADO"), extraSi: () => ponExtra(f0(), ksDe(f0()), "S", "P"), extraNo: () => ponExtra(f0(), ksDe(f0()), "N", "P"), extraSin: () => ponExtra(f0(), ksDe(f0()), "V", "P"), extraParte: () => parteExtra(f0()), whatsappCli: () => avisa(null, cli(S.cliente), "LIBRE"), cobrar: () => cobra(f0()), senal: () => cobra(f0(), null, "", true), entregar: () => entregar(f0()), aceptar: () => acepta(f0()), resguardo: () => resguardo(f0()),
    nuevo: () => nuevo(), nuevoDe: () => nuevo(S.cliente), firma: () => firma(f0()), trabajos: () => trabajosDe(f0()), presu: () => manda(f0()), presuNo: () => noQuiere(f0()), siPresu: () => siPresu(f0()), otroDia: () => otroDia(f0()), abrirPresu: () => sigue(f0(), "ABRIR"), mandaFotos: () => mandaFotos(f0()),
    revisado: () => haz({ op: "revisado", ficha: S.ficha }), recuperar: () => haz({ op: "recuperar", ficha: S.ficha }), noPerdido: () => haz({ op: "perdido", ficha: S.ficha, quitar: true }),
    perdido: () => { const f = f0(); dialogo(`<h2>Dar por perdidos ${R.euros(R.debe(f))}</h2><p class="sub">Deja de contar en lo que os deben, pero se queda guardado en Cobros.</p><label>Motivo<input autocomplete="off"></label><div class="pie"><button type="button" class="b t" data-r="no">Cancelar</button><button type="button" class="b" data-r="si">Dar por perdido</button></div>`, (r, d) => { const q = R.debe(f); if (!haz({ op: "perdido", ficha: f.id, motivo: d.querySelector("input").value })) return false; di("Dados por perdidos " + R.euros(q), () => haz({ op: "perdido", ficha: f.id, quitar: true, deshacer: true })); }); },
    anular: () => { const f = f0(); if (haz({ op: "anular", ficha: f.id })) di("Anulada", () => haz({ op: "recuperar", ficha: f.id })); },
    cambiarCli: () => { const f = f0(); eligeCliente("¿De quién es?", id => { if (id !== null) haz({ op: "campos", ficha: f.id, campos: { cliente: id } }); }, !!f.cliente); },
    unir: () => { const c = cli(S.cliente); eligeCliente("Unir con", id => { if (!id || id === c.id) return; const b = cli(id); setTimeout(() => dialogo(`<h2>¿Son la misma persona?</h2><p>${nomA(c)} y ${nomA(b)}</p><p class="sub">Todo lo de los dos queda en una sola ficha, con los dos nombres.</p><div class="pie"><button type="button" class="b t" data-r="no">Cancelar</button><button type="button" class="b" data-r="si">Unir</button></div>`, () => { if (haz({ op: "unir", de: c.id, a: b.id })) location.hash = "#c/" + b.id; }), 0); }); },
    tipo: () => { const f = f0(); dialogo(`<h2>¿Qué es?</h2><div class="medios">${Object.keys(R.TIPOS).filter(t => t !== f.tipo).map(t => `<button type="button" class="b s" data-r="${t}">${R.TIPOS[t].nombre}</button>`).join("")}</div><div class="pie"><button type="button" class="b t" data-r="no">Cancelar</button></div>`, t => { const a = f.tipo, e = f.estado, limpia = !f.presu && !f.interno && !f.extra && !f.presuOk && !(f.trabajos || []).some(y => y.a), x = haz({ op: "convertir", ficha: f.id, tipo: t }); if (!x) return; if (!x.aviso) di("Pasa a " + R.TIPOS[t].nombre.toLowerCase() + ", " + R.nombrePaso(t, D.st.fichas[f.id].estado).toLowerCase(), limpia ? () => haz({ op: "convertir", ficha: f.id, tipo: a, estado: e, deshacer: true }) : null); if (t === "TALLER" && (f.trabajos || []).length) setTimeout(() => trabajosDe(D.st.fichas[f.id]), 0); }); },
    nuevoCli: () => altaCliente(S.cq.trim(), id => { S.cq = ""; const q = $("#cq"); if (q) q.value = ""; location.hash = "#c/" + id; }),
    olvidar: () => olvida(cli(S.cliente))
  };

  // ---------- Pintar ----------
  function abre(id) { location.hash = "#f/" + id; }
  function pintaLista() { if (S.tab === "hoy") pintaHoy(); else if (S.tab === "agenda") pintaAgenda(); else if (S.tab === "fotos") pintaFotos(); else if (S.tab === "incentivos") pintaIncentivos(); else if (S.tab === "notas") window.TiendaNotas.pinta($("#resto"), di); else pintaClientes(); }
  function marco() {
    if ($("#lista").dataset.tab === S.tab) return; $("#lista").dataset.tab = S.tab;
    const apuntar = `<button type="button" class="b grande" data-a="nuevo">Apuntar</button>`;
    $("#lista").innerHTML = S.tab === "hoy" ? `${apuntar}${S.linea ? `<form class="escribe" id="alta"><input class="frase" id="frase" maxlength="300" autocomplete="off" autocapitalize="sentences" enterkeyhint="done" placeholder="Lolo debe 45 cubiertas" aria-label="Escribe quién, qué y cuánto" value="${esc(S.q)}"><button class="b s">Guardar</button></form><div id="entendido" hidden></div>` : ""}<div id="resto"></div>` : S.tab === "agenda" ? `<h1 class="tit">Agenda del taller</h1><div id="resto"></div>` : S.tab === "incentivos" ? `<h1 class="tit">Incentivos</h1><div id="resto"></div>` : S.tab === "notas" ? `<h1 class="tit">Notas con contraseña</h1><div id="resto"></div>` : S.tab === "fotos" ? `<h1 class="tit">Foto del taller</h1><div class="busca">${ico("buscar")}<input type="search" id="fq" autocomplete="off" placeholder="Bici, cliente o avería" aria-label="Buscar la reparación" value="${esc(S.fq)}"></div><div id="resto"></div>${D.movil ? `<p style="margin-top:22px"><a class="enl" href="jornada.html${consulta()}">Volver a mi portal</a></p>` : ""}` : `<div class="busca">${ico("buscar")}<input type="search" id="cq" autocomplete="off" placeholder="Cliente, teléfono, bici o resguardo" aria-label="Buscar un cliente o una reparación" value="${esc(S.cq)}"></div><button type="button" class="b s nuevo-c" data-a="nuevoCli">Cliente nuevo</button><div id="resto"></div>`;
    pintaEntendido();
  }
  /** Le dice a Zumi con qué sesión pregunta, o que se cierre. */
  const avisaZumi = () => document.dispatchEvent(new CustomEvent("zuuma:sesion", { detail: { sesion: D.zumi, zumi: !!D.zumi } }));
  function pintaTodo() {
    { const u = !D.DEMO && urlResena(); if (u && u !== P.almacen.get("resenaEnlace", "")) P.almacen.set("resenaEnlace", u); } // lo usa el alquiler en este mismo terminal
    // Al abrir la página en #notas todavía no se sabe la versión del servidor: se pasa a Notas en cuanto llega.
    if (location.hash === "#notas" && S.tab !== "notas" && hayNotas()) S.tab = "notas";
    avisaZumi(); if (S.tab === "incentivos" && !hayReto()) S.tab = "hoy"; marco(); pintaLista(); pintaPanel(); $("#tab-inc").hidden = !hayReto();
    document.querySelectorAll(".tabs a").forEach(a => { if (a.dataset.tab === S.tab) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current"); });
    $("#yo").innerHTML = `<span>${esc(D.yo)}</span>${ico("ajustes")}`; $("#yo").setAttribute("aria-label", "Ajustes de " + D.yo); $("#yo").title = "Ajustes";
    M.pinta(); const al = $("#alquiler"); al.hidden = !D.alquiler; al.href = "alquiler.html" + (D.DEMO ? "?demo=" + D.DEMO : P.consultaEnlace()); al.onclick = () => D.pase(); $("#notas").hidden = !hayNotas(); if (S.tab === "notas") $("#notas").setAttribute("aria-current", "page"); else $("#notas").removeAttribute("aria-current");
    pintaNube();
  }
  /** Lo que falta por subir, dicho en corto: «1 foto», «2 cambios», «1 foto y 2 cambios». */
  const faltaSubir = e => [e.fotos ? plural(e.fotos, "foto", "fotos") : "", e.cambios ? plural(e.cambios, "cambio", "cambios") : ""].filter(Boolean).join(" y ");
  function pintaNube() {
    const e = D.estado, n = $("#nube"), malas = e.fotosMal ? e.fotosMal.length : 0, mal = e.rechazados.length || e.sinDisco || malas, sube = !e.fallo && (e.fotos || (D.movil && e.cambios));
    const act = D.nueva && !mal && !e.fallo && !e.pendientes; n.dataset.act = act ? "1" : ""; n.hidden = D.DEMO || !(mal || e.fallo || act || sube); n.classList.toggle("mal", !!mal);
    n.textContent = act ? "Hay una versión nueva: actualizar" : e.sinDisco ? "Este navegador no guarda sin conexión" : e.rechazados.length ? plural(e.rechazados.length, "cambio no se guardó", "cambios no se guardaron") : malas ? plural(malas, "foto no se puede subir", "fotos no se pueden subir") : sube ? "Subiendo " + faltaSubir(e) + ", no cierres" : (navigator.onLine && e.fotos && !/conexi/i.test(e.fallo) ? "Reintentando" : "Sin conexión") + (e.pendientes ? ", " + faltaSubir(e) + " por subir" : "");
  }
  // Si llega algo nuevo mientras se escribe en el panel, se espera a que termine para no pisarlo.
  const escribiendo = () => { const a = document.activeElement; return a && $("#panel").contains(a) && /INPUT|TEXTAREA|SELECT/.test(a.tagName); };
  let pendiente = false;
  function pintaSiQuieto() { if (S.arr) return; if (escribiendo()) { pendiente = true; pintaLista(); return; } pendiente = false; pintaTodo(); }
  const hayNotas = () => D.servidorDesde("2.30.0");
  function ruta() {
    let [a, b] = location.hash.slice(1).split("/"); S.ficha = S.cliente = ""; if (a === "tablero") { a = "hoy"; S.filtro = "taller"; S.tablero = true; }
    if (a === "f" && D.st.fichas[b]) S.ficha = b; else if (a === "c" && cli(b)) S.cliente = cli(b).id; else S.tab = a === "clientes" || a === "agenda" || a === "fotos" || (a === "notas" && hayNotas()) || (a === "incentivos" && hayReto()) ? a : "hoy";
    if (a === "c" && !$("#lista").dataset.tab) S.tab = "clientes";
    pintaTodo();
  }

  // ---------- Escuchar ----------
  document.addEventListener("click", e => {
    const b = e.target.closest("button, [data-f], [data-c]"); if (!b || $("#dlg").contains(b)) return; const d = b.dataset;
    if (d.guia !== undefined) return guia(+d.guia);
    if (d.rel) { const f = D.st.fichas[d.rel]; return cuentaT(f, !R.relojCorre(f)); }
    if (d.vista !== undefined) { S.tablero = !!d.vista; P.almacen.set("tiendaLista", !d.vista); return pintaLista(); }
    if (d.quien !== undefined) { S.quien = S.quien === d.quien ? "" : d.quien; return pintaLista(); }
    if (d.colir) { const s = document.querySelector(`.tablero [data-col="${d.colir}"]`); if (s) s.parentNode.scrollTo({ left: s.offsetLeft - s.parentNode.offsetLeft, behavior: "smooth" }); return; }
    if (d.dia) { S.dia = d.dia; return pintaAgenda(); } if (d.citar) return formulario("cita", { dia: S.dia, hora: d.citar }); if (d.cierra) return cierra(d.cierra); if (d.abrir) return cierra(d.abrir, true);
    if (d.montaje !== undefined) return montaje(S.dia);
    if (d.rev) return avisa(D.st.fichas[d.rev], null, "REV_AVISO");
    if (d.hacer) hacer(d.hacer); else if (d.f) abre(d.f); else if (d.c) location.hash = "#c/" + d.c; else if (d.ir === "resena") resenaDe(); else if (d.ir) { S.filtro = d.ir; if (S.tab === "hoy") pintaLista(); location.hash = "#hoy"; scrollTo(0, 0); } else if (d.fil) { S.filtro = d.fil; pintaLista(); }
    else if (d.paso) { const f = f0(); if (f && f.estado !== d.paso) mover(f, d.paso); }
    else if (d.seguir) sigue(f0(), d.seguir);
    else if (d.foto) verFoto(f0(), d.foto); else if (d.camara) pideFoto(d.camara, true); else if (d.galeria) pideFoto(d.galeria);
    else if (d.anulamov) { const m = D.st.movs[d.anulamov], md = MEDIO(m.medio); dialogo(`<h2>¿Quitar ${m.cent < 0 ? "esta devolución" : "este cobro"} de ${R.euros(Math.abs(m.cent))}?</h2><p class="sub">${md ? esc(md[1]) + ", " : ""}${fecha(m.fecha, 1)}. ${m.medio === "SALDO" ? "Vuelve a tener ese saldo a favor." : "Solo se quita lo apuntado, no se devuelve dinero."} Queda tachado en la ficha.</p><div class="pie"><button type="button" class="b t" data-r="no">Cancelar</button><button type="button" class="b" data-r="si">Quitar</button></div>`, () => { if (haz({ op: "anularMov", id: D.id("m"), mov: m.id })) di("Quitado"); }); }
    else if (d.elige) { if (d.elige === "sin") Object.assign(S.cambios, { sin: true, cliNuevo: false, cliente: "" }); else if (d.elige === "nuevo") Object.assign(S.cambios, { cliNuevo: true, cliente: "", nuevo: entendido().nuevo }); else Object.assign(S.cambios, { cliente: d.elige, cliNuevo: false }); pintaEntendido(); $("#frase").focus(); }
    else if (d.e === "sinCliente") { S.cambios = Object.assign({}, S.cambios, { cliente: "", cliNuevo: false, sin: true }); pintaEntendido(); }
    else if (d.e === "quiza") { S.cambios.importe = +d.v; pintaEntendido(); $("#frase").focus(); }
    else if (d.e === "foco") { const q = $(".quienes button"); if (q) q.focus(); }
    else if (d.novno) { const x = (f0().nov || []).find(y => y.id === d.novno), fi = S.ficha; if (x && haz({ op: "novedadNo", id: x.id, ficha: fi })) di("Quitado del enlace. En el historial se queda"); }
    else if (d.alfinal) ponExtra(f0(), [d.alfinal], "S", "N");
    else if (d.a && ACC[d.a]) ACC[d.a](); else if (b.id === "ayuda") guia(0); else if (b.id === "yo") ajustes(); else if (b.id === "nube") { if (b.dataset.act) { if ($("#dlg").open || S.q.trim() || Object.values(S.nota).some(x => String(x || "").trim())) di("Guarda antes lo que estás escribiendo."); else D.actualizar(); } else if (D.estado.rechazados.length) ajustes(); else if (D.estado.fotosMal && D.estado.fotosMal.length) fotosMal(); else D.sincronizar(); }
  });
  // Las bicis se pasan de columna arrastrándolas. En el móvil, con los botones o desde su ficha.
  const colDe = e => S.arr && e.target.closest ? e.target.closest("[data-col]") : null, sinCol = () => document.querySelectorAll(".encima").forEach(x => x.classList.remove("encima"));
  document.addEventListener("change", e => { const t = e.target; if (t.dataset && t.dataset.tono !== undefined) t.previousElementSibling.className = "q-" + t.value; });
  // En el móvil, el botón de arriba sigue a la columna que se está viendo.
  document.addEventListener("scroll", e => { const t = e.target; if (!t.classList || !t.classList.contains("tablero")) return; const z = t.previousElementSibling; if (!z || !z.classList.contains("cols")) return; const fin = t.scrollLeft + t.clientWidth >= t.scrollWidth - 4, ss = [...t.children], i = fin ? ss.length - 1 : ss.reduce((m, s, j) => Math.abs(s.offsetLeft - t.offsetLeft - t.scrollLeft) < Math.abs(ss[m].offsetLeft - t.offsetLeft - t.scrollLeft) ? j : m, 0); [...z.children].forEach((b, j) => { if (j === i) { if (!b.hasAttribute("aria-current")) { b.setAttribute("aria-current", "true"); z.scrollTo({ left: b.offsetLeft - z.offsetLeft - 40, behavior: "smooth" }); } } else b.removeAttribute("aria-current"); }); }, true);
  document.addEventListener("dragstart", e => { const t = e.target.closest && e.target.closest("[data-tb]"); if (!t) return; S.arr = t.dataset.tb; e.dataTransfer.effectAllowed = "move"; e.dataTransfer.setData("text/plain", ""); t.classList.add("arr"); });
  document.addEventListener("dragover", e => { const c = colDe(e); if (!c) return; e.preventDefault(); if (!c.classList.contains("encima")) { sinCol(); c.classList.add("encima"); } });
  document.addEventListener("drop", e => { const c = colDe(e); if (!c) return; e.preventDefault(); const f = D.st.fichas[S.arr], a = c.dataset.col; S.arr = ""; sinCol(); if (f && S.filtro !== "taller") { const s = (suelta(S.filtro, f) || {})[a]; return s ? s() : R.columna(S.filtro, f, hoy(), aj()) === a ? undefined : di("Aquí no se puede soltar. Usa su botón o abre la ficha."); } if (f && f.estado !== a) { if (a === "LISTA") acabada(f); else mover(f, a); } });
  document.addEventListener("dragend", () => { S.arr = ""; sinCol(); document.querySelectorAll(".tb.arr").forEach(x => x.classList.remove("arr")); if (D.dentro) pintaSiQuieto(); });
  setInterval(() => { if (D.dentro) document.querySelectorAll("[data-seg]").forEach(x => { const f = D.st.fichas[x.dataset.seg]; if (f && R.relojCorre(f)) x.textContent = dura(segs(f)); }); }, 15000);
  document.addEventListener("input", e => {
    const t = e.target;
    if (t.name === "x" && S.ficha && t.closest("[data-nov]")) { S.nota["nov|" + S.ficha] = t.value; return; }
    if (t.name === "x" && S.ficha && t.closest("[data-nota]")) { S.nota[S.ficha] = t.value; return; }
    if (t.id === "frase") { S.q = t.value; if (!S.q.trim()) S.cambios = {}; pintaEntendido(); } else if (t.id === "cq") { S.cq = t.value; pintaClientes(); } else if (t.id === "fq") { S.fq = t.value; pintaFotos(); }
  });
  document.addEventListener("toggle", e => { if (e.target.dataset && e.target.dataset.pasos) S.pasos[e.target.dataset.pasos] = e.target.open; else if (e.target.id === "luego") S.luego = e.target.open; else if (e.target.id === "diam") S.diam = e.target.open; }, true);
  document.addEventListener("change", e => {
    const t = e.target, d = t.dataset;
    if ($("#dlg").contains(t)) return;
    if (d.otrodia !== undefined) { if (t.value >= hoy()) { S.dia = t.value; pintaAgenda(); } return; }
    if (d.tiempo !== undefined) { const f = f0(), v = Math.round(+t.value); if (!haz({ op: "campos", ficha: f.id, campos: { minutos: v }, antes: { minutos: f.minutos } })) t.value = f.minutos; return; }
    if (d.hecho) { const f = f0(), x = f.trabajos.find(y => y.k === d.hecho); t.blur(); if (haz({ op: "hecho", ficha: f.id, k: d.hecho, quitar: !t.checked }) && t.checked) { const q = x && (x.s || []).length ? faltanPasos(f0(), x) : 0; di("Hecho: " + (x ? x.n : "") + (q ? `. Ojo, ${q === 1 ? "queda una cosa" : "quedan " + q + " cosas"} de su lista sin marcar` : "")); } return; }
    if (d.paso) {
      // Al marcar lo último se da por hecho el trabajo; al desmarcar algo, deja de estarlo.
      const f = f0(), k = d.de, x0 = f.trabajos.find(y => y.k === k); t.blur(); if (!haz({ op: "paso", ficha: f.id, k, paso: d.paso, quitar: !t.checked })) { t.checked = !t.checked; return; }
      const g = f0(), x = g.trabajos.find(y => y.k === k); if (!x || !x0) return;
      if (t.checked && !x.h && !faltanPasos(g, x)) { if (haz({ op: "hecho", ficha: g.id, k })) di("Hecho todo: " + x.n); } else if (!t.checked && x.h) haz({ op: "hecho", ficha: g.id, k, quitar: true });
      return;
    }
    if (d.e) { const v = d.e === "importe" ? cent(t.value) : t.value; if (v === null) { S.cambios.importeMal = true; return di("El importe no se entiende. Escríbelo como 45 o 45,50."); } delete S.cambios.importeMal; S.cambios[d.e] = v; if (d.e === "tipo") S.cambios.estado = R.TIPOS[v].inicio; pintaEntendido(); }
    else if (d.campo) {
      const f = f0(); if (!f) return; let v = t.value; if (d.campo === "importe") { if (!v.trim()) { t.value = enCaja(f.importe); return; } v = cent(v); if (v === null) { t.value = enCaja(f.importe); return di("El importe no se entiende. Escríbelo como 45 o 45,50."); } }
      if (d.campo === "maximo") { v = cent(v); if (v === null) { t.value = enCaja(f.maximo); return di("El importe no se entiende. Escríbelo como 45 o 45,50."); } }
      if (d.campo === "texto" && !v.trim()) { t.value = f.texto; return; } haz({ op: "campos", ficha: f.id, campos: { [d.campo]: v }, antes: { [d.campo]: f[d.campo] } });
    } else if (d.cc) { if (!haz({ op: "cliente", id: S.cliente, campos: { [d.cc]: t.value } })) t.value = cli(S.cliente)[d.cc] || ""; else { const c1 = cli(S.cliente), pv = d.cc === "cp" && !c1.prov && R.provinciaDe(c1.cp); if (pv) { haz({ op: "cliente", id: c1.id, campos: { prov: pv } }); const i = $("#panel [data-cc=prov]"); if (i) i.value = pv; } } }
  });
  document.addEventListener("focusout", () => setTimeout(() => { if (pendiente && !escribiendo()) pintaSiQuieto(); }, 0));
  document.addEventListener("submit", e => {
    e.preventDefault(); const t = e.target, i = t.elements.x;
    if (t.id === "alta") guardarFrase();
    else if (t.hasAttribute("data-nov") && i.value.trim()) { const v = i.value, k = "nov|" + S.ficha, id = D.id("n"), fi = S.ficha; i.value = ""; delete S.nota[k]; i.blur(); if (haz({ op: "novedad", id, ficha: fi, cliente: f0().cliente, texto: v })) di("Publicado en el enlace del cliente", () => haz({ op: "novedadNo", id, ficha: fi })); else { i.value = v; S.nota[k] = v; } }
    else if (t.hasAttribute("data-nota") && i.value.trim()) { const v = i.value; i.value = ""; delete S.nota[S.ficha]; i.blur(); haz({ op: "nota", ficha: S.ficha, texto: v }); }
  });
  document.addEventListener("keydown", e => {
    if ($("#dlg").open) return; const a = document.activeElement, enCampo = a && /INPUT|TEXTAREA|SELECT/.test(a.tagName);
    if (e.key === "Escape") { if (a && a.id === "frase" && S.q) { S.q = ""; S.cambios = {}; a.value = ""; pintaEntendido(); } else if (S.ficha || S.cliente) ACC.cerrar(); }
    else if (e.key === "/" && !enCampo) { e.preventDefault(); location.hash = "#" + S.tab; const q = $("#frase") || $("#cq"); if (q) q.focus(); }
    else if (e.key === "Enter" && a && a.dataset && a.dataset.campo === "texto" && !e.shiftKey) { e.preventDefault(); a.blur(); }
  });

  // ---------- Ordenador compartido ----------
  const M = window.Mostrador;
  /** Aparta la ventana que estuviera abierta, con lo escrito, y deja una limpia. */
  function apartaDlg() { const v = $("#dlg"), abierta = v.open, n = v.cloneNode(false); n.removeAttribute("open"); v.replaceWith(n); return abierta ? v : null; }
  const turnos = {
    dentro: () => D.dentro, quien: () => D.yo, movil: () => D.movil, admin: () => D.admin, equipo: () => D.equipo, di, entrar: x => D.entrar(x),
    sinRed: () => !navigator.onLine || (D.dentro && !!D.estado.fallo), abre: () => { if ($("#app").hidden) dentro(); else pintaSiQuieto(); },
    recoge: () => ({ q: S.q, cambios: S.cambios, nota: S.nota, hash: location.hash, sucio, dlg: apartaDlg() }),
    pon: b => {
      Object.assign(S, { q: b ? b.q : "", cambios: b ? b.cambios : {}, nota: b ? b.nota : {} }); delete $("#lista").dataset.tab; history.replaceState(null, "", location.pathname + location.search + (b ? b.hash : "#hoy")); if ($("#app").hidden) dentro(); else ruta();
      if (b && b.dlg) { $("#dlg").replaceWith(b.dlg); b.dlg.removeAttribute("open"); sucio = b.sucio; setTimeout(() => b.dlg.showModal(), 0); }
    }
  };

  // ---------- Arranque ----------
  function acceso(msg) {
    avisaZumi(); $("#app").hidden = true; const z = $("#acceso"); z.hidden = false;
    // Lo que había en pantalla se quita: puede ser el móvil de una persona que ya no está trabajando.
    if (D.movil) { if ($("#dlg").open) $("#dlg").close(); $("#dlg").innerHTML = $("#lista").innerHTML = $("#panel").innerHTML = ""; delete $("#lista").dataset.tab; $("#guia").hidden = true; document.body.classList.remove("con-panel"); }
    const adm = (P.almacen.get("adminSesion", null) || {}).hasta > Date.now() ? `<button type="button" class="b s" id="entraAdm">Entrar como administración</button>` : "", porAdm = () => { if ($("#entraAdm")) $("#entraAdm").onclick = async () => { try { await D.entrar({ sesionAdmin: P.almacen.get("adminSesion", {}).sesion }); P.almacen.del("tiendaSalio"); dentro(); } catch (x) { acceso(x.message); } }; };
    if (!P.almacen.get("tiendaDispositivo", "")) {
      const n = D.estado.pendientes;
      z.innerHTML = `<div class="caja"><img src="assets/logo-claro.svg?v=1" alt="Zuuma"><h1>Tienda</h1>${msg ? `<p class="err">${esc(msg)}</p>` : ""}<p class="sub">En tu móvil se abre desde tu portal, con la entrada fichada en la tienda.</p>${n ? `<p class="sub">${n === 1 ? "Queda una foto o un cambio por subir. Se sube" : `Quedan ${n} fotos o cambios por subir. Se suben`} al volver a entrar.</p>` : ""}<a class="b" href="jornada.html${consulta()}">Ir a mi portal</a>${adm}<p class="sub" style="margin-top:22px">¿Es un ordenador de la tienda? Pide a administración el enlace para activarlo.</p></div>`;
      return porAdm();
    }
    if (M.equipo()) return M.tapa(msg);
    z.innerHTML = `<form id="entra"><img src="assets/logo-claro.svg?v=1" alt="Zuuma"><h1>Tienda</h1><p class="sub">Entra con el correo y el PIN con los que fichas.</p><label>Correo<input name="email" type="email" required autocomplete="username" value="${esc(P.almacen.get("tiendaEmail", ""))}"></label><label>PIN<input name="pin" type="password" inputmode="numeric" maxlength="4" required autocomplete="off"></label><button class="b">Entrar</button>${adm}${msg ? `<p class="err">${esc(msg)}</p>` : ""}</form>`;
    porAdm();
    $("#entra").onsubmit = async e => { e.preventDefault(); e.stopPropagation(); const f = e.target, em = f.elements.email.value.trim(), b = f.querySelector("button"); b.disabled = true; b.textContent = "Entrando…"; try { await D.entrar({ dispositivo: P.almacen.get("tiendaDispositivo", ""), email: em, pin: f.elements.pin.value }); P.almacen.set("tiendaEmail", em); P.almacen.del("tiendaSalio"); dentro(); } catch (x) { acceso(x.message); } };
  }
  function dentro() { espera = false; $("#acceso").hidden = true; $("#app").hidden = false; S.linea = !!P.almacen.get("tiendaLinea", false); S.tablero = !P.almacen.get("tiendaLista", false); ruta(); if (!P.almacen.get("tiendaGuia", 0) && !S.ficha && !S.cliente && S.tab !== "fotos") guia(0); }
  let espera = false; // la tienda se quedó en la entrada por falta de conexión: se abre sola en cuanto llegan los datos
  let subiendoF = 0, soloSubir = 0; // soloSubir: se ha venido desde «Mi portal» nada más que a subir lo que faltaba
  function alCambiar(aviso) {
    porCli = null; const e = D.estado, m = e.fotosMal ? e.fotosMal.length : 0;
    // Lo que no se puede subir no se arregla esperando: «Mi portal» lo cuenta aparte y no avisa al fichar.
    P.almacen.set("tiendaSinSubir", D.movil ? e.pendientes - m : 0); P.almacen.set("tiendaFotosMal", D.movil ? m : 0);
    if (!D.DEMO) pintaNube();
    if (subiendoF && !e.fotos && !e.cambios && D.movil && D.dentro && !m && !soloSubir && typeof aviso !== "string") aviso = "Todo subido. Ya puedes cerrar.";
    subiendoF = e.fotos; if (soloSubir) return pintaSubir(); if (typeof aviso === "string") di(aviso); if (!D.dentro) { if (!$("#app").hidden) espera = true, acceso(D.estado.fallo || "Vuelve a entrar para seguir. Lo que no se había subido sigue guardado."); return; } if (!$("#app").hidden) pintaSiQuieto(); else if (espera && D.movil && D.estado.ultima) dentro();
  }
  /** Venir solo a subir: se ve cómo va y, al terminar, se vuelve a fichar. */
  function pintaSubir() {
    const e = D.estado, z = $("#acceso"), m = e.fotosMal.length, quedan = e.fotos + e.cambios, vuelve = "jornada.html" + consulta(), caja = (t, p, b) => { z.innerHTML = `<div class="caja"><img src="assets/logo-claro.svg?v=1" alt="Zuuma"><h1>${t}</h1><p class="sub" role="status">${p}</p>${b}</div>`; }, volver = (c, t) => `<a class="b${c}" href="${vuelve}">${t}</a>`;
    $("#app").hidden = true; z.hidden = false;
    if (soloSubir === 2) return;
    if (quedan && D.dentro && !e.fallo) return caja("Subiendo " + faltaSubir(e), "No cierres esta pantalla ni bloquees el móvil. Al terminar vuelves a fichar.", volver(" s", "Volver sin esperar"));
    if (quedan) return caja("No se ha podido subir", esc(e.fallo || "La tienda está cerrada en este móvil.") + " Lo que falta sigue guardado aquí.", (D.dentro ? '<button type="button" class="b" id="otraVez">Probar otra vez</button>' : "") + volver(D.dentro ? " s" : "", "Volver a fichar")), $("#otraVez") && ($("#otraVez").onclick = () => D.sincronizar());
    if (!D.estado.ultima) return;
    soloSubir = 2;
    if (m) return caja(plural(m, "foto no se puede subir", "fotos no se pueden subir"), "Puedes fichar con normalidad. Para ver cuál es, abre el gestor y toca el aviso de arriba.", volver("", "Volver a fichar"));
    caja("Todo subido", "Volviendo a fichar…", volver("", "Volver a fichar")); setTimeout(() => location.replace(vuelve), 900);
  }
  window.addEventListener("hashchange", ruta);
  (async function () {
    const m = /^#activar=([\w-]{20,80})$/.exec(location.hash); let noActiva = "";
    if (m) {
      history.replaceState(null, "", location.pathname + location.search);
      // La llave del enlace se cambia por una propia de este dispositivo, y el enlace deja de valer.
      try { P.almacen.set("tiendaDispositivo", (await P.api("tiendaActivar", { dispositivo: m[1] })).dispositivo); }
      catch (e) { if (/ya se ha usado|caducado|no está autorizado|desactivado/.test(e.message)) { if (!P.almacen.get("tiendaDispositivo", "")) noActiva = e.message; } else if (!P.almacen.get("tiendaDispositivo", "")) P.almacen.set("tiendaDispositivo", m[1]); else setTimeout(() => di("No se ha podido usar el enlace. Este dispositivo sigue como estaba."), 1500); }
    }
    await D.iniciar(alCambiar);
    // Desde el panel de administración se entra con esa sesión, aunque antes se hubiera salido o hubiera otra abierta.
    const dePanel = /[?&]panel=1/.test(location.search), s0 = P.almacen.get("adminSesion", null); if (dePanel) { const q = new URLSearchParams(location.search); q.delete("panel"); history.replaceState(null, "", location.pathname + (q.toString() ? "?" + q : "") + location.hash); }
    if (dePanel && !D.dentro && s0 && s0.hasta > Date.now()) P.almacen.del("tiendaSalio");
    if (D.dentro && (dePanel && !D.admin || m && D.admin) && s0 && s0.hasta > Date.now()) { try { await D.entrar({ sesionAdmin: s0.sesion }); } catch (e) {} }
    // Desde «Mi portal», en el móvil de cada uno: vale la sesión con la que ficha, mientras esté trabajando.
    const paso = /[?&]turno=1/.test(location.search) ? P.pasoFichar.hay() : null; if (/[?&]turno=1/.test(location.search)) { const q = new URLSearchParams(location.search); if (q.get("subir") && P.pasoFichar.hay()) soloSubir = 1; q.delete("turno"); q.delete("subir"); history.replaceState(null, "", location.pathname + (q.toString() ? "?" + q : "") + location.hash); }
    M.iniciar(turnos); if (M.toca()) return acceso("");
    if (D.dentro && !D.movil) return dentro();
    $("#acceso").hidden = false; $("#acceso").innerHTML = `<p class="sub" role="status">Abriendo la tienda…</p>`;
    const s = P.almacen.get("adminSesion", null);
    if (s && s.hasta > Date.now() && !P.almacen.get("tiendaSalio", 0)) { try { await D.entrar({ sesionAdmin: s.sesion }); return dentro(); } catch (e) {} }
    let msg = "";
    if (paso && !P.almacen.get("tiendaDispositivo", "")) { espera = true; try { await D.entrar({ sesionJornada: paso.sesion }); } catch (e) { msg = e.message; } }
    else if (D.dentro) await D.sincronizar();
    if (soloSubir) { if (!msg) return pintaSubir(); soloSubir = 0; }
    // En el móvil no hay copia guardada: hasta que no llegan los datos no hay nada que enseñar.
    if (D.dentro && D.movil && D.estado.ultima) { if ($("#app").hidden) dentro(); return; }
    espera = true; acceso(msg || noActiva || (D.movil && D.estado.fallo) || "");
  })();
  // La demostración se distingue siempre a la vista: lo que se hace aquí no llega a la tienda.
  if (D.DEMO && !window.BPDemo) document.addEventListener("DOMContentLoaded", () => {
    const vieja = document.body.firstElementChild; if (vieja && vieja.getAttribute("role") === "status" && vieja.id !== "aviso") vieja.remove();
    const f = document.createElement("div"); f.className = "demo-f"; f.innerHTML = `Demostración con datos inventados. Aquí no se guarda nada. <a href="tienda.html${window.CONFIG.ENTORNO === "PRUEBAS" ? "?entorno=pruebas" : ""}">Ir a la tienda</a>`; document.body.prepend(f);
    const medir = () => document.documentElement.style.setProperty("--franja", f.offsetHeight + "px"); medir(); window.addEventListener("resize", medir);
  });
  if ("serviceWorker" in navigator && !D.DEMO && location.protocol === "https:") navigator.serviceWorker.register("sw.js").then(() => navigator.serviceWorker.ready).then(() => {
    // Desde la primera visita queda todo guardado para poder abrir sin conexión.
    setTimeout(() => [location.pathname + location.search].concat([...document.querySelectorAll("script[src], link[href], img[src]")].map(x => x.src || x.href)).forEach(u => fetch(u).catch(() => {})), 2000);
  }).catch(() => {});
  let dia0 = hoy(); setInterval(() => { if (hoy() !== dia0) { dia0 = hoy(); if (D.dentro) pintaSiQuieto(); } }, 60000);
})();
