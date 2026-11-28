"use client";

import { useState, useEffect, useRef } from "react";
import Image from "next/image";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { Heart, Leaf, Sparkles } from "lucide-react";
import { startSafeViewTransition } from "@/lib/viewTransition";
import { usePreferences } from "@/context/PreferencesContext";

if (typeof window !== "undefined") {
  gsap.registerPlugin(ScrollTrigger);
}

interface ValuesAccordionProps {
  activeWorld?: "chalets" | "restaurante";
}

export default function ValuesAccordion({ activeWorld = "chalets" }: ValuesAccordionProps) {
  const [activeIdx, setActiveIdx] = useState(0);
  const { lang, t } = usePreferences();
  const isEn = lang === "en";
  const isCoffee = activeWorld === "restaurante";
  const containerRef = useRef<HTMLDivElement>(null);

  const handleSelectValue = (idx: number) => {
    if (activeIdx === idx) return;
    startSafeViewTransition(() => {
      setActiveIdx(idx);
    });
  };

  useEffect(() => {
    if (!containerRef.current) return;

    const ctx = gsap.context(() => {
      const tl = gsap.timeline({
        scrollTrigger: {
          trigger: containerRef.current,
          start: "top 75%",
          toggleActions: "play none none none",
        },
        defaults: { ease: "power3.out" },
      });

      tl.fromTo(
        ".values-header",
        { opacity: 0, y: 30 },
        { opacity: 1, y: 0, duration: 0.8 }
      ).fromTo(
        ".values-card",
        { opacity: 0, y: 45 },
        { opacity: 1, y: 0, duration: 0.7, stagger: 0.1 },
        "-=0.4"
      );
    }, containerRef);

    return () => ctx.revert();
  }, [activeWorld]);

  const values = isCoffee
    ? [
        {
          num: "01",
          title: isEn ? "Love" : "Amor",
          tag: isEn ? "Hospitality & Good Dining" : "Hospitalidad & Buena Mesa",
          desc: isEn
            ? "We cook from the heart, with warmth and devotion. Every dish of our traditional Colombian kitchen is lovingly prepared to share cherished moments with those you love most."
            : "Cocinamos desde el corazón, con calidez y dedicación. Cada plato de nuestra cocina tradicional colombiana se prepara con esmero para compartir momentos entrañables con los que uno más quiere.",
          icon: Heart,
          image: "/images/chalets/susurros-minibar-vinos.jpg",
          color: "#C85A32",
        },
        {
          num: "02",
          title: isEn ? "Nature" : "Naturaleza",
          tag: isEn ? "Countryside Setting & Pure Air" : "Entorno Campestre & Aire Puro",
          desc: isEn
            ? "A haven of peace immersed in Andean greenery. Step away from city routines and savor unhurried dining in an open, serene setting in harmony with the natural landscape."
            : "Un remanso de paz inmerso en la vegetación andina. Desconecta de la rutina citadina y disfruta de la buena mesa en un ambiente abierto, sereno y en total armonía con el paisaje natural.",
          icon: Leaf,
          image: "/images/gallery/aroma-jardin.jpg",
          color: "#7A9652",
        },
        {
          num: "03",
          title: isEn ? "Art" : "Arte",
          tag: isEn ? "Identity, Flavor & Atmosphere" : "Identidad, Sabor & Atmósfera",
          desc: isEn
            ? "We care for every aesthetic and sensory detail: live acoustic music, the warmth of wood fire, welcoming presentation, and authentic Colombian recipes crafted with true identity."
            : "Cuidamos cada detalle estético y sensorial: la música en directo, la calidez de la leña, la presentación acogedora y la autenticidad de recetas colombianas preparadas con verdadera identidad.",
          icon: Sparkles,
          image: "/images/gallery/bruma-cocina-comedor.jpg",
          color: "#B8684A",
        },
      ]
    : [
        {
          num: "01",
          title: isEn ? "Love" : "Amor",
          tag: isEn ? "Warmth & Intimate Rest" : "Calidez & Descanso Íntimo",
          desc: isEn
            ? "We serve with genuine care and vocation. Cabins conceived for deep rest, romance, and complete disconnection alongside the people you cherish most."
            : "Servimos con vocación y atención genuina. Cabañas concebidas para el descanso profundo, el romance y la desconexión total junto a las personas que más valoras.",
          icon: Heart,
          image: "/images/gallery/susurros-suite.jpg",
          color: "#C86446",
        },
        {
          num: "02",
          title: isEn ? "Nature" : "Naturaleza",
          tag: isEn ? "Andean Sanctuary & Forest" : "Santuario Andino & Bosque",
          desc: isEn
            ? "Refuges respectfully integrated into nature. Wake up to birdsong, breathe crisp mountain air, and contemplate the landscape from your terrace or private jacuzzi."
            : "Refugios integrados respetuosamente en la naturaleza. Despierta con el canto de las aves, respira aire limpio y contempla el paisaje desde tu terraza o jacuzzi privado.",
          icon: Leaf,
          image: "/images/gallery/aroma-ventanal-jardin.jpg",
          color: "#7D9B65",
        },
        {
          num: "03",
          title: isEn ? "Art" : "Arte",
          tag: isEn ? "Organic Architecture & Detail" : "Arquitectura Orgánica & Detalle",
          desc: isEn
            ? "Cabins featuring natural wood architecture, expansive picture windows, cozy lofts, and thoughtful finishes that turn every stay into a singular experience."
            : "Cabañas con diseño arquitectónico en madera natural, amplios ventanales, altillos acogedores y acabados cuidados que convierten cada estancia en una vivencia única.",
          icon: Sparkles,
          image: "/images/gallery/aroma-altillo-edison.jpg",
          color: "#D19A4B",
        },
      ];

  return (
    <div ref={containerRef} className="w-full max-w-[1400px] mx-auto h-full flex flex-col justify-center py-8 md:py-12 my-auto">
      {/* Editorial Header */}
      <div className="values-header mb-8">
        <div className="flex items-center gap-2 mb-2.5">
          <Sparkles className={`w-4 h-4 ${isCoffee ? "text-[#A45D41]" : "text-[#8D996E]"}`} />
          <span className={`text-xs sm:text-sm font-mono tracking-widest uppercase font-semibold ${
            isCoffee ? "text-[#D48B6A]" : "text-[#8D996E]"
          }`}>
            {t.values.badge}
          </span>
        </div>
        <h2 className="text-2xl sm:text-3xl md:text-5xl font-light text-[#F5F2ED] tracking-wide font-sans mb-3">
          {isCoffee ? (
            <>
              {t.values.headingRestPre}{" "}
              <span className="italic font-normal text-[#A45D41]">{t.values.headingRestHighlight}</span>
            </>
          ) : (
            <>
              {t.values.headingChaletsPre}{" "}
              <span className="italic font-normal text-[#8D996E]">{t.values.headingChaletsHighlight}</span>
            </>
          )}
        </h2>
        <p className="text-sm sm:text-base md:text-lg text-[#F5F2ED]/85 font-light max-w-2xl leading-relaxed">
          {t.values.subtitle}
        </p>
      </div>

      {/* Horizontal Interactive Accordion con los 3 Pilares Reales */}
      <div className="w-full min-h-[540px] sm:min-h-[520px] h-auto md:h-[70vh] max-h-none md:max-h-[720px] flex flex-col md:flex-row gap-3.5 md:gap-4 rounded-3xl overflow-hidden">
        {values.map((val, idx) => {
          const isActive = activeIdx === idx;
          const IconComp = val.icon;

          return (
            <div
              key={val.num}
              onMouseEnter={() => handleSelectValue(idx)}
              onClick={() => handleSelectValue(idx)}
              className={`values-card group relative overflow-hidden rounded-2xl cursor-pointer transition-all duration-700 ease-out flex flex-col justify-between p-5 sm:p-8 md:p-10 border ${
                isActive
                  ? isCoffee
                    ? "flex-[2.8] md:flex-[2.8] bg-[#241A17] shadow-2xl"
                    : "flex-[2.8] md:flex-[2.8] bg-[#212B20] shadow-2xl"
                  : isCoffee
                  ? "flex-1 md:flex-1 bg-[#17100D]/85 hover:bg-[#241A17]/90"
                  : "flex-1 md:flex-1 bg-[#182017]/80 hover:bg-[#212B20]/90"
              }`}
              style={{
                borderColor: isActive ? val.color : `${val.color}35`,
              }}
              data-cursor="explore"
            >
              {/* Fotografía Protagonista con alta nitidez */}
              <div
                className={`absolute inset-0 z-0 transition-all duration-700 ${
                  isActive ? "opacity-90 scale-105" : "opacity-40 group-hover:opacity-60"
                }`}
                style={{
                  viewTransitionName: isActive ? "values-active-image" : "none",
                }}
              >
                <Image
                  src={val.image}
                  alt={val.title}
                  fill
                  sizes="(max-width: 768px) 100vw, 60vw"
                  className="object-cover"
                />
                <div className={`absolute inset-0 bg-gradient-to-t ${
                  isActive
                    ? isCoffee
                      ? "from-[#1A120F]/95 via-[#1A120F]/35 to-black/15"
                      : "from-[#151D14]/95 via-[#151D14]/35 to-black/15"
                    : isCoffee
                    ? "from-[#1A120F]/85 via-[#1A120F]/55 to-[#1A120F]/45"
                    : "from-[#151D14]/85 via-[#151D14]/55 to-[#151D14]/45"
                }`} />
              </div>

              {/* Number and Icon Button with unique color per card */}
              <div className="relative z-10 flex items-center justify-between">
                <span
                  className="text-3xl md:text-4xl font-mono tracking-tight transition-colors duration-500 font-medium"
                  style={{ color: isActive ? val.color : `${val.color}80` }}
                >
                  {val.num}
                </span>

                <div
                  className="w-12 h-12 rounded-full flex items-center justify-center transition-all duration-300"
                  style={{
                    backgroundColor: isActive ? val.color : `${val.color}25`,
                    color: isActive ? "#F5F2ED" : val.color,
                    boxShadow: isActive ? `0 4px 18px ${val.color}50` : "none",
                    transform: isActive ? "scale(1.1)" : "scale(1)",
                  }}
                >
                  <IconComp className="w-6 h-6" />
                </div>
              </div>

              {/* Content bottom - Visible en la tarjeta abierta/activa */}
              <div
                className={`relative z-10 mt-auto transition-all duration-500 ${
                  isActive
                    ? "opacity-100 translate-y-0"
                    : "opacity-0 md:hidden pointer-events-none translate-y-4"
                }`}
              >
                <span
                  className="text-xs sm:text-sm font-mono tracking-widest uppercase block mb-1.5 font-semibold"
                  style={{ color: val.color }}
                >
                  {val.tag}
                </span>

                <h3 className="text-3xl md:text-4xl font-light text-[#F5F2ED] mb-3 font-normal tracking-wide">
                  {val.title}
                </h3>

                <p className="text-sm sm:text-base text-[#F5F2ED]/90 font-light leading-relaxed max-w-lg">
                  {val.desc}
                </p>
              </div>

              {/* Vertical title hint for non-active columns on desktop */}
              {!isActive && (
                <div className="hidden md:flex absolute inset-0 items-center justify-center pointer-events-none z-10 opacity-70 group-hover:opacity-100 transition-opacity">
                  <span
                    className="text-base font-mono uppercase tracking-[0.28em] rotate-90 whitespace-nowrap font-medium"
                    style={{ color: val.color }}
                  >
                    {val.title}
                  </span>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
