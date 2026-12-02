"use client";

import React, { useEffect, useId, useState } from "react";
import { LETTERING_PATHS } from "./LogoTexto";

interface LogoPazionartProps {
  className?: string;
  /** Color del lettering Pazionart */
  textFill?: string;
  /** Color del corazón y las hojas base (por defecto #8D996E oficial) */
  leafFill?: string;
  /** Color de los pétalos terracota (por defecto #A45D41 oficial) */
  petalFill?: string;
  /** Activa la animación completa (lettering trazo a trazo + floración orgánica del corazón) */
  animated?: boolean;
  /** Duración base del trazo del lettering en segundos (por defecto 2.1s) */
  duration?: number;
  /** Retraso inicial en segundos */
  delay?: number;
  /** Destello sutil unificado al finalizar la escritura y floración */
  shimmer?: boolean;
  /** Activa el latido orgánico (3 pulsos cada 30s) sobre el ícono al terminar la entrada */
  heartbeat?: boolean;
  /** Clave para repetir la animación al cambiar de estado */
  replayKey?: string | number;
  onAnimationComplete?: () => void;
}

/**
 * Trazos vectoriales exactos del ícono oficial de Pazionart (logo-pazionart.svg)
 * en el sistema de coordenadas original 1920x1080, con pivotes anatómicos exactos.
 */
const SYMBOL_PARTS = [
  // 0: Corazón central (nace desde su vértice inferior 960, 507)
  {
    id: "heart",
    colorKey: "leaf" as const,
    d: "M960,218.3c27.6-41.9,69-27.6,69-27.6c79.8,34.7,24.5,118.6,24.5,118.6c-25.2,44.3-88.7,186.9-88.7,186.9L960,507l-4.8-10.8c0,0-63.5-142.6-88.7-186.9c0,0-55.3-83.9,24.5-118.6C891,190.7,932.4,176.3,960,218.3",
    origin: "960px 507px",
    animationName: "pazionart-heart-bloom",
    start: 0.56,
    span: 0.3,
    easing: "cubic-bezier(0.22, 1, 0.36, 1)",
  },
  // 1: Pétalo terracota izquierdo (se abre desde 893.7, 426.2)
  {
    id: "petal-left",
    colorKey: "petal" as const,
    d: "M893.7,426.2c-0.4-0.9-27.1-2.1-30.2-2.8c-10.5-2.2-20.7-5.6-30.4-10.1c-19.9-9.2-37.8-23.1-51.4-40.3c-16.2-20.6-28.6-44-37.2-68.7c-4.2-12.1-7.5-24.5-9.8-37c-1.6-8.3-7.4-26.8-1.9-34.3c5.8-8,21.6-4.1,29-0.5c8.1,3.9,14.8,10.2,21.1,16.5C832.1,298.7,863.3,363.1,893.7,426.2z",
    origin: "893.7px 426.2px",
    animationName: "pazionart-petal-left-bloom",
    start: 0.67,
    span: 0.26,
    easing: "cubic-bezier(0.22, 1, 0.36, 1)",
  },
  // 2: Pétalo terracota derecho (se abre desde 1026.3, 426.2)
  {
    id: "petal-right",
    colorKey: "petal" as const,
    d: "M1026.3,426.2c0.4-0.9,27.1-2.1,30.2-2.8c10.5-2.2,20.7-5.6,30.4-10.1c19.9-9.2,37.8-23.1,51.4-40.3c16.2-20.6,28.6-44,37.2-68.7c4.2-12.1,7.5-24.5,9.8-37c1.6-8.3,7.4-26.8,1.9-34.3c-5.8-8-21.6-4.1-29-0.5c-8.1,3.9-14.8,10.2-21.1,16.5C1087.8,298.7,1056.6,363.1,1026.3,426.2z",
    origin: "1026.3px 426.2px",
    animationName: "pazionart-petal-right-bloom",
    start: 0.67,
    span: 0.26,
    easing: "cubic-bezier(0.22, 1, 0.36, 1)",
  },
  // 3: Hoja base izquierda (se despliega desde 942.8, 499.2)
  {
    id: "leaf-left",
    colorKey: "leaf" as const,
    d: "M625.5,554.5c15.3-30.8,48.3-60.6,76-80.3c31.6-22.5,69.8-37.1,108.6-36.1c49.7,1.3,95.8,27.8,132.7,61.1c-23.8,20.1-56.9,25.6-88.1,25s-62.2-6.4-93.4-5.3C712.1,520.5,671.8,542.9,625.5,554.5z",
    origin: "942.8px 499.2px",
    animationName: "pazionart-leaf-left-bloom",
    start: 0.76,
    span: 0.25,
    easing: "cubic-bezier(0.22, 1, 0.36, 1)",
  },
  // 4: Hoja base derecha (se despliega desde 977.2, 499.2)
  {
    id: "leaf-right",
    colorKey: "leaf" as const,
    d: "M1294.5,554.5c-15.3-30.8-48.3-60.6-76-80.3c-31.6-22.5-69.8-37.1-108.6-36.1c-49.7,1.3-95.8,27.8-132.7,61.1c23.8,20.1,56.9,25.6,88.1,25s62.2-6.4,93.4-5.3C1207.9,520.5,1248.2,542.9,1294.5,554.5z",
    origin: "977.2px 499.2px",
    animationName: "pazionart-leaf-right-bloom",
    start: 0.76,
    span: 0.25,
    easing: "cubic-bezier(0.22, 1, 0.36, 1)",
  },
];

