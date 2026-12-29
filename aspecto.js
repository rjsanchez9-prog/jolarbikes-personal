/* Aspecto de prueba (29/12/2026). Solo se carga si este navegador lo tiene encendido: cada página lleva
   una línea en <head> que lo mira y, si no, no descarga nada. Así el personal sigue viendo lo de siempre.
   Encender:  ?aspecto=nuevo            (las seis mejoras)
              ?aspecto=tipo,rejilla      (solo las que se nombren: tipo, rejilla, jerarquia, luz, vidrio, imagen)
   Apagar:    ?aspecto=no  o el botón «Quitar» de la etiqueta de abajo.
   El vidrio no se enciende en equipos con poca memoria o pocos núcleos, ni si el sistema pide menos transparencias. */
(function () {
  var TODAS = ["tipo", "rejilla", "jerarquia", "luz", "vidrio", "imagen"];
  var v = ""; try { v = localStorage.getItem("zuuma-aspecto") || ""; } catch (e) {}
  if (!v) return;
  var pide = v === "nuevo" ? TODAS : v.split(",").filter(function (x) { return TODAS.indexOf(x) >= 0; });
  if (!pide.length) return;
  var flojo = (navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 2) || (navigator.deviceMemory && navigator.deviceMemory <= 2) ||
    (window.matchMedia && matchMedia("(prefers-reduced-transparency: reduce)").matches);
  var h = document.documentElement;
  h.classList.add("aspecto");
  pide.forEach(function (x) { if (x === "vidrio" && flojo) return; h.classList.add("a-" + x); });
  document.write('<link rel="stylesheet" href="aspecto.css?v=7">');
  window.ZuumaAspecto = { mejoras: pide, vidrioApagado: pide.indexOf("vidrio") >= 0 && !!flojo };
  // Etiqueta para saber que se está viendo el aspecto de prueba y poder quitarlo
  document.addEventListener("DOMContentLoaded", function () {
    if (/[?&]captura=1/.test(location.search)) return;
    var d = document.createElement("div"); d.className = "aspecto-etiqueta";
    d.innerHTML = "<span>Aspecto de prueba</span><button type=\"button\">Quitar</button>";
    d.querySelector("button").onclick = function () { try { localStorage.removeItem("zuuma-aspecto"); } catch (e) {} location.replace(location.pathname + location.search.replace(/([?&])aspecto=[^&]*&?/, "$1").replace(/[?&]$/, "") + location.hash); };
    document.body.appendChild(d);
  });
})();
