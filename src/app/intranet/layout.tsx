import type { Metadata, Viewport } from "next";

export const metadata: Metadata = {
  title: "Intranet · Pazionart",
  description: "Espacio interno operativo del equipo Pazionart en Santa Elena.",
  // App instalable (PWA) propia de la intranet: arranca en /intranet, no en el sitio público.
  manifest: "/intranet.webmanifest",
  appleWebApp: {
    capable: true,
    title: "Pazionart",
    statusBarStyle: "black",
  },
  icons: {
    apple: "/brand/app/apple-touch-icon.png",
  },
  robots: {
    index: false,
    follow: false,
    googleBot: {
      index: false,
      follow: false,
    },
  },
};

export const viewport: Viewport = {
  themeColor: "#151D14",
};

export default function IntranetLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
