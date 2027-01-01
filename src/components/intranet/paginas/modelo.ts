/** Páginas: tipos, atajos y plantillas del editor por bloques. El servidor (workers/api/paginas.js) valida lo mismo. */
export type BlockType = "text" | "h1" | "h2" | "h3" | "bullet" | "number" | "todo" | "quote" | "callout" | "code" | "divider" | "image" | "page" | "table" | "tasks";
export type ColType = "text" | "number" | "date" | "check" | "option";
export interface Col { id: string; name: string; type: ColType; options?: { id: string; label: string }[] }
export interface Row { id: string; cells: Record<string, string | boolean> }
export interface TableData { cols: Col[]; rows: Row[]; view: "table" | "board" }
export interface Block { id: string; type: BlockType; text?: string; indent?: number; done?: boolean; icon?: string; file?: string; page?: string; table?: TableData; area?: string }
export interface PageMeta {
  id: string; parentId: string | null; title: string; icon: string; scope: "equipo" | "privada"; sort: number; updatedAt: string; updatedBy: string;
  canEdit: boolean; canOwn: boolean; canTrash: boolean; snippet?: string; deletedAt?: string;
}
export interface PageFull extends PageMeta { blocks: Block[]; version: number; teamEdit: boolean; createdBy: string; createdAt: string }

/** Lo que el programa escribe dentro de una página queda guardado, así que se pone en el idioma de quien la crea. */
const EN: Record<string, string> = {
  "Nombre": "Name",
  "Estado": "Status",
  "Fecha": "Date",
  "Por hacer": "To do",
  "En curso": "In progress",
  "Listo": "Done",
  "Cómo se hace: ": "How to: ",
  "Para qué sirve esta guía y quién la usa.": "What this guide is for and who uses it.",
  "Lo que necesitas": "What you need",
  "Pasos": "Steps",
  "Si algo sale mal": "If something goes wrong",
  "Reunión: ": "Meeting: ",
  "**Fecha:** ": "**Date:** ",
  "**Asistentes:** ": "**Attendees:** ",
  "Temas": "Topics",
  "Decisiones": "Decisions",
  "Pendientes": "To-dos",
  "Apertura": "Opening",
  "Antes de abrir": "Before opening",
  "Prender luces y música": "Turn on lights and music",
  "Revisar baños y mesas": "Check restrooms and tables",
  "Contar la base de la caja": "Count the cash float",
  "Al cerrar": "At closing",
  "Apagar equipos": "Turn off equipment",
  "Cerrar la caja": "Close the register",
  "Dejar novedades para mañana": "Leave notes for tomorrow",
  "Columna": "Column",
  "Opción 1": "Option 1",
  "Opción 2": "Option 2"
};
export const local = (t: string) => (typeof document !== "undefined" && document.documentElement.lang.startsWith("en") ? EN[t] ?? t : t);

export const uid = () => Math.random().toString(36).slice(2, 10) + Math.random().toString(36).slice(2, 6);
export const isText = (b?: Block) => Boolean(b) && !["divider", "image", "page", "table", "tasks"].includes(b!.type);
export const isList = (t: BlockType) => t === "bullet" || t === "number" || t === "todo";
export const block = (type: BlockType, text = "", extra: Partial<Block> = {}): Block => ({
  id: uid(), type, ...(["divider", "page", "table", "tasks"].includes(type) ? {} : { text }), ...(isList(type) ? { indent: 0 } : {}), ...(type === "callout" ? { icon: "💡" } : {}), ...(type === "table" ? { table: newTable() } : {}), ...extra,
});

export function newTable(): TableData {
  return {
    view: "table",
    cols: [
      { id: uid(), name: local("Nombre"), type: "text" },
      { id: uid(), name: local("Estado"), type: "option", options: ["Por hacer", "En curso", "Listo"].map((label) => ({ id: uid(), label: local(label) })) },
      { id: uid(), name: local("Fecha"), type: "date" },
    ],
    rows: [1, 2, 3].map(() => ({ id: uid(), cells: {} })),
  };
}

