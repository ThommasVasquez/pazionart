"use client";

import React, { createContext, useContext, useState, useEffect, useRef } from "react";
import { translations, Language, Theme } from "@/lib/translations";
import { startSafeViewTransition } from "@/lib/viewTransition";
import { playMorningBirds, playNightOwl } from "@/lib/dayNightSound";
import DayNightTransition from "@/components/DayNightTransition";

interface PreferencesContextType {
  theme: Theme;
  lang: Language;
  toggleTheme: () => void;
  setTheme: (theme: Theme) => void;
  setLang: (lang: Language) => void;
  t: (typeof translations)["es"];
}

const PreferencesContext = createContext<PreferencesContextType | undefined>(undefined);

export function PreferencesProvider({ children }: { children: React.ReactNode }) {
  const [theme, setThemeState] = useState<Theme>("dark");
  const [lang, setLangState] = useState<Language>("es");
  const [skyTransition, setSkyTransition] = useState<Theme | null>(null);
  const [skyRunKey, setSkyRunKey] = useState(0);

  const flipTimerRef = useRef<number | null>(null);
  const endTimerRef = useRef<number | null>(null);

  useEffect(() => {
    let savedTheme: Theme | null = null;
    let savedLang: Language | null = null;
    try {
      const t = localStorage.getItem("pazionart_theme");
      if (t === "light" || t === "dark") savedTheme = t;
      const l = localStorage.getItem("pazionart_lang");
      if (l === "es" || l === "en") savedLang = l;
    } catch {}

    // Sin elección guardada se usa la del dispositivo. No se guarda: si el sistema cambia, la página lo sigue.
    // Los buscadores se identifican en inglés; a ellos se les deja el español para que lo indexen.
    const isBot = /bot|crawl|spider|slurp|lighthouse|preview|facebookexternalhit/i.test(navigator.userAgent);
    const systemLight = window.matchMedia("(prefers-color-scheme: light)");
    const lang0: Language = savedLang ?? (isBot || /^es\b/i.test(navigator.language || "es") ? "es" : "en");
    const showTheme = (next: Theme) => {
      document.documentElement.classList.toggle("light-theme", next === "light");
      setThemeState(next);
    };
    const theme0: Theme = savedTheme ?? (!isBot && systemLight.matches ? "light" : "dark");
    document.documentElement.classList.toggle("light-theme", theme0 === "light");
    if (savedLang || lang0 !== "es") document.documentElement.lang = lang0;

    const frame = window.requestAnimationFrame(() => {
      setThemeState(theme0);
      setLangState(lang0);
    });
    const onSystemTheme = () => {
      try {
        if (localStorage.getItem("pazionart_theme")) return;
      } catch {}
      showTheme(systemLight.matches ? "light" : "dark");
    };
    systemLight.addEventListener("change", onSystemTheme);

    return () => {
      window.cancelAnimationFrame(frame);
      systemLight.removeEventListener("change", onSystemTheme);
      if (flipTimerRef.current) window.clearTimeout(flipTimerRef.current);
      if (endTimerRef.current) window.clearTimeout(endTimerRef.current);
    };
  }, []);

  const applyThemeDom = (newTheme: Theme) => {
    setThemeState(newTheme);
    try {
      localStorage.setItem("pazionart_theme", newTheme);
    } catch {}
    if (newTheme === "light") {
      document.documentElement.classList.add("light-theme");
    } else {
      document.documentElement.classList.remove("light-theme");
    }
  };

  const setTheme = (newTheme: Theme) => {
    if (newTheme === theme) return;

    // Sonido natural breve (pajaritos para día, búho para noche)
    if (newTheme === "light") {
      playMorningBirds();
    } else {
      playNightOwl();
    }

    const prefersReducedMotion =
      typeof window !== "undefined" &&
      window.matchMedia &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    if (prefersReducedMotion || typeof window === "undefined") {
      applyThemeDom(newTheme);
      return;
    }

    if (flipTimerRef.current) window.clearTimeout(flipTimerRef.current);
    if (endTimerRef.current) window.clearTimeout(endTimerRef.current);

    // Iniciar transición poética Día ↔ Noche
    setSkyTransition(newTheme);
    setSkyRunKey((k) => k + 1);

    // Cambiar paleta suavemente justo cuando el velo del cielo alcanza su clímax
    flipTimerRef.current = window.setTimeout(() => {
      applyThemeDom(newTheme);
    }, 240);

    endTimerRef.current = window.setTimeout(() => {
      setSkyTransition(null);
    }, 1220);
  };

  const toggleTheme = () => {
    const nextTheme: Theme = theme === "dark" ? "light" : "dark";
    setTheme(nextTheme);
  };

  const setLang = (newLang: Language) => {
    startSafeViewTransition(() => {
      setLangState(newLang);
      try {
        localStorage.setItem("pazionart_lang", newLang);
        document.documentElement.lang = newLang;
      } catch {}
    });
  };

  const t = translations[lang] || translations.es;

  return (
    <PreferencesContext.Provider
      value={{
        theme,
        lang,
        toggleTheme,
        setTheme,
        setLang,
        t,
      }}
    >
      {children}
      <DayNightTransition activeTarget={skyTransition} runKey={skyRunKey} />
    </PreferencesContext.Provider>
  );
}

export function usePreferences() {
  const context = useContext(PreferencesContext);
  if (!context) {
    throw new Error("usePreferences must be used within a PreferencesProvider");
  }
  return context;
}
