// Cotizaciones, link público para aprobar y pagar, y recordatorios de cobro.
// Aprobar una cotización crea su cuenta por cobrar (ar_invoices); un pago en línea crea su abono
// (ar_payments). La contabilidad sale de esas dos tablas (finance.js), por eso estos pagos NO van en web_payments.

import { INCOME, TAX } from "./finance.js";

const R = Math.round;
const n = (v) => R(Number(v) || 0);
const str = (v, k = 300) => String(v ?? "").trim().slice(0, k);
const money = (v) => "$\u00a0" + new Intl.NumberFormat("es-CO").format(n(v));
const parse = (s) => { try { return JSON.parse(s) || []; } catch { return []; } };
const REF = "CXC-";
const MIN_ONLINE = 1500; // Wompi no recibe menos
const SYSTEM = { id: "cobros", name: "Cobros" };

/** Clave del link público; en la muestra empieza por «demo» (así se busca en esa base). */
export function publicToken(env) {
  const hex = [...crypto.getRandomValues(new Uint8Array(20))].map((b) => b.toString(16).padStart(2, "0")).join("");
  return env?.GUEST_MODE ? "demo" + hex.slice(4) : hex;
}

/** Totales de una cotización: el descuento baja la base del impuesto. */
export function quoteTotals(items, discount, tax) {
  const gross = items.reduce((a, i) => a + R(i.qty * i.price), 0);
  const subtotal = gross - n(discount);
  const taxCop = R((subtotal * (TAX[tax] || TAX.none)[1]) / 100);
  return { gross, subtotal, taxCop, total: subtotal + taxCop };
}

function cleanQuote(body, D, today) {
  const items = (Array.isArray(body.items) ? body.items : []).slice(0, 60)
    .map((i) => ({ d: str(i?.d, 300), qty: Math.min(1e5, Math.max(0, Number(i?.qty) || 0)), price: Math.max(0, n(i?.price)) })).filter((i) => i.d && i.qty > 0);
  const q = {
    customer_name: str(body.customerName, 120), customer_nit: str(body.customerNit, 20), customer_phone: str(body.customerPhone, 30), customer_email: str(body.customerEmail, 160),
    title: str(body.title, 200), notes: str(body.notes, 3000), items_json: JSON.stringify(items), discount_cop: Math.max(0, n(body.discount)), tax: TAX[body.tax] ? body.tax : "none",
    deposit_pct: Math.min(100, Math.max(0, n(body.depositPct))), income_account: INCOME[body.incomeAccount] ? body.incomeAccount : "429595", cost_center: str(body.costCenter, 20) || "general",
    event_date: D.isIsoDate(body.eventDate) ? body.eventDate : null, valid_until: D.isIsoDate(body.validUntil) ? body.validUntil : D.addDaysIso(today, 15),
    pay_days: Math.min(180, Math.max(0, body.payDays === "" || body.payDays == null ? 8 : n(body.payDays)))
  };
  if (!q.customer_name || !q.title) return { error: "Escribe el cliente y de qué es la cotización." };
  if (!items.length) return { error: "Agrega al menos un ítem con descripción, cantidad y precio." };
  if (q.customer_email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(q.customer_email)) return { error: "Revisa el correo del cliente." };
  const t = quoteTotals(items, q.discount_cop, q.tax);
  if (t.subtotal <= 0) return { error: "El descuento no puede ser igual o mayor que el valor." };
  if (q.valid_until < today) return { error: "La vigencia no puede ser una fecha pasada." };
  if (q.event_date && q.event_date < today) return { error: "La fecha del evento ya pasó." };
  return { q: { ...q, subtotal_cop: t.subtotal, tax_cop: t.taxCop, total_cop: t.total } };
}

const shape = (q, today) => ({ ...q, items: parse(q.items_json), items_json: undefined, expired: q.status === "enviada" && q.valid_until < today });

