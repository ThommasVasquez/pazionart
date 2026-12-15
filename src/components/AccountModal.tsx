"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import {
  ArrowRight,
  Check,
  CheckCircle2,
  Clock,
  ExternalLink,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Lock,
  LogOut,
  Mail,
  Pencil,
  ShieldCheck,
  X,
} from "lucide-react";
import { usePreferences } from "@/context/PreferencesContext";

export interface PazionartUser {
  id: string;
  email: string;
  name: string;
  role: string;
  avatarUrl?: string | null;
  lastLoginAt?: string | null;
  previousLoginAt?: string | null;
}

export interface UserChannel {
  id: string;
  slug: string;
  name: string;
  category: "social" | "booking" | string;
  url: string;
  handle: string;
  status?: "active" | "unassigned" | string;
  lastAccessedAt: string | null;
}

export const AUTH_API_BASE =
  process.env.NEXT_PUBLIC_PAZIONART_AUTH_URL ||
  "https://pazionart-auth.energysoftmedia.workers.dev";

export const SESSION_TOKEN_KEY = "pazionart_session_token";

interface AccountModalProps {
  isOpen: boolean;
  onClose: () => void;
  activeWorld?: "chalets" | "restaurante";
  user: PazionartUser | null;
  channels: UserChannel[];
  onAuthSuccess: (
    user: PazionartUser,
    token: string,
    channels: UserChannel[]
  ) => void;
  onChannelsUpdate: (channels: UserChannel[]) => void;
  onLogout: () => Promise<void> | void;
}

type AuthView = "login" | "forgot";

function formatAccessDateTime(iso: string | null | undefined, isEn: boolean): string {
  if (!iso) return isEn ? "No access recorded yet" : "Sin accesos registrados";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return isEn ? "No access recorded yet" : "Sin accesos registrados";
  }
  return new Intl.DateTimeFormat(isEn ? "en-US" : "es-CO", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
    timeZone: "America/Bogota",
  }).format(date);
}

function ChannelIcon({ slug }: { slug: string }) {
  switch (slug) {
    case "instagram":
      return (
        <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <rect x="2.5" y="2.5" width="19" height="19" rx="5" />
          <circle cx="12" cy="12" r="4" />
          <circle cx="17.5" cy="6.5" r="1" fill="currentColor" stroke="none" />
        </svg>
      );
    case "facebook":
      return (
        <svg viewBox="0 0 24 24" className="w-5 h-5" fill="currentColor" aria-hidden="true">
          <path d="M13.5 21v-8h2.7l.4-3h-3.1V8.1c0-.9.3-1.5 1.6-1.5h1.6V3.9c-.3 0-1.3-.1-2.5-.1-2.5 0-4.2 1.5-4.2 4.3V10H7.3v3H10v8h3.5Z" />
        </svg>
      );
    case "tiktok":
      return (
        <svg viewBox="0 0 24 24" className="w-5 h-5" fill="currentColor" aria-hidden="true">
          <path d="M16.6 5.8A4.6 4.6 0 0 1 15.2 3h-2.8v11.6a2.4 2.4 0 1 1-1.7-2.3V9.5a5.2 5.2 0 1 0 4.5 5.1V8.7a7.3 7.3 0 0 0 4.3 1.4V7.3a4.6 4.6 0 0 1-2.9-1.5Z" />
        </svg>
      );
    case "airbnb":
      return (
        <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M12 3.2c-1.8 0-3.2 2.2-5.4 6.5C4.5 13.8 3.6 15.7 3.6 17a3.8 3.8 0 0 0 6.5 2.7c.7-.7 1.3-1.5 1.9-2.5.6 1 1.2 1.8 1.9 2.5A3.8 3.8 0 0 0 20.4 17c0-1.3-.9-3.2-3-7.3-2.2-4.3-3.6-6.5-5.4-6.5Z" />
          <circle cx="12" cy="14" r="2.2" />
        </svg>
      );
    case "booking":
      return (
        <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <rect x="3" y="3" width="18" height="18" rx="4" />
          <path d="M9 8h3.4a2 2 0 0 1 0 4H9V8Z" />
          <path d="M9 12h4a2.2 2.2 0 0 1 0 4.4H9V12Z" />
        </svg>
      );
    default:
      return <ExternalLink className="w-4 h-4" />;
  }
}

