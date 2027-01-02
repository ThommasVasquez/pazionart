// Rescate con Intranet®: recuperar el acceso de Seguridad informática cuando se pierden o se roban los equipos.
//   1. Desde cualquier equipo se pide en /rescate. Pedirlo no da nada.
//   2. ENERGYSOFTmedia® comprueba la solicitud por fuera y la aprueba con su clave maestra, que firma la aprobación.
//      Aquí solo se comprueba esa firma: ni el servidor ni una sesión de la intranet pueden aprobar.
//   3. Pasan 24 horas con aviso a Dirección y a Seguridad informática, que pueden cancelarlo.
//   4. El equipo que lo pidió, y solo ese, recibe las llaves, pone contraseñas nuevas y queda como el único reconocido.
import { cerrarReto, firmaValida, numeroDe } from "../../src/lib/sello.ts";
import { cleanLock, lockOf, validLock } from "./copias.js";

const WAIT_H = 24;
const PENDING_DAYS = 7;
const FINISH_DAYS = 7;
const SIGN_MIN = 5;
const INTRANET = { id: null, name: "Intranet®", email: "ENERGYSOFTmedia®" };
const after = (ms) => new Date(Date.now() + ms).toISOString();

/** Lo que se firma: la acción completa, para que una firma no sirva para otra cosa. */
const signed = (accion, b) => ["pz-rescate", accion, b.ts, b.id || "", b.pub || "", b.robo ? "robo" : "", b.entrega || "", b.notas || ""].join("|");

