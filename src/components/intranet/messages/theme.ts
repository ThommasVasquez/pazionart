/** Clases del centro de mensajes en modo claro y oscuro (los mismos tonos del resto de la intranet). */
export function chatTheme(isLight: boolean) {
  return {
    surface: isLight ? "bg-white border-[#1A2219]/10 text-[#1A2219]" : "bg-[#1B251A] border-[#8D996E]/15 text-[#F5F2ED]",
    sub: isLight ? "bg-[#F7F5EE]" : "bg-[#151D14]",
    line: isLight ? "border-[#1A2219]/8" : "border-[#8D996E]/15",
    muted: isLight ? "text-[#5A6258]" : "text-[#B8B3A8]",
    faint: isLight ? "text-[#1A2219]/45" : "text-[#F5F2ED]/40",
    hover: isLight ? "hover:bg-[#1A2219]/5" : "hover:bg-[#F5F2ED]/6",
    active: isLight ? "bg-[#8D996E]/15" : "bg-[#8D996E]/18",
    input: isLight
      ? "bg-white border-[#1A2219]/15 text-[#1A2219] placeholder:text-[#5A6258]/60"
      : "bg-[#151D14] border-[#8D996E]/25 text-[#F5F2ED] placeholder:text-[#B8B3A8]/50",
    accent: isLight ? "text-[#A45D41]" : "text-[#D48B6A]",
    chip: isLight ? "border-[#A45D41]/30 text-[#A45D41] hover:bg-[#A45D41]/8" : "border-[#D48B6A]/35 text-[#D48B6A] hover:bg-[#D48B6A]/10",
    primary: "bg-[#A45D41] text-white hover:bg-[#8E4F37]",
    theirs: isLight ? "bg-[#F1EEE6] text-[#1A2219]" : "bg-[#243023] text-[#F5F2ED]",
    mine: isLight ? "bg-[#A45D41] text-white" : "bg-[#8E4F37] text-[#FBF6F0]",
    // La colita del globo lleva el mismo color que el globo.
    theirsTail: isLight ? "text-[#F1EEE6]" : "text-[#243023]",
    mineTail: isLight ? "text-[#A45D41]" : "text-[#8E4F37]",
    overlay: "bg-black/50",
    sheet: isLight ? "bg-[#FBF9F5] text-[#1A2219] border-[#1A2219]/10" : "bg-[#151D14] text-[#F5F2ED] border-[#8D996E]/25",
  };
}

export type ChatTheme = ReturnType<typeof chatTheme>;

/** Color fijo por persona para su nombre en los chats grupales. */
const NAME_COLORS_DARK = ["#D48B6A", "#B9C48F", "#E2B862", "#8FB8C4", "#C49BC4", "#E29A8F", "#9CC49B", "#C4B08F"];
const NAME_COLORS_LIGHT = ["#A45D41", "#5F6B3E", "#9A6B12", "#2F6D7E", "#7E4F7E", "#A54B3F", "#3F7A3E", "#7A6236"];
export function nameColor(userId: string, isLight: boolean): string {
  let h = 0;
  for (const ch of userId) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  const list = isLight ? NAME_COLORS_LIGHT : NAME_COLORS_DARK;
  return list[h % list.length];
}
