"use client";

import { Fragment, useEffect, useLayoutEffect, useRef, useState, type ClipboardEvent, type DragEvent, type KeyboardEvent, type MouseEvent } from "react";
import { ArrowDown, ArrowUp, CheckSquare, Code2, Copy, FileText, GripVertical, Heading1, Heading2, Heading3, ImageIcon, Lightbulb, List, ListOrdered, ListTodo, Minus, Plus, Quote, Table2, Trash2, Type } from "lucide-react";
import { getApiBase, getStoredToken } from "@/lib/intranet";
import { block, fromText, isList, isText, pieces, shortcut, uid, type Block, type BlockType, type PageMeta } from "./modelo";
import Menu from "./Menu";
import PageTable from "./PageTable";
import Tareas from "./Tareas";
import s from "./paginas.module.css";

const BLOQUES: [BlockType, string, typeof Type, string][] = [
  ["text", "Texto", Type, "parrafo"], ["h1", "Título grande", Heading1, "encabezado"], ["h2", "Título mediano", Heading2, "encabezado"], ["h3", "Título pequeño", Heading3, "encabezado"],
  ["bullet", "Viñetas", List, "lista puntos"], ["number", "Lista numerada", ListOrdered, "pasos"], ["todo", "Casillas", CheckSquare, "pendientes check"], ["table", "Tabla o tablero", Table2, "base datos kanban"],
  ["tasks", "Tareas del equipo", ListTodo, "pendientes tablero operacion"],
  ["page", "Subpágina", FileText, "pagina"], ["image", "Imagen", ImageIcon, "foto"], ["callout", "Destacado", Lightbulb, "aviso nota"], ["quote", "Cita", Quote, "frase"], ["divider", "Separador", Minus, "linea"], ["code", "Código", Code2, "codigo"],
];
const fold = (t: string) => t.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");

const fotos = new Map<string, Promise<string>>();
function foto(page: string, file: string) {
  const k = page + "/" + file;
  if (!fotos.has(k)) {
    const p = fetch(`${getApiBase()}/api/pages/${page}/files/${file}`, { headers: { Authorization: `Bearer ${getStoredToken() || ""}` } }).then(async (r) => { if (!r.ok) throw new Error(); return URL.createObjectURL(await r.blob()); });
    p.catch(() => fotos.delete(k));
    fotos.set(k, p);
  }
  return fotos.get(k)!;
}
function Foto({ page, file, alt }: { page: string; file: string; alt: string }) {
  const [src, setSrc] = useState("");
  const [mal, setMal] = useState(false);
  useEffect(() => { let vivo = true; foto(page, file).then((u) => vivo && setSrc(u), () => vivo && setMal(true)); return () => { vivo = false; }; }, [page, file]);
  if (mal) return <p className={s.aviso}>No se pudo cargar la imagen.</p>;
  // eslint-disable-next-line @next/next/no-img-element -- es un archivo privado que se baja con la sesión
  return src ? <img src={src} alt={alt} /> : <div className={s.esperaFoto} />;
}

/** Texto con formato. Cada trozo recuerda en qué posición empieza, para dejar el cursor donde se tocó. */
function Formato({ text }: { text: string }) {
  return <>{pieces(text).map((p, i) => {
    const d = { "data-at": p.at };
    if (p.kind === "b") return <strong key={i} {...d}>{p.text}</strong>;
    if (p.kind === "i") return <em key={i} {...d}>{p.text}</em>;
    if (p.kind === "code") return <code key={i} {...d}>{p.text}</code>;
    if (p.kind === "link") return <a key={i} {...d} href={p.href} target="_blank" rel="noopener noreferrer">{p.text}</a>;
    return <span key={i} {...d}>{p.text}</span>;
  })}</>;
}
function caretAt(e: MouseEvent, largo: number) {
  const doc = document as Document & { caretPositionFromPoint?: (x: number, y: number) => { offsetNode: Node; offset: number } | null };
  const r = doc.caretPositionFromPoint?.(e.clientX, e.clientY), g = r ? null : document.caretRangeFromPoint?.(e.clientX, e.clientY);
  const node = r?.offsetNode || g?.startContainer, off = r?.offset ?? g?.startOffset ?? 0;
  const at = (node?.parentElement as HTMLElement | null)?.dataset.at;
  return node?.nodeType === 3 && at ? Number(at) + off : largo;
}

