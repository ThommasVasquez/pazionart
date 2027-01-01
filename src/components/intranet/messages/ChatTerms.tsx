"use client";

import { useState } from "react";
import Link from "next/link";
import { Loader2, ShieldCheck } from "lucide-react";
import { PRIVACY_POLICY_PATH } from "@/lib/legal";
import { chatApi, chatWhen, type ChatTerms } from "@/lib/chat";
import { ChatModal } from "./ChatDialogs";
import { chatTheme } from "./theme";

/**
 * Normas de uso de Mensajes y Reuniones (versión 2: llamadas transcritas con acta por IA). Si cambia el texto de fondo, sube
 * CHAT_TERMS_VERSION en el worker: todos las vuelven a aceptar.
 */
function TermsText({ isLight }: { isLight: boolean }) {
  const t = chatTheme(isLight);
  const items: [string, string][] = [
    ["Es para el trabajo.", "Úsalo para coordinar turnos, pedidos, reservas y todo lo del día a día de Pazionart."],
    [
      "Lo que se escribe aquí es información de la empresa.",
      "Conversaciones, fotos, documentos y notas de voz. Con fines laborales, de seguridad y de atención de reclamos, la Dirección puede revisar cualquier conversación, también las privadas y sus ramas.",
    ],
    [
      "Comparte solo lo necesario.",
      "Cuida los datos de huéspedes y compañeros. No envíes contraseñas, datos de tarjetas ni información de salud.",
    ],
    ["Voz a texto.", "Las notas de voz que se pasan a texto las procesa la inteligencia artificial de ENERGYSOFTmedia®, con sus proveedores tecnológicos."],
    [
      "Las llamadas y reuniones se transcriben.",
      "En Reuniones (y al llamar desde un chat), la plataforma de ENERGYSOFTmedia®, con sus proveedores tecnológicos, lleva el audio y el video y transcribe lo que se dice; con esa transcripción, la IA redacta el acta (resumen, decisiones y tareas), que reciben quienes estuvieron. No se graba el video. La transcripción y el acta quedan como información de la empresa.",
    ],
    ["Trato respetuoso siempre.", "No se permiten ofensas, acoso, discriminación ni contenido ajeno al trabajo."],
    [
      "Tu descanso se respeta.",
      "Nadie está obligado a responder fuera de su turno. Puedes silenciar una conversación o apagar los avisos de «Mensajes del chat».",
    ],
    ["Los mensajes se conservan.", "Si alguien sale de la empresa, lo que escribió queda como parte de la información de Pazionart."],
  ];
  return (
    <div className="space-y-3 text-sm">
      <p className={t.muted}>El Chat y Reuniones son las herramientas de comunicación interna de Pazionart. Así funcionan:</p>
      <ol className="space-y-2.5">
        {items.map(([head, body], i) => (
          <li key={head} className="flex gap-3">
            <span className={`shrink-0 w-6 h-6 rounded-full border flex items-center justify-center text-[11px] font-bold ${t.line} ${t.accent}`}>{i + 1}</span>
            <span>
              <strong className="font-semibold">{head}</strong> <span className={t.muted}>{body}</span>
            </span>
          </li>
        ))}
      </ol>
      <p className={`text-xs ${t.muted}`}>
        Tus derechos sobre tus datos personales (conocerlos, actualizarlos, rectificarlos) están en la{" "}
        <Link href={PRIVACY_POLICY_PATH} target="_blank" className={`underline ${t.accent}`}>
          Política de Tratamiento de Datos Personales
        </Link>
        .
      </p>
    </div>
  );
}

/** Antes de usar Mensajes por primera vez (o cuando cambian las normas): leerlas y aceptarlas. */
export function ChatTermsGate({ version, isLight, onAccepted }: { version: number; isLight: boolean; onAccepted: (terms: ChatTerms) => void }) {
  const t = chatTheme(isLight);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const accept = async () => {
    setBusy(true);
    setError(null);
    try {
      const r = await chatApi.acceptTerms(version);
      onAccepted(r.terms);
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo guardar. Intenta de nuevo.");
      setBusy(false);
    }
  };
  return (
    <div className="flex-1 overflow-y-auto">
      <div className="max-w-xl mx-auto px-5 py-8">
        <ShieldCheck className={`w-9 h-9 ${t.accent}`} />
        <p className="mt-3 text-lg font-semibold" role="heading" aria-level={1}>
          Normas de uso del Chat y Reuniones
        </p>
        <p className={`mt-1 mb-5 text-xs ${t.muted}`}>Léelas antes de empezar. Se aceptan una sola vez.</p>
        <TermsText isLight={isLight} />
        {error && <p className="mt-4 text-xs text-red-400">{error}</p>}
        <button
          type="button"
          onClick={accept}
          disabled={busy}
          className={`mt-6 w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold cursor-pointer disabled:opacity-60 ${t.primary}`}
        >
          {busy && <Loader2 className="w-4 h-4 animate-spin" />} Acepto las normas
        </button>
      </div>
    </div>
  );
}

/** Para volver a leerlas cuando se quiera. */
export function ChatTermsDialog({ terms, isLight, onClose }: { terms: ChatTerms; isLight: boolean; onClose: () => void }) {
  const t = chatTheme(isLight);
  return (
    <ChatModal title="Normas de uso del Chat y Reuniones" isLight={isLight} onClose={onClose} wide>
      <TermsText isLight={isLight} />
      {terms.at && <p className={`mt-4 text-xs ${t.faint}`}>Las aceptaste {chatWhen(terms.at)}</p>}
    </ChatModal>
  );
}
