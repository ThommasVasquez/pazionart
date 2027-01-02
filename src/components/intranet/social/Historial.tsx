"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { ArrowRight, CheckCircle2, ChevronDown, ChevronUp, History, Loader2, MessageSquareWarning, Pencil, Plus, RotateCcw, Trash2, Undo2 } from "lucide-react";
import { usePreferences } from "@/context/PreferencesContext";
import { CONTENT_FORMAT_LABELS, CONTENT_STATUS_LABELS, intranetFetch } from "@/lib/intranet";
import { irALugar, pedirPieza } from "./abrirPieza";
import p from "../paginas/paginas.module.css";
import s from "./historial.module.css";

interface Archivo { id: string; titulo: string; cerrado?: boolean }
interface Cambio { campo: string; antes?: string; despues?: string; puso?: Archivo[]; quito?: Archivo[] }
interface Foto { titulo: string; texto: string; fecha: string; redes: string; formato: string; responsable: string; archivos: Archivo[] }
interface Movimiento {
  id: string; piece_id: string; piece_title: string; kind: string; actor_name: string; target_name: string; detail: string; created_at: string;
  changes: Cambio[]; snapshot: Foto | null; recovered: boolean; exists: boolean; hidden?: boolean; /** Foto o video de la notita. */ archivo?: string | null;
}
interface Respuesta { items: Movimiento[]; next: string | null; people?: { id: string; name: string }[] }

const HECHOS: Record<string, [string, typeof Plus]> = {
  creo: ["Creó la pieza", Plus], edito: ["Editó la pieza", Pencil], estado: ["Cambió el estado", ArrowRight], aprobo: ["Aprobó la pieza", CheckCircle2],
  devuelta: ["Cambió algo ya aprobado y la pieza volvió a revisión", Undo2], pidio: ["Pidió un cambio", MessageSquareWarning], cambio_solicitud: ["Editó el cambio pedido", Pencil],
  corrigio: ["Marcó corregido", CheckCircle2], reabrio: ["Volvió a abrir el cambio pedido", RotateCcw], quito_solicitud: ["Quitó el cambio pedido", Trash2], elimino: ["Eliminó la pieza", Trash2],
};
const CAMPOS: Record<string, string> = { titulo: "Título", texto: "Texto", fecha: "Fecha", redes: "Redes", formato: "Formato", enlace: "Enlace", estado: "Estado", responsable: "Responsable", archivos: "Archivos", solicitud: "Cambio pedido", dibujo: "Dibujo", corregida: "Corregida por" };
const REDES: Record<string, string> = { instagram: "Instagram", tiktok: "TikTok", facebook: "Facebook", whatsapp: "WhatsApp", airbnb: "Airbnb", booking: "Booking" };
const FILTROS: [string, string][] = [["", "Todos los movimientos"], ["solicitudes", "Cambios pedidos"], ["aprobaciones", "Aprobaciones"], ["estados", "Cambios de estado"], ["ediciones", "Ediciones"], ["piezas", "Creadas y eliminadas"]];

/** En qué parte de la pieza se ve lo que pasó. */
const SOLICITUDES = ["pidio", "cambio_solicitud", "corrigio", "reabrio", "quito_solicitud"];
function lugarDe(m: Movimiento) {
  if (m.kind === "creo") return "titulo";
  if (SOLICITUDES.includes(m.kind)) return m.archivo || m.hidden ? "archivos" : "solicitud";
  return ["estado", "aprobo"].includes(m.kind) ? "estado" : m.changes.find((c) => c.campo !== "estado")?.campo || "estado";
}

/** Lista de movimientos, de a 50. `ruta` ya trae los filtros; al cambiar, o al cambiar `version`, se vuelve a pedir. */
function useMovimientos(ruta: string, version: string) {
  const [datos, setDatos] = useState<(Respuesta & { ruta: string }) | null>(null);
  const [error, setError] = useState("");
  const [trae, setTrae] = useState(false);
  const turno = useRef(0);
  useEffect(() => {
    const n = ++turno.current;
    intranetFetch<Respuesta>(ruta).then((r) => { if (n === turno.current) { setDatos({ ...r, ruta }); setError(""); } }, (e) => { if (n === turno.current) setError((e as Error).message); });
  }, [ruta, version]);
  const mas = async () => {
    if (!datos?.next) return;
    const n = turno.current;
    setTrae(true);
    try {
      const r = await intranetFetch<Respuesta>(ruta + (ruta.includes("?") ? "&" : "?") + "sigue=" + encodeURIComponent(datos.next));
      if (n === turno.current) setDatos((d) => d && { ...d, items: [...d.items, ...r.items], next: r.next });
    } catch (e) { setError((e as Error).message); }
    setTrae(false);
  };
  return { datos, error, mas, trae, cargando: !error && datos?.ruta !== ruta };
}

