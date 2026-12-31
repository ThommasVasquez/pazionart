import { Download, ExternalLink, FileText } from "lucide-react";
import { AUTH_API_BASE, formatBytes, type FormItem } from "@/lib/intranet";

/** Lo que acompaña un mensaje del formulario: fotos, videos, audios, documentos y links. */
export default function FormItems({ items, token }: { items: FormItem[]; token: string }) {
  const card = "flex items-center gap-3 rounded-xl border border-current/15 px-3.5 py-3 text-sm font-semibold hover:bg-current/5 break-words";
  return (
    <div className="space-y-3">
      {items.map((it) => {
        if (it.kind === "link") {
          if (!/^https?:\/\//i.test(it.url)) return null;
          return (
            <a key={it.id} href={it.url} target="_blank" rel="noopener noreferrer" className={card}>
              <ExternalLink className="w-4 h-4 shrink-0 text-[#A45D41]" /> <span className="min-w-0">{it.name || it.url.replace(/^https?:\/\/(www\.)?/i, "")}</span>
            </a>
          );
        }
        const src = `${AUTH_API_BASE}/api/public/form/file/${encodeURIComponent(token)}/${it.id}`;
        // eslint-disable-next-line @next/next/no-img-element
        if (/^image\/(png|jpeg|gif|webp|avif)$/.test(it.mime)) return <a key={it.id} href={src} target="_blank" rel="noopener noreferrer" className="block"><img src={src} alt={it.name} loading="lazy" className="max-w-full max-h-[70vh] mx-auto rounded-xl" /></a>;
        if (/^video\/(mp4|webm|quicktime)$/.test(it.mime)) return <video key={it.id} src={src} controls playsInline preload="metadata" className="w-full max-h-[70vh] rounded-xl bg-black" />;
        if (it.mime.startsWith("audio/")) return <audio key={it.id} src={src} controls preload="metadata" className="w-full" />;
        const pdf = it.mime === "application/pdf";
        return (
          <a key={it.id} href={src} target="_blank" rel="noopener noreferrer" className={card}>
            <FileText className="w-5 h-5 shrink-0 text-[#A45D41]" />
            <span className="flex-1 min-w-0">
              <span className="block">{it.name}</span>
              <span className="block text-xs font-normal opacity-70">{formatBytes(it.size)}</span>
            </span>
            {pdf ? <ExternalLink className="w-4 h-4 shrink-0" aria-label="Ver" /> : <Download className="w-4 h-4 shrink-0" aria-label="Descargar" />}
          </a>
        );
      })}
    </div>
  );
}
