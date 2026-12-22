import type { MouseEvent } from "react";

/**
 * Los enlaces entre portada, /chalets y /restaurante son <a href> reales para que Google y los
 * motores de IA los sigan. Con un clic normal se cambia de mundo sin recargar (con su animación);
 * Cmd/Ctrl/Shift/Alt o el botón central dejan que el navegador abra la URL, por ejemplo en otra pestaña.
 */
export function isPlainClick(e: MouseEvent): boolean {
  return e.button === 0 && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey;
}