/** Aprueba una sola vez (dos clics o dos personas a la vez no duplican la cuenta por cobrar). Devuelve el id o null. */
async function approve(env, D, q, who, note) {
  const today = D.todayBogotaIso(), nowIso = new Date().toISOString();
  const invoiceId = "arq_" + q.id.replace(/[^a-z0-9]/gi, "").toLowerCase();
  // El ingreso es del día del evento; lo que se pague antes queda como anticipo (ver finance.js).
  const issue = q.event_date && q.event_date > today ? q.event_date : today;
  const due = q.event_date && q.event_date > today ? q.event_date : D.addDaysIso(today, n(q.pay_days));
  const deposit = R((n(q.total_cop) * n(q.deposit_pct)) / 100);
  const res = await env.DB.batch([
    env.DB.prepare("INSERT OR IGNORE INTO ar_invoices (id, customer_name, customer_nit, customer_contact, concept, reference, cost_center, income_account, tax, issue_date, due_date, subtotal_cop, tax_cop, total_cop, notes, created_by_name, created_at, updated_at, token, quote_id, deposit_cop) SELECT ?, customer_name, customer_nit, ?, title, number, cost_center, income_account, tax, ?, ?, subtotal_cop, tax_cop, total_cop, '', ?, ?, ?, ?, id, ? FROM quotes WHERE id = ? AND rev = ? AND status = 'enviada'")
      .bind(invoiceId, [q.customer_phone, q.customer_email].filter(Boolean).join(" · "), issue, due, q.created_by_name, nowIso, nowIso, publicToken(env), deposit, q.id, q.rev),
    env.DB.prepare("UPDATE quotes SET status = 'aprobada', decided_at = ?, decided_by = ?, decision_note = ?, invoice_id = ?, updated_at = ? WHERE id = ? AND rev = ? AND status = 'enviada'")
      .bind(nowIso, who, note, invoiceId, nowIso, q.id, q.rev)
  ]);
  return res[1].meta?.changes ? invoiceId : null;
}

