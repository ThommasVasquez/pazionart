"use client";

import { Fragment, useEffect, useMemo, useState } from "react";
import { Check, KeyRound, Loader2, RotateCcw } from "lucide-react";
import { ROLE_LABELS, formatDateTimeBogota, intranetFetch } from "@/lib/intranet";

interface Person {
  id: string;
  name: string;
  email: string;
  role: string;
  jobTitle: string;
  /** Lo que da su rol. */
  roleCaps: Record<string, boolean>;
  /** Solo lo que Sergio cambió respecto al rol. */
  caps: Record<string, boolean>;
  modules: Record<string, boolean>;
  /** Un enlace de invitado (solo ve datos inventados). */
  guest?: boolean;
  expiresAt?: string;
}

interface Option {
  id: string;
  label: string;
}

const roleLabel = (p: Person) => (p.guest ? "Invitado" : ROLE_LABELS[p.role] || p.role);

/** Solo Sergio: qué módulos ve y qué administra cada persona, y cada invitado. */
export default function PermissionsSection({ isLight }: { isLight: boolean }) {
  const surface = isLight ? "bg-white border-[#1A2219]/10 text-[#1A2219]" : "bg-[#1B251A] border-[#8D996E]/15 text-[#F5F2ED]";
  const muted = isLight ? "text-[#5A6258]" : "text-[#B8B3A8]";
  const inputCls = isLight ? "bg-white border-[#1A2219]/15 text-[#1A2219]" : "bg-[#151D14] border-[#8D996E]/20 text-[#F5F2ED]";

  const [people, setPeople] = useState<Person[]>([]);
  const [modules, setModules] = useState<Option[]>([]);
  const [caps, setCaps] = useState<Option[]>([]);
  const [guestCaps, setGuestCaps] = useState<Option[]>([]);
  const [selectedId, setSelectedId] = useState("");
  const [draftModules, setDraftModules] = useState<Record<string, boolean>>({});
  const [draftCaps, setDraftCaps] = useState<Record<string, boolean>>({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const selectPerson = (p: Person | undefined) => {
    if (!p) return;
    setSelectedId(p.id);
    setDraftModules(Object.fromEntries(Object.keys(p.modules).map((k) => [k, p.modules[k]])));
    setDraftCaps({ ...p.roleCaps, ...p.caps });
    setSaved(false);
    setError(null);
  };

  useEffect(() => {
    let alive = true;
    intranetFetch<{ ok: boolean; people: Person[]; guests: Person[]; guestCaps: Option[]; modules: Option[]; caps: Option[] }>("/api/permissions")
      .then((d) => {
        if (!alive) return;
        const all = [...d.people, ...d.guests];
        setPeople(all);
        setModules(d.modules);
        setCaps(d.caps);
        setGuestCaps(d.guestCaps);
        // Desde «Invitados» se llega directo al enlace que se quiere ajustar.
        const wanted = sessionStorage.getItem("pz_permissions_person");
        sessionStorage.removeItem("pz_permissions_person");
        const first = all.find((p) => p.id === wanted) || all[0];
        if (first) {
          setSelectedId(first.id);
          setDraftModules({ ...first.modules });
          setDraftCaps({ ...first.roleCaps, ...first.caps });
        }
      })
      .catch((e: Error) => alive && setError(e.message))
      .finally(() => alive && setLoading(false));
    return () => {
      alive = false;
    };
  }, []);

  const person = useMemo(() => people.find((p) => p.id === selectedId), [people, selectedId]);

  const save = async () => {
    if (!person) return;
    setSaving(true);
    setError(null);
    try {
      const res = await intranetFetch<{ ok: boolean; caps: Record<string, boolean>; modules: Record<string, boolean> }>(
        `/api/permissions/${encodeURIComponent(person.id)}`,
        { method: "PUT", body: JSON.stringify({ caps: draftCaps, modules: draftModules }) }
      );
      setPeople((prev) => prev.map((p) => (p.id === person.id ? { ...p, caps: res.caps, modules: res.modules } : p)));
      setSaved(true);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const resetToRole = () => {
    if (!person) return;
    setDraftModules({});
    setDraftCaps({ ...person.roleCaps });
    setSaved(false);
  };

  const toggle = (on: boolean, onClick: () => void, label: string, hint?: string, key?: string) => (
    <button
      key={key}
      type="button"
      onClick={onClick}
      className={`w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded-xl border text-left cursor-pointer transition-colors ${
        on ? "border-[#8D996E]/50 bg-[#8D996E]/10" : isLight ? "border-[#1A2219]/10" : "border-[#8D996E]/15"
      }`}
    >
      <span className="min-w-0">
        <span className="block text-sm">{label}</span>
        {hint && <span className={`block text-[11px] ${muted}`}>{hint}</span>}
      </span>
      <span
        className={`relative inline-flex h-5 w-9 shrink-0 rounded-full transition-colors ${on ? "bg-[#8D996E]" : isLight ? "bg-[#1A2219]/20" : "bg-[#F5F2ED]/20"}`}
        aria-hidden
      >
        <span className={`absolute top-0.5 h-4 w-4 rounded-full bg-white transition-all ${on ? "left-[18px]" : "left-0.5"}`} />
      </span>
    </button>
  );

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl sm:text-4xl flex items-center gap-3">
          <KeyRound className="w-7 h-7 text-[#8D996E]" /> Permisos
        </h1>
        <p className={`text-sm mt-1 ${muted}`}>
          Solo tú decides qué módulos ve cada persona y cada invitado, y qué puede administrar. Un módulo apagado desaparece de
          su menú y el servidor le niega el acceso. La Bitácora y esta página son solo tuyas: no se le pueden dar a nadie.
        </p>
      </div>

      {error && <div className="p-3 rounded-xl bg-red-500/12 border border-red-500/25 text-xs text-red-400">{error}</div>}

      {loading ? (
        <Loader2 className="w-4 h-4 animate-spin" />
      ) : !person ? (
        <p className={`text-sm ${muted}`}>No hay otras personas activas.</p>
      ) : (
        <div className="grid gap-4 lg:grid-cols-[260px_1fr]">
          <div className={`rounded-2xl border p-2 h-fit ${surface}`}>
            <select
              value={selectedId}
              onChange={(e) => selectPerson(people.find((p) => p.id === e.target.value))}
              className={`lg:hidden w-full px-3 py-2 rounded-xl border text-sm ${inputCls}`}
            >
              {people.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.guest ? `Invitado: ${p.name}` : p.name}
                </option>
              ))}
            </select>
            <div className="hidden lg:block space-y-0.5">
              {people.map((p, i) => {
                const changed = Object.keys(p.caps).length + Object.keys(p.modules).length;
                return (
                  <Fragment key={p.id}>
                  {p.guest && !people[i - 1]?.guest && <p className={`px-3 pt-4 pb-1 text-xs font-semibold ${muted}`}>Invitados</p>}
                  <button
                    type="button"
                    onClick={() => selectPerson(p)}
                    className={`w-full text-left px-3 py-2 rounded-xl cursor-pointer ${p.id === selectedId ? "bg-[#8D996E]/18" : "hover:bg-[#8D996E]/8"}`}
                  >
                    <span className="block text-sm font-medium truncate">{p.name}</span>
                    <span className={`block text-[11px] ${muted}`}>
                      {roleLabel(p)}
                      {changed ? ` · ${changed} cambio${changed === 1 ? "" : "s"}` : ""}
                    </span>
                  </button>
                  </Fragment>
                );
              })}
            </div>
          </div>

          <div className="space-y-4">
            <div className={`rounded-2xl border p-5 space-y-3 ${surface}`}>
              <div>
                <p className="text-lg font-semibold">{person.name}</p>
                <p className={`text-xs ${muted}`}>
                  {person.guest
                    ? `Invitado con datos inventados · el enlace vence el ${formatDateTimeBogota(person.expiresAt || "")}`
                    : `${person.email} · ${roleLabel(person)}${person.jobTitle ? ` · ${person.jobTitle}` : ""}`}
                </p>
              </div>
              <p className="text-sm font-semibold pt-2">Módulos que ve</p>
              <div className="grid gap-2 sm:grid-cols-2">
                {modules.map((m) =>
                  toggle(
                    draftModules[m.id] !== false,
                    () => {
                      setSaved(false);
                      setDraftModules((d) => {
                        const next = { ...d };
                        if (next[m.id] === false) delete next[m.id];
                        else next[m.id] = false;
                        return next;
                      });
                    },
                    m.label,
                    undefined,
                    m.id
                  )
                )}
              </div>
            </div>

            <div className={`rounded-2xl border p-5 space-y-3 ${surface}`}>
              <div>
                <p className="text-sm font-semibold">{person.guest ? "Qué puede hacer y administrar" : "Qué puede administrar"}</p>
                <p className={`text-xs ${muted}`}>
                  {person.guest
                    ? "Un invitado nuevo lo tiene todo encendido. Siempre es sobre la muestra: nunca ve ni cambia nada de la empresa."
                    : `Lo marcado «por su rol» es lo que tiene hoy por ser ${roleLabel(person)}.`}
                </p>
              </div>
              <div className="grid gap-2">
                {(person.guest ? [...guestCaps, ...caps] : caps).map((c) => {
                  const on = Boolean(draftCaps[c.id]);
                  const byRole = Boolean(person.roleCaps[c.id]);
                  const hint = on === byRole ? (byRole && !person.guest ? "Por su rol" : undefined) : on ? "Dado por ti" : "Quitado por ti";
                  return toggle(
                    on,
                    () => {
                      setSaved(false);
                      setDraftCaps((d) => ({ ...d, [c.id]: !d[c.id] }));
                    },
                    c.label,
                    hint,
                    c.id
                  );
                })}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                disabled={saving}
                onClick={() => void save()}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#A45D41] hover:bg-[#bd7356] text-[#F5F2ED] text-sm font-semibold cursor-pointer disabled:opacity-50"
              >
                {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />} Guardar permisos
              </button>
              <button
                type="button"
                onClick={resetToRole}
                className={`inline-flex items-center gap-1.5 text-xs underline cursor-pointer ${muted}`}
              >
                <RotateCcw className="w-3.5 h-3.5" /> {person.guest ? "Encender todo" : "Volver a lo de su rol"}
              </button>
              {saved && <span className="text-xs text-[#8D996E]">Guardado. Aplica de inmediato; su menú se actualiza cuando recargue la intranet.</span>}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