interface Props {
  page: string; blocks: Block[]; editable: boolean; pages: Map<string, PageMeta>;
  onChange: (b: Block[]) => void; onOpen: (id: string) => void; onSubpage: () => Promise<string | null>; onError: (m: string) => void; focusFirst: number;
}

export default function PageEditor({ page, blocks, editable, pages, onChange, onOpen, onSubpage, onError, focusFirst }: Props) {
  const [foco, setFoco] = useState<string | null>(null);
  const [menu, setMenu] = useState({ id: "", i: 0, cerrado: "" });
  const [arrastra, setArrastra] = useState<string | null>(null);
  const [destino, setDestino] = useState<{ id: string; abajo: boolean } | null>(null);
  const [borrado, setBorrado] = useState<{ b: Block; i: number } | null>(null);
  const [subiendo, setSubiendo] = useState<string | null>(null);
  const areas = useRef(new Map<string, HTMLTextAreaElement>());
  const caret = useRef<{ id: string; at: number } | null>(null);
  const ahora = useRef(blocks);
  const archivo = useRef<HTMLInputElement>(null), paraFoto = useRef("");
  useLayoutEffect(() => { ahora.current = blocks; });

  // El alto de cada caja sigue a su texto.
  const medir = () => areas.current.forEach((a) => { a.style.height = "0"; a.style.height = a.scrollHeight + "px"; });
  useLayoutEffect(medir, [blocks, foco, editable]);
  useEffect(() => {
    let ancho = innerWidth;
    const f = () => { if (innerWidth !== ancho) { ancho = innerWidth; medir(); } };
    addEventListener("resize", f);
    document.fonts?.ready.then(medir);
    return () => removeEventListener("resize", f);
  }, []);
  useLayoutEffect(() => {
    const c = caret.current, a = c && areas.current.get(c.id);
    if (!a) return;
    caret.current = null;
    a.focus();
    a.setSelectionRange(c.at, c.at);
  });
  useEffect(() => {
    if (!borrado) return;
    const t = setTimeout(() => setBorrado(null), 7000);
    return () => clearTimeout(t);
  }, [borrado]);

  const poner = (b: Block[]) => { ahora.current = b; onChange(b.length ? b : [block("text")]); };
  const ir = (id: string, at: number) => { caret.current = { id, at }; setFoco(id); };
  const cambiar = (id: string, p: Partial<Block>) => poner(ahora.current.map((b) => (b.id === id ? { ...b, ...p } : b)));
  const meter = (i: number, nuevos: Block[]) => poner([...ahora.current.slice(0, i), ...nuevos, ...ahora.current.slice(i)]);
  const quitar = (id: string) => { const i = ahora.current.findIndex((b) => b.id === id); setBorrado({ b: ahora.current[i], i }); poner(ahora.current.filter((b) => b.id !== id)); };

  const primero = blocks[0];
  useEffect(() => {
    if (!focusFirst) return;
    const b = ahora.current[0];
    if (isText(b)) ir(b.id, 0);
    else { const n = block("text"); poner([n, ...ahora.current]); ir(n.id, 0); }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- solo cuando se pulsa Enter en el título
  }, [focusFirst]);

  /** Convierte un bloque; los que no llevan texto dejan uno vacío debajo para seguir escribiendo. */
  const convertir = async (id: string, type: BlockType, text = "") => {
    const i = ahora.current.findIndex((b) => b.id === id), b = ahora.current[i];
    if (!b) return;
    if (type === "image") { paraFoto.current = id; cambiar(id, { text }); archivo.current?.click(); return; }
    if (type === "page") {
      cambiar(id, { text });
      const sub = await onSubpage();
      const j = ahora.current.findIndex((x) => x.id === id);
      if (!sub || j < 0) return;
      const nuevo = block("page", "", { page: sub });
      poner(text ? [...ahora.current.slice(0, j + 1), nuevo, ...ahora.current.slice(j + 1)] : [...ahora.current.slice(0, j), nuevo, ...ahora.current.slice(j + 1), ...(ahora.current[j + 1] ? [] : [block("text")])]);
      onOpen(sub);
      return;
    }
    const nuevo = { ...block(type, text), ...(isText({ id, type }) ? { id } : {}), ...(isList(type) ? { indent: b.indent || 0 } : {}) };
    if (isText(nuevo)) { poner(ahora.current.map((x) => (x.id === id ? nuevo : x))); ir(nuevo.id, text.length); return; }
    const sig = ahora.current[i + 1], resto = isText(sig) ? [] : [block("text")];
    poner([...ahora.current.slice(0, i), ...(text ? [{ ...b, text }] : []), nuevo, ...resto, ...ahora.current.slice(i + 1)]);
    ir((resto[0] || sig).id, 0);
  };

  const subir = async (file: File, id: string) => {
    setSubiendo(id);
    try {
      let cuerpo: Blob = file;
      // Las fotos grandes (y las HEIC que el navegador sepa abrir) se pasan a JPG de tamaño razonable.
      if (!/^image\/(gif|svg)/.test(file.type) && (file.size > 1_500_000 || !/^image\/(jpeg|png|webp)$/.test(file.type))) {
        try {
          const im = await createImageBitmap(file), k = Math.min(1, 2200 / Math.max(im.width, im.height)), c = document.createElement("canvas");
          c.width = Math.round(im.width * k); c.height = Math.round(im.height * k);
          const g = c.getContext("2d")!; g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height); g.drawImage(im, 0, 0, c.width, c.height);
          cuerpo = (await new Promise<Blob | null>((ok) => c.toBlob(ok, "image/jpeg", 0.86))) || file;
        } catch { /* si no se puede abrir, el servidor dirá si la recibe */ }
      }
      const r = await fetch(`${getApiBase()}/api/pages/${page}/files`, { method: "POST", headers: { Authorization: `Bearer ${getStoredToken() || ""}` }, body: cuerpo });
      const d = (await r.json().catch(() => ({}))) as { file?: string; error?: string };
      if (!r.ok || !d.file) throw new Error(d.error || "No se pudo subir la imagen.");
      const i = ahora.current.findIndex((b) => b.id === id), b = ahora.current[i], nuevo = block("image", "", { file: d.file });
      if (i < 0) meter(ahora.current.length, [nuevo]);
      else if (b.type === "text" && !b.text) poner([...ahora.current.slice(0, i), nuevo, ...(ahora.current[i + 1] ? [] : [block("text")]), ...ahora.current.slice(i + 1)]);
      else meter(i + 1, [nuevo]);
    } catch (e) { onError((e as Error).message || "No se pudo subir la imagen."); } finally { setSubiendo(null); }
  };

  const opciones = (b: Block) => {
    if (b.type !== "text" || foco !== b.id || !b.text?.startsWith("/") || menu.cerrado === b.id) return null;
    const q = fold(b.text.slice(1)).trim(), l = BLOQUES.filter(([, n, , k]) => fold(n + " " + k).includes(q));
    return l.length ? l : null;
  };

  const escribir = (b: Block, v: string) => {
    if (b.type !== "code" && v.includes("\n") && !(b.text || "").includes("\n") && v.length - (b.text || "").length > 1) return; // lo pegado va por onPaste
    if (menu.cerrado === b.id && !v.startsWith("/")) setMenu({ id: "", i: 0, cerrado: "" });
    else if (menu.i) setMenu((m) => ({ ...m, i: 0 }));
    const s2 = b.type === "text" && v.length > (b.text || "").length ? shortcut(v) : null;
    if (s2) return void convertir(b.id, s2.type, s2.text);
    cambiar(b.id, { text: v });
  };

  const envolver = (a: HTMLTextAreaElement, b: Block, m: string) => {
    const { selectionStart: i, selectionEnd: j } = a, t = b.text || "", sel = t.slice(i, j);
    cambiar(b.id, { text: t.slice(0, i) + m + sel + m + t.slice(j) });
    ir(b.id, sel ? j + m.length * 2 : i + m.length);
  };

  const tecla = (e: KeyboardEvent<HTMLTextAreaElement>, b: Block) => {
    const a = e.currentTarget, i = ahora.current.findIndex((x) => x.id === b.id), t = b.text || "", { selectionStart: p, selectionEnd: q } = a;
    if (e.nativeEvent.isComposing) return;
    const ops = opciones(b);
    if (ops) {
      const k = Math.min(menu.i, ops.length - 1);
      if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); setMenu((m) => ({ ...m, i: (k + (e.key === "ArrowDown" ? 1 : ops.length - 1)) % ops.length })); return; }
      if (e.key === "Enter") { e.preventDefault(); void convertir(b.id, ops[k][0]); return; }
      if (e.key === "Escape") { e.preventDefault(); setMenu({ id: "", i: 0, cerrado: b.id }); return; }
    }
    if ((e.metaKey || e.ctrlKey) && !e.altKey && b.type !== "code" && ["b", "i"].includes(e.key.toLowerCase())) { e.preventDefault(); envolver(a, b, e.key.toLowerCase() === "b" ? "**" : "*"); return; }
    if (e.key === "Enter" && !e.shiftKey) {
      if (b.type === "code" && !(t.endsWith("\n") && p === t.length)) return;
      e.preventDefault();
      if (b.type === "code") { const n = block("text"); poner(ahora.current.flatMap((x) => (x.id === b.id ? [{ ...x, text: t.replace(/\n$/, "") }, n] : [x]))); ir(n.id, 0); return; }
      if (isList(b.type) && !t) { if (b.indent) cambiar(b.id, { indent: b.indent - 1 }); else void convertir(b.id, "text"); return; }
      const n = block(isList(b.type) ? b.type : "text", t.slice(q), isList(b.type) ? { indent: b.indent || 0 } : {});
      poner([...ahora.current.slice(0, i), { ...b, text: t.slice(0, p) }, n, ...ahora.current.slice(i + 1)]);
      ir(n.id, 0);
      return;
    }
    if (e.key === "Backspace" && p === 0 && q === 0) {
      if (isList(b.type) && b.indent) { e.preventDefault(); cambiar(b.id, { indent: b.indent - 1 }); return; }
      if (b.type !== "text") { e.preventDefault(); void convertir(b.id, "text", t).then(() => ir(b.id, 0)); return; }
      const prev = ahora.current[i - 1];
      if (!prev) return;
      e.preventDefault();
      if (isText(prev)) { const at = (prev.text || "").length; poner(ahora.current.filter((x) => x.id !== b.id).map((x) => (x.id === prev.id ? { ...x, text: (x.text || "") + t } : x))); ir(prev.id, at); }
      else if (!t && ahora.current.length > 1) { poner(ahora.current.filter((x) => x.id !== b.id)); const antes = ahora.current.slice(0, i - 1).reverse().find(isText); if (antes) ir(antes.id, (antes.text || "").length); }
      return;
    }
    if (e.key === "Tab" && isList(b.type)) { e.preventDefault(); cambiar(b.id, { indent: Math.max(0, Math.min(4, (b.indent || 0) + (e.shiftKey ? -1 : 1))) }); return; }
    if ((e.key === "ArrowUp" || e.key === "ArrowDown") && !e.shiftKey && p === q) {
      const sube = e.key === "ArrowUp";
      requestAnimationFrame(() => {
        if (a.selectionStart !== p) return;
        const l = ahora.current, sig = (sube ? l.slice(0, i).reverse() : l.slice(i + 1)).find(isText);
        if (sig) ir(sig.id, sube ? (sig.text || "").length : 0);
      });
    }
  };

  const pegar = (e: ClipboardEvent<HTMLTextAreaElement>, b: Block) => {
    const f = [...e.clipboardData.files].find((x) => x.type.startsWith("image/"));
    if (f) { e.preventDefault(); void subir(f, b.id); return; }
    const t = e.clipboardData.getData("text/plain");
    if (b.type === "code" || !t.trim().includes("\n")) return;
    e.preventDefault();
    const { selectionStart: p, selectionEnd: q } = e.currentTarget, v = b.text || "", nuevos = fromText(t), i = ahora.current.findIndex((x) => x.id === b.id);
    const cola = v.slice(q), fin = nuevos[nuevos.length - 1], at = (fin.text || "").length;
    if (cola && isText(fin)) fin.text = (fin.text || "") + cola;
    const head = v.slice(0, p);
    poner([...ahora.current.slice(0, i), ...(head ? [{ ...b, text: head }] : []), ...nuevos, ...ahora.current.slice(i + 1)]);
    if (isText(fin)) ir(fin.id, at);
  };

  const mover = (id: string, d: number) => {
    const l = [...ahora.current], i = l.findIndex((b) => b.id === id), j = i + d;
    if (j < 0 || j >= l.length) return;
    [l[i], l[j]] = [l[j], l[i]];
    poner(l);
  };
  const soltar = (e: DragEvent) => {
    const f = [...e.dataTransfer.files].find((x) => x.type.startsWith("image/"));
    if (f && editable) { e.preventDefault(); void subir(f, destino?.id || ""); }
    else if (arrastra && destino && arrastra !== destino.id) {
      e.preventDefault();
      const b = ahora.current.find((x) => x.id === arrastra)!, l = ahora.current.filter((x) => x.id !== arrastra), i = l.findIndex((x) => x.id === destino.id);
      l.splice(i + (destino.abajo ? 1 : 0), 0, b);
      poner(l);
    }
    setArrastra(null);
    setDestino(null);
  };

  const numeros: number[] = [];
  const numero = (b: Block) => {
    const n = b.indent || 0;
    if (b.type !== "number") { numeros.length = isList(b.type) ? n : 0; return 0; }
    numeros.length = n + 1;
    return (numeros[n] = (numeros[n] || 0) + 1);
  };
  const guia = (b: Block) => b.type === "text" ? (foco === b.id || (blocks.length === 1 && b === primero) ? "Escribe, o pulsa / para elegir un bloque" : "") : ({ h1: "Título grande", h2: "Título mediano", h3: "Título pequeño", todo: "Por hacer", quote: "Cita", callout: "Algo importante", code: "Código" } as Record<string, string>)[b.type] || "";

  const caja = (b: Block) => {
    const t = b.text || "", plano = b.type === "code";
    if (!editable) return <div className={s.texto} data-no-i18n>{plano ? t : <Formato text={t} />}</div>;
    // Con formato se ve ya arreglado, y al tocarlo se edita; sin formato siempre es una caja.
    if (!plano && foco !== b.id && pieces(t).some((p) => p.kind !== "plain"))
      return <div className={s.texto} data-no-i18n role="textbox" tabIndex={0} aria-label="Bloque de texto" onFocus={(e) => { if (e.target === e.currentTarget && e.currentTarget.matches(":focus-visible")) ir(b.id, t.length); }} onClick={(e) => { if (!(e.target as HTMLElement).closest("a")) ir(b.id, caretAt(e, t.length)); }}><Formato text={t} /></div>;
    return (
      <textarea
        ref={(el) => { if (el) areas.current.set(b.id, el); else areas.current.delete(b.id); }}
        className={s.texto} rows={1} value={t} placeholder={guia(b)} aria-label="Bloque de texto" spellCheck={!plano} maxLength={20000}
        onFocus={() => setFoco(b.id)} onBlur={() => setFoco((f) => (f === b.id && !caret.current ? null : f))}
        onChange={(e) => escribir(b, e.target.value)} onKeyDown={(e) => tecla(e, b)} onPaste={(e) => pegar(e, b)}
      />
    );
  };

  const contenido = (b: Block) => {
    const n = numero(b);
    switch (b.type) {
      case "divider": return <hr />;
      case "bullet": return <><span className={s.punto} aria-hidden="true">•</span>{caja(b)}</>;
      case "number": return <><span className={s.punto}>{n}.</span>{caja(b)}</>;
      case "todo": return <><input type="checkbox" className={s.casilla} checked={Boolean(b.done)} disabled={!editable} onChange={(e) => cambiar(b.id, { done: e.target.checked })} aria-label={b.text || "Casilla"} />{caja(b)}</>;
      case "callout": return <><span className={s.punto} aria-hidden="true">{b.icon || "💡"}</span>{caja(b)}</>;
      case "image": return (
        <figure>
          {b.file ? <Foto page={page} file={b.file} alt={b.text || "Imagen"} /> : <p className={s.aviso}>La imagen ya no está.</p>}
          {editable ? <input value={b.text || ""} maxLength={300} placeholder="Escribe un pie de foto" aria-label="Pie de foto" onChange={(e) => cambiar(b.id, { text: e.target.value })} /> : b.text && <figcaption data-no-i18n>{b.text}</figcaption>}
        </figure>
      );
      case "page": {
        const p = pages.get(b.page || "");
        return p ? <button type="button" className={s.enlacePagina} onClick={() => onOpen(p.id)}><span aria-hidden="true">{p.icon || <FileText />}</span>{p.title ? <b data-no-i18n>{p.title}</b> : <b>Sin título</b>}</button> : <p className={s.aviso}>Esta subpágina ya no está.</p>;
      }
      case "table": return b.table ? <PageTable data={b.table} editable={editable} onChange={(table) => cambiar(b.id, { table })} /> : null;
      case "tasks": return <Tareas bloque area={b.area || ""} onArea={editable ? (area) => cambiar(b.id, { area }) : undefined} />;
      default: return caja(b);
    }
  };

  return (
    <div className={s.editor} onDrop={soltar} onDragOver={(e) => { if (arrastra || [...e.dataTransfer.types].includes("Files")) e.preventDefault(); }}>
      <input ref={archivo} type="file" accept="image/*" hidden onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) void subir(f, paraFoto.current); }} />
      {blocks.map((b, i) => {
        const ops = opciones(b);
        return (
          <div
            key={b.id} className={`${s.bloque} ${destino?.id === b.id && arrastra ? (destino.abajo ? s.caeAbajo : s.caeArriba) : ""}`} data-tipo={b.type} data-hecho={b.done || undefined} style={b.indent ? { marginInlineStart: `${b.indent * 1.6}rem` } : undefined}
            onDragOver={(e) => { if (!arrastra && ![...e.dataTransfer.types].includes("Files")) return; const r = e.currentTarget.getBoundingClientRect(), abajo = e.clientY > r.top + r.height / 2; if (destino?.id !== b.id || destino.abajo !== abajo) setDestino({ id: b.id, abajo }); }}
          >
            {editable && (
              <div className={s.manija} draggable onDragStart={(e) => { e.dataTransfer.effectAllowed = "move"; e.dataTransfer.setData("text/bloque", b.id); setArrastra(b.id); }} onDragEnd={() => { setArrastra(null); setDestino(null); }}>
                <Menu etiqueta="Opciones del bloque" icono={<GripVertical />}>
                  {(cerrar) => (
                    <>
                      <div className={s.fila}>
                        <button type="button" disabled={!i} aria-label="Subir" title="Subir" onClick={() => mover(b.id, -1)}><ArrowUp /></button>
                        <button type="button" disabled={i === blocks.length - 1} aria-label="Bajar" title="Bajar" onClick={() => mover(b.id, 1)}><ArrowDown /></button>
                        {b.type !== "page" && <button type="button" aria-label="Duplicar" title="Duplicar" onClick={() => { cerrar(); meter(i + 1, [{ ...structuredClone(b), id: uid() }]); }}><Copy /></button>}
                        <button type="button" aria-label="Borrar" title="Borrar" className={s.peligro} onClick={() => { cerrar(); quitar(b.id); }}><Trash2 /></button>
                      </div>
                      <button type="button" onClick={() => { cerrar(); const n = block("text"); meter(i + 1, [n]); ir(n.id, 0); }}><Plus /> Agregar debajo</button>
                      {isText(b) && <><hr />{BLOQUES.filter(([t]) => isText({ id: "", type: t })).map(([t, nombre, Icono]) => <button key={t} type="button" aria-pressed={t === b.type} onClick={() => { cerrar(); void convertir(b.id, t, b.text || ""); }}><Icono /> {nombre}</button>)}</>}
                    </>
                  )}
                </Menu>
              </div>
            )}
            <div className={s.contenido}>{contenido(b)}{subiendo === b.id && <p className={s.aviso}>Subiendo la imagen…</p>}</div>
            {ops && (
              <div className={`${s.panel} ${s.elegir}`} role="listbox" aria-label="Elegir bloque">
                {ops.map(([t, nombre, Icono], k) => <Fragment key={t}><button type="button" role="option" aria-selected={k === Math.min(menu.i, ops.length - 1)} ref={(el) => { if (el && k === menu.i && menu.i) el.scrollIntoView({ block: "nearest" }); }} onPointerDown={(e) => e.preventDefault()} onClick={() => void convertir(b.id, t)}><Icono /> {nombre}</button></Fragment>)}
              </div>
            )}
          </div>
        );
      })}
      {editable && <button type="button" className={s.final} aria-label="Agregar un bloque al final" onClick={() => { const u = ahora.current[ahora.current.length - 1]; if (u?.type === "text" && !u.text) ir(u.id, 0); else { const n = block("text"); meter(ahora.current.length, [n]); ir(n.id, 0); } }}><Plus /> Agregar</button>}
      {borrado && <div className={s.deshacer} role="status"><span>Bloque borrado</span><button type="button" onClick={() => { meter(borrado.i, [borrado.b]); setBorrado(null); }}>Deshacer</button></div>}
    </div>
  );
}
