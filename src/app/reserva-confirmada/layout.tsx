import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Confirmación de Reserva | Pazionart",
  description:
    "Estado y comprobante de tu reserva en Pazionart Chalets & Restaurante en Santa Elena, Medellín.",
  robots: {
    index: false,
    follow: false,
  },
};

export default function ReservaConfirmadaLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
