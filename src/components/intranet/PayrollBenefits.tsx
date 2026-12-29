"use client";

import { useEffect, useMemo, useState } from "react";
import { CalendarClock, CheckCircle2, Loader2, Shirt, Undo2 } from "lucide-react";
import { formatCop, intranetFetch, type BenefitPayment, type BenefitsData, type EmployeeBenefits } from "@/lib/intranet";
import type { Tone } from "./PayrollPeriods";

function fmtDate(iso: string) {
  return new Date(iso + "T12:00:00Z").toLocaleDateString("es-CO", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
}

function semesterLabel(id: string) {
  const [y, h] = id.split("-");
  return h === "H1" ? `enero a junio ${y}` : `julio a diciembre ${y}`;
}

function daysUntil(fromIso: string, toIso: string) {
  return Math.round((Date.parse(toIso) - Date.parse(fromIso)) / 86400000);
}

function useBenefits(tick: number, mine = false) {
  const [data, setData] = useState<BenefitsData | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    let active = true;
    intranetFetch<BenefitsData>(mine ? "/api/payroll/benefits?mine=1" : "/api/payroll/benefits")
      .then((d) => active && setData(d))
      .catch((e: Error) => active && setError(e.message));
    return () => {
      active = false;
    };
  }, [tick, mine]);
  return { data, error };
}

function PaidBadge({ paid, onUndo, tone }: { paid: BenefitPayment; onUndo?: () => void; tone: Tone }) {
  return (
    <span className="inline-flex items-center gap-1.5 text-[11px] text-emerald-500">
      <CheckCircle2 className="w-3.5 h-3.5" /> Pagada el {fmtDate(paid.paid_at)}
      {paid.amount_cop ? ` · ${formatCop(paid.amount_cop)}` : ""}
      {onUndo && (
        <button type="button" onClick={onUndo} title="Anular el registro del pago" className={`ml-1 inline-flex items-center gap-0.5 underline cursor-pointer ${tone.muted}`}>
          <Undo2 className="w-3 h-3" /> anular
        </button>
      )}
    </span>
  );
}

