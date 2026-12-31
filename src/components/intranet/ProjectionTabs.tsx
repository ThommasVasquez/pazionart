"use client";

import { useState } from "react";
import { AlertTriangle, ChevronDown, Loader2, Pause, Play, Plus, Trash2 } from "lucide-react";
import { formatCop, getTodayBogota } from "@/lib/intranet";
import { COST_CENTERS, F, call, fmt, num, outline, primary, useLoad, type Tone } from "@/components/intranet/FinanceTabs";

const spin = <Loader2 className="w-5 h-5 animate-spin text-[#8D996E]" />;
const EVERY: Record<string, string> = { "1": "Cada mes", "2": "Cada 2 meses", "3": "Cada 3 meses", "6": "Cada 6 meses", "12": "Cada año" };
/** formatCop muestra «—» en cero; aquí el cero también es un dato. */
const cop = (v: number) => (v ? formatCop(v) : "$ 0");

// ---------------- Cobros que se repiten (dentro de Cartera) ----------------
interface Recurring { id: string; customer_name: string; concept: string; subtotal_cop: number; tax: string; every_months: number; next_on: string; ends_on: string | null; status: "activa" | "pausada" | "terminada" }
export function RecurringCard({ tone, field, income, taxes, onCreated }: { tone: Tone; field: string; income: Record<string, string>; taxes: Record<string, string>; onCreated: () => void }) {
  const { data, error, refresh } = useLoad<{ items: Recurring[] }>("/api/finance/recurring");
  const empty = { customerName: "", customerNit: "", customerContact: "", concept: "", incomeAccount: "429595", tax: "none", subtotal: "", costCenter: "general", everyMonths: "1", startsOn: getTodayBogota(), endsOn: "", payDays: "5" };
  const [f, setF] = useState(empty);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setF({ ...f, [k]: e.target.value });
  const cls = `${field} w-full min-w-0`;
  const save = async () => {
    setBusy(true);
    const e = await call("/api/finance/recurring", "POST", { ...f, subtotal: num(f.subtotal), payDays: num(f.payDays), everyMonths: Number(f.everyMonths) });
    setBusy(false);
    setErr(e);
    if (!e) { setF(empty); setOpen(false); refresh(); onCreated(); }
  };
  const change = async (r: Recurring, status: Recurring["status"]) => {
    if (status === "terminada" && !window.confirm(`¿Terminar el cobro de ${r.customer_name}? Los que ya se crearon siguen en Cartera.`)) return;
    const e = await call(`/api/finance/recurring/${r.id}`, "PATCH", { status });
    if (e) window.alert(e);
    refresh();
  };
  return (
    <div className={`rounded-2xl border p-4 space-y-3 ${tone.surface}`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-[14rem] flex-1">
          <p className="text-sm font-semibold">Cobros que se repiten</p>
          <p className={`text-[11px] ${tone.muted}`}>Mensualidades, arriendos y convenios: la cuenta por cobrar se crea sola ese día, con su link de pago, y te avisa.</p>
        </div>
        {!open && <button type="button" onClick={() => setOpen(true)} className={outline}><Plus className="w-4 h-4" /> Nuevo cobro repetido</button>}
      </div>
      {error && <p className="text-xs text-red-400">{error}</p>}
      {open && (
        <div className="space-y-3">
          <div className="grid sm:grid-cols-4 gap-2">
            <F label="Cliente" muted={tone.muted}><input value={f.customerName} onChange={set("customerName")} className={cls} /></F>
            <F label="NIT o cédula" muted={tone.muted}><input value={f.customerNit} onChange={set("customerNit")} className={cls} /></F>
            <F label="Contacto" muted={tone.muted}><input value={f.customerContact} onChange={set("customerContact")} placeholder="Correo o teléfono" className={cls} /></F>
            <F label="Concepto" muted={tone.muted}><input value={f.concept} onChange={set("concept")} className={cls} /></F>
            <F label="Valor antes de impuestos" muted={tone.muted}><input inputMode="numeric" value={f.subtotal} onChange={set("subtotal")} className={cls} /></F>
            <F label="Impuesto" muted={tone.muted}><select value={f.tax} onChange={set("tax")} className={cls}>{Object.entries(taxes).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></F>
            <F label="Se cobra" muted={tone.muted}><select value={f.everyMonths} onChange={set("everyMonths")} className={cls}>{Object.entries(EVERY).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></F>
            <F label="Días para pagar" muted={tone.muted}><input inputMode="numeric" value={f.payDays} onChange={set("payDays")} className={cls} /></F>
            <F label="Primer cobro" muted={tone.muted}><input type="date" min={getTodayBogota()} value={f.startsOn} onChange={set("startsOn")} className={cls} /></F>
            <F label="Último cobro (opcional)" muted={tone.muted}><input type="date" min={f.startsOn} value={f.endsOn} onChange={set("endsOn")} className={cls} /></F>
            <F label="Ingreso" muted={tone.muted}><select value={f.incomeAccount} onChange={set("incomeAccount")} className={cls}>{Object.entries(income).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></F>
            <F label="Centro de costo" muted={tone.muted}><select value={f.costCenter} onChange={set("costCenter")} className={cls}>{Object.entries(COST_CENTERS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></F>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" disabled={busy} onClick={() => void save()} className={primary}>{busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />} Crear</button>
            <button type="button" onClick={() => { setOpen(false); setErr(null); }} className={outline}>Cancelar</button>
            {err && <span className="text-xs text-red-400">{err}</span>}
          </div>
        </div>
      )}
      {data?.items.filter((r) => r.status !== "terminada").map((r) => (
        <div key={r.id} className={`flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs border-t border-[#8D996E]/15 pt-2.5 ${r.status === "pausada" ? "opacity-60" : ""}`}>
          <div className="flex-1 min-w-[13rem]">
            <p className="font-semibold">{r.customer_name} <span className={`font-normal ${tone.muted}`}>· {r.concept}</span></p>
            <p className={tone.muted}><span>{EVERY[String(r.every_months)]}</span> · {r.status === "pausada" ? <span>En pausa</span> : <><span>próximo</span> {fmt(r.next_on)}</>}{r.ends_on ? <> · <span>hasta</span> {fmt(r.ends_on)}</> : null}</p>
          </div>
          <p className="font-semibold">{formatCop(r.subtotal_cop)}{r.tax !== "none" && <span className={`font-normal ${tone.muted}`}> + <span>impuesto</span></span>}</p>
          <button type="button" onClick={() => void change(r, r.status === "pausada" ? "activa" : "pausada")} className={outline}>{r.status === "pausada" ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />} {r.status === "pausada" ? "Reactivar" : "Pausar"}</button>
          <button type="button" onClick={() => void change(r, "terminada")} className={`${outline} text-red-400`}>Terminar</button>
        </div>
      ))}
    </div>
  );
}

// ---------------- Ganancia por evento ----------------
interface EventRow { id: string; customer: string; concept: string; reference: string; date: string; income: number; cost: number; profit: number; margin: number; pending: number; costs: Array<{ id: string; label: string; amount: number; payableId: string | null }> }
interface EventsData { items: EventRow[]; payables: Array<{ id: string; payee: string; concept: string; date: string; left: number }> }
export function EventsTab({ tone, field }: { tone: Tone; field: string }) {
  const { data, error, refresh } = useLoad<EventsData>("/api/finance/events");
  const [open, setOpen] = useState<string | null>(null);
  const [f, setF] = useState({ payableId: "", label: "", amount: "" });
  const [err, setErr] = useState<string | null>(null);
  if (!data) return error ? <p className="text-sm text-red-400">{error}</p> : spin;
  const withCosts = data.items.filter((e) => e.cost > 0);
  const income = withCosts.reduce((a, e) => a + e.income, 0), cost = withCosts.reduce((a, e) => a + e.cost, 0);
  const add = async (id: string) => {
    const e = await call(`/api/finance/events/${id}/costs`, "POST", { ...f, amount: num(f.amount) });
    setErr(e);
    if (!e) { setF({ payableId: "", label: "", amount: "" }); refresh(); }
  };
  const remove = async (id: string, costId: string) => {
    if (!window.confirm("¿Quitar este costo del evento?")) return;
    const e = await call(`/api/finance/events/${id}/costs/${costId}`, "DELETE", {});
    if (e) window.alert(e);
    refresh();
  };
  const cls = `${field} w-full min-w-0`;
  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {([["Vendido (sin impuestos)", cop(income)], ["Costos", cop(cost)], ["Ganancia", cop(income - cost)], ["Margen", income ? `${Math.round(((income - cost) / income) * 100)} %` : "—"]] as const).map(([l, v]) => (
          <div key={l} className={`rounded-2xl border p-3 ${tone.surface}`}><p className={`text-[11px] ${tone.muted}`}>{l}</p><p className="text-lg font-semibold">{v}</p></div>
        ))}
      </div>
      <p className={`text-xs ${tone.muted}`}>Salen aquí las cotizaciones aprobadas y las ventas a crédito. Súmale a cada una sus costos para ver cuánto dejó. Los costos escritos a mano son solo para este cálculo: no entran a la contabilidad. Los totales de arriba solo cuentan los eventos que ya tienen costos.</p>
      {data.items.length === 0 && <p className={`text-sm ${tone.muted}`}>Todavía no hay eventos. Aprueba una cotización o registra una venta a crédito.</p>}
      {data.items.map((e) => (
        <div key={e.id} className={`rounded-xl border text-xs ${tone.surface}`}>
          <button type="button" aria-expanded={open === e.id} onClick={() => { setOpen(open === e.id ? null : e.id); setErr(null); setF({ payableId: "", label: "", amount: "" }); }} className="w-full p-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-left cursor-pointer">
            <span className="flex-1 min-w-[13rem]"><span className="block text-sm font-semibold">{e.customer} <span className={`font-normal ${tone.muted}`}>· {e.concept}</span></span><span className={tone.muted}>{e.reference ? `${e.reference} · ` : ""}{fmt(e.date)}</span></span>
            <span className="text-right"><span className={`block ${tone.muted}`}>Vendido</span>{cop(e.income)}</span>
            <span className="text-right"><span className={`block ${tone.muted}`}>Costos</span>{e.cost ? cop(e.cost) : "—"}</span>
            <span className="text-right min-w-[7rem]"><span className={`block ${tone.muted}`}>Ganancia</span>{e.cost ? <span className={`text-sm font-semibold ${e.profit < 0 ? "text-red-400" : "text-emerald-500"}`}>{cop(e.profit)} · {Math.round(e.margin * 100)} %</span> : <span>Sin costos</span>}</span>
            <ChevronDown className={`w-4 h-4 transition-transform ${open === e.id ? "rotate-180" : ""}`} />
          </button>
          {open === e.id && (
            <div className="border-t border-[#8D996E]/15 p-3 space-y-3">
              {e.costs.map((c) => (
                <div key={c.id} className="flex items-center gap-3"><span className="flex-1 min-w-0 break-words">{c.label}{c.payableId && <span className={tone.muted}> · <span>de Cuentas por pagar</span></span>}</span><span className="font-semibold">{cop(c.amount)}</span><button type="button" aria-label="Quitar costo" onClick={() => void remove(e.id, c.id)} className="p-1.5 text-red-400 cursor-pointer"><Trash2 className="w-3.5 h-3.5" /></button></div>
              ))}
              <div className="grid sm:grid-cols-[2fr_2fr_1fr_auto] gap-2 items-end">
                <F label="Factura de Cuentas por pagar (opcional)" muted={tone.muted}>
                  <select value={f.payableId} onChange={(x) => { const p = data.payables.find((y) => y.id === x.target.value); setF({ payableId: x.target.value, label: p ? `${p.payee}${p.concept ? ` · ${p.concept}` : ""}` : "", amount: p ? String(p.left) : "" }); }} className={cls}>
                    <option value="">Ninguna: lo escribo yo</option>
                    {data.payables.map((p) => <option key={p.id} value={p.id}>{p.payee} · {p.concept} · {formatCop(p.left)}</option>)}
                  </select>
                </F>
                <F label="¿De qué es el costo?" muted={tone.muted}><input value={f.label} onChange={(x) => setF({ ...f, label: x.target.value })} placeholder="Meseros extra, flores, mercado" className={cls} /></F>
                <F label="Valor" muted={tone.muted}><input inputMode="numeric" value={f.amount} onChange={(x) => setF({ ...f, amount: x.target.value })} className={cls} /></F>
                <button type="button" onClick={() => void add(e.id)} className={`${primary} justify-center`}><Plus className="w-4 h-4" /> Agregar costo</button>
              </div>
              {err && <p className="text-xs text-red-400">{err}</p>}
            </div>
          )}
        </div>
      ))}
    </div>
  );
}

// ---------------- Proyección de caja ----------------
interface Flow {
  today: string; start: { amount: number; on: string; manual: boolean; book: number }; firstNegative: string | null;
  months: Array<{ month: string; in: number; out: number; balance: number }>;
  lines: Array<{ key: string; label: string; side: "in" | "out"; values: number[] }>;
  notes: Array<{ key: string; line?: string; label?: string; used?: "promedio" | "presupuesto" | "quincenas" | "sin_datos"; daily?: number; days?: number; count?: number; amount?: number }>;
}
const monthName = (ym: string) => new Date(`${ym}-15T12:00:00Z`).toLocaleDateString("es-CO", { month: "short", year: "numeric", timeZone: "UTC" });
export function CashflowTab({ tone, field }: { tone: Tone; field: string }) {
  const [months, setMonths] = useState(6);
  const { data, error, refresh } = useLoad<Flow>(`/api/finance/cashflow?months=${months}`);
  const [amount, setAmount] = useState<string | null>(null);
  if (!data) return error ? <p className="text-sm text-red-400">{error}</p> : spin;
  const saveStart = async (v: number | null) => {
    const e = await call("/api/finance/cashflow/start", "PUT", { amount: v });
    if (e) return window.alert(e);
    setAmount(null);
    refresh();
  };
  const last = data.months[data.months.length - 1];
  const side = (s: "in" | "out") => data.lines.filter((l) => l.side === s);
  const seen = new Set<string>();
  const est = data.notes.filter((n) => n.key === "estimado" && n.line && !seen.has(n.line) && seen.add(n.line));
  const unpriced = data.notes.find((n) => n.key === "sin_valor"), overdue = data.notes.find((n) => n.key === "vencido");
  const td = "px-3 py-2 text-right whitespace-nowrap";
  const head = `sticky left-0 z-[1] px-3 py-2 text-left ${tone.isLight ? "bg-white" : "bg-[#1B251A]"}`;
  const group = (s: "in" | "out", title: string) => (
    <>
      <tr><th colSpan={data.months.length + 1} scope="colgroup" className={`px-3 pt-4 pb-1 text-left text-[11px] uppercase tracking-wide ${tone.muted}`}>{title}</th></tr>
      {side(s).map((l) => <tr key={l.key}><th scope="row" className={`${head} font-normal`}>{l.label}</th>{l.values.map((v, i) => <td key={i} className={td}>{v ? formatCop(v) : "—"}</td>)}</tr>)}
      {side(s).length === 0 && <tr><td colSpan={data.months.length + 1} className={`px-3 py-2 ${tone.muted}`}>Nada registrado todavía.</td></tr>}
    </>
  );
  return (
    <div className="space-y-5">
      <div className="grid sm:grid-cols-3 gap-3">
        <div className={`rounded-2xl border p-4 space-y-2 ${tone.surface}`}>
          <p className={`text-[11px] ${tone.muted}`}>Plata en caja y bancos</p>
          {amount === null ? (
            <>
              <p className="text-xl font-semibold">{cop(data.start.amount)}</p>
              <p className={`text-[11px] ${tone.muted}`}>{data.start.manual ? <><span>Escrita el</span> {fmt(data.start.on)}</> : "Según los libros contables"}</p>
              <button type="button" onClick={() => setAmount(String(data.start.amount))} className={outline}>Actualizar</button>
            </>
          ) : (
            <>
              <input autoFocus inputMode="numeric" aria-label="Plata en caja y bancos" value={amount} onChange={(e) => setAmount(e.target.value)} className={`${field} w-full`} />
              <div className="flex flex-wrap gap-1.5"><button type="button" onClick={() => void saveStart(num(amount))} className={primary}>Guardar</button>{data.start.manual && <button type="button" onClick={() => void saveStart(null)} className={outline}>Usar la de los libros</button>}<button type="button" onClick={() => setAmount(null)} className={outline}>Cancelar</button></div>
            </>
          )}
        </div>
        <div className={`rounded-2xl border p-4 ${tone.surface}`}><p className={`text-[11px] ${tone.muted}`}>Quedaría al final de {monthName(last.month)}</p><p className={`text-xl font-semibold ${last.balance < 0 ? "text-red-400" : ""}`}>{cop(last.balance)}</p></div>
        <div className={`rounded-2xl border p-4 ${tone.surface}`}>
          <p className={`text-[11px] ${tone.muted}`}>¿Alcanza la plata?</p>
          {data.firstNegative ? <p className="text-sm font-semibold text-red-400 flex gap-2 mt-1"><AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" /> <span>Con estos datos, faltaría plata en {monthName(data.firstNegative)}</span></p> : <p className="text-sm font-semibold text-emerald-500 mt-1">Sí, en todos los meses</p>}
        </div>
      </div>
      <div className="flex gap-2 text-xs">{[3, 6, 12].map((m) => <button key={m} type="button" onClick={() => setMonths(m)} className={`px-3 py-1.5 rounded-full border cursor-pointer ${months === m ? "border-[#8D996E] bg-[#8D996E]/20" : "border-[#8D996E]/20"}`}>{m} meses</button>)}</div>
      <div className={`rounded-2xl border overflow-x-auto ${tone.surface}`} tabIndex={0} role="region" aria-label="Proyección de caja por mes">
        <table className="w-full text-xs">
          <thead><tr className="border-b border-[#8D996E]/20"><th className={head} /><>{data.months.map((m) => <th key={m.month} scope="col" className={`${td} font-semibold`}>{monthName(m.month)}</th>)}</></tr></thead>
          <tbody>
            {group("in", "Entra")}
            <tr className="border-t border-[#8D996E]/20 font-semibold"><th scope="row" className={head}>Total que entra</th>{data.months.map((m) => <td key={m.month} className={td}>{cop(m.in)}</td>)}</tr>
            {group("out", "Sale")}
            <tr className="border-t border-[#8D996E]/20 font-semibold"><th scope="row" className={head}>Total que sale</th>{data.months.map((m) => <td key={m.month} className={td}>{cop(m.out)}</td>)}</tr>
            <tr className="border-t-2 border-[#8D996E]/40 font-semibold text-sm"><th scope="row" className={head}>Quedaría</th>{data.months.map((m) => <td key={m.month} className={`${td} ${m.balance < 0 ? "text-red-400" : ""}`}>{cop(m.balance)}</td>)}</tr>
          </tbody>
        </table>
      </div>
      <div className={`rounded-2xl border p-4 text-xs space-y-1.5 ${tone.surface}`}>
        <p className="text-sm font-semibold">De dónde sale</p>
        {est.map((n) => (
          <p key={n.line} className={n.used === "sin_datos" ? "text-amber-500" : tone.muted}>
            <span className="font-semibold">{n.label}</span>:{" "}
            <span>{n.used === "promedio" ? `promedio de ${formatCop(n.daily || 0)} al día en los últimos ${n.days} días.` : n.used === "quincenas" ? "promedio de las últimas quincenas cerradas, con los aportes de la empresa." : n.used === "presupuesto" ? "sale del presupuesto de Reportes, mientras hay más historia." : "sin datos todavía, así que cuenta como cero. Escribe el presupuesto en Reportes para estimarlo."}</span>
          </p>
        ))}
        {unpriced && <p className="text-amber-500">{unpriced.count === 1 ? "Una reserva próxima no tiene valor y no está sumada. Pónselo en Reservas." : `${unpriced.count} reservas próximas no tienen valor y no están sumadas. Ponles el valor en Reservas.`}</p>}
        {overdue && <p className="text-amber-500">{`Se cuenta con recibir este mes ${formatCop(overdue.amount || 0)} que ya están vencidos.`}</p>}
        <p className={tone.muted}>No incluye reservas que aún no existen, impuestos por declarar, primas, cesantías ni vacaciones.</p>
      </div>
    </div>
  );
}
