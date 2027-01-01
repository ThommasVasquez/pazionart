"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { ChevronLeft, ChevronRight, Download, Loader2, PenLine, Play, X } from "lucide-react";
import { downloadAnnouncementMedia, fetchAnnouncementMediaBlobUrl, type AnnouncementMedia } from "@/lib/intranet";
import s from "./galeria.module.css";

export const esVisual = (f: AnnouncementMedia) => f.mime.startsWith("image/") || f.mime.startsWith("video/");
const esVideo = (f: AnnouncementMedia) => f.mime.startsWith("video/");

/** De dónde salen los archivos que se ven en grande. */
export interface Fuente { traer: (anuncio: string, id?: string, miniatura?: boolean) => Promise<string>; bajar: (anuncio: string, nombre: string, id?: string) => Promise<void> }
const ANUNCIO: Fuente = { traer: fetchAnnouncementMediaBlobUrl, bajar: downloadAnnouncementMedia };

/** Dirección temporal de un archivo del anuncio. `null` mientras carga; "" si no se pudo. */
function useArchivo(anuncio: string, id: string | undefined, miniatura: boolean, pedir: boolean, fuente = ANUNCIO) {
  const clave = `${id}/${miniatura}`;
  const [d, setD] = useState<{ clave: string; url: string } | null>(null);
  useEffect(() => {
    if (!pedir) return;
    let vivo = true, hecho = "";
    fuente.traer(anuncio, id, miniatura).then((url) => { hecho = url; if (vivo) setD({ clave, url }); else URL.revokeObjectURL(url); }, () => { if (vivo) setD({ clave, url: "" }); });
    return () => { vivo = false; if (hecho) URL.revokeObjectURL(hecho); };
  }, [anuncio, id, miniatura, pedir, clave, fuente]);
  return d?.clave === clave ? d.url : null;
}

/** Varias fotos y videos en mosaico: se ven hasta cinco y el último dice cuántos faltan. Tocar uno lo abre en grande. */
export default function Galeria({ anuncio, archivos, compacta = false, imagen, dibujar }: {
  anuncio: string; archivos: AnnouncementMedia[]; compacta?: boolean;
  /** Cómo mostrar una foto en grande (por ejemplo, con zoom). */
  imagen?: (src: string, alt: string, cerrar: () => void) => ReactNode;
  /** Responder a una foto dibujando encima. */
  dibujar?: (src: string, titulo: string, cerrar: () => void) => ReactNode;
}) {
  const [abierta, setAbierta] = useState<number | null>(null);
  const caja = useRef<HTMLDivElement>(null);
  const [cerca, setCerca] = useState(false);
  useEffect(() => {
    if (!caja.current) return;
    const o = new IntersectionObserver((e) => { if (e.some((x) => x.isIntersecting)) { setCerca(true); o.disconnect(); } }, { rootMargin: "400px" });
    o.observe(caja.current);
    return () => o.disconnect();
  }, []);
  const ver = archivos.slice(0, 5), faltan = archivos.length - ver.length;
  return (
    <div ref={caja} className={s.caja} onClick={(e) => e.stopPropagation()} onKeyDown={(e) => e.stopPropagation()}>
      <div className={`${s.mosaico} ${compacta ? s.compacta : ""}`} data-n={ver.length}>
        {ver.map((f, i) => (
          <button key={f.id || i} type="button" className={s.pieza} aria-label={`${esVideo(f) ? "Ver video" : "Ver foto"} ${i + 1} de ${archivos.length}`} onClick={() => setAbierta(i)}>
            <Miniatura anuncio={anuncio} f={f} pedir={cerca} />
            {i === ver.length - 1 && faltan > 0 ? <span className={`${s.sobre} ${s.mas}`} translate="no">+{faltan}</span> : esVideo(f) && <span className={s.sobre}><span className={s.play}><Play /></span></span>}
          </button>
        ))}
      </div>
      {abierta !== null && <Visor anuncio={anuncio} archivos={archivos} inicio={abierta} onCerrar={() => setAbierta(null)} imagen={imagen} dibujar={dibujar} />}
    </div>
  );
}

function Miniatura({ anuncio, f, pedir }: { anuncio: string; f: AnnouncementMedia; pedir: boolean }) {
  // Un video sin miniatura no se descarga entero solo para el mosaico.
  const hay = Boolean(f.thumb) || !esVideo(f);
  const url = useArchivo(anuncio, f.id, Boolean(f.thumb), pedir && hay);
  // eslint-disable-next-line @next/next/no-img-element
  return url ? <img src={url} alt={f.name} /> : !hay || url === "" ? <span className={s.falta} style={{ placeItems: "end center" }}>{f.name}</span> : null;
}

