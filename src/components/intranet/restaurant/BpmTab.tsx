"use client";

import Bold from "../Bold";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  Bug,
  CalendarClock,
  Check,
  ClipboardCheck,
  Download,
  Loader2,
  Plus,
  Printer,
  ShieldCheck,
  Snowflake,
  Sparkles,
  Tag,
  Thermometer,
  Trash2,
  Truck,
  Users,
  X,
} from "lucide-react";
import { formatDateTimeBogota, formatShortDate, intranetFetch, type PazionartUser } from "@/lib/intranet";
import {
  EQUIPO_TYPES,
  LIMPIEZA_FREQ,
  addDays,
  daysBetween,
  documentStatus,
  downloadCsv,
  periodStart,
  type BpmData,
  type BpmItem,
  type BpmLog,
  type BpmLogKind,
  type RestStyles,
} from "@/lib/restaurantChef";

type View = "hoy" | "temperaturas" | "recepcion" | "limpieza" | "rotulado" | "plagas" | "manipuladores";

interface Props {
  user: PazionartUser;
  styles: RestStyles;
}

const VIEWS: { id: View; label: string; icon: typeof Thermometer }[] = [
  { id: "hoy", label: "Hoy", icon: ShieldCheck },
  { id: "temperaturas", label: "Temperaturas", icon: Thermometer },
  { id: "recepcion", label: "Recepción", icon: Truck },
  { id: "limpieza", label: "Limpieza", icon: Sparkles },
  { id: "rotulado", label: "Rotulado y vencimientos", icon: Tag },
  { id: "plagas", label: "Plagas", icon: Bug },
  { id: "manipuladores", label: "Manipuladores", icon: Users },
];

const toneCls = {
  ok: "bg-emerald-500/12 text-emerald-500 border-emerald-500/25",
  warn: "bg-amber-500/12 text-amber-500 border-amber-500/30",
  bad: "bg-red-500/12 text-red-400 border-red-500/25",
};

