// Reglas «si responde… entonces…» de los formularios. Lo usan el servidor y la página (src/lib/formLogic.ts):
// así, lo que la persona ve es lo mismo que el servidor exige y guarda.
//
// Una regla vive en la pregunta que la dispara: { id, op, value, action, targets, text }
//   op:     is | not | gte | lte | answered   (en preguntas con opciones, value es el id de la opción)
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
 * visible: ids que se muestran · messages: { idPregunta: [textos] } · end: null o { fieldId, text } · notify: ids de preguntas que avisan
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
      else if (r.action === "message" && r.text) (out.messages[f.id] ||= []).push(String(r.text));
      else if (r.action === "notify") out.notify.push(f.id);
      else if (r.action === "end" && !out.end) out.end = { fieldId: f.id, text: String(r.text || "") };
    }
    if (out.end) break;
  }
  return out;
}

/** Lo que recibe quien responde: sin las reglas de aviso, que son internas. */
export function publicSchema(schema) {
  return list(schema).map((f) => (Array.isArray(f?.rules) ? { ...f, rules: f.rules.filter((r) => r?.action !== "notify") } : f));
}
