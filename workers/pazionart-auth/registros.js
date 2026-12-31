// Registro de huéspedes de pazionart.com/registro-chalets: el huésped escribe sus datos una sola vez y de ahí salen
// la reserva, el check-in (TRA y SIRE) y las notas. Los registros descartados se borran a los 30 días.
const CHALETS = ["Chalet Aroma", "Chalet Bruma", "Chalet Susurros"];
const DECORATION = { no: "No", estandar: "Decoración estándar", especial: "Decoración especial" };
const HEARD = { instagram: "Instagram", facebook: "Facebook", tiktok: "TikTok", web: "la página web", otro: "otro medio" };
const MAX_PER_HOUR = 40;

/** Lo que pidió el huésped, en una sola nota para la reserva. */
export function requestNotes(q) {
  return [
    q.decoration !== "no" ? DECORATION[q.decoration] + (q.decoration_note ? ": " + q.decoration_note : "") : "",
    q.breakfast ? "Con desayuno" : "", q.arrival_time ? "Llega a las " + q.arrival_time : "", q.requests, HEARD[q.heard_from] ? "Nos conoció por " + HEARD[q.heard_from] : ""
  ].filter(Boolean).join(" · ").slice(0, 600);
}

/** POST /api/public/stay-request */
export async function handlePublicStayRequest(request, env, cors, D, ctx) {
  const fail = (error, status = 400) => D.json({ ok: false, error }, status, cors);
  if (Number(request.headers.get("Content-Length")) > 60000) return fail("El registro es muy largo.", 413);
  const b = await request.json().catch(() => null) || {};
  const today = D.todayBogotaIso(), nowIso = new Date().toISOString();
  // Campo escondido que solo llenan los robots: se les responde que sí y no se guarda.
  if (b.website) return D.json({ ok: true }, 201, cors);
  const key = String(b.key || "");
  if (!/^[A-Za-z0-9-]{16,64}$/.test(key)) return fail("Recarga la página e intenta de nuevo.");
  if (!b.consent || !b.rules) return fail("Falta autorizar el tratamiento de datos y aceptar el reglamento.");
  if (!CHALETS.includes(b.chalet)) return fail("Elige el chalet.");
  if (!D.isIsoDate(b.checkIn) || !D.isIsoDate(b.checkOut)) return fail("Elige las fechas de llegada y salida.");
  if (b.checkIn < today) return fail("La fecha de llegada ya pasó.");
  if (b.checkIn > D.addDaysIso(today, 730)) return fail("Revisa la fecha de llegada.");
  if (b.checkOut <= b.checkIn) return fail("La salida tiene que ser después de la llegada.");
  if (b.checkOut > D.addDaysIso(b.checkIn, 90)) return fail("Revisa la fecha de salida.");
  const raw = Array.isArray(b.guests) ? b.guests : [];
  if (!raw.length || raw.length > 12) return fail("Agrega entre 1 y 12 personas.");
  const guests = raw.map(D.cleanGuest);
  for (const [i, g] of guests.entries()) {
    const who = i === 0 ? "del titular" : "del acompañante " + i;
    if (!g.firstName || !g.lastName) return fail("Falta el nombre completo " + who + ".");
    if (!g.docType || !g.docNumber) return fail("Falta el documento " + who + ".");
    if (!g.nationality) return fail("Falta la nacionalidad " + who + ".");
    if (!g.birthDate || g.birthDate > today || g.birthDate < "1900-01-01") return fail("Revisa la fecha de nacimiento " + who + ".");
    if (i === 0 && !g.residenceCity) return fail("Falta la ciudad de residencia.");
    // Quien no la escribe vive donde el titular; el país de un colombiano es Colombia si no dice otro.
    if (!g.residenceCity) { g.residenceCity = guests[0].residenceCity; g.residenceCountry ||= guests[0].residenceCountry; }
    if (!g.residenceCountry && g.nationality === "CO") g.residenceCountry = "CO";
  }
  const phone = D.cleanText(b.phone, 30), email = D.cleanText(b.email, 120);
  if (phone.replace(/\D/g, "").length < 7) return fail("Escribe tu número de WhatsApp.");
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return fail("El correo no es válido.");
  const decoration = DECORATION[b.decoration] ? b.decoration : "no";
  const id = D.makeId("srq");
  // La llave evita duplicados si se toca dos veces; el tope por hora frena los envíos masivos.
  const res = await env.DB.prepare("INSERT INTO stay_requests (id, client_key, chalet, check_in, check_out, guests_json, phone, email, trip_reason, next_destination, arrival_time, decoration, decoration_note, breakfast, requests, heard_from, lang, consent_at, rules_at, created_at) SELECT ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ? WHERE (SELECT COUNT(*) FROM stay_requests WHERE created_at > ?) < " + MAX_PER_HOUR + " ON CONFLICT(client_key) DO NOTHING")
    .bind(id, key, b.chalet, b.checkIn, b.checkOut, JSON.stringify(guests), phone, email, D.tripReasons.includes(b.tripReason) ? b.tripReason : "", D.cleanText(b.nextDestination, 80), /^([01]\d|2[0-3]):[0-5]\d$/.test(String(b.arrivalTime || "")) ? b.arrivalTime : "",
      decoration, decoration === "especial" ? D.cleanText(b.decorationNote, 200) : "", b.breakfast ? 1 : 0, D.cleanText(b.requests, 300), Object.hasOwn(HEARD, b.heardFrom) ? b.heardFrom : "", b.lang === "en" ? "en" : "es", nowIso, nowIso, nowIso, new Date(Date.now() - 36e5).toISOString()).run();
  if (!res.meta.changes) {
    const dup = await env.DB.prepare("SELECT 1 FROM stay_requests WHERE client_key = ?").bind(key).first();
    return dup ? D.json({ ok: true }, 200, cors) : fail("Estamos recibiendo muchos registros. Escríbenos por WhatsApp, por favor.", 429);
  }
  const name = guests[0].firstName + " " + guests[0].lastName;
  const job = (async () => {
    const users = ((await env.DB.prepare("SELECT * FROM users WHERE disabled = 0").all()).results || []).map((r) => D.formatUser(r)).filter((u) => u.canManageReservations).map((u) => u.id);
    await D.notifyUsers(env, { id: "huesped", name }, users, { kind: "reservation", title: "Registro nuevo: " + b.chalet, body: name + " · " + guests.length + (guests.length === 1 ? " persona" : " personas") + " · del " + b.checkIn + " al " + b.checkOut, section: "reservations", refId: id });
  })().catch((err) => console.error(JSON.stringify({ event: "stay_request_notify_error", message: String(err) })));
  if (ctx?.waitUntil) ctx.waitUntil(job); else await job;
  return D.json({ ok: true }, 201, cors);
}

