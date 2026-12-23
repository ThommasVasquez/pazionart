"use client";

import { useEffect, useState } from "react";
import {
  ArrowRight,
  CalendarClock,
  CheckCircle2,
  CheckSquare,
  Circle,
  Clock,
  Loader2,
  Plus,
  Trash2,
} from "lucide-react";
import {
  AREA_LABELS,
  formatShortDate,
  getTodayBogota,
  intranetFetch,
  type PazionartUser,
  type TaskItem,
  type TeamMember,
} from "@/lib/intranet";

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

  // Form Tareas
  const [showTaskForm, setShowTaskForm] = useState(false);
  const [taskTitle, setTaskTitle] = useState("");
  const [taskDesc, setTaskDesc] = useState("");
  const [taskArea, setTaskArea] = useState<TaskItem["area"]>("chalets");
  const [taskPriority, setTaskPriority] = useState<TaskItem["priority"]>("media");
  const [taskAssignee, setTaskAssignee] = useState("");
  const [taskDue, setTaskDue] = useState(getTodayBogota());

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

  const handleCreateTask = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      await intranetFetch("/api/tasks", {
        method: "POST",
        body: JSON.stringify({
          title: taskTitle,
          description: taskDesc,
          area: taskArea,
          priority: taskPriority,
          assigneeId: taskAssignee || null,
          dueDate: taskDue || null,
        }),
      });
      setTaskTitle("");
      setTaskDesc("");
      setShowTaskForm(false);
      await fetchOperations();
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo crear la tarea.");
    } finally {
      setSaving(false);
    }
  };

  const handleCycleTaskStatus = async (task: TaskItem) => {
    const nextStatus: TaskItem["status"] =
      task.status === "pendiente"
        ? "en_progreso"
        : task.status === "en_progreso"
        ? "completada"
        : "pendiente";
    try {
      await intranetFetch(`/api/tasks/${encodeURIComponent(task.id)}`, {
        method: "PATCH",
        body: JSON.stringify({ status: nextStatus }),
      });
      await fetchOperations();
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo actualizar.");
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
          className={`inline-flex p-1 rounded-xl border self-start ${surface}`}
        >
          <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#8D996E] text-[#151D14]">
            <CheckSquare className="w-3.5 h-3.5" />
            <span>Tareas</span>
            <span className="opacity-75 text-[11px]">
              ({tasks.filter((t) => t.status !== "completada").length})
            </span>
          </span>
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

      {loading ? (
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
                    onClick={() => setShowTaskForm(!showTaskForm)}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#A45D41] hover:bg-[#bd7356] text-[#F5F2ED] text-xs font-semibold cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                    {showTaskForm ? "Cerrar formulario" : "Nueva tarea"}
                  </button>
                </div>
              )}

              {showTaskForm && user.canManageOperations && (
                <form
                  onSubmit={handleCreateTask}
                  className={`rounded-2xl border p-5 space-y-4 ${surface}`}
                >
                  <p className="text-sm font-semibold">Crear tarea operativa</p>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <input
                      type="text"
                      required
                      value={taskTitle}
                      onChange={(e) => setTaskTitle(e.target.value)}
                      placeholder="Ej. Preparar jacuzzi Chalet Susurros"
                      className={`px-3.5 py-2.5 rounded-xl border text-xs ${inputCls}`}
                    />
                    <select
                      value={taskAssignee}
                      onChange={(e) => setTaskAssignee(e.target.value)}
                      className={`px-3.5 py-2.5 rounded-xl border text-xs ${inputCls}`}
                    >
                      <option value="">Todo el equipo (sin asignar)</option>
                      {team.map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.name} ({m.email})
                        </option>
                      ))}
                    </select>
                    <select
                      value={taskArea}
                      onChange={(e) =>
                        setTaskArea(e.target.value as TaskItem["area"])
                      }
                      className={`px-3.5 py-2.5 rounded-xl border text-xs ${inputCls}`}
                    >
                      {Object.entries(AREA_LABELS).map(([k, v]) => (
                        <option key={k} value={k}>
                          Área: {v}
                        </option>
                      ))}
                    </select>
                    <div className="grid grid-cols-2 gap-2">
                      <select
                        value={taskPriority}
                        onChange={(e) =>
                          setTaskPriority(e.target.value as TaskItem["priority"])
                        }
                        className={`px-3 py-2.5 rounded-xl border text-xs ${inputCls}`}
                      >
                        <option value="urgente">Urgente (avisa con ventana)</option>
                        <option value="alta">Prioridad alta</option>
                        <option value="media">Prioridad media</option>
                        <option value="baja">Prioridad baja</option>
                      </select>
                      <input
                        type="date"
                        value={taskDue}
                        onChange={(e) => setTaskDue(e.target.value)}
                        className={`px-3 py-2.5 rounded-xl border text-xs ${inputCls}`}
                      />
                    </div>
                  </div>
                  <textarea
                    rows={2}
                    value={taskDesc}
                    onChange={(e) => setTaskDesc(e.target.value)}
                    placeholder="Detalles o instrucciones adicionales (opcional)"
                    className={`w-full px-3.5 py-2.5 rounded-xl border text-xs ${inputCls}`}
                  />
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setShowTaskForm(false)}
                      className={`px-4 py-2 rounded-xl border text-xs cursor-pointer ${subSurface}`}
                    >
                      Cancelar
                    </button>
                    <button
                      type="submit"
                      disabled={saving}
                      className="px-4 py-2 rounded-xl bg-[#8D996E] text-[#151D14] text-xs font-semibold cursor-pointer disabled:opacity-50"
                    >
                      {saving ? "Guardando..." : "Guardar tarea"}
                    </button>
                  </div>
                </form>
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
                    return (
                      <div
                        key={task.id}
                        className={`rounded-2xl border p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${surface} ${
                          isDone ? "opacity-65" : ""
                        }`}
                      >
                        <div className="flex items-start gap-3 min-w-0">
                          <button
                            type="button"
                            onClick={() => handleCycleTaskStatus(task)}
                            title="Cambiar estado de la tarea"
                            className="mt-0.5 cursor-pointer shrink-0"
                          >
                            {isDone ? (
                              <CheckCircle2 className="w-5 h-5 text-emerald-500" />
                            ) : isProgress ? (
                              <Clock className="w-5 h-5 text-amber-500" />
                            ) : (
                              <Circle className={`w-5 h-5 ${muted}`} />
                            )}
                          </button>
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
                              {task.title}
                            </p>
                            {task.description && (
                              <p className={`text-xs mt-1 ${muted}`}>
                                {task.description}
                              </p>
                            )}
                            <div className={`flex flex-wrap items-center gap-2 mt-2 text-[11px] ${muted}`}>
                              <span className="px-2 py-0.5 rounded-md bg-[#8D996E]/12 text-[#8D996E] font-medium">
                                {AREA_LABELS[task.area] || task.area}
                              </span>
                              <span>
                                Responsable: {task.assignee_name || "Equipo general"}
                              </span>
                              {task.due_date && (
                                <span>· Fecha: {formatShortDate(task.due_date)}</span>
                              )}
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 self-end sm:self-center shrink-0">
                          <button
                            type="button"
                            onClick={() => handleCycleTaskStatus(task)}
                            className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold cursor-pointer ${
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
                          </button>

                          {user.canManageOperations && (
                            <button
                              type="button"
                              onClick={() => handleDeleteTask(task.id)}
                              title="Eliminar tarea"
                              className="p-1.5 rounded-lg text-red-400 hover:bg-red-500/12 cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </div>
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
