"use client";

import { useEffect, useState } from "react";
import {
  CalendarClock,
  CheckCircle2,
  CheckSquare,
  Circle,
  Clock,
  Loader2,
  Megaphone,
  Pin,
  Plus,
  Trash2,
} from "lucide-react";
import {
  AREA_LABELS,
  formatDateTimeBogota,
  formatShortDate,
  getTodayBogota,
  intranetFetch,
  type AnnouncementItem,
  type PazionartUser,
  type ShiftItem,
  type TaskItem,
  type TeamMember,
} from "@/lib/intranet";

interface OperationsSectionProps {
  user: PazionartUser;
  team: TeamMember[];
  isLight: boolean;
}

type OpsSubTab = "tasks" | "shifts" | "announcements";

export default function OperationsSection({
  user,
  team,
  isLight,
}: OperationsSectionProps) {
  const [subTab, setSubTab] = useState<OpsSubTab>("tasks");
  const [tasks, setTasks] = useState<TaskItem[]>([]);
  const [shifts, setShifts] = useState<ShiftItem[]>([]);
  const [announcements, setAnnouncements] = useState<AnnouncementItem[]>([]);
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

  // Form Turnos
  const [showShiftForm, setShowShiftForm] = useState(false);
  const [shiftUserId, setShiftUserId] = useState("");
  const [shiftDate, setShiftDate] = useState(getTodayBogota());
  const [shiftStart, setShiftStart] = useState("08:00");
  const [shiftEnd, setShiftEnd] = useState("17:00");
  const [shiftArea, setShiftArea] = useState("chalets");
  const [shiftNotes, setShiftNotes] = useState("");

  // Form Anuncios
  const [showAnnForm, setShowAnnForm] = useState(false);
  const [annTitle, setAnnTitle] = useState("");
  const [annBody, setAnnBody] = useState("");
  const [annPriority, setAnnPriority] = useState<"normal" | "importante">("normal");
  const [annPinned, setAnnPinned] = useState(false);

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
        shifts: ShiftItem[];
        announcements: AnnouncementItem[];
      }>("/api/operations");
      setTasks(data.tasks || []);
      setShifts(data.shifts || []);
      setAnnouncements(data.announcements || []);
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
          shifts: ShiftItem[];
          announcements: AnnouncementItem[];
        }>("/api/operations");
        if (active) {
          setTasks(data.tasks || []);
          setShifts(data.shifts || []);
          setAnnouncements(data.announcements || []);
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

  const handleCreateShift = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      await intranetFetch("/api/shifts", {
        method: "POST",
        body: JSON.stringify({
          userId: shiftUserId || team[0]?.id,
          shiftDate,
          startTime: shiftStart,
          endTime: shiftEnd,
          area: shiftArea,
          notes: shiftNotes,
        }),
      });
      setShiftNotes("");
      setShowShiftForm(false);
      await fetchOperations();
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo guardar el turno.");
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteShift = async (id: string) => {
    try {
      await intranetFetch(`/api/shifts/${encodeURIComponent(id)}`, {
        method: "DELETE",
      });
      await fetchOperations();
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo eliminar el turno.");
    }
  };

  const handleCreateAnnouncement = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      await intranetFetch("/api/announcements", {
        method: "POST",
        body: JSON.stringify({
          title: annTitle,
          body: annBody,
          priority: annPriority,
          pinned: annPinned,
        }),
      });
      setAnnTitle("");
      setAnnBody("");
      setAnnPinned(false);
      setShowAnnForm(false);
      await fetchOperations();
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo publicar el anuncio.");
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteAnnouncement = async (id: string) => {
    try {
      await intranetFetch(`/api/announcements/${encodeURIComponent(id)}`, {
        method: "DELETE",
      });
      await fetchOperations();
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo eliminar el anuncio.");
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl sm:text-4xl">Operación diaria</h1>
          <p className={`text-sm mt-1 ${muted}`}>
            Tareas del equipo, turnos programados y avisos internos de Santa Elena.
          </p>
        </div>

        {/* Sub-pestañas */}
        <div
          className={`inline-flex p-1 rounded-xl border self-start ${surface}`}
        >
          {[
            { id: "tasks" as const, label: "Tareas", icon: CheckSquare, count: tasks.filter((t) => t.status !== "completada").length },
            { id: "shifts" as const, label: "Turnos", icon: CalendarClock, count: shifts.length },
            { id: "announcements" as const, label: "Anuncios", icon: Megaphone, count: announcements.length },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = subTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setSubTab(tab.id)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                  active
                    ? "bg-[#8D996E] text-[#151D14]"
                    : `${muted} hover:text-current`
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{tab.label}</span>
                <span className="opacity-75 text-[11px]">({tab.count})</span>
              </button>
            );
          })}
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
          {subTab === "tasks" && (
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
          )}

          {/* TURNOS */}
          {subTab === "shifts" && (
            <div className="space-y-4">
              {user.canManageOperations && (
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={() => {
                      if (!shiftUserId && team[0]) setShiftUserId(team[0].id);
                      setShowShiftForm(!showShiftForm);
                    }}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#A45D41] hover:bg-[#bd7356] text-[#F5F2ED] text-xs font-semibold cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                    {showShiftForm ? "Cerrar formulario" : "Programar turno"}
                  </button>
                </div>
              )}

              {showShiftForm && user.canManageOperations && (
                <form
                  onSubmit={handleCreateShift}
                  className={`rounded-2xl border p-5 space-y-4 ${surface}`}
                >
                  <p className="text-sm font-semibold">Nuevo turno del equipo</p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                    <select
                      required
                      value={shiftUserId}
                      onChange={(e) => setShiftUserId(e.target.value)}
                      className={`px-3.5 py-2.5 rounded-xl border text-xs ${inputCls}`}
                    >
                      {team.map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.name}
                        </option>
                      ))}
                    </select>
                    <input
                      type="date"
                      required
                      value={shiftDate}
                      onChange={(e) => setShiftDate(e.target.value)}
                      className={`px-3.5 py-2.5 rounded-xl border text-xs ${inputCls}`}
                    />
                    <select
                      value={shiftArea}
                      onChange={(e) => setShiftArea(e.target.value)}
                      className={`px-3.5 py-2.5 rounded-xl border text-xs ${inputCls}`}
                    >
                      {Object.entries(AREA_LABELS).map(([k, v]) => (
                        <option key={k} value={k}>
                          {v}
                        </option>
                      ))}
                    </select>
                    <input
                      type="time"
                      value={shiftStart}
                      onChange={(e) => setShiftStart(e.target.value)}
                      className={`px-3.5 py-2.5 rounded-xl border text-xs ${inputCls}`}
                    />
                    <input
                      type="time"
                      value={shiftEnd}
                      onChange={(e) => setShiftEnd(e.target.value)}
                      className={`px-3.5 py-2.5 rounded-xl border text-xs ${inputCls}`}
                    />
                    <input
                      type="text"
                      value={shiftNotes}
                      onChange={(e) => setShiftNotes(e.target.value)}
                      placeholder="Nota del turno (opcional)"
                      className={`px-3.5 py-2.5 rounded-xl border text-xs ${inputCls}`}
                    />
                  </div>
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setShowShiftForm(false)}
                      className={`px-4 py-2 rounded-xl border text-xs cursor-pointer ${subSurface}`}
                    >
                      Cancelar
                    </button>
                    <button
                      type="submit"
                      disabled={saving}
                      className="px-4 py-2 rounded-xl bg-[#8D996E] text-[#151D14] text-xs font-semibold cursor-pointer disabled:opacity-50"
                    >
                      {saving ? "Guardando..." : "Guardar turno"}
                    </button>
                  </div>
                </form>
              )}

              {shifts.length === 0 ? (
                <div className={`rounded-2xl border p-8 text-center text-xs ${surface} ${muted}`}>
                  No hay turnos programados aún.
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                  {shifts.map((s) => {
                    const isMine = s.user_id === user.id;
                    return (
                      <div
                        key={s.id}
                        className={`rounded-2xl border p-4 space-y-2 ${surface} ${
                          isMine ? "ring-1 ring-[#8D996E]/50" : ""
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <p className="text-sm font-semibold">
                              {s.user_name || "Integrante"}
                              {isMine && (
                                <span className="ml-2 text-[10px] px-2 py-0.5 rounded-full bg-[#8D996E]/20 text-[#8D996E]">
                                  Tu turno
                                </span>
                              )}
                            </p>
                            <p className={`text-xs mt-0.5 ${muted}`}>
                              {formatShortDate(s.shift_date)} · {s.start_time} –{" "}
                              {s.end_time}
                            </p>
                          </div>
                          {user.canManageOperations && (
                            <button
                              type="button"
                              onClick={() => handleDeleteShift(s.id)}
                              className="p-1.5 rounded-lg text-red-400 hover:bg-red-500/12 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                        <div className="flex items-center gap-2 pt-1">
                          <span className="text-[11px] px-2 py-0.5 rounded-md bg-[#A45D41]/15 text-[#A45D41] font-medium">
                            {AREA_LABELS[s.area] || s.area}
                          </span>
                          {s.notes && (
                            <span className={`text-xs truncate ${muted}`}>
                              {s.notes}
                            </span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* ANUNCIOS */}
          {subTab === "announcements" && (
            <div className="space-y-4">
              {user.canManageOperations && (
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={() => setShowAnnForm(!showAnnForm)}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#A45D41] hover:bg-[#bd7356] text-[#F5F2ED] text-xs font-semibold cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                    {showAnnForm ? "Cerrar formulario" : "Publicar anuncio"}
                  </button>
                </div>
              )}

              {showAnnForm && user.canManageOperations && (
                <form
                  onSubmit={handleCreateAnnouncement}
                  className={`rounded-2xl border p-5 space-y-4 ${surface}`}
                >
                  <p className="text-sm font-semibold">Nuevo anuncio interno</p>
                  <input
                    type="text"
                    required
                    value={annTitle}
                    onChange={(e) => setAnnTitle(e.target.value)}
                    placeholder="Título del anuncio"
                    className={`w-full px-3.5 py-2.5 rounded-xl border text-xs ${inputCls}`}
                  />
                  <textarea
                    rows={3}
                    required
                    value={annBody}
                    onChange={(e) => setAnnBody(e.target.value)}
                    placeholder="Escribe el comunicado para todo el equipo..."
                    className={`w-full px-3.5 py-2.5 rounded-xl border text-xs ${inputCls}`}
                  />
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-4">
                      <select
                        value={annPriority}
                        onChange={(e) =>
                          setAnnPriority(
                            e.target.value as "normal" | "importante"
                          )
                        }
                        className={`px-3 py-2 rounded-xl border text-xs ${inputCls}`}
                      >
                        <option value="normal">Prioridad normal</option>
                        <option value="importante">Importante</option>
                      </select>
                      <label className="inline-flex items-center gap-2 text-xs cursor-pointer">
                        <input
                          type="checkbox"
                          checked={annPinned}
                          onChange={(e) => setAnnPinned(e.target.checked)}
                          className="accent-[#8D996E]"
                        />
                        <span>Fijar arriba</span>
                      </label>
                    </div>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => setShowAnnForm(false)}
                        className={`px-4 py-2 rounded-xl border text-xs cursor-pointer ${subSurface}`}
                      >
                        Cancelar
                      </button>
                      <button
                        type="submit"
                        disabled={saving}
                        className="px-4 py-2 rounded-xl bg-[#8D996E] text-[#151D14] text-xs font-semibold cursor-pointer disabled:opacity-50"
                      >
                        {saving ? "Publicando..." : "Publicar"}
                      </button>
                    </div>
                  </div>
                </form>
              )}

              <div className="space-y-3">
                {announcements.map((ann) => (
                  <div
                    key={ann.id}
                    className={`rounded-2xl border p-5 space-y-2 ${surface}`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-2 flex-wrap">
                        <p className="text-sm font-semibold">{ann.title}</p>
                        {ann.pinned === 1 && (
                          <span className="inline-flex items-center gap-1 text-[11px] px-2 py-0.5 rounded-full bg-[#A45D41]/15 text-[#A45D41]">
                            <Pin className="w-3 h-3" /> Fijado
                          </span>
                        )}
                        {ann.priority === "importante" && (
                          <span className="text-[11px] px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-500">
                            Importante
                          </span>
                        )}
                      </div>
                      {user.canManageOperations && (
                        <button
                          type="button"
                          onClick={() => handleDeleteAnnouncement(ann.id)}
                          className="p-1.5 rounded-lg text-red-400 hover:bg-red-500/12 cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                    <p className={`text-xs leading-relaxed ${muted}`}>
                      {ann.body}
                    </p>
                    <p className={`text-[11px] pt-1 ${muted}`}>
                      Publicado por {ann.author_name} ·{" "}
                      {formatDateTimeBogota(ann.created_at)}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
