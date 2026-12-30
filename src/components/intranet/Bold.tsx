import type { ReactNode } from "react";

/** *Texto* (o **texto**) entre asteriscos, pegados a la palabra: «3 * 4 * 5» y «2*3*4» quedan igual. */
const BOLD_RE = /(^|[^\p{L}\p{N}*/])(\*{1,2})(?![\s*])([^*\n]*[^\s*])\2(?![\p{L}\p{N}*])/gu;

/** Un texto escrito por el equipo, con lo que va entre asteriscos en negrita. `render` pinta cada trozo (enlaces, menciones…). */
export default function Bold({ text, render = (t) => t }: { text: string | null | undefined; render?: (part: string) => ReactNode }) {
  const source = text || "";
  const out: ReactNode[] = [];
  let last = 0;
  for (const m of source.matchAll(BOLD_RE)) {
    const from = m.index + m[1].length;
    if (from > last) out.push(<span key={last}>{render(source.slice(last, from))}</span>);
    out.push(<strong key={`b${from}`} className="font-extrabold">{render(m[3])}</strong>);
    last = m.index + m[0].length;
  }
  if (!out.length) return <>{render(source)}</>;
  if (last < source.length) out.push(<span key={last}>{render(source.slice(last))}</span>);
  return <span>{out}</span>;
}
