"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Camera, Download, ExternalLink, FileText, Film, History, Image as ImageIcon, Link2, Loader2, Paperclip, Trash2, ZoomIn } from "lucide-react";
import ImageViewer from "./ImageViewer";
import { getApiBase, getStoredToken, intranetFetch } from "@/lib/intranet";

export type AttachmentKind = "employee" | "novelty" | "payee" | "maintenance" | "purchase" | "compliance" | "sst" | "credential" | "escnna" | "task";

interface Attachment {
  id: string;
  fileName: string;
  mime: string;
  sizeBytes: number;
  note: string;
  createdAt: string;
  createdByName: string;
  deletedAt: string | null;
  deletedByName: string;
  linkUrl: string | null;
  canDelete: boolean;
}

const auth = () => ({ Authorization: `Bearer ${getStoredToken() || ""}` });

function when(iso: string) {
  return new Date(iso).toLocaleString("es-CO", { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit", timeZone: "America/Bogota" });
}

function size(n: number) {
  return n >= 1024 * 1024 ? `${(n / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`;
}

/** Fotos más livianas antes de subir (y las HEIC del iPhone pasan a JPG). */
async function shrink(file: File): Promise<{ body: Blob; name: string }> {
  if (!file.type.startsWith("image/") || file.type === "image/gif" || file.type === "image/svg+xml") return { body: file, name: file.name };
  try {
    const bmp = await createImageBitmap(file);
    const scale = Math.min(1, 2200 / Math.max(bmp.width, bmp.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bmp.width * scale);
    canvas.height = Math.round(bmp.height * scale);
    canvas.getContext("2d")?.drawImage(bmp, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob>((res, rej) => canvas.toBlob((b) => (b ? res(b) : rej(new Error("No se pudo leer la foto."))), "image/jpeg", 0.85));
    return { body: blob, name: file.name.replace(/\.[^.]+$/, "") + ".jpg" };
  } catch {
    return { body: file, name: file.name };
  }
}

/** Sube un archivo como adjunto de un registro (misma ruta que el panel de Archivos). */
export async function uploadAttachment(kind: AttachmentKind, entityId: string, file: File, note = "") {
  const { body, name } = await shrink(file);
  if (body.size > 15 * 1024 * 1024) throw new Error(`«${file.name}» pesa más de 15 MB.`);
  const res = await fetch(`${getApiBase()}/api/attachments?kind=${kind}&id=${encodeURIComponent(entityId)}&name=${encodeURIComponent(name)}&note=${encodeURIComponent(note)}`, {
    method: "POST",
    headers: auth(),
    body,
  });
  const data = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
  if (!res.ok || !data.ok) throw new Error(data.error || `No se pudo subir «${file.name}».`);
}

/** Imagen de un adjunto como dirección temporal, para verla dentro de la intranet. */
async function attachmentUrl(id: string) {
  const res = await fetch(`${getApiBase()}/api/attachments/${id}/file`, { headers: auth() });
  if (!res.ok) throw new Error("No se pudo abrir el archivo.");
  return URL.createObjectURL(await res.blob());
}

/** Los formatos que el navegador muestra; una HEIC sin convertir se sigue descargando. */
const isViewable = (mime: string) => /^image\/(jpe?g|png|webp|gif|avif|bmp|svg\+xml)$/i.test(mime);

export async function openAttachment(a: { id: string; fileName: string; mime: string }) {
  const inline = /^(application\/pdf|image\/)/.test(a.mime);
  const win = inline ? window.open("", "_blank") : null;
  const res = await fetch(`${getApiBase()}/api/attachments/${a.id}/file`, { headers: auth() });
  if (!res.ok) {
    win?.close();
    window.alert("No se pudo abrir el archivo.");
    return;
  }
  const url = URL.createObjectURL(await res.blob());
  if (inline && win) win.location.href = url;
  else {
    const link = document.createElement("a");
    link.href = url;
    link.download = a.fileName;
    link.click();
  }
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}

/** Cuántos adjuntos tiene cada registro de una lista (para mostrar el clip con el número). */
export function useAttachmentCounts(kind: AttachmentKind, ids: string[], tick = 0) {
  const [counts, setCounts] = useState<Record<string, number>>({});
  const key = ids.slice(0, 300).join(",");
  useEffect(() => {
    if (!key) return;
    let active = true;
    intranetFetch<{ counts: Record<string, number> }>(`/api/attachments/counts?kind=${kind}&ids=${encodeURIComponent(key)}`)
      .then((d) => active && setCounts(d.counts || {}))
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [kind, key, tick]);
  return counts;
}

/**
 * Archivos de un registro: subir (archivo o foto), abrir y quitar. Quitar solo los oculta:
 * el original y quién lo quitó quedan en el historial.
 */
export default function Attachments({
  kind,
  entityId,
  isLight,
  title = "Archivos",
  hint,
  onChange,
  allowLinks = false,
  accept = "application/pdf,image/*,.doc,.docx,.xls,.xlsx,.csv,.txt",
}: {
  kind: AttachmentKind;
  entityId: string;
  isLight: boolean;
  title?: string;
  hint?: string;
  onChange?: () => void;
  allowLinks?: boolean;
  accept?: string;
}) {
  const [items, setItems] = useState<Attachment[] | null>(null);
  const [canEdit, setCanEdit] = useState(false);
  const [note, setNote] = useState("");
  const [linkInput, setLinkInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showDeleted, setShowDeleted] = useState(false);
  const [photo, setPhoto] = useState<{ src: string; name: string } | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const camRef = useRef<HTMLInputElement>(null);
  const muted = isLight ? "text-[#1A2219]/60" : "text-[#F5F2ED]/55";
  const box = isLight ? "border-[#1A2219]/10 bg-[#1A2219]/[0.03]" : "border-[#8D996E]/15 bg-[#0F150E]/60";
  const field = isLight ? "bg-white border-[#1A2219]/15 text-[#1A2219]" : "bg-[#0F150E] border-[#8D996E]/20 text-[#F5F2ED]";

  const load = useCallback(() => {
    intranetFetch<{ items: Attachment[]; canEdit: boolean }>(`/api/attachments?kind=${kind}&id=${encodeURIComponent(entityId)}`)
      .then((d) => {
        setItems(d.items);
        setCanEdit(d.canEdit);
      })
      .catch((e: Error) => {
        setItems([]);
        setError(e.message);
      });
  }, [kind, entityId]);
  useEffect(load, [load]);

  const upload = async (files: FileList | null) => {
    if (!files?.length) return;
    setBusy(true);
    setError(null);
    try {
      for (const file of Array.from(files)) {
        await uploadAttachment(kind, entityId, file, note);
      }
      setNote("");
      load();
      onChange?.();
    } catch (e) {
      setError((e as Error).message);
      load();
    } finally {
      setBusy(false);
      if (fileRef.current) fileRef.current.value = "";
      if (camRef.current) camRef.current.value = "";
    }
  };

  const addLink = async () => {
    const link = linkInput.trim();
    if (!link) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`${getApiBase()}/api/attachments?kind=${kind}&id=${encodeURIComponent(entityId)}&link=${encodeURIComponent(link)}&note=${encodeURIComponent(note)}`, { method: "POST", headers: auth() });
      const data = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
      if (!res.ok || !data.ok) throw new Error(data.error || "No se pudo agregar el enlace.");
      setLinkInput("");
      setNote("");
      load();
      onChange?.();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const remove = async (a: Attachment) => {
    if (!window.confirm(`¿Quitar «${a.fileName}»? Queda guardado en el historial.`)) return;
    await intranetFetch(`/api/attachments/${a.id}`, { method: "DELETE" }).catch((e: Error) => window.alert(e.message));
    load();
    onChange?.();
  };

  const open = async (a: Attachment) => {
    if (!isViewable(a.mime)) return openAttachment(a);
    setBusy(true);
    setError(null);
    try {
      setPhoto({ src: await attachmentUrl(a.id), name: a.fileName });
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  const closePhoto = useCallback(() => {
    setPhoto((p) => {
      if (p) URL.revokeObjectURL(p.src);
      return null;
    });
  }, []);
  /** El dibujo queda como otro archivo del mismo registro, con el mensaje como nota. */
  const sendDrawing = async (blob: Blob, caption: string) => {
    if (!photo) return;
    const name = `dibujo sobre ${photo.name.replace(/\.[^.]+$/, "")}.jpg`;
    await uploadAttachment(kind, entityId, new File([blob], name, { type: "image/jpeg" }), caption.slice(0, 300));
    load();
    onChange?.();
  };

  const live = (items || []).filter((a) => !a.deletedAt);
  const deleted = (items || []).filter((a) => a.deletedAt);

  return (
    <div className={`rounded-xl border p-3 space-y-2.5 ${box}`}>
      {photo && <ImageViewer src={photo.src} title={photo.name} onClose={closePhoto} onDraw={canEdit ? sendDrawing : undefined} />}
      <div className="flex items-center justify-between gap-2">
        <p className="text-sm font-semibold font-sans flex items-center gap-1.5">
          <Paperclip className="w-3.5 h-3.5 text-[#8D996E]" /> {title}
          {live.length > 0 && <span className={`text-[11px] font-normal ${muted}`}>({live.length})</span>}
        </p>
        {busy && <Loader2 className={`w-4 h-4 animate-spin ${muted}`} />}
      </div>
      {hint && <p className={`text-[11px] -mt-1 ${muted}`}>{hint}</p>}

      {items === null ? (
        <Loader2 className={`w-4 h-4 animate-spin ${muted}`} />
      ) : live.length === 0 ? (
        <p className={`text-xs ${muted}`}>Sin archivos todavía.</p>
      ) : (
        <ul className="space-y-1.5">
          {live.map((a) => {
            const isLink = Boolean(a.linkUrl);
            const openIt = () => (isLink ? window.open(a.linkUrl as string, "_blank", "noopener") : void open(a));
            const metaBits = [a.note, `${a.createdByName || "—"} · ${when(a.createdAt)}`];
            if (!isLink) metaBits.push(size(a.sizeBytes));
            return (
              <li key={a.id} className="flex items-start gap-2 text-sm">
                {isLink ? (
                  <Link2 className="w-4 h-4 mt-0.5 text-[#8D996E] shrink-0" />
                ) : a.mime.startsWith("image/") ? (
                  <ImageIcon className="w-4 h-4 mt-0.5 text-[#8D996E] shrink-0" />
                ) : a.mime.startsWith("video/") ? (
                  <Film className="w-4 h-4 mt-0.5 text-[#8D996E] shrink-0" />
                ) : (
                  <FileText className="w-4 h-4 mt-0.5 text-[#8D996E] shrink-0" />
                )}
                <button type="button" onClick={openIt} className="min-w-0 flex-1 text-left cursor-pointer hover:text-[#A45D41]">
                  <span className="block truncate font-medium">{isLink && !a.fileName ? a.linkUrl : a.fileName}</span>
                  <span className={`block text-[11px] ${muted}`}>{metaBits.filter(Boolean).join(" · ")}</span>
                </button>
                <button type="button" onClick={openIt} title={isLink ? "Abrir enlace" : isViewable(a.mime) ? "Ver foto" : "Abrir o descargar"} className={`p-1 cursor-pointer ${muted}`}>
                  {isLink ? <ExternalLink className="w-3.5 h-3.5" /> : isViewable(a.mime) ? <ZoomIn className="w-3.5 h-3.5" /> : <Download className="w-3.5 h-3.5" />}
                </button>
                {a.canDelete && (
                  <button type="button" onClick={() => void remove(a)} title="Quitar" className={`p-1 cursor-pointer ${muted}`}>
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      )}

      {canEdit && (
        <div className="space-y-2">
          <input value={note} onChange={(e) => setNote(e.target.value)} maxLength={300} placeholder="Nota opcional (ej: contrato firmado, cotización)" className={`w-full rounded-lg border px-3 py-1.5 text-xs focus:outline-none ${field}`} />
          <div className="flex flex-wrap gap-2">
            <button type="button" disabled={busy} onClick={() => fileRef.current?.click()} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#8D996E]/20 text-xs font-semibold cursor-pointer disabled:opacity-50">
              <Paperclip className="w-3.5 h-3.5" /> Adjuntar archivo
            </button>
            <button type="button" disabled={busy} onClick={() => camRef.current?.click()} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#8D996E]/20 text-xs font-semibold cursor-pointer disabled:opacity-50">
              <Camera className="w-3.5 h-3.5" /> Tomar foto
            </button>
          </div>
          {allowLinks && (
            <div className="flex gap-2">
              <input
                value={linkInput}
                onChange={(e) => setLinkInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    void addLink();
                  }
                }}
                placeholder="O pega un enlace (Drive, Figma, YouTube…)"
                className={`flex-1 rounded-lg border px-3 py-1.5 text-xs focus:outline-none ${field}`}
              />
              <button type="button" disabled={busy || !linkInput.trim()} onClick={() => void addLink()} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#8D996E]/20 text-xs font-semibold cursor-pointer disabled:opacity-50">
                <Link2 className="w-3.5 h-3.5" /> Agregar
              </button>
            </div>
          )}
          <input ref={fileRef} type="file" multiple className="hidden" accept={accept} onChange={(e) => void upload(e.target.files)} />
          <input ref={camRef} type="file" className="hidden" accept="image/*" capture="environment" onChange={(e) => void upload(e.target.files)} />
        </div>
      )}

      {deleted.length > 0 && (
        <div>
          <button type="button" onClick={() => setShowDeleted((v) => !v)} className={`inline-flex items-center gap-1 text-[11px] cursor-pointer ${muted}`}>
            <History className="w-3 h-3" /> {showDeleted ? "Ocultar" : "Ver"} historial ({deleted.length} {deleted.length === 1 ? "quitado" : "quitados"})
          </button>
          {showDeleted && (
            <ul className="mt-1.5 space-y-1">
              {deleted.map((a) => (
                <li key={a.id} className={`text-[11px] ${muted}`}>
                  <button type="button" onClick={() => void open(a)} className="underline cursor-pointer">
                    {a.fileName}
                  </button>{" "}
                  · subió {a.createdByName || "—"} el {when(a.createdAt)} · quitó {a.deletedByName || "—"} el {when(a.deletedAt as string)}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
      {error && <p className="text-xs text-red-400">{error}</p>}
    </div>
  );
}
