"use client";

import { useEffect, useRef, useState } from "react";
import { AlertCircle, CheckCircle2, FolderOpen, Loader2, UploadCloud, X } from "lucide-react";
import { formatBytes, getApiBase, uploadContentFileChunked } from "@/lib/intranet";
import EnergySoftSignature from "@/components/EnergySoftSignature";

type ItemStatus = "pending" | "uploading" | "done" | "error";

interface QueueItem {
  id: string;
  file: File;
  status: ItemStatus;
  progress: number;
  error?: string;
}

const ACCEPT = "image/*,video/*,audio/*,application/pdf";

/**
 * Página pública de subida: quien tenga el link (/subir?t=…) deja fotos, videos,
 * audios o PDF en una carpeta del Banco de contenido, sin cuenta ni contraseña.
 */
export default function PublicUpload() {
  const [token, setToken] = useState<string | null>(null);
  const [folderName, setFolderName] = useState<string | null>(null);
  const [maxBytes, setMaxBytes] = useState(2 * 1024 * 1024 * 1024);
  const [linkError, setLinkError] = useState<string | null>(null);
  const [checking, setChecking] = useState(true);
  const [queue, setQueue] = useState<QueueItem[]>([]);
  const [name, setName] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [dragging, setDragging] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const t = new URLSearchParams(window.location.search).get("t") || "";
    Promise.resolve()
      .then(() => {
        if (!t) throw new Error("Este enlace está incompleto. Pide el link de nuevo a quien te lo envió.");
        setToken(t);
        return fetch(`${getApiBase()}/api/public/upload-link?t=${encodeURIComponent(t)}`);
      })
      .then(async (res) => {
        const data = (await res.json().catch(() => ({}))) as {
          ok?: boolean;
          error?: string;
          folderName?: string;
          maxFileBytes?: number;
        };
        if (!res.ok || !data.ok) throw new Error(data.error || "Este link de subida ya no está activo.");
        setFolderName(data.folderName || "Pazionart");
        if (data.maxFileBytes) setMaxBytes(data.maxFileBytes);
      })
      .catch((err: unknown) => setLinkError(err instanceof Error ? err.message : "No se pudo abrir el enlace."))
      .finally(() => setChecking(false));
  }, []);

  const patch = (id: string, changes: Partial<QueueItem>) =>
    setQueue((q) => q.map((it) => (it.id === id ? { ...it, ...changes } : it)));

  const addFiles = (files: FileList | File[] | null) => {
    if (!files) return;
    const added: QueueItem[] = Array.from(files).map((file, i) => {
      const accepted = /^(image|video|audio)\//.test(file.type) || file.type === "application/pdf";
      const tooBig = file.size > maxBytes;
      return {
        id: `${Date.now()}-${i}-${file.name}`,
        file,
        status: accepted && !tooBig ? "pending" : "error",
        progress: 0,
        error: !accepted
          ? "Solo fotos, videos, audios o PDF."
          : tooBig
            ? `Supera el máximo de ${formatBytes(maxBytes)}.`
            : undefined,
      };
    });
    setQueue((q) => [...q, ...added]);
  };

  const startUpload = async () => {
    if (!token) return;
    setBusy(true);
    // Uno a la vez: así no se satura la conexión del celular.
    for (const item of queue) {
      if (item.status !== "pending") continue;
      patch(item.id, { status: "uploading", progress: 0, error: undefined });
      try {
        await uploadContentFileChunked(item.file, {
          publicToken: token,
          meta: { uploaderName: name.trim(), note: note.trim() },
          onProgress: (p) => patch(item.id, { progress: p }),
        });
        patch(item.id, { status: "done", progress: 1 });
      } catch (err) {
        patch(item.id, {
          status: "error",
          error: err instanceof Error ? err.message : "No se pudo subir.",
        });
      }
    }
    setBusy(false);
  };

  const retry = (id: string) => patch(id, { status: "pending", error: undefined, progress: 0 });
  const remove = (id: string) => setQueue((q) => q.filter((it) => it.id !== id));

  const pending = queue.filter((q) => q.status === "pending").length;
  const done = queue.filter((q) => q.status === "done").length;

  return (
    <main className="min-h-screen bg-[#151D14] text-[#F5F2ED]">
      <div className="mx-auto max-w-xl px-4 sm:px-6 py-10 sm:py-16 space-y-6">
        <header className="space-y-2 text-center">
          <p className="text-[11px] font-mono uppercase tracking-[0.22em] text-[#8D996E]">Pazionart</p>
          <h1 className="text-3xl sm:text-4xl font-semibold leading-tight">Comparte tu contenido</h1>
          {folderName && (
            <p className="inline-flex items-center gap-1.5 text-sm text-[#B8B3A8]">
              <FolderOpen className="w-4 h-4 text-[#8D996E]" />
              Llegará a la carpeta <strong className="text-[#F5F2ED]">{folderName}</strong>
            </p>
          )}
        </header>

        {checking ? (
          <div className="flex items-center justify-center gap-2 py-16 text-sm text-[#B8B3A8]">
            <Loader2 className="w-5 h-5 animate-spin text-[#8D996E]" /> Abriendo el enlace…
          </div>
        ) : linkError ? (
          <div className="rounded-2xl border border-red-500/30 bg-red-500/10 p-6 text-center text-sm text-red-300" role="alert">
            <AlertCircle className="w-6 h-6 mx-auto mb-2" />
            {linkError}
          </div>
        ) : (
          <>
            <div
              role="button"
              tabIndex={0}
              onClick={() => inputRef.current?.click()}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") inputRef.current?.click();
              }}
              onDragOver={(e) => {
                e.preventDefault();
                setDragging(true);
              }}
              onDragLeave={() => setDragging(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDragging(false);
                addFiles(e.dataTransfer.files);
              }}
              className={`flex flex-col items-center justify-center gap-3 rounded-3xl border-2 border-dashed p-10 sm:p-14 text-center cursor-pointer transition-colors ${
                dragging ? "border-[#8D996E] bg-[#8D996E]/10" : "border-[#8D996E]/35 bg-[#1B251A] hover:border-[#8D996E]"
              }`}
            >
              <UploadCloud className="w-10 h-10 text-[#8D996E]" />
              <div className="space-y-1">
                <p className="text-base font-semibold">Toca para elegir fotos o videos</p>
                <p className="text-xs text-[#B8B3A8]">
                  o arrástralos aquí · varios a la vez · hasta {formatBytes(maxBytes)} cada uno
                </p>
              </div>
              <input
                ref={inputRef}
                type="file"
                multiple
                accept={ACCEPT}
                className="hidden"
                onChange={(e) => {
                  addFiles(e.target.files);
                  e.target.value = "";
                }}
              />
            </div>

            {queue.length > 0 && (
              <ul className="space-y-2" aria-live="polite">
                {queue.map((it) => (
                  <li key={it.id} className="rounded-xl border border-[#8D996E]/15 bg-[#1B251A] p-3 space-y-2">
                    <div className="flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-sm truncate">{it.file.name}</p>
                        <p className="text-[11px] text-[#B8B3A8]">
                          {formatBytes(it.file.size)}
                          {it.status === "uploading" && ` · ${Math.round(it.progress * 100)}%`}
                          {it.status === "error" && it.error && <span className="text-red-300"> · {it.error}</span>}
                        </p>
                      </div>
                      <div className="shrink-0 flex items-center gap-1.5">
                        {it.status === "uploading" && <Loader2 className="w-4 h-4 animate-spin text-[#8D996E]" />}
                        {it.status === "done" && <CheckCircle2 className="w-5 h-5 text-[#8D996E]" />}
                        {it.status === "error" && !busy && /(conexión|cortó|intenta)/i.test(it.error || "") && (
                          <button
                            type="button"
                            onClick={() => retry(it.id)}
                            className="text-xs font-semibold text-[#8D996E] hover:underline cursor-pointer"
                          >
                            Reintentar
                          </button>
                        )}
                        {(it.status === "pending" || it.status === "error") && !busy && (
                          <button
                            type="button"
                            onClick={() => remove(it.id)}
                            aria-label={`Quitar ${it.file.name}`}
                            className="p-1 rounded-md text-[#B8B3A8] hover:text-[#F5F2ED] cursor-pointer"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </div>
                    {(it.status === "uploading" || it.status === "done") && (
                      <div className="h-1.5 rounded-full bg-[#151D14] overflow-hidden">
                        <div
                          className="h-full bg-[#8D996E] transition-[width] duration-300"
                          style={{ width: `${Math.round(it.progress * 100)}%` }}
                        />
                      </div>
                    )}
                  </li>
                ))}
              </ul>
            )}

            {pending > 0 && (
              <div className="space-y-3">
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Tu nombre (opcional)"
                  maxLength={60}
                  className="w-full px-4 py-3 rounded-xl border border-[#8D996E]/25 bg-[#151D14] text-sm"
                />
                <input
                  type="text"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="Nota para el equipo (opcional)"
                  maxLength={500}
                  className="w-full px-4 py-3 rounded-xl border border-[#8D996E]/25 bg-[#151D14] text-sm"
                />
                <button
                  type="button"
                  onClick={() => void startUpload()}
                  disabled={busy}
                  className="w-full inline-flex items-center justify-center gap-2 px-5 py-3.5 rounded-xl bg-[#A45D41] hover:bg-[#bd7356] text-[#F5F2ED] text-sm font-semibold cursor-pointer disabled:opacity-60"
                >
                  {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <UploadCloud className="w-4 h-4" />}
                  {busy ? "Subiendo… no cierres esta página" : `Subir ${pending} archivo${pending === 1 ? "" : "s"}`}
                </button>
              </div>
            )}

            {!busy && done > 0 && pending === 0 && (
              <p className="text-center text-sm text-[#8D996E]">
                ¡Gracias! {done === 1 ? "Tu archivo llegó" : `Tus ${done} archivos llegaron`} al equipo de Pazionart.
              </p>
            )}
          </>
        )}
      </div>
      <div className="pb-10 flex justify-center">
        <EnergySoftSignature tone="dark" size="sm" />
      </div>
    </main>
  );
}
