"use client";

import LanguageSwitch from "@/components/LanguageSwitch";
import { TEXT_SIZES, setTextSize, useTextSize } from "@/lib/textSize";
import { createContext, useContext, useEffect, useRef, useState } from "react";
import { Camera, Loader2, Trash2, X } from "lucide-react";
import { getApiBase, getStoredToken, intranetFetch, type PazionartUser } from "@/lib/intranet";
import { awayDateLabel, nextShiftLabel } from "@/lib/roleEmoji";
import { PushSettings } from "./AppInstallCard";

/** Recorta la foto al centro en cuadrado y la reduce a 512 px (JPEG) para que pese poco. */
export async function squareJpeg(file: File, size = 512): Promise<Blob> {
  const bitmap = await createImageBitmap(file).catch(() => {
    throw new Error("No pudimos leer esa foto. Prueba con una JPG o PNG.");
  });
  const side = Math.min(bitmap.width, bitmap.height);
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("No se pudo procesar la foto.");
  ctx.drawImage(bitmap, (bitmap.width - side) / 2, (bitmap.height - side) / 2, side, side, 0, 0, size, size);
  bitmap.close?.();
  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("No se pudo procesar la foto."))), "image/jpeg", 0.88)
  );
}

/** Insignia de cada persona junto a su foto: emoji del cargo y, si está de vacaciones, hasta cuándo. */
export interface PersonBadge {
  emoji: string | null;
  title: string;
  awayUntil: string | null;
  /** Aura: «on» en su turno (verde azulado), «off» fuera de horario (rosa y rojo), null sin turnos publicados. */
  status: "on" | "off" | null;
  nextStart: number | null;
  mode: "turnos" | "siempre";
  manualOff: boolean;
  /** Emoji automático según el cargo y el elegido por la persona (vacío = automático). */
  autoEmoji: string | null;
  customEmoji: string;
}
export const PersonBadgeContext = createContext<ReadonlyMap<string, PersonBadge>>(new Map());

export function usePersonBadge(userId?: string | null): PersonBadge | undefined {
  return useContext(PersonBadgeContext).get(userId || "");
}

export function awayLabel(until: string): string {
  return `De vacaciones hasta el ${awayDateLabel(until)}: no contactar`;
}

/** «Fuera de horario laboral · entra mañana 8:00 a. m.»; puesto a mano: «Fuera de horario: no contactar». */
export function offShiftLabel(nextStart: number | null, manual = false): string {
  if (manual) return "Fuera de horario: no contactar";
  return nextStart ? `Fuera de horario laboral · entra ${nextShiftLabel(nextStart, Date.now())}` : "Fuera de horario laboral";
}

export function UserAvatar({
  name,
  url,
  className = "w-10 h-10 text-sm",
  userId,
  aura = true,
}: {
  name: string;
  url?: string | null;
  className?: string;
  /** Con el id se muestra la insignia del cargo (y el 🚫 de vacaciones) abajo a la derecha. */
  userId?: string | null;
  /** Aura según su horario (verde azulado en turno, rosa y rojo fuera). En las fotos diminutas se apaga. */
  aura?: boolean;
}) {
  const badge = usePersonBadge(userId);
  const away = badge?.awayUntil || null;
  // 🚫 sobre el emoji: de vacaciones o «fuera de horario» puesto a mano.
  const blocked = Boolean(away || badge?.manualOff);
  const show = Boolean(badge && (badge.emoji || blocked));
  const status = aura ? badge?.status || null : null;
  const label = badge
    ? [badge.title, away ? awayLabel(away) : badge.status === "off" ? offShiftLabel(badge.nextStart, badge.manualOff) : badge.status === "on" ? "En horario laboral" : ""].filter(Boolean).join(" · ")
    : "";
  return (
    <span className={`relative inline-flex shrink-0 @container ${className}`}>
      {status && <span className={status === "off" ? "pz-aura pz-aura-off" : "pz-aura"} aria-hidden />}
      <span className="absolute inset-0 inline-flex items-center justify-center rounded-full overflow-hidden bg-[#8D996E]/20 text-[#8D996E] font-semibold">
        {url ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={url} alt={name} className={`absolute inset-0 w-full h-full object-cover ${blocked ? "grayscale-[60%]" : ""}`} />
        ) : (
          Array.from(name.trim())[0]?.toUpperCase() || "?"
        )}
      </span>
      {show && (
        <span
          role="img"
          aria-label={label}
          title={label}
          className="absolute -right-[12%] -bottom-[12%] inline-flex items-center justify-center leading-none select-none [filter:drop-shadow(0_1px_1.5px_rgba(0,0,0,0.5))]"
          style={{ fontSize: "44cqw" }}
        >
          {badge?.emoji && <span className={blocked ? "opacity-75" : ""}>{badge.emoji}</span>}
          {blocked && <span className={badge?.emoji ? "absolute inset-0 flex items-center justify-center scale-[1.3]" : ""}>🚫</span>}
        </span>
      )}
    </span>
  );
}

