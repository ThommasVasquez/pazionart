"use client";

import { useEffect, useRef } from "react";
import { CheckCircle2, Loader2 } from "lucide-react";
import type { TaskRelay } from "@/lib/intranet";

/** Botón para dar una tarea por terminada (en la lista, en los adjuntos y en la secuencia). */
export function FinishTaskButton({ title, busy, onFinish }: { title: string; busy: boolean; onFinish: () => void }) {
  return (
    <button
      type="button"
      onClick={onFinish}
      disabled={busy}
      aria-label={`Terminar: ${title}`}
      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-600 text-white text-[11px] font-semibold cursor-pointer disabled:opacity-50"
    >
      {busy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <CheckCircle2 className="w-3.5 h-3.5" />} Terminar
    </button>
  );
}

/** Confirmación en pantalla: qué se terminó y a quién le toca ahora. */
export function doneMessage(title: string, relay?: TaskRelay | null, assignedBy?: string | null) {
  const base = `Listo: «${title}» quedó terminada.`;
  if (relay?.finished) return `${base} Con esto se completó la secuencia «${relay.name}».`;
  if (relay) return `${base} Ahora sigue ${relay.nextName || "el equipo"} con «${relay.nextTitle}».`;
  return assignedBy ? `${base} Le avisamos a ${assignedBy}.` : base;
}

/** Vuelve a consultar cada 30 s y al regresar a la pestaña (si falla, se queda con lo que había). */
export function useLiveRefresh(load: () => Promise<void>) {
  const ref = useRef(load);
  useEffect(() => {
    ref.current = load;
  });
  useEffect(() => {
    const tick = () => {
      if (document.visibilityState === "visible") void ref.current().catch(() => {});
    };
    const timer = window.setInterval(tick, 30_000);
    document.addEventListener("visibilitychange", tick);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", tick);
    };
  }, []);
}
