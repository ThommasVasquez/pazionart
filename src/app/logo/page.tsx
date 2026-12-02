"use client";

import { useEffect, useState } from "react";
import LogoPazionart from "@/components/LogoPazionart";

type BgPreset = {
  id: string;
  label: string;
  bg: string;
  textFill: string;
  uiLight?: boolean;
};

const BG_PRESETS: BgPreset[] = [
  { id: "black", label: "Negro", bg: "#000000", textFill: "#F5F2ED" },
  { id: "noche", label: "Noche", bg: "#212B20", textFill: "#F5F2ED" },
  { id: "cacao", label: "Cacao", bg: "#1C1512", textFill: "#F5F2ED" },
  { id: "claro", label: "Claro", bg: "#F5F2ED", textFill: "#212B20", uiLight: true },
];

const DRAW_DURATION_SEC = 2.2;
const HOLD_AFTER_COMPLETE_MS = 2400;
const FADE_OUT_MS = 650;
const GAP_BEFORE_REPLAY_MS = 220;

export default function LogoLoopPage() {
  const [cycle, setCycle] = useState(1);
  const [fadingOut, setFadingOut] = useState(false);
  const [presetId, setPresetId] = useState<string>("black");
  const [hideControls, setHideControls] = useState(false);

  const preset = BG_PRESETS.find((p) => p.id === presetId) ?? BG_PRESETS[0];

  useEffect(() => {
    // Tiempo total de animación (escritura + floración + destello) + pausa de contemplación
    const animTotalMs = Math.ceil(DRAW_DURATION_SEC * 1060) + 950;
    const fadeTimer = window.setTimeout(() => {
      setFadingOut(true);
    }, animTotalMs + HOLD_AFTER_COMPLETE_MS);

    const nextCycleTimer = window.setTimeout(() => {
      setFadingOut(false);
      setCycle((prev) => prev + 1);
    }, animTotalMs + HOLD_AFTER_COMPLETE_MS + FADE_OUT_MS + GAP_BEFORE_REPLAY_MS);

    return () => {
      window.clearTimeout(fadeTimer);
      window.clearTimeout(nextCycleTimer);
    };
  }, [cycle]);

  const handleManualReplay = () => {
    setFadingOut(false);
    setCycle((prev) => prev + 1);
  };

  return (
    <main
      className="relative w-full min-h-[100dvh] flex items-center justify-center overflow-hidden select-none transition-colors duration-500 px-6 sm:px-12"
      style={{ backgroundColor: preset.bg }}
      onClick={() => {
        if (hideControls) setHideControls(false);
      }}
    >
      {/* Emblema oficial animado en bucle continuo */}
      <div
        className="w-full max-w-[340px] sm:max-w-[540px] md:max-w-[740px] lg:max-w-[880px] transition-opacity"
        style={{
          opacity: fadingOut ? 0 : 1,
          transitionDuration: `${FADE_OUT_MS}ms`,
          transitionTimingFunction: "cubic-bezier(0.4, 0, 0.2, 1)",
        }}
      >
        <LogoPazionart
          className="w-full h-auto block"
          textFill={preset.textFill}
          animated
          delay={0.08}
          duration={DRAW_DURATION_SEC}
          replayKey={cycle}
          shimmer
        />
      </div>

      {/* Controles discretos en esquina inferior (ocultables para grabar pantalla limpia) */}
      {!hideControls && (
        <div
          className={`fixed bottom-5 right-5 z-20 flex flex-wrap items-center gap-1.5 px-3 py-2 rounded-full backdrop-blur-md border text-xs transition-opacity duration-300 opacity-35 hover:opacity-100 focus-within:opacity-100 ${
            preset.uiLight
              ? "bg-black/5 border-black/15 text-[#212B20]"
              : "bg-white/5 border-white/15 text-[#F5F2ED]"
          }`}
          onClick={(e) => e.stopPropagation()}
        >
          {BG_PRESETS.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setPresetId(item.id)}
              className={`px-2.5 py-1 rounded-full transition cursor-pointer ${
                presetId === item.id
                  ? preset.uiLight
                    ? "bg-[#212B20] text-[#F5F2ED] font-medium"
                    : "bg-[#F5F2ED] text-[#212B20] font-medium"
                  : "opacity-75 hover:opacity-100"
              }`}
            >
              {item.label}
            </button>
          ))}

          <span className="w-px h-4 bg-current opacity-20 mx-0.5" />

          <button
            type="button"
            onClick={handleManualReplay}
            className="px-2.5 py-1 rounded-full opacity-80 hover:opacity-100 cursor-pointer"
            title="Reiniciar ahora"
          >
            ↻
          </button>

          <button
            type="button"
            onClick={() => setHideControls(true)}
            className="px-2.5 py-1 rounded-full opacity-75 hover:opacity-100 cursor-pointer"
            title="Ocultar controles (toca la pantalla para volver a mostrarlos)"
          >
            Limpio
          </button>
        </div>
      )}
    </main>
  );
}
