"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { ChevronLeft, ChevronRight, FileText, ImagePlus, Images, Link2, Loader2, Play, Plus, RotateCcw, Search, StickyNote, Volume2, X } from "lucide-react";
import { contentPreviewType, downloadContentAsset, intranetFetch, type ContentAssetItem, type TeamMember, type SocialAsset } from "@/lib/intranet";
import { loadThumb } from "@/lib/contentThumbs";
import { useLinkPreview } from "../messages/LinkCard";
import p from "../paginas/paginas.module.css";
import Revision from "./Revision";
import s from "./archivos.module.css";

export interface Subida { clave: string; pieza: string; nombre: string; avance: number; error?: string; file: File; titulo: string; id?: string }
export const MAX_ARCHIVOS = 20;
const tipo = (a: SocialAsset) => contentPreviewType(a).kind;
const nombreDe = (a: SocialAsset) => a.file_name || a.title;
const sitio = (u: string) => { try { return new URL(u).hostname.replace(/^www\./, ""); } catch { return u; } };
const esFotoDirecta = (u: string) => /^https:\/\/[^?#]+\.(jpe?g|png|webp|gif|avif)([?#]|$)/i.test(u);
const esVisual = (a: SocialAsset) => ["image", "video"].includes(tipo(a));

/** Miniatura que llena su cuadro. Un enlace muestra la foto de su vista previa; si no tiene, el título o el nombre del sitio. */
function Mini({ a, sinTexto }: { a: SocialAsset; sinTexto?: boolean }) {
  const caja = useRef<HTMLSpanElement>(null);
  const k = tipo(a), directa = k === "link" && esFotoDirecta(a.external_url || "") ? a.external_url! : "";
  const [url, setUrl] = useState<string | null>(null);
  const [lista, setLista] = useState(k === "link");
  const [cerca, setCerca] = useState(false);
  const tarjeta = useLinkPreview(cerca && k === "link" && !directa ? a.external_url : null, undefined, 0, "social");
  const ultimo = useRef(a);
  useEffect(() => { ultimo.current = a; });
  useEffect(() => {
    if (!caja.current) return;
    let vivo = true;
    const o = new IntersectionObserver((e) => {
      if (!e.some((x) => x.isIntersecting)) return;
      o.disconnect();
      if (k === "link") { setCerca(true); return; }
      void loadThumb(ultimo.current).then((u) => { if (vivo) { setUrl(u); setLista(true); } });
    }, { rootMargin: "300px" });
    o.observe(caja.current);
    return () => { vivo = false; o.disconnect(); };
  }, [a.id, k]);
  const ver = url ?? (directa || tarjeta?.image || ""), Icono = k === "link" ? Link2 : k === "video" ? Play : k === "audio" ? Volume2 : FileText;
  return (
    <span ref={caja} className={s.mini} data-cargando={!lista || undefined}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {ver && <img src={ver} alt={a.title} draggable={false} referrerPolicy="no-referrer" onError={() => setUrl("")} />}
      {ver ? (k === "video" || tarjeta?.video) && <i className={s.play}><Play /></i> : lista && <span className={s.sin}><Icono />{!sinTexto && <span>{k === "link" ? tarjeta?.title || sitio(a.external_url || "") : nombreDe(a)}</span>}</span>}
    </span>
  );
}

/** Un enlace de la pieza: con vista previa ocupa todo el ancho (foto, título, texto y sitio); sin ella, un cuadro. */
function Enlace({ a, children }: { a: SocialAsset; children: ReactNode }) {
  const url = a.external_url || "", tarjeta = useLinkPreview(esFotoDirecta(url) ? null : url, undefined, 0, "social");
  return (
    <div className={`${s.cuadro} ${tarjeta ? s.tarjeta : ""}`}>
      <a href={url || "#"} target="_blank" rel="noopener noreferrer" aria-label={`Abrir enlace: ${sitio(url)}`}>
        <Mini a={a} sinTexto={Boolean(tarjeta)} />
        {tarjeta && <span className={s.datos} translate="no"><b>{tarjeta.title}</b>{tarjeta.description && <span>{tarjeta.description}</span>}<small><Link2 /> {sitio(url)}</small></span>}
      </a>
      {children}
    </div>
  );
}

/** Las fotos y videos de una pieza, en mosaico, dentro de su tarjeta del calendario. */
export function Portada({ assets }: { assets: SocialAsset[] }) {
  const ver = assets.slice(0, 4), faltan = assets.length - ver.length;
  return <span className={s.portada} data-n={ver.length}>{ver.map((a, i) => <span key={a.id}><Mini a={a} sinTexto={ver.length > 1} />{faltan > 0 && i === 3 && <b translate="no">+{faltan}</b>}</span>)}</span>;
}

/** Fotos y videos de la pieza: subir, poner un enlace o elegir de la biblioteca. */
export default function Archivos({ pieza, team, dirige, assets, subidas, sube, onRevisado, onSubir, onReintentar, onDescartar, onEnlace, onCambiar }: {
  team: TeamMember[]; pieza: string; /** Escribe notas de revisión. */ dirige: boolean; onRevisado: () => void; assets: SocialAsset[]; subidas: Subida[]; /** Su cuenta puede subir a la biblioteca. */ sube: boolean;
  onSubir: (f: File[]) => void; onReintentar: (x: Subida) => void; onDescartar: (clave: string) => void;
  onEnlace: (url: string) => Promise<boolean>; onCambiar: (c: Record<string, unknown>) => Promise<void>;
}) {
  const [modo, setModo] = useState<"" | "enlace" | "biblioteca">("");
  const [enlace, setEnlace] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [encima, setEncima] = useState(false);
  const [abierta, setAbierta] = useState("");
  const visuales = assets.filter(esVisual), notas = visuales.reduce((n, a) => n + (a.notes || 0), 0);
  const mover = (i: number, d: number) => { const l = assets.map((a) => a.id); [l[i], l[i + d]] = [l[i + d], l[i]]; void onCambiar({ assetOrder: l }); };
  const poner = async () => {
    if (!enlace.trim() || enviando) return;
    setEnviando(true);
    if (await onEnlace(enlace.trim())) { setEnlace(""); setModo(""); }
    setEnviando(false);
  };
  return (
    <section className={s.archivos} data-lugar="archivos" aria-label="Fotos y videos" data-encima={encima || undefined}
      onDragOver={(e) => { if (sube && e.dataTransfer.types.includes("Files")) { e.preventDefault(); setEncima(true); } }} onDragLeave={() => setEncima(false)}
      onDrop={(e) => { setEncima(false); if (sube && e.dataTransfer.files.length) { e.preventDefault(); onSubir([...e.dataTransfer.files]); } }}>
      <h3>Fotos y videos</h3>
      {(assets.length > 0 || subidas.length > 0) && (
        <div className={s.cuadros}>
          {assets.map((a, i) => {
            const botones = (
              <>
                {Boolean(a.notes) && <span className={s.notas} title="Notitas por corregir"><StickyNote /><b translate="no">{a.notes}</b></span>}
                <button type="button" className={`${s.boton} ${s.quitar}`} aria-label={`Quitar ${nombreDe(a)}`} title="Quitar de la pieza (sigue en la biblioteca)" onClick={() => void onCambiar({ removeAsset: a.id })}><X /></button>
                {i > 0 && <button type="button" className={`${s.boton} ${s.antes}`} aria-label={`Poner antes: ${nombreDe(a)}`} title="Poner antes" onClick={() => mover(i, -1)}><ChevronLeft /></button>}
                {i < assets.length - 1 && <button type="button" className={`${s.boton} ${s.luego}`} aria-label={`Poner después: ${nombreDe(a)}`} title="Poner después" onClick={() => mover(i, 1)}><ChevronRight /></button>}
              </>
            );
            if (tipo(a) === "link") return <Enlace key={a.id} a={a}>{botones}</Enlace>;
            return (
              <div key={a.id} className={s.cuadro}>
                <button type="button" className={s.abre} data-archivo={esVisual(a) ? a.id : undefined} aria-label={`Ver ${nombreDe(a)}`} onClick={() => { if (esVisual(a)) setAbierta(a.id); else void downloadContentAsset({ id: a.id, title: a.title, file_name: a.file_name } as ContentAssetItem).catch(() => {}); }}><Mini a={a} /></button>
                {botones}
              </div>
            );
          })}
          {subidas.map((x) => (
            <div key={x.clave} className={`${s.cuadro} ${s.subida}`}>
              {x.error ? <div role="alert"><span>{x.error}</span><button type="button" onClick={() => onReintentar(x)}><RotateCcw /> Reintentar</button></div>
                : <div><Loader2 className={p.gira} /><span>{x.nombre}</span><progress max={1} value={x.avance} aria-label={`Subiendo ${x.nombre}`} /></div>}
              {x.error && <button type="button" className={`${s.boton} ${s.quitar}`} aria-label={`Quitar ${x.nombre}`} onClick={() => onDescartar(x.clave)}><X /></button>}
            </div>
          ))}
        </div>
      )}
      {visuales.length > 0 && (dirige || notas > 0) && <button type="button" className={`${p.borde} ${s.revisar}`} onClick={() => setAbierta((visuales.find((a) => a.notes) || visuales[0]).id)}><StickyNote /> {notas ? <span>Ver notitas por corregir</span> : <span>Dibujar y pegar notitas</span>}{notas > 0 && <b translate="no">{notas}</b>}</button>}
      <div className={s.opciones}>
        {sube && <label className={p.borde}><ImagePlus /> Subir foto o video<input type="file" multiple accept="image/*,video/*,.heic,.heif" onChange={(e) => { const f = [...(e.target.files || [])]; e.target.value = ""; if (f.length) onSubir(f); }} /></label>}
        {sube && <button type="button" className={p.borde} aria-pressed={modo === "enlace"} onClick={() => setModo(modo === "enlace" ? "" : "enlace")}><Link2 /> Enlace</button>}
        <button type="button" className={p.borde} aria-pressed={modo === "biblioteca"} onClick={() => setModo(modo === "biblioteca" ? "" : "biblioteca")}><Images /> Biblioteca</button>
      </div>
      {modo === "enlace" && (
        <form className={s.enlace} onSubmit={(e) => { e.preventDefault(); void poner(); }}>
          <input type="url" autoFocus required value={enlace} maxLength={2000} placeholder="https://" aria-label="Enlace de la foto o el video" onChange={(e) => setEnlace(e.target.value)} />
          <button type="submit" className={p.borde} disabled={enviando}>{enviando ? <Loader2 className={p.gira} /> : <Plus />} Añadir</button>
        </form>
      )}
      {modo === "biblioteca" && <Elegir puestos={assets.map((a) => a.id)} onCambiar={onCambiar} />}
      {abierta && visuales.length > 0 && <Revision pieza={pieza} team={team} assets={visuales} inicio={abierta} dirige={dirige} onCerrar={() => setAbierta("")} onCambio={onRevisado} />}
    </section>
  );
}

const HAY = 48;
/** Lo que ya está en la biblioteca, lo más nuevo primero. Tocar pone o quita. */
function Elegir({ puestos, onCambiar }: { puestos: string[]; onCambiar: (c: Record<string, unknown>) => Promise<void> }) {
  const [todo, setTodo] = useState<ContentAssetItem[] | null>(null);
  const [error, setError] = useState("");
  const [busca, setBusca] = useState("");
  useEffect(() => {
    let vivo = true;
    intranetFetch<{ assets: ContentAssetItem[] }>("/api/content/overview").then((d) => vivo && setTodo([...(d.assets || [])].sort((a, b) => b.created_at.localeCompare(a.created_at))), (e) => vivo && setError((e as Error).message));
    return () => { vivo = false; };
  }, []);
  if (error) return <p className={p.error} role="alert">{error}</p>;
  if (!todo) return <p role="status"><Loader2 className={p.gira} aria-label="Cargando" /></p>;
  const q = busca.trim().toLowerCase(), hallados = todo.filter((a) => !q || `${a.title} ${a.file_name} ${a.tags}`.toLowerCase().includes(q));
  return (
    <div className={s.elegir}>
      <label><Search /><input type="search" value={busca} placeholder="Buscar en la biblioteca" aria-label="Buscar en la biblioteca" onChange={(e) => setBusca(e.target.value)} /></label>
      {!hallados.length && <p>No hay nada con ese nombre.</p>}
      <div>
        {hallados.slice(0, HAY).map((a) => {
          const ya = puestos.includes(a.id);
          return <button key={a.id} type="button" aria-pressed={ya} title={a.title} onClick={() => void onCambiar(ya ? { removeAsset: a.id } : { addAssets: [a.id] })}><Mini a={a} sinTexto /><small>{a.title}</small></button>;
        })}
      </div>
      {hallados.length > HAY && <p>Hay más: escribe el nombre para encontrarlo.</p>}
    </div>
  );
}
