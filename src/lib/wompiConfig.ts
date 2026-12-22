import { CHALETS } from "@/lib/seo";

export const WOMPI_PUBLIC_KEY =
  process.env.NEXT_PUBLIC_WOMPI_PUBLIC_KEY || "pub_prod_OlzWfBzxVSTdh3pF5wySLPLmJK3D8RUp";


export const WOMPI_API_URL = "https://production.wompi.co/v1";

/**
 * Precios oficiales en COP de Pazionart: salen de CHALETS (src/lib/seo.ts), la misma fuente
 * que usan la web, el JSON-LD y llms.txt. El abono es la mitad de la noche.
 */
export const CHALET_PRICES: Record<string, { full: number; deposit: number }> = Object.fromEntries(
  CHALETS.map((c) => [c.name, { full: c.price, deposit: Math.round(c.price / 2) }])
);

export const RESTAURANT_DEPOSIT = 50000; // Abono para reserva de mesa

const AUTH_BASE = process.env.NEXT_PUBLIC_PAZIONART_AUTH_URL || "https://pazionart-auth.energysoftmedia.workers.dev";

/** Rangos ocupados de un chalet (fin exclusivo, formato YYYY-MM-DD). */
export async function fetchChaletAvailability(
  chalet: "susurros" | "aroma" | "bruma"
): Promise<{ start: string; end: string }[]> {
  const res = await fetch(`${AUTH_BASE}/api/public/availability?chalet=${chalet}`);
  const data = (await res.json().catch(() => ({}))) as { busy?: { start: string; end: string }[] };
  return Array.isArray(data.busy) ? data.busy : [];
}

export interface StayQuote {
  nights: number;
  total: number;
  deposit: number;
  base: number;
  minNights: number;
  minSeason: string | null;
  perNight: { date: string; price: number; season: string | null; pct: number }[];
}

/** Precio real de la estadía según las temporadas configuradas en la intranet (null si no se pudo consultar). */
export async function fetchStayQuote(chalet: "susurros" | "aroma" | "bruma", checkIn: string, checkOut: string): Promise<StayQuote | null> {
  try {
    const res = await fetch(`${AUTH_BASE}/api/public/quote?chalet=${chalet}&checkIn=${checkIn}&checkOut=${checkOut}`);
    const data = (await res.json().catch(() => ({}))) as { ok?: boolean } & StayQuote;
    return res.ok && data.ok ? data : null;
  } catch {
    return null;
  }
}

export type WebBookingProduct = "susurros" | "aroma" | "bruma" | "restaurante";

/**
 * Pide al servidor la referencia, el monto y la firma de integridad del pago.
 * El secreto de integridad vive solo en el worker (nunca en el navegador) y el
 * monto lo fija el servidor según el producto: el navegador no puede cambiarlo.
 */
export async function createWompiCheckout(input: {
  product: WebBookingProduct;
  mode: "deposit" | "full";
  name: string;
  email: string;
  phone: string;
  guests: string;
  dates: string;
  checkIn?: string;
  checkOut?: string;
}): Promise<{ reference: string; amountInCents: number; currency: "COP"; signature: string }> {
  let res: Response;
  try {
    res = await fetch(`${AUTH_BASE}/api/public/wompi/checkout`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(input),
    });
  } catch {
    throw new Error("Sin conexión. Intenta de nuevo o reserva por WhatsApp.");
  }
  const data = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string; reference?: string; amountInCents?: number; signature?: string };
  if (!res.ok || !data.ok || !data.reference || !data.signature || !data.amountInCents) {
    throw new Error(data.error || "No se pudo iniciar el pago. Intenta de nuevo o reserva por WhatsApp.");
  }
  return { reference: data.reference, amountInCents: data.amountInCents, currency: "COP", signature: data.signature };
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
