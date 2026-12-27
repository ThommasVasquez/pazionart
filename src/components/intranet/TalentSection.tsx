"use client";

import { useEffect, useState } from "react";
import { CheckCircle2, FileSignature, Loader2, Plus, Upload } from "lucide-react";
import { StrictFileVideo, StrictYouTube } from "./StrictVideo";
import { getApiBase, getStoredToken, getTodayBogota, intranetFetch, openAuthedFile } from "@/lib/intranet";

interface Tone {
  isLight: boolean;
  surface: string;
  muted: string;
  field: string;
}
type Row = Record<string, string | number | null>;
interface Criterion {
  key: string;
  label: string;
  score?: number;
  comment?: string;
}
type Review = Row & { criteria: Criterion[] };
interface Material {
  kind: "enlace" | "youtube" | "pdf" | "video" | "imagen";
  title: string;
  url: string | null;
  fileType: string | null;
  videoId?: string | null;
}
type MyTraining = Row & { materials: Material[]; quiz: Array<{ q: string; options: string[] }>; viewed: number[]; passed: boolean; canSign: boolean };
interface MgrData {
  today: string;
  trainingKinds: Record<string, string>;
  docKinds: Record<string, string>;
  criteria: Criterion[];
  trainings: Array<Row & { attendees: Row[]; materials: Material[]; quiz: QuizQ[] }>;
  reviews: Review[];
  docs: Row[];
  employees: Array<{ id: string; name: string; area: string; jobTitle: string; hasUser: boolean; hasDoc: boolean }>;
  withoutInduction: string[];
}
interface MeData {
  trainingKinds: Record<string, string>;
  docKinds: Record<string, string>;
  trainings: MyTraining[];
  reviews: Review[];
  docs: Row[];
  manager: boolean;
  hasRecord: boolean;
}

const TABS = [
  { id: "mio", label: "Lo mío" },
  { id: "capacitaciones", label: "Inducción y capacitaciones" },
  { id: "evaluaciones", label: "Evaluaciones de desempeño" },
  { id: "firmas", label: "Contratos y firmas" },
] as const;
type TabId = (typeof TABS)[number]["id"];
const btn = "inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold cursor-pointer disabled:opacity-50";
const primary = `${btn} bg-[#A45D41] hover:bg-[#bd7356] text-[#F5F2ED]`;
const outline = `${btn} border border-[#8D996E]/30`;
const fmt = (iso: string | number | null) => (iso ? new Date(String(iso).length > 10 ? String(iso) : String(iso) + "T12:00:00Z").toLocaleDateString("es-CO", { day: "numeric", month: "short", year: "numeric", timeZone: "America/Bogota" }) : "—");
const fmtTime = (iso: string | number | null) => (iso ? new Date(String(iso)).toLocaleString("es-CO", { dateStyle: "medium", timeStyle: "short", timeZone: "America/Bogota" }) : "—");
const STATUS_CLS: Record<string, string> = { pendiente: "bg-amber-500/15 text-amber-500", firmado: "bg-emerald-500/15 text-emerald-500", rechazado: "bg-red-500/15 text-red-400", borrador: "bg-[#8D996E]/15", enviada: "bg-amber-500/15 text-amber-500", firmada: "bg-emerald-500/15 text-emerald-500" };
const SCORE = ["", "Muy por debajo", "Por debajo", "Cumple", "Supera", "Sobresaliente"];

function Field({ label, muted, children, wide }: { label: string; muted: string; children: React.ReactNode; wide?: boolean }) {
  return (
    <label className={`block ${wide ? "sm:col-span-2" : ""}`}>
      <span className={`block text-[11px] mb-1 ${muted}`}>{label}</span>
      {children}
    </label>
  );
}

