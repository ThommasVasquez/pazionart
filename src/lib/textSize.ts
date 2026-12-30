import { useSyncExternalStore } from "react";

/** Tamaño de letra de la intranet: se elige en «Mi perfil» y se recuerda en cada dispositivo (los estilos están en globals.css). */
export const TEXT_SIZES = [
  { id: "sm", label: "Pequeña" },
  { id: "md", label: "Normal" },
  { id: "lg", label: "Grande" },
  { id: "xl", label: "Muy grande" },
] as const;
export type TextSize = (typeof TEXT_SIZES)[number]["id"];

const KEY = "pazionart_text_size";
const listeners = new Set<() => void>();
let current: TextSize | null = null;

function read(): TextSize {
  if (current) return current;
  let saved: string | null = null;
  try {
    saved = window.localStorage.getItem(KEY);
  } catch {}
  return (current = TEXT_SIZES.find((s) => s.id === saved)?.id ?? "md");
}

const paint = (size: TextSize) => document.documentElement.setAttribute("data-pz-text", size);

export function setTextSize(size: TextSize) {
  current = size;
  try {
    window.localStorage.setItem(KEY, size);
  } catch {}
  paint(size);
  listeners.forEach((fn) => fn());
}

/** Lo aplica mientras la intranet está abierta; el sitio público conserva su tamaño. */
export function applyTextSize() {
  paint(read());
  return () => document.documentElement.removeAttribute("data-pz-text");
}

export const useTextSize = () =>
  useSyncExternalStore(
    (fn) => {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    read,
    () => "md" as TextSize
  );
