"use client";

import { useEffect, useState } from "react";
import { ChevronDown, Loader2, Minus, Plus } from "lucide-react";
import { getApiBase } from "@/lib/intranet";
import { capital, formatDay, pesos, sectionTitle, sortSections, type PublicMenu } from "@/lib/carta";

/** Un plato elegido para un día de la estadía. En el menú del día, `id` es "menu_dia" y `choice`, la proteína. */
export interface MenuPick { date: string; id: string; name: string; choice: string; qty: number }
const DAILY = "menu_dia";
const MAX_LINES = 20;

const T = {
  es: {
    locale: "es-CO", dates: "Elige primero las fechas de tu estadía.", loading: "Cargando la carta…", error: "No se pudo cargar la carta.", retry: "Intentar de nuevo", days: "Elige el día",
    daily: "Menú del día", soups: "Sopas", sides: "Acompañantes", pending: "El menú de este día todavía no está listo. Cuéntanos abajo qué se te antoja.", soldOut: "Agotado hoy", chosen: "Lo que elegiste", less: "Quitar uno", more: "Agregar uno", full: "Llegaste al máximo de platos. Si quieres algo más, escríbelo abajo.",
  },
  en: {
    locale: "en-US", dates: "First choose the dates of your stay.", loading: "Loading the menu…", error: "The menu could not be loaded.", retry: "Try again", days: "Choose a day",
    daily: "Lunch of the day", soups: "Soups", sides: "Sides", pending: "This day's menu isn't ready yet. Tell us below what you'd like.", soldOut: "Sold out today", chosen: "Your picks", less: "Remove one", more: "Add one", full: "You've reached the maximum number of dishes. If you'd like anything else, write it below.",
  },
};

