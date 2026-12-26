/**
 * Fuente única de verdad para SEO / GEO de Pazionart.
 * Se usa en metadata, datos estructurados (JSON-LD), sección de FAQ,
 * imágenes Open Graph, sitemap y llms.txt.
 */

export const SITE_URL = "https://pazionart.com";
export const SITE_NAME = "Pazionart";

export const BUSINESS = {
  name: "Pazionart",
  legalName: "Pazionart Chalets & Restaurante",
  slogan: "Amor · Naturaleza · Arte",
  phone: "+573505791093",
  phoneDisplay: "+57 350 579 1093",
  whatsapp: "https://wa.me/573505791093",
  email: "pazionartchalets@gmail.com",
  locality: "Santa Elena",
  city: "Medellín",
  region: "Antioquia",
  country: "CO",
  countryName: "Colombia",
  distance: "45 minutos de Medellín",
  logo: `${SITE_URL}/brand/logo-pazionart-bg.png`,
  paymentMethods: "Nequi, PSE, Tarjetas de crédito y débito, Botón Bancolombia, Daviplata",
  /** Agregar aquí Instagram, Facebook, TikTok, Google Business Profile, TripAdvisor, Airbnb, Booking… */
  sameAs: [] as string[],
} as const;

/** Ubicación del negocio (ficha de Google Maps de Pazionart). */
const MAPS_QUERY = encodeURIComponent("Pazionart, Santa Elena, Medellín, Antioquia");
export const LOCATION = {
  street: "Carrera 35 Este # 10-153, Santa Elena Central",
  display: "Carrera 35 Este # 10-153, Santa Elena Central, Medellín, Antioquia",
  lat: 6.2138473,
  lng: -75.5027059,
  directionsUrl: `https://www.google.com/maps/dir/?api=1&destination=${MAPS_QUERY}&destination_place_id=ChIJexEVNQUnRI4RNoVweG4iMMg`,
  embedUrl: `https://www.google.com/maps?q=${MAPS_QUERY}&z=15&output=embed`,
} as const;

type Weekday = "Monday" | "Tuesday" | "Wednesday" | "Thursday" | "Friday" | "Saturday" | "Sunday";
export interface OpeningHours {
  /** Días para Google (schema.org). */
  days: Weekday[];
  /** Hora de 24 h, "HH:MM". */
  opens: string;
  closes: string;
  /** Texto visible en la página. */
  es: string;
  en: string;
}

/**
 * Horario del restaurante. Vacío = la página pide confirmarlo por WhatsApp.
 * Ejemplo: { days: ["Saturday", "Sunday"], opens: "08:00", closes: "20:00",
 *            es: "Sábado y domingo: 8:00 a. m. a 8:00 p. m.", en: "Saturday and Sunday: 8:00 am to 8:00 pm" }
 */
export const RESTAURANT_HOURS: OpeningHours[] = [
  {
    days: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"],
    opens: "11:00",
    closes: "20:00",
    es: "Lunes a domingo: 11:00 a. m. a 8:00 p. m.",
    en: "Monday to Sunday: 11:00 am to 8:00 pm",
  },
];

export const CHALETS = [
  {
    name: "Chalet Susurros",
    price: 280000,
    occupancy: 2,
    beds: "1 cama doble",
    description:
      "Chalet romántico para parejas con jacuzzi privado, terraza cubierta y vista al bosque de Santa Elena.",
    image: "/images/chalets/susurros-terraza-cubierta.jpg",
  },
  {
    name: "Chalet Aroma",
    price: 200000,
    occupancy: 6,
    beds: "2 camas dobles",
    description:
      "Cabaña A-Frame de estilo alpino con altillo, ventanales al jardín y capacidad de 4 a 6 huéspedes.",
    image: "/images/gallery/aroma-ventanal-jardin.jpg",
  },
  {
    name: "Chalet Bruma",
    price: 220000,
    occupancy: 6,
    beds: "2 camas dobles",
    description:
      "Cabaña familiar en madera con sala cálida, jardín privado con columpio y capacidad de 4 a 6 huéspedes.",
    image: "/images/gallery/bruma-fachada-columpio.jpg",
  },
] as const;

/** Precio en pesos con puntos de miles: 200000 → "$200.000". */
export function formatCop(value: number): string {
  return `$${value.toLocaleString("es-CO")}`;
}

