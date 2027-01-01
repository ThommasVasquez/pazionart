const CLAVE = "pz_piece_open";
export const PIEZA_PEDIDA = "pz-piece-open";

/** Deja pedida la pieza que se abre al entrar al calendario; si ya está abierto, se abre de una vez. */
export function pedirPieza(id: string) {
  sessionStorage.setItem(CLAVE, id);
  window.dispatchEvent(new Event(PIEZA_PEDIDA));
}
export function tomarPieza() {
  const id = sessionStorage.getItem(CLAVE);
  sessionStorage.removeItem(CLAVE);
  return id;
}
