"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Check, ChevronDown, Clock, Eye, RotateCcw, X } from "lucide-react";
import { formatDateTimeBogota, intranetFetch, type GuestChange } from "@/lib/intranet";

const STATUS: Record<GuestChange["status"], string> = {
  pendiente: "Por aprobar",
  aplicando: "Por aprobar",
  aprobado: "Aprobado",
  rechazado: "No aprobado",
  error: "No se pudo aplicar",
  vencido: "Ya no aplica",
};
/** Los que esperaban la última vez que se miró: así se avisa una sola vez cuando los deciden. */
const WAITING_KEY = "pz_guest_waiting";
const isWaiting = (c: GuestChange) => c.status === "pendiente" || c.status === "aplicando";

/** Franja del modo invitado: qué es esto, y qué pasó con los cambios que hizo la persona. */
export default function GuestBanner({ isLight, onRefresh }: { isLight: boolean; onRefresh: () => void }) {
  const [changes, setChanges] = useState<GuestChange[]>([]);
  const [open, setOpen] = useState(false);
  const [toast, setToast] = useState<{ text: string; refresh: boolean } | null>(null);
  const timer = useRef(0);

  const say = useCallback((text: string, refresh: boolean) => {
    window.clearTimeout(timer.current);
    setToast({ text, refresh });
    timer.current = window.setTimeout(() => setToast(null), refresh ? 15000 : 6000);
  }, []);

  const load = useCallback(async () => {
    try {
      const r = await intranetFetch<{ changes: GuestChange[] }>("/api/guest-mode/changes");
      setChanges(r.changes);
      const before = new Set<string>(JSON.parse(sessionStorage.getItem(WAITING_KEY) || "[]"));
      sessionStorage.setItem(WAITING_KEY, JSON.stringify(r.changes.filter(isWaiting).map((c) => c.id)));
      const decided = r.changes.filter((c) => before.has(c.id) && !isWaiting(c));
      if (decided.length === 1) say(`${STATUS[decided[0].status]}. ${decided[0].title}`, decided[0].status === "aprobado");
      else if (decided.length) say(`Ya revisaron ${decided.length} de tus cambios.`, decided.some((c) => c.status === "aprobado"));
    } catch {
      // Sin conexión: se intenta en la próxima vuelta.
    }
  }, [say]);

  const waiting = changes.filter(isWaiting).length;
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- la lista llega del servidor
    void load();
    const onPending = () => {
      say("Tu cambio quedó por aprobar.", false);
      void load();
    };
    window.addEventListener("pz-guest-pending", onPending);
    return () => {
      window.removeEventListener("pz-guest-pending", onPending);
      window.clearTimeout(timer.current);
    };
  }, [load, say]);
  useEffect(() => {
    if (!waiting) return;
    const every = window.setInterval(() => document.visibilityState === "visible" && void load(), 15000);
    return () => window.clearInterval(every);
  }, [waiting, load]);

  return (
    <>
      <section aria-label="Modo invitado" className={`mb-5 rounded-xl border px-4 py-2.5 text-xs leading-relaxed ${isLight ? "border-[#8D996E]/40 bg-[#8D996E]/12" : "border-[#8D996E]/30 bg-[#8D996E]/12"}`}>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
          <Eye className="w-4 h-4 shrink-0 text-[#8D996E]" />
          <p className="flex-1 min-w-[220px]">
            <strong>Modo invitado.</strong> Todo lo que ves es inventado. Lo que crees, cambies o borres se aplica cuando Pazionart lo apruebe. No escribas datos reales: otros invitados también los verían. Pazionart ve cuándo entras, qué secciones abres y qué intentas cambiar.
          </p>
          {changes.length > 0 && (
            <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-semibold cursor-pointer bg-[#8D996E]/20 hover:bg-[#8D996E]/30">
              {waiting ? `${waiting} por aprobar` : "Mis cambios"} <ChevronDown className={`w-3.5 h-3.5 transition-transform ${open ? "rotate-180" : ""}`} />
            </button>
          )}
        </div>
        {open && (
          <ul className="mt-2 max-h-64 overflow-y-auto divide-y divide-[#8D996E]/20">
            {changes.map((c) => (
              <li key={c.id} className="py-2 flex items-start gap-2.5">
                {isWaiting(c) ? <Clock className="w-3.5 h-3.5 mt-0.5 shrink-0 text-amber-500" /> : c.status === "aprobado" ? <Check className="w-3.5 h-3.5 mt-0.5 shrink-0 text-emerald-500" /> : <X className="w-3.5 h-3.5 mt-0.5 shrink-0 text-red-400" />}
                <span className="flex-1 min-w-0 break-words">
                  {c.title}
                  {c.result && <span className="block opacity-75">{c.result}</span>}
                </span>
                <span className="shrink-0 text-right">
                  <span className="font-semibold">{STATUS[c.status]}</span>
                  <span className="block opacity-70">{formatDateTimeBogota(c.decidedAt || c.createdAt)}</span>
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
      <div aria-live="polite" className="fixed inset-x-0 bottom-0 z-[290] flex justify-center px-4 pb-[calc(1.25rem+env(safe-area-inset-bottom))] pointer-events-none">
        {toast && (
          <div className="pointer-events-auto flex items-center gap-3 rounded-xl bg-[#1A2219] text-[#F5F2ED] shadow-2xl px-4 py-3 text-xs max-w-md">
            <span className="min-w-0 break-words">{toast.text}</span>
            {toast.refresh && (
              <button
                type="button"
                onClick={() => {
                  setToast(null);
                  onRefresh();
                }}
                className="shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#A45D41] hover:bg-[#8E4F37] font-semibold cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" /> Ver
              </button>
            )}
            <button type="button" onClick={() => setToast(null)} aria-label="Cerrar aviso" className="shrink-0 p-1 rounded-lg cursor-pointer hover:bg-white/10">
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </div>
    </>
  );
}
