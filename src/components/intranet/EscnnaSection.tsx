"use client";

import Bold from "./Bold";
import { useEffect, useState } from "react";
import { AlertTriangle, CheckCircle2, Loader2, Plus, ShieldAlert } from "lucide-react";
import { getTodayBogota, intranetFetch } from "@/lib/intranet";
import Attachments from "./Attachments";

interface Tone {
  isLight: boolean;
  surface: string;
  muted: string;
  field: string;
}
type Row = Record<string, string | number | null>;
interface CodeInfo {
  id: string;
  version: number;
  content: string;
  adoptedOn: string;
  adoptedBy?: string;
}
interface MeData {
  manager: boolean;
  authorities: Record<string, string>;
  code: CodeInfo | null;
  signed: boolean;
  signedAt: string | null;
  myCases: Row[];
}
interface Signature {
  id: string;
  name: string;
  jobTitle: string;
  signed: boolean;
  signedAt: string | null;
  hasAccount: boolean;
}
interface AdminData {
  today: string;
  authorities: Record<string, string>;
  defaultCode: string;
  versions: Array<{ version: number; adopted_on: string; adopted_by_name: string }>;
  code: CodeInfo | null;
  signatures: Signature[];
  signedCount: number;
  teamCount: number;
  trainings: Row[];
  cases: Row[];
  alerts: Array<{ level: "red" | "amber"; text: string; ref?: string }>;
}

const TABS = [
  { id: "resumen", label: "Resumen" },
  { id: "codigo", label: "Código de conducta" },
  { id: "capacitaciones", label: "Capacitaciones" },
  { id: "casos", label: "Casos" },
] as const;
type TabId = (typeof TABS)[number]["id"];

const btn = "inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold cursor-pointer disabled:opacity-50";
const primary = `${btn} bg-[#A45D41] hover:bg-[#bd7356] text-[#F5F2ED]`;
const outline = `${btn} border border-[#8D996E]/30`;
const fmt = (iso: string | number | null) => (iso ? new Date(String(iso).slice(0, 10) + "T12:00:00Z").toLocaleDateString("es-CO", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }) : "—");
const CASE_STATUS: Record<string, [string, string]> = {
  abierto: ["Abierto", "text-amber-500"],
  reportado: ["Reportado a autoridades", "text-sky-400"],
  cerrado: ["Cerrado", "text-emerald-500"],
};

function Field({ label, muted, children, wide }: { label: string; muted: string; children: React.ReactNode; wide?: boolean }) {
  return (
    <label className={`block ${wide ? "sm:col-span-2" : ""}`}>
      <span className={`block text-[11px] mb-1 ${muted}`}>{label}</span>
      {children}
    </label>
  );
}

function Modal({ title, tone, onClose, children }: { title: string; tone: Tone; onClose: () => void; children: React.ReactNode }) {
  return (
    <div className="fixed inset-0 z-[120] flex items-start sm:items-center justify-center p-3 bg-black/60 backdrop-blur-sm" role="dialog" aria-modal="true" aria-label={title} onClick={onClose}>
      <div onClick={(e) => e.stopPropagation()} className={`w-full max-w-2xl max-h-[92vh] overflow-y-auto rounded-2xl border p-5 space-y-3 ${tone.isLight ? "bg-[#FBFAF6] border-[#1A2219]/10 text-[#1A2219]" : "bg-[#151D14] border-[#8D996E]/20 text-[#F5F2ED]"}`}>
        <div className="flex items-start justify-between gap-3">
          <p className="text-base font-semibold">{title}</p>
          <button type="button" onClick={onClose} className={`text-sm cursor-pointer ${tone.muted}`} aria-label="Cerrar">✕</button>
        </div>
        {children}
      </div>
    </div>
  );
}

function useSave(onDone: () => void) {
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const save = async (path: string, method: string, body: unknown) => {
    setBusy(true);
    setError(null);
    try {
      await intranetFetch(path, { method, body: JSON.stringify(body) });
      onDone();
      return true;
    } catch (e) {
      setError((e as Error).message);
      return false;
    } finally {
      setBusy(false);
    }
  };
  return { error, busy, save };
}

