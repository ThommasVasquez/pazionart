"use client";

import { useEffect, useState } from "react";
import { ChevronDown, Copy, Loader2, Mail, MessageCircle, Pencil, X } from "lucide-react";
import { intranetFetch } from "@/lib/intranet";

interface QueueItem {
  reservationId: string;
  kind: "confirmacion" | "llegada" | "resena";
  kindLabel: string;
  chalet: string;
  guestName: string;
  contact: string;
  source: string;
  checkIn: string;
  checkOut: string;
  text: string;
}

interface Template {
  kind: string;
  label: string;
  when: string;
  body: string;
  isDefault: boolean;
}

interface Data {
  today: string;
  queue: QueueItem[];
  templates: Template[];
}

const PLATFORM: Record<string, string> = { airbnb: "Airbnb", booking: "Booking" };

function whatsappUrl(contact: string, text: string) {
  let digits = contact.replace(/\D/g, "");
  if (digits.length === 10 && digits.startsWith("3")) digits = "57" + digits;
  if (digits.length < 10) return null;
  return `https://wa.me/${digits}?text=${encodeURIComponent(text)}`;
}

function emailOf(contact: string) {
  const m = contact.match(/[^\s@]+@[^\s@]+\.[^\s@]+/);
  return m ? m[0] : null;
}

function fmt(iso: string) {
  return new Date(iso + "T12:00:00Z").toLocaleDateString("es-CO", { day: "numeric", month: "short", timeZone: "UTC" });
}

function TemplatesModal({ data, isLight, onClose, onSaved }: { data: Data; isLight: boolean; onClose: () => void; onSaved: () => void }) {
  const [bodies, setBodies] = useState<Record<string, string>>(Object.fromEntries(data.templates.map((t) => [t.kind, t.body])));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const muted = isLight ? "text-[#1A2219]/60" : "text-[#F5F2ED]/55";
  const field = `w-full rounded-lg border px-3 py-2 text-sm focus:outline-none font-mono ${isLight ? "bg-white border-[#1A2219]/15 text-[#1A2219]" : "bg-[#0F150E] border-[#8D996E]/20 text-[#F5F2ED]"}`;

  const save = async () => {
    setBusy(true);
    setError(null);
    try {
      for (const t of data.templates) {
        if (bodies[t.kind] !== t.body) {
          await intranetFetch(`/api/guest-messages/templates/${t.kind}`, { method: "PUT", body: JSON.stringify({ body: bodies[t.kind] }) });
        }
      }
      onSaved();
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[120] flex items-start sm:items-center justify-center p-3 bg-black/60 backdrop-blur-sm" role="dialog" aria-modal="true" aria-label="Plantillas">
      <div className={`w-full max-w-2xl max-h-[92vh] overflow-y-auto rounded-2xl border p-5 space-y-4 ${isLight ? "bg-[#FBFAF6] border-[#1A2219]/10 text-[#1A2219]" : "bg-[#151D14] border-[#8D996E]/20 text-[#F5F2ED]"}`}>
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-lg font-semibold font-sans">Plantillas de mensajes</p>
            <p className={`text-xs mt-0.5 ${muted}`}>
              Usa {"{nombre}"}, {"{chalet}"}, {"{llegada}"}, {"{salida}"}, {"{noches}"}, {"{personas}"} y {"{enlace}"} (check-in en línea antes de llegar, encuesta después de salir); se reemplazan con los datos de cada reserva. Completa lo que está entre corchetes.
            </p>
          </div>
          <button type="button" onClick={onClose} aria-label="Cerrar" className="p-1.5 rounded-lg hover:bg-[#8D996E]/15 cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>
        {data.templates.map((t) => (
          <label key={t.kind} className="block">
            <span className="flex items-baseline justify-between text-sm font-semibold mb-1">
              {t.label}
              <span className={`text-[11px] font-normal ${muted}`}>{t.when}</span>
            </span>
            <textarea value={bodies[t.kind]} onChange={(e) => setBodies({ ...bodies, [t.kind]: e.target.value })} rows={8} className={field} />
            {/\[[^\]]+\]/.test(bodies[t.kind]) && <span className="block text-[11px] text-amber-500 mt-1">Tiene partes entre corchetes por completar.</span>}
          </label>
        ))}
        {error && <p className="text-xs text-red-400">{error}</p>}
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} className={`px-4 py-2 text-xs font-semibold cursor-pointer ${muted}`}>
            Cancelar
          </button>
          <button type="button" disabled={busy} onClick={() => void save()} className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#A45D41] hover:bg-[#bd7356] text-[#F5F2ED] text-xs font-semibold cursor-pointer disabled:opacity-50">
            {busy && <Loader2 className="w-3.5 h-3.5 animate-spin" />} Guardar
          </button>
        </div>
      </div>
    </div>
  );
}

