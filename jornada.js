/* Fichaje del trabajador: email + PIN una sola vez, después una sesión corta (15 min sin uso);
   entrada, pausa, reanudar, salida; resumen del día y del mes. El PIN no se guarda en la página. */
(function () {
  "use strict";
  const P = window.Portal;
  const $ = P.$;
  const estado = { email: "", sesion: "", nombre: "", hoy: [], mes: null, reloj: null };

  const TIPOS = { ENTRADA: "Entrada", PAUSA: "Inicio de pausa", REANUDAR: "Fin de pausa", SALIDA: "Salida" };

  function mostrar(id) { P.$$("main > section").forEach(s => s.classList.add("oculto")); $("#" + id).classList.remove("oculto"); }

  async function entrar() {
    const email = $("#email").value.trim().toLowerCase(), pin = $("#pin").value.trim();
    const err = $("#id-error");
    if (!email || !/^\d{4}$/.test(pin)) { err.textContent = "Escribe tu email y un PIN de 4 cifras."; err.classList.remove("oculto"); return; }
    err.classList.add("oculto");
    const btn = $("#btn-entrar");
    P.ocupado(btn, true, "Comprobando");
    try {
      const r = await P.api("miJornada", { email: email, pin: pin, mes: mesActual() });
      estado.email = email; estado.sesion = r.sesion || ""; estado.nombre = r.nombre;
      if ($("#recordar").checked) P.almacen.set("email", email); else P.almacen.del("email");
      $("#pin").value = "";
      pintar(r);
      mostrar("p-fichar");
    } catch (e) { err.textContent = e.message; err.classList.remove("oculto"); }
    P.ocupado(btn, false);
  }

  function cerrarSesion(aviso) {
    estado.sesion = ""; clearInterval(estado.reloj);
    P.$$("#p-fichar .btn").forEach(b => P.ocupado(b, false));
    const err = $("#id-error");
    if (aviso) { err.textContent = aviso; err.classList.remove("oculto"); } else err.classList.add("oculto");
    mostrar("p-identificar"); $("#pin").focus();
  }

  function mesActual() { const d = new Date(); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0"); }

  function situacion(hoy) {
    // Devuelve el estado actual a partir de los registros del día (ordenados por hora).
    let s = "SIN_FICHAR";
    hoy.forEach(r => {
      if (r.tipo === "ENTRADA") s = "TRABAJANDO";
      else if (r.tipo === "PAUSA") s = "EN_PAUSA";
      else if (r.tipo === "REANUDAR") s = "TRABAJANDO";
      else if (r.tipo === "SALIDA") s = "CERRADA";
    });
    return s;
  }

  function minutosHoy(hoy) {
    let total = 0, inicio = null;
    hoy.forEach(r => {
      const t = new Date(r.hora).getTime();
      if (r.tipo === "ENTRADA" || r.tipo === "REANUDAR") inicio = t;
      else if ((r.tipo === "PAUSA" || r.tipo === "SALIDA") && inicio !== null) { total += (t - inicio) / 60000; inicio = null; }
    });
    if (inicio !== null) total += (Date.now() - inicio) / 60000;
    return total;
  }

  function pintar(r) {
    estado.hoy = r.hoy || [];
    estado.mes = r.mes || null;
    $("#f-nombre").textContent = r.nombre;
    $("#f-fecha").textContent = P.fechaLarga(new Date());
    const s = situacion(estado.hoy);
    const textos = { SIN_FICHAR: "Todavía no has fichado hoy", TRABAJANDO: "Trabajando", EN_PAUSA: "En pausa", CERRADA: "Jornada cerrada" };
    $("#f-estado").textContent = textos[s];
    const botones = $("#f-botones"); botones.innerHTML = "";
    const def = {
      SIN_FICHAR: [["ENTRADA", "Entrada", "ok"]],
      TRABAJANDO: [["PAUSA", "Pausa", "aviso"], ["SALIDA", "Salida", ""]],
      EN_PAUSA: [["REANUDAR", "Reanudar", "ok"], ["SALIDA", "Salida", ""]],
      CERRADA: [["ENTRADA", "Nueva entrada", "ok"]]
    }[s];
    def.forEach(([tipo, texto, clase]) => botones.appendChild(P.el("button", { class: "btn " + clase, text: texto, onclick: e => fichar(tipo, e.currentTarget) })));
    if (s === "CERRADA") { $("#f-aviso").textContent = "Si vuelves a trabajar hoy (por ejemplo, turno partido), registra una nueva entrada."; $("#f-aviso").classList.remove("oculto"); }
    else $("#f-aviso").classList.add("oculto");

    const tb = $("#f-hoy"); tb.innerHTML = "";
    estado.hoy.forEach(reg => tb.appendChild(P.el("tr", {}, [
      P.el("td", { text: P.horaCorta(reg.hora) }),
      P.el("td", { text: TIPOS[reg.tipo] || reg.tipo }),
      P.el("td", { text: reg.origen === "ADMIN" ? "Corrección de administración" : "Tú" })
    ])));
    if (!estado.hoy.length) tb.appendChild(P.el("tr", {}, [P.el("td", { colspan: 3, class: "peq", text: "Sin registros hoy." })]));
    actualizarReloj();
    clearInterval(estado.reloj);
    estado.reloj = setInterval(actualizarReloj, 30000);
    pintarMes();
  }

  function actualizarReloj() {
    const min = minutosHoy(estado.hoy);
    $("#f-reloj").textContent = P.minutosATexto(min);
    $("#f-hoy-total").textContent = "Tiempo trabajado hoy: " + P.minutosATexto(min) + ".";
  }

  function pintarMes() {
    const m = estado.mes; const tb = $("#f-mes-tabla"); tb.innerHTML = "";
    if (!m) return;
    (m.dias || []).forEach(d => tb.appendChild(P.el("tr", {}, [
      P.el("td", { text: P.fechaCorta(d.fecha) }),
      P.el("td", { text: d.entrada ? P.horaCorta(d.entrada) : "" }),
      P.el("td", { text: d.salida ? P.horaCorta(d.salida) : "" }),
      P.el("td", { text: d.pausaMin ? P.minutosATexto(d.pausaMin) : "" }),
      P.el("td", { class: "num", text: P.minutosATexto(d.trabajadoMin) }),
      P.el("td", {}, [d.incidencia ? P.el("span", { class: "chip aviso", text: d.incidencia }) : null])
    ])));
    $("#f-mes-total").textContent = "Total del mes: " + P.minutosATexto(m.totalMin || 0) + " en " + (m.dias || []).length + " día(s).";
  }

  async function fichar(tipo, btn) {
    P.ocupado(btn, true, "Registrando");
    try {
      const r = await P.api("fichar", { sesion: estado.sesion, tipo: tipo, mes: mesActual(), dispositivo: navigator.userAgent });
      P.toast(TIPOS[tipo] + " registrada a las " + P.horaCorta(r.hora) + ".");
      pintar(r);
    } catch (e) { P.toast(e.message, 6000); P.ocupado(btn, false); }
  }

  async function cambiarMes() {
    const mes = $("#f-mes").value;
    if (!mes) return;
    try {
      const r = await P.api("miJornada", { sesion: estado.sesion, mes: mes });
      estado.mes = r.mes; pintarMes();
    } catch (e) { P.toast(e.message, 6000); }
  }

  async function olvide(btn) {
    const email = $("#email").value.trim().toLowerCase();
    const err = $("#id-error");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { err.textContent = "Escribe primero tu email."; err.classList.remove("oculto"); $("#email").focus(); return; }
    err.classList.add("oculto");
    P.ocupado(btn, true, "Enviando");
    try {
      const r = await P.api("olvidePin", { email: email });
      const ok = $("#olvide-ok"); ok.textContent = r.mensaje; ok.classList.remove("oculto");
    } catch (e) { err.textContent = e.message; err.classList.remove("oculto"); }
    P.ocupado(btn, false);
  }

  async function corregir(btn) {
    const fecha = $("#c-fecha").value, texto = $("#c-texto").value.trim();
    const err = $("#c-error");
    if (!fecha || texto.length < 5) { err.textContent = "Indica el día y explica qué hay que corregir."; err.classList.remove("oculto"); return; }
    err.classList.add("oculto");
    P.ocupado(btn, true, "Enviando");
    try {
      await P.api("solicitarCorreccion", { sesion: estado.sesion, fecha: fecha, texto: texto });
      $("#c-texto").value = "";
      P.toast("Solicitud enviada. Recibirás un acuse por email.", 6000);
    } catch (e) { err.textContent = e.message; err.classList.remove("oculto"); }
    P.ocupado(btn, false);
  }

  document.addEventListener("DOMContentLoaded", () => {
    $("#btn-olvide").addEventListener("click", e => olvide(e.currentTarget));
    $("#btn-corregir").addEventListener("click", e => corregir(e.currentTarget));
    $("#c-fecha").value = new Date().toISOString().slice(0, 10);
    $("#c-fecha").max = new Date().toISOString().slice(0, 10);
    $("#email").value = P.almacen.get("email", "") || "";
    $("#f-mes").value = mesActual();
    $("#btn-entrar").addEventListener("click", entrar);
    $("#pin").addEventListener("keydown", e => { if (e.key === "Enter") entrar(); });
    $("#btn-salir").addEventListener("click", () => { if (estado.sesion) P.api("jornadaSalir", { sesion: estado.sesion }).catch(() => {}); cerrarSesion(""); });
    P.alCaducar = () => cerrarSesion("Por seguridad, la sesión se cierra tras 15 minutos sin uso. Vuelve a escribir tu PIN.");
    $("#f-mes").addEventListener("change", cambiarMes);
    if (P.modoDemo()) { $("#id-error").textContent = "La web no está conectada al servidor todavía."; $("#id-error").classList.remove("oculto"); }
  });
})();
