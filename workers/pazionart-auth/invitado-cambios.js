// Cambios de los invitados: lo que crean, editan o borran no se aplica hasta que Sergio lo aprueba.
// Se guarda la petición tal como llegó (en la base real, tabla guest_changes) y, al aprobar, se repite
// contra la base de MUESTRA. Nada de esto toca los datos de la empresa.

/** Lo que sí ocurre de una vez: mirar, marcar como leído, escribirle al asistente y las videollamadas. */
const FREE = [
  /^\/api\/activity\/view$/, /^\/api\/notifications\/read$/, /^\/api\/announcements\/[^/]+\/read$/,
  /^\/api\/chat\/(ack|terms|direct)$/, /^\/api\/chat\/rooms\/[^/]+\/(typing|join)$/, /^\/api\/chat\/messages\/[^/]+\/(heard|transcript)$/,
  /^\/api\/assistant(\/chats\/[^/]+)?$/, /^\/api\/channels\/[^/]+\/access$/, /^\/api\/guests\/link\/[^/]+$/,
  /^\/api\/meetings(\/|$)/, /^\/api\/public\/meeting(\/join)?$/,
  /^\/api\/content\/folders\/[^/]+\/(unlock|lock)$/,
  /^\/api\/talent\/trainings\/[^/]+\/(viewed|start|checkpoint|quiz|quiz\/start)$/
];
const MAX_PENDING = 100;
/** Movimientos por enlace que se anotan en 24 horas. */
const MAX_LOGS = 600;
const MAX_BODY = 3e5;
const PENDING_TEXT = "Tu cambio quedó por aprobar. Lo verás aquí cuando lo aprueben.";

