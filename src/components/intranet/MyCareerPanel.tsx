"use client";

import Bold from "./Bold";
import { useEffect, useState } from "react";
import { Award, Flag, Heart, Inbox, Loader2, Plus, Target, TrendingUp } from "lucide-react";
import { intranetFetch } from "@/lib/intranet";
import { Field, Modal, fmt, outline, primary, type Tone } from "./talentUi";

export interface CareerRequest {
  id: string;
  employeeId: string;
  employeeName: string;
  kind: string;
  kindLabel: string;
  data: Record<string, string | boolean | null>;
  status: string;
  response: string;
  decidedBy: string;
  decidedAt: string | null;
  createdAt: string;
}
export interface CareerGoal {
  id: string;
  employeeId: string;
  employeeName: string;
  title: string;
  dueDate: string | null;
  status: string;
  progress: number;
  note: string;
  createdBy: string;
}
export interface Recognition {
  id: string;
  employeeId: string;
  employeeName: string;
  fromName: string;
  source: string;
  sourceLabel: string;
  value: string;
  message: string;
  createdAt: string;
}
interface MeCareer {
  none?: boolean;
  today: string;
  requestKinds: Record<string, string>;
  values: string[];
  personalFields: Record<string, string>;
  requests: CareerRequest[];
  goals: CareerGoal[];
  recognitions: Recognition[];
  plan: { currentRole: string; targetRole: string; notes: string; updatedBy: string };
  suggested: Array<{ id: string; title: string; hours: number; reason: string }>;
  shifts: Array<{ id: string; shift_date: string; start_time: string; end_time: string }>;
  team: Array<{ id: string; name: string; jobTitle: string }>;
  current: Record<string, string>;
}

export const REQ_STATUS: Record<string, { label: string; cls: string }> = {
  pendiente: { label: "Por aprobar", cls: "bg-amber-500/15 text-amber-500" },
  aprobada: { label: "Aprobada", cls: "bg-emerald-500/15 text-emerald-500" },
  rechazada: { label: "No aprobada", cls: "bg-red-500/15 text-red-400" },
  cancelada: { label: "Cancelada", cls: "bg-[#8D996E]/15" },
};
export const GOAL_STATUS: Record<string, { label: string; cls: string }> = {
  en_curso: { label: "En curso", cls: "bg-amber-500/15 text-amber-500" },
  lograda: { label: "Lograda", cls: "bg-emerald-500/15 text-emerald-500" },
  no_lograda: { label: "No lograda", cls: "bg-red-500/15 text-red-400" },
};
export function Chip({ map, status }: { map: Record<string, { label: string; cls: string }>; status: string }) {
  const s = map[status] || { label: status, cls: "" };
  return <span className={`px-2 py-0.5 rounded-full text-[11px] font-semibold whitespace-nowrap ${s.cls}`}>{s.label}</span>;
}

/** Resumen legible de lo que se pidió. */
export function requestDetail(r: CareerRequest): string {
  const d = r.data;
  if (r.kind === "permiso") return `${fmt(String(d.from))}${d.to && d.to !== d.from ? ` al ${fmt(String(d.to))}` : ""}${d.partial ? ` · ${d.hours || "por horas"}` : ""} · ${d.paid ? "remunerado" : "no remunerado"} · ${d.reason}`;
  if (r.kind === "cambio_turno") return `Turno ${d.shift}${d.colleague ? ` · lo cubre ${d.colleague}` : ""}${d.reason ? ` · ${d.reason}` : ""}`;
  if (r.kind === "datos_bancarios") return `${d.bank} · ${d.type} · ••••${String(d.number || "").slice(-4)}`;
  if (r.kind === "datos_personales") return Object.entries(d).map(([k, v]) => `${k.replace("_", " ")}: ${v}`).join(" · ");
  return String(d.text || "");
}