/** Para textos en inglés: 200000 → "$200,000". */
export function formatUsdStyle(value: number): string {
  return `$${value.toLocaleString("en-US")}`;
}

export type ChaletName = (typeof CHALETS)[number]["name"];

/** Tarifa por noche de un chalet (fuente única: CHALETS). */
export function chaletPrice(name: ChaletName): number {
  const chalet = CHALETS.find((c) => c.name === name);
  if (!chalet) throw new Error(`Chalet desconocido: ${name}`);
  return chalet.price;
}

const chaletPrices = CHALETS.map((c) => c.price);
export const CHALET_MIN_PRICE = Math.min(...chaletPrices);
export const CHALET_PRICE_RANGE = `${formatCop(CHALET_MIN_PRICE)} - ${formatCop(Math.max(...chaletPrices))} COP por noche`;

export const KEYWORDS = [
  "Pazionart",
  "chalets en Santa Elena",
  "cabañas en Santa Elena Medellín",
  "chalet con jacuzzi privado Medellín",
  "cabañas con jacuzzi cerca de Medellín",
  "glamping Santa Elena",
  "hospedaje romántico Medellín",
  "plan de pareja Medellín",
  "cabaña familiar Santa Elena",
  "restaurante en Santa Elena",
  "restaurante campestre Medellín",
  "comida a la leña Antioquia",
  "gastronomía antioqueña",
  "eventos empresariales Santa Elena",
  "retiros corporativos cerca de Medellín",
  "turismo de naturaleza Antioquia",
];

/* ------------------------------------------------------------------ */
/* Preguntas frecuentes (visibles en la página y como FAQPage JSON-LD) */
/* ------------------------------------------------------------------ */

export interface FaqItem {
  q: string;
  a: string;
  world: "chalets" | "restaurante" | "both";
}

