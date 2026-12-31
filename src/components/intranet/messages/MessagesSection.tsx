"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Bell, BellOff, Check, CheckCheck, ChevronDown, EyeOff, GitBranch, Globe2, Loader2, Lock, MailOpen, MessageSquareDot, MessagesSquare, Pin, PinOff, Plus, Search, ShieldCheck, Video } from "lucide-react";
import type { PazionartUser, TeamMember } from "@/lib/intranet";
import { chatApi, chatDrafts, chatListTime, chatPeerId, chatRoomTitle, chatTypingText, type ChatRoom, type ChatRoomsResponse, type ChatShortcut } from "@/lib/chat";
import { UserAvatar } from "../ProfileModal";
import ChatThread from "./ChatThread";
import { ChatModal, NewChatDialog, NewRoomDialog, RoomSettingsDialog } from "./ChatDialogs";
import { ChatTermsDialog, ChatTermsGate } from "./ChatTerms";
import { chatTheme } from "./theme";
import { RoomAvatar } from "./RoomAvatar";
import MeetingsSection from "../meetings/MeetingsSection";

const ROOM_KEY = "pz_chat_room";
/** Pestaña con la que se abre Mensajes cuando se llega desde un aviso de reunión. */
const TAB_KEY = "pz_msg_tab";
type MsgTab = "chats" | "meetings";

