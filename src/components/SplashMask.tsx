"use client";

import { useEffect, useRef, useState } from "react";
import gsap from "gsap";
import LogoTexto from "./LogoTexto";
import { Bean, Berry, Blossom, Feline, Leaf, Mandala } from "./splashArt";
import { usePreferences } from "@/context/PreferencesContext";

export type SplashTheme = "bosque" | "floral" | "fogon";

const THEMES: SplashTheme[] = ["bosque", "floral", "fogon"];

interface SplashMaskProps {
  onClose?: () => void;
}

export default function SplashMask({ onClose }: SplashMaskProps) {
  const { t } = usePreferences();
  // Selección aleatoria entre las 3 variantes en cada recarga/visita
  const [currentTheme, setCurrentTheme] = useState<SplashTheme | null>(null);
  const [isDone, setIsDone] = useState(false);

  const splashRef = useRef<HTMLDivElement>(null);
  const logoWrapperRef = useRef<HTMLDivElement>(null);
  const shineRef = useRef<HTMLDivElement>(null);
  const textRef = useRef<HTMLDivElement>(null);
  const rosetteRef = useRef<SVGSVGElement>(null);
  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  // Selección estrictamente secuencial (1 -> 2 -> 3 -> 1...) en cada recarga sin repetirse
  useEffect(() => {
    const STORAGE_KEY = "pazionart_splash_seq_index";
    let nextIndex = 0;
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      if (stored !== null && !isNaN(Number(stored))) {
        nextIndex = (parseInt(stored, 10) + 1) % THEMES.length;
      } else {
        nextIndex = 0;
      }
      localStorage.setItem(STORAGE_KEY, nextIndex.toString());
    } catch {
      nextIndex = 0;
    }
    // eslint-disable-next-line react-hooks/set-state-in-effect -- el tema se elige en el navegador (localStorage), después de hidratar
    setCurrentTheme(THEMES[nextIndex]);
  }, []);

  // Ejecución de la coreografía para la variante seleccionada
  useEffect(() => {
    if (!currentTheme || !splashRef.current || !rosetteRef.current) return;

    const rosette = rosetteRef.current;
    const strokes = rosette.querySelectorAll(".pz-stroke");
    const rings = rosette.querySelectorAll(".pz-ring");
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const finish = () => {
      if (!splashRef.current) {
        setIsDone(true);
        onCloseRef.current?.();
        return;
      }
      gsap.to(rosette, { scale: 1.08, duration: 0.7, ease: "power2.in" });
      gsap.to(splashRef.current, {
        opacity: 0,
        duration: 0.7,
        ease: "power2.inOut",
        onComplete: () => {
          setIsDone(true);
          onCloseRef.current?.();
        },
      });
    };

    gsap.set(splashRef.current, { opacity: 1 });
    gsap.set(rosette, { xPercent: -50, yPercent: -50, opacity: 1 });
    // x/y en 0: GSAP lee el translate inicial del estilo como píxeles y, sin esto, el brillo terminaba a la mitad.
    gsap.set(shineRef.current, { x: 0, y: 0, xPercent: -170, yPercent: -170 });

    // Sin animaciones (preferencia del sistema): todo quieto un momento y se va.
    if (reduce) {
      gsap.set(strokes, { strokeDashoffset: 0 });
      gsap.set(rings, { opacity: (i: number, el: Element) => Number(el.getAttribute("data-o")) || 0.1, scale: 1 });
      gsap.set(logoWrapperRef.current, { scale: 1, opacity: 1, rotation: 0 });
      gsap.set(textRef.current, { opacity: 1, y: 0 });
      const id = window.setTimeout(finish, 1400);
      return () => window.clearTimeout(id);
    }

    gsap.set(rosette, { rotation: -28, scale: 0.86 });
    gsap.set(strokes, { strokeDasharray: 1, strokeDashoffset: 1 });
    gsap.set(rings, { opacity: 0, scale: 0.7, transformOrigin: "50% 50%" });
    gsap.set(logoWrapperRef.current, { scale: 0.6, opacity: 0, rotation: -8 });
    gsap.set(textRef.current, { opacity: 0, y: 12 });

    const tl = gsap.timeline({ onComplete: finish });

    // 1. Las líneas (hojas o pétalos del isotipo) se dibujan alrededor del centro mientras el conjunto gira hasta su lugar.
    tl.to(rosette, { rotation: 0, scale: 1, duration: 1.7, ease: "power3.out" }, 0)
      .to(strokes, { strokeDashoffset: 0, duration: 1.15, ease: "power2.out", stagger: { each: 0.03, from: "start" } }, 0.05)
      .to(rings, { opacity: (i: number, el: Element) => Number(el.getAttribute("data-o")) || 0.1, scale: 1, duration: 1.3, ease: "power2.out", stagger: 0.14 }, 0.15)
      // 2. Aparece el medallón con el isotipo.
      .to(logoWrapperRef.current, { scale: 1, opacity: 1, rotation: 0, duration: 0.75, ease: "back.out(1.7)" }, 0.55)
      // 3. Barrido de luz sobre el medallón.
      .to(shineRef.current, { xPercent: 170, yPercent: 170, duration: 0.65, ease: "power2.inOut" }, 1.15)
      // 4. Logo en letra y lema.
      .to(textRef.current, { opacity: 1, y: 0, duration: 0.45, ease: "power2.out" }, 1.2)
      // 5. Giro muy lento mientras se lee, y a la web.
      .to(rosette, { rotation: 9, duration: 2.4, ease: "none" }, 1.7);

    return () => {
      tl.kill();
    };
  }, [currentTheme]);

  if (isDone) return null;

  const activeTheme = currentTheme || "bosque";
  const look = LOOKS[activeTheme];

  return (
    <div
      ref={splashRef}
      className="fixed inset-0 z-[1000] flex items-center justify-center overflow-hidden select-none pointer-events-none"
      style={{ backgroundColor: look.bg }}
    >
      {/* ========================================================
          ELEMENTOS ILUSTRADOS SEGÚN LA VARIANTE
          ======================================================== */}
      <div ref={foliageContainerRef} className="absolute inset-0 pointer-events-none opacity-0">
        {/* ========================================================
            VARIANTE 1: VERDE SELVA / BOSQUE ANDINO (CHALETS)
            ======================================================== */}
        {activeTheme === "bosque" && (
          <>
            {/* Hojas grandes en esquinas */}
            <svg className="splash-element absolute -top-8 -left-8 w-48 h-48 sm:w-64 sm:h-64" viewBox="0 0 100 100">
              <Leaf x={2} y={2} angle={68} L={82} W={14} bend={-0.2} fill="#263725" shade="#8D996E" shadeOpacity={0.22} vein="#8D996E" veinOpacity={0.35} />
              <Leaf x={2} y={2} angle={36} L={104} W={24} bend={0.15} fill="#263725" shade="#8D996E" shadeOpacity={0.3} vein="#8D996E" veinOpacity={0.45} />
            </svg>

            <svg className="splash-element absolute top-12 left-4 w-32 h-32" viewBox="0 0 100 100">
              <Leaf x={20} y={8} angle={62} L={88} W={19} bend={-0.25} fill="#354D34" shade="#8D996E" shadeOpacity={0.16} vein="#8D996E" veinOpacity={0.35} />
            </svg>

            <svg className="splash-element absolute top-28 left-28 w-4 h-4" viewBox="0 0 100 100"><Berry fill="#A45D41" /></svg>
            <svg className="splash-element absolute top-36 left-20 w-3 h-3" viewBox="0 0 100 100"><Berry fill="#8D996E" /></svg>

            <svg className="splash-element absolute -top-10 -right-10 w-52 h-52 sm:w-72 sm:h-72" viewBox="0 0 100 100">
              <Leaf x={98} y={2} angle={112} L={82} W={14} bend={0.2} fill="#1E2E1D" shade="#8D996E" shadeOpacity={0.22} vein="#8D996E" veinOpacity={0.35} />
              <Leaf x={98} y={2} angle={144} L={104} W={24} bend={-0.15} fill="#1E2E1D" shade="#8D996E" shadeOpacity={0.3} vein="#8D996E" veinOpacity={0.45} />
            </svg>

            <svg className="splash-element absolute top-16 right-6 w-36 h-36" viewBox="0 0 100 100">
              <Leaf x={80} y={8} angle={118} L={90} W={19} bend={0.25} fill="#2D432C" shade="#8D996E" shadeOpacity={0.16} vein="#8D996E" veinOpacity={0.35} />
            </svg>

            <svg className="splash-element absolute top-32 right-32 w-3.5 h-3.5" viewBox="0 0 100 100"><Berry fill="#A45D41" /></svg>

            <svg className="splash-element absolute -bottom-10 -left-10 w-56 h-56 sm:w-80 sm:h-80" viewBox="0 0 100 100">
              <Leaf x={2} y={98} angle={-68} L={82} W={14} bend={0.2} fill="#1F301E" shade="#8D996E" shadeOpacity={0.28} vein="#8D996E" veinOpacity={0.35} />
              <Leaf x={2} y={98} angle={-36} L={104} W={24} bend={-0.15} fill="#1F301E" shade="#8D996E" shadeOpacity={0.4} vein="#8D996E" veinOpacity={0.45} />
            </svg>

            <svg className="splash-element absolute bottom-20 left-16 w-36 h-36" viewBox="0 0 100 100">
              <Leaf x={8} y={82} angle={-30} L={92} W={19} bend={0.25} fill="#354D34" shade="#8D996E" shadeOpacity={0.16} vein="#8D996E" veinOpacity={0.35} />
            </svg>

            <svg className="splash-element absolute bottom-36 left-36 w-4 h-4" viewBox="0 0 100 100"><Berry fill="#A45D41" /></svg>

            <svg className="splash-element absolute -bottom-12 -right-12 w-60 h-60 sm:w-84 sm:h-84" viewBox="0 0 100 100">
              <Leaf x={98} y={98} angle={-112} L={82} W={14} bend={-0.2} fill="#263725" shade="#8D996E" shadeOpacity={0.22} vein="#8D996E" veinOpacity={0.35} />
              <Leaf x={98} y={98} angle={-144} L={104} W={24} bend={0.15} fill="#263725" shade="#8D996E" shadeOpacity={0.3} vein="#8D996E" veinOpacity={0.45} />
            </svg>

            <svg className="splash-element absolute bottom-44 right-28 w-4 h-4" viewBox="0 0 100 100"><Berry fill="#A45D41" /></svg>

            {/* Hojas y brotes flotantes */}
            <svg className="splash-element absolute top-[30%] left-[25%] w-6 h-6 rotate-45" viewBox="0 0 100 100" opacity={0.7}>
              <Leaf x={8} y={92} angle={-45} L={119} W={30} fill="#8D996E" vein="#151D14" veinOpacity={0.35} veinWidth={2.5} veins={0} stem={false} />
            </svg>
            <svg className="splash-element absolute top-[28%] right-[28%] w-5 h-5 -rotate-12" viewBox="0 0 100 100">
              <Leaf x={8} y={8} angle={45} L={119} W={30} fill="#354D34" vein="#8D996E" veinOpacity={0.4} veinWidth={2.5} veins={0} stem={false} />
            </svg>
            <svg className="splash-element absolute bottom-[32%] left-[30%] w-5 h-5 rotate-12" viewBox="0 0 100 100">
              <Leaf x={8} y={92} angle={-45} L={119} W={30} fill="#273826" vein="#8D996E" veinOpacity={0.4} veinWidth={2.5} veins={0} stem={false} />
            </svg>
            <svg className="splash-element absolute bottom-[30%] right-[25%] w-6 h-6 -rotate-45" viewBox="0 0 100 100" opacity={0.8}>
              <Leaf x={8} y={8} angle={45} L={119} W={30} fill="#8D996E" vein="#151D14" veinOpacity={0.35} veinWidth={2.5} veins={0} stem={false} />
            </svg>
          </>
        )}

        {/* ========================================================
            VARIANTE 2: BEIGE / FLORAL / MANDALAS ARTESANALES (LUZ)
            ======================================================== */}
        {activeTheme === "floral" && (
          <>
            {/* Mandalas florales artesanales en las esquinas */}
            <svg className="splash-element absolute top-6 -left-8 w-44 h-44 sm:w-60 sm:h-60" viewBox="0 0 100 100">
              <Mandala
                petals={[
                  { n: 12, r0: 16, r1: 47, w: 10, fill: "#A45D41", round: true },
                  { n: 12, r0: 12, r1: 33, w: 7, fill: "#F5F2ED", offset: 15 },
                  { n: 8, r0: 7, r1: 22, w: 6, fill: "#8D996E" },
                ]}
                dots={[{ n: 12, r: 42, size: 1.6, fill: "#C9A86A", offset: 15 }]}
                center={{ r: 7, fill: "#C9A86A", dot: "#A45D41" }}
              />
            </svg>

            <svg className="splash-element absolute -top-8 -right-8 w-52 h-52 sm:w-68 sm:h-68" viewBox="0 0 100 100">
              <Mandala
                petals={[
                  { n: 10, r0: 20, r1: 48, w: 11, fill: "#8D996E" },
                  { n: 10, r0: 14, r1: 36, w: 9, fill: "#A45D41", round: true, offset: 18 },
                  { n: 8, r0: 8, r1: 22, w: 6, fill: "#F5F2ED", round: true },
                ]}
                center={{ r: 8, fill: "#212B20", dot: "#C9A86A" }}
              />
            </svg>

            <svg className="splash-element absolute -bottom-10 -left-10 w-56 h-56 sm:w-72 sm:h-72" viewBox="0 0 100 100">
              <Mandala
                petals={[
                  { n: 16, r0: 22, r1: 49, w: 8, fill: "#A45D41" },
                  { n: 8, r0: 12, r1: 37, w: 12, fill: "#C9A86A", round: true, offset: 11.25 },
                  { n: 8, r0: 6, r1: 22, w: 7, fill: "#8D996E", round: true },
                ]}
                dots={[{ n: 16, r: 45, size: 1.3, fill: "#F5F2ED", offset: 11.25 }]}
                center={{ r: 7, fill: "#F5F2ED", dot: "#A45D41" }}
              />
            </svg>

            <svg className="splash-element absolute -bottom-8 -right-8 w-48 h-48 sm:w-64 sm:h-64" viewBox="0 0 100 100">
              <Mandala
                petals={[
                  { n: 14, r0: 18, r1: 46, w: 9, fill: "#C9A86A", round: true },
                  { n: 7, r0: 9, r1: 30, w: 10, fill: "#8D996E", offset: 25.7 },
                ]}
                dots={[{ n: 7, r: 20, size: 1.6, fill: "#F5F2ED" }]}
                center={{ r: 9, fill: "#A45D41", dot: "#C9A86A" }}
              />
            </svg>

            {/* Mandalas flotantes intermedias */}
            <div className="splash-element absolute top-[25%] left-[28%] w-14 h-14 rounded-full border-4 border-[#A45D41] bg-[#F5F2ED] flex items-center justify-center shadow-lg">
              <svg className="w-10 h-10" viewBox="0 0 100 100">
                <Mandala petals={[{ n: 8, r0: 8, r1: 46, w: 13, fill: "#8D996E", round: true }]} center={{ r: 11, fill: "#A45D41", dot: "#C9A86A" }} />
              </svg>
            </div>

            <div className="splash-element absolute bottom-[28%] right-[26%] w-16 h-16 rounded-full border-4 border-[#8D996E] bg-[#F5F2ED] flex items-center justify-center shadow-lg">
              <svg className="w-12 h-12" viewBox="0 0 100 100">
                <Mandala petals={[{ n: 8, r0: 8, r1: 46, w: 13, fill: "#A45D41", round: true }]} center={{ r: 11, fill: "#8D996E", dot: "#F5F2ED" }} />
              </svg>
            </div>

            <svg className="splash-element absolute top-[40%] right-[20%] w-8 h-8" viewBox="0 0 100 100"><Blossom fill="#A45D41" center="#C9A86A" /></svg>
            <svg className="splash-element absolute bottom-[40%] left-[22%] w-10 h-10" viewBox="0 0 100 100"><Blossom fill="#8D996E" center="#C9A86A" /></svg>
          </>
        )}

        {/* ========================================================
            VARIANTE 3: MARRÓN CACAO / FOGÓN & FAUNA (TIERRA & FUEGO)
            ======================================================== */}
        {activeTheme === "fogon" && (
          <>
            {/* Felino andino con rayos de sol */}
            <svg className="splash-element absolute top-16 left-6 w-36 h-36 sm:w-52 sm:h-52" viewBox="0 0 100 100">
              <Feline face="#E6DFD5" dark="#291D19" nose="#A45D41" eye="#C2825D" />
            </svg>

            {/* Hojas de roble y café, tono marfil y ocre */}
            <svg className="splash-element absolute -top-8 -right-8 w-48 h-48 sm:w-68 sm:h-68" viewBox="0 0 100 100">
              <Leaf x={98} y={2} angle={136} L={110} W={24} lobes={4} lobeAmp={0.4} fill="#E2DACB" vein="#291D19" veinOpacity={0.3} />
            </svg>

            <svg className="splash-element absolute -bottom-10 -left-10 w-56 h-56 sm:w-80 sm:h-80" viewBox="0 0 100 100">
              <Leaf x={2} y={98} angle={-44} L={108} W={26} bend={0.12} fill="#D8CCA9" shade="#FFFFFF" shadeOpacity={0.12} vein="#291D19" veinOpacity={0.25} veins={7} />
            </svg>

            <svg className="splash-element absolute -bottom-10 -right-10 w-52 h-52 sm:w-76 sm:h-76" viewBox="0 0 100 100">
              <Leaf x={98} y={98} angle={-136} L={110} W={24} lobes={4} lobeAmp={0.4} fill="#8B6748" shade="#000000" shadeOpacity={0.12} vein="#291D19" veinOpacity={0.35} />
            </svg>

            {/* Hojas secas y semillas de fogón flotantes */}
            <svg className="splash-element absolute top-[32%] left-[28%] w-8 h-8 rotate-45" viewBox="0 0 100 100">
              <Leaf x={8} y={92} angle={-45} L={119} W={30} fill="#E2DACB" vein="#291D19" veinOpacity={0.35} veinWidth={2.5} veins={0} stem={false} />
            </svg>
            <svg className="splash-element absolute bottom-[30%] right-[25%] w-7 h-7 -rotate-45" viewBox="0 0 100 100">
              <Leaf x={8} y={8} angle={45} L={119} W={30} fill="#D8CCA9" vein="#291D19" veinOpacity={0.35} veinWidth={2.5} veins={0} stem={false} />
            </svg>
            <svg className="splash-element absolute top-[28%] right-[26%] w-4 h-4" viewBox="0 0 100 100"><Bean fill="#C2825D" /></svg>
            <svg className="splash-element absolute bottom-[34%] left-[24%] w-5 h-5" viewBox="0 0 100 100"><Berry fill="#A45D41" /></svg>
          </>
        )}
      </div>

      {/* ========================================================
          ISOTIPO CENTRAL CIRCULAR + BARRIDO DE LUZ (REBOTING POP)
          ======================================================== */}
      <div className="relative z-20 flex flex-col items-center">
        <div className="relative">
          {/* Resplandor detrás del medallón */}
          <div
            className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[560px] h-[560px] md:w-[760px] md:h-[760px] rounded-full pointer-events-none"
            style={{ background: `radial-gradient(circle, ${look.line}2e 0%, transparent 62%)` }}
          />
          {/* Ornamento: las hojas o pétalos del isotipo repetidos en círculo, en línea fina */}
          <svg
            ref={rosetteRef}
            viewBox="-1100 -1100 2200 2200"
            aria-hidden
            className="absolute left-1/2 top-1/2 w-[820px] h-[820px] sm:w-[960px] sm:h-[960px] md:w-[1150px] md:h-[1150px] pointer-events-none"
            style={{ opacity: 0, willChange: "transform" }}
          >
            {RINGS.map(([r, o]) => (
              <circle key={r} className="pz-ring" data-o={o} r={r} fill="none" stroke={look.line} strokeWidth={1.5} opacity={0} />
            ))}
            {look.layers.map((layer, li) => (
              <g key={li} transform={`scale(${layer.scale})`} fill="none" stroke={li === 0 ? look.line : look.accent} strokeWidth={layer.width} opacity={layer.opacity}>
                {Array.from({ length: layer.count }, (_, i) => (
                  <path
                    key={i}
                    className="pz-stroke"
                    d={SHAPES[layer.shape]}
                    pathLength={1}
                    transform={`rotate(${(i * 360) / layer.count + (layer.offset || 0)}) translate(${-ORIGINS[layer.shape][0]} ${-ORIGINS[layer.shape][1]})`}
                  />
                ))}
              </g>
            ))}
          </svg>

          {/* Medallón con el isotipo */}
          <div
            ref={logoWrapperRef}
            className="opacity-0 relative w-36 h-36 sm:w-44 sm:h-44 md:w-52 md:h-52 rounded-full border-2 flex items-center justify-center shadow-[0_20px_50px_rgba(0,0,0,0.6)] overflow-hidden p-6"
            style={{ willChange: "transform, opacity", transform: "scale(0.6)", backgroundColor: look.medallion, borderColor: `${look.line}66` }}
          >
            <div className="absolute inset-0 rounded-full pointer-events-none" style={{ background: `radial-gradient(circle, ${look.line}40 0%, transparent 70%)` }} />

          {/* Símbolo Vectorial Oficial de Pazionart */}
          <div className="relative w-full h-full">
            <svg
              viewBox="0 0 1080 1080"
              className="w-full h-full drop-shadow-[0_4px_10px_rgba(0,0,0,0.5)]"
            >
              <path
                fill="#8D996E"
                d="M1044.3,816c-23-46.4-72.8-91.4-114.6-121.1C882,661,824.5,639,766.1,640.5c-75,1.9-144.4,41.9-200,92.2
                c35.9,30.4,85.7,38.5,132.8,37.6s93.8-9.6,140.8-8C913.7,764.8,974.5,798.5,1044.3,816z"
              />
              <path
                fill="#8D996E"
                d="M35.7,816c23-46.4,72.8-91.4,114.6-121.1C198,661,255.5,639,313.9,640.5c75,1.9,144.4,41.9,200,92.2
                c-35.9,30.4-85.7,38.5-132.8,37.6s-93.8-9.6-140.8-8C166.3,764.8,105.5,798.5,35.7,816z"
              />
              <path
                fill="#F5F2ED"
                d="M540,309.1c41.5-63.2,104-41.5,104-41.5c120.3,52.4,36.9,178.8,36.9,178.8C643,513.3,547.2,728.2,547.2,728.2
                l-7.2,16.3l-7.2-16.3c0,0-95.7-214.9-133.7-281.8c0,0-83.4-126.4,36.9-178.8C436,267.6,498.5,245.9,540,309.1"
              />
              <path
                fill="#A45D41"
                d="M639.9,622.6c0.6-1.3,40.8-3.2,45.5-4.2c15.8-3.3,31.2-8.5,45.8-15.2c30-13.9,57-34.8,77.5-60.8
                c24.4-31,43.1-66.3,56-103.6c6.3-18.2,11.2-36.9,14.8-55.8c2.4-12.5,11.1-40.4,2.9-51.8c-8.7-12-32.6-6.2-43.7-0.7
                c-12.2,5.9-22.3,15.3-31.9,24.9C732.7,430.5,685.6,527.5,639.9,622.6z"
              />
              <path
                fill="#A45D41"
                d="M440,622.6c-0.6-1.3-40.8-3.2-45.5-4.2c-15.8-3.3-31.2-8.5-45.8-15.2c-30-13.9-57-34.8-77.5-60.8
                c-24.4-31-43.1-66.3-56-103.6c-6.3-18.2-11.2-36.9-14.8-55.8c-2.4-12.5-11.1-40.4-2.9-51.8c8.7-12,32.6-6.2,43.7-0.7
                c12.2,5.9,22.3,15.3,31.9,24.9C347.2,430.5,394.3,527.5,440,622.6z"
              />
            </svg>
          </div>

          {/* Cinta de Barrido de Luz Diagonal (Light Sweep) */}
          <div
            ref={shineRef}
            className="absolute inset-0 pointer-events-none"
            style={{
              background:
                "linear-gradient(115deg, transparent 25%, rgba(255, 255, 255, 0.45) 50%, rgba(255, 255, 255, 0.8) 53%, transparent 75%)",
              willChange: "transform",
              transform: "translate(-170%, -170%)",
            }}
          />
          </div>
        </div>

        {/* Logo en letra y lema, con un halo del color del fondo para que las líneas no crucen el texto */}
        <div ref={textRef} className="opacity-0 relative flex flex-col items-center mt-5 px-10 py-1.5 text-center">
          <div className="absolute -inset-x-8 -inset-y-5 pointer-events-none" style={{ background: `radial-gradient(ellipse at center, ${look.bg} 38%, ${look.bg}00 72%)` }} />
          <div className="relative h-7 sm:h-8 md:h-9 flex items-center drop-shadow-md">
            <LogoTexto className="h-full w-auto" fill={look.word} animated={Boolean(currentTheme)} delay={1.3} duration={1.4} shimmer />
          </div>
          <span className="relative text-[9px] sm:text-[10px] md:text-[11px] font-mono tracking-[0.35em] uppercase mt-2" style={{ color: look.line }}>
            {t.common.splashMotto}
          </span>
        </div>
      </div>
    </div>
  );
}

