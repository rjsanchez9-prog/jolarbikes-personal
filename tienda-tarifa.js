/* Tarifa de mano de obra de serie: la media de los talleres españoles que publican la suya (consultados el 25/12/2026), con IVA y sin piezas.
   p, precio en céntimos; m, minutos; t, de cuántos talleres sale; v, lo mismo según el tipo de bici. La tienda cambia lo que quiera en Ajustes. */
window.TiendaTarifa = (function () {
  "use strict";
  const GRUPOS = [["revisiones", "Revisiones y puesta a punto"], ["ruedas", "Ruedas y neumáticos"], ["frenos", "Frenos"], ["transmision", "Transmisión y cambio"], ["direccion", "Dirección, manillar y sillín"], ["suspension", "Suspensión y basculante"], ["electrica", "Bici eléctrica"], ["otros", "Limpieza, montaje y otros"]];
  const TODO = [
    {"id": "rev-basica", "g": "revisiones", "n": "Revisión básica", "p": 3600, "m": 60, "t": 31, "inc": "Ajuste de cambios y frenos, engrase de la transmisión, reapriete de tornillos, presión de ruedas y repaso del desgaste.", "v": {"carretera": [3600, 60, 3], "rigida": [3600, 60, 3], "elec": [4400, 75, 6], "infantil": [2200, 45, 4]}},
    {"id": "rev-media", "g": "revisiones", "n": "Revisión media", "p": 5500, "m": 90, "t": 18, "inc": "La básica, más limpieza, centrado de ruedas, holguras y engrase de tija y potencia.", "v": {"elec": [7800, 135, 4]}},
    {"id": "rev-completa", "g": "revisiones", "n": "Revisión completa", "p": 9000, "m": 120, "t": 28, "inc": "La media, más desmontar, limpiar y engrasar la dirección, el pedalier y los bujes.", "v": {"carretera": [6800, 90, 4], "rigida": [7600, 105, 4], "doble": [8800, 120, 2], "elec": [11000, 150, 6]}},
    {"id": "rep-completa", "g": "revisiones", "n": "Reparación completa", "p": 15100, "m": 285, "t": 17, "inc": "Se desmonta la bici entera: todo lo de la completa, purgado de frenos, cables y rodamientos. En doble suspensión, también el basculante. En eléctrica, también el diagnóstico. Piezas aparte.", "v": {"carretera": [11800, 225, 4], "rigida": [14900, 285, 5], "doble": [16800, 315, 8], "elec": [15500, 300, 7]}},
    {"id": "reapriete", "g": "revisiones", "n": "Reapriete de tornillería", "p": 1200, "m": 15, "t": 6},
    {"id": "diagnostico", "g": "revisiones", "n": "Mirar la bici y dar presupuesto", "p": 1200, "m": 20, "t": 2},
    {"id": "pinchazo", "g": "ruedas", "n": "Reparar un pinchazo", "p": 950, "m": 15, "t": 10},
    {"id": "pinchazo-motor", "g": "ruedas", "n": "Reparar un pinchazo en la rueda del motor", "p": 2100, "m": 30, "t": 11, "solo": ["elec"]},
    {"id": "camara", "g": "ruedas", "n": "Cambiar una cámara", "p": 800, "m": 10, "t": 15},
    {"id": "cubierta", "g": "ruedas", "n": "Cambiar una cubierta", "p": 700, "m": 15, "t": 9},
    {"id": "cubierta-tubeless", "g": "ruedas", "n": "Cambiar una cubierta tubeless", "p": 1200, "m": 20, "t": 6},
    {"id": "tubelizar", "g": "ruedas", "n": "Tubelizar una rueda", "p": 2000, "m": 20, "t": 17},
    {"id": "liquido-tubeless", "g": "ruedas", "n": "Reponer líquido tubeless de una rueda", "p": 1000, "m": 15, "t": 10},
    {"id": "reparar-tubeless", "g": "ruedas", "n": "Reparar un pinchazo tubeless", "p": 1100, "m": 15, "t": 4},
    {"id": "tubular", "g": "ruedas", "n": "Pegar un tubular", "p": 1500, "m": 25, "t": 11, "solo": ["carretera"]},
    {"id": "centrado", "g": "ruedas", "n": "Centrar una rueda", "p": 1800, "m": 25, "t": 22},
    {"id": "cambio-radio", "g": "ruedas", "n": "Cambiar un radio y centrar", "p": 1900, "m": 30, "t": 10},
    {"id": "enradiar", "g": "ruedas", "n": "Enradiar una rueda", "p": 5100, "m": 80, "t": 15},
    {"id": "buje-ajuste", "g": "ruedas", "n": "Ajustar un buje", "p": 1200, "m": 10, "t": 9},
    {"id": "buje-engrase", "g": "ruedas", "n": "Engrasar un buje", "p": 2200, "m": 20, "t": 10},
    {"id": "buje-rodamientos", "g": "ruedas", "n": "Cambiar los rodamientos de un buje", "p": 2300, "m": 35, "t": 8},
    {"id": "nucleo", "g": "ruedas", "n": "Limpiar y engrasar el núcleo", "p": 2100, "m": 25, "t": 11},
    {"id": "freno-ajuste", "g": "frenos", "n": "Ajustar un freno", "p": 1300, "m": 20, "t": 17},
    {"id": "pastillas", "g": "frenos", "n": "Cambiar las pastillas de un freno", "p": 800, "m": 15, "t": 16},
    {"id": "zapatas", "g": "frenos", "n": "Cambiar las zapatas de un freno", "p": 750, "m": 15, "t": 8},
    {"id": "sangrado", "g": "frenos", "n": "Sangrar un freno", "p": 1900, "m": 25, "t": 22},
    {"id": "disco", "g": "frenos", "n": "Cambiar un disco", "p": 750, "m": 15, "t": 11},
    {"id": "pistones", "g": "frenos", "n": "Limpiar y engrasar los pistones", "p": 1100, "m": 15, "t": 2},
    {"id": "freno-completo", "g": "frenos", "n": "Mantenimiento completo de un freno", "p": 4400, "m": 75, "t": 3, "inc": "Desmontar, limpiar, retenes y purgado. Piezas aparte."},
    {"id": "latiguillo", "g": "frenos", "n": "Cambiar un latiguillo", "p": 2300, "m": 30, "t": 4},
    {"id": "cable-freno", "g": "frenos", "n": "Cambiar cable y funda de freno", "p": 1500, "m": 15, "t": 9},
    {"id": "cable-freno-interno", "g": "frenos", "n": "Cambiar cable de freno por dentro del cuadro", "p": 1400, "m": 20, "t": 2},
    {"id": "freno-montaje", "g": "frenos", "n": "Montar un freno de disco", "p": 2500, "m": 65, "t": 13},
    {"id": "maneta", "g": "frenos", "n": "Cambiar una maneta de freno", "p": 1600, "m": 20, "t": 6},
    {"id": "cambio-ajuste", "g": "transmision", "n": "Ajustar el cambio", "p": 1600, "m": 25, "t": 20},
    {"id": "cambio-electronico", "g": "transmision", "n": "Ajustar un cambio electrónico", "p": 3400, "m": 60, "t": 3},
    {"id": "cambio-actualizar", "g": "transmision", "n": "Revisar y actualizar un cambio electrónico", "p": 3100, "m": 45, "t": 10},
    {"id": "cadena", "g": "transmision", "n": "Cambiar la cadena", "p": 950, "m": 15, "t": 15},
    {"id": "cassette", "g": "transmision", "n": "Cambiar el cassette", "p": 1100, "m": 15, "t": 11},
    {"id": "platos", "g": "transmision", "n": "Cambiar un plato", "p": 1300, "m": 25, "t": 9},
    {"id": "bielas", "g": "transmision", "n": "Cambiar las bielas", "p": 1300, "m": 30, "t": 14},
    {"id": "roldanas", "g": "transmision", "n": "Cambiar las roldanas", "p": 950, "m": 15, "t": 12},
    {"id": "cambio-nuevo", "g": "transmision", "n": "Cambiar el cambio o el desviador", "p": 1700, "m": 20, "t": 13},
    {"id": "mando", "g": "transmision", "n": "Cambiar un mando de cambio", "p": 1500, "m": 15, "t": 8},
    {"id": "cable-cambio", "g": "transmision", "n": "Cambiar cable y funda de cambio", "p": 1700, "m": 20, "t": 12},
    {"id": "cable-cambio-interno", "g": "transmision", "n": "Cambiar cable de cambio por dentro del cuadro", "p": 2700, "m": 20, "t": 8},
    {"id": "patilla", "g": "transmision", "n": "Cambiar la patilla", "p": 1200, "m": 30, "t": 8},
    {"id": "patilla-enderezar", "g": "transmision", "n": "Enderezar la patilla", "p": 1600, "m": 20, "t": 9},
    {"id": "pedalier-engrase", "g": "transmision", "n": "Engrasar el pedalier", "p": 2100, "m": 35, "t": 14},
    {"id": "pedalier-cambio", "g": "transmision", "n": "Cambiar el pedalier", "p": 1600, "m": 25, "t": 9},
    {"id": "pedales", "g": "transmision", "n": "Cambiar los pedales", "p": 600, "m": 15, "t": 13},
    {"id": "limpieza-transmision", "g": "transmision", "n": "Limpiar la transmisión", "p": 1800, "m": 15, "t": 9},
    {"id": "transmision-completa", "g": "transmision", "n": "Montar la transmisión completa", "p": 3600, "m": 60, "t": 7, "inc": "Cadena, cassette, platos y cambio."},
    {"id": "grupo", "g": "transmision", "n": "Montar un grupo completo", "p": 8300, "m": 90, "t": 6, "inc": "Cambio, frenos y transmisión."},
    {"id": "grupo-electronico", "g": "transmision", "n": "Montar un grupo electrónico", "p": 9100, "m": 105, "t": 5},
    {"id": "direccion-ajuste", "g": "direccion", "n": "Ajustar la dirección", "p": 800, "m": 10, "t": 11},
    {"id": "direccion-engrase", "g": "direccion", "n": "Engrasar la dirección", "p": 2000, "m": 20, "t": 14},
    {"id": "direccion-rodamientos", "g": "direccion", "n": "Cambiar la dirección o sus rodamientos", "p": 1900, "m": 30, "t": 13},
    {"id": "direccion-integrada", "g": "direccion", "n": "Dirección con los cables por dentro", "p": 8700, "m": 120, "t": 2, "inc": "Desmontar, engrasar y volver a pasar los cables."},
    {"id": "manillar", "g": "direccion", "n": "Cambiar el manillar", "p": 2000, "m": 30, "t": 11},
    {"id": "manillar-integrado", "g": "direccion", "n": "Cambiar un manillar integrado", "p": 9800, "m": 90, "t": 3, "solo": ["carretera", "gravel"]},
    {"id": "cinta", "g": "direccion", "n": "Poner cinta de manillar", "p": 1100, "m": 15, "t": 15, "solo": ["carretera", "gravel"]},
    {"id": "punos", "g": "direccion", "n": "Cambiar los puños", "p": 600, "m": 10, "t": 8},
    {"id": "potencia", "g": "direccion", "n": "Cambiar la potencia", "p": 1100, "m": 15, "t": 8},
    {"id": "sillin", "g": "direccion", "n": "Cambiar el sillín", "p": 700, "m": 10, "t": 8},
    {"id": "tija", "g": "direccion", "n": "Cambiar la tija", "p": 800, "m": 10, "t": 3},
    {"id": "tija-telescopica", "g": "direccion", "n": "Montar una tija telescópica", "p": 3000, "m": 45, "t": 9},
    {"id": "tija-mantenimiento", "g": "direccion", "n": "Mantenimiento de tija telescópica", "p": 6300, "m": 60, "t": 3},
    {"id": "basculante-engrase", "g": "suspension", "n": "Engrasar el basculante", "p": 5300, "m": 60, "t": 10, "solo": ["doble"]},
    {"id": "basculante-rodamientos", "g": "suspension", "n": "Cambiar los rodamientos del basculante", "p": 6500, "m": 75, "t": 2, "solo": ["doble"]},
    {"id": "horquilla-montaje", "g": "suspension", "n": "Montar una horquilla", "p": 2800, "m": 45, "t": 15},
    {"id": "horquilla-retenes", "g": "suspension", "n": "Horquilla: retenes y aceite", "p": 6800, "m": 55, "t": 5, "inc": "Lo que las marcas piden cada 50 horas. Piezas aparte."},
    {"id": "horquilla-completa", "g": "suspension", "n": "Horquilla: mantenimiento completo", "p": 10400, "m": 120, "t": 3, "inc": "Se desmonta entera, también el cartucho. Lo que piden cada 200 horas. Piezas aparte."},
    {"id": "amortiguador-aire", "g": "suspension", "n": "Amortiguador: cámara de aire", "p": 6100, "m": 60, "t": 5, "inc": "Limpieza, retenes y aceite. Piezas aparte.", "solo": ["doble"]},
    {"id": "amortiguador-completo", "g": "suspension", "n": "Amortiguador: mantenimiento completo", "p": 13000, "m": 120, "t": 2, "inc": "Se desmonta entero y se purga. Piezas aparte.", "solo": ["doble"]},
    {"id": "amortiguador-montaje", "g": "suspension", "n": "Montar un amortiguador", "p": 2900, "m": 30, "t": 4, "solo": ["doble"]},
    {"id": "suspension-ajuste", "g": "suspension", "n": "Ajustar la suspensión al ciclista", "p": 750, "m": 15, "t": 2},
    {"id": "diagnosis", "g": "electrica", "n": "Diagnóstico de una eléctrica", "p": 4400, "m": 15, "t": 3, "solo": ["elec"]},
    {"id": "software", "g": "electrica", "n": "Diagnóstico y actualización del motor", "p": 2800, "m": 35, "t": 9, "solo": ["elec"]},
    {"id": "motor", "g": "electrica", "n": "Desmontar y montar el motor", "p": 5000, "m": 75, "t": 2, "solo": ["elec"]},
    {"id": "pantalla", "g": "electrica", "n": "Cambiar la pantalla", "p": 2000, "m": 20, "t": 1, "solo": ["elec"]},
    {"id": "sensor", "g": "electrica", "n": "Cambiar un sensor", "p": 3500, "m": 10, "t": 1, "solo": ["elec"]},
    {"id": "kit", "g": "electrica", "n": "Poner un kit eléctrico a una bici", "p": 19200, "m": 240, "t": 4},
    {"id": "lavado", "g": "otros", "n": "Lavado", "p": 1200, "m": 15, "t": 7},
    {"id": "lavado-engrase", "g": "otros", "n": "Lavado y engrase", "p": 2100, "m": 20, "t": 13},
    {"id": "desmontaje", "g": "otros", "n": "Desmontar la bici entera", "p": 5300, "m": 60, "t": 6},
    {"id": "cuadro", "g": "otros", "n": "Cambiar el cuadro", "p": 14000, "m": 180, "t": 1},
    {"id": "montaje-caja", "g": "otros", "n": "Montar una bici que viene en caja", "p": 3600, "m": 50, "t": 6},
    {"id": "montaje-completo", "g": "otros", "n": "Montar una bici por piezas", "p": 8900, "m": 90, "t": 15, "v": {"carretera": [11800, 120, 4], "rigida": [16500, 165, 2]}},
    {"id": "embalado", "g": "otros", "n": "Embalar una bici para viaje", "p": 4600, "m": 60, "t": 14},
    {"id": "portabultos", "g": "otros", "n": "Montar un portabultos", "p": 1200, "m": 20, "t": 6},
    {"id": "silla-nino", "g": "otros", "n": "Montar una silla de niño", "p": 2100, "m": 30, "t": 1},
    {"id": "ruedines", "g": "otros", "n": "Montar ruedines", "p": 1300, "m": 15, "t": 1, "solo": ["infantil"]},
    {"id": "pata-cabra", "g": "otros", "n": "Montar una pata de cabra", "p": 750, "m": 10, "t": 1},
    {"id": "cuentakilometros", "g": "otros", "n": "Montar un cuentakilómetros", "p": 1100, "m": 10, "t": 1},
    {"id": "montaje-infantil", "g": "otros", "n": "Montar una bici infantil", "p": 1100, "m": 20, "t": 4, "solo": ["infantil"]},
    {"id": "guardabarros", "g": "otros", "n": "Montar guardabarros", "p": 900, "m": 30, "t": 3},
    {"id": "accesorio", "g": "otros", "n": "Montar un accesorio", "p": 600, "m": 10, "t": 10},
    {"id": "calas", "g": "otros", "n": "Montar o ajustar calas", "p": 700, "m": 15, "t": 6},
    {"id": "rosca", "g": "otros", "n": "Reparar una rosca", "p": 1800, "m": 10, "t": 9},
    {"id": "hora", "g": "otros", "n": "Una hora de taller", "p": 4300, "m": 60, "t": 24, "inc": "Para lo que no esté en la lista.", "v": {"elec": [6200, 60, 2]}}
  ];
  /* Lo que lleva por dentro cada trabajo, para que el mecánico lo vaya marcando. Una línea que acaba en dos puntos es un título.
     «Solo doble:» y «Solo eléctrica:» salen solo en esas bicis. La tienda cambia lo que quiera en Ajustes. */
  const FRENOS = ["Frenos:", "Comprobar el desgaste de pastillas o zapatas", "Comprobar los discos o las llantas", "Ajustar y centrar los frenos"],
    TRANSM = ["Transmisión:", "Medir el desgaste de la cadena", "Comprobar cassette, platos y roldanas", "Comprobar que la patilla está recta", "Ajustar el cambio y el desviador", "Engrasar la cadena"],
    RUEDAS = ["Ruedas:", "Comprobar cubiertas y válvulas", "Comprobar radios y que giran rectas", "Comprobar los ejes o los cierres", "Poner las ruedas a su presión"],
    APRIETES = ["Aprietes, con la dinamométrica:", "Potencia y manillar", "Tija y sillín", "Bielas y pedales", "Pinzas y discos", "Solo doble: basculante y amortiguador"],
    ELEC = ["Solo eléctrica: comprobar batería, conexiones y luces", "Solo eléctrica: mirar si hay avisos en la pantalla"],
    FINAL = ["Antes de entregarla:", "Buscar golpes o fisuras en el cuadro y la horquilla", "Probar la bici", "Apuntar en la ficha lo que haya que decirle al cliente"],
    MEDIA = ["Limpieza:", "Lavar la bici", "Desengrasar la transmisión"], HOLG = ["Holguras y engrase:", "Quitar la holgura de la dirección", "Quitar la holgura de los bujes", "Comprobar la holgura del pedalier", "Sacar, limpiar y engrasar la tija", "Limpiar y engrasar la potencia"],
    FONDO = ["Desmontar, limpiar y engrasar:", "Dirección", "Pedalier", "Buje delantero", "Buje trasero y núcleo", "Comprobar los rodamientos y avisar si hay que cambiarlos"], RUEDAS2 = RUEDAS.concat("Centrar la rueda delantera", "Centrar la rueda trasera");
  const PASOS = {
    "rev-basica": [].concat(FRENOS, TRANSM, RUEDAS, APRIETES, ELEC, FINAL),
    "rev-media": [].concat(MEDIA, FRENOS, TRANSM, RUEDAS2, HOLG, APRIETES, ELEC, FINAL),
    "rev-completa": [].concat(MEDIA, FONDO, FRENOS, TRANSM, RUEDAS2, HOLG, APRIETES, ELEC, FINAL),
    "rep-completa": [].concat("Desmontaje:", "Desmontar la bici entera", "Limpiar el cuadro y las piezas", FONDO, "Solo doble: basculante y bieletas", "Cables y purgado:", "Purgar el freno delantero", "Purgar el freno trasero", "Cambiar cables y fundas", FRENOS, TRANSM, RUEDAS2, "Sacar, limpiar y engrasar la tija", "Limpiar y engrasar la potencia", APRIETES, ELEC, "Solo eléctrica: pasar el diagnóstico del motor", FINAL),
    "freno-completo": ["Desmontar la pinza y la maneta", "Limpiar los pistones", "Cambiar los retenes", "Montar y purgar", "Limpiar el disco y las pastillas", "Centrar la pinza y apretar", "Comprobar que no pierde líquido", "Probar la frenada"],
    "transmision-completa": ["Quitar cadena, cassette y platos", "Limpiar el núcleo y las bielas", "Comprobar que la patilla está recta", "Montar los platos y las bielas", "Montar el cassette", "Montar el cambio", "Poner la cadena a su medida", "Ajustar el cambio", "Probar todas las marchas"],
    "grupo": ["Quitar el grupo anterior", "Limpiar las roscas y el pedalier", "Montar el pedalier y las bielas", "Montar cambio y desviador", "Montar las manetas", "Montar los frenos", "Pasar cables y latiguillos", "Montar cassette y cadena", "Ajustar el cambio", "Purgar o ajustar los frenos", "Repasar los aprietes con la dinamométrica", "Probar la bici"],
    "horquilla-retenes": ["Apuntar presión y ajustes del cliente", "Sacar la horquilla y quitarle el aire", "Desmontar las botellas y vaciar el aceite", "Limpiar barras y botellas", "Comprobar el desgaste de barras y casquillos", "Cambiar retenes y espumas", "Poner el aceite nuevo en su cantidad", "Montar y apretar a su par", "Dejar la presión y los ajustes como estaban", "Comprobar que no pierde aceite ni aire"],
    "horquilla-completa": ["Apuntar presión y ajustes del cliente", "Sacar la horquilla y quitarle el aire", "Desmontar las botellas y vaciar el aceite", "Desmontar la cámara de aire y cambiar sus juntas", "Desmontar el cartucho y cambiar sus juntas", "Poner aceite nuevo y purgar el cartucho", "Limpiar barras y botellas", "Comprobar el desgaste de barras y casquillos", "Cambiar retenes y espumas", "Poner el aceite de las botellas en su cantidad", "Montar y apretar a su par", "Dejar la presión y los ajustes como estaban", "Comprobar que no pierde aceite ni aire"],
    "amortiguador-aire": ["Apuntar presión y ajustes del cliente", "Quitarle todo el aire y desmontarlo de la bici", "Abrir la cámara de aire y limpiarla", "Cambiar retenes y juntas", "Engrasar y cerrar", "Comprobar casquillos y tornillos", "Montarlo y apretar a su par", "Dejar la presión y los ajustes como estaban", "Comprobar que no pierde aire"],
    "amortiguador-completo": ["Apuntar presión y ajustes del cliente", "Quitarle todo el aire y desmontarlo de la bici", "Abrir la cámara de aire y limpiarla", "Desmontar el cuerpo y vaciar el aceite", "Cambiar retenes y juntas", "Poner aceite nuevo y purgarlo", "Cargar el depósito a su presión", "Comprobar casquillos y tornillos", "Montarlo y apretar a su par", "Dejar la presión y los ajustes como estaban", "Comprobar que no pierde aceite ni aire"],
    "basculante-engrase": ["Quitar la rueda y el amortiguador", "Desmontar las bieletas y el basculante", "Limpiar ejes y rodamientos", "Comprobar los rodamientos y avisar si hay que cambiarlos", "Engrasar y montar", "Apretar a su par", "Comprobar que se mueve suave y sin holgura"],
    "montaje-caja": ["Comprobar que no viene golpeada y que no falta nada", "Montar manillar, tija, sillín, rueda y pedales", "Comprobar que las ruedas giran rectas", "Ajustar los frenos", "Ajustar el cambio", "Quitar la holgura de la dirección", "Repasar los aprietes con la dinamométrica", "Poner las ruedas a su presión", "Solo doble: poner la suspensión a su presión", "Solo eléctrica: cargar la batería y comprobar el motor", "Apuntar el número de serie", "Probar la bici"],
    "montaje-completo": ["Preparar roscas, pedalier y dirección", "Montar horquilla y dirección", "Montar pedalier y bielas", "Montar las ruedas y las cubiertas", "Montar cambio, desviador y manetas", "Montar los frenos", "Pasar cables y latiguillos", "Montar cassette y cadena", "Montar manillar, tija y sillín", "Ajustar el cambio", "Purgar o ajustar los frenos", "Repasar los aprietes con la dinamométrica", "Probar la bici"]
  };
  const NV = { carretera: "Carretera", rigida: "Montaña rígida", doble: "Doble suspensión", infantil: "Infantil", elec: "Eléctrica" };
  const llano = s => String(s).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  const PALABRAS = {"pinchazo": "parche rueda camara", "camara": "pinchazo rueda", "centrado": "alabeo descentrada llanta", "cambio-radio": "radios roto", "enradiar": "radios montar", "sangrado": "purgar purgado liquido hidraulico", "pastillas": "chirria frenar", "cambio-ajuste": "marchas saltan velocidades", "cadena": "eslabon", "cassette": "pinones casete", "bielas": "eje", "direccion-engrase": "holgura rodamientos", "basculante-engrase": "bieletas doble suspension rodamientos", "basculante-rodamientos": "bieletas doble suspension", "cinta": "encintar", "tubelizar": "tubeless liquido antipinchazos", "rep-completa": "desmontar entera premium general", "rev-basica": "puesta punto general", "rev-completa": "puesta punto general", "rev-media": "puesta punto general", "motor": "bosch shimano", "software": "bosch shimano diagnostico", "lavado": "limpieza limpiar", "lavado-engrase": "limpieza limpiar", "pedalier-engrase": "crujido ruido eje", "pedalier-cambio": "crujido ruido eje", "hora": "mano de obra", "buje-engrase": "rueda eje", "cubierta": "neumatico rueda", "cubierta-tubeless": "neumatico rueda", "roldanas": "cambio poleas", "calas": "zapatillas", "tija-mantenimiento": "telescopica dropper", "tija-telescopica": "dropper", "horquilla-retenes": "suspension delantera pierde", "horquilla-completa": "suspension delantera cartucho", "amortiguador-aire": "suspension trasera pierde retenes", "amortiguador-completo": "suspension trasera", "diagnosis": "fallo error motor bateria", "cambio-actualizar": "di2 axs diagnostico software", "grupo-electronico": "di2 axs", "diagnostico": "revisar ver mirar"};
  /** Con la eléctrica manda su precio; si no, el del tipo de bici. Una gravel va como una de carretera. */
  function variante(t, tb, elec) { const v = t.v || {}, k = tb === "gravel" ? "carretera" : tb; return elec && v.elec ? "elec" : v[k] ? k : ""; }
  /** La tarifa con los cambios de la tienda. */
  function lista(aj) {
    const c = (aj && aj.cambios) || {};
    return TODO.filter(t => !(c[t.id] && c[t.id][2])).map(t => {
      const b = c[t.id] || [t.p, t.m], v = {}; Object.keys(t.v || {}).forEach(k => { const x = c[t.id + "-" + k] || t.v[k]; if (!(c[t.id + "-" + k] && x[2])) v[k] = [x[0], x[1]]; });
      return Object.assign({}, t, { p: b[0], m: b[1], v });
    }).concat(((aj && aj.propios) || []).map(x => ({ id: x.id, g: "propios", n: x.n, p: x.p, m: x.m })));
  }
  function precio(t, tb, elec) { const k = variante(t, tb, elec); return k ? t.v[k].slice(0, 2) : [t.p, t.m]; }
  /** Se enseña si no se ha dicho el tipo de bici o si es de los suyos. */
  function vale(t, tb, elec) { return !t.solo || (t.solo[0] === "elec" ? elec || !tb : !tb || t.solo.indexOf(tb) >= 0); }
  function busca(l, q) {
    const ps = llano(q).split(/[^a-z0-9]+/).filter(p => p.length > 1 && !/^(de|del|la|el|las|los|un|una|en|con|y)$/.test(p)).map(p => p.length > 4 ? p.replace(/(ados?|adas?|ar|es|e|s|o|a)$/, "") : p), puntua = t => {
      const n = llano(t.n), todo = n + " " + llano(t.inc || "") + " " + (PALABRAS[t.base || t.id] || ""); let s = 0;
      for (const p of ps) { if (n.indexOf(p) >= 0) s += 3; else if (todo.indexOf(p) >= 0) s += 1; else return 0; } return s;
    };
    return ps.length ? l.map((t, i) => [puntua(t), i, t]).filter(x => x[0]).sort((a, b) => b[0] - a[0] || a[1] - b[1]).map(x => x[2]) : l;
  }
  /** Todas las filas para cambiar precios: cada trabajo y cada tipo de bici. */
  function filas() { const r = [], de = n => "media de " + n + (n === 1 ? " taller" : " talleres"); TODO.forEach(t => { r.push({ id: t.id, base: t.id, g: t.g, n: t.n, p: t.p, m: t.m, f: de(t.t) }); Object.keys(t.v || {}).forEach(k => r.push({ id: t.id + "-" + k, base: t.id, g: t.g, n: t.n + ", " + NV[k].toLowerCase(), p: t.v[k][0], m: t.v[k][1], f: de(t.v[k][2]) })); }); return r; }
  /** Las líneas de un trabajo tal como se escriben en Ajustes: las de la tienda o, si no las ha cambiado, las de serie. */
  function lineas(id, aj) { return id && aj && Array.isArray(aj[id]) ? aj[id] : Object.prototype.hasOwnProperty.call(PASOS, id) ? PASOS[id] : []; }
  /** Lo que hay que hacer en esa bici: [{ t: texto, cab: es un título }]. Si no se sabe el tipo de bici, se enseña todo tal cual. */
  function pasos(id, aj, tb, elec) {
    const r = [], ya = {};
    lineas(id, aj).forEach(x => {
      const m = /^solo (doble|el[eé]ctrica)\s*:\s*(.+)$/i.exec(x); let t = x;
      if (m) { const doble = llano(m[1]) === "doble"; if (doble ? tb === "doble" : elec) t = m[2].charAt(0).toUpperCase() + m[2].slice(1); else if (tb) return; }
      const cab = /:$/.test(t); if (!cab) { if (ya[t]) return; ya[t] = 1; } r.push({ t: cab ? t.slice(0, -1) : t, cab });
    });
    return r.filter((x, i) => !x.cab || (r[i + 1] && !r[i + 1].cab));
  }
  return { lineas, pasos, serie: id => PASOS[id] || [], grupos: GRUPOS, lista, precio, vale, busca, filas };
})();
