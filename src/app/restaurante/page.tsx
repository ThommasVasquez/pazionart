import type { Metadata } from "next";
import HomeView from "@/components/HomeView";
import { PAGES, SITE_URL, KEYWORDS, buildJsonLd } from "@/lib/seo";

const page = PAGES.restaurante;
const canonicalUrl = `${SITE_URL}${page.path}`;

export const metadata: Metadata = {
  title: page.title,
  description: page.description,
  keywords: [
    ...KEYWORDS,
    "restaurante a la leña Santa Elena",
    "restaurante con música en vivo Santa Elena",
    "almuerzo campestre cerca de Medellín",
    "eventos corporativos Santa Elena Medellín",
    "integraciones empresariales Antioquia",
  ],
  alternates: {
    canonical: canonicalUrl,
  },
  openGraph: {
    title: page.ogTitle,
    description: page.description,
    url: canonicalUrl,
    siteName: "Pazionart",
    locale: "es_CO",
    type: "website",
    images: [
      {
        url: "/og/og-restaurante.jpg",
        width: 1200,
        height: 630,
        alt: "Restaurante Campestre a la Leña y Eventos en Santa Elena, Medellín · Pazionart",
        type: "image/jpeg",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: page.ogTitle,
    description: page.description,
    images: ["/og/og-restaurante.jpg"],
  },
};

export default function RestaurantePage() {
  const jsonLd = buildJsonLd("restaurante");

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <HomeView initialWorld="restaurante" headline={page.headline} />
    </>
  );
}
