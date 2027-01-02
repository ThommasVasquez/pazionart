"use client";

import Bold from "../Bold";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  CalendarClock,
  Check,
  CheckSquare,
  ClipboardList,
  Clock,
  Copy,
  Download,
  FileText,
  Eye,
  Gavel,
  Link2,
  Loader2,
  Pencil,
  PhoneCall,
  Play,
  Plus,
  RefreshCw,
  Search,
  Sparkles,
  UserPlus,
  Users,
  Video,
  X,
} from "lucide-react";
import { isGuestMode, type PazionartUser } from "@/lib/intranet";
import MeetingKnocks from "./MeetingKnocks";
import { actaText, joinMeeting, meetingsApi, type AgendaItem, type Meeting, type MeetingDetail, type MeetingKind, type MeetingsResponse } from "@/lib/meetings";
import { UserAvatar } from "../ProfileModal";
import { ChatModal } from "../messages/ChatDialogs";
import { chatTheme } from "../messages/theme";
import GuestInvite from "./GuestInvite";

const OPEN_KEY = "pz_meeting_open";

const STATUS: Record<string, string> = {
  scheduled: "Programada",
  waiting: "Abierta",
  live: "En curso",
  processing: "Preparando el acta…",
  transcribed: "Redactando el acta…",
  done: "Acta lista",
  empty: "Sin conversación",
  failed: "No se pudo redactar",
};

