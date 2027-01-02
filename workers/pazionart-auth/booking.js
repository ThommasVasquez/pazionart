// Reservas de Booking: la plataforma no le cobra al huésped, así que llegan «Por confirmar» y alguien
// del equipo le escribe para organizar el pago. Las fechas quedan apartadas desde el principio.
export const CONTACT_LABELS = { "": "sin escribirle", escrito: "ya le escribieron", respondio: "respondió", no_responde: "no responde" };
/** Con cuántos días de anticipación se avisa que una sigue sin confirmar. */
const NOTICE_DAYS = 2;

/** Cambios de seguimiento que trae un PATCH. Devuelve { error } o { stmts, status, details }. */
export function contactChange(env, existing, body, user, nowIso) {
  const out = { stmts: [], status: null, details: "" };
  if (body?.contactStatus !== undefined) {
    if (typeof body.contactStatus !== "string" || !Object.hasOwn(CONTACT_LABELS, body.contactStatus)) return { error: "Elige qué pasó con el huésped." };
    out.stmts.push(env.DB.prepare("UPDATE reservations SET contact_status = ?, contact_at = ?, contact_by = ?, contact_by_name = ? WHERE id = ?").bind(body.contactStatus, nowIso, user.id, user.name, existing.id));
    out.details = " · Huésped: " + CONTACT_LABELS[body.contactStatus];
  }
  if (body?.payOnArrival !== undefined) {
    const on = body.payOnArrival === true;
    out.stmts.push(env.DB.prepare("UPDATE reservations SET pay_on_arrival = ? WHERE id = ?").bind(on ? 1 : 0, existing.id));
    if (on) {
      // Quedar en pagar al llegar es lo que confirma la reserva.
      if (existing.status === "pendiente") out.status = "confirmada";
      out.details += " · Paga al llegar";
    }
  }
  return out;
}

/** Un abono confirma la reserva de Booking que seguía por confirmar. */
export const confirmByPayment = (env, id, nowIso) =>
  env.DB.prepare("UPDATE reservations SET status = 'confirmada', updated_at = ? WHERE id = ? AND source = 'booking' AND status = 'pendiente'").bind(nowIso, id).run();

/** A quién se le avisa: Dirección y quien habla con los huéspedes de Booking. */
export async function bookingPeople(env, D, contactBy = null) {
  const tops = ((await env.DB.prepare("SELECT id FROM users WHERE disabled = 0 AND (role = 'superadmin' OR (email = ? AND role = 'admin'))").bind(D.sergioEmail).all()).results || []).map((u) => u.id);
  const last = contactBy || (await env.DB.prepare("SELECT contact_by FROM reservations WHERE source = 'booking' AND contact_by IS NOT NULL ORDER BY contact_at DESC LIMIT 1").first())?.contact_by;
  return [...tops, last].filter(Boolean);
}

const day = (iso) => new Date(iso + "T12:00:00Z").toLocaleDateString("es-CO", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" }).replace(",", "");

/** Las de Booking que llegan en 2 días o menos y siguen sin confirmar: un solo aviso por reserva. */
export async function remindUnconfirmed(env, D) {
  const today = D.todayBogotaIso(), nowIso = new Date().toISOString();
  const rows = (await env.DB.prepare("SELECT * FROM reservations WHERE source = 'booking' AND type = 'chalet' AND status = 'pendiente' AND unconfirmed_notice_at IS NULL AND check_in BETWEEN ? AND ? LIMIT 20").bind(today, D.addDaysIso(today, NOTICE_DAYS)).all()).results || [];
  for (const r of rows) {
    const mine = await env.DB.prepare("UPDATE reservations SET unconfirmed_notice_at = ? WHERE id = ? AND unconfirmed_notice_at IS NULL").bind(nowIso, r.id).run();
    if (!mine.meta.changes) continue;
    const when = r.check_in === today ? "hoy" : r.check_in === D.addDaysIso(today, 1) ? "mañana" : "el " + day(r.check_in);
    const why = { escrito: "Le escribieron y todavía no responde.", respondio: "Respondió, pero falta acordar el pago.", no_responde: "No responde." }[r.contact_status] || "Nadie le ha escrito todavía.";
    await D.notifyUsers(env, { id: null, name: "Reservas" }, await bookingPeople(env, D, r.contact_by), {
      kind: "reservation", section: "reservations",
      title: r.space_name + ": reserva de Booking sin confirmar",
      body: "Llegaría " + when + ". " + why + " Puede que venga: tengan el chalet medianamente listo."
    });
  }
  return rows.length;
}
