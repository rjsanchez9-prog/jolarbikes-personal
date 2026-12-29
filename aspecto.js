/* Aspecto visual de Zuuma (seis mejoras). Encendido para todo el mundo desde el 29/12/2026, con el sí de José Mari.
   Este archivo pone las clases en <html>; los estilos están en aspecto.css, que sin esas clases no cambia nada.
   APAGARLO PARA TODOS: ENCENDIDO = false y subir el número de versión (?v=) en las páginas y la caché de sw.js.
   Apagarlo solo en un navegador: ?aspecto=no   Volver a encenderlo ahí: ?aspecto=nuevo
   Ver solo algunas, sin que se quede guardado: ?aspecto=tipo,luz  (tipo, rejilla, jerarquia, luz, vidrio, imagen)
   El vidrio no se enciende en equipos con poca memoria o pocos núcleos, ni si el sistema pide menos transparencias. */
(function () {
  var ENCENDIDO = true;
  var TODAS = ["tipo", "rejilla", "jerarquia", "luz", "vidrio", "imagen"], pide = TODAS, no = false, q = null;
  try { q = new URLSearchParams(location.search).get("aspecto"); } catch (e) {}
  try {
    if (q === "no") localStorage.setItem("zuuma-aspecto", "no"); else if (q === "nuevo") localStorage.removeItem("zuuma-aspecto");
    no = localStorage.getItem("zuuma-aspecto") === "no";
  } catch (e) { no = q === "no"; }
  if (q && q !== "no" && q !== "nuevo") { pide = q.split(",").filter(function (x) { return TODAS.indexOf(x) >= 0; }); no = false; }
  if (!ENCENDIDO || no || !pide.length) return;
  var flojo = (navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 2) || (navigator.deviceMemory && navigator.deviceMemory <= 2) ||
    (window.matchMedia && matchMedia("(prefers-reduced-transparency: reduce)").matches);
  var h = document.documentElement;
  h.classList.add("aspecto");
  pide.forEach(function (x) { if (x !== "vidrio" || !flojo) h.classList.add("a-" + x); });
})();
