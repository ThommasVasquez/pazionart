import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Verificar documento | Pazionart",
  description: "Confirma que un certificado, liquidación, desprendible o documento soporte de Pazionart es auténtico.",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

export default function VerificarLayout({ children }: { children: React.ReactNode }) {
  return children;
}
