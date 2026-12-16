"use client";

import Link from "next/link";
import EnergySoftSignature from "@/components/EnergySoftSignature";
import { usePreferences } from "@/context/PreferencesContext";
import { COOKIE_POLICY_PATH, LEGAL, PRIVACY_POLICY_PATH } from "@/lib/legal";

/** Plantilla sobria para las páginas legales; respeta el tema claro/oscuro. */
export default function LegalPage({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  const { theme } = usePreferences();
  const isLight = theme === "light";

  const palette = isLight
    ? "bg-[#F5F2ED] text-[#1A2219]/85 [&_h1]:text-[#1A2219] [&_h2]:text-[#1A2219]"
    : "bg-[#212B20] text-[#F5F2ED]/85 [&_h1]:text-[#F5F2ED] [&_h2]:text-[#F5F2ED]";
  const linkColor = isLight ? "[&_a]:text-[#A45D41]" : "[&_a]:text-[#D48B6A]";

  return (
    <main className={`min-h-screen transition-colors ${palette}`}>
      <article className={`${linkColor} mx-auto max-w-3xl px-5 sm:px-8 py-14 sm:py-20 space-y-8 text-sm sm:text-base leading-relaxed [&_h2]:text-lg sm:[&_h2]:text-xl [&_h2]:font-semibold [&_h2]:pt-4 [&_a]:underline [&_a]:underline-offset-2 [&_ul]:list-disc [&_ul]:pl-6 [&_ul]:space-y-1.5 [&_table]:w-full [&_table]:text-xs sm:[&_table]:text-sm [&_th]:text-left [&_th]:p-2 [&_th]:border-b [&_th]:border-current/20 [&_td]:p-2 [&_td]:align-top [&_td]:border-b [&_td]:border-current/10`}>
        <Link href="/" className="inline-block text-xs tracking-widest uppercase font-mono">
          ← Pazionart
        </Link>
        <header className="space-y-2">
          <h1 className="text-2xl sm:text-4xl font-semibold">{title}</h1>
          <p className="text-xs font-mono opacity-70">Vigente desde el {LEGAL.effectiveDate}</p>
        </header>
        {children}
        <nav className="pt-6 border-t border-current/15 flex flex-wrap gap-4 text-xs">
          <Link href={PRIVACY_POLICY_PATH}>Política de Tratamiento de Datos Personales</Link>
          <Link href={COOKIE_POLICY_PATH}>Política de Cookies</Link>
        </nav>
      </article>
      {/* Fuera del <article> para que no herede el estilo de enlaces. */}
      <div className="pb-10 flex justify-center">
        <EnergySoftSignature />
      </div>
    </main>
  );
}
