/* Ordenador compartido de la tienda: cada persona toca su nombre y pone el PIN con el que ficha.
   Solo actúa en los dispositivos activados con el enlace de la tienda. En el móvil de cada uno y con la sesión de administración no hace nada.
   Al cambiar de persona o tras unos minutos sin tocar nada, se tapa la pantalla. Lo que esté a medias se queda debajo y se guarda para quien lo escribió. */
(function () {
  "use strict";
  const P = window.Portal, DEMO = /[?&]demo=/.test(location.search), VER = DEMO && /[?&]mostrador=1/.test(location.search), ESPERA = VER ? 60000 : 5 * 60000;
  // Hasta que administración lo vea en la demostración y dé el visto bueno, en la tienda real sigue la entrada de siempre.
  const ENCENDIDO = false;
  const esc = s => String(s == null ? "" : s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  // En la demostración nada se escribe en el navegador.
  const memoria = {}, A = DEMO ? { get: (k, d) => k in memoria ? memoria[k] : d, set: (k, v) => { memoria[k] = v; }, del: k => { delete memoria[k]; } } : P.almacen;
  let o = null, z = null, tapada = false, abriendo = 0, ultimo = Date.now(), apuntado = 0, elegida = null; const borradores = {};

  const equipo = () => VER || (ENCENDIDO && !DEMO && !!A.get("tiendaDispositivo", ""));
  /** ¿Toca pedir el PIN en esta pantalla? Con administración o en el móvil de una persona, nunca. */
  const vale = () => !!o && equipo() && (VER || !(o.dentro() && (o.movil() || o.admin())));
  const personas = () => VER ? o.equipo().slice(0, 3).map(n => ({ n, e: n })) : A.get("tiendaPersonas", []);
  const recuerda = (n, e) => { if (VER) return; e = e.toLowerCase(); A.set("tiendaPersonas", personas().filter(x => x.e !== e && x.n !== n).concat({ n, e }).sort((a, b) => a.n.localeCompare(b.n, "es"))); };
  const olvida = e => A.set("tiendaPersonas", personas().filter(x => x.e !== e));
  const ini = n => n.split(/\s+/).slice(0, 2).map(x => x[0] || "").join("").toUpperCase();
  /** La sesión abierta aquí no es de quien está usando el ordenador, o se dejó cerrada, o lleva rato sin tocarse. */
  function toca() {
    if (!vale()) return false; const ahora = A.get("tiendaAhora", "");
    return !!A.get("tiendaTapada", 0) || !!(ahora && o.dentro() && ahora !== o.quien()) || Date.now() - A.get("tiendaToque", Date.now()) > ESPERA;
  }

  function capa() {
    if (z) return z;
    z = document.createElement("dialog"); z.id = "mostrador"; z.setAttribute("aria-labelledby", "mo-t"); document.body.append(z);
    z.addEventListener("cancel", e => e.preventDefault()); z.addEventListener("close", () => { if (tapada) z.showModal(); });
    // Nada de lo que se toca aquí llega a la pantalla de debajo.
    ["click", "input", "change", "submit", "keydown"].forEach(t => z.addEventListener(t, e => { e.stopPropagation(); if (t === "keydown" && e.key === "Escape") e.preventDefault(); }));
    z.addEventListener("click", e => {
      const b = e.target.closest("button"); if (!b || abriendo) return; const d = b.dataset;
      if (d.p !== undefined) pin(personas()[+d.p]); else if (d.otra !== undefined) otra(); else if (d.volver !== undefined) nombres();
      else if (d.quitar !== undefined) { olvida(elegida.e); nombres(); }
      else if (d.n !== undefined) { const i = z.querySelector("#mo-pin"); i.value = d.n === "borra" ? i.value.slice(0, -1) : (i.value + d.n).slice(0, 4); puntos(); }
    });
    z.addEventListener("input", e => { if (e.target.id === "mo-pin") { e.target.value = e.target.value.replace(/\D/g, "").slice(0, 4); puntos(); } });
    z.addEventListener("submit", e => { e.preventDefault(); const f = e.target; if (f.id === "mo-otra" && !abriendo) entra(f.elements.email.value.trim(), f.elements.pin.value, m => otra(m, f.elements.email.value.trim())); });
    return z;
  }
  const marco = h => { capa().innerHTML = `<div class="mo"><img src="assets/logo-claro.svg?v=1" alt="Zuuma">${h}${VER ? `<p class="mo-demo">Demostración con nombres inventados. El PIN de todos es 1234. Aquí se cierra tras 1 minuto sin tocar nada; en la tienda, tras 5.</p>` : ""}</div>`; };
  const admin = () => VER ? "" : `<a class="enl" href="panel.html${P.consultaEnlace()}">Administración</a>`;
  const fallo = m => m ? `<p class="err" role="alert">${esc(m)}</p>` : "";
  function nombres(m) {
    elegida = null; const l = personas(); if (!l.length) return otra(m);
    marco(`<h1 id="mo-t">¿Quién eres?</h1><p class="sub">Toca tu nombre y pon el PIN con el que fichas.</p>${fallo(m)}<div class="mo-l">${l.map((x, i) => `<button type="button" data-p="${i}"><span class="mo-i" aria-hidden="true">${esc(ini(x.n))}</span><b>${esc(x.n)}</b></button>`).join("")}</div>${VER ? "" : `<div class="mo-x"><button type="button" class="enl" data-otra>Soy otra persona</button>${admin()}</div>`}`);
  }
  function pin(x, m) {
    elegida = x;
    marco(`<span class="mo-i" aria-hidden="true">${esc(ini(x.n))}</span><h1 id="mo-t">${esc(x.n)}</h1><p class="sub" id="mo-s" role="status">Pon tu PIN de 4 cifras</p><input id="mo-pin" type="password" inputmode="none" autocomplete="off" maxlength="4" aria-label="PIN de ${esc(x.n)}"><div class="mo-p" aria-hidden="true"><i></i><i></i><i></i><i></i></div>${fallo(m)}<div class="mo-t">${[1, 2, 3, 4, 5, 6, 7, 8, 9].map(n => `<button type="button" data-n="${n}">${n}</button>`).join("")}<span></span><button type="button" data-n="0">0</button><button type="button" data-n="borra" class="mo-b" aria-label="Borrar la última cifra">Borrar</button></div><div class="mo-x"><button type="button" class="enl" data-volver>No soy ${esc(x.n)}</button>${m && !VER ? `<button type="button" class="enl" data-quitar>Quitar este nombre de aquí</button>` : ""}</div>`);
    z.querySelector("#mo-pin").focus();
  }
  function puntos() {
    const i = z.querySelector("#mo-pin"); z.querySelectorAll(".mo-p i").forEach((x, k) => x.classList.toggle("si", k < i.value.length)); i.focus();
    if (i.value.length === 4 && !abriendo) { const x = elegida, v = i.value; i.disabled = true; z.querySelector("#mo-s").textContent = "Comprobando…"; entra(x.e, v, m => pin(x, m)); }
  }
  function otra(m, em) {
    marco(`<h1 id="mo-t">${personas().length ? "Otra persona" : "Entra la primera vez"}</h1><p class="sub">Con el correo y el PIN con los que fichas. La próxima vez bastará con tocar tu nombre.</p><form id="mo-otra"><label>Correo<input name="email" type="email" required autocomplete="off" value="${esc(em || "")}"></label><label>PIN<input name="pin" type="password" inputmode="numeric" maxlength="4" pattern="\\d{4}" title="4 cifras" required autocomplete="off"></label>${fallo(m)}<button class="b">Entrar</button></form>${personas().length ? `<button type="button" class="enl" data-volver>Volver a los nombres</button>` : admin()}`);
    const b = z.querySelector(em ? "[name=pin]" : "[name=email]"); b.focus();
  }

  async function entra(email, clave, mal) {
    abriendo = 1; const b = z.querySelector("#mo-otra .b"); if (b) { b.disabled = true; b.textContent = "Entrando…"; }
    const antes = A.get("tiendaAhora", "") || o.quien();
    try {
      if (VER && clave !== "1234") throw new Error("PIN incorrectos");
      await o.entrar({ dispositivo: A.get("tiendaDispositivo", ""), email, pin: clave, seguido: antes });
      const quien = o.quien(); recuerda(quien, email); ultimo = Date.now(); A.set("tiendaToque", ultimo); A.set("tiendaAhora", quien); A.del("tiendaTapada"); A.del("tiendaSalio");
      if (tapaba && tapaba !== quien) { borradores[tapaba] = o.recoge(); o.pon(borradores[quien] || null); delete borradores[quien]; }
      abriendo = 0; quita(); o.abre();
    } catch (e) { abriendo = 0; const m = e.message || ""; mal(/PIN incorrectos/i.test(m) ? "El PIN no es correcto." : m); }
  }
  let tapaba = "";
  /** Tapa la pantalla y pide quién es. Lo de debajo no se toca. */
  function tapa(m) {
    const deOtro = o.dentro() && !!A.get("tiendaAhora", "") && A.get("tiendaAhora", "") !== o.quien();
    if (tapada) { if (m && !abriendo && !elegida) nombres(m); return; }
    tapaba = o.quien() || A.get("tiendaAhora", ""); if (document.activeElement) document.activeElement.blur();
    // Con la marca puesta, recargar la página no se salta el PIN. Si otra persona ya ha entrado en otra pestaña, se tapa solo esta.
    if (!deOtro) A.set("tiendaTapada", 1); A.set("tiendaSalio", 1); tapada = true; nombres(m); z.showModal();
  }
  function quita() { tapada = false; if (z && z.open) z.close(); if (z) z.innerHTML = ""; pinta(); }

  /** El nombre de quien está dentro, siempre a la vista. Con un toque se cambia. */
  function pinta() {
    const si = vale() && o.dentro(); document.body.classList.toggle("de-varios", si); let b = document.getElementById("cambia");
    if (!si) { if (b) b.remove(); return; }
    if (!b) { b = document.createElement("button"); b.type = "button"; b.id = "cambia"; b.addEventListener("click", e => { e.stopPropagation(); if (o.sinRed()) return o.di("Sin conexión no se puede cambiar de persona."); tapa(); }); document.getElementById("yo").before(b); }
    const n = o.quien(); if (b.dataset.n === n) return; b.dataset.n = n; b.innerHTML = `<span class="mo-i" aria-hidden="true">${esc(ini(n))}</span><b>${esc(n)}</b><small>Cambiar</small>`; b.setAttribute("aria-label", "Está " + n + ". Cambiar de persona");
  }

  function toque() { ultimo = Date.now(); if (tapada || ultimo - apuntado < 10000 || !vale() || !o.dentro() || toca()) return; apuntado = ultimo; A.set("tiendaToque", ultimo); }
  function mira() {
    if (!vale()) return;
    if (tapada) { if (!abriendo && o.dentro() && !A.get("tiendaTapada", 0) && A.get("tiendaAhora", "") === o.quien()) { quita(); o.abre(); } return; }
    // Sin conexión no se podría comprobar el PIN: no se tapa hasta que vuelva.
    if (o.dentro() && toca() && !o.sinRed()) tapa();
  }

  window.Mostrador = {
    VER, equipo, vale, tapa, pinta, toca: () => toca(),
    iniciar(x) {
      o = x; if (!equipo()) return;
      if (VER) A.set("tiendaTapada", 1); else if (o.dentro() && !A.get("tiendaAhora", "") && vale()) A.set("tiendaAhora", o.quien());
      if (!DEMO && vale() && !personas().length && o.dentro() && A.get("tiendaEmail", "")) recuerda(o.quien(), A.get("tiendaEmail", ""));
      // Se mira antes de contar el toque: tras una pausa larga, mover el ratón no puede volver a abrir la sesión.
      ["pointerdown", "pointermove", "keydown", "wheel", "touchstart"].forEach(t => window.addEventListener(t, () => { if (!tapada && Date.now() - ultimo > 5000) mira(); toque(); }, { capture: true, passive: true }));
      setInterval(mira, 5000); document.addEventListener("visibilitychange", () => { if (!document.hidden) mira(); }); window.addEventListener("storage", mira); window.addEventListener("pageshow", mira);
    }
  };
})();
