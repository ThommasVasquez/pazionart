/** Reacciones del chat. «Me apaziona» es la propia de Pazionart: se guarda como "apaziona" y se dibuja con el isotipo. */

export const APAZIONA = "apaziona";

/** Reacciones rápidas (como en WhatsApp, con «Me apaziona» primero) y más para elegir. */
export const QUICK_REACTIONS = [APAZIONA, "👍", "❤️", "😂", "😮", "😢", "🙏"];
export const MORE_REACTIONS = ["🔥", "👏", "🎉", "💯", "✅", "❌", "👀", "🤔", "😍", "😅", "🙌", "💪", "🤝", "👌", "😡", "🥳", "🍽️", "☕", "🌿", "⚠️", "📌", "⏰", "🚗", "🛎️"];

/** Nombre para leer en voz alta y en las etiquetas. */
export function reactionLabel(emoji: string): string {
  return emoji === APAZIONA ? "Me apaziona" : emoji;
}

const LEAF =
  "M1044.3,816c-23-46.4-72.8-91.4-114.6-121.1C882,661,824.5,639,766.1,640.5c-75,1.9-144.4,41.9-200,92.2c35.9,30.4,85.7,38.5,132.8,37.6s93.8-9.6,140.8-8C913.7,764.8,974.5,798.5,1044.3,816z";
const FLAME =
  "M540,309.1c41.5-63.2,104-41.5,104-41.5c120.3,52.4,36.9,178.8,36.9,178.8C643,513.3,547.2,728.2,547.2,728.2l-7.2,16.3l-7.2-16.3c0,0-95.7-214.9-133.7-281.8c0,0-83.4-126.4,36.9-178.8C436,267.6,498.5,245.9,540,309.1";
const PETAL =
  "M639.9,622.6c0.6-1.3,40.8-3.2,45.5-4.2c15.8-3.3,31.2-8.5,45.8-15.2c30-13.9,57-34.8,77.5-60.8c24.4-31,43.1-66.3,56-103.6c6.3-18.2,11.2-36.9,14.8-55.8c2.4-12.5,11.1-40.4,2.9-51.8c-8.7-12-32.6-6.2-43.7-0.7c-12.2,5.9-22.3,15.3-31.9,24.9C732.7,430.5,685.6,527.5,639.9,622.6z";
const MIRROR = "translate(1080 0) scale(-1 1)";

/** El isotipo como reacción: la llama en rojo (el corazón), los pétalos y el arranque de las hojas. Mide 1em de alto. */
export function ApazionaGlyph({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="190 228 700 540" aria-hidden className={`inline-block h-[1em] w-auto align-[-0.125em] ${className}`}>
      <path fill="#8D996E" d={LEAF} />
      <path fill="#8D996E" transform={MIRROR} d={LEAF} />
      <path fill="#E0573B" d={FLAME} />
      <path fill="#A45D41" d={PETAL} />
      <path fill="#A45D41" transform={MIRROR} d={PETAL} />
    </svg>
  );
}

/** Una reacción tal como se ve: el emoji, o el isotipo para «Me apaziona». */
export function ReactionGlyph({ emoji, className = "" }: { emoji: string; className?: string }) {
  if (emoji === APAZIONA) return <ApazionaGlyph className={className} />;
  return <span className={className}>{emoji}</span>;
}
