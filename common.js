/* Utilidades compartidas por todas las páginas del portal. Sin dependencias externas. */
(function () {
  "use strict";

  const C = window.CONFIG || {};

  // ---------- Llamadas al servidor ----------
  async function api(action, data, opciones) {
    if (!C.API_URL) {
      throw new Error("La web está en modo demostración: falta API_URL en config.js.");
    }
    const cuerpo = Object.assign({ action: action, v: C.VERSION || "" }, C.EMPRESA ? { empresa: C.EMPRESA } : {}, data || {});
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), (opciones && opciones.timeoutMs) || 60000);
    let resp;
    try {
      resp = await fetch(C.API_URL, {
        method: "POST",
        headers: { "Content-Type": "text/plain;charset=utf-8" },
        body: JSON.stringify(cuerpo),
        signal: ctrl.signal,
        redirect: "follow"
      });
    } catch (e) {
      clearTimeout(t);
      throw new Error("No hay conexión con el servidor. Comprueba tu conexión e inténtalo de nuevo.");
    }
    clearTimeout(t);
    let json;
    try { json = await resp.json(); } catch (e) { throw new Error("Respuesta no válida del servidor."); }
    if (!json || json.ok !== true) {
      const msg = (json && json.error) || "Error desconocido del servidor.";
      if (/sesi[oó]n (ha caducado|no v[aá]lida)/i.test(msg) && data && data.sesion && window.Portal && typeof window.Portal.alCaducar === "function") window.Portal.alCaducar(msg);
      throw new Error(msg);
    }
    return json;
  }

  /** Google apaga el servidor cuando nadie lo usa y el primer arranque puede tardar 10 s: se le despierta mientras la persona escribe. No envía ningún dato. */
  function despertar() { if (C.API_URL) try { fetch(C.API_URL, { cache: "no-store" }).catch(() => {}); } catch (e) {} }

  // ---------- Pequeños ayudantes de interfaz ----------
  function $(sel, raiz) { return (raiz || document).querySelector(sel); }
  function $$(sel, raiz) { return Array.from((raiz || document).querySelectorAll(sel)); }

  function el(tag, attrs, hijos) {
    const n = document.createElement(tag);
    if (attrs) {
      Object.keys(attrs).forEach(k => {
        if (k === "class") n.className = attrs[k];
        else if (k === "html") n.innerHTML = attrs[k];
        else if (k === "text") n.textContent = attrs[k];
        else if (k.indexOf("on") === 0 && typeof attrs[k] === "function") n.addEventListener(k.slice(2), attrs[k]);
        else if (attrs[k] === true) n.setAttribute(k, "");
        else if (attrs[k] !== null && attrs[k] !== undefined && attrs[k] !== false) n.setAttribute(k, attrs[k]);
      });
    }
    (hijos || []).forEach(h => {
      if (h === null || h === undefined) return;
      n.appendChild(typeof h === "string" ? document.createTextNode(h) : h);
    });
    return n;
  }

  /** El lector de Excel pesa: se carga la primera vez que hace falta. */
  let excelP = null;
  function excel() {
    if (window.XLSX) return Promise.resolve();
    return excelP = excelP || new Promise((ok, ko) => {
      const s = document.createElement("script"); s.src = "vendor/xlsx.full.min.js"; s.integrity = "sha384-EnyY0/GSHQGSxSgMwaIPzSESbqoOLSexfnSMN2AP+39Ckmn92stwABZynq1JyzdT"; s.crossOrigin = "anonymous";
      s.onload = () => ok(); s.onerror = () => { excelP = null; s.remove(); ko(new Error("No se ha podido cargar el lector de Excel. Comprueba tu conexión e inténtalo de nuevo.")); }; document.head.appendChild(s);
    });
  }

  function esc(s) {
    return String(s === null || s === undefined ? "" : s)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
  }

  let toastTimer = null;
  function toast(msg, ms) {
    let t = $("#toast");
    if (!t) { t = el("div", { id: "toast", role: "status", "aria-live": "polite" }); document.body.appendChild(t); }
    t.textContent = msg;
    t.classList.add("visible");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove("visible"), ms || 3500);
  }

  function ocupado(btn, si, texto) {
    if (!btn) return;
    if (si) {
      btn.dataset.textoOriginal = btn.innerHTML;
      btn.disabled = true;
      btn.innerHTML = '<span class="cargando"></span> ' + esc(texto || "Un momento");
    } else {
      btn.disabled = false;
      if (btn.dataset.textoOriginal) btn.innerHTML = btn.dataset.textoOriginal;
    }
  }

  function fechaLarga(d) {
    d = d instanceof Date ? d : new Date(d);
    return d.toLocaleDateString("es-ES", { day: "numeric", month: "long", year: "numeric" });
  }
  function fechaCorta(d) {
    d = d instanceof Date ? d : new Date(d);
    return d.toLocaleDateString("es-ES", { day: "2-digit", month: "2-digit", year: "numeric" });
  }
  function horaCorta(d) {
    d = d instanceof Date ? d : new Date(d);
    return d.toLocaleTimeString("es-ES", { hour: "2-digit", minute: "2-digit" });
  }
  function minutosATexto(min) {
    min = Math.round(min || 0);
    const h = Math.floor(min / 60), m = min % 60;
    return h + " h " + (m < 10 ? "0" : "") + m + " min";
  }

  // ---------- Evidencias del dispositivo ----------
  async function evidencias() {
    const ev = {
      agente: navigator.userAgent,
      idioma: navigator.language,
      zonaHoraria: (Intl.DateTimeFormat().resolvedOptions().timeZone || ""),
      pantalla: (screen && screen.width ? screen.width + "x" + screen.height : ""),
      horaLocal: new Date().toISOString(),
      web: location.origin + location.pathname,
      version: C.VERSION || ""
    };
    if (C.EVIDENCIA_IP) {
      try {
        const r = await fetch("https://api.ipify.org?format=json", { cache: "no-store" });
        const j = await r.json();
        ev.ip = j.ip || "";
      } catch (e) { ev.ip = ""; }
    }
    return ev;
  }

  // ---------- Panel de firma manuscrita ----------
  function PanelFirma(contenedor) {
    const canvas = el("canvas");
    const linea = el("div", { class: "linea" });
    const pista = el("div", { class: "pista", text: "Firma aquí con el dedo o el ratón" });
    contenedor.classList.add("firma-caja");
    contenedor.innerHTML = "";
    contenedor.appendChild(canvas);
    contenedor.appendChild(linea);
    contenedor.appendChild(pista);
    const ctx = canvas.getContext("2d");
    let trazos = [], actual = null, dibujando = false;

    function redimensionar() {
      const r = contenedor.getBoundingClientRect();
      const dpr = window.devicePixelRatio || 1;
      canvas.width = Math.round(r.width * dpr);
      canvas.height = Math.round(180 * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      repintar();
    }
    function repintar() {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.lineCap = "round"; ctx.lineJoin = "round"; ctx.strokeStyle = "#111"; ctx.lineWidth = 2.2;
      trazos.forEach(tr => {
        if (tr.length < 2) { ctx.beginPath(); ctx.arc(tr[0].x, tr[0].y, 1.2, 0, Math.PI * 2); ctx.fillStyle = "#111"; ctx.fill(); return; }
        ctx.beginPath(); ctx.moveTo(tr[0].x, tr[0].y);
        for (let i = 1; i < tr.length; i++) ctx.lineTo(tr[i].x, tr[i].y);
        ctx.stroke();
      });
      pista.style.display = trazos.length ? "none" : "";
    }
    function pos(e) {
      const r = canvas.getBoundingClientRect();
      return { x: e.clientX - r.left, y: e.clientY - r.top };
    }
    canvas.addEventListener("pointerdown", e => { e.preventDefault(); canvas.setPointerCapture(e.pointerId); dibujando = true; actual = [pos(e)]; trazos.push(actual); repintar(); });
    canvas.addEventListener("pointermove", e => { if (!dibujando) return; e.preventDefault(); actual.push(pos(e)); repintar(); });
    function fin(e) { if (!dibujando) return; dibujando = false; actual = null; }
    canvas.addEventListener("pointerup", fin);
    canvas.addEventListener("pointercancel", fin);
    canvas.addEventListener("pointerleave", fin);
    window.addEventListener("resize", redimensionar);
    setTimeout(redimensionar, 0);

    return {
      limpiar() { trazos = []; repintar(); },
      // En JPEG pequeño y con fondo blanco, para guardarla como miniatura.
      jpeg() { const e = Math.min(1, 900 / canvas.width), c = document.createElement("canvas"); c.width = Math.round(canvas.width * e); c.height = Math.round(canvas.height * e); const x = c.getContext("2d"); x.fillStyle = "#fff"; x.fillRect(0, 0, c.width, c.height); x.drawImage(canvas, 0, 0, c.width, c.height); return c.toDataURL("image/jpeg", .7); },
      vacia() { return trazos.length === 0 || trazos.every(t => t.length < 3); },
      imagen() {
        // Exporta solo el recuadro con tinta, sobre fondo transparente, en PNG.
        const dpr = window.devicePixelRatio || 1;
        const salida = document.createElement("canvas");
        salida.width = canvas.width; salida.height = canvas.height;
        const c2 = salida.getContext("2d");
        c2.setTransform(dpr, 0, 0, dpr, 0, 0);
        c2.lineCap = "round"; c2.lineJoin = "round"; c2.strokeStyle = "#111"; c2.lineWidth = 2.2;
        trazos.forEach(tr => {
          c2.beginPath(); c2.moveTo(tr[0].x, tr[0].y);
          for (let i = 1; i < tr.length; i++) c2.lineTo(tr[i].x, tr[i].y);
          c2.stroke();
        });
        return salida.toDataURL("image/png");
      }
    };
  }

  // ---------- Constructor de formularios a partir de un esquema ----------
  // Esquema: lista de campos {id, tipo, etiqueta, ayuda, requerido, opciones, columnas, max, condicion}
  // Tipos: seccion, info, texto, numero, fecha, email, telefono, select, radio, check, area, tabla
  /** 2.7.1: comprueba y ordena IBAN, número de la Seguridad Social y fecha de nacimiento. La misma función está en servidor/src/04-api.gs (comprobarFormato_): si cambia una, cambia la otra (lo vigila una prueba). */
  function comprobarFormato(formato, valor) {
    var v = String(valor === undefined || valor === null ? '' : valor).trim();
    if (!v) return { valor: '', error: '' };
    function resto97(n) { var r = 0; for (var i = 0; i < n.length; i++) r = (r * 10 + Number(n.charAt(i))) % 97; return r; }
    if (formato === 'iban') {
      var c = v.toUpperCase().replace(/^IBAN/, '').replace(/[\s.\-]/g, '');
      if (/^\d{20}$/.test(c)) return { valor: v, error: 'Falta el principio del IBAN: las letras ES y dos cifras. Cópialo entero de la app de tu banco.' };
      if (!/^[A-Z]{2}\d{2}[A-Z0-9]{11,30}$/.test(c)) return { valor: v, error: 'Ese IBAN no está completo. Empieza por ES y lleva 22 cifras detrás.' };
      if (c.slice(0, 2) === 'ES' && !/^ES\d{22}$/.test(c)) return { valor: v, error: 'Un IBAN español lleva ES y 22 cifras. Has escrito ' + (c.length - 2) + '.' };
      var n = (c.slice(4) + c.slice(0, 4)).replace(/[A-Z]/g, function (x) { return String(x.charCodeAt(0) - 55); });
      if (resto97(n) !== 1) return { valor: v, error: 'Ese IBAN no existe: hay alguna cifra cambiada. Revísalo con la app de tu banco.' };
      return { valor: c.replace(/(.{4})(?=.)/g, '$1 '), error: '' };
    }
    if (formato === 'numSS') {
      if (/^(no|todav[ií]a no|a[uú]n no)( (lo )?tengo)?\.?$/i.test(v)) return { valor: 'No tengo', error: '' };
      var s = v.replace(/[\s.\/\-]/g, '');
      if (!/^\d{12}$/.test(s)) return { valor: v, error: 'El número de la Seguridad Social tiene 12 cifras.' + (/^\d+$/.test(s) ? ' Has escrito ' + s.length + '.' : '') };
      var num = Number(s.slice(2, 10)), base = num < 10000000 ? String(Number(s.slice(0, 2)) * 10000000 + num) : s.slice(0, 10);
      if (Number(s.slice(0, 2)) < 1 || resto97(base) !== Number(s.slice(10))) return { valor: v, error: 'Ese número de la Seguridad Social no es correcto: hay alguna cifra cambiada. Está en tu tarjeta sanitaria, en una nómina anterior o en la app de la Seguridad Social.' };
      return { valor: s, error: '' };
    }
    if (formato === 'nacimiento') {
      var m = v.match(/^(\d{4})-(\d{2})-(\d{2})$/), f = m && new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]), 12);
      if (!m || f.getMonth() !== Number(m[2]) - 1 || f.getDate() !== Number(m[3])) return { valor: v, error: 'La fecha de nacimiento no es válida.' };
      var h = new Date(), edad = h.getFullYear() - Number(m[1]) - (h.getMonth() * 100 + h.getDate() < f.getMonth() * 100 + f.getDate() ? 1 : 0);
      if (edad < 16 || edad > 90) return { valor: v, error: 'Revisa la fecha de nacimiento, sobre todo el año: para trabajar hay que tener al menos 16 años.' };
      return { valor: v, error: '' };
    }
    return { valor: v, error: '' };
  }

  function Formulario(contenedor, campos, valoresIniciales) {
    const nodos = {};
    const tablas = {};
    contenedor.innerHTML = "";
    const valores = valoresIniciales || {};

    function campoSimple(c) {
      let input;
      const id = "f_" + c.id;
      if (c.tipo === "select") {
        input = el("select", { id: id, name: c.id });
        input.appendChild(el("option", { value: "", text: c.placeholder || "Selecciona" }));
        (c.opciones || []).forEach(o => input.appendChild(el("option", { value: o.valor, text: o.texto })));
      } else if (c.tipo === "area") {
        input = el("textarea", { id: id, name: c.id, placeholder: c.placeholder || "" });
      } else {
        const tipos = { texto: "text", numero: "number", fecha: "date", email: "email", telefono: "tel", anio: "number", importe: "number" };
        input = el("input", { id: id, name: c.id, type: tipos[c.tipo] || "text", placeholder: c.placeholder || "", autocomplete: "off" });
        if (c.tipo === "anio") { input.min = "1900"; input.max = String(new Date().getFullYear()); input.step = "1"; }
        if (c.tipo === "importe") { input.min = "0"; input.step = "0.01"; }
        if (c.max) input.maxLength = c.max;
      }
      if (valores[c.id] !== undefined) input.value = valores[c.id];
      return input;
    }

    campos.forEach(c => {
      let bloque;
      if (c.tipo === "seccion") {
        bloque = el("h3", { text: c.etiqueta, style: "margin-top:18px" });
      } else if (c.tipo === "info") {
        bloque = el("div", { class: "aviso-caja info", html: c.html || esc(c.etiqueta) });
      } else if (c.tipo === "check") {
        const input = el("input", { type: "checkbox", id: "f_" + c.id, name: c.id });
        if (valores[c.id]) input.checked = true;
        bloque = el("label", { class: "check" }, [input, el("span", { html: esc(c.etiqueta) + (c.requerido ? "" : "") })]);
        nodos[c.id] = input;
      } else if (c.tipo === "radio") {
        const grupo = el("div", { class: "radio-grupo" });
        (c.opciones || []).forEach((o, i) => {
          const input = el("input", { type: "radio", name: c.id, value: o.valor, id: "f_" + c.id + "_" + i });
          if (valores[c.id] === o.valor) input.checked = true;
          grupo.appendChild(el("label", { class: "check" }, [input, el("span", { html: esc(o.texto) })]));
        });
        bloque = el("div", { class: "campo" }, [el("label", { text: c.etiqueta + (c.requerido ? " *" : "") }), grupo, c.ayuda ? el("div", { class: "ayuda", text: c.ayuda }) : null]);
        nodos[c.id] = grupo;
      } else if (c.tipo === "tabla") {
        const tabla = el("table", { class: "tabla" });
        const thead = el("thead", {}, [el("tr", {}, (c.columnas || []).map(col => el("th", { text: col.etiqueta })).concat([el("th", { text: "" })]))]);
        const tbody = el("tbody");
        tabla.appendChild(thead); tabla.appendChild(tbody);
        function filaNueva(v) {
          v = v || {};
          const tr = el("tr");
          (c.columnas || []).forEach(col => {
            let input;
            if (col.tipo === "check") { input = el("input", { type: "checkbox" }); if (v[col.id]) input.checked = true; }
            else if (col.tipo === "select") {
              input = el("select"); input.appendChild(el("option", { value: "", text: "" }));
              (col.opciones || []).forEach(o => input.appendChild(el("option", { value: o.valor, text: o.texto })));
              if (v[col.id] !== undefined) input.value = v[col.id];
            } else {
              input = el("input", { type: col.tipo === "numero" || col.tipo === "anio" ? "number" : "text", placeholder: col.placeholder || "" });
              if (v[col.id] !== undefined) input.value = v[col.id];
            }
            input.dataset.col = col.id;
            tr.appendChild(el("td", {}, [input]));
          });
          tr.appendChild(el("td", {}, [el("button", { type: "button", class: "btn secundario peq", text: "Quitar", onclick: () => tr.remove() })]));
          tbody.appendChild(tr);
        }
        (valores[c.id] || []).forEach(filaNueva);
        const btnMas = el("button", { type: "button", class: "btn secundario peq", text: c.textoAnadir || "Añadir fila", onclick: () => { if (!c.max || tbody.children.length < c.max) filaNueva(); } });
        bloque = el("div", { class: "campo" }, [el("label", { text: c.etiqueta + (c.requerido ? " *" : "") }), c.ayuda ? el("div", { class: "ayuda", text: c.ayuda }) : null, el("div", { class: "tabla-scroll" }, [tabla]), el("div", { class: "espacio" }), btnMas]);
        tablas[c.id] = { tbody: tbody, columnas: c.columnas || [] };
        nodos[c.id] = tbody;
      } else {
        const input = campoSimple(c);
        bloque = el("div", { class: "campo" }, [el("label", { for: "f_" + c.id, text: c.etiqueta + (c.requerido ? " *" : "") }), input, c.ayuda ? el("div", { class: "ayuda", text: c.ayuda }) : null]);
        nodos[c.id] = input;
        // Al salir de la casilla se avisa si el dato no puede ser correcto y, si lo es, se deja bien escrito.
        if (c.formato) {
          const mal = el("div", { class: "ayuda error-formato oculto", id: "e_" + c.id, role: "alert" });
          bloque.appendChild(mal); input.setAttribute("aria-describedby", mal.id);
          input.addEventListener("blur", () => revisarFormato(c));
          input.addEventListener("input", () => { if (!mal.classList.contains("oculto") && !comprobarFormato(c.formato, input.value).error) revisarFormato(c); });
        }
      }
      if (c.condicion) bloque.dataset.condicion = JSON.stringify(c.condicion);
      bloque.dataset.campo = c.id;
      contenedor.appendChild(bloque);
    });

    function revisarFormato(c) {
      const input = nodos[c.id], r = comprobarFormato(c.formato, input.value), mal = contenedor.querySelector("#e_" + c.id);
      mal.textContent = r.error; mal.classList.toggle("oculto", !r.error);
      input.classList.toggle("invalido", !!r.error); input.setAttribute("aria-invalid", r.error ? "true" : "false");
      if (!r.error && r.valor && document.activeElement !== input) input.value = r.valor;
      return r.error;
    }
    /** Mensajes de los datos escritos que no son válidos (IBAN, Seguridad Social, fecha de nacimiento). */
    function formatos() { const v = leer(); return campos.filter(c => c.formato && visible(c, v)).map(revisarFormato).filter(Boolean); }

    function leer() {
      const v = {};
      campos.forEach(c => {
        if (c.tipo === "seccion" || c.tipo === "info") return;
        if (c.tipo === "check") v[c.id] = !!nodos[c.id].checked;
        else if (c.tipo === "radio") { const m = nodos[c.id].querySelector("input:checked"); v[c.id] = m ? m.value : ""; }
        else if (c.tipo === "tabla") {
          const t = tablas[c.id];
          v[c.id] = Array.from(t.tbody.children).map(tr => {
            const fila = {};
            t.columnas.forEach(col => {
              const input = tr.querySelector('[data-col="' + col.id + '"]');
              fila[col.id] = input.type === "checkbox" ? !!input.checked : input.value.trim();
            });
            return fila;
          }).filter(f => Object.keys(f).some(k => f[k] !== "" && f[k] !== false));
        }
        else v[c.id] = (nodos[c.id].value || "").trim();
      });
      return v;
    }

    function visible(c, v) {
      if (!c.condicion) return true;
      const cond = c.condicion; // {campo, valor} o {campo, valores:[...]} o {campo, no:valor}
      const actual = v[cond.campo];
      if (cond.valores) return cond.valores.indexOf(actual) >= 0;
      if (cond.no !== undefined) return actual !== cond.no;
      return actual === cond.valor || (cond.valor === true && !!actual);
    }

    function aplicarCondiciones() {
      const v = leer();
      campos.forEach(c => {
        const bloque = contenedor.querySelector('[data-campo="' + c.id + '"]');
        if (bloque) bloque.classList.toggle("oculto", !visible(c, v));
      });
    }
    contenedor.addEventListener("change", aplicarCondiciones);
    contenedor.addEventListener("input", aplicarCondiciones);
    aplicarCondiciones();

    function validar() {
      const v = leer();
      const errores = [];
      campos.forEach(c => {
        if (!c.requerido || !visible(c, v)) return;
        const bloque = contenedor.querySelector('[data-campo="' + c.id + '"]');
        let falta = false;
        if (c.tipo === "check") falta = !v[c.id];
        else if (c.tipo === "tabla") falta = !(v[c.id] && v[c.id].length);
        else falta = v[c.id] === "" || v[c.id] === undefined;
        if (bloque) bloque.classList.toggle("invalido", falta);
        if (falta) errores.push(c.etiqueta);
      });
      return errores;
    }

    return { leer: leer, validar: validar, formatos: formatos, visible: c => visible(c, leer()) };
  }

  // ---------- Acceso de administración (email + código; clave solo de emergencia) ----------
  function loginAdmin(alEntrar, extra) {
    const err = msg => { const n = $("#login-error"); if (!msg) { n.classList.add("oculto"); return; } n.textContent = msg; n.classList.remove("oculto"); };
    const email = () => $("#login-email").value.trim().toLowerCase();
    $("#login-email").value = almacen.get("adminEmail", "") || "";
    async function pedir(btn) {
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email())) { err("Escribe tu email."); return; }
      err(""); ocupado(btn, true, "Enviando");
      try {
        const r = await api("adminPedirAcceso", { email: email() });
        almacen.set("adminEmail", email());
        toast(r.mensaje || "Código enviado.", 6000);
        $("#login-paso2").classList.remove("oculto"); $("#login-codigo").focus();
      } catch (e) { err(e.message); }
      ocupado(btn, false);
    }
    async function entrar(datos, btn) {
      err(""); ocupado(btn, true, "Entrando");
      try {
        const r = await api("adminLogin", Object.assign({}, extra ? extra() : {}, datos));
        almacen.set("adminSesion", { sesion: r.sesion, hasta: Date.now() + 5.5 * 3600 * 1000 });
        $("#login-codigo").value = ""; $("#clave").value = ""; $("#login-paso2").classList.add("oculto");
        ocupado(btn, false);
        await alEntrar(r);
        return;
      } catch (e) { err(e.message); }
      ocupado(btn, false);
    }
    $("#btn-codigo").addEventListener("click", e => pedir(e.currentTarget));
    $("#login-email").addEventListener("keydown", e => { if (e.key === "Enter") pedir($("#btn-codigo")); });
    const conCodigo = () => { const c = $("#login-codigo").value.replace(/\D/g, ""); if (c.length !== 6) { err("El código tiene 6 cifras."); return; } entrar({ email: email(), codigo: c }, $("#btn-login")); };
    $("#btn-login").addEventListener("click", conCodigo);
    $("#login-codigo").addEventListener("keydown", e => { if (e.key === "Enter") conCodigo(); });
    const conClave = () => { if ($("#clave").value) entrar({ clave: $("#clave").value }, $("#btn-clave")); };
    $("#btn-clave").addEventListener("click", conClave);
    $("#clave").addEventListener("keydown", e => { if (e.key === "Enter") conClave(); });
    return { error: err };
  }

  // ---------- Almacenamiento local sencillo ----------
  // Cada empresa guarda lo suyo por separado en este navegador.
  const clave = k => "portal_" + (C.EMPRESA ? C.EMPRESA + "_" : "") + k;
  const almacen = {
    get(k, def) { try { const v = localStorage.getItem(clave(k)); return v === null ? def : JSON.parse(v); } catch (e) { return def; } },
    set(k, v) { try { localStorage.setItem(clave(k), JSON.stringify(v)); } catch (e) {} },
    del(k) { try { localStorage.removeItem(clave(k)); } catch (e) {} }
  };

  // ---------- Paso de fichar a firmar y vuelta sin repetir el PIN ----------
  // La sesión de fichar solo se guarda durante el paso de una página a otra, en esta pestaña, y se borra al leerla.
  const pasoFichar = {
    guardar(sesion, email) { try { sessionStorage.setItem(clave("paso"), JSON.stringify({ sesion: sesion, email: email || "", hasta: Date.now() + 14 * 60000 })); } catch (e) {} },
    hay() { try { const x = JSON.parse(sessionStorage.getItem(clave("paso"))); return x && x.sesion && x.hasta > Date.now() ? x : null; } catch (e) { return null; } },
    tomar() { const x = pasoFichar.hay(); try { sessionStorage.removeItem(clave("paso")); } catch (e) {} return x; }
  };

  function modoDemo() { return !C.API_URL; }

  // ---------- Archivos y formatos del módulo de jornada ----------
  function leerArchivoBase64(file, maxMb) {
    return new Promise((ok, mal) => {
      if (!file) { ok(null); return; }
      if (file.size > (maxMb || 5) * 1024 * 1024) { mal(new Error("El archivo pasa de " + (maxMb || 5) + " MB.")); return; }
      const fr = new FileReader();
      fr.onload = () => ok({ nombre: file.name, base64: String(fr.result).split(",")[1] || "" });
      fr.onerror = () => mal(new Error("No se pudo leer el archivo."));
      fr.readAsDataURL(file);
    });
  }
  function descargarBase64(nombre, mime, base64) {
    const bin = atob(base64), bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    const a = el("a", { href: URL.createObjectURL(new Blob([bytes], { type: mime || "application/octet-stream" })), download: nombre });
    document.body.appendChild(a); a.click(); a.remove();
  }
  /** Saldo en minutos con signo: "+1 h 05 min", "-0 h 20 min". */
  function saldoATexto(min) { min = Math.round(min || 0); return (min > 0 ? "+" : min < 0 ? "-" : "") + minutosATexto(Math.abs(min)); }
  function claveDia(d) { d = d instanceof Date ? d : new Date(d); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); }
  function fechaDeClave(k) { const p = String(k).slice(0, 10).split("-"); return new Date(+p[0], +p[1] - 1, +p[2], 12); }
  const DIAS_CORTOS = ["dom", "lun", "mar", "mié", "jue", "vie", "sáb"];
  function diaCorto(k) { const d = fechaDeClave(k); return DIAS_CORTOS[d.getDay()] + " " + d.getDate(); }

  function pieVersion() {
    const p = $(".pie");
    if (p && C.VERSION) p.appendChild(el("div", { class: "peq", text: "Zuuma v" + C.VERSION }));
  }
  document.addEventListener("DOMContentLoaded", pieVersion);

  // ---------- Varias empresas: logo propio de la empresa del enlace, si lo tiene ----------
  function consultaEnlace() {
    const p = [];
    if (C.EMPRESA) p.push("empresa=" + encodeURIComponent(C.EMPRESA));
    if (C.ENTORNO === "PRUEBAS") p.push("entorno=pruebas");
    return p.length ? "?" + p.join("&") : "";
  }
  async function marcaEmpresa() {
    if (!C.EMPRESA || !C.API_URL) return;
    // Todo lleva la marca Zuuma (2.6.1). Solo cambia el logo si la empresa ha contratado y guardado el suyo.
    const poner = () => {
      const logo = window.MARCA_EMPRESA && window.MARCA_EMPRESA.logo;
      if (!logo) return;
      document.querySelectorAll("img[src*='assets/logo-'], img.marca-logo-empresa").forEach(img => {
        img.className = "marca-logo-empresa"; img.alt = almacen.get("nombreEmpresa", "") || "Logo de la empresa"; img.src = logo;
      });
    };
    const guardado = almacen.get("nombreEmpresa", "");
    poner();
    try {
      const r = await api("empresa"); const n = r.empresa && r.empresa.nombreComercial;
      const antes = JSON.stringify(window.MARCA_EMPRESA || null);
      if (window.aplicarMarcaEmpresa && r.empresa) window.aplicarMarcaEmpresa(C.EMPRESA, r.empresa.marca || null);
      if (n && n !== guardado) almacen.set("nombreEmpresa", n);
      if (antes !== JSON.stringify(window.MARCA_EMPRESA || null)) poner();
    } catch (e) {}
  }
  if (C.EMPRESA && !window.SOLO_DIRECCION) { if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", marcaEmpresa); else marcaEmpresa(); }

  // ---------- Avisos en el móvil ----------
  function avisosSoportados() { return "serviceWorker" in navigator && "PushManager" in window && "Notification" in window; }
  function esIOS() { return /iPhone|iPad|iPod/.test(navigator.userAgent); }
  function b64urlABytes(s) {
    const pad = "=".repeat((4 - s.length % 4) % 4);
    const bin = atob((s + pad).replace(/-/g, "+").replace(/_/g, "/"));
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }
  function mismaClave(a, b) {
    if (!a) return false;
    const x = new Uint8Array(a);
    if (x.length !== b.length) return false;
    for (let i = 0; i < x.length; i++) if (x[i] !== b[i]) return false;
    return true;
  }
  /** Activa los avisos en este dispositivo. accion: suscribirAvisos (persona) o adminSuscribirAvisos. */
  async function activarAvisos(accion, extra, pagina) {
    if (!avisosSoportados()) throw new Error(esIOS() ? "En iPhone, primero añade el portal a la pantalla de inicio (botón Compartir, Añadir a pantalla de inicio) y ábrelo desde ese icono." : "Este navegador no permite avisos. Prueba con Chrome o con el portal instalado como aplicación.");
    const k = await api("claveAvisosMovil");
    if (!k.clave) throw new Error("Los avisos en el móvil no están activados en tu empresa.");
    const permiso = await Notification.requestPermission();
    if (permiso !== "granted") throw new Error("No has dado permiso para los avisos. Puedes cambiarlo en los ajustes del navegador para esta web.");
    const reg = await navigator.serviceWorker.register("sw.js");
    await navigator.serviceWorker.ready;
    const bytes = b64urlABytes(k.clave);
    let sub = await reg.pushManager.getSubscription();
    if (sub && !mismaClave(sub.options && sub.options.applicationServerKey, bytes)) { await sub.unsubscribe(); sub = null; }
    if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: bytes });
    const r = await api(accion, Object.assign({ endpoint: sub.endpoint, dispositivo: navigator.userAgent.slice(0, 150) }, extra || {}));
    const c = await caches.open("portal-avisos");
    await c.put("ajustes-avisos", new Response(JSON.stringify({ api: C.API_URL, empresa: C.EMPRESA || "", id: r.id, clave: r.clave, pagina: pagina || "jornada.html", consulta: consultaEnlace() }), { headers: { "Content-Type": "application/json" } }));
    almacen.set("avisos", { id: r.id, clave: r.clave });
    return r;
  }
  async function desactivarAvisos() {
    const a = almacen.get("avisos", null);
    if (a) { try { await api("bajaAvisos", { id: a.id, clave: a.clave }); } catch (e) {} }
    try { const reg = await navigator.serviceWorker.getRegistration(); const sub = reg && await reg.pushManager.getSubscription(); if (sub) await sub.unsubscribe(); } catch (e) {}
    try { await caches.delete("portal-avisos"); } catch (e) {}
    almacen.del("avisos");
  }
  async function avisosActivos() {
    if (!avisosSoportados() || Notification.permission !== "granted" || !almacen.get("avisos", null)) return false;
    try { const reg = await navigator.serviceWorker.getRegistration(); return !!(reg && await reg.pushManager.getSubscription()); } catch (e) { return false; }
  }

  // 2.6.0: pack contratado. Completo o por módulos (MODULOS:FICHAJE,FIRMAS). Mismo catálogo que el servidor.
  const PACKS = [["COMPLETO", "Completo", "Todos los módulos, ahora y los que lleguen."], ["MODULOS", "Por módulos", "Eliges solo lo que necesitas y añades más cuando quieras."]];
  const MODULOS = [["FICHAJE", "Registro de jornada (fichaje)"], ["FIRMAS", "Firma de documentos"], ["AUSENCIAS", "Ausencias y vacaciones"], ["CONTABILIDAD", "Contabilidad"], ["NOMINAS", "Datos para nóminas (gestoría)"]];
  function textoPlan(v) {
    v = String(v || "");
    if (/^MODULOS:/.test(v)) return "Por módulos: " + v.slice(8).split(",").map(m => (MODULOS.find(x => x[0] === m) || [m, m])[1]).join(", ");
    return ({ COMPLETO: "Completo", BASICO: "Básico", A_MEDIDA: "A medida" })[v] || v;
  }
  function SelectorPack(inicial, alCambiar) {
    inicial = String(inicial || "");
    let pack = /^MODULOS:/.test(inicial) ? "MODULOS" : (inicial === "COMPLETO" ? "COMPLETO" : "");
    let elegidos = /^MODULOS:/.test(inicial) ? inicial.slice(8).split(",").filter(m => MODULOS.some(x => x[0] === m)) : [];
    const nodo = el("div", { class: "selector-pack" });
    const valor = () => pack === "COMPLETO" ? "COMPLETO" : (pack === "MODULOS" && elegidos.length ? "MODULOS:" + MODULOS.map(m => m[0]).filter(m => elegidos.includes(m)).join(",") : "");
    function pintar() {
      nodo.innerHTML = "";
      const opc = el("div", { class: "pack-opciones", role: "radiogroup", "aria-label": "Pack" });
      PACKS.forEach(p => {
        const b = el("button", { type: "button", class: "pack-opcion" + (pack === p[0] ? " activa" : ""), role: "radio", "aria-checked": pack === p[0] ? "true" : "false" }, [el("strong", { text: p[1] }), el("span", { text: p[2] })]);
        b.addEventListener("click", () => { pack = p[0]; pintar(); if (alCambiar) alCambiar(valor()); });
        opc.appendChild(b);
      });
      nodo.appendChild(opc);
      if (pack !== "MODULOS") return;
      const lista = el("div", { class: "pack-modulos" });
      elegidos.forEach((m, i) => {
        const q = el("button", { type: "button", class: "btn secundario mini", text: "Quitar" });
        const necesario = (m === "FICHAJE" || m === "AUSENCIAS") && elegidos.includes("NOMINAS");
        if (necesario) q.disabled = true, q.title = "Lo necesita Datos para nóminas";
        q.addEventListener("click", () => { if (necesario) return; elegidos.splice(i, 1); pintar(); if (alCambiar) alCambiar(valor()); });
        lista.appendChild(el("div", { class: "pack-modulo" }, [el("span", { text: (i + 1) + ". " + MODULOS.find(x => x[0] === m)[1] }), q]));
      });
      const quedan = MODULOS.filter(m => !elegidos.includes(m[0]));
      if (quedan.length) {
        const id = "pack-" + Math.random().toString(36).slice(2, 8);
        const s = el("select", { id: id }, [el("option", { value: "", text: elegidos.length ? "Elige otro módulo para añadir" : "Elige el primer módulo" })].concat(quedan.map(m => el("option", { value: m[0], text: m[1] }))));
        s.addEventListener("change", () => { if (!s.value) return; elegidos.push(s.value); if (s.value === "NOMINAS") ["FICHAJE", "AUSENCIAS"].forEach(m => { if (!elegidos.includes(m)) elegidos.push(m); }); pintar(); if (alCambiar) alCambiar(valor()); const n = nodo.querySelector("select"); if (n) n.focus(); });
        lista.appendChild(el("label", { for: id, class: "pack-etiqueta", text: elegidos.length ? "¿Añadir otro módulo?" : "¿Qué módulo quieres?" }));
        lista.appendChild(s);
      }
      if (!elegidos.length) lista.appendChild(el("p", { class: "peq", text: "Elige al menos uno. Después podrás añadir más." }));
      if (elegidos.includes("NOMINAS")) lista.appendChild(el("p", { class: "peq", text: "Datos para nóminas no hace las nóminas: al cerrar cada mes prepara las horas y las ausencias de cada persona en el formato de tu gestoría (Excel, a3nom o Sage) para que ella las haga. Por eso lleva incluidos el registro de jornada y las ausencias." }));
      nodo.appendChild(lista);
    }
    pintar();
    return { nodo, valor, texto: () => textoPlan(valor()) };
  }

  window.Portal = { api, despertar, excel, avisosSoportados, activarAvisos, desactivarAvisos, avisosActivos, consultaEnlace, esIOS, $, $$, el, esc, toast, ocupado, fechaLarga, fechaCorta, horaCorta, minutosATexto, evidencias, PanelFirma, Formulario, comprobarFormato, almacen, pasoFichar, modoDemo, loginAdmin, alCaducar: null, leerArchivoBase64, descargarBase64, saldoATexto, claveDia, fechaDeClave, diaCorto, SelectorPack, textoPlan, MODULOS_PACK: MODULOS };
})();
