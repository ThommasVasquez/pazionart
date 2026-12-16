"use client";

import Image from "next/image";
import { usePreferences } from "@/context/PreferencesContext";

interface EnergySoftSignatureProps {
  className?: string;
  /** Fuerza el tono cuando el fondo no sigue el tema (p. ej. una página siempre oscura). */
  tone?: "light" | "dark";
  /** "sm" = versión discreta (intranet). */
  size?: "md" | "sm";
}

export default function EnergySoftSignature({
  className = "",
  tone,
  size = "md",
}: EnergySoftSignatureProps) {
  const sm = size === "sm";
  const { theme, lang } = usePreferences();
  const isLight = tone ? tone === "light" : theme === "light";
  const isEn = lang === "en";

  return (
    <a
      href="https://www.energysoftmedia.com"
      target="_blank"
      rel="noopener noreferrer"
      title="www.energysoftmedia.com"
      className={`group inline-flex flex-wrap items-center justify-center ${sm ? "gap-1.5 py-1 px-2 opacity-80 hover:opacity-100" : "gap-2.5 sm:gap-3 py-2 px-3.5"} rounded-2xl transition-all duration-300 cursor-pointer hover:scale-[1.01] ${
        isLight
          ? "text-[#2A1B14]/85 hover:text-[#000]"
          : "text-[#F5F2ED]/85 hover:text-[#FFF]"
      } ${className}`}
    >
      {/* Logotipo Oficial ENERGY SOFT MEDIA® */}
      <div className="relative flex flex-col items-center shrink-0 transition-transform duration-300 group-hover:scale-105">
        <div className="relative flex items-start">
          <div className={`relative ${sm ? "h-3.5" : "h-5 sm:h-6"} w-auto aspect-[612/188] drop-shadow-sm`}>
            <Image
              src="/brand/energysoft-logo.png"
              alt="ENERGYSOFT"
              fill
              className="object-contain"
              sizes={sm ? "50px" : "(max-width: 768px) 70px, 85px"}
            />
          </div>
          <span
            className={`${sm ? "text-[6px]" : "text-[8px]"} font-mono font-bold leading-none -ml-0.5 -mt-0.5 ${
              isLight ? "text-black" : "text-[#F5F2ED]"
            }`}
          >
            ®
          </span>
        </div>
        <span
          className={`${sm ? "text-[5px]" : "text-[6.5px] sm:text-[7px]"} font-mono tracking-[0.38em] uppercase block text-center font-medium leading-none mt-0.5 ${
            isLight ? "text-black/80" : "text-[#F5F2ED]/80"
          }`}
        >
          M E D I A
        </span>
      </div>

      {/* Lema Oficial de Firma */}
      <span className={`${sm ? "text-[10.5px]" : "text-xs sm:text-sm"} font-light tracking-wide leading-snug text-center sm:text-left select-none`}>
        {isEn ? "Powered by" : "Desarrollado con todo el poder de"}{" "}
        <strong
          className={`font-semibold underline-offset-4 group-hover:underline ${
            isLight ? "text-black" : "text-white"
          }`}
        >
          ENERGYSOFTmedia®
        </strong>{" "}
        <span className="opacity-60">|</span>{" "}
        {isEn ? "Software with Energy!" : "Software con Energía!"}{" "}
        <span className="inline-block text-[#F26B0F] animate-pulse">⚡</span>
      </span>
    </a>
  );
}
