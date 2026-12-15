// Configuración pública de la web. Aquí NO va ninguna clave ni secreto.
// Los datos de la empresa (razón social, CIF, firmante...) se editan en la pestaña
// "Config" de la hoja de cálculo, no aquí: el servidor los devuelve a la web.
window.CONFIG = {
  // URL de la aplicación web de Apps Script (termina en /exec). Vacía = modo demostración.
  API_URL: "https://script.google.com/macros/s/AKfycbxof0n5_beOyBWfh9tyhm5JKDBQSzmHo-HjM5bjjm-yNVO9jJRCYtIv6QIfCQzCjUnP/exec",

  // Nombre comercial que se muestra en la web (el legal sale de la hoja Config).
  NOMBRE_COMERCIAL: "Probikes Morón",

  // Si es true, la web consulta su propia IP pública en api.ipify.org para incluirla
  // en las evidencias de firma. Se informa al trabajador antes de firmar.
  EVIDENCIA_IP: true,

  // Versión de la web (se muestra en el pie y en las evidencias).
  VERSION: "1.9.0"
};
