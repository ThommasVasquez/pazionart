"use client";

import { useCallback, useEffect, useId, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { UserAvatar } from "./ProfileModal";

export interface Reaccion { id?: string; name: string; avatarUrl?: string | null; /** Cómo se ve la reacción. */ icono: ReactNode; /** Su nombre, si lo tiene. */ nombre?: string }

const ANCHO = 250;

/**
 * Envuelve un botón de reacción: al dejar el cursor encima (o llegar con el teclado) muestra quién reaccionó y con qué.
 * Con `mantener`, en el celular sale al dejar el dedo presionado, sin dar la reacción.
 */
export default function QuienReacciono({ personas, isLight, mantener = false, className = "inline-flex", children }: { personas: Reaccion[]; isLight: boolean; mantener?: boolean; className?: string; children: ReactNode }) {
  const [pos, setPos] = useState<{ left: number; top?: number; bottom?: number; max: number } | null>(null);
  const caja = useRef<HTMLSpanElement>(null), ventana = useRef<HTMLSpanElement>(null);
  const reloj = useRef<ReturnType<typeof setTimeout> | undefined>(undefined), largo = useRef(false);
  const id = useId(), abierta = pos !== null && personas.length > 0;

  const cerrar = useCallback(() => { clearTimeout(reloj.current); setPos(null); }, []);
  const abrir = () => {
    const r = caja.current?.getBoundingClientRect();
    if (!r) return;
    const arriba = r.top, abajo = window.innerHeight - r.bottom, sube = arriba > 260 || arriba > abajo;
    setPos({ left: Math.max(8, Math.min(r.left + r.width / 2 - ANCHO / 2, window.innerWidth - ANCHO - 8)), max: Math.min(300, (sube ? arriba : abajo) - 16), ...(sube ? { bottom: window.innerHeight - r.top + 8 } : { top: r.bottom + 8 }) });
  };
  const luego = (f: () => void, ms: number) => { clearTimeout(reloj.current); reloj.current = setTimeout(f, ms); };

  useEffect(() => () => clearTimeout(reloj.current), []);
  useEffect(() => {
    if (!abierta) return;
    const fuera = (e: Event) => { const t = e.target as Node; if (!ventana.current?.contains(t) && !(e.type === "pointerdown" && caja.current?.contains(t))) cerrar(); };
    const tecla = (e: KeyboardEvent) => { if (e.key === "Escape") cerrar(); };
    document.addEventListener("pointerdown", fuera, true);
    document.addEventListener("keydown", tecla);
    window.addEventListener("scroll", fuera, true);
    window.addEventListener("resize", cerrar);
    return () => {
      document.removeEventListener("pointerdown", fuera, true);
      document.removeEventListener("keydown", tecla);
      window.removeEventListener("scroll", fuera, true);
      window.removeEventListener("resize", cerrar);
    };
  }, [abierta, cerrar]);

  return (
    <span
      ref={caja}
      className={`${className} ${mantener ? "select-none [-webkit-touch-callout:none]" : ""}`}
      aria-describedby={abierta ? id : undefined}
      onPointerEnter={(e) => { if (e.pointerType === "mouse") luego(abrir, 150); }}
      onPointerLeave={(e) => { if (e.pointerType === "mouse") luego(cerrar, 200); else if (!largo.current) clearTimeout(reloj.current); }}
      onPointerDown={(e) => {
        largo.current = false;
        if (mantener && e.pointerType !== "mouse" && personas.length) luego(() => { largo.current = true; abrir(); }, 450);
      }}
      onPointerUp={(e) => { if (e.pointerType !== "mouse" && !largo.current) clearTimeout(reloj.current); }}
      onPointerCancel={() => clearTimeout(reloj.current)}
      onContextMenu={(e) => { if (largo.current) e.preventDefault(); }}
      onClickCapture={(e) => { if (largo.current) { largo.current = false; e.preventDefault(); e.stopPropagation(); } }}
      onFocus={(e) => { if (e.target.matches(":focus-visible")) abrir(); }}
      onBlur={cerrar}
    >
      {children}
      {abierta && createPortal(
        <span
          ref={ventana}
          id={id}
          role="tooltip"
          onPointerEnter={() => clearTimeout(reloj.current)}
          onPointerLeave={(e) => { if (e.pointerType === "mouse") luego(cerrar, 200); }}
          onClick={(e) => e.stopPropagation()}
          style={{ position: "fixed", left: pos.left, top: pos.top, bottom: pos.bottom, width: ANCHO, maxHeight: pos.max }}
          className={`z-[200] block overflow-y-auto overscroll-contain rounded-2xl border shadow-2xl p-1.5 text-left font-normal ${isLight ? "bg-white text-[#1A2219] border-[#1A2219]/10" : "bg-[#1B251A] text-[#F5F2ED] border-[#8D996E]/25"}`}
        >
          {personas.map((p, i) => (
            <span key={p.id || i} className="flex items-center gap-2.5 px-2 py-1.5">
              <UserAvatar name={p.name} url={p.avatarUrl} className="w-8 h-8 text-xs" />
              <span className="min-w-0 flex-1">
                <span className="block text-[13px] font-semibold truncate" translate="no">{p.name}</span>
                {p.nombre && <span className="block text-xs opacity-75">{p.nombre}</span>}
              </span>
              <span className="shrink-0 inline-flex text-lg leading-none">{p.icono}</span>
            </span>
          ))}
        </span>,
        document.body,
      )}
    </span>
  );
}