export default function EscnnaSection({ isLight, canManage }: { isLight: boolean; canManage: boolean }) {
  const tone: Tone = {
    isLight,
    surface: isLight ? "bg-white border-[#1A2219]/10 text-[#1A2219]" : "bg-[#1B251A] border-[#8D996E]/15 text-[#F5F2ED]",
    muted: isLight ? "text-[#1A2219]/60" : "text-[#F5F2ED]/55",
    field: isLight ? "bg-white border-[#1A2219]/15 text-[#1A2219]" : "bg-[#0F150E] border-[#8D996E]/20 text-[#F5F2ED]",
  };
  const field = `w-full rounded-lg border px-3 py-2 text-sm focus:outline-none ${tone.field} ${isLight ? "" : "[color-scheme:dark]"}`;
  const [tab, setTab] = useState<TabId>("resumen");
  const [tick, setTick] = useState(0);
  const [me, setMe] = useState<MeData | null>(null);
  const [admin, setAdmin] = useState<{ data: AdminData | null; error: string | null }>({ data: null, error: null });
  const [reporting, setReporting] = useState(false);
  const refresh = () => setTick((t) => t + 1);

  useEffect(() => {
    let on = true;
    intranetFetch<MeData>("/api/escnna/me").then((d) => on && setMe(d)).catch(() => on && setMe(null));
    if (canManage) {
      intranetFetch<AdminData>("/api/escnna")
        .then((d) => on && setAdmin({ data: d, error: null }))
        .catch((e: Error) => on && setAdmin({ data: null, error: e.message }));
    }
    return () => { on = false; };
  }, [tick, canManage]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl sm:text-4xl">Prevención de la ESCNNA</h1>
          <p className={`text-sm mt-1 ${tone.muted}`}>
            Explotación y abuso sexual de niñas, niños y adolescentes. Ley 1336 de 2009 y Resolución 3840 de 2009: código de conducta, compromiso del equipo, capacitación y reporte a las autoridades.
          </p>
        </div>
        <button type="button" onClick={() => setReporting(true)} className={`${primary} shrink-0`}>
          <ShieldAlert className="w-4 h-4" /> Reportar un caso
        </button>
      </div>

      <SignBanner tone={tone} field={field} me={me} refresh={refresh} />

      {!canManage && <PublicCode tone={tone} me={me} />}

      {canManage && (
        <>
          <div className="flex gap-1 overflow-x-auto border-b border-[#8D996E]/20">
            {TABS.map((t) => (
              <button key={t.id} type="button" onClick={() => setTab(t.id)} className={`px-3.5 py-2 text-sm font-semibold whitespace-nowrap border-b-2 -mb-px cursor-pointer ${tab === t.id ? "border-[#A45D41] text-[#A45D41]" : `border-transparent ${tone.muted}`}`}>
                {t.label}
              </button>
            ))}
          </div>
          {admin.error && <p className="text-sm text-red-400">{admin.error}</p>}
          {!admin.data && !admin.error && <Loader2 className="w-5 h-5 animate-spin text-[#8D996E]" />}
          {admin.data && (
            <>
              {tab === "resumen" && <SummaryTab tone={tone} d={admin.data} />}
              {tab === "codigo" && <CodeTab tone={tone} field={field} d={admin.data} refresh={refresh} />}
              {tab === "capacitaciones" && <TrainingsTab tone={tone} field={field} d={admin.data} refresh={refresh} />}
              {tab === "casos" && <CasesTab tone={tone} field={field} d={admin.data} refresh={refresh} />}
            </>
          )}
        </>
      )}

      {reporting && <ReportModal tone={tone} field={field} authorities={me?.authorities || {}} onClose={() => setReporting(false)} onDone={() => { setReporting(false); refresh(); }} />}
    </div>
  );
}

