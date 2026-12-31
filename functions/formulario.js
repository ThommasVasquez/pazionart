import { withFormCard } from "./_form-card.js";

/** El link largo de un formulario (/formulario?f=…): la misma página, con la tarjeta de ese formulario. */
export async function onRequest(context) {
  const { request, env } = context;
  const page = await context.next();
  const token = new URL(request.url).searchParams.get("f") || "";
  if (page.status !== 200 || request.method !== "GET" || !/^[\w-]{6,60}$/.test(token)) return page;
  try {
    const form = await env.DB.prepare("SELECT title, description, status FROM forms WHERE token = ? LIMIT 1").bind(token).first();
    if (!form) return page;
    const headers = new Headers(page.headers);
    headers.set("Cache-Control", "no-store");
    headers.delete("ETag");
    return withFormCard(new Response(page.body, { status: 200, headers }), form);
  } catch (err) {
    console.error(JSON.stringify({ event: "form_card_error", message: String(err) }));
    return page;
  }
}
