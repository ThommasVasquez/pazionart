"use client";

import { useEffect, useRef, useState } from "react";
import { Camera, Loader2, Trash2, X } from "lucide-react";
import { getApiBase, getStoredToken, intranetFetch, type PazionartUser } from "@/lib/intranet";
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

export function UserAvatar({ name, url, className = "w-10 h-10 text-sm" }: { name: string; url?: string | null; className?: string }) {
  return (
    <span className={`relative inline-flex shrink-0 items-center justify-center rounded-full overflow-hidden bg-[#8D996E]/20 text-[#8D996E] font-semibold ${className}`}>
      {url ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={url} alt={name} className="absolute inset-0 w-full h-full object-cover" />
      ) : (
        Array.from(name.trim())[0]?.toUpperCase() || "?"
      )}
    </span>
  );
}

export default function ProfileModal({
  user,
  isLight,
  onClose,
  onSaved,
}: {
  user: PazionartUser;
  isLight: boolean;
  onClose: () => void;
  onSaved: (user: PazionartUser) => void;
}) {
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
              <UserAvatar name={name || user.name} url={avatarUrl} className="w-20 h-20 text-2xl" />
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
          <label className="block">
            <span className={`block text-xs font-medium mb-1 ${muted}`}>Teléfono / WhatsApp</span>
            <input className={input} value={phone} onChange={(e) => setPhone(e.target.value)} maxLength={25} inputMode="tel" autoComplete="tel" placeholder="+57 300 000 0000" />
          </label>
          <p className={`text-[11px] ${muted}`}>
            Correo: {user.email} · El correo y los permisos los cambia Dirección.
          </p>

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
