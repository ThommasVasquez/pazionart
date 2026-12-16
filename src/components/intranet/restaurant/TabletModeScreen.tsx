"use client";

import { useEffect, useState } from "react";
import { ChefHat, LogOut, Maximize, NotebookPen } from "lucide-react";
import type { PazionartUser } from "@/lib/intranet";
import { restStyles } from "@/lib/restaurantChef";
import { formatTimeBogota, useWakeLock, type TabletMode } from "@/lib/restaurantService";
import KitchenTab from "./KitchenTab";
import TakeOrderTab from "./TakeOrderTab";
import EnergySoftSignature from "@/components/EnergySoftSignature";

interface Props {
  mode: TabletMode;
  user: PazionartUser;
  isLight: boolean;
  onExit: () => void;
}

export const TABLET_MODE_INFO: Record<TabletMode, { label: string; icon: typeof ChefHat }> = {
  pedido: { label: "Tomar pedido", icon: NotebookPen },
  comandas: { label: "Comandas", icon: ChefHat },
};

/** Pantalla completa para una tablet fija: sin menú lateral y con la pantalla siempre encendida. */
export default function TabletModeScreen({ mode, user, isLight, onExit }: Props) {
  const styles = restStyles(isLight);
  const [clock, setClock] = useState(() => formatTimeBogota(new Date().toISOString()));
  const [confirmExit, setConfirmExit] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  useWakeLock(true);

  useEffect(() => {
    const t = setInterval(() => setClock(formatTimeBogota(new Date().toISOString())), 20000);
    const onFs = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener("fullscreenchange", onFs);
    return () => {
      clearInterval(t);
      document.removeEventListener("fullscreenchange", onFs);
    };
  }, []);

  useEffect(() => {
    if (!confirmExit) return;
    const t = setTimeout(() => setConfirmExit(false), 4000);
    return () => clearTimeout(t);
  }, [confirmExit]);

  const Icon = TABLET_MODE_INFO[mode].icon;
  const canvas = isLight ? "bg-[#F2EFE6] text-[#1A2219]" : "bg-[#121911] text-[#F5F2ED]";

  return (
    <div className={`min-h-screen ${canvas}`}>
      <header className={`sticky top-0 z-20 border-b px-4 sm:px-6 py-3 flex items-center justify-between gap-3 backdrop-blur ${styles.surface}`}>
        <div className="flex items-center gap-3 min-w-0">
          <span className="w-9 h-9 rounded-xl bg-[#8D996E] text-[#151D14] inline-flex items-center justify-center shrink-0">
            <Icon className="w-5 h-5" />
          </span>
          <div className="min-w-0">
            <p className="text-base font-semibold leading-tight">{TABLET_MODE_INFO[mode].label}</p>
            <p className={`text-[11px] truncate ${styles.muted}`}>Restaurante Pazionart · {user.name}</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-lg font-semibold tabular-nums hidden sm:inline">{clock}</span>
          {!isFullscreen && typeof document !== "undefined" && document.fullscreenEnabled && (
            <button
              type="button"
              onClick={() => void document.documentElement.requestFullscreen().catch(() => {})}
              className={`p-2.5 rounded-xl border cursor-pointer ${styles.subSurface}`}
              aria-label="Pantalla completa"
              title="Pantalla completa"
            >
              <Maximize className="w-4 h-4" />
            </button>
          )}
          <button
            type="button"
            onClick={() => (confirmExit ? onExit() : setConfirmExit(true))}
            className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-semibold cursor-pointer ${
              confirmExit ? "bg-red-600 text-white border-red-600" : styles.subSurface
            }`}
          >
            <LogOut className="w-4 h-4" />
            {confirmExit ? "Toca otra vez para salir" : "Salir"}
          </button>
        </div>
      </header>
      <main className="p-3 sm:p-5">
        {mode === "pedido" ? <TakeOrderTab user={user} styles={styles} kiosk /> : <KitchenTab styles={styles} kiosk />}
      </main>
      <footer className="pb-6 pt-2 flex justify-center">
        <EnergySoftSignature size="sm" />
      </footer>
    </div>
  );
}
