"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Check,
  CheckCircle2,
  Clock,
  ExternalLink,
  Eye,
  EyeOff,
  KeyRound,
  LayoutDashboard,
  LayoutGrid,
  Loader2,
  Lock,
  LogOut,
  Mail,
  Pencil,
  Power,
  ShieldCheck,
  Trash2,
  Users,
  X,
} from "lucide-react";
import { usePreferences } from "@/context/PreferencesContext";
import { deviceHint, getDeviceId, setDeviceId, setPendingToken } from "@/lib/intranet";

export interface PazionartUser {
  id: string;
  email: string;
  name: string;
  role: string;
  disabled?: boolean;
  avatarUrl?: string | null;
  canChangeOwnPassword?: boolean;
  canManageUsers?: boolean;
  /** Cuenta de Dirección. */
  isTop?: boolean;
  lastLoginAt?: string | null;
  previousLoginAt?: string | null;
  /** Última vez que abrió la intranet, con o sin escribir la contraseña. */
  lastAccessAt?: string | null;
  /** Último uso de la visita anterior a la de ahora. */
  previousAccessAt?: string | null;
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
type PanelTab = "channels" | "password" | "users";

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
  const router = useRouter();
  const { theme, lang } = usePreferences();
  const isLight = theme === "light";
  const isEn = lang === "en";
  const isRestaurante = activeWorld === "restaurante";

