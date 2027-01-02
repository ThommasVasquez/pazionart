"use client";

import { useEffect, useState } from "react";
import { Link2, Play, X } from "lucide-react";
import { chatApi, type ChatLink } from "@/lib/chat";

/** Lo ya consultado en este equipo, para no volver a pedirlo al moverse por el chat. */
const known = new Map<string, ChatLink | null>();
const asking = new Map<string, Promise<ChatLink | null>>();

function ask(url: string, from: "chat" | "social") {
  let job = asking.get(url);
  if (!job) {
    job = chatApi
      .linkPreview(url, from)
      .then((r) => {
        known.set(url, r.preview);
        return r.preview;
      })
      .catch(() => null)
      .finally(() => asking.delete(url));
    asking.set(url, job);
  }
  return job;
}

/** La tarjeta de un link: la que vino con el mensaje, la ya consultada o, si no, se pide (tras `delay` ms). */
export function useLinkPreview(url: string | null, given?: ChatLink | null, delay = 0, from: "chat" | "social" = "chat"): ChatLink | null {
  const [got, setGot] = useState<{ url: string; link: ChatLink | null } | null>(null);
  const has = given !== undefined;
  useEffect(() => {
    if (!url || has || known.has(url)) return;
    let alive = true;
    const timer = window.setTimeout(() => void ask(url, from).then((link) => alive && setGot({ url, link })), delay);
    return () => {
      alive = false;
      window.clearTimeout(timer);
    };
  }, [url, has, delay, from]);
  if (!url) return null;
  if (has) return given;
  return known.get(url) ?? (got?.url === url ? got.link : null);
}

const siteOf = (url: string) => {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
};

/** Tarjeta dentro de la burbuja: imagen grande arriba, o pequeña al lado si la foto es chica o cuadrada. */
export function LinkCard({ url, link, mine, isLight }: { url: string; link: ChatLink; mine: boolean; isLight: boolean }) {
  const [broken, setBroken] = useState(false);
  const image = broken ? null : link.image;
  const big = Boolean(image && (link.video || ((link.width || 0) >= 300 && (link.width || 0) >= (link.height || 1) * 1.2)));
  return (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      draggable={false}
      data-no-i18n
      className={`-mx-1.5 mb-1.5 block overflow-hidden rounded-xl ${mine ? "bg-black/15 hover:bg-black/20" : isLight ? "bg-white/80 hover:bg-white" : "bg-black/20 hover:bg-black/30"}`}
    >
      {big && (
        <span className="relative block aspect-[1.91] bg-black/10">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={image!} alt="" draggable={false} onError={() => setBroken(true)} className="absolute inset-0 w-full h-full object-cover" />
          {link.video && (
            <span className="absolute inset-0 m-auto w-12 h-12 rounded-full bg-black/55 text-white flex items-center justify-center">
              <Play className="w-5 h-5 fill-current translate-x-px" />
            </span>
          )}
        </span>
      )}
      <span className="flex">
        {image && !big && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={image} alt="" draggable={false} onError={() => setBroken(true)} className="w-[84px] min-h-[84px] shrink-0 self-stretch object-cover bg-black/10" />
        )}
        <span className="flex-1 min-w-0 px-2.5 py-2">
          <span className="text-[13px] leading-snug font-semibold line-clamp-2 [overflow-wrap:anywhere]">{link.title}</span>
          {link.description && <span className="mt-0.5 text-xs leading-snug opacity-75 line-clamp-2 [overflow-wrap:anywhere]">{link.description}</span>}
          <span className="mt-1 flex items-center gap-1 text-[11px] opacity-65">
            <Link2 className="w-3 h-3 shrink-0" /> <span className="truncate">{siteOf(url)}</span>
          </span>
        </span>
      </span>
    </a>
  );
}

/** Antes de enviar: la misma tarjeta en pequeño, con X para mandar el link solo. */
export function LinkDraft({ url, link, cls, closeCls, muted, onClose }: { url: string; link: ChatLink; cls: string; closeCls: string; muted: string; onClose: () => void }) {
  return (
    <div className={`mx-1 mb-2 flex items-center gap-3 rounded-xl overflow-hidden pr-1 ${cls}`}>
      {link.image ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={link.image} alt="" className="w-16 h-16 shrink-0 object-cover" />
      ) : (
        <span className="w-16 h-16 shrink-0 flex items-center justify-center bg-[#8D996E]/15">
          <Link2 className="w-5 h-5" />
        </span>
      )}
      <div className="flex-1 min-w-0 py-1.5" data-no-i18n>
        <p className="text-xs font-semibold truncate">{link.title}</p>
        {link.description && <p className={`text-[11px] truncate ${muted}`}>{link.description}</p>}
        <p className={`text-[11px] truncate ${muted}`}>{siteOf(url)}</p>
      </div>
      <button type="button" onClick={onClose} className={`p-1.5 rounded-lg cursor-pointer ${closeCls}`} aria-label="Quitar vista previa" title="Quitar vista previa">
        <X className="w-4 h-4" />
      </button>
    </div>
  );
}
