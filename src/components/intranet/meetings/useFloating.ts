"use client";

import { useEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent } from "react";

/** Dónde la dejó la persona: pegada al lado más cercano, para que no salte al minimizarla. */
interface Spot {
  edge: "left" | "right";
  dx: number;
  y: number;
}
const GAP = 12;
const START: Spot = { edge: "right", dx: GAP, y: GAP };

const readSpot = (key: string): Spot => {
  try {
    const s = JSON.parse(localStorage.getItem(key) || "null") as Spot | null;
    if (s && (s.edge === "left" || s.edge === "right") && Number.isFinite(s.dx) && Number.isFinite(s.y)) return s;
  } catch {
    /* sin almacenamiento: arranca en la esquina */
  }
  return START;
};

/**
 * Ventanita que se arrastra dentro de su contenedor (dedo, mouse o flechas del teclado).
 * Nunca se sale: si cambia el tamaño de la pantalla o de la ventanita, se acomoda. Recuerda dónde quedó.
 */
export function useFloating(storageKey: string) {
  const [box, setBox] = useState<HTMLDivElement | null>(null);
  const [size, setSize] = useState<{ pw: number; ph: number; w: number; h: number } | null>(null);
  const [spot, setSpot] = useState<Spot>(() => readSpot(storageKey));
  const [dragging, setDragging] = useState(false);
  const from = useRef<{ px: number; py: number; x: number; y: number; moved: boolean } | null>(null);
  const justMoved = useRef(false);

  useEffect(() => {
    const area = box?.offsetParent;
    if (!box || !area) return;
    const measure = () => setSize({ pw: area.clientWidth, ph: area.clientHeight, w: box.offsetWidth, h: box.offsetHeight });
    const ro = new ResizeObserver(measure);
    ro.observe(box);
    ro.observe(area);
    return () => ro.disconnect();
  }, [box]);

  const fit = (v: number, room: number) => Math.max(GAP, Math.min(v, room - GAP));
  const dx = size ? fit(spot.dx, size.pw - size.w) : spot.dx;
  const top = size ? fit(spot.y, size.ph - size.h) : spot.y;

  const place = (x: number, y: number): Spot => {
    if (!size) return spot;
    const left = fit(x, size.pw - size.w);
    const right = size.pw - size.w - left;
    const next: Spot = { edge: left < right ? "left" : "right", dx: Math.min(left, right), y: fit(y, size.ph - size.h) };
    setSpot(next);
    return next;
  };
  const save = (s: Spot) => {
    try {
      localStorage.setItem(storageKey, JSON.stringify(s));
    } catch {
      /* solo no se recuerda */
    }
  };
  const here = () => ({ x: size && spot.edge === "right" ? size.pw - size.w - dx : dx, y: top });

  return {
    attach: setBox,
    dragging,
    style: { [spot.edge]: dx, top, maxHeight: size ? size.ph - GAP * 2 : undefined } as CSSProperties,
    /** Para no abrir ni cerrar nada al soltar después de arrastrar. */
    wasDragged: () => justMoved.current,
    handle: {
      style: { touchAction: "none" } as CSSProperties,
      onPointerDown: (e: PointerEvent<HTMLElement>) => {
        justMoved.current = false;
        if (e.button !== 0 || (e.target as HTMLElement).closest("[data-no-drag]")) return;
        from.current = { px: e.clientX, py: e.clientY, ...here(), moved: false };
        e.currentTarget.setPointerCapture(e.pointerId);
      },
      onPointerMove: (e: PointerEvent<HTMLElement>) => {
        const f = from.current;
        if (!f) return;
        const mx = e.clientX - f.px;
        const my = e.clientY - f.py;
        // Un toque con el pulso tembloroso sigue siendo un toque.
        if (!f.moved && Math.hypot(mx, my) < 5) return;
        f.moved = true;
        setDragging(true);
        place(f.x + mx, f.y + my);
      },
      onPointerUp: (e: PointerEvent<HTMLElement>) => {
        const f = from.current;
        from.current = null;
        setDragging(false);
        if (!f?.moved) return;
        justMoved.current = true;
        window.setTimeout(() => (justMoved.current = false), 60);
        save(place(f.x + e.clientX - f.px, f.y + e.clientY - f.py));
      },
      onPointerCancel: () => {
        from.current = null;
        setDragging(false);
      },
      onKeyDown: (e: KeyboardEvent<HTMLElement>) => {
        const step = { ArrowLeft: [-24, 0], ArrowRight: [24, 0], ArrowUp: [0, -24], ArrowDown: [0, 24] }[e.key];
        if (!step) return;
        e.preventDefault();
        const p = here();
        save(place(p.x + step[0], p.y + step[1]));
      },
    },
  };
}
