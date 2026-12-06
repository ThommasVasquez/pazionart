/*!
 * Cena bajo las estrellas — modal de invitación (4ª edición, 11 dic 2026)
 * Sin dependencias. Se inserta solo en cualquier página.
 *
 * Uso:
 *   <script src="/cena-modal/cena-modal.js"
 *           data-href="https://TU-ENLACE-DE-INSCRIPCION"
 *           data-delay="5"
 *           data-snooze-days="7"
 *           data-until="2026-12-12"
 *           defer></script>
 *
 * Atributos opcionales:
 *   data-href         destino del botón «Quiero participar» (obligatorio en producción)
 *   data-donate-href  link de pago (Wompi) de la opción «Quiero donar»
 *   data-delay        segundos antes de mostrarse (por defecto 5)
 *   data-snooze-days  días sin volver a mostrarse tras cerrarlo (por defecto 7; 0 = siempre)
 *   data-until        fecha (AAAA-MM-DD) a partir de la cual ya no aparece (por defecto 2026-12-12)
 *   data-assets       carpeta de photo_cena.jpg y emblem.png (por defecto, la del script)
 *   data-force        "true" para mostrarlo siempre (pruebas)
 */
(function () {
  'use strict';
  if (window.__cenaModalLoaded) return;
  window.__cenaModalLoaded = true;

  var script = document.currentScript || (function () {
    var s = document.getElementsByTagName('script');
    return s[s.length - 1];
  })();
  var attr = function (n, d) { var v = script && script.getAttribute('data-' + n); return v == null || v === '' ? d : v; };

  var HREF = attr('href', '#');
  var DONATE = attr('donate-href', 'https://checkout.wompi.co/l/VPOS_zoXzgj');
  var DELAY = parseFloat(attr('delay', '5')) * 1000;
  var SNOOZE_DAYS = parseFloat(attr('snooze-days', '7'));
  var UNTIL = attr('until', '2026-12-12');
  var FORCE = attr('force', 'false') === 'true';
  var BASE = attr('assets', script && script.src ? script.src.replace(/[^/]*$/, '') : '/cena-modal/');
  if (BASE.slice(-1) !== '/') BASE += '/';
  var KEY = 'cbe4-modal-dismissed';

  // ¿Ya pasó el evento o la persona lo cerró hace poco?
  if (!FORCE) {
    if (UNTIL && new Date() >= new Date(UNTIL + 'T00:00:00')) return;
    try {
      var last = parseInt(localStorage.getItem(KEY) || '0', 10);
      if (SNOOZE_DAYS > 0 && last && Date.now() - last < SNOOZE_DAYS * 864e5) return;
    } catch (e) { /* almacenamiento bloqueado: se muestra igual */ }
  }

  var CSS = '' +
    '.cbe-root{position:fixed;inset:0;z-index:2147483000;display:flex;align-items:center;justify-content:center;padding:24px;box-sizing:border-box;font-family:Montserrat,system-ui,-apple-system,"Segoe UI",sans-serif;-webkit-font-smoothing:antialiased}' +
    '.cbe-root *{box-sizing:border-box}' +
    '.cbe-scrim{position:absolute;inset:0;background:rgba(8,13,28,.62);-webkit-backdrop-filter:blur(3px);backdrop-filter:blur(3px);opacity:0;transition:opacity .35s ease}' +
    '.cbe-dialog{position:relative;width:880px;max-width:100%;max-height:calc(100vh - 48px);display:grid;grid-template-columns:330px minmax(0,1fr);border-radius:18px;overflow:hidden;background:#14213D;color:#FBF6EC;box-shadow:0 30px 80px rgba(0,0,0,.45),0 0 0 1px rgba(251,246,236,.08);opacity:0;transform:translateY(24px) scale(.98);transition:opacity .4s ease,transform .5s cubic-bezier(.2,.8,.2,1)}' +
    '.cbe-open .cbe-scrim{opacity:1}.cbe-open .cbe-dialog{opacity:1;transform:none}' +
    '.cbe-media{position:relative;background:#0E1830;min-height:220px}' +
    '.cbe-media>.cbe-photo{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;display:block}' +
    '.cbe-emblem{position:absolute;top:22px;left:22px;width:58px;height:58px}' +
    '.cbe-date{position:absolute;left:22px;bottom:22px;display:flex;flex-direction:column;gap:2px;background:#14213D;border-radius:10px;padding:10px 14px}' +
    '.cbe-date small{font-size:11px;font-weight:700;letter-spacing:.2em;color:#C9D0DE}' +
    '.cbe-date strong{font-size:26px;font-weight:800;line-height:1;color:#F2B544;letter-spacing:-.01em}' +
    '.cbe-body{padding:38px 44px 30px 40px;display:flex;flex-direction:column;gap:14px;min-width:0;overflow:auto}' +
    '.cbe-eyebrow{font-size:12px;font-weight:700;letter-spacing:.2em;color:#F2B544;margin:0}' +
    '.cbe-title{margin:0;font-size:34px;line-height:1.12;font-weight:800;letter-spacing:-.02em;padding-right:24px;color:#FBF6EC}' +
    '.cbe-title em{font-style:italic;color:#F2B544}' +
    '.cbe-text{margin:0;font-size:15px;line-height:1.55;font-weight:500;color:#C9D0DE}' +
    '.cbe-fs{border:0;margin:4px 0 0;padding:0;display:flex;flex-direction:column;gap:8px;min-width:0}' +
    '.cbe-fs legend{font-size:12px;font-weight:600;color:#C9D0DE;margin-bottom:8px;padding:0}' +
    '.cbe-opt{display:flex;align-items:center;gap:14px;min-height:52px;padding:8px 16px;border-radius:12px;cursor:pointer;border:1.5px solid rgba(201,208,222,.2);transition:border-color .2s,background .2s}' +
    '.cbe-opt:hover{border-color:rgba(242,181,68,.55)}' +
    '.cbe-opt:has(input:checked){border-color:#F2B544;background:rgba(242,181,68,.09)}' +
    '.cbe-opt input{accent-color:#F2B544;width:18px;height:18px;margin:0;flex:none}' +
    '.cbe-opt b{display:block;font-size:14.5px;font-weight:700;color:#FBF6EC}' +
    '.cbe-opt span span{display:block;font-size:12.5px;font-weight:500;color:#A9B3C7}' +
    '.cbe-actions{display:flex;align-items:center;gap:18px;margin-top:6px;flex-wrap:wrap}' +
    '.cbe-cta{display:inline-flex;align-items:center;gap:10px;height:48px;padding:0 22px;border-radius:10px;background:#F2B544;color:#14213D!important;font-size:15px;font-weight:800;text-decoration:none!important;transition:background .2s}' +
    '.cbe-cta:hover{background:#FFC75E}' +
    '.cbe-ghost{height:48px;padding:0 6px;border:0;background:transparent;color:#A9B3C7;font:600 14px Montserrat,system-ui,sans-serif;cursor:pointer}' +
    '.cbe-ghost:hover{color:#FBF6EC}' +
    '.cbe-foot{margin-top:auto;font-size:11.5px;font-weight:500;color:#8E98AE}' +
    '.cbe-x{position:absolute;top:14px;right:14px;z-index:2;width:44px;height:44px;border-radius:22px;border:0;background:transparent;color:#C9D0DE;display:flex;align-items:center;justify-content:center;cursor:pointer}' +
    '.cbe-x:hover{background:rgba(251,246,236,.12)}' +
    '.cbe-root :focus-visible{outline:2px solid #F2B544;outline-offset:2px}.cbe-dialog:focus{outline:none}' +
    /* Móvil: hoja inferior */
    '@media (max-width:720px){' +
      '.cbe-root{align-items:flex-end;padding:0}' +
      '.cbe-dialog{display:flex;flex-direction:column;width:100%;max-height:92vh;border-radius:22px 22px 0 0;transform:translateY(100%);transition:transform .45s cubic-bezier(.2,.8,.2,1),opacity .2s}' +
      '.cbe-media{height:128px;min-height:0;flex:none}' +
      '.cbe-media>.cbe-photo{object-position:50% 42%}' +
      '.cbe-media::before{content:"";position:absolute;top:8px;left:50%;width:40px;height:4px;margin-left:-20px;border-radius:2px;background:rgba(251,246,236,.7);z-index:1}' +
      '.cbe-emblem{top:auto;bottom:14px;left:16px;width:46px;height:46px}' +
      '.cbe-date{left:auto;right:64px;bottom:14px;flex-direction:row;align-items:center;padding:6px 10px;border-radius:8px}' +
      '.cbe-date small{display:none}.cbe-date strong{font-size:13px;letter-spacing:.02em}' +
      '.cbe-date .cbe-year{display:inline}' +
      '.cbe-x{top:auto;bottom:8px;right:10px;background:rgba(20,33,61,.85);color:#FBF6EC}' +
      '.cbe-x{position:absolute}' +
      '.cbe-body{padding:20px 22px 22px;gap:10px}' +
      '.cbe-eyebrow{font-size:11px;letter-spacing:.18em}' +
      '.cbe-title{font-size:26px;line-height:1.14;padding-right:0}' +
      '.cbe-text{font-size:14px;line-height:1.5}' +
      '.cbe-opt{min-height:50px;padding:6px 14px;gap:12px}' +
      '.cbe-opt b{font-size:14px}.cbe-opt span span{font-size:12px}' +
      '.cbe-actions{flex-direction:column;align-items:stretch;gap:4px}' +
      '.cbe-cta{justify-content:center;height:50px;border-radius:12px}' +
      '.cbe-ghost{height:44px}' +
      '.cbe-foot{display:none}' +
    '}' +
    '.cbe-year{display:none}' +
    '@media (prefers-reduced-motion:reduce){.cbe-scrim,.cbe-dialog{transition:none}}';

  var arrow = '<svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 8h10M9 4l4 4-4 4"/></svg>';
  var cross = '<svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M3 3l12 12M15 3L3 15"/></svg>';

  var HTML = '' +
    '<div class="cbe-scrim" data-cbe-close></div>' +
    '<div class="cbe-dialog" tabindex="-1" role="dialog" aria-modal="true" aria-labelledby="cbe-title" aria-describedby="cbe-text">' +
      '<div class="cbe-media">' +
        '<img class="cbe-photo" src="' + BASE + 'photo_cena.jpg" alt="Voluntarios sirviendo la cena a personas en situación de calle bajo un puente de Medellín" loading="lazy">' +
        '<img class="cbe-emblem" src="' + BASE + 'emblem.png" alt="">' +
        '<div class="cbe-date"><small>VIERNES</small><strong>11 DIC<span class="cbe-year"> · 2026</span></strong><small>2026 · MEDELLÍN</small></div>' +
        '<button type="button" class="cbe-x" aria-label="Cerrar" data-cbe-close>' + cross + '</button>' +
      '</div>' +
      '<div class="cbe-body">' +
        '<p class="cbe-eyebrow">CENA BAJO LAS ESTRELLAS · 4ª EDICIÓN</p>' +
        '<h2 class="cbe-title" id="cbe-title">Falta un puesto en la mesa: <em>el tuyo.</em></h2>' +
        '<p class="cbe-text" id="cbe-text">Llevamos comida caliente y compañía a personas en situación de calle de Medellín. Para esta noche necesitamos más manos, más mercado y más aliados.</p>' +
        '<fieldset class="cbe-fs"><legend>¿Cómo quieres participar?</legend>' +
          opt('voluntario', 'Voy de voluntario', 'Cocina, empaque o servicio la noche del evento', true) +
          opt('alimentos', 'Dono alimentos', 'Mercado no perecedero, bebidas o desechables') +
          opt('donar', 'Quiero donar', 'Aporta con tarjeta, PSE o Nequi a través de Wompi') +
        '</fieldset>' +
        '<div class="cbe-actions">' +
          '<a class="cbe-cta" href="' + HREF + '"><span class="cbe-cta-label">Quiero participar</span> ' + arrow + '</a>' +
          '<button type="button" class="cbe-ghost" data-cbe-close>Ahora no</button>' +
        '</div>' +
        '<span class="cbe-foot">Un programa social de Pazionart y Fundación El Arca de la Alianza</span>' +
      '</div>' +
    '</div>';

  function opt(id, title, sub, checked) {
    return '<label class="cbe-opt"><input type="radio" name="cbe-rol" value="' + id + '"' + (checked ? ' checked' : '') + '>' +
      '<span><b>' + title + '</b><span>' + sub + '</span></span></label>';
  }

  function loadFont() {
    if (document.querySelector('link[href*="family=Montserrat"]')) return;
    var l = document.createElement('link');
    l.rel = 'stylesheet';
    l.href = 'https://fonts.googleapis.com/css2?family=Montserrat:ital,wght@0,500;0,600;0,700;0,800;1,800&display=swap';
    document.head.appendChild(l);
  }

  var root, lastFocus, prevOverflow;

  function show() {
    if (root) return;
    loadFont();
    var style = document.createElement('style');
    style.id = 'cbe-style';
    style.textContent = CSS;
    document.head.appendChild(style);

    root = document.createElement('div');
    root.className = 'cbe-root';
    root.innerHTML = HTML;
    document.body.appendChild(root);

    lastFocus = document.activeElement;
    prevOverflow = document.documentElement.style.overflow;
    document.documentElement.style.overflow = 'hidden';

    // El botón cambia según la opción elegida:
    //  · «Quiero donar» → link de pago de Wompi
    //  · las demás → data-href; si es WhatsApp (wa.me) lleva un mensaje ya escrito, si no ?rol=…
    var MSG = {
      voluntario: 'Hola, quiero ser voluntario en la Cena bajo las estrellas (11 de diciembre, Medellín). ¿Cómo me inscribo?',
      alimentos: 'Hola, quiero donar alimentos para la Cena bajo las estrellas (11 de diciembre, Medellín). ¿Dónde los puedo entregar?'
    };
    var cta = root.querySelector('.cbe-cta');
    var ctaLabel = cta.querySelector('.cbe-cta-label');
    function syncCta() {
      var sel = root.querySelector('input[name="cbe-rol"]:checked');
      var rol = sel ? sel.value : 'voluntario';
      var href = HREF, external = false;
      if (rol === 'donar') { href = DONATE; external = true; }
      else if (HREF !== '#') {
        try {
          var u = new URL(HREF, location.href);
          if (/(^|\.)wa\.me$|whatsapp\.com$/.test(u.hostname)) {
            u.searchParams.delete('text');
            href = u.toString() + (u.search ? '&' : '?') + 'text=' + encodeURIComponent(MSG[rol] || '');
            external = true;
          } else { u.searchParams.set('rol', rol); href = u.toString(); }
        } catch (e) {}
      }
      ctaLabel.textContent = rol === 'donar' ? 'Donar ahora' : 'Quiero participar';
      cta.href = href;
      if (external) { cta.target = '_blank'; cta.rel = 'noopener'; } else { cta.removeAttribute('target'); cta.removeAttribute('rel'); }
    }
    syncCta();
    root.addEventListener('change', syncCta);
    cta.addEventListener('click', remember);
    root.addEventListener('click', function (e) {
      if (e.target.closest('[data-cbe-close]')) close();
    });
    document.addEventListener('keydown', onKey, true);

    requestAnimationFrame(function () { requestAnimationFrame(function () {
      root.classList.add('cbe-open');
      root.querySelector('.cbe-dialog').focus({ preventScroll: true });
    }); });
  }

  function onKey(e) {
    if (!root) return;
    if (e.key === 'Escape') { e.preventDefault(); close(); return; }
    if (e.key === 'Tab') { // mantiene el foco dentro del modal
      var f = root.querySelectorAll('a[href],button,input:checked');
      if (!f.length) return;
      var first = f[0], last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    }
  }

  function remember() { try { localStorage.setItem(KEY, String(Date.now())); } catch (e) {} }

  function close() {
    if (!root) return;
    remember();
    root.classList.remove('cbe-open');
    document.removeEventListener('keydown', onKey, true);
    var r = root; root = null;
    setTimeout(function () {
      r.remove();
      var st = document.getElementById('cbe-style'); if (st) st.remove();
      document.documentElement.style.overflow = prevOverflow;
      if (lastFocus && lastFocus.focus) lastFocus.focus({ preventScroll: true });
    }, 450);
  }

  // API mínima por si la web quiere abrirlo desde un botón propio
  window.CenaModal = { open: show, close: close, reset: function () { try { localStorage.removeItem(KEY); } catch (e) {} } };

  function start() { setTimeout(show, DELAY); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
})();
