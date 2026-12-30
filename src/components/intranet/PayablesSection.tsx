"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AlertTriangle, CheckCircle2, Download, FileCheck2, FileSpreadsheet, FileText, FileUp, History, Loader2, Paperclip, Pencil, Plus, Repeat, RotateCw, Search, Trash2, Truck, X, Zap } from "lucide-react";
import { formatCop, getApiBase, getStoredToken, intranetFetch } from "@/lib/intranet";
import Attachments from "./Attachments";
import { qrSvg } from "@/lib/letterhead";

type Kind = "proveedor" | "servicio" | "otro";
type Location = "restaurante" | "chalets" | "susurros" | "aroma" | "bruma" | "tienda" | "general";

interface Payable {
  id: string;
  kind: Kind;
  area: "restaurante" | "chalets" | "tienda" | "general";
  location: Location;
  payeeName: string;
  supplierId: string | null;
  serviceId: string | null;
  concept: string;
  invoiceRef: string;
  issueDate: string | null;
  dueDate: string;
  amountCop: number;
  paidCop: number;
  balanceCop: number;
  estimated: boolean;
  status: "pendiente" | "pagada" | "anulada";
  source: "manual" | "compra" | "servicio";
  hasFile: boolean;
  fileName: string | null;
  notes: string;
  payeeId: string | null;
  nit: string;
  company: Company;
  classification: string;
  appliesRetention: boolean;
  subtotalCop: number | null;
  ivaCop: number | null;
  retentionCop: number | null;
  bankAccount: string;
  paymentRef: string;
  lastPaidAt: string | null;
  importId: string | null;
  importName: string | null;
  payeeInvoicing: "" | "obligado" | "no_obligado";
  dsId: string | null;
  dsNumber: string | null;
  cufe?: string | null;
  hasEinvoice?: boolean;
  einvoice?: { number: string; issueDate: string; supplierNit: string; supplierName: string; subtotal: number; iva: number; inc: number; total: number; docType: string } | null;
  radian?: { status: "sin_eventos" | "acuse" | "recibida" | "aceptada" | "aceptada_tacita" | "reclamada"; events: Array<{ event: string; code: string; label: string; at: string; by: string; reason: string }>; next: string[]; tacitOn: string | null } | null;
}
interface EinvoiceDraft {
  invoice: {
    docType: string;
    number: string;
    cufe: string;
    issueDate: string;
    dueDate: string;
    supplier: { name: string; nit: string; dv: string; email: string; city: string; address: string };
    customer: { name: string; nit: string };
    subtotal: number;
    payable: number;
    taxes: { iva: number; inc: number; ica: number; other: number };
    withholding: { renta: number; iva: number; ica: number };
    lines: Array<{ description: string; qty: number; total: number }>;
  };
  xmlKey: string;
  pdfKey: string | null;
  pdfName: string | null;
  duplicate: { id: string; label: string } | null;
  payee: Payee | null;
  last: { classification: string; company: Company; location: Location; kind: Kind } | null;
  warnings: string[];
}
interface RetentionRow {
  key: string;
  label: string;
  minUvt: number;
  rate: number;
  rateNoDecl: number;
}

interface ImportRow {
  idx: number;
  payeeName: string;
  nit: string;
  payeeId: string | null;
  newPayee: boolean;
  concept: string;
  invoiceRef: string;
  paymentRef: string;
  issueDate: string | null;
  dueDate: string;
  subtotalCop: number | null;
  ivaCop: number | null;
  retentionCop: number | null;
  totalCop: number;
  company: Company | "";
  classification: string;
  appliesRetention: boolean;
  status: "pagada" | "pendiente";
  bankAccount: string;
  notes: string;
  duplicateOf: { id: string; label: string } | null;
  repeatedInFile: boolean;
}

interface FileImport {
  id: string;
  fileName: string;
  mime: string;
  sizeBytes: number;
  status: "leyendo" | "revisar" | "importado" | "descartado" | "error";
  rowsFound: number;
  rowsCreated: number;
  liveBills: number;
  error: string;
  note: string;
  docType: string;
  createdAt: string;
  createdByName: string;
  confirmedAt: string | null;
  confirmedByName: string;
}

type Company = "restaurante" | "chalets" | "tienda" | "casinew" | "fundacion" | "personal" | "general";

interface Payee {
  id: string;
  declarante?: boolean;
  nit: string;
  name: string;
  email: string;
  products: string;
  category: string;
  retention: boolean;
  contactName: string;
  contactPhone: string;
  contactEmail: string;
  billingName: string;
  billingPhone: string;
  billingEmail: string;
  deliveryDays: string;
  paymentTerms: string;
  bankAccount: string;
  accountType: string;
  bankName: string;
  notes: string;
  active: boolean;
  billCount: number;
  invoicing: "" | "obligado" | "no_obligado";
  idType: string;
  address: string;
  city: string;
}

interface UtilityService {
  id: string;
  name: string;
  type: string;
  typeLabel: string;
  location: Location;
  locationLabel: string;
  provider: string;
  accountNumber: string;
  dueDay: number;
  estimatedCop: number;
  autopay: boolean;
  active: boolean;
  notes: string;
  payeeId: string | null;
  company: Company;
  classification: string;
  frequency: "mensual" | "semanal";
  weekday: number | null;
  startsOn: string | null;
}

interface PayablesData {
  today: string;
  summary: { overdue: number; overdueCount: number; week: number; weekCount: number; totalOpen: number; paidThisMonth: number };
  payables: Payable[];
  suppliers: Array<{ id: string; name: string; category: string }>;
  payees: Payee[];
}

interface Payment {
  id: string;
  amountCop: number;
  paidAt: string;
  method: string;
  reference: string;
  userName: string;
  hasReceipt: boolean;
  receiptName: string;
}

const LOCATIONS: Record<Location, string> = {
  restaurante: "Restaurante",
  chalets: "Chalets (compartido)",
  susurros: "Chalet Susurros",
  aroma: "Chalet Aroma",
  bruma: "Chalet Bruma",
  tienda: "Tienda",
  general: "General",
};
const KINDS: Record<Kind, string> = { proveedor: "Proveedor", servicio: "Pago fijo o servicio", otro: "Otro gasto" };
const COMPANIES: Record<Company, string> = {
  restaurante: "Restaurante",
  chalets: "Chalets",
  tienda: "Tienda",
  casinew: "Casi New",
  fundacion: "Fundación",
  personal: "Personal",
  general: "General",
};
const CLASSIFICATIONS = ["Compra PN", "Compra PJ", "Servicios PN", "Servicios PJ", "Arrendamiento PN", "Arrendamiento PJ", "Honorarios PN", "Honorarios PJ", "No aplica"];
const WEEKDAYS = ["Domingo", "Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado"];
function companyOf(loc: Location): Company {
  return loc === "susurros" || loc === "aroma" || loc === "bruma" ? "chalets" : loc;
}
const toNum = (v: string) => Number(v.replace(/\D/g, "")) || 0;
const UTILITY_TYPES: Record<string, string> = {
  energia: "Energía",
  agua: "Agua y alcantarillado",
  gas: "Gas",
  internet: "Internet",
  telefonia: "Telefonía",
  tv: "Televisión",
  aseo: "Aseo",
  administracion: "Administración",
  arriendo: "Arriendo",
  software: "Software / sistemas",
  persona: "Servicio de una persona",
  otro: "Otro",
};
const METHODS: Record<string, string> = {
  transferencia: "Transferencia",
  efectivo: "Efectivo",
  tarjeta: "Tarjeta",
  pse: "PSE",
  debito_automatico: "Débito automático",
  otro: "Otro",
};

interface Tone {
  isLight: boolean;
  surface: string;
  muted: string;
  field: string;
}

function fmtDate(iso: string) {
  return new Date(iso + "T12:00:00Z").toLocaleDateString("es-CO", { day: "numeric", month: "short", timeZone: "UTC" });
}

function daysBetween(a: string, b: string) {
  return Math.round((Date.parse(b) - Date.parse(a)) / 86400000);
}

function dueLabel(today: string, p: Payable) {
  if (p.status === "pagada") return { text: "Pagada", cls: "text-emerald-500" };
  if (p.status === "anulada") return { text: "Anulada", cls: "opacity-60" };
  const d = daysBetween(today, p.dueDate);
  if (d < 0) return { text: `Vencida hace ${-d} ${d === -1 ? "día" : "días"}`, cls: "text-red-400 font-semibold" };
  if (d === 0) return { text: "Vence hoy", cls: "text-amber-500 font-semibold" };
  if (d <= 3) return { text: `Vence en ${d} ${d === 1 ? "día" : "días"}`, cls: "text-amber-500" };
  return { text: `Vence el ${fmtDate(p.dueDate)}`, cls: "" };
}

