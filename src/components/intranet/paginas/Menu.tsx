"use client";

import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import s from "./paginas.module.css";

/** Botón con un panel que se cierra al tocar afuera o con Escape. Va suelto en la página para que nada lo recorte. */
export default function Menu({ etiqueta, icono, texto, children, clase }: { etiqueta: string; icono?: ReactNode; texto?: ReactNode; clase?: string; children: (cerrar: () => void) => ReactNode }) {
  const [abierto, setAbierto] = useState(false);
  const [modo, setModo] = useState<string>();
  const boton = useRef<HTMLButtonElement>(null), panel = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    if (!abierto || !boton.current || !panel.current) return;
    const place = () => {
      const b = boton.current!.getBoundingClientRect(), p = panel.current!;
      p.style.left = Math.max(8, Math.min(b.left, innerWidth - p.offsetWidth - 8)) + "px";
      const abajo = b.bottom + 6;
      p.style.top = (abajo + p.offsetHeight > innerHeight - 8 ? Math.max(8, Math.min(b.top - p.offsetHeight - 6, innerHeight - p.offsetHeight - 8)) : abajo) + "px";
    };
    place();
    const ro = new ResizeObserver(place);
    ro.observe(panel.current);
    window.addEventListener("scroll", place, true);
    return () => { ro.disconnect(); window.removeEventListener("scroll", place, true); };
  }, [abierto]);
  useEffect(() => {
    if (!abierto) return;
    const fuera = (e: PointerEvent) => { const t = e.target as Node; if (!panel.current?.contains(t) && !boton.current?.contains(t)) setAbierto(false); };
    const tecla = (e: KeyboardEvent) => { if (e.key === "Escape") { setAbierto(false); boton.current?.focus(); } };
    document.addEventListener("pointerdown", fuera);
    document.addEventListener("keydown", tecla);
    return () => { document.removeEventListener("pointerdown", fuera); document.removeEventListener("keydown", tecla); };
  }, [abierto]);
  return (
    <>
      <button ref={boton} type="button" className={clase} aria-label={texto ? undefined : etiqueta} title={texto ? undefined : etiqueta} aria-expanded={abierto} onClick={(e) => { setModo(e.currentTarget.closest<HTMLElement>("[data-paginas]")?.dataset.modo); setAbierto((v) => !v); }}>{icono}{texto}</button>
      {abierto && createPortal(<div ref={panel} role="dialog" data-menu aria-label={etiqueta} className={`${s.raiz} ${s.panel}`} data-modo={modo} data-paginas>{children(() => setAbierto(false))}</div>, document.body)}
    </>
  );
}