/** Desplazamiento vertical exacto del lettering respecto al ícono en logo-pazionart.svg */
const LETTERING_Y_OFFSET = 147.1;

export default function LogoPazionart({
  className = "w-full h-auto",
  textFill = "#F5F2ED",
  leafFill = "#8D996E",
  petalFill = "#A45D41",
  animated = false,
  duration = 2.1,
  delay = 0,
  shimmer = true,
  heartbeat = false,
  replayKey,
  onAnimationComplete,
}: LogoPazionartProps) {
  const rawId = useId();
  const uid = rawId.replace(/:/g, "");
  const runKey = `${replayKey ?? "default"}-${delay}-${duration}`;
  const [completedKey, setCompletedKey] = useState<string | null>(null);

  useEffect(() => {
    if (!animated) return;

    const sheenDurationMs = shimmer ? 900 : 0;
    const iconEndMs = Math.ceil((delay + duration * 1.06) * 1000);
    const totalMs = iconEndMs + sheenDurationMs + 100;

    const timer = window.setTimeout(() => {
      setCompletedKey(runKey);
      onAnimationComplete?.();
    }, totalMs);

    return () => window.clearTimeout(timer);
  }, [animated, duration, delay, shimmer, runKey, onAnimationComplete]);

  const isDone = !animated || completedKey === runKey;
  const isAnimating = animated && !isDone;

  return (
    <svg
      key={animated ? `lockup-${runKey}` : "lockup-static"}
      version="1.1"
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 164 1920 864"
      className={className}
      preserveAspectRatio="xMidYMid meet"
      aria-label="Pazionart"
    >
      {isAnimating && (
        <defs>
          {/* Máscaras exactas del lettering (sin alterar ni un píxel de LogoTexto) */}
          {LETTERING_PATHS.map((item, idx) => {
            const strokeDelay = delay + item.start * duration;
            const strokeDuration = Math.max(0.12, (item.end - item.start) * duration);
            return (
              <mask
                key={idx}
                id={`${uid}-m-${idx}`}
                maskUnits="userSpaceOnUse"
                x="0"
                y="180"
                width="1920"
                height="720"
              >
                <path
                  d={item.maskD}
                  fill="none"
                  stroke="#FFFFFF"
                  strokeWidth={item.maskWidth}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  pathLength={100}
                  className="pazionart-stroke-reveal"
                  style={{
                    animationDuration: `${strokeDuration.toFixed(3)}s`,
                    animationDelay: `${strokeDelay.toFixed(3)}s`,
                    animationTimingFunction: item.easing,
                  }}
                />
              </mask>
            );
          })}

          {shimmer && (
            <>
              <mask
                id={`${uid}-emblem-shape`}
                maskUnits="userSpaceOnUse"
                x="0"
                y="164"
                width="1920"
                height="864"
              >
                {SYMBOL_PARTS.map((part) => (
                  <path key={part.id} fill="#FFFFFF" d={part.d} />
                ))}
                <g transform={`translate(0, ${LETTERING_Y_OFFSET})`}>
                  {LETTERING_PATHS.map((item, idx) => (
                    <path key={idx} fill="#FFFFFF" d={item.d} />
                  ))}
                </g>
              </mask>

              <linearGradient id={`${uid}-sheen-grad`} x1="0%" y1="0%" x2="100%" y2="22%">
                <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0" />
                <stop offset="40%" stopColor="#FFF7E8" stopOpacity="0.22" />
                <stop offset="50%" stopColor="#FFFFFF" stopOpacity="0.62" />
                <stop offset="60%" stopColor="#FFF7E8" stopOpacity="0.22" />
                <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
              </linearGradient>
            </>
          )}
        </defs>
      )}

      {/* ========================================================
          ÍCONO CORAZÓN BOTÁNICO OFICIAL (5 trazos intactos)
          ======================================================== */}
      <g
        className={
          isAnimating
            ? "pazionart-icon-pulse"
            : heartbeat
            ? "animate-pazionart-heartbeat"
            : undefined
        }
        style={
          isAnimating
            ? {
                animationDuration: "0.48s",
                animationDelay: `${(delay + duration * 0.96).toFixed(3)}s`,
                animationTimingFunction: "cubic-bezier(0.37, 0, 0.63, 1)",
              }
            : heartbeat
            ? {
                transformBox: "view-box",
                transformOrigin: "960px 410px",
              }
            : undefined
        }
      >
        {SYMBOL_PARTS.map((part) => {
          const partFill = part.colorKey === "leaf" ? leafFill : petalFill;
          const partDelay = delay + part.start * duration;
          const partDuration = Math.max(0.24, part.span * duration);
          return (
            <path
              key={part.id}
              fill={partFill}
              d={part.d}
              className={isAnimating ? "pazionart-icon-part" : undefined}
              style={
                isAnimating
                  ? {
                      transformOrigin: part.origin,
                      animationName: part.animationName,
                      animationDuration: `${partDuration.toFixed(3)}s`,
                      animationDelay: `${partDelay.toFixed(3)}s`,
                      animationTimingFunction: part.easing,
                    }
                  : undefined
              }
            />
          );
        })}
      </g>

      {/* ========================================================
          LETTERING OFICIAL PAZIONART (11 trazos 100% intactos)
          ======================================================== */}
      <g transform={`translate(0, ${LETTERING_Y_OFFSET})`}>
        {LETTERING_PATHS.map((item, idx) => (
          <path
            key={idx}
            fill={textFill}
            d={item.d}
            mask={isAnimating ? `url(#${uid}-m-${idx})` : undefined}
          />
        ))}
      </g>

      {/* Destello unificado sobre corazón + lettering al culminar el trazo */}
      {isAnimating && shimmer && (
        <g mask={`url(#${uid}-emblem-shape)`} pointerEvents="none">
          <rect
            x="0"
            y="164"
            width="1920"
            height="864"
            fill={`url(#${uid}-sheen-grad)`}
            className="pazionart-lettering-sheen-band"
            style={{
              animationDuration: "0.9s",
              animationDelay: `${(delay + duration * 0.95).toFixed(3)}s`,
              animationTimingFunction: "cubic-bezier(0.25, 0.1, 0.25, 1)",
            }}
          />
        </g>
      )}
    </svg>
  );
}