export default function BpmTab({ user, styles }: Props) {
  const { surface, subSurface, muted, inputCls } = styles;
  const [view, setView] = useState<View>("hoy");
  const [data, setData] = useState<BpmData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const res = await intranetFetch<BpmData & { ok: boolean }>("/api/restaurant/bpm?days=62");
      setData(res);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo cargar Sanidad BPM.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    // Carga inicial; load() solo actualiza estado cuando llega la respuesta.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, [load]);

  const flash = (msg: string) => {
    setNotice(msg);
    setTimeout(() => setNotice((c) => (c === msg ? null : c)), 4000);
  };

  const run = async (fn: () => Promise<unknown>, ok?: string) => {
    setBusy(true);
    setError(null);
    try {
      await fn();
      await load();
      if (ok) flash(ok);
      return true;
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo guardar.");
      return false;
    } finally {
      setBusy(false);
    }
  };

  const postLog = (kind: BpmLogKind, payload: Record<string, unknown>, ok: string, itemId?: string, logDate?: string) =>
    run(
      () =>
        intranetFetch("/api/restaurant/bpm/logs", {
          method: "POST",
          body: JSON.stringify({ kind, itemId, logDate, data: payload }),
        }),
      ok
    );

  const addItem = (kind: string, name: string, payload: Record<string, unknown>, ok: string) =>
    run(() => intranetFetch("/api/restaurant/bpm/items", { method: "POST", body: JSON.stringify({ kind, name, data: payload }) }), ok);

  const removeItem = (id: string) => {
    if (!confirm("¿Quitar de la lista? Sus registros anteriores se conservan.")) return;
    void run(() => intranetFetch(`/api/restaurant/bpm/items/${encodeURIComponent(id)}`, { method: "DELETE" }), "Quitado de la lista.");
  };

  const removeLog = (log: BpmLog) => {
    if (!confirm(`¿Anular este registro de ${log.item_name || log.kind}? Queda constancia en la bitácora.`)) return;
    void run(() => intranetFetch(`/api/restaurant/bpm/logs/${encodeURIComponent(log.id)}`, { method: "DELETE" }), "Registro anulado.");
  };

  const setLotStatus = (log: BpmLog, status: "consumido" | "descartado") =>
    run(
      () => intranetFetch(`/api/restaurant/bpm/logs/${encodeURIComponent(log.id)}`, { method: "PATCH", body: JSON.stringify({ status }) }),
      status === "consumido" ? "Lote marcado como consumido." : "Lote marcado como descartado."
    );

  const today = data?.today || new Date().toISOString().slice(0, 10);
  const items = useMemo(() => data?.items ?? [], [data]);
  const logs = useMemo(() => data?.logs ?? [], [data]);
  const equipos = items.filter((i) => i.kind === "equipo");
  const tareas = items.filter((i) => i.kind === "limpieza");
  const manipuladores = items.filter((i) => i.kind === "manipulador");
  const logsOf = (k: BpmLogKind) => logs.filter((l) => l.kind === k);

  // ---------------------------------------------------- pendientes de hoy
  const pending = useMemo(() => {
    const temps = logs.filter((l) => l.kind === "temperatura" && l.log_date === today);
    const missingTemps = equipos.flatMap((e) =>
      (["am", "pm"] as const).filter((s) => !temps.some((t) => t.item_id === e.id && t.data.shift === s)).map((s) => ({ e, s }))
    );
    const cleaningDue = tareas.filter((t) => {
      const start = periodStart(today, t.data.frequency || "diaria");
      return !logs.some((l) => l.kind === "limpieza" && l.item_id === t.id && l.log_date >= start);
    });
    const lots = logs
      .filter((l) => l.kind === "lote" && l.status === "vigente")
      .map((l) => ({ l, left: daysBetween(today, l.data.expiresOn) }))
      .sort((a, b) => a.left - b.left);
    const lotsDue = lots.filter((x) => x.left <= 1);
    const docAlerts = manipuladores.flatMap((m) =>
      [
        { doc: "Curso de manipulación", st: documentStatus(m.data.courseDate, today) },
        { doc: "Certificado médico", st: documentStatus(m.data.medicalDate, today) },
      ]
        .filter((d) => d.st.tone !== "ok")
        .map((d) => ({ m, ...d }))
    );
    const plagas = logs.filter((l) => l.kind === "plagas").sort((a, b) => b.log_date.localeCompare(a.log_date));
    const lastPlaga = plagas[0];
    const plagaDue = !lastPlaga
      ? "No hay ningún servicio de control de plagas registrado."
      : lastPlaga.data.nextDate && lastPlaga.data.nextDate < today
        ? `El próximo servicio era el ${lastPlaga.data.nextDate} y no se ha registrado.`
        : null;
    const recentAlerts = logs.filter((l) => l.alert && daysBetween(l.log_date, today) <= 7);
    return { missingTemps, cleaningDue, lots, lotsDue, docAlerts, lastPlaga, plagaDue, recentAlerts };
  }, [logs, equipos, tareas, manipuladores, today]);

  const pendingCount =
    pending.missingTemps.length + pending.cleaningDue.length + pending.lotsDue.length + pending.docAlerts.length + (pending.plagaDue ? 1 : 0);

  const field = `w-full px-3 py-2 rounded-lg border text-sm ${inputCls}`;
  const btn = "inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold cursor-pointer disabled:opacity-50";
  const primary = `${btn} bg-[#8D996E] text-[#151D14] hover:bg-[#9fab80]`;
  const ghost = `${btn} border ${subSurface}`;
  const card = `rounded-2xl border p-4 sm:p-5 ${surface}`;

  if (loading) {
    return (
      <div className="py-14 flex items-center justify-center gap-2 text-xs">
        <Loader2 className="w-4 h-4 animate-spin text-[#8D996E]" />
        <span className={muted}>Cargando Sanidad BPM...</span>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className={`${card} flex flex-col lg:flex-row lg:items-center justify-between gap-3`}>
        <div>
          <p className="text-sm font-semibold flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-[#8D996E]" />
            Sanidad BPM · Resolución 2674 de 2013
          </p>
          <p className={`text-xs mt-0.5 ${muted}`}>
            Los registros que pide la Secretaría de Salud en una visita. Cada uno queda con fecha, hora y quién lo hizo; solo Dirección puede anularlos.
          </p>
        </div>
        <span
          className={`self-start lg:self-center px-3 py-1.5 rounded-full border text-xs font-semibold ${pendingCount === 0 ? toneCls.ok : toneCls.warn}`}
        >
          {pendingCount === 0 ? "Todo al día" : `${pendingCount} pendiente${pendingCount === 1 ? "" : "s"} hoy`}
        </span>
      </div>

      <div className="flex gap-1.5 overflow-x-auto pb-1 -mx-1 px-1" data-lenis-prevent>
        {VIEWS.map((v) => {
          const Icon = v.icon;
          const active = view === v.id;
          return (
            <button
              key={v.id}
              type="button"
              onClick={() => setView(v.id)}
              className={`shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border text-xs font-semibold cursor-pointer ${
                active ? "bg-[#8D996E] text-[#151D14] border-[#8D996E]" : `${subSurface} ${muted}`
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {v.label}
            </button>
          );
        })}
      </div>

      {error && <div className="p-3 rounded-xl bg-red-500/12 border border-red-500/25 text-xs text-red-400">{error}</div>}
      {notice && <div className="p-3 rounded-xl bg-emerald-500/12 border border-emerald-500/25 text-xs text-emerald-500">{notice}</div>}

      {view === "hoy" && (
        <div className="grid lg:grid-cols-2 gap-4">
          <section className={card}>
            <Title icon={Thermometer} text="Temperaturas de hoy" muted={muted} />
            {equipos.length === 0 ? (
              <Empty muted={muted} text="Agrega tus neveras, congeladores y baño maría en «Temperaturas»." />
            ) : (
              <div className="space-y-2 mt-3">
                {equipos.map((e) => (
                  <TempQuick
                    key={e.id}
                    equipo={e}
                    todayLogs={logs.filter((l) => l.kind === "temperatura" && l.item_id === e.id && l.log_date === today)}
                    busy={busy}
                    field={field}
                    primary={primary}
                    muted={muted}
                    subSurface={subSurface}
                    onSave={(value, shift, action) =>
                      postLog("temperatura", { value, shift, action }, `Temperatura de ${e.name} registrada.`, e.id)
                    }
                  />
                ))}
              </div>
            )}
          </section>

          <section className={card}>
            <Title icon={Sparkles} text="Limpieza y desinfección pendiente" muted={muted} />
            {tareas.length === 0 ? (
              <Empty muted={muted} text="Crea el plan de limpieza en «Limpieza»." />
            ) : pending.cleaningDue.length === 0 ? (
              <Ok text="Todas las tareas del periodo están hechas." />
            ) : (
              <ul className="space-y-2 mt-3">
                {pending.cleaningDue.map((t) => (
                  <li key={t.id} className={`flex items-center justify-between gap-3 p-3 rounded-xl border ${subSurface}`}>
                    <div className="min-w-0">
                      <p className="text-sm font-medium truncate">{t.name}</p>
                      <p className={`text-[11px] ${muted}`}>
                        {LIMPIEZA_FREQ[t.data.frequency as keyof typeof LIMPIEZA_FREQ]} · {t.data.area || "Cocina"}
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={busy}
                      className={primary}
                      onClick={() => postLog("limpieza", { product: t.data.method || "" }, `«${t.name}» marcada como hecha.`, t.id)}
                    >
                      <Check className="w-3.5 h-3.5" /> Hecha
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className={card}>
            <Title icon={CalendarClock} text="Vencen hoy o mañana" muted={muted} />
            {pending.lotsDue.length === 0 ? (
              <Ok text="Ningún producto rotulado vence hoy ni mañana." />
            ) : (
              <ul className="space-y-2 mt-3">
                {pending.lotsDue.map(({ l, left }) => (
                  <LotRow key={l.id} log={l} left={left} busy={busy} muted={muted} subSurface={subSurface} ghost={ghost} onStatus={setLotStatus} />
                ))}
              </ul>
            )}
          </section>

          <section className={card}>
            <Title icon={AlertTriangle} text="Alertas" muted={muted} />
            <ul className="space-y-2 mt-3 text-sm">
              {pending.plagaDue && <AlertLine text={`Control de plagas: ${pending.plagaDue}`} />}
              {pending.docAlerts.map((d) => (
                <AlertLine key={d.m.id + d.doc} text={`${d.m.name}: ${d.doc.toLowerCase()} · ${d.st.label}`} />
              ))}
              {pending.recentAlerts.map((l) => (
                <AlertLine
                  key={l.id}
                  text={
                    l.kind === "temperatura"
                      ? `${formatShortDate(l.log_date)} · ${l.item_name} a ${l.data.value} °C → ${l.data.action}`
                      : `${formatShortDate(l.log_date)} · Recepción de ${l.item_name}: ${l.status}${l.data.notes ? ` (${l.data.notes})` : ""}`
                  }
                />
              ))}
              {!pending.plagaDue && pending.docAlerts.length === 0 && pending.recentAlerts.length === 0 && (
                <Ok text="Sin alertas en los últimos 7 días." />
              )}
            </ul>
          </section>
        </div>
      )}

      {view === "temperaturas" && (
        <TemperaturesView
          equipos={equipos}
          logs={logsOf("temperatura")}
          today={today}
          user={user}
          busy={busy}
          styles={styles}
          field={field}
          primary={primary}
          ghost={ghost}
          card={card}
          onAdd={(name, payload) => addItem("equipo", name, payload, `Equipo «${name}» agregado.`)}
          onRemove={removeItem}
          onDeleteLog={removeLog}
          onSave={(e, value, shift, action, date) =>
            postLog("temperatura", { value, shift, action }, `Temperatura de ${e.name} registrada.`, e.id, date)
          }
        />
      )}

      {view === "recepcion" && (
        <ReceptionView
          logs={logsOf("recepcion")}
          today={today}
          user={user}
          busy={busy}
          styles={styles}
          field={field}
          primary={primary}
          ghost={ghost}
          card={card}
          onSave={(payload) =>
            postLog("recepcion", payload, payload.accepted ? "Recepción registrada." : "Recepción registrada como RECHAZADA.")
          }
          onDeleteLog={removeLog}
        />
      )}

      {view === "limpieza" && (
        <CleaningView
          tareas={tareas}
          logs={logsOf("limpieza")}
          today={today}
          user={user}
          busy={busy}
          styles={styles}
          field={field}
          primary={primary}
          ghost={ghost}
          card={card}
          onAdd={(name, payload) => addItem("limpieza", name, payload, `Tarea «${name}» agregada al plan.`)}
          onRemove={removeItem}
          onDone={(t) => postLog("limpieza", { product: t.data.method || "" }, `«${t.name}» marcada como hecha.`, t.id)}
          onDeleteLog={removeLog}
        />
      )}

      {view === "rotulado" && (
        <LabelsView
          lots={pending.lots}
          closed={logsOf("lote").filter((l) => l.status !== "vigente")}
          today={today}
          busy={busy}
          styles={styles}
          field={field}
          primary={primary}
          ghost={ghost}
          card={card}
          onSave={(payload) => postLog("lote", payload, `«${payload.product}» rotulado.`)}
          onStatus={setLotStatus}
        />
      )}

      {view === "plagas" && (
        <PestsView
          logs={logsOf("plagas")}
          today={today}
          user={user}
          busy={busy}
          styles={styles}
          field={field}
          primary={primary}
          card={card}
          onSave={(payload, date) => postLog("plagas", payload, "Servicio de control de plagas registrado.", undefined, date)}
          onDeleteLog={removeLog}
        />
      )}

      {view === "manipuladores" && (
        <HandlersView
          items={manipuladores}
          today={today}
          user={user}
          busy={busy}
          styles={styles}
          field={field}
          primary={primary}
          ghost={ghost}
          card={card}
          onAdd={(name, payload) => addItem("manipulador", name, payload, `${name} agregado(a).`)}
          onUpdate={(id, payload) =>
            run(
              () => intranetFetch(`/api/restaurant/bpm/items/${encodeURIComponent(id)}`, { method: "PATCH", body: JSON.stringify({ data: payload }) }),
              "Documentos actualizados."
            )
          }
          onRemove={removeItem}
        />
      )}
    </div>
  );
}

// =========================================================== piezas comunes
function Title({ icon: Icon, text, muted, right }: { icon: typeof Thermometer; text: string; muted: string; right?: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2">
      <p className="text-sm font-semibold flex items-center gap-2">
        <Icon className="w-4 h-4 text-[#8D996E]" />
        {text}
      </p>
      {right ?? <span className={muted} />}
    </div>
  );
}

function Empty({ text, muted }: { text: string; muted: string }) {
  return <p className={`text-xs mt-3 ${muted}`}>{text}</p>;
}

function Ok({ text }: { text: string }) {
  return (
    <p className="text-xs mt-3 text-emerald-500 flex items-center gap-1.5">
      <Check className="w-3.5 h-3.5" />
      {text}
    </p>
  );
}

function AlertLine({ text }: { text: string }) {
  return (
    <li className="flex items-start gap-2 text-xs text-amber-500">
      <AlertTriangle className="w-3.5 h-3.5 mt-0.5 shrink-0" />
      <span>{text}</span>
    </li>
  );
}

function Label({ text, children }: { text: string; children: React.ReactNode }) {
  return (
    <label className="block space-y-1">
      <span className="text-[11px] font-semibold uppercase tracking-wide opacity-70">{text}</span>
      {children}
    </label>
  );
}

function LogMeta({ log, muted }: { log: BpmLog; muted: string }) {
  return (
    <span className={`text-[11px] ${muted}`}>
      {log.actor_name} · {formatDateTimeBogota(log.created_at)}
    </span>
  );
}

function DeleteLogBtn({ log, user, onDelete }: { log: BpmLog; user: PazionartUser; onDelete: (l: BpmLog) => void }) {
  if (!user.canManageOperations) return null;
  return (
    <button type="button" onClick={() => onDelete(log)} className="p-1.5 rounded-md text-red-400 hover:bg-red-500/10 cursor-pointer" aria-label="Anular registro">
      <Trash2 className="w-3.5 h-3.5" />
    </button>
  );
}

function inRange(e: BpmItem, value: number) {
  return value >= Number(e.data.min) && value <= Number(e.data.max);
}

// ================================================================ temperaturas
function TempQuick({
  equipo,
  todayLogs,
  busy,
  field,
  primary,
  muted,
  subSurface,
  onSave,
}: {
  equipo: BpmItem;
  todayLogs: BpmLog[];
  busy: boolean;
  field: string;
  primary: string;
  muted: string;
  subSurface: string;
  onSave: (value: number, shift: "am" | "pm", action: string) => Promise<boolean>;
}) {
  const nowShift: "am" | "pm" = Number(new Intl.DateTimeFormat("en-US", { hour: "numeric", hour12: false, timeZone: "America/Bogota" }).format(new Date())) < 13 ? "am" : "pm";
  const [value, setValue] = useState("");
  const [shift, setShift] = useState<"am" | "pm">(nowShift);
  const [action, setAction] = useState("");
  const num = value.trim() === "" ? null : Number(value.replace(",", "."));
  const out = num !== null && Number.isFinite(num) && !inRange(equipo, num);
  const done = (s: "am" | "pm") => todayLogs.find((l) => l.data.shift === s);
  const type = EQUIPO_TYPES[equipo.data.type as keyof typeof EQUIPO_TYPES];

  return (
    <div className={`p-3 rounded-xl border ${subSurface} space-y-2`}>
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0">
          <p className="text-sm font-medium truncate">{equipo.name}</p>
          <p className={`text-[11px] ${muted}`}>
            {type?.label} · rango {equipo.data.min} °C a {equipo.data.max} °C
          </p>
        </div>
        <div className="flex gap-1">
          {(["am", "pm"] as const).map((s) => {
            const l = done(s);
            return (
              <span
                key={s}
                className={`px-2 py-0.5 rounded-full border text-[11px] font-semibold ${l ? (l.alert ? toneCls.bad : toneCls.ok) : toneCls.warn}`}
              >
                {s.toUpperCase()} {l ? `${l.data.value}°` : "—"}
              </span>
            );
          })}
        </div>
      </div>
      {!(done("am") && done("pm")) && (
        <form
          className="flex flex-wrap items-end gap-2"
          onSubmit={async (ev) => {
            ev.preventDefault();
            if (num === null || !Number.isFinite(num)) return;
            if (await onSave(num, shift, action)) {
              setValue("");
              setAction("");
            }
          }}
        >
          <select value={shift} onChange={(e) => setShift(e.target.value as "am" | "pm")} className={`${field} !w-auto`} aria-label="Turno">
            <option value="am">Mañana</option>
            <option value="pm">Tarde</option>
          </select>
          <input
            inputMode="decimal"
            placeholder="°C"
            value={value}
            onChange={(e) => setValue(e.target.value)}
            className={`${field} !w-24 ${out ? "!border-red-500" : ""}`}
            aria-label={`Temperatura de ${equipo.name}`}
          />
          {out && (
            <input
              placeholder="Fuera de rango: ¿qué hiciste? (ej. se pasó todo a la otra nevera)"
              value={action}
              onChange={(e) => setAction(e.target.value)}
              className={`${field} flex-1 min-w-[12rem] !border-red-500`}
              required
            />
          )}
          <button type="submit" disabled={busy || num === null} className={primary}>
            Registrar
          </button>
        </form>
      )}
    </div>
  );
}

function TemperaturesView({
  equipos,
  logs,
  today,
  user,
  busy,
  styles,
  field,
  primary,
  ghost,
  card,
  onAdd,
  onRemove,
  onDeleteLog,
  onSave,
}: {
  equipos: BpmItem[];
  logs: BpmLog[];
  today: string;
  user: PazionartUser;
  busy: boolean;
  styles: RestStyles;
  field: string;
  primary: string;
  ghost: string;
  card: string;
  onAdd: (name: string, payload: Record<string, unknown>) => Promise<boolean>;
  onRemove: (id: string) => void;
  onDeleteLog: (l: BpmLog) => void;
  onSave: (e: BpmItem, value: number, shift: "am" | "pm", action: string, date: string) => Promise<boolean>;
}) {
  const { muted, subSurface } = styles;
  const [name, setName] = useState("");
  const [type, setType] = useState<keyof typeof EQUIPO_TYPES>("refrigeracion");
  const [month, setMonth] = useState(today.slice(0, 7));
  const days = useMemo(() => {
    const out: string[] = [];
    const first = month + "-01";
    for (let i = 0; i < 31; i++) {
      const d = addDays(first, i);
      if (d.slice(0, 7) !== month || d > today) break;
      out.push(d);
    }
    return out.reverse();
  }, [month, today]);
  const cell = (e: BpmItem, d: string, s: "am" | "pm") => logs.find((l) => l.item_id === e.id && l.log_date === d && l.data.shift === s);
  const alerts = logs.filter((l) => l.alert && l.log_date.startsWith(month));

  const exportCsv = () =>
    downloadCsv(
      `temperaturas-${month}.csv`,
      ["Fecha", "Equipo", "Turno", "Temperatura °C", "Rango mín", "Rango máx", "Fuera de rango", "Acción correctiva", "Registró", "Hora del registro"],
      logs
        .filter((l) => l.log_date.startsWith(month))
        .sort((a, b) => a.log_date.localeCompare(b.log_date))
        .map((l) => [
          l.log_date,
          l.item_name,
          l.data.shift === "pm" ? "Tarde" : "Mañana",
          l.data.value,
          l.data.min,
          l.data.max,
          l.alert ? "Sí" : "No",
          l.data.action,
          l.actor_name,
          formatDateTimeBogota(l.created_at),
        ])
    );

  return (
    <div className="space-y-4">
      {user.canManageOperations && (
        <section className={card}>
          <Title icon={Snowflake} text="Equipos de frío y caliente" muted={muted} />
          <form
            className="grid sm:grid-cols-[1fr_auto_auto] gap-2 mt-3"
            onSubmit={async (ev) => {
              ev.preventDefault();
              if (!name.trim()) return;
              const t = EQUIPO_TYPES[type];
              if (await onAdd(name.trim(), { type, min: t.min, max: t.max })) setName("");
            }}
          >
            <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Ej. Nevera de carnes" className={field} />
            <select value={type} onChange={(e) => setType(e.target.value as keyof typeof EQUIPO_TYPES)} className={field}>
              {Object.entries(EQUIPO_TYPES).map(([k, v]) => (
                <option key={k} value={k}>
                  {v.label} ({v.hint})
                </option>
              ))}
            </select>
            <button type="submit" disabled={busy} className={primary}>
              <Plus className="w-3.5 h-3.5" /> Agregar
            </button>
          </form>
          {equipos.length > 0 && (
            <ul className="flex flex-wrap gap-2 mt-3">
              {equipos.map((e) => (
                <li key={e.id} className={`inline-flex items-center gap-2 pl-3 pr-1 py-1 rounded-full border text-xs ${subSurface}`}>
                  {e.name} · {e.data.min}° a {e.data.max}°
                  <button type="button" onClick={() => onRemove(e.id)} className="p-1 rounded-full hover:bg-red-500/10 text-red-400 cursor-pointer" aria-label={`Quitar ${e.name}`}>
                    <X className="w-3 h-3" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      {equipos.length > 0 && (
        <section className={card}>
          <Title icon={Thermometer} text="Registrar ahora" muted={muted} />
          <div className="grid md:grid-cols-2 gap-2 mt-3">
            {equipos.map((e) => (
              <TempQuick
                key={e.id}
                equipo={e}
                todayLogs={logs.filter((l) => l.item_id === e.id && l.log_date === today)}
                busy={busy}
                field={field}
                primary={primary}
                muted={muted}
                subSurface={subSurface}
                onSave={(v, s, a) => onSave(e, v, s, a, today)}
              />
            ))}
          </div>
        </section>
      )}

      <section className={card}>
        <Title
          icon={ClipboardCheck}
          text="Planilla del mes"
          muted={muted}
          right={
            <div className="flex items-center gap-2">
              <input type="month" aria-label="Mes" value={month} max={today.slice(0, 7)} onChange={(e) => e.target.value && setMonth(e.target.value)} className={`${field} !w-auto !py-1.5`} />
              <button type="button" onClick={exportCsv} className={ghost}>
                <Download className="w-3.5 h-3.5" /> Excel
              </button>
            </div>
          }
        />
        {equipos.length === 0 ? (
          <Empty muted={muted} text="Todavía no hay equipos configurados." />
        ) : (
          <div className="mt-3 overflow-auto max-h-[60vh] rounded-xl border border-current/10" data-lenis-prevent>
            <table className="w-full text-xs">
              <thead className={`sticky top-0 ${subSurface}`}>
                <tr>
                  <th className="text-left px-3 py-2 font-semibold">Día</th>
                  {equipos.map((e) => (
                    <th key={e.id} colSpan={2} className="px-3 py-2 font-semibold whitespace-nowrap">
                      {e.name}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {days.map((d) => (
                  <tr key={d} className="border-t border-current/5">
                    <td className="px-3 py-1.5 whitespace-nowrap">{formatShortDate(d)}</td>
                    {equipos.flatMap((e) =>
                      (["am", "pm"] as const).map((s) => {
                        const l = cell(e, d, s);
                        return (
                          <td
                            key={e.id + s}
                            title={l ? `${l.actor_name}${l.data.action ? " · " + l.data.action : ""}` : s === "am" ? "Mañana" : "Tarde"}
                            className={`px-2 py-1.5 text-center tabular-nums ${l?.alert ? "text-red-400 font-semibold" : l ? "" : muted}`}
                          >
                            {l ? `${l.data.value}°` : "·"}
                          </td>
                        );
                      })
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {alerts.length > 0 && (
          <div className="mt-4 space-y-2">
            <p className="text-xs font-semibold">Fuera de rango y acción correctiva</p>
            {alerts.map((l) => (
              <div key={l.id} className={`flex items-start justify-between gap-2 p-3 rounded-xl border ${subSurface}`}>
                <div className="text-xs space-y-0.5">
                  <p>
                    <strong className="text-red-400">{l.data.value} °C</strong> · {l.item_name} · {formatShortDate(l.log_date)} ({l.data.shift === "pm" ? "tarde" : "mañana"})
                  </p>
                  <p>{l.data.action}</p>
                  <LogMeta log={l} muted={muted} />
                </div>
                <DeleteLogBtn log={l} user={user} onDelete={onDeleteLog} />
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

// =================================================================== recepción
function ReceptionView({
  logs,
  today,
  user,
  busy,
  styles,
  field,
  primary,
  ghost,
  card,
  onSave,
  onDeleteLog,
}: {
  logs: BpmLog[];
  today: string;
  user: PazionartUser;
  busy: boolean;
  styles: RestStyles;
  field: string;
  primary: string;
  ghost: string;
  card: string;
  onSave: (p: Record<string, unknown>) => Promise<boolean>;
  onDeleteLog: (l: BpmLog) => void;
}) {
  const { muted, subSurface } = styles;
  const blank = { supplier: "", product: "", tempC: "", lot: "", expiry: "", notes: "", packagingOk: true, sensoryOk: true, transportOk: true, accepted: true };
  const [f, setF] = useState(blank);
  const set = (k: keyof typeof blank, v: string | boolean) => setF((p) => ({ ...p, [k]: v }));

  const exportCsv = () =>
    downloadCsv(
      `recepcion-materias-primas-${today}.csv`,
      ["Fecha", "Proveedor", "Producto", "Temp. °C", "Lote", "Vence", "Empaque OK", "Características OK", "Transporte OK", "Resultado", "Observaciones", "Recibió"],
      logs.map((l) => [
        l.log_date,
        l.data.supplier,
        l.data.product,
        l.data.tempC ?? "",
        l.data.lot,
        l.data.expiry,
        l.data.packagingOk ? "Sí" : "No",
        l.data.sensoryOk ? "Sí" : "No",
        l.data.transportOk ? "Sí" : "No",
        l.status === "rechazado" ? "Rechazado" : "Aceptado",
        l.data.notes,
        l.actor_name,
      ])
    );

  const check = (k: "packagingOk" | "sensoryOk" | "transportOk", text: string) => (
    <label className="inline-flex items-center gap-2 text-xs cursor-pointer">
      <input type="checkbox" checked={f[k]} onChange={(e) => set(k, e.target.checked)} className="w-4 h-4 accent-[#8D996E]" />
      {text}
    </label>
  );

  return (
    <div className="space-y-4">
      <section className={card}>
        <Title icon={Truck} text="Recepción de materias primas" muted={muted} />
        <p className={`text-xs mt-1 ${muted}`}>
          Al recibir: carnes y pescados refrigerados a 4 °C o menos, congelados a −18 °C o menos; empaque íntegro, sin olores ni colores extraños, y transporte limpio.
        </p>
        <form
          className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3 mt-4"
          onSubmit={async (ev) => {
            ev.preventDefault();
            if (await onSave({ ...f, tempC: f.tempC === "" ? null : Number(f.tempC.replace(",", ".")) })) setF(blank);
          }}
        >
          <Label text="Producto *">
            <input value={f.product} onChange={(e) => set("product", e.target.value)} className={field} required placeholder="Ej. Trucha fresca" />
          </Label>
          <Label text="Proveedor">
            <input value={f.supplier} onChange={(e) => set("supplier", e.target.value)} className={field} />
          </Label>
          <Label text="Temperatura al recibir (°C)">
            <input inputMode="decimal" value={f.tempC} onChange={(e) => set("tempC", e.target.value)} className={field} placeholder="Solo refrigerados/congelados" />
          </Label>
          <Label text="Lote">
            <input value={f.lot} onChange={(e) => set("lot", e.target.value)} className={field} />
          </Label>
          <Label text="Fecha de vencimiento">
            <input type="date" value={f.expiry} onChange={(e) => set("expiry", e.target.value)} className={field} />
          </Label>
          <Label text="Observaciones">
            <input value={f.notes} onChange={(e) => set("notes", e.target.value)} className={field} />
          </Label>
          <div className="sm:col-span-2 lg:col-span-3 flex flex-wrap items-center gap-x-5 gap-y-2">
            {check("packagingOk", "Empaque íntegro y rotulado")}
            {check("sensoryOk", "Olor, color y textura normales")}
            {check("transportOk", "Transporte limpio y a temperatura")}
          </div>
          <div className="sm:col-span-2 lg:col-span-3 flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => set("accepted", true)}
              className={`${f.accepted ? primary : ghost}`}
            >
              <Check className="w-3.5 h-3.5" /> Aceptado
            </button>
            <button
              type="button"
              onClick={() => set("accepted", false)}
              className={`${!f.accepted ? "inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold bg-red-500 text-white cursor-pointer" : ghost}`}
            >
              <X className="w-3.5 h-3.5" /> Rechazado (se devuelve)
            </button>
            <button type="submit" disabled={busy} className={`${primary} ml-auto`}>
              Guardar recepción
            </button>
          </div>
        </form>
      </section>

      <section className={card}>
        <Title
          icon={ClipboardCheck}
          text="Historial (últimos 2 meses)"
          muted={muted}
          right={
            <button type="button" onClick={exportCsv} className={ghost}>
              <Download className="w-3.5 h-3.5" /> Excel
            </button>
          }
        />
        {logs.length === 0 ? (
          <Empty muted={muted} text="Aún no hay recepciones registradas." />
        ) : (
          <ul className="mt-3 space-y-2">
            {logs.map((l) => (
              <li key={l.id} className={`flex items-start justify-between gap-2 p-3 rounded-xl border ${subSurface}`}>
                <div className="text-xs space-y-0.5 min-w-0">
                  <p className="text-sm font-medium">
                    {l.data.product}
                    <span className={`ml-2 px-2 py-0.5 rounded-full border text-[10px] font-semibold ${l.status === "rechazado" ? toneCls.bad : l.alert ? toneCls.warn : toneCls.ok}`}>
                      {l.status === "rechazado" ? "Rechazado" : l.alert ? "Con novedad" : "Aceptado"}
                    </span>
                  </p>
                  <p className={muted}>
                    {formatShortDate(l.log_date)}
                    {l.data.supplier ? ` · ${l.data.supplier}` : ""}
                    {l.data.tempC !== null && l.data.tempC !== undefined ? ` · ${l.data.tempC} °C` : ""}
                    {l.data.lot ? ` · lote ${l.data.lot}` : ""}
                    {l.data.expiry ? ` · vence ${l.data.expiry}` : ""}
                  </p>
                  {l.data.notes && <p><Bold text={l.data.notes} /></p>}
                  <LogMeta log={l} muted={muted} />
                </div>
                <DeleteLogBtn log={l} user={user} onDelete={onDeleteLog} />
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

// ==================================================================== limpieza
function CleaningView({
  tareas,
  logs,
  today,
  user,
  busy,
  styles,
  field,
  primary,
  ghost,
  card,
  onAdd,
  onRemove,
  onDone,
  onDeleteLog,
}: {
  tareas: BpmItem[];
  logs: BpmLog[];
  today: string;
  user: PazionartUser;
  busy: boolean;
  styles: RestStyles;
  field: string;
  primary: string;
  ghost: string;
  card: string;
  onAdd: (name: string, payload: Record<string, unknown>) => Promise<boolean>;
  onRemove: (id: string) => void;
  onDone: (t: BpmItem) => Promise<boolean>;
  onDeleteLog: (l: BpmLog) => void;
}) {
  const { muted, subSurface } = styles;
  const [name, setName] = useState("");
  const [area, setArea] = useState("");
  const [frequency, setFrequency] = useState<keyof typeof LIMPIEZA_FREQ>("diaria");
  const [method, setMethod] = useState("");

  const exportCsv = () =>
    downloadCsv(
      `limpieza-desinfeccion-${today}.csv`,
      ["Fecha", "Tarea", "Producto / método", "Realizó", "Hora"],
      logs.map((l) => [l.log_date, l.item_name, l.data.product, l.actor_name, formatDateTimeBogota(l.created_at)])
    );

  return (
    <div className="space-y-4">
      {user.canManageOperations && (
        <section className={card}>
          <Title icon={Sparkles} text="Plan de limpieza y desinfección" muted={muted} />
          <form
            className="grid sm:grid-cols-2 lg:grid-cols-[1.4fr_1fr_auto_1.4fr_auto] gap-2 mt-3"
            onSubmit={async (ev) => {
              ev.preventDefault();
              if (!name.trim()) return;
              if (await onAdd(name.trim(), { area, frequency, method })) {
                setName("");
                setArea("");
                setMethod("");
              }
            }}
          >
            <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Tarea (ej. Desinfectar mesones)" className={field} />
            <input value={area} onChange={(e) => setArea(e.target.value)} placeholder="Área (ej. Cocina caliente)" className={field} />
            <select value={frequency} onChange={(e) => setFrequency(e.target.value as keyof typeof LIMPIEZA_FREQ)} className={field}>
              {Object.entries(LIMPIEZA_FREQ).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
            <input value={method} onChange={(e) => setMethod(e.target.value)} placeholder="Producto y dilución (ej. hipoclorito 200 ppm)" className={field} />
            <button type="submit" disabled={busy} className={primary}>
              <Plus className="w-3.5 h-3.5" /> Agregar
            </button>
          </form>
        </section>
      )}

      <section className={card}>
        <Title icon={ClipboardCheck} text="Tareas del periodo" muted={muted} />
        {tareas.length === 0 ? (
          <Empty muted={muted} text="No hay tareas en el plan todavía." />
        ) : (
          <ul className="mt-3 space-y-2">
            {tareas.map((t) => {
              const start = periodStart(today, t.data.frequency || "diaria");
              const last = logs.find((l) => l.item_id === t.id);
              const done = last && last.log_date >= start;
              return (
                <li key={t.id} className={`flex flex-wrap items-center justify-between gap-2 p-3 rounded-xl border ${subSurface}`}>
                  <div className="min-w-0">
                    <p className="text-sm font-medium">{t.name}</p>
                    <p className={`text-[11px] ${muted}`}>
                      {LIMPIEZA_FREQ[t.data.frequency as keyof typeof LIMPIEZA_FREQ]} · {t.data.area || "Cocina"}
                      {t.data.method ? ` · ${t.data.method}` : ""}
                      {last ? ` · última: ${formatShortDate(last.log_date)} (${last.actor_name})` : " · nunca registrada"}
                    </p>
                  </div>
                  <div className="flex items-center gap-1">
                    {done ? (
                      <span className={`px-2.5 py-1 rounded-full border text-[11px] font-semibold ${toneCls.ok}`}>Hecha</span>
                    ) : (
                      <button type="button" disabled={busy} onClick={() => onDone(t)} className={primary}>
                        <Check className="w-3.5 h-3.5" /> Marcar hecha
                      </button>
                    )}
                    {user.canManageOperations && (
                      <button type="button" onClick={() => onRemove(t.id)} className="p-1.5 rounded-md text-red-400 hover:bg-red-500/10 cursor-pointer" aria-label={`Quitar ${t.name}`}>
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section className={card}>
        <Title
          icon={ClipboardCheck}
          text="Registro (últimos 2 meses)"
          muted={muted}
          right={
            <button type="button" onClick={exportCsv} className={ghost}>
              <Download className="w-3.5 h-3.5" /> Excel
            </button>
          }
        />
        {logs.length === 0 ? (
          <Empty muted={muted} text="Sin registros." />
        ) : (
          <ul className="mt-3 divide-y divide-current/5 text-xs max-h-[50vh] overflow-auto" data-lenis-prevent>
            {logs.map((l) => (
              <li key={l.id} className="flex items-center justify-between gap-2 py-2">
                <span>
                  <strong>{formatShortDate(l.log_date)}</strong> · {l.item_name} · <span className={muted}>{l.actor_name}</span>
                </span>
                <DeleteLogBtn log={l} user={user} onDelete={onDeleteLog} />
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

// ======================================================= rotulado/vencimientos
function LotRow({
  log,
  left,
  busy,
  muted,
  subSurface,
  ghost,
  onStatus,
  onPrint,
}: {
  log: BpmLog;
  left: number;
  busy: boolean;
  muted: string;
  subSurface: string;
  ghost: string;
  onStatus: (l: BpmLog, s: "consumido" | "descartado") => void;
  onPrint?: (l: BpmLog) => void;
}) {
  const tone = left < 0 ? toneCls.bad : left <= 1 ? toneCls.warn : toneCls.ok;
  const txt = left < 0 ? `Vencido hace ${-left} d` : left === 0 ? "Vence hoy" : left === 1 ? "Vence mañana" : `Vence en ${left} d`;
  return (
    <li className={`flex flex-wrap items-center justify-between gap-2 p-3 rounded-xl border ${subSurface}`}>
      <div className="min-w-0">
        <p className="text-sm font-medium">
          {log.data.product}
          <span className={`ml-2 px-2 py-0.5 rounded-full border text-[10px] font-semibold ${tone}`}>{txt}</span>
        </p>
        <p className={`text-[11px] ${muted}`}>
          Elaborado {log.data.preparedOn} · vence {log.data.expiresOn}
          {log.data.qty ? ` · ${log.data.qty}` : ""}
          {log.data.storage ? ` · ${log.data.storage}` : ""} · {log.actor_name}
        </p>
      </div>
      <div className="flex flex-wrap gap-1">
        {onPrint && (
          <button type="button" onClick={() => onPrint(log)} className={ghost}>
            <Printer className="w-3.5 h-3.5" /> Rótulo
          </button>
        )}
        <button type="button" disabled={busy} onClick={() => onStatus(log, "consumido")} className={ghost}>
          Consumido
        </button>
        <button type="button" disabled={busy} onClick={() => onStatus(log, "descartado")} className={`${ghost} !text-red-400`}>
          Descartar
        </button>
      </div>
    </li>
  );
}

function printLabel(l: BpmLog) {
  const w = window.open("", "_blank", "width=420,height=360");
  if (!w) return;
  const esc = (s: string) => String(s || "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c] as string);
  w.document.write(`<!DOCTYPE html><html><head><meta charset="utf-8"><title>Rótulo</title>
<style>body{font-family:system-ui,sans-serif;margin:0;padding:16px}.l{border:2px solid #000;padding:12px;width:300px}
h1{font-size:20px;margin:0 0 8px}p{margin:4px 0;font-size:14px}.v{font-size:18px;font-weight:700}@media print{body{padding:0}}</style></head>
<body><div class="l"><h1>${esc(l.data.product)}</h1>
<p>Elaborado: <b>${esc(l.data.preparedOn)}</b></p><p class="v">Vence: ${esc(l.data.expiresOn)}</p>
${l.data.qty ? `<p>Cantidad: ${esc(l.data.qty)}</p>` : ""}${l.data.storage ? `<p>Conservación: ${esc(l.data.storage)}</p>` : ""}
<p>Responsable: ${esc(l.actor_name)}</p><p style="font-size:11px">Restaurante Pazionart</p></div>
<script>window.onload=function(){window.print()}</script></body></html>`);
  w.document.close();
}

function LabelsView({
  lots,
  closed,
  today,
  busy,
  styles,
  field,
  primary,
  ghost,
  card,
  onSave,
  onStatus,
}: {
  lots: { l: BpmLog; left: number }[];
  closed: BpmLog[];
  today: string;
  busy: boolean;
  styles: RestStyles;
  field: string;
  primary: string;
  ghost: string;
  card: string;
  onSave: (p: { product: string; preparedOn: string; expiresOn: string; qty: string; storage: string }) => Promise<boolean>;
  onStatus: (l: BpmLog, s: "consumido" | "descartado") => void;
}) {
  const { muted, subSurface } = styles;
  const [product, setProduct] = useState("");
  const [preparedOn, setPreparedOn] = useState(today);
  const [shelf, setShelf] = useState("3");
  const [expiresOn, setExpiresOn] = useState(addDays(today, 3));
  const [qty, setQty] = useState("");
  const [storage, setStorage] = useState("Refrigerado 0–4 °C");

  return (
    <div className="space-y-4">
      <section className={card}>
        <Title icon={Tag} text="Rotular preparación o producto abierto" muted={muted} />
        <p className={`text-xs mt-1 ${muted}`}>
          Todo lo que se prepara con anticipación o se abre debe llevar nombre, fecha de elaboración y de vencimiento. Primero en vencer, primero en salir (PEPS).
        </p>
        <form
          className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3 mt-4"
          onSubmit={async (ev) => {
            ev.preventDefault();
            if (await onSave({ product, preparedOn, expiresOn, qty, storage })) {
              setProduct("");
              setQty("");
            }
          }}
        >
          <Label text="Producto *">
            <input value={product} onChange={(e) => setProduct(e.target.value)} className={field} required placeholder="Ej. Salsa de tomate de la casa" />
          </Label>
          <Label text="Elaborado / abierto">
            <input
              type="date"
              value={preparedOn}
              max={today}
              onChange={(e) => {
                setPreparedOn(e.target.value);
                if (e.target.value && shelf) setExpiresOn(addDays(e.target.value, Number(shelf) || 0));
              }}
              className={field}
            />
          </Label>
          <Label text="Vida útil (días)">
            <input
              inputMode="numeric"
              value={shelf}
              onChange={(e) => {
                setShelf(e.target.value);
                const n = Number(e.target.value);
                if (preparedOn && Number.isFinite(n)) setExpiresOn(addDays(preparedOn, n));
              }}
              className={field}
            />
          </Label>
          <Label text="Vence *">
            <input type="date" value={expiresOn} min={preparedOn} onChange={(e) => setExpiresOn(e.target.value)} className={field} required />
          </Label>
          <Label text="Cantidad">
            <input value={qty} onChange={(e) => setQty(e.target.value)} className={field} placeholder="Ej. 2 L, 12 porciones" />
          </Label>
          <Label text="Conservación">
            <select value={storage} onChange={(e) => setStorage(e.target.value)} className={field}>
              <option>Refrigerado 0–4 °C</option>
              <option>Congelado −18 °C</option>
              <option>Ambiente, lugar fresco y seco</option>
            </select>
          </Label>
          <div className="sm:col-span-2 lg:col-span-3 flex justify-end">
            <button type="submit" disabled={busy} className={primary}>
              <Plus className="w-3.5 h-3.5" /> Rotular
            </button>
          </div>
        </form>
      </section>

      <section className={card}>
        <Title icon={CalendarClock} text={`Vigentes (${lots.length}) · ordenados por vencimiento`} muted={muted} />
        {lots.length === 0 ? (
          <Empty muted={muted} text="No hay productos rotulados vigentes." />
        ) : (
          <ul className="mt-3 space-y-2">
            {lots.map(({ l, left }) => (
              <LotRow key={l.id} log={l} left={left} busy={busy} muted={muted} subSurface={subSurface} ghost={ghost} onStatus={onStatus} onPrint={printLabel} />
            ))}
          </ul>
        )}
      </section>

      {closed.length > 0 && (
        <section className={card}>
          <Title icon={ClipboardCheck} text="Cerrados recientemente" muted={muted} />
          <ul className="mt-3 divide-y divide-current/5 text-xs">
            {closed.slice(0, 40).map((l) => (
              <li key={l.id} className="py-2 flex justify-between gap-2">
                <span>
                  {l.data.product} · vencía {l.data.expiresOn}
                </span>
                <span className={l.status === "descartado" ? "text-red-400" : muted}>
                  {l.status === "descartado" ? "Descartado" : "Consumido"}
                  {l.data.closedBy ? ` · ${l.data.closedBy}` : ""}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

// ====================================================================== plagas
function PestsView({
  logs,
  today,
  user,
  busy,
  styles,
  field,
  primary,
  card,
  onSave,
  onDeleteLog,
}: {
  logs: BpmLog[];
  today: string;
  user: PazionartUser;
  busy: boolean;
  styles: RestStyles;
  field: string;
  primary: string;
  card: string;
  onSave: (p: Record<string, unknown>, date: string) => Promise<boolean>;
  onDeleteLog: (l: BpmLog) => void;
}) {
  const { muted, subSurface } = styles;
  const blank = { date: today, company: "", service: "", products: "", certificate: "", nextDate: addDays(today, 90), findings: "" };
  const [f, setF] = useState(blank);
  const set = (k: keyof typeof blank, v: string) => setF((p) => ({ ...p, [k]: v }));
  const sorted = [...logs].sort((a, b) => b.log_date.localeCompare(a.log_date));

  return (
    <div className="space-y-4">
      <section className={card}>
        <Title icon={Bug} text="Control integrado de plagas" muted={muted} />
        <p className={`text-xs mt-1 ${muted}`}>Guarda cada servicio de fumigación o control (con su certificado) y la fecha del próximo.</p>
        <form
          className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3 mt-4"
          onSubmit={async (ev) => {
            ev.preventDefault();
            const { date, ...rest } = f;
            if (await onSave(rest, date)) setF(blank);
          }}
        >
          <Label text="Fecha del servicio">
            <input type="date" value={f.date} max={today} onChange={(e) => set("date", e.target.value)} className={field} />
          </Label>
          <Label text="Empresa / responsable *">
            <input value={f.company} onChange={(e) => set("company", e.target.value)} className={field} required />
          </Label>
          <Label text="Servicio">
            <input value={f.service} onChange={(e) => set("service", e.target.value)} className={field} placeholder="Fumigación, desratización…" />
          </Label>
          <Label text="Productos usados">
            <input value={f.products} onChange={(e) => set("products", e.target.value)} className={field} />
          </Label>
          <Label text="N.º de certificado">
            <input value={f.certificate} onChange={(e) => set("certificate", e.target.value)} className={field} />
          </Label>
          <Label text="Próximo servicio">
            <input type="date" value={f.nextDate} onChange={(e) => set("nextDate", e.target.value)} className={field} />
          </Label>
          <div className="sm:col-span-2 lg:col-span-3">
            <Label text="Hallazgos / recomendaciones">
              <input value={f.findings} onChange={(e) => set("findings", e.target.value)} className={field} />
            </Label>
          </div>
          <div className="sm:col-span-2 lg:col-span-3 flex justify-end">
            <button type="submit" disabled={busy} className={primary}>
              Guardar servicio
            </button>
          </div>
        </form>
      </section>
      <section className={card}>
        <Title icon={ClipboardCheck} text="Servicios registrados" muted={muted} />
        {sorted.length === 0 ? (
          <Empty muted={muted} text="Aún no hay servicios registrados." />
        ) : (
          <ul className="mt-3 space-y-2">
            {sorted.map((l, i) => (
              <li key={l.id} className={`flex items-start justify-between gap-2 p-3 rounded-xl border ${subSurface}`}>
                <div className="text-xs space-y-0.5">
                  <p className="text-sm font-medium">
                    {formatShortDate(l.log_date)} · {l.data.company}
                  </p>
                  <p className={muted}>
                    {l.data.service}
                    {l.data.products ? ` · ${l.data.products}` : ""}
                    {l.data.certificate ? ` · cert. ${l.data.certificate}` : ""}
                  </p>
                  {l.data.findings && <p>{l.data.findings}</p>}
                  {i === 0 && l.data.nextDate && (
                    <p className={l.data.nextDate < today ? "text-red-400 font-semibold" : "text-[#8D996E] font-semibold"}>
                      Próximo servicio: {l.data.nextDate}
                      {l.data.nextDate < today ? " (vencido)" : ""}
                    </p>
                  )}
                  <LogMeta log={l} muted={muted} />
                </div>
                <DeleteLogBtn log={l} user={user} onDelete={onDeleteLog} />
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

// =============================================================== manipuladores
function HandlersView({
  items,
  today,
  user,
  busy,
  styles,
  field,
  primary,
  ghost,
  card,
  onAdd,
  onUpdate,
  onRemove,
}: {
  items: BpmItem[];
  today: string;
  user: PazionartUser;
  busy: boolean;
  styles: RestStyles;
  field: string;
  primary: string;
  ghost: string;
  card: string;
  onAdd: (name: string, payload: Record<string, unknown>) => Promise<boolean>;
  onUpdate: (id: string, payload: Record<string, unknown>) => Promise<boolean>;
  onRemove: (id: string) => void;
}) {
  const { muted, subSurface } = styles;
  const blank = { name: "", role: "", courseDate: "", medicalDate: "" };
  const [f, setF] = useState(blank);

  return (
    <div className="space-y-4">
      <section className={card}>
        <Title icon={Users} text="Manipuladores de alimentos" muted={muted} />
        <p className={`text-xs mt-1 ${muted}`}>
          Quien toque alimentos necesita curso de manipulación vigente y certificado médico al menos una vez al año. Aquí ves quién está al día.
        </p>
        {user.canManageOperations && (
          <form
            className="grid sm:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr_1fr_auto] gap-2 mt-4 items-end"
            onSubmit={async (ev) => {
              ev.preventDefault();
              if (!f.name.trim()) return;
              const { name, ...rest } = f;
              if (await onAdd(name.trim(), rest)) setF(blank);
            }}
          >
            <Label text="Nombre *">
              <input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} className={field} required />
            </Label>
            <Label text="Cargo">
              <input value={f.role} onChange={(e) => setF({ ...f, role: e.target.value })} className={field} placeholder="Cocinero, auxiliar…" />
            </Label>
            <Label text="Fecha del curso">
              <input type="date" value={f.courseDate} max={today} onChange={(e) => setF({ ...f, courseDate: e.target.value })} className={field} />
            </Label>
            <Label text="Certificado médico">
              <input type="date" value={f.medicalDate} max={today} onChange={(e) => setF({ ...f, medicalDate: e.target.value })} className={field} />
            </Label>
            <button type="submit" disabled={busy} className={primary}>
              <Plus className="w-3.5 h-3.5" /> Agregar
            </button>
          </form>
        )}
      </section>
      <section className={card}>
        {items.length === 0 ? (
          <Empty muted={muted} text="Aún no hay manipuladores registrados." />
        ) : (
          <ul className="space-y-2">
            {items.map((m) => (
              <HandlerRow
                key={m.id}
                m={m}
                today={today}
                canEdit={Boolean(user.canManageOperations)}
                busy={busy}
                field={field}
                ghost={ghost}
                muted={muted}
                subSurface={subSurface}
                onUpdate={onUpdate}
                onRemove={onRemove}
              />
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

function HandlerRow({
  m,
  today,
  canEdit,
  busy,
  field,
  ghost,
  muted,
  subSurface,
  onUpdate,
  onRemove,
}: {
  m: BpmItem;
  today: string;
  canEdit: boolean;
  busy: boolean;
  field: string;
  ghost: string;
  muted: string;
  subSurface: string;
  onUpdate: (id: string, payload: Record<string, unknown>) => Promise<boolean>;
  onRemove: (id: string) => void;
}) {
  const [editing, setEditing] = useState(false);
  const [courseDate, setCourseDate] = useState<string>(m.data.courseDate || "");
  const [medicalDate, setMedicalDate] = useState<string>(m.data.medicalDate || "");
  const course = documentStatus(m.data.courseDate, today);
  const medical = documentStatus(m.data.medicalDate, today);
  return (
    <li className={`p-3 rounded-xl border ${subSurface} space-y-2`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-sm font-medium">{m.name}</p>
          {m.data.role && <p className={`text-[11px] ${muted}`}>{m.data.role}</p>}
        </div>
        <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
          <span className={`px-2 py-0.5 rounded-full border font-semibold ${toneCls[course.tone]}`}>Curso: {course.label}</span>
          <span className={`px-2 py-0.5 rounded-full border font-semibold ${toneCls[medical.tone]}`}>Médico: {medical.label}</span>
          {canEdit && (
            <>
              <button type="button" onClick={() => setEditing((v) => !v)} className={ghost}>
                Renovar
              </button>
              <button type="button" onClick={() => onRemove(m.id)} className="p-1.5 rounded-md text-red-400 hover:bg-red-500/10 cursor-pointer" aria-label={`Quitar ${m.name}`}>
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </>
          )}
        </div>
      </div>
      {editing && (
        <form
          className="flex flex-wrap items-end gap-2"
          onSubmit={async (ev) => {
            ev.preventDefault();
            if (await onUpdate(m.id, { courseDate, medicalDate })) setEditing(false);
          }}
        >
          <Label text="Curso">
            <input type="date" value={courseDate} max={today} onChange={(e) => setCourseDate(e.target.value)} className={field} />
          </Label>
          <Label text="Médico">
            <input type="date" value={medicalDate} max={today} onChange={(e) => setMedicalDate(e.target.value)} className={field} />
          </Label>
          <button type="submit" disabled={busy} className={ghost}>
            Guardar
          </button>
        </form>
      )}
    </li>
  );
}
