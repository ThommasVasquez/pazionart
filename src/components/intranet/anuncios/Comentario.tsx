"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { Camera, ClipboardPaste, FileText, ImagePlus, Loader2, Play, RotateCcw, Volume2, X } from "lucide-react";
import { downloadAnnouncementMedia, fetchAnnouncementMediaBlobUrl, type AnnouncementMedia } from "@/lib/intranet";
import type { useAdjuntos } from "./Adjuntos";
import Galeria, { esVisual } from "./Galeria";
import s from "./comentario.module.css";

/** Archivos que vienen en lo que se pega. Un texto copiado de Word o Excel trae también su foto: ahí manda el texto. */
export function archivosPegados(dt: DataTransfer | null): File[] {
  const files = [...(dt?.files || [])];
  return files.length && dt!.types.includes("text/html") && dt!.getData("text/plain").trim() ? [] : files;
}

/** Lo que se va a enviar con el comentario. */
export function TiraAdjuntos({ a }: { a: ReturnType<typeof useAdjuntos> }) {
  if (!a.lista.length) return null;
  return (
    <ul className={s.tira}>
      {a.lista.map((x) => (
        <li key={x.clave} data-estado={x.estado} title={x.error || x.name}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {x.vista ? <img src={x.vista} alt={x.name} /> : x.estado === "listo" && <span className={s.nombre}>{x.mime.startsWith("audio/") ? <Volume2 /> : x.mime.startsWith("video/") ? <Play /> : <FileText />}<small translate="no">{x.name}</small></span>}
          {x.estado === "subiendo" && <span className={s.tapa} role="status" aria-label="Subiendo…"><Loader2 className={s.gira} /></span>}
          {x.estado === "listo" && x.vista && x.mime.startsWith("video/") && <span className={s.tapa}><Play /></span>}
          {x.estado === "error" && <button type="button" className={s.tapa} onClick={() => a.reintentar(x)}><RotateCcw /><small>Reintentar</small></button>}
          <button type="button" className={s.quitar} aria-label={`Quitar ${x.name}`} title="Quitar" onClick={() => a.quitar(x.clave)}><X /></button>
        </li>
      ))}
    </ul>
  );
}

/** Fotos o archivos del dispositivo, cámara y portapapeles. */
export function BotonesAdjuntar({ onArchivos, onTexto, onAviso }: { onArchivos: (f: File[]) => void; onTexto: (t: string) => void; onAviso: (t: string) => void }) {
  const fotos = useRef<HTMLInputElement>(null), camara = useRef<HTMLInputElement>(null);
  const [abierta, setAbierta] = useState(false);
  const elegir = (e: React.ChangeEvent<HTMLInputElement>) => { const f = [...(e.target.files || [])]; e.target.value = ""; if (f.length) onArchivos(f); };
  const tomar = () => {
    onAviso("");
    // En el celular se abre su propia cámara; en el computador, la ventana con la cámara web.
    if (window.matchMedia("(pointer: coarse)").matches || !navigator.mediaDevices?.getUserMedia) camara.current?.click();
    else setAbierta(true);
  };
  const pegar = async () => {
    onAviso("");
    try {
      const files: File[] = [];
      let texto = "";
      for (const item of await navigator.clipboard.read()) {
        const foto = item.types.find((t) => t.startsWith("image/") && !t.includes("svg"));
        if (item.types.includes("text/plain")) texto += await (await item.getType("text/plain")).text();
        else if (foto) files.push(new File([await item.getType(foto)], `pegada.${foto.split("/")[1]}`, { type: foto }));
      }
      if (files.length) onArchivos(files);
      if (texto.trim()) onTexto(texto);
      if (!files.length && !texto.trim()) onAviso("No hay nada para pegar. Copia primero una foto o un texto.");
    } catch {
      onAviso("No se pudo leer lo copiado. Pégalo con el teclado o deja presionado el cuadro de texto.");
    }
  };
  return (
    <div className={s.botones}>
      <button type="button" aria-label="Agregar fotos o archivos" title="Agregar fotos o archivos" onClick={() => { onAviso(""); fotos.current?.click(); }}><ImagePlus /></button>
      <button type="button" aria-label="Tomar foto" title="Tomar foto" onClick={tomar}><Camera /></button>
      <button type="button" aria-label="Pegar lo copiado" title="Pegar lo copiado" onClick={() => void pegar()}><ClipboardPaste /></button>
      <input ref={fotos} type="file" hidden multiple accept="image/*,video/*,audio/*,application/pdf" onChange={elegir} />
      <input ref={camara} type="file" hidden accept="image/*" capture="environment" onChange={elegir} />
      {abierta && <Camara onFoto={(f) => { setAbierta(false); onArchivos([f]); }} onCerrar={() => setAbierta(false)} />}
    </div>
  );
}