export default function MessagesSection({
  user,
  team,
  isLight,
  onUnread,
  shortcuts,
  onOpenModule,
}: {
  user: PazionartUser;
  /** Equipo con correo, cargo y teléfono (para la tarjeta de una mención). */
  team: TeamMember[];
  isLight: boolean;
  onUnread?: (n: number) => void;
  shortcuts: ChatShortcut[];
  onOpenModule: (id: string) => void;
}) {
  const t = chatTheme(isLight);
  const [data, setData] = useState<ChatRoomsResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [activeId, setActiveId] = useState<string | null>(() => {
    if (typeof window === "undefined") return null;
    const fromUrl = new URLSearchParams(window.location.search).get("room");
    return fromUrl || window.sessionStorage.getItem(ROOM_KEY);
  });
  const [tab, setTab] = useState<MsgTab>(() => {
    if (typeof window === "undefined") return "chats";
    const v = window.sessionStorage.getItem(TAB_KEY);
    window.sessionStorage.removeItem(TAB_KEY);
    return v === "meetings" ? "meetings" : "chats";
  });
  const [q, setQ] = useState("");
  const [dialog, setDialog] = useState<{ kind: "new"; parent: ChatRoom | null } | { kind: "chooser" } | { kind: "settings" } | { kind: "terms" } | null>(null);
  const [showHidden, setShowHidden] = useState(false);
  const [menu, setMenu] = useState<ChatRoom | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const press = useRef<{ timer: number; x: number; y: number; fired: boolean } | null>(null);

  const refresh = useCallback(async () => {
    try {
      const r = await chatApi.rooms();
      setData(r);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudieron cargar los mensajes.");
    }
  }, []);

  // Lista de conversaciones: al entrar, cada 12 s con la app a la vista y cuando llega un aviso.
  useEffect(() => {
    let timer: number | undefined;
    const tick = () => {
      if (document.visibilityState === "visible") void refresh();
    };
    // eslint-disable-next-line react-hooks/set-state-in-effect -- la lista llega del servidor al entrar
    void refresh();
    timer = window.setInterval(tick, 12000);
    const onVisible = () => tick();
    // Un aviso tocado con la app abierta: primero se trae la lista (la sala puede ser nueva) y luego se abre.
    const onOpen = (e: Event) => {
      const room = (e as CustomEvent<string>).detail;
      setTab("chats");
      void refresh().then(() => room && setActiveId(room));
    };
    // Un aviso de reunión (o el asistente) pide la pestaña Reuniones.
    const onTab = (e: Event) => {
      const next = (e as CustomEvent<MsgTab>).detail;
      window.sessionStorage.removeItem(TAB_KEY);
      setTab(next === "meetings" ? "meetings" : "chats");
    };
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("pz-chat-open", onOpen);
    window.addEventListener("pz-messages-tab", onTab);
    window.addEventListener("pz-chat-refresh", tick);
    return () => {
      window.clearInterval(timer);
      timer = undefined;
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("pz-chat-open", onOpen);
      window.removeEventListener("pz-messages-tab", onTab);
      window.removeEventListener("pz-chat-refresh", tick);
    };
  }, [refresh]);

  useEffect(() => {
    if (activeId) window.sessionStorage.setItem(ROOM_KEY, activeId);
    else window.sessionStorage.removeItem(ROOM_KEY);
    // El enlace ?room= de un aviso se usa una sola vez.
    const url = new URL(window.location.href);
    if (url.searchParams.has("room")) {
      url.searchParams.delete("room");
      window.history.replaceState(null, "", url.toString());
    }
  }, [activeId]);

  const rooms = useMemo(() => data?.rooms || [], [data]);
  const active = rooms.find((r) => r.id === activeId) || null;

  // Sin leer para el menú: lo abierto en pantalla no cuenta.
  useEffect(() => {
    if (!data) return;
    // En una sala silenciada solo cuentan las menciones a mí.
    const n = data.rooms.reduce(
      (s, r) => s + (r.access !== "hidden" && r.id !== activeId ? (r.muted ? r.mentions || 0 : r.unread || (r.markedUnread ? 1 : 0)) : 0),
      0
    );
    onUnread?.(n);
  }, [data, activeId, onUnread]);

  // Si la sala desaparece (la cerraron o salí), se vuelve a la lista.
  useEffect(() => {
    if (data && activeId && !rooms.some((r) => r.id === activeId)) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- la sala ya no existe para esta persona
      setActiveId(null);
    }
  }, [data, activeId, rooms]);

  const people = useMemo(() => data?.people || [], [data]);
  const personById = useMemo(() => new Map(people.map((p) => [p.id, p])), [people]);
  const titleOf = useCallback((r: ChatRoom) => chatRoomTitle(r, user.id, (id) => personById.get(id)?.name), [user.id, personById]);
  // A quién se puede mencionar: quienes reciben la sala abierta (en una rama pública de una privada, los de la privada).
  const audience = useMemo(() => {
    if (!active) return [];
    const parent = active.parentId ? rooms.find((r) => r.id === active.parentId) : null;
    const scope = active.visibility === "private" ? active.members : parent?.visibility === "private" ? parent.members : null;
    return people.filter((p) => p.id !== user.id && (!scope || scope.includes(p.id)));
  }, [active, rooms, people, user.id]);
  const [drafts, setDrafts] = useState<Record<string, string>>(() => (typeof window === "undefined" ? {} : chatDrafts(user.id)));
  useEffect(() => {
    const on = () => setDrafts(chatDrafts(user.id));
    window.addEventListener("pz-chat-draft", on);
    window.addEventListener("storage", on);
    return () => {
      window.removeEventListener("pz-chat-draft", on);
      window.removeEventListener("storage", on);
    };
  }, [user.id]);
  const nameOf = (id: string) => (id === user.id ? "Tú" : people.find((p) => p.id === id)?.name.split(" ")[0] || "Alguien");

  // Árbol: conversaciones con sus ramas debajo; lo más reciente arriba.
  const { tree, hiddenTree } = useMemo(() => {
    const needle = q.trim().toLowerCase();
    const match = (r: ChatRoom) => !needle || `${titleOf(r)} ${r.topic} ${r.parentTitle || ""}`.toLowerCase().includes(needle);
    const recent = (r: ChatRoom) => Date.parse(r.last?.at || r.updatedAt);
    // Un chat directo sin mensajes solo aparece para quien lo abrió (o mientras está abierto).
    const listed = rooms.filter((r) => !r.direct || r.lastSeq > 0 || r.id === activeId || (r.createdBy === user.id && r.access !== "hidden"));
    const visibleIds = new Set(listed.map((r) => r.id));
    const tops = listed.filter((r) => !r.parentId || !visibleIds.has(r.parentId));
    const kids = (id: string) => listed.filter((r) => r.parentId === id).sort((a, b) => recent(b) - recent(a));
    const groups = tops
      .map((top) => ({ top, branches: kids(top.id) }))
      .map((g) => ({ ...g, latest: Math.max(recent(g.top), ...g.branches.map(recent)) }))
      .filter((g) => match(g.top) || g.branches.some(match))
      .sort((a, b) => (b.top.pinned || "").localeCompare(a.top.pinned || "") || b.latest - a.latest);
    return {
      tree: groups.filter((g) => g.top.access !== "hidden"),
      hiddenTree: groups.filter((g) => g.top.access === "hidden"),
    };
  }, [rooms, q, titleOf, activeId, user.id]);

  const open = (id: string) => setActiveId(id);

  // Cambios rápidos sobre un chat (se ven al instante y luego se confirman con el servidor).
  const patchRoom = (id: string, change: Partial<ChatRoom>) =>
    setData((d) => (d ? { ...d, rooms: d.rooms.map((r) => (r.id === id ? { ...r, ...change } : r)) } : d));
  const roomAction = async (r: ChatRoom, kind: "pin" | "unread" | "read" | "mute") => {
    setMenu(null);
    setNote(null);
    try {
      if (kind === "pin") {
        patchRoom(r.id, { pinned: r.pinned ? null : new Date().toISOString() });
        await chatApi.updateRoom(r.id, { pinned: !r.pinned });
      } else if (kind === "unread") {
        // Si está abierto, se cierra: abierto se volvería a leer de inmediato.
        if (r.id === activeId) setActiveId(null);
        patchRoom(r.id, { markedUnread: true });
        await chatApi.updateRoom(r.id, { markedUnread: true });
      } else if (kind === "read") {
        patchRoom(r.id, { markedUnread: false, unread: 0, mentions: 0 });
        await chatApi.messages(r.id, { after: r.lastSeq, read: 1 });
      } else {
        patchRoom(r.id, { muted: !r.muted });
        await chatApi.updateRoom(r.id, { muted: !r.muted });
      }
    } catch (err) {
      setNote(err instanceof Error ? err.message : "No se pudo cambiar.");
    }
    void refresh();
  };
  const pressStart = (r: ChatRoom, e: React.PointerEvent) => {
    press.current = null;
    if (e.pointerType === "mouse") return;
    const timer = window.setTimeout(() => {
      if (press.current) press.current.fired = true;
      if (typeof navigator.vibrate === "function") navigator.vibrate(12);
      setMenu(r);
    }, 480);
    press.current = { timer, x: e.clientX, y: e.clientY, fired: false };
  };
  const pressEnd = () => {
    if (press.current) window.clearTimeout(press.current.timer);
  };

  const row = (r: ChatRoom, branch: boolean) => {
    const isActive = r.id === activeId;
    const unread = isActive ? 0 : r.unread;
    const mentioned = !isActive && (r.mentions || 0) > 0;
    const Icon = r.access === "hidden" ? EyeOff : branch || r.parentId ? GitBranch : r.visibility === "private" ? Lock : Globe2;
    const peer = r.direct && r.access !== "hidden" ? personById.get(chatPeerId(r, user.id) || "") : undefined;
    const last = r.last;
    const marked = !isActive && !unread && Boolean(r.markedUnread);
    const typingNow = chatTypingText(r.typing, Boolean(r.direct), (id) => personById.get(id)?.name || "Alguien");
    const draft = isActive ? "" : drafts[r.id]?.trim() || "";
    const rc = !typingNow && !draft && last && last.userId === user.id && last.kind !== "system" ? last.receipt : undefined;
    return (
      <div key={r.id} className="group relative">
      <button
        type="button"
        onClick={() => {
          if (press.current?.fired) {
            press.current = null;
            return;
          }
          open(r.id);
        }}
        onContextMenu={(e) => {
          e.preventDefault();
          setMenu(r);
        }}
        onPointerDown={(e) => pressStart(r, e)}
        onPointerMove={(e) => {
          if (press.current && Math.hypot(e.clientX - press.current.x, e.clientY - press.current.y) > 10) pressEnd();
        }}
        onPointerUp={pressEnd}
        onPointerCancel={pressEnd}
        aria-current={isActive ? "true" : undefined}
        className={`w-full flex items-center gap-3 text-left rounded-xl cursor-pointer pointer-coarse:select-none [-webkit-touch-callout:none] ${branch ? "pl-7 pr-2 py-2" : "px-2 py-2.5"} ${isActive ? t.active : t.hover}`}
      >
        {peer && !r.icon ? (
          <UserAvatar name={peer.name} url={peer.avatarUrl} userId={peer.id} className="w-10 h-10 text-sm shrink-0" />
        ) : (
          <RoomAvatar
            icon={r.access === "hidden" ? null : r.icon}
            fallback={<Icon className={branch ? "w-3.5 h-3.5" : "w-4 h-4"} />}
            className={`shrink-0 ${r.direct ? "rounded-full" : "rounded-xl"} ${branch ? "w-7 h-7" : "w-10 h-10"} ${t.sub} ${r.access === "hidden" ? t.muted : t.accent}`}
            emojiClass={branch ? "text-sm" : "text-xl"}
          />
        )}
        <span className="flex-1 min-w-0">
          <span className="flex items-center gap-1.5">
            <span className={`flex-1 truncate text-sm ${unread ? "font-semibold" : "font-medium"}`}>
              {!branch && r.parentId && r.parentTitle && <span className={`font-normal ${t.muted}`}>{r.parentTitle} › </span>}
              {titleOf(r)}
            </span>
            {r.visibility === "private" && r.access !== "hidden" && !r.direct && (branch || r.parentId) && <Lock className={`w-3 h-3 shrink-0 ${t.muted}`} />}
            {last && <span className={`shrink-0 text-[10px] ${unread && !r.muted ? t.accent : t.faint}`}>{chatListTime(last.at)}</span>}
          </span>
          <span className="flex items-center gap-1.5 mt-0.5">
            <span className={`flex-1 truncate text-xs ${typingNow ? `${t.accent} font-medium` : t.muted}`}>
              {rc && (rc.s === "sent" ? <Check className="inline w-3.5 h-3.5 mr-0.5 -mt-0.5" aria-label="Enviado" /> : <CheckCheck className={`inline w-3.5 h-3.5 mr-0.5 -mt-0.5 ${rc.s === "read" ? "text-[#53BDEB]" : ""}`} aria-label={rc.s === "read" ? "Leído" : "Entregado"} />)}
              {typingNow ||
                (draft ? (
                  <>
                    <span className="text-[#A45D41] font-medium">Borrador: </span>
                    {draft.replace(/\s+/g, " ")}
                  </>
                ) : last
                  ? last.kind === "system" || (r.direct && last.userId !== user.id && r.access !== "hidden")
                    ? last.text
                    : `${nameOf(last.userId)}: ${last.text}`
                  : r.topic || "Sin mensajes todavía")}
            </span>
            {r.muted && <BellOff className={`w-3 h-3 shrink-0 ${t.faint}`} />}
            {r.pinned && <Pin className={`w-3 h-3 shrink-0 rotate-45 ${t.faint}`} aria-label="Fijado" />}
            {marked && <span className="shrink-0 w-5 h-5 rounded-full bg-[#A45D41]" aria-label="Marcado como no leído" />}
            {mentioned && (
              <span className="shrink-0 w-5 h-5 rounded-full text-[11px] font-bold flex items-center justify-center bg-[#A45D41] text-white" title="Te mencionaron" aria-label="Te mencionaron">
                @
              </span>
            )}
            {unread > 0 && (
              <span className={`shrink-0 min-w-5 h-5 px-1.5 rounded-full text-[10px] font-bold flex items-center justify-center ${r.muted || r.access === "hidden" ? (isLight ? "bg-[#1A2219]/15 text-[#1A2219]/70" : "bg-[#F5F2ED]/15 text-[#F5F2ED]/70") : "bg-[#A45D41] text-white"}`}>
                {unread > 99 ? "99+" : unread}
              </span>
            )}
            <span className="w-0 group-hover:w-5 pointer-coarse:hidden shrink-0 transition-[width]" />
          </span>
        </span>
      </button>
      <button
        type="button"
        onClick={() => setMenu(r)}
        className={`absolute right-1.5 bottom-2 w-6 h-6 rounded-md flex items-center justify-center cursor-pointer opacity-0 group-hover:opacity-100 focus-visible:opacity-100 pointer-coarse:hidden ${t.hover} ${t.muted}`}
        aria-label={`Opciones de ${titleOf(r)}`}
      >
        <ChevronDown className="w-4 h-4" />
      </button>
      </div>
    );
  };

  const groupBlock = (g: { top: ChatRoom; branches: ChatRoom[] }) => (
    <div key={g.top.id}>
      {row(g.top, false)}
      {g.branches.map((b) => row(b, true))}
    </div>
  );

  const frame = `flex rounded-2xl border overflow-hidden h-[calc(100dvh-7.5rem)] lg:h-[calc(100dvh-10rem)] min-h-[420px] ${t.surface}`;

  // Primero las normas de uso: se leen y se aceptan antes de ver o escribir.
  if (data && data.me.terms.version < data.termsVersion) {
    return (
      <div className={frame}>
        <ChatTermsGate
          version={data.termsVersion}
          isLight={isLight}
          onAccepted={(terms) => {
            setData((d) => (d ? { ...d, me: { ...d.me, terms } } : d));
            void refresh();
          }}
        />
      </div>
    );
  }

  const live = data?.meetingsLive || 0;
  const tabs = (
    <div role="tablist" aria-label="Chats o reuniones" className={`grid grid-cols-2 gap-1 p-1 rounded-xl ${t.sub}`}>
      {(
        [
          ["chats", "Chats", MessagesSquare],
          ["meetings", "Reuniones", Video],
        ] as const
      ).map(([id, label, Icon]) => (
        <button
          key={id}
          type="button"
          role="tab"
          aria-selected={tab === id}
          onClick={() => {
            if (id === "chats") void refresh();
            setTab(id);
          }}
          className={`relative inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${tab === id ? (isLight ? "bg-white shadow-sm" : "bg-[#243023]") : `${t.muted} ${t.hover}`}`}
        >
          <Icon className="w-3.5 h-3.5" /> {label}
          {id === "chats" && tab !== "chats" && (data?.unreadTotal || 0) > 0 && (
            <span className="min-w-[18px] h-[18px] px-1 rounded-full bg-[#A45D41] text-white text-[10px] font-bold flex items-center justify-center">{data!.unreadTotal > 99 ? "99+" : data!.unreadTotal}</span>
          )}
          {id === "meetings" && live > 0 && (
            <span className="inline-flex items-center gap-1 px-1.5 h-[18px] rounded-full bg-[#8D996E] text-white text-[10px] font-bold" aria-label={`${live} en curso`}>
              <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse" aria-hidden /> {live}
            </span>
          )}
        </button>
      ))}
    </div>
  );

  // Pestaña Reuniones: llamadas, videollamadas y actas, a lo ancho del recuadro.
  if (tab === "meetings") {
    return (
      <div className={`${frame} flex-col`}>
        <div className={`px-4 pt-4 pb-3 border-b ${t.line} space-y-3`}>
          <div className="flex items-center gap-2">
            <MessagesSquare className={`w-5 h-5 ${t.accent}`} />
            <p className="flex-1 text-base font-semibold" role="heading" aria-level={1}>Chat</p>
          </div>
          <div className="md:max-w-sm">{tabs}</div>
        </div>
        <MeetingsSection user={user} isLight={isLight} />
      </div>
    );
  }

  return (
    <div className={frame}>
      {/* Conversaciones */}
      <aside className={`${activeId ? "hidden md:flex" : "flex"} flex-col w-full md:w-80 lg:w-[340px] shrink-0 border-r ${t.line}`}>
        <div className={`px-4 pt-4 pb-3 border-b ${t.line} space-y-3`}>
          <div className="flex items-center gap-2">
            <MessagesSquare className={`w-5 h-5 ${t.accent}`} />
            <p className="flex-1 text-base font-semibold" role="heading" aria-level={1}>Chat</p>
            <button
              type="button"
              onClick={() => setDialog({ kind: "chooser" })}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold cursor-pointer ${t.primary}`}
            >
              <Plus className="w-3.5 h-3.5" /> Nueva
            </button>
          </div>
          {tabs}
          <label className={`flex items-center gap-2 px-3 py-2 rounded-xl border ${t.input}`}>
            <Search className={`w-4 h-4 ${t.muted}`} />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar conversación" className="flex-1 bg-transparent outline-none text-sm" />
          </label>
        </div>
        <div className="flex-1 overflow-y-auto px-2 py-2 space-y-0.5">
          {!data && !error && (
            <p className={`flex items-center gap-2 px-3 py-6 text-xs ${t.muted}`}>
              <Loader2 className="w-4 h-4 animate-spin" /> Cargando…
            </p>
          )}
          {error && !data && <p className="px-3 py-6 text-xs text-red-400">{error}</p>}
          {data && !tree.length && !hiddenTree.length && (
            <p className={`px-3 py-6 text-xs ${t.muted}`}>{q ? "No hay conversaciones con ese nombre." : "Todavía no hay conversaciones. Abre la primera con «Nueva»."}</p>
          )}
          {tree.map(groupBlock)}
          {hiddenTree.length > 0 && (
            <div className={`mt-3 pt-3 border-t ${t.line}`}>
              <button type="button" onClick={() => setShowHidden((v) => !v)} className={`w-full flex items-center gap-2 px-2 py-1.5 text-[11px] font-semibold uppercase tracking-wide cursor-pointer ${t.muted}`}>
                <EyeOff className="w-3.5 h-3.5" />
                <span className="flex-1 text-left">Salas privadas · modo invisible ({hiddenTree.length})</span>
                <ChevronDown className={`w-3.5 h-3.5 transition-transform ${showHidden ? "rotate-180" : ""}`} />
              </button>
              {showHidden && (
                <>
                  <p className={`px-2 pb-2 text-[11px] ${t.faint}`}>Solo Dirección las ve. Al entrar no quedas como integrante ni se registra tu lectura.</p>
                  {hiddenTree.map(groupBlock)}
                </>
              )}
            </div>
          )}
        </div>
        {note && (
          <p role="alert" className="mx-3 mb-2 px-3 py-2 rounded-xl bg-red-500/12 text-xs text-red-400">
            {note}
          </p>
        )}
        {data && (
          <button
            type="button"
            onClick={() => setDialog({ kind: "terms" })}
            className={`flex items-center gap-1.5 px-4 py-2.5 border-t ${t.line} text-[11px] cursor-pointer ${t.faint} ${t.hover}`}
          >
            <ShieldCheck className="w-3.5 h-3.5" /> Normas de uso
          </button>
        )}
      </aside>

      {/* Conversación abierta */}
      <section className={`${activeId ? "flex" : "hidden md:flex"} flex-1 min-w-0 flex-col`}>
        {active && data ? (
          <ChatThread
            key={active.id}
            room={active}
            rooms={rooms}
            people={people}
            audience={audience}
            team={team}
            meId={user.id}
            oversight={data.me.oversight}
            isLight={isLight}
            onBack={() => setActiveId(null)}
            onOpenSettings={() => setDialog({ kind: "settings" })}
            onRead={() => void refresh()}
            shortcuts={shortcuts}
            onOpenModule={onOpenModule}
          />
        ) : activeId && !data ? (
          <p className={`m-auto flex items-center gap-2 text-xs ${t.muted}`}>
            <Loader2 className="w-4 h-4 animate-spin" /> Cargando…
          </p>
        ) : (
          <div className={`m-auto max-w-xs text-center px-6 ${t.muted}`}>
            <MessagesSquare className="w-10 h-10 mx-auto opacity-40" />
            <p className="mt-3 text-sm font-semibold">Elige una conversación</p>
            <p className="mt-1 text-xs">Las públicas las ve todo el equipo. Dentro de cada una puedes abrir ramas por tema o departamento, públicas o privadas.</p>
          </div>
        )}
      </section>

      {menu && (
        <ChatModal title={titleOf(menu)} isLight={isLight} onClose={() => setMenu(null)}>
          <div className="space-y-1">
            <MenuBtn icon={menu.pinned ? PinOff : Pin} label={menu.pinned ? "Desfijar chat" : "Fijar chat"} onClick={() => void roomAction(menu, "pin")} t={t} />
            {menu.access !== "hidden" &&
              (menu.unread > 0 || menu.markedUnread ? (
                <MenuBtn icon={MailOpen} label="Marcar como leído" onClick={() => void roomAction(menu, "read")} t={t} />
              ) : (
                <MenuBtn icon={MessageSquareDot} label="Marcar como no leído" onClick={() => void roomAction(menu, "unread")} t={t} />
              ))}
            {menu.access !== "hidden" && (
              <MenuBtn icon={menu.muted ? Bell : BellOff} label={menu.muted ? "Activar avisos" : "Silenciar avisos"} onClick={() => void roomAction(menu, "mute")} t={t} />
            )}
          </div>
        </ChatModal>
      )}
      {dialog?.kind === "chooser" && data && (
        <NewChatDialog
          people={people.filter((p) => p.id !== user.id)}
          isLight={isLight}
          onClose={() => setDialog(null)}
          onNewGroup={() => setDialog({ kind: "new", parent: null })}
          onPick={async (userId) => {
            const r = await chatApi.direct(userId);
            setDialog(null);
            await refresh();
            setActiveId(r.id);
          }}
        />
      )}
      {dialog?.kind === "new" && data && (
        <NewRoomDialog
          parent={dialog.parent}
          people={people}
          meId={user.id}
          isLight={isLight}
          onClose={() => setDialog(null)}
          onCreated={async (id) => {
            setDialog(null);
            await refresh();
            setActiveId(id);
          }}
        />
      )}
      {dialog?.kind === "terms" && data && <ChatTermsDialog terms={data.me.terms} isLight={isLight} onClose={() => setDialog(null)} />}
      {dialog?.kind === "settings" && active && data && (
        <RoomSettingsDialog
          room={active}
          title={titleOf(active)}
          people={people}
          meId={user.id}
          isLight={isLight}
          onClose={() => setDialog(null)}
          onChanged={() => void refresh()}
          onNewBranch={() => setDialog({ kind: "new", parent: active })}
          onLeft={() => {
            setDialog(null);
            setActiveId(null);
          }}
        />
      )}
    </div>
  );
}

function MenuBtn({ icon: Icon, label, onClick, t }: { icon: typeof Pin; label: string; onClick: () => void; t: ReturnType<typeof chatTheme> }) {
  return (
    <button type="button" onClick={onClick} className={`w-full flex items-center gap-3 px-3 py-3 rounded-xl text-sm text-left cursor-pointer ${t.hover}`}>
      <Icon className={`w-4 h-4 ${t.muted}`} />
      {label}
    </button>
  );
}
