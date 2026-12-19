"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";

interface Props {
  onRefresh: () => Promise<unknown> | void;
  isLight: boolean;
  children: ReactNode;
}

const PULL_THRESHOLD = 72;
const MAX_PULL = 120;
const HOLD = 76;

/** Trazos del símbolo Pazionart (viewBox 0 0 1080 1080). Se dibujan en orden: hojas → pétalos → corazón. */
const PARTS: Array<{ d: string; tone: "leaf" | "petal" | "heart"; from: number; to: number }> = [
  { tone: "leaf", from: 0, to: 0.42, d: "M35.7,816c23-46.4,72.8-91.4,114.6-121.1C198,661,255.5,639,313.9,640.5c75,1.9,144.4,41.9,200,92.2c-35.9,30.4-85.7,38.5-132.8,37.6s-93.8-9.6-140.8-8C166.3,764.8,105.5,798.5,35.7,816z" },
  { tone: "leaf", from: 0.04, to: 0.46, d: "M1044.3,816c-23-46.4-72.8-91.4-114.6-121.1C882,661,824.5,639,766.1,640.5c-75,1.9-144.4,41.9-200,92.2c35.9,30.4,85.7,38.5,132.8,37.6s93.8-9.6,140.8-8C913.7,764.8,974.5,798.5,1044.3,816z" },
  { tone: "petal", from: 0.26, to: 0.68, d: "M440,622.6c-0.6-1.3-40.8-3.2-45.5-4.2c-15.8-3.3-31.2-8.5-45.8-15.2c-30-13.9-57-34.8-77.5-60.8c-24.4-31-43.1-66.3-56-103.6c-6.3-18.2-11.2-36.9-14.8-55.8c-2.4-12.5-11.1-40.4-2.9-51.8c8.7-12,32.6-6.2,43.7-0.7c12.2,5.9,22.3,15.3,31.9,24.9C347.2,430.5,394.3,527.5,440,622.6z" },
  { tone: "petal", from: 0.3, to: 0.72, d: "M639.9,622.6c0.6-1.3,40.8-3.2,45.5-4.2c15.8-3.3,31.2-8.5,45.8-15.2c30-13.9,57-34.8,77.5-60.8c24.4-31,43.1-66.3,56-103.6c6.3-18.2,11.2-36.9,14.8-55.8c2.4-12.5,11.1-40.4,2.9-51.8c-8.7-12-32.6-6.2-43.7-0.7c-12.2,5.9-22.3,15.3-31.9,24.9C732.7,430.5,685.6,527.5,639.9,622.6z" },
  { tone: "heart", from: 0.48, to: 1, d: "M540,309.1c41.5-63.2,104-41.5,104-41.5c120.3,52.4,36.9,178.8,36.9,178.8C643,513.3,547.2,728.2,547.2,728.2l-7.2,16.3l-7.2-16.3c0,0-95.7-214.9-133.7-281.8c0,0-83.4-126.4,36.9-178.8C436,267.6,498.5,245.9,540,309.1z" },
];

/** ¿El dedo empezó dentro de algo que tiene su propio scroll (un modal, una lista) que no está arriba del todo? */
function insideScrolledOrFixed(target: EventTarget | null, root: HTMLElement): boolean {
  let el = target instanceof Element ? target : null;
  while (el && el !== root) {
    const cs = getComputedStyle(el);
    if (cs.position === "fixed") return true;
    if ((cs.overflowY === "auto" || cs.overflowY === "scroll") && el.scrollHeight > el.clientHeight && el.scrollTop > 0) return true;
    el = el.parentElement;
  }
  return false;
}

/**
 * Deslizar hacia abajo para actualizar (en el celular). Al jalar, el símbolo de Pazionart se dibuja trazo a trazo
 * y se llena al llegar al punto de soltar; mientras actualiza, una luz recorre sus contornos y late.
 */