/** /api/finance/quotes… (con sesión; el permiso de contabilidad ya se revisó). null = no es de aquí. */
export async function handleQuotes(request, env, url, cors, authUser, D, body) {
  const p = url.pathname, json = D.json, today = D.todayBogotaIso(), nowIso = new Date().toISOString();
  const audit = (action, label, details = "") => D.logAudit(env, authUser, { action, category: "accounting", targetLabel: label, details }).catch(() => {});
  if (p === "/api/finance/quotes" && request.method === "GET") {
    const rows = (await env.DB.prepare("SELECT q.*, i.total_cop - COALESCE((SELECT SUM(amount_cop) FROM ar_payments WHERE invoice_id = i.id), 0) AS balance FROM quotes q LEFT JOIN ar_invoices i ON i.id = q.invoice_id ORDER BY q.consecutive DESC LIMIT 500").all()).results || [];
    return json({ ok: true, today, items: rows.map((q) => shape(q, today)), income: INCOME, taxes: Object.fromEntries(Object.entries(TAX).map(([k, v]) => [k, { label: v[0], pct: v[1] }])) }, 200, cors);
  }
  if (p === "/api/finance/quotes" && request.method === "POST") {
    const c = cleanQuote(body, D, today);
    if (c.error) return json({ ok: false, error: c.error }, 400, cors);
    const id = D.makeId("cot"), keys = Object.keys(c.q);
    await env.DB.prepare("INSERT INTO quotes (id, consecutive, number, token, " + keys.join(", ") + ", created_by, created_by_name, created_at, updated_at) SELECT ?, x.k, 'COT-' || printf('%04d', x.k), ?, " + keys.map(() => "?").join(", ") + ", ?, ?, ?, ? FROM (SELECT COALESCE(MAX(consecutive), 0) + 1 AS k FROM quotes) x")
      .bind(id, publicToken(env), ...keys.map((k) => c.q[k]), authUser.id, authUser.name, nowIso, nowIso).run();
    const q = await env.DB.prepare("SELECT * FROM quotes WHERE id = ?").bind(id).first();
    await audit("quote_created", q.number + " · " + q.customer_name, q.title + " · " + money(q.total_cop));
    return json({ ok: true, quote: shape(q, today) }, 200, cors);
  }
  const m = p.match(/^\/api\/finance\/quotes\/([a-zA-Z0-9_-]+)(?:\/(approve|reject|void))?$/);
  if (!m) return null;
  const q = await env.DB.prepare("SELECT * FROM quotes WHERE id = ?").bind(m[1]).first();
  if (!q) return json({ ok: false, error: "No existe." }, 404, cors);
  if (!m[2] && request.method === "PUT") {
    if (q.status === "aprobada" || q.status === "anulada") return json({ ok: false, error: "Esa cotización ya no se puede cambiar. Duplícala para hacer otra." }, 409, cors);
    const c = cleanQuote(body, D, today);
    if (c.error) return json({ ok: false, error: c.error }, 400, cors);
    const keys = Object.keys(c.q);
    // Cambia la revisión: si el cliente la tenía abierta, no puede aprobar la versión vieja.
    const r = await env.DB.prepare("UPDATE quotes SET " + keys.map((k) => k + " = ?").join(", ") + ", status = 'enviada', rev = rev + 1, viewed_at = NULL, decided_at = NULL, decided_by = '', decision_note = '', expiry_notified = 0, updated_at = ? WHERE id = ? AND status IN ('enviada', 'rechazada')").bind(...keys.map((k) => c.q[k]), nowIso, q.id).run();
    if (!r.meta?.changes) return json({ ok: false, error: "El cliente acaba de aprobarla. Recarga la página." }, 409, cors);
    await audit("quote_updated", q.number + " · " + c.q.customer_name, money(q.total_cop) + " → " + money(c.q.total_cop));
    return json({ ok: true }, 200, cors);
  }
  if (request.method !== "POST" || !m[2]) return json({ ok: false, error: "Not found" }, 404, cors);
  if (q.status !== "enviada") return json({ ok: false, error: "Esa cotización ya tiene respuesta." }, 409, cors);
  if (m[2] === "approve") {
    const invoiceId = await approve(env, D, q, authUser.name, "Registrada por el equipo" + (str(body.note) ? ": " + str(body.note) : ""));
    if (!invoiceId) return json({ ok: false, error: "Esa cotización cambió. Recarga la página." }, 409, cors);
    await audit("quote_approved", q.number + " · " + q.customer_name, money(q.total_cop));
    return json({ ok: true, invoiceId }, 200, cors);
  }
  const state = m[2] === "void" ? "anulada" : "rechazada";
  const r = await env.DB.prepare("UPDATE quotes SET status = ?, decided_at = ?, decided_by = ?, decision_note = ?, updated_at = ? WHERE id = ? AND status = 'enviada'").bind(state, nowIso, authUser.name, str(body.reason), nowIso, q.id).run();
  if (!r.meta?.changes) return json({ ok: false, error: "Esa cotización ya tiene respuesta." }, 409, cors);
  await audit(state === "anulada" ? "quote_voided" : "quote_rejected", q.number + " · " + q.customer_name, str(body.reason));
  return json({ ok: true }, 200, cors);
}

async function accountants(env, D) {
  const rows = (await env.DB.prepare("SELECT * FROM users WHERE disabled = 0").all()).results || [];
  return rows.map((r) => D.formatUser(r)).filter((u) => u.canManageAccounting).map((u) => u.id);
}
const tell = async (env, D, extra, note) => D.notifyUsers(env, SYSTEM, [...await accountants(env, D), extra], { kind: "receivables", section: "accounting", ...note }).catch(() => {});

const paidOf = async (env, id) => n((await env.DB.prepare("SELECT SUM(amount_cop) AS s FROM ar_payments WHERE invoice_id = ?").bind(id).first())?.s);

