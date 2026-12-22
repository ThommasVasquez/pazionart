"use client";

import { useRef, useState } from "react";
import { Camera, Loader2, SmilePlus, Trash2 } from "lucide-react";
import type { ChatRoom } from "@/lib/chat";
import { chatTheme } from "./theme";

/** Emojis sugeridos para el icono de una conversación. */
export const ROOM_ICONS = ["🌿", "🍽️", "☕", "🔥", "🏡", "🛎️", "🧹", "🍷", "🍳", "🥗", "🎉", "📣", "💼", "🧾", "📅", "🛠️", "🚗", "🌄", "🎨", "❤️", "⭐", "🌙", "🌱", "🐾"];

/** El icono de una sala es un emoji o la URL de una foto. */
export function roomIconIsPhoto(icon: string | null | undefined): boolean {
  return Boolean(icon && /^(https?:|blob:)/.test(icon));
}

/**
 * Icono de una conversación: su foto, su emoji o, si no tiene, el símbolo de siempre (pública, privada o rama).
 * `className` trae el tamaño, la forma y el fondo; `emojiClass`, el tamaño del emoji.
 */
export function RoomAvatar({
  icon,
  fallback,
  className,
  emojiClass = "text-xl",
  label,
}: {
  icon: ChatRoom["icon"];
  fallback: React.ReactNode;
  className: string;
  emojiClass?: string;
  label?: string;
}) {
  if (icon && roomIconIsPhoto(icon)) {
    return (
      <span className={`relative overflow-hidden flex items-center justify-center ${className}`}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={icon} alt={label || ""} className="absolute inset-0 w-full h-full object-cover" />
      </span>
    );
  }
  return (
    <span className={`flex items-center justify-center ${className}`}>
      {icon ? (
        <span className={`leading-none ${emojiClass}`} aria-hidden>
          {icon}
        </span>
      ) : (
        fallback
      )}
    </span>
  );
}

/** Elegir el icono: un emoji de la lista, una foto (se recorta cuadrada) o quitarlo. */
export function RoomIconEditor({
  icon,
  fallback,
  isLight,
  busy,
  onEmoji,
  onPhoto,
  onRemove,
  round = false,
}: {
  icon: string | null | undefined;
  fallback: React.ReactNode;
  isLight: boolean;
  /** Redondo, como la foto de una persona (chat directo). */
  round?: boolean;
  busy?: boolean;
  onEmoji: (emoji: string) => void;
  onPhoto: (file: File) => void;
  onRemove: () => void;
}) {
  const t = chatTheme(isLight);
  const [picking, setPicking] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  return (
    <div>
      <div className="flex items-center gap-3">
        <span className="relative shrink-0">
          <RoomAvatar icon={icon} fallback={fallback} className={`w-16 h-16 ${round ? "rounded-full" : "rounded-2xl"} ${t.sub} ${t.accent}`} emojiClass="text-4xl" label="Icono" />
          {busy && (
            <span className={`absolute inset-0 ${round ? "rounded-full" : "rounded-2xl"} bg-black/40 flex items-center justify-center`}>
              <Loader2 className="w-5 h-5 animate-spin text-white" />
            </span>
          )}
        </span>
        <div className="flex flex-wrap gap-1.5">
          <button type="button" disabled={busy} onClick={() => setPicking((v) => !v)} aria-expanded={picking} className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-semibold cursor-pointer disabled:opacity-60 ${t.chip}`}>
            <SmilePlus className="w-3.5 h-3.5" /> Emoji
          </button>
          <button type="button" disabled={busy} onClick={() => fileRef.current?.click()} className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-semibold cursor-pointer disabled:opacity-60 ${t.chip}`}>
            <Camera className="w-3.5 h-3.5" /> Foto
          </button>
          {icon && (
            <button type="button" disabled={busy} onClick={() => { setPicking(false); onRemove(); }} className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs cursor-pointer disabled:opacity-60 ${t.muted} ${t.hover}`}>
              <Trash2 className="w-3.5 h-3.5" /> Quitar
            </button>
          )}
        </div>
        <input
          ref={fileRef}
          type="file"
          accept="image/jpeg,image/png,image/webp,image/heic,image/heif"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = "";
            if (file) {
              setPicking(false);
              onPhoto(file);
            }
          }}
        />
      </div>
      {picking && (
        <div className="mt-2 grid grid-cols-8 gap-1" role="listbox" aria-label="Emojis para el icono">
          {ROOM_ICONS.map((e) => (
            <button
              key={e}
              type="button"
              role="option"
              aria-selected={icon === e}
              disabled={busy}
              onClick={() => {
                setPicking(false);
                onEmoji(e);
              }}
              className={`h-10 rounded-xl text-xl flex items-center justify-center cursor-pointer ${icon === e ? t.active : t.hover}`}
            >
              {e}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
