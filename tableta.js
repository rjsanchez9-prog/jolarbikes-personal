/* Tableta compartida del centro: cada persona ficha con su código y su PIN.
   La tableta se activa una vez con el enlace que crea administración (el token va tras "#" y no viaja en las peticiones a la web).
   No se guarda nada de las personas en el aparato; tras cada fichaje vuelve a la pantalla inicial. */
(function () {
  "use strict";
  const P = window.Portal;
  const $ = P.$;
  const T = { token: "", codigo: "", pin: "", paso: "codigo", volver: null };
  const TEXTOS = { ENTRADA: ["Entrada", "ok"], PAUSA: ["Pausa", "aviso"], REANUDAR: ["Reanudar", "ok"], SALIDA: ["Salida", ""] };
  const ESTADOS = { SIN_FICHAR: "Todavía no has fichado hoy", TRABAJANDO: "Trabajando", EN_PAUSA: "En pausa", CERRADA: "Jornada cerrada" };

  function ver(id) { ["p-error", "p-codigo", "p-fichar", "p-hecho"].forEach(x => { $("#" + x).hidden = x !== id; }); }
  function reloj() {
    const d = new Date();
    $("#t-reloj").firstChild.textContent = d.toLocaleTimeString("es-ES", { hour: "2-digit", minute: "2-digit" });
    $("#t-fecha").textContent = P.fechaLarga(d);
  }
  function reiniciar(aviso) {
    clearTimeout(T.volver);
    T.codigo = ""; T.pin = ""; T.paso = "codigo";
    pintarPantalla();
    const a = $("#t-aviso");
    if (aviso) { a.textContent = aviso; a.classList.remove("oculto"); } else a.classList.add("oculto");
    ver("p-codigo");
  }
  function pintarPantalla() {
    $("#t-paso").textContent = T.paso === "codigo" ? "Escribe tu código de fichaje" : "Ahora tu PIN de 4 cifras";
    $("#t-pantalla").textContent = T.paso === "codigo" ? T.codigo : "•".repeat(T.pin.length);
  }
  async function tecla(v) {
    $("#t-aviso").classList.add("oculto");
    if (v === "borrar") { if (T.paso === "pin" && !T.pin) T.paso = "codigo"; else if (T.paso === "pin") T.pin = T.pin.slice(0, -1); else T.codigo = T.codigo.slice(0, -1); pintarPantalla(); return; }
    if (v === "ok") { if (T.paso === "codigo" && T.codigo.length >= 3) { T.paso = "pin"; pintarPantalla(); } return; }
    if (T.paso === "codigo") { if (T.codigo.length < 8) T.codigo += v; pintarPantalla(); return; }
    if (T.pin.length < 4) T.pin += v;
    pintarPantalla();
    if (T.pin.length === 4) await identificar();
  }
  async function identificar() {
    try {
      const r = await P.api("tabletaIdentificar", { dispositivo: T.token, codigo: T.codigo, pin: T.pin });
      pintarPersona(r);
    } catch (e) { reiniciar(e.message); }
  }
  function pintarPersona(r) {
    $("#t-nombre").textContent = "Hola, " + r.nombre;
    $("#t-estado").textContent = ESTADOS[r.estado] || "";
    const b = $("#t-botones"); b.innerHTML = "";
    (r.permitidos || []).forEach(tipo => b.appendChild(P.el("button", { class: "btn grande " + TEXTOS[tipo][1], text: r.estado === "CERRADA" && tipo === "ENTRADA" ? "Nueva entrada" : TEXTOS[tipo][0], onclick: e => fichar(tipo, e.currentTarget) })));
    const tb = $("#t-hoy"); tb.innerHTML = "";
    (r.hoy || []).forEach(x => tb.appendChild(P.el("tr", {}, [P.el("td", { text: P.horaCorta(x.hora) }), P.el("td", { text: (TEXTOS[x.tipo] || [x.tipo])[0] })])));
    ver("p-fichar");
    clearTimeout(T.volver); T.volver = setTimeout(() => reiniciar(""), 30000);
  }
  async function fichar(tipo, btn) {
    clearTimeout(T.volver);
    P.ocupado(btn, true, "Registrando");
    try {
      const r = await P.api("tabletaFichar", { dispositivo: T.token, codigo: T.codigo, pin: T.pin, tipo: tipo });
      $("#t-hecho-titulo").textContent = TEXTOS[tipo][0] + " registrada";
      $("#t-hecho-texto").textContent = r.nombre + " · " + P.horaCorta(r.hora);
      if (r.olvido) $("#t-hecho-texto").textContent += ". El " + P.fechaDeClave(r.olvido).toLocaleDateString("es-ES", { weekday: "long", day: "numeric", month: "long" }) + " no fichaste la salida: entra en tu portal e indica tu horario.";
      ver("p-hecho");
      T.volver = setTimeout(() => reiniciar(""), r.olvido ? 10000 : 4000);
    } catch (e) { reiniciar(e.message); }
  }
  function errorFatal(m) { $("#t-error-texto").textContent = m; ver("p-error"); }

  document.addEventListener("DOMContentLoaded", async () => {
    reloj(); setInterval(reloj, 15000);
    const teclado = $("#t-teclado");
    ["1", "2", "3", "4", "5", "6", "7", "8", "9", "borrar", "0", "ok"].forEach(v => teclado.appendChild(P.el("button", { type: "button", text: v === "borrar" ? "Borrar" : v === "ok" ? "Seguir" : v, style: v.length > 1 ? "font-size:1.1rem" : "", onclick: () => tecla(v) })));
    document.addEventListener("keydown", e => { if ($("#p-codigo").hidden) return; if (/^\d$/.test(e.key)) tecla(e.key); else if (e.key === "Backspace") tecla("borrar"); else if (e.key === "Enter") tecla("ok"); });
    $("#t-cancelar").addEventListener("click", () => reiniciar(""));
    // Activación: el enlace trae el token tras "#"; se guarda en el aparato y se quita de la barra de direcciones.
    const h = location.hash.replace(/^#/, "");
    if (/^[A-Za-z0-9_-]{20,}$/.test(h)) { P.almacen.set("tabletaToken", h); history.replaceState(null, "", location.pathname + location.search); }
    T.token = P.almacen.get("tabletaToken", "") || "";
    if (P.modoDemo()) { errorFatal("La web no está conectada al servidor."); return; }
    if (!T.token) { errorFatal("Abre esta página con el enlace de activación que se crea en Administración → Organización → Responsables y tabletas."); return; }
    try {
      const r = await P.api("tabletaInfo", { dispositivo: T.token });
      $("#t-pie").textContent = [r.empresa, r.centro, r.nombre].filter(Boolean).join(" · ");
      reiniciar("");
    } catch (e) { errorFatal(e.message); }
  });
})();
