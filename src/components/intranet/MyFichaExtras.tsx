"use client";

import { useEffect, useState } from "react";
import { AlertTriangle, BadgeCheck, CalendarDays, CheckCircle2, ChevronDown, Clock, HardHat, HeartPulse, Loader2, Paperclip, Pencil, Plus, ShieldCheck, Stethoscope, Trash2, Wallet, X } from "lucide-react";
import { formatCop, intranetFetch } from "@/lib/intranet";
import Attachments from "./Attachments";
import { MyBenefitsCard } from "./PayrollBenefits";
import { PAYROLL_CHANGED_EVENT, type Tone } from "./PayrollPeriods";

export interface Credential {
  id: string;
  employeeId: string;
  employeeName: string;
  kind: string;
  kindLabel: string;
  title: string;
  number: string;
  issuer: string;
  issuedOn: string | null;
  expiresOn: string | null;
  notes: string;
  state: "vigente" | "por_vencer" | "vencido";
  verifiedBy: string;
  verifiedAt: string | null;
  createdBy: string;
  updatedAt: string;
}
export interface Health { bloodType: string; allergies: string; conditions: string; medications: string; notes: string; consentAt: string; updatedAt: string }
interface Ficha {
  today: string;
  period: string;
  shifts: Array<{ date: string; start: string; end: string; breakMinutes: number; area: string; notes: string }>;
  novelties: Array<{ id: string; type: string; label: string; unit: string; from: string; to: string | null; quantity: number; amount: number; status: string }>;
  dotacion: {
    applies: boolean;
    eligible: boolean;
    current: { due: string; delivered: boolean } | null;
    next: string;
    following: string;
    deliveries: Array<{ id: string; kind: string; date: string; items: string; by: string; ackAt: string | null }>;
  };
  exams: Array<{ kind: string; kindLabel: string; date: string; provider: string; result: string; restrictions: string; nextDue: string | null }>;
  credentials: Credential[];
  credentialKinds: Record<string, string>;
  health: Health | null;
  bloodTypes: string[];
  deductions: { year: string; total: number; items: Array<{ type: string; label: string; date: string; amount: number; status: string }> };
}

export const fmtDay = (iso: string) => new Date(iso.slice(0, 10) + "T12:00:00Z").toLocaleDateString("es-CO", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
const weekday = (iso: string) => {
  const t = new Date(iso + "T12:00:00Z").toLocaleDateString("es-CO", { weekday: "long", day: "numeric", month: "short", timeZone: "UTC" });
  return t.charAt(0).toUpperCase() + t.slice(1);
};
const daysTo = (a: string, b: string) => Math.round((Date.parse(b) - Date.parse(a)) / 86400000);
const mins = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));
const shiftHours = (s: { start: string; end: string; breakMinutes: number }) => {
  let m = mins(s.end) - mins(s.start);
  if (m <= 0) m += 1440;
  return Math.max(0, m - (s.breakMinutes || 0)) / 60;
};
const btn = "inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold cursor-pointer disabled:opacity-50";
const primary = `${btn} bg-[#A45D41] hover:bg-[#bd7356] text-[#F5F2ED]`;
const outline = `${btn} border border-[#8D996E]/30`;
export const CRED_STATE: Record<Credential["state"], { label: string; cls: string }> = {
  vigente: { label: "Vigente", cls: "bg-emerald-500/15 text-emerald-500" },
  por_vencer: { label: "Por vencer", cls: "bg-amber-500/15 text-amber-500" },
  vencido: { label: "Vencido", cls: "bg-red-500/15 text-red-400" },
};
const NOV_STATUS: Record<string, { label: string; cls: string }> = {
  pendiente: { label: "Por aprobar", cls: "text-[#E2B862] bg-[#E2B862]/12" },
  aprobada: { label: "Aprobada", cls: "text-emerald-500 bg-emerald-500/12" },
  rechazada: { label: "No aprobada", cls: "text-red-400 bg-red-500/12" },
};
const EXAM_RESULT: Record<string, string> = { apto: "Apto", apto_restricciones: "Apto con recomendaciones", aplazado: "Aplazado", no_apto: "No apto" };

