"use client";

import { useEffect, useState } from "react";
import { AlertTriangle, CheckCircle2, Loader2, Plus } from "lucide-react";
import { getTodayBogota, intranetFetch } from "@/lib/intranet";
import { HealthAdmin } from "./FichaAdmin";
import Attachments from "./Attachments";

interface Tone {
  isLight: boolean;
  surface: string;
  muted: string;
  field: string;
}
type Row = Record<string, string | number | null>;
interface SstData {
  year: number;
  today: string;
  kinds: Record<string, string>;
  hazardClasses: string[];
  examKinds: Record<string, string>;
  bodies: Record<string, string>;
  activities: Row[];
  risks: Row[];
  incidents: Row[];
  exams: Row[];
  deliveries: Row[];
  meetings: Row[];
  standards: Array<{ key: string; label: string; status: string; notes: string; updatedBy: string; updatedAt: string }>;
  compliance: number;
  employees: Array<{ id: string; name: string; area: string; jobTitle: string }>;
  indicators: Array<{ month: string; workers: number; accidents: number; frequency: number; severity: number; fatal: number; disease: number; incidence: number; absenteeism: number }>;
  dotacion: Array<{ deadline: string; eligible: number; pending: string[] }>;
  alerts: Array<{ level: "red" | "amber"; text: string; ref?: string }>;
}
interface MeData {
  kinds: Record<string, string>;
  reports: Row[];
  deliveries: Row[];
  manager: boolean;
}

const TABS = [
  { id: "resumen", label: "Resumen" },
  { id: "reportes", label: "Accidentes e incidentes" },
  { id: "plan", label: "Plan anual" },
  { id: "peligros", label: "Matriz de peligros" },
  { id: "examenes", label: "Exámenes médicos" },
  { id: "entregas", label: "Dotación y EPP" },
  { id: "comites", label: "Comités" },
  { id: "estandares", label: "Estándares mínimos" },
  { id: "salud", label: "Salud para emergencias" },
  { id: "mio", label: "Reportar" },
] as const;
type TabId = (typeof TABS)[number]["id"];
const btn = "inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold cursor-pointer disabled:opacity-50";
const primary = `${btn} bg-[#A45D41] hover:bg-[#bd7356] text-[#F5F2ED]`;
const outline = `${btn} border border-[#8D996E]/30`;
const fmt = (iso: string | number | null) => (iso ? new Date(String(iso).slice(0, 10) + "T12:00:00Z").toLocaleDateString("es-CO", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }) : "—");
const LEVEL_CLS: Record<string, string> = { I: "bg-red-500/20 text-red-400", II: "bg-orange-500/20 text-orange-400", III: "bg-amber-500/15 text-amber-500", IV: "bg-emerald-500/15 text-emerald-500" };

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

/** Formulario simple: guarda con POST/PATCH/PUT y avisa el error. */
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

export default function SstSection({ isLight, canManage }: { isLight: boolean; canManage: boolean }) {
  const tone: Tone = {
    isLight,
    surface: isLight ? "bg-white border-[#1A2219]/10 text-[#1A2219]" : "bg-[#1B251A] border-[#8D996E]/15 text-[#F5F2ED]",
    muted: isLight ? "text-[#1A2219]/60" : "text-[#F5F2ED]/55",
    field: isLight ? "bg-white border-[#1A2219]/15 text-[#1A2219]" : "bg-[#0F150E] border-[#8D996E]/20 text-[#F5F2ED]",
  };
  const field = `w-full rounded-lg border px-3 py-2 text-sm focus:outline-none ${tone.field} ${isLight ? "" : "[color-scheme:dark]"}`;
  const [tab, setTab] = useState<TabId>(canManage ? "resumen" : "mio");
  const [year, setYear] = useState(Number(getTodayBogota().slice(0, 4)));
  const [tick, setTick] = useState(0);
  const [loaded, setLoaded] = useState<{ key: string; data: SstData | null; error: string | null } | null>(null);
  const key = `${year}|${tick}`;
  useEffect(() => {
    if (!canManage) return;
    let active = true;
    intranetFetch<SstData>(`/api/sst?year=${year}`)
      .then((d) => active && setLoaded({ key: `${year}|${tick}`, data: d, error: null }))
      .catch((e: Error) => active && setLoaded({ key: `${year}|${tick}`, data: null, error: e.message }));
    return () => {
      active = false;
    };
  }, [year, tick, canManage]);
  const data = loaded?.data || null;
  const refresh = () => setTick((t) => t + 1);
  const tabs = canManage ? TABS : TABS.filter((t) => t.id === "mio");

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl sm:text-4xl">Seguridad y salud en el trabajo</h1>
          <p className={`text-sm mt-1 ${tone.muted}`}>
            {canManage
              ? "SG-SST según el Decreto 1072 de 2015 y la Resolución 0312 de 2019: plan, peligros, accidentes, exámenes, dotación, comités e indicadores. Los registros se guardan 20 años."
              : "Reporta cualquier accidente, casi accidente o algo inseguro que veas, y confirma la dotación o los elementos de protección que recibas."}
          </p>
        </div>
        {canManage && (
          <label className="block shrink-0">
            <span className={`block text-[11px] mb-1 ${tone.muted}`}>Año</span>
            <select value={year} onChange={(e) => setYear(Number(e.target.value))} className={field}>
              {[year + 1, year, year - 1, year - 2].map((y) => <option key={y}>{y}</option>)}
            </select>
          </label>
        )}
      </div>
      {tabs.length > 1 && (
        <div className="flex gap-1 overflow-x-auto border-b border-[#8D996E]/20">
          {tabs.map((t) => (
            <button key={t.id} type="button" onClick={() => setTab(t.id)} className={`px-3.5 py-2 text-sm font-semibold whitespace-nowrap border-b-2 -mb-px cursor-pointer ${tab === t.id ? "border-[#A45D41] text-[#A45D41]" : `border-transparent ${tone.muted}`}`}>
              {t.label}
            </button>
          ))}
        </div>
      )}
      {tab === "mio" && <MyTab tone={tone} field={field} />}
      {tab === "salud" && canManage && <HealthAdmin tone={tone} />}
      {canManage && tab !== "mio" && tab !== "salud" && loaded?.error && <p className="text-sm text-red-400">{loaded.error}</p>}
      {canManage && tab !== "mio" && tab !== "salud" && !data && !loaded?.error && <Loader2 className="w-5 h-5 animate-spin text-[#8D996E]" />}
      {canManage && data && loaded?.key === key && (
        <>
          {tab === "resumen" && <SummaryTab tone={tone} d={data} />}
          {tab === "reportes" && <IncidentsTab tone={tone} field={field} d={data} refresh={refresh} />}
          {tab === "plan" && <PlanTab tone={tone} field={field} d={data} refresh={refresh} />}
          {tab === "peligros" && <RisksTab tone={tone} field={field} d={data} refresh={refresh} />}
          {tab === "examenes" && <ExamsTab tone={tone} field={field} d={data} refresh={refresh} />}
          {tab === "entregas" && <DeliveriesTab tone={tone} field={field} d={data} refresh={refresh} />}
          {tab === "comites" && <MeetingsTab tone={tone} field={field} d={data} refresh={refresh} />}
          {tab === "estandares" && <StandardsTab tone={tone} field={field} d={data} refresh={refresh} />}
        </>
      )}
    </div>
  );
}