// Los datos se copian solo si el registro sigue pendiente. Si alguien lo atendió en ese mismo instante, quedan vacíos,
// la tabla los rechaza (guests_json es obligatorio) y se deshace el lote completo: nunca salen dos reservas de un registro.
const checkinStmts = (env, q, reservationId, nowIso) => {
  const guests = JSON.parse(q.guests_json);
  return env.DB.prepare("INSERT INTO guest_checkins (reservation_id, guests_json, email, phone, origin_city, next_destination, trip_reason, transport, vehicle_plate, arrival_time, requests, consent_at, completed_at, updated_at) VALUES (?, (SELECT guests_json FROM stay_requests WHERE id = ? AND status = 'nueva'), ?, ?, ?, ?, ?, '', '', ?, ?, ?, ?, ?)")
    .bind(reservationId, q.id, q.email, q.phone, guests[0].residenceCity, q.next_destination, q.trip_reason, q.arrival_time, requestNotes({ ...q, arrival_time: "" }), q.consent_at, q.created_at, nowIso);
};
const doneStmt = (env, q, reservationId, user, nowIso) => env.DB.prepare("UPDATE stay_requests SET status = 'registrada', reservation_id = ?, handled_by_name = ?, handled_at = ? WHERE id = ?").bind(reservationId, user.name, nowIso, q.id);

/** Para crear la reserva desde un registro: { error } o las sentencias que van en el mismo lote. */
export async function requestStmts(env, requestId, reservationId, user, nowIso) {
  const q = await env.DB.prepare("SELECT * FROM stay_requests WHERE id = ?").bind(String(requestId)).first();
  if (!q) return { error: "Ese registro ya no existe." };
  if (q.status !== "nueva") return { error: "Ese registro ya lo atendió " + (q.handled_by_name || "alguien del equipo") + "." };
  return { stmts: [checkinStmts(env, q, reservationId, nowIso), doneStmt(env, q, reservationId, user, nowIso)] };
}

/** Si el lote falló, ¿fue porque otra persona atendió el registro a la vez? Devuelve el mensaje o null. */
export async function requestTaken(env, requestId) {
  const q = await env.DB.prepare("SELECT status, handled_by_name FROM stay_requests WHERE id = ?").bind(String(requestId)).first();
  return q && q.status !== "nueva" ? "Ese registro ya lo atendió " + (q.handled_by_name || "alguien del equipo") + "." : null;
}

