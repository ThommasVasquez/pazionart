import type { Metadata } from "next";
import { SITE_URL } from "@/lib/seo";

export const metadata: Metadata = {
  title: "Registro y aceptación del huésped · Pazionart",
  description:
    "Regístrate y acepta el Reglamento de Pazionart Chalet's y nuestro Código de conducta para la prevención de la explotación sexual de niñas, niños y adolescentes (ESCNNA), en cumplimiento de la Ley 1336 de 2009.",
  alternates: { canonical: `${SITE_URL}/registro` },
  openGraph: {
    title: "Registro y aceptación del huésped · Pazionart",
    url: `${SITE_URL}/registro`,
    siteName: "Pazionart",
    locale: "es_CO",
    type: "website",
    images: [{ url: "/og/og-home.jpg", width: 1200, height: 630, alt: "Pazionart" }],
  },
  robots: { index: true, follow: true },
};

export default function RegistroLayout({ children }: { children: React.ReactNode }) {
  return children;
}
