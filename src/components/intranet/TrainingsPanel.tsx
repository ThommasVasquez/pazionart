"use client";

import Bold from "./Bold";
import { useEffect, useRef, useState } from "react";
import { Award, CheckCircle2, Download, FileSignature, Loader2, Plus, Star, Upload } from "lucide-react";
import { getApiBase, getStoredToken, getTodayBogota, intranetFetch, openAuthedFile } from "@/lib/intranet";
import { StrictFileVideo, StrictYouTube, type Checkpoint } from "./StrictVideo";
import { printTrainingCertificate } from "./trainingCertificate";
import { Field, Modal, People, fmt, outline, primary, type Employee, type Row, type Tone } from "./talentUi";

// ---------------- Tipos ----------------
interface QuizQ {
  q: string;
  options: string[];
  answer: number;
}
type CheckpointFull = Checkpoint & { answer?: number };
interface Material {
  kind: "enlace" | "youtube" | "pdf" | "video" | "imagen";
  title: string;
  url: string | null;
  fileType: string | null;
  videoId?: string | null;
  checkpoints?: CheckpointFull[];
}
export type MyTraining = Row & { materials: Material[]; quizCount: number; attemptsLeft: number | null; viewed: number[]; passed: boolean; canSign: boolean; state: string };
type Attendee = Row & { viewed: number; state: string };
export type MgrTraining = Row & {
  attendees: Attendee[];
  materials: Material[];
  quiz: QuizQ[];
  required: { all?: boolean; areas?: string[]; jobTitles?: string[] };
  rating: number | null;
  feedback: Array<{ name: string; rating: number | null; text: string }>;
};
export interface ComplianceRow {
  employeeId: string;
  name: string;
  jobTitle: string;
  area: string;
  percent: number | null;
  cells: Array<{ trainingId: string; state: string; expiresOn: string | null; dueDate: string | null }>;
}
interface TrainingsData {
  today: string;
  trainingKinds: Record<string, string>;
  trainings: MgrTraining[];
  requiredIds: string[];
  matrix: ComplianceRow[];
  areas: string[];
  jobTitles: string[];
  employees: Employee[];
  withoutInduction: string[];
}

const STATE: Record<string, { label: string; cls: string }> = {
  vigente: { label: "Vigente", cls: "bg-emerald-500/15 text-emerald-500" },
  por_vencer: { label: "Por vencer", cls: "bg-amber-500/15 text-amber-500" },
  vencida: { label: "Vencida", cls: "bg-red-500/15 text-red-400" },
  pendiente: { label: "Pendiente", cls: "bg-amber-500/10 text-amber-500" },
  atrasada: { label: "Atrasada", cls: "bg-red-500/15 text-red-400" },
  sin_asignar: { label: "Sin asignar", cls: "bg-[#8D996E]/15" },
};
const VALIDITY = [[0, "No vence"], [3, "3 meses"], [6, "6 meses"], [12, "1 año"], [18, "18 meses"], [24, "2 años"], [36, "3 años"]] as const;
const RATING = ["", "Mala", "Regular", "Buena", "Muy buena", "Excelente"];
const toSec = (mmss: string) => {
  const [m, s] = mmss.split(":").map((x) => Number(x) || 0);
  return mmss.includes(":") ? m * 60 + s : m;
};
const toMmss = (sec: number) => `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, "0")}`;

function StateChip({ state }: { state: string }) {
  const s = STATE[state] || { label: state, cls: "" };
  return <span className={`px-2 py-0.5 rounded-full text-[11px] font-semibold whitespace-nowrap ${s.cls}`}>{s.label}</span>;
}

function Stars({ value, onChange }: { value: number; onChange: (n: number) => void }) {
  return (
    <div className="flex items-center gap-1">
      {[1, 2, 3, 4, 5].map((n) => (
        <button key={n} type="button" onClick={() => onChange(n)} aria-label={RATING[n]} className="cursor-pointer">
          <Star className={`w-6 h-6 ${n <= value ? "fill-[#A45D41] text-[#A45D41]" : "text-[#8D996E]/50"}`} />
        </button>
      ))}
      {value > 0 && <span className="text-xs ml-1">{RATING[value]}</span>}
    </div>
  );
}

// ---------------- Para cada persona ----------------
interface QuizSession {
  questions: Array<{ q: string; options: string[] }>;
  timeLimitMin: number;
  attemptsLeft: number | null;
  deadline: number | null;
}

