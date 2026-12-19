import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Carta | Pazionart Restaurante",
  description: "Carta del restaurante Pazionart en Santa Elena, Medellín. Escanea el QR de tu mesa para pedir.",
  referrer: "no-referrer",
};

export default function CartaLayout({ children }: { children: React.ReactNode }) {
  return children;
}
