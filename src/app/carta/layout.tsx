import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Carta | Pazionart Restaurante",
  description: "Carta del restaurante Pazionart en Santa Elena, Medellín. Escanea el QR de tu mesa para pedir.",
  referrer: "no-referrer",
  // App de pedidos por QR: sin texto rastreable. La carta pública indexable será otra página.
  robots: { index: false, follow: false },
  // Instalable en las tablets de los chalets: sin start_url, la app abre el enlace del chalet desde el que se instaló.
  manifest: "/carta.webmanifest",
  appleWebApp: { capable: true, title: "Pazionart", statusBarStyle: "black" },
  icons: { apple: "/brand/app/apple-touch-icon.png" },
};

export default function CartaLayout({ children }: { children: React.ReactNode }) {
  return children;
}
