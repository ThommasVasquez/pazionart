"use client";

import { useEffect, useMemo, useState } from "react";
import { Bell, BellOff, Check, CheckCheck, Clock, GitBranch, Globe2, Headphones, FileText, Loader2, Lock, LogOut, Search, Trash2, UserPlus, X } from "lucide-react";
import { UserAvatar } from "../ProfileModal";
import { chatApi, chatWhen, type ChatInfoPerson, type ChatMessage, type ChatPerson, type ChatRoom } from "@/lib/chat";
import { chatTheme } from "./theme";

export function ChatModal({
  title,
  isLight,
  onClose,
  children,
  footer,
  wide,
}: {
  title: string;
  isLight: boolean;
  onClose: () => void;
  children: React.ReactNode;
  footer?: React.ReactNode;
  wide?: boolean;
}) {
  const t = chatTheme(isLight);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  return (
    <div className="fixed inset-0 z-[110] flex items-end sm:items-center justify-center" role="dialog" aria-modal="true" aria-label={title}>
      <button type="button" aria-label="Cerrar" onClick={onClose} className={`absolute inset-0 ${t.overlay} cursor-default`} />
      <div className={`relative w-full ${wide ? "sm:max-w-lg" : "sm:max-w-md"} max-h-[88dvh] flex flex-col rounded-t-3xl sm:rounded-3xl border shadow-2xl ${t.sheet}`}>
        <div className={`flex items-center gap-2 px-5 py-4 border-b ${t.line}`}>
          <p className="flex-1 text-sm font-semibold" role="heading" aria-level={2}>{title}</p>
          <button type="button" onClick={onClose} className={`p-1.5 rounded-lg cursor-pointer ${t.hover}`} aria-label="Cerrar">
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto px-5 py-4">{children}</div>
        {footer && <div className={`px-5 py-3 border-t ${t.line} pb-[max(0.75rem,env(safe-area-inset-bottom))]`}>{footer}</div>}
      </div>
    </div>
  );
}

export function PeoplePicker({
  people,
  selected,
  onToggle,
  isLight,
}: {
  people: ChatPerson[];
  selected: Set<string>;
  onToggle: (id: string) => void;
  isLight: boolean;
}) {
  const t = chatTheme(isLight);
  const [q, setQ] = useState("");
  const shown = people.filter((p) => !q.trim() || `${p.name} ${p.jobTitle}`.toLowerCase().includes(q.trim().toLowerCase()));
  return (
    <div>
      <label className={`flex items-center gap-2 px-3 py-2 rounded-xl border ${t.input}`}>
        <Search className={`w-4 h-4 ${t.muted}`} />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar persona" className="flex-1 bg-transparent outline-none text-sm" />
      </label>
      <ul className="mt-2 space-y-0.5 max-h-60 overflow-y-auto">
        {shown.map((p) => {
          const on = selected.has(p.id);
          return (
            <li key={p.id}>
              <button
                type="button"
                onClick={() => onToggle(p.id)}
                aria-pressed={on}
                className={`w-full flex items-center gap-3 px-2 py-1.5 rounded-xl text-left cursor-pointer ${on ? t.active : t.hover}`}
              >
                <UserAvatar name={p.name} url={p.avatarUrl} className="w-8 h-8 text-xs" />
                <span className="flex-1 min-w-0">
                  <span className="block text-sm truncate">{p.name}</span>
                  {p.jobTitle && <span className={`block text-[11px] truncate ${t.muted}`}>{p.jobTitle}</span>}
                </span>
                <span className={`w-5 h-5 rounded-md border flex items-center justify-center ${on ? "bg-[#8D996E] border-[#8D996E] text-[#151D14]" : t.line}`}>
                  {on && <Check className="w-3.5 h-3.5" />}
                </span>
              </button>
            </li>
          );
        })}
        {!shown.length && <li className={`px-2 py-3 text-xs ${t.muted}`}>No hay nadie con ese nombre.</li>}
      </ul>
    </div>
  );
}

