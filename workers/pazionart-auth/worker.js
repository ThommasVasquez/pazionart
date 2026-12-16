const ALLOWED_ORIGIN_PATTERNS = [
  /^https:\/\/(www\.)?pazionart\.com$/,
  /^https:\/\/([a-z0-9-]+\.)?pazionart\.pages\.dev$/,
  /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/,
];

const SESSION_TTL_SECONDS = 30 * 24 * 60 * 60;
const SUPERADMIN_EMAIL = "sandra@pazionart.com";
const EXCLUSIVE_AVATAR_EMAIL = "sergio@pazionart.com";
const MAX_UPLOAD_BYTES = 25 * 1024 * 1024;

const DEFAULT_CHANNELS = [
  { slug: "instagram", name: "Instagram", category: "social", url: "https://www.instagram.com/", handle: "@pazionart", sort: 1 },
  { slug: "facebook", name: "Facebook", category: "social", url: "https://business.facebook.com/", handle: "Meta Business", sort: 2 },
  { slug: "tiktok", name: "TikTok", category: "social", url: "https://www.tiktok.com/", handle: "@pazionart", sort: 3 },
  { slug: "airbnb", name: "Airbnb", category: "booking", url: "https://www.airbnb.com/hosting", handle: "Panel anfitrión", sort: 4 },
  { slug: "booking", name: "Booking", category: "booking", url: "https://admin.booking.com/", handle: "Extranet", sort: 5 },
];

function corsHeaders(request) {
  const origin = request.headers.get("Origin") || "";
  const allowed = ALLOWED_ORIGIN_PATTERNS.some((re) => re.test(origin));
  return {
    "Access-Control-Allow-Origin": allowed ? origin : "https://pazionart.com",
    "Access-Control-Allow-Methods": "GET, POST, PATCH, DELETE, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, Authorization",
    "Access-Control-Expose-Headers": "Content-Disposition, Content-Type",
    "Vary": "Origin",
  };
}

function json(data, status, headers = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      ...headers,
    },
  });
}

function toHex(u8) {
  return Array.from(u8).map((b) => b.toString(16).padStart(2, "0")).join("");
}

function fromHex(hex) {
  const out = new Uint8Array(hex.length / 2);
  for (let i = 0; i < out.length; i++) out[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  return out;
}

function makeId(prefix) {
  const bytes = new Uint8Array(8);
  crypto.getRandomValues(bytes);
  return prefix + "_" + toHex(bytes);
}

function safeJsonParse(raw, fallback) {
  try {
    const parsed = JSON.parse(String(raw || ""));
    return parsed ?? fallback;
  } catch {
    return fallback;
  }
}

function constantTimeEqual(a, b) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a[i] ^ b[i];
  return diff === 0;
}

async function sha256Hex(text) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return toHex(new Uint8Array(buf));
}

async function hashPassword(password) {
  const salt = new Uint8Array(16);
  crypto.getRandomValues(salt);
  const keyMat = await crypto.subtle.importKey("raw", new TextEncoder().encode(password), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", salt, iterations: 100000, hash: "SHA-256" }, keyMat, 256);
  return "pbkdf2_sha256$100000$" + toHex(salt) + "$" + toHex(new Uint8Array(bits));
}

async function verifyPassword(password, storedHash) {
  const parts = String(storedHash || "").split("$");
  if (parts.length !== 4 || parts[0] !== "pbkdf2_sha256") return false;
  const iterations = Number(parts[1]);
  if (!Number.isFinite(iterations) || iterations < 10000 || iterations > 500000) return false;
  const salt = fromHex(parts[2]);
  const expected = fromHex(parts[3]);
  const keyMat = await crypto.subtle.importKey("raw", new TextEncoder().encode(password), "PBKDF2", false, ["deriveBits"]);
  const derived = new Uint8Array(
    await crypto.subtle.deriveBits({ name: "PBKDF2", salt, iterations, hash: "SHA-256" }, keyMat, expected.length * 8)
  );
  return constantTimeEqual(derived, expected);
}

function extractBearer(request) {
  const auth = request.headers.get("Authorization") || "";
  if (!auth.startsWith("Bearer ")) return null;
  return auth.slice(7).trim() || null;
}

function formatUser(row, fallbackLastLoginIso = null) {
  const email = String(row.email || "").toLowerCase();
  const isSandra = email === SUPERADMIN_EMAIL && row.role === "superadmin";
  const isAdminOrSuper = isSandra || row.role === "admin";
  return {
    id: row.id,
    email,
    name: row.name,
    role: row.role,
    disabled: Boolean(row.disabled),
    avatarUrl: email === EXCLUSIVE_AVATAR_EMAIL ? (row.avatar_url || null) : null,
    canChangeOwnPassword: email !== SUPERADMIN_EMAIL,
    canManageUsers: isSandra,
    canManagePlatforms: isSandra,
    canManageOperations: isAdminOrSuper,
    canManageReservations: isAdminOrSuper,
    canManageLibrary: isAdminOrSuper,
    canViewFullAudit: isSandra,
    canViewTeamAudit: isAdminOrSuper,
    lastLoginAt: row.last_login_at || fallbackLastLoginIso || null,
    previousLoginAt: row.previous_login_at || null,
  };
}

async function authenticate(request, env) {
  const token = extractBearer(request);
  if (!token) return null;
  const tokenHash = await sha256Hex(token);
  const now = Math.floor(Date.now() / 1000);
  const row = await env.DB.prepare(
    "SELECT u.id, u.email, u.name, u.role, u.avatar_url, u.disabled, u.password_hash, u.last_login_at, u.previous_login_at, s.expires_at, s.created_at AS session_created_at FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token_hash = ? AND u.disabled = 0 LIMIT 1"
  )
    .bind(tokenHash)
    .first();

  if (!row || row.expires_at < now) {
    if (row) await env.DB.prepare("DELETE FROM sessions WHERE token_hash = ?").bind(tokenHash).run();
    return null;
  }

  const fallbackIso = row.session_created_at ? new Date(row.session_created_at * 1000).toISOString() : null;
  return {
    ...formatUser(row, fallbackIso),
    _passwordHash: row.password_hash,
    _tokenHash: tokenHash,
  };
}

function publicUser(authUser) {
  const { _passwordHash, _tokenHash, ...rest } = authUser;
  return rest;
}

async function logAudit(env, actor, { action, category, targetLabel = "", details = "" }) {
  try {
    await env.DB.prepare(
      "INSERT INTO audit_logs (id, actor_id, actor_name, actor_email, action, category, target_label, details, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)"
    )
      .bind(
        makeId("aud"),
        actor?.id || null,
        String(actor?.name || "Sistema"),
        String(actor?.email || "sistema@pazionart.com"),
        action,
        category,
        String(targetLabel || "").slice(0, 180),
        String(details || "").slice(0, 400),
        new Date().toISOString()
      )
      .run();
  } catch (err) {
    console.error(JSON.stringify({ event: "audit_log_write_failed", message: String(err) }));
  }
}

async function getUserChannels(env, userId) {
  const res = await env.DB.prepare(
    "SELECT id, slug, name, category, url, handle, status, last_accessed_at FROM user_channels WHERE user_id = ? ORDER BY sort_order ASC"
  )
    .bind(userId)
    .all();

  return (res.results || []).map((c) => ({
    id: c.id,
    slug: c.slug,
    name: c.name,
    category: c.category,
    url: c.url,
    handle: c.handle || "",
    status: c.status || "unassigned",
    lastAccessedAt: c.last_accessed_at || null,
  }));
}

async function seedDefaultChannels(env, userId) {
  for (const ch of DEFAULT_CHANNELS) {
    await env.DB.prepare(
      "INSERT OR IGNORE INTO user_channels (id, user_id, slug, name, category, url, handle, status, sort_order) VALUES (?, ?, ?, ?, ?, ?, ?, 'unassigned', ?)"
    )
      .bind(makeId("ch"), userId, ch.slug, ch.name, ch.category, ch.url, ch.handle, ch.sort)
      .run();
  }
}

async function listAllUsersForAdmin(env) {
  const res = await env.DB.prepare(
    "SELECT id, email, name, role, avatar_url, disabled, last_login_at, previous_login_at, created_at FROM users ORDER BY CASE WHEN email = ? THEN 0 ELSE 1 END, created_at ASC"
  )
    .bind(SUPERADMIN_EMAIL)
    .all();

  return (res.results || []).map((u) => formatUser(u));
}

async function listTeamDirectory(env) {
  const res = await env.DB.prepare(
    "SELECT id, email, name, role, avatar_url, disabled FROM users WHERE disabled = 0 ORDER BY CASE WHEN email = ? THEN 0 ELSE 1 END, created_at ASC"
  )
    .bind(SUPERADMIN_EMAIL)
    .all();

  return (res.results || []).map((u) => ({
    id: u.id,
    email: String(u.email || "").toLowerCase(),
    name: u.name,
    role: u.role,
    avatarUrl: String(u.email || "").toLowerCase() === EXCLUSIVE_AVATAR_EMAIL ? (u.avatar_url || null) : null,
  }));
}

async function listAdminChannelMatrix(env) {
  const users = await listAllUsersForAdmin(env);
  const res = await env.DB.prepare(
    "SELECT id, user_id, slug, name, category, url, handle, status, last_accessed_at, sort_order FROM user_channels ORDER BY sort_order ASC"
  ).all();

  const byUser = new Map();
  for (const c of res.results || []) {
    if (!byUser.has(c.user_id)) byUser.set(c.user_id, []);
    byUser.get(c.user_id).push({
      id: c.id,
      slug: c.slug,
      name: c.name,
      category: c.category,
      url: c.url,
      handle: c.handle || "",
      status: c.status || "unassigned",
      lastAccessedAt: c.last_accessed_at || null,
    });
  }

  return users.map((u) => ({
    user: u,
    channels: byUser.get(u.id) || [],
  }));
}

function sanitizeFileName(name) {
  const clean = String(name || "archivo")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zA-Z0-9._-]+/g, "_")
    .replace(/^_+|_+$/g, "");
  return clean.slice(0, 120) || "archivo";
}

