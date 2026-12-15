/* Lectura automática de facturas y tickets.
 * 1) PDF con texto: se lee el texto directamente (pdf.js).
 * 2) Foto o PDF escaneado: reconocimiento óptico de caracteres (Tesseract.js).
 * 3) El texto se interpreta con reglas para el formato de facturas españolas y europeas.
 * Todo ocurre en el navegador de quien sube el documento: no se envía a ningún servicio externo.
 * El resultado rellena el formulario; una persona lo revisa antes de guardar. */
(function (root) {
  "use strict";

  var MESES = { enero: 1, febrero: 2, marzo: 3, abril: 4, mayo: 5, junio: 6, julio: 7, agosto: 8, septiembre: 9, setiembre: 9, octubre: 10, noviembre: 11, diciembre: 12 };
  var UE = "AT|BE|BG|CY|CZ|DE|DK|EE|EL|FI|FR|HR|HU|IE|IT|LT|LU|LV|MT|NL|PL|PT|RO|SE|SI|SK";
  // Librerías servidas desde la propia web (carpeta vendor/), con comprobación de integridad (SRI).
  // pdf.js 3.11.174 (Mozilla) y Tesseract.js 5.1.1. Si se actualizan, recalcular las huellas:
  //   openssl dgst -sha384 -binary archivo.js | openssl base64 -A
  var URL_PDFJS = "vendor/pdf.min.js";
  var SRI_PDFJS = "sha384-/1qUCSGwTur9vjf/z9lmu/eCUYbpOTgSjmpbMQZ1/CtX2v/WcAIKqRv+U1DUCG6e";
  var URL_PDFJS_WORKER = "vendor/pdf.worker.min.js";
  var URL_TESSERACT = "vendor/tesseract.min.js";
  var SRI_TESSERACT = "sha384-GJqSu7vueQ9qN0E9yLPb3Wtpd7OrgK8KmYzC8T1IysG1bcvxvIO4qtYR/D3A991F";

  // ---------- Utilidades ----------
  function r2(n) { return Math.round(n * 100) / 100; }
  function aNumero(s) {
    s = String(s).replace(/[€\s]/g, "");
    var coma = s.lastIndexOf(","), punto = s.lastIndexOf(".");
    if (coma >= 0 && punto >= 0) { return parseFloat(coma > punto ? s.replace(/\./g, "").replace(",", ".") : s.replace(/,/g, "")); }
    if (coma >= 0) return parseFloat(s.replace(/\./g, "").replace(",", "."));
    if (punto >= 0 && /^\d{1,3}(\.\d{3})+$/.test(s)) return parseFloat(s.replace(/\./g, ""));
    return parseFloat(s);
  }
  function reFechas() { return /\b(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{4}|\d{2})\b|\b(\d{4})-(\d{2})-(\d{2})\b|\b(\d{1,2})\s+de\s+(enero|febrero|marzo|abril|mayo|junio|julio|agosto|septiembre|setiembre|octubre|noviembre|diciembre)\s+(?:de\s+)?(\d{4})\b/gi; }
  function fechaDeMatch(m) {
    var d, mes, a;
    if (m[1]) { d = +m[1]; mes = +m[2]; a = +m[3]; if (a < 100) a += 2000; }
    else if (m[4]) { a = +m[4]; mes = +m[5]; d = +m[6]; }
    else { d = +m[7]; mes = MESES[m[8].toLowerCase()]; a = +m[9]; }
    if (!(d >= 1 && d <= 31 && mes >= 1 && mes <= 12 && a >= 2000 && a <= 2100)) return null;
    return a + "-" + (mes < 10 ? "0" : "") + mes + "-" + (d < 10 ? "0" : "") + d;
  }
  function importesDe(linea) {
    var t = linea.replace(reFechas(), " ").replace(/\d{1,2}(?:[.,]\d{1,2})?\s*%/g, " ");
    var m = t.match(/(?:\d{1,3}(?:\.\d{3})+,\d{2}|\d+,\d{2}|\d{1,3}(?:,\d{3})+\.\d{2}|\d+\.\d{2})(?!\d)/g) || [];
    return m.map(aNumero).filter(function (x) { return isFinite(x); });
  }
  function tasasDe(linea) {
    var m = linea.match(/\d{1,2}(?:[.,]\d{1,2})?\s*%/g) || [];
    return m.map(function (x) { return parseFloat(x.replace("%", "").replace(",", ".")); });
  }
  function cercano(a, b, tol) { return Math.abs(a - b) <= (tol || 0.03); }
  function normalizarNif(s) { return String(s || "").toUpperCase().replace(/[\s\-.]/g, "").replace(/^ES(?=[A-Z0-9]{9}$)/, ""); }

  // ---------- Interpretación del texto ----------
  function parsear(texto, opciones) {
    opciones = opciones || {};
    var propio = normalizarNif(opciones.nifPropio);
    var nombresPropios = (opciones.nombresPropios || ["jolar", "probikes"]).map(function (x) { return x.toLowerCase(); });
    var lineas = String(texto || "").replace(/ /g, " ").split(/\r?\n/).map(function (t) { return t.replace(/[ \t]+/g, " ").trim(); }).filter(Boolean).map(function (t) {
      return { texto: t, importes: importesDe(t), tasas: tasasDe(t) };
    });
    var plano = lineas.map(function (l) { return l.texto; }).join("\n");
    var res = { detectados: [], avisos: [] };
    function fijar(campo, valor) { res[campo] = valor; if (res.detectados.indexOf(campo) < 0) res.detectados.push(campo); }

    // NIF del proveedor (se descarta el de la propia empresa, que figura como cliente)
    var nifs = [], m, re = /\b(?:ES)?([ABCDEFGHJNPQRSUVW]\d{7}[0-9A-J]|\d{8}[A-Z]|[XYZ]\d{7}[A-Z])\b/gi;
    while ((m = re.exec(plano))) nifs.push({ nif: normalizarNif(m[1]), pos: m.index });
    nifs = nifs.filter(function (n) { return n.nif !== propio; });
    var reUe = new RegExp("\\b((?:" + UE + ")[A-Z0-9]{0,2}\\d{8,12}[A-Z0-9]{0,3})\\b", "g");
    var vatUe = null;
    while ((m = reUe.exec(plano))) { vatUe = { nif: m[1], pos: m.index }; break; }
    var nifProv = vatUe || nifs[0] || null;
    if (nifProv) fijar("nif", nifProv.nif);

    // Nombre del proveedor
    var sufijo = /\b(S\.?\s?L\.?\s?U?\.?|S\.?\s?A\.?|S\.?\s?C\.?|S\.?\s?L\.?\s?L\.?|S\.?\s?R\.?\s?L\.?|GMBH|B\.?V\.?|LTD|S\.?A\.?S\.?|C\.?B\.?|SOCIEDAD)\b/i;
    var etiqueta = /factura|fecha|cliente|n[ºo°]\s|cif|nif|tel[eé]fono|tel\.|www\.|@|calle|c\/|avda|avenida|direcci[oó]n|ticket|duplicado|original|p[aá]gina|iva|total|base|importe|concepto|descripci[oó]n|cantidad|vencimiento|forma de pago|iban/i;
    var ajeno = function (t) { var x = t.toLowerCase(); return nombresPropios.some(function (n) { return x.indexOf(n) >= 0; }); };
    var idxNif = -1;
    if (nifProv) { for (var i = 0; i < lineas.length; i++) { if (lineas[i].texto.toUpperCase().replace(/[\s\-.]/g, "").indexOf(nifProv.nif.replace(/[\s\-.]/g, "")) >= 0) { idxNif = i; break; } } }
    var nombre = "";
    var candidatas = [];
    if (idxNif >= 0) { for (var j = Math.max(0, idxNif - 3); j <= Math.min(lineas.length - 1, idxNif + 1); j++) candidatas.push(j); }
    for (var k = 0; k < Math.min(10, lineas.length); k++) if (candidatas.indexOf(k) < 0) candidatas.push(k);
    for (var c = 0; c < candidatas.length && !nombre; c++) {
      var t = lineas[candidatas[c]].texto;
      if (ajeno(t) || !/[A-Za-zÁÉÍÓÚÑáéíóúñ]{3}/.test(t)) continue;
      if (sufijo.test(t) && !/^(factura|cliente)/i.test(t)) nombre = t;
    }
    for (var c2 = 0; c2 < candidatas.length && !nombre; c2++) {
      var t2 = lineas[candidatas[c2]].texto;
      if (ajeno(t2) || etiqueta.test(t2) || !/[A-Za-zÁÉÍÓÚÑáéíóúñ]{3}/.test(t2) || t2.length > 60) continue;
      nombre = t2;
    }
    nombre = nombre.replace(/\s*(?:C\.?I\.?F\.?|N\.?I\.?F\.?|VAT)[\s:.\-]*[A-Z0-9\- .]+$/i, "").replace(/[|:;,\-\s]+$/, "").replace(/^[|:;,\-\s]+/, "");
    if (nombre) fijar("proveedor", nombre.slice(0, 100));

    // Fecha
    var fechas = [];
    lineas.forEach(function (l, i) {
      var r = reFechas(), mm;
      while ((mm = r.exec(l.texto))) { var f = fechaDeMatch(mm); if (f) fechas.push({ f: f, i: i, etiqueta: /fecha|date|datum/i.test(l.texto), venc: /vencim|venc\.|due|pago|valor/i.test(l.texto) && !/fecha de (factura|emisi[oó]n)/i.test(l.texto) }); }
    });
    var fe = fechas.filter(function (x) { return x.etiqueta && !x.venc; })[0] || fechas.filter(function (x) { return !x.venc; })[0] || fechas[0];
    if (fe) fijar("fecha", fe.f);

    // Número de factura
    var numero = "";
    var conEtiqueta = /(?:n[úu]mero\s+de\s+factura|n[ºo°]\.?\s*(?:de\s*)?factura|factura\s*(?:simplificada\s*)?(?:n[ºo°]?\.?|num(?:ero)?\.?|number|#)?|invoice\s*(?:no\.?|number|#|nr\.?)?|fra\.?\s*(?:n[ºo°]\.?)?|ticket\s*(?:n[ºo°]\.?)?|albar[aá]n\s*(?:n[ºo°]\.?)?|rechnung(?:s)?[\s-]*(?:nr\.?|nummer)?)\s*[:#\-]?\s*([A-Z0-9][A-Z0-9\/\-._]{1,24})/gi;
    var sinEtiqueta = /(?:n[ºo°]\.?|num(?:ero)?\.?|n[úu]mero)\s*[:#\-]?\s*([A-Z0-9][A-Z0-9\/\-._]{1,24})/gi;
    function buscarNumero(rx) {
      for (var i3 = 0; i3 < lineas.length; i3++) {
        if (/total|importe|vencim/i.test(lineas[i3].texto)) continue;
        var rr = new RegExp(rx.source, "gi"), mm2;
        while ((mm2 = rr.exec(lineas[i3].texto))) {
          var tok = mm2[1].replace(/[.\-_\/]+$/, "");
          if (!/\d/.test(tok) || /^\d{1,2}[\/\-.]\d{1,2}[\/\-.]\d{2,4}$/.test(tok) || (/^[0-9]{8}[A-Z]$/.test(tok) || /^[A-Z]\d{8}$/.test(tok))) continue;
          return tok;
        }
      }
      return "";
    }
    numero = buscarNumero(conEtiqueta) || buscarNumero(sinEtiqueta);
    if (numero) fijar("numFactura", numero);

    // Retención
    var pctRet = 0, impRet = 0;
    lineas.forEach(function (l) {
      if (/retenci[oó]n|irpf|withholding/i.test(l.texto)) {
        var p = l.tasas.filter(function (x) { return x >= 1 && x <= 25; })[0];
        if (p && !pctRet) { pctRet = p; if (l.importes.length) impRet = l.importes[l.importes.length - 1]; }
      }
    });

    // Total
    var candidatosTotal = [];
    lineas.forEach(function (l, i) {
      if (!/total|a pagar|importe a|amount due|gesamt|summe/i.test(l.texto)) return;
      if (/base|imponible|sin iva|subtotal|bruto|descuento|dto\.|cuota|retenci|irpf|total\s+(?:l[ií]nea|art[ií]culos|uds)/i.test(l.texto)) return;
      var imps = l.importes.length ? l.importes : (lineas[i + 1] ? lineas[i + 1].importes : []);
      var prio = /total\s*(?:factura|a pagar|general|eur|€)|importe\s*total|a pagar|amount due|gesamt/i.test(l.texto) ? 2 : 1;
      imps.forEach(function (a) { candidatosTotal.push({ a: a, prio: prio }); });
    });
    var total = 0;
    if (candidatosTotal.length) {
      var maxPrio = Math.max.apply(null, candidatosTotal.map(function (x) { return x.prio; }));
      total = Math.max.apply(null, candidatosTotal.filter(function (x) { return x.prio === maxPrio; }).map(function (x) { return x.a; }));
    } else {
      var todos = []; lineas.forEach(function (l) { todos = todos.concat(l.importes); });
      if (todos.length) { total = Math.max.apply(null, todos); res.avisos.push("No se encontró la línea de total: se ha tomado el importe mayor del documento."); }
    }

    // Desglose de IVA
    var todosImportes = []; lineas.forEach(function (l) { todosImportes = todosImportes.concat(l.importes); });
    var unicos = todosImportes.filter(function (v, i, a) { return a.indexOf(v) === i; });
    var desglose = {};
    lineas.forEach(function (l) {
      if (/retenci[oó]n|irpf/i.test(l.texto)) return;
      [21, 10, 4].forEach(function (tasa) {
        if (l.tasas.indexOf(tasa) < 0 || l.importes.length < 2) return;
        for (var a = 0; a < l.importes.length; a++) for (var b = 0; b < l.importes.length; b++) {
          if (a !== b && cercano(l.importes[b], l.importes[a] * tasa / 100, 0.03) && l.importes[a] > 0) { if (!desglose[tasa]) desglose[tasa] = { base: l.importes[a], cuota: l.importes[b] }; }
        }
      });
    });
    function sumaDesglose(d) { var s = 0; Object.keys(d).forEach(function (k) { s += d[k].base + d[k].cuota; }); return s; }
    var factorRet = function (base) { return pctRet ? base * pctRet / 100 : 0; };
    var ok = false;
    if (Object.keys(desglose).length) {
      var baseTot = 0; Object.keys(desglose).forEach(function (k) { baseTot += desglose[k].base; });
      if (!total || cercano(sumaDesglose(desglose) - factorRet(baseTot), total, 0.05)) { ok = true; if (!total) total = r2(sumaDesglose(desglose) - factorRet(baseTot)); }
    }
    if (!ok && total) {
      desglose = {};
      var tasasTexto = []; lineas.forEach(function (l) { l.tasas.forEach(function (t) { if ([21, 10, 4].indexOf(t) >= 0 && tasasTexto.indexOf(t) < 0) tasasTexto.push(t); }); });
      var orden = tasasTexto.concat([21, 10, 4].filter(function (t) { return tasasTexto.indexOf(t) < 0; }));
      // una sola tasa
      for (var o = 0; o < orden.length && !ok; o++) {
        var tasa = orden[o];
        for (var u = 0; u < unicos.length && !ok; u++) {
          var base = unicos[u];
          if (cercano(base * (1 + tasa / 100) - factorRet(base), total, 0.03)) {
            var cuota = unicos.filter(function (x) { return cercano(x, base * tasa / 100, 0.03); })[0];
            if (cuota !== undefined) { desglose[tasa] = { base: base, cuota: cuota }; ok = true; }
          }
        }
      }
      // dos tasas
      for (var o1 = 0; o1 < orden.length && !ok; o1++) for (var o2 = o1 + 1; o2 < orden.length && !ok; o2++) {
        for (var x1 = 0; x1 < unicos.length && !ok; x1++) for (var x2 = 0; x2 < unicos.length && !ok; x2++) {
          var b1 = unicos[x1], b2 = unicos[x2], t1 = orden[o1], t2 = orden[o2];
          if (b1 === b2 || b1 <= 0 || b2 <= 0) continue;
          if (cercano(b1 * (1 + t1 / 100) + b2 * (1 + t2 / 100) - factorRet(b1 + b2), total, 0.03)) {
            var c1 = unicos.filter(function (x) { return cercano(x, b1 * t1 / 100, 0.03); })[0], c2 = unicos.filter(function (x) { return cercano(x, b2 * t2 / 100, 0.03); })[0];
            if (c1 !== undefined && c2 !== undefined) { desglose[t1] = { base: b1, cuota: c1 }; desglose[t2] = { base: b2, cuota: c2 }; ok = true; }
          }
        }
      }
      // sin IVA (exenta o inversión del sujeto pasivo)
      if (!ok) {
        var sinIva = unicos.filter(function (x) { return cercano(x - factorRet(x), total, 0.03); })[0];
        if (sinIva !== undefined && (vatUe || /inversi[oó]n del sujeto pasivo|reverse charge|exent|intracomunitari|steuerfrei|0\s?%/i.test(plano))) { res.baseExenta = sinIva; fijar("baseExenta", sinIva); ok = true; }
      }
    }
    Object.keys(desglose).forEach(function (t) { fijar("base" + t, desglose[t].base); fijar("cuota" + t, desglose[t].cuota); });
    if (total) fijar("total", total);
    if (total && !ok) res.avisos.push("No se pudo separar la base y el IVA: se ha puesto solo el total (se asume IVA del 21 %). Revísalo.");

    // Tipo de operación
    var tipo = "NACIONAL";
    var esUe = vatUe && !/^ES/.test(vatUe.nif);
    if (pctRet) tipo = /alquiler|arrendamiento|inmueble|local comercial|nave/i.test(plano) ? "ALQUILER" : "PROFESIONAL";
    else if (esUe || (!Object.keys(desglose).length && /inversi[oó]n del sujeto pasivo|reverse charge|intracomunitari|intra-?community|steuerfrei/i.test(plano))) tipo = "INTRACOMUNITARIA";
    fijar("tipo", tipo);
    if (pctRet) fijar("porcRetencion", pctRet);
    if (tipo === "INTRACOMUNITARIA" && total && !res.baseExenta && !Object.keys(desglose).length) fijar("baseExenta", total);

    // Categoría sugerida por palabras clave
    var cat = categoriaSugerida(plano + " " + nombre, tipo);
    if (cat) fijar("categoria", cat);

    // Comprobaciones finales
    if (!res.nif) res.avisos.push("No se encontró el NIF del proveedor.");
    if (!res.fecha) res.avisos.push("No se encontró la fecha.");
    res.texto = plano;
    return res;
  }

  function categoriaSugerida(t, tipo) {
    if (tipo === "ALQUILER") return "Alquiler del local";
    if (tipo === "PROFESIONAL") return "Gestoría y profesionales";
    var reglas = [
      [/gasolina|gas[oó]leo|carburante|repsol|cepsa|galp|shell|\bbp\b|estaci[oó]n de servicio/i, "Vehículo y combustible"],
      [/endesa|iberdrola|naturgy|electricidad|suministro de agua|aguas de|gas natural|consumo el[eé]ctrico/i, "Suministros (luz, agua, gas)"],
      [/movistar|vodafone|orange|yoigo|telef[oó]nica|fibra|internet|telecom/i, "Telefonía e internet"],
      [/seguro|mapfre|axa|mutua|p[oó]liza|allianz|generali/i, "Seguros"],
      [/asesor|gestor[ií]a|abogad|notar[ií]a|procurador|auditor/i, "Gestoría y profesionales"],
      [/publicidad|google ads|facebook ads|meta platforms|marketing|imprenta|rotulaci[oó]n/i, "Publicidad y marketing"],
      [/correos|\bmrw\b|seur|\bups\b|\bdhl\b|\bgls\b|nacex|transporte|env[ií]o|mensajer[ií]a|\btipsa\b/i, "Transporte y envíos"],
      [/papeler[ií]a|material de oficina|toner|cartucho|bol[ií]grafo/i, "Material de oficina"],
      [/software|licencia|suscripci[oó]n|cuota mensual|hosting|dominio|saas/i, "Software y cuotas"],
      [/comisi[oó]n bancaria|bbva|santander|caixabank|sabadell|tpv/i, "Comisiones bancarias"],
      [/reparaci[oó]n|mantenimiento|limpieza|fontaner|electricista/i, "Mantenimiento y reparaciones"],
      [/curso|formaci[oó]n|seminario/i, "Formación"],
      [/shimano|scott|cannondale|specialized|trek|orbea|bicicleta|\bbici|cuadro|rueda|neum[aá]tico|cubierta|c[aá]mara|pedal|sill[ií]n|manillar|casco|recambio|componente|sram|fox|rockshox|continental|schwalbe|maxxis/i, "Compra de mercancía".replace("ía", "ía")]
    ];
    for (var i = 0; i < reglas.length; i++) if (reglas[i][0].test(t)) return reglas[i][1];
    return "";
  }

  // ---------- Carga de librerías y lectura del archivo ----------
  var cargadas = {};
  function cargarScript(url, integridad) {
    if (cargadas[url]) return cargadas[url];
    cargadas[url] = new Promise(function (ok, ko) {
      var s = document.createElement("script"); s.src = url; s.onload = ok;
      if (integridad) { s.integrity = integridad; s.crossOrigin = "anonymous"; } s.onerror = function () { delete cargadas[url]; ko(new Error("No se pudo cargar el lector de documentos. Comprueba la conexión.")); };
      document.head.appendChild(s);
    });
    return cargadas[url];
  }
  function dataUrlABytes(dataUrl) {
    var b64 = String(dataUrl).split(",")[1] || "", bin = atob(b64), out = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }
  async function textoDePdf(bytes, onProgreso) {
    await cargarScript(URL_PDFJS, SRI_PDFJS);
    root.pdfjsLib.GlobalWorkerOptions.workerSrc = URL_PDFJS_WORKER;
    var pdf = await root.pdfjsLib.getDocument({ data: bytes }).promise;
    var lineas = [];
    var paginas = Math.min(pdf.numPages, 4);
    for (var p = 1; p <= paginas; p++) {
      var page = await pdf.getPage(p);
      var contenido = await page.getTextContent();
      var filas = {};
      contenido.items.forEach(function (it) {
        if (!it.str || !it.str.trim()) return;
        var y = Math.round(it.transform[5] / 3) * 3;
        (filas[y] = filas[y] || []).push({ x: it.transform[4], t: it.str });
      });
      Object.keys(filas).map(Number).sort(function (a, b) { return b - a; }).forEach(function (y) {
        lineas.push(filas[y].sort(function (a, b) { return a.x - b.x; }).map(function (i) { return i.t; }).join("  "));
      });
    }
    return { texto: lineas.join("\n"), pdf: pdf };
  }
  async function ocr(imagen, onProgreso) {
    await cargarScript(URL_TESSERACT, SRI_TESSERACT);
    var r = await root.Tesseract.recognize(imagen, "spa", { logger: function (m) { if (m.status === "recognizing text" && onProgreso) onProgreso("Reconociendo texto " + Math.round(m.progress * 100) + " %"); else if (onProgreso && /loading/.test(m.status)) onProgreso("Preparando el lector (la primera vez tarda un poco)"); } });
    return r.data.text;
  }
  /** opciones: { dataUrl, tipo, nifPropio, onProgreso } */
  async function leer(opciones) {
    var progreso = opciones.onProgreso || function () {};
    var texto = "", metodo = "";
    if (/pdf/i.test(opciones.tipo)) {
      progreso("Leyendo el PDF");
      var r = await textoDePdf(dataUrlABytes(opciones.dataUrl), progreso);
      texto = r.texto; metodo = "pdf";
      if (texto.replace(/\s/g, "").length < 60) {
        progreso("PDF escaneado: preparando reconocimiento de texto");
        var page = await r.pdf.getPage(1);
        var vp = page.getViewport({ scale: 2.2 });
        var canvas = document.createElement("canvas"); canvas.width = vp.width; canvas.height = vp.height;
        await page.render({ canvasContext: canvas.getContext("2d"), viewport: vp }).promise;
        texto = await ocr(canvas.toDataURL("image/png"), progreso); metodo = "ocr";
      }
    } else {
      texto = await ocr(opciones.dataUrl, progreso); metodo = "ocr";
    }
    var res = parsear(texto, opciones);
    res.metodo = metodo;
    return res;
  }

  root.Extraccion = { leer: leer, parsear: parsear, aNumero: aNumero };
})(typeof window !== "undefined" ? window : this);
