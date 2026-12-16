import type { Metadata } from "next";
import PublicUpload from "@/components/PublicUpload";

export const metadata: Metadata = {
  title: "Subir contenido · Pazionart",
  description: "Comparte fotos y videos con el equipo de Pazionart.",
  // Solo para quien tenga el enlace: fuera de los buscadores.
  robots: { index: false, follow: false },
};

export default function SubirPage() {
  return <PublicUpload />;
}
