"use client";

import { useEffect, useRef, useState } from "react";
import gsap from "gsap";
import LogoTexto from "./LogoTexto";
import { Bean, Berry, Blossom, Feline, Leaf, Mandala } from "./splashArt";
import { usePreferences } from "@/context/PreferencesContext";
import { SPLASH_SKIP_ATTR } from "@/lib/splash";

export type SplashTheme = "bosque" | "floral" | "fogon";

const THEMES: SplashTheme[] = ["bosque", "floral", "fogon"];

interface SplashMaskProps {
  onClose?: () => void;
  /** Sitio público: se oculta desde el primer pintado si <html> trae SPLASH_SKIP_ATTR (ver globals.css). */
  skippable?: boolean;
  /** Segundos de contemplación al final, antes de disolverse. */
  hold?: number;
}

export default function SplashMask({ onClose, skippable = false, hold = 1.85 }: SplashMaskProps) {
  const { t } = usePreferences();
  // Selección aleatoria entre las 3 variantes en cada recarga/visita
  const [currentTheme, setCurrentTheme] = useState<SplashTheme | null>(null);
  const [isDone, setIsDone] = useState(false);

  const splashRef = useRef<HTMLDivElement>(null);
  const logoWrapperRef = useRef<HTMLDivElement>(null);
  const shineRef = useRef<HTMLDivElement>(null);
  const textRef = useRef<HTMLDivElement>(null);
  const foliageContainerRef = useRef<HTMLDivElement>(null);
  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  // Selección estrictamente secuencial (1 -> 2 -> 3 -> 1...) en cada recarga sin repetirse
  useEffect(() => {
    // Ya vista en esta sesión o «reducir movimiento»: el CSS la oculta desde el primer pintado y el padre la desmonta.
    if (skippable && document.documentElement.hasAttribute(SPLASH_SKIP_ATTR)) {
      onCloseRef.current?.();
      return;
    }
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
    setCurrentTheme(THEMES[nextIndex]);
  }, [skippable]);

  // Ejecución de la coreografía para la variante seleccionada
  useEffect(() => {
    if (!currentTheme || !splashRef.current || !foliageContainerRef.current) return;

    const leaves = foliageContainerRef.current.querySelectorAll(".splash-element");
    const centerX = window.innerWidth / 2;
    const centerY = window.innerHeight / 2;

    const tl = gsap.timeline({
      onComplete: () => {
        if (splashRef.current) {
          gsap.to(splashRef.current, {
            opacity: 0,
            duration: 0.7,
            ease: "power2.inOut",
            onComplete: () => {
              setIsDone(true);
              onCloseRef.current?.();
            },
          });
        } else {
          setIsDone(true);
          onCloseRef.current?.();
        }
      },
    });

    // 1. Estado inicial
    gsap.set(splashRef.current, { opacity: 1 });
    gsap.set(foliageContainerRef.current, { opacity: 1 });
    gsap.set(logoWrapperRef.current, { scale: 0, opacity: 0, rotation: -20 });
    // x/y en 0: GSAP lee el translate inicial del estilo como píxeles y, sin esto, el brillo terminaba a la mitad.
    gsap.set(shineRef.current, { x: 0, y: 0, xPercent: -170, yPercent: -170 });
    gsap.set(textRef.current, { opacity: 0, y: 15 });

    // 2. Colapso / succión centrípeta de todos los elementos (0.35s - 1.15s)
    tl.to(leaves, {
      x: (index, target) => {
        const rect = target.getBoundingClientRect();
        const leafCenterX = rect.left + rect.width / 2;
        return centerX - leafCenterX;
      },
      y: (index, target) => {
        const rect = target.getBoundingClientRect();
        const leafCenterY = rect.top + rect.height / 2;
        return centerY - leafCenterY;
      },
      scale: 0.05,
      rotation: (index) => (index % 2 === 0 ? 150 : -150),
      opacity: 0,
      duration: 0.85,
      stagger: {
        each: 0.03,
        from: "edges",
      },
      ease: "power3.in",
      delay: 0.35,
    })
      // 3. Eclosión elástica del Isotipo de Pazionart (1.15s - 1.75s)
      .to(
        logoWrapperRef.current,
        {
          scale: 1,
          opacity: 1,
          rotation: 0,
          duration: 0.65,
          ease: "back.out(2.2)",
        },
        "-=0.2"
      )
      // 4. Barrido de luz diagonal brillante sobre el medallón (1.65s - 2.25s)
      .to(
        shineRef.current,
        {
          xPercent: 170,
          yPercent: 170,
          duration: 0.65,
          ease: "power2.inOut",
        },
        "-=0.1"
      )
      // 5. Revelado caligráfico de la tipografía de marca abajo (1.65s - 3.0s)
      .to(
        textRef.current,
        {
          opacity: 1,
          y: 0,
          duration: 0.4,
          ease: "power2.out",
        },
        "-=0.45"
      )
      // 6. Contemplación tras terminar la escritura caligráfica antes de disolver hacia la web
      .to({}, { duration: hold });

    return () => {
      tl.kill();
    };
  }, [currentTheme, hold]);

  if (isDone) return null;

  const activeTheme = currentTheme || "bosque";

  return (
    <div
      ref={splashRef}
      className={`${skippable ? "pz-splash-skippable " : ""}fixed inset-0 z-[1000] flex items-center justify-center overflow-hidden select-none pointer-events-none ${
        activeTheme === "bosque"
          ? "bg-[#151D14]"
          : activeTheme === "floral"
          ? "bg-[#E6E1D7]"
          : "bg-[#291D19]"
      }`}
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
        {/* Medallón Circular con Rebote Elástico */}
        <div
          ref={logoWrapperRef}
          className={`opacity-0 relative w-36 h-36 sm:w-44 sm:h-44 md:w-52 md:h-52 rounded-full border-2 flex items-center justify-center shadow-[0_20px_50px_rgba(0,0,0,0.8)] overflow-hidden p-6 ${
            activeTheme === "bosque"
              ? "bg-[#1E2E1D] border-[#8D996E]/40"
              : activeTheme === "floral"
              ? "bg-[#212B20] border-[#A45D41]/40"
              : "bg-[#1C1310] border-[#C2825D]/40"
          }`}
          style={{ willChange: "transform, opacity", transform: "scale(0) rotate(-20deg)" }}
        >
          {/* Resplandor ambiental de fondo */}
          <div
            className={`absolute inset-0 rounded-full bg-radial to-transparent pointer-events-none ${
              activeTheme === "bosque"
                ? "from-[#8D996E]/25"
                : activeTheme === "floral"
                ? "from-[#A45D41]/25"
                : "from-[#C2825D]/25"
            }`}
          />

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

        {/* ========================================================
            REVELADO DE MARCA: LOGO TEXTO + LEMA
            ======================================================== */}
        <div ref={textRef} className="opacity-0 flex flex-col items-center mt-5 text-center">
          <div className="h-11 sm:h-13 md:h-15 flex items-center drop-shadow-md">
            <LogoTexto
              className="h-full w-auto"
              fill={activeTheme === "floral" ? "#212B20" : "#F5F2ED"}
              animated={Boolean(currentTheme)}
              delay={1.55}
              duration={1.45}
              shimmer
            />
          </div>

          <span
            className={`text-[13px] sm:text-[15px] md:text-[17px] font-mono tracking-[0.2em] sm:tracking-[0.3em] whitespace-nowrap uppercase mt-3 ${
              activeTheme === "floral"
                ? "text-[#A45D41]"
                : activeTheme === "fogon"
                ? "text-[#C2825D]"
                : "text-[#8D996E]"
            }`}
          >
            {t.common.splashMotto}
          </span>
        </div>
      </div>
    </div>
  );
}
