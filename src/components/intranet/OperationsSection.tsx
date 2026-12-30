"use client";

import Bold from "./Bold";
import { useEffect, useState } from "react";
import {
  ArrowRight,
  CalendarClock,
  CheckCircle2,
  CheckSquare,
  Circle,
  Clock,
  Loader2,
  Paperclip,
  Pencil,
  Plus,
  Trash2,
  Workflow,
} from "lucide-react";
import {
  AREA_LABELS,
  formatShortDate,
  getTodayBogota,
  intranetFetch,
  type PazionartUser,
  type TaskItem,
  type TaskRelay,
  type TeamMember,
} from "@/lib/intranet";
import SequencesManager from "./SequencesManager";
import Attachments from "./Attachments";
import { FinishTaskButton, doneMessage, useLiveRefresh } from "./taskFinish";

interface OperationsSectionProps {
  user: PazionartUser;
  team: TeamMember[];
  isLight: boolean;
  /** Los turnos se arman en «Turnos del equipo»; la pestaña lleva allá. */
  onOpenShifts?: () => void;
}

export default function OperationsSection({
  user,
  team,
  isLight,
  onOpenShifts,
}: OperationsSectionProps) {
  const [tasks, setTasks] = useState<TaskItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [movingId, setMovingId] = useState<string | null>(null);

  // Form Tareas
  const [showTaskForm, setShowTaskForm] = useState(false);
  const [editingTaskId, setEditingTaskId] = useState<string | null>(null);

  // Vista: tareas sueltas o secuencias encadenadas
  const [opsView, setOpsView] = useState<"tareas" | "secuencias">("tareas");
  const [attachTaskId, setAttachTaskId] = useState<string | null>(null);

  const surface = isLight
    ? "bg-white border-[#1A2219]/10 text-[#1A2219]"
    : "bg-[#1B251A] border-[#8D996E]/15 text-[#F5F2ED]";
  const subSurface = isLight
    ? "bg-[#F7F5EE] border-[#1A2219]/8"
    : "bg-[#151D14]/80 border-[#8D996E]/12";
  const muted = isLight ? "text-[#5A6258]" : "text-[#B8B3A8]";
  const inputCls = isLight
    ? "bg-white border-[#1A2219]/15 text-[#1A2219]"
    : "bg-[#151D14] border-[#8D996E]/25 text-[#F5F2ED]";

  const fetchOperations = async () => {
    try {
      const data = await intranetFetch<{
        ok: boolean;
        tasks: TaskItem[];
      }>("/api/operations");
      setTasks(data.tasks || []);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Error cargando operación diaria."
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const data = await intranetFetch<{
          ok: boolean;
          tasks: TaskItem[];
        }>("/api/operations");
        if (active) {
          setTasks(data.tasks || []);
        }
      } catch (err) {
        if (active) {
          setError(
            err instanceof Error
              ? err.message
              : "Error cargando operación diaria."
          );
        }
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  // Lo que avanza el resto del equipo aparece solo, sin recargar la página.
  useLiveRefresh(async () => {
    const data = await intranetFetch<{ ok: boolean; tasks: TaskItem[] }>("/api/operations");
    setTasks(data.tasks || []);
  });

  const taskBody = (v: TaskFormValues) =>
    JSON.stringify({
      title: v.title,
      description: v.description,
      area: v.area,
      priority: v.priority,
      assigneeId: v.assigneeId || null,
      dueDate: v.dueDate || null,
    });

  const handleCreateTask = async (v: TaskFormValues) => {
    setSaving(true);
    setError(null);
    try {
      await intranetFetch("/api/tasks", { method: "POST", body: taskBody(v) });
      setShowTaskForm(false);
      await fetchOperations();
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo crear la tarea.");
    } finally {
      setSaving(false);
    }
  };

  // Solo quien asignó la tarea la edita (el worker también lo exige).
  const handleEditTask = async (id: string, v: TaskFormValues) => {
    setSaving(true);
    setError(null);
    try {
      await intranetFetch(`/api/tasks/${encodeURIComponent(id)}`, { method: "PATCH", body: taskBody(v) });
      setEditingTaskId(null);
      await fetchOperations();
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo guardar la tarea.");
    } finally {
      setSaving(false);
    }
  };

  const moveTask = async (task: TaskItem, status: TaskItem["status"]) => {
    setMovingId(task.id);
    setError(null);
    setNotice(null);
    try {
      const r = await intranetFetch<{ relay?: TaskRelay | null }>(`/api/tasks/${encodeURIComponent(task.id)}`, {
        method: "PATCH",
        body: JSON.stringify({ status }),
      });
      if (status === "completada") {
        setNotice(doneMessage(task.title, r.relay, task.created_by === user.id ? null : task.created_by_name));
        setAttachTaskId(null);
      }
      await fetchOperations();
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo actualizar.");
    } finally {
      setMovingId(null);
    }
  };

  const handleDeleteTask = async (id: string) => {
    try {
      await intranetFetch(`/api/tasks/${encodeURIComponent(id)}`, {
        method: "DELETE",
      });
      await fetchOperations();
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo eliminar.");
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl sm:text-4xl">Operación diaria</h1>
          <p className={`text-sm mt-1 ${muted}`}>
            Tareas del equipo y turnos programados en Santa Elena.
          </p>
        </div>

        {/* Sub-pestañas */}
        <div
          className={`inline-flex flex-wrap p-1 rounded-xl border self-start ${surface}`}
        >
          <button
            type="button"
            onClick={() => setOpsView("tareas")}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
              opsView === "tareas" ? "bg-[#8D996E] text-[#151D14]" : `${muted} hover:text-current`
            }`}
          >
            <CheckSquare className="w-3.5 h-3.5" />
            <span>Tareas</span>
            <span className="opacity-75 text-[11px]">
              ({tasks.filter((t) => t.status !== "completada").length})
            </span>
          </button>
          <button
            type="button"
            onClick={() => setOpsView("secuencias")}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
              opsView === "secuencias" ? "bg-[#8D996E] text-[#151D14]" : `${muted} hover:text-current`
            }`}
          >
            <Workflow className="w-3.5 h-3.5" />
            <span>Secuencias</span>
          </button>
          {onOpenShifts && (
            <button
              type="button"
              onClick={onOpenShifts}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${muted} hover:text-current`}
            >
              <CalendarClock className="w-3.5 h-3.5" />
              <span>Turnos del equipo</span>
              <ArrowRight className="w-3 h-3" />
            </button>
          )}
        </div>
      </div>

      {error && (
        <div className="p-3 rounded-xl bg-red-500/12 border border-red-500/25 text-xs text-red-400">
          {error}
        </div>
      )}
      {notice && opsView === "tareas" && (
        <div role="status" className="p-3 rounded-xl bg-emerald-500/12 border border-emerald-500/25 text-xs text-emerald-500 font-medium">
          {notice}
        </div>
      )}

      {opsView === "secuencias" ? (
        <SequencesManager user={user} team={team} isLight={isLight} />
      ) : loading ? (
        <div className="py-14 flex items-center justify-center gap-2 text-xs">
          <Loader2 className="w-4 h-4 animate-spin text-[#8D996E]" />
          <span className={muted}>Cargando operación...</span>
        </div>
      ) : (
        <>
          {/* TAREAS */}
            <div className="space-y-4">
              {user.canManageOperations && (
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={() => {
                      setEditingTaskId(null);
                      setShowTaskForm(!showTaskForm);
                    }}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#A45D41] hover:bg-[#bd7356] text-[#F5F2ED] text-xs font-semibold cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                    {showTaskForm ? "Cerrar formulario" : "Nueva tarea"}
                  </button>
                </div>
              )}

              {showTaskForm && user.canManageOperations && (
                <TaskForm
                  heading="Crear tarea operativa"
                  submitLabel="Guardar tarea"
                  initial={{ title: "", description: "", area: "chalets", priority: "media", assigneeId: "", dueDate: getTodayBogota() }}
                  team={team}
                  saving={saving}
                  surface={surface}
                  subSurface={subSurface}
                  inputCls={inputCls}
                  onCancel={() => setShowTaskForm(false)}
                  onSubmit={handleCreateTask}
                />
              )}

              {tasks.length === 0 ? (
                <div className={`rounded-2xl border p-8 text-center text-xs ${surface} ${muted}`}>
                  No hay tareas registradas todavía.
                </div>
              ) : (
                <div className="space-y-2.5">
                  {tasks.map((task) => {
                    const isDone = task.status === "completada";
                    const isProgress = task.status === "en_progreso";
                    const isMine = task.created_by === user.id;
                    const canMove = isMine || Boolean(user.canManageOperations) || !task.assignee_id || task.assignee_id === user.id;
                    const isStep = Boolean(task.sequence_id);
                    const isLastStep = isStep && (task.seq_step ?? 0) + 1 >= (task.sequence_total ?? 0);
                    if (isMine && editingTaskId === task.id) {
                      return (
                        <TaskForm
                          key={task.id}
                          heading="Editar tarea"
                          submitLabel="Guardar cambios"
                          initial={{
                            title: task.title,
                            description: task.description || "",
                            area: task.area,
                            priority: task.priority,
                            assigneeId: task.assignee_id || "",
                            dueDate: task.due_date || "",
                          }}
                          team={team}
                          saving={saving}
                          surface={surface}
                          subSurface={subSurface}
                          inputCls={inputCls}
                          onCancel={() => setEditingTaskId(null)}
                          onSubmit={(v) => handleEditTask(task.id, v)}
                        />
                      );
                    }
                    return (
                      <div
                        key={task.id}
                        className={`rounded-2xl border p-4 ${surface} ${
                          isDone ? "opacity-65" : ""
                        }`}
                      >
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="flex items-start gap-3 min-w-0">
                          <span className="mt-0.5 shrink-0" aria-hidden>
                            {isDone ? (
                              <CheckCircle2 className="w-5 h-5 text-emerald-500" />
                            ) : isProgress ? (
                              <Clock className="w-5 h-5 text-amber-500" />
                            ) : (
                              <Circle className={`w-5 h-5 ${muted}`} />
                            )}
                          </span>
                          <div className="min-w-0">
                            <p
                              className={`text-sm font-medium ${
                                isDone ? "line-through" : ""
                              }`}
                            >
                              {task.priority === "urgente" && !isDone && (
                                <span className="mr-2 align-middle text-[10px] font-bold uppercase tracking-wide px-1.5 py-0.5 rounded bg-red-600 text-white">
                                  Urgente
                                </span>
                              )}
                              <Bold text={task.title} />
                            </p>
                            {task.description && (
                              <p className={`text-xs mt-1 ${muted}`}>
                                <Bold text={task.description} />
                              </p>
                            )}
                            <div className={`flex flex-wrap items-center gap-2 mt-2 text-[11px] ${muted}`}>
                              <span className="px-2 py-0.5 rounded-md bg-[#8D996E]/12 text-[#8D996E] font-medium">
                                {AREA_LABELS[task.area] || task.area}
                              </span>
                              {isStep && task.sequence_name && (
                                <span className="inline-flex items-center gap-1">
                                  <Workflow className="w-3 h-3" /> {task.sequence_name} · paso {(task.seq_step ?? 0) + 1} de {task.sequence_total}
                                </span>
                              )}
                              <span>
                                Responsable: {task.assignee_name || "Equipo general"}
                              </span>
                              {task.due_date && (
                                <span>· Fecha: {formatShortDate(task.due_date)}</span>
                              )}
                              {task.created_by_name && (
                                <span>· Asignada por {isMine ? "ti" : task.created_by_name}</span>
                              )}
                            </div>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center justify-end gap-2 self-end sm:self-center shrink-0">
                          <span
                            className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold ${
                              isDone
                                ? "bg-emerald-500/15 text-emerald-500"
                                : isProgress
                                ? "bg-amber-500/15 text-amber-500"
                                : "bg-[#8D996E]/15 text-[#8D996E]"
                            }`}
                          >
                            {isDone
                              ? "Completada"
                              : isProgress
                              ? "En progreso"
                              : "Pendiente"}
                          </span>
                          {canMove && !isDone && !isProgress && (
                            <button
                              type="button"
                              onClick={() => void moveTask(task, "en_progreso")}
                              disabled={movingId === task.id}
                              className={`px-3 py-1.5 rounded-lg border text-[11px] font-semibold cursor-pointer disabled:opacity-50 ${subSurface}`}
                            >
                              Empezar
                            </button>
                          )}
                          {canMove && !isDone && (
                            <FinishTaskButton title={task.title} busy={movingId === task.id} onFinish={() => void moveTask(task, "completada")} />
                          )}
                          {canMove && isDone && !isStep && (
                            <button
                              type="button"
                              onClick={() => void moveTask(task, "pendiente")}
                              disabled={movingId === task.id}
                              className={`px-2 py-1 text-[11px] font-semibold underline cursor-pointer disabled:opacity-50 ${muted}`}
                            >
                              Reabrir
                            </button>
                          )}

                          <button
                            type="button"
                            onClick={() => setAttachTaskId(attachTaskId === task.id ? null : task.id)}
                            title="Adjuntos: lo que se hizo"
                            aria-label={`Adjuntos de: ${task.title}`}
                            className={`p-1.5 rounded-lg hover:bg-[#8D996E]/15 cursor-pointer ${attachTaskId === task.id ? "text-[#8D996E]" : muted}`}
                          >
                            <Paperclip className="w-4 h-4" />
                          </button>

                          {isMine && (
                            <>
                              <button
                                type="button"
                                onClick={() => {
                                  setShowTaskForm(false);
                                  setEditingTaskId(task.id);
                                }}
                                title="Editar tarea"
                                aria-label={`Editar tarea: ${task.title}`}
                                className={`p-1.5 rounded-lg hover:bg-[#8D996E]/15 cursor-pointer ${muted}`}
                              >
                                <Pencil className="w-4 h-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteTask(task.id)}
                                title="Eliminar tarea"
                                aria-label={`Eliminar tarea: ${task.title}`}
                                className="p-1.5 rounded-lg text-red-400 hover:bg-red-500/12 cursor-pointer"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </>
                          )}
                        </div>
                        </div>
                        {attachTaskId === task.id && (
                          <div className="mt-3">
                            <Attachments
                              kind="task"
                              entityId={task.id}
                              isLight={isLight}
                              allowLinks
                              title="Lo que se hizo"
                              hint="Adjunta el resultado: enlace, foto, video, vector o PDF."
                            />
                            {canMove && !isDone && (
                              <div className={`mt-2 rounded-xl border px-3 py-2.5 flex flex-wrap items-center justify-between gap-2 ${subSurface}`}>
                                <p className={`text-xs ${muted}`}>
                                  Adjuntar no cierra la tarea. Cuando esté lista, termínala
                                  {isStep && !isLastStep ? ` y le toca a ${task.sequence_next_name || "la siguiente persona"}.` : "."}
                                </p>
                                <FinishTaskButton title={task.title} busy={movingId === task.id} onFinish={() => void moveTask(task, "completada")} />
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
        </>
      )}
    </div>
  );
}

interface TaskFormValues {
  title: string;
  description: string;
  area: TaskItem["area"];
  priority: TaskItem["priority"];
  assigneeId: string;
  dueDate: string;
}

/** Formulario de tarea: crear una nueva o editar una que asignaste. */
function TaskForm({
  heading,
  submitLabel,
  initial,
  team,
  saving,
  surface,
  subSurface,
  inputCls,
  onCancel,
  onSubmit,
}: {
  heading: string;
  submitLabel: string;
  initial: TaskFormValues;
  team: TeamMember[];
  saving: boolean;
  surface: string;
  subSurface: string;
  inputCls: string;
  onCancel: () => void;
  onSubmit: (values: TaskFormValues) => void | Promise<void>;
}) {
  const [v, setV] = useState<TaskFormValues>(initial);
  const set = <K extends keyof TaskFormValues>(k: K, value: TaskFormValues[K]) =>
    setV((prev) => ({ ...prev, [k]: value }));
  // Si la responsable ya no está en el equipo, se conserva como opción para no perderla al guardar.
  const assigneeMissing = Boolean(v.assigneeId) && !team.some((m) => m.id === v.assigneeId);

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        void onSubmit(v);
      }}
      className={`rounded-2xl border p-5 space-y-4 ${surface}`}
    >
      <p className="text-sm font-semibold">{heading}</p>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        <input
          type="text"
          required
          value={v.title}
          onChange={(e) => set("title", e.target.value)}
          placeholder="Ej. Preparar jacuzzi Chalet Susurros"
          aria-label="Título de la tarea"
          className={`px-3.5 py-2.5 rounded-xl border text-xs ${inputCls}`}
        />
        <select
          value={v.assigneeId}
          onChange={(e) => set("assigneeId", e.target.value)}
          aria-label="Responsable"
          className={`px-3.5 py-2.5 rounded-xl border text-xs ${inputCls}`}
        >
          <option value="">Todo el equipo (sin asignar)</option>
          {assigneeMissing && <option value={v.assigneeId}>Responsable actual</option>}
          {team.map((m) => (
            <option key={m.id} value={m.id}>
              {m.name} ({m.email})
            </option>
          ))}
        </select>
        <select
          value={v.area}
          onChange={(e) => set("area", e.target.value as TaskItem["area"])}
          aria-label="Área"
          className={`px-3.5 py-2.5 rounded-xl border text-xs ${inputCls}`}
        >
          {Object.entries(AREA_LABELS).map(([k, label]) => (
            <option key={k} value={k}>
              Área: {label}
            </option>
          ))}
        </select>
        <div className="grid grid-cols-2 gap-2">
          <select
            value={v.priority}
            onChange={(e) => set("priority", e.target.value as TaskItem["priority"])}
            aria-label="Prioridad"
            className={`px-3 py-2.5 rounded-xl border text-xs ${inputCls}`}
          >
            <option value="urgente">Urgente (avisa con ventana)</option>
            <option value="alta">Prioridad alta</option>
            <option value="media">Prioridad media</option>
            <option value="baja">Prioridad baja</option>
          </select>
          <input
            type="date"
            value={v.dueDate}
            onChange={(e) => set("dueDate", e.target.value)}
            aria-label="Fecha límite"
            className={`px-3 py-2.5 rounded-xl border text-xs ${inputCls}`}
          />
        </div>
      </div>
      <textarea
        rows={2}
        value={v.description}
        onChange={(e) => set("description", e.target.value)}
        placeholder="Detalles o instrucciones adicionales (opcional)"
        aria-label="Detalles"
        className={`w-full px-3.5 py-2.5 rounded-xl border text-xs ${inputCls}`}
      />
      <div className="flex justify-end gap-2">
        <button
          type="button"
          onClick={onCancel}
          className={`px-4 py-2 rounded-xl border text-xs cursor-pointer ${subSurface}`}
        >
          Cancelar
        </button>
        <button
          type="submit"
          disabled={saving}
          className="px-4 py-2 rounded-xl bg-[#8D996E] text-[#151D14] text-xs font-semibold cursor-pointer disabled:opacity-50"
        >
          {saving ? "Guardando..." : submitLabel}
        </button>
      </div>
    </form>
  );
}