const when = (iso: string) => new Date(iso).toLocaleString("es-CO", { weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit", timeZone: "America/Bogota" });
/** Para el campo de fecha y hora, en la hora de este equipo. */
const localInput = (iso: string) => new Date(Date.parse(iso) - new Date(iso).getTimezoneOffset() * 60000).toISOString().slice(0, 16);
const minutes = (a: string | null, b: string | null) => (a && b ? Math.max(1, Math.round((Date.parse(b) - Date.parse(a)) / 60000)) : null);

/** A quién se invitó, en una línea. */
const audience = (m: Meeting) =>
  `${!m.invited ? "Todo el equipo" : m.invited.length ? `${m.invited.length + 1} invitados` : "Solo visitantes"}${m.guestLink && (!m.invited || m.invited.length) ? " + visitantes por enlace" : ""}`;
const insideCount = (m: Meeting) => [...m.people, ...m.guests].filter((p) => p.joinedAt && !p.leftAt).length;

export default function MeetingsSection({ user, isLight }: { user: PazionartUser; isLight: boolean }) {
  const t = chatTheme(isLight);
  const [data, setData] = useState<MeetingsResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState<Meeting | null>(null);
  // Enlace para visitantes: de qué reunión y si después se entra (recién abierta).
  const [share, setShare] = useState<{ id: string; enter: boolean } | null>(null);
  // Al llegar desde un aviso, se abre esa reunión y, si sigue abierta, se pide entrar.
  const [openId, setOpenId] = useState<string | null>(() => {
    if (typeof window === "undefined") return null;
    const stored = window.sessionStorage.getItem(OPEN_KEY);
    window.sessionStorage.removeItem(OPEN_KEY);
    return stored;
  });
  const [autoJoin, setAutoJoin] = useState(Boolean(openId));

  const refresh = useCallback(async () => {
    try {
      setData(await meetingsApi.list());
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudieron cargar las reuniones.");
    }
  }, []);

  // Al entrar, cada 15 s con la app a la vista y al salir de una llamada.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- la lista llega del servidor al entrar
    void refresh();
    const tick = () => document.visibilityState === "visible" && void refresh();
    const timer = window.setInterval(tick, 15000);
    const onOpen = (e: Event) => {
      const id = (e as CustomEvent<string>).detail;
      window.sessionStorage.removeItem(OPEN_KEY);
      // Sin id (tocar «Reuniones» en el menú): vuelve a la lista.
      setAutoJoin(Boolean(id));
      setOpenId(id || null);
      void refresh();
    };
    window.addEventListener("pz-meetings-refresh", tick);
    window.addEventListener("pz-meeting-open", onOpen);
    document.addEventListener("visibilitychange", tick);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("pz-meetings-refresh", tick);
      window.removeEventListener("pz-meeting-open", onOpen);
      document.removeEventListener("visibilitychange", tick);
    };
  }, [refresh]);

  const people = useMemo(() => data?.people || [], [data]);
  const byId = useMemo(() => new Map(people.map((p) => [p.id, p])), [people]);
  const nameOf = (id: string) => (id === user.id ? "Tú" : byId.get(id)?.name || "Alguien");
  const live = (data?.meetings || []).filter((m) => m.open);
  const scheduled = (data?.meetings || []).filter((m) => m.status === "scheduled").sort((a, b) => (a.scheduledAt || "").localeCompare(b.scheduledAt || ""));
  const past = (data?.meetings || []).filter((m) => !m.open && m.status !== "scheduled");

  const startScheduled = async (id: string) => {
    try {
      await meetingsApi.start(id);
      await refresh();
      joinMeeting(id);
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo iniciar la reunión.");
    }
  };

  // Va dentro del recuadro de Mensajes (pestaña Reuniones); las normas ya se aceptaron allí.
  const frame = `rounded-2xl border ${t.line}`;

  if (openId && data) {
    return (
      <MeetingDetailView
        key={openId}
        id={openId}
        autoJoin={autoJoin}
        isLight={isLight}
        nameOf={nameOf}
        byId={byId}
        onBack={() => {
          setOpenId(null);
          setAutoJoin(false);
        }}
        onChanged={() => void refresh()}
      />
    );
  }

  return (
    <div className="flex-1 min-h-0 overflow-y-auto p-4 space-y-4">
      <div>
        <div className="flex flex-wrap items-center gap-3">
          <p className={`flex-1 min-w-[200px] text-xs ${t.muted}`}>Llamadas y videollamadas del equipo. Al terminar, la IA redacta el acta con resumen, decisiones y tareas.</p>
          <button
            type="button"
            onClick={() => setCreating(true)}
            disabled={!data?.ready}
            className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-semibold cursor-pointer disabled:opacity-50 ${t.primary}`}
          >
            <Plus className="w-4 h-4" /> Nueva reunión
          </button>
        </div>
        {data && !data.ready && (
          <p className={`mt-3 p-3 rounded-xl text-xs ${t.sub} ${t.muted}`}>
            Las reuniones todavía no están activadas: falta configurar el servicio de video de ENERGYSOFTmedia®. {data.me.oversight ? "Hay que guardar el token REALTIME_API_TOKEN en el worker." : "Avísale a Dirección."}
          </p>
        )}
      </div>

      {!data && !error && (
        <p className={`flex items-center gap-2 px-2 text-xs ${t.muted}`}>
          <Loader2 className="w-4 h-4 animate-spin" /> Cargando…
        </p>
      )}
      {error && <p className="px-2 text-xs text-red-400">{error}</p>}

      {live.length > 0 && (
        <section className={`${frame} p-4`}>
          <p className={`px-1 pb-3 text-[11px] font-semibold uppercase tracking-wide ${t.muted}`}>En curso</p>
          <ul className="space-y-2">
            {live.map((m) => (
              <li key={m.id} className={`flex flex-wrap items-center gap-3 p-3 rounded-xl ${t.sub}`}>
                <span className="relative w-10 h-10 rounded-xl flex items-center justify-center bg-[#A45D41] text-white">
                  {m.kind === "audio" ? <PhoneCall className="w-4 h-4" /> : <Video className="w-4 h-4" />}
                  {m.status === "live" && <span className="absolute -top-0.5 -right-0.5 w-3 h-3 rounded-full bg-[#8D996E] ring-2 ring-current/0 animate-pulse" aria-hidden />}
                </span>
                <div className="flex-1 min-w-[160px]">
                  <p className="text-sm font-semibold truncate"><Bold text={m.title} /></p>
                  <p className={`text-[11px] ${t.muted}`}>
                    {nameOf(m.createdBy)} · {when(m.startedAt)} · {audience(m)}
                    {insideCount(m) > 0 && ` · ${insideCount(m)} adentro`}
                  </p>
                </div>
                {m.canManage && <InviteButton t={t} onClick={() => setShare({ id: m.id, enter: false })} />}
                {m.canManage && (
                  <button
                    type="button"
                    onClick={async () => {
                      if (!window.confirm("¿Terminar la reunión para todos? Se preparará el acta.")) return;
                      await meetingsApi.end(m.id).catch((err) => setError(err instanceof Error ? err.message : "No se pudo terminar."));
                      void refresh();
                    }}
                    className={`px-3 py-2 rounded-xl text-xs font-semibold cursor-pointer ${t.hover} text-red-400`}
                  >
                    Terminar
                  </button>
                )}
                <button type="button" onClick={() => joinMeeting(m.id)} className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-semibold cursor-pointer ${t.primary}`}>
                  <Video className="w-4 h-4" /> Entrar
                </button>
                {m.doorkeeper && <MeetingKnocks id={m.id} className="basis-full" />}
              </li>
            ))}
          </ul>
        </section>
      )}

      {scheduled.length > 0 && (
        <section className={`${frame} p-4`}>
          <p className={`px-1 pb-3 text-[11px] font-semibold uppercase tracking-wide ${t.muted}`}>Programadas</p>
          <ul className="space-y-2">
            {scheduled.map((m) => (
              <li key={m.id} className={`flex flex-wrap items-center gap-3 p-3 rounded-xl ${t.sub}`}>
                <span className="w-10 h-10 rounded-xl flex items-center justify-center bg-[#8D996E]/20 text-[#8D996E]">
                  <CalendarClock className="w-5 h-5" />
                </span>
                <div className="flex-1 min-w-[160px]">
                  <p className="truncate text-sm font-semibold"><Bold text={m.title} /></p>
                  <p className={`text-[11px] ${t.muted}`}>
                    {m.scheduledAt ? when(m.scheduledAt) : "Sin fecha"}
                    {m.plannedMinutes ? ` · ${m.plannedMinutes} min` : " · tiempo libre"}
                    {m.agenda.length ? ` · ${m.agenda.length} ${m.agenda.length === 1 ? "punto" : "puntos"}` : ""}
                    {` · ${audience(m)}`}
                  </p>
                </div>
                {m.canManage && (
                  <button type="button" onClick={() => setEditing(m)} className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-semibold cursor-pointer ${t.chip}`}>
                    <Pencil className="w-4 h-4" /> Editar
                  </button>
                )}
                {m.canManage && <InviteButton t={t} onClick={() => setShare({ id: m.id, enter: false })} />}
                {m.canManage ? (
                  <button type="button" onClick={() => void startScheduled(m.id)} className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-semibold cursor-pointer ${t.primary}`}>
                    <Play className="w-4 h-4" /> Iniciar
                  </button>
                ) : (
                  <span className={`text-[11px] ${t.muted}`}>Te avisaremos cuando empiece</span>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}

      {data && (
        <section className={`${frame} p-4`}>
          <p className={`px-1 pb-3 text-[11px] font-semibold uppercase tracking-wide ${t.muted}`}>Actas y reuniones anteriores</p>
          {!past.length ? (
            <p className={`px-1 py-6 text-center text-xs ${t.muted}`}>Todavía no hay reuniones terminadas. Cuando termine una, su acta aparecerá aquí.</p>
          ) : (
            <ul className="space-y-1">
              {past.map((m) => (
                <li key={m.id}>
                  <button type="button" onClick={() => setOpenId(m.id)} className={`w-full flex items-start gap-3 p-3 rounded-xl text-left cursor-pointer ${t.hover}`}>
                    <span className={`w-9 h-9 shrink-0 rounded-xl flex items-center justify-center ${t.sub} ${m.status === "done" ? t.accent : t.muted}`}>
                      {m.status === "done" ? <ClipboardList className="w-4 h-4" /> : m.kind === "audio" ? <PhoneCall className="w-4 h-4" /> : <Video className="w-4 h-4" />}
                    </span>
                    <span className="flex-1 min-w-0">
                      <span className="flex items-center gap-2">
                        <span className="flex-1 truncate text-sm font-semibold"><Bold text={m.title} /></span>
                        <StatusChip m={m} isLight={isLight} />
                      </span>
                      <span className={`block text-[11px] ${t.muted}`}>
                        {when(m.liveAt || m.startedAt)}
                        {minutes(m.liveAt, m.endedAt) && ` · ${minutes(m.liveAt, m.endedAt)} min`}
                        {(m.people.some((p) => p.joinedAt) || m.guests.length > 0) &&
                          ` · ${[...m.people.filter((p) => p.joinedAt).map((p) => nameOf(p.userId).split(" ")[0]), ...m.guests.map((g) => `${g.name.split(" ")[0]} (visitante)`)].join(", ")}`}
                      </span>
                      {m.resumen && <span className={`mt-1 block text-xs line-clamp-2 ${t.muted}`}><Bold text={m.resumen} /></span>}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      {creating && data && (
        <NewMeetingDialog
          people={people.filter((p) => p.id !== user.id)}
          isLight={isLight}
          onClose={() => setCreating(false)}
          onCreated={(id, isScheduled, withGuests) => {
            setCreating(false);
            void refresh();
            if (withGuests) setShare({ id, enter: !isScheduled });
            else if (!isScheduled) joinMeeting(id);
          }}
        />
      )}
      {editing && data && (
        <NewMeetingDialog
          key={editing.id}
          meeting={editing}
          people={people.filter((p) => p.id !== editing.createdBy)}
          isLight={isLight}
          onClose={() => setEditing(null)}
          onCreated={() => {
            setEditing(null);
            void refresh();
          }}
        />
      )}
      {share && (
        <GuestInvite
          key={share.id}
          id={share.id}
          isLight={isLight}
          onClose={() => {
            setShare(null);
            void refresh();
          }}
          onEnter={
            share.enter
              ? () => {
                  setShare(null);
                  joinMeeting(share.id);
                }
              : undefined
          }
        />
      )}
    </div>
  );
}

function InviteButton({ t, onClick }: { t: ReturnType<typeof chatTheme>; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} title="Invitar a alguien sin cuenta" className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-semibold cursor-pointer ${t.chip}`}>
      <UserPlus className="w-4 h-4" /> Invitar
    </button>
  );
}

function StatusChip({ m, isLight }: { m: Meeting; isLight: boolean }) {
  const done = m.status === "done";
  const bad = m.status === "failed";
  const cls = done
    ? isLight
      ? "bg-[#8D996E]/18 text-[#4E5A30]"
      : "bg-[#8D996E]/22 text-[#C9D2A8]"
    : bad
    ? "bg-red-500/12 text-red-400"
    : isLight
    ? "bg-[#1A2219]/8 text-[#5A6258]"
    : "bg-[#F5F2ED]/10 text-[#B8B3A8]";
  return <span className={`shrink-0 px-2 py-0.5 rounded-full text-[10px] font-semibold ${cls}`}>{STATUS[m.status] || m.status}</span>;
}

/** Abrir o programar una reunión; con `meeting`, cambiar una ya programada. */
function NewMeetingDialog({
  meeting,
  people,
  isLight,
  onClose,
  onCreated,
}: {
  meeting?: Meeting;
  people: MeetingsResponse["people"];
  isLight: boolean;
  onClose: () => void;
  onCreated: (id: string, scheduled: boolean, withGuests: boolean) => void;
}) {
  const t = chatTheme(isLight);
  const [title, setTitle] = useState(meeting?.title || "");
  const [kind, setKind] = useState<MeetingKind>(meeting?.kind || "video");
  const [everyone, setEveryone] = useState(Boolean(meeting && !meeting.invited));
  const [picked, setPicked] = useState<string[]>(() => (meeting?.invited || []).filter((id) => people.some((p) => p.id === id)));
  const [guests, setGuests] = useState(Boolean(meeting?.guestLink));
  const [q, setQ] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [scheduleLater, setScheduleLater] = useState(Boolean(meeting));
  const initialAt = meeting?.scheduledAt ? localInput(meeting.scheduledAt) : "";
  const [scheduledAt, setScheduledAt] = useState(initialAt);
  const [freeTime, setFreeTime] = useState(Boolean(meeting && !meeting.plannedMinutes));
  const [plannedMin, setPlannedMin] = useState(String(meeting?.plannedMinutes || 30));
  const [agenda, setAgenda] = useState<AgendaItem[]>(meeting?.agenda || []);
  const [aiBusy, setAiBusy] = useState(false);
  const shown = people.filter((p) => !q.trim() || `${p.name} ${p.jobTitle}`.toLowerCase().includes(q.trim().toLowerCase()));
  const toggle = (id: string) => setPicked((cur) => (cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id]));
  const plannedMinutes = freeTime ? null : Number(plannedMin) > 0 ? Math.round(Number(plannedMin)) : null;
  const cleanAgenda = agenda.map((a) => ({ title: a.title.trim(), minutes: Number(a.minutes) > 0 ? Math.round(Number(a.minutes)) : 0 })).filter((a) => a.title);
  const suggestAgenda = async () => {
    setAiBusy(true);
    setError(null);
    try {
      const r = await meetingsApi.agendaSuggest({ title: title.trim(), notes: agenda.map((a) => a.title).filter(Boolean).join("; "), plannedMinutes });
      setAgenda(r.agenda.map((a) => ({ title: a.title, minutes: a.minutes || 0 })));
    } catch (err) {
      setError(err instanceof Error ? err.message : "La IA no pudo sugerir el orden del día.");
    } finally {
      setAiBusy(false);
    }
  };
  const create = async () => {
    setBusy(true);
    setError(null);
    try {
      const same = Boolean(meeting) && scheduledAt === initialAt;
      const schedIso = same ? meeting!.scheduledAt : scheduleLater && scheduledAt ? new Date(scheduledAt).toISOString() : null;
      if (scheduleLater && !same && (!schedIso || Date.parse(schedIso) <= Date.now() + 3e4)) {
        setError("Elige una fecha y hora futura para programar la reunión.");
        setBusy(false);
        return;
      }
      if (meeting) {
        await meetingsApi.update(meeting.id, { title: title.trim(), kind, invite: everyone ? null : picked, scheduledAt: schedIso, plannedMinutes, agenda: cleanAgenda });
        onCreated(meeting.id, true, false);
        return;
      }
      const r = await meetingsApi.create({ title: title.trim(), kind, invite: everyone ? null : picked, scheduledAt: schedIso, plannedMinutes, agenda: cleanAgenda, guests });
      onCreated(r.id, Boolean(r.scheduled), guests);
    } catch (err) {
      setError(err instanceof Error ? err.message : meeting ? "No se pudo guardar la reunión." : "No se pudo abrir la reunión.");
      setBusy(false);
    }
  };
  const can = (everyone || picked.length > 0 || guests) && (!scheduleLater || Boolean(scheduledAt));
  return (
    <ChatModal
      title={meeting ? "Editar reunión" : "Nueva reunión"}
      isLight={isLight}
      onClose={onClose}
      wide
      footer={
        <div className="flex items-center gap-2">
          <p className={`flex-1 text-xs ${t.muted}`}>{meeting ? "Se avisará a los invitados si cambia la hora, el tema o el tipo" : everyone ? "Se avisará a todo el equipo" : picked.length ? `${picked.length} invitados` : guests ? "Solo tú y tus visitantes" : "Elige a quién invitar"}{!meeting && guests && (everyone || picked.length > 0) ? " + visitantes" : ""}</p>
          <button type="button" disabled={!can || busy} onClick={() => void create()} className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold cursor-pointer disabled:opacity-50 ${t.primary}`}>
            {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : meeting ? <Check className="w-4 h-4" /> : scheduleLater ? <CalendarClock className="w-4 h-4" /> : <Video className="w-4 h-4" />} {meeting ? "Guardar cambios" : scheduleLater ? "Programar" : guests ? "Abrir" : "Abrir y entrar"}
          </button>
        </div>
      }
    >
      <label className="block text-xs font-semibold mb-1.5" htmlFor="mtg-title">
        Tema
      </label>
      <input
        id="mtg-title"
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        maxLength={100}
        placeholder="Ej.: Reunión de cocina de los lunes"
        className={`w-full px-3 py-2 rounded-xl border text-sm outline-none ${t.input}`}
      />
      <div className="mt-4 grid grid-cols-2 gap-2" role="radiogroup" aria-label="Tipo de reunión">
        {(
          [
            ["video", "Videollamada", Video],
            ["audio", "Solo voz", PhoneCall],
          ] as const
        ).map(([k, label, Icon]) => (
          <button
            key={k}
            type="button"
            role="radio"
            aria-checked={kind === k}
            onClick={() => setKind(k)}
            className={`flex items-center gap-2 px-3 py-2.5 rounded-xl border text-sm cursor-pointer ${kind === k ? `${t.active} border-[#8D996E]/50 font-semibold` : `${t.line} ${t.hover}`}`}
          >
            <Icon className="w-4 h-4" /> {label}
          </button>
        ))}
      </div>

      <p className="mt-4 mb-1.5 text-xs font-semibold">¿Cuándo?</p>
      {!meeting && <div className="grid grid-cols-2 gap-2">
        {(
          [
            [false, "Ahora"],
            [true, "Programar"],
          ] as const
        ).map(([later, label]) => (
          <button
            key={label}
            type="button"
            onClick={() => setScheduleLater(later)}
            className={`px-3 py-2.5 rounded-xl border text-sm cursor-pointer ${scheduleLater === later ? `${t.active} border-[#8D996E]/50 font-semibold` : `${t.line} ${t.hover}`}`}
          >
            {label}
          </button>
        ))}
      </div>}
      {scheduleLater && (
        <input
          type="datetime-local"
          aria-label="Fecha y hora"
          value={scheduledAt}
          onChange={(e) => setScheduledAt(e.target.value)}
          className={`mt-2 w-full px-3 py-2 rounded-xl border text-sm outline-none ${t.input}`}
        />
      )}

      <p className="mt-4 mb-1.5 text-xs font-semibold">Duración estimada</p>
      <div className="flex items-center gap-2">
        <div className={`flex items-center gap-2 px-3 py-2 rounded-xl border ${t.input} ${freeTime ? "opacity-40" : ""}`}>
          <Clock className={`w-4 h-4 ${t.muted}`} />
          <input type="number" min={1} max={600} value={plannedMin} disabled={freeTime} onChange={(e) => setPlannedMin(e.target.value)} className="w-14 bg-transparent outline-none text-sm" />
          <span className={`text-xs ${t.muted}`}>min</span>
        </div>
        <button
          type="button"
          onClick={() => setFreeTime((v) => !v)}
          aria-pressed={freeTime}
          className={`px-3 py-2 rounded-xl border text-sm cursor-pointer ${freeTime ? `${t.active} border-[#8D996E]/50 font-semibold` : `${t.line} ${t.hover}`}`}
        >
          Tiempo libre
        </button>
      </div>

      <div className="mt-4 flex items-center gap-2">
        <p className="flex-1 text-xs font-semibold">Orden del día</p>
        <button
          type="button"
          onClick={() => void suggestAgenda()}
          disabled={aiBusy}
          className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-semibold cursor-pointer disabled:opacity-50 ${t.line} ${t.hover}`}
        >
          {aiBusy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />} Sugerir con IA
        </button>
      </div>
      <div className="mt-2 space-y-2">
        {agenda.map((a, i) => (
          <div key={i} className="flex items-center gap-2">
            <span className={`text-xs w-4 text-right ${t.muted}`}>{i + 1}</span>
            <input
              value={a.title}
              onChange={(e) => setAgenda((cur) => cur.map((x, j) => (j === i ? { ...x, title: e.target.value } : x)))}
              placeholder="Punto a tratar"
              className={`flex-1 px-3 py-1.5 rounded-lg border text-sm outline-none ${t.input}`}
            />
            <input
              type="number"
              min={0}
              max={240}
              value={a.minutes || ""}
              onChange={(e) => setAgenda((cur) => cur.map((x, j) => (j === i ? { ...x, minutes: Number(e.target.value) || 0 } : x)))}
              placeholder="min"
              className={`w-14 px-2 py-1.5 rounded-lg border text-sm outline-none ${t.input}`}
            />
            <button type="button" onClick={() => setAgenda((cur) => cur.filter((_, j) => j !== i))} className={`p-1.5 rounded-lg cursor-pointer ${t.hover}`} aria-label="Quitar punto">
              <X className="w-4 h-4" />
            </button>
          </div>
        ))}
        <button type="button" onClick={() => setAgenda((cur) => [...cur, { title: "", minutes: 0 }])} className={`inline-flex items-center gap-1.5 text-xs font-semibold cursor-pointer ${t.muted}`}>
          <Plus className="w-3.5 h-3.5" /> Agregar punto
        </button>
      </div>

      <p className="mt-4 mb-1.5 text-xs font-semibold">{meeting ? "Invitados" : "Invitar"}</p>
      {!meeting && <button
        type="button"
        onClick={() => setGuests((v) => !v)}
        aria-pressed={guests}
        className={`mb-2 w-full flex items-center gap-3 px-3 py-2.5 rounded-xl border text-left text-sm cursor-pointer ${guests ? `${t.active} border-[#8D996E]/50` : `${t.line} ${t.hover}`}`}
      >
        <Link2 className="w-4 h-4 shrink-0" />
        <span className="flex-1">
          Alguien sin cuenta
          <span className={`block text-[11px] ${t.muted}`}>Te damos un enlace para enviarle; deja de servir al terminar la reunión.</span>
        </span>
        <span className={`w-5 h-5 shrink-0 rounded-md border flex items-center justify-center ${guests ? "bg-[#8D996E] border-[#8D996E] text-white" : t.line}`}>{guests && <Check className="w-3.5 h-3.5" />}</span>
      </button>}
      <button
        type="button"
        onClick={() => setEveryone((v) => !v)}
        aria-pressed={everyone}
        className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl border text-left text-sm cursor-pointer ${everyone ? `${t.active} border-[#8D996E]/50` : `${t.line} ${t.hover}`}`}
      >
        <Users className="w-4 h-4" />
        <span className="flex-1">Todo el equipo</span>
        <span className={`w-5 h-5 rounded-md border flex items-center justify-center ${everyone ? "bg-[#8D996E] border-[#8D996E] text-white" : t.line}`}>{everyone && <Check className="w-3.5 h-3.5" />}</span>
      </button>
      {!everyone && (
        <>
          <label className={`mt-2 flex items-center gap-2 px-3 py-2 rounded-xl border ${t.input}`}>
            <Search className={`w-4 h-4 ${t.muted}`} />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar persona" className="flex-1 bg-transparent outline-none text-sm" />
          </label>
          <ul className="mt-2 max-h-64 overflow-y-auto space-y-0.5">
            {shown.map((p) => {
              const on = picked.includes(p.id);
              return (
                <li key={p.id}>
                  <button type="button" onClick={() => toggle(p.id)} aria-pressed={on} className={`w-full flex items-center gap-3 px-2 py-1.5 rounded-xl text-left cursor-pointer ${on ? t.active : t.hover}`}>
                    <UserAvatar name={p.name} url={p.avatarUrl} userId={p.id} className="w-8 h-8 text-xs" />
                    <span className="flex-1 min-w-0">
                      <span className="block text-sm truncate">{p.name}</span>
                      {p.jobTitle && <span className={`block text-[11px] truncate ${t.muted}`}>{p.jobTitle}</span>}
                    </span>
                    <span className={`w-5 h-5 rounded-md border flex items-center justify-center ${on ? "bg-[#8D996E] border-[#8D996E] text-white" : t.line}`}>{on && <Check className="w-3.5 h-3.5" />}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        </>
      )}
      <p className={`mt-4 flex gap-2 text-[11px] ${t.muted}`}>
        <Sparkles className="w-3.5 h-3.5 shrink-0 mt-px" /> La reunión se transcribe y, al terminar, la IA redacta el acta. No se graba el video.
      </p>
      {isGuestMode() && (
        <p className={`mt-2 flex gap-2 text-[11px] ${t.muted}`}>
          <Eye className="w-3.5 h-3.5 shrink-0 mt-px" /> El equipo de la muestra es inventado y no contesta. A Pazionart le llega un aviso para entrar, y puedes compartir el enlace con quien quieras.
        </p>
      )}
      {error && <p className="mt-2 text-xs text-red-400">{error}</p>}
    </ChatModal>
  );
}

function MeetingDetailView({
  id,
  autoJoin,
  isLight,
  nameOf,
  byId,
  onBack,
  onChanged,
}: {
  id: string;
  autoJoin: boolean;
  isLight: boolean;
  nameOf: (id: string) => string;
  byId: Map<string, MeetingsResponse["people"][number]>;
  onBack: () => void;
  onChanged: () => void;
}) {
  const t = chatTheme(isLight);
  const [m, setM] = useState<MeetingDetail | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);

  const asked = useRef(!autoJoin);
  const load = useCallback(async () => {
    try {
      const got = (await meetingsApi.get(id)).meeting;
      setM(got);
      setError(null);
      if (!asked.current) {
        asked.current = true;
        if (got.open) joinMeeting(got.id);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo abrir la reunión.");
    }
  }, [id]);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- el detalle llega del servidor al abrir
    void load();
    const timer = window.setInterval(() => document.visibilityState === "visible" && void load(), 20000);
    return () => window.clearInterval(timer);
  }, [load]);

  const attendees = m ? [...m.people.filter((p) => p.joinedAt).map((p) => byId.get(p.userId)?.name || "Alguien"), ...m.guests.map((g) => `${g.name} (visitante)`)] : [];
  const text = m?.acta ? actaText(m, m.acta, attendees) : "";
  const regenerate = async () => {
    setBusy(true);
    setError(null);
    try {
      await meetingsApi.acta(id);
      await load();
      onChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo redactar el acta.");
    } finally {
      setBusy(false);
    }
  };
  const download = () => {
    const blob = new Blob([text], { type: "text/plain;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `Acta - ${m?.title || "reunión"}.txt`.replace(/[\\/:*?"<>|]/g, "-");
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  };
  const block = `rounded-2xl border p-5 ${t.line}`;

  return (
    <div className="flex-1 min-h-0 overflow-y-auto p-4 space-y-4">
      <button type="button" onClick={onBack} className={`inline-flex items-center gap-1.5 text-xs font-semibold cursor-pointer ${t.accent}`}>
        <ArrowLeft className="w-4 h-4" /> Todas las reuniones
      </button>
      {!m && !error && (
        <p className={`flex items-center gap-2 text-xs ${t.muted}`}>
          <Loader2 className="w-4 h-4 animate-spin" /> Abriendo…
        </p>
      )}
      {error && <p className="p-3 rounded-xl bg-red-500/12 text-xs text-red-400">{error}</p>}
      {m && (
        <>
          <div className={block}>
            <div className="flex flex-wrap items-start gap-3">
              <div className="flex-1 min-w-[220px]">
                <p className="text-lg font-semibold" role="heading" aria-level={2}>
                  <Bold text={m.title} />
                </p>
                <p className={`text-xs ${t.muted}`}>
                  {when((m.status === "scheduled" && m.scheduledAt) || m.liveAt || m.startedAt)}
                  {minutes(m.liveAt, m.endedAt) && ` · ${minutes(m.liveAt, m.endedAt)} min`} · {m.status === "scheduled" ? "programó" : "abrió"} {nameOf(m.createdBy)}
                </p>
              </div>
              <StatusChip m={m} isLight={isLight} />
            </div>
            {attendees.length > 0 && (
              <div className="mt-4 flex flex-wrap gap-2">
                {m.people
                  .filter((p) => p.joinedAt)
                  .map((p) => (
                    <span key={p.userId} className={`inline-flex items-center gap-1.5 pl-1 pr-2.5 py-1 rounded-full text-xs ${t.sub}`}>
                      <UserAvatar name={byId.get(p.userId)?.name || "?"} url={byId.get(p.userId)?.avatarUrl} userId={p.userId} aura={false} className="w-6 h-6 text-[10px]" />
                      {nameOf(p.userId)}
                    </span>
                  ))}
                {m.guests.map((g, i) => (
                  <span key={`g${i}`} className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs ${t.sub}`}>
                    <Link2 className={`w-3.5 h-3.5 ${t.muted}`} /> {g.name} <span className={t.muted}>visitante</span>
                  </span>
                ))}
              </div>
            )}
            {m.status === "scheduled" && m.agenda.length > 0 && (
              <ol className="mt-4 list-decimal pl-5 space-y-1 text-sm">
                {m.agenda.map((a, i) => (
                  <li key={i}>
                    {a.title} {a.minutes > 0 && <span className={t.muted}>{a.minutes} min</span>}
                  </li>
                ))}
              </ol>
            )}
            {m.open && (
              <button type="button" onClick={() => joinMeeting(m.id)} className={`mt-4 inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-semibold cursor-pointer ${t.primary}`}>
                <Video className="w-4 h-4" /> Entrar a la reunión
              </button>
            )}
          </div>

          {m.acta ? (
            <div className={block}>
              <div className="flex flex-wrap items-center gap-2 mb-4">
                <p className="flex-1 flex items-center gap-2 text-sm font-semibold">
                  <Sparkles className={`w-4 h-4 ${t.accent}`} /> Acta de la reunión
                </p>
                <button
                  type="button"
                  onClick={() => {
                    void navigator.clipboard?.writeText(text).then(() => {
                      setCopied(true);
                      window.setTimeout(() => setCopied(false), 1800);
                    });
                  }}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs cursor-pointer ${t.chip}`}
                >
                  {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />} {copied ? "Copiada" : "Copiar"}
                </button>
                <button type="button" onClick={download} className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs cursor-pointer ${t.chip}`}>
                  <Download className="w-3.5 h-3.5" /> Descargar
                </button>
              </div>
              <p className="text-sm leading-relaxed whitespace-pre-wrap"><Bold text={m.acta.resumen} /></p>
              {m.acta.temas.length > 0 && (
                <ActaBlock icon={FileText} title="Temas" t={t}>
                  <ul className="space-y-2">
                    {m.acta.temas.map((x, i) => (
                      <li key={i} className="text-sm">
                        <span className="font-semibold">{x.titulo}.</span> <span className={t.muted}>{x.detalle}</span>
                      </li>
                    ))}
                  </ul>
                </ActaBlock>
              )}
              {m.acta.decisiones.length > 0 && (
                <ActaBlock icon={Gavel} title="Decisiones" t={t}>
                  <ul className="list-disc pl-5 space-y-1 text-sm">
                    {m.acta.decisiones.map((x, i) => (
                      <li key={i}>{x}</li>
                    ))}
                  </ul>
                </ActaBlock>
              )}
              {m.acta.tareas.length > 0 && (
                <ActaBlock icon={CheckSquare} title="Tareas" t={t}>
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className={`text-left text-[11px] uppercase tracking-wide ${t.muted}`}>
                          <th className="py-1.5 pr-3 font-semibold">Tarea</th>
                          <th className="py-1.5 pr-3 font-semibold">Responsable</th>
                          <th className="py-1.5 font-semibold">Fecha</th>
                        </tr>
                      </thead>
                      <tbody>
                        {m.acta.tareas.map((x, i) => (
                          <tr key={i} className={`border-t ${t.line} align-top`}>
                            <td className="py-2 pr-3">{x.tarea}</td>
                            <td className="py-2 pr-3 whitespace-nowrap">{x.responsable || "—"}</td>
                            <td className="py-2 whitespace-nowrap">{x.fecha || "—"}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </ActaBlock>
              )}
              {m.acta.pendientes.length > 0 && (
                <ActaBlock icon={ClipboardList} title="Pendientes" t={t}>
                  <ul className="list-disc pl-5 space-y-1 text-sm">
                    {m.acta.pendientes.map((x, i) => (
                      <li key={i}>{x}</li>
                    ))}
                  </ul>
                </ActaBlock>
              )}
              {m.acta.proxima_reunion && <p className={`mt-4 text-sm ${t.muted}`}>Próxima reunión: {m.acta.proxima_reunion}</p>}
              <p className={`mt-5 text-[11px] ${t.faint}`}>Redactada con la IA de ENERGYSOFTmedia® a partir de la transcripción. Revísala antes de compartirla fuera del equipo.</p>
            </div>
          ) : (
            !m.open && m.status !== "scheduled" && (
              <div className={`${block} text-sm`}>
                {m.status === "empty" ? (
                  <p className={t.muted}>No hubo conversación que transcribir, así que no hay acta.</p>
                ) : m.status === "failed" ? (
                  <p className="text-red-400">{m.actaError}</p>
                ) : (
                  <p className={`flex items-center gap-2 ${t.muted}`}>
                    <Loader2 className="w-4 h-4 animate-spin" /> Preparando el acta. Suele tardar unos minutos después de terminar; te llegará un aviso.
                  </p>
                )}
                {m.status !== "empty" && (m.canManage || m.people.some((p) => p.joinedAt)) && (
                  <button type="button" onClick={() => void regenerate()} disabled={busy} className={`mt-3 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs cursor-pointer disabled:opacity-60 ${t.chip}`}>
                    {busy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RefreshCw className="w-3.5 h-3.5" />} Redactar el acta ahora
                  </button>
                )}
              </div>
            )
          )}
          {m.acta && (m.canManage || m.people.some((p) => p.joinedAt)) && (
            <button type="button" onClick={() => void regenerate()} disabled={busy} className={`inline-flex items-center gap-1.5 text-xs cursor-pointer disabled:opacity-60 ${t.muted}`}>
              {busy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RefreshCw className="w-3.5 h-3.5" />} Volver a redactar el acta
            </button>
          )}

          {m.transcript.length > 0 && (
            <details className={block}>
              <summary className="text-sm font-semibold cursor-pointer">Transcripción ({m.transcript.length} frases)</summary>
              <ol className="mt-3 space-y-1.5 text-sm">
                {m.transcript.map((l, i) => (
                  <li key={i}>
                    {Date.parse(l.t) ? <span className={`mr-2 text-[11px] tabular-nums ${t.faint}`}>{new Date(l.t).toLocaleTimeString("es-CO", { hour: "numeric", minute: "2-digit", timeZone: "America/Bogota" })}</span> : null}
                    <span className="font-semibold">{l.name || "Alguien"}:</span> {l.text}
                  </li>
                ))}
              </ol>
            </details>
          )}
        </>
      )}
    </div>
  );
}

function ActaBlock({ icon: Icon, title, t, children }: { icon: typeof FileText; title: string; t: ReturnType<typeof chatTheme>; children: React.ReactNode }) {
  return (
    <div className={`mt-5 pt-4 border-t ${t.line}`}>
      <p className={`mb-2 flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wide ${t.muted}`}>
        <Icon className="w-3.5 h-3.5" /> {title}
      </p>
      {children}
    </div>
  );
}
