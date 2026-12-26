"use client";

import { useState, useEffect, useRef } from "react";
import Image from "next/image";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import {
  Compass,
  ArrowRight,
  ChevronDown,
  Sparkles,
  MapPin,
  Mail,
  Phone,
  Calendar,
  Users,
  Home as HomeIcon,
  MessageCircle,
  ExternalLink,
  Heart,
  Leaf,
  Award,
  ShieldCheck,
  Sun,
  Flame,
  CheckCircle2,
  UtensilsCrossed,
  Clock,
} from "lucide-react";

import SmoothScroll from "@/components/SmoothScroll";
import Navbar from "@/components/Navbar";
import AmbientAudio from "@/components/AmbientAudio";
import WhatsAppButton from "@/components/WhatsAppButton";
import WhatsAppIcon from "@/components/WhatsAppIcon";
import BookingModal from "@/components/BookingModal";
import ChaletConfigurator from "@/components/ChaletConfigurator";
import ValuesAccordion from "@/components/ValuesAccordion";
import SplashMask from "@/components/SplashMask";
import { SPLASH_SEEN_KEY, SPLASH_SKIP_ATTR } from "@/lib/splash";
import LogoPazionart from "@/components/LogoPazionart";
import DualThreshold from "@/components/DualThreshold";
import RestaurantSection from "@/components/RestaurantSection";
import CorporateEventsSection from "@/components/CorporateEventsSection";
import VisualGallery from "@/components/VisualGallery";
import EnergySoftSignature from "@/components/EnergySoftSignature";
import FAQSection from "@/components/FAQSection";
import Link from "next/link";
import { CookiePreferencesButton } from "@/components/CookieConsent";
import { COOKIE_POLICY_PATH, PRIVACY_POLICY_PATH } from "@/lib/legal";
import CenaEstrellasSection from "@/components/CenaEstrellasSection";
import { startSafeViewTransition } from "@/lib/viewTransition";
import { isPlainClick } from "@/lib/spaLink";
import LocationMap from "@/components/LocationMap";
import { BUSINESS, LOCATION, RESTAURANT_HOURS } from "@/lib/seo";
import { usePreferences } from "@/context/PreferencesContext";

if (typeof window !== "undefined") {
  gsap.registerPlugin(ScrollTrigger);
}

const HERO_CHALETS_SLIDES = [
  {
    src: "/images/chalets/susurros-terraza-cubierta.jpg",
    alt: "Pazionart Chalets & Terraza en el Bosque",
  },
  {
    src: "/images/gallery/susurros-fachada.jpg",
    alt: "Pazionart Chalet Susurros en el Bosque",
  },
  {
    src: "/images/gallery/bruma-fachada-columpio.jpg",
    alt: "Pazionart Chalet Bruma & Jardín Privado",
  },
  {
    src: "/images/gallery/bruma-sala-cuero.jpg",
    alt: "Interior Cálido en Madera de Pazionart Chalets",
  },
  {
    src: "/images/gallery/bruma-altillo-vista.jpg",
    alt: "Altillo Alpino con Vista Verde en Pazionart",
  },
];

const HERO_RESTAURANTE_SLIDES = [
  {
    src: "/images/restaurant/restaurante-gastrobar-pergola.jpg",
    alt: "Pazionart Gastro-Bar & Restaurante",
  },
  {
    src: "/images/gallery/spa-vista-cenital.jpg",
    alt: "Vino Reserva, Copas y Aromas del Huerto en Pazionart",
  },
  {
    src: "/images/gallery/aroma-sala-bienvenida.jpg",
    alt: "Mesa Campestre y Bienvenida en Pazionart",
  },
];

type World = "chalets" | "restaurante";

interface HomeViewProps {
  /** Mundo fijado por la ruta (/chalets o /restaurante). En "/" se deja sin definir. */
  initialWorld?: World;
  /** Encabezado H1 semántico (visible para buscadores y lectores de pantalla). */
  headline?: string;
}