export function Visor({ anuncio, archivos, inicio, onCerrar, imagen, dibujar, fuente = ANUNCIO }: {
  fuente?: Fuente;
  anuncio: string; archivos: AnnouncementMedia[]; inicio: number; onCerrar: () => void;
  imagen?: (src: string, alt: string, cerrar: () => void) => ReactNode; dibujar?: (src: string, titulo: string, cerrar: () => void) => ReactNode;
}) {
  const [i, setI] = useState(inicio);
  const [dibujo, setDibujo] = useState("");
  const caja = useRef<HTMLDivElement>(null), toque = useRef<[number, number] | null>(null);
  const n = archivos.length, f = archivos[i], url = useArchivo(anuncio, f.id, false, true, fuente), ir = (d: number) => setI((v) => (v + d + n) % n);
  const acciones = useRef({ onCerrar, ir });
  useEffect(() => { acciones.current = { onCerrar, ir }; });
  useEffect(() => {
    if (dibujo) return;
    const antes = document.activeElement as HTMLElement | null;
    caja.current?.focus();
    const tecla = (e: KeyboardEvent) => {
      if (e.key === "Escape") acciones.current.onCerrar();
      // En un video las flechas adelantan o atrasan.
      else if ((e.key === "ArrowLeft" || e.key === "ArrowRight") && !(e.target instanceof HTMLVideoElement)) acciones.current.ir(e.key === "ArrowLeft" ? -1 : 1);
      else if (e.key === "Tab") {
        const b = [...(caja.current?.querySelectorAll<HTMLElement>("button, video") || [])], pos = b.indexOf(document.activeElement as HTMLElement);
        e.preventDefault();
        b[(pos + (e.shiftKey ? -1 : 1) + b.length) % b.length]?.focus();
      } else return;
      e.stopPropagation();
    };
    window.addEventListener("keydown", tecla, true);
    const suelto = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { window.removeEventListener("keydown", tecla, true); document.body.style.overflow = suelto; antes?.focus?.(); };
  }, [dibujo]);
  if (dibujo && dibujar) return <>{dibujar(dibujo, f.name, () => setDibujo(""))}</>;
  return createPortal(
    <div ref={caja} tabIndex={-1} role="dialog" aria-modal="true" aria-label="Fotos y videos" data-menu className={s.visor} style={{ outline: "none" }} onClick={(e) => e.stopPropagation()}>
      <header>
        <button type="button" aria-label="Cerrar" onClick={onCerrar}><X /></button>
        <p aria-live="polite"><b translate="no">{i + 1} / {n}</b></p>
        {dibujar && url && !esVideo(f) && <button type="button" onClick={() => setDibujo(url)}><PenLine /> <span>Dibujar</span></button>}
        <button type="button" aria-label="Descargar" title="Descargar" onClick={() => void fuente.bajar(anuncio, f.name, f.id).catch(() => {})}><Download /></button>
      </header>
      <div className={s.escena}
        onTouchStart={(e) => { toque.current = e.touches.length === 1 ? [e.touches[0].clientX, e.touches[0].clientY] : null; }}
        onTouchEnd={(e) => {
          const t = toque.current, c = e.changedTouches[0];
          toque.current = null;
          if (t && Math.abs(c.clientX - t[0]) > 60 && Math.abs(c.clientX - t[0]) > 1.5 * Math.abs(c.clientY - t[1])) ir(c.clientX < t[0] ? 1 : -1);
        }}>
        {url === null ? <Loader2 className={s.gira} aria-label="Cargando" /> : !url ? <p>No se pudo cargar el archivo.</p>
          : esVideo(f) ? <video key={url} src={url} controls autoPlay playsInline />
          // eslint-disable-next-line @next/next/no-img-element
          : imagen ? <div key={url} className={s.zoom}>{imagen(url, f.name, onCerrar)}</div> : <img key={url} src={url} alt={f.name} />}
        {n > 1 && <><button type="button" className={`${s.lado} ${s.antes}`} aria-label="Anterior" onClick={() => ir(-1)}><ChevronLeft /></button>
        <button type="button" className={`${s.lado} ${s.luego}`} aria-label="Siguiente" onClick={() => ir(1)}><ChevronRight /></button></>}
      </div>
    </div>,
    document.body,
  );
}