export function BenefitsTab({ tone }: { tone: Tone }) {
  const [tick, setTick] = useState(0);
  const { data, error } = useBenefits(tick);
  const [busy, setBusy] = useState(false);

  const markPaid = async (e: EmployeeBenefits, kind: "prima" | "cesantias" | "intereses" | "dotacion", periodLabel: string, suggested: number) => {
    const what = { prima: "la prima", cesantias: "las cesantías (consignadas al fondo)", intereses: "los intereses sobre cesantías", dotacion: "la dotación" }[kind];
    const raw = window.prompt(`Registrar ${what} de ${e.fullName}.\nValor pagado (COP):`, String(suggested || ""));
    if (raw === null) return;
    setBusy(true);
    try {
      await intranetFetch("/api/payroll/benefits/payments", {
        method: "POST",
        body: JSON.stringify({ employeeId: e.employeeId, kind, periodLabel, amountCop: Number(raw.replace(/\D/g, "")) || 0 }),
      });
      setTick((t) => t + 1);
    } catch (err) {
      window.alert((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const undo = async (p: BenefitPayment) => {
    if (!window.confirm("¿Anular el registro de este pago?")) return;
    await intranetFetch(`/api/payroll/benefits/payments/${p.id}`, { method: "DELETE" }).catch((e: Error) => window.alert(e.message));
    setTick((t) => t + 1);
  };

  const summary = useMemo(() => {
    if (!data) return null;
    const emps = data.employees.filter((e) => e.status === "activo" || e.exitDate);
    const primaPending = emps.filter((e) => !e.prima.paid && e.prima.daysFull > 0);
    const prevCes = emps.filter((e) => e.previousYear && !e.previousYear.cesantiasPaid && e.previousYear.cesantias > 0);
    const prevInt = emps.filter((e) => e.previousYear && !e.previousYear.interesesPaid && e.previousYear.intereses > 0);
    const dot = emps.filter((e) => e.status === "activo" && e.dotacion.applies);
    const liability =
      emps.reduce((a, e) => a + (e.prima.paid ? 0 : e.prima.accrued) + e.cesantias.accrued + e.intereses.accrued + e.vacaciones.value, 0) +
      prevCes.reduce((a, e) => a + (e.previousYear?.cesantias || 0), 0) +
      prevInt.reduce((a, e) => a + (e.previousYear?.intereses || 0), 0);
    return { primaPending, prevCes, prevInt, dot, liability };
  }, [data]);

  if (error) return <div className="p-3 rounded-xl bg-red-500/12 border border-red-500/25 text-xs text-red-400">{error}</div>;
  if (!data || !summary) return <Loader2 className="w-4 h-4 animate-spin" />;

  const deadlines: Array<{ title: string; due: string; amount: number; people: number; icon: React.ReactNode }> = [];
  if (summary.primaPending.length)
    deadlines.push({ title: `Prima de servicios (${semesterLabel(data.semester.id)})`, due: data.semester.due, amount: summary.primaPending.reduce((a, e) => a + e.prima.projected, 0), people: summary.primaPending.length, icon: <CalendarClock className="w-4 h-4" /> });
  if (summary.prevInt.length)
    deadlines.push({ title: `Intereses sobre cesantías ${summary.prevInt[0].previousYear?.period} (se pagan al empleado)`, due: summary.prevInt[0].previousYear!.interesesDue, amount: summary.prevInt.reduce((a, e) => a + (e.previousYear?.intereses || 0), 0), people: summary.prevInt.length, icon: <CalendarClock className="w-4 h-4" /> });
  if (summary.prevCes.length)
    deadlines.push({ title: `Cesantías ${summary.prevCes[0].previousYear?.period} (se consignan al fondo)`, due: summary.prevCes[0].previousYear!.cesantiasDue, amount: summary.prevCes.reduce((a, e) => a + (e.previousYear?.cesantias || 0), 0), people: summary.prevCes.length, icon: <CalendarClock className="w-4 h-4" /> });
  if (summary.dot.length)
    deadlines.push({ title: "Dotación (vestido y calzado de labor)", due: data.nextDotacion, amount: 0, people: summary.dot.length, icon: <Shirt className="w-4 h-4" /> });
  deadlines.sort((a, b) => a.due.localeCompare(b.due));

  const cell = (label: string, children: React.ReactNode) => (
    <div className="min-w-0">
      <p className={`text-[10px] uppercase tracking-wider ${tone.muted}`}>{label}</p>
      <div className="text-sm mt-0.5">{children}</div>
    </div>
  );
  const payBtn = (onClick: () => void) => (
    <button type="button" disabled={busy} onClick={onClick} className="mt-1 px-2.5 py-1 rounded-lg border border-[#A45D41]/40 text-[#A45D41] text-[11px] font-semibold cursor-pointer">
      Registrar pago
    </button>
  );

  return (
    <div className="space-y-5">
      {data.settingsMissing && (
        <div className="p-3 rounded-xl border border-amber-500/30 bg-amber-500/10 text-xs">
          Falta el salario mínimo o el auxilio de transporte en Parámetros: sin ellos el auxilio no entra en la base de la prima y las cesantías.
        </div>
      )}

      <div className="grid gap-3 lg:grid-cols-3">
        <div className={`rounded-2xl border p-4 ${tone.surface}`}>
          <p className={`text-[11px] uppercase tracking-wider ${tone.muted}`}>Prestaciones acumuladas hoy</p>
          <p className="text-xl font-semibold mt-1 tabular-nums">{formatCop(summary.liability)}</p>
          <p className={`text-[11px] mt-1 ${tone.muted}`}>Prima sin pagar, cesantías, intereses y vacaciones pendientes. Es lo que se le debe al equipo a la fecha.</p>
        </div>
        <div className={`rounded-2xl border p-4 lg:col-span-2 space-y-2 ${tone.surface}`}>
          <p className={`text-[11px] uppercase tracking-wider ${tone.muted}`}>Próximos pagos de ley</p>
          {deadlines.length === 0 && <p className={`text-sm ${tone.muted}`}>Todo al día.</p>}
          {deadlines.map((d) => {
            const left = daysUntil(data.asOf, d.due);
            return (
              <div key={d.title} className="flex items-start justify-between gap-3 text-sm">
                <span className="flex items-start gap-2 min-w-0">
                  <span className={`mt-0.5 ${left <= 7 ? "text-amber-500" : "text-[#8D996E]"}`}>{d.icon}</span>
                  <span>
                    {d.title}
                    <span className={`block text-[11px] ${left <= 7 ? "text-amber-500" : tone.muted}`}>
                      Antes del {fmtDate(d.due)} {left >= 0 ? `(${left === 0 ? "hoy" : `en ${left} días`})` : "(vencido)"} · {d.people} {d.people === 1 ? "persona" : "personas"}
                    </span>
                  </span>
                </span>
                {d.amount > 0 && <span className="font-semibold tabular-nums shrink-0">{formatCop(d.amount)}</span>}
              </div>
            );
          })}
        </div>
      </div>

      {data.employees.length === 0 ? (
        <div className={`rounded-2xl border p-8 text-center text-sm ${tone.surface} ${tone.muted}`}>
          No hay empleados con contrato laboral. Los contratistas de prestación de servicios no tienen prestaciones.
        </div>
      ) : (
        <div className="space-y-3">
          {data.employees.map((e) => (
            <div key={e.employeeId} className={`rounded-2xl border p-4 space-y-3 ${tone.surface}`}>
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <p className="text-sm font-semibold">
                  {e.fullName}
                  {e.status === "retirado" && <span className="ml-2 text-[11px] text-amber-500">retirado</span>}
                </p>
                <p className={`text-[11px] ${tone.muted}`} title="Salario + promedio de extras y recargos de las quincenas cerradas + auxilio de transporte">
                  Base: {formatCop(e.prima.base.total)}
                  {e.prima.base.variable ? ` (incluye ${formatCop(e.prima.base.variable)} de promedio variable)` : ""}
                </p>
              </div>
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {cell(
                  `Prima ${semesterLabel(e.prima.period)}`,
                  <>
                    <span className="font-semibold tabular-nums">{formatCop(e.prima.projected)}</span>
                    <span className={`block text-[11px] ${tone.muted}`}>
                      {e.prima.daysFull} días · hoy van {formatCop(e.prima.accrued)}
                    </span>
                    {e.prima.paid ? <PaidBadge paid={e.prima.paid} tone={tone} onUndo={() => void undo(e.prima.paid!)} /> : e.prima.daysFull > 0 && payBtn(() => void markPaid(e, "prima", e.prima.period, e.prima.projected))}
                  </>
                )}
                {cell(
                  `Cesantías ${e.cesantias.period}`,
                  <>
                    <span className="font-semibold tabular-nums">{formatCop(e.cesantias.accrued)}</span>
                    <span className={`block text-[11px] ${tone.muted}`}>
                      {e.cesantias.daysNow} días · al cierre {formatCop(e.cesantias.projected)}
                      {e.severanceFund ? ` · ${e.severanceFund}` : ""}
                    </span>
                    {e.cesantias.paid && <PaidBadge paid={e.cesantias.paid} tone={tone} onUndo={() => void undo(e.cesantias.paid!)} />}
                  </>
                )}
                {cell(
                  `Intereses ${e.intereses.period}`,
                  <>
                    <span className="font-semibold tabular-nums">{formatCop(e.intereses.accrued)}</span>
                    <span className={`block text-[11px] ${tone.muted}`}>12% anual · al cierre {formatCop(e.intereses.projected)}</span>
                    {e.intereses.paid && <PaidBadge paid={e.intereses.paid} tone={tone} onUndo={() => void undo(e.intereses.paid!)} />}
                  </>
                )}
                {cell(
                  "Vacaciones",
                  <>
                    <span className="font-semibold">
                      {e.vacaciones.pending.toLocaleString("es-CO")} días hábiles
                    </span>
                    <span className={`block text-[11px] ${tone.muted}`}>
                      Ganados {e.vacaciones.earned.toLocaleString("es-CO")} · tomados {e.vacaciones.taken} · {formatCop(e.vacaciones.value)}
                    </span>
                  </>
                )}
              </div>

              {e.previousYear && (e.previousYear.cesantias > 0 || e.previousYear.intereses > 0) && (
                <div className={`grid gap-4 sm:grid-cols-2 pt-3 border-t border-[#8D996E]/12`}>
                  {cell(
                    `Cesantías ${e.previousYear.period} · consignar antes del ${fmtDate(e.previousYear.cesantiasDue)}`,
                    <>
                      <span className="font-semibold tabular-nums">{formatCop(e.previousYear.cesantias)}</span>
                      {e.previousYear.cesantiasPaid ? (
                        <PaidBadge paid={e.previousYear.cesantiasPaid} tone={tone} onUndo={() => void undo(e.previousYear!.cesantiasPaid!)} />
                      ) : (
                        payBtn(() => void markPaid(e, "cesantias", e.previousYear!.period, e.previousYear!.cesantias))
                      )}
                    </>
                  )}
                  {cell(
                    `Intereses ${e.previousYear.period} · pagar antes del ${fmtDate(e.previousYear.interesesDue)}`,
                    <>
                      <span className="font-semibold tabular-nums">{formatCop(e.previousYear.intereses)}</span>
                      {e.previousYear.interesesPaid ? (
                        <PaidBadge paid={e.previousYear.interesesPaid} tone={tone} onUndo={() => void undo(e.previousYear!.interesesPaid!)} />
                      ) : (
                        payBtn(() => void markPaid(e, "intereses", e.previousYear!.period, e.previousYear!.intereses))
                      )}
                    </>
                  )}
                </div>
              )}

              {e.status === "activo" && e.dotacion.applies && (
                <p className={`text-[11px] flex items-center gap-1.5 ${tone.muted}`}>
                  <Shirt className="w-3.5 h-3.5" /> Tiene derecho a dotación (gana hasta 2 mínimos y lleva más de 3 meses).
                  {" "}
                  <button type="button" disabled={busy} onClick={() => void markPaid(e, "dotacion", data.nextDotacion.slice(0, 7), 0)} className="underline cursor-pointer">
                    Registrar entrega de {fmtDate(data.nextDotacion)}
                  </button>
                </p>
              )}
            </div>
          ))}
        </div>
      )}

      <p className={`text-[11px] ${tone.muted}`}>
        Prima y cesantías: (salario + promedio variable + auxilio de transporte) × días ÷ 360. Intereses: 12% anual sobre las cesantías. Vacaciones: 15 días hábiles por año
        trabajado. Las licencias no remuneradas y ausencias no suman días. El contador valida los valores antes de pagar.
      </p>
    </div>
  );
}

/** Resumen para el empleado en «Mi ficha laboral». */
export function MyBenefitsCard({ tone }: { tone: Tone }) {
  const { data } = useBenefits(0, true);
  const e = data?.employees[0];
  if (!e) return null;
  const tile = `rounded-2xl border p-4 ${tone.surface}`;
  const label = `text-[11px] uppercase tracking-wider ${tone.muted}`;
  const small = `text-[11px] ${tone.muted}`;
  const prev = e.previousYear;
  return (
    <div className="space-y-2">
      <p className="text-sm font-semibold">Mis prestaciones a hoy</p>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className={tile}>
          <p className={label}>Prima {semesterLabel(e.prima.period)}</p>
          <p className="text-lg font-semibold mt-1 tabular-nums">{formatCop(e.prima.paid ? e.prima.paid.amount_cop : e.prima.accrued)}</p>
          <p className={small}>{e.prima.paid ? `Pagada el ${fmtDate(e.prima.paid.paid_at)}` : `Se paga antes del ${fmtDate(e.prima.due)} · al cierre del semestre ${formatCop(e.prima.projected)}`}</p>
        </div>
        <div className={tile}>
          <p className={label}>Cesantías {e.cesantias.period}</p>
          <p className="text-lg font-semibold mt-1 tabular-nums">{formatCop(e.cesantias.accrued)}</p>
          <p className={small}>
            Se consignan {e.severanceFund ? `a ${e.severanceFund}` : "a tu fondo"} antes del {fmtDate(e.cesantias.due)} · al cierre del año {formatCop(e.cesantias.projected)}
          </p>
        </div>
        <div className={tile}>
          <p className={label}>Intereses a las cesantías</p>
          <p className="text-lg font-semibold mt-1 tabular-nums">{formatCop(e.intereses.paid ? e.intereses.paid.amount_cop : e.intereses.accrued)}</p>
          <p className={small}>{e.intereses.paid ? `Pagados el ${fmtDate(e.intereses.paid.paid_at)}` : `12 % al año · te los pagan a ti antes del ${fmtDate(e.intereses.due)}`}</p>
        </div>
        <div className={tile}>
          <p className={label}>Vacaciones pendientes</p>
          <p className="text-lg font-semibold mt-1 tabular-nums">{formatCop(e.vacaciones.value)}</p>
          <p className={small}>Lo que valen hoy tus {e.vacaciones.pending.toLocaleString("es-CO")} días sin tomar. Se pagan cuando las disfrutas.</p>
        </div>
      </div>
      {prev && (
        <div className={`${tile} text-sm space-y-1`}>
          <p className={label}>Año {prev.period}</p>
          <p className="flex justify-between gap-3">
            <span>Cesantías · {formatCop(prev.cesantias)}</span>
            {prev.cesantiasPaid ? (
              <span className="text-[11px] text-emerald-500 inline-flex items-center gap-1"><CheckCircle2 className="w-3.5 h-3.5" /> Consignadas el {fmtDate(prev.cesantiasPaid.paid_at)}</span>
            ) : (
              <span className="text-[11px] text-[#E2B862]">Por consignar antes del {fmtDate(prev.cesantiasDue)}</span>
            )}
          </p>
          <p className="flex justify-between gap-3">
            <span>Intereses · {formatCop(prev.intereses)}</span>
            {prev.interesesPaid ? (
              <span className="text-[11px] text-emerald-500 inline-flex items-center gap-1"><CheckCircle2 className="w-3.5 h-3.5" /> Pagados el {fmtDate(prev.interesesPaid.paid_at)}</span>
            ) : (
              <span className="text-[11px] text-[#E2B862]">Por pagar antes del {fmtDate(prev.interesesDue)}</span>
            )}
          </p>
        </div>
      )}
      <p className={small}>Son cálculos a hoy con tu salario y lo variable de las quincenas cerradas. El valor final lo confirma la nómina.</p>
    </div>
  );
}