/** Módulo de cada ruta y tablas donde buscar de qué se trata (la primera que coincida). */
const AREAS = [
  ["/api/accounting", "Contabilidad", ["acc_vouchers", "acc_accounts"]],
  ["/api/admin/users", "Equipo y cuentas", ["users"]], ["/api/permissions", "Permisos", ["users"]],
  ["/api/announcements", "Anuncios", ["announcement_comments", "announcements"]],
  ["/api/assistant", "Asistente", []], ["/api/attachments", "Adjuntos", ["attachments"]],
  ["/api/career", "Mi carrera", ["career_goals", "employee_requests", "trainings"]],
  ["/api/cash", "Cierre de caja", ["cash_attachments"]],
  ["/api/cena", "Cena: inscritos", ["registros", "registros_hospedaje"]],
  ["/api/channels", "Plataformas", []],
  ["/api/social", "Gestión social", ["content_calendar", "content_notes", "content_assets", "content_folders"]],
  ["/api/chat", "Mensajes", ["chat_rooms", "chat_messages"]],
  ["/api/compliance", "Vencimientos legales", ["compliance_items"]],
  ["/api/content", "Biblioteca de contenido", ["content_assets", "content_copys", "content_folders"]],
  ["/api/data-protection", "Protección de datos", ["data_requests"]],
  ["/api/escnna", "Prevención ESCNNA", ["escnna_cases"]],
  ["/api/ficha", "Ficha laboral", ["employee_credentials"]],
  ["/api/finance", "Finanzas", ["quotes", "ar_invoices", "recurring_invoices", "event_costs", "bank_lines", "fixed_assets"]],
  ["/api/forms", "Formularios", ["forms"]],
  ["/api/guest-messages", "Mensajes a huéspedes", ["reservations"]],
  ["/api/guests", "Huéspedes", ["reservations"]],
  ["/api/library", "Manual corporativo", ["library_files"]],
  ["/api/maintenance", "Mantenimiento", ["maintenance_tickets"]],
  ["/api/payables/payees", "Beneficiarios", ["payees"]], ["/api/payables/services", "Servicios y pagos fijos", ["utility_services"]],
  ["/api/payables/support-docs", "Documento soporte", ["support_documents"]],
  ["/api/payables", "Cuentas por pagar", ["payables", "payable_payments"]],
  ["/api/payroll-ne", "Nómina electrónica", ["payroll_e_docs"]],
  ["/api/payroll/overtime", "Horas extra", ["overtime_authorizations"]],
  ["/api/payroll", "Nómina", ["employee_records", "payroll_novelties", "payroll_benefit_payments"]],
  ["/api/phones", "Números y WhatsApp", ["phone_lines"]],
  ["/api/price-seasons", "Temporadas y precios", ["price_seasons"]],
  ["/api/reports", "Reportes y presupuesto", []],
  ["/api/reservations", "Reservas", ["reservations", "stay_requests"]],
  ["/api/restaurant/recipes", "Restaurante: recetas", ["rest_recipes"]], ["/api/restaurant/ingredients", "Restaurante: inventario", ["rest_ingredients"]],
  ["/api/restaurant/suppliers", "Restaurante: proveedores", ["rest_suppliers"]], ["/api/restaurant/purchases", "Restaurante: registrar mercado", []],
  ["/api/restaurant/sales", "Restaurante: venta", []], ["/api/restaurant/waste", "Restaurante: mermas", []],
  ["/api/restaurant/counts", "Restaurante: conteo", ["rest_counts"]], ["/api/restaurant/orders", "Restaurante: pedidos a proveedor", ["rest_orders"]],
  ["/api/restaurant/bpm", "Restaurante: limpieza y BPM", ["rest_bpm_items", "rest_bpm_logs"]],
  ["/api/restaurant/daily-menu", "Restaurante: menú del día", ["rest_daily_menus"]],
  ["/api/restaurant/service", "Restaurante: mesas y pedidos", ["rest_tickets", "rest_ticket_items", "rest_recipes", "rest_table_requests"]],
  ["/api/restaurant", "Restaurante", []],
  ["/api/sequence-templates", "Plantillas de secuencia", ["sequence_templates"]], ["/api/sequences", "Secuencias de tareas", ["task_sequences"]],
  ["/api/operations", "Tareas", ["shifts", "tasks"]],
  ["/api/shifts", "Turnos", ["staff_shifts", "shifts"]],
  ["/api/shop", "Tienda", ["shop_products"]],
  ["/api/sst", "SG-SST", ["sst_activities", "sst_incidents", "sst_risks", "sst_deliveries"]],
  ["/api/talent", "Talento humano", ["trainings", "performance_reviews", "sign_documents"]],
  ["/api/tasks", "Tareas", ["tasks"]], ["/api/tips", "Propinas", []],
  ["/api/turnovers", "Alistamiento de chalets", ["chalet_turnovers"]],
  ["/api/public", "Página pública", []],
  ["/demo-tv/api/admin", "Pantallas TV", ["playlists", "screens", "media"]]
];
/** Última parte de la ruta → qué quiso hacer. */
const ACTIONS = {
  close: "Cerrar", sync: "Contabilizar", annul: "Anular", vote: "Votar", comments: "Comentar", apaziona: "Reaccionar", react: "Reaccionar", messages: "Enviar un mensaje",
  forward: "Reenviar", hide: "Ocultar", cancel: "Cancelar", payments: "Registrar un pago", publish: "Publicar", sign: "Firmar", verify: "Verificar", ack: "Confirmar", discard: "Descartar", restore: "Recuperar", link: "Unir",
  apply: "Aplicar", "copy-week": "Copiar la semana", issue: "Emitir", "delete-note": "Anular", renew: "Renovar", expense: "Registrar el gasto", rotate: "Cambiar el código",
  "seed-starter": "Cargar la lista inicial", prepare: "Preparar", decide: "Decidir", restock: "Reabastecer", sales: "Registrar una venta", purchases: "Registrar una compra", waste: "Registrar una merma",
  counts: "Registrar un conteo", batch: "Enviar a cocina", tickets: "Abrir una mesa", swap: "Cambiar un plato", settings: "Cambiar los ajustes", requests: "Atender una solicitud",
  submit: "Responder", "password-reset": "Cambiar la contraseña", "change-password": "Cambiar la contraseña", permissions: "Cambiar los permisos", run: "Hacer una copia", auto: "Conciliar", budget: "Cambiar el presupuesto", reported: "Marcar como reportado",
  "follow-up": "Marcar seguimiento", progress: "Registrar avance", enroll: "Inscribirse", sent: "Marcar como enviado", icon: "Cambiar el ícono", attendees: "Cambiar los asistentes", reset: "Reiniciar"
};
const FIELDS = {
  title: "Título", name: "Nombre", fullName: "Nombre", description: "Descripción", notes: "Notas", note: "Nota", text: "Texto", body: "Texto", message: "Mensaje", comment: "Comentario", reason: "Motivo",
  status: "Estado", nextStatus: "Estado", priority: "Prioridad", area: "Área", category: "Categoría", kind: "Tipo", type: "Tipo", role: "Rol", email: "Correo", phone: "Teléfono", jobTitle: "Cargo",
  dueDate: "Vence", date: "Fecha", dateFrom: "Desde", dateTo: "Hasta", startDate: "Empieza", endDate: "Termina", startTime: "Entrada", endTime: "Salida", start: "Entrada", end: "Salida", workDate: "Día", day: "Día",
  period: "Periodo", month: "Mes", assigneeId: "Responsable", responsibleId: "Responsable", employeeId: "Empleado", userId: "Persona", steps: "Pasos", amountCop: "Valor", amount: "Valor", totalCop: "Total",
  salePriceCop: "Precio de venta", priceCop: "Precio", costCop: "Costo", unitCostCop: "Costo por unidad", discountCop: "Descuento", retentionCop: "Retención", ivaCop: "IVA", subtotalCop: "Subtotal", estimatedCop: "Valor estimado",
  extraCop: "Adicional", salary: "Salario", quantity: "Cantidad", qty: "Cantidad", stock: "Existencias", minStock: "Mínimo", unit: "Unidad", items: "Productos", ingredients: "Ingredientes", lines: "Líneas", rows: "Filas",
  paymentMethod: "Medio de pago", method: "Medio de pago", paidAt: "Pagado el", reference: "Referencia", supplierName: "Proveedor", payeeName: "Beneficiario", concept: "Concepto", invoiceRef: "Factura", company: "Empresa",
  guestName: "Huésped", customerName: "Cliente", spaceName: "Chalet", chalet: "Chalet", chalets: "Chalets", checkIn: "Llegada", checkOut: "Salida", guestsCount: "Personas", guests: "Personas", timeSlot: "Horario", source: "Origen",
  hours: "Horas", breakMinutes: "Descanso (min)", openingCash: "Base de caja", countedCash: "Efectivo contado", countedCard: "Tarjetas", countedTransfer: "Transferencias", cashOut: "Salidas de caja", location: "Lugar", channel: "Canal",
  requestId: "Registro del huésped", contactStatus: "Huésped", payOnArrival: "Paga al llegar", emoji: "Reacción", icon: "Ícono", visibility: "Visibilidad", topic: "Tema", members: "Integrantes", mentions: "Menciones", audience: "Para quién", important: "Importante", pinned: "Fijado", publishAt: "Se publica", pct: "Porcentaje",
  score: "Puntaje", ratings: "Calificaciones", answers: "Respuestas", decision: "Decisión", response: "Respuesta", active: "Activo", disabled: "Desactivado", available: "Disponible", required: "Obligatorio", url: "Enlace",
  externalUrl: "Enlace", guestContact: "Contacto", contactName: "Contacto", contact: "Contacto", monthlyPayCop: "Salario", cashOuts: "Salidas de caja", caps: "Puede administrar", modules: "Módulos ocultos", ingredientId: "Insumo", recipeId: "Plato", supplierId: "Proveedor",
  productId: "Producto", reservationId: "Reserva", payeeId: "Beneficiario", serviceId: "Servicio", folderId: "Carpeta", parentId: "Dentro de", playlist_id: "Lista", trainingId: "Capacitación", movementType: "Movimiento", handle: "Usuario", servings: "Porciones",
  dailyUsage: "Consumo diario", deliveryDays: "Días de entrega", options: "Opciones", duration: "Duración (s)", orientation: "Orientación", fit: "Ajuste", provider: "Proveedor", frequency: "Frecuencia", number: "Número", label: "Nombre", code: "Código", days: "Días", format: "Formato", platform: "Red", table: "Mesa"
};
/** Tablas donde buscar el nombre de lo que venga por identificador (el insumo de una merma, el plato de un pedido…). */
const NAMED = ["rest_ingredients", "rest_recipes", "rest_suppliers", "shop_products", "reservations", "payees", "utility_services", "trainings", "playlists", "content_folders", "tasks", "chat_rooms"];
const SECRET = /pass|pw$|secret|token|\bpin\b/i;
const NAME_COLUMNS = ["title", "name", "label", "concept", "full_name", "employee_name", "guest_name", "payee_name", "description", "chalet", "text", "body", "number", "id"];
const snake = (k) => k.replace(/[A-Z]/g, (c) => "_" + c.toLowerCase());
const short = (v, n) => { const s = String(v ?? "").replace(/\s+/g, " ").trim(); return s.length > n ? s.slice(0, n - 1) + "…" : s; };

