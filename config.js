// Configuración pública de la web. Aquí NO va ninguna clave ni secreto.
// Los datos de la empresa (razón social, CIF, firmante...) se editan en la pestaña
// "Config" de la hoja de cálculo, no aquí: el servidor los devuelve a la web.
window.CONFIG = {
  // URL de la aplicación web de Apps Script (termina en /exec). Vacía = modo demostración.
  API_URL: "https://script.google.com/macros/s/AKfycbxof0n5_beOyBWfh9tyhm5JKDBQSzmHo-HjM5bjjm-yNVO9jJRCYtIv6QIfCQzCjUnP/exec",

  // Nombre comercial que se muestra en la web (el legal sale de la hoja Config).
  NOMBRE_COMERCIAL: "Zuuma",

  // Si es true, la web consulta su propia IP pública en api.ipify.org para incluirla
  // en las evidencias de firma. Se informa al trabajador antes de firmar.
  EVIDENCIA_IP: true,

  // Servidor del entorno de pruebas (datos ficticios). Se activa abriendo cualquier página con
  // ?entorno=pruebas y se desactiva con ?entorno=real. Vacía = no hay entorno de pruebas.
  API_URL_PRUEBAS: "https://script.google.com/macros/s/AKfycbyF2rN-DXuZdQTYi_0ITGe57nQmAWoyCKo66YPlmtkP_F3rKQsR8aNNrn42UyWLG892hg/exec",

  // Versión de la web (se muestra en el pie y en las evidencias).
  VERSION: "2.25.0",

  // Zumi, el asistente, solo se enseña en el entorno de pruebas y en la demostración. Con true, también en el real
  // (además, cada empresa lo enciende o lo apaga en su servidor).
  ZUMI_REAL: true,

  // Lo mismo en la tienda y el alquiler, aparte: ahí la IA recibe nombres de clientes. Con false, solo en pruebas.
  // En el servidor manda además «zumiTienda» de Config.
  ZUMI_TIENDA_REAL: false
};

// Empresa: una misma instalación puede servir a varias empresas. Se indica con ?empresa=codigo
// (se recuerda en este navegador) y se quita con ?empresa=principal. Sin código, la empresa principal.
(function () {
  var C = window.CONFIG, e = null;
  try { e = new URLSearchParams(location.search).get("empresa"); } catch (x) {}
  // Las páginas que abre un cliente de la tienda van solo por su dirección: ni recuerdan nada ni hacen caso a lo recordado.
  if (window.SOLO_DIRECCION) { C.EMPRESA = e && /^[a-z0-9-]{2,30}$/i.test(e) && e !== "principal" ? e.toLowerCase() : ""; return; }
  try {
    if (e === "principal" || e === "") localStorage.removeItem("empresa");
    else if (e && /^[a-z0-9-]{2,30}$/i.test(e)) localStorage.setItem("empresa", e.toLowerCase());
    C.EMPRESA = localStorage.getItem("empresa") || "";
  } catch (x) { C.EMPRESA = e && /^[a-z0-9-]{2,30}$/i.test(e) ? e.toLowerCase() : ""; }
})();

(function () {
  var C = window.CONFIG, pedido = null, pruebas = false;
  try { pedido = new URLSearchParams(location.search).get("entorno"); } catch (e) {}
  if (window.SOLO_DIRECCION) pruebas = pedido === "pruebas"; else try {
    if (pedido === "pruebas") localStorage.setItem("entorno", "pruebas");
    else if (pedido === "real") localStorage.removeItem("entorno");
    pruebas = localStorage.getItem("entorno") === "pruebas";
  } catch (e) { pruebas = pedido === "pruebas"; }
  if (!pruebas || !C.API_URL_PRUEBAS || /[?&]demo=bikephy/.test(location.search)) return;
  C.API_URL = C.API_URL_PRUEBAS;
  C.ENTORNO = "PRUEBAS";
  function aviso() {
    var d = document.createElement("div");
    d.setAttribute("role", "status");
    d.style.cssText = "position:sticky;top:0;z-index:9999;background:#B00020;color:#fff;font:600 14px/1.4 system-ui,sans-serif;padding:8px 12px;text-align:center";
    d.innerHTML = 'ENTORNO DE PRUEBAS · datos ficticios, nada de lo que hagas aquí cuenta. <a href="?entorno=real" style="color:#fff;text-decoration:underline">Volver al portal real</a>';
    document.body.insertBefore(d, document.body.firstChild);
    // El alto de la franja, para que lo que va fijo arriba (menú, cabecera, ficha) empiece debajo de ella.
    var medir = function () { document.documentElement.style.setProperty("--franja", d.offsetHeight + "px"); };
    medir(); window.addEventListener("resize", medir);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", aviso); else aviso();
})();
