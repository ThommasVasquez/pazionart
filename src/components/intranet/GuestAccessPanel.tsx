"use client";

import { useEffect, useState } from "react";
import { Check, Copy, Eye, KeyRound, Loader2, Plus, RotateCcw } from "lucide-react";
import { formatDateTimeBogota, guestModeUrl, intranetFetch, type GuestChangeDetail } from "@/lib/intranet";
import GuestChangesPanel from "./GuestChangesPanel";
import WhatsAppIcon from "@/components/WhatsAppIcon";

interface GuestAccess {
  id: string;
  name: string;
  key: string;
  expiresAt: string;
  expired: boolean;
  visits: number;
  lastUsedAt: string | null;
}
interface Changes {
  pending: GuestChangeDetail[];
  decided: GuestChangeDetail[];
}

const DURATIONS = [
  [1, "1 día"],
  [7, "7 días"],
  [30, "30 días"],
  [90, "3 meses"],
] as const;

/** Enlaces para que alguien de afuera recorra toda la intranet con datos inventados. */
export default function GuestAccessPanel({ isLight, onOpenPermissions }: { isLight: boolean; onOpenPermissions?: () => void }) {
  const [guests, setGuests] = useState<GuestAccess[]>([]);
  const [changes, setChanges] = useState<Changes>({ pending: [], decided: [] });
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [days, setDays] = useState(7);
  const [busy, setBusy] = useState<string | null>(null);
  const [copied, setCopied] = useState<string | null>(null);
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const surface = isLight ? "bg-white border-[#1A2219]/10" : "bg-[#1B251A] border-[#8D996E]/15";
  const row = isLight ? "bg-[#F7F5EE] border-[#1A2219]/10" : "bg-[#151D14] border-[#8D996E]/15";
  const input = isLight ? "bg-white border-[#1A2219]/15 text-[#1A2219]" : "bg-[#151D14] border-[#8D996E]/25 text-[#F5F2ED]";
  const muted = isLight ? "text-[#5A6258]" : "text-[#B8B3A8]";
  const chip = `inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-semibold cursor-pointer disabled:opacity-50 ${isLight ? "border-[#1A2219]/15 hover:bg-white" : "border-[#8D996E]/25 hover:bg-[#222E21]"}`;

  useEffect(() => {
    let alive = true;
    const load = (first: boolean) =>
      intranetFetch<{ guests: GuestAccess[] } & Changes>("/api/guest-access")
        .then((r) => {
          if (!alive) return;
          setGuests(r.guests);
          setChanges({ pending: r.pending, decided: r.decided });
        })
        .catch((err: Error) => alive && first && setError(err.message));
    void load(true);
    // Los cambios de los invitados van llegando: se revisa cada 15 s mientras la página está a la vista.
    const timer = window.setInterval(() => document.visibilityState === "visible" && void load(false), 15000);
    return () => {
      alive = false;
      window.clearInterval(timer);
    };
  }, []);

  const run = async (key: string, job: () => Promise<void>) => {
    setBusy(key);
    setError(null);
    setNotice(null);
    try {
      await job();
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo completar.");
    } finally {
      setBusy(null);
    }
  };
  const create = (e: React.FormEvent) => {
    e.preventDefault();
    void run("create", async () => {
      const r = await intranetFetch<{ guests: GuestAccess[] }>("/api/guest-access", { method: "POST", body: JSON.stringify({ name, days }) });
      setGuests(r.guests);
      setName("");
      setOpen(false);
      setNotice("Listo. Ajusta sus permisos si quieres y envíale el enlace; nadie más lo recibe por su cuenta.");
    });
  };
  const revoke = (id: string) =>
    run(id, async () => {
      const r = await intranetFetch<{ guests: GuestAccess[] }>(`/api/guest-access/${id}`, { method: "DELETE" });
      setGuests(r.guests);
      setConfirmId(null);
    });
  const reset = () => {
    if (changes.pending.length && !window.confirm("Hay cambios por aprobar y se perderán. ¿Reiniciar la muestra de todos modos?")) return;
    void run("reset", async () => {
      await intranetFetch("/api/guest-access/reset", { method: "POST" });
      setChanges((c) => ({ ...c, pending: [] }));
      setNotice("Los datos de muestra quedaron como al principio.");
    });
  };
  const decide = (ids: string[], approve: boolean, key: string) =>
    void run(key, async () => {
      const failed: string[] = [];
      // De a 25 por vez, en el orden en que los hicieron.
      for (let i = 0; i < ids.length; i += 25) {
        const r = await intranetFetch<{ results: { id: string; status: string; result: string | null }[] } & Changes>("/api/guest-access/changes", {
          method: "POST",
          body: JSON.stringify({ ids: ids.slice(i, i + 25), decision: approve ? "aprobar" : "rechazar" }),
        });
        setChanges({ pending: r.pending, decided: r.decided });
        failed.push(...r.results.filter((x) => x.status === "error").map((x) => x.result || ""));
      }
      if (failed.length) setError(failed.length === 1 ? `No se pudo aplicar: ${failed[0]}` : `${failed.length} cambios no se pudieron aplicar. El motivo está en «Últimos que ya se decidieron».`);
      else setNotice(approve ? "Aprobado. Ya se ve en la muestra." : "Rechazado. No se aplicó nada.");
    });
  const copy = async (g: GuestAccess) => {
    try {
      await navigator.clipboard.writeText(guestModeUrl(g.key));
      setCopied(g.id);
      window.setTimeout(() => setCopied(null), 1800);
    } catch {
      setError("No se pudo copiar. Usa el botón de WhatsApp.");
    }
  };

  return (
    <section className={`rounded-2xl border p-5 ${surface}`} aria-label="Invitados">
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm font-semibold inline-flex items-center gap-2">
            <Eye className="w-4 h-4 text-[#8D996E]" /> Invitados
          </p>
          <p className={`text-xs mt-1 leading-relaxed ${muted}`}>
            Recorren todas las funciones con datos inventados: no ven nada de la empresa. Pueden abrir videollamadas; lo que creen, cambien o borren espera tu aprobación y solo se aplica en la muestra. Qué ve y qué puede hacer cada uno lo decides en Permisos.
          </p>
        </div>
        <button type="button" onClick={() => setOpen(!open)} className={`${chip} shrink-0 self-start`}>
          <Plus className="w-3.5 h-3.5" /> {open ? "Cerrar" : "Nuevo invitado"}
        </button>
      </div>

      {open && (
        <form onSubmit={create} className="mt-4 flex flex-col sm:flex-row gap-2">
          <input required value={name} onChange={(e) => setName(e.target.value)} maxLength={80} aria-label="Para quién es" placeholder="Para quién es (ej.: Hotel El Roble)" className={`flex-1 min-w-0 px-3.5 py-2.5 rounded-xl border text-xs ${input}`} />
          <select value={days} onChange={(e) => setDays(Number(e.target.value))} aria-label="Cuánto dura el acceso" className={`px-3.5 py-2.5 rounded-xl border text-xs ${input}`}>
            {DURATIONS.map(([v, label]) => (
              <option key={v} value={v}>
                Dura {label}
              </option>
            ))}
          </select>
          <button type="submit" disabled={busy === "create"} className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#A45D41] hover:bg-[#bd7356] text-[#F5F2ED] text-xs font-semibold cursor-pointer disabled:opacity-60">
            {busy === "create" && <Loader2 className="w-3.5 h-3.5 animate-spin" />} Crear enlace
          </button>
        </form>
      )}
      {error && <p className="mt-3 text-xs text-red-400">{error}</p>}
      {notice && <p className="mt-3 text-xs text-emerald-500">{notice}</p>}

      <GuestChangesPanel pending={changes.pending} decided={changes.decided} busy={busy} isLight={isLight} onDecide={decide} />

      {guests.length > 0 && (
        <ul className="mt-5 space-y-2">
          {guests.map((g) => (
            <li key={g.id} className={`rounded-xl border px-4 py-3 flex flex-col md:flex-row md:items-center gap-3 ${row}`}>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold truncate">{g.name}</p>
                <p className={`text-[11px] mt-0.5 ${muted}`}>
                  {g.expired ? "Venció" : "Vence"} el {formatDateTimeBogota(g.expiresAt)} · {g.lastUsedAt ? `${g.visits} ${g.visits === 1 ? "visita" : "visitas"}, la última el ${formatDateTimeBogota(g.lastUsedAt)}` : "todavía no ha entrado"}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {!g.expired && (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        sessionStorage.setItem("pz_permissions_person", g.id);
                        onOpenPermissions?.();
                      }}
                      className={chip}
                    >
                      <KeyRound className="w-3.5 h-3.5" /> Permisos
                    </button>
                    <button type="button" onClick={() => void copy(g)} className={chip}>
                      {copied === g.id ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />} {copied === g.id ? "Copiado" : "Copiar enlace"}
                    </button>
                    <a href={`https://wa.me/?text=${encodeURIComponent(`Te invito a conocer la intranet de Pazionart. Todo lo que verás son datos de muestra: ${guestModeUrl(g.key)}`)}`} target="_blank" rel="noreferrer" className={chip}>
                      <WhatsAppIcon className="w-3.5 h-3.5" /> WhatsApp
                    </a>
                  </>
                )}
                <button type="button" disabled={busy === g.id} onClick={() => (confirmId === g.id ? void revoke(g.id) : setConfirmId(g.id))} className="px-3 py-2 rounded-xl text-xs font-semibold text-red-400 cursor-pointer disabled:opacity-50">
                  {confirmId === g.id ? "¿Seguro? Desactivar" : g.expired ? "Quitar" : "Desactivar"}
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
      {guests.length > 0 && (
        <button type="button" onClick={reset} disabled={busy === "reset"} className={`mt-3 inline-flex items-center gap-1.5 text-[11px] font-semibold cursor-pointer disabled:opacity-50 ${muted}`}>
          {busy === "reset" ? <Loader2 className="w-3 h-3 animate-spin" /> : <RotateCcw className="w-3 h-3" />} Reiniciar los datos de muestra ahora
        </button>
      )}
    </section>
  );
}
