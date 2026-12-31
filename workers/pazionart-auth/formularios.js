// Reglas «si responde… entonces…» de los formularios. Lo usan el servidor y la página (src/lib/formLogic.ts):
// así, lo que la persona ve es lo mismo que el servidor exige y guarda.
//
// Una regla vive en la pregunta que la dispara: { id, op, value, action, targets, text, items }
//   op:     is | not | gte | lte | answered   (en preguntas con opciones, value es el id de la opción)
//   items:  lo que acompaña el texto en message y end: archivos { kind: "file", id, name, mime, size } y links { kind: "link", id, name, url }
//   action: show (muestra targets) | message (muestra text) | end (termina ahí, con text) | notify (avisa a quien lo creó)
// Una pregunta que alguna regla anterior muestra queda escondida hasta que esa regla se cumpla.
// Si el destino es una sección, se muestra o esconde completa.

const list = (v) => (Array.isArray(v) ? v : []);
const filled = (v) => (Array.isArray(v) ? v.length > 0 : String(v ?? "").trim() !== "");

/** ¿La respuesta cumple la regla? */
function matches(field, rule, answer) {
  if (!filled(answer)) return false;
  if (rule.op === "answered") return true;
  const given = (Array.isArray(answer) ? answer : [answer]).map((x) => String(x).trim());
  if (rule.op === "gte" || rule.op === "lte") {
    const a = Number(given[0]), b = Number(rule.value);
    if (String(rule.value ?? "").trim() === "" || !Number.isFinite(a) || !Number.isFinite(b)) return false;
    return rule.op === "gte" ? a >= b : a <= b;
  }
  const option = list(field.options).find((o) => o.id === rule.value);
  if (Array.isArray(field.options) && !option) return false;
  const want = String(option ? option.label : rule.value ?? "").trim();
  const numeric = field.type === "number" || field.type === "rating";
  const same = want !== "" && given.some((g) => (numeric ? Number(g) === Number(want) : g === want));
  return rule.op === "not" ? want !== "" && !same : same;
}

/**
 * Recorre el formulario con las respuestas dadas.
 * visible: ids que se muestran · messages: { idPregunta: [{ text, items }] } · end: null o { fieldId, text, items } · notify: ids de preguntas que avisan
 */
export function runForm(schema, answers) {
  const fields = list(schema).filter((f) => f && f.id);
  const place = new Map(fields.map((f, i) => [f.id, i]));
  // Solo cuentan los destinos que van después de la pregunta.
  const later = (rule, i) => list(rule.targets).filter((id) => (place.get(id) ?? -1) > i);
  const conditional = new Set();
  fields.forEach((f, i) => list(f.rules).forEach((r) => r?.action === "show" && later(r, i).forEach((id) => conditional.add(id))));

  const shown = new Set();
  const out = { visible: new Set(), messages: {}, end: null, notify: [] };
  let sectionOpen = true;
  for (const [i, f] of fields.entries()) {
    const wanted = !conditional.has(f.id) || shown.has(f.id);
    if (f.type === "section") sectionOpen = wanted;
    if (!wanted || !sectionOpen) continue;
    out.visible.add(f.id);
    if (f.type === "section") continue;
    for (const r of list(f.rules)) {
      if (!r || !matches(f, r, answers?.[f.id])) continue;
      if (r.action === "show") later(r, i).forEach((id) => shown.add(id));
      else if (r.action === "message" && (r.text || list(r.items).length)) (out.messages[f.id] ||= []).push({ text: String(r.text || ""), items: list(r.items) });
      else if (r.action === "notify") out.notify.push(f.id);
      else if (r.action === "end" && !out.end) out.end = { fieldId: f.id, text: String(r.text || ""), items: list(r.items) };
    }
    if (out.end) break;
  }
  return out;
}

/** Lo que recibe quien responde: sin las reglas de aviso, que son internas. */
export function publicSchema(schema) {
  return list(schema).map((f) => (Array.isArray(f?.rules) ? { ...f, rules: f.rules.filter((r) => r?.action !== "notify") } : f));
}