function SummaryTab({ tone, d }: { tone: Tone; d: SstData }) {
  const yearAt = d.indicators.reduce((a, m) => a + m.accidents, 0);
  const avgWorkers = d.indicators.length ? Math.round(d.indicators.reduce((a, m) => a + m.workers, 0) / d.indicators.length) : 0;
  const cards = [
    ["Estándares mínimos", `${d.compliance} %`],
    ["Accidentes en el año", String(yearAt)],
    ["Trabajadores (promedio)", String(avgWorkers)],
    ["Plan anual", `${d.activities.filter((a) => a.status === "hecho").length} de ${d.activities.length}`],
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
        {d.alerts.length === 0 && <p className={`text-xs flex items-center gap-1.5 text-emerald-500`}><CheckCircle2 className="w-4 h-4" /> Todo al día.</p>}
        {d.alerts.slice(0, 30).map((a, i) => (
          <p key={i} className={`text-xs flex items-start gap-1.5 ${a.level === "red" ? "text-red-400" : "text-amber-500"}`}>
            <AlertTriangle className="w-3.5 h-3.5 mt-0.5 shrink-0" /> {a.text}
          </p>
        ))}
      </div>
      <div className={`rounded-2xl border overflow-x-auto ${tone.surface}`}>
        <table className="w-full text-xs min-w-[720px]">
          <thead className={tone.muted}>
            <tr className="text-right">
              <th className="text-left font-medium p-3">Mes</th>
              <th className="font-medium">Trabajadores</th>
              <th className="font-medium">Accidentes</th>
              <th className="font-medium" title="Accidentes / trabajadores × 100">Frecuencia</th>
              <th className="font-medium" title="Días perdidos y cargados / trabajadores × 100">Severidad</th>
              <th className="font-medium" title="Accidentes mortales / accidentes × 100">Mortalidad</th>
              <th className="font-medium" title="Casos nuevos de enfermedad laboral / trabajadores × 100.000">Incidencia EL</th>
              <th className="font-medium p-3" title="Días de incapacidad / días programados × 100">Ausentismo</th>
            </tr>
          </thead>
          <tbody>
            {d.indicators.map((m) => (
              <tr key={m.month} className="border-t border-[#8D996E]/10 text-right">
                <td className="text-left p-3">{m.month}</td>
                <td>{m.workers}</td>
                <td>{m.accidents}</td>
                <td>{m.frequency}</td>
                <td>{m.severity}</td>
                <td>{m.fatal} %</td>
                <td>{m.incidence}</td>
                <td className="p-3">{m.absenteeism} %</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className={`text-[11px] px-3 pb-3 ${tone.muted}`}>Indicadores mínimos de la Resolución 0312 (art. 30). El ausentismo toma las incapacidades aprobadas en Nómina.</p>
      </div>
    </div>
  );
}

function IncidentsTab({ tone, field, d, refresh }: { tone: Tone; field: string; d: SstData; refresh: () => void }) {
  const [sel, setSel] = useState<Row | null>(null);
  const [adding, setAdding] = useState(false);
  return (
    <div className="space-y-3">
      <button type="button" onClick={() => setAdding(true)} className={primary}><Plus className="w-4 h-4" /> Registrar reporte</button>
      {d.incidents.length === 0 && <p className={`text-sm ${tone.muted}`}>Sin reportes este año.</p>}
      {d.incidents.map((i) => (
        <button key={String(i.id)} type="button" onClick={() => setSel(i)} className={`w-full text-left rounded-xl border p-3 text-xs space-y-1 cursor-pointer ${tone.surface}`}>
          <span className="flex flex-wrap items-center gap-2">
            <b className="text-sm">{d.kinds[String(i.kind)]}</b>
            <span className={tone.muted}>{String(i.occurred_at).replace("T", " ")} · {i.person_name || "—"} · {i.place || i.area}</span>
            <span className={`ml-auto px-1.5 py-0.5 rounded text-[10.5px] font-semibold ${i.status === "cerrado" ? "bg-emerald-500/15 text-emerald-500" : i.status === "investigado" ? "bg-sky-500/15 text-sky-400" : "bg-amber-500/15 text-amber-500"}`}>{String(i.status)}</span>
          </span>
          <span className="block">{String(i.description)}</span>
          <span className={`block ${tone.muted}`}>Reportó {String(i.reported_by_name)}{i.arl_reported_on ? ` · ARL ${fmt(i.arl_reported_on)}` : ""}{i.investigated_on ? ` · investigado ${fmt(i.investigated_on)}` : ""}</span>
        </button>
      ))}
      {sel && <IncidentForm tone={tone} field={field} d={d} i={sel} onClose={() => setSel(null)} onSaved={() => { setSel(null); refresh(); }} />}
      {adding && (
        <Modal title="Registrar reporte" tone={tone} onClose={() => setAdding(false)}>
          <ReportForm tone={tone} field={field} kinds={d.kinds} employees={d.employees} onSaved={() => { setAdding(false); refresh(); }} />
        </Modal>
      )}
    </div>
  );
}

function IncidentForm({ tone, field, d, i, onClose, onSaved }: { tone: Tone; field: string; d: SstData; i: Row; onClose: () => void; onSaved: () => void }) {
  const [f, setF] = useState({
    kind: String(i.kind), daysLost: String(i.days_lost || 0), daysCharged: String(i.days_charged || 0), fatal: Boolean(i.fatal), arlReportedOn: String(i.arl_reported_on || ""), furatNumber: String(i.furat_number || ""),
    investigatedOn: String(i.investigated_on || ""), causes: String(i.causes || ""), actions: String(i.actions || ""), status: String(i.status), injury: String(i.injury || ""), bodyPart: String(i.body_part || ""),
  });
  const { error, busy, save } = useSave(onSaved);
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => setF({ ...f, [k]: e.target.value });
  const serious = f.kind === "accidente" || f.kind === "enfermedad";
  return (
    <Modal title={`${d.kinds[String(i.kind)]} · ${i.person_name || String(i.occurred_at).slice(0, 10)}`} tone={tone} onClose={onClose}>
      <p className="text-xs">{String(i.description)}</p>
      <div className="grid sm:grid-cols-2 gap-3">
        <Field label="Tipo" muted={tone.muted}>
          <select value={f.kind} onChange={set("kind")} className={field}>{Object.entries(d.kinds).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
        </Field>
        <Field label="Estado" muted={tone.muted}>
          <select value={f.status} onChange={set("status")} className={field}><option value="abierto">Abierto</option><option value="investigado">Investigado</option><option value="cerrado">Cerrado</option></select>
        </Field>
        <Field label="Lesión" muted={tone.muted}><input value={f.injury} onChange={set("injury")} className={field} /></Field>
        <Field label="Parte del cuerpo" muted={tone.muted}><input value={f.bodyPart} onChange={set("bodyPart")} className={field} /></Field>
        {serious && (
          <>
            <Field label="Reportado a la ARL el (FURAT, 2 días hábiles)" muted={tone.muted}><input type="date" value={f.arlReportedOn} onChange={set("arlReportedOn")} className={field} /></Field>
            <Field label="Número del reporte ARL" muted={tone.muted}><input value={f.furatNumber} onChange={set("furatNumber")} className={field} /></Field>
            <Field label="Días de incapacidad" muted={tone.muted}><input inputMode="numeric" value={f.daysLost} onChange={set("daysLost")} className={field} /></Field>
            <Field label="Días cargados (secuelas)" muted={tone.muted}><input inputMode="numeric" value={f.daysCharged} onChange={set("daysCharged")} className={field} /></Field>
          </>
        )}
        <Field label="Investigado el (15 días, con el COPASST)" muted={tone.muted}><input type="date" value={f.investigatedOn} onChange={set("investigatedOn")} className={field} /></Field>
        {serious && (
          <label className="flex items-center gap-2 text-xs self-end pb-2"><input type="checkbox" checked={f.fatal} onChange={(e) => setF({ ...f, fatal: e.target.checked })} /> Accidente mortal</label>
        )}
        <Field label="Causas (inmediatas y básicas)" muted={tone.muted} wide><textarea rows={2} value={f.causes} onChange={set("causes")} className={field} /></Field>
        <Field label="Acciones correctivas y responsables" muted={tone.muted} wide><textarea rows={2} value={f.actions} onChange={set("actions")} className={field} /></Field>
      </div>
      <Attachments kind="sst" entityId={String(i.id)} isLight={tone.isLight} title="Fotos, FURAT e informe de investigación" />
      {error && <p className="text-xs text-red-400">{error}</p>}
      <div className="flex justify-end gap-2">
        <button type="button" onClick={onClose} className={outline}>Cancelar</button>
        <button type="button" disabled={busy} onClick={() => void save(`/api/sst/incidents/${i.id}`, "PATCH", { ...f, daysLost: Number(f.daysLost), daysCharged: Number(f.daysCharged), arlReportedOn: f.arlReportedOn || null, investigatedOn: f.investigatedOn || null })} className={primary}>Guardar</button>
      </div>
    </Modal>
  );
}

function ReportForm({ tone, field, kinds, employees, onSaved }: { tone: Tone; field: string; kinds: Record<string, string>; employees?: SstData["employees"]; onSaved: (id: string) => void }) {
  const [now] = useState(() => new Date(Date.now() - 5 * 3600 * 1000).toISOString().slice(0, 16));
  const [f, setF] = useState({ kind: "incidente", occurredAt: now, place: "", description: "", injury: "", employeeId: "", personName: "" });
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => setF({ ...f, [k]: e.target.value });
  const send = async () => {
    setBusy(true);
    setError(null);
    try {
      const r = await intranetFetch<{ id: string }>("/api/sst/report", { method: "POST", body: JSON.stringify(f) });
      onSaved(r.id);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="space-y-3">
      <div className="grid sm:grid-cols-2 gap-3">
        <Field label="¿Qué pasó?" muted={tone.muted}>
          <select value={f.kind} onChange={set("kind")} className={field}>{Object.entries(kinds).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
        </Field>
        <Field label="¿Cuándo?" muted={tone.muted}><input type="datetime-local" value={f.occurredAt} max={now} onChange={set("occurredAt")} className={field} /></Field>
        <Field label="¿Dónde?" muted={tone.muted}><input value={f.place} onChange={set("place")} placeholder="Cocina, chalet Bruma, parqueadero…" className={field} /></Field>
        {employees ? (
          <Field label="Persona afectada" muted={tone.muted}>
            <select value={f.employeeId} onChange={set("employeeId")} className={field}>
              <option value="">— Nadie o un visitante —</option>
              {employees.map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}
            </select>
          </Field>
        ) : (
          <Field label="Persona afectada (si no fuiste tú)" muted={tone.muted}><input value={f.personName} onChange={set("personName")} className={field} /></Field>
        )}
        <Field label="Cuéntalo con detalle" muted={tone.muted} wide><textarea rows={3} value={f.description} onChange={set("description")} className={field} /></Field>
        {(f.kind === "accidente" || f.kind === "enfermedad") && <Field label="Lesión o síntomas" muted={tone.muted} wide><input value={f.injury} onChange={set("injury")} className={field} /></Field>}
      </div>
      {f.kind === "accidente" && <p className="text-[11px] text-amber-500">Si hay una lesión, ve primero a urgencias de la ARL o al centro médico más cercano y avisa a tu jefe.</p>}
      {error && <p className="text-xs text-red-400">{error}</p>}
      <button type="button" disabled={busy} onClick={() => void send()} className={primary}>{busy ? <Loader2 className="w-4 h-4 animate-spin" /> : null} Enviar reporte</button>
    </div>
  );
}

function MyTab({ tone, field }: { tone: Tone; field: string }) {
  const [tick, setTick] = useState(0);
  const [data, setData] = useState<MeData | null>(null);
  const [sent, setSent] = useState<string | null>(null);
  useEffect(() => {
    let active = true;
    intranetFetch<MeData>("/api/sst/me").then((d) => active && setData(d)).catch(() => {});
    return () => {
      active = false;
    };
  }, [tick]);
  if (!data) return <Loader2 className="w-5 h-5 animate-spin text-[#8D996E]" />;
  const ack = async (id: string) => {
    await intranetFetch(`/api/sst/deliveries/${id}/ack`, { method: "POST" }).catch((e: Error) => window.alert(e.message));
    setTick((t) => t + 1);
  };
  return (
    <div className="grid lg:grid-cols-2 gap-5">
      <div className={`rounded-2xl border p-4 space-y-3 ${tone.surface}`}>
        <p className="text-sm font-semibold">Reportar</p>
        {sent ? (
          <div className="space-y-3">
            <p className="text-xs text-emerald-500">Gracias, el reporte llegó a los responsables del SG-SST. Si tienes fotos, súbelas aquí.</p>
            <Attachments kind="sst" entityId={sent} isLight={tone.isLight} title="Fotos del reporte" />
            <button type="button" onClick={() => setSent(null)} className={outline}>Hacer otro reporte</button>
          </div>
        ) : (
          <ReportForm tone={tone} field={field} kinds={data.kinds} onSaved={(id) => { setSent(id); setTick((t) => t + 1); }} />
        )}
      </div>
      <div className="space-y-5">
        <div className={`rounded-2xl border p-4 space-y-2 ${tone.surface}`}>
          <p className="text-sm font-semibold">Mi dotación y elementos de protección</p>
          {data.deliveries.length === 0 && <p className={`text-xs ${tone.muted}`}>Sin entregas registradas.</p>}
          {data.deliveries.map((x) => (
            <div key={String(x.id)} className="text-xs flex flex-wrap items-center gap-2 border-t border-[#8D996E]/10 pt-2">
              <b>{x.kind === "epp" ? "EPP" : "Dotación"}</b>
              <span className={tone.muted}>{fmt(x.delivered_on)} · entregó {String(x.delivered_by_name)}</span>
              <span className="basis-full">{String(x.items)}</span>
              {x.ack_at ? <span className="text-emerald-500">Confirmaste el {fmt(x.ack_at)}</span> : <button type="button" onClick={() => void ack(String(x.id))} className={primary}>Confirmo que lo recibí</button>}
            </div>
          ))}
        </div>
        <div className={`rounded-2xl border p-4 space-y-2 ${tone.surface}`}>
          <p className="text-sm font-semibold">Mis reportes</p>
          {data.reports.length === 0 && <p className={`text-xs ${tone.muted}`}>Aún no has hecho reportes.</p>}
          {data.reports.map((r) => (
            <p key={String(r.id)} className="text-xs border-t border-[#8D996E]/10 pt-2">
              <b>{data.kinds[String(r.kind)]}</b> <span className={tone.muted}>· {String(r.occurred_at).replace("T", " ")} · {String(r.status)}</span>
              <span className="block">{String(r.description)}</span>
            </p>
          ))}
        </div>
      </div>
    </div>
  );
}

const CYCLE: Record<string, string> = { planear: "Planear", hacer: "Hacer", verificar: "Verificar", actuar: "Actuar" };
function PlanTab({ tone, field, d, refresh }: { tone: Tone; field: string; d: SstData; refresh: () => void }) {
  const [f, setF] = useState({ title: "", cycle: "hacer", dueDate: "", responsibleName: "" });
  const { error, busy, save } = useSave(refresh);
  return (
    <div className="space-y-4">
      <div className={`rounded-2xl border p-4 grid sm:grid-cols-5 gap-2 items-end ${tone.surface}`}>
        <div className="sm:col-span-2"><Field label="Actividad" muted={tone.muted}><input value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} className={field} /></Field></div>
        <Field label="Ciclo" muted={tone.muted}><select value={f.cycle} onChange={(e) => setF({ ...f, cycle: e.target.value })} className={field}>{Object.entries(CYCLE).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></Field>
        <Field label="Fecha" muted={tone.muted}><input type="date" value={f.dueDate} onChange={(e) => setF({ ...f, dueDate: e.target.value })} className={field} /></Field>
        <Field label="Responsable" muted={tone.muted}><input value={f.responsibleName} onChange={(e) => setF({ ...f, responsibleName: e.target.value })} className={field} /></Field>
        <div className="sm:col-span-5 flex flex-wrap gap-2">
          <button type="button" disabled={busy} onClick={() => void save("/api/sst/activities", "POST", { ...f, year: d.year }).then((ok) => ok && setF({ title: "", cycle: "hacer", dueDate: "", responsibleName: "" }))} className={primary}><Plus className="w-4 h-4" /> Agregar</button>
          <button type="button" disabled={busy} onClick={() => void save("/api/sst/activities", "POST", { template: true, year: d.year })} className={outline}>Agregar las actividades base de {d.year}</button>
          {error && <span className="text-xs text-red-400">{error}</span>}
        </div>
      </div>
      {d.activities.map((a) => {
        const late = a.status !== "hecho" && a.due_date && String(a.due_date) < d.today;
        return (
          <div key={String(a.id)} className={`rounded-xl border p-3 text-xs flex flex-wrap items-center gap-2 ${tone.surface}`}>
            <span className="px-1.5 py-0.5 rounded bg-[#8D996E]/15 text-[#8D996E] text-[10.5px] font-semibold">{CYCLE[String(a.cycle)]}</span>
            <b className="text-sm">{String(a.title)}</b>
            <span className={late ? "text-red-400" : tone.muted}>{fmt(a.due_date)}{a.responsible_name ? ` · ${a.responsible_name}` : ""}</span>
            <select value={String(a.status)} onChange={(e) => void save(`/api/sst/activities/${a.id}`, "PATCH", { status: e.target.value })} className={`${field} !w-auto ml-auto !py-1 text-xs`}>
              <option value="pendiente">Pendiente</option><option value="en_curso">En curso</option><option value="hecho">Hecho</option>
            </select>
            <details className="basis-full">
              <summary className={`cursor-pointer ${tone.muted}`}>Evidencias</summary>
              <div className="pt-2"><Attachments kind="sst" entityId={String(a.id)} isLight={tone.isLight} title="Evidencias (listas de asistencia, fotos, informes)" /></div>
            </details>
          </div>
        );
      })}
    </div>
  );
}

const ND = [[10, "Muy alto (10)"], [6, "Alto (6)"], [2, "Medio (2)"], [0, "Bajo (0)"]] as const;
const NE = [[4, "Continua (4)"], [3, "Frecuente (3)"], [2, "Ocasional (2)"], [1, "Esporádica (1)"]] as const;
const NC = [[100, "Mortal (100)"], [60, "Muy grave (60)"], [25, "Grave (25)"], [10, "Leve (10)"]] as const;
function RisksTab({ tone, field, d, refresh }: { tone: Tone; field: string; d: SstData; refresh: () => void }) {
  const empty = { id: "", area: "", process: "", activity: "", hazardClass: d.hazardClasses[0], hazard: "", effects: "", controls: "", nd: 2, ne: 2, nc: 10, exposed: 1, measures: "" };
  const [f, setF] = useState<typeof empty | null>(null);
  const { error, busy, save } = useSave(() => { setF(null); refresh(); });
  const edit = (r: Row) => setF({ id: String(r.id), area: String(r.area), process: String(r.process), activity: String(r.activity), hazardClass: String(r.hazard_class), hazard: String(r.hazard), effects: String(r.effects), controls: String(r.controls), nd: Number(r.nd), ne: Number(r.ne), nc: Number(r.nc), exposed: Number(r.exposed), measures: String(r.measures) });
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-3">
        <button type="button" onClick={() => setF(empty)} className={primary}><Plus className="w-4 h-4" /> Agregar peligro</button>
        <p className={`text-[11px] ${tone.muted}`}>Valoración con la GTC 45: probabilidad (deficiencia × exposición) × consecuencia. I y II no son aceptables sin controles.</p>
      </div>
      <div className={`rounded-2xl border overflow-x-auto ${tone.surface}`}>
        <table className="w-full text-xs min-w-[820px]">
          <thead className={tone.muted}>
            <tr className="text-left"><th className="p-3 font-medium">Área y actividad</th><th className="font-medium">Peligro</th><th className="font-medium">Controles actuales</th><th className="font-medium text-center">NR</th><th className="font-medium">Medidas</th></tr>
          </thead>
          <tbody>
            {d.risks.map((r) => (
              <tr key={String(r.id)} onClick={() => edit(r)} className="border-t border-[#8D996E]/10 align-top cursor-pointer hover:bg-[#8D996E]/5">
                <td className="p-3"><b>{String(r.area)}</b><span className={`block ${tone.muted}`}>{[r.process, r.activity].filter(Boolean).join(" · ")}</span></td>
                <td className="py-3"><span className={tone.muted}>{String(r.hazard_class)}</span><span className="block">{String(r.hazard)}</span></td>
                <td className="py-3">{String(r.controls || "—")}</td>
                <td className="py-3 text-center"><span className={`px-1.5 py-0.5 rounded font-semibold ${LEVEL_CLS[String(r.level)]}`}>{String(r.level)} · {String(r.nr)}</span><span className={`block text-[10px] mt-1 ${tone.muted}`}>{String(r.accept)}</span></td>
                <td className="py-3 pr-3">{String(r.measures || "—")}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {d.risks.length === 0 && <p className={`text-xs p-3 ${tone.muted}`}>Agrega los peligros por área: cocina (cortes, quemaduras, pisos húmedos), chalets (químicos de aseo, alturas), mantenimiento (eléctrico), atención (psicosocial).</p>}
      </div>
      {f && (
        <Modal title={f.id ? "Editar peligro" : "Agregar peligro"} tone={tone} onClose={() => setF(null)}>
          <div className="grid sm:grid-cols-2 gap-3">
            <Field label="Área" muted={tone.muted}><input value={f.area} onChange={(e) => setF({ ...f, area: e.target.value })} placeholder="Cocina, chalets, mantenimiento…" className={field} /></Field>
            <Field label="Proceso" muted={tone.muted}><input value={f.process} onChange={(e) => setF({ ...f, process: e.target.value })} className={field} /></Field>
            <Field label="Actividad o tarea" muted={tone.muted}><input value={f.activity} onChange={(e) => setF({ ...f, activity: e.target.value })} className={field} /></Field>
            <Field label="Clase de peligro" muted={tone.muted}><select value={f.hazardClass} onChange={(e) => setF({ ...f, hazardClass: e.target.value })} className={field}>{d.hazardClasses.map((c) => <option key={c}>{c}</option>)}</select></Field>
            <Field label="Descripción del peligro" muted={tone.muted} wide><input value={f.hazard} onChange={(e) => setF({ ...f, hazard: e.target.value })} className={field} /></Field>
            <Field label="Efectos posibles" muted={tone.muted} wide><input value={f.effects} onChange={(e) => setF({ ...f, effects: e.target.value })} className={field} /></Field>
            <Field label="Controles que ya existen" muted={tone.muted} wide><input value={f.controls} onChange={(e) => setF({ ...f, controls: e.target.value })} className={field} /></Field>
            <Field label="Nivel de deficiencia" muted={tone.muted}><select value={f.nd} onChange={(e) => setF({ ...f, nd: Number(e.target.value) })} className={field}>{ND.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></Field>
            <Field label="Nivel de exposición" muted={tone.muted}><select value={f.ne} onChange={(e) => setF({ ...f, ne: Number(e.target.value) })} className={field}>{NE.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></Field>
            <Field label="Nivel de consecuencia" muted={tone.muted}><select value={f.nc} onChange={(e) => setF({ ...f, nc: Number(e.target.value) })} className={field}>{NC.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></Field>
            <Field label="Personas expuestas" muted={tone.muted}><input inputMode="numeric" value={f.exposed} onChange={(e) => setF({ ...f, exposed: Number(e.target.value) || 1 })} className={field} /></Field>
            <Field label="Medidas de intervención (eliminar, sustituir, ingeniería, administrativas, EPP)" muted={tone.muted} wide><textarea rows={2} value={f.measures} onChange={(e) => setF({ ...f, measures: e.target.value })} className={field} /></Field>
          </div>
          {error && <p className="text-xs text-red-400">{error}</p>}
          <div className="flex justify-between gap-2">
            {f.id ? <button type="button" onClick={() => void save("/api/sst/risks", "POST", { ...f, archive: true })} className={`${outline} text-red-400`}>Archivar</button> : <span />}
            <button type="button" disabled={busy} onClick={() => void save("/api/sst/risks", "POST", f)} className={primary}>Guardar</button>
          </div>
        </Modal>
      )}
    </div>
  );
}

const RESULT: Record<string, string> = { apto: "Apto", apto_restricciones: "Apto con restricciones", aplazado: "Aplazado", no_apto: "No apto" };
function ExamsTab({ tone, field, d, refresh }: { tone: Tone; field: string; d: SstData; refresh: () => void }) {
  const [f, setF] = useState({ employeeId: d.employees[0]?.id || "", kind: "periodico", examDate: d.today, provider: "", result: "apto", restrictions: "", nextDue: "" });
  const { error, busy, save } = useSave(refresh);
  return (
    <div className="space-y-4">
      <div className={`rounded-2xl border p-4 grid sm:grid-cols-4 gap-2 items-end ${tone.surface}`}>
        <Field label="Persona" muted={tone.muted}><select value={f.employeeId} onChange={(e) => setF({ ...f, employeeId: e.target.value })} className={field}>{d.employees.map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}</select></Field>
        <Field label="Tipo" muted={tone.muted}><select value={f.kind} onChange={(e) => setF({ ...f, kind: e.target.value })} className={field}>{Object.entries(d.examKinds).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></Field>
        <Field label="Fecha" muted={tone.muted}><input type="date" value={f.examDate} max={d.today} onChange={(e) => setF({ ...f, examDate: e.target.value })} className={field} /></Field>
        <Field label="IPS" muted={tone.muted}><input value={f.provider} onChange={(e) => setF({ ...f, provider: e.target.value })} className={field} /></Field>
        <Field label="Concepto" muted={tone.muted}><select value={f.result} onChange={(e) => setF({ ...f, result: e.target.value })} className={field}>{Object.entries(RESULT).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></Field>
        <div className="sm:col-span-2"><Field label="Restricciones o recomendaciones" muted={tone.muted}><input value={f.restrictions} onChange={(e) => setF({ ...f, restrictions: e.target.value })} className={field} /></Field></div>
        <Field label="Próximo examen (por defecto, en un año)" muted={tone.muted}><input type="date" value={f.nextDue} onChange={(e) => setF({ ...f, nextDue: e.target.value })} className={field} /></Field>
        <div className="sm:col-span-4 flex items-center gap-3">
          <button type="button" disabled={busy} onClick={() => void save("/api/sst/exams", "POST", f)} className={primary}><Plus className="w-4 h-4" /> Registrar examen</button>
          <span className={`text-[11px] ${tone.muted}`}>Solo el concepto de aptitud: la historia clínica la guarda la IPS (Res. 2346 de 2007).</span>
          {error && <span className="text-xs text-red-400">{error}</span>}
        </div>
      </div>
      {d.exams.map((x) => (
        <details key={String(x.id)} className={`rounded-xl border p-3 text-xs ${tone.surface}`}>
          <summary className="cursor-pointer flex flex-wrap gap-2 items-center">
            <b className="text-sm">{String(x.employee_name)}</b>
            <span className={tone.muted}>{d.examKinds[String(x.kind)]} · {fmt(x.exam_date)}{x.provider ? ` · ${x.provider}` : ""}</span>
            <span className={x.result === "apto" ? "text-emerald-500" : "text-amber-500"}>{RESULT[String(x.result)]}</span>
            {x.next_due && <span className={`ml-auto ${String(x.next_due) < d.today ? "text-red-400" : tone.muted}`}>Próximo: {fmt(x.next_due)}</span>}
          </summary>
          {x.restrictions && <p className="pt-2">{String(x.restrictions)}</p>}
          <div className="pt-2"><Attachments kind="sst" entityId={String(x.id)} isLight={tone.isLight} title="Certificado de aptitud" /></div>
        </details>
      ))}
    </div>
  );
}

function DeliveriesTab({ tone, field, d, refresh }: { tone: Tone; field: string; d: SstData; refresh: () => void }) {
  const [f, setF] = useState({ employeeId: d.employees[0]?.id || "", kind: "dotacion", deliveredOn: d.today, items: "" });
  const { error, busy, save } = useSave(() => { setF({ ...f, items: "" }); refresh(); });
  return (
    <div className="space-y-4">
      <div className={`rounded-2xl border p-4 text-xs space-y-1 ${tone.surface}`}>
        <p className="text-sm font-semibold">Dotación legal {d.year}</p>
        <p className={tone.muted}>Quien gana hasta 2 salarios mínimos y lleva 3 meses o más recibe calzado y vestido 3 veces al año (Código Sustantivo del Trabajo, art. 230).</p>
        {d.dotacion.map((x) => (
          <p key={x.deadline}><b>Antes del {fmt(x.deadline)}:</b> {x.eligible} con derecho · {x.pending.length ? <span className="text-amber-500">faltan {x.pending.join(", ")}</span> : <span className="text-emerald-500">completa</span>}</p>
        ))}
      </div>
      <div className={`rounded-2xl border p-4 grid sm:grid-cols-4 gap-2 items-end ${tone.surface}`}>
        <Field label="Persona" muted={tone.muted}><select value={f.employeeId} onChange={(e) => setF({ ...f, employeeId: e.target.value })} className={field}>{d.employees.map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}</select></Field>
        <Field label="Tipo" muted={tone.muted}><select value={f.kind} onChange={(e) => setF({ ...f, kind: e.target.value })} className={field}><option value="dotacion">Dotación</option><option value="epp">Elementos de protección (EPP)</option></select></Field>
        <Field label="Fecha" muted={tone.muted}><input type="date" value={f.deliveredOn} max={d.today} onChange={(e) => setF({ ...f, deliveredOn: e.target.value })} className={field} /></Field>
        <div />
        <div className="sm:col-span-4"><Field label="Qué se entregó (prendas, tallas, cantidades)" muted={tone.muted}><input value={f.items} onChange={(e) => setF({ ...f, items: e.target.value })} className={field} /></Field></div>
        <div className="sm:col-span-4 flex items-center gap-3">
          <button type="button" disabled={busy} onClick={() => void save("/api/sst/deliveries", "POST", f)} className={primary}><Plus className="w-4 h-4" /> Registrar entrega</button>
          <span className={`text-[11px] ${tone.muted}`}>La persona recibe un aviso y confirma desde su cuenta.</span>
          {error && <span className="text-xs text-red-400">{error}</span>}
        </div>
      </div>
      {d.deliveries.map((x) => (
        <p key={String(x.id)} className={`rounded-xl border p-3 text-xs ${tone.surface}`}>
          <b>{String(x.employee_name)}</b> <span className={tone.muted}>· {x.kind === "epp" ? "EPP" : "Dotación"} · {fmt(x.delivered_on)} · entregó {String(x.delivered_by_name)}</span>
          <span className="block">{String(x.items)}</span>
          <span className={x.ack_at ? "text-emerald-500" : "text-amber-500"}>{x.ack_at ? `Confirmó el ${fmt(x.ack_at)}` : "Falta que confirme"}</span>
        </p>
      ))}
    </div>
  );
}

function MeetingsTab({ tone, field, d, refresh }: { tone: Tone; field: string; d: SstData; refresh: () => void }) {
  const empty = { body: "copasst", meetingDate: d.today, attendees: "", minutes: "", commitments: "" };
  const [f, setF] = useState(empty);
  const { error, busy, save } = useSave(() => { setF(empty); refresh(); });
  return (
    <div className="space-y-4">
      <p className={`text-xs ${tone.muted}`}>El COPASST (o vigía) se reúne cada mes y el Comité de Convivencia cada tres meses; cada reunión deja acta.</p>
      <div className={`rounded-2xl border p-4 grid sm:grid-cols-2 gap-2 ${tone.surface}`}>
        <Field label="Comité" muted={tone.muted}><select value={f.body} onChange={(e) => setF({ ...f, body: e.target.value })} className={field}>{Object.entries(d.bodies).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></Field>
        <Field label="Fecha" muted={tone.muted}><input type="date" value={f.meetingDate} max={d.today} onChange={(e) => setF({ ...f, meetingDate: e.target.value })} className={field} /></Field>
        <Field label="Asistentes" muted={tone.muted} wide><input value={f.attendees} onChange={(e) => setF({ ...f, attendees: e.target.value })} className={field} /></Field>
        <Field label="Temas tratados y decisiones" muted={tone.muted} wide><textarea rows={3} value={f.minutes} onChange={(e) => setF({ ...f, minutes: e.target.value })} className={field} /></Field>
        <Field label="Compromisos (qué, quién, cuándo)" muted={tone.muted} wide><textarea rows={2} value={f.commitments} onChange={(e) => setF({ ...f, commitments: e.target.value })} className={field} /></Field>
        <div className="sm:col-span-2 flex items-center gap-3">
          <button type="button" disabled={busy} onClick={() => void save("/api/sst/meetings", "POST", f)} className={primary}><Plus className="w-4 h-4" /> Guardar acta</button>
          {error && <span className="text-xs text-red-400">{error}</span>}
        </div>
      </div>
      {d.meetings.map((m) => (
        <details key={String(m.id)} className={`rounded-xl border p-3 text-xs ${tone.surface}`}>
          <summary className="cursor-pointer"><b className="text-sm">{d.bodies[String(m.body)]}</b> <span className={tone.muted}>· {fmt(m.meeting_date)} · {String(m.created_by_name)}</span></summary>
          <div className="pt-2 space-y-1.5 whitespace-pre-wrap">
            {m.attendees && <p className={tone.muted}>Asistentes: {String(m.attendees)}</p>}
            <p>{String(m.minutes)}</p>
            {m.commitments && <p><b>Compromisos:</b> {String(m.commitments)}</p>}
            <Attachments kind="sst" entityId={String(m.id)} isLight={tone.isLight} title="Acta firmada y lista de asistencia" />
          </div>
        </details>
      ))}
    </div>
  );
}

const STD_STATUS: Record<string, [string, string]> = { pendiente: ["Pendiente", "text-zinc-400"], cumple: ["Cumple", "text-emerald-500"], no_cumple: ["No cumple", "text-red-400"], no_aplica: ["No aplica", "text-sky-400"] };
function StandardsTab({ tone, field, d, refresh }: { tone: Tone; field: string; d: SstData; refresh: () => void }) {
  const { error, save } = useSave(refresh);
  return (
    <div className="space-y-3">
      <p className={`text-xs ${tone.muted}`}>
        Autoevaluación {d.year}: {d.compliance} % de cumplimiento. Son los 21 estándares de la Resolución 0312 (art. 16) para empresas de 11 a 50 trabajadores con riesgo I, II o III; confirma con la ARL cuáles aplican. Por debajo del 60 % es crítico y hay que enviar el plan de mejora a la ARL.
      </p>
      {error && <p className="text-xs text-red-400">{error}</p>}
      {d.standards.map((s, i) => (
        <div key={s.key} className={`rounded-xl border p-3 text-xs flex flex-wrap items-center gap-2 ${tone.surface}`}>
          <span className={tone.muted}>{i + 1}.</span>
          <span className="flex-1 min-w-[14rem]">{s.label}</span>
          <select value={s.status} onChange={(e) => void save("/api/sst/standards", "PUT", { year: d.year, key: s.key, status: e.target.value, notes: s.notes })} className={`${field} !w-auto !py-1 text-xs ${STD_STATUS[s.status][1]}`}>
            {Object.entries(STD_STATUS).map(([k, [l]]) => <option key={k} value={k}>{l}</option>)}
          </select>
          <input
            defaultValue={s.notes}
            placeholder="Evidencia o qué falta"
            onBlur={(e) => e.target.value !== s.notes && void save("/api/sst/standards", "PUT", { year: d.year, key: s.key, status: s.status, notes: e.target.value })}
            className={`${field} basis-full`}
          />
        </div>
      ))}
    </div>
  );
}