export default function AccountModal({
  isOpen,
  onClose,
  activeWorld = "chalets",
  user,
  channels,
  onAuthSuccess,
  onChannelsUpdate,
  onLogout,
}: AccountModalProps) {
  const { theme, lang } = usePreferences();
  const isLight = theme === "light";
  const isEn = lang === "en";
  const isRestaurante = activeWorld === "restaurante";

  const [view, setView] = useState<AuthView>("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Edición de enlace de un canal dentro del panel
  const [editingSlug, setEditingSlug] = useState<string | null>(null);
  const [editUrl, setEditUrl] = useState("");
  const [editHandle, setEditHandle] = useState("");
  const [savingSlug, setSavingSlug] = useState<string | null>(null);
  const [panelError, setPanelError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;

    const prevOverflow = document.documentElement.style.overflow;
    document.documentElement.style.overflow = "hidden";

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);

    return () => {
      document.documentElement.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const switchView = (next: AuthView) => {
    setView(next);
    setError(null);
    setNotice(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);

    const normalizedEmail = email.trim().toLowerCase();
    if (!normalizedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
      setError(
        isEn
          ? "Please enter a valid email address."
          : "Por favor ingresa un correo electrónico válido."
      );
      return;
    }

    if (view === "forgot") {
      setNotice(
        isEn
          ? "For security, password resets are handled directly by Pazionart administration (pazionartchalets@gmail.com)."
          : "Por seguridad, el restablecimiento de contraseña se gestiona directamente con administración (pazionartchalets@gmail.com)."
      );
      return;
    }

    if (!password) {
      setError(
        isEn ? "Please enter your password." : "Por favor ingresa tu contraseña."
      );
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch(`${AUTH_API_BASE.replace(/\/$/, "")}/api/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: normalizedEmail, password }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        error?: string;
        token?: string;
        user?: PazionartUser;
        channels?: UserChannel[];
      };

      if (!res.ok || !data.ok || !data.token || !data.user) {
        throw new Error(
          data.error ||
            (isEn
              ? "Invalid email or password."
              : "Correo o contraseña incorrectos.")
        );
      }

      setPassword("");
      onAuthSuccess(data.user, data.token, data.channels || []);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : isEn
          ? "Could not sign in. Please try again."
          : "No se pudo iniciar sesión. Intenta nuevamente."
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleOpenChannel = (channel: UserChannel) => {
    const token =
      typeof window !== "undefined"
        ? window.localStorage.getItem(SESSION_TOKEN_KEY)
        : null;
    const optimisticIso = new Date().toISOString();

    onChannelsUpdate(
      channels.map((c) =>
        c.slug === channel.slug ? { ...c, lastAccessedAt: optimisticIso } : c
      )
    );

    if (token) {
      fetch(
        `${AUTH_API_BASE.replace(/\/$/, "")}/api/channels/${encodeURIComponent(
          channel.slug
        )}/access`,
        {
          method: "POST",
          headers: { Authorization: `Bearer ${token}` },
        }
      )
        .then((res) => (res.ok ? res.json() : null))
        .then((data: { ok?: boolean; lastAccessedAt?: string } | null) => {
          if (data?.ok && data.lastAccessedAt) {
            onChannelsUpdate(
              channels.map((c) =>
                c.slug === channel.slug
                  ? { ...c, lastAccessedAt: data.lastAccessedAt || optimisticIso }
                  : c
              )
            );
          }
        })
        .catch(() => {});
    }
  };

  const startEditChannel = (channel: UserChannel) => {
    setPanelError(null);
    setEditingSlug(channel.slug);
    setEditUrl(channel.url);
    setEditHandle(channel.handle || "");
  };

  const handleSaveChannel = async (slug: string) => {
    setPanelError(null);
    const trimmedUrl = editUrl.trim();
    if (!/^https?:\/\//i.test(trimmedUrl)) {
      setPanelError(
        isEn
          ? "Link must start with https://"
          : "El enlace debe comenzar por https://"
      );
      return;
    }

    const token =
      typeof window !== "undefined"
        ? window.localStorage.getItem(SESSION_TOKEN_KEY)
        : null;
    if (!token) return;

    setSavingSlug(slug);
    try {
      const res = await fetch(
        `${AUTH_API_BASE.replace(/\/$/, "")}/api/channels/${encodeURIComponent(
          slug
        )}`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ url: trimmedUrl, handle: editHandle.trim() }),
        }
      );
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        error?: string;
        channels?: UserChannel[];
      };
      if (!res.ok || !data.ok || !data.channels) {
        throw new Error(data.error || "No se pudo actualizar el enlace.");
      }
      onChannelsUpdate(data.channels);
      setEditingSlug(null);
    } catch (err) {
      setPanelError(
        err instanceof Error ? err.message : "No se pudo guardar el enlace."
      );
    } finally {
      setSavingSlug(null);
    }
  };

  const handleSignOutClick = async () => {
    setLoggingOut(true);
    try {
      await onLogout();
    } finally {
      setLoggingOut(false);
    }
  };

  const accentText = isRestaurante
    ? isLight
      ? "text-[#A45D41]"
      : "text-[#D48B6A]"
    : isLight
    ? "text-[#5B6D49]"
    : "text-[#8D996E]";

  const inputClass = `w-full rounded-xl pl-10 pr-4 py-3 text-sm transition-colors focus:outline-none ${
    isLight
      ? isRestaurante
        ? "bg-white border border-[#A45D41]/25 focus:border-[#A45D41] text-[#2A1B14] placeholder:text-[#2A1B14]/45"
        : "bg-white border border-[#8D996E]/30 focus:border-[#5B6D49] text-[#1A2219] placeholder:text-[#1A2219]/45"
      : isRestaurante
      ? "bg-[#120C0A]/80 border border-[#A45D41]/25 focus:border-[#D48B6A] text-[#F5F2ED] placeholder:text-[#F5F2ED]/40"
      : "bg-[#121911]/80 border border-[#8D996E]/25 focus:border-[#8D996E] text-[#F5F2ED] placeholder:text-[#F5F2ED]/40"
  }`;

  const primaryBtnClass = isRestaurante
    ? "bg-[#A45D41] hover:bg-[#bd7356] text-[#F5F2ED]"
    : isLight
    ? "bg-[#5B6D49] hover:bg-[#4a5a3b] text-[#F5F2ED]"
    : "bg-[#8D996E] hover:bg-[#9eb07d] text-[#151D14]";

  const socialChannels = channels.filter((c) => c.category === "social");
  const bookingChannels = channels.filter((c) => c.category !== "social");

  const renderChannelCard = (channel: UserChannel) => {
    const isEditing = editingSlug === channel.slug;
    const isAssigned = channel.status === "active";
    return (
      <div
        key={channel.slug}
        className={`rounded-2xl p-4 sm:p-5 border transition-all flex flex-col justify-between gap-3.5 ${
          isLight
            ? "bg-white/90 border-black/10 hover:border-[#8D996E]/50 shadow-sm"
            : isRestaurante
            ? "bg-[#140E0C]/85 border-[#A45D41]/25 hover:border-[#D48B6A]/45"
            : "bg-[#131B12]/85 border-[#8D996E]/25 hover:border-[#8D996E]/50"
        }`}
      >
        {/* Fila 1: Ícono + Nombre/Handle + Badge Activo (sin colisiones) */}
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div
              className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 border ${
                isLight
                  ? isRestaurante
                    ? "bg-[#A45D41]/10 border-[#A45D41]/25 text-[#A45D41]"
                    : "bg-[#8D996E]/15 border-[#8D996E]/30 text-[#5B6D49]"
                  : isRestaurante
                  ? "bg-[#A45D41]/15 border-[#A45D41]/30 text-[#D48B6A]"
                  : "bg-[#8D996E]/15 border-[#8D996E]/25 text-[#8D996E]"
              }`}
            >
              <ChannelIcon slug={channel.slug} />
            </div>

            <div className="min-w-0">
              <p className="text-sm sm:text-base font-semibold leading-snug truncate">
                {channel.name}
              </p>
              {channel.handle && (
                <p className="text-xs opacity-65 truncate mt-0.5">
                  {channel.handle}
                </p>
              )}
            </div>
          </div>

          <span
            className={`shrink-0 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-mono font-semibold uppercase tracking-wider whitespace-nowrap border ${
              isAssigned
                ? isLight
                  ? "bg-emerald-700/10 text-emerald-800 border-emerald-700/20"
                  : "bg-emerald-400/15 text-emerald-300 border-emerald-400/30"
                : isLight
                ? "bg-red-600/10 text-red-700 border-red-600/25"
                : "bg-red-500/15 text-red-400 border-red-500/35"
            }`}
          >
            <span
              className={`w-1.5 h-1.5 rounded-full ${
                isAssigned
                  ? isLight
                    ? "bg-emerald-600"
                    : "bg-emerald-400"
                  : "bg-red-500"
              }`}
            />
            {isAssigned
              ? isEn
                ? "Active"
                : "Activo"
              : isEn
              ? "Unassigned"
              : "Sin Asignar"}
          </span>
        </div>

        {/* Fila 2: Último acceso con fecha y hora */}
        <div
          className={`pt-2.5 border-t flex items-start gap-2 text-xs leading-snug ${
            isLight
              ? "border-black/8 text-[#1A2219]/70"
              : "border-white/10 text-[#F5F2ED]/65"
          }`}
        >
          <Clock className="w-3.5 h-3.5 shrink-0 mt-0.5 opacity-75" />
          <span className="min-w-0 break-words">
            {isEn ? "Last access:" : "Último acceso:"}{" "}
            <strong className={isLight ? "text-[#1A2219]" : "text-[#F5F2ED]/95"}>
              {formatAccessDateTime(channel.lastAccessedAt, isEn)}
            </strong>
          </span>
        </div>

        {/* Fila 3: Acciones limpias y bien separadas */}
        <div className="flex items-center gap-2">
          <a
            href={channel.url}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => handleOpenChannel(channel)}
            className={`flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold tracking-wider uppercase whitespace-nowrap transition-all cursor-pointer ${primaryBtnClass}`}
          >
            <span>{isEn ? "Open" : "Entrar"}</span>
            <ExternalLink className="w-3.5 h-3.5 shrink-0" />
          </a>

          <button
            type="button"
            onClick={() =>
              isEditing ? setEditingSlug(null) : startEditChannel(channel)
            }
            title={isEn ? "Edit link" : "Editar enlace"}
            aria-label={
              isEn
                ? `Edit ${channel.name} link`
                : `Editar enlace de ${channel.name}`
            }
            className={`shrink-0 inline-flex items-center justify-center w-10 h-10 rounded-xl border transition-colors cursor-pointer ${
              isEditing
                ? isRestaurante
                  ? "border-[#D48B6A] bg-[#A45D41]/20 text-[#F5F2ED]"
                  : "border-[#8D996E] bg-[#8D996E]/20 text-[#8D996E]"
                : isLight
                ? "border-black/15 text-[#1A2219]/65 hover:text-[#1A2219] hover:bg-black/5"
                : "border-white/15 text-[#F5F2ED]/65 hover:text-[#F5F2ED] hover:bg-white/10"
            }`}
          >
            <Pencil className="w-4 h-4" />
          </button>
        </div>

        {/* Editor rápido de URL */}
        {isEditing && (
          <div className="pt-3 border-t border-white/10 space-y-2.5">
            <input
              type="url"
              value={editUrl}
              onChange={(e) => setEditUrl(e.target.value)}
              placeholder="https://..."
              className={`w-full rounded-xl px-3 py-2.5 text-xs focus:outline-none ${
                isLight
                  ? "bg-[#F7F5EE] border border-black/15 text-[#1A2219]"
                  : "bg-black/35 border border-white/15 text-[#F5F2ED]"
              }`}
            />
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
              <input
                type="text"
                value={editHandle}
                onChange={(e) => setEditHandle(e.target.value)}
                placeholder={isEn ? "Label / @handle" : "Etiqueta / @usuario"}
                className={`flex-1 rounded-xl px-3 py-2.5 text-xs focus:outline-none ${
                  isLight
                    ? "bg-[#F7F5EE] border border-black/15 text-[#1A2219]"
                    : "bg-black/35 border border-white/15 text-[#F5F2ED]"
                }`}
              />
              <button
                type="button"
                disabled={savingSlug === channel.slug}
                onClick={() => handleSaveChannel(channel.slug)}
                className={`inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-semibold whitespace-nowrap cursor-pointer ${primaryBtnClass}`}
              >
                {savingSlug === channel.slug ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Check className="w-3.5 h-3.5" />
                )}
                <span>{isEn ? "Save" : "Guardar"}</span>
              </button>
            </div>
          </div>
        )}
      </div>
    );
  };

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center p-3 sm:p-6 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="account-modal-title"
    >
      {/* Backdrop */}
      <div
        onClick={onClose}
        className={`fixed inset-0 backdrop-blur-md transition-opacity duration-300 ${
          isLight
            ? "bg-[#140D0B]/45"
            : isRestaurante
            ? "bg-[#140D0B]/85"
            : "bg-[#111710]/85"
        }`}
      />

      {/* Dialog */}
      <div
        className={`relative w-full ${
          user ? "max-w-3xl" : "max-w-md"
        } rounded-3xl p-5 sm:p-7 md:p-8 shadow-2xl z-10 max-h-[92vh] overflow-y-auto backdrop-blur-xl transition-all duration-300 my-auto ${
          isLight
            ? isRestaurante
              ? "bg-[#FAF6F0] text-[#2A1B14] border border-[#A45D41]/30"
              : "bg-[#F7F5EE] text-[#1A2219] border border-[#8D996E]/30"
            : isRestaurante
            ? "bg-[#1C1512]/98 text-[#F5F2ED] border border-[#A45D41]/35"
            : "bg-[#1B241A]/98 text-[#F5F2ED] border border-[#8D996E]/30"
        }`}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label={isEn ? "Close account modal" : "Cerrar ventana de cuenta"}
          className={`absolute top-5 right-5 p-2 rounded-full transition-colors cursor-pointer ${
            isLight
              ? "text-[#1A2219]/60 hover:text-[#1A2219] hover:bg-black/5"
              : "text-[#F5F2ED]/60 hover:text-[#F5F2ED] hover:bg-white/10"
          }`}
        >
          <X className="w-5 h-5" />
        </button>

        {user ? (
          /* ================================================================
             PANEL DE ACCESOS DEL USUARIO (Redes Sociales + Airbnb & Booking)
             ================================================================ */
          <div className="space-y-6">
            {/* Cabecera del panel */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pr-10">
              <div className="flex items-center gap-3.5">
                <div
                  className={`relative w-14 h-14 rounded-2xl overflow-hidden flex items-center justify-center text-xl font-bold border-2 shrink-0 ${
                    isRestaurante
                      ? "bg-[#A45D41]/20 border-[#A45D41]/50 text-[#D48B6A]"
                      : isLight
                      ? "bg-[#5B6D49]/15 border-[#5B6D49]/40 text-[#5B6D49]"
                      : "bg-[#8D996E]/20 border-[#8D996E]/50 text-[#8D996E]"
                  }`}
                >
                  {user.avatarUrl ? (
                    <Image
                      src={user.avatarUrl}
                      alt={user.name}
                      fill
                      className="object-cover"
                    />
                  ) : (
                    user.name.trim().charAt(0).toUpperCase()
                  )}
                </div>
                <div>
                  <span
                    className={`inline-flex items-center gap-1.5 text-[11px] font-mono uppercase tracking-[0.18em] ${accentText}`}
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>{isEn ? "Access Panel" : "Panel de Accesos"}</span>
                  </span>
                  <h2
                    id="account-modal-title"
                    className="text-2xl sm:text-3xl font-normal leading-tight"
                  >
                    {isEn ? `Welcome, ${user.name}` : `Hola, ${user.name}`}
                  </h2>
                  <p className="text-xs opacity-70">{user.email}</p>
                </div>
              </div>
            </div>

            {/* Indicador destacado de Último acceso (fecha y hora) */}
            <div
              className={`rounded-2xl p-4 border flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                isLight
                  ? isRestaurante
                    ? "bg-[#A45D41]/8 border-[#A45D41]/25"
                    : "bg-[#8D996E]/12 border-[#8D996E]/30"
                  : isRestaurante
                  ? "bg-[#A45D41]/12 border-[#A45D41]/30"
                  : "bg-[#8D996E]/12 border-[#8D996E]/30"
              }`}
            >
              <div className="flex items-center gap-3">
                <div
                  className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                    isLight ? "bg-white/80" : "bg-black/25"
                  } ${accentText}`}
                >
                  <Clock className="w-4 h-4" />
                </div>
                <div>
                  <span className="block text-[11px] font-mono uppercase tracking-wider opacity-70">
                    {isEn ? "Last account access" : "Último acceso a la cuenta"}
                  </span>
                  <span className="text-sm font-semibold">
                    {formatAccessDateTime(
                      user.previousLoginAt || user.lastLoginAt,
                      isEn
                    )}
                  </span>
                </div>
              </div>

              {user.lastLoginAt && user.previousLoginAt && (
                <div className="text-left sm:text-right text-[11px] opacity-70">
                  <span className="block">
                    {isEn ? "Current session:" : "Sesión actual:"}
                  </span>
                  <span className="font-medium">
                    {formatAccessDateTime(user.lastLoginAt, isEn)}
                  </span>
                </div>
              )}
            </div>

            {panelError && (
              <div
                role="alert"
                className="rounded-xl bg-red-500/15 border border-red-400/40 px-3.5 py-2.5 text-xs text-red-400"
              >
                {panelError}
              </div>
            )}

            {/* Redes Sociales */}
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <p
                  className={`text-xs font-mono font-semibold uppercase tracking-[0.2em] ${accentText}`}
                >
                  {isEn ? "Social Networks" : "Redes Sociales"}
                </p>
                <span className="text-[11px] opacity-60 whitespace-nowrap">
                  {socialChannels.length}{" "}
                  {isEn ? "platforms" : "plataformas"}
                </span>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                {socialChannels.map(renderChannelCard)}
              </div>
            </div>

            {/* Plataformas de Alojamiento / Reservas */}
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <p
                  className={`text-xs font-mono font-semibold uppercase tracking-[0.2em] ${accentText}`}
                >
                  {isEn ? "Booking Platforms" : "Plataformas de Reservas"}
                </p>
                <span className="text-[11px] opacity-60 whitespace-nowrap">
                  {bookingChannels.length}{" "}
                  {isEn ? "platforms" : "plataformas"}
                </span>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                {bookingChannels.map(renderChannelCard)}
              </div>
            </div>

            {/* Footer del panel */}
            <div
              className={`pt-4 border-t flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                isLight ? "border-black/10" : "border-white/10"
              }`}
            >
              <span className="text-xs opacity-65 leading-relaxed">
                {isEn
                  ? "Tip: use the pencil button on any card to update its direct URL."
                  : "Tip: usa el botón de lápiz en cualquier tarjeta para guardar su URL directa."}
              </span>
              <button
                type="button"
                onClick={handleSignOutClick}
                disabled={loggingOut}
                className={`w-full sm:w-auto shrink-0 whitespace-nowrap inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl text-xs font-semibold tracking-[0.12em] uppercase transition-all cursor-pointer border ${
                  isLight
                    ? "border-black/15 hover:bg-black/5 text-[#1A2219]"
                    : "border-white/15 hover:bg-white/10 text-[#F5F2ED]"
                }`}
              >
                {loggingOut ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <LogOut className="w-4 h-4" />
                )}
                <span>{isEn ? "Sign out" : "Cerrar sesión"}</span>
              </button>
            </div>
          </div>
        ) : (
          /* ================================================================
             VISTA DE INICIO DE SESIÓN (SIN CREAR CUENTA)
             ================================================================ */
          <>
            <div className="flex flex-col items-center text-center mb-6">
              <div
                className={`w-12 h-12 rounded-2xl flex items-center justify-center mb-3 border ${
                  isLight
                    ? isRestaurante
                      ? "bg-[#A45D41]/10 border-[#A45D41]/25"
                      : "bg-[#8D996E]/15 border-[#8D996E]/30"
                    : isRestaurante
                    ? "bg-[#A45D41]/15 border-[#A45D41]/30"
                    : "bg-[#8D996E]/15 border-[#8D996E]/25"
                }`}
              >
                <div className="relative w-7 h-7">
                  <Image
                    src="/brand/simbolo-pazionart.svg"
                    alt="Pazionart"
                    fill
                    className="object-contain"
                  />
                </div>
              </div>

              <span
                className={`text-[11px] font-mono uppercase tracking-[0.22em] mb-1 ${accentText}`}
              >
                {isEn ? "Pazionart Account" : "Cuenta Pazionart"}
              </span>

              <h2
                id="account-modal-title"
                className="text-3xl sm:text-4xl font-normal leading-tight"
              >
                {view === "login"
                  ? isEn
                    ? "Sign in"
                    : "Iniciar sesión"
                  : isEn
                  ? "Recover access"
                  : "Recuperar acceso"}
              </h2>

              <p
                className={`text-xs sm:text-sm font-light mt-1.5 max-w-xs ${
                  isLight ? "opacity-70" : "text-[#F5F2ED]/65"
                }`}
              >
                {view === "login"
                  ? isEn
                    ? "Enter your credentials to access your Pazionart account."
                    : "Ingresa tus credenciales para acceder a tu cuenta Pazionart."
                  : isEn
                  ? "Enter your email to see how to reset your password."
                  : "Ingresa tu correo para ver cómo restablecer tu contraseña."}
              </p>
            </div>

            <form onSubmit={handleSubmit} noValidate className="space-y-4">
              <div>
                <label
                  htmlFor="account-email"
                  className="block text-xs font-medium mb-1.5 opacity-85"
                >
                  {isEn ? "Email address" : "Correo electrónico"}
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 opacity-50 pointer-events-none" />
                  <input
                    id="account-email"
                    type="email"
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="usuario@pazionart.com"
                    className={inputClass}
                  />
                </div>
              </div>

              {view === "login" && (
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label
                      htmlFor="account-password"
                      className="block text-xs font-medium opacity-85"
                    >
                      {isEn ? "Password" : "Contraseña"}
                    </label>
                    <button
                      type="button"
                      onClick={() => switchView("forgot")}
                      className={`text-xs hover:underline cursor-pointer ${accentText}`}
                    >
                      {isEn ? "Forgot password?" : "¿Olvidaste tu contraseña?"}
                    </button>
                  </div>
                  <div className="relative">
                    <Lock className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 opacity-50 pointer-events-none" />
                    <input
                      id="account-password"
                      type={showPassword ? "text" : "password"}
                      autoComplete="current-password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="••••••••"
                      className={`${inputClass} pr-11`}
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={
                        showPassword
                          ? isEn
                            ? "Hide password"
                            : "Ocultar contraseña"
                          : isEn
                          ? "Show password"
                          : "Mostrar contraseña"
                      }
                      className="absolute right-3 top-1/2 -translate-y-1/2 p-1 opacity-60 hover:opacity-100 cursor-pointer"
                    >
                      {showPassword ? (
                        <EyeOff className="w-4 h-4" />
                      ) : (
                        <Eye className="w-4 h-4" />
                      )}
                    </button>
                  </div>
                </div>
              )}

              {error && (
                <div
                  role="alert"
                  className="rounded-xl bg-red-500/15 border border-red-400/40 px-3.5 py-2.5 text-xs text-red-400"
                >
                  {error}
                </div>
              )}

              {notice && (
                <div
                  role="status"
                  className={`rounded-xl px-3.5 py-3 text-xs leading-relaxed border flex items-start gap-2.5 ${
                    isLight
                      ? "bg-[#8D996E]/12 border-[#8D996E]/35 text-[#1A2219]"
                      : "bg-[#8D996E]/15 border-[#8D996E]/35 text-[#F5F2ED]"
                  }`}
                >
                  <ShieldCheck className={`w-4 h-4 shrink-0 mt-0.5 ${accentText}`} />
                  <span>{notice}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                className={`w-full py-3.5 rounded-2xl text-xs sm:text-sm font-semibold tracking-[0.16em] uppercase transition-all duration-300 shadow-lg hover:scale-[1.01] disabled:opacity-60 flex items-center justify-center gap-2 cursor-pointer ${primaryBtnClass}`}
              >
                {submitting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>{isEn ? "Signing in..." : "Ingresando..."}</span>
                  </>
                ) : view === "forgot" ? (
                  <>
                    <KeyRound className="w-4 h-4" />
                    <span>{isEn ? "Continue" : "Continuar"}</span>
                  </>
                ) : (
                  <>
                    <span>{isEn ? "Sign in" : "Ingresar"}</span>
                    <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </button>

              {view === "forgot" && (
                <button
                  type="button"
                  onClick={() => switchView("login")}
                  className="w-full text-center text-xs opacity-70 hover:opacity-100 underline cursor-pointer pt-1"
                >
                  {isEn ? "Back to sign in" : "Volver a iniciar sesión"}
                </button>
              )}
            </form>
          </>
        )}
      </div>
    </div>
  );
}
