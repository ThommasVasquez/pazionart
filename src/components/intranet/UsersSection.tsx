"use client";

import { useEffect, useState } from "react";
import {
  Check,
  KeyRound,
  Loader2,
  Pencil,
  Power,
  Trash2,
  UserPlus,
  X,
} from "lucide-react";
import {
  ROLE_LABELS,
  formatDateTimeBogota,
  intranetFetch,
  type PazionartUser,
} from "@/lib/intranet";
import { offShiftLabel, usePersonBadge, UserAvatar } from "./ProfileModal";
import { awayDateLabel } from "@/lib/roleEmoji";
import GuestAccessPanel from "./GuestAccessPanel";

/** Estado laboral de cada integrante: en turno, 24/7, fuera de horario, vacaciones o sin turnos. */
function WorkStateChip({ userId }: { userId: string }) {
  const b = usePersonBadge(userId);
  if (!b) return null;
  const [text, cls] = b.awayUntil
    ? [`🚫 Vacaciones hasta el ${awayDateLabel(b.awayUntil)}`, "bg-red-500/15 text-red-400"]
    : b.manualOff
    ? ["🚫 Fuera de horario", "bg-rose-500/15 text-rose-400"]
    : b.status === "off"
    ? [`🌙 ${offShiftLabel(b.nextStart).replace("Fuera de horario laboral", "Fuera de turno")}`, "bg-rose-500/15 text-rose-400"]
    : b.status === "on"
    ? [b.mode === "siempre" ? "● De turno 24/7" : "● En turno", "bg-teal-500/15 text-teal-400"]
    : ["Sin turnos publicados", "bg-[#8D996E]/10 text-[#8D996E]/80"];
  return <span className={`text-[11px] px-2 py-0.5 rounded-full font-medium ${cls}`}>{text}</span>;
}

interface UsersSectionProps {
  currentUser: PazionartUser;
  isLight: boolean;
  onTeamChanged?: () => void;
  onOpenPermissions?: () => void;
}

