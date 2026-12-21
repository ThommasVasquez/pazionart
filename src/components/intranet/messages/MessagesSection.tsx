"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { BellOff, ChevronDown, EyeOff, GitBranch, Globe2, Loader2, Lock, MessagesSquare, Plus, Search, ShieldCheck } from "lucide-react";
import type { PazionartUser } from "@/lib/intranet";
import { chatApi, chatListTime, chatPeerId, chatRoomTitle, type ChatRoom, type ChatRoomsResponse } from "@/lib/chat";
import { UserAvatar } from "../ProfileModal";
import ChatThread from "./ChatThread";
import { NewChatDialog, NewRoomDialog, RoomSettingsDialog } from "./ChatDialogs";
import { ChatTermsDialog, ChatTermsGate } from "./ChatTerms";
import { chatTheme } from "./theme";

const ROOM_KEY = "pz_chat_room";

export default function MessagesSection({
  user,
  isLight,
  onUnread,
}: {
  user: PazionartUser;
  isLight: boolean;
  onUnread?: (n: number) => void;
}) {
  const t = chatTheme(isLight);
  const [data, setData] = useState<ChatRoomsResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [activeId, setActiveId] = useState<string | null>(() => {
    if (typeof window === "undefined") return null;
    const fromUrl = new URLSearchParams(window.location.search).get("room");
    return fromUrl || window.sessionStorage.getItem(ROOM_KEY);
  });
  const [q, setQ] = useState("");
  const [dialog, setDialog] = useState<{ kind: "new"; parent: ChatRoom | null } | { kind: "chooser" } | { kind: "settings" } | { kind: "terms" } | null>(null);
  const [showHidden, setShowHidden] = useState(false);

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
      void refresh().then(() => room && setActiveId(room));
    };
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("pz-chat-open", onOpen);
    window.addEventListener("pz-chat-refresh", tick);
    return () => {
      window.clearInterval(timer);
      timer = undefined;
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("pz-chat-open", onOpen);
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
    const n = data.rooms.reduce((s, r) => s + (r.access !== "hidden" && r.id !== activeId ? (r.muted ? r.mentions || 0 : r.unread) : 0), 0);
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
      .sort((a, b) => b.latest - a.latest);
    return {
      tree: groups.filter((g) => g.top.access !== "hidden"),
      hiddenTree: groups.filter((g) => g.top.access === "hidden"),
    };
  }, [rooms, q, titleOf, activeId, user.id]);

  const open = (id: string) => setActiveId(id);

  const row = (r: ChatRoom, branch: boolean) => {
    const isActive = r.id === activeId;
    const unread = isActive ? 0 : r.unread;
    const mentioned = !isActive && (r.mentions || 0) > 0;
    const Icon = r.access === "hidden" ? EyeOff : branch || r.parentId ? GitBranch : r.visibility === "private" ? Lock : Globe2;
    const peer = r.direct && r.access !== "hidden" ? personById.get(chatPeerId(r, user.id) || "") : undefined;
    const last = r.last;
    return (
      <button
        key={r.id}
        type="button"
        onClick={() => open(r.id)}
        aria-current={isActive ? "true" : undefined}
        className={`w-full flex items-center gap-3 text-left rounded-xl cursor-pointer ${branch ? "pl-7 pr-2 py-2" : "px-2 py-2.5"} ${isActive ? t.active : t.hover}`}
      >
        {peer ? (
          <UserAvatar name={peer.name} url={peer.avatarUrl} className="w-10 h-10 text-sm shrink-0" />
        ) : (
          <span className={`shrink-0 rounded-xl flex items-center justify-center ${branch ? "w-7 h-7" : "w-10 h-10"} ${t.sub} ${r.access === "hidden" ? t.muted : t.accent}`}>
            <Icon className={branch ? "w-3.5 h-3.5" : "w-4 h-4"} />
          </span>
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
            <span className={`flex-1 truncate text-xs ${t.muted}`}>
              {last
                ? last.kind === "system" || (r.direct && last.userId !== user.id && r.access !== "hidden")
                  ? last.text
                  : `${nameOf(last.userId)}: ${last.text}`
                : r.topic || "Sin mensajes todavía"}
            </span>
            {r.muted && <BellOff className={`w-3 h-3 shrink-0 ${t.faint}`} />}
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
          </span>
        </span>
      </button>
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

  return (
    <div className={frame}>
      {/* Conversaciones */}
      <aside className={`${activeId ? "hidden md:flex" : "flex"} flex-col w-full md:w-80 lg:w-[340px] shrink-0 border-r ${t.line}`}>
        <div className={`px-4 pt-4 pb-3 border-b ${t.line} space-y-3`}>
          <div className="flex items-center gap-2">
            <MessagesSquare className={`w-5 h-5 ${t.accent}`} />
            <p className="flex-1 text-base font-semibold" role="heading" aria-level={1}>Mensajes</p>
            <button
              type="button"
              onClick={() => setDialog({ kind: "chooser" })}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold cursor-pointer ${t.primary}`}
            >
              <Plus className="w-3.5 h-3.5" /> Nueva
            </button>
          </div>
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
            meId={user.id}
            oversight={data.me.oversight}
            isLight={isLight}
            onBack={() => setActiveId(null)}
            onOpenSettings={() => setDialog({ kind: "settings" })}
            onRead={() => void refresh()}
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