function SignBanner({ tone, field, me, refresh }: { tone: Tone; field: string; me: MeData | null; refresh: () => void }) {
  const [doc, setDoc] = useState("");
  const { error, busy, save } = useSave(refresh);
  if (!me) return null;
  if (!me.code) {
    return <div className={`rounded-2xl border p-4 text-sm ${tone.surface}`}><AlertTriangle className="inline w-4 h-4 text-amber-500 mr-1.5" />Todavía no hay un código de conducta publicado.</div>;
  }
  if (me.signed) {
    return <div className="rounded-2xl border border-emerald-500/25 bg-emerald-500/10 p-4 text-sm text-emerald-600"><CheckCircle2 className="inline w-4 h-4 mr-1.5" />Aceptaste el código de conducta (v{me.code.version}) el {fmt(me.signedAt)}.</div>;
  }
  return (
    <div className={`rounded-2xl border p-4 space-y-3 ${tone.surface}`}>
      <p className="text-sm font-semibold">Debes aceptar el código de conducta</p>
      <p className={`text-xs ${tone.muted}`}>Léelo abajo. Al escribir tu número de documento y aceptar, queda tu compromiso firmado.</p>
      <div className="flex flex-col sm:flex-row gap-2 sm:items-end">
        <label className="block flex-1">
          <span className={`block text-[11px] mb-1 ${tone.muted}`}>Tu número de documento</span>
          <input value={doc} onChange={(e) => setDoc(e.target.value)} className={field} placeholder="Cédula" />
        </label>
        <button type="button" disabled={busy || doc.trim().length < 4} onClick={() => void save("/api/escnna/sign", "POST", { docNumber: doc })} className={primary}>
          {busy && <Loader2 className="w-3.5 h-3.5 animate-spin" />} Leí y acepto el código
        </button>
      </div>
      {error && <p className="text-xs text-red-400">{error}</p>}
      {me.code.content && <pre className={`whitespace-pre-wrap text-xs leading-relaxed mt-1 ${tone.muted}`}>{me.code.content}</pre>}
    </div>
  );
}

function PublicCode({ tone, me }: { tone: Tone; me: MeData | null }) {
  if (!me?.code || !me.signed) return null;
  return (
    <div className={`rounded-2xl border p-4 ${tone.surface}`}>
      <p className="text-sm font-semibold mb-2">Código de conducta (v{me.code.version})</p>
      <pre className={`whitespace-pre-wrap text-xs leading-relaxed ${tone.muted}`}>{me.code.content}</pre>
    </div>
  );
}

function SummaryTab({ tone, d }: { tone: Tone; d: AdminData }) {
  const cards = [
    ["Código de conducta", d.code ? `v${d.code.version}` : "Sin publicar"],
    ["Equipo que aceptó", `${d.signedCount} de ${d.teamCount}`],
    ["Capacitaciones", String(d.trainings.length)],
    ["Casos registrados", String(d.cases.length)],
  ];
  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {cards.map(([l, v]) => (
          <div key={l} className={`rounded-2xl border p-4 ${tone.surface}`}>
            <p className={`text-[11px] uppercase tracking-wider ${tone.muted}`}>{l}</p>
            <p className="text-2xl font-semibold mt-1">{v}</p>
          </div>
        ))}
      </div>
      <div className={`rounded-2xl border p-4 space-y-2 ${tone.surface}`}>
        <p className="text-sm font-semibold">Pendientes</p>
        {d.alerts.length === 0 && <p className="text-xs flex items-center gap-1.5 text-emerald-500"><CheckCircle2 className="w-4 h-4" /> Todo al día.</p>}
        {d.alerts.map((a, i) => (
          <p key={i} className={`text-xs flex items-start gap-1.5 ${a.level === "red" ? "text-red-400" : "text-amber-500"}`}>
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" /> {a.text}
          </p>
        ))}
      </div>
    </div>
  );
}

