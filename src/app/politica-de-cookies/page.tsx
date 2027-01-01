import type { Metadata } from "next";
import Link from "next/link";
import LegalPage from "@/components/LegalPage";
import { CookiePreferencesButton } from "@/components/CookieConsent";
import { SITE_URL } from "@/lib/seo";
import { COOKIE_POLICY_PATH, PRIVACY_POLICY_PATH } from "@/lib/legal";

export const metadata: Metadata = {
  title: "Política de Cookies · Pazionart",
  description:
    "Qué cookies y almacenamiento local usa pazionart.com, para qué sirven y cómo cambiar tu elección.",
  alternates: { canonical: `${SITE_URL}${COOKIE_POLICY_PATH}` },
  openGraph: {
    title: "Política de Cookies · Pazionart",
    url: `${SITE_URL}${COOKIE_POLICY_PATH}`,
    siteName: "Pazionart",
    locale: "es_CO",
    type: "website",
    images: [{ url: "/og/og-home.jpg", width: 1200, height: 630, alt: "Pazionart" }],
  },
  robots: { index: true, follow: true },
};

const ESSENTIAL = [
  ["pazionart_consent", "Guarda tu elección sobre privacidad y cookies, con su fecha.", "Hasta que la cambies"],
  ["pazionart_lang", "Recuerda el idioma (español / inglés).", "Hasta que la borres"],
  ["pazionart_theme", "Recuerda el tema claro u oscuro.", "Hasta que la borres"],
  ["pazionart_active_world", "Recuerda si viste Chalets o Restaurante.", "Hasta que la borres"],
  ["pazionart_splash_seq_index", "Alterna la animación de bienvenida.", "Hasta que la borres"],
  ["cbe4-modal-dismissed", "Evita repetir la invitación a la Cena bajo las estrellas.", "Hasta que la borres"],
] as const;

export default function CookiePolicyPage() {
  return (
    <LegalPage title="Política de Cookies">
      <p>
        Las cookies y el almacenamiento local son pequeños archivos o datos que un
        sitio guarda en tu navegador. Esta política explica cuáles usa{" "}
        <strong>pazionart.com</strong>. Complementa la{" "}
        <Link href={PRIVACY_POLICY_PATH}>Política de Tratamiento de Datos Personales</Link>.
      </p>

      <h2>1. Almacenamiento esencial (siempre activo)</h2>
      <p>
        No identifica a nadie, no sale de tu navegador y es necesario para que el sitio
        funcione como lo pediste. Por eso no requiere tu aceptación.
      </p>
      <div className="overflow-x-auto">
        <table>
          <thead>
            <tr>
              <th>Nombre</th>
              <th>Para qué sirve</th>
              <th>Duración</th>
            </tr>
          </thead>
          <tbody>
            {ESSENTIAL.map(([name, purpose, duration]) => (
              <tr key={name}>
                <td className="font-mono">{name}</td>
                <td>{purpose}</td>
                <td>{duration}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <h2>2. Cookies opcionales (analítica y publicidad)</h2>
      <p>
        Hoy <strong>no usamos ninguna</strong>. Si en el futuro agregamos herramientas
        de analítica o de publicidad, solo se activarán si marcas la casilla de
        cookies en el aviso, y esta tabla se actualizará.
      </p>

      <h2>3. Servicios de terceros</h2>
      <ul>
        <li>
          <strong>Wompi</strong> (pasarela de pagos): cuando pagas una reserva, su
          ventana de pago puede usar cookies propias para seguridad y prevención de
          fraude. Son necesarias para el pago que solicitaste.
        </li>
        <li>
          <strong>WhatsApp</strong>: al pulsar un botón de WhatsApp sales de este sitio
          y aplica la política de Meta.
        </li>
        <li>
          <strong>Mapa</strong>: se carga solo si pulsas «Ver mapa»; en ese momento el
          proveedor externo del mapa recibe tu dirección IP y puede usar cookies propias.
        </li>
        <li>
          <strong>Tipografías</strong>: la invitación a la Cena bajo las estrellas
          carga tipografías desde los servidores de un proveedor externo, que reciben tu dirección IP.
        </li>
      </ul>

      <h2>4. Cómo cambiar tu elección</h2>
      <p>
        Puedes cambiarla cuando quieras:{" "}
        <CookiePreferencesButton label="abrir preferencias de cookies" />. También
        puedes borrar el almacenamiento local o bloquear cookies desde la
        configuración de tu navegador.
      </p>
    </LegalPage>
  );
}
