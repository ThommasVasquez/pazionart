"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ZoomIn, ZoomOut } from "lucide-react";

type View = { s: number; x: number; y: number };
const FIT: View = { s: 1, x: 0, y: 0 };
const MAX_ZOOM = 6;

/**
 * Zoom y desplazamiento de una foto dentro de su marco: dos dedos, rueda del ratón, doble toque o los botones.
 * Con `drawing`, un solo dedo o el clic quedan libres para dibujar y solo se mueve con dos dedos.
 */
export function useZoom({ drawing = false, onTap }: { drawing?: boolean; onTap?: (onBackground: boolean) => void } = {}) {
  /** Marco de la foto: va en el elemento que recibe los gestos. */
  const box = useRef<HTMLDivElement>(null);
  const [view, setView] = useState<View>(FIT);
  const viewRef = useRef(view);
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  /** Hay (o acaba de haber) dos dedos sobre la foto: no se dibuja. */
  const gesture = useRef(false);
  const moved = useRef(false);
  const lastTap = useRef(0);

  const apply = useCallback((v: View) => {
    const el = box.current;
    const s = Math.min(MAX_ZOOM, Math.max(1, v.s));
    const mx = ((el?.clientWidth || 0) * (s - 1)) / 2;
    const my = ((el?.clientHeight || 0) * (s - 1)) / 2;
    const next = s === 1 ? FIT : { s, x: Math.min(mx, Math.max(-mx, v.x)), y: Math.min(my, Math.max(-my, v.y)) };
    viewRef.current = next;
    setView(next);
  }, []);

  /** Acerca o aleja dejando quieto el punto (cx, cy) de la pantalla. */
  const zoomAt = useCallback((factor: number, cx?: number, cy?: number) => {
    const r = box.current?.getBoundingClientRect();
    if (!r) return;
    const v = viewRef.current;
    const s = Math.min(MAX_ZOOM, Math.max(1, v.s * factor));
    const px = cx === undefined ? 0 : cx - (r.left + r.width / 2);
    const py = cy === undefined ? 0 : cy - (r.top + r.height / 2);
    const k = s / v.s;
    apply({ s, x: px - (px - v.x) * k, y: py - (py - v.y) * k });
  }, [apply]);

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      zoomAt(Math.exp(-Math.max(-60, Math.min(60, e.deltaY)) * 0.006), e.clientX, e.clientY);
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, [zoomAt]);

  const handlers = {
    onPointerDownCapture: (e: React.PointerEvent) => {
      if (pointers.current.size === 0) {
        moved.current = false;
        gesture.current = false;
      }
      pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pointers.current.size > 1) {
        gesture.current = true;
        moved.current = true;
      }
    },
    onPointerMoveCapture: (e: React.PointerEvent) => {
      const prev = pointers.current.get(e.pointerId);
      if (!prev) return;
      const now = { x: e.clientX, y: e.clientY };
      const others = [...pointers.current].filter(([id]) => id !== e.pointerId).map(([, p]) => p);
      if (others.length) {
        const o = others[0];
        const d0 = Math.hypot(prev.x - o.x, prev.y - o.y) || 1;
        const d1 = Math.hypot(now.x - o.x, now.y - o.y) || 1;
        zoomAt(d1 / d0, (now.x + o.x) / 2, (now.y + o.y) / 2);
        const v = viewRef.current;
        apply({ ...v, x: v.x + (now.x - prev.x) / 2, y: v.y + (now.y - prev.y) / 2 });
      } else {
        if (!moved.current && Math.hypot(now.x - prev.x, now.y - prev.y) < 5) return;
        moved.current = true;
        const v = viewRef.current;
        if (!drawing && !gesture.current && v.s > 1) apply({ ...v, x: v.x + now.x - prev.x, y: v.y + now.y - prev.y });
      }
      pointers.current.set(e.pointerId, now);
    },
    onPointerUpCapture: (e: React.PointerEvent) => {
      const known = pointers.current.delete(e.pointerId);
      if (!known || drawing || moved.current || pointers.current.size) return;
      const t = Date.now();
      if (t - lastTap.current < 320) {
        lastTap.current = 0;
        if (viewRef.current.s > 1) apply(FIT);
        else zoomAt(2.5, e.clientX, e.clientY);
      } else {
        lastTap.current = t;
        onTap?.(e.target === box.current && viewRef.current.s === 1);
      }
    },
    onPointerCancelCapture: (e: React.PointerEvent) => {
      pointers.current.delete(e.pointerId);
    },
    onPointerLeave: (e: React.PointerEvent) => {
      pointers.current.delete(e.pointerId);
    },
  };

  return { box, view, gesture, zoomAt, handlers, style: { transform: `translate(${view.x}px, ${view.y}px) scale(${view.s})` } };
}

export function ZoomButtons({ zoom, onZoom }: { zoom: number; onZoom: (factor: number) => void }) {
  const cls = "p-2 rounded-lg hover:bg-white/10 cursor-pointer disabled:opacity-30";
  return (
    <span className="inline-flex items-center">
      <button type="button" onClick={() => onZoom(1 / 1.6)} disabled={zoom <= 1} className={cls} aria-label="Alejar" title="Alejar">
        <ZoomOut className="w-5 h-5" />
      </button>
      <button type="button" onClick={() => onZoom(1.6)} disabled={zoom >= MAX_ZOOM} className={cls} aria-label="Acercar" title="Acercar">
        <ZoomIn className="w-5 h-5" />
      </button>
    </span>
  );
}

/** Foto con zoom que ocupa todo el espacio disponible. Tocar el fondo llama a `onBackground`. */
export function ZoomableImage({ src, alt, onBackground }: { src: string; alt: string; onBackground?: () => void }) {
  const { box, view, gesture, zoomAt, handlers, style } = useZoom({ onTap: (bg) => bg && onBackground?.() });
  return (
    <div className="relative w-full h-full min-h-0 min-w-0">
      <div
        ref={box}
        {...handlers}
        // Con la foto ampliada, arrastrar no debe pasar a la siguiente foto.
        onTouchEnd={(e) => {
          if (view.s > 1 || gesture.current) e.stopPropagation();
        }}
        className={`absolute inset-0 flex items-center justify-center overflow-hidden select-none ${view.s > 1 ? "cursor-grab active:cursor-grabbing" : ""}`}
        style={{ touchAction: "none" }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={src} alt={alt} draggable={false} className="max-w-full max-h-full object-contain" style={style} />
      </div>
      <div className="absolute bottom-3 left-1/2 -translate-x-1/2 rounded-xl bg-black/60 text-white backdrop-blur-sm">
        <ZoomButtons zoom={view.s} onZoom={(f) => zoomAt(f)} />
      </div>
    </div>
  );
}
