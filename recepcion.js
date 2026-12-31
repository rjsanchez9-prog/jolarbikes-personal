/* Lo que abre el cliente desde el WhatsApp de la tienda. El mismo enlace le enseña lo que toque: si está bien lo apuntado al dejar
   la bici, si acepta el presupuesto o si quiere que se haga lo que ha salido al repararla. Cuando no hay nada que contestar, cómo va. */
(function () {
  "use strict";
  const P = window.Portal, esc = P.esc, $ = s => document.querySelector(s), DEMO = /[?&]demo=(1|bikephy)/.test(location.search), CASA = window.BPDemo ? "Bike Philosophy" : "Bicis El Molino";
  const r = ((location.hash.match(/r=([A-Za-z0-9_-]+\.\d+\.[a-f0-9]{32})/) || [])[1]) || "";
  const eur = c => { const [e, d] = (Math.abs(c) / 100).toFixed(2).split("."); return e.replace(/\B(?=(\d{3})+(?!\d))/g, ".") + (d === "00" ? "" : "," + d) + " €"; };
  const dia = k => new Date(k + "T12:00:00").toLocaleDateString("es-ES", { weekday: "long", day: "numeric", month: "long" });
  const cuando = x => new Date(x).toLocaleString("es-ES", { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" });
  let v = null, ocupado = false, cargado = 0;

  const caso = (/[?&]ver=(presu|extra|estado|lista)/.exec(location.search) || [])[1] || "";
  const hace = h => new Date(Date.now() - h * 36e5).toISOString();
  const comoVa = c => c === "estado" ? { e: "EN_MARCHA", t: "Estamos con tu bici", en: 1, desde: hace(3), dia: "", hora: "", hechos: ["Revisión general"], act: [{ f: hace(1), t: "Ya ha llegado la cadena. La montamos esta tarde.", nov: 1 }, { f: hace(3), t: "Nos ponemos con ella" }, { f: hace(26), t: "La bici llega a la tienda" }, { f: hace(50), t: "Presupuesto aceptado" }] }
    : c === "lista" ? { e: "LISTA", t: "Tu bici está lista", en: 2, desde: hace(1), dia: "", hora: "", hechos: [], act: [{ f: hace(1), t: "Lista para recoger" }, { f: hace(8), t: "Nos ponemos con ella" }, { f: hace(26), t: "La bici llega a la tienda" }] }
    : c === "presu" ? null : { e: "ENTRADA", t: "Tu bici está en la tienda", en: 0, desde: hace(1), dia: "", hora: "", hechos: [], act: [{ f: hace(1), t: "La bici llega a la tienda" }] };
  const ejemplo = () => {
    const e = new Date(Date.now() + 2 * 864e5), z = n => String(n).padStart(2, "0"), k = x => x.getFullYear() + "-" + z(x.getMonth() + 1) + "-" + z(x.getDate()); while (e.getDay() % 6 === 0) e.setDate(e.getDate() + 1);
    return { tienda: CASA, telefono: "600 000 000", responsable: CASA, emailDatos: "", huella: "demo", confirmado: "", avisado: "", pide: caso === "extra" ? "EXTRA" : caso === "presu" ? "PRESU" : "RECEP", estado: comoVa(caso), taller: true, dentro: true, aceptado: caso === "estado" || caso === "lista" ? hace(50) : "", aceptadoCent: 9700, duda: "", caducado: false, vale: k(new Date(Date.now() + 30 * 864e5)),
      nota: caso === "extra" ? "Al desmontar la rueda hemos visto el cassette muy gastado. Con la cadena nueva saltaría." : "", fotos: caso === "extra" ? [{ id: "foto-demo1", ks: ["b"] }, { id: "foto-demo2", ks: ["a", "b", "c"] }] : [], extras: caso === "extra" ? [{ k: "a", n: "Cambiar el cassette", p: 1500, c: 1, falta: 1 }, { k: "b", n: "Cassette Shimano 11-34", p: 4200, c: 1, z: 1, falta: 1 }, { k: "c", n: "Cubierta trasera", p: 3200, c: 1, z: 1, falta: 1 }] : [],
      datos: { texto: "Revisión general y cambio de cadena", bici: "Scott Aspect 950 negra", serie: "", trabajos: [{ n: "Revisión general", p: 6000, c: 1 }, { n: "Cambiar la cadena", p: 1200, c: 1 }, { n: "Cadena KMC 10 velocidades", p: 2500, c: 1, z: 1 }], importe: 9700, maximo: 12000, entrega: k(e), entregaHora: "18:00", deja: "Luces, Candado", llega: "Arañazo en la vaina derecha" } };
  };
  async function pide(accion, mas) {
    if (!DEMO) return P.api(accion, Object.assign({ r }, mas));
    if (accion === "recepcionFotos") return { minis: Object.fromEntries(window.DemoFotos().map(x => [x.id, x.mini])) };
    if (accion === "recepcionFoto") return { base64: window.DemoFotos().find(x => x.id === mas.id).grande.split(",")[1] };
    v = v || ejemplo(); if (!mas) return v; const ya = new Date().toISOString();
    if (!mas.pide) { v.contesto = ""; v.confirmado = mas.valor === "OK" ? ya : ""; v.avisado = mas.valor === "OK" ? "" : ya; return v; }
    v.contesto = mas.pide; v.valor = mas.valor; v.duda = mas.valor === "CAMBIO" ? ya : ""; if (mas.valor === "CAMBIO") return v;
    if (mas.pide === "EXTRA") { v.extras = v.extras.filter(x => !x.falta || mas.si.includes(x.k)).map(x => ({ n: x.n, p: x.p, c: x.c, z: x.z })); v.confirmado = ya; } else if (mas.valor === "OK") { v.aceptado = v.confirmado = ya; v.estado = comoVa(""); v.estado.act.unshift({ f: ya, t: "Presupuesto aceptado" }); }
    v.pide = "RECEP"; return v;
  }
  const tel = () => { const n = String(v && v.telefono || "").replace(/[^\d+]/g, ""); return n.length >= 9 && !DEMO ? `<a class="btn secundario grande" href="tel:${esc(n)}">Llamar a la tienda</a>` : ""; };
  const fila = (t, x) => x ? `<div><dt>${t}</dt><dd>${x}</dd></div>` : "";
  const reng = l => l.map(x => `<li><span>${esc(x.n)}${x.c > 1 ? ` (${x.c})` : ""}</span><span>${eur(x.p * x.c)}</span></li>`).join(""), suma = l => l.reduce((a, x) => a + x.p * x.c, 0);
  /** Trabajos y piezas por separado, y lo añadido después si ya está aceptado. */
  function precio() {
    const d = v.datos, l = d.trabajos, mano = l.filter(x => !x.z), pz = l.filter(x => x.z), mas = v.extras.filter(x => !x.falta), tot = d.importe + suma(mas), cab = t => `<li class="grupo">${t}</li>`;
    if (!l.length && !mas.length) return d.importe ? `${eur(d.importe)}, IVA incluido` : "Por confirmar";
    return `<ul>${l.length ? (pz.length && mano.length ? cab("Trabajo") + reng(mano) + cab("Piezas") + reng(pz) : reng(l)) : d.importe ? `<li><span>Lo que ya estaba previsto</span><span>${eur(d.importe)}</span></li>` : ""}${mas.length ? cab("Añadido después") + reng(mas) : ""}<li class="total"><span>Total, IVA incluido</span><span>${eur(tot)}</span></li></ul>`;
  }
  function tabla() {
    const d = v.datos, dentro = v.dentro, fin = !!v.estado && /^(LISTA|ENTREGADA)$/.test(v.estado.e), presu = v.pide === "PRESU";
    return `<dl>${fila("Bici", esc(d.bici))}${fila("Número de serie", esc(d.serie))}${fila(v.taller ? "Qué hay que hacerle" : "Qué es", esc(d.texto))}${fila(d.trabajos.length ? (d.trabajos.some(x => x.z) ? "Trabajos, piezas y precio" : "Trabajos y precio") : presu ? "Precio" : "Precio aproximado", precio())}${presu && v.vale ? fila(v.caducado ? "El precio valía hasta" : "Mantenemos el precio hasta", esc(dia(v.vale))) : ""}${fila("Te llamamos antes si pasa de", d.maximo && !fin ? eur(d.maximo) : "")}${dentro ? (fin ? "" : fila("Entrega prevista", d.entrega ? esc(dia(d.entrega).replace(/^./, x => x.toUpperCase()) + (d.entregaHora ? ", a las " + d.entregaHora : "")) : "Por confirmar")) + fila("Dejas con la bici", esc(d.deja) || "Nada más apuntado") + fila("Cómo llega", esc(d.llega) || "Sin golpes ni daños apuntados") : ""}</dl>`;
  }
  const caja = (t, x) => `<div class="aviso-caja ${t}">${x}</div>`, avisoDuda = () => v.duda ? caja("info", `Nos escribiste el ${esc(cuando(v.duda))}. Te contestamos en cuanto podamos.`) : "";
  const pie = () => `<p class="pie-datos">${v.responsable ? `${esc(v.responsable)} usa estos datos y tu respuesta para gestionar ${v.taller ? "la reparación" : "tu presupuesto"}.` : ""}${v.emailDatos ? ` Para consultarlos o borrarlos: ${esc(v.emailDatos)}.` : ""} <a href="privacidad.html${esc(P.consultaEnlace())}#clientes">Protección de datos</a></p>`;
  /** Que sepa que este enlace le sirve también para mirar cómo va, sin tener que llamar. */
  const guarda = () => v.pide === "PRESU" ? (v.caducado ? "" : `<p class="guarda"><strong>Guarda este enlace.</strong> Si aceptas el presupuesto, aquí mismo podrás ver cómo va ${v.taller ? "la reparación" : "lo que nos has pedido"}.</p>`)
    : v.estado && !/^(LISTA|RECIBIDO|ENTREGADA)$/.test(v.estado.e) ? `<p class="guarda"><strong>Guarda este enlace.</strong> Ábrelo cuando quieras para ver cómo va ${v.taller ? "la reparación" : "lo que nos has pedido"}.</p>` : "";
  const escribe = (t, b) => `<form id="f-no" hidden><label for="que"><strong>${t}</strong></label><textarea id="que" rows="3" maxlength="300" required></textarea><div class="acciones"><button class="btn grande">${b}</button>${tel()}</div></form>`;
  /** El botón que abre la caja de escribir y su envío, igual en las tres pantallas. */
  function conCaja(mas) {
    const no = $("#no"), f = $("#f-no"); if (!no || !f) return;
    no.onclick = () => { no.hidden = true; f.hidden = false; $("#que").focus(); };
    f.onsubmit = e => { e.preventDefault(); const t = $("#que").value.trim(); if (t) responde(Object.assign({ valor: "CAMBIO", texto: t }, mas), f.querySelector("button")); };
  }
  const pon = (titulo, h) => { $("#tienda").textContent = v.tienda || ""; document.title = (v.taller ? "Tu bici en el taller" : "Tu presupuesto") + (v.tienda ? " · " + v.tienda : ""); $("#app").innerHTML = `<section class="tarjeta"><h1 tabindex="-1">${titulo}</h1>${h}${/class="guarda"/.test(h) || (v.contesto === "PRESU" && v.valor === "NO") ? "" : guarda()}${pie()}</section>`; };
  function pinta(aviso) {
    // Un pedido o una venta con algo de mano de obra no es una bici que esté en el taller.
    if (v.estado && !v.dentro && !/^(CITA|ENVIADO)$/.test(v.estado.e)) v.taller = false;
    const al = aviso ? `<div class="aviso-caja aviso" role="alert">${esc(aviso)}</div>` : "";
    if (v.contesto === "PRESU" && v.valor === "NO") return pon("Gracias por contestar", `<p>Hemos apuntado que no quieres este presupuesto.${v.dentro ? " Te avisamos para que recojas la bici." : ""} Si cambias de idea, llámanos.</p><div class="acciones">${tel()}</div>`);
    if (v.pide === "EXTRA") return pintaExtra(al);
    if (v.pide === "PRESU") return pintaPresu(al);
    if (v.estado && (v.estado.e !== "ENTRADA" || v.contesto || v.confirmado || v.aceptado || v.avisado || v.estado.act.some(x => x.nov))) return pintaEstado(al);
    pon("¿Está todo bien?", al + (v.avisado ? caja("info", `Nos dijiste que algo no está bien el ${esc(cuando(v.avisado))}. Lo miramos y te decimos algo. Si ya está arreglado, confírmalo abajo.`) : `<p>Esto es lo que hemos apuntado al dejar tu bici. Míralo y dinos si es correcto.</p>`) + tabla() + botones(true));
    ponBotones();
  }
  const botones = si => `<div class="acciones">${si ? `<button class="btn grande" id="si">Está todo bien</button>` : ""}<button class="btn secundario grande" id="no">Hay algo que no está bien</button></div>` + escribe("¿Qué no está bien?", "Enviar a la tienda");
  const ponBotones = () => { const si = $("#si"); if (si) si.onclick = () => responde({ valor: "OK" }, si); conCaja({}); };
  /** Por dónde va lo suyo, con lo que ha ido pasando y lo que la tienda le ha contado. */
  function pintaEstado(al) {
    const e = v.estado, c = v.contesto, fin = /^(LISTA|ENTREGADA)$/.test(e.e), puede = v.pide === "RECEP" && !fin, cita = e.e === "CITA" || (e.e === "ENVIADO" && v.taller), bici = v.dentro || cita;
    const que = e.dia ? `Te esperamos el ${esc(dia(e.dia))}${e.hora ? `, a las ${esc(e.hora)}` : ""}.` : cita ? "Te decimos cuándo puedes traer la bici." : { LISTA: "Puedes pasar a recogerla cuando quieras.", RECIBIDO: "Lo tienes en la tienda.", ESPERA_PIEZA: "Seguimos en cuanto llegue.", ENVIADO: "Lo preparamos y te avisamos." }[v.dentro || e.e !== "LISTA" ? e.e : ""] || "";
    pon(c === "EXTRA" ? "Apuntado, gracias" : c === "PRESU" ? "Presupuesto aceptado, gracias" : c === "RECEP" ? "Confirmado, gracias" : esc(e.t), al
      + (c === "EXTRA" ? caja("ok", v.extras.length ? "Seguimos con la bici. Así queda todo." : "No haremos nada más de lo que ya estaba previsto.") : "") + (c ? `<h2 class="va">${esc(e.t)}</h2>` : "")
      + `<p class="desde">${que ? que + " " : ""}<small>Desde el ${esc(cuando(e.desde))}</small></p>`
      + (e.en >= 0 ? `<ol class="camino">${["En la tienda", "En marcha", "Lista", "Entregada"].map((t, i) => `<li class="${i < e.en ? "hecho" : i === e.en ? "aqui" : ""}"${i === e.en ? ` aria-current="step"` : ""}>${t}</li>`).join("")}</ol>` : "")
      + guarda()
      + (e.hechos.length ? `<p>Ya está hecho: ${esc(e.hechos.map(x => x.charAt(0).toLowerCase() + x.slice(1)).join(", "))}.</p>` : "")
      + (v.distinto ? caja("aviso", `Aceptaste ${eur(v.aceptadoCent)} el ${esc(cuando(v.aceptado))}. Después la tienda lo ha cambiado y ahora está así. Si no lo habíais hablado, llámanos.`) : "")
      + (v.avisado ? caja("info", `Nos dijiste que algo no está bien el ${esc(cuando(v.avisado))}. Lo miramos y te decimos algo.`) : "") + avisoDuda()
      + (e.act.length ? `<h2>Actualizaciones</h2><ul class="novedades">${e.act.map(x => `<li${x.nov ? ` class="nov"` : ""}><span>${esc(x.t)}</span><small>${esc(cuando(x.f))}</small></li>`).join("")}</ul>` : "")
      + `<h2>${bici ? "Tu bici y lo que se le hace" : "Lo que nos pediste"}</h2>`
      + (puede && !v.confirmado && !v.avisado ? `<p>${v.cambio ? "Hemos cambiado algo desde que lo confirmaste. Míralo y dinos si es correcto." : "Mira si lo que hemos apuntado es correcto."}</p>` : v.confirmado ? `<p class="desde"><small>Lo confirmaste el ${esc(cuando(v.confirmado))}.</small></p>` : "")
      + tabla() + (puede ? botones(!v.confirmado && c !== "EXTRA") : "") + (puede ? "" : `<div class="acciones">${tel()}</div>`));
    if (puede) ponBotones();
  }
  const NOES = [["PRECIO", "Por el precio"], ["PLAZO", "Por el plazo"], ["OTRO_SITIO", "Lo he hecho o comprado en otro sitio"], ["NO_NECESITA", "Ya no lo necesito"], ["OTRO", "Otro motivo"]];
  function pintaPresu(al) {
    const m = { pide: "PRESU" };
    pon("Tu presupuesto", al + avisoDuda() + (v.caducado ? caja("aviso", "Se ha pasado la fecha hasta la que manteníamos el precio. Escríbenos o llámanos y te lo actualizamos.") : `<p>${v.taller ? "Esto es lo que le haríamos a tu bici y lo que cuesta." : "Esto es lo que nos pediste y lo que cuesta."} Dinos si seguimos adelante.</p>`)
      + tabla() + `<div class="acciones">${v.caducado ? "" : `<button class="btn grande" id="si">Acepto el presupuesto</button>`}<button class="btn secundario grande" id="no">Tengo una duda o quiero cambiar algo</button><button class="btn secundario grande" id="nada">No me interesa</button></div>
      ${escribe("¿Qué quieres preguntar o cambiar?", "Enviar a la tienda")}<form id="f-nada" hidden><fieldset><legend>¿Por qué no te interesa? Puedes dejarlo en blanco</legend>${NOES.map(x => `<label class="op"><input type="radio" name="no" value="${x[0]}">${x[1]}</label>`).join("")}</fieldset><div class="acciones"><button class="btn grande">Confirmar que no lo quiero</button><button type="button" class="btn secundario grande" id="vuelve">Volver</button></div></form>`);
    const si = $("#si"), n = $("#nada"), fn = $("#f-nada"), A = $("#app .acciones"); if (si) si.onclick = () => responde(Object.assign({ valor: "OK" }, m), si); conCaja(m);
    n.onclick = () => { A.hidden = true; $("#f-no").hidden = true; fn.hidden = false; fn.querySelector("input").focus(); }; $("#vuelve").onclick = () => { fn.hidden = true; A.hidden = false; $("#no").hidden = false; n.focus(); };
    fn.onsubmit = e => { e.preventDefault(); const x = fn.querySelector("input:checked"); responde(Object.assign({ valor: "NO", no: x ? x.value : "" }, m), fn.querySelector("button")); };
  }
  // ---------- Las fotos que la tienda le enseña ----------
  // La página sale primero y las fotos llegan después: en pequeño, y enteras solo si las toca.
  const minis = {}, grandes = {}; let vez = 0;
  const foto = (id, de) => `<button type="button" class="foto" data-foto="${esc(id)}" aria-label="Ver en grande la foto${de ? " de " + esc(de) : ""}">${minis[id] ? `<img src="${esc(minis[id])}" alt="">` : `<span>Cargando la foto</span>`}</button>`;
  const fotosDe = (l, de) => l.length ? `<div class="fotos-c">${l.map(x => foto(x.id, de)).join("")}</div>` : "";
  async function cargaFotos() {
    const l = v.fotos || [], yo = ++vez, sin = t => document.querySelectorAll(".foto").forEach(b => { if (!minis[b.dataset.foto]) { b.disabled = true; b.innerHTML = `<span>${t}</span>`; } });
    document.querySelectorAll(".foto").forEach(b => { b.onclick = () => abreFoto(b); }); if (l.every(x => minis[x.id])) return;
    try { const m = (await pide("recepcionFotos", {})).minis; if (yo !== vez) return; Object.keys(m).forEach(k => { if (/^data:image\/(jpeg|png|webp);base64,/.test(m[k])) minis[k] = m[k]; }); document.querySelectorAll(".foto").forEach(b => { if (minis[b.dataset.foto]) b.innerHTML = `<img src="${esc(minis[b.dataset.foto])}" alt="">`; }); sin("La foto aún se está subiendo. Vuelve a abrir el enlace en un rato."); }
    catch (e) { if (yo === vez) sin("No se ha podido cargar la foto."); }
  }
  async function abreFoto(b) {
    const id = b.dataset.foto; if (!minis[id]) return; let d = $("#ver-foto"); if (!d) { d = document.createElement("dialog"); d.id = "ver-foto"; document.body.append(d); d.onclick = e => { if (e.target === d || e.target.closest("button")) d.close(); }; }
    d.setAttribute("aria-label", "Foto en grande"); d.innerHTML = `<img src="${esc(grandes[id] || minis[id])}" alt=""><p role="status">${grandes[id] ? "" : "Cargando en grande…"}</p><button type="button" class="btn secundario grande">Cerrar</button>`; d.showModal();
    if (grandes[id]) return; const i = d.querySelector("img");
    try { grandes[id] = "data:image/jpeg;base64," + (await pide("recepcionFoto", { id })).base64; if (i.isConnected) { i.src = grandes[id]; d.querySelector("p").textContent = ""; } } catch (e) { if (i.isConnected) d.querySelector("p").textContent = e.message; }
  }
  function pintaExtra(al) {
    const m = { pide: "EXTRA" }, l = v.extras.filter(x => x.falta), antes = v.datos.importe + suma(v.extras.filter(x => !x.falta)), uno = l.length === 1, todo = l.map(x => x.k), F = v.fotos || [], deUna = k => uno ? [] : F.filter(x => x.ks.length === 1 && x.ks[0] === k), deTodo = uno ? F : F.filter(x => x.ks.length > 1);
    pon("Hemos visto algo más en tu bici", al + avisoDuda() + (v.nota ? `<p>${esc(v.nota)}</p>` : `<p>Al ponernos con ella ha salido esto. No lo hacemos hasta saber qué quieres.</p>`)
      + fotosDe(deTodo) + `<ul class="nuevas">${l.map(x => `<li>${uno ? "" : `<input type="checkbox" value="${esc(x.k)}" id="x-${esc(x.k)}" hidden>`}<label for="x-${esc(x.k)}"><span>${esc(x.n)}${x.c > 1 ? ` (${x.c})` : ""}${x.z ? `<small>Pieza</small>` : ""}</span><span>${eur(x.p * x.c)}</span></label>${fotosDe(deUna(x.k), x.n)}</li>`).join("")}</ul>
      <dl class="cuenta"><div><dt>Lo que ya estaba previsto</dt><dd>${eur(antes)}</dd></div><div><dt>Lo nuevo</dt><dd id="mas">${eur(suma(l))}</dd></div><div class="total"><dt>Total, IVA incluido</dt><dd id="tot">${eur(antes + suma(l))}</dd></div></dl>${v.datos.entrega ? `<p>Entrega prevista: ${esc(dia(v.datos.entrega))}.</p>` : ""}
      <div class="acciones" id="b1"><button class="btn grande" id="si">${uno ? "Sí, hacedlo" : "Sí, hacedlo todo"}</button>${uno ? "" : `<button class="btn secundario grande" id="parte">Elegir solo una parte</button>`}<button class="btn secundario grande" id="nada">No, solo lo que ya estaba</button><button class="btn secundario grande" id="no">Tengo una duda</button></div>
      <div class="acciones" id="b2" hidden><button class="btn grande" id="esto">Hacer solo lo marcado</button><button class="btn secundario grande" id="vuelve">Volver</button></div>${escribe("¿Qué quieres preguntar?", "Enviar a la tienda")}
      <details><summary>Ver lo que ya estaba previsto</summary>${tabla()}</details>`);
    if (F.length) cargaFotos();
    const manda = (si, b) => responde(Object.assign({ valor: "OK", si }, m), b), cs = [...document.querySelectorAll(".nuevas input")], cuenta = x => { $("#mas").textContent = eur(x); $("#tot").textContent = eur(antes + x); };
    const marca = () => cuenta(suma(l.filter(x => cs.some(i => i.checked && i.value === x.k)))), modo = p => { $("#b1").hidden = p; $("#b2").hidden = !p; $("#f-no").hidden = true; $("#no").hidden = false; cs.forEach(i => { i.hidden = !p; i.checked = false; }); if (p) { marca(); cs[0].focus(); } else cuenta(suma(l)); };
    $("#si").onclick = () => manda(todo, $("#si")); $("#nada").onclick = () => manda([], $("#nada")); conCaja(m); cs.forEach(i => { i.onchange = marca; });
    if (!uno) { $("#parte").onclick = () => modo(true); $("#vuelve").onclick = () => modo(false); $("#esto").onclick = () => { const k = cs.filter(i => i.checked).map(i => i.value); if (!k.length) return P.toast("Marca al menos una cosa, o vuelve y pulsa «No, solo lo que ya estaba».", 6000); manda(k, $("#esto")); }; }
  }
  async function responde(x, b) {
    if (ocupado) return; ocupado = true; const t = b.textContent; b.disabled = true; b.textContent = "Enviando…";
    try { const n = await pide("recepcionResponder", Object.assign({ huella: v.huella }, x)); v = Object.assign({ extras: [], pide: "RECEP", taller: true, dentro: true }, n); if (!x.pide && x.valor === "OK" && !n.cambiado) v.contesto = "RECEP"; cargado = Date.now(); pinta(n.ya ? "Ya nos había llegado tu primera respuesta. Así está ahora. Si no es lo que quieres, llámanos." : n.cambiado ? "La tienda acaba de cambiar algo. Míralo otra vez antes de contestar." : ""); if (n.cambiado && x.texto && $("#no")) { $("#no").click(); $("#que").value = x.texto; } window.scrollTo(0, 0); $("#app h1").focus({ preventScroll: true }); }
    catch (e) { b.disabled = false; b.textContent = t; P.toast(e.message, 7000); }
    finally { ocupado = false; }
  }
  function mal(m, otra) { $("#app").innerHTML = `<section class="tarjeta"><h1>${otra ? "No se ha podido abrir" : "Este enlace no se puede abrir"}</h1><p>${esc(m)}</p>${otra ? `<button class="btn grande" id="otra">Probar otra vez</button>` : ""}</section>`; if (otra) $("#otra").onclick = abre; }
  async function abre() {
    if (!r && !DEMO) return mal("Ábrelo desde el mensaje que te mandó la tienda, entero.");
    $("#app").innerHTML = `<section class="tarjeta"><p>Cargando los datos de tu bici…</p></section>`;
    try { v = Object.assign({ extras: [], pide: "RECEP", taller: true, dentro: true }, await pide("recepcionVer")); cargado = Date.now(); pinta(); } catch (e) { mal(e.message, /conexi|servidor|terminando/i.test(e.message)); }
  }
  // Si vuelve a la página al rato, se le enseña lo último. No mientras escribe o elige.
  document.addEventListener("visibilitychange", () => { if (document.hidden || DEMO || ocupado || !v || Date.now() - cargado < 12e4 || document.querySelector("#f-no:not([hidden]), #f-nada:not([hidden]), #b2:not([hidden])")) return; cargado = Date.now(); pide("recepcionVer").then(n => { if (!ocupado) { v = Object.assign({ extras: [], pide: "RECEP", taller: true, dentro: true }, n); pinta(); } }).catch(e => { if (!ocupado && !/conexi|servidor|demasiad/i.test(e.message)) mal(e.message, /terminando/i.test(e.message)); }); });
  window.addEventListener("hashchange", () => location.reload());
  abre();
})();
