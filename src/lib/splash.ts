/**
 * Entrada animada del sitio público (SplashMask): se ve una vez por sesión.
 * El script inicial de app/layout.tsx marca <html> con SPLASH_SKIP_ATTR antes del primer pintado
 * cuando ya se vio en la sesión o el sistema pide reducir movimiento; globals.css la oculta.
 * Módulo sin "use client" para poder usarlo también desde el layout del servidor.
 */
export const SPLASH_SKIP_ATTR = "data-pz-nosplash";
export const SPLASH_SEEN_KEY = "pz_splash_seen";
