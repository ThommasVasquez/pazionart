const ALLOWED_ORIGIN_PATTERNS = [
  /^https:\/\/(www\.)?pazionart\.com$/,
  /^https:\/\/(www\.)?elarcadelaalianza\.org$/,
  /^https:\/\/([a-z0-9-]+\.)?elarcadelaalianza-org\.pages\.dev$/,
  /^https:\/\/([a-z0-9-]+\.)?pazionart\.pages\.dev$/,
  /^https:\/\/cena-estrellas-drive\.energysoftmedia\.workers\.dev$/,
  /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/,
];

const EXT_TO_MIME = {
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
  heic: "image/heic",
  heif: "image/heif",
  gif: "image/gif",
  avif: "image/avif",
  bmp: "image/bmp",
  tif: "image/tiff",
  tiff: "image/tiff",
  mp4: "video/mp4",
  m4v: "video/x-m4v",
  mov: "video/quicktime",
  webm: "video/webm",
  "3gp": "video/3gpp",
  "3g2": "video/3gpp2",
  mpeg: "video/mpeg",
  mpg: "video/mpeg",
  mkv: "video/x-matroska",
  avi: "video/x-msvideo",
};

const MAX_SINGLE_BYTES = 95 * 1024 * 1024;
const MAX_TOTAL_BYTES = 1024 * 1024 * 1024; // 1 GB via chunked multipart
const CSV_ITEM_ID = "drv_cenaRegistrosCsv26";
const CSV_FILENAME = "Registros_Cena_Bajo_Las_Estrellas.csv";

function corsHeaders(request) {
  const origin = request.headers.get("Origin") || "";
  const allowed = ALLOWED_ORIGIN_PATTERNS.some((re) => re.test(origin));
  return {
    "Access-Control-Allow-Origin": allowed ? origin : "https://elarcadelaalianza.org",
    "Access-Control-Allow-Methods": "GET, POST, PUT, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, X-File-Name, X-File-Type, X-Uploader-Name, Range",
    "Access-Control-Expose-Headers": "Content-Length, Content-Range, Accept-Ranges",
    "Vary": "Origin",
  };
}

function randomId(len = 21) {
  const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789_-";
  const bytes = new Uint8Array(len);
  crypto.getRandomValues(bytes);
  let out = "";
  for (const b of bytes) out += chars[b % chars.length];
  return out;
}

function sanitizeName(raw, fallback = "foto.jpg") {
  const cleaned = String(raw || "")
    .replace(/[\\/\u0000-\u001f\u007f]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 180);
  if (!cleaned || cleaned === "." || cleaned === "..") return fallback;
  return cleaned;
}

function cleanText(raw, maxLen = 400) {
  return String(raw || "").replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, " ").trim().slice(0, maxLen);
}

function csvCell(value) {
  let s = String(value ?? "");
  if (/^[=+\-@]/.test(s)) s = "'" + s;
  if (/[",\r\n]/.test(s)) s = '"' + s.replace(/"/g, '""') + '"';
  return s;
}

function resolveSafeMime(rawMime, fileName) {
  const mime = String(rawMime || "").toLowerCase().split(";")[0].trim();
  if (mime === "image/svg+xml") return null;
  if (mime.startsWith("image/") || mime.startsWith("video/")) return mime;
  const ext = String(fileName || "").toLowerCase().split(".").pop() || "";
  if (EXT_TO_MIME[ext]) return EXT_TO_MIME[ext];
  return null;
}

function buildFinalName(fileName, uploaderRaw) {
  const baseName = sanitizeName(fileName, "recuerdo.jpg");
  const uploaderPrefix = uploaderRaw ? sanitizeName(uploaderRaw, "").slice(0, 40) : "";
  return uploaderPrefix ? `${uploaderPrefix} - ${baseName}`.slice(0, 220) : baseName;
}

function json(data, status, headers = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", ...headers },
  });
}

async function insertDriveItem(env, { itemId, finalName, r2Key, size, contentType }) {
  const now = Math.floor(Date.now() / 1000);
  await env.DB.prepare(
    `INSERT INTO drive_items (id, owner_id, parent_id, kind, name, r2_key, size, content_type, link_token, trashed_at, created_at, updated_at, upload_id, upload_part_size, upload_fingerprint)
     VALUES (?, ?, ?, 'file', ?, ?, ?, ?, NULL, NULL, ?, ?, NULL, NULL, NULL)`
  )
    .bind(itemId, env.OWNER_ID, env.FOLDER_ID, finalName, r2Key, size, contentType, now, now)
    .run();
}