function Modal({ title, subtitle, onClose, tone, children }: { title: string; subtitle?: string; onClose: () => void; tone: Tone; children: React.ReactNode }) {
  return (
    <div className="fixed inset-0 z-[120] flex items-start sm:items-center justify-center p-3 bg-black/60 backdrop-blur-sm" role="dialog" aria-modal="true" aria-label={title}>
      <div className={`w-full max-w-lg max-h-[92vh] overflow-y-auto rounded-2xl border p-5 space-y-4 ${tone.isLight ? "bg-[#FBFAF6] border-[#1A2219]/10 text-[#1A2219]" : "bg-[#151D14] border-[#8D996E]/20 text-[#F5F2ED]"}`}>
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-lg font-semibold font-sans">{title}</p>
            {subtitle && <p className={`text-xs mt-0.5 ${tone.muted}`}>{subtitle}</p>}
          </div>
          <button type="button" onClick={onClose} aria-label="Cerrar" className="p-1.5 rounded-lg hover:bg-[#8D996E]/15 cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

function useField(tone: Tone) {
  return {
    label: (t: string) => <span className={`block text-[11px] mb-1 ${tone.muted}`}>{t}</span>,
    cls: `w-full rounded-lg border px-3 py-2 text-sm focus:outline-none ${tone.field}`,
    date: tone.isLight ? "" : "[color-scheme:dark]",
  };
}

function ErrorBox({ text }: { text: string | null }) {
  return text ? <div className="p-2.5 rounded-lg bg-red-500/12 border border-red-500/25 text-xs text-red-400">{text}</div> : null;
}

const primaryBtn = "inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#A45D41] hover:bg-[#bd7356] text-[#F5F2ED] text-xs font-semibold cursor-pointer disabled:opacity-50";

function retentionConcept(classification: string, concept: string) {
  const c = classification.toLowerCase();
  const t = concept.toLowerCase();
  if (/transporte|flete|acarreo/.test(t)) return "transporte";
  if (c.startsWith("arrendamiento")) return "arrendamiento";
  if (c.startsWith("honorarios")) return c.endsWith("pj") ? "honorarios_pj" : "honorarios_pn";
  if (c.startsWith("servicios")) return "servicios";
  if (c.startsWith("compra")) return /legumbre|verdura|fruta|huevo|leche|papa|campesin|finca/.test(t) ? "agricolas" : "compras";
  return null;
}

function einvoiceToBill(d: EinvoiceDraft, today: string): Partial<Payable> {
  const inv = d.invoice;
  const ret = inv.withholding.renta + inv.withholding.iva + inv.withholding.ica;
  return {
    kind: d.last?.kind || "proveedor",
    location: d.last?.location || "general",
    company: d.last?.company,
    classification: d.last?.classification || "",
    payeeName: d.payee?.name || inv.supplier.name,
    payeeId: d.payee?.id || null,
    nit: d.payee?.nit || (inv.supplier.nit + (inv.supplier.dv ? "-" + inv.supplier.dv : "")),
    concept: inv.lines[0]?.description?.slice(0, 120) || "",
    invoiceRef: inv.number,
    issueDate: inv.issueDate || today,
    dueDate: inv.dueDate || inv.issueDate || today,
    // El impuesto al consumo de la factura no es descontable: va como mayor valor de la compra.
    subtotalCop: inv.subtotal + inv.taxes.inc,
    ivaCop: inv.taxes.iva || null,
    retentionCop: ret || null,
    amountCop: inv.payable - ret,
    bankAccount: d.payee ? [d.payee.bankAccount, d.payee.accountType, d.payee.bankName].filter(Boolean).join(" · ") : "",
    appliesRetention: Boolean(d.payee?.retention || ret),
  };
}

const RADIAN_LABEL: Record<string, string> = { sin_eventos: "RADIAN: sin eventos", acuse: "Acuse enviado", recibida: "Bien o servicio recibido", aceptada: "Aceptada", aceptada_tacita: "Aceptada tácitamente", reclamada: "Reclamada" };
const RADIAN_ACTION: Record<string, string> = { acuse: "Acuse de recibo", recibo: "Recibí el bien o servicio", aceptacion: "Aceptar", reclamo: "Reclamar" };

function RadianChip({ p, tone, onDone }: { p: Payable; tone: Tone; onDone: () => void }) {
  const [busy, setBusy] = useState(false);
  const r = p.radian;
  if (!r) return null;
  const send = async (event: string) => {
    let reason = "";
    if (event === "reclamo") {
      reason = window.prompt("Motivo del reclamo (documento con inconsistencias, mercancía no entregada total o parcialmente, o servicio no prestado):") || "";
      if (!reason.trim()) return;
    }
    setBusy(true);
    try {
      await intranetFetch(`/api/payables/${p.id}/radian`, { method: "POST", body: JSON.stringify({ event, reason }) });
      onDone();
    } catch (e) {
      window.alert((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  const ok = r.status === "aceptada" || r.status === "aceptada_tacita";
  return (
    <span className="inline-flex flex-wrap items-center gap-1.5 mt-1">
      <span
        title={r.events.map((e) => `${e.code} ${e.label} · ${e.by} · ${e.at.slice(0, 10)}${e.reason ? " · " + e.reason : ""}`).join("\n") || "Sin eventos registrados"}
        className={`text-[10px] px-1.5 py-0.5 rounded font-semibold ${ok ? "bg-emerald-500/15 text-emerald-500" : r.status === "reclamada" ? "bg-red-500/15 text-red-400" : "bg-[#8D996E]/15 text-[#8D996E]"}`}
      >
        {RADIAN_LABEL[r.status]}
        {r.status === "recibida" && r.tacitOn ? ` · tácita el ${fmtDate(r.tacitOn)}` : ""}
      </span>
      {r.next.map((ev) => (
        <button key={ev} type="button" disabled={busy} onClick={() => void send(ev)} className={`text-[10px] px-1.5 py-0.5 rounded border border-[#8D996E]/30 cursor-pointer disabled:opacity-50 ${ev === "reclamo" ? "text-red-400" : tone.muted}`}>
          {RADIAN_ACTION[ev]}
        </button>
      ))}
    </span>
  );
}

function BillForm({
  tone,
  bill,
  draft = null,
  suppliers,
  payees,
  today,
  onClose,
  onSaved,
}: {
  tone: Tone;
  bill: Payable | null;
  draft?: EinvoiceDraft | null;
  suppliers: PayablesData["suppliers"];
  payees: Payee[];
  today: string;
  onClose: () => void;
  onSaved: () => void;
}) {
  const src: Partial<Payable> | null = bill || (draft ? einvoiceToBill(draft, today) : null);
  const f = useField(tone);
  const [kind, setKind] = useState<Kind>(src?.kind || "proveedor");
  const [location, setLocation] = useState<Location>(src?.location || "restaurante");
  const [payeeName, setPayeeName] = useState(src?.payeeName || "");
  const [concept, setConcept] = useState(src?.concept || "");
  const [invoiceRef, setInvoiceRef] = useState(src?.invoiceRef || "");
  const [issueDate, setIssueDate] = useState(src?.issueDate || today);
  const [dueDate, setDueDate] = useState(src?.dueDate || "");
  const [amount, setAmount] = useState(src?.amountCop ? String(src.amountCop) : "");
  const [notes, setNotes] = useState(src?.notes || "");
  const [company, setCompany] = useState<Company>(src?.company || "restaurante");
  const [companyTouched, setCompanyTouched] = useState(Boolean(bill || src?.company));
  const [classification, setClassification] = useState(src?.classification || "");
  const [nit, setNit] = useState(src?.nit || "");
  const [bankAccount, setBankAccount] = useState(src?.bankAccount || "");
  const [paymentRef, setPaymentRef] = useState(src?.paymentRef || "");
  const [appliesRetention, setAppliesRetention] = useState(src?.appliesRetention || false);
  const [subtotal, setSubtotal] = useState(src?.subtotalCop != null ? String(src.subtotalCop) : "");
  const [iva, setIva] = useState(src?.ivaCop ? String(src.ivaCop) : "");
  const [retention, setRetention] = useState(src?.retentionCop ? String(src.retentionCop) : "");
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const payee = payees.find((y) => y.name.trim().toLowerCase() === payeeName.trim().toLowerCase()) || null;

  // Al elegir un proveedor del directorio se llenan su NIT, cuenta y retención.
  const pickPayee = (name: string) => {
    setPayeeName(name);
    const y = payees.find((x) => x.name.trim().toLowerCase() === name.trim().toLowerCase());
    if (!y) return;
    if (!nit) setNit(y.nit);
    if (!bankAccount) setBankAccount([y.bankAccount, y.accountType, y.bankName].filter(Boolean).join(" · "));
    setAppliesRetention(y.retention);
  };
  const [retHint, setRetHint] = useState<string | null>(null);
  // Retención sugerida por concepto, base mínima en UVT y si el proveedor declara renta (tabla en Contabilidad › Parámetros).
  const suggestRetention = async () => {
    try {
      const d = await intranetFetch<{ uvt: number; table: RetentionRow[] }>("/api/payables/retention-table");
      const key = retentionConcept(classification, concept);
      const row = d.table.find((r) => r.key === key);
      const base = subtotal.trim() ? toNum(subtotal) : Math.max(0, toNum(amount) - toNum(iva));
      if (!row) return setRetHint("Elige una clasificación (compra, servicios, arrendamiento u honorarios) para calcularla.");
      if (!d.uvt) return setRetHint("Falta el valor de la UVT en Nómina › Parámetros.");
      const min = row.minUvt * d.uvt;
      const declarante = payee?.declarante !== false;
      const pct = declarante ? row.rate : row.rateNoDecl;
      if (base < min) {
        setRetention("0");
        recalc(subtotal, iva, "0");
        return setRetHint(`${row.label}: la base ${formatCop(base)} no llega al mínimo de ${row.minUvt} UVT (${formatCop(min)}). Sin retención.`);
      }
      const v = Math.round((base * pct) / 100);
      setRetention(String(v));
      setAppliesRetention(true);
      recalc(subtotal, iva, String(v));
      setRetHint(`${row.label}: ${pct} % de ${formatCop(base)}${declarante ? "" : " (no declarante)"} = ${formatCop(v)}.`);
    } catch (e) {
      setRetHint((e as Error).message);
    }
  };
  // Con subtotal, el total es subtotal + IVA − retenciones (como en la Programación de pago).
  const recalc = (sub: string, i: string, r: string) => {
    if (sub.trim()) setAmount(String(Math.max(0, toNum(sub) + toNum(i) - toNum(r))));
  };

  const save = async () => {
    setBusy(true);
    setError(null);
    try {
      const supplier = suppliers.find((s) => s.name.toLowerCase() === payeeName.trim().toLowerCase());
      const body = JSON.stringify({
        payeeId: payee?.id || null,
        nit,
        company,
        classification,
        appliesRetention,
        subtotalCop: subtotal.trim() ? toNum(subtotal) : null,
        ivaCop: iva.trim() ? toNum(iva) : null,
        retentionCop: retention.trim() ? toNum(retention) : null,
        bankAccount,
        paymentRef,
        kind,
        location,
        payeeName,
        concept,
        invoiceRef,
        issueDate: issueDate || null,
        dueDate,
        amountCop: Number(amount.replace(/\D/g, "")),
        notes,
        supplierId: supplier?.id || bill?.supplierId || null,
        einvoice: !bill && draft ? { xmlKey: draft.xmlKey, pdfKey: draft.pdfKey, pdfName: draft.pdfName } : undefined,
      });
      let id = bill?.id;
      if (bill) await intranetFetch(`/api/payables/${bill.id}`, { method: "PATCH", body });
      else id = (await intranetFetch<{ id: string }>("/api/payables", { method: "POST", body })).id;
      if (file && id) await uploadBillFile(id, file);
      onSaved();
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  };

  return (
    <Modal
      title={bill ? "Editar cuenta" : draft ? `Factura electrónica ${draft.invoice.number}` : "Registrar factura o cuenta"}
      subtitle={bill?.estimated ? "Valor estimado del mes: pon el valor real cuando llegue el recibo." : draft ? `CUFE ${draft.invoice.cufe.slice(0, 24)}… · leída del XML; revisa empresa, clasificación y vencimiento.` : undefined}
      onClose={onClose}
      tone={tone}
    >
      {draft?.warnings.map((w) => (
        <p key={w} className="text-[11px] text-amber-500">{w}</p>
      ))}
      {draft && draft.invoice.lines.length > 0 && (
        <p className={`text-[11px] ${tone.muted}`}>{draft.invoice.lines.slice(0, 4).map((l) => l.description).filter(Boolean).join(" · ")}</p>
      )}
      <div className="grid grid-cols-2 gap-3">
        <label className="block">
          {f.label("Tipo")}
          <select value={kind} onChange={(e) => setKind(e.target.value as Kind)} className={f.cls}>
            {Object.entries(KINDS).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
        </label>
        <label className="block">
          {f.label("Empresa")}
          <select
            value={company}
            onChange={(e) => {
              setCompany(e.target.value as Company);
              setCompanyTouched(true);
            }}
            className={f.cls}
          >
            {Object.entries(COMPANIES).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
        </label>
        <label className="block">
          {f.label("Sede")}
          <select
            value={location}
            onChange={(e) => {
              const loc = e.target.value as Location;
              setLocation(loc);
              if (!companyTouched) setCompany(companyOf(loc));
            }}
            className={f.cls}
          >
            {Object.entries(LOCATIONS).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
        </label>
        <label className="block">
          {f.label("Clasificación")}
          <select value={classification} onChange={(e) => setClassification(e.target.value)} className={f.cls}>
            <option value="">Sin clasificar</option>
            {CLASSIFICATIONS.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </label>
      </div>
      <label className="block">
        {f.label(kind === "proveedor" ? "Proveedor" : "A quién se le paga")}
        <input list="cxp-suppliers" value={payeeName} onChange={(e) => pickPayee(e.target.value)} className={f.cls} placeholder={kind === "servicio" ? "Ej: EPM, Velnet, Acueducto" : "Nombre"} />
        <datalist id="cxp-suppliers">
          {payees.map((y) => (
            <option key={y.id} value={y.name}>
              {y.nit ? `NIT ${y.nit}` : ""}
            </option>
          ))}
          {suppliers
            .filter((s) => !payees.some((y) => y.name.toLowerCase() === s.name.toLowerCase()))
            .map((s) => (
              <option key={s.id} value={s.name} />
            ))}
        </datalist>
        {payeeName.trim() && !payee && <span className={`block text-[11px] mt-1 ${tone.muted}`}>No está en el directorio de proveedores: puedes agregarlo en la pestaña «Proveedores».</span>}
      </label>
      <div className="grid grid-cols-2 gap-3">
        <label className="block">
          {f.label("NIT o cédula")}
          <input value={nit} onChange={(e) => setNit(e.target.value)} className={f.cls} placeholder="Ej: 900123456-7" />
        </label>
        <label className="block">
          {f.label("Cuenta bancaria")}
          <input value={bankAccount} onChange={(e) => setBankAccount(e.target.value)} className={f.cls} placeholder="N.º · tipo · banco, o Pago PSE" />
        </label>
      </div>
      <label className="block">
        {f.label("Concepto")}
        <input value={concept} onChange={(e) => setConcept(e.target.value)} className={f.cls} placeholder="Ej: Carnes semana 51" />
      </label>
      <div className="grid grid-cols-2 gap-3">
        <label className="block">
          {f.label("Subtotal")}
          <input
            inputMode="numeric"
            value={subtotal}
            onChange={(e) => {
              setSubtotal(e.target.value);
              recalc(e.target.value, iva, retention);
            }}
            className={f.cls}
            placeholder="Opcional"
          />
        </label>
        <label className="block">
          {f.label("IVA")}
          <input
            inputMode="numeric"
            value={iva}
            onChange={(e) => {
              setIva(e.target.value);
              recalc(subtotal, e.target.value, retention);
            }}
            className={f.cls}
            placeholder="0"
          />
        </label>
        <label className="block">
          <span className="flex items-center justify-between">
            {f.label("Retenciones")}
            <button type="button" onClick={() => void suggestRetention()} className="text-[10.5px] text-[#A45D41] font-semibold cursor-pointer hover:underline mb-1">
              Calcular
            </button>
          </span>
          <input
            inputMode="numeric"
            value={retention}
            onChange={(e) => {
              setRetention(e.target.value);
              recalc(subtotal, iva, e.target.value);
            }}
            className={f.cls}
            placeholder="0"
          />
        </label>
        <label className="block">
          {f.label("Total a pagar (COP)")}
          <input inputMode="numeric" value={amount} onChange={(e) => setAmount(e.target.value)} readOnly={Boolean(subtotal.trim())} className={`${f.cls} font-semibold`} placeholder="Ej: 850000" />
        </label>
      </div>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" checked={appliesRetention} onChange={(e) => setAppliesRetention(e.target.checked)} /> Aplica retención en la fuente
      </label>
      {retHint && <p className={`text-[11px] ${tone.muted}`}>{retHint}</p>}
      <div className="grid grid-cols-2 gap-3">
        <label className="block">
          {f.label("N.º de factura")}
          <input value={invoiceRef} onChange={(e) => setInvoiceRef(e.target.value)} className={f.cls} placeholder="Opcional" />
        </label>
        <label className="block">
          {f.label("Referencia de pago")}
          <input value={paymentRef} onChange={(e) => setPaymentRef(e.target.value)} className={f.cls} placeholder="Ej: referencia PSE" />
        </label>
        <label className="block">
          {f.label("Fecha de la factura")}
          <input type="date" value={issueDate} onChange={(e) => setIssueDate(e.target.value)} className={`${f.cls} ${f.date}`} />
        </label>
        <label className="block">
          {f.label("Vence")}
          <input type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} className={`${f.cls} ${f.date}`} />
        </label>
      </div>
      <label className="block">
        {f.label(bill?.hasFile ? `Factura adjunta: ${bill.fileName || "archivo"} (sube otra para reemplazarla)` : draft ? `Se guardan el XML y ${draft.pdfName ? "el PDF del ZIP" : "su lectura"}; puedes agregar otro archivo` : "Foto o PDF de la factura (opcional)")}
        <input type="file" accept="application/pdf,image/jpeg,image/png,image/webp" onChange={(e) => setFile(e.target.files?.[0] || null)} className={`${f.cls} file:mr-3 file:border-0 file:bg-transparent file:text-[#A45D41] file:font-semibold`} />
      </label>
      <label className="block">
        {f.label("Notas")}
        <textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={2} className={f.cls} />
      </label>
      <ErrorBox text={error} />
      <div className="flex justify-end gap-2">
        <button type="button" onClick={onClose} className={`px-4 py-2 text-xs font-semibold cursor-pointer ${tone.muted}`}>
          Cancelar
        </button>
        <button type="button" disabled={busy || !payeeName.trim() || !amount || !dueDate} onClick={() => void save()} className={primaryBtn}>
          {busy && <Loader2 className="w-3.5 h-3.5 animate-spin" />} Guardar
        </button>
      </div>
    </Modal>
  );
}

async function uploadBillFile(id: string, file: File) {
  if (file.size > 8 * 1024 * 1024) throw new Error("El archivo debe pesar menos de 8 MB.");
  const res = await fetch(`${getApiBase()}/api/payables/${id}/file?name=${encodeURIComponent(file.name)}`, {
    method: "POST",
    headers: { Authorization: `Bearer ${getStoredToken() || ""}` },
    body: file,
  });
  const data = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
  if (!res.ok || !data.ok) throw new Error(data.error || "No se pudo subir la factura.");
}

async function openBillFile(id: string) {
  const win = window.open("", "_blank");
  const res = await fetch(`${getApiBase()}/api/payables/${id}/file`, { headers: { Authorization: `Bearer ${getStoredToken() || ""}` } });
  if (!res.ok) {
    win?.close();
    window.alert("No se pudo abrir la factura.");
    return;
  }
  const url = URL.createObjectURL(await res.blob());
  if (win) win.location.href = url;
  else window.location.href = url;
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}

// Las fotos del comprobante se achican antes de subir (y las HEIC del iPhone pasan a JPG).
async function shrinkPhoto(file: File): Promise<{ body: Blob; name: string }> {
  if (!file.type.startsWith("image/")) return { body: file, name: file.name };
  try {
    const bmp = await createImageBitmap(file);
    const scale = Math.min(1, 2000 / Math.max(bmp.width, bmp.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bmp.width * scale);
    canvas.height = Math.round(bmp.height * scale);
    canvas.getContext("2d")?.drawImage(bmp, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob>((res, rej) => canvas.toBlob((b) => (b ? res(b) : rej(new Error("No se pudo leer la foto."))), "image/jpeg", 0.85));
    return { body: blob, name: file.name.replace(/\.[^.]+$/, "") + ".jpg" };
  } catch {
    return { body: file, name: file.name };
  }
}

async function uploadReceipt(paymentId: string, file: File) {
  const { body, name } = await shrinkPhoto(file);
  if (body.size > 10 * 1024 * 1024) throw new Error("El archivo debe pesar menos de 10 MB.");
  const res = await fetch(`${getApiBase()}/api/payables/payments/${paymentId}/receipt?name=${encodeURIComponent(name)}`, {
    method: "POST",
    headers: { Authorization: `Bearer ${getStoredToken() || ""}` },
    body,
  });
  const data = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
  if (!res.ok || !data.ok) throw new Error(data.error || "No se pudo subir el soporte.");
}

async function openReceipt(paymentId: string) {
  const win = window.open("", "_blank");
  const res = await fetch(`${getApiBase()}/api/payables/payments/${paymentId}/receipt`, { headers: { Authorization: `Bearer ${getStoredToken() || ""}` } });
  if (!res.ok) {
    win?.close();
    window.alert("No se pudo abrir el soporte.");
    return;
  }
  const url = URL.createObjectURL(await res.blob());
  if (win) win.location.href = url;
  else window.location.href = url;
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}

function PayForm({ tone, bill, today, onClose, onSaved }: { tone: Tone; bill: Payable; today: string; onClose: () => void; onSaved: () => void }) {
  const f = useField(tone);
  const [amount, setAmount] = useState(String(bill.balanceCop));
  const [paidAt, setPaidAt] = useState(today);
  const [method, setMethod] = useState("transferencia");
  const [reference, setReference] = useState("");
  const [receipt, setReceipt] = useState<File | null>(null);
  const [uploadingId, setUploadingId] = useState<string | null>(null);
  const laterRef = useRef<HTMLInputElement>(null);
  const laterFor = useRef<string | null>(null);
  const [payments, setPayments] = useState<Payment[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadPayments = useCallback(() => {
    intranetFetch<{ payments: Payment[] }>(`/api/payables/${bill.id}/payments`)
      .then((d) => setPayments(d.payments))
      .catch(() => setPayments([]));
  }, [bill.id]);
  useEffect(loadPayments, [loadPayments]);

  const pay = async () => {
    setBusy(true);
    setError(null);
    try {
      const res = await intranetFetch<{ ok: boolean; id: string }>(`/api/payables/${bill.id}/payments`, {
        method: "POST",
        body: JSON.stringify({ amountCop: Number(amount.replace(/\D/g, "")), paidAt, method, reference }),
      });
      if (receipt && res.id) {
        try {
          await uploadReceipt(res.id, receipt);
        } catch (e) {
          // El pago ya quedó: se avisa y se puede adjuntar el soporte después desde «Ver pagos».
          window.alert(`El pago quedó registrado, pero el soporte no se subió: ${(e as Error).message}`);
        }
      }
      onSaved();
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  };

  const attachLater = (p: Payment) => {
    laterFor.current = p.id;
    laterRef.current?.click();
  };
  const onLaterFile = async (file: File | undefined) => {
    const id = laterFor.current;
    if (!file || !id) return;
    setUploadingId(id);
    try {
      await uploadReceipt(id, file);
      loadPayments();
    } catch (e) {
      window.alert((e as Error).message);
    } finally {
      setUploadingId(null);
      if (laterRef.current) laterRef.current.value = "";
    }
  };

  const undo = async (p: Payment) => {
    if (!window.confirm(`¿Anular el pago de ${formatCop(p.amountCop)}?`)) return;
    await intranetFetch(`/api/payables/payments/${p.id}`, { method: "DELETE" }).catch((e: Error) => window.alert(e.message));
    onSaved();
  };

  return (
    <Modal title={`Pagar a ${bill.payeeName}`} subtitle={`${bill.concept || KINDS[bill.kind]} · saldo ${formatCop(bill.balanceCop)} de ${formatCop(bill.amountCop)}`} onClose={onClose} tone={tone}>
      {payments && payments.length > 0 && (
        <div className="space-y-1">
          <p className={`text-[11px] uppercase tracking-wider ${tone.muted}`}>Abonos</p>
          {payments.map((p) => (
            <div key={p.id} className="flex items-center justify-between text-sm">
              <span>
                {fmtDate(p.paidAt)} · {METHODS[p.method] || p.method}
                {p.reference ? ` · ${p.reference}` : ""}
                <span className={`text-[11px] ${tone.muted}`}> {p.userName}</span>
              </span>
              <span className="flex items-center gap-2 tabular-nums">
                {formatCop(p.amountCop)}
                {p.hasReceipt ? (
                  <button type="button" onClick={() => void openReceipt(p.id)} title={`Ver soporte: ${p.receiptName}`} className="p-1 cursor-pointer text-[#8D996E]">
                    <FileCheck2 className="w-3.5 h-3.5" />
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={uploadingId === p.id}
                    onClick={() => attachLater(p)}
                    title="Adjuntar soporte del pago"
                    className="inline-flex items-center gap-0.5 p-1 text-[11px] text-[#A45D41] cursor-pointer disabled:opacity-50"
                  >
                    {uploadingId === p.id ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Paperclip className="w-3.5 h-3.5" />} Soporte
                  </button>
                )}
                <button type="button" onClick={() => void undo(p)} title="Anular pago" className={`p-1 cursor-pointer ${tone.muted}`}>
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </span>
            </div>
          ))}
          <input ref={laterRef} type="file" accept="image/*,application/pdf" className="hidden" onChange={(e) => void onLaterFile(e.target.files?.[0])} />
        </div>
      )}
      {bill.estimated && (
        <p className="text-xs text-amber-500">El valor es un estimado del mes. Si el recibo llegó por otro valor, edita la cuenta antes de pagar.</p>
      )}
      {bill.status === "pendiente" && (
        <>
          <div className="grid grid-cols-2 gap-3">
            <label className="block">
              {f.label("Valor pagado (COP)")}
              <input inputMode="numeric" value={amount} onChange={(e) => setAmount(e.target.value)} className={f.cls} />
            </label>
            <label className="block">
              {f.label("Fecha de pago")}
              <input type="date" value={paidAt} onChange={(e) => setPaidAt(e.target.value)} className={`${f.cls} ${f.date}`} />
            </label>
            <label className="block">
              {f.label("Medio")}
              <select value={method} onChange={(e) => setMethod(e.target.value)} className={f.cls}>
                {Object.entries(METHODS).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
            </label>
            <label className="block">
              {f.label("Referencia")}
              <input value={reference} onChange={(e) => setReference(e.target.value)} className={f.cls} placeholder="Opcional" />
            </label>
            <label className="block col-span-2">
              {f.label("Soporte del pago")}
              <input
                type="file"
                accept="image/*,application/pdf"
                onChange={(e) => setReceipt(e.target.files?.[0] || null)}
                className={`${f.cls} file:mr-3 file:rounded-md file:border-0 file:bg-[#8D996E]/20 file:px-2 file:py-1 file:text-xs`}
              />
              <span className={`block text-[11px] mt-1 ${tone.muted}`}>Foto o PDF del comprobante (transferencia, recibo). Opcional; también se puede adjuntar después.</span>
            </label>
          </div>
          <p className={`text-[11px] ${tone.muted}`}>Si pagas menos del saldo queda como abono y la cuenta sigue pendiente.</p>
        </>
      )}
      <ErrorBox text={error} />
      <div className="flex justify-end gap-2">
        <button type="button" onClick={onClose} className={`px-4 py-2 text-xs font-semibold cursor-pointer ${tone.muted}`}>
          Cerrar
        </button>
        {bill.status === "pendiente" && (
          <button type="button" disabled={busy || !amount} onClick={() => void pay()} className={primaryBtn}>
            {busy && <Loader2 className="w-3.5 h-3.5 animate-spin" />} Registrar pago
          </button>
        )}
      </div>
    </Modal>
  );
}

function ServiceForm({ tone, service, payees, onClose, onSaved }: { tone: Tone; service: UtilityService | null; payees: Payee[]; onClose: () => void; onSaved: () => void }) {
  const f = useField(tone);
  const [name, setName] = useState(service?.name || "");
  const [frequency, setFrequency] = useState<"mensual" | "semanal">(service?.frequency || "mensual");
  const [weekday, setWeekday] = useState(String(service?.weekday ?? 6));
  const [company, setCompany] = useState<Company>(service?.company || "restaurante");
  const [classification, setClassification] = useState(service?.classification || "");
  const [type, setType] = useState(service?.type || "energia");
  const [location, setLocation] = useState<Location>(service?.location || "restaurante");
  const [provider, setProvider] = useState(service?.provider || "");
  const [accountNumber, setAccountNumber] = useState(service?.accountNumber || "");
  const [dueDay, setDueDay] = useState(String(service?.dueDay || 15));
  const [estimated, setEstimated] = useState(service ? String(service.estimatedCop || "") : "");
  const [autopay, setAutopay] = useState(service?.autopay || false);
  const [active, setActive] = useState(service ? service.active : true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const save = async () => {
    setBusy(true);
    setError(null);
    try {
      const payee = payees.find((y) => y.name.trim().toLowerCase() === provider.trim().toLowerCase());
      const body = JSON.stringify({
        type,
        location,
        provider,
        payeeId: payee?.id || null,
        frequency,
        weekday: frequency === "semanal" ? Number(weekday) : null,
        company,
        classification,
        accountNumber,
        dueDay: Number(dueDay),
        estimatedCop: Number(estimated.replace(/\D/g, "")) || 0,
        autopay,
        active,
        name: name.trim() || `${UTILITY_TYPES[type]} · ${LOCATIONS[location]}`,
      });
      if (service) await intranetFetch(`/api/payables/services/${service.id}`, { method: "PATCH", body });
      else await intranetFetch("/api/payables/services", { method: "POST", body });
      onSaved();
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  };

  return (
    <Modal title={service ? "Editar pago fijo" : "Nuevo pago fijo"} subtitle="Cada mes (o cada semana) se crea sola la cuenta por pagar con este día de vencimiento." onClose={onClose} tone={tone}>
      <label className="block">
        {f.label("Nombre")}
        <input value={name} onChange={(e) => setName(e.target.value)} className={f.cls} placeholder="Ej: Arriendo restaurante, Internet chalets" />
      </label>
      <div className="grid grid-cols-2 gap-3">
        <label className="block">
          {f.label("Frecuencia")}
          <select value={frequency} onChange={(e) => setFrequency(e.target.value as "mensual" | "semanal")} className={f.cls}>
            <option value="mensual">Mensual</option>
            <option value="semanal">Semanal</option>
          </select>
        </label>
        {frequency === "semanal" ? (
          <label className="block">
            {f.label("Día de pago")}
            <select value={weekday} onChange={(e) => setWeekday(e.target.value)} className={f.cls}>
              {WEEKDAYS.map((d, i) => (
                <option key={d} value={i}>
                  {d}
                </option>
              ))}
            </select>
          </label>
        ) : (
          <label className="block">
            {f.label("Día de vencimiento (1–31)")}
            <input inputMode="numeric" value={dueDay} onChange={(e) => setDueDay(e.target.value)} className={f.cls} />
          </label>
        )}
        <label className="block">
          {f.label("Empresa")}
          <select value={company} onChange={(e) => setCompany(e.target.value as Company)} className={f.cls}>
            {Object.entries(COMPANIES).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
        </label>
        <label className="block">
          {f.label("Clasificación")}
          <select value={classification} onChange={(e) => setClassification(e.target.value)} className={f.cls}>
            <option value="">Sin clasificar</option>
            {CLASSIFICATIONS.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </label>
        <label className="block">
          {f.label("Tipo")}
          <select value={type} onChange={(e) => setType(e.target.value)} className={f.cls}>
            {Object.entries(UTILITY_TYPES).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
        </label>
        <label className="block">
          {f.label("Sede")}
          <select value={location} onChange={(e) => setLocation(e.target.value as Location)} className={f.cls}>
            {Object.entries(LOCATIONS).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
        </label>
        <label className="block">
          {f.label("Proveedor")}
          <input list="cxp-fixed-payees" value={provider} onChange={(e) => setProvider(e.target.value)} className={f.cls} placeholder="Ej: EPM, Velnet" />
          <datalist id="cxp-fixed-payees">
            {payees.map((y) => (
              <option key={y.id} value={y.name} />
            ))}
          </datalist>
        </label>
        <label className="block">
          {f.label("N.º de cuenta o contrato")}
          <input value={accountNumber} onChange={(e) => setAccountNumber(e.target.value)} className={f.cls} />
        </label>
        <label className="block">
          {f.label("Valor aproximado (COP)")}
          <input inputMode="numeric" value={estimated} onChange={(e) => setEstimated(e.target.value)} className={f.cls} placeholder="Ej: 180000" />
        </label>
      </div>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" checked={autopay} onChange={(e) => setAutopay(e.target.checked)} /> Se paga por débito automático
      </label>
      {service && (
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={active} onChange={(e) => setActive(e.target.checked)} /> Activo (desmárcalo si se canceló el servicio)
        </label>
      )}
      <ErrorBox text={error} />
      <div className="flex justify-end gap-2">
        <button type="button" onClick={onClose} className={`px-4 py-2 text-xs font-semibold cursor-pointer ${tone.muted}`}>
          Cancelar
        </button>
        <button type="button" disabled={busy || !dueDay} onClick={() => void save()} className={primaryBtn}>
          {busy && <Loader2 className="w-3.5 h-3.5 animate-spin" />} Guardar
        </button>
      </div>
    </Modal>
  );
}

function ServicesTab({ tone, payees }: { tone: Tone; payees: Payee[] }) {
  const [services, setServices] = useState<UtilityService[] | null>(null);
  const [editing, setEditing] = useState<UtilityService | "new" | null>(null);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    intranetFetch<{ services: UtilityService[] }>("/api/payables/services")
      .then((d) => setServices(d.services))
      .catch(() => setServices([]));
  }, [tick]);

  if (!services) return <Loader2 className="w-4 h-4 animate-spin" />;
  const monthly = services.filter((s) => s.active).reduce((a, s) => a + s.estimatedCop, 0);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className={`text-sm ${tone.muted}`}>
          Servicios públicos, arriendos, software y demás pagos que se repiten. Cada mes (o cada semana) aparecen solos en las cuentas por pagar, con el último valor pagado.
          {monthly > 0 && <span className="block mt-1">Total aproximado al mes: {formatCop(monthly)}</span>}
        </p>
        <button type="button" onClick={() => setEditing("new")} className={primaryBtn}>
          <Plus className="w-4 h-4" /> Nuevo pago fijo
        </button>
      </div>
      {services.length === 0 ? (
        <div className={`rounded-2xl border p-8 text-center text-sm ${tone.surface} ${tone.muted}`}>Aún no hay pagos fijos registrados.</div>
      ) : (
        <div className={`rounded-2xl border divide-y divide-[#8D996E]/12 ${tone.surface}`}>
          {services.map((s) => (
            <button key={s.id} type="button" onClick={() => setEditing(s)} className={`w-full text-left px-4 py-3 flex items-center justify-between gap-3 cursor-pointer hover:bg-[#8D996E]/8 ${s.active ? "" : "opacity-50"}`}>
              <span className="min-w-0">
                <span className="text-sm font-semibold flex items-center gap-1.5">
                  <Zap className="w-3.5 h-3.5 text-[#8D996E]" /> {s.name || `${s.typeLabel} · ${s.locationLabel}`}
                </span>
                <span className={`block text-[11px] ${tone.muted}`}>
                  {[
                    s.provider,
                    COMPANIES[s.company],
                    s.accountNumber && `cuenta ${s.accountNumber}`,
                    s.frequency === "semanal" ? `cada ${WEEKDAYS[s.weekday ?? 6].toLowerCase()}` : `vence el día ${s.dueDay}`,
                    s.autopay && "débito automático",
                    s.startsOn && s.startsOn > new Date().toISOString().slice(0, 10) && `empieza el ${fmtDate(s.startsOn)}`,
                    !s.active && "inactivo",
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </span>
              </span>
              <span className="text-sm tabular-nums shrink-0">{s.estimatedCop ? `≈ ${formatCop(s.estimatedCop)}` : ""}</span>
            </button>
          ))}
        </div>
      )}
      {editing && (
        <ServiceForm
          tone={tone}
          payees={payees}
          service={editing === "new" ? null : editing}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null);
            setTick((t) => t + 1);
          }}
        />
      )}
    </div>
  );
}

const PAYEE_FIELDS: Array<{ k: keyof Payee; label: string; span?: boolean; placeholder?: string }> = [
  { k: "name", label: "Nombre empresa / proveedor *", span: true },
  { k: "nit", label: "NIT o cédula" },
  { k: "email", label: "Correo" },
  { k: "products", label: "Productos o servicio" },
  { k: "category", label: "Categoría que surte", placeholder: "Ej: Alimentación, Mantenimiento" },
  { k: "bankAccount", label: "N.º de cuenta" },
  { k: "accountType", label: "Tipo de cuenta", placeholder: "Ahorros, Corriente" },
  { k: "bankName", label: "Entidad financiera", placeholder: "Bancolombia, Nequi, Pago PSE" },
  { k: "paymentTerms", label: "Plazo de pago", placeholder: "Ej: Contado, 30 días" },
  { k: "deliveryDays", label: "Días de entrega" },
  { k: "contactName", label: "Contacto del asesor" },
  { k: "contactPhone", label: "Teléfono del asesor" },
  { k: "contactEmail", label: "Correo del asesor" },
  { k: "billingName", label: "Contacto de cartera" },
  { k: "billingPhone", label: "Teléfono de cartera" },
  { k: "billingEmail", label: "Correo de cartera" },
  { k: "address", label: "Dirección", span: true },
  { k: "city", label: "Ciudad o municipio" },
];

const ID_TYPE_OPTIONS: Array<[string, string]> = [
  ["", "Tipo de documento"],
  ["CC", "Cédula de ciudadanía"],
  ["NIT", "NIT"],
  ["CE", "Cédula de extranjería"],
  ["PA", "Pasaporte"],
  ["PPT", "Permiso por protección temporal"],
  ["TI", "Tarjeta de identidad"],
];

function PayeeForm({ tone, payee, onClose, onSaved }: { tone: Tone; payee: Payee | null; onClose: () => void; onSaved: () => void }) {
  const f = useField(tone);
  const [draft, setDraft] = useState<Record<string, string>>(() => Object.fromEntries(PAYEE_FIELDS.map(({ k }) => [k, String(payee?.[k] ?? "")])));
  const [notes, setNotes] = useState(payee?.notes || "");
  const [retention, setRetention] = useState(payee?.retention || false);
  const [declarante, setDeclarante] = useState(payee?.declarante !== false);
  const [active, setActive] = useState(payee ? payee.active : true);
  const [invoicing, setInvoicing] = useState<Payee["invoicing"]>(payee?.invoicing || "");
  const [idType, setIdType] = useState(payee?.idType || "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const save = async () => {
    setBusy(true);
    setError(null);
    try {
      const body = JSON.stringify({ ...draft, notes, retention, active, invoicing, idType, declarante });
      if (payee) await intranetFetch(`/api/payables/payees/${payee.id}`, { method: "PATCH", body });
      else await intranetFetch("/api/payables/payees", { method: "POST", body });
      onSaved();
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  };

  return (
    <Modal title={payee ? payee.name : "Nuevo proveedor"} subtitle="Datos del directorio de proveedores: se llenan solos al registrar sus facturas." onClose={onClose} tone={tone}>
      <div className="grid grid-cols-2 gap-3">
        {PAYEE_FIELDS.map(({ k, label, span, placeholder }) => (
          <label key={k} className={`block ${span ? "col-span-2" : ""}`}>
            {f.label(label)}
            <input value={draft[k]} onChange={(e) => setDraft((d) => ({ ...d, [k]: e.target.value }))} className={f.cls} placeholder={placeholder} />
          </label>
        ))}
      </div>
      <div className="grid grid-cols-2 gap-3">
        <label className="block">
          {f.label("¿Factura electrónicamente?")}
          <select value={invoicing} onChange={(e) => setInvoicing(e.target.value as Payee["invoicing"])} className={f.cls}>
            <option value="">Sin definir</option>
            <option value="obligado">Sí, entrega factura</option>
            <option value="no_obligado">No está obligado a facturar</option>
          </select>
        </label>
        <label className="block">
          {f.label("Tipo de documento")}
          <select value={idType} onChange={(e) => setIdType(e.target.value)} className={f.cls}>
            {ID_TYPE_OPTIONS.map(([v, l]) => (
              <option key={v} value={v}>
                {l}
              </option>
            ))}
          </select>
        </label>
      </div>
      {invoicing === "no_obligado" && (
        <p className={`text-[11px] -mt-1 ${tone.muted}`}>
          A sus cuentas se les genera el documento soporte, para que el gasto sea deducible. Necesita tipo y número de documento; la dirección es recomendable.
        </p>
      )}
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" checked={retention} onChange={(e) => setRetention(e.target.checked)} /> Obligado a aplicar retención en la fuente
      </label>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" checked={declarante} onChange={(e) => setDeclarante(e.target.checked)} /> Declara renta (si no, la retención usa la tarifa de no declarantes)
      </label>
      {payee && (
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={active} onChange={(e) => setActive(e.target.checked)} /> Activo (desmárcalo si ya no se le compra)
        </label>
      )}
      <label className="block">
        {f.label("Notas")}
        <textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={2} className={f.cls} />
      </label>
      {payee && <Attachments kind="payee" entityId={payee.id} isLight={tone.isLight} title="Documentos del proveedor" hint="RUT, certificación bancaria, cámara de comercio, contrato, cotizaciones…" />}
      <ErrorBox text={error} />
      <div className="flex justify-end gap-2">
        <button type="button" onClick={onClose} className={`px-4 py-2 text-xs font-semibold cursor-pointer ${tone.muted}`}>
          Cancelar
        </button>
        <button type="button" disabled={busy || !draft.name.trim()} onClick={() => void save()} className={primaryBtn}>
          {busy && <Loader2 className="w-3.5 h-3.5 animate-spin" />} Guardar
        </button>
      </div>
    </Modal>
  );
}

function PayeesTab({ tone }: { tone: Tone }) {
  const [payees, setPayees] = useState<Payee[] | null>(null);
  const [editing, setEditing] = useState<Payee | "new" | null>(null);
  const [query, setQuery] = useState("");
  const [tick, setTick] = useState(0);

  useEffect(() => {
    intranetFetch<{ payees: Payee[] }>("/api/payables/payees")
      .then((d) => setPayees(d.payees))
      .catch(() => setPayees([]));
  }, [tick]);

  if (!payees) return <Loader2 className="w-4 h-4 animate-spin" />;
  const q = query.trim().toLowerCase();
  const shown = q ? payees.filter((y) => [y.name, y.nit, y.products, y.category].some((v) => v.toLowerCase().includes(q))) : payees;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <label className={`flex items-center gap-2 rounded-lg border px-3 py-2 text-sm flex-1 min-w-[200px] max-w-sm ${tone.field}`}>
          <Search className={`w-4 h-4 ${tone.muted}`} />
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Buscar por nombre, NIT o producto" className="bg-transparent outline-none w-full" />
        </label>
        <button type="button" onClick={() => setEditing("new")} className={primaryBtn}>
          <Plus className="w-4 h-4" /> Nuevo proveedor
        </button>
      </div>
      {shown.length === 0 ? (
        <div className={`rounded-2xl border p-8 text-center text-sm ${tone.surface} ${tone.muted}`}>{q ? "Ningún proveedor coincide." : "Aún no hay proveedores en el directorio."}</div>
      ) : (
        <div className={`rounded-2xl border divide-y divide-[#8D996E]/12 ${tone.surface}`}>
          {shown.map((y) => (
            <button key={y.id} type="button" onClick={() => setEditing(y)} className={`w-full text-left px-4 py-3 flex items-center justify-between gap-3 cursor-pointer hover:bg-[#8D996E]/8 ${y.active ? "" : "opacity-50"}`}>
              <span className="min-w-0">
                <span className="text-sm font-semibold flex items-center gap-1.5">
                  <Truck className="w-3.5 h-3.5 text-[#8D996E] shrink-0" /> <span className="truncate">{y.name}</span>
                </span>
                <span className={`block text-[11px] ${tone.muted}`}>
                  {[y.nit && `NIT ${y.nit}`, y.category, y.products, [y.bankName, y.accountType, y.bankAccount].filter(Boolean).join(" "), y.retention && "aplica retención", !y.active && "inactivo"].filter(Boolean).join(" · ")}
                </span>
              </span>
              <span className={`text-[11px] shrink-0 ${tone.muted}`}>{y.billCount ? `${y.billCount} ${y.billCount === 1 ? "cuenta" : "cuentas"}` : ""}</span>
            </button>
          ))}
        </div>
      )}
      {editing && (
        <PayeeForm
          tone={tone}
          payee={editing === "new" ? null : editing}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null);
            setTick((t) => t + 1);
          }}
        />
      )}
    </div>
  );
}

async function downloadImportFile(id: string, name: string) {
  const res = await fetch(`${getApiBase()}/api/payables/imports/${id}/file`, { headers: { Authorization: `Bearer ${getStoredToken() || ""}` } });
  if (!res.ok) {
    window.alert("No se pudo abrir el archivo original.");
    return;
  }
  const url = URL.createObjectURL(await res.blob());
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}

function fmtDateTime(iso: string) {
  return new Date(iso).toLocaleString("es-CO", { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit", timeZone: "America/Bogota" });
}

/** Subir un Excel, CSV, PDF o foto: la IA propone las cuentas, se revisan y se confirman. El archivo original queda guardado. */
function ImportModal({ tone, resumeId, onClose, onDone }: { tone: Tone; resumeId?: string | null; onClose: () => void; onDone: () => void }) {
  const f = useField(tone);
  const [step, setStep] = useState<"pick" | "reading" | "review" | "saving" | "done">(resumeId ? "reading" : "pick");
  const [importId, setImportId] = useState<string | null>(resumeId || null);
  const [fileName, setFileName] = useState("");
  const [docType, setDocType] = useState("");
  const [warnings, setWarnings] = useState<string[]>([]);
  const [rows, setRows] = useState<ImportRow[]>([]);
  const [picked, setPicked] = useState<Set<number>>(new Set());
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{ created: number; newPayees: number } | null>(null);

  const load = (d: { id?: string; type?: string; warnings?: string[]; rows?: ImportRow[] }) => {
    const list = d.rows || [];
    setDocType(d.type || "");
    setWarnings(d.warnings || []);
    setRows(list);
    // Lo que ya está registrado (o repetido en el mismo archivo) arranca sin marcar.
    setPicked(new Set(list.filter((r) => !r.duplicateOf && !r.repeatedInFile).map((r) => r.idx)));
    setStep("review");
  };

  useEffect(() => {
    if (!resumeId) return;
    let active = true;
    intranetFetch<{ import: FileImport; type: string; warnings: string[]; rows: ImportRow[] }>(`/api/payables/imports/${resumeId}`)
      .then((d) => {
        if (!active) return;
        setFileName(d.import.fileName);
        if (d.import.status === "revisar") load(d);
        else {
          setError(d.import.error || "Este archivo no está listo para importar.");
          setStep("pick");
        }
      })
      .catch((e: Error) => {
        if (!active) return;
        setError(e.message);
        setStep("pick");
      });
    return () => {
      active = false;
    };
  }, [resumeId]);

  const upload = async (file: File | undefined) => {
    if (!file) return;
    if (file.size > 14 * 1024 * 1024) {
      setError("El archivo debe pesar menos de 14 MB.");
      return;
    }
    setFileName(file.name);
    setError(null);
    setStep("reading");
    try {
      const res = await fetch(`${getApiBase()}/api/payables/imports?name=${encodeURIComponent(file.name)}`, {
        method: "POST",
        headers: { Authorization: `Bearer ${getStoredToken() || ""}` },
        body: file,
      });
      const data = (await res.json().catch(() => ({}))) as { ok?: boolean; id?: string; error?: string; type?: string; warnings?: string[]; rows?: ImportRow[] };
      if (data.id) setImportId(data.id);
      if (!res.ok || !data.ok) throw new Error(data.error || "No se pudo leer el archivo.");
      load(data);
    } catch (e) {
      setError((e as Error).message);
      setStep("pick");
    }
  };

  const retry = async () => {
    if (!importId) return;
    setError(null);
    setStep("reading");
    try {
      load(await intranetFetch(`/api/payables/imports/${importId}/read`, { method: "POST" }));
    } catch (e) {
      setError((e as Error).message);
      setStep("pick");
    }
  };

  const setRow = (idx: number, patch: Partial<ImportRow>) => setRows((list) => list.map((r) => (r.idx === idx ? { ...r, ...patch } : r)));
  const toggle = (idx: number) =>
    setPicked((set) => {
      const next = new Set(set);
      if (next.has(idx)) next.delete(idx);
      else next.add(idx);
      return next;
    });
  const chosen = rows.filter((r) => picked.has(r.idx));
  const total = chosen.reduce((a, r) => a + r.totalCop, 0);
  const missingCompany = chosen.filter((r) => !r.company).length;

  const confirm = async () => {
    if (!importId) return;
    setStep("saving");
    setError(null);
    try {
      const res = await intranetFetch<{ created: number; newPayees: number }>(`/api/payables/imports/${importId}/confirm`, {
        method: "POST",
        body: JSON.stringify({ rows: chosen.map((r) => ({ ...r, company: r.company || "general" })) }),
      });
      setResult(res);
      setStep("done");
    } catch (e) {
      setError((e as Error).message);
      setStep("review");
    }
  };

  const discard = async () => {
    if (!importId || !window.confirm("¿Guardar el archivo en el historial sin importar ninguna cuenta?")) return;
    await intranetFetch(`/api/payables/imports/${importId}/discard`, { method: "POST" }).catch(() => {});
    onDone();
  };

  return (
    <div className="fixed inset-0 z-[120] flex items-start sm:items-center justify-center p-3 bg-black/60 backdrop-blur-sm" role="dialog" aria-modal="true" aria-label="Importar desde un archivo">
      <div className={`w-full max-w-3xl max-h-[94vh] overflow-y-auto rounded-2xl border p-5 space-y-4 ${tone.isLight ? "bg-[#FBFAF6] border-[#1A2219]/10 text-[#1A2219]" : "bg-[#151D14] border-[#8D996E]/20 text-[#F5F2ED]"}`}>
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-lg font-semibold font-sans">Importar desde un archivo</p>
            <p className={`text-xs mt-0.5 ${tone.muted}`}>{fileName ? `${fileName}${docType ? ` · ${docType}` : ""}` : "Excel (.xlsx), CSV, PDF o foto de una factura. El archivo original queda guardado en «Archivos»."}</p>
          </div>
          <button type="button" onClick={step === "done" ? onDone : onClose} aria-label="Cerrar" className="p-1.5 rounded-lg hover:bg-[#8D996E]/15 cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>

        {step === "pick" && (
          <>
            <label className={`flex flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed p-8 text-center cursor-pointer hover:border-[#A45D41]/60 ${tone.isLight ? "border-[#1A2219]/15" : "border-[#8D996E]/25"}`}>
              <FileUp className="w-7 h-7 text-[#A45D41]" />
              <span className="text-sm font-semibold">Elegir archivo o tomar foto</span>
              <span className={`text-[11px] ${tone.muted}`}>Programación de pago, facturas, cuentas de cobro, extractos… hasta 14 MB</span>
              <input
                type="file"
                className="hidden"
                accept=".xlsx,.csv,application/pdf,image/*,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,text/csv"
                onChange={(e) => void upload(e.target.files?.[0])}
              />
            </label>
            <ErrorBox text={error} />
            {error && importId && (
              <button type="button" onClick={() => void retry()} className={primaryBtn}>
                <RotateCw className="w-3.5 h-3.5" /> Volver a leer el archivo
              </button>
            )}
          </>
        )}

        {(step === "reading" || step === "saving") && (
          <div className={`flex flex-col items-center gap-2 py-10 text-sm ${tone.muted}`}>
            <Loader2 className="w-6 h-6 animate-spin text-[#A45D41]" />
            {step === "reading" ? "Leyendo el archivo… puede tardar hasta un par de minutos si es un Excel grande." : "Creando las cuentas…"}
          </div>
        )}

        {step === "review" && (
          <>
            {warnings.length > 0 && (
              <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 space-y-1 text-xs">
                {warnings.map((w, i) => (
                  <p key={i} className="flex items-start gap-2">
                    <AlertTriangle className="w-3.5 h-3.5 mt-0.5 text-amber-500 shrink-0" /> {w}
                  </p>
                ))}
              </div>
            )}
            {rows.length === 0 ? (
              <div className={`rounded-2xl border p-6 text-center text-sm ${tone.surface} ${tone.muted}`}>No se encontraron cuentas por pagar en este archivo.</div>
            ) : (
              <>
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <button type="button" onClick={() => setPicked(new Set(rows.map((r) => r.idx)))} className={`px-2.5 py-1 rounded-lg border border-[#8D996E]/25 cursor-pointer ${tone.muted}`}>
                    Marcar todas
                  </button>
                  <button type="button" onClick={() => setPicked(new Set())} className={`px-2.5 py-1 rounded-lg border border-[#8D996E]/25 cursor-pointer ${tone.muted}`}>
                    Ninguna
                  </button>
                  <label className={`flex items-center gap-1.5 ${tone.muted}`}>
                    Empresa para las marcadas:
                    <select
                      value=""
                      onChange={(e) => {
                        const c = e.target.value as Company;
                        if (c) setRows((list) => list.map((r) => (picked.has(r.idx) ? { ...r, company: c } : r)));
                      }}
                      className={`rounded-md border px-1.5 py-1 text-xs ${tone.field}`}
                    >
                      <option value="">—</option>
                      {Object.entries(COMPANIES).map(([k, v]) => (
                        <option key={k} value={k}>
                          {v}
                        </option>
                      ))}
                    </select>
                  </label>
                  <span className="ml-auto font-semibold">
                    {chosen.length} de {rows.length} · {formatCop(total)}
                  </span>
                </div>
                <div className={`rounded-2xl border divide-y divide-[#8D996E]/12 ${tone.surface}`}>
                  {rows.map((r) => {
                    const on = picked.has(r.idx);
                    return (
                      <div key={r.idx} className={`px-3 py-2.5 flex gap-3 ${on ? "" : "opacity-55"}`}>
                        <input type="checkbox" checked={on} onChange={() => toggle(r.idx)} className="mt-1 shrink-0" aria-label={`Importar ${r.payeeName}`} />
                        <div className="min-w-0 flex-1 space-y-1">
                          <div className="flex flex-wrap items-baseline justify-between gap-x-3">
                            <p className="text-sm font-semibold">
                              {r.payeeName}
                              {r.newPayee && <span className="ml-1.5 text-[10px] px-1.5 py-0.5 rounded bg-[#8D996E]/20 text-[#8D996E] font-semibold">proveedor nuevo</span>}
                            </p>
                            <p className="text-sm font-semibold tabular-nums">{formatCop(r.totalCop)}</p>
                          </div>
                          <p className={`text-[11px] ${tone.muted}`}>
                            {[r.nit && `NIT ${r.nit}`, r.concept, r.invoiceRef && `Fact. ${r.invoiceRef}`, r.issueDate && `del ${fmtDate(r.issueDate)}`, `vence ${fmtDate(r.dueDate)}`, r.classification, r.ivaCop ? `IVA ${formatCop(r.ivaCop)}` : "", r.retentionCop ? `ret. ${formatCop(r.retentionCop)}` : ""]
                              .filter(Boolean)
                              .join(" · ")}
                          </p>
                          {r.duplicateOf && <p className="text-[11px] text-amber-500">Parece que ya está registrada: {r.duplicateOf.label}</p>}
                          {r.repeatedInFile && <p className="text-[11px] text-amber-500">Está repetida en el mismo archivo.</p>}
                          <div className="flex flex-wrap gap-2">
                            <select value={r.company} onChange={(e) => setRow(r.idx, { company: e.target.value as Company })} className={`rounded-md border px-1.5 py-1 text-xs ${tone.field} ${!r.company && on ? "!border-amber-500/60" : ""}`}>
                              <option value="">Empresa…</option>
                              {Object.entries(COMPANIES).map(([k, v]) => (
                                <option key={k} value={k}>
                                  {v}
                                </option>
                              ))}
                            </select>
                            <select value={r.status} onChange={(e) => setRow(r.idx, { status: e.target.value as ImportRow["status"] })} className={`rounded-md border px-1.5 py-1 text-xs ${tone.field}`}>
                              <option value="pendiente">Pendiente</option>
                              <option value="pagada">Ya pagada</option>
                            </select>
                            <input type="date" value={r.dueDate} onChange={(e) => e.target.value && setRow(r.idx, { dueDate: e.target.value })} className={`rounded-md border px-1.5 py-1 text-xs ${tone.field} ${f.date}`} aria-label="Vence" />
                            <input
                              inputMode="numeric"
                              value={String(r.totalCop)}
                              onChange={(e) => setRow(r.idx, { totalCop: toNum(e.target.value) })}
                              className={`w-28 rounded-md border px-1.5 py-1 text-xs tabular-nums ${tone.field}`}
                              aria-label="Total"
                            />
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
                {missingCompany > 0 && <p className="text-[11px] text-amber-500">{missingCompany} marcadas no tienen empresa: quedarán en «General».</p>}
                <p className={`text-[11px] ${tone.muted}`}>Revisa los datos: los leyó una IA y puede equivocarse. Después puedes editar cada cuenta como siempre.</p>
              </>
            )}
            <ErrorBox text={error} />
            <div className="flex flex-wrap justify-end gap-2">
              <button type="button" onClick={() => void discard()} className={`px-4 py-2 text-xs font-semibold cursor-pointer ${tone.muted}`}>
                Solo guardar el archivo
              </button>
              <button type="button" disabled={!chosen.length} onClick={() => void confirm()} className={primaryBtn}>
                Importar {chosen.length} {chosen.length === 1 ? "cuenta" : "cuentas"}
              </button>
            </div>
          </>
        )}

        {step === "done" && result && (
          <div className="py-6 text-center space-y-3">
            <CheckCircle2 className="w-8 h-8 text-emerald-500 mx-auto" />
            <p className="text-sm">
              Se importaron <b>{result.created}</b> {result.created === 1 ? "cuenta" : "cuentas"}
              {result.newPayees > 0 && ` y ${result.newPayees} ${result.newPayees === 1 ? "proveedor nuevo quedó" : "proveedores nuevos quedaron"} en el directorio`}.
            </p>
            <p className={`text-xs ${tone.muted}`}>El archivo original quedó guardado en la pestaña «Archivos».</p>
            <button type="button" onClick={onDone} className={primaryBtn}>
              Listo
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

const IMPORT_STATUS: Record<FileImport["status"], [string, string]> = {
  leyendo: ["Leyendo…", "bg-sky-500/15 text-sky-400"],
  revisar: ["Por revisar", "bg-amber-500/15 text-amber-500"],
  importado: ["Importado", "bg-emerald-500/15 text-emerald-500"],
  descartado: ["Solo guardado", "bg-[#8D996E]/15 text-[#8D996E]"],
  error: ["No se pudo leer", "bg-red-500/15 text-red-400"],
};

function FilesTab({ tone, onResume }: { tone: Tone; onResume: (id: string) => void }) {
  const [items, setItems] = useState<FileImport[] | null>(null);
  useEffect(() => {
    intranetFetch<{ imports: FileImport[] }>("/api/payables/imports")
      .then((d) => setItems(d.imports))
      .catch(() => setItems([]));
  }, []);
  if (!items) return <Loader2 className="w-4 h-4 animate-spin" />;
  return (
    <div className="space-y-4">
      <p className={`text-sm ${tone.muted}`}>Cada archivo del que se importaron datos, con su copia original, quién lo subió, quién confirmó y cuántas cuentas salieron de él.</p>
      {items.length === 0 ? (
        <div className={`rounded-2xl border p-8 text-center text-sm ${tone.surface} ${tone.muted}`}>Aún no se ha importado ningún archivo.</div>
      ) : (
        <div className={`rounded-2xl border divide-y divide-[#8D996E]/12 ${tone.surface}`}>
          {items.map((it) => {
            const [label, cls] = IMPORT_STATUS[it.status] || IMPORT_STATUS.error;
            const sheet = /sheet|csv/.test(it.mime);
            return (
              <div key={it.id} className="px-4 py-3 flex flex-wrap items-center gap-x-4 gap-y-2">
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold flex items-center gap-1.5">
                    {sheet ? <FileSpreadsheet className="w-4 h-4 text-[#8D996E] shrink-0" /> : <FileText className="w-4 h-4 text-[#8D996E] shrink-0" />}
                    <span className="truncate">{it.fileName}</span>
                    <span className={`text-[10px] px-1.5 py-0.5 rounded font-semibold shrink-0 ${cls}`}>{label}</span>
                  </p>
                  <p className={`text-[11px] ${tone.muted}`}>
                    {[
                      `Subido por ${it.createdByName || "—"} el ${fmtDateTime(it.createdAt)}`,
                      `${Math.max(1, Math.round(it.sizeBytes / 1024))} KB`,
                      it.docType,
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </p>
                  <p className={`text-[11px] ${tone.muted}`}>
                    {it.status === "importado"
                      ? `${it.rowsCreated} ${it.rowsCreated === 1 ? "cuenta importada" : "cuentas importadas"}${it.liveBills !== it.rowsCreated ? ` (${it.liveBills} vigentes)` : ""} · confirmó ${it.confirmedByName || "—"}${it.confirmedAt ? ` el ${fmtDateTime(it.confirmedAt)}` : ""}`
                      : it.status === "revisar"
                        ? `${it.rowsFound} cuentas encontradas, sin confirmar`
                        : it.status === "error"
                          ? it.error
                          : it.status === "descartado"
                            ? `Guardado sin importar datos${it.confirmedByName ? ` · ${it.confirmedByName}` : ""}`
                            : ""}
                    {it.note ? ` · ${it.note}` : ""}
                  </p>
                </div>
                <div className="flex items-center gap-1">
                  <button type="button" onClick={() => void downloadImportFile(it.id, it.fileName)} title="Descargar el archivo original" className={`p-2 rounded-lg hover:bg-[#8D996E]/12 cursor-pointer ${tone.muted}`}>
                    <Download className="w-4 h-4" />
                  </button>
                  {(it.status === "revisar" || it.status === "error") && (
                    <button type="button" onClick={() => onResume(it.id)} className="ml-1 px-3 py-1.5 rounded-lg bg-[#8D996E] text-[#151D14] text-xs font-semibold cursor-pointer">
                      {it.status === "revisar" ? "Revisar" : "Reintentar"}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

async function downloadProgram() {
  const res = await fetch(`${getApiBase()}/api/payables/export`, { headers: { Authorization: `Bearer ${getStoredToken() || ""}` } });
  if (!res.ok) {
    window.alert("No se pudo generar el Excel.");
    return;
  }
  const url = URL.createObjectURL(await res.blob());
  const a = document.createElement("a");
  a.href = url;
  a.download = `programacion-de-pago-${new Date().toISOString().slice(0, 10)}.xlsx`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}

/* ------------------------------------------------------------------ */
/* Documento soporte a no obligados a facturar                         */
/* ------------------------------------------------------------------ */

interface SupportDoc {
  id: string;
  kind: "ds" | "nota";
  number: string;
  refId: string | null;
  refNumber: string | null;
  payableId: string | null;
  issueDate: string;
  operationDate: string | null;
  sellerName: string;
  sellerIdType: string;
  sellerId: string;
  description: string;
  subtotalCop: number;
  ivaCop: number;
  retentionCop: number;
  totalCop: number;
  status: "emitido" | "anulado" | "ajustado";
  adjustType: "anulacion" | "correccion" | null;
  reason: string;
  dianStatus: string;
  createdAt: string;
  createdByName: string;
}

type DsSettings = Record<"buyer_name" | "buyer_nit" | "buyer_address" | "buyer_city" | "ds_prefix" | "ds_resolution" | "ds_resolution_date" | "ds_from" | "ds_to" | "ds_valid_until" | "na_prefix", string>;

interface SupportDocsData {
  settings: DsSettings;
  missing: string[];
  docs: SupportDoc[];
  today: string;
}

async function openSupportDoc(id: string) {
  const win = window.open("", "_blank");
  const res = await fetch(`${getApiBase()}/api/payables/support-docs/${id}/print`, { headers: { Authorization: `Bearer ${getStoredToken() || ""}` } });
  if (!res.ok) {
    win?.close();
    window.alert("No se pudo abrir el documento.");
    return;
  }
  let html = await res.text();
  // El servidor deja el lugar del QR de verificación; aquí se dibuja.
  const m = html.match(/<!--QR:([A-Z0-9]{4}-[A-Z0-9]{4}-[A-Z0-9]{4})-->/);
  if (m) html = html.replace(m[0], await qrSvg(m[1]).catch(() => ""));
  const url = URL.createObjectURL(new Blob([html], { type: "text/html" }));
  if (win) win.location.href = url;
  else window.location.href = url;
  setTimeout(() => URL.revokeObjectURL(url), 120000);
}

const DS_NOTE = "Queda numerado y guardado aquí. La transmisión electrónica a la DIAN todavía la hace el contador con su programa; cuando se conecte un proveedor tecnológico, saldrá validado solo.";

function IssueSupportDocModal({ tone, bill, today, onClose, onDone }: { tone: Tone; bill: Payable; today: string; onClose: () => void; onDone: () => void }) {
  const f = useField(tone);
  const [description, setDescription] = useState(bill.concept || "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const late = bill.issueDate && bill.issueDate !== today;
  const issue = async () => {
    setBusy(true);
    setError(null);
    try {
      const r = await intranetFetch<{ id: string; number: string }>("/api/payables/support-docs", { method: "POST", body: JSON.stringify({ payableId: bill.id, description }) });
      void openSupportDoc(r.id);
      onDone();
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  };
  return (
    <Modal title="Generar documento soporte" subtitle={`${bill.payeeName} no está obligado a facturar: este documento reemplaza la factura.`} onClose={onClose} tone={tone}>
      <label className="block">
        {f.label("Descripción del bien o servicio")}
        <input value={description} onChange={(e) => setDescription(e.target.value)} maxLength={300} className={f.cls} />
      </label>
      <p className="text-sm">
        Valor de la operación: <b>{formatCop(bill.amountCop)}</b>
        {bill.retentionCop ? <span className={tone.muted}> (con retenciones de {formatCop(bill.retentionCop)})</span> : null}
      </p>
      {late && (
        <div className="p-2.5 rounded-lg bg-amber-500/12 border border-amber-500/30 text-xs text-amber-600">
          La compra es del {fmtDate(bill.issueDate as string)} y el documento saldrá con fecha de hoy. La norma pide generarlo el mismo día de la operación: hazlo a tiempo en las próximas compras.
        </div>
      )}
      <p className={`text-[11px] ${tone.muted}`}>{DS_NOTE}</p>
      <ErrorBox text={error} />
      <div className="flex justify-end gap-2">
        <button type="button" onClick={onClose} className={`px-4 py-2 text-xs font-semibold cursor-pointer ${tone.muted}`}>
          Cancelar
        </button>
        <button type="button" disabled={busy || !description.trim()} onClick={() => void issue()} className={primaryBtn}>
          {busy && <Loader2 className="w-3.5 h-3.5 animate-spin" />} Generar
        </button>
      </div>
    </Modal>
  );
}

function AdjustModal({ tone, doc, onClose, onDone }: { tone: Tone; doc: SupportDoc; onClose: () => void; onDone: () => void }) {
  const f = useField(tone);
  const [type, setType] = useState<"anulacion" | "correccion">("correccion");
  const [reason, setReason] = useState("");
  const [subtotal, setSubtotal] = useState(String(doc.subtotalCop));
  const [retention, setRetention] = useState(String(doc.retentionCop || 0));
  const [description, setDescription] = useState(doc.description);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const num = (v: string) => Number(v.replace(/[^\d]/g, "")) || 0;
  const save = async () => {
    setBusy(true);
    setError(null);
    try {
      const r = await intranetFetch<{ id: string }>(`/api/payables/support-docs/${doc.id}/adjust`, {
        method: "POST",
        body: JSON.stringify(type === "anulacion" ? { type, reason } : { type, reason, subtotalCop: num(subtotal), retentionCop: num(retention), description }),
      });
      void openSupportDoc(r.id);
      onDone();
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  };
  return (
    <Modal title={`Nota de ajuste a ${doc.number}`} subtitle="Un documento soporte emitido no se edita ni se borra: se corrige o se anula con una nota numerada." onClose={onClose} tone={tone}>
      <div className="flex gap-2">
        {(["correccion", "anulacion"] as const).map((t) => (
          <button key={t} type="button" onClick={() => setType(t)} className={`flex-1 px-3 py-2 rounded-lg border text-xs font-semibold cursor-pointer ${type === t ? "border-[#A45D41] text-[#A45D41]" : `border-[#8D996E]/25 ${tone.muted}`}`}>
            {t === "correccion" ? "Corregir el valor o la descripción" : "Anular el documento"}
          </button>
        ))}
      </div>
      {type === "correccion" && (
        <div className="grid grid-cols-2 gap-3">
          <label className="block col-span-2">
            {f.label("Descripción")}
            <input value={description} onChange={(e) => setDescription(e.target.value)} className={f.cls} />
          </label>
          <label className="block">
            {f.label("Valor correcto (subtotal)")}
            <input value={subtotal} onChange={(e) => setSubtotal(e.target.value)} inputMode="numeric" className={f.cls} />
          </label>
          <label className="block">
            {f.label("Retenciones")}
            <input value={retention} onChange={(e) => setRetention(e.target.value)} inputMode="numeric" className={f.cls} />
          </label>
          <p className="col-span-2 text-sm">
            Total corregido: <b>{formatCop(num(subtotal) + (doc.ivaCop || 0) - num(retention))}</b> <span className={tone.muted}>(antes {formatCop(doc.totalCop)})</span>
          </p>
        </div>
      )}
      <label className="block">
        {f.label("Motivo *")}
        <input value={reason} onChange={(e) => setReason(e.target.value)} maxLength={300} placeholder={type === "anulacion" ? "Ej: la compra no se realizó" : "Ej: el valor real fue menor"} className={f.cls} />
      </label>
      <ErrorBox text={error} />
      <div className="flex justify-end gap-2">
        <button type="button" onClick={onClose} className={`px-4 py-2 text-xs font-semibold cursor-pointer ${tone.muted}`}>
          Cancelar
        </button>
        <button type="button" disabled={busy || !reason.trim()} onClick={() => void save()} className={primaryBtn}>
          {busy && <Loader2 className="w-3.5 h-3.5 animate-spin" />} Generar nota
        </button>
      </div>
    </Modal>
  );
}

const DS_FIELDS: Array<{ k: keyof DsSettings; label: string; placeholder?: string; span?: boolean; type?: string }> = [
  { k: "buyer_name", label: "Razón social de quien compra *", span: true },
  { k: "buyer_nit", label: "NIT de quien compra *", placeholder: "900123456-7" },
  { k: "buyer_city", label: "Ciudad", placeholder: "Medellín" },
  { k: "buyer_address", label: "Dirección", span: true },
  { k: "ds_prefix", label: "Prefijo autorizado *", placeholder: "DS" },
  { k: "ds_resolution", label: "N.º de resolución de numeración" },
  { k: "ds_resolution_date", label: "Fecha de la resolución", type: "date" },
  { k: "ds_valid_until", label: "Vigente hasta", type: "date" },
  { k: "ds_from", label: "Rango desde", placeholder: "1" },
  { k: "ds_to", label: "Rango hasta", placeholder: "1000" },
  { k: "na_prefix", label: "Prefijo de las notas de ajuste", placeholder: "NA" },
];

function SupportDocsTab({ tone }: { tone: Tone }) {
  const f = useField(tone);
  const [data, setData] = useState<SupportDocsData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [tick, setTick] = useState(0);
  const [config, setConfig] = useState<DsSettings | null>(null);
  const [saving, setSaving] = useState(false);
  const [adjusting, setAdjusting] = useState<SupportDoc | null>(null);
  useEffect(() => {
    let active = true;
    intranetFetch<SupportDocsData>("/api/payables/support-docs")
      .then((d) => {
        if (!active) return;
        setData(d);
        if (d.missing.length) setConfig(d.settings);
      })
      .catch((e: Error) => active && setError(e.message));
    return () => {
      active = false;
    };
  }, [tick]);
  const saveConfig = async () => {
    if (!config) return;
    setSaving(true);
    setError(null);
    try {
      await intranetFetch("/api/payables/support-docs/settings", { method: "PUT", body: JSON.stringify(config) });
      setConfig(null);
      setTick((t) => t + 1);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setSaving(false);
    }
  };
  if (!data) return error ? <ErrorBox text={error} /> : <Loader2 className="w-4 h-4 animate-spin" />;
  const s = data.settings;
  return (
    <div className="space-y-4">
      <div className={`rounded-2xl border p-4 space-y-3 ${tone.surface}`}>
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-sm font-semibold font-sans">Numeración y datos de quien compra</p>
            <p className={`text-xs ${tone.muted}`}>
              {data.missing.length
                ? `Falta: ${data.missing.join(", ")}. Pídele al contador la resolución de numeración del documento soporte.`
                : `${s.buyer_name} · NIT ${s.buyer_nit} · prefijo ${s.ds_prefix}${s.ds_resolution ? ` · resolución ${s.ds_resolution}` : " · sin resolución registrada"}${s.ds_valid_until ? ` · vigente hasta ${fmtDate(s.ds_valid_until)}` : ""}`}
            </p>
          </div>
          {!config && (
            <button type="button" onClick={() => setConfig(data.settings)} className={`shrink-0 px-3 py-1.5 rounded-lg border border-[#8D996E]/25 text-xs cursor-pointer ${tone.muted}`}>
              Editar
            </button>
          )}
        </div>
        {config && (
          <>
            <div className="grid grid-cols-2 gap-3">
              {DS_FIELDS.map(({ k, label, placeholder, span, type }) => (
                <label key={k} className={`block ${span ? "col-span-2" : ""}`}>
                  {f.label(label)}
                  <input type={type || "text"} value={config[k]} placeholder={placeholder} onChange={(e) => setConfig({ ...config, [k]: e.target.value })} className={`${f.cls} ${type === "date" ? f.date : ""}`} />
                </label>
              ))}
            </div>
            <div className="flex justify-end gap-2">
              {!data.missing.length && (
                <button type="button" onClick={() => setConfig(null)} className={`px-4 py-2 text-xs font-semibold cursor-pointer ${tone.muted}`}>
                  Cancelar
                </button>
              )}
              <button type="button" disabled={saving} onClick={() => void saveConfig()} className={primaryBtn}>
                {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />} Guardar
              </button>
            </div>
          </>
        )}
      </div>
      <ErrorBox text={error} />
      <p className={`text-[11px] ${tone.muted}`}>
        Se genera desde la cuenta por pagar de un proveedor marcado como «No está obligado a facturar», el mismo día de la compra. {DS_NOTE}
      </p>
      {data.docs.length === 0 ? (
        <div className={`rounded-2xl border p-8 text-center text-sm ${tone.surface} ${tone.muted}`}>Todavía no hay documentos soporte.</div>
      ) : (
        <div className={`rounded-2xl border divide-y divide-[#8D996E]/12 ${tone.surface}`}>
          {data.docs.map((d) => (
            <div key={d.id} className="px-4 py-3 flex flex-wrap items-center gap-x-4 gap-y-2">
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold flex items-center gap-1.5 flex-wrap">
                  {d.number}
                  <span className={`font-normal ${tone.muted}`}>· {d.sellerName}</span>
                  {d.kind === "nota" && <span className="text-[10px] px-1.5 py-0.5 rounded bg-[#8D996E]/20 font-semibold">{d.adjustType === "anulacion" ? "anula" : "corrige"} {d.refNumber}</span>}
                  {d.status === "anulado" && <span className="text-[10px] px-1.5 py-0.5 rounded bg-red-500/15 text-red-400 font-semibold">anulado</span>}
                  {d.status === "ajustado" && <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-500 font-semibold">ajustado</span>}
                </p>
                <p className={`text-[11px] ${tone.muted}`}>
                  {[fmtDate(d.issueDate), d.operationDate && d.operationDate !== d.issueDate && `compra del ${fmtDate(d.operationDate)}`, `${d.sellerIdType} ${d.sellerId}`, d.description, d.reason && `motivo: ${d.reason}`, d.createdByName, d.dianStatus === "sin_transmitir" && "sin transmitir a la DIAN"].filter(Boolean).join(" · ")}
                </p>
              </div>
              <p className="text-sm font-semibold tabular-nums">{formatCop(d.totalCop)}</p>
              <div className="flex items-center gap-1">
                <button type="button" onClick={() => void openSupportDoc(d.id)} title="Ver o imprimir" className={`p-2 rounded-lg hover:bg-[#8D996E]/12 cursor-pointer ${tone.muted}`}>
                  <FileText className="w-4 h-4" />
                </button>
                {d.kind === "ds" && d.status !== "anulado" && (
                  <button type="button" onClick={() => setAdjusting(d)} className={`px-3 py-1.5 rounded-lg border border-[#8D996E]/25 text-xs cursor-pointer ${tone.muted}`}>
                    Nota de ajuste
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
      {adjusting && (
        <AdjustModal
          tone={tone}
          doc={adjusting}
          onClose={() => setAdjusting(null)}
          onDone={() => {
            setAdjusting(null);
            setTick((t) => t + 1);
          }}
        />
      )}
    </div>
  );
}

export default function PayablesSection({ isLight }: { isLight: boolean }) {
  const tone: Tone = {
    isLight,
    surface: isLight ? "bg-white border-[#1A2219]/10 text-[#1A2219]" : "bg-[#1B251A] border-[#8D996E]/15 text-[#F5F2ED]",
    muted: isLight ? "text-[#1A2219]/60" : "text-[#F5F2ED]/55",
    field: isLight ? "bg-white border-[#1A2219]/15 text-[#1A2219]" : "bg-[#0F150E] border-[#8D996E]/20 text-[#F5F2ED]",
  };
  const [tab, setTab] = useState<"abiertas" | "pagadas" | "servicios" | "proveedores" | "soporte" | "archivos">("abiertas");
  const [issuing, setIssuing] = useState<Payable | null>(null);
  const [importing, setImporting] = useState<{ resume: string | null } | null>(null);
  const [filesTick, setFilesTick] = useState(0);
  const [area, setArea] = useState<Company | "todas">("todas");
  const [allHistory, setAllHistory] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [data, setData] = useState<PayablesData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [tick, setTick] = useState(0);
  const [editing, setEditing] = useState<Payable | "new" | null>(null);
  const [paying, setPaying] = useState<Payable | null>(null);
  const [draft, setDraft] = useState<EinvoiceDraft | null>(null);
  const [reading, setReading] = useState(false);
  const readEinvoice = async (file: File) => {
    setReading(true);
    setError(null);
    try {
      const res = await fetch(`${getApiBase()}/api/payables/einvoice?name=${encodeURIComponent(file.name)}`, { method: "POST", headers: { Authorization: `Bearer ${getStoredToken() || ""}` }, body: file });
      const d = (await res.json().catch(() => ({}))) as EinvoiceDraft & { ok?: boolean; error?: string };
      if (!res.ok || !d.ok) throw new Error(d.error || "No se pudo leer la factura.");
      if (d.duplicate) {
        window.alert(`Esa factura ya está registrada: ${d.duplicate.label}.`);
        return;
      }
      setDraft(d);
      setEditing("new");
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setReading(false);
    }
  };

  useEffect(() => {
    if (tab === "servicios" || tab === "proveedores" || tab === "soporte" || tab === "archivos") return;
    let active = true;
    intranetFetch<PayablesData>(`/api/payables?status=${tab}${tab === "pagadas" && allHistory ? "&desde=todo" : ""}`)
      .then((d) => {
        if (!active) return;
        setData(d);
        setError(null);
      })
      .catch((e: Error) => active && setError(e.message));
    return () => {
      active = false;
    };
  }, [tab, tick, allHistory]);

  const refresh = () => {
    setEditing(null);
    setPaying(null);
    setTick((t) => t + 1);
  };

  const rows = useMemo(() => {
    const list = data?.payables || [];
    return area === "todas" ? list : list.filter((p) => p.company === area);
  }, [data, area]);
  const companiesPresent = useMemo(() => {
    const set = new Set((data?.payables || []).map((p) => p.company));
    return (Object.keys(COMPANIES) as Company[]).filter((c) => set.has(c) || c === area);
  }, [data, area]);
  const areaTotal = rows.reduce((a, p) => a + p.balanceCop, 0);

  const voidBill = async (p: Payable) => {
    if (!window.confirm(`¿Anular la cuenta de ${p.payeeName} por ${formatCop(p.amountCop)}? Úsalo si se registró por error o no se va a pagar.`)) return;
    await intranetFetch(`/api/payables/${p.id}`, { method: "PATCH", body: JSON.stringify({ status: "anulada" }) }).catch((e: Error) => window.alert(e.message));
    refresh();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl sm:text-4xl">Cuentas por pagar</h1>
          <p className={`text-sm mt-1 ${tone.muted}`}>La programación de pago de todas las empresas: proveedores, pagos fijos y otros gastos. Te avisa 3 días antes de cada vencimiento.</p>
        </div>
        <div className="flex flex-wrap gap-2 self-start sm:self-auto shrink-0">
          <button
            type="button"
            disabled={exporting}
            onClick={() => {
              setExporting(true);
              void downloadProgram().finally(() => setExporting(false));
            }}
            title="Excel con el formato de la Programación de pago"
            className={`inline-flex items-center gap-2 px-3 py-2.5 rounded-xl border border-[#8D996E]/30 text-xs font-semibold cursor-pointer disabled:opacity-50 ${tone.muted}`}
          >
            {exporting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />} Excel
          </button>
          <button
            type="button"
            onClick={() => setImporting({ resume: null })}
            title="Importar cuentas desde un Excel, CSV, PDF o foto"
            className={`inline-flex items-center gap-2 px-3 py-2.5 rounded-xl border border-[#8D996E]/30 text-xs font-semibold cursor-pointer ${tone.muted}`}
          >
            <FileUp className="w-4 h-4" /> Importar
          </button>
          {(tab === "abiertas" || tab === "pagadas") && (
            <label title="Sube el ZIP o el XML de la factura electrónica que llegó al correo: se llenan los datos y se guarda el CUFE" className={`inline-flex items-center gap-2 px-3 py-2.5 rounded-xl border border-[#8D996E]/30 text-xs font-semibold cursor-pointer ${tone.muted}`}>
              {reading ? <Loader2 className="w-4 h-4 animate-spin" /> : <FileCheck2 className="w-4 h-4" />} Factura electrónica
              <input type="file" accept=".zip,.xml,application/zip,application/xml,text/xml" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) void readEinvoice(f); }} />
            </label>
          )}
          {(tab === "abiertas" || tab === "pagadas") && (
            <button type="button" onClick={() => { setDraft(null); setEditing("new"); }} className={`${primaryBtn} py-2.5 whitespace-nowrap`}>
              <Plus className="w-4 h-4" /> Registrar factura
            </button>
          )}
        </div>
      </div>

      {data && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          {[
            { label: "Vencido", value: data.summary.overdue, hint: `${data.summary.overdueCount} cuentas`, alert: data.summary.overdue > 0 },
            { label: "Vence en 7 días", value: data.summary.week, hint: `${data.summary.weekCount} cuentas` },
            { label: "Total por pagar", value: data.summary.totalOpen },
            { label: "Pagado este mes", value: data.summary.paidThisMonth },
          ].map((k) => (
            <div key={k.label} className={`rounded-2xl border p-4 ${tone.surface} ${k.alert ? "!border-red-500/40" : ""}`}>
              <p className={`text-[11px] uppercase tracking-wider ${k.alert ? "text-red-400" : tone.muted}`}>{k.label}</p>
              <p className="text-xl font-semibold mt-1 tabular-nums">{formatCop(k.value)}</p>
              {k.hint && <p className={`text-[11px] ${tone.muted}`}>{k.hint}</p>}
            </div>
          ))}
        </div>
      )}

      <div className="flex gap-1 overflow-x-auto border-b border-[#8D996E]/20">
        {[
          { id: "abiertas" as const, label: "Por pagar" },
          { id: "pagadas" as const, label: "Pagadas" },
          { id: "servicios" as const, label: "Pagos fijos" },
          { id: "proveedores" as const, label: "Proveedores" },
          { id: "soporte" as const, label: "Doc. soporte" },
          { id: "archivos" as const, label: "Archivos" },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`px-3.5 py-2 text-sm font-semibold whitespace-nowrap border-b-2 -mb-px cursor-pointer ${tab === t.id ? "border-[#A45D41] text-[#A45D41]" : `border-transparent ${tone.muted}`}`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === "servicios" ? (
        <ServicesTab tone={tone} payees={data?.payees || []} />
      ) : tab === "proveedores" ? (
        <PayeesTab tone={tone} />
      ) : tab === "soporte" ? (
        <SupportDocsTab tone={tone} />
      ) : tab === "archivos" ? (
        <FilesTab key={filesTick} tone={tone} onResume={(id) => setImporting({ resume: id })} />
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-2">
            {(["todas", ...companiesPresent] as const).map((a) => (
              <button
                key={a}
                type="button"
                onClick={() => setArea(a)}
                className={`px-3 py-1.5 rounded-full text-xs font-semibold border cursor-pointer ${area === a ? "bg-[#8D996E] border-[#8D996E] text-[#151D14]" : `border-[#8D996E]/25 ${tone.muted}`}`}
              >
                {a === "todas" ? "Todas" : COMPANIES[a]}
              </button>
            ))}
            {tab === "abiertas" && area !== "todas" && <span className={`text-xs ml-auto ${tone.muted}`}>Saldo {formatCop(areaTotal)}</span>}
            {tab === "pagadas" && (
              <label className={`flex items-center gap-1.5 text-xs ml-auto cursor-pointer ${tone.muted}`}>
                <input type="checkbox" checked={allHistory} onChange={(e) => setAllHistory(e.target.checked)} /> Todo el historial
              </label>
            )}
          </div>

          {error && <ErrorBox text={error} />}
          {!data ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : rows.length === 0 ? (
            <div className={`rounded-2xl border p-8 text-center text-sm ${tone.surface} ${tone.muted}`}>
              {tab === "abiertas" ? (
                <span className="inline-flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-500" /> No hay cuentas pendientes.
                </span>
              ) : (
                allHistory ? "No hay cuentas pagadas." : "No hay pagos en los últimos 4 meses."
              )}
            </div>
          ) : (
            <div className={`rounded-2xl border divide-y divide-[#8D996E]/12 ${tone.surface}`}>
              {rows.map((p) => {
                const due = dueLabel(data.today, p);
                return (
                  <div key={p.id} className="px-4 py-3 flex flex-wrap items-center gap-x-4 gap-y-2">
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-semibold flex items-center gap-1.5 flex-wrap">
                        {due.cls.includes("red") && <AlertTriangle className="w-3.5 h-3.5 text-red-400" />}
                        {p.payeeName}
                        {p.source === "servicio" && <Repeat className={`w-3 h-3 ${tone.muted}`} aria-label="Servicio mensual" />}
                        {p.estimated && <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-500 font-semibold">estimado</span>}
                      </p>
                      <p className={`text-[11px] ${tone.muted}`}>
                        {[p.concept, COMPANIES[p.company], p.classification, p.invoiceRef && `Fact. ${p.invoiceRef}`, p.nit && `NIT ${p.nit}`, p.source === "compra" && "desde compras de mercado"].filter(Boolean).join(" · ")}
                      </p>
                      <p className={`text-[11px] ${due.cls}`}>{p.status === "pagada" && p.lastPaidAt ? `Pagada el ${fmtDate(p.lastPaidAt)}` : due.text}</p>
                      {p.radian && <RadianChip p={p} tone={tone} onDone={() => setTick((t) => t + 1)} />}
                    </div>
                    <div className="text-right">
                      <p className="text-sm font-semibold tabular-nums">{formatCop(p.status === "pendiente" ? p.balanceCop : p.amountCop)}</p>
                      {p.paidCop > 0 && p.status === "pendiente" && <p className={`text-[11px] ${tone.muted}`}>abonado {formatCop(p.paidCop)} de {formatCop(p.amountCop)}</p>}
                    </div>
                    <div className="flex items-center gap-1">
                      {p.payeeInvoicing === "no_obligado" &&
                        (p.dsId ? (
                          <button type="button" onClick={() => void openSupportDoc(p.dsId as string)} title="Documento soporte" className={`px-2 py-1 rounded-lg border border-[#8D996E]/40 text-[11px] font-semibold text-[#8D996E] cursor-pointer`}>
                            {p.dsNumber}
                          </button>
                        ) : (
                          <button type="button" onClick={() => setIssuing(p)} title="No está obligado a facturar: genera su documento soporte" className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border border-amber-500/40 text-[11px] font-semibold text-amber-500 cursor-pointer">
                            <FileCheck2 className="w-3.5 h-3.5" /> Doc. soporte
                          </button>
                        ))}
                      {p.importId && (
                        <button type="button" onClick={() => void downloadImportFile(p.importId as string, p.importName || "archivo")} title={`Importada de «${p.importName || "archivo"}»: descargar el original`} className={`p-2 rounded-lg hover:bg-[#8D996E]/12 cursor-pointer ${tone.muted}`}>
                          <History className="w-4 h-4" />
                        </button>
                      )}
                      {p.hasFile && (
                        <button type="button" onClick={() => void openBillFile(p.id)} title="Ver factura" className={`p-2 rounded-lg hover:bg-[#8D996E]/12 cursor-pointer ${tone.muted}`}>
                          <FileText className="w-4 h-4" />
                        </button>
                      )}
                      {p.status === "pendiente" && (
                        <>
                          <button type="button" onClick={() => setEditing(p)} title="Editar" className={`p-2 rounded-lg hover:bg-[#8D996E]/12 cursor-pointer ${tone.muted}`}>
                            {p.hasFile ? <Pencil className="w-4 h-4" /> : <Paperclip className="w-4 h-4" />}
                          </button>
                          <button type="button" onClick={() => void voidBill(p)} title="Anular" className={`p-2 rounded-lg hover:bg-[#8D996E]/12 cursor-pointer ${tone.muted}`}>
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </>
                      )}
                      <button
                        type="button"
                        onClick={() => setPaying(p)}
                        className={p.status === "pendiente" ? "ml-1 px-3 py-1.5 rounded-lg bg-[#8D996E] text-[#151D14] text-xs font-semibold cursor-pointer" : `ml-1 px-3 py-1.5 rounded-lg border border-[#8D996E]/25 text-xs cursor-pointer ${tone.muted}`}
                      >
                        {p.status === "pendiente" ? "Pagar" : "Ver pagos"}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </>
      )}

      {editing && data && (
        <BillForm tone={tone} bill={editing === "new" ? null : editing} draft={editing === "new" ? draft : null} suppliers={data.suppliers} payees={data.payees || []} today={data.today} onClose={() => { setEditing(null); setDraft(null); }} onSaved={() => { setDraft(null); refresh(); }} />
      )}
      {importing && (
        <ImportModal
          tone={tone}
          resumeId={importing.resume}
          onClose={() => {
            setImporting(null);
            setFilesTick((t) => t + 1);
          }}
          onDone={() => {
            setImporting(null);
            setFilesTick((t) => t + 1);
            refresh();
          }}
        />
      )}
      {issuing && data && (
        <IssueSupportDocModal
          tone={tone}
          bill={issuing}
          today={data.today}
          onClose={() => setIssuing(null)}
          onDone={() => {
            setIssuing(null);
            refresh();
          }}
        />
      )}
      {paying && data && <PayForm tone={tone} bill={paying} today={data.today} onClose={() => setPaying(null)} onSaved={refresh} />}
    </div>
  );
}
