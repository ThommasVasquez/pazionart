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

/**
 * Estado laboral ahora: «on» en turno (o de turno 24/7), «off» fuera de horario (vacaciones, puesto a mano
 * o sin turno en este momento), null si sigue turnos y no tiene turnos publicados.
 */
export function workStatus(
  windows: Array<[number, number]> | null | undefined,
  awayUntil: string | null | undefined,
  now: number,
  availability?: { mode: "turnos" | "siempre"; off: boolean }
): { status: "on" | "off" | null; nextStart: number | null } {
  if (awayUntil || availability?.off) return { status: "off", nextStart: null };
  if (availability?.mode === "siempre") return { status: "on", nextStart: null };
  if (!windows) return { status: null, nextStart: null };
  if (windows.some(([a, b]) => now >= a && now < b)) return { status: "on", nextStart: null };
  const next = windows.find(([a]) => a > now);
  return { status: "off", nextStart: next ? next[0] : null };
}

/** «hoy 2:00 p. m.», «mañana 8:00 a. m.» o «lun 8:00 a. m.» (hora de Colombia). */
export function nextShiftLabel(ms: number, now: number): string {
  const day = (t: number) => new Date(t - 5 * 3600e3).toISOString().slice(0, 10);
  const time = new Date(ms).toLocaleTimeString("es-CO", { hour: "numeric", minute: "2-digit", timeZone: "America/Bogota" });
  if (day(ms) === day(now)) return `hoy ${time}`;
  if (day(ms) === day(now + 864e5)) return `mañana ${time}`;
  return `${new Date(ms).toLocaleDateString("es-CO", { weekday: "short", timeZone: "America/Bogota" })} ${time}`;
}

/** «15 de ene.»: fecha corta para «De vacaciones hasta…». */
export function awayDateLabel(iso: string): string {
  return new Date(iso + "T12:00:00").toLocaleDateString("es-CO", { day: "numeric", month: "short" });
}
