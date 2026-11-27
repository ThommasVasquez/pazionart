export const WOMPI_PUBLIC_KEY =
  process.env.NEXT_PUBLIC_WOMPI_PUBLIC_KEY || "pub_prod_OlzWfBzxVSTdh3pF5wySLPLmJK3D8RUp";

export const WOMPI_INTEGRITY_SECRET =
  process.env.WOMPI_INTEGRITY_SECRET || "prod_integrity_FmgrKvPLjBkThbSBP8LINGkeSqlEutTj";

export const WOMPI_API_URL = "https://production.wompi.co/v1";

/**
 * Precios oficiales en COP de Pazionart
 */
export const CHALET_PRICES: Record<string, { full: number; deposit: number }> = {
  "Chalet Susurros": {
    full: 280000,
    deposit: 140000,
  },
  "Chalet Aroma": {
    full: 200000,
    deposit: 100000,
  },
  "Chalet Bruma": {
    full: 200000,
    deposit: 100000,
  },
};

export const RESTAURANT_DEPOSIT = 50000; // Abono para reserva de mesa

/**
 * Genera la firma de integridad SHA-256 usando Web Crypto API (100% compatible con navegador y static export)
 * Cadena: {reference}{amountInCents}{currency}{integritySecret}
 */
export async function generateWompiSignatureBrowser(
  reference: string,
  amountInCents: number,
  currency: string = "COP"
): Promise<string> {
  const text = `${reference}${amountInCents}${currency}${WOMPI_INTEGRITY_SECRET}`;
  const encoder = new TextEncoder();
  const data = encoder.encode(text);
  const hashBuffer = await crypto.subtle.digest("SHA-256", data);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map((b) => b.toString(16).padStart(2, "0")).join("");
}

/**
 * Genera una referencia única para la reserva
 * Ej: PAZ-SUSURROS-1732731800123
 */
export function generateBookingReference(prefix: string = "PAZ"): string {
  const cleanPrefix = prefix.replace(/[^A-Za-z0-9]/g, "").toUpperCase().slice(0, 8);
  const timestamp = Date.now().toString(36).toUpperCase();
  const random = Math.random().toString(36).substring(2, 6).toUpperCase();
  return `${cleanPrefix}-${timestamp}-${random}`;
}

/**
 * Formatea un monto en COP para visualización
 */
export function formatCOP(amount: number): string {
  return new Intl.NumberFormat("es-CO", {
    style: "currency",
    currency: "COP",
    maximumFractionDigits: 0,
  }).format(amount);
}
