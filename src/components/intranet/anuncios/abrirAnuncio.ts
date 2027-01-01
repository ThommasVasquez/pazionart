"use client";

import { useEffect, useRef, useState } from "react";

const CLAVE = "pz_ann_open", EVENTO = "pz-ann-open";

/** Deja pedido qué anuncio (o comentario) mostrar apenas se abra Anuncios; si ya está abierta, va de una vez. */
export function pedirAnuncio(id: string) {
  sessionStorage.setItem(CLAVE, id);
  window.dispatchEvent(new Event(EVENTO));
}

/**
 * En Anuncios: lleva al anuncio o comentario pedido y dice cuál resaltar.
 * Las fotos de arriba van cargando y corren la página, así que lo sostiene en su sitio hasta que la persona la mueva.
 */
export function useAnuncioPedido(listo: boolean, mostrarTodos: () => void) {
  const [resaltado, setResaltado] = useState("");
  const todos = useRef(mostrarTodos);
  useEffect(() => { todos.current = mostrarTodos; });
  useEffect(() => {
    if (!listo) return;
    let soltar = () => {};
    const ir = () => {
      const id = sessionStorage.getItem(CLAVE);
      if (!id) return;
      sessionStorage.removeItem(CLAVE);
      soltar();
      todos.current();
      const busca = () => document.querySelector<HTMLElement>(`[data-anuncio="${CSS.escape(id)}"], [data-comentario="${CSS.escape(id)}"]`);
      const poner = () => { const el = busca(); el?.scrollIntoView({ block: el.dataset.comentario ? "center" : "start", behavior: "instant" }); };
      const mira = new ResizeObserver(poner), GESTOS = ["wheel", "touchstart", "pointerdown", "keydown"];
      const cuadro = requestAnimationFrame(() => {
        const el = busca();
        if (!el) return;
        setResaltado(el.closest<HTMLElement>("[data-anuncio]")?.dataset.anuncio || "");
        el.focus({ preventScroll: true });
        poner();
        mira.observe(document.body);
        if (el.closest("[data-anuncios]")) mira.observe(el.closest("[data-anuncios]")!);
      });
      const fin = () => { mira.disconnect(); GESTOS.forEach((g) => window.removeEventListener(g, fin, true)); };
      GESTOS.forEach((g) => window.addEventListener(g, fin, { capture: true, passive: true }));
      const quieto = setTimeout(fin, 6000), apagar = setTimeout(() => setResaltado(""), 3000);
      soltar = () => { cancelAnimationFrame(cuadro); clearTimeout(quieto); clearTimeout(apagar); fin(); };
    };
    ir();
    window.addEventListener(EVENTO, ir);
    return () => { window.removeEventListener(EVENTO, ir); soltar(); };
  }, [listo]);
  return resaltado;
}
