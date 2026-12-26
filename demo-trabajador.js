/* Demostración de la parte del trabajador (fichar y firmar) con datos inventados.
   Solo actúa con ?demo=1 o ?demo=bikephy: sin eso, este archivo no hace nada. Se carga después de config.js y antes de common.js.
   Sustituye al servidor (nada sale del navegador), no guarda nada en el dispositivo y no pide la ubicación.
   Al recargar la página, todo vuelve a empezar. */
(function () {
  "use strict";
  const Q = new URLSearchParams(location.search);
  const DM = Q.get("demo"), BP = DM === "bikephy" ? window.BPDemo : null;
  if (DM !== "1" && !BP) return;
  const YO = BP ? BP.persona() || BP.PERSONAS.laura : { nombre: "Laura", completo: "Laura Martín Ruiz", mail: "laura@ejemplo.es" }, EMPRESA = BP ? "BIKE PHILOSOPHY (DEMOSTRACIÓN)" : "EMPRESA DE EJEMPLO S.L.";
  window.DEMO_Q = BP ? "demo=bikephy&como=" + YO.id : "demo=1";
  // Tras firmar en la demostración, la página de fichar ya no enseña documentos pendientes.
  let firmado = false; try { firmado = sessionStorage.getItem("zuuma_demo_firmado") === "1"; sessionStorage.removeItem("zuuma_demo_firmado"); } catch (e) {}
  const ES_FIRMAR = /firmar(\.html)?$/.test(location.pathname);
  if (ES_FIRMAR && !Q.get("t")) { Q.set("t", "demo"); history.replaceState(null, "", location.pathname + "?" + Q.toString()); }

  // ---------- Desconectado de todo lo real ----------
  const C = window.CONFIG;
  C.API_URL = "about:blank"; C.EMPRESA = ""; C.ENTORNO = ""; C.EVIDENCIA_IP = false;
  try { Object.defineProperty(navigator, "geolocation", { configurable: true, value: { getCurrentPosition: (ok, ko) => ko && ko() } }); } catch (e) {}

  // ---------- Fechas (siempre alrededor de hoy) ----------
  const p2 = n => String(n).padStart(2, "0");
  const clave = d => d.getFullYear() + "-" + p2(d.getMonth() + 1) + "-" + p2(d.getDate());
  const deClave = k => new Date(Number(k.slice(0, 4)), Number(k.slice(5, 7)) - 1, Number(k.slice(8, 10)));
  const sumar = (k, n) => { const d = deClave(k); d.setDate(d.getDate() + n); return clave(d); };
  const HOY = clave(new Date()), ANIO = Number(HOY.slice(0, 4));
  const iso = (k, hm) => { const d = deClave(k); d.setHours(Number(hm.slice(0, 2)), Number(hm.slice(3, 5))); return d.toISOString(); };
  const min = hm => Number(hm.slice(0, 2)) * 60 + Number(hm.slice(3, 5));
  const hhmm = f => { const d = new Date(f); return p2(d.getHours()) + ":" + p2(d.getMinutes()); };
  const naturales = (a, b) => Math.round((deClave(b) - deClave(a)) / 86400000) + 1;
  const corta = k => k.slice(8, 10) + "/" + k.slice(5, 7) + "/" + k.slice(0, 4);

  const HORARIO = BP ? "09:30-14:00, 16:30-19:30" : "09:30-13:30, 17:00-20:00", TEORICO = BP ? 450 : 420;
  const FESTIVOS = { "01-01": "Año Nuevo", "01-06": "Epifanía del Señor", "02-28": "Día de Andalucía", "05-01": "Fiesta del Trabajo", "08-15": "Asunción de la Virgen", "10-12": "Fiesta Nacional", "11-01": "Todos los Santos", "12-06": "Día de la Constitución", "12-08": "Inmaculada Concepción", "12-25": "Navidad" };
  // Hoy siempre es día de trabajo en la demostración, para que se pueda enseñar cualquier día.
  const festivo = k => k === HOY ? "" : FESTIVOS[k.slice(5)] || "";
  const laborable = k => { const w = deClave(k).getDay(); return k === HOY || (w >= 1 && w <= 5 && !festivo(k)); };

  // ---------- Datos inventados ----------
  const TIPOS_AUS = [
    { id: "VAC", nombre: "Vacaciones", color: "#2E86DE", validacion: true },
    { id: "AP", nombre: "Asuntos propios", color: "#16A085", validacion: true },
    { id: "MED", nombre: "Consulta médica", color: "#E8731B", validacion: true, porHoras: true, justificante: true },
    { id: "IT", nombre: "Baja médica", color: "#8E44AD", validacion: false, justificante: true },
    { id: "COMP", nombre: "Compensación de horas (descuenta del saldo)", color: "#0277BD", validacion: true, porHoras: true }
  ];
  const mesAnterior = (() => { const d = deClave(HOY.slice(0, 7) + "-01"); d.setDate(0); return clave(d).slice(0, 7); })();
  let ausencias = [
    { id: "A1", tipoId: "VAC", desde: mesAnterior + "-10", hasta: mesAnterior + "-12", estado: "APROBADA" },
    { id: "A2", tipoId: "VAC", desde: sumar(HOY, 40), hasta: sumar(HOY, 44), estado: "SOLICITADA" }
  ];
  let hoyReg = [], conforme = "PENDIENTE", n = 10, indicado = false;
  let olvido = sumar(HOY, -1); while (!laborable(olvido)) olvido = sumar(olvido, -1);
  if (olvido.slice(0, 7) !== HOY.slice(0, 7)) olvido = ""; // el olvido se enseña solo si cae en el mes en curso
  let diaResuelto = sumar(HOY, -8); while (!laborable(diaResuelto)) diaResuelto = sumar(diaResuelto, -1);
  const solicitudes = [{ id: "S1", dia: diaResuelto, texto: "Cambiar la entrada de las 09:52 a las 09:31. «El móvil no tenía cobertura.»", estado: "RESUELTA", respuesta: "Corregido. Gracias." }];
  const proximoLab = k => { while (!laborable(k)) k = sumar(k, 1); return k; };
  const turnoA = proximoLab(sumar(HOY, 8)), turnoB = proximoLab(sumar(turnoA, 1));
  const intercambios = [{ id: "I1", companeroId: "T1", solicitante: "Marta Sánchez", companero: YO.nombre, diaSolicitante: turnoA, diaCompanero: turnoB, estado: "PROPUESTO" }];

  const tipoDe = a => TIPOS_AUS.find(t => t.id === a.tipoId);
  const vista = a => Object.assign({}, a, { tipo: tipoDe(a).nombre, color: tipoDe(a).color, dias: a.horaDesde ? 0 : naturales(a.desde, a.hasta) });
  const aprobadaEn = k => ausencias.find(a => a.estado === "APROBADA" && !a.horaDesde && a.desde <= k && a.hasta >= k);

  function marcasDe(k) {
    if (k === HOY) return hoyReg.map((r, i) => ({ id: "H" + i, tipo: r.tipo, hora: hhmm(r.hora) }));
    if (k > HOY || !laborable(k) || aprobadaEn(k)) return [];
    const i = Number(k.slice(8)) % 5;
    const m = [["ENTRADA", ["09:28", "09:31", "09:25", "09:33", "09:29"][i]], ["PAUSA", BP ? "14:00" : "13:30"], ["REANUDAR", BP ? "16:30" : "17:00"], ["SALIDA", (BP ? ["19:32", "19:30", "19:35", "19:28", "19:31"] : ["20:02", "20:00", "20:05", "19:58", "20:01"])[i]]];
    return (k === olvido ? m.slice(0, 3) : m).map((x, j) => ({ id: k + "-" + j, tipo: x[0], hora: x[1] }));
  }
  function trabajado(marcas) {
    let t = 0, ini = null;
    marcas.forEach(m => { if (m.tipo === "ENTRADA" || m.tipo === "REANUDAR") ini = min(m.hora); else if (ini !== null) { t += min(m.hora) - ini; ini = null; } });
    return t;
  }
  function dia(k) {
    const m = marcasDe(k), a = aprobadaEn(k), lab = laborable(k), t = trabajado(m), sal = m.filter(x => x.tipo === "SALIDA").pop();
    const computa = k < HOY && k !== olvido;
    const pausa = m.reduce((s, x, i) => x.tipo === "REANUDAR" && i ? s + min(x.hora) - min(m[i - 1].hora) : s, 0);
    return { fecha: k, entrada: m[0] ? iso(k, m[0].hora) : "", salida: sal ? iso(k, sal.hora) : "", pausaMin: pausa, trabajadoMin: t, registros: m.length,
      incidencia: k === olvido ? "Falta la salida" : "", corregido: k === diaResuelto, teoricoMin: lab ? TEORICO : 0, cubiertoMin: a && lab ? TEORICO : 0, tramosTeoricos: lab ? HORARIO : "",
      festivo: festivo(k), ausencia: a ? tipoDe(a).nombre : "", colorAusencia: a ? tipoDe(a).color : "", computa: computa, saldoMin: computa && lab && !a ? t - TEORICO : 0 };
  }
  function mes(m) {
    const cal = []; for (let k = m + "-01"; k.slice(0, 7) === m; k = sumar(k, 1)) cal.push(dia(k));
    const suma = (f) => cal.reduce((s, d) => s + f(d), 0);
    return { calendario: cal, dias: cal.filter(d => d.registros), totalMin: suma(d => d.trabajadoMin), teoricoMin: suma(d => d.computa ? d.teoricoMin - d.cubiertoMin : 0), saldoMin: suma(d => d.saldoMin) };
  }
  function saldoAnual() { let s = 0; for (let k = ANIO + "-01-01"; k < HOY; k = sumar(k, 1)) s += dia(k).saldoMin; return s; }
  function turno() { const u = (hoyReg[hoyReg.length - 1] || {}).tipo; return u === "ENTRADA" || u === "REANUDAR" ? { abierta: true, motivo: "" } : { abierta: false, motivo: u === "PAUSA" ? "Estás en pausa. El acceso a la tienda desde el móvil vuelve al fichar el fin de la pausa." : "Ficha la entrada para tener acceso a la tienda desde el móvil." }; }
  function jornada(d) {
    const prox = []; for (let i = 0; i < 7; i++) { const x = dia(sumar(HOY, i)); prox.push({ dia: x.fecha, texto: x.tramosTeoricos, festivo: x.festivo, ausencia: x.ausencia }); }
    const a = aprobadaEn(HOY), ant = mes(mesAnterior);
    return { sesion: "demo", nombre: YO.completo, tienda: true, alquiler: true, conTareas: true, tiendaMovil: turno(), olvido: olvido && !indicado ? { fecha: olvido, enPausa: false, marcas: marcasDe(olvido), propuesta: { pausaDesde: "", pausaHasta: "", salida: BP ? "19:30" : "20:00" }, rechazo: "" } : null, porFirmar: firmado ? [] : [{ token: "demo", titulos: DOCS.map(x => x.titulo) }], hoy: hoyReg.slice(), mes: mes(d.mes || HOY.slice(0, 7)),
      extras: { horarioHoy: a ? { ausencia: tipoDe(a).nombre } : { texto: HORARIO }, proximos: prox, verSaldo: true, saldoAcumuladoMin: saldoAnual(), saldoPeriodo: "ANUAL", geolocalizacion: "OPCIONAL", intercambios: true, cerrado: false, avisosMovil: false,
        conformidad: { mes: mesAnterior, estado: conforme, trabajadoMin: ant.totalMin, teoricoMin: ant.calendario.reduce((s, x) => s + x.teoricoMin, 0), cubiertoMin: ant.calendario.reduce((s, x) => s + x.cubiertoMin, 0), saldoMin: ant.saldoMin } } };
  }
  function vacaciones() {
    const cuenta = e => ausencias.filter(a => a.tipoId === "VAC" && a.estado === e && a.desde.slice(0, 4) === String(ANIO)).reduce((s, a) => s + naturales(a.desde, a.hasta), 0);
    const dis = cuenta("APROBADA"), sol = cuenta("SOLICITADA");
    return { anio: ANIO, total: 30, disfrutados: dis, solicitados: sol, pendientes: 30 - dis - sol, tipo: "NATURALES", arrastre: 0 };
  }

  const NOMBRES = { ENTRADA: "entrada", PAUSA: "inicio de pausa", REANUDAR: "fin de pausa", SALIDA: "salida" };
  const SIGUE = { "": ["ENTRADA"], ENTRADA: ["PAUSA", "SALIDA"], PAUSA: ["REANUDAR", "SALIDA"], REANUDAR: ["PAUSA", "SALIDA"], SALIDA: ["ENTRADA"] };
  const pendienteEn = k => solicitudes.some(s => s.dia === k && s.estado === "PENDIENTE");
  function validarDia(k) { if (!k || k > HOY) throw new Error("Elige un día que ya haya pasado."); }

  // ---------- Documentos para firmar ----------
  const QUIEN = "<p><strong>Empresa:</strong> " + EMPRESA + " &nbsp; <strong>Persona trabajadora:</strong> " + YO.completo + "</p>";
  const DOCS = [
    { id: "REGISTRO_JORNADA", titulo: "Registro de la jornada de trabajo: información y normas de uso", version: "1.0", intro: "Cómo se registra tu jornada y para qué se usa.", campos: [], textoAceptacion: "He recibido la información y firmo este documento.",
      html: QUIEN + "<p>La empresa registra cada día la hora de inicio y de fin de la jornada, y las pausas.</p><p>Cada persona ficha desde su móvil con su email y su PIN, que es personal. Si olvidas un fichaje, puedes pedir la corrección desde la misma página.</p><p>Puedes consultar tu registro siempre que quieras.</p>" },
    { id: "RECONOCIMIENTO_MEDICO", titulo: "Vigilancia de la salud: aceptación o renuncia al reconocimiento médico", version: "1.0", intro: "Indica si aceptas el reconocimiento médico o renuncias a él.", textoAceptacion: "Confirmo la decisión indicada y firmo este documento.",
      campos: [{ id: "decision", tipo: "radio", etiqueta: "Mi decisión sobre el reconocimiento médico", requerido: true, opciones: [{ valor: "ACEPTO", texto: "ACEPTO realizar el reconocimiento médico que me ofrece la empresa." }, { valor: "RENUNCIO", texto: "RENUNCIO voluntariamente a realizar el reconocimiento médico." }] }],
      html: QUIEN + "<p>La empresa ofrece un reconocimiento médico a cargo de su servicio de prevención, según los riesgos del puesto de trabajo.</p><p>Es voluntario, salvo en los casos en que la ley lo hace obligatorio. Los resultados solo se comunican a la persona trabajadora.</p>" }
  ];

  // ---------- Servidor simulado ----------
  const TAREAS = [
    { id: "dt-1", titulo: "Revisar los extintores", texto: "Mirad la fecha de la etiqueta y mandadme la que esté caducada.", limite: HOY, urgente: true, bastaUna: true, por: "Responsable de tienda", hecho: "", nota: "" },
    { id: "dt-2", titulo: "Leer el horario de Reyes", texto: "Está en el tablón. Dime si algún día no te cuadra.", limite: sumar(HOY, 2), por: "Administración", hecho: "", nota: "" }];
  const A = {
    miJornada: d => jornada(d),
    misTareas: () => ({ hoy: HOY, tareas: TAREAS.slice().sort((a, b) => !!a.hecho - !!b.hecho).map(x => Object.assign({}, x)) }),
    marcarTarea: d => { const x = TAREAS.find(y => y.id === d.id); x.hecho = d.hecho ? new Date().toISOString() : ""; x.nota = d.nota || ""; return A.misTareas(); },
    miAlquiler: () => BP ? (l => ({ hoy: HOY, total: l.length, tareas: l.slice(0, 8) }))(window.AlquilerReglas.tareas(BP.leer().st, YO.nombre, HOY)) : ({ hoy: HOY, total: 5, tareas: [
      { id: "dr-14", t: "VUELVE", bici: "Strike 40, talla L, n.º 4", d: sumar(HOY, -4), h: sumar(HOY, -1), tarde: true, falta: ["fotosVuelta"] },
      { id: "dr-11", t: "SALE", bici: "Addict 50, talla M, n.º 2", d: HOY, h: sumar(HOY, 6), falta: ["firma", "fianza", "cobro", "fotos"] },
      { id: "dr-15", t: "SALE", bici: "Scale 60, talla M, n.º 2", d: HOY, h: sumar(HOY, 1), falta: ["firma", "fianza", "cobro", "fotos"] },
      { id: "dr-12", t: "VUELVE", bici: "Addict 50, talla L, n.º 4", d: sumar(HOY, -2), h: HOY, falta: ["fotosVuelta"] },
      { id: "dr-19", t: "CERRAR", bici: "Overland 30, talla M, n.º 1", d: sumar(HOY, -6), h: sumar(HOY, -1), falta: ["devolverFianza"] }] }),
    miTienda: () => ({ tocan: 3, urgentes: 1, abiertas: 5, citasHoy: 1 }),
    fichar: d => { if (d.tipo === "ENTRADA" && olvido && !indicado) throw new Error("Indica antes a qué hora saliste el último día."); const hora = new Date().toISOString(); hoyReg.push({ tipo: d.tipo, hora: hora, origen: "WEB" }); return Object.assign(jornada(d), { hora: hora }); },
    indicarHorario: d => {
      if (!d.salida) throw new Error("Indica a qué hora saliste.");
      indicado = true; solicitudes.unshift({ id: "S" + (++n), dia: d.fecha, texto: "Salida a las " + d.salida + (d.nota ? ". «" + d.nota + "»" : ""), estado: "PENDIENTE" }); return jornada(d);
    },
    jornadaSalir: () => ({}),
    olvidePin: () => ({ mensaje: "En la demostración no se envían correos. En el portal recibirías un enlace para elegir un PIN nuevo." }),
    misAusencias: () => ({ tipos: TIPOS_AUS, vacaciones: vacaciones(), ausencias: ausencias.map(vista) }),
    solicitarAusencia: d => {
      if (d.hasta < d.desde) throw new Error("La fecha de fin es anterior a la de inicio.");
      if (ausencias.some(a => /SOLICITADA|APROBADA/.test(a.estado) && a.desde <= d.hasta && a.hasta >= d.desde)) throw new Error("Ya tienes una ausencia en esas fechas.");
      if (d.tipoId === "VAC" && d.desde.slice(0, 4) === String(ANIO) && naturales(d.desde, d.hasta) > vacaciones().pendientes) throw new Error("No te quedan tantos días de vacaciones.");
      const a = { id: "A" + (++n), tipoId: d.tipoId, desde: d.desde, hasta: d.hasta, horaDesde: d.horaDesde || "", horaHasta: d.horaHasta || "" };
      a.estado = tipoDe(a).validacion ? "SOLICITADA" : "APROBADA";
      ausencias.push(a); return { ausencia: vista(a) };
    },
    anularMiAusencia: d => { ausencias = ausencias.map(a => a.id === d.id ? Object.assign({}, a, { estado: "ANULADA" }) : a); return {}; },
    miCalendario: () => ({ companeros: { [proximoLab(sumar(HOY, 5))]: ["Marta"] }, solicitadas: ausencias.filter(a => a.estado === "SOLICITADA").map(vista) }),
    misIntercambios: () => ({ activos: true, yo: "T1", companeros: [{ id: "T3", nombre: "Marta Sánchez" }, { id: "T2", nombre: "Carlos Gómez" }], lista: intercambios.slice() }),
    proponerIntercambio: d => { intercambios.unshift({ id: "I" + (++n), companeroId: d.companeroId, companero: d.companeroId === "T3" ? "Marta Sánchez" : "Carlos Gómez", solicitante: YO.nombre, diaSolicitante: d.diaSolicitante, diaCompanero: d.diaCompanero, estado: "PROPUESTO" }); return {}; },
    responderIntercambio: d => { const x = intercambios.find(i => i.id === d.id); if (x) x.estado = d.acepta ? "ACEPTADO" : "RECHAZADO_COMPANERO"; return {}; },
    misCorrecciones: () => ({ solicitudes: solicitudes.slice() }),
    solicitarCorreccion: d => { validarDia(d.fecha); solicitudes.unshift({ id: "S" + (++n), dia: d.fecha, texto: d.texto, estado: "PENDIENTE" }); return {}; },
    misFichajesDia: d => { validarDia(d.fecha); const x = dia(d.fecha); return { fecha: d.fecha, horario: x.tramosTeoricos, trabajadoMin: x.trabajadoMin, festivo: x.festivo, ausencia: x.ausencia, pendiente: pendienteEn(d.fecha), marcas: marcasDe(d.fecha) }; },
    proponerCorreccion: d => {
      const antes = marcasDe(d.fecha), textos = []; let des = antes.map(m => Object.assign({}, m));
      d.cambios.forEach(c => {
        const m = des.find(x => x.id === c.registroId);
        if (c.accion === "ANADIR") { des.push({ id: "N" + (++n), tipo: c.tipo, hora: c.hora }); textos.push("Añadir " + NOMBRES[c.tipo] + " a las " + c.hora); }
        else if (c.accion === "QUITAR") { des = des.filter(x => x !== m); textos.push("Quitar " + NOMBRES[m.tipo] + " de las " + m.hora); }
        else { textos.push("Cambiar " + NOMBRES[m.tipo] + " de las " + m.hora + " a las " + c.hora); m.hora = c.hora; }
      });
      des.sort((a, b) => min(a.hora) - min(b.hora));
      let previo = "";
      des.forEach(m => { if (!SIGUE[previo].includes(m.tipo)) throw new Error("Así los fichajes no cuadran: revisa el orden de entradas, pausas y salidas."); previo = m.tipo; });
      const resumen = textos.join("; ");
      if (!d.simular) solicitudes.unshift({ id: "S" + (++n), dia: d.fecha, texto: resumen + ". «" + d.motivo + "»", estado: "PENDIENTE" });
      return { resumen: resumen, antes: { trabajadoMin: trabajado(antes) }, despues: { trabajadoMin: trabajado(des), marcas: des } };
    },
    firmarConformidad: d => { conforme = d.conforme ? "CONFORME" : "NO_CONFORME"; return { conformidad: { estado: conforme } }; },
    tokenInfo: () => ({ nombre: YO.nombre, pendientes: DOCS.map(x => ({ titulo: x.titulo })), emailOculto: YO.mail.slice(0, 2) + "***@ejemplo.es", caduca: iso(sumar(HOY, 7), "23:59"), pinPendiente: true }),
    pedirCodigo: () => { setTimeout(() => { const c = document.getElementById("codigo"); if (c) c.value = "246810"; }, 50); return {}; },
    verificarCodigo: () => ({ sesion: "demo", trabajador: { nombre: YO.nombre, apellidos: YO.completo.slice(YO.nombre.length + 1), dni: "12345678Z", email: YO.mail }, pinPendiente: true, documentos: DOCS }),
    firmar: () => ({ sesionFichar: "demo", hash: Array.from({ length: 64 }, () => Math.floor(Math.random() * 16).toString(16)).join("") }),
    fijarPin: () => { try { sessionStorage.setItem("zuuma_demo_firmado", "1"); } catch (e) {} return { sesionFichar: "demo" }; }
  };

  // Se registra antes que jornada.js y firmar.js: cuando ellos arrancan, el portal ya usa la simulación.
  document.addEventListener("DOMContentLoaded", () => {
    const P = window.Portal, memoria = { email: YO.mail };
    P.api = async (accion, d) => {
      await new Promise(r => setTimeout(r, 250));
      if (!A[accion]) throw new Error("Esto no está disponible en la demostración.");
      return Object.assign({ ok: true }, JSON.parse(JSON.stringify(A[accion](d || {}))));
    };
    P.almacen.get = (k, def) => k in memoria ? memoria[k] : def;
    P.almacen.set = (k, v) => { memoria[k] = v; };
    P.almacen.del = k => { delete memoria[k]; };

    if (BP) BP.alCambiar(n => { document.dispatchEvent(new Event("zuuma:alquiler")); const st = BP.leer().st, r = n && st.reservas[n]; if (r && window.AlquilerReglas.esDe(st, r, YO.nombre)) P.toast("Reserva nueva: " + window.AlquilerReglas.nombreBici(st, st.bicis[r.bici]), 7000); });
    // Franja superior: qué es esto y paso de una parte a otra.
    const enlace = (href, texto, actual) => P.el("a", { href: href, text: texto, style: "color:#fff;padding:6px 10px;border-radius:8px;" + (actual ? "background:#5B3DF5;text-decoration:none;font-weight:700" : "text-decoration:underline"), "aria-current": actual ? "page" : null });
    if (!BP) document.body.insertBefore(P.el("nav", { "aria-label": "Demostración", style: "background:#1B1530;color:#fff;font-size:14px;line-height:1.5;padding:8px 12px;text-align:center" }, [
      P.el("div", { text: "Demostración con datos inventados" }),
      P.el("div", { style: "display:flex;justify-content:center;flex-wrap:wrap;gap:4px;margin-top:4px" }, [enlace("firmar.html?demo=1", "Firmar", ES_FIRMAR), enlace("jornada.html?demo=1", "Fichar", !ES_FIRMAR), enlace("tienda.html?demo=1", "Tienda", false), enlace("panel.html?demo=1", "Administración", false)])
    ]), document.body.firstChild);

    const nota = (antes, texto) => { const x = document.querySelector(antes); if (x) x.parentNode.insertBefore(P.el("div", { class: "aviso-caja info", text: texto }), x); };
    if (ES_FIRMAR) {
      nota("#btn-verificar", "Demostración: no se envía ningún correo. El código ya está escrito; pulsa Continuar.");
      nota("#btn-pin", "Demostración: elige cualquier PIN, por ejemplo 2580.");
      const fin = document.getElementById("fin-texto"); if (fin) fin.textContent = "Así termina la firma. En el portal, la persona recibe por correo la copia en PDF de cada documento.";
    } else {
      nota("#btn-entrar", "Demostración: los datos ya están escritos; pulsa Entrar. Sirve cualquier PIN de 4 cifras.");
      const pin = document.getElementById("pin"); pin.value = "2580";
      document.getElementById("btn-salir").addEventListener("click", () => setTimeout(() => { pin.value = "2580"; }, 0));
    }
    // Los enlaces no salen de la demostración.
    document.querySelectorAll('a[href^="index.html"], a[href^="jornada.html"]').forEach(a => { a.href = "jornada.html?" + window.DEMO_Q; });
    document.querySelectorAll("footer.pie").forEach(f => f.remove());
  });
})();
