"use client";

import { useState } from "react";
import Image from "next/image";
import {
  Briefcase,
  MapPin,
  Sparkles,
  Users,
  PartyPopper,
  Award,
  GraduationCap,
  HeartHandshake,
  CalendarCheck,
  Coffee,
  Compass,
  MessageCircle,
  Mail,
  CheckCircle2,
  ArrowRight,
  Send,
} from "lucide-react";
import { usePreferences } from "@/context/PreferencesContext";

interface CorporateEventsSectionProps {
  onOpenBooking?: (details?: string) => void;
}

interface EventType {
  id: string;
  title: string;
  category: string;
  desc: string;
  icon: React.ComponentType<{ className?: string }>;
  idealFor: string;
}

export default function CorporateEventsSection({
  onOpenBooking,
}: CorporateEventsSectionProps) {
  const { theme } = usePreferences();
  const isLight = theme === "light";

  const [selectedEventId, setSelectedEventId] = useState<string>("fin-de-ano");

  const eventTypes: EventType[] = [
    {
      id: "fin-de-ano",
      title: "Fiestas de fin de año",
      category: "Celebración & Cierre",
      desc: "Celebraciones memorables con cocina tradicional a la leña, ambientación festiva, música en vivo y brindis para honrar los logros y el esfuerzo de todo el año.",
      icon: PartyPopper,
      idealFor: "Equipos completos y cierres de ciclo",
    },
    {
      id: "integraciones",
      title: "Integraciones empresariales",
      category: "Team Building & Cohesión",
      desc: "Actividades al aire libre y dinámicas de grupo en medio de la vegetación andina para estrechar lazos, afianzar la confianza y salir de la rutina laboral.",
      icon: Users,
      idealFor: "Departamentos, áreas y proyectos",
    },
    {
      id: "premiaciones",
      title: "Premiaciones y reconocimientos",
      category: "Reconocimiento & Mérito",
      desc: "Veladas especiales para exaltar el talento y la dedicación de tu organización en una atmósfera sobria, cálida y con atención gastronómica personalizada.",
      icon: Award,
      idealFor: "Galas, colaboradores destacados y metas",
    },
    {
      id: "capacitaciones",
      title: "Capacitaciones y reuniones",
      category: "Aprendizaje & Enfoque",
      desc: "Jornadas de trabajo fuera de la oficina que estimulan la creatividad, el pensamiento estratégico y la concentración en medio de la serenidad del bosque.",
      icon: GraduationCap,
      idealFor: "Talleres, workshops y planeación",
    },
    {
      id: "bienestar",
      title: "Jornadas de bienestar laboral",
      category: "Salud Mental & Conexión",
      desc: "Pausas conscientes para recargar energía vital: contacto con la naturaleza, desconexión de pantallas, dinámicas de calma y alimentación sana y reconfortante.",
      icon: HeartHandshake,
      idealFor: "Cuidado del equipo y prevención de burnout",
    },
    {
      id: "aniversarios",
      title: "Aniversarios empresariales",
      category: "Hitos & Trayectoria",
      desc: "Conmemoración de la trayectoria y crecimiento de la compañía, diseñando cada detalle según la cultura y los valores de tu organización.",
      icon: CalendarCheck,
      idealFor: "Cumpleaños de empresa y aniversarios",
    },
    {
      id: "desayunos",
      title: "Desayunos de trabajo",
      category: "Networking & Comienzo de Día",
      desc: "Encuentros matutinos con café especial de origen, panadería artesanal y opciones tradicionales para comenzar el día cerrando acuerdos y trazando metas.",
      icon: Coffee,
      idealFor: "Clientes, juntas matutinas y aliados",
    },
    {
      id: "directivos",
      title: "Encuentros directivos",
      category: "Estrategia & Liderazgo",
      desc: "Espacios de alta confidencialidad y retiro donde líderes y comités directivos pueden debatir el rumbo estratégico con absoluta privacidad y confort.",
      icon: Compass,
      idealFor: "Juntas directivas, socios y C-Level",
    },
  ];

  const selectedEvent =
    eventTypes.find((e) => e.id === selectedEventId) || eventTypes[0];

  const handleWhatsAppQuote = (eventName?: string) => {
    const target = eventName || selectedEvent.title;
    const msg = encodeURIComponent(
      `Hola Pazionart, me comunico de [Nombre de Empresa]. Deseamos solicitar información y cotización para el evento "${target}" en Santa Elena para un grupo de aproximadamente [N°] personas.`
    );
    window.open(`https://wa.me/573505791093?text=${msg}`, "_blank");
  };

  const handleEmailQuote = (eventName?: string) => {
    const target = eventName || selectedEvent.title;
    const subject = encodeURIComponent(
      `Cotización Evento Empresarial: ${target} - Pazionart`
    );
    const body = encodeURIComponent(
      `Hola equipo de Pazionart,\n\nMe comunico de la empresa: [Nombre de la Empresa]\nContacto: [Nombre y Teléfono]\nTipo de evento: ${target}\nFecha tentativa: [Día / Mes / Año]\nNúmero aproximado de asistentes: [N° personas]\nRequerimientos especiales o alimentación: [Detalles]\n\nQuedamos atentos a su propuesta y cotización.\nMuchas gracias.`
    );
    window.open(
      `mailto:pazionartchalets@gmail.com?subject=${subject}&body=${body}`,
      "_blank"
    );
  };

  return (
    <section
      id="empresas"
      className={`relative w-full min-h-[100dvh] flex flex-col justify-center py-24 sm:py-28 md:py-36 px-5 sm:px-8 md:px-12 overflow-hidden transition-colors duration-700 ${
        isLight ? "bg-[#FAF5EF] text-[#2A1B14]" : "bg-[#18110F] text-[#F5F2ED]"
      }`}
    >
      {/* Velo ambiental superior */}
      <div className="absolute top-0 left-0 right-0 h-32 md:h-48 bg-gradient-to-b from-[#1F1714]/85 via-[#18110F]/50 to-transparent pointer-events-none z-10" />
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-full max-w-6xl h-px bg-gradient-to-r from-transparent via-[#A45D41]/35 to-transparent blur-[1px] pointer-events-none z-20" />

      {/* Resplandor decorativo de fondo */}
      <div className="absolute -top-20 -right-20 w-96 h-96 bg-radial from-[#A45D41]/15 to-transparent blur-3xl pointer-events-none" />
      <div className="absolute -bottom-20 -left-20 w-96 h-96 bg-radial from-[#D48B6A]/10 to-transparent blur-3xl pointer-events-none" />

      <div className="max-w-7xl mx-auto w-full relative z-20 flex flex-col gap-12 sm:gap-14 lg:gap-16 my-auto">
        {/* ========================================================
            CABECERA PRINCIPAL: IDENTIDAD & PORTAFOLIO
            ======================================================== */}
        <div className="text-center max-w-3xl mx-auto">
          {/* Badge de Ubicación y Categoría */}
          <div className="inline-flex items-center gap-2 px-3.5 sm:px-4 py-1.5 sm:py-2 rounded-full bg-[#140D0B]/85 text-[10px] sm:text-xs font-mono tracking-[0.25em] text-[#D48B6A] uppercase mb-4 border border-[#A45D41]/35 shadow-md">
            <MapPin className="w-3.5 h-3.5 text-[#A45D41]" />
            <span>Santa Elena · Medellín · Antioquia</span>
          </div>

          <h2 className="text-3xl sm:text-4xl md:text-5xl lg:text-6xl font-light tracking-[0.06em] uppercase font-sans mb-3 text-balance">
            Conexión{" "}
            <span className="italic font-normal text-[#A45D41]">Empresarial</span>
          </h2>

          <p className="text-xs sm:text-sm font-mono tracking-[0.28em] text-[#D48B6A] uppercase mb-4 font-semibold">
            Portafolio de Eventos Empresariales
          </p>

          <p className="text-base sm:text-lg md:text-xl font-light leading-relaxed opacity-90 max-w-2xl mx-auto text-balance">
            “Conectamos personas, fortalecemos equipos y creamos momentos memorables.”
          </p>
        </div>

        {/* ========================================================
            BLOQUE 1: QUIÉNES SOMOS & LA PROPUESTA DE VALOR
            ======================================================== */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
          {/* Fotografía de Espacios Empresariales y Pérgola */}
          <div className="lg:col-span-5 relative order-2 lg:order-1">
            <div className="relative aspect-[16/11] sm:aspect-[4/3] rounded-3xl overflow-hidden border border-[#A45D41]/35 shadow-2xl group">
              <Image
                src="/images/restaurant/restaurante-velada-nocturna.jpg"
                alt="Espacios para eventos empresariales en Pazionart Santa Elena"
                fill
                priority
                className="object-cover group-hover:scale-105 transition-transform duration-700 ease-out"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#140D0B] via-[#140D0B]/30 to-transparent" />

              {/* Insignia sobre la foto */}
              <div className="absolute bottom-4 left-4 right-4 p-3.5 sm:p-4 rounded-2xl bg-[#18110F]/90 backdrop-blur-md border border-[#A45D41]/30">
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-[#A45D41]/25 border border-[#A45D41]/40 flex items-center justify-center shrink-0">
                    <Sparkles className="w-5 h-5 text-[#D48B6A]" />
                  </div>
                  <div>
                    <span className="text-[10px] sm:text-xs font-mono uppercase tracking-widest text-[#D48B6A] block font-semibold">
                      Experiencias a la Medida
                    </span>
                    <span className="text-xs sm:text-sm text-[#F5F2ED] font-medium block">
                      Acomodación según tu presupuesto
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Texto Editorial: 1. Quiénes somos */}
          <div className="lg:col-span-7 flex flex-col justify-center order-1 lg:order-2">
            <div className="flex items-center gap-2 mb-3">
              <span className="text-xs font-mono font-semibold text-[#D48B6A]">01</span>
              <span className="w-8 h-px bg-[#A45D41]/40" />
              <span className="text-xs font-mono uppercase tracking-[0.25em] text-[#D48B6A]">
                Quiénes somos
              </span>
            </div>

            <h3 className="text-2xl sm:text-3xl md:text-4xl font-light tracking-wide mb-4 leading-snug">
              Gastronomía, naturaleza y{" "}
              <span className="italic font-normal text-[#A45D41]">
                conexión humana
              </span>
            </h3>

            <p className="text-sm sm:text-base md:text-lg font-light leading-relaxed opacity-90 mb-4">
              En <strong>Pazionart Restaurante & Chalets</strong> creamos experiencias empresariales en un entorno natural, acogedor y lleno de encanto, donde la gastronomía, la creatividad y la conexión humana se encuentran.
            </p>

            <p className="text-sm sm:text-base md:text-lg font-light leading-relaxed opacity-90 mb-6">
              Ofrecemos espacios para celebrar, reconocer, compartir, fortalecer equipos de trabajo y salir de la rutina laboral, diseñando experiencias de acuerdo con las necesidades y el presupuesto de cada organización.
            </p>

            {/* Puntos Clave */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-4 border-t border-[#A45D41]/25">
              <div className="flex items-start gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-[#D48B6A] shrink-0 mt-1" />
                <span className="text-xs sm:text-sm font-light">
                  A solo 45 minutos de Medellín en el clima fresco de Santa Elena.
                </span>
              </div>
              <div className="flex items-start gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-[#D48B6A] shrink-0 mt-1" />
                <span className="text-xs sm:text-sm font-light">
                  Platos a la leña, asados, coffee breaks y opciones campestres.
                </span>
              </div>
              <div className="flex items-start gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-[#D48B6A] shrink-0 mt-1" />
                <span className="text-xs sm:text-sm font-light">
                  Pérgola cubierta y zonas verdes adaptables a dinámicas de grupo.
                </span>
              </div>
              <div className="flex items-start gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-[#D48B6A] shrink-0 mt-1" />
                <span className="text-xs sm:text-sm font-light">
                  Posibilidad de alojamiento en chalets para directivos y líderes.
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* ========================================================
            BLOQUE 2: NUESTROS EVENTOS (8 TIPOS EN GRILLA INTERACTIVA)
            ======================================================== */}
        <div className="flex flex-col gap-6 pt-4">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
            <div>
              <div className="flex items-center gap-2 mb-2">
                <span className="text-xs font-mono font-semibold text-[#D48B6A]">02</span>
                <span className="w-8 h-px bg-[#A45D41]/40" />
                <span className="text-xs font-mono uppercase tracking-[0.25em] text-[#D48B6A]">
                  Nuestros Eventos
                </span>
              </div>
              <h3 className="text-2xl sm:text-3xl md:text-4xl font-light tracking-wide">
                Elige el formato ideal para tu equipo
              </h3>
            </div>
            <span className="text-xs font-mono text-[#D48B6A] opacity-80">
              Haz clic en cualquier evento para cotizarlo directamente
            </span>
          </div>

          {/* Grilla de 8 Eventos */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-4">
            {eventTypes.map((event) => {
              const IconComp = event.icon;
              const isSelected = selectedEventId === event.id;

              return (
                <button
                  key={event.id}
                  onClick={() => setSelectedEventId(event.id)}
                  className={`p-4 sm:p-5 rounded-2xl text-left transition-all duration-300 border flex flex-col justify-between gap-3 cursor-pointer group relative overflow-hidden ${
                    isSelected
                      ? "bg-[#A45D41] text-[#F5F2ED] border-[#A45D41] shadow-xl scale-[1.02] ring-1 ring-[#D48B6A]/50"
                      : isLight
                      ? "bg-white/80 border-[#A45D41]/20 hover:border-[#A45D41]/50 hover:bg-white text-[#2A1B14]"
                      : "bg-[#140D0B]/80 border-[#A45D41]/20 hover:border-[#A45D41]/50 hover:bg-[#140D0B] text-[#F5F2ED]"
                  }`}
                >
                  <div className="flex items-center justify-between w-full">
                    <div
                      className={`w-9 h-9 rounded-xl flex items-center justify-center transition-colors ${
                        isSelected
                          ? "bg-white/20 text-white"
                          : "bg-[#A45D41]/20 text-[#D48B6A] group-hover:bg-[#A45D41] group-hover:text-white"
                      }`}
                    >
                      <IconComp className="w-4 h-4" />
                    </div>
                    <span
                      className={`text-[10px] font-mono tracking-widest uppercase ${
                        isSelected ? "text-white/80" : "text-[#D48B6A]"
                      }`}
                    >
                      {event.category}
                    </span>
                  </div>

                  <div>
                    <h4 className="text-base sm:text-lg font-medium leading-snug mb-1.5">
                      {event.title}
                    </h4>
                    <p
                      className={`text-xs font-light leading-relaxed line-clamp-3 ${
                        isSelected
                          ? "text-white/90"
                          : isLight
                          ? "text-[#2A1B14]/80"
                          : "text-[#F5F2ED]/75"
                      }`}
                    >
                      {event.desc}
                    </p>
                  </div>

                  <div
                    className={`pt-2 border-t text-[11px] font-mono flex items-center justify-between ${
                      isSelected
                        ? "border-white/20 text-white"
                        : "border-[#A45D41]/20 text-[#D48B6A]"
                    }`}
                  >
                    <span>{isSelected ? "Seleccionado ✓" : "Cotizar este evento"}</span>
                    <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-1" />
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* ========================================================
            BLOQUE 3: BANNER DE COTIZACIÓN RÁPIDA (WHATSAPP + CORREO)
            ======================================================== */}
        <div
          className={`p-6 sm:p-8 md:p-10 rounded-3xl border shadow-2xl relative overflow-hidden flex flex-col lg:flex-row lg:items-center justify-between gap-6 transition-colors ${
            isLight
              ? "bg-[#FFFFFF] border-[#A45D41]/30"
              : "bg-[#140D0B] border-[#A45D41]/40"
          }`}
        >
          {/* Luz difusa */}
          <div className="absolute top-0 right-0 w-80 h-80 bg-radial from-[#A45D41]/20 to-transparent blur-3xl pointer-events-none" />

          <div className="relative z-10 max-w-2xl">
            <span className="text-[10px] sm:text-xs font-mono uppercase tracking-[0.25em] text-[#D48B6A] block mb-1 font-semibold">
              Propuesta Personalizada
            </span>
            <h3 className="text-xl sm:text-2xl md:text-3xl font-light tracking-wide mb-2">
              ¿Listo para organizar tu evento de{" "}
              <span className="italic font-normal text-[#A45D41]">
                {selectedEvent.title}
              </span>
              ?
            </h3>
            <p className="text-xs sm:text-sm md:text-base font-light opacity-85 leading-relaxed">
              Comunícate con nuestro equipo corporativo. Cuéntanos la fecha estimada, el número de personas y tus requerimientos para enviarte una propuesta a la medida de tu presupuesto.
            </p>
          </div>

          <div className="relative z-10 flex flex-col sm:flex-row items-stretch sm:items-center gap-3 shrink-0">
            {/* Botón WhatsApp */}
            <button
              type="button"
              onClick={() => handleWhatsAppQuote()}
              className="py-3.5 px-6 rounded-2xl bg-[#25D366] hover:bg-[#20ba5a] text-[#121B12] text-xs sm:text-sm font-semibold uppercase tracking-[0.16em] transition-all duration-300 shadow-xl flex items-center justify-center gap-2.5 cursor-pointer hover:scale-[1.02] active:scale-95"
            >
              <MessageCircle className="w-4 h-4 fill-current" />
              <span>Cotizar por WhatsApp</span>
            </button>

            {/* Botón Correo */}
            <button
              type="button"
              onClick={() => handleEmailQuote()}
              className={`py-3.5 px-6 rounded-2xl border text-xs sm:text-sm font-semibold uppercase tracking-[0.16em] transition-all duration-300 shadow-md flex items-center justify-center gap-2.5 cursor-pointer hover:scale-[1.02] active:scale-95 ${
                isLight
                  ? "bg-[#FAF5EF] text-[#2A1B14] border-[#A45D41]/40 hover:bg-[#A45D41]/10"
                  : "bg-[#18110F] text-[#F5F2ED] border-[#A45D41]/40 hover:bg-[#A45D41]/20"
              }`}
            >
              <Mail className="w-4 h-4 text-[#D48B6A]" />
              <span>Enviar Correo</span>
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
