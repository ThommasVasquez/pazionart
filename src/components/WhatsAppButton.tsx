"use client";

import WhatsAppIcon from "./WhatsAppIcon";
import { usePreferences } from "@/context/PreferencesContext";

interface WhatsAppButtonProps {
  activeWorld?: "chalets" | "restaurante";
}

export default function WhatsAppButton({ activeWorld = "chalets" }: WhatsAppButtonProps) {
  const { lang, t } = usePreferences();
  const isEn = lang === "en";
  const isRestaurante = activeWorld === "restaurante";

  const handleClick = () => {
    const msg = encodeURIComponent(
      isRestaurante
        ? isEn
          ? "Hello Pazionart, I would like to check availability for a reservation at the Restaurant."
          : "Hola Pazionart, me gustaría consultar disponibilidad para una reserva en el Restaurante."
        : isEn
        ? "Hello Pazionart, I would like to check availability for a stay at the chalets."
        : "Hola Pazionart, me gustaría consultar disponibilidad para una estadía en los chalets."
    );
    const phone = "573505791093";
    window.open(`https://wa.me/${phone}?text=${msg}`, "_blank");
  };

  return (
    <button
      onClick={handleClick}
      title={t.common.whatsappTooltip}
      className="floating-ui fixed bottom-6 right-6 z-50 w-14 h-14 rounded-full flex items-center justify-center bg-[#25D366] hover:bg-[#20ba5a] text-white shadow-[0_8px_28px_rgba(37,211,102,0.45)] transition-all duration-300 hover:scale-110 active:scale-95 cursor-pointer"
      aria-label={t.common.whatsappAria}
    >
      <WhatsAppIcon className="w-7 h-7" />
    </button>
  );
}
