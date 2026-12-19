"use client";

import { useEffect, useMemo, useState } from "react";
import { Download, FileSpreadsheet, Loader2, TrendingDown, TrendingUp } from "lucide-react";
import { formatCop, getApiBase, getStoredToken, intranetFetch } from "@/lib/intranet";
import BudgetPanel from "./BudgetPanel";

interface DayRow {
  date: string;
  restaurante: number;
  tienda: number;
  chalets: number;
  gastos: number;
}

interface ChaletRow {
  name: string;
  nights: number;
  blocked: number;
  revenue: number;
  stays: number;
  unpricedNights: number;
  occupancy: number;
  adr: number;
}

interface Totals {
  income: number;
  expenses: number;
  profit: number;
  restaurant: number;
  shop: number;
  chalets: number;
}

interface Report {
  from: string;
  to: string;
  days: number;
  totals: Totals;
  restaurant: {
    revenue: number;
    foodCost: number;
    units: number;
    tickets: number;
    guests: number;
    tips: number;
    avgTicket: number;
    topDishes: Array<{ name: string; units: number; revenue: number; cost: number }>;
    weekday: number[];
    hours: number[];
    methods: Record<string, number>;
  };
  shop: {
    revenue: number;
    profit: number;
    cost: number;
    sales: number;
    avgSale: number;
    byChannel: Record<string, number>;
    topProducts: Array<{ name: string; units: number; revenue: number }>;
  };
  chalets: { list: ChaletRow[]; bySource: Record<string, { nights: number; revenue: number }>; revenue: number; nights: number; unpricedNights: number };
  expenses: { mercado: number; proveedores: number; servicios: number; otros: number; nomina: number; prestaciones: number; total: number; byLocation: Record<string, number> };
  daily: DayRow[];
}

interface ReportResponse {
  today: string;
  current: Report;
  previous: { from: string; to: string; totals: Totals; restaurant: { tickets: number; avgTicket: number }; chalets: { nights: number } };
}

interface Tone {
  isLight: boolean;
  surface: string;
  muted: string;
  field: string;
}

const BAR = "#A45D41";
const SOURCE_LABELS: Record<string, string> = { web: "Página web", directo: "Directo", airbnb: "Airbnb", booking: "Booking", whatsapp: "WhatsApp", instagram: "Instagram" };
const METHOD_LABELS: Record<string, string> = { efectivo: "Efectivo", tarjeta: "Tarjeta", transferencia: "Transferencia", mixto: "Mixto", otro: "Otro" };
const EXPENSE_LABELS: Record<string, string> = {
  mercado: "Mercado del restaurante",
  proveedores: "Proveedores",
  servicios: "Servicios públicos",
  nomina: "Nómina (devengado)",
  prestaciones: "Prestaciones",
  otros: "Otros gastos",
};
const LOCATION_LABELS: Record<string, string> = { restaurante: "Restaurante", susurros: "Chalet Susurros", aroma: "Chalet Aroma", bruma: "Chalet Bruma", tienda: "Tienda", general: "General" };