function Linea({ items, conPieza }: { items: Movimiento[]; conPieza: boolean }) {
  const { lang } = usePreferences();
  const region = lang === "en" ? "en-US" : "es-CO";
  const momento = (v: string) => new Date(v).toLocaleString(region, { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit", timeZone: "America/Bogota" });
  // La fecha de la pieza ya está en hora de Colombia.
  const fecha = (v: string) => new Intl.DateTimeFormat(region, { weekday: "short", day: "numeric", month: "short", year: "numeric", ...(v[10] ? { hour: "numeric", minute: "2-digit" } : {}), timeZone: "UTC" }).format(new Date(v.slice(0, 10) + "T" + (v.slice(11, 16) || "12:00") + ":00Z"));
  const valor = (campo: string, v = ""): ReactNode => {
    if (campo === "redes" && !v) return <span>Actividad, sin redes</span>;
    if (!v) return <em>Vacío</em>;
    if (campo === "estado") return <span>{CONTENT_STATUS_LABELS[v] || v}</span>;
    if (campo === "formato") return <span>{CONTENT_FORMAT_LABELS[v] || v}</span>;
    return <span translate="no">{campo === "fecha" ? fecha(v) : campo === "redes" ? v.split(",").map((r) => REDES[r] || r).join(", ") : v}</span>;
  };
  const nombres = (l: Archivo[]) => l.map((a, i) => <span key={a.id}>{i > 0 && ", "}{a.cerrado ? <em>archivo de una carpeta con contraseña</em> : a.titulo ? <span translate="no">{a.titulo}</span> : <em>archivo que ya no está</em>}</span>);
  const cambio = (c: Cambio, creo: boolean) => {
    if (c.campo === "dibujo") return <dd>Cambió el dibujo</dd>;
    if (c.campo === "archivos") return <dd>{c.puso?.length ? <span><b>Agregó:</b> {nombres(c.puso)}</span> : null}{c.quito?.length ? <span><b>Quitó:</b> {nombres(c.quito)}</span> : null}{!c.puso?.length && !c.quito?.length && <span>Cambió el orden</span>}</dd>;
    if (creo || c.campo === "corregida") return <dd>{valor(c.campo, c.despues)}</dd>;
    if (["texto", "solicitud"].includes(c.campo)) return <dd className={s.textos}><span><small>Antes</small><del>{valor(c.campo, c.antes)}</del></span><span><small>Después</small><ins>{valor(c.campo, c.despues)}</ins></span></dd>;
    return <dd className={s.paso}><del>{valor(c.campo, c.antes)}</del><ArrowRight aria-label="pasó a" /><ins>{valor(c.campo, c.despues)}</ins></dd>;
  };
  return (
    <ol className={s.linea}>
      {items.map((m) => {
        const [hecho, Icono] = HECHOS[m.kind] || ["Cambio", Pencil];
        const ir = () => { if (conPieza) pedirPieza(m.piece_id); irALugar(lugarDe(m), m.archivo); };
        return (
          <li key={m.id} data-tipo={m.kind}>
            <i><Icono aria-hidden="true" /></i>
            <div>
              {conPieza && (m.exists ? <button type="button" className={`${s.cual} ${s.ir}`} translate="no" onClick={ir}>{m.piece_title}</button> : <span className={s.cual}><span translate="no">{m.piece_title}</span> <small>Eliminada</small></span>)}
              <p>{m.actor_name ? <b translate="no">{m.actor_name}</b> : <b>Alguien que ya no está</b>} · {conPieza ? <span>{hecho}</span> : <button type="button" className={s.ir} onClick={ir}>{hecho}</button>}</p>
              <p className={s.cuando}><time dateTime={m.created_at} translate="no">{momento(m.created_at)}</time>{m.target_name && <span>{m.kind === "pidio" || m.kind === "cambio_solicitud" ? <span>Para</span> : <span>Lo pidió</span>} <span translate="no">{m.target_name}</span></span>}{m.recovered && <span>Anterior al historial</span>}</p>
              {m.hidden ? <p className={s.nota}>Es sobre un archivo de una carpeta con contraseña.</p> : m.detail ? <p className={s.nota} translate="no">{m.detail}</p> : ["pidio", "corrigio", "reabrio", "quito_solicitud"].includes(m.kind) && <p className={s.nota}>Un dibujo sobre la foto o el video</p>}
              {m.changes.length > 0 && <dl>{m.changes.map((c) => <div key={c.campo}><dt>{CAMPOS[c.campo] || c.campo}</dt>{cambio(c, m.kind === "creo")}</div>)}</dl>}
              {m.snapshot && (
                <details>
                  <summary>{m.kind === "aprobo" ? "Ver lo que se aprobó" : "Ver cómo estaba"}</summary>
                  <dl>{(["titulo", "fecha", "redes", "formato", "responsable", "texto"] as const).map((k) => <div key={k}><dt>{CAMPOS[k]}</dt><dd className={s.entero}>{valor(k, m.snapshot![k])}</dd></div>)}<div><dt>Archivos</dt><dd>{m.snapshot.archivos.length ? <span>{nombres(m.snapshot.archivos)}</span> : <em>Vacío</em>}</dd></div></dl>
                </details>
              )}
            </div>
          </li>
        );
      })}
    </ol>
  );
}

function Cuerpo({ ruta, version, conPieza }: { ruta: string; version: string; conPieza: boolean }) {
  const { datos, error, mas, trae, cargando } = useMovimientos(ruta, version);
  return (
    <div className={s.cuerpo} aria-busy={cargando}>
      {error && <p className={p.error} role="alert">{error}</p>}
      {cargando ? <Loader2 className={p.gira} aria-label="Cargando" /> : datos && <>
        {datos.items.length ? <Linea items={datos.items} conPieza={conPieza} /> : <p className={s.vacio}>No hay movimientos.</p>}
        {datos.next && <button type="button" className={p.borde} disabled={trae} onClick={() => void mas()}>{trae && <Loader2 className={p.gira} />} Ver más</button>}
      </>}
    </div>
  );
}

/** Dentro de la pieza: se abre a pedido y se actualiza con cada cambio (`version`). */
export function HistorialPieza({ id, version }: { id: string; version: string }) {
  const [abierto, setAbierto] = useState(false);
  return (
    <section className={s.pieza}>
      <button type="button" aria-expanded={abierto} onClick={() => setAbierto((v) => !v)}><History /> <span>Historial</span> {abierto ? <ChevronUp /> : <ChevronDown />}</button>
      {abierto && <Cuerpo ruta={`/api/social/${id}/historial`} version={version} conPieza={false} />}
    </section>
  );
}

/** Todos los movimientos de todas las piezas: solo Dirección. */
export default function HistorialGeneral({ isLight }: { isLight: boolean }) {
  const [tipo, setTipo] = useState("");
  const [persona, setPersona] = useState("");
  const [desde, setDesde] = useState("");
  const [hasta, setHasta] = useState("");
  const [personas, setPersonas] = useState<{ id: string; name: string }[]>([]);
  useEffect(() => { intranetFetch<Respuesta>("/api/social/historial").then((r) => setPersonas(r.people || []), () => {}); }, []);
  const q = new URLSearchParams(Object.entries({ tipo, persona, desde, hasta }).filter(([, v]) => v)).toString();
  return (
    <div className={`${p.raiz} ${s.general}`} data-paginas data-modo={isLight ? "claro" : "oscuro"}>
      <div className={s.filtros}>
        <label><span>Qué pasó</span><select value={tipo} onChange={(e) => setTipo(e.target.value)}>{FILTROS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></label>
        <label><span>Quién</span><select value={persona} onChange={(e) => setPersona(e.target.value)}><option value="">Todo el equipo</option>{personas.map((x) => <option key={x.id} value={x.id} translate="no">{x.name || "—"}</option>)}</select></label>
        <label><span>Desde</span><input type="date" value={desde} max={hasta || undefined} onChange={(e) => setDesde(e.target.value)} /></label>
        <label><span>Hasta</span><input type="date" value={hasta} min={desde || undefined} onChange={(e) => setHasta(e.target.value)} /></label>
        {q && <button type="button" className={p.borde} onClick={() => { setTipo(""); setPersona(""); setDesde(""); setHasta(""); }}>Quitar filtros</button>}
      </div>
      <Cuerpo ruta={"/api/social/historial" + (q && "?" + q)} version="" conPieza />
    </div>
  );
}