export default function GuestMessagesPanel({ isLight, refreshKey, onCount }: { isLight: boolean; refreshKey: number; onCount: (n: number) => void }) {
  const [data, setData] = useState<Data | null>(null);
  const [open, setOpen] = useState(true);
  const [editing, setEditing] = useState(false);
  const [tick, setTick] = useState(0);
  const [copied, setCopied] = useState<string | null>(null);
  const muted = isLight ? "text-[#1A2219]/60" : "text-[#F5F2ED]/55";
  const surface = isLight ? "bg-white border-[#1A2219]/10 text-[#1A2219]" : "bg-[#1B251A] border-[#8D996E]/15 text-[#F5F2ED]";

  useEffect(() => {
    let active = true;
    intranetFetch<Data>("/api/guest-messages")
      .then((d) => active && setData(d))
      .catch(() => active && setData(null));
    return () => {
      active = false;
    };
  }, [tick, refreshKey]);

  const mark = async (q: QueueItem, channel: string) => {
    await intranetFetch("/api/guest-messages/sent", { method: "POST", body: JSON.stringify({ reservationId: q.reservationId, kind: q.kind, channel }) }).catch(() => {});
    setTick((t) => t + 1);
  };

  const send = (q: QueueItem, channel: "whatsapp" | "correo", url: string) => {
    window.open(url, "_blank", "noopener");
    void mark(q, channel);
  };

  const copy = async (q: QueueItem, platform: boolean) => {
    await navigator.clipboard.writeText(q.text).catch(() => {});
    setCopied(q.reservationId + q.kind);
    setTimeout(() => setCopied(null), 2000);
    if (platform) void mark(q, "plataforma");
  };

  const count = data?.queue.length || 0;
  useEffect(() => onCount(count), [count, onCount]);

  if (!data) return null;
  const pendingTpl = data.templates.some((t) => /\[[^\]]+\]/.test(t.body));
  const btn = "inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer";

  return (
    <div className={`rounded-2xl border ${surface}`}>
      <div className="p-4 flex items-center justify-between gap-3">
        <button type="button" onClick={() => setOpen((o) => !o)} className="flex items-start gap-2 text-left cursor-pointer min-w-0">
          <MessageCircle className="w-4 h-4 mt-0.5 text-[#8D996E] shrink-0" />
          <span>
            <span className="block text-sm font-semibold">
              Mensajes a huéspedes {data.queue.length > 0 && <span className="ml-1 px-1.5 py-0.5 rounded-full bg-[#A45D41] text-[#F5F2ED] text-[10px]">{data.queue.length}</span>}
            </span>
            <span className={`block text-xs ${muted}`}>Confirmación al reservar, indicaciones antes de llegar y reseña después de salir.</span>
          </span>
        </button>
        <span className="flex items-center gap-2 shrink-0">
          <button type="button" onClick={() => setEditing(true)} className={`${btn} border border-[#8D996E]/25 ${muted}`}>
            <Pencil className="w-3.5 h-3.5" /> Plantillas
          </button>
          <ChevronDown className={`w-4 h-4 transition-transform ${open ? "rotate-180" : ""}`} />
        </span>
      </div>

      {open && (
        <div className="px-4 pb-4 space-y-3">
          {pendingTpl && (
            <p className="text-xs text-amber-500">Completa en Plantillas lo que está entre corchetes (horarios, cómo llegar, enlace de reseñas) antes de enviar.</p>
          )}
          {data.queue.length === 0 ? (
            <p className={`text-xs ${muted}`}>No hay mensajes por enviar.</p>
          ) : (
            <div className="grid grid-cols-1 xl:grid-cols-2 items-start gap-3">
            {data.queue.map((q) => {
              const wa = whatsappUrl(q.contact, q.text);
              const mail = emailOf(q.contact);
              const platform = PLATFORM[q.source];
              const key = q.reservationId + q.kind;
              return (
                <div key={key} className={`rounded-xl border p-3 space-y-2 ${isLight ? "border-[#1A2219]/10" : "border-[#8D996E]/15"}`}>
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <p className="text-sm">
                      <span className="font-semibold">{q.kindLabel}</span> · {q.guestName} · {q.chalet}
                    </p>
                    <span className={`text-[11px] ${muted}`}>
                      {fmt(q.checkIn)} al {fmt(q.checkOut)}
                      {q.contact ? ` · ${q.contact}` : ""}
                    </span>
                  </div>
                  <p className={`text-xs whitespace-pre-line line-clamp-3 ${muted}`}>{q.text}</p>
                  <div className="flex flex-wrap items-center gap-2">
                    {wa && (
                      <button type="button" onClick={() => send(q, "whatsapp", wa)} className={`${btn} bg-[#25D366] text-[#0b3d1f]`}>
                        <MessageCircle className="w-3.5 h-3.5" /> WhatsApp
                      </button>
                    )}
                    {mail && (
                      <button
                        type="button"
                        onClick={() => send(q, "correo", `mailto:${mail}?subject=${encodeURIComponent("Tu reserva en " + q.chalet)}&body=${encodeURIComponent(q.text)}`)}
                        className={`${btn} border border-[#8D996E]/30`}
                      >
                        <Mail className="w-3.5 h-3.5" /> Correo
                      </button>
                    )}
                    <button type="button" onClick={() => void copy(q, Boolean(platform) && !wa && !mail)} className={`${btn} border border-[#8D996E]/30`}>
                      <Copy className="w-3.5 h-3.5" />
                      {copied === key ? "Copiado" : platform && !wa && !mail ? `Copiar para ${platform}` : "Copiar"}
                    </button>
                    <button type="button" onClick={() => void mark(q, "omitido")} className={`ml-auto text-[11px] underline cursor-pointer ${muted}`}>
                      No enviar
                    </button>
                  </div>
                  {!q.contact && !platform && <p className="text-[11px] text-amber-500">Esta reserva no tiene teléfono ni correo.</p>}
                </div>
              );
            })}
            </div>
          )}
        </div>
      )}

      {editing && (
        <TemplatesModal
          data={data}
          isLight={isLight}
          onClose={() => setEditing(false)}
          onSaved={() => {
            setEditing(false);
            setTick((t) => t + 1);
          }}
        />
      )}
    </div>
  );
}
