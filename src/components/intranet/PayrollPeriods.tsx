"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Download,
  FileText,
  Loader2,
  Lock,
  Plus,
  Printer,
  Trash2,
  Unlock,
  X, Paperclip
} from "lucide-react";
import {
  CONTRACT_TYPE_LABELS,
  formatCop,
  getApiBase,
  getStoredToken,
  getTodayBogota,
  intranetFetch,
  payrollPeriodLabel,
  payrollPeriodOf,
  shiftPayrollPeriod,
  type EmployeeRecord,
  type NoveltyType,
  type PayrollNovelty,
  type PayrollPeriodData,
  type PayslipResult,
} from "@/lib/intranet";
import Attachments, { useAttachmentCounts } from "./Attachments";
import { openCertificate } from "./PayrollSettlement";
import { LETTERHEAD_CSS, docNumberLine, letterheadFoot, letterheadTop, verificationBlock, type IssuedDoc } from "@/lib/letterhead";

export interface Tone {
  isLight: boolean;
  surface: string;
  muted: string;
  field: string;
}

const UNIT_LABEL: Record<string, string> = { h: "Horas extra y recargos", d: "Ausencias, vacaciones e incapacidades", $: "Pagos y descuentos" };

function fmtDate(iso: string) {
  return new Date(iso + "T12:00:00Z").toLocaleDateString("es-CO", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
}

function noveltyAmount(n: PayrollNovelty) {
  if (n.unit === "h") return `${n.quantity} h`;
  if (n.unit === "d") return `${n.quantity} ${n.quantity === 1 ? "día" : "días"}`;
  return formatCop(n.amountCop);
}

const STATUS_STYLE: Record<PayrollNovelty["status"], string> = {
  pendiente: "bg-amber-500/15 text-amber-500",
  aprobada: "bg-emerald-500/15 text-emerald-500",
  rechazada: "bg-red-500/15 text-red-400",
};

function useCatalog() {
  const [types, setTypes] = useState<NoveltyType[]>([]);
  useEffect(() => {
    let active = true;
    intranetFetch<{ types: NoveltyType[] }>("/api/payroll/catalog")
      .then((d) => active && setTypes(d.types))
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);
  return types;
}

/* ------------------------------------------------------------------ */
/* Formulario de novedad (Dirección o empleado)                        */
/* ------------------------------------------------------------------ */

export function NoveltyForm({
  tone,
  employees,
  selfService,
  initialType,
  onSaved,
  onClose,
}: {
  tone: Tone;
  employees?: EmployeeRecord[];
  selfService?: boolean;
  initialType?: string;
  onSaved: () => void;
  onClose: () => void;
}) {
  const catalog = useCatalog();
  const [today] = useState(getTodayBogota);
  const [employeeId, setEmployeeId] = useState("");
  const [type, setType] = useState(initialType || "extra_diurna");
  const [dateFrom, setDateFrom] = useState(today);
  const [dateTo, setDateTo] = useState("");
  const [quantity, setQuantity] = useState("");
  const [amount, setAmount] = useState("");
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const emp = employees?.find((e) => e.id === employeeId);
  const available = catalog.filter((t) => (selfService ? t.self : true) && (emp?.contractType === "prestacion" ? t.unit === "$" : true));
  const current = available.find((t) => t.id === type) || available[0];

  const save = async () => {
    if (!current) return;
    setSaving(true);
    setError(null);
    try {
      await intranetFetch(selfService ? "/api/payroll/novelties?mine=1" : "/api/payroll/novelties", {
        method: "POST",
        body: JSON.stringify({
          employeeId: selfService ? undefined : employeeId,
          type: current.id,
          dateFrom,
          dateTo: dateTo || null,
          quantity: Number(quantity.replace(",", ".")),
          amountCop: amount.replace(/\D/g, ""),
          notes,
        }),
      });
      onSaved();
    } catch (e) {
      setError((e as Error).message);
      setSaving(false);
    }
  };

  const label = (t: string) => <span className={`block text-[11px] mb-1 ${tone.muted}`}>{t}</span>;
  const cls = `w-full rounded-lg border px-3 py-2 text-sm focus:outline-none ${tone.field}`;

  return (
    <div className="fixed inset-0 z-[120] flex items-start sm:items-center justify-center p-3 bg-black/60 backdrop-blur-sm" role="dialog" aria-modal="true" aria-label="Nueva novedad">
      <div className={`w-full max-w-lg max-h-[92vh] overflow-y-auto rounded-2xl border p-5 space-y-4 ${tone.isLight ? "bg-[#FBFAF6] border-[#1A2219]/10 text-[#1A2219]" : "bg-[#151D14] border-[#8D996E]/20 text-[#F5F2ED]"}`}>
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-lg font-semibold font-sans">{selfService ? "Reportar novedad" : "Registrar novedad"}</p>
            <p className={`text-xs ${tone.muted}`}>
              {selfService ? "Dirección la revisa y te avisa cuando la apruebe." : "Queda aprobada y entra en la quincena de la fecha de inicio."}
            </p>
          </div>
          <button type="button" onClick={onClose} aria-label="Cerrar" className="p-1.5 rounded-lg hover:bg-[#8D996E]/15 cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>

        {!selfService && (
          <label className="block">
            {label("Persona")}
            <select value={employeeId} onChange={(e) => setEmployeeId(e.target.value)} className={cls}>
              <option value="">Elige…</option>
              {(employees || []).filter((e) => e.status === "activo").map((e) => (
                <option key={e.id} value={e.id}>
                  {e.fullName} · {CONTRACT_TYPE_LABELS[e.contractType]}
                </option>
              ))}
            </select>
          </label>
        )}

        <label className="block">
          {label("Novedad")}
          <select value={current?.id || ""} onChange={(e) => setType(e.target.value)} className={cls}>
            {(["h", "d", "$"] as const).map((u) => {
              const opts = available.filter((t) => t.unit === u);
              return opts.length ? (
                <optgroup key={u} label={UNIT_LABEL[u]}>
                  {opts.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.label}
                    </option>
                  ))}
                </optgroup>
              ) : null;
            })}
          </select>
        </label>

        <div className="grid grid-cols-2 gap-3">
          <label className="block">
            {label(current?.unit === "h" ? "Fecha" : "Desde")}
            <input type="date" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} className={`${cls} [color-scheme:dark]`} />
          </label>
          {current?.unit === "d" ? (
            <label className="block">
              {label("Hasta")}
              <input type="date" value={dateTo} min={dateFrom} onChange={(e) => setDateTo(e.target.value)} className={`${cls} [color-scheme:dark]`} />
            </label>
          ) : (
            <span />
          )}
          {current?.unit === "$" ? (
            <label className="block col-span-2">
              {label("Valor (COP)")}
              <input inputMode="numeric" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="Ej: 100000" className={cls} />
            </label>
          ) : (
            <label className="block">
              {label(current?.unit === "h" ? "Horas" : "Días")}
              <input inputMode="decimal" value={quantity} onChange={(e) => setQuantity(e.target.value)} placeholder={current?.unit === "h" ? "Ej: 3" : "Ej: 2"} className={cls} />
            </label>
          )}
        </div>

        <label className="block">
          {label(selfService ? "Detalle (turno, motivo, número de incapacidad…)" : "Detalle")}
          <textarea rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} className={cls} />
        </label>

        {current?.id.startsWith("incapacidad") && (
          <p className={`text-[11px] ${tone.muted}`}>Entrega el soporte de la incapacidad a Dirección para cobrarla a la EPS o la ARL.</p>
        )}

        {error && <div className="p-2.5 rounded-xl bg-red-500/12 border border-red-500/25 text-xs text-red-400">{error}</div>}

        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} className={`px-4 py-2 rounded-xl text-xs font-semibold cursor-pointer ${tone.muted}`}>
            Cancelar
          </button>
          <button
            type="button"
            onClick={save}
            disabled={saving || (!selfService && !employeeId)}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#A45D41] hover:bg-[#bd7356] disabled:opacity-50 text-[#F5F2ED] text-xs font-semibold cursor-pointer"
          >
            {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
            {selfService ? "Enviar" : "Registrar"}
          </button>
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Lista de novedades                                                  */
/* ------------------------------------------------------------------ */

export function NoveltyList({
  items,
  tone,
  canReview,
  canDelete,
  onChanged,
}: {
  items: PayrollNovelty[];
  tone: Tone;
  canReview: boolean;
  canDelete: (n: PayrollNovelty) => boolean;
  onChanged: () => void;
}) {
  const [busy, setBusy] = useState<string | null>(null);
  const [openDocs, setOpenDocs] = useState<string | null>(null);
  const [docsTick, setDocsTick] = useState(0);
  const counts = useAttachmentCounts("novelty", items.map((n) => n.id), docsTick);
  const act = async (n: PayrollNovelty, how: "aprobada" | "rechazada" | "delete") => {
    if (how === "delete" && !window.confirm(`¿Eliminar ${n.typeLabel.toLowerCase()}?`)) return;
    setBusy(n.id);
    try {
      if (how === "delete") await intranetFetch(`/api/payroll/novelties/${n.id}`, { method: "DELETE" });
      else await intranetFetch(`/api/payroll/novelties/${n.id}`, { method: "PATCH", body: JSON.stringify({ status: how }) });
      onChanged();
    } catch (e) {
      window.alert((e as Error).message);
    } finally {
      setBusy(null);
    }
  };

  if (!items.length) return <p className={`text-sm ${tone.muted}`}>No hay novedades en esta quincena.</p>;
  return (
    <div className={`rounded-2xl border divide-y divide-[#8D996E]/12 ${tone.surface}`}>
      {items.map((n) => (
        <div key={n.id} className="px-4 py-3 space-y-2">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="min-w-0">
            <p className="text-sm font-semibold">
              {canReview && n.employeeName ? `${n.employeeName} · ` : ""}
              {n.typeLabel}
            </p>
            <p className={`text-xs ${tone.muted}`}>
              {fmtDate(n.dateFrom)}
              {n.dateTo && n.dateTo !== n.dateFrom ? ` al ${fmtDate(n.dateTo)}` : ""} · {noveltyAmount(n)}
              {n.notes ? ` · ${n.notes}` : ""}
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setOpenDocs(openDocs === n.id ? null : n.id)}
              title="Soportes: incapacidad, permiso, cuenta de cobro…"
              className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg border text-[11px] cursor-pointer ${counts[n.id] ? "border-[#8D996E]/50 text-[#8D996E]" : `border-[#8D996E]/20 ${tone.muted}`}`}
            >
              <Paperclip className="w-3 h-3" /> {counts[n.id] ? counts[n.id] : "Soporte"}
            </button>
            {n.authorized === false && (
              <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-red-500/15 text-red-400" title="Hizo horas extra sin autorización previa">Sin autorización</span>
            )}
            <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${STATUS_STYLE[n.status]}`}>{n.status}</span>
            {canReview && n.status === "pendiente" && (
              <>
                <button type="button" disabled={busy === n.id} onClick={() => act(n, "aprobada")} className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-600/80 text-white text-[11px] font-semibold cursor-pointer">
                  <Check className="w-3 h-3" /> Aprobar
                </button>
                <button type="button" disabled={busy === n.id} onClick={() => act(n, "rechazada")} className="px-2.5 py-1 rounded-lg border border-red-500/40 text-red-400 text-[11px] font-semibold cursor-pointer">
                  Rechazar
                </button>
              </>
            )}
            {canDelete(n) && (
              <button type="button" disabled={busy === n.id} onClick={() => act(n, "delete")} aria-label="Eliminar" title="Eliminar" className={`p-1.5 rounded-lg hover:bg-red-500/10 cursor-pointer ${tone.muted}`}>
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>
        {openDocs === n.id && (
          <Attachments kind="novelty" entityId={n.id} isLight={tone.isLight} title="Soportes de la novedad" hint="Incapacidad médica, permiso firmado, cuenta de cobro…" onChange={() => setDocsTick((t) => t + 1)} />
        )}
        </div>
      ))}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Selector de quincena                                                */
/* ------------------------------------------------------------------ */

export function PeriodPicker({ value, onChange, tone }: { value: string; onChange: (v: string) => void; tone: Tone }) {
  return (
    <div className={`inline-flex items-center gap-1 rounded-xl border px-1 py-1 ${tone.surface}`}>
      <button type="button" onClick={() => onChange(shiftPayrollPeriod(value, -1))} aria-label="Quincena anterior" className="p-1.5 rounded-lg hover:bg-[#8D996E]/15 cursor-pointer">
        <ChevronLeft className="w-4 h-4" />
      </button>
      <span className="text-sm font-semibold px-2 min-w-[190px] text-center">{payrollPeriodLabel(value)}</span>
      <button type="button" onClick={() => onChange(shiftPayrollPeriod(value, 1))} aria-label="Quincena siguiente" className="p-1.5 rounded-lg hover:bg-[#8D996E]/15 cursor-pointer">
        <ChevronRight className="w-4 h-4" />
      </button>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Pestaña Novedades (Dirección)                                       */
/* ------------------------------------------------------------------ */

export function NoveltiesTab({ tone, employees }: { tone: Tone; employees: EmployeeRecord[] }) {
  const [period, setPeriod] = useState(() => payrollPeriodOf(getTodayBogota()));
  const [items, setItems] = useState<PayrollNovelty[] | null>(null);
  const [pending, setPending] = useState<PayrollNovelty[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [tick, setTick] = useState(0);
  const reload = useCallback(() => setTick((t) => t + 1), []);

  useEffect(() => {
    let active = true;
    Promise.all([
      intranetFetch<{ novelties: PayrollNovelty[] }>(`/api/payroll/novelties?period=${period}`),
      intranetFetch<{ novelties: PayrollNovelty[] }>("/api/payroll/novelties?status=pendiente"),
    ])
      .then(([a, b]) => {
        if (!active) return;
        setItems(a.novelties);
        setPending(b.novelties);
      })
      .catch(() => active && setItems([]));
    return () => {
      active = false;
    };
  }, [period, tick]);

  return (
    <div className="space-y-5">
      {pending.length > 0 && (
        <div className="space-y-2">
          <p className="text-sm font-semibold">Por revisar ({pending.length})</p>
          <NoveltyList items={pending} tone={tone} canReview canDelete={() => true} onChanged={reload} />
        </div>
      )}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <PeriodPicker value={period} onChange={setPeriod} tone={tone} />
        <button type="button" onClick={() => setShowForm(true)} className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#A45D41] hover:bg-[#bd7356] text-[#F5F2ED] text-xs font-semibold cursor-pointer">
          <Plus className="w-4 h-4" /> Registrar novedad
        </button>
      </div>
      {items === null ? (
        <Loader2 className="w-4 h-4 animate-spin" />
      ) : (
        <NoveltyList items={items.filter((n) => n.status !== "pendiente")} tone={tone} canReview canDelete={() => true} onChanged={reload} />
      )}
      {showForm && (
        <NoveltyForm
          tone={tone}
          employees={employees}
          onClose={() => setShowForm(false)}
          onSaved={() => {
            setShowForm(false);
            reload();
          }}
        />
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Desprendible                                                        */
/* ------------------------------------------------------------------ */

async function payslipHtml(r: PayslipResult, data: PayrollPeriodData, issued: IssuedDoc | null) {
  const verify = await verificationBlock(issued);
  const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c] as string);
  const row = (l: { label: string; detail: string; amount: number }) =>
    `<tr><td>${esc(l.label)}<div class="d">${esc(l.detail || "")}</div></td><td class="n">${formatCop(l.amount)}</td></tr>`;
  return `<!DOCTYPE html><html lang="es"><head><meta charset="utf-8"><title>Desprendible ${esc(r.fullName)} ${data.periodId}</title>
<style>
body{font-family:-apple-system,Segoe UI,Helvetica,Arial,sans-serif;color:#1A2219;margin:0;font-size:13px}
h1{font-size:18px;margin:0}.sub{color:#5A6258;margin:2px 0 18px}
.grid{display:grid;grid-template-columns:1fr 1fr;gap:4px 24px;margin-bottom:18px}.grid b{display:inline-block;min-width:110px;color:#5A6258;font-weight:500}
table{width:100%;border-collapse:collapse;margin-bottom:14px}th{text-align:left;font-size:11px;text-transform:uppercase;letter-spacing:.06em;color:#5A6258;border-bottom:1px solid #ccc;padding:6px 0}
td{padding:6px 0;border-bottom:1px solid #eee;vertical-align:top}.n{text-align:right;white-space:nowrap}.d{color:#777;font-size:11px}
.tot td{font-weight:700;border-bottom:none}.net{font-size:16px;font-weight:700;display:flex;justify-content:space-between;border-top:2px solid #1A2219;padding-top:10px}
.note{color:#777;font-size:11px;margin-top:16px}.draft{color:#A45D41;font-weight:700}
.sign{display:grid;grid-template-columns:1fr 1fr;gap:40px;margin-top:56px}.sign div{border-top:1px solid #999;padding-top:6px;color:#5A6258;font-size:11px}
${LETTERHEAD_CSS}
</style></head><body>${letterheadTop()}<div class="lh-body">
<h1>Desprendible de pago</h1>${docNumberLine(issued)}
<p class="sub">Quincena del ${fmtDate(data.start)} al ${fmtDate(data.end)}${data.closed ? "" : ' · <span class="draft">BORRADOR (quincena abierta)</span>'}</p>
<div class="grid">
<div><b>Nombre</b>${esc(r.fullName)}</div><div><b>Documento</b>${esc(r.documentType)} ${esc(r.documentNumber || "—")}</div>
<div><b>Cargo</b>${esc(r.jobTitle || "—")}</div><div><b>Vinculación</b>${CONTRACT_TYPE_LABELS[r.contractType]}</div>
<div><b>${r.contractType === "prestacion" ? "Honorarios" : "Salario"} mes</b>${formatCop(r.monthlyPayCop)}</div><div><b>Días</b>${r.worked} trabajados de ${r.active}</div>
${r.contractType === "prestacion" ? "" : `<div><b>EPS</b>${esc(r.eps || "—")}</div><div><b>Pensión</b>${esc(r.pensionFund || "—")}</div>`}
<div><b>Pago a</b>${esc([r.bankName, r.bankAccountType, r.bankAccountLast4 ? "••••" + r.bankAccountLast4 : ""].filter(Boolean).join(" · ") || "—")}</div>
</div>
<table><tr><th>Devengados</th><th class="n">Valor</th></tr>${r.earnings.map(row).join("")}<tr class="tot"><td>Total devengado</td><td class="n">${formatCop(r.totalEarnings)}</td></tr></table>
<table><tr><th>Deducciones</th><th class="n">Valor</th></tr>${r.deductions.length ? r.deductions.map(row).join("") : '<tr><td colspan="2" class="d">Sin deducciones</td></tr>'}<tr class="tot"><td>Total deducciones</td><td class="n">${formatCop(r.totalDeductions)}</td></tr></table>
<div class="net"><span>Neto a pagar</span><span>${formatCop(r.net)}</span></div>
${r.notes.map((n) => `<p class="note">${esc(n)}</p>`).join("")}
<p class="note">Liquidación preparada en la intranet de Pazionart. La nómina electrónica oficial la reporta el contador ante la DIAN.</p>
<div class="sign"><div>Firma Pazionart</div><div>Recibí conforme · ${esc(r.fullName)}</div></div>
${verify}</div>${letterheadFoot()}</body></html>`;
}

export function PayslipModal({ result, data, tone, onClose }: { result: PayslipResult; data: PayrollPeriodData; tone: Tone; onClose: () => void }) {
  const print = async () => {
    const w = window.open("", "_blank", "width=820,height=1000");
    if (!w) return;
    w.document.write("<p style='font-family:sans-serif;color:#666;padding:24px'>Preparando el desprendible…</p>");
    // Solo las quincenas cerradas llevan número y código de verificación.
    let issued: IssuedDoc | null = null;
    if (data.closed) {
      issued = await intranetFetch<{ issued: IssuedDoc }>(`/api/payroll/periods/${data.periodId}/payslip/${result.employeeId}/issue`, { method: "POST" })
        .then((d) => d.issued)
        .catch(() => null);
    }
    const html = await payslipHtml(result, data, issued);
    w.document.open();
    w.document.write(html);
    w.document.close();
    w.focus();
    setTimeout(() => w.print(), 300);
  };
  const lines = (title: string, items: PayslipResult["earnings"], total: number) => (
    <div>
      <p className={`text-[11px] uppercase tracking-wider mb-1 ${tone.muted}`}>{title}</p>
      {items.length === 0 && <p className={`text-xs ${tone.muted}`}>Sin deducciones</p>}
      {items.map((l, i) => (
        <div key={i} className="flex justify-between gap-3 py-1.5 text-sm border-b border-[#8D996E]/10">
          <span>
            {l.label}
            {l.detail && <span className={`block text-[11px] ${tone.muted}`}>{l.detail}</span>}
          </span>
          <span className="tabular-nums shrink-0">{formatCop(l.amount)}</span>
        </div>
      ))}
      <div className="flex justify-between py-1.5 text-sm font-semibold">
        <span>Total</span>
        <span className="tabular-nums">{formatCop(total)}</span>
      </div>
    </div>
  );
  return (
    <div className="fixed inset-0 z-[120] flex items-start sm:items-center justify-center p-3 bg-black/60 backdrop-blur-sm" role="dialog" aria-modal="true" aria-label="Desprendible">
      <div className={`w-full max-w-lg max-h-[92vh] overflow-y-auto rounded-2xl border p-5 space-y-4 ${tone.isLight ? "bg-[#FBFAF6] border-[#1A2219]/10 text-[#1A2219]" : "bg-[#151D14] border-[#8D996E]/20 text-[#F5F2ED]"}`}>
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-lg font-semibold font-sans">{result.fullName}</p>
            <p className={`text-xs ${tone.muted}`}>
              {payrollPeriodLabel(data.periodId)} · {result.worked} de {result.active} días{data.closed ? "" : " · borrador"}
            </p>
          </div>
          <button type="button" onClick={onClose} aria-label="Cerrar" className="p-1.5 rounded-lg hover:bg-[#8D996E]/15 cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>
        {lines("Devengados", result.earnings, result.totalEarnings)}
        {lines("Deducciones", result.deductions, result.totalDeductions)}
        <div className="flex justify-between items-center rounded-xl bg-[#A45D41]/12 px-4 py-3">
          <span className="text-sm font-semibold">Neto a pagar</span>
          <span className="text-lg font-bold tabular-nums">{formatCop(result.net)}</span>
        </div>
        {result.notes.map((n) => (
          <p key={n} className={`text-[11px] ${tone.muted}`}>{n}</p>
        ))}
        {data.settings && result.employer && (
          <div className={`rounded-xl border border-[#8D996E]/15 p-3`}>
            <p className={`text-[11px] uppercase tracking-wider mb-1 ${tone.muted}`}>A cargo de la empresa (no se descuenta)</p>
            {result.employer.lines.map((l) => (
              <div key={l.key} className="flex justify-between text-xs py-0.5">
                <span>
                  {l.label} <span className={tone.muted}>{l.pct}%</span>
                </span>
                <span className="tabular-nums">{formatCop(l.amount)}</span>
              </div>
            ))}
            <div className="flex justify-between text-xs font-semibold pt-1">
              <span>Total aportes empresa{result.employer.exempt ? " (exonerada de salud, ICBF y SENA)" : ""}</span>
              <span className="tabular-nums">{formatCop(result.employer.total)}</span>
            </div>
            <p className={`text-[11px] mt-1 ${tone.muted}`}>Costo total de esta quincena: {formatCop(result.totalEarnings + result.employer.total)} (sin provisión de prestaciones).</p>
          </div>
        )}
        <button type="button" onClick={() => void print()} className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#5B6D49] hover:bg-[#6c8057] text-[#F5F2ED] text-xs font-semibold cursor-pointer">
          <Printer className="w-4 h-4" /> Imprimir o guardar PDF
        </button>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Pestaña Quincena (Dirección)                                        */
/* ------------------------------------------------------------------ */

async function downloadPila(month: string) {
  const res = await fetch(`${getApiBase()}/api/payroll/pila?month=${month}`, { headers: { Authorization: `Bearer ${getStoredToken() || ""}` } });
  if (!res.ok) {
    const d = (await res.json().catch(() => ({}))) as { error?: string };
    window.alert(d.error || "No se pudo descargar.");
    return;
  }
  const a = document.createElement("a");
  a.href = URL.createObjectURL(await res.blob());
  a.download = `pila-${month}.xlsx`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 30000);
}

export function PeriodTab({ tone }: { tone: Tone }) {
  const [period, setPeriod] = useState(() => payrollPeriodOf(getTodayBogota()));
  const [data, setData] = useState<PayrollPeriodData | null>(null);
  const [open, setOpen] = useState<PayslipResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    let active = true;
    intranetFetch<PayrollPeriodData>(`/api/payroll/periods/${period}`)
      .then((d) => {
        if (!active) return;
        setData(d);
        setError(null);
      })
      .catch((e: Error) => active && setError(e.message));
    return () => {
      active = false;
    };
  }, [period, tick]);

  const totals = useMemo(() => {
    const r = data?.results || [];
    return { earn: r.reduce((a, x) => a + x.totalEarnings, 0), ded: r.reduce((a, x) => a + x.totalDeductions, 0), net: r.reduce((a, x) => a + x.net, 0), employer: r.reduce((a, x) => a + (x.employer?.total || 0), 0) };
  }, [data]);

  const closeOrReopen = async () => {
    if (!data) return;
    const msg = data.closed
      ? "¿Reabrir la quincena? Los desprendibles dejarán de verse hasta que la cierres de nuevo."
      : "¿Cerrar la quincena? Los valores quedan fijos y cada persona podrá ver su desprendible.";
    if (!window.confirm(msg)) return;
    setBusy(true);
    setError(null);
    try {
      if (data.closed) await intranetFetch(`/api/payroll/periods/${period}`, { method: "DELETE" });
      else await intranetFetch(`/api/payroll/periods/${period}/close`, { method: "POST" });
      setTick((t) => t + 1);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const exportCsv = () => {
    if (!data) return;
    const labels = Array.from(new Set(data.results.flatMap((r) => [...r.earnings, ...r.deductions].map((l) => l.label))));
    const head = ["Nombre", "Documento", "Vinculación", "Días trabajados", ...labels, "IBC", "Total devengado", "Total deducciones", "Neto"];
    const rows = data.results.map((r) => {
      const byLabel = new Map<string, number>();
      for (const l of r.earnings) byLabel.set(l.label, (byLabel.get(l.label) || 0) + l.amount);
      for (const l of r.deductions) byLabel.set(l.label, (byLabel.get(l.label) || 0) - l.amount);
      return [r.fullName, `${r.documentType} ${r.documentNumber}`, CONTRACT_TYPE_LABELS[r.contractType], r.worked, ...labels.map((l) => byLabel.get(l) || 0), r.ibc, r.totalEarnings, r.totalDeductions, r.net];
    });
    const csv = [head, ...rows].map((row) => row.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(";")).join("\r\n");
    const blob = new Blob(["﻿" + csv], { type: "text/csv;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `nomina-pazionart-${period}.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <PeriodPicker value={period} onChange={(p) => { setData(null); setPeriod(p); }} tone={tone} />
        {data && (
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => void downloadPila(period.slice(0, 7))} title="Días, IBC, novedades y aportes del mes para el operador de la PILA" className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-[#8D996E]/30 text-xs font-semibold cursor-pointer`}>
              <Download className="w-4 h-4" /> Datos PILA del mes
            </button>
            <button type="button" onClick={exportCsv} disabled={!data.results.length} className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-[#8D996E]/30 text-xs font-semibold cursor-pointer disabled:opacity-40`}>
              <Download className="w-4 h-4" /> Excel para el contador
            </button>
            <button type="button" onClick={closeOrReopen} disabled={busy} className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-semibold cursor-pointer ${data.closed ? "border border-[#A45D41]/40 text-[#A45D41]" : "bg-[#A45D41] hover:bg-[#bd7356] text-[#F5F2ED]"}`}>
              {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : data.closed ? <Unlock className="w-4 h-4" /> : <Lock className="w-4 h-4" />}
              {data.closed ? "Reabrir quincena" : "Cerrar quincena"}
            </button>
          </div>
        )}
      </div>

      {data && (
        <p className={`text-xs ${tone.muted}`}>
          {data.closed
            ? `Cerrada el ${fmtDate(String(data.closedAt).slice(0, 10))}. Los valores están fijos y cada persona ve su desprendible.`
            : "Borrador: se recalcula con cada novedad. Al cerrarla quedan fijos los valores y se avisa a cada persona."}
          {!data.closed && data.pendingNovelties ? ` Hay ${data.pendingNovelties} novedad(es) por revisar.` : ""}
        </p>
      )}
      {error && <div className="p-3 rounded-xl bg-red-500/12 border border-red-500/25 text-xs text-red-400">{error}</div>}

      {!data ? (
        <Loader2 className="w-4 h-4 animate-spin" />
      ) : data.results.length === 0 ? (
        <div className={`rounded-2xl border p-8 text-center text-sm ${tone.surface} ${tone.muted}`}>No hay personas activas en esta quincena.</div>
      ) : (
        <>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {[
              ["Devengado", totals.earn],
              ["Deducciones", totals.ded],
              ["Neto a pagar", totals.net],
              ["Aportes de la empresa", totals.employer],
            ].map(([k, v]) => (
              <div key={k as string} className={`rounded-2xl border p-4 ${tone.surface}`}>
                <p className={`text-[11px] uppercase tracking-wider ${tone.muted}`}>{k}</p>
                <p className="text-lg font-semibold mt-1 tabular-nums">{formatCop(v as number)}</p>
              </div>
            ))}
          </div>
          <div className={`rounded-2xl border divide-y divide-[#8D996E]/12 ${tone.surface}`}>
            {data.results.map((r) => (
              <button key={r.employeeId} type="button" onClick={() => setOpen(r)} className="w-full flex items-center justify-between gap-3 px-4 py-3 text-left hover:bg-[#8D996E]/8 cursor-pointer">
                <span className="min-w-0">
                  <span className="block text-sm font-semibold truncate">{r.fullName}</span>
                  <span className={`block text-xs ${tone.muted}`}>
                    {CONTRACT_TYPE_LABELS[r.contractType]} · {r.worked} de {r.active} días
                    {r.notes.length && r.contractType !== "prestacion" ? " · revisar" : ""}
                  </span>
                </span>
                <span className="text-right shrink-0">
                  <span className="block text-sm font-semibold tabular-nums">{formatCop(r.net)}</span>
                  <span className={`inline-flex items-center gap-1 text-[11px] ${tone.muted}`}>
                    <FileText className="w-3 h-3" /> Desprendible
                  </span>
                </span>
              </button>
            ))}
          </div>
        </>
      )}
      {open && data && <PayslipModal result={open} data={data} tone={tone} onClose={() => setOpen(null)} />}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Pestaña Parámetros (Dirección)                                      */
/* ------------------------------------------------------------------ */

const SETTING_FIELDS: Array<{ key: string; label: string; hint?: string; money?: boolean }> = [
  { key: "smmlv", label: "Salario mínimo mensual (COP)", hint: "El del decreto vigente", money: true },
  { key: "transport_aid", label: "Auxilio de transporte mensual (COP)", hint: "Para salarios de hasta 2 mínimos", money: true },
  { key: "weekly_hours", label: "Horas semanales por defecto", hint: "Jornada máxima legal; cada ficha puede tener la suya" },
  { key: "pct_extra_diurna", label: "Hora extra diurna (%)" },
  { key: "pct_extra_nocturna", label: "Hora extra nocturna (%)" },
  { key: "pct_recargo_nocturno", label: "Recargo nocturno (%)" },
  { key: "night_start_hour", label: "Hora de inicio del trabajo nocturno (0–23)", hint: "19 = 7 p. m. según la Ley 2466 de 2025; se usa en Turnos" },
  { key: "pct_dominical", label: "Recargo dominical y festivo (%)", hint: "Sube por etapas con la reforma laboral" },
  { key: "pct_salud", label: "Aporte a salud del empleado (%)" },
  { key: "pct_pension", label: "Aporte a pensión del empleado (%)" },
  { key: "pct_fsp", label: "Fondo de solidaridad pensional (%)", hint: "Desde 4 salarios mínimos" },
  { key: "pct_incapacidad", label: "Pago de incapacidad general (%)", hint: "Nunca por debajo del mínimo diario" },
  { key: "uvt", label: "Valor de la UVT del año (COP)", hint: "La fija la DIAN cada año; sin ella no se calcula la retención en la fuente", money: true },
  { key: "pct_salud_empresa", label: "Aporte a salud de la empresa (%)" },
  { key: "pct_pension_empresa", label: "Aporte a pensión de la empresa (%)" },
  { key: "pct_caja", label: "Caja de compensación (%)" },
  { key: "pct_icbf", label: "ICBF (%)" },
  { key: "pct_sena", label: "SENA (%)" },
];

export function SettingsTab({ tone }: { tone: Tone }) {
  const [values, setValues] = useState<Record<string, string> | null>(null);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    intranetFetch<{ settings: Record<string, string> }>("/api/payroll/settings")
      .then((d) => active && setValues(d.settings))
      .catch((e: Error) => active && setMsg(e.message));
    return () => {
      active = false;
    };
  }, []);

  const save = async () => {
    if (!values) return;
    setSaving(true);
    setMsg(null);
    try {
      const d = await intranetFetch<{ settings: Record<string, string> }>("/api/payroll/settings", { method: "PUT", body: JSON.stringify(values) });
      setValues(d.settings);
      setMsg("Guardado.");
    } catch (e) {
      setMsg((e as Error).message);
    } finally {
      setSaving(false);
    }
  };

  if (!values) return <Loader2 className="w-4 h-4 animate-spin" />;
  return (
    <div className="space-y-4 max-w-2xl">
      <p className={`text-xs ${tone.muted}`}>
        Valores legales con los que se calcula cada quincena. Confírmalos con el contador cada enero o cuando cambie la ley. Al cerrar una quincena, sus valores quedan guardados con ella.
      </p>
      {(!values.smmlv || !values.transport_aid) && (
        <div className="p-3 rounded-xl border border-amber-500/30 bg-amber-500/10 text-xs">
          Falta el salario mínimo y el auxilio de transporte del año: sin ellos no se puede cerrar una quincena.
        </div>
      )}
      <label className="block">
        <span className={`block text-[11px] mb-1 ${tone.muted}`}>Exoneración de aportes (art. 114-1 del Estatuto Tributario)</span>
        <select value={values.exonerado_114 ?? "0"} onChange={(e) => setValues({ ...values, exonerado_114: e.target.value })} className={`w-full rounded-lg border px-3 py-2 text-sm focus:outline-none ${tone.field}`}>
          <option value="0">No exonerada: la empresa paga salud, ICBF y SENA</option>
          <option value="1">Exonerada de salud, ICBF y SENA para quienes ganan menos de 10 mínimos</option>
        </select>
        <span className={`block text-[10px] mt-0.5 ${tone.muted}`}>Aplica a sociedades y a personas naturales con dos o más empleados. Confírmalo con el contador.</span>
      </label>
      <div className="grid gap-3 sm:grid-cols-2">
        {SETTING_FIELDS.map((f) => (
          <label key={f.key} className="block">
            <span className={`block text-[11px] mb-1 ${tone.muted}`}>{f.label}</span>
            <input
              inputMode="decimal"
              value={values[f.key] ?? ""}
              onChange={(e) => setValues({ ...values, [f.key]: e.target.value })}
              className={`w-full rounded-lg border px-3 py-2 text-sm focus:outline-none ${tone.field}`}
            />
            {f.hint && <span className={`block text-[10px] mt-0.5 ${tone.muted}`}>{f.hint}{f.money && values[f.key] ? ` · ${formatCop(Number(values[f.key]))}` : ""}</span>}
          </label>
        ))}
      </div>
      <div className="flex items-center gap-3">
        <button type="button" onClick={save} disabled={saving} className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#A45D41] hover:bg-[#bd7356] text-[#F5F2ED] text-xs font-semibold cursor-pointer">
          {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />} Guardar parámetros
        </button>
        {msg && <span className={`text-xs ${tone.muted}`}>{msg}</span>}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Vista del empleado: reportar, mis novedades, mis desprendibles      */
/* ------------------------------------------------------------------ */

/** Aviso para que «Mis novedades» se recargue cuando se pide algo desde otra tarjeta. */
export const PAYROLL_CHANGED_EVENT = "pz-payroll-changed";

export function MyPayrollPanel({ tone, contractType }: { tone: Tone; contractType: EmployeeRecord["contractType"] }) {
  const [novelties, setNovelties] = useState<PayrollNovelty[] | null>(null);
  const [periods, setPeriods] = useState<Array<{ id: string; net: number }>>([]);
  const [showForm, setShowForm] = useState(false);
  const [slip, setSlip] = useState<{ data: PayrollPeriodData; result: PayslipResult } | null>(null);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    let active = true;
    Promise.all([
      intranetFetch<{ novelties: PayrollNovelty[] }>("/api/payroll/novelties?mine=1"),
      intranetFetch<{ periods: Array<{ id: string; net: number }> }>("/api/payroll/periods?mine=1"),
    ])
      .then(([a, b]) => {
        if (!active) return;
        setNovelties(a.novelties);
        setPeriods(b.periods);
      })
      .catch(() => active && setNovelties([]));
    return () => {
      active = false;
    };
  }, [tick]);

  useEffect(() => {
    const reload = () => setTick((t) => t + 1);
    window.addEventListener(PAYROLL_CHANGED_EVENT, reload);
    return () => window.removeEventListener(PAYROLL_CHANGED_EVENT, reload);
  }, []);

  const openSlip = async (id: string) => {
    const d = await intranetFetch<PayrollPeriodData>(`/api/payroll/periods/${id}?mine=1`);
    if (d.results[0]) setSlip({ data: d, result: d.results[0] });
  };

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <p className="text-sm font-semibold">Mis desprendibles</p>
        {periods.length === 0 ? (
          <p className={`text-sm ${tone.muted}`}>Aparecen aquí cuando Dirección cierra cada quincena.</p>
        ) : (
          <div className={`rounded-2xl border divide-y divide-[#8D996E]/12 ${tone.surface}`}>
            {periods.map((p) => (
              <button key={p.id} type="button" onClick={() => void openSlip(p.id)} className="w-full flex justify-between items-center px-4 py-3 text-sm hover:bg-[#8D996E]/8 cursor-pointer">
                <span className="inline-flex items-center gap-2">
                  <FileText className="w-4 h-4 text-[#A45D41]" /> {payrollPeriodLabel(p.id)}
                </span>
                <span className="font-semibold tabular-nums">{formatCop(p.net)}</span>
              </button>
            ))}
          </div>
        )}
        {contractType !== "prestacion" && periods.some((p) => p.id < `${getTodayBogota().slice(0, 4)}-01-Q1`) && (
          <button
            type="button"
            onClick={() => void openCertificate("me", String(Number(getTodayBogota().slice(0, 4)) - 1))}
            className={`inline-flex items-center gap-1.5 text-xs cursor-pointer ${tone.muted} hover:text-[#A45D41]`}
          >
            <FileText className="w-3.5 h-3.5" /> Certificado de ingresos y retenciones {Number(getTodayBogota().slice(0, 4)) - 1}
          </button>
        )}
      </div>

      {contractType !== "prestacion" && (
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-3">
            <p className="text-sm font-semibold">Mis novedades</p>
            <button type="button" onClick={() => setShowForm(true)} className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#A45D41] hover:bg-[#bd7356] text-[#F5F2ED] text-xs font-semibold cursor-pointer">
              <Plus className="w-4 h-4" /> Reportar horas, vacaciones o incapacidad
            </button>
          </div>
          {novelties === null ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <NoveltyList
              items={novelties}
              tone={tone}
              canReview={false}
              canDelete={(n) => n.status === "pendiente"}
              onChanged={() => setTick((t) => t + 1)}
            />
          )}
        </div>
      )}

      {showForm && (
        <NoveltyForm
          tone={tone}
          selfService
          onClose={() => setShowForm(false)}
          onSaved={() => {
            setShowForm(false);
            setTick((t) => t + 1);
          }}
        />
      )}
      {slip && <PayslipModal result={slip.result} data={slip.data} tone={tone} onClose={() => setSlip(null)} />}
    </div>
  );
}