// Formas del isotipo de Pazionart (viewBox 0 0 1080 1080) y el punto que va al centro del ornamento.
const SHAPES = {
  leaf: "M1044.3,816c-23-46.4-72.8-91.4-114.6-121.1C882,661,824.5,639,766.1,640.5c-75,1.9-144.4,41.9-200,92.2c35.9,30.4,85.7,38.5,132.8,37.6s93.8-9.6,140.8-8C913.7,764.8,974.5,798.5,1044.3,816z",
  petal:
    "M639.9,622.6c0.6-1.3,40.8-3.2,45.5-4.2c15.8-3.3,31.2-8.5,45.8-15.2c30-13.9,57-34.8,77.5-60.8c24.4-31,43.1-66.3,56-103.6c6.3-18.2,11.2-36.9,14.8-55.8c2.4-12.5,11.1-40.4,2.9-51.8c-8.7-12-32.6-6.2-43.7-0.7c-12.2,5.9-22.3,15.3-31.9,24.9C732.7,430.5,685.6,527.5,639.9,622.6z",
} as const;
const ORIGINS: Record<keyof typeof SHAPES, [number, number]> = { leaf: [560, 740], petal: [540, 700] };
const RINGS: Array<[number, number]> = [
  [560, 0.16],
  [780, 0.09],
  [1000, 0.05],
];