function QuizRunner({ t, tone, onPassed, onAttempt }: { t: MyTraining; tone: Tone; onPassed: () => void; onAttempt: (left: number | null) => void }) {
  const [session, setSession] = useState<QuizSession | null>(null);
  const [answers, setAnswers] = useState<number[]>([]);
  const [left, setLeft] = useState<number | null>(null);
  const [result, setResult] = useState<{ score: number; right: number; total: number; passed: boolean; passScore: number; late: boolean; attemptsLeft: number | null } | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const submit = async (auto = false) => {
    if (!session || busy) return;
    setBusy(true);
    try {
      const r = await intranetFetch<NonNullable<typeof result>>(`/api/talent/trainings/${t.id}/quiz`, { method: "POST", body: JSON.stringify({ answers: answers.map((x) => (x < 0 && auto ? 99 : x)) }) });
      setResult(r);
      setSession(null);
      onAttempt(r.attemptsLeft);
      if (r.passed) onPassed();
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  const submitRef = useRef(submit);
  useEffect(() => {
    submitRef.current = submit;
  });
  useEffect(() => {
    if (!session?.deadline) return;
    const id = setInterval(() => {
      const s = Math.max(0, Math.round((session.deadline! - Date.now()) / 1000));
      setLeft(s);
      if (s === 0) {
        clearInterval(id);
        void submitRef.current(true);
      }
    }, 1000);
    return () => clearInterval(id);
  }, [session]);
  const start = async () => {
    setErr(null);
    setResult(null);
    try {
      const r = await intranetFetch<Omit<QuizSession, "deadline">>(`/api/talent/trainings/${t.id}/quiz/start`, { method: "POST", body: "{}" });
      const deadline = r.timeLimitMin ? Date.now() + r.timeLimitMin * 60000 : null;
      setSession({ ...r, deadline });
      setLeft(r.timeLimitMin ? r.timeLimitMin * 60 : null);
      setAnswers(r.questions.map(() => -1));
    } catch (e) {
      setErr((e as Error).message);
    }
  };
  if (!session)
    return (
      <div className="space-y-2">
        {result && (
          <p className={`text-xs ${result.passed ? "text-emerald-500" : "text-amber-500"}`}>
            {result.late ? "Se acabó el tiempo. " : ""}Acertaste {result.right} de {result.total} ({result.score}%).{" "}
            {result.passed ? "¡Aprobaste!" : `Necesitas ${result.passScore}%. Repasa el material y vuelve a intentarlo.`}
            {!result.passed && result.attemptsLeft !== null ? ` Te quedan ${result.attemptsLeft} intentos.` : ""}
          </p>
        )}
        {!result?.passed && (
          <button type="button" onClick={() => void start()} className={primary}>{result ? "Intentar de nuevo" : "Empezar la evaluación"}</button>
        )}
        <p className={`text-[11px] ${tone.muted}`}>
          {t.quizCount} preguntas{Number(t.time_limit_min) ? ` · ${t.time_limit_min} minutos` : ""}{t.attemptsLeft !== null ? ` · ${t.attemptsLeft} intentos` : ""} · necesitas {t.pass_score}% para aprobar. Las preguntas y el orden de las respuestas cambian en cada intento.
        </p>
        {err && <p className="text-xs text-red-400">{err}</p>}
      </div>
    );
  return (
    <div className="space-y-3">
      {left !== null && (
        <p className={`text-xs font-semibold ${left < 60 ? "text-red-400" : ""}`}>Tiempo: {toMmss(left)}</p>
      )}
      {session.questions.map((q, i) => (
        <div key={i} className="text-xs space-y-1">
          <p className="font-medium">{i + 1}. {q.q}</p>
          {q.options.map((o, k) => (
            <label key={k} className="flex items-center gap-2 cursor-pointer">
              <input type="radio" name={`q-${i}`} checked={answers[i] === k} onChange={() => setAnswers(answers.map((x, j) => (j === i ? k : x)))} /> {o}
            </label>
          ))}
        </div>
      ))}
      <button type="button" disabled={busy || answers.some((x) => x < 0)} onClick={() => void submit()} className={primary}>{busy && <Loader2 className="w-4 h-4 animate-spin" />} Enviar respuestas</button>
      {err && <p className="text-xs text-red-400">{err}</p>}
    </div>
  );
}

function VirtualTraining({ t, tone, field, onClose }: { t: MyTraining; tone: Tone; field: string; onClose: () => void }) {
  const [viewed, setViewed] = useState<number[]>(t.viewed);
  const [videos, setVideos] = useState<Record<number, string>>({});
  const [current, setCurrent] = useState<number | null>(null);
  const [passed, setPassed] = useState(t.passed);
  const [rating, setRating] = useState(0);
  const [feedback, setFeedback] = useState("");
  const [cert, setCert] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const allViewed = t.materials.every((_, i) => viewed.includes(i));
  const unlocked = (i: number) => t.materials.slice(0, i).every((_, j) => viewed.includes(j));
  const survey = Boolean(t.survey);
  const mark = async (i: number) => {
    if (viewed.includes(i)) return;
    try {
      const r = await intranetFetch<{ viewed: number[] }>(`/api/talent/trainings/${t.id}/viewed`, { method: "POST", body: JSON.stringify({ index: i }) });
      setViewed(r.viewed);
      setCurrent(null);
    } catch (e) {
      setErr((e as Error).message);
    }
  };
  const start = async (i: number, duration: number, reason?: string) => {
    try {
      await intranetFetch(`/api/talent/trainings/${t.id}/start`, { method: "POST", body: JSON.stringify({ index: i, duration, reason }) });
    } catch (e) {
      setErr((e as Error).message);
    }
  };
  const checkpoint = async (i: number, cp: number, answer: number) => {
    try {
      const r = await intranetFetch<{ correct: boolean }>(`/api/talent/trainings/${t.id}/checkpoint`, { method: "POST", body: JSON.stringify({ index: i, cp, answer }) });
      return r.correct;
    } catch (e) {
      setErr((e as Error).message);
      return false;
    }
  };
  const openMaterial = async (m: Material, i: number) => {
    setErr(null);
    if (!unlocked(i)) return setErr("Termina primero el material anterior.");
    try {
      if (m.kind === "youtube") return setCurrent(i);
      if (m.kind === "video") {
        setCurrent(i);
        if (videos[i]) return;
        setBusy(true);
        const res = await fetch(`${getApiBase()}/api/talent/trainings/${t.id}/files/${i}`, { headers: { Authorization: `Bearer ${getStoredToken() || ""}` } });
        if (!res.ok) throw new Error("No se pudo cargar el video.");
        const url = URL.createObjectURL(await res.blob());
        setVideos((v) => ({ ...v, [i]: url }));
        setBusy(false);
        return;
      }
      if (m.kind === "enlace" && m.url) window.open(m.url, "_blank", "noopener");
      else await openAuthedFile(`/api/talent/trainings/${t.id}/files/${i}`);
      await mark(i);
    } catch (e) {
      setBusy(false);
      setErr((e as Error).message);
    }
  };
  const sign = async () => {
    try {
      const r = await intranetFetch<{ code: string }>(`/api/talent/trainings/${t.id}/sign`, { method: "POST", body: JSON.stringify({ rating, feedback }) });
      setCert(r.code);
    } catch (e) {
      setErr((e as Error).message);
    }
  };
  const close = () => {
    Object.values(videos).forEach((u) => URL.revokeObjectURL(u));
    onClose();
  };
  const LABEL: Record<string, string> = { enlace: "Abrir enlace", youtube: "Ver video", video: "Ver video", pdf: "Abrir PDF", imagen: "Ver imagen" };
  if (cert)
    return (
      <Modal title={String(t.title)} tone={tone} onClose={close}>
        <div className="text-center space-y-3 py-4">
          <Award className="w-12 h-12 mx-auto text-[#A45D41]" />
          <p className="text-base font-semibold">¡Terminaste la capacitación!</p>
          <p className={`text-xs ${tone.muted}`}>Tu certificado tiene código y QR para verificarlo en línea. Lo encuentras siempre en «Mis capacitaciones».</p>
          <button type="button" onClick={() => void printTrainingCertificate(cert)} className={primary}><Award className="w-4 h-4" /> Ver mi certificado</button>
        </div>
      </Modal>
    );
  const step = (n: number) => (t.quizCount ? n : n === 3 ? 2 : n);
  return (
    <Modal title={String(t.title)} tone={tone} onClose={close}>
      {t.content && <p className="text-sm whitespace-pre-wrap"><Bold text={String(t.content)} /></p>}
      <p className="text-sm font-semibold">1. Material en orden ({viewed.length}/{t.materials.length})</p>
      <div className="space-y-1.5">
        {t.materials.map((m, i) => {
          const locked = !unlocked(i);
          const isVid = m.kind === "video" || m.kind === "youtube";
          const cps = m.checkpoints || [];
          return (
            <div key={i} className="space-y-1.5">
              <button type="button" disabled={locked} onClick={() => void openMaterial(m, i)} className={`w-full text-left flex items-center gap-2 p-2 rounded-lg border text-xs ${locked ? "opacity-40" : "cursor-pointer"} ${viewed.includes(i) ? "border-emerald-500/40" : current === i ? "border-[#A45D41]" : "border-[#8D996E]/25"}`}>
                {viewed.includes(i) ? <CheckCircle2 className="w-4 h-4 text-emerald-500" /> : <span className="w-4 h-4 rounded-full border border-[#8D996E]/50 text-[10px] leading-[14px] text-center">{i + 1}</span>}
                <span className="flex-1">{m.title}{cps.length ? <span className={tone.muted}> · {cps.length} {cps.length === 1 ? "pregunta" : "preguntas"}</span> : null}</span>
                <span className={tone.muted}>{locked ? "Bloqueado" : viewed.includes(i) ? "Visto" : LABEL[m.kind]}</span>
              </button>
              {current === i && isVid && !viewed.includes(i) && (
                m.kind === "youtube" && m.videoId ? (
                  <StrictYouTube videoId={m.videoId} muted={tone.muted} checkpoints={cps} onCheckpoint={(k, a) => checkpoint(i, k, a)} onStart={(d, r) => start(i, d, r)} onDone={() => void mark(i)} />
                ) : videos[i] ? (
                  <StrictFileVideo src={videos[i]} muted={tone.muted} checkpoints={cps} onCheckpoint={(k, a) => checkpoint(i, k, a)} onStart={(d, r) => start(i, d, r)} onDone={() => void mark(i)} />
                ) : null
              )}
            </div>
          );
        })}
        {busy && <p className={`text-xs inline-flex items-center gap-2 ${tone.muted}`}><Loader2 className="w-4 h-4 animate-spin text-[#8D996E]" /> Cargando el video…</p>}
      </div>
      {t.quizCount > 0 && (
        <>
          <p className={`text-sm font-semibold ${allViewed ? "" : "opacity-50"}`}>2. Evaluación {passed && <span className="text-emerald-500">· aprobada</span>}</p>
          {!allViewed && <p className={`text-xs ${tone.muted}`}>Se habilita cuando termines todo el material.</p>}
          {allViewed && !passed && <QuizRunner t={t} tone={tone} onPassed={() => setPassed(true)} onAttempt={() => {}} />}
        </>
      )}
      <p className={`text-sm font-semibold ${allViewed && passed ? "" : "opacity-50"}`}>{step(3)}. {survey ? "Califica y firma" : "Firmar"}</p>
      {allViewed && passed && survey && (
        <div className="space-y-2">
          <p className="text-xs">¿Qué tal te pareció esta capacitación?</p>
          <Stars value={rating} onChange={setRating} />
          <textarea rows={2} value={feedback} onChange={(e) => setFeedback(e.target.value)} placeholder="¿Qué aprendiste o qué mejorarías? (opcional)" className={field} />
        </div>
      )}
      <button type="button" disabled={!allViewed || !passed || (survey && !rating)} onClick={() => void sign()} className={primary}><FileSignature className="w-4 h-4" /> Terminé la capacitación: firmar</button>
      {err && <p className="text-xs text-red-400">{err}</p>}
    </Modal>
  );
}

export function MyTrainings({ trainings, history, kinds, tone, field, onChange }: { trainings: MyTraining[]; history: Row[]; kinds: Record<string, string>; tone: Tone; field: string; onChange: () => void }) {
  const [taking, setTaking] = useState<MyTraining | null>(null);
  const pending = trainings.filter((t) => !t.signed_at);
  const signPresencial = async (id: string) => {
    try {
      await intranetFetch(`/api/talent/trainings/${id}/sign`, { method: "POST", body: "{}" });
    } catch (e) {
      window.alert((e as Error).message);
    }
    onChange();
  };
  return (
    <div className={`rounded-2xl border p-4 space-y-2 ${tone.surface}`}>
      <p className="text-sm font-semibold">Mis capacitaciones {pending.length > 0 && <span className="text-amber-500">· {pending.length} por hacer</span>}</p>
      {trainings.map((t) => {
        const virtual = t.modality === "virtual";
        return (
          <div key={String(t.id)} className="flex flex-wrap items-center gap-2 text-xs border-t border-[#8D996E]/10 pt-2">
            <div className="flex-1 min-w-[12rem]">
              <p className="text-sm font-medium">{String(t.title)}</p>
              <p className={tone.muted}>
                {virtual ? "Virtual · " : ""}{kinds[String(t.kind)]} · {t.hours} h
                {t.signed_at ? ` · terminada el ${fmt(t.signed_at)}${t.score != null ? ` con ${t.score}%` : ""}${t.expires_on ? ` · vence el ${fmt(t.expires_on)}` : ""}` : t.due_date ? ` · hazla antes del ${fmt(t.due_date)}` : ""}
              </p>
            </div>
            <StateChip state={t.state} />
            {t.signed_at ? (
              t.cert_code ? <button type="button" onClick={() => void printTrainingCertificate(String(t.cert_code))} className={outline}><Award className="w-4 h-4" /> Certificado</button> : <span className="inline-flex items-center gap-1 text-emerald-500"><CheckCircle2 className="w-4 h-4" /> Firmada</span>
            ) : virtual ? (
              <button type="button" onClick={() => setTaking(t)} className={primary}>{t.viewed.length ? "Continuar" : "Empezar"}</button>
            ) : (
              <button type="button" onClick={() => void signPresencial(String(t.id))} className={primary}>Asistí: firmar</button>
            )}
          </div>
        );
      })}
      {history.length > 0 && (
        <details className="pt-2">
          <summary className={`text-xs cursor-pointer ${tone.muted}`}>Historial y certificados ({history.length})</summary>
          {history.map((h) => (
            <div key={String(h.id)} className="flex flex-wrap items-center gap-2 text-xs pt-1.5">
              <span className="flex-1">{String(h.title)} · {fmt(h.completed_at)}{h.score != null ? ` · ${h.score}%` : ""}{h.expires_on ? ` · ${String(h.expires_on) < getTodayBogota() ? "venció" : "vence"} el ${fmt(h.expires_on)}` : ""}</span>
              <button type="button" onClick={() => void printTrainingCertificate(String(h.cert_code))} className="underline cursor-pointer">{String(h.cert_number)}</button>
            </div>
          ))}
        </details>
      )}
      {taking && <VirtualTraining t={taking} tone={tone} field={field} onClose={() => { setTaking(null); onChange(); }} />}
    </div>
  );
}

// ---------------- Para quien administra ----------------
function QuizBuilder({ quiz, setQuiz, tone, field }: { quiz: QuizQ[]; setQuiz: (q: QuizQ[]) => void; tone: Tone; field: string }) {
  const upd = (i: number, v: Partial<QuizQ>) => setQuiz(quiz.map((x, j) => (j === i ? { ...x, ...v } : x)));
  return (
    <div className="space-y-2">
      {quiz.map((q, i) => (
        <div key={i} className={`rounded-xl border p-2 space-y-1 ${tone.surface}`}>
          <div className="flex gap-2">
            <input value={q.q} onChange={(e) => upd(i, { q: e.target.value })} placeholder={`Pregunta ${i + 1}`} className={field} />
            <button type="button" onClick={() => setQuiz(quiz.filter((_, j) => j !== i))} className={`text-xs cursor-pointer ${tone.muted}`} aria-label="Quitar pregunta">✕</button>
          </div>
          {q.options.map((o, k) => (
            <label key={k} className="flex items-center gap-2 text-xs">
              <input type="radio" name={`ans-${i}`} checked={q.answer === k} onChange={() => upd(i, { answer: k })} title="Respuesta correcta" />
              <input value={o} onChange={(e) => upd(i, { options: q.options.map((x, m) => (m === k ? e.target.value : x)) })} placeholder={`Opción ${k + 1}`} className={`${field} !py-1 text-xs`} />
            </label>
          ))}
          <div className="flex gap-3 text-[11px]">
            {q.options.length < 6 && <button type="button" onClick={() => upd(i, { options: [...q.options, ""] })} className={`underline cursor-pointer ${tone.muted}`}>+ opción</button>}
            <span className={tone.muted}>Marca el círculo de la respuesta correcta.</span>
          </div>
        </div>
      ))}
      <button type="button" onClick={() => setQuiz([...quiz, { q: "", options: ["", "", ""], answer: 0 }])} className={outline}><Plus className="w-4 h-4" /> Pregunta</button>
    </div>
  );
}

type CpDraft = { at: string; q: string; options: string[]; answer: number };
function CheckpointEditor({ value, onChange, tone, field }: { value: CpDraft[]; onChange: (v: CpDraft[]) => void; tone: Tone; field: string }) {
  const upd = (i: number, v: Partial<CpDraft>) => onChange(value.map((x, j) => (j === i ? { ...x, ...v } : x)));
  return (
    <div className="pl-3 border-l-2 border-[#8D996E]/25 space-y-1.5">
      {value.map((c, i) => (
        <div key={i} className="space-y-1">
          <div className="flex gap-2">
            <input value={c.at} onChange={(e) => upd(i, { at: e.target.value })} placeholder="1:30" title="Minuto:segundo en que se detiene el video" className={`${field} !w-20 !py-1 text-xs`} />
            <input value={c.q} onChange={(e) => upd(i, { q: e.target.value })} placeholder="Pregunta que aparece en ese momento" className={`${field} !py-1 text-xs`} />
            <button type="button" onClick={() => onChange(value.filter((_, j) => j !== i))} className={`text-xs cursor-pointer ${tone.muted}`} aria-label="Quitar">✕</button>
          </div>
          {c.options.map((o, k) => (
            <label key={k} className="flex items-center gap-2 text-xs pl-[5.5rem]">
              <input type="radio" name={`cp-${i}-${c.q}`} checked={c.answer === k} onChange={() => upd(i, { answer: k })} />
              <input value={o} onChange={(e) => upd(i, { options: c.options.map((x, m) => (m === k ? e.target.value : x)) })} placeholder={`Opción ${k + 1}`} className={`${field} !py-0.5 text-xs`} />
            </label>
          ))}
        </div>
      ))}
      <button type="button" onClick={() => onChange([...value, { at: "", q: "", options: ["", "", ""], answer: 0 }])} className={`text-[11px] underline cursor-pointer ${tone.muted}`}>+ pregunta dentro del video</button>
    </div>
  );
}
const cpOut = (list: CpDraft[]) => list.filter((c) => c.q.trim() && c.at.trim()).map((c) => ({ at: toSec(c.at), q: c.q, options: c.options.filter((o) => o.trim()), answer: c.answer }));
const isYouTube = (u: string) => /(youtube\.com\/(watch|embed|shorts|live)|youtu\.be\/)/i.test(u);

function RequiredPicker({ value, onChange, data, tone }: { value: { all: boolean; areas: string[]; jobTitles: string[] }; onChange: (v: { all: boolean; areas: string[]; jobTitles: string[] }) => void; data: TrainingsData; tone: Tone }) {
  const toggle = (k: "areas" | "jobTitles", x: string) => onChange({ ...value, [k]: value[k].includes(x) ? value[k].filter((y) => y !== x) : [...value[k], x] });
  const chip = (on: boolean) => `px-2.5 py-1 rounded-full border text-[11px] cursor-pointer ${on ? "border-[#8D996E] bg-[#8D996E]/20" : "border-[#8D996E]/20"}`;
  return (
    <div className="space-y-1.5 text-xs">
      <label className="flex items-center gap-2 cursor-pointer"><input type="checkbox" checked={value.all} onChange={(e) => onChange({ ...value, all: e.target.checked })} /> Obligatoria para todo el equipo</label>
      {!value.all && (
        <>
          {data.jobTitles.length > 0 && <div className="flex flex-wrap gap-1.5 items-center"><span className={tone.muted}>Cargos:</span>{data.jobTitles.map((j) => <button key={j} type="button" onClick={() => toggle("jobTitles", j)} className={chip(value.jobTitles.includes(j))}>{j}</button>)}</div>}
          {data.areas.length > 0 && <div className="flex flex-wrap gap-1.5 items-center"><span className={tone.muted}>Áreas:</span>{data.areas.map((a) => <button key={a} type="button" onClick={() => toggle("areas", a)} className={chip(value.areas.includes(a))}>{a}</button>)}</div>}
          {!data.jobTitles.length && !data.areas.length && <p className={tone.muted}>Pon el cargo y el área en la ficha laboral de cada persona para poder elegirlos aquí.</p>}
        </>
      )}
      <p className={`text-[11px] ${tone.muted}`}>Si es obligatoria, se le asigna sola a quien tenga ese cargo o área, también a quien entre después.</p>
    </div>
  );
}

function RulesModal({ t, data, tone, field, onClose, onDone }: { t: MgrTraining; data: TrainingsData; tone: Tone; field: string; onClose: () => void; onDone: () => void }) {
  const [required, setRequired] = useState({ all: Boolean(t.required?.all), areas: t.required?.areas || [], jobTitles: t.required?.jobTitles || [] });
  const [validity, setValidity] = useState(Number(t.validity_months) || 0);
  const [dueDays, setDueDays] = useState(String(t.due_days || 30));
  const [maxAttempts, setMaxAttempts] = useState(String(t.max_attempts || 0));
  const [archived, setArchived] = useState(Boolean(t.archived));
  const [err, setErr] = useState<string | null>(null);
  const save = async () => {
    try {
      await intranetFetch(`/api/talent/trainings/${t.id}/settings`, { method: "POST", body: JSON.stringify({ required, validityMonths: validity, dueDays: Number(dueDays), maxAttempts: Number(maxAttempts), archived }) });
      onDone();
    } catch (e) {
      setErr((e as Error).message);
    }
  };
  const virtual = t.modality === "virtual";
  return (
    <Modal title={`Reglas · ${t.title}`} tone={tone} onClose={onClose}>
      {virtual && <RequiredPicker value={required} onChange={setRequired} data={data} tone={tone} />}
      <div className="grid sm:grid-cols-3 gap-2">
        <Field label="Vigencia del certificado" muted={tone.muted}><select value={validity} onChange={(e) => setValidity(Number(e.target.value))} className={field}>{VALIDITY.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></Field>
        {virtual && <Field label="Días para hacerla" muted={tone.muted}><input inputMode="numeric" value={dueDays} onChange={(e) => setDueDays(e.target.value)} className={field} /></Field>}
        {virtual && t.quiz.length > 0 && <Field label="Intentos (0 = sin límite)" muted={tone.muted}><input inputMode="numeric" value={maxAttempts} onChange={(e) => setMaxAttempts(e.target.value)} className={field} /></Field>}
      </div>
      <label className="flex items-center gap-2 text-xs cursor-pointer"><input type="checkbox" checked={archived} onChange={(e) => setArchived(e.target.checked)} /> Archivar: ya no se asigna ni se renueva (el historial se conserva)</label>
      <button type="button" onClick={() => void save()} className={primary}>Guardar</button>
      {err && <p className="text-xs text-red-400">{err}</p>}
    </Modal>
  );
}

export function TrainingsTab({ data, tone, field, refresh }: { data: TrainingsData; tone: Tone; field: string; refresh: () => void }) {
  const empty = { title: "", kind: "capacitacion", trainingDate: getTodayBogota(), hours: "1", facilitator: "", content: "", modality: "presencial", dueDate: "", passScore: "80", dueDays: "30", validityMonths: 0, quizSize: "", shuffle: true, maxAttempts: "0", timeLimitMin: "0", survey: true };
  const [f, setF] = useState(empty);
  const [ids, setIds] = useState<string[]>([]);
  const [required, setRequired] = useState({ all: false, areas: [] as string[], jobTitles: [] as string[] });
  const [links, setLinks] = useState<Array<{ title: string; url: string; cps: CpDraft[]; ref?: number; kind?: string }>>([]);
  const [editing, setEditing] = useState<MgrTraining | null>(null);
  const [files, setFiles] = useState<Array<{ file: File; cps: CpDraft[]; duration?: number }>>([]);
  const [quiz, setQuiz] = useState<QuizQ[]>([]);
  const [open, setOpen] = useState(false);
  const [adding, setAdding] = useState<string | null>(null);
  const [addIds, setAddIds] = useState<string[]>([]);
  const [rules, setRules] = useState<MgrTraining | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const virtual = f.modality === "virtual";
  const reqOn = required.all || required.areas.length > 0 || required.jobTitles.length > 0;
  const openEdit = (t: MgrTraining) => {
    setF({
      title: String(t.title || ""), kind: String(t.kind || "capacitacion"), trainingDate: String(t.training_date || getTodayBogota()), hours: String(t.hours ?? 1), facilitator: String(t.facilitator || ""), content: String(t.content || ""),
      modality: String(t.modality || "presencial"), dueDate: "", passScore: String(t.pass_score ?? 80), dueDays: String(t.due_days || 30), validityMonths: Number(t.validity_months) || 0,
      quizSize: Number(t.quiz_size) ? String(t.quiz_size) : "", shuffle: t.shuffle !== 0, maxAttempts: String(t.max_attempts ?? 0), timeLimitMin: String(t.time_limit_min ?? 0), survey: t.survey !== 0,
    });
    setRequired({ all: Boolean(t.required?.all), areas: t.required?.areas || [], jobTitles: t.required?.jobTitles || [] });
    setLinks(t.materials.map((m, i) => ({ ref: i, kind: m.kind, title: m.title, url: m.url || "", cps: (m.checkpoints || []).map((c) => ({ at: toMmss(c.at), q: c.q, options: c.options, answer: c.answer ?? 0 })) })));
    setQuiz(t.quiz.map((q) => ({ ...q, options: [...q.options] })));
    setFiles([]);
    setIds([]);
    setErr(null);
    setEditing(t);
    setOpen(true);
  };
  const closeForm = () => {
    setOpen(false);
    setEditing(null);
    setF(empty);
    setIds([]);
    setRequired({ all: false, areas: [], jobTitles: [] });
    setLinks([]);
    setFiles([]);
    setQuiz([]);
  };
  const move = (i: number, d: number) => {
    const j = i + d;
    if (j < 0 || j >= links.length) return;
    const next = [...links];
    [next[i], next[j]] = [next[j], next[i]];
    setLinks(next);
  };
  const save = async () => {
    setErr(null);
    for (const x of files) {
      const late = x.duration ? cpOut(x.cps).find((c) => c.at >= x.duration! - 1) : null;
      if (late) return setErr(`La pregunta en ${toMmss(late.at)} de «${x.file.name}» queda después del final del video (dura ${toMmss(Math.floor(x.duration!))}).`);
    }
    setBusy("Guardando…");
    try {
      const r = await intranetFetch<{ id: string }>(editing ? `/api/talent/trainings/${editing.id}/edit` : "/api/talent/trainings", {
        method: "POST",
        body: JSON.stringify({
          ...f, hours: Number(f.hours), passScore: Number(f.passScore), dueDays: Number(f.dueDays), quizSize: Number(f.quizSize) || 0, maxAttempts: Number(f.maxAttempts) || 0, timeLimitMin: Number(f.timeLimitMin) || 0,
          employeeIds: ids, required: virtual ? required : null,
          links: virtual ? links.filter((l) => l.ref === undefined && l.url.trim()).map((l) => ({ title: l.title, url: l.url, checkpoints: cpOut(l.cps) })) : [],
          materials: virtual ? links.filter((l) => l.ref !== undefined || l.url.trim()).map((l) => (l.ref !== undefined ? { ref: l.ref, title: l.title, checkpoints: cpOut(l.cps) } : { title: l.title, url: l.url, checkpoints: cpOut(l.cps) })) : [],
          quiz: virtual ? quiz : [], willUpload: virtual && files.length > 0,
        }),
      });
      if (virtual && files.length) {
        for (const [i, { file, cps }] of files.entries()) {
          setBusy(`Subiendo ${i + 1} de ${files.length}: ${file.name}`);
          const cp = file.type.startsWith("video/") ? `&cp=${encodeURIComponent(JSON.stringify(cpOut(cps)))}` : "";
          await intranetFetch(`/api/talent/trainings/${r.id}/files?name=${encodeURIComponent(file.name)}${cp}`, { method: "POST", body: file, headers: { "Content-Type": file.type || "application/octet-stream" } });
        }
        if (!editing) await intranetFetch(`/api/talent/trainings/${r.id}/publish`, { method: "POST", body: "{}" });
      }
      closeForm();
      refresh();
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(null);
    }
  };
  const post = async (path: string, body: unknown) => {
    try {
      await intranetFetch(path, { method: "POST", body: JSON.stringify(body) });
      refresh();
    } catch (e) {
      window.alert((e as Error).message);
    }
  };
  const year = data.today.slice(0, 4);
  const hours = data.trainings.reduce((a, t) => a + Number(t.hours) * t.attendees.filter((x) => x.signed_at && String(x.signed_at).startsWith(year)).length, 0);
  const active = data.trainings.filter((t) => !t.archived);
  const archived = data.trainings.filter((t) => t.archived);
  const card = (t: MgrTraining) => {
    const done = t.attendees.filter((a) => a.signed_at).length;
    const isV = t.modality === "virtual";
    const req = t.required || {};
    const reqLabel = req.all ? "todo el equipo" : [...(req.jobTitles || []), ...(req.areas || [])].join(", ");
    return (
      <details key={String(t.id)} className={`rounded-xl border p-3 text-xs ${tone.surface}`}>
        <summary className="cursor-pointer flex flex-wrap items-center gap-2">
          <b className="text-sm">{String(t.title)}</b>
          {isV && <span className="px-2 py-0.5 rounded-full bg-[#8D996E]/20 text-[11px] font-semibold">Virtual</span>}
          {reqLabel && <span className="px-2 py-0.5 rounded-full bg-[#A45D41]/15 text-[#A45D41] text-[11px] font-semibold">Obligatoria</span>}
          <span className={tone.muted}>{data.trainingKinds[String(t.kind)]} · {fmt(t.training_date)} · {t.hours} h{Number(t.validity_months) ? ` · vence cada ${t.validity_months} meses` : ""}</span>
          <span className={`ml-auto ${done === t.attendees.length ? "text-emerald-500" : "text-amber-500"}`}>{done}/{t.attendees.length} {isV ? "terminaron" : "firmaron"}</span>
        </summary>
        <div className="pt-2 space-y-2">
          {reqLabel && <p>Obligatoria para: <b>{reqLabel}</b> · {t.due_days} días para hacerla</p>}
          {t.facilitator && <p>{isV ? "Preparó" : "Dictó"}: {String(t.facilitator)}</p>}
          {isV && (
            <p className={tone.muted}>
              Material: {t.materials.map((m) => `${m.title}${m.checkpoints?.length ? ` (${m.checkpoints.length} preguntas)` : ""}`).join(" · ") || "—"}
              {t.quiz.length ? ` · evaluación de ${Number(t.quiz_size) || t.quiz.length}${Number(t.quiz_size) ? ` de ${t.quiz.length}` : ""} preguntas, mínimo ${t.pass_score}%${Number(t.max_attempts) ? `, ${t.max_attempts} intentos` : ""}${Number(t.time_limit_min) ? `, ${t.time_limit_min} min` : ""}` : ""}
            </p>
          )}
          {t.rating !== null && <p>Satisfacción: <b>{t.rating}/5</b> ({t.feedback.length} comentarios)</p>}
          <div className="divide-y divide-[#8D996E]/10">
            {t.attendees.map((a) => (
              <div key={String(a.employee_id)} className="flex flex-wrap items-center gap-2 py-1.5">
                <span className="flex-1 min-w-[10rem]">{String(a.employee_name)}</span>
                <span className={tone.muted}>
                  {isV && !a.signed_at ? `${a.viewed}/${t.materials.length} vistos · ` : ""}
                  {Number(a.attempts) ? `${a.attempts} intentos · ` : ""}
                  {a.score != null ? `${a.score}% · ` : ""}
                  {Number(a.restarts) ? `${a.restarts} reinicios · ` : ""}
                  {a.signed_at ? `terminó ${fmt(a.signed_at)}${a.expires_on ? ` · vence ${fmt(a.expires_on)}` : ""}` : a.due_date ? `plazo ${fmt(a.due_date)}` : ""}
                </span>
                <StateChip state={a.state} />
                {a.cert_code && <button type="button" onClick={() => void printTrainingCertificate(String(a.cert_code))} className="underline cursor-pointer">Certificado</button>}
                {!a.signed_at && Number(t.max_attempts) > 0 && Number(a.attempts) >= Number(t.max_attempts) && (
                  <button type="button" onClick={() => void post(`/api/talent/trainings/${t.id}/reset`, { employeeId: a.employee_id })} className="underline cursor-pointer text-[#A45D41]">Habilitar intentos</button>
                )}
                {isV && (
                  <button type="button" onClick={() => window.confirm(`¿Reiniciar la capacitación para ${a.employee_name}? Tendrá que hacerla completa otra vez.`) && void post(`/api/talent/trainings/${t.id}/reset`, { employeeId: a.employee_id, full: true })} className={`underline cursor-pointer ${tone.muted}`}>Reiniciar</button>
                )}
              </div>
            ))}
          </div>
          {t.feedback.length > 0 && (
            <details>
              <summary className={`cursor-pointer ${tone.muted}`}>Comentarios de la encuesta</summary>
              {t.feedback.map((x, i) => <p key={i} className="pt-1">«{x.text}» <span className={tone.muted}>— {x.name}{x.rating ? `, ${RATING[x.rating]}` : ""}</span></p>)}
            </details>
          )}
          <div className="flex gap-3">
            <button type="button" onClick={() => { setAdding(String(t.id)); setAddIds([]); }} className={`underline cursor-pointer ${tone.muted}`}>Agregar personas</button>
            <button type="button" onClick={() => openEdit(t)} className={`underline cursor-pointer ${tone.muted}`}>Editar</button>
            <button type="button" onClick={() => setRules(t)} className={`underline cursor-pointer ${tone.muted}`}>Reglas y vigencia</button>
          </div>
        </div>
      </details>
    );
  };
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <button type="button" onClick={() => setOpen(true)} className={primary}><Plus className="w-4 h-4" /> Registrar capacitación</button>
        <span className={`text-xs ${tone.muted}`}>{hours.toLocaleString("es-CO")} horas-persona de formación en {year}</span>
      </div>
      {data.withoutInduction.length > 0 && (
        <p className="text-xs text-amber-500">Sin inducción registrada: {data.withoutInduction.join(", ")}. La inducción en SST es obligatoria al ingresar (Decreto 1072, art. 2.2.4.6.11).</p>
      )}
      {active.length === 0 && <p className={`text-sm ${tone.muted}`}>Aún no hay capacitaciones registradas.</p>}
      {active.map(card)}
      {archived.length > 0 && (
        <details>
          <summary className={`text-xs cursor-pointer ${tone.muted}`}>Archivadas ({archived.length})</summary>
          <div className="space-y-2 pt-2">{archived.map(card)}</div>
        </details>
      )}
      {adding && (
        <Modal title="Agregar personas a la capacitación" tone={tone} onClose={() => setAdding(null)}>
          <People employees={data.employees.filter((e) => !data.trainings.find((t) => t.id === adding)?.attendees.some((a) => a.employee_id === e.id))} value={addIds} onChange={setAddIds} tone={tone} />
          <button type="button" onClick={() => { void post(`/api/talent/trainings/${adding}/attendees`, { employeeIds: addIds }); setAdding(null); }} className={primary}>Agregar y avisar</button>
        </Modal>
      )}
      {rules && <RulesModal t={rules} data={data} tone={tone} field={field} onClose={() => setRules(null)} onDone={() => { setRules(null); refresh(); }} />}
      {open && (
        <Modal title={editing ? `Editar · ${editing.title}` : "Registrar capacitación o inducción"} tone={tone} onClose={closeForm}>
          {editing && virtual && editing.attendees.some((a) => !a.signed_at && a.viewed > 0) && (
            <p className="text-[11px] text-amber-500">Quien ya vio un material lo conserva si lo dejas; si un video estaba a medias, empezará de nuevo. Lo que ya terminaron y firmaron no cambia.</p>
          )}
          <div className={`flex gap-2 text-xs ${editing ? "hidden" : ""}`}>
            {(["presencial", "virtual"] as const).map((m) => (
              <button key={m} type="button" onClick={() => setF({ ...f, modality: m })} className={`px-3 py-1.5 rounded-full border cursor-pointer ${f.modality === m ? "border-[#8D996E] bg-[#8D996E]/20" : "border-[#8D996E]/20"}`}>
                {m === "presencial" ? "Presencial (ya se dictó)" : "Virtual (videos y material)"}
              </button>
            ))}
          </div>
          <div className="grid sm:grid-cols-2 gap-2">
            <Field label="Tema" muted={tone.muted} wide><input value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} className={field} /></Field>
            <Field label="Tipo" muted={tone.muted}><select value={f.kind} onChange={(e) => setF({ ...f, kind: e.target.value })} className={field}>{Object.entries(data.trainingKinds).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></Field>
            <Field label={virtual ? "Disponible desde" : "Fecha"} muted={tone.muted}><input type="date" value={f.trainingDate} onChange={(e) => setF({ ...f, trainingDate: e.target.value })} className={field} /></Field>
            <Field label="Horas" muted={tone.muted}><input inputMode="decimal" value={f.hours} onChange={(e) => setF({ ...f, hours: e.target.value })} className={field} /></Field>
            <Field label="Vigencia del certificado" muted={tone.muted}><select value={f.validityMonths} onChange={(e) => setF({ ...f, validityMonths: Number(e.target.value) })} className={field}>{VALIDITY.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></Field>
            {virtual ? (
              <Field label="Días para hacerla desde que se asigna" muted={tone.muted}><input inputMode="numeric" value={f.dueDays} onChange={(e) => setF({ ...f, dueDays: e.target.value })} className={field} /></Field>
            ) : (
              <Field label="Quién la dictó" muted={tone.muted}><input value={f.facilitator} onChange={(e) => setF({ ...f, facilitator: e.target.value })} className={field} /></Field>
            )}
            <Field label={virtual ? "Instrucciones" : "Contenido"} muted={tone.muted} wide><textarea rows={2} value={f.content} onChange={(e) => setF({ ...f, content: e.target.value })} className={field} /></Field>
          </div>
          {virtual && (
            <div className="space-y-3">
              <p className="text-sm font-semibold">Material (se ve en este orden)</p>
              {links.map((l, i) => (
                <div key={i} className="space-y-1">
                  <div className="flex gap-2 items-center">
                    <span className="flex flex-col text-[10px] leading-none">
                      <button type="button" onClick={() => move(i, -1)} disabled={i === 0} className={`cursor-pointer disabled:opacity-30 ${tone.muted}`} aria-label="Subir">▲</button>
                      <button type="button" onClick={() => move(i, 1)} disabled={i === links.length - 1} className={`cursor-pointer disabled:opacity-30 ${tone.muted}`} aria-label="Bajar">▼</button>
                    </span>
                    <input value={l.title} onChange={(e) => setLinks(links.map((x, j) => (j === i ? { ...x, title: e.target.value } : x)))} placeholder="Nombre" className={`${field} ${l.ref !== undefined && !l.url ? "" : "!w-1/3"}`} />
                    {l.ref !== undefined ? (
                      l.url ? <span className={`text-xs truncate flex-1 ${tone.muted}`}>{l.url}</span> : <span className={`text-xs shrink-0 ${tone.muted}`}>{({ video: "Video", pdf: "PDF", imagen: "Imagen" } as Record<string, string>)[l.kind || ""] || "Archivo"} subido</span>
                    ) : (
                      <input value={l.url} onChange={(e) => setLinks(links.map((x, j) => (j === i ? { ...x, url: e.target.value } : x)))} placeholder="https://youtube.com/… o enlace" className={field} />
                    )}
                    <button type="button" onClick={() => setLinks(links.filter((_, j) => j !== i))} className={`text-xs cursor-pointer ${tone.muted}`} aria-label="Quitar">✕</button>
                  </div>
                  {(l.kind === "video" || isYouTube(l.url)) && <CheckpointEditor value={l.cps} onChange={(cps) => setLinks(links.map((x, j) => (j === i ? { ...x, cps } : x)))} tone={tone} field={field} />}
                </div>
              ))}
              {files.map((x, i) => (
                <div key={i} className="space-y-1">
                  <p className="text-xs">{x.file.name} · {(x.file.size / 1048576).toFixed(1)} MB{x.duration ? ` · ${toMmss(Math.floor(x.duration))}` : ""} <button type="button" onClick={() => setFiles(files.filter((_, j) => j !== i))} className={`underline cursor-pointer ${tone.muted}`}>quitar</button></p>
                  {x.file.type.startsWith("video/") && <CheckpointEditor value={x.cps} onChange={(cps) => setFiles(files.map((y, j) => (j === i ? { ...y, cps } : y)))} tone={tone} field={field} />}
                </div>
              ))}
              <div className="flex flex-wrap gap-2">
                <button type="button" onClick={() => setLinks([...links, { title: "", url: "", cps: [] }])} className={outline}><Plus className="w-4 h-4" /> Enlace (YouTube…)</button>
                <label className={outline}>
                  <Upload className="w-4 h-4" /> Archivo (PDF, video, imagen)
                  <input type="file" multiple accept="application/pdf,video/mp4,video/webm,video/quicktime,image/jpeg,image/png,image/webp" className="hidden" onChange={(e) => { const list = Array.from(e.target.files || []); e.target.value = ""; setFiles((prev) => [...prev, ...list.map((file) => ({ file, cps: [] }))]);
                    list.filter((file) => file.type.startsWith("video/")).forEach((file) => {
                      const v = document.createElement("video");
                      v.preload = "metadata";
                      v.src = URL.createObjectURL(file);
                      v.onloadedmetadata = () => {
                        URL.revokeObjectURL(v.src);
                        setFiles((prev) => prev.map((y) => (y.file === file ? { ...y, duration: v.duration } : y)));
                      };
                    }); }} />
                </label>
              </div>
              <p className={`text-[11px] ${tone.muted}`}>Los videos no se pueden pausar ni adelantar: si se pausan, empiezan de nuevo. Puedes poner preguntas que detienen el video en un minuto dado; si la persona falla, el video vuelve a empezar.</p>
              <p className="text-sm font-semibold">Evaluación final (opcional)</p>
              <QuizBuilder quiz={quiz} setQuiz={setQuiz} tone={tone} field={field} />
              {quiz.length > 0 && (
                <div className="grid sm:grid-cols-4 gap-2">
                  <Field label="Puntaje mínimo (%)" muted={tone.muted}><input inputMode="numeric" value={f.passScore} onChange={(e) => setF({ ...f, passScore: e.target.value })} className={field} /></Field>
                  <Field label={`Preguntas por intento (de ${quiz.length})`} muted={tone.muted}><input inputMode="numeric" value={f.quizSize} placeholder="Todas" onChange={(e) => setF({ ...f, quizSize: e.target.value })} className={field} /></Field>
                  <Field label="Intentos (0 = sin límite)" muted={tone.muted}><input inputMode="numeric" value={f.maxAttempts} onChange={(e) => setF({ ...f, maxAttempts: e.target.value })} className={field} /></Field>
                  <Field label="Minutos (0 = sin límite)" muted={tone.muted}><input inputMode="numeric" value={f.timeLimitMin} onChange={(e) => setF({ ...f, timeLimitMin: e.target.value })} className={field} /></Field>
                  <label className="flex items-center gap-2 text-xs cursor-pointer sm:col-span-4"><input type="checkbox" checked={f.shuffle} onChange={(e) => setF({ ...f, shuffle: e.target.checked })} /> Cambiar el orden de preguntas y respuestas en cada intento</label>
                </div>
              )}
              <label className="flex items-center gap-2 text-xs cursor-pointer"><input type="checkbox" checked={f.survey} onChange={(e) => setF({ ...f, survey: e.target.checked })} /> Encuesta de satisfacción al terminar</label>
              <p className="text-sm font-semibold">¿Es obligatoria?</p>
              <RequiredPicker value={required} onChange={setRequired} data={data} tone={tone} />
            </div>
          )}
          <p className={`text-[11px] ${tone.muted}`}>{editing ? `Ya están inscritas ${editing.attendees.length} personas. Agregar más (les llega una notificación):` : virtual ? (reqOn ? "Además de los cargos elegidos, puedes agregar personas puntuales:" : "Quiénes deben hacerla (les llega una notificación):") : "Asistentes: a cada uno le llega una notificación para firmar su asistencia."}</p>
          <People employees={editing ? data.employees.filter((e) => !editing.attendees.some((a) => a.employee_id === e.id)) : data.employees} value={ids} onChange={setIds} tone={tone} />
          <button type="button" disabled={Boolean(busy)} onClick={() => void save()} className={primary}>{busy ? <><Loader2 className="w-4 h-4 animate-spin" /> {busy}</> : "Guardar"}</button>
          {err && <p className="text-xs text-red-400">{err}</p>}
        </Modal>
      )}
    </div>
  );
}

export function ComplianceTab({ data, tone }: { data: TrainingsData; tone: Tone }) {
  const [year, setYear] = useState(data.today.slice(0, 4));
  const [busy, setBusy] = useState(false);
  const required = data.trainings.filter((t) => data.requiredIds.includes(String(t.id)));
  const cells = data.matrix.flatMap((m) => m.cells);
  const ok = cells.filter((c) => c.state === "vigente" || c.state === "por_vencer").length;
  const count = (s: string) => cells.filter((c) => c.state === s).length;
  const download = async () => {
    setBusy(true);
    try {
      const res = await fetch(`${getApiBase()}/api/talent/report?year=${year}`, { headers: { Authorization: `Bearer ${getStoredToken() || ""}` } });
      if (!res.ok) throw new Error("No se pudo generar el informe.");
      const a = document.createElement("a");
      a.href = URL.createObjectURL(await res.blob());
      a.download = `capacitaciones-${year}.xlsx`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 30000);
    } catch (e) {
      window.alert((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
        {[["Cumplimiento", cells.length ? `${Math.round((ok / cells.length) * 100)}%` : "—"], ["Vigentes", count("vigente")], ["Por vencer", count("por_vencer")], ["Pendientes", count("pendiente")], ["Atrasadas o vencidas", count("atrasada") + count("vencida")]].map(([l, v]) => (
          <div key={String(l)} className={`rounded-2xl border p-3 ${tone.surface}`}><p className={`text-[11px] ${tone.muted}`}>{l}</p><p className="text-lg font-semibold">{v}</p></div>
        ))}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <select value={year} onChange={(e) => setYear(e.target.value)} className={`rounded-lg border px-3 py-2 text-sm ${tone.field}`}>
          {[0, 1, 2].map((d) => String(Number(data.today.slice(0, 4)) - d)).map((y) => <option key={y} value={y}>{y}</option>)}
        </select>
        <button type="button" disabled={busy} onClick={() => void download()} className={primary}>{busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />} Informe en Excel</button>
        <span className={`text-[11px] ${tone.muted}`}>Resumen, detalle por persona, historial, cumplimiento y encuesta: listo para SST, la ARL o una auditoría.</span>
      </div>
      {required.length === 0 ? (
        <p className={`text-sm ${tone.muted}`}>Aún no hay capacitaciones obligatorias. Márcalas como obligatorias para todo el equipo o por cargo al crearlas, o en «Reglas y vigencia».</p>
      ) : (
        <div className={`rounded-2xl border overflow-x-auto ${tone.surface}`}>
          <table className="w-full text-xs">
            <thead className={tone.muted}>
              <tr>
                <th className="text-left p-3 font-medium">Persona</th>
                <th className="font-medium px-2">%</th>
                {required.map((t) => <th key={String(t.id)} className="font-medium px-2 text-left max-w-[9rem]">{String(t.title)}</th>)}
              </tr>
            </thead>
            <tbody>
              {data.matrix.map((m) => (
                <tr key={m.employeeId} className="border-t border-[#8D996E]/10">
                  <td className="p-3"><b>{m.name}</b><span className={`block ${tone.muted}`}>{m.jobTitle || m.area}</span></td>
                  <td className={`px-2 text-center font-semibold ${m.percent === 100 ? "text-emerald-500" : m.percent !== null && m.percent < 50 ? "text-red-400" : ""}`}>{m.percent ?? "—"}</td>
                  {required.map((t) => {
                    const c = m.cells.find((x) => x.trainingId === t.id);
                    return <td key={String(t.id)} className="px-2 py-1.5">{c ? <span title={c.expiresOn ? `Vence ${c.expiresOn}` : c.dueDate ? `Plazo ${c.dueDate}` : ""}><StateChip state={c.state} /></span> : <span className={tone.muted}>No aplica</span>}</td>;
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
