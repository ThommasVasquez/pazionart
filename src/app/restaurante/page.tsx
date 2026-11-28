"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { usePreferences } from "@/context/PreferencesContext";

export default function RestaurantePage() {
  const router = useRouter();
  const { lang } = usePreferences();

  useEffect(() => {
    try {
      localStorage.setItem("pazionart_active_world", "restaurante");
    } catch {}
    router.replace("/?mundo=restaurante");
  }, [router]);

  return (
    <div className="w-full min-h-screen bg-[#1C1512] flex items-center justify-center text-[#F5F2ED] font-mono text-xs">
      {lang === "en" ? "Loading Pazionart Restaurant..." : "Cargando Restaurante de Pazionart..."}
    </div>
  );
}
