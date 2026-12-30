"use client";

import { useEffect, useRef, useState } from "react";
import { FileText, Film, Image as ImageIcon, Link2, Play, Volume2 } from "lucide-react";
import { contentPreviewType, type ContentAssetItem } from "@/lib/intranet";
import { loadThumb } from "@/lib/contentThumbs";

const ICONS = { image: ImageIcon, video: Film, audio: Volume2, pdf: FileText, text: FileText, link: Link2, other: FileText };

/** Miniatura de una pieza: se ve completa dentro de su cajita y se carga al acercarse a la pantalla. */
export default function ContentThumb({ asset, small = false, isLight }: { asset: ContentAssetItem; small?: boolean; isLight: boolean }) {
  const box = useRef<HTMLSpanElement>(null);
  const [url, setUrl] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const { kind } = contentPreviewType(asset);
  const Icon = ICONS[kind];

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    let active = true;
    const watch = new IntersectionObserver((entries) => {
      if (!entries.some((e) => e.isIntersecting)) return;
      watch.disconnect();
      void loadThumb(asset).then((found) => {
        if (!active) return;
        setUrl(found);
        setDone(true);
      });
    }, { rootMargin: "300px" });
    watch.observe(el);
    return () => {
      active = false;
      watch.disconnect();
    };
    // La miniatura depende solo de la pieza; sus otros datos no la cambian.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [asset.id]);

  const waiting = !done && (kind === "image" || kind === "video" || kind === "pdf");
  return (
    <span ref={box} className={`relative flex items-center justify-center w-full h-full overflow-hidden ${isLight ? "bg-[#F1EDE4]" : "bg-[#151D14]"}`}>
      {url ? (
        <>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={url}
            alt={small ? "" : asset.title}
            onError={() => setUrl(null)}
            className={small ? "w-full h-full object-cover" : `max-w-full max-h-full object-contain ${kind === "pdf" ? "py-2 drop-shadow-md" : ""}`}
          />
          {kind === "video" && (
            <span className="absolute inset-0 flex items-center justify-center">
              <span className={`${small ? "w-6 h-6" : "w-11 h-11"} rounded-full bg-black/55 border border-white/30 flex items-center justify-center`}>
                <Play className={`${small ? "w-3 h-3" : "w-5 h-5"} text-white fill-white ml-0.5`} />
              </span>
            </span>
          )}
          {kind === "pdf" && !small && (
            <span className="absolute bottom-2 right-2 text-[10px] font-bold px-1.5 py-0.5 rounded bg-[#A45D41] text-[#F5F2ED]">PDF</span>
          )}
        </>
      ) : (
        <span className={`flex flex-col items-center gap-2 max-w-full px-3 ${waiting ? "animate-pulse" : ""}`}>
          <Icon className={`${small ? "w-5 h-5" : "w-8 h-8"} ${kind === "pdf" || kind === "audio" ? "text-[#A45D41]" : "text-[#8D996E]"}`} />
          {!small && !waiting && (
            <span className="text-[11px] opacity-70 text-center truncate max-w-full">
              {kind === "link" ? "Enlace creativo externo" : asset.file_name || "Archivo"}
            </span>
          )}
        </span>
      )}
    </span>
  );
}
