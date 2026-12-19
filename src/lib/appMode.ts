"use client";

import { useSyncExternalStore } from "react";

const QUERIES = ["(display-mode: standalone)", "(display-mode: fullscreen)", "(display-mode: minimal-ui)"];

function readInstalled(): boolean {
  if (typeof window === "undefined") return false;
  if ((navigator as Navigator & { standalone?: boolean }).standalone === true) return true;
  return QUERIES.some((q) => window.matchMedia?.(q).matches);
}

function subscribe(onChange: () => void) {
  const lists = QUERIES.map((q) => window.matchMedia?.(q)).filter(Boolean) as MediaQueryList[];
  lists.forEach((l) => l.addEventListener("change", onChange));
  return () => lists.forEach((l) => l.removeEventListener("change", onChange));
}

/** true cuando la página corre dentro de la app instalada (no en una pestaña del navegador). */
export function useInstalledApp(): boolean {
  return useSyncExternalStore(subscribe, readInstalled, () => false);
}