/** ¿Esta petición cambia algo y debe esperar? */
export async function needsApproval(request, path) {
  if (["GET", "HEAD", "OPTIONS"].includes(request.method) || FREE.some((re) => re.test(path))) return false;
  if (/^\/api\/assistant\/actions\//.test(path)) return (await request.clone().json().catch(() => ({})))?.decision !== "cancelar";
  return true;
}

/**
 * Lo que hace un invitado queda en la Bitácora REAL (Eventos → Invitados), con el nombre de su enlace.
 * Lo mismo repetido en menos de 2 minutos se anota una vez, y cada enlace tiene un tope por día.
 * Si no se puede anotar, el invitado sigue como si nada.
 */
export async function guestLog(env, D, access, action, label = "", details = "") {
  if (!access?.id) return;
  try {
    const ago = (ms) => new Date(Date.now() - ms).toISOString(), target = short(label, 180);
    await env.DB.prepare(
      "INSERT INTO audit_logs (id, actor_id, actor_name, actor_email, action, category, target_label, details, created_at) SELECT ?, ?, ?, '', ?, 'guests', ?, ?, ? " +
      "WHERE NOT EXISTS (SELECT 1 FROM audit_logs WHERE actor_id = ? AND category = 'guests' AND action = ? AND target_label = ? AND created_at > ?) " +
      "AND (SELECT COUNT(*) FROM audit_logs WHERE actor_id = ? AND category = 'guests' AND created_at > ?) < ?"
    ).bind(D.makeId("aud"), access.id, access.name, action, target, short(details, 400), new Date().toISOString(), access.id, action, target, ago(12e4), access.id, ago(864e5), MAX_LOGS).run();
  } catch (err) {
    console.error(JSON.stringify({ event: "guest_log_error", message: String(err?.message || err) }));
  }
}

/** «Reservas: crear», para lo que se rechaza sin llegar a describirlo. */
export function quickTitle(method, path) {
  const area = path.startsWith("/api/mail") ? "Correo" : path.startsWith("/api/meetings") ? "Reuniones" : AREAS.find(([p]) => path === p || path.startsWith(p + "/"))?.[1] || "Intranet";
  const verb = method === "DELETE" ? "Borrar" : ACTIONS[path.split("/").pop()] || (method === "POST" ? "Crear o enviar" : "Cambiar");
  return area + ": " + verb.toLowerCase();
}

/** El contenido en texto; los formularios se guardan como pares para poder rehacerlos igual. */
async function readBody(request) {
  const type = (request.headers.get("Content-Type") || "").toLowerCase();
  if (type.startsWith("multipart/form-data")) {
    const form = await request.clone().formData();
    const pairs = [...form.entries()].filter(([, v]) => typeof v === "string");
    const fields = {};
    for (const [k, v] of pairs) fields[k] = k in fields ? [].concat(fields[k], v) : v;
    return { type: "form", body: JSON.stringify(pairs), fields };
  }
  const body = await request.clone().text();
  let fields = {};
  try { fields = JSON.parse(body); } catch { /* sin contenido */ }
  return { type: type.split(";")[0], body, fields: fields && typeof fields === "object" && !Array.isArray(fields) ? fields : { items: fields } };
}

/** Título y detalles en español de lo que se pidió, mirando la muestra para nombrar las cosas. */
async function describe(db, method, path, fields, labels) {
  const [prefix, area, tables] = AREAS.find(([p]) => path === p || path.startsWith(p + "/") || path.startsWith(p + "?")) || ["", "Intranet", []];
  const parts = path.split("?")[0].slice(prefix.length).split("/").filter(Boolean).map((x) => { try { return decodeURIComponent(x); } catch { return x; } });
  let row = null;
  for (const id of parts.filter((x) => /[\d_]/.test(x)).reverse()) {
    for (const t of tables) row ||= await db.prepare("SELECT * FROM " + t + " WHERE " + (t === "media" ? "key" : "id") + " = ?").bind(id).first().catch(() => null);
    if (row) break;
  }
  // Una propuesta del asistente ya trae su título y sus datos en español.
  if (prefix === "/api/assistant") {
    const action = await db.prepare("SELECT kind, payload_json FROM assistant_actions WHERE id = ?").bind(parts[1] || "").first().catch(() => null);
    const p = action ? JSON.parse(action.payload_json || "{}") : {};
    if (action?.kind === "api") return { title: "Asistente: " + (p.title || "propuesta").toLowerCase(), details: (p.fields || []).map(([k, v]) => [k, short(v, 400)]).slice(0, 14) };
    fields = p;
  }
  const last = parts.at(-1) || prefix.split("/").pop();
  const verb = method === "DELETE" ? "Borrar" : ACTIONS[last] || (method === "POST" && !row ? "Crear" : "Cambiar");
  const people = new Map(((await db.prepare("SELECT id, name FROM users UNION ALL SELECT id, full_name FROM employee_records").all().catch(() => ({}))).results || []).map((p) => [p.id, p.name]));
  const ids = new Set();
  const collect = (v, k) => { if (v && typeof v === "object") for (const [a, b] of Object.entries(v)) collect(b, Array.isArray(v) ? k : a); else if (/id$/i.test(k) && v && !people.has(v)) ids.add(String(v)); };
  collect(fields, "");
  if (ids.size) {
    const list = JSON.stringify([...ids].slice(0, 60));
    const found = await db.batch(NAMED.map((t) => db.prepare("SELECT * FROM " + t + " WHERE id IN (SELECT value FROM json_each(?))").bind(list))).catch(() => []);
    for (const r of found) for (const x of r.results || []) people.set(String(x.id), x.name || x.title || x.guest_name || "");
  }
  const say = (k, v) => {
    if (v === null || v === undefined || v === "") return "";
    if (typeof v === "boolean") return v ? "sí" : "no";
    if (Array.isArray(v)) {
      const names = v.map((x) => {
        if (!x || typeof x !== "object") return say("", x);
        const id = Object.entries(x).find(([a, b]) => /id$/i.test(a) && people.has(String(b))), qty = x.qty ?? x.quantity ?? x.counted;
        const n = x.title || x.name || x.label || x.text || x.note || (id && people.get(String(id[1]))) || "";
        return n && (qty !== undefined ? qty + " × " : "") + n + (x.amount ? " " + say("amount", x.amount) : "");
      }).filter(Boolean);
      return names.length ? names.join(", ") : v.length ? String(v.length) : "";
    }
    if (typeof v === "object") return Object.entries(v).map(([a, b]) => (typeof b === "object" ? "" : (labels[a] || FIELDS[a] || a) + ": " + say(a, b))).filter(Boolean).join(", ");
    if (people.has(String(v)) && (typeof v === "string" || /id$/i.test(k))) return people.get(String(v));
    if (/id$/i.test(k)) return "";
    if (/(Cop|_cop)$/.test(k) || (["amount", "salary", "openingCash", "countedCash", "countedCard", "countedTransfer", "cashOut"].includes(k) && Number(v))) return "$" + Number(v).toLocaleString("es-CO");
    if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}.*Z$/.test(String(v))) return new Date(Date.parse(v) - 5 * 36e5).toISOString().slice(0, 16).replace("T", " ");
    // Los identificadores internos no le dicen nada a quien aprueba.
    if (/^[a-z]{2,8}_[a-z0-9_]{4,}$/.test(String(v)) && /\d/.test(String(v))) return "";
    return /^[a-z]+(_[a-z]+)+$/.test(String(v)) ? String(v).replace(/_/g, " ") : String(v);
  };
  const details = [];
  for (const [k, v] of Object.entries(fields || {})) {
    const col = snake(k), before = row && ["PATCH", "PUT"].includes(method) && col in row ? row[col] : undefined;
    // Al editar, muchos formularios mandan todo: se muestra solo lo que cambia.
    if (before !== undefined && (String(before ?? "") === String(typeof v === "boolean" ? Number(v) : v ?? ""))) continue;
    const now = SECRET.test(k) ? (v ? "(oculto)" : "") : say(k, v), was = before === undefined || SECRET.test(k) ? "" : say(k, before);
    if (!now && !was) continue;
    details.push([FIELDS[k] || k.replace(/_/g, " ").replace(/([a-z])([A-Z])/g, "$1 $2").toLowerCase(), short(was ? was + " → " + (now || "vacío") : now, 400)]);
    if (details.length >= 14) break;
  }
  const own = NAME_COLUMNS.map((c) => (row ? row[c] : fields?.[c] ?? fields?.[c.replace(/_([a-z])/g, (_, x) => x.toUpperCase())])).find((v) => typeof v === "string" && v.trim() && !(row && v === row.id));
  const who = row && !own ? people.get(row.employee_id || row.user_id) : "";
  return { title: area + ": " + verb.toLowerCase() + (own || who ? " «" + short(own || who, 70) + "»" : ""), details };
}

