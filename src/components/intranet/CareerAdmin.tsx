"use client";

import { useEffect, useState } from "react";
import { Check, Heart, Loader2, Plus, TrendingUp, X } from "lucide-react";
import { intranetFetch } from "@/lib/intranet";
import { Field, Modal, fmt, outline, primary, type Tone } from "./talentUi";
import { Chip, GOAL_STATUS, REQ_STATUS, RecognizeForm, requestDetail, type CareerGoal, type CareerRequest, type Recognition } from "./MyCareerPanel";

interface AdminData {
  today: string;
  values: string[];
  requests: CareerRequest[];
  goals: CareerGoal[];
  recognitions: Recognition[];
  jobTitles: string[];
  employees: Array<{ id: string; name: string; jobTitle: string; area: string; plan: { target_role: string; notes: string } | null; reviews: Array<{ id: string; period: string; goals: string }> }>;
}

function PlanModal({ emp, data, tone, field, onClose, onDone }: { emp: AdminData["employees"][number]; data: AdminData; tone: Tone; field: string; onClose: () => void; onDone: () => void }) {
  const [target, setTarget] = useState(emp.plan?.target_role || "");
  const [notes, setNotes] = useState(emp.plan?.notes || "");
  const [titles, setTitles] = useState("");
  const [due, setDue] = useState("");
  const [reviewId, setReviewId] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const goals = data.goals.filter((g) => g.employeeId === emp.id);
  const fromReview = (id: string) => {
    setReviewId(id);
    const r = emp.reviews.find((x) => x.id === id);
    if (r) setTitles(r.goals.split(/\n|;|•/).map((x) => x.replace(/^\s*[-*\d.)]+\s*/, "").trim()).filter(Boolean).join("\n"));
  };
  const save = async () => {
    setErr(null);
    try {
      if (target !== (emp.plan?.target_role || "") || notes !== (emp.plan?.notes || "")) await intranetFetch("/api/career/plans", { method: "POST", body: JSON.stringify({ employeeId: emp.id, targetRole: target, notes }) });
      const list = titles.split("\n").map((t) => t.trim()).filter(Boolean);
      if (list.length) await intranetFetch("/api/career/goals", { method: "POST", body: JSON.stringify({ employeeId: emp.id, titles: list, dueDate: due || null, reviewId: reviewId || null }) });
      onDone();
    } catch (e) {
      setErr((e as Error).message);
    }
  };
  const setGoal = async (g: CareerGoal, body: Record<string, unknown>) => {
    try {
      await intranetFetch(`/api/career/goals/${g.id}`, { method: "POST", body: JSON.stringify(body) });
      onDone();
    } catch (e) {
      window.alert((e as Error).message);
    }
  };
  return (
    <Modal title={`Plan de carrera · ${emp.name}`} tone={tone} onClose={onClose}>
      <p className="text-xs">Cargo actual: <b>{emp.jobTitle || "sin cargo en la ficha"}</b></p>
      <Field label="Próximo cargo al que apunta" muted={tone.muted} wide>
        <input list="pz-job-titles" value={target} onChange={(e) => setTarget(e.target.value)} placeholder="Jefe de cocina" className={field} />
        <datalist id="pz-job-titles">{data.jobTitles.map((j) => <option key={j} value={j} />)}</datalist>
      </Field>
      <Field label="Notas del plan (lo ve la persona)" muted={tone.muted} wide><textarea rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} className={field} /></Field>
      <p className={`text-[11px] ${tone.muted}`}>A la persona se le sugieren las capacitaciones virtuales marcadas como obligatorias para ese cargo, y puede inscribirse sola.</p>
      {goals.length > 0 && (
        <div className="space-y-1">
          <p className="text-sm font-semibold">Metas</p>
          {goals.map((g) => (
            <div key={g.id} className="flex flex-wrap items-center gap-2 text-xs border-t border-[#8D996E]/10 pt-1.5">
              <span className="flex-1 min-w-[10rem]">{g.title} <span className={tone.muted}>· {g.progress}%{g.dueDate ? ` · ${fmt(g.dueDate)}` : ""}{g.note ? ` · «${g.note}»` : ""}</span></span>
              <Chip map={GOAL_STATUS} status={g.status} />
              {g.status === "en_curso" && (
                <>
                  <button type="button" onClick={() => void setGoal(g, { status: "lograda" })} className="underline cursor-pointer text-emerald-500">Lograda</button>
                  <button type="button" onClick={() => void setGoal(g, { status: "no_lograda" })} className={`underline cursor-pointer ${tone.muted}`}>No lograda</button>
                </>
              )}
              <button type="button" onClick={() => window.confirm("¿Borrar esta meta?") && void setGoal(g, { delete: true })} className={`cursor-pointer ${tone.muted}`} aria-label="Borrar">✕</button>
            </div>
          ))}
        </div>
      )}
      <p className="text-sm font-semibold">Agregar metas</p>
      {emp.reviews.length > 0 && (
        <div className="flex flex-wrap gap-1.5 items-center text-xs">
          <span className={tone.muted}>Tomarlas de la evaluación:</span>
          {emp.reviews.map((r) => <button key={r.id} type="button" onClick={() => fromReview(r.id)} className={`px-2.5 py-1 rounded-full border cursor-pointer ${reviewId === r.id ? "border-[#8D996E] bg-[#8D996E]/20" : "border-[#8D996E]/20"}`}>{r.period}</button>)}
        </div>
      )}
      <Field label="Una meta por línea" muted={tone.muted} wide><textarea rows={3} value={titles} onChange={(e) => setTitles(e.target.value)} className={field} /></Field>
      <Field label="Fecha para lograrlas (opcional)" muted={tone.muted}><input type="date" value={due} onChange={(e) => setDue(e.target.value)} className={field} /></Field>
      <button type="button" onClick={() => void save()} className={primary}>Guardar y avisar</button>
      {err && <p className="text-xs text-red-400">{err}</p>}
    </Modal>
  );
}

