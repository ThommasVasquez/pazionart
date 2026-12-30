"use client";

import Bold from "./Bold";
import { useEffect, useState } from "react";
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  Circle,
  ClipboardPaste,
  Clock,
  Copy,
  Loader2,
  Paperclip,
  Pencil,
  Play,
  Plus,
  Save,
  Trash2,
  Workflow,
  X,
} from "lucide-react";
import { AREA_LABELS, getTodayBogota, intranetFetch, type PazionartUser, type TaskRelay, type TeamMember } from "@/lib/intranet";
import Attachments from "./Attachments";
import { FinishTaskButton, doneMessage, useLiveRefresh } from "./taskFinish";

type Area = "chalets" | "restaurante" | "recepcion" | "redes" | "mantenimiento" | "general";
type Priority = "urgente" | "alta" | "media" | "baja";
type SeqStatus = "en_curso" | "terminada" | "cancelada";

interface SeqStepApi {
  title: string;
  description: string;
  area: string;
  priority: string;
  assigneeId: string | null;
  dueOffsetDays: number | null;
}

interface SeqStepForm {
  title: string;
  description: string;
  area: Area;
  priority: Priority;
  assigneeId: string;
  dueOffsetDays: string;
}

interface SeqItem {
  id: string;
  name: string;
  status: SeqStatus;
  currentStep: number;
  createdBy: string;
  createdByName?: string | null;
  createdAt: string;
  updatedAt: string;
  steps: SeqStepApi[];
  tasks: Array<{ id: string; step: number; status: string; assigneeId: string | null; dueDate: string | null; files?: number }>;
}

interface SeqTemplate {
  id: string;
  name: string;
  steps: SeqStepApi[];
  createdAt: string;
  createdBy: string;
}

const AREAS: Area[] = ["chalets", "restaurante", "recepcion", "redes", "mantenimiento", "general"];
const PRIORITIES: Priority[] = ["urgente", "alta", "media", "baja"];

function dayDiff(fromIso: string, toIso: string): number {
  return Math.round((Date.parse(toIso) - Date.parse(fromIso)) / 86400000);
}
const PRIORITY_LABEL: Record<Priority, string> = { urgente: "Urgente", alta: "Alta", media: "Media", baja: "Baja" };
const CLIP_KEY = "pz_seq_clipboard";

function emptyStep(): SeqStepForm {
  return { title: "", description: "", area: "redes", priority: "media", assigneeId: "", dueOffsetDays: "" };
}

function apiToForm(s: SeqStepApi): SeqStepForm {
  return {
    title: s.title || "",
    description: s.description || "",
    area: (AREAS.includes(s.area as Area) ? s.area : "general") as Area,
    priority: (PRIORITIES.includes(s.priority as Priority) ? s.priority : "media") as Priority,
    assigneeId: s.assigneeId || "",
    dueOffsetDays: s.dueOffsetDays != null ? String(s.dueOffsetDays) : "",
  };
}

function formToApi(s: SeqStepForm): SeqStepApi {
  const raw = s.dueOffsetDays.trim();
  const off = raw === "" ? null : Math.max(0, Math.floor(Number(raw) || 0));
  return {
    title: s.title.trim(),
    description: s.description.trim(),
    area: s.area,
    priority: s.priority,
    assigneeId: s.assigneeId || null,
    dueOffsetDays: off,
  };
}

