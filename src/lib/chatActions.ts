"use client";

import { chatApi } from "./chat";
import { joinMeeting, meetingsApi, type MeetingKind } from "./meetings";

/** Abre (o crea) el chat directo con alguien y lleva a la sección Chat, desde cualquier parte de la intranet. */
export async function openDirectChat(userId: string) {
  const r = await chatApi.direct(userId);
  window.sessionStorage.setItem("pz_chat_room", r.id);
  window.sessionStorage.removeItem("pz_msg_tab");
  window.dispatchEvent(new CustomEvent("pz-go", { detail: { section: "messages", room: r.id } }));
}

/** Llama a alguien: la llamada se abre aquí mismo y queda como mensaje en su chat directo. */
export async function callPerson(userId: string, kind: MeetingKind = "audio") {
  const r = await chatApi.direct(userId);
  const m = await meetingsApi.create({ kind, roomId: r.id });
  joinMeeting(m.id);
}

/** Abre el formulario de anuncio para todo el equipo (en Anuncios). */
export function composeAnnouncement() {
  window.dispatchEvent(new CustomEvent("pz-go", { detail: { section: "announcements" } }));
}

/** Destinatarios que esperan en Correo hasta que el buzón esté listo. */
export const MAIL_DRAFT_KEY = "pz_mail_draft";

/** Abre Correo con un correo nuevo dirigido a todas estas direcciones. */
export function composeMailTo(emails: string[]) {
  window.sessionStorage.setItem(MAIL_DRAFT_KEY, emails.join(", "));
  window.dispatchEvent(new CustomEvent("pz-go", { detail: { section: "mail" } }));
}
