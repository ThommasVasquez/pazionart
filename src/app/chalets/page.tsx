"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { usePreferences } from "@/context/PreferencesContext";

export default function ChaletsPage() {
  const router = useRouter();
  const { lang } = usePreferences();

  useEffect(() => {
    try {
      localStorage.setItem("pazionart_active_world", "chalets");
    } catch {}
    router.replace("/?mundo=chalets");
  }, [router]);

  return (
    <div className="w-full min-h-screen bg-[#212B20] flex items-center justify-center text-[#F5F2ED] font-mono text-xs">
      {lang === "en" ? "Loading Chalets Sanctuary..." : "Cargando Santuario de Chalets..."}
    </div>
  );
}