const BADGE_EMOJIS = ["⚡", "🔥", "🌿", "⭐", "🎨", "🎧", "☕", "🍷", "❤️", "🚀", "🌙", "🦋"];

/** Emoji de la insignia junto a la foto: automático según el cargo o uno elegido. Se guarda al tocar. */
function BadgeEmojiSettings({ userId, isLight, onChanged }: { userId: string; isLight: boolean; onChanged?: () => void }) {
  const badge = usePersonBadge(userId);
  const [custom, setCustom] = useState(badge?.customEmoji || "");
  const [other, setOther] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const muted = isLight ? "text-[#1A2219]/60" : "text-[#F5F2ED]/55";
  const idle = isLight ? "border-[#1A2219]/15" : "border-[#8D996E]/20";

  const save = async (emoji: string) => {
    const prev = custom;
    setCustom(emoji);
    setBusy(true);
    setError(null);
    try {
      await intranetFetch("/api/me/profile", { method: "PATCH", body: JSON.stringify({ badgeEmoji: emoji }) });
      setOther("");
      onChanged?.();
    } catch (e) {
      setCustom(prev);
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  const chip = (on: boolean) => `h-9 min-w-9 px-2 rounded-lg border text-base leading-none cursor-pointer disabled:opacity-60 ${on ? "border-[#8D996E] bg-[#8D996E]/20" : idle}`;

  return (
    <div>
      <span className={`flex items-center gap-2 text-xs font-medium mb-1 ${muted}`}>
        Emoji de mi insignia {busy && <Loader2 className="w-3 h-3 animate-spin" />}
      </span>
      <div className="flex flex-wrap gap-1.5">
        <button type="button" disabled={busy} onClick={() => custom && void save("")} className={`${chip(!custom)} text-xs font-semibold`} aria-pressed={!custom}>
          Automático {badge?.autoEmoji || ""}
        </button>
        {BADGE_EMOJIS.map((e) => (
          <button key={e} type="button" disabled={busy} onClick={() => custom !== e && void save(e)} className={chip(custom === e)} aria-pressed={custom === e} aria-label={`Usar ${e}`}>
            {e}
          </button>
        ))}
        <input
          value={other}
          onChange={(e) => setOther(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              if (other.trim()) void save(other.trim());
            }
          }}
          onBlur={() => other.trim() && other.trim() !== custom && void save(other.trim())}
          placeholder="Otro"
          maxLength={8}
          aria-label="Otro emoji"
          className={`h-9 w-16 px-2 rounded-lg border bg-transparent text-center text-base outline-none ${custom && !BADGE_EMOJIS.includes(custom) ? "border-[#8D996E] bg-[#8D996E]/20" : idle}`}
        />
      </div>
      {error && <p className="text-xs text-red-400 mt-1">{error}</p>}
    </div>
  );
}

/** Disponibilidad en el perfil: según turnos o 24/7, y «fuera de horario» a mano. Se guarda al tocar. */
function AvailabilitySettings({ userId, isLight, onChanged }: { userId: string; isLight: boolean; onChanged?: () => void }) {
  const badge = usePersonBadge(userId);
  const [mode, setMode] = useState<"turnos" | "siempre">(badge?.mode || "turnos");
  const [off, setOff] = useState(Boolean(badge?.manualOff));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const muted = isLight ? "text-[#1A2219]/60" : "text-[#F5F2ED]/55";
  const box = isLight ? "border-[#1A2219]/10 bg-[#1A2219]/[0.03]" : "border-[#8D996E]/15 bg-[#0F150E]/60";

  const save = async (next: { mode: "turnos" | "siempre"; off: boolean }) => {
    const prev = { mode, off };
    setMode(next.mode);
    setOff(next.off);
    setBusy(true);
    setError(null);
    try {
      await intranetFetch("/api/me/profile", { method: "PATCH", body: JSON.stringify({ availability: next }) });
      onChanged?.();
    } catch (e) {
      setMode(prev.mode);
      setOff(prev.off);
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const now = off ? "Fuera de horario" : mode === "siempre" ? "De turno 24/7" : badge?.status === "on" ? "En horario (según tus turnos)" : badge?.status === "off" ? "Fuera de horario (según tus turnos)" : "Sin turnos publicados: sin aura";
  const nowColor = off || (mode === "turnos" && badge?.status === "off") ? "text-rose-400" : mode === "siempre" || badge?.status === "on" ? "text-teal-400" : muted;

  return (
    <div className={`rounded-xl border p-3 space-y-3 ${box}`}>
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-sm font-semibold font-sans">Disponibilidad</p>
          <p className={`text-[11px] ${nowColor}`}>Ahora: {now}</p>
        </div>
        {busy && <Loader2 className={`w-4 h-4 animate-spin ${muted}`} />}
      </div>

      <label className="flex items-center justify-between gap-3 cursor-pointer">
        <span>
          <span className="block text-sm">Fuera de horario</span>
          <span className={`block text-[11px] ${muted}`}>Tu aura se pone rosa y roja y el celular no te avisa de mensajes ni llamadas hasta que lo apagues (igual te llegan).</span>
        </span>
        <button
          type="button"
          role="switch"
          aria-checked={off}
          aria-label="Fuera de horario"
          disabled={busy}
          onClick={() => void save({ mode, off: !off })}
          className={`relative shrink-0 w-11 h-6 rounded-full transition-colors cursor-pointer disabled:opacity-60 ${off ? "bg-rose-500" : isLight ? "bg-[#1A2219]/20" : "bg-[#F5F2ED]/20"}`}
        >
          <span className={`absolute top-0.5 left-0.5 w-5 h-5 rounded-full bg-white shadow transition-transform ${off ? "translate-x-5" : ""}`} />
        </button>
      </label>

      <div>
        <span className={`block text-[11px] mb-1.5 ${muted}`}>Mi horario</span>
        <div className="grid grid-cols-2 gap-1.5">
          {([
            ["turnos", "Según mis turnos"],
            ["siempre", "De turno 24/7"],
          ] as const).map(([id, label]) => (
            <button
              key={id}
              type="button"
              aria-pressed={mode === id}
              disabled={busy}
              onClick={() => mode !== id && void save({ mode: id, off })}
              className={`px-3 py-2 rounded-lg border text-xs font-semibold cursor-pointer disabled:opacity-60 ${
                mode === id ? "border-[#8D996E] bg-[#8D996E]/20" : isLight ? "border-[#1A2219]/15" : "border-[#8D996E]/20"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
        <span className={`block text-[10.5px] mt-1.5 ${muted}`}>{mode === "turnos" ? "Fuera de tus turnos y en vacaciones el celular no te avisa; los mensajes y llamadas quedan esperándote." : "Te avisa a toda hora, salvo si te marcas fuera de horario o estás de vacaciones."}</span>
      </div>
      {error && <p className="text-xs text-red-400">{error}</p>}
    </div>
  );
}

/** El cambio se ve de inmediato y queda guardado en este dispositivo, sin tocar «Guardar». */
function TextSizeSettings({ isLight }: { isLight: boolean }) {
  const size = useTextSize();
  const muted = isLight ? "text-[#5A6258]" : "text-[#B8B3A8]";
  return (
    <div className={`rounded-2xl border p-4 space-y-3 ${isLight ? "border-[#1A2219]/10" : "border-[#8D996E]/20"}`}>
      <div>
        <p id="text-size-title" className="text-sm font-semibold">Tamaño de letra</p>
        <p className={`text-[11px] ${muted}`}>Se guarda en este dispositivo.</p>
      </div>
      <div role="radiogroup" aria-labelledby="text-size-title" className="grid grid-cols-4 gap-2">
        {TEXT_SIZES.map((s, i) => (
          <button
            key={s.id}
            type="button"
            role="radio"
            aria-checked={size === s.id}
            onClick={() => setTextSize(s.id)}
            className={`flex flex-col items-center justify-end gap-1 rounded-xl border px-1 py-2 cursor-pointer ${
              size === s.id ? "bg-[#8D996E] text-[#151D14] border-[#8D996E]" : isLight ? "border-[#1A2219]/10" : "border-[#8D996E]/25"
            }`}
          >
            <span aria-hidden className="font-semibold leading-none" style={{ fontSize: 14 + i * 4 }}>A</span>
            <span className="leading-tight text-center" style={{ fontSize: 11 }}>{s.label}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

export default function ProfileModal({
  user,
  isLight,
  onClose,
  onSaved,
  onAvailabilityChanged,
}: {
  user: PazionartUser;
  isLight: boolean;
  onClose: () => void;
  onSaved: (user: PazionartUser) => void;
  onAvailabilityChanged?: () => void;
}) {
  const myBadge = usePersonBadge(user.id);
  const [name, setName] = useState(user.name);
  const [jobTitle, setJobTitle] = useState(user.jobTitle || "");
  const [phone, setPhone] = useState(user.phone || "");
  const [avatarUrl, setAvatarUrl] = useState<string | null>(user.avatarUrl || null);
  const [saving, setSaving] = useState(false);
  const [photoBusy, setPhotoBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);

  const uploadPhoto = async (file: File) => {
    setError(null);
    if (!file.type.startsWith("image/")) {
      setError("Elige una imagen (JPG, PNG o WebP).");
      return;
    }
    setPhotoBusy(true);
    try {
      const blob = await squareJpeg(file);
      const form = new FormData();
      form.append("avatar", blob, "avatar.jpg");
      const res = await fetch(`${getApiBase()}/api/me/avatar`, {
        method: "POST",
        headers: { Authorization: `Bearer ${getStoredToken() || ""}` },
        body: form,
      });
      const data = (await res.json()) as { ok: boolean; error?: string; user?: PazionartUser };
      if (!res.ok || !data.user) throw new Error(data.error || "No se pudo subir la foto.");
      setAvatarUrl(data.user.avatarUrl || null);
      onSaved(data.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo subir la foto.");
    } finally {
      setPhotoBusy(false);
    }
  };

  const removePhoto = async () => {
    setPhotoBusy(true);
    setError(null);
    try {
      const res = await intranetFetch<{ ok: boolean; user: PazionartUser }>("/api/me/avatar", { method: "DELETE" });
      setAvatarUrl(null);
      onSaved(res.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo quitar la foto.");
    } finally {
      setPhotoBusy(false);
    }
  };

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const res = await intranetFetch<{ ok: boolean; user: PazionartUser }>("/api/me/profile", {
        method: "PATCH",
        body: JSON.stringify({ name, jobTitle, phone }),
      });
      onSaved(res.user);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo guardar tu perfil.");
    } finally {
      setSaving(false);
    }
  };

  const card = isLight ? "bg-white text-[#1A2219] border-[#1A2219]/10" : "bg-[#1B251A] text-[#F5F2ED] border-[#8D996E]/20";
  const input = `w-full px-3 py-2.5 rounded-xl border text-sm focus:outline-none focus:border-[#8D996E] ${
    isLight ? "bg-[#F7F5EE] border-[#1A2219]/10" : "bg-[#151D14] border-[#8D996E]/25"
  }`;
  const muted = isLight ? "text-[#5A6258]" : "text-[#B8B3A8]";

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="profile-title"
        className={`w-full max-w-md max-h-[92vh] overflow-y-auto rounded-3xl border shadow-2xl ${card}`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 pt-5 pb-3 flex items-center justify-between">
          <p id="profile-title" className="text-lg font-semibold">Mi perfil</p>
          <button type="button" onClick={onClose} aria-label="Cerrar" className={`p-1.5 rounded-lg cursor-pointer ${muted}`}>
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={save} className="px-6 pb-6 space-y-4">
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              disabled={photoBusy}
              className="relative group rounded-full cursor-pointer"
              aria-label="Cambiar foto"
            >
              <UserAvatar name={name || user.name} url={avatarUrl} userId={user.id} className="w-20 h-20 text-2xl" />
              <span className="absolute inset-0 rounded-full bg-black/45 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity">
                <Camera className="w-5 h-5 text-white" />
              </span>
              {photoBusy && (
                <span className="absolute inset-0 rounded-full bg-black/55 flex items-center justify-center">
                  <Loader2 className="w-5 h-5 text-white animate-spin" />
                </span>
              )}
            </button>
            <div className="space-y-1.5">
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                disabled={photoBusy}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#8D996E] text-[#151D14] text-xs font-semibold cursor-pointer"
              >
                <Camera className="w-3.5 h-3.5" /> {avatarUrl ? "Cambiar foto" : "Subir foto"}
              </button>
              {avatarUrl && (
                <button
                  type="button"
                  onClick={() => void removePhoto()}
                  disabled={photoBusy}
                  className={`flex items-center gap-1.5 text-[11px] cursor-pointer hover:text-red-400 ${muted}`}
                >
                  <Trash2 className="w-3 h-3" /> Quitar foto
                </button>
              )}
              <p className={`text-[11px] ${muted}`}>Se recorta cuadrada automáticamente.</p>
            </div>
            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                e.target.value = "";
                if (f) void uploadPhoto(f);
              }}
            />
          </div>

          <label className="block">
            <span className={`block text-xs font-medium mb-1 ${muted}`}>Nombre (puedes ponerle tu emoji 😉)</span>
            <input className={input} value={name} onChange={(e) => setName(e.target.value)} maxLength={60} required />
          </label>
          <label className="block">
            <span className={`block text-xs font-medium mb-1 ${muted}`}>Cargo</span>
            <input className={input} value={jobTitle} onChange={(e) => setJobTitle(e.target.value)} maxLength={60} placeholder="Ej. Chef principal, Recepción, Marketing" />
          </label>
          {/* Por ahora solo Sergio elige el emoji de su insignia; los demás llevan el de su cargo. */}
          {user.canManagePermissions && <BadgeEmojiSettings userId={user.id} isLight={isLight} onChanged={onAvailabilityChanged} />}
          <label className="block">
            <span className={`block text-xs font-medium mb-1 ${muted}`}>Teléfono / WhatsApp</span>
            <input className={input} value={phone} onChange={(e) => setPhone(e.target.value)} maxLength={25} inputMode="tel" autoComplete="tel" placeholder="+57 300 000 0000" />
          </label>
          <p className={`text-[11px] ${muted}`}>
            Correo: {user.email} · El correo y los permisos los cambia Dirección.
          </p>

          {/* Se vuelve a montar cuando llega el estado del equipo: así arranca con su 24/7 y su «fuera de horario» reales. */}
          <AvailabilitySettings key={myBadge ? `${myBadge.mode}-${myBadge.manualOff}` : "cargando"} userId={user.id} isLight={isLight} onChanged={onAvailabilityChanged} />

          <div className={`rounded-2xl border p-4 flex items-center justify-between gap-3 ${isLight ? "border-[#1A2219]/10" : "border-[#8D996E]/20"}`}>
            <div>
              <p className="text-sm font-semibold">Idioma</p>
              <p className={`text-[11px] ${muted}`}>Se guarda en este dispositivo.</p>
            </div>
            <LanguageSwitch />
          </div>

          <TextSizeSettings isLight={isLight} />

          <PushSettings user={user} isLight={isLight} onSaved={onSaved} />

          {error && <p className="text-xs text-red-400">{error}</p>}

          <div className="flex justify-end gap-2 pt-1">
            <button type="button" onClick={onClose} className={`px-4 py-2.5 rounded-xl text-sm cursor-pointer ${muted}`}>
              Cancelar
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#8D996E] text-[#151D14] text-sm font-semibold cursor-pointer disabled:opacity-60"
            >
              {saving && <Loader2 className="w-4 h-4 animate-spin" />} Guardar
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
