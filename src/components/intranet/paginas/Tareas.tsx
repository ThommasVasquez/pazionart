"use client";

import { createContext, useContext, useEffect, useMemo, useRef, useState, type DragEvent, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { CheckCircle2, CheckSquare, Columns3, List, Loader2, MoreHorizontal, Paperclip, Play, Plus, RotateCcw, Trash2, Workflow, X } from "lucide-react";
import { AREA_LABELS, formatShortDate, getTodayBogota, intranetFetch, type TaskItem, type TaskRelay, type TeamMember, type PazionartUser } from "@/lib/intranet";
import Attachments from "../Attachments";
import Bold from "../Bold";
import SequencesManager from "../SequencesManager";
import { doneMessage, useLiveRefresh } from "../taskFinish";
import Menu from "./Menu";
import s from "./paginas.module.css";

/** Quién mira y si puede ver tareas: lo usan la página «Tareas» y el bloque /tareas de cualquier página. */
export interface DatosTareas { user: PazionartUser; team: TeamMember[]; isLight: boolean; permitido: boolean }
export const TareasCtx = createContext<DatosTareas | null>(null);

type Estado = TaskItem["status"];
type Vista = "tablero" | "lista" | "secuencias";
const ESTADOS: [Estado, string, string][] = [["pendiente", "Pendiente", s.tonoA], ["en_progreso", "En progreso", s.tonoB], ["completada", "Completada", s.tonoC]];
const PRIORIDADES: [TaskItem["priority"], string][] = [["urgente", "Urgente (avisa con ventana)"], ["alta", "Prioridad alta"], ["media", "Prioridad media"], ["baja", "Prioridad baja"]];
const PESO = { urgente: 0, alta: 1, media: 2, baja: 3 };
const VISTA = "intranet_tareas_vista", CORTE = 12;

const esPaso = (t: TaskItem) => Boolean(t.sequence_id);

export default function Tareas({ area = "", onArea, bloque = false }: { area?: string; onArea?: (a: string) => void; bloque?: boolean }) {
  const ctx = useContext(TareasCtx)!;
  const { user, team, isLight } = ctx;
  const gestiona = Boolean(user.canManageOperations);
  const [tasks, setTasks] = useState<TaskItem[] | null>(null);
  const [error, setError] = useState("");
  const [aviso, setAviso] = useState("");
  const [vista, setVista] = useState<Vista>(() => {
    try { const v = localStorage.getItem(VISTA); if (v === "tablero" || v === "lista") return v; } catch { /* sin almacenamiento, la de siempre */ }
    return innerWidth < 700 ? "lista" : "tablero";
  });
  const [mias, setMias] = useState(false);
  const [areaLocal, setAreaLocal] = useState(area);
  const [todas, setTodas] = useState(false);
  const [abierta, setAbierta] = useState<string | null>(null);
  const [encima, setEncima] = useState<Estado | null>(null);
  const [nueva, setNueva] = useState("");
  const [ocupada, setOcupada] = useState("");
  const filtro = onArea ? area : areaLocal;

  const cargar = async () => setTasks((await intranetFetch<{ tasks: TaskItem[] }>("/api/operations")).tasks || []);
  const permitido = ctx.permitido;
  useEffect(() => {
    if (!permitido) return;
    let vivo = true;
    intranetFetch<{ tasks: TaskItem[] }>("/api/operations").then((d) => vivo && setTasks(d.tasks || []), (e) => { if (vivo) { setError((e as Error).message); setTasks([]); } });
    return () => { vivo = false; };
  }, [permitido]);
  useLiveRefresh(async () => { if (permitido) await cargar(); });

  const intentar = async (id: string, f: () => Promise<void>) => {
    setOcupada(id); setError("");
    try { await f(); } catch (e) { setError((e as Error).message); }
    try { await cargar(); } catch { /* la próxima consulta la trae */ }
    setOcupada("");
  };
  const puedeMover = (t: TaskItem) => t.created_by === user.id || gestiona || !t.assignee_id || t.assignee_id === user.id;
  const mover = (t: TaskItem, status: Estado) => {
    if (t.status === status || !puedeMover(t)) return;
    // Un paso terminado ya le pasó el turno al siguiente: no se devuelve.
    if (esPaso(t) && t.status === "completada") return setError("Este paso ya terminó y la secuencia siguió con el siguiente.");
    setAviso("");
    setTasks((l) => l && l.map((x) => (x.id === t.id ? { ...x, status } : x)));
    void intentar(t.id, async () => {
      const r = await intranetFetch<{ relay?: TaskRelay | null }>("/api/tasks/" + t.id, { method: "PATCH", body: JSON.stringify({ status }) });
      if (status === "completada") setAviso(doneMessage(t.title, r.relay, t.created_by === user.id ? null : t.created_by_name));
    });
  };
  const editar = (t: TaskItem, cambio: Record<string, string | null>) => intentar(t.id, async () => { await intranetFetch("/api/tasks/" + t.id, { method: "PATCH", body: JSON.stringify(cambio) }); });
  const crear = () => {
    const title = nueva.trim();
    if (!title || ocupada) return;
    void intentar("nueva", async () => {
      const r = await intranetFetch<{ id: string }>("/api/tasks", { method: "POST", body: JSON.stringify({ title, area: filtro || "general", priority: "media", assigneeId: null, dueDate: getTodayBogota() }) });
      setNueva("");
      setAbierta(r.id);
    });
  };

  const hoy = getTodayBogota();
  const visibles = useMemo(() => (tasks || [])
    .filter((t) => (!filtro || t.area === filtro) && (!mias || t.assignee_id === user.id))
    .sort((a, b) => a.status === "completada" && b.status === "completada" ? b.updated_at.localeCompare(a.updated_at) : (a.due_date || "9999").localeCompare(b.due_date || "9999") || PESO[a.priority] - PESO[b.priority]), [tasks, filtro, mias, user.id]);
  const detalle = (tasks || []).find((t) => t.id === abierta) || null;

  if (!permitido) return <p className={s.aviso}>No tienes acceso a las tareas.</p>;

  const elegirVista = (v: Vista) => { setVista(v); setError(""); setAviso(""); if (v !== "secuencias") try { localStorage.setItem(VISTA, v); } catch { /* no se recuerda */ } };

  const boton = (t: TaskItem) => !puedeMover(t) || t.status === "completada" ? null : t.status === "pendiente"
    ? <button type="button" className={s.accion} disabled={ocupada === t.id} aria-label={`Empezar: ${t.title}`} onClick={() => mover(t, "en_progreso")}><Play /> Empezar</button>
    : <button type="button" className={s.accion} disabled={ocupada === t.id} aria-label={`Terminar: ${t.title}`} onClick={() => mover(t, "completada")}><CheckCircle2 /> Terminar</button>;
  /** Deshace un clic de más: lo empezado vuelve a pendiente y lo terminado se reabre (un paso terminado no: ya siguió el otro). */
  const regresar = (t: TaskItem) => !puedeMover(t) || t.status === "pendiente" || (esPaso(t) && t.status === "completada") ? null
    : <button type="button" className={`${s.accion} ${s.regresar}`} disabled={ocupada === t.id} aria-label={t.status === "completada" ? `Reabrir: ${t.title}` : `A pendiente: ${t.title}`} onClick={() => mover(t, "pendiente")}><RotateCcw /> {t.status === "completada" ? "Reabrir" : "A pendiente"}</button>;
  const datos = (t: TaskItem) => (
    <span className={s.datos}>
      {t.priority === "urgente" && t.status !== "completada" && <b className={s.urgente}>Urgente</b>}
      <span>{t.assignee_name || "Todo el equipo"}</span>
      {t.due_date && <span className={t.status !== "completada" && t.due_date < hoy ? s.vencida : undefined}>{t.due_date === hoy ? "Hoy" : formatShortDate(t.due_date)}</span>}
      {!filtro && <span>{AREA_LABELS[t.area] || t.area}</span>}
      {esPaso(t) && <span className={s.junto}><Workflow /> <span>paso {(t.seq_step ?? 0) + 1} de {t.sequence_total}</span></span>}
    </span>
  );
  const agregar = gestiona && (
    <form className={s.rapida} onSubmit={(e) => { e.preventDefault(); crear(); }}>
      <Plus aria-hidden="true" />
      <input value={nueva} maxLength={140} placeholder="Nueva tarea" aria-label="Nueva tarea" onChange={(e) => setNueva(e.target.value)} />
      {nueva.trim() && <button type="submit" disabled={Boolean(ocupada)}>Crear</button>}
    </form>
  );
  const soltar = (e: DragEvent, estado: Estado) => {
    setEncima(null);
    const t = (tasks || []).find((x) => x.id === e.dataTransfer.getData("text/tarea"));
    if (!t) return;
    e.preventDefault();
    e.stopPropagation();
    mover(t, estado);
  };
  const masHechas = (n: number) => !todas && n > CORTE && <button type="button" className={s.mas} onClick={() => setTodas(true)}>Ver todas ({n})</button>;

  const fila = (t: TaskItem) => (
    <li key={t.id} data-hecha={t.status === "completada" || undefined}>
      <input
        type="checkbox" className={s.casilla} checked={t.status === "completada"} disabled={!puedeMover(t) || ocupada === t.id || (esPaso(t) && t.status === "completada")}
        aria-label={t.status === "completada" ? `Reabrir: ${t.title}` : `Terminar: ${t.title}`} onChange={(e) => mover(t, e.target.checked ? "completada" : "pendiente")}
      />
      <button type="button" className={s.tareaFila} onClick={() => setAbierta(t.id)}><span className={s.nombre}><Bold text={t.title} /></span>{datos(t)}</button>
      {t.status === "en_progreso" ? <>{regresar(t)}<span className={`${s.sello} ${s.tonoB}`}>En progreso</span></> : t.status === "pendiente" && boton(t)}
    </li>
  );
  const grupos = (): [string, TaskItem[]][] => {
    const a = visibles.filter((t) => t.status !== "completada"), h = visibles.filter((t) => t.status === "completada");
    return [["Atrasadas", a.filter((t) => t.due_date && t.due_date < hoy)], ["Hoy", a.filter((t) => t.due_date === hoy)], ["Próximas", a.filter((t) => t.due_date && t.due_date > hoy)], ["Sin fecha", a.filter((t) => !t.due_date)], ["Completadas", h]];
  };

  return (
    <div className={bloque ? s.tablaBloque : s.tareas}>
      <div className={s.barra}>
        <div className={s.tablaBarra} role="group" aria-label="Cómo verla">
          <button type="button" aria-pressed={vista === "tablero"} onClick={() => elegirVista("tablero")}><Columns3 /> Tablero</button>
          <button type="button" aria-pressed={vista === "lista"} onClick={() => elegirVista("lista")}><List /> Lista</button>
          {!bloque && <button type="button" aria-pressed={vista === "secuencias"} onClick={() => elegirVista("secuencias")}><Workflow /> Secuencias</button>}
        </div>
        {vista !== "secuencias" && (
          <div className={s.tablaBarra}>
            {gestiona && <button type="button" aria-pressed={mias} onClick={() => setMias((v) => !v)}>Solo las mías</button>}
            <select value={filtro} aria-label="Área" className={s.filtro} onChange={(e) => (onArea || setAreaLocal)(e.target.value)}>
              <option value="">Todas las áreas</option>
              {Object.entries(AREA_LABELS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
            </select>
          </div>
        )}
      </div>

      {error && <div className={s.error} role="alert"><span>{error}</span><button type="button" aria-label="Cerrar" onClick={() => setError("")}><X /></button></div>}
      {aviso && <div className={s.hecho} role="status"><CheckCircle2 /><span>{aviso}</span><button type="button" aria-label="Cerrar" onClick={() => setAviso("")}><X /></button></div>}

      {vista === "secuencias" && !bloque ? <div className={s.ajeno}><SequencesManager user={user} team={team} isLight={isLight} /></div> : !tasks ? <p className={s.aviso}><Loader2 className={s.gira} /> Cargando…</p> : vista === "tablero" ? (
        <div className={s.tablero}>
          {ESTADOS.map(([estado, nombre, tono]) => {
            const suyas = visibles.filter((t) => t.status === estado), ver = estado === "completada" && !todas ? suyas.slice(0, CORTE) : suyas;
            return (
              <div key={estado} className={`${s.columna} ${encima === estado ? s.encima : ""}`} onDragOver={(e) => { if (![...e.dataTransfer.types].includes("text/tarea")) return; e.preventDefault(); setEncima(estado); }} onDragLeave={() => setEncima(null)} onDrop={(e) => soltar(e, estado)}>
                <h4 className={tono}>{nombre} <small>{suyas.length}</small></h4>
                {ver.map((t) => (
                  <div key={t.id} className={s.tarjeta} data-hecha={estado === "completada" || undefined} draggable={puedeMover(t)} onDragStart={(e) => { e.stopPropagation(); e.dataTransfer.effectAllowed = "move"; e.dataTransfer.setData("text/tarea", t.id); }}>
                    <button type="button" className={s.abreTarea} onClick={() => setAbierta(t.id)}><span className={s.nombre}><Bold text={t.title} /></span>{datos(t)}</button>
                    {boton(t)}{regresar(t)}
                  </div>
                ))}
                {estado === "completada" && masHechas(suyas.length)}
                {estado === "pendiente" && agregar}
              </div>
            );
          })}
        </div>
      ) : (
        <div className={s.lista}>
          {agregar}
          {!visibles.length && <p className={s.aviso}>No hay tareas registradas todavía.</p>}
          {grupos().map(([nombre, l]) => l.length > 0 && <section key={nombre}><h4>{nombre} <small>{l.length}</small></h4><ul>{(nombre === "Completadas" && !todas ? l.slice(0, CORTE) : l).map(fila)}</ul>{nombre === "Completadas" && masHechas(l.length)}</section>)}
        </div>
      )}

      {detalle && (
        <Detalle key={detalle.id} t={detalle} {...ctx} mio={detalle.created_by === user.id} mueve={puedeMover(detalle)} ocupada={ocupada === detalle.id} error={error} onCerrar={() => setAbierta(null)} onEditar={(c) => void editar(detalle, c)} onMover={(e) => mover(detalle, e)}
          onBorrar={() => { setAbierta(null); void intentar(detalle.id, async () => { await intranetFetch("/api/tasks/" + detalle.id, { method: "DELETE" }); }); }} />
      )}
    </div>
  );
}

/** La tarea abierta a un lado, como una página: propiedades, detalles y lo que se hizo. */
function Detalle({ t, team, isLight, mio, mueve, ocupada, error, onCerrar, onEditar, onMover, onBorrar }: DatosTareas & {
  t: TaskItem; mio: boolean; mueve: boolean; ocupada: boolean; error: string; onCerrar: () => void; onEditar: (c: Record<string, string | null>) => void; onMover: (e: Estado) => void; onBorrar: () => void;
}) {
  const [titulo, setTitulo] = useState(t.title);
  const [texto, setTexto] = useState(t.description || "");
  const caja = useRef<HTMLDivElement>(null), area = useRef<HTMLTextAreaElement>(null);
  const cerrar = useRef(() => {});
  const guardar = () => {
    if (!mio) return;
    const c: Record<string, string> = {};
    if (titulo.trim() && titulo.trim() !== t.title) c.title = titulo.trim();
    if (texto.trim() !== (t.description || "").trim()) c.description = texto.trim();
    if (Object.keys(c).length) onEditar(c);
  };
  useEffect(() => { cerrar.current = () => { guardar(); onCerrar(); }; });
  useEffect(() => {
    const antes = document.activeElement as HTMLElement | null;
    caja.current?.focus();
    const tecla = (e: KeyboardEvent) => { if (e.key === "Escape" && !document.querySelector("[role=dialog][data-menu]")) cerrar.current(); };
    const fuera = (e: PointerEvent) => { const x = e.target as Element; if (!caja.current?.contains(x) && !x.closest?.("[data-menu]")) cerrar.current(); };
    document.addEventListener("keydown", tecla);
    document.addEventListener("pointerdown", fuera);
    return () => { document.removeEventListener("keydown", tecla); document.removeEventListener("pointerdown", fuera); antes?.focus?.(); };
  }, []);
  useEffect(() => { const a = area.current; if (a) { a.style.height = "0"; a.style.height = a.scrollHeight + "px"; } }, [titulo]);

  const hecha = t.status === "completada", falta = t.assignee_id && !team.some((m) => m.id === t.assignee_id);
  const dato = (nombre: string, valor: ReactNode) => <label className={s.propiedad}><span>{nombre}</span>{valor}</label>;
  return createPortal(
    <div ref={caja} tabIndex={-1} role="dialog" aria-label="Tarea" className={`${s.raiz} ${s.detalle}`} data-paginas data-modo={isLight ? "claro" : "oscuro"}>
      <div className={s.fila}>
        <button type="button" className={s.borde} aria-label="Cerrar" onClick={() => cerrar.current()}><X /></button>
        {ocupada && <span className={s.estado} role="status">Guardando…</span>}
        <span className={s.empuja} />
        {mueve && !hecha && <button type="button" className={s.principal} onClick={() => onMover(t.status === "pendiente" ? "en_progreso" : "completada")}>{t.status === "pendiente" ? <><Play /> Empezar</> : <><CheckCircle2 /> Terminar</>}</button>}
        {mueve && t.status === "en_progreso" && <button type="button" className={s.borde} disabled={ocupada} onClick={() => onMover("pendiente")}><RotateCcw /> A pendiente</button>}
        {mueve && hecha && !esPaso(t) && <button type="button" className={s.borde} disabled={ocupada} onClick={() => onMover("pendiente")}><RotateCcw /> Reabrir</button>}
        {mio && <Menu etiqueta="Más opciones" icono={<MoreHorizontal />} clase={s.borde}>{(c) => <><p>Se borra para siempre.</p><button type="button" className={s.peligro} onClick={() => { c(); onBorrar(); }}><Trash2 /> Eliminar tarea</button></>}</Menu>}
      </div>
      {error && <p className={s.error} role="alert">{error}</p>}
      {mio ? <textarea ref={area} rows={1} className={s.tituloTarea} value={titulo} maxLength={140} aria-label="Título de la tarea" onChange={(e) => setTitulo(e.target.value.replace(/\n/g, " "))} onBlur={guardar} onKeyDown={(e) => { if (e.key === "Enter" && !e.nativeEvent.isComposing) { e.preventDefault(); e.currentTarget.blur(); } }} /> : <h2 className={s.tituloTarea}><Bold text={t.title} /></h2>}
      <div>
        {dato("Estado", <select value={t.status} disabled={!mueve || ocupada || (hecha && esPaso(t))} onChange={(e) => onMover(e.target.value as Estado)}>{ESTADOS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>)}
        {dato("Responsable", <select value={t.assignee_id || ""} disabled={!mio || ocupada} onChange={(e) => onEditar({ assigneeId: e.target.value || null })}><option value="">Todo el equipo</option>{falta && <option value={t.assignee_id!}>{t.assignee_name || "Responsable actual"}</option>}{team.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}</select>)}
        {dato("Fecha", <input type="date" defaultValue={t.due_date || ""} key={t.due_date} disabled={!mio} onBlur={(e) => { if (e.target.value !== (t.due_date || "")) onEditar({ dueDate: e.target.value || null }); }} />)}
        {dato("Prioridad", <select value={t.priority} disabled={!mio || ocupada} onChange={(e) => onEditar({ priority: e.target.value })}>{PRIORIDADES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>)}
        {dato("Área", <select value={t.area} disabled={!mio || ocupada} onChange={(e) => onEditar({ area: e.target.value })}>{Object.entries(AREA_LABELS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>)}
        {esPaso(t) && <p className={s.propiedad}><span>Secuencia</span><span>{t.sequence_name} · paso {(t.seq_step ?? 0) + 1} de {t.sequence_total}</span></p>}
        {t.created_by_name && !mio && <p className={s.propiedad}><span>La asignó</span><span>{t.created_by_name}</span></p>}
      </div>
      {mio ? <textarea rows={4} className={s.detalles} value={texto} maxLength={600} placeholder="Detalles o instrucciones" aria-label="Detalles" onChange={(e) => setTexto(e.target.value)} onBlur={guardar} /> : t.description && <p className={s.leeDetalles}><Bold text={t.description} /></p>}
      <div className={s.ajeno}><Attachments kind="task" entityId={t.id} isLight={isLight} allowLinks title="Lo que se hizo" hint="Adjunta el resultado: enlace, foto, video o documento." /></div>
      {mueve && !hecha && <p className={s.aviso}><Paperclip /> Adjuntar no cierra la tarea. Cuando esté lista, termínala.</p>}
    </div>,
    document.body,
  );
}

/** «Tareas» como página fija: reemplaza la antigua «Operación diaria». */
export function PaginaTareas() {
  return (
    <article>
      <div className={`${s.titular} ${s.sinMargen}`}><span className={s.emoji} aria-hidden="true"><CheckSquare /></span><h1 className={s.manuscrita}>Tareas</h1></div>
      <Tareas />
    </article>
  );
}