/** Guarda el cambio, avisa a quien aprueba y responde al invitado. */
export async function holdChange(request, path, env, ctx, D, access) {
  const cors = D.corsHeaders(request);
  const reply = (status, code, error, change) => D.json({ ok: false, code, error, change }, status, cors);
  const { type, body, fields } = await readBody(request);
  if (body.length > MAX_BODY) return reply(413, "guest_blocked", "Ese cambio es demasiado grande para el modo invitado.");
  const accessId = access?.id || "", name = access?.name || "Página pública de la muestra";
  // Volver a tocar «Guardar» no crea otra solicitud igual.
  const same = await env.DB.prepare("SELECT id, title FROM guest_changes WHERE access_id = ? AND status = 'pendiente' AND method = ? AND path = ? AND body = ? LIMIT 1").bind(accessId, request.method, path, body).first();
  if (same) return reply(409, "guest_pending", PENDING_TEXT, same);
  const n = Number((await env.DB.prepare("SELECT COUNT(*) AS n FROM guest_changes WHERE access_id = ? AND status = 'pendiente'").bind(accessId).first())?.n) || 0;
  if (n >= MAX_PENDING) return reply(429, "guest_blocked", "Ya hay muchos cambios por aprobar. Espera a que los revisen para hacer más.");
  const { title, details } = await describe(env.DEMO_DB, request.method, path, fields, D.capLabels);
  const change = { id: D.makeId("gch"), title };
  await env.DB.prepare("INSERT INTO guest_changes (id, access_id, guest_name, method, path, content_type, body, title, details_json, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)")
    .bind(change.id, accessId, name, request.method, path, type, body, title, JSON.stringify(details), new Date().toISOString()).run();
  ctx.waitUntil(guestLog(env, D, access, "guest_change_asked", title, "Quedó por aprobar"));
  ctx.waitUntil(tellOwner(env, D, name, title).catch((err) => console.error(JSON.stringify({ event: "guest_change_notify_error", message: String(err) }))));
  return reply(409, "guest_pending", PENDING_TEXT, change);
}