function addDays(iso: string, n: number) {
  const d = new Date(iso + "T12:00:00Z");
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

function presets(today: string) {
  const y = today.slice(0, 4);
  const monthStart = today.slice(0, 8) + "01";
  const prevEnd = addDays(monthStart, -1);
  return [
    { id: "mes", label: "Este mes", from: monthStart, to: today },
    { id: "anterior", label: "Mes pasado", from: prevEnd.slice(0, 8) + "01", to: prevEnd },
    { id: "30", label: "Últimos 30 días", from: addDays(today, -29), to: today },
    { id: "90", label: "Últimos 90 días", from: addDays(today, -89), to: today },
    { id: "año", label: `Año ${y}`, from: `${y}-01-01`, to: today },
  ];
}

function fmtDate(iso: string, withYear = false) {
  return new Date(iso + "T12:00:00Z").toLocaleDateString("es-CO", { day: "numeric", month: "short", ...(withYear ? { year: "numeric" } : {}), timeZone: "UTC" });
}

function pct(n: number) {
  return `${Math.round(n * 100)}%`;
}

function Delta({ now, before, invert = false, tone }: { now: number; before: number; invert?: boolean; tone: Tone }) {
  if (!before) return <span className={`text-[11px] ${tone.muted}`}>{now ? "sin datos del periodo anterior" : ""}</span>;
  const change = (now - before) / Math.abs(before);
  const good = invert ? change < 0 : change > 0;
  const Icon = change >= 0 ? TrendingUp : TrendingDown;
  return (
    <span className={`inline-flex items-center gap-1 text-[11px] ${Math.abs(change) < 0.005 ? tone.muted : good ? "text-emerald-500" : "text-red-400"}`}>
      <Icon className="w-3 h-3" />
      {change >= 0 ? "+" : ""}
      {Math.round(change * 100)}% vs. periodo anterior
    </span>
  );
}

function Card({ tone, title, children, className = "" }: { tone: Tone; title?: string; children: React.ReactNode; className?: string }) {
  return (
    <div className={`rounded-2xl border p-4 ${tone.surface} ${className}`}>
      {title && <p className="text-sm font-semibold mb-3">{title}</p>}
      {children}
    </div>
  );
}

/** Lista de barras horizontales (una sola serie): nombre, barra proporcional y valor. */
function BarList({ rows, tone, format = formatCop, empty = "Sin datos en este periodo." }: { rows: Array<{ label: string; value: number; hint?: string }>; tone: Tone; format?: (n: number) => string; empty?: string }) {
  const max = Math.max(0, ...rows.map((r) => r.value));
  if (!rows.length || max <= 0) return <p className={`text-xs ${tone.muted}`}>{empty}</p>;
  return (
    <div className="space-y-2">
      {rows.map((r) => (
        <div key={r.label} title={r.hint ? `${r.label}: ${format(r.value)} · ${r.hint}` : `${r.label}: ${format(r.value)}`}>
          <div className="flex items-baseline justify-between gap-3 text-xs">
            <span className="truncate">{r.label}</span>
            <span className="tabular-nums shrink-0">
              {format(r.value)}
              {r.hint && <span className={`ml-1.5 ${tone.muted}`}>{r.hint}</span>}
            </span>
          </div>
          <div className={`mt-1 h-1.5 rounded-full ${tone.isLight ? "bg-[#1A2219]/6" : "bg-[#F5F2ED]/6"}`}>
            <div className="h-full rounded-full" style={{ width: `${Math.max(1.5, (r.value / max) * 100)}%`, background: BAR }} />
          </div>
        </div>
      ))}
    </div>
  );
}

/** Columnas verticales de una sola serie, con etiqueta al pasar el cursor. */
function Columns({ values, labels, tone, format = formatCop, height = 140, tick }: { values: number[]; labels: string[]; tone: Tone; format?: (n: number) => string; height?: number; tick?: (i: number) => boolean }) {
  const [hover, setHover] = useState<number | null>(null);
  const max = Math.max(0, ...values);
  if (max <= 0) return <p className={`text-xs ${tone.muted}`}>Sin datos en este periodo.</p>;
  const grid = tone.isLight ? "border-[#1A2219]/10" : "border-[#F5F2ED]/10";
  return (
    <div>
      <div className="relative">
        <div className={`absolute inset-x-0 top-0 border-t border-dashed ${grid}`} />
        <span className={`absolute right-0 -top-4 text-[10px] tabular-nums ${tone.muted}`}>{format(max)}</span>
        <div className={`flex items-end gap-[2px] border-b ${grid}`} style={{ height }} onMouseLeave={() => setHover(null)}>
          {values.map((v, i) => (
            <div key={i} className="relative flex-1 h-full flex items-end cursor-default" onMouseEnter={() => setHover(i)}>
              <div
                className="w-full rounded-t-[4px] transition-opacity"
                style={{ height: v > 0 ? `${Math.max(2, (v / max) * 100)}%` : 0, background: BAR, opacity: hover === null || hover === i ? 1 : 0.45 }}
              />
              {hover === i && (
                <div
                  className={`absolute bottom-full mb-1 z-10 px-2 py-1 rounded-md text-[11px] whitespace-nowrap shadow-lg pointer-events-none ${
                    tone.isLight ? "bg-[#1A2219] text-[#F5F2ED]" : "bg-[#F5F2ED] text-[#1A2219]"
                  } ${i > values.length * 0.7 ? "right-0" : i < values.length * 0.3 ? "left-0" : "left-1/2 -translate-x-1/2"}`}
                >
                  <span className="font-semibold">{labels[i]}</span> · {format(v)}
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
      <div className="flex gap-[2px] mt-1">
        {labels.map((l, i) => (
          <span key={i} className={`flex-1 text-center text-[10px] ${tone.muted} overflow-visible whitespace-nowrap`}>
            {!tick || tick(i) ? l : ""}
          </span>
        ))}
      </div>
    </div>
  );
}

function downloadCsv(r: Report) {
  const rows = [["Fecha", "Restaurante", "Tienda", "Chalets", "Ingresos", "Gastos pagados", "Resultado"]];
  for (const d of r.daily) {
    const inc = d.restaurante + d.tienda + d.chalets;
    rows.push([d.date, String(d.restaurante), String(d.tienda), String(d.chalets), String(inc), String(d.gastos), String(inc - d.gastos)]);
  }
  const csv = "﻿" + rows.map((row) => row.join(";")).join("\n");
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
  a.download = `reporte-${r.from}-a-${r.to}.csv`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}

export default function ReportsSection({ isLight }: { isLight: boolean }) {
  const tone: Tone = {
    isLight,
    surface: isLight ? "bg-white border-[#1A2219]/10 text-[#1A2219]" : "bg-[#1B251A] border-[#8D996E]/15 text-[#F5F2ED]",
    muted: isLight ? "text-[#1A2219]/60" : "text-[#F5F2ED]/55",
    field: isLight ? "bg-white border-[#1A2219]/15 text-[#1A2219]" : "bg-[#0F150E] border-[#8D996E]/20 text-[#F5F2ED]",
  };
  const [range, setRange] = useState<{ from: string; to: string } | null>(null);
  const [data, setData] = useState<ReportResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [showTable, setShowTable] = useState(false);
  const [exporting, setExporting] = useState(false);

  const downloadAccountant = async () => {
    if (!data) return;
    const from = data.current.from, to = data.current.to;
    setExporting(true);
    setError(null);
    try {
      const res = await fetch(`${getApiBase()}/api/reports/accountant?from=${from}&to=${to}`, { headers: { Authorization: `Bearer ${getStoredToken() || ""}` } });
      if (!res.ok) throw new Error((await res.json().catch(() => null))?.error || "No se pudo armar el Excel.");
      const url = URL.createObjectURL(await res.blob());
      const a = document.createElement("a");
      a.href = url;
      a.download = `pazionart-contador-${from}-a-${to}.xlsx`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 2000);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setExporting(false);
    }
  };

  useEffect(() => {
    let active = true;
    const qs = range ? `?from=${range.from}&to=${range.to}` : "";
    intranetFetch<ReportResponse>(`/api/reports/summary${qs}`)
      .then((d) => {
        if (!active) return;
        setData(d);
        setError(null);
        setLoading(false);
      })
      .catch((e: Error) => {
        if (!active) return;
        setError(e.message);
        setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [range]);

  const pick = (r: { from: string; to: string }) => {
    setLoading(true);
    setRange(r);
  };

  const r = data?.current;
  const prev = data?.previous;
  const dailyIncome = useMemo(() => (r ? r.daily.map((d) => d.restaurante + d.tienda + d.chalets) : []), [r]);

  const field = `rounded-lg border px-2.5 py-1.5 text-xs focus:outline-none ${tone.field} ${isLight ? "" : "[color-scheme:dark]"}`;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl sm:text-4xl">Reportes</h1>
        <p className={`text-sm mt-1 ${tone.muted}`}>Cómo van el restaurante, la tienda y los chalets: ventas, ocupación, gastos y resultado.</p>
      </div>

      {data && (
        <div className="flex flex-wrap items-center gap-2">
          {presets(data.today).map((p) => {
            const on = r && r.from === p.from && r.to === p.to;
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => pick({ from: p.from, to: p.to })}
                className={`px-3 py-1.5 rounded-full text-xs font-semibold border cursor-pointer ${on ? "bg-[#8D996E] border-[#8D996E] text-[#151D14]" : `border-[#8D996E]/25 ${tone.muted}`}`}
              >
                {p.label}
              </button>
            );
          })}
          <span className="inline-flex items-center gap-1.5 ml-auto">
            <input type="date" aria-label="Desde" value={r?.from || ""} max={r?.to} onChange={(e) => e.target.value && r && pick({ from: e.target.value, to: r.to })} className={field} />
            <span className={tone.muted}>–</span>
            <input type="date" aria-label="Hasta" value={r?.to || ""} min={r?.from} onChange={(e) => e.target.value && r && pick({ from: r.from, to: e.target.value })} className={field} />
          </span>
          {loading && <Loader2 className="w-4 h-4 animate-spin" />}
          <button
            type="button"
            onClick={downloadAccountant}
            disabled={exporting || !r}
            title="Excel con todas las ventas, gastos, nómina y cierres de caja del rango elegido"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold bg-[#A45D41] text-white cursor-pointer disabled:opacity-50"
          >
            {exporting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <FileSpreadsheet className="w-3.5 h-3.5" />} Excel para el contador
          </button>
        </div>
      )}

      {error && <div className="p-3 rounded-xl bg-red-500/12 border border-red-500/25 text-xs text-red-400">{error}</div>}
      {!r || !prev ? (
        !error && <Loader2 className="w-4 h-4 animate-spin" />
      ) : (
        <div className={`space-y-6 transition-opacity ${loading ? "opacity-60" : ""}`}>
          <div className="grid gap-3 sm:grid-cols-3">
            {[
              { label: "Ingresos", value: r.totals.income, before: prev.totals.income },
              { label: "Gastos pagados", value: r.totals.expenses, before: prev.totals.expenses, invert: true },
              { label: "Resultado", value: r.totals.profit, before: prev.totals.profit },
            ].map((k) => (
              <Card key={k.label} tone={tone}>
                <p className={`text-[11px] uppercase tracking-wider ${tone.muted}`}>{k.label}</p>
                <p className={`text-2xl font-semibold mt-1 tabular-nums ${k.label === "Resultado" && k.value < 0 ? "text-red-400" : ""}`}>{formatCop(k.value)}</p>
                <Delta now={k.value} before={k.before} invert={k.invert} tone={tone} />
              </Card>
            ))}
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            {[
              { label: "Restaurante", value: r.totals.restaurant, before: prev.totals.restaurant },
              { label: "Tienda", value: r.totals.shop, before: prev.totals.shop },
              { label: "Chalets", value: r.totals.chalets, before: prev.totals.chalets },
            ].map((k) => (
              <Card key={k.label} tone={tone}>
                <div className="flex items-baseline justify-between gap-2">
                  <p className={`text-[11px] uppercase tracking-wider ${tone.muted}`}>{k.label}</p>
                  <span className={`text-[11px] ${tone.muted}`}>{r.totals.income ? pct(k.value / r.totals.income) : ""}</span>
                </div>
                <p className="text-lg font-semibold mt-1 tabular-nums">{formatCop(k.value)}</p>
                <Delta now={k.value} before={k.before} tone={tone} />
              </Card>
            ))}
          </div>

          <BudgetPanel tone={tone} initialMonth={data.today.slice(0, 7)} />

          <Card tone={tone}>
            <div className="flex flex-wrap items-center justify-between gap-2 mb-5">
              <p className="text-sm font-semibold">
                {r.days > 62 ? "Ingresos por mes" : "Ingresos por día"} <span className={`font-normal text-xs ${tone.muted}`}>· {fmtDate(r.from, true)} al {fmtDate(r.to, true)}</span>
              </p>
              <span className="flex items-center gap-3 text-xs">
                <button type="button" onClick={() => setShowTable((v) => !v)} className={`underline cursor-pointer ${tone.muted}`}>
                  {showTable ? "Ver gráfica" : "Ver tabla"}
                </button>
                <button type="button" onClick={() => downloadCsv(r)} className="inline-flex items-center gap-1 font-semibold text-[#A45D41] cursor-pointer">
                  <Download className="w-3.5 h-3.5" /> Excel
                </button>
              </span>
            </div>
            {showTable ? (
              <div className="max-h-80 overflow-y-auto text-xs">
                <table className="w-full tabular-nums">
                  <thead className={tone.muted}>
                    <tr className="text-left">
                      <th className="py-1 font-normal">Fecha</th>
                      <th className="py-1 font-normal text-right">Restaurante</th>
                      <th className="py-1 font-normal text-right">Tienda</th>
                      <th className="py-1 font-normal text-right">Chalets</th>
                      <th className="py-1 font-normal text-right">Gastos</th>
                    </tr>
                  </thead>
                  <tbody>
                    {r.daily.map((d) => (
                      <tr key={d.date} className="border-t border-[#8D996E]/10">
                        <td className="py-1">{fmtDate(d.date)}</td>
                        <td className="py-1 text-right">{formatCop(d.restaurante)}</td>
                        <td className="py-1 text-right">{formatCop(d.tienda)}</td>
                        <td className="py-1 text-right">{formatCop(d.chalets)}</td>
                        <td className="py-1 text-right">{formatCop(d.gastos)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : r.days > 62 ? (
              <Columns
                tone={tone}
                values={monthly(r.daily).map((m) => m.value)}
                labels={monthly(r.daily).map((m) => m.label)}
              />
            ) : (
              <Columns tone={tone} values={dailyIncome} labels={r.daily.map((d) => fmtDate(d.date))} tick={(i) => i === 0 || i === r.daily.length - 1 || (r.days > 14 ? i % 7 === 0 : true)} />
            )}
            <p className={`text-[11px] mt-3 ${tone.muted}`}>Chalets: el valor de cada estadía se reparte entre sus noches. Las propinas no cuentan como ingreso.</p>
          </Card>

          <section className="space-y-3">
            <h2 className="text-xl">Restaurante</h2>
            <div className="grid gap-3 grid-cols-2 lg:grid-cols-5">
              {[
                { label: "Ventas", value: formatCop(r.restaurant.revenue) },
                { label: "Mesas atendidas", value: r.restaurant.tickets.toLocaleString("es-CO"), sub: <Delta now={r.restaurant.tickets} before={prev.restaurant.tickets} tone={tone} /> },
                { label: "Cuenta promedio", value: formatCop(r.restaurant.avgTicket), sub: r.restaurant.guests ? <span className={`text-[11px] ${tone.muted}`}>{formatCop(Math.round(r.restaurant.revenue / r.restaurant.guests))} por comensal</span> : null },
                {
                  label: "Costo de alimentos",
                  value: r.restaurant.revenue ? pct(r.restaurant.foodCost / r.restaurant.revenue) : "—",
                  sub: <span className={`text-[11px] ${tone.muted}`}>{formatCop(r.restaurant.foodCost)} según recetas</span>,
                },
                { label: "Propinas (del equipo)", value: formatCop(r.restaurant.tips) },
              ].map((k) => (
                <Card key={k.label} tone={tone}>
                  <p className={`text-[11px] uppercase tracking-wider ${tone.muted}`}>{k.label}</p>
                  <p className="text-lg font-semibold mt-1 tabular-nums">{k.value}</p>
                  {k.sub}
                </Card>
              ))}
            </div>
            <div className="grid gap-3 lg:grid-cols-2">
              <Card tone={tone} title="Platos más vendidos">
                <BarList
                  tone={tone}
                  rows={r.restaurant.topDishes.map((d) => ({ label: d.name, value: d.revenue, hint: `${d.units} uds · margen ${d.revenue ? pct(1 - d.cost / d.revenue) : "—"}` }))}
                />
              </Card>
              <div className="space-y-3">
                <Card tone={tone} title="Ventas por día de la semana">
                  <Columns tone={tone} height={90} values={[1, 2, 3, 4, 5, 6, 0].map((i) => r.restaurant.weekday[i])} labels={["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"]} />
                </Card>
                <Card tone={tone} title="Horas con más mesas">
                  <Columns
                    tone={tone}
                    height={70}
                    format={(n) => `${n} ${n === 1 ? "mesa" : "mesas"}`}
                    values={hourWindow(r.restaurant.hours).map((h) => r.restaurant.hours[h])}
                    labels={hourWindow(r.restaurant.hours).map((h) => `${h}h`)}
                  />
                </Card>
              </div>
            </div>
            <Card tone={tone} title="Medios de pago">
              <BarList tone={tone} rows={Object.entries(r.restaurant.methods).sort((a, b) => b[1] - a[1]).map(([k, v]) => ({ label: METHOD_LABELS[k] || k, value: v }))} />
            </Card>
          </section>

          <section className="space-y-3">
            <h2 className="text-xl">Chalets</h2>
            <Card tone={tone}>
              <div className="overflow-x-auto">
                <table className="w-full text-sm tabular-nums">
                  <thead className={`text-[11px] uppercase tracking-wider ${tone.muted}`}>
                    <tr className="text-left">
                      <th className="pb-2 font-normal">Chalet</th>
                      <th className="pb-2 font-normal text-right">Noches</th>
                      <th className="pb-2 font-normal text-right">Ocupación</th>
                      <th className="pb-2 font-normal text-right">Estadías</th>
                      <th className="pb-2 font-normal text-right">Tarifa promedio</th>
                      <th className="pb-2 font-normal text-right">Ingresos</th>
                    </tr>
                  </thead>
                  <tbody>
                    {r.chalets.list.map((c) => (
                      <tr key={c.name} className="border-t border-[#8D996E]/10">
                        <td className="py-2">{c.name}</td>
                        <td className="py-2 text-right">
                          {c.nights} de {r.days}
                          {c.blocked > 0 && <span className={`block text-[10px] ${tone.muted}`}>{c.blocked} bloqueadas</span>}
                        </td>
                        <td className="py-2 text-right">
                          <span className="inline-flex items-center gap-2 justify-end">
                            <span className={`hidden sm:inline-block w-16 h-1.5 rounded-full ${isLight ? "bg-[#1A2219]/6" : "bg-[#F5F2ED]/6"}`}>
                              <span className="block h-full rounded-full" style={{ width: `${Math.min(100, c.occupancy * 100)}%`, background: BAR }} />
                            </span>
                            {pct(c.occupancy)}
                          </span>
                        </td>
                        <td className="py-2 text-right">{c.stays}</td>
                        <td className="py-2 text-right">{c.adr ? formatCop(c.adr) : "—"}</td>
                        <td className="py-2 text-right font-semibold">{formatCop(c.revenue)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {r.chalets.unpricedNights > 0 && (
                <p className="text-[11px] mt-3 text-amber-500">
                  {r.chalets.unpricedNights} {r.chalets.unpricedNights === 1 ? "noche no tiene" : "noches no tienen"} valor: Airbnb y Booking no envían el precio por el calendario. Edita esas
                  reservas en Reservas y pon el valor para que cuenten en los ingresos.
                </p>
              )}
            </Card>
            <Card tone={tone} title="Noches por canal">
              <BarList
                tone={tone}
                format={(n) => `${n} ${n === 1 ? "noche" : "noches"}`}
                rows={Object.entries(r.chalets.bySource).sort((a, b) => b[1].nights - a[1].nights).map(([k, v]) => ({ label: SOURCE_LABELS[k] || k, value: v.nights, hint: v.revenue ? formatCop(v.revenue) : undefined }))}
              />
            </Card>
          </section>

          <section className="space-y-3">
            <h2 className="text-xl">Tienda</h2>
            <div className="grid gap-3 grid-cols-2 lg:grid-cols-4">
              {[
                { label: "Ventas", value: formatCop(r.shop.revenue) },
                { label: "Utilidad", value: formatCop(r.shop.profit), sub: r.shop.revenue ? `${pct(r.shop.profit / r.shop.revenue)} de margen` : "" },
                { label: "Número de ventas", value: r.shop.sales.toLocaleString("es-CO") },
                { label: "Venta promedio", value: formatCop(r.shop.avgSale) },
              ].map((k) => (
                <Card key={k.label} tone={tone}>
                  <p className={`text-[11px] uppercase tracking-wider ${tone.muted}`}>{k.label}</p>
                  <p className="text-lg font-semibold mt-1 tabular-nums">{k.value}</p>
                  {k.sub && <p className={`text-[11px] ${tone.muted}`}>{k.sub}</p>}
                </Card>
              ))}
            </div>
            <Card tone={tone} title="Productos más vendidos">
              <BarList tone={tone} rows={r.shop.topProducts.map((p) => ({ label: p.name, value: p.revenue, hint: `${p.units} uds` }))} />
            </Card>
          </section>

          <section className="space-y-3">
            <h2 className="text-xl">Gastos</h2>
            <div className="grid gap-3 lg:grid-cols-2">
              <Card tone={tone} title={`Gastos pagados · ${formatCop(r.expenses.total)}`}>
                <BarList
                  tone={tone}
                  empty="No hay gastos pagados en este periodo."
                  rows={Object.keys(EXPENSE_LABELS)
                    .map((k) => ({ label: EXPENSE_LABELS[k], value: r.expenses[k as "mercado"] }))
                    .filter((x) => x.value > 0)
                    .sort((a, b) => b.value - a.value)}
                />
              </Card>
              <Card tone={tone} title="Proveedores y servicios por sede">
                <BarList
                  tone={tone}
                  empty="Sin pagos a proveedores o servicios en este periodo."
                  rows={Object.entries(r.expenses.byLocation).sort((a, b) => b[1] - a[1]).map(([k, v]) => ({ label: LOCATION_LABELS[k] || k, value: v }))}
                />
              </Card>
            </div>
            <p className={`text-[11px] ${tone.muted}`}>
              Gastos según la fecha en que se pagaron: compras de mercado, pagos registrados en Cuentas por pagar, quincenas cerradas de nómina y prestaciones pagadas. No incluye
              aportes de la empresa a seguridad social ni impuestos; esos los liquida el contador.
            </p>
          </section>
        </div>
      )}
    </div>
  );
}

function hourWindow(hours: number[]) {
  const used = hours.map((n, h) => (n ? h : -1)).filter((h) => h >= 0);
  if (!used.length) return [];
  const a = Math.min(...used), b = Math.max(...used);
  return Array.from({ length: b - a + 1 }, (_, i) => a + i);
}

function monthly(daily: DayRow[]) {
  const map = new Map<string, number>();
  for (const d of daily) map.set(d.date.slice(0, 7), (map.get(d.date.slice(0, 7)) || 0) + d.restaurante + d.tienda + d.chalets);
  return Array.from(map, ([k, value]) => ({
    label: new Date(k + "-15T12:00:00Z").toLocaleDateString("es-CO", { month: "short", timeZone: "UTC" }),
    value,
  }));
}
