"use client";

import { useEffect, useMemo, useState } from "react";
import { ChevronLeft, ChevronRight, Loader2 } from "lucide-react";
import { formatCop, intranetFetch, payrollPeriodLabel, payrollPeriodOf, shiftPayrollPeriod } from "@/lib/intranet";
import type { Tone } from "./PayrollPeriods";

interface Line {
  employeeId: string;
  name: string;
  hours: number;
  points: number;
  amountCop: number;
}

interface TipsData {
  periodId: string;
  start: string;
  end: string;
  payrollClosed: boolean;
  tips: { total: number; tickets: number; byMethod: Record<string, number> };
  employees: Array<{ id: string; name: string; jobTitle: string; contractType: string; hours: number }>;
  saved: { method: "horas" | "iguales"; tipsCop: number; extraCop: number; totalCop: number; payout: "nomina" | "aparte"; lines: Line[]; notes: string; userName: string; createdAt: string } | null;
}

const METHOD_LABELS: Record<string, string> = { efectivo: "Efectivo", tarjeta: "Tarjeta", datafono: "Datáfono", transferencia: "Transferencia", nequi: "Nequi", mixto: "Mixto", otro: "Otro" };

/** Mismo reparto que el servidor: pesos enteros, el sobrante del redondeo a los decimales más altos. */
function split(total: number, weights: number[]) {
  const sum = weights.reduce((a, w) => a + w, 0);
  if (!(sum > 0) || !(total > 0)) return weights.map(() => 0);
  const raw = weights.map((w) => (total * w) / sum);
  const base = raw.map(Math.floor);
  let rest = total - base.reduce((a, v) => a + v, 0);
  const order = raw.map((v, i) => [v - Math.floor(v), i] as const).sort((a, b) => b[0] - a[0]);
  for (let k = 0; rest > 0 && k < order.length; k++, rest--) base[order[k][1]] += 1;
  return base;
}

