import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Recuperar el acceso | Intranet de Pazionart",
  description: "Rescate del acceso de Seguridad informática, verificado por Intranet®.",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

export default function RescateLayout({ children }: { children: React.ReactNode }) {
  return <main className="min-h-screen bg-[#F5F2ED] text-[#1A2219] px-4 sm:px-8 py-10">{children}</main>;
}
