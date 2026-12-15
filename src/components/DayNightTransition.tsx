"use client";

import type { Theme } from "@/lib/translations";

interface DayNightTransitionProps {
  activeTarget: Theme | null;
  runKey: number;
}

const NIGHT_STARS = [
  { left: "14%", top: "18%", size: 3, delay: "0.08s", warm: false },
  { left: "26%", top: "30%", size: 4, delay: "0.18s", warm: true },
  { left: "38%", top: "14%", size: 2.5, delay: "0.12s", warm: false },
  { left: "58%", top: "20%", size: 3.5, delay: "0.06s", warm: false },
  { left: "72%", top: "28%", size: 4, delay: "0.22s", warm: true },
  { left: "84%", top: "16%", size: 3, delay: "0.14s", warm: false },
  { left: "22%", top: "62%", size: 3.5, delay: "0.24s", warm: true },
  { left: "76%", top: "66%", size: 3.5, delay: "0.28s", warm: true },
  { left: "64%", top: "44%", size: 2.5, delay: "0.16s", warm: false },
];

export default function DayNightTransition({
  activeTarget,
  runKey,
}: DayNightTransitionProps) {
  if (!activeTarget) return null;

  const isDawn = activeTarget === "light";

  return (
    <div
      key={runKey}
      aria-hidden="true"
      className="pazionart-sky-overlay fixed inset-0 z-[9999] pointer-events-none overflow-hidden"
    >
      {/* Velo atmosférico suave de cielo (amanecer cálido o anochecer de pino) */}
      <div
        className={`absolute inset-0 ${
          isDawn ? "pazionart-sky-veil-dawn" : "pazionart-sky-veil-dusk"
        }`}
      />

      {isDawn ? (
        <>
          {/* Sol de Santa Elena elevándose en un arco delicado */}
          <div className="pazionart-celestial-rise absolute left-1/2 top-1/2 -ml-10 -mt-10 w-20 h-20 flex items-center justify-center">
            <div className="absolute inset-0 rounded-full bg-[#F5D08A]/55 blur-2xl scale-[2.3]" />
            <svg
              viewBox="0 0 64 64"
              className="relative w-16 h-16 drop-shadow-[0_0_24px_rgba(245,208,138,0.85)]"
              fill="none"
            >
              <circle cx="32" cy="32" r="13" fill="#FFF7DF" />
              <circle cx="32" cy="32" r="13" fill="url(#pazDawnSun)" />
              <g stroke="#F5D08A" strokeWidth="1.8" strokeLinecap="round" opacity="0.85">
                <line x1="32" y1="6" x2="32" y2="12" />
                <line x1="32" y1="52" x2="32" y2="58" />
                <line x1="6" y1="32" x2="12" y2="32" />
                <line x1="52" y1="32" x2="58" y2="32" />
                <line x1="13.6" y1="13.6" x2="17.8" y2="17.8" />
                <line x1="46.2" y1="46.2" x2="50.4" y2="50.4" />
                <line x1="50.4" y1="13.6" x2="46.2" y2="17.8" />
                <line x1="17.8" y1="46.2" x2="13.6" y2="50.4" />
              </g>
              <defs>
                <radialGradient id="pazDawnSun" cx="50%" cy="45%" r="55%">
                  <stop offset="0%" stopColor="#FFFDF5" />
                  <stop offset="100%" stopColor="#E9B86B" />
                </radialGradient>
              </defs>
            </svg>
          </div>

          {/* 3 pajaritos minimalistas cruzando suavemente la mañana */}
          <svg
            viewBox="0 0 120 48"
            className="pazionart-birds-glide absolute left-1/2 top-[34%] -ml-16 w-32 h-12 text-[#5B6D49]/65"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M12 28 Q20 18 28 26 Q36 18 44 28" />
            <path d="M52 18 Q58 10 64 16 Q70 10 76 18" opacity="0.8" />
            <path d="M84 30 Q90 23 95 28 Q100 23 106 30" opacity="0.65" />
          </svg>
        </>
      ) : (
        <>
          {/* Luna creciente ascendiendo entre la noche del bosque */}
          <div className="pazionart-celestial-rise absolute left-1/2 top-1/2 -ml-10 -mt-10 w-20 h-20 flex items-center justify-center">
            <div className="absolute inset-0 rounded-full bg-[#8D996E]/35 blur-2xl scale-[2.2]" />
            <svg
              viewBox="0 0 64 64"
              className="relative w-15 h-15 drop-shadow-[0_0_22px_rgba(245,242,237,0.55)]"
              fill="none"
            >
              <path
                d="M41.5 14.5C39.2 13.5 36.7 13 34 13C23.5 13 15 21.5 15 32C15 42.5 23.5 51 34 51C41.8 51 48.5 46.3 51.4 39.6C48.8 40.7 46 41.3 43 41.3C31.9 41.3 23 32.4 23 21.3C23 18.8 23.5 16.5 24.3 14.4"
                fill="url(#pazNightMoon)"
              />
              <defs>
                <linearGradient id="pazNightMoon" x1="18" y1="14" x2="48" y2="48" gradientUnits="userSpaceOnUse">
                  <stop offset="0%" stopColor="#F5F2ED" />
                  <stop offset="100%" stopColor="#C9D2B5" />
                </linearGradient>
              </defs>
            </svg>
          </div>

          {/* Estrellas y luciérnagas cálidas del bosque */}
          {NIGHT_STARS.map((star, idx) => (
            <span
              key={idx}
              style={{
                left: star.left,
                top: star.top,
                width: `${star.size}px`,
                height: `${star.size}px`,
                animationDelay: star.delay,
              }}
              className={`pazionart-star-twinkle absolute rounded-full ${
                star.warm
                  ? "bg-[#E8C47B] shadow-[0_0_10px_rgba(232,196,123,0.9)]"
                  : "bg-[#F5F2ED] shadow-[0_0_8px_rgba(245,242,237,0.85)]"
              }`}
            />
          ))}
        </>
      )}
    </div>
  );
}
