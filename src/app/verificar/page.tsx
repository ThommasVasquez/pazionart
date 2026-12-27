"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { AlertCircle, BadgeCheck, Loader2, Search, ShieldAlert } from "lucide-react";
import { getApiBase } from "@/lib/intranet";

interface VerifiedDoc {
  kind: string;
  kindLabel: string;
  number: string;
  code: string;
  title: string;
  holder: string;
  issuedAt: string;
  status: "vigente" | "reemplazado" | "anulado" | "ajustado";
  replacedBy: string | null;
  summary: Array<[string, string | number]>;
}

const STATUS: Record<VerifiedDoc["status"], { label: string; text: string; ok: boolean }> = {
  vigente: { label: "Documento auténtico y vigente", text: "Fue expedido por Pazionart y no ha sido modificado.", ok: true },
  ajustado: { label: "Documento auténtico, con nota de ajuste", text: "Fue expedido por Pazionart; después se corrigió con una nota de ajuste.", ok: true },
  reemplazado: { label: "Documento reemplazado", text: "Fue expedido por Pazionart, pero hay una versión más reciente.", ok: false },
  anulado: { label: "Documento anulado", text: "Fue expedido por Pazionart y después se anuló. Ya no tiene validez.", ok: false },
};

function money(v: string | number) {
  return typeof v === "number" ? "$ " + Math.round(v).toLocaleString("es-CO") : v;
}

function Verify() {
  const params = useSearchParams();
  const initial = (params.get("c") || "").toUpperCase();
  const [code, setCode] = useState(initial);
  const [doc, setDoc] = useState<VerifiedDoc | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const check = useCallback(async (value: string) => {
    const clean = value.toUpperCase().replace(/[^A-Z0-9]/g, "");
    if (!clean) return;
    setBusy(true);
    setError(null);
    setDoc(null);
    try {
      const res = await fetch(`${getApiBase()}/api/public/verify?c=${encodeURIComponent(clean)}`);
      const data = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string; document?: VerifiedDoc };
      if (!res.ok || !data.document) throw new Error(data.error || "No se pudo verificar. Intenta de nuevo.");
      setDoc(data.document);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }, []);

  useEffect(() => {
    if (initial) void Promise.resolve().then(() => check(initial));
  }, [initial, check]);

  const st = doc ? STATUS[doc.status] || STATUS.vigente : null;
  return (
    <main className="min-h-screen bg-[#F5F2ED] text-[#1A2219] px-4 py-10">
      <div className="max-w-lg mx-auto space-y-6">
        <Link href="/" className="block w-fit mx-auto">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/brand/logo-pazionart.svg" alt="Pazionart" className="h-24 w-auto" />
        </Link>
        <div className="text-center space-y-1">
          <h1 className="text-2xl font-semibold">Verificar un documento</h1>
          <p className="text-sm text-[#1A2219]/65">Escribe el código de verificación que aparece junto al QR del documento.</p>
        </div>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void check(code);
          }}
          className="flex gap-2"
        >
          <input
            value={code}
            onChange={(e) => setCode(e.target.value.toUpperCase())}
            placeholder="XXXX-XXXX-XXXX"
            autoComplete="off"
            spellCheck={false}
            className="flex-1 rounded-xl border border-[#1A2219]/15 bg-white px-4 py-3 text-base tracking-widest font-mono uppercase focus:outline-none focus:border-[#A45D41]"
          />
          <button type="submit" disabled={busy} className="inline-flex items-center gap-2 px-5 rounded-xl bg-[#A45D41] text-[#F5F2ED] text-sm font-semibold cursor-pointer disabled:opacity-60">
            {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Search className="w-4 h-4" />} Verificar
          </button>
        </form>

        {error && (
          <div className="flex gap-3 p-4 rounded-2xl border border-red-500/30 bg-red-50 text-sm text-red-700">
            <AlertCircle className="w-5 h-5 shrink-0" /> {error}
          </div>
        )}

        {doc && st && (
          <div className="rounded-2xl border border-[#1A2219]/10 bg-white overflow-hidden">
            <div className={`flex gap-3 p-4 ${st.ok ? "bg-emerald-50 text-emerald-800" : "bg-amber-50 text-amber-800"}`}>
              {st.ok ? <BadgeCheck className="w-6 h-6 shrink-0" /> : <ShieldAlert className="w-6 h-6 shrink-0" />}
              <div>
                <p className="font-semibold">{st.label}</p>
                <p className="text-sm">
                  {st.text}
                  {doc.replacedBy ? ` Versión vigente: ${doc.replacedBy}.` : ""}
                </p>
              </div>
            </div>
            <dl className="divide-y divide-[#1A2219]/8 text-sm">
              {[
                ["Tipo", doc.kindLabel],
                ["Número", doc.number],
                ["Detalle", doc.title],
                ["A nombre de", doc.holder],
                ["Expedido", new Date(doc.issuedAt).toLocaleString("es-CO", { dateStyle: "long", timeStyle: "short", timeZone: "America/Bogota" })],
                ...doc.summary.map(([k, v]) => [k, money(v)] as [string, string]),
              ].map(([k, v]) => (
                <div key={k} className="flex justify-between gap-4 px-4 py-2.5">
                  <dt className="text-[#1A2219]/55">{k}</dt>
                  <dd className="text-right font-medium">{v}</dd>
                </div>
              ))}
            </dl>
            <p className="px-4 py-3 text-[11px] text-[#1A2219]/55 bg-[#1A2219]/[0.03]">
              Compara estos datos con el documento que tienes. Si no coinciden, el documento pudo ser alterado: escríbenos a pazionartchalets@gmail.com.
            </p>
          </div>
        )}
      </div>
    </main>
  );
}

export default function VerificarPage() {
  return (
    <Suspense fallback={null}>
      <Verify />
    </Suspense>
  );
}