export default function UsersSection({
  currentUser,
  isLight,
  onTeamChanged,
  onOpenPermissions,
}: UsersSectionProps) {
  const [users, setUsers] = useState<PazionartUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  // Crear usuario
  const [showCreate, setShowCreate] = useState(false);
  const [newName, setNewName] = useState("");
  const [newEmail, setNewEmail] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [newRole, setNewRole] = useState<"user" | "admin">("user");
  const [creating, setCreating] = useState(false);

  // Editar inline
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState("");
  const [editEmail, setEditEmail] = useState("");
  const [editRole, setEditRole] = useState("user");

  // Cambiar contraseña inline
  const [resetId, setResetId] = useState<string | null>(null);
  const [resetPw, setResetPw] = useState("");

  // Confirmar borrado
  const [deleteId, setDeleteId] = useState<string | null>(null);

  const surface = isLight
    ? "bg-white border-[#1A2219]/10 text-[#1A2219]"
    : "bg-[#1B251A] border-[#8D996E]/15 text-[#F5F2ED]";
  const subSurface = isLight
    ? "bg-[#F7F5EE] border-[#1A2219]/8"
    : "bg-[#151D14]/80 border-[#8D996E]/12";
  const muted = isLight ? "text-[#5A6258]" : "text-[#B8B3A8]";
  const inputCls = isLight
    ? "bg-white border-[#1A2219]/15 text-[#1A2219]"
    : "bg-[#151D14] border-[#8D996E]/25 text-[#F5F2ED]";

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await intranetFetch<{ ok: boolean; users: PazionartUser[] }>(
          "/api/admin/users"
        );
        if (active) setUsers(res.users || []);
      } catch (err) {
        if (active) {
          setError(
            err instanceof Error ? err.message : "No se pudieron cargar los usuarios."
          );
        }
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreating(true);
    setError(null);
    setSuccess(null);
    try {
      const res = await intranetFetch<{ ok: boolean; users: PazionartUser[] }>(
        "/api/admin/users",
        {
          method: "POST",
          body: JSON.stringify({
            name: newName,
            email: newEmail,
            password: newPassword,
            role: newRole,
          }),
        }
      );
      setUsers(res.users || []);
      setNewName("");
      setNewEmail("");
      setNewPassword("");
      setNewRole("user");
      setShowCreate(false);
      setSuccess("Usuario creado con sus 5 plataformas en estado Sin Asignar.");
      onTeamChanged?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo crear el usuario.");
    } finally {
      setCreating(false);
    }
  };

  const handleToggleDisabled = async (u: PazionartUser) => {
    setBusyId(u.id);
    setError(null);
    setSuccess(null);
    try {
      const res = await intranetFetch<{ ok: boolean; users: PazionartUser[] }>(
        `/api/admin/users/${encodeURIComponent(u.id)}`,
        {
          method: "PATCH",
          body: JSON.stringify({ disabled: !u.disabled }),
        }
      );
      setUsers(res.users || []);
      setSuccess(
        `${u.name} fue ${u.disabled ? "activado" : "desactivado"} correctamente.`
      );
      onTeamChanged?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo actualizar.");
    } finally {
      setBusyId(null);
    }
  };

  const handleSaveEdit = async (id: string) => {
    setBusyId(id);
    setError(null);
    setSuccess(null);
    try {
      const res = await intranetFetch<{ ok: boolean; users: PazionartUser[] }>(
        `/api/admin/users/${encodeURIComponent(id)}`,
        {
          method: "PATCH",
          body: JSON.stringify({
            name: editName,
            email: editEmail,
            role: editRole,
          }),
        }
      );
      setUsers(res.users || []);
      setEditingId(null);
      setSuccess("Datos del usuario actualizados.");
      onTeamChanged?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo guardar.");
    } finally {
      setBusyId(null);
    }
  };

  const handleResetPassword = async (id: string) => {
    setBusyId(id);
    setError(null);
    setSuccess(null);
    try {
      await intranetFetch(`/api/admin/users/${encodeURIComponent(id)}/password`, {
        method: "POST",
        body: JSON.stringify({ newPassword: resetPw }),
      });
      setResetId(null);
      setResetPw("");
      setSuccess("Contraseña actualizada correctamente.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo cambiar la contraseña.");
    } finally {
      setBusyId(null);
    }
  };

  const handleDeleteUser = async (id: string) => {
    setBusyId(id);
    setError(null);
    setSuccess(null);
    try {
      const res = await intranetFetch<{ ok: boolean; users: PazionartUser[] }>(
        `/api/admin/users/${encodeURIComponent(id)}`,
        { method: "DELETE" }
      );
      setUsers(res.users || []);
      setDeleteId(null);
      setSuccess("Usuario eliminado definitivamente.");
      onTeamChanged?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo eliminar.");
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl sm:text-4xl">Equipo y cuentas</h1>
          <p className={`text-sm mt-1 ${muted}`}>
            Administración exclusiva de Dirección General: crear integrantes, asignar roles, restablecer contraseñas y controlar accesos.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowCreate(!showCreate)}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#A45D41] hover:bg-[#bd7356] text-[#F5F2ED] text-xs font-semibold cursor-pointer self-start sm:self-auto"
        >
          <UserPlus className="w-4 h-4" />
          {showCreate ? "Cerrar formulario" : "Nuevo integrante"}
        </button>
      </div>

      {error && (
        <div className="p-3 rounded-xl bg-red-500/12 border border-red-500/25 text-xs text-red-400">
          {error}
        </div>
      )}
      {success && (
        <div className="p-3 rounded-xl bg-emerald-500/12 border border-emerald-500/25 text-xs text-emerald-500">
          {success}
        </div>
      )}

      {showCreate && (
        <form
          onSubmit={handleCreateUser}
          className={`rounded-2xl border p-5 space-y-4 ${surface}`}
        >
          <p className="text-sm font-semibold">Crear cuenta de equipo</p>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <input
              type="text"
              required
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="Nombre completo"
              className={`px-3.5 py-2.5 rounded-xl border text-xs ${inputCls}`}
            />
            <input
              type="email"
              required
              value={newEmail}
              onChange={(e) => setNewEmail(e.target.value)}
              placeholder="nombre@pazionart.com"
              className={`px-3.5 py-2.5 rounded-xl border text-xs ${inputCls}`}
            />
            <input
              type="text"
              required
              minLength={6}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="Contraseña inicial (mín. 6)"
              className={`px-3.5 py-2.5 rounded-xl border text-xs ${inputCls}`}
            />
            <select
              value={newRole}
              disabled={!currentUser.canManagePermissions}
              title={currentUser.canManagePermissions ? undefined : "Solo el dueño de la intranet asigna roles"}
              onChange={(e) => setNewRole(e.target.value as "user" | "admin")}
              className={`px-3.5 py-2.5 rounded-xl border text-xs disabled:opacity-50 ${inputCls}`}
            >
              <option value="user">Rol: Equipo Pazionart</option>
              <option value="admin">Rol: Administración Operativa</option>
            </select>
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowCreate(false)}
              className={`px-4 py-2 rounded-xl border text-xs cursor-pointer ${subSurface}`}
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={creating}
              className="px-4 py-2 rounded-xl bg-[#8D996E] text-[#151D14] text-xs font-semibold cursor-pointer disabled:opacity-50"
            >
              {creating ? "Creando..." : "Crear usuario"}
            </button>
          </div>
        </form>
      )}

      {currentUser.canManagePermissions && <GuestAccessPanel isLight={isLight} onOpenPermissions={onOpenPermissions} />}

      {loading ? (
        <div className="py-12 flex items-center justify-center gap-2 text-xs">
          <Loader2 className="w-4 h-4 animate-spin text-[#8D996E]" />
          <span className={muted}>Cargando usuarios...</span>
        </div>
      ) : (
        <div className="space-y-3">
          {users.map((u) => {
            const isSelf = u.id === currentUser.id;
            const isBusy = busyId === u.id;
            const isEditing = editingId === u.id;
            const isResetting = resetId === u.id;
            const isConfirmDelete = deleteId === u.id;
            const isFullAdmin = Boolean(currentUser.canManageUsers);
            const isTopTarget = u.role === "superadmin" || Boolean(u.isTop);
            // Sergio (dueño) también edita y cambia la clave de las cuentas de Dirección; nadie las desactiva ni borra.
            const isProtected = !isSelf && isTopTarget && !currentUser.canManagePermissions;

            return (
              <div
                key={u.id}
                className={`rounded-2xl border p-4 space-y-3 ${surface} ${
                  u.disabled ? "opacity-65" : ""
                }`}
              >
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <UserAvatar name={u.name} url={u.avatarUrl} userId={u.id} className="w-10 h-10 text-sm" />
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <p className="text-sm font-semibold">{u.name}</p>
                        <span
                          className={`text-[11px] px-2 py-0.5 rounded-full font-medium ${
                            u.disabled
                              ? "bg-red-500/15 text-red-400"
                              : "bg-emerald-500/15 text-emerald-500"
                          }`}
                        >
                          {u.disabled ? "Desactivado" : "Activo"}
                        </span>
                        <span className="text-[11px] px-2 py-0.5 rounded-full bg-[#8D996E]/15 text-[#8D996E]">
                          {ROLE_LABELS[u.role] || u.role}
                        </span>
                        {!u.disabled && <WorkStateChip userId={u.id} />}
                      </div>
                      <p className={`text-xs truncate ${muted}`}>
                        {u.email} · Último acceso:{" "}
                        {formatDateTimeBogota(u.lastAccessAt || u.lastLoginAt)}
                      </p>
                    </div>
                  </div>

                  {isProtected ? (
                    <span className={`text-[11px] shrink-0 ${muted}`}>
                      Cuenta de Dirección · solo la gestiona su titular
                    </span>
                  ) : (
                  <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => {
                        setResetId(null);
                        setDeleteId(null);
                        if (isEditing) {
                          setEditingId(null);
                        } else {
                          setEditingId(u.id);
                          setEditName(u.name);
                          setEditEmail(u.email);
                          setEditRole(u.role);
                        }
                      }}
                      className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border text-xs cursor-pointer ${subSurface}`}
                    >
                      <Pencil className="w-3.5 h-3.5" /> Editar
                    </button>

                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => {
                        setEditingId(null);
                        setDeleteId(null);
                        setResetPw("");
                        setResetId(isResetting ? null : u.id);
                      }}
                      className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border text-xs cursor-pointer ${subSurface}`}
                    >
                      <KeyRound className="w-3.5 h-3.5" /> Clave
                    </button>

                    {!isSelf && !isTopTarget && (
                      <>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleToggleDisabled(u)}
                          className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border text-xs cursor-pointer ${
                            u.disabled
                              ? "border-emerald-500/30 text-emerald-500 bg-emerald-500/10"
                              : "border-amber-500/30 text-amber-500 bg-amber-500/10"
                          }`}
                        >
                          <Power className="w-3.5 h-3.5" />
                          {u.disabled ? "Activar" : "Desactivar"}
                        </button>

                        {isFullAdmin && (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => {
                            setEditingId(null);
                            setResetId(null);
                            setDeleteId(isConfirmDelete ? null : u.id);
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-red-500/30 bg-red-500/10 text-red-400 text-xs cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" /> Borrar
                        </button>
                        )}
                      </>
                    )}
                  </div>
                  )}
                </div>

                {isEditing && (
                  <div className={`p-3 rounded-xl border grid grid-cols-1 sm:grid-cols-4 gap-2 ${subSurface}`}>
                    <input
                      type="text"
                      value={editName}
                      onChange={(e) => setEditName(e.target.value)}
                      className={`px-3 py-2 rounded-lg border text-xs ${inputCls}`}
                    />
                    <input
                      type="email"
                      value={editEmail}
                      onChange={(e) => setEditEmail(e.target.value)}
                      className={`px-3 py-2 rounded-lg border text-xs ${inputCls}`}
                    />
                    <select
                      disabled={isSelf || !currentUser.canManagePermissions}
                      title={currentUser.canManagePermissions ? undefined : "Solo el dueño de la intranet asigna roles"}
                      value={editRole}
                      onChange={(e) => setEditRole(e.target.value)}
                      className={`px-3 py-2 rounded-lg border text-xs disabled:opacity-50 ${inputCls}`}
                    >
                      {isSelf && u.role === "superadmin" && <option value="superadmin">Dirección General</option>}
                      <option value="admin">Administración Operativa</option>
                      <option value="user">Equipo Pazionart</option>
                    </select>
                    <div className="flex gap-1.5">
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleSaveEdit(u.id)}
                        className="flex-1 inline-flex items-center justify-center gap-1 py-2 rounded-lg bg-[#8D996E] text-[#151D14] text-xs font-semibold cursor-pointer"
                      >
                        <Check className="w-3.5 h-3.5" /> Guardar
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingId(null)}
                        className={`px-2.5 py-2 rounded-lg border text-xs cursor-pointer ${surface}`}
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                )}

                {isResetting && (
                  <div className={`p-3 rounded-xl border flex flex-col sm:flex-row gap-2 ${subSurface}`}>
                    <input
                      type="text"
                      value={resetPw}
                      onChange={(e) => setResetPw(e.target.value)}
                      placeholder="Nueva contraseña (mínimo 6 caracteres)"
                      className={`flex-1 px-3 py-2 rounded-lg border text-xs ${inputCls}`}
                    />
                    <div className="flex gap-1.5">
                      <button
                        type="button"
                        disabled={isBusy || resetPw.length < 6}
                        onClick={() => handleResetPassword(u.id)}
                        className="px-4 py-2 rounded-lg bg-[#8D996E] text-[#151D14] text-xs font-semibold cursor-pointer disabled:opacity-50"
                      >
                        Guardar clave
                      </button>
                      <button
                        type="button"
                        onClick={() => setResetId(null)}
                        className={`px-3 py-2 rounded-lg border text-xs cursor-pointer ${surface}`}
                      >
                        Cancelar
                      </button>
                    </div>
                  </div>
                )}

                {isConfirmDelete && (
                  <div className="p-3 rounded-xl border border-red-500/30 bg-red-500/10 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <p className="text-xs text-red-400">
                      ¿Eliminar definitivamente a <strong>{u.name}</strong>? Esta acción borra su cuenta y accesos de forma irreversible.
                    </p>
                    <div className="flex gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => setDeleteId(null)}
                        className={`px-3 py-1.5 rounded-lg border text-xs cursor-pointer ${surface}`}
                      >
                        Cancelar
                      </button>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleDeleteUser(u.id)}
                        className="px-3.5 py-1.5 rounded-lg bg-red-600 text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
                      >
                        Confirmar borrado
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
