"use client";

import { useState, useEffect } from "react";
import { UtensilsCrossed, Home, ArrowRight, X } from "lucide-react";
import { usePreferences } from "@/context/PreferencesContext";

interface WorldCrossPromoProps {
  activeWorld: "chalets" | "restaurante";
  onSelectWorld: (world: "chalets" | "restaurante") => void;
}

/**
 * Globo de mensaje ("mensajito" tipo tooltip/popover) que nace directamente
 * debajo del selector superior de Chalets / Restaurante en el Navbar.
 */
export default function WorldCrossPromo({
  activeWorld,
  onSelectWorld,
}: WorldCrossPromoProps) {
  const { theme } = usePreferences();
  const isLight = theme === "light";
  const isRestaurante = activeWorld === "restaurante";

  const [isVisible, setIsVisible] = useState(false);
  const [isDismissed, setIsDismissed] = useState(false);

  // Aparece suavemente al entrar a cada mundo y se reactiva al alternar
  useEffect(() => {
    setIsDismissed(false);
    setIsVisible(false);
    const timer = setTimeout(() => {
      setIsVisible(true);
    }, 1400);
    return () => clearTimeout(timer);
  }, [activeWorld]);

  if (isDismissed) return null;

  const handleSwitch = () => {
    const targetWorld = isRestaurante ? "chalets" : "restaurante";
    setIsDismissed(true);
    onSelectWorld(targetWorld);
    if (typeof window !== "undefined") {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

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
      {/* Punta superior del globo apuntando a la pestaña sugerida del selector */}
      <div
        className={`absolute -top-1.5 w-3 h-3 rotate-45 border-t border-l transition-all duration-300 ${
          isRestaurante
            ? "right-[104px] md:right-auto md:left-[28%]"
            : "right-[74px] md:right-auto md:left-[68%]"
        } ${
          isLight
            ? isRestaurante
              ? "bg-[#F7F5EE] border-[#8D996E]/50"
              : "bg-[#FAF5EF] border-[#A45D41]/45"
            : isRestaurante
            ? "bg-[#192318] border-[#8D996E]/55"
            : "bg-[#221714] border-[#A45D41]/55"
        }`}
      />

      {/* Cuerpo del mensajito */}
      <div
        onClick={handleSwitch}
        className={`relative rounded-2xl p-3 sm:p-3.5 shadow-[0_14px_34px_rgba(0,0,0,0.45)] border cursor-pointer group transition-transform duration-300 hover:scale-[1.02] ${
          isLight
            ? isRestaurante
              ? "bg-[#F7F5EE] border-[#8D996E]/50 text-[#1A2219]"
              : "bg-[#FAF5EF] border-[#A45D41]/45 text-[#2A1B14]"
            : isRestaurante
            ? "bg-[#192318] border-[#8D996E]/55 text-[#F5F2ED]"
            : "bg-[#221714] border-[#A45D41]/55 text-[#F5F2ED]"
        }`}
      >
        {/* Botón cerrar */}
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            setIsDismissed(true);
          }}
          aria-label="Cerrar mensaje"
          className="absolute top-2 right-2 p-1 rounded-full opacity-55 hover:opacity-100 transition-opacity cursor-pointer"
        >
          <X className="w-3 h-3" />
        </button>

        <div className="flex items-start gap-2.5 pr-4 text-left">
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