export const FAQ: Record<"es" | "en", FaqItem[]> = {
  es: [
    {
      world: "both",
      q: "¿Dónde queda Pazionart?",
      a: "Pazionart está en la Carrera 35 Este # 10-153, Santa Elena Central, en el corregimiento de Santa Elena, Medellín (Antioquia, Colombia), a unos 45 minutos de la ciudad, rodeado de bosque de niebla, jardines y aire de montaña.",
    },
    {
      world: "chalets",
      q: "¿Qué chalets tienen y cuánto cuesta la noche?",
      a: `Tenemos tres chalets: Chalet Susurros (${formatCop(chaletPrice("Chalet Susurros"))} COP por noche, para 2 huéspedes, con jacuzzi privado), Chalet Aroma (${formatCop(chaletPrice("Chalet Aroma"))} COP por noche, A-Frame alpino para 4 a 6 huéspedes) y Chalet Bruma (${formatCop(chaletPrice("Chalet Bruma"))} COP por noche, cabaña familiar para 4 a 6 huéspedes).`,
    },
    {
      world: "chalets",
      q: "¿Tienen chalets con jacuzzi privado cerca de Medellín?",
      a: "Sí. El Chalet Susurros cuenta con jacuzzi privado y terraza en medio del bosque de Santa Elena; es ideal para parejas, aniversarios, lunas de miel y escapadas románticas.",
    },
    {
      world: "both",
      q: "¿Cómo reservo y qué medios de pago aceptan?",
      a: "Puedes reservar directamente en pazionart.com con pago seguro a través de Wompi (Nequi, PSE, tarjetas, Botón Bancolombia y Daviplata) o escribirnos por WhatsApp al +57 350 579 1093.",
    },
    {
      world: "restaurante",
      q: "¿Qué tipo de comida sirve el Restaurante de Pazionart?",
      a: "Gastronomía colombiana nacida en Antioquia, cocinada a la leña con ingredientes frescos y locales y servida en vajilla artesanal de barro. También realizamos tardes y noches con música en vivo.",
    },
    {
      world: "restaurante",
      q: "¿Debo hospedarme para visitar el restaurante?",
      a: "No es necesario. Puedes reservar tu mesa directamente por WhatsApp al +57 350 579 1093 y, si te coge la tarde, quedarte en uno de nuestros chalets.",
    },
    {
      world: "restaurante",
      q: "¿Realizan eventos empresariales y corporativos?",
      a: "Sí. Organizamos reuniones corporativas, jornadas de integración, celebraciones de fin de año y retiros de liderazgo con gastronomía, actividades en la naturaleza y transporte coordinado desde Medellín o el Oriente antioqueño.",
    },
    {
      world: "both",
      q: "¿Puedo combinar el hospedaje con el restaurante?",
      a: "Sí. Puedes vivir la experiencia completa: hospedarte en un chalet y disfrutar del restaurante a la leña en el mismo lugar, sin desplazarte.",
    },
  ],
  en: [
    {
      world: "both",
      q: "Where is Pazionart located?",
      a: "Pazionart is at Carrera 35 Este # 10-153, Santa Elena Central, in Santa Elena, a rural district of Medellín (Antioquia, Colombia), about 45 minutes from the city, surrounded by cloud forest, gardens and mountain air.",
    },
    {
      world: "chalets",
      q: "Which chalets do you offer and how much is a night?",
      a: `We have three chalets: Chalet Susurros (${formatUsdStyle(chaletPrice("Chalet Susurros"))} COP per night, for 2 guests, with private jacuzzi), Chalet Aroma (${formatUsdStyle(chaletPrice("Chalet Aroma"))} COP per night, alpine A-frame for 4 to 6 guests) and Chalet Bruma (${formatUsdStyle(chaletPrice("Chalet Bruma"))} COP per night, family cabin for 4 to 6 guests).`,
    },
    {
      world: "chalets",
      q: "Do you have chalets with a private jacuzzi near Medellín?",
      a: "Yes. Chalet Susurros features a private jacuzzi and a terrace in the middle of the Santa Elena forest — perfect for couples, anniversaries, honeymoons and romantic getaways.",
    },
    {
      world: "both",
      q: "How do I book and which payment methods do you accept?",
      a: "Book directly at pazionart.com with secure payment through Wompi (Nequi, PSE, cards, Bancolombia button and Daviplata) or message us on WhatsApp at +57 350 579 1093.",
    },
    {
      world: "restaurante",
      q: "What kind of food does Pazionart Restaurant serve?",
      a: "Colombian cuisine born in Antioquia, cooked over wood fire with fresh local ingredients and served on handmade clay tableware. We also host afternoons and evenings with live music.",
    },
    {
      world: "restaurante",
      q: "Do I need to stay overnight to visit the restaurant?",
      a: "Not at all. Book your table directly on WhatsApp at +57 350 579 1093 — and if the evening catches you, stay in one of our chalets.",
    },
    {
      world: "restaurante",
      q: "Do you host corporate events?",
      a: "Yes. We organize corporate meetings, team-building days, year-end celebrations and leadership retreats with gastronomy, nature activities and transportation coordinated from Medellín or Eastern Antioquia.",
    },
    {
      world: "both",
      q: "Can I combine my stay with the restaurant?",
      a: "Yes. Enjoy the complete experience: stay in a chalet and dine at our wood-fire restaurant on the same property.",
    },
  ],
};

/* ------------------------------------------------------------------ */
/* Datos estructurados (schema.org JSON-LD)                            */
/* ------------------------------------------------------------------ */

const address = {
  "@type": "PostalAddress",
  streetAddress: LOCATION.street,
  addressLocality: `${BUSINESS.locality}, ${BUSINESS.city}`,
  addressRegion: BUSINESS.region,
  addressCountry: BUSINESS.country,
};

const geo = { "@type": "GeoCoordinates", latitude: LOCATION.lat, longitude: LOCATION.lng };

const areaServed = [
  { "@type": "City", name: "Medellín" },
  { "@type": "AdministrativeArea", name: "Antioquia" },
];

const ORG_ID = `${SITE_URL}/#organization`;
const WEBSITE_ID = `${SITE_URL}/#website`;
const LODGING_ID = `${SITE_URL}/chalets#lodging`;
const RESTAURANT_ID = `${SITE_URL}/restaurante#restaurant`;

function organization() {
  return {
    "@type": "Organization",
    "@id": ORG_ID,
    name: BUSINESS.name,
    legalName: BUSINESS.legalName,
    slogan: BUSINESS.slogan,
    url: SITE_URL,
    logo: { "@type": "ImageObject", url: BUSINESS.logo, width: 1920, height: 1080 },
    email: BUSINESS.email,
    telephone: BUSINESS.phone,
    address,
    areaServed,
    contactPoint: [
      {
        "@type": "ContactPoint",
        telephone: BUSINESS.phone,
        email: BUSINESS.email,
        contactType: "reservations",
        availableLanguage: ["Spanish", "English"],
        areaServed: "CO",
      },
    ],
    ...(BUSINESS.sameAs.length ? { sameAs: BUSINESS.sameAs } : {}),
    subOrganization: [{ "@id": LODGING_ID }, { "@id": RESTAURANT_ID }],
  };
}

