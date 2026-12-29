import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Formulario · Pazionart",
  description: "Responde el formulario de Pazionart.",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

export default function FormularioLayout({ children }: { children: React.ReactNode }) {
  return children;
}
