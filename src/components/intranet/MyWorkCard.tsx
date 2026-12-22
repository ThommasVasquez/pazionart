"use client";

import { useEffect, useState } from "react";
import { AlertTriangle, CalendarClock, CheckCircle2, ChevronDown, Clock, Loader2, Palmtree, Plus, Scale } from "lucide-react";
import { intranetFetch, type MyWorkSummary } from "@/lib/intranet";
import { NoveltyForm, PAYROLL_CHANGED_EVENT, type Tone } from "./PayrollPeriods";

const num = (n: number) => n.toLocaleString("es-CO", { maximumFractionDigits: 2 });
const plural = (n: number, one: string, many: string) => `${num(n)} ${n === 1 ? one : many}`;

function fmtDate(iso: string) {
  return new Date(iso + "T12:00:00Z").toLocaleDateString("es-CO", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
}

function daysBetween(fromIso: string, toIso: string) {
  return Math.round((Date.parse(toIso) - Date.parse(fromIso)) / 86400000);
}

function serviceText(s: MyWorkSummary["service"]) {
  const parts = [s.years && plural(s.years, "año", "años"), s.months && plural(s.months, "mes", "meses"), s.days && plural(s.days, "día", "días")].filter(Boolean) as string[];
  if (parts.length === 0) return "Empieza hoy";
  return parts.length === 1 ? parts[0] : `${parts.slice(0, -1).join(", ")} y ${parts[parts.length - 1]}`;
}

const STATUS: Record<"pendiente" | "aprobada" | "rechazada", { label: string; cls: string }> = {
  pendiente: { label: "Por aprobar", cls: "text-[#E2B862] bg-[#E2B862]/12" },
  aprobada: { label: "Aprobadas", cls: "text-emerald-500 bg-emerald-500/12" },
  rechazada: { label: "No aprobadas", cls: "text-red-400 bg-red-500/12" },
};

/** Días laborados, turnos y vacaciones según el Código Sustantivo del Trabajo. */
export function MyWorkCard({ tone }: { tone: Tone }) {
  const [data, setData] = useState<MyWorkSummary | null | undefined>(undefined);
  const [error, setError] = useState<string | null>(null);
  const [asking, setAsking] = useState(false);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    let active = true;
    intranetFetch<{ summary: MyWorkSummary | null }>("/api/payroll/me/summary")
      .then((d) => active && setData(d.summary))
      .catch((e: Error) => active && setError(e.message));
    return () => {
      active = false;
    };
  }, [tick]);

  if (error) return <div className="p-3 rounded-xl bg-red-500/12 border border-red-500/25 text-xs text-red-400">{error}</div>;
  if (data === undefined)
    return (
      <div className={`flex items-center gap-2 text-sm ${tone.muted}`}>
        <Loader2 className="w-4 h-4 animate-spin" /> Cargando tus días…
      </div>
    );
  if (!data) return null;

  const v = data.vacations;
  const tile = `rounded-2xl border p-4 ${tone.surface}`;
  const label = `text-[11px] uppercase tracking-wider ${tone.muted}`;

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <p className="text-sm font-semibold">Mis días laborados</p>
        <div className="grid gap-3 sm:grid-cols-3">
          <div className={tile}>
            <p className={label}>Tiempo de servicio</p>
            <p className="text-lg font-semibold mt-1">{serviceText(data.service)}</p>
            <p className={`text-[11px] ${tone.muted}`}>
              Desde el {fmtDate(data.startDate)}
              {data.exitDate ? ` hasta el ${fmtDate(data.exitDate)}` : ""}
            </p>
          </div>
          {data.contractType !== "prestacion" && (
            <div className={tile}>
              <p className={label}>Días para prestaciones</p>
              <p className="text-lg font-semibold mt-1 tabular-nums">{plural(data.days360, "día", "días")}</p>
              <p className={`text-[11px] ${tone.muted}`}>
                Cuenta de la ley: meses de 30 días
                {data.unpaidDays > 0 ? ` · se descuentan ${plural(data.unpaidDays, "día", "días")} de licencias no pagadas o ausencias` : ""}
              </p>
            </div>
          )}
          <div className={tile}>
            <p className={label}>Turnos este mes</p>
            {data.shifts.total.days === 0 ? (
              <>
                <p className="text-lg font-semibold mt-1">Sin turnos</p>
                <p className={`text-[11px] ${tone.muted}`}>Aparecen cuando Dirección publica los turnos.</p>
              </>
            ) : (
              <>
                <p className="text-lg font-semibold mt-1 inline-flex items-center gap-2 tabular-nums">
                  <Clock className="w-4 h-4 text-[#8D996E]" /> {plural(data.shifts.month.days, "día", "días")} · {num(data.shifts.month.hours)} h
                </p>
                <p className={`text-[11px] ${tone.muted}`}>
                  En {data.today.slice(0, 4)}: {plural(data.shifts.year.days, "día", "días")} · {num(data.shifts.year.hours)} h programadas
                </p>
              </>
            )}
          </div>
        </div>
      </div>

      {data.contractType === "prestacion" ? (
        <p className={`text-xs ${tone.muted}`}>
          Tu contrato es de prestación de servicios: no genera vacaciones ni prestaciones sociales de ley.
        </p>
      ) : (
        v && (
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-3">
              <p className="text-sm font-semibold">Mis vacaciones</p>
              <button
                type="button"
                onClick={() => setAsking(true)}
                className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#A45D41] hover:bg-[#bd7356] text-[#F5F2ED] text-xs font-semibold cursor-pointer"
              >
                <Plus className="w-4 h-4" /> Pedir vacaciones
              </button>
            </div>
            <div className={`${tile} space-y-4`}>
              <div>
                <p className="text-2xl font-semibold inline-flex items-center gap-2 tabular-nums">
                  <Palmtree className="w-5 h-5 text-[#8D996E]" /> {plural(Math.max(0, v.pending), "día hábil", "días hábiles")}
                </p>
                <p className={`text-xs ${tone.muted}`}>acumulados a hoy y sin tomar</p>
              </div>

              {v.hasRight ? (
                <p className="text-sm inline-flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 mt-0.5 shrink-0 text-emerald-500" />
                  <span>
                    Ya cumpliste {plural(v.yearsCompleted, "año", "años")} de servicio.{" "}
                    {v.completeDays > 0
                      ? `Tienes derecho a ${plural(v.completeDays, "día hábil", "días hábiles")} de vacaciones.`
                      : "Ya tomaste los días de tus años completos; sigues acumulando para el próximo."}
                  </span>
                </p>
              ) : (
                <p className="text-sm inline-flex items-start gap-2">
                  <CalendarClock className="w-4 h-4 mt-0.5 shrink-0 text-[#D48B6A]" />
                  <span>
                    Cumples tu primer año el {fmtDate(v.rightFrom)}
                    {daysBetween(data.today, v.rightFrom) > 0 ? ` (faltan ${plural(daysBetween(data.today, v.rightFrom), "día", "días")})` : ""}. Desde ese
                    día tienes derecho a 15 días hábiles. Antes, solo si Dirección acepta dártelas por adelantado.
                  </span>
                </p>
              )}

              <div className="space-y-1.5">
                <div className={`flex justify-between gap-3 text-[11px] ${tone.muted}`}>
                  <span>Próximos 15 días</span>
                  <span className="tabular-nums">{num(Math.round(v.progress * 15 * 100) / 100)} de 15</span>
                </div>
                <div className="h-2 rounded-full bg-[#8D996E]/15 overflow-hidden" role="progressbar" aria-valuemin={0} aria-valuemax={15} aria-valuenow={Math.round(v.progress * 15)}>
                  <div className="h-full rounded-full bg-[#8D996E]" style={{ width: `${Math.max(2, v.progress * 100)}%` }} />
                </div>
                <p className={`text-[11px] ${tone.muted}`}>Se completan el {fmtDate(v.nextYearAt)}.</p>
              </div>

              <div className="grid grid-cols-3 gap-2 text-center">
                {[
                  ["Ganados", v.earned],
                  ["Tomados", v.taken],
                  ["Por aprobar", v.requested],
                ].map(([k, n]) => (
                  <div key={k as string} className="rounded-xl bg-[#8D996E]/8 px-2 py-2">
                    <p className="text-base font-semibold tabular-nums">{num(n as number)}</p>
                    <p className={`text-[11px] ${tone.muted}`}>{k}</p>
                  </div>
                ))}
              </div>

              {v.overAccumulated && (
                <p className="text-xs inline-flex items-start gap-2 p-3 rounded-xl bg-[#E2B862]/12 text-[#E2B862]">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  Tienes más de dos años de vacaciones acumuladas, el máximo que permite la ley. Habla con Dirección para programarlas.
                </p>
              )}

              {v.history.length > 0 && (
                <div className="space-y-1.5">
                  <p className={label}>Tus solicitudes</p>
                  {v.history.map((h) => (
                    <div key={h.id} className="flex items-center justify-between gap-3 text-sm">
                      <span>
                        {fmtDate(h.from)}
                        {h.to && h.to !== h.from ? ` al ${fmtDate(h.to)}` : ""} · {plural(h.days, "día", "días")}
                      </span>
                      <span className={`text-[11px] px-2 py-0.5 rounded-full ${STATUS[h.status].cls}`}>{STATUS[h.status].label}</span>
                    </div>
                  ))}
                </div>
              )}

              <details className="group">
                <summary className={`list-none cursor-pointer inline-flex items-center gap-1.5 text-xs font-semibold ${tone.muted}`}>
                  <Scale className="w-3.5 h-3.5" /> Lo que dice la ley
                  <ChevronDown className="w-3.5 h-3.5 transition-transform group-open:rotate-180" />
                </summary>
                <ul className={`mt-2 space-y-1.5 text-xs leading-relaxed list-disc pl-5 ${tone.muted}`}>
                  <li>Por cada año de trabajo tienes 15 días hábiles de vacaciones pagadas. Domingos y festivos no se cuentan (Código Sustantivo del Trabajo, art. 186).</li>
                  <li>Dirección fija la fecha dentro del año siguiente, por su cuenta o porque tú las pides, y te avisa con 15 días de anticipación (art. 187).</li>
                  <li>Se pueden acumular hasta dos años, pero cada año debes descansar al menos 6 días hábiles seguidos (art. 190).</li>
                  <li>Si lo pides y lo acuerdan por escrito, hasta la mitad se puede pagar en dinero (art. 189).</li>
                  <li>Si el contrato termina antes de que las tomes, se pagan los días acumulados, también los de un año incompleto.</li>
                  <li>Las licencias no remuneradas y las ausencias no cuentan como tiempo trabajado.</li>
                </ul>
              </details>
            </div>
          </div>
        )
      )}

      {asking && (
        <NoveltyForm
          tone={tone}
          selfService
          initialType="vacaciones"
          onClose={() => setAsking(false)}
          onSaved={() => {
            setAsking(false);
            setTick((t) => t + 1);
            window.dispatchEvent(new Event(PAYROLL_CHANGED_EVENT));
          }}
        />
      )}
    </div>
  );
}
