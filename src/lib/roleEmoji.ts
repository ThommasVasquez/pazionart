/**
 * Emoji del cargo, para la insignia junto a la foto de perfil.
 * Se busca por palabras clave (sin tildes ni mayúsculas) y en este orden: la primera regla que coincide gana,
 * así «Director de ingeniería» es 💻 y «Auxiliar de cocina» es 🧑‍🍳.
 */
const RULES: Array<[RegExp, string]> = [
  [/chef|cocin|sous|parrill|pizz/, "🧑‍🍳"],
  [/pasteler|panader|reposter/, "🧁"],
  [/bartender|barman|coctel|mixolog/, "🍸"],
  [/barista/, "☕"],
  [/meser|salon|restaurante/, "🍽️"],
  [/ingenier|sistemas|desarroll|program|tecnolog|informatic|software|\bti\b|\bit\b/, "💻"],
  [/fotograf/, "📸"],
  [/video|audiovisual|film/, "🎬"],
  [/disen/, "🎨"],
  [/marketing|mercade|redes|community|contenido|comunicacion/, "📱"],
  [/contador|contab|financ|tesor|factur|nomina/, "📊"],
  [/recepcion|front ?desk|reservas|concierge|anfitrion/, "🛎️"],
  [/mantenimiento|tecnico|electric|plomer/, "🔧"],
  [/jardin|paisaj/, "🌿"],
  [/aseo|limpieza|housekeeping|camarer|ama de llaves|servicios generales/, "🧹"],
  [/seguridad|vigilan|porter/, "🛡️"],
  [/conductor|chofer|transporte|logistic/, "🚐"],
  [/masaj|spa\b|terapeut|bienestar|yoga/, "💆"],
  [/guia|turismo|experiencias|actividades/, "🧭"],
  [/music|\bdj\b/, "🎧"],
  [/ventas|comercial|vendedor/, "🤝"],
  [/administra|asistente|secretari|recursos humanos|talento|gestion humana|auxiliar|oficina|coordinador/, "👩‍💼"],
  [/gerente|direct|duen|socio|fundador|ceo|propietari/, "👔"],
];

const plain = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "");

/** Prueba cada texto en orden (primero el cargo de la ficha laboral, luego el del perfil). */
export function roleEmoji(...titles: Array<string | null | undefined>): string | null {
  for (const t of titles) {
    if (!t) continue;
    const s = plain(t);
    for (const [re, emoji] of RULES) if (re.test(s)) return emoji;
  }
  return null;
}

/** «15 de ene.»: fecha corta para «De vacaciones hasta…». */
export function awayDateLabel(iso: string): string {
  return new Date(iso + "T12:00:00").toLocaleDateString("es-CO", { day: "numeric", month: "short" });
}
