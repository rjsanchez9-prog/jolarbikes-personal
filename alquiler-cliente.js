/* Lo que abre el cliente del alquiler: su reserva, las condiciones y la fianza. Las acepta aquí, en su móvil o en la pantalla de la tienda. */
(function () {
  "use strict";
  const P = window.Portal, esc = P.esc, $ = s => document.querySelector(s), DEMO = /[?&]demo=1/.test(location.search);
  const r = ((location.hash.match(/r=([A-Za-z0-9_-]+\.\d+\.[a-f0-9]{32})/) || [])[1]) || "";
  const eur = c => { const [e, d] = (Math.abs(c) / 100).toFixed(2).split("."); return e.replace(/\B(?=(\d{3})+(?!\d))/g, ".") + (d === "00" ? "" : "," + d) + " €"; };
  const dia = k => new Date(k + "T12:00:00").toLocaleDateString("es-ES", { weekday: "long", day: "numeric", month: "long" });
  const cuando = x => new Date(x).toLocaleString("es-ES", { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" });
  const mas = (n, h) => { const x = new Date(); x.setDate(x.getDate() + n); return x.getFullYear() + "-" + String(x.getMonth() + 1).padStart(2, "0") + "-" + String(x.getDate()).padStart(2, "0"); };
  const EN_TIENDA = /[#&]p=1/.test(location.hash);
  let v = null, escrito = {}, pad = null;
  const ejemplo = () => ({ tienda: "Bicis El Molino", telefono: "600 000 000", responsable: "Bicis El Molino", emailDatos: "", nombre: "Lucía", estado: "RESERVADA", marca: "Scott", modelo: "Scale 60", talla: "M", foto: "https://jolarbikes.com/wp-content/uploads/2026/12/scott-scale-60-arctic-green-4275798512.UNICA_.1-ajustada.webp", d: mas(1), h: mas(3), dias: 3, alquiler: 9000, extras: [{ n: "Casco", c: 1, t: 900 }], total: 9900, pide: 15000, condiciones: "Condiciones de ejemplo para la demostración.\n\nLa fianza se devuelve cuando la bici vuelve en el mismo estado.", huella: "demo", aceptado: "" });
  const tel = () => { const n = String(v && v.telefono || "").replace(/[^\d+]/g, ""); return n.length >= 9 && !DEMO ? `<a class="btn secundario grande" href="tel:${esc(n)}">Llamar a la tienda</a>` : ""; };
  const fila = (a, b, c) => b ? `<div${c ? ` class="${c}"` : ""}><dt>${a}</dt><dd>${b}</dd></div>` : "";
  const TITULO = { ENTREGADA: "Que la disfrutes", DEVUELTA: "Bici devuelta", ANULADA: "Esta reserva está anulada", NO_RECOGIDA: "Esta reserva ya no está activa" };
  function pinta(aviso) {
    const viva = v.estado === "RESERVADA" || v.estado === "ENTREGADA", pide = viva && !v.aceptado; $("#tienda").textContent = v.tienda; document.title = "Tu reserva · " + v.tienda;
    $("#app").innerHTML = `<section class="tarjeta"><h1>${v.aceptado && v.estado === "RESERVADA" ? "Todo listo" : TITULO[v.estado] || "Tu reserva" + (v.nombre ? ", " + esc(v.nombre) : "")}</h1>${aviso ? `<p class="aviso" role="alert">${esc(aviso)}</p>` : ""}${v.aceptado ? `<p>${v.firmado ? "Firmaste el contrato" : "Aceptaste las condiciones"} el ${esc(cuando(v.aceptado))}.${EN_TIENDA ? " Gracias. Ya puedes devolver esta pantalla a quien te atiende." : v.estado === "RESERVADA" ? " Trae el documento de identidad cuando vengas a por la bici." : ""}</p>${EN_TIENDA ? `<div class="acciones"><button type="button" class="btn grande" id="volver">Volver al alquiler</button></div>` : ""}` : pide ? `<p>Revisa los datos, lee las condiciones y firma abajo.${EN_TIENDA ? "" : " Así, al recogerla, solo queda entregarte la bici."}</p>` : ""}
      ${v.foto && /\.(webp|jpe?g|png)$/i.test(v.foto) ? `<img class="bici" src="${esc(v.foto)}" alt="">` : ""}<dl>${fila("Bici", esc([v.marca, v.modelo].filter(Boolean).join(" ")))}${fila("Talla", esc(v.talla))}${fila("Recogida", esc(dia(v.d)))}${fila("Devolución", esc(dia(v.h)))}${fila("Alquiler, " + v.dias + (v.dias === 1 ? " día" : " días"), eur(v.alquiler))}${v.extras.map(e => fila(esc(e.n) + (e.c > 1 ? " x " + e.c : ""), e.t ? eur(e.t) : "Incluido")).join("")}${fila("Total, IVA incluido", eur(v.total), "total")}${v.pide ? fila("Fianza, aparte", eur(v.pide)) : ""}</dl>${v.pide && pide ? `<p class="pie-datos">La fianza se deja al recoger la bici y se devuelve al traerla.</p>` : ""}
      <h2 id="c-t">Condiciones del alquiler</h2><div class="cond" tabindex="0" role="region" aria-labelledby="c-t">${esc(v.condiciones)}</div>
      ${pide ? `<form id="f" novalidate><label>Nombre y apellidos<input name="nombre" maxlength="120" autocomplete="name" value="${esc(escrito.nombre || "")}"></label><label>DNI, NIE o pasaporte<input name="dni" maxlength="20" autocomplete="off" autocapitalize="characters" value="${esc(escrito.dni || "")}"></label><label>Dirección<input name="dir" maxlength="200" autocomplete="street-address" value="${esc(escrito.dir || "")}"></label><label class="acepto"><input type="checkbox" name="acepto"><span>He leído las condiciones y las acepto${v.pide ? ", con una fianza de " + eur(v.pide) : ""}.</span></label><p class="firma-t" id="firma-t">Tu firma</p><div id="firma" role="group" aria-labelledby="firma-t"></div><button type="button" class="borra" id="borra">Borrar la firma</button><div class="acciones"><button class="btn grande" id="acepta">Firmar y aceptar</button>${tel()}</div></form>` : `<div class="acciones">${tel()}</div>`}
      <p class="pie-datos">${esc(v.responsable || v.tienda)} usa estos datos para gestionar el alquiler.${v.emailDatos ? " Para verlos, corregirlos o borrarlos, escribe a " + esc(v.emailDatos) + "." : ""}</p></section>`;
    if ($("#volver")) $("#volver").onclick = () => { window.close(); setTimeout(() => history.back(), 250); };
    const f = $("#f"); if (!f) return; pad = P.PanelFirma($("#firma")); $("#borra").onclick = () => pad.limpiar();
    f.onsubmit = async e => {
      e.preventDefault(); const c = f.elements, b = $("#acepta"); escrito = { nombre: c.nombre.value.trim(), dni: c.dni.value.trim(), dir: c.dir.value.trim() };
      if (escrito.nombre.length < 5) { c.nombre.focus(); return P.toast("Escribe tu nombre y apellidos."); } if (escrito.dni.length < 5) { c.dni.focus(); return P.toast("Escribe tu DNI, NIE o pasaporte."); } if (!c.acepto.checked) { c.acepto.focus(); return P.toast("Marca la casilla para aceptar las condiciones."); } if (pad.vacia()) { $("#firma").scrollIntoView({ block: "center" }); return P.toast("Firma en el recuadro."); }
      b.disabled = true; b.textContent = "Enviando…";
      try { if (DEMO) { v.aceptado = new Date().toISOString(); v.firmado = true; } else v = await P.api("alquilerAceptar", Object.assign({ r, huella: v.huella, acepto: true, trazo: pad.jpeg() }, escrito)); pinta(v.cambiado ? "La tienda acaba de cambiar algo de la reserva. Míralo otra vez antes de aceptar." : ""); scrollTo(0, 0); }
      catch (x) { b.disabled = false; b.textContent = "Firmar y aceptar"; P.toast(x.message, 7000); }
    };
  }
  function mal(m, otra) { $("#app").innerHTML = `<section class="tarjeta"><h1>${otra ? "No se ha podido abrir" : "Este enlace no se puede abrir"}</h1><p>${esc(m)}</p>${otra ? `<button class="btn grande" id="otra">Probar otra vez</button>` : ""}</section>`; if (otra) $("#otra").onclick = abre; }
  async function abre() {
    if (!r && !DEMO) return mal("Ábrelo desde el mensaje que te mandó la tienda, entero.");
    $("#app").innerHTML = `<section class="tarjeta"><p>Abriendo tu reserva…</p></section>`;
    try { v = DEMO ? ejemplo() : await P.api("alquilerVer", { r }); pinta(); } catch (e) { mal(e.message, /conexi|servidor|terminando/i.test(e.message)); }
  }
  window.addEventListener("hashchange", () => location.reload());
  abre();
})();
