// Lectura de facturas electrónicas de proveedores (UBL 2.1 de la DIAN, anexo técnico 1.9):
// el ZIP que llega por correo trae el AttachedDocument (XML) y la representación gráfica (PDF).

// ---- ZIP mínimo: lee el directorio central y descomprime entradas guardadas o con deflate ----
async function inflateRaw(bytes) {
  const ds = new DecompressionStream("deflate-raw");
  const out = new Response(new Blob([bytes]).stream().pipeThrough(ds));
  return new Uint8Array(await out.arrayBuffer());
}
export async function unzip(buf) {
  const dv = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
  let eocd = -1;
  for (let i = buf.length - 22; i >= Math.max(0, buf.length - 70000); i--) if (dv.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
  if (eocd < 0) throw new Error("El ZIP está dañado.");
  const count = dv.getUint16(eocd + 10, true);
  let p = dv.getUint32(eocd + 16, true);
  const files = [];
  const dec = new TextDecoder();
  for (let k = 0; k < count && p + 46 <= buf.length; k++) {
    if (dv.getUint32(p, true) !== 0x02014b50) break;
    const method = dv.getUint16(p + 10, true);
    const csize = dv.getUint32(p + 20, true);
    const nlen = dv.getUint16(p + 28, true), xlen = dv.getUint16(p + 30, true), clen = dv.getUint16(p + 32, true);
    const local = dv.getUint32(p + 42, true);
    const name = dec.decode(buf.subarray(p + 46, p + 46 + nlen));
    p += 46 + nlen + xlen + clen;
    if (name.endsWith("/")) continue;
    const lnlen = dv.getUint16(local + 26, true), lxlen = dv.getUint16(local + 28, true);
    const start = local + 30 + lnlen + lxlen;
    const raw = buf.subarray(start, start + csize);
    if (raw.length > 20 * 1024 * 1024) continue;
    const data = method === 0 ? raw : method === 8 ? await inflateRaw(raw) : null;
    if (data) files.push({ name, data });
  }
  return files;
}

// ---- XML: búsqueda por nombre de etiqueta sin importar el prefijo del espacio de nombres ----
const decodeEntities = (s) => String(s).replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&#(\d+);/g, (_, d) => String.fromCharCode(Number(d))).replace(/&amp;/g, "&");
function blocks(xml, name) {
  const re = new RegExp("<(?:[\\w-]+:)?" + name + "\\b[^>]*?(?:/>|>([\\s\\S]*?)</(?:[\\w-]+:)?" + name + ">)", "g");
  const out = [];
  let m;
  while ((m = re.exec(xml))) out.push({ full: m[0], inner: m[1] || "" });
  return out;
}
const first = (xml, name) => blocks(xml, name)[0]?.inner?.trim() || "";
const text = (xml, name) => decodeEntities(first(xml, name).replace(/^<!\[CDATA\[([\s\S]*)\]\]>$/, "$1")).trim();
const attr = (full, a) => (full.match(new RegExp("\\b" + a + "=\"([^\"]*)\"")) || [])[1] || "";
const num = (s) => { const v = Number(String(s || "").replace(/,/g, "")); return isFinite(v) ? Math.round(v) : 0; };

function innerInvoice(xml) {
  if (!/<(?:[\w-]+:)?AttachedDocument\b/.test(xml)) return xml;
  // El AttachedDocument trae la factura completa dentro de cac:Attachment/cac:ExternalReference/cbc:Description.
  // Con CDATA se toma el bloque completo (la factura trae sus propias etiquetas Description adentro).
  const cdata = xml.match(/<!\[CDATA\[([\s\S]*?<(?:[\w-]+:)?(?:Invoice|CreditNote|DebitNote)\b[\s\S]*?)\]\]>/);
  if (cdata) return cdata[1];
  for (const att of blocks(xml, "Attachment")) {
    let d = first(att.inner, "Description");
    if (!/<(?:[\w-]+:)?(Invoice|CreditNote|DebitNote)\b/.test(d)) d = decodeEntities(d);
    if (/<(?:[\w-]+:)?(Invoice|CreditNote|DebitNote)\b/.test(d)) return d;
  }
  return xml;
}

export function parseUbl(rawXml) {
  const xml0 = innerInvoice(String(rawXml).replace(/^\uFEFF/, ""));
  const docType = (xml0.match(/<(?:[\w-]+:)?(Invoice|CreditNote|DebitNote)\b/) || [])[1] || "";
  if (!docType) throw new Error("El XML no es una factura electrónica (UBL) de la DIAN.");
  // Se quitan las extensiones (firma, datos del software) y las líneas para leer el encabezado sin confusión.
  const xml = xml0.replace(/<(?:[\w-]+:)?UBLExtensions\b[\s\S]*?<\/(?:[\w-]+:)?UBLExtensions>/, "");
  const linesBlocks = blocks(xml, docType === "Invoice" ? "InvoiceLine" : docType === "CreditNote" ? "CreditNoteLine" : "DebitNoteLine");
  let head = xml;
  for (const b of linesBlocks) head = head.replace(b.full, "");
  const party = (blockName) => {
    const b = first(head, blockName);
    const companyIds = blocks(b, "CompanyID");
    const cid = companyIds[0];
    return {
      name: text(b, "RegistrationName") || text(b, "Name"),
      nit: cid ? decodeEntities(cid.inner).trim() : "",
      dv: cid ? attr(cid.full, "schemeID") : "",
      idType: cid ? attr(cid.full, "schemeName") : "",
      email: text(b, "ElectronicMail"),
      city: text(first(b, "PhysicalLocation") || b, "CityName"),
      address: text(first(b, "AddressLine") || "", "Line")
    };
  };
  const taxes = { iva: 0, inc: 0, ica: 0, other: 0 };
  for (const t of blocks(head, "TaxTotal")) {
    const scheme = text(first(t.inner, "TaxScheme"), "ID");
    const amount = num(text(t.inner, "TaxAmount"));
    if (scheme === "01") taxes.iva += amount; else if (scheme === "04") taxes.inc += amount; else if (scheme === "03") taxes.ica += amount; else taxes.other += amount;
  }
  const withholding = { renta: 0, iva: 0, ica: 0 };
  for (const t of blocks(head, "WithholdingTaxTotal")) {
    const scheme = text(first(t.inner, "TaxScheme"), "ID");
    const amount = num(text(t.inner, "TaxAmount"));
    if (scheme === "06") withholding.renta += amount; else if (scheme === "05") withholding.iva += amount; else if (scheme === "07") withholding.ica += amount;
  }
  const totals = first(head, "LegalMonetaryTotal");
  const id = (head.match(/<(?:[\w-]+:)?ProfileExecutionID[^>]*>[^<]*<\/(?:[\w-]+:)?ProfileExecutionID>\s*<(?:[\w-]+:)?ID[^>]*>([^<]+)</) || [])[1] || text(head, "ID");
  const uuidB = blocks(head, "UUID")[0];
  const dueDate = text(head, "DueDate") || text(first(head, "PaymentMeans"), "PaymentDueDate");
  const lines = linesBlocks.slice(0, 40).map((b) => ({ description: text(first(b.inner, "Item"), "Description"), qty: Number(text(b.inner, "InvoicedQuantity") || text(b.inner, "CreditedQuantity") || 0), total: num(text(b.inner, "LineExtensionAmount")) }));
  return {
    docType,
    number: decodeEntities(id).trim(),
    cufe: uuidB ? decodeEntities(uuidB.inner).trim() : "",
    cufeScheme: uuidB ? attr(uuidB.full, "schemeName") : "",
    issueDate: text(head, "IssueDate"),
    dueDate,
    currency: text(head, "DocumentCurrencyCode") || "COP",
    supplier: party("AccountingSupplierParty"),
    customer: party("AccountingCustomerParty"),
    subtotal: num(text(totals, "LineExtensionAmount")),
    taxExclusive: num(text(totals, "TaxExclusiveAmount")),
    taxInclusive: num(text(totals, "TaxInclusiveAmount")),
    discounts: num(text(totals, "AllowanceTotalAmount")),
    payable: num(text(totals, "PayableAmount")),
    taxes,
    withholding,
    lines,
    notes: text(head, "Note").slice(0, 300)
  };
}

// Retención en la fuente sugerida: base mínima en UVT y tarifa por concepto. Valores por defecto del Decreto 1625 de 2016
// (bases de 27 UVT en compras y 4 UVT en servicios); el contador los ajusta en Parámetros contables, porque el
// Decreto 572 de 2025 (bases de 10 y 2 UVT) estuvo suspendido por el Consejo de Estado en 2026.
export const RETENTION_TABLE = [
  { key: "compras", label: "Compras generales", minUvt: 27, rate: 2.5, rateNoDecl: 3.5 },
  { key: "agricolas", label: "Compras de productos agrícolas o pecuarios sin procesamiento", minUvt: 92, rate: 1.5, rateNoDecl: 1.5 },
  { key: "servicios", label: "Servicios generales", minUvt: 4, rate: 4, rateNoDecl: 6 },
  { key: "transporte", label: "Transporte de carga", minUvt: 4, rate: 1, rateNoDecl: 1 },
  { key: "hotel_rest", label: "Servicios de hoteles, restaurantes y hospedaje", minUvt: 4, rate: 3.5, rateNoDecl: 3.5 },
  { key: "arrendamiento", label: "Arrendamiento de bienes inmuebles", minUvt: 27, rate: 3.5, rateNoDecl: 3.5 },
  { key: "arrendamiento_muebles", label: "Arrendamiento de bienes muebles", minUvt: 0, rate: 4, rateNoDecl: 4 },
  { key: "honorarios_pj", label: "Honorarios y comisiones (persona jurídica)", minUvt: 0, rate: 11, rateNoDecl: 11 },
  { key: "honorarios_pn", label: "Honorarios y comisiones (persona natural)", minUvt: 0, rate: 10, rateNoDecl: 11 }
];
export function suggestConcept(classification, concept = "") {
  const c = String(classification || "").toLowerCase();
  const t = String(concept || "").toLowerCase();
  if (/transporte|flete|acarreo/.test(t)) return "transporte";
  if (c.startsWith("arrendamiento")) return "arrendamiento";
  if (c.startsWith("honorarios")) return c.endsWith("pj") ? "honorarios_pj" : "honorarios_pn";
  if (c.startsWith("servicios")) return "servicios";
  if (c.startsWith("compra")) return /legumbre|verdura|fruta|huevo|leche|papa|campesin|finca/.test(t) ? "agricolas" : "compras";
  return null;
}
