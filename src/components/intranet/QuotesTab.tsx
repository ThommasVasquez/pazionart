"use client";

import { useState } from "react";
import { Check, Copy, Eye, FileText, Loader2, Mail, MessageCircle, Pencil, Plus, Trash2, X } from "lucide-react";
import { formatCop, getTodayBogota } from "@/lib/intranet";
import { billingLink, mailTo, whatsappTo } from "@/lib/billing";
import { COST_CENTERS, F, call, fmt, num, outline, primary, useLoad, type Tone } from "@/components/intranet/FinanceTabs";

interface Item { d: string; qty: number; price: number }
interface Quote {
  id: string; number: string; token: string; customer_name: string; customer_nit: string; customer_phone: string; customer_email: string;
  title: string; notes: string; items: Item[]; discount_cop: number; tax: string; total_cop: number; deposit_pct: number; income_account: string; cost_center: string;
  event_date: string | null; valid_until: string; pay_days: number; status: "enviada" | "aprobada" | "rechazada" | "anulada"; expired: boolean;
  viewed_at: string | null; decided_at: string | null; decided_by: string; decision_note: string; balance: number | null; created_by_name: string; created_at: string;
}
interface Data { today: string; items: Quote[]; income: Record<string, string>; taxes: Record<string, { label: string; pct: number }> }

const plusDays = (iso: string, d: number) => new Date(Date.parse(iso + "T12:00:00Z") + d * 864e5).toISOString().slice(0, 10);
const newForm = () => ({
  customerName: "", customerNit: "", customerPhone: "", customerEmail: "", title: "", notes: "", items: [{ d: "", qty: "1", price: "" }], discount: "", tax: "none", depositPct: "50",
  incomeAccount: "414010", costCenter: "restaurante", eventDate: "", validUntil: plusDays(getTodayBogota(), 15), payDays: "8",
});
type Form = ReturnType<typeof newForm>;
const dec = (s: string) => Number(String(s).replace(",", ".")) || 0;