// ---- Link propio: pazionart.com/<slug> (lo atiende functions/[slug].js en el sitio) ----
const SITE = "https://pazionart.com";
/** Direcciones del sitio. Aparte se le pregunta al sitio en vivo, por si después se crean otras. */
const TAKEN = new Set((
  "intranet carta menu chalets restaurante registro registro-chalets huesped reunion subir formulario verificar cobro reserva-confirmada cena-fotos logo " +
  "politica-de-cookies politica-de-privacidad api images brand og cena-modal index 404 not-found admin login"
).split(" "));

/** «Encuesta de Navidad» → «encuesta-de-navidad» */
export function cleanSlug(raw) {
  return String(raw || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase()
    .replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40).replace(/-+$/, "");
}

/** Por qué no se puede usar ese link; null si está libre. */
async function slugProblem(env, slug, formId) {
  if (slug.length < 3) return "El link debe tener al menos 3 letras o números.";
  if (TAKEN.has(slug)) return "Ese link ya lo usa una página del sitio. Prueba con otro.";
  const other = await env.DB.prepare("SELECT id, title FROM forms WHERE slug = ? LIMIT 1").bind(slug).first();
  if (other) return other.id === formId ? null : "Ese link ya lo usa el formulario «" + other.title + "».";
  try {
    const res = await fetch(SITE + "/" + slug, { method: "HEAD", redirect: "manual", signal: AbortSignal.timeout(4000) });
    if (res.status < 400) return "Ese link ya lo usa una página del sitio. Prueba con otro.";
  } catch { /* si el sitio no contesta, queda la lista de arriba */ }
  return null;
}

/** /api/forms/:id/slug — GET ?value= dice si está libre; PUT { slug } lo cambia ("" lo quita). */
export async function handleFormSlug(request, env, form, reply) {
  if (request.method === "GET") {
    const slug = cleanSlug(new URL(request.url).searchParams.get("value"));
    const problem = await slugProblem(env, slug, form.id);
    return reply({ ok: true, slug, free: !problem, reason: problem || "" }, 200);
  }
  if (request.method !== "PUT") return reply({ ok: false, error: "Solicitud no válida." }, 400);
  const raw = String((await request.json().catch(() => ({})))?.slug || "").trim();
  const slug = cleanSlug(raw);
  if (raw) {
    const problem = await slugProblem(env, slug, form.id);
    if (problem) return reply({ ok: false, error: problem }, 409);
  }
  try {
    await env.DB.prepare("UPDATE forms SET slug = ?, updated_at = ? WHERE id = ?").bind(slug || null, new Date().toISOString(), form.id).run();
  } catch (err) {
    // Dos personas lo pidieron a la vez: la base solo acepta a la primera.
    if (/UNIQUE/i.test(String(err))) return reply({ ok: false, error: "Ese link ya lo usa otro formulario." }, 409);
    throw err;
  }
  return reply({ ok: true, slug: slug || null }, 200);
}

// ---- Archivos que acompañan un mensaje: R2, forms/<formulario>/<archivo> ----
const FILE_MAX = 90 * 1024 * 1024;
const fileKey = (formId, fileId) => "forms/" + formId + "/" + fileId;
/** Lo que el navegador puede mostrar sin riesgo; lo demás solo se descarga. */
const INLINE = /^(image\/(png|jpeg|gif|webp|avif)|video\/(mp4|webm|quicktime)|audio\/[\w.+-]+|application\/pdf)$/;

