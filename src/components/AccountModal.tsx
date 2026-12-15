"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import {
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Lock,
  LogOut,
  Mail,
  ShieldCheck,
  X,
} from "lucide-react";
import { usePreferences } from "@/context/PreferencesContext";

export interface PazionartUser {
  id: string;
  email: string;
  name: string;
  role: string;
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
  onAuthSuccess: (user: PazionartUser, token: string) => void;
  onLogout: () => Promise<void> | void;
}

type AuthView = "login" | "forgot";

export default function AccountModal({
  isOpen,
  onClose,
  activeWorld = "chalets",
  user,
  onAuthSuccess,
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
      onAuthSuccess(data.user, data.token);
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

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center p-4 sm:p-6 overflow-y-auto"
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
        className={`relative w-full max-w-md rounded-3xl p-6 sm:p-8 shadow-2xl z-10 max-h-[92vh] overflow-y-auto backdrop-blur-xl transition-colors duration-300 my-auto ${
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
          /* Vista de sesión iniciada */
          <div className="flex flex-col items-center text-center py-2 space-y-5">
            <div
              className={`w-16 h-16 rounded-full flex items-center justify-center text-2xl font-bold border-2 ${
                isRestaurante
                  ? "bg-[#A45D41]/20 border-[#A45D41]/50 text-[#D48B6A]"
                  : isLight
                  ? "bg-[#5B6D49]/15 border-[#5B6D49]/40 text-[#5B6D49]"
                  : "bg-[#8D996E]/20 border-[#8D996E]/50 text-[#8D996E]"
              }`}
            >
              {user.name.trim().charAt(0).toUpperCase()}
            </div>

            <div>
              <span
                className={`inline-flex items-center gap-1.5 text-[11px] font-mono uppercase tracking-[0.2em] mb-1 ${accentText}`}
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>{isEn ? "Active session" : "Sesión activa"}</span>
              </span>
              <h2
                id="account-modal-title"
                className="text-3xl sm:text-4xl font-normal leading-tight"
              >
                {isEn ? `Hello, ${user.name}` : `Hola, ${user.name}`}
              </h2>
              <p
                className={`text-xs sm:text-sm mt-1 ${
                  isLight ? "opacity-70" : "text-[#F5F2ED]/70"
                }`}
              >
                {user.email}
              </p>
            </div>

            <div
              className={`w-full rounded-2xl p-4 text-left text-xs space-y-2 border ${
                isLight
                  ? "bg-white/80 border-black/10"
                  : "bg-black/25 border-white/10"
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="opacity-65">{isEn ? "Account" : "Cuenta"}</span>
                <span className="font-semibold">{user.name}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="opacity-65">{isEn ? "Role" : "Rol"}</span>
                <span className={`font-mono uppercase tracking-wider font-semibold ${accentText}`}>
                  {user.role === "admin"
                    ? isEn
                      ? "Administrator"
                      : "Administrador"
                    : user.role}
                </span>
              </div>
            </div>

            <div className="w-full flex flex-col gap-2.5 pt-1">
              <button
                type="button"
                onClick={handleSignOutClick}
                disabled={loggingOut}
                className={`w-full py-3.5 rounded-2xl text-xs sm:text-sm font-semibold tracking-[0.14em] uppercase transition-all flex items-center justify-center gap-2 cursor-pointer border ${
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
          /* Vista de inicio de sesión */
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
