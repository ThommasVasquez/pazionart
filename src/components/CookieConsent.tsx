"use client";

import { useEffect, useId, useState } from "react";
import Link from "next/link";
import { Cookie } from "lucide-react";
import { usePreferences } from "@/context/PreferencesContext";
import {
  COOKIE_POLICY_PATH,
  OPEN_CONSENT_EVENT,
  PRIVACY_POLICY_PATH,
  readConsent,
  saveConsent,
} from "@/lib/legal";

/**
 * Aviso de cookies y privacidad (Ley 1581 de 2012).
 * Dos casillas SEPARADAS y sin marcar: una para la Política de Tratamiento
 * de Datos Personales y otra para la Política de Cookies. Ninguna es
 * obligatoria para navegar; la elección queda registrada con fecha.
 */
export default function CookieConsent() {
  const { lang } = usePreferences();
  const isEn = lang === "en";
  const [open, setOpen] = useState(false);
  const [privacy, setPrivacy] = useState(false);
  const [cookies, setCookies] = useState(false);
  const privacyId = useId();
  const cookiesId = useId();

  useEffect(() => {
    // Se decide en el cliente (localStorage) para no romper la hidratación.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (!readConsent()) setOpen(true);

    const reopen = () => {
      const current = readConsent();
      setPrivacy(current?.privacy ?? false);
      setCookies(current?.cookies ?? false);
      setOpen(true);
    };
    window.addEventListener(OPEN_CONSENT_EVENT, reopen);
    return () => window.removeEventListener(OPEN_CONSENT_EVENT, reopen);
  }, []);

  if (!open) return null;

  const save = (p: boolean, c: boolean) => {
    saveConsent(p, c);
    setOpen(false);
  };

  return (
    <div
      role="dialog"
      aria-modal="false"
      aria-labelledby="cookie-consent-title"
      className="fixed inset-x-0 bottom-0 z-[120] p-2 sm:p-5 pb-[max(0.5rem,env(safe-area-inset-bottom))] pointer-events-none"
    >
      <div className="pointer-events-auto mx-auto max-w-3xl max-h-[85svh] overflow-y-auto overscroll-contain rounded-2xl border border-[#8D996E]/30 bg-[#212B20]/95 backdrop-blur-md text-[#F5F2ED] shadow-2xl p-3.5 sm:p-6 space-y-3 sm:space-y-4">
        <div className="flex items-start gap-3">
          <Cookie className="w-5 h-5 shrink-0 text-[#D48B6A] mt-0.5" aria-hidden />
          <div className="space-y-1.5">
            <h2 id="cookie-consent-title" className="text-base sm:text-lg font-semibold">
              {isEn ? "Your privacy at Pazionart" : "Tu privacidad en Pazionart"}
            </h2>
            <p className="text-xs sm:text-sm text-[#F5F2ED]/80 leading-snug sm:leading-relaxed">
              {isEn
                ? "We only store your language, theme and this choice on your device. No advertising or tracking cookies."
                : "Solo guardamos en tu dispositivo tu idioma, el tema y esta elección. Sin cookies publicitarias ni de rastreo."}
            </p>
          </div>
        </div>

        <div className="space-y-2">
          <label
            htmlFor={privacyId}
            className="flex items-start gap-3 rounded-xl bg-[#140D0B]/40 border border-[#F5F2ED]/10 px-3 py-2.5 cursor-pointer"
          >
            <input
              id={privacyId}
              type="checkbox"
              checked={privacy}
              onChange={(e) => setPrivacy(e.target.checked)}
              className="mt-0.5 w-5 h-5 shrink-0 accent-[#A45D41] cursor-pointer"
            />
            <span className="text-xs sm:text-sm leading-snug sm:leading-relaxed">
              {isEn ? "I have read and accept the " : "He leído y acepto la "}
              <Link
                href={PRIVACY_POLICY_PATH}
                className="underline underline-offset-2 text-[#D48B6A] hover:text-[#F5F2ED]"
              >
                {isEn
                  ? "Personal Data Processing Policy"
                  : "Política de Tratamiento de Datos Personales"}
              </Link>
              {isEn ? " (Colombian Law 1581 of 2012)." : " (Ley 1581 de 2012)."}
            </span>
          </label>

          <label
            htmlFor={cookiesId}
            className="flex items-start gap-3 rounded-xl bg-[#140D0B]/40 border border-[#F5F2ED]/10 px-3 py-2.5 cursor-pointer"
          >
            <input
              id={cookiesId}
              type="checkbox"
              checked={cookies}
              onChange={(e) => setCookies(e.target.checked)}
              className="mt-0.5 w-5 h-5 shrink-0 accent-[#A45D41] cursor-pointer"
            />
            <span className="text-xs sm:text-sm leading-snug sm:leading-relaxed">
              {isEn
                ? "I accept optional cookies (analytics) as described in the "
                : "Acepto las cookies opcionales (analítica) según la "}
              <Link
                href={COOKIE_POLICY_PATH}
                className="underline underline-offset-2 text-[#D48B6A] hover:text-[#F5F2ED]"
              >
                {isEn ? "Cookie Policy" : "Política de Cookies"}
              </Link>
              .
            </span>
          </label>
        </div>

        <div className="grid grid-cols-2 sm:flex sm:justify-end gap-2 sm:gap-2.5">
          <button
            type="button"
            onClick={() => save(privacy, false)}
            className="min-h-11 px-3 sm:px-5 py-2.5 rounded-xl text-xs sm:text-sm font-semibold border border-[#F5F2ED]/30 hover:bg-[#F5F2ED]/10 transition-colors cursor-pointer"
          >
            {isEn ? "Essential only" : "Solo esenciales"}
          </button>
          <button
            type="button"
            onClick={() => save(privacy, cookies)}
            className="min-h-11 px-3 sm:px-5 py-2.5 rounded-xl text-xs sm:text-sm font-semibold bg-[#A45D41] hover:bg-[#bd7356] transition-colors cursor-pointer"
          >
            {isEn ? "Save my choice" : "Guardar mi elección"}
          </button>
        </div>
      </div>
    </div>
  );
}

/** Enlace/botón para reabrir el aviso (pie de página, Política de Cookies). */
export function CookiePreferencesButton({
  className,
  label,
}: {
  className?: string;
  label?: string;
}) {
  return (
    <button
      type="button"
      onClick={() => window.dispatchEvent(new Event(OPEN_CONSENT_EVENT))}
      className={className ?? "underline underline-offset-2 cursor-pointer"}
    >
      {label ?? "Preferencias de cookies"}
    </button>
  );
}
