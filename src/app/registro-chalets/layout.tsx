import type { Metadata } from "next";
import { SITE_URL } from "@/lib/seo";

const title = "Registro de huéspedes · Pazionart Chalets";
const description = "Llena tus datos y los de quienes te acompañan antes de llegar. Toma unos 3 minutos.";

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: `${SITE_URL}/registro-chalets` },
  openGraph: {
    title,
    description,
    url: `${SITE_URL}/registro-chalets`,
    siteName: "Pazionart",
    locale: "es_CO",
    type: "website",
    images: [{ url: "/og/og-home.jpg", width: 1200, height: 630, alt: "Pazionart" }],
  },
  robots: { index: false, follow: true },
  referrer: "no-referrer",
};

export default function RegistroChaletsLayout({ children }: { children: React.ReactNode }) {
  return children;
}
