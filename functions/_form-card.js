/**
 * La tarjeta de un formulario al compartir su link (WhatsApp, chat de la intranet, redes):
 * su propio título y descripción, con la imagen de Pazionart. Solo si está abierto.
 */
const plain = (text, max) => {
  const t = String(text || "").replace(/(^|[^\p{L}\p{N}*])(\*{1,2})(?![\s*])([^*\n]*[^\s*])\2(?![\p{L}\p{N}*])/gu, "$1$3").replace(/\s+/g, " ").trim();
  const chars = Array.from(t);
  return chars.length > max ? chars.slice(0, max - 1).join("").trimEnd() + "…" : t;
};

export function withFormCard(response, form) {
  if (!form || form.status !== "open" || !form.title) return response;
  const name = plain(form.title, 100);
  const title = /pazionart/i.test(name) ? name : name + " · Pazionart";
  const description = plain(form.description, 200) || "Responde el formulario de Pazionart.";
  // HTMLRewriter escapa las comillas; el & va por nuestra cuenta.
  const set = (value) => ({ element: (el) => { el.setAttribute("content", value.replace(/&/g, "&amp;")); } });
  return new HTMLRewriter()
    .on("head > title", { element: (el) => { el.setInnerContent(title); } })
    .on('meta[property="og:title"]', set(title))
    .on('meta[name="twitter:title"]', set(title))
    .on('meta[name="description"]', set(description))
    .on('meta[property="og:description"]', set(description))
    .on('meta[name="twitter:description"]', set(description))
    .transform(response);
}