/** Solicitudes del equipo, planes de carrera y reconocimientos (para quien administra). */
export function CareerAdmin({ tone, field }: { tone: Tone; field: string }) {
  const [data, setData] = useState<AdminData | null>(null);
  const [tick, setTick] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [plan, setPlan] = useState<AdminData["employees"][number] | null>(null);
  const [guest, setGuest] = useState(false);
  const [showDone, setShowDone] = useState(false);
  useEffect(() => {
    let active = true;
    intranetFetch<AdminData>("/api/career")
      .then((d) => active && setData(d))
      .catch((e: Error) => active && setError(e.message));
    return () => {
      active = false;
    };
  }, [tick]);
  if (error) return <p className="text-sm text-red-400">{error}</p>;
  if (!data) return <Loader2 className="w-5 h-5 animate-spin text-[#8D996E]" />;
  const refresh = () => setTick((t) => t + 1);
  const decide = async (r: CareerRequest, approve: boolean) => {
    const response = approve ? window.prompt("Comentario para la persona (opcional):", "") : window.prompt("¿Por qué no se aprueba?", "");
    if (response === null) return;
    try {
      const res = await intranetFetch<{ applied: string }>(`/api/career/requests/${r.id}/decide`, { method: "POST", body: JSON.stringify({ approve, response }) });
      if (res.applied) window.alert(res.applied);
      refresh();
    } catch (e) {
      window.alert((e as Error).message);
    }
  };
  const pending = data.requests.filter((r) => r.status === "pendiente");
  const done = data.requests.filter((r) => r.status !== "pendiente");
  const card = `rounded-2xl border p-4 space-y-2 ${tone.surface}`;
  const reqRow = (r: CareerRequest) => (
    <div key={r.id} className="flex flex-wrap items-center gap-2 text-xs border-t border-[#8D996E]/10 pt-2">
      <div className="flex-1 min-w-[14rem]">
        <p className="text-sm"><b>{r.employeeName}</b> · {r.kindLabel} <span className={tone.muted}>· {fmt(r.createdAt)}</span></p>
        <p className={tone.muted}>{requestDetail(r)}</p>
        {r.response && <p>{r.decidedBy}: «{r.response}»</p>}
      </div>
      <Chip map={REQ_STATUS} status={r.status} />
      {r.status === "pendiente" && (
        <>
          <button type="button" onClick={() => void decide(r, true)} className={primary}><Check className="w-4 h-4" /> Aprobar</button>
          <button type="button" onClick={() => void decide(r, false)} className={outline}><X className="w-4 h-4" /> No aprobar</button>
        </>
      )}
    </div>
  );
  return (
    <div className="space-y-4">
      <div className={card}>
        <p className="text-sm font-semibold">Solicitudes {pending.length > 0 && <span className="text-amber-500">· {pending.length} por revisar</span>}</p>
        {pending.length === 0 && <p className={`text-xs ${tone.muted}`}>No hay solicitudes pendientes.</p>}
        {pending.map(reqRow)}
        <p className={`text-[11px] ${tone.muted}`}>Al aprobar: el permiso de días completos queda como novedad de nómina, el turno pasa a quien lo cubre y la cuenta o los datos se actualizan en la ficha.</p>
        {done.length > 0 && (
          <button type="button" onClick={() => setShowDone(!showDone)} className={`text-xs underline cursor-pointer ${tone.muted}`}>{showDone ? "Ocultar" : "Ver"} resueltas ({done.length})</button>
        )}
        {showDone && done.map(reqRow)}
      </div>

      <div className={card}>
        <p className="text-sm font-semibold flex items-center gap-2"><TrendingUp className="w-4 h-4 text-[#A45D41]" /> Planes de carrera</p>
        <div className="divide-y divide-[#8D996E]/10">
          {data.employees.map((e) => {
            const gs = data.goals.filter((g) => g.employeeId === e.id);
            const open = gs.filter((g) => g.status === "en_curso");
            return (
              <div key={e.id} className="flex flex-wrap items-center gap-2 py-2 text-xs">
                <span className="flex-1 min-w-[12rem]"><b>{e.name}</b> <span className={tone.muted}>· {e.jobTitle || "sin cargo"}{e.plan?.target_role ? ` → ${e.plan.target_role}` : ""}</span></span>
                <span className={tone.muted}>{gs.length ? `${open.length} metas en curso · ${gs.filter((g) => g.status === "lograda").length} logradas` : "Sin metas"}</span>
                <button type="button" onClick={() => setPlan(e)} className={outline}><Plus className="w-4 h-4" /> Plan y metas</button>
              </div>
            );
          })}
        </div>
      </div>

      <div className={card}>
        <div className="flex flex-wrap items-center gap-2">
          <p className="text-sm font-semibold flex-1">Reconocimientos</p>
          <button type="button" onClick={() => setGuest(true)} className={outline}><Heart className="w-4 h-4" /> Registrar felicitación</button>
        </div>
        {data.recognitions.length === 0 && <p className={`text-xs ${tone.muted}`}>Cuando un huésped felicite a alguien (en persona, en una reseña o por WhatsApp), regístralo aquí: queda en la ficha de esa persona.</p>}
        {data.recognitions.map((r) => (
          <p key={r.id} className="text-xs border-t border-[#8D996E]/10 pt-2">
            <b>{r.employeeName}</b> · <span className="text-[#A45D41]">{r.value}</span> · «{r.message}» <span className={tone.muted}>— {r.fromName}, {r.sourceLabel.toLowerCase()}, {fmt(r.createdAt)}</span>
          </p>
        ))}
      </div>
      {plan && <PlanModal emp={plan} data={data} tone={tone} field={field} onClose={() => setPlan(null)} onDone={() => { setPlan(null); refresh(); }} />}
      {guest && <RecognizeForm guest team={data.employees} values={data.values} tone={tone} field={field} onClose={() => setGuest(false)} onDone={() => { setGuest(false); refresh(); }} />}
    </div>
  );
}