function CodeTab({ tone, field, d, refresh }: { tone: Tone; field: string; d: AdminData; refresh: () => void }) {
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState(d.code?.content || d.defaultCode);
  const { error, busy, save } = useSave(() => { setEditing(false); refresh(); });
  return (
    <div className="space-y-5">
      <div className={`rounded-2xl border p-4 space-y-3 ${tone.surface}`}>
        <div className="flex items-center justify-between gap-3">
          <p className="text-sm font-semibold">{d.code ? `Código vigente (v${d.code.version}, adoptado el ${fmt(d.code.adoptedOn)})` : "Aún no has publicado el código"}</p>
          <button type="button" onClick={() => { setText(d.code?.content || d.defaultCode); setEditing(true); }} className={outline}>
            {d.code ? "Publicar nueva versión" : "Publicar código"}
          </button>
        </div>
        {d.code ? <pre className={`whitespace-pre-wrap text-xs leading-relaxed ${tone.muted}`}>{d.code.content}</pre> : <p className={`text-xs ${tone.muted}`}>Al publicarlo, todo el equipo deberá aceptarlo. Puedes partir de un modelo ya redactado.</p>}
      </div>

      <div className={`rounded-2xl border p-4 ${tone.surface}`}>
        <p className="text-sm font-semibold mb-3">Compromiso del equipo ({d.signedCount}/{d.teamCount})</p>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead><tr className={`text-left ${tone.muted}`}><th className="font-medium py-1">Persona</th><th className="font-medium">Cargo</th><th className="font-medium">Estado</th></tr></thead>
            <tbody>
              {d.signatures.map((s) => (
                <tr key={s.id} className="border-t border-[#8D996E]/12">
                  <td className="py-2">{s.name}</td>
                  <td className={tone.muted}>{s.jobTitle || "—"}</td>
                  <td>{s.signed ? <span className="text-emerald-500">Aceptó el {fmt(s.signedAt)}</span> : s.hasAccount ? <span className="text-amber-500">Pendiente</span> : <span className={tone.muted}>Sin cuenta</span>}</td>
                </tr>
              ))}
              {d.signatures.length === 0 && <tr><td colSpan={3} className={`py-3 text-xs ${tone.muted}`}>No hay personas activas en las fichas laborales.</td></tr>}
            </tbody>
          </table>
        </div>
      </div>

      {editing && (
        <Modal title={d.code ? "Nueva versión del código" : "Publicar código de conducta"} tone={tone} onClose={() => setEditing(false)}>
          <p className={`text-xs ${tone.muted}`}>Al publicar, el equipo deberá volver a aceptarlo.</p>
          <textarea value={text} onChange={(e) => setText(e.target.value)} rows={16} className={`${field} font-mono text-xs leading-relaxed`} />
          {error && <p className="text-xs text-red-400">{error}</p>}
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setEditing(false)} className={outline}>Cancelar</button>
            <button type="button" disabled={busy || text.trim().length < 40} onClick={() => void save("/api/escnna/code", "POST", { content: text })} className={primary}>
              {busy && <Loader2 className="w-3.5 h-3.5 animate-spin" />} Publicar
            </button>
          </div>
        </Modal>
      )}
    </div>
  );
}

function TrainingsTab({ tone, field, d, refresh }: { tone: Tone; field: string; d: AdminData; refresh: () => void }) {
  const [adding, setAdding] = useState(false);
  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <button type="button" onClick={() => setAdding(true)} className={primary}><Plus className="w-4 h-4" /> Registrar capacitación</button>
      </div>
      {d.trainings.length === 0 && <p className={`text-sm ${tone.muted}`}>Aún no hay capacitaciones registradas. Capacita al equipo al menos una vez al año.</p>}
      {d.trainings.map((t) => (
        <div key={String(t.id)} className={`rounded-2xl border p-4 space-y-2 ${tone.surface}`}>
          <div className="flex items-center justify-between gap-3">
            <p className="text-sm font-semibold">{String(t.topic)}</p>
            <span className={`text-xs ${tone.muted}`}>{fmt(t.training_date)}</span>
          </div>
          {t.facilitator ? <p className={`text-xs ${tone.muted}`}>Facilita: {String(t.facilitator)}</p> : null}
          {t.attendees ? <p className="text-xs">Asistentes: {String(t.attendees)}</p> : null}
          {t.notes ? <p className={`text-xs ${tone.muted}`}>{String(t.notes)}</p> : null}
          <details>
            <summary className={`cursor-pointer text-xs ${tone.muted}`}>Material y soportes</summary>
            <div className="pt-2"><Attachments kind="escnna" entityId={String(t.id)} isLight={tone.isLight} title="Material, listas de asistencia y fotos" /></div>
          </details>
        </div>
      ))}
      {adding && <TrainingModal tone={tone} field={field} onClose={() => setAdding(false)} onDone={() => { setAdding(false); refresh(); }} />}
    </div>
  );
}