/** Un solo aviso sin leer a la vez: si llegan más cambios, se actualiza en vez de sonar por cada uno. */
async function tellOwner(env, D, name, title) {
  const owner = await D.approverId(env);
  if (!owner) return;
  const n = Number((await env.DB.prepare("SELECT COUNT(*) AS n FROM guest_changes WHERE status = 'pendiente'").first())?.n) || 0;
  const head = n > 1 ? "Hay " + n + " cambios de invitados por aprobar" : name + " hizo un cambio por aprobar";
  const text = n > 1 ? "El último, de " + name + ". " + title : title;
  const open = await env.DB.prepare("SELECT id FROM notifications WHERE user_id = ? AND kind = 'guest_change' AND read_at IS NULL LIMIT 1").bind(owner).first();
  if (open) await env.DB.prepare("UPDATE notifications SET title = ?, body = ?, created_at = ? WHERE id = ?").bind(head, text, new Date().toISOString(), open.id).run();
  else await D.notifyUsers(env, { id: null, name }, [owner], { kind: "guest_change", title: head, body: text, section: "users", refId: "invitados" });
}

const COLUMNS = "id, access_id, guest_name, title, details_json, status, result, created_at, decided_at, decided_by_name";
const shape = (r) => ({ id: r.id, guest: r.guest_name, title: r.title, details: JSON.parse(r.details_json || "[]"), status: r.status, result: r.result || null, createdAt: r.created_at, decidedAt: r.decided_at || null, decidedBy: r.decided_by_name || null });

