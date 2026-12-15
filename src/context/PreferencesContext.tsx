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

    if (savedTheme === "light") {
      document.documentElement.classList.add("light-theme");
    } else if (savedTheme === "dark") {
      document.documentElement.classList.remove("light-theme");
    }
    if (savedLang) {
      document.documentElement.lang = savedLang;
    }

    const frame = window.requestAnimationFrame(() => {
      if (savedTheme) setThemeState(savedTheme);
      if (savedLang) setLangState(savedLang);
    });

    return () => {
      window.cancelAnimationFrame(frame);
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
