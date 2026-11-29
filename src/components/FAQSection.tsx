"use client";

import { useState } from "react";
import { ChevronDown, HelpCircle } from "lucide-react";
import { usePreferences } from "@/context/PreferencesContext";
import { FAQ } from "@/lib/seo";

interface FAQSectionProps {
  activeWorld: "chalets" | "restaurante";
}

export default function FAQSection({ activeWorld }: FAQSectionProps) {
  const { lang, theme } = usePreferences();
  const isEn = lang === "en";
  const isLight = theme === "light";
  const isRestaurante = activeWorld === "restaurante";

  const allItems = FAQ[isEn ? "en" : "es"];
  // Priorizar preguntas del mundo activo + generales, pero incluir todas en el DOM para SEO/GEO
  const sortedItems = [
    ...allItems.filter((item) => item.world === activeWorld || item.world === "both"),
    ...allItems.filter((item) => item.world !== activeWorld && item.world !== "both"),
  ];

  const [openIdx, setOpenIdx] = useState<number | null>(0);

  return (
    <section
      id="preguntas-frecuentes"
      aria-labelledby="faq-heading"
      className={`relative w-full py-20 md:py-28 px-6 md:px-12 overflow-hidden transition-colors duration-700 ${
        isLight
          ? isRestaurante
            ? "bg-[#F6EFE7] text-[#2A1B14]"
            : "bg-[#F2EFE6] text-[#1A2219]"
          : isRestaurante
          ? "bg-[#191210] text-[#F5F2ED]"
          : "bg-[#151D14] text-[#F5F2ED]"
      }`}
    >
      <div className="max-w-4xl mx-auto relative z-10">
        <div className="text-center mb-12 md:mb-16">
          <div
            className={`inline-flex items-center gap-2 px-4 py-1.5 rounded-full text-xs font-mono uppercase tracking-[0.22em] mb-4 border ${
              isRestaurante
                ? isLight
                  ? "bg-[#A45D41]/10 text-[#86462E] border-[#A45D41]/25"
                  : "bg-[#A45D41]/15 text-[#D48B6A] border-[#A45D41]/30"
                : isLight
                ? "bg-[#5B6D49]/10 text-[#485739] border-[#5B6D49]/25"
                : "bg-[#8D996E]/15 text-[#A6B285] border-[#8D996E]/30"
            }`}
          >
            <HelpCircle className="w-3.5 h-3.5" />
            <span>
              {isEn
                ? "Frequently Asked Questions · Santa Elena, Medellín"
                : "Preguntas Frecuentes · Santa Elena, Medellín"}
            </span>
          </div>

          <h2
            id="faq-heading"
            className="text-3xl sm:text-4xl md:text-5xl font-light tracking-wide mb-4"
          >
            {isEn
              ? "Everything You Need to Know Before Your Visit"
              : "Todo lo que necesitas saber antes de tu visita"}
          </h2>

          <p
            className={`text-sm sm:text-base max-w-2xl mx-auto font-light leading-relaxed ${
              isLight ? "opacity-75" : "text-[#F5F2ED]/70"
            }`}
          >
            {isEn
              ? "Clear answers about our boutique chalets with private jacuzzi, wood-fire Antioquian restaurant, corporate events, and online reservations in Santa Elena."
              : "Respuestas claras sobre nuestros chalets boutique con jacuzzi privado, restaurante campestre a la leña, eventos empresariales y reservas en línea en Santa Elena."}
          </p>
        </div>

        <div className="space-y-3.5">
          {sortedItems.map((item, idx) => {
            const isOpen = openIdx === idx;
            return (
              <div
                key={item.q}
                className={`rounded-2xl border transition-all duration-300 ${
                  isLight
                    ? isOpen
                      ? isRestaurante
                        ? "bg-white/90 border-[#A45D41]/40 shadow-md"
                        : "bg-white/90 border-[#5B6D49]/40 shadow-md"
                      : "bg-white/60 border-black/10 hover:border-black/20"
                    : isOpen
                    ? isRestaurante
                      ? "bg-[#241A16]/90 border-[#D48B6A]/45 shadow-lg"
                      : "bg-[#1E281D]/90 border-[#8D996E]/45 shadow-lg"
                    : "bg-white/[0.03] border-white/10 hover:border-white/20"
                }`}
              >
                <button
                  type="button"
                  onClick={() => setOpenIdx(isOpen ? null : idx)}
                  aria-expanded={isOpen}
                  className="w-full flex items-center justify-between gap-4 text-left px-6 py-5 cursor-pointer"
                >
                  <h3 className="font-body text-base sm:text-lg font-medium leading-snug">
                    {item.q}
                  </h3>
                  <ChevronDown
                    className={`w-5 h-5 shrink-0 transition-transform duration-300 ${
                      isOpen ? "rotate-180" : ""
                    } ${
                      isRestaurante ? "text-[#D48B6A]" : "text-[#8D996E]"
                    }`}
                  />
                </button>
                <div
                  className={`px-6 overflow-hidden transition-all duration-300 ${
                    isOpen ? "pb-5 max-h-96 opacity-100" : "max-h-0 opacity-0"
                  }`}
                >
                  <p
                    className={`text-sm sm:text-base font-light leading-relaxed ${
                      isLight ? "opacity-80" : "text-[#F5F2ED]/75"
                    }`}
                  >
                    {item.a}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
