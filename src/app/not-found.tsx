import { BUSINESS } from "@/lib/seo";

/** Página 404 (en la exportación estática queda como 404.html; Cloudflare Pages la sirve con estado 404). */
export default function NotFound() {
  const links = [
    { href: "/", label: "Inicio" },
    { href: "/chalets", label: "Chalets con jacuzzi en Santa Elena" },
    { href: "/restaurante", label: "Restaurante a la leña y eventos" },
  ];
  return (
    <main className="min-h-screen flex items-center justify-center bg-[#212B20] text-[#F5F2ED] px-6 py-16">
      <div className="max-w-xl text-center space-y-6">
        <p className="font-mono text-xs tracking-[0.3em] uppercase text-[#8D996E]">Error 404</p>
        <h1 className="text-3xl sm:text-4xl font-light tracking-wide">Esta página no existe</h1>
        <p className="text-[#F5F2ED]/75 leading-relaxed">
          Puede que el enlace haya cambiado. Sigue por aquí o escríbenos y te ayudamos con tu reserva.
        </p>
        <nav aria-label="Pazionart" className="flex flex-col sm:flex-row items-center justify-center gap-3">
          {links.map((l) => (
            <a
              key={l.href}
              href={l.href}
              className="px-5 py-2.5 rounded-full border border-[#8D996E]/40 hover:border-[#8D996E] text-sm transition-colors"
            >
              {l.label}
            </a>
          ))}
        </nav>
        <a
          href={BUSINESS.whatsapp}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-block text-sm underline underline-offset-4 text-[#D48B6A]"
        >
          WhatsApp {BUSINESS.phoneDisplay}
        </a>
      </div>
    </main>
  );
}