function RequestForm({ data, tone, field, onClose, onDone }: { data: MeCareer; tone: Tone; field: string; onClose: () => void; onDone: () => void }) {
  const [kind, setKind] = useState("permiso");
  const [d, setD] = useState<Record<string, string | boolean>>({ from: data.today, to: "", paid: false, partial: false, type: "ahorros" });
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const set = (k: string, v: string | boolean) => setD({ ...d, [k]: v });
  const send = async () => {
    setErr(null);
    setBusy(true);
    try {
      await intranetFetch("/api/career/requests", { method: "POST", body: JSON.stringify({ kind, data: d }) });
      onDone();
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  const chip = (on: boolean) => `px-3 py-1.5 rounded-full border text-xs cursor-pointer ${on ? "border-[#8D996E] bg-[#8D996E]/20" : "border-[#8D996E]/20"}`;
  return (
    <Modal title="Nueva solicitud" tone={tone} onClose={onClose}>
      <div className="flex flex-wrap gap-2">
        {Object.entries(data.requestKinds).map(([k, l]) => (
          <button key={k} type="button" onClick={() => setKind(k)} className={chip(kind === k)}>{l}</button>
        ))}
      </div>
      {kind === "permiso" && (
        <div className="grid sm:grid-cols-2 gap-2">
          <Field label="Desde" muted={tone.muted}><input type="date" value={String(d.from || "")} onChange={(e) => set("from", e.target.value)} className={field} /></Field>
          <Field label="Hasta (si es más de un día)" muted={tone.muted}><input type="date" value={String(d.to || "")} onChange={(e) => set("to", e.target.value)} className={field} /></Field>
          <label className="flex items-center gap-2 text-xs cursor-pointer"><input type="checkbox" checked={Boolean(d.partial)} onChange={(e) => set("partial", e.target.checked)} /> Solo unas horas</label>
          {d.partial ? <Field label="¿Qué horas?" muted={tone.muted}><input value={String(d.hours || "")} onChange={(e) => set("hours", e.target.value)} placeholder="De 2 a 5 p. m." className={field} /></Field> : <span />}
          <label className="flex items-center gap-2 text-xs cursor-pointer sm:col-span-2"><input type="checkbox" checked={Boolean(d.paid)} onChange={(e) => set("paid", e.target.checked)} /> Pido que sea remunerado (Dirección decide)</label>
          <Field label="Motivo" muted={tone.muted} wide><textarea rows={2} value={String(d.reason || "")} onChange={(e) => set("reason", e.target.value)} className={field} /></Field>
        </div>
      )}
      {kind === "cambio_turno" && (
        <div className="grid sm:grid-cols-2 gap-2">
          <Field label="¿Cuál turno?" muted={tone.muted} wide>
            <select value={String(d.shiftId || "")} onChange={(e) => set("shiftId", e.target.value)} className={field}>
              <option value="">Elige un turno</option>
              {data.shifts.map((s) => <option key={s.id} value={s.id}>{fmt(s.shift_date)} · {s.start_time}–{s.end_time}</option>)}
            </select>
          </Field>
          {data.shifts.length === 0 && <p className={`text-xs sm:col-span-2 ${tone.muted}`}>No tienes turnos próximos programados.</p>}
          <Field label="¿Quién lo cubre? (opcional)" muted={tone.muted} wide>
            <select value={String(d.colleagueId || "")} onChange={(e) => set("colleagueId", e.target.value)} className={field}>
              <option value="">Que Dirección decida</option>
              {data.team.map((t) => <option key={t.id} value={t.id}>{t.name}{t.jobTitle ? ` · ${t.jobTitle}` : ""}</option>)}
            </select>
          </Field>
          <Field label="Motivo" muted={tone.muted} wide><textarea rows={2} value={String(d.reason || "")} onChange={(e) => set("reason", e.target.value)} className={field} /></Field>
          <p className={`text-[11px] sm:col-span-2 ${tone.muted}`}>Si eliges a alguien, le llega un aviso. Al aprobarse, el turno pasa a su nombre.</p>
        </div>
      )}
      {kind === "datos_bancarios" && (
        <div className="grid sm:grid-cols-3 gap-2">
          {data.current.bank && <p className={`text-xs sm:col-span-3 ${tone.muted}`}>Cuenta actual: {data.current.bank}</p>}
          <Field label="Banco" muted={tone.muted}><input value={String(d.bank || "")} onChange={(e) => set("bank", e.target.value)} className={field} /></Field>
          <Field label="Tipo" muted={tone.muted}>
            <select value={String(d.type)} onChange={(e) => set("type", e.target.value)} className={field}>
              {["ahorros", "corriente", "nequi", "daviplata"].map((t) => <option key={t} value={t}>{t[0].toUpperCase() + t.slice(1)}</option>)}
            </select>
          </Field>
          <Field label="Número" muted={tone.muted}><input inputMode="numeric" value={String(d.number || "")} onChange={(e) => set("number", e.target.value)} className={field} /></Field>
          <p className={`text-[11px] sm:col-span-3 ${tone.muted}`}>Por seguridad, la cuenta cambia solo cuando Dirección lo aprueba.</p>
        </div>
      )}
      {kind === "datos_personales" && (
        <div className="grid sm:grid-cols-2 gap-2">
          {Object.entries(data.personalFields).map(([k, l]) => (
            <Field key={k} label={l} muted={tone.muted}><input value={String(d[k] || "")} placeholder={data.current[k] || ""} onChange={(e) => set(k, e.target.value)} className={field} /></Field>
          ))}
          <p className={`text-[11px] sm:col-span-2 ${tone.muted}`}>Escribe solo lo que cambia.</p>
        </div>
      )}
      {kind === "otro" && <Field label="¿Qué necesitas?" muted={tone.muted} wide><textarea rows={3} value={String(d.text || "")} onChange={(e) => set("text", e.target.value)} className={field} /></Field>}
      <button type="button" disabled={busy} onClick={() => void send()} className={primary}>{busy && <Loader2 className="w-4 h-4 animate-spin" />} Enviar a Dirección</button>
      {err && <p className="text-xs text-red-400">{err}</p>}
    </Modal>
  );
}

export function RecognizeForm({ team, values, tone, field, guest, onClose, onDone }: { team: Array<{ id: string; name: string; jobTitle?: string }>; values: string[]; tone: Tone; field: string; guest?: boolean; onClose: () => void; onDone: () => void }) {
  const [f, setF] = useState({ employeeId: "", value: values[0], message: "", source: guest ? "huesped" : "equipo", guestName: "" });
  const [err, setErr] = useState<string | null>(null);
  const send = async () => {
    try {
      await intranetFetch("/api/career/recognitions", { method: "POST", body: JSON.stringify(f) });
      onDone();
    } catch (e) {
      setErr((e as Error).message);
    }
  };
  return (
    <Modal title={guest ? "Registrar una felicitación" : "Reconocer a un compañero"} tone={tone} onClose={onClose}>
      {guest && (
        <div className="flex gap-2 text-xs">
          {[["huesped", "De un huésped"], ["direccion", "De Dirección"], ["equipo", "Del equipo"]].map(([k, l]) => (
            <button key={k} type="button" onClick={() => setF({ ...f, source: k })} className={`px-3 py-1.5 rounded-full border cursor-pointer ${f.source === k ? "border-[#8D996E] bg-[#8D996E]/20" : "border-[#8D996E]/20"}`}>{l}</button>
          ))}
        </div>
      )}
      <Field label="¿A quién?" muted={tone.muted} wide>
        <select value={f.employeeId} onChange={(e) => setF({ ...f, employeeId: e.target.value })} className={field}>
          <option value="">Elige a la persona</option>
          {team.map((t) => <option key={t.id} value={t.id}>{t.name}{t.jobTitle ? ` · ${t.jobTitle}` : ""}</option>)}
        </select>
      </Field>
      {guest && f.source === "huesped" && <Field label="Nombre del huésped (opcional)" muted={tone.muted} wide><input value={f.guestName} onChange={(e) => setF({ ...f, guestName: e.target.value })} className={field} /></Field>}
      <div className="flex flex-wrap gap-1.5">
        {values.map((v) => (
          <button key={v} type="button" onClick={() => setF({ ...f, value: v })} className={`px-2.5 py-1 rounded-full border text-[11px] cursor-pointer ${f.value === v ? "border-[#A45D41] bg-[#A45D41]/15 text-[#A45D41]" : "border-[#8D996E]/20"}`}>{v}</button>
        ))}
      </div>
      <Field label="¿Qué hizo?" muted={tone.muted} wide><textarea rows={3} value={f.message} onChange={(e) => setF({ ...f, message: e.target.value })} placeholder={guest ? "Lo que dijo el huésped" : "Me ayudó a cubrir la cocina cuando…"} className={field} /></Field>
      <button type="button" onClick={() => void send()} className={primary}><Heart className="w-4 h-4" /> Enviar reconocimiento</button>
      <p className={`text-[11px] ${tone.muted}`}>Queda en su historia en Pazionart y le llega una notificación.</p>
      {err && <p className="text-xs text-red-400">{err}</p>}
    </Modal>
  );
}

function GoalRow({ g, tone, field, onDone }: { g: CareerGoal; tone: Tone; field: string; onDone: () => void }) {
  const [progress, setProgress] = useState(g.progress);
  const [note, setNote] = useState(g.note);
  const [saved, setSaved] = useState(false);
  const dirty = progress !== g.progress || note !== g.note;
  const save = async () => {
    try {
      await intranetFetch(`/api/career/goals/${g.id}/progress`, { method: "POST", body: JSON.stringify({ progress, note }) });
      setSaved(true);
      onDone();
    } catch (e) {
      window.alert((e as Error).message);
    }
  };
  return (
    <div className="border-t border-[#8D996E]/10 pt-2 space-y-1.5 text-xs">
      <div className="flex flex-wrap items-center gap-2">
        <Flag className="w-4 h-4 text-[#A45D41]" />
        <span className="flex-1 min-w-[10rem] text-sm"><Bold text={g.title} /></span>
        {g.dueDate && <span className={tone.muted}>para el {fmt(g.dueDate)}</span>}
        <Chip map={GOAL_STATUS} status={g.status} />
      </div>
      {g.status === "en_curso" && (
        <div className="flex flex-wrap items-center gap-2 pl-6">
          <input type="range" min={0} max={100} step={10} value={progress} onChange={(e) => { setProgress(Number(e.target.value)); setSaved(false); }} className="w-40 accent-[#A45D41]" />
          <span className="w-10 tabular-nums">{progress}%</span>
          <input value={note} onChange={(e) => { setNote(e.target.value); setSaved(false); }} placeholder="¿Cómo vas?" className={`${field} !py-1 text-xs flex-1 min-w-[10rem]`} />
          {dirty && <button type="button" onClick={() => void save()} className={outline}>Guardar</button>}
          {saved && !dirty && <span className="text-emerald-500">Guardado</span>}
        </div>
      )}
    </div>
  );
}

/** Solicitudes, plan de carrera y reconocimientos en la ficha de cada persona. */
export function MyCareerPanel({ tone, field }: { tone: Tone; field: string }) {
  const [data, setData] = useState<MeCareer | null>(null);
  const [tick, setTick] = useState(0);
  const [form, setForm] = useState<"request" | "recognize" | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    let active = true;
    intranetFetch<MeCareer>("/api/career/me")
      .then((d) => active && setData(d))
      .catch((e: Error) => active && setError(e.message));
    return () => {
      active = false;
    };
  }, [tick]);
  if (error) return <p className="text-xs text-red-400">{error}</p>;
  if (!data) return <Loader2 className="w-5 h-5 animate-spin text-[#8D996E]" />;
  if (data.none) return null;
  const refresh = () => {
    setTick((t) => t + 1);
    window.dispatchEvent(new Event("pz-talent-changed"));
  };
  const enroll = async (id: string) => {
    try {
      await intranetFetch(`/api/career/enroll/${id}`, { method: "POST", body: "{}" });
      refresh();
    } catch (e) {
      window.alert((e as Error).message);
    }
  };
  const card = `rounded-2xl border p-4 space-y-2 ${tone.surface}`;
  return (
    <div className="space-y-4">
      <div className={card}>
        <div className="flex flex-wrap items-center gap-2">
          <p className="text-sm font-semibold flex-1 flex items-center gap-2"><Inbox className="w-4 h-4 text-[#A45D41]" /> Mis solicitudes</p>
          <button type="button" onClick={() => setForm("request")} className={primary}><Plus className="w-4 h-4" /> Nueva solicitud</button>
        </div>
        <p className={`text-[11px] ${tone.muted}`}>Permisos, cambio de turno, cuenta de pago o tus datos. Para vacaciones, horas extra o incapacidades usa «Reportar» en «Mis novedades».</p>
        {data.requests.map((r) => (
          <div key={r.id} className="flex flex-wrap items-center gap-2 text-xs border-t border-[#8D996E]/10 pt-2">
            <div className="flex-1 min-w-[12rem]">
              <p className="text-sm font-medium">{r.kindLabel} <span className={`font-normal ${tone.muted}`}>· {fmt(r.createdAt)}</span></p>
              <p className={tone.muted}>{requestDetail(r)}</p>
              {r.response && <p>Respuesta de {r.decidedBy}: «{r.response}»</p>}
            </div>
            <Chip map={REQ_STATUS} status={r.status} />
            {r.status === "pendiente" && (
              <button type="button" onClick={() => void intranetFetch(`/api/career/requests/${r.id}/cancel`, { method: "POST", body: "{}" }).then(refresh)} className={`underline cursor-pointer ${tone.muted}`}>Cancelar</button>
            )}
          </div>
        ))}
      </div>

      <div id="carrera" className={`${card} scroll-mt-4`}>
        <p className="text-sm font-semibold flex items-center gap-2"><TrendingUp className="w-4 h-4 text-[#A45D41]" /> Mi plan de carrera</p>
        <p className="text-xs">
          {data.plan.currentRole ? <>Hoy: <b>{data.plan.currentRole}</b></> : "Tu cargo aún no está en la ficha."}
          {data.plan.targetRole && <> → Próximo paso: <b className="text-[#A45D41]">{data.plan.targetRole}</b></>}
        </p>
        {data.plan.notes && <p className={`text-xs whitespace-pre-wrap ${tone.muted}`}><Bold text={data.plan.notes} /></p>}
        {!data.plan.targetRole && !data.goals.length && <p className={`text-xs ${tone.muted}`}>Dirección define contigo tu próximo paso y tus metas, por ejemplo después de tu evaluación de desempeño.</p>}
        {data.goals.length > 0 && <p className="text-xs font-semibold pt-1 flex items-center gap-1.5"><Target className="w-3.5 h-3.5" /> Mis metas</p>}
        {data.goals.map((g) => <GoalRow key={`${g.id}-${g.progress}-${g.note}`} g={g} tone={tone} field={field} onDone={refresh} />)}
        {data.suggested.length > 0 && (
          <>
            <p className="text-xs font-semibold pt-2">Capacitaciones sugeridas</p>
            {data.suggested.map((s) => (
              <div key={s.id} className="flex flex-wrap items-center gap-2 text-xs border-t border-[#8D996E]/10 pt-2">
                <span className="flex-1"><Bold text={s.title} /> <span className={tone.muted}>· {s.hours} h · {s.reason}</span></span>
                <button type="button" onClick={() => void enroll(s.id)} className={outline}>Inscribirme</button>
              </div>
            ))}
          </>
        )}
      </div>

      <div className={card}>
        <div className="flex flex-wrap items-center gap-2">
          <p className="text-sm font-semibold flex-1 flex items-center gap-2"><Award className="w-4 h-4 text-[#A45D41]" /> Mis reconocimientos {data.recognitions.length > 0 && <span className={tone.muted}>· {data.recognitions.length}</span>}</p>
          <button type="button" onClick={() => setForm("recognize")} className={outline}><Heart className="w-4 h-4" /> Reconocer a un compañero</button>
        </div>
        {data.recognitions.length === 0 && <p className={`text-xs ${tone.muted}`}>Aquí quedan las felicitaciones del equipo, de Dirección y de los huéspedes.</p>}
        {data.recognitions.map((r) => (
          <div key={r.id} className="text-xs border-t border-[#8D996E]/10 pt-2">
            <p><b className="text-[#A45D41]">🌟 {r.value}</b> <span className={tone.muted}>· {r.sourceLabel} · {fmt(r.createdAt)}</span></p>
            <p className="text-sm">«<Bold text={r.message} />»</p>
            <p className={tone.muted}>— {r.fromName}</p>
          </div>
        ))}
      </div>
      {form === "request" && <RequestForm data={data} tone={tone} field={field} onClose={() => setForm(null)} onDone={() => { setForm(null); refresh(); }} />}
      {form === "recognize" && <RecognizeForm team={data.team} values={data.values} tone={tone} field={field} onClose={() => setForm(null)} onDone={() => setForm(null)} />}
    </div>
  );
}
