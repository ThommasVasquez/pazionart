"use client";

import { useState, useEffect, useRef } from "react";
import { UtensilsCrossed, Home, ArrowRight, X } from "lucide-react";
import { usePreferences } from "@/context/PreferencesContext";
import { triggerLeafBurst } from "@/lib/leafBurst";

interface WorldCrossPromoProps {
  activeWorld: "chalets" | "restaurante";
  onSelectWorld: (world: "chalets" | "restaurante") => void;
  isSplashActive?: boolean;
}

/**
 * Globo de mensaje ("mensajito" tipo burbuja continua sin línea divisoria)
 * que aparece a los 10 segundos de navegación con dispersión de hojitas del bosque.
 */
export default function WorldCrossPromo({
  activeWorld,
  onSelectWorld,
  isSplashActive = false,
}: WorldCrossPromoProps) {
  const { theme } = usePreferences();
  const isLight = theme === "light";
  const isRestaurante = activeWorld === "restaurante";

  const [isVisible, setIsVisible] = useState(false);
  const [isDismissed, setIsDismissed] = useState(false);
  const bubbleRef = useRef<HTMLDivElement>(null);

  // Aparece exactamente a los 10 segundos efectivos de navegación con explosión de hojitas
  useEffect(() => {
    if (isSplashActive) {
      setIsVisible(false);
      return;
    }
    setIsDismissed(false);
    setIsVisible(false);
    const timer = setTimeout(() => {
      setIsVisible(true);
      requestAnimationFrame(() => {
        if (bubbleRef.current) {
          triggerLeafBurst(bubbleRef.current, { direction: "down", count: 28 });
        }
      });
    }, 10000);
    return () => clearTimeout(timer);
  }, [activeWorld, isSplashActive]);

  if (isDismissed) return null;

  const handleSwitch = () => {
    const targetWorld = isRestaurante ? "chalets" : "restaurante";
    setIsDismissed(true);
    onSelectWorld(targetWorld);
    if (typeof window !== "undefined") {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  // Colores sólidos unificados para que cuerpo y colita formen una sola pieza sin costura
  const surfaceClasses = isLight
    ? isRestaurante
      ? "bg-[#F7F5EE] border-[#8D996E] text-[#1A2219]"
      : "bg-[#FAF5EF] border-[#B87458] text-[#2A1B14]"
    : isRestaurante
    ? "bg-[#192318] border-[#5E6B48] text-[#F5F2ED]"
    : "bg-[#221714] border-[#7D4834] text-[#F5F2ED]";

  const tailSurfaceClasses = isLight
    ? isRestaurante
      ? "bg-[#F7F5EE] border-[#8D996E]"
      : "bg-[#FAF5EF] border-[#B87458]"
    : isRestaurante
    ? "bg-[#192318] border-[#5E6B48]"
    : "bg-[#221714] border-[#7D4834]";

  return (
    <div
      role="status"
      aria-live="polite"
      className={`absolute top-full mt-3 -right-16 md:right-auto md:left-1/2 md:-translate-x-1/2 w-60 sm:w-68 z-50 transition-all duration-500 origin-top ${
        isVisible
          ? "opacity-100 translate-y-0 scale-100 pointer-events-auto"
          : "opacity-0 -translate-y-2 scale-95 pointer-events-none"
      }`}
    >
      {/* Cuerpo de la burbuja con su colita integrada en una sola pieza */}
      <div
        ref={bubbleRef}
        onClick={handleSwitch}
        className={`relative rounded-2xl p-3 sm:p-3.5 shadow-[0_14px_34px_rgba(0,0,0,0.45)] border cursor-pointer group transition-transform duration-300 hover:scale-[1.02] ${surfaceClasses}`}
      >
        {/* Colita integrada (z-20 sobre el borde superior para fundirse sin línea divisoria) */}
        <span
          aria-hidden="true"
          className={`pointer-events-none absolute -top-[7.5px] w-3.5 h-3.5 rotate-45 border-t border-l z-20 ${
            isRestaurante
              ? "right-[104px] md:right-auto md:left-[28%]"
              : "right-[74px] md:right-auto md:left-[68%]"
          } ${tailSurfaceClasses}`}
        />

        {/* Botón cerrar */}
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            setIsDismissed(true);
          }}
          aria-label="Cerrar mensaje"
          className="absolute top-2 right-2 z-30 p-1 rounded-full opacity-55 hover:opacity-100 transition-opacity cursor-pointer"
        >
          <X className="w-3 h-3" />
        </button>

        <div className="relative z-10 flex items-start gap-2.5 pr-4 text-left">
          <div
            className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 mt-0.5 border ${
              isRestaurante
                ? "bg-[#8D996E]/20 border-[#8D996E]/40 text-[#8D996E]"
                : "bg-[#A45D41]/20 border-[#A45D41]/40 text-[#D48B6A]"
            }`}
          >
            {isRestaurante ? (
              <Home className="w-4 h-4" />
            ) : (
              <UtensilsCrossed className="w-4 h-4" />
            )}
          </div>

          <div className="flex-1 min-w-0">
            <p className="text-xs font-medium leading-snug mb-1.5">
              {isRestaurante
                ? "¿Te cogió la tarde? ¡Hospédate aquí mismo!"
                : "¿Te dio hambre? ¡Echa un vistazo a nuestro menú!"}
            </p>

            <span
              className={`inline-flex items-center gap-1 text-[10px] font-mono font-semibold uppercase tracking-[0.15em] ${
                isRestaurante ? "text-[#8D996E]" : "text-[#D48B6A]"
              }`}
            >
              <span>{isRestaurante ? "Ir a Chalets" : "Ver Restaurante"}</span>
              <ArrowRight className="w-3 h-3 transition-transform duration-300 group-hover:translate-x-0.5" />
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