export default function PullToRefresh({ onRefresh, isLight, children }: Props) {
  const wrapperRef = useRef<HTMLDivElement>(null);
  const [pull, setPull] = useState(0);
  const [refreshing, setRefreshing] = useState(false);
  const [dragging, setDragging] = useState(false);
  const onRefreshRef = useRef(onRefresh);
  const hapticLabelRef = useRef<HTMLLabelElement>(null);
  const hapticInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    onRefreshRef.current = onRefresh;
  }, [onRefresh]);

  // iOS 17.4+ convierte un checkbox con el atributo `switch` en un interruptor nativo que vibra al tocarlo.
  useEffect(() => {
    hapticInputRef.current?.setAttribute("switch", "");
  }, []);

  useEffect(() => {
    const el = wrapperRef.current;
    if (!el) return;
    let startY: number | null = null;
    let startX = 0;
    let current = 0;
    let busy = false;
    let lastStep = 0;

    const haptic = (snap: boolean, step = 0) => {
      try {
        if (typeof navigator.vibrate === "function") {
          navigator.vibrate(snap ? [16, 26, 22] : Math.min(15, Math.round(3 + step * 1.6)));
          return;
        }
        hapticLabelRef.current?.click();
        if (snap) window.setTimeout(() => hapticLabelRef.current?.click(), 55);
      } catch {
        /* sin vibración */
      }
    };
    const scrollTop = () => window.scrollY || document.scrollingElement?.scrollTop || 0;

    const onStart = (e: TouchEvent) => {
      if (busy || e.touches.length > 1 || scrollTop() > 2 || insideScrolledOrFixed(e.target, el)) {
        startY = null;
        return;
      }
      startY = e.touches[0].clientY;
      startX = e.touches[0].clientX;
      lastStep = 0;
      setDragging(true);
    };
    const onMove = (e: TouchEvent) => {
      if (busy || startY === null) return;
      const dy = e.touches[0].clientY - startY;
      const dx = Math.abs(e.touches[0].clientX - startX);
      if (dx > dy && current === 0) {
        startY = null;
        setDragging(false);
        return;
      }
      if (dy > 0 && scrollTop() <= 2) {
        current = Math.min(MAX_PULL, Math.pow(dy, 0.82) * 1.32);
        setPull(current);
        const step = Math.floor(Math.min(1, Math.max(0, (current - 6) / (PULL_THRESHOLD - 6))) * 8);
        if (step > lastStep) haptic(step >= 8, step);
        lastStep = step;
        if (current > 8 && e.cancelable) e.preventDefault();
      } else if (current > 0) {
        current = 0;
        lastStep = 0;
        setPull(0);
      }
    };
    const onEnd = async () => {
      if (startY === null || busy) return;
      startY = null;
      setDragging(false);
      if (current < PULL_THRESHOLD) {
        current = 0;
        setPull(0);
        return;
      }
      haptic(true);
      busy = true;
      setRefreshing(true);
      current = HOLD;
      setPull(HOLD);
      try {
        await Promise.all([Promise.resolve(onRefreshRef.current()), new Promise((r) => setTimeout(r, 950))]);
      } catch {
        /* cada sección muestra su propio error */
      } finally {
        busy = false;
        current = 0;
        setRefreshing(false);
        setPull(0);
      }
    };

    el.addEventListener("touchstart", onStart, { passive: true });
    el.addEventListener("touchmove", onMove, { passive: false });
    el.addEventListener("touchend", onEnd, { passive: true });
    el.addEventListener("touchcancel", onEnd, { passive: true });
    return () => {
      el.removeEventListener("touchstart", onStart);
      el.removeEventListener("touchmove", onMove);
      el.removeEventListener("touchend", onEnd);
      el.removeEventListener("touchcancel", onEnd);
    };
  }, []);

  const progress = refreshing ? 1 : Math.min(1, Math.max(0, (pull - 6) / (PULL_THRESHOLD - 6)));
  const fillAlpha = refreshing ? 0.9 : Math.min(1, Math.max(0, (progress - 0.62) / 0.38));
  const colors = { leaf: "#8D996E", petal: "#A45D41", heart: isLight ? "#3E4A2C" : "#F5F2ED" };

  return (
    <div ref={wrapperRef} className="relative w-full">
      <label ref={hapticLabelRef} htmlFor="ptr-haptic" aria-hidden="true" className="fixed top-0 left-0 w-10 h-6 opacity-[0.001] pointer-events-none -z-10">
        <input id="ptr-haptic" ref={hapticInputRef} type="checkbox" tabIndex={-1} readOnly className="w-10 h-6" />
      </label>
      <style>{`
        @keyframes pz-ptr-trace { from { stroke-dashoffset: 100; } to { stroke-dashoffset: 0; } }
        @keyframes pz-ptr-beat {
          0%, 100% { transform: scale(1); filter: drop-shadow(0 0 6px rgba(164,93,65,0.25)); }
          14% { transform: scale(1.08); filter: drop-shadow(0 0 12px rgba(164,93,65,0.5)); }
          24% { transform: scale(1.01); }
          34% { transform: scale(1.11); filter: drop-shadow(0 0 14px rgba(141,153,110,0.55)); }
          50% { transform: scale(1); }
        }
        .pz-ptr-active path { animation: pz-ptr-trace 0.9s linear infinite; fill-opacity: 0.22 !important; }
        .pz-ptr-active { animation: pz-ptr-beat 1.2s ease-in-out infinite; }
      `}</style>

      <div
        role="status"
        aria-live="polite"
        aria-label={refreshing ? "Actualizando" : undefined}
        className="w-full overflow-hidden flex items-center justify-center pointer-events-none select-none"
        style={{
          height: `${pull}px`,
          opacity: Math.min(1, pull / 24),
          transition: dragging ? "none" : "height 0.38s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.25s ease",
        }}
      >
        <div
          className={refreshing ? "pz-ptr-active" : ""}
          style={{
            transform: refreshing ? undefined : `scale(${0.82 + progress * 0.18}) rotate(${(1 - progress) * -12}deg)`,
            filter: !refreshing && progress >= 0.98 ? "drop-shadow(0 0 10px rgba(164,93,65,0.4))" : undefined,
            transition: dragging ? "none" : "transform 0.25s ease",
          }}
        >
          <svg viewBox="20 240 1040 600" className="w-[76px] h-[44px] overflow-visible" aria-hidden="true">
            {PARTS.map((part, i) => {
              const p = refreshing ? 1 : Math.min(1, Math.max(0, (progress - part.from) / (part.to - part.from)));
              const color = colors[part.tone];
              return (
                <path
                  key={i}
                  d={part.d}
                  pathLength={100}
                  style={{
                    stroke: color,
                    strokeWidth: 18,
                    strokeLinecap: "round",
                    strokeLinejoin: "round",
                    strokeDasharray: refreshing ? "30 70" : "100",
                    strokeDashoffset: refreshing ? undefined : (1 - p) * 100,
                    fill: color,
                    fillOpacity: fillAlpha,
                    animationDelay: refreshing ? `${i * -0.18}s` : undefined,
                    transition: dragging ? "fill-opacity 0.12s ease" : "stroke-dashoffset 0.25s ease, fill-opacity 0.25s ease",
                  }}
                />
              );
            })}
          </svg>
        </div>
      </div>

      {children}
    </div>
  );
}