interface Layer {
  shape: keyof typeof SHAPES;
  count: number;
  scale: number;
  opacity: number;
  width: number;
  offset?: number;
}
interface Look {
  bg: string;
  line: string;
  accent: string;
  medallion: string;
  word: string;
  layers: [Layer, Layer];
}

// Bosque: hojas en remolino · Floral: flor de 12 pétalos · Fogón: sol de 16 pétalos.
const LOOKS: Record<SplashTheme, Look> = {
  bosque: {
    bg: "#151D14",
    line: "#8D996E",
    accent: "#A45D41",
    medallion: "#1E2E1D",
    word: "#F5F2ED",
    layers: [
      { shape: "leaf", count: 10, scale: 1, opacity: 0.34, width: 2.2 },
      { shape: "leaf", count: 10, scale: 0.62, opacity: 0.18, width: 2 },
    ],
  },
  floral: {
    bg: "#E6E1D7",
    line: "#A45D41",
    accent: "#8D996E",
    medallion: "#212B20",
    word: "#212B20",
    layers: [
      { shape: "petal", count: 12, scale: 1, opacity: 0.38, width: 2.2 },
      { shape: "petal", count: 12, scale: 0.6, opacity: 0.22, width: 2 },
    ],
  },
  fogon: {
    bg: "#291D19",
    line: "#C2825D",
    accent: "#8D996E",
    medallion: "#1C1310",
    word: "#F5F2ED",
    layers: [
      { shape: "petal", count: 16, scale: 1, opacity: 0.34, width: 2 },
      { shape: "petal", count: 16, scale: 0.62, opacity: 0.2, width: 2, offset: 11.25 },
    ],
  },
};
