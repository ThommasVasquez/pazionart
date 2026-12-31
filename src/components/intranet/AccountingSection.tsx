"use client";

import { useEffect, useMemo, useState } from "react";
import { Ban, BookOpen, ChevronDown, ChevronRight, Download, Loader2, Lock, Plus, Printer, RefreshCw, Search, Trash2, Unlock, X } from "lucide-react";
import { formatCop, getApiBase, getStoredToken, getTodayBogota, intranetFetch } from "@/lib/intranet";
import { LETTERHEAD_CSS, letterheadFoot, letterheadTop } from "@/lib/letterhead";
import { AssetsTab, BankTab, ReceivablesTab } from "./FinanceTabs";
import { CashflowTab, EventsTab } from "@/components/intranet/ProjectionTabs";
import { QuotesTab } from "@/components/intranet/QuotesTab";

interface Tone {
  isLight: boolean;
  surface: string;
  muted: string;
  field: string;
}
type Settings = Record<"start_period" | "regime" | "iva_responsable" | "iva_rate" | "inc_responsable" | "inc_rate" | "niif_group" | "ica_alojamiento" | "ica_restaurante" | "ica_comercio" | "fontur_rate" | "provisions" | "iva_period" | "ica_avisos" | "fontur_restaurant" | "taxpayer" | "renta_rate" | "acct_merma" | "acct_consumo" | "acct_ajuste" | "acct_faltante" | "acct_sobrante" | "acct_gasto_caja" | "acct_retiro", string>;
interface TaxDraft {
  kind: string;
  label: string;
  from: string;
  to: string;
  lines: Array<{ label: string; value: number; base?: number; strong?: boolean; total?: boolean }>;
  notes: string[];
  settings: { regime: string; iva_period: string; taxpayer: string };
}
interface Overview {
  period: string;
  settings: Settings;
  status: "abierto" | "cerrado";
  periodInfo: { closed_by_name: string | null; closed_at: string | null; reopened_by_name: string | null; reopened_at: string | null; reopen_reason: string } | null;
  expected: number;
  pending: number;
  counts: Array<{ type: string; c: number; t: number }>;
  result: number;
  income: IncomeStatement;
  periods: Array<{ period: string; status: string; closed_by_name: string | null; closed_at: string | null; reopened_by_name: string | null; reopen_reason: string }>;
  before: boolean;
  autoSync: { at: string; created: number; replaced: number; annulled: number; errors: string[] } | null;
  notices: string[];
}
interface Entry {
  line: number;
  account: string;
  accountName: string;
  thirdId: string;
  thirdName: string;
  costCenter: string;
  description: string;
  debit: number;
  credit: number;
}
interface Voucher {
  id: string;
  type: string;
  typeLabel: string;
  number: string;
  date: string;
  description: string;
  source: "auto" | "manual" | "anulacion";
  status: "contabilizado" | "anulado";
  total: number;
  createdByName: string;
  reverses: string | null;
  reversedBy: string | null;
  entries: Entry[];
}
interface Account {
  code: string;
  name: string;
  active: boolean;
  custom: boolean;
  nature: "D" | "C";
  level: number;
  used: boolean;
}
interface Row {
  code: string;
  name: string;
  value: number;
}
interface IncomeStatement {
  income: Row[];
  costs: Row[];
  gross: number;
  admin: Row[];
  sales: Row[];
  operating: number;
  otherIncome: Row[];
  nonOp: Row[];
  beforeTax: number;
  tax: Row[];
  net: number;
}
interface Statements {
  period: string;
  end: string;
  yearStart: string;
  income: IncomeStatement;
  balance: { assets: Row[]; liabilities: Row[]; equity: Row[]; totalAssets: number; totalLiabilities: number; totalEquity: number; result: number };
}

const TYPES: Record<string, string> = { VT: "Ventas del día", FA: "Alojamiento", RC: "Recibo de caja", CC: "Compra o gasto", CE: "Egreso", NM: "Nómina", AJ: "Ajuste", AN: "Anulación" };
const CENTERS: Record<string, string> = { chalets: "Chalets", restaurante: "Restaurante", tienda: "Tienda", fundacion: "Fundación", casinew: "Casi New", personal: "Personal", general: "General" };
const TABS = [
  { id: "resumen", label: "Resumen y cierre" },
  { id: "comprobantes", label: "Comprobantes" },
  { id: "libros", label: "Libros" },
  { id: "estados", label: "Estados financieros" },
  { id: "impuestos", label: "Impuestos" },
  { id: "cotizaciones", label: "Cotizaciones" },
  { id: "cartera", label: "Cartera" },
  { id: "eventos", label: "Ganancia por evento" },
  { id: "proyeccion", label: "Proyección de caja" },
  { id: "bancos", label: "Bancos" },
  { id: "activos", label: "Activos fijos" },
  { id: "cuentas", label: "Plan de cuentas" },
  { id: "parametros", label: "Parámetros" },
] as const;
type TabId = (typeof TABS)[number]["id"];

const esc = (s: string) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c] as string);
const monthLabel = (p: string) => new Date(p + "-15T12:00:00Z").toLocaleDateString("es-CO", { month: "long", year: "numeric", timeZone: "UTC" });
const MonthTitle = (p: string) => { const t = monthLabel(p); return t.charAt(0).toUpperCase() + t.slice(1); };
const btn = "inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-semibold cursor-pointer disabled:opacity-50";
const primary = `${btn} bg-[#A45D41] hover:bg-[#bd7356] text-[#F5F2ED]`;
const outline = `${btn} border border-[#8D996E]/30`;

async function download(path: string, name: string) {
  const res = await fetch(`${getApiBase()}${path}`, { headers: { Authorization: `Bearer ${getStoredToken() || ""}` } });
  if (!res.ok) {
    const d = (await res.json().catch(() => ({}))) as { error?: string };
    window.alert(d.error || "No se pudo descargar.");
    return;
  }
  const a = document.createElement("a");
  a.href = URL.createObjectURL(await res.blob());
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 30000);
}

function Err({ msg }: { msg: string | null }) {
  if (!msg) return null;
  return <div className="p-2.5 rounded-lg bg-red-500/12 border border-red-500/25 text-xs text-red-400">{msg}</div>;
}

export default function AccountingSection({ isLight }: { isLight: boolean }) {
  const tone: Tone = {
    isLight,
    surface: isLight ? "bg-white border-[#1A2219]/10 text-[#1A2219]" : "bg-[#1B251A] border-[#8D996E]/15 text-[#F5F2ED]",
    muted: isLight ? "text-[#1A2219]/60" : "text-[#F5F2ED]/55",
    field: isLight ? "bg-white border-[#1A2219]/15 text-[#1A2219]" : "bg-[#0F150E] border-[#8D996E]/20 text-[#F5F2ED]",
  };
  const [tab, setTab] = useState<TabId>("resumen");
  const [period, setPeriod] = useState(() => getTodayBogota().slice(0, 7));
  const field = `rounded-lg border px-3 py-2 text-sm focus:outline-none ${tone.field} ${isLight ? "" : "[color-scheme:dark]"}`;
  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl sm:text-4xl">Contabilidad</h1>
          <p className={`text-sm mt-1 ${tone.muted}`}>
            Partida doble con el PUC. Las ventas, reservas, compras, pagos y nóminas se contabilizan solas. Un comprobante nunca se edita ni se borra: se anula con otro.
          </p>
        </div>
        <label className="block shrink-0">
          <span className={`block text-[11px] mb-1 ${tone.muted}`}>Mes</span>
          <input type="month" value={period} onChange={(e) => e.target.value && setPeriod(e.target.value)} className={field} />
        </label>
      </div>
      <div className="flex gap-1 overflow-x-auto border-b border-[#8D996E]/20">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={(e) => {
              setTab(t.id);
              e.currentTarget.scrollIntoView({ block: "nearest", inline: "center" });
            }}
            className={`px-3.5 py-2 text-sm font-semibold whitespace-nowrap border-b-2 -mb-px cursor-pointer ${tab === t.id ? "border-[#A45D41] text-[#A45D41]" : `border-transparent ${tone.muted}`}`}
          >
            {t.label}
          </button>
        ))}
      </div>
      {tab === "resumen" && <SummaryTab tone={tone} period={period} field={field} />}
      {tab === "comprobantes" && <VouchersTab tone={tone} period={period} field={field} />}
      {tab === "libros" && <BooksTab tone={tone} period={period} field={field} />}
      {tab === "estados" && <StatementsTab tone={tone} period={period} />}
      {tab === "impuestos" && <TaxesTab tone={tone} period={period} field={field} />}
      {tab === "cuentas" && <AccountsTab tone={tone} field={field} />}
      {tab === "cotizaciones" && <QuotesTab tone={tone} field={field} />}
      {tab === "cartera" && <ReceivablesTab tone={tone} field={field} />}
      {tab === "eventos" && <EventsTab tone={tone} field={field} />}
      {tab === "proyeccion" && <CashflowTab tone={tone} field={field} />}
      {tab === "bancos" && <BankTab tone={tone} field={field} period={period} />}
      {tab === "activos" && <AssetsTab tone={tone} field={field} />}
      {tab === "parametros" && (
        <div className="space-y-5">
          <SettingsTab tone={tone} field={field} />
          <RetentionTableCard tone={tone} field={field} />
        </div>
      )}
    </div>
  );
}

