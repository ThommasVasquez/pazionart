"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AlertTriangle, CheckCircle2, FileCheck2, FileText, Loader2, Paperclip, Pencil, Plus, Repeat, Trash2, X, Zap } from "lucide-react";
import { formatCop, getApiBase, getStoredToken, intranetFetch } from "@/lib/intranet";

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
}

interface PayablesData {
  today: string;
  summary: { overdue: number; overdueCount: number; week: number; weekCount: number; totalOpen: number; paidThisMonth: number };
  payables: Payable[];
  suppliers: Array<{ id: string; name: string; category: string }>;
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
const KINDS: Record<Kind, string> = { proveedor: "Proveedor", servicio: "Servicio público", otro: "Otro gasto" };
const UTILITY_TYPES: Record<string, string> = {
  energia: "Energía",
  agua: "Agua y alcantarillado",
  gas: "Gas",
  internet: "Internet",
  telefonia: "Telefonía",
  tv: "Televisión",
  aseo: "Aseo",
  administracion: "Administración",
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
const AREA_FILTERS = [
  { id: "todas", label: "Todas" },
  { id: "restaurante", label: "Restaurante" },
  { id: "chalets", label: "Chalets" },
  { id: "tienda", label: "Tienda" },
  { id: "general", label: "General" },
] as const;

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

function BillForm({
  tone,
  bill,
  suppliers,
  today,
  onClose,
  onSaved,
}: {
  tone: Tone;
  bill: Payable | null;
  suppliers: PayablesData["suppliers"];
  today: string;
  onClose: () => void;
  onSaved: () => void;
}) {
  const f = useField(tone);
  const [kind, setKind] = useState<Kind>(bill?.kind || "proveedor");
  const [location, setLocation] = useState<Location>(bill?.location || "restaurante");
  const [payeeName, setPayeeName] = useState(bill?.payeeName || "");
  const [concept, setConcept] = useState(bill?.concept || "");
  const [invoiceRef, setInvoiceRef] = useState(bill?.invoiceRef || "");
  const [issueDate, setIssueDate] = useState(bill?.issueDate || today);
  const [dueDate, setDueDate] = useState(bill?.dueDate || "");
  const [amount, setAmount] = useState(bill ? String(bill.amountCop) : "");
  const [notes, setNotes] = useState(bill?.notes || "");
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const save = async () => {
    setBusy(true);
    setError(null);
    try {
      const supplier = suppliers.find((s) => s.name.toLowerCase() === payeeName.trim().toLowerCase());
      const body = JSON.stringify({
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
    <Modal title={bill ? "Editar cuenta" : "Registrar factura o cuenta"} subtitle={bill?.estimated ? "Valor estimado del mes: pon el valor real cuando llegue el recibo." : undefined} onClose={onClose} tone={tone}>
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
          {f.label("Sede")}
          <select value={location} onChange={(e) => setLocation(e.target.value as Location)} className={f.cls}>
            {Object.entries(LOCATIONS).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
        </label>
      </div>
      <label className="block">
        {f.label(kind === "proveedor" ? "Proveedor" : "A quién se le paga")}
        <input list="cxp-suppliers" value={payeeName} onChange={(e) => setPayeeName(e.target.value)} className={f.cls} placeholder={kind === "servicio" ? "Ej: CHEC, Claro, Efigas" : "Nombre"} />
        <datalist id="cxp-suppliers">
          {suppliers.map((s) => (
            <option key={s.id} value={s.name} />
          ))}
        </datalist>
      </label>
      <label className="block">
        {f.label("Concepto")}
        <input value={concept} onChange={(e) => setConcept(e.target.value)} className={f.cls} placeholder="Ej: Carnes semana 51" />
      </label>
      <div className="grid grid-cols-2 gap-3">
        <label className="block">
          {f.label("Valor (COP)")}
          <input inputMode="numeric" value={amount} onChange={(e) => setAmount(e.target.value)} className={f.cls} placeholder="Ej: 850000" />
        </label>
        <label className="block">
          {f.label("N.º de factura")}
          <input value={invoiceRef} onChange={(e) => setInvoiceRef(e.target.value)} className={f.cls} placeholder="Opcional" />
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
        {f.label(bill?.hasFile ? `Factura adjunta: ${bill.fileName || "archivo"} (sube otra para reemplazarla)` : "Foto o PDF de la factura (opcional)")}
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

function ServiceForm({ tone, service, onClose, onSaved }: { tone: Tone; service: UtilityService | null; onClose: () => void; onSaved: () => void }) {
  const f = useField(tone);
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
      const body = JSON.stringify({
        type,
        location,
        provider,
        accountNumber,
        dueDay: Number(dueDay),
        estimatedCop: Number(estimated.replace(/\D/g, "")) || 0,
        autopay,
        active,
        name: `${UTILITY_TYPES[type]} · ${LOCATIONS[location]}`,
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
    <Modal title={service ? "Editar servicio" : "Nuevo servicio público"} subtitle="Cada mes se crea sola la cuenta por pagar con este día de vencimiento." onClose={onClose} tone={tone}>
      <div className="grid grid-cols-2 gap-3">
        <label className="block">
          {f.label("Servicio")}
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
          {f.label("Empresa")}
          <input value={provider} onChange={(e) => setProvider(e.target.value)} className={f.cls} placeholder="Ej: CHEC, Claro" />
        </label>
        <label className="block">
          {f.label("N.º de cuenta o contrato")}
          <input value={accountNumber} onChange={(e) => setAccountNumber(e.target.value)} className={f.cls} />
        </label>
        <label className="block">
          {f.label("Día de vencimiento (1–31)")}
          <input inputMode="numeric" value={dueDay} onChange={(e) => setDueDay(e.target.value)} className={f.cls} />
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

function ServicesTab({ tone }: { tone: Tone }) {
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
          Registra una vez cada servicio (energía, agua, gas, internet…) por sede. Cada mes aparece solo en las cuentas por pagar, con el último valor pagado.
          {monthly > 0 && <span className="block mt-1">Total aproximado al mes: {formatCop(monthly)}</span>}
        </p>
        <button type="button" onClick={() => setEditing("new")} className={primaryBtn}>
          <Plus className="w-4 h-4" /> Nuevo servicio
        </button>
      </div>
      {services.length === 0 ? (
        <div className={`rounded-2xl border p-8 text-center text-sm ${tone.surface} ${tone.muted}`}>Aún no hay servicios registrados.</div>
      ) : (
        <div className={`rounded-2xl border divide-y divide-[#8D996E]/12 ${tone.surface}`}>
          {services.map((s) => (
            <button key={s.id} type="button" onClick={() => setEditing(s)} className={`w-full text-left px-4 py-3 flex items-center justify-between gap-3 cursor-pointer hover:bg-[#8D996E]/8 ${s.active ? "" : "opacity-50"}`}>
              <span className="min-w-0">
                <span className="text-sm font-semibold flex items-center gap-1.5">
                  <Zap className="w-3.5 h-3.5 text-[#8D996E]" /> {s.typeLabel} · {s.locationLabel}
                </span>
                <span className={`block text-[11px] ${tone.muted}`}>
                  {[s.provider, s.accountNumber && `cuenta ${s.accountNumber}`, `vence el día ${s.dueDay}`, s.autopay && "débito automático", !s.active && "inactivo"].filter(Boolean).join(" · ")}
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

export default function PayablesSection({ isLight }: { isLight: boolean }) {
  const tone: Tone = {
    isLight,
    surface: isLight ? "bg-white border-[#1A2219]/10 text-[#1A2219]" : "bg-[#1B251A] border-[#8D996E]/15 text-[#F5F2ED]",
    muted: isLight ? "text-[#1A2219]/60" : "text-[#F5F2ED]/55",
    field: isLight ? "bg-white border-[#1A2219]/15 text-[#1A2219]" : "bg-[#0F150E] border-[#8D996E]/20 text-[#F5F2ED]",
  };
  const [tab, setTab] = useState<"abiertas" | "pagadas" | "servicios">("abiertas");
  const [area, setArea] = useState<(typeof AREA_FILTERS)[number]["id"]>("todas");
  const [data, setData] = useState<PayablesData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [tick, setTick] = useState(0);
  const [editing, setEditing] = useState<Payable | "new" | null>(null);
  const [paying, setPaying] = useState<Payable | null>(null);

  useEffect(() => {
    if (tab === "servicios") return;
    let active = true;
    intranetFetch<PayablesData>(`/api/payables?status=${tab}`)
      .then((d) => {
        if (!active) return;
        setData(d);
        setError(null);
      })
      .catch((e: Error) => active && setError(e.message));
    return () => {
      active = false;
    };
  }, [tab, tick]);

  const refresh = () => {
    setEditing(null);
    setPaying(null);
    setTick((t) => t + 1);
  };

  const rows = useMemo(() => {
    const list = data?.payables || [];
    const filtered = area === "todas" ? list : list.filter((p) => p.area === area);
    return tab === "pagadas" ? [...filtered].reverse() : filtered;
  }, [data, area, tab]);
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
          <p className={`text-sm mt-1 ${tone.muted}`}>Proveedores, servicios públicos y otros gastos del restaurante, los chalets y la tienda. Te avisa 3 días antes de cada vencimiento.</p>
        </div>
        {tab !== "servicios" && (
          <button type="button" onClick={() => setEditing("new")} className={`${primaryBtn} self-start sm:self-auto py-2.5 whitespace-nowrap shrink-0`}>
            <Plus className="w-4 h-4" /> Registrar factura
          </button>
        )}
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
          { id: "servicios" as const, label: "Servicios públicos" },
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
        <ServicesTab tone={tone} />
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-2">
            {AREA_FILTERS.map((a) => (
              <button
                key={a.id}
                type="button"
                onClick={() => setArea(a.id)}
                className={`px-3 py-1.5 rounded-full text-xs font-semibold border cursor-pointer ${area === a.id ? "bg-[#8D996E] border-[#8D996E] text-[#151D14]" : `border-[#8D996E]/25 ${tone.muted}`}`}
              >
                {a.label}
              </button>
            ))}
            {tab === "abiertas" && area !== "todas" && <span className={`text-xs ml-auto ${tone.muted}`}>Saldo {formatCop(areaTotal)}</span>}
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
                "No hay pagos en los últimos 4 meses."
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
                        {[p.concept, p.source !== "servicio" && LOCATIONS[p.location], p.invoiceRef && `Fact. ${p.invoiceRef}`, p.source === "compra" && "desde compras de mercado"].filter(Boolean).join(" · ")}
                      </p>
                      <p className={`text-[11px] ${due.cls}`}>{due.text}</p>
                    </div>
                    <div className="text-right">
                      <p className="text-sm font-semibold tabular-nums">{formatCop(p.status === "pendiente" ? p.balanceCop : p.amountCop)}</p>
                      {p.paidCop > 0 && p.status === "pendiente" && <p className={`text-[11px] ${tone.muted}`}>abonado {formatCop(p.paidCop)} de {formatCop(p.amountCop)}</p>}
                    </div>
                    <div className="flex items-center gap-1">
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
        <BillForm tone={tone} bill={editing === "new" ? null : editing} suppliers={data.suppliers} today={data.today} onClose={() => setEditing(null)} onSaved={refresh} />
      )}
      {paying && data && <PayForm tone={tone} bill={paying} today={data.today} onClose={() => setPaying(null)} onSaved={refresh} />}
    </div>
  );
}