/** Para Sergio: lo que espera (en el orden en que ocurrió) y lo último que se decidió. */
export async function listChanges(env) {
  // Si una aprobación se cortó a la mitad, no se repite sola: se dice que no terminó.
  await env.DB.prepare("UPDATE guest_changes SET status = 'error', body = '', result = 'No se terminó de aplicar. Pídele que lo haga de nuevo.' WHERE status = 'aplicando' AND decided_at < ?").bind(new Date(Date.now() - 12e4).toISOString()).run();
  const [open, done] = await env.DB.batch([
    env.DB.prepare("SELECT " + COLUMNS + " FROM guest_changes WHERE status IN ('pendiente', 'aplicando') ORDER BY created_at LIMIT 300"),
    env.DB.prepare("SELECT " + COLUMNS + " FROM guest_changes WHERE status NOT IN ('pendiente', 'aplicando') ORDER BY decided_at DESC LIMIT 15")
  ]);
  return { pending: (open.results || []).map(shape), decided: (done.results || []).map(shape) };
}

/** Para el invitado: solo los cambios hechos con su enlace. */
export async function ownChanges(env, access) {
  const rows = (await env.DB.prepare("SELECT " + COLUMNS + " FROM guest_changes WHERE access_id = ? ORDER BY created_at DESC LIMIT 40").bind(access.id).all()).results || [];
  return rows.map(shape).map(({ id, title, status, result, createdAt, decidedAt }) => ({ id, title, status, result, createdAt, decidedAt }));
}

