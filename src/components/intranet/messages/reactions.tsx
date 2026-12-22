import { PazionartHeart } from "../ApazionaButton";

/** Reacciones del chat. «Me apaziona» es la propia de Pazionart: se guarda como "apaziona" y se dibuja con el isotipo. */

export const APAZIONA = "apaziona";

/** Reacciones rápidas (como en WhatsApp, con «Me apaziona» primero) y más para elegir. */
export const QUICK_REACTIONS = [APAZIONA, "👍", "❤️", "😂", "😮", "😢", "🙏"];
export const MORE_REACTIONS = ["🔥", "👏", "🎉", "💯", "✅", "❌", "👀", "🤔", "😍", "😅", "🙌", "💪", "🤝", "👌", "😡", "🥳", "🍽️", "☕", "🌿", "⚠️", "📌", "⏰", "🚗", "🛎️"];

/** Nombre para leer en voz alta y en las etiquetas. */
export function reactionLabel(emoji: string): string {
  return emoji === APAZIONA ? "Me apaziona" : emoji;
}

/** El símbolo Pazionart completo, con sus colores (corazón y alas verdes, hojas terracota), igual que en Anuncios. Mide 1em de alto. */
export function ApazionaGlyph({ className = "" }: { className?: string }) {
  return <PazionartHeart className={`inline-block h-[1em] w-auto align-[-0.125em] ${className}`} />;
}

/** Una reacción tal como se ve: el emoji, o el isotipo para «Me apaziona». */
export function ReactionGlyph({ emoji, className = "" }: { emoji: string; className?: string }) {
  if (emoji === APAZIONA) return <ApazionaGlyph className={className} />;
  return <span className={className}>{emoji}</span>;
}
