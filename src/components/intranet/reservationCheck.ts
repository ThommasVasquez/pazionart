import { formatCop, type ReservationItem } from "@/lib/intranet";
import type { GuestCheckin } from "./GuestRegistryPanel";

/** Un punto de la lista «¿está lista para el check-in?». `fix` dice qué botón lo resuelve. */
export interface CheckPoint {
  label: string;
  ok: boolean;
  missing?: string;
  fix?: "edit" | "pay" | "confirm" | "form";
}
export interface ReservationCheck {
  team: CheckPoint[];
  guest: CheckPoint[];
  /** Cosas que hay que recordar al recibir, sin que falte nada. */
  notes: string[];
  missing: CheckPoint[];
}

export const isBlock = (r: ReservationItem) => r.created_by === "ical" && r.guest_name.startsWith("Bloqueo ");
export const isUnconfirmedBooking = (r: ReservationItem) => r.source === "booking" && r.type === "chalet" && r.status === "pendiente";
const ageAt = (birth: string, at: string) => Number(at.slice(0, 4)) - Number(birth.slice(0, 4)) - (at.slice(5) < birth.slice(5) ? 1 : 0);
const list = (names: string[]) => names.join(", ");

/** Lo mismo que explica el manual de reservas: si cambia aquí, cambia allá. */
export function checkReservation(r: ReservationItem, checkin: GuestCheckin | null, crossed: boolean): ReservationCheck {
  const chalet = r.type === "chalet";
  const generic = /^Reserva (Airbnb|Booking)$/.test(r.guest_name);
  const balance = Math.max(0, r.total_cop - (r.paid_cop || 0));
  const team: CheckPoint[] = [
    { label: "Nombre del huésped", ok: Boolean(r.guest_name.trim()) && !generic, missing: "Escribe el nombre del huésped", fix: "edit" },
    { label: "Celular o correo", ok: Boolean(r.guest_contact?.trim() || checkin?.phone), missing: "Escribe el celular o el correo", fix: "edit" },
    chalet
      ? { label: "Fechas sin cruces", ok: !crossed && Boolean(r.check_out && r.check_out > r.check_in), missing: crossed ? "Hay otra reserva en esas fechas" : "Pon la fecha de salida", fix: "edit" }
      : { label: "Hora", ok: Boolean(r.time_slot?.trim()), missing: "Pon la hora", fix: "edit" },
    isUnconfirmedBooking(r)
      ? { label: "Reserva confirmada", ok: false, missing: "Falta confirmar con el huésped" }
      : { label: "Reserva confirmada", ok: r.status !== "pendiente", missing: "Confirma la reserva", fix: "confirm" },
  ];
  if (!chalet) return { team, guest: [], notes: [], missing: team.filter((p) => !p.ok) };

  team.push({ label: "Valor total", ok: r.total_cop > 0, missing: "Pon el valor total", fix: "edit" });
  // A Airbnb le paga el huésped: aquí solo se anota lo que llega. Booking no cobra por nosotros.
  const later = Boolean(r.pay_on_arrival) && r.total_cop > 0 && balance > 0;
  if (r.source !== "airbnb") team.push(later ? { label: "Paga al llegar", ok: true } : { label: "Pago completo", ok: r.total_cop > 0 && balance === 0, missing: "Falta registrar el pago completo", fix: "pay" });

  const guest: CheckPoint[] = [{ label: "Formulario enviado", ok: Boolean(checkin), missing: "El huésped no ha llenado el formulario", fix: "form" }];
  const notes: string[] = later ? [`Paga al llegar: cóbrale ${formatCop(balance)} antes de entregar el chalet.`] : [];
  if (checkin) {
    const people = checkin.guests;
    const who = (i: number) => `${people[i].firstName} ${people[i].lastName}`.trim() || `Persona ${i + 1}`;
    const without = (test: (i: number) => boolean) => people.map((_, i) => i).filter(test).map(who);
    const names = without((i) => !people[i].firstName || !people[i].lastName);
    const docs = without((i) => !people[i].docType || !people[i].docNumber);
    const births = without((i) => !people[i].birthDate || !people[i].nationality);
    guest.push(
      { label: "Están todas las personas", ok: people.length === r.guests_count, missing: `El formulario trae ${people.length} y la reserva dice ${r.guests_count}`, fix: people.length > r.guests_count ? "edit" : "form" },
      { label: "Nombres y apellidos", ok: !names.length, missing: `Falta el nombre completo: ${list(names)}`, fix: "form" },
      { label: "Documento de cada persona", ok: !docs.length, missing: `Falta el documento: ${list(docs)}`, fix: "form" },
      { label: "Nacimiento y nacionalidad", ok: !births.length, missing: `Falta nacimiento o nacionalidad: ${list(births)}`, fix: "form" },
      { label: "Ciudad del titular", ok: Boolean(people[0]?.residenceCity), missing: "Falta la ciudad donde vive el titular", fix: "form" },
      { label: "WhatsApp del huésped", ok: Boolean(checkin.phone), missing: "Falta el WhatsApp del huésped", fix: "form" },
    );
    if (people.some((p) => p.birthDate && ageAt(p.birthDate, r.check_in) < 18)) notes.push("Viene un menor de edad: pide su registro civil o tarjeta de identidad. Si no llega con sus padres, también la autorización firmada en notaría.");
    if (people.some((p) => p.nationality && p.nationality !== "CO")) notes.push("Viene una persona extranjera: compara el pasaporte y repórtala en el SIRE.");
  }
  return { team, guest, notes, missing: [...team, ...guest].filter((p) => !p.ok) };
}