function SummaryTab({ tone, period, field }: { tone: Tone; period: string; field: string }) {
  const [data, setData] = useState<Overview | null>(null);
  const [centers, setCenters] = useState<Array<{ costCenter: string; label: string; income: number; costs: number; expenses: number; result: number }>>([]);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [tick, setTick] = useState(0);
  const [to, setTo] = useState(period);
  useEffect(() => {
    let active = true;
    Promise.all([
      intranetFetch<Overview>(`/api/accounting/overview?period=${period}`),
      intranetFetch<{ centers: typeof centers }>(`/api/accounting/cost-centers?from=${period.slice(0, 4)}-01&to=${period}`),
    ])
      .then(([o, c]) => {
        if (!active) return;
        setData(o);
        setCenters(c.centers);
        setError(null);
      })
      .catch((e: Error) => active && setError(e.message));
    return () => {
      active = false;
    };
  }, [period, tick]);

  const run = async (kind: "sync" | "close" | "reopen") => {
    let reason = "";
    if (kind === "reopen") {
      reason = window.prompt(`¿Por qué se reabre ${monthLabel(period)}? Queda en la Bitácora.`) || "";
      if (!reason.trim()) return;
    }
    if (kind === "close" && !window.confirm(`Se contabiliza todo lo pendiente y se cierra ${monthLabel(period)}. Después no se pueden registrar comprobantes con esa fecha sin reabrirlo. ¿Continuar?`)) return;
    setBusy(kind);
    setMsg(null);
    setError(null);
    try {
      const path = kind === "sync" ? "/api/accounting/sync" : `/api/accounting/periods/${period}/${kind}`;
      const r = await intranetFetch<{ result?: { created: number; replaced: number; annulled: number; unchanged: number; errors: string[] } }>(path, { method: "POST", body: JSON.stringify({ period, reason }) });
      if (r.result) {
        const x = r.result;
        setMsg(`${x.created} comprobantes nuevos, ${x.replaced} rehechos porque cambió el origen, ${x.annulled} anulados y ${x.unchanged} sin cambios.${x.errors.length ? " Con error: " + x.errors.join(" · ") : ""}`);
      } else setMsg(kind === "reopen" ? "Mes reabierto." : "Listo.");
      setTick((t) => t + 1);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(null);
    }
  };

  if (!data) return error ? <Err msg={error} /> : <Loader2 className="w-5 h-5 animate-spin" />;
  const closed = data.status === "cerrado";
  const I = data.income;
  const sum = (rows: Row[]) => rows.reduce((a, r) => a + r.value, 0);
  return (
    <div className="space-y-5">
      <div className={`rounded-2xl border p-4 space-y-3 ${tone.surface}`}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-sm font-semibold">{MonthTitle(period)}</p>
            <p className={`text-xs ${tone.muted}`}>
              {closed ? (
                <>
                  <Lock className="inline w-3.5 h-3.5 -mt-0.5" /> Cerrado por {data.periodInfo?.closed_by_name} el {data.periodInfo?.closed_at?.slice(0, 10)}
                </>
              ) : data.before ? (
                `La contabilidad empieza en ${data.settings.start_period}. Cámbialo en Parámetros para incluir este mes.`
              ) : data.pending ? (
                `${data.pending} de ${data.expected} documentos sin contabilizar.`
              ) : (
                `Todo contabilizado (${data.expected} documentos).`
              )}
              {data.periodInfo?.reopened_by_name && !closed ? ` Reabierto por ${data.periodInfo.reopened_by_name}: ${data.periodInfo.reopen_reason}` : ""}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {!closed && !data.before && (
              <button type="button" disabled={!!busy} onClick={() => void run("sync")} className={outline}>
                {busy === "sync" ? <Loader2 className="w-4 h-4 animate-spin" /> : <RefreshCw className="w-4 h-4" />} Contabilizar el mes
              </button>
            )}
            {closed ? (
              <button type="button" disabled={!!busy} onClick={() => void run("reopen")} className={outline}>
                <Unlock className="w-4 h-4" /> Reabrir
              </button>
            ) : (
              <button type="button" disabled={!!busy} onClick={() => void run("close")} className={primary}>
                {busy === "close" ? <Loader2 className="w-4 h-4 animate-spin" /> : <Lock className="w-4 h-4" />} Cerrar el mes
              </button>
            )}
          </div>
        </div>
        {!closed && !data.before && (
          <p className={`text-xs ${tone.muted}`}>
            Cada noche se contabiliza solo lo del día anterior.
            {data.autoSync && ` Última vez: ${new Date(data.autoSync.at).toLocaleString("es-CO", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit", timeZone: "America/Bogota" })}, ${data.autoSync.created + data.autoSync.replaced} ${data.autoSync.created + data.autoSync.replaced === 1 ? "comprobante" : "comprobantes"}.`}
          </p>
        )}
        {data.autoSync && data.autoSync.errors.length > 0 && <Err msg={`La contabilización automática tuvo errores: ${data.autoSync.errors.join(" · ")}`} />}
        {(data.notices || []).map((t) => (
          <p key={t} className="text-xs text-amber-500">
            {t}
          </p>
        ))}
        {msg && <p className="text-xs text-emerald-500">{msg}</p>}
        <Err msg={error} />
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {data.counts.map((c) => (
            <div key={c.type} className="rounded-xl bg-[#8D996E]/10 px-3 py-2">
              <p className={`text-[11px] ${tone.muted}`}>{TYPES[c.type] || c.type}</p>
              <p className="text-sm font-semibold">
                {c.c} · <span className="tabular-nums">{formatCop(c.t)}</span>
              </p>
            </div>
          ))}
        </div>
      </div>

      <div className="grid md:grid-cols-2 gap-4">
        <div className={`rounded-2xl border p-4 ${tone.surface}`}>
          <p className="text-sm font-semibold mb-2">Resultado del año hasta {monthLabel(period)}</p>
          {[
            ["Ingresos operacionales", sum(I.income)],
            ["Costo de ventas", -sum(I.costs)],
            ["Gastos de administración", -sum(I.admin)],
            ["Otros ingresos y gastos", sum(I.otherIncome) - sum(I.nonOp)],
          ].map(([l, v]) => (
            <div key={l as string} className="flex justify-between text-sm py-1">
              <span className={tone.muted}>{l}</span>
              <span className="tabular-nums">{formatCop(v as number)}</span>
            </div>
          ))}
          <div className="flex justify-between text-sm font-bold pt-2 mt-1 border-t border-[#8D996E]/20">
            <span>{I.net >= 0 ? "Utilidad" : "Pérdida"}</span>
            <span className={`tabular-nums ${I.net >= 0 ? "text-emerald-500" : "text-red-400"}`}>{formatCop(I.net)}</span>
          </div>
        </div>
        <div className={`rounded-2xl border p-4 ${tone.surface}`}>
          <p className="text-sm font-semibold mb-2">Por centro de costo (año)</p>
          {centers.length === 0 && <p className={`text-xs ${tone.muted}`}>Sin movimientos.</p>}
          {centers.map((c) => (
            <div key={c.costCenter} className="flex justify-between text-sm py-1 gap-2">
              <span>{c.label}</span>
              <span className={`text-[11px] ${tone.muted} ml-auto`}>ingresos {formatCop(c.income)}</span>
              <span className={`tabular-nums w-28 text-right ${c.result >= 0 ? "" : "text-red-400"}`}>{formatCop(c.result)}</span>
            </div>
          ))}
        </div>
      </div>

      <div className={`rounded-2xl border p-4 space-y-3 ${tone.surface}`}>
        <p className="text-sm font-semibold">Libros para el contador</p>
        <p className={`text-xs ${tone.muted}`}>Libro diario, mayor y balance de prueba, auxiliar por tercero, estado de resultados y situación financiera, en Excel.</p>
        <div className="flex flex-wrap items-end gap-2">
          <label className="block">
            <span className={`block text-[11px] mb-1 ${tone.muted}`}>Hasta</span>
            <input type="month" value={to < period ? period : to} min={period} onChange={(e) => setTo(e.target.value)} className={field} />
          </label>
          <button type="button" onClick={() => void download(`/api/accounting/export?from=${period}&to=${to < period ? period : to}`, `libros-${period}.xlsx`)} className={outline}>
            <Download className="w-4 h-4" /> Descargar libros
          </button>
        </div>
      </div>

      {data.periods.length > 0 && (
        <div className={`rounded-2xl border p-4 ${tone.surface}`}>
          <p className="text-sm font-semibold mb-2">Historial de cierres</p>
          {data.periods.map((p) => (
            <p key={p.period} className="text-xs py-1">
              <span className="font-semibold">{MonthTitle(p.period)}</span>{" "}
              <span className={tone.muted}>
                {p.status === "cerrado" ? `cerrado por ${p.closed_by_name} el ${p.closed_at?.slice(0, 10)}` : `reabierto por ${p.reopened_by_name}: ${p.reopen_reason}`}
              </span>
            </p>
          ))}
        </div>
      )}
    </div>
  );
}

