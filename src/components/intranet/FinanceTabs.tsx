"use client";

import { useEffect, useState } from "react";
import { Copy, Loader2, Mail, MessageCircle, Plus, RefreshCw, Upload } from "lucide-react";
import { formatCop, getTodayBogota, intranetFetch } from "@/lib/intranet";
import { billingLink, mailTo, whatsappTo } from "@/lib/billing";
import { RecurringCard } from "@/components/intranet/ProjectionTabs";

export interface Tone {
  isLight: boolean;
  surface: string;
  muted: string;
  field: string;
}
type Row = Record<string, string | number | null>;
const btn = "inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold cursor-pointer disabled:opacity-50";
export const primary = `${btn} bg-[#A45D41] hover:bg-[#bd7356] text-[#F5F2ED]`;
export const outline = `${btn} border border-[#8D996E]/30`;
export const COST_CENTERS: Record<string, string> = { chalets: "Chalets", restaurante: "Restaurante", tienda: "Tienda", fundacion: "Fundación", casinew: "Casi New", general: "General" };
export const fmt = (iso: string | number | null) => (iso ? new Date(String(iso).slice(0, 10) + "T12:00:00Z").toLocaleDateString("es-CO", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }) : "—");
export const num = (s: string) => Number(String(s).replace(/[^\d-]/g, "")) || 0;

export function F({ label, muted, children, span = 1 }: { label: string; muted: string; children: React.ReactNode; span?: number }) {
  return (
    <label className={`block ${span > 1 ? "sm:col-span-2" : ""}`}>
      <span className={`block text-[11px] mb-1 ${muted}`}>{label}</span>
      {children}
    </label>
  );
}

export function useLoad<T>(path: string) {
  const [tick, setTick] = useState(0);
  const [state, setState] = useState<{ key: string; data: T | null; error: string | null } | null>(null);
  const key = `${path}|${tick}`;
  useEffect(() => {
    let active = true;
    intranetFetch<T>(path)
      .then((d) => active && setState({ key: `${path}|${tick}`, data: d, error: null }))
      .catch((e: Error) => active && setState({ key: `${path}|${tick}`, data: null, error: e.message }));
    return () => {
      active = false;
    };
  }, [path, tick]);
  return { data: state?.data || null, error: state?.error || null, loading: state?.key !== key, refresh: () => setTick((t) => t + 1) };
}

export async function call(path: string, method: string, body: unknown) {
  try {
    await intranetFetch(path, { method, body: JSON.stringify(body) });
    return null;
  } catch (e) {
    return (e as Error).message;
  }
}

