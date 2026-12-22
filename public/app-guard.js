/*
 * La app instalada (pantalla de inicio, en celular o computador) es solo para el equipo:
 * abre únicamente la intranet, que muestra el inicio de sesión si no hay sesión. Si la app
 * llega a cualquier otra página del sitio público, se manda a la intranet. Vale también si
 * se agregó a la pantalla de inicio desde la página pública. En el navegador no hace nada.
 * Excepciones: /carta (tablets de los chalets, que se instalan aparte) y las
 * políticas de privacidad y cookies (enlazadas desde el aviso de cookies).
 *
 * Solo cuenta como app el modo «standalone» (o navigator.standalone en iPhone).
 * «fullscreen» no sirve: también es el navegador en pantalla completa, y así el sitio
 * público quedaba inaccesible en el computador.
 */
(function () {
  try {
    var installed =
      navigator.standalone === true || (window.matchMedia && window.matchMedia("(display-mode: standalone)").matches);
    if (!installed) return;
    if (/^\/(intranet|carta|politica-de-privacidad|politica-de-cookies)(\/|$)/.test(location.pathname)) return;
    location.replace("/intranet?source=app");
  } catch (e) {}
})();
