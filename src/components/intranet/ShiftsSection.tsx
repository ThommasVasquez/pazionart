"use client";

import { useEffect, useState } from "react";
import { ChevronLeft, ChevronRight, Copy, Loader2, Plus, Send, Trash2, X } from "lucide-react";
import { intranetFetch, payrollPeriodLabel, payrollPeriodOf, shiftPayrollPeriod } from "@/lib/intranet";

interface Shift {
  id: string;
  employeeId: string;
  date: string;
  start: string;
  end: string;
  breakMinutes: number;
  area: string;
  notes: string;
  minutes: number;
}

type Bucket = "ordinario" | "recargo_nocturno" | "dominical_diurno" | "dominical_nocturno" | "extra_diurna" | "extra_nocturna" | "extra_dominical_diurna" | "extra_dominical_nocturna";

interface WeekData {
  today: string;
  week: string;
  days: Array<{ date: string; holiday: string | null }>;
  nightStart: number;
  canEdit: boolean;
  canPayroll: boolean;
  myEmployeeId: string | null;
  areas: Record<string, string>;
  employees: Array<{ id: string; name: string; jobTitle: string; contractType: string; userId: string | null }>;
  shifts: Shift[];
  summary: Record<string, Record<Bucket, number> & { weeklyHours: number }>;
}

const BUCKET_LABELS: Record<Bucket, string> = {
  ordinario: "Ordinarias",
  recargo_nocturno: "Recargo nocturno",
  dominical_diurno: "Dominical/festivo diurno",
  dominical_nocturno: "Dominical/festivo nocturno",
  extra_diurna: "Extra diurna",
  extra_nocturna: "Extra nocturna",
  extra_dominical_diurna: "Extra dominical diurna",
  extra_dominical_nocturna: "Extra dominical nocturna",
};

