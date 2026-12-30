"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { Download, PenLine, X } from "lucide-react";
import ImageAnnotator from "./messages/ImageAnnotator";
import { ZoomableImage } from "./ZoomArea";

export type SendDrawing = (blob: Blob, caption: string) => Promise<void>;

/** Descarga una imagen que ya está abierta en pantalla. */
export function saveImage(src: string, name: string) {
  const link = document.createElement("a");
  link.href = src;
  link.download = name;
  link.click();
}

/**
 * Foto en grande sobre toda la pantalla, con zoom. Con `onDraw` se puede rayar encima y enviar
 * el resultado, sin descargarla.
 */
export default function ImageViewer({
  src,
  title,
  onClose,
  onDraw,
  onDownload,
  startDrawing = false,
}: {
  src: string;
  title: string;
  onClose: () => void;
  onDraw?: SendDrawing;
  onDownload?: () => void;
  startDrawing?: boolean;
}) {
  const [drawing, setDrawing] = useState(startDrawing);
  useEffect(() => {
    if (drawing) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.stopPropagation();
      onClose();
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [drawing, onClose]);

  // Los clics no deben llegar a la tarjeta desde donde se abrió la foto.
  return createPortal(
    <div onClick={(e) => e.stopPropagation()} onKeyDown={(e) => e.stopPropagation()} onSubmit={(e) => e.stopPropagation()}>
      {drawing && onDraw ? (
        <ImageAnnotator
          src={src}
          title={title}
          onCancel={() => setDrawing(false)}
          onSend={async (blob, caption) => {
            await onDraw(blob, caption);
            onClose();
          }}
        />
      ) : (
        <div className="fixed inset-0 z-[120] bg-black/95 text-white flex flex-col" role="dialog" aria-modal="true" aria-label="Foto">
          <div className="flex items-center gap-2 px-3 pt-[max(0.5rem,env(safe-area-inset-top))] pb-2">
            <button type="button" onClick={onClose} className="p-2 rounded-lg hover:bg-white/10 cursor-pointer" aria-label="Cerrar">
              <X className="w-5 h-5" />
            </button>
            <p className="flex-1 min-w-0 text-sm font-semibold truncate">{title}</p>
            {onDraw && (
              <button type="button" onClick={() => setDrawing(true)} className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#A45D41] text-sm font-semibold cursor-pointer">
                <PenLine className="w-4 h-4" /> <span className="hidden sm:inline">Responder con dibujo</span><span className="sm:hidden">Dibujar</span>
              </button>
            )}
            <button type="button" onClick={onDownload ?? (() => saveImage(src, title))} className="p-2 rounded-lg hover:bg-white/10 cursor-pointer" aria-label="Descargar" title="Descargar">
              <Download className="w-5 h-5" />
            </button>
          </div>
          <div className="flex-1 min-h-0 p-2 pb-[max(0.5rem,env(safe-area-inset-bottom))]">
            <ZoomableImage src={src} alt={title} onBackground={onClose} />
          </div>
        </div>
      )}
    </div>,
    document.body
  );
}
