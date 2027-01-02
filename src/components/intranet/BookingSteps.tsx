"use client";

import { CircleDollarSign } from "lucide-react";
import { formatDateTimeBogota, type ReservationItem } from "@/lib/intranet";
import { outline, primary, type Tone } from "./talentUi";

interface Props {
  r: ReservationItem;
  today: string;
  tone: Tone;
  onUpdate: (body: Record<string, unknown>) => void;
  onPay: () => void;
  onEdit: () => void;
  onArrive: () => void;
}

/** Booking no cobra por nosotros: aquí se lleva la conversación con el huésped hasta confirmar la reserva. */
export default function BookingSteps({ r, today, tone, onUpdate, onPay, onEdit, onArrive }: Props) {
  const state = r.contact_status || "";
  const here = r.check_in <= today;
  const mark = (contactStatus: string) => onUpdate({ contactStatus });
  const text = state === "respondio" ? r.total_cop > 0 ? "Respondió. Registra el abono, o marca que paga al llegar." : "Respondió. Pon el valor total y registra el abono, o marca que paga al llegar."
    : state === "no_responde" ? "No responde, pero la reserva sigue vigente en Booking. Puede que llegue: tengan el chalet medianamente listo."
    : state === "escrito" ? "Ya le escribieron. Falta que responda."
    : "Booking no le cobra al huésped. Escríbele por el chat de Booking para organizar el pago.";
  const noShow = () => {
    if (window.confirm("¿El huésped no llegó?\n\nLa reserva queda cancelada y el chalet libre. Repórtalo también en Booking para que no cobren la comisión.")) onUpdate({ status: "cancelada" });
  };
  return (
    <div className={`mx-4 mb-4 rounded-xl border p-3 space-y-2.5 ${tone.isLight ? "bg-amber-50 border-amber-500/40" : "bg-amber-500/8 border-amber-500/35"}`}>
      <p className="text-sm">{text}</p>
      {state && r.contact_at && <p className={`text-xs ${tone.muted}`}><span data-no-i18n>{r.contact_by_name}</span> · <span>{formatDateTimeBogota(r.contact_at)}</span></p>}
      <div className="flex flex-wrap gap-2">
        {here && <button type="button" onClick={onArrive} className={primary}>Registrar llegada</button>}
        {here && <button type="button" onClick={noShow} className={outline}>No llegó</button>}
        {!state && <button type="button" onClick={() => mark("escrito")} className={here ? outline : primary}>Ya le escribí</button>}
        {state === "respondio" && <>
          {/* Sin el valor total no se puede anotar un abono. */}
          <button type="button" onClick={r.total_cop > 0 ? onPay : onEdit} className={here ? outline : primary}><CircleDollarSign className="w-4 h-4" /> {r.total_cop > 0 ? "Registrar abono" : "Poner el valor total"}</button>
          <button type="button" onClick={() => onUpdate({ payOnArrival: true })} className={outline}>Paga al llegar</button>
        </>}
        {state !== "respondio" && <button type="button" onClick={() => mark("respondio")} className={state === "escrito" && !here ? primary : outline}>Respondió</button>}
        {state === "escrito" && <button type="button" onClick={() => mark("no_responde")} className={outline}>No responde</button>}
      </div>
    </div>
  );
}
