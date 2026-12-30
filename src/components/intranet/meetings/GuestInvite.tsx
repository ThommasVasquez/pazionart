"use client";

import { useEffect, useState } from "react";
import { Check, Copy, Link2Off, Loader2, Share2, Video } from "lucide-react";
import { guestUrl, meetingsApi } from "@/lib/meetings";
import WhatsAppIcon from "@/components/WhatsAppIcon";
import { ChatModal } from "../messages/ChatDialogs";
import { chatTheme } from "../messages/theme";

const when = (iso: string) => new Date(iso).toLocaleString("es-CO", { weekday: "long", day: "numeric", month: "long", hour: "numeric", minute: "2-digit", timeZone: "America/Bogota" });

/** Enlace de una reunión para alguien sin cuenta: copiar, enviar por WhatsApp o desactivar. */
export default function GuestInvite({ id, isLight, onClose, onEnter }: { id: string; isLight: boolean; onClose: () => void; onEnter?: () => void }) {
  const t = chatTheme(isLight);
  const [link, setLink] = useState<{ key: string; title: string; scheduledAt: string | null } | null>(null);
  const [off, setOff] = useState(false);
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    meetingsApi
      .guestLink(id)
      .then((r) => alive && setLink(r))
      .catch((err: Error) => alive && setError(err.message));
    return () => {
      alive = false;
    };
  }, [id]);

  const url = link ? guestUrl(link.key) : "";
  const text = link ? `Te invito a la reunión «${link.title}» de Pazionart${link.scheduledAt ? `, ${when(link.scheduledAt)} (hora de Colombia)` : ""}. Entra con este enlace, sin crear cuenta:` : "";

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setError("No se pudo copiar. Mantén presionado el enlace para copiarlo.");
    }
  };
  const change = async (job: () => Promise<void>) => {
    setBusy(true);
    setError(null);
    try {
      await job();
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo completar.");
    } finally {
      setBusy(false);
    }
  };
  const revoke = () =>
    change(async () => {
      await meetingsApi.revokeGuestLink(id);
      setLink(null);
      setOff(true);
    });
  const renew = () =>
    change(async () => {
      setLink(await meetingsApi.guestLink(id));
      setOff(false);
    });

  return (
    <ChatModal
      title="Invitar a alguien sin cuenta"
      isLight={isLight}
      onClose={onClose}
      footer={
        onEnter && (
          <button type="button" onClick={onEnter} className={`w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold cursor-pointer ${t.primary}`}>
            <Video className="w-4 h-4" /> Entrar a la reunión
          </button>
        )
      }
    >
      {off ? (
        <div className="text-sm">
          <p>El enlace quedó desactivado: nadie más puede entrar con él. Quien ya esté adentro sigue en la sala; si hace falta, sácalo desde la lista de participantes.</p>
          <button type="button" onClick={() => void renew()} disabled={busy} className={`mt-3 px-3 py-2 rounded-xl border text-xs font-semibold cursor-pointer disabled:opacity-50 ${t.chip}`}>
            Crear un enlace nuevo
          </button>
        </div>
      ) : !link ? (
        !error && (
          <p className={`flex items-center gap-2 text-sm ${t.muted}`}>
            <Loader2 className="w-4 h-4 animate-spin" /> Creando el enlace…
          </p>
        )
      ) : (
        <>
          <input readOnly value={url} aria-label="Enlace para visitantes" onFocus={(e) => e.target.select()} className={`w-full px-3 py-2.5 rounded-xl border text-xs outline-none ${t.input}`} />
          <div className="mt-3 flex flex-wrap gap-2">
            <button type="button" onClick={() => void copy()} className={`flex-1 min-w-[130px] inline-flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl text-sm font-semibold cursor-pointer ${onEnter ? `border ${t.chip}` : t.primary}`}>
              {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />} {copied ? "Copiado" : "Copiar enlace"}
            </button>
            <a
              href={`https://wa.me/?text=${encodeURIComponent(`${text} ${url}`)}`}
              target="_blank"
              rel="noreferrer"
              className={`flex-1 min-w-[130px] inline-flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl border text-sm font-semibold ${t.chip}`}
            >
              <WhatsAppIcon className="w-4 h-4" /> WhatsApp
            </a>
            {typeof navigator !== "undefined" && "share" in navigator && (
              <button type="button" onClick={() => void navigator.share({ text, url }).catch(() => {})} aria-label="Compartir de otra forma" title="Compartir de otra forma" className={`px-3 py-2.5 rounded-xl border cursor-pointer ${t.chip}`}>
                <Share2 className="w-4 h-4" />
              </button>
            )}
          </div>
          <p className={`mt-4 text-xs leading-relaxed ${t.muted}`}>
            Quien tenga el enlace entra solo a esta reunión, con su nombre y la marca «visitante». No ve nada más de la intranet. El enlace <strong>vence cuando la reunión termina</strong>.
          </p>
          <button type="button" onClick={() => void revoke()} disabled={busy} className="mt-3 inline-flex items-center gap-1.5 text-xs font-semibold text-red-400 cursor-pointer disabled:opacity-50">
            <Link2Off className="w-3.5 h-3.5" /> Desactivar enlace
          </button>
        </>
      )}
      {error && <p className="mt-3 text-xs text-red-400">{error}</p>}
    </ChatModal>
  );
}