/** Lo que ve el cliente con su link: nada interno (ni NIT, ni quién la hizo, ni cuentas contables). */
async function publicView(env, D, token) {
  const today = D.todayBogotaIso();
  let q = await env.DB.prepare("SELECT * FROM quotes WHERE token = ?").bind(token).first();
  const inv = q ? (q.invoice_id ? await env.DB.prepare("SELECT * FROM ar_invoices WHERE id = ?").bind(q.invoice_id).first() : null)
    : await env.DB.prepare("SELECT * FROM ar_invoices WHERE token = ?").bind(token).first();
  if (!q && !inv) return null;
  if (!q && inv.quote_id) q = await env.DB.prepare("SELECT * FROM quotes WHERE id = ?").bind(inv.quote_id).first();
  const src = q || inv, items = q ? parse(q.items_json) : [];
  const view = {
    number: q ? q.number : inv.reference, customer: src.customer_name, title: q ? q.title : inv.concept, notes: q ? q.notes : "", items, discount: q ? n(q.discount_cop) : 0,
    subtotal: n(src.subtotal_cop), tax: n(src.tax_cop), taxLabel: src.tax, total: n(src.total_cop), eventDate: q?.event_date || null, createdOn: String(src.created_at).slice(0, 10),
    kind: q ? "cotizacion" : "cuenta", rev: q?.rev || 0, validUntil: q?.valid_until || null, depositPct: q ? n(q.deposit_pct) : 0,
    status: q && !inv ? (q.status === "enviada" && q.valid_until < today ? "vencida" : q.status) : inv.status === "anulada" ? "anulada" : "por_pagar", decidedAt: q?.decided_at || null
  };
  if (inv) {
    const pays = (await env.DB.prepare("SELECT paid_on, amount_cop FROM ar_payments WHERE invoice_id = ? ORDER BY paid_on, created_at").bind(inv.id).all()).results || [];
    const paid = pays.reduce((a, x) => a + n(x.amount_cop), 0), balance = Math.max(0, n(inv.total_cop) - paid);
    Object.assign(view, { payments: pays.map((x) => ({ on: x.paid_on, amount: n(x.amount_cop) })), paid, balance, dueDate: inv.due_date, overdue: balance > 0 && inv.due_date < today, depositDue: Math.min(balance, Math.max(0, n(inv.deposit_cop) - paid)) });
    if (view.status !== "anulada" && balance <= 0) view.status = "pagada";
  }
  return { view, q, inv };
}
async function business(env) {
  const rows = (await env.DB.prepare("SELECT key, value FROM payables_settings WHERE key IN ('buyer_name', 'buyer_nit', 'buyer_address', 'buyer_city')").all().catch(() => ({ results: [] }))).results || [];
  const v = Object.fromEntries(rows.map((r) => [r.key, r.value]));
  return { name: v.buyer_name || "Pazionart", nit: v.buyer_nit || "", address: [v.buyer_address, v.buyer_city].filter(Boolean).join(", ") };
}

