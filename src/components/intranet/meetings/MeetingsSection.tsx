"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  Check,
  CheckSquare,
  ClipboardList,
  Copy,
  Download,
  FileText,
  Gavel,
  Loader2,
  PhoneCall,
  Plus,
  RefreshCw,
  Search,
  Sparkles,
  Users,
  Video,
} from "lucide-react";
import type { PazionartUser } from "@/lib/intranet";
import { actaText, joinMeeting, meetingsApi, type Meeting, type MeetingDetail, type MeetingKind, type MeetingsResponse } from "@/lib/meetings";
import { UserAvatar } from "../ProfileModal";
import { ChatModal } from "../messages/ChatDialogs";
import { ChatTermsGate } from "../messages/ChatTerms";
import { chatTheme } from "../messages/theme";

const OPEN_KEY = "pz_meeting_open";

const STATUS: Record<string, string> = {
  waiting: "Abierta",
  live: "En curso",
  processing: "Preparando el acta…",
  transcribed: "Redactando el acta…",
  done: "Acta lista",
  empty: "Sin conversación",
  failed: "No se pudo redactar",
};

const when = (iso: string) => new Date(iso).toLocaleString("es-CO", { weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit", timeZone: "America/Bogota" });
const minutes = (a: string | null, b: string | null) => (a && b ? Math.max(1, Math.round((Date.parse(b) - Date.parse(a)) / 60000)) : null);

export default function MeetingsSection({ user, isLight }: { user: PazionartUser; isLight: boolean }) {
  const t = chatTheme(isLight);
  const [data, setData] = useState<MeetingsResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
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
  const past = (data?.meetings || []).filter((m) => !m.open);

  const frame = `rounded-2xl border ${t.surface}`;

  if (data && data.me.terms.version < data.termsVersion) {
    return (
      <div className={`${frame} flex h-[calc(100dvh-7.5rem)] lg:h-[calc(100dvh-10rem)]`}>
        <ChatTermsGate version={data.termsVersion} isLight={isLight} onAccepted={() => void refresh()} />
      </div>
    );
  }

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
    <div className="space-y-5">
      <div className={`${frame} p-5`}>
        <div className="flex flex-wrap items-center gap-3">
          <span className={`w-11 h-11 rounded-2xl flex items-center justify-center ${t.sub} ${t.accent}`}>
            <Video className="w-5 h-5" />
          </span>
          <div className="flex-1 min-w-[200px]">
            <p className="text-lg font-semibold" role="heading" aria-level={1}>
              Reuniones
            </p>
            <p className={`text-xs ${t.muted}`}>Llamadas y videollamadas del equipo. Al terminar, la IA redacta el acta con resumen, decisiones y tareas.</p>
          </div>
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
          <p className={`mt-4 p-3 rounded-xl text-xs ${t.sub} ${t.muted}`}>
            Las reuniones todavía no están activadas: falta configurar el servicio de video de Cloudflare. {data.me.oversight ? "Hay que guardar el token REALTIME_API_TOKEN en el worker." : "Avísale a Dirección."}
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
                  <p className="text-sm font-semibold truncate">{m.title}</p>
                  <p className={`text-[11px] ${t.muted}`}>
                    {nameOf(m.createdBy)} · {when(m.startedAt)} · {m.invited ? `${m.invited.length + 1} invitados` : "Todo el equipo"}
                    {m.people.filter((p) => p.joinedAt && !p.leftAt).length > 0 && ` · ${m.people.filter((p) => p.joinedAt && !p.leftAt).length} adentro`}
                  </p>
                </div>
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
                        <span className="flex-1 truncate text-sm font-semibold">{m.title}</span>
                        <StatusChip m={m} isLight={isLight} />
                      </span>
                      <span className={`block text-[11px] ${t.muted}`}>
                        {when(m.liveAt || m.startedAt)}
                        {minutes(m.liveAt, m.endedAt) && ` · ${minutes(m.liveAt, m.endedAt)} min`}
                        {m.people.some((p) => p.joinedAt) && ` · ${m.people.filter((p) => p.joinedAt).map((p) => nameOf(p.userId).split(" ")[0]).join(", ")}`}
                      </span>
                      {m.resumen && <span className={`mt-1 block text-xs line-clamp-2 ${t.muted}`}>{m.resumen}</span>}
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
          onCreated={(id) => {
            setCreating(false);
            void refresh();
            joinMeeting(id);
          }}
        />
      )}
    </div>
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

function NewMeetingDialog({
  people,
  isLight,
  onClose,
  onCreated,
}: {
  people: MeetingsResponse["people"];
  isLight: boolean;
  onClose: () => void;
  onCreated: (id: string) => void;
}) {
  const t = chatTheme(isLight);
  const [title, setTitle] = useState("");
  const [kind, setKind] = useState<MeetingKind>("video");
  const [everyone, setEveryone] = useState(false);
  const [picked, setPicked] = useState<string[]>([]);
  const [q, setQ] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const shown = people.filter((p) => !q.trim() || `${p.name} ${p.jobTitle}`.toLowerCase().includes(q.trim().toLowerCase()));
  const toggle = (id: string) => setPicked((cur) => (cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id]));
  const create = async () => {
    setBusy(true);
    setError(null);
    try {
      const r = await meetingsApi.create({ title: title.trim(), kind, invite: everyone ? null : picked });
      onCreated(r.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo abrir la reunión.");
      setBusy(false);
    }
  };
  const can = everyone || picked.length > 0;
  return (
    <ChatModal
      title="Nueva reunión"
      isLight={isLight}
      onClose={onClose}
      wide
      footer={
        <div className="flex items-center gap-2">
          <p className={`flex-1 text-xs ${t.muted}`}>{everyone ? "Se avisará a todo el equipo" : picked.length ? `${picked.length} invitados` : "Elige a quién invitar"}</p>
          <button type="button" disabled={!can || busy} onClick={() => void create()} className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold cursor-pointer disabled:opacity-50 ${t.primary}`}>
            {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Video className="w-4 h-4" />} Abrir y entrar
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
      <p className="mt-4 mb-1.5 text-xs font-semibold">Invitar</p>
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
                    <UserAvatar name={p.name} url={p.avatarUrl} className="w-8 h-8 text-xs" />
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

  const attendees = m ? m.people.filter((p) => p.joinedAt).map((p) => byId.get(p.userId)?.name || "Alguien") : [];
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
  const block = `rounded-2xl border p-5 ${t.surface}`;

  return (
    <div className="space-y-4">
      <button type="button" onClick={onBack} className={`inline-flex items-center gap-1.5 text-xs font-semibold cursor-pointer ${t.accent}`}>
        <ArrowLeft className="w-4 h-4" /> Reuniones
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
                <p className="text-lg font-semibold" role="heading" aria-level={1}>
                  {m.title}
                </p>
                <p className={`text-xs ${t.muted}`}>
                  {when(m.liveAt || m.startedAt)}
                  {minutes(m.liveAt, m.endedAt) && ` · ${minutes(m.liveAt, m.endedAt)} min`} · abrió {nameOf(m.createdBy)}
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
                      <UserAvatar name={byId.get(p.userId)?.name || "?"} url={byId.get(p.userId)?.avatarUrl} className="w-6 h-6 text-[10px]" />
                      {nameOf(p.userId)}
                    </span>
                  ))}
              </div>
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
              <p className="text-sm leading-relaxed whitespace-pre-wrap">{m.acta.resumen}</p>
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
              <p className={`mt-5 text-[11px] ${t.faint}`}>Redactada con IA (Gemini) a partir de la transcripción. Revísala antes de compartirla fuera del equipo.</p>
            </div>
          ) : (
            !m.open && (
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
