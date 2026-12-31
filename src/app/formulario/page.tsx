"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { CheckCircle2, Loader2 } from "lucide-react";
import LogoTexto from "@/components/LogoTexto";
import EnergySoftSignature from "@/components/EnergySoftSignature";
import { usePreferences } from "@/context/PreferencesContext";
import { AUTH_API_BASE, type FormField } from "@/lib/intranet";
import { runForm } from "@/lib/formLogic";
import Bold from "@/components/intranet/Bold";
import FormItems from "@/components/FormItems";

interface PublicForm {
  token: string;
  title: string;
  description: string;
  schema: FormField[];
}
type AnswerMap = Record<string, string | string[]>;

function FormularioInner() {
  const params = useSearchParams();
  // El link propio (pazionart.com/mi-encuesta) muestra esta misma página: el formulario va en la dirección.
  const [query] = useState(() => {
    if (typeof window === "undefined") return "";
    const token = params.get("f");
    if (token) return `t=${encodeURIComponent(token)}`;
    const slug = window.location.pathname.replace(/^\/+|\/+$/g, "");
    return slug && slug !== "formulario" ? `s=${encodeURIComponent(slug)}` : "";
  });
  const { theme } = usePreferences();
  const isLight = theme === "light";

  const [form, setForm] = useState<PublicForm | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [answers, setAnswers] = useState<AnswerMap>({});
  const [status, setStatus] = useState<"idle" | "sending" | "done">("idle");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    if (!query) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- sin enlace no hay nada que cargar
      setLoading(false);
      setLoadError("Este enlace no es válido.");
      return;
    }
    (async () => {
      try {
        const res = await fetch(`${AUTH_API_BASE}/api/public/form?${query}`);
        const data = (await res.json().catch(() => ({}))) as { ok?: boolean; form?: PublicForm; error?: string };
        if (!active) return;
        if (!res.ok || !data.ok || !data.form) {
          setLoadError(data.error || "No se pudo cargar el formulario.");
        } else {
          setForm(data.form);
        }
      } catch {
        if (active) setLoadError("No se pudo cargar el formulario. Revisa tu conexión.");
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [query]);

  const page = isLight ? "bg-[#F5F2ED] text-[#1A2219]" : "bg-[#212B20] text-[#F5F2ED]";
  const card = isLight ? "bg-white border-[#1A2219]/10" : "bg-[#1B251A] border-[#8D996E]/20";
  const muted = isLight ? "text-[#5A6258]" : "text-[#B8B3A8]";
  const field = isLight
    ? "bg-white border-[#1A2219]/20 text-[#1A2219] placeholder-[#1A2219]/35"
    : "bg-[#151D14] border-[#8D996E]/25 text-[#F5F2ED] placeholder-[#F5F2ED]/30";
  const inputCls = `w-full rounded-xl border px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#A45D41]/40 ${field}`;

  const setAnswer = (id: string, value: string | string[]) =>
    setAnswers((a) => ({ ...a, [id]: value }));
  const toggleMulti = (id: string, option: string) =>
    setAnswers((a) => {
      const prev = Array.isArray(a[id]) ? (a[id] as string[]) : [];
      return { ...a, [id]: prev.includes(option) ? prev.filter((x) => x !== option) : [...prev, option] };
    });

  // Lo que se muestra depende de lo que se va respondiendo.
  const run = useMemo(() => runForm(form?.schema || [], answers), [form, answers]);
  const shown = (form?.schema || []).filter((f) => run.visible.has(f.id));
  const required = shown.filter((f) => f.type !== "section" && f.required);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    for (const f of required) {
      const v = answers[f.id];
      const empty = Array.isArray(v) ? v.length === 0 : !v;
      if (empty) {
        setError(`Falta responder: ${f.label}.`);
        return;
      }
    }
    setStatus("sending");
    setError(null);
    try {
      const res = await fetch(`${AUTH_API_BASE}/api/public/form/submit`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token: form?.token, answers: Object.fromEntries(Object.entries(answers).filter(([id]) => run.visible.has(id))) }),
      });
      const data = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
      if (!res.ok || !data.ok) throw new Error(data.error || "No se pudo enviar.");
      setStatus("done");
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo enviar. Intenta de nuevo.");
      setStatus("idle");
    }
  }

  const renderField = (f: FormField) => {
    if (f.type === "section") {
      return (
        <div key={f.id} className="pt-2">
          <h2 className="text-lg font-semibold border-b border-current/15 pb-1"><Bold text={f.label} /></h2>
        </div>
      );
    }
    const v = answers[f.id];
    const str = typeof v === "string" ? v : "";
    const arr = Array.isArray(v) ? v : [];
    const opts = f.options ?? [];
    return (
      <div key={f.id}>
        <label className="block text-sm font-semibold mb-1.5">
          <Bold text={f.label} /> {f.required && <span className="text-[#A45D41]">*</span>}
        </label>
        {f.help && <p className={`text-xs mb-2 ${muted}`}>{f.help}</p>}

        {f.type === "short_text" && (
          <input className={inputCls} value={str} onChange={(e) => setAnswer(f.id, e.target.value)} />
        )}
        {f.type === "long_text" && (
          <textarea className={inputCls} rows={3} value={str} onChange={(e) => setAnswer(f.id, e.target.value)} />
        )}
        {f.type === "number" && (
          <input type="number" className={inputCls} value={str} onChange={(e) => setAnswer(f.id, e.target.value)} />
        )}
        {f.type === "date" && (
          <input type="date" className={inputCls} value={str} onChange={(e) => setAnswer(f.id, e.target.value)} />
        )}
        {f.type === "email" && (
          <input type="email" className={inputCls} value={str} onChange={(e) => setAnswer(f.id, e.target.value)} />
        )}
        {f.type === "phone" && (
          <input type="tel" inputMode="tel" className={inputCls} value={str} onChange={(e) => setAnswer(f.id, e.target.value)} />
        )}
        {f.type === "dropdown" && (
          <select className={inputCls} value={str} onChange={(e) => setAnswer(f.id, e.target.value)}>
            <option value="">Selecciona…</option>
            {opts.map((o) => (
              <option key={o.id} value={o.label}>{o.label}</option>
            ))}
          </select>
        )}
        {f.type === "single_choice" && (
          <div className="space-y-2">
            {opts.map((o) => (
              <label key={o.id} className="flex items-center gap-2.5 cursor-pointer text-sm">
                <input type="radio" name={f.id} checked={str === o.label} onChange={() => setAnswer(f.id, o.label)} className="w-4 h-4 accent-[#A45D41]" />
                {o.label}
              </label>
            ))}
          </div>
        )}
        {f.type === "yes_no" && (
          <div className="flex gap-4">
            {["Sí", "No"].map((o) => (
              <label key={o} className="flex items-center gap-2 cursor-pointer text-sm">
                <input type="radio" name={f.id} checked={str === o} onChange={() => setAnswer(f.id, o)} className="w-4 h-4 accent-[#A45D41]" />
                {o}
              </label>
            ))}
          </div>
        )}
        {f.type === "multiple_choice" && (
          <div className="space-y-2">
            {opts.map((o) => (
              <label key={o.id} className="flex items-center gap-2.5 cursor-pointer text-sm">
                <input type="checkbox" checked={arr.includes(o.label)} onChange={() => toggleMulti(f.id, o.label)} className="w-4 h-4 accent-[#A45D41]" />
                {o.label}
              </label>
            ))}
          </div>
        )}
        {f.type === "rating" && (
          <div className="flex gap-2">
            {[1, 2, 3, 4, 5].map((n) => (
              <button
                key={n}
                type="button"
                onClick={() => setAnswer(f.id, String(n))}
                className={`w-10 h-10 rounded-xl border text-sm font-semibold cursor-pointer ${
                  str === String(n) ? "bg-[#A45D41] text-[#F5F2ED] border-[#A45D41]" : field
                }`}
              >
                {n}
              </button>
            ))}
          </div>
        )}
        {[...(run.messages[f.id] || []), ...(run.end?.fieldId === f.id && (run.end.text || run.end.items.length) ? [run.end] : [])].map((m, i) => (
          <div key={i} aria-live="polite" className="mt-3 space-y-3 rounded-xl bg-[#8D996E]/15 border border-[#8D996E]/30 px-3.5 py-3 text-sm">
            {m.text && <p className="whitespace-pre-wrap"><Bold text={m.text} /></p>}
            {m.items.length > 0 && <FormItems items={m.items} token={form?.token || ""} />}
          </div>
        ))}
      </div>
    );
  };

  return (
    <main className={`min-h-screen transition-colors ${page}`}>
      <div className="mx-auto max-w-2xl px-5 sm:px-8 py-10 sm:py-14 space-y-8">
        <Link href="/" className="inline-block text-xs tracking-widest uppercase font-mono opacity-80 hover:opacity-100">
          ← Pazionart
        </Link>
        <LogoTexto className="h-9 w-auto" fill={isLight ? "#212B20" : "#F5F2ED"} />

        {loading ? (
          <div className={`rounded-2xl border p-10 text-center ${card} ${muted}`}>
            <Loader2 className="w-5 h-5 animate-spin inline mr-2" /> Cargando formulario…
          </div>
        ) : loadError ? (
          <div className={`rounded-2xl border p-8 text-center ${card}`}>
            <p className="text-sm">{loadError}</p>
          </div>
        ) : status === "done" ? (
          <section className={`rounded-2xl border p-8 text-center space-y-3 ${card}`} aria-live="polite">
            <CheckCircle2 className="w-12 h-12 mx-auto text-[#8D996E]" />
            <h2 className="text-xl font-semibold">¡Respuesta enviada!</h2>
            <p className={`text-sm ${muted}`}>Gracias por tomarte el tiempo. Tu respuesta quedó registrada.</p>
            {run.end?.text && <p className="text-sm whitespace-pre-wrap"><Bold text={run.end.text} /></p>}
            {!!run.end?.items.length && <div className="text-left"><FormItems items={run.end.items} token={form?.token || ""} /></div>}
          </section>
        ) : form ? (
          <form onSubmit={onSubmit} className="space-y-6" noValidate>
            <header className="space-y-2">
              <h1 className="text-2xl sm:text-3xl font-semibold"><Bold text={form.title} /></h1>
              {form.description && <p className={`text-sm whitespace-pre-wrap ${muted}`}><Bold text={form.description} /></p>}
            </header>
            <div className={`rounded-2xl border p-5 sm:p-6 space-y-5 ${card}`}>
              {shown.map(renderField)}
              {form.schema.filter((f) => f.type !== "section").length === 0 && (
                <p className={`text-sm ${muted}`}>Este formulario todavía no tiene preguntas.</p>
              )}
            </div>
            {error && (
              <p className="rounded-xl border border-red-400/40 bg-red-500/10 px-4 py-3 text-sm text-red-500" role="alert">
                {error}
              </p>
            )}
            <button
              type="submit"
              disabled={status === "sending"}
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#A45D41] hover:bg-[#bd7356] disabled:opacity-60 text-[#F5F2ED] px-5 py-3 text-sm font-semibold cursor-pointer"
            >
              {status === "sending" ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" /> Enviando…
                </>
              ) : (
                "Enviar respuesta"
              )}
            </button>
          </form>
        ) : null}

        <div className="flex justify-center pt-2">
          <EnergySoftSignature />
        </div>
      </div>
    </main>
  );
}

export default function FormularioPage() {
  return (
    <Suspense fallback={null}>
      <FormularioInner />
    </Suspense>
  );
}
