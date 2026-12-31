import type { Metadata } from "next";
import { SITE_URL } from "@/lib/seo";

export const metadata: Metadata = {
  title: "Menú de hoy | Pazionart Restaurante",
  description: "El menú del día de lunes a viernes y la carta de sábados, domingos y festivos del restaurante Pazionart, en Santa Elena, Medellín.",
  alternates: { canonical: `${SITE_URL}/menu` },
  openGraph: {
    title: "Menú de hoy · Pazionart Restaurante",
    description: "Menú del día de lunes a viernes. Sábados, domingos y festivos, plato a la carta.",
    url: `${SITE_URL}/menu`,
    siteName: "Pazionart",
    locale: "es_CO",
    type: "website",
    images: [{ url: "/og/og-home.jpg", width: 1200, height: 630, alt: "Pazionart" }],
  },
  // Igual que /carta: los platos cambian cada día y no se indexan.
  robots: { index: false, follow: true },
};

export default function MenuLayout({ children }: { children: React.ReactNode }) {
  return children;
}
