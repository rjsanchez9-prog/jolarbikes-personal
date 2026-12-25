/* Lo que abre el cliente desde el WhatsApp al dejar su bici: mira lo apuntado y lo confirma, o dice qué no está bien. */
(function () {
  "use strict";
  const P = window.Portal, esc = P.esc, $ = s => document.querySelector(s), DEMO = /[?&]demo=1/.test(location.search);
  const r = ((location.hash.match(/r=([A-Za-z0-9_-]+\.\d+\.[a-f0-9]{32})/) || [])[1]) || "";
  const eur = c => { const [e, d] = (Math.abs(c) / 100).toFixed(2).split("."); return e.replace(/\B(?=(\d{3})+(?!\d))/g, ".") + (d === "00" ? "" : "," + d) + " €"; };
  const dia = k => new Date(k + "T12:00:00").toLocaleDateString("es-ES", { weekday: "long", day: "numeric", month: "long" });
  const cuando = x => new Date(x).toLocaleString("es-ES", { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" });
  let v = null, ocupado = false;

  const ejemplo = () => { const e = new Date(Date.now() + 2 * 864e5); while (e.getDay() % 6 === 0) e.setDate(e.getDate() + 1); const z = n => String(n).padStart(2, "0"); return { tienda: "Bicis El Molino", telefono: "600 000 000", responsable: "Bicis El Molino", emailDatos: "", huella: "demo", confirmado: "", avisado: "", datos: { texto: "Revisión general y cambio de cadena", bici: "Scott Aspect 950 negra", serie: "", trabajos: [{ n: "Revisión general", p: 6000, c: 1 }, { n: "Cambiar la cadena", p: 1200, c: 1 }], importe: 7200, maximo: 9000, entrega: e.getFullYear() + "-" + z(e.getMonth() + 1) + "-" + z(e.getDate()), entregaHora: "18:00", deja: "Luces, Candado", llega: "Arañazo en la vaina derecha" } }; };
  async function pide(accion, mas) {
    if (!DEMO) return P.api(accion, Object.assign({ r }, mas));
    v = v || ejemplo(); if (mas) { v.confirmado = mas.valor === "OK" ? new Date().toISOString() : ""; v.avisado = mas.valor === "OK" ? "" : new Date().toISOString(); } return v;
  }
  const tel = () => { const n = String(v && v.telefono || "").replace(/[^\d+]/g, ""); return n.length >= 9 && !DEMO ? `<a class="btn secundario grande" href="tel:${esc(n)}">Llamar a la tienda</a>` : ""; };
  const fila = (t, x) => x ? `<div><dt>${t}</dt><dd>${x}</dd></div>` : "";
  function tabla() {
    const d = v.datos, l = d.trabajos, precio = l.length ? `<ul>${l.map(x => `<li><span>${esc(x.n)}${x.c > 1 ? ` (${x.c})` : ""}</span><span>${eur(x.p * x.c)}</span></li>`).join("")}<li class="total"><span>Total, IVA incluido</span><span>${eur(d.importe)}</span></li></ul>` : d.importe ? `${eur(d.importe)}, IVA incluido` : "Por confirmar";
    return `<dl>${fila("Bici", esc(d.bici))}${fila("Número de serie", esc(d.serie))}${fila("Qué hay que hacerle", esc(d.texto))}${fila(l.length ? "Trabajos y precio" : "Precio aproximado", precio)}${fila("Te llamamos antes si pasa de", d.maximo ? eur(d.maximo) : "")}${fila("Entrega prevista", d.entrega ? esc(dia(d.entrega).replace(/^./, x => x.toUpperCase()) + (d.entregaHora ? ", a las " + d.entregaHora : "")) : "Por confirmar")}${fila("Dejas con la bici", esc(d.deja) || "Nada más apuntado")}${fila("Cómo llega", esc(d.llega) || "Sin golpes ni daños apuntados")}</dl>`;
  }
  function pinta(aviso) {
    $("#tienda").textContent = v.tienda || ""; document.title = "Tu bici en el taller" + (v.tienda ? " · " + v.tienda : "");
    const ya = v.confirmado;
    $("#app").innerHTML = `<section class="tarjeta"><h1 tabindex="-1">${ya ? "Confirmado, gracias" : "¿Está todo bien?"}</h1>
      ${aviso ? `<div class="aviso-caja aviso" role="alert">${esc(aviso)}</div>` : ""}
      ${ya ? `<div class="aviso-caja ok">Lo confirmaste el ${esc(cuando(ya))}. No tienes que hacer nada más.</div>` : v.avisado ? `<div class="aviso-caja info">Nos dijiste que algo no está bien el ${esc(cuando(v.avisado))}. Lo miramos y te decimos algo. Si ya está arreglado, confírmalo abajo.</div>` : `<p>Esto es lo que hemos apuntado al dejar tu bici. Míralo y dinos si es correcto.</p>`}
      ${tabla()}
      <div class="acciones">${ya ? "" : `<button class="btn grande" id="si">Está todo bien</button>`}<button class="btn secundario grande" id="no">Hay algo que no está bien</button></div>
      <form id="f-no" hidden><label for="que"><strong>¿Qué no está bien?</strong></label><textarea id="que" rows="3" maxlength="300" required></textarea><div class="acciones"><button class="btn grande">Enviar a la tienda</button>${tel()}</div></form>
      <p class="pie-datos">${v.responsable ? `${esc(v.responsable)} usa estos datos y tu respuesta para gestionar la reparación.` : ""}${v.emailDatos ? ` Para consultarlos o borrarlos: ${esc(v.emailDatos)}.` : ""}</p></section>`;
    const si = $("#si"), no = $("#no"), f = $("#f-no");
    if (si) si.onclick = () => responde({ valor: "OK" }, si);
    no.onclick = () => { no.hidden = true; f.hidden = false; $("#que").focus(); };
    f.onsubmit = e => { e.preventDefault(); const t = $("#que").value.trim(); if (t) responde({ valor: "CAMBIO", texto: t }, f.querySelector("button")); };
  }
  async function responde(x, b) {
    if (ocupado) return; ocupado = true; const t = b.textContent; b.disabled = true; b.textContent = "Enviando…";
    try { const n = await pide("recepcionResponder", Object.assign({ huella: v.huella }, x)); v = n; pinta(n.cambiado ? "La tienda acaba de cambiar algo. Míralo otra vez antes de contestar." : ""); if (n.cambiado && x.texto) { $("#no").click(); $("#que").value = x.texto; } window.scrollTo(0, 0); $("#app h1").focus({ preventScroll: true }); }
    catch (e) { b.disabled = false; b.textContent = t; P.toast(e.message, 7000); }
    finally { ocupado = false; }
  }
  function mal(m, otra) { $("#app").innerHTML = `<section class="tarjeta"><h1>${otra ? "No se ha podido abrir" : "Este enlace no se puede abrir"}</h1><p>${esc(m)}</p>${otra ? `<button class="btn grande" id="otra">Probar otra vez</button>` : ""}</section>`; if (otra) $("#otra").onclick = abre; }
  async function abre() {
    if (!r && !DEMO) return mal("Ábrelo desde el mensaje que te mandó la tienda, entero.");
    $("#app").innerHTML = `<section class="tarjeta"><p>Cargando los datos de tu bici…</p></section>`;
    try { v = await pide("recepcionVer"); pinta(); } catch (e) { mal(e.message, /conexi|servidor/i.test(e.message)); }
  }
  window.addEventListener("hashchange", () => location.reload());
  abre();
})();