/** /api/public/cobro… (sin cuenta: la llave es el link). */
export async function handlePublicBilling(request, env, url, cors, D) {
  const json = (data, status = 200) => D.json(data, status, { ...cors, "Cache-Control": "no-store" });
  const body = request.method === "POST" ? await request.json().catch(() => null) || {} : {};
  const token = str(request.method === "GET" ? url.searchParams.get("t") : body.t, 60);
  if (!/^[a-z0-9_]{12,60}$/.test(token)) return json({ ok: false, error: "Ese link no está completo." }, 400);
  const found = await publicView(env, D, token);
  if (!found) return json({ ok: false, error: "No encontramos ese documento. Pídele el link de nuevo a Pazionart." }, 404);
  const { view, q, inv } = found, p = url.pathname;

  if (p === "/api/public/cobro" && request.method === "GET") {
    // «p=1» es la vista previa del equipo: no cuenta como vista del cliente.
    if (q && q.status === "enviada" && !q.viewed_at && url.searchParams.get("p") !== "1") {
      const r = await env.DB.prepare("UPDATE quotes SET viewed_at = ? WHERE id = ? AND viewed_at IS NULL").bind(new Date().toISOString(), q.id).run();
      if (r.meta?.changes) await tell(env, D, q.created_by, { title: q.customer_name + " abrió la cotización " + q.number, body: q.title + " · " + money(q.total_cop) });
    }
    return json({ ok: true, doc: view, business: await business(env), online: Boolean(env.WOMPI_INTEGRITY_SECRET) || Boolean(env.GUEST_MODE), minOnline: MIN_ONLINE });
  }
  if (request.method !== "POST") return json({ ok: false, error: "Not found" }, 404);

  if (p === "/api/public/cobro/respuesta") {
    if (!q || view.status !== "enviada") return json({ ok: false, error: view.status === "vencida" ? "Esta cotización ya venció. Escríbenos y la actualizamos." : "Esta cotización ya tiene respuesta." }, 409);
    if (n(body.rev) !== q.rev) return json({ ok: false, changed: true, error: "La cotización cambió mientras la mirabas. Revísala de nuevo." }, 409);
    const who = str(body.name, 120), note = str(body.note, 600);
    if (body.approve === true) {
      if (who.length < 3) return json({ ok: false, error: "Escribe tu nombre completo para aprobar." }, 400);
      if (!await approve(env, D, q, who, note)) return json({ ok: false, changed: true, error: "La cotización cambió mientras la mirabas. Revísala de nuevo." }, 409);
      await tell(env, D, q.created_by, { title: "¡Aprobaron la cotización " + q.number + "!", body: who + " · " + q.title + " · " + money(q.total_cop) + (note ? " · «" + note + "»" : "") });
    } else {
      const now = new Date().toISOString();
      const r = await env.DB.prepare("UPDATE quotes SET status = 'rechazada', decided_at = ?, decided_by = ?, decision_note = ?, updated_at = ? WHERE id = ? AND rev = ? AND status = 'enviada'").bind(now, who || q.customer_name, note, now, q.id, q.rev).run();
      if (!r.meta?.changes) return json({ ok: false, changed: true, error: "La cotización cambió mientras la mirabas. Revísala de nuevo." }, 409);
      await tell(env, D, q.created_by, { title: "No aprobaron la cotización " + q.number, body: (who || q.customer_name) + (note ? ": «" + note + "»" : " no dejó comentario.") });
    }
    return json({ ok: true, doc: (await publicView(env, D, token)).view });
  }

  if (p === "/api/public/cobro/pago") {
    if (!inv || view.status !== "por_pagar") return json({ ok: false, error: "Este documento no tiene saldo por pagar." }, 409);
    if (env.GUEST_MODE) return json({ ok: false, error: "Es una muestra: aquí no se cobra de verdad." }, 409);
    if (!env.WOMPI_INTEGRITY_SECRET) return json({ ok: false, error: "Los pagos en línea están en mantenimiento. Escríbenos por WhatsApp." }, 503);
    const amount = body.part === "anticipo" && view.depositDue ? view.depositDue : view.balance;
    if (amount < MIN_ONLINE) return json({ ok: false, error: "El saldo es muy pequeño para pagarlo en línea. Escríbenos por WhatsApp." }, 400);
    const name = str(body.name, 120), email = str(body.email, 160);
    if (!name || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return json({ ok: false, error: "Escribe tu nombre y tu correo." }, 400);
    const rand = [...crypto.getRandomValues(new Uint8Array(6))].map((b) => b.toString(16).padStart(2, "0")).join("");
    const reference = (REF + Date.now().toString(36) + "-" + rand).toUpperCase(), now = new Date().toISOString();
    await env.DB.prepare("INSERT INTO ar_checkouts (reference, invoice_id, amount_cop, payer_name, payer_email, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)").bind(reference, inv.id, amount, name, email, now, now).run();
    return json({ ok: true, reference, amountInCents: amount * 100, currency: "COP", signature: await D.sha256Hex(reference + amount * 100 + "COP" + env.WOMPI_INTEGRITY_SECRET) });
  }

  // De vuelta de Wompi: se le pregunta a Wompi por la transacción, por si su aviso se demora o no llega.
  if (p === "/api/public/cobro/confirmar") {
    const id = str(body.id, 80);
    if (!inv || !/^[A-Za-z0-9-]{6,80}$/.test(id)) return json({ ok: false, error: "Not found" }, 404);
    const tx = await fetch((env.WOMPI_API_URL || "https://production.wompi.co/v1") + "/transactions/" + id, { signal: AbortSignal.timeout(8000) }).then((r) => r.ok ? r.json() : null).then((r) => r?.data || null).catch(() => null);
    const mine = tx && await env.DB.prepare("SELECT 1 AS x FROM ar_checkouts WHERE reference = ? AND invoice_id = ?").bind(String(tx.reference || ""), inv.id).first();
    if (mine) await applyBillingPayment(env, D, tx);
    return json({ ok: true, payment: mine ? String(tx.status || "") : "", doc: (await publicView(env, D, token)).view });
  }
  return json({ ok: false, error: "Not found" }, 404);
}

export const isBillingReference = (ref) => String(ref || "").startsWith(REF);

/** Aplica una transacción de Wompi ya verificada. Repetirla no duplica el abono. */
export async function applyBillingPayment(env, D, tx) {
  const ck = await env.DB.prepare("SELECT * FROM ar_checkouts WHERE reference = ?").bind(String(tx.reference || "")).first();
  if (!ck) return;
  const inv = await env.DB.prepare("SELECT * FROM ar_invoices WHERE id = ?").bind(ck.invoice_id).first();
  if (!inv) return;
  const now = new Date().toISOString(), status = String(tx.status || ""), txId = String(tx.id || "");
  const mark = (s) => env.DB.prepare("UPDATE ar_checkouts SET status = ?, wompi_transaction_id = ?, updated_at = ? WHERE reference = ? AND status != ?").bind(s, txId, now, ck.reference, s);
  const what = inv.customer_name + " · " + inv.concept;
  if (status !== "APPROVED") {
    if (!["DECLINED", "VOIDED", "ERROR"].includes(status)) return;
    if (ck.status !== "aprobado") { if (ck.status === "pendiente") await mark("rechazado").run(); return; }
    // Un pago que ya estaba contado y Wompi reversó: lo revisa una persona.
    if (status === "VOIDED" && (await mark("reversado").run()).meta?.changes) await tell(env, D, null, { urgent: true, title: "Wompi reversó un pago de " + money(ck.amount_cop), body: what + " · transacción " + txId + ". El abono sigue en Cartera: revísalo con Wompi y con contabilidad." });
    return;
  }
  if (["aprobado", "reversado", "monto_invalido", "sin_aplicar"].includes(ck.status)) return;
  if (Number(tx.amount_in_cents) !== n(ck.amount_cop) * 100 || String(tx.currency) !== "COP") {
    if ((await mark("monto_invalido").run()).meta?.changes) await tell(env, D, null, { urgent: true, title: "Pago en línea con monto distinto", body: what + ": se esperaban " + money(ck.amount_cop) + " y Wompi aprobó " + money(Number(tx.amount_in_cents) / 100) + ". No se registró el abono." });
    return;
  }
  if (inv.status === "anulada") {
    if ((await mark("sin_aplicar").run()).meta?.changes) await tell(env, D, null, { urgent: true, title: "Pagaron una cuenta anulada: " + money(ck.amount_cop), body: what + " · transacción " + txId + ". Hay que devolver el dinero o hacer una cuenta nueva." });
    return;
  }
  const res = await env.DB.batch([
    env.DB.prepare("INSERT OR IGNORE INTO ar_payments (id, invoice_id, paid_on, amount_cop, method, reference, created_by_name, created_at) VALUES (?, ?, ?, ?, 'en línea', ?, 'Pago en línea', ?)")
      .bind("arp_" + ck.reference.toLowerCase().replace(/[^a-z0-9]/g, ""), inv.id, D.todayBogotaIso(), n(ck.amount_cop), "Wompi " + (txId || ck.reference), now),
    mark("aprobado"),
    env.DB.prepare("UPDATE ar_invoices SET status = 'pagada', updated_at = ? WHERE id = ? AND status = 'abierta' AND total_cop <= (SELECT SUM(amount_cop) FROM ar_payments WHERE invoice_id = ?)").bind(now, inv.id, inv.id)
  ]);
  if (!res[0].meta?.changes) return;
  const balance = n(inv.total_cop) - await paidOf(env, inv.id);
  const owner = inv.quote_id ? (await env.DB.prepare("SELECT created_by FROM quotes WHERE id = ?").bind(inv.quote_id).first())?.created_by : null;
  await tell(env, D, owner, { urgent: balance < 0, title: "Entró un pago de " + money(ck.amount_cop), body: what + (balance > 0 ? " · falta " + money(balance) : balance < 0 ? " · pagó de más " + money(-balance) + ": hay que devolverlo" : " · quedó pagada") });
}

/** 8 a. m.: cuentas que vencen en 3 días, vencidas (y otra vez cada 15 días) y cotizaciones por vencer sin respuesta. */
export async function remindReceivables(env, D) {
  const today = D.todayBogotaIso(), soon = D.addDaysIso(today, 3);
  const rows = (await env.DB.prepare("SELECT i.*, COALESCE((SELECT SUM(amount_cop) FROM ar_payments WHERE invoice_id = i.id), 0) AS paid FROM ar_invoices i WHERE i.status = 'abierta' AND i.due_date <= ?").bind(soon).all()).results || [];
  const due = [], late = [], stmts = [];
  for (const i of rows) {
    if (n(i.total_cop) - n(i.paid) <= 0) continue;
    const days = Math.round((Date.parse(today) - Date.parse(i.due_date)) / 864e5);
    const stage = days <= 0 ? "pronto" : "vencida-" + Math.floor(days / 15);
    if (i.reminded_stage === stage) continue;
    (days <= 0 ? due : late).push(i);
    stmts.push(env.DB.prepare("UPDATE ar_invoices SET reminded_stage = ? WHERE id = ?").bind(stage, i.id));
  }
  const sum = (l) => money(l.reduce((a, i) => a + n(i.total_cop) - n(i.paid), 0));
  const names = (l) => l.slice(0, 3).map((i) => i.customer_name).join(", ") + (l.length > 3 ? "…" : "");
  if (late.length) await tell(env, D, null, { urgent: true, title: late.length === 1 ? "Un cliente tiene un pago vencido" : late.length + " clientes tienen pagos vencidos", body: names(late) + " · " + sum(late) + ". En Contabilidad → Cartera está el recordatorio listo para enviar." });
  if (due.length) await tell(env, D, null, { title: due.length === 1 ? "Un cobro vence en los próximos 3 días" : due.length + " cobros vencen en los próximos 3 días", body: names(due) + " · " + sum(due) });
  const quotes = (await env.DB.prepare("SELECT * FROM quotes WHERE status = 'enviada' AND expiry_notified = 0 AND valid_until BETWEEN ? AND ?").bind(today, D.addDaysIso(today, 2)).all()).results || [];
  for (const q of quotes) {
    await tell(env, D, q.created_by, { title: "La cotización " + q.number + " vence pronto y no tiene respuesta", body: q.customer_name + " · " + money(q.total_cop) + (q.viewed_at ? " · ya la abrió" : " · todavía no la ha abierto") });
    stmts.push(env.DB.prepare("UPDATE quotes SET expiry_notified = 1 WHERE id = ?").bind(q.id));
  }
  for (let i = 0; i < stmts.length; i += 50) await env.DB.batch(stmts.slice(i, i + 50));
}
