"use client";

import { useEffect, useMemo, useState } from "react";
import { Bell, BellOff, Check, CheckCheck, Clock, Forward, GitBranch, Globe2, Headphones, FileText, Loader2, Lock, LogOut, Search, Trash2, UserPlus, Users, X } from "lucide-react";
import { UserAvatar, squareJpeg } from "../ProfileModal";
import { chatApi, chatRoomTitle, chatWhen, stripChatFormat, type ChatInfoPerson, type ChatMessage, type ChatPerson, type ChatReaction, type ChatRoom } from "@/lib/chat";
import { chatTheme } from "./theme";
import { ReactionGlyph, reactionLabel } from "./reactions";
import { RoomAvatar, RoomIconEditor, roomIconIsPhoto } from "./RoomAvatar";

/** La foto del icono, recortada cuadrada y reducida, lista para subir. */
async function roomIconForm(file: File): Promise<FormData> {
  if (!file.type.startsWith("image/") && !/\.(heic|heif)$/i.test(file.name)) throw new Error("Elige una imagen (JPG, PNG o WebP).");
  const form = new FormData();
  form.append("icon", await squareJpeg(file, 320), "icono.jpg");
  return form;
}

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
                <UserAvatar name={p.name} url={p.avatarUrl} userId={p.id} className="w-8 h-8 text-xs" />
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
  // Icono: un emoji, o una foto que se sube apenas se crea la conversación.
  const [emoji, setEmoji] = useState("");
  const [photo, setPhoto] = useState<{ file: File; url: string } | null>(null);
  useEffect(() => () => { if (photo) URL.revokeObjectURL(photo.url); }, [photo]);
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
      const res = await chatApi.createRoom({ title: title.trim(), topic: topic.trim(), icon: photo ? undefined : emoji || undefined, visibility, members: [...selected], parentId: parent?.id || null });
      // Si la foto falla, la conversación ya existe: se abre igual y el icono se pone luego en sus detalles.
      if (photo) await chatApi.setRoomIcon(res.id, await roomIconForm(photo.file)).catch(() => {});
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
        <div>
          <span className={`block mb-1.5 text-xs font-semibold ${t.muted}`}>Icono (opcional)</span>
          <RoomIconEditor
            icon={photo?.url || emoji || null}
            fallback={parent ? <GitBranch className="w-6 h-6" /> : visibility === "private" ? <Lock className="w-6 h-6" /> : <Globe2 className="w-6 h-6" />}
            isLight={isLight}
            onEmoji={(e) => {
              setPhoto(null);
              setEmoji(e);
            }}
            onPhoto={(file) => {
              setEmoji("");
              setPhoto({ file, url: URL.createObjectURL(file) });
            }}
            onRemove={() => {
              setPhoto(null);
              setEmoji("");
            }}
          />
        </div>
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
  title: shownTitle,
  people,
  meId,
  isLight,
  onClose,
  onChanged,
  onNewBranch,
  onLeft,
}: {
  room: ChatRoom;
  /** Nombre visible (en un chat directo, la otra persona). */
  title?: string;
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
  const peer = room.direct ? byId.get((room.members || []).find((id) => id !== meId) || "") : undefined;
  const roomFallback = peer ? (
    <UserAvatar name={peer.name} url={peer.avatarUrl} userId={peer.id} className="w-16 h-16 text-xl" />
  ) : room.parentId ? (
    <GitBranch className="w-6 h-6" />
  ) : room.visibility === "private" ? (
    <Lock className="w-6 h-6" />
  ) : (
    <Globe2 className="w-6 h-6" />
  );

  const runIcon = async (job: () => Promise<unknown>) => {
    setBusy(true);
    setError(null);
    try {
      await job();
      onChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo cambiar el icono.");
    } finally {
      setBusy(false);
    }
  };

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
          {room.canIcon && !hidden ? (
              <RoomIconEditor
                icon={room.icon}
                fallback={roomFallback}
                isLight={isLight}
                busy={busy}
                round={room.direct}
                onEmoji={(e) => void run({ icon: e })}
                onPhoto={(file) => void runIcon(async () => chatApi.setRoomIcon(room.id, await roomIconForm(file)))}
                onRemove={() => void (roomIconIsPhoto(room.icon) ? runIcon(() => chatApi.removeRoomIcon(room.id)) : run({ icon: "" }))}
              />
            ) : (
              room.icon && <RoomAvatar icon={room.icon} fallback={roomFallback} className={`w-16 h-16 ${room.direct ? "rounded-full" : "rounded-2xl"} ${t.sub} ${t.accent}`} emojiClass="text-4xl" label={room.title} />
            )}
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
              <p className="text-base font-semibold">{shownTitle || room.title}</p>
              {room.topic && <p className={`text-sm ${t.muted}`}>{room.topic}</p>}
            </>
          )}
          <p className={`flex items-center gap-1.5 text-xs ${t.muted}`}>
            {room.visibility === "private" ? <Lock className="w-3.5 h-3.5" /> : <Globe2 className="w-3.5 h-3.5" />}
            {room.direct
              ? "Chat directo: solo lo ven ustedes dos."
              : room.visibility === "private"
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

        {!room.parentId && !hidden && !room.direct && (
          <button type="button" onClick={onNewBranch} className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl border text-sm cursor-pointer ${t.line} ${t.hover}`}>
            <GitBranch className="w-4 h-4" />
            <span className="flex-1 text-left">Abrir una rama (un tema o un departamento)</span>
          </button>
        )}

        {room.visibility === "private" && (
          <div>
            <div className="flex items-center gap-2 mb-2">
              <p className={`flex-1 text-xs font-semibold ${t.muted}`}>Integrantes · {members.length}</p>
              {!hidden && !adding && !room.direct && (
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
                    <UserAvatar name={p.name} url={p.avatarUrl} userId={p.id} className="w-8 h-8 text-xs" />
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
          {room.visibility === "private" && room.access === "member" && !room.direct && (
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
                      <UserAvatar name={p?.name || "?"} url={p?.avatarUrl} userId={p?.id} className="w-7 h-7 text-[11px]" />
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

/** «Nueva»: escribirle a una persona (chat directo) o abrir una conversación de grupo. */
export function NewChatDialog({
  people,
  isLight,
  onClose,
  onPick,
  onNewGroup,
}: {
  people: ChatPerson[];
  isLight: boolean;
  onClose: () => void;
  onPick: (userId: string) => Promise<void>;
  onNewGroup: () => void;
}) {
  const t = chatTheme(isLight);
  const [q, setQ] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const shown = people.filter((p) => !q.trim() || `${p.name} ${p.jobTitle}`.toLowerCase().includes(q.trim().toLowerCase()));
  const pick = async (id: string) => {
    setBusy(id);
    setError(null);
    try {
      await onPick(id);
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo abrir el chat.");
      setBusy(null);
    }
  };
  return (
    <ChatModal title="Nuevo chat" isLight={isLight} onClose={onClose}>
      <button type="button" onClick={onNewGroup} className={`w-full flex items-center gap-3 px-2 py-2.5 rounded-xl text-left cursor-pointer ${t.hover}`}>
        <span className="w-9 h-9 rounded-full flex items-center justify-center bg-[#A45D41] text-white">
          <Users className="w-4 h-4" />
        </span>
        <span className="flex-1 min-w-0">
          <span className="block text-sm font-semibold">Nueva conversación o grupo</span>
          <span className={`block text-[11px] ${t.muted}`}>Pública para todo el equipo o privada con quienes elijas</span>
        </span>
      </button>
      <p className={`mt-4 mb-2 text-[11px] font-semibold uppercase tracking-wide ${t.muted}`}>Escríbele a una persona</p>
      <label className={`flex items-center gap-2 px-3 py-2 rounded-xl border ${t.input}`}>
        <Search className={`w-4 h-4 ${t.muted}`} />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar persona" className="flex-1 bg-transparent outline-none text-sm" />
      </label>
      {error && <p className="mt-2 text-xs text-red-400">{error}</p>}
      <ul className="mt-2 space-y-0.5">
        {shown.map((p) => (
          <li key={p.id}>
            <button
              type="button"
              disabled={Boolean(busy)}
              onClick={() => void pick(p.id)}
              className={`w-full flex items-center gap-3 px-2 py-1.5 rounded-xl text-left cursor-pointer disabled:opacity-60 ${t.hover}`}
            >
              <UserAvatar name={p.name} url={p.avatarUrl} userId={p.id} className="w-9 h-9 text-xs" />
              <span className="flex-1 min-w-0">
                <span className="block text-sm truncate">{p.name}</span>
                {p.jobTitle && <span className={`block text-[11px] truncate ${t.muted}`}>{p.jobTitle}</span>}
              </span>
              {busy === p.id && <Loader2 className="w-4 h-4 animate-spin" />}
            </button>
          </li>
        ))}
        {!shown.length && <li className={`px-2 py-4 text-xs ${t.muted}`}>No encontré a nadie con ese nombre.</li>}
      </ul>
    </ChatModal>
  );
}

/** Reenviar un mensaje a hasta 5 conversaciones. */
export function ForwardDialog({
  message,
  rooms,
  people,
  meId,
  isLight,
  onClose,
  onDone,
}: {
  message: ChatMessage;
  rooms: ChatRoom[];
  people: ChatPerson[];
  meId: string;
  isLight: boolean;
  onClose: () => void;
  onDone: (count: number) => void;
}) {
  const t = chatTheme(isLight);
  const byId = useMemo(() => new Map(people.map((p) => [p.id, p])), [people]);
  const [q, setQ] = useState("");
  const [picked, setPicked] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const titleOf = (r: ChatRoom) => (r.parentTitle && !r.direct ? `${r.parentTitle} › ` : "") + chatRoomTitle(r, meId, (id) => byId.get(id)?.name);
  const list = rooms
    .filter((r) => r.access !== "hidden")
    .filter((r) => !q.trim() || titleOf(r).toLowerCase().includes(q.trim().toLowerCase()))
    .sort((a, b) => Date.parse(b.last?.at || b.updatedAt) - Date.parse(a.last?.at || a.updatedAt));
  const toggle = (id: string) => setPicked((cur) => (cur.includes(id) ? cur.filter((x) => x !== id) : cur.length >= 5 ? cur : [...cur, id]));
  const send = async () => {
    setBusy(true);
    setError(null);
    try {
      const r = await chatApi.forward(message.id, picked);
      onDone(r.rooms.length);
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo reenviar.");
      setBusy(false);
    }
  };
  const what = message.kind === "voice" ? "Nota de voz" : message.kind === "image" ? stripChatFormat(message.text) || "Foto" : message.kind === "file" ? message.file?.name || "Documento" : stripChatFormat(message.text);
  return (
    <ChatModal
      title="Reenviar a…"
      isLight={isLight}
      onClose={onClose}
      footer={
        <div className="flex items-center gap-2">
          <p className={`flex-1 text-xs ${t.muted}`}>{picked.length ? `${picked.length} de 5 elegidas` : "Elige hasta 5"}</p>
          <button type="button" disabled={!picked.length || busy} onClick={() => void send()} className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold cursor-pointer disabled:opacity-50 ${t.primary}`}>
            {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Forward className="w-4 h-4" />} Reenviar
          </button>
        </div>
      }
    >
      <p className={`mb-3 px-3 py-2 rounded-xl text-xs line-clamp-2 ${t.sub} ${t.muted}`}>{what}</p>
      <label className={`flex items-center gap-2 px-3 py-2 rounded-xl border ${t.input}`}>
        <Search className={`w-4 h-4 ${t.muted}`} />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar conversación" className="flex-1 bg-transparent outline-none text-sm" />
      </label>
      {error && <p className="mt-2 text-xs text-red-400">{error}</p>}
      <ul className="mt-2 space-y-0.5">
        {list.map((r) => {
          const on = picked.includes(r.id);
          const peer = r.direct ? byId.get((r.members || []).find((id) => id !== meId) || "") : undefined;
          return (
            <li key={r.id}>
              <button type="button" onClick={() => toggle(r.id)} aria-pressed={on} className={`w-full flex items-center gap-3 px-2 py-1.5 rounded-xl text-left cursor-pointer ${on ? t.active : t.hover}`}>
                {peer && !r.icon ? (
                  <UserAvatar name={peer.name} url={peer.avatarUrl} userId={peer.id} className="w-8 h-8 text-xs" />
                ) : (
                  <RoomAvatar
                    icon={r.icon}
                    fallback={r.parentId ? <GitBranch className="w-3.5 h-3.5" /> : r.visibility === "private" ? <Lock className="w-3.5 h-3.5" /> : <Globe2 className="w-3.5 h-3.5" />}
                    className={`w-8 h-8 ${r.direct ? "rounded-full" : "rounded-xl"} ${t.sub} ${t.accent}`}
                    emojiClass="text-base"
                  />
                )}
                <span className="flex-1 min-w-0 text-sm truncate">{titleOf(r)}</span>
                <span className={`w-5 h-5 rounded-md border flex items-center justify-center ${on ? "bg-[#8D996E] border-[#8D996E] text-white" : t.line}`}>{on && <Check className="w-3.5 h-3.5" />}</span>
              </button>
            </li>
          );
        })}
      </ul>
    </ChatModal>
  );
}

