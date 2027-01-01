"use client";

import { useEffect, useRef, useState, type PointerEvent as Puntero } from "react";
import { createPortal } from "react-dom";
import { Check, ChevronLeft, ChevronRight, Download, Eye, EyeOff, Loader2, Pause, PenLine, Play, StickyNote, Timer, Trash2, Undo2, X } from "lucide-react";
import { contentPreviewType, downloadContentAsset, fetchContentAssetBlob, intranetFetch, type ContentAssetItem, type SocialAsset, type TeamMember } from "@/lib/intranet";
import { useLiveRefresh } from "../taskFinish";
import { mentionedIdsIn } from "../MentionHoverCard";
import TextoConMenciones from "../TextoConMenciones";
import s from "./revision.module.css";

/** Notita pegada a un punto de la foto o del video. x, y y los trazos van de 0 a 1; t es el segundo del video y dur, cuántos segundos se queda. */
interface Nota { id: string; asset_id: string; x: number; y: number; t: number | null; dur: number | null; text: string; color: string; strokes: number[][]; done: number; done_by: string; author_name: string; created_at: string }
type Borrador = Pick<Nota, "x" | "y" | "t" | "dur" | "text" | "color" | "strokes">;
const COLORES: [string, string][] = [["amarillo", "Amarillo"], ["rosado", "Rosado"], ["verde", "Verde"], ["azul", "Azul"]];
/** Segundos que se queda una notita si no se le cambia la duración, y lo menos que puede durar. */
const DURA = 3, MINIMO = 0.5;
const largo = (n: Pick<Nota, "dur">) => n.dur ?? DURA;
const centesima = (v: number) => Math.round(v * 100) / 100;
const entre = (v: number) => Math.min(1, Math.max(0, v));
const fino = (v: number) => Math.round(entre(v) * 1e4) / 1e4;
const reloj = (t: number) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, "0")}`;

/** Archivo del que se está viendo; `avance` de 0 a 1 mientras baja. */
function useArchivo(a: SocialAsset) {
  const [d, setD] = useState<{ id: string; url: string; avance: number; error?: boolean }>({ id: "", url: "", avance: 0 });
  const { id, size_bytes: peso } = a, { mime } = contentPreviewType(a);
  useEffect(() => {
    const corte = new AbortController();
    let url = "", ultimo = 0;
    fetchContentAssetBlob(id, (n) => { const v = peso ? Math.min(1, n / peso) : 0; if (v - ultimo > 0.02) { ultimo = v; setD({ id, url: "", avance: v }); } }, corte.signal)
      .then((b) => { if (!corte.signal.aborted) { url = URL.createObjectURL(b.type === mime ? b : new Blob([b], { type: mime })); setD({ id, url, avance: 1 }); } }, () => { if (!corte.signal.aborted) setD({ id, url: "", avance: 0, error: true }); });
    return () => { corte.abort(); if (url) URL.revokeObjectURL(url); };
  }, [id, peso, mime]);
  return d.id === id ? d : { id, url: "", avance: 0, error: false };
}

/** Ver en grande las fotos y videos de una pieza, con notitas y dibujos para corregir. */
export default function Revision({ pieza, team, assets, inicio, dirige, onCerrar, onCambio }: {
  pieza: string; team: TeamMember[]; assets: SocialAsset[]; inicio: string; /** Puede pegar, mover y quitar notitas. */ dirige: boolean; onCerrar: () => void; onCambio: () => void;
}) {
  const [actual, setActual] = useState(inicio);
  const i = Math.max(0, assets.findIndex((a) => a.id === actual)), a = assets[i];
  const video = contentPreviewType(a).kind === "video";
  const archivo = useArchivo(a);
  const [notas, setNotas] = useState<Nota[]>([]);
  const [error, setError] = useState("");
  const [modo, setModo] = useState<"" | "nota" | "dibujo">("");
  const [color, setColor] = useState("amarillo");
  const [borrador, setBorrador] = useState<Borrador | null>(null);
  const [elegida, setElegida] = useState("");
  const [ocultas, setOcultas] = useState(false);
  const [medida, setMedida] = useState({ id: "", r: 1 });
  const [ahora, setAhora] = useState(0);
  const [dura, setDura] = useState(0);
  const [corre, setCorre] = useState(false);
  const caja = useRef<HTMLDivElement>(null), lienzo = useRef<HTMLDivElement>(null), v = useRef<HTMLVideoElement>(null), trazo = useRef<number[] | null>(null), pedido = useRef(0);

  const traer = async () => {
    const n = ++pedido.current, r = await intranetFetch<{ notes: Nota[] }>(`/api/social/${pieza}/notas`);
    if (n === pedido.current) setNotas(r.notes || []);
  };
  const cargar = useRef(traer);
  useEffect(() => { cargar.current = traer; });
  useEffect(() => { cargar.current().catch((e) => setError((e as Error).message)); }, []);
  useLiveRefresh(() => cargar.current());

  const hacer = async (f: () => Promise<unknown>) => {
    setError(""); pedido.current++;
    let bien = true;
    try { await f(); } catch (e) { const m = (e as Error).message; bien = m.startsWith("Tu cambio quedó por aprobar"); setError(m); }
    try { await cargar.current(); } catch { /* la próxima consulta las trae */ }
    onCambio();
    return bien;
  };
  const nombradas = useRef<string[]>([]);
  const anotarPersona = (id: string) => { nombradas.current.push(id); };
  const etiquetas = (text?: string) => (text?.includes("@") ? { mentions: mentionedIdsIn(text, team, nombradas.current) } : {});
  const cambiar = (n: Nota, c: Partial<Nota>) => {
    setNotas((l) => l.map((y) => (y.id === n.id ? { ...y, ...c } : y)));
    void hacer(() => intranetFetch(`/api/social/${pieza}/notas/${n.id}`, { method: "PATCH", body: JSON.stringify({ ...c, ...etiquetas(c.text) }) }));
  };
  const borrar = (n: Nota) => { setElegida(""); setNotas((l) => l.filter((y) => y.id !== n.id)); void hacer(() => intranetFetch(`/api/social/${pieza}/notas/${n.id}`, { method: "DELETE" })); };
  /** Una notita vacía y sin dibujo no se guarda. */
  const guardarNueva = async (b: Borrador) => {
    setBorrador(null); setModo("");
    if (!b.text.trim() && !b.strokes.length) return;
    const tmp: Nota = { ...b, id: "tmp", asset_id: a.id, done: 0, done_by: "", author_name: "", created_at: "" };
    setNotas((l) => [...l, tmp]);
    let nueva = "";
    if (!(await hacer(async () => { nueva = (await intranetFetch<{ id: string }>(`/api/social/${pieza}/notas`, { method: "POST", body: JSON.stringify({ assetId: a.id, x: b.x, y: b.y, t: b.t, dur: b.dur, text: b.text, color: b.color, strokes: b.strokes, ...etiquetas(b.text) }) })).id; }))) { setNotas((l) => l.filter((n) => n.id !== "tmp")); setBorrador(b); }
    // En un video queda elegida, para ver de una vez cómo se le cambia la duración.
    else if (nueva && b.t !== null && v.current?.paused) setElegida((e) => e || nueva);
  };

  const mias = notas.filter((n) => n.asset_id === a.id).sort((x, y) => (x.t ?? 0) - (y.t ?? 0) || x.created_at.localeCompare(y.created_at));
  /** Guarda lo que se estaba escribiendo o dibujando antes de pasar a otra cosa. */
  const soltar = () => { (document.activeElement as HTMLElement | null)?.blur(); if (borrador && modo === "dibujo") void guardarNueva(borrador); };
  const pausar = () => v.current?.pause();
  const irA = (t: number) => { if (v.current) { v.current.currentTime = t; setAhora(t); } };
  const elegir = (n: Nota) => { if (n.id !== elegida) soltar(); pausar(); setElegida(n.id); setOcultas(false); if (n.t !== null && Math.abs(n.t - ahora) > 0.05) irA(n.t); };
  const usar = (m: "nota" | "dibujo") => { soltar(); pausar(); setElegida(""); setOcultas(false); setModo(modo === m ? "" : m); };
  const pasar = (id: string) => { soltar(); setActual(id); setModo(""); setBorrador(null); setElegida(""); setAhora(0); setDura(0); setCorre(false); };
  const ir = (d: number) => pasar(assets[(i + d + assets.length) % assets.length].id);
  const correr = () => { const x = v.current; if (!x) return; if (x.paused) { setElegida(""); void x.play().catch(() => {}); } else x.pause(); };
  const segundo = () => (video ? Math.round((v.current?.currentTime ?? 0) * 100) / 100 : null);

  const punto = (e: Puntero) => { const r = lienzo.current!.getBoundingClientRect(); return [fino((e.clientX - r.left) / r.width), fino((e.clientY - r.top) / r.height)]; };
  const baja = (e: Puntero) => {
    if (e.button || !e.isPrimary) return;
    if (modo === "nota") { e.preventDefault(); const [x, y] = punto(e); setBorrador({ x, y, t: segundo(), dur: null, text: "", color, strokes: [] }); setModo(""); return; }
    if (modo === "dibujo") {
      e.preventDefault(); e.currentTarget.setPointerCapture(e.pointerId);
      const p = punto(e); trazo.current = [...p, ...p];
      setBorrador((b) => ({ ...(b || { x: p[0], y: p[1], t: segundo(), dur: null, text: "" }), color, strokes: [...(b?.strokes || []), trazo.current!] }));
      return;
    }
    soltar();
    if (elegida) setElegida(""); else if (video && !borrador) correr();
  };
  const mueve = (e: Puntero) => {
    const l = trazo.current; if (!l) return;
    const [x, y] = punto(e), k = l.length;
    if (Math.hypot(x - l[k - 2], y - l[k - 1]) < 0.003 || k > 1600) return;
    const nuevo = (trazo.current = [...l, x, y]);
    setBorrador((b) => b && { ...b, strokes: [...b.strokes.slice(0, -1), nuevo] });
  };

  const salir = () => { soltar(); onCerrar(); };
  const teclas = useRef<(e: KeyboardEvent) => void>(() => {});
  useEffect(() => {
    teclas.current = (e) => {
      const t = e.target as HTMLElement, escribe = t.matches?.("textarea"), rango = t.matches?.("input");
      if (t.matches?.("[data-tramo]") && e.key.startsWith("Arrow")) return;
      // Con la lista de personas abierta, las teclas son para elegir.
      if (t.matches?.("[data-sugiere]") && ["Enter", "Tab", "Escape", "ArrowUp", "ArrowDown"].includes(e.key)) return;
      if (e.key === "Escape") { if (borrador || modo) { setBorrador(null); setModo(""); } else if (elegida) { t.blur?.(); setElegida(""); } else salir(); }
      else if ((e.key === "ArrowLeft" || e.key === "ArrowRight") && !escribe && !rango && !borrador && !modo && assets.length > 1) ir(e.key === "ArrowLeft" ? -1 : 1);
      // Enter guarda la notita; con Mayúsculas, pasa de renglón.
      else if (e.key === "Enter" && escribe && !e.shiftKey && !e.isComposing) { e.preventDefault(); t.blur(); }
      else if (e.key === " " && video && !escribe && !t.matches?.("button")) { e.preventDefault(); correr(); }
      else if (e.key === "Tab") {
        const b = [...(caja.current?.querySelectorAll<HTMLElement>("button:not(:disabled), textarea, input") || [])], pos = b.indexOf(document.activeElement as HTMLElement);
        e.preventDefault(); b[(pos + (e.shiftKey ? -1 : 1) + b.length) % b.length]?.focus();
      } else if (!escribe) return;
      e.stopPropagation();
    };
  });
  useEffect(() => {
    const antes = document.activeElement as HTMLElement | null, oye = (e: KeyboardEvent) => teclas.current(e), suelto = document.body.style.overflow;
    caja.current?.focus();
    window.addEventListener("keydown", oye, true);
    document.body.style.overflow = "hidden";
    return () => { window.removeEventListener("keydown", oye, true); document.body.style.overflow = suelto; antes?.focus?.(); };
  }, []);
  // El tiempo del video se mira en cada cuadro: el aviso del navegador llega muy espaciado.
  useEffect(() => {
    if (!corre) return;
    let k = 0;
    const mira = () => { if (v.current) setAhora(v.current.currentTime); k = requestAnimationFrame(mira); };
    k = requestAnimationFrame(mira);
    return () => cancelAnimationFrame(k);
  }, [corre]);

  const lista = medida.id === a.id, toca = (n: Nota) => n.t === null || (ahora >= n.t - 0.15 && ahora < n.t + largo(n));
  const aLaVista = lista && !ocultas ? mias.filter((n) => n.id === elegida || toca(n)) : [];
  const pendientes = mias.filter((n) => !n.done).length;
  const dibujo = (n: Pick<Nota, "color" | "strokes">, k: string, hecha = false) => <g key={k} data-color={n.color} data-hecha={hecha || undefined}>{n.strokes.map((p, j) => <polyline key={j} points={p.map((c, m) => c * 1000 + (m % 2 ? " " : ",")).join("")} />)}</g>;

  return createPortal(
    <div ref={caja} tabIndex={-1} role="dialog" aria-modal="true" aria-label="Revisar fotos y videos" data-menu className={s.revision}>
      <header>
        <button type="button" aria-label="Cerrar" onClick={salir}><X /></button>
        {assets.length > 1 && <><button type="button" aria-label="Anterior" onClick={() => ir(-1)}><ChevronLeft /></button><b translate="no">{i + 1} / {assets.length}</b><button type="button" aria-label="Siguiente" onClick={() => ir(1)}><ChevronRight /></button></>}
        <span className={s.aire} />
        {modo === "dibujo" && borrador ? (
          <>
            <button type="button" onClick={() => setBorrador((b) => { const l = b!.strokes.slice(0, -1); return l.length ? { ...b!, strokes: l } : null; })}><Undo2 /> <span>Deshacer</span></button>
            <button type="button" className={s.listo} onClick={() => setModo("")}><Check /> <span>Listo</span></button>
          </>
        ) : dirige && (
          <>
            <button type="button" aria-pressed={modo === "nota"} disabled={!lista} onClick={() => usar("nota")}><StickyNote /> <span>Notita</span></button>
            <button type="button" aria-pressed={modo === "dibujo"} disabled={!lista} onClick={() => usar("dibujo")}><PenLine /> <span>Dibujar</span></button>
          </>
        )}
        {dirige && <span className={s.colores} role="group" aria-label="Color">{COLORES.map(([k, l]) => <button key={k} type="button" data-color={k} aria-label={l} title={l} aria-pressed={color === k} onPointerDown={(e) => e.preventDefault()} onClick={() => { setColor(k); setBorrador((b) => b && { ...b, color: k }); const n = mias.find((x) => x.id === elegida); if (n && n.color !== k) cambiar(n, { color: k }); }} />)}</span>}
        {mias.length > 0 && <button type="button" className={s.util} aria-pressed={ocultas} aria-label={ocultas ? "Mostrar notitas" : "Ocultar notitas"} title={ocultas ? "Mostrar notitas" : "Ocultar notitas"} onClick={() => { setOcultas(!ocultas); setElegida(""); }}>{ocultas ? <EyeOff /> : <Eye />}</button>}
        <button type="button" className={s.util} aria-label="Descargar" title="Descargar" onClick={() => void downloadContentAsset({ id: a.id, title: a.title, file_name: a.file_name } as ContentAssetItem).catch((e) => setError((e as Error).message))}><Download /></button>
      </header>
      {(error || (modo && !borrador)) && <p className={error ? s.error : s.guia} role={error ? "alert" : "status"}>{error || (modo === "nota" ? "Toca el lugar que hay que corregir." : "Dibuja encima con el dedo o el ratón.")}{error && <button type="button" aria-label="Cerrar" onClick={() => setError("")}><X /></button>}</p>}

      <div className={s.cuerpo} data-vacia={!mias.length || undefined}>
        <div className={s.escena}>
          {archivo.error ? <p>No se pudo cargar el archivo.</p> : !lista && <div className={s.espera} role="status"><Loader2 aria-label="Cargando" />{archivo.avance > 0 && archivo.avance < 1 && <span translate="no">{Math.round(archivo.avance * 100)} %</span>}</div>}
          {archivo.url && (
            <div ref={lienzo} className={s.lienzo} data-modo={modo || undefined} data-video={video || undefined} hidden={!lista} style={{ "--r": medida.r } as React.CSSProperties}
              onPointerDown={baja} onPointerMove={mueve} onPointerUp={() => { trazo.current = null; }} onPointerCancel={() => { trazo.current = null; }}>
              {video ? <video ref={v} src={archivo.url + "#t=0.01"} playsInline preload="auto" onLoadedMetadata={(e) => { const x = e.currentTarget; setDura(Number.isFinite(x.duration) ? x.duration : 0); if (x.videoWidth) setMedida({ id: a.id, r: x.videoWidth / x.videoHeight }); else setError("Este navegador no puede mostrar el video. Descárgalo para verlo."); }}
                  onPlay={() => setCorre(true)} onPause={() => setCorre(false)} onSeeked={(e) => setAhora(e.currentTarget.currentTime)} onError={() => setError("Este navegador no puede mostrar el video. Descárgalo para verlo.")} />
                // eslint-disable-next-line @next/next/no-img-element
                : <img src={archivo.url} alt={a.title} draggable={false} onLoad={(e) => setMedida({ id: a.id, r: e.currentTarget.naturalWidth / e.currentTarget.naturalHeight || 1 })} onError={() => setError("Este navegador no puede mostrar la foto. Descárgala para verla.")} />}
              <svg viewBox="0 0 1000 1000" preserveAspectRatio="none" aria-hidden="true">{aLaVista.map((n) => dibujo(n, n.id, Boolean(n.done)))}{borrador && dibujo(borrador, "nueva")}</svg>
              {aLaVista.map((n) => (
                <Postit key={n.id} team={team} onPersona={anotarPersona} n={n} numero={mias.indexOf(n) + 1} lienzo={lienzo} elegida={n.id === elegida} edita={dirige && n.id !== "tmp"} quieta={Boolean(modo || borrador)}
                  onElegir={() => elegir(n)} onMover={(x, y) => cambiar(n, { x, y })} onTexto={(text) => { if (text !== n.text) cambiar(n, { text }); }} />
              ))}
              {borrador && modo !== "dibujo" && <Postit team={team} onPersona={anotarPersona} n={borrador} numero={mias.length + 1} lienzo={lienzo} elegida edita nueva onMover={(x, y) => setBorrador({ ...borrador, x, y })} onEscribe={(text) => setBorrador({ ...borrador, text })} onTexto={(text) => void guardarNueva({ ...borrador, text })} />}
            </div>
          )}
        </div>
        {video && lista && (
          <div className={s.barra}>
            <button type="button" aria-label={corre ? "Pausar" : "Reproducir"} onClick={correr}>{corre ? <Pause /> : <Play />}</button>
            <div className={s.pista}>
              <input type="range" min={0} max={dura || 1} step={0.05} value={Math.min(ahora, dura || 1)} aria-label="Segundo del video" aria-valuetext={reloj(ahora)} onChange={(e) => { pausar(); irA(Number(e.target.value)); }} />
              {dura > 0 && mias.map((n) => n.t !== null && n.id !== elegida && <i key={n.id} data-color={n.color} data-hecha={Boolean(n.done) || undefined} style={{ insetInlineStart: `${entre(n.t / dura) * 100}%`, width: `${entre(Math.min(largo(n), dura - n.t) / dura) * 100}%` }} />)}
              {dura > 0 && mias.map((n, k) => n.t !== null && !(dirige && n.id === elegida) && <button key={n.id} type="button" data-color={n.color} data-hecha={Boolean(n.done) || undefined} style={{ insetInlineStart: `${entre(n.t / dura) * 100}%` }} aria-label={`Notita ${k + 1} en ${reloj(n.t)}`} title={n.text || reloj(n.t)} onClick={() => elegir(n)} />)}
              {dirige && dura > 0 && mias.filter((n) => n.id === elegida && n.t !== null).map((n) => <Tramo key={n.id} n={n} dura={dura} onVer={(t) => { pausar(); irA(t); }} onCambiar={(c) => cambiar(n, c)} />)}
            </div>
            <span translate="no">{reloj(ahora)} / {reloj(dura)}</span>
          </div>
        )}
        {mias.length > 0 && (
          <aside className={s.lista} aria-label="Notitas">
            <h3 className="font-body">{pendientes ? <><b translate="no">{pendientes}</b> <span>por corregir</span></> : <><Check /> <span>Todo corregido</span></>}</h3>
            <ol>
              {mias.map((n, k) => (
                <li key={n.id} data-color={n.color} data-elegida={n.id === elegida || undefined} data-hecha={Boolean(n.done) || undefined}>
                  <button type="button" className={s.renglon} onClick={() => elegir(n)}>
                    <b translate="no">{k + 1}</b><span>{n.text ? <span translate="no">{n.text}</span> : <em>Dibujo</em>}<small>{n.t !== null && <time translate="no">{reloj(n.t)} · {segundos(largo(n))}</time>}<span translate="no">{n.author_name}</span>{n.done && n.done_by ? <span>Corrigió <span translate="no">{n.done_by}</span></span> : null}</small></span>
                  </button>
                  {n.id !== "tmp" && <div className={s.acciones}>
                    <button type="button" aria-pressed={Boolean(n.done)} onClick={() => cambiar(n, { done: n.done ? 0 : 1 })}><Check /> {n.done ? "Corregida" : "Marcar corregida"}</button>
                    {dirige && video && n.id === elegida && n.t !== null && Math.abs(ahora - n.t) > 0.2 && <button type="button" onClick={() => cambiar(n, { t: segundo() })}><Timer /> Pasar a <span translate="no">{reloj(ahora)}</span></button>}
                    {dirige && video && n.id === elegida && n.t !== null && ahora - n.t >= MINIMO && Math.abs(ahora - n.t - largo(n)) > 0.1 && <button type="button" onClick={() => cambiar(n, { dur: centesima(ahora - n.t!) })}><Timer /> Hasta <span translate="no">{reloj(ahora)}</span></button>}
                    {dirige && <button type="button" aria-label={`Quitar notita ${k + 1}`} title="Quitar" onClick={() => borrar(n)}><Trash2 /></button>}
                  </div>}
                </li>
              ))}
            </ol>
          </aside>
        )}
      </div>
    </div>,
    document.body,
  );
}

const segundos = (d: number) => `${(Math.round(d * 10) / 10).toLocaleString("es-CO")} s`;

/** Cuándo sale y cuánto dura la notita elegida: las puntas la estiran o la acortan y el centro la corre. */
function Tramo({ n, dura, onVer, onCambiar }: { n: Nota; dura: number; onVer: (t: number) => void; onCambiar: (c: Partial<Nota>) => void }) {
  const [en, setEn] = useState<[number, number] | null>(null);
  const caja = useRef<HTMLDivElement>(null), agarre = useRef<{ px: number; de: number; a: number } | null>(null), pausa = useRef<ReturnType<typeof setTimeout> | undefined>(undefined), ultimo = useRef<[number, number] | null>(null);
  const t = Math.min(n.t!, dura), [de, a] = en || [t, Math.min(dura, t + largo(n))];
  /** Nuevo comienzo y final según lo que se agarró, sin salirse del video ni quedar muy corta. */
  const mover = (que: string, d: number, x: number, y: number): [number, number] => {
    const min = Math.min(MINIMO, dura);
    if (que === "de") return [Math.max(0, Math.min(x + d, y - min)), y];
    if (que === "a") return [x, Math.min(dura, Math.max(y + d, x + min))];
    const k = Math.max(-x, Math.min(d, dura - y));
    return [x + k, y + k];
  };
  const poner = (que: string, r: [number, number]) => { ultimo.current = r; setEn(r); onVer(que === "a" ? Math.max(r[0], r[1] - 0.05) : r[0]); };
  const guardar = () => { const r = ultimo.current; ultimo.current = null; setEn(null); if (r) onCambiar({ t: centesima(r[0]), dur: Math.max(0.2, centesima(r[1] - r[0])) }); };
  const guarda = useRef(guardar);
  useEffect(() => { guarda.current = guardar; });
  useEffect(() => () => { clearTimeout(pausa.current); if (ultimo.current) guarda.current(); }, []);
  const baja = (e: Puntero<HTMLElement>) => { if (e.button || !e.isPrimary) return; e.stopPropagation(); e.currentTarget.setPointerCapture(e.pointerId); agarre.current = { px: e.clientX, de, a }; };
  const mueve = (que: string, e: Puntero) => {
    const g = agarre.current, r = caja.current?.parentElement?.getBoundingClientRect();
    if (g && r && (ultimo.current || Math.abs(e.clientX - g.px) > 2)) poner(que, mover(que, ((e.clientX - g.px) / r.width) * dura, g.de, g.a));
  };
  const suelta = () => { agarre.current = null; guardar(); };
  const cancela = () => { agarre.current = null; ultimo.current = null; setEn(null); };
  const tecla = (que: string, e: React.KeyboardEvent) => {
    if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
    e.preventDefault();
    poner(que, mover(que, e.key === "ArrowLeft" ? -0.1 : 0.1, de, a));
    clearTimeout(pausa.current);
    pausa.current = setTimeout(() => guarda.current(), 600);
  };
  const PUNTAS: ["de" | "a", string, number][] = [["de", "Comienzo de la notita", de], ["a", "Final de la notita", a]];
  return (
    <div ref={caja} className={s.tramo} data-color={n.color} style={{ insetInlineStart: `${(de / dura) * 100}%`, width: `${((a - de) / dura) * 100}%` }}>
      <div title="Correr la notita" onPointerDown={baja} onPointerMove={(e) => mueve("todo", e)} onPointerUp={suelta} onPointerCancel={cancela} />
      {PUNTAS.map(([que, nombre, v]) => (
        <button key={que} type="button" role="slider" data-tramo data-punta={que} aria-label={nombre} title={nombre} aria-valuemin={0} aria-valuemax={Math.round(dura * 10) / 10} aria-valuenow={Math.round(v * 10) / 10} aria-valuetext={reloj(v)}
          onPointerDown={baja} onPointerMove={(e) => mueve(que, e)} onPointerUp={suelta} onPointerCancel={cancela} onKeyDown={(e) => tecla(que, e)} />
      ))}
      <output translate="no">{segundos(a - de)}</output>
    </div>
  );
}

/** Un post-it: la esquina con el punto marca el lugar; se arrastra a otra parte y se escribe ahí mismo. */
function Postit({ n, team, onPersona, numero, lienzo, elegida, edita, nueva, quieta, onElegir, onMover, onTexto, onEscribe }: {
  n: Borrador & { done?: number }; team: TeamMember[]; onPersona: (id: string) => void; numero: number; lienzo: React.RefObject<HTMLDivElement | null>; elegida: boolean; edita: boolean; nueva?: boolean; quieta?: boolean;
  onElegir?: () => void; onMover: (x: number, y: number) => void; onTexto: (t: string) => void; onEscribe?: (t: string) => void;
}) {
  const [texto, setTexto] = useState(n.text);
  const [en, setEn] = useState<[number, number] | null>(null);
  const agarre = useRef<{ x: number; y: number; px: number; py: number; movio: boolean } | null>(null), campo = useRef<HTMLTextAreaElement>(null);
  const [x, y] = en || [n.x, n.y], escribe = elegida && edita;
  useEffect(() => { if (nueva) campo.current?.focus({ preventScroll: true }); }, [nueva]);
  useEffect(() => { const c = campo.current; if (c) { c.style.height = "0"; c.style.height = Math.min(c.scrollHeight, 150) + "px"; } }, [texto, escribe]);
  const baja = (e: Puntero<HTMLDivElement>) => {
    if (quieta) return;
    e.stopPropagation();
    if (e.button || !e.isPrimary || (e.target as Element).closest("textarea")) return;
    // Sin esto, agarrar la notita quitaría el cursor del texto y la guardaría antes de tiempo.
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    agarre.current = { x, y, px: e.clientX, py: e.clientY, movio: false };
  };
  const mueve = (e: Puntero) => {
    const g = agarre.current, r = lienzo.current?.getBoundingClientRect();
    if (!g || !r || !edita) return;
    const dx = e.clientX - g.px, dy = e.clientY - g.py;
    if (!g.movio && Math.hypot(dx, dy) < 5) return;
    g.movio = true;
    setEn([fino(g.x + dx / r.width), fino(g.y + dy / r.height)]);
  };
  const suelta = () => {
    const g = agarre.current; agarre.current = null;
    if (g?.movio && en) onMover(...en); else if (g && !elegida) { setTexto(n.text); onElegir?.(); }
    setEn(null);
  };
  return (
    <div className={s.postit} data-color={n.color} data-elegida={elegida || undefined} data-hecha={Boolean(n.done) || undefined} data-izquierda={x > 0.5 || undefined} data-arriba={y > 0.5 || undefined} data-quieta={quieta || undefined}
      style={{ left: `${x * 100}%`, top: `${y * 100}%` }} onPointerDown={baja} onPointerMove={mueve} onPointerUp={suelta} onPointerCancel={() => { agarre.current = null; setEn(null); }}>
      <i />
      <div>
        <b translate="no">{n.done ? <Check aria-label="Corregida" /> : numero}</b>
        {escribe ? <TextoConMenciones campo={campo} team={team} onPersona={onPersona} value={texto} rows={1} maxLength={500} placeholder="Qué hay que corregir" aria-label="Qué hay que corregir" onValor={(v) => { setTexto(v); onEscribe?.(v); }} onBlur={() => onTexto(texto.trim())} />
          : <button type="button" onClick={(e) => { if (!e.detail) onElegir?.(); }} tabIndex={quieta ? -1 : 0}><span translate="no">{n.text || "✎"}</span></button>}
      </div>
    </div>
  );
}