function Chip({ status }: { status: string }) {
  return <span className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${STATUS_CLS[status] || ""}`}>{status}</span>;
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

function People({ employees, value, onChange, tone, needSign }: { employees: MgrData["employees"]; value: string[]; onChange: (v: string[]) => void; tone: Tone; needSign?: boolean }) {
  return (
    <div className={`rounded-xl border p-2 max-h-48 overflow-y-auto ${tone.surface}`}>
      <label className="flex items-center gap-2 text-xs px-1 pb-1 border-b border-[#8D996E]/15 cursor-pointer">
        <input type="checkbox" checked={value.length === employees.length && employees.length > 0} onChange={(e) => onChange(e.target.checked ? employees.filter((x) => !needSign || (x.hasUser && x.hasDoc)).map((x) => x.id) : [])} /> Todo el equipo
      </label>
      {employees.map((x) => {
        const blocked = needSign && (!x.hasUser || !x.hasDoc);
        return (
          <label key={x.id} className={`flex items-center gap-2 text-xs px-1 py-0.5 ${blocked ? "opacity-50" : "cursor-pointer"}`}>
            <input type="checkbox" disabled={blocked} checked={value.includes(x.id)} onChange={(e) => onChange(e.target.checked ? [...value, x.id] : value.filter((v) => v !== x.id))} />
            {x.name} <span className={tone.muted}>{x.jobTitle || x.area}{blocked ? (!x.hasUser ? " · sin cuenta" : " · sin documento en la ficha") : ""}</span>
          </label>
        );
      })}
    </div>
  );
}

// ---------------- Lo mío: firmar ----------------
function SignModal({ doc, tone, field, onClose, onDone }: { doc: Row; tone: Tone; field: string; onClose: () => void; onDone: () => void }) {
  const [accept, setAccept] = useState(false);
  const [document, setDocument] = useState("");
  const [reject, setReject] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [opened, setOpened] = useState(!doc.has_file);
  const go = async (path: string, body: unknown) => {
    setBusy(true);
    setErr(null);
    try {
      await intranetFetch(path, { method: "POST", body: JSON.stringify(body) });
      onDone();
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <Modal title={String(doc.title)} tone={tone} onClose={onClose}>
      <p className={`text-xs ${tone.muted}`}>Enviado por {String(doc.created_by_name)} el {fmt(doc.created_at)}{doc.due_date ? ` · fírmalo antes del ${fmt(doc.due_date)}` : ""}</p>
      {doc.has_file ? (
        <button type="button" onClick={() => { setOpened(true); void openAuthedFile(`/api/talent/documents/${doc.id}/file`).catch((e: Error) => setErr(e.message)); }} className={outline}>
          Abrir el PDF ({String(doc.file_name)})
        </button>
      ) : (
        <div className={`rounded-xl border p-4 text-sm whitespace-pre-wrap leading-relaxed max-h-[45vh] overflow-y-auto ${tone.surface}`}>{String(doc.body)}</div>
      )}
      {reject === null ? (
        <>
          <label className={`flex items-start gap-2 text-xs ${opened ? "cursor-pointer" : "opacity-50"}`}>
            <input type="checkbox" disabled={!opened} checked={accept} onChange={(e) => setAccept(e.target.checked)} className="mt-0.5" />
            Leí todo el documento y lo acepto. Entiendo que esta firma electrónica tiene la misma validez que mi firma a mano (Ley 527 de 1999 y Decreto 2364 de 2012).
          </label>
          <Field label="Para firmar, escribe tu número de documento" muted={tone.muted}>
            <input inputMode="numeric" autoComplete="off" value={document} onChange={(e) => setDocument(e.target.value)} className={field} />
          </Field>
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" disabled={busy || !accept || document.replace(/\D/g, "").length < 5} onClick={() => void go(`/api/talent/documents/${doc.id}/sign`, { accept, document, contentHash: doc.content_hash })} className={primary}>
              {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <FileSignature className="w-4 h-4" />} Firmar
            </button>
            <button type="button" onClick={() => setReject("")} className={`${outline} text-red-400`}>No lo firmo</button>
          </div>
          <p className={`text-[11px] ${tone.muted}`}>Se guardan la fecha y hora, tu usuario, la IP y la huella del documento. Recibes una constancia con código para verificarla en línea.</p>
        </>
      ) : (
        <>
          <Field label="¿Por qué no lo firmas? Le llega a quien lo envió." muted={tone.muted}>
            <textarea rows={3} value={reject} onChange={(e) => setReject(e.target.value)} className={field} />
          </Field>
          <div className="flex gap-2">
            <button type="button" disabled={busy} onClick={() => void go(`/api/talent/documents/${doc.id}/reject`, { reason: reject })} className={primary}>Enviar</button>
            <button type="button" onClick={() => setReject(null)} className={outline}>Volver</button>
          </div>
        </>
      )}
      {err && <p className="text-xs text-red-400">{err}</p>}
    </Modal>
  );
}

function ReviewView({ r, tone }: { r: Review; tone: Tone }) {
  return (
    <div className="space-y-2 text-sm">
      <div className="grid sm:grid-cols-2 gap-x-4 gap-y-1">
        {r.criteria.map((c) => (
          <div key={c.key} className="flex justify-between gap-2 text-xs border-b border-[#8D996E]/10 py-1">
            <span>{c.label}{c.comment ? <span className={`block ${tone.muted}`}>{c.comment}</span> : null}</span>
            <b className="whitespace-nowrap">{c.score}/5 <span className={`font-normal ${tone.muted}`}>{SCORE[c.score || 0]}</span></b>
          </div>
        ))}
      </div>
      {[["Fortalezas", r.strengths], ["Por mejorar", r.improvements], ["Metas para el próximo periodo", r.goals], ["Comentario de la persona", r.employee_comment]].filter(([, v]) => v).map(([k, v]) => (
        <p key={String(k)} className="text-xs"><b>{k}:</b> {v}</p>
      ))}
    </div>
  );
}

function VirtualTraining({ t, tone, onClose }: { t: MyTraining; tone: Tone; onClose: () => void }) {
  const [viewed, setViewed] = useState<number[]>(t.viewed);
  const [videos, setVideos] = useState<Record<number, string>>({});
  const [current, setCurrent] = useState<number | null>(null);
  const [answers, setAnswers] = useState<number[]>(t.quiz.map(() => -1));
  const [result, setResult] = useState<{ score: number; right: number; total: number; passed: boolean; passScore: number } | null>(null);
  const [passed, setPassed] = useState(t.passed);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const allViewed = t.materials.every((_, i) => viewed.includes(i));
  const unlocked = (i: number) => t.materials.slice(0, i).every((_, j) => viewed.includes(j));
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
  const submitQuiz = async () => {
    setErr(null);
    try {
      const r = await intranetFetch<{ score: number; right: number; total: number; passed: boolean; passScore: number }>(`/api/talent/trainings/${t.id}/quiz`, { method: "POST", body: JSON.stringify({ answers }) });
      setResult(r);
      if (r.passed) setPassed(true);
    } catch (e) {
      setErr((e as Error).message);
    }
  };
  const sign = async () => {
    try {
      await intranetFetch(`/api/talent/trainings/${t.id}/sign`, { method: "POST", body: "{}" });
      onClose();
    } catch (e) {
      setErr((e as Error).message);
    }
  };
  const close = () => {
    Object.values(videos).forEach((u) => URL.revokeObjectURL(u));
    onClose();
  };
  const LABEL: Record<string, string> = { enlace: "Abrir enlace", youtube: "Ver video", video: "Ver video", pdf: "Abrir PDF", imagen: "Ver imagen" };
  return (
    <Modal title={String(t.title)} tone={tone} onClose={close}>
      {t.content && <p className="text-sm whitespace-pre-wrap">{String(t.content)}</p>}
      <p className="text-sm font-semibold">1. Material en orden ({viewed.length}/{t.materials.length})</p>
      <div className="space-y-1.5">
        {t.materials.map((m, i) => {
          const locked = !unlocked(i);
          const isVid = m.kind === "video" || m.kind === "youtube";
          return (
            <div key={i} className="space-y-1.5">
              <button type="button" disabled={locked} onClick={() => void openMaterial(m, i)} className={`w-full text-left flex items-center gap-2 p-2 rounded-lg border text-xs ${locked ? "opacity-40" : "cursor-pointer"} ${viewed.includes(i) ? "border-emerald-500/40" : current === i ? "border-[#A45D41]" : "border-[#8D996E]/25"}`}>
                {viewed.includes(i) ? <CheckCircle2 className="w-4 h-4 text-emerald-500" /> : <span className="w-4 h-4 rounded-full border border-[#8D996E]/50 text-[10px] leading-[14px] text-center">{i + 1}</span>}
                <span className="flex-1">{m.title}</span>
                <span className={tone.muted}>{locked ? "Bloqueado" : viewed.includes(i) ? "Visto" : LABEL[m.kind]}</span>
              </button>
              {current === i && isVid && !viewed.includes(i) && (
                m.kind === "youtube" && m.videoId ? (
                  <StrictYouTube videoId={m.videoId} muted={tone.muted} onStart={(d, r) => start(i, d, r)} onDone={() => void mark(i)} />
                ) : videos[i] ? (
                  <StrictFileVideo src={videos[i]} muted={tone.muted} onStart={(d, r) => start(i, d, r)} onDone={() => void mark(i)} />
                ) : null
              )}
            </div>
          );
        })}
        {busy && <p className={`text-xs inline-flex items-center gap-2 ${tone.muted}`}><Loader2 className="w-4 h-4 animate-spin text-[#8D996E]" /> Cargando el video…</p>}
      </div>
      {t.quiz.length > 0 && (
        <>
          <p className={`text-sm font-semibold ${allViewed ? "" : "opacity-50"}`}>2. Evaluación {passed && <span className="text-emerald-500">· aprobada</span>}</p>
          {!allViewed && <p className={`text-xs ${tone.muted}`}>Se habilita cuando termines todo el material.</p>}
          {allViewed && !passed && (
            <div className="space-y-3">
              {t.quiz.map((q, i) => (
                <div key={i} className="text-xs space-y-1">
                  <p className="font-medium">{i + 1}. {q.q}</p>
                  {q.options.map((o, k) => (
                    <label key={k} className="flex items-center gap-2 cursor-pointer">
                      <input type="radio" name={`q-${i}`} checked={answers[i] === k} onChange={() => setAnswers(answers.map((x, j) => (j === i ? k : x)))} /> {o}
                    </label>
                  ))}
                </div>
              ))}
              <button type="button" disabled={answers.some((x) => x < 0)} onClick={() => void submitQuiz()} className={primary}>Enviar respuestas</button>
              {result && !result.passed && <p className="text-xs text-amber-500">Acertaste {result.right} de {result.total} ({result.score}%). Necesitas {result.passScore}%. Repasa el material y vuelve a intentarlo.</p>}
            </div>
          )}
          {result?.passed && <p className="text-xs text-emerald-500">¡Aprobaste con {result.score}%!</p>}
        </>
      )}
      <p className={`text-sm font-semibold ${allViewed && passed ? "" : "opacity-50"}`}>{t.quiz.length ? "3" : "2"}. Firmar</p>
      <button type="button" disabled={!allViewed || !passed} onClick={() => void sign()} className={primary}><FileSignature className="w-4 h-4" /> Terminé la capacitación: firmar</button>
      {err && <p className="text-xs text-red-400">{err}</p>}
    </Modal>
  );
}

function MineTab({ tone, field }: { tone: Tone; field: string }) {
  const [tick, setTick] = useState(0);
  const [data, setData] = useState<MeData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [signing, setSigning] = useState<Row | null>(null);
  const [reviewing, setReviewing] = useState<Review | null>(null);
  const [taking, setTaking] = useState<MyTraining | null>(null);
  const [comment, setComment] = useState("");
  useEffect(() => {
    let active = true;
    intranetFetch<MeData>("/api/talent/me")
      .then((d) => active && setData(d))
      .catch((e: Error) => active && setError(e.message));
    return () => {
      active = false;
    };
  }, [tick]);
  if (!data) return error ? <p className="text-sm text-red-400">{error}</p> : <Loader2 className="w-5 h-5 animate-spin text-[#8D996E]" />;
  const refresh = () => setTick((t) => t + 1);
  const pendingTrainings = data.trainings.filter((t) => !t.signed_at);
  const signTraining = async (id: string) => {
    try {
      await intranetFetch(`/api/talent/trainings/${id}/sign`, { method: "POST", body: "{}" });
    } catch (e) {
      window.alert((e as Error).message);
    }
    refresh();
  };
  const signReview = async () => {
    if (!reviewing) return;
    try {
      await intranetFetch(`/api/talent/reviews/${reviewing.id}/sign`, { method: "POST", body: JSON.stringify({ comment }) });
      setReviewing(null);
      setComment("");
      refresh();
    } catch (e) {
      window.alert((e as Error).message);
    }
  };
  const empty = !data.docs.length && !data.trainings.length && !data.reviews.length;
  return (
    <div className="space-y-5">
      {empty && <p className={`text-sm ${tone.muted}`}>No tienes documentos, capacitaciones ni evaluaciones por ahora.</p>}
      {data.docs.length > 0 && (
        <div className={`rounded-2xl border p-4 space-y-2 ${tone.surface}`}>
          <p className="text-sm font-semibold">Mis documentos</p>
          {data.docs.map((d) => (
            <div key={String(d.id)} className="flex flex-wrap items-center gap-2 text-xs border-t border-[#8D996E]/10 pt-2">
              <div className="flex-1 min-w-[12rem]">
                <p className="text-sm font-medium">{String(d.title)}</p>
                <p className={tone.muted}>{data.docKinds[String(d.kind)]} · {d.status === "firmado" ? `firmado el ${fmtTime(d.signed_at)} · ${d.issued_number}` : d.status === "rechazado" ? `no firmado: ${d.reject_reason}` : `enviado el ${fmt(d.created_at)}${d.due_date ? ` · antes del ${fmt(d.due_date)}` : ""}`}</p>
              </div>
              <Chip status={String(d.status)} />
              {d.status === "pendiente" ? (
                <button type="button" onClick={() => setSigning(d)} className={primary}><FileSignature className="w-4 h-4" /> Leer y firmar</button>
              ) : (
                <>
                  {d.has_file ? <button type="button" onClick={() => void openAuthedFile(`/api/talent/documents/${d.id}/file`)} className={outline}>Ver PDF</button> : <button type="button" onClick={() => setSigning({ ...d, readOnly: 1 })} className={outline}>Ver</button>}
                  {d.issued_code && <a href={`/verificar?c=${d.issued_code}`} target="_blank" rel="noreferrer" className={outline}>Constancia</a>}
                </>
              )}
            </div>
          ))}
        </div>
      )}
      {data.reviews.length > 0 && (
        <div className={`rounded-2xl border p-4 space-y-2 ${tone.surface}`}>
          <p className="text-sm font-semibold">Mis evaluaciones de desempeño</p>
          {data.reviews.map((r) => (
            <div key={String(r.id)} className="flex flex-wrap items-center gap-2 text-xs border-t border-[#8D996E]/10 pt-2">
              <p className="flex-1"><b className="text-sm">{String(r.period_label)}</b> · {Number(r.overall).toFixed(1)}/5 · evaluó {String(r.reviewer_name)}</p>
              <Chip status={String(r.status)} />
              <button type="button" onClick={() => setReviewing(r)} className={r.status === "enviada" ? primary : outline}>{r.status === "enviada" ? "Revisar y firmar" : "Ver"}</button>
            </div>
          ))}
        </div>
      )}
      {data.trainings.length > 0 && (
        <div className={`rounded-2xl border p-4 space-y-2 ${tone.surface}`}>
          <p className="text-sm font-semibold">Mis capacitaciones {pendingTrainings.length > 0 && <span className="text-amber-500">· {pendingTrainings.length} por firmar</span>}</p>
          {data.trainings.map((t) => (
            <div key={String(t.id)} className="flex flex-wrap items-center gap-2 text-xs border-t border-[#8D996E]/10 pt-2">
              <div className="flex-1 min-w-[12rem]">
                <p className="text-sm font-medium">{String(t.title)}</p>
                <p className={tone.muted}>{t.modality === "virtual" ? "Virtual · " : ""}{data.trainingKinds[String(t.kind)]} · {fmt(t.training_date)} · {t.hours} h{t.facilitator ? ` · ${t.facilitator}` : ""}{t.modality === "virtual" && !t.signed_at && t.due_date ? ` · antes del ${fmt(t.due_date)}` : ""}</p>
              </div>
              {t.signed_at ? (
                <span className="inline-flex items-center gap-1 text-emerald-500"><CheckCircle2 className="w-4 h-4" /> {t.modality === "virtual" ? `Terminada${t.score != null ? ` · ${t.score}%` : ""}` : "Firmada"}</span>
              ) : t.modality === "virtual" ? (
                <button type="button" onClick={() => setTaking(t)} className={primary}>{t.viewed.length ? "Continuar" : "Empezar"}</button>
              ) : (
                <button type="button" onClick={() => void signTraining(String(t.id))} className={primary}>Asistí: firmar</button>
              )}
            </div>
          ))}
        </div>
      )}
      {signing && (signing.readOnly ? (
        <Modal title={String(signing.title)} tone={tone} onClose={() => setSigning(null)}>
          <div className={`rounded-xl border p-4 text-sm whitespace-pre-wrap leading-relaxed ${tone.surface}`}>{String(signing.body)}</div>
          <p className={`text-[11px] ${tone.muted}`}>Firmado el {fmtTime(signing.signed_at)} · {String(signing.issued_number)} · código {String(signing.issued_code)}</p>
        </Modal>
      ) : (
        <SignModal doc={signing} tone={tone} field={field} onClose={() => setSigning(null)} onDone={() => { setSigning(null); refresh(); }} />
      ))}
      {taking && <VirtualTraining t={taking} tone={tone} onClose={() => { setTaking(null); refresh(); }} />}
      {reviewing && (
        <Modal title={`Evaluación ${reviewing.period_label}`} tone={tone} onClose={() => setReviewing(null)}>
          <ReviewView r={reviewing} tone={tone} />
          {reviewing.status === "enviada" && (
            <>
              <Field label="Tu comentario (opcional): ¿estás de acuerdo? ¿qué necesitas para lograr las metas?" muted={tone.muted}>
                <textarea rows={3} value={comment} onChange={(e) => setComment(e.target.value)} className={field} />
              </Field>
              <button type="button" onClick={() => void signReview()} className={primary}>Firmar como recibida</button>
              <p className={`text-[11px] ${tone.muted}`}>Firmar significa que la recibiste y la conversaste, no necesariamente que estás de acuerdo: para eso está tu comentario.</p>
            </>
          )}
        </Modal>
      )}
    </div>
  );
}

// ---------------- Capacitaciones ----------------
interface QuizQ {
  q: string;
  options: string[];
  answer: number;
}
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

function TrainingsTab({ data, tone, field, refresh }: { data: MgrData; tone: Tone; field: string; refresh: () => void }) {
  const empty = { title: "", kind: "capacitacion", trainingDate: getTodayBogota(), hours: "1", facilitator: "", content: "", modality: "presencial", dueDate: "", passScore: "80" };
  const [f, setF] = useState(empty);
  const [ids, setIds] = useState<string[]>([]);
  const [links, setLinks] = useState<Array<{ title: string; url: string }>>([]);
  const [files, setFiles] = useState<File[]>([]);
  const [quiz, setQuiz] = useState<QuizQ[]>([]);
  const [open, setOpen] = useState(false);
  const [adding, setAdding] = useState<string | null>(null);
  const [addIds, setAddIds] = useState<string[]>([]);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const virtual = f.modality === "virtual";
  const save = async () => {
    setErr(null);
    setBusy("Guardando…");
    try {
      const r = await intranetFetch<{ id: string }>("/api/talent/trainings", {
        method: "POST",
        body: JSON.stringify({ ...f, hours: Number(f.hours), passScore: Number(f.passScore), employeeIds: ids, links: virtual ? links.filter((l) => l.url.trim()) : [], quiz: virtual ? quiz : [], willUpload: virtual && files.length > 0 }),
      });
      if (virtual && files.length) {
        for (const [i, file] of files.entries()) {
          setBusy(`Subiendo ${i + 1} de ${files.length}: ${file.name}`);
          await intranetFetch(`/api/talent/trainings/${r.id}/files?name=${encodeURIComponent(file.name)}`, { method: "POST", body: file, headers: { "Content-Type": file.type || "application/octet-stream" } });
        }
        await intranetFetch(`/api/talent/trainings/${r.id}/publish`, { method: "POST", body: "{}" });
      }
      setF(empty);
      setIds([]);
      setLinks([]);
      setFiles([]);
      setQuiz([]);
      setOpen(false);
      refresh();
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(null);
    }
  };
  const addPeople = async () => {
    try {
      await intranetFetch(`/api/talent/trainings/${adding}/attendees`, { method: "POST", body: JSON.stringify({ employeeIds: addIds }) });
      setAdding(null);
      setAddIds([]);
      refresh();
    } catch (e) {
      window.alert((e as Error).message);
    }
  };
  const hours = data.trainings.filter((t) => String(t.training_date).startsWith(data.today.slice(0, 4))).reduce((a, t) => a + Number(t.hours) * t.attendees.filter((x) => t.modality !== "virtual" || x.signed_at).length, 0);
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <button type="button" onClick={() => setOpen(true)} className={primary}><Plus className="w-4 h-4" /> Registrar capacitación</button>
        <span className={`text-xs ${tone.muted}`}>{hours.toLocaleString("es-CO")} horas-persona de formación este año</span>
      </div>
      {data.withoutInduction.length > 0 && (
        <p className="text-xs text-amber-500">Sin inducción registrada: {data.withoutInduction.join(", ")}. La inducción en SST es obligatoria al ingresar (Decreto 1072, art. 2.2.4.6.11).</p>
      )}
      {data.trainings.length === 0 && <p className={`text-sm ${tone.muted}`}>Aún no hay capacitaciones registradas.</p>}
      {data.trainings.map((t) => {
        const signed = t.attendees.filter((a) => a.signed_at).length;
        const isV = t.modality === "virtual";
        return (
          <details key={String(t.id)} className={`rounded-xl border p-3 text-xs ${tone.surface}`}>
            <summary className="cursor-pointer flex flex-wrap items-center gap-2">
              <b className="text-sm">{String(t.title)}</b>
              {isV && <span className="px-2 py-0.5 rounded-full bg-[#8D996E]/20 text-[11px] font-semibold">Virtual</span>}
              <span className={tone.muted}>{data.trainingKinds[String(t.kind)]} · {fmt(t.training_date)} · {t.hours} h{isV && t.due_date ? ` · plazo ${fmt(t.due_date)}` : ""}</span>
              <span className={`ml-auto ${signed === t.attendees.length ? "text-emerald-500" : "text-amber-500"}`}>{signed}/{t.attendees.length} {isV ? "terminaron" : "firmaron"}</span>
            </summary>
            <div className="pt-2 space-y-1">
              {t.facilitator && <p>{isV ? "Preparó" : "Dictó"}: {String(t.facilitator)}</p>}
              {t.content && <p className="whitespace-pre-wrap">{String(t.content)}</p>}
              {isV && <p className={tone.muted}>Material: {t.materials.map((m) => m.title).join(" · ") || "—"}{t.quiz.length ? ` · evaluación de ${t.quiz.length} preguntas, mínimo ${t.pass_score}%` : " · sin evaluación"}</p>}
              <p className={tone.muted}>
                {t.attendees.map((a) => `${a.employee_name}${a.signed_at ? ` ✓${a.score != null ? ` ${a.score}%` : ""}` : isV ? ` (${a.viewed}/${t.materials.length} vistos${Number(a.attempts) ? `, ${a.attempts} intentos, mejor ${a.score}%` : ""}${Number(a.restarts) ? `, ${a.restarts} reinicios` : ""})` : " (pendiente)"}`).join(" · ")}
              </p>
              <button type="button" onClick={() => { setAdding(String(t.id)); setAddIds([]); }} className={`underline cursor-pointer ${tone.muted}`}>Agregar personas</button>
            </div>
          </details>
        );
      })}
      {adding && (
        <Modal title="Agregar personas a la capacitación" tone={tone} onClose={() => setAdding(null)}>
          <People employees={data.employees.filter((e) => !data.trainings.find((t) => t.id === adding)?.attendees.some((a) => a.employee_id === e.id))} value={addIds} onChange={setAddIds} tone={tone} />
          <button type="button" onClick={() => void addPeople()} className={primary}>Agregar y avisar</button>
        </Modal>
      )}
      {open && (
        <Modal title="Registrar capacitación o inducción" tone={tone} onClose={() => setOpen(false)}>
          <div className="flex gap-2 text-xs">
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
            {virtual ? (
              <Field label="Terminarla antes del (opcional)" muted={tone.muted}><input type="date" value={f.dueDate} onChange={(e) => setF({ ...f, dueDate: e.target.value })} className={field} /></Field>
            ) : (
              <Field label="Quién la dictó" muted={tone.muted}><input value={f.facilitator} onChange={(e) => setF({ ...f, facilitator: e.target.value })} className={field} /></Field>
            )}
            <Field label={virtual ? "Instrucciones" : "Contenido"} muted={tone.muted} wide><textarea rows={3} value={f.content} onChange={(e) => setF({ ...f, content: e.target.value })} className={field} /></Field>
          </div>
          {virtual && (
            <div className="space-y-3">
              <p className="text-sm font-semibold">Material</p>
              {links.map((l, i) => (
                <div key={i} className="flex gap-2">
                  <input value={l.title} onChange={(e) => setLinks(links.map((x, j) => (j === i ? { ...x, title: e.target.value } : x)))} placeholder="Nombre" className={`${field} !w-1/3`} />
                  <input value={l.url} onChange={(e) => setLinks(links.map((x, j) => (j === i ? { ...x, url: e.target.value } : x)))} placeholder="https://youtube.com/… o enlace de Drive" className={field} />
                  <button type="button" onClick={() => setLinks(links.filter((_, j) => j !== i))} className={`text-xs cursor-pointer ${tone.muted}`} aria-label="Quitar enlace">✕</button>
                </div>
              ))}
              {files.map((x, i) => (
                <p key={i} className="text-xs">{x.name} · {(x.size / 1048576).toFixed(1)} MB <button type="button" onClick={() => setFiles(files.filter((_, j) => j !== i))} className={`underline cursor-pointer ${tone.muted}`}>quitar</button></p>
              ))}
              <div className="flex flex-wrap gap-2">
                <button type="button" onClick={() => setLinks([...links, { title: "", url: "" }])} className={outline}><Plus className="w-4 h-4" /> Enlace (YouTube, Drive…)</button>
                <label className={outline}>
                  <Upload className="w-4 h-4" /> Archivo (PDF, video, imagen)
                  <input type="file" multiple accept="application/pdf,video/mp4,video/webm,video/quicktime,image/jpeg,image/png,image/webp" className="hidden" onChange={(e) => { const list = Array.from(e.target.files || []); e.target.value = ""; setFiles([...files, ...list]); }} />
                </label>
              </div>
              <p className="text-sm font-semibold">Evaluación (opcional)</p>
              <QuizBuilder quiz={quiz} setQuiz={setQuiz} tone={tone} field={field} />
              {quiz.length > 0 && (
                <Field label="Puntaje mínimo para aprobar (%)" muted={tone.muted}><input inputMode="numeric" value={f.passScore} onChange={(e) => setF({ ...f, passScore: e.target.value })} className={`${field} !w-28`} /></Field>
              )}
              <p className={`text-[11px] ${tone.muted}`}>El material se ve en orden. Los videos subidos o de YouTube no se pueden pausar ni adelantar: si se pausan, empiezan de nuevo. Al final presenta la evaluación (puede repetirla) y firma. Para una clase en vivo por video, usa Reuniones y regístrala como presencial.</p>
            </div>
          )}
          <p className={`text-[11px] ${tone.muted}`}>{virtual ? "Quiénes deben hacerla (les llega una notificación):" : "Asistentes: a cada uno le llega una notificación para firmar su asistencia."}</p>
          <People employees={data.employees} value={ids} onChange={setIds} tone={tone} />
          <button type="button" disabled={Boolean(busy)} onClick={() => void save()} className={primary}>{busy ? <><Loader2 className="w-4 h-4 animate-spin" /> {busy}</> : "Guardar"}</button>
          {err && <p className="text-xs text-red-400">{err}</p>}
        </Modal>
      )}
    </div>
  );
}

// ---------------- Evaluaciones ----------------
function ReviewForm({ data, tone, field, initial, onClose, onDone }: { data: MgrData; tone: Tone; field: string; initial: Review | null; onClose: () => void; onDone: () => void }) {
  const [employeeId, setEmployeeId] = useState(initial ? String(initial.employee_id) : "");
  const [periodLabel, setPeriodLabel] = useState(initial ? String(initial.period_label) : data.today.slice(0, 4));
  const [crit, setCrit] = useState<Criterion[]>(data.criteria.map((c) => ({ ...c, score: 3, comment: "", ...(initial?.criteria.find((x) => x.key === c.key) || {}) })));
  const [text, setText] = useState({ strengths: String(initial?.strengths || ""), improvements: String(initial?.improvements || ""), goals: String(initial?.goals || "") });
  const [err, setErr] = useState<string | null>(null);
  const save = async (send: boolean) => {
    if (send && !window.confirm("Al enviarla ya no se puede cambiar y le llega a la persona para firmarla. ¿Enviar?")) return;
    try {
      await intranetFetch("/api/talent/reviews", { method: "POST", body: JSON.stringify({ id: initial?.id, employeeId, periodLabel, criteria: crit, ...text, send }) });
      onDone();
    } catch (e) {
      setErr((e as Error).message);
    }
  };
  const avg = crit.reduce((a, c) => a + (c.score || 0), 0) / crit.length;
  return (
    <Modal title={initial ? `Evaluación de ${initial.employee_name}` : "Nueva evaluación de desempeño"} tone={tone} onClose={onClose}>
      <div className="grid sm:grid-cols-2 gap-2">
        <Field label="Persona" muted={tone.muted}>
          <select disabled={Boolean(initial)} value={employeeId} onChange={(e) => setEmployeeId(e.target.value)} className={field}>
            <option value="">Elige…</option>
            {data.employees.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
          </select>
        </Field>
        <Field label="Periodo" muted={tone.muted}><input value={periodLabel} onChange={(e) => setPeriodLabel(e.target.value)} placeholder="2026, primer semestre 2027, periodo de prueba…" className={field} /></Field>
      </div>
      <div className="space-y-2">
        {crit.map((c, i) => (
          <div key={c.key} className="grid sm:grid-cols-[1fr_auto] gap-1 items-center border-t border-[#8D996E]/10 pt-2">
            <p className="text-xs font-medium">{c.label}</p>
            <div className="flex gap-1">
              {[1, 2, 3, 4, 5].map((n) => (
                <button key={n} type="button" title={SCORE[n]} onClick={() => setCrit(crit.map((x, j) => (j === i ? { ...x, score: n } : x)))} className={`w-8 h-8 rounded-lg text-xs font-semibold cursor-pointer border ${c.score === n ? "bg-[#8D996E] text-[#151D14] border-[#8D996E]" : "border-[#8D996E]/30"}`}>{n}</button>
              ))}
            </div>
            <input value={c.comment || ""} onChange={(e) => setCrit(crit.map((x, j) => (j === i ? { ...x, comment: e.target.value } : x)))} placeholder="Ejemplo o comentario (opcional)" className={`${field} sm:col-span-2 !py-1 text-xs`} />
          </div>
        ))}
        <p className={`text-xs ${tone.muted}`}>Promedio: <b>{avg.toFixed(1)}/5</b> · 1 muy por debajo, 3 cumple, 5 sobresaliente</p>
      </div>
      <Field label="Fortalezas" muted={tone.muted}><textarea rows={2} value={text.strengths} onChange={(e) => setText({ ...text, strengths: e.target.value })} className={field} /></Field>
      <Field label="Por mejorar" muted={tone.muted}><textarea rows={2} value={text.improvements} onChange={(e) => setText({ ...text, improvements: e.target.value })} className={field} /></Field>
      <Field label="Metas y compromisos para el próximo periodo" muted={tone.muted}><textarea rows={2} value={text.goals} onChange={(e) => setText({ ...text, goals: e.target.value })} className={field} /></Field>
      <div className="flex gap-2">
        <button type="button" onClick={() => void save(false)} className={outline}>Guardar borrador</button>
        <button type="button" onClick={() => void save(true)} className={primary}>Enviar a la persona</button>
      </div>
      {err && <p className="text-xs text-red-400">{err}</p>}
    </Modal>
  );
}

function ReviewsTab({ data, tone, field, refresh }: { data: MgrData; tone: Tone; field: string; refresh: () => void }) {
  const [editing, setEditing] = useState<Review | "new" | null>(null);
  const [viewing, setViewing] = useState<Review | null>(null);
  return (
    <div className="space-y-3">
      <button type="button" onClick={() => setEditing("new")} className={primary}><Plus className="w-4 h-4" /> Nueva evaluación</button>
      <p className={`text-xs ${tone.muted}`}>Siete criterios de 1 a 5, fortalezas, aspectos por mejorar y metas. Se envía a la persona, que la comenta y la firma como recibida.</p>
      {data.reviews.length === 0 && <p className={`text-sm ${tone.muted}`}>Aún no hay evaluaciones.</p>}
      {data.reviews.map((r) => (
        <div key={String(r.id)} className={`rounded-xl border p-3 text-xs flex flex-wrap items-center gap-2 ${tone.surface}`}>
          <p className="flex-1 min-w-[12rem]"><b className="text-sm">{String(r.employee_name)}</b> · {String(r.period_label)} · <b>{Number(r.overall).toFixed(1)}/5</b> <span className={tone.muted}>· evaluó {String(r.reviewer_name)}{r.employee_signed_at ? ` · firmó el ${fmt(r.employee_signed_at)}` : ""}</span></p>
          <Chip status={String(r.status)} />
          <button type="button" onClick={() => (r.status === "borrador" ? setEditing(r) : setViewing(r))} className={outline}>{r.status === "borrador" ? "Seguir" : "Ver"}</button>
        </div>
      ))}
      {editing && <ReviewForm data={data} tone={tone} field={field} initial={editing === "new" ? null : editing} onClose={() => setEditing(null)} onDone={() => { setEditing(null); refresh(); }} />}
      {viewing && (
        <Modal title={`${viewing.employee_name} · ${viewing.period_label}`} tone={tone} onClose={() => setViewing(null)}>
          <ReviewView r={viewing} tone={tone} />
        </Modal>
      )}
    </div>
  );
}

// ---------------- Contratos y firmas ----------------
function DocsTab({ data, tone, field, refresh }: { data: MgrData; tone: Tone; field: string; refresh: () => void }) {
  const empty = { title: "", kind: "otrosi", body: "", dueDate: "" };
  const [f, setF] = useState(empty);
  const [ids, setIds] = useState<string[]>([]);
  const [pdf, setPdf] = useState<File | null>(null);
  const [open, setOpen] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const send = async () => {
    setBusy(true);
    setErr(null);
    try {
      if (pdf) {
        const meta = encodeURIComponent(JSON.stringify({ ...f, body: "", employeeIds: ids, fileName: pdf.name }));
        await intranetFetch(`/api/talent/documents?meta=${meta}`, { method: "POST", body: pdf, headers: { "Content-Type": "application/pdf" } });
      } else {
        await intranetFetch("/api/talent/documents", { method: "POST", body: JSON.stringify({ ...f, employeeIds: ids }) });
      }
      setF(empty);
      setIds([]);
      setPdf(null);
      setOpen(false);
      refresh();
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  const pending = data.docs.filter((d) => d.status === "pendiente").length;
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-3">
        <button type="button" onClick={() => setOpen(true)} className={primary}><FileSignature className="w-4 h-4" /> Enviar a firmar</button>
        {pending > 0 && <span className="text-xs text-amber-500">{pending} sin firmar</span>}
      </div>
      <p className={`text-xs ${tone.muted}`}>Contratos, otrosíes, políticas o el reglamento. Cada persona lo lee en la intranet y firma con su número de documento. Queda una constancia verificable con fecha, IP y huella del contenido.</p>
      {data.docs.length === 0 && <p className={`text-sm ${tone.muted}`}>Aún no has enviado documentos.</p>}
      {data.docs.map((d) => (
        <div key={String(d.id)} className={`rounded-xl border p-3 text-xs flex flex-wrap items-center gap-2 ${tone.surface}`}>
          <div className="flex-1 min-w-[14rem]">
            <p className="text-sm"><b>{String(d.title)}</b> · {String(d.employee_name)}</p>
            <p className={tone.muted}>
              {data.docKinds[String(d.kind)]} · enviado {fmt(d.created_at)} por {String(d.created_by_name)}
              {d.status === "firmado" ? ` · firmó el ${fmtTime(d.signed_at)} desde ${d.signed_ip || "IP desconocida"} · ${d.issued_number}` : ""}
              {d.status === "rechazado" ? ` · motivo: ${d.reject_reason}` : ""}
              {d.status === "pendiente" && d.due_date ? ` · plazo ${fmt(d.due_date)}` : ""}
            </p>
          </div>
          <Chip status={String(d.status)} />
          {d.file_name && <button type="button" onClick={() => void openAuthedFile(`/api/talent/documents/${d.id}/file`)} className={outline}>PDF</button>}
          {d.issued_code && <a href={`/verificar?c=${d.issued_code}`} target="_blank" rel="noreferrer" className={outline}>Constancia</a>}
        </div>
      ))}
      {open && (
        <Modal title="Enviar documento a firmar" tone={tone} onClose={() => setOpen(false)}>
          <div className="grid sm:grid-cols-2 gap-2">
            <Field label="Título" muted={tone.muted} wide><input value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} placeholder="Otrosí: cambio de horario" className={field} /></Field>
            <Field label="Tipo" muted={tone.muted}><select value={f.kind} onChange={(e) => setF({ ...f, kind: e.target.value })} className={field}>{Object.entries(data.docKinds).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></Field>
            <Field label="Firmar antes del (opcional)" muted={tone.muted}><input type="date" value={f.dueDate} onChange={(e) => setF({ ...f, dueDate: e.target.value })} className={field} /></Field>
          </div>
          {pdf ? (
            <p className="text-xs">PDF: <b>{pdf.name}</b> <button type="button" onClick={() => setPdf(null)} className={`underline cursor-pointer ${tone.muted}`}>quitar</button></p>
          ) : (
            <>
              <Field label="Texto del documento" muted={tone.muted}><textarea rows={8} value={f.body} onChange={(e) => setF({ ...f, body: e.target.value })} className={field} /></Field>
              <label className={`${outline} w-fit`}>
                <Upload className="w-4 h-4" /> O sube un PDF
                <input type="file" accept="application/pdf" className="hidden" onChange={(e) => { const x = e.target.files?.[0]; e.target.value = ""; if (x) setPdf(x); }} />
              </label>
            </>
          )}
          <p className={`text-[11px] ${tone.muted}`}>Para quién (cada persona firma su copia; necesita cuenta en la intranet y número de documento en su ficha):</p>
          <People employees={data.employees} value={ids} onChange={setIds} tone={tone} needSign />
          <button type="button" disabled={busy} onClick={() => void send()} className={primary}>{busy && <Loader2 className="w-4 h-4 animate-spin" />} Enviar</button>
          {err && <p className="text-xs text-red-400">{err}</p>}
        </Modal>
      )}
    </div>
  );
}

export default function TalentSection({ isLight, canManage }: { isLight: boolean; canManage: boolean }) {
  const tone: Tone = {
    isLight,
    surface: isLight ? "bg-white border-[#1A2219]/10 text-[#1A2219]" : "bg-[#1B251A] border-[#8D996E]/15 text-[#F5F2ED]",
    muted: isLight ? "text-[#1A2219]/60" : "text-[#F5F2ED]/55",
    field: isLight ? "bg-white border-[#1A2219]/15 text-[#1A2219]" : "bg-[#0F150E] border-[#8D996E]/20 text-[#F5F2ED]",
  };
  const field = `w-full rounded-lg border px-3 py-2 text-sm focus:outline-none ${tone.field} ${isLight ? "" : "[color-scheme:dark]"}`;
  const [tab, setTab] = useState<TabId>(canManage ? "capacitaciones" : "mio");
  const [tick, setTick] = useState(0);
  const [loaded, setLoaded] = useState<{ tick: number; data: MgrData | null; error: string | null } | null>(null);
  useEffect(() => {
    if (!canManage) return;
    let active = true;
    intranetFetch<MgrData>("/api/talent")
      .then((d) => active && setLoaded({ tick, data: d, error: null }))
      .catch((e: Error) => active && setLoaded({ tick, data: null, error: e.message }));
    return () => {
      active = false;
    };
  }, [tick, canManage]);
  const data = loaded?.data || null;
  const refresh = () => setTick((t) => t + 1);
  const tabs = canManage ? TABS : TABS.filter((t) => t.id === "mio");
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl sm:text-4xl">Talento humano</h1>
        <p className={`text-sm mt-1 ${tone.muted}`}>
          {canManage
            ? "Inducción y capacitaciones con asistencia firmada, evaluaciones de desempeño, y contratos, otrosíes y políticas con firma electrónica."
            : "Firma tus documentos, tu asistencia a capacitaciones y tus evaluaciones de desempeño."}
        </p>
      </div>
      {tabs.length > 1 && (
        <div className="flex gap-1 overflow-x-auto border-b border-[#8D996E]/15">
          {tabs.map((t) => (
            <button key={t.id} type="button" onClick={() => setTab(t.id)} className={`px-4 py-2.5 text-sm whitespace-nowrap cursor-pointer border-b-2 ${tab === t.id ? "border-[#A45D41] text-[#A45D41]" : `border-transparent ${tone.muted}`}`}>
              {t.label}
            </button>
          ))}
        </div>
      )}
      {tab === "mio" && <MineTab tone={tone} field={field} />}
      {tab !== "mio" && !data && (loaded?.error ? <p className="text-sm text-red-400">{loaded.error}</p> : <Loader2 className="w-5 h-5 animate-spin text-[#8D996E]" />)}
      {data && tab === "capacitaciones" && <TrainingsTab data={data} tone={tone} field={field} refresh={refresh} />}
      {data && tab === "evaluaciones" && <ReviewsTab data={data} tone={tone} field={field} refresh={refresh} />}
      {data && tab === "firmas" && <DocsTab data={data} tone={tone} field={field} refresh={refresh} />}
    </div>
  );
}
