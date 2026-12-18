import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Tu estadía | Pazionart",
  description: "Check-in en línea y encuesta de tu estadía en Pazionart Chalets & Restaurante.",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

export default function HuespedLayout({ children }: { children: React.ReactNode }) {
  return children;
}