function VouchersTab({ tone, period, field }: { tone: Tone; period: string; field: string }) {
  const [list, setList] = useState<Voucher[] | null>(null);
  const [type, setType] = useState("");
  const [q, setQ] = useState("");
  const [open, setOpen] = useState<Set<string>>(new Set());
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [tick, setTick] = useState(0);
  useEffect(() => {
    let active = true;
    const t = setTimeout(() => {
      intranetFetch<{ vouchers: Voucher[] }>(`/api/accounting/vouchers?period=${period}&type=${type}&q=${encodeURIComponent(q)}`)
        .then((d) => active && (setList(d.vouchers), setError(null)))
        .catch((e: Error) => active && setError(e.message));
    }, 250);
    return () => {
      active = false;
      clearTimeout(t);
    };
  }, [period, type, q, tick]);
  const annul = async (v: Voucher) => {
    const reason = window.prompt(`Motivo para anular ${v.number}:`);
    if (!reason?.trim()) return;
    try {
      await intranetFetch(`/api/accounting/vouchers/${v.id}/annul`, { method: "POST", body: JSON.stringify({ reason }) });
      setTick((t) => t + 1);
    } catch (e) {
      window.alert((e as Error).message);
    }
  };
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2 items-center">
        <select value={type} onChange={(e) => setType(e.target.value)} className={field}>
          <option value="">Todos los tipos</option>
          {Object.entries(TYPES).map(([k, l]) => (
            <option key={k} value={k}>
              {k} · {l}
            </option>
          ))}
        </select>
        <div className="relative">
          <Search className={`absolute left-2.5 top-2.5 w-4 h-4 ${tone.muted}`} />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar" className={`${field} pl-8`} />
        </div>
        <button type="button" onClick={() => setCreating(true)} className={`${primary} ml-auto`}>
          <Plus className="w-4 h-4" /> Comprobante de ajuste
        </button>
      </div>
      <Err msg={error} />
      {list === null ? (
        <Loader2 className="w-5 h-5 animate-spin" />
      ) : list.length === 0 ? (
        <p className={`text-sm ${tone.muted}`}>No hay comprobantes en este mes. En «Resumen y cierre» usa «Contabilizar el mes», o espera: se contabiliza solo cada noche.</p>
      ) : (
        <div className={`rounded-2xl border divide-y divide-[#8D996E]/12 ${tone.surface}`}>
          {list.map((v) => {
            const isOpen = open.has(v.id);
            return (
              <div key={v.id}>
                <button
                  type="button"
                  onClick={() => setOpen((s) => { const n = new Set(s); if (n.has(v.id)) n.delete(v.id); else n.add(v.id); return n; })}
                  className="w-full flex items-center gap-3 px-4 py-2.5 text-left text-sm hover:bg-[#8D996E]/6 cursor-pointer"
                >
                  {isOpen ? <ChevronDown className="w-4 h-4 shrink-0" /> : <ChevronRight className="w-4 h-4 shrink-0" />}
                  <span className="font-mono text-xs w-32 shrink-0">{v.number}</span>
                  <span className={`text-xs w-20 shrink-0 ${tone.muted}`}>{v.date}</span>
                  <span className={`flex-1 truncate ${v.status === "anulado" ? "line-through opacity-60" : ""}`}>{v.description}</span>
                  {v.status === "anulado" && <span className="text-[10px] px-2 py-0.5 rounded-full bg-red-500/15 text-red-400 shrink-0">anulado con {v.reversedBy}</span>}
                  <span className="tabular-nums shrink-0">{formatCop(v.total)}</span>
                </button>
                {isOpen && (
                  <div className="px-4 pb-3 overflow-x-auto">
                    <table className="w-full text-xs min-w-[640px]">
                      <thead className={tone.muted}>
                        <tr>
                          <th className="text-left font-medium py-1">Cuenta</th>
                          <th className="text-left font-medium">Tercero</th>
                          <th className="text-left font-medium">Centro</th>
                          <th className="text-left font-medium">Detalle</th>
                          <th className="text-right font-medium">Débito</th>
                          <th className="text-right font-medium">Crédito</th>
                        </tr>
                      </thead>
                      <tbody>
                        {v.entries.map((e) => (
                          <tr key={e.line} className="border-t border-[#8D996E]/10">
                            <td className="py-1">
                              <span className="font-mono">{e.account}</span> {e.accountName}
                            </td>
                            <td>{e.thirdName ? `${e.thirdName}${e.thirdId ? " · " + e.thirdId : ""}` : ""}</td>
                            <td>{CENTERS[e.costCenter] || e.costCenter}</td>
                            <td className={tone.muted}>{e.description}</td>
                            <td className="text-right tabular-nums">{e.debit ? formatCop(e.debit) : ""}</td>
                            <td className="text-right tabular-nums">{e.credit ? formatCop(e.credit) : ""}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                    <div className={`flex flex-wrap items-center gap-3 mt-2 text-[11px] ${tone.muted}`}>
                      <span>
                        {v.typeLabel} · {v.source === "auto" ? "automático" : `por ${v.createdByName}`}
                        {v.reverses ? ` · anula ${v.reverses}` : ""}
                      </span>
                      {v.source === "manual" && v.status === "contabilizado" && (
                        <button type="button" onClick={() => void annul(v)} className="inline-flex items-center gap-1 text-red-400 hover:underline cursor-pointer ml-auto">
                          <Ban className="w-3.5 h-3.5" /> Anular
                        </button>
                      )}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
      {creating && <ManualVoucher tone={tone} field={field} period={period} onClose={() => setCreating(false)} onSaved={() => { setCreating(false); setTick((t) => t + 1); }} />}
    </div>
  );
}

function useAccounts() {
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [tick, setTick] = useState(0);
  useEffect(() => {
    let active = true;
    intranetFetch<{ accounts: Account[] }>("/api/accounting/accounts").then((d) => active && setAccounts(d.accounts)).catch(() => {});
    return () => {
      active = false;
    };
  }, [tick]);
  return { accounts, reload: () => setTick((t) => t + 1) };
}

function ManualVoucher({ tone, field, period, onClose, onSaved }: { tone: Tone; field: string; period: string; onClose: () => void; onSaved: () => void }) {
  const { accounts } = useAccounts();
  const leaf = accounts.filter((a) => a.active && a.level >= 6);
  const today = getTodayBogota();
  const [date, setDate] = useState(today.startsWith(period) ? today : `${period}-01`);
  const [description, setDescription] = useState("");
  const blank = { account: "", thirdId: "", thirdName: "", costCenter: "general", description: "", debit: "", credit: "" };
  const [lines, setLines] = useState([{ ...blank }, { ...blank }]);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const d = lines.reduce((a, l) => a + (Number(l.debit) || 0), 0);
  const c = lines.reduce((a, l) => a + (Number(l.credit) || 0), 0);
  const set = (i: number, k: keyof typeof blank, v: string) => setLines((ls) => ls.map((l, j) => (j === i ? { ...l, [k]: v } : l)));
  const save = async () => {
    setSaving(true);
    setError(null);
    try {
      await intranetFetch("/api/accounting/vouchers", { method: "POST", body: JSON.stringify({ date, description, lines: lines.map((l) => ({ ...l, account: l.account.split(" ")[0] })) }) });
      onSaved();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setSaving(false);
    }
  };
  const small = `${field} !px-2 !py-1.5 text-xs w-full`;
  return (
    <div className="fixed inset-0 z-50 bg-black/50 flex items-start sm:items-center justify-center p-3 overflow-y-auto" onClick={onClose}>
      <div className={`w-full max-w-5xl rounded-2xl border p-5 space-y-4 ${tone.surface}`} onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between">
          <p className="text-lg font-semibold">Comprobante de ajuste</p>
          <button type="button" onClick={onClose} className="cursor-pointer">
            <X className="w-5 h-5" />
          </button>
        </div>
        <p className={`text-xs ${tone.muted}`}>Para lo que no sale de otro módulo: saldos iniciales, depreciaciones, provisiones, ajustes del contador. Usa cuentas auxiliares de 6 dígitos o más.</p>
        <div className="grid sm:grid-cols-[160px_1fr] gap-3">
          <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className={field} />
          <input value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Descripción del comprobante" className={field} />
        </div>
        <datalist id="acc-list">
          {leaf.map((a) => (
            <option key={a.code} value={`${a.code} ${a.name}`} />
          ))}
        </datalist>
        <div className="overflow-x-auto">
          <table className="w-full text-xs min-w-[860px]">
            <thead className={tone.muted}>
              <tr>
                <th className="text-left font-medium pb-1 w-[24%]">Cuenta</th>
                <th className="text-left font-medium w-[11%]">NIT / doc.</th>
                <th className="text-left font-medium w-[15%]">Tercero</th>
                <th className="text-left font-medium w-[11%]">Centro</th>
                <th className="text-left font-medium">Detalle</th>
                <th className="text-left font-medium w-[11%]">Débito</th>
                <th className="text-left font-medium w-[11%]">Crédito</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {lines.map((l, i) => (
                <tr key={i}>
                  <td className="pr-1 py-0.5"><input list="acc-list" value={l.account} onChange={(e) => set(i, "account", e.target.value)} className={small} /></td>
                  <td className="pr-1"><input value={l.thirdId} onChange={(e) => set(i, "thirdId", e.target.value)} className={small} /></td>
                  <td className="pr-1"><input value={l.thirdName} onChange={(e) => set(i, "thirdName", e.target.value)} className={small} /></td>
                  <td className="pr-1">
                    <select value={l.costCenter} onChange={(e) => set(i, "costCenter", e.target.value)} className={small}>
                      {Object.entries(CENTERS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                    </select>
                  </td>
                  <td className="pr-1"><input value={l.description} onChange={(e) => set(i, "description", e.target.value)} className={small} /></td>
                  <td className="pr-1"><input inputMode="numeric" value={l.debit} onChange={(e) => set(i, "debit", e.target.value.replace(/\D/g, ""))} className={small} /></td>
                  <td className="pr-1"><input inputMode="numeric" value={l.credit} onChange={(e) => set(i, "credit", e.target.value.replace(/\D/g, ""))} className={small} /></td>
                  <td>
                    {lines.length > 2 && (
                      <button type="button" onClick={() => setLines((ls) => ls.filter((_, j) => j !== i))} className="cursor-pointer opacity-60 hover:opacity-100">
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <button type="button" onClick={() => setLines((ls) => [...ls, { ...blank }])} className={outline}>
            <Plus className="w-4 h-4" /> Línea
          </button>
          <span className={`text-xs ml-auto ${d === c && d > 0 ? "text-emerald-500" : "text-amber-500"}`}>
            Débitos {formatCop(d)} · Créditos {formatCop(c)} {d === c && d > 0 ? "· cuadra" : `· diferencia ${formatCop(Math.abs(d - c))}`}
          </span>
        </div>
        <Err msg={error} />
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} className={outline}>Cancelar</button>
          <button type="button" disabled={saving || d !== c || !d} onClick={() => void save()} className={primary}>
            {saving && <Loader2 className="w-4 h-4 animate-spin" />} Contabilizar
          </button>
        </div>
      </div>
    </div>
  );
}

function BooksTab({ tone, period, field }: { tone: Tone; period: string; field: string }) {
  const [level, setLevel] = useState(4);
  const [rows, setRows] = useState<Array<{ code: string; name: string; level: number; initial: number; debit: number; credit: number; final: number }> | null>(null);
  const [totals, setTotals] = useState({ debit: 0, credit: 0 });
  const [aux, setAux] = useState({ account: "", third: "" });
  const [auxData, setAuxData] = useState<{ initial: number; final: number; lines: Array<{ date: string; number: string; account: string; accountName: string; thirdName: string; description: string; debit: number; credit: number; balance: number }> } | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    let active = true;
    intranetFetch<{ accounts: NonNullable<typeof rows>; totals: typeof totals }>(`/api/accounting/trial-balance?from=${period}&to=${period}`)
      .then((d) => active && (setRows(d.accounts), setTotals(d.totals)))
      .catch((e: Error) => active && setError(e.message));
    return () => {
      active = false;
    };
  }, [period]);
  const loadAux = async (account = aux.account, third = aux.third) => {
    setError(null);
    try {
      setAuxData(await intranetFetch(`/api/accounting/auxiliary?from=${period}&to=${period}&account=${encodeURIComponent(account)}&third=${encodeURIComponent(third)}`));
    } catch (e) {
      setError((e as Error).message);
    }
  };
  const shown = (rows || []).filter((r) => r.level <= level);
  return (
    <div className="space-y-5">
      <Err msg={error} />
      <div className={`rounded-2xl border p-4 space-y-3 ${tone.surface}`}>
        <div className="flex flex-wrap items-center gap-2 justify-between">
          <div>
            <p className="text-sm font-semibold">Libro mayor y balance de prueba</p>
            <p className={`text-xs ${tone.muted}`}>
              Débitos {formatCop(totals.debit)} · Créditos {formatCop(totals.credit)} {totals.debit === totals.credit ? "· cuadra" : "· NO cuadra"}
            </p>
          </div>
          <select value={level} onChange={(e) => setLevel(Number(e.target.value))} className={field}>
            <option value={1}>Clases</option>
            <option value={2}>Grupos</option>
            <option value={4}>Cuentas</option>
            <option value={10}>Auxiliares</option>
          </select>
        </div>
        {rows === null ? (
          <Loader2 className="w-5 h-5 animate-spin" />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs min-w-[640px]">
              <thead className={tone.muted}>
                <tr>
                  <th className="text-left font-medium py-1">Cuenta</th>
                  <th className="text-right font-medium">Saldo inicial</th>
                  <th className="text-right font-medium">Débitos</th>
                  <th className="text-right font-medium">Créditos</th>
                  <th className="text-right font-medium">Saldo final</th>
                </tr>
              </thead>
              <tbody>
                {shown.map((r) => (
                  <tr key={r.code} className={`border-t border-[#8D996E]/10 ${r.level <= 2 ? "font-semibold" : ""}`}>
                    <td className="py-1" style={{ paddingLeft: (Math.min(r.level, 6) - 1) * 3 }}>
                      <button type="button" onClick={() => { setAux({ account: r.code, third: "" }); void loadAux(r.code, ""); }} className="hover:underline cursor-pointer text-left">
                        <span className="font-mono">{r.code}</span> {r.name}
                      </button>
                    </td>
                    <td className="text-right tabular-nums">{formatCop(r.initial)}</td>
                    <td className="text-right tabular-nums">{formatCop(r.debit)}</td>
                    <td className="text-right tabular-nums">{formatCop(r.credit)}</td>
                    <td className="text-right tabular-nums">{formatCop(r.final)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
      <div className={`rounded-2xl border p-4 space-y-3 ${tone.surface}`}>
        <p className="text-sm font-semibold">Auxiliar por cuenta o tercero</p>
        <div className="flex flex-wrap gap-2">
          <input value={aux.account} onChange={(e) => setAux((a) => ({ ...a, account: e.target.value }))} placeholder="Cuenta (p. ej. 2205)" className={field} />
          <input value={aux.third} onChange={(e) => setAux((a) => ({ ...a, third: e.target.value }))} placeholder="NIT o nombre del tercero" className={field} />
          <button type="button" onClick={() => void loadAux()} className={outline}>
            <BookOpen className="w-4 h-4" /> Ver movimientos
          </button>
        </div>
        {auxData && (
          <div className="overflow-x-auto">
            <table className="w-full text-xs min-w-[720px]">
              <thead className={tone.muted}>
                <tr>
                  <th className="text-left font-medium py-1">Fecha</th>
                  <th className="text-left font-medium">Comprobante</th>
                  <th className="text-left font-medium">Cuenta</th>
                  <th className="text-left font-medium">Tercero</th>
                  <th className="text-left font-medium">Detalle</th>
                  <th className="text-right font-medium">Débito</th>
                  <th className="text-right font-medium">Crédito</th>
                  <th className="text-right font-medium">Saldo</th>
                </tr>
              </thead>
              <tbody>
                <tr className={tone.muted}>
                  <td colSpan={7} className="py-1">Saldo inicial</td>
                  <td className="text-right tabular-nums">{formatCop(auxData.initial)}</td>
                </tr>
                {auxData.lines.map((l, i) => (
                  <tr key={i} className="border-t border-[#8D996E]/10">
                    <td className="py-1">{l.date}</td>
                    <td className="font-mono">{l.number}</td>
                    <td>{l.account}</td>
                    <td>{l.thirdName}</td>
                    <td className={tone.muted}>{l.description}</td>
                    <td className="text-right tabular-nums">{l.debit ? formatCop(l.debit) : ""}</td>
                    <td className="text-right tabular-nums">{l.credit ? formatCop(l.credit) : ""}</td>
                    <td className="text-right tabular-nums">{formatCop(l.balance)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

function statementsHtml(s: Statements) {
  const row = (r: Row) => `<tr><td class="c">${esc(r.code)}</td><td>${esc(r.name)}</td><td class="n">${formatCop(r.value)}</td></tr>`;
  const tot = (l: string, v: number, strong = false) => `<tr class="${strong ? "tot" : "sub"}"><td></td><td>${esc(l)}</td><td class="n">${formatCop(v)}</td></tr>`;
  const sec = (title: string, rows: Row[]) => (rows.length ? `<tr class="h"><td colspan="3">${esc(title)}</td></tr>${rows.map(row).join("")}${tot("Total " + title.toLowerCase(), rows.reduce((a, r) => a + r.value, 0))}` : "");
  const I = s.income;
  const B = s.balance;
  const fmt = (d: string) => new Date(d + "T12:00:00Z").toLocaleDateString("es-CO", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
  return `<!DOCTYPE html><html lang="es"><head><meta charset="utf-8"><title>Estados financieros ${s.end}</title><style>body{font-family:-apple-system,Segoe UI,Helvetica,Arial,sans-serif;color:#1A2219;margin:0;font-size:12px}
h1{font-size:16px;margin:0 0 2px}.sub0{color:#5A6258;margin:0 0 12px}table{width:100%;border-collapse:collapse;margin-bottom:18px}td{padding:4px 0;border-bottom:1px solid #eee}.c{width:70px;color:#777;font-family:monospace}.n{text-align:right;white-space:nowrap}
tr.h td{font-weight:700;color:#A45D41;text-transform:uppercase;font-size:10.5px;letter-spacing:.05em;padding-top:10px;border-bottom:1px solid #ccc}tr.sub td{font-weight:600}tr.tot td{font-weight:800;font-size:13px;border-bottom:2px solid #1A2219}
.pb{break-before:page}.sign{display:grid;grid-template-columns:1fr 1fr;gap:40px;margin-top:48px}.sign div{border-top:1px solid #999;padding-top:6px;color:#5A6258;font-size:11px}${LETTERHEAD_CSS}</style></head><body>${letterheadTop()}<div class="lh-body">
<h1>Estado de situación financiera</h1><p class="sub0">Al ${fmt(s.end)} · cifras en pesos colombianos</p><table>
${sec("Activo", B.assets)}${sec("Pasivo", B.liabilities)}<tr class="h"><td colspan="3">Patrimonio</td></tr>${B.equity.map(row).join("")}<tr><td class="c"></td><td>Resultado del ejercicio</td><td class="n">${formatCop(B.result)}</td></tr>${tot("Total patrimonio", B.totalEquity)}
${tot("Total activo", B.totalAssets, true)}${tot("Total pasivo y patrimonio", B.totalLiabilities + B.totalEquity, true)}</table>
<h1 class="pb">Estado de resultados</h1><p class="sub0">Del ${fmt(s.yearStart)} al ${fmt(s.end)}</p><table>
${sec("Ingresos operacionales", I.income)}${sec("Costo de ventas", I.costs)}${tot("Utilidad bruta", I.gross, true)}${sec("Gastos de administración", I.admin)}${sec("Gastos de ventas", I.sales)}${tot("Utilidad operacional", I.operating, true)}
${sec("Ingresos no operacionales", I.otherIncome)}${sec("Gastos no operacionales", I.nonOp)}${tot("Resultado antes de impuestos", I.beforeTax, true)}${sec("Impuesto de renta", I.tax)}${tot(I.net >= 0 ? "Utilidad del ejercicio" : "Pérdida del ejercicio", I.net, true)}</table>
<p style="color:#777;font-size:10.5px">Generado desde la contabilidad de la intranet. Los estados financieros los certifican el representante legal y el contador público (Ley 222 de 1995, art. 37), con sus notas.</p>
<div class="sign"><div>Representante legal</div><div>Contador público · T.P.</div></div></div>${letterheadFoot()}</body></html>`;
}

function Block({ tone, title, rows, total }: { tone: Tone; title: string; rows: Row[]; total?: number }) {
  return (
    <>
      <p className="text-[11px] uppercase tracking-wider text-[#A45D41] font-semibold mt-3" data-en={title === "Activo" ? "Assets" : undefined}>{title}</p>
      {rows.map((r) => (
        <div key={r.code + r.name} className="flex justify-between text-xs py-0.5 gap-2">
          <span className="truncate">
            <span className={`font-mono ${tone.muted}`}>{r.code}</span> {r.name}
          </span>
          <span className="tabular-nums">{formatCop(r.value)}</span>
        </div>
      ))}
      {total !== undefined && (
        <div className="flex justify-between text-xs font-semibold py-1 border-t border-[#8D996E]/15">
          <span>Total {title.toLowerCase()}</span>
          <span className="tabular-nums">{formatCop(total)}</span>
        </div>
      )}
    </>
  );
}

function StatementsTab({ tone, period }: { tone: Tone; period: string }) {
  const [s, setS] = useState<Statements | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    let active = true;
    intranetFetch<{ statements: Statements }>(`/api/accounting/statements?period=${period}`)
      .then((d) => active && setS(d.statements))
      .catch((e: Error) => active && setError(e.message));
    return () => {
      active = false;
    };
  }, [period]);
  const print = () => {
    if (!s) return;
    const w = window.open("", "_blank", "width=860,height=1000");
    if (!w) return;
    w.document.write(statementsHtml(s));
    w.document.close();
    w.focus();
    setTimeout(() => w.print(), 300);
  };
  if (!s) return error ? <Err msg={error} /> : <Loader2 className="w-5 h-5 animate-spin" />;
  const B = s.balance;
  const I = s.income;
  const sum = (r: Row[]) => r.reduce((a, x) => a + x.value, 0);
  const ok = B.totalAssets === B.totalLiabilities + B.totalEquity;
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <p className={`text-xs ${tone.muted} flex-1`}>
          {ok ? "La ecuación contable cuadra: activo = pasivo + patrimonio." : "La ecuación contable no cuadra: revisa los comprobantes."} El estado de flujos de efectivo, el de cambios en el patrimonio y las notas los completa el contador.
        </p>
        <button type="button" onClick={print} className={primary}>
          <Printer className="w-4 h-4" /> Imprimir en hoja membrete
        </button>
      </div>
      <div className="grid lg:grid-cols-2 gap-4">
        <div className={`rounded-2xl border p-4 ${tone.surface}`}>
          <p className="text-sm font-semibold">Situación financiera al {s.end}</p>
          <Block tone={tone} title="Activo" rows={B.assets} total={B.totalAssets} />
          <Block tone={tone} title="Pasivo" rows={B.liabilities} total={B.totalLiabilities} />
          <Block tone={tone} title="Patrimonio" rows={[...B.equity, { code: "", name: "Resultado del ejercicio", value: B.result }]} total={B.totalEquity} />
        </div>
        <div className={`rounded-2xl border p-4 ${tone.surface}`}>
          <p className="text-sm font-semibold">Resultados del {s.yearStart} al {s.end}</p>
          <Block tone={tone} title="Ingresos operacionales" rows={I.income} total={sum(I.income)} />
          <Block tone={tone} title="Costo de ventas" rows={I.costs} total={sum(I.costs)} />
          <Block tone={tone} title="Gastos de administración" rows={I.admin} total={sum(I.admin)} />
          {I.otherIncome.length > 0 && <Block tone={tone} title="Ingresos no operacionales" rows={I.otherIncome} total={sum(I.otherIncome)} />}
          {I.nonOp.length > 0 && <Block tone={tone} title="Gastos no operacionales" rows={I.nonOp} total={sum(I.nonOp)} />}
          <div className="flex justify-between text-sm font-bold pt-2 mt-2 border-t border-[#8D996E]/25">
            <span>{I.net >= 0 ? "Utilidad del ejercicio" : "Pérdida del ejercicio"}</span>
            <span className="tabular-nums">{formatCop(I.net)}</span>
          </div>
        </div>
      </div>
    </div>
  );
}

const TAX_OPTIONS: Array<{ id: string; label: string; months: number | "iva" }> = [
  { id: "iva", label: "IVA · formulario 300", months: "iva" },
  { id: "inc", label: "Impuesto al consumo · formulario 310", months: 2 },
  { id: "ret", label: "Retenciones en la fuente · formulario 350", months: 1 },
  { id: "fontur", label: "Contribución parafiscal al turismo (Fontur)", months: 3 },
  { id: "ica", label: "Industria y comercio de Medellín", months: 12 },
  { id: "renta", label: "Resumen para la declaración de renta", months: 12 },
];
const MONTHS = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];

function taxHtml(d: TaxDraft) {
  const hasBase = d.lines.some((l) => l.base !== undefined);
  const rows = d.lines
    .map((l) => `<tr class="${l.total ? "tot" : l.strong ? "sub" : ""}"><td>${esc(l.label)}</td>${hasBase ? `<td class="n">${l.base !== undefined ? formatCop(l.base) : ""}</td>` : ""}<td class="n">${formatCop(l.value)}</td></tr>`)
    .join("");
  return `<!DOCTYPE html><html lang="es"><head><meta charset="utf-8"><title>${esc(d.label)} ${d.from}</title><style>body{font-family:-apple-system,Segoe UI,Helvetica,Arial,sans-serif;color:#1A2219;margin:0;font-size:12.5px}
h1{font-size:16px;margin:0 0 2px}.s{color:#5A6258;margin:0 0 14px}table{width:100%;border-collapse:collapse}th{text-align:left;font-size:10.5px;text-transform:uppercase;color:#5A6258;border-bottom:1px solid #ccc;padding:5px 0}td{padding:6px 0;border-bottom:1px solid #eee}.n{text-align:right;white-space:nowrap}
tr.sub td{font-weight:700}tr.tot td{font-weight:800;font-size:14px;border-bottom:2px solid #1A2219}.note{color:#666;font-size:11px;margin:6px 0}${LETTERHEAD_CSS}</style></head><body>${letterheadTop()}<div class="lh-body">
<h1>Borrador · ${esc(d.label)}</h1><p class="s">Periodo ${esc(d.from)}${d.to !== d.from ? " a " + esc(d.to) : ""} · calculado desde la contabilidad de la intranet</p>
<table><tr><th>Concepto</th>${hasBase ? '<th class="n">Base</th>' : ""}<th class="n">Valor</th></tr>${rows}</table>
${d.notes.map((n) => `<p class="note">${esc(n)}</p>`).join("")}<p class="note">Este borrador no reemplaza el formulario oficial: el contador lo revisa, lo diligencia en el portal correspondiente y lo firma.</p></div>${letterheadFoot()}</body></html>`;
}

function TaxesTab({ tone, period, field }: { tone: Tone; period: string; field: string }) {
  const [kind, setKind] = useState("iva");
  const [ivaPeriod, setIvaPeriod] = useState<"bimestral" | "cuatrimestral">("bimestral");
  const year = Number(period.slice(0, 4));
  const [y, setY] = useState(year);
  const opt = TAX_OPTIONS.find((o) => o.id === kind)!;
  const months = opt.months === "iva" ? (ivaPeriod === "cuatrimestral" ? 4 : 2) : opt.months;
  const slots = Array.from({ length: 12 / months }, (_, i) => i * months + 1);
  const currentSlot = slots.filter((m) => m <= Number(period.slice(5))).pop() || 1;
  const [slot, setSlot] = useState(currentSlot);
  const startM = slots.includes(slot) ? slot : slots[0];
  const from = `${y}-${String(startM).padStart(2, "0")}`;
  const to = `${y}-${String(startM + months - 1).padStart(2, "0")}`;
  const [draft, setDraft] = useState<TaxDraft | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [exoYear, setExoYear] = useState(year);
  useEffect(() => {
    let active = true;
    intranetFetch<{ draft: TaxDraft }>(`/api/accounting/taxes/${kind}?from=${from}&to=${to}`)
      .then((d) => {
        if (!active) return;
        setDraft(d.draft);
        setError(null);
        if (d.draft.settings.iva_period === "cuatrimestral" || d.draft.settings.iva_period === "bimestral") setIvaPeriod(d.draft.settings.iva_period);
      })
      .catch((e: Error) => active && setError(e.message));
    return () => {
      active = false;
    };
  }, [kind, from, to]);
  const print = () => {
    if (!draft) return;
    const w = window.open("", "_blank", "width=860,height=1000");
    if (!w) return;
    w.document.write(taxHtml(draft));
    w.document.close();
    w.focus();
    setTimeout(() => w.print(), 300);
  };
  const hasBase = draft?.lines.some((l) => l.base !== undefined);
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end gap-2">
        <label className="block">
          <span className={`block text-[11px] mb-1 ${tone.muted}`}>Declaración</span>
          <select value={kind} onChange={(e) => setKind(e.target.value)} className={field}>
            {TAX_OPTIONS.map((o) => (
              <option key={o.id} value={o.id}>
                {o.label}
              </option>
            ))}
          </select>
        </label>
        <label className="block">
          <span className={`block text-[11px] mb-1 ${tone.muted}`}>Año</span>
          <select value={y} onChange={(e) => setY(Number(e.target.value))} className={field}>
            {[year, year - 1, year - 2].map((v) => (
              <option key={v} value={v}>
                {v}
              </option>
            ))}
          </select>
        </label>
        {months < 12 && (
          <label className="block">
            <span className={`block text-[11px] mb-1 ${tone.muted}`}>Periodo</span>
            <select value={startM} onChange={(e) => setSlot(Number(e.target.value))} className={field}>
              {slots.map((m) => (
                <option key={m} value={m}>
                  {months === 1 ? MONTHS[m - 1] : `${MONTHS[m - 1]}–${MONTHS[m + months - 2]}`}
                </option>
              ))}
            </select>
          </label>
        )}
        <button type="button" onClick={print} disabled={!draft} className={`${primary} ml-auto`}>
          <Printer className="w-4 h-4" /> Imprimir borrador
        </button>
      </div>
      <Err msg={error} />
      {draft && (
        <div className={`rounded-2xl border p-4 ${tone.surface}`}>
          <p className="text-sm font-semibold mb-2">
            {draft.label} · {draft.from}
            {draft.to !== draft.from ? ` a ${draft.to}` : ""}
          </p>
          <div className="divide-y divide-[#8D996E]/12">
            {draft.lines.map((l) => (
              <div key={l.label} className={`flex items-center gap-3 py-1.5 text-sm ${l.strong ? "font-semibold" : ""} ${l.total ? "font-bold text-base" : ""}`}>
                <span className="flex-1">{l.label}</span>
                {hasBase && <span className={`tabular-nums text-xs w-32 text-right ${tone.muted}`}>{l.base !== undefined ? `base ${formatCop(l.base)}` : ""}</span>}
                <span className="tabular-nums w-36 text-right">{formatCop(l.value)}</span>
              </div>
            ))}
          </div>
          {draft.notes.map((n) => (
            <p key={n} className={`text-[11px] mt-2 ${tone.muted}`}>
              {n}
            </p>
          ))}
        </div>
      )}
      <div className={`rounded-2xl border p-4 space-y-3 ${tone.surface}`}>
        <p className="text-sm font-semibold">Información exógena (medios magnéticos)</p>
        <p className={`text-xs ${tone.muted}`}>
          Formatos 1001 (pagos y retenciones), 1005 y 1006 (IVA), 1007 (ingresos), 1008 (por cobrar) y 1009 (por pagar), por tercero, desde la contabilidad del año. El formato 2276 de rentas de trabajo sale de los certificados de ingresos y retenciones de Nómina.
        </p>
        <div className="flex flex-wrap items-end gap-2">
          <select value={exoYear} onChange={(e) => setExoYear(Number(e.target.value))} className={field}>
            {[year, year - 1, year - 2].map((v) => (
              <option key={v} value={v}>
                {v}
              </option>
            ))}
          </select>
          <button type="button" onClick={() => void download(`/api/accounting/exogena?year=${exoYear}`, `exogena-${exoYear}.xlsx`)} className={outline}>
            <Download className="w-4 h-4" /> Descargar exógena
          </button>
        </div>
      </div>
    </div>
  );
}

function AccountsTab({ tone, field }: { tone: Tone; field: string }) {
  const { accounts, reload } = useAccounts();
  const [q, setQ] = useState("");
  const [form, setForm] = useState({ code: "", name: "" });
  const [error, setError] = useState<string | null>(null);
  const shown = useMemo(() => {
    const t = q.trim().toLowerCase();
    return accounts.filter((a) => !t || a.code.startsWith(t) || a.name.toLowerCase().includes(t));
  }, [accounts, q]);
  const save = async (code: string, name: string, active = true) => {
    setError(null);
    try {
      await intranetFetch("/api/accounting/accounts", { method: "POST", body: JSON.stringify({ code, name, active }) });
      setForm({ code: "", name: "" });
      reload();
    } catch (e) {
      setError((e as Error).message);
    }
  };
  return (
    <div className="space-y-4">
      <p className={`text-xs ${tone.muted}`}>Basado en el PUC (Decreto 2650 de 1993) como catálogo práctico, ajustable al marco NIIF que defina el contador. Las cuentas con movimiento no se borran: se desactivan.</p>
      <div className="flex flex-wrap gap-2">
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar cuenta" className={field} />
        <span className="flex-1" />
        <input value={form.code} onChange={(e) => setForm((f) => ({ ...f, code: e.target.value.replace(/\D/g, "") }))} placeholder="Código (6+ dígitos)" className={`${field} w-40`} />
        <input value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} placeholder="Nombre" className={field} />
        <button type="button" onClick={() => void save(form.code, form.name)} className={primary}>
          <Plus className="w-4 h-4" /> Agregar
        </button>
      </div>
      <Err msg={error} />
      <div className={`rounded-2xl border divide-y divide-[#8D996E]/10 ${tone.surface}`}>
        {shown.map((a) => (
          <div key={a.code} className={`flex items-center gap-3 px-4 py-1.5 text-xs ${a.level <= 2 ? "font-semibold" : ""} ${a.active ? "" : "opacity-50"}`}>
            <span className="font-mono w-20 shrink-0" style={{ paddingLeft: (Math.min(a.level, 6) - 1) * 3 }}>{a.code}</span>
            <span className="flex-1">{a.name}</span>
            <span className={tone.muted}>{a.nature === "D" ? "Débito" : "Crédito"}</span>
            {a.level >= 6 && (
              <button
                type="button"
                onClick={() => {
                  const name = window.prompt("Nombre de la cuenta", a.name);
                  if (name !== null && name.trim()) void save(a.code, name.trim(), a.active);
                }}
                className="cursor-pointer hover:underline"
              >
                Renombrar
              </button>
            )}
            {a.level >= 6 && (
              <button type="button" onClick={() => void save(a.code, a.name, !a.active)} className="cursor-pointer hover:underline w-16 text-right">
                {a.active ? "Desactivar" : "Activar"}
              </button>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

function SettingsTab({ tone, field }: { tone: Tone; field: string }) {
  const [s, setS] = useState<Settings | null>(null);
  const [saved, setSaved] = useState<Settings | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [ok, setOk] = useState(false);
  const [accounts, setAccounts] = useState<Account[]>([]);
  useEffect(() => {
    let active = true;
    intranetFetch<{ accounts: Account[] }>("/api/accounting/accounts").then((d) => active && setAccounts(d.accounts)).catch(() => {});
    intranetFetch<Overview>(`/api/accounting/overview?period=${getTodayBogota().slice(0, 7)}`)
      .then((d) => {
        if (!active) return;
        setS(d.settings);
        setSaved(d.settings);
      })
      .catch((e: Error) => active && setError(e.message));
    return () => {
      active = false;
    };
  }, []);
  if (!s) return error ? <Err msg={error} /> : <Loader2 className="w-5 h-5 animate-spin" />;
  const set = (k: keyof Settings, v: string) => {
    setOk(false);
    setS({ ...s, [k]: v });
  };
  const save = async () => {
    setError(null);
    try {
      const d = await intranetFetch<{ settings: Settings }>("/api/accounting/settings", { method: "PUT", body: JSON.stringify(s) });
      setS(d.settings);
      setSaved(d.settings);
      setOk(true);
    } catch (e) {
      setError((e as Error).message);
    }
  };
  const F = ({ k, label, hint, children }: { k: keyof Settings; label: string; hint?: string; children?: React.ReactNode }) => (
    <label className="block">
      <span className={`block text-[11px] mb-1 ${tone.muted}`}>{label}</span>
      {children || <input value={s[k]} onChange={(e) => set(k, e.target.value)} className={`${field} w-full`} />}
      {hint && <span className={`block text-[10.5px] mt-1 ${tone.muted}`}>{hint}</span>}
    </label>
  );
  const yesNo = (k: keyof Settings) => (
    <select value={s[k]} onChange={(e) => set(k, e.target.value)} className={`${field} w-full`}>
      <option value="1">Sí</option>
      <option value="0">No</option>
    </select>
  );
  return (
    <div className={`rounded-2xl border p-4 space-y-4 max-w-3xl ${tone.surface}`}>
      <p className={`text-xs ${tone.muted}`}>Estos datos los confirma el contador. Los cambios quedan en la Bitácora y aplican a lo que se contabilice después; los meses ya contabilizados se rehacen al volver a contabilizarlos si siguen abiertos.</p>
      <div className="grid sm:grid-cols-2 gap-4">
        {F({ k: "start_period", label: "Primer mes contabilizado", hint: "Antes de este mes, la contabilidad se lleva por fuera.", children: <input type="month" value={s.start_period} onChange={(e) => set("start_period", e.target.value)} className={`${field} w-full`} /> })}
        {F({ k: "regime", label: "Régimen tributario", children: (
          <select value={s.regime} onChange={(e) => set("regime", e.target.value)} className={`${field} w-full`}>
            <option value="ordinario">Ordinario</option>
            <option value="simple">Régimen Simple de Tributación (SIMPLE)</option>
          </select>
        ) })}
        {F({ k: "iva_responsable", label: "Responsable de IVA (alojamiento y tienda)", children: yesNo("iva_responsable") })}
        {F({ k: "iva_rate", label: "Tarifa de IVA (%)" })}
        {F({ k: "inc_responsable", label: "Responsable del impuesto al consumo (restaurante)", hint: "En el SIMPLE el restaurante no lo cobra.", children: yesNo("inc_responsable") })}
        {F({ k: "inc_rate", label: "Tarifa del impuesto al consumo (%)" })}
        {F({ k: "ica_alojamiento", label: "ICA alojamiento (por mil)" })}
        {F({ k: "ica_restaurante", label: "ICA restaurante (por mil)" })}
        {F({ k: "ica_comercio", label: "ICA tienda (por mil)" })}
        {F({ k: "fontur_rate", label: "Contribución parafiscal al turismo (por mil)", hint: "Ley 1101 de 2006: 2,5 por mil de los ingresos operacionales." })}
        {F({ k: "niif_group", label: "Marco NIIF", children: (
          <select value={s.niif_group} onChange={(e) => set("niif_group", e.target.value)} className={`${field} w-full`}>
            <option value="2">Grupo 2 · NIIF para pymes</option>
            <option value="3">Grupo 3 · contabilidad simplificada (microempresas)</option>
          </select>
        ) })}
        {F({ k: "provisions", label: "Provisionar prestaciones en cada quincena", hint: "Cesantías 8,33 %, intereses 1 %, prima 8,33 % y vacaciones 4,17 %.", children: yesNo("provisions") })}
        {F({ k: "iva_period", label: "Periodicidad del IVA", hint: "Bimestral si los ingresos del año anterior superaron 92.000 UVT; si no, cuatrimestral.", children: (
          <select value={s.iva_period} onChange={(e) => set("iva_period", e.target.value)} className={`${field} w-full`}>
            <option value="bimestral">Bimestral</option>
            <option value="cuatrimestral">Cuatrimestral</option>
          </select>
        ) })}
        {F({ k: "ica_avisos", label: "Liquida avisos y tableros (15 % del ICA)", children: yesNo("ica_avisos") })}
        {F({ k: "fontur_restaurant", label: "Incluir el restaurante en la contribución a Fontur", hint: "Solo si el restaurante está en el RNT como prestador turístico.", children: yesNo("fontur_restaurant") })}
        {F({ k: "taxpayer", label: "Contribuyente", children: (
          <select value={s.taxpayer} onChange={(e) => set("taxpayer", e.target.value)} className={`${field} w-full`}>
            <option value="juridica">Persona jurídica (formulario 110)</option>
            <option value="natural">Persona natural (formulario 210)</option>
          </select>
        ) })}
        {F({ k: "renta_rate", label: "Tarifa de renta (%)", hint: "Tarifa general de sociedades: 35 %." })}
      </div>
      <div className="space-y-3">
        <div>
          <p className="text-sm font-semibold">Cuentas del restaurante y la caja</p>
          <p className={`text-xs ${tone.muted}`}>Dónde se contabiliza lo que no es venta ni compra. Al cambiar una, los meses abiertos se rehacen con la cuenta nueva.</p>
        </div>
        <div className="grid sm:grid-cols-2 gap-4">
          {([
            ["acct_merma", "Mermas de cocina"],
            ["acct_consumo", "Consumo interno del equipo"],
            ["acct_ajuste", "Diferencias de inventario"],
            ["acct_faltante", "Faltantes de caja"],
            ["acct_sobrante", "Sobrantes de caja"],
            ["acct_gasto_caja", "Gastos menores pagados de la caja"],
            ["acct_retiro", "Retiros de Dirección"],
          ] as Array<[keyof Settings, string]>).map(([k, label]) => (
            <div key={k}>
              {F({ k, label, children: (
                <select value={s[k]} onChange={(e) => set(k, e.target.value)} className={`${field} w-full`}>
                  {!accounts.some((a) => a.code === s[k]) && <option value={s[k]}>{s[k]}</option>}
                  {accounts.filter((a) => a.level >= 6 && (a.active || a.code === s[k])).map((a) => (
                    <option key={a.code} value={a.code}>
                      {a.code} {a.name}
                    </option>
                  ))}
                </select>
              ) })}
            </div>
          ))}
        </div>
      </div>
      <Err msg={error} />
      <div className="flex items-center gap-3">
        <button type="button" disabled={JSON.stringify(s) === JSON.stringify(saved)} onClick={() => void save()} className={primary}>
          Guardar parámetros
        </button>
        {ok && <span className="text-xs text-emerald-500">Guardado.</span>}
      </div>
    </div>
  );
}

interface RetentionRow {
  key: string;
  label: string;
  minUvt: number;
  rate: number;
  rateNoDecl: number;
}

function RetentionTableCard({ tone, field }: { tone: Tone; field: string }) {
  const [rows, setRows] = useState<RetentionRow[] | null>(null);
  const [uvt, setUvt] = useState(0);
  const [msg, setMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    let active = true;
    intranetFetch<{ uvt: number; table: RetentionRow[] }>("/api/payables/retention-table")
      .then((d) => {
        if (!active) return;
        setRows(d.table);
        setUvt(d.uvt);
      })
      .catch((e: Error) => active && setError(e.message));
    return () => {
      active = false;
    };
  }, []);
  if (!rows) return error ? <Err msg={error} /> : null;
  const set = (i: number, k: "minUvt" | "rate" | "rateNoDecl", v: string) => {
    setMsg(null);
    setRows(rows.map((r, j) => (j === i ? { ...r, [k]: Number(v.replace(",", ".")) || 0 } : r)));
  };
  const save = async () => {
    setError(null);
    try {
      const d = await intranetFetch<{ table: RetentionRow[] }>("/api/payables/retention-table", { method: "PUT", body: JSON.stringify({ table: rows }) });
      setRows(d.table);
      setMsg("Guardada.");
    } catch (e) {
      setError((e as Error).message);
    }
  };
  const cell = `${field} !px-2 !py-1 text-xs w-20 text-right`;
  return (
    <div className={`rounded-2xl border p-4 space-y-3 max-w-3xl ${tone.surface}`}>
      <div>
        <p className="text-sm font-semibold">Retención en la fuente en compras</p>
        <p className={`text-xs ${tone.muted}`}>
          Cuentas por pagar la usa para calcular la retención de cada factura (botón «Calcular»). Vienen las bases del Decreto 1625 de 2016; el Decreto 572 de 2025, que las bajaba a 10 UVT en compras y 2 UVT en servicios, estuvo suspendido en 2026. Confirma con el contador cuál rige. UVT actual: {uvt ? formatCop(uvt) : "sin definir (Nómina › Parámetros)"}.
        </p>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-xs min-w-[560px]">
          <thead className={tone.muted}>
            <tr>
              <th className="text-left font-medium py-1">Concepto</th>
              <th className="text-right font-medium">Base mínima (UVT)</th>
              <th className="text-right font-medium">Declarante (%)</th>
              <th className="text-right font-medium">No declarante (%)</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => (
              <tr key={r.key} className="border-t border-[#8D996E]/10">
                <td className="py-1">
                  {r.label}
                  {uvt && r.minUvt ? <span className={`block text-[10.5px] ${tone.muted}`}>desde {formatCop(r.minUvt * uvt)}</span> : null}
                </td>
                <td className="text-right"><input value={r.minUvt} onChange={(e) => set(i, "minUvt", e.target.value)} className={cell} /></td>
                <td className="text-right"><input value={r.rate} onChange={(e) => set(i, "rate", e.target.value)} className={cell} /></td>
                <td className="text-right"><input value={r.rateNoDecl} onChange={(e) => set(i, "rateNoDecl", e.target.value)} className={cell} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <Err msg={error} />
      <div className="flex items-center gap-3">
        <button type="button" onClick={() => void save()} className={primary}>
          Guardar tabla
        </button>
        {msg && <span className="text-xs text-emerald-500">{msg}</span>}
      </div>
    </div>
  );
}
