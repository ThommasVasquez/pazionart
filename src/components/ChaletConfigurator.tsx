"use client";

import { useState, useEffect, useRef, useMemo } from "react";
import Image from "next/image";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import {
  Maximize2,
  ChevronRight,
  ChevronLeft,
  Camera,
  X,
  Calendar,
  Check,
} from "lucide-react";
import { startSafeViewTransition } from "@/lib/viewTransition";
import { usePreferences } from "@/context/PreferencesContext";
import { chaletPrice, formatCop } from "@/lib/seo";

interface GalleryPhoto {
  id: string;
  title: string;
  chalet: string;
  category?: string;
  description: string;
  src: string;
  width?: number;
  height?: number;
}

if (typeof window !== "undefined") {
  gsap.registerPlugin(ScrollTrigger);
}

interface ChaletConfiguratorProps {
  onSelectBooking: (chaletName: string, nights: number) => void;
  selectedChaletName?: string;
  onChaletChange?: (chaletName: string) => void;
  selectedPhotoSrc?: string;
  onViewInGallery?: (chaletSlug: string) => void;
}

export default function ChaletConfigurator({
  onSelectBooking,
  selectedChaletName,
  onChaletChange,
  selectedPhotoSrc,
  onViewInGallery,
}: ChaletConfiguratorProps) {
  const { theme, lang, t } = usePreferences();
  const isLight = theme === "light";
  const isEn = lang === "en";

  const [selectedId, setSelectedId] = useState(0);
  const [photoIndex, setPhotoIndex] = useState(0);
  const [isLightboxOpen, setIsLightboxOpen] = useState(false);
  const [nights, setNights] = useState(2);
  const chaletRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!chaletRef.current) return;

    const ctx = gsap.context(() => {
      const tl = gsap.timeline({
        scrollTrigger: {
          trigger: chaletRef.current,
          start: "top 75%",
          toggleActions: "play none none none",
        },
        defaults: { ease: "power3.out" },
      });

      tl.fromTo(
        ".chalet-header",
        { opacity: 0, y: 30 },
        { opacity: 1, y: 0, duration: 0.7 }
      )
        .fromTo(
          ".chalet-visor",
          { opacity: 0, y: 50, scale: 0.96 },
          { opacity: 1, y: 0, scale: 1, duration: 1.0 },
          "-=0.4"
        )
        .fromTo(
          ".chalet-right-panel",
          { opacity: 0, y: 45, scale: 0.97 },
          { opacity: 1, y: 0, scale: 1, duration: 0.9 },
          "-=0.7"
        )
        .fromTo(
          ".chalet-highlight",
          { opacity: 0, x: 20 },
          { opacity: 1, x: 0, duration: 0.5, stagger: 0.06 },
          "-=0.5"
        )
        .fromTo(
          ".chalet-estimator",
          { opacity: 0, y: 20 },
          { opacity: 1, y: 0, duration: 0.6 },
          "-=0.3"
        );
    }, chaletRef);

    return () => ctx.revert();
  }, []);

  const chalets = useMemo(
    () => [
      {
        id: "chalet-susurros",
        slug: "susurros",
        name: "Chalet Susurros",
        basePrice: `${formatCop(chaletPrice("Chalet Susurros"))} COP`,
        capacity: isEn ? "2 Guests · 1 Double Bed" : "2 Huéspedes · 1 Cama Doble",
        thumbnail: "/images/gallery/susurros-jacuzzi.jpg",
        photos: [
          {
            id: "susurros-fachada-bosque",
            title: isEn ? "Glass Facade in the Forest" : "Fachada de Cristal en el Bosque",
            chalet: "Chalet Susurros",
            description: isEn
              ? "Elevated glass pavilion surrounded by native greenery and a white stone pathway."
              : "Pabellón elevado sobre pilotes rodeado de vegetación nativa y sendero de piedra blanca.",
            src: "/images/chalets/susurros-fachada-bosque.jpg",
          },
          {
            id: "susurros-jacuzzi-deck",
            title: isEn ? "Private Forest-Front Jacuzzi" : "Jacuzzi Privado Frente al Bosque",
            chalet: "Chalet Susurros",
            description: isEn
              ? "Open-air warm soak set on a wooden deck overlooking the Andean canopy."
              : "Inmersión al aire libre sobre terraza de madera con vista directa al dosel andino.",
            src: "/images/chalets/susurros-jacuzzi-deck.jpg",
          },
          {
            id: "susurros-suite-panoramica",
            title: isEn ? "Floor-to-Ceiling Glass Suite" : "Suite Panorámica Acristalada",
            chalet: "Chalet Susurros",
            description: isEn
              ? "Double bed with carved wooden headboard and floor-to-ceiling picture windows."
              : "Cama doble con cabecero tallado en madera y ventanales de piso a techo.",
            src: "/images/chalets/susurros-suite-panoramica.jpg",
          },
          {
            id: "susurros-sala-estar",
            title: isEn ? "Lounge & Warm Timber Ceiling" : "Sala de Estar & Cielo en Madera",
            chalet: "Chalet Susurros",
            description: isEn
              ? "Cozy sofa beneath warm wooden slats opening out toward the garden."
              : "Sofá de descanso bajo listones de madera cálida y amplitud hacia el jardín.",
            src: "/images/chalets/susurros-sala-estar.jpg",
          },
        ],
        story: isEn
          ? "Designed as an intimate sanctuary of rest to enjoy with the ones you love most. Its glass architecture immerses the suite in nature's serenity, while the outdoor deck hosts a private heated jacuzzi with aromatic foam nestled among the trees."
          : "Diseñado como un santuario de intimidad y descanso para disfrutar con los que uno más quiere. Su estructura acristalada sumerge la habitación en la serenidad de la naturaleza, mientras su terraza exterior acoge un jacuzzi privado con agua caliente y espuma aromatizada entre los árboles.",
        highlights: [
          {
            label: isEn ? "Private Jacuzzi" : "Jacuzzi Privado",
            desc: isEn
              ? "On the outdoor deck with aromatic foam and rose petals"
              : "En terraza exterior con espuma y pétalos de rosa",
          },
          {
            label: isEn ? "Panoramic Double Bed" : "Cama Doble Panorámica",
            desc: isEn
              ? "Framed by floor-to-ceiling glass and white linen drapery"
              : "Rodeada de ventanales y dosel de lino blanco",
          },
          {
            label: isEn ? "Semi-Integral Kitchen" : "Cocina Semi Integral",
            desc: isEn
              ? "Refrigerator, stove, and cookware tailored for couples"
              : "Nevera, estufa y dotación para parejas",
          },
          {
            label: isEn ? "Hot-Water Bathroom" : "Baño con Agua Caliente",
            desc: isEn
              ? "Modern walk-in shower paired with warm rustic finishes"
              : "Cabina de ducha moderna y acabados rústicos",
          },
        ],
      },
      {
        id: "chalet-aroma",
        slug: "aroma",
        name: "Chalet Aroma",
        basePrice: `${formatCop(chaletPrice("Chalet Aroma"))} COP`,
        capacity: isEn ? "4 to 6 Guests · 2 Double Beds" : "4 a 6 Huéspedes · 2 Camas Dobles",
        thumbnail: "/images/gallery/aroma-planta-baja.jpg",
        photos: [
          {
            id: "aroma-fachada-cielo",
            title: isEn ? "A-Frame Facade Among Palms" : "Fachada A-Frame entre Palmeras",
            chalet: "Chalet Aroma",
            description: isEn
              ? "Two-story alpine geometry framed by lush gardens and Andean skies."
              : "Geometría alpina de dos niveles enmarcada por jardines y cielo andino.",
            src: "/images/chalets/aroma-fachada-cielo.jpg",
          },
          {
            id: "aroma-doble-altura",
            title: isEn ? "Double-Height Loft Perspective" : "Perspectiva Doble Altura desde el Altillo",
            chalet: "Chalet Aroma",
            description: isEn
              ? "Elevated interior view looking out toward the grand front window and main lounge."
              : "Vista aérea interior hacia el gran ventanal frontal y la sala principal.",
            src: "/images/chalets/aroma-doble-altura.jpg",
          },
          {
            id: "aroma-habitacion-altillo",
            title: isEn ? "Primary Loft Bedroom" : "Dormitorio Principal en el Altillo",
            chalet: "Chalet Aroma",
            description: isEn
              ? "Inviting double bed tucked beneath the pitched natural-wood roofline."
              : "Acogedora cama doble bajo la cubierta inclinada en madera natural.",
            src: "/images/chalets/aroma-habitacion-altillo.jpg",
          },
          {
            id: "aroma-comedor-integrado",
            title: isEn ? "Open Living & Dining Room" : "Sala & Comedor Integrados",
            chalet: "Chalet Aroma",
            description: isEn
              ? "Warm social space featuring a 4-seat dining table and cozy sofa."
              : "Espacio social cálido con mesa de comedor para 4 puestos y sofá de descanso.",
            src: "/images/chalets/aroma-comedor-integrado.jpg",
          },
          {
            id: "aroma-cocina-madera",
            title: isEn ? "Equipped Wood Kitchenette" : "Cocina Semi-Integral Equipada",
            chalet: "Chalet Aroma",
            description: isEn
              ? "Gas stove, refrigerator, timber cabinetry, and artisanal kettles."
              : "Estufa a gas, nevera, gabinetes en madera y teteras artesanales.",
            src: "/images/chalets/aroma-cocina-madera.jpg",
          },
        ],
        story: isEn
          ? "A classic alpine cabin with A-Frame architecture celebrating the warmth of natural timber and togetherness with those you love most. Its upper loft offers an inviting sleeping retreat and wide picture windows opening onto a private garden with Andean palms."
          : "Una cabaña alpina clásica con estructura A-Frame que celebra la calidez de la madera y el encuentro con los que uno más quiere. Su altillo ofrece un acogedor espacio de descanso y amplios ventanales que abren hacia un jardín privado con palmeras andinas y sendero de piedra blanca.",
        highlights: [
          {
            label: isEn ? "2 Double Beds" : "2 Camas Dobles",
            desc: isEn
              ? "Ideal for 4 guests (accommodates up to 6 guests)"
              : "Capacidad para 4 personas (hasta 6 huéspedes)",
          },
          {
            label: isEn ? "Timber Loft" : "Altillo en Madera",
            desc: isEn
              ? "Warm, cozy upper-level sleeping sanctuary"
              : "Espacio cálido y acogedor en el segundo nivel",
          },
          {
            label: isEn ? "Equipped Kitchen" : "Cocina Equipada",
            desc: isEn
              ? "Semi-integral with refrigerator, stove, and cookware"
              : "Semi-integral con nevera, estufa y utensilios",
          },
          {
            label: isEn ? "Private Garden" : "Jardín Privado",
            desc: isEn
              ? "Outdoor lawn with Andean palms and white stone path"
              : "Zona verde exterior con palmeras y sendero de piedra",
          },
        ],
      },
      {
        id: "chalet-bruma",
        slug: "bruma",
        name: "Chalet Bruma",
        basePrice: `${formatCop(chaletPrice("Chalet Bruma"))} COP`,
        capacity: isEn ? "4 to 6 Guests · 2 Double Beds" : "4 a 6 Huéspedes · 2 Camas Dobles",
        thumbnail: "/images/chalets/bruma-poltronas-madera.jpg",
        photos: [
          {
            id: "bruma-fachada-columpio-nuevo",
            title: isEn ? "Facade with Swing & Private Garden" : "Fachada con Columpio & Jardín Privado",
            chalet: "Chalet Bruma",
            description: isEn
              ? "Alpine timber cabin with grassy lawn, colorful swing, and outdoor table."
              : "Cabaña alpina en madera con zona verde en césped, columpio colorido y mesa exterior.",
            src: "/images/chalets/bruma-fachada-columpio-nuevo.jpg",
          },
          {
            id: "bruma-sala-panoramica",
            title: isEn ? "Main Living Room Opening to Garden" : "Sala Principal con Salida al Jardín",
            chalet: "Chalet Bruma",
            description: isEn
              ? "Spacious wood-paneled living room with sofa, armchairs, and sliding glass doors."
              : "Amplio salón en madera con sofá, poltronas y puerta corrediza hacia el exterior.",
            src: "/images/chalets/bruma-sala-panoramica.jpg",
          },
          {
            id: "bruma-altillo-vestier",
            title: isEn ? "Loft Bedroom & Open Timber Closet" : "Dormitorio en Altillo & Vestier en Madera",
            chalet: "Chalet Bruma",
            description: isEn
              ? "Intimate upper level with double bed, wooden wardrobe, and hill views."
              : "Segundo nivel íntimo con cama doble, organizador abierto en madera y vista a las colinas.",
            src: "/images/chalets/bruma-altillo-vestier.jpg",
          },
          {
            id: "bruma-cama-botanica",
            title: isEn ? "Ground-Floor Bedroom with Green View" : "Habitación en Primer Nivel con Vista Verde",
            chalet: "Chalet Bruma",
            description: isEn
              ? "Second double bedroom styled with botanical accents and panoramic window."
              : "Segundo dormitorio doble con acentos botánicos y ventana panorámica.",
            src: "/images/gallery/bruma-cama-botanica.jpg",
          },
        ],
        story: isEn
          ? "A welcoming family refuge crafted for sharing quality time with the ones you love most. Surrounded by garden blooms and greenery, it offers generous spaces for rest, play, and outdoor leisure, including its own private lawn and rustic swing."
          : "Un refugio acogedor diseñado para compartir y disfrutar con los que uno más quiere. Rodeado de naturaleza y flores de jardín, cuenta con amplios espacios pensados para el descanso, el entretenimiento y el ocio tanto dentro como fuera de la cabaña, incluyendo su propia zona verde privada con columpio rústico.",
        highlights: [
          {
            label: isEn ? "Play & Leisure" : "Juegos y Ocio",
            desc: isEn
              ? "Indoor and outdoor spaces designed for family enjoyment"
              : "Espacios de entretenimiento para disfrutar dentro y fuera del chalet",
          },
          {
            label: isEn ? "Private Swing" : "Columpio Privado",
            desc: isEn
              ? "Private grassy yard to unwind together outdoors"
              : "Zona verde exterior en césped para relajarse en familia",
          },
          {
            label: isEn ? "Spacious Lounge" : "Sala de Estar",
            desc: isEn
              ? "Warm interior with wide sliding glass door to the garden"
              : "Ambiente cálido con amplio ventanal corredizo hacia el jardín",
          },
          {
            label: isEn ? "Loft & Kitchen" : "Altillo & Cocina",
            desc: isEn
              ? "2 double beds, equipped kitchen, and hot-water bathroom"
              : "2 camas dobles, cocina equipada y baño con agua caliente",
          },
        ],
      },
    ],
    [isEn]
  );

  // Sincronizar selección externa de chalet
  useEffect(() => {
    if (!selectedChaletName) return;
    const lower = selectedChaletName.toLowerCase();
    let targetIdx = 0;
    if (lower.includes("aroma")) targetIdx = 1;
    else if (lower.includes("bruma")) targetIdx = 2;
    else targetIdx = 0;
    if (targetIdx !== selectedId) {
      setSelectedId(targetIdx);
      setPhotoIndex(0);
    }
  }, [selectedChaletName, selectedId]);

  const currentChalet = chalets[selectedId];

  // Fotos exclusivas del visor para el chalet seleccionado
  const currentPhotos: GalleryPhoto[] = useMemo(() => {
    return currentChalet.photos;
  }, [currentChalet]);

  // Sincronizar foto específica si viene desde la galería
  useEffect(() => {
    if (!selectedPhotoSrc) return;
    const foundIdx = currentPhotos.findIndex((p) => p.src === selectedPhotoSrc);
    if (foundIdx !== -1) {
      setPhotoIndex(foundIdx);
    }
  }, [selectedPhotoSrc, currentPhotos]);

  const handleSelectChalet = (idx: number) => {
    startSafeViewTransition(() => {
      setSelectedId(idx);
      setPhotoIndex(0);
      onChaletChange?.(chalets[idx].name);
    });
  };

  const activePhoto = currentPhotos[photoIndex] || currentPhotos[0];

  return (
    <div ref={chaletRef} className="w-full max-w-[1400px] mx-auto h-full flex flex-col justify-center py-8 md:py-14 my-auto">
      {/* Top Bar Editorial */}
      <div className={`flex flex-col sm:flex-row sm:items-end justify-between mb-6 pb-4 border-b transition-colors ${
        isLight ? "border-[#8D996E]/20" : "border-[#8D996E]/20"
      }`}>
        <div className="chalet-header">
          <div className="flex items-center gap-2 mb-2">
            <span className="text-xs font-mono text-[#A45D41] tracking-widest uppercase font-semibold">
              {t.configurator.sectionBadge}
            </span>
            <span className="text-[#8D996E]/40">•</span>
            <span className={`text-xs font-mono tracking-widest uppercase ${
              isLight ? "text-[#5B6D49]" : "text-[#8D996E]"
            }`}>
              {t.configurator.collectionBadge}
            </span>
          </div>
          <h2 className={`text-2xl sm:text-3xl md:text-5xl font-light tracking-wide font-sans ${
            isLight ? "text-[#1A2219]" : "text-[#F5F2ED]"
          }`}>
            {t.configurator.title}{" "}
            <span className="italic font-normal text-[#A45D41]">{t.configurator.chaletsWord}</span>
          </h2>
        </div>
      </div>

      {/* Selector de Chalets con Foto para dar máximo protagonismo a los tres */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 mb-8">
        {chalets.map((ch, idx) => {
          const isSelected = selectedId === idx;
          const photosCount = ch.photos.length;
          return (
            <button
              key={ch.id}
              onClick={() => handleSelectChalet(idx)}
              className={`group relative flex items-center gap-4 p-3 rounded-2xl border transition-all duration-300 text-left cursor-pointer ${
                isSelected
                  ? "bg-[#A45D41]/20 border-[#A45D41] shadow-xl shadow-[#A45D41]/20 ring-1 ring-[#A45D41]"
                  : isLight
                  ? "bg-white/80 border-[#8D996E]/25 hover:border-[#8D996E]/60 shadow-sm hover:bg-white"
                  : "glass-panel-dark border-[#8D996E]/15 hover:border-[#8D996E]/40 hover:bg-[#151D14]/90"
              }`}
            >
              <div className="relative w-20 h-20 sm:w-24 sm:h-24 rounded-xl overflow-hidden shrink-0 border border-white/15 shadow-md">
                <Image
                  src={ch.thumbnail}
                  alt={ch.name}
                  fill
                  className="object-cover transition-transform duration-500 group-hover:scale-110"
                />
                {isSelected && (
                  <div className="absolute inset-0 bg-[#A45D41]/40 backdrop-blur-[1px] flex items-center justify-center">
                    <Check className="w-5 h-5 text-white drop-shadow" />
                  </div>
                )}
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-1 mb-0.5">
                  <span className={`text-xs font-mono uppercase tracking-wider block truncate ${
                    isSelected ? "text-[#D48B6A] font-semibold" : "text-[#8D996E]"
                  }`}>
                    {t.configurator.refugeWord} 0{idx + 1} · {ch.capacity.split("·")[0].trim()}
                  </span>
                  <span className="text-xs font-mono text-[#F5F2ED]/70 bg-black/40 px-2 py-0.5 rounded">
                    {photosCount} {t.configurator.photosWord}
                  </span>
                </div>
                <h3 className={`font-body text-base sm:text-lg font-medium tracking-tight truncate ${
                  isSelected
                    ? "text-[#F5F2ED] font-semibold"
                    : isLight
                    ? "text-[#1A2219]"
                    : "text-[#F5F2ED]/90"
                }`}>
                  {ch.name}
                </h3>
                <p className={`text-xs sm:text-sm font-light truncate mt-0.5 ${
                  isSelected ? "text-[#F5F2ED]/90" : isLight ? "text-[#1A2219]/70" : "text-[#F5F2ED]/70"
                }`}>
                  {ch.basePrice} <span className="text-xs font-mono">{t.configurator.perNight}</span>
                </p>
              </div>
            </button>
          );
        })}
      </div>

      {/* Main Interactive Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-stretch">
        {/* Columna Izquierda: Visor Fotográfico Protagonista a Altura Completa */}
        <div className="lg:col-span-8 flex flex-col justify-between">
          <div
            className={`chalet-visor relative flex-1 aspect-[4/3] sm:aspect-[16/10] lg:aspect-auto lg:min-h-[540px] w-full rounded-3xl overflow-hidden shadow-2xl group ${
              isLight ? "border border-[#8D996E]/30" : "border border-[#8D996E]/25"
            }`}
            data-cursor="explore"
            style={{ viewTransitionName: "chalet-active-photo" }}
          >
            <Image
              src={activePhoto.src}
              alt={`${currentChalet.name} - ${activePhoto.title}`}
              fill
              sizes="(max-width: 1024px) 100vw, 66vw"
              className="object-cover transition-all duration-700 group-hover:scale-105"
              priority
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/10 to-transparent pointer-events-none" />

            {/* Badges superiores sobre la imagen */}
            <div className="absolute top-3 sm:top-4 left-3 sm:left-4 right-3 sm:right-4 flex items-center justify-between gap-2 z-10">
              <span className="glass-pill px-2.5 sm:px-3.5 py-1 sm:py-1.5 rounded-full text-[10px] sm:text-xs font-mono tracking-wider text-[#F5F2ED] uppercase flex items-center gap-1.5 sm:gap-2 shadow-md shrink min-w-0 truncate">
                <Camera className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#D48B6A] shrink-0" />
                <span className="truncate">
                  {t.configurator.photoWord} {photoIndex + 1}/{currentPhotos.length}
                  <span className="hidden md:inline"> · {currentChalet.name}</span>
                </span>
              </span>

              {/* Botones de acción */}
              <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
                <button
                  onClick={() => setIsLightboxOpen(true)}
                  className="min-h-9 sm:min-h-0 px-3 sm:px-3.5 py-1 sm:py-1.5 rounded-full glass-panel-dark text-[10px] sm:text-xs font-mono text-[#F5F2ED] hover:bg-[#A45D41] hover:text-white transition-all flex items-center gap-1 sm:gap-1.5 cursor-pointer shadow-md"
                  title={`${t.configurator.viewAllPhotos} ${currentPhotos.length} ${t.configurator.photosWord}`}
                >
                  <Maximize2 className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
                  <span className="hidden sm:inline">
                    {t.configurator.viewAllPhotos} {currentPhotos.length} {t.configurator.photosWord}
                  </span>
                </button>

                {onViewInGallery && (
                  <button
                    onClick={() => onViewInGallery(currentChalet.slug)}
                    className="min-h-9 sm:min-h-0 px-3 sm:px-3.5 py-1 sm:py-1.5 rounded-full glass-panel-dark text-[10px] sm:text-xs font-mono text-[#8D996E] hover:text-white hover:bg-[#8D996E]/40 transition-all flex items-center gap-1 sm:gap-1.5 cursor-pointer shadow-md"
                  >
                    <span>{t.configurator.galleryJump}</span>
                  </button>
                )}
              </div>
            </div>

            {/* Flechas Prev / Next directamente sobre la imagen */}
            {currentPhotos.length > 1 && (
              <>
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    setPhotoIndex((photoIndex - 1 + currentPhotos.length) % currentPhotos.length);
                  }}
                  className="absolute left-3 top-1/2 -translate-y-1/2 w-10 h-10 sm:w-12 sm:h-12 rounded-full bg-black/60 hover:bg-black/85 backdrop-blur-md text-white flex items-center justify-center transition-all cursor-pointer z-10 opacity-80 group-hover:opacity-100 hover:scale-110 shadow-xl"
                  aria-label={t.configurator.prevPhotoAria}
                >
                  <ChevronLeft className="w-6 h-6" />
                </button>
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    setPhotoIndex((photoIndex + 1) % currentPhotos.length);
                  }}
                  className="absolute right-3 top-1/2 -translate-y-1/2 w-10 h-10 sm:w-12 sm:h-12 rounded-full bg-black/60 hover:bg-black/85 backdrop-blur-md text-white flex items-center justify-center transition-all cursor-pointer z-10 opacity-80 group-hover:opacity-100 hover:scale-110 shadow-xl"
                  aria-label={t.configurator.nextPhotoAria}
                >
                  <ChevronRight className="w-6 h-6" />
                </button>
              </>
            )}

            {/* Info inferior sobre la foto activa */}
            <div className="absolute bottom-4 left-5 right-5 z-10 pointer-events-none">
              <span className="text-xs sm:text-sm font-mono text-[#D48B6A] tracking-widest uppercase font-semibold block mb-1">
                {activePhoto.title}
              </span>
              <p className="text-xs sm:text-sm text-[#F5F2ED]/95 font-light line-clamp-2 max-w-xl leading-relaxed">
                {activePhoto.description}
              </p>
            </div>
          </div>

          {/* Tira horizontal de miniaturas de TODAS las fotos de este chalet */}
          <div className="mt-3.5">
            <div className="flex items-center justify-between mb-2 px-1">
              <span className="text-xs font-mono text-[#8D996E] uppercase tracking-wider flex items-center gap-2">
                <span>{t.configurator.photosOf} {currentChalet.name}</span>
                <span className="text-[#F5F2ED]/50">({currentPhotos.length} {t.configurator.availableWord})</span>
              </span>
              <button
                onClick={() => setIsLightboxOpen(true)}
                className="text-xs font-mono text-[#D48B6A] hover:underline cursor-pointer"
              >
                {t.configurator.expandAll}
              </button>
            </div>

            <div className="flex items-center gap-3 overflow-x-auto pb-2 scrollbar-thin scrollbar-thumb-[#8D996E]/20">
              {currentPhotos.map((photo, idx) => {
                const isActive = photoIndex === idx;
                return (
                  <button
                    key={photo.id || idx}
                    onClick={() => setPhotoIndex(idx)}
                    className={`relative w-24 h-16 sm:w-28 sm:h-20 rounded-xl overflow-hidden shrink-0 border transition-all duration-300 cursor-pointer ${
                      isActive
                        ? "border-[#A45D41] ring-2 ring-[#A45D41] scale-105 shadow-lg opacity-100"
                        : "border-white/20 opacity-75 hover:opacity-100 hover:border-white/50"
                    }`}
                    title={photo.title}
                  >
                    <Image
                      src={photo.src}
                      alt={photo.title}
                      fill
                      className="object-cover"
                    />
                    {isActive && (
                      <div className="absolute inset-0 bg-[#A45D41]/20" />
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Columna Derecha: Tarjeta de Cotización y Experiencias del Chalet */}
        <div className={`chalet-right-panel lg:col-span-4 flex flex-col justify-between p-6 sm:p-7 rounded-3xl border transition-colors ${
          isLight
            ? "bg-white/85 border-[#8D996E]/25 text-[#1A2219] shadow-xl"
            : "glass-panel-dark border-[#8D996E]/20 text-[#F5F2ED]"
        }`}>
          <div>
            {/* Story */}
            <p className={`text-sm sm:text-base font-light leading-relaxed mb-6 ${
              isLight ? "text-[#1A2219]/85" : "text-[#F5F2ED]/85"
            }`}>
              {currentChalet.story}
            </p>

            {/* Cuatro Highlights */}
            <div className="space-y-3 mb-6">
              {currentChalet.highlights.map((h) => (
                <div
                  key={h.label}
                  className={`chalet-highlight flex items-start gap-3 p-2.5 rounded-xl transition-colors ${
                    isLight ? "hover:bg-[#8D996E]/15" : "hover:bg-[#8D996E]/10"
                  }`}
                >
                  <span className="w-2 h-2 rounded-full bg-[#A45D41] mt-2 shrink-0" />
                  <div>
                    <span className={`text-sm sm:text-base font-medium block ${
                      isLight ? "text-[#1A2219]" : "text-[#F5F2ED]"
                    }`}>
                      {h.label}
                    </span>
                    <span className={`text-xs sm:text-sm font-light leading-snug ${
                      isLight ? "text-[#1A2219]/70" : "text-[#F5F2ED]/65"
                    }`}>
                      {h.desc}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Interactive Stay Estimator Box */}
          <div className={`chalet-estimator p-5 rounded-2xl border transition-colors ${
            isLight
              ? "bg-[#F7F5EE] border-[#8D996E]/25 shadow-sm"
              : "bg-[#151D14]/80 border-[#8D996E]/20"
          }`}>
            <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
              <div className="min-w-0">
                <span className={`text-xs font-mono tracking-wider uppercase block ${
                  isLight ? "text-[#5B6D49]" : "text-[#8D996E]"
                }`}>
                  {t.configurator.totalEstimate}
                </span>
                <span className={`text-xl sm:text-2xl font-light ${
                  isLight ? "text-[#1A2219]" : "text-[#F5F2ED]"
                }`}>
                  {currentChalet.basePrice}{" "}
                  <span className={`text-xs font-mono ${isLight ? "text-[#1A2219]/60" : "text-[#F5F2ED]/60"}`}>
                    {t.configurator.perNight}
                  </span>
                </span>
              </div>

              {/* Selector de Noches */}
              <div className={`flex w-full sm:w-auto items-center gap-1 sm:gap-1.5 p-1.5 rounded-xl border ${
                isLight
                  ? "bg-white border-[#8D996E]/25"
                  : "bg-[#212B20] border-[#8D996E]/30"
              }`}>
                {[1, 2, 3, 5].map((n) => (
                  <button
                    key={n}
                    onClick={() => setNights(n)}
                    className={`flex-1 sm:flex-none min-h-10 sm:min-h-0 px-2 sm:px-3 py-1.5 rounded-lg text-xs font-mono cursor-pointer transition-all ${
                      nights === n
                        ? "bg-[#8D996E] text-[#212B20] font-bold"
                        : isLight
                        ? "text-[#1A2219]/60 hover:text-[#1A2219]"
                        : "text-[#F5F2ED]/60 hover:text-[#F5F2ED]"
                    }`}
                  >
                    {n}N
                  </button>
                ))}
              </div>
            </div>

            <button
              onClick={() => onSelectBooking(currentChalet.name, nights)}
              data-cursor="reserve"
              className="w-full py-4 rounded-xl text-xs sm:text-sm font-semibold tracking-[0.2em] uppercase bg-[#A45D41] hover:bg-[#bd7356] text-[#F5F2ED] transition-all duration-300 shadow-xl flex items-center justify-center gap-2.5 cursor-pointer group"
            >
              <Calendar className="w-4 h-4 group-hover:scale-110 transition-transform" />
              <span>
                {t.configurator.bookBtn} · {nights}{" "}
                {nights === 1 ? t.configurator.nightSingular : t.configurator.nightPlural}
              </span>
              <ChevronRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
            </button>
          </div>
        </div>
      </div>

      {/* Lightbox Modal de ChaletConfigurator */}
      {isLightboxOpen && (
        <div
          className="fixed inset-0 z-[9999] bg-black/95 backdrop-blur-xl flex items-center justify-center p-4 sm:p-6"
          onClick={() => setIsLightboxOpen(false)}
        >
          {/* Botón cerrar */}
          <button
            onClick={() => setIsLightboxOpen(false)}
            className="absolute top-6 right-6 w-10 h-10 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center transition-colors cursor-pointer z-30"
            aria-label={t.configurator.closeGalleryAria}
          >
            <X className="w-5 h-5" />
          </button>

          {/* Flecha Izquierda */}
          <button
            onClick={(e) => {
              e.stopPropagation();
              setPhotoIndex((photoIndex - 1 + currentPhotos.length) % currentPhotos.length);
            }}
            className="absolute left-4 top-1/2 -translate-y-1/2 w-12 h-12 rounded-full bg-white/10 hover:bg-white/25 text-white flex items-center justify-center transition-colors cursor-pointer z-30 shadow-2xl"
            aria-label={t.configurator.prevPhotoAria}
          >
            <ChevronLeft className="w-6 h-6" />
          </button>

          {/* Flecha Derecha */}
          <button
            onClick={(e) => {
              e.stopPropagation();
              setPhotoIndex((photoIndex + 1) % currentPhotos.length);
            }}
            className="absolute right-4 top-1/2 -translate-y-1/2 w-12 h-12 rounded-full bg-white/10 hover:bg-white/25 text-white flex items-center justify-center transition-colors cursor-pointer z-30 shadow-2xl"
            aria-label={t.configurator.nextPhotoAria}
          >
            <ChevronRight className="w-6 h-6" />
          </button>

          {/* Contenedor Modal */}
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative max-w-5xl max-h-[92vh] w-full flex flex-col bg-[#151D14] border border-[#8D996E]/30 rounded-3xl overflow-hidden shadow-2xl"
          >
            <div className="relative w-full h-[55vh] sm:h-[65vh] bg-black">
              <Image
                src={activePhoto.src}
                alt={activePhoto.title}
                fill
                className="object-contain"
                priority
              />
            </div>

            {/* Info y miniaturas inferiores */}
            <div className="p-4 sm:p-6 bg-[#151D14] border-t border-[#8D996E]/20 text-[#F5F2ED] flex flex-col gap-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2 mb-1">
                    <span className="px-2 py-0.5 rounded text-[10px] font-mono uppercase tracking-widest bg-[#8D996E]/20 text-[#8D996E] border border-[#8D996E]/30">
                      {currentChalet.name}
                    </span>
                    <span className="text-xs text-[#8D996E]/70 font-mono">
                      {t.configurator.photoWord} {photoIndex + 1} {t.configurator.ofWord} {currentPhotos.length}
                    </span>
                  </div>
                  <h4 className="text-base sm:text-lg font-medium text-white">{activePhoto.title}</h4>
                  <p className="text-xs text-[#F5F2ED]/70 max-w-xl">{activePhoto.description}</p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {onViewInGallery && (
                    <button
                      onClick={() => {
                        setIsLightboxOpen(false);
                        onViewInGallery(currentChalet.slug);
                      }}
                      className="px-4 py-2.5 rounded-xl text-xs font-mono uppercase tracking-wider text-[#8D996E] border border-[#8D996E]/30 hover:bg-[#8D996E]/20 transition-all cursor-pointer"
                    >
                      {t.configurator.viewInGeneralGallery}
                    </button>
                  )}
                  <button
                    onClick={() => {
                      setIsLightboxOpen(false);
                      onSelectBooking(currentChalet.name, nights);
                    }}
                    className="px-5 py-2.5 rounded-xl text-xs font-semibold tracking-wider uppercase bg-[#A45D41] hover:bg-[#bd7356] text-white cursor-pointer shadow-lg transition-all"
                  >
                    {t.configurator.reserveChaletPrefix} {currentChalet.name}
                  </button>
                </div>
              </div>

              {/* Tira rápida de miniaturas dentro del modal */}
              <div className="flex items-center gap-1.5 overflow-x-auto pt-2 border-t border-white/10 scrollbar-none">
                {currentPhotos.map((p, idx) => (
                  <button
                    key={p.id || idx}
                    onClick={() => setPhotoIndex(idx)}
                    className={`relative w-12 h-9 sm:w-14 sm:h-10 rounded-lg overflow-hidden shrink-0 border transition-all cursor-pointer ${
                      photoIndex === idx
                        ? "border-[#A45D41] ring-2 ring-[#A45D41] scale-105"
                        : "border-white/15 opacity-50 hover:opacity-100"
                    }`}
                  >
                    <Image src={p.src} alt={p.title} fill className="object-cover" />
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