function Modal({ tone, title, subtitle, onClose, children }: { tone: Tone; title: string; subtitle?: string; onClose: () => void; children: React.ReactNode }) {
  return (
    <div className="fixed inset-0 z-[120] flex items-start sm:items-center justify-center p-3 bg-black/60 backdrop-blur-sm" role="dialog" aria-modal="true" aria-label={title}>
      <div className={`w-full max-w-lg max-h-[92vh] overflow-y-auto rounded-2xl border p-5 space-y-4 ${tone.isLight ? "bg-[#FBFAF6] border-[#1A2219]/10 text-[#1A2219]" : "bg-[#151D14] border-[#8D996E]/20 text-[#F5F2ED]"}`}>
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-lg font-semibold font-sans">{title}</p>
            {subtitle && <p className={`text-xs ${tone.muted}`}>{subtitle}</p>}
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

/** Formulario para agregar o corregir un documento con vencimiento (lo usa la ficha y Talento humano). */
export function CredentialForm({
  tone,
  kinds,
  initial,
  employees,
  onClose,
  onSaved,
}: {
  tone: Tone;
  kinds: Record<string, string>;
  initial?: Credential | null;
  employees?: Array<{ id: string; name: string }>;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [f, setF] = useState({
    employeeId: initial?.employeeId || "",
    kind: initial?.kind || "manipulacion",
    title: initial?.title || "",
    number: initial?.number || "",
    issuer: initial?.issuer || "",
    issuedOn: initial?.issuedOn || "",
    expiresOn: initial?.expiresOn || "",
    notes: initial?.notes || "",
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const cls = `w-full rounded-lg border px-3 py-2 text-sm focus:outline-none ${tone.field} ${tone.isLight ? "" : "[color-scheme:dark]"}`;
  const label = (t: string) => <span className={`block text-[11px] mb-1 ${tone.muted}`}>{t}</span>;
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => setF((x) => ({ ...x, [k]: e.target.value }));
  const save = async () => {
    if (employees && !initial && !f.employeeId) return setError("Elige la persona.");
    setBusy(true);
    setError(null);
    try {
      const payload = { ...f, title: f.title || kinds[f.kind], issuedOn: f.issuedOn || null, expiresOn: f.expiresOn || null, employeeId: f.employeeId || undefined };
      if (initial) await intranetFetch(`/api/ficha/credentials/${initial.id}`, { method: "PATCH", body: JSON.stringify(payload) });
      else await intranetFetch("/api/ficha/credentials", { method: "POST", body: JSON.stringify(payload) });
      onSaved();
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  };
  return (
    <Modal tone={tone} title={initial ? "Corregir documento" : "Agregar documento"} subtitle={employees ? "Queda verificado por ti y la persona recibe un aviso." : "Dirección lo revisa. Te avisamos 30 y 7 días antes de que venza."} onClose={onClose}>
      <div className="grid gap-3 sm:grid-cols-2">
        {employees && !initial && (
          <label className="block sm:col-span-2">
            {label("Persona")}
            <select value={f.employeeId} onChange={set("employeeId")} className={cls}>
              <option value="">Elige…</option>
              {employees.map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}
            </select>
          </label>
        )}
        <label className="block sm:col-span-2">
          {label("Tipo")}
          <select value={f.kind} onChange={set("kind")} className={cls}>
            {Object.entries(kinds).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </label>
        <label className="block sm:col-span-2">
          {label("Nombre (opcional)")}
          <input value={f.title} onChange={set("title")} placeholder={kinds[f.kind]} maxLength={140} className={cls} />
        </label>
        <label className="block">
          {label("Número")}
          <input value={f.number} onChange={set("number")} maxLength={60} className={cls} />
        </label>
        <label className="block">
          {label("Quién lo expide")}
          <input value={f.issuer} onChange={set("issuer")} maxLength={120} placeholder="Secretaría de Salud, SENA…" className={cls} />
        </label>
        <label className="block">
          {label("Fecha de expedición")}
          <input type="date" value={f.issuedOn} onChange={set("issuedOn")} className={cls} />
        </label>
        <label className="block">
          {label("Vence (si vence)")}
          <input type="date" value={f.expiresOn} onChange={set("expiresOn")} className={cls} />
        </label>
        <label className="block sm:col-span-2">
          {label("Notas")}
          <textarea value={f.notes} onChange={set("notes")} rows={2} maxLength={500} className={cls} />
        </label>
      </div>
      <p className={`text-[11px] ${tone.muted}`}>Después de guardarlo puedes adjuntar la foto o el PDF desde la lista.</p>
      {error && <p className="text-xs text-red-400">{error}</p>}
      <div className="flex justify-end gap-2">
        <button type="button" onClick={onClose} className={outline}>Cancelar</button>
        <button type="button" onClick={save} disabled={busy} className={primary}>
          {busy && <Loader2 className="w-4 h-4 animate-spin" />} Guardar
        </button>
      </div>
    </Modal>
  );
}

function HealthForm({ tone, ficha, onClose, onSaved }: { tone: Tone; ficha: Ficha; onClose: () => void; onSaved: () => void }) {
  const h = ficha.health;
  const [f, setF] = useState({ bloodType: h?.bloodType || "", allergies: h?.allergies || "", conditions: h?.conditions || "", medications: h?.medications || "", notes: h?.notes || "" });
  const [consent, setConsent] = useState(Boolean(h));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const cls = `w-full rounded-lg border px-3 py-2 text-sm focus:outline-none ${tone.field}`;
  const label = (t: string) => <span className={`block text-[11px] mb-1 ${tone.muted}`}>{t}</span>;
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => setF((x) => ({ ...x, [k]: e.target.value }));
  const save = async () => {
    setBusy(true);
    setError(null);
    try {
      await intranetFetch("/api/ficha/health", { method: "PUT", body: JSON.stringify({ ...f, consent }) });
      onSaved();
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  };
  return (
    <Modal tone={tone} title="Salud para emergencias" subtitle="Es opcional. Solo lo ven SG-SST y Sergio, y solo para atenderte si te pasa algo." onClose={onClose}>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block">
          {label("Tipo de sangre")}
          <select value={f.bloodType} onChange={set("bloodType")} className={cls}>
            <option value="">No sé / prefiero no decir</option>
            {ficha.bloodTypes.map((b) => <option key={b}>{b}</option>)}
          </select>
        </label>
        <label className="block">
          {label("Alergias")}
          <input value={f.allergies} onChange={set("allergies")} maxLength={400} placeholder="Medicamentos, alimentos, picaduras…" className={cls} />
        </label>
        <label className="block sm:col-span-2">
          {label("Condiciones que debamos saber")}
          <input value={f.conditions} onChange={set("conditions")} maxLength={400} placeholder="Asma, diabetes, epilepsia…" className={cls} />
        </label>
        <label className="block sm:col-span-2">
          {label("Medicamentos que tomas")}
          <input value={f.medications} onChange={set("medications")} maxLength={400} className={cls} />
        </label>
        <label className="block sm:col-span-2">
          {label("Otra indicación para una emergencia")}
          <textarea value={f.notes} onChange={set("notes")} rows={2} maxLength={400} className={cls} />
        </label>
      </div>
      <label className="flex items-start gap-2 text-xs leading-relaxed cursor-pointer">
        <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} className="mt-0.5 accent-[#A45D41]" />
        <span>
          Autorizo a Pazionart a guardar estos datos de salud, que son datos sensibles, solo para atenderme en una emergencia y para el SG-SST. Sé que no estoy obligado a darlos, que puedo cambiarlos o borrarlos cuando quiera y que solo los ven SG-SST y Sergio (Ley 1581 de 2012, art. 6).
        </span>
      </label>
      {error && <p className="text-xs text-red-400">{error}</p>}
      <div className="flex justify-end gap-2">
        <button type="button" onClick={onClose} className={outline}>Cancelar</button>
        <button type="button" onClick={save} disabled={busy || !consent} className={primary}>
          {busy && <Loader2 className="w-4 h-4 animate-spin" />} Guardar
        </button>
      </div>
    </Modal>
  );
}

/** El resto de la ficha: mi semana, dotación, documentos con vencimiento, prestaciones, descuentos y salud. */
export function MyFichaExtras({ tone, contractType }: { tone: Tone; contractType: string }) {
  const [ficha, setFicha] = useState<Ficha | null | undefined>(undefined);
  const [error, setError] = useState<string | null>(null);
  const [tick, setTick] = useState(0);
  const [modal, setModal] = useState<null | { kind: "cred"; cred: Credential | null } | { kind: "health" }>(null);
  const [openFiles, setOpenFiles] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  useEffect(() => {
    let active = true;
    const load = () =>
      intranetFetch<{ ficha: Ficha | null }>("/api/ficha/me")
        .then((d) => active && setFicha(d.ficha))
        .catch((e: Error) => active && setError(e.message));
    load();
    window.addEventListener(PAYROLL_CHANGED_EVENT, load);
    return () => {
      active = false;
      window.removeEventListener(PAYROLL_CHANGED_EVENT, load);
    };
  }, [tick]);
  if (error) return <div className="p-3 rounded-xl bg-red-500/12 border border-red-500/25 text-xs text-red-400">{error}</div>;
  if (ficha === undefined) return <Loader2 className="w-5 h-5 animate-spin text-[#8D996E]" />;
  if (!ficha) return null;
  const reload = () => {
    setModal(null);
    setTick((t) => t + 1);
    window.dispatchEvent(new Event("pz-talent-changed"));
  };
  const act = async (key: string, fn: () => Promise<unknown>) => {
    setBusy(key);
    try {
      await fn();
      reload();
    } catch (e) {
      alert((e as Error).message);
    } finally {
      setBusy(null);
    }
  };
  const tile = `rounded-2xl border p-4 ${tone.surface}`;
  const label = `text-[11px] uppercase tracking-wider ${tone.muted}`;
  const small = `text-[11px] ${tone.muted}`;
  const h2 = "text-sm font-semibold flex items-center gap-2";
  const today = ficha.today;
  const byDay = ficha.shifts.reduce<Record<string, Ficha["shifts"]>>((a, s) => ((a[s.date] ||= []).push(s), a), {});
  const weekHours = ficha.shifts.filter((s) => daysTo(today, s.date) < 7).reduce((a, s) => a + shiftHours(s), 0);
  const extras = ficha.novelties.filter((n) => n.unit === "h");
  const otherNovs = ficha.novelties.filter((n) => n.unit !== "h");
  const d = ficha.dotacion;
  const pendingAck = d.deliveries.filter((x) => !x.ackAt);
  const lastExam = ficha.exams[0];
  const examSoon = lastExam?.nextDue ? daysTo(today, lastExam.nextDue) : null;
  const quincena = (() => {
    const [y, m, q] = ficha.period.split("-");
    const month = new Date(`${y}-${m}-15T12:00:00Z`).toLocaleDateString("es-CO", { month: "long", timeZone: "UTC" });
    return `${q === "Q1" ? "1 al 15" : "16 al fin"} de ${month}`;
  })();

  return (
    <div className="space-y-8">
      {/* Mi semana */}
      <section id="mi-semana" className="scroll-mt-4 space-y-2">
        <p className={h2}><CalendarDays className="w-4 h-4 text-[#A45D41]" /> Mi semana</p>
        <div className="grid gap-3 lg:grid-cols-2">
          <div className={`${tile} space-y-2`}>
            <p className={label}>Próximos turnos{weekHours ? ` · ${weekHours.toLocaleString("es-CO", { maximumFractionDigits: 1 })} h estos 7 días` : ""}</p>
            {ficha.shifts.length === 0 ? (
              <p className={`text-sm ${tone.muted}`}>No tienes turnos publicados en los próximos 14 días.</p>
            ) : (
              Object.entries(byDay).map(([day, list]) => (
                <div key={day} className="flex items-start justify-between gap-3 text-sm">
                  <span>{day === today ? "Hoy" : daysTo(today, day) === 1 ? "Mañana" : weekday(day)}</span>
                  <span className="text-right tabular-nums">
                    {list.map((s, i) => (
                      <span key={i} className="block">
                        {s.start}–{s.end}
                        <span className={small}> · {s.area}{s.notes ? ` · ${s.notes}` : ""}</span>
                      </span>
                    ))}
                  </span>
                </div>
              ))
            )}
          </div>
          <div className={`${tile} space-y-2`}>
            <p className={label}>Esta quincena ({quincena})</p>
            {ficha.novelties.length === 0 ? (
              <p className={`text-sm ${tone.muted}`}>Sin horas extra, recargos ni novedades en esta quincena.</p>
            ) : (
              <>
                {extras.length > 0 && (
                  <p className="text-sm font-semibold inline-flex items-center gap-1.5">
                    <Clock className="w-4 h-4 text-[#8D996E]" />
                    {extras.filter((n) => n.status === "aprobada").reduce((a, n) => a + n.quantity, 0).toLocaleString("es-CO")} h de extras y recargos aprobadas
                  </p>
                )}
                {[...extras, ...otherNovs].map((n) => (
                  <div key={n.id} className="flex items-center justify-between gap-3 text-sm">
                    <span>
                      {n.label} <span className={small}>· {fmtDay(n.from)} · {n.unit === "$" ? formatCop(n.amount) : `${n.quantity.toLocaleString("es-CO")} ${n.unit === "h" ? "h" : "días"}`}</span>
                    </span>
                    <span className={`text-[11px] px-2 py-0.5 rounded-full shrink-0 ${(NOV_STATUS[n.status] || NOV_STATUS.pendiente).cls}`}>{(NOV_STATUS[n.status] || NOV_STATUS.pendiente).label}</span>
                  </div>
                ))}
              </>
            )}
          </div>
        </div>
      </section>

      {/* Dotación y EPP */}
      <section id="dotacion" className="scroll-mt-4 space-y-2">
        <p className={h2}><HardHat className="w-4 h-4 text-[#A45D41]" /> Dotación y elementos de protección</p>
        <div className={`${tile} space-y-3`}>
          {contractType === "prestacion" ? (
            <p className={`text-sm ${tone.muted}`}>Por tu contrato de prestación de servicios no aplica la dotación de ley; los elementos de protección que recibas aparecen aquí.</p>
          ) : !d.applies ? (
            <p className={`text-sm ${tone.muted}`}>La dotación de ley es para quien gana hasta 2 salarios mínimos; por tu salario no aplica. Los elementos de protección que recibas aparecen aquí.</p>
          ) : !d.eligible ? (
            <p className="text-sm">Tendrás derecho a dotación cuando cumplas 3 meses. Se entrega el 30 de abril, el 31 de agosto y el 20 de diciembre.</p>
          ) : !d.current ? (
            <p className="text-sm inline-flex items-start gap-2"><CalendarDays className="w-4 h-4 mt-0.5 shrink-0 text-[#8D996E]" /> La próxima entrega de dotación es antes del {fmtDay(d.next)}.</p>
          ) : d.current.delivered ? (
            <p className="text-sm inline-flex items-start gap-2"><CheckCircle2 className="w-4 h-4 mt-0.5 shrink-0 text-emerald-500" /> Ya recibiste la dotación de este periodo. La próxima es antes del {fmtDay(d.following)}.</p>
          ) : (
            <p className="text-sm inline-flex items-start gap-2"><AlertTriangle className="w-4 h-4 mt-0.5 shrink-0 text-[#E2B862]" /> Te toca dotación antes del {fmtDay(d.current.due)}. Si no la has recibido, habla con Dirección.</p>
          )}
          {d.deliveries.length > 0 && (
            <div className="space-y-2">
              {pendingAck.length > 0 && <p className="text-xs text-[#E2B862]">Confirma lo que recibiste: queda como constancia de la entrega.</p>}
              {d.deliveries.map((x) => (
                <div key={x.id} className="flex items-start justify-between gap-3 text-sm">
                  <span>
                    <span className="font-medium">{x.kind === "epp" ? "Elementos de protección" : "Dotación"}</span> <span className={small}>· {fmtDay(x.date)} · entregó {x.by}</span>
                    <span className={`block ${small}`}>{x.items}</span>
                  </span>
                  {x.ackAt ? (
                    <span className="text-[11px] text-emerald-500 inline-flex items-center gap-1 shrink-0"><CheckCircle2 className="w-3.5 h-3.5" /> Recibido</span>
                  ) : (
                    <button type="button" disabled={busy === x.id} onClick={() => act(x.id, () => intranetFetch(`/api/sst/deliveries/${x.id}/ack`, { method: "POST", body: "{}" }))} className={`${primary} shrink-0`}>
                      {busy === x.id && <Loader2 className="w-3.5 h-3.5 animate-spin" />} Lo recibí
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Documentos con vencimiento y exámenes */}
      <section id="vencimientos" className="scroll-mt-4 space-y-2">
        <div className="flex items-center justify-between gap-3">
          <p className={h2}><BadgeCheck className="w-4 h-4 text-[#A45D41]" /> Mis documentos y vencimientos</p>
          <button type="button" onClick={() => setModal({ kind: "cred", cred: null })} className={outline}>
            <Plus className="w-4 h-4" /> Agregar
          </button>
        </div>
        <div className={`${tile} divide-y divide-[#8D996E]/12 p-0`}>
          <div className="px-4 py-3 flex items-start justify-between gap-3 text-sm">
            <span className="inline-flex items-start gap-2">
              <Stethoscope className="w-4 h-4 mt-0.5 shrink-0 text-[#8D996E]" />
              <span>
                <span className="font-medium">Examen médico ocupacional</span>
                <span className={`block ${small}`}>
                  {lastExam
                    ? `${lastExam.kindLabel} del ${fmtDay(lastExam.date)} · ${EXAM_RESULT[lastExam.result] || lastExam.result}${lastExam.provider ? ` · ${lastExam.provider}` : ""}`
                    : "Todavía no hay exámenes registrados. Los registra SG-SST."}
                </span>
                {lastExam?.restrictions && <span className={`block ${small}`}>Recomendaciones: {lastExam.restrictions}</span>}
              </span>
            </span>
            {lastExam?.nextDue && examSoon !== null && (
              <span className={`text-[11px] px-2 py-0.5 rounded-full shrink-0 ${examSoon < 0 ? CRED_STATE.vencido.cls : examSoon <= 45 ? CRED_STATE.por_vencer.cls : CRED_STATE.vigente.cls}`}>
                {examSoon < 0 ? "Vencido" : `Próximo: ${fmtDay(lastExam.nextDue)}`}
              </span>
            )}
          </div>
          {ficha.credentials.length === 0 && (
            <p className={`px-4 py-3 text-sm ${tone.muted}`}>
              Agrega tu documento de identidad, el carné de manipulación de alimentos, cursos o licencias. Te avisamos antes de que venzan.
            </p>
          )}
          {ficha.credentials.map((c) => (
            <div key={c.id} className="px-4 py-3 space-y-2">
              <div className="flex items-start justify-between gap-3 text-sm">
                <span>
                  <span className="font-medium">{c.title}</span>
                  <span className={`block ${small}`}>
                    {[c.title !== c.kindLabel ? c.kindLabel : "", c.number && `N.º ${c.number}`, c.issuer, c.expiresOn ? `vence el ${fmtDay(c.expiresOn)}` : "no vence"].filter(Boolean).join(" · ")}
                  </span>
                  <span className={`block ${small}`}>{c.verifiedAt ? `Verificado por ${c.verifiedBy}` : "Sin verificar: Dirección lo revisa"}</span>
                </span>
                <span className={`text-[11px] px-2 py-0.5 rounded-full shrink-0 ${CRED_STATE[c.state].cls}`}>{CRED_STATE[c.state].label}</span>
              </div>
              <div className="flex flex-wrap gap-2">
                <button type="button" onClick={() => setOpenFiles(openFiles === c.id ? null : c.id)} className={outline}>
                  <Paperclip className="w-3.5 h-3.5" /> Archivo <ChevronDown className={`w-3.5 h-3.5 ${openFiles === c.id ? "rotate-180" : ""}`} />
                </button>
                <button type="button" onClick={() => setModal({ kind: "cred", cred: c })} className={outline}>
                  <Pencil className="w-3.5 h-3.5" /> {c.state === "vigente" ? "Corregir" : "Renovar"}
                </button>
                <button
                  type="button"
                  disabled={busy === c.id}
                  onClick={() => confirm(`¿Quitar «${c.title}» de tu ficha?`) && act(c.id, () => intranetFetch(`/api/ficha/credentials/${c.id}`, { method: "DELETE" }))}
                  className={`${outline} text-red-400`}
                >
                  <Trash2 className="w-3.5 h-3.5" /> Quitar
                </button>
              </div>
              {openFiles === c.id && <Attachments kind="credential" entityId={c.id} isLight={tone.isLight} title="Foto o PDF" hint="Sube la foto o el PDF del documento." />}
            </div>
          ))}
        </div>
      </section>

      {/* Prestaciones y descuentos */}
      {contractType !== "prestacion" && <MyBenefitsCard tone={tone} />}
      {ficha.deductions.items.length > 0 && (
        <section className="space-y-2">
          <p className={h2}><Wallet className="w-4 h-4 text-[#A45D41]" /> Anticipos, préstamos y descuentos de {ficha.deductions.year}</p>
          <div className={`${tile} space-y-1.5`}>
            {ficha.deductions.items.map((x, i) => (
              <div key={i} className="flex items-center justify-between gap-3 text-sm">
                <span>
                  {x.label} <span className={small}>· {fmtDay(x.date)}</span>
                </span>
                <span className="tabular-nums inline-flex items-center gap-2">
                  {formatCop(x.amount)}
                  {x.status !== "aprobada" && <span className={`text-[11px] px-2 py-0.5 rounded-full ${(NOV_STATUS[x.status] || NOV_STATUS.pendiente).cls}`}>{(NOV_STATUS[x.status] || NOV_STATUS.pendiente).label}</span>}
                </span>
              </div>
            ))}
            <p className="flex justify-between gap-3 text-sm font-semibold pt-1.5 border-t border-[#8D996E]/12">
              <span>Descontado en el año</span>
              <span className="tabular-nums">{formatCop(ficha.deductions.total)}</span>
            </p>
          </div>
        </section>
      )}

      {/* Salud para emergencias */}
      <section id="salud" className="scroll-mt-4 space-y-2">
        <div className="flex items-center justify-between gap-3">
          <p className={h2}><HeartPulse className="w-4 h-4 text-[#A45D41]" /> Salud para emergencias</p>
          <button type="button" onClick={() => setModal({ kind: "health" })} className={outline}>
            <Pencil className="w-3.5 h-3.5" /> {ficha.health ? "Cambiar" : "Agregar"}
          </button>
        </div>
        <div className={`${tile} space-y-2`}>
          {ficha.health ? (
            <>
              <div className="grid gap-2 sm:grid-cols-2 text-sm">
                {[
                  ["Tipo de sangre", ficha.health.bloodType],
                  ["Alergias", ficha.health.allergies],
                  ["Condiciones", ficha.health.conditions],
                  ["Medicamentos", ficha.health.medications],
                  ["Otra indicación", ficha.health.notes],
                ]
                  .filter(([, v]) => v)
                  .map(([k, v]) => (
                    <p key={k}>
                      <span className={small}>{k}</span>
                      <span className="block font-medium">{v}</span>
                    </p>
                  ))}
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className={`${small} inline-flex items-center gap-1`}><ShieldCheck className="w-3.5 h-3.5" /> Autorizaste el {fmtDay(ficha.health.consentAt)} · solo lo ven SG-SST y Sergio</p>
                <button
                  type="button"
                  disabled={busy === "health"}
                  onClick={() => confirm("¿Borrar tus datos de salud y retirar la autorización?") && act("health", () => intranetFetch("/api/ficha/health", { method: "DELETE" }))}
                  className={`${outline} text-red-400`}
                >
                  <Trash2 className="w-3.5 h-3.5" /> Borrar
                </button>
              </div>
            </>
          ) : (
            <p className={`text-sm ${tone.muted}`}>
              Opcional: tu tipo de sangre, alergias o condiciones para que te atiendan bien si te pasa algo en el trabajo. Solo lo ven SG-SST y Sergio.
            </p>
          )}
        </div>
      </section>

      {modal?.kind === "cred" && <CredentialForm tone={tone} kinds={ficha.credentialKinds} initial={modal.cred} onClose={() => setModal(null)} onSaved={reload} />}
      {modal?.kind === "health" && <HealthForm tone={tone} ficha={ficha} onClose={() => setModal(null)} onSaved={reload} />}
    </div>
  );
}