async function syncRegistrosCsvToDrive(env) {
  const res = await env.REGISTROS_DB.prepare(
    `SELECT created_at, full_name, phone, email, city, participation_types, participation_other,
            company_name, company_role, company_supports, company_support_other,
            volunteer_areas, volunteer_area_other, participate_again, contact_preference,
            comments, data_consent, photo_consent, source
     FROM registros ORDER BY created_at DESC`
  ).all();

  const header = [
    "Fecha (UTC)",
    "Nombre completo",
    "Celular / WhatsApp",
    "Correo electrónico",
    "Ciudad",
    "¿Cómo participó?",
    "Otro (participación)",
    "Empresa",
    "Cargo",
    "Tipo de apoyo (empresa)",
    "Otro (tipo de apoyo)",
    "Área / tipo de apoyo (voluntario)",
    "Otro (área voluntario)",
    "¿Participaría de nuevo?",
    "Contacto preferido",
    "Comentarios o sugerencias",
    "Autoriza datos (Ley 1581)",
    "Autoriza uso de fotos",
    "Origen",
  ];

  const rows = (res.results || []).map((r) => [
    r.created_at,
    r.full_name,
    r.phone,
    r.email,
    r.city,
    r.participation_types,
    r.participation_other,
    r.company_name,
    r.company_role,
    r.company_supports,
    r.company_support_other,
    r.volunteer_areas,
    r.volunteer_area_other,
    r.participate_again,
    r.contact_preference,
    r.comments,
    r.data_consent ? "Sí" : "No",
    r.photo_consent ? "Sí" : "No",
    r.source,
  ]);

  const csvContent =
    "\uFEFF" +
    [header, ...rows].map((line) => line.map(csvCell).join(",")).join("\r\n") +
    "\r\n";

  const bytes = new TextEncoder().encode(csvContent);
  const ownerId = env.OWNER_ID;
  const regFolderId = env.REGISTROS_FOLDER_ID;
  const r2Key = `drive/${ownerId}/${CSV_ITEM_ID}`;
  const now = Math.floor(Date.now() / 1000);

  await env.BUCKET.put(r2Key, bytes, {
    httpMetadata: { contentType: "text/csv; charset=utf-8" },
  });

  await env.DB.prepare(
    `INSERT INTO drive_items (id, owner_id, parent_id, kind, name, r2_key, size, content_type, link_token, trashed_at, created_at, updated_at, upload_id, upload_part_size, upload_fingerprint)
     VALUES (?, ?, ?, 'file', ?, ?, ?, 'text/csv', NULL, NULL, ?, ?, NULL, NULL, NULL)
     ON CONFLICT(id) DO UPDATE SET
       size = excluded.size,
       updated_at = excluded.updated_at,
       trashed_at = NULL`
  )
    .bind(CSV_ITEM_ID, ownerId, regFolderId, CSV_FILENAME, r2Key, bytes.byteLength, now, now)
    .run();
}

