"use client";

import { useEffect, useRef, useState } from "react";
import { FileText, Film, Image as ImageIcon, Link2, Loader2, Paperclip, Volume2, X } from "lucide-react";
import { formatBytes, getApiBase, getStoredToken, type FormItem } from "@/lib/intranet";

const MAX = 90 * 1024 * 1024;
const uid = () => Math.random().toString(36).slice(2, 10);

function sendFile(formId: string, file: File, onProgress: (pct: number) => void): Promise<FormItem> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", `${getApiBase()}/api/forms/${encodeURIComponent(formId)}/files?name=${encodeURIComponent(file.name)}`);
    xhr.setRequestHeader("Authorization", `Bearer ${getStoredToken() || ""}`);
    xhr.setRequestHeader("Content-Type", file.type || "application/octet-stream");
    xhr.upload.onprogress = (e) => e.lengthComputable && onProgress(Math.round((e.loaded / e.total) * 100));
    xhr.onload = () => {
      let data: { file?: FormItem; error?: string } = {};
      try {
        data = JSON.parse(xhr.responseText);
      } catch {}
      if (xhr.status < 300 && data.file) resolve(data.file);
      else reject(new Error(data.error || "No se pudo subir el archivo."));
    };
    xhr.onerror = () => reject(new Error("Sin conexión durante la subida."));
    xhr.send(file);
  });
}

/** Foto ya subida, en pequeño (el archivo pide la sesión, por eso no va directo en la etiqueta). */
function Thumb({ formId, id }: { formId: string; id: string }) {
  const [url, setUrl] = useState("");
  useEffect(() => {
    let made = "";
    let active = true;
    fetch(`${getApiBase()}/api/forms/${encodeURIComponent(formId)}/files/${id}`, { headers: { Authorization: `Bearer ${getStoredToken() || ""}` } })
      .then((r) => (r.ok ? r.blob() : null))
      .then((b) => {
        if (!b || !active) return;
        made = URL.createObjectURL(b);
        setUrl(made);
      })
      .catch(() => {});
    return () => {
      active = false;
      if (made) URL.revokeObjectURL(made);
    };
  }, [formId, id]);
  // eslint-disable-next-line @next/next/no-img-element
  return url ? <img src={url} alt="" className="w-9 h-9 rounded-md object-cover shrink-0" /> : <ImageIcon className="w-4 h-4 shrink-0" />;
}

/** Archivos y links que acompañan el mensaje de una condición. */
export default function FormRuleItems({ formId, items, inputCls, muted, onAdd, onPatch, onRemove }: {
  formId: string;
  items: FormItem[];
  inputCls: string;
  muted: string;
  onAdd: (item: FormItem) => void;
  onPatch: (id: string, change: { name?: string; url?: string }) => void;
  onRemove: (id: string) => void;
}) {
  const picker = useRef<HTMLInputElement>(null);
  const [upload, setUpload] = useState<{ name: string; pct: number } | null>(null);
  const [error, setError] = useState<string | null>(null);

  const addFiles = async (files: File[]) => {
    setError(null);
    for (const file of files) {
      if (file.size > MAX) {
        setError("El archivo supera los 90 MB. Súbelo a YouTube o Drive y agrega el link.");
        continue;
      }
      setUpload({ name: file.name, pct: 0 });
      try {
        onAdd(await sendFile(formId, file, (pct) => setUpload({ name: file.name, pct })));
      } catch (err) {
        setError(err instanceof Error ? err.message : "No se pudo subir el archivo.");
      }
    }
    setUpload(null);
  };

  const action = `inline-flex items-center gap-1.5 text-xs font-semibold cursor-pointer disabled:opacity-50 ${muted} hover:opacity-80`;
  return (
    <div className="space-y-2">
      {items.map((it) => (
        <div key={it.id} className="flex items-center gap-2 text-xs rounded-lg px-2.5 py-1.5 bg-[#8D996E]/15">
          {it.kind === "link" ? (
            <>
              <Link2 className="w-4 h-4 shrink-0" />
              <span className="flex-1 min-w-0 grid sm:grid-cols-2 gap-1.5">
                <input value={it.name} maxLength={80} onChange={(e) => onPatch(it.id, { name: e.target.value })} placeholder="Texto del botón (ej. Ver el menú)" aria-label="Texto del botón" className={`min-w-0 ${inputCls}`} />
                <input
                  type="url"
                  inputMode="url"
                  value={it.url}
                  onChange={(e) => onPatch(it.id, { url: e.target.value })}
                  onBlur={(e) => {
                    const v = e.target.value.trim();
                    onPatch(it.id, { url: v && !/^[a-z][a-z0-9+.-]*:/i.test(v) ? `https://${v}` : v });
                  }}
                  placeholder="https://…"
                  aria-label="Dirección del link"
                  className={`min-w-0 ${inputCls} ${it.url && !/^(https?:\/\/)?[^\s:/]+\.[^\s]+$/i.test(it.url) ? "!border-red-500" : ""}`}
                />
              </span>
            </>
          ) : (
            <>
              {it.mime.startsWith("image/") ? <Thumb formId={formId} id={it.id} /> : it.mime.startsWith("video/") ? <Film className="w-4 h-4 shrink-0" /> : it.mime.startsWith("audio/") ? <Volume2 className="w-4 h-4 shrink-0" /> : <FileText className="w-4 h-4 shrink-0" />}
              <span className="flex-1 min-w-0 truncate">{it.name}</span>
              <span className={`shrink-0 ${muted}`}>{formatBytes(it.size)}</span>
            </>
          )}
          <button type="button" onClick={() => onRemove(it.id)} aria-label="Quitar" className="p-0.5 shrink-0 cursor-pointer">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      ))}
      {upload && (
        <p className={`text-xs flex items-center gap-2 ${muted}`} role="status">
          <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" /> <span className="truncate">{upload.name}</span> <span>{upload.pct} %</span>
        </p>
      )}
      {error && <p role="alert" className="text-[11px] text-red-500">{error}</p>}
      <div className="flex flex-wrap gap-x-4 gap-y-1.5">
        <button type="button" disabled={!!upload} onClick={() => picker.current?.click()} className={action}>
          <Paperclip className="w-3.5 h-3.5" /> Agregar foto, video, PDF o archivo
        </button>
        <button type="button" onClick={() => onAdd({ id: uid(), kind: "link", name: "", url: "" })} className={action}>
          <Link2 className="w-3.5 h-3.5" /> Agregar link
        </button>
        <input
          ref={picker}
          type="file"
          multiple
          className="hidden"
          aria-label="Elegir archivos"
          onChange={(e) => {
            const files = Array.from(e.target.files || []);
            e.target.value = "";
            void addFiles(files);
          }}
        />
      </div>
    </div>
  );
}
