"use client";

import { useState, useEffect } from "react";
import { UtensilsCrossed, Home, ArrowRight, X } from "lucide-react";
import { usePreferences } from "@/context/PreferencesContext";

interface WorldCrossPromoProps {
  activeWorld: "chalets" | "restaurante";
  onSelectWorld: (world: "chalets" | "restaurante") => void;
}

export default function WorldCrossPromo({
  activeWorld,
  onSelectWorld,
}: WorldCrossPromoProps) {
  const { theme } = usePreferences();
  const isLight = theme === "light";
  const isRestaurante = activeWorld === "restaurante";

  const [isVisible, setIsVisible] = useState(false);
  const [isDismissed, setIsDismissed] = useState(false);

  // Mostrar suavemente tras unos instantes y reactivar al cambiar entre Chalets y Restaurante
  useEffect(() => {
    setIsDismissed(false);
    setIsVisible(false);
    const timer = setTimeout(() => {
      setIsVisible(true);
    }, 1800);
    return () => clearTimeout(timer);
  }, [activeWorld]);

  if (isDismissed) return null;

  const handleSwitch = () => {
    const targetWorld = isRestaurante ? "chalets" : "restaurante";
    onSelectWorld(targetWorld);
    if (typeof window !== "undefined") {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  return (
    <aside
      aria-label="Recomendación Pazionart"
      className={`fixed bottom-24 right-4 sm:right-6 z-40 w-[calc(100vw-2rem)] max-w-[300px] sm:max-w-[330px] rounded-2xl p-4 shadow-2xl backdrop-blur-xl border transition-all duration-500 ${
        isVisible
          ? "opacity-100 translate-y-0 pointer-events-auto"
          : "opacity-0 translate-y-4 pointer-events-none"
      } ${
        isLight
          ? isRestaurante
            ? "bg-[#F7F5EE]/95 border-[#8D996E]/45 text-[#1A2219]"
            : "bg-[#FAF5EF]/95 border-[#A45D41]/40 text-[#2A1B14]"
          : isRestaurante
          ? "bg-[#172016]/95 border-[#8D996E]/45 text-[#F5F2ED]"
          : "bg-[#1F1613]/95 border-[#A45D41]/45 text-[#F5F2ED]"
      }`}
    >
      {/* Botón cerrar */}
      <button
        type="button"
        onClick={() => setIsDismissed(true)}
        aria-label="Cerrar recomendación"
        className="absolute top-2.5 right-2.5 p-1 rounded-full opacity-60 hover:opacity-100 transition-opacity cursor-pointer"
      >
        <X className="w-3.5 h-3.5" />
      </button>

      <div className="flex items-start gap-3 pr-5">
        <div
          className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 mt-0.5 border ${
            isRestaurante
              ? "bg-[#8D996E]/20 border-[#8D996E]/40 text-[#8D996E]"
              : "bg-[#A45D41]/20 border-[#A45D41]/40 text-[#D48B6A]"
          }`}
        >
          {isRestaurante ? (
            <Home className="w-5 h-5" />
          ) : (
            <UtensilsCrossed className="w-5 h-5" />
          )}
        </div>

        <div className="flex-1 min-w-0">
          <span
            className={`text-[10px] font-mono uppercase tracking-[0.2em] font-semibold block mb-1 ${
              isRestaurante ? "text-[#8D996E]" : "text-[#D48B6A]"
            }`}
          >
            {isRestaurante ? "Refugios Pazionart" : "Restaurante & Fogón"}
          </span>

          <p className="text-xs sm:text-sm font-medium leading-snug mb-2.5">
            {isRestaurante
              ? "¿Te cogió la tarde? ¡Hospédate aquí mismo!"
              : "¿Te dio hambre? ¡Echa un vistazo a nuestro menú!"}
          </p>

          <button
            type="button"
            onClick={handleSwitch}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-[11px] font-semibold uppercase tracking-[0.14em] transition-all duration-300 cursor-pointer hover:scale-[1.03] shadow-md ${
              isRestaurante
                ? "bg-[#8D996E] hover:bg-[#a1ae80] text-[#151D14]"
                : "bg-[#A45D41] hover:bg-[#bd7356] text-[#F5F2ED]"
            }`}
          >
            <span>{isRestaurante ? "Ver Chalets" : "Ver Restaurante"}</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </aside>
  );
}
