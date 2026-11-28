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
  const { theme, lang } = usePreferences();
  const isLight = theme === "light";
  const isEn = lang === "en";

  // Pestaña activa del portafolio: 0: Eventos, 1: Gastronomía, 2: Bienestar, 3: Paquetes & Servicios
  const [activeTab, setActiveTab] = useState<number>(0);

  // Estados del cotizador rápido interactivo (IDs estables para cambiar de idioma sin perder selección)
  const [selectedEventId, setSelectedEventId] = useState<string>("fin-de-ano");
  const [selectedMenuId, setSelectedMenuId] = useState<string>("brindemos");
  const [selectedPackageId, setSelectedPackageId] = useState<string>("conexion");
  const [selectedStationIds, setSelectedStationIds] = useState<string[]>(["cafe"]);

  // 2. Nuestros eventos (8 tipos)
  const eventTypes = [
    {
      id: "fin-de-ano",
      title: isEn ? "Year-End Celebrations" : "Fiestas de fin de año",
      category: isEn ? "Celebration & Closing" : "Celebración & Cierre",
      desc: isEn
        ? "Memorable celebrations featuring traditional wood-fired cuisine, festive ambiance, live music, and a toast honoring your team's achievements."
        : "Celebraciones memorables con cocina tradicional a la leña, ambientación festiva, música en vivo y brindis para honrar los logros y el esfuerzo de todo el año.",
      icon: PartyPopper,
    },
    {
      id: "integraciones",
      title: isEn ? "Team-Building Retreats" : "Integraciones empresariales",
      category: isEn ? "Team Building & Cohesion" : "Team Building & Cohesión",
      desc: isEn
        ? "Open-air activities and group dynamics surrounded by Andean greenery to strengthen bonds, build trust, and break away from office routine."
        : "Actividades al aire libre y dinámicas de grupo en medio de la vegetación andina para estrechar lazos, afianzar la confianza y salir de la rutina laboral.",
      icon: Users,
    },
    {
      id: "premiaciones",
      title: isEn ? "Awards & Recognition Nights" : "Premiaciones y reconocimientos",
      category: isEn ? "Recognition & Merit" : "Reconocimiento & Mérito",
      desc: isEn
        ? "Special gatherings to celebrate your organization's talent and dedication in a warm, refined atmosphere with personalized culinary service."
        : "Veladas especiales para exaltar el talento y la dedicación de tu organización en una atmósfera sobria, cálida y con atención gastronómica personalizada.",
      icon: Award,
    },
    {
      id: "capacitaciones",
      title: isEn ? "Workshops & Offsite Meetings" : "Capacitaciones y reuniones",
      category: isEn ? "Learning & Focus" : "Aprendizaje & Enfoque",
      desc: isEn
        ? "Offsite workdays that spark creativity, strategic thinking, and deep focus amidst the calm of the forest."
        : "Jornadas de trabajo fuera de la oficina que estimulan la creatividad, el pensamiento estratégico y la concentración en medio de la serenidad del bosque.",
      icon: GraduationCap,
    },
    {
      id: "bienestar",
      title: isEn ? "Workplace Wellness Days" : "Jornadas de bienestar laboral",
      category: isEn ? "Mental Health & Connection" : "Salud Mental & Conexión",
      desc: isEn
        ? "Conscious pauses to recharge vital energy: nature immersion, screen-free connection, mindfulness dynamics, and nourishing food."
        : "Pausas conscientes para recargar energía vital: contacto con la naturaleza, desconexión de pantallas, dinámicas de calma y alimentación sana y reconfortante.",
      icon: HeartHandshake,
    },
    {
      id: "aniversarios",
      title: isEn ? "Company Anniversaries" : "Aniversarios empresariales",
      category: isEn ? "Milestones & Legacy" : "Hitos & Trayectoria",
      desc: isEn
        ? "Commemorate your company's journey and growth, tailoring every detail around your culture and values."
        : "Conmemoración de la trayectoria y crecimiento de la compañía, diseñando cada detalle según la cultura y los valores de tu organización.",
      icon: CalendarCheck,
    },
    {
      id: "desayunos",
      title: isEn ? "Business Breakfasts" : "Desayunos de trabajo",
      category: isEn ? "Networking & Morning Start" : "Networking & Comienzo de Día",
      desc: isEn
        ? "Morning sessions featuring single-origin Colombian coffee, artisanal bakery, and traditional dishes to start the day closing deals and setting goals."
        : "Encuentros matutinos con café especial de origen, panadería artesanal y opciones tradicionales para comenzar el día cerrando acuerdos y trazando metas.",
      icon: Coffee,
    },
    {
      id: "directivos",
      title: isEn ? "Executive Summits" : "Encuentros directivos",
      category: isEn ? "Strategy & Leadership" : "Estrategia & Liderazgo",
      desc: isEn
        ? "High-privacy retreat spaces where leadership teams and boards can shape strategy in complete comfort and discretion."
        : "Espacios de alta confidencialidad y retiro donde líderes y comités directivos pueden debatir el rumbo estratégico con absoluta privacidad y confort.",
      icon: Compass,
    },
  ];

  // 3. Experiencias gastronómicas
  const menus = [
    {
      id: "encuentro",
      title: isEn ? "Encounter Experience" : "Experiencia Encuentro",
      price: "$45.000",
      badge: isEn ? "Essential" : "Esencial",
      desc: isEn
        ? "Choice of two proteins (chicken, pork, or beef), served with semi-sweet garden salad and creamy handcrafted mashed potatoes."
        : "Dos proteínas a elección entre pollo, cerdo y res, acompañada de ensalada semidulce y suave puré de papa artesanal.",
      beverage: isEn ? "Beverage not included (available à la carte)" : "Sin bebida incluida (adicional a la carta)",
      icon: UtensilsCrossed,
    },
    {
      id: "brindemos",
      title: isEn ? "Toast Together Experience" : "Experiencia Brindemos Juntos",
      price: "$65.000",
      badge: isEn ? "Popular" : "Popular",
      desc: isEn
        ? "Two selected proteins, semi-sweet salad, and mashed potatoes, paired with a glass of house sangria or chilled beer."
        : "Dos proteínas seleccionadas, ensalada semidulce y puré de papa, complementada con copa de sangría artesanal o cerveza helada.",
      beverage: isEn ? "Includes: Chilled beer or house sangria" : "Incluye: Cerveza o copa de sangría de autor",
      icon: Wine,
    },
    {
      id: "tradicion",
      title: isEn ? "Paisa Tradition Experience" : "Experiencia Tradición Paisa",
      price: "$95.000",
      badge: isEn ? "Heritage" : "Identidad",
      desc: isEn
        ? "Authentic Andean hearth feast: artisanal chorizo, morcilla, ribs, crispy pork belly, roast pork leg, patacones, arepa, salted potatoes, and steamed cassava."
        : "Auténtico banquete de fogón andino: chorizo artesanal, morcilla, costilla, chicharrón crocante, pierna de cerdo, patacones, arepa, papa salada y yuca al vapor.",
      beverage: isEn ? "Includes: Traditional 20 oz Refajo" : "Incluye: Refajo tradicional de 20 onzas",
      icon: Flame,
    },
    {
      id: "fuego-pasion",
      title: isEn ? "Fire & Passion Experience" : "Experiencia Fuego y Pasión",
      price: "$120.000",
      badge: isEn ? "Signature Grill" : "Parrilla de Autor",
      desc: isEn
        ? "Barrel-smoked prime cuts: beef strip loin, boneless chicken thigh, braised ribs, pork loin, crispy pork belly, golden criolla potatoes, and sweet plantain with cheese."
        : "Parrillada al barril de cortes selectos: chata de res, contramuslo de pollo, costilla braseada, cañón de cerdo, chicharrón, papa criolla dorada y maduro con queso.",
      beverage: isEn ? "Includes: Half bottle of Aguardiente per group" : "Incluye: Media de aguardiente por grupo",
      icon: Sparkles,
    },
  ];

  // 4. Estaciones gastronómicas adicionales
  const extraStations = [
    {
      id: "postres",
      name: isEn ? "Dessert Bar" : "Barra de postres",
      desc: isEn
        ? "Assortment of handcrafted sweet bites and traditional Santa Elena pastries."
        : "Variedad de bocados dulces artesanales y repostería típica de Santa Elena.",
    },
    {
      id: "cafe",
      name: isEn ? "Coffee & Herbal Tea Station" : "Estación de café y aromáticas",
      desc: isEn
        ? "Freshly brewed single-origin coffee and herbal infusions from our garden."
        : "Café de origen filtrado y aguas aromáticas con hierbas frescas del huerto.",
    },
    {
      id: "migao",
      name: isEn ? "Traditional Migao Station" : "Estación de migao",
      desc: isEn
        ? "Classic Antioquian migao served with farm cheese and frothy hot chocolate."
        : "El tradicional migao antioqueño servido con queso campesino y chocolate espumoso.",
    },
    {
      id: "quesos",
      name: isEn ? "Cheese & Charcuterie Grazing Table" : "Estación de quesos y charcutería",
      desc: isEn
        ? "Curated boards of aged cheeses, cured meats, nuts, and house preserves."
        : "Selección de tablas con quesos madurados, jamones, frutos secos y aderezos.",
    },
    {
      id: "sodas",
      name: isEn ? "Artisanal Soda Bar" : "Barra de sodas artesanales",
      desc: isEn
        ? "Sparkling sodas infused with regional fruits, fresh mint, and natural citrus."
        : "Sodas saborizadas con frutas de la región, hierbabuena y cítricos naturales.",
    },
    {
      id: "cocteleria",
      name: isEn ? "Craft Cocktail Station" : "Estación de coctelería",
      desc: isEn
        ? "Signature cocktails and mocktails mixed live by a professional bartender."
        : "Cócteles y mocktails preparados al instante por bartender profesional.",
    },
  ];

  // 5. Experiencias de integración y bienestar (8 dinámicas)
  const wellnessActivities = [
    {
      title: isEn ? "Planting Together" : "Sembrando juntos",
      tagline: isEn ? "Growth & Connection" : "Crecimiento & Conexión",
      desc: isEn
        ? "Planting native species as a living symbol of shared growth and team roots."
        : "Siembra de plantas nativas como símbolo vivo de crecimiento empresarial y arraigo de equipo.",
      icon: TreePine,
    },
    {
      title: isEn ? "Cooking as a Team" : "Cocinando en equipo",
      tagline: isEn ? "Creativity & Collaboration" : "Creatividad & Colaboración",
      desc: isEn
        ? "Collaborative culinary challenges around the hearth where everyone brings their own touch."
        : "Retos gastronómicos grupales al rescoldo del fogón donde cada integrante aporta su sazón al plato.",
      icon: Flame,
    },
    {
      title: isEn ? "Natural Connection" : "Conexión natural",
      tagline: isEn ? "Pure Air & Vitality" : "Aire Puro & Vitalidad",
      desc: isEn
        ? "Mindful walks and outdoor grounding across the cloud forest and gardens of Santa Elena."
        : "Caminatas conscientes y actividades de contacto con el bosque de niebla y jardines de Santa Elena.",
      icon: Compass,
    },
    {
      title: isEn ? "The Art of Sharing" : "El arte de compartir",
      tagline: isEn ? "Expression & Workshop" : "Expresión & Taller",
      desc: isEn
        ? "Painting, clay, and craft workshops designed to channel collective creativity without pressure."
        : "Talleres de pintura, barro y manualidades para canalizar la creatividad colectiva sin presiones.",
      icon: Palette,
    },
    {
      title: isEn ? "Inspiring Aromas" : "Aromas que inspiran",
      tagline: isEn ? "Senses & Awakening" : "Sentidos & Estímulo",
      desc: isEn
        ? "Guided sensory tastings featuring specialty coffee, locally grown flowers, and cacao."
        : "Experiencias sensoriales y catas guiadas con café especial, flores cultivadas en la región y chocolate.",
      icon: Coffee,
    },
    {
      title: isEn ? "Shining Talents" : "Talentos que brillan",
      tagline: isEn ? "Joy & Recognition" : "Diversión & Reconocimiento",
      desc: isEn
        ? "Dynamic contests, cooperative role-play games, and moments dedicated to celebrating team wins."
        : "Concursos dinámicos, juegos cooperativos de rol y momentos dedicados a celebrar los logros grupales.",
      icon: Award,
    },
    {
      title: isEn ? "Reconnecting Within" : "Reconectando",
      tagline: isEn ? "Emotional Well-Being" : "Salud Emocional",
      desc: isEn
        ? "Guided relaxation, reflection, and emotional wellness sessions to release accumulated stress."
        : "Espacios de relajación guiada, reflexión y bienestar emocional para liberar el estrés acumulado.",
      icon: HeartHandshake,
    },
    {
      title: isEn ? "Leaving a Positive Footprint" : "Dejando huella",
      tagline: isEn ? "Sustainability" : "Sostenibilidad",
      desc: isEn
        ? "Environmental stewardship activities that reinforce corporate purpose and care for the land."
        : "Actividades de responsabilidad ambiental y cuidado de la tierra que refuerzan el propósito corporativo.",
      icon: Sparkle,
    },
  ];

  // 7. Paquetes empresariales integrales (3 categorías)
  const packages = [
    {
      id: "esencia",
      name: isEn ? "Corporate Essence" : "Esencia Empresarial",
      tier: isEn ? "Essential" : "Básico",
      desc: isEn
        ? "The ideal foundation for practical gatherings with Pazionart's signature culinary and natural touch."
        : "La base perfecta para encuentros prácticos con el inconfundible toque gastronómico y natural de Pazionart.",
      includes: isEn
        ? [
            "Selected meal (choice among the 4 culinary menus)",
            "Full setup of rustic wooden dining tables",
            "Essential botanical table styling",
            "Personalized table service",
            "Curated background music for the session",
          ]
        : [
            "Alimentación seleccionada (a elección entre los 4 menús)",
            "Montaje completo de mesas campestres de madera",
            "Decoración básica con elementos naturales",
            "Servicio personalizado a la mesa",
            "Música ambiental acorde a la jornada",
          ],
      priceNote: isEn
        ? "Priced per chosen menu and group size."
        : "Valor según menú elegido y número de asistentes.",
      highlight: false,
    },
    {
      id: "conexion",
      name: isEn ? "Corporate Connection" : "Conexión Empresarial",
      tier: isEn ? "Intermediate" : "Intermedio",
      desc: isEn
        ? "Our most requested package for team gatherings combining fine countryside dining, themed styling, and group activities."
        : "Nuestra propuesta más solicitada para integraciones que combinan buena mesa, ambientación temática y dinámicas de grupo.",
      includes: isEn
        ? [
            "Selected meal (choice among the 4 culinary menus)",
            "Signature welcome drink",
            "Themed styling with fresh flowers and natural wood",
            "Continuous specialty coffee & herbal infusion station",
            "Dedicated Photo Opportunity spot",
            "1 Guided team-building or wellness activity",
          ]
        : [
            "Alimentación seleccionada (a elección entre los 4 menús)",
            "Bebida especial de bienvenida",
            "Decoración temática con flores frescas y madera",
            "Estación continua de café y aromáticas del huerto",
            "Espacio fotográfico (Photo Opportunity)",
            "1 Actividad dirigida de integración o bienestar",
          ],
      priceNote: isEn
        ? "Custom quote tailored to your group size."
        : "Cotización personalizada según tamaño del grupo.",
      highlight: true,
    },
    {
      id: "premium",
      name: isEn ? "Pazionart Premium Experience" : "Experiencia Pazionart Premium",
      tier: isEn ? "All-Inclusive · High-End" : "Todo Incluido · Alta Gama",
      desc: isEn
        ? "A bespoke end-to-end corporate experience crafted to the highest standards of hospitality and detail."
        : "Una vivencia corporativa de autor diseñada de punta a punta con los más altos estándares de hospitalidad y detalle.",
      includes: isEn
        ? [
            "Signature culinary feast (Barrel Grill or Paisa Tradition)",
            "Custom brand-colored styling & warm Edison lighting",
            "Handcrafted welcome cocktail",
            "Artisanal dessert & pastry grazing bar",
            "Live acoustic music (saxophone / serenade)",
            "Guided experiential corporate activity",
            "Handcrafted keepsake gift for every team member",
            "Professional event photography coverage",
          ]
        : [
            "Experiencia gastronómica especial (Parrilla al barril o Tradición)",
            "Decoración personalizada con colores corporativos e iluminación cálida",
            "Cóctel de autor de bienvenida",
            "Barra de postres y bocados artesanales",
            "Música acústica en vivo (serenata / saxofón)",
            "Actividad empresarial vivencial dirigida",
            "Recordatorio artesanal para cada colaborador",
            "Cobertura fotográfica profesional del evento",
          ],
      priceNote: isEn
        ? "Exclusive bespoke proposal for your organization."
        : "Cotización exclusiva y a la medida de tu organización.",
      highlight: false,
    },
  ];

  // 8. Servicios complementarios
  const complementaryServices = [
    {
      title: isEn ? "Chalet Lodging" : "Hospedaje en Chalets",
      desc: isEn
        ? "Overnight stays in Susurros, Aroma, and Bruma chalets for executives or multi-day retreats."
        : "Alojamiento en los chalets Susurros, Aroma y Bruma para directivos o retiros.",
      icon: Hotel,
    },
    {
      title: isEn ? "Live Music" : "Música en Vivo",
      desc: isEn
        ? "Performances featuring saxophonist, serenade, acoustic guitar, or live ensembles."
        : "Presentaciones con saxofonista, serenata, guitarra acústica o ensambles.",
      icon: Music,
    },
    {
      title: isEn ? "Sound & AV Equipment" : "Sonido & Audiovisuales",
      desc: isEn
        ? "Audio systems, wireless microphones, screens, and projection for presentations."
        : "Equipos de sonido, micrófonos inalámbricos, pantallas y proyección para reuniones.",
      icon: Briefcase,
    },
    {
      title: isEn ? "Private Shuttle" : "Transporte Privado",
      desc: isEn
        ? "Door-to-door group transportation coordinated from Medellín or Eastern Antioquia."
        : "Coordinación de transporte especial puerta a puerta desde Medellín u Oriente.",
      icon: Compass,
    },
    {
      title: isEn ? "Dedicated Event Host" : "Acompañamiento Logístico",
      desc: isEn
        ? "End-to-end planning guidance and a dedicated on-site host throughout your event."
        : "Asesoría permanente y anfitrión dedicado durante toda la jornada de tu evento.",
      icon: Sparkles,
    },
    {
      title: isEn ? "Professional Photography" : "Fotografía Profesional",
      desc: isEn
        ? "Photo and video coverage capturing memories for your corporate channels."
        : "Registro audiovisual y fotográfico para las memorias y canales corporativos.",
      icon: Camera,
    },
  ];

  const selectedEvent = eventTypes.find((e) => e.id === selectedEventId) || eventTypes[0];
  const selectedMenu = menus.find((m) => m.id === selectedMenuId) || menus[1];
  const selectedPkg = packages.find((p) => p.id === selectedPackageId) || packages[1];
  const selectedStationNames = extraStations
    .filter((s) => selectedStationIds.includes(s.id))
    .map((s) => s.name);

  // Toggle de estaciones seleccionadas
  const toggleStation = (stationId: string) => {
    setSelectedStationIds((prev) =>
      prev.includes(stationId)
        ? prev.filter((id) => id !== stationId)
        : [...prev, stationId]
    );
  };

  // Enviar cotización por WhatsApp con todos los datos seleccionados
  const handleWhatsAppQuote = () => {
    const stationsText =
      selectedStationNames.length > 0
        ? isEn
          ? `\n- Extra stations of interest: ${selectedStationNames.join(", ")}`
          : `\n- Estaciones adicionales de interés: ${selectedStationNames.join(", ")}`
        : "";

    const message = encodeURIComponent(
      isEn
        ? `Hello Pazionart, I am reaching out from [Company Name]. We would like information and a formal quote for a corporate event in Santa Elena:\n\n` +
            `• Event type: ${selectedEvent.title}\n` +
            `• Preferred culinary menu: ${selectedMenu.title} (${selectedMenu.price})\n` +
            `• Package tier: ${selectedPkg.name} (${selectedPkg.tier})${stationsText}\n` +
            `• Estimated group size: [Number of guests]\n` +
            `• Tentative date: [Month / Day / Year]\n\n` +
            `We look forward to your proposal. Thank you!`
        : `Hola Pazionart, me comunico de [Nombre de mi Empresa]. Deseamos solicitar información y cotización para un evento empresarial en Santa Elena:\n\n` +
            `• Tipo de evento: ${selectedEvent.title}\n` +
            `• Menú gastronómico sugerido: ${selectedMenu.title} (${selectedMenu.price})\n` +
            `• Paquete integral: ${selectedPkg.name} (${selectedPkg.tier})${stationsText}\n` +
            `• Cantidad estimada de personas: [N° personas]\n` +
            `• Fecha tentativa: [Día / Mes / Año]\n\n` +
            `Quedamos atentos a su propuesta. ¡Muchas gracias!`
    );

    window.open(`https://wa.me/573505791093?text=${message}`, "_blank");
  };

  // Enviar cotización por correo
  const handleEmailQuote = () => {
    const stationsText =
      selectedStationNames.length > 0
        ? isEn
          ? `\nAdditional stations: ${selectedStationNames.join(", ")}`
          : `\nEstaciones adicionales: ${selectedStationNames.join(", ")}`
        : "";

    const subject = encodeURIComponent(
      isEn
        ? `Corporate Event Quote (${selectedEvent.title}) - Pazionart`
        : `Cotización Evento Empresarial (${selectedEvent.title}) - Pazionart`
    );
    const body = encodeURIComponent(
      isEn
        ? `Hello Pazionart Corporate Team,\n\n` +
            `Company name: [Company Name]\n` +
            `Contact & phone: [Name / Mobile]\n\n` +
            `Details for our corporate event quote in Santa Elena:\n` +
            `• Event type: ${selectedEvent.title}\n` +
            `• Culinary menu of interest: ${selectedMenu.title} (${selectedMenu.price})\n` +
            `• Package tier: ${selectedPkg.name} (${selectedPkg.tier})${stationsText}\n` +
            `• Tentative date: [Month / Day / Year]\n` +
            `• Estimated attendees: [Number of guests]\n` +
            `• Special requirements (shuttle, chalets, AV, etc.): [Details]\n\n` +
            `We appreciate receiving your formal proposal and availability.\n\nBest regards,\n[Name & Role]`
        : `Hola equipo corporativo de Pazionart,\n\n` +
            `Me comunico de la empresa: [Nombre de la Empresa]\n` +
            `Contacto y teléfono: [Nombre / Celular]\n\n` +
            `Detalles para la cotización de nuestro evento en Santa Elena:\n` +
            `• Tipo de evento: ${selectedEvent.title}\n` +
            `• Menú gastronómico de interés: ${selectedMenu.title} (${selectedMenu.price})\n` +
            `• Paquete integral: ${selectedPkg.name} (${selectedPkg.tier})${stationsText}\n` +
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
          <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-[#140D0B]/85 text-[10px] sm:text-xs font-mono tracking-[0.25em] text-[#D48B6A] uppercase mb-4 border border-[#A45D41]/35 shadow-md">
            <MapPin className="w-3.5 h-3.5 text-[#A45D41]" />
            <span>Santa Elena · Medellín · Antioquia</span>
          </div>

          <h2 className="text-3xl sm:text-4xl md:text-5xl lg:text-6xl font-light tracking-[0.06em] uppercase font-sans mb-3 text-balance">
            {isEn ? "Corporate" : "Conexión"}{" "}
            <span className="italic font-normal text-[#A45D41]">
              {isEn ? "Connection" : "Empresarial"}
            </span>
          </h2>

          <p className="text-xs sm:text-sm md:text-base font-mono tracking-[0.28em] text-[#D48B6A] uppercase mb-4 font-semibold">
            {isEn ? "Corporate Events Portfolio" : "Portafolio de Eventos Empresariales"}
          </p>

          <p className="text-base sm:text-lg md:text-xl font-light leading-relaxed opacity-90 max-w-2xl mx-auto text-balance">
            {isEn
              ? "“Connecting people, strengthening teams, and creating unforgettable moments.”"
              : "“Conectamos personas, fortalecemos equipos y creamos momentos memorables.”"}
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
                alt={
                  isEn
                    ? "Corporate event spaces at Pazionart Santa Elena"
                    : "Espacios para eventos empresariales en Pazionart Santa Elena"
                }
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
                      {isEn ? "Tailored Experiences" : "Experiencias a la Medida"}
                    </span>
                    <span className="text-xs sm:text-sm text-[#F5F2ED] font-medium block">
                      {isEn
                        ? "Designed around your goals and budget"
                        : "Diseñadas según tus metas y presupuesto"}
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
                {isEn ? "Who We Are" : "Quiénes somos"}
              </span>
            </div>

            <h3 className="text-2xl sm:text-3xl md:text-4xl font-light tracking-wide mb-4 leading-snug">
              {isEn ? "Gastronomy, nature and" : "Gastronomía, naturaleza y"}{" "}
              <span className="italic font-normal text-[#A45D41]">
                {isEn ? "human connection" : "conexión humana"}
              </span>
            </h3>

            <p className="text-sm sm:text-base md:text-lg font-light leading-relaxed opacity-90 mb-4">
              {isEn ? (
                <>
                  At <strong>Pazionart Restaurant & Chalets</strong>, we craft corporate experiences in a welcoming, charming natural setting where gastronomy, creativity, and human connection meet.
                </>
              ) : (
                <>
                  En <strong>Pazionart Restaurante & Chalets</strong> creamos experiencias empresariales en un entorno natural, acogedor y lleno de encanto, donde la gastronomía, la creatividad y la conexión humana se encuentran.
                </>
              )}
            </p>

            <p className="text-sm sm:text-base md:text-lg font-light leading-relaxed opacity-90 mb-6">
              {isEn
                ? "We provide venues to celebrate, recognize talent, collaborate, strengthen teams, and step outside daily routines—tailoring every gathering to each organization's goals and budget."
                : "Ofrecemos espacios para celebrar, reconocer, compartir, fortalecer equipos de trabajo y salir de la rutina laboral, diseñando experiencias de acuerdo con las necesidades y el presupuesto de cada organización."}
            </p>

            {/* Puntos Clave de Ubicación & Estructura */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-4 border-t border-[#A45D41]/25">
              <div className="flex items-start gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-[#D48B6A] shrink-0 mt-1" />
                <span className="text-xs sm:text-sm font-light">
                  {isEn
                    ? "Only 45 minutes from Medellín in the temperate forest of Santa Elena."
                    : "A solo 45 min de Medellín en el bosque templado de Santa Elena."}
                </span>
              </div>
              <div className="flex items-start gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-[#D48B6A] shrink-0 mt-1" />
                <span className="text-xs sm:text-sm font-light">
                  {isEn
                    ? "Wood-fired cuisine, barrel-smoked grills, specialty coffee, and countryside menus."
                    : "Cocina a la leña, asados al barril, café de origen y menús campestres."}
                </span>
              </div>
              <div className="flex items-start gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-[#D48B6A] shrink-0 mt-1" />
                <span className="text-xs sm:text-sm font-light">
                  {isEn
                    ? "Covered pergola, wooden dining tables, and open green gardens."
                    : "Pérgola cubierta, mesas de madera y zonas verdes abiertas."}
                </span>
              </div>
              <div className="flex items-start gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-[#D48B6A] shrink-0 mt-1" />
                <span className="text-xs sm:text-sm font-light">
                  {isEn
                    ? "Optional lodging in exclusive chalets for executives and team leaders."
                    : "Opción de hospedaje en chalets exclusivos para directivos y líderes."}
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
                {
                  idx: 0,
                  label: isEn ? "2. Our Events (8)" : "2. Nuestros Eventos (8)",
                  icon: PartyPopper,
                },
                {
                  idx: 1,
                  label: isEn ? "3 & 4. Menus & Stations" : "3 & 4. Gastronomía & Estaciones",
                  icon: UtensilsCrossed,
                },
                {
                  idx: 2,
                  label: isEn ? "5. Wellness & Team Building (8)" : "5. Bienestar & Integración (8)",
                  icon: HeartHandshake,
                },
                {
                  idx: 3,
                  label: isEn ? "6, 7 & 8. Packages & Services" : "6, 7 & 8. Paquetes & Servicios",
                  icon: Layers,
                },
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
                    {isEn ? "Types of Corporate Events" : "Tipos de Eventos Empresariales"}
                  </h3>
                  <p className="text-xs sm:text-sm font-light opacity-80 mt-1">
                    {isEn
                      ? "Designed for every milestone of the year and every organizational goal."
                      : "Diseñados para cada momento del año y cada objetivo organizacional."}
                  </p>
                </div>
                <span className="text-xs font-mono text-[#D48B6A] opacity-90">
                  {isEn
                    ? "Select one to include it in your instant quote ↓"
                    : "Selecciona uno para incluirlo en tu cotización rápida ↓"}
                </span>
              </div>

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
                        <span>
                          {isSelected
                            ? isEn
                              ? "Selected ✓"
                              : "Seleccionado ✓"
                            : isEn
                            ? "Choose event"
                            : "Elegir evento"}
                        </span>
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
                      {isEn ? "3. Culinary Experiences" : "3. Experiencias Gastronómicas"}
                    </h3>
                    <p className="text-xs sm:text-sm font-light opacity-80 mt-0.5">
                      {isEn
                        ? "Per-person rates in Colombian Pesos (COP), fire-cooked and served on artisanal clayware."
                        : "Valores por persona en pesos colombianos (COP), preparados al fuego y servidos en vajilla artesanal."}
                    </p>
                  </div>
                  <span className="text-xs font-mono text-[#D48B6A]">
                    {isEn
                      ? "Select your menu for the quote builder ↓"
                      : "Selecciona tu menú para el cotizador ↓"}
                  </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                  {menus.map((m) => {
                    const isSelected = selectedMenuId === m.id;
                    const MenuIcon = m.icon;

                    return (
                      <button
                        key={m.id}
                        onClick={() => setSelectedMenuId(m.id)}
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
                            <span className="text-xs font-mono opacity-80">
                              {isEn ? "/ guest" : "/ pers."}
                            </span>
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
                    {isEn ? "4. Additional Culinary Stations" : "4. Estaciones Gastronómicas Adicionales"}
                  </h3>
                  <p className="text-xs sm:text-sm font-light opacity-80 mt-0.5">
                    {isEn
                      ? "Customize your team's experience and elevate every moment of the day."
                      : "Permiten personalizar la experiencia de tu equipo y elevar cada momento de la jornada."}
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
                  {extraStations.map((st) => {
                    const isChecked = selectedStationIds.includes(st.id);
                    return (
                      <div
                        key={st.id}
                        onClick={() => toggleStation(st.id)}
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
                  {isEn
                    ? "5. Team-Building & Wellness Experiences"
                    : "5. Experiencias de Integración y Bienestar"}
                </h3>
                <p className="text-xs sm:text-sm font-light opacity-80 mt-1 max-w-3xl">
                  {isEn
                    ? "Guided experiential activities in contact with the Andean forest, designed to unplug from routine and reconnect with shared purpose."
                    : "Dinámicas vivenciales guiadas en contacto con el bosque andino, diseñadas para desconectar de la rutina y reconectar con el propósito colectivo."}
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
                        <span>{isEn ? "Available for groups" : "Disponible para grupos"}</span>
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
              <div className="flex flex-col gap-5">
                <div>
                  <h3 className="text-2xl sm:text-3xl font-light tracking-wide">
                    {isEn ? "7. Comprehensive Corporate Packages" : "7. Paquetes Empresariales Integrales"}
                  </h3>
                  <p className="text-xs sm:text-sm font-light opacity-80 mt-0.5">
                    {isEn
                      ? "Three flexible package tiers paired with your selected culinary menu to match any event scope."
                      : "Tres categorías independientes del menú gastronómico seleccionado, adaptadas a distintos alcances."}
                  </p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                  {packages.map((pkg) => {
                    const isSelected = selectedPackageId === pkg.id;
                    return (
                      <div
                        key={pkg.id}
                        onClick={() => setSelectedPackageId(pkg.id)}
                        className={`p-6 sm:p-7 rounded-3xl border transition-all duration-300 flex flex-col justify-between gap-6 cursor-pointer relative overflow-hidden ${
                          isSelected
                            ? "bg-[#201410] text-[#F5F2ED] border-[#A45D41] shadow-2xl ring-2 ring-[#D48B6A]"
                            : pkg.highlight
                            ? "bg-[#18110F] text-[#F5F2ED] border-[#A45D41]/50 shadow-xl"
                            : isLight
                            ? "bg-white border-[#A45D41]/25 hover:border-[#A45D41]/50 shadow-sm"
                            : "bg-[#140D0B]/85 border-[#A45D41]/25 hover:border-[#A45D41]/50"
                        }`}
                      >
                        {pkg.highlight && (
                          <div className="absolute top-0 right-0 bg-[#A45D41] text-[#F5F2ED] text-[10px] font-mono uppercase tracking-widest px-4 py-1 rounded-bl-2xl font-semibold">
                            {isEn ? "Recommended" : "Recomendado"}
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
                            {isSelected
                              ? isEn
                                ? "Selected ✓"
                                : "Seleccionado ✓"
                              : isEn
                              ? "Select"
                              : "Elegir"}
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
                      {isEn ? "6. Styling & Ambiance" : "6. Decoración & Ambientación"}
                    </span>
                  </div>
                  <h4 className="text-xl sm:text-2xl font-light tracking-wide mb-3">
                    {isEn
                      ? "Inspired by nature and mindful craftsmanship"
                      : "Inspirada en la naturaleza y el aprovechamiento responsable"}
                  </h4>
                  <p className="text-xs sm:text-sm font-light opacity-85 leading-relaxed mb-4">
                    {isEn
                      ? "Our aesthetic integrates fresh Santa Elena floral arrangements, rustic centerpieces, warm string and Edison bulb lighting, themed photo walls, handcrafted welcome signage, and custom branding in your company's colors."
                      : "Nuestra propuesta estética integra arreglos florales de Santa Elena, centros de mesa rústicos, iluminación cálida de guirnaldas y bombillos Edison, paredes fotográficas temáticas, letreros de bienvenida artesanales y personalización con los colores y la marca de cada empresa."}
                  </p>
                </div>

                {/* 8. Servicios Complementarios */}
                <div className="lg:col-span-7">
                  <div className="flex items-center gap-2 mb-3">
                    <Sparkles className="w-4 h-4 text-[#D48B6A]" />
                    <span className="text-xs font-mono uppercase tracking-[0.25em] text-[#D48B6A]">
                      {isEn ? "8. Complementary Services" : "8. Servicios Complementarios"}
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
          <div className="absolute top-0 right-0 w-80 h-80 bg-radial from-[#A45D41]/20 to-transparent blur-3xl pointer-events-none" />

          <div className="relative z-10 max-w-2xl">
            <span className="text-[10px] sm:text-xs font-mono uppercase tracking-[0.25em] text-[#D48B6A] block mb-1 font-semibold">
              {isEn ? "Instant Quote Builder & Custom Proposal" : "Cotizador & Propuesta Personalizada"}
            </span>
            <h3 className="text-xl sm:text-2xl md:text-3xl font-light tracking-wide mb-2">
              {isEn ? "Quote your event:" : "Cotiza tu evento:"}{" "}
              <span className="italic font-normal text-[#A45D41]">
                {selectedEvent.title}
              </span>
            </h3>

            {/* Resumen dinámico seleccionado */}
            <div className="flex flex-wrap items-center gap-2 my-2 text-xs font-mono">
              <span className="px-2.5 py-1 rounded-lg bg-[#A45D41]/20 text-[#D48B6A] border border-[#A45D41]/30">
                {selectedMenu.title} ({selectedMenu.price})
              </span>
              <span className="px-2.5 py-1 rounded-lg bg-[#A45D41]/20 text-[#D48B6A] border border-[#A45D41]/30">
                {selectedPkg.name} ({selectedPkg.tier})
              </span>
              {selectedStationIds.length > 0 && (
                <span className="px-2.5 py-1 rounded-lg bg-[#A45D41]/20 text-[#D48B6A] border border-[#A45D41]/30">
                  +{selectedStationIds.length}{" "}
                  {isEn
                    ? selectedStationIds.length === 1
                      ? "station"
                      : "stations"
                    : selectedStationIds.length === 1
                    ? "estación"
                    : "estaciones"}
                </span>
              )}
            </div>

            <p className="text-xs sm:text-sm font-light opacity-85 leading-relaxed mt-1">
              {isEn
                ? "Send your selection in one click to our corporate hospitality team to receive a formal proposal tailored to your guest count and organizational requirements."
                : "Envía tu solicitud con un clic a nuestro equipo comercial corporativo para recibir la propuesta económica formal adaptada al número de asistentes y requerimientos de tu organización."}
            </p>
          </div>

          <div className="relative z-10 flex flex-col sm:flex-row items-stretch sm:items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={handleWhatsAppQuote}
              className="py-3.5 px-6 rounded-2xl bg-[#25D366] hover:bg-[#20ba5a] text-[#121B12] text-xs sm:text-sm font-semibold uppercase tracking-[0.16em] transition-all duration-300 shadow-xl flex items-center justify-center gap-2.5 cursor-pointer hover:scale-[1.02] active:scale-95"
            >
              <WhatsAppIcon className="w-4 h-4 shrink-0" />
              <span>{isEn ? "Request Quote on WhatsApp" : "Cotizar por WhatsApp"}</span>
            </button>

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
              <span>{isEn ? "Request Quote by Email" : "Cotizar por Correo"}</span>
            </button>
          </div>
        </div>

        {/* ========================================================
            BLOQUE 10: MENSAJE DE CIERRE COMERCIAL
            ======================================================== */}
        <div className="text-center max-w-3xl mx-auto pt-6 border-t border-[#A45D41]/25">
          <blockquote className="text-base sm:text-lg md:text-xl font-light italic leading-relaxed opacity-95 mb-4 text-balance">
            {isEn
              ? "“Great companies are built by great people. At Pazionart, we want to be part of the moments where your organization celebrates its achievements, thanks its team, strengthens its bonds, and renews its vision.”"
              : "“Las grandes empresas se construyen con grandes personas. En Pazionart queremos ser parte de esos momentos en los que tu empresa celebra sus logros, agradece a sus colaboradores, fortalece sus vínculos y renueva sus sueños.”"}
          </blockquote>
          <p className="text-xs sm:text-sm font-mono uppercase tracking-[0.25em] text-[#D48B6A] font-semibold">
            {isEn
              ? "More than an event, an experience to remember."
              : "Más que un evento, una experiencia para recordar."}
          </p>
          <span className="text-[11px] font-mono opacity-70 block mt-1">
            {isEn
              ? "Pazionart Restaurant & Chalets · Nature, gastronomy, and human connection."
              : "Pazionart Restaurante & Chalets · Naturaleza, gastronomía y conexión humana."}
          </span>
        </div>
      </div>
    </section>
  );
}
