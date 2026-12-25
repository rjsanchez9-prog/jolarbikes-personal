/* Entiende una frase escrita deprisa: «Paco el Rubio pinchazo trasera 15», «Manolo debe 45 de cubiertas».
   Nunca elige entre dos clientes que encajan igual: los devuelve como candidatos. */
(function () {
  "use strict";
  const R = window.TiendaReglas;
  const OFICIO = "pinchazo|pinchada|revision|frenos?|cambio|cadena|cubiertas?|rueda|ruedas|trasera|delantera|sangrar|sangrado|purgar|horquilla|radios?|centrar|puesta a punto|limpieza|montar|montaje|reparar|reparacion|taller|pastillas|ruido|direccion|eje|pedalier|amortiguador|transmision|cassette|desviador|tubeless|liquido|bujes?|arreglar|mirar";
  // Trabajos en los que el número de detrás es el precio. En las piezas puede ser la medida o el modelo.
  const SERVICIO = "pinchazo|pinchada|revision|puesta a punto|limpieza|centrar|sangrar|sangrado|purgar|frenos|montaje|reparacion|arreglar";
  const re = s => new RegExp("(?:^|\\s)(?:" + s + ")(?=$|[\\s,.;:])");
  const TIPO = [
    [re("cita"), "TALLER", "CITA"],
    [/^(?:llamar|avisar|preguntar|mandar|enviar|comprar|recordar|mirar si|hablar)\s/, "TAREA", ""],
    [re("debe|debia|deja a deber|a deber|sin pagar|impagado|fiado"), "VENTA", "ENTREGADA"],
    [re("a favor|a su favor|vale de"), "A_FAVOR", ""],
    [re("garantia"), "GARANTIA", ""],
    [re("presupuesto|presu|ppto"), "PRESUPUESTO", ""],
    [re("pedir|pedirle|encargar|encargo|encargado|pedido"), "PEDIDO", ""],
    [re("reserva|reservada|reservado|senal|reyes|papa noel"), "VENTA", "RESERVADA"],
    [re(OFICIO), "TALLER", ""]
  ];
  const COMUN = "cita|debe|deja|a|por|que|para|de|del|la|el|los|las|y|al|le|se|presupuesto|presu|pedir|pedido|encargar|encargo|reserva|garantia|taller|llamar|avisar|preguntar|mandar|enviar|comprar|recordar|tarea|tiene|con|quiere|recoger|bici|bicicleta|cambiar|ajustar|poner|scott|syncros|cube|spark|scale|addict|aspect|contessa|foil";
  // Lo que se vende: si la frase empieza por esto, lo que sigue no es una persona.
  const COSAS = "cascos?|zapatillas|gafas|guantes|culottes?|maillots?|luz|luces|candados?|sillin|sillines|pedales|bomba|bombin|bidon|bidones|portabidon|rodillo|llantas?|manillar|potencia|tija|ciclocomputador|pulsometro|garmin|bolsas?|mochila|camaras?|neumaticos?|punos|chaqueta|chaleco|calcetines|casete|platos?|bielas?|freno|bicis?|cuadro|aceite|lubricante|sensor|soporte|timbre|ropa|sillas?|portabicis|portaequipajes|electrica|grupo";
  const DIAS = ["domingo", "lunes", "martes", "miercoles", "jueves", "viernes", "sabado"];
  const plano = s => String(s).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  const claves = c => [c.n, c.ap].map(R.normal).filter(Boolean);

  function buscar(clientes, q, max) {
    const n = R.normal(q), d = R.telefono(q), pal = n.split(" ").filter(Boolean); if (!n) return [];
    return clientes.map(c => {
      const k = claves(c), todo = k.join(" "), tels = [c.tel, c.tel2].map(R.telefono);
      if (d.length >= 3 && /^[\d\s+.-]+$/.test(q)) return [tels.some(t => t.includes(d)) ? 5 : 0, c];
      if (n.includes("@")) return [R.normal(c.mail).includes(n) ? 5 : 0, c];
      if (/^[xyz]?\d{7,8}-?[a-z]$/.test(n)) return [c.dni === R.documento(q) ? 9 : 0, c];
      if (k.includes(n)) return [9, c];
      if (k.some(x => x.startsWith(n))) return [7, c];
      return [pal.every(p => todo.split(" ").some(w => w.startsWith(p))) ? 5 : pal.every(p => todo.includes(p)) ? 2 : 0, c];
    }).filter(x => x[0]).sort((a, b) => b[0] - a[0] || String(b[1].act || b[1].creado).localeCompare(String(a[1].act || a[1].creado))).slice(0, max || 8).map(x => x[1]);
  }

  function leer(frase, clientes, equipo, hoy) {
    const r = { texto: String(frase).trim().replace(/\s+/g, " "), tipo: "TAREA", estado: "", cliente: "", candidatos: [], nuevo: "", importe: 0, tel: "", fecha: "", hora: "", resp: "" };
    let m, s = r.texto;
    const quita = x => { const i = plano(s).indexOf(plano(x)); if (i >= 0) s = (s.slice(0, i) + " " + s.slice(i + x.length)).replace(/\s+/g, " ").trim(); };
    const p = () => " " + plano(s) + " ";

    if (m = s.match(/(?:\+34[\s.-]?|0034[\s.-]?)?\b([6-9](?:[\s.-]?\d){8})\b(?![.,]?\d)/)) { r.tel = R.telefono(m[1]); quita(m[0]); }
    if (m = p().match(/\s(?:a las |a la )(\d{1,2})(?:[:.h](\d{2}))?(?=\s)|\s(\d{1,2}):(\d{2})(?=\s)/)) { const h = +(m[1] || m[3]), mi = +(m[2] || m[4] || 0); if (h < 24 && mi < 60) { r.hora = String(h < 8 && m[1] && !m[2] ? h + 12 : h).padStart(2, "0") + ":" + String(mi).padStart(2, "0"); quita(m[0].trim()); } }
    if ((m = p().match(/\s(?:para\s+|el\s+|este\s+)*(pasado manana|hoy|lunes|martes|miercoles|jueves|viernes|sabado|domingo|manana)(?=[\s,.])/)) && !(m[1] === "manana" && /\s(?:por|de) la$/.test(p().slice(0, m.index)))) {
      const d = m[1], i = DIAS.indexOf(d), wd = new Date(hoy + "T12:00:00").getDay();
      r.fecha = d === "hoy" ? hoy : R.sumar(hoy, d === "manana" ? 1 : d === "pasado manana" ? 2 : ((i - wd + 7) % 7) || 7); quita(m[0].trim());
    } else if (m = p().match(/\s(?:para\s+)?(?:el\s+)?(\d{1,2})\/(\d{1,2})(?=\s)/)) {
      let y = +hoy.slice(0, 4); const f = a => a + "-" + String(+m[2]).padStart(2, "0") + "-" + String(+m[1]).padStart(2, "0"), d = new Date(f(y) + "T12:00:00");
      if (!isNaN(d) && d.getDate() === +m[1]) { r.fecha = f(y) < hoy ? f(y + 1) : f(y); quita(m[0].trim()); }
    }
    for (const [x, t, e] of TIPO) if (x.test(plano(s))) { r.tipo = t; r.estado = e; break; }
    const cifra = "(\\d{1,3}(?:\\.\\d{3})+|\\d{1,6})(?:[,.](\\d{1,2}))?";
    const una = (p().match(/\d+(?:[.,]\d+)*/g) || []).length === 1, directo = "\\s(?:debe|a deber|por|son|cobrar|vale de|presupuesto de|a favor)\\s";
    m = p().match(new RegExp("\\s" + cifra + "\\s*(?:€|euros?|eur)(?=[\\s,.])")) ||
      p().match(new RegExp(directo + cifra + "(?=\\s+(?:de|por)\\s)")) ||
      (una ? p().match(new RegExp(directo + cifra + "\\s*$")) || p().match(new RegExp(directo + "(\\d{2,}|\\d{1,3}(?:\\.\\d{3})+)(?:[,.](\\d{1,2}))?(?=[\\s,])")) : null) ||
      (una && r.tipo === "TALLER" ? p().match(new RegExp("\\s(?:" + SERVICIO + ")(?:\\s(?:trasera|delantera|general|completa))*\\s" + cifra + "\\s*$")) : null);
    if (m) { r.importe = +m[1].replace(/\./g, "") * 100 + (m[2] ? +(m[2] + "0").slice(0, 2) : 0); const t = m[0].trim(); quita(/^\d/.test(t) ? t : t.slice(t.search(/\d/))); }
    // Un número suelto al final puede ser el precio o el modelo de la bici: se pregunta, no se da por hecho.
    else if (r.tipo !== "TAREA" && (m = p().match(/\s(\d{1,5})(?:[,.](\d{1,2}))?\s*$/)) && !/\s(talla|t|x)\s\S+\s*$/.test(p())) r.quiza = +m[1] * 100 + (m[2] ? +(m[2] + "0").slice(0, 2) : 0);
    if (r.tipo === "PRESUPUESTO") r.estado = r.importe ? "ENVIADO" : "POR_HACER";
    (equipo || []).some(e => { const k = R.normal(e).split(" ")[0]; if (m = p().match(new RegExp("\\s(?:que lo haga|se encarga|lo lleva|para que)\\s" + k + "(?=\\s)"))) { r.resp = e; quita(m[0].trim()); return true; } });

    const n = p(); let mejor = 0, l = [];
    if (r.tel) l = clientes.filter(c => [c.tel, c.tel2].some(t => t && R.telefono(t) === r.tel));
    if (!l.length) clientes.forEach(c => claves(c).forEach(k => {
      if (k.length < 3 || !n.includes(" " + k + " ") || k.length < mejor || (!k.includes(" ") && k.length < 4 && !n.startsWith(" " + k + " "))) return;
      if (k.length > mejor) { mejor = k.length; l = []; }
      if (!l.includes(c)) l.push(c);
    }));
    // Un nombre de pila suelto encaja con medio fichero: se enseñan los que hay, sin elegir.
    const corte = plano(s).replace(/^(?:cita|llamar|avisar|preguntar|mandar|enviar|recordar|presupuesto|pedir|encargar|reserva|garantia|taller)\s+(?:(?:a|para|de|con)\s+)?/, "");
    const ini = s.slice(s.length - corte.length), pal = [];
    for (const w of ini.split(" ")) { if (!w || /\d/.test(w) || re(OFICIO + "|cita|debe|deja|a|por|que|para|presupuesto|pedir|pedido|encargo|garantia|reserva|tiene|con|quiere|recoger|bici|bicicleta|cambiar|ajustar|poner|comprar|scott|syncros|cube|spark|scale|addict|aspect|contessa|foil").test(plano(w))) break; pal.push(w.replace(/[,.;:]$/, "")); if (/[,;:]$/.test(w) || pal.length === 4) break; }
    // «Jose Luis» no es Luis: si al lado de lo que encaja hay otro nombre, se pregunta.
    const nombres = new Set(); if (l.length === 1 && mejor) clientes.forEach(c => claves(c).forEach(k => k.split(" ").forEach(w => { if (w.length > 2) nombres.add(w); })));
    const pegado = l.length === 1 && mejor > 0 && (() => {
      const k = claves(l[0]).find(x => x.length === mejor && n.includes(" " + x + " ")), i = n.indexOf(" " + k + " "), orig = " " + s + " ";
      const an = n.slice(0, i).trim().split(" ").pop(), de = n.slice(i + k.length + 2).trim().split(" ")[0], may = w => new RegExp("(^|\\s)[A-ZÁÉÍÓÚÑ]").test(orig.slice(n.indexOf(" " + w + " "), n.indexOf(" " + w + " ") + 2));
      const otro = w => w && !/\d/.test(w) && !re(OFICIO + "|" + COMUN).test(w.replace(/[,.;:]$/, "")) && (nombres.has(w.replace(/[,.;:]$/, "")) || may(w));
      if (/^[a-z]+ (?:[a-z]+ )?(?:debe|a deber|cita|tiene|quiere)\b/.test(n.slice(i + k.length + 2)) && !re(OFICIO + "|" + COMUN).test(de)) return true;
      return otro(an) || (!/[,;:]$/.test(k) && otro(de));
    })();
    let nom = pal.join(" ").replace(/\s(?:de|del|la|el|y)$/i, "");
    // «pedir casco para Marta»: la persona va al final, y lo de delante es el producto.
    // Solo cuenta si es alguien del fichero, va en mayúscula o trae teléfono. Y nunca se da de alta sola: «para Shimano XT» tampoco es nadie.
    const mCola = !l.length && s.match(/\spara\s+([^\s\d,.;]+(?:\s+[^\s\d,.;]+){0,3})\s*$/i), cola = mCola ? mCola[1].split(/\s(?:y|que|con|por|para|a)\s/i)[0].trim() : "";
    const deCola = cola ? buscar(clientes, cola, 6).filter(c => { const w = claves(c).join(" ").split(" "); return R.normal(cola).split(" ").every(p => w.some(x => x.startsWith(p))); }) : [];
    const mayus = /^(?:(?:de|del|la|el|los|las)\s+)*[A-ZÁÉÍÓÚÑ]/.test(cola), pri = plano(r.texto).split(/[\s,.;:]/)[0];
    // «Pedro Ruiz cubiertas para Cube» o «Marta 612… pedir casco para Hugo»: la persona es la que va delante.
    const delante = !re(OFICIO + "|" + COMUN + "|" + COSAS).test(pri) && (/^[A-ZÁÉÍÓÚÑ][^\s\d]+\s+(?:(?:de|del|la|el)\s+){0,2}[A-ZÁÉÍÓÚÑ]/.test(r.texto) || /^[A-ZÁÉÍÓÚÑ][^\s\d]+[\s,]+(?:\+34|0034|[6-9]\d)/.test(r.texto));
    // «para la Señora Ruiz» o «para Luz Martín» sí son personas; «para montar» o «para bici de niño», no.
    const colaP = plano(cola).split(" ").filter((w, i, a) => !/^(?:de|del|la|el|los|las)$/.test(w) || a.slice(0, i).some(x => !/^(?:de|del|la|el|los|las)$/.test(x)))[0] || "", persona = !re(OFICIO + "|" + COMUN + "|" + COSAS).test(colaP) || (/^luz$/.test(colaP) && /\s[A-ZÁÉÍÓÚÑ]/.test(cola));
    if (cola && !delante && persona && (deCola.length || mayus || r.tel)) { nom = cola; r.cola = true; }
    else if (cola && (r.tipo === "PEDIDO" || !/^[A-ZÁÉÍÓÚÑ]/.test(ini)) && plano(ini).startsWith(plano(nom) + " para ")) nom = "";
    if (l.length === 1 && !pegado && (mejor === 0 || claves(l[0]).some(k => k.length === mejor && (k.includes(" ") || k === R.normal(l[0].ap) || !clientes.some(c => c !== l[0] && claves(c).some(x => x.startsWith(k + " "))))))) r.cliente = l[0].id;
    else if (l.length) r.candidatos = l.concat(buscar(clientes, nom, 6)).filter((c, i, a) => a.indexOf(c) === i).slice(0, 6);
    else if (nom.length > 2) {
      r.candidatos = r.cola ? deCola : buscar(clientes, nom, 6);
      // Nombre y apellido que solo encajan con una persona: se da por ella (se ve en la pastilla y se quita con un toque).
      if (/\s/.test(nom) && r.candidatos.length === 1 && (!r.cola || R.normal(nom).split(" ").filter(w => !/^(?:el|la|los|las|de|del)$/.test(w)).length > 1 || claves(r.candidatos[0]).includes(R.normal(nom)))) { r.cliente = r.candidatos[0].id; r.candidatos = []; }
      else if (/^[A-ZÁÉÍÓÚÑ]/.test(ini) || r.cola || r.tel || /\s/.test(nom)) r.nuevo = nom;
    }
    if (!r.cliente && r.candidatos.length && nom.length > 2) r.nuevo = nom;
    r.cliNuevo = !!r.nuevo && !r.candidatos.length && r.tipo !== "TAREA" && (r.cola ? !!r.tel && mayus : !!r.tel || (/\s/.test(r.nuevo) && /^[A-ZÁÉÍÓÚÑ]/.test(r.nuevo)));
    r.nombre = r.cliente && l.length || !r.cliente && !r.candidatos.length && !r.nuevo ? "" : nom; // si no se ha tomado por nadie, se queda en el texto
    r.texto = s || r.texto;
    return r;
  }
  /** El texto sin lo que ya sale aparte: el nombre del cliente y la palabra que dice qué es. */
  function texto(r, cliente) {
    let t = r.texto; if (r.quiza && r.importe === r.quiza) t = t.replace(/\s\d+([,.]\d+)?\s*$/, ""); const fuera = r.cola && !cliente ? [] : (cliente ? [cliente.n, cliente.ap] : []).concat(r.nombre || "", r.nuevo || "").filter(Boolean).sort((a, b) => b.length - a.length);
    if (r.tipo !== "TAREA") for (const n of fuera) { const i = (" " + plano(t) + " ").indexOf(" " + plano(n) + " "); if (i >= 0) { t = (t.slice(0, i) + " " + t.slice(i + n.length)).trim(); break; } }
    if (r.tipo !== "TAREA") {
      t = t.replace(/^[\s,.;:-]+/, "").replace(/^(cita|presupuesto|presu|ppto|reserva|encargo|pedido|pedir|encargar|debe|deja a deber|a favor|taller)(?=\s|$)[\s,:]*/i, "").replace(/^(de|para|por|con|a)(?=\s|$)\s*/i, "").replace(/[\s,]+(de|para|por|con|a|y|en)$/i, "").replace(/\sde\s+(?=(?:para|por|con)\s)/gi, " ").replace(/\s{2,}/g, " ").trim();
    }
    t = t || (r.tipo === "VENTA" && r.estado === "ENTREGADA" ? "Cuenta pendiente" : window.TiendaReglas.TIPOS[r.tipo].nombre);
    return t.charAt(0).toUpperCase() + t.slice(1);
  }
  window.TiendaLector = { leer, buscar, texto };
})();
