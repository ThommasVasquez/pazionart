"use client";

import { Fragment, useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { Loader2 } from "lucide-react";
import EnergySoftSignature from "@/components/EnergySoftSignature";
import WhatsAppIcon from "@/components/WhatsAppIcon";
import { usePreferences } from "@/context/PreferencesContext";
import { getApiBase } from "@/lib/intranet";

/**
 * pazionart.com/menu — lo que hay en el restaurante hoy y los seis días siguientes.
 * De lunes a viernes, el menú del día (rotación de 2 semanas de la intranet); sábados,
 * domingos y festivos, la carta. Solo se mira: para pedir está /carta con el QR de la mesa.
 */
interface Dish {
  id: string;
  name: string;
  description: string;
  choices: string[];
  price: number;
  available: boolean;
}
interface Section {
  category: string;
  group: string;
  items: Dish[];
}
interface Day {
  date: string;
  carta: boolean;
  holiday: string | null;
  menu: { soups: string[]; proteins: string[]; sides: string[]; note: string } | null;
}
interface Menu {
  today: string;
  days: Day[];
  price: number;
  sections: Section[];
  whatsapp: string;
  instagram: string;
}

const T = {
  es: {
    locale: "es-CO",
    today: "Hoy",
    dayMenu: "Menú del día",
    carta: "Plato a la carta",
    soups: "Sopas",
    proteins: "Proteínas",
    sides: "Acompañantes",
    soldOut: "Agotado",
    toCarta: "Sábados, domingos y festivos: plato a la carta",
    toDaily: "De lunes a viernes: menú del día",
    waiting: "¡Te esperamos!",
    ask: "Escríbenos por WhatsApp",
    askText: "Hola, vi el menú de Pazionart y quiero hacer una consulta.",
    pending: "El menú de este día se está actualizando. Pregúntanos por WhatsApp.",
    loading: "Cargando el menú…",
    error: "No se pudo cargar el menú.",
    retry: "Intentar de nuevo",
    days: "Elige el día",
  },
  en: {
    locale: "en-US",
    today: "Today",
    dayMenu: "Lunch of the day",
    carta: "À la carte",
    soups: "Soups",
    proteins: "Mains",
    sides: "Sides",
    soldOut: "Sold out",
    toCarta: "Saturdays, Sundays and holidays: à la carte",
    toDaily: "Monday to Friday: lunch of the day",
    waiting: "See you soon!",
    ask: "Message us on WhatsApp",
    askText: "Hi, I saw the Pazionart menu and I have a question.",
    pending: "This day's menu is being updated. Ask us on WhatsApp.",
    loading: "Loading the menu…",
    error: "The menu could not be loaded.",
    retry: "Try again",
    days: "Choose a day",
  },
};

const ORDER = ["desayunos", "entradas", "fuertes", "postres", "bebidas"];
const TITLES: Record<string, { es: string; en: string }> = {
  desayunos: { es: "Desayunos", en: "Breakfast" },
  entradas: { es: "Entradas", en: "Starters" },
  fuertes: { es: "Principales", en: "Main courses" },
  postres: { es: "Postres", en: "Desserts" },
  bebidas: { es: "Bebidas", en: "Drinks" },
  "Bebidas frías": { es: "Bebidas frías", en: "Cold drinks" },
  "Bebidas calientes": { es: "Bebidas calientes", en: "Hot drinks" },
  "Sodas de autor": { es: "Sodas de autor", en: "House sodas" },
  Infusiones: { es: "Infusiones", en: "Herbal teas" },
  Licores: { es: "Licores", en: "Spirits" },
};

const pesos = (n: number) => n.toLocaleString("es-CO", { maximumFractionDigits: 0 });
const dateOf = (iso: string) => new Date(`${iso}T12:00:00Z`);
const format = (iso: string, locale: string, options: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat(locale, { timeZone: "UTC", ...options }).format(dateOf(iso)).replace(/\./g, "");
const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

function Flower({ className }: { className: string }) {
  const url = "url(/brand/flor-carta.svg)";
  return (
    <span
      aria-hidden
      className={`pointer-events-none absolute block aspect-[980/1422] ${className}`}
      style={{ maskImage: url, WebkitMaskImage: url, maskSize: "contain", WebkitMaskSize: "contain", maskRepeat: "no-repeat", WebkitMaskRepeat: "no-repeat" }}
    />
  );
}

export default function MenuPage() {
  const { lang } = usePreferences();
  const t = T[lang];
  const [menu, setMenu] = useState<Menu | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [picked, setPicked] = useState<string | null>(null);
  const loadedAt = useRef(0);
  const top = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await fetch(`${getApiBase()}/api/public/menu`);
        const data = (await res.json()) as Menu & { ok?: boolean };
        if (!res.ok || !data.ok) throw new Error();
        if (!active) return;
        loadedAt.current = Date.now();
        setMenu(data);
        setFailed(false);
      } catch {
        if (active) setFailed(true);
      }
    })();
    // La pestaña puede quedar abierta de un día para otro: al volver a ella se trae lo de hoy.
    const onVisible = () => {
      if (document.visibilityState === "visible" && loadedAt.current && Date.now() - loadedAt.current > 10 * 60_000) setAttempt((n) => n + 1);
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      active = false;
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [attempt]);

  const day = menu?.days.find((d) => d.date === picked) || menu?.days[0] || null;
  const isToday = Boolean(menu && day?.date === menu.today);
  const other = menu && day ? menu.days.find((d) => d.carta !== day.carta) : undefined;
  const phone = (menu?.whatsapp || "").replace(/\D/g, "");
  const pick = (date: string) => {
    setPicked(date);
    top.current?.scrollIntoView({ block: "start" });
  };

  const sections = [...(menu?.sections || [])].sort((a, b) => ORDER.indexOf(a.category) - ORDER.indexOf(b.category));

  const heading = "font-body text-[#8C3F2B] !font-bold !uppercase";

  return (
    <main ref={top} className="relative min-h-dvh overflow-hidden bg-[#FBF7EE] text-[#212B20]">
      <Flower className="bg-[#CBB06F]/30 min-[1800px]:bg-[#CBB06F]/45 w-52 sm:w-72 lg:w-[26rem] -top-10 -right-16 sm:-right-14 rotate-[200deg]" />
      <Flower className="bg-[#A45D41]/15 min-[1800px]:bg-[#A45D41]/30 w-60 sm:w-80 lg:w-[30rem] -bottom-4 left-0" />

      <div className="relative flex min-h-dvh flex-col px-5 sm:px-10 lg:px-16 py-8 sm:py-10">
        <Link href="/" className="mx-auto block" aria-label="Pazionart">
          <Image src="/brand/logo-pazionart.svg" alt="Pazionart" width={270} height={150} priority unoptimized className="h-24 sm:h-28 w-auto" />
        </Link>

        {menu && day ? (
          <>
            <div role="group" aria-label={t.days} className="mt-6 -mx-5 sm:mx-0 flex gap-2 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden px-5 sm:px-0 pb-2 sm:justify-center">
              {menu.days.map((d) => {
                const on = d.date === day.date;
                return (
                  <button
                    key={d.date}
                    type="button"
                    aria-pressed={on}
                    aria-label={`${capital(format(d.date, t.locale, { weekday: "long", day: "numeric", month: "long" }))}: ${d.carta ? t.carta : t.dayMenu}`}
                    onClick={() => setPicked(d.date)}
                    className={`shrink-0 min-w-16 rounded-2xl border px-3 py-2 text-center cursor-pointer transition-colors ${
                      on ? "bg-[#212B20] border-[#212B20] text-[#FBF7EE]" : "bg-[#FBF7EE]/85 border-[#212B20]/20 hover:border-[#212B20]/50"
                    }`}
                  >
                    <span className="block text-xs font-semibold">{d.date === menu.today ? t.today : capital(format(d.date, t.locale, { weekday: "short" }))}</span>
                    <span className="block text-lg font-bold leading-tight">{Number(d.date.slice(8))}</span>
                  </button>
                );
              })}
            </div>

            <div className="my-auto py-8" aria-live="polite">
              <header className="text-center">
                <h1 className="text-5xl sm:text-6xl"><Script text={capital(format(day.date, t.locale, { weekday: "long" }))} /></h1>
                <p className="mt-1 text-sm">
                  {format(day.date, t.locale, { day: "numeric", month: "long" })}
                  {day.holiday && ` · ${day.holiday}`}
                </p>
                <h2 className="font-body mt-3 text-2xl sm:text-3xl !font-extrabold !uppercase">{day.carta ? t.carta : t.dayMenu}</h2>
                {!day.carta && day.menu && menu.price > 0 && <p className="mt-1 text-xl font-semibold text-[#8C3F2B]">${pesos(menu.price)}</p>}
              </header>

              {day.carta ? (
                <div className="mx-auto mt-8 max-w-[110rem] gap-x-12 xl:gap-x-20 md:columns-2 xl:columns-3">
                  {sections.map((s) => {
                    const title = TITLES[s.group]?.[lang] || s.group || TITLES[s.category]?.[lang] || s.category;
                    // Si todo el grupo vale lo mismo, el precio va una sola vez, junto al título (como en la carta impresa).
                    const same = s.items.length > 2 && s.items.every((i) => i.price === s.items[0].price) ? s.items[0].price : 0;
                    return (
                      <section key={s.category + s.group} className="mb-8 break-inside-avoid">
                        <h3 className={`${heading} mb-2 flex items-center gap-2.5 text-lg sm:text-xl`}>
                          <Image src="/brand/simbolo-pazionart.svg" alt="" width={34} height={34} unoptimized className="h-8 w-8 shrink-0" />
                          <span className="flex flex-1 items-baseline gap-2">
                            <span>{title}</span>
                            {same > 0 && <Leader price={same} />}
                          </span>
                        </h3>
                        <ul className="space-y-1.5 pl-[2.7rem] text-[15px] sm:text-base min-[1800px]:text-lg">
                          {s.items.map((i, n) => {
                            const out = isToday && !i.available;
                            const flavors = i.choices.join(", ");
                            const repeated = flavors && s.items[n + 1]?.choices.join(", ") === flavors;
                            const detail = i.description || (repeated ? "" : flavors);
                            return (
                              <li key={i.id}>
                                <span className="flex items-baseline gap-2">
                                  <span className={out ? "line-through opacity-60" : "font-medium"}>{i.name}</span>
                                  {out ? <span className="text-xs font-semibold text-[#8C3F2B]">{t.soldOut}</span> : !same && i.price > 0 && <Leader price={i.price} />}
                                </span>
                                {detail && <span className="block text-sm text-[#212B20]/80">{detail}</span>}
                              </li>
                            );
                          })}
                        </ul>
                      </section>
                    );
                  })}
                </div>
              ) : day.menu ? (
                <div className="mx-auto mt-8 grid max-w-6xl gap-8 text-center md:grid-cols-3 md:gap-10">
                  {([
                    [t.soups, day.menu.soups, ""],
                    [t.proteins, day.menu.proteins, day.menu.note],
                    [t.sides, day.menu.sides, ""],
                  ] as const).map(([title, items, note]) =>
                    items.length ? (
                      <section key={title}>
                        <h3 className={`${heading} inline-block border-b-2 border-dashed border-[#8C3F2B]/60 pb-1 text-base sm:text-lg`}>{title}</h3>
                        <ul className="mt-3 space-y-1.5 text-lg sm:text-xl min-[1800px]:text-2xl">
                          {items.map((x) => (
                            <li key={x} className="text-balance">{x}</li>
                          ))}
                        </ul>
                        {note && <p className="mt-2 text-sm font-medium text-[#8C3F2B]">{note}</p>}
                      </section>
                    ) : null
                  )}
                </div>
              ) : (
                <p className="mx-auto mt-8 max-w-md text-center text-lg">{t.pending}</p>
              )}

              {other && (
                <p className="mt-8 text-center">
                  <button type="button" onClick={() => pick(other.date)} className="cursor-pointer text-sm font-semibold underline decoration-[#8C3F2B]/50 underline-offset-4 hover:decoration-[#8C3F2B]">
                    {day.carta ? t.toDaily : t.toCarta}
                  </button>
                </p>
              )}
            </div>

            <footer className="flex flex-col items-center gap-3 text-center">
              <p className="font-title text-2xl text-[#8C3F2B]">{t.waiting}</p>
              {phone && (
                <a
                  href={`https://wa.me/${phone}?text=${encodeURIComponent(t.askText)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2.5 rounded-full bg-[#212B20] px-6 py-3 text-sm font-semibold text-[#FBF7EE] hover:bg-[#2c392b]"
                >
                  <WhatsAppIcon className="h-5 w-5 shrink-0" /> {t.ask}
                </a>
              )}
              <EnergySoftSignature tone="light" size="sm" className="mt-2" />
            </footer>
          </>
        ) : (
          <div className="m-auto py-16 text-center" aria-live="polite">
            {failed ? (
              <>
                <p>{t.error}</p>
                <button type="button" onClick={() => { setFailed(false); setAttempt((n) => n + 1); }} className="mt-4 cursor-pointer rounded-full bg-[#212B20] px-6 py-3 text-sm font-semibold text-[#FBF7EE]">
                  {t.retry}
                </button>
              </>
            ) : (
              <p><Loader2 className="mr-2 inline h-5 w-5 animate-spin" /> {t.loading}</p>
            )}
          </div>
        )}
      </div>
    </main>
  );
}

/** La letra manuscrita de la marca no trae tildes (muestra «Miercoles»): se dibujan aparte. */
function Script({ text }: { text: string }) {
  return (
    <>
      <span className="sr-only">{text}</span>
      <span aria-hidden>
        {[...text].map((c, i) =>
          /[áéíóú]/.test(c) ? (
            <Fragment key={i}>
              {c}
              <svg viewBox="0 0 14 10" className="inline fill-current" style={{ width: "0.15em", height: "0.107em", verticalAlign: "0.36em", marginLeft: "-0.17em", marginRight: "0.02em" }}>
                <path d="M0.4 9.6C3 6 7 2 11.4 0.3C13.4 -0.3 14.4 1.6 13 3C10 5.6 4 8.4 0.4 9.6Z" />
              </svg>
            </Fragment>
          ) : (
            c
          )
        )}
      </span>
    </>
  );
}

/** Puntos hasta el precio, como en la carta impresa. */
function Leader({ price }: { price: number }) {
  return (
    <>
      <span aria-hidden className="min-w-4 flex-1 border-b-2 border-dotted border-current opacity-35" />
      <span className="shrink-0 tabular-nums font-semibold">{pesos(price)}</span>
    </>
  );
}
