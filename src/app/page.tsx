import type { Metadata } from "next";
import HomeView from "@/components/HomeView";
import { PAGES, SITE_URL, KEYWORDS, buildJsonLd } from "@/lib/seo";

const page = PAGES.home;

export const metadata: Metadata = {
  title: page.title,
  description: page.description,
  keywords: KEYWORDS,
  alternates: {
    // Sin hreflang mientras no exista una versión /en: apuntar todos los idiomas a la misma URL no aporta.
    canonical: SITE_URL,
  },
  openGraph: {
    title: page.ogTitle,
    description: page.description,
    url: SITE_URL,
    siteName: "Pazionart",
    locale: "es_CO",
    type: "website",
    images: [
      {
        url: "/og/og-home.jpg",
        width: 1200,
        height: 630,
        alt: "Pazionart · Chalets con Jacuzzi y Restaurante a la Leña en Santa Elena, Medellín",
        type: "image/jpeg",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: page.ogTitle,
    description: page.description,
    images: ["/og/og-home.jpg"],
  },
};

export default function HomePage() {
  const jsonLd = buildJsonLd("home");

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <HomeView headline={page.headline} />
    </>
  );
}