/** Quién reaccionó y con qué; la reacción propia se quita desde aquí. */
export function ReactionsDialog({
  reactions,
  people,
  meId,
  isLight,
  onClose,
  onRemoveMine,
}: {
  reactions: ChatReaction[];
  people: ChatPerson[];
  meId: string;
  isLight: boolean;
  onClose: () => void;
  onRemoveMine: () => void;
}) {
  const t = chatTheme(isLight);
  const byId = new Map(people.map((p) => [p.id, p]));
  const rows = reactions.flatMap((r) => r.users.map((u) => ({ user: u, emoji: r.emoji })));
  return (
    <ChatModal title={`Reacciones · ${rows.length}`} isLight={isLight} onClose={onClose}>
      <ul className="space-y-0.5">
        {rows.map(({ user, emoji }) => {
          const p = byId.get(user);
          const mine = user === meId;
          return (
            <li key={user}>
              <button
                type="button"
                disabled={!mine}
                onClick={onRemoveMine}
                className={`w-full flex items-center gap-3 px-2 py-1.5 rounded-xl text-left ${mine ? `cursor-pointer ${t.hover}` : "cursor-default"}`}
              >
                <UserAvatar name={p?.name || "?"} url={p?.avatarUrl} userId={p?.id} className="w-8 h-8 text-xs" />
                <span className="flex-1 min-w-0">
                  <span className="block text-sm truncate">{mine ? "Tú" : p?.name || "Alguien"}</span>
                  {mine && <span className={`block text-[11px] ${t.muted}`}>Toca para quitarla</span>}
                </span>
                <span className="text-xl" title={reactionLabel(emoji)}>
                  <ReactionGlyph emoji={emoji} />
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </ChatModal>
  );
}