function isSafeHttpUrl(value) {
  try {
    const parsed = new URL(String(value || "").trim());
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

function normalizeOptionalIso(value) {
  const raw = String(value || "").trim();
  if (!raw) return null;
  const d = new Date(raw);
  if (Number.isNaN(d.getTime())) return null;
  return d.toISOString();
}

async function enrichAnnouncements(env, rows, authUser, includeScheduledAndExpired = false) {
  const nowMs = Date.now();
  const [team, votesRes, readsRes] = await Promise.all([
    listTeamDirectory(env),
    env.DB.prepare("SELECT announcement_id, option_id, user_id, user_name, voted_at FROM announcement_poll_votes").all(),
    env.DB.prepare("SELECT announcement_id, user_id, user_name, read_at FROM announcement_reads ORDER BY read_at ASC").all(),
  ]);

  const teamById = new Map(team.map((m) => [m.id, m]));
  const votesByAnn = new Map();
  for (const v of votesRes.results || []) {
    if (!votesByAnn.has(v.announcement_id)) votesByAnn.set(v.announcement_id, []);
    votesByAnn.get(v.announcement_id).push(v);
  }

  const readsByAnn = new Map();
  for (const r of readsRes.results || []) {
    if (!readsByAnn.has(r.announcement_id)) readsByAnn.set(r.announcement_id, []);
    readsByAnn.get(r.announcement_id).push(r);
  }

  const enriched = [];
  for (const row of rows || []) {
    const publishMs = row.publish_at ? Date.parse(row.publish_at) : null;
    const expiresMs = row.expires_at ? Date.parse(row.expires_at) : null;
    const isScheduled = Boolean(publishMs && !Number.isNaN(publishMs) && publishMs > nowMs);
    const isExpired = Boolean(expiresMs && !Number.isNaN(expiresMs) && expiresMs < nowMs);

    if (!includeScheduledAndExpired && (isScheduled || isExpired)) {
      continue;
    }

    const rawLinks = safeJsonParse(row.links_json, []);
    const links = Array.isArray(rawLinks)
      ? rawLinks.filter((l) => l && isSafeHttpUrl(l.url)).map((l) => ({ label: String(l.label || l.url).slice(0, 80), url: String(l.url) }))
      : [];

    const rawMentions = safeJsonParse(row.mentions_json, []);
    const mentionIds = Array.isArray(rawMentions) ? rawMentions.map((x) => String(x)) : [];
    const mentions = mentionIds.map((id) => {
      if (id === "all") return { id: "all", name: "Todos" };
      const m = teamById.get(id);
      return { id, name: m ? m.name : "Equipo" };
    });
    const mentionsMe = mentionIds.includes("all") || mentionIds.includes(authUser.id);

    const media = row.media_r2_key
      ? {
          name: row.media_name || "adjunto",
          mime: row.media_mime || "application/octet-stream",
          size: Number(row.media_size || 0),
        }
      : null;

    const pollQuestion = String(row.poll_question || "").trim();
    const rawOptions = safeJsonParse(row.poll_options_json, []);
    let poll = null;
    if (pollQuestion && Array.isArray(rawOptions) && rawOptions.length >= 2) {
      const annVotes = votesByAnn.get(row.id) || [];
      const uniqueVoters = new Set(annVotes.map((v) => v.user_id));
      const totalVotes = annVotes.length;
      const options = rawOptions.map((opt) => {
        const optVotes = annVotes.filter((v) => v.option_id === opt.id);
        const denom = row.poll_multi ? Math.max(uniqueVoters.size, 1) : Math.max(totalVotes, 1);
        const percent = optVotes.length > 0 ? Math.round((optVotes.length / denom) * 100) : 0;
        return {
          id: String(opt.id),
          text: String(opt.text || ""),
          count: optVotes.length,
          percent,
          voters: optVotes.map((v) => v.user_name),
          votedByMe: optVotes.some((v) => v.user_id === authUser.id),
        };
      });
      poll = {
        question: pollQuestion,
        allowMultiple: Boolean(row.poll_multi),
        totalVoters: uniqueVoters.size,
        options,
      };
    }

    const annReads = readsByAnn.get(row.id) || [];
    const authorMember = teamById.get(row.author_id);

    enriched.push({
      id: row.id,
      title: row.title,
      body: row.body,
      priority: row.priority || "normal",
      pinned: Number(row.pinned || 0),
      author_id: row.author_id,
      author_name: row.author_name,
      author_avatar_url: authorMember?.avatarUrl || null,
      created_at: row.created_at,
      updated_at: row.updated_at || null,
      links,
      mentions,
      mentionsMe,
      media,
      deadlineAt: row.deadline_at || null,
      publishAt: row.publish_at || null,
      expiresAt: row.expires_at || null,
      isScheduled,
      isExpired,
      poll,
      reads: {
        count: annReads.length,
        teamTotal: team.length,
        acknowledgedByMe: annReads.some((r) => r.user_id === authUser.id),
        readers: annReads.map((r) => ({
          userId: r.user_id,
          userName: r.user_name,
          readAt: r.read_at,
        })),
      },
    });
  }

  return { announcements: enriched, teamCount: team.length };
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const cors = corsHeaders(request);

    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: cors });
    }

    if (request.method === "GET" && url.pathname === "/health") {
      return json({ ok: true, version: "intranet-v2-announcements" }, 200, cors);
    }

    if (request.method === "POST" && url.pathname === "/api/login") {
      try {
        const body = await request.json().catch(() => null);
        const email = String(body?.email || "").trim().toLowerCase();
        const password = String(body?.password || "");

        if (!email || !password) return json({ ok: false, error: "Ingresa tu correo y contraseña." }, 400, cors);

        const user = await env.DB.prepare(
          "SELECT id, email, name, role, avatar_url, password_hash, disabled, last_login_at FROM users WHERE email = ? LIMIT 1"
        )
          .bind(email)
          .first();

        if (!user) return json({ ok: false, error: "Correo o contraseña incorrectos." }, 401, cors);
        if (user.disabled) return json({ ok: false, error: "Esta cuenta está desactivada. Comunícate con administración." }, 403, cors);

        const valid = await verifyPassword(password, user.password_hash);
        if (!valid) return json({ ok: false, error: "Correo o contraseña incorrectos." }, 401, cors);

        const rawTokenBytes = new Uint8Array(32);
        crypto.getRandomValues(rawTokenBytes);
        const token = toHex(rawTokenBytes);
        const tokenHash = await sha256Hex(token);
        const nowSec = Math.floor(Date.now() / 1000);
        const nowIso = new Date().toISOString();
        const expiresAt = nowSec + SESSION_TTL_SECONDS;
        const previousLoginAt = user.last_login_at || null;

        await env.DB.prepare("INSERT INTO sessions (token_hash, user_id, expires_at, created_at) VALUES (?, ?, ?, ?)")
          .bind(tokenHash, user.id, expiresAt, nowSec)
          .run();

        await env.DB.prepare("UPDATE users SET previous_login_at = ?, last_login_at = ? WHERE id = ?")
          .bind(previousLoginAt, nowIso, user.id)
          .run();

        const channels = await getUserChannels(env, user.id);
        const formatted = formatUser({ ...user, last_login_at: nowIso, previous_login_at: previousLoginAt });

        await logAudit(env, formatted, {
          action: "login",
          category: "auth",
          targetLabel: "Intranet Pazionart",
          details: "Inicio de sesión exitoso",
        });

        return json({ ok: true, token, expiresAt, user: formatted, channels }, 200, cors);
      } catch (err) {
        console.error(JSON.stringify({ event: "pazionart_login_error", message: String(err) }));
        return json({ ok: false, error: "No se pudo iniciar sesión. Intenta nuevamente." }, 500, cors);
      }
    }

    if (request.method === "GET" && (url.pathname === "/api/me" || url.pathname === "/api/channels")) {
      try {
        const authUser = await authenticate(request, env);
        if (!authUser) return json({ ok: false, error: "No autenticado." }, 401, cors);
        const channels = await getUserChannels(env, authUser.id);
        return json({ ok: true, user: publicUser(authUser), channels }, 200, cors);
      } catch (err) {
        console.error(JSON.stringify({ event: "pazionart_me_error", message: String(err) }));
        return json({ ok: false, error: "Error verificando sesión." }, 500, cors);
      }
    }

    if (request.method === "GET" && url.pathname === "/api/team") {
      try {
        const authUser = await authenticate(request, env);
        if (!authUser) return json({ ok: false, error: "No autenticado." }, 401, cors);
        const team = await listTeamDirectory(env);
        return json({ ok: true, team }, 200, cors);
      } catch (err) {
        console.error(JSON.stringify({ event: "pazionart_team_error", message: String(err) }));
        return json({ ok: false, error: "Error cargando el equipo." }, 500, cors);
      }
    }

    if (request.method === "GET" && url.pathname === "/api/dashboard") {
      try {
        const authUser = await authenticate(request, env);
        if (!authUser) return json({ ok: false, error: "No autenticado." }, 401, cors);

        const today = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Bogota" }).format(new Date());

        const [channels, tasksRes, shiftsRes, annRes, reservationsRes, filesCountRes] = await Promise.all([
          getUserChannels(env, authUser.id),
          authUser.canManageOperations
            ? env.DB.prepare("SELECT id, title, area, priority, status, assignee_id, due_date FROM tasks WHERE status != 'completada' ORDER BY CASE priority WHEN 'alta' THEN 0 WHEN 'media' THEN 1 ELSE 2 END, due_date ASC LIMIT 8").all()
            : env.DB.prepare("SELECT id, title, area, priority, status, assignee_id, due_date FROM tasks WHERE status != 'completada' AND (assignee_id = ? OR assignee_id IS NULL) ORDER BY CASE priority WHEN 'alta' THEN 0 WHEN 'media' THEN 1 ELSE 2 END, due_date ASC LIMIT 8").bind(authUser.id).all(),
          env.DB.prepare(
            "SELECT s.id, s.user_id, u.name AS user_name, s.shift_date, s.start_time, s.end_time, s.area, s.notes FROM shifts s LEFT JOIN users u ON u.id = s.user_id WHERE s.shift_date >= ? ORDER BY s.shift_date ASC, s.start_time ASC LIMIT 6"
          ).bind(today).all(),
          env.DB.prepare("SELECT * FROM announcements ORDER BY pinned DESC, created_at DESC LIMIT 12").all(),
          env.DB.prepare("SELECT id, type, space_name, guest_name, guests_count, check_in, check_out, time_slot, status FROM reservations WHERE status != 'cancelada' AND check_in >= ? ORDER BY check_in ASC LIMIT 6").bind(today).all(),
          env.DB.prepare("SELECT COUNT(*) AS total FROM library_files").first(),
        ]);

        const { announcements } = await enrichAnnouncements(env, annRes.results || [], authUser, false);
        const activeChannelsCount = channels.filter((c) => c.status === "active").length;
        const pendingTasks = tasksRes.results || [];
        const upcomingReservations = reservationsRes.results || [];

        return json({
          ok: true,
          today,
          stats: {
            activeChannels: activeChannelsCount,
            totalChannels: channels.length,
            pendingTasks: pendingTasks.length,
            upcomingReservations: upcomingReservations.length,
            libraryFiles: Number(filesCountRes?.total || 0),
          },
          pendingTasks,
          upcomingShifts: shiftsRes.results || [],
          announcements: announcements.slice(0, 4),
          upcomingReservations,
        }, 200, cors);
      } catch (err) {
        console.error(JSON.stringify({ event: "pazionart_dashboard_error", message: String(err) }));
        return json({ ok: false, error: "Error cargando el resumen." }, 500, cors);
      }
    }

    if (request.method === "POST" && url.pathname === "/api/change-password") {
      try {
        const authUser = await authenticate(request, env);
        if (!authUser) return json({ ok: false, error: "No autenticado." }, 401, cors);
        if (!authUser.canChangeOwnPassword) {
          return json({ ok: false, error: "Esta cuenta no tiene habilitado el cambio de contraseña propio." }, 403, cors);
        }

        const body = await request.json().catch(() => null);
        const currentPassword = String(body?.currentPassword || "");
        const newPassword = String(body?.newPassword || "");

        if (!currentPassword || !newPassword) return json({ ok: false, error: "Completa tu contraseña actual y la nueva contraseña." }, 400, cors);
        if (newPassword.length < 6) return json({ ok: false, error: "La nueva contraseña debe tener al menos 6 caracteres." }, 400, cors);

        const ok = await verifyPassword(currentPassword, authUser._passwordHash);
        if (!ok) return json({ ok: false, error: "La contraseña actual es incorrecta." }, 400, cors);

        const newHash = await hashPassword(newPassword);
        await env.DB.prepare("UPDATE users SET password_hash = ? WHERE id = ?").bind(newHash, authUser.id).run();

        await logAudit(env, authUser, {
          action: "password_changed",
          category: "auth",
          targetLabel: authUser.email,
          details: "Actualizó su propia contraseña",
        });

        return json({ ok: true }, 200, cors);
      } catch (err) {
        console.error(JSON.stringify({ event: "pazionart_change_password_error", message: String(err) }));
        return json({ ok: false, error: "No se pudo cambiar la contraseña." }, 500, cors);
      }
    }

    const accessMatch = url.pathname.match(/^\/api\/channels\/([a-z0-9_-]+)\/access$/);
    if (request.method === "POST" && accessMatch) {
      try {
        const authUser = await authenticate(request, env);
        if (!authUser) return json({ ok: false, error: "No autenticado." }, 401, cors);
        const slug = accessMatch[1];
        const nowIso = new Date().toISOString();

        const ch = await env.DB.prepare("SELECT name, status FROM user_channels WHERE user_id = ? AND slug = ? LIMIT 1")
          .bind(authUser.id, slug)
          .first();
        if (!ch) return json({ ok: false, error: "Canal no encontrado." }, 404, cors);

        await env.DB.prepare("UPDATE user_channels SET last_accessed_at = ? WHERE user_id = ? AND slug = ?")
          .bind(nowIso, authUser.id, slug)
          .run();

        await logAudit(env, authUser, {
          action: "channel_access",
          category: "channels",
          targetLabel: ch.name,
          details: "Ingresó a " + ch.name + " (" + (ch.status === "active" ? "Asignado" : "Sin asignar") + ")",
        });

        return json({ ok: true, slug, lastAccessedAt: nowIso }, 200, cors);
      } catch (err) {
        console.error(JSON.stringify({ event: "pazionart_channel_access_error", message: String(err) }));
        return json({ ok: false, error: "No se pudo registrar el acceso." }, 500, cors);
      }
    }

    if (request.method === "GET" && url.pathname === "/api/admin/channels") {
      try {
        const authUser = await authenticate(request, env);
        if (!authUser) return json({ ok: false, error: "No autenticado." }, 401, cors);
        if (!authUser.canManagePlatforms) return json({ ok: false, error: "No autorizado." }, 403, cors);
        const matrix = await listAdminChannelMatrix(env);
        return json({ ok: true, matrix }, 200, cors);
      } catch (err) {
        console.error(JSON.stringify({ event: "pazionart_admin_channels_error", message: String(err) }));
        return json({ ok: false, error: "No se pudo cargar la matriz de plataformas." }, 500, cors);
      }
    }

    const adminChannelMatch = url.pathname.match(/^\/api\/admin\/users\/([A-Za-z0-9_-]+)\/channels\/([a-z0-9_-]+)$/);
    if (request.method === "PATCH" && adminChannelMatch) {
      try {
        const authUser = await authenticate(request, env);
        if (!authUser) return json({ ok: false, error: "No autenticado." }, 401, cors);
        if (!authUser.canManagePlatforms) return json({ ok: false, error: "No autorizado." }, 403, cors);

        const targetUserId = adminChannelMatch[1];
        const slug = adminChannelMatch[2];
        const existing = await env.DB.prepare(
          "SELECT uc.id, uc.name, uc.url, uc.handle, uc.status, u.name AS user_name, u.email AS user_email FROM user_channels uc JOIN users u ON u.id = uc.user_id WHERE uc.user_id = ? AND uc.slug = ? LIMIT 1"
        )
          .bind(targetUserId, slug)
          .first();
        if (!existing) return json({ ok: false, error: "Plataforma no encontrada para este usuario." }, 404, cors);

        const body = await request.json().catch(() => null);
        const nextStatus = body?.status === "active" ? "active" : body?.status === "unassigned" ? "unassigned" : existing.status;
        const nextUrl = body?.url !== undefined ? String(body.url).trim() : existing.url;
        const nextHandle = body?.handle !== undefined ? String(body.handle).trim().slice(0, 80) : existing.handle;

        if (nextUrl && !isSafeHttpUrl(nextUrl)) return json({ ok: false, error: "La URL debe comenzar por https:// o http://." }, 400, cors);

        await env.DB.prepare("UPDATE user_channels SET status = ?, url = ?, handle = ? WHERE id = ?")
          .bind(nextStatus, nextUrl || existing.url, nextHandle, existing.id)
          .run();

        await logAudit(env, authUser, {
          action: "channel_updated",
          category: "channels",
          targetLabel: existing.name + " · " + existing.user_name,
          details: "Estado: " + (nextStatus === "active" ? "Asignado" : "Sin asignar") + (nextHandle ? " · " + nextHandle : ""),
        });

        const matrix = await listAdminChannelMatrix(env);
        return json({ ok: true, matrix }, 200, cors);
      } catch (err) {
        console.error(JSON.stringify({ event: "pazionart_admin_channel_patch_error", message: String(err) }));
        return json({ ok: false, error: "No se pudo actualizar la plataforma." }, 500, cors);
      }
    }

    if (request.method === "GET" && url.pathname === "/api/admin/users") {
      try {
        const authUser = await authenticate(request, env);
        if (!authUser) return json({ ok: false, error: "No autenticado." }, 401, cors);
        if (!authUser.canManageUsers) return json({ ok: false, error: "No autorizado." }, 403, cors);
        const users = await listAllUsersForAdmin(env);
        return json({ ok: true, users }, 200, cors);
      } catch (err) {
        console.error(JSON.stringify({ event: "pazionart_admin_list_error", message: String(err) }));
        return json({ ok: false, error: "No se pudieron cargar los usuarios." }, 500, cors);
      }
    }

    if (request.method === "POST" && url.pathname === "/api/admin/users") {
      try {
        const authUser = await authenticate(request, env);
        if (!authUser) return json({ ok: false, error: "No autenticado." }, 401, cors);
        if (!authUser.canManageUsers) return json({ ok: false, error: "No autorizado." }, 403, cors);

        const body = await request.json().catch(() => null);
        const name = String(body?.name || "").trim().slice(0, 100);
        const email = String(body?.email || "").trim().toLowerCase().slice(0, 160);
        const password = String(body?.password || "");
        const role = ["user", "admin"].includes(String(body?.role || "")) ? String(body.role) : "user";

        if (!name) return json({ ok: false, error: "Ingresa el nombre del integrante." }, 400, cors);
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return json({ ok: false, error: "Correo electrónico inválido." }, 400, cors);
        if (password.length < 6) return json({ ok: false, error: "La contraseña debe tener al menos 6 caracteres." }, 400, cors);

        const userId = makeId("usr_paz");
        const passwordHash = await hashPassword(password);
        const nowSec = Math.floor(Date.now() / 1000);

        try {
          await env.DB.prepare(
            "INSERT INTO users (id, email, name, role, password_hash, disabled, created_at, avatar_url) VALUES (?, ?, ?, ?, ?, 0, ?, NULL)"
          )
            .bind(userId, email, name, role, passwordHash, nowSec)
            .run();
        } catch (dbErr) {
          if (String(dbErr).includes("UNIQUE")) return json({ ok: false, error: "Ya existe un usuario con ese correo." }, 409, cors);
          throw dbErr;
        }

        await seedDefaultChannels(env, userId);

        await logAudit(env, authUser, {
          action: "user_created",
          category: "users",
          targetLabel: name + " (" + email + ")",
          details: "Rol asignado: " + role,
        });

        const users = await listAllUsersForAdmin(env);
        return json({ ok: true, users }, 201, cors);
      } catch (err) {
        console.error(JSON.stringify({ event: "pazionart_admin_create_user_error", message: String(err) }));
        return json({ ok: false, error: "No se pudo crear el usuario." }, 500, cors);
      }
    }

    const adminUserMatch = url.pathname.match(/^\/api\/admin\/users\/([A-Za-z0-9_-]+)$/);
    if (request.method === "PATCH" && adminUserMatch) {
      try {
        const authUser = await authenticate(request, env);
        if (!authUser) return json({ ok: false, error: "No autenticado." }, 401, cors);
        if (!authUser.canManageUsers) return json({ ok: false, error: "No autorizado." }, 403, cors);

        const targetId = adminUserMatch[1];
        const target = await env.DB.prepare("SELECT id, email, name, role, disabled FROM users WHERE id = ? LIMIT 1").bind(targetId).first();
        if (!target) return json({ ok: false, error: "Usuario no encontrado." }, 404, cors);

        const body = await request.json().catch(() => null);
        const nextName = body?.name !== undefined ? String(body.name).trim().slice(0, 100) : target.name;
        const nextEmail = body?.email !== undefined ? String(body.email).trim().toLowerCase().slice(0, 160) : target.email;
        const nextDisabled = body?.disabled !== undefined ? (body.disabled ? 1 : 0) : target.disabled;
        let nextRole = body?.role !== undefined ? String(body.role).trim() : target.role;

        if (!nextName) return json({ ok: false, error: "El nombre no puede estar vacío." }, 400, cors);
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(nextEmail)) return json({ ok: false, error: "Correo electrónico inválido." }, 400, cors);

        if (target.email === SUPERADMIN_EMAIL) {
          if (nextDisabled === 1) return json({ ok: false, error: "No puedes desactivar tu propia cuenta administradora." }, 400, cors);
          nextRole = "superadmin";
        } else if (!["user", "admin"].includes(nextRole)) {
          nextRole = "user";
        }

        try {
          await env.DB.prepare("UPDATE users SET name = ?, email = ?, role = ?, disabled = ? WHERE id = ?")
            .bind(nextName, nextEmail, nextRole, nextDisabled, targetId)
            .run();
        } catch (dbErr) {
          if (String(dbErr).includes("UNIQUE")) return json({ ok: false, error: "Ese correo ya está en uso por otro usuario." }, 409, cors);
          throw dbErr;
        }

        if (nextDisabled === 1) await env.DB.prepare("DELETE FROM sessions WHERE user_id = ?").bind(targetId).run();

        await logAudit(env, authUser, {
          action: nextDisabled !== target.disabled ? (nextDisabled ? "user_disabled" : "user_enabled") : "user_updated",
          category: "users",
          targetLabel: nextName + " (" + nextEmail + ")",
          details: "Rol: " + nextRole + " · Estado: " + (nextDisabled ? "Desactivado" : "Activo"),
        });

        const users = await listAllUsersForAdmin(env);
        return json({ ok: true, users }, 200, cors);
      } catch (err) {
        console.error(JSON.stringify({ event: "pazionart_admin_patch_error", message: String(err) }));
        return json({ ok: false, error: "No se pudo actualizar el usuario." }, 500, cors);
      }
    }

    const adminPassMatch = url.pathname.match(/^\/api\/admin\/users\/([A-Za-z0-9_-]+)\/password$/);
    if (request.method === "POST" && adminPassMatch) {
      try {
        const authUser = await authenticate(request, env);
        if (!authUser) return json({ ok: false, error: "No autenticado." }, 401, cors);
        if (!authUser.canManageUsers) return json({ ok: false, error: "No autorizado." }, 403, cors);

        const targetId = adminPassMatch[1];
        const target = await env.DB.prepare("SELECT id, email, name FROM users WHERE id = ? LIMIT 1").bind(targetId).first();
        if (!target) return json({ ok: false, error: "Usuario no encontrado." }, 404, cors);

        const body = await request.json().catch(() => null);
        const newPassword = String(body?.newPassword || "");
        if (newPassword.length < 6) return json({ ok: false, error: "La nueva contraseña debe tener al menos 6 caracteres." }, 400, cors);

        const newHash = await hashPassword(newPassword);
        await env.DB.prepare("UPDATE users SET password_hash = ? WHERE id = ?").bind(newHash, targetId).run();

        if (targetId !== authUser.id) await env.DB.prepare("DELETE FROM sessions WHERE user_id = ?").bind(targetId).run();

        await logAudit(env, authUser, {
          action: "password_reset",
          category: "users",
          targetLabel: target.name + " (" + target.email + ")",
          details: "Contraseña restablecida desde administración",
        });

        return json({ ok: true }, 200, cors);
      } catch (err) {
        console.error(JSON.stringify({ event: "pazionart_admin_password_error", message: String(err) }));
        return json({ ok: false, error: "No se pudo cambiar la contraseña." }, 500, cors);
      }
    }

    if (request.method === "DELETE" && adminUserMatch) {
      try {
        const authUser = await authenticate(request, env);
        if (!authUser) return json({ ok: false, error: "No autenticado." }, 401, cors);
        if (!authUser.canManageUsers) return json({ ok: false, error: "No autorizado." }, 403, cors);

        const targetId = adminUserMatch[1];
        const target = await env.DB.prepare("SELECT id, email, name FROM users WHERE id = ? LIMIT 1").bind(targetId).first();
        if (!target) return json({ ok: false, error: "Usuario no encontrado." }, 404, cors);
        if (target.email === SUPERADMIN_EMAIL || target.id === authUser.id) {
          return json({ ok: false, error: "No puedes borrar tu propia cuenta administradora." }, 400, cors);
        }

        await env.DB.prepare("DELETE FROM sessions WHERE user_id = ?").bind(targetId).run();
        await env.DB.prepare("DELETE FROM user_channels WHERE user_id = ?").bind(targetId).run();
        await env.DB.prepare("DELETE FROM users WHERE id = ?").bind(targetId).run();

        await logAudit(env, authUser, {
          action: "user_deleted",
          category: "users",
          targetLabel: target.name + " (" + target.email + ")",
          details: "Usuario eliminado definitivamente",
        });

        const users = await listAllUsersForAdmin(env);
        return json({ ok: true, users }, 200, cors);
      } catch (err) {
        console.error(JSON.stringify({ event: "pazionart_admin_delete_error", message: String(err) }));
        return json({ ok: false, error: "No se pudo eliminar el usuario." }, 500, cors);
      }
    }

    // =========================================================================
    // RICH ANNOUNCEMENTS (Multimedia R2, Links, Polls, Mentions, Deadlines, Scheduling, Read Receipts)
    // =========================================================================
    if (request.method === "GET" && url.pathname === "/api/announcements") {
      try {
        const authUser = await authenticate(request, env);
        if (!authUser) return json({ ok: false, error: "No autenticado." }, 401, cors);

        const res = await env.DB.prepare("SELECT * FROM announcements ORDER BY pinned DESC, created_at DESC LIMIT 100").all();
        const { announcements, teamCount } = await enrichAnnouncements(
          env,
          res.results || [],
          authUser,
          Boolean(authUser.canManageOperations)
        );
        return json({ ok: true, announcements, teamCount }, 200, cors);
      } catch (err) {
        console.error(JSON.stringify({ event: "pazionart_ann_list_error", message: String(err) }));
        return json({ ok: false, error: "Error cargando anuncios." }, 500, cors);
      }
    }

    if (request.method === "POST" && url.pathname === "/api/announcements") {
      try {
        const authUser = await authenticate(request, env);
        if (!authUser) return json({ ok: false, error: "No autenticado." }, 401, cors);
        if (!authUser.canManageOperations) return json({ ok: false, error: "Solo Sandra o Sergio pueden publicar anuncios." }, 403, cors);

        const contentType = request.headers.get("Content-Type") || "";
        let title = "";
        let text = "";
        let priority = "normal";
        let pinned = 0;
        let linksRaw = [];
        let mentionsRaw = [];
        let deadlineAt = null;
        let publishAt = null;
        let expiresAt = null;
        let pollQuestion = "";
        let pollMulti = 0;
        let pollOptionsRaw = [];
        let mediaFile = null;

        if (contentType.includes("multipart/form-data")) {
          const form = await request.formData();
          title = String(form.get("title") || "").trim().slice(0, 140);
          text = String(form.get("body") || "").trim().slice(0, 2000);
          priority = form.get("priority") === "importante" ? "importante" : "normal";
          pinned = form.get("pinned") === "true" || form.get("pinned") === "1" ? 1 : 0;
          linksRaw = safeJsonParse(form.get("links"), []);
          mentionsRaw = safeJsonParse(form.get("mentions"), []);
          deadlineAt = normalizeOptionalIso(form.get("deadlineAt"));
          publishAt = normalizeOptionalIso(form.get("publishAt"));
          expiresAt = normalizeOptionalIso(form.get("expiresAt"));
          pollQuestion = String(form.get("pollQuestion") || "").trim().slice(0, 200);
          pollMulti = form.get("pollMulti") === "true" || form.get("pollMulti") === "1" ? 1 : 0;
          pollOptionsRaw = safeJsonParse(form.get("pollOptions"), []);
          const f = form.get("media");
          if (f && typeof f !== "string" && f.size > 0) mediaFile = f;
        } else {
          const body = await request.json().catch(() => null);
          title = String(body?.title || "").trim().slice(0, 140);
          text = String(body?.body || "").trim().slice(0, 2000);
          priority = body?.priority === "importante" ? "importante" : "normal";
          pinned = body?.pinned ? 1 : 0;
          linksRaw = Array.isArray(body?.links) ? body.links : [];
          mentionsRaw = Array.isArray(body?.mentions) ? body.mentions : [];
          deadlineAt = normalizeOptionalIso(body?.deadlineAt);
          publishAt = normalizeOptionalIso(body?.publishAt);
          expiresAt = normalizeOptionalIso(body?.expiresAt);
          pollQuestion = String(body?.pollQuestion || "").trim().slice(0, 200);
          pollMulti = body?.pollMulti ? 1 : 0;
          pollOptionsRaw = Array.isArray(body?.pollOptions) ? body.pollOptions : [];
        }

        if (!title || !text) return json({ ok: false, error: "Completa el título y el mensaje del anuncio." }, 400, cors);

        const cleanLinks = (Array.isArray(linksRaw) ? linksRaw : [])
          .filter((l) => l && isSafeHttpUrl(l.url))
          .slice(0, 6)
          .map((l) => ({
            label: String(l.label || l.url).trim().slice(0, 80) || String(l.url),
            url: String(l.url).trim().slice(0, 500),
          }));

        const cleanMentions = Array.from(
          new Set((Array.isArray(mentionsRaw) ? mentionsRaw : []).map((m) => String(m).trim()).filter(Boolean))
        ).slice(0, 20);

        let cleanPollOptions = [];
        if (pollQuestion) {
          cleanPollOptions = (Array.isArray(pollOptionsRaw) ? pollOptionsRaw : [])
            .map((o) => (typeof o === "string" ? o.trim() : String(o?.text || "").trim()))
            .filter(Boolean)
            .slice(0, 8)
            .map((optText, idx) => ({ id: "opt_" + (idx + 1), text: optText.slice(0, 120) }));
          if (cleanPollOptions.length < 2) {
            return json({ ok: false, error: "La encuesta necesita al menos 2 opciones válidas." }, 400, cors);
          }
        }

        const id = makeId("ann");
        let mediaR2Key = null;
        let mediaName = "";
        let mediaMime = "";
        let mediaSize = 0;

        if (mediaFile) {
          if (mediaFile.size > MAX_UPLOAD_BYTES) {
            return json({ ok: false, error: "El archivo multimedia supera el límite de 25 MB." }, 400, cors);
          }
          const safeName = sanitizeFileName(mediaFile.name);
          mediaR2Key = "announcements/" + id + "/" + safeName;
          mediaName = safeName;
          mediaMime = mediaFile.type || "application/octet-stream";
          mediaSize = mediaFile.size;
          await env.FILES.put(mediaR2Key, await mediaFile.arrayBuffer(), {
            httpMetadata: { contentType: mediaMime },
            customMetadata: { uploadedBy: authUser.email, announcementId: id },
          });
        }

        const nowIso = new Date().toISOString();
        await env.DB.prepare(
          "INSERT INTO announcements (id, title, body, priority, pinned, author_id, author_name, created_at, links_json, mentions_json, media_r2_key, media_name, media_mime, media_size, deadline_at, publish_at, expires_at, poll_question, poll_multi, poll_options_json) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)"
        )
          .bind(
            id,
            title,
            text,
            priority,
            pinned,
            authUser.id,
            authUser.name,
            nowIso,
            JSON.stringify(cleanLinks),
            JSON.stringify(cleanMentions),
            mediaR2Key,
            mediaName,
            mediaMime,
            mediaSize,
            deadlineAt,
            publishAt,
            expiresAt,
            pollQuestion,
            pollMulti,
            JSON.stringify(cleanPollOptions)
          )
          .run();

        // El autor lo marca automáticamente como leído
        await env.DB.prepare(
          "INSERT OR IGNORE INTO announcement_reads (announcement_id, user_id, user_name, read_at) VALUES (?, ?, ?, ?)"
        )
          .bind(id, authUser.id, authUser.name, nowIso)
          .run();

        const features = [];
        if (mediaR2Key) features.push("multimedia");
        if (cleanLinks.length) features.push(cleanLinks.length + " enlace(s)");
        if (cleanPollOptions.length) features.push("encuesta");
        if (deadlineAt) features.push("deadline");
        if (publishAt) features.push("programado");

        await logAudit(env, authUser, {
          action: "announcement_created",
          category: "operations",
          targetLabel: title,
          details: features.length ? "Incluye: " + features.join(", ") : "Anuncio publicado",
        });

        return json({ ok: true, id }, 201, cors);
      } catch (err) {
        console.error(JSON.stringify({ event: "pazionart_ann_create_error", message: String(err) }));
        return json({ ok: false, error: "No se pudo publicar el anuncio." }, 500, cors);
      }
    }

    const annMediaMatch = url.pathname.match(/^\/api\/announcements\/([A-Za-z0-9_-]+)\/media$/);
    if (request.method === "GET" && annMediaMatch) {
      try {
        const authUser = await authenticate(request, env);
        if (!authUser) return json({ ok: false, error: "No autenticado." }, 401, cors);

        const row = await env.DB.prepare("SELECT media_r2_key, media_name, media_mime FROM announcements WHERE id = ? LIMIT 1")
          .bind(annMediaMatch[1])
          .first();
        if (!row || !row.media_r2_key) return json({ ok: false, error: "Multimedia no encontrado." }, 404, cors);

        const obj = await env.FILES.get(row.media_r2_key);
        if (!obj) return json({ ok: false, error: "Archivo no disponible." }, 404, cors);

        const asDownload = url.searchParams.get("download") === "1";
        const disposition = asDownload ? "attachment" : "inline";
        const safeName = sanitizeFileName(row.media_name || "adjunto");

        return new Response(obj.body, {
          status: 200,
          headers: {
            ...cors,
            "Content-Type": row.media_mime || obj.httpMetadata?.contentType || "application/octet-stream",
            "Content-Disposition": disposition + '; filename="' + safeName + '"',
            "Cache-Control": "private, max-age=300",
          },
        });
      } catch (err) {
        console.error(JSON.stringify({ event: "pazionart_ann_media_error", message: String(err) }));
        return json({ ok: false, error: "Error cargando multimedia." }, 500, cors);
      }
    }

    const annVoteMatch = url.pathname.match(/^\/api\/announcements\/([A-Za-z0-9_-]+)\/vote$/);
    if (request.method === "POST" && annVoteMatch) {
      try {
        const authUser = await authenticate(request, env);
        if (!authUser) return json({ ok: false, error: "No autenticado." }, 401, cors);

        const annId = annVoteMatch[1];
        const row = await env.DB.prepare("SELECT * FROM announcements WHERE id = ? LIMIT 1").bind(annId).first();
        if (!row) return json({ ok: false, error: "Anuncio no encontrado." }, 404, cors);

        const options = safeJsonParse(row.poll_options_json, []);
        const body = await request.json().catch(() => null);
        const optionId = String(body?.optionId || "").trim();
        if (!Array.isArray(options) || !options.some((o) => o.id === optionId)) {
          return json({ ok: false, error: "Opción de encuesta inválida." }, 400, cors);
        }

        const nowIso = new Date().toISOString();
        if (row.poll_multi) {
          const exists = await env.DB.prepare(
            "SELECT 1 FROM announcement_poll_votes WHERE announcement_id = ? AND option_id = ? AND user_id = ? LIMIT 1"
          )
            .bind(annId, optionId, authUser.id)
            .first();
          if (exists) {
            await env.DB.prepare(
              "DELETE FROM announcement_poll_votes WHERE announcement_id = ? AND option_id = ? AND user_id = ?"
            )
              .bind(annId, optionId, authUser.id)
              .run();
          } else {
            await env.DB.prepare(
              "INSERT INTO announcement_poll_votes (announcement_id, option_id, user_id, user_name, voted_at) VALUES (?, ?, ?, ?, ?)"
            )
              .bind(annId, optionId, authUser.id, authUser.name, nowIso)
              .run();
          }
        } else {
          await env.DB.prepare("DELETE FROM announcement_poll_votes WHERE announcement_id = ? AND user_id = ?")
            .bind(annId, authUser.id)
            .run();
          await env.DB.prepare(
            "INSERT INTO announcement_poll_votes (announcement_id, option_id, user_id, user_name, voted_at) VALUES (?, ?, ?, ?, ?)"
          )
            .bind(annId, optionId, authUser.id, authUser.name, nowIso)
            .run();
        }

        // También marca como leído automáticamente al votar
        await env.DB.prepare(
          "INSERT OR IGNORE INTO announcement_reads (announcement_id, user_id, user_name, read_at) VALUES (?, ?, ?, ?)"
        )
          .bind(annId, authUser.id, authUser.name, nowIso)
          .run();

        const { announcements } = await enrichAnnouncements(env, [row], authUser, true);
        return json({ ok: true, announcement: announcements[0] || null }, 200, cors);
      } catch (err) {
        console.error(JSON.stringify({ event: "pazionart_ann_vote_error", message: String(err) }));
        return json({ ok: false, error: "No se pudo registrar tu voto." }, 500, cors);
      }
    }

    const annReadMatch = url.pathname.match(/^\/api\/announcements\/([A-Za-z0-9_-]+)\/read$/);
    if (request.method === "POST" && annReadMatch) {
      try {
        const authUser = await authenticate(request, env);
        if (!authUser) return json({ ok: false, error: "No autenticado." }, 401, cors);

        const annId = annReadMatch[1];
        const row = await env.DB.prepare("SELECT * FROM announcements WHERE id = ? LIMIT 1").bind(annId).first();
        if (!row) return json({ ok: false, error: "Anuncio no encontrado." }, 404, cors);

        await env.DB.prepare(
          "INSERT OR IGNORE INTO announcement_reads (announcement_id, user_id, user_name, read_at) VALUES (?, ?, ?, ?)"
        )
          .bind(annId, authUser.id, authUser.name, new Date().toISOString())
          .run();

        const { announcements } = await enrichAnnouncements(env, [row], authUser, true);
        return json({ ok: true, announcement: announcements[0] || null }, 200, cors);
      } catch (err) {
        console.error(JSON.stringify({ event: "pazionart_ann_read_error", message: String(err) }));
        return json({ ok: false, error: "No se pudo confirmar lectura." }, 500, cors);
      }
    }

    const annMatch = url.pathname.match(/^\/api\/announcements\/([A-Za-z0-9_-]+)$/);
    if (request.method === "PATCH" && annMatch) {
      try {
        const authUser = await authenticate(request, env);
        if (!authUser) return json({ ok: false, error: "No autenticado." }, 401, cors);

        const annId = annMatch[1];
        const existing = await env.DB.prepare("SELECT * FROM announcements WHERE id = ? LIMIT 1").bind(annId).first();
        if (!existing) return json({ ok: false, error: "Anuncio no encontrado." }, 404, cors);

        const contentType = request.headers.get("Content-Type") || "";

        // Quick pin-only toggle (allowed for Sandra & Sergio)
        if (!contentType.includes("multipart/form-data")) {
          const body = await request.json().catch(() => null);
          const keys = body && typeof body === "object" ? Object.keys(body) : [];
          if (keys.length === 1 && keys[0] === "pinned") {
            if (!authUser.canManageOperations) return json({ ok: false, error: "No autorizado." }, 403, cors);
            await env.DB.prepare("UPDATE announcements SET pinned = ? WHERE id = ?")
              .bind(body.pinned ? 1 : 0, annId)
              .run();
            return json({ ok: true }, 200, cors);
          }

          // Full JSON edit: author or superadmin (Sandra)
          const canEdit = existing.author_id === authUser.id || authUser.canManageUsers;
          if (!canEdit) return json({ ok: false, error: "Solo el autor del anuncio o Dirección General puede editarlo." }, 403, cors);

          const nextTitle = body?.title !== undefined ? String(body.title).trim().slice(0, 140) : existing.title;
          const nextBody = body?.body !== undefined ? String(body.body).trim().slice(0, 2000) : existing.body;
          if (!nextTitle || !nextBody) return json({ ok: false, error: "Completa el título y el mensaje del anuncio." }, 400, cors);

          const nextPriority = body?.priority === "importante" ? "importante" : body?.priority === "normal" ? "normal" : existing.priority;
          const nextPinned = body?.pinned !== undefined ? (body.pinned ? 1 : 0) : existing.pinned;
          const cleanLinks = Array.isArray(body?.links)
            ? body.links.filter((l) => l && isSafeHttpUrl(l.url)).slice(0, 6).map((l) => ({
                label: String(l.label || l.url).trim().slice(0, 80) || String(l.url),
                url: String(l.url).trim().slice(0, 500),
              }))
            : safeJsonParse(existing.links_json, []);
          const cleanMentions = Array.isArray(body?.mentions)
            ? Array.from(new Set(body.mentions.map((m) => String(m).trim()).filter(Boolean))).slice(0, 20)
            : safeJsonParse(existing.mentions_json, []);
          const nextDeadline = body?.deadlineAt !== undefined ? normalizeOptionalIso(body.deadlineAt) : existing.deadline_at;
          const nextPublish = body?.publishAt !== undefined ? normalizeOptionalIso(body.publishAt) : existing.publish_at;
          const nextExpires = body?.expiresAt !== undefined ? normalizeOptionalIso(body.expiresAt) : existing.expires_at;
          const nextPollQuestion = body?.pollQuestion !== undefined ? String(body.pollQuestion || "").trim().slice(0, 200) : existing.poll_question;
          const nextPollMulti = body?.pollMulti !== undefined ? (body.pollMulti ? 1 : 0) : existing.poll_multi;

          let nextPollOptions = safeJsonParse(existing.poll_options_json, []);
          if (body?.pollOptions !== undefined || body?.pollQuestion !== undefined) {
            if (nextPollQuestion) {
              nextPollOptions = (Array.isArray(body?.pollOptions) ? body.pollOptions : [])
                .map((o) => (typeof o === "string" ? o.trim() : String(o?.text || "").trim()))
                .filter(Boolean)
                .slice(0, 8)
                .map((optText, idx) => ({ id: "opt_" + (idx + 1), text: optText.slice(0, 120) }));
              if (nextPollOptions.length < 2) {
                return json({ ok: false, error: "La encuesta necesita al menos 2 opciones válidas." }, 400, cors);
              }
            } else {
              nextPollOptions = [];
            }
          }

          let mediaR2Key = existing.media_r2_key;
          let mediaName = existing.media_name || "";
          let mediaMime = existing.media_mime || "";
          let mediaSize = existing.media_size || 0;
          if (body?.removeMedia && existing.media_r2_key) {
            await env.FILES.delete(existing.media_r2_key).catch(() => {});
            mediaR2Key = null;
            mediaName = "";
            mediaMime = "";
            mediaSize = 0;
          }

          const nowIso = new Date().toISOString();
          await env.DB.prepare(
            "UPDATE announcements SET title = ?, body = ?, priority = ?, pinned = ?, links_json = ?, mentions_json = ?, media_r2_key = ?, media_name = ?, media_mime = ?, media_size = ?, deadline_at = ?, publish_at = ?, expires_at = ?, poll_question = ?, poll_multi = ?, poll_options_json = ?, updated_at = ? WHERE id = ?"
          )
            .bind(
              nextTitle, nextBody, nextPriority, nextPinned,
              JSON.stringify(cleanLinks), JSON.stringify(cleanMentions),
              mediaR2Key, mediaName, mediaMime, mediaSize,
              nextDeadline, nextPublish, nextExpires,
              nextPollQuestion, nextPollMulti, JSON.stringify(nextPollOptions),
              nowIso, annId
            )
            .run();

          if (!nextPollQuestion) {
            await env.DB.prepare("DELETE FROM announcement_poll_votes WHERE announcement_id = ?").bind(annId).run();
          } else {
            const validIds = new Set(nextPollOptions.map((o) => o.id));
            const curVotes = await env.DB.prepare("SELECT DISTINCT option_id FROM announcement_poll_votes WHERE announcement_id = ?").bind(annId).all();
            for (const v of curVotes.results || []) {
              if (!validIds.has(v.option_id)) {
                await env.DB.prepare("DELETE FROM announcement_poll_votes WHERE announcement_id = ? AND option_id = ?").bind(annId, v.option_id).run();
              }
            }
          }

          await logAudit(env, authUser, {
            action: "announcement_updated",
            category: "operations",
            targetLabel: nextTitle,
            details: "Anuncio editado",
          });

          const updatedRow = await env.DB.prepare("SELECT * FROM announcements WHERE id = ? LIMIT 1").bind(annId).first();
          const { announcements } = await enrichAnnouncements(env, [updatedRow], authUser, true);
          return json({ ok: true, announcement: announcements[0] || null }, 200, cors);
        }

        // Full multipart/form-data edit (supports uploading/replacing/removing media)
        const canEdit = existing.author_id === authUser.id || authUser.canManageUsers;
        if (!canEdit) return json({ ok: false, error: "Solo el autor del anuncio o Dirección General puede editarlo." }, 403, cors);

        const form = await request.formData();
        const nextTitle = String(form.get("title") || "").trim().slice(0, 140);
        const nextBody = String(form.get("body") || "").trim().slice(0, 2000);
        if (!nextTitle || !nextBody) return json({ ok: false, error: "Completa el título y el mensaje del anuncio." }, 400, cors);

        const nextPriority = form.get("priority") === "importante" ? "importante" : "normal";
        const nextPinned = form.get("pinned") === "true" || form.get("pinned") === "1" ? 1 : 0;
        const linksRaw = safeJsonParse(form.get("links"), []);
        const cleanLinks = (Array.isArray(linksRaw) ? linksRaw : [])
          .filter((l) => l && isSafeHttpUrl(l.url))
          .slice(0, 6)
          .map((l) => ({
            label: String(l.label || l.url).trim().slice(0, 80) || String(l.url),
            url: String(l.url).trim().slice(0, 500),
          }));
        const mentionsRaw = safeJsonParse(form.get("mentions"), []);
        const cleanMentions = Array.from(
          new Set((Array.isArray(mentionsRaw) ? mentionsRaw : []).map((m) => String(m).trim()).filter(Boolean))
        ).slice(0, 20);
        const nextDeadline = normalizeOptionalIso(form.get("deadlineAt"));
        const nextPublish = normalizeOptionalIso(form.get("publishAt"));
        const nextExpires = normalizeOptionalIso(form.get("expiresAt"));
        const nextPollQuestion = String(form.get("pollQuestion") || "").trim().slice(0, 200);
        const nextPollMulti = form.get("pollMulti") === "true" || form.get("pollMulti") === "1" ? 1 : 0;
        const pollOptionsRaw = safeJsonParse(form.get("pollOptions"), []);
        let nextPollOptions = [];
        if (nextPollQuestion) {
          nextPollOptions = (Array.isArray(pollOptionsRaw) ? pollOptionsRaw : [])
            .map((o) => (typeof o === "string" ? o.trim() : String(o?.text || "").trim()))
            .filter(Boolean)
            .slice(0, 8)
            .map((optText, idx) => ({ id: "opt_" + (idx + 1), text: optText.slice(0, 120) }));
          if (nextPollOptions.length < 2) {
            return json({ ok: false, error: "La encuesta necesita al menos 2 opciones válidas." }, 400, cors);
          }
        }

        let mediaR2Key = existing.media_r2_key;
        let mediaName = existing.media_name || "";
        let mediaMime = existing.media_mime || "";
        let mediaSize = existing.media_size || 0;

        const removeMedia = form.get("removeMedia") === "true" || form.get("removeMedia") === "1";
        const newMediaFile = form.get("media");
        const hasNewFile = newMediaFile && typeof newMediaFile !== "string" && newMediaFile.size > 0;

        if ((removeMedia || hasNewFile) && existing.media_r2_key) {
          await env.FILES.delete(existing.media_r2_key).catch(() => {});
          mediaR2Key = null;
          mediaName = "";
          mediaMime = "";
          mediaSize = 0;
        }

        if (hasNewFile) {
          if (newMediaFile.size > MAX_UPLOAD_BYTES) {
            return json({ ok: false, error: "El archivo multimedia supera el límite de 25 MB." }, 400, cors);
          }
          const safeName = sanitizeFileName(newMediaFile.name);
          mediaR2Key = "announcements/" + annId + "/" + Date.now() + "_" + safeName;
          mediaName = safeName;
          mediaMime = newMediaFile.type || "application/octet-stream";
          mediaSize = newMediaFile.size;
          await env.FILES.put(mediaR2Key, await newMediaFile.arrayBuffer(), {
            httpMetadata: { contentType: mediaMime },
            customMetadata: { uploadedBy: authUser.email, announcementId: annId },
          });
        }

        const nowIso = new Date().toISOString();
        await env.DB.prepare(
          "UPDATE announcements SET title = ?, body = ?, priority = ?, pinned = ?, links_json = ?, mentions_json = ?, media_r2_key = ?, media_name = ?, media_mime = ?, media_size = ?, deadline_at = ?, publish_at = ?, expires_at = ?, poll_question = ?, poll_multi = ?, poll_options_json = ?, updated_at = ? WHERE id = ?"
        )
          .bind(
            nextTitle, nextBody, nextPriority, nextPinned,
            JSON.stringify(cleanLinks), JSON.stringify(cleanMentions),
            mediaR2Key, mediaName, mediaMime, mediaSize,
            nextDeadline, nextPublish, nextExpires,
            nextPollQuestion, nextPollMulti, JSON.stringify(nextPollOptions),
            nowIso, annId
          )
          .run();

        if (!nextPollQuestion) {
          await env.DB.prepare("DELETE FROM announcement_poll_votes WHERE announcement_id = ?").bind(annId).run();
        } else {
          const validIds = new Set(nextPollOptions.map((o) => o.id));
          const curVotes = await env.DB.prepare("SELECT DISTINCT option_id FROM announcement_poll_votes WHERE announcement_id = ?").bind(annId).all();
          for (const v of curVotes.results || []) {
            if (!validIds.has(v.option_id)) {
              await env.DB.prepare("DELETE FROM announcement_poll_votes WHERE announcement_id = ? AND option_id = ?").bind(annId, v.option_id).run();
            }
          }
        }

        await logAudit(env, authUser, {
          action: "announcement_updated",
          category: "operations",
          targetLabel: nextTitle,
          details: "Anuncio editado",
        });

        const updatedRow = await env.DB.prepare("SELECT * FROM announcements WHERE id = ? LIMIT 1").bind(annId).first();
        const { announcements } = await enrichAnnouncements(env, [updatedRow], authUser, true);
        return json({ ok: true, announcement: announcements[0] || null }, 200, cors);
      } catch (err) {
        console.error(JSON.stringify({ event: "pazionart_ann_patch_error", message: String(err) }));
        return json({ ok: false, error: "No se pudo actualizar el anuncio." }, 500, cors);
      }
    }

    if (request.method === "DELETE" && annMatch) {
      try {
        const authUser = await authenticate(request, env);
        if (!authUser) return json({ ok: false, error: "No autenticado." }, 401, cors);
        if (!authUser.canManageOperations) return json({ ok: false, error: "No autorizado." }, 403, cors);

        const existing = await env.DB.prepare("SELECT title, media_r2_key FROM announcements WHERE id = ? LIMIT 1")
          .bind(annMatch[1])
          .first();
        if (existing?.media_r2_key) {
          await env.FILES.delete(existing.media_r2_key).catch(() => {});
        }
        await env.DB.prepare("DELETE FROM announcement_poll_votes WHERE announcement_id = ?").bind(annMatch[1]).run();
        await env.DB.prepare("DELETE FROM announcement_reads WHERE announcement_id = ?").bind(annMatch[1]).run();
        await env.DB.prepare("DELETE FROM announcements WHERE id = ?").bind(annMatch[1]).run();

        if (existing) {
          await logAudit(env, authUser, {
            action: "announcement_deleted",
            category: "operations",
            targetLabel: existing.title,
            details: "Anuncio eliminado",
          });
        }
        return json({ ok: true }, 200, cors);
      } catch (err) {
        console.error(JSON.stringify({ event: "pazionart_ann_delete_error", message: String(err) }));
        return json({ ok: false, error: "No se pudo eliminar el anuncio." }, 500, cors);
      }
    }

    // =========================================================================
    // OPERATIONS (Tasks & Shifts)
    // =========================================================================
    if (request.method === "GET" && url.pathname === "/api/operations") {
      try {
        const authUser = await authenticate(request, env);
        if (!authUser) return json({ ok: false, error: "No autenticado." }, 401, cors);

        const [tasksRes, shiftsRes, annRes] = await Promise.all([
          authUser.canManageOperations
            ? env.DB.prepare("SELECT t.*, u.name AS assignee_name FROM tasks t LEFT JOIN users u ON u.id = t.assignee_id ORDER BY CASE t.status WHEN 'en_progreso' THEN 0 WHEN 'pendiente' THEN 1 ELSE 2 END, CASE t.priority WHEN 'alta' THEN 0 WHEN 'media' THEN 1 ELSE 2 END, t.created_at DESC").all()
            : env.DB.prepare("SELECT t.*, u.name AS assignee_name FROM tasks t LEFT JOIN users u ON u.id = t.assignee_id WHERE t.assignee_id = ? OR t.assignee_id IS NULL ORDER BY CASE t.status WHEN 'en_progreso' THEN 0 WHEN 'pendiente' THEN 1 ELSE 2 END, CASE t.priority WHEN 'alta' THEN 0 WHEN 'media' THEN 1 ELSE 2 END, t.created_at DESC").bind(authUser.id).all(),
          env.DB.prepare("SELECT s.*, u.name AS user_name, u.email AS user_email FROM shifts s LEFT JOIN users u ON u.id = s.user_id ORDER BY s.shift_date ASC, s.start_time ASC").all(),
          env.DB.prepare("SELECT * FROM announcements ORDER BY pinned DESC, created_at DESC LIMIT 40").all(),
        ]);

        const { announcements } = await enrichAnnouncements(
          env,
          annRes.results || [],
          authUser,
          Boolean(authUser.canManageOperations)
        );

        return json({
          ok: true,
          tasks: tasksRes.results || [],
          shifts: shiftsRes.results || [],
          announcements,
        }, 200, cors);
      } catch (err) {
        console.error(JSON.stringify({ event: "pazionart_ops_get_error", message: String(err) }));
        return json({ ok: false, error: "Error cargando operación diaria." }, 500, cors);
      }
    }

    if (request.method === "POST" && url.pathname === "/api/tasks") {
      try {
        const authUser = await authenticate(request, env);
        if (!authUser) return json({ ok: false, error: "No autenticado." }, 401, cors);
        if (!authUser.canManageOperations) return json({ ok: false, error: "Solo Sandra o Sergio pueden crear tareas." }, 403, cors);

        const body = await request.json().catch(() => null);
        const title = String(body?.title || "").trim().slice(0, 140);
        const description = String(body?.description || "").trim().slice(0, 600);
        const area = ["chalets", "restaurante", "recepcion", "redes", "mantenimiento", "general"].includes(body?.area) ? body.area : "general";
        const priority = ["alta", "media", "baja"].includes(body?.priority) ? body.priority : "media";
        const assigneeId = body?.assigneeId ? String(body.assigneeId).trim() : null;
        const dueDate = body?.dueDate ? String(body.dueDate).trim().slice(0, 20) : null;

        if (!title) return json({ ok: false, error: "Escribe el título de la tarea." }, 400, cors);

        const nowIso = new Date().toISOString();
        const id = makeId("tsk");
        await env.DB.prepare(
          "INSERT INTO tasks (id, title, description, area, priority, status, assignee_id, due_date, created_by, created_at, updated_at) VALUES (?, ?, ?, ?, ?, 'pendiente', ?, ?, ?, ?, ?)"
        )
          .bind(id, title, description, area, priority, assigneeId, dueDate, authUser.id, nowIso, nowIso)
          .run();

        await logAudit(env, authUser, {
          action: "task_created",
          category: "operations",
          targetLabel: title,
          details: "Área: " + area + " · Prioridad: " + priority,
        });

        return json({ ok: true, id }, 201, cors);
      } catch (err) {
        console.error(JSON.stringify({ event: "pazionart_task_create_error", message: String(err) }));
        return json({ ok: false, error: "No se pudo crear la tarea." }, 500, cors);
      }
    }

    const taskMatch = url.pathname.match(/^\/api\/tasks\/([A-Za-z0-9_-]+)$/);
    if (request.method === "PATCH" && taskMatch) {
      try {
        const authUser = await authenticate(request, env);
        if (!authUser) return json({ ok: false, error: "No autenticado." }, 401, cors);

        const taskId = taskMatch[1];
        const existing = await env.DB.prepare("SELECT * FROM tasks WHERE id = ? LIMIT 1").bind(taskId).first();
        if (!existing) return json({ ok: false, error: "Tarea no encontrada." }, 404, cors);

        const body = await request.json().catch(() => null);
        const nextStatus = ["pendiente", "en_progreso", "completada"].includes(body?.status) ? body.status : existing.status;

        if (!authUser.canManageOperations) {
          if (existing.assignee_id && existing.assignee_id !== authUser.id) {
            return json({ ok: false, error: "Solo puedes actualizar tus tareas asignadas." }, 403, cors);
          }
          await env.DB.prepare("UPDATE tasks SET status = ?, updated_at = ? WHERE id = ?")
            .bind(nextStatus, new Date().toISOString(), taskId)
            .run();
        } else {
          const nextTitle = body?.title !== undefined ? String(body.title).trim().slice(0, 140) : existing.title;
          const nextDesc = body?.description !== undefined ? String(body.description).trim().slice(0, 600) : existing.description;
          const nextArea = ["chalets", "restaurante", "recepcion", "redes", "mantenimiento", "general"].includes(body?.area) ? body.area : existing.area;
          const nextPriority = ["alta", "media", "baja"].includes(body?.priority) ? body.priority : existing.priority;
          const nextAssignee = body?.assigneeId !== undefined ? (body.assigneeId || null) : existing.assignee_id;
          const nextDue = body?.dueDate !== undefined ? (body.dueDate || null) : existing.due_date;

          await env.DB.prepare(
            "UPDATE tasks SET title = ?, description = ?, area = ?, priority = ?, status = ?, assignee_id = ?, due_date = ?, updated_at = ? WHERE id = ?"
          )
            .bind(nextTitle || existing.title, nextDesc, nextArea, nextPriority, nextStatus, nextAssignee, nextDue, new Date().toISOString(), taskId)
            .run();
        }

        await logAudit(env, authUser, {
          action: "task_updated",
          category: "operations",
          targetLabel: existing.title,
          details: "Estado: " + nextStatus,
        });

        return json({ ok: true }, 200, cors);
      } catch (err) {
        console.error(JSON.stringify({ event: "pazionart_task_patch_error", message: String(err) }));
        return json({ ok: false, error: "No se pudo actualizar la tarea." }, 500, cors);
      }
    }

    if (request.method === "DELETE" && taskMatch) {
      try {
        const authUser = await authenticate(request, env);
        if (!authUser) return json({ ok: false, error: "No autenticado." }, 401, cors);
        if (!authUser.canManageOperations) return json({ ok: false, error: "No autorizado." }, 403, cors);

        const taskId = taskMatch[1];
        const existing = await env.DB.prepare("SELECT title FROM tasks WHERE id = ? LIMIT 1").bind(taskId).first();
        if (!existing) return json({ ok: false, error: "Tarea no encontrada." }, 404, cors);

        await env.DB.prepare("DELETE FROM tasks WHERE id = ?").bind(taskId).run();
        await logAudit(env, authUser, {
          action: "task_deleted",
          category: "operations",
          targetLabel: existing.title,
          details: "Tarea eliminada",
        });

        return json({ ok: true }, 200, cors);
      } catch (err) {
        console.error(JSON.stringify({ event: "pazionart_task_delete_error", message: String(err) }));
        return json({ ok: false, error: "No se pudo eliminar la tarea." }, 500, cors);
      }
    }

    if (request.method === "POST" && url.pathname === "/api/shifts") {
      try {
        const authUser = await authenticate(request, env);
        if (!authUser) return json({ ok: false, error: "No autenticado." }, 401, cors);
        if (!authUser.canManageOperations) return json({ ok: false, error: "Solo Sandra o Sergio pueden programar turnos." }, 403, cors);

        const body = await request.json().catch(() => null);
        const userId = String(body?.userId || "").trim();
        const shiftDate = String(body?.shiftDate || "").trim().slice(0, 20);
        const startTime = String(body?.startTime || "08:00").trim().slice(0, 10);
        const endTime = String(body?.endTime || "17:00").trim().slice(0, 10);
        const area = ["chalets", "restaurante", "recepcion", "redes", "general"].includes(body?.area) ? body.area : "general";
        const notes = String(body?.notes || "").trim().slice(0, 300);

        if (!userId || !shiftDate) return json({ ok: false, error: "Selecciona integrante y fecha del turno." }, 400, cors);

        const member = await env.DB.prepare("SELECT name FROM users WHERE id = ? LIMIT 1").bind(userId).first();
        if (!member) return json({ ok: false, error: "Integrante no encontrado." }, 404, cors);

        const id = makeId("shf");
        await env.DB.prepare(
          "INSERT INTO shifts (id, user_id, shift_date, start_time, end_time, area, notes, created_by, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)"
        )
          .bind(id, userId, shiftDate, startTime, endTime, area, notes, authUser.id, new Date().toISOString())
          .run();

        await logAudit(env, authUser, {
          action: "shift_created",
          category: "operations",
          targetLabel: member.name + " · " + shiftDate,
          details: startTime + "–" + endTime + " (" + area + ")",
        });

        return json({ ok: true, id }, 201, cors);
      } catch (err) {
        console.error(JSON.stringify({ event: "pazionart_shift_create_error", message: String(err) }));
        return json({ ok: false, error: "No se pudo crear el turno." }, 500, cors);
      }
    }

    const shiftMatch = url.pathname.match(/^\/api\/shifts\/([A-Za-z0-9_-]+)$/);
    if (request.method === "DELETE" && shiftMatch) {
      try {
        const authUser = await authenticate(request, env);
        if (!authUser) return json({ ok: false, error: "No autenticado." }, 401, cors);
        if (!authUser.canManageOperations) return json({ ok: false, error: "No autorizado." }, 403, cors);

        await env.DB.prepare("DELETE FROM shifts WHERE id = ?").bind(shiftMatch[1]).run();
        return json({ ok: true }, 200, cors);
      } catch (err) {
        console.error(JSON.stringify({ event: "pazionart_shift_delete_error", message: String(err) }));
        return json({ ok: false, error: "No se pudo eliminar el turno." }, 500, cors);
      }
    }

    // RESERVATIONS
    if (request.method === "GET" && url.pathname === "/api/reservations") {
      try {
        const authUser = await authenticate(request, env);
        if (!authUser) return json({ ok: false, error: "No autenticado." }, 401, cors);
        const res = await env.DB.prepare("SELECT * FROM reservations ORDER BY check_in DESC, created_at DESC LIMIT 200").all();
        return json({ ok: true, reservations: res.results || [] }, 200, cors);
      } catch (err) {
        console.error(JSON.stringify({ event: "pazionart_res_get_error", message: String(err) }));
        return json({ ok: false, error: "Error cargando reservas." }, 500, cors);
      }
    }

    if (request.method === "POST" && url.pathname === "/api/reservations") {
      try {
        const authUser = await authenticate(request, env);
        if (!authUser) return json({ ok: false, error: "No autenticado." }, 401, cors);
        if (!authUser.canManageReservations) return json({ ok: false, error: "Solo Sandra o Sergio pueden registrar reservas." }, 403, cors);

        const body = await request.json().catch(() => null);
        const type = body?.type === "restaurante" ? "restaurante" : "chalet";
        const spaceName = String(body?.spaceName || "").trim().slice(0, 80);
        const guestName = String(body?.guestName || "").trim().slice(0, 120);
        const guestContact = String(body?.guestContact || "").trim().slice(0, 120);
        const guestsCount = Math.max(1, Math.min(80, Number(body?.guestsCount) || 2));
        const checkIn = String(body?.checkIn || "").trim().slice(0, 20);
        const checkOut = body?.checkOut ? String(body.checkOut).trim().slice(0, 20) : null;
        const timeSlot = String(body?.timeSlot || "").trim().slice(0, 40);
        const source = ["directo", "airbnb", "booking", "whatsapp", "instagram"].includes(body?.source) ? body.source : "directo";
        const status = ["pendiente", "confirmada", "check_in", "check_out", "cancelada"].includes(body?.status) ? body.status : "confirmada";
        const totalCop = Math.max(0, Math.round(Number(body?.totalCop) || 0));
        const notes = String(body?.notes || "").trim().slice(0, 600);

        if (!spaceName || !guestName || !checkIn) return json({ ok: false, error: "Completa espacio, nombre del huésped y fecha." }, 400, cors);

        const nowIso = new Date().toISOString();
        const id = makeId("rsv");
        await env.DB.prepare(
          "INSERT INTO reservations (id, type, space_name, guest_name, guest_contact, guests_count, check_in, check_out, time_slot, source, status, total_cop, notes, created_by, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)"
        )
          .bind(id, type, spaceName, guestName, guestContact, guestsCount, checkIn, checkOut, timeSlot, source, status, totalCop, notes, authUser.id, nowIso, nowIso)
          .run();

        await logAudit(env, authUser, {
          action: "reservation_created",
          category: "reservations",
          targetLabel: spaceName + " · " + guestName,
          details: checkIn + (checkOut ? " a " + checkOut : "") + (timeSlot ? " (" + timeSlot + ")" : "") + " · " + source,
        });

        return json({ ok: true, id }, 201, cors);
      } catch (err) {
        console.error(JSON.stringify({ event: "pazionart_res_create_error", message: String(err) }));
        return json({ ok: false, error: "No se pudo guardar la reserva." }, 500, cors);
      }
    }

    const resMatch = url.pathname.match(/^\/api\/reservations\/([A-Za-z0-9_-]+)$/);
    if (request.method === "PATCH" && resMatch) {
      try {
        const authUser = await authenticate(request, env);
        if (!authUser) return json({ ok: false, error: "No autenticado." }, 401, cors);
        if (!authUser.canManageReservations) return json({ ok: false, error: "No autorizado." }, 403, cors);

        const id = resMatch[1];
        const existing = await env.DB.prepare("SELECT * FROM reservations WHERE id = ? LIMIT 1").bind(id).first();
        if (!existing) return json({ ok: false, error: "Reserva no encontrada." }, 404, cors);

        const body = await request.json().catch(() => null);
        const nextStatus = ["pendiente", "confirmada", "check_in", "check_out", "cancelada"].includes(body?.status) ? body.status : existing.status;
        const nextSpace = body?.spaceName !== undefined ? String(body.spaceName).trim().slice(0, 80) : existing.space_name;
        const nextGuest = body?.guestName !== undefined ? String(body.guestName).trim().slice(0, 120) : existing.guest_name;
        const nextContact = body?.guestContact !== undefined ? String(body.guestContact).trim().slice(0, 120) : existing.guest_contact;
        const nextGuests = body?.guestsCount !== undefined ? Math.max(1, Math.min(80, Number(body.guestsCount) || existing.guests_count)) : existing.guests_count;
        const nextCheckIn = body?.checkIn !== undefined ? String(body.checkIn).trim().slice(0, 20) : existing.check_in;
        const nextCheckOut = body?.checkOut !== undefined ? (body.checkOut || null) : existing.check_out;
        const nextTimeSlot = body?.timeSlot !== undefined ? String(body.timeSlot).trim().slice(0, 40) : existing.time_slot;
        const nextSource = ["directo", "airbnb", "booking", "whatsapp", "instagram"].includes(body?.source) ? body.source : existing.source;
        const nextTotal = body?.totalCop !== undefined ? Math.max(0, Math.round(Number(body.totalCop) || 0)) : existing.total_cop;
        const nextNotes = body?.notes !== undefined ? String(body.notes).trim().slice(0, 600) : existing.notes;

        await env.DB.prepare(
          "UPDATE reservations SET space_name = ?, guest_name = ?, guest_contact = ?, guests_count = ?, check_in = ?, check_out = ?, time_slot = ?, source = ?, status = ?, total_cop = ?, notes = ?, updated_at = ? WHERE id = ?"
        )
          .bind(nextSpace, nextGuest, nextContact, nextGuests, nextCheckIn, nextCheckOut, nextTimeSlot, nextSource, nextStatus, nextTotal, nextNotes, new Date().toISOString(), id)
          .run();

        await logAudit(env, authUser, {
          action: "reservation_updated",
          category: "reservations",
          targetLabel: nextSpace + " · " + nextGuest,
          details: "Estado: " + nextStatus,
        });

        return json({ ok: true }, 200, cors);
      } catch (err) {
        console.error(JSON.stringify({ event: "pazionart_res_patch_error", message: String(err) }));
        return json({ ok: false, error: "No se pudo actualizar la reserva." }, 500, cors);
      }
    }

    if (request.method === "DELETE" && resMatch) {
      try {
        const authUser = await authenticate(request, env);
        if (!authUser) return json({ ok: false, error: "No autenticado." }, 401, cors);
        if (!authUser.canManageReservations) return json({ ok: false, error: "No autorizado." }, 403, cors);

        const existing = await env.DB.prepare("SELECT space_name, guest_name FROM reservations WHERE id = ? LIMIT 1").bind(resMatch[1]).first();
        if (!existing) return json({ ok: false, error: "Reserva no encontrada." }, 404, cors);

        await env.DB.prepare("DELETE FROM reservations WHERE id = ?").bind(resMatch[1]).run();
        await logAudit(env, authUser, {
          action: "reservation_deleted",
          category: "reservations",
          targetLabel: existing.space_name + " · " + existing.guest_name,
          details: "Reserva eliminada",
        });

        return json({ ok: true }, 200, cors);
      } catch (err) {
        console.error(JSON.stringify({ event: "pazionart_res_delete_error", message: String(err) }));
        return json({ ok: false, error: "No se pudo eliminar la reserva." }, 500, cors);
      }
    }

    // LIBRARY
    if (request.method === "GET" && url.pathname === "/api/library") {
      try {
        const authUser = await authenticate(request, env);
        if (!authUser) return json({ ok: false, error: "No autenticado." }, 401, cors);
        const res = await env.DB.prepare("SELECT * FROM library_files ORDER BY created_at DESC LIMIT 200").all();
        return json({ ok: true, files: res.results || [] }, 200, cors);
      } catch (err) {
        console.error(JSON.stringify({ event: "pazionart_lib_get_error", message: String(err) }));
        return json({ ok: false, error: "Error cargando la biblioteca." }, 500, cors);
      }
    }

    if (request.method === "POST" && url.pathname === "/api/library") {
      try {
        const authUser = await authenticate(request, env);
        if (!authUser) return json({ ok: false, error: "No autenticado." }, 401, cors);
        if (!authUser.canManageLibrary) return json({ ok: false, error: "Solo Sandra o Sergio pueden subir archivos." }, 403, cors);

        const contentType = request.headers.get("Content-Type") || "";
        const id = makeId("lib");
        const nowIso = new Date().toISOString();

        if (contentType.includes("multipart/form-data")) {
          const form = await request.formData();
          const file = form.get("file");
          const title = String(form.get("title") || "").trim().slice(0, 140);
          const description = String(form.get("description") || "").trim().slice(0, 500);
          const rawCategory = String(form.get("category") || "manuales");
          const category = ["manuales", "brandbook", "formatos", "politicas", "fotos"].includes(rawCategory) ? rawCategory : "manuales";

          if (!file || typeof file === "string") return json({ ok: false, error: "Adjunta un archivo para subir." }, 400, cors);
          if (file.size > MAX_UPLOAD_BYTES) return json({ ok: false, error: "El archivo supera el límite de 25 MB." }, 400, cors);

          const safeName = sanitizeFileName(file.name);
          const r2Key = "library/" + id + "/" + safeName;
          const mimeType = file.type || "application/octet-stream";

          await env.FILES.put(r2Key, await file.arrayBuffer(), {
            httpMetadata: { contentType: mimeType },
            customMetadata: { uploadedBy: authUser.email, originalName: safeName },
          });

          const finalTitle = title || file.name.slice(0, 140);
          await env.DB.prepare(
            "INSERT INTO library_files (id, title, description, category, storage_type, r2_key, external_url, file_name, mime_type, size_bytes, uploaded_by, uploaded_by_name, created_at) VALUES (?, ?, ?, ?, 'r2', ?, NULL, ?, ?, ?, ?, ?, ?)"
          )
            .bind(id, finalTitle, description, category, r2Key, safeName, mimeType, file.size, authUser.id, authUser.name, nowIso)
            .run();

          await logAudit(env, authUser, {
            action: "file_uploaded",
            category: "library",
            targetLabel: finalTitle,
            details: category + " · " + Math.round(file.size / 1024) + " KB",
          });

          return json({ ok: true, id }, 201, cors);
        }

        const body = await request.json().catch(() => null);
        const title = String(body?.title || "").trim().slice(0, 140);
        const description = String(body?.description || "").trim().slice(0, 500);
        const category = ["manuales", "brandbook", "formatos", "politicas", "fotos"].includes(body?.category) ? body.category : "manuales";
        const externalUrl = String(body?.externalUrl || "").trim();

        if (!title || !isSafeHttpUrl(externalUrl)) return json({ ok: false, error: "Ingresa un título y un enlace válido (https://)." }, 400, cors);

        await env.DB.prepare(
          "INSERT INTO library_files (id, title, description, category, storage_type, r2_key, external_url, file_name, mime_type, size_bytes, uploaded_by, uploaded_by_name, created_at) VALUES (?, ?, ?, ?, 'link', NULL, ?, '', 'text/uri-list', 0, ?, ?, ?)"
        )
          .bind(id, title, description, category, externalUrl, authUser.id, authUser.name, nowIso)
          .run();

        await logAudit(env, authUser, {
          action: "file_uploaded",
          category: "library",
          targetLabel: title,
          details: "Enlace externo · " + category,
        });

        return json({ ok: true, id }, 201, cors);
      } catch (err) {
        console.error(JSON.stringify({ event: "pazionart_lib_upload_error", message: String(err) }));
        return json({ ok: false, error: "No se pudo guardar el documento." }, 500, cors);
      }
    }

    const libDownloadMatch = url.pathname.match(/^\/api\/library\/([A-Za-z0-9_-]+)\/download$/);
    if (request.method === "GET" && libDownloadMatch) {
      try {
        const authUser = await authenticate(request, env);
        if (!authUser) return json({ ok: false, error: "No autenticado." }, 401, cors);

        const row = await env.DB.prepare("SELECT * FROM library_files WHERE id = ? LIMIT 1").bind(libDownloadMatch[1]).first();
        if (!row || row.storage_type !== "r2" || !row.r2_key) return json({ ok: false, error: "Archivo no encontrado." }, 404, cors);

        const obj = await env.FILES.get(row.r2_key);
        if (!obj) return json({ ok: false, error: "Archivo no disponible en almacenamiento." }, 404, cors);

        const asDownload = url.searchParams.get("download") === "1";
        const disposition = asDownload ? "attachment" : "inline";
        const safeName = sanitizeFileName(row.file_name || "documento");

        return new Response(obj.body, {
          status: 200,
          headers: {
            ...cors,
            "Content-Type": row.mime_type || obj.httpMetadata?.contentType || "application/octet-stream",
            "Content-Disposition": disposition + '; filename="' + safeName + '"',
            "Cache-Control": "private, max-age=300",
          },
        });
      } catch (err) {
        console.error(JSON.stringify({ event: "pazionart_lib_download_error", message: String(err) }));
        return json({ ok: false, error: "No se pudo descargar el archivo." }, 500, cors);
      }
    }

    const libMatch = url.pathname.match(/^\/api\/library\/([A-Za-z0-9_-]+)$/);
    if (request.method === "DELETE" && libMatch) {
      try {
        const authUser = await authenticate(request, env);
        if (!authUser) return json({ ok: false, error: "No autenticado." }, 401, cors);
        if (!authUser.canManageLibrary) return json({ ok: false, error: "No autorizado." }, 403, cors);

        const row = await env.DB.prepare("SELECT * FROM library_files WHERE id = ? LIMIT 1").bind(libMatch[1]).first();
        if (!row) return json({ ok: false, error: "Documento no encontrado." }, 404, cors);

        if (row.r2_key) await env.FILES.delete(row.r2_key).catch(() => {});
        await env.DB.prepare("DELETE FROM library_files WHERE id = ?").bind(libMatch[1]).run();

        await logAudit(env, authUser, {
          action: "file_deleted",
          category: "library",
          targetLabel: row.title,
          details: "Documento eliminado de la biblioteca",
        });

        return json({ ok: true }, 200, cors);
      } catch (err) {
        console.error(JSON.stringify({ event: "pazionart_lib_delete_error", message: String(err) }));
        return json({ ok: false, error: "No se pudo eliminar el documento." }, 500, cors);
      }
    }

    // AUDIT
    if (request.method === "GET" && url.pathname === "/api/audit") {
      try {
        const authUser = await authenticate(request, env);
        if (!authUser) return json({ ok: false, error: "No autenticado." }, 401, cors);

        const category = url.searchParams.get("category");
        let res;
        if (authUser.canViewFullAudit) {
          if (category && category !== "all") {
            res = await env.DB.prepare("SELECT * FROM audit_logs WHERE category = ? ORDER BY created_at DESC LIMIT 150").bind(category).all();
          } else {
            res = await env.DB.prepare("SELECT * FROM audit_logs ORDER BY created_at DESC LIMIT 150").all();
          }
        } else if (authUser.canViewTeamAudit) {
          if (category && category !== "all") {
            res = await env.DB.prepare(
              "SELECT * FROM audit_logs WHERE category = ? AND (category IN ('operations', 'reservations', 'library') OR actor_id = ?) ORDER BY created_at DESC LIMIT 150"
            ).bind(category, authUser.id).all();
          } else {
            res = await env.DB.prepare(
              "SELECT * FROM audit_logs WHERE category IN ('operations', 'reservations', 'library') OR actor_id = ? ORDER BY created_at DESC LIMIT 150"
            ).bind(authUser.id).all();
          }
        } else {
          res = await env.DB.prepare("SELECT * FROM audit_logs WHERE actor_id = ? ORDER BY created_at DESC LIMIT 100")
            .bind(authUser.id)
            .all();
        }

        return json({ ok: true, logs: res.results || [] }, 200, cors);
      } catch (err) {
        console.error(JSON.stringify({ event: "pazionart_audit_error", message: String(err) }));
        return json({ ok: false, error: "Error cargando la bitácora." }, 500, cors);
      }
    }

    // Inscritos de la Cena bajo las estrellas: solo el equipo (sesión iniciada).
    // Los datos viven en la D1 "cena-estrellas-registros" (binding REGISTROS_DB, solo lectura aquí).
    if (request.method === "GET" && url.pathname === "/api/cena/registros") {
      try {
        const authUser = await authenticate(request, env);
        if (!authUser) return json({ ok: false, error: "No autenticado." }, 401, cors);
        if (!env.REGISTROS_DB) return json({ ok: false, error: "La base de inscritos no está conectada." }, 503, cors);

        const res = await env.REGISTROS_DB.prepare(
          `SELECT id, created_at, full_name, phone, email, city, participation_types, participation_other,
                  company_name, company_role, company_supports, company_support_other,
                  volunteer_areas, volunteer_area_other, participate_again, contact_preference,
                  comments, data_consent, photo_consent, source
           FROM registros ORDER BY created_at DESC LIMIT 5000`
        ).all();
        const registros = (res.results || []).map((r) => ({
          ...r,
          data_consent: Boolean(r.data_consent),
          photo_consent: Boolean(r.photo_consent),
        }));

        await logAudit(env, authUser, {
          action: "cena_registros_view",
          category: "cena",
          targetLabel: "Inscritos Cena bajo las estrellas",
          details: `Consultó ${registros.length} inscritos`,
        });

        return json({ ok: true, registros }, 200, cors);
      } catch (err) {
        console.error(JSON.stringify({ event: "pazionart_cena_registros_error", message: String(err) }));
        return json({ ok: false, error: "Error cargando los inscritos." }, 500, cors);
      }
    }

    if (request.method === "POST" && url.pathname === "/api/logout") {
      try {
        const authUser = await authenticate(request, env);
        const token = extractBearer(request);
        if (authUser) {
          await logAudit(env, authUser, {
            action: "logout",
            category: "auth",
            targetLabel: "Intranet Pazionart",
            details: "Cerró sesión",
          });
        }
        if (token) {
          const tokenHash = await sha256Hex(token);
          await env.DB.prepare("DELETE FROM sessions WHERE token_hash = ?").bind(tokenHash).run();
        }
        return json({ ok: true }, 200, cors);
      } catch {
        return json({ ok: true }, 200, cors);
      }
    }

    return json({ ok: false, error: "Not found" }, 404, cors);
  },
};
