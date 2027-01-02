const CLAVE = "pz_audit_guests";
export const INVITADOS_PEDIDOS = "pz-audit-guests";

/** El aviso de que entró un invitado abre la Bitácora en lo que hizo; si ya está abierta, cambia de una vez. */
export function pedirInvitados() {
  sessionStorage.setItem(CLAVE, "1");
  window.dispatchEvent(new Event(INVITADOS_PEDIDOS));
}
export const hayInvitadosPedidos = () => typeof window !== "undefined" && sessionStorage.getItem(CLAVE) === "1";
export const olvidarInvitados = () => sessionStorage.removeItem(CLAVE);
