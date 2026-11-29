import type { Metadata } from "next";
import HomeView from "@/components/HomeView";
import { PAGES, SITE_URL, KEYWORDS, buildJsonLd } from "@/lib/seo";

const page = PAGES.chalets;
const canonicalUrl = `${SITE_URL}${page.path}`;

export const metadata: Metadata = {
  title: page.title,
  description: page.description,
  keywords: [
    ...KEYWORDS,
    "Chalet Susurros Santa Elena",
    "Chalet Aroma Santa Elena",
    "Chalet Bruma Santa Elena",
    "hospedaje con jacuzzi privado Santa Elena",
    "cabañas románticas Medellín",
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
        url: "/og/og-chalets.jpg",
        width: 1200,
        height: 630,
        alt: "Chalets con Jacuzzi Privado en Santa Elena, Medellín · Pazionart",
        type: "image/jpeg",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: page.ogTitle,
    description: page.description,
    images: ["/og/og-chalets.jpg"],
  },
};

export default function ChaletsPage() {
  const jsonLd = buildJsonLd("chalets");

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <HomeView initialWorld="chalets" headline={page.headline} />
    </>
  );
}
