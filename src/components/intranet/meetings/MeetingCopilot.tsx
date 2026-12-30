"use client";

import Bold from "../Bold";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  Check,
  ChevronDown,
  ChevronUp,
  Clock,
  GripVertical,
  Pause,
  Play,
  SkipBack,
  SkipForward,
  Sparkles,
} from "lucide-react";
import type { AgendaItem } from "@/lib/meetings";
import { useFloating } from "./useFloating";

const clock = (s: number) => {
  const sign = s < 0 ? "-" : "";
  const a = Math.abs(Math.round(s));
  const m = Math.floor(a / 60);
  const ss = a % 60;
  return `${sign}${m}:${String(ss).padStart(2, "0")}`;
};

/**
 * Copiloto de la reunión: un teleprompter que lleva el orden del día y los tiempos de cada punto.
 * El reloj corre en tu dispositivo; quien dirige la reunión lo usa para marcar el ritmo.
 * Se arrastra desde su encabezado (o desde la pastilla cuando está minimizado) para que no tape a nadie.
 */
export default function MeetingCopilot({
  agenda,
  plannedMinutes,
}: {
  agenda: AgendaItem[];
  plannedMinutes: number | null;
}) {
  const items = useMemo(() => agenda.filter((a) => a.title.trim()), [agenda]);
  const hasAgenda = items.length > 0;
  const totalBudget = plannedMinutes
    ? plannedMinutes * 60
    : hasAgenda
    ? items.reduce((s, a) => s + (a.minutes || 0) * 60, 0)
    : 0;

  const [collapsed, setCollapsed] = useState(false);
  const { attach, style: spot, handle, dragging, wasDragged } = useFloating("pz_copilot_spot");
  const [running, setRunning] = useState(false);
  const [total, setTotal] = useState(0);
  const [per, setPer] = useState<number[]>(() => items.map(() => 0));
  const [current, setCurrent] = useState(0);
  const curRef = useRef(current);
  useEffect(() => {
    curRef.current = current;
  }, [current]);

  useEffect(() => {
    if (!running) return;
    const id = window.setInterval(() => {
      setTotal((t) => t + 1);
      setPer((p) => {
        if (!hasAgenda) return p;
        const next = p.slice();
        next[curRef.current] = (next[curRef.current] || 0) + 1;
        return next;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [running, hasAgenda]);

  const budgetCur = hasAgenda ? (items[current]?.minutes || 0) * 60 : 0;
  const spentCur = per[current] || 0;
  const remainingCur = budgetCur - spentCur;
  const overCur = budgetCur > 0 && remainingCur < 0;
  const overTotal = totalBudget > 0 && total > totalBudget;

  const go = (dir: -1 | 1) => setCurrent((c) => Math.max(0, Math.min(items.length - 1, c + dir)));

  // Nada que mostrar si no hay ni agenda ni duración estimada.
  if (!hasAgenda && !plannedMinutes) return null;

  const accent = overTotal ? "#D98C6A" : "#A7B585";

  if (collapsed) {
    return (
      <div ref={attach} style={spot} className="absolute z-20">
        <button
          type="button"
          onClick={() => !wasDragged() && setCollapsed(false)}
          {...handle}
          className={`flex items-center gap-2 rounded-full bg-[#1A231A]/90 backdrop-blur pl-2 pr-3 py-2 text-xs font-semibold text-[#F5F2ED] shadow-lg border border-[#F5F2ED]/10 select-none ${dragging ? "cursor-grabbing" : "cursor-pointer"}`}
          aria-label="Abrir copiloto"
          title="Toca para abrir; arrastra para mover"
        >
          <GripVertical className="w-4 h-4 text-[#F5F2ED]/45" />
          <Sparkles className="w-4 h-4" style={{ color: accent }} />
          <span className="tabular-nums" style={{ color: overTotal ? accent : undefined }}>
            {clock(total)}
            {totalBudget > 0 && <span className="text-[#F5F2ED]/50"> / {clock(totalBudget)}</span>}
          </span>
          <ChevronDown className="w-4 h-4 text-[#F5F2ED]/60" />
        </button>
      </div>
    );
  }

  return (
    <div ref={attach} style={spot} className="absolute z-20 w-[min(92vw,340px)] flex flex-col rounded-2xl bg-[#121A11]/95 backdrop-blur text-[#F5F2ED] shadow-2xl border border-[#F5F2ED]/10 overflow-hidden">
      <div
        {...handle}
        tabIndex={0}
        role="group"
        aria-label="Copiloto. Arrástralo o usa las flechas para moverlo"
        title="Arrastra para mover"
        className={`shrink-0 flex items-center gap-2 pl-2 pr-3.5 py-2.5 border-b border-[#F5F2ED]/10 select-none ${dragging ? "cursor-grabbing" : "cursor-grab"}`}
      >
        <GripVertical className="w-4 h-4 text-[#F5F2ED]/45" />
        <Sparkles className="w-4 h-4" style={{ color: accent }} />
        <p className="flex-1 text-sm font-semibold">Copiloto</p>
        <button type="button" data-no-drag onClick={() => setCollapsed(true)} className="p-1 rounded-lg hover:bg-[#F5F2ED]/10 cursor-pointer" aria-label="Minimizar copiloto">
          <ChevronUp className="w-4 h-4" />
        </button>
      </div>

      <div className="min-h-0 overflow-y-auto px-3.5 py-3" data-lenis-prevent>
        {/* Reloj total */}
        <div className="flex items-end justify-between">
          <div>
            <p className="text-[11px] uppercase tracking-wide text-[#F5F2ED]/50">Tiempo total</p>
            <p className="text-2xl font-bold tabular-nums" style={{ color: overTotal ? accent : undefined }}>
              {clock(total)}
            </p>
          </div>
          <p className="text-xs text-[#F5F2ED]/55 tabular-nums">
            {totalBudget > 0 ? `de ${clock(totalBudget)}` : "tiempo libre"}
          </p>
        </div>
        {totalBudget > 0 && (
          <div className="mt-2 h-1.5 rounded-full bg-[#F5F2ED]/12 overflow-hidden">
            <div className="h-full rounded-full transition-all" style={{ width: `${Math.min(100, (total / totalBudget) * 100)}%`, background: accent }} />
          </div>
        )}

        {/* Controles */}
        <div className="mt-3 flex items-center gap-2">
          <button
            type="button"
            onClick={() => setRunning((r) => !r)}
            className="flex-1 inline-flex items-center justify-center gap-2 rounded-xl py-2 text-sm font-semibold cursor-pointer"
            style={{ background: running ? "rgba(245,242,237,0.12)" : "#A45D41", color: "#F5F2ED" }}
          >
            {running ? <><Pause className="w-4 h-4" /> Pausar</> : <><Play className="w-4 h-4" /> {total ? "Reanudar" : "Iniciar"}</>}
          </button>
          {hasAgenda && (
            <>
              <button type="button" onClick={() => go(-1)} disabled={current === 0} className="p-2 rounded-xl bg-[#F5F2ED]/10 hover:bg-[#F5F2ED]/20 disabled:opacity-30 cursor-pointer" aria-label="Punto anterior">
                <SkipBack className="w-4 h-4" />
              </button>
              <button type="button" onClick={() => go(1)} disabled={current >= items.length - 1} className="p-2 rounded-xl bg-[#F5F2ED]/10 hover:bg-[#F5F2ED]/20 disabled:opacity-30 cursor-pointer" aria-label="Siguiente punto">
                <SkipForward className="w-4 h-4" />
              </button>
            </>
          )}
        </div>

        {/* Punto actual */}
        {hasAgenda && (
          <>
            <div className="mt-3 rounded-xl p-3" style={{ background: overCur ? "rgba(217,140,106,0.16)" : "rgba(167,181,133,0.14)" }}>
              <div className="flex items-center justify-between text-[11px] text-[#F5F2ED]/60">
                <span>Punto {current + 1} de {items.length}</span>
                {budgetCur > 0 && (
                  <span className="inline-flex items-center gap-1 tabular-nums" style={{ color: overCur ? accent : undefined }}>
                    <Clock className="w-3 h-3" />
                    {overCur ? `+${clock(-remainingCur)}` : clock(remainingCur)}
                  </span>
                )}
              </div>
              <p className="mt-1 text-sm font-semibold leading-snug">{items[current]?.title}</p>
              {budgetCur > 0 && (
                <div className="mt-2 h-1 rounded-full bg-[#F5F2ED]/12 overflow-hidden">
                  <div className="h-full rounded-full" style={{ width: `${Math.min(100, (spentCur / budgetCur) * 100)}%`, background: overCur ? accent : "#A7B585" }} />
                </div>
              )}
              {overCur && <p className="mt-1.5 text-[11px] font-medium" style={{ color: accent }}>Tiempo cumplido — pasa al siguiente punto.</p>}
            </div>

            {/* Lista del orden del día */}
            <ul className="mt-3 space-y-1 max-h-40 overflow-y-auto" data-lenis-prevent>
              {items.map((a, i) => (
                <li key={i}>
                  <button
                    type="button"
                    onClick={() => setCurrent(i)}
                    className={`w-full flex items-center gap-2 px-2 py-1.5 rounded-lg text-left text-xs cursor-pointer ${i === current ? "bg-[#F5F2ED]/12" : "hover:bg-[#F5F2ED]/6"}`}
                  >
                    <span className={`w-5 h-5 shrink-0 rounded-full flex items-center justify-center text-[10px] font-bold ${i < current ? "bg-[#A7B585] text-[#121A11]" : i === current ? "bg-[#A45D41] text-white" : "bg-[#F5F2ED]/12 text-[#F5F2ED]/70"}`}>
                      {i < current ? <Check className="w-3 h-3" /> : i + 1}
                    </span>
                    <span className="flex-1 min-w-0 truncate"><Bold text={a.title} /></span>
                    {a.minutes > 0 && <span className="text-[#F5F2ED]/45 tabular-nums">{a.minutes}m</span>}
                  </button>
                </li>
              ))}
            </ul>
          </>
        )}
      </div>
    </div>
  );
}