  // Login state
  const [view, setView] = useState<AuthView>("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Panel tab state
  const [panelTab, setPanelTab] = useState<PanelTab>("channels");

  // Self password change state (all users except Sandra)
  const [currentPw, setCurrentPw] = useState("");
  const [newPw, setNewPw] = useState("");
  const [confirmPw, setConfirmPw] = useState("");
  const [pwLoading, setPwLoading] = useState(false);
  const [pwError, setPwError] = useState<string | null>(null);
  const [pwSuccess, setPwSuccess] = useState<string | null>(null);

  // Admin user management state (Sandra only)
  const [adminUsers, setAdminUsers] = useState<PazionartUser[]>([]);
  const [loadingUsers, setLoadingUsers] = useState(false);
  const [adminError, setAdminError] = useState<string | null>(null);
  const [adminSuccess, setAdminSuccess] = useState<string | null>(null);
  const [busyUserId, setBusyUserId] = useState<string | null>(null);

  // Per-user inline action mode for Sandra
  const [editingUserId, setEditingUserId] = useState<string | null>(null);
  const [editUserName, setEditUserName] = useState("");
  const [editUserEmail, setEditUserEmail] = useState("");
  const [editUserRole, setEditUserRole] = useState("user");

  const [resetPwUserId, setResetPwUserId] = useState<string | null>(null);
  const [resetPwValue, setResetPwValue] = useState("");

  const [confirmDeleteUserId, setConfirmDeleteUserId] = useState<string | null>(null);

  const apiBase = AUTH_API_BASE.replace(/\/$/, "");

  const getToken = () =>
    typeof window !== "undefined"
      ? window.localStorage.getItem(SESSION_TOKEN_KEY)
      : null;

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

  const loadAdminUsers = async () => {
    const token = getToken();
    if (!token) return;
    setLoadingUsers(true);
    setAdminError(null);
    try {
      const res = await fetch(`${apiBase}/api/admin/users`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        error?: string;
        users?: PazionartUser[];
      };
      if (!res.ok || !data.ok || !data.users) {
        throw new Error(data.error || "No se pudieron cargar los usuarios.");
      }
      setAdminUsers(data.users);
    } catch (err) {
      setAdminError(
        err instanceof Error ? err.message : "Error cargando usuarios."
      );
    } finally {
      setLoadingUsers(false);
    }
  };

  if (!isOpen) return null;

  const switchView = (next: AuthView) => {
    setView(next);
    setError(null);
    setNotice(null);
  };

  const handleSubmitLogin = async (e: React.FormEvent) => {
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
          ? "For security, password resets are handled directly by administration."
          : "Por seguridad, el restablecimiento de contraseña se gestiona directamente con Sandra en administración."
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
      const res = await fetch(`${apiBase}/api/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: normalizedEmail, password, deviceId: getDeviceId(), device: await deviceHint() }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        error?: string;
        token?: string;
        user?: PazionartUser;
        channels?: UserChannel[];
        deviceId?: string;
        pending?: boolean;
        pendingToken?: string;
      };
      setDeviceId(data.deviceId);

      // Dispositivo nuevo: la intranet muestra la espera hasta que Sergio lo autorice.
      if (data.pending && data.pendingToken) {
        setPendingToken(data.pendingToken);
        setPassword("");
        onClose();
        router.push("/intranet");
        return;
      }

      if (!res.ok || !data.ok || !data.token || !data.user) {
        throw new Error(
          data.error ||
            (isEn
              ? "Invalid email or password."
              : "Correo o contraseña incorrectos.")
        );
      }

      setPassword("");
      setPanelTab("channels");
      onAuthSuccess(data.user, data.token, data.channels || []);
      onClose();
      router.push("/intranet");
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
    const token = getToken();
    const optimisticIso = new Date().toISOString();

    onChannelsUpdate(
      channels.map((c) =>
        c.slug === channel.slug ? { ...c, lastAccessedAt: optimisticIso } : c
      )
    );

    if (token) {
      fetch(
        `${apiBase}/api/channels/${encodeURIComponent(channel.slug)}/access`,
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

  const handleSelfPasswordChange = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwError(null);
    setPwSuccess(null);

    if (!currentPw || !newPw || !confirmPw) {
      setPwError(
        isEn
          ? "Please complete all password fields."
          : "Por favor completa todos los campos."
      );
      return;
    }
    if (newPw.length < 6) {
      setPwError(
        isEn
          ? "New password must be at least 6 characters."
          : "La nueva contraseña debe tener al menos 6 caracteres."
      );
      return;
    }
    if (newPw !== confirmPw) {
      setPwError(
        isEn
          ? "New passwords do not match."
          : "La nueva contraseña y la confirmación no coinciden."
      );
      return;
    }

    const token = getToken();
    if (!token) return;

    setPwLoading(true);
    try {
      const res = await fetch(`${apiBase}/api/change-password`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ currentPassword: currentPw, newPassword: newPw }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        error?: string;
      };
      if (!res.ok || !data.ok) {
        throw new Error(data.error || "No se pudo cambiar la contraseña.");
      }
      setCurrentPw("");
      setNewPw("");
      setConfirmPw("");
      setPwSuccess(
        isEn
          ? "Your password has been updated successfully."
          : "Tu contraseña se actualizó correctamente."
      );
    } catch (err) {
      setPwError(
        err instanceof Error ? err.message : "Error cambiando la contraseña."
      );
    } finally {
      setPwLoading(false);
    }
  };

  // --- Acciones de administración exclusivas de Sandra ---
  const handleToggleUserDisabled = async (target: PazionartUser) => {
    const token = getToken();
    if (!token) return;
    setAdminError(null);
    setAdminSuccess(null);
    setBusyUserId(target.id);
    try {
      const res = await fetch(
        `${apiBase}/api/admin/users/${encodeURIComponent(target.id)}`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ disabled: !target.disabled }),
        }
      );
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        error?: string;
        users?: PazionartUser[];
      };
      if (!res.ok || !data.ok || !data.users) {
        throw new Error(data.error || "No se pudo actualizar el estado.");
      }
      setAdminUsers(data.users);
      setAdminSuccess(
        target.disabled
          ? `${target.name} fue activado(a).`
          : `${target.name} fue desactivado(a) y su sesión cerrada.`
      );
    } catch (err) {
      setAdminError(
        err instanceof Error ? err.message : "Error actualizando estado."
      );
    } finally {
      setBusyUserId(null);
    }
  };

  const startEditUser = (target: PazionartUser) => {
    setAdminError(null);
    setAdminSuccess(null);
    setResetPwUserId(null);
    setConfirmDeleteUserId(null);
    setEditingUserId(target.id);
    setEditUserName(target.name);
    setEditUserEmail(target.email);
    setEditUserRole(target.role === "admin" ? "admin" : "user");
  };

  const handleSaveUserEdit = async (targetId: string) => {
    const token = getToken();
    if (!token) return;
    setAdminError(null);
    setAdminSuccess(null);
    setBusyUserId(targetId);
    try {
      const res = await fetch(
        `${apiBase}/api/admin/users/${encodeURIComponent(targetId)}`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            name: editUserName.trim(),
            email: editUserEmail.trim().toLowerCase(),
            role: editUserRole,
          }),
        }
      );
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        error?: string;
        users?: PazionartUser[];
      };
      if (!res.ok || !data.ok || !data.users) {
        throw new Error(data.error || "No se pudo guardar el usuario.");
      }
      setAdminUsers(data.users);
      setEditingUserId(null);
      setAdminSuccess("Datos del usuario actualizados.");
    } catch (err) {
      setAdminError(
        err instanceof Error ? err.message : "Error guardando cambios."
      );
    } finally {
      setBusyUserId(null);
    }
  };

  const handleAdminResetPassword = async (target: PazionartUser) => {
    const token = getToken();
    if (!token) return;
    setAdminError(null);
    setAdminSuccess(null);
    if (resetPwValue.length < 6) {
      setAdminError("La nueva contraseña debe tener al menos 6 caracteres.");
      return;
    }
    setBusyUserId(target.id);
    try {
      const res = await fetch(
        `${apiBase}/api/admin/users/${encodeURIComponent(target.id)}/password`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ newPassword: resetPwValue }),
        }
      );
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        error?: string;
      };
      if (!res.ok || !data.ok) {
        throw new Error(data.error || "No se pudo cambiar la contraseña.");
      }
      setResetPwUserId(null);
      setResetPwValue("");
      setAdminSuccess(`Contraseña actualizada para ${target.name}.`);
    } catch (err) {
      setAdminError(
        err instanceof Error ? err.message : "Error cambiando contraseña."
      );
    } finally {
      setBusyUserId(null);
    }
  };

  const handleAdminDeleteUser = async (target: PazionartUser) => {
    const token = getToken();
    if (!token) return;
    setAdminError(null);
    setAdminSuccess(null);
    setBusyUserId(target.id);
    try {
      const res = await fetch(
        `${apiBase}/api/admin/users/${encodeURIComponent(target.id)}`,
        {
          method: "DELETE",
          headers: { Authorization: `Bearer ${token}` },
        }
      );
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        error?: string;
        users?: PazionartUser[];
      };
      if (!res.ok || !data.ok || !data.users) {
        throw new Error(data.error || "No se pudo eliminar el usuario.");
      }
      setAdminUsers(data.users);
      setConfirmDeleteUserId(null);
      setAdminSuccess(`${target.name} fue eliminado(a) definitivamente.`);
    } catch (err) {
      setAdminError(
        err instanceof Error ? err.message : "Error eliminando usuario."
      );
    } finally {
      setBusyUserId(null);
    }
  };

  const handleSignOutClick = async () => {
    setLoggingOut(true);
    try {
      setPanelTab("channels");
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

  const compactInputClass = `w-full rounded-xl px-3 py-2.5 text-xs focus:outline-none ${
    isLight
      ? "bg-[#F7F5EE] border border-black/15 focus:border-[#5B6D49] text-[#1A2219]"
      : "bg-black/35 border border-white/15 focus:border-[#8D996E] text-[#F5F2ED]"
  }`;

  const primaryBtnClass = isRestaurante
    ? "bg-[#A45D41] hover:bg-[#bd7356] text-[#F5F2ED]"
    : isLight
    ? "bg-[#5B6D49] hover:bg-[#4a5a3b] text-[#F5F2ED]"
    : "bg-[#8D996E] hover:bg-[#9eb07d] text-[#151D14]";

  const socialChannels = channels.filter((c) => c.category === "social");
  const bookingChannels = channels.filter((c) => c.category !== "social");

  const canChangeOwnPassword = Boolean(user?.canChangeOwnPassword);
  const canManageUsers = Boolean(user?.canManageUsers);

  const renderChannelCard = (channel: UserChannel) => {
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
        {/* Fila 1: Ícono + Nombre/Handle + Estado */}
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

        {/* Fila 3: Botón limpio sin lápiz */}
        <a
          href={channel.url}
          target="_blank"
          rel="noopener noreferrer"
          onClick={() => handleOpenChannel(channel)}
          className={`w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold tracking-wider uppercase whitespace-nowrap transition-all cursor-pointer ${primaryBtnClass}`}
        >
          <span>{isEn ? "Open" : "Entrar"}</span>
          <ExternalLink className="w-3.5 h-3.5 shrink-0" />
        </a>
      </div>
    );
  };

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center p-3 sm:p-6 overflow-y-auto"
      data-lenis-prevent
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
        } rounded-3xl p-5 sm:p-7 md:p-8 shadow-2xl z-10 max-h-[92dvh] overflow-y-auto overscroll-contain backdrop-blur-xl transition-all duration-300 my-auto ${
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
             PANEL DE ACCESOS DEL USUARIO
             ================================================================ */
          <div className="space-y-5">
            {/* Cabecera del panel */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pr-10">
              <div className="flex items-center gap-3.5 min-w-0">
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
                <div className="min-w-0">
                  <span
                    className={`inline-flex items-center gap-1.5 text-[11px] font-mono uppercase tracking-[0.18em] ${accentText}`}
                  >
                    <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                    <span>
                      {canManageUsers
                        ? isEn
                          ? "Administration Panel"
                          : "Panel de Administración"
                        : isEn
                        ? "Access Panel"
                        : "Panel de Accesos"}
                    </span>
                  </span>
                  <h2
                    id="account-modal-title"
                    className="text-2xl sm:text-3xl font-normal leading-tight truncate"
                  >
                    {isEn ? `Welcome, ${user.name}` : `Hola, ${user.name}`}
                  </h2>
                  <p className="text-xs opacity-70 truncate">{user.email}</p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  onClose();
                  router.push("/intranet");
                }}
                className={`inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold transition-all cursor-pointer shrink-0 shadow-md ${primaryBtnClass}`}
              >
                <LayoutDashboard className="w-4 h-4" />
                <span>{isEn ? "Open Intranet" : "Ir a la Intranet"}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* Indicador de Último acceso (fecha y hora) */}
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
                    {isEn ? "Previous visit" : "Tu visita anterior"}
                  </span>
                  <span className="text-sm font-semibold">
                    {formatAccessDateTime(
                      user.previousAccessAt || user.lastAccessAt || user.lastLoginAt,
                      isEn
                    )}
                  </span>
                </div>
              </div>

              {user.lastLoginAt && (
                <div className="text-left sm:text-right text-[11px] opacity-70">
                  <span className="block">
                    {isEn ? "Last password sign-in:" : "Último ingreso con contraseña:"}
                  </span>
                  <span className="font-medium">
                    {formatAccessDateTime(user.lastLoginAt, isEn)}
                  </span>
                </div>
              )}
            </div>

            {/* Navegación interna del panel */}
            <div
              className={`flex flex-wrap gap-2 p-1 rounded-2xl border ${
                isLight
                  ? "bg-black/[0.04] border-black/10"
                  : "bg-black/25 border-white/10"
              }`}
              role="tablist"
            >
              <button
                type="button"
                role="tab"
                aria-selected={panelTab === "channels"}
                onClick={() => setPanelTab("channels")}
                className={`flex-1 min-w-[130px] inline-flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl text-xs font-semibold uppercase tracking-wider transition-all cursor-pointer ${
                  panelTab === "channels"
                    ? `${primaryBtnClass} shadow-sm`
                    : isLight
                    ? "text-[#1A2219]/70 hover:text-[#1A2219]"
                    : "text-[#F5F2ED]/70 hover:text-[#F5F2ED]"
                }`}
              >
                <LayoutGrid className="w-3.5 h-3.5 shrink-0" />
                <span>{isEn ? "Platforms" : "Plataformas"}</span>
              </button>

              {canManageUsers && (
                <button
                  type="button"
                  role="tab"
                  aria-selected={panelTab === "users"}
                  onClick={() => {
                    setPanelTab("users");
                    void loadAdminUsers();
                  }}
                  className={`flex-1 min-w-[150px] inline-flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl text-xs font-semibold uppercase tracking-wider transition-all cursor-pointer ${
                    panelTab === "users"
                      ? `${primaryBtnClass} shadow-sm`
                      : isLight
                      ? "text-[#1A2219]/70 hover:text-[#1A2219]"
                      : "text-[#F5F2ED]/70 hover:text-[#F5F2ED]"
                  }`}
                >
                  <Users className="w-3.5 h-3.5 shrink-0" />
                  <span>{isEn ? "Manage Users" : "Gestión de Usuarios"}</span>
                </button>
              )}

              {canChangeOwnPassword && (
                <button
                  type="button"
                  role="tab"
                  aria-selected={panelTab === "password"}
                  onClick={() => {
                    setPwError(null);
                    setPwSuccess(null);
                    setPanelTab("password");
                  }}
                  className={`flex-1 min-w-[150px] inline-flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl text-xs font-semibold uppercase tracking-wider transition-all cursor-pointer ${
                    panelTab === "password"
                      ? `${primaryBtnClass} shadow-sm`
                      : isLight
                      ? "text-[#1A2219]/70 hover:text-[#1A2219]"
                      : "text-[#F5F2ED]/70 hover:text-[#F5F2ED]"
                  }`}
                >
                  <KeyRound className="w-3.5 h-3.5 shrink-0" />
                  <span>{isEn ? "Change Password" : "Cambiar Contraseña"}</span>
                </button>
              )}
            </div>

            {/* TAB 1: PLATAFORMAS */}
            {panelTab === "channels" && (
              <div className="space-y-5">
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
              </div>
            )}

            {/* TAB 2: CAMBIAR MI CONTRASEÑA (Todos los usuarios excepto Sandra) */}
            {panelTab === "password" && canChangeOwnPassword && (
              <form
                onSubmit={handleSelfPasswordChange}
                noValidate
                className={`rounded-2xl p-5 border space-y-4 ${
                  isLight
                    ? "bg-white/85 border-black/10"
                    : "bg-black/20 border-white/10"
                }`}
              >
                <div>
                  <p className="text-sm font-semibold">
                    {isEn ? "Update your password" : "Actualiza tu contraseña"}
                  </p>
                  <p className="text-xs opacity-65 mt-0.5">
                    {isEn
                      ? "Choose a new password with at least 6 characters."
                      : "Elige una contraseña nueva de al menos 6 caracteres."}
                  </p>
                </div>

                <div className="space-y-3">
                  <div>
                    <label
                      htmlFor="pw-current"
                      className="block text-xs font-medium mb-1 opacity-85"
                    >
                      {isEn ? "Current password" : "Contraseña actual"}
                    </label>
                    <input
                      id="pw-current"
                      type="password"
                      autoComplete="current-password"
                      value={currentPw}
                      onChange={(e) => setCurrentPw(e.target.value)}
                      placeholder="••••••••"
                      className={compactInputClass}
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label
                        htmlFor="pw-new"
                        className="block text-xs font-medium mb-1 opacity-85"
                      >
                        {isEn ? "New password" : "Nueva contraseña"}
                      </label>
                      <input
                        id="pw-new"
                        type="password"
                        autoComplete="new-password"
                        value={newPw}
                        onChange={(e) => setNewPw(e.target.value)}
                        placeholder="Mínimo 6 caracteres"
                        className={compactInputClass}
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="pw-confirm"
                        className="block text-xs font-medium mb-1 opacity-85"
                      >
                        {isEn ? "Confirm new password" : "Confirmar contraseña"}
                      </label>
                      <input
                        id="pw-confirm"
                        type="password"
                        autoComplete="new-password"
                        value={confirmPw}
                        onChange={(e) => setConfirmPw(e.target.value)}
                        placeholder="Repite la contraseña"
                        className={compactInputClass}
                      />
                    </div>
                  </div>
                </div>

                {pwError && (
                  <div
                    role="alert"
                    className="rounded-xl bg-red-500/15 border border-red-400/40 px-3.5 py-2.5 text-xs text-red-400"
                  >
                    {pwError}
                  </div>
                )}

                {pwSuccess && (
                  <div
                    role="status"
                    className={`rounded-xl px-3.5 py-2.5 text-xs border flex items-center gap-2 ${
                      isLight
                        ? "bg-emerald-700/10 border-emerald-700/25 text-emerald-800"
                        : "bg-emerald-400/15 border-emerald-400/30 text-emerald-300"
                    }`}
                  >
                    <Check className="w-4 h-4 shrink-0" />
                    <span>{pwSuccess}</span>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={pwLoading}
                  className={`w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl text-xs font-semibold uppercase tracking-wider cursor-pointer disabled:opacity-60 ${primaryBtnClass}`}
                >
                  {pwLoading ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <KeyRound className="w-4 h-4" />
                  )}
                  <span>
                    {pwLoading
                      ? isEn
                        ? "Saving..."
                        : "Guardando..."
                      : isEn
                      ? "Save new password"
                      : "Guardar nueva contraseña"}
                  </span>
                </button>
              </form>
            )}

            {/* TAB 3: GESTIÓN DE USUARIOS (EXCLUSIVO PARA SANDRA) */}
            {panelTab === "users" && canManageUsers && (
              <div className="space-y-3.5">
                {adminError && (
                  <div
                    role="alert"
                    className="rounded-xl bg-red-500/15 border border-red-400/40 px-3.5 py-2.5 text-xs text-red-400"
                  >
                    {adminError}
                  </div>
                )}

                {adminSuccess && (
                  <div
                    role="status"
                    className={`rounded-xl px-3.5 py-2.5 text-xs border flex items-center gap-2 ${
                      isLight
                        ? "bg-emerald-700/10 border-emerald-700/25 text-emerald-800"
                        : "bg-emerald-400/15 border-emerald-400/30 text-emerald-300"
                    }`}
                  >
                    <Check className="w-4 h-4 shrink-0" />
                    <span>{adminSuccess}</span>
                  </div>
                )}

                {loadingUsers ? (
                  <div className="py-10 flex items-center justify-center gap-2 text-xs opacity-70">
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Cargando usuarios...</span>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {adminUsers.map((u) => {
                      const isSelf =
                        u.id === user.id ||
                        u.role === "superadmin" ||
                        Boolean(u.isTop);
                      const isBusy = busyUserId === u.id;
                      const isEditing = editingUserId === u.id;
                      const isResettingPw = resetPwUserId === u.id;
                      const isDeleting = confirmDeleteUserId === u.id;

                      return (
                        <div
                          key={u.id}
                          className={`rounded-2xl p-4 border space-y-3 ${
                            isLight
                              ? "bg-white/90 border-black/10"
                              : isRestaurante
                              ? "bg-[#140E0C]/85 border-[#A45D41]/25"
                              : "bg-[#131B12]/85 border-[#8D996E]/25"
                          }`}
                        >
                          {/* Fila superior del usuario */}
                          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                            <div className="flex items-center gap-3 min-w-0">
                              <div
                                className={`relative w-10 h-10 rounded-xl overflow-hidden flex items-center justify-center text-sm font-bold border shrink-0 ${
                                  isLight
                                    ? "bg-[#8D996E]/15 border-[#8D996E]/30 text-[#5B6D49]"
                                    : "bg-[#8D996E]/15 border-[#8D996E]/30 text-[#8D996E]"
                                }`}
                              >
                                {u.avatarUrl ? (
                                  <Image
                                    src={u.avatarUrl}
                                    alt={u.name}
                                    fill
                                    className="object-cover"
                                  />
                                ) : (
                                  u.name.trim().charAt(0).toUpperCase()
                                )}
                              </div>

                              <div className="min-w-0">
                                <div className="flex items-center gap-2 flex-wrap">
                                  <p className="text-sm font-semibold truncate">
                                    {u.name}
                                  </p>
                                  <span className="text-[10px] font-mono uppercase tracking-wider opacity-60">
                                    {u.role === "superadmin"
                                      ? "Super Admin"
                                      : u.role === "admin"
                                      ? "Admin"
                                      : "Usuario"}
                                  </span>
                                </div>
                                <p className="text-xs opacity-65 truncate">
                                  {u.email}
                                </p>
                              </div>
                            </div>

                            <span
                              className={`self-start sm:self-center shrink-0 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-mono font-semibold uppercase tracking-wider border whitespace-nowrap ${
                                u.disabled
                                  ? isLight
                                    ? "bg-red-600/10 text-red-700 border-red-600/25"
                                    : "bg-red-500/15 text-red-400 border-red-500/35"
                                  : isLight
                                  ? "bg-emerald-700/10 text-emerald-800 border-emerald-700/20"
                                  : "bg-emerald-400/15 text-emerald-300 border-emerald-400/30"
                              }`}
                            >
                              <span
                                className={`w-1.5 h-1.5 rounded-full ${
                                  u.disabled ? "bg-red-500" : "bg-emerald-400"
                                }`}
                              />
                              {u.disabled ? "Desactivado" : "Activo"}
                            </span>
                          </div>

                          {/* Último acceso del usuario */}
                          <div className="flex items-center gap-1.5 text-[11px] opacity-65">
                            <Clock className="w-3.5 h-3.5 shrink-0" />
                            <span>
                              Último acceso:{" "}
                              <strong>
                                {formatAccessDateTime(u.lastAccessAt || u.lastLoginAt, isEn)}
                              </strong>
                            </span>
                          </div>

                          {/* Botones de acción de Sandra */}
                          {!isSelf ? (
                            <div className="pt-2.5 border-t border-white/10 flex flex-wrap gap-2">
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => handleToggleUserDisabled(u)}
                                className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold border transition-colors cursor-pointer disabled:opacity-50 ${
                                  u.disabled
                                    ? isLight
                                      ? "border-emerald-700/30 bg-emerald-700/10 text-emerald-800 hover:bg-emerald-700/20"
                                      : "border-emerald-400/35 bg-emerald-400/15 text-emerald-300 hover:bg-emerald-400/25"
                                    : isLight
                                    ? "border-amber-600/30 bg-amber-600/10 text-amber-800 hover:bg-amber-600/20"
                                    : "border-amber-400/35 bg-amber-400/15 text-amber-300 hover:bg-amber-400/25"
                                }`}
                              >
                                <Power className="w-3.5 h-3.5" />
                                <span>{u.disabled ? "Activar" : "Desactivar"}</span>
                              </button>

                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() =>
                                  isEditing
                                    ? setEditingUserId(null)
                                    : startEditUser(u)
                                }
                                className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold border transition-colors cursor-pointer ${
                                  isLight
                                    ? "border-black/15 hover:bg-black/5 text-[#1A2219]"
                                    : "border-white/15 hover:bg-white/10 text-[#F5F2ED]"
                                }`}
                              >
                                <Pencil className="w-3.5 h-3.5" />
                                <span>Editar</span>
                              </button>

                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => {
                                  setEditingUserId(null);
                                  setConfirmDeleteUserId(null);
                                  setAdminError(null);
                                  setAdminSuccess(null);
                                  setResetPwValue("");
                                  setResetPwUserId(isResettingPw ? null : u.id);
                                }}
                                className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold border transition-colors cursor-pointer ${
                                  isLight
                                    ? "border-black/15 hover:bg-black/5 text-[#1A2219]"
                                    : "border-white/15 hover:bg-white/10 text-[#F5F2ED]"
                                }`}
                              >
                                <KeyRound className="w-3.5 h-3.5" />
                                <span>Contraseña</span>
                              </button>

                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => {
                                  setEditingUserId(null);
                                  setResetPwUserId(null);
                                  setAdminError(null);
                                  setAdminSuccess(null);
                                  setConfirmDeleteUserId(
                                    isDeleting ? null : u.id
                                  );
                                }}
                                className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold border transition-colors cursor-pointer ${
                                  isLight
                                    ? "border-red-600/30 bg-red-600/10 text-red-700 hover:bg-red-600/20"
                                    : "border-red-500/35 bg-red-500/15 text-red-400 hover:bg-red-500/25"
                                }`}
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                                <span>Borrar</span>
                              </button>
                            </div>
                          ) : (
                            <p className="text-[11px] opacity-60 pt-1">
                              Cuenta administradora principal protegida.
                            </p>
                          )}

                          {/* Formulario inline: Editar usuario */}
                          {isEditing && (
                            <div className="pt-3 border-t border-white/10 space-y-2.5">
                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                                <input
                                  type="text"
                                  value={editUserName}
                                  onChange={(e) =>
                                    setEditUserName(e.target.value)
                                  }
                                  placeholder="Nombre"
                                  className={compactInputClass}
                                />
                                <input
                                  type="email"
                                  value={editUserEmail}
                                  onChange={(e) =>
                                    setEditUserEmail(e.target.value)
                                  }
                                  placeholder="correo@pazionart.com"
                                  className={compactInputClass}
                                />
                              </div>
                              <div className="flex flex-col sm:flex-row gap-2">
                                <select
                                  value={editUserRole}
                                  onChange={(e) =>
                                    setEditUserRole(e.target.value)
                                  }
                                  className={compactInputClass}
                                >
                                  <option value="user">Rol: Usuario</option>
                                  <option value="admin">Rol: Admin</option>
                                </select>
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() => handleSaveUserEdit(u.id)}
                                  className={`inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-semibold whitespace-nowrap cursor-pointer ${primaryBtnClass}`}
                                >
                                  {isBusy ? (
                                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                  ) : (
                                    <Check className="w-3.5 h-3.5" />
                                  )}
                                  <span>Guardar cambios</span>
                                </button>
                              </div>
                            </div>
                          )}

                          {/* Formulario inline: Cambiar contraseña de usuario */}
                          {isResettingPw && (
                            <div className="pt-3 border-t border-white/10 flex flex-col sm:flex-row gap-2">
                              <input
                                type="password"
                                value={resetPwValue}
                                onChange={(e) =>
                                  setResetPwValue(e.target.value)
                                }
                                placeholder={`Nueva contraseña para ${u.name} (mín. 6)`}
                                className={`flex-1 ${compactInputClass}`}
                              />
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => handleAdminResetPassword(u)}
                                className={`inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-semibold whitespace-nowrap cursor-pointer ${primaryBtnClass}`}
                              >
                                {isBusy ? (
                                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                ) : (
                                  <KeyRound className="w-3.5 h-3.5" />
                                )}
                                <span>Actualizar clave</span>
                              </button>
                            </div>
                          )}

                          {/* Confirmación inline: Borrar definitivamente */}
                          {isDeleting && (
                            <div className="pt-3 border-t border-red-500/25 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 rounded-xl bg-red-500/10 p-3">
                              <span className="text-xs text-red-300">
                                ¿Borrar definitivamente a{" "}
                                <strong>{u.name}</strong>? Esta acción no se
                                puede deshacer.
                              </span>
                              <div className="flex items-center gap-2 shrink-0">
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteUserId(null)}
                                  className="px-3 py-2 rounded-xl text-xs font-semibold border border-white/20 cursor-pointer"
                                >
                                  Cancelar
                                </button>
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() => handleAdminDeleteUser(u)}
                                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-red-600 hover:bg-red-500 text-white cursor-pointer"
                                >
                                  {isBusy ? (
                                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                  ) : (
                                    <Trash2 className="w-3.5 h-3.5" />
                                  )}
                                  <span>Eliminar definitivamente</span>
                                </button>
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {/* Footer del panel */}
            <div
              className={`pt-4 border-t flex items-center justify-end ${
                isLight ? "border-black/10" : "border-white/10"
              }`}
            >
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

            <form onSubmit={handleSubmitLogin} noValidate className="space-y-4">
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
