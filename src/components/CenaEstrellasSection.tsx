"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowRight, ClipboardList, ExternalLink, Heart, Images, Sparkles } from "lucide-react";
import { CENA_GALLERY_PATH } from "@/lib/cena";
import CenaRegistroModal from "@/components/CenaRegistroModal";
import { usePreferences } from "@/context/PreferencesContext";

interface CenaEstrellasSectionProps {
  activeWorld: "chalets" | "restaurante";
}

const WOMPI_DONATE_URL = "https://checkout.wompi.co/l/VPOS_zoXzgj";

export default function CenaEstrellasSection({
  activeWorld,
}: CenaEstrellasSectionProps) {
  const { lang, theme } = usePreferences();
  const isEn = lang === "en";
  const isLight = theme === "light";
  const isRestaurante = activeWorld === "restaurante";
  const [isRegistroOpen, setIsRegistroOpen] = useState(false);

  const roles = isEn
    ? ["Cooking & packing", "Table service", "Food donations"]
    : ["Cocina y empaque", "Servicio en mesa", "Donación de alimentos"];

  return (
    <section
      id="voluntarios-cena"
      aria-labelledby="cena-voluntarios-heading"
      className={`relative w-full py-16 md:py-24 px-6 md:px-12 overflow-hidden transition-colors duration-700 ${
        isLight
          ? isRestaurante
            ? "bg-[#F4EDE4]"
            : "bg-[#EFECE3]"
          : isRestaurante
          ? "bg-gradient-to-b from-[#191210] via-[#141A2C] to-[#17110F]"
          : "bg-gradient-to-b from-[#151D14] via-[#131C2D] to-[#141B13]"
      }`}
    >
      {/* Separador luminoso sutil */}
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-full max-w-6xl h-px bg-gradient-to-r from-transparent via-[#F2B544]/25 to-transparent pointer-events-none" />

      <div className="max-w-6xl mx-auto relative z-10">
        <div
          className="relative rounded-3xl border border-[#F2B544]/30 bg-[#14213D] text-[#FBF6EC] p-6 sm:p-10 md:p-12 shadow-2xl overflow-hidden"
          style={{
            backgroundImage: [
              "radial-gradient(circle at 88% 18%, rgba(242, 181, 68, 0.16), transparent 42%)",
              "radial-gradient(circle at 12% 85%, rgba(242, 181, 68, 0.08), transparent 38%)",
              "radial-gradient(1.3px 1.3px at 14% 22%, rgba(242, 181, 68, 0.75) 50%, transparent 100%)",
              "radial-gradient(1px 1px at 31% 74%, rgba(251, 246, 236, 0.5) 50%, transparent 100%)",
              "radial-gradient(1.5px 1.5px at 48% 16%, rgba(242, 181, 68, 0.65) 50%, transparent 100%)",
              "radial-gradient(1px 1px at 66% 30%, rgba(251, 246, 236, 0.45) 50%, transparent 100%)",
              "radial-gradient(1.4px 1.4px at 81% 14%, rgba(242, 181, 68, 0.8) 50%, transparent 100%)",
              "radial-gradient(1px 1px at 90% 62%, rgba(251, 246, 236, 0.45) 50%, transparent 100%)",
            ].join(", "),
          }}
        >
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
            {/* Columna izquierda: Narrativa y roles */}
            <div className="lg:col-span-7 space-y-5">
              <div className="flex flex-wrap items-center gap-3">
                <div className="w-11 h-11 rounded-2xl bg-[#0E1830]/80 border border-[#F2B544]/30 p-1.5 flex items-center justify-center shrink-0">
                  <Image
                    src="/cena-modal/emblem.png"
                    alt="Emblema Cena bajo las estrellas"
                    width={36}
                    height={36}
                    className="w-full h-full object-contain"
                  />
                </div>
                <span className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#F2B544]/15 border border-[#F2B544]/35 text-[#F2B544] text-xs font-mono uppercase tracking-[0.18em]">
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>
                    {isEn
                      ? "Social Program · Medellín"
                      : "Programa Social · Medellín"}
                  </span>
                </span>
              </div>

              <h2
                id="cena-voluntarios-heading"
                className="text-3xl sm:text-4xl md:text-5xl text-[#FBF6EC] leading-tight"
              >
                {isEn ? (
                  <>
                    Volunteers ·{" "}
                    <span className="text-[#F2B544]">Cena bajo las estrellas</span>
                  </>
                ) : (
                  <>
                    Voluntarios ·{" "}
                    <span className="text-[#F2B544]">Cena bajo las estrellas</span>
                  </>
                )}
              </h2>

              <p className="text-sm sm:text-base text-[#C9D0DE] font-light leading-relaxed max-w-xl">
                {isEn
                  ? "We bring warm meals, dignity, and companionship to people experiencing homelessness in Medellín. Join us with your hands in cooking, packing, serving, or donating food."
                  : "Llevamos comida caliente, dignidad y compañía a personas en situación de calle en Medellín. Súmate con tus manos en cocina, empaque, servicio o donación de alimentos."}
              </p>

              <div className="flex flex-wrap gap-2.5 pt-1">
                {roles.map((role) => (
                  <span
                    key={role}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-medium bg-[#FBF6EC]/[0.07] border border-[#FBF6EC]/15 text-[#EAE2D2]"
                  >
                    <span className="text-[#F2B544]" aria-hidden="true">
                      ✦
                    </span>
                    <span>{role}</span>
                  </span>
                ))}
              </div>
            </div>

            {/* Columna derecha: CTAs de Voluntariado y Donación */}
            <div className="lg:col-span-5 flex flex-col gap-3.5">
              <button
                type="button"
                onClick={() => setIsRegistroOpen(true)}
                className="w-full py-4 px-6 rounded-2xl bg-[#F2B544] hover:bg-[#FFC75E] text-[#14213D] font-bold text-xs sm:text-sm tracking-[0.12em] uppercase transition-all duration-300 shadow-xl shadow-[#F2B544]/15 hover:scale-[1.02] flex items-center justify-center gap-2.5 cursor-pointer"
              >
                <ClipboardList className="w-5 h-5 shrink-0" />
                <span>
                  {isEn
                    ? "Sign up as a volunteer"
                    : "Inscribirme como voluntario"}
                </span>
                <ArrowRight className="w-4 h-4 shrink-0" />
              </button>

              <a
                href={WOMPI_DONATE_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full py-3.5 px-6 rounded-2xl bg-[#FBF6EC]/[0.05] hover:bg-[#FBF6EC]/[0.1] border border-[#FBF6EC]/20 hover:border-[#F2B544]/50 text-[#FBF6EC] font-semibold text-xs sm:text-sm tracking-[0.1em] uppercase transition-all duration-300 flex items-center justify-center gap-2.5 cursor-pointer"
              >
                <Heart className="w-4 h-4 text-[#F2B544] shrink-0" />
                <span>{isEn ? "Donate via Wompi" : "Donar con Wompi"}</span>
                <ExternalLink className="w-3.5 h-3.5 opacity-70 shrink-0" />
              </a>

              <Link
                href={CENA_GALLERY_PATH}
                className="w-full py-3.5 px-6 rounded-2xl bg-[#FBF6EC]/[0.05] hover:bg-[#FBF6EC]/[0.1] border border-[#FBF6EC]/20 hover:border-[#F2B544]/50 text-[#FBF6EC] font-semibold text-xs sm:text-sm tracking-[0.1em] uppercase transition-all duration-300 flex items-center justify-center gap-2.5"
              >
                <Images className="w-4 h-4 text-[#F2B544] shrink-0" />
                <span>{isEn ? "See the photos" : "Ver fotos de la Cena"}</span>
              </Link>

              <p className="text-xs text-[#9BA7BF] text-center lg:text-left font-light pt-0.5">
                {isEn
                  ? "Participant & volunteer registration form · Donations via card, PSE or Nequi."
                  : "Registro de participantes y voluntarios · Aportes con tarjeta, PSE o Nequi."}
              </p>
            </div>
          </div>

          {/* Pie de alianza institucional */}
          <div className="mt-8 pt-5 border-t border-[#FBF6EC]/10 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs text-[#9BA7BF]">
            <span>
              {isEn ? "A social program by " : "Un programa social de "}
              <strong className="text-[#FBF6EC] font-semibold">Pazionart</strong>
              {isEn ? " and " : " y "}
              <a
                href="https://elarcadelaalianza.org"
                target="_blank"
                rel="noopener noreferrer"
                className="text-[#F2B544] hover:underline font-semibold"
              >
                Fundación El Arca de la Alianza
              </a>
            </span>

            <span className="inline-flex items-center gap-2 text-[#F2B544] font-medium">
              <span className="w-2 h-2 rounded-full bg-[#F2B544] animate-pulse" />
              <span>
                {isEn ? "Volunteer sign-ups open" : "Convocatoria de voluntarios abierta"}
              </span>
            </span>
          </div>
        </div>
      </div>

      {/* Modal interactivo de registro de participantes */}
      <CenaRegistroModal
        isOpen={isRegistroOpen}
        onClose={() => setIsRegistroOpen(false)}
      />
    </section>
  );
}
