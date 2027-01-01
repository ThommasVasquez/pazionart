import type { Metadata } from "next";
import Link from "next/link";
import LegalPage from "@/components/LegalPage";
import { SITE_URL } from "@/lib/seo";
import { COOKIE_POLICY_PATH, LEGAL, PRIVACY_POLICY_PATH } from "@/lib/legal";

export const metadata: Metadata = {
  title: "Política de Tratamiento de Datos Personales · Pazionart",
  description:
    "Cómo Pazionart recolecta, usa y protege tus datos personales conforme a la Ley 1581 de 2012 y sus decretos reglamentarios.",
  alternates: { canonical: `${SITE_URL}${PRIVACY_POLICY_PATH}` },
  openGraph: {
    title: "Política de Tratamiento de Datos Personales · Pazionart",
    url: `${SITE_URL}${PRIVACY_POLICY_PATH}`,
    siteName: "Pazionart",
    locale: "es_CO",
    type: "website",
    images: [{ url: "/og/og-home.jpg", width: 1200, height: 630, alt: "Pazionart" }],
  },
  robots: { index: true, follow: true },
};

export default function PrivacyPolicyPage() {
  return (
    <LegalPage title="Política de Tratamiento de Datos Personales">
      <p>
        En cumplimiento de la Ley Estatutaria 1581 de 2012, el Decreto 1377 de 2013
        (compilado en el Decreto Único 1074 de 2015) y demás normas concordantes,
        Pazionart informa cómo trata los datos personales que recibe a través de{" "}
        <strong>pazionart.com</strong>, WhatsApp, correo electrónico y sus instalaciones.
      </p>

      <h2>1. Responsable del tratamiento</h2>
      <ul>
        <li>Responsable: {LEGAL.responsible}</li>
        <li>Nombre comercial: {LEGAL.tradeName}</li>
        <li>Identificación: {LEGAL.taxId}</li>
        <li>Domicilio: {LEGAL.address}</li>
        <li>
          Correo: <a href={`mailto:${LEGAL.email}`}>{LEGAL.email}</a>
        </li>
        <li>Teléfono / WhatsApp: {LEGAL.phone}</li>
      </ul>

      <h2>2. Datos que tratamos</h2>
      <ul>
        <li>
          <strong>Reservas y pagos:</strong> nombre, correo, celular, fechas, chalet o
          mesa elegidos y número de huéspedes. Los datos de la tarjeta o cuenta
          bancaria los recibe directamente la pasarela <strong>Wompi</strong>;
          Pazionart no los ve ni los guarda.
        </li>
        <li>
          <strong>Mensajes:</strong> lo que nos escribas por WhatsApp, correo o
          llamada.
        </li>
        <li>
          <strong>Equipo de trabajo:</strong> datos de contacto, cargo y turnos, y lo
          que se escribe o se habla en las herramientas internas (intranet, correo,
          Mensajes y Reuniones; las reuniones se transcriben para redactar su acta).
          Estas herramientas son de la empresa y la Dirección puede revisarlas con
          fines laborales, de seguridad y de atención de reclamos, según las normas de
          uso que cada persona acepta antes de usarlas.
        </li>
        <li>
          <strong>Reuniones por enlace:</strong> si entras a una reunión nuestra con
          un enlace, sin cuenta, guardamos el nombre que escribas, la hora de entrada y
          salida y la transcripción de lo que se habla, para redactar el acta. No
          grabamos el video. Te pedimos autorización antes de entrar.
        </li>
        <li>
          <strong>Navegación:</strong> el sitio no usa cookies propias de analítica ni
          de publicidad. Ver la <Link href={COOKIE_POLICY_PATH}>Política de Cookies</Link>.
        </li>
      </ul>
      <p>
        No solicitamos datos sensibles. No es obligatorio responder preguntas sobre
        datos sensibles ni sobre niñas, niños y adolescentes; si un menor se hospeda,
        sus datos los suministra su representante legal y se tratan respetando su
        interés superior.
      </p>

      <h2>3. Finalidades</h2>
      <ul>
        <li>Gestionar, confirmar, cobrar y facturar reservas de chalets y restaurante.</li>
        <li>Atender solicitudes, preguntas, quejas y cambios de reserva.</li>
        <li>Cumplir obligaciones legales, contables, tributarias y de registro hotelero (TRA).</li>
        <li>Gestionar la relación laboral, los turnos y la comunicación interna del equipo.</li>
        <li>
          Enviar información de promociones y eventos, <strong>solo</strong> si lo
          autorizas expresamente; puedes retirarte en cualquier momento.
        </li>
      </ul>

      <h2>4. Con quién compartimos los datos</h2>
      <p>
        Solo con encargados necesarios para prestar el servicio, que deben proteger la
        información: la pasarela de pagos Wompi (Bancolombia), WhatsApp (Meta
        Platforms) para la comunicación que tú inicias, y ENERGYSOFTmedia®, que opera
        esta plataforma con proveedores tecnológicos de alojamiento web, correo,
        videollamadas e inteligencia artificial (para pasar a texto las notas de voz del
        chat interno, transcribir las reuniones y redactar sus actas). Si quieres saber
        cuáles son esos proveedores, escríbenos y te lo informamos. Algunos de ellos guardan datos fuera de Colombia,
        en países con niveles adecuados de protección o con garantías contractuales.
        No vendemos ni alquilamos tus datos.
      </p>

      <h2>5. Tus derechos como titular</h2>
      <ul>
        <li>Conocer, actualizar y rectificar tus datos.</li>
        <li>Pedir prueba de la autorización que nos diste.</li>
        <li>Saber qué uso les hemos dado.</li>
        <li>
          Revocar la autorización o pedir que se supriman, cuando no exista un deber
          legal o contractual de conservarlos.
        </li>
        <li>Acceder gratuitamente a ellos.</li>
        <li>
          Presentar quejas ante la Superintendencia de Industria y Comercio (SIC),
          después de agotar el trámite con nosotros.
        </li>
      </ul>

      <h2>6. Cómo ejercer tus derechos</h2>
      <p>
        Escribe a <a href={`mailto:${LEGAL.email}`}>{LEGAL.email}</a> con tu nombre,
        documento, la petición y un medio de respuesta. Las <strong>consultas</strong>{" "}
        se responden en máximo diez (10) días hábiles, prorrogables cinco (5) más; los{" "}
        <strong>reclamos</strong> en máximo quince (15) días hábiles, prorrogables ocho
        (8) más, según los artículos 14 y 15 de la Ley 1581 de 2012.
      </p>

      <h2>7. Seguridad y conservación</h2>
      <p>
        Aplicamos medidas técnicas y administrativas razonables (conexión cifrada HTTPS,
        accesos restringidos). Conservamos los datos mientras dure la relación y
        después, el tiempo que exijan las normas contables, tributarias y turísticas.
      </p>

      <h2>8. Vigencia y cambios</h2>
      <p>
        Esta política rige desde el {LEGAL.effectiveDate} (actualizada el{" "}
        {LEGAL.updatedDate}: reuniones por enlace). Las bases de datos estarán
        vigentes mientras Pazionart opere. Si la cambiamos de forma sustancial, lo
        avisaremos en este sitio y, cuando aplique, pediremos de nuevo tu autorización.
      </p>
    </LegalPage>
  );
}
