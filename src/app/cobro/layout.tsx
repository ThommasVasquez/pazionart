import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Tu cotización | Pazionart",
  description: "Revisa, aprueba y paga tu cotización o cuenta con Pazionart.",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

export default function CobroLayout({ children }: { children: React.ReactNode }) {
  return children;
}