/** Constructor y seguimiento de secuencias de tareas encadenadas (relevo automático). */
export default function SequencesManager({ user, team, isLight }: { user: PazionartUser; team: TeamMember[]; isLight: boolean }) {
  const [sequences, setSequences] = useState<SeqItem[]>([]);
  const [templates, setTemplates] = useState<SeqTemplate[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  // Constructor
  const [building, setBuilding] = useState(false);
  const [draftName, setDraftName] = useState("");
  const [draftSteps, setDraftSteps] = useState<SeqStepForm[]>([emptyStep()]);
  const [editingSeqId, setEditingSeqId] = useState<string | null>(null);
  const [lockUpTo, setLockUpTo] = useState(-1); // pasos ya arrancados (bloqueados), al editar en curso
  const [hasClip, setHasClip] = useState(() => {
    if (typeof window === "undefined") return false;
    try {
      return Boolean(localStorage.getItem(CLIP_KEY));
    } catch {
      return false;
    }
  });

  const surface = isLight
    ? "bg-white border-[#1A2219]/10 text-[#1A2219]"
    : "bg-[#1B251A] border-[#8D996E]/15 text-[#F5F2ED]";
  const subSurface = isLight ? "bg-[#F7F5EE] border-[#1A2219]/8" : "bg-[#151D14]/80 border-[#8D996E]/12";
  const muted = isLight ? "text-[#5A6258]" : "text-[#B8B3A8]";
  const inputCls = isLight
    ? "bg-white border-[#1A2219]/15 text-[#1A2219]"
    : "bg-[#151D14] border-[#8D996E]/25 text-[#F5F2ED]";

  const reload = async () => {
    const d = await intranetFetch<{ ok: boolean; sequences: SeqItem[]; templates: SeqTemplate[] }>("/api/sequences");
    setSequences(d.sequences || []);
    setTemplates(d.templates || []);
  };

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const d = await intranetFetch<{ ok: boolean; sequences: SeqItem[]; templates: SeqTemplate[] }>("/api/sequences");
        if (!active) return;
        setSequences(d.sequences || []);
        setTemplates(d.templates || []);
      } catch (err) {
        if (active) setError(err instanceof Error ? err.message : "No se pudieron cargar las secuencias.");
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  // El avance del equipo aparece solo, sin recargar la página.
  useLiveRefresh(reload);

  const finishStep = (seq: SeqItem, taskId: string, title: string) =>
    run(async () => {
      const r = await intranetFetch<{ relay?: TaskRelay | null }>(`/api/tasks/${encodeURIComponent(taskId)}`, {
        method: "PATCH",
        body: JSON.stringify({ status: "completada" }),
      });
      setMsg(doneMessage(title, r.relay, seq.createdBy === user.id ? null : seq.createdByName));
      await reload();
    });

  const memberName = (id: string | null | undefined) =>
    id ? team.find((m) => m.id === id)?.name || "Responsable" : "Equipo (sin asignar)";

  const titledSteps = draftSteps.filter((s) => s.title.trim());

  // No se pueden quitar ni reordenar los pasos ya terminados ni el que está en curso.
  const moveFloor = editingSeqId !== null ? lockUpTo + 1 : lockUpTo;

  const setStepField = <K extends keyof SeqStepForm>(i: number, k: K, value: SeqStepForm[K]) =>
    setDraftSteps((prev) => prev.map((s, idx) => (idx === i ? { ...s, [k]: value } : s)));

  const addStep = () => setDraftSteps((prev) => [...prev, emptyStep()]);

  const removeStep = (i: number) =>
    setDraftSteps((prev) => (prev.length <= 1 || i <= moveFloor ? prev : prev.filter((_, idx) => idx !== i)));

  const moveStep = (i: number, dir: -1 | 1) =>
    setDraftSteps((prev) => {
      const j = i + dir;
      if (j < 0 || j >= prev.length || i <= moveFloor || j <= moveFloor) return prev;
      const next = [...prev];
      [next[i], next[j]] = [next[j], next[i]];
      return next;
    });

  const openNew = () => {
    setEditingSeqId(null);
    setLockUpTo(-1);
    setDraftName("");
    setDraftSteps([emptyStep()]);
    setBuilding(true);
    setMsg(null);
    setError(null);
  };

  const loadConfig = (name: string, steps: SeqStepApi[]) => {
    setEditingSeqId(null);
    setLockUpTo(-1);
    setDraftName(name);
    setDraftSteps(steps.length ? steps.map(apiToForm) : [emptyStep()]);
    setBuilding(true);
    setMsg(null);
    setError(null);
  };

  const editSequence = (seq: SeqItem) => {
    setEditingSeqId(seq.id);
    setLockUpTo(seq.currentStep - 1);
    setDraftName(seq.name);
    setDraftSteps(seq.steps.map(apiToForm));
    setBuilding(true);
    setMsg(null);
    setError(null);
  };

  const copyConfig = (name: string, steps: SeqStepApi[]) => {
    try {
      localStorage.setItem(CLIP_KEY, JSON.stringify({ name, steps }));
      setHasClip(true);
      setMsg("Configuración copiada. Usa «Pegar configuración» en una secuencia nueva.");
    } catch {
      setMsg("No se pudo copiar en este dispositivo.");
    }
  };

  const pasteConfig = () => {
    try {
      const raw = localStorage.getItem(CLIP_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw) as { name?: string; steps?: SeqStepApi[] };
      loadConfig((parsed.name || "") + (parsed.name ? " (copia)" : ""), Array.isArray(parsed.steps) ? parsed.steps : []);
    } catch {
      setMsg("No hay una configuración válida para pegar.");
    }
  };

  const run = async (fn: () => Promise<void>) => {
    setSaving(true);
    setError(null);
    try {
      await fn();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Algo salió mal.");
    } finally {
      setSaving(false);
    }
  };

  const startSequence = () =>
    run(async () => {
      await intranetFetch("/api/sequences", {
        method: "POST",
        body: JSON.stringify({ name: draftName.trim() || "Secuencia", steps: titledSteps.map(formToApi) }),
      });
      setBuilding(false);
      setMsg("Secuencia iniciada. El paso 1 ya quedó asignado.");
      await reload();
    });

  const saveEdits = () =>
    run(async () => {
      if (!editingSeqId) return;
      await intranetFetch(`/api/sequences/${encodeURIComponent(editingSeqId)}`, {
        method: "PATCH",
        body: JSON.stringify({ name: draftName.trim() || "Secuencia", steps: titledSteps.map(formToApi) }),
      });
      setBuilding(false);
      setEditingSeqId(null);
      setMsg("Cambios guardados.");
      await reload();
    });

  const saveTemplate = () =>
    run(async () => {
      await intranetFetch("/api/sequence-templates", {
        method: "POST",
        body: JSON.stringify({ name: draftName.trim() || "Plantilla", steps: titledSteps.map(formToApi) }),
      });
      setMsg("Plantilla guardada.");
      await reload();
    });

  const saveSeqAsTemplate = (seq: SeqItem) =>
    run(async () => {
      await intranetFetch("/api/sequence-templates", {
        method: "POST",
        body: JSON.stringify({ name: seq.name, steps: seq.steps }),
      });
      setMsg(`Plantilla «${seq.name}» guardada.`);
      await reload();
    });

  const cancelSequence = (seq: SeqItem) =>
    run(async () => {
      await intranetFetch(`/api/sequences/${encodeURIComponent(seq.id)}/cancel`, { method: "POST" });
      setMsg("Secuencia cancelada.");
      await reload();
    });

  const deleteTemplate = (id: string) =>
    run(async () => {
      await intranetFetch(`/api/sequence-templates/${encodeURIComponent(id)}`, { method: "DELETE" });
      await reload();
    });

  const stepState = (seq: SeqItem, i: number): "done" | "active" | "pending" => {
    if (seq.status === "terminada") return "done";
    if (i < seq.currentStep) return "done";
    if (i === seq.currentStep) return seq.status === "cancelada" ? "pending" : "active";
    return "pending";
  };

  const canManageSeq = (seq: SeqItem) => seq.createdBy === user.id || Boolean(user.canManageOperations);

  const running = sequences.filter((s) => s.status === "en_curso");
  const archived = sequences.filter((s) => s.status !== "en_curso");

  // Tablero: cumplimiento y retrasos de las tareas en secuencia
  const today = getTodayBogota();
  const seqTasks = sequences.flatMap((s) =>
    s.tasks.map((t) => ({
      id: t.id,
      status: t.status,
      assigneeId: t.assigneeId,
      dueDate: t.dueDate,
      seqName: s.name,
      title: s.steps[t.step]?.title || `Paso ${t.step + 1}`,
    }))
  );
  // El avance se mide sobre todos los pasos, no solo los que ya arrancaron.
  const counted = sequences.filter((s) => s.status !== "cancelada");
  const totalTasks = counted.reduce((n, s) => n + s.steps.length, 0);
  const doneTasks = counted.reduce((n, s) => n + (s.status === "terminada" ? s.steps.length : s.currentStep), 0);
  const pendingTasks = totalTasks - doneTasks;
  const completion = totalTasks ? Math.round((doneTasks / totalTasks) * 100) : 0;
  const finishedSeqs = archived.filter((s) => s.status === "terminada").length;
  const overdue = seqTasks
    .filter((t) => t.status !== "completada" && t.dueDate && t.dueDate < today)
    .map((t) => ({ ...t, daysLate: dayDiff(t.dueDate as string, today) }))
    .sort((a, b) => b.daysLate - a.daysLate);

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <p className={`text-sm ${muted}`}>
          Encadena tareas con relevo: al completarse un paso, se asigna solo el siguiente a su responsable y le llega el aviso.
        </p>
        {!building && (
          <div className="flex gap-2 shrink-0">
            {hasClip && (
              <button
                type="button"
                onClick={pasteConfig}
                className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-semibold cursor-pointer ${subSurface}`}
              >
                <ClipboardPaste className="w-4 h-4" /> Pegar configuración
              </button>
            )}
            <button
              type="button"
              onClick={openNew}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#A45D41] hover:bg-[#bd7356] text-[#F5F2ED] text-xs font-semibold cursor-pointer"
            >
              <Plus className="w-4 h-4" /> Nueva secuencia
            </button>
          </div>
        )}
      </div>

      {error && (
        <div className="p-3 rounded-xl bg-red-500/12 border border-red-500/25 text-xs text-red-400">{error}</div>
      )}
      {msg && (
        <div className={`p-3 rounded-xl border text-xs ${subSurface} ${muted}`}>{msg}</div>
      )}

      {sequences.length > 0 && (
        <div className={`rounded-2xl border p-4 ${surface}`}>
          <div className="flex items-center gap-2 mb-3">
            <Workflow className="w-4 h-4 text-[#8D996E]" />
            <p className="text-sm font-semibold">Cumplimiento de secuencias</p>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className={`rounded-xl border p-3 ${subSurface}`}>
              <p className={`text-[11px] ${muted}`}>Cumplimiento</p>
              <p className="text-2xl font-bold leading-tight">{completion}%</p>
              <p className={`text-[11px] ${muted}`}>{doneTasks} de {totalTasks} pasos</p>
            </div>
            <div className={`rounded-xl border p-3 ${subSurface}`}>
              <p className={`text-[11px] ${muted}`}>Secuencias activas</p>
              <p className="text-2xl font-bold leading-tight">{running.length}</p>
              <p className={`text-[11px] ${muted}`}>{finishedSeqs} terminada{finishedSeqs === 1 ? "" : "s"}</p>
            </div>
            <div className={`rounded-xl border p-3 ${subSurface}`}>
              <p className={`text-[11px] ${muted}`}>Pendientes</p>
              <p className="text-2xl font-bold leading-tight">{pendingTasks}</p>
              <p className={`text-[11px] ${muted}`}>pasos por completar</p>
            </div>
            <div className={`rounded-xl border p-3 ${overdue.length ? "border-red-500/40 bg-red-500/5" : subSurface}`}>
              <p className={`text-[11px] flex items-center gap-1 ${muted}`}>
                <AlertTriangle className="w-3 h-3" /> Con retraso
              </p>
              <p className={`text-2xl font-bold leading-tight ${overdue.length ? "text-red-500" : ""}`}>{overdue.length}</p>
              <p className={`text-[11px] ${muted}`}>{overdue.length ? "requieren atención" : "todo al día"}</p>
            </div>
          </div>
          {overdue.length > 0 && (
            <div className="mt-3 space-y-1.5">
              <p className={`text-[11px] font-semibold uppercase tracking-wide ${muted}`}>Tareas con retraso</p>
              {overdue.slice(0, 6).map((t) => (
                <div key={t.id} className={`flex items-center justify-between gap-2 rounded-lg px-3 py-2 text-xs ${subSurface}`}>
                  <div className="min-w-0">
                    <span className="block truncate font-medium"><Bold text={t.title} /></span>
                    <span className={`block text-[11px] ${muted}`}>{t.seqName} · {memberName(t.assigneeId)}</span>
                  </div>
                  <span className="shrink-0 text-[11px] font-semibold text-red-500">
                    {t.daysLate} día{t.daysLate === 1 ? "" : "s"} tarde
                  </span>
                </div>
              ))}
              {overdue.length > 6 && (
                <p className={`text-[11px] ${muted}`}>y {overdue.length - 6} más…</p>
              )}
            </div>
          )}
        </div>
      )}

      {building && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (editingSeqId) void saveEdits();
            else void startSequence();
          }}
          className={`rounded-2xl border p-5 space-y-4 ${surface}`}
        >
          <div className="flex items-center justify-between gap-3">
            <p className="text-sm font-semibold">{editingSeqId ? "Editar secuencia" : "Nueva secuencia de tareas"}</p>
            <button
              type="button"
              onClick={() => {
                setBuilding(false);
                setEditingSeqId(null);
              }}
              className={`p-1.5 rounded-lg cursor-pointer ${muted}`}
              aria-label="Cerrar"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <input
            type="text"
            value={draftName}
            onChange={(e) => setDraftName(e.target.value)}
            placeholder="Nombre de la secuencia (ej. Campaña de diciembre)"
            aria-label="Nombre de la secuencia"
            className={`w-full px-3.5 py-2.5 rounded-xl border text-sm font-medium ${inputCls}`}
          />

          <div className="space-y-3">
            {draftSteps.map((s, i) => {
              const locked = i <= lockUpTo;
              const active = editingSeqId !== null && i === lockUpTo + 1;
              return (
                <div key={i} className={`rounded-xl border p-3.5 space-y-2.5 ${subSurface} ${locked ? "opacity-60" : ""}`}>
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-[#8D996E]">
                      <Workflow className="w-3.5 h-3.5" /> Paso {i + 1}
                      {locked && <span className={`ml-1 font-medium normal-case ${muted}`}>(ya terminó)</span>}
                      {active && <span className="ml-1 font-medium normal-case text-amber-500">(en curso · puedes ajustarla)</span>}
                    </span>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => moveStep(i, -1)}
                        disabled={i <= moveFloor + 1}
                        title="Subir"
                        className={`p-1 rounded-md cursor-pointer disabled:opacity-30 ${muted}`}
                      >
                        <ArrowUp className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => moveStep(i, 1)}
                        disabled={i === draftSteps.length - 1 || i <= moveFloor}
                        title="Bajar"
                        className={`p-1 rounded-md cursor-pointer disabled:opacity-30 ${muted}`}
                      >
                        <ArrowDown className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => removeStep(i)}
                        disabled={draftSteps.length <= 1 || i <= moveFloor}
                        title="Quitar paso"
                        className="p-1 rounded-md text-red-400 hover:bg-red-500/12 cursor-pointer disabled:opacity-30"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  <input
                    type="text"
                    value={s.title}
                    disabled={locked}
                    onChange={(e) => setStepField(i, "title", e.target.value)}
                    placeholder="¿Qué hay que hacer? (ej. Crear los primeros renders)"
                    aria-label={`Título del paso ${i + 1}`}
                    className={`w-full px-3 py-2 rounded-lg border text-xs ${inputCls} disabled:cursor-not-allowed`}
                  />

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <select
                      value={s.assigneeId}
                      disabled={locked}
                      onChange={(e) => setStepField(i, "assigneeId", e.target.value)}
                      aria-label={`Responsable del paso ${i + 1}`}
                      className={`px-3 py-2 rounded-lg border text-xs ${inputCls} disabled:cursor-not-allowed`}
                    >
                      <option value="">Responsable: equipo (sin asignar)</option>
                      {team.map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.name}
                        </option>
                      ))}
                    </select>
                    <div className="grid grid-cols-2 gap-2">
                      <select
                        value={s.area}
                        disabled={locked}
                        onChange={(e) => setStepField(i, "area", e.target.value as Area)}
                        aria-label={`Área del paso ${i + 1}`}
                        className={`px-2.5 py-2 rounded-lg border text-xs ${inputCls} disabled:cursor-not-allowed`}
                      >
                        {AREAS.map((a) => (
                          <option key={a} value={a}>
                            {AREA_LABELS[a] || a}
                          </option>
                        ))}
                      </select>
                      <select
                        value={s.priority}
                        disabled={locked}
                        onChange={(e) => setStepField(i, "priority", e.target.value as Priority)}
                        aria-label={`Prioridad del paso ${i + 1}`}
                        className={`px-2.5 py-2 rounded-lg border text-xs ${inputCls} disabled:cursor-not-allowed`}
                      >
                        {PRIORITIES.map((p) => (
                          <option key={p} value={p}>
                            {PRIORITY_LABEL[p]}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <input
                      type="number"
                      min={0}
                      value={s.dueOffsetDays}
                      disabled={locked}
                      onChange={(e) => setStepField(i, "dueOffsetDays", e.target.value)}
                      placeholder="—"
                      aria-label={`Días para la fecha límite del paso ${i + 1}`}
                      className={`w-16 px-2.5 py-2 rounded-lg border text-xs ${inputCls} disabled:cursor-not-allowed`}
                    />
                    <span className={`text-[11px] ${muted}`}>
                      días para la fecha límite desde que arranca el paso (vacío = sin fecha)
                    </span>
                  </div>
                </div>
              );
            })}
          </div>

          <button
            type="button"
            onClick={addStep}
            className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-semibold cursor-pointer ${subSurface}`}
          >
            <Plus className="w-4 h-4" /> Agregar paso
          </button>

          <div className="flex flex-wrap justify-end gap-2 pt-1 border-t border-[#8D996E]/15">
            <button
              type="button"
              onClick={() => copyConfig(draftName.trim() || "Secuencia", titledSteps.map(formToApi))}
              disabled={!titledSteps.length}
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-semibold cursor-pointer disabled:opacity-40 ${subSurface}`}
            >
              <Copy className="w-4 h-4" /> Copiar configuración
            </button>
            {!editingSeqId && (
              <button
                type="button"
                onClick={() => void saveTemplate()}
                disabled={saving || !titledSteps.length}
                className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-semibold cursor-pointer disabled:opacity-40 ${subSurface}`}
              >
                <Save className="w-4 h-4" /> Guardar como plantilla
              </button>
            )}
            <button
              type="submit"
              disabled={saving || !titledSteps.length}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#8D996E] text-[#151D14] text-xs font-semibold cursor-pointer disabled:opacity-50"
            >
              {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : editingSeqId ? <Save className="w-4 h-4" /> : <Play className="w-4 h-4" />}
              {editingSeqId ? "Guardar cambios" : "Iniciar secuencia"}
            </button>
          </div>
        </form>
      )}

      {/* Plantillas */}
      {templates.length > 0 && !building && (
        <div className={`rounded-2xl border p-4 ${surface}`}>
          <p className={`text-[11px] font-semibold uppercase tracking-wide mb-2.5 ${muted}`}>Plantillas guardadas</p>
          <div className="flex flex-wrap gap-2">
            {templates.map((t) => (
              <div key={t.id} className={`inline-flex items-center gap-1 rounded-xl border px-2 py-1.5 ${subSurface}`}>
                <span className="text-xs font-medium px-1">
                  {t.name} <span className={muted}>· {t.steps.length} pasos</span>
                </span>
                <button
                  type="button"
                  onClick={() => loadConfig(t.name, t.steps)}
                  title="Usar esta plantilla"
                  className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-[#8D996E]/15 text-[#8D996E] text-[11px] font-semibold cursor-pointer"
                >
                  <Play className="w-3 h-3" /> Usar
                </button>
                <button
                  type="button"
                  onClick={() => copyConfig(t.name, t.steps)}
                  title="Copiar configuración"
                  className={`p-1 rounded-md cursor-pointer ${muted}`}
                >
                  <Copy className="w-3.5 h-3.5" />
                </button>
                {(t.createdBy === user.id || user.canManageOperations) && (
                  <button
                    type="button"
                    onClick={() => void deleteTemplate(t.id)}
                    title="Borrar plantilla"
                    className="p-1 rounded-md text-red-400 hover:bg-red-500/12 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {loading ? (
        <div className="py-12 flex items-center justify-center gap-2 text-xs">
          <Loader2 className="w-4 h-4 animate-spin text-[#8D996E]" />
          <span className={muted}>Cargando secuencias...</span>
        </div>
      ) : running.length === 0 && archived.length === 0 && !building ? (
        <div className={`rounded-2xl border p-8 text-center text-xs ${surface} ${muted}`}>
          Aún no hay secuencias. Crea una con «Nueva secuencia».
        </div>
      ) : (
        <div className="space-y-3">
          {running.map((seq) => (
            <SequenceCard
              key={seq.id}
              seq={seq}
              surface={surface}
              subSurface={subSurface}
              muted={muted}
              memberName={memberName}
              stepState={stepState}
              onEdit={canManageSeq(seq) ? () => editSequence(seq) : undefined}
              onTemplate={() => void saveSeqAsTemplate(seq)}
              onCopy={() => copyConfig(seq.name, seq.steps)}
              onCancel={canManageSeq(seq) ? () => void cancelSequence(seq) : undefined}
              onFinishStep={(taskId, title) => void finishStep(seq, taskId, title)}
              canFinish={(assigneeId) => canManageSeq(seq) || !assigneeId || assigneeId === user.id}
              busy={saving}
              isLight={isLight}
            />
          ))}

          {archived.length > 0 && (
            <>
              <p className={`text-[11px] font-semibold uppercase tracking-wide pt-2 ${muted}`}>Terminadas y canceladas</p>
              {archived.map((seq) => (
                <SequenceCard
                  key={seq.id}
                  seq={seq}
                  surface={surface}
                  subSurface={subSurface}
                  muted={muted}
                  memberName={memberName}
                  stepState={stepState}
                  onTemplate={() => void saveSeqAsTemplate(seq)}
                  onCopy={() => copyConfig(seq.name, seq.steps)}
                  busy={saving}
                  isLight={isLight}
                />
              ))}
            </>
          )}
        </div>
      )}
    </div>
  );
}

const STATUS_CHIP: Record<SeqStatus, { label: string; cls: string }> = {
  en_curso: { label: "En curso", cls: "bg-amber-500/15 text-amber-500" },
  terminada: { label: "Terminada", cls: "bg-emerald-500/15 text-emerald-500" },
  cancelada: { label: "Cancelada", cls: "bg-red-500/15 text-red-400" },
};

/** Tarjeta de una secuencia con su escalera de pasos. */
function SequenceCard({
  seq,
  surface,
  subSurface,
  muted,
  memberName,
  stepState,
  onEdit,
  onTemplate,
  onCopy,
  onCancel,
  onFinishStep,
  canFinish,
  busy,
  isLight,
}: {
  seq: SeqItem;
  surface: string;
  subSurface: string;
  muted: string;
  memberName: (id: string | null | undefined) => string;
  stepState: (seq: SeqItem, i: number) => "done" | "active" | "pending";
  onEdit?: () => void;
  onTemplate: () => void;
  onCopy: () => void;
  onCancel?: () => void;
  onFinishStep?: (taskId: string, title: string) => void;
  canFinish?: (assigneeId: string | null) => boolean;
  busy: boolean;
  isLight: boolean;
}) {
  const [openStep, setOpenStep] = useState<number | null>(null);
  const chip = STATUS_CHIP[seq.status];
  const total = seq.steps.length;
  const doneCount = seq.status === "terminada" ? total : seq.currentStep;

  return (
    <div className={`rounded-2xl border p-4 ${surface}`}>
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <p className="text-sm font-semibold">{seq.name}</p>
            <span className={`text-[10px] font-bold uppercase tracking-wide px-1.5 py-0.5 rounded ${chip.cls}`}>{chip.label}</span>
          </div>
          <p className={`text-[11px] mt-0.5 ${muted}`}>
            {seq.status === "terminada" ? "Completada" : `Paso ${Math.min(doneCount + 1, total)} de ${total}`}
            {seq.createdByName ? ` · por ${seq.createdByName}` : ""}
          </p>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          {onEdit && (
            <button
              type="button"
              onClick={onEdit}
              disabled={busy}
              title="Editar próximos pasos"
              className={`p-1.5 rounded-lg hover:bg-[#8D996E]/15 cursor-pointer ${muted}`}
            >
              <Pencil className="w-4 h-4" />
            </button>
          )}
          <button
            type="button"
            onClick={onTemplate}
            disabled={busy}
            title="Guardar como plantilla"
            className={`p-1.5 rounded-lg hover:bg-[#8D996E]/15 cursor-pointer ${muted}`}
          >
            <Save className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={onCopy}
            disabled={busy}
            title="Copiar configuración"
            className={`p-1.5 rounded-lg hover:bg-[#8D996E]/15 cursor-pointer ${muted}`}
          >
            <Copy className="w-4 h-4" />
          </button>
          {onCancel && (
            <button
              type="button"
              onClick={onCancel}
              disabled={busy}
              title="Cancelar secuencia"
              className="p-1.5 rounded-lg text-red-400 hover:bg-red-500/12 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      <div className="mt-3 flex gap-1" role="img" aria-label={`Avance: ${doneCount} de ${total} pasos terminados`}>
        {seq.steps.map((_, i) => {
          const state = stepState(seq, i);
          const working = state === "active" && seq.tasks.some((t) => t.step === i && t.status === "en_progreso");
          return (
            <span
              key={i}
              className={`h-1.5 flex-1 rounded-full ${state === "done" ? "bg-emerald-500" : working ? "bg-amber-500" : state === "active" ? "bg-amber-500/40" : "bg-[#8D996E]/20"}`}
            />
          );
        })}
      </div>

      <ol className="mt-3 space-y-1.5">
        {seq.steps.map((st, i) => {
          const state = stepState(seq, i);
          const task = seq.tasks.find((t) => t.step === i);
          const taskId = task?.id;
          const files = task?.files || 0;
          return (
            <li key={i} className={`flex items-start gap-2.5 rounded-lg px-2.5 py-2 ${state === "active" ? subSurface : ""}`}>
              <span className="mt-0.5 shrink-0">
                {state === "done" ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                ) : state === "active" ? (
                  <Clock className="w-4 h-4 text-amber-500" />
                ) : (
                  <Circle className={`w-4 h-4 ${muted}`} />
                )}
              </span>
              <div className="min-w-0 flex-1">
                <p className={`text-xs font-medium ${state === "done" ? "line-through opacity-70" : ""}`}>
                  {st.priority === "urgente" && state !== "done" && (
                    <span className="mr-1.5 align-middle text-[9px] font-bold uppercase px-1 py-0.5 rounded bg-red-600 text-white">Urgente</span>
                  )}
                  <Bold text={st.title} />
                </p>
                <p className={`text-[11px] ${muted}`}>
                  {memberName(st.assigneeId)}
                  {state !== "active" ? "" : task?.status === "en_progreso" ? <span className="font-semibold text-amber-500"> · trabajando en esto</span> : " · le toca ahora, sin empezar"}
                </p>
                {taskId && (
                  <div className="mt-1.5">
                    {state === "active" && onFinishStep && canFinish?.(task?.assigneeId ?? null) && (
                      <span className="mr-3">
                        <FinishTaskButton title={st.title} busy={busy} onFinish={() => onFinishStep(taskId, st.title)} />
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={() => setOpenStep(openStep === i ? null : i)}
                      className={`inline-flex items-center gap-1 text-[11px] font-semibold cursor-pointer ${openStep === i ? "text-[#8D996E]" : muted}`}
                    >
                      <Paperclip className="w-3 h-3" /> {openStep === i ? "Ocultar adjuntos" : files ? `Lo que se hizo (${files} adjunto${files === 1 ? "" : "s"})` : "Adjuntos / lo que se hizo"}
                    </button>
                    {openStep === i && (
                      <div className="mt-1.5">
                        <Attachments
                          kind="task"
                          entityId={taskId}
                          isLight={isLight}
                          allowLinks
                          accept="application/pdf,image/*,video/*,.svg,.doc,.docx,.xls,.xlsx,.csv,.txt"
                          title="Lo que se hizo"
                          hint="Enlace, foto, video, vector o PDF."
                        />
                      </div>
                    )}
                  </div>
                )}
              </div>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