function TrainingModal({ tone, field, onClose, onDone }: { tone: Tone; field: string; onClose: () => void; onDone: () => void }) {
  const [f, setF] = useState({ topic: "", trainingDate: getTodayBogota(), facilitator: "", attendees: "", notes: "" });
  const { error, busy, save } = useSave(onDone);
  return (
    <Modal title="Registrar capacitación" tone={tone} onClose={onClose}>
      <div className="grid sm:grid-cols-2 gap-3">
        <Field label="Tema" muted={tone.muted} wide><input value={f.topic} onChange={(e) => setF({ ...f, topic: e.target.value })} className={field} placeholder="Prevención de ESCNNA e inducción al código" /></Field>
        <Field label="Fecha" muted={tone.muted}><input type="date" value={f.trainingDate} onChange={(e) => setF({ ...f, trainingDate: e.target.value })} className={field} /></Field>
        <Field label="Quién la dio" muted={tone.muted}><input value={f.facilitator} onChange={(e) => setF({ ...f, facilitator: e.target.value })} className={field} placeholder="Nombre o entidad" /></Field>
        <Field label="Asistentes" muted={tone.muted} wide><input value={f.attendees} onChange={(e) => setF({ ...f, attendees: e.target.value })} className={field} placeholder="Nombres de quienes asistieron" /></Field>
        <Field label="Notas" muted={tone.muted} wide><textarea value={f.notes} onChange={(e) => setF({ ...f, notes: e.target.value })} rows={2} className={field} /></Field>
      </div>
      {error && <p className="text-xs text-red-400">{error}</p>}
      <div className="flex justify-end gap-2">
        <button type="button" onClick={onClose} className={outline}>Cancelar</button>
        <button type="button" disabled={busy || f.topic.trim().length < 3 || !f.trainingDate} onClick={() => void save("/api/escnna/trainings", "POST", f)} className={primary}>
          {busy && <Loader2 className="w-3.5 h-3.5 animate-spin" />} Guardar
        </button>
      </div>
    </Modal>
  );
}

function CasesTab({ tone, field, d, refresh }: { tone: Tone; field: string; d: AdminData; refresh: () => void }) {
  const [open, setOpen] = useState<Row | null>(null);
  return (
    <div className="space-y-4">
      <p className={`text-xs ${tone.muted}`}>Información reservada. Cada caso debe reportarse a las autoridades y guardarse como evidencia.</p>
      {d.cases.length === 0 && <p className={`text-sm ${tone.muted}`}>No hay casos registrados.</p>}
      {d.cases.map((c) => {
        const st = CASE_STATUS[String(c.status)] || CASE_STATUS.abierto;
        return (
          <button key={String(c.id)} type="button" onClick={() => setOpen(c)} className={`w-full text-left rounded-2xl border p-4 space-y-1 cursor-pointer ${tone.surface}`}>
            <div className="flex items-center justify-between gap-3">
              <p className="text-sm font-semibold">Caso del {fmt(c.occurred_at)}{c.place ? ` · ${String(c.place)}` : ""}</p>
              <span className={`text-xs font-semibold ${st[1]}`}>{st[0]}</span>
            </div>
            <p className={`text-xs line-clamp-2 ${tone.muted}`}><Bold text={String(c.description)} /></p>
            {!c.reported_on && <p className="text-[11px] text-red-400">Sin reportar a las autoridades</p>}
          </button>
        );
      })}
      {open && <CaseModal tone={tone} field={field} authorities={d.authorities} c={open} onClose={() => setOpen(null)} onDone={() => { setOpen(null); refresh(); }} />}
    </div>
  );
}