export default function HomeView({
  initialWorld,
  headline = "Pazionart · Chalets y Restaurante en Santa Elena, Medellín",
}: HomeViewProps = {}) {
  const [showSplash, setShowSplash] = useState(true);
  const [isBookingOpen, setIsBookingOpen] = useState(false);
  const [selectedChalet, setSelectedChalet] = useState("Chalet Susurros");
  const [selectedChaletPhotoSrc, setSelectedChaletPhotoSrc] = useState<string | undefined>(undefined);
  const [galleryTab, setGalleryTab] = useState<string>("all");
  const [showThreshold, setShowThreshold] = useState(!initialWorld);
  const [isHeroMorphing, setIsHeroMorphing] = useState(false);
  const [activeWorld, setActiveWorld] = useState<World>(initialWorld ?? "chalets");
  const [heroSlideIdx, setHeroSlideIdx] = useState(0);
  const isRestaurante = activeWorld === "restaurante";
  const heroSlides = isRestaurante ? HERO_RESTAURANTE_SLIDES : HERO_CHALETS_SLIDES;

  // Rotación suave de fotografías de fondo del Hero cada 3 segundos
  useEffect(() => {
    setHeroSlideIdx(0);
  }, [activeWorld]);

  useEffect(() => {
    if (showThreshold || showSplash) return;
    const interval = setInterval(() => {
      setHeroSlideIdx((prev) => (prev + 1) % heroSlides.length);
    }, 3000);
    return () => clearInterval(interval);
  }, [showThreshold, showSplash, heroSlides.length]);

  const handleGoToChalet = (chaletName: string, photoSrc?: string) => {
    setSelectedChalet(chaletName);
    if (photoSrc) {
      setSelectedChaletPhotoSrc(photoSrc);
    }
    const chaletSection = document.getElementById("chalets");
    if (chaletSection) {
      chaletSection.scrollIntoView({ behavior: "smooth" });
    }
  };

  const handleViewInGallery = (chaletSlug: string) => {
    setGalleryTab(chaletSlug);
    const gallerySection = document.getElementById("galeria");
    if (gallerySection) {
      gallerySection.scrollIntoView({ behavior: "smooth" });
    }
  };

  const { t, theme, lang } = usePreferences();
  const isLight = theme === "light";

  // Hero Quick Booking Bar State - Chalets
  const [heroChalet, setHeroChalet] = useState("Chalet Susurros");
  const [heroGuests, setHeroGuests] = useState("2 Huéspedes (Pareja)");
  const [heroDate, setHeroDate] = useState("");

  // Leer preferencia previa o query param (?mundo=) en cliente
  useEffect(() => {
    try {
      // Ruta dedicada (/chalets o /restaurante): el mundo ya viene definido
      if (initialWorld) {
        localStorage.setItem("pazionart_active_world", initialWorld);
        return;
      }
      const params = new URLSearchParams(window.location.search);
      const urlWorld = params.get("mundo");
      if (urlWorld === "chalets" || urlWorld === "restaurante") {
        setActiveWorld(urlWorld);
        setShowThreshold(false);
        return;
      }
      const savedWorld = localStorage.getItem("pazionart_active_world") as
        | "chalets"
        | "restaurante"
        | null;
      if (savedWorld && (savedWorld === "chalets" || savedWorld === "restaurante")) {
        setActiveWorld(savedWorld);
      }
    } catch {}
  }, [initialWorld]);

  const mainRef = useRef<HTMLElement>(null);

  useEffect(() => {
    if (showThreshold || !mainRef.current) return;

    const ctx = gsap.context(() => {
      // 1. Hero Scroll Parallax & Gentle Content Lift
      gsap.to(".hero-bg-image", {
        yPercent: 18,
        ease: "none",
        scrollTrigger: {
          trigger: "#esencia",
          start: "top top",
          end: "bottom top",
          scrub: true,
        },
      });

      gsap.to(".hero-content", {
        y: -45,
        opacity: 0.3,
        ease: "none",
        scrollTrigger: {
          trigger: "#esencia",
          start: "center top",
          end: "bottom top",
          scrub: true,
        },
      });

      // 3. Propósito Section ScrollTrigger
      const propositoTl = gsap.timeline({
        scrollTrigger: {
          trigger: "#proposito",
          start: "top 75%",
          toggleActions: "play none none none",
        },
        defaults: { ease: "power3.out" },
      });

      propositoTl
        .fromTo(
          ".proposito-photo",
          { opacity: 0, y: 55, scale: 0.95 },
          { opacity: 1, y: 0, scale: 1, duration: 1.0 }
        )
        .fromTo(
          ".proposito-photo-badge",
          { opacity: 0, y: 15 },
          { opacity: 1, y: 0, duration: 0.6 },
          "-=0.6"
        )
        .fromTo(
          ".proposito-tagline",
          { opacity: 0, x: -25 },
          { opacity: 1, x: 0, duration: 0.6 },
          "-=0.8"
        )
        .fromTo(
          ".proposito-heading",
          { opacity: 0, y: 30 },
          { opacity: 1, y: 0, duration: 0.8 },
          "-=0.6"
        )
        .fromTo(
          ".proposito-desc",
          { opacity: 0, y: 20 },
          { opacity: 1, y: 0, duration: 0.7 },
          "-=0.6"
        )
        .fromTo(
          ".proposito-trait",
          { opacity: 0, y: 25 },
          { opacity: 1, y: 0, duration: 0.5, stagger: 0.08 },
          "-=0.5"
        )
        .fromTo(
          ".proposito-quote",
          { opacity: 0, x: -20 },
          { opacity: 1, x: 0, duration: 0.7 },
          "-=0.4"
        );

      // 4. Portal Switch Cards
      gsap.utils.toArray<HTMLElement>(".portal-card").forEach((card) => {
        gsap.fromTo(
          card,
          { opacity: 0, y: 40, scale: 0.97 },
          {
            opacity: 1,
            y: 0,
            scale: 1,
            duration: 0.85,
            ease: "power3.out",
            scrollTrigger: {
              trigger: card,
              start: "top 85%",
              toggleActions: "play none none none",
            },
          }
        );
      });

      // 5. Contacto Section ScrollTrigger
      const contactoTl = gsap.timeline({
        scrollTrigger: {
          trigger: "#contacto",
          start: "top 75%",
          toggleActions: "play none none none",
        },
        defaults: { ease: "power3.out" },
      });

      contactoTl
        .fromTo(
          ".contacto-tagline",
          { opacity: 0, x: -25 },
          { opacity: 1, x: 0, duration: 0.6 }
        )
        .fromTo(
          ".contacto-heading",
          { opacity: 0, y: 30 },
          { opacity: 1, y: 0, duration: 0.8 },
          "-=0.4"
        )
        .fromTo(
          ".contacto-desc",
          { opacity: 0, y: 20 },
          { opacity: 1, y: 0, duration: 0.6 },
          "-=0.5"
        )
        .fromTo(
          ".contacto-item",
          { opacity: 0, x: -20 },
          { opacity: 1, x: 0, duration: 0.5, stagger: 0.08 },
          "-=0.4"
        )
        .fromTo(
          ".contacto-card",
          { opacity: 0, y: 45, scale: 0.96 },
          { opacity: 1, y: 0, scale: 1, duration: 0.9 },
          "-=0.7"
        )
        .fromTo(
          ".contacto-palette-item",
          { opacity: 0, scale: 0.8 },
          { opacity: 1, scale: 1, duration: 0.4, stagger: 0.05 },
          "-=0.4"
        )
        .fromTo(
          ".site-footer",
          { opacity: 0, y: 20 },
          { opacity: 1, y: 0, duration: 0.6 },
          "-=0.2"
        );
    }, mainRef);

    const refreshTimer = setTimeout(() => {
      ScrollTrigger.refresh();
    }, 250);

    return () => {
      clearTimeout(refreshTimer);
      ctx.revert();
    };
  }, [showThreshold, activeWorld]);


  const handleHeroBooking = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (activeWorld === "restaurante") {
      const msg = encodeURIComponent(t.hero.heroRestaurantWaMsg);
      window.open(`https://wa.me/573505791093?text=${msg}`, "_blank");
    } else {
      setSelectedChalet(heroChalet);
      setIsBookingOpen(true);
    }
  };

  const openBookingFor = (chaletName: string) => {
    startSafeViewTransition(() => {
      setSelectedChalet(chaletName);
      setIsBookingOpen(true);
    });
  };

  const handleCloseBooking = () => {
    startSafeViewTransition(() => {
      setIsBookingOpen(false);
    });
  };

  const handleCloseSplash = () => {
    setShowSplash(false);
    // La entrada se ve una vez por sesión: el script inicial del layout la oculta en las siguientes cargas.
    document.documentElement.setAttribute(SPLASH_SKIP_ATTR, "");
    try {
      sessionStorage.setItem(SPLASH_SEEN_KEY, "1");
    } catch {}
  };

  const handleWorldSelection = (
    world: "chalets" | "restaurante",
    fromThreshold = false
  ) => {
    startSafeViewTransition(
      () => {
        if (fromThreshold) {
          setIsHeroMorphing(true);
        }
        setActiveWorld(world);
        try {
          localStorage.setItem("pazionart_active_world", world);
          const url = new URL(window.location.href);
          // URLs limpias e indexables: /chalets y /restaurante
          url.pathname = `/${world}`;
          url.searchParams.delete("mundo");
          window.history.replaceState(null, "", url.toString());
        } catch {}
        setShowThreshold(false);
      },
      {
        onFinished: () => {
          setIsHeroMorphing(false);
          ScrollTrigger.refresh();
        },
      }
    );
  };

  const handleOpenThreshold = () => {
    startSafeViewTransition(
      () => {
        setShowThreshold(true);
      },
      {
        onFinished: () => {
          ScrollTrigger.refresh();
        },
      }
    );
  };

  return (
    <SmoothScroll>
      {showSplash && <SplashMask skippable hold={0.6} onClose={handleCloseSplash} />}
      <DualThreshold
        isOpen={showThreshold}
        isSplashActive={showSplash}
        onSelectWorld={handleWorldSelection}
      />
      {!showThreshold && (
        <Navbar
          onOpenBooking={() => openBookingFor(selectedChalet)}
          onOpenThreshold={handleOpenThreshold}
          activeWorld={activeWorld}
          onSelectWorld={handleWorldSelection}
          isSplashActive={showSplash}
        />
      )}
      {!showThreshold && <AmbientAudio />}
      {!showThreshold && <WhatsAppButton activeWorld={activeWorld} />}
      <BookingModal
        isOpen={isBookingOpen}
        onClose={handleCloseBooking}
        selectedChalet={selectedChalet}
        activeWorld={activeWorld}
      />

      <main
        ref={mainRef}
        className={`w-full transition-colors duration-700 ${
          showThreshold ? "invisible pointer-events-none h-screen overflow-hidden" : ""
        } ${
          isLight
            ? isRestaurante
              ? "bg-[#F8F3ED] text-[#2A1B14]"
              : "bg-[#F7F5EE] text-[#1A2219]"
            : isRestaurante
            ? "bg-[#1C1512] text-[#F5F2ED]"
            : "bg-[#212B20] text-[#F5F2ED]"
        }`}
      >
        {/* ========================================================
            SECCIÓN 01: HERO - EL UMBRAL CONSCIENTE
            ======================================================== */}
        <section
          id="esencia"
          className="relative w-full min-h-[100dvh] flex flex-col justify-center items-center pt-28 pb-16 px-6 md:px-12 overflow-hidden"
        >
          {/* Fondo fotográfico rotativo cada 3s con velo cinemático adaptado al mundo y al tema */}
          <div className="absolute inset-0 z-0">
            <div className="hero-bg-image absolute inset-0 scale-105 will-change-transform">
              {heroSlides.map((slide, idx) => {
                const isActiveSlide = idx === heroSlideIdx;
                return (
                  <Image
                    key={slide.src}
                    src={slide.src}
                    alt={slide.alt}
                    fill
                    priority={idx === 0}
                    sizes="100vw"
                    className={`object-cover object-center transition-all duration-1000 ease-in-out ${
                      isActiveSlide ? "opacity-100 scale-100" : "opacity-0 scale-105"
                    }`}
                  />
                );
              })}
            </div>
            {/* Gradientes adaptados para modo Oscuro (Noche) o Claro (Sol & Tierra) */}
            {isLight ? (
              isRestaurante ? (
                <>
                  <div className="absolute inset-0 bg-gradient-to-t from-[#F8F3ED] via-[#F8F3ED]/75 to-[#F8F3ED]/35" />
                  <div className="absolute inset-0 bg-radial from-transparent via-[#F8F3ED]/25 to-[#F8F3ED]" />
                </>
              ) : (
                <>
                  <div className="absolute inset-0 bg-gradient-to-t from-[#F7F5EE] via-[#F7F5EE]/75 to-[#F7F5EE]/35" />
                  <div className="absolute inset-0 bg-radial from-transparent via-[#F7F5EE]/25 to-[#F7F5EE]" />
                </>
              )
            ) : isRestaurante ? (
              <>
                <div className="absolute inset-0 bg-gradient-to-t from-[#1C1512] via-[#1C1512]/50 to-[#1C1512]/25" />
                <div className="absolute inset-0 bg-radial from-transparent via-[#1C1512]/25 to-[#1C1512]/90" />
              </>
            ) : (
              <>
                <div className="absolute inset-0 bg-gradient-to-t from-[#212B20] via-[#212B20]/45 to-[#212B20]/20" />
                <div className="absolute inset-0 bg-radial from-transparent via-[#212B20]/25 to-[#212B20]/90" />
              </>
            )}
            <div className="absolute inset-0 bg-modulacion opacity-5 pointer-events-none mix-blend-screen" />
          </div>

          <div className="hero-content relative z-20 max-w-6xl mx-auto w-full flex flex-col items-center text-center my-auto">
            {/* Símbolo Corazón Pazionart ~3x más grande con latido orgánico */}
            {/* Emblema Completo Oficial: Corazón Botánico + Lettering Caligráfico Pazionart */}
            <h1 className="sr-only">{headline}</h1>
            <div
              className="hero-logo w-full max-w-[300px] sm:max-w-[440px] md:max-w-[580px] lg:max-w-[680px] flex items-center justify-center mb-3"
              style={isHeroMorphing ? { viewTransitionName: "hero-brand-logo" } : undefined}
            >
              <LogoPazionart
                className="w-full h-auto filter drop-shadow-2xl"
                textFill={isLight ? (isRestaurante ? "#2A1B14" : "#1A2219") : "#F5F2ED"}
                animated={!showThreshold && !showSplash}
                delay={0.15}
                duration={2.15}
                replayKey={activeWorld}
                shimmer
                heartbeat
              />
            </div>

            {/* Tagline ubicado debajo del logo */}
            <div className="hero-tagline flex items-center justify-center mb-4">
              <span
                className={`text-xs sm:text-sm md:text-base font-medium tracking-[0.34em] uppercase font-mono ${
                  activeWorld === "restaurante"
                    ? isLight
                      ? "text-[#A45D41]"
                      : "text-[#D48B6A]"
                    : "text-[#8D996E]"
                }`}
              >
                {activeWorld === "restaurante"
                  ? t.hero.restaurantTagline
                  : activeWorld === "chalets"
                  ? t.hero.chaletsTagline
                  : t.hero.exploreTagline}
              </span>
            </div>

            {/* Cita del Propósito - Aumentado a text-base sm:text-lg md:text-xl */}
            <p
              className={`hero-description text-base sm:text-lg md:text-xl max-w-3xl font-light leading-relaxed mt-1 mb-10 drop-shadow-md ${
                isLight ? "text-[#1A2219]/90" : "text-[#F5F2ED]/90"
              }`}
            >
              {activeWorld === "restaurante" ? (
                <>
                  {t.hero.restaurantDescP1} {t.hero.restaurantDescHighlight}{t.hero.restaurantDescP2}
                </>
              ) : activeWorld === "chalets" ? (
                <>
                  {t.hero.chaletsDescP1} {t.hero.chaletsDescHighlight}{t.hero.chaletsDescP2}
                </>
              ) : (
                <>
                  {t.hero.exploreDescP1} {t.hero.exploreDescHighlight}{t.hero.exploreDescP2}
                </>
              )}
            </p>

            {/* ========================================================
                BOTÓN DIRECTO DE CONTACTO PARA RESERVAS (RESTAURANTE)
                ======================================================== */}
            {activeWorld === "restaurante" ? (
              <div className="hero-booking-form flex flex-col sm:flex-row items-center justify-center gap-4 w-full max-w-xl mx-auto px-2">
                <button
                  type="button"
                  onClick={() => handleHeroBooking()}
                  className="w-full sm:w-auto py-3.5 px-5 sm:py-4 sm:px-8 rounded-2xl text-xs sm:text-base font-semibold tracking-[0.12em] sm:tracking-[0.18em] uppercase bg-[#A45D41] hover:bg-[#bd7356] text-[#F5F2ED] transition-all duration-300 shadow-2xl flex items-center justify-center gap-2.5 sm:gap-3 cursor-pointer hover:scale-105 active:scale-95 text-center"
                >
                  <WhatsAppIcon className="w-4 h-4 sm:w-5 sm:h-5 text-[#F5F2ED] shrink-0" />
                  <span>{t.hero.contactRestaurantBtn}</span>
                </button>
                <a
                  href="/carta"
                  className={`w-full sm:w-auto shrink-0 py-3.5 px-5 sm:py-4 sm:px-8 rounded-2xl text-xs sm:text-base font-semibold tracking-[0.12em] sm:tracking-[0.18em] uppercase border transition-colors duration-300 flex items-center justify-center gap-2.5 text-center ${
                    isLight
                      ? "border-[#2A1B14]/40 text-[#2A1B14] bg-white/60 hover:bg-white/90"
                      : "border-[#F5F2ED]/45 text-[#F5F2ED] bg-[#140D0B]/45 hover:bg-[#140D0B]/70"
                  }`}
                >
                  <UtensilsCrossed className="w-4 h-4 sm:w-5 sm:h-5 shrink-0" />
                  <span>{t.hero.viewMenuBtn}</span>
                </a>
              </div>
            ) : (
              <form
                onSubmit={handleHeroBooking}
                className={`hero-booking-form w-full max-w-4xl backdrop-blur-xl p-4 sm:p-5 rounded-3xl shadow-2xl grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 items-center text-left transition-colors duration-500 ${
                  isLight
                    ? "bg-white/90 border border-[#8D996E]/30 text-[#1A2219]"
                    : "glass-panel-dark border border-[#8D996E]/30 text-[#F5F2ED]"
                }`}
              >
                {/* Selector de Chalet */}
                <div className={`p-3 rounded-2xl border transition-colors ${
                  isLight
                    ? "bg-[#F7F5EE] border-[#8D996E]/25"
                    : "bg-[#151D14]/70 border-[#8D996E]/20"
                }`}>
                  <div className="flex items-center gap-1.5 text-xs font-mono text-[#8D996E] uppercase mb-1.5">
                    <HomeIcon className="w-3.5 h-3.5 text-[#A45D41]" />
                    <span>{t.hero.chaletLabel}</span>
                  </div>
                  <select
                    value={heroChalet}
                    onChange={(e) => setHeroChalet(e.target.value)}
                    className={`w-full bg-transparent text-sm font-medium focus:outline-none cursor-pointer ${
                      isLight ? "text-[#1A2219]" : "text-[#F5F2ED]"
                    }`}
                  >
                    <option value="Chalet Susurros" className={isLight ? "bg-white text-[#1A2219]" : "bg-[#212B20] text-[#F5F2ED]"}>
                      {t.hero.chaletOptSusurros}
                    </option>
                    <option value="Chalet Aroma" className={isLight ? "bg-white text-[#1A2219]" : "bg-[#212B20] text-[#F5F2ED]"}>
                      {t.hero.chaletOptAroma}
                    </option>
                    <option value="Chalet Bruma" className={isLight ? "bg-white text-[#1A2219]" : "bg-[#212B20] text-[#F5F2ED]"}>
                      {t.hero.chaletOptBruma}
                    </option>
                  </select>
                </div>

                {/* Selector de Huéspedes */}
                <div className={`p-3 rounded-2xl border transition-colors ${
                  isLight
                    ? "bg-[#F7F5EE] border-[#8D996E]/25"
                    : "bg-[#151D14]/70 border-[#8D996E]/20"
                }`}>
                  <div className="flex items-center gap-1.5 text-xs font-mono text-[#8D996E] uppercase mb-1.5">
                    <Users className="w-3.5 h-3.5 text-[#8D996E]" />
                    <span>{t.hero.guestsLabel}</span>
                  </div>
                  <select
                    value={heroGuests}
                    onChange={(e) => setHeroGuests(e.target.value)}
                    className={`w-full bg-transparent text-sm font-medium focus:outline-none cursor-pointer ${
                      isLight ? "text-[#1A2219]" : "text-[#F5F2ED]"
                    }`}
                  >
                    <option value="1 Huésped (Retiro)" className={isLight ? "bg-white text-[#1A2219]" : "bg-[#212B20] text-[#F5F2ED]"}>
                      {t.hero.guestsOpt1}
                    </option>
                    <option value="2 Huéspedes (Pareja)" className={isLight ? "bg-white text-[#1A2219]" : "bg-[#212B20] text-[#F5F2ED]"}>
                      {t.hero.guestsOpt2}
                    </option>
                    <option value="3 a 4 Huéspedes" className={isLight ? "bg-white text-[#1A2219]" : "bg-[#212B20] text-[#F5F2ED]"}>
                      {t.hero.guestsOpt34}
                    </option>
                  </select>
                </div>

                {/* Fecha Estimada */}
                <div className={`p-3 rounded-2xl border transition-colors ${
                  isLight
                    ? "bg-[#F7F5EE] border-[#8D996E]/25"
                    : "bg-[#151D14]/70 border-[#8D996E]/20"
                }`}>
                  <div className="flex items-center gap-1.5 text-xs font-mono text-[#8D996E] uppercase mb-1.5">
                    <Calendar className="w-3.5 h-3.5 text-[#A45D41]" />
                    <span>{t.hero.datesLabel}</span>
                  </div>
                  <input
                    type="text"
                    placeholder={t.hero.datesPlaceholder}
                    value={heroDate}
                    onChange={(e) => setHeroDate(e.target.value)}
                    className={`w-full bg-transparent text-sm focus:outline-none ${
                      isLight
                        ? "text-[#1A2219] placeholder-[#1A2219]/40"
                        : "text-[#F5F2ED] placeholder-[#F5F2ED]/40"
                    }`}
                  />
                </div>

                {/* Botón CTA de Acción */}
                <button
                  type="submit"
                  className="w-full h-full py-4 px-6 rounded-2xl text-xs sm:text-sm font-semibold tracking-[0.18em] uppercase bg-[#A45D41] hover:bg-[#bd7356] text-[#F5F2ED] transition-all duration-300 shadow-xl flex items-center justify-center gap-2 cursor-pointer hover:scale-[1.02]"
                >
                  <Compass className="w-4 h-4" />
                  <span>{t.hero.consultBtn}</span>
                </button>
              </form>
            )}

            {/* Scroll Indicator */}
            <a
              href="#proposito"
              className={`hero-scroll-indicator mt-12 flex flex-col items-center gap-2 transition-colors ${
                isLight
                  ? isRestaurante
                    ? "text-[#2A1B14]/60 hover:text-[#A45D41]"
                    : "text-[#1A2219]/60 hover:text-[#5B6D49]"
                  : isRestaurante
                  ? "text-[#F5F2ED]/60 hover:text-[#D48B6A]"
                  : "text-[#F5F2ED]/60 hover:text-[#8D996E]"
              }`}
            >
              <span className="text-xs tracking-[0.25em] uppercase font-mono">
                {t.hero.scrollHint}
              </span>
              <ChevronDown className={`w-4 h-4 animate-bounce ${isRestaurante ? "text-[#A45D41]" : isLight ? "text-[#5B6D49]" : "text-[#8D996E]"}`} />
            </a>
          </div>

          {/* Difuminado suave de transición hacia Sección 02 */}
          <div className={`absolute -bottom-1 left-0 right-0 h-36 md:h-56 bg-gradient-to-b from-transparent pointer-events-none z-10 ${
            isRestaurante ? "via-[#1E1613]/85 to-[#1E1613]" : "via-[#182017]/80 to-[#182017]"
          }`} />
          <div className={`absolute bottom-0 left-1/2 -translate-x-1/2 w-3/4 max-w-5xl h-28 bg-radial pointer-events-none z-10 blur-3xl ${
            isRestaurante ? "from-[#A45D41]/16 to-transparent" : "from-[#8D996E]/12 to-transparent"
          }`} />
        </section>

        {/* ========================================================
            SECCIÓN 02: PROPÓSITO & SABIDURÍA ARTESANAL
            ======================================================== */}
        <section
          id="proposito"
          className={`relative w-full min-h-[100dvh] flex flex-col justify-center py-28 md:py-36 px-6 md:px-12 overflow-hidden transition-colors duration-700 ${
            isLight
              ? isRestaurante
                ? "bg-[#FAF5EF]"
                : "bg-[#F7F5EE]"
              : isRestaurante
              ? "bg-[#1E1613]"
              : "bg-[#182017]"
          }`}
        >
          {/* Difuminado superior desde Hero */}
          <div className={`absolute top-0 left-0 right-0 h-32 md:h-48 bg-gradient-to-b pointer-events-none z-10 ${
            isLight
              ? isRestaurante
                ? "from-[#F8F3ED]/80 via-[#FAF5EF]/50 to-transparent"
                : "from-[#F7F5EE]/80 via-[#F7F5EE]/50 to-transparent"
              : isRestaurante
              ? "from-[#1C1512]/80 via-[#1E1613]/50 to-transparent"
              : "from-[#212B20]/75 via-[#182017]/50 to-transparent"
          }`} />
          <div className={`absolute top-0 left-1/2 -translate-x-1/2 w-full max-w-6xl h-px bg-gradient-to-r pointer-events-none z-20 blur-[1px] ${
            isRestaurante ? "from-transparent via-[#A45D41]/30 to-transparent" : "from-transparent via-[#8D996E]/20 to-transparent"
          }`} />

          <div className="max-w-[1400px] mx-auto w-full grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-stretch relative z-20 my-auto">
            {/* Fotografía Protagonista a Altura Completa */}
            <div className="lg:col-span-6 relative flex">
              <div className={`proposito-photo relative w-full aspect-[4/5] sm:aspect-[4/3] lg:aspect-auto lg:h-full lg:min-h-[640px] rounded-3xl overflow-hidden shadow-2xl ${
                isRestaurante ? "border border-[#A45D41]/35" : "border border-[#8D996E]/25"
              }`}>
                <Image
                  src={
                    activeWorld === "restaurante"
                      ? "/images/restaurant/restaurante-entorno-santa-elena.jpg"
                      : "/images/gallery/susurros-bosque.jpg"
                  }
                  alt={
                    activeWorld === "restaurante"
                      ? "Entorno tradicional en Santa Elena del Restaurante Pazionart"
                      : "Arquitectura bioclimática en la naturaleza andina"
                  }
                  fill
                  sizes="(max-width: 1024px) 100vw, 50vw"
                  className="object-cover object-center hover:scale-105 transition-transform duration-700"
                />
                <div className={`absolute inset-0 bg-gradient-to-t pointer-events-none ${
                  isLight
                    ? "from-black/25 via-transparent to-transparent"
                    : isRestaurante
                    ? "from-[#16100E]/65 via-transparent to-transparent"
                    : "from-[#151D14]/60 via-transparent to-transparent"
                }`} />
              </div>
            </div>

            {/* Narrativa Editorial & 4 Rasgos */}
            <div className="lg:col-span-6 flex flex-col justify-between py-1">
              <div className="proposito-tagline flex items-center gap-2 mb-3">
                <span className={`w-10 h-[1px] ${isRestaurante ? "bg-[#A45D41]/40" : "bg-[#8D996E]/40"}`} />
                <span className={`text-xs sm:text-sm font-mono uppercase tracking-[0.25em] ${isRestaurante ? "text-[#D48B6A]" : isLight ? "text-[#5B6D49]" : "text-[#8D996E]"}`}>
                  {activeWorld === "restaurante"
                    ? t.proposito.sectionLabelRestaurant
                    : t.proposito.sectionLabelChalets}
                </span>
              </div>

              <h2 className={`proposito-heading text-3xl sm:text-4xl md:text-5xl lg:text-6xl font-light tracking-wide leading-tight mb-5 font-sans ${
                isLight ? (isRestaurante ? "text-[#2A1B14]" : "text-[#1A2219]") : "text-[#F5F2ED]"
              }`}>
                {activeWorld === "restaurante" ? (
                  <>
                    {t.proposito.headingRestPre}{" "}
                    <span className="text-[#D48B6A]">{t.proposito.headingRestGarden}</span>
                    {t.proposito.headingRestMid}{" "}
                    <span className="italic font-normal text-[#A45D41]">{t.proposito.headingRestSlow}</span>{" "}
                    {t.proposito.headingRestPost}
                  </>
                ) : (
                  <>
                    {t.proposito.headingChaletsPre}{" "}
                    <span className="italic font-normal text-[#A45D41]">{t.proposito.headingChaletsArt}</span>
                    {t.proposito.headingChaletsMid}{" "}
                    <span className={isLight ? "text-[#5B6D49]" : "text-[#8D996E]"}>{t.proposito.headingChaletsNature}</span>{" "}
                    {t.proposito.headingChaletsPost}
                  </>
                )}
              </h2>

              <p className={`proposito-desc text-base sm:text-lg font-light leading-relaxed mb-8 ${
                isLight ? (isRestaurante ? "text-[#2A1B14]/85" : "text-[#1A2219]/85") : "text-[#F5F2ED]/85"
              }`}>
                {activeWorld === "restaurante"
                  ? t.proposito.descRestaurant
                  : t.proposito.descChalets}
              </p>

              {/* Pilares Clave de la Experiencia */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 mb-8">
                {(activeWorld === "restaurante"
                  ? [
                      {
                        name: t.proposito.traitRest1Title,
                        desc: t.proposito.traitRest1Desc,
                        color: "#D48B6A",
                      },
                      {
                        name: t.proposito.traitRest2Title,
                        desc: t.proposito.traitRest2Desc,
                        color: "#A45D41",
                      },
                      {
                        name: t.proposito.traitRest3Title,
                        desc: t.proposito.traitRest3Desc,
                        color: "#D48B6A",
                      },
                      {
                        name: t.proposito.traitRest4Title,
                        desc: t.proposito.traitRest4Desc,
                        color: "#A45D41",
                      },
                    ]
                  : [
                      {
                        name: t.proposito.traitChalet1Title,
                        desc: t.proposito.traitChalet1Desc,
                        color: isLight ? "#5B6D49" : "#8D996E",
                      },
                      {
                        name: t.proposito.traitChalet2Title,
                        desc: t.proposito.traitChalet2Desc,
                        color: "#A45D41",
                      },
                      {
                        name: t.proposito.traitChalet3Title,
                        desc: t.proposito.traitChalet3Desc,
                        color: isLight ? "#5B6D49" : "#8D996E",
                      },
                      {
                        name: t.proposito.traitChalet4Title,
                        desc: t.proposito.traitChalet4Desc,
                        color: "#A45D41",
                      },
                    ]
                ).map((trait) => (
                  <div
                    key={trait.name}
                    className={`proposito-trait p-4 rounded-2xl transition-colors ${
                      isLight
                        ? isRestaurante
                          ? "bg-white/80 border border-[#A45D41]/25 hover:border-[#A45D41]/60 shadow-sm"
                          : "bg-white/80 border border-[#8D996E]/25 hover:border-[#5B6D49]/60 shadow-sm"
                        : isRestaurante
                        ? "bg-[#16100E]/80 border border-[#A45D41]/25 hover:border-[#A45D41]/60"
                        : "glass-panel-dark border border-[#8D996E]/15 hover:border-[#A45D41]/40"
                    }`}
                  >
                    <span
                      className="text-sm font-mono font-semibold uppercase tracking-wider block mb-1.5"
                      style={{ color: trait.color }}
                    >
                      {trait.name}
                    </span>
                    <span className={`text-xs sm:text-sm font-light leading-relaxed block ${
                      isLight ? "text-[#1A2219]/75" : "text-[#F5F2ED]/75"
                    }`}>
                      {trait.desc}
                    </span>
                  </div>
                ))}
              </div>

              <blockquote className={`proposito-quote border-l-2 border-[#A45D41] pl-5 text-sm sm:text-base italic leading-relaxed ${
                isLight ? (isRestaurante ? "text-[#2A1B14]/90" : "text-[#1A2219]/90") : "text-[#F5F2ED]/90"
              }`}>
                {activeWorld === "restaurante"
                  ? t.proposito.quoteRestaurant
                  : t.proposito.quoteChalets}
              </blockquote>
            </div>
          </div>

          {/* Difuminado inferior */}
          <div className={`absolute -bottom-1 left-0 right-0 h-36 md:h-52 bg-gradient-to-b pointer-events-none z-10 ${
            isLight
              ? isRestaurante
                ? "from-transparent via-[#FAF5EF]/85 to-[#FAF5EF]"
                : "from-transparent via-[#F7F5EE]/85 to-[#F7F5EE]"
              : isRestaurante
              ? "from-transparent via-[#1F1714]/85 to-[#1F1714]"
              : "from-transparent via-[#171E16]/80 to-[#171E16]"
          }`} />
          <div className={`absolute bottom-0 left-1/2 -translate-x-1/2 w-3/4 max-w-5xl h-24 bg-radial pointer-events-none z-10 blur-3xl ${
            isRestaurante ? "from-[#A45D41]/14 to-transparent" : "from-[#8D996E]/10 to-transparent"
          }`} />
        </section>

        {/* ========================================================
            SECCIÓN 03: RESTAURANTE O CHALETS (ESTRICTAMENTE SEPARADOS)
            ======================================================== */}
        {activeWorld === "restaurante" ? (
          <>
            <RestaurantSection onOpenBooking={(details) => openBookingFor(details || "Restaurante de Pazionart")} />
            <CorporateEventsSection onOpenBooking={(details) => openBookingFor(details || "Evento Empresarial")} />
          </>
        ) : (
          <section
            id="chalets"
            className="relative w-full min-h-[100dvh] flex flex-col justify-center py-24 md:py-32 px-6 md:px-12 bg-[#1D251C] overflow-hidden"
          >
            {/* Difuminado superior */}
            <div className="absolute top-0 left-0 right-0 h-32 md:h-48 bg-gradient-to-b from-[#171E16]/75 via-[#1D251C]/50 to-transparent pointer-events-none z-10" />
            <div className="absolute top-0 left-1/2 -translate-x-1/2 w-full max-w-6xl h-px bg-gradient-to-r from-transparent via-[#8D996E]/15 to-transparent blur-[1px] pointer-events-none z-20" />

            <div className="relative z-20 w-full my-auto">
              <ChaletConfigurator
                selectedChaletName={selectedChalet}
                onChaletChange={(name) => setSelectedChalet(name)}
                selectedPhotoSrc={selectedChaletPhotoSrc}
                onSelectBooking={(chaletName) =>
                  openBookingFor(chaletName)
                }
                onViewInGallery={handleViewInGallery}
              />
            </div>

            {/* Difuminado inferior */}
            <div className="absolute -bottom-1 left-0 right-0 h-36 md:h-52 bg-gradient-to-b from-transparent via-[#182017]/80 to-[#182017] pointer-events-none z-10" />
            <div className="absolute bottom-0 left-1/2 -translate-x-1/2 w-3/4 max-w-5xl h-24 bg-radial from-[#A45D41]/8 to-transparent blur-3xl pointer-events-none z-10" />
          </section>
        )}

        {/* ========================================================
            SECCIÓN 04: FILOSOFÍA & VALORES FUNDAMENTALES
            ======================================================== */}
        <section
          id="valores"
          className={`relative w-full min-h-[100dvh] flex flex-col justify-center py-24 md:py-32 px-6 md:px-12 overflow-hidden transition-colors duration-700 ${
            isRestaurante ? "bg-[#1D1512]" : "bg-[#182017]"
          }`}
        >
          {/* Difuminado superior */}
          <div className={`absolute top-0 left-0 right-0 h-32 md:h-48 bg-gradient-to-b pointer-events-none z-10 ${
            isRestaurante
              ? "from-[#1F1714]/85 via-[#1D1512]/50 to-transparent"
              : "from-[#1D251C]/75 via-[#182017]/50 to-transparent"
          }`} />
          <div className={`absolute top-0 left-1/2 -translate-x-1/2 w-full max-w-6xl h-px bg-gradient-to-r pointer-events-none z-20 blur-[1px] ${
            isRestaurante
              ? "from-transparent via-[#A45D41]/30 to-transparent"
              : "from-transparent via-[#8D996E]/15 to-transparent"
          }`} />

          <div className="relative z-20 w-full my-auto">
            <ValuesAccordion activeWorld={activeWorld} />
          </div>

          {/* Difuminado inferior hacia Galería o Contacto */}
          <div className={`absolute -bottom-1 left-0 right-0 h-36 md:h-52 bg-gradient-to-b pointer-events-none z-10 ${
            isRestaurante
              ? "from-transparent via-[#17110F]/85 to-[#17110F]"
              : "from-transparent via-[#0E150D]/85 to-[#0E150D]"
          }`} />
          <div className={`absolute bottom-0 left-1/2 -translate-x-1/2 w-3/4 max-w-5xl h-24 bg-radial pointer-events-none z-10 blur-3xl ${
            isRestaurante
              ? "from-[#A45D41]/14 to-transparent"
              : "from-[#8D996E]/10 to-transparent"
          }`} />
        </section>

        {/* ========================================================
            SECCIÓN FOTOGRÁFICA: GALERÍA EXCLUSIVA DE CHALETS
            ======================================================== */}
        {activeWorld === "chalets" && (
          <VisualGallery
            onSelectBooking={(chalet) => openBookingFor(chalet)}
            onGoToChalet={handleGoToChalet}
            activeWorld={activeWorld}
            activeTab={galleryTab}
            onTabChange={setGalleryTab}
          />
        )}

        {/* ========================================================
            PREGUNTAS FRECUENTES (SEO / GEO)
            ======================================================== */}
        <FAQSection activeWorld={activeWorld} />

        {/* ========================================================
            IMPACTO SOCIAL: VOLUNTARIOS CENA BAJO LAS ESTRELLAS
            ======================================================== */}
        <CenaEstrellasSection activeWorld={activeWorld} />

        {/* ========================================================
            SECCIÓN 05: CONTACTO & MANIFIESTO FINAL
            ======================================================== */}
        <section
          id="contacto"
          className={`relative w-full min-h-[100dvh] flex flex-col justify-between py-24 md:py-32 px-6 md:px-12 overflow-hidden transition-colors duration-700 ${
            isLight
              ? isRestaurante
                ? "bg-[#F3ECE4]"
                : "bg-[#EDEAE1]"
              : isRestaurante
              ? "bg-[#17110F]"
              : "bg-[#141B13]"
          }`}
        >
          {/* Difuminado superior */}
          <div className={`absolute top-0 left-0 right-0 h-32 md:h-48 bg-gradient-to-b pointer-events-none z-10 ${
            isLight
              ? isRestaurante
                ? "from-[#F8F3ED]/80 via-[#F3ECE4]/50 to-transparent"
                : "from-[#F7F5EE]/80 via-[#EDEAE1]/50 to-transparent"
              : isRestaurante
              ? "from-[#1D1512]/85 via-[#17110F]/50 to-transparent"
              : "from-[#0E150D]/85 via-[#141B13]/50 to-transparent"
          }`} />
          <div className={`absolute top-0 left-1/2 -translate-x-1/2 w-full max-w-6xl h-px bg-gradient-to-r pointer-events-none z-20 blur-[1px] ${
            isRestaurante
              ? "from-transparent via-[#A45D41]/25 to-transparent"
              : "from-transparent via-[#8D996E]/15 to-transparent"
          }`} />

          <div className="max-w-7xl mx-auto w-full flex flex-col justify-between relative z-20 my-auto">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-center mb-16">
              {/* Lado Izquierdo: Coordenadas & Datos de Hospitalidad */}
              <div className="lg:col-span-6 flex flex-col">
                <div className="contacto-tagline flex items-center gap-2 mb-3">
                  <span className={`w-10 h-[1px] ${isRestaurante ? "bg-[#A45D41]/40" : "bg-[#8D996E]/40"}`} />
                  <span className={`text-xs sm:text-sm font-mono uppercase tracking-[0.25em] ${isRestaurante ? "text-[#D48B6A]" : isLight ? "text-[#5B6D49]" : "text-[#8D996E]"}`}>
                    {isRestaurante ? t.contacto.tagRest : t.contacto.tagChalets}
                  </span>
                </div>

                <h2 className={`contacto-heading text-3xl sm:text-4xl md:text-5xl lg:text-6xl font-light tracking-wide mb-5 font-sans leading-tight ${
                  isLight ? (isRestaurante ? "text-[#2A1B14]" : "text-[#1A2219]") : "text-[#F5F2ED]"
                }`}>
                  {isRestaurante ? (
                    <>
                      {t.contacto.headingRestPre}{" "}
                      <span className="italic font-normal text-[#A45D41]">{t.contacto.headingRestHighlight}</span>
                    </>
                  ) : (
                    <>
                      {t.contacto.headingChaletsPre}{" "}
                      <span className="italic font-normal text-[#A45D41]">{t.contacto.headingChaletsHighlight}</span>
                    </>
                  )}
                </h2>

                <p className={`contacto-desc text-sm sm:text-base md:text-lg font-light leading-relaxed mb-8 max-w-lg ${
                  isLight ? (isRestaurante ? "text-[#2A1B14]/85" : "text-[#1A2219]/85") : "text-[#F5F2ED]/85"
                }`}>
                  {isRestaurante ? t.contacto.descRest : t.contacto.descChalets}
                </p>

                <div className="space-y-4 mb-6">
                  <div className={`contacto-item flex items-center gap-3.5 text-sm ${
                    isLight ? "text-[#1A2219]/90" : "text-[#F5F2ED]/90"
                  }`}>
                    <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                      isRestaurante ? "bg-[#A45D41]/20 text-[#D48B6A]" : isLight ? "bg-[#5B6D49]/20 text-[#5B6D49]" : "bg-[#8D996E]/20 text-[#8D996E]"
                    }`}>
                      <MapPin className="w-5 h-5" />
                    </div>
                    <div>
                      <span className="font-medium text-sm sm:text-base block">Pazionart</span>
                      <span className={`text-xs sm:text-sm font-light ${
                        isLight ? "text-[#1A2219]/70" : "text-[#F5F2ED]/65"
                      }`}>
                        {LOCATION.display}
                      </span>
                    </div>
                  </div>

                  {isRestaurante && (
                    <div className={`contacto-item flex items-center gap-3.5 text-sm ${
                      isLight ? "text-[#1A2219]/90" : "text-[#F5F2ED]/90"
                    }`}>
                      <div className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0 bg-[#A45D41]/20 text-[#D48B6A]">
                        <Clock className="w-5 h-5" />
                      </div>
                      <div>
                        <span className="font-medium text-sm sm:text-base block">{t.contacto.hoursTitle}</span>
                        <span className={`text-xs sm:text-sm font-light block ${
                          isLight ? "text-[#1A2219]/70" : "text-[#F5F2ED]/65"
                        }`}>
                          {RESTAURANT_HOURS.length
                            ? RESTAURANT_HOURS.map((h) => (
                                <span key={h.es} className="block">{lang === "en" ? h.en : h.es}</span>
                              ))
                            : t.contacto.hoursFallback}
                        </span>
                      </div>
                    </div>
                  )}

                  <div className={`contacto-item flex items-center gap-3.5 text-sm ${
                    isLight ? "text-[#1A2219]/90" : "text-[#F5F2ED]/90"
                  }`}>
                    <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                      isRestaurante ? "bg-[#A45D41]/20 text-[#D48B6A]" : isLight ? "bg-[#5B6D49]/20 text-[#5B6D49]" : "bg-[#8D996E]/20 text-[#8D996E]"
                    }`}>
                      <Phone className="w-5 h-5" />
                    </div>
                    <div>
                      <span className="font-medium text-sm sm:text-base block">
                        {isRestaurante ? t.contacto.phoneTitleRest : t.contacto.phoneTitleChalets}
                      </span>
                      {isRestaurante ? (
                        <a
                          href="https://wa.me/573505791093"
                          target="_blank"
                          rel="noopener noreferrer"
                          className={`text-xs sm:text-sm font-light hover:underline transition-colors block ${
                            isLight ? "text-[#1A2219]/70 hover:text-[#1A2219]" : "text-[#F5F2ED]/65 hover:text-[#F5F2ED]"
                          }`}
                        >
                          {t.contacto.phoneSubRest}
                        </a>
                      ) : (
                        <span className={`text-xs sm:text-sm font-light ${
                          isLight ? "text-[#1A2219]/70" : "text-[#F5F2ED]/65"
                        }`}>
                          {t.contacto.phoneSubChalets}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className={`contacto-item flex items-center gap-3.5 text-sm ${
                    isLight ? "text-[#1A2219]/90" : "text-[#F5F2ED]/90"
                  }`}>
                    <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                      isRestaurante ? "bg-[#A45D41]/20 text-[#D48B6A]" : isLight ? "bg-[#5B6D49]/20 text-[#5B6D49]" : "bg-[#8D996E]/20 text-[#8D996E]"
                    }`}>
                      <Mail className="w-5 h-5" />
                    </div>
                    <div>
                      <span className="font-medium text-sm sm:text-base block">{t.contacto.emailTitle}</span>
                      <a
                        href="mailto:pazionartchalets@gmail.com"
                        className={`text-xs sm:text-sm font-light hover:underline transition-colors block ${
                          isLight ? "text-[#1A2219]/70 hover:text-[#1A2219]" : "text-[#F5F2ED]/65 hover:text-[#F5F2ED]"
                        }`}
                      >
                        pazionartchalets@gmail.com
                      </a>
                    </div>
                  </div>
                </div>

                <LocationMap isRestaurante={isRestaurante} />
              </div>

              {/* Lado Derecho: Tarjeta de Pasaporte de Reserva & Paleta */}
              <div className={`contacto-card lg:col-span-6 p-6 sm:p-10 rounded-3xl shadow-2xl transition-colors ${
                isLight
                  ? isRestaurante
                    ? "bg-white/90 backdrop-blur-xl border border-[#A45D41]/30 text-[#2A1B14]"
                    : "bg-white/90 backdrop-blur-xl border border-[#8D996E]/30 text-[#1A2219]"
                  : isRestaurante
                  ? "bg-[#140D0B]/90 backdrop-blur-xl border border-[#A45D41]/35 text-[#F5F2ED]"
                  : "glass-panel-dark border border-[#8D996E]/25 text-[#F5F2ED]"
              }`}>
                <div className="mb-6">
                  <span className={`text-xs sm:text-sm font-mono uppercase tracking-widest block mb-2 ${
                    isRestaurante ? "text-[#D48B6A]" : isLight ? "text-[#5B6D49]" : "text-[#8D996E]"
                  }`}>
                    {isRestaurante ? t.contacto.cardBadgeRest : t.contacto.cardBadgeChalets}
                  </span>
                  <h3 className={`text-2xl sm:text-3xl font-light ${
                    isLight ? (isRestaurante ? "text-[#2A1B14]" : "text-[#1A2219]") : "text-[#F5F2ED]"
                  }`}>
                    {isRestaurante ? t.contacto.cardTitleRest : t.contacto.cardTitleChalets}
                  </h3>
                </div>

                <div className="space-y-3.5">
                  <a
                    href={`mailto:pazionartchalets@gmail.com?subject=${encodeURIComponent(
                      isRestaurante ? t.contacto.cardTitleRest : t.contacto.cardTitleChalets
                    )}&body=${encodeURIComponent(
                      isRestaurante ? t.contacto.waMsgRest : t.contacto.waMsgChalets
                    )}`}
                    className={`w-full py-4 rounded-2xl text-xs sm:text-sm font-semibold tracking-[0.18em] uppercase transition-all duration-300 shadow-xl flex items-center justify-center gap-2.5 cursor-pointer hover:scale-[1.02] ${
                      isRestaurante
                        ? "bg-[#A45D41] hover:bg-[#bd7356] text-[#F5F2ED]"
                        : isLight
                        ? "bg-[#5B6D49] hover:bg-[#4a5a3b] text-[#F5F2ED]"
                        : "bg-[#8D996E] hover:bg-[#9eb07d] text-[#151D14]"
                    }`}
                  >
                    <Mail className="w-4 h-4" />
                    <span>{t.contacto.sendEmailBtn}</span>
                  </a>

                  <a
                    href={`https://wa.me/573505791093?text=${encodeURIComponent(
                      isRestaurante ? t.contacto.waMsgRest : t.contacto.waMsgChalets
                    )}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full py-4 rounded-2xl text-xs sm:text-sm font-semibold tracking-[0.18em] uppercase transition-all duration-300 flex items-center justify-center gap-2.5 cursor-pointer hover:scale-[1.02] bg-[#25D366] hover:bg-[#20ba5a] text-[#121B12] shadow-lg"
                  >
                    <WhatsAppIcon className="w-5 h-5 shrink-0" />
                    <span>{t.contacto.connectWaBtn}</span>
                    <ExternalLink className="w-3.5 h-3.5 opacity-70" />
                  </a>

                  <button
                    type="button"
                    onClick={() => openBookingFor(isRestaurante ? "Mesa Íntima en el Restaurante" : "Chalet Susurros")}
                    className={`w-full text-center text-xs sm:text-sm font-mono tracking-wider underline transition-opacity cursor-pointer pt-2 block ${
                      isLight ? "text-[#1A2219]/65 hover:text-[#1A2219]" : "text-[#F5F2ED]/65 hover:text-[#F5F2ED]"
                    }`}
                  >
                    {t.contacto.openModalBtn}
                  </button>
                </div>
              </div>
            </div>

            {/* Footer con imagotipo y créditos */}
            <footer className={`site-footer pt-8 pb-4 border-t flex flex-col items-center gap-4 transition-colors ${
              isLight
                ? isRestaurante
                  ? "border-[#A45D41]/20 text-[#2A1B14]/75"
                  : "border-[#8D996E]/20 text-[#1A2219]/75"
                : isRestaurante
                ? "border-[#A45D41]/20 text-[#F5F2ED]/65"
                : "border-[#8D996E]/15 text-[#F5F2ED]/65"
            }`}>
              <div className="w-full flex flex-col sm:flex-row items-center justify-between text-xs sm:text-sm font-light gap-3">
                <div className="flex items-center gap-2.5">
                  <div className="w-6 h-6 relative">
                    <Image
                      src="/brand/simbolo-pazionart.svg"
                      alt="Pazionart"
                      fill
                      className="object-contain"
                    />
                  </div>
                  <span>© {new Date().getFullYear()} Pazionart. {t.contacto.rightsReserved}</span>
                </div>
                <div className={`text-xs tracking-widest font-mono font-medium ${
                  isRestaurante ? "text-[#D48B6A]" : isLight ? "text-[#5B6D49]" : "text-[#8D996E]"
                }`}>
                  {isRestaurante ? t.contacto.footerTagRest : t.contacto.footerTagChalets}
                </div>
              </div>

              {/* Enlaces rastreables entre las páginas principales (SEO): clic normal = cambio de mundo sin recargar */}
              <nav
                aria-label="Pazionart"
                className="w-full flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-xs sm:text-sm font-light tracking-wide"
              >
                <Link
                  href="/"
                  onClick={(e) => {
                    // El cambio de mundo usa replaceState (fuera del router): volver al umbral aquí mismo.
                    if (!isPlainClick(e)) return;
                    e.preventDefault();
                    try {
                      window.history.replaceState(null, "", "/");
                    } catch {}
                    window.scrollTo({ top: 0 });
                    handleOpenThreshold();
                  }}
                  className="underline-offset-2 hover:underline"
                >
                  {t.nav.homeName}
                </Link>
                {(["chalets", "restaurante"] as const).map((world) => (
                  <a
                    key={world}
                    href={`/${world}`}
                    aria-current={!showThreshold && activeWorld === world ? "page" : undefined}
                    onClick={(e) => {
                      if (!isPlainClick(e)) return;
                      e.preventDefault();
                      handleWorldSelection(world);
                      window.scrollTo({ top: 0 });
                    }}
                    className="underline-offset-2 hover:underline"
                  >
                    {world === "chalets" ? t.nav.chaletsName : t.nav.restaurantName}
                  </a>
                ))}
                <a href={BUSINESS.whatsapp} target="_blank" rel="noopener noreferrer" className="underline-offset-2 hover:underline">
                  WhatsApp {BUSINESS.phoneDisplay}
                </a>
              </nav>

              {/* Enlaces legales (Ley 1581 de 2012) */}
              <nav
                aria-label="Legal"
                className="w-full flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-[11px] sm:text-xs font-light"
              >
                <Link href={PRIVACY_POLICY_PATH} className="underline-offset-2 hover:underline">
                  {t.contacto.privacyPolicy}
                </Link>
                <Link href={COOKIE_POLICY_PATH} className="underline-offset-2 hover:underline">
                  {t.contacto.cookiePolicy}
                </Link>
                <CookiePreferencesButton
                  label={t.contacto.cookiePrefs}
                  className="underline-offset-2 hover:underline cursor-pointer"
                />
              </nav>

              {/* Firma de Desarrollador Oficial ENERGYSOFTmedia® */}
              <div className={`w-full pt-3.5 border-t flex items-center justify-center ${
                isLight
                  ? isRestaurante
                    ? "border-[#A45D41]/15"
                    : "border-[#8D996E]/15"
                  : isRestaurante
                  ? "border-[#A45D41]/15"
                  : "border-[#8D996E]/15"
              }`}>
                <EnergySoftSignature />
              </div>
            </footer>
          </div>
        </section>
      </main>
    </SmoothScroll>
  );
}