/** El archivo, por pedazos si el navegador lo pide así (los videos en iPhone lo necesitan). */
async function serveFile(request, env, key, headers) {
  const head = await env.FILES.head(key);
  if (!head) return null;
  const mime = head.httpMetadata?.contentType || "application/octet-stream";
  const name = decodeURIComponent(head.customMetadata?.name || "archivo");
  const out = new Headers(headers);
  out.set("Content-Type", mime);
  out.set("Content-Disposition", (INLINE.test(mime) ? "inline" : "attachment") + "; filename*=UTF-8''" + encodeURIComponent(name));
  out.set("X-Content-Type-Options", "nosniff");
  out.set("Accept-Ranges", "bytes");
  const m = /^bytes=(\d*)-(\d*)$/.exec(request.headers.get("Range") || "");
  if (m && (m[1] || m[2])) {
    const start = m[1] ? Number(m[1]) : Math.max(0, head.size - Number(m[2]));
    const end = m[1] && m[2] ? Math.min(Number(m[2]), head.size - 1) : head.size - 1;
    if (start > end || start >= head.size) {
      out.set("Content-Range", "bytes */" + head.size);
      return new Response(null, { status: 416, headers: out });
    }
    const part = await env.FILES.get(key, { range: { offset: start, length: end - start + 1 } });
    if (!part) return null;
    out.set("Content-Range", "bytes " + start + "-" + end + "/" + head.size);
    out.set("Content-Length", String(end - start + 1));
    return new Response(part.body, { status: 206, headers: out });
  }
  const obj = await env.FILES.get(key);
  if (!obj) return null;
  out.set("Content-Length", String(head.size));
  return new Response(obj.body, { status: 200, headers: out });
}

/** /api/forms/:id/files (POST, el archivo tal cual con ?name=) y /api/forms/:id/files/:archivo (GET, para el equipo). */
export async function handleFormFiles(request, env, form, fileId, reply, cors) {
  if (request.method === "GET" && fileId) {
    return (await serveFile(request, env, fileKey(form.id, fileId), { ...cors, "Cache-Control": "private, max-age=600" })) || reply({ ok: false, error: "Archivo no disponible." }, 404);
  }
  if (request.method !== "POST" || fileId) return reply({ ok: false, error: "Solicitud no válida." }, 400);
  const size = Number(request.headers.get("Content-Length") || 0);
  if (!request.body || !(size > 0)) return reply({ ok: false, error: "El archivo está vacío." }, 400);
  if (size > FILE_MAX) return reply({ ok: false, error: "El archivo supera los 90 MB. Súbelo a YouTube o Drive y agrega el link." }, 413);
  const name = (new URL(request.url).searchParams.get("name") || "archivo").replace(/[\u0000-\u001f\\/]/g, "_").slice(0, 120);
  const mime = (request.headers.get("Content-Type") || "").split(";")[0].trim().toLowerCase().slice(0, 100) || "application/octet-stream";
  const id = Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, "0")).join("");
  await env.FILES.put(fileKey(form.id, id), request.body, { httpMetadata: { contentType: mime }, customMetadata: { name: encodeURIComponent(name) } });
  return reply({ ok: true, file: { id, kind: "file", name, mime, size } }, 201);
}

/** Quien responde: solo archivos que el formulario usa, y mientras esté abierto. */
export async function publicFormFile(request, env, token, fileId, reply, cors) {
  const form = await env.DB.prepare("SELECT id, schema_json, status FROM forms WHERE token = ?").bind(token).first();
  if (!form || form.status !== "open" || !String(form.schema_json).includes('"' + fileId + '"')) return reply({ ok: false, error: "Archivo no disponible." }, 404);
  return (await serveFile(request, env, fileKey(form.id, fileId), { ...cors, "Cache-Control": "private, max-age=600" })) || reply({ ok: false, error: "Archivo no disponible." }, 404);
}

/** Borra los archivos que ya nadie usa: los que llevan más de un día sin estar en el formulario (o todos, si se eliminó). */
export async function cleanFormFiles(env, formId, schemaJson) {
  const { objects } = await env.FILES.list({ prefix: "forms/" + formId + "/", limit: 1000 });
  const old = Date.now() - 864e5;
  const gone = objects.filter((o) => schemaJson === null || (new Date(o.uploaded).getTime() < old && !schemaJson.includes('"' + o.key.split("/").pop() + '"')));
  await Promise.all(gone.map((o) => env.FILES.delete(o.key)));
}
