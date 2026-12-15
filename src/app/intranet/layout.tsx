import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Intranet · Pazionart",
  description: "Espacio interno operativo del equipo Pazionart en Santa Elena.",
  robots: {
    index: false,
    follow: false,
    googleBot: {
      index: false,
      follow: false,
    },
  },
};

export default function IntranetLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
