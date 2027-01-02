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

/** Lleva a una parte de la pieza abierta (o que se está abriendo) y la marca un momento. Si es una notita, abre su foto o video. */
export function irALugar(lugar: string, archivo?: string | null) {
  const limite = Date.now() + 8000;
  const buscar = () => {
    const pieza = document.querySelector<HTMLElement>("[data-pieza]");
    const sitio = pieza?.querySelector<HTMLElement>(`[data-lugar="${lugar}"]`);
    if (!pieza) { if (Date.now() < limite) setTimeout(buscar, 120); return; }
    if (!sitio) return;
    sitio.scrollIntoView({ block: "center" });
    sitio.animate([{ boxShadow: "0 0 0 4px #e0a82e", borderRadius: "10px" }, { boxShadow: "0 0 0 4px #e0a82e", borderRadius: "10px", offset: 0.7 }, { boxShadow: "0 0 0 4px transparent", borderRadius: "10px" }], 2600);
    if (archivo) pieza.querySelector<HTMLElement>(`[data-archivo="${CSS.escape(archivo)}"]`)?.click();
  };
  setTimeout(buscar, 0);
}
