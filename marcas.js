/* Marcas: identidad visual por empresa (colores, logotipo, nombre, tipografía y favicon).
   Sirve para que la misma web se presente con la marca de cada empresa cliente.
   - "zuuma" (el producto) es la marca por defecto: no cambia nada de styles.css ni de panel.css.
   - La marca se elige con ?marca=codigo (se recuerda en este navegador, como ?empresa=) y se quita
     con ?marca=principal. Las demostraciones van siempre con la marca Zuuma, que es lo que se vende;
     en ?demo=bikephy el logotipo de Bike Philosophy sale al lado, pequeño, como cliente.
   Se carga en <head>, antes de pintar la página, para que no se vea ni un instante el color de otra marca. */
(function () {
  "use strict";
  var MARCAS = {
    zuuma: { id: "zuuma", nombre: "Zuuma" },
    jolar: {
      id: "jolar",
      nombre: "Probikes Morón",
      logoOscuro: "assets/marcas/jolar/logo-oscuro.png",   // para fondos oscuros
      logo: "assets/marcas/jolar/logo-claro.png",
      favicon: "assets/marcas/jolar/favicon.png",
      colores: {
        "--rojo": "#DD183B", "--rojo-oscuro": "#B8122F", "--naranja": "#E8731B", "--amarillo": "#E9B122",
        "--negro": "#140609", "--tinta": "#1F1A1B", "--gris": "#6B6466", "--gris-claro": "#ECE8E6",
        "--crema": "#FFF4EE", "--fondo": "#F7F5F3", "--marca-suave": "#F3D3D9", "--marca-nav": "rgba(221, 24, 59, 0.22)"
      }
    },
    bikephy: {
      id: "bikephy",
      nombre: "Bike Philosophy",
      logo: "assets/marcas/bikephy/logo.png",
      favicon: "assets/marcas/bikephy/favicon.png",
      logoCuadrado: true,
      fuente: { familia: "Nunito Sans", archivo: "assets/fonts/NunitoSans-latin.woff2", pesos: "400 900" },
      // Colores de la marca: verde principal, negro, gris; el rojo de acento solo en chips de aviso o error.
      // Los grises y verdes de texto son versiones más oscuras para que el texto pequeño siga siendo legible (contraste AA).
      colores: {
        "--rojo": "#67AF23",          // principal (botones, menú activo, enlaces de acción)
        "--rojo-oscuro": "#4F8A18",   // hover del principal
        "--naranja": "#070201",       // contorno del foco y cajas informativas
        "--amarillo": "#EC3024",
        "--negro": "#070201",         // menú lateral y fondos oscuros
        "--tinta": "#070201",
        "--gris": "#66676A",          // texto secundario (derivado del gris #9C9DA0 de la marca)
        "--gris-claro": "#E6E7E8",
        "--crema": "#EEF6E6",
        "--fondo": "#F4F5F4",
        "--marca-suave": "#DDEFCF",
        "--marca-nav": "rgba(103, 175, 35, 0.2)",
        "--ok": "#2F7A14",
        "--ok-fondo": "#EAF5E3",
        "--error": "#C4271D",         // texto de error (rojo de acento oscurecido para que se lea)
        "--error-fondo": "#FDE9E7",
        "--sombra": "0 6px 24px rgba(7, 2, 1, 0.08)"
      },
      // Reglas que en las hojas de estilo llevan el color por defecto escrito a mano.
      css: [
        "a, .tarjeta .enlace-ver, .btn.fantasma, .cajon .pestanas-cajon button.activa { color: #3F7A10; }",
        ".btn.fantasma { border-color: #67AF23; }",
        ".btn { color: #070201; }",
        ".btn.ok, .btn.aviso, .btn.secundario.ok { color: #fff; }",
        ".lateral nav a.activa { background: rgba(103, 175, 35, 0.2); }",
        ".insignia { background: #EC3024; }",
        ".subpestanas button.activa .insignia { background: #fff; color: #EC3024; }",
        ".quien .avatar, .avatar-peq.c0 { background: #4F8A18; }",
        ".linea-tiempo .lt-teo { background: #DDEFCF; }",
        ".check input { accent-color: #4F8A18; }",
        ".progreso span.actual { background: #67AF23; }",
        // Gestor de la tienda y alquiler: el logotipo es cuadrado y negro, así que va sobre blanco.
        ".barra .logo img.marca-logo { width: 42px; height: 42px; padding: 3px; background: #fff; border-radius: 8px; object-fit: contain; }",
        ".tabs a[aria-current] { border-color: #67AF23 !important; } .barra-r.RESERVADA, .mes .RESERVADA, .tienda .b:not(.s):not(.t), .filtros-f button[aria-pressed=true] { font-weight: 800; } .barra-r.RESERVADA, .mes .RESERVADA { color: #070201 !important; }"
      ].join("\n")
    }
  };
  window.MARCAS = MARCAS;

  // ---------- Qué marca toca ----------
  var Q = null; try { Q = new URLSearchParams(location.search); } catch (e) {}
  var pedida = Q ? Q.get("marca") : null, demo = Q ? Q.get("demo") : null, guardada = "";
  try {
    if (pedida === "principal" || pedida === "" || pedida === "zuuma") localStorage.removeItem("marca");
    else if (pedida && MARCAS[pedida]) localStorage.setItem("marca", pedida);
    guardada = localStorage.getItem("marca") || "";
  } catch (e) {}
  var id = pedida && MARCAS[pedida] ? pedida : demo ? "zuuma" : MARCAS[guardada] ? guardada : "zuuma";
  var M = MARCAS[id];
  window.MARCA = M;

  // ---------- Colores, tipografía, título y favicon (antes de pintar) ----------
  var raiz = document.documentElement;
  raiz.setAttribute("data-marca", id);
  if (M.colores) Object.keys(M.colores).forEach(function (k) { raiz.style.setProperty(k, M.colores[k]); });
  var reglas = [];
  if (M.fuente) {
    reglas.push("@font-face { font-family: \"" + M.fuente.familia + "\"; font-style: normal; font-weight: " + M.fuente.pesos + "; font-display: swap; src: url(\"" + M.fuente.archivo + "\") format(\"woff2\"); }");
    reglas.push("body { font-family: \"" + M.fuente.familia + "\", -apple-system, BlinkMacSystemFont, \"Segoe UI\", Roboto, Helvetica, Arial, sans-serif; }");
  }
  if (M.logoCuadrado) {
    reglas.push(".lateral .logo img.marca-logo { width: 56px; height: 56px; padding: 5px; background: #fff; border-radius: 12px; object-fit: contain; object-position: center; }");
    reglas.push("@media (max-width: 980px) { .lateral .logo img.marca-logo { width: 42px; height: 42px; padding: 3px; border-radius: 9px; } }");
    reglas.push(".acceso-caja img.marca-logo { width: 78px; height: 78px; object-fit: contain; }");
  }
  reglas.push(".marca-demo { font-size: 0.78rem; color: var(--gris); margin: -10px 0 14px; }");
  if (M.css) reglas.push(M.css);
  if (reglas.length) {
    var st = document.createElement("style");
    st.id = "marca-css";
    st.textContent = reglas.join("\n");
    (document.head || raiz).appendChild(st);
  }
  if (id !== "zuuma") {
    // 2.4.1: el nombre fijo de la marca por defecto (títulos, textos alternativos de los logos y pies) se cambia por el de esta marca.
    var NOMBRE_DEFECTO = MARCAS.zuuma.nombre;
    try { document.title = document.title.replace(NOMBRE_DEFECTO, M.nombre); } catch (e) {}
    if (M.favicon) { var ic = document.querySelector("link[rel='icon']"); if (ic) ic.href = M.favicon; }
    var nombrar = function () {
      document.querySelectorAll("img[alt]").forEach(function (im) { if (im.alt === NOMBRE_DEFECTO) im.alt = M.nombre; });
      document.querySelectorAll(".nombre-marca").forEach(function (x) { x.textContent = M.nombre; });
      var pie = document.getElementById("pie-empresa"); if (pie) pie.textContent = pie.textContent.replace(NOMBRE_DEFECTO, M.nombre);
    };
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", nombrar); else nombrar();
  }

  // ---------- Marca de la empresa del enlace, guardada en el servidor (2.4.0) ----------
  // Solo colores #RRGGBB (aplicados con style.setProperty, sin CSS libre) y logos https o imagen en base64.
  // Se aplica antes de pintar con la copia de este navegador (localStorage "marca|codigo") y se refresca
  // cuando common.js recibe la respuesta de la acción "empresa".
  var HEX = /^#[0-9A-Fa-f]{6}$/;
  var rgb = function (h) { return [1, 3, 5].map(function (i) { return parseInt(h.slice(i, i + 2), 16); }); };
  var hex = function (c) { return "#" + c.map(function (x) { x = Math.max(0, Math.min(255, Math.round(x))); return (x < 16 ? "0" : "") + x.toString(16); }).join("").toUpperCase(); };
  var mezclar = function (h, otro, t) { var a = rgb(h), b = rgb(otro); return hex(a.map(function (x, i) { return x + (b[i] - x) * t; })); };
  function marcaValida(m) {
    if (!m || typeof m !== "object") return null;
    var logo = String(m.logo || "");
    return { color: HEX.test(m.color || "") ? m.color : "", colorOscuro: HEX.test(m.colorOscuro || "") ? m.colorOscuro : "",
      logo: logo.length <= 40000 && (/^https:\/\/[^\s"'<>]+$/.test(logo) || /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+\/=]+$/.test(logo)) ? logo : "" };
  }
  var colEmpresa = ["--rojo", "--rojo-oscuro", "--crema"];
  function coloresEmpresa(m) {
    if (!m || !m.color) { colEmpresa.forEach(function (k) { raiz.style.removeProperty(k); }); return; }
    raiz.style.setProperty("--rojo", m.color);
    raiz.style.setProperty("--rojo-oscuro", m.colorOscuro || mezclar(m.color, "#000000", 0.22));
    raiz.style.setProperty("--crema", mezclar(m.color, "#FFFFFF", 0.9));
    raiz.setAttribute("data-marca", "empresa");
  }
  var codigoEmpresa = "";
  try { var qe = Q ? Q.get("empresa") : null; codigoEmpresa = String(qe !== null && qe !== "" ? qe : localStorage.getItem("empresa") || "").toLowerCase(); } catch (e) {}
  if (!/^[a-z0-9-]{2,30}$/.test(codigoEmpresa) || codigoEmpresa === "principal") codigoEmpresa = "";
  var conMarcaEmpresa = !!codigoEmpresa && id === "zuuma" && !demo;
  window.MARCA_EMPRESA = null;
  if (conMarcaEmpresa) { try { window.MARCA_EMPRESA = marcaValida(JSON.parse(localStorage.getItem("marca|" + codigoEmpresa) || "null")); } catch (e) {} coloresEmpresa(window.MARCA_EMPRESA); }
  /** La llama common.js con la marca que devuelve el servidor para la empresa del enlace. */
  window.aplicarMarcaEmpresa = function (codigo, m) {
    if (!conMarcaEmpresa || String(codigo || "").toLowerCase() !== codigoEmpresa) return null;
    m = marcaValida(m);
    try { if (m && (m.color || m.logo)) localStorage.setItem("marca|" + codigoEmpresa, JSON.stringify(m)); else localStorage.removeItem("marca|" + codigoEmpresa); } catch (e) {}
    window.MARCA_EMPRESA = m && (m.color || m.logo) ? m : null;
    coloresEmpresa(window.MARCA_EMPRESA);
    return window.MARCA_EMPRESA;
  };
  /** Vista previa sin guardar (asistente de alta de clientes): colores en un elemento concreto. */
  window.coloresMarcaEn = function (nodo, m) {
    m = marcaValida(m); if (!nodo || !m || !m.color) return;
    nodo.style.setProperty("--rojo", m.color);
    nodo.style.setProperty("--rojo-oscuro", m.colorOscuro || mezclar(m.color, "#000000", 0.22));
    nodo.style.setProperty("--crema", mezclar(m.color, "#FFFFFF", 0.9));
  };
  window.oscurecerColor = function (h, t) { return HEX.test(h || "") ? mezclar(h, "#000000", t === undefined ? 0.22 : t) : ""; };

  // ---------- Logotipos, nombre y nota de demostración (cuando existe el DOM) ----------
  function aplicarDom() {
    if (window.CONFIG && id !== "zuuma") window.CONFIG.NOMBRE_COMERCIAL = M.nombre;
    if (M.logo) document.querySelectorAll("img[src*='assets/logo-']").forEach(function (img) { img.src = M.logoOscuro && img.src.indexOf("logo-oscuro") > 0 ? M.logoOscuro : M.logo; img.alt = M.nombre; img.classList.add("marca-logo"); });
    if (demo === "bikephy") {
      var sc = document.createElement("style"); sc.textContent = ".logo-cliente { width: 34px !important; height: 34px !important; padding: 3px; background: #fff; border-radius: 8px; object-fit: contain; margin-left: 12px; vertical-align: middle; flex: none; display: inline-block !important; } a:has(> .logo-cliente) { display: inline-flex; align-items: center; } .lateral .logo { display: flex !important; align-items: center; } .lateral .logo .logo-cliente { flex: 0 0 34px; } @media (max-width: 980px) { .lateral .logo .logo-cliente { display: none !important; } } .acceso-caja .logo-cliente { border: 1px solid #E6E3F0; }"; document.head.appendChild(sc);
      document.querySelectorAll("header a > img[src*='assets/logo-'], .lateral a > img[src*='assets/logo-'], .acceso-caja > img[src*='assets/logo-']").forEach(function (img) { var c = document.createElement("img"); c.className = "logo-cliente"; c.src = "assets/marcas/bikephy/logo.png"; c.alt = "Bike Philosophy"; img.insertAdjacentElement("afterend", c); });
    }
    document.querySelectorAll(".marca-nombre").forEach(function (e) { e.textContent = M.nombre; });
    if (window.PANEL_DEMO) {
      var h1 = document.querySelector(".acceso-caja h1");
      if (h1 && !document.querySelector(".marca-demo")) { var p = document.createElement("p"); p.className = "marca-demo"; p.textContent = "Demostración con datos inventados"; h1.insertAdjacentElement("afterend", p); }
      var sub = document.querySelector(".superior .empresa small"); if (sub) sub.textContent = "Demostración con datos inventados";
    }
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", aplicarDom); else aplicarDom();
})();