export function TipsTab({ tone }: { tone: Tone }) {
  const [period, setPeriod] = useState(() => payrollPeriodOf(new Date(Date.now() - 5 * 3600000).toISOString().slice(0, 10)));
  const [data, setData] = useState<TipsData | null>(null);
  const [tick, setTick] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [method, setMethod] = useState<"horas" | "iguales">("horas");
  const [payout, setPayout] = useState<"nomina" | "aparte">("nomina");
  const [extra, setExtra] = useState("");
  const [notes, setNotes] = useState("");
  const [points, setPoints] = useState<Record<string, number>>({});
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const { surface, muted } = tone;
  const field = `w-full rounded-lg border px-3 py-2 text-sm focus:outline-none disabled:opacity-60 ${tone.field}`;

  useEffect(() => {
    let active = true;
    intranetFetch<TipsData>(`/api/tips?period=${period}`)
      .then((d) => {
        if (!active) return;
        setData(d);
        setError(null);
        const s = d.saved;
        setMethod(s?.method || "horas");
        setPayout(s?.payout || (d.payrollClosed ? "aparte" : "nomina"));
        setExtra(s?.extraCop ? String(s.extraCop) : "");
        setNotes(s?.notes || "");
        // Por defecto participa quien trabajó turnos en la quincena, con 1 punto.
        setPoints(s ? Object.fromEntries(s.lines.map((l) => [l.employeeId, l.points])) : Object.fromEntries(d.employees.filter((e) => e.hours > 0).map((e) => [e.id, 1])));
      })
      .catch((e: Error) => active && setError(e.message));
    return () => {
      active = false;
    };
  }, [period, tick]);

  const total = (data?.tips.total || 0) + (Number(extra) || 0);
  const preview = useMemo(() => {
    if (!data) return [];
    const parts = data.employees.filter((e) => (points[e.id] || 0) > 0);
    const weights = parts.map((e) => (method === "horas" ? e.hours * points[e.id] : points[e.id]));
    const amounts = split(total, weights);
    return parts.map((e, i) => ({ ...e, points: points[e.id], amount: amounts[i] }));
  }, [data, points, method, total]);

  const save = async () => {
    setBusy(true);
    setMsg(null);
    try {
      const body = JSON.stringify({ method, payout, extraCop: Number(extra) || 0, notes, participants: Object.entries(points).filter(([, p]) => p > 0).map(([employeeId, p]) => ({ employeeId, points: p })) });
      await intranetFetch(`/api/tips?period=${period}`, { method: "POST", body });
      setMsg(payout === "nomina" ? "Listo: quedó como novedad aprobada en la quincena y cada persona recibió el aviso." : "Listo: reparto guardado y cada persona recibió el aviso.");
      setTick((t) => t + 1);
    } catch (e) {
      setMsg((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    if (!window.confirm("¿Anular el reparto de esta quincena? Se quitan las novedades de propinas.")) return;
    await intranetFetch(`/api/tips?period=${period}`, { method: "DELETE" }).catch((e: Error) => setMsg(e.message));
    setTick((t) => t + 1);
  };

  const locked = Boolean(data?.payrollClosed && data.saved?.payout === "nomina");
  const noShifts = method === "horas" && preview.some((p) => !p.hours);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" onClick={() => { setData(null); setPeriod(shiftPayrollPeriod(period, -1)); }} className="p-2 rounded-lg border border-[#8D996E]/25 cursor-pointer" aria-label="Quincena anterior">
          <ChevronLeft className="w-4 h-4" />
        </button>
        <span className="text-sm font-semibold min-w-[200px] text-center">{payrollPeriodLabel(period)}</span>
        <button type="button" onClick={() => { setData(null); setPeriod(shiftPayrollPeriod(period, 1)); }} className="p-2 rounded-lg border border-[#8D996E]/25 cursor-pointer" aria-label="Quincena siguiente">
          <ChevronRight className="w-4 h-4" />
        </button>
      </div>

      {error && <p className="text-xs text-red-400">{error}</p>}
      {!data ? (
        !error && <Loader2 className="w-4 h-4 animate-spin" />
      ) : (
        <>
          <div className="grid gap-3 sm:grid-cols-3">
            <div className={`rounded-2xl border p-4 ${surface}`}>
              <p className={`text-[11px] uppercase tracking-wider ${muted}`}>Propinas en las cuentas</p>
              <p className="text-2xl font-semibold mt-1 tabular-nums">{formatCop(data.tips.total)}</p>
              <p className={`text-[11px] mt-1 ${muted}`}>
                {data.tips.tickets} cuentas
                {Object.entries(data.tips.byMethod).map(([k, v]) => ` · ${METHOD_LABELS[k] || k} ${formatCop(v)}`)}
              </p>
            </div>
            <label className={`rounded-2xl border p-4 block ${surface}`}>
              <span className={`block text-[11px] uppercase tracking-wider ${muted}`}>Propinas en efectivo por fuera</span>
              <input inputMode="numeric" disabled={locked} value={extra} onChange={(e) => setExtra(e.target.value.replace(/\D/g, ""))} placeholder="0" className={`mt-2 ${field}`} />
            </label>
            <div className={`rounded-2xl border p-4 ${surface}`}>
              <p className={`text-[11px] uppercase tracking-wider ${muted}`}>Total a repartir</p>
              <p className="text-2xl font-semibold mt-1 tabular-nums text-[#A45D41]">{formatCop(total)}</p>
              <p className={`text-[11px] mt-1 ${muted}`}>Todo es para el equipo: la ley no permite que el negocio se quede con una parte.</p>
            </div>
          </div>

          <div className={`rounded-2xl border p-4 space-y-4 ${surface}`}>
            <div className="flex flex-wrap gap-x-6 gap-y-2 text-sm">
              <span className="font-semibold">Cómo repartir:</span>
              {([["horas", "Por horas trabajadas (según Turnos)"], ["iguales", "Partes iguales"]] as const).map(([v, l]) => (
                <label key={v} className="flex items-center gap-1.5 cursor-pointer">
                  <input type="radio" disabled={locked} checked={method === v} onChange={() => setMethod(v)} className="accent-[#A45D41]" /> {l}
                </label>
              ))}
            </div>
            <div className="flex flex-wrap gap-x-6 gap-y-2 text-sm">
              <span className="font-semibold">Cómo se pagan:</span>
              <label className="flex items-center gap-1.5 cursor-pointer">
                <input type="radio" disabled={locked || data.payrollClosed} checked={payout === "nomina"} onChange={() => setPayout("nomina")} className="accent-[#A45D41]" /> Con la nómina de esta quincena
              </label>
              <label className="flex items-center gap-1.5 cursor-pointer">
                <input type="radio" disabled={locked} checked={payout === "aparte"} onChange={() => setPayout("aparte")} className="accent-[#A45D41]" /> Aparte (efectivo o transferencia)
              </label>
            </div>

            <table className="w-full text-sm tabular-nums">
              <thead className={`text-[11px] ${muted}`}>
                <tr className="text-left">
                  <th className="pb-2 font-normal">Persona</th>
                  <th className="pb-2 font-normal text-right">Horas en turnos</th>
                  <th className="pb-2 font-normal text-right" title="0 = no participa; 1 = parte normal; 0,5 = media parte">Puntos</th>
                  <th className="pb-2 font-normal text-right">Le corresponde</th>
                </tr>
              </thead>
              <tbody>
                {data.employees.map((e) => {
                  const row = preview.find((p) => p.id === e.id);
                  return (
                    <tr key={e.id} className={`border-t border-[#8D996E]/10 ${row ? "" : "opacity-50"}`}>
                      <td className="py-2">
                        {e.name}
                        <span className={`block text-[11px] ${muted}`}>{e.jobTitle}</span>
                      </td>
                      <td className={`py-2 text-right ${method === "horas" && row && !e.hours ? "text-red-400" : ""}`}>{e.hours ? `${e.hours} h` : "—"}</td>
                      <td className="py-2 text-right">
                        <select
                          disabled={locked}
                          value={points[e.id] || 0}
                          onChange={(ev) => setPoints({ ...points, [e.id]: Number(ev.target.value) })}
                          className={`rounded-lg border px-2 py-1 text-sm ${tone.isLight ? "bg-white border-[#1A2219]/15" : "bg-[#0F150E] border-[#8D996E]/20"}`}
                          aria-label={`Puntos de ${e.name}`}
                        >
                          {[0, 0.5, 1, 1.5, 2].map((p) => (
                            <option key={p} value={p}>
                              {p === 0 ? "No participa" : String(p).replace(".", ",")}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="py-2 text-right font-semibold">{row ? formatCop(row.amount) : "—"}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            {noShifts && <p className="text-xs text-red-400">Quien no tiene turnos en esta quincena recibe 0 por horas: quítalo, regístrale los turnos o reparte en partes iguales.</p>}
            <p className={`text-[11px] ${muted}`}>
              Puntos: 1 es una parte normal; 0,5 media parte (por ejemplo, apoyo de cocina) y 2 doble. Por horas, cada parte se multiplica por las horas de Turnos. Las propinas
              no son salario (Ley 1935 de 2018): no suman para aportes ni prestaciones y en el desprendible salen aparte.
            </p>
            <input disabled={locked} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Nota (opcional): acuerdo con el equipo, aclaraciones…" className={field} />

            {data.saved && (
              <p className={`text-xs ${muted}`}>
                Guardado por {data.saved.userName} el {new Date(data.saved.createdAt).toLocaleDateString("es-CO")}: {formatCop(data.saved.totalCop)} {data.saved.payout === "nomina" ? "en nómina" : "aparte"}.
                {locked && " La quincena ya se cerró; no se puede cambiar."}
              </p>
            )}
            {msg && <p className="text-xs">{msg}</p>}
            {!locked && (
              <div className="flex flex-wrap justify-end gap-2">
                {data.saved && (
                  <button type="button" onClick={() => void remove()} className="px-4 py-2 text-xs font-semibold text-red-400 cursor-pointer">
                    Anular reparto
                  </button>
                )}
                <button type="button" disabled={busy || !preview.length || !(total > 0) || noShifts} onClick={() => void save()} className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#A45D41] hover:bg-[#bd7356] text-[#F5F2ED] text-xs font-semibold cursor-pointer disabled:opacity-50">
                  {busy && <Loader2 className="w-3.5 h-3.5 animate-spin" />} {data.saved ? "Actualizar reparto" : "Repartir y avisar"}
                </button>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
