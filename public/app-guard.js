/*
 * La app instalada (pantalla de inicio) es solo para el equipo: abre la intranet,
 * que muestra el inicio de sesión si no hay sesión. Si la app llega a otra página
 * del sitio público, se manda a la intranet. En el navegador normal no hace nada.
 * Excepciones: /carta (tablets de los chalets, que se instalan aparte) y las
 * políticas de privacidad y cookies (enlazadas desde el aviso de cookies).
 */
(function () {
  try {
    var mm = window.matchMedia;
    var installed =
      navigator.standalone === true ||
      (mm && (mm("(display-mode: standalone)").matches || mm("(display-mode: fullscreen)").matches || mm("(display-mode: minimal-ui)").matches));
    if (!installed) return;
    if (/^\/(intranet|carta|politica-de-privacidad|politica-de-cookies)(\/|$)/.test(location.pathname)) return;
    location.replace("/intranet?source=app");
  } catch (e) {}
})();
