import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Pazionart · Animación Oficial del Logo",
  description: "Animación caligráfica y floración del emblema oficial de Pazionart en bucle continuo.",
  robots: {
    index: false,
    follow: false,
  },
};

export default function LogoLoopLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
