"use client";

import { useState } from "react";
import { MapPin, Navigation } from "lucide-react";
import { LOCATION } from "@/lib/seo";
import { usePreferences } from "@/context/PreferencesContext";

/**
 * Mapa de Google. Se carga solo cuando el visitante lo pide: así la página no
 * se hace más lenta y Google no guarda cookies sin que la persona lo decida.
 */
export default function LocationMap({ isRestaurante }: { isRestaurante: boolean }) {
  const { t, theme } = usePreferences();
  const isLight = theme === "light";
  const [open, setOpen] = useState(false);

  const accent = isRestaurante
    ? "bg-[#A45D41] hover:bg-[#bd7356] text-[#F5F2ED]"
    : isLight
    ? "bg-[#5B6D49] hover:bg-[#4a5a3b] text-[#F5F2ED]"
    : "bg-[#8D996E] hover:bg-[#9eb07d] text-[#151D14]";
  const outline = isLight
    ? "border border-[#1A2219]/30 text-[#1A2219] hover:bg-[#1A2219]/5"
    : "border border-[#F5F2ED]/30 text-[#F5F2ED] hover:bg-[#F5F2ED]/10";
  const button =
    "flex-1 min-w-[9.5rem] px-4 py-3 rounded-xl text-xs sm:text-sm font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer";

  return (
    <div className="mb-6 max-w-lg">
      <div className="flex flex-wrap gap-3">
        <a href={LOCATION.directionsUrl} target="_blank" rel="noopener noreferrer" className={`${button} ${accent}`}>
          <Navigation className="w-4 h-4 shrink-0" />
          <span>{t.contacto.directionsBtn}</span>
        </a>
        {!open && (
          <button type="button" onClick={() => setOpen(true)} className={`${button} ${outline}`}>
            <MapPin className="w-4 h-4 shrink-0" />
            <span>{t.contacto.showMapBtn}</span>
          </button>
        )}
      </div>
      {open ? (
        <iframe
          title={t.contacto.mapTitle}
          src={LOCATION.embedUrl}
          className="mt-4 w-full h-72 rounded-2xl border-0"
          referrerPolicy="no-referrer-when-downgrade"
          allowFullScreen
        />
      ) : (
        <p className={`mt-2 text-xs font-light ${isLight ? "text-[#1A2219]/70" : "text-[#F5F2ED]/65"}`}>
          {t.contacto.mapNote}
        </p>
      )}
    </div>
  );
}
