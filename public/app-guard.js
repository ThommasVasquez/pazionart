/*
 * La app instalada (pantalla de inicio) es solo para el equipo: abre la intranet,
 * que muestra el inicio de sesión si no hay sesión. Si la app llega a otra página
 * del sitio público, se manda a la intranet. En el navegador normal no hace nada.
 * Excepciones: /carta (tablets de los chalets, que se instalan aparte) y las
 * políticas de privacidad y cookies (enlazadas desde el aviso de cookies).
 *
 * Solo cuenta como app el modo «standalone» (el de intranet.webmanifest), y solo si
 * esta sesión abrió la intranet como app. «fullscreen» no sirve: también es el
 * navegador en pantalla completa, y así el sitio público quedaba inaccesible.
 */
(function () {
  try {
    var KEY = "pz_app_session";
    var installed =
      navigator.standalone === true || (window.matchMedia && window.matchMedia("(display-mode: standalone)").matches);
    if (!installed) return;
    if (/^\/intranet(\/|$)/.test(location.pathname)) {
      sessionStorage.setItem(KEY, "1");
      return;
    }
    if (/^\/(carta|politica-de-privacidad|politica-de-cookies)(\/|$)/.test(location.pathname)) return;
    if (sessionStorage.getItem(KEY) !== "1") return;
    location.replace("/intranet?source=app");
  } catch (e) {}
})();
