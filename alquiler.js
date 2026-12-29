/* Alquiler: Hoy, Calendario y Bicis. Una reserva se abre al lado. Las cuentas y los permisos los decide AlquilerReglas. */
(function () {
  "use strict";
  const R = window.AlquilerReglas, D = window.AlquilerDatos, P = window.Portal, $ = s => document.querySelector(s);
  const esc = s => String(s === null || s === undefined ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  const ico = n => `<svg class="ico" aria-hidden="true"><use href="#t-${n}"/></svg>`, plural = (n, a, b) => n + " " + (n === 1 ? a : b);
  const S = { mias: null, tab: "hoy", fam: "", sitio: "", modelo: "", reserva: "", desde: "", mes: "", foto: 0 };
  // La demostración de Bike Philosophy no habla de reservas por la web: no las tienen.
  const WEB = !window.BPDemo, NO = WEB ? "" : ' style="display:none"';
  const MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"], SEM = ["L", "M", "X", "J", "V", "S", "D"], DIAS = ["dom", "lun", "mar", "mié", "jue", "vie", "sáb"];
  const hoy = () => D.hoy, st = () => D.st, r0 = () => st().reservas[S.reserva], sem = k => new Date(k + "T12:00:00").getDay();
  const fecha = k => k === hoy() ? "hoy" : k === R.sumar(hoy(), 1) ? "mañana" : k === R.sumar(hoy(), -1) ? "ayer" : DIAS[sem(k)] + " " + R.corto(k), rango = r => r.d === r.h ? fecha(r.d) : fecha(r.d) + " a " + fecha(r.h);
  const cuando = x => new Date(x).toLocaleString("es-ES", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
  const cent = s => { s = String(s).replace(/[€\s]/g, ""); if (/^\d{1,3}(\.\d{3})+(,\d{1,2})?$/.test(s)) s = s.replace(/\./g, ""); s = s.replace(",", "."); return /^\d+(\.\d{1,2})?$/.test(s) ? Math.round(parseFloat(s) * 100) : null; }, enCaja = c => (c / 100).toFixed(2).replace(".", ",").replace(",00", "");
  const PASO = { firma: "contrato firmado", fianza: "fianza", cobro: "cobro", fotos: "fotos", fotosVuelta: "fotos de cómo vuelve", devolverFianza: "devolver la fianza" };
  const yl = l => l.length > 1 ? l.slice(0, -1).join(", ") + " y " + l[l.length - 1] : l.join("");
  const firmas = r => [r.contrato && r.contrato.firma, r.firmaVuelta && r.firmaVuelta.id].filter(Boolean);
  const consulta = () => D.DEMO ? "?demo=" + D.DEMO : P.consultaEnlace();
  // Con más de una tienda, cada reserva dice de cuál sale y en cuál se deja.
  const sitios = () => R.ajustesDe(st()).sitios, varios = () => sitios().length > 1, nS = id => R.nombreSitio(st(), id), opS = v => sitios().map(x => `<option value="${esc(x.id)}"${x.id === v ? " selected" : ""}>${esc(x.n)}</option>`).join("");
  const lugar = r => !varios() || !r.sitio ? "" : r.estado === "ENTREGADA" ? "Se devuelve en " + nS(r.vuelveEn) : r.estado === "RESERVADA" ? "Se recoge en " + nS(r.sitio) + (r.vuelveEn !== r.sitio ? " y se devuelve en " + nS(r.vuelveEn) : "") : "";
  const modelos = f => Object.values(st().modelos).filter(m => !m.baja && (!f || (f === "E" ? R.familia(m.fam).grupo === "E" : m.fam === f))).sort((a, b) => a.dia - b.dia || a.nombre.localeCompare(b.nombre));
  const bici = r => st().bicis[r.bici] || {}, modelo = r => st().modelos[r.modelo] || {}, nombreF = f => { const x = R.familia(f); return x.grupo === "E" ? x.nombre : x.corto; };
  const src = f => /^foto:/.test(f) ? D.mini(f.slice(5)) || "" : f.replace(/\.webp$/, "-600x353.webp"), entera = f => /^foto:/.test(f) ? D.mini(f.slice(5)) || "" : f;
  // La web guarda varias medidas de cada foto. Si falta la pequeña, se pone la grande.
  document.addEventListener("error", e => { const i = e.target; if (i.tagName !== "IMG" || !i.dataset.g || i.dataset.ya) return; i.dataset.ya = 1; i.src = i.dataset.g; }, true);
  const foto = (m, c) => { const f = (m.fotos || [])[0]; return f && src(f) ? `<img class="${c}" src="${esc(src(f))}" data-g="${esc(entera(f))}" alt="" loading="lazy">` : `<span class="${c} sin">${ico("bici")}</span>`; };

  // ---------- Avisos y ventanas ----------
  let tAviso, sucio = false;
  const mal = t => $("#dlg").open ? malo(t) : di(t);
  // Se enseña cuando la ventana que lo ha guardado ya se ha cerrado.
  function di(t, deshacer) { if (t) setTimeout(() => cartel(t, deshacer), 0); }
  function cartel(t, deshacer) {
    $("#aviso").innerHTML = `<div><span>${esc(t)}</span>${deshacer ? "<button type=button>Deshacer</button>" : "<span></span>"}</div>`; if (deshacer) $("#aviso button").onclick = () => { $("#aviso").innerHTML = ""; deshacer(); };
    clearTimeout(tAviso); tAviso = setTimeout(() => { $("#aviso").innerHTML = ""; }, deshacer ? 8000 : 5500);
  }
  function malo(t) { const v = $("#dlg"); let e = v.querySelector(".ojo.err"); if (!e) { e = document.createElement("p"); e.className = "ojo err"; e.setAttribute("role", "alert"); const q = v.querySelector(".pie"); q.parentNode.insertBefore(e, q); } e.textContent = t; e.scrollIntoView({ block: "nearest" }); }
  function dialogo(html, si, larga) {
    const d = $("#dlg"); d.innerHTML = `<form method="dialog" novalidate style="display:contents">${html}</form>`; d.classList.toggle("larga", !!larga); sucio = false; const h = d.querySelector("h2"); if (h) { h.id = "dlg-t"; d.setAttribute("aria-labelledby", "dlg-t"); }
    const dejar = () => !sucio || confirm("¿Descartar lo escrito?");
    d.oninput = () => { sucio = true; const e = d.querySelector(".ojo.err"); if (e) e.remove(); };
    d.oncancel = e => { if (e.target === d && !dejar()) e.preventDefault(); };
    d.onclick = e => { const b = e.target.closest("[data-r]"); if (b && b.dataset.r === "no") { e.preventDefault(); if (dejar()) d.close(); } };
    d.querySelector("form").onsubmit = async e => { e.preventDefault(); const f = e.target, b = e.submitter; if (b) b.disabled = true; try { if (si && await si(f, b && b.value) === false) return; d.close(); } catch (x) { malo(x.message); } finally { if (b) b.disabled = false; } };
    if (!d.open) d.showModal(); return d;
  }
  const pie = (si, no) => `<div class="pie"><button type="button" class="b s" data-r="no">${no || "Cancelar"}</button><button class="b">${si}</button></div>`;
  /** Hace un cambio. Si las reglas dicen que no, lo enseña y devuelve null. */
  function haz(o, bien) { const r = D.hacer(o); if (r.error) { mal(r.error); return null; } pinta(); if (bien) di(bien); return r; }
  const medios = `<div class="extras" role="radiogroup" aria-label="Cómo se paga">${Object.keys(R.MEDIOS).map((k, i) => `<label><input type="radio" name="medio" value="${k}"${i ? "" : " checked"}>${R.MEDIOS[k]}</label>`).join("")}</div>`;

  // ---------- Hoy ----------
  function botonDe(r) {
    if (r.estado === "RESERVADA") return r.d <= hoy() ? `<button type="button" class="b" data-a="entregar" data-id="${esc(r.id)}">Entregar</button>` : "";
    if (r.estado === "ENTREGADA") return `<button type="button" class="b" data-a="devolver" data-id="${esc(r.id)}">Ha vuelto</button>`;
    return R.fianzaDentro(r) ? `<button type="button" class="b s" data-a="devolverFianza" data-id="${esc(r.id)}">Devolver fianza</button>` : R.debe(r) ? `<button type="button" class="b s" data-a="cobrar" data-id="${esc(r.id)}">Cobrar</button>` : "";
  }
  const falta = r => { if (r.d > R.sumar(hoy(), 1) || !/^(RESERVADA|ENTREGADA)$/.test(r.estado) || r.estado === "ENTREGADA" && r.h > hoy()) return ""; const l = R.pasos(st(), r).filter(p => !p.ok).map(p => PASO[p.k]); return l.length ? `<span class="sub falta-l">Falta: ${yl(l)}</span>` : `<span class="sub hecho-s">Todo listo</span>`; };
  const linea = (r, extra) => `<div class="linea-r${r.id === S.reserva ? " aqui" : ""}">${foto(modelo(r), "mini")}<button type="button" class="abre" data-res="${esc(r.id)}"><b>${esc(r.nombre)}</b><span class="sub">${esc(R.nombreBici(st(), bici(r)))}${r.origen === "WEB" ? ", reserva web" : ""}${D.enviandose(r.id) ? ", guardando" : ""}</span>${lugar(r) ? `<span class="sub">${esc(lugar(r))}</span>` : ""}${falta(r)}</button><span class="fechas">${extra || `<b>${rango(r)}</b><span class="sub">${plural(R.cuantos(r.d, r.h), "día", "días")}</span>`}</span>${botonDe(r)}</div>`;
  function pintaHoy() {
    const a = R.agenda(st(), hoy()), yo = D.info.persona, mia = r => R.esDe(st(), r, yo), reparto = Object.values(st().reservas).some(r => !mia(r)), mias = reparto && (S.mias === null ? !D.info.admin : S.mias); if (mias) Object.keys(a).forEach(k => { if (k !== "revision") a[k] = a[k].filter(mia); });
    const g = (t, l, f, ojo) => l.length ? `<section class="hoy-g${ojo ? " ojo-g" : ""}"><h2>${t} <span>${l.length}</span></h2>${l.map(f || (r => linea(r))).join("")}</section>` : "", nada = !Object.keys(st().modelos).length;
    if (nada) return vacio();
    // Con varias tiendas, lo que han apuntado hoy la web u otra persona va arriba hasta el día siguiente.
    const nuevas = varios() ? a.proximas.filter(r => R.dia(r.creado) === hoy() && (r.origen === "WEB" || r.por !== D.info.persona)) : []; if (nuevas.length) a.proximas = a.proximas.filter(r => !nuevas.includes(r));
    const cuerpo = g("Nuevas", nuevas) + g("Tenían que haber vuelto", a.tarde, r => linea(r, `<b class="falta-s">${plural(R.cuantos(r.h, hoy()) - 1, "día", "días")} tarde</b><a class="sub" href="tel:${esc(r.tel)}" style="position:relative;z-index:1">${esc(r.tel)}</a>`), 1)
      + g("No han venido a recogerla", a.sinRecoger, null, 1) + g("Salen hoy", a.salen) + g("Vuelven hoy", a.vuelven)
      + g("En revisión", a.revision, b => { const m = st().modelos[b.modelo]; return `<div class="linea-r">${foto(m, "mini")}<a class="abre" href="#m/${esc(m.id)}" style="color:inherit;text-decoration:none"><b>${esc(R.nombreBici(st(), b))}</b><span class="sub">${b.rev.danos ? "Ha vuelto con: " + esc(b.rev.danos) : "El taller tiene la tarea"}</span></a><span class="fechas sub">desde ${fecha(R.dia(b.rev.f))}</span><button type="button" class="b s" data-a="lista" data-id="${esc(b.id)}">Está lista</button></div>`; })
      + g("Fianzas por devolver", a.fianzas) + g("Por cobrar", a.cobros) + g("Fuera", a.fuera) + g("Próximas", a.proximas.slice(0, 30));
    $("#lista").innerHTML = `<div class="cabeza"><div><h1>Hoy</h1><p class="sub">${a.fuera.length + a.vuelven.length + a.tarde.length ? plural(a.fuera.length + a.vuelven.length + a.tarde.length, "bici fuera", "bicis fuera") : "Todas las bicis en casa"}</p></div><button type="button" class="b" data-a="nueva">Reservar</button></div>${reparto ? `<div class="filtros-f" role="group" aria-label="Qué reservas" style="margin-bottom:18px"><button type="button" data-mias="1" aria-pressed="${!!mias}">Lo mío</button><button type="button" data-mias="0" aria-pressed="${!mias}">Todo</button></div>` : ""}${cuerpo || `<div class="vacio-g"><h2>No hay nada pendiente</h2><p class="sub">Aquí saldrán las entregas${WEB ? ", las devoluciones y las reservas que lleguen de la web" : " y las devoluciones"}.</p></div>`}`;
  }
  const vacio = () => { $("#lista").innerHTML = `<div class="vacio-g"><h2>${D.cargado ? "Todavía no hay bicis de alquiler" : "Leyendo el alquiler"}</h2>${D.cargado ? `<p>Añade un modelo con sus fotos y su precio, y después las bicis que tengáis de cada talla.</p><button type="button" class="b" data-a="nuevoModelo">Añadir un modelo</button> ${D.info.ejemplos ? `<button type="button" class="b s" data-a="ejemplos">Cargar bicis de ejemplo</button>` : ""}` : `<p class="sub" role="status">Un momento.</p>`}</div>`; };

  // ---------- Calendario ----------
  const N = () => innerWidth < 760 ? 21 : 28;
  function filtros() { const f = [["", "Todas"]].concat(R.FAMILIAS.filter(x => modelos(x.id).length).map(x => [x.id, nombreF(x.id)])); return `<div class="filtros-f" role="group" aria-label="Tipo de bici">${f.map(x => `<button type="button" data-fam="${x[0]}" aria-pressed="${S.fam === x[0]}">${x[1]}</button>`).join("")}</div>`; }
  const LEY = `<ul class="leyenda"><li><i></i>Libre</li><li><i class="RESERVADA"></i>Reservada</li><li><i class="ENTREGADA"></i>Fuera</li><li><i class="HECHA"></i>Devuelta</li><li><i class="BLOQUEO"></i>Cerrada o en revisión</li></ul>`;
  function pintaCalendario() {
    if (!Object.keys(st().modelos).length) return vacio();
    const n = N(), d0 = S.desde || R.sumar(hoy(), -2), dn = R.sumar(d0, n - 1), dias = Array.from({ length: n }, (_, i) => R.sumar(d0, i));
    const fila = b => {
      const oc = R.ocupados(st(), b.id, hoy()).filter(o => o[1] >= d0 && o[0] <= dn), tapa = k => oc.some(o => o[0] <= k && o[1] >= k && o[2] !== "HECHA");
      return `<div class="cf"><a class="nom" href="#m/${esc(b.modelo)}"><b>${esc(st().modelos[b.modelo].nombre)}</b><span>${esc(b.talla)}, n.º ${b.n}${varios() ? ", " + esc(nS(b.sitio)) : ""}</span></a>${dias.map((k, i) => `<button type="button" class="hueco${sem(k) % 6 ? "" : " finde"}" style="grid-column:${i + 2}" data-hueco="${esc(b.id)}|${k}"${k < hoy() || tapa(k) ? " disabled" : ""} aria-label="Reservar ${esc(R.nombreBici(st(), b))} el ${R.corto(k)}"></button>`).join("")}${oc.map(o => {
        const a = Math.max(0, R.cuantos(d0, o[0]) - 1), z = Math.min(n, R.cuantos(d0, o[1])), r = st().reservas[o[3]], t = r ? r.nombre : o[2] === "REVISION" ? "Revisión" : ((b.bloqueos.find(x => x.id === o[3]) || {}).t || "Cerrada");
        return `<button type="button" class="barra-r ${o[2]}${r && r.estado === "ENTREGADA" && r.h < hoy() ? " tarde" : ""}" style="grid-column:${a + 2}/${z + 2}" ${r ? `data-res="${esc(r.id)}"` : o[2] === "BLOQUEO" ? `data-a="desbloquear" data-id="${esc(b.id)}" data-b="${esc(o[3])}"` : `data-a="lista" data-id="${esc(b.id)}"`} title="${esc(t)}, ${R.corto(o[0])} a ${R.corto(o[1])}">${esc(t)}</button>`; }).join("")}</div>`;
    };
    const izq = $(".cuadro") ? $(".cuadro").scrollLeft : 0, l = modelos(S.fam).flatMap(m => R.bicisDe(st(), m.id)).filter(b => !S.sitio || !varios() || b.sitio === S.sitio);
    $("#lista").innerHTML = `<div class="cabeza"><h1>Calendario</h1><div class="nav-mes"><button type="button" data-mueve="-7" aria-label="Una semana antes">${ico("izq")}</button><button type="button" class="txt" data-mueve="0">Hoy</button><button type="button" data-mueve="7" aria-label="Una semana después">${ico("der")}</button></div><button type="button" class="b" data-a="nueva">Reservar</button></div>${varios() ? `<div class="filtros-f" role="group" aria-label="Tienda" style="margin-bottom:8px">${[{ id: "", n: "Todas las tiendas" }].concat(sitios()).map(x => `<button type="button" data-sitio="${esc(x.id)}" aria-pressed="${S.sitio === x.id}">${esc(x.n)}</button>`).join("")}</div>` : ""}${filtros()}
      <div class="cuadro"><div class="cuadro-d" style="--n:${n}"><div class="cf cf-dias"><span class="nom">${MESES[+d0.slice(5, 7) - 1]}${d0.slice(5, 7) !== dn.slice(5, 7) ? " y " + MESES[+dn.slice(5, 7) - 1] : ""}</span>${dias.map((k, i) => `<span class="${k === hoy() ? "hoy" : ""}" style="grid-column:${i + 2}">${DIAS[sem(k)]}<b>${+k.slice(8)}</b></span>`).join("")}</div>${l.map(fila).join("")}</div></div>${l.length ? LEY : `<p class="sub">No hay bicis de este tipo.</p>`}`;
    if ($(".cuadro")) $(".cuadro").scrollLeft = izq;
  }

  // ---------- Bicis ----------
  function pintaBicis() {
    if (!Object.keys(st().modelos).length) return vacio();
    const li = (id, t, n, mas) => `<li><a href="#bicis/${id}"${S.fam === id ? ` aria-current="page"` : ""}>${t}<span>${n}</span></a>${mas || ""}</li>`, cuantas = f => modelos(f).length;
    const menu = `<nav class="menu-f" aria-label="Tipos de bici"><ul>${R.GRUPOS.map(g => g.id === "E" ? li("E", g.nombre, cuantas("E"), `<ul>${R.FAMILIAS.filter(f => f.grupo === "E").map(f => li(f.id, f.corto, cuantas(f.id))).join("")}</ul>`) : li(g.id, g.nombre, cuantas(g.id))).join("")}</ul></nav>`;
    const l = modelos(S.fam || "E"), t = S.fam && S.fam !== "E" ? nombreF(S.fam) : "Eléctricas", mn = R.sumar(hoy(), 1);
    const ficha = m => { const b = R.bicisDe(st(), m.id), ta = R.TALLAS.filter(x => b.some(y => y.talla === x)); return `<article class="modelo">${foto(m, "foto")}<h3><a href="#m/${esc(m.id)}">${esc(m.nombre)}</a></h3><span class="marca">${esc(m.marca)}${S.fam === "E" ? (m.marca ? ", " : "") + R.familia(m.fam).corto.toLowerCase() : ""}${m.web ? "" : ". No sale en la web"}</span><p class="precio"><b>${R.euros(m.dia)}</b> al día, ${R.euros(m.semana)} la semana</p><div class="tallas">${ta.map(x => { const libre = b.some(y => y.talla === x && !R.choca(st(), y.id, mn, mn, hoy())); return `<span class="talla${libre ? "" : " no"}" title="${libre ? "Libre mañana" : "Ocupada mañana"}">${esc(x)}</span>`; }).join("") || `<span class="sub">Sin bicis todavía</span>`}</div></article>`; };
    $("#lista").innerHTML = `<div class="catalogo">${menu}<div><div class="cabeza"><h1>${t}</h1><button type="button" class="b s" data-a="nuevoModelo">Añadir modelo</button></div>${l.length ? `<div class="modelos">${l.map(ficha).join("")}</div>` : `<p class="sub">Todavía no hay ningún modelo de este tipo.</p>`}</div></div>`;
  }
  const mes0 = () => S.mes || hoy().slice(0, 7);
  function pintaModelo() {
    const m = st().modelos[S.modelo], k = mes0(), a = +k.slice(0, 4), me = +k.slice(5), n = new Date(a, me, 0).getDate(), hueco = (sem(k + "-01") + 6) % 7, l = R.bicisDe(st(), m.id), f = m.fotos.filter(x => src(x)); if (S.foto >= f.length) S.foto = 0;
    const mini = b => { const oc = R.ocupados(st(), b.id, hoy()); return `<div class="mes">${SEM.map(x => `<span>${x}</span>`).join("")}${Array.from({ length: n }, (_, i) => { const d = k + "-" + String(i + 1).padStart(2, "0"), o = oc.filter(x => x[0] <= d && x[1] >= d).sort((x, y) => (x[2] === "HECHA") - (y[2] === "HECHA"))[0], r = o && st().reservas[o[3]];
      return `<button type="button"${i ? "" : ` style="grid-column:${hueco + 1}"`} class="${o ? o[2] : ""}${d === hoy() ? " hoy" : ""}" ${r ? `data-res="${esc(r.id)}" title="${esc(r.nombre)}"` : o && o[2] === "BLOQUEO" ? `data-a="desbloquear" data-id="${esc(b.id)}" data-b="${esc(o[3])}"` : `data-hueco="${esc(b.id)}|${d}"`}${!r && (d < hoy() || o && o[2] === "REVISION") ? " disabled" : ""} aria-label="${i + 1} de ${MESES[me - 1]}, ${r ? "reservada por " + esc(r.nombre) : o ? "cerrada" : "libre"}">${i + 1}</button>`; }).join("")}</div>`; };
    $("#lista").innerHTML = `<a class="volver" href="#bicis/${m.fam}">${ico("izq")}${nombreF(m.fam)}</a><div class="ficha-m"><div class="galeria">${f.length ? `<img class="grande" src="${esc(entera(f[S.foto]))}" alt="${esc(m.nombre)}">${f.length > 1 ? `<div>${f.map((x, i) => `<button type="button" data-foto="${i}" aria-pressed="${i === S.foto}" aria-label="Foto ${i + 1}"><img src="${esc(src(x))}" data-g="${esc(entera(x))}" alt=""></button>`).join("")}</div>` : ""}` : `<span class="grande foto sin">${ico("bici")}</span>`}</div>
      <div><span class="sub">${esc(m.marca)}</span><h1>${esc(m.nombre)}</h1><div class="tarifa"><div><b>${R.euros(m.dia)}</b>un día</div><div><b>${R.euros(m.semana)}</b>una semana, ${R.euros(R.ahorro(m, 7))} menos</div><div><b>${R.euros(m.fianza)}</b>fianza</div></div>${m.texto ? `<p>${esc(m.texto)}</p>` : ""}<ul class="datos-m">${m.datos.map(x => `<li>${esc(x)}</li>`).join("")}</ul><div class="botones"><button type="button" class="b" data-a="nueva" data-modelo="${esc(m.id)}">Reservar</button><button type="button" class="b s" data-a="editarModelo">Cambiar datos</button></div></div></div>
      <div class="cabeza" style="margin-bottom:0"><h2 style="margin:0;font-size:1.2rem">Calendario de cada bici</h2><div class="nav-mes"><button type="button" data-mes="-1" aria-label="Mes anterior">${ico("izq")}</button><b>${MESES[me - 1]} ${a}</b><button type="button" data-mes="1" aria-label="Mes siguiente">${ico("der")}</button></div><button type="button" class="b s" data-a="nuevaBici">Añadir una bici</button></div>
      ${l.length ? `<div class="unidades">${l.map(b => `<section class="unidad"><header><b>Talla ${esc(b.talla)}</b><span class="sub">n.º ${b.n}${varios() ? ", en " + esc(nS(b.sitio)) : ""}${b.serie ? ", " + esc(b.serie) : ""}</span><button type="button" class="enl" data-a="editarBici" data-id="${esc(b.id)}">Opciones</button></header>${b.rev ? `<p class="rev"><span>En revisión</span><button type="button" class="b s" data-a="lista" data-id="${esc(b.id)}">Está lista</button></p>` : ""}${mini(b)}</section>`).join("")}</div>${LEY}` : `<p class="sub">Añade las bicis que tengáis de este modelo. Cada una lleva su talla y su calendario.</p>`}`;
  }

  // ---------- Reserva abierta ----------
  function pintaPanel() {
    const r = r0(), z = $("#panel"); document.body.classList.toggle("con-panel", !!r); z.hidden = !r; if (!r) { z.innerHTML = ""; return; }
    const m = modelo(r), viva = r.estado === "RESERVADA" || r.estado === "ENTREGADA", tarde = r.estado === "ENTREGADA" && r.h < hoy(), ok = R.aceptado(st(), r), debe = R.debe(r), sube = z.dataset.r === r.id ? z.scrollTop : 0, tel = String(r.tel).replace(/[^\d+]/g, "");
    const par = (a, b, c) => b ? `<div${c ? ` class="${c}"` : ""}><dt>${a}</dt><dd>${b}</dd></div>` : "";
    const principal = r.estado === "RESERVADA" ? `<button type="button" class="b" data-a="entregar">Entregar la bici</button>` : r.estado === "ENTREGADA" ? `<button type="button" class="b" data-a="devolver">La bici ha vuelto</button>` : "";
    const fotos = c => { const l = r.fotos.filter(f => f.c === c); return `<div class="seccion"><h2>${c === "SALIDA" ? "Fotos al salir" : "Fotos al volver"}</h2>${l.length ? `<div class="fotos-r">${l.map(f => `<button type="button" data-ver="${esc(f.id)}" aria-label="Ver la foto">${D.mini(f.id) ? `<img src="${D.mini(f.id)}" alt="">` : ico("foto")}</button>`).join("")}</div>` : ""}<div class="botones"><button type="button" class="b s" data-a="foto" data-c="${c}">${ico("foto")}Añadir fotos</button></div></div>`; };
    const ps = R.pasos(st(), r), BOT = { firma: ["Contrato firmado", "Contrato y firma del cliente", "Firmar", "pantalla"], fianza: ["Fianza recibida", "Fianza de " + R.euros(r.pide), "Apuntar", "fianza"], cobro: [R.pagado(r) ? "Cobrado" : "Sin nada que cobrar", "Cobrar " + R.euros(debe), "Cobrar", "cobrar"], fotos: ["Fotos de cómo sale", "Fotos de cómo sale", "Hacer fotos", "foto", "SALIDA"], fotosVuelta: ["Fotos de cómo vuelve", "Fotos de cómo vuelve", "Hacer fotos", "foto", "VUELTA"], devolverFianza: ["", "Devolver la fianza", "Devolver", "devolverFianza"] };
    const pasos = ps.length ? `<div class="pasos-a"><h2>${r.estado === "RESERVADA" ? "Para entregarla" : r.estado === "ENTREGADA" ? "Cuando vuelva" : "Para cerrarla"}</h2><ol>${ps.map(p => { const x = BOT[p.k]; return p.ok ? `<li class="ok"><span>${x[0]}</span></li>` : `<li><span>${x[1]}</span><button type="button" class="b s" data-a="${x[3]}"${x[4] ? ` data-c="${x[4]}"` : ""}>${x[2]}</button></li>`; }).join("")}</ol>${principal}</div>` : principal ? `<div class="botones uno">${principal}</div>` : "";
    const enPaso = k => ps.some(p => p.k === k && !p.ok), trazo = (k, t) => `<figure class="firma-r"><button type="button" data-ver="${esc(k)}" aria-label="Ver la firma">${D.mini(k) ? `<img src="${D.mini(k)}" alt="">` : ico("foto")}</button><figcaption>${t}</figcaption></figure>`;
    z.dataset.r = r.id;
    z.innerHTML = `<div class="arriba"><div><span class="estado-r ${tarde ? "tarde" : r.estado}">${tarde ? "Con retraso" : R.ESTADOS[r.estado]}</span>${D.enviandose(r.id) ? ` <span class="sub">Guardando</span>` : ""}<h1 style="margin-top:8px">${esc(r.nombre)}</h1></div><button type="button" class="x" data-a="cerrar" aria-label="Cerrar">${ico("cerrar")}</button></div>
      ${pasos}${cerrada(r) && urlResena() && movilDe(r).length >= 9 ? `<div class="botones uno"><button type="button" class="b wa" data-a="resena">Pedir reseña</button></div>` : ""}${foto(m, "foto-r")}<dl class="pares">${par("Bici", esc(R.nombreBici(st(), bici(r))))}${par("Días", rango(r) + `<br><span class="sub">${plural(R.cuantos(r.d, r.h), "día", "días")}</span>`)}${varios() && r.sitio ? par("Se recoge en", esc(nS(r.sitio))) + par("Se devuelve en", esc(nS(r.vuelveEn))) : ""}${par("Teléfono", `<a href="tel:${esc(tel)}">${esc(r.tel)}</a>`)}${par("Correo", esc(r.mail))}${par("Altura", esc(r.altura))}${par("La lleva", esc((r.resp || []).join(" y ") || "Cualquiera"))}${par("Ha llegado por", r.origen === "WEB" ? "La web" : "La tienda" + (r.por ? ", " + esc(r.por) : ""))}${par("Nota", esc(r.nota))}</dl>
      <div class="seccion"><h2>Precio</h2><dl class="pares">${par("Alquiler", R.euros(r.alquiler) + (r.alquiler !== r.tarifa ? `<br><span class="sub">tarifa ${R.euros(r.tarifa)}</span>` : ""))}${r.extras.map(e => par(esc(e.n) + (e.c > 1 ? " x " + e.c : ""), e.t ? R.euros(e.t) : "Incluido")).join("")}${r.cargo ? par("Cargo: " + esc(r.cargoPor), R.euros(r.cargo)) : ""}${par("Total", R.euros(R.total(r) + (r.cargo || 0)), "total")}${R.pagado(r) ? par("Cobrado", R.euros(R.pagado(r))) : ""}${debe ? par("Queda por cobrar", `<span class="falta-s">${R.euros(debe)}</span>`) : ""}</dl><div class="botones">${debe && !enPaso("cobro") ? `<button type="button" class="b s" data-a="cobrar">Cobrar ${R.euros(debe)}</button>` : ""}${!viva && r.estado !== "DEVUELTA" && R.pagado(r) > 0 ? `<button type="button" class="b s" data-a="devolverPago">Devolver lo cobrado</button>` : ""}</div></div>
      <div class="seccion"><h2>Fianza</h2>${r.fianza ? r.fianza.vuelta ? `<p class="hecho-s">Devuelta: ${R.euros(r.fianza.dev)}${r.fianza.dev < r.fianza.cent ? ` de ${R.euros(r.fianza.cent)}` : ""}</p>${r.fianza.motivo ? `<p class="sub">${esc(r.fianza.motivo)}</p>` : ""}` : `<p class="hecho-s">Recibida: ${R.euros(r.fianza.cent)}, ${R.MEDIOS[r.fianza.medio].toLowerCase()}</p>${r.estado !== "ENTREGADA" && !enPaso("devolverFianza") ? `<div class="botones"><button type="button" class="b s" data-a="devolverFianza">Devolver la fianza</button></div>` : ""}` : r.pide ? `<p class="sub">Hay que pedir ${R.euros(r.pide)} al entregar la bici.</p>` : `<p class="sub">Sin fianza.</p>`}</div>
      <div class="seccion"><h2>Contrato</h2>${ok ? `<p class="hecho-s">${r.contrato.papel ? "Firmado en papel" : "Aceptado por " + esc(r.contrato.nombre)}, ${cuando(r.contrato.f)}</p>${r.contrato.dni ? `<p class="sub">Documento: ${esc(r.contrato.dni)}</p>` : ""}${r.contrato.firma ? trazo(r.contrato.firma, "Firma del contrato") : ""}` : r.contrato ? `<p class="falta-s">La reserva ha cambiado: tiene que aceptarla otra vez.</p>` : `<p class="sub">El cliente todavía no ha aceptado las condiciones.</p>`}${viva && !ok ? `<div class="botones">${D.info.whats && !D.movil ? `<button type="button" class="b s" data-a="whats">Mandar por WhatsApp</button>` : ""}${r.mail ? `<button type="button" class="b s" data-a="correo">Mandar por correo</button>` : ""}<button type="button" class="b t" data-a="papel">Firmado en papel</button></div>` : ""}${r.firmaVuelta ? trazo(r.firmaVuelta.id, "Firma al devolverla, " + cuando(r.firmaVuelta.f)) : ""}</div>
      ${viva || r.fotos.length ? fotos("SALIDA") + (r.estado !== "RESERVADA" ? fotos("VUELTA") : "") : ""}
      <div class="seccion"><h2>Lo que ha pasado</h2><ul class="hist-r">${(r.hist || []).slice().reverse().map(h => `<li>${esc(h.t)}<small>${cuando(h.f)}${h.por ? ", " + esc(h.por) : ""}</small></li>`).join("")}</ul><div class="botones"><button type="button" class="b s" data-a="nota">Añadir una nota</button>${viva ? `<button type="button" class="b s" data-a="cambiar">Cambiar la reserva</button>` : ""}${r.estado === "RESERVADA" ? `${r.d <= hoy() ? `<button type="button" class="b s" data-a="noRecogida">No la han recogido</button>` : ""}<button type="button" class="b t" data-a="anular">Anular</button>` : ""}${(r.estado === "ANULADA" || r.estado === "NO_RECOGIDA") && r.h >= hoy() ? `<button type="button" class="b s" data-a="recuperar">Recuperar</button>` : ""}</div></div>`;
    z.scrollTop = sube;
    const f = r.fotos.map(x => x.id).concat(firmas(r)).filter(x => !D.mini(x)), nf = r.id + f.length; if (f.length && !pide[nf]) { pide[nf] = 1; D.verMinis([r.id]).catch(() => {}); }
  }
  const pide = {};

  // ---------- Ajustes ----------
  function pintaAjustes() {
    const a = R.ajustesDe(st()), adm = D.info.admin, eq = [...new Set((D.info.equipo || []).concat(R.responsables(st())))];
    if (!adm) { $("#lista").innerHTML = `<div class="cabeza"><h1>Ajustes</h1></div><p>${esc(D.info.persona)}</p><p class="sub">Los precios de los extras, las condiciones y quién lleva el alquiler los cambia administración.</p><button type="button" class="b s" data-a="salir">Salir</button>`; return; }
    $("#lista").innerHTML = `<div class="cabeza"><h1>Ajustes del alquiler</h1><button type="button" class="b s" data-a="salir">Salir</button></div>
      <section class="ajuste"><h2>Gestión alquiler</h2><p class="sub">Solo entran en el alquiler estas personas y administración. Cada reserva entra a su nombre${WEB ? ", venga de la web o de la tienda," : ""} y les llega un aviso. Si no marcas a nadie, entra todo el equipo de la tienda.</p><div class="extras">${eq.map(n => `<label><input type="checkbox" name="resp" value="${esc(n)}"${a.responsables.includes(n) ? " checked" : ""}>${esc(n)}</label>`).join("")}</div></section>
      ${varios() ? `<section class="ajuste"><h2>Tiendas</h2><p class="sub">Cada reserva le entra a quien lleva la tienda de recogida. Si la bici se deja en otra, la vuelta le sale a quien lleva esa.</p>${sitios().map(s => `<div class="extras" data-tienda="${esc(s.id)}"><b>${esc(s.n)}</b>${eq.map(n => `<label><input type="checkbox" name="respT" value="${esc(n)}"${s.resp.includes(n) ? " checked" : ""}>${esc(n)}</label>`).join("")}</div>`).join("")}</section>` : ""}
      <section class="ajuste"${NO}><h2>Reservas por la web</h2><div class="extras"><label><input type="checkbox" name="web"${a.web ? " checked" : ""}>Se puede reservar en la web</label></div><div class="dos"><label>Días de antelación<input type="number" name="antelacion" min="0" max="30" value="${a.antelacion}"></label><label>Hasta cuántos días vista<input type="number" name="vista" min="7" max="365" value="${a.vista}"></label></div></section>
      <section class="ajuste"><h2>Extras</h2><p class="sub">Los que marques se ofrecen ${WEB ? "en la web y en la tienda" : "al reservar"}. Los de precio por día bajan por semanas, como la bici.</p><div id="extras-f">${a.extras.map(filaExtra).join("")}</div><div class="botones"><button type="button" class="b t" data-a="masExtra">Añadir otro</button><button type="button" class="b" data-a="guardaExtras">Guardar los extras</button></div></section>
      <section class="ajuste"><h2>Condiciones del alquiler</h2><p class="sub">Es lo que acepta el cliente. Si las cambias, quien ya había aceptado conserva las suyas.</p><textarea id="cond" maxlength="8000" aria-label="Condiciones del alquiler">${esc(a.condiciones)}</textarea><div class="botones"><button type="button" class="b" data-a="guardaCond">Guardar las condiciones</button></div></section>`;
  }
  const filaExtra = e => `<div class="ex-f" data-ex="${esc(e.id)}"><input name="n" maxlength="60" value="${esc(e.n)}" aria-label="Nombre"><input name="p" inputmode="decimal" value="${enCaja(e.p)}" aria-label="Precio en euros"><select name="por" aria-label="Cómo se cobra"><option value="dia"${e.por === "dia" ? " selected" : ""}>por día</option><option value="vez"${e.por !== "dia" ? " selected" : ""}>una vez</option></select><label><input type="checkbox" name="on"${e.on ? " checked" : ""}>Se ofrece</label></div>`;

  // ---------- Formularios ----------
  function reservar(op) {
    op = op || {}; const r = op.reserva ? st().reservas[op.reserva] : null, b0 = st().bicis[op.bici || (r && r.bici)], a = R.ajustesDe(st()), mm = (b0 && b0.modelo) || op.modelo || "", fuera = r && r.estado === "ENTREGADA";
    const ops = R.FAMILIAS.map(f => { const l = modelos(f.id).filter(m => R.bicisDe(st(), m.id).length); return l.length ? `<optgroup label="${f.nombre}">${l.map(m => `<option value="${esc(m.id)}"${m.id === mm ? " selected" : ""}>${esc(m.nombre)}</option>`).join("")}</optgroup>` : ""; }).join("");
    if (!ops) return di("Añade antes alguna bici.");
    const d1 = op.d || (r && r.d) || hoy(), s0 = r ? r.sitio : b0 ? R.donde(st(), b0.id, d1) : S.sitio || (sitios().find(x => x.resp.includes(D.info.persona)) || sitios()[0] || {}).id, cat = a.extras.filter(e => e.on).concat(r ? r.extras.filter(e => !a.extras.some(x => x.on && x.id === e.id)) : []), pone = r ? r.alquiler !== r.tarifa : false;
    const d = dialogo(`<h2>${r ? "Cambiar la reserva" : "Reservar una bici"}</h2><div class="dos"><label>Modelo<select name="modelo"${fuera ? " disabled" : ""}>${ops}</select></label><label>Bici<select name="bici"${fuera ? " disabled" : ""}></select></label></div>${varios() ? `<div class="dos"><label>Se recoge en<select name="sale"${r ? " disabled" : ""}>${opS(s0)}</select></label><label>Se devuelve en<select name="deja">${opS((r && r.vuelveEn) || s0)}</select></label></div>` : ""}<div class="dos"><label>Recogida<input type="date" name="d" value="${d1}"${r ? "" : ` min="${hoy()}"`}${fuera ? " disabled" : ""}></label><label>Devolución, ese día incluido<input type="date" name="h" value="${(r && r.h) || op.h || d1}"></label></div><div class="resumen-p" id="resumen" aria-live="polite"></div>
      <fieldset class="extras"><legend>Extras</legend>${cat.map(e => `<label><input type="checkbox" name="ex" value="${esc(e.id)}"${r && r.extras.some(x => x.id === e.id) ? " checked" : ""}><span>${esc(e.n)}</span><span data-pe="${esc(e.id)}"></span></label>`).join("")}</fieldset>
      <div class="dos"><label>Nombre y apellidos<input name="nombre" maxlength="120" autocomplete="off" value="${esc(r ? r.nombre : "")}"></label><label>Teléfono<input name="tel" type="tel" maxlength="40" autocomplete="off" value="${esc(r ? r.tel : "")}"></label><label>Correo, para mandarle la reserva<input name="mail" type="email" maxlength="120" autocomplete="off" value="${esc(r ? r.mail : "")}"></label><label>Altura, para la talla<input name="altura" maxlength="20" autocomplete="off" value="${esc(r ? r.altura : "")}" placeholder="1,75"></label></div>
      <div class="dos"><label>Precio del alquiler<input name="alquiler" inputmode="decimal" autocomplete="off" value="${pone ? enCaja(r.alquiler) : ""}"></label><label>Fianza<input name="pide" inputmode="decimal" autocomplete="off" value="${r ? enCaja(r.pide) : ""}"${r && !r.fianza ? "" : " disabled"}></label></div><label style="margin-top:12px">Nota<textarea name="nota" maxlength="600" rows="2" style="min-height:60px">${esc(r ? r.nota : "")}</textarea></label>${r && a.responsables.length > 1 ? `<fieldset class="extras"><legend>La lleva</legend>${a.responsables.map(n => `<label><input type="checkbox" name="lleva" value="${esc(n)}"${(r.resp || []).includes(n) ? " checked" : ""}><span>${esc(n)}</span></label>`).join("")}</fieldset>` : ""}${pie(r ? "Guardar" : "Reservar")}`, f => {
      const e = f.elements, v = { d: e.d.value, h: e.h.value, extras: [...f.querySelectorAll("[name=ex]:checked")].map(x => ({ id: x.value, c: ((r && r.extras.find(y => y.id === x.value)) || { c: 1 }).c })), nombre: e.nombre.value, tel: e.tel.value, mail: e.mail.value, altura: e.altura.value, nota: e.nota.value }, p = e.alquiler.value.trim() ? cent(e.alquiler.value) : undefined;
      if (p === null) { malo("El precio no se entiende. Escríbelo como 45 o 45,50."); return false; }
      const auto = e.bici.value.startsWith("*"); let y; if (e.deja) { v.vuelveEn = e.deja.value; if (!r) v.sitio = e.sale.value; }
      if (r) {
        if (!fuera) { v.bici = auto ? elegida(e) : e.bici.value; if (!v.bici) { malo("No queda ninguna libre esos días."); return false; } } else delete v.d;
        if (!e.pide.disabled) { v.pide = cent(e.pide.value || "0"); if (v.pide === null) { malo("La fianza no se entiende."); return false; } }
        const m = st().modelos[(st().bicis[v.bici || r.bici]).modelo]; v.alquiler = p === undefined ? R.precio(m, R.cuantos(v.d || r.d, v.h)) : p;
        if (a.responsables.length > 1) { const l = [...f.querySelectorAll("[name=lleva]:checked")].map(x => x.value); if (l.join() !== (r.resp || []).join()) v.resp = l; }
        y = D.hacer({ op: "cambiar", reserva: r.id, campos: v });
      } else { v.alquiler = p; if (p === undefined) delete v.alquiler; if (auto) { v.modelo = e.modelo.value; v.talla = e.bici.value.slice(1); } else v.bici = e.bici.value; y = D.hacer({ op: "reservar", id: D.id("r"), datos: v }); }
      if (y.error) { malo(y.error); return false; }
      sucio = false; if (y.nueva) setTimeout(() => { location.hash = "#r/" + y.nueva; }, 0); pinta(); di(r ? "Cambios guardados" : WEB ? "Reservada. En la web ya no se ofrece esos días" : "Reservada. En las demás tiendas ya sale ocupada");
    }, true), f = d.querySelector("form"), e = f.elements;
    const elegida = x => { const t = x.bici.value.slice(1), l = R.bicisDe(st(), x.modelo.value, t); if (r && l.some(b => b.id === r.bici) && !R.choca(st(), r.bici, x.d.value, x.h.value, hoy(), r.id) && aqui(r.bici)) return r.bici; const b = R.libre(st(), x.modelo.value, t, x.d.value, x.h.value, hoy(), x.sale && x.sale.value, x.deja && x.deja.value); return b ? b.id : ""; };
    const aqui = b => !e.sale || fuera || R.encaja(st(), b, e.d.value, e.h.value, e.sale.value, e.deja.value, r ? r.id : "");
    const bien = () => R.bueno(e.d.value) && R.bueno(e.h.value) && e.h.value >= e.d.value && R.cuantos(e.d.value, e.h.value) <= R.MAX_DIAS;
    function lasBicis(elige) {
      const l = R.bicisDe(st(), e.modelo.value).filter(b => !e.sale || fuera || !bien() || R.donde(st(), b.id, e.d.value, r ? r.id : "") === e.sale.value), t = R.TALLAS.filter(x => l.some(b => b.talla === x)), ok = bien(), libre = b => !ok || (!R.choca(st(), b.id, e.d.value, e.h.value, hoy(), r ? r.id : "") && aqui(b.id)), antes = elige || e.bici.value;
      e.bici.innerHTML = t.map(x => { const y = l.filter(b => b.talla === x), n = y.filter(libre).length; return `<option value="*${x}"${n ? "" : " disabled"}>Talla ${x}${n ? n < y.length ? ", " + plural(n, "libre", "libres") : "" : ", ocupada"}</option>` + (y.length > 1 || y.some(b => b.id === antes) ? y.map(b => `<option value="${esc(b.id)}"${libre(b) ? "" : " disabled"}>Talla ${x}, la n.º ${b.n}${libre(b) ? "" : ", ocupada"}</option>`).join("") : ""); }).join("");
      const o = [...e.bici.options]; if (o.some(x => x.value === antes && !x.disabled)) e.bici.value = antes; else { const y = o.find(x => !x.disabled); if (y) e.bici.value = y.value; else e.bici.selectedIndex = -1; }
    }
    function cuenta() {
      const z = $("#resumen"), m = st().modelos[e.modelo.value], b = d.querySelector(".pie .b:not(.s)"); let no = "";
      if (!bien()) no = e.h.value < e.d.value ? "La devolución no puede ser antes que la recogida." : "Revisa las fechas."; else if (e.bici.selectedIndex < 0 || e.bici.selectedOptions[0].disabled) no = "No queda ninguna libre esos días. Prueba con otras fechas u otro modelo.";
      z.classList.toggle("no", !!no); b.disabled = !!no; if (no) { z.textContent = no; return; }
      const n = R.cuantos(e.d.value, e.h.value), p = R.precio(m, n), pu = e.alquiler.value.trim() ? cent(e.alquiler.value) : null; let ex = 0; e.alquiler.placeholder = enCaja(p); if (!r) e.pide.value = enCaja(m.fianza);
      cat.forEach(x => { const t = R.precioExtra(x, n, 1), c = f.querySelector(`[data-pe="${x.id}"]`); if (c) c.textContent = t ? R.euros(t) : "Gratis"; if (f.querySelector(`[name=ex][value="${x.id}"]`).checked) ex += t; });
      z.innerHTML = `<b>${R.euros((pu === null ? p : pu) + ex)}</b> por ${plural(n, "día", "días")}<span>${pu === null && R.ahorro(m, n) ? "Con el precio de semana se ahorra " + R.euros(R.ahorro(m, n)) + ". " : ""}Fianza aparte: ${R.euros(r ? r.pide : m.fianza)}.</span>`;
    }
    f.addEventListener("change", x => { if (x.target.name === "sale" && e.deja) e.deja.value = e.sale.value; if (x.target.name === "d" && e.h.value < e.d.value) e.h.value = e.d.value; if (/^(modelo|d|h|sale|deja)$/.test(x.target.name)) lasBicis(); cuenta(); }); e.alquiler.addEventListener("input", cuenta);
    lasBicis(b0 ? b0.id : ""); cuenta(); if (op.bici) e.nombre.focus();
  }
  function modeloF(m) {
    const nuevo = !m, idm = m ? m.id : D.id("m"); let fotos = m ? m.fotos.slice() : [], url = m ? m.url : ""; m = m || { fam: S.fam && S.fam !== "E" ? S.fam : "EM", marca: "", nombre: "", texto: "", datos: [], web: true }; const F = R.familia(m.fam);
    const d = dialogo(`<h2>${nuevo ? "Añadir un modelo" : "Cambiar datos"}</h2>${nuevo && D.info.importa ? `<div class="dos" style="grid-template-columns:1fr auto;align-items:end"><label>Copiar de vuestra web<input name="enl" type="url" autocomplete="off" placeholder="Pega la dirección de la bici"></label><button type="button" class="b s" id="copiar">Copiar</button></div>` : ""}
      <div class="dos"><label>Tipo<select name="fam">${R.FAMILIAS.map(f => `<option value="${f.id}"${f.id === m.fam ? " selected" : ""}>${f.nombre}</option>`).join("")}</select></label><label>Marca<input name="marca" maxlength="80" value="${esc(m.marca)}"></label></div><label style="margin-top:12px">Modelo<input name="nombre" maxlength="80" value="${esc(m.nombre)}"></label>
      <div class="dos tres"><label>Un día<input name="dia" inputmode="decimal" value="${enCaja(m.dia || F.dia)}"></label><label>Una semana<input name="semana" inputmode="decimal" value="${enCaja(m.semana || F.semana)}"></label><label>Fianza<input name="fianza" inputmode="decimal" value="${enCaja(m.fianza === undefined ? F.fianza : m.fianza)}"></label></div>
      <label style="margin-top:12px">Características, una por línea<textarea name="datos" rows="6">${esc(m.datos.join("\n"))}</textarea></label><label>Descripción<textarea name="texto" rows="3" maxlength="1500">${esc(m.texto)}</textarea></label>
      <div class="seccion"><h2>Fotos</h2><div class="fotos-r" id="fo"></div><div class="botones"><label class="b s" style="margin:0">${ico("foto")}Subir una foto<input type="file" id="sube" accept="image/*" hidden></label></div></div><div class="extras"${NO}><label><input type="checkbox" name="web"${m.web ? " checked" : ""}>Se ofrece en la web</label></div>
      <div class="pie varios">${nuevo ? "" : `<button class="b t" value="baja">Dejar de alquilarlo</button>`}<button type="button" class="b s" data-r="no">Cancelar</button><button class="b">Guardar</button></div>`, (f, que) => {
      const e = f.elements;
      if (que === "baja") { const vivas = Object.values(st().reservas).some(r => r.modelo === idm && (r.estado === "RESERVADA" || r.estado === "ENTREGADA")); if (vivas) { malo("Tiene reservas abiertas. Ciérralas o pásalas a otra bici antes de retirarlo."); return false; } if (!haz({ op: "modelo", id: idm, campos: { baja: true } })) return false; location.hash = "#bicis"; di("Retirado. Sus reservas siguen guardadas", () => haz({ op: "modelo", id: idm, campos: { baja: false } })); return; }
      const v = { fam: e.fam.value, marca: e.marca.value, nombre: e.nombre.value, texto: e.texto.value, datos: e.datos.value.split("\n"), fotos, url, web: e.web.checked, dia: cent(e.dia.value), semana: cent(e.semana.value), fianza: cent(e.fianza.value || "0") };
      const y = D.hacer({ op: "modelo", id: idm, campos: v }); if (y.error) { malo(y.error); return false; } sucio = false; if (nuevo) setTimeout(() => { location.hash = "#m/" + idm; }, 0); pinta(); di(nuevo ? "Guardado. Ahora añade sus bicis" : "Guardado");
    }, true), f = d.querySelector("form"), e = f.elements;
    const pf = () => { $("#fo").innerHTML = fotos.map((x, i) => `<button type="button" data-qf="${i}" aria-label="Quitar esta foto" title="Quitar">${src(x) ? `<img src="${esc(src(x))}" data-g="${esc(entera(x))}" alt="">` : ico("foto")}</button>`).join("") || `<p class="sub" style="grid-column:1/-1">Todavía no hay ninguna.</p>`; }; pf();
    $("#fo").onclick = x => { const b = x.target.closest("[data-qf]"); if (b && confirm("¿Quitar esta foto?")) { fotos.splice(+b.dataset.qf, 1); sucio = true; pf(); } };
    $("#sube").onchange = async x => { const a = x.target.files[0]; if (!a) return; x.target.value = ""; try { fotos.push("foto:" + await D.foto(idm, a)); sucio = true; pf(); } catch (z) { malo(z.message); } };
    e.fam.onchange = () => { const g = R.familia(e.fam.value); if (nuevo) ["dia", "semana", "fianza"].forEach(k => { e[k].value = enCaja(g[k]); }); };
    if ($("#copiar")) $("#copiar").onclick = async x => { const b = x.currentTarget; b.disabled = true; try { const p = await D.importar(e.enl.value.trim()); e.marca.value = p.marca || e.marca.value; e.nombre.value = p.nombre; e.datos.value = p.datos.join("\n"); e.texto.value = p.texto; fotos = p.fotos; url = p.url; sucio = true; pf(); } catch (z) { malo(z.message); } b.disabled = false; };
  }
  function biciF(b, m) {
    const nuevo = !b, idb = b ? b.id : D.id("b"), s0 = b ? b.sitio : S.sitio || (sitios()[0] || {}).id; b = b || { modelo: m, talla: "M", serie: "", nota: "" };
    dialogo(`<h2>${nuevo ? "Añadir una bici" : esc(R.nombreBici(st(), b))}</h2>${nuevo ? `<p class="sub">Una por cada bici que tengáis. Si hay dos iguales, añade dos.</p>` : ""}<div class="dos"><label>Talla<select name="talla">${R.TALLAS.map(t => `<option${t === b.talla ? " selected" : ""}>${t}</option>`).join("")}</select></label><label>Número de serie<input name="serie" maxlength="60" value="${esc(b.serie)}"></label></div>${varios() ? `<label style="margin-top:12px">Está en<select name="sitio">${opS(s0)}</select></label>` : ""}${nuevo ? "" : `<fieldset class="extras"><legend>Cerrarla unos días</legend><div class="dos"><label style="display:block">Desde<input type="date" name="cd" min="${hoy()}"></label><label style="display:block">Hasta<input type="date" name="ch" min="${hoy()}"></label></div><label style="display:block;margin-top:10px">Por qué<input name="cm" maxlength="80" placeholder="Feria, préstamo, avería" style="width:100%;height:auto;min-height:44px"></label></fieldset>`}
      <div class="pie varios">${nuevo ? "" : `<button class="b t" value="baja">Retirarla</button>`}<button type="button" class="b s" data-r="no">Cancelar</button><button class="b">Guardar</button></div>`, (f, que) => {
      const e = f.elements; let y;
      if (que === "baja") { y = D.hacer({ op: "bici", id: idb, campos: { baja: true } }); if (y.error) { malo(y.error); return false; } pinta(); di("Retirada", () => haz({ op: "bici", id: idb, campos: { baja: false } })); return; }
      if (!nuevo && (e.cd.value || e.ch.value)) { y = D.hacer({ op: "bloquear", bici: idb, id: D.id("x"), d: e.cd.value, h: e.ch.value || e.cd.value, motivo: e.cm.value }); if (y.error) { malo(y.error); return false; } }
      y = D.hacer({ op: "bici", id: idb, campos: Object.assign({ modelo: b.modelo, talla: e.talla.value, serie: e.serie.value }, e.sitio ? { sitio: e.sitio.value } : {}) }); if (y.error) { malo(y.error); return false; } sucio = false; pinta(); di("Guardado");
    });
  }
  const pregunta = (t, x, si, fn) => dialogo(`<h2>${t}</h2>${x}${pie(si)}`, fn);

  // ---------- Botones ----------
  // ---------- Reseñas de Google ----------
  /** Solo desde el terminal que manda los WhatsApp. El enlace lo deja guardado la tienda en ese mismo terminal. */
  const PEDIDA = "Reseña pedida por WhatsApp", urlResena = () => !D.info.whats || D.movil || D.DEMO === "bikephy" ? "" : D.DEMO ? "https://search.google.com/local/writereview?placeid=demostracion" : P.almacen.get("resenaEnlace", "");
  const cerrada = r => r.estado === "DEVUELTA" && !R.fianzaDentro(r) && !R.debe(r), movilDe = r => String(r.tel || "").replace(/\D/g, "").replace(/^00/, "");
  const pideResena = (r, alAcabar) => {
    const u = urlResena(), t = movilDe(r); if (!u || t.length < 9 || (alAcabar && $("#dlg").open)) return;
    const n = String(r.nombre).trim().split(" ")[0], ya = Object.values(st().reservas).filter(x => movilDe(x) === t).reduce((a, x) => (x.hist || []).reduce((b, h) => h.t.includes(PEDIDA) && h.f > b ? h.f : b, a), "");
    const v = r.idioma === "pt" ? `Olá, ${n}. Obrigado por alugar em ${D.info.tienda}. Se quiser contar como correu, pode deixar-nos uma avaliação no Google aqui: ${u}` : `Hola, ${n}. Gracias por alquilar en ${D.info.tienda}. Si quieres contar cómo te ha ido, puedes dejarnos una reseña en Google aquí: ${u}`;
    dialogo(`<div class="resena">${alAcabar ? `<p class="hecho-r">Alquiler terminado</p>` : ""}<div class="estre" aria-hidden="true">${`<svg viewBox="0 0 24 24"><path d="M12 2.6l2.9 5.9 6.5.9-4.7 4.6 1.1 6.4L12 17.3l-5.8 3.1 1.1-6.4L2.6 9.4l6.5-.9z"/></svg>`.repeat(5)}</div><h2>¿Le pides una reseña a ${esc(r.nombre)}?</h2><p class="sub">Se abre WhatsApp con el mensaje y el enlace ya puestos. Solo queda enviarlo.</p>${ya ? `<p class="ya-r">Ya se la pedisteis el ${cuando(ya)}. Con una vez basta.</p>` : ""}<button class="b wa">Pedir reseña por WhatsApp</button><button type="button" class="b t" data-r="no">Ahora no</button></div>`, () => {
      if (!D.DEMO) window.open("https://wa.me/" + (t.length === 9 ? (r.idioma === "pt" && t[0] === "9" ? "351" : "34") + t : t) + "?text=" + encodeURIComponent(v), "_blank", "noopener");
      haz({ op: "nota", reserva: r.id, texto: PEDIDA }, D.DEMO ? "En la demostración no se manda nada." : "");
    });
  };
  /** Con la bici de vuelta, la fianza devuelta y todo cobrado, sale sola. */
  const alTerminar = id => { const r = st().reservas[id]; if (r && cerrada(r)) setTimeout(() => pideResena(r, true), 0); };

  const ACC = {
    resena: r => pideResena(r),
    cerrar: () => { location.hash = "#" + S.vuelve; },
    nueva: b => reservar({ modelo: b.dataset.modelo }), cambiar: r => reservar({ reserva: r.id }),
    nuevoModelo: () => modeloF(), editarModelo: () => modeloF(st().modelos[S.modelo]), nuevaBici: () => biciF(null, S.modelo), editarBici: b => biciF(st().bicis[b.dataset.id]),
    lista: b => haz({ op: "lista", bici: b.dataset.id }, "Lista para alquilar"),
    desbloquear: b => { const x = st().bicis[b.dataset.id], y = x.bloqueos.find(z => z.id === b.dataset.b); pregunta("¿Volver a abrir estos días?", `<p>${esc(R.nombreBici(st(), x))}, ${R.corto(y.d)} a ${R.corto(y.h)}${y.t ? ". " + esc(y.t) : ""}.</p>`, "Abrir", () => { haz({ op: "bloquear", bici: x.id, quitar: y.id }, "Días abiertos"); }); },
    entregar(r) {
      const falta = [], b = st().bicis[r.bici]; if (b.rev) return di("Esta bici espera la revisión del taller. Márcala como lista o cambia la reserva a otra bici."); if (r.d > hoy()) return di("La reserva empieza el " + R.corto(r.d) + ". Cambia las fechas si se la lleva antes.");
      if (!R.aceptado(st(), r)) falta.push("No ha firmado el contrato"); if (r.pide && !r.fianza) falta.push("No ha dejado la fianza de " + R.euros(r.pide)); if (R.debe(r)) falta.push("Quedan por cobrar " + R.euros(R.debe(r))); if (!r.fotos.some(f => f.c === "SALIDA")) falta.push("No hay fotos de cómo sale la bici");
      pregunta("¿Entregar la bici?", `<p>${esc(R.nombreBici(st(), b))}, hasta ${fecha(r.h)}.</p>${falta.length ? `<p class="falta-s" style="margin-bottom:4px">Falta esto:</p><ul style="margin:0;padding-left:20px">${falta.map(x => `<li>${x}</li>`).join("")}</ul>` : `<p class="hecho-s">Contrato, fianza, cobro y fotos en regla.</p>`}`, falta.length ? "Entregar igualmente" : "Entregar", () => { if (!haz({ op: "entregar", reserva: r.id, igual: true }, "Entregada")) return false; });
    },
    devolver(r) {
      const t = r.h < hoy() ? R.cuantos(r.h, hoy()) - 1 : 0, c = t * modelo(r).dia;
      pregunta("La bici ha vuelto", `${t ? `<p class="falta-s">Con ${plural(t, "día", "días")} de retraso.</p>` : ""}<label>¿Trae algún daño o le falta algo?<textarea name="danos" rows="2" maxlength="600" placeholder="Déjalo en blanco si viene bien"></textarea></label><div class="dos"><label>Cargo, si lo hay<input name="cargo" inputmode="decimal" value="${t ? enCaja(c) : ""}"></label><label>A qué se debe<input name="motivo" maxlength="200" value="${t ? plural(t, "día", "días") + " de retraso" : ""}"></label></div><p class="firma-t" id="fv-t">Firma de quien la devuelve</p><div id="fv" role="group" aria-labelledby="fv-t"></div><p class="sub">Si no puede firmar, déjalo en blanco. <button type="button" class="enl" id="fv-b">Borrar la firma</button></p><p class="sub" style="margin-top:12px">El taller recibe la tarea de revisarla. Hasta que esté lista no se puede entregar a nadie más.</p>`, "Apuntar la vuelta", async f => {
        const v = cent(f.elements.cargo.value || "0"); if (v === null) { malo("El importe no se entiende. Escríbelo como 45 o 45,50."); return false; }
        if (v && !f.elements.motivo.value.trim()) { malo("Escribe a qué se debe el cargo."); return false; }
        const firma = pad.vacia() ? "" : await D.firma(r.id, pad.jpeg());
        if (!haz({ op: "devolver", reserva: r.id, danos: f.elements.danos.value, cargo: v, motivo: f.elements.motivo.value, firma }, R.fianzaDentro(r) ? "Apuntada. Falta devolver la fianza" : "Apuntada")) return false; location.hash = "#r/" + r.id; alTerminar(r.id);
      });
      const pad = P.PanelFirma($("#fv")); $("#fv-b").onclick = () => pad.limpiar(); $("#fv").addEventListener("pointerdown", () => { sucio = true; });
    },
    fianza: r => pregunta("Fianza recibida", `<label>Importe<input name="c" class="cant" inputmode="decimal" value="${enCaja(r.pide)}"></label>${medios}`, "Apuntar", f => { if (!haz({ op: "fianza", reserva: r.id, cent: cent(f.elements.c.value), medio: f.elements.medio.value }, "Fianza apuntada")) return false; }),
    devolverFianza(r) { const q = R.debe(r), s = Math.max(0, r.fianza.cent - q); pregunta("Devolver la fianza", `<p>Dejó ${R.euros(r.fianza.cent)}, ${R.MEDIOS[r.fianza.medio].toLowerCase()}.${q ? ` Debe ${R.euros(q)}: si se descuenta de aquí, apúntalo también como cobrado.` : ""}</p><label>Se le devuelve<input name="c" class="cant" inputmode="decimal" value="${enCaja(s)}"></label><label>Si no es entera, por qué<input name="m" maxlength="200" value="${q ? esc(r.cargoPor || "Alquiler pendiente") : ""}"></label>`, "Devolver", f => { const v = cent(f.elements.c.value || "0"); if (v === null) { malo("El importe no se entiende."); return false; } if (!haz({ op: "fianza", devolver: true, reserva: r.id, cent: v, motivo: f.elements.m.value }, "Fianza devuelta")) return false; alTerminar(r.id); }); },
    cobrar: r => pregunta("Cobrar", `<label>Importe<input name="c" class="cant" inputmode="decimal" value="${enCaja(R.debe(r))}"></label>${medios}<p class="sub">Es para llevar la cuenta aquí. El tique se hace como siempre.</p>`, "Cobrado", f => { if (!haz({ op: "pago", id: D.id("p"), reserva: r.id, cent: cent(f.elements.c.value), medio: f.elements.medio.value }, "Cobro apuntado")) return false; alTerminar(r.id); }),
    devolverPago: r => pregunta("Devolver lo cobrado", `<p>Se han cobrado ${R.euros(R.pagado(r))}.</p>${medios}`, "Devuelto", f => { if (!haz({ op: "pago", id: D.id("p"), reserva: r.id, cent: -R.pagado(r), medio: f.elements.medio.value }, "Devolución apuntada")) return false; }),
    papel: r => pregunta("Contrato firmado en papel", `<label>DNI, NIE o pasaporte<input name="dni" maxlength="20" autocomplete="off"></label>`, "Apuntar", f => { if (!haz({ op: "contrato", reserva: r.id, papel: true, dni: f.elements.dni.value }, "Contrato apuntado")) return false; }),
    async whats(r, b) { b.disabled = true; try { const x = await D.enlace(r.id), t = String(r.tel).replace(/\D/g, ""), n = String(r.nombre).split(" ")[0], v = `Hola, ${n}. Tu reserva en ${D.info.tienda}: ${modelo(r).nombre}, talla ${bici(r).talla}, del ${R.corto(r.d)} al ${R.corto(r.h)}. Revisa los datos y acepta las condiciones aquí antes de venir a por ella: ${x.url}`; if (D.DEMO) di("En la demostración no se manda nada."); else window.open("https://wa.me/" + (t.length === 9 ? "34" + t : t) + "?text=" + encodeURIComponent(v), "_blank", "noopener"); } catch (e) { di(e.message); } b.disabled = false; },
    async correo(r, b) { if (D.DEMO) return di("En la demostración no se manda nada."); b.disabled = true; try { const x = await D.correo(r.id); di("Enviada a " + x.mail); D.refrescar(); } catch (e) { di(e.message); } b.disabled = false; },
    async pantalla(r, b) { const w = window.open("about:blank", "_blank"); b.disabled = true; try { const x = await D.enlace(r.id, "PANTALLA"); if (w) { w.opener = null; w.location.href = x.url + (D.DEMO ? "#p=1" : "&p=1"); } else location.href = x.url + (D.DEMO ? "#p=1" : "&p=1"); } catch (e) { if (w) w.close(); di(e.message); } b.disabled = false; },
    foto(r, b) { const i = document.createElement("input"); i.type = "file"; i.accept = "image/*"; i.multiple = true; i.onchange = async () => { const l = [...i.files]; di("Subiendo " + plural(l.length, "foto", "fotos")); for (const a of l) { try { const k = await D.foto(r.id, a); haz({ op: "foto", reserva: r.id, id: k, cuando: b.dataset.c }); } catch (e) { di("Una foto no se ha subido. " + e.message); return; } } di(l.length > 1 ? "Fotos guardadas" : "Foto guardada"); }; i.click(); },
    nota: r => pregunta("Añadir una nota", `<label>Nota<textarea name="t" rows="3" maxlength="290"></textarea></label>`, "Guardar", f => { if (!haz({ op: "nota", reserva: r.id, texto: f.elements.t.value }, "Guardada")) return false; }),
    anular: r => pregunta("¿Anular la reserva?", `<p>La bici queda libre ${WEB ? "aquí y en la web" : "en todas las tiendas"}.</p><label>Motivo, si quieres<input name="m" maxlength="200"></label>`, "Anular la reserva", f => { if (!haz({ op: "anular", reserva: r.id, motivo: f.elements.m.value })) return false; di("Anulada", () => haz({ op: "recuperar", reserva: r.id })); }),
    noRecogida: r => { if (haz({ op: "noRecogida", reserva: r.id })) di("La bici queda libre", () => haz({ op: "recuperar", reserva: r.id })); },
    recuperar: r => haz({ op: "recuperar", reserva: r.id }, "Recuperada"),
    ejemplos() { let n = 0; const quien = ["Antonio José", "Lorena"].filter(x => (D.info.equipo || []).includes(x)); window.ALQUILER_EJEMPLOS.forEach(m => { const y = D.hacer({ op: "modelo", id: m.id, campos: m }); if (y.error) return; m.tallas.forEach((t, i) => { D.hacer({ op: "bici", id: m.id + "-" + (i + 1), campos: { modelo: m.id, talla: t } }); n++; }); }); if (D.info.admin) D.hacer({ op: "ajuste", clave: "responsables", valor: quien.length ? quien : [D.info.persona] }); pinta(); di(n + " bicis de ejemplo"); },
    masExtra: () => { $("#extras-f").insertAdjacentHTML("beforeend", filaExtra({ id: D.id("e"), n: "", p: 0, por: "dia", on: true })); $("#extras-f").lastChild.querySelector("input").focus(); },
    guardaExtras: () => { const l = [...document.querySelectorAll("[data-ex]")].map(f => ({ id: f.dataset.ex, n: f.querySelector("[name=n]").value.trim(), p: cent(f.querySelector("[name=p]").value || "0"), por: f.querySelector("[name=por]").value, on: f.querySelector("[name=on]").checked })).filter(e => e.n || e.p); haz({ op: "ajuste", clave: "extras", valor: l }, "Extras guardados"); },
    guardaCond: () => haz({ op: "ajuste", clave: "condiciones", valor: $("#cond").value }, "Condiciones guardadas"),
    salir: async () => { P.almacen.set("tiendaSalio", 1); await D.salir(); acceso(); }
  };
  const DE_RESERVA = /^(cambiar|entregar|devolver|fianza|devolverFianza|cobrar|devolverPago|papel|whats|resena|pantalla|foto|nota|anular|noRecogida|recuperar)$/;
  document.addEventListener("click", async e => {
    const b = e.target.closest("button, a"); if (!b || $("#dlg").contains(b)) return; const d = b.dataset;
    if (d.a) { if (DE_RESERVA.test(d.a)) { const r = st().reservas[d.id || S.reserva]; if (r) ACC[d.a](r, b); } else if (ACC[d.a]) ACC[d.a](b); }
    else if (d.mias) { S.mias = d.mias === "1"; pinta(); }
    else if (d.res) location.hash = "#r/" + d.res;
    else if (d.hueco) { const [x, k] = d.hueco.split("|"); reservar({ bici: x, d: k }); }
    else if (d.sitio !== undefined) { S.sitio = d.sitio; pinta(); }
    else if (d.fam !== undefined) { S.fam = d.fam; pinta(); }
    else if (d.mueve) { S.desde = d.mueve === "0" ? "" : R.sumar(S.desde || R.sumar(hoy(), -2), +d.mueve); pinta(); }
    else if (d.mes) { const [a, m] = mes0().split("-").map(Number), x = new Date(a, m - 1 + +d.mes, 1); S.mes = x.getFullYear() + "-" + String(x.getMonth() + 1).padStart(2, "0"); pinta(); }
    else if (d.foto) { S.foto = +d.foto; pinta(); }
    else if (d.ver) { try { const i = await D.verFoto(d.ver); dialogo(`<img src="${i}" alt="" style="width:100%;border-radius:10px"><div class="pie"><button type="button" class="b s" data-r="no">Cerrar</button></div>`, null, true); } catch (x) { di(x.message); } }
    else if (b.id === "yo") location.hash = "#ajustes"; else if (b.id === "nube") { if (b.dataset.act) location.reload(); else D.refrescar(); }
  });
  document.addEventListener("change", e => { const t = e.target; if ($("#dlg").contains(t) || S.tab !== "ajustes") return; if (t.name === "resp") haz({ op: "ajuste", clave: "responsables", valor: [...document.querySelectorAll("[name=resp]:checked")].map(x => x.value) }, "Guardado"); else if (t.name === "respT") haz({ op: "ajuste", clave: "sitios", valor: sitios().map(s => ({ id: s.id, n: s.n, resp: [...document.querySelectorAll(`[data-tienda="${s.id}"] :checked`)].map(x => x.value) })) }, "Guardado"); else if (t.name === "web") haz({ op: "ajuste", clave: "web", valor: t.checked }, t.checked ? "Se puede reservar en la web" : "La web deja de ofrecer el alquiler"); else if (t.name === "antelacion" || t.name === "vista") haz({ op: "ajuste", clave: t.name, valor: +t.value }, "Guardado"); });
  document.addEventListener("keydown", e => { if (e.key === "Escape" && !$("#dlg").open && S.reserva) ACC.cerrar(); });

  // ---------- Pintar ----------
  let pintado = "";
  const avisaZumi = () => document.dispatchEvent(new CustomEvent("zuuma:sesion", { detail: { sesion: D.zumi, zumi: !!D.zumi } }));
  function pinta() {
    if (!D.dentro) return; avisaZumi(); const q = S.tab === "bicis" && S.modelo && st().modelos[S.modelo] ? pintaModelo : { hoy: pintaHoy, calendario: pintaCalendario, bicis: pintaBicis, ajustes: pintaAjustes }[S.tab];
    q(); pintaPanel(); document.querySelectorAll(".tabs a").forEach(a => { if (a.dataset.tab === S.tab) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current"); });
    const y = $("#yo"); y.innerHTML = `<span>${esc(D.info.persona)}</span>${ico("ajustes")}`; y.setAttribute("aria-label", "Ajustes de " + D.info.persona); $("#atienda").href = "tienda.html" + consulta(); M.pinta();
    const n = $("#nube"), num = v => String(v || "").split(".").reduce((s, x) => s * 1000 + (Number(x) || 0), 0), act = !D.fallo && !D.pendientes && num(D.info.v) > num(window.CONFIG.VERSION); n.hidden = D.DEMO || !(D.fallo || act); n.dataset.act = act ? "1" : ""; n.classList.toggle("mal", !!D.fallo); n.textContent = act ? "Hay una versión nueva: actualizar" : D.fallo + (D.pendientes ? ", " + plural(D.pendientes, "cambio", "cambios") + " por subir" : "");
    const fs = S.tab === "bicis" ? Object.values(st().modelos).filter(m => !pide[m.id] && m.fotos.some(f => /^foto:/.test(f) && !D.mini(f.slice(5)))).map(m => m.id) : []; if (fs.length) { fs.forEach(k => { pide[k] = 1; }); D.verMinis(fs).catch(() => {}); }
  }
  function ruta() {
    const [a, b] = location.hash.slice(1).split("/"); S.reserva = "";
    if (a === "r" && st().reservas[b]) S.reserva = b; else if (a === "m" && st().modelos[b]) { if (S.modelo !== b) S.foto = 0; S.tab = "bicis"; S.modelo = b; S.vuelve = "m/" + b; }
    else { S.tab = /^(calendario|bicis|ajustes)$/.test(a) ? a : a === "r" && S.vuelve ? S.tab : "hoy"; S.modelo = ""; if (a === "bicis") S.fam = b || (S.fam || "E"); else if (S.tab === "calendario" && S.fam === "E") S.fam = ""; S.vuelve = S.tab + (a === "bicis" && b ? "/" + b : ""); }
    if (!S.vuelve) S.vuelve = "hoy"; pinta(); const k = S.tab + S.modelo + (S.tab === "bicis" ? S.fam : ""); if (pintado && pintado !== k) scrollTo(0, 0); pintado = k;
  }

  // ---------- Ordenador compartido ----------
  const M = window.Mostrador;
  const turnos = {
    dentro: () => D.dentro, quien: () => D.info.persona || "", movil: () => D.movil, admin: () => !!D.info.admin, equipo: () => D.info.equipo || [], di, entrar: x => D.entrar(x),
    sinRed: () => !navigator.onLine || (D.dentro && !!D.fallo), abre: () => { if ($("#app").hidden) dentro(); else if (!escribe()) pinta(); },
    recoge: () => { const v = $("#dlg"), abierta = v.open, n = v.cloneNode(false); n.removeAttribute("open"); v.replaceWith(n); return { hash: location.hash, sucio, dlg: abierta ? v : null }; },
    pon: b => {
      S.mias = null; history.replaceState(null, "", location.pathname + location.search + (b ? b.hash : "#hoy")); if ($("#app").hidden) dentro(); else ruta();
      if (b && b.dlg) { $("#dlg").replaceWith(b.dlg); b.dlg.removeAttribute("open"); sucio = b.sucio; setTimeout(() => b.dlg.showModal(), 0); }
    }
  };

  // ---------- Entrar ----------
  function acceso(msg) {
    avisaZumi(); $("#app").hidden = true; const z = $("#acceso"), s = P.almacen.get("adminSesion", null), adm = s && s.hasta > Date.now(), disp = P.almacen.get("tiendaDispositivo", ""); z.hidden = false; document.body.classList.remove("con-panel"); if ($("#dlg").open) $("#dlg").close();
    const bAdm = adm ? `<button type="button" class="b s" id="entraAdm">Entrar como administración</button>` : "";
    if (M.equipo()) return M.tapa(msg);
    z.innerHTML = disp ? `<form id="entra"><img src="assets/logo-claro.svg?v=1" alt="Zuuma"><h1>Alquiler</h1><p class="sub">Entra con el correo y el PIN con los que fichas.</p><label>Correo<input name="email" type="email" required autocomplete="username" value="${esc(P.almacen.get("tiendaEmail", ""))}"></label><label>PIN<input name="pin" type="password" inputmode="numeric" required autocomplete="current-password"></label>${msg ? `<p class="err" role="alert">${esc(msg)}</p>` : ""}<button class="b">Entrar</button>${bAdm}</form>`
      : `<div class="caja"><img src="assets/logo-claro.svg?v=1" alt="Zuuma"><h1>Alquiler</h1>${msg ? `<p class="err" role="alert">${esc(msg)}</p>` : ""}<p class="sub">En tu móvil se abre desde tu portal, con la entrada fichada en la tienda. En un ordenador, entra en Administración o usa un dispositivo de la tienda.</p>${bAdm || `<a class="b" href="panel.html${consulta()}">Ir a Administración</a>`} <a class="b s" href="jornada.html${consulta()}">Ir a mi portal</a></div>`;
    if ($("#entraAdm")) $("#entraAdm").onclick = async e => { e.target.disabled = true; try { await D.entrar({ sesionAdmin: s.sesion }); P.almacen.del("tiendaSalio"); dentro(); } catch (x) { acceso(x.message); } };
    if ($("#entra")) $("#entra").onsubmit = async e => { e.preventDefault(); const f = e.target, b = f.querySelector("button"), em = f.elements.email.value.trim(); b.disabled = true; b.textContent = "Entrando"; try { await D.entrar({ dispositivo: disp, email: em, pin: f.elements.pin.value }); P.almacen.set("tiendaEmail", em); dentro(); } catch (x) { acceso(x.message); } };
  }
  function dentro() { $("#acceso").hidden = true; $("#app").hidden = false; ruta(); }
  // Lo que llega por detrás no borra lo que se está escribiendo en Ajustes.
  const escribe = () => { const a = document.activeElement; return S.tab === "ajustes" && a && $("#lista").contains(a) && /INPUT|TEXTAREA|SELECT/.test(a.tagName) && a.type !== "checkbox"; };
  function cambio(t, error) { if (!D.dentro) return acceso(D.fallo || "Vuelve a entrar para seguir."); if (!$("#app").hidden) { if (location.hash.startsWith("#r/") && !S.reserva && st().reservas[location.hash.slice(3)] || S.reserva && !st().reservas[S.reserva]) ruta(); else if (!escribe()) pinta(); } if (error) mal(t); else di(t); }
  window.addEventListener("hashchange", () => { if (!$("#app").hidden) ruta(); });
  let ancho = innerWidth; window.addEventListener("resize", () => { if ((ancho < 760) !== (innerWidth < 760) && S.tab === "calendario") pinta(); ancho = innerWidth; });
  (async function () {
    await D.iniciar(cambio);
    // El pase de la tienda pone ya la sesión de quien está; los datos llegan por detrás.
    const pase = D.conPase(); M.iniciar(turnos); const cerrada = M.toca(); if (cerrada) acceso(""); else if (D.dentro) dentro();
    if (D.DEMO && window.BPDemo) return; if (D.DEMO) { const f = document.createElement("div"); f.className = "demo-f"; f.textContent = "Demostración con datos inventados. Aquí no se guarda nada."; document.body.prepend(f); const m = () => document.documentElement.style.setProperty("--franja", f.offsetHeight + "px"); m(); addEventListener("resize", m); return; }
    const q = new URLSearchParams(location.search), panel = q.get("panel"), turno = q.get("turno"); if (panel || turno) { q.delete("panel"); q.delete("turno"); history.replaceState(null, "", location.pathname + (q.toString() ? "?" + q : "") + location.hash); }
    if (cerrada) return; if (await pase || D.dentro) return dentro(); $("#acceso").hidden = false; $("#acceso").innerHTML = `<p class="sub" role="status">Abriendo el alquiler…</p>`;
    const s = P.almacen.get("adminSesion", null), paso = turno && P.pasoFichar ? P.pasoFichar.hay() : null; let msg = "";
    if (s && s.hasta > Date.now() && (panel || !P.almacen.get("tiendaSalio", 0))) { try { await D.entrar({ sesionAdmin: s.sesion }); P.almacen.del("tiendaSalio"); return dentro(); } catch (e) { msg = e.message; } }
    if (paso && !P.almacen.get("tiendaDispositivo", "")) { try { await D.entrar({ sesionJornada: paso.sesion }); return dentro(); } catch (e) { msg = e.message; } }
    acceso(msg);
  })();
  if ("serviceWorker" in navigator && !D.DEMO && location.protocol === "https:") navigator.serviceWorker.register("sw.js").catch(() => {});
})();
