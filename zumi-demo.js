/* Zumi en la demostración (?demo=1): respuestas de ejemplo escritas a mano. No llama a la IA ni al servidor. */
(function () {
  "use strict";
  if (!/[?&]demo=1(&|$)/.test(location.search)) return;
  const PANEL = /panel(\.html)?$/.test(location.pathname), TIENDA = /[?&]como=tienda/.test(location.search), p2 = n => String(n).padStart(2, "0");
  const dia = n => { const d = new Date(); d.setDate(d.getDate() + n); return p2(d.getDate()) + "/" + p2(d.getMonth() + 1) + "/" + d.getFullYear(); }, clave = n => dia(n).split("/").reverse().join("-");
  const it = (t, d, ir, n) => ({ t, d: d || "", ir: ir || "", n: n || 1 }), g = (id, titulo, items) => ({ id, titulo, items });
  let hecha = false, ajustes = { activo: true, avisos: true, tope: 0 }, recibir = true;
  async function hoyPanel() {
    const A = window.PanelAdmin, D = A.datos, a = (x, d) => A.api(x, d || {}).catch(() => null), hoy = A.fechas.hoyK(), at = [], ho = [], ve = [];
    const [p, s, c, au, ta, ti] = await Promise.all([a("adminPresencia"), a("adminSolicitudes", { estado: "PENDIENTE" }), a("adminCorrecciones", { estado: "PENDIENTE" }), a("adminAusencias", { mes: hoy.slice(0, 7) }), a("adminTareas"), D.global() ? a("adminTiendaResumen") : null]), plural = (n, u, v) => n + " " + (n === 1 ? u : v);
    const co = ((s && s.solicitudes) || []).filter(x => !x.tienePropuesta).length + ((c && c.correcciones) || []).length, pe = (au && au.pendientes) || [], fi = ((A.S.resumen || {}).pendientesEmpresa || []).length, ab = (ta && ta.abiertas) || [], tarde = ab.filter(x => x.tarde);
    if (tarde.length) at.push(it(plural(tarde.length, "tarea fuera de plazo", "tareas fuera de plazo"), tarde.map(x => x.titulo).join("; ") + ".", "tareas", tarde.length));
    if (ti && ti.urgentes && ti.urgentes.n) at.push(it("Tienda: " + plural(ti.urgentes.n, "asunto atrasado", "asuntos atrasados"), "", "tienda", ti.urgentes.n));
    if (pe.length) ho.push(it(plural(pe.length, "ausencia por aprobar", "ausencias por aprobar"), "", "hoy", pe.length));
    if (co) ho.push(it(plural(co, "corrección de fichajes por resolver", "correcciones de fichajes por resolver"), "", "hoy", co));
    if (fi) ho.push(it(plural(fi, "documento espera la firma de la empresa", "documentos esperan la firma de la empresa"), "", "documentos/firma", fi));
    ab.filter(x => !x.tarde && x.limite).forEach(x => ve.push(it(x.titulo, "Para el " + x.limite.split("-").reverse().join("/") + ".", "tareas")));
    const r = (p && p.grupos) || {}, grupos = [g("ATRASADO", "Atrasado", at), g("HOY", "Hoy y pendiente", ho), g("VENCE", "Por vencer", ve)].filter(x => x.items.length);
    return { resumen: p ? (r.TRABAJANDO || 0) + " trabajando, " + (r.EN_PAUSA || 0) + " en pausa, " + plural(r.AUSENTE || 0, "ausente", "ausentes") + " y " + (r.NO_HA_LLEGADO || 0) + " sin llegar." : "", calculado: new Date().toISOString(), grupos, pendientes: at.length + ho.length, fallos: [], chat: true, global: D.global() };
  }
  const hoyMio = () => ({ resumen: "Ejemplo de un día normal en la tienda.", calculado: new Date().toISOString(), pendientes: hecha ? 1 : 2, fallos: [], chat: true, grupos: [
    g("HOY", "Hoy y pendiente", [hecha ? null : it("1 tarea para hoy", "Revisar los extintores.", "tar-caja"), it("Documentos por firmar", "Los ves arriba, en tu portal.", "firmar-caja")].filter(Boolean)),
    g("VENCE", "Por vencer", [it("1 tarea con fecha esta semana", "Leer el horario de Reyes (" + dia(2) + ").", "tar-caja")]), g("PROXIMO", "Próximos 7 días", [it("Tu horario", "Lo tienes día a día en «Mis próximos días».", "f-proximos-caja")])] });
  const FIN = "\n\nEsto es una respuesta de ejemplo de la demostración.";
  const PLANTILLA = [
    [/extintor|marca|hech[ao]/i, "Te he preparado la tarea «Revisar los extintores» para marcarla como hecha. Revísala y pulsa el botón si ya está.", { titulo: "Marcar como hecha", lineas: ["Revisar los extintores", "La manda Responsable de tienda."], boton: "Marcar como hecha" }],
    [/quiero.*vacacion|pedir.*vacacion/i, "Te he preparado un día de vacaciones de ejemplo. Revisa la fecha y pulsa el botón si está bien.", { titulo: "Pedir vacaciones", lineas: ["Fechas: " + dia(30), "1 día", "Administración tiene que aprobarlo."], boton: "Enviar la petición" }],
    [/vacacion|quedan/i, "Los días que te quedan están en «Vacaciones y ausencias». Si quieres, dime las fechas y te preparo la petición."],
    [/olvid|corregi|fich/i, "Si se te olvidó fichar:\n1. Abre «Corregir fichajes» y elige el día.\n2. Pulsa «Ver los fichajes de ese día» y añade el que falta con su hora real.\n3. Escribe el motivo y pulsa «Enviar a administración».\n\nEl fichaje original nunca se borra."],
    [/./, "Hoy tienes una tarea, **Revisar los extintores**, y documentos por firmar. Para el " + dia(2) + " queda leer el horario de Reyes."]];
  const MANDO = [
    [/impuesto|iva|303/i, "Los plazos están en Contabilidad, «Impuestos y gestoría», con los días que quedan para cada modelo. Zuuma prepara los datos y la gestoría los presenta."],
    [/cerr|mes/i, "Para cerrar el mes:\n1. Entra en Jornada, «Saldos y cierre».\n2. Resuelve los no conformes y las salidas sin fichar.\n3. Pulsa «Cerrar el mes».\n\nDespués, para corregir algo hay que reabrirlo con un motivo."],
    [/falta|llegar|qui[eé]n/i, "En la pantalla Hoy, «Ver el detalle» enseña quién trabaja, quién está en pausa y quién no ha llegado. Un olvido al fichar también aparece ahí, así que conviene preguntar antes."],
    [/./, "Arriba tienes lo de hoy: primero lo atrasado y después lo que espera una decisión. Casi todo se resuelve desde la pantalla **Hoy**, con sus botones."]];
  const espera = (x, ms) => new Promise(ok => setTimeout(() => ok(x), ms));
  const consumo = () => ({ activo: ajustes.activo, avisos: ajustes.avisos, conClave: true, modelo: "claude-opus-5-6", conPrecio: true, topeUSD: ajustes.tope, meses: [{ mes: clave(0).slice(0, 7), preguntas: 84, costeUSD: 2.31, sinPrecio: 0, papel: [{ papel: "trabajador", preguntas: 51, costeUSD: 1.12 }, { papel: "responsable", preguntas: 12, costeUSD: 0.38 }, { papel: "gerencia", preguntas: 21, costeUSD: 0.81 }] }] });
  let ultima = null;
  window.ZumiDemo = async function (que, d) {
    if (que === "Hoy") return PANEL ? hoyPanel() : espera(hoyMio(), 250);
    if (que === "Avisos") { if (typeof d.recibir === "boolean") recibir = d.recibir; return { recibir, empresa: ajustes.avisos }; }
    if (que === "Consumo") { if (TIENDA) throw new Error("Solo lo ve administración general."); return consumo(); }
    if (que === "Ajustes") { if ("activo" in d) ajustes.activo = d.activo; if ("avisos" in d) ajustes.avisos = d.avisos; if ("topeUSD" in d) ajustes.tope = Number(String(d.topeUSD).replace(",", ".")) || 0; return consumo(); }
    if (que === "Confirmar") { if (d.cancelar) return { texto: "De acuerdo, no se ha hecho nada." }; if (ultima && /hecha/.test(ultima.titulo)) hecha = true; return { texto: "En la demostración no se envía nada. En Zuuma, aquí quedaría hecho." }; }
    const x = (PANEL ? MANDO : PLANTILLA).find(y => y[0].test(d.texto)); ultima = x[2] || null;
    return espera({ texto: x[1] + FIN, propuestas: x[2] ? [Object.assign({ codigo: "demo", caduca: new Date(Date.now() + 600000).toISOString() }, x[2])] : [] }, 700);
  };
})();