function website() {
  return {
    "@type": "WebSite",
    "@id": WEBSITE_ID,
    url: SITE_URL,
    name: SITE_NAME,
    description:
      "Chalets boutique con jacuzzi y restaurante campestre a la leña en Santa Elena, a 45 minutos de Medellín.",
    // Solo español mientras no exista una versión /en publicada.
    inLanguage: "es-CO",
    publisher: { "@id": ORG_ID },
  };
}

function lodging() {
  return {
    // BedAndBreakfast implica desayuno incluido; la web no lo ofrece, así que solo LodgingBusiness.
    "@type": "LodgingBusiness",
    "@id": LODGING_ID,
    name: "Pazionart Chalets",
    description:
      "Chalets boutique de arquitectura orgánica en el bosque de Santa Elena (Medellín): Chalet Susurros con jacuzzi privado, Chalet Aroma A-Frame alpino y Chalet Bruma cabaña familiar.",
    url: `${SITE_URL}/chalets`,
    image: CHALETS.map((c) => `${SITE_URL}${c.image}`),
    logo: BUSINESS.logo,
    telephone: BUSINESS.phone,
    email: BUSINESS.email,
    address,
    areaServed,
    geo,
    hasMap: LOCATION.directionsUrl,
    priceRange: CHALET_PRICE_RANGE,
    currenciesAccepted: "COP",
    paymentAccepted: BUSINESS.paymentMethods,
    availableLanguage: ["Spanish", "English"],
    parentOrganization: { "@id": ORG_ID },
    amenityFeature: [
      { "@type": "LocationFeatureSpecification", name: "Jacuzzi privado (Chalet Susurros)", value: true },
      { "@type": "LocationFeatureSpecification", name: "Cocina equipada", value: true },
      { "@type": "LocationFeatureSpecification", name: "Jardín y entorno de bosque", value: true },
      { "@type": "LocationFeatureSpecification", name: "Restaurante en el mismo lugar", value: true },
    ],
    containsPlace: CHALETS.map((c) => ({
      "@type": "Accommodation",
      name: c.name,
      description: c.description,
      image: `${SITE_URL}${c.image}`,
      occupancy: { "@type": "QuantitativeValue", maxValue: c.occupancy, unitCode: "C62" },
      bed: c.beds,
    })),
    makesOffer: CHALETS.map((c) => ({
      "@type": "Offer",
      name: `${c.name} · noche`,
      price: c.price,
      priceCurrency: "COP",
      availability: "https://schema.org/InStock",
      url: `${SITE_URL}/chalets`,
      itemOffered: { "@type": "Accommodation", name: c.name },
    })),
  };
}

function restaurant() {
  return {
    "@type": "Restaurant",
    "@id": RESTAURANT_ID,
    name: "Restaurante de Pazionart",
    description:
      "Restaurante campestre en Santa Elena (Medellín) con gastronomía colombiana nacida en Antioquia, cocinada a la leña y servida en vajilla artesanal de barro. Música en vivo y eventos empresariales.",
    url: `${SITE_URL}/restaurante`,
    image: [
      `${SITE_URL}/images/restaurant/restaurante-gastrobar-pergola.jpg`,
      `${SITE_URL}/images/gallery/aroma-sala-bienvenida.jpg`,
    ],
    logo: BUSINESS.logo,
    telephone: BUSINESS.phone,
    email: BUSINESS.email,
    address,
    areaServed,
    geo,
    hasMap: LOCATION.directionsUrl,
    ...(RESTAURANT_HOURS.length
      ? {
          openingHoursSpecification: RESTAURANT_HOURS.map((h) => ({
            "@type": "OpeningHoursSpecification",
            dayOfWeek: h.days,
            opens: h.opens,
            closes: h.closes,
          })),
        }
      : {}),
    hasMenu: `${SITE_URL}/carta`,
    servesCuisine: ["Colombiana", "Antioqueña", "Cocina a la leña", "Campestre"],
    acceptsReservations: BUSINESS.whatsapp,
    currenciesAccepted: "COP",
    paymentAccepted: BUSINESS.paymentMethods,
    parentOrganization: { "@id": ORG_ID },
    amenityFeature: [
      { "@type": "LocationFeatureSpecification", name: "Música en vivo", value: true },
      { "@type": "LocationFeatureSpecification", name: "Eventos empresariales", value: true },
      { "@type": "LocationFeatureSpecification", name: "Hospedaje en el mismo lugar", value: true },
    ],
  };
}