/** Lo que se escribe al empezar la línea y el bloque en que se convierte. */
const PREFIJOS: [RegExp, BlockType][] = [[/^### /, "h3"], [/^## /, "h2"], [/^# /, "h1"], [/^(?:- )?\[ ?\] /, "todo"], [/^[-*] /, "bullet"], [/^\d{1,3}[.)] /, "number"], [/^> /, "quote"], [/^``` ?/, "code"]];
export function shortcut(text: string): { type: BlockType; text: string } | null {
  if (/^---$/.test(text)) return { type: "divider", text: "" };
  for (const [re, type] of PREFIJOS) if (re.test(text)) return { type, text: text.replace(re, "") };
  return null;
}
/** Texto pegado: una línea por bloque, con los mismos atajos. */
export function fromText(raw: string): Block[] {
  return raw.replace(/\r/g, "").split("\n").map((l) => [l, l.match(/^\s*/)![0].replace(/\t/g, "  ").length] as const).filter(([l]) => l.trim()).slice(0, 400).map(([l, sp]) => {
    const line = l.trim();
    if (/^(?:- )?\[x\] /i.test(line)) return block("todo", line.replace(/^(?:- )?\[x\] /i, ""), { done: true });
    const s = shortcut(line);
    return s ? block(s.type, s.text, isList(s.type) ? { indent: Math.min(4, Math.floor(sp / 2)) } : {}) : block("text", line);
  });
}

/** Negrita, cursiva, código y enlaces. `at` es la posición del texto en lo que se escribió, para dejar ahí el cursor. */
export interface Piece { kind: "plain" | "b" | "i" | "code" | "link"; text: string; at: number; href?: string }
const INLINE = /\*\*([^*\n]+)\*\*|\*([^*\n]+)\*|`([^`\n]+)`|\[([^\]\n]+)\]\((https?:\/\/[^\s)]+|mailto:[^\s)]+)\)|(https?:\/\/[^\s<>"]+[^\s<>".,;:!?)])/g;
export function pieces(text: string): Piece[] {
  const out: Piece[] = [];
  let last = 0;
  for (const m of text.matchAll(INLINE)) {
    const i = m.index;
    if (i > last) out.push({ kind: "plain", text: text.slice(last, i), at: last });
    if (m[1]) out.push({ kind: "b", text: m[1], at: i + 2 });
    else if (m[2]) out.push({ kind: "i", text: m[2], at: i + 1 });
    else if (m[3]) out.push({ kind: "code", text: m[3], at: i + 1 });
    else if (m[4]) out.push({ kind: "link", text: m[4], at: i + 1, href: m[5] });
    else out.push({ kind: "link", text: m[6], at: i, href: m[6] });
    last = i + m[0].length;
  }
  if (last < text.length) out.push({ kind: "plain", text: text.slice(last), at: last });
  return out;
}

export interface Plantilla { nombre: string; detalle: string; icon: string; title: string; blocks: () => Block[] }
export const PLANTILLAS: Plantilla[] = [
  { nombre: "En blanco", detalle: "Empieza a escribir", icon: "", title: "", blocks: () => [block("text")] },
  {
    nombre: "Guía paso a paso", detalle: "Cómo se hace algo", icon: "📘", title: "Cómo se hace: ", blocks: () => [
      block("callout", local("Para qué sirve esta guía y quién la usa.")), block("h2", local("Lo que necesitas")), block("bullet"), block("h2", local("Pasos")), block("number"), block("number"), block("number"), block("h2", local("Si algo sale mal")), block("text"),
    ],
  },
  {
    nombre: "Reunión", detalle: "Temas, decisiones y pendientes", icon: "🗓️", title: "Reunión: ", blocks: () => [
      block("text", local("**Fecha:** ")), block("text", local("**Asistentes:** ")), block("h2", local("Temas")), block("bullet"), block("h2", local("Decisiones")), block("bullet"), block("h2", local("Pendientes")), block("todo"), block("todo"),
    ],
  },
  { nombre: "Tablero", detalle: "Una columna por estado", icon: "📋", title: "", blocks: () => {
    const t = newTable(), c = t.cols[1];
    return [block("table", "", { table: { ...t, view: "board", rows: [{ id: uid(), cells: { [c.id]: c.options![0].id } }] } }), block("text")];
  } },
  {
    nombre: "Lista de apertura", detalle: "Lo de todos los días", icon: "☀️", title: "Apertura", blocks: () => [
      block("h2", local("Antes de abrir")), block("todo", local("Prender luces y música")), block("todo", local("Revisar baños y mesas")), block("todo", local("Contar la base de la caja")), block("h2", local("Al cerrar")), block("todo", local("Apagar equipos")), block("todo", local("Cerrar la caja")), block("todo", local("Dejar novedades para mañana")),
    ],
  },
];
export const ICONOS = "📄 📘 📋 🗓️ ✅ ⭐ 💡 📌 🎯 🚀 🏠 🛏️ 🛎️ 🔑 🧹 🧺 🍽️ 🍳 🔥 🥗 🍷 ☕ 🧾 💰 📦 🛒 🎁 📷 🎬 📣 👥 🎓 🩹 ⚠️ 🔧 🌱 🌳 🐶 🎉 ☀️ 🌙 ❤️".split(" ");