/** Cámara del computador: se toma la foto, se mira y se usa o se repite. */
function Camara({ onFoto, onCerrar }: { onFoto: (f: File) => void; onCerrar: () => void }) {
  const caja = useRef<HTMLDialogElement>(null), video = useRef<HTMLVideoElement>(null);
  const [lista, setLista] = useState(false), [error, setError] = useState(""), [foto, setFoto] = useState<{ file: File; url: string } | null>(null);
  useEffect(() => {
    let vivo = true, flujo: MediaStream | null = null;
    const d = caja.current;
    if (d && !d.open) d.showModal();
    navigator.mediaDevices.getUserMedia({ video: { width: { ideal: 1920 }, height: { ideal: 1080 } } }).then((f) => {
      flujo = f;
      if (!vivo || !video.current) return f.getTracks().forEach((t) => t.stop());
      video.current.srcObject = f;
    }).catch((e: DOMException) => { if (vivo) setError(e.name === "NotAllowedError" ? "El navegador no tiene permiso para usar la cámara. Actívalo junto a la dirección de la página." : "No se encontró una cámara disponible."); });
    return () => { vivo = false; flujo?.getTracks().forEach((t) => t.stop()); };
  }, []);
  useEffect(() => () => { if (foto) URL.revokeObjectURL(foto.url); }, [foto]);
  const tomar = () => {
    const v = video.current!, c = document.createElement("canvas");
    c.width = v.videoWidth; c.height = v.videoHeight;
    c.getContext("2d")!.drawImage(v, 0, 0);
    c.toBlob((b) => { if (b) setFoto({ file: new File([b], "foto.jpg", { type: "image/jpeg" }), url: URL.createObjectURL(b) }); }, "image/jpeg", 0.9);
  };
  return (
    <dialog ref={caja} className={s.camara} aria-label="Tomar foto" onClose={onCerrar}>
      <div className={s.cuadro}>
        <video ref={video} autoPlay playsInline muted hidden={Boolean(foto || error)} onLoadedData={() => setLista(true)} />
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {foto && <img src={foto.url} alt="Foto tomada" />}
        {error ? <p role="alert">{error}</p> : !lista && <Loader2 className={s.gira} aria-label="Cargando" />}
      </div>
      <footer>
        <button type="button" onClick={onCerrar}>Cancelar</button>
        {foto ? <><button type="button" onClick={() => setFoto(null)}>Repetir</button><button type="button" className={s.fuerte} onClick={() => onFoto(foto.file)}>Usar foto</button></>
          : !error && <button type="button" className={s.fuerte} disabled={!lista} onClick={tomar}><Camera /> <span>Tomar foto</span></button>}
      </footer>
    </dialog>
  );
}

/** Lo que trae un comentario ya publicado. */
export function ArchivosDeComentario({ anuncio, archivos, imagen, dibujar }: {
  anuncio: string; archivos: AnnouncementMedia[];
  imagen?: (src: string, alt: string, cerrar: () => void) => ReactNode; dibujar?: (src: string, titulo: string, cerrar: () => void) => ReactNode;
}) {
  const visuales = archivos.filter(esVisual);
  return (
    <div className={s.archivos}>
      {visuales.length > 0 && <Galeria anuncio={anuncio} archivos={visuales} compacta imagen={imagen} dibujar={dibujar} />}
      {archivos.filter((f) => !esVisual(f)).map((f) => <Documento key={f.id} anuncio={anuncio} f={f} />)}
    </div>
  );
}

function Documento({ anuncio, f }: { anuncio: string; f: AnnouncementMedia }) {
  const audio = f.mime.startsWith("audio/");
  const [estado, setEstado] = useState<"" | "cargando" | "error">(""), [url, setUrl] = useState("");
  useEffect(() => () => { if (url) URL.revokeObjectURL(url); }, [url]);
  const abrir = async () => {
    setEstado("cargando");
    try {
      if (audio) setUrl(await fetchAnnouncementMediaBlobUrl(anuncio, f.id));
      else await downloadAnnouncementMedia(anuncio, f.name, f.id);
      setEstado("");
    } catch { setEstado("error"); }
  };
  if (url) return <audio src={url} controls autoPlay aria-label={f.name} />;
  return (
    <button type="button" className={s.documento} onClick={() => void abrir()}>
      {estado === "cargando" ? <Loader2 className={s.gira} /> : audio ? <Volume2 /> : <FileText />}
      <span translate="no">{f.name}</span><small>{estado === "error" ? "No se pudo cargar. Toca para reintentar." : audio ? "Escuchar" : "Descargar"}</small>
    </button>
  );
}