/** FAQ del mundo de la página (+ las generales); en la portada, todas. */
function faqPage(page: PageKey, lang: "es" | "en" = "es") {
  const world = page === "home" ? null : page;
  return {
    "@type": "FAQPage",
    inLanguage: lang === "es" ? "es-CO" : "en",
    mainEntity: FAQ[lang]
      .filter((item) => !world || item.world === world || item.world === "both")
      .map((item) => ({
      "@type": "Question",
      name: item.q,
      acceptedAnswer: { "@type": "Answer", text: item.a },
    })),
  };
}

function breadcrumb(name: string, path: string) {
  return {
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Inicio", item: SITE_URL },
      { "@type": "ListItem", position: 2, name, item: `${SITE_URL}${path}` },
    ],
  };
}

function webPage(path: string, name: string, description: string, about: string[], ogImage: string) {
  return {
    "@type": "WebPage",
    "@id": `${SITE_URL}${path}#webpage`,
    url: `${SITE_URL}${path}`,
    name,
    description,
    inLanguage: "es-CO",
    isPartOf: { "@id": WEBSITE_ID },
    about: about.map((id) => ({ "@id": id })),
    primaryImageOfPage: `${SITE_URL}${ogImage}`,
  };
}

export type PageKey = "home" | "chalets" | "restaurante";

export const PAGES: Record<
  PageKey,
  { path: string; title: string; description: string; headline: string; ogTitle: string; ogImage: string }
> = {
  home: {
    path: "/",
    title: "Pazionart | Chalets y Restaurante en Santa Elena, Medellín",
    ogTitle: "Pazionart · Chalets & Restaurante en Santa Elena",
    description:
      "Chalets boutique con jacuzzi y restaurante campestre a la leña en Santa Elena, a 45 min de Medellín. Naturaleza, arte y pausa consciente. Reserva en línea.",
    headline: "Pazionart · Chalets y Restaurante en Santa Elena, Medellín",
    ogImage: "/og/og-home.jpg",
  },
  chalets: {
    path: "/chalets",
    title: "Chalets con Jacuzzi en Santa Elena, Medellín | Pazionart",
    ogTitle: "Chalets con Jacuzzi en Santa Elena · Pazionart",
    description:
      `Chalets y cabañas en el bosque de Santa Elena, a 45 min de Medellín: Susurros con jacuzzi privado, Aroma A-Frame y Bruma familiar. Desde ${formatCop(CHALET_MIN_PRICE)} COP la noche.`,
    headline: "Chalets y cabañas con jacuzzi en Santa Elena, Medellín · Pazionart",
    ogImage: "/og/og-chalets.jpg",
  },
  restaurante: {
    path: "/restaurante",
    title: "Restaurante Campestre a la Leña en Santa Elena | Pazionart",
    ogTitle: "Restaurante a la Leña en Santa Elena · Pazionart",
    description:
      "Cocina colombiana a la leña en vajilla de barro, música en vivo y eventos empresariales en Santa Elena, a 45 min de Medellín. Reserva tu mesa por WhatsApp.",
    headline: "Restaurante campestre a la leña en Santa Elena, Medellín · Pazionart",
    ogImage: "/og/og-restaurante.jpg",
  },
};

export function buildJsonLd(page: PageKey) {
  const p = PAGES[page];
  const graph: Record<string, unknown>[] = [organization(), website()];

  if (page === "home") {
    graph.push(lodging(), restaurant(), webPage(p.path, p.title, p.description, [LODGING_ID, RESTAURANT_ID], p.ogImage));
  } else if (page === "chalets") {
    graph.push(lodging(), webPage(p.path, p.title, p.description, [LODGING_ID], p.ogImage), breadcrumb("Chalets", p.path));
  } else {
    graph.push(restaurant(), webPage(p.path, p.title, p.description, [RESTAURANT_ID], p.ogImage), breadcrumb("Restaurante", p.path));
  }
  graph.push(faqPage(page, "es"));

  return { "@context": "https://schema.org", "@graph": graph };
}
