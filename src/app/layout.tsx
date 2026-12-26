import type { Metadata, Viewport } from "next";
import { Montserrat } from "next/font/google";
import localFont from "next/font/local";
import Script from "next/script";
import "./globals.css";
import { PreferencesProvider } from "@/context/PreferencesContext";
import CookieConsent from "@/components/CookieConsent";
import { PAGES, SITE_URL, KEYWORDS } from "@/lib/seo";
import { SPLASH_SEEN_KEY, SPLASH_SKIP_ATTR } from "@/lib/splash";

const betterDay = localFont({
  src: "./fonts/BetterDay.otf",
  variable: "--font-better-day",
  weight: "400",
  style: "normal",
  display: "swap",
});

const montserrat = Montserrat({
  subsets: ["latin"],
  variable: "--font-montserrat",
  weight: ["300", "400", "500", "600", "700", "800"],
  style: ["normal", "italic"],
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: PAGES.home.title,
    template: "%s",
  },
  description: PAGES.home.description,
  applicationName: "Pazionart",
  keywords: KEYWORDS,
  authors: [{ name: "Pazionart", url: SITE_URL }],
  creator: "Pazionart",
  publisher: "Pazionart",
  category: "travel",
  formatDetection: {
    email: true,
    address: true,
    telephone: true,
  },
  // Sin manifest: el sitio público no se instala como app. La app es solo la intranet (ver /intranet.webmanifest).
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-video-preview": -1,
      "max-image-preview": "large",
      "max-snippet": -1,
    },
  },
  icons: {
    icon: [
      { url: "/brand/favicon-pazionart.svg", type: "image/svg+xml" },
      { url: "/favicon.ico", sizes: "any" },
    ],
    apple: "/brand/apple-touch-icon.png",
  },
  // Valores por defecto. Sin og:url: cada página indexable declara la suya (si no, todas decían ser la portada).
  openGraph: {
    title: PAGES.home.ogTitle,
    description: PAGES.home.description,
    siteName: "Pazionart",
    images: [
      {
        url: "/og/og-home.jpg",
        width: 1200,
        height: 630,
        alt: "Pazionart · Chalets con Jacuzzi y Restaurante a la Leña en Santa Elena, Medellín",
        type: "image/jpeg",
      },
    ],
    locale: "es_CO",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: PAGES.home.ogTitle,
    description: PAGES.home.description,
    images: ["/og/og-home.jpg"],
  },
  other: {
    "geo.region": "CO-ANT",
    "geo.placename": "Santa Elena, Medellín, Antioquia, Colombia",
    "ICBM": "6.213847, -75.502706",
    "geo.position": "6.213847;-75.502706",
  },
};

// Con ?splash en la dirección se ve siempre (para revisarla), aunque ya se haya visto o el sistema pida reducir movimiento.
const SPLASH_SKIP_SCRIPT = `try{if(/[?&]splash/.test(location.search))sessionStorage.removeItem("${SPLASH_SEEN_KEY}");else if(sessionStorage.getItem("${SPLASH_SEEN_KEY}")||matchMedia("(prefers-reduced-motion: reduce)").matches)document.documentElement.setAttribute("${SPLASH_SKIP_ATTR}","")}catch(e){}`;

export const viewport: Viewport = {
  themeColor: "#212B20",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="es-CO" className={`${montserrat.variable} ${betterDay.variable} antialiased`}>
      <body className="font-sans selection:bg-[#A45D41] selection:text-[#F5F2ED] transition-colors duration-500">
        {/* Antes del primer pintado: sin entrada animada si ya se vio en esta sesión o con «reducir movimiento». */}
        <script dangerouslySetInnerHTML={{ __html: SPLASH_SKIP_SCRIPT }} />
        <PreferencesProvider>
          {children}
          <CookieConsent />
        </PreferencesProvider>
        {/* La app instalada solo abre la intranet (y su inicio de sesión). */}
        {/* ?v= cambia la URL: el navegador guarda este archivo hasta 4 h. Súbelo al editarlo. */}
        <Script src="/app-guard.js?v=3" strategy="beforeInteractive" />
        {/* Invitación «Cena bajo las estrellas» (4ª edición). Deja de mostrarse sola el 12/12/2026. */}
        <Script
          src="/cena-modal/cena-modal.js"
          strategy="afterInteractive"
          data-href="https://wa.me/19547071750"
          data-donate-href="https://checkout.wompi.co/l/VPOS_zoXzgj"
          data-delay="5"
          data-snooze-days="0"
        />
      </body>
    </html>
  );
}
