/** Link público de una cotización o cuenta por cobrar (la clave decide qué se abre). */
export function billingLink(token: string) {
  const base = typeof window === "undefined" ? "https://pazionart.com" : window.location.origin;
  return `${base}/cobro?t=${token}`;
}

/** WhatsApp con el mensaje listo; sin un celular claro, deja elegir el contacto. */
export function whatsappTo(contact: string, text: string) {
  const digits = (contact.match(/\+?\d[\d\s().-]{7,}\d/)?.[0] || "").replace(/\D/g, "");
  const phone = digits.length === 10 ? `57${digits}` : digits;
  return `https://wa.me/${phone}?text=${encodeURIComponent(text)}`;
}

export function mailTo(contact: string, subject: string, text: string) {
  const mail = contact.match(/[^\s@·,;]+@[^\s@·,;]+\.[^\s@·,;]+/)?.[0] || "";
  return `mailto:${mail}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(text)}`;
}
