/* Tienda: tres pantallas (Hoy, Agenda y Clientes) y una ficha que se abre al lado. */
(function () {
  "use strict";
  const R = window.TiendaReglas, D = window.TiendaDatos, L = window.TiendaLector, P = window.Portal, $ = s => document.querySelector(s);
  const esc = s => String(s === null || s === undefined ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  const ico = n => `<svg class="ico" aria-hidden="true"><use href="#t-${n}"/></svg>`;
  const hoy = () => R.dia(new Date()), plural = (n, a, b) => n + " " + (n === 1 ? a : b);
  const S = { tab: "hoy", filtro: "todo", ficha: "", cliente: "", q: "", cq: "", cambios: {}, viejas: {}, dia: "" };
  const MESES = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sept", "oct", "nov", "dic"];
  const mia = f => { const q = R.quienes(f, D.st); return !!q.length && q.includes(D.yo); };
  const EN_TALLER = ["ENTRADA", "EN_MARCHA", "ESPERA_PIEZA"];
  const FIL = { todo: () => true, mio: f => mia(f), taller: f => f.tipo === "TALLER" || f.tipo === "GARANTIA" || f.tipo === "REVISION", cobros: f => R.debe(f) > 0 || R.favor(f) > 0 || f.dudoso || !!f.perdido, pedidos: f => f.tipo === "PEDIDO" || f.tipo === "ENVIO" || (f.tipo === "VENTA" && f.estado !== "ENTREGADA"), presu: f => f.tipo === "PRESUPUESTO" };

  const todas = () => Object.values(D.st.fichas), clientes = () => Object.values(D.st.clientes).filter(c => !c.unido);
  const cli = id => D.st.clientes[R.destino(D.st, id)] || null, aj = () => R.ajustesDe(D.st), tocaA = f => R.toca(f, hoy(), aj());
  const nom = c => c ? c.n || c.ap : "", nomA = c => c ? esc(c.n || c.ap) + (c.n && c.ap ? ` <span class="apodo">«${esc(c.ap)}»</span>` : "") : "";
  const nomT = c => c ? (c.n || c.ap) + (c.n && c.ap ? ` «${c.ap}»` : "") : "";
  const cuando = d => { const n = R.dias(d, hoy()); return n === 0 ? "hoy" : n === 1 ? "ayer" : n < 60 ? "hace " + n + " días" : "hace " + Math.round(n / 30) + " meses"; };
  const fecha = (d, h) => { const k = R.dia(d), p = k.split("-"); if (!k) return ""; let s = k === hoy() ? "hoy" : k === R.sumar(hoy(), 1) ? "mañana" : +p[2] + " " + MESES[p[1] - 1] + (p[0] !== hoy().slice(0, 4) ? " " + p[0] : ""); if (h) s += typeof h === "string" ? ", " + h : ", " + new Date(d).toTimeString().slice(0, 5); return s; };
  const cent = s => { s = String(s).replace(/[€\s]/g, ""); if (!s) return 0; if (!/^\d{1,3}(\.\d{3})+(,\d{1,2})?$|^\d+([.,]\d{1,2})?$/.test(s)) return null; if (/^\d{1,3}(\.\d{3})+(,|$)/.test(s)) s = s.replace(/\./g, ""); return Math.round(parseFloat(s.replace(",", ".")) * 100); };
  const enCaja = c => c ? R.euros(c).replace(" €", "").replace(".", "") : "";
  const deCli = id => todas().filter(f => f.cliente === id).sort((a, b) => b.movido.localeCompare(a.movido));
  const saldo = id => deCli(id).reduce((s, f) => { s.debe += R.debe(f); s.favor += R.favor(f); return s; }, { debe: 0, favor: 0 });

  // ---------- Avisos y diálogos ----------
  let tAviso;
  function di(texto, deshacer) {
    // Con una ventana abierta el aviso de abajo queda detrás: se dice también dentro.
    const v = $("#dlg"); if (v.open && !deshacer) { let e = v.querySelector(".ojo.err"); if (!e) { e = document.createElement("p"); e.className = "ojo err"; e.setAttribute("role", "alert"); v.insertBefore(e, v.querySelector(".medios, .pie")); } e.textContent = texto; }
    $("#aviso").innerHTML = `<div><span>${esc(texto)}</span>${deshacer ? "<button type=button>Deshacer</button>" : "<span></span>"}</div>`;
    if (deshacer) $("#aviso button").onclick = () => { $("#aviso").innerHTML = ""; deshacer(); };
    clearTimeout(tAviso); tAviso = setTimeout(() => { $("#aviso").innerHTML = ""; }, deshacer ? 8000 : 4500);
  }
  /** Hace el cambio; si las reglas lo rechazan, lo dice y devuelve null. */
  function haz(o) {
    const r = D.hacer(o);
    if (r.motivo) { setTimeout(() => dialogo(`<h2>¿Por qué?</h2><p>${esc(r.error)} El motivo queda en el historial.</p><label>Motivo<input autocomplete="off"></label><div class="pie"><button type="button" class="b t" data-r="no">Cancelar</button><button type="button" class="b" data-r="si">Seguir</button></div>`, (x, d) => { const v = d.querySelector("input").value.trim(); if (!v) { di("Escribe el motivo."); return false; } haz(Object.assign({}, o, { motivo: v })); }).querySelector("input").focus(), 0); if (!escribiendo()) pintaPanel(); return null; }
    if (r.error) { di(r.error); return null; } if (r.aviso) di(r.aviso); return r;
  }
  function dialogo(html, alElegir) {
    const d = $("#dlg"); d.innerHTML = html; d.returnValue = ""; d.classList.remove("larga");
    d.onclick = e => { if (e.target === d) return d.close(); const b = e.target.closest("[data-r]"); if (!b) return; if (b.dataset.r === "no") return d.close(); if (alElegir(b.dataset.r, d) !== false) d.close(); };
    if (!d.open) d.showModal(); return d;
  }

  // ---------- Hoy ----------
  function fila(f, corta) {
    const c = cli(f.cliente), t = tocaA(f), d = R.debe(f), quien = c ? nomA(c) : esc(f.clienteTexto || ""), q = f.estado === "ANULADA" ? 0 : f.tipo === "A_FAVOR" ? R.resto(f) : f.tipo === "PRESUPUESTO" ? f.importe : d || Math.max(0, R.resto(f));
    const prom = f.tipo === "TALLER" && f.entrega && EN_TALLER.includes(f.estado);
    const dia = prom ? "para " + (f.entrega === hoy() || f.entrega === R.sumar(hoy(), 1) ? "" : "el ") + fecha(f.entrega) : f.fecha && !d && t.bloque !== "CERRADA" ? fecha(f.fecha, f.hora || "") : cuando(f.movido), paso = R.nombrePaso(f.tipo, f.estado);
    const det = t.motivo || (corta || d || f.tipo === "TAREA" ? "" : paso + (f.proveedor && t.bloque === "PROVEEDOR" ? " a " + f.proveedor : "")), lleva = corta ? "" : R.quienes(f, D.st).join(" o ");
    return `<li class="fila${S.ficha === f.id ? " aqui" : ""}">${ico(f.tipo)}<button type="button" class="abre" data-f="${esc(f.id)}">${corta || !quien ? "" : `<b>${quien}</b>`}<span${corta || !quien ? ' style="font-weight:600"' : ""}>${esc(f.texto)}</span>${det || corta || lleva ? `<span class="por">${esc(corta ? paso + " · " + fecha(f.movido) : [det, lleva].filter(Boolean).join(" · "))}</span>` : ""}</button>
      <span class="cuanto num">${q ? `<b class="${d && !f.perdido ? "n2" : ""}">${f.tipo === "A_FAVOR" ? "+" : ""}${R.euros(q)}</b>` : ""}${corta ? "" : `<span class="n${t.nivel}">${esc(dia)}</span>`}</span>${t.boton ? `<button type="button" class="b s" data-hacer="${esc(f.id)}">${t.boton}</button>` : ""}</li>`;
  }
  const lista = (l, corta) => `<ul class="fichas">${l.map(f => fila(f, corta)).join("")}</ul>`;
  function pintaHoy() {
    const A = todas().filter(f => f.dudoso || !R.cerrada(f)), v = {}, cuenta = {};
    Object.keys(FIL).forEach(k => { cuenta[k] = A.filter(FIL[k]).length; });
    const l = A.filter(FIL[S.filtro]).map(f => ({ f, t: tocaA(f) }));
    const citaHoy = x => x.f.estado === "CITA" && x.f.fecha === hoy();
    l.sort((a, b) => (b.f.dudoso - a.f.dudoso) || (citaHoy(b) - citaHoy(a)) || (citaHoy(a) && citaHoy(b) ? a.f.hora.localeCompare(b.f.hora) : 0) || (b.t.nivel - a.t.nivel) || (a.f.fecha || a.f.entrega || "9").localeCompare(b.f.fecha || b.f.entrega || "9") || a.f.movido.localeCompare(b.f.movido));
    l.forEach(x => { const k = x.f.dudoso ? "TIENDA" : x.t.bloque; (v[k] = v[k] || []).push(x.f); });
    const bloque = (k, t, plegado) => v[k] && v[k].length ? plegado ? `<details class="bloque"${S.luego ? " open" : ""} id="luego"><summary>${t} <span class="num">${v[k].length}</span></summary>${lista(v[k])}</details>` : `<section class="bloque"><h2>${t} <span class="num">${v[k].length}</span></h2>${lista(v[k])}</section>` : "";
    let cab = "";
    if (S.filtro === "cobros") {
      const X = todas(), s = n => X.reduce((a, f) => a + (R.dias(f.movido, hoy()) >= n ? R.debe(f) : 0), 0), per = X.filter(f => f.perdido);
      cab = `<dl class="cuentas num"><div><dt>Os deben</dt><dd>${R.euros(s(0))}</dd></div><div><dt>Más de 30 días</dt><dd>${R.euros(s(30))}</dd></div><div><dt>Más de 90 días</dt><dd>${R.euros(s(90))}</dd></div><div><dt>A favor de clientes</dt><dd>${R.euros(X.reduce((a, f) => a + R.favor(f), 0))}</dd></div></dl>`;
      v.PERDIDO = per;
    }
    const cuerpo = bloque("TIENDA", "Por hacer") + bloque("CLIENTE", "Esperando al cliente") + bloque("PROVEEDOR", "Esperando al proveedor") + bloque("LUEGO", "Más adelante", true) + (v.PERDIDO && v.PERDIDO.length ? `<section class="bloque"><h2>Dados por perdidos <span class="num">${v.PERDIDO.length}</span></h2>${lista(v.PERDIDO)}</section>` : "");
    $("#resto").innerHTML = `<div class="filtros" role="group" aria-label="Qué se ve">${[["todo", "Todo"], ["mio", "Lo mío"], ["taller", "Taller"], ["cobros", "Cobros"], ["pedidos", "Pedidos y reservas"], ["presu", "Presupuestos"]].map(([k, n]) => `<button type="button" data-fil="${k}" aria-pressed="${k === S.filtro}">${n}<span class="num">${cuenta[k]}</span></button>`).join("")}</div>${cab}${cuerpo || `<p class="nada">No hay nada pendiente aquí.</p>`}`;
  }

  // ---------- Apuntar paso a paso ----------
  const COSAS = {
    rep: ["TALLER", "", "Dejan una bici para reparar", "¿Qué hay que hacerle?"], cita: ["TALLER", "CITA", "Quieren cita de taller", "¿Qué hay que hacerle?"],
    debe: ["VENTA", "ENTREGADA", "Se lleva algo sin pagar", "¿Qué se lleva?"], reserva: ["VENTA", "", "Guardar algo para un cliente", "¿Qué le guardáis?"],
    pedido: ["PEDIDO", "", "Hay que pedir algo", "¿Qué hay que pedir?"], presu: ["PRESUPUESTO", "", "Pide un presupuesto", "¿De qué?"],
    garantia: ["GARANTIA", "", "Una garantía", "¿Qué le pasa?"], favor: ["A_FAVOR", "", "Le debemos dinero", "¿Por qué?"], tarea: ["TAREA", "", "Recordar algo", "¿Qué hay que recordar?"]
  };
  function nuevo(cliente) {
    dialogo(`<h2>¿Qué ha pasado?</h2><ul class="cosas">${Object.keys(COSAS).map(k => `<li><button type="button" data-r="${k}">${ico(COSAS[k][0])}${COSAS[k][2]}</button></li>`).join("")}</ul><div class="pie">${cliente ? "" : `<button type="button" class="b t" data-r="linea">${S.linea ? "Quitar la casilla rápida" : "Prefiero escribirlo en una línea"}</button>`}<button type="button" class="b t" data-r="no">Cancelar</button></div>`, k => {
      if (k === "linea") { S.linea = !S.linea; P.almacen.set("tiendaLinea", S.linea); $("#lista").dataset.tab = ""; location.hash = "#hoy"; pintaTodo(); if (S.linea) setTimeout(() => $("#frase").focus(), 0); return; }
      setTimeout(() => formulario(k, { cliente }), 0);
    });
  }
  const proximos = n => { const l = []; for (let i = 0; i < 60 && l.length < n; i++) { const k = R.sumar(hoy(), i); if (R.horasDia(R.agendaDe(D.st), k).length) l.push(k); } return l; };
  const pasada = (k, h) => k === hoy() && h < new Date().toTimeString().slice(0, 5);
  const libresDe = k => R.huecosDia(D.st, k).filter(x => x.libres > 0 && !pasada(k, x.hora));
  const diaLargo = k => k === hoy() ? "Hoy" : k === R.sumar(hoy(), 1) ? "Mañana" : new Date(k + "T12:00:00").toLocaleDateString("es-ES", { weekday: "long", day: "numeric", month: "short" }).replace(/^./, x => x.toUpperCase());
  // Recepción de una bici: solo hace falta decir quién y qué; lo demás ayuda y va en el resguardo.
  const TRABAJOS = ["Revisión completa", "Pinchazo", "Frenos", "Cambio", "Cadena y piñones", "Centrar rueda", "Suspensión", "Ruido"], DEJA = ["Batería", "Cargador", "Llave", "Luces", "Ciclocomputador", "Candado", "Alforjas"];
  const suma = (i, x) => { const l = i.value.split(",").map(y => y.trim()).filter(Boolean), n = l.findIndex(y => R.normal(y) === R.normal(x)); if (n < 0) l.push(x); else l.splice(n, 1); i.value = l.join(", "); };
  const prometidas = k => todas().filter(f => f.tipo === "TALLER" && f.entrega === k && EN_TALLER.includes(f.estado)).length;
  function recepcionHtml(g) {
    const dias = proximos(6), e = (g && g.entrega) || "";
    return `<fieldset class="para"><legend>¿Para cuándo?</legend><div class="fichitas">${dias.map(x => { const n = prometidas(x); return `<button type="button" data-r="e-${x}" aria-pressed="${x === e}"><b>${x === hoy() ? "Hoy" : x === R.sumar(hoy(), 1) ? "Mañana" : new Date(x + "T12:00:00").toLocaleDateString("es-ES", { weekday: "short", day: "numeric" }).replace(/^./, y => y.toUpperCase())}</b><span>${n ? plural(n, "bici", "bicis") : "Ninguna"}</span></button>`; }).join("")}</div>
      <div class="dl"><label>Otro día<input type="date" data-n="entrega" min="${hoy()}" value="${esc(e)}"></label><label>Hora (si se ha dicho)<input type="time" data-n="entregaHora" value="${esc((g && g.entregaHora) || "")}"></label></div></fieldset>
      <div class="dl"><label>Precio aproximado<input data-n="importe" class="num" inputmode="decimal" autocomplete="off" placeholder="0" value="${g ? enCaja(g.importe) : ""}"></label><label>Llamar si pasa de<input data-n="maximo" class="num" inputmode="decimal" autocomplete="off" placeholder="Sin límite" value="${g ? enCaja(g.maximo) : ""}"></label></div>
      <label>Qué deja con la bici<input data-n="deja" autocomplete="off" value="${esc((g && g.deja) || "")}"></label><div class="fichitas chicas">${DEJA.map(x => `<button type="button" data-r="d-${x}">${x}</button>`).join("")}</div>
      <label>Cómo llega: golpes, arañazos, algo roto<input data-n="llega" autocomplete="off" value="${esc((g && g.llega) || "")}"></label>
      <div class="dl"><label>Número de serie<input data-n="serie" autocomplete="off" value="${esc((g && g.serie) || "")}"></label><label>Quién la repara<select data-n="resp"><option value="">Según el reparto</option>${D.equipo.map(x => `<option ${g && g.resp === x ? "selected" : ""}>${esc(x)}</option>`).join("")}</select></label></div>`;
  }
  function formulario(k, pre) {
    // g: una cita que ya ha llegado. Se completa la misma ficha en vez de crear otra.
    const g = pre && pre.ficha, rec = k === "rep";
    const [tipo, estado, titulo, pregunta] = COSAS[k], F = { cli: (g ? g.cliente : pre && pre.cliente) || "", nuevo: false }, tarea = tipo === "TAREA", cita = estado === "CITA";
    const dias = cita ? proximos(20).filter(x => libresDe(x).length || (pre && pre.dia === x)) : [], opHoras = x => { const l = libresDe(x).map(h => h.hora); if (pre && pre.dia === x && pre.hora && !l.includes(pre.hora)) l.push(pre.hora); return l.sort().map(h => `<option ${pre && pre.hora === h ? "selected" : ""}>${h}</option>`).join(""); }, d0 = (pre && pre.dia) || dias[0] || hoy();
    const d = dialogo(`<h2>${g ? "Ha llegado la bici" : titulo}</h2><div class="cli-z"></div>
      <label>${pregunta}<textarea rows="2" data-n="texto">${esc(g ? g.texto : "")}</textarea></label>${rec ? `<div class="fichitas chicas">${TRABAJOS.map(x => `<button type="button" data-r="t-${x}">${x}</button>`).join("")}</div>` : ""}
      ${tipo === "TALLER" || tipo === "GARANTIA" ? `<label>${rec ? "Bici" : "Bici (si quieres)"}<input data-n="bici" autocomplete="off" placeholder="Marca, modelo y color" list="susbicis" value="${esc(g ? g.bici : "")}"></label><datalist id="susbicis"></datalist>` : ""}
      ${rec ? recepcionHtml(g) : cita ? `<div class="dl"><label>Día<select data-n="dia">${dias.map(x => `<option value="${x}" ${x === d0 ? "selected" : ""}>${diaLargo(x)}</option>`).join("")}</select></label><label>Hora<select data-n="hora">${opHoras(d0)}</select></label></div>` : tarea ? "" : `<label>${k === "debe" ? "¿Cuánto debe?" : k === "favor" ? "¿Cuánto le debéis?" : "Importe (si se sabe)"}<input data-n="importe" class="num" inputmode="decimal" autocomplete="off" placeholder="0"></label>`}
      <div class="pie"><button type="button" class="b t" data-r="atras">${g ? "Cancelar" : "Volver"}</button><button type="button" class="b" data-r="si">Guardar</button></div>`, a => {
      if (a === "atras") { setTimeout(() => g || (pre && pre.dia) ? null : nuevo(pre && pre.cliente), 0); return; }
      if (a === "otro") { F.cli = ""; F.nuevo = false; pintaCli(""); return false; }
      if (/^c-/.test(a)) { F.cli = a.slice(2); pintaCli(); d.querySelector("[data-n=texto]").focus(); return false; }
      if (a === "alta") { F.nuevo = true; pintaCli(q("nom").value.trim()); (q("tel") || q("nom")).focus(); return false; }
      if (/^e-/.test(a)) { q("entrega").value = q("entrega").value === a.slice(2) ? "" : a.slice(2); marca(); return false; }
      if (/^t-/.test(a)) { suma(q("texto"), a.slice(2)); return false; }
      if (/^d-/.test(a)) { suma(q("deja"), a.slice(2)); return false; }
      if (a === "si") return guarda();
    });
    const q = n => d.querySelector(`[data-n=${n}]`), marca = () => d.querySelectorAll("[data-r^='e-']").forEach(b => b.setAttribute("aria-pressed", b.dataset.r.slice(2) === q("entrega").value));
    d.classList.toggle("larga", rec); if (rec) q("entrega").onchange = marca;
    function sugiere() {
      const v = q("nom").value.trim(), ul = d.querySelector(".cli-z .quienes"); if (!ul) return;
      ul.innerHTML = v.length < 2 ? "" : L.buscar(clientes(), v, 5).map(c => `<li><button type="button" data-r="c-${esc(c.id)}"><b>${nomA(c)}</b><span class="num">${esc(c.tel)}</span></button></li>`).join("") + `<li><button type="button" data-r="alta">Es nuevo: ${esc(v)}</button></li>`;
    }
    function pintaCli(v) {
      const z = d.querySelector(".cli-z"), c = F.cli && cli(F.cli), a = c && saldo(c.id);
      z.innerHTML = c ? `<div class="elegido"><span><b>${nomA(c)}</b><br><span class="sub num">${esc(c.tel || "Sin teléfono")}${a.debe ? ` · <span class="debe">debe ${R.euros(a.debe)}</span>` : a.favor ? ` · <span class="favor">${R.euros(a.favor)} a favor</span>` : ""}</span></span><button type="button" class="b t" data-r="otro">Cambiar</button></div>`
        : `<label>${tarea ? "Cliente (si es de alguno)" : "¿Quién es? Nombre, apodo o teléfono"}<input data-n="nom" autocomplete="off" value="${esc(v || "")}"></label>${F.nuevo ? `<label>Teléfono del cliente nuevo<input data-n="tel" type="tel" autocomplete="off"></label>` : `<ul class="quienes"></ul>`}`;
      if (!c && !F.nuevo) q("nom").oninput = sugiere;
      const bs = d.querySelector("#susbicis"); if (bs) bs.innerHTML = c ? [...new Set(deCli(c.id).map(x => x.bici).filter(Boolean))].map(b => `<option value="${esc(b)}">`).join("") : "";
    }
    function guarda() {
      const texto = q("texto").value.trim(), nom0 = q("nom") ? q("nom").value.trim() : "";
      if (!F.cli && !F.nuevo && nom0) { di("Elige al cliente en la lista, o pulsa «Es nuevo»."); sugiere(); return false; }
      if (!F.cli && !nom0 && !tarea && !(g && g.clienteTexto)) { di("Falta decir quién es."); q("nom").focus(); return false; }
      if (!texto) { di("Falta: " + pregunta.toLowerCase()); q("texto").focus(); return false; }
      const imp = q("importe") ? cent(q("importe").value) : 0;
      if (imp === null) { di("El importe no se entiende. Escríbelo como 45 o 45,50."); return false; }
      const maximo = rec ? cent(q("maximo").value) : 0; if (maximo === null) { di("El importe máximo no se entiende. Escríbelo como 45 o 45,50."); return false; }
      const mas = rec ? { entrega: q("entrega").value, entregaHora: q("entrega").value ? q("entregaHora").value : "", maximo, deja: q("deja").value.trim(), llega: q("llega").value.trim(), serie: q("serie").value.trim(), resp: q("resp").value } : {};
      if (rec && q("entregaHora").value && !mas.entrega) { di("Has puesto la hora de entrega. Falta el día."); return false; }
      if ((k === "debe" || k === "favor") && !imp) { di("Pon el importe."); q("importe").focus(); return false; }
      if (cita && !q("hora").value) { di("Ese día no quedan horas. Elige otro."); return false; }
      if (!F.cli && nom0) { const tn = q("tel").value, solo = /^[\d\s+.-]{9,}$/.test(nom0); const id = D.id("c"); if (!haz({ op: "cliente", id, campos: solo ? { n: "Sin nombre", tel: nom0 } : { n: nom0, tel: tn } })) return false; F.cli = id; }
      if (g) {
        const v = Object.assign({ texto, cliente: F.cli, bici: q("bici").value.trim(), importe: imp }, mas), cc = {}; Object.keys(v).forEach(n => { if ((v[n] || "") !== (g[n] || "")) cc[n] = v[n]; });
        const era = { fecha: g.fecha, estado: g.estado }; if (!haz({ op: "estado", ficha: g.id, estado: "ENTRADA" })) return false;
        if (Object.keys(cc).length) haz({ op: "campos", ficha: g.id, campos: cc });
        di("Bici recibida", () => haz({ op: "estado", ficha: g.id, estado: era.estado, fecha: era.fecha, motivo: "Deshecho" })); abre(g.id); return;
      }
      const id = D.id("f"), x = haz({ op: "crear", id, datos: Object.assign({ tipo, estado: estado || undefined, texto, cliente: F.cli, bici: q("bici") ? q("bici").value : "", importe: imp, fecha: cita ? q("dia").value : "", hora: cita ? q("hora").value : "" }, mas) });
      if (!x) return false;
      const lleva = R.quienes(D.st.fichas[id], D.st).join(" o ");
      if (!x.aviso) di("Guardado" + (lleva ? ". Lo lleva " + lleva : ""), () => haz({ op: "anular", ficha: id, motivo: "Deshecho al momento" }));
      if (rec) abre(id);
      if (cita) { S.dia = q("dia").value; if (S.tab === "agenda") pintaTodo(); }
    }
    if (cita) q("dia").onchange = () => { q("hora").innerHTML = opHoras(q("dia").value); };
    pintaCli(""); (q("nom") || q("texto")).focus();
  }

  // ---------- Agenda ----------
  function pintaAgenda() {
    const ds = proximos(12); if (!ds.includes(S.dia)) S.dia = ds[0] || hoy();
    const k = S.dia, H = R.huecosDia(D.st, k), con = !!D.st.ajustes.agenda, b = (D.st.ajustes.bloqueos || {})[k] || {}, man = H.filter(x => !x.fuera && x.hora < "14:00").map(x => x.hora), tar = H.filter(x => !x.fuera && x.hora >= "14:00").map(x => x.hora), cerr = l => l.length && l.every(h => b[h]);
    const tramo = (l, n) => l.length && !b["*"] ? `<button type="button" class="b s" data-${cerr(l) ? "abrir" : "cierra"}="${l.join(" ")}">${cerr(l) ? "Abrir" : "Cerrar"} la ${n}</button>` : "";
    $("#resto").innerHTML = `<div class="dias" role="group" aria-label="Día">${ds.map(x => { const n = libresDe(x).reduce((a, h) => a + h.libres, 0); return `<button type="button" data-dia="${x}" aria-pressed="${x === k}"><b>${diaLargo(x)}</b><span>${n ? plural(n, "hueco", "huecos") : "Completo"}</span></button>`; }).join("")}</div>
      <p class="sub" style="margin:14px 0 0">${con ? "Lo que se llena o se cierra aquí deja de ofrecerse en la web." : "La web de citas todavía no está conectada."}</p>
      <div class="linea">${tramo(man, "mañana")}${tramo(tar, "tarde")}<button type="button" class="b s" data-${b["*"] ? "abrir" : "cierra"}="*">${b["*"] ? "Abrir el día" : "Cerrar el día entero"}</button></div>
      <ul class="huecos">${H.filter(x => x.citas.length || !pasada(k, x.hora)).map(x => `<li class="${x.cerrado ? "cerrado" : ""}"><span class="hora num">${x.hora || "Sin hora"}</span><div class="qs">${x.citas.map(f => `<button type="button" data-f="${esc(f.id)}"><b>${nomA(cli(f.cliente)) || esc(f.clienteTexto || "Sin cliente")}</b><span>${esc(f.texto)}${R.deWeb(f) ? " · pedida en la web" : ""}</span></button>`).join("")}${x.cerrado ? `<span class="sub">${x.cerrado === "Cerrado" ? "Cerrado" : "Cerrado: " + esc(x.cerrado)}</span>` : x.fuera ? `<span class="sub">Fuera del horario</span>` : pasada(k, x.hora) ? "" : x.libres ? `<span class="sub">${x.citas.length ? "Cabe " + plural(x.libres, "bici más", "bicis más") : "Libre"}</span>` : `<span class="sub">Completo</span>`}</div>
        <span class="bs">${x.libres && !pasada(k, x.hora) ? `<button type="button" class="b s" data-citar="${x.hora}">Dar cita</button>` : ""}${x.fuera || b["*"] || pasada(k, x.hora) ? "" : `<button type="button" class="b t" data-${x.cerrado ? "abrir" : "cierra"}="${x.hora}">${x.cerrado ? "Abrir" : "Cerrar"}</button>`}</span></li>`).join("") || `<li class="nada">${H.length ? "Hoy ya no quedan horas." : "Ese día está cerrado."}</li>`}</ul>`;
  }
  function cierra(horas, quitar) { const dia = S.dia, h = horas.split(" "), o = { op: "bloqueo", dia, horas: h }; if (haz(quitar ? Object.assign({ quitar: true }, o) : o)) di((quitar ? "Abierto: " : "Cerrado: ") + (horas === "*" ? diaLargo(dia).toLowerCase() : h.length > 1 ? h[0] + " a " + h[h.length - 1] : h[0]), () => haz(quitar ? o : Object.assign({ quitar: true }, o))); }

  // ---------- Guía ----------
  const GUIA = [
    ["#hoy", ".grande", "Empieza siempre por aquí", "Llega un cliente o suena el teléfono: pulsa Apuntar, elige qué ha pasado y rellena dos o tres casillas."],
    ["#hoy", ".fila", "Cada línea es algo pendiente", "Dice de quién es, qué es, cuánto dinero hay por medio y quién lo lleva."],
    ["#hoy", ".fila .b", "El botón hace lo siguiente que toca", "Avisar, cobrar, entregar… Púlsalo cuando esté hecho. Si te equivocas, abajo sale «Deshacer»."],
    ["#hoy", ".filtros", "Para ver solo una parte", "«Lo mío» enseña lo que te toca a ti. En «Cobros» está quién debe y cuánto."],
    ["#agenda", ".dias", "Las citas de taller", "Elige el día, da una cita en una hora libre o cierra las horas que no podáis atender."],
    ["#clientes", ".busca", "Todos los clientes", "Busca por nombre, apodo o teléfono y verás qué tiene abierto, qué debe y qué ha comprado."],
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
      ${x.tipo === "TAREA" || x.tipo === "A_FAVOR" ? "" : `<select data-e="estado" aria-label="En qué punto está">${R.TIPOS[x.tipo].pasos.map(p => `<option value="${p[0]}" ${p[0] === (x.estado || R.TIPOS[x.tipo].inicio) ? "selected" : ""}>${p[0] === "ENTREGADA" && x.importe ? "Debe" : p[1]}</option>`).join("")}</select>`}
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
    if (!idc && (x.candidatos.length || x.nuevo) && !x.cliNuevo && !x.sin && (x.tipo !== "TAREA" || x.candidatos.length)) { di("Elige de quién es, o créalo como cliente nuevo."); const b = $(".quienes button"); if (b) b.focus(); return; }
    if (!idc && x.cliNuevo) { idc = D.id("c"); if (!haz({ op: "cliente", id: idc, campos: { n: x.nuevo, tel: x.tel } })) return; }
    const id = D.id("f"), r = haz({ op: "crear", id, datos: { tipo: x.tipo, estado: x.estado || undefined, texto: L.texto(x, idc ? cli(idc) : null), cliente: idc || "", clienteTexto: idc ? "" : x.nuevo, importe: x.importe || 0, fecha: x.fecha, hora: x.hora, resp: x.resp } });
    if (!r) return;
    S.q = ""; S.cambios = {}; $("#frase").value = ""; pintaEntendido(); pintaTodo(); $("#frase").focus();
    di("Guardado en " + R.TIPOS[x.tipo].nombre.toLowerCase(), () => haz({ op: "anular", ficha: id, motivo: "Deshecho al momento" }));
  }

  // ---------- Clientes ----------
  function pintaClientes() {
    const l = S.cq.trim() ? L.buscar(clientes(), S.cq, 60) : clientes().sort((a, b) => String(b.act).localeCompare(String(a.act))).slice(0, 60);
    $("#resto").innerHTML = (S.cq.trim() ? "" : `<p class="sub" style="margin:18px 8px 6px">${plural(clientes().length, "cliente", "clientes")}. Primero, los que habéis tocado hace menos.</p>`) + (l.map(c => { const s = saldo(c.id), ab = deCli(c.id).filter(f => !R.cerrada(f)).length; return `<button type="button" class="per${S.cliente === c.id ? " aqui" : ""}" data-c="${esc(c.id)}"><span><b>${nomA(c)}</b><br><span class="sub num">${esc(c.tel || "Sin teléfono")}</span></span><span class="der num">${s.debe ? `<span class="debe">Debe ${R.euros(s.debe)}</span>` : s.favor ? `<span class="favor">${R.euros(s.favor)} a favor</span>` : ""}${ab ? `<br><span class="sub">${plural(ab, "abierta", "abiertas")}</span>` : ""}</span></button>`; }).join("") || `<p class="nada">Nadie con ese nombre, apodo o teléfono.</p>`) + (S.cq.trim() ? `<p style="margin-top:14px"><button type="button" class="b s" data-a="nuevoCli">Crear «${esc(S.cq.trim())}»</button></p>` : "");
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
    const k = hoy(), M = Object.values(D.st.movs).filter(m => R.dia(m.fecha) === k && !(D.st.fichas[m.ficha] && D.st.fichas[m.ficha].tipo === "A_FAVOR")), X = todas(), medio = {};
    M.forEach(m => { medio[m.medio] = (medio[m.medio] || 0) + m.cent; });
    const bicis = X.filter(f => f.tipo === "TALLER" && ["ENTRADA", "EN_MARCHA", "ESPERA_PIEZA", "LISTA"].includes(f.estado)), citas = X.filter(f => f.estado === "CITA").sort((a, b) => (a.fecha + a.hora).localeCompare(b.fecha + b.hora));
    const pas = ["ENTRADA", "EN_MARCHA", "ESPERA_PIEZA", "LISTA"].map(e => [R.nombrePaso("TALLER", e), bicis.filter(f => f.estado === e).length]).filter(x => x[1]);
    return `<h1>${new Date().toLocaleDateString("es-ES", { weekday: "long", day: "numeric", month: "long" }).replace(/^./, x => x.toUpperCase())}</h1>
      <div class="sec"><h2>Cobrado hoy</h2>${R.MEDIOS.filter(m => medio[m[0]]).map(m => `<div class="din num"><span>${m[1]}</span><span>${R.euros(medio[m[0]])}</span></div>`).join("")}<div class="din total num"><span>Total</span><span>${R.euros(M.reduce((a, m) => a + m.cent, 0))}</span></div></div>
      <div class="sec"><h2>Bicis en el taller: ${bicis.length}</h2>${pas.map(x => `<div class="din num"><span>${x[0]}</span><span>${x[1]}</span></div>`).join("")}</div>
      ${bicis.some(f => f.entrega && f.estado !== "LISTA") ? `<div class="sec"><h2>Prometidas</h2>${bicis.filter(f => f.entrega && f.estado !== "LISTA").sort((a, b) => (a.entrega + a.entregaHora).localeCompare(b.entrega + b.entregaHora)).slice(0, 8).map(f => `<div class="din"><button type="button" class="enl" data-f="${esc(f.id)}">${esc(nom(cli(f.cliente)) || f.clienteTexto || f.texto)}</button><span class="num ${f.entrega < hoy() ? "n2" : ""}">${esc(fecha(f.entrega, f.entregaHora))}</span></div>`).join("")}</div>` : ""}
      <div class="sec"><h2>Próximas citas</h2>${citas.length ? citas.slice(0, 6).map(f => `<div class="din"><button type="button" class="enl" data-f="${esc(f.id)}">${esc(nom(cli(f.cliente)) || f.clienteTexto || f.texto)}</button><span class="num">${esc(fecha(f.fecha, f.hora))}</span></div>`).join("") : `<p class="sub">No hay citas apuntadas.</p>`}</div>`;
  }
  const NH = { CREAR: "Creada", ESTADO: "", COBRO: "Cobro", DEVOLUCION: "Devolución", ANULACION: "Cobro anulado", AVISO: "Aviso preparado por WhatsApp", AVISO_NO: "Aviso deshecho", PERDIDO: "Dado por perdido", PERDIDO_NO: "Vuelve a estar pendiente", FIRMA: "Firma del cliente", UNIR: "Contacto unido", TIPO: "", REVISADO: "Cobro revisado", TARDE: "Un cambio llegó tarde y no se aplicó", CLIENTE_NUEVO: "Cliente creado" };
  const NC = { TEXTO: "Texto", CLIENTE: "Cliente", CLIENTETEXTO: "Cliente", BICI: "Bici", IMPORTE: "Importe", FECHA: "Fecha", HORA: "Hora", RESP: "Lo lleva", PROVEEDOR: "Proveedor", ENTREGA: "Prometida para el", ENTREGAHORA: "Hora de entrega", MAXIMO: "Llamar si pasa de", DEJA: "Deja con la bici", LLEGA: "Cómo llega", SERIE: "Número de serie", N: "Nombre", AP: "Apodo", TEL: "Teléfono", TEL2: "Otro teléfono", MAIL: "Correo", NOTAS: "Notas" };
  function histHtml(h) {
    return h.slice().sort((a, b) => b.fecha.localeCompare(a.fecha)).map(x => {
      const m = /^(?:CAMPO|CLIENTE)_(.+)$/.exec(x.accion); let t;
      if (x.accion === "NOTA") return `<li><div class="nota">${esc(x.texto)}</div><small>${esc(x.por)}, ${fecha(x.fecha, 1)}</small></li>`;
      if (m && NC[m[1]]) { const v = s => m[1] === "IMPORTE" || m[1] === "MAXIMO" ? R.euros(+s) : m[1] === "CLIENTE" ? nomT(cli(s)) : m[1] === "FECHA" || m[1] === "ENTREGA" ? fecha(s) : s; t = `${NC[m[1]]}: ${esc(v(x.despues) || "sin poner")}${x.antes && x.antes !== "0" ? ` (antes, ${esc(v(x.antes))})` : ""}`; }
      else if (x.accion === "ESTADO" || x.accion === "TIPO") t = `${esc(x.despues)}${x.texto ? ". " + esc(x.texto) : ""}`;
      else { const md = R.MEDIOS.find(y => x.texto && x.texto.split(" · ")[0] === y[0]); t = [NH[x.accion] || x.accion, /COBRO|DEVOL|ANULACION|FIRMA|PERDIDO$/.test(x.accion) ? x.despues : "", md ? md[1].toLowerCase() : x.accion === "PERDIDO" ? x.texto : ""].filter(Boolean).map(esc).join(", "); }
      return `<li>${t}<small>${esc(x.por)}, ${fecha(x.fecha, 1)}</small></li>`;
    }).join("");
  }
  function historial(clave, filtro) {
    const locales = D.st.hist.filter(filtro), v = S.viejas[clave];
    if (!D.DEMO && (!v || v.rev !== D.rev)) { const rev = D.rev, antes = v; S.viejas[clave] = { rev, hist: v ? v.hist : [] }; const [a, b] = clave.split("|"); D.historial(a, b).then(r => { S.viejas[clave] = { rev, hist: r.hist }; if ((S.ficha || "|" + S.cliente) === clave || S.ficha + "|" === clave) pintaSiQuieto(); }).catch(() => { S.viejas[clave] = { rev, hist: antes ? antes.hist : [] }; }); }
    const ids = {}; return (v ? v.hist : []).concat(locales).filter(h => { const k = h.opId + h.accion + h.despues; if (ids[k]) return false; ids[k] = 1; return true; });
  }
  const contacto = c => { const t = R.telefono(c && c.tel); return c && t ? (D.DEMO ? `<button type="button" class="b s" data-a="demoTel">Llamar</button>` : `<a class="b s" href="tel:${t.length === 9 ? "+34" + t : t}">Llamar</a>`) : ""; };
  function fichaHtml(f) {
    const c = cli(f.cliente), t = tocaA(f), T = R.TIPOS[f.tipo], d = R.debe(f), i = T.pasos.findIndex(p => p[0] === f.estado), an = f.estado === "ANULADA", mv = Object.values(D.st.movs).filter(m => m.ficha === f.id).sort((a, b) => a.fecha.localeCompare(b.fecha));
    const h = historial(f.id + "|", x => x.ficha === f.id), favor = f.tipo === "A_FAVOR";
    return cab(T.nombre + (an ? ", anulada" : ""), f.tipo) + `
      <h1>${c ? `<button type="button" class="enl" data-c="${esc(c.id)}">${nomA(c)}</button>` : f.clienteTexto ? esc(f.clienteTexto) : "Sin cliente"}</h1>
      <p class="sub num" style="margin:2px 0 0">${c ? esc(c.tel || "Sin teléfono") : ""}${f.bici ? (c ? " · " : "") + esc(f.bici) : ""}</p>
      <textarea class="campo-t" data-campo="texto" rows="1" aria-label="Qué hay que hacer">${esc(f.texto)}</textarea>
      ${an || favor ? "" : `<ol class="pasos">${T.pasos.filter(p => p[0] !== "CITA" || f.estado === "CITA").map(p => { const j = T.pasos.indexOf(p); return `<li><button type="button" data-paso="${p[0]}" class="${j < i && p[0] !== "ESPERA_PIEZA" ? "ya" : ""}" ${j === i ? 'aria-current="step"' : ""}>${p[1]}</button></li>`; }).join("")}</ol>`}
      ${f.dudoso ? `<p class="motivo n2">Mira los cobros: puede haber uno repetido o de más. <button type="button" class="enl" data-a="revisado">Está bien</button></p>` : t.motivo ? `<p class="motivo n${t.nivel}">${esc(t.motivo)}${/cita|era para|es para|revisión/i.test(t.motivo) || !R.dias(f.movido, hoy()) ? "" : ", " + cuando(f.movido)}.</p>` : ""}
      ${f.entrega && EN_TALLER.includes(f.estado) && !/^E(s|ra) para/.test(t.motivo) ? `<p class="motivo">Prometida para el ${esc(fechaLarga(f.entrega) + (f.entregaHora ? ", a las " + f.entregaHora : ""))}.</p>` : ""}
      ${f.maximo && f.importe > f.maximo && !R.cerrada(f) ? `<p class="motivo n2">Pasa de los ${R.euros(f.maximo)} que dijo. Llámale antes de seguir.</p>` : ""}
      <div class="hacer">${an ? `<button type="button" class="b s" data-a="recuperar">Recuperar</button>` : t.boton ? `<button type="button" class="b" data-hacer="${esc(f.id)}">${t.boton}</button>` : ""}${!an && t.accion !== "avisar" && t.accion !== "recordar" ? `<button type="button" class="b s" data-a="whatsapp">WhatsApp</button>` : t.accion === "recordar" && d ? `<button type="button" class="b s" data-a="cobrar">Cobrar</button>` : !an && T.fin === "ENTREGADA" && f.estado !== "ENTREGADA" ? `<button type="button" class="b s" data-a="entregar">Entregar</button>` : !an && f.tipo === "PRESUPUESTO" ? `<button type="button" class="b s" data-a="aceptar">Aceptado</button>` : !an && f.tipo === "REVISION" ? `<button type="button" class="b s" data-paso="HECHA">Hecha</button>` : ""}${contacto(c)}</div>
      ${f.tipo === "TAREA" ? "" : `<div class="sec"><h2>${favor ? "Saldo a favor" : "Dinero"}</h2><div class="din num" style="align-items:center"><span>${f.tipo === "PRESUPUESTO" ? "Presupuesto" : "Importe"}</span><input data-campo="importe" inputmode="decimal" value="${enCaja(f.importe)}" placeholder="0" aria-label="Importe en euros" style="width:110px;height:40px;text-align:right;border:1px solid #cfcad9;border-radius:8px;padding:0 10px;background:#fff"></div>
      ${mv.map(m => { const md = R.MEDIOS.find(x => x[0] === m.medio); return `<div class="din num"${m.anulado || m.anula ? ' style="color:var(--gris);text-decoration:line-through"' : ""}><span>${m.cent < 0 && !m.anula ? "Devuelto" : favor ? "Usado" : "Cobrado"}${md ? " en " + md[1].toLowerCase() : ""}, ${fecha(m.fecha)}${m.anulado || m.anula ? "" : ` <button type="button" class="enl" data-anulamov="${esc(m.id)}">Quitar</button>`}</span><span>${R.euros(m.cent)}</span></div>`; }).join("")}
      ${f.importe || f.cobrado ? `<div class="din total num"><span>${favor ? "Le queda" : R.resto(f) < 0 ? "Ha pagado de más" : d ? "Debe" : "Queda por pagar"}</span><span class="${d ? "debe" : ""}">${R.euros(Math.abs(R.resto(f)))}</span></div>` : ""}
      <div class="linea">${!an && !favor && R.resto(f) > 0 && f.tipo !== "PRESUPUESTO" ? `<button type="button" class="b s" data-a="cobrar">${R.entregada(f) ? "Apuntar un pago" : "Apuntar una señal"}</button>` : ""}${d ? `<button type="button" class="b t" data-a="perdido">Dar por perdido</button>` : f.perdido ? `<span class="sub">Dado por perdido: ${esc(f.perdido)}</span><button type="button" class="b t" data-a="noPerdido">Volver a reclamar</button>` : ""}</div></div>`}
      <div class="sec"><h2>Datos</h2><div class="dl"><label>Bici<input data-campo="bici" value="${esc(f.bici)}" list="bicis"></label>${f.tipo === "TALLER" && f.estado !== "CITA" ? `<label>Prometida para el<input type="date" data-campo="entrega" value="${esc(f.entrega || "")}"></label><label>Hora de entrega<input type="time" data-campo="entregaHora" value="${esc(f.entregaHora || "")}"></label><label>Llamar si pasa de<input data-campo="maximo" class="num" inputmode="decimal" placeholder="Sin límite" value="${enCaja(f.maximo)}"></label><label>Número de serie<input data-campo="serie" value="${esc(f.serie || "")}"></label><label>Qué deja con la bici<input data-campo="deja" value="${esc(f.deja || "")}"></label><label>Cómo llega<input data-campo="llega" value="${esc(f.llega || "")}"></label>` : ""}${f.tipo !== "TALLER" || f.estado === "CITA" || f.fecha ? `<label>${f.estado === "CITA" ? "Día" : "Dejarlo para el"}<input type="date" data-campo="fecha" value="${esc(f.fecha)}"></label>` : ""}${f.estado === "CITA" || (f.hora && f.tipo !== "TALLER") ? `<label>Hora<input type="time" data-campo="hora" value="${esc(f.hora)}"></label>` : ""}${f.tipo === "PEDIDO" || f.tipo === "GARANTIA" || f.estado === "ESPERA_PIEZA" ? `<label>Proveedor<input data-campo="proveedor" value="${esc(f.proveedor)}"></label>` : ""}<label>Lo lleva<select data-campo="resp"><option value="">${f.resp ? "Según el reparto" : esc(R.quienes(f, D.st).join(" o ")) || "Cualquiera"}</option>${D.equipo.map(e => `<option ${e === f.resp ? "selected" : ""}>${esc(e)}</option>`).join("")}</select></label></div>
      <datalist id="bicis">${c ? [...new Set(deCli(c.id).map(x => x.bici).filter(Boolean))].map(b => `<option value="${esc(b)}">`).join("") : ""}</datalist>
      <div class="linea"><button type="button" class="b t" data-a="cambiarCli">${c ? "Cambiar de cliente" : "Poner cliente"}</button>${f.tipo === "TALLER" && !an ? `<button type="button" class="b t" data-a="resguardo">Imprimir resguardo</button>` : ""}${f.tipo === "TALLER" && !an && !(f.firmas && f.firmas[momento(f)]) ? `<button type="button" class="b t" data-a="firma">Firma del cliente (opcional)</button>` : ""}<button type="button" class="b t" data-a="tipo">Cambiar de tipo</button>${an || d ? "" : `<button type="button" class="b t" data-a="anular">Anular ficha</button>`}</div>${firmasHtml(f)}</div>
      <div class="sec"><h2>Notas e historial</h2><form class="una" data-nota><input name="x" placeholder="Escribe una nota" aria-label="Nota nueva" autocomplete="off"><button class="b s">Añadir</button></form><ul class="hist">${histHtml(h)}</ul></div>`;
  }
  const momento = f => f.estado === "LISTA" || f.estado === "ENTREGADA" ? "ENTREGA" : "ENTRADA";
  const firmaSvg = x => `<svg class="firma" viewBox="0 0 300 120" role="img" aria-label="Firma"><path d="${esc(x.trazo)}"/></svg>`;
  const firmasHtml = f => ["ENTRADA", "ENTREGA"].filter(k => f.firmas && f.firmas[k]).map(k => `<p class="sub" style="margin:14px 0 4px">Firmado al ${k === "ENTRADA" ? "dejar" : "recoger"} la bici, ${fecha(f.firmas[k].fecha, 1)}</p>${firmaSvg(f.firmas[k])}`).join("");
  function clienteHtml(c) {
    const l = deCli(c.id), s = saldo(c.id), ab = l.filter(f => !R.cerrada(f)), ce = l.filter(R.cerrada), bicis = [...new Set(l.map(f => f.bici).filter(Boolean))], notas = historial("|" + c.id, x => x.cliente === c.id && !x.ficha && x.accion === "NOTA").filter(x => !x.ficha && x.accion === "NOTA");
    return cab("Cliente", "clientes") + `<h1>${nomA(c)}</h1>${c.n ? "" : `<p class="sub" style="margin:2px 0 0">Solo se sabe el apodo.</p>`}
      ${s.debe || s.favor ? `<p class="saldo num">${s.debe ? `<span class="debe">Debe ${R.euros(s.debe)}</span>` : ""}${s.debe && s.favor ? " · " : ""}${s.favor ? `<span class="favor">${R.euros(s.favor)} a favor</span>` : ""}</p>` : ""}
      <div class="linea">${contacto(c)}${R.telefono(c.tel) ? `<button type="button" class="b s" data-a="whatsappCli">WhatsApp</button>` : `<span class="sub">Sin teléfono. Ponlo abajo para poder escribirle.</span>`}</div>
      <p style="margin:14px 0 0"><button type="button" class="b" data-a="nuevoDe">Apuntarle algo</button></p>
      ${ab.length ? `<div class="sec"><h2>Abierto</h2>${lista(ab, 1)}</div>` : ""}
      ${bicis.length ? `<div class="sec"><h2>Bicis</h2>${bicis.map(b => `<div>${esc(b)}</div>`).join("")}</div>` : ""}
      <div class="sec"><h2>Datos</h2><div class="dl"><label>Nombre<input data-cc="n" value="${esc(c.n)}"></label><label>Apodo<input data-cc="ap" value="${esc(c.ap)}"></label><label>Teléfono<input data-cc="tel" type="tel" value="${esc(c.tel)}"></label><label>Otro teléfono<input data-cc="tel2" type="tel" value="${esc(c.tel2)}"></label></div><label style="margin-top:12px">Notas<textarea data-cc="notas" rows="2">${esc(c.notas)}</textarea></label><div class="linea"><button type="button" class="b t" data-a="unir">Unir con otro contacto</button></div></div>
      ${notas.length ? `<ul class="hist">${histHtml(notas)}</ul>` : ""}${ce.length ? `<div class="sec"><h2>Historial</h2>${lista(ce, 1)}</div>` : ""}`;
  }

  // ---------- Acciones ----------
  const f0 = () => D.st.fichas[S.ficha];
  function paso(f, estado, motivo) {
    const antes = f.estado, dia0 = f.fecha, r = haz({ op: "estado", ficha: f.id, estado, motivo }); if (!r) return;
    const n = R.nombrePaso(f.tipo, estado);
    di(`${nom(cli(f.cliente)) || f.texto}: ${n.toLowerCase()}`, () => haz({ op: "estado", ficha: f.id, estado: antes, fecha: dia0, motivo: "Deshecho" }));
    const g = D.st.fichas[f.id], t = tocaA(g);
    if (t.accion === "avisar" && g.tipo !== "REVISION") avisa(g);
  }
  function mover(f, estado) { if (f.estado === "CITA" && estado === "ENTRADA") formulario("rep", { ficha: f }); else if (estado === "ENTREGADA") entregar(f); else paso(f, estado); }
  function hacer(id) {
    const f = D.st.fichas[id], t = f && tocaA(f); if (!t) return;
    if (t.accion === "avisar" || t.accion === "recordar") avisa(f);
    else if (t.accion === "cobrar") cobra(f); else if (t.accion === "entregar") entregar(f); else if (t.accion === "aceptar") acepta(f); else if (t.accion === "usar") cobra(f); else if (t.accion === "devolver") devuelve(f);
    else if (t.accion === "lista") paso(f, "LISTA"); else mover(f, R.siguiente(f));
  }
  const botonesMedio = () => R.MEDIOS.filter(m => m[0] !== "FINANCIADO").map(m => `<button type="button" class="b s" data-r="${m[0]}">${m[1]}</button>`).join("") + `<button type="button" class="b s ancho" data-r="FINANCIADO">Financiado</button>`;
  function cobra(f, alAcabar, titulo) {
    const favor = f.tipo === "A_FAVOR", resto = Math.max(0, R.resto(f)), ent = titulo && !favor;
    dialogo(`<h2>${titulo || (favor ? "Usar saldo a favor" : "Cobrar")}</h2><p class="sub">${esc([nomT(cli(f.cliente)), f.texto].filter(Boolean).join(" · "))}</p><label>Importe en euros<input class="cant num" inputmode="decimal" value="${enCaja(resto)}"></label><div class="medios">${favor ? `<button type="button" class="b ancho" data-r="SALDO">Descontar</button>` : botonesMedio()}${ent ? `<button type="button" class="b s ancho" data-r="debe">Se lo lleva y lo deja a deber</button>` : ""}</div><div class="pie"><button type="button" class="b t" data-r="no">Cancelar</button></div>`, (r, d) => {
      if (r === "debe") { alAcabar && alAcabar(); return; }
      const q = cent(d.querySelector(".cant").value); if (!q) { di("Escribe el importe, por ejemplo 45,50."); return false; }
      if (ent && f.importe === 0) haz({ op: "campos", ficha: f.id, campos: { importe: q } });
      const x = haz({ op: "dinero", id: D.id("m"), ficha: f.id, clase: "COBRO", cent: q, medio: r === "SALDO" ? "" : r }); if (!x) return false;
      if (alAcabar) alAcabar(); else if (!x.aviso) di((favor ? "Descontados " : "Cobrados ") + R.euros(q), () => haz({ op: "anularMov", id: D.id("m"), mov: x.op.id }));
    }).querySelector(".cant").select();
  }
  function entregar(f) {
    const fin = () => {
      const antes = f.estado; if (!haz({ op: "estado", ficha: f.id, estado: "ENTREGADA" })) return;
      const g = D.st.fichas[f.id], d = R.debe(g);
      di(d ? "Entregado. Debe " + R.euros(d) : "Entregado", () => haz({ op: "estado", ficha: f.id, estado: antes, motivo: "Deshecho" }));
      if (f.tipo === "VENTA" && f.importe >= 30000 && f.cliente) setTimeout(() => revision(g), 0);
    };
    if (R.deWeb(f) && f.tipo === "VENTA" && !f.importe) return fin(); // pagado en la web
    if (R.resto(f) > 0) cobra(f, fin, "Entregar y cobrar");
    else if (!f.importe) dialogo(`<h2>¿Cuánto es?</h2><p class="sub">${esc(f.texto)}</p><label>Importe en euros<input class="cant num" inputmode="decimal" placeholder="0"></label><div class="medios"><button type="button" class="b" data-r="si">Seguir</button><button type="button" class="b s" data-r="nada">No se cobra</button></div>`, (r, d) => { if (r === "nada") return fin(); const q = cent(d.querySelector(".cant").value); if (!q) { di("Escribe el importe, por ejemplo 45,50."); return false; } haz({ op: "campos", ficha: f.id, campos: { importe: q } }); cobra(D.st.fichas[f.id], fin, "Entregar y cobrar"); return false; });
    else fin();
  }
  function revision(f) {
    dialogo(`<h2>¿Le ofrecemos la primera revisión?</h2><p class="sub">Aparecerá en Hoy cuando llegue el día.</p><div class="medios">${[1, 2, 3, 6].map(n => `<button type="button" class="b s" data-r="${n}">En ${plural(n, "mes", "meses")}</button>`).join("")}<button type="button" class="b t ancho" data-r="no">No hace falta</button></div>`, n => { if (haz({ op: "crear", id: D.id("f"), datos: { tipo: "REVISION", texto: "Primera revisión de " + f.texto, cliente: f.cliente, bici: f.bici || f.texto, fecha: R.sumar(hoy(), n * 30) } })) di("Revisión apuntada"); });
  }
  function acepta(f) {
    dialogo(`<h2>Presupuesto aceptado</h2><p class="sub">${esc(f.texto)}, ${R.euros(f.importe)}. ¿Qué toca ahora?</p><div class="medios"><button type="button" class="b s" data-r="PEDIDO">Hay que pedirlo</button><button type="button" class="b s" data-r="VENTA">Lo tenemos</button><button type="button" class="b s ancho" data-r="TALLER">Es un trabajo de taller</button></div><div class="pie"><button type="button" class="b t" data-r="no">Cancelar</button></div>`, tipo => { const a = f.tipo, e = f.estado; if (haz({ op: "convertir", ficha: f.id, tipo })) di("Pasa a " + R.TIPOS[tipo].nombre.toLowerCase(), () => haz({ op: "convertir", ficha: f.id, tipo: a, estado: e })); });
  }
  function devuelve(f) { const q = R.favor(f); dialogo(`<h2>Devolver ${R.euros(q)}</h2><p class="sub">${esc([nomT(cli(f.cliente)), f.texto].filter(Boolean).join(" · "))}</p><div class="medios">${botonesMedio()}</div><div class="pie"><button type="button" class="b t" data-r="no">Cancelar</button></div>`, m => { if (haz({ op: "dinero", id: D.id("m"), ficha: f.id, clase: "DEVOLUCION", cent: q, medio: m })) di("Devueltos " + R.euros(q)); }); }

  function avisa(f, cliente, clave) {
    const c = cliente || (f && cli(f.cliente)), tel = R.telefono(c && c.tel), k = clave || (f ? R.plantillaDe(f) : "LIBRE");
    if (!c) { di("Ponle un cliente para poder avisarle."); if (f) abre(f.id); return; }
    if (tel.length < 9) return dialogo(`<h2>Falta el teléfono</h2><p class="sub">${esc(nomT(c))}</p><label>Teléfono<input type="tel" name="t" autocomplete="off"></label><div class="pie"><button type="button" class="b t" data-r="no">Ahora no</button><button type="button" class="b" data-r="si">Guardar y seguir</button></div>`, (r, d) => { const v = d.querySelector("input").value; if (R.telefono(v).length < 9) { di("Ese teléfono no parece completo."); return false; } if (haz({ op: "cliente", id: c.id, campos: { tel: v } })) avisa(f && D.st.fichas[f.id], cli(c.id), k); return false; });
    dialogo(`<h2>WhatsApp a ${esc(nom(c))}</h2><p class="sub num">${esc(c.tel)}</p><label>Mensaje<textarea rows="6">${esc(R.mensaje(f, c, D.tienda, D.st.plantillas, k))}</textarea></label><div class="pie"><button type="button" class="b t" data-r="no">Ahora no</button><button type="button" class="b" data-r="si">Abrir WhatsApp</button></div>`, (r, d) => {
      const txt = d.querySelector("textarea").value.trim(); if (!txt) return false;
      if (!D.DEMO) window.open("https://wa.me/" + (tel.length === 9 ? "34" + tel : tel) + "?text=" + encodeURIComponent(txt), "_blank", "noopener");
      if (!f) { if (D.DEMO) di("En la demostración no se abre WhatsApp"); return; }
      const ant = f.ultimoAviso || ""; if (haz({ op: "aviso", ficha: f.id, clave: k })) di(D.DEMO ? "Aviso apuntado. En la demostración no se abre WhatsApp" : "Aviso apuntado", () => haz({ op: "avisoNo", ficha: f.id, anterior: ant }));
    });
  }
  function eligeCliente(titulo, sigue, quita) {
    const d = dialogo(`<h2>${titulo}</h2><label>Nombre, apodo o teléfono<input type="search" autocomplete="off"></label><ul class="quienes"></ul><div class="pie">${quita ? `<button type="button" class="b t" data-r="quitar">Quitar el cliente</button>` : ""}<button type="button" class="b t" data-r="no">Cancelar</button></div>`, r => sigue(r === "quitar" ? "" : r === "nuevo" ? crea() : r));
    const i = d.querySelector("input"), crea = () => { const id = D.id("c"), t = R.telefono(i.value), n = i.value.trim(); return haz({ op: "cliente", id, campos: /^\d{9,}$/.test(t) && /^[\d\s+.-]+$/.test(n) ? { n: "Sin nombre", tel: n } : { n } }) ? id : null; };
    i.oninput = () => { d.querySelector("ul").innerHTML = i.value.trim() ? L.buscar(clientes(), i.value, 6).map(c => `<li><button type="button" data-r="${esc(c.id)}"><b>${nomA(c)}</b><span class="num">${esc(c.tel)}</span></button></li>`).join("") + (titulo === "Unir con" ? "" : `<li><button type="button" data-r="nuevo">Crear «${esc(i.value.trim())}»</button></li>`) : ""; };
    i.focus();
  }
  const fechaLarga = k => new Date(k + "T12:00:00").toLocaleDateString("es-ES", { weekday: "long", day: "numeric", month: "long" });
  function resguardo(f) {
    const c = cli(f.cliente), n = f.id.slice(-5).toUpperCase();
    $("#papel").innerHTML = `<h1>${esc(D.tienda)}</h1><div>Resguardo de taller ${esc(n)}</div><table>${[["Fecha de entrada", new Date(f.creado).toLocaleDateString("es-ES")], ["Cliente", nomT(c) || f.clienteTexto], ["Teléfono", c && c.tel], ["Bici", f.bici], ["Número de serie", f.serie], ["Trabajo", f.texto], ["Entrega prevista", f.entrega ? fechaLarga(f.entrega) + (f.entregaHora ? ", " + f.entregaHora : "") : ""], ["Deja con la bici", f.deja], ["Cómo llega", f.llega], ["Importe previsto", f.importe ? R.euros(f.importe) : "Por confirmar"], ["Avisar si pasa de", f.maximo ? R.euros(f.maximo) : ""], ["Pagado a cuenta", f.cobrado ? R.euros(f.cobrado) : ""]].filter(x => x[1]).map(x => `<tr><td>${x[0]}</td><td>${esc(x[1])}</td></tr>`).join("")}</table><div>Presenta este resguardo al recoger la bici.</div>${firmasHtml(f)}`;
    window.print();
  }
  function firma(f) {
    const k = momento(f), t = []; let baja = false;
    const d = dialogo(`<h2>Firma del cliente</h2><p class="sub">${k === "ENTRADA" ? "Firma con el dedo que deja la bici para este trabajo" : "Firma con el dedo que se lleva la bici"}: ${esc(f.texto)}.</p><canvas class="lienzo" width="600" height="240"></canvas><div class="pie"><button type="button" class="b t" data-r="borra">Borrar</button><button type="button" class="b t" data-r="no">Sin firma</button><button type="button" class="b" data-r="si">Guardar</button></div>`, a => {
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
    const q = { crear: "Ficha nueva", campos: "Cambio de datos", estado: "Pasar a " + (f && o.estado ? R.nombrePaso(f.tipo, o.estado).toLowerCase() : ""), convertir: "Cambio de tipo", dinero: o.clase === "COBRO" ? "Cobro" : "Devolución", anularMov: "Quitar un cobro", nota: "Nota: " + (o.texto || ""), aviso: "Aviso por WhatsApp", perdido: "Dar por perdido", anular: "Anular", cliente: "Datos del cliente", unir: "Unir contactos", ajuste: "Ajustes", firma: "Firma del cliente", bloqueo: o.quitar ? "Abrir horas del taller" : "Cerrar horas del taller" }[o.op] || "Cambio";
    return [q + (o.cent ? " de " + R.euros(o.cent) + (md ? " en " + md[1].toLowerCase() : "") : ""), nomT(c) || (o.campos && (o.campos.n || o.campos.ap)), (f && f.texto) || d.texto, d.importe ? R.euros(d.importe) : "", fecha(o.hecho, 1)].filter(Boolean).join(" · ");
  }
  function ajustes() {
    const n = { LISTA: "Bici lista", RECIBIDO: "Pedido recibido", RECOGER: "Recordar que lo recoja", DEUDA: "Pago pendiente", PRESUPUESTO: "Presupuesto sin respuesta", REVISION: "Ofrecer revisión", CITA: "Recordar la cita" }, z = { recoger: "Listo y sin recoger", deuda: "Pago pendiente", proveedor: "Proveedor sin contestar", presupuesto: "Presupuesto sin respuesta", taller: "Bici sin tocar en el taller" }, A = aj(), e = D.estado;
    dialogo(`<h2>${esc(D.yo)}</h2>${e.rechazados.length ? `<div class="ojo">No se pudo guardar:</div>${e.rechazados.map((x, i) => `<p>${esc(x.error)}<br><span class="sub">${esc(cuenta(x.op))}</span> <button type="button" class="enl" data-r="tirar${i}">Entendido</button></p>`).join("")}` : ""}
      <h2 style="font-size:1rem">Quién lleva cada cosa</h2>${Object.keys(R.AREAS).map(k => `<fieldset class="reparto"><legend>${R.AREAS[k]}</legend>${D.equipo.map(e => `<label><input type="checkbox" data-area="${k}" value="${esc(e)}" ${R.repartoDe(D.st)[k].includes(e) ? "checked" : ""}>${esc(e)}</label>`).join("")}</fieldset>`).join("")}
      <h2 style="font-size:1rem;margin-top:14px">A los cuántos días os avisa</h2>${Object.keys(z).map(k => `<div class="din" style="align-items:center"><span>${z[k]}</span><input class="num" type="number" min="1" max="365" data-dias="${k}" value="${A[k][0]}" aria-label="${z[k]}, días" style="width:76px;height:40px;border:1px solid #cfcad9;border-radius:8px;padding:0 8px"></div>`).join("")}
      <h2 style="font-size:1rem;margin-top:18px">Mensajes de WhatsApp</h2><p class="sub">Entre llaves va lo que se rellena solo: {nombre}, {texto}, {importe}, {pendiente}, {fecha}, {tienda}.</p>${Object.keys(n).map(k => `<label style="margin-top:10px">${n[k]}<textarea rows="3" data-plantilla="${k}">${esc(D.st.plantillas[k] || R.PLANTILLAS[k])}</textarea></label>`).join("")}
      ${D.admin ? `<p style="margin-top:16px"><button type="button" class="b s" data-r="equipo">Personas y dispositivos</button> <button type="button" class="b s" data-r="web">Conectar la web</button></p>` : ""}
      <div class="pie"><button type="button" class="b t" data-r="salir">Salir de este dispositivo</button><button type="button" class="b" data-r="ok">Guardar</button></div>`, (r, d) => {
      if (/^tirar/.test(r)) { D.descartar(+r.slice(5)); return; }
      if (r === "equipo") { setTimeout(equipo, 0); return; }
      if (r === "web") { setTimeout(conectaWeb, 0); return; }
      if (r === "salir") { if (D.estado.pendientes && !confirm("Hay " + plural(D.estado.pendientes, "cambio", "cambios") + " sin subir y se perderían. ¿Salir de todos modos?")) return false; P.almacen.set("tiendaSalio", 1); D.salir().then(() => location.reload()); return; }
      d.querySelectorAll("[data-dias]").forEach(i => { const k = i.dataset.dias, v = +i.value; if (v && v !== A[k][0]) haz({ op: "ajuste", clave: k, valor: [v, Math.max(v, A[k][1])] }); });
      d.querySelectorAll("[data-plantilla]").forEach(i => { const k = i.dataset.plantilla, v = i.value.trim(); if (v && v !== (D.st.plantillas[k] || R.PLANTILLAS[k])) haz({ op: "ajuste", clave: k, valor: v }); });
      const rep = R.repartoDe(D.st), nue = {}; Object.keys(R.AREAS).forEach(k => { nue[k] = [...d.querySelectorAll(`[data-area=${k}]:checked`)].map(i => i.value).concat(rep[k].filter(n => !D.equipo.includes(n))); });
      if (JSON.stringify(nue) !== JSON.stringify(rep)) haz({ op: "ajuste", clave: "reparto", valor: nue });
      di("Ajustes guardados");
    });
  }

  async function conectaWeb() {
    let x; try { x = await D.gestion("adminTiendaWeb"); } catch (e) { return di(e.message); }
    dialogo(`<h2>Conectar la web</h2><p>${x.conectada ? "La web ya tiene una clave. Si creas otra, la anterior deja de valer." : "Crea la clave y pégala en la web, en WooCommerce › Citas de taller."}</p><div class="pie"><button type="button" class="b t" data-r="no">Cerrar</button><button type="button" class="b" data-r="si">Crear clave</button></div>`, () => { D.gestion("adminTiendaWeb", { crear: true }).then(y => dialogo(`<h2>Clave de la web</h2><p>No se vuelve a mostrar y vale como llave: no la compartas.</p><label>Clave<textarea rows="3" readonly>${esc(y.clave)}</textarea></label><div class="pie"><button type="button" class="b" data-r="no">Hecho</button></div>`, () => {}).querySelector("textarea").select()).catch(e => di(e.message)); return false; });
  }

  async function equipo() {
    let r; try { r = await D.gestion("adminTiendaEquipo"); } catch (e) { return di(e.message); }
    const repetir = p => { p.then(equipo).catch(e => di(e.message)); return false; };
    dialogo(`<h2>Quién entra en la tienda</h2><p class="sub">Entran con su correo y su PIN de fichar, y solo desde los dispositivos de abajo.</p>${r.personas.map(p => `<div class="din" style="align-items:center"><span>${esc(p.nombre)}${p.pin ? "" : ` <span class="sub">(todavía sin PIN)</span>`}</span><button type="button" class="b s" data-r="${p.activo ? "no-" : "si-"}${esc(p.id)}">${p.activo ? "Quitar" : "Dar acceso"}</button></div>`).join("") || `<p class="sub">No hay nadie dado de alta en Zuuma.</p>`}
      <h2 style="margin-top:18px">Dispositivos</h2>${r.dispositivos.map(x => `<div class="din" style="align-items:center"><span>${esc(x.nombre)} <span class="sub">${x.uso ? "usado " + cuando(x.uso) : "sin usar"}</span></span><button type="button" class="b s" data-r="dq-${esc(x.id)}">Quitar</button></div>`).join("")}<label style="margin-top:8px">Dispositivo nuevo<input placeholder="Mostrador, móvil de Rafa…" autocomplete="off"></label><div class="pie"><button type="button" class="b t" data-r="no">Cerrar</button><button type="button" class="b" data-r="nuevo">Autorizar</button></div>`, (a, d) => {
      if (a === "nuevo") { D.gestion("adminTiendaDispositivo", { nombre: d.querySelector("input").value }).then(x => dialogo(`<h2>Enlace de activación</h2><p>Ábrelo una vez en ese dispositivo. No se vuelve a mostrar y vale como llave: no lo compartas.</p><label>Enlace<textarea rows="4" readonly>${esc(x.url)}</textarea></label><div class="pie"><button type="button" class="b" data-r="no">Hecho</button></div>`, () => {}).querySelector("textarea").select()).catch(e => di(e.message)); return false; }
      if (/^dq-/.test(a)) return repetir(D.gestion("adminTiendaQuitarDispositivo", { id: a.slice(3) }));
      return repetir(D.gestion("adminTiendaAcceso", { trabajadorId: a.slice(3), activo: /^si-/.test(a) }));
    });
  }

  const ACC = {
    cerrar: () => { location.hash = "#" + S.tab; }, demoTel: () => di("En la demostración no se llama a nadie"),
    whatsapp: () => avisa(f0()), whatsappCli: () => avisa(null, cli(S.cliente), "LIBRE"), cobrar: () => cobra(f0()), entregar: () => entregar(f0()), aceptar: () => acepta(f0()), resguardo: () => resguardo(f0()),
    nuevo: () => nuevo(), nuevoDe: () => nuevo(S.cliente), firma: () => firma(f0()),
    revisado: () => haz({ op: "revisado", ficha: S.ficha }), recuperar: () => haz({ op: "recuperar", ficha: S.ficha }), noPerdido: () => haz({ op: "perdido", ficha: S.ficha, quitar: true }),
    perdido: () => { const f = f0(); dialogo(`<h2>Dar por perdidos ${R.euros(R.debe(f))}</h2><p class="sub">Deja de contar en lo que os deben, pero se queda guardado en Cobros.</p><label>Motivo<input autocomplete="off"></label><div class="pie"><button type="button" class="b t" data-r="no">Cancelar</button><button type="button" class="b" data-r="si">Dar por perdido</button></div>`, (r, d) => !!haz({ op: "perdido", ficha: f.id, motivo: d.querySelector("input").value })); },
    anular: () => { const f = f0(), e = f.estado; if (haz({ op: "anular", ficha: f.id })) di("Anulada", () => { haz({ op: "recuperar", ficha: f.id }); haz({ op: "estado", ficha: f.id, estado: e, motivo: "Deshecho" }); }); },
    cambiarCli: () => { const f = f0(); eligeCliente("¿De quién es?", id => { if (id !== null) haz({ op: "campos", ficha: f.id, campos: { cliente: id } }); }, !!f.cliente); },
    unir: () => { const c = cli(S.cliente); eligeCliente("Unir con", id => { if (!id || id === c.id) return; const b = cli(id); setTimeout(() => dialogo(`<h2>¿Son la misma persona?</h2><p>${nomA(c)} y ${nomA(b)}</p><p class="sub">Todo lo de los dos queda en una sola ficha, con los dos nombres.</p><div class="pie"><button type="button" class="b t" data-r="no">Cancelar</button><button type="button" class="b" data-r="si">Unir</button></div>`, () => { if (haz({ op: "unir", de: c.id, a: b.id })) location.hash = "#c/" + b.id; }), 0); }); },
    tipo: () => { const f = f0(); dialogo(`<h2>¿Qué es?</h2><div class="medios">${Object.keys(R.TIPOS).filter(t => t !== f.tipo).map(t => `<button type="button" class="b s" data-r="${t}">${R.TIPOS[t].nombre}</button>`).join("")}</div><div class="pie"><button type="button" class="b t" data-r="no">Cancelar</button></div>`, t => { haz({ op: "convertir", ficha: f.id, tipo: t }); }); },
    nuevoCli: () => { const v = S.cq.trim(), id = D.id("c"); if (haz({ op: "cliente", id, campos: /^[\d\s+.-]{9,}$/.test(v) ? { n: "Sin nombre", tel: v } : { n: v } })) { S.cq = ""; location.hash = "#c/" + id; } }
  };

  // ---------- Pintar ----------
  function abre(id) { location.hash = "#f/" + id; }
  function pintaLista() { if (S.tab === "hoy") pintaHoy(); else if (S.tab === "agenda") pintaAgenda(); else pintaClientes(); }
  function marco() {
    if ($("#lista").dataset.tab === S.tab) return; $("#lista").dataset.tab = S.tab;
    const apuntar = `<button type="button" class="b grande" data-a="nuevo">Apuntar</button>`;
    $("#lista").innerHTML = S.tab === "hoy" ? `${apuntar}${S.linea ? `<form class="escribe" id="alta"><input class="frase" id="frase" autocomplete="off" autocapitalize="sentences" enterkeyhint="done" placeholder="Lolo debe 45 cubiertas" aria-label="Escribe quién, qué y cuánto" value="${esc(S.q)}"><button class="b s">Guardar</button></form><div id="entendido" hidden></div>` : ""}<div id="resto"></div>` : S.tab === "agenda" ? `<h1 class="tit">Agenda del taller</h1><div id="resto"></div>` : `<div class="busca">${ico("buscar")}<input type="search" id="cq" autocomplete="off" placeholder="Nombre, apodo o teléfono" aria-label="Buscar cliente" value="${esc(S.cq)}"></div><div id="resto"></div>`;
    pintaEntendido();
  }
  function pintaTodo() {
    marco(); pintaLista(); pintaPanel();
    document.querySelectorAll(".tabs a").forEach(a => { if (a.dataset.tab === S.tab) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current"); });
    $("#yo").textContent = D.yo; $("#yo").setAttribute("aria-label", D.yo + ". Ajustes");
    const e = D.estado, n = $("#nube"), mal = e.rechazados.length || e.sinDisco;
    n.hidden = D.DEMO || !(mal || e.fallo); n.classList.toggle("mal", !!mal);
    n.textContent = e.sinDisco ? "Este navegador no guarda sin conexión" : e.rechazados.length ? plural(e.rechazados.length, "cambio no se guardó", "cambios no se guardaron") : "Sin conexión" + (e.pendientes ? ", " + plural(e.pendientes, "cambio", "cambios") + " por subir" : "");
  }
  // Si llega algo nuevo mientras se escribe en el panel, se espera a que termine para no pisarlo.
  const escribiendo = () => { const a = document.activeElement; return a && $("#panel").contains(a) && /INPUT|TEXTAREA|SELECT/.test(a.tagName); };
  let pendiente = false;
  function pintaSiQuieto() { if (escribiendo()) { pendiente = true; pintaLista(); return; } pendiente = false; pintaTodo(); }
  function ruta() {
    const [a, b] = location.hash.slice(1).split("/"); S.ficha = S.cliente = "";
    if (a === "f" && D.st.fichas[b]) S.ficha = b; else if (a === "c" && cli(b)) S.cliente = cli(b).id; else S.tab = a === "clientes" || a === "agenda" ? a : "hoy";
    if (a === "c" && !$("#lista").dataset.tab) S.tab = "clientes";
    pintaTodo();
  }

  // ---------- Escuchar ----------
  document.addEventListener("click", e => {
    const b = e.target.closest("button, [data-f], [data-c]"); if (!b || $("#dlg").contains(b)) return; const d = b.dataset;
    if (d.guia !== undefined) return guia(+d.guia);
    if (d.dia) { S.dia = d.dia; return pintaAgenda(); } if (d.citar) return formulario("cita", { dia: S.dia, hora: d.citar }); if (d.cierra) return cierra(d.cierra); if (d.abrir) return cierra(d.abrir, true);
    if (d.hacer) hacer(d.hacer); else if (d.f) abre(d.f); else if (d.c) location.hash = "#c/" + d.c; else if (d.fil) { S.filtro = d.fil; pintaLista(); }
    else if (d.paso) { const f = f0(); if (f && f.estado !== d.paso) mover(f, d.paso); }
    else if (d.anulamov) { if (haz({ op: "anularMov", id: D.id("m"), mov: d.anulamov })) di("Cobro anulado"); }
    else if (d.elige) { if (d.elige === "sin") Object.assign(S.cambios, { sin: true, cliNuevo: false, cliente: "" }); else if (d.elige === "nuevo") Object.assign(S.cambios, { cliNuevo: true, cliente: "", nuevo: entendido().nuevo }); else Object.assign(S.cambios, { cliente: d.elige, cliNuevo: false }); pintaEntendido(); $("#frase").focus(); }
    else if (d.e === "sinCliente") { S.cambios = Object.assign({}, S.cambios, { cliente: "", cliNuevo: false, sin: true }); pintaEntendido(); }
    else if (d.e === "quiza") { S.cambios.importe = +d.v; pintaEntendido(); $("#frase").focus(); }
    else if (d.e === "foco") { const q = $(".quienes button"); if (q) q.focus(); }
    else if (d.a && ACC[d.a]) ACC[d.a](); else if (b.id === "ayuda") guia(0); else if (b.id === "yo") ajustes(); else if (b.id === "nube") { if (D.estado.rechazados.length) ajustes(); else D.sincronizar(); }
  });
  document.addEventListener("input", e => {
    const t = e.target;
    if (t.id === "frase") { S.q = t.value; if (!S.q.trim()) S.cambios = {}; pintaEntendido(); } else if (t.id === "cq") { S.cq = t.value; pintaClientes(); }
  });
  document.addEventListener("toggle", e => { if (e.target.id === "luego") S.luego = e.target.open; }, true);
  document.addEventListener("change", e => {
    const t = e.target, d = t.dataset;
    if (d.e) { const v = d.e === "importe" ? cent(t.value) : t.value; if (v === null) { S.cambios.importeMal = true; return di("El importe no se entiende. Escríbelo como 45 o 45,50."); } delete S.cambios.importeMal; S.cambios[d.e] = v; if (d.e === "tipo") S.cambios.estado = R.TIPOS[v].inicio; pintaEntendido(); }
    else if (d.campo) {
      const f = f0(); if (!f) return; let v = t.value; if (d.campo === "importe") { if (!v.trim()) { t.value = enCaja(f.importe); return; } v = cent(v); if (v === null) { t.value = enCaja(f.importe); return di("El importe no se entiende. Escríbelo como 45 o 45,50."); } }
      if (d.campo === "maximo") { v = cent(v); if (v === null) { t.value = enCaja(f.maximo); return di("El importe no se entiende. Escríbelo como 45 o 45,50."); } }
      if (d.campo === "texto" && !v.trim()) { t.value = f.texto; return; } haz({ op: "campos", ficha: f.id, campos: { [d.campo]: v }, antes: { [d.campo]: f[d.campo] } });
    } else if (d.cc) { if (!haz({ op: "cliente", id: S.cliente, campos: { [d.cc]: t.value } })) t.value = cli(S.cliente)[d.cc] || ""; }
  });
  document.addEventListener("focusout", () => setTimeout(() => { if (pendiente && !escribiendo()) pintaSiQuieto(); }, 0));
  document.addEventListener("submit", e => {
    e.preventDefault(); const t = e.target, i = t.elements.x;
    if (t.id === "alta") guardarFrase();
    else if (t.hasAttribute("data-nota") && i.value.trim()) { const v = i.value; i.value = ""; i.blur(); haz({ op: "nota", ficha: S.ficha, texto: v }); }
  });
  document.addEventListener("keydown", e => {
    if ($("#dlg").open) return; const a = document.activeElement, enCampo = a && /INPUT|TEXTAREA|SELECT/.test(a.tagName);
    if (e.key === "Escape") { if (a && a.id === "frase" && S.q) { S.q = ""; S.cambios = {}; a.value = ""; pintaEntendido(); } else if (S.ficha || S.cliente) ACC.cerrar(); }
    else if (e.key === "/" && !enCampo) { e.preventDefault(); location.hash = "#" + S.tab; const q = $("#frase") || $("#cq"); if (q) q.focus(); }
    else if (e.key === "Enter" && a && a.dataset && a.dataset.campo === "texto" && !e.shiftKey) { e.preventDefault(); a.blur(); }
  });

  // ---------- Arranque ----------
  function acceso(msg) {
    $("#app").hidden = true; const z = $("#acceso"); z.hidden = false;
    z.innerHTML = `<form id="entra"><img src="assets/logo-claro.svg?v=1" alt="Zuuma"><h1>Tienda</h1><p class="sub">Entra con el correo y el PIN con los que fichas.</p><label>Correo<input name="email" type="email" required autocomplete="username" value="${esc(P.almacen.get("tiendaEmail", ""))}"></label><label>PIN<input name="pin" type="password" inputmode="numeric" maxlength="4" required autocomplete="off"></label><button class="b">Entrar</button>${(P.almacen.get("adminSesion", null) || {}).hasta > Date.now() ? `<button type="button" class="b s" id="entraAdm">Entrar como administración</button>` : ""}${msg ? `<p class="err">${esc(msg)}</p>` : ""}</form>`;
    if ($("#entraAdm")) $("#entraAdm").onclick = async () => { try { await D.entrar({ sesionAdmin: P.almacen.get("adminSesion", {}).sesion }); P.almacen.del("tiendaSalio"); dentro(); } catch (x) { acceso(x.message); } };
    $("#entra").onsubmit = async e => { e.preventDefault(); e.stopPropagation(); const f = e.target, em = f.elements.email.value.trim(), b = f.querySelector("button"); b.disabled = true; b.textContent = "Entrando…"; try { await D.entrar({ dispositivo: P.almacen.get("tiendaDispositivo", ""), email: em, pin: f.elements.pin.value }); P.almacen.set("tiendaEmail", em); P.almacen.del("tiendaSalio"); dentro(); } catch (x) { acceso(x.message); } };
  }
  function dentro() { $("#acceso").hidden = true; $("#app").hidden = false; S.linea = !!P.almacen.get("tiendaLinea", false); ruta(); if (!P.almacen.get("tiendaGuia", 0) && !S.ficha && !S.cliente) guia(0); }
  function alCambiar(aviso) { if (typeof aviso === "string") di(aviso); if (!D.dentro) { if (!$("#app").hidden) acceso(D.estado.fallo || "Vuelve a entrar para seguir. Lo que no se había subido sigue guardado."); return; } if (!$("#app").hidden) pintaSiQuieto(); }
  window.addEventListener("hashchange", ruta);
  (async function () {
    const m = /^#activar=([\w-]{20,80})$/.exec(location.hash); if (m) { P.almacen.set("tiendaDispositivo", m[1]); history.replaceState(null, "", location.pathname + location.search); }
    await D.iniciar(alCambiar);
    if (D.dentro) return dentro();
    $("#acceso").hidden = false; $("#acceso").innerHTML = `<p class="sub" role="status">Abriendo la tienda…</p>`;
    const s = P.almacen.get("adminSesion", null);
    if (s && s.hasta > Date.now() && !P.almacen.get("tiendaSalio", 0)) { try { await D.entrar({ sesionAdmin: s.sesion }); return dentro(); } catch (e) {} }
    acceso("");
  })();
  if ("serviceWorker" in navigator && !D.DEMO && location.protocol === "https:") navigator.serviceWorker.register("sw.js").then(() => navigator.serviceWorker.ready).then(() => {
    // Desde la primera visita queda todo guardado para poder abrir sin conexión.
    setTimeout(() => [location.pathname + location.search].concat([...document.querySelectorAll("script[src], link[href], img[src]")].map(x => x.src || x.href)).forEach(u => fetch(u).catch(() => {})), 2000);
  }).catch(() => {});
  let dia0 = hoy(); setInterval(() => { if (hoy() !== dia0) { dia0 = hoy(); if (D.dentro) pintaSiQuieto(); } }, 60000);
})();