export function NewRoomDialog({
  parent,
  people,
  meId,
  isLight,
  onClose,
  onCreated,
}: {
  parent: ChatRoom | null;
  people: ChatPerson[];
  meId: string;
  isLight: boolean;
  onClose: () => void;
  onCreated: (id: string) => void;
}) {
  const t = chatTheme(isLight);
  const [title, setTitle] = useState("");
  const [topic, setTopic] = useState("");
  const [visibility, setVisibility] = useState<"public" | "private">(parent ? "private" : "public");
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // En una rama de una sala privada solo se puede elegir entre sus integrantes.
  const pool = useMemo(() => {
    const allowed = parent?.visibility === "private" ? new Set(parent.members || []) : null;
    return people.filter((p) => p.id !== meId && (!allowed || allowed.has(p.id)));
  }, [people, parent, meId]);

  const save = async () => {
    setError(null);
    if (!title.trim()) {
      setError("Ponle un nombre.");
      return;
    }
    if (visibility === "private" && !selected.size) {
      setError("Elige al menos una persona.");
      return;
    }
    setSaving(true);
    try {
      const res = await chatApi.createRoom({ title: title.trim(), topic: topic.trim(), visibility, members: [...selected], parentId: parent?.id || null });
      onCreated(res.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo crear.");
      setSaving(false);
    }
  };

  const option = (v: "public" | "private", Icon: typeof Globe2, name: string, help: string) => (
    <button
      type="button"
      onClick={() => setVisibility(v)}
      aria-pressed={visibility === v}
      className={`flex-1 text-left p-3 rounded-2xl border cursor-pointer ${visibility === v ? "border-[#8D996E] " + t.active : t.line + " " + t.hover}`}
    >
      <span className="flex items-center gap-2 text-sm font-semibold">
        <Icon className="w-4 h-4" /> {name}
      </span>
      <span className={`block mt-1 text-[11px] leading-snug ${t.muted}`}>{help}</span>
    </button>
  );

  return (
    <ChatModal
      title={parent ? `Nueva rama en «${parent.title}»` : "Nueva conversación"}
      isLight={isLight}
      onClose={onClose}
      wide
      footer={
        <div className="flex items-center gap-2">
          {error && <p className="flex-1 text-xs text-red-400">{error}</p>}
          <button type="button" onClick={onClose} className={`ml-auto px-4 py-2 rounded-xl text-sm cursor-pointer ${t.hover}`}>
            Cancelar
          </button>
          <button type="button" onClick={() => void save()} disabled={saving} className={`px-4 py-2 rounded-xl text-sm font-semibold cursor-pointer disabled:opacity-60 ${t.primary}`}>
            {saving ? "Creando…" : "Crear"}
          </button>
        </div>
      }
    >
      <div className="space-y-4">
        <label className="block">
          <span className={`text-xs font-semibold ${t.muted}`}>Nombre</span>
          <input
            autoFocus
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            maxLength={80}
            placeholder={parent ? "Ej.: Cocina, Barra, Compras" : "Ej.: Temporada de fin de año"}
            className={`mt-1 w-full px-3 py-2.5 rounded-xl border text-sm outline-none ${t.input}`}
          />
        </label>
        <label className="block">
          <span className={`text-xs font-semibold ${t.muted}`}>De qué se trata (opcional)</span>
          <input value={topic} onChange={(e) => setTopic(e.target.value)} maxLength={300} className={`mt-1 w-full px-3 py-2.5 rounded-xl border text-sm outline-none ${t.input}`} />
        </label>
        <div className="flex gap-2">
          {option(
            "public",
            Globe2,
            "Pública",
            parent ? (parent.visibility === "private" ? "La ven todos los de esta sala." : "La ve todo el equipo.") : "La ve todo el equipo y cualquiera puede escribir."
          )}
          {option("private", Lock, "Privada", "Solo la ven las personas que elijas.")}
        </div>
        {visibility === "private" && (
          <div>
            <p className={`text-xs font-semibold mb-2 ${t.muted}`}>
              Quiénes entran {selected.size > 0 && <span className={t.accent}>· {selected.size}</span>}
            </p>
            <PeoplePicker
              people={pool}
              selected={selected}
              isLight={isLight}
              onToggle={(id) =>
                setSelected((s) => {
                  const n = new Set(s);
                  if (n.has(id)) n.delete(id);
                  else n.add(id);
                  return n;
                })
              }
            />
          </div>
        )}
      </div>
    </ChatModal>
  );
}

export function RoomSettingsDialog({
  room,
  people,
  meId,
  isLight,
  onClose,
  onChanged,
  onNewBranch,
  onLeft,
}: {
  room: ChatRoom;
  people: ChatPerson[];
  meId: string;
  isLight: boolean;
  onClose: () => void;
  onChanged: () => void;
  onNewBranch: () => void;
  onLeft: () => void;
}) {
  const t = chatTheme(isLight);
  const byId = useMemo(() => new Map(people.map((p) => [p.id, p])), [people]);
  const [title, setTitle] = useState(room.title);
  const [topic, setTopic] = useState(room.topic);
  const [adding, setAdding] = useState(false);
  const [toAdd, setToAdd] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const hidden = room.access === "hidden";
  const members = (room.members || []).map((id) => byId.get(id)).filter((p): p is ChatPerson => Boolean(p));

  const run = async (body: Record<string, unknown>, after?: () => void) => {
    setBusy(true);
    setError(null);
    try {
      await chatApi.updateRoom(room.id, body);
      onChanged();
      after?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo guardar.");
    } finally {
      setBusy(false);
    }
  };

  const changedText = title.trim() !== room.title || topic.trim() !== room.topic;

  return (
    <ChatModal title="Detalles de la conversación" isLight={isLight} onClose={onClose} wide>
      <div className="space-y-5">
        <div className="space-y-3">
          {room.canManage ? (
            <>
              <input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={80} aria-label="Nombre" className={`w-full px-3 py-2.5 rounded-xl border text-sm font-semibold outline-none ${t.input}`} />
              <input value={topic} onChange={(e) => setTopic(e.target.value)} maxLength={300} placeholder="De qué se trata" aria-label="Descripción" className={`w-full px-3 py-2.5 rounded-xl border text-sm outline-none ${t.input}`} />
              {changedText && (
                <button type="button" disabled={busy} onClick={() => void run({ title: title.trim(), topic: topic.trim() })} className={`px-4 py-2 rounded-xl text-sm font-semibold cursor-pointer disabled:opacity-60 ${t.primary}`}>
                  Guardar cambios
                </button>
              )}
            </>
          ) : (
            <>
              <p className="text-base font-semibold">{room.title}</p>
              {room.topic && <p className={`text-sm ${t.muted}`}>{room.topic}</p>}
            </>
          )}
          <p className={`flex items-center gap-1.5 text-xs ${t.muted}`}>
            {room.visibility === "private" ? <Lock className="w-3.5 h-3.5" /> : <Globe2 className="w-3.5 h-3.5" />}
            {room.visibility === "private"
              ? "Privada: solo la ven sus integrantes."
              : room.parentId && room.parentTitle
              ? `Pública dentro de «${room.parentTitle}».`
              : "Pública: la ve todo el equipo."}
          </p>
        </div>

        {!hidden && (
          <button
            type="button"
            disabled={busy}
            onClick={() => void run({ muted: !room.muted })}
            className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl border text-sm cursor-pointer ${t.line} ${t.hover}`}
          >
            {room.muted ? <BellOff className="w-4 h-4" /> : <Bell className="w-4 h-4" />}
            <span className="flex-1 text-left">{room.muted ? "Avisos silenciados" : "Avisos al celular activos"}</span>
            <span className={`text-xs font-semibold ${t.accent}`}>{room.muted ? "Activar" : "Silenciar"}</span>
          </button>
        )}

        {!room.parentId && !hidden && (
          <button type="button" onClick={onNewBranch} className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl border text-sm cursor-pointer ${t.line} ${t.hover}`}>
            <GitBranch className="w-4 h-4" />
            <span className="flex-1 text-left">Abrir una rama (un tema o un departamento)</span>
          </button>
        )}

        {room.visibility === "private" && (
          <div>
            <div className="flex items-center gap-2 mb-2">
              <p className={`flex-1 text-xs font-semibold ${t.muted}`}>Integrantes · {members.length}</p>
              {!hidden && !adding && (
                <button type="button" onClick={() => setAdding(true)} className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-semibold cursor-pointer ${t.chip}`}>
                  <UserPlus className="w-3.5 h-3.5" /> Agregar
                </button>
              )}
            </div>
            {adding ? (
              <div className="space-y-2">
                <PeoplePicker
                  people={people.filter((p) => !(room.members || []).includes(p.id))}
                  selected={toAdd}
                  isLight={isLight}
                  onToggle={(id) =>
                    setToAdd((s) => {
                      const n = new Set(s);
                      if (n.has(id)) n.delete(id);
                      else n.add(id);
                      return n;
                    })
                  }
                />
                <div className="flex gap-2 justify-end">
                  <button type="button" onClick={() => setAdding(false)} className={`px-3 py-1.5 rounded-lg text-xs cursor-pointer ${t.hover}`}>
                    Cancelar
                  </button>
                  <button
                    type="button"
                    disabled={!toAdd.size || busy}
                    onClick={() => void run({ addMembers: [...toAdd] }, () => { setAdding(false); setToAdd(new Set()); })}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer disabled:opacity-50 ${t.primary}`}
                  >
                    Agregar {toAdd.size || ""}
                  </button>
                </div>
              </div>
            ) : (
              <ul className="space-y-0.5">
                {members.map((p) => (
                  <li key={p.id} className="flex items-center gap-3 px-1 py-1.5">
                    <UserAvatar name={p.name} url={p.avatarUrl} className="w-8 h-8 text-xs" />
                    <span className="flex-1 min-w-0 text-sm truncate">
                      {p.name}
                      {p.id === room.createdBy && <span className={`ml-1.5 text-[11px] ${t.muted}`}>· la creó</span>}
                      {p.id === meId && <span className={`ml-1.5 text-[11px] ${t.muted}`}>· tú</span>}
                    </span>
                    {room.canManage && !hidden && p.id !== meId && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => window.confirm(`¿Sacar a ${p.name} de esta sala?`) && void run({ removeMember: p.id })}
                        className={`p-1.5 rounded-lg cursor-pointer opacity-60 hover:opacity-100 hover:text-red-400`}
                        aria-label={`Sacar a ${p.name}`}
                      >
                        <X className="w-4 h-4" />
                      </button>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}

        {error && <p className="text-xs text-red-400">{error}</p>}

        <div className={`pt-3 border-t ${t.line} space-y-1`}>
          {room.visibility === "private" && room.access === "member" && (
            <button
              type="button"
              disabled={busy}
              onClick={() => window.confirm("¿Salir de esta sala? Dejarás de verla.") && void run({ removeMember: meId }, onLeft)}
              className="w-full flex items-center gap-3 px-3 py-2 rounded-xl text-sm text-red-400 hover:bg-red-500/10 cursor-pointer"
            >
              <LogOut className="w-4 h-4" /> Salir de la sala
            </button>
          )}
          {room.canManage && (
            <button
              type="button"
              disabled={busy}
              onClick={() =>
                window.confirm(room.parentId ? "¿Cerrar esta rama? Desaparece para todos." : "¿Cerrar esta conversación y sus ramas? Desaparecen para todos.") &&
                void run({ archived: true }, onLeft)
              }
              className="w-full flex items-center gap-3 px-3 py-2 rounded-xl text-sm text-red-400 hover:bg-red-500/10 cursor-pointer"
            >
              <Trash2 className="w-4 h-4" /> {room.parentId ? "Cerrar rama" : "Cerrar conversación"}
            </button>
          )}
        </div>
      </div>
    </ChatModal>
  );
}

export function MessageInfoDialog({
  message,
  people,
  isLight,
  onClose,
}: {
  message: ChatMessage;
  people: ChatPerson[];
  isLight: boolean;
  onClose: () => void;
}) {
  const t = chatTheme(isLight);
  const byId = useMemo(() => new Map(people.map((p) => [p.id, p])), [people]);
  const [rows, setRows] = useState<ChatInfoPerson[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    chatApi
      .info(message.id)
      .then((r) => setRows(r.people))
      .catch((err) => setError(err instanceof Error ? err.message : "No se pudo cargar."));
  }, [message.id]);
  const voice = message.kind === "voice";
  const done = (r: ChatInfoPerson) => (voice ? Boolean(r.heardAt) : Boolean(r.readAt));
  const groups: Array<{ key: string; label: string; Icon: typeof Check; list: ChatInfoPerson[]; when: (r: ChatInfoPerson) => string }> = rows
    ? [
        {
          key: "read",
          label: voice ? "Escuchada" : "Leído por",
          Icon: voice ? Headphones : CheckCheck,
          list: rows.filter(done),
          when: (r) => (voice ? `${r.heardVia === "text" ? "En texto · " : ""}${chatWhen(r.heardAt!)}` : chatWhen(r.readAt!)),
        },
        { key: "delivered", label: "Entregado a", Icon: Check, list: rows.filter((r) => !done(r) && r.deliveredAt), when: (r) => chatWhen(r.deliveredAt!) },
        { key: "pending", label: "Todavía no le llega", Icon: Clock, list: rows.filter((r) => !done(r) && !r.deliveredAt), when: () => "" },
      ]
    : [];
  return (
    <ChatModal title="Info del mensaje" isLight={isLight} onClose={onClose}>
      {!rows && !error && (
        <p className={`flex items-center gap-2 text-xs ${t.muted}`}>
          <Loader2 className="w-3.5 h-3.5 animate-spin" /> Cargando…
        </p>
      )}
      {error && <p className="text-xs text-red-400">{error}</p>}
      {rows && !rows.length && <p className={`text-xs ${t.muted}`}>Nadie más está en esta sala todavía.</p>}
      <div className="space-y-4">
        {groups
          .filter((g) => g.list.length)
          .map((g) => (
            <div key={g.key}>
              <p className={`flex items-center gap-1.5 text-xs font-semibold mb-1.5 ${g.key === "read" ? t.accent : t.muted}`}>
                <g.Icon className="w-3.5 h-3.5" /> {g.label} · {g.list.length}
              </p>
              <ul className="space-y-0.5">
                {g.list.map((r) => {
                  const p = byId.get(r.userId);
                  return (
                    <li key={r.userId} className="flex items-center gap-3 py-1">
                      <UserAvatar name={p?.name || "?"} url={p?.avatarUrl} className="w-7 h-7 text-[11px]" />
                      <span className="flex-1 min-w-0 text-sm truncate">{p?.name || "Alguien"}</span>
                      <span className={`text-[11px] ${t.muted}`}>{g.when(r)}</span>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        {voice && rows && rows.some((r) => !r.heardAt && r.readAt) && (
          <p className={`flex items-start gap-1.5 text-[11px] ${t.muted}`}>
            <FileText className="w-3.5 h-3.5 mt-0.5 shrink-0" /> Una nota de voz cuenta como leída cuando la escuchan o la pasan a texto.
          </p>
        )}
      </div>
    </ChatModal>
  );
}
