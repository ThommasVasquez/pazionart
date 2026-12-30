"use client";

import { useEffect, useRef, useState } from "react";
import { Check, Hand, X } from "lucide-react";
import { meetingsApi, type MeetingKnock } from "@/lib/meetings";
import { playNotifyChime } from "@/lib/notifySound";

/** Quienes del equipo piden entrar: quien abrió la reunión los acepta o los rechaza. Sin nadie esperando no se ve. */
export default function MeetingKnocks({ id, className = "", sound = false }: { id: string; className?: string; sound?: boolean }) {
  const [knocks, setKnocks] = useState<MeetingKnock[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const known = useRef(new Set<string>());

  useEffect(() => {
    let active = true;
    let timer = 0;
    const tick = async () => {
      try {
        const r = await meetingsApi.knocks(id);
        if (!active) return;
        if (sound && r.knocks.some((k) => !known.current.has(k.userId))) playNotifyChime(true);
        known.current = new Set(r.knocks.map((k) => k.userId));
        setKnocks(r.knocks);
      } catch {
        /* sin internet un momento: se reintenta */
      }
      if (active) timer = window.setTimeout(() => void tick(), 4000);
    };
    void tick();
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [id, sound]);

  const answer = async (userIds: string[], admit: boolean) => {
    setBusy(true);
    setError(null);
    try {
      setKnocks((await meetingsApi.answerKnocks(id, userIds, admit)).knocks);
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo responder.");
    } finally {
      setBusy(false);
    }
  };

  if (!knocks.length) return null;
  const yes = "inline-flex items-center gap-1 px-3 py-2 rounded-lg text-xs font-semibold cursor-pointer disabled:opacity-60 bg-[#8D996E] text-[#121A11] hover:bg-[#9DAA7C]";
  return (
    <div role="alert" className={`rounded-2xl bg-[#1A2219] text-[#F5F2ED] border border-[#D48B6A]/50 shadow-2xl p-3 ${className}`}>
      <div className="flex items-center gap-2 pb-1">
        <Hand className="w-4 h-4 text-[#D48B6A]" />
        <p className="flex-1 text-xs font-semibold">Piden entrar a la reunión</p>
        {knocks.length > 1 && (
          <button type="button" disabled={busy} onClick={() => void answer(knocks.map((k) => k.userId), true)} className={yes}>
            Aceptar a todos
          </button>
        )}
      </div>
      <ul className="max-h-[40vh] overflow-y-auto">
        {knocks.map((k) => (
          <li key={k.userId} className="flex items-center gap-2 py-1.5">
            <span className="flex-1 min-w-0 truncate text-sm">{k.name}</span>
            <button type="button" disabled={busy} onClick={() => void answer([k.userId], false)} className="inline-flex items-center gap-1 px-3 py-2 rounded-lg text-xs font-semibold cursor-pointer disabled:opacity-60 bg-[#F5F2ED]/10 hover:bg-[#F5F2ED]/18">
              <X className="w-3.5 h-3.5" /> Rechazar
            </button>
            <button type="button" disabled={busy} onClick={() => void answer([k.userId], true)} className={yes}>
              <Check className="w-3.5 h-3.5" /> Aceptar
            </button>
          </li>
        ))}
      </ul>
      {error && <p className="pt-1 text-xs text-red-300">{error}</p>}
    </div>
  );
}