export function QuotesTab({ tone, field }: { tone: Tone; field: string }) {
  const { data, error, refresh } = useLoad<Data>("/api/finance/quotes");
  const [form, setForm] = useState<{ id: string | null; f: Form } | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState<string | null>(null);
  const [show, setShow] = useState<"abiertas" | "todas">("abiertas");
  if (!data) return error ? <p className="text-sm text-red-400">{error}</p> : <Loader2 className="w-5 h-5 animate-spin text-[#8D996E]" />;

  const edit = (q: Quote, copy: boolean) => {
    setErr(null);
    setForm({
      id: copy ? null : q.id,
      f: {
        customerName: q.customer_name, customerNit: q.customer_nit, customerPhone: q.customer_phone, customerEmail: q.customer_email, title: q.title, notes: q.notes,
        items: q.items.map((i) => ({ d: i.d, qty: String(i.qty), price: String(i.price) })), discount: q.discount_cop ? String(q.discount_cop) : "", tax: q.tax, depositPct: String(q.deposit_pct),
        incomeAccount: q.income_account, costCenter: q.cost_center, eventDate: q.event_date && q.event_date >= data.today ? q.event_date : "",
        validUntil: !copy && q.valid_until >= data.today ? q.valid_until : plusDays(data.today, 15), payDays: String(q.pay_days),
      },
    });
    window.scrollTo({ top: 0, behavior: "smooth" });
  };
  const save = async () => {
    if (!form) return;
    setBusy(true);
    const f = form.f;
    const e = await call(form.id ? `/api/finance/quotes/${form.id}` : "/api/finance/quotes", form.id ? "PUT" : "POST", {
      ...f, items: f.items.map((i) => ({ d: i.d, qty: dec(i.qty), price: num(i.price) })), discount: num(f.discount), depositPct: num(f.depositPct), payDays: num(f.payDays),
    });
    setBusy(false);
    setErr(e);
    if (!e) { setForm(null); refresh(); }
  };
  const act = async (q: Quote, action: "approve" | "reject" | "void") => {
    let body = {};
    if (action === "approve") {
      if (!window.confirm(`¿El cliente ya aprobó la ${q.number} por ${formatCop(q.total_cop)}? Se crea su cuenta por cobrar.`)) return;
    } else {
      const reason = window.prompt(action === "void" ? "¿Por qué se anula?" : "¿Por qué no la aprobó el cliente?");
      if (reason === null) return;
      body = { reason };
    }
    const e = await call(`/api/finance/quotes/${q.id}/${action}`, "POST", body);
    if (e) window.alert(e);
    refresh();
  };
  const copy = async (q: Quote) => {
    try {
      await navigator.clipboard.writeText(billingLink(q.token));
      setCopied(q.id);
      setTimeout(() => setCopied(null), 2000);
    } catch {
      window.prompt("Copia el link:", billingLink(q.token));
    }
  };
  const message = (q: Quote) => q.status === "aprobada"
    ? `Hola, ${q.customer_name}. Este es el link de *${q.title}* con Pazionart. Ahí ves el detalle y puedes pagar en línea: ${billingLink(q.token)}`
    : `Hola, ${q.customer_name}. Te compartimos la cotización ${q.number} de Pazionart: *${q.title}*, por ${formatCop(q.total_cop)}. En este link la puedes ver y aprobar: ${billingLink(q.token)}`;

  const items = data.items.filter((q) => show === "todas" || (q.status === "enviada" && !q.expired) || (q.status === "aprobada" && (q.balance || 0) > 0));
  const waiting = data.items.filter((q) => q.status === "enviada" && !q.expired);
  const answered = data.items.filter((q) => q.status === "aprobada" || q.status === "rechazada");
  const won = answered.filter((q) => q.status === "aprobada");
  const state = (q: Quote): [string, string] => q.status === "aprobada" ? ((q.balance || 0) > 0 ? ["Aprobada · por pagar", "text-amber-500"] : ["Aprobada y pagada", "text-emerald-500"])
    : q.status === "rechazada" ? ["No aprobada", "text-red-400"] : q.status === "anulada" ? ["Anulada", tone.muted] : q.expired ? ["Venció sin respuesta", "text-red-400"] : q.viewed_at ? ["El cliente ya la abrió", "text-emerald-500"] : ["Sin abrir", tone.muted];

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        {[["Esperando respuesta", `${waiting.length} · ${formatCop(waiting.reduce((a, q) => a + q.total_cop, 0))}`], ["Aprobadas", `${won.length} · ${formatCop(won.reduce((a, q) => a + q.total_cop, 0))}`], ["De cada 100, aprueban", answered.length ? String(Math.round((won.length / answered.length) * 100)) : "—"]].map(([l, v]) => (
          <div key={l} className={`rounded-2xl border p-3 ${tone.surface}`}><p className={`text-[11px] ${tone.muted}`}>{l}</p><p className="text-lg font-semibold">{v}</p></div>
        ))}
      </div>
      {form ? (
        <QuoteForm data={data} form={form.f} editing={Boolean(form.id)} onChange={(f) => setForm({ ...form, f })} onCancel={() => { setForm(null); setErr(null); }} onSave={() => void save()} busy={busy} err={err} tone={tone} field={field} />
      ) : (
        <div className={`rounded-2xl border p-4 flex flex-wrap items-center gap-3 ${tone.surface}`}>
          <p className={`text-xs flex-1 min-w-[16rem] ${tone.muted}`}>El cliente abre su link, aprueba y paga en línea. Al aprobar, la cuenta por cobrar y la contabilidad se hacen solas. La cotización no reemplaza la factura electrónica de la DIAN.</p>
          <button type="button" onClick={() => { setErr(null); setForm({ id: null, f: newForm() }); }} className={primary}><Plus className="w-4 h-4" /> Nueva cotización</button>
        </div>
      )}
      <div className="flex gap-2 text-xs">
        {(["abiertas", "todas"] as const).map((k) => <button key={k} type="button" onClick={() => setShow(k)} className={`px-3 py-1.5 rounded-full border cursor-pointer ${show === k ? "border-[#8D996E] bg-[#8D996E]/20" : "border-[#8D996E]/20"}`}>{k === "abiertas" ? "En curso" : "Todas"}</button>)}
      </div>
      {items.length === 0 && <p className={`text-sm ${tone.muted}`}>No hay cotizaciones aquí.</p>}
      {items.map((q) => {
        const [label, color] = state(q);
        const link = q.status === "enviada" ? !q.expired : q.status === "aprobada";
        return (
          <div key={q.id} className={`rounded-xl border p-3 text-xs space-y-2.5 ${tone.surface} ${q.status === "anulada" ? "opacity-60" : ""}`}>
            <div className="flex flex-wrap items-start gap-x-3 gap-y-1">
              <div className="flex-1 min-w-[13rem]">
                <p className="text-sm font-semibold">{q.customer_name} <span className={`font-normal ${tone.muted}`}>· {q.title}</span></p>
                <p className={tone.muted}>{q.number} · {q.event_date ? <><span>evento</span> {fmt(q.event_date)} · </> : null}<span>vale hasta</span> {fmt(q.valid_until)} · {q.created_by_name}</p>
                {q.decided_by && <p className={tone.muted}>{q.decided_by}{q.decided_at ? ` · ${fmt(q.decided_at)}` : ""}{q.decision_note ? ` · «${q.decision_note}»` : ""}</p>}
              </div>
              <div className="text-right">
                <p className="text-sm font-semibold">{formatCop(q.total_cop)}</p>
                <p className={color}>{label}</p>
                {q.status === "aprobada" && (q.balance || 0) > 0 && q.balance !== q.total_cop && <p className={tone.muted}><span>Falta</span> {formatCop(q.balance || 0)}</p>}
              </div>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {link && (
                <>
                  <a href={whatsappTo(q.customer_phone, message(q))} target="_blank" rel="noreferrer" className={primary}><MessageCircle className="w-3.5 h-3.5" /> WhatsApp</a>
                  <a href={mailTo(q.customer_email, `${q.title} · Pazionart`, message(q).replace(/\*/g, ""))} className={outline}><Mail className="w-3.5 h-3.5" /> Correo</a>
                  <button type="button" onClick={() => void copy(q)} className={outline}>{copied === q.id ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />} {copied === q.id ? "Copiado" : "Copiar link"}</button>
                </>
              )}
              <a href={`${billingLink(q.token)}&p=1`} target="_blank" rel="noreferrer" className={outline}><Eye className="w-3.5 h-3.5" /> Ver como cliente</a>
              {(q.status === "enviada" || q.status === "rechazada") && <button type="button" onClick={() => edit(q, false)} className={outline}><Pencil className="w-3.5 h-3.5" /> Editar</button>}
              <button type="button" onClick={() => edit(q, true)} className={outline}><FileText className="w-3.5 h-3.5" /> Duplicar</button>
              {q.status === "enviada" && (
                <>
                  <button type="button" onClick={() => void act(q, "approve")} className={outline}><Check className="w-3.5 h-3.5" /> Ya la aprobó</button>
                  <button type="button" onClick={() => void act(q, "reject")} className={outline}><X className="w-3.5 h-3.5" /> No la aprobó</button>
                  <button type="button" onClick={() => void act(q, "void")} className={`${outline} text-red-400`}>Anular</button>
                </>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}

function QuoteForm({ data, form: f, editing, onChange, onCancel, onSave, busy, err, tone, field }: {
  data: Data; form: Form; editing: boolean; onChange: (f: Form) => void; onCancel: () => void; onSave: () => void; busy: boolean; err: string | null; tone: Tone; field: string;
}) {
  const set = (k: Exclude<keyof Form, "items">) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => onChange({ ...f, [k]: e.target.value });
  const setItem = (i: number, k: "d" | "qty" | "price", v: string) => onChange({ ...f, items: f.items.map((x, j) => (j === i ? { ...x, [k]: v } : x)) });
  const gross = f.items.reduce((a, i) => a + Math.round(dec(i.qty) * num(i.price)), 0);
  const sub = gross - num(f.discount);
  const tax = Math.round((sub * (data.taxes[f.tax]?.pct || 0)) / 100);
  const total = sub + tax;
  const cls = `${field} w-full min-w-0`;
  return (
    <div className={`rounded-2xl border p-4 space-y-4 ${tone.surface}`}>
      <p className="text-sm font-semibold">{editing ? "Editar cotización" : "Nueva cotización"}</p>
      <div className="grid sm:grid-cols-4 gap-2">
        <F label="Cliente" muted={tone.muted}><input value={f.customerName} onChange={set("customerName")} className={cls} /></F>
        <F label="NIT o cédula" muted={tone.muted}><input value={f.customerNit} onChange={set("customerNit")} className={cls} /></F>
        <F label="WhatsApp" muted={tone.muted}><input type="tel" value={f.customerPhone} onChange={set("customerPhone")} className={cls} /></F>
        <F label="Correo" muted={tone.muted}><input type="email" value={f.customerEmail} onChange={set("customerEmail")} className={cls} /></F>
        <F label="¿De qué es?" muted={tone.muted} span={2}><input value={f.title} onChange={set("title")} placeholder="Cena de empresa para 40 personas" className={cls} /></F>
        <F label="Fecha del evento (si tiene)" muted={tone.muted}><input type="date" min={data.today} value={f.eventDate} onChange={set("eventDate")} className={cls} /></F>
        <F label="Vale hasta" muted={tone.muted}><input type="date" min={data.today} value={f.validUntil} onChange={set("validUntil")} className={cls} /></F>
      </div>
      <div className="space-y-2">
        <div className={`hidden sm:grid grid-cols-[1fr_5rem_9rem_8rem_2.25rem] gap-2 text-[11px] ${tone.muted}`}><span>Descripción</span><span>Cantidad</span><span>Precio unitario</span><span className="text-right">Total</span><span /></div>
        {f.items.map((i, k) => (
          <div key={k} className="grid grid-cols-[4rem_1fr_2.25rem] sm:grid-cols-[1fr_5rem_9rem_8rem_2.25rem] gap-2 items-center">
            <input aria-label="Descripción" placeholder="Descripción" value={i.d} onChange={(e) => setItem(k, "d", e.target.value)} className={`${cls} col-span-3 sm:col-span-1`} />
            <input aria-label="Cantidad" inputMode="decimal" value={i.qty} onChange={(e) => setItem(k, "qty", e.target.value)} className={cls} />
            <input aria-label="Precio unitario" placeholder="Precio unitario" inputMode="numeric" value={i.price} onChange={(e) => setItem(k, "price", e.target.value)} className={cls} />
            <span className="hidden sm:block text-right text-sm">{formatCop(Math.round(dec(i.qty) * num(i.price)))}</span>
            <button type="button" aria-label="Quitar ítem" disabled={f.items.length === 1} onClick={() => onChange({ ...f, items: f.items.filter((_, j) => j !== k) })} className="p-2 text-red-400 cursor-pointer disabled:opacity-30"><Trash2 className="w-4 h-4" /></button>
          </div>
        ))}
        <button type="button" onClick={() => onChange({ ...f, items: [...f.items, { d: "", qty: "1", price: "" }] })} className={outline}><Plus className="w-3.5 h-3.5" /> Agregar ítem</button>
      </div>
      <div className="grid sm:grid-cols-4 gap-2">
        <F label="Descuento en pesos" muted={tone.muted}><input inputMode="numeric" value={f.discount} onChange={set("discount")} className={cls} /></F>
        <F label="Impuesto" muted={tone.muted}><select value={f.tax} onChange={set("tax")} className={cls}>{Object.entries(data.taxes).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}</select></F>
        <F label="Anticipo para confirmar (%)" muted={tone.muted}><input inputMode="numeric" value={f.depositPct} onChange={set("depositPct")} className={cls} /></F>
        {f.eventDate ? <F label="El saldo vence" muted={tone.muted}><p className="py-2 text-sm">El día del evento</p></F> : <F label="Días para pagar al aprobar" muted={tone.muted}><input inputMode="numeric" value={f.payDays} onChange={set("payDays")} className={cls} /></F>}
        <F label="Ingreso" muted={tone.muted}><select value={f.incomeAccount} onChange={set("incomeAccount")} className={cls}>{Object.entries(data.income).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></F>
        <F label="Centro de costo" muted={tone.muted}><select value={f.costCenter} onChange={set("costCenter")} className={cls}>{Object.entries(COST_CENTERS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></F>
        <F label="Condiciones y notas para el cliente" muted={tone.muted} span={2}><textarea rows={2} value={f.notes} onChange={set("notes")} className={cls} /></F>
      </div>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex items-center gap-2">
          <button type="button" onClick={onSave} disabled={busy} className={primary}>{busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />} {editing ? "Guardar cambios" : "Crear cotización"}</button>
          <button type="button" onClick={onCancel} className={outline}>Cancelar</button>
        </div>
        <div className="text-right text-xs">
          <p className={tone.muted}><span>Subtotal</span> {formatCop(sub)}{tax > 0 && <> · <span>Impuesto</span> {formatCop(tax)}</>}</p>
          <p className="text-xl font-semibold">{formatCop(total)}</p>
          {num(f.depositPct) > 0 && <p className={tone.muted}><span>Anticipo</span> {formatCop(Math.round((total * Math.min(100, num(f.depositPct))) / 100))}</p>}
        </div>
      </div>
      {err && <p className="text-xs text-red-400">{err}</p>}
    </div>
  );
}
