// Vista previa de los links del chat, como en WhatsApp: imagen, título y descripción (Open Graph).
// El servidor visita la página y guarda copia de la imagen: el sitio ajeno nunca ve a quién lee el mensaje.
const HTML_MAX = 700 * 1024;
const IMAGE_MAX = 5 * 1024 * 1024;
const KEEP_DAYS = 30; // después se vuelve a consultar
const RETRY_MS = 36e5; // un sitio que falló se intenta de nuevo pasada una hora
const HEADERS = {
  "User-Agent": "Mozilla/5.0 (compatible; LinkPreviewBot/1.0; like facebookexternalhit/1.1)",
  "Accept-Language": "es-CO,es;q=0.9,en;q=0.6"
};

/** La primera dirección web de un mensaje (la misma regla que src/lib/chat.ts). */
export function firstLink(text) {
  const m = /(?:^|[^\w@./-])((?:https?:\/\/|www\.)[^\s<]+)/i.exec(String(text || ""));
  if (!m) return null;
  const raw = m[1].replace(/[.,;:!?'"»”)\]}*_~`]+$/, (end) => (end[0] === ")" && m[1].includes("(") ? ")" : ""));
  return safeUrl(/^www\./i.test(raw) ? "https://" + raw : raw)?.href || null;
}

/** Solo páginas públicas: nada de direcciones IP, redes internas, puertos raros ni claves en la dirección. */
export function safeUrl(value, base) {
  let u;
  try { u = new URL(value, base); } catch { return null; }
  const host = u.hostname.toLowerCase().replace(/\.$/, "");
  if (!/^https?:$/.test(u.protocol) || u.port || u.username || u.password || u.href.length > 2000) return null;
  if (!/^[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z][a-z0-9-]+$/.test(host) || /\.(local|internal|localhost|lan|home|arpa|test|invalid)$/.test(host)) return null;
  u.hash = "";
  return u;
}

/** Sigue las redirecciones una por una, revisando cada parada. */
async function visit(url, own, accept) {
  let u = safeUrl(url);
  const signal = AbortSignal.timeout(8000);
  for (let hop = 0; u && hop < 6; hop++) {
    if (u.hostname === own) return null;
    const res = await fetch(u.href, { redirect: "manual", signal, headers: { ...HEADERS, Accept: accept } });
    if (res.status < 300 || res.status >= 400) return { res, url: u };
    await res.body?.cancel();
    u = safeUrl(res.headers.get("Location") || "", u);
  }
  return null;
}

/** Lee hasta `max` bytes. Si se pasa: lo leído, o null cuando hace falta completo. */
async function readUpTo(res, max, whole) {
  if (whole && Number(res.headers.get("Content-Length")) > max) { await res.body?.cancel(); return null; }
  const parts = [];
  let size = 0;
  const reader = res.body?.getReader();
  while (reader) {
    const { done, value } = await reader.read();
    if (done) break;
    parts.push(value);
    size += value.length;
    if (size > max) {
      await reader.cancel();
      if (whole) return null;
      break;
    }
  }
  const out = new Uint8Array(size);
  let at = 0;
  for (const p of parts) { out.set(p, at); at += p.length; }
  return out;
}

const NAMED = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", aacute: "á", eacute: "é", iacute: "í", oacute: "ó", uacute: "ú", ntilde: "ñ", Aacute: "Á", Eacute: "É", Iacute: "Í", Oacute: "Ó", Uacute: "Ú", Ntilde: "Ñ", uuml: "ü", iquest: "¿", iexcl: "¡", laquo: "«", raquo: "»", ldquo: "“", rdquo: "”", lsquo: "‘", rsquo: "’", ndash: "–", mdash: "—", hellip: "…", middot: "·", bull: "•", reg: "®", copy: "©", trade: "™", deg: "°", euro: "€" };
const decode = (s) => String(s || "").replace(/&(?:#(\d{1,7})|#x([0-9a-f]{1,6})|([a-z]{2,8}));/gi, (all, dec, hex, name) => {
  if (name) return NAMED[name] ?? all;
  const n = dec ? Number(dec) : parseInt(hex, 16);
  return n > 0 && n <= 0x10ffff ? String.fromCodePoint(n) : "";
});
const clean = (s, max) => {
  const t = decode(s).replace(/[\u0000-\u001f\u007f\u200b-\u200f\u202a-\u202e\u2066-\u2069]+/g, " ").replace(/\s+/g, " ").trim();
  return t.length > max ? Array.from(t).slice(0, max - 1).join("").trimEnd() + "…" : t;
};

/** Lo que la página dice de sí misma en sus etiquetas <meta>. */
export function readMeta(html, url) {
  const meta = {};
  const src = html.replace(/<!--[\s\S]{0,20000}?-->/g, "");
  for (const [tag] of src.matchAll(/<meta\s(?:[^>"']|"[^"]{0,4000}"|'[^']{0,4000}'){0,400}>/gi)) {
    const a = {};
    for (const m of tag.matchAll(/([a-z:-]+)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+))/gi)) a[m[1].toLowerCase()] ??= m[2] ?? m[3] ?? m[4];
    const key = (a.property || a.name || a.itemprop || "").toLowerCase();
    if (key && a.content?.trim()) meta[key] ??= a.content;
  }
  const image = meta["og:image:secure_url"] || meta["og:image"] || meta["og:image:url"] || meta["twitter:image"] || meta["twitter:image:src"] || meta.image;
  return {
    title: clean(meta["og:title"] || meta["twitter:title"] || /<title[^>]{0,300}>([^<]{1,2000})/i.exec(src)?.[1], 160),
    description: clean(meta["og:description"] || meta["twitter:description"] || meta.description, 260),
    site: clean(meta["og:site_name"], 60),
    video: Boolean(meta["og:video"] || meta["og:video:url"] || meta["og:video:secure_url"]),
    image: image ? safeUrl(decode(image).trim(), url)?.href || null : null
  };
}

function toText(bytes, type) {
  const head = new TextDecoder("latin1").decode(bytes.subarray(0, 2048));
  const charset = /charset=["']?([\w-]+)/i.exec(type)?.[1] || /<meta[^>]{0,200}charset=["']?([\w-]+)/i.exec(head)?.[1] || "utf-8";
  try { return new TextDecoder(charset).decode(bytes); } catch { return new TextDecoder().decode(bytes); }
}

/** Tipo y tamaño de una foto por su contenido (no por lo que diga el sitio). */
export function imageInfo(b) {
  if (!b || b.length < 30) return null;
  const v = new DataView(b.buffer, b.byteOffset, b.byteLength);
  const tag = (at) => String.fromCharCode(...b.subarray(at, at + 4));
  if (v.getUint32(0) === 0x89504e47) return { mime: "image/png", width: v.getUint32(16), height: v.getUint32(20) };
  if (tag(0) === "GIF8") return { mime: "image/gif", width: v.getUint16(6, true), height: v.getUint16(8, true) };
  if (tag(0) === "RIFF" && tag(8) === "WEBP") {
    const mime = "image/webp";
    if (tag(12) === "VP8X") return { mime, width: 1 + (v.getUint32(24, true) & 0xffffff), height: 1 + (v.getUint16(27, true) | (b[29] << 16)) };
    if (tag(12) === "VP8L") { const n = v.getUint32(21, true); return { mime, width: 1 + (n & 0x3fff), height: 1 + ((n >>> 14) & 0x3fff) }; }
    return { mime, width: v.getUint16(26, true) & 0x3fff, height: v.getUint16(28, true) & 0x3fff };
  }
  if (b[0] === 0xff && b[1] === 0xd8) {
    let at = 2;
    while (at + 9 < b.length && b[at] === 0xff) {
      const m = b[at + 1];
      if (m === 0xff) { at++; continue; }
      if (m >= 0xc0 && m <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(m)) return { mime: "image/jpeg", width: v.getUint16(at + 7), height: v.getUint16(at + 5) };
      at += 2 + v.getUint16(at + 2);
    }
    return { mime: "image/jpeg", width: null, height: null };
  }
  return null;
}

/** YouTube responde mejor por su servicio de tarjetas que por la página. */
const youtube = (u) => /^(www\.|m\.|music\.)?youtube\.com$/.test(u.hostname) && /^\/(watch|shorts\/|live\/)/.test(u.pathname) || u.hostname === "youtu.be" && u.pathname.length > 1;

async function look(url, own) {
  const u = safeUrl(url);
  if (!u) return null;
  if (youtube(u)) {
    const r = await visit("https://www.youtube.com/oembed?format=json&url=" + encodeURIComponent(u.href), own, "application/json");
    const d = r?.res.ok ? await r.res.json().catch(() => null) : null;
    if (d?.title) return { title: clean(d.title, 160), description: clean(d.author_name, 260), site: "YouTube", video: true, image: safeUrl(d.thumbnail_url || "")?.href || null };
  }
  const page = await visit(u.href, own, "text/html,application/xhtml+xml,image/*;q=0.8,*/*;q=0.5");
  if (!page) return null;
  const type = page.res.headers.get("Content-Type") || "";
  if (page.res.ok && /^image\//i.test(type)) {
    let name = page.url.pathname.split("/").pop() || "";
    try { name = decodeURIComponent(name); } catch { /* se deja como viene */ }
    return { title: clean(name, 160) || page.url.hostname, description: "", site: "", video: false, bytes: await readUpTo(page.res, IMAGE_MAX, true) };
  }
  if (!page.res.ok || !/html/i.test(type)) { await page.res.body?.cancel(); return null; }
  const data = readMeta(toText(await readUpTo(page.res, HTML_MAX, false), type), page.url);
  return data.title ? data : null;
}

const out = (row, origin) => row?.ok ? {
  title: row.title, description: row.description, site: row.site, video: Boolean(row.video),
  image: row.image ? origin + "/api/link-image/" + row.image : null, width: row.width || null, height: row.height || null
} : null;
const fresh = (row) => Date.now() - Date.parse(row.fetched_at) < (row.ok ? KEEP_DAYS * 864e5 : RETRY_MS);

/** La tarjeta de una dirección: la guardada o, si no hay, se busca ahora. */
export async function linkPreview(env, value, origin) {
  const url = firstLink(value);
  // La muestra de los invitados no sale a internet.
  if (!url || env.GUEST_MODE) return null;
  const read = () => env.DB.prepare("SELECT * FROM link_previews WHERE url = ?").bind(url).first();
  const old = await read();
  if (old && fresh(old)) return out(old, origin);
  const own = new URL(origin).hostname;
  const quiet = (err) => { console.log(JSON.stringify({ event: "link_preview_miss", host: new URL(url).hostname, message: String(err).slice(0, 120) })); return null; };
  const found = await look(url, own).catch(quiet);
  let bytes = found?.bytes || null;
  if (found?.image) bytes = await visit(found.image, own, "image/webp,image/png,image/jpeg,image/gif").then((r) => (r?.res.ok ? readUpTo(r.res, IMAGE_MAX, true) : null)).catch(quiet);
  const info = imageInfo(bytes);
  const image = info ? Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, "0")).join("") : null;
  if (image) await env.FILES.put("link-previews/" + image, bytes, { httpMetadata: { contentType: info.mime } });
  if (old) await env.DB.prepare("DELETE FROM link_previews WHERE url = ? AND fetched_at = ?").bind(url, old.fetched_at).run();
  await env.DB.prepare("INSERT INTO link_previews (url, title, description, site, video, image, width, height, ok, fetched_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT(url) DO NOTHING")
    .bind(url, found?.title || "", found?.description || "", found?.site || "", found?.video ? 1 : 0, image, info?.width || null, info?.height || null, found ? 1 : 0, new Date().toISOString()).run();
  const row = await read();
  // Dos personas a la vez: queda la primera y se borran las imágenes que sobran.
  for (const k of new Set([image, old?.image])) if (k && k !== row?.image) await env.FILES.delete("link-previews/" + k).catch(() => {});
  return out(row, origin);
}

/** Tarjetas ya guardadas de varios mensajes: { idMensaje: tarjeta | null }. Lo que falte lo pide cada equipo aparte. */
export async function savedPreviews(env, rows, origin) {
  const found = {};
  const urls = new Map(rows.filter((m) => m.kind === "text" && !m.deleted_at && !m.no_preview).map((m) => [m.id, firstLink(m.text)]).filter(([, u]) => u));
  const all = [...new Set(urls.values())];
  const saved = new Map();
  for (let i = 0; i < all.length; i += 90) {
    const part = all.slice(i, i + 90);
    for (const r of (await env.DB.prepare("SELECT * FROM link_previews WHERE url IN (" + part.map(() => "?").join(",") + ")").bind(...part).all()).results || []) if (fresh(r)) saved.set(r.url, out(r, origin));
  }
  for (const [id, u] of urls) if (saved.has(u)) found[id] = saved.get(u);
  return found;
}

/** Un formulario cambió: su tarjeta guardada se vuelve a buscar la próxima vez que alguien la vea. */
export async function renewFormCards(env, token, ...slugs) {
  const urls = ["https://pazionart.com/formulario?f=" + token, ...slugs.filter(Boolean).map((s) => "https://pazionart.com/" + s)];
  await env.DB.prepare("UPDATE link_previews SET fetched_at = '2000-01-01T00:00:00.000Z' WHERE url IN (" + urls.map(() => "?").join(",") + ")").bind(...urls).run()
    .catch((err) => console.error(JSON.stringify({ event: "form_card_error", message: String(err) })));
}

export async function linkImage(env, id, cors) {
  const obj = await env.FILES.get("link-previews/" + id);
  if (!obj) return new Response(null, { status: 404, headers: cors });
  return new Response(obj.body, { headers: { ...cors, "Content-Type": obj.httpMetadata?.contentType || "application/octet-stream", "X-Content-Type-Options": "nosniff", "Cache-Control": "private, max-age=2592000, immutable" } });
}

/** Cada día: fuera las tarjetas viejas con su imagen (si alguien vuelve a ver el mensaje, se buscan de nuevo). */
export async function cleanLinkPreviews(env) {
  const old = (await env.DB.prepare("SELECT url, image FROM link_previews WHERE fetched_at < ? ORDER BY fetched_at LIMIT 90").bind(new Date(Date.now() - KEEP_DAYS * 864e5).toISOString()).all()).results || [];
  if (!old.length) return;
  await env.DB.prepare("DELETE FROM link_previews WHERE url IN (" + old.map(() => "?").join(",") + ")").bind(...old.map((r) => r.url)).run();
  await Promise.all(old.filter((r) => r.image).map((r) => env.FILES.delete("link-previews/" + r.image)));
}
