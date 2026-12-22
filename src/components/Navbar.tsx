"use client";

import { useState, useEffect } from "react";
import Image from "next/image";
import { Menu, X, Compass, Sparkles, Home, UtensilsCrossed, User } from "lucide-react";
import LogoTexto from "@/components/LogoTexto";
import ThemeSwitch from "@/components/ThemeSwitch";
import LanguageSwitch from "@/components/LanguageSwitch";
import AccountModal, {
  AUTH_API_BASE,
  SESSION_TOKEN_KEY,
  type PazionartUser,
  type UserChannel,
} from "@/components/AccountModal";
import WorldCrossPromo from "@/components/WorldCrossPromo";
import { usePreferences } from "@/context/PreferencesContext";
import { isPlainClick } from "@/lib/spaLink";

interface NavbarProps {
  onOpenBooking: () => void;
  onOpenThreshold?: () => void;
  activeWorld?: "chalets" | "restaurante";
  onSelectWorld?: (world: "chalets" | "restaurante") => void;
  isSplashActive?: boolean;
}

export default function Navbar({
  onOpenBooking,
  onOpenThreshold,
  activeWorld = "chalets",
  onSelectWorld,
  isSplashActive = false,
}: NavbarProps) {
  const [isScrolled, setIsScrolled] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isAccountModalOpen, setIsAccountModalOpen] = useState(false);
  const [currentUser, setCurrentUser] = useState<PazionartUser | null>(null);
  const [userChannels, setUserChannels] = useState<UserChannel[]>([]);

  // Verificar sesión guardada al cargar
  useEffect(() => {
    let active = true;
    const token =
      typeof window !== "undefined"
        ? window.localStorage.getItem(SESSION_TOKEN_KEY)
        : null;
    if (!token) return;

    fetch(`${AUTH_API_BASE.replace(/\/$/, "")}/api/me`, {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then((res) => (res.ok ? res.json() : null))
      .then(
        (
          data: {
            ok?: boolean;
            user?: PazionartUser;
            channels?: UserChannel[];
          } | null
        ) => {
          if (!active) return;
          if (data?.ok && data.user) {
            setCurrentUser(data.user);
            setUserChannels(data.channels || []);
          } else {
            window.localStorage.removeItem(SESSION_TOKEN_KEY);
          }
        }
      )
      .catch(() => {});

    return () => {
      active = false;
    };
  }, []);

  const handleAuthSuccess = (
    user: PazionartUser,
    token: string,
    channels: UserChannel[]
  ) => {
    try {
      window.localStorage.setItem(SESSION_TOKEN_KEY, token);
    } catch {}
    setCurrentUser(user);
    setUserChannels(channels);
  };

  const handleLogout = async () => {
    const token =
      typeof window !== "undefined"
        ? window.localStorage.getItem(SESSION_TOKEN_KEY)
        : null;
    try {
      if (token) {
        await fetch(`${AUTH_API_BASE.replace(/\/$/, "")}/api/logout`, {
          method: "POST",
          headers: { Authorization: `Bearer ${token}` },
        });
      }
    } catch {}
    try {
      window.localStorage.removeItem(SESSION_TOKEN_KEY);
    } catch {}
    setCurrentUser(null);
    setUserChannels([]);
  };

  // Con el menú abierto se ocultan los botones flotantes (WhatsApp, audio) para que no tapen el menú.
  useEffect(() => {
    const root = document.documentElement;
    if (isMobileMenuOpen) root.dataset.menuOpen = "";
    else delete root.dataset.menuOpen;
    return () => {
      delete root.dataset.menuOpen;
    };
  }, [isMobileMenuOpen]);
  const { t, theme, lang } = usePreferences();
  const isLight = theme === "light";
  const isEn = lang === "en";

  useEffect(() => {
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 20);
    };
    window.addEventListener("scroll", handleScroll);
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  const navLinks =
    activeWorld === "restaurante"
      ? [
          { name: t.nav.fogon, href: "#esencia" },
          { name: t.nav.origen, href: "#proposito" },
          { name: t.nav.menu, href: "#restaurante" },
          { name: t.nav.empresas, href: "#empresas" },
          { name: t.nav.filosofia, href: "#valores" },
          { name: t.nav.contacto, href: "#contacto" },
        ]
      : [
          { name: t.nav.esencia, href: "#esencia" },
          { name: t.nav.proposito, href: "#proposito" },
          { name: t.nav.chalets, href: "#chalets" },
          { name: t.nav.filosofia, href: "#valores" },
          { name: t.nav.galeria, href: "#galeria" },
          { name: t.nav.contacto, href: "#contacto" },
        ];

  const handleScrollTo = (e: React.MouseEvent<HTMLAnchorElement>, href: string) => {
    e.preventDefault();
    setIsMobileMenuOpen(false);
    if (typeof window !== "undefined" && window.__lenis) {
      window.__lenis.scrollTo(href, { offset: -40, duration: 1.2 });
    } else {
      const element = document.querySelector(href);
      if (element) {
        element.scrollIntoView({ behavior: "smooth" });
      }
    }
  };

  const isRestaurante = activeWorld === "restaurante";

  return (
    <>
      <header
        className={`fixed top-0 left-0 w-full z-50 transition-all duration-500 ${
          isScrolled
            ? isLight
              ? isRestaurante
                ? "h-16 bg-[#F8F3ED]/92 backdrop-blur-xl border-b border-[#A45D41]/20 shadow-md text-[#2A1B14]"
                : "h-16 bg-[#F5F2EA]/92 backdrop-blur-xl border-b border-[#8D996E]/20 shadow-md text-[#1C231A]"
              : isRestaurante
              ? "h-16 bg-[#1C1512]/95 backdrop-blur-xl border-b border-[#A45D41]/30 shadow-lg text-[#F5F2ED]"
              : "h-16 bg-[#151D14]/92 backdrop-blur-xl border-b border-[#8D996E]/20 shadow-lg text-[#F5F2ED]"
            : isLight
            ? isRestaurante
              ? "h-[72px] bg-gradient-to-b from-[#F8F3ED]/90 to-transparent text-[#2A1B14]"
              : "h-[72px] bg-gradient-to-b from-[#F5F2EA]/90 to-transparent text-[#1C231A]"
            : isRestaurante
            ? "h-[72px] bg-gradient-to-b from-[#1C1512]/85 to-transparent text-[#F5F2ED]"
            : "h-[72px] bg-gradient-to-b from-[#151D14]/80 to-transparent text-[#F5F2ED]"
        }`}
      >
        <div className="max-w-[1600px] mx-auto h-full px-4 sm:px-6 lg:px-8 xl:px-10 flex items-center justify-between gap-2 sm:gap-4 xl:gap-10">
          {/* Logo Pazionart Oficial — limpio, protagonista y con aire lateral */}
          <a
            href="#esencia"
            onClick={(e) => handleScrollTo(e, "#esencia")}
            className="flex items-center gap-2.5 sm:gap-3 xl:mr-8 2xl:mr-12 group cursor-pointer shrink-0"
          >
            <div className="relative w-8 h-8 sm:w-9 sm:h-9 md:w-10 md:h-10 transition-transform duration-300 group-hover:scale-105 shrink-0">
              <Image
                src="/brand/simbolo-pazionart.svg"
                alt="Símbolo Pazionart"
                fill
                className="object-contain"
                priority
              />
            </div>
            <div className="hidden min-[420px]:flex h-[27px] sm:h-[32px] md:h-[36px] items-center shrink-0">
              <LogoTexto
                className="h-full w-auto transition-transform duration-300 group-hover:scale-[1.02]"
                preserveAspectRatio="xMinYMid meet"
                fill={isLight ? (isRestaurante ? "#2A1B14" : "#1C231A") : "#F5F2ED"}
              />
            </div>
          </a>

          {/* Enlaces de Navegación Compactos & Elegantes */}
          <nav className="hidden xl:flex items-center gap-4 2xl:gap-6 shrink-0">
            {navLinks.map((link) => (
              <a
                key={link.name}
                href={link.href}
                onClick={(e) => handleScrollTo(e, link.href)}
                className={`text-xs 2xl:text-sm tracking-[0.14em] uppercase transition-colors relative py-1 group whitespace-nowrap ${
                  isLight
                    ? isRestaurante
                      ? "text-[#2A1B14]/80 hover:text-[#A45D41]"
                      : "text-[#1C231A]/80 hover:text-[#8D996E]"
                    : isRestaurante
                    ? "text-[#F5F2ED]/75 hover:text-[#D48B6A]"
                    : "text-[#F5F2ED]/75 hover:text-[#8D996E]"
                }`}
              >
                <span>{link.name}</span>
                <span
                  className={`absolute bottom-0 left-0 w-0 h-[1px] ${
                    isRestaurante ? "bg-[#A45D41]" : "bg-[#8D996E]"
                  } group-hover:w-full transition-all duration-300`}
                />
              </a>
            ))}
          </nav>

          {/* Botones de Control: Idioma, Modo Claro/Oscuro, Selector de Mundo + Mensajito, Reservar */}
          <div className="flex items-center gap-1.5 sm:gap-2.5">
            {/* Selector de Idioma (ES / EN) */}
            {/* En móvil vive dentro del menú desplegable */}
            <div className="hidden md:inline-flex">
              <LanguageSwitch isRestaurante={isRestaurante} />
            </div>

            {/* Acceso a Cuenta de Usuario (entre Idioma y Modo Claro/Oscuro) */}
            <div className="hidden md:inline-flex">
              <button
                type="button"
                onClick={() => setIsAccountModalOpen(true)}
                aria-label={
                  currentUser
                    ? `${currentUser.name} (${currentUser.email})`
                    : isEn
                    ? "User account"
                    : "Cuenta de usuario"
                }
                title={
                  currentUser
                    ? `${currentUser.name} · ${isEn ? "My account" : "Mi cuenta"}`
                    : isEn
                    ? "My account"
                    : "Mi cuenta"
                }
                className={`relative inline-flex items-center justify-center w-8 h-8 rounded-full overflow-hidden border transition-all duration-300 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#8D996E] hover:scale-105 ${
                  currentUser
                    ? isRestaurante
                      ? "bg-[#A45D41] border-[#A45D41] text-[#F5F2ED] font-semibold text-xs shadow-sm"
                      : "bg-[#8D996E] border-[#8D996E] text-[#151D14] font-bold text-xs shadow-sm"
                    : isLight
                    ? isRestaurante
                      ? "bg-[#D48B6A]/15 border-[#A45D41]/35 text-[#A45D41] hover:bg-[#A45D41] hover:text-[#F5F2ED]"
                      : "bg-[#8D996E]/15 border-[#8D996E]/35 text-[#5B6D49] hover:bg-[#8D996E] hover:text-[#151D14]"
                    : isRestaurante
                    ? "bg-[#18110F]/90 border-[#A45D41]/35 text-[#D48B6A] hover:border-[#D48B6A] hover:text-[#F5F2ED] shadow-sm"
                    : "bg-[#151D14]/90 border-[#8D996E]/30 text-[#8D996E] hover:border-[#8D996E] hover:text-[#F5F2ED] shadow-sm"
                }`}
              >
                {currentUser?.avatarUrl ? (
                  <Image
                    src={currentUser.avatarUrl}
                    alt={currentUser.name}
                    fill
                    className="object-cover"
                  />
                ) : currentUser ? (
                  <span>{currentUser.name.trim().charAt(0).toUpperCase()}</span>
                ) : (
                  <User className="w-4 h-4" />
                )}
              </button>
            </div>

            {/* Switch de Modo Claro / Oscuro (en móvil vive dentro del menú desplegable) */}
            <div className="hidden md:inline-flex">
              <ThemeSwitch isRestaurante={isRestaurante} />
            </div>

            {onSelectWorld ? (
              <div className="relative inline-flex items-center">
                <div
                  className={`inline-flex items-center p-0.5 rounded-full border transition-colors shadow-sm ${
                    isLight
                      ? isRestaurante
                        ? "bg-[#FAF5EF] border-[#A45D41]/30"
                        : "bg-[#F7F5EE] border-[#8D996E]/30"
                      : isRestaurante
                      ? "bg-[#140D0B]/80 border-[#A45D41]/35"
                      : "glass-panel-dark border-[#8D996E]/30"
                  }`}
                >
                  <a
                    href="/chalets"
                    aria-current={activeWorld === "chalets" ? "page" : undefined}
                    onClick={(e) => {
                      if (!isPlainClick(e)) return;
                      e.preventDefault();
                      onSelectWorld("chalets");
                    }}
                    className={`min-w-9 min-h-9 md:min-w-0 md:min-h-0 px-2.5 md:px-3.5 py-1 rounded-full text-xs font-mono uppercase tracking-wider transition-all cursor-pointer flex items-center justify-center ${
                      activeWorld === "chalets"
                        ? "bg-[#8D996E] text-[#151D14] font-semibold shadow-sm"
                        : isLight
                        ? "text-[#1C231A]/60 hover:text-[#1C231A]"
                        : "text-[#F5F2ED]/60 hover:text-[#F5F2ED]"
                    }`}
                    title={t.nav.chaletsTitleAttr}
                    aria-label={t.nav.chaletsName}
                  >
                    <Home className="w-3.5 h-3.5 md:hidden" />
                    <span className="hidden md:inline">{t.nav.chaletsName}</span>
                  </a>
                  <a
                    href="/restaurante"
                    aria-current={activeWorld === "restaurante" ? "page" : undefined}
                    onClick={(e) => {
                      if (!isPlainClick(e)) return;
                      e.preventDefault();
                      onSelectWorld("restaurante");
                    }}
                    className={`min-w-9 min-h-9 md:min-w-0 md:min-h-0 px-2.5 md:px-3.5 py-1 rounded-full text-xs font-mono uppercase tracking-wider transition-all cursor-pointer flex items-center justify-center ${
                      activeWorld === "restaurante"
                        ? "bg-[#A45D41] text-[#F5F2ED] font-semibold shadow-sm"
                        : isLight
                        ? "text-[#1C231A]/60 hover:text-[#1C231A]"
                        : "text-[#F5F2ED]/60 hover:text-[#F5F2ED]"
                    }`}
                    title={t.nav.restaurantTitleAttr}
                    aria-label={t.nav.restaurantName}
                  >
                    <UtensilsCrossed className="w-3.5 h-3.5 md:hidden" />
                    <span className="hidden md:inline">{t.nav.restaurantName}</span>
                  </a>
                </div>

                {/* Globo de mensaje ("mensajito") emergiendo del selector */}
                <WorldCrossPromo
                  activeWorld={activeWorld}
                  onSelectWorld={onSelectWorld}
                  isSplashActive={isSplashActive}
                />
              </div>
            ) : (
              onOpenThreshold && (
                <button
                  onClick={onOpenThreshold}
                  className={`hidden md:inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-mono tracking-wider transition-all duration-300 glass-panel-dark cursor-pointer group shadow-sm ${
                    isRestaurante
                      ? "border border-[#A45D41]/35 hover:border-[#A45D41]/75"
                      : "border border-[#8D996E]/30 hover:border-[#8D996E]/70"
                  } ${isLight ? "text-[#1C231A]" : "text-[#F5F2ED]/85 hover:text-[#F5F2ED]"}`}
                  title={t.nav.switchWorldsTitle}
                >
                  <Sparkles className="w-3.5 h-3.5 text-[#A45D41] transition-transform duration-300 group-hover:rotate-45" />
                  <span>
                    {activeWorld === "chalets" ? t.nav.chaletsName : t.nav.restaurantName}
                  </span>
                  <span
                    className={`text-[9px] uppercase opacity-70 group-hover:opacity-100 font-sans ${
                      isRestaurante ? "text-[#D48B6A]" : "text-[#8D996E]"
                    }`}
                  >
                    · {t.nav.switch}
                  </span>
                </button>
              )
            )}

            <button
              onClick={onOpenBooking}
              className="shrink-0 inline-flex items-center gap-1.5 px-3.5 sm:px-4 min-h-10 md:min-h-0 py-2 rounded-full text-xs md:text-sm font-semibold tracking-[0.12em] sm:tracking-[0.16em] uppercase bg-[#A45D41] hover:bg-[#bd7356] text-[#F5F2ED] transition-all duration-300 shadow-md hover:scale-[1.02] cursor-pointer"
            >
              <Compass className="hidden sm:block w-3.5 h-3.5" />
              <span>{t.nav.book}</span>
            </button>

            <button
              onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
              className={`xl:hidden shrink-0 p-2.5 rounded-full glass-panel-dark focus:outline-none cursor-pointer ${
                isLight ? "text-[#1C231A]" : "text-[#F5F2ED]"
              }`}
              aria-label={t.nav.openMenuAria}
              aria-expanded={isMobileMenuOpen}
            >
              {isMobileMenuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
            </button>
          </div>
        </div>
      </header>

      {/* Mobile Drawer */}
      <div
        className={`fixed inset-0 z-40 backdrop-blur-2xl transition-all duration-300 xl:hidden flex flex-col overflow-y-auto overscroll-contain px-8 pt-24 pb-32 ${
          isLight
            ? isRestaurante
              ? "bg-[#F8F3ED]/98 text-[#2A1B14]"
              : "bg-[#F5F2EA]/98 text-[#1C231A]"
            : isRestaurante
            ? "bg-[#1C1512]/98 text-[#F5F2ED]"
            : "bg-[#151D14]/98 text-[#F5F2ED]"
        } ${
          isMobileMenuOpen
            ? "opacity-100 pointer-events-auto"
            : "opacity-0 pointer-events-none"
        }`}
      >
        <div className="flex flex-col items-start gap-3.5 max-w-xs mx-auto my-auto w-full">
          <div className="flex items-center justify-between w-full pb-2 border-b border-[#8D996E]/20">
            <span
              className={`text-[10px] uppercase tracking-[0.3em] font-mono ${
                isRestaurante ? "text-[#D48B6A]" : "text-[#8D996E]"
              }`}
            >
              {t.nav.navIndex}
            </span>
            <div className="flex items-center gap-2">
              <LanguageSwitch isRestaurante={isRestaurante} />
              <button
                type="button"
                onClick={() => {
                  setIsMobileMenuOpen(false);
                  setIsAccountModalOpen(true);
                }}
                aria-label={
                  currentUser
                    ? `${currentUser.name} (${currentUser.email})`
                    : isEn
                    ? "User account"
                    : "Cuenta de usuario"
                }
                title={
                  currentUser
                    ? `${currentUser.name} · ${isEn ? "My account" : "Mi cuenta"}`
                    : isEn
                    ? "My account"
                    : "Mi cuenta"
                }
                className={`relative inline-flex items-center justify-center w-8 h-8 rounded-full overflow-hidden border transition-all duration-300 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#8D996E] ${
                  currentUser
                    ? isRestaurante
                      ? "bg-[#A45D41] border-[#A45D41] text-[#F5F2ED] font-semibold text-xs"
                      : "bg-[#8D996E] border-[#8D996E] text-[#151D14] font-bold text-xs"
                    : isLight
                    ? isRestaurante
                      ? "bg-[#D48B6A]/15 border-[#A45D41]/35 text-[#A45D41]"
                      : "bg-[#8D996E]/15 border-[#8D996E]/35 text-[#5B6D49]"
                    : isRestaurante
                    ? "bg-[#18110F]/90 border-[#A45D41]/35 text-[#D48B6A]"
                    : "bg-[#151D14]/90 border-[#8D996E]/30 text-[#8D996E]"
                }`}
              >
                {currentUser?.avatarUrl ? (
                  <Image
                    src={currentUser.avatarUrl}
                    alt={currentUser.name}
                    fill
                    className="object-cover"
                  />
                ) : currentUser ? (
                  <span>{currentUser.name.trim().charAt(0).toUpperCase()}</span>
                ) : (
                  <User className="w-4 h-4" />
                )}
              </button>
              <ThemeSwitch isRestaurante={isRestaurante} />
            </div>
          </div>

          {navLinks.map((link, idx) => (
            <a
              key={link.name}
              href={link.href}
              onClick={(e) => handleScrollTo(e, link.href)}
              className={`text-lg font-light tracking-[0.12em] transition-colors flex items-baseline gap-2.5 ${
                isLight
                  ? "text-[#1C231A] hover:text-[#A45D41]"
                  : "text-[#F5F2ED] hover:text-[#A45D41]"
              }`}
            >
              <span
                className={`text-xs font-mono ${
                  isRestaurante ? "text-[#D48B6A]" : "text-[#8D996E]"
                }`}
              >
                0{idx + 1}
              </span>
              <span>{link.name}</span>
            </a>
          ))}

          {onSelectWorld && (
            <div className="flex items-center gap-2 mt-3 pt-3 border-t border-[#8D996E]/20 w-full">
              <a
                href="/chalets"
                aria-current={activeWorld === "chalets" ? "page" : undefined}
                onClick={(e) => {
                  if (!isPlainClick(e)) return;
                  e.preventDefault();
                  setIsMobileMenuOpen(false);
                  onSelectWorld("chalets");
                }}
                className={`flex-1 py-2 rounded-xl text-xs font-mono uppercase tracking-wider text-center transition-all cursor-pointer ${
                  activeWorld === "chalets"
                    ? "bg-[#8D996E] text-[#151D14] font-semibold"
                    : isLight
                    ? "bg-[#F7F5EE] text-[#1C231A]/70"
                    : "glass-panel-dark text-[#F5F2ED]/70"
                }`}
              >
                {t.nav.chaletsName}
              </a>
              <a
                href="/restaurante"
                aria-current={activeWorld === "restaurante" ? "page" : undefined}
                onClick={(e) => {
                  if (!isPlainClick(e)) return;
                  e.preventDefault();
                  setIsMobileMenuOpen(false);
                  onSelectWorld("restaurante");
                }}
                className={`flex-1 py-2 rounded-xl text-xs font-mono uppercase tracking-wider text-center transition-all cursor-pointer ${
                  activeWorld === "restaurante"
                    ? "bg-[#A45D41] text-[#F5F2ED] font-semibold"
                    : isLight
                    ? "bg-[#FAF5EF] text-[#2A1B14]/70"
                    : "glass-panel-dark text-[#F5F2ED]/70"
                }`}
              >
                {t.nav.restaurantName}
              </a>
            </div>
          )}

          <button
            onClick={() => {
              setIsMobileMenuOpen(false);
              onOpenBooking();
            }}
            className="w-full mt-3 py-3 rounded-full text-center text-xs font-semibold tracking-[0.2em] uppercase bg-[#A45D41] text-[#F5F2ED] hover:bg-[#bd7356] transition-colors shadow-xl flex items-center justify-center gap-2 cursor-pointer"
          >
            <Sparkles className="w-4 h-4" />
            <span>
              {activeWorld === "restaurante" ? t.nav.bookTable : t.nav.bookChalet}
            </span>
          </button>
        </div>
      </div>

      {/* Modal de Cuenta de Usuario */}
      <AccountModal
        isOpen={isAccountModalOpen}
        onClose={() => setIsAccountModalOpen(false)}
        activeWorld={activeWorld}
        user={currentUser}
        channels={userChannels}
        onAuthSuccess={handleAuthSuccess}
        onChannelsUpdate={setUserChannels}
        onLogout={handleLogout}
      />
    </>
  );
}
