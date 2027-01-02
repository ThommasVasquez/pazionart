"use client";

import { useCallback, useEffect, useState } from "react";
import { LifeBuoy } from "lucide-react";
import { formatDateTimeBogota, intranetFetch } from "@/lib/intranet";

interface Aviso {
  id: string;
  status: "pedida" | "aprobada";
  name: string;
  phone: string;
  reason: string;
  place: string;
  device: string;
  createdAt: string;
  readyAt: string | null;
}

/** Alguien pidió recuperar el acceso de Seguridad informática: Dirección y Seguridad informática pueden cancelarlo. */
export default function RescueNotice({ isLight, seccion }: { isLight: boolean; seccion: string }) {
  const [items, setItems] = useState<Aviso[]>([]);
  const [error, setError] = useState("");
  const cargar = useCallback(() => intranetFetch<{ items: Aviso[] }>("/api/rescate/aviso").then((d) => setItems(d.items)).catch(() => {}), []);
  useEffect(() => {
    void cargar();
  }, [cargar, seccion]);

  const cancelar = async (a: Aviso) => {
    if (!window.confirm("¿Cancelar este rescate? Quien lo pidió tendrá que empezar de nuevo.")) return;
    setError("");
    try {
      await intranetFetch("/api/rescate/cancelar", { method: "POST", body: JSON.stringify({ id: a.id }) });
    } catch (e) {
      setError((e as Error).message);
    }
    await cargar();
  };

  return (
    <>
      {items.map((a) => (
        <div key={a.id} role="alert" className={`mb-4 p-4 rounded-2xl border flex flex-wrap items-center gap-3 ${a.status === "aprobada" ? "border-red-500/50 bg-red-500/10" : "border-amber-500/50 bg-amber-500/10"} ${isLight ? "text-[#1A2219]" : "text-[#F5F2ED]"}`}>
          <LifeBuoy className="w-5 h-5 shrink-0" />
          <div className="flex-1 min-w-[240px] text-sm">
            <p className="font-semibold">{a.status === "aprobada" ? `Seguridad informática pasa a otro equipo el ${formatDateTimeBogota(a.readyAt || "")}` : "Pidieron recuperar el acceso de Seguridad informática"}</p>
            <p><span data-no-i18n>{[a.name, a.phone, a.device, a.place].filter(Boolean).join(" · ")}</span></p>
            {a.reason && <p data-no-i18n>{a.reason}</p>}
            <p>{a.status === "aprobada" ? "Intranet® ya lo verificó. Si no lo reconoces, cancélalo ahora." : "Falta que Intranet® lo verifique. Si no lo reconoces, cancélalo."}</p>
            {error && <p className="text-red-500">{error}</p>}
          </div>
          <button type="button" onClick={() => void cancelar(a)} className="px-4 py-2.5 rounded-xl text-sm font-semibold cursor-pointer bg-[#A45D41] hover:bg-[#bd7356] text-[#F5F2ED]">Cancelar el rescate</button>
        </div>
      ))}
    </>
  );
}