const UPLOAD_HTML = `<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>¡Comparte tus fotos! · Cena bajo las estrellas</title>
  <style>
    * { box-sizing: border-box; }
    body {
      margin: 0;
      min-height: 100dvh;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      background: #0D162B;
      background-image:
        radial-gradient(circle at 85% 15%, rgba(242,181,68,0.16), transparent 40%),
        radial-gradient(circle at 15% 85%, rgba(242,181,68,0.08), transparent 40%),
        radial-gradient(1.2px 1.2px at 18% 22%, rgba(242,181,68,0.75) 50%, transparent 100%),
        radial-gradient(1px 1px at 78% 18%, rgba(251,246,236,0.5) 50%, transparent 100%),
        radial-gradient(1.4px 1.4px at 54% 12%, rgba(242,181,68,0.65) 50%, transparent 100%);
      color: #FBF6EC;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 20px;
      -webkit-font-smoothing: antialiased;
    }
    .card {
      width: 100%;
      max-width: 580px;
      background: #14213D;
      border: 1px solid rgba(242,181,68,0.32);
      border-radius: 24px;
      padding: 28px 24px;
      box-shadow: 0 28px 70px rgba(0,0,0,0.45);
    }
    .eyebrow { font-size: 11px; font-weight: 800; letter-spacing: 0.18em; text-transform: uppercase; color: #F2B544; margin: 0 0 8px; }
    h1 { font-size: 26px; line-height: 1.18; margin: 0 0 8px; color: #FBF6EC; }
    .sub { font-size: 14px; line-height: 1.55; color: #C9D0DE; margin: 0 0 20px; }
    label.field-label { display: block; font-size: 12px; font-weight: 600; color: #EAE2D2; margin-bottom: 6px; }
    input[type="text"] {
      width: 100%; background: rgba(14,24,48,0.85); border: 1px solid rgba(251,246,236,0.16);
      border-radius: 12px; padding: 11px 14px; color: #FBF6EC; font-size: 14px; margin-bottom: 16px; outline: none;
    }
    input[type="text"]:focus { border-color: #F2B544; }
    .dropzone {
      border: 2px dashed rgba(242,181,68,0.45); background: rgba(14,24,48,0.65);
      border-radius: 18px; padding: 28px 18px; text-align: center; cursor: pointer; transition: border-color 0.2s, background 0.2s;
    }
    .dropzone.drag { border-color: #F2B544; background: rgba(242,181,68,0.12); }
    .dropzone strong { display: block; font-size: 15px; color: #FBF6EC; margin-bottom: 6px; }
    .dropzone span { font-size: 12.5px; color: #9BA7BF; }
    .btn {
      display: inline-flex; align-items: center; justify-content: center; gap: 8px; margin-top: 14px;
      background: #F2B544; color: #14213D; border: 0; border-radius: 12px; padding: 11px 20px;
      font-size: 13px; font-weight: 800; text-transform: uppercase; letter-spacing: 0.08em; cursor: pointer;
    }
    .btn:hover { background: #FFC75E; }
    .list { margin-top: 18px; display: flex; flex-direction: column; gap: 8px; }
    .item {
      background: rgba(14,24,48,0.75); border: 1px solid rgba(251,246,236,0.12); border-radius: 12px;
      padding: 10px 12px; font-size: 12.5px; display: flex; align-items: center; justify-content: space-between; gap: 10px;
    }
    .item-name { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: #FBF6EC; }
    .status { font-weight: 700; flex-shrink: 0; }
    .ok { color: #6EE7B7; } .err { color: #FCA5A5; } .wait { color: #F2B544; }
    .foot { margin-top: 20px; padding-top: 14px; border-top: 1px solid rgba(251,246,236,0.1); font-size: 11.5px; color: #8E98AE; text-align: center; }
  </style>
</head>
<body>
  <main class="card">
    <p class="eyebrow">✦ Cena bajo las estrellas · Drive oficial</p>
    <h1>¡Comparte tus fotos y videos! 📸</h1>
    <p class="sub">
      Sube aquí tus recuerdos del evento sin necesidad de iniciar sesión. Soporta fotos y videos grandes (hasta 1 GB por archivo).
    </p>
    <label class="field-label" for="uploaderName">Tu nombre (opcional, para identificar tus fotos)</label>
    <input id="uploaderName" type="text" placeholder="Ej. Camila Restrepo" maxlength="60" />
    <div id="dropzone" class="dropzone">
      <strong>Toca aquí o arrastra tus fotos y videos</strong>
      <span>JPG, PNG, HEIC, WEBP, MP4 o MOV · Puedes subir varios archivos a la vez</span>
      <div><button type="button" class="btn" id="pickBtn">Seleccionar fotos / videos</button></div>
      <input id="fileInput" type="file" accept="image/*,video/*" multiple hidden />
    </div>
    <div id="list" class="list"></div>
    <div id="galleryBar" style="margin-top:16px; display:flex; flex-wrap:wrap; align-items:center; justify-content:space-between; gap:10px; padding:12px 14px; border-radius:14px; background:rgba(242,181,68,0.08); border:1px solid rgba(242,181,68,0.28);">
      <span id="galleryHint" style="font-size:12.5px; color:#EAE2D2;">¿Quieres ver las fotos subidas?</span>
      <a href="https://powermail.energysoftmedia.com/d/hW9RQvf79scC5ujuanbNGhBATUFvM5fj" target="_blank" rel="noopener noreferrer" style="display:inline-flex; align-items:center; gap:6px; padding:9px 14px; border-radius:10px; background:rgba(242,181,68,0.18); border:1px solid rgba(242,181,68,0.55); color:#F2B544; font-size:12.5px; font-weight:800; text-decoration:none;">
        Ver carpeta pública de fotos ↗
      </a>
    </div>
    <div class="foot">Un programa social de <strong>Pazionart</strong> y <strong>Fundación El Arca de la Alianza</strong> · Alojado en Powermail Drive</div>
  </main>
  <script>
    const CHUNK_SIZE = 8 * 1024 * 1024; // 8 MB chunks for large videos
    const dropzone = document.getElementById("dropzone");
    const fileInput = document.getElementById("fileInput");
    const pickBtn = document.getElementById("pickBtn");
    const list = document.getElementById("list");
    const nameInput = document.getElementById("uploaderName");

    pickBtn.addEventListener("click", (e) => { e.stopPropagation(); fileInput.click(); });
    dropzone.addEventListener("click", () => fileInput.click());
    dropzone.addEventListener("dragover", (e) => { e.preventDefault(); dropzone.classList.add("drag"); });
    dropzone.addEventListener("dragleave", () => dropzone.classList.remove("drag"));
    dropzone.addEventListener("drop", (e) => {
      e.preventDefault(); dropzone.classList.remove("drag");
      if (e.dataTransfer?.files?.length) uploadFiles(e.dataTransfer.files);
    });
    fileInput.addEventListener("change", () => {
      if (fileInput.files?.length) uploadFiles(fileInput.files);
      fileInput.value = "";
    });

    async function uploadSingleFile(file, uploaderName, onProgress) {
      if (file.size <= 15 * 1024 * 1024) {
        onProgress("Subiendo...");
        const res = await fetch("/api/upload-raw", {
          method: "PUT",
          headers: {
            "Content-Type": file.type || "application/octet-stream",
            "X-File-Name": encodeURIComponent(file.name),
            "X-File-Type": file.type || "",
            "X-Uploader-Name": encodeURIComponent(uploaderName || ""),
          },
          body: file,
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok || !data.ok) throw new Error(data.error || "Error HTTP " + res.status);
        return data;
      }

      // Large file: R2 multipart chunked upload (8 MB per part)
      onProgress("Preparando...");
      const startRes = await fetch("/api/multipart/start", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fileName: file.name,
          fileType: file.type || "",
          fileSize: file.size,
          uploaderName: uploaderName || "",
        }),
      });
      const startData = await startRes.json().catch(() => ({}));
      if (!startRes.ok || !startData.ok) throw new Error(startData.error || "Error al iniciar subida");

      const { uploadId, itemId, finalName, contentType } = startData;
      const totalParts = Math.ceil(file.size / CHUNK_SIZE);
      const parts = [];

      for (let partNumber = 1; partNumber <= totalParts; partNumber++) {
        const start = (partNumber - 1) * CHUNK_SIZE;
        const end = Math.min(start + CHUNK_SIZE, file.size);
        const chunk = file.slice(start, end);
        const pct = Math.round(((partNumber - 1) / totalParts) * 100);
        onProgress("Subiendo " + pct + "%...");

        const partRes = await fetch(
          "/api/multipart/part?uploadId=" + encodeURIComponent(uploadId) +
          "&itemId=" + encodeURIComponent(itemId) +
          "&partNumber=" + partNumber,
          { method: "PUT", body: chunk }
        );
        const partData = await partRes.json().catch(() => ({}));
        if (!partRes.ok || !partData.ok) throw new Error(partData.error || "Error en parte " + partNumber);
        parts.push({ partNumber, etag: partData.etag });
      }

      onProgress("Finalizando...");
      const completeRes = await fetch("/api/multipart/complete", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ uploadId, itemId, finalName, contentType, size: file.size, parts }),
      });
      const completeData = await completeRes.json().catch(() => ({}));
      if (!completeRes.ok || !completeData.ok) throw new Error(completeData.error || "Error al completar subida");
      return completeData;
    }

    async function uploadFiles(files) {
      for (const file of Array.from(files)) {
        const row = document.createElement("div"); row.className = "item";
        const nameEl = document.createElement("span"); nameEl.className = "item-name"; nameEl.textContent = file.name;
        const statusEl = document.createElement("span"); statusEl.className = "status wait"; statusEl.textContent = "Subiendo...";
        row.append(nameEl, statusEl); list.prepend(row);
        try {
          await uploadSingleFile(file, nameInput.value.trim(), (label) => { statusEl.textContent = label; });
          statusEl.className = "status ok"; statusEl.textContent = "✓ Guardado"; const gh = document.getElementById("galleryHint"); if (gh) gh.textContent = "✓ ¡Listo! Ya puedes ver tu foto en la carpeta pública:";
        } catch (err) {
          statusEl.className = "status err"; statusEl.textContent = err.message || "Error al subir";
        }
      }
    }
  </script>
</body>
</html>`;

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const cors = corsHeaders(request);

    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: cors });
    }

    if (request.method === "GET" && (url.pathname === "/" || url.pathname === "")) {
      return new Response(UPLOAD_HTML, {
        status: 200,
        headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" },
      });
    }

    if (request.method === "GET" && url.pathname === "/health") {
      return json({ ok: true, folderId: env.FOLDER_ID, registrosFolderId: env.REGISTROS_FOLDER_ID }, 200, cors);
    }

    // 1. Streaming raw upload (ideal for photos / files <= 15 MB — zero multipart RAM overhead)
    if (request.method === "PUT" && url.pathname === "/api/upload-raw") {
      try {
        const rawFileName = decodeURIComponent(request.headers.get("X-File-Name") || "recuerdo.jpg");
        const rawFileType = request.headers.get("X-File-Type") || request.headers.get("Content-Type") || "";
        const rawUploader = decodeURIComponent(request.headers.get("X-Uploader-Name") || "");

        const safeMime = resolveSafeMime(rawFileType, rawFileName);
        if (!safeMime) {
          return json({ ok: false, error: "Formato no permitido. Sube solo fotos o videos." }, 415, cors);
        }

        const finalName = buildFinalName(rawFileName, rawUploader);
        const itemId = "drv_" + randomId(21);
        const r2Key = `drive/${env.OWNER_ID}/${itemId}`;

        const obj = await env.BUCKET.put(r2Key, request.body, {
          httpMetadata: { contentType: safeMime },
        });
        const size = obj?.size ?? Number(request.headers.get("Content-Length") || 0);
        if (size === 0) {
          await env.BUCKET.delete(r2Key);
          return json({ ok: false, error: "El archivo está vacío." }, 400, cors);
        }

        try {
          await insertDriveItem(env, { itemId, finalName, r2Key, size, contentType: safeMime });
        } catch (dbErr) {
          await env.BUCKET.delete(r2Key);
          throw dbErr;
        }

        console.log(JSON.stringify({ event: "cena_photo_uploaded_raw", itemId, size, contentType: safeMime }));
        return json({ ok: true, id: itemId, name: finalName, size, contentType: safeMime }, 201, cors);
      } catch (err) {
        console.error(JSON.stringify({ event: "cena_upload_raw_error", message: String(err) }));
        return json({ ok: false, error: "No se pudo guardar el archivo. Intenta nuevamente." }, 500, cors);
      }
    }

    // 2. Chunked R2 Multipart Upload (supports HD/4K videos up to 1 GB with almost 0 RAM)
    if (request.method === "POST" && url.pathname === "/api/multipart/start") {
      try {
        const body = await request.json().catch(() => null);
        if (!body) return json({ ok: false, error: "Datos inválidos." }, 400, cors);
        const fileName = String(body.fileName || "video.mp4");
        const fileType = String(body.fileType || "");
        const fileSize = Number(body.fileSize || 0);
        const uploaderName = String(body.uploaderName || "");

        if (fileSize <= 0) return json({ ok: false, error: "El archivo está vacío." }, 400, cors);
        if (fileSize > MAX_TOTAL_BYTES) return json({ ok: false, error: "El archivo supera el límite de 1 GB." }, 413, cors);

        const safeMime = resolveSafeMime(fileType, fileName);
        if (!safeMime) return json({ ok: false, error: "Formato no permitido. Sube solo fotos o videos." }, 415, cors);

        const finalName = buildFinalName(fileName, uploaderName);
        const itemId = "drv_" + randomId(21);
        const r2Key = `drive/${env.OWNER_ID}/${itemId}`;

        const mpu = await env.BUCKET.createMultipartUpload(r2Key, {
          httpMetadata: { contentType: safeMime },
        });

        return json({ ok: true, uploadId: mpu.uploadId, itemId, finalName, contentType: safeMime }, 200, cors);
      } catch (err) {
        console.error(JSON.stringify({ event: "cena_mpu_start_error", message: String(err) }));
        return json({ ok: false, error: "No se pudo iniciar la subida." }, 500, cors);
      }
    }

    if (request.method === "PUT" && url.pathname === "/api/multipart/part") {
      try {
        const uploadId = url.searchParams.get("uploadId") || "";
        const itemId = url.searchParams.get("itemId") || "";
        const partNumber = Number(url.searchParams.get("partNumber") || 0);
        if (!uploadId || !/^drv_[A-Za-z0-9_-]{10,40}$/.test(itemId) || !Number.isInteger(partNumber) || partNumber < 1 || partNumber > 10000) {
          return json({ ok: false, error: "Parámetros de parte inválidos." }, 400, cors);
        }

        const r2Key = `drive/${env.OWNER_ID}/${itemId}`;
        const mpu = env.BUCKET.resumeMultipartUpload(r2Key, uploadId);
        const uploadedPart = await mpu.uploadPart(partNumber, request.body);
        return json({ ok: true, partNumber: uploadedPart.partNumber, etag: uploadedPart.etag }, 200, cors);
      } catch (err) {
        console.error(JSON.stringify({ event: "cena_mpu_part_error", message: String(err) }));
        return json({ ok: false, error: "Error subiendo fragmento del archivo." }, 500, cors);
      }
    }

    if (request.method === "POST" && url.pathname === "/api/multipart/complete") {
      try {
        const body = await request.json().catch(() => null);
        if (!body) return json({ ok: false, error: "Datos inválidos." }, 400, cors);
        const { uploadId, itemId, finalName, contentType, size, parts } = body;
        if (!uploadId || !/^drv_[A-Za-z0-9_-]{10,40}$/.test(String(itemId || "")) || !Array.isArray(parts) || parts.length === 0) {
          return json({ ok: false, error: "Faltan datos para completar la subida." }, 400, cors);
        }

        const r2Key = `drive/${env.OWNER_ID}/${itemId}`;
        const mpu = env.BUCKET.resumeMultipartUpload(r2Key, uploadId);
        const obj = await mpu.complete(parts);
        const finalSize = obj?.size ?? Number(size || 0);

        try {
          await insertDriveItem(env, {
            itemId,
            finalName: sanitizeName(finalName, "video.mp4"),
            r2Key,
            size: finalSize,
            contentType: resolveSafeMime(contentType, finalName) || "application/octet-stream",
          });
        } catch (dbErr) {
          await env.BUCKET.delete(r2Key);
          throw dbErr;
        }

        console.log(JSON.stringify({ event: "cena_photo_uploaded_mpu", itemId, size: finalSize }));
        return json({ ok: true, id: itemId, name: finalName, size: finalSize }, 201, cors);
      } catch (err) {
        console.error(JSON.stringify({ event: "cena_mpu_complete_error", message: String(err) }));
        return json({ ok: false, error: "No se pudo finalizar el archivo." }, 500, cors);
      }
    }

    // 3. Legacy FormData upload (backwards compatibility for cached tabs)
    if (request.method === "POST" && url.pathname === "/api/upload") {
      try {
        const formData = await request.formData();
        const file = formData.get("file");
        const uploaderRaw = formData.get("uploaderName");

        if (!(file instanceof File)) return json({ ok: false, error: "No se recibió ningún archivo." }, 400, cors);
        if (file.size === 0) return json({ ok: false, error: "El archivo está vacío." }, 400, cors);
        if (file.size > MAX_SINGLE_BYTES) return json({ ok: false, error: "Archivo demasiado grande; recarga la página para subir videos largos." }, 413, cors);

        const safeMime = resolveSafeMime(file.type, file.name);
        if (!safeMime) return json({ ok: false, error: "Formato no permitido. Sube solo fotos o videos." }, 415, cors);

        const finalName = buildFinalName(file.name, typeof uploaderRaw === "string" ? uploaderRaw : "");
        const itemId = "drv_" + randomId(21);
        const r2Key = `drive/${env.OWNER_ID}/${itemId}`;

        await env.BUCKET.put(r2Key, file.stream(), { httpMetadata: { contentType: safeMime } });
        try {
          await insertDriveItem(env, { itemId, finalName, r2Key, size: file.size, contentType: safeMime });
        } catch (dbErr) {
          await env.BUCKET.delete(r2Key);
          throw dbErr;
        }

        console.log(JSON.stringify({ event: "cena_photo_uploaded", itemId, size: file.size, contentType: safeMime }));
        return json({ ok: true, id: itemId, name: finalName, size: file.size, contentType: safeMime }, 201, cors);
      } catch (err) {
        console.error(JSON.stringify({ event: "cena_photo_upload_error", message: String(err) }));
        return json({ ok: false, error: "No se pudo guardar el archivo. Recarga la página e intenta nuevamente." }, 500, cors);
      }
    }

    // 5. Galería pública (sin login): listado de fotos/videos de la carpeta de la Cena.
    //    No expone nombres de archivo (llevan el nombre de quien subió la foto).
    if (request.method === "GET" && url.pathname === "/api/fotos") {
      try {
        const res = await env.DB.prepare(
          `SELECT id, content_type, size, created_at FROM drive_items
           WHERE owner_id = ? AND parent_id = ? AND kind = 'file' AND trashed_at IS NULL
             AND (content_type LIKE 'image/%' OR content_type LIKE 'video/%')
           ORDER BY created_at DESC LIMIT 1000`
        )
          .bind(env.OWNER_ID, env.FOLDER_ID)
          .all();
        const items = (res.results || []).map((r) => ({
          id: r.id,
          type: String(r.content_type).startsWith("video/") ? "video" : "image",
          contentType: r.content_type,
          size: r.size,
          createdAt: new Date(Number(r.created_at) * 1000).toISOString(),
          url: `${url.origin}/api/fotos/${r.id}`,
        }));
        return json({ ok: true, items }, 200, { ...cors, "Cache-Control": "public, max-age=60" });
      } catch (err) {
        console.error(JSON.stringify({ event: "cena_fotos_list_error", message: String(err) }));
        return json({ ok: false, error: "No se pudo cargar la galería." }, 500, cors);
      }
    }

    // 6. Galería pública: entrega cada archivo para verlo en el navegador (inline),
    //    con soporte de Range para que los videos se puedan adelantar.
    const fotoMatch = url.pathname.match(/^\/api\/fotos\/(drv_[A-Za-z0-9_-]{10,40})$/);
    if ((request.method === "GET" || request.method === "HEAD") && fotoMatch) {
      try {
        const row = await env.DB.prepare(
          `SELECT r2_key, content_type FROM drive_items
           WHERE id = ? AND owner_id = ? AND parent_id = ? AND kind = 'file' AND trashed_at IS NULL
             AND (content_type LIKE 'image/%' OR content_type LIKE 'video/%')
           LIMIT 1`
        )
          .bind(fotoMatch[1], env.OWNER_ID, env.FOLDER_ID)
          .first();
        if (!row) return json({ ok: false, error: "No encontrado." }, 404, cors);

        const headers = new Headers({
          ...cors,
          "Content-Type": row.content_type,
          "Content-Disposition": "inline",
          "Accept-Ranges": "bytes",
          "Cache-Control": "public, max-age=86400",
          "X-Content-Type-Options": "nosniff",
        });

        if (request.method === "HEAD") {
          const head = await env.BUCKET.head(row.r2_key);
          if (!head) return json({ ok: false, error: "No encontrado." }, 404, cors);
          headers.set("Content-Length", String(head.size));
          headers.set("ETag", head.httpEtag);
          return new Response(null, { status: 200, headers });
        }

        const hasRange = request.headers.has("Range");
        const obj = await env.BUCKET.get(row.r2_key, hasRange ? { range: request.headers } : undefined);
        if (!obj) return json({ ok: false, error: "No encontrado." }, 404, cors);
        headers.set("ETag", obj.httpEtag);

        if (hasRange && obj.range) {
          const offset = obj.range.offset ?? (obj.range.suffix != null ? obj.size - obj.range.suffix : 0);
          const length = obj.range.length ?? (obj.range.suffix ?? obj.size - offset);
          headers.set("Content-Range", `bytes ${offset}-${offset + length - 1}/${obj.size}`);
          headers.set("Content-Length", String(length));
          return new Response(obj.body, { status: 206, headers });
        }

        headers.set("Content-Length", String(obj.size));
        return new Response(obj.body, { status: 200, headers });
      } catch (err) {
        console.error(JSON.stringify({ event: "cena_foto_get_error", message: String(err) }));
        return json({ ok: false, error: "No se pudo abrir el archivo." }, 500, cors);
      }
    }

    // 4. Participant registration -> Cloudflare D1 + private CSV in Powermail Drive
    if (request.method === "POST" && url.pathname === "/api/registro") {
      try {
        const body = await request.json().catch(() => null);
        if (!body || typeof body !== "object") return json({ ok: false, error: "Solicitud inválida." }, 400, cors);

        const fullName = cleanText(body.fullName, 160);
        const phone = cleanText(body.phone, 20).replace(/\D/g, "");
        const email = cleanText(body.email, 180);
        const city = cleanText(body.city, 120);
        const participationTypesArr = Array.isArray(body.participationTypes) ? body.participationTypes : [];
        const participationLabel = cleanText(body.participationLabel || participationTypesArr.join(", "), 240);
        const participationOther = cleanText(body.participationOther, 160);
        const companyName = cleanText(body.companyName, 160);
        const companyRole = cleanText(body.companyRole, 120);
        const companySupportsArr = Array.isArray(body.companySupports) ? body.companySupports : [];
        const companySupports = cleanText(companySupportsArr.join(", "), 240);
        const companySupportOther = cleanText(body.companySupportOther, 160);
        const volunteerAreasArr = Array.isArray(body.volunteerAreas) ? body.volunteerAreas : [];
        const volunteerAreas = cleanText(volunteerAreasArr.join(", "), 280);
        const volunteerAreaOther = cleanText(body.volunteerAreaOther, 160);
        const participateAgain = cleanText(body.participateAgain, 40);
        const contactPreference = cleanText(body.contactPreference, 40);
        const comments = cleanText(body.comments, 1200);
        const dataConsent = Boolean(body.dataConsent);
        const photoConsent = Boolean(body.photoConsent);
        const source = cleanText(body.source || "elarcadelaalianza.org", 80);

        if (!fullName) return json({ ok: false, error: "El nombre completo es obligatorio." }, 400, cors);
        if (!/^\d{7,15}$/.test(phone)) return json({ ok: false, error: "Número de celular / WhatsApp inválido." }, 400, cors);
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return json({ ok: false, error: "Correo electrónico inválido." }, 400, cors);
        if (!participationLabel) return json({ ok: false, error: "Selecciona cómo participaste." }, 400, cors);
        if (!participateAgain) return json({ ok: false, error: "Indica si te gustaría participar de nuevo." }, 400, cors);
        if (!dataConsent) return json({ ok: false, error: "Debes aceptar la autorización de datos (Ley 1581 de 2012)." }, 400, cors);

        const id = "reg_" + randomId(18);
        const createdAt = new Date().toISOString();

        await env.REGISTROS_DB.prepare(
          `INSERT INTO registros (
            id, created_at, full_name, phone, email, city,
            participation_types, participation_other,
            company_name, company_role, company_supports, company_support_other,
            volunteer_areas, volunteer_area_other,
            participate_again, contact_preference, comments,
            data_consent, photo_consent, source
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
        )
          .bind(
            id, createdAt, fullName, phone, email, city,
            participationLabel, participationOther,
            companyName, companyRole, companySupports, companySupportOther,
            volunteerAreas, volunteerAreaOther,
            participateAgain, contactPreference, comments,
            dataConsent ? 1 : 0, photoConsent ? 1 : 0, source
          )
          .run();

        await syncRegistrosCsvToDrive(env);

        console.log(JSON.stringify({ event: "cena_registro_saved", id, source }));
        return json({ ok: true, id, createdAt }, 201, cors);
      } catch (err) {
        console.error(JSON.stringify({ event: "cena_registro_error", message: String(err) }));
        return json({ ok: false, error: "No se pudo guardar el registro. Intenta de nuevo." }, 500, cors);
      }
    }

    if (request.method === "POST" && url.pathname === "/api/registro-hospedaje") {
      try {
        const body = await request.json().catch(() => null);
        if (!body || typeof body !== "object") {
          return json({ ok: false, error: "Datos inv\xE1lidos." }, 400, cors);
        }
        const full_name = cleanText(body.full_name, 120);
        const accept_rules = body.accept_rules === true || body.accept_rules === 1;
        const data_consent = body.data_consent === true || body.data_consent === 1;
        if (!full_name) {
          return json({ ok: false, error: "Escribe tu nombre completo." }, 400, cors);
        }
        if (!accept_rules || !data_consent) {
          return json(
            { ok: false, error: "Debes aceptar el reglamento y el c\xF3digo, y autorizar el tratamiento de tus datos." },
            400,
            cors
          );
        }
        const doc_type = cleanText(body.doc_type, 40);
        const doc_number = cleanText(body.doc_number, 40);
        const phone = cleanText(body.phone, 40);
        const email = cleanText(body.email, 160);
        const city = cleanText(body.city, 80);
        const chalet = cleanText(body.chalet, 60);
        const check_in = cleanText(body.check_in, 20);
        const check_out = cleanText(body.check_out, 20);
        let guests = Number.parseInt(body.guests, 10);
        if (!Number.isFinite(guests) || guests < 0 || guests > 99) guests = null;
        const source = cleanText(body.source, 60) || "pazionart.com/registro";
        if (!env.REGISTROS_DB) {
          return json({ ok: false, error: "La base de registros no est\xE1 conectada." }, 503, cors);
        }
        const id = randomId();
        const createdAt = new Date().toISOString();
        await env.REGISTROS_DB.prepare(
          `INSERT INTO registros_hospedaje
             (id, created_at, full_name, doc_type, doc_number, phone, email, city,
              chalet, check_in, check_out, guests, accept_rules, data_consent, source)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
        )
          .bind(
            id, createdAt, full_name, doc_type, doc_number, phone, email, city,
            chalet, check_in, check_out, guests, accept_rules ? 1 : 0, data_consent ? 1 : 0, source
          )
          .run();
        console.log(JSON.stringify({ event: "registro_hospedaje_saved", id, source }));
        return json({ ok: true, id, createdAt }, 201, cors);
      } catch (err) {
        console.error(JSON.stringify({ event: "registro_hospedaje_error", message: String(err) }));
        return json({ ok: false, error: "No se pudo guardar el registro. Intenta de nuevo." }, 500, cors);
      }
    }

    return json({ ok: false, error: "Not found" }, 404, cors);
  },
};