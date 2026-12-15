"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  ImageOff,
  Loader2,
  Play,
  UploadCloud,
  X,
} from "lucide-react";
import EnergySoftSignature from "@/components/EnergySoftSignature";
import { usePreferences } from "@/context/PreferencesContext";
import {
  CENA_API_BASE,
  fetchCenaGallery,
  isHeic,
  type CenaMediaItem,
} from "@/lib/cena";

/**
 * Galería pública de la Cena bajo las estrellas: cualquiera con el enlace la ve,
 * sin iniciar sesión y sin descargar (fotos y videos se abren en el navegador).
 */
export default function CenaGallery() {
  const { theme } = usePreferences();
  const isLight = theme === "light";
  const [items, setItems] = useState<CenaMediaItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [openIndex, setOpenIndex] = useState<number | null>(null);
  const [broken, setBroken] = useState<Record<string, boolean>>({});

  useEffect(() => {
    let cancelled = false;
    fetchCenaGallery()
      .then((list) => {
        if (!cancelled) setItems(list);
      })
      .catch((err: unknown) => {
        if (!cancelled) setError(err instanceof Error ? err.message : "No se pudo cargar la galería.");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const close = useCallback(() => setOpenIndex(null), []);
  const step = useCallback(
    (delta: number) =>
      setOpenIndex((i) => (i === null || items.length === 0 ? i : (i + delta + items.length) % items.length)),
    [items.length]
  );

  // Teclado y bloqueo del scroll de fondo mientras el visor está abierto.
  useEffect(() => {
    if (openIndex === null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
      if (e.key === "ArrowRight") step(1);
      if (e.key === "ArrowLeft") step(-1);
    };
    const prev = document.documentElement.style.overflow;
    document.documentElement.style.overflow = "hidden";
    window.addEventListener("keydown", onKey);
    return () => {
      document.documentElement.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
    };
  }, [openIndex, close, step]);

  const current = openIndex === null ? null : items[openIndex];
  const photos = items.filter((i) => i.type === "image").length;
  const videos = items.length - photos;

  return (
    <main className="min-h-screen bg-[#0D162B] text-[#FBF6EC]">
      <div
        className="min-h-screen"
        style={{
          backgroundImage: [
            "radial-gradient(circle at 85% 8%, rgba(242,181,68,0.14), transparent 38%)",
            "radial-gradient(1.2px 1.2px at 18% 12%, rgba(242,181,68,0.7) 50%, transparent 100%)",
            "radial-gradient(1px 1px at 72% 22%, rgba(251,246,236,0.45) 50%, transparent 100%)",
          ].join(", "),
        }}
      >
        <header className="mx-auto max-w-6xl px-4 sm:px-8 pt-8 sm:pt-12 pb-6 space-y-5">
          <Link
            href="/"
            className="inline-flex items-center gap-2 text-xs font-mono uppercase tracking-[0.18em] text-[#F2B544] hover:text-[#FFC75E]"
          >
            <ArrowLeft className="w-4 h-4" /> Pazionart
          </Link>
          <div className="space-y-2">
            <p className="text-[11px] font-mono uppercase tracking-[0.2em] text-[#F2B544]">
              Pazionart × Fundación El Arca de la Alianza
            </p>
            <h1 className="text-3xl sm:text-5xl font-semibold leading-tight">
              Cena bajo las estrellas
            </h1>
            <p className="text-sm sm:text-base text-[#C9D0DE] max-w-2xl">
              Los recuerdos que compartieron voluntarios e invitados. Toca cualquier
              foto o video para verlo en grande.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            {!loading && !error && (
              <span className="text-xs text-[#9BA7BF]">
                {photos} {photos === 1 ? "foto" : "fotos"} · {videos} {videos === 1 ? "video" : "videos"}
              </span>
            )}
            <a
              href={CENA_API_BASE}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#F2B544] hover:bg-[#FFC75E] text-[#14213D] text-xs font-bold uppercase tracking-[0.1em]"
            >
              <UploadCloud className="w-4 h-4" /> Comparte tus fotos
            </a>
          </div>
        </header>

        <section className="mx-auto max-w-6xl px-3 sm:px-8 pb-14" aria-live="polite">
          {loading && (
            <div className="flex items-center justify-center gap-2 py-24 text-[#C9D0DE]">
              <Loader2 className="w-5 h-5 animate-spin" /> Cargando la galería…
            </div>
          )}
          {error && (
            <p className="py-24 text-center text-red-300" role="alert">
              {error}
            </p>
          )}
          {!loading && !error && items.length === 0 && (
            <p className="py-24 text-center text-[#C9D0DE]">
              Todavía no hay fotos. ¡Sé el primero en compartir las tuyas!
            </p>
          )}

          {items.length > 0 && (
            <ul className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2 sm:gap-3">
              {items.map((item, idx) => (
                <li key={item.id}>
                  <button
                    type="button"
                    onClick={() => setOpenIndex(idx)}
                    className="group relative block w-full aspect-square overflow-hidden rounded-xl sm:rounded-2xl bg-[#14213D] border border-[#FBF6EC]/10 hover:border-[#F2B544]/60 focus-visible:outline-2 focus-visible:outline-[#F2B544] cursor-pointer"
                    aria-label={item.type === "video" ? `Ver video ${idx + 1}` : `Ver foto ${idx + 1}`}
                  >
                    {item.type === "image" ? (
                      broken[item.id] ? (
                        <span className="absolute inset-0 flex flex-col items-center justify-center gap-1.5 p-2 text-center text-[11px] text-[#9BA7BF]">
                          <ImageOff className="w-6 h-6" />
                          {isHeic(item) ? "Foto HEIC: tócala para abrirla" : "Vista previa no disponible"}
                        </span>
                      ) : (
                        // eslint-disable-next-line @next/next/no-img-element -- archivos externos del Worker, sin optimizar (export estático)
                        <img
                          src={item.url}
                          alt=""
                          loading="lazy"
                          decoding="async"
                          onError={() => setBroken((b) => ({ ...b, [item.id]: true }))}
                          className="absolute inset-0 w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                        />
                      )
                    ) : (
                      <>
                        <video
                          src={`${item.url}#t=0.1`}
                          preload="metadata"
                          muted
                          playsInline
                          className="absolute inset-0 w-full h-full object-cover pointer-events-none"
                        />
                        <span className="absolute inset-0 flex items-center justify-center bg-black/25">
                          <span className="w-12 h-12 rounded-full bg-[#F2B544] text-[#14213D] flex items-center justify-center shadow-lg">
                            <Play className="w-5 h-5 ml-0.5" />
                          </span>
                        </span>
                      </>
                    )}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>

        <footer
          className={`py-6 flex justify-center border-t ${
            isLight ? "bg-[#FBF6EC] border-[#14213D]/10" : "border-[#FBF6EC]/10"
          }`}
        >
          <EnergySoftSignature />
        </footer>
      </div>

      {/* Visor a pantalla completa */}
      {current && openIndex !== null && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={current.type === "video" ? "Video de la Cena" : "Foto de la Cena"}
          data-lenis-prevent
          className="fixed inset-0 z-[150] bg-black/95 flex flex-col"
        >
          <div className="flex items-center justify-between gap-3 px-3 sm:px-6 pt-[max(0.75rem,env(safe-area-inset-top))] pb-2 text-sm text-[#C9D0DE]">
            <span className="font-mono text-xs">
              {openIndex + 1} / {items.length}
            </span>
            <div className="flex items-center gap-1">
              <a
                href={current.url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg hover:bg-white/10 text-xs"
              >
                <ExternalLink className="w-4 h-4" /> Abrir original
              </a>
              <button
                type="button"
                onClick={close}
                aria-label="Cerrar"
                className="w-10 h-10 rounded-full flex items-center justify-center hover:bg-white/10 cursor-pointer"
              >
                <X className="w-6 h-6" />
              </button>
            </div>
          </div>

          <div
            className="relative flex-1 min-h-0 flex items-center justify-center px-2 sm:px-16 pb-[max(1rem,env(safe-area-inset-bottom))]"
            onClick={(e) => {
              if (e.target === e.currentTarget) close();
            }}
          >
            {current.type === "image" ? (
              // eslint-disable-next-line @next/next/no-img-element -- archivos externos del Worker
              <img
                key={current.id}
                src={current.url}
                alt=""
                className="max-w-full max-h-full object-contain rounded-lg"
              />
            ) : (
              <video
                key={current.id}
                src={current.url}
                controls
                autoPlay
                playsInline
                className="max-w-full max-h-full rounded-lg bg-black"
              />
            )}

            {items.length > 1 && (
              <>
                <button
                  type="button"
                  onClick={() => step(-1)}
                  aria-label="Anterior"
                  className="absolute left-1 sm:left-4 top-1/2 -translate-y-1/2 w-11 h-11 rounded-full bg-black/50 hover:bg-white/15 text-white flex items-center justify-center cursor-pointer"
                >
                  <ChevronLeft className="w-6 h-6" />
                </button>
                <button
                  type="button"
                  onClick={() => step(1)}
                  aria-label="Siguiente"
                  className="absolute right-1 sm:right-4 top-1/2 -translate-y-1/2 w-11 h-11 rounded-full bg-black/50 hover:bg-white/15 text-white flex items-center justify-center cursor-pointer"
                >
                  <ChevronRight className="w-6 h-6" />
                </button>
              </>
            )}
          </div>
        </div>
      )}
    </main>
  );
}
