import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Reunión · Pazionart",
  description: "Entra a la reunión de Pazionart con tu enlace, sin crear cuenta.",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
  openGraph: {
    title: "Te invitaron a una reunión de Pazionart",
    description: "Entra con tu enlace, sin crear cuenta. Deja de servir cuando la reunión termina.",
  },
};

export default function ReunionLayout({ children }: { children: React.ReactNode }) {
  return children;
}