/** La carta de cada día de la estadía, dentro del registro de huéspedes. Lo elegido viaja con el registro. */
export default function StayMenuPicker({ lang, checkIn, checkOut, picks, onChange }: { lang: "es" | "en"; checkIn: string; checkOut: string; picks: MenuPick[]; onChange: (p: MenuPick[]) => void }) {
  const t = T[lang];
  const [loaded, setLoaded] = useState<{ stay: string; menu: PublicMenu | null } | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [picked, setPicked] = useState("");
  const stay = checkIn && checkOut > checkIn ? `from=${checkIn}&to=${checkOut}` : "";
  useEffect(() => {
    if (!stay) return;
    let active = true;
    fetch(`${getApiBase()}/api/public/menu?${stay}`).then((r) => r.json()).then((d) => { if (!d.ok) throw new Error(); if (active) setLoaded({ stay, menu: d }); }).catch(() => active && setLoaded({ stay, menu: null }));
    return () => { active = false; };
  }, [stay, attempt]);

  if (!stay) return <p className="text-sm text-[#F5F2ED]/75">{t.dates}</p>;
  if (loaded?.stay !== stay) return <p role="status" className="flex items-center gap-2 text-sm text-[#F5F2ED]/75"><Loader2 className="w-4 h-4 animate-spin" /> {t.loading}</p>;
  const menu = loaded.menu;
  if (!menu) return <p role="alert" className="text-sm">{t.error} <button type="button" onClick={() => { setLoaded(null); setAttempt((n) => n + 1); }} className="underline text-[#D48B6A] cursor-pointer">{t.retry}</button></p>;

  const day = menu.days.find((d) => d.date === picked) || menu.days[0];
  const same = (p: MenuPick, date: string, id: string, choice: string) => p.date === date && p.id === id && p.choice === choice;
  const qty = (id: string, choice = "") => picks.find((p) => same(p, day.date, id, choice))?.qty || 0;
  const change = (date: string, id: string, name: string, choice: string, by: number) => {
    const now = picks.find((p) => same(p, date, id, choice));
    if (!now) return by > 0 && picks.length < MAX_LINES ? onChange([...picks, { date, id, name, choice, qty: 1 }]) : undefined;
    const next = Math.min(12, now.qty + by);
    onChange(next > 0 ? picks.map((p) => (p === now ? { ...p, qty: next } : p)) : picks.filter((p) => p !== now));
  };
  const stepper = (date: string, id: string, name: string, choice: string, n: number) => {
    const what = choice ? `${name}, ${choice}` : name;
    return (
      <span className="flex items-center gap-1 shrink-0">
        {n > 0 && <>
          <button type="button" aria-label={`${t.less}: ${what}`} onClick={() => change(date, id, name, choice, -1)} className="w-9 h-9 grid place-items-center rounded-full border border-[#F5F2ED]/25 cursor-pointer"><Minus className="w-4 h-4" /></button>
          <span aria-live="polite" className="w-6 text-center text-sm font-semibold tabular-nums">{n}</span>
        </>}
        <button type="button" aria-label={`${t.more}: ${what}`} onClick={() => change(date, id, name, choice, 1)} className="w-9 h-9 grid place-items-center rounded-full bg-[#A45D41] hover:bg-[#bd7356] cursor-pointer"><Plus className="w-4 h-4" /></button>
      </span>
    );
  };
  const short = (iso: string) => capital(formatDay(iso, t.locale, { weekday: "short", day: "numeric", month: "short" }));

  return (
    <div className="space-y-3 min-w-0">
      <div role="group" aria-label={t.days} className="flex flex-wrap gap-2">
        {menu.days.map((d) => {
          const n = picks.reduce((sum, p) => sum + (p.date === d.date ? p.qty : 0), 0);
          return (
            <button key={d.date} type="button" aria-pressed={d === day} onClick={() => setPicked(d.date)} className={`shrink-0 rounded-xl border px-3.5 py-2 text-sm cursor-pointer ${d === day ? "bg-[#F5F2ED] border-[#F5F2ED] text-[#1C1512] font-semibold" : "border-[#F5F2ED]/20 text-[#F5F2ED]/80"}`}>
              {short(d.date)}{n > 0 && <span className="ml-2 rounded-full bg-[#A45D41] px-1.5 py-0.5 text-xs font-semibold text-[#F5F2ED]">{n}</span>}
            </button>
          );
        })}
      </div>

      {day.carta ? (
        <div key={day.date} className="space-y-2">
          {sortSections(menu.sections).map((s) => (
            <details key={s.category + s.group} open={s.category === "fuertes"} className="group rounded-xl border border-[#F5F2ED]/12">
              <summary className="flex items-center justify-between gap-3 px-3.5 py-3 text-sm font-semibold cursor-pointer list-none">{sectionTitle(s, lang)}<ChevronDown className="w-4 h-4 shrink-0 transition-transform group-open:rotate-180" /></summary>
              <ul className="px-3.5 pb-2 md:grid md:grid-cols-2 md:gap-x-8">
                {s.items.map((i) => {
                  const out = day.date === menu.today && !i.available;
                  return (
                    <li key={i.id} className="py-2 border-t border-[#F5F2ED]/10">
                      <div className="flex items-center justify-between gap-3 min-h-9">
                        <span className="min-w-0 text-sm"><span className={out ? "line-through opacity-60" : ""}>{i.name}</span>{i.price > 0 && <span className="ml-2 text-[#D48B6A] whitespace-nowrap">${pesos(i.price)}</span>}{i.description && <span className="block text-xs text-[#F5F2ED]/70">{i.description}</span>}</span>
                        {out ? <span className="text-xs text-[#F5F2ED]/70 shrink-0">{t.soldOut}</span> : !i.choices.length && stepper(day.date, i.id, i.name, "", qty(i.id))}
                      </div>
                      {!out && i.choices.length > 0 && (
                        <div className="flex flex-wrap gap-1.5 pt-1.5">
                          {i.choices.map((c) => {
                            const n = qty(i.id, c);
                            return <button key={c} type="button" aria-label={`${t.more}: ${i.name}, ${c}`} onClick={() => change(day.date, i.id, i.name, c, 1)} className={`rounded-full border px-3 py-2 text-xs cursor-pointer ${n ? "bg-[#A45D41] border-[#A45D41] font-semibold" : "border-[#F5F2ED]/20 text-[#F5F2ED]/85"}`}>{c}{n > 0 && ` · ${n}`}</button>;
                          })}
                        </div>
                      )}
                    </li>
                  );
                })}
              </ul>
            </details>
          ))}
        </div>
      ) : day.menu?.proteins.length ? (
        <div className="rounded-xl border border-[#F5F2ED]/12 px-3.5 py-3 space-y-2">
          <p className="text-sm font-semibold">{t.daily}{menu.price > 0 && <span className="ml-2 text-[#D48B6A]">${pesos(menu.price)}</span>}</p>
          <div className="text-xs text-[#F5F2ED]/75 space-y-0.5">
            {day.menu.soups.length > 0 && <p>{t.soups}: {day.menu.soups.join(", ")}</p>}
            {day.menu.sides.length > 0 && <p>{t.sides}: {day.menu.sides.join(", ")}</p>}
            {day.menu.note && <p>{day.menu.note}</p>}
          </div>
          <ul className="md:grid md:grid-cols-2 md:gap-x-8">
            {day.menu.proteins.map((p) => <li key={p} className="flex items-center justify-between gap-3 py-2 border-t border-[#F5F2ED]/10 text-sm"><span>{p}</span>{stepper(day.date, DAILY, t.daily, p, qty(DAILY, p))}</li>)}
          </ul>
        </div>
      ) : <p className="text-sm text-[#F5F2ED]/75">{t.pending}</p>}

      {picks.length > 0 && (
        <div className="rounded-xl bg-[#A45D41]/15 border border-[#D48B6A]/40 px-3.5 py-3">
          <p className="text-sm font-semibold">{t.chosen}</p>
          <ul>
            {[...picks].sort((a, b) => a.date.localeCompare(b.date)).map((p) => (
              <li key={p.date + p.id + p.choice} className="flex items-center justify-between gap-3 py-1.5 text-sm">
                <span className="min-w-0"><span className="text-[#F5F2ED]/70">{short(p.date)} · </span>{p.id === DAILY ? t.daily : p.name}{p.choice && ` · ${p.choice}`}</span>
                {stepper(p.date, p.id, p.name, p.choice, p.qty)}
              </li>
            ))}
          </ul>
          {picks.length >= MAX_LINES && <p role="status" className="text-xs text-[#F5F2ED]/75 pt-1">{t.full}</p>}
        </div>
      )}
    </div>
  );
}
