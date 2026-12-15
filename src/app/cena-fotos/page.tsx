import type { Metadata } from "next";
import CenaGallery from "@/components/CenaGallery";

export const metadata: Metadata = {
  title: "Fotos · Cena bajo las estrellas · Pazionart",
  description:
    "Galería de fotos y videos de la Cena bajo las estrellas, el programa social de Pazionart y la Fundación El Arca de la Alianza.",
  // Pública para quien tenga el enlace, pero fuera de los buscadores: son fotos de personas.
  robots: { index: false, follow: false },
};

export default function CenaFotosPage() {
  return <CenaGallery />;
}
