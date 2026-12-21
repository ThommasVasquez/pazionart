/**
 * Datos legales y consentimiento (Ley 1581 de 2012, Decreto 1377 de 2013
 * compilado en el Decreto 1074 de 2015).
 *
 * ⚠️ Antes de publicar: completar los campos marcados "POR COMPLETAR"
 * (razón social / titular, NIT o cédula y dirección física). El Decreto
 * 1377 exige identificar al responsable con nombre, domicilio, dirección,
 * correo y teléfono en la Política de Tratamiento.
 */
import { BUSINESS } from "@/lib/seo";

export const LEGAL = {
  /** Persona natural o jurídica responsable del tratamiento. */
  responsible: "POR COMPLETAR · Razón social o titular de Pazionart",
  tradeName: BUSINESS.legalName,
  taxId: "POR COMPLETAR · NIT o C.C.",
  address: "POR COMPLETAR · Dirección física, Santa Elena, Medellín, Antioquia",
  email: BUSINESS.email,
  phone: BUSINESS.phoneDisplay,
  /** Fecha de entrada en vigencia de las políticas. */
  effectiveDate: "13 de diciembre de 2026",
  /** Última actualización de la Política de Tratamiento. */
  updatedDate: "21 de diciembre de 2026",
} as const;

export const PRIVACY_POLICY_PATH = "/politica-de-privacidad";
export const COOKIE_POLICY_PATH = "/politica-de-cookies";

/* ------------------------------------------------------------------
 * Registro de consentimiento (se guarda en localStorage del visitante)
 * ------------------------------------------------------------------ */

/** Sube la versión si cambian las políticas: se vuelve a pedir el consentimiento. */
export const CONSENT_VERSION = 1;
export const CONSENT_STORAGE_KEY = "pazionart_consent";
/** Evento para reabrir el aviso de cookies desde cualquier enlace. */
export const OPEN_CONSENT_EVENT = "pazionart:open-consent";
/** Evento que se emite cuando el visitante guarda su elección. */
export const CONSENT_CHANGED_EVENT = "pazionart:consent-changed";

export interface ConsentRecord {
  version: number;
  /** Aceptó la Política de Tratamiento de Datos Personales. */
  privacy: boolean;
  /** Aceptó cookies / almacenamiento no esencial (analítica, marketing). */
  cookies: boolean;
  /** Fecha ISO de la decisión (prueba de la autorización). */
  date: string;
}

export function readConsent(): ConsentRecord | null {
  try {
    const raw = localStorage.getItem(CONSENT_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as ConsentRecord;
    if (parsed?.version !== CONSENT_VERSION) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function saveConsent(privacy: boolean, cookies: boolean): ConsentRecord {
  const record: ConsentRecord = {
    version: CONSENT_VERSION,
    privacy,
    cookies,
    date: new Date().toISOString(),
  };
  try {
    localStorage.setItem(CONSENT_STORAGE_KEY, JSON.stringify(record));
  } catch {}
  window.dispatchEvent(new CustomEvent(CONSENT_CHANGED_EVENT, { detail: record }));
  return record;
}

/**
 * Úsalo antes de cargar cualquier herramienta NO esencial
 * (Google Analytics, Meta Pixel, Clarity, etc.): solo si devuelve true.
 */
export function hasOptionalCookiesConsent(): boolean {
  return readConsent()?.cookies === true;
}

export function openConsentPreferences() {
  window.dispatchEvent(new Event(OPEN_CONSENT_EVENT));
}
