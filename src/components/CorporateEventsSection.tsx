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
  UtensilsCrossed,
  Flame,
  Wine,
  Layers,
  Palette,
  TreePine,
  Music,
  Camera,
  Hotel,
  Check,
  Clock,
  Sparkle,
} from "lucide-react";
import { usePreferences } from "@/context/PreferencesContext";
import WhatsAppIcon from "./WhatsAppIcon";

interface CorporateEventsSectionProps {
  onOpenBooking?: (details?: string) => void;
}

export default function CorporateEventsSection({
  onOpenBooking,
}: CorporateEventsSectionProps) {
  const { theme } = usePreferences();
  const isLight = theme === "light";

  // Pestaña activa del portafolio: 0: Eventos, 1: Gastronomía, 2: Bienestar, 3: Paquetes & Servicios
  const [activeTab, setActiveTab] = useState<number>(0);

  // Estados del cotizador rápido interactivo
  const [selectedEventTitle, setSelectedEventTitle] = useState<string>("Fiestas de fin de año");
  const [selectedMenuTitle, setSelectedMenuTitle] = useState<string>("Experiencia Brindemos Juntos ($65.000)");
  const [selectedPackageTitle, setSelectedPackageTitle] = useState<string>("Conexión Empresarial (Intermedio)");
  const [selectedStations, setSelectedStations] = useState<string[]>([
    "Estación de café y aromáticas",
  ]);

  // 1. Quiénes somos (definido en el layout editorial)

  // 2. Nuestros eventos (8 tipos)
  const eventTypes = [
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

  // 3. Experiencias gastronómicas
  const menus = [
    {
      id: "encuentro",
      title: "Experiencia Encuentro",
      price: "$45.000",
      badge: "Esencial",
      desc: "Dos proteínas a elección entre pollo, cerdo y res, acompañada de ensalada semidulce y suave puré de papa artesanal.",
      beverage: "Sin bebida incluida (adicional a la carta)",
      icon: UtensilsCrossed,
    },
    {
      id: "brindemos",
      title: "Experiencia Brindemos Juntos",
      price: "$65.000",
      badge: "Popular",
      desc: "Dos proteínas seleccionadas, ensalada semidulce y puré de papa, complementada con copa de sangría artesanal o cerveza helada.",
      beverage: "Incluye: Cerveza o copa de sangría de autor",
      icon: Wine,
    },
    {
      id: "tradicion",
      title: "Experiencia Tradición Paisa",
      price: "$95.000",
      badge: "Identidad",
      desc: "Auténtico banquete de fogón andino: chorizo artesanal, morcilla, costilla, chicharrón crocante, pierna de cerdo, patacones, arepa, papa salada y yuca al vapor.",
      beverage: "Incluye: Refajo tradicional de 20 onzas",
      icon: Flame,
    },
    {
      id: "fuego-pasion",
      title: "Experiencia Fuego y Pasión",
      price: "$120.000",
      badge: "Parrilla de Autor",
      desc: "Parrillada al barril de cortes selectos: chata de res, contramuslo de pollo, costilla braseada, cañón de cerdo, chicharrón, papa criolla dorada y maduro con queso.",
      beverage: "Incluye: Media de aguardiente por grupo",
      icon: Sparkles,
    },
  ];

  // 4. Estaciones gastronómicas adicionales
  const extraStations = [
    { name: "Barra de postres", desc: "Variedad de bocados dulces artesanales y repostería típica de Santa Elena." },
    { name: "Estación de café y aromáticas", desc: "Café de origen filtrado y aguas aromáticas con hierbas frescas del huerto." },
    { name: "Estación de migao", desc: "El tradicional migao antioqueño servido con queso campesino y chocolate espumoso." },
    { name: "Estación de quesos y charcutería", desc: "Selección de tablas con quesos madurados, jamones, frutos secos y aderezos." },
    { name: "Barra de sodas artesanales", desc: "Sodas saborizadas con frutas de la región, hierbabuena y cítricos naturales." },
    { name: "Estación de coctelería", desc: "Cócteles y mocktails preparados al instante por bartender profesional." },
  ];

  // 5. Experiencias de integración y bienestar (8 dinámicas)
  const wellnessActivities = [
    {
      title: "Sembrando juntos",
      tagline: "Crecimiento & Conexión",
      desc: "Siembra de plantas nativas como símbolo vivo de crecimiento empresarial y arraigo de equipo.",
      icon: TreePine,
    },
    {
      title: "Cocinando en equipo",
      tagline: "Creatividad & Colaboración",
      desc: "Retos gastronómicos grupales al rescoldo del fogón donde cada integrante aporta su sazón al plato.",
      icon: Flame,
    },
    {
      title: "Conexión natural",
      tagline: "Aire Puro & Vitalidad",
      desc: "Caminatas conscientes y actividades de contacto con el bosque de niebla y jardines de Santa Elena.",
      icon: Compass,
    },
    {
      title: "El arte de compartir",
      tagline: "Expresión & Taller",
      desc: "Talleres de pintura, barro y manualidades para canalizar la creatividad colectiva sin presiones.",
      icon: Palette,
    },
    {
      title: "Aromas que inspiran",
      tagline: "Sentidos & Estímulo",
      desc: "Experiencias sensoriales y catas guiadas con café especial, flores cultivadas en la región y chocolate.",
      icon: Coffee,
    },
    {
      title: "Talentos que brillan",
      tagline: "Diversión & Reconocimiento",
      desc: "Concursos dinámicos, juegos cooperativos de rol y momentos dedicados a celebrar los logros grupales.",
      icon: Award,
    },
    {
      title: "Reconectando",
      tagline: "Salud Emocional",
      desc: "Espacios de relajación guiada, reflexión y bienestar emocional para liberar el estrés acumulado.",
      icon: HeartHandshake,
    },
    {
      title: "Dejando huella",
      tagline: "Sostenibilidad",
      desc: "Actividades de responsabilidad ambiental y cuidado de la tierra que refuerzan el propósito corporativo.",
      icon: Sparkle,
    },
  ];

  // 7. Paquetes empresariales integrales (3 categorías)
  const packages = [
    {
      id: "esencia",
      name: "Esencia Empresarial",
      tier: "Básico",
      desc: "La base perfecta para encuentros prácticos con el inconfundible toque gastronómico y natural de Pazionart.",
      includes: [
        "Alimentación seleccionada (a elección entre los 4 menús)",
        "Montaje completo de mesas campestres de madera",
        "Decoración básica con elementos naturales",
        "Servicio personalizado a la mesa",
        "Música ambiental acorde a la jornada",
      ],
      priceNote: "Valor según menú elegido y número de asistentes.",
      highlight: false,
    },
    {
      id: "conexion",
      name: "Conexión Empresarial",
      tier: "Intermedio",
      desc: "Nuestra propuesta más solicitada para integraciones que combinan buena mesa, ambientación temática y dinámicas de grupo.",
      includes: [
        "Alimentación seleccionada (a elección entre los 4 menús)",
        "Bebida especial de bienvenida",
        "Decoración temática con flores frescas y madera",
        "Estación continua de café y aromáticas del huerto",
        "Espacio fotográfico (Photo Opportunity)",
        "1 Actividad dirigida de integración o bienestar",
      ],
      priceNote: "Cotización personalizada según tamaño del grupo.",
      highlight: true,
    },
    {
      id: "premium",
      name: "Experiencia Pazionart Premium",
      tier: "Todo Incluido · Alta Gama",
      desc: "Una vivencia corporativa de autor diseñada de punta a punta con los más altos estándares de hospitalidad y detalle.",
      includes: [
        "Experiencia gastronómica especial (Parrilla al barril o Tradición)",
        "Decoración personalizada con colores corporativos e iluminación cálida",
        "Cóctel de autor de bienvenida",
        "Barra de postres y bocados artesanales",
        "Música acústica en vivo (serenata / saxofón)",
        "Actividad empresarial vivencial dirigida",
        "Recordatorio artesanal para cada colaborador",
        "Cobertura fotográfica profesional del evento",
      ],
      priceNote: "Cotización exclusiva y a la medida de tu organización.",
      highlight: false,
    },
  ];

  // 8. Servicios complementarios
  const complementaryServices = [
    { title: "Hospedaje en Chalets", desc: "Alojamiento en los chalets Susurros, Aroma y Bruma para directivos o retiros.", icon: Hotel },
    { title: "Música en Vivo", desc: "Presentaciones con saxofonista, serenata, guitarra acústica o ensambles.", icon: Music },
    { title: "Sonido & Audiovisuales", desc: "Equipos de sonido, micrófonos inalámbricos, pantallas y proyección para reuniones.", icon: Briefcase },
    { title: "Transporte Privado", desc: "Coordinación de transporte especial puerta a puerta desde Medellín u Oriente.", icon: Compass },
    { title: "Acompañamiento Logístico", desc: "Asesoría permanente y anfitrión dedicado durante toda la jornada de tu evento.", icon: Sparkles },
    { title: "Fotografía Profesional", desc: "Registro audiovisual y fotográfico para las memorias y canales corporativos.", icon: Camera },
  ];

  // Toggle de estaciones seleccionadas
  const toggleStation = (stationName: string) => {
    setSelectedStations((prev) =>
      prev.includes(stationName)
        ? prev.filter((s) => s !== stationName)
        : [...prev, stationName]
    );
  };

  // Enviar cotización por WhatsApp con todos los datos seleccionados
  const handleWhatsAppQuote = () => {
    const stationsText =
      selectedStations.length > 0
        ? `\n- Estaciones adicionales de interés: ${selectedStations.join(", ")}`
        : "";

    const message = encodeURIComponent(
      `Hola Pazionart, me comunico de [Nombre de mi Empresa]. Deseamos solicitar información y cotización para un evento empresarial en Santa Elena:\n\n` +
      `• Tipo de evento: ${selectedEventTitle}\n` +
      `• Menú gastronómico sugerido: ${selectedMenuTitle}\n` +
      `• Paquete integral: ${selectedPackageTitle}${stationsText}\n` +
      `• Cantidad estimada de personas: [N° personas]\n` +
      `• Fecha tentativa: [Día / Mes / Año]\n\n` +
      `Quedamos atentos a su propuesta. ¡Muchas gracias!`
    );

    window.open(`https://wa.me/573505791093?text=${message}`, "_blank");
  };

  // Enviar cotización por correo
  const handleEmailQuote = () => {
    const stationsText =
      selectedStations.length > 0
        ? `\nEstaciones adicionales: ${selectedStations.join(", ")}`
        : "";

    const subject = encodeURIComponent(
      `Cotización Evento Empresarial (${selectedEventTitle}) - Pazionart`
    );
    const body = encodeURIComponent(
      `Hola equipo corporativo de Pazionart,\n\n` +
      `Me comunico de la empresa: [Nombre de la Empresa]\n` +
      `Contacto y teléfono: [Nombre / Celular]\n\n` +
      `Detalles para la cotización de nuestro evento en Santa Elena:\n` +
      `• Tipo de evento: ${selectedEventTitle}\n` +
      `• Menú gastronómico de interés: ${selectedMenuTitle}\n` +
      `• Paquete integral: ${selectedPackageTitle}${stationsText}\n` +
      `• Fecha tentativa: [Día / Mes / Año]\n` +
      `• Número aproximado de asistentes: [N° personas]\n` +
      `• Requerimientos especiales (transporte, chalets, sonido, etc.): [Detalles]\n\n` +
      `Agradecemos el envío de su propuesta formal y disponibilidad.\n\nAtentamente,\n[Nombre y Cargo]`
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
      {/* Velo difuso ambiental superior */}
      <div className="absolute top-0 left-0 right-0 h-32 md:h-48 bg-gradient-to-b from-[#1F1714]/85 via-[#18110F]/50 to-transparent pointer-events-none z-10" />
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-full max-w-6xl h-px bg-gradient-to-r from-transparent via-[#A45D41]/35 to-transparent blur-[1px] pointer-events-none z-20" />

      {/* Luces y brillos ambientales */}
      <div className="absolute -top-20 -right-20 w-96 h-96 bg-radial from-[#A45D41]/15 to-transparent blur-3xl pointer-events-none" />
      <div className="absolute top-1/2 -left-20 w-96 h-96 bg-radial from-[#D48B6A]/10 to-transparent blur-3xl pointer-events-none" />

      <div className="max-w-[1400px] mx-auto w-full relative z-20 flex flex-col gap-12 sm:gap-14 lg:gap-16 my-auto">
        {/* ========================================================
            CABECERA PRINCIPAL: IDENTIDAD & MANIFIESTO
            ======================================================== */}
        <div className="text-center max-w-4xl mx-auto">
          {/* Badge de Ubicación y Marca */}
          <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-[#140D0B]/85 text-[10px] sm:text-xs font-mono tracking-[0.25em] text-[#D48B6A] uppercase mb-4 border border-[#A45D41]/35 shadow-md">
            <MapPin className="w-3.5 h-3.5 text-[#A45D41]" />
            <span>Santa Elena · Medellín · Antioquia</span>
          </div>

          <h2 className="text-3xl sm:text-4xl md:text-5xl lg:text-6xl font-light tracking-[0.06em] uppercase font-sans mb-3 text-balance">
            Conexión{" "}
            <span className="italic font-normal text-[#A45D41]">Empresarial</span>
          </h2>

          <p className="text-xs sm:text-sm md:text-base font-mono tracking-[0.28em] text-[#D48B6A] uppercase mb-4 font-semibold">
            Portafolio de Eventos Empresariales
          </p>

          <p className="text-base sm:text-lg md:text-xl font-light leading-relaxed opacity-90 max-w-2xl mx-auto text-balance">
            “Conectamos personas, fortalecemos equipos y creamos momentos memorables.”
          </p>
        </div>

        {/* ========================================================
            BLOQUE 1: QUIÉNES SOMOS & LA PROPUESTA DE VALOR
            ======================================================== */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-stretch">
          {/* Fotografía Protagonista de la Pérgola y Zonas Exteriores */}
          <div className="lg:col-span-6 relative flex order-2 lg:order-1">
            <div className="relative w-full aspect-[16/11] sm:aspect-[4/3] lg:aspect-auto lg:h-full lg:min-h-[480px] rounded-3xl overflow-hidden border border-[#A45D41]/35 shadow-2xl group">
              <Image
                src="/images/restaurant/restaurante-velada-nocturna.jpg"
                alt="Espacios para eventos empresariales en Pazionart Santa Elena"
                fill
                priority
                sizes="(max-width: 1024px) 100vw, 50vw"
                className="object-cover group-hover:scale-105 transition-transform duration-700 ease-out"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#140D0B]/85 via-transparent to-transparent pointer-events-none" />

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
                      Diseñadas según tus metas y presupuesto
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Texto Editorial: 1. Quiénes somos */}
          <div className="lg:col-span-6 flex flex-col justify-between py-1 order-1 lg:order-2">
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

            {/* Puntos Clave de Ubicación & Estructura */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-4 border-t border-[#A45D41]/25">
              <div className="flex items-start gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-[#D48B6A] shrink-0 mt-1" />
                <span className="text-xs sm:text-sm font-light">
                  A solo 45 min de Medellín en el bosque templado de Santa Elena.
                </span>
              </div>
              <div className="flex items-start gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-[#D48B6A] shrink-0 mt-1" />
                <span className="text-xs sm:text-sm font-light">
                  Cocina a la leña, asados al barril, café de origen y menús campestres.
                </span>
              </div>
              <div className="flex items-start gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-[#D48B6A] shrink-0 mt-1" />
                <span className="text-xs sm:text-sm font-light">
                  Pérgola cubierta, mesas de madera y zonas verdes abiertas.
                </span>
              </div>
              <div className="flex items-start gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-[#D48B6A] shrink-0 mt-1" />
                <span className="text-xs sm:text-sm font-light">
                  Opción de hospedaje en chalets exclusivos para directivos y líderes.
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* ========================================================
            BARRA DE NAVEGACIÓN INTERACTIVA DE LOS 4 PILARES DEL DOSSIER
            ======================================================== */}
        <div className="flex flex-col gap-4">
          <div className="flex items-center justify-center">
            <div className="inline-flex flex-wrap items-center justify-center gap-2 p-1.5 rounded-2xl bg-[#140D0B]/80 border border-[#A45D41]/30 max-w-full">
              {[
                { idx: 0, label: "2. Nuestros Eventos (8)", icon: PartyPopper },
                { idx: 1, label: "3 & 4. Gastronomía & Estaciones", icon: UtensilsCrossed },
                { idx: 2, label: "5. Bienestar & Integración (8)", icon: HeartHandshake },
                { idx: 3, label: "6, 7 & 8. Paquetes & Servicios", icon: Layers },
              ].map((tab) => {
                const Icon = tab.icon;
                const isSelected = activeTab === tab.idx;
                return (
                  <button
                    key={tab.idx}
                    onClick={() => setActiveTab(tab.idx)}
                    className={`flex items-center gap-2 py-2 px-3.5 sm:px-4 rounded-xl text-xs font-mono uppercase tracking-wider transition-all duration-300 cursor-pointer ${
                      isSelected
                        ? "bg-[#A45D41] text-[#F5F2ED] font-semibold shadow-lg scale-[1.02]"
                        : "text-[#F5F2ED]/70 hover:text-[#F5F2ED] hover:bg-[#A45D41]/20"
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5 text-[#D48B6A]" />
                    <span>{tab.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* ========================================================
              CONTENIDO DE LA PESTAÑA 0: NUESTROS EVENTOS (8 TIPOS)
              ======================================================== */}
          {activeTab === 0 && (
            <div className="flex flex-col gap-6 pt-2 animate-fadeIn">
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
                <div>
                  <h3 className="text-2xl sm:text-3xl font-light tracking-wide">
                    Tipos de Eventos Empresariales
                  </h3>
                  <p className="text-xs sm:text-sm font-light opacity-80 mt-1">
                    Diseñados para cada momento del año y cada objetivo organizacional.
                  </p>
                </div>
                <span className="text-xs font-mono text-[#D48B6A] opacity-90">
                  Selecciona uno para incluirlo en tu cotización rápida ↓
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-4">
                {eventTypes.map((event) => {
                  const IconComp = event.icon;
                  const isSelected = selectedEventTitle === event.title;

                  return (
                    <button
                      key={event.id}
                      onClick={() => setSelectedEventTitle(event.title)}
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
                        <span>{isSelected ? "Seleccionado ✓" : "Elegir evento"}</span>
                        <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-1" />
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* ========================================================
              CONTENIDO DE LA PESTAÑA 1: GASTRONOMÍA & ESTACIONES
              ======================================================== */}
          {activeTab === 1 && (
            <div className="flex flex-col gap-10 pt-2 animate-fadeIn">
              {/* 3. Menús y Precios por Persona */}
              <div className="flex flex-col gap-5">
                <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
                  <div>
                    <h3 className="text-2xl sm:text-3xl font-light tracking-wide">
                      3. Experiencias Gastronómicas
                    </h3>
                    <p className="text-xs sm:text-sm font-light opacity-80 mt-0.5">
                      Valores por persona en pesos colombianos (COP), preparados al fuego y servidos en vajilla artesanal.
                    </p>
                  </div>
                  <span className="text-xs font-mono text-[#D48B6A]">
                    Selecciona tu menú para el cotizador ↓
                  </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                  {menus.map((m) => {
                    const isSelected = selectedMenuTitle.startsWith(m.title);
                    const MenuIcon = m.icon;

                    return (
                      <button
                        key={m.id}
                        onClick={() => setSelectedMenuTitle(`${m.title} (${m.price})`)}
                        className={`p-5 rounded-3xl text-left border transition-all duration-300 flex flex-col justify-between gap-4 cursor-pointer relative overflow-hidden ${
                          isSelected
                            ? "bg-[#A45D41] text-[#F5F2ED] border-[#A45D41] shadow-2xl scale-[1.02] ring-2 ring-[#D48B6A]"
                            : isLight
                            ? "bg-white border-[#A45D41]/25 hover:border-[#A45D41]/60 text-[#2A1B14] shadow-sm"
                            : "bg-[#140D0B]/85 border-[#A45D41]/25 hover:border-[#A45D41]/60 text-[#F5F2ED]"
                        }`}
                      >
                        <div>
                          <div className="flex items-center justify-between mb-3">
                            <span
                              className={`text-[10px] font-mono uppercase tracking-widest px-2.5 py-0.5 rounded-full ${
                                isSelected
                                  ? "bg-white/20 text-white"
                                  : "bg-[#A45D41]/20 text-[#D48B6A]"
                              }`}
                            >
                              {m.badge}
                            </span>
                            <MenuIcon className={`w-4 h-4 ${isSelected ? "text-white" : "text-[#D48B6A]"}`} />
                          </div>

                          <h4 className="text-lg font-medium leading-snug mb-1">
                            {m.title}
                          </h4>

                          <div className="text-2xl sm:text-3xl font-light tracking-tight font-sans my-2">
                            {m.price}{" "}
                            <span className="text-xs font-mono opacity-80">/ pers.</span>
                          </div>

                          <p
                            className={`text-xs font-light leading-relaxed mb-3 ${
                              isSelected ? "text-white/90" : "opacity-85"
                            }`}
                          >
                            {m.desc}
                          </p>
                        </div>

                        <div
                          className={`pt-3 border-t text-xs font-mono flex items-center justify-between ${
                            isSelected ? "border-white/25 text-white" : "border-[#A45D41]/25 text-[#D48B6A]"
                          }`}
                        >
                          <span className="text-[11px]">{m.beverage}</span>
                          <span>{isSelected ? "✓" : "+"}</span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 4. Estaciones Gastronómicas Adicionales */}
              <div className="flex flex-col gap-4 pt-4 border-t border-[#A45D41]/25">
                <div>
                  <h3 className="text-xl sm:text-2xl font-light tracking-wide">
                    4. Estaciones Gastronómicas Adicionales
                  </h3>
                  <p className="text-xs sm:text-sm font-light opacity-80 mt-0.5">
                    Permiten personalizar la experiencia de tu equipo y elevar cada momento de la jornada.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
                  {extraStations.map((st) => {
                    const isChecked = selectedStations.includes(st.name);
                    return (
                      <div
                        key={st.name}
                        onClick={() => toggleStation(st.name)}
                        className={`p-4 rounded-2xl border transition-all duration-300 flex items-start gap-3.5 cursor-pointer ${
                          isChecked
                            ? "bg-[#A45D41]/20 border-[#A45D41] shadow-md"
                            : isLight
                            ? "bg-white/70 border-[#A45D41]/20 hover:border-[#A45D41]/45"
                            : "bg-[#140D0B]/60 border-[#A45D41]/20 hover:border-[#A45D41]/45"
                        }`}
                      >
                        <div
                          className={`w-6 h-6 rounded-lg flex items-center justify-center shrink-0 mt-0.5 transition-colors ${
                            isChecked
                              ? "bg-[#A45D41] text-white"
                              : "border border-[#A45D41]/40 text-transparent"
                          }`}
                        >
                          <Check className="w-3.5 h-3.5" />
                        </div>
                        <div>
                          <h5 className="text-sm font-medium leading-snug mb-0.5">
                            {st.name}
                          </h5>
                          <p className="text-xs font-light opacity-80 leading-relaxed">
                            {st.desc}
                          </p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* ========================================================
              CONTENIDO DE LA PESTAÑA 2: BIENESTAR & INTEGRACIÓN (8)
              ======================================================== */}
          {activeTab === 2 && (
            <div className="flex flex-col gap-6 pt-2 animate-fadeIn">
              <div>
                <h3 className="text-2xl sm:text-3xl font-light tracking-wide">
                  5. Experiencias de Integración y Bienestar
                </h3>
                <p className="text-xs sm:text-sm font-light opacity-80 mt-1 max-w-3xl">
                  Dinámicas vivenciales guiadas en contacto con el bosque andino, diseñadas para desconectar de la rutina y reconectar con el propósito colectivo.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {wellnessActivities.map((act) => {
                  const ActIcon = act.icon;
                  return (
                    <div
                      key={act.title}
                      className={`p-5 rounded-2xl border transition-all duration-300 flex flex-col justify-between gap-3 ${
                        isLight
                          ? "bg-white/80 border-[#A45D41]/20 hover:border-[#A45D41]/50 shadow-sm"
                          : "bg-[#140D0B]/80 border-[#A45D41]/20 hover:border-[#A45D41]/50"
                      }`}
                    >
                      <div>
                        <div className="flex items-center justify-between mb-3">
                          <div className="w-9 h-9 rounded-xl bg-[#A45D41]/20 text-[#D48B6A] flex items-center justify-center">
                            <ActIcon className="w-4 h-4" />
                          </div>
                          <span className="text-[10px] font-mono tracking-widest uppercase text-[#D48B6A]">
                            {act.tagline}
                          </span>
                        </div>

                        <h4 className="text-base sm:text-lg font-medium leading-snug mb-1.5">
                          {act.title}
                        </h4>

                        <p className="text-xs font-light opacity-85 leading-relaxed">
                          {act.desc}
                        </p>
                      </div>

                      <div className="pt-2 border-t border-[#A45D41]/20 flex items-center gap-1.5 text-[11px] font-mono text-[#D48B6A]">
                        <Sparkles className="w-3 h-3" />
                        <span>Disponible para grupos</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* ========================================================
              CONTENIDO DE LA PESTAÑA 3: PAQUETES, DECORACIÓN & SERVICIOS
              ======================================================== */}
          {activeTab === 3 && (
            <div className="flex flex-col gap-10 pt-2 animate-fadeIn">
              {/* 7. Paquetes Empresariales Integrales */}
              <div className="flex flex-col gap-5">
                <div>
                  <h3 className="text-2xl sm:text-3xl font-light tracking-wide">
                    7. Paquetes Empresariales Integrales
                  </h3>
                  <p className="text-xs sm:text-sm font-light opacity-80 mt-0.5">
                    Tres categorías independientes del menú gastronómico seleccionado, adaptadas a distintos alcances.
                  </p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                  {packages.map((pkg) => {
                    const isSelected = selectedPackageTitle.includes(pkg.name);
                    return (
                      <div
                        key={pkg.id}
                        onClick={() => setSelectedPackageTitle(`${pkg.name} (${pkg.tier})`)}
                        className={`p-6 sm:p-7 rounded-3xl border transition-all duration-300 flex flex-col justify-between gap-6 cursor-pointer relative overflow-hidden ${
                          isSelected
                            ? "bg-[#201410] border-[#A45D41] shadow-2xl ring-2 ring-[#D48B6A]"
                            : pkg.highlight
                            ? "bg-[#18110F] border-[#A45D41]/50 shadow-xl"
                            : isLight
                            ? "bg-white border-[#A45D41]/25 hover:border-[#A45D41]/50 shadow-sm"
                            : "bg-[#140D0B]/85 border-[#A45D41]/25 hover:border-[#A45D41]/50"
                        }`}
                      >
                        {pkg.highlight && (
                          <div className="absolute top-0 right-0 bg-[#A45D41] text-[#F5F2ED] text-[10px] font-mono uppercase tracking-widest px-4 py-1 rounded-bl-2xl font-semibold">
                            Recomendado
                          </div>
                        )}

                        <div>
                          <span className="text-[10px] font-mono tracking-widest uppercase text-[#D48B6A] block mb-1 font-semibold">
                            {pkg.tier}
                          </span>
                          <h4 className="text-xl sm:text-2xl font-light tracking-wide mb-2">
                            {pkg.name}
                          </h4>
                          <p className="text-xs sm:text-sm font-light opacity-85 leading-relaxed mb-4">
                            {pkg.desc}
                          </p>

                          <div className="space-y-2 pt-3 border-t border-[#A45D41]/25">
                            {pkg.includes.map((item, i) => (
                              <div key={i} className="flex items-start gap-2.5">
                                <Check className="w-3.5 h-3.5 text-[#D48B6A] shrink-0 mt-0.5" />
                                <span className="text-xs font-light leading-relaxed opacity-90">
                                  {item}
                                </span>
                              </div>
                            ))}
                          </div>
                        </div>

                        <div className="pt-4 border-t border-[#A45D41]/25 flex items-center justify-between text-xs font-mono">
                          <span className="text-[11px] opacity-75">{pkg.priceNote}</span>
                          <span className="text-[#D48B6A] font-semibold">
                            {isSelected ? "Seleccionado ✓" : "Elegir"}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* 6. Decoración & 8. Servicios Complementarios */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 pt-4 border-t border-[#A45D41]/25">
                {/* 6. Decoración */}
                <div className="lg:col-span-5 flex flex-col justify-center">
                  <div className="flex items-center gap-2 mb-2">
                    <Palette className="w-4 h-4 text-[#D48B6A]" />
                    <span className="text-xs font-mono uppercase tracking-[0.25em] text-[#D48B6A]">
                      6. Decoración & Ambientación
                    </span>
                  </div>
                  <h4 className="text-xl sm:text-2xl font-light tracking-wide mb-3">
                    Inspirada en la naturaleza y el aprovechamiento responsable
                  </h4>
                  <p className="text-xs sm:text-sm font-light opacity-85 leading-relaxed mb-4">
                    Nuestra propuesta estética integra arreglos florales de Santa Elena, centros de mesa rústicos, iluminación cálida de guirnaldas y bombillos Edison, paredes fotográficas temáticas, letreros de bienvenida artesanales y personalización con los colores y la marca de cada empresa.
                  </p>
                </div>

                {/* 8. Servicios Complementarios */}
                <div className="lg:col-span-7">
                  <div className="flex items-center gap-2 mb-3">
                    <Sparkles className="w-4 h-4 text-[#D48B6A]" />
                    <span className="text-xs font-mono uppercase tracking-[0.25em] text-[#D48B6A]">
                      8. Servicios Complementarios
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {complementaryServices.map((srv) => {
                      const SrvIcon = srv.icon;
                      return (
                        <div
                          key={srv.title}
                          className={`p-3.5 rounded-2xl border flex items-start gap-3 ${
                            isLight
                              ? "bg-white/70 border-[#A45D41]/20"
                              : "bg-[#140D0B]/60 border-[#A45D41]/20"
                          }`}
                        >
                          <div className="w-8 h-8 rounded-lg bg-[#A45D41]/20 text-[#D48B6A] flex items-center justify-center shrink-0 mt-0.5">
                            <SrvIcon className="w-4 h-4" />
                          </div>
                          <div>
                            <h5 className="text-xs font-medium leading-snug mb-0.5">
                              {srv.title}
                            </h5>
                            <p className="text-[11px] font-light opacity-80 leading-relaxed">
                              {srv.desc}
                            </p>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* ========================================================
            BLOQUE 3: BANNER DE COTIZACIÓN RÁPIDA (INTERACTIVO)
            ======================================================== */}
        <div
          className={`p-6 sm:p-8 md:p-10 rounded-3xl border shadow-2xl relative overflow-hidden flex flex-col lg:flex-row lg:items-center justify-between gap-6 transition-colors ${
            isLight
              ? "bg-[#FFFFFF] border-[#A45D41]/35"
              : "bg-[#140D0B] border-[#A45D41]/45"
          }`}
        >
          {/* Luz difusa */}
          <div className="absolute top-0 right-0 w-80 h-80 bg-radial from-[#A45D41]/20 to-transparent blur-3xl pointer-events-none" />

          <div className="relative z-10 max-w-2xl">
            <span className="text-[10px] sm:text-xs font-mono uppercase tracking-[0.25em] text-[#D48B6A] block mb-1 font-semibold">
              Cotizador & Propuesta Personalizada
            </span>
            <h3 className="text-xl sm:text-2xl md:text-3xl font-light tracking-wide mb-2">
              Cotiza tu evento:{" "}
              <span className="italic font-normal text-[#A45D41]">
                {selectedEventTitle}
              </span>
            </h3>

            {/* Resumen dinámico seleccionado */}
            <div className="flex flex-wrap items-center gap-2 my-2 text-xs font-mono">
              <span className="px-2.5 py-1 rounded-lg bg-[#A45D41]/20 text-[#D48B6A] border border-[#A45D41]/30">
                🍽️ {selectedMenuTitle}
              </span>
              <span className="px-2.5 py-1 rounded-lg bg-[#A45D41]/20 text-[#D48B6A] border border-[#A45D41]/30">
                📦 {selectedPackageTitle}
              </span>
              {selectedStations.length > 0 && (
                <span className="px-2.5 py-1 rounded-lg bg-[#A45D41]/20 text-[#D48B6A] border border-[#A45D41]/30">
                  ✨ {selectedStations.length} estación(es)
                </span>
              )}
            </div>

            <p className="text-xs sm:text-sm font-light opacity-85 leading-relaxed mt-1">
              Envía tu solicitud con un clic a nuestro equipo comercial corporativo para recibir la propuesta económica formal adaptada al número de asistentes y requerimientos de tu organización.
            </p>
          </div>

          <div className="relative z-10 flex flex-col sm:flex-row items-stretch sm:items-center gap-3 shrink-0">
            {/* Botón WhatsApp con Cotización Estructurada */}
            <button
              type="button"
              onClick={handleWhatsAppQuote}
              className="py-3.5 px-6 rounded-2xl bg-[#25D366] hover:bg-[#20ba5a] text-[#121B12] text-xs sm:text-sm font-semibold uppercase tracking-[0.16em] transition-all duration-300 shadow-xl flex items-center justify-center gap-2.5 cursor-pointer hover:scale-[1.02] active:scale-95"
            >
              <WhatsAppIcon className="w-4 h-4 shrink-0" />
              <span>Cotizar por WhatsApp</span>
            </button>

            {/* Botón Correo Formal */}
            <button
              type="button"
              onClick={handleEmailQuote}
              className={`py-3.5 px-6 rounded-2xl border text-xs sm:text-sm font-semibold uppercase tracking-[0.16em] transition-all duration-300 shadow-md flex items-center justify-center gap-2.5 cursor-pointer hover:scale-[1.02] active:scale-95 ${
                isLight
                  ? "bg-[#FAF5EF] text-[#2A1B14] border-[#A45D41]/40 hover:bg-[#A45D41]/10"
                  : "bg-[#18110F] text-[#F5F2ED] border-[#A45D41]/40 hover:bg-[#A45D41]/20"
              }`}
            >
              <Mail className="w-4 h-4 text-[#D48B6A]" />
              <span>Cotizar por Correo</span>
            </button>
          </div>
        </div>

        {/* ========================================================
            BLOQUE 10: MENSAJE DE CIERRE COMERCIAL
            ======================================================== */}
        <div className="text-center max-w-3xl mx-auto pt-6 border-t border-[#A45D41]/25">
          <blockquote className="text-base sm:text-lg md:text-xl font-light italic leading-relaxed opacity-95 mb-4 text-balance">
            “Las grandes empresas se construyen con grandes personas. En Pazionart queremos ser parte de esos momentos en los que tu empresa celebra sus logros, agradece a sus colaboradores, fortalece sus vínculos y renueva sus sueños.”
          </blockquote>
          <p className="text-xs sm:text-sm font-mono uppercase tracking-[0.25em] text-[#D48B6A] font-semibold">
            Más que un evento, una experiencia para recordar.
          </p>
          <span className="text-[11px] font-mono opacity-70 block mt-1">
            Pazionart Restaurante & Chalets · Naturaleza, gastronomía y conexión humana.
          </span>
        </div>
      </div>
    </section>
  );
}
