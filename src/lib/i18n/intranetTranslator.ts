/**
 * Traduce la intranet al inglés sobre la pantalla (textos, ayudas y placeholders), sin tocar los componentes
 * ni los datos: lo que se guarda sigue siendo lo mismo en los dos idiomas.
 *
 * - El diccionario es `intranet-en.json` (español → inglés). «{0}», «{1}»… son las partes que cambian.
 * - Un texto que no está en el diccionario se queda en español.
 * - Lo que escribe la gente no se traduce: se salta todo lo que esté en `SKIP`. Para excluir algo más,
 *   poner `data-no-i18n` en el elemento; `data-i18n` hace lo contrario (un nombre de módulo dentro de un mensaje).
 */
type Dict = Record<string, string>;
type Pattern = { re: RegExp; en: string; order: number[]; weight: number; anchored: boolean };

const ATTRS = ["placeholder", "title", "aria-label", "alt"];
const SKIP = 'script,style,code,pre,[contenteditable="true"],[data-no-i18n],[translate="no"],[class*="whitespace-pre"]';
const MAX_PATTERN_INPUT = 500;
/** Letras fijas a partir de las que un patrón se reconoce sin dudas. */
const STRONG = 7;

const MONTHS: Dict = {
  ene: "Jan", feb: "Feb", mar: "Mar", abr: "Apr", may: "May", jun: "Jun", jul: "Jul", ago: "Aug", sep: "Sep", sept: "Sep", oct: "Oct", nov: "Nov", dic: "Dec",
  enero: "January", febrero: "February", marzo: "March", abril: "April", mayo: "May", junio: "June", julio: "July", agosto: "August",
  septiembre: "September", octubre: "October", noviembre: "November", diciembre: "December",
};
const DAYS: Dict = {
  lun: "Mon", mié: "Wed", jue: "Thu", vie: "Fri", sáb: "Sat", dom: "Sun",
  lunes: "Monday", martes: "Tuesday", miércoles: "Wednesday", jueves: "Thursday", viernes: "Friday", sábado: "Saturday", domingo: "Sunday",
};
const DATE_WORDS = new Set(["de", "del", "al", "a", "p", "m", "am", "pm", "h", ...Object.keys(MONTHS), ...Object.keys(DAYS)]);

/** «mié, 30 de dic de 2026, 12:27 p. m.» → «Wed, 30 Dec 2026, 12:27 PM». Solo si todo el texto es una fecha. */
function translateDate(s: string): string | null {
  const words = s.toLowerCase().match(/\p{L}+/gu);
  if (!words || !words.every((w) => DATE_WORDS.has(w))) return null;
  const hasName = words.some((w) => w in MONTHS || w in DAYS);
  if (!hasName && !/\d\s*[ap]\.?\s?m\b/i.test(s)) return null;
  // «mar» es martes al comienzo («mar, 5 ene») y marzo después de un número.
  return s
    .replace(/^(\s*)mar(?=[.,]?\s+\d)/i, "$1Tue")
    .replace(/^(\s*\d+) al (?=\d)/i, "$1–")
    .replace(/(^|\s)al(?=\s)/gi, "$1to")
    .replace(/\s+del?\s+/gi, " ")
    .replace(/([ap])\.?\s?m\b\.?/gi, (_, x: string) => `${x.toUpperCase()}M`)
    .replace(/\p{L}+\.?/gu, (w) => {
      const k = w.toLowerCase().replace(/\.$/, "");
      return MONTHS[k] || DAYS[k] || w;
    });
}

/** Fechas dentro de un texto más largo: «Carolina vie, 1 de ene» → «Carolina Fri, 1 Jan». */
const EMBEDDED_DATE = new RegExp(`(?<!\\p{L})(?:(?:${Object.keys(DAYS).join("|")}|mar)\\.?,? )?\\d{1,2} (?:de )?(?:${Object.keys(MONTHS).join("|")})(?!\\p{L})\\.?(?: (?:de )?\\d{4})?`, "giu");
const RELATIVE: Dict = { hoy: "today", mañana: "tomorrow", ayer: "yesterday" };
const translateInner = (s: string) =>
  s.replace(EMBEDDED_DATE, (d) => translateDate(d) ?? d).replace(/(^|\s)(hoy|mañana|ayer)$/, (_, a: string, w: string) => a + RELATIVE[w]);

const norm = (s: string) => s.replace(/\s+/g, " ").trim();
const letters = (s: string) => (s.match(/\p{L}/gu) || []).length;

