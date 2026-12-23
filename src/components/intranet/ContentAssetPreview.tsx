"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  ChevronLeft,
  ChevronRight,
  Download,
  ExternalLink,
  FileText,
  Link2,
  Loader2,
  Volume2,
  X,
} from "lucide-react";
import {
  CONTENT_FORMAT_LABELS,
  CONTENT_SPACE_LABELS,
  contentPreviewType,
  downloadContentAsset,
  fetchContentAssetBlob,
  formatBytes,
  type ContentAssetItem,
} from "@/lib/intranet";

/** Hasta dónde se lee un archivo de texto para mostrarlo. */
const TEXT_PREVIEW_BYTES = 300_000;

interface ContentAssetPreviewProps {
  assets: ContentAssetItem[];
  currentId: string;
  onNavigate: (id: string) => void;
  onClose: () => void;
}

function extensionOf(name: string): string {
  const ext = name.includes(".") ? name.split(".").pop() || "" : "";
  return ext ? `.${ext.toLowerCase()}` : "";
}

function uploadedLabel(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return new Intl.DateTimeFormat("es-CO", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "America/Bogota",
  }).format(d);
}

/** Visor a pantalla completa de las piezas de la Biblioteca de contenido. */
export default function ContentAssetPreview({
  assets,
  currentId,
  onNavigate,
  onClose,
}: ContentAssetPreviewProps) {
  const index = assets.findIndex((a) => a.id === currentId);
  const asset = index >= 0 ? assets[index] : null;
  const prev = index > 0 ? assets[index - 1] : null;
  const next = index >= 0 && index < assets.length - 1 ? assets[index + 1] : null;
  const preview = asset ? contentPreviewType(asset) : null;
  const kind = preview?.kind ?? "other";
  const needsFile = kind === "image" || kind === "video" || kind === "audio" || kind === "pdf" || kind === "text";

  const [media, setMedia] = useState<{ id: string; url: string | null; text: string | null; error: string | null } | null>(null);
  const [loaded, setLoaded] = useState(0);
  const closeRef = useRef<HTMLButtonElement>(null);
  const touchX = useRef<number | null>(null);

  // Descarga el archivo de la pieza abierta y lo deja con el tipo correcto para el navegador.
  useEffect(() => {
    if (!asset || !preview || !needsFile) return;
    const ctrl = new AbortController();
    let url: string | null = null;
    (async () => {
      try {
        const raw = await fetchContentAssetBlob(asset.id, (n) => setLoaded(n), ctrl.signal);
        if (preview.kind === "text") {
          const text = await raw.slice(0, TEXT_PREVIEW_BYTES).text();
          if (!ctrl.signal.aborted) setMedia({ id: asset.id, url: null, text, error: null });
          return;
        }
        const typed = raw.type === preview.mime ? raw : new Blob([raw], { type: preview.mime });
        url = URL.createObjectURL(typed);
        if (ctrl.signal.aborted) URL.revokeObjectURL(url);
        else setMedia({ id: asset.id, url, text: null, error: null });
      } catch {
        if (!ctrl.signal.aborted) setMedia({ id: asset.id, url: null, text: null, error: "No se pudo cargar la vista previa." });
      }
    })();
    return () => {
      ctrl.abort();
      setLoaded(0);
      if (url) URL.revokeObjectURL(url);
    };
    // La pieza se identifica por su id; el resto de sus datos no cambia el archivo.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [asset?.id, needsFile]);

  // Teclado (Esc, flechas) y sin desplazamiento de fondo mientras el visor está abierto.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      else if (e.key === "ArrowLeft" && prev) onNavigate(prev.id);
      else if (e.key === "ArrowRight" && next) onNavigate(next.id);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [prev, next, onClose, onNavigate]);

  useEffect(() => {
    const before = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeRef.current?.focus();
    return () => {
      document.body.style.overflow = before;
    };
  }, []);

  if (!asset || !preview) return null;

  const current = media && media.id === asset.id ? media : null;
  const percent = asset.size_bytes > 0 ? Math.min(99, Math.round((loaded / asset.size_bytes) * 100)) : null;

  const download = () => {
    if (current?.url && asset.storage_type === "r2") {
      const a = document.createElement("a");
      a.href = current.url;
      a.download = asset.file_name || asset.title;
      document.body.appendChild(a);
      a.click();
      a.remove();
      return;
    }
    void downloadContentAsset(asset);
  };

  const meta = [
    CONTENT_SPACE_LABELS[asset.space] || asset.space,
    CONTENT_FORMAT_LABELS[asset.format] || asset.format,
    asset.size_bytes > 0 ? formatBytes(asset.size_bytes) : "",
    asset.uploaded_by_name,
    uploadedLabel(asset.created_at),
  ].filter(Boolean);

  const swipe = kind === "image" || kind === "video" || kind === "audio";

  let stage: ReactNode;
  if (kind === "link") {
    let host = asset.external_url || "";
    try {
      host = new URL(asset.external_url || "").hostname.replace(/^www\./, "");
    } catch {}
    stage = (
      <div className="flex flex-col items-center gap-4 text-center px-6">
        <Link2 className="w-12 h-12 text-[#8D996E]" />
        <p className="text-sm text-white/80">Enlace externo · {host}</p>
        <a
          href={asset.external_url || "#"}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#8D996E] hover:bg-[#A6B285] text-[#151D14] text-sm font-semibold"
        >
          <ExternalLink className="w-4 h-4" /> Abrir enlace
        </a>
      </div>
    );
  } else if (kind === "other") {
    stage = (
      <div className="flex flex-col items-center gap-3 text-center px-6">
        <FileText className="w-12 h-12 text-[#8D996E]" />
        <p className="text-sm text-white/80">
          No hay vista previa para este tipo de archivo{extensionOf(asset.file_name) ? ` (${extensionOf(asset.file_name)})` : ""}.
        </p>
        <button
          type="button"
          onClick={download}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#8D996E] hover:bg-[#A6B285] text-[#151D14] text-sm font-semibold cursor-pointer"
        >
          <Download className="w-4 h-4" /> Descargar
        </button>
      </div>
    );
  } else if (current?.error) {
    stage = (
      <div className="flex flex-col items-center gap-3 text-center px-6">
        <p className="text-sm text-red-300">{current.error}</p>
        <button
          type="button"
          onClick={download}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#8D996E] hover:bg-[#A6B285] text-[#151D14] text-sm font-semibold cursor-pointer"
        >
          <Download className="w-4 h-4" /> Descargar
        </button>
      </div>
    );
  } else if (!current) {
    stage = (
      <div className="flex flex-col items-center gap-2 text-white/70" role="status">
        <Loader2 className="w-7 h-7 animate-spin" />
        <span className="text-xs">Cargando vista previa{percent !== null && loaded > 0 ? ` · ${percent}%` : "…"}</span>
      </div>
    );
  } else if (kind === "image") {
    stage = (
      /* eslint-disable-next-line @next/next/no-img-element */
      <img src={current.url || ""} alt={asset.title} className="max-w-full max-h-full object-contain rounded-lg shadow-2xl select-none" />
    );
  } else if (kind === "video") {
    stage = (
      <video
        key={asset.id}
        src={current.url || ""}
        controls
        autoPlay
        playsInline
        className="max-w-full max-h-full rounded-lg shadow-2xl bg-black"
      />
    );
  } else if (kind === "audio") {
    stage = (
      <div className="w-full max-w-md flex flex-col items-center gap-5 px-6">
        <Volume2 className="w-14 h-14 text-[#A45D41]" />
        <audio key={asset.id} src={current.url || ""} controls autoPlay className="w-full" />
      </div>
    );
  } else if (kind === "pdf") {
    stage = (
      <iframe
        key={asset.id}
        src={current.url || ""}
        title={`Vista previa de ${asset.title}`}
        className="w-full h-full max-w-5xl rounded-lg bg-white shadow-2xl"
      />
    );
  } else {
    stage = (
      <pre className="w-full h-full max-w-4xl overflow-auto rounded-lg bg-[#151D14] border border-white/10 p-4 text-xs leading-relaxed text-[#F5F2ED] whitespace-pre-wrap break-words">
        {current.text}
        {asset.size_bytes > TEXT_PREVIEW_BYTES ? "\n\n… (descárgalo para verlo completo)" : ""}
      </pre>
    );
  }

  return (
    <div
      className="fixed inset-0 z-[120] flex flex-col bg-black/90 backdrop-blur-sm text-[#F5F2ED]"
      role="dialog"
      aria-modal="true"
      aria-label={`Vista previa: ${asset.title}`}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="flex items-start gap-3 px-4 sm:px-6 pt-4 pb-3">
        <div className="min-w-0 flex-1">
          <p className="text-sm sm:text-base font-semibold truncate">{asset.title}</p>
          <p className="text-[11px] sm:text-xs text-white/60 truncate">{meta.join(" · ")}</p>
        </div>
        {assets.length > 1 && (
          <span className="text-xs text-white/60 pt-1 tabular-nums shrink-0">
            {index + 1} / {assets.length}
          </span>
        )}
        {kind === "pdf" && current?.url && (
          <a
            href={current.url}
            target="_blank"
            rel="noopener noreferrer"
            className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-semibold shrink-0"
          >
            <ExternalLink className="w-3.5 h-3.5" /> Abrir en pestaña
          </a>
        )}
        {asset.storage_type === "r2" && (
          <button
            type="button"
            onClick={download}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#8D996E] hover:bg-[#A6B285] text-[#151D14] text-xs font-semibold cursor-pointer shrink-0"
          >
            <Download className="w-3.5 h-3.5" /> <span className="hidden sm:inline">Descargar</span>
          </button>
        )}
        <button
          ref={closeRef}
          type="button"
          onClick={onClose}
          aria-label="Cerrar vista previa"
          className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 cursor-pointer shrink-0"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div
        className="relative flex-1 min-h-0 flex items-center justify-center px-3 sm:px-16 pb-3"
        onClick={(e) => {
          if (e.target === e.currentTarget) onClose();
        }}
        onTouchStart={(e) => {
          touchX.current = swipe ? e.touches[0].clientX : null;
        }}
        onTouchEnd={(e) => {
          if (touchX.current === null) return;
          const dx = e.changedTouches[0].clientX - touchX.current;
          touchX.current = null;
          if (dx > 60 && prev) onNavigate(prev.id);
          else if (dx < -60 && next) onNavigate(next.id);
        }}
      >
        {stage}
        {prev && (
          <button
            type="button"
            onClick={() => onNavigate(prev.id)}
            aria-label={`Anterior: ${prev.title}`}
            className="absolute left-1 sm:left-3 top-1/2 -translate-y-1/2 p-2 rounded-full bg-black/50 hover:bg-black/70 border border-white/15 cursor-pointer"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>
        )}
        {next && (
          <button
            type="button"
            onClick={() => onNavigate(next.id)}
            aria-label={`Siguiente: ${next.title}`}
            className="absolute right-1 sm:right-3 top-1/2 -translate-y-1/2 p-2 rounded-full bg-black/50 hover:bg-black/70 border border-white/15 cursor-pointer"
          >
            <ChevronRight className="w-5 h-5" />
          </button>
        )}
      </div>

      {asset.description && (
        <p className="px-4 sm:px-6 pb-4 text-xs sm:text-sm text-white/75 line-clamp-3 max-w-3xl">{asset.description}</p>
      )}
    </div>
  );
}
