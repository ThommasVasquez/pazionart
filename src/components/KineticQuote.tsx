"use client";

import { useState, useEffect, useRef } from "react";
import Image from "next/image";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { ArrowUpRight } from "lucide-react";
import { startSafeViewTransition } from "@/lib/viewTransition";
import { usePreferences } from "@/context/PreferencesContext";

if (typeof window !== "undefined") {
  gsap.registerPlugin(ScrollTrigger);
}

interface KineticQuoteProps {
  onBookExperience: (title: string) => void;
  activeWorld?: "chalets" | "restaurante";
}

export default function KineticQuote({
  onBookExperience,
  activeWorld = "chalets",
}: KineticQuoteProps) {
  const [activeExp, setActiveExp] = useState(0);
  const { lang } = usePreferences();
  const isEn = lang === "en";
  const isCoffee = activeWorld === "restaurante";
  const containerRef = useRef<HTMLDivElement>(null);

  const handleSelectExp = (idx: number) => {
    if (activeExp === idx) return;
    startSafeViewTransition(() => {
      setActiveExp(idx);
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
        ".kinetic-header",
        { opacity: 0, y: 30 },
        { opacity: 1, y: 0, duration: 0.8 }
      )
        .fromTo(
          ".kinetic-item",
          { opacity: 0, x: -35 },
          { opacity: 1, x: 0, duration: 0.6, stagger: 0.08 },
          "-=0.4"
        )
        .fromTo(
          ".kinetic-preview",
          { opacity: 0, x: 35, scale: 0.97 },
          { opacity: 1, x: 0, scale: 1, duration: 0.8 },
          "-=0.5"
        );
    }, containerRef);

    return () => ctx.revert();
  }, [activeWorld]);

  useEffect(() => {
    setActiveExp(0);
  }, [activeWorld]);

  const experiences = isCoffee
    ? [
        {
          id: "cena-brasas",
          title: isEn ? "Candlelight Wine Pairing Dinner" : "Cena Maridaje a la Luz de las Velas",
          category: isEn ? "Evening & Highland Flavors" : "Velada & Sabores de Altura",
          desc: isEn
            ? "Reserve Malbec red wine, warm candlelight, and the crackle of live embers in our natural stone dining room."
            : "Copa de vino tinto Malbec de reserva, iluminación cálida de velas y el crujir de las brasas vivas en el comedor de piedra natural.",
          duration: isEn ? "2.5 hours" : "2.5 horas",
          materials: isEn
            ? "Reserve red wine, botanical candles, and fine glassware"
            : "Vino tinto reserva, velas botánicas y cristalería fina",
          image: "/images/gallery/spa-preparacion-completa.jpg",
          badge: isEn ? "Signature Dinner" : "Cena de Autor",
        },
        {
          id: "cocina-origen",
          title: isEn ? "Origin & Wood-Fired Cuisine" : "Cocina de Origen & Leña",
          category: isEn ? "Embers & Ancestral Gastronomy" : "Brasa & Gastronomía Ancestral",
          desc: isEn
            ? "A four-course ritual slow-cooked over Andean embers, honoring Colombian culinary heritage in handmade clay vessels."
            : "El ritual de los 4 tiempos cocinados al calor paciente de brasas andinas, honrando la gastronomía colombiana en cazuelas de barro hechas a mano.",
          duration: isEn ? "3 hours" : "3 horas",
          materials: isEn
            ? "Oak embers, handcrafted clay pots, and agroecological produce"
            : "Brasas de roble, cazuelas de barro y productos agroecológicos",
          image: "/images/restaurant/restaurante-terraza-mesas.jpg",
          badge: isEn ? "Culinary Ritual" : "Ritual Gastronómico",
        },
        {
          id: "mesa-rosas",
          title: isEn ? "Shared Table with Highland Blooms" : "Mesa para Compartir con Flores de Altura",
          category: isEn ? "Hospitality & Unhurried Dining" : "Hospitalidad & Sobremesa",
          desc: isEn
            ? "Rustic wooden table dressed with fresh rose petals, wood-baked traditional bread, and serene conversation with those you love most."
            : "Comedor rústico vestido con pétalos de rosa fresca, pan tradicional horneado a la leña y una sobremesa serena con los que uno más quiere.",
          duration: isEn ? "2 hours" : "2 horas",
          materials: isEn
            ? "Live-edge wood table, Andean roses, and artisanal tableware"
            : "Mesa de madera viva, rosas andinas y vajilla artesanal",
          image: "/images/gallery/aroma-comedor-rosas.jpg",
          badge: isEn ? "Unhurried Table" : "Sobremesa Serena",
        },
        {
          id: "huerta-cosecha",
          title: isEn ? "Garden Bouquets & Herbal Infusions" : "Ramilletes de la Huerta & Aromas",
          category: isEn ? "Garden Botanicals" : "Botánica de la Huerta",
          desc: isEn
            ? "Aromatic herbs harvested at dawn: wild mint, fresh rosemary, and pennyroyal for digestive infusions and living kitchen garnishes."
            : "Hierbas aromáticas cosechadas al amanecer: menta silvestre, romero fresco y poleo para infusiones digestivas y aderezos de cocina viva.",
          duration: isEn ? "1.5 hours" : "1.5 horas",
          materials: isEn
            ? "Estate-grown herbs, mountain spring water, and fresh botanicals"
            : "Hierbas del huerto propio, agua de manantial y hojas frescas",
          image: "/images/gallery/spa-ramilletes-frescos.jpg",
          badge: isEn ? "Fresh Harvest" : "Cosecha Fresca",
        },
      ]
    : [
        {
          id: "kits-bano-jacuzzi",
          title: isEn ? "Jacuzzi Bath Ritual Kits" : "Kits de Baño para Jacuzzi",
          category: isEn ? "Wellness & Relaxation" : "Bienestar & Relajación",
          desc: isEn
            ? "Make the most of your private jacuzzi. Includes soothing mineral salts, aromatic bath foam, and fresh rose petals for an unforgettable warm soak overlooking nature."
            : "Disfruta al máximo de tu jacuzzi privado. Incluye sales minerales relajantes, espuma aromática de baño y pétalos de rosas frescas para una inmersión cálida e inolvidable con vista a la naturaleza.",
          duration: isEn ? "On Request" : "Bajo Solicitud",
          materials: isEn
            ? "Andean mineral salts, soothing foam, and natural rose petals"
            : "Sales minerales andinas, espuma relajante y pétalos naturales",
          image: "/images/gallery/spa-sales-corazon.jpg",
          badge: isEn ? "For Your Jacuzzi" : "Para tu Jacuzzi",
        },
        {
          id: "desayuno-campesino",
          title: isEn ? "Traditional Countryside Breakfast" : "Desayuno Tradicional Campesino",
          category: isEn ? "Morning Gastronomy" : "Gastronomía Matutina",
          desc: isEn
            ? "Freshly prepared morning breakfast with local ingredients: highland brewed coffee, eggs to order, artisan corn arepas, fresh farm cheese, and seasonal fruit."
            : "Delicioso desayuno preparado con ingredientes locales frescos: café de altura recién colado, huevos al gusto, arepas de maíz campesinas, queso fresco artesanal y fruta de temporada.",
          duration: "8:00 AM - 10:30 AM",
          materials: isEn
            ? "Andean coffee, farm eggs, corn arepa, fresh cheese, and fruit"
            : "Café andino, huevos campesinos, arepa de maíz, queso y fruta fresca",
          image: "/images/gallery/aroma-sala-bienvenida.jpg",
          badge: isEn ? "Chalet Delivery" : "Servicio al Chalet",
        },
        {
          id: "productos-minibar",
          title: isEn ? "In-Cabin Minibar & Snacks" : "Productos de Minibar & Snacks",
          category: isEn ? "Drinks & Bites" : "Bebidas & Pasabocas",
          desc: isEn
            ? "Curated selection stocked right in your cabin to enjoy anytime: chilled drinks, craft beers, select wines, and snacks to accompany your rest."
            : "Surtido seleccionado directamente en tu cabaña para deleitarte en cualquier momento: bebidas frías, cervezas artesanales, vinos selectos y pasabocas para acompañar tu descanso.",
          duration: isEn ? "Available 24h" : "Disponible 24h",
          materials: isEn
            ? "Select wines, craft beers, cold beverages, and gourmet snacks"
            : "Vinos selectos, cervezas artesanales, bebidas frías y variedad de pasabocas",
          image: "/images/gallery/spa-composicion-relajante.jpg",
          badge: isEn ? "In Your Cabin" : "En tu Cabaña",
        },
      ];

  const current = experiences[activeExp] || experiences[0];

  return (
    <div ref={containerRef} className="w-full max-w-7xl mx-auto h-full flex flex-col justify-center py-4">
      <div className="kinetic-header mb-4">
        <div className="flex items-center gap-2 mb-1">
          <span className={`text-[10px] font-mono tracking-widest uppercase ${
            isCoffee ? "text-[#D48B6A]" : "text-[#8D996E]"
          }`}>
            {isCoffee
              ? isEn
                ? "[ Flavors & Unhurried Table ]"
                : "[ Sabores & Sobremesa ]"
              : isEn
              ? "[ Comfort & Hospitality ]"
              : "[ Confort & Hospitalidad ]"}
          </span>
          <span className={isCoffee ? "text-[#A45D41]/40" : "text-[#8D996E]/40"}>•</span>
          <span className="text-[10px] font-mono text-[#A45D41] tracking-widest uppercase">
            {isCoffee
              ? isEn
                ? "Experiences & Craft"
                : "Vivencias & Aprendizaje"
              : isEn
              ? "Add-Ons for Your Stay"
              : "Servicios para tu Estadía"}
          </span>
        </div>
        <h2 className="text-2xl sm:text-3xl md:text-4xl font-light text-[#F5F2ED] tracking-wide font-sans">
          {isCoffee ? (
            <>
              {isEn ? "Conscious" : "La Pausa"}{" "}
              <span className="italic font-normal text-[#A45D41]">
                {isEn ? "Pause" : "Consciente"}
              </span>
            </>
          ) : (
            <>
              {isEn ? "Additional" : "Servicios"}{" "}
              <span className="italic font-normal text-[#8D996E]">
                {isEn ? "Services" : "Adicionales"}
              </span>
            </>
          )}
        </h2>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        <div className="lg:col-span-5 flex flex-col justify-between space-y-2">
          {experiences.map((exp, idx) => {
            const isSelected = activeExp === idx;
            return (
              <div
                key={exp.id}
                onMouseEnter={() => handleSelectExp(idx)}
                onClick={() => handleSelectExp(idx)}
                className={`kinetic-item p-3.5 sm:p-4 rounded-2xl cursor-pointer transition-all duration-300 border ${
                  isSelected
                    ? isCoffee
                      ? "bg-[#281B17] border-[#A45D41]/70 shadow-xl translate-x-2"
                      : "glass-panel-warm border-[#A45D41]/60 shadow-xl translate-x-2"
                    : isCoffee
                    ? "bg-[#18110F]/85 border-[#A45D41]/20 hover:border-[#A45D41]/45 opacity-80 hover:opacity-100"
                    : "glass-panel-dark border-[#8D996E]/15 hover:border-[#8D996E]/40 opacity-70 hover:opacity-100"
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className={`text-[10px] font-mono tracking-wider uppercase ${
                    isCoffee ? "text-[#D48B6A]" : "text-[#8D996E]"
                  }`}>
                    {exp.category}
                  </span>
                  <span className="text-[10px] font-mono text-[#F5F2ED]/50">
                    {exp.duration}
                  </span>
                </div>
                <h4 className="text-sm sm:text-base font-medium text-[#F5F2ED] mt-0.5">
                  {exp.title}
                </h4>
              </div>
            );
          })}
        </div>

        <div
          className={`kinetic-preview lg:col-span-7 relative rounded-3xl overflow-hidden border shadow-2xl flex flex-col justify-between p-5 sm:p-8 min-h-[360px] sm:min-h-[320px] ${
            isCoffee ? "border-[#A45D41]/35" : "border-[#8D996E]/25"
          }`}
          style={{ viewTransitionName: "kinetic-active-preview" }}
        >
          <div className="absolute inset-0 z-0">
            <Image
              src={current.image}
              alt={current.title}
              fill
              className="object-cover transition-all duration-700 filter brightness-50 hover:scale-105"
            />
            <div className={`absolute inset-0 bg-gradient-to-t ${
              isCoffee
                ? "from-[#221814] via-[#221814]/70 to-transparent"
                : "from-[#212B20] via-[#212B20]/60 to-transparent"
            }`} />
          </div>

          <div className="relative z-10 flex items-center justify-between">
            <span className={`px-3 py-1 rounded-full text-[10px] font-mono tracking-wider text-[#F5F2ED] uppercase ${
              isCoffee
                ? "bg-[#18110F]/85 border border-[#A45D41]/30"
                : "glass-pill"
            }`}>
              {current.badge}
            </span>
            <span className={`text-xs font-mono ${isCoffee ? "text-[#D48B6A]" : "text-[#8D996E]"}`}>
              {current.duration}
            </span>
          </div>

          <div className="relative z-10 mt-auto">
            <span className="text-[11px] sm:text-xs uppercase tracking-widest text-[#A45D41] font-semibold block mb-1">
              {current.category}
            </span>
            <h3 className="text-lg sm:text-2xl font-light text-[#F5F2ED] mb-2 font-sans">
              {current.title}
            </h3>
            <p className="text-xs sm:text-sm text-[#F5F2ED]/85 font-light leading-relaxed mb-4 max-w-xl">
              {current.desc}
            </p>

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-3 border-t border-[#F5F2ED]/15">
              <span className="text-[11px] font-mono text-[#F5F2ED]/70 leading-relaxed">
                {isEn ? "Includes:" : "Incluye:"}{" "}
                <span className={isCoffee ? "text-[#D48B6A]" : "text-[#8D996E]"}>{current.materials}</span>
              </span>

              <button
                onClick={() => onBookExperience(current.title)}
                className="w-full sm:w-auto px-5 py-2.5 sm:py-2 rounded-full text-[11px] font-semibold tracking-wider uppercase bg-[#A45D41] hover:bg-[#bd7356] text-[#F5F2ED] transition-colors flex items-center justify-center gap-1.5 cursor-pointer shadow-lg hover:scale-[1.02] shrink-0"
              >
                <span>
                  {isCoffee
                    ? isEn
                      ? "Add to my experience"
                      : "Añadir a mi experiencia"
                    : isEn
                    ? "Request Service"
                    : "Solicitar Servicio"}
                </span>
                <ArrowUpRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
