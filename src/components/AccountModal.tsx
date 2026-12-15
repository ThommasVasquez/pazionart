"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import {
  ArrowRight,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  Mail,
  Phone,
  ShieldCheck,
  User,
  X,
} from "lucide-react";
import { usePreferences } from "@/context/PreferencesContext";

interface AccountModalProps {
  isOpen: boolean;
  onClose: () => void;
  activeWorld?: "chalets" | "restaurante";
}

type AuthTab = "login" | "register" | "forgot";

export default function AccountModal({
  isOpen,
  onClose,
  activeWorld = "chalets",
}: AccountModalProps) {
  const { theme, lang } = usePreferences();
  const isLight = theme === "light";
  const isEn = lang === "en";
  const isRestaurante = activeWorld === "restaurante";

  const [tab, setTab] = useState<AuthTab>("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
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

  const switchTab = (next: AuthTab) => {
    setTab(next);
    setError(null);
    setNotice(null);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);

    if (tab === "register" && !name.trim()) {
      setError(
        isEn
          ? "Please enter your full name."
          : "Por favor ingresa tu nombre completo."
      );
      return;
    }

    if (!email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError(
        isEn
          ? "Please enter a valid email address."
          : "Por favor ingresa un correo electrónico válido."
      );
      return;
    }

    if (tab !== "forgot" && password.length < 8) {
      setError(
        isEn
          ? "Password must be at least 8 characters."
          : "La contraseña debe tener al menos 8 caracteres."
      );
      return;
    }

    if (tab === "forgot") {
      setNotice(
        isEn
          ? "Account recovery will be enabled as soon as the member backend is connected."
          : "La recuperación de contraseña se activará en cuanto conectemos el servicio de cuentas de Pazionart."
      );
      return;
    }

    setNotice(
      tab === "login"
        ? isEn
          ? "Guest accounts are coming soon. Once authentication is connected, you will be able to view your reservations and benefits here."
          : "El acceso a cuentas de Pazionart estará activo muy pronto. Aquí podrás consultar tus reservas y beneficios exclusivos."
        : isEn
        ? "Member registration is almost ready. Once authentication is connected, your account will be created here."
        : "El registro de cuentas estará habilitado muy pronto en cuanto conectemos el servicio de autenticación."
    );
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

        {/* Brand header */}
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
            {tab === "login"
              ? isEn
                ? "Welcome back"
                : "Bienvenido de vuelta"
              : tab === "register"
              ? isEn
                ? "Create your account"
                : "Crea tu cuenta"
              : isEn
              ? "Recover access"
              : "Recuperar acceso"}
          </h2>

          <p
            className={`text-xs sm:text-sm font-light mt-1.5 max-w-xs ${
              isLight ? "opacity-70" : "text-[#F5F2ED]/65"
            }`}
          >
            {tab === "login"
              ? isEn
                ? "Sign in to manage your stays, restaurant visits, and guest benefits."
                : "Inicia sesión para consultar tus reservas, visitas y beneficios."
              : tab === "register"
              ? isEn
                ? "Join Pazionart to keep track of your bookings and experiences."
                : "Regístrate para llevar control de tus reservas y experiencias."
              : isEn
              ? "Enter your email and we will send you a recovery link."
              : "Ingresa tu correo y te enviaremos un enlace para restablecer tu clave."}
          </p>
        </div>

        {/* Mode tabs (Login / Register) */}
        {tab !== "forgot" && (
          <div
            className={`grid grid-cols-2 p-1 rounded-2xl mb-5 border ${
              isLight
                ? "bg-black/[0.04] border-black/10"
                : "bg-black/25 border-white/10"
            }`}
            role="tablist"
          >
            <button
              type="button"
              role="tab"
              aria-selected={tab === "login"}
              onClick={() => switchTab("login")}
              className={`py-2 rounded-xl text-xs font-semibold tracking-wider uppercase transition-all cursor-pointer ${
                tab === "login"
                  ? `${primaryBtnClass} shadow-sm`
                  : isLight
                  ? "text-[#1A2219]/65 hover:text-[#1A2219]"
                  : "text-[#F5F2ED]/65 hover:text-[#F5F2ED]"
              }`}
            >
              {isEn ? "Sign in" : "Iniciar sesión"}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === "register"}
              onClick={() => switchTab("register")}
              className={`py-2 rounded-xl text-xs font-semibold tracking-wider uppercase transition-all cursor-pointer ${
                tab === "register"
                  ? `${primaryBtnClass} shadow-sm`
                  : isLight
                  ? "text-[#1A2219]/65 hover:text-[#1A2219]"
                  : "text-[#F5F2ED]/65 hover:text-[#F5F2ED]"
              }`}
            >
              {isEn ? "Register" : "Crear cuenta"}
            </button>
          </div>
        )}

        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          {tab === "register" && (
            <div>
              <label
                htmlFor="account-name"
                className="block text-xs font-medium mb-1.5 opacity-85"
              >
                {isEn ? "Full name" : "Nombre completo"}
              </label>
              <div className="relative">
                <User className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 opacity-50 pointer-events-none" />
                <input
                  id="account-name"
                  type="text"
                  autoComplete="name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder={isEn ? "Your full name" : "Tu nombre completo"}
                  className={inputClass}
                />
              </div>
            </div>
          )}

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
                placeholder="tucorreo@ejemplo.com"
                className={inputClass}
              />
            </div>
          </div>

          {tab === "register" && (
            <div>
              <label
                htmlFor="account-phone"
                className="block text-xs font-medium mb-1.5 opacity-85"
              >
                {isEn ? "WhatsApp / Phone (optional)" : "WhatsApp / Celular (opcional)"}
              </label>
              <div className="relative">
                <Phone className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 opacity-50 pointer-events-none" />
                <input
                  id="account-phone"
                  type="tel"
                  autoComplete="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+57 300 000 0000"
                  className={inputClass}
                />
              </div>
            </div>
          )}

          {tab !== "forgot" && (
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label
                  htmlFor="account-password"
                  className="block text-xs font-medium opacity-85"
                >
                  {isEn ? "Password" : "Contraseña"}
                </label>
                {tab === "login" && (
                  <button
                    type="button"
                    onClick={() => switchTab("forgot")}
                    className={`text-xs hover:underline cursor-pointer ${accentText}`}
                  >
                    {isEn ? "Forgot password?" : "¿Olvidaste tu contraseña?"}
                  </button>
                )}
              </div>
              <div className="relative">
                <Lock className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 opacity-50 pointer-events-none" />
                <input
                  id="account-password"
                  type={showPassword ? "text" : "password"}
                  autoComplete={
                    tab === "login" ? "current-password" : "new-password"
                  }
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
            className={`w-full py-3.5 rounded-2xl text-xs sm:text-sm font-semibold tracking-[0.16em] uppercase transition-all duration-300 shadow-lg hover:scale-[1.01] flex items-center justify-center gap-2 cursor-pointer ${primaryBtnClass}`}
          >
            {tab === "forgot" ? (
              <>
                <KeyRound className="w-4 h-4" />
                <span>{isEn ? "Send recovery link" : "Enviar enlace"}</span>
              </>
            ) : (
              <>
                <span>
                  {tab === "login"
                    ? isEn
                      ? "Sign in"
                      : "Ingresar"
                    : isEn
                    ? "Create account"
                    : "Registrarme"}
                </span>
                <ArrowRight className="w-4 h-4" />
              </>
            )}
          </button>

          {tab === "forgot" && (
            <button
              type="button"
              onClick={() => switchTab("login")}
              className="w-full text-center text-xs opacity-70 hover:opacity-100 underline cursor-pointer pt-1"
            >
              {isEn ? "Back to sign in" : "Volver a iniciar sesión"}
            </button>
          )}
        </form>
      </div>
    </div>
  );
}