function addDays(iso: string, n: number) {
  const d = new Date(iso + "T12:00:00Z");
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

const hrs = (min: number) => `${Math.round((min / 60) * 10) / 10} h`;

function ShiftForm({
  data,
  initial,
  isLight,
  onClose,
  onSaved,
}: {
  data: WeekData;
  initial: Partial<Shift> & { employeeId: string; date: string };
  isLight: boolean;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [start, setStart] = useState(initial.start || "08:00");
  const [end, setEnd] = useState(initial.end || "16:00");
  const [breakMin, setBreakMin] = useState(String(initial.breakMinutes ?? 60));
  const [area, setArea] = useState(initial.area || "general");
  const [notes, setNotes] = useState(initial.notes || "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const muted = isLight ? "text-[#1A2219]/60" : "text-[#F5F2ED]/55";
  const field = `w-full rounded-lg border px-3 py-2 text-sm focus:outline-none ${isLight ? "bg-white border-[#1A2219]/15 text-[#1A2219]" : "bg-[#0F150E] border-[#8D996E]/20 text-[#F5F2ED] [color-scheme:dark]"}`;
  const emp = data.employees.find((e) => e.id === initial.employeeId);

  const save = async () => {
    setBusy(true);
    setError(null);
    try {
      const body = JSON.stringify({ employeeId: initial.employeeId, date: initial.date, start, end, breakMinutes: Number(breakMin) || 0, area, notes });
      if (initial.id) await intranetFetch(`/api/shifts/${initial.id}`, { method: "PATCH", body });
      else await intranetFetch("/api/shifts", { method: "POST", body });
      onSaved();
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  };

  const remove = async () => {
    if (!initial.id) return;
    setBusy(true);
    await intranetFetch(`/api/shifts/${initial.id}`, { method: "DELETE" }).catch((e: Error) => setError(e.message));
    onSaved();
  };

  const label = (t: string) => <span className={`block text-[11px] mb-1 ${muted}`}>{t}</span>;
  const overnight = end <= start;

  return (
    <div className="fixed inset-0 z-[120] flex items-start sm:items-center justify-center p-3 bg-black/60 backdrop-blur-sm" role="dialog" aria-modal="true" aria-label="Turno">
      <div className={`w-full max-w-md rounded-2xl border p-5 space-y-4 ${isLight ? "bg-[#FBFAF6] border-[#1A2219]/10 text-[#1A2219]" : "bg-[#151D14] border-[#8D996E]/20 text-[#F5F2ED]"}`}>
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-lg font-semibold font-sans">{initial.id ? "Editar turno" : "Nuevo turno"}</p>
            <p className={`text-xs ${muted}`}>
              {emp?.name} ·{" "}
              {new Date(initial.date + "T12:00:00Z").toLocaleDateString("es-CO", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" })}
            </p>
          </div>
          <button type="button" onClick={onClose} aria-label="Cerrar" className="p-1.5 rounded-lg hover:bg-[#8D996E]/15 cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="grid grid-cols-3 gap-3">
          <label className="block">
            {label("Entrada")}
            <input type="time" value={start} onChange={(e) => setStart(e.target.value)} className={field} />
          </label>
          <label className="block">
            {label("Salida")}
            <input type="time" value={end} onChange={(e) => setEnd(e.target.value)} className={field} />
          </label>
          <label className="block">
            {label("Descanso (min)")}
            <input inputMode="numeric" value={breakMin} onChange={(e) => setBreakMin(e.target.value.replace(/\D/g, ""))} className={field} />
          </label>
        </div>
        {overnight && <p className="text-[11px] text-amber-500">Termina al día siguiente.</p>}
        <label className="block">
          {label("Área")}
          <select value={area} onChange={(e) => setArea(e.target.value)} className={field}>
            {Object.entries(data.areas).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
        </label>
        <label className="block">
          {label("Nota")}
          <input value={notes} onChange={(e) => setNotes(e.target.value)} className={field} placeholder="Opcional" />
        </label>
        {error && <p className="text-xs text-red-400">{error}</p>}
        <div className="flex items-center gap-2">
          {initial.id && (
            <button type="button" onClick={() => void remove()} className="inline-flex items-center gap-1 text-xs text-red-400 cursor-pointer">
              <Trash2 className="w-3.5 h-3.5" /> Borrar
            </button>
          )}
          <button type="button" onClick={onClose} className={`ml-auto px-4 py-2 text-xs font-semibold cursor-pointer ${muted}`}>
            Cancelar
          </button>
          <button type="button" disabled={busy} onClick={() => void save()} className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#A45D41] hover:bg-[#bd7356] text-[#F5F2ED] text-xs font-semibold cursor-pointer disabled:opacity-50">
            {busy && <Loader2 className="w-3.5 h-3.5 animate-spin" />} Guardar
          </button>
        </div>
      </div>
    </div>
  );
}

function PayrollTab({ isLight, today }: { isLight: boolean; today: string }) {
  const [period, setPeriod] = useState(payrollPeriodOf(today));
  const [rows, setRows] = useState<Array<{ employeeId: string; name: string; shifts: number; hours: Partial<Record<Bucket, number>> }> | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const muted = isLight ? "text-[#1A2219]/60" : "text-[#F5F2ED]/55";
  const surface = isLight ? "bg-white border-[#1A2219]/10 text-[#1A2219]" : "bg-[#1B251A] border-[#8D996E]/15 text-[#F5F2ED]";

  useEffect(() => {
    let active = true;
    intranetFetch<{ result: NonNullable<typeof rows> }>(`/api/shifts/payroll?period=${period}`)
      .then((d) => active && setRows(d.result))
      .catch((e: Error) => active && setMsg(e.message));
    return () => {
      active = false;
    };
  }, [period]);

  const cols = (Object.keys(BUCKET_LABELS) as Bucket[]).filter((k) => (rows || []).some((r) => (r.hours[k] || 0) > 0));

  const push = async () => {
    if (!window.confirm("Se reemplazan las novedades que ya se habían generado desde turnos en esta quincena. ¿Continuar?")) return;
    setBusy(true);
    setMsg(null);
    try {
      const d = await intranetFetch<{ created: number }>(`/api/shifts/payroll?period=${period}`, { method: "POST" });
      setMsg(`Listo: ${d.created} novedades aprobadas en Nómina → Novedades.`);
    } catch (e) {
      setMsg((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" onClick={() => { setRows(null); setPeriod(shiftPayrollPeriod(period, -1)); }} className="p-2 rounded-lg border border-[#8D996E]/25 cursor-pointer" aria-label="Quincena anterior">
          <ChevronLeft className="w-4 h-4" />
        </button>
        <span className="text-sm font-semibold min-w-[200px] text-center">{payrollPeriodLabel(period)}</span>
        <button type="button" onClick={() => { setRows(null); setPeriod(shiftPayrollPeriod(period, 1)); }} className="p-2 rounded-lg border border-[#8D996E]/25 cursor-pointer" aria-label="Quincena siguiente">
          <ChevronRight className="w-4 h-4" />
        </button>
        <button type="button" disabled={busy || !rows?.length} onClick={() => void push()} className="ml-auto inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#A45D41] hover:bg-[#bd7356] text-[#F5F2ED] text-xs font-semibold cursor-pointer disabled:opacity-50">
          {busy && <Loader2 className="w-3.5 h-3.5 animate-spin" />} Pasar a nómina
        </button>
      </div>
      {msg && <p className="text-xs">{msg}</p>}
      {!rows ? (
        <Loader2 className="w-4 h-4 animate-spin" />
      ) : rows.length === 0 ? (
        <div className={`rounded-2xl border p-8 text-center text-sm ${surface} ${muted}`}>No hay turnos de personal con contrato laboral en esta quincena.</div>
      ) : (
        <div className={`rounded-2xl border p-4 overflow-x-auto ${surface}`}>
          <table className="w-full text-sm tabular-nums">
            <thead className={`text-[11px] ${muted}`}>
              <tr className="text-left">
                <th className="pb-2 font-normal">Persona</th>
                <th className="pb-2 font-normal text-right">Turnos</th>
                {cols.map((c) => (
                  <th key={c} className="pb-2 font-normal text-right px-2">
                    {BUCKET_LABELS[c]}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.employeeId} className="border-t border-[#8D996E]/10">
                  <td className="py-2">{r.name}</td>
                  <td className="py-2 text-right">{r.shifts}</td>
                  {cols.map((c) => (
                    <td key={c} className={`py-2 text-right px-2 ${c !== "ordinario" && (r.hours[c] || 0) > 0 ? "font-semibold" : ""}`}>
                      {r.hours[c] ? `${r.hours[c]} h` : "—"}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <p className={`text-[11px] ${muted}`}>
        Las horas extra se cuentan por semana (lunes a domingo) sobre la jornada de cada ficha. Domingos y festivos de Colombia llevan recargo dominical. Al pasar a nómina se crean
        las novedades aprobadas de extras y recargos; las horas ordinarias ya están en el salario. El contador valida el descanso compensatorio de quien trabaja domingos.
      </p>
    </div>
  );
}

export default function ShiftsSection({ isLight }: { isLight: boolean }) {
  const [week, setWeek] = useState<string | null>(null);
  const [data, setData] = useState<WeekData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [tick, setTick] = useState(0);
  const [editing, setEditing] = useState<(Partial<Shift> & { employeeId: string; date: string }) | null>(null);
  const [tab, setTab] = useState<"semana" | "nomina">("semana");
  const [busy, setBusy] = useState(false);
  const muted = isLight ? "text-[#1A2219]/60" : "text-[#F5F2ED]/55";
  const surface = isLight ? "bg-white border-[#1A2219]/10 text-[#1A2219]" : "bg-[#1B251A] border-[#8D996E]/15 text-[#F5F2ED]";

  useEffect(() => {
    let active = true;
    intranetFetch<WeekData>(`/api/shifts${week ? `?week=${week}` : ""}`)
      .then((d) => {
        if (!active) return;
        setData(d);
        setError(null);
      })
      .catch((e: Error) => active && setError(e.message));
    return () => {
      active = false;
    };
  }, [week, tick]);

  const refresh = () => {
    setEditing(null);
    setTick((t) => t + 1);
  };

  const copyPrev = async () => {
    if (!data) return;
    setBusy(true);
    try {
      const r = await intranetFetch<{ copied: number }>("/api/shifts/copy-week", { method: "POST", body: JSON.stringify({ from: addDays(data.week, -7), to: data.week }) });
      if (!r.copied) window.alert("La semana anterior no tiene turnos.");
      refresh();
    } catch (e) {
      window.alert((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const publish = async () => {
    if (!data) return;
    setBusy(true);
    try {
      const r = await intranetFetch<{ notified: number }>("/api/shifts/publish", { method: "POST", body: JSON.stringify({ week: data.week }) });
      window.alert(`Turnos publicados: ${r.notified} ${r.notified === 1 ? "persona notificada" : "personas notificadas"}.`);
    } catch (e) {
      window.alert((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const weekLabel = (d: WeekData) => {
    const f = (iso: string) => new Date(iso + "T12:00:00Z").toLocaleDateString("es-CO", { day: "numeric", month: "short", timeZone: "UTC" });
    return `${f(d.week)} al ${f(addDays(d.week, 6))}`;
  };

  const btn = "inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold cursor-pointer disabled:opacity-50";

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl sm:text-4xl">Turnos del equipo</h1>
        <p className={`text-sm mt-1 ${muted}`}>Horario semanal de cada persona. Las horas extra, los recargos nocturnos y los dominicales se calculan solos y pasan a nómina.</p>
      </div>

      {data?.canPayroll && (
        <div className="flex gap-1 border-b border-[#8D996E]/20">
          {[
            { id: "semana" as const, label: "Horario" },
            { id: "nomina" as const, label: "Horas para nómina" },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`px-3.5 py-2 text-sm font-semibold border-b-2 -mb-px cursor-pointer ${tab === t.id ? "border-[#A45D41] text-[#A45D41]" : `border-transparent ${muted}`}`}
            >
              {t.label}
            </button>
          ))}
        </div>
      )}

      {error && <div className="p-3 rounded-xl bg-red-500/12 border border-red-500/25 text-xs text-red-400">{error}</div>}

      {data && tab === "nomina" ? (
        <PayrollTab isLight={isLight} today={data.today} />
      ) : !data ? (
        !error && <Loader2 className="w-4 h-4 animate-spin" />
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" onClick={() => setWeek(addDays(data.week, -7))} className="p-2 rounded-lg border border-[#8D996E]/25 cursor-pointer" aria-label="Semana anterior">
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="text-sm font-semibold min-w-[150px] text-center">{weekLabel(data)}</span>
            <button type="button" onClick={() => setWeek(addDays(data.week, 7))} className="p-2 rounded-lg border border-[#8D996E]/25 cursor-pointer" aria-label="Semana siguiente">
              <ChevronRight className="w-4 h-4" />
            </button>
            {data.canEdit && (
              <span className="ml-auto flex gap-2">
                {data.shifts.length === 0 && (
                  <button type="button" disabled={busy} onClick={() => void copyPrev()} className={`${btn} border border-[#8D996E]/30`}>
                    <Copy className="w-3.5 h-3.5" /> Copiar semana anterior
                  </button>
                )}
                {data.shifts.length > 0 && (
                  <button type="button" disabled={busy} onClick={() => void publish()} className={`${btn} bg-[#A45D41] hover:bg-[#bd7356] text-[#F5F2ED]`}>
                    <Send className="w-3.5 h-3.5" /> Publicar y avisar
                  </button>
                )}
              </span>
            )}
          </div>

          {data.employees.length === 0 ? (
            <div className={`rounded-2xl border p-8 text-center text-sm ${surface} ${muted}`}>Primero crea las fichas del equipo en Nómina.</div>
          ) : (
            <div className={`rounded-2xl border overflow-x-auto ${surface}`}>
              <table className="w-full text-sm border-collapse min-w-[860px] table-fixed">
                <thead>
                  <tr className={`text-[11px] ${muted}`}>
                    <th className="text-left font-normal p-3 w-44">Persona</th>
                    {data.days.map((d) => {
                      const dt = new Date(d.date + "T12:00:00Z");
                      const rest = dt.getUTCDay() === 0 || d.holiday;
                      return (
                        <th key={d.date} className={`font-normal p-2 text-center ${d.date === data.today ? "text-[#A45D41] font-semibold" : ""}`} title={d.holiday || undefined}>
                          <span className="block capitalize">{dt.toLocaleDateString("es-CO", { weekday: "short", timeZone: "UTC" })}</span>
                          <span className={`block ${rest ? "text-amber-500" : ""}`}>
                            {dt.getUTCDate()}
                            {d.holiday ? " · festivo" : ""}
                          </span>
                        </th>
                      );
                    })}
                    <th className="font-normal p-2 text-right w-28">Semana</th>
                  </tr>
                </thead>
                <tbody>
                  {data.employees.map((e) => {
                    const s = data.summary[e.id];
                    const extra = s ? s.extra_diurna + s.extra_nocturna + s.extra_dominical_diurna + s.extra_dominical_nocturna : 0;
                    const total = s ? (Object.keys(BUCKET_LABELS) as Bucket[]).reduce((a, k) => a + s[k], 0) : 0;
                    return (
                      <tr key={e.id} className={`border-t border-[#8D996E]/10 ${e.id === data.myEmployeeId ? "bg-[#8D996E]/8" : ""}`}>
                        <td className="p-3 align-top">
                          <span className="block font-semibold text-sm">{e.name}</span>
                          <span className={`block text-[11px] ${muted}`}>{e.jobTitle}</span>
                        </td>
                        {data.days.map((d) => {
                          const list = data.shifts.filter((x) => x.employeeId === e.id && x.date === d.date);
                          return (
                            <td key={d.date} className="p-1.5 align-top text-center">
                              <div className="space-y-1">
                                {list.map((x) => (
                                  <button
                                    key={x.id}
                                    type="button"
                                    disabled={!data.canEdit}
                                    onClick={() => setEditing(x)}
                                    title={`${data.areas[x.area] || x.area} · ${hrs(x.minutes)}${x.notes ? ` · ${x.notes}` : ""}`}
                                    className="w-full rounded-lg px-1.5 py-1 text-[11px] leading-tight bg-[#8D996E]/18 border border-[#8D996E]/25 cursor-pointer disabled:cursor-default"
                                  >
                                    <span className="block font-semibold tabular-nums">
                                      {x.start}–{x.end}
                                    </span>
                                    <span className={`block ${muted}`}>{data.areas[x.area] || x.area}</span>
                                  </button>
                                ))}
                                {data.canEdit && (
                                  <button
                                    type="button"
                                    onClick={() => setEditing({ employeeId: e.id, date: d.date, ...(list.length ? { start: list[list.length - 1].end, end: "" } : {}) })}
                                    className={`w-full rounded-lg py-1 text-[11px] border border-dashed border-[#8D996E]/25 opacity-60 hover:opacity-100 cursor-pointer ${muted}`}
                                    aria-label={`Agregar turno a ${e.name}`}
                                  >
                                    <Plus className="w-3 h-3 mx-auto" />
                                  </button>
                                )}
                              </div>
                            </td>
                          );
                        })}
                        <td className="p-2 align-top text-right text-xs tabular-nums">
                          {s ? (
                            <>
                              <span className="block font-semibold">{hrs(total)}</span>
                              <span className={`block ${muted}`}>de {s.weeklyHours} h</span>
                              {extra > 0 && <span className="block text-amber-500">{hrs(extra)} extra</span>}
                            </>
                          ) : (
                            <span className={muted}>—</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
          <p className={`text-[11px] ${muted}`}>Trabajo nocturno desde las {data.nightStart}:00 (Ley 2466 de 2025). Se cambia en Nómina → Parámetros.</p>
        </>
      )}

      {editing && data && (
        <ShiftForm
          data={data}
          initial={editing}
          isLight={isLight}
          onClose={() => setEditing(null)}
          onSaved={refresh}
        />
      )}
    </div>
  );
}
