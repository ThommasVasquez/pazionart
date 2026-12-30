"use client";

import { useEffect } from "react";
import { usePreferences } from "@/context/PreferencesContext";

/** Pone la intranet en inglés cuando se elige EN. El diccionario solo se descarga en ese caso. */
export default function IntranetLanguage() {
  const { lang } = usePreferences();
  useEffect(() => {
    if (lang !== "en") return;
    let stop: (() => void) | null = null;
    let alive = true;
    void Promise.all([import("@/lib/i18n/intranetTranslator"), import("@/lib/i18n/intranet-en.json")])
      .then(([{ translateDom }, dict]) => {
        if (alive) stop = translateDom(document.body, dict.default);
      })
      .catch(() => {});
    return () => {
      alive = false;
      stop?.();
    };
  }, [lang]);
  return null;
}
