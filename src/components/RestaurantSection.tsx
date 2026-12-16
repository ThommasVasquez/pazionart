"use client";

import { useState, useEffect, useRef } from "react";
import Image from "next/image";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import {
  UtensilsCrossed,
  Home,
  Music,
  Briefcase,
  Sparkles,
  Mail,
  CheckCircle2,
  Phone,
} from "lucide-react";
import { startSafeViewTransition } from "@/lib/viewTransition";
import { usePreferences } from "@/context/PreferencesContext";
import WhatsAppIcon from "./WhatsAppIcon";

if (typeof window !== "undefined") {
  gsap.registerPlugin(ScrollTrigger);
}

interface RestaurantSectionProps {
  onOpenBooking: (details?: string) => void;
}

export default function RestaurantSection({ onOpenBooking }: RestaurantSectionProps) {
  const [activeService, setActiveService] = useState(0);
  const sectionRef = useRef<HTMLElement>(null);
  const { lang } = usePreferences();
  const isEn = lang === "en";

  const handleSelectService = (idx: number) => {
    startSafeViewTransition(() => {
      setActiveService(idx);
    });
  };

  useEffect(() => {
    if (!sectionRef.current) return;

    const ctx = gsap.context(() => {
      const tl = gsap.timeline({
        scrollTrigger: {
          trigger: sectionRef.current,
          start: "top 75%",
          toggleActions: "play none none none",
        },
        defaults: { ease: "power3.out" },
      });

      tl.fromTo(
        ".restaurant-badge",
        { opacity: 0, y: 20 },
        { opacity: 1, y: 0, duration: 0.6 }
      )
        .fromTo(
          ".restaurant-title",
          { opacity: 0, y: 35 },
          { opacity: 1, y: 0, duration: 0.8 },
          "-=0.4"
        )
        .fromTo(
          ".restaurant-desc",
          { opacity: 0, y: 20 },
          { opacity: 1, y: 0, duration: 0.7 },
          "-=0.5"
        )
        .fromTo(
          ".restaurant-photo-box",
          { opacity: 0, y: 55, scale: 0.95 },
          { opacity: 1, y: 0, scale: 1, duration: 1.0 },
          "-=0.5"
        )
        .fromTo(
          ".restaurant-service-tab",
          { opacity: 0, y: 20 },
          { opacity: 1, y: 0, duration: 0.5, stagger: 0.08 },
          "-=0.6"
        )
        .fromTo(
          ".restaurant-service-card",
          { opacity: 0, y: 30, scale: 0.98 },
          { opacity: 1, y: 0, scale: 1, duration: 0.7 },
          "-=0.4"
        )
        .fromTo(
          ".restaurant-booking-form",
          { opacity: 0, y: 25 },
          { opacity: 1, y: 0, duration: 0.6 },
          "-=0.3"
        );
    }, sectionRef);

    return () => ctx.revert();
  }, []);

  const services = [
    {
      id: "presencial",
      shortLabel: isEn ? "Dine-In Service" : "Servicio Presencial",
      tagline: isEn ? "At Our Tables" : "En Nuestras Mesas",
      badge: isEn ? "On-Site Dining" : "Atención Presencial",
      title: isEn ? "Dine-In Service at the Restaurant" : "Servicio Presencial en el Restaurante",
      desc: isEn
        ? "We welcome you into a warm, natural setting to savor authentic Colombian cuisine cooked over wood fire. Served on handcrafted clay tableware with fresh local ingredients and the patient flavor of the Andean hearth."
        : "Te recibimos en un entorno cálido y natural para que disfrutes de la auténtica cocina colombiana cocinada a fuego de leña. Servimos en vajilla tradicional de barro, con ingredientes frescos y el sabor paciente del fogón andino.",
      highlights: isEn
        ? [
            "Personalized table service indoors and on our open-air pergola terrace",
            "Colombian cuisine born in Antioquia, freshly prepared to order",
            "Surrounded by nature, ideal for sharing with the ones you love most",
          ]
        : [
            "Atención personalizada en mesas interiores y terraza al aire libre",
            "Gastronomía colombiana nacida en Antioquia preparada al momento",
            "Ambiente rodeado de naturaleza, ideal para compartir con los que uno más quiere",
          ],
      image: "/images/restaurant/restaurante-terraza-mesas.jpg",
      imageAlt: isEn
        ? "Wooden dining tables and countryside terrace beneath the pergola at Pazionart Restaurant"
        : "Mesas de madera y terraza campestre bajo la pérgola del Restaurante Pazionart",
      icon: UtensilsCrossed,
      waMessage: isEn
        ? "Hello Pazionart, I would like to check availability and reserve a table for dine-in service at the Restaurant."
        : "Hola Pazionart, me gustaría consultar disponibilidad y reservar una mesa para el servicio presencial en el Restaurante.",
    },
    {
      id: "chalet",
      shortLabel: isEn ? "Chalet Room Service" : "Comida al Chalet",
      tagline: isEn ? "For Cabin Guests" : "Para Huéspedes",
      badge: isEn ? "Direct to Your Cabin" : "Directo a tu Cabaña",
      title: isEn ? "Dining in the Comfort of Your Chalet" : "Comida en la Comodidad del Chalet",
      desc: isEn
        ? "We prepare your meal fresh and deliver it right to your chalet. Delicious traditional breakfasts, countryside lunches, and intimate dinners served on your own deck or dining table so you can enjoy complete privacy."
        : "Preparamos la comida y la llevamos directamente a tu chalet. Deliciosos desayunos tradicionales, almuerzos campestres y cenas íntimas servidos en tu propia terraza o comedor para que disfrutes de máxima privacidad sin interrumpir tu descanso.",
      highlights: isEn
        ? [
            "Breakfasts, lunches, and dinners delivered right to your cabin door",
            "Enjoy beside your private jacuzzi, balcony, or living room in total privacy",
            "Exclusive priority service for overnight guests at Pazionart",
          ]
        : [
            "Desayunos, almuerzos y cenas entregados en la puerta de tu cabaña",
            "Disfruta en tu jacuzzi privado, balcón o sala con absoluta intimidad",
            "Servicio exclusivo y preferencial para los huéspedes de Pazionart",
          ],
      image: "/images/gallery/aroma-comedor-rosas.jpg",
      imageAlt: isEn
        ? "Freshly prepared meal served in the privacy and comfort of the chalet"
        : "Comida servida en la privacidad y confort del chalet",
      icon: Home,
      waMessage: isEn
        ? "Hello Pazionart, I am interested in ordering food delivered directly to my chalet."
        : "Hola Pazionart, estoy interesado en el servicio de comida directamente a mi chalet.",
    },
    {
      id: "musica",
      shortLabel: isEn ? "Live Music" : "Música en Vivo",
      tagline: isEn ? "Special Evenings" : "Veladas Especiales",
      badge: isEn ? "Magical Afternoons & Nights" : "Tardes & Noches Mágicas",
      title: isEn ? "Live Acoustic Music Events" : "Eventos con Música en Vivo",
      desc: isEn
        ? "We host special afternoons and evenings accompanied by live acoustic artists. A sensory experience pairing a fine glass of wine, ember-roasted dishes, and melodies that turn every gathering into a lasting memory."
        : "Organizamos tardes y noches especiales amenizadas con artistas y música acústica en directo. Una experiencia sensorial que combina buena copa de vino, platos tradicionales al rescoldo y melodías que hacen de cada sobremesa un instante memorable.",
      highlights: isEn
        ? [
            "Live performances by acoustic musicians on special dates",
            "Intimate, welcoming atmosphere facing nature and under the stars",
            "Ideal for anniversaries, birthdays, romantic dinners, and family gatherings",
          ]
        : [
            "Presentaciones en vivo de artistas acústicos en fechas especiales",
            "Atmósfera íntima y acogedora frente a la naturaleza y bajo las estrellas",
            "Ideal para aniversarios, cumpleaños, cenas románticas y reuniones familiares",
          ],
      image: "/images/gallery/spa-preparacion-completa.jpg",
      imageAlt: isEn
        ? "Special evening with red wine, glasses, candles, and live music at Pazionart Restaurant"
        : "Velada especial con vino tinto, copas, velas y música en el Restaurante de Pazionart",
      icon: Music,
      waMessage: isEn
        ? "Hello Pazionart, I would like to check upcoming dates and schedule for live music events at the Restaurant."
        : "Hola Pazionart, deseo consultar la programación y próximas fechas de eventos con música en vivo en el Restaurante.",
    },
    {
      id: "empresariales",
      shortLabel: isEn ? "Corporate Events" : "Eventos Empresariales",
      tagline: isEn ? "Corporate & Groups" : "Corporativo & Grupos",
      badge: isEn ? "Team Building & Retreats" : "Integración & Retiros",
      title: isEn ? "Corporate & Team Events" : "Eventos Empresariales & Corporativos",
      desc: isEn
        ? "The ideal venue to step away from the city and bring your team together. We offer countryside spaces for corporate meetings, team-building days, year-end celebrations, and leadership retreats with top-tier culinary hospitality."
        : "El espacio perfecto para desconectar de la ciudad y conectar a tu equipo. Ofrecemos instalaciones campestres para reuniones corporativas, jornadas de integración, celebraciones de fin de año y retiros de liderazgo con atención gastronómica de primer nivel.",
      highlights: isEn
        ? [
            "Private open-air and covered venues tailored for working groups",
            "Custom corporate menus, coffee breaks, and countryside banquets",
            "Natural surroundings that inspire focus, well-being, and team motivation",
          ]
        : [
            "Espacios privados al aire libre y cubiertos adaptados para grupos de trabajo",
            "Menús corporativos, coffee breaks y banquetes diseñados a la medida",
            "Entorno natural que estimula la concentración, el bienestar y la motivación",
          ],
      image: "/images/chalets/deck-eventos-bosque.jpg",
      imageAlt: isEn
        ? "Covered wooden deck surrounded by native forest for corporate gatherings"
        : "Terraza cubierta en madera rodeada de bosque nativo para encuentros empresariales",
      icon: Briefcase,
      waMessage: isEn
        ? "Hello Pazionart, I would like information and a quote for a corporate event at the Restaurant."
        : "Hola Pazionart, deseo solicitar información y cotización para un evento empresarial en el Restaurante.",
    },
  ];

  const current = services[activeService];

  const handleWhatsAppClick = (msg: string) => {
    const encoded = encodeURIComponent(msg);
    window.open(`https://wa.me/573505791093?text=${encoded}`, "_blank");
  };

  return (
    <section
      ref={sectionRef}
      id="restaurante"
      className="relative w-full min-h-[100dvh] flex flex-col justify-center py-28 md:py-36 px-6 md:px-12 bg-[#1F1714] overflow-hidden"
    >
      {/* Difuminado superior en tono Café Leña */}
      <div className="absolute top-0 left-0 right-0 h-32 md:h-48 bg-gradient-to-b from-[#1E1613]/85 via-[#1F1714]/50 to-transparent pointer-events-none z-10" />
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-full max-w-6xl h-px bg-gradient-to-r from-transparent via-[#A45D41]/30 to-transparent blur-[1px] pointer-events-none z-20" />

      <div className="max-w-[1400px] mx-auto w-full relative z-20 flex flex-col gap-12 lg:gap-16 my-auto">
        {/* Cabecera Editorial de la Sección */}
        <div className="text-center max-w-3xl mx-auto">
          <div className="restaurant-badge inline-flex items-center gap-2 px-4 py-2 rounded-full bg-[#16100E]/85 text-xs sm:text-sm font-mono tracking-[0.25em] text-[#D48B6A] uppercase mb-4 border border-[#A45D41]/30 shadow-md">
            <Sparkles className="w-4 h-4 text-[#A45D41]" />
            <span>
              {isEn ? "Culinary Services & Events" : "Servicios Gastronómicos & Eventos"}
            </span>
          </div>

          <h2 className="restaurant-title text-3xl sm:text-4xl md:text-5xl lg:text-6xl font-light tracking-[0.06em] text-[#F5F2ED] uppercase font-sans mb-4">
            {isEn ? "Pazionart Restaurant" : "Restaurante de Pazionart"}
          </h2>

          <p className="restaurant-desc text-base sm:text-lg md:text-xl text-[#F5F2ED]/85 font-light leading-relaxed">
            {isEn
              ? "We offer dine-in table service, prepare fresh meals delivered straight to your chalet, and host live acoustic music evenings and corporate gatherings immersed in nature."
              : "Ofrecemos servicio presencial en nuestras mesas, preparamos la comida y la llevamos a tu chalet, y organizamos eventos especiales con música en vivo y eventos empresariales en medio de la naturaleza."}
          </p>
        </div>

        {/* Bloque Principal: Pestañas de Servicios y Contenido Interactivo */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-stretch">
          {/* Lado Izquierdo: Fotografía Protagonista a Altura Completa */}
          <div className="lg:col-span-6 relative flex">
            <div className="restaurant-photo-box relative w-full aspect-[4/3] lg:aspect-auto lg:h-full lg:min-h-[580px] rounded-3xl overflow-hidden border border-[#A45D41]/35 shadow-2xl group">
              <Image
                key={current.image}
                src={current.image}
                alt={current.imageAlt}
                fill
                priority
                sizes="(max-width: 1024px) 100vw, 50vw"
                className="object-cover object-center group-hover:scale-105 transition-all duration-700 ease-out"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#16100E]/85 via-transparent to-transparent pointer-events-none" />

              {/* Badge flotante en la foto con el servicio activo */}
              <div className="absolute bottom-5 left-5 right-5 p-4 rounded-2xl bg-[#18110F]/85 backdrop-blur-md border border-[#A45D41]/30 shadow-lg">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-[#A45D41]/25 border border-[#A45D41]/40 flex items-center justify-center shrink-0">
                    <current.icon className="w-5 h-5 text-[#D48B6A]" />
                  </div>
                  <div>
                    <span className="text-xs font-mono uppercase tracking-widest text-[#D48B6A] block">
                      {current.badge}
                    </span>
                    <span className="text-sm text-[#F5F2ED] font-medium block">
                      {current.shortLabel}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Lado Derecho: Navegación de los 4 Servicios & Tarjeta de Detalle */}
          <div className="lg:col-span-6 flex flex-col justify-between">
            {/* Selector de los 4 Servicios */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 sm:gap-3 mb-6">
              {services.map((s, idx) => {
                const IconComponent = s.icon;
                const isSelected = activeService === idx;
                return (
                  <button
                    key={s.id}
                    onClick={() => handleSelectService(idx)}
                    className={`restaurant-service-tab p-3 sm:p-4 rounded-2xl transition-all duration-300 cursor-pointer text-left flex flex-col gap-1.5 sm:gap-2 border ${
                      isSelected
                        ? "bg-[#A45D41] text-[#F5F2ED] border-[#A45D41] shadow-lg scale-[1.02]"
                        : "bg-[#18110F]/80 text-[#F5F2ED]/70 border-[#A45D41]/20 hover:border-[#A45D41]/50 hover:bg-[#A45D41]/15 hover:text-[#F5F2ED]"
                    }`}
                  >
                    <div className="flex items-center justify-between w-full">
                      <IconComponent className={`w-4 h-4 ${isSelected ? "text-[#F5F2ED]" : "text-[#D48B6A]"}`} />
                      <span className={`text-xs font-mono font-medium ${isSelected ? "text-[#F5F2ED]/90" : "text-[#D48B6A]/80"}`}>
                        0{idx + 1}
                      </span>
                    </div>
                    <span className="text-xs sm:text-sm font-semibold leading-tight block">
                      {s.shortLabel}
                    </span>
                    <span className={`text-[9px] sm:text-xs font-mono tracking-wider uppercase block ${isSelected ? "text-[#F5F2ED]/85" : "text-[#D48B6A]/85"}`}>
                      {s.tagline}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Tarjeta Detallada del Servicio Seleccionado */}
            <div
              className="restaurant-service-card bg-[#18110F]/90 backdrop-blur-md p-5 sm:p-8 rounded-3xl border border-[#A45D41]/35 shadow-xl mb-6 relative overflow-hidden"
              style={{ viewTransitionName: "restaurant-active-service" }}
            >
              <div className="absolute top-0 right-0 w-44 h-44 bg-radial from-[#A45D41]/25 to-transparent blur-3xl pointer-events-none" />

              <div className="flex items-center gap-2 mb-2">
                <span className="text-[11px] sm:text-xs font-mono text-[#D48B6A] uppercase tracking-widest font-semibold">
                  {current.badge}
                </span>
                <span className="text-[#A45D41]">·</span>
                <span className="text-[11px] sm:text-xs font-mono text-[#F5F2ED]/70 uppercase tracking-wider">
                  {isEn ? "Pazionart Restaurant" : "Restaurante de Pazionart"}
                </span>
              </div>

              <h3 className="text-xl sm:text-3xl md:text-4xl font-light text-[#F5F2ED] mb-3 leading-tight">
                {current.title}
              </h3>

              <p className="text-sm sm:text-base md:text-lg text-[#F5F2ED]/90 font-light leading-relaxed mb-6">
                {current.desc}
              </p>

              {/* Lista de características y beneficios */}
              <div className="space-y-3 pt-4 border-t border-[#A45D41]/25 mb-6">
                {current.highlights.map((item, i) => (
                  <div key={i} className="flex items-start gap-3">
                    <CheckCircle2 className="w-5 h-5 text-[#D48B6A] shrink-0 mt-0.5" />
                    <span className="text-sm sm:text-base text-[#F5F2ED]/90 font-light leading-relaxed">
                      {item}
                    </span>
                  </div>
                ))}
              </div>

              {/* Botones de Llamado a la Acción: WhatsApp y Correo */}
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
                {current.id === "empresariales" && (
                  <a
                    href="#empresas"
                    className="py-3.5 px-6 rounded-2xl bg-[#A45D41] hover:bg-[#bd7356] text-[#F5F2ED] text-xs sm:text-sm font-semibold uppercase tracking-[0.16em] transition-all duration-300 shadow-lg flex items-center justify-center gap-2.5 cursor-pointer hover:scale-[1.02]"
                  >
                    <Briefcase className="w-4 h-4 text-[#F5F2ED]" />
                    <span>
                      {isEn ? "View Corporate Portfolio ↓" : "Ver Portafolio Empresarial ↓"}
                    </span>
                  </a>
                )}

                <button
                  type="button"
                  onClick={() => handleWhatsAppClick(current.waMessage)}
                  className="py-3.5 px-6 rounded-2xl bg-[#25D366] hover:bg-[#20ba5a] text-[#121B12] text-xs sm:text-sm font-semibold uppercase tracking-[0.16em] transition-all duration-300 shadow-lg flex items-center justify-center gap-2.5 cursor-pointer hover:scale-[1.02]"
                >
                  <WhatsAppIcon className="w-4 h-4 shrink-0" />
                  <span>{isEn ? "Contact via WhatsApp" : "Contactar por WhatsApp"}</span>
                </button>

                <a
                  href={`mailto:pazionartchalets@gmail.com?subject=${encodeURIComponent(
                    isEn
                      ? `Pazionart Restaurant Inquiry - ${current.title}`
                      : `Consulta Restaurante Pazionart - ${current.title}`
                  )}&body=${encodeURIComponent(current.waMessage)}`}
                  className="py-3.5 px-6 rounded-2xl bg-[#2A1B14] hover:bg-[#38241B] text-[#F5F2ED] border border-[#A45D41]/50 text-xs sm:text-sm font-semibold uppercase tracking-[0.16em] transition-all duration-300 shadow-md flex items-center justify-center gap-2.5 cursor-pointer hover:scale-[1.02]"
                >
                  <Mail className="w-4 h-4 text-[#D48B6A]" />
                  <span>{isEn ? "Send an Email" : "Escribir por Correo"}</span>
                </a>
              </div>
            </div>

            {/* Caja de Contacto Rápido: Teléfono, WhatsApp y Correo */}
            <div className="restaurant-booking-form bg-[#18110F]/75 backdrop-blur-md p-5 sm:p-6 rounded-2xl border border-[#A45D41]/25 flex flex-col sm:flex-row items-center justify-between gap-4">
              <div className="flex items-center gap-3.5">
                <div className="w-12 h-12 rounded-full bg-[#A45D41]/20 border border-[#A45D41]/35 flex items-center justify-center shrink-0">
                  <Phone className="w-5 h-5 text-[#D48B6A]" />
                </div>
                <div>
                  <span className="text-xs sm:text-sm font-mono text-[#D48B6A] uppercase tracking-wider block">
                    {isEn ? "Reservations & Events Line" : "Línea de Reservas & Eventos"}
                  </span>
                  <a
                    href="tel:+573505791093"
                    className="text-base sm:text-lg font-semibold text-[#F5F2ED] hover:text-[#D48B6A] transition-colors"
                  >
                    +57 350 579 1093
                  </a>
                </div>
              </div>

              <div className="flex items-center gap-2 sm:gap-3 w-full sm:w-auto">
                <button
                  type="button"
                  onClick={() =>
                    handleWhatsAppClick(
                      isEn
                        ? "Hello Pazionart, I would like to get in touch with the Restaurant regarding reservations and events."
                        : "Hola Pazionart, me gustaría comunicarme con el Restaurante para reservas y eventos."
                    )
                  }
                  className="flex-1 min-w-0 sm:flex-initial py-3 px-3 sm:px-5 rounded-xl bg-[#25D366] hover:bg-[#20ba5a] text-[#121B12] text-xs sm:text-sm font-semibold uppercase tracking-wider transition-all cursor-pointer flex items-center justify-center gap-2 shadow-md hover:scale-[1.02]"
                >
                  <WhatsAppIcon className="w-4 h-4 shrink-0" />
                  <span>WhatsApp</span>
                </button>
                <a
                  href={`mailto:pazionartchalets@gmail.com?subject=${encodeURIComponent(
                    isEn ? "Pazionart Restaurant Inquiry" : "Consulta Restaurante Pazionart"
                  )}&body=${encodeURIComponent(
                    isEn
                      ? "Hello Pazionart, I would like more information about the restaurant, table reservations, or events."
                      : "Hola Pazionart, deseo más información sobre el restaurante, reservas o eventos."
                  )}`}
                  className="flex-1 min-w-0 sm:flex-initial py-3 px-3 sm:px-5 rounded-xl bg-[#2A1B14] hover:bg-[#38241B] border border-[#A45D41]/40 text-[#F5F2ED] text-xs sm:text-sm font-mono uppercase tracking-wider transition-colors cursor-pointer flex items-center justify-center gap-2 text-center hover:scale-[1.02]"
                >
                  <Mail className="w-4 h-4 text-[#D48B6A]" />
                  <span>{isEn ? "Email" : "Correo"}</span>
                </a>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Difuminado inferior hacia Sección siguiente */}
      <div className="absolute -bottom-1 left-0 right-0 h-36 md:h-52 bg-gradient-to-b from-transparent via-[#1D1512]/85 to-[#1D1512] pointer-events-none z-10" />
      <div className="absolute bottom-0 left-1/2 -translate-x-1/2 w-3/4 max-w-5xl h-24 bg-radial from-[#A45D41]/15 to-transparent blur-3xl pointer-events-none z-10" />
    </section>
  );
}