function CaseModal({ tone, field, authorities, c, onClose, onDone }: { tone: Tone; field: string; authorities: Record<string, string>; c: Row; onClose: () => void; onDone: () => void }) {
  const [f, setF] = useState({
    status: String(c.status || "abierto"),
    authority: String(c.authority || ""),
    authorityRef: String(c.authority_ref || ""),
    reportedOn: String(c.reported_on || ""),
    actions: String(c.actions || ""),
    place: String(c.place || ""),
  });
  const { error, busy, save } = useSave(onDone);
  return (
    <Modal title={`Caso del ${fmt(c.occurred_at)}`} tone={tone} onClose={onClose}>
      <p className={`text-xs whitespace-pre-wrap ${tone.muted}`}><Bold text={String(c.description)} /></p>
      <p className={`text-[11px] ${tone.muted}`}>Reportado por {String(c.reported_by_name)}.</p>
      <div className="grid sm:grid-cols-2 gap-3">
        <Field label="Lugar" muted={tone.muted}><input value={f.place} onChange={(e) => setF({ ...f, place: e.target.value })} className={field} /></Field>
        <Field label="Estado" muted={tone.muted}>
          <select value={f.status} onChange={(e) => setF({ ...f, status: e.target.value })} className={field}>
            <option value="abierto">Abierto</option>
            <option value="reportado">Reportado a autoridades</option>
            <option value="cerrado">Cerrado</option>
          </select>
        </Field>
        <Field label="Autoridad notificada" muted={tone.muted}>
          <select value={f.authority} onChange={(e) => setF({ ...f, authority: e.target.value })} className={field}>
            <option value="">Sin reportar</option>
            {Object.entries(authorities).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </Field>
        <Field label="Radicado o referencia" muted={tone.muted}><input value={f.authorityRef} onChange={(e) => setF({ ...f, authorityRef: e.target.value })} className={field} placeholder="N.º de radicado" /></Field>
        <Field label="Fecha del reporte" muted={tone.muted}><input type="date" value={f.reportedOn} onChange={(e) => setF({ ...f, reportedOn: e.target.value })} className={field} /></Field>
        <Field label="Acciones tomadas" muted={tone.muted} wide><textarea value={f.actions} onChange={(e) => setF({ ...f, actions: e.target.value })} rows={3} className={field} /></Field>
      </div>
      <Attachments kind="escnna" entityId={String(c.id)} isLight={tone.isLight} title="Evidencia y soportes del reporte" />
      {error && <p className="text-xs text-red-400">{error}</p>}
      <div className="flex justify-end gap-2">
        <button type="button" onClick={onClose} className={outline}>Cerrar</button>
        <button type="button" disabled={busy} onClick={() => void save(`/api/escnna/cases/${String(c.id)}`, "PATCH", f)} className={primary}>
          {busy && <Loader2 className="w-3.5 h-3.5 animate-spin" />} Guardar
        </button>
      </div>
    </Modal>
  );
}

function ReportModal({ tone, field, onClose, onDone }: { tone: Tone; field: string; authorities: Record<string, string>; onClose: () => void; onDone: () => void }) {
  const now = new Date();
  const localNow = new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
  const [f, setF] = useState({ occurredAt: localNow, place: "", description: "" });
  const { error, busy, save } = useSave(onDone);
  return (
    <Modal title="Reportar un caso (reservado)" tone={tone} onClose={onClose}>
      <p className={`text-xs ${tone.muted}`}>Solo lo verá quien administra la prevención de ESCNNA. Si hay un menor en riesgo inmediato, llama también a la Policía (123) o a la Línea 122.</p>
      <div className="grid sm:grid-cols-2 gap-3">
        <Field label="¿Cuándo?" muted={tone.muted}><input type="datetime-local" value={f.occurredAt} onChange={(e) => setF({ ...f, occurredAt: e.target.value })} className={field} /></Field>
        <Field label="¿Dónde?" muted={tone.muted}><input value={f.place} onChange={(e) => setF({ ...f, place: e.target.value })} className={field} placeholder="Recepción, chalet, parqueadero…" /></Field>
        <Field label="¿Qué viste?" muted={tone.muted} wide><textarea value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} rows={4} className={field} placeholder="Cuéntalo con el mayor detalle posible." /></Field>
      </div>
      {error && <p className="text-xs text-red-400">{error}</p>}
      <div className="flex justify-end gap-2">
        <button type="button" onClick={onClose} className={outline}>Cancelar</button>
        <button type="button" disabled={busy || f.description.trim().length < 10} onClick={() => void save("/api/escnna/report", "POST", f)} className={primary}>
          {busy && <Loader2 className="w-3.5 h-3.5 animate-spin" />} Enviar reporte
        </button>
      </div>
    </Modal>
  );
}