// ---------------- Cartera ----------------
interface ArData {
  today: string;
  items: Array<Row & { paid: number; balance: number; daysOverdue: number; payments: Row[] }>;
  aging: Record<"corriente" | "d30" | "d60" | "d90" | "mas90", number>;
  income: Record<string, string>;
  taxes: Record<string, string>;
}
export function ReceivablesTab({ tone, field }: { tone: Tone; field: string }) {
  const { data, error, refresh } = useLoad<ArData>("/api/finance/receivables");
  const empty = { customerName: "", customerNit: "", customerContact: "", concept: "", reference: "", incomeAccount: "414010", tax: "none", subtotal: "", issueDate: getTodayBogota(), dueDate: "", costCenter: "restaurante" };
  const [f, setF] = useState(empty);
  const [err, setErr] = useState<string | null>(null);
  const [show, setShow] = useState<"abiertas" | "todas">("abiertas");
  if (!data) return error ? <p className="text-sm text-red-400">{error}</p> : <Loader2 className="w-5 h-5 animate-spin text-[#8D996E]" />;
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setF({ ...f, [k]: e.target.value });
  const save = async () => {
    const e = await call("/api/finance/receivables", "POST", { ...f, subtotal: num(f.subtotal) });
    setErr(e);
    if (!e) { setF(empty); refresh(); }
  };
  const pay = async (id: string, balance: number) => {
    const v = window.prompt(`Valor del abono (saldo ${formatCop(balance)}):`, String(balance));
    if (!v) return;
    const method = window.prompt("¿Cómo pagó? efectivo, transferencia, tarjeta o consignacion", "transferencia") || "transferencia";
    const e = await call(`/api/finance/receivables/${id}/payments`, "POST", { amount: num(v), method: method.trim().toLowerCase(), paidOn: getTodayBogota() });
    if (e) window.alert(e);
    refresh();
  };
  const voidIt = async (id: string) => {
    const reason = window.prompt("Motivo de la anulación:") || "";
    if (!reason.trim()) return;
    const e = await call(`/api/finance/receivables/${id}/void`, "POST", { reason });
    if (e) window.alert(e);
    refresh();
  };
  const reminder = (i: ArData["items"][number]) =>
    `Hola, ${i.customer_name}. ${i.daysOverdue > 0 ? `Te recordamos que tienes un saldo de ${formatCop(i.balance)} con Pazionart que venció el ${fmt(i.due_date)}` : `Tu saldo con Pazionart es de ${formatCop(i.balance)} y vence el ${fmt(i.due_date)}`}: ${i.concept}. Aquí puedes ver el detalle y pagar en línea: ${billingLink(String(i.token))}`;
  const copy = async (token: string) => {
    try {
      await navigator.clipboard.writeText(billingLink(token));
      window.alert("Link de pago copiado.");
    } catch {
      window.prompt("Copia el link:", billingLink(token));
    }
  };
  const total = Object.values(data.aging).reduce((a, v) => a + v, 0);
  const items = data.items.filter((i) => show === "todas" || i.balance > 0);
  const AG: Array<[keyof ArData["aging"], string]> = [["corriente", "Al día"], ["d30", "1 a 30 días"], ["d60", "31 a 60"], ["d90", "61 a 90"], ["mas90", "Más de 90"]];
  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 sm:grid-cols-6 gap-3">
        <div className={`rounded-2xl border p-3 ${tone.surface}`}><p className={`text-[11px] ${tone.muted}`}>Total por cobrar</p><p className="text-lg font-semibold">{formatCop(total)}</p></div>
        {AG.map(([k, l]) => (
          <div key={k} className={`rounded-2xl border p-3 ${tone.surface}`}><p className={`text-[11px] ${tone.muted}`}>{l}</p><p className={`text-lg font-semibold ${k === "mas90" && data.aging[k] ? "text-red-400" : k !== "corriente" && data.aging[k] ? "text-amber-500" : ""}`}>{formatCop(data.aging[k])}</p></div>
        ))}
      </div>
      <div className={`rounded-2xl border p-4 space-y-3 ${tone.surface}`}>
        <p className="text-sm font-semibold">Venta a crédito</p>
        <p className={`text-[11px] ${tone.muted}`}>Eventos, empresas y convenios que pagan después. Las reservas no van aquí: se contabilizan solas al salir el huésped.</p>
        <div className="grid sm:grid-cols-4 gap-2">
          <F label="Cliente" muted={tone.muted}><input value={f.customerName} onChange={set("customerName")} className={`${field} w-full min-w-0`} /></F>
          <F label="NIT o cédula" muted={tone.muted}><input value={f.customerNit} onChange={set("customerNit")} className={`${field} w-full min-w-0`} /></F>
          <F label="Contacto" muted={tone.muted}><input value={f.customerContact} onChange={set("customerContact")} placeholder="Correo o teléfono" className={`${field} w-full min-w-0`} /></F>
          <F label="N.º de factura" muted={tone.muted}><input value={f.reference} onChange={set("reference")} className={`${field} w-full min-w-0`} /></F>
          <F label="Concepto" muted={tone.muted} span={2}><input value={f.concept} onChange={set("concept")} className={`${field} w-full min-w-0`} /></F>
          <F label="Ingreso" muted={tone.muted}><select value={f.incomeAccount} onChange={set("incomeAccount")} className={`${field} w-full min-w-0`}>{Object.entries(data.income).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></F>
          <F label="Centro de costo" muted={tone.muted}><select value={f.costCenter} onChange={set("costCenter")} className={`${field} w-full min-w-0`}>{Object.entries(COST_CENTERS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></F>
          <F label="Valor antes de impuestos" muted={tone.muted}><input inputMode="numeric" value={f.subtotal} onChange={set("subtotal")} className={`${field} w-full min-w-0`} /></F>
          <F label="Impuesto" muted={tone.muted}><select value={f.tax} onChange={set("tax")} className={`${field} w-full min-w-0`}>{Object.entries(data.taxes).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></F>
          <F label="Fecha" muted={tone.muted}><input type="date" value={f.issueDate} onChange={set("issueDate")} className={`${field} w-full min-w-0`} /></F>
          <F label="Vence (30 días si lo dejas vacío)" muted={tone.muted}><input type="date" value={f.dueDate} onChange={set("dueDate")} className={`${field} w-full min-w-0`} /></F>
        </div>
        <div className="flex items-center gap-3">
          <button type="button" onClick={() => void save()} className={primary}><Plus className="w-4 h-4" /> Registrar</button>
          {err && <span className="text-xs text-red-400">{err}</span>}
        </div>
      </div>
      <RecurringCard tone={tone} field={field} income={data.income} taxes={data.taxes} onCreated={refresh} />
      <div className="flex gap-2 text-xs">
        {(["abiertas", "todas"] as const).map((k) => <button key={k} type="button" onClick={() => setShow(k)} className={`px-3 py-1.5 rounded-full border cursor-pointer ${show === k ? "border-[#8D996E] bg-[#8D996E]/20" : "border-[#8D996E]/20"}`}>{k === "abiertas" ? "Con saldo" : "Todas"}</button>)}
      </div>
      {items.length === 0 && <p className={`text-sm ${tone.muted}`}>No hay cuentas por cobrar.</p>}
      {items.map((i) => (
        <div key={String(i.id)} className={`rounded-xl border p-3 text-xs flex flex-wrap items-center gap-x-3 gap-y-1 ${tone.surface} ${i.status === "anulada" ? "opacity-50" : ""}`}>
          <div className="flex-1 min-w-[14rem]">
            <p className="text-sm font-semibold">{String(i.customer_name)} <span className={`font-normal ${tone.muted}`}>· {String(i.concept)}</span></p>
            <p className={tone.muted}>{i.reference ? `Fact. ${i.reference} · ` : ""}{fmt(i.issue_date)} · vence {fmt(i.due_date)}{i.customer_contact ? ` · ${i.customer_contact}` : ""}</p>
            {i.payments.length > 0 && <p className={tone.muted}>Abonos: {i.payments.map((x) => `${formatCop(Number(x.amount_cop))} el ${fmt(x.paid_on)}`).join(" · ")}</p>}
          </div>
          <div className="text-right">
            <p className="text-sm font-semibold">{formatCop(i.balance)}</p>
            <p className={i.status === "anulada" ? tone.muted : i.balance <= 0 ? "text-emerald-500" : i.daysOverdue > 0 ? "text-red-400" : tone.muted}>
              {i.status === "anulada" ? "Anulada" : i.balance <= 0 ? "Pagada" : i.daysOverdue > 0 ? `${i.daysOverdue} días vencida` : `de ${formatCop(Number(i.total_cop))}`}
            </p>
          </div>
          {i.balance > 0 && i.status !== "anulada" && (
            <div className="flex flex-wrap gap-1.5">
              {i.token && (
                <>
                  <a href={whatsappTo(String(i.customer_contact || ""), reminder(i))} target="_blank" rel="noreferrer" className={outline}><MessageCircle className="w-3.5 h-3.5" /> Recordar</a>
                  <a href={mailTo(String(i.customer_contact || ""), `${i.concept} · Pazionart`, reminder(i))} aria-label="Recordar por correo" title="Recordar por correo" className={outline}><Mail className="w-3.5 h-3.5" /></a>
                  <button type="button" onClick={() => void copy(String(i.token))} className={outline}><Copy className="w-3.5 h-3.5" /> Link de pago</button>
                </>
              )}
              <button type="button" onClick={() => void pay(String(i.id), i.balance)} className={primary}>Abono</button>
              {i.paid === 0 && <button type="button" onClick={() => void voidIt(String(i.id))} className={`${outline} text-red-400`}>Anular</button>}
            </div>
          )}
        </div>
      ))}
    </div>
  );
}

// ---------------- Bancos ----------------
interface BankData {
  period: string;
  statements: Row[];
  lines: Row[];
  book: Array<Row & { amount: number; matched: boolean }>;
  bookBalance: number;
  closing: number | null;
  pendingBank: number;
  pendingBook: number;
  difference: number | null;
  adjustAccounts: Record<string, string>;
}
export function BankTab({ tone, field, period }: { tone: Tone; field: string; period: string }) {
  const { data, error, refresh } = useLoad<BankData>(`/api/finance/bank?period=${period}`);
  const [up, setUp] = useState({ bankName: "", opening: "", closing: "" });
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [picking, setPicking] = useState<Row | null>(null);
  if (!data) return error ? <p className="text-sm text-red-400">{error}</p> : <Loader2 className="w-5 h-5 animate-spin text-[#8D996E]" />;
  const upload = async (file: File) => {
    setBusy(true);
    setMsg(null);
    try {
      const r = await intranetFetch<{ lines: number; skipped: number }>("/api/finance/bank/statements", { method: "POST", body: JSON.stringify({ period, csv: await file.text(), fileName: file.name, ...up }) });
      const a = await intranetFetch<{ matched: number; pending: number }>("/api/finance/bank/auto", { method: "POST", body: JSON.stringify({ period }) });
      setMsg(`${r.lines} movimientos leídos${r.skipped ? ` (${r.skipped} de otros meses ignorados)` : ""}; ${a.matched} cruzados solos, ${a.pending} por revisar.`);
      refresh();
    } catch (e) {
      setMsg((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  const act = async (id: string, body: Record<string, string>) => {
    const e = await call(`/api/finance/bank/lines/${id}`, "PATCH", body);
    if (e) window.alert(e);
    setPicking(null);
    refresh();
  };
  const pendingLines = data.lines.filter((l) => l.status === "pendiente");
  const freeBook = data.book.filter((b) => !b.matched);
  return (
    <div className="space-y-5">
      <div className={`rounded-2xl border p-4 space-y-3 ${tone.surface}`}>
        <p className="text-sm font-semibold">Extracto de {period}</p>
        <p className={`text-[11px] ${tone.muted}`}>Descarga el extracto del banco en CSV (o guarda el Excel como CSV). Debe tener Fecha, Descripción y Valor, o Débito y Crédito. Se cruza solo con los movimientos de Bancos (111005) por valor y fecha.</p>
        <div className="grid sm:grid-cols-4 gap-2 items-end">
          <F label="Banco" muted={tone.muted}><input value={up.bankName} onChange={(e) => setUp({ ...up, bankName: e.target.value })} className={`${field} w-full min-w-0`} /></F>
          <F label="Saldo inicial del extracto" muted={tone.muted}><input value={up.opening} onChange={(e) => setUp({ ...up, opening: e.target.value })} className={`${field} w-full min-w-0`} /></F>
          <F label="Saldo final del extracto" muted={tone.muted}><input value={up.closing} onChange={(e) => setUp({ ...up, closing: e.target.value })} className={`${field} w-full min-w-0`} /></F>
          <label className={`${primary} justify-center`}>
            {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />} Subir extracto
            <input type="file" accept=".csv,.txt,text/csv" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) void upload(f); }} />
          </label>
        </div>
        {msg && <p className={`text-xs ${tone.muted}`}>{msg}</p>}
      </div>
      {data.statements.length > 0 && (
        <>
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 text-xs">
            {[["Saldo en libros", data.bookBalance], ["En el banco y no en libros", data.pendingBank], ["En libros y no en el banco", data.pendingBook], ["Saldo del extracto", data.closing], ["Diferencia", data.difference]].map(([l, v]) => (
              <div key={String(l)} className={`rounded-2xl border p-3 ${tone.surface}`}>
                <p className={tone.muted}>{l}</p>
                <p className={`text-base font-semibold ${l === "Diferencia" && v ? "text-red-400" : l === "Diferencia" && v === 0 ? "text-emerald-500" : ""}`}>{v === null ? "—" : formatCop(Number(v))}</p>
              </div>
            ))}
          </div>
          <div className="flex items-center gap-2">
            <button type="button" onClick={() => void call("/api/finance/bank/auto", "POST", { period }).then(refresh)} className={outline}><RefreshCw className="w-4 h-4" /> Cruzar de nuevo</button>
            <span className={`text-[11px] ${tone.muted}`}>Si contabilizaste algo nuevo, sincroniza el mes en Resumen y cierre y vuelve a cruzar.</span>
          </div>
          <div className="grid lg:grid-cols-2 gap-4">
            <div className={`rounded-2xl border p-3 space-y-1.5 ${tone.surface}`}>
              <p className="text-sm font-semibold">Extracto por revisar ({pendingLines.length})</p>
              {pendingLines.map((l) => (
                <div key={String(l.id)} className="text-xs flex flex-wrap items-center gap-2 border-t border-[#8D996E]/10 pt-1.5">
                  <span className={tone.muted}>{fmt(l.line_date)}</span>
                  <span className="flex-1 truncate">{String(l.description)}</span>
                  <b className={Number(l.amount_cop) < 0 ? "text-red-400" : "text-emerald-500"}>{formatCop(Number(l.amount_cop))}</b>
                  <button type="button" onClick={() => setPicking(l)} className="px-2 py-0.5 rounded border border-[#8D996E]/30 cursor-pointer">Cruzar</button>
                  <select defaultValue="" onChange={(e) => e.target.value && void act(String(l.id), { action: "adjust", account: e.target.value })} className={`${field} !w-auto !py-0.5 text-[11px]`}>
                    <option value="">Ajuste…</option>
                    {Object.entries(data.adjustAccounts).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                  </select>
                </div>
              ))}
              {data.lines.filter((l) => l.status !== "pendiente").length > 0 && (
                <details className="pt-2">
                  <summary className={`text-xs cursor-pointer ${tone.muted}`}>Conciliadas y ajustes ({data.lines.filter((l) => l.status !== "pendiente").length})</summary>
                  {data.lines.filter((l) => l.status !== "pendiente").map((l) => (
                    <div key={String(l.id)} className="text-xs flex flex-wrap items-center gap-2 pt-1.5">
                      <span className={tone.muted}>{fmt(l.line_date)}</span>
                      <span className="flex-1 truncate">{String(l.description)}</span>
                      <span>{formatCop(Number(l.amount_cop))}</span>
                      <span className={tone.muted}>{l.status === "ajuste" ? data.adjustAccounts[String(l.adjust_account)] : String(l.voucher_number)}</span>
                      <button type="button" onClick={() => void act(String(l.id), { action: "unmatch" })} className={`${tone.muted} underline cursor-pointer`}>Deshacer</button>
                    </div>
                  ))}
                </details>
              )}
            </div>
            <div className={`rounded-2xl border p-3 space-y-1.5 ${tone.surface}`}>
              <p className="text-sm font-semibold">En libros y no en el extracto ({freeBook.length})</p>
              {freeBook.map((b) => (
                <div key={String(b.id)} className="text-xs flex flex-wrap items-center gap-2 border-t border-[#8D996E]/10 pt-1.5">
                  <span className={tone.muted}>{fmt(b.date)} · {String(b.number)}</span>
                  <span className="flex-1 truncate">{String(b.description || b.third_name || "")}</span>
                  <b>{formatCop(b.amount)}</b>
                </div>
              ))}
              <p className={`text-[11px] pt-1 ${tone.muted}`}>Cheques sin cobrar, consignaciones en tránsito o movimientos que se registraron con otra fecha.</p>
            </div>
          </div>
        </>
      )}
      {picking && (
        <div className="fixed inset-0 z-[120] flex items-center justify-center p-3 bg-black/60" onClick={() => setPicking(null)} role="dialog" aria-modal="true" aria-label="Cruzar con libros">
          <div onClick={(e) => e.stopPropagation()} className={`w-full max-w-lg max-h-[80vh] overflow-y-auto rounded-2xl border p-4 space-y-2 ${tone.isLight ? "bg-[#FBFAF6] border-[#1A2219]/10 text-[#1A2219]" : "bg-[#151D14] border-[#8D996E]/20 text-[#F5F2ED]"}`}>
            <p className="text-sm font-semibold">{String(picking.description)} · {formatCop(Number(picking.amount_cop))}</p>
            <p className={`text-xs ${tone.muted}`}>Elige el movimiento de libros que corresponde:</p>
            {freeBook.length === 0 && <p className="text-xs">No hay movimientos libres en Bancos este mes.</p>}
            {[...freeBook].sort((a, b) => Math.abs(a.amount - Number(picking.amount_cop)) - Math.abs(b.amount - Number(picking.amount_cop))).map((b) => (
              <button key={String(b.id)} type="button" onClick={() => void act(String(picking.id), { action: "match", entryId: String(b.id) })} className="w-full text-left text-xs flex gap-2 p-2 rounded-lg border border-[#8D996E]/20 hover:bg-[#8D996E]/10 cursor-pointer">
                <span className={tone.muted}>{fmt(b.date)} · {String(b.number)}</span>
                <span className="flex-1 truncate">{String(b.description || "")}</span>
                <b className={b.amount === Number(picking.amount_cop) ? "text-emerald-500" : ""}>{formatCop(b.amount)}</b>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

// ---------------- Activos fijos ----------------
interface AssetsData {
  period: string;
  categories: Record<string, { label: string; life: number }>;
  assets: Array<Row & { month: number; accumulated: number; book: number; monthly?: number }>;
  payables: Row[];
}
export function AssetsTab({ tone, field }: { tone: Tone; field: string }) {
  const { data, error, refresh } = useLoad<AssetsData>("/api/finance/assets");
  const empty = { name: "", category: "muebles", costCenter: "chalets", serial: "", location: "", responsible: "", acquiredOn: getTodayBogota(), cost: "", residual: "", lifeMonths: "", payableId: "", accumulatedOpening: "" };
  const [f, setF] = useState(empty);
  const [err, setErr] = useState<string | null>(null);
  if (!data) return error ? <p className="text-sm text-red-400">{error}</p> : <Loader2 className="w-5 h-5 animate-spin text-[#8D996E]" />;
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setF({ ...f, [k]: e.target.value });
  const old = f.acquiredOn < "2026-12-01";
  const save = async () => {
    const e = await call("/api/finance/assets", "POST", { ...f, cost: num(f.cost), residual: num(f.residual), lifeMonths: num(f.lifeMonths), accumulatedOpening: num(f.accumulatedOpening) });
    setErr(e);
    if (!e) { setF(empty); refresh(); }
  };
  const dispose = async (id: string) => {
    const reason = window.prompt("Motivo de la baja (venta, daño, pérdida, donación):") || "";
    if (!reason.trim()) return;
    const e = await call(`/api/finance/assets/${id}/dispose`, "POST", { reason, disposedOn: getTodayBogota() });
    if (e) window.alert(e);
    refresh();
  };
  const active = data.assets.filter((a) => a.status !== "baja");
  const totals = active.reduce((t, a) => ({ cost: t.cost + Number(a.cost_cop), acc: t.acc + a.accumulated, month: t.month + a.month }), { cost: 0, acc: 0, month: 0 });
  const cat = data.categories[f.category];
  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[["Costo de los activos", totals.cost], ["Depreciación acumulada", totals.acc], ["Valor en libros", totals.cost - totals.acc], [`Depreciación de ${data.period}`, totals.month]].map(([l, v]) => (
          <div key={String(l)} className={`rounded-2xl border p-3 ${tone.surface}`}><p className={`text-[11px] ${tone.muted}`}>{l}</p><p className="text-lg font-semibold">{formatCop(Number(v))}</p></div>
        ))}
      </div>
      <div className={`rounded-2xl border p-4 space-y-3 ${tone.surface}`}>
        <p className="text-sm font-semibold">Agregar activo</p>
        <p className={`text-[11px] ${tone.muted}`}>Línea recta desde el mes siguiente a la compra, con las vidas útiles fiscales (art. 137 del Estatuto Tributario) si no pones otra. La depreciación se contabiliza sola cada mes.</p>
        <div className="grid sm:grid-cols-4 gap-2">
          <F label="Nombre" muted={tone.muted} span={2}><input value={f.name} onChange={set("name")} placeholder="Nevera industrial, cama King chalet Bruma…" className={`${field} w-full min-w-0`} /></F>
          <F label="Categoría" muted={tone.muted}><select value={f.category} onChange={set("category")} className={`${field} w-full min-w-0`}>{Object.entries(data.categories).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}</select></F>
          <F label="Centro de costo" muted={tone.muted}><select value={f.costCenter} onChange={set("costCenter")} className={`${field} w-full min-w-0`}>{Object.entries(COST_CENTERS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></F>
          <F label="Fecha de compra" muted={tone.muted}><input type="date" value={f.acquiredOn} max={getTodayBogota()} onChange={set("acquiredOn")} className={`${field} w-full min-w-0`} /></F>
          <F label="Costo" muted={tone.muted}><input inputMode="numeric" value={f.cost} onChange={set("cost")} className={`${field} w-full min-w-0`} /></F>
          <F label={`Vida útil en meses (${cat?.life || 0} por defecto)`} muted={tone.muted}><input inputMode="numeric" value={f.lifeMonths} onChange={set("lifeMonths")} className={`${field} w-full min-w-0`} /></F>
          <F label="Valor residual" muted={tone.muted}><input inputMode="numeric" value={f.residual} onChange={set("residual")} className={`${field} w-full min-w-0`} /></F>
          {old ? (
            <F label="Depreciación acumulada a nov. 2026 (saldo inicial)" muted={tone.muted} span={2}><input inputMode="numeric" value={f.accumulatedOpening} onChange={set("accumulatedOpening")} className={`${field} w-full min-w-0`} /></F>
          ) : (
            <F label="Factura en Cuentas por pagar (si entró por ahí)" muted={tone.muted} span={2}>
              <select value={f.payableId} onChange={set("payableId")} className={`${field} w-full min-w-0`}>
                <option value="">— Pagado de contado desde el banco —</option>
                {data.payables.map((p) => <option key={String(p.id)} value={String(p.id)}>{String(p.payee_name)} · {String(p.concept || "")} · {formatCop(Number(p.amount_cop))}</option>)}
              </select>
            </F>
          )}
          <F label="Serial o placa" muted={tone.muted}><input value={f.serial} onChange={set("serial")} className={`${field} w-full min-w-0`} /></F>
          <F label="Ubicación" muted={tone.muted}><input value={f.location} onChange={set("location")} className={`${field} w-full min-w-0`} /></F>
        </div>
        {old && <p className="text-[11px] text-amber-500">Comprado antes de empezar la contabilidad en la intranet: su costo y depreciación acumulada deben estar en el comprobante de saldos iniciales.</p>}
        <div className="flex items-center gap-3">
          <button type="button" onClick={() => void save()} className={primary}><Plus className="w-4 h-4" /> Agregar</button>
          {err && <span className="text-xs text-red-400">{err}</span>}
        </div>
      </div>
      <div className={`rounded-2xl border overflow-x-auto ${tone.surface}`}>
        <table className="w-full text-xs min-w-[760px]">
          <thead className={tone.muted}>
            <tr className="text-right"><th className="text-left p-3 font-medium">Activo</th><th className="font-medium">Compra</th><th className="font-medium">Costo</th><th className="font-medium">Por mes</th><th className="font-medium">Acumulada</th><th className="font-medium">En libros</th><th className="p-3" /></tr>
          </thead>
          <tbody>
            {data.assets.map((a) => (
              <tr key={String(a.id)} className={`border-t border-[#8D996E]/10 text-right ${a.status === "baja" ? "opacity-50" : ""}`}>
                <td className="text-left p-3"><b>{String(a.name)}</b><span className={`block ${tone.muted}`}>{data.categories[String(a.category)]?.label} · {COST_CENTERS[String(a.cost_center)] || String(a.cost_center)}{a.location ? ` · ${a.location}` : ""}{a.status === "baja" ? ` · baja ${fmt(a.disposed_on)}: ${a.disposal_reason}` : ""}</span></td>
                <td>{fmt(a.acquired_on)}</td>
                <td>{formatCop(Number(a.cost_cop))}</td>
                <td>{formatCop(a.monthly || 0)}</td>
                <td>{formatCop(a.accumulated)}</td>
                <td className="font-semibold">{formatCop(a.book)}</td>
                <td className="p-3">{a.status !== "baja" && <button type="button" onClick={() => void dispose(String(a.id))} className={`${tone.muted} underline cursor-pointer`}>Dar de baja</button>}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {data.assets.length === 0 && <p className={`text-xs p-3 ${tone.muted}`}>Aún no hay activos. Empieza por los chalets, la cocina y los equipos.</p>}
      </div>
    </div>
  );
}
