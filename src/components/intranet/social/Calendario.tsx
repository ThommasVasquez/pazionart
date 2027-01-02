"use client";

import { useEffect, useMemo, useRef, useState, type DragEvent, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { CalendarDays, Check, ChevronLeft, ChevronRight, CheckCircle2, Copy, ExternalLink, List, Loader2, MessageCircle, MoreHorizontal, Plus, Sparkles, StickyNote, Trash2, Undo2, X } from "lucide-react";
import { CONTENT_FORMAT_LABELS, CONTENT_STATUS_LABELS, getTodayBogota, intranetFetch, uploadContentFileChunked, type PazionartUser, type SocialPiece, type TeamMember } from "@/lib/intranet";
import { usePreferences } from "@/context/PreferencesContext";
import { saveThumbFromFile } from "@/lib/contentThumbs";
import Menu from "../paginas/Menu";
import { PlatformIcon } from "../PlatformIcon";
import { useLiveRefresh } from "../taskFinish";
import { HistorialPieza } from "./Historial";
import Archivos, { MAX_ARCHIVOS, Portada, type Subida } from "./Archivos";
import { mentionedIdsIn, TextWithMentions } from "../MentionHoverCard";
import TextoConMenciones from "../TextoConMenciones";
import { PIEZA_PEDIDA, tomarPieza } from "./abrirPieza";
import p from "../paginas/paginas.module.css";
import s from "./calendario.module.css";

type Estado = SocialPiece["status"];
const ESTADOS = Object.keys(CONTENT_STATUS_LABELS) as Estado[];
const REDES: [string, string][] = [["instagram", "Instagram"], ["tiktok", "TikTok"], ["facebook", "Facebook"], ["whatsapp", "WhatsApp"], ["airbnb", "Airbnb"], ["booking", "Booking"]];
/** El siguiente paso de cada estado, para avanzar con un solo botón. */
const PASO: Partial<Record<Estado, [Estado, string]>> = { idea: ["produccion", "Empezar"], produccion: ["revision", "Enviar a revisión"], revision: ["aprobado", "Aprobar"], aprobado: ["publicado", "Ya se publicó"] };
const TIPO = "text/pieza", VISTA = "intranet_social_vista";

const iso = (t: number) => new Date(t).toISOString().slice(0, 10);
const redesDe = (x: SocialPiece) => x.platform.split(",").filter(Boolean);
const diaDe = (x: SocialPiece) => (x.scheduled_date || "").slice(0, 10);
const horaDe = (x: SocialPiece) => (x.scheduled_date || "").slice(11, 16);
const otroMes = (mes: string, n: number) => iso(Date.UTC(Number(mes.slice(0, 4)), Number(mes.slice(5)) - 1 + n, 1)).slice(0, 7);
/** Los días que se ven en el mes, de lunes a domingo. */
function diasDelMes(mes: string) {
  const uno = Date.parse(mes + "-01"), antes = (new Date(uno).getUTCDay() + 6) % 7;
  const total = new Date(Date.UTC(Number(mes.slice(0, 4)), Number(mes.slice(5)), 0)).getUTCDate();
  return Array.from({ length: Math.ceil((antes + total) / 7) * 7 }, (_, i) => iso(uno + (i - antes) * 864e5));
}
const IconoRed = ({ red }: { red: string }) => (red === "whatsapp" ? <MessageCircle /> : <PlatformIcon slug={red} />);

export default function Calendario({ user, team, isLight }: { user: PazionartUser; team: TeamMember[]; isLight: boolean }) {
  const { lang } = usePreferences();
  const fecha = (d: string, o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat(lang === "en" ? "en-US" : "es-CO", { ...o, timeZone: "UTC" }).format(new Date(d + "T12:00:00Z"));
  const hoy = getTodayBogota();
  const [mes, setMes] = useState(hoy.slice(0, 7));
  const [datos, setDatos] = useState<{ mes: string; pieces: SocialPiece[]; holidays: Record<string, string>; canApprove: boolean; canGoBack: boolean } | null>(null);
  const [error, setError] = useState("");
  const [aviso, setAviso] = useState("");
  const [lista, setLista] = useState(() => {
    try { const v = localStorage.getItem(VISTA); if (v) return v === "lista"; } catch { /* la de siempre */ }
    return innerWidth < 900;
  });
  const [red, setRed] = useState("");
  const [estado, setEstado] = useState<Estado | "">("");
  const [mias, setMias] = useState(false);
  const [abierta, setAbierta] = useState<string | null>(null);
  const [escribe, setEscribe] = useState<string | null>(null);
  const [encima, setEncima] = useState<string | null>(null);
  const [ocupada, setOcupada] = useState(false);
  const [revisadas, setRevisadas] = useState(0);

  const dias = useMemo(() => diasDelMes(mes), [mes]);
  const pedido = useRef(0);
  const cargar = async () => {
    const n = ++pedido.current;
    const r = await intranetFetch<{ pieces: SocialPiece[]; holidays: Record<string, string>; canApprove: boolean; canGoBack: boolean }>(`/api/social?from=${dias[0]}&to=${dias[dias.length - 1]}`);
    // Si mientras tanto se cambió de mes, la respuesta vieja no cuenta.
    if (n === pedido.current) setDatos({ mes, pieces: r.pieces || [], holidays: r.holidays || {}, canApprove: r.canApprove, canGoBack: r.canGoBack });
  };
  const traer = useRef(cargar);
  useEffect(() => { traer.current = cargar; });
  useEffect(() => { traer.current().catch((e) => setError((e as Error).message)); }, [mes]);
  useLiveRefresh(() => traer.current());
  // Desde un aviso: se va al mes de la pieza y se abre.
  useEffect(() => {
    const abrir = async () => {
      const id = tomarPieza();
      if (!id) return;
      try {
        const { date } = await intranetFetch<{ date: string | null }>("/api/social/" + encodeURIComponent(id));
        if (date) setMes(date.slice(0, 7));
        setRed(""); setEstado(""); setMias(false); setAbierta(id);
        if (!date) await traer.current();
      } catch (e) { setError((e as Error).message); }
    };
    void abrir();
    window.addEventListener(PIEZA_PEDIDA, abrir);
    return () => window.removeEventListener(PIEZA_PEDIDA, abrir);
  }, []);

  const intentar = async (f: () => Promise<void>) => {
    setOcupada(true); setError("");
    try { await f(); } catch (e) { setError((e as Error).message); }
    try { await traer.current(); } catch { /* la próxima consulta la trae */ }
    setOcupada(false);
  };
  const cambiar = (x: SocialPiece, c: Record<string, unknown>) => intentar(async () => {
    setAviso("");
    const r = await intranetFetch<{ backToReview?: boolean }>("/api/social/" + x.id, { method: "PATCH", body: JSON.stringify(c) });
    if (r.backToReview) setAviso("Como ya estaba aprobada, volvió a revisión.");
  });
  // Las subidas viven aquí y no en la pieza: se puede cerrar o abrir otra mientras terminan.
  const [subidas, setSubidas] = useState<Subida[]>([]);
  const fila = useRef<Promise<void>>(Promise.resolve()), serie = useRef(0);
  const anotar = (clave: string, c: Partial<Subida>) => setSubidas((l) => l.map((u) => (u.clave === clave ? { ...u, ...c } : u)));
  const quedan = subidas.some((u) => !u.error);
  useEffect(() => {
    if (!quedan) return;
    const avisa = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", avisa);
    return () => window.removeEventListener("beforeunload", avisa);
  }, [quedan]);
  const enviar = (x: SocialPiece, u: Subida) => {
    fila.current = fila.current.then(async () => {
      let id = u.id;
      try {
        if (!id) {
          const { folderId } = await intranetFetch<{ folderId: string }>(`/api/social/${x.id}/carpeta`, { method: "POST", body: "{}" });
          id = await uploadContentFileChunked(u.file, { meta: { folderId, title: u.titulo, format: x.format, tags: "gestión social" }, onProgress: (avance) => anotar(u.clave, { avance }) });
          await saveThumbFromFile(id, u.file);
        }
        const r = await intranetFetch<{ backToReview?: boolean }>("/api/social/" + x.id, { method: "PATCH", body: JSON.stringify({ addAssets: [id] }) });
        if (r.backToReview) setAviso("Como ya estaba aprobada, volvió a revisión.");
        try { await traer.current(); } catch { /* la próxima consulta la trae */ }
        setSubidas((l) => l.filter((y) => y.clave !== u.clave));
      } catch (e) {
        anotar(u.clave, { error: (e as Error).message, id });
      }
    });
  };
  const subir = (x: SocialPiece, files: File[]) => {
    const van = (x.assets || []).length + subidas.filter((u) => u.pieza === x.id).length;
    const sirven = files.filter((f) => /^(image|video)\//.test(f.type) || /\.hei[cf]$/i.test(f.name)), caben = sirven.slice(0, Math.max(0, MAX_ARCHIVOS - van));
    setError(sirven.length < files.length ? "Aquí solo van fotos y videos." : caben.length < sirven.length ? "Son máximo 20 archivos por pieza." : "");
    const nuevas = caben.map((file, i): Subida => ({ clave: `s${serie.current++}`, pieza: x.id, nombre: file.name, avance: 0, file, titulo: van + i ? `${x.title} ${van + i + 1}` : x.title }));
    setSubidas((l) => [...l, ...nuevas]);
    nuevas.forEach((u) => enviar(x, u));
  };
  const enlazar = async (x: SocialPiece, url: string) => {
    setError("");
    try {
      const { assetId } = await intranetFetch<{ assetId: string }>(`/api/social/${x.id}/enlace`, { method: "POST", body: JSON.stringify({ url }) });
      await cambiar(x, { addAssets: [assetId] });
      return true;
    } catch (e) { setError((e as Error).message); return false; }
  };
  const moverA = (x: SocialPiece, dia: string | null) => {
    if (diaDe(x) === (dia || "")) return;
    const date = dia && dia + (horaDe(x) ? "T" + horaDe(x) : "");
    setDatos((d) => d && { ...d, pieces: d.pieces.map((y) => (y.id === x.id ? { ...y, scheduled_date: date } : y)) });
    void cambiar(x, { date });
  };
  const crear = (title: string, dia: string | null) => intentar(async () => {
    const r = await intranetFetch<{ id: string }>("/api/social", { method: "POST", body: JSON.stringify({ title, date: dia, ...(red ? { platforms: [red] } : {}) }) });
    setEscribe(null); setEstado("");
    setAbierta(r.id);
  });

  const visibles = (datos?.pieces || []).filter((x) => (!red || (red === "-" ? !x.platform : redesDe(x).includes(red))) && (!estado || x.status === estado) && (!mias || x.assignee_id === user.id));
  const porDia = new Map<string, SocialPiece[]>();
  for (const x of [...visibles].sort((a, b) => (a.scheduled_date || "").localeCompare(b.scheduled_date || ""))) porDia.set(diaDe(x), [...(porDia.get(diaDe(x)) || []), x]);
  const sinFecha = porDia.get("") || [];
  const delMes = dias.filter((d) => d.startsWith(mes));
  const cuenta = (e: Estado) => (datos?.pieces || []).filter((x) => x.status === e && (!diaDe(x) || diaDe(x).startsWith(mes))).length;
  const detalle = (datos?.pieces || []).find((x) => x.id === abierta) || null;
  const festivos = datos?.holidays || {};

  const tarjeta = (x: SocialPiece) => (
    <button key={x.id} type="button" className={s.pieza} data-estado={x.status} draggable
      onDragStart={(e) => { e.dataTransfer.effectAllowed = "move"; e.dataTransfer.setData(TIPO, x.id); }} onClick={() => setAbierta(x.id)}>
      {Boolean(x.assets?.length) && <Portada assets={x.assets!} />}
      <span className={s.titulo} translate="no">{x.title}</span>
      <span className={s.pie}>
        {redesDe(x).map((r) => <IconoRed key={r} red={r} />)}
        {!x.platform && <span>Actividad</span>}
        {x.assets?.some((a) => a.notes) && <span className={s.sello} title="Notitas por corregir"><StickyNote /><b translate="no">{x.assets.reduce((n, a) => n + (a.notes || 0), 0)}</b></span>}
        {subidas.some((u) => u.pieza === x.id && !u.error) && <Loader2 className={p.gira} aria-label="Subiendo archivos" />}
        {horaDe(x) && <span translate="no">{horaDe(x)}</span>}
        <span className={s.sello}>{x.status === "publicado" && <Check />}{CONTENT_STATUS_LABELS[x.status]}</span>
      </span>
    </button>
  );
  const nueva = (dia: string | null, cerrar?: () => void) => <Nueva ocupada={ocupada} onCerrar={cerrar} onCrear={(t) => void crear(t, dia)} />;
  const sobre = (e: DragEvent, clave: string) => { if (![...e.dataTransfer.types].includes(TIPO)) return; e.preventDefault(); setEncima(clave); };
  const soltar = (e: DragEvent, dia: string | null) => {
    setEncima(null);
    const x = (datos?.pieces || []).find((y) => y.id === e.dataTransfer.getData(TIPO));
    if (x) { e.preventDefault(); moverA(x, dia); }
  };
  const elegir = (v: boolean) => { setLista(v); try { localStorage.setItem(VISTA, v ? "lista" : "mes"); } catch { /* no se recuerda */ } };

  return (
    <div className={`${p.raiz} ${s.marco}`} data-paginas data-modo={isLight ? "claro" : "oscuro"}>
      <div className={s.cabeza}>
        <div className={s.mes}>
          <button type="button" className={p.borde} aria-label="Mes anterior" onClick={() => setMes(otroMes(mes, -1))}><ChevronLeft /></button>
          <h2 aria-live="polite" translate="no">{fecha(mes + "-01", { month: "long", year: "numeric" })}</h2>
          <button type="button" className={p.borde} aria-label="Mes siguiente" onClick={() => setMes(otroMes(mes, 1))}><ChevronRight /></button>
          {mes !== hoy.slice(0, 7) && <button type="button" className={p.borde} onClick={() => setMes(hoy.slice(0, 7))}>Hoy</button>}
          {datos?.mes !== mes && !error && <Loader2 className={p.gira} aria-label="Cargando" />}
        </div>
        <div className={p.tablaBarra} role="group" aria-label="Cómo verlo">
          <button type="button" aria-pressed={!lista} onClick={() => elegir(false)}><CalendarDays /> Mes</button>
          <button type="button" aria-pressed={lista} onClick={() => elegir(true)}><List /> Lista</button>
        </div>
        <div className={p.tablaBarra}>
          <button type="button" aria-pressed={mias} onClick={() => setMias((v) => !v)}>Solo las mías</button>
          <select value={red} aria-label="Red social" className={p.filtro} onChange={(e) => setRed(e.target.value)}>
            <option value="">Todas las redes</option>
            {REDES.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
            <option value="-">Actividades</option>
          </select>
        </div>
      </div>
      <div className={s.estados} role="group" aria-label="Filtrar por estado">
        {ESTADOS.map((e) => <button key={e} type="button" data-estado={e} aria-pressed={estado === e} onClick={() => setEstado(estado === e ? "" : e)}>{e === "publicado" && <Check />}<span>{CONTENT_STATUS_LABELS[e]}</span> <b translate="no">{cuenta(e)}</b></button>)}
      </div>

      {error && !detalle && <div className={p.error} role="alert"><span>{error}</span><button type="button" aria-label="Cerrar" onClick={() => setError("")}><X /></button></div>}
      {aviso && !detalle && <div className={p.hecho} role="status"><CheckCircle2 /><span>{aviso}</span><button type="button" aria-label="Cerrar" onClick={() => setAviso("")}><X /></button></div>}

      <div className={s.cuerpo}>
        {lista ? (
          <div className={s.agenda}>
            {delMes.filter((d) => porDia.has(d) || festivos[d] || d === hoy || escribe === d).map((d) => (
              <section key={d} data-hoy={d === hoy || undefined}>
                <h3><b translate="no">{fecha(d, { weekday: "short", day: "numeric" })}</b>{festivos[d] && <small>{festivos[d]}</small>}</h3>
                <div>{(porDia.get(d) || []).map(tarjeta)}{escribe === d ? nueva(d, () => setEscribe(null)) : <button type="button" className={s.planear} onClick={() => setEscribe(d)}><Plus /> Planear</button>}</div>
              </section>
            ))}
            <label className={s.otroDia}><span>Planear en otro día</span><input type="date" min={delMes[0]} max={delMes[delMes.length - 1]} value="" onChange={(e) => { if (delMes.includes(e.target.value)) setEscribe(e.target.value); }} /></label>
          </div>
        ) : (
          <div className={s.rejilla}>
            {dias.slice(0, 7).map((d) => <span key={d} className={s.semana} translate="no">{fecha(d, { weekday: "long" })}</span>)}
            {dias.map((d) => (
              <div key={d} className={s.dia} data-fuera={!d.startsWith(mes) || undefined} data-hoy={d === hoy || undefined} data-encima={encima === d || undefined} onDragOver={(e) => sobre(e, d)} onDragLeave={() => setEncima(null)} onDrop={(e) => soltar(e, d)}>
                <div className={s.numero}>
                  <b translate="no">{Number(d.slice(8))}</b>
                  {festivos[d] && <small title={festivos[d]}>{festivos[d]}</small>}
                  <button type="button" aria-label={`Planear el ${fecha(d, { day: "numeric", month: "long" })}`} title="Planear" onClick={() => setEscribe(d)}><Plus /></button>
                </div>
                {(porDia.get(d) || []).map(tarjeta)}
                {escribe === d && nueva(d, () => setEscribe(null))}
              </div>
            ))}
          </div>
        )}
        <aside className={s.ideas} data-encima={encima === "ideas" || undefined} onDragOver={(e) => sobre(e, "ideas")} onDragLeave={() => setEncima(null)} onDrop={(e) => soltar(e, null)}>
          <h3><Sparkles /> <span>Ideas sin fecha</span> <small translate="no">{sinFecha.length}</small></h3>
          {nueva(null)}
          {sinFecha.map(tarjeta)}
          {datos && !sinFecha.length && <p>Anota aquí lo que se te ocurra y ponle día después.</p>}
        </aside>
      </div>

      {detalle && (
        <Pieza key={detalle.id} x={detalle} user={user} team={team} isLight={isLight} aprueba={Boolean(datos?.canApprove)} devuelve={Boolean(datos?.canGoBack)} ocupada={ocupada} error={error} aviso={aviso} revisadas={revisadas}
          onCerrar={() => { setAbierta(null); setError(""); }} onCambiar={(c) => cambiar(detalle, c)}
          archivos={<Archivos pieza={detalle.id} team={team} dirige={Boolean(user.canManageOperations)} onRevisado={() => { setRevisadas((n) => n + 1); void traer.current().catch(() => {}); }} assets={detalle.assets || []} subidas={subidas.filter((u) => u.pieza === detalle.id)} sube={Boolean(user.canManageLibrary)} onSubir={(f) => subir(detalle, f)} onEnlace={(u) => enlazar(detalle, u)} onCambiar={(c) => cambiar(detalle, c)}
            onReintentar={(u) => { anotar(u.clave, { error: undefined, avance: 0 }); enviar(detalle, u); }} onDescartar={(k) => setSubidas((l) => l.filter((u) => u.clave !== k))} />}
          onBorrar={() => { setAbierta(null); void intentar(async () => { await intranetFetch("/api/social/" + detalle.id, { method: "DELETE" }); }); }} />
      )}
    </div>
  );
}

/** Escribir el título y Enter: la pieza queda creada y se abre para completarla. */
function Nueva({ ocupada, onCrear, onCerrar }: { ocupada: boolean; onCrear: (t: string) => void; onCerrar?: () => void }) {
  const [t, setT] = useState("");
  const caja = useRef<HTMLInputElement>(null), suelta = Boolean(onCerrar);
  useEffect(() => { if (suelta) caja.current?.focus(); }, [suelta]);
  return (
    <form className={p.rapida} onSubmit={(e) => { e.preventDefault(); if (t.trim() && !ocupada) { onCrear(t.trim()); setT(""); } }}>
      <input ref={caja} value={t} maxLength={140} placeholder={suelta ? "¿Qué va este día?" : "Nueva idea"} aria-label={suelta ? "¿Qué va este día?" : "Nueva idea"} onChange={(e) => setT(e.target.value)}
        onKeyDown={(e) => { if (e.key === "Escape") onCerrar?.(); }} onBlur={() => { if (!t.trim()) onCerrar?.(); }} />
      {t.trim() && <button type="submit" disabled={ocupada} aria-label="Crear"><Plus /></button>}
    </form>
  );
}

/** La pieza abierta a un lado. Se guarda sola. */
function Pieza({ x, user, team, isLight, aprueba, devuelve, ocupada, error, aviso, archivos, revisadas, onCerrar, onCambiar, onBorrar }: {
  x: SocialPiece; user: PazionartUser; team: TeamMember[]; isLight: boolean; aprueba: boolean; /** Puede regresar la pieza a un estado anterior. */ devuelve: boolean; ocupada: boolean; error: string; aviso: string; archivos: ReactNode; /** Sube cuando algo cambió en las notitas. */ revisadas: number;
  onCerrar: () => void; onCambiar: (c: Record<string, unknown>) => Promise<void>; onBorrar: () => void;
}) {
  const [titulo, setTitulo] = useState(x.title);
  const [texto, setTexto] = useState(x.copy_text || "");
  const [notas, setNotas] = useState(x.review_notes || "");
  const [enlace, setEnlace] = useState(x.published_url || "");
  const [copiado, setCopiado] = useState(false);
  const [nombradas, setNombradas] = useState<string[]>([]);
  const cajaNotas = useRef<HTMLTextAreaElement>(null);
  const caja = useRef<HTMLDivElement>(null), alto = useRef<HTMLTextAreaElement>(null), cerrar = useRef(() => {});
  const dirige = Boolean(user.canManageOperations);

  const guardar = async () => {
    const c: Record<string, string | string[]> = {};
    if (titulo.trim() && titulo.trim() !== x.title) c.title = titulo.trim();
    if (texto.trim() !== (x.copy_text || "")) c.copyText = texto.trim();
    if (dirige && notas.trim() !== (x.review_notes || "")) { c.reviewNotes = notas.trim(); c.mentions = mentionedIdsIn(notas, team, nombradas); }
    if (enlace.trim() !== (x.published_url || "")) c.publishedUrl = enlace.trim();
    if (Object.keys(c).length) await onCambiar(c);
  };
  useEffect(() => { cerrar.current = () => { void guardar(); onCerrar(); }; });
  useEffect(() => {
    const antes = document.activeElement as HTMLElement | null;
    caja.current?.focus();
    const tecla = (e: KeyboardEvent) => { if (e.key === "Escape" && !document.querySelector("[role=dialog][data-menu]")) cerrar.current(); };
    const fuera = (e: PointerEvent) => { const t = e.target as Element; if (!caja.current?.contains(t) && !t.closest?.("[data-menu]")) cerrar.current(); };
    document.addEventListener("keydown", tecla);
    document.addEventListener("pointerdown", fuera);
    return () => { document.removeEventListener("keydown", tecla); document.removeEventListener("pointerdown", fuera); antes?.focus?.(); };
  }, []);
  useEffect(() => { const a = alto.current; if (a) { a.style.height = "0"; a.style.height = a.scrollHeight + "px"; } }, [titulo]);

  const puestas = redesDe(x), paso = PASO[x.status], va = ESTADOS.indexOf(x.status), falta = x.assignee_id && !team.some((m) => m.id === x.assignee_id);
  const dato = (nombre: string, valor: ReactNode) => <label className={p.propiedad} data-lugar={nombre.toLowerCase()}><span>{nombre}</span>{valor}</label>;
  const dia = diaDe(x), hora = horaDe(x);
  return createPortal(
    <div ref={caja} tabIndex={-1} role="dialog" aria-label="Pieza del calendario" data-pieza className={`${p.raiz} ${p.detalle}`} data-paginas data-modo={isLight ? "claro" : "oscuro"}>
      <div className={p.fila}>
        <button type="button" className={p.borde} aria-label="Cerrar" onClick={() => cerrar.current()}><X /></button>
        {ocupada && <span className={p.estado} role="status">Guardando…</span>}
        <span className={p.empuja} />
        {devuelve && va > 0 && <button type="button" className={p.borde} aria-label={`Retroceder a ${CONTENT_STATUS_LABELS[ESTADOS[va - 1]]}`} title={`Retroceder a ${CONTENT_STATUS_LABELS[ESTADOS[va - 1]]}`} onClick={() => void guardar().then(() => onCambiar({ status: ESTADOS[va - 1] }))}><Undo2 /> Retroceder</button>}
        {paso && (paso[0] !== "aprobado" || aprueba) && <button type="button" className={p.principal} onClick={() => void guardar().then(() => onCambiar({ status: paso[0] }))}><CheckCircle2 /> {paso[1]}</button>}
        {(x.created_by === user.id || dirige) && <Menu etiqueta="Más opciones" icono={<MoreHorizontal />} clase={p.borde}>{(c) => <><p>Se borra para siempre.</p><button type="button" className={p.peligro} onClick={() => { c(); onBorrar(); }}><Trash2 /> Eliminar pieza</button></>}</Menu>}
      </div>
      {error && <p className={p.error} role="alert">{error}</p>}
      {aviso && <p className={p.hecho} role="status">{aviso}</p>}
      <textarea ref={alto} data-lugar="titulo" rows={1} className={p.tituloTarea} value={titulo} maxLength={140} aria-label="Título de la pieza" onChange={(e) => setTitulo(e.target.value.replace(/\n/g, " "))} onBlur={() => void guardar()} onKeyDown={(e) => { if (e.key === "Enter" && !e.nativeEvent.isComposing) { e.preventDefault(); e.currentTarget.blur(); } }} />
      <div className={s.redes} data-lugar="redes" role="group" aria-label="Dónde se publica">
        {REDES.map(([k, l]) => <button key={k} type="button" aria-pressed={puestas.includes(k)} onClick={() => void onCambiar({ platforms: puestas.includes(k) ? puestas.filter((r) => r !== k) : [...puestas, k] })}><IconoRed red={k} /> {l}</button>)}
      </div>
      {!puestas.length && <p className={p.aviso}>Sin red es una actividad: una sesión de fotos, una campaña, una fecha especial.</p>}
      <div>
        {dato("Estado", <select value={x.status} onChange={(e) => void onCambiar({ status: e.target.value })}>{ESTADOS.map((v, i) => <option key={v} value={v} disabled={(v === "aprobado" && !aprueba) || (i < va && !devuelve)}>{CONTENT_STATUS_LABELS[v]}</option>)}</select>)}
        {dato("Fecha", <input type="date" key={dia} defaultValue={dia} onBlur={(e) => { const v = e.target.value; if (v !== dia) void onCambiar({ date: v ? v + (hora ? "T" + hora : "") : null }); }} />)}
        {dia && dato("Hora", <input type="time" key={hora} defaultValue={hora} onBlur={(e) => { const v = e.target.value; if (v !== hora) void onCambiar({ date: dia + (v ? "T" + v : "") }); }} />)}
        {dato("Responsable", <select value={x.assignee_id || ""} onChange={(e) => void onCambiar({ assigneeId: e.target.value || null })}><option value="">Sin responsable</option>{falta && <option value={x.assignee_id!}>{x.assignee_name || "Responsable actual"}</option>}{team.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}</select>)}
        {puestas.length > 0 && dato("Formato", <select value={x.format} onChange={(e) => void onCambiar({ format: e.target.value })}>{Object.entries(CONTENT_FORMAT_LABELS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>)}
      </div>
      {archivos}
      <div className={s.campo} data-lugar="texto">
        <div><label htmlFor="pieza-texto">{puestas.length ? "Texto de la publicación" : "Detalles"}</label>{texto.trim() && <button type="button" onClick={() => void navigator.clipboard.writeText(texto).then(() => { setCopiado(true); setTimeout(() => setCopiado(false), 2000); }, () => {})}>{copiado ? <><Check /> Copiado</> : <><Copy /> Copiar texto</>}</button>}</div>
        <textarea id="pieza-texto" rows={7} className={p.detalles} value={texto} maxLength={2000} placeholder="Texto, guion y hashtags" onChange={(e) => setTexto(e.target.value)} onBlur={() => void guardar()} />
      </div>
      {(dirige || x.review_notes) && <div className={s.campo} data-lugar="solicitud"><div><label htmlFor="pieza-notas">Notas de revisión</label></div>{dirige ? <TextoConMenciones id="pieza-notas" campo={cajaNotas} team={team} claro={isLight} onPersona={(id) => setNombradas((l) => [...l, id])} rows={2} className={p.detalles} style={{ minHeight: "4rem" }} value={notas} maxLength={500} placeholder="Qué falta o qué cambiar. Con @ etiquetas a alguien." onValor={setNotas} onBlur={() => void guardar()} /> : <p className={p.leeDetalles} translate="no"><TextWithMentions text={x.review_notes || ""} team={team} isLight={isLight} /></p>}</div>}
      {(x.status === "aprobado" || x.status === "publicado") && puestas.length > 0 && <div className={s.campo} data-lugar="enlace"><div><label htmlFor="pieza-enlace">Enlace de la publicación</label>{x.published_url && <a href={x.published_url} target="_blank" rel="noopener noreferrer"><ExternalLink /> Ver</a>}</div><input id="pieza-enlace" type="url" value={enlace} placeholder="https://" onChange={(e) => setEnlace(e.target.value)} onBlur={() => void guardar()} /></div>}
      <HistorialPieza id={x.id} version={`${x.updated_at}|${(x.assets || []).map((a) => a.notes || 0).join()}|${revisadas}`} />
    </div>,
    document.body,
  );
}