export async function handleRescue(request, env, url, cors, D) {
  const headers = { ...cors, "Cache-Control": "private, no-store" };
  const json = (data, status = 200) => D.json(data, status, headers);
  const fail = (error, status = 400) => json({ ok: false, error }, status);
  if (env.GUEST_MODE) return fail("No disponible en la muestra.", 403);
  const route = request.method + " " + url.pathname.slice("/api/rescate/".length);
  const now = new Date().toISOString();
  const body = async () => (await request.json().catch(() => null)) || {};
  const audit = (actor, action, targetLabel, details = "") => D.logAudit(env, actor, { action, category: "security", targetLabel, details });
  const people = async () => {
    const all = (await env.DB.prepare("SELECT id, name, email, role FROM users WHERE disabled = 0").all()).results || [];
    return { owner: all.find((u) => D.isOwner(u)) || null, heads: all.filter((u) => D.isOwner(u) || D.isHead(u)) };
  };
  const tell = async (n) => D.notifyUsers(env, INTRANET, (await people()).heads.map((u) => u.id), { kind: "system", section: "overview", ...n });
  const expire = () => env.DB.prepare("UPDATE security_rescues SET status = 'vencida', delivery = NULL, closed_at = ?1 WHERE (status = 'pedida' AND created_at < ?2) OR (status = 'aprobada' AND ready_at < ?3)")
    .bind(now, after(-PENDING_DAYS * 864e5), after(-FINISH_DAYS * 864e5)).run();

  // ---------- Avisos dentro de la intranet: Dirección y Seguridad informática ----------
  if (route === "GET aviso" || route === "POST cancelar") {
    const user = await D.authenticate(request, env);
    if (!user) return fail("No autenticado.", 401);
    if (!D.isOwner(user) && !D.isHead(user)) return route === "GET aviso" ? json({ ok: true, items: [] }) : fail("No autorizado.", 403);
    await expire();
    if (route === "GET aviso") {
      const r = await env.DB.prepare("SELECT id, status, contact_name AS name, contact_phone AS phone, reason, place, device_label AS device, created_at AS createdAt, ready_at AS readyAt FROM security_rescues WHERE status IN ('pedida', 'aprobada') ORDER BY status, created_at DESC LIMIT 5").all();
      return json({ ok: true, items: r.results || [] });
    }
    const id = String((await body()).id || "");
    const r = await env.DB.prepare("UPDATE security_rescues SET status = 'cancelada', delivery = NULL, closed_at = ?, closed_by = ? WHERE id = ? AND status IN ('pedida', 'aprobada')").bind(now, user.name, id).run();
    if (!r.meta?.changes) return fail("Esa solicitud ya estaba cerrada.", 409);
    await audit(user, "security_rescue_cancelled", "Rescate " + id);
    await tell({ title: "Se canceló el rescate " + id, body: "Lo canceló " + user.name + "." });
    return json({ ok: true });
  }

  const dev = await lockOf(env), R = dev?.lock.rescate;
  if (!R) return fail("El rescate con Intranet® todavía no está activado.", 409);

  // ---------- Quien perdió el acceso ----------
  if (route === "POST solicitar") {
    const b = await body(), meta = D.requestMeta(request);
    const name = String(b.nombre || "").trim().slice(0, 80), phone = String(b.telefono || "").trim().slice(0, 40), reason = String(b.motivo || "").trim().slice(0, 400);
    if (name.length < 3 || phone.replace(/\D/g, "").length < 7) return fail("Escribe tu nombre y un teléfono donde te podamos llamar.");
    if (typeof b.pub !== "string" || b.pub.length !== 88) return fail("La solicitud llegó mal. Recarga la página.");
    const day = after(-864e5);
    const n = await env.DB.prepare("SELECT COUNT(*) AS total, COALESCE(SUM(ip = ?), 0) AS mine FROM security_rescues WHERE created_at > ?").bind(meta.ip || "", day).first();
    if (Number(n?.mine) >= 3 || Number(n?.total) >= 12) return fail("Ya hay varias solicitudes de hoy. Habla directamente con Intranet®.", 429);
    const id = await numeroDe(b.pub).catch(() => "");
    if (!id) return fail("La solicitud llegó mal. Recarga la página.");
    const token = D.b64(crypto.getRandomValues(new Uint8Array(32)));
    const label = D.describeDevice(meta.userAgent, D.deviceHintFrom(request, b.device)), place = D.formatPlace(meta);
    await env.DB.prepare("INSERT INTO security_rescues (id, pub, token_hash, contact_name, contact_phone, reason, device_label, ip, place, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)")
      .bind(id, b.pub, await D.sha256Hex(token), name, phone, reason, label, meta.ip || "", place, now).run();
    await audit({ name, email: "sin sesión" }, "security_rescue_requested", "Rescate " + id, [phone, label, place].filter(Boolean).join(" · "));
    await tell({ title: "Pidieron recuperar el acceso de Seguridad informática", body: name + " · " + place + ". Falta que Intranet® lo verifique. Si no lo reconoces, cancélalo." });
    return json({ ok: true, id, token });
  }
  if (route === "GET estado" || route === "POST terminar" || route === "POST retirar") {
    await expire();
    const r = await env.DB.prepare("SELECT * FROM security_rescues WHERE token_hash = ?").bind(await D.sha256Hex(request.headers.get("X-Rescate") || "-")).first();
    if (!r) return fail("No encontramos esa solicitud.", 404);
    const ready = r.status === "aprobada" && r.ready_at <= now;
    if (route === "GET estado") {
      const out = { ok: true, id: r.id, status: r.status, createdAt: r.created_at, readyAt: r.ready_at, ready, closedBy: r.closed_by || "" };
      if (!ready) return json(out);
      const secret = D.b64(crypto.getRandomValues(new Uint8Array(32)));
      await env.DB.prepare("UPDATE security_rescues SET challenge_hash = ? WHERE id = ?").bind(await D.sha256Hex(secret), r.id).run();
      return json({ ...out, lock: dev.lock, entrega: r.delivery, reto: await cerrarReto(dev.lock, secret) });
    }
    if (route === "POST retirar") {
      await env.DB.prepare("UPDATE security_rescues SET status = 'cancelada', delivery = NULL, closed_at = ?, closed_by = ? WHERE id = ? AND status IN ('pedida', 'aprobada')").bind(now, r.contact_name, r.id).run();
      return json({ ok: true });
    }
    if (!ready) return fail("Todavía no se puede terminar.", 409);
    const b = await body(), lock = b.lock || {};
    if (!r.challenge_hash || (await D.sha256Hex(String(b.respuesta || ""))) !== r.challenge_hash) return fail("Este equipo no pudo demostrar que tiene las llaves. Recarga la página.", 403);
    if (!validLock(lock) || lock.devicePub !== dev.lock.devicePub || lock.passPub !== dev.lock.passPub) return fail("Las llaves llegaron mal. Recarga la página.");
    const password = String(b.password || "");
    if (password.length < 10) return fail("La contraseña de la intranet debe tener al menos 10 caracteres.");
    const deviceKey = D.cleanDeviceKey(b.deviceId), { owner } = await people();
    if (!deviceKey) return fail("No se pudo identificar este equipo. Recarga la página.");
    if (!owner) return fail("La cuenta de Seguridad informática está desactivada. Habla con Dirección.", 409);
    const meta = D.requestMeta(request), label = D.describeDevice(meta.userAgent, D.deviceHintFrom(request, b.device));
    const device = (await D.findDevice(env, owner.id, deviceKey)) || (await D.createDevice(env, owner.id, deviceKey, meta, label, "approved", "rescue"));
    const session = D.toHex(crypto.getRandomValues(new Uint8Array(32))), sec = Math.floor(Date.now() / 1000);
    // Todo o nada. Si la solicitud se canceló o se usó mientras tanto, la primera orden falla y no cambia nada más.
    const done = await env.DB.batch([
      env.DB.prepare("UPDATE security_rescues SET delivery = NULL, challenge_hash = NULL, closed_at = ?1, closed_by = ?2, status = CASE WHEN status = 'aprobada' AND challenge_hash = ?3 THEN 'terminada' ELSE NULL END WHERE id = ?4").bind(now, r.contact_name, r.challenge_hash, r.id),
      ...lockout(env, owner.id, now),
      env.DB.prepare("UPDATE devices SET status = 'approved', decided_at = ?, decided_by = 'Intranet®' WHERE id = ?").bind(now, device.id),
      env.DB.prepare("UPDATE users SET password_hash = ? WHERE id = ?").bind(await D.hashPassword(password), owner.id),
      env.DB.prepare("UPDATE security_device SET device_id = ?, device_label = ?, lock_json = ?, created_at = ? WHERE id = 1").bind(device.id, label, JSON.stringify({ ...cleanLock(lock), rescate: R }), now),
      env.DB.prepare("INSERT INTO sessions (token_hash, user_id, expires_at, created_at, device_id) VALUES (?, ?, ?, ?, ?)").bind(await D.sha256Hex(session), owner.id, sec + D.sessionSeconds, sec, device.id),
      env.DB.prepare("DELETE FROM app_settings WHERE key = ?").bind("lt:user:" + owner.id)
    ]).catch((err) => { if (/NOT NULL/i.test(String(err))) return null; throw err; });
    if (!done) return fail("Esta solicitud ya se cerró.", 409);
    await audit(owner, "security_rescue_done", "Rescate " + r.id, label + " · " + D.formatPlace(meta));
    await tell({ urgent: true, title: "Seguridad informática ya está en un equipo nuevo", body: "Terminó el rescate " + r.id + ": " + label + ". Los equipos anteriores de esa cuenta quedaron bloqueados." });
    return json({ ok: true, token: session });
  }

  // ---------- Intranet® (ENERGYSOFTmedia®) ----------
  // Las partes públicas y la caja cerrada. Sin la clave maestra (160 bits) no sirven de nada.
  if (route === "GET intranet") return json({ ok: true, firma: R.firma, caja: R.caja });
  if (route === "POST intranet/lista" || route === "POST intranet/decidir") {
    const b = await body(), accion = route === "POST intranet/lista" ? "lista" : String(b.accion || "");
    const ts = Number(b.ts) || 0;
    if (Math.abs(Date.now() - ts) > SIGN_MIN * 6e4) return fail("La hora de este equipo no es correcta. Ajústala y vuelve a intentar.", 401);
    if (!["lista", "aprobar", "rechazar", "cancelar"].includes(accion) || !(await firmaValida(R.firma, signed(accion, b), String(b.firma || "")))) return fail("La firma de Intranet® no es válida.", 403);
    await expire();
    if (accion === "lista") {
      const r = await env.DB.prepare("SELECT id, pub, status, contact_name AS name, contact_phone AS phone, reason, device_label AS device, ip, place, notes, created_at AS createdAt, decided_at AS decidedAt, ready_at AS readyAt, closed_at AS closedAt, closed_by AS closedBy FROM security_rescues ORDER BY created_at DESC LIMIT 30").all();
      return json({ ok: true, items: r.results || [], rescate: R });
    }
    const r = await env.DB.prepare("SELECT * FROM security_rescues WHERE id = ?").bind(String(b.id || "")).first();
    if (!r || r.pub !== b.pub) return fail("Esa solicitud no existe.", 404);
    const notes = String(b.notas || "").trim().slice(0, 600);
    if (accion === "aprobar") {
      if (notes.length < 10) return fail("Escribe cómo comprobaste la solicitud.");
      if (typeof b.entrega !== "string" || b.entrega.length < 200 || b.entrega.length > 3000) return fail("Las llaves llegaron mal. Recarga la página.");
      const readyAt = after(WAIT_H * 36e5);
      const u = await env.DB.prepare("UPDATE security_rescues SET status = 'aprobada', stolen = ?, notes = ?, delivery = ?, decided_at = ?, ready_at = ? WHERE id = ? AND status = 'pedida' AND NOT EXISTS (SELECT 1 FROM security_rescues WHERE status = 'aprobada')").bind(b.robo ? 1 : 0, notes, b.entrega, now, readyAt, r.id).run();
      if (!u.meta?.changes) return fail("Esa solicitud ya se cerró, o hay otra aprobada en espera.", 409);
      if (b.robo) {
        const { owner } = await people();
        if (owner) await env.DB.batch(lockout(env, owner.id, now));
      }
      await audit(INTRANET, "security_rescue_approved", "Rescate " + r.id, (b.robo ? "Equipos anteriores bloqueados. " : "") + notes);
      await tell({ urgent: true, title: "Intranet® aprobó pasar Seguridad informática a otro equipo", body: "Lo pidió " + r.contact_name + " (" + r.contact_phone + "). Se hace en 24 horas. Si no lo reconoces, cancélalo ya en Resumen." });
      return json({ ok: true, readyAt });
    }
    const u = await env.DB.prepare("UPDATE security_rescues SET status = ?, notes = ?, delivery = NULL, closed_at = ?, closed_by = 'Intranet®' WHERE id = ? AND status IN ('pedida', 'aprobada')").bind(accion === "rechazar" ? "rechazada" : "cancelada", notes || r.notes, now, r.id).run();
    if (!u.meta?.changes) return fail("Esa solicitud ya estaba cerrada.", 409);
    await audit(INTRANET, accion === "rechazar" ? "security_rescue_rejected" : "security_rescue_cancelled", "Rescate " + r.id, notes);
    await tell({ title: accion === "rechazar" ? "Intranet® rechazó el rescate " + r.id : "Se canceló el rescate " + r.id, body: notes });
    return json({ ok: true });
  }
  return fail("No encontrado.", 404);
}

/** Saca de la cuenta todos sus equipos: sesiones, entradas en espera, avisos al celular y permisos de copias. */
function lockout(env, userId, now) {
  return [
    env.DB.prepare("UPDATE devices SET status = 'revoked', decided_at = ?, decided_by = 'Intranet®' WHERE user_id = ? AND status <> 'revoked'").bind(now, userId),
    env.DB.prepare("DELETE FROM sessions WHERE user_id = ?").bind(userId),
    env.DB.prepare("DELETE FROM pending_logins WHERE user_id = ?").bind(userId),
    env.DB.prepare("DELETE FROM push_subscriptions WHERE user_id = ?").bind(userId),
    env.DB.prepare("DELETE FROM security_tokens")
  ];
}