/** Aprueba (repite la petición en la muestra) o rechaza. `replay(requests)` la atiende con la base de muestra. */
export async function decideChanges(env, D, user, ids, approve, replay) {
  const out = [];
  for (const id of ids) {
    const nowIso = new Date().toISOString();
    const row = await env.DB.prepare("SELECT * FROM guest_changes WHERE id = ?").bind(id).first();
    // Quien la toma primero la decide: dos toques seguidos no la aplican dos veces.
    const claim = row && await env.DB.prepare("UPDATE guest_changes SET status = ?, decided_at = ?, decided_by_name = ? WHERE id = ? AND status = 'pendiente'").bind(approve ? "aplicando" : "rechazado", nowIso, user.name, id).run();
    if (!claim?.meta?.changes) continue;
    let status = "rechazado", result = null;
    if (approve) {
      const res = await replay(row).catch((err) => { console.error(JSON.stringify({ event: "guest_change_apply_error", message: String(err) })); return null; });
      const data = await res?.json().catch(() => ({}));
      const ok = Boolean(res?.ok) && data?.ok !== false;
      status = ok ? "aprobado" : "error";
      result = ok ? null : short(data?.error || "No se pudo aplicar.", 300);
    }
    await env.DB.prepare("UPDATE guest_changes SET status = ?, result = ?, body = '' WHERE id = ?").bind(status, result, id).run();
    out.push({ id, status, result });
  }
  if (out.length) {
    const count = (s) => out.filter((x) => x.status === s).length;
    await D.logAudit(env, user, { action: "guest_changes_decided", category: "users", targetLabel: "Cambios de invitados", details: approve ? "Aprobó " + count("aprobado") + (count("error") ? " (" + count("error") + " no se pudieron aplicar)" : "") : "Rechazó " + count("rechazado") });
  }
  const left = await env.DB.prepare("SELECT 1 FROM guest_changes WHERE status = 'pendiente' LIMIT 1").first();
  if (!left) await env.DB.prepare("UPDATE notifications SET read_at = ? WHERE kind = 'guest_change' AND read_at IS NULL").bind(new Date().toISOString()).run();
  return out;
}

/** Rehace la petición guardada, a nombre de una sesión interna de la muestra. */
export function rebuildRequest(row, token) {
  const headers = { Authorization: "Bearer " + token };
  let body;
  if (row.content_type === "form") {
    body = new FormData();
    for (const [k, v] of JSON.parse(row.body)) body.append(k, v);
  } else if (row.body) {
    body = row.body;
    headers["Content-Type"] = row.content_type || "application/json";
  }
  if (row.path.startsWith("/api/public/")) delete headers.Authorization;
  return new Request("https://muestra.invalid" + row.path, { method: row.method, headers, body });
}