export function createTranslator(dict: Dict) {
  const exact = new Map<string, string>();
  const patterns: Pattern[] = [];
  for (const [es, en] of Object.entries(dict)) {
    if (!/\{\d+\}/.test(es)) {
      exact.set(es, en);
      continue;
    }
    const order: number[] = [];
    const source = es
      .split(/(\{\d+\})/)
      .map((part) => {
        const m = /^\{(\d+)\}$/.exec(part);
        if (!m) return part.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
        order.push(Number(m[1]));
        return "(.*?)";
      })
      .join("");
    const weight = letters(es.replace(/\{\d+\}/g, ""));
    if (weight >= 3) patterns.push({ re: new RegExp(`^${source}$`, "u"), en, order, weight, anchored: /^\p{L}{4,}\s/u.test(es) });
  }
  // Primero los más específicos.
  patterns.sort((a, b) => b.weight - a.weight);
  const cache = new Map<string, string | null>();

  /**
   * Con patrones de pocas letras cada parte debe ser un nombre, un número o algo traducible («{0} por {1}»);
   * si el patrón empieza por una palabra fija («Pago a {0}»), basta con que la parte empiece como un nombre.
   */
  function byPattern(key: string, depth: number, strong: boolean): string | null {
    for (const p of patterns) {
      if (p.weight >= STRONG !== strong) continue;
      const m = p.re.exec(key);
      if (!m) continue;
      const values: string[] = [];
      let ok = true;
      p.order.forEach((n, i) => {
        const raw = m[i + 1];
        const inner = norm(raw);
        const tr = inner ? lookup(inner, depth + 1) : null;
        if (tr === null && !strong && /(^|[\s¡¿(«"])\p{Ll}{2}/u.test(raw) && !(p.anchored && key.length < 80 && /^\s*[\p{Lu}\d]/u.test(raw))) ok = false;
        values[n] = tr === null ? translateInner(raw) : raw.replace(inner, () => tr);
      });
      if (ok) return p.en.replace(/\{(\d+)\}/g, (_, n: string) => values[Number(n)] ?? "");
    }
    return null;
  }

  /** «Chalets · Fuera de horario laboral»: cada parte por separado. */
  function byParts(key: string, depth: number): string | null {
    const parts = key.split(/(\s*[·→]\s*)/);
    if (parts.length < 3) return null;
    const done = parts.map((x) => (/\p{L}/u.test(x) ? lookup(x, depth + 1) : null));
    return done.some((x) => x !== null) ? parts.map((x, k) => done[k] ?? translateInner(x)).join("") : null;
  }

  function lookup(key: string, depth: number): string | null {
    const hit = exact.get(key);
    if (hit !== undefined) return hit;
    if (!letters(key)) return null;
    const cacheKey = `${depth}|${key}`;
    const cached = cache.get(cacheKey);
    if (cached !== undefined) return cached;
    let out = translateDate(key);
    if (out === null && depth < 3 && key.length <= MAX_PATTERN_INPUT) out = byPattern(key, depth, true) ?? byParts(key, depth) ?? byPattern(key, depth, false);
    if (cache.size > 5000) cache.clear();
    cache.set(cacheKey, out);
    return out;
  }

  /** Traduce conservando los espacios de los extremos; `null` si no está en el diccionario. */
  return (text: string): string | null => {
    const key = norm(text);
    if (!key) return null;
    const out = lookup(key, 0);
    if (out === null || out === key) return null;
    return (/^\s*/.exec(text)?.[0] ?? "") + out + (/\s*$/.exec(text)?.[0] ?? "");
  };
}

type Change = { es: string; en: string };

/** Traduce `root` y todo lo que aparezca después. Devuelve la función que lo deja otra vez en español. */
export function translateDom(root: HTMLElement, dict: Dict): () => void {
  const t = createTranslator(dict);
  const texts = new Map<Text, Change>();
  const attrs = new Map<Element, Record<string, Change>>();

  const doText = (node: Text) => {
    const parent = node.parentElement;
    if (!parent || parent.tagName === "TEXTAREA" || (parent.closest(SKIP) && !parent.hasAttribute("data-i18n"))) return;
    const now = node.data;
    if (texts.get(node)?.en === now) return;
    const forced = parent.getAttribute("data-en");
    const en = forced ?? t(now);
    if (en === null || en === now) {
      texts.delete(node);
      return;
    }
    // Sin «value», el valor de una opción es su texto: se fija antes de traducirla para que no cambie lo que se guarda.
    if (parent instanceof HTMLOptionElement && !parent.hasAttribute("value")) parent.setAttribute("value", norm(parent.text));
    texts.set(node, { es: now, en });
    node.data = en;
  };
  const doAttr = (el: Element, name: string) => {
    const now = el.getAttribute(name);
    if (!now || el.closest("[data-no-i18n]")) return;
    const saved = attrs.get(el);
    if (saved?.[name]?.en === now) return;
    const en = t(now);
    if (en === null) return;
    attrs.set(el, { ...saved, [name]: { es: now, en } });
    el.setAttribute(name, en);
  };
  const walk = (node: Node) => {
    if (node instanceof Text) return doText(node);
    if (!(node instanceof Element)) return;
    for (const el of [node, ...node.querySelectorAll(ATTRS.map((a) => `[${a}]`).join(","))]) for (const a of ATTRS) doAttr(el, a);
    const it = document.createTreeWalker(node, NodeFilter.SHOW_TEXT);
    const found: Text[] = [];
    while (it.nextNode()) found.push(it.currentNode as Text);
    found.forEach(doText);
  };
  const prune = () => {
    for (const n of texts.keys()) if (!n.isConnected) texts.delete(n);
    for (const e of attrs.keys()) if (!e.isConnected) attrs.delete(e);
  };

  walk(root);
  const observer = new MutationObserver((list) => {
    for (const m of list) {
      if (m.type === "characterData") doText(m.target as Text);
      else if (m.type === "attributes") doAttr(m.target as Element, m.attributeName!);
      else m.addedNodes.forEach(walk);
    }
    if (texts.size + attrs.size > 8000) prune();
  });
  observer.observe(root, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ATTRS });

  // Las ventanas de confirmación del navegador no son parte de la página.
  const { confirm, alert, prompt } = window;
  const tr = (m: unknown) => (typeof m === "string" ? m.split("\n").map((line) => t(line) ?? line).join("\n") : (m as string));
  window.confirm = (m) => confirm.call(window, tr(m));
  window.alert = (m) => alert.call(window, tr(m));
  window.prompt = (m, d) => prompt.call(window, tr(m), d);

  return () => {
    observer.disconnect();
    Object.assign(window, { confirm, alert, prompt });
    for (const [n, c] of texts) if (n.data === c.en) n.data = c.es;
    for (const [el, map] of attrs) for (const [a, c] of Object.entries(map)) if (el.getAttribute(a) === c.en) el.setAttribute(a, c.es);
  };
}
