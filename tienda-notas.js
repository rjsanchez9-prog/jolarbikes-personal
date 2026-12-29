/* Notas con contraseña de la tienda. Se cifran y se descifran aquí, en el navegador: al servidor no le llegan ni la contraseña
   ni el texto. Abiertas solo están en la memoria de esta pestaña: no se guardan en el dispositivo.
   Una clave al azar cifra las notas; la contraseña cifra esa clave. Así, cambiar la contraseña no obliga a rehacer las notas. */
(function () {
  "use strict";
  const P = window.Portal, D = window.TiendaDatos, esc = P.esc, VUELTAS = 600000, MINIMO = 12, ESPERA = 5 * 60000, LARGO = 20000;
  const sc = crypto.subtle, azar = n => crypto.getRandomValues(new Uint8Array(n)), txt = new TextEncoder();
  const a64 = b => { const u = new Uint8Array(b); let s = ""; for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode.apply(null, u.subarray(i, i + 8192)); return btoa(s); };
  const de64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
  const nuevaId = () => "n-" + Date.now().toString(36) + Array.from(azar(8), b => (b % 36).toString(36)).join("");

  // ---------- Cifrado ----------
  async function deClave(clave, sal, n) { const k = await sc.importKey("raw", txt.encode(clave.normalize("NFKC")), "PBKDF2", false, ["deriveKey"]); return sc.deriveKey({ name: "PBKDF2", hash: "SHA-256", salt: sal, iterations: n }, k, { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]); }
  async function envuelve(crudo, clave) { const sal = azar(16), iv = azar(12), k = await deClave(clave, sal, VUELTAS); return { sal: a64(sal), iv: a64(iv), n: VUELTAS, ct: a64(await sc.encrypt({ name: "AES-GCM", iv, additionalData: txt.encode("llave") }, k, crudo)) }; }
  /** La clave de las notas, o null si la contraseña no es. */
  async function desenvuelve(l, clave) { const k = await deClave(clave, de64(l.sal), l.n); try { return await sc.decrypt({ name: "AES-GCM", iv: de64(l.iv), additionalData: txt.encode("llave") }, k, de64(l.ct)); } catch (e) { return null; } }
  const usable = crudo => sc.importKey("raw", crudo, "AES-GCM", false, ["encrypt", "decrypt"]);
  // El número de la nota va dentro del cifrado: nadie puede cambiar una por otra en la hoja sin que se note.
  async function cifra(k, id, o) { const iv = azar(12); return { iv: a64(iv), ct: a64(await sc.encrypt({ name: "AES-GCM", iv, additionalData: txt.encode(id) }, k, txt.encode(JSON.stringify(o)))) }; }
  async function descifra(k, x) { try { return JSON.parse(new TextDecoder().decode(await sc.decrypt({ name: "AES-GCM", iv: de64(x.iv), additionalData: txt.encode(x.id) }, k, de64(x.ct)))); } catch (e) { return null; } }

  // ---------- Servidor, o memoria en la demostración ----------
  const demo = { llave: null, notas: {} };
  async function pide(accion, d) {
    if (!D.DEMO) return P.api(accion, Object.assign({ sesion: D.sesionNotas }, d));
    if (accion === "tiendaNotasLlave") { demo.llave = Object.assign({ rev: d.rev + 1 }, d.llave); return { rev: d.rev + 1 }; }
    if (accion === "tiendaNotasGuardar") return { notas: d.notas.map(x => { const y = demo.notas[x.id] = { id: x.id, rev: x.rev + 1, iv: x.iv, ct: x.ct, borrada: x.borrar, cuando: new Date().toISOString(), por: D.yo }; return y; }) };
    if (!demo.llave) {
      const c = azar(32); demo.llave = Object.assign({ rev: 1 }, await envuelve(c, "demostracion")); const k = await usable(c);
      for (const n of [["Accesos de proveedores", "Proveedor de ejemplo\nweb: proveedor.example\nusuario: tienda-demo\nclave: esto-es-inventado"], ["Alarma y llaves", "La llave del almacén está en el cajón de la derecha.\nEmpresa de alarmas: 600 000 000"]]) { const id = nuevaId(); demo.notas[id] = Object.assign({ id, rev: 1, cuando: new Date().toISOString(), por: "Andrés" }, await cifra(k, id, { t: n[0], x: n[1] })); }
    }
    return { admin: true, llave: demo.llave, notas: Object.values(demo.notas).filter(x => !x.borrada) };
  }

  // ---------- Estado ----------
  let z = null, di = () => {}, clave = null, notas = [], llave = null, admin = false, quien = "", toque = 0, abierta = "", edita = false, busca = "", borrador = null, vez = 0, ocupado = false;
  const $ = s => z && z.querySelector(s), viva = () => z && z.isConnected;
  const caja = (n, r, mas) => `<label>${r}<input type="password" data-n-c="${n}" autocomplete="new-password" maxlength="200" ${mas || ""}></label>`;
  const error = t => { const e = $(".ojo"); if (e) { e.textContent = t; e.hidden = !t; } };
  const ojo = `<p class="ojo err" role="alert" hidden></p>`;
  /** Con un botón pulsado se espera a que acabe: dos toques no guardan dos veces. */
  async function tarea(b, texto, f) {
    if (ocupado) return; ocupado = true; const v = b && b.textContent; if (b) { b.disabled = true; b.textContent = texto; } error("");
    try { await f(); } catch (e) { error(e.message || "No se ha podido. Inténtalo otra vez."); } finally { ocupado = false; if (b && b.isConnected) { b.disabled = false; b.textContent = v; } }
  }
  const escrito = () => { const t = $("[data-n-t]"), x = $("[data-n-x]"); return t && x ? { t: t.value.trim(), x: x.value } : null; };
  const cambiado = () => { const e = escrito(), n = notas.find(y => y.id === abierta); return !!e && (e.t !== (n ? n.t : "") || e.x !== (n ? n.x : "")); };

  /** Cierra con llave. Lo que estuviera a medio escribir se queda cifrado y sale otra vez al abrir. */
  async function cierra() {
    if (!clave) return; const k = clave, e = edita && cambiado() ? escrito() : null, id = abierta || ""; clave = null; notas = []; abierta = ""; edita = false; busca = ""; vez++;
    if (z) z.innerHTML = "";
    if (e) { const n = await cifra(k, "borrador", { id, t: e.t, x: e.x }); borrador = Object.assign({ id: "borrador" }, n); }
    if (viva()) entra();
  }
  setInterval(() => { if (clave && (!viva() || Date.now() - toque > ESPERA || D.yo !== quien || !D.dentro || P.almacen.get("tiendaTapada", 0))) cierra(); }, 3000);
  ["pointerdown", "keydown"].forEach(t => window.addEventListener(t, () => { toque = Date.now(); }, true));
  window.addEventListener("pagehide", () => { clave = null; notas = []; if (viva()) z.innerHTML = ""; });
  window.addEventListener("pageshow", e => { if (e.persisted && viva()) entra(); });

  // ---------- Pantallas ----------
  async function entra() {
    const v = ++vez; z.innerHTML = `<p class="sub">Un momento…</p>`;
    let r; try { r = await pide("tiendaNotas", {}); } catch (e) { if (v === vez && viva()) z.innerHTML = `<p class="ojo err" role="alert">${esc(e.message || "Sin conexión")}</p><p class="sub">Estas notas solo se pueden abrir con conexión.</p><button type="button" class="b s" data-n="otra">Probar otra vez</button>`; return; }
    if (v !== vez || !viva()) return; llave = r.llave; admin = !!r.admin; z._l = r.notas;
    if (!llave) { z.innerHTML = admin ? `<form class="nc" data-n-f="crear"><p>Aquí van las claves, los números de cuenta y lo que no debe ver cualquiera. Todo se abre con una sola contraseña.</p>${caja("a", "Contraseña nueva")}${caja("b", "Escríbela otra vez")}<p class="sub">Al menos ${MINIMO} letras o números. Una frase larga es más segura y más fácil de recordar.</p><p class="ojo">Apúntala en un sitio seguro. Si se olvida, nadie puede recuperar las notas: ni Zuuma, ni Google.</p>${ojo}<button class="b">Poner la contraseña</button></form>` : `<p>Todavía no tienen contraseña. La pone administración, entrando en la tienda desde el panel.</p>`; }
    else z.innerHTML = `<form class="nc" data-n-f="abrir">${caja("a", "Contraseña de las notas")}${D.DEMO ? `<p class="sub">En la demostración es «demostracion».</p>` : ""}${ojo}<button class="b">Abrir</button><p class="sub">Se cierran solas al salir de aquí o a los 5 minutos sin tocar nada.</p></form>`;
    const c = $("input"); if (c && matchMedia("(pointer: fine)").matches) c.focus();
  }
  async function abre(crudo) {
    const k = await usable(crudo), v = vez, l = []; let rotas = 0;
    for (const x of z._l || []) { const o = await descifra(k, x); if (o) l.push({ id: x.id, rev: x.rev, cuando: x.cuando, por: x.por, t: o.t, x: o.x }); else rotas++; }
    let b = null; if (borrador) { b = await descifra(k, borrador); borrador = null; }
    if (v !== vez || !viva()) return; clave = k; notas = l; z._l = null; quien = D.yo; toque = Date.now(); abierta = ""; edita = false;
    if (b) { abierta = b.id; edita = true; } pinta(b); if (rotas) di(rotas === 1 ? "Una nota no se puede leer" : rotas + " notas no se pueden leer");
  }
  const dia = c => { const d = new Date(c); return isNaN(d) ? "" : d.toLocaleDateString("es-ES", { day: "numeric", month: "short", year: "numeric" }); };
  function pinta(b) {
    const n = notas.find(y => y.id === abierta);
    if (edita) {
      const v = b || n || { t: "", x: "" };
      z.innerHTML = `<form class="nc" data-n-f="guardar"><label>Título<input data-n-t maxlength="120" autocomplete="off" value="${esc(v.t)}"></label><label>Nota<textarea data-n-x rows="14" maxlength="${LARGO}" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false">${esc(v.x)}</textarea></label>${ojo}<div class="nc-b"><button class="b">Guardar</button><button type="button" class="b s" data-n="dejar">Cancelar</button></div></form>`;
      const c = $("[data-n-t]"); if (!v.t && c) c.focus(); return;
    }
    if (n) {
      z.innerHTML = `<button type="button" class="enl" data-n="lista">Todas las notas</button><h2 class="nc-t">${esc(n.t || "Sin título")}</h2><p class="sub">${esc([n.por, dia(n.cuando)].filter(Boolean).join(", "))}</p><ul class="nc-l">${n.x.split("\n").map((l, i) => l.trim() ? `<li><span>${esc(l)}</span><button type="button" class="enl" data-n="copia" data-i="${i}" aria-label="Copiar esta línea">Copiar</button></li>` : `<li class="hueco"></li>`).join("")}</ul>${ojo}<div class="nc-b"><button type="button" class="b" data-n="editar">Editar</button><button type="button" class="b s" data-n="copiaTodo">Copiar todo</button><button type="button" class="b s" data-n="borrar">Borrar</button></div>`;
      return;
    }
    z.innerHTML = `<div class="nc-b"><button type="button" class="b" data-n="nueva">Nota nueva</button><button type="button" class="b s" data-n="cerrar">Cerrar con llave</button></div>${notas.length > 5 ? `<label class="nc-q">Buscar<input type="search" data-n-q autocomplete="off" value="${esc(busca)}"></label>` : ""}${ojo}<div data-n-z></div>
      <details class="nc-m"><summary>Traer notas de un archivo</summary><p class="sub">Vale el archivo de notas sacado de Mywoork (notas.json). Se lee y se cifra en este ordenador. Las que ya estén no se repiten.</p><label class="b s nc-a">Elegir el archivo<input type="file" accept=".json,application/json" data-n-a></label></details>
      ${admin ? `<details class="nc-m"><summary>Cambiar la contraseña</summary><form class="nc" data-n-f="cambiar">${caja("v", "Contraseña de ahora")}${caja("a", "Contraseña nueva")}${caja("b", "Escríbela otra vez")}<button class="b s">Cambiar la contraseña</button></form></details>` : ""}`; pintaLista();
  }
  function pintaLista() {
    const q = busca.toLowerCase(), l = notas.filter(n => !q || (n.t + "\n" + n.x).toLowerCase().includes(q)).sort((a, b) => a.t.localeCompare(b.t, "es"));
    $("[data-n-z]").innerHTML = l.length ? `<ul class="nc-i">${l.map(n => `<li><button type="button" data-n="ver" data-id="${esc(n.id)}"><b>${esc(n.t || "Sin título")}</b><span>${esc(dia(n.cuando))}</span></button></li>`).join("")}</ul>` : `<p class="sub">${notas.length ? "Ninguna nota lleva eso." : "Todavía no hay notas."}</p>`;
  }

  // ---------- Acciones ----------
  const vale = (a, b) => { if (a.length < MINIMO) throw new Error(`La contraseña tiene que tener al menos ${MINIMO} letras o números.`); if (new Set(a).size < 5) throw new Error("Es demasiado fácil: usa letras y números distintos."); if (a !== b) throw new Error("Las dos contraseñas no son iguales."); };
  const de = (f, n) => f.querySelector(`[data-n-c=${n}]`).value;
  async function guarda(l) {
    const k = clave, v = vez, env = []; for (const o of l) env.push(Object.assign({ id: o.id, rev: o.rev, borrar: !!o.borrar }, await cifra(k, o.id, { t: o.t, x: o.x })));
    const r = await pide("tiendaNotasGuardar", { notas: env }); if (v !== vez) return false;
    r.notas.forEach((y, i) => { notas = notas.filter(n => n.id !== y.id); if (!l[i].borrar) notas.push({ id: y.id, rev: y.rev, cuando: y.cuando, por: y.por, t: l[i].t, x: l[i].x }); }); return r.notas;
  }
  const FORM = {
    crear: (f, b) => tarea(b, "Un momento…", async () => { const a = de(f, "a"); vale(a, de(f, "b")); const c = azar(32), l = await envuelve(c, a); const r = await pide("tiendaNotasLlave", { rev: 0, llave: l }); llave = Object.assign({ rev: r.rev }, l); await abre(c); di("Contraseña puesta"); }),
    abrir: (f, b) => tarea(b, "Abriendo…", async () => { const c = await desenvuelve(llave, de(f, "a")); if (!viva()) return; if (!c) { f.querySelector("input").value = ""; throw new Error("Esa contraseña no es."); } await abre(c); }),
    cambiar: (f, b) => tarea(b, "Cambiando…", async () => { const a = de(f, "a"); vale(a, de(f, "b")); const c = await desenvuelve(llave, de(f, "v")); if (!c) throw new Error("La contraseña de ahora no es esa."); const l = await envuelve(c, a), r = await pide("tiendaNotasLlave", { rev: llave.rev, llave: l }); llave = Object.assign({ rev: r.rev }, l); if (clave && viva()) { pinta(); di("Contraseña cambiada"); } }),
    guardar: (f, b) => tarea(b, "Guardando…", async () => { const e = escrito(), n = notas.find(y => y.id === abierta); if (!e.t && !e.x.trim()) throw new Error("Escribe algo."); if (!e.t) throw new Error("Ponle un título para encontrarla después."); const r = await guarda([{ id: n ? n.id : nuevaId(), rev: n ? n.rev : 0, t: e.t, x: e.x }]); if (!r) return; abierta = r[0].id; edita = false; if (viva()) pinta(); di("Nota guardada"); })
  };
  /** Texto de una nota que puede venir con etiquetas de página web. No se pinta nunca: se lee aparte y solo se saca el texto. */
  function plano(s) { s = String(s == null ? "" : s); if (!/<[a-z!\/]|&[a-z#0-9]+;/i.test(s)) return s.replace(/\r/g, "").trim(); const h = new DOMParser().parseFromString(s.replace(/<br\s*\/?>/gi, "\n").replace(/<\/(p|div|li|h\d|tr)>/gi, "\n"), "text/html"); return h.body.textContent.replace(/\r/g, "").replace(/\u00a0/g, " ").replace(/\n{3,}/g, "\n\n").trim(); }
  async function trae(a) {
    if (a.size > 2000000) throw new Error("Ese archivo es demasiado grande para ser de notas.");
    let j; try { j = JSON.parse(await a.text()); } catch (e) { throw new Error("Ese archivo no es de notas."); }
    const l = (Array.isArray(j) ? j : j && (j.notas || j.data) || []).filter(x => x && typeof x === "object" && (x.text !== undefined || x.x !== undefined)).map(x => ({ id: nuevaId(), rev: 0, t: plano(x.title || x.t).slice(0, 120) || "Sin título", x: plano(x.text === undefined ? x.x : x.text) }));
    if (!l.length) throw new Error("En ese archivo no hay notas."); if (l.some(x => x.x.length > LARGO)) throw new Error("Una de las notas es demasiado larga.");
    const nue = l.filter(x => !notas.some(n => n.t === x.t && n.x === x.x)); if (nue.length > 50) throw new Error("Son demasiadas notas de una vez."); if (nue.length && !(await guarda(nue))) return;
    if (viva()) pinta(); di(nue.length ? (nue.length === 1 ? "Ha entrado 1 nota" : "Han entrado " + nue.length + " notas") + (l.length > nue.length ? "; las demás ya estaban" : "") : "Esas notas ya estaban");
  }
  async function copia(t) { try { await navigator.clipboard.writeText(t); di("Copiado"); } catch (e) { di("Este navegador no deja copiar. Selecciona el texto a mano."); } }
  const BOTON = {
    otra: () => entra(), cerrar: () => cierra(), nueva: () => { abierta = ""; edita = true; pinta(); }, ver: b => { abierta = b.dataset.id; pinta(); }, lista: () => { abierta = ""; pinta(); }, editar: () => { edita = true; pinta(); },
    dejar: () => { if (cambiado() && !confirm("¿Descartar lo escrito?")) return; edita = false; pinta(); }, copia: b => copia(notas.find(n => n.id === abierta).x.split("\n")[+b.dataset.i].trim()), copiaTodo: () => copia(notas.find(n => n.id === abierta).x),
    borrar: b => { const n = notas.find(y => y.id === abierta); if (!confirm(`¿Borrar «${n.t}»?`)) return; tarea(b, "Borrando…", async () => { const r = await guarda([{ id: n.id, rev: n.rev, t: n.t, x: n.x, borrar: true }]); if (!r) return; abierta = ""; if (viva()) pinta(); di("Nota borrada", () => { if (clave) guarda([{ id: n.id, rev: r[0].rev, t: n.t, x: n.x }]).then(y => { if (y && viva() && !edita) pinta(); }, e => di(e.message)); }); }); }
  };
  function escucha() {
    // Nada de aquí llega a los botones generales de la tienda.
    z.addEventListener("click", e => { e.stopPropagation(); const b = e.target.closest("[data-n]"); if (b && !ocupado) BOTON[b.dataset.n](b); });
    z.addEventListener("submit", e => { e.preventDefault(); e.stopPropagation(); const f = e.target; FORM[f.dataset.nF](f, f.querySelector("button.b:not([type=button])")); });
    z.addEventListener("input", e => { e.stopPropagation(); if (e.target.matches("[data-n-q]")) { busca = e.target.value.trim(); pintaLista(); } });
    z.addEventListener("change", e => { e.stopPropagation(); const i = e.target; if (i.matches("[data-n-a]") && i.files[0]) { const a = i.files[0]; i.value = ""; tarea(null, "", () => trae(a)); } });
    z.addEventListener("keydown", e => { if (e.key !== "Escape") e.stopPropagation(); });
  }
  window.TiendaNotas = {
    /** Se pinta una vez: lo que llegue nuevo de la tienda no borra lo que se está escribiendo. */
    pinta(sitio, avisa) { if (sitio.firstElementChild && sitio.firstElementChild === z) return; if (clave) cierra(); di = avisa; z = document.createElement("div"); z.className = "notas-c"; sitio.replaceChildren(z); escucha(); entra(); }
  };
})();
