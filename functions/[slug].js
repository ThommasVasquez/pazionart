import { withFormCard } from "./_form-card.js";

/**
 * Links propios de los formularios: pazionart.com/<slug>.
 * Una página que exista siempre gana. Solo cuando la dirección daría 404 se busca un formulario
 * con ese link, y se muestra la página /formulario sin cambiar la dirección.
 */
export async function onRequest(context) {
  const { request, env, params } = context;
  const page = await context.next();
  if (page.status !== 404 || (request.method !== "GET" && request.method !== "HEAD")) return page;
  const slug = String(params.slug || "").toLowerCase();
  if (!/^[a-z0-9](?:[a-z0-9-]{1,38})[a-z0-9]$/.test(slug)) return page;
  try {
    const form = await env.DB.prepare("SELECT title, description, status FROM forms WHERE slug = ? LIMIT 1").bind(slug).first();
    if (!form) return page;
    const shell = await env.ASSETS.fetch(new Request(new URL("/formulario", request.url), { method: request.method }));
    if (!shell.ok) return page;
    const headers = new Headers(shell.headers);
    headers.set("Cache-Control", "no-store");
    headers.set("X-Robots-Tag", "noindex");
    headers.delete("ETag");
    return withFormCard(new Response(shell.body, { status: 200, headers }), form);
  } catch (err) {
    console.error(JSON.stringify({ event: "form_slug_error", message: String(err) }));
    return page;
  }
}
