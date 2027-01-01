"use client";

import { useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, FileText, Loader2, Paperclip, Play, RotateCcw, Volume2, X } from "lucide-react";
import { fetchAnnouncementMediaBlobUrl, intranetFetch, type AnnouncementMedia } from "@/lib/intranet";
import s from "./galeria.module.css";

export const MAX_ADJUNTOS = 10;
const MAX_BYTES = 25 * 1024 * 1024;
const TIPOS = /^(image|video|audio)\/|^application\/pdf$/;

interface Adjunto { clave: string; id?: string; name: string; mime: string; vista: string; estado: "subiendo" | "listo" | "error"; file?: File; error?: string }

/** Miniatura JPEG de una foto o del comienzo de un video. `null` si el navegador no puede leerlo. */
async function miniatura(file: File): Promise<Blob | null> {
  const video = file.type.startsWith("video/");
  if (!video && !file.type.startsWith("image/")) return null;
  const url = URL.createObjectURL(file);
  try {
    const el = await new Promise<HTMLImageElement | HTMLVideoElement>((ok, mal) => {
      const tarde = setTimeout(() => mal(new Error("tarde")), 10_000), listo = (e: HTMLImageElement | HTMLVideoElement) => { clearTimeout(tarde); ok(e); };
      if (video) {
        const v = document.createElement("video");
        v.muted = true; v.playsInline = true; v.preload = "auto";
        v.onloadeddata = () => { v.onseeked = () => listo(v); v.currentTime = Math.min(1, (v.duration || 0) / 3); };
        v.onerror = () => mal(new Error("video"));
        v.src = url;
        v.load();
      } else {
        const i = new Image();
        i.onload = () => listo(i);
        i.onerror = () => mal(new Error("foto"));
        i.src = url;
      }
    });
    const w = el instanceof HTMLVideoElement ? el.videoWidth : el.naturalWidth, h = el instanceof HTMLVideoElement ? el.videoHeight : el.naturalHeight, k = Math.min(1, 1280 / Math.max(w, h));
    const c = document.createElement("canvas");
    c.width = Math.max(1, Math.round(w * k)); c.height = Math.max(1, Math.round(h * k));
    const g = c.getContext("2d")!;
    g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height);
    g.drawImage(el, 0, 0, c.width, c.height);
    return await new Promise<Blob | null>((r) => c.toBlob(r, "image/jpeg", 0.82));
  } catch {
    return null;
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** Los archivos del anuncio que se está escribiendo: cada uno se sube apenas se elige. */
export function useAdjuntos() {
  const [lista, setLista] = useState<Adjunto[]>([]);
  const [aviso, setAviso] = useState("");
  const vistas = useRef<string[]>([]), cola = useRef<Promise<unknown>[]>([Promise.resolve(), Promise.resolve()]), turno = useRef(0), serie = useRef(0);
  useEffect(() => { const v = vistas.current; return () => v.forEach((u) => URL.revokeObjectURL(u)); }, []);
  const poner = (clave: string, c: Partial<Adjunto>) => setLista((l) => l.map((a) => (a.clave === clave ? { ...a, ...c } : a)));
  const ver = (b: Blob) => { const u = URL.createObjectURL(b); vistas.current.push(u); return u; };

  const subir = (clave: string, file: File) => {
    // De a dos, para no ahogar la conexión del celular.
    const k = turno.current++ % 2;
    cola.current[k] = cola.current[k].then(async () => {
      try {
        const mini = await miniatura(file), form = new FormData();
        if (mini) poner(clave, { vista: ver(mini) });
        form.append("file", file);
        if (mini) form.append("thumb", mini, "miniatura.jpg");
        const r = await intranetFetch<{ file: { id: string } }>("/api/announcements/files", { method: "POST", body: form });
        poner(clave, { id: r.file.id, estado: "listo", file: undefined });
      } catch (e) {
        poner(clave, { estado: "error", error: e instanceof Error ? e.message : "No se pudo subir." });
      }
    });
  };
  const agregar = (files: File[]) => {
    const sirven = files.filter((f) => TIPOS.test(f.type) && !f.type.includes("svg") && f.size > 0 && f.size <= MAX_BYTES), caben = sirven.slice(0, MAX_ADJUNTOS - lista.length);
    setAviso(sirven.length < files.length ? "Solo fotos, videos, audios o PDF de menos de 25 MB." : caben.length < sirven.length ? "Son máximo 10 archivos." : "");
    const nuevos = caben.map((file): Adjunto => ({ clave: `n${serie.current++}`, name: file.name, mime: file.type, vista: "", estado: "subiendo", file }));
    setLista((l) => [...l, ...nuevos]);
    nuevos.forEach((a) => subir(a.clave, a.file!));
  };
  return {
    lista, aviso, agregar,
    quitar: (clave: string) => { setAviso(""); setLista((l) => l.filter((a) => a.clave !== clave)); },
    mover: (i: number, d: number) => setLista((l) => { const n = [...l]; [n[i], n[i + d]] = [n[i + d], n[i]]; return n; }),
    reintentar: (a: Adjunto) => { if (a.file) { poner(a.clave, { estado: "subiendo", error: "" }); subir(a.clave, a.file); } },
    /** Empieza de cero, o con los archivos que ya tiene el anuncio que se va a editar. */
    poner: (anuncio?: string, archivos: AnnouncementMedia[] = []) => {
      setAviso("");
      setLista(archivos.map((f, i) => ({ clave: `v${serie.current++}-${i}`, id: f.id, name: f.name, mime: f.mime, vista: "", estado: "listo" })));
      if (anuncio) archivos.forEach((f) => {
        if (!f.thumb && !f.mime.startsWith("image/")) return;
        fetchAnnouncementMediaBlobUrl(anuncio, f.id, Boolean(f.thumb)).then((u) => { vistas.current.push(u); setLista((l) => l.map((a) => (a.id === f.id ? { ...a, vista: u } : a))); }, () => {});
      });
    },
    subiendo: lista.some((a) => a.estado === "subiendo"),
    fallo: lista.some((a) => a.estado === "error"),
    ids: lista.map((a) => a.id).filter(Boolean) as string[],
  };
}

export default function Adjuntos({ a }: { a: ReturnType<typeof useAdjuntos> }) {
  const [encima, setEncima] = useState(false);
  const { lista } = a;
  return (
    <div className={s.adjuntos}>
      {lista.map((x, i) => (
        <div key={x.clave} className={s.adjunto} data-estado={x.estado}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {x.vista && <img src={x.vista} alt={x.name} />}
          {x.estado === "subiendo" ? <div className={s.ficha} role="status"><Loader2 className={s.gira} /><span>Subiendo…</span></div>
            : x.estado === "error" ? <div className={s.ficha} role="alert"><span>{x.error}</span><button type="button" onClick={() => a.reintentar(x)} style={{ display: "inline-flex", gap: 6, minHeight: 36, alignItems: "center", fontWeight: 700, cursor: "pointer" }}><RotateCcw /> Reintentar</button></div>
            : x.mime.startsWith("video/") ? <div className={s.ficha} style={{ background: "none" }}><span className={s.play} style={{ display: "grid" }}><Play /></span>{!x.vista && <span>{x.name}</span>}</div>
            : !x.vista && <div className={s.ficha}>{x.mime.startsWith("audio/") ? <Volume2 /> : <FileText />}<span>{x.name}</span></div>}
          <button type="button" className={s.quitar} aria-label={`Quitar ${x.name}`} title="Quitar" onClick={() => a.quitar(x.clave)}><X /></button>
          {lista.length > 1 && (
            <div className={s.acciones}>
              <button type="button" disabled={i === 0} aria-label={`Poner antes: ${x.name}`} title="Poner antes" onClick={() => a.mover(i, -1)}><ChevronLeft /></button>
              <button type="button" disabled={i === lista.length - 1} aria-label={`Poner después: ${x.name}`} title="Poner después" onClick={() => a.mover(i, 1)}><ChevronRight /></button>
            </div>
          )}
        </div>
      ))}
      {lista.length < MAX_ADJUNTOS && (
        <label className={`${s.agregar} ${lista.length ? "" : s.solo}`} data-encima={encima || undefined}
          onDragOver={(e) => { if (e.dataTransfer.types.includes("Files")) { e.preventDefault(); setEncima(true); } }} onDragLeave={() => setEncima(false)}
          onDrop={(e) => { e.preventDefault(); setEncima(false); a.agregar([...e.dataTransfer.files]); }}>
          <Paperclip className="w-4 h-4" />
          <span>{lista.length ? "Agregar más" : "Elige varias fotos, videos, audios o PDF, o arrástralos aquí"}</span>
          <input type="file" multiple accept="image/*,video/*,audio/*,application/pdf" onChange={(e) => { a.agregar([...(e.target.files || [])]); e.target.value = ""; }} />
        </label>
      )}
      {a.aviso && <p className={s.solo} role="alert" style={{ fontSize: "0.875rem", fontWeight: 600 }}>{a.aviso}</p>}
    </div>
  );
}