/** /api/reservations/requests — GET lista; POST /:id/link { reservationId }; POST /:id/discard; POST /:id/restore */
export async function handleStayRequests(request, env, url, cors, user, D) {
  const fail = (error, status = 400) => D.json({ ok: false, error }, status, cors);
  if (url.pathname === "/api/reservations/requests" && request.method === "GET") {
    const rows = (await env.DB.prepare("SELECT * FROM stay_requests WHERE status = 'nueva' OR (status = 'descartada' AND handled_at > ?) ORDER BY check_in, created_at LIMIT 200").bind(new Date(Date.now() - 30 * 864e5).toISOString()).all()).results || [];
    const busy = rows.length ? (await env.DB.prepare("SELECT r.id, r.space_name, r.guest_name, r.check_in, COALESCE(r.check_out, date(r.check_in, '+1 day')) AS check_out, r.created_by, (SELECT 1 FROM guest_checkins c WHERE c.reservation_id = r.id) AS checked FROM reservations r WHERE r.type = 'chalet' AND r.status != 'cancelada' AND COALESCE(r.check_out, date(r.check_in, '+1 day')) > ?").bind(rows.map((q) => q.check_in).sort()[0]).all()).results || [] : [];
    return D.json({ ok: true, requests: rows.map(({ client_key, guests_json, ...q }) => ({
      ...q, guests: D.safeJsonParse(guests_json, []), notes: requestNotes(q),
      // Reservas del mismo chalet en esas fechas: puede ser la suya, ya anotada, o de otra persona.
      overlaps: busy.filter((r) => r.space_name === q.chalet && r.check_in < q.check_out && r.check_out > q.check_in).map((r) => ({ id: r.id, guest_name: r.guest_name, check_in: r.check_in, check_out: r.check_out, can_link: !r.checked && !(r.created_by === "ical" && /^Bloqueo /.test(r.guest_name || "")) }))
    })) }, 200, cors);
  }
  const m = url.pathname.match(/^\/api\/reservations\/requests\/([A-Za-z0-9_-]+)\/(link|discard|restore)$/);
  if (!m || request.method !== "POST") return fail("No existe.", 404);
  const q = await env.DB.prepare("SELECT * FROM stay_requests WHERE id = ?").bind(m[1]).first();
  if (!q) return fail("Ese registro ya no existe.", 404);
  const nowIso = new Date().toISOString(), g = JSON.parse(q.guests_json)[0], label = q.chalet + " · " + g.firstName + " " + g.lastName;
  const audit = (action, details) => D.logAudit(env, user, { action, category: "reservations", targetLabel: label, details });
  if (m[2] === "restore") {
    const r = await env.DB.prepare("UPDATE stay_requests SET status = 'nueva', handled_by_name = NULL, handled_at = NULL WHERE id = ? AND status = 'descartada'").bind(q.id).run();
    return r.meta.changes ? D.json({ ok: true }, 200, cors) : fail("Ese registro no está descartado.", 409);
  }
  if (q.status !== "nueva") return fail("Ese registro ya lo atendió " + (q.handled_by_name || "alguien del equipo") + ".", 409);
  if (m[2] === "discard") {
    await env.DB.prepare("UPDATE stay_requests SET status = 'descartada', handled_by_name = ?, handled_at = ? WHERE id = ?").bind(user.name, nowIso, q.id).run();
    await audit("stay_request_discarded", q.check_in + " a " + q.check_out);
    return D.json({ ok: true }, 200, cors);
  }
  const body = await request.json().catch(() => null) || {};
  const r = await env.DB.prepare("SELECT * FROM reservations WHERE id = ? AND type = 'chalet' AND status != 'cancelada'").bind(String(body.reservationId || "")).first();
  if (!r) return fail("Elige la reserva.", 404);
  if (await env.DB.prepare("SELECT 1 FROM guest_checkins WHERE reservation_id = ?").bind(r.id).first()) return fail("Esa reserva ya tiene los datos de sus huéspedes.", 409);
  // Se completan los datos que falten; el valor, las fechas y los pagos de la reserva no cambian.
  const generic = /^Reserva (Airbnb|Booking)$/.test(r.guest_name || "");
  const notes = [r.notes, requestNotes(q)].filter(Boolean).join(" · ").slice(0, 600);
  try { await env.DB.batch([
    checkinStmts(env, q, r.id, nowIso), doneStmt(env, q, r.id, user, nowIso),
    env.DB.prepare("UPDATE reservations SET guest_name = ?, guest_contact = ?, guests_count = ?, notes = ?, updated_at = ? WHERE id = ?").bind(generic ? g.firstName + " " + g.lastName : r.guest_name, r.guest_contact || q.phone, JSON.parse(q.guests_json).length, notes, nowIso, r.id)
  ]); } catch (err) {
    const taken = await requestTaken(env, q.id);
    if (taken) return fail(taken, 409);
    throw err;
  }
  await audit("stay_request_linked", "Unido a la reserva de " + r.guest_name + " · " + r.check_in);
  return D.json({ ok: true }, 200, cors);
}

/** Cada noche: los registros descartados hace más de 30 días se borran con sus documentos. */
export const cleanStayRequests = (env) => env.DB.prepare("DELETE FROM stay_requests WHERE status = 'descartada' AND handled_at < ?").bind(new Date(Date.now() - 30 * 864e5).toISOString()).run();
