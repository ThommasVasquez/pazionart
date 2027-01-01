"use client";

import Bold from "./Bold";
import { useEffect, useState } from "react";
import {
  Check,
  Copy,
  History,
  Loader2,
  MessageCircle,
  Pencil,
  Phone,
  Plus,
  Search,
  Smartphone,
  Trash2,
  UserRound,
  X,
} from "lucide-react";
import {
  PHONE_AREA_LABELS,
  PHONE_LINE_TYPE_LABELS,
  PHONE_STATUS_LABELS,
  getTodayBogota,
  intranetFetch,
  phoneDigits,
  type PazionartUser,
  type PhoneLine,
  type PhoneLineAssignment,
  type TeamMember,
} from "@/lib/intranet";

interface PhonesSectionProps {
  user: PazionartUser;
  team: TeamMember[];
  isLight: boolean;
}

interface LineForm {
  number: string;
  label: string;
  lineType: PhoneLine["line_type"];
  area: string;
  carrier: string;
  plan: PhoneLine["plan"];
  deviceAssigned: boolean;
  deviceBrand: string;
  deviceModel: string;
  deviceImei: string;
  /** id de un usuario del equipo, "__otro" para texto libre o "" sin asignar. */
  assigneeChoice: string;
  assigneeName: string;
  assignedSince: string;
  status: PhoneLine["status"];
  notes: string;
}

const EMPTY_FORM: LineForm = {
  number: "",
  label: "",
  lineType: "whatsapp_business",
  area: "reservas",
  carrier: "",
  plan: "",
  deviceAssigned: false,
  deviceBrand: "",
  deviceModel: "",
  deviceImei: "",
  assigneeChoice: "",
  assigneeName: "",
  assignedSince: "",
  status: "activo",
  notes: "",
};

const OTHER = "__otro";

const DEVICE_BRANDS = ["Samsung", "Apple", "Xiaomi", "Motorola", "Huawei", "Honor", "Oppo", "Realme", "Vivo", "ZTE", "Tecno"];

/** IMEI válido: 15 dígitos con dígito de control (Luhn). */
function isValidImei(raw: string): boolean {
  const imei = raw.replace(/\D/g, "");
  if (imei.length !== 15) return false;
  let sum = 0;
  for (let i = 0; i < imei.length; i++) {
    let d = Number(imei[imei.length - 1 - i]);
    if (i % 2 === 1) {
      d *= 2;
      if (d > 9) d -= 9;
    }
    sum += d;
  }
  return sum % 10 === 0;
}

function formatImei(imei: string): string {
  // 35-209900-176148-1 (TAC · serie · control), o tal cual si viene enmascarado.
  return /^\d{15}$/.test(imei) ? `${imei.slice(0, 2)}-${imei.slice(2, 8)}-${imei.slice(8, 14)}-${imei.slice(14)}` : imei;
}

function formatDay(date: string | null): string {
  if (!date) return "";
  const [y, m, d] = date.split("-").map(Number);
  if (!y || !m || !d) return date;
  return new Intl.DateTimeFormat("es-CO", { day: "numeric", month: "short", year: "numeric" }).format(
    new Date(y, m - 1, d)
  );
}

export default function PhonesSection({ user, team, isLight }: PhonesSectionProps) {
  const [lines, setLines] = useState<PhoneLine[]>([]);
  const [history, setHistory] = useState<PhoneLineAssignment[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [search, setSearch] = useState("");
  const [areaFilter, setAreaFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("vigentes");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState<LineForm>(EMPTY_FORM);
  const [historyOpen, setHistoryOpen] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const canManage = Boolean(user.canManageOperations);

  const surface = isLight
    ? "bg-white border-[#1A2219]/10 text-[#1A2219]"
    : "bg-[#1B251A] border-[#8D996E]/15 text-[#F5F2ED]";
  const subSurface = isLight
    ? "bg-[#F7F5EE] border-[#1A2219]/10"
    : "bg-[#151D14]/80 border-[#8D996E]/15";
  const muted = isLight ? "text-[#5A6258]" : "text-[#B8B3A8]";
  const inputCls = isLight
    ? "bg-white border-[#1A2219]/15 text-[#1A2219]"
    : "bg-[#151D14] border-[#8D996E]/25 text-[#F5F2ED]";

  const load = async () => {
    const res = await intranetFetch<{ ok: boolean; lines: PhoneLine[]; history: PhoneLineAssignment[] }>(
      "/api/phones"
    );
    setLines(res.lines || []);
    setHistory(res.history || []);
  };

  useEffect(() => {
    let active = true;
    intranetFetch<{ ok: boolean; lines: PhoneLine[]; history: PhoneLineAssignment[] }>("/api/phones")
      .then((res) => {
        if (!active) return;
        setLines(res.lines || []);
        setHistory(res.history || []);
      })
      .catch((err: unknown) => {
        if (active) setError(err instanceof Error ? err.message : "No se pudieron cargar las líneas.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const set = <K extends keyof LineForm>(key: K, value: LineForm[K]) =>
    setForm((f) => ({ ...f, [key]: value }));

  const openNew = () => {
    setEditingId(null);
    setForm({ ...EMPTY_FORM, assignedSince: getTodayBogota() });
    setShowForm(true);
  };

  const openEdit = (line: PhoneLine) => {
    setEditingId(line.id);
    setForm({
      number: line.number,
      label: line.label,
      lineType: line.line_type,
      area: line.area,
      carrier: line.carrier,
      plan: line.plan,
      deviceAssigned: line.device_assigned === 1,
      deviceBrand: line.device_brand,
      deviceModel: line.device_model,
      deviceImei: line.device_imei,
      assigneeChoice: line.assignee_user_id || (line.assignee_name ? OTHER : ""),
      assigneeName: line.assignee_user_id ? "" : line.assignee_name,
      assignedSince: line.assigned_since || "",
      status: line.status,
      notes: line.notes,
    });
    setShowForm(true);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const imeiDigits = form.deviceImei.replace(/\D/g, "");
  const imeiInvalid = form.deviceAssigned && imeiDigits.length > 0 && !isValidImei(imeiDigits);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (imeiInvalid) {
      setError("Revisa el IMEI: deben ser 15 dígitos válidos (márcalo con *#06# en el celular).");
      return;
    }
    setSaving(true);
    setError(null);
    const isUser = form.assigneeChoice && form.assigneeChoice !== OTHER;
    const payload = {
      number: form.number,
      label: form.label,
      lineType: form.lineType,
      area: form.area,
      carrier: form.carrier,
      plan: form.plan,
      deviceAssigned: form.deviceAssigned,
      deviceBrand: form.deviceBrand,
      deviceModel: form.deviceModel,
      deviceImei: imeiDigits,
      assigneeUserId: isUser ? form.assigneeChoice : null,
      assigneeName: form.assigneeChoice === OTHER ? form.assigneeName : "",
      assignedSince: form.assignedSince || null,
      status: form.status,
      notes: form.notes,
    };
    try {
      if (editingId) {
        await intranetFetch(`/api/phones/${encodeURIComponent(editingId)}`, {
          method: "PATCH",
          body: JSON.stringify(payload),
        });
      } else {
        await intranetFetch("/api/phones", { method: "POST", body: JSON.stringify(payload) });
      }
      setShowForm(false);
      setEditingId(null);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo guardar la línea.");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (line: PhoneLine) => {
    if (
      !window.confirm(
        `¿Eliminar ${line.number}${line.label ? ` (${line.label})` : ""} y su historial? Si solo dejó de usarse, mejor márcala como "Dada de baja".`
      )
    )
      return;
    setError(null);
    try {
      await intranetFetch(`/api/phones/${encodeURIComponent(line.id)}`, { method: "DELETE" });
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo eliminar la línea.");
    }
  };

  const copyNumber = async (line: PhoneLine) => {
    try {
      await navigator.clipboard.writeText(line.number);
      setCopiedId(line.id);
      setTimeout(() => setCopiedId((cur) => (cur === line.id ? null : cur)), 2000);
    } catch {}
  };

  const filtered = lines.filter((l) => {
    if (statusFilter === "vigentes" && l.status === "baja") return false;
    if (statusFilter !== "vigentes" && statusFilter !== "all" && l.status !== statusFilter) return false;
    if (areaFilter !== "all" && l.area !== areaFilter) return false;
    if (search.trim()) {
      const q = search.toLowerCase();
      const hay = `${l.number} ${phoneDigits(l.number)} ${l.label} ${l.assignee_name} ${l.device_brand} ${l.device_model} ${l.device_imei} ${l.carrier} ${l.notes}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  const active = lines.filter((l) => l.status !== "baja");
  const unassigned = active.filter((l) => !l.assignee_name).length;
  const whatsappCount = active.filter((l) => l.line_type !== "llamadas").length;
  const areaKeys = Array.from(new Set([...Object.keys(PHONE_AREA_LABELS), ...lines.map((l) => l.area)]));

  const statusBadge = (status: PhoneLine["status"]) => {
    const cls =
      status === "activo"
        ? "bg-[#8D996E]/15 text-[#8D996E]"
        : status === "sin_asignar"
          ? "bg-amber-500/15 text-amber-500"
          : status === "suspendido"
            ? "bg-red-500/12 text-red-400"
            : `border ${subSurface} ${muted}`;
    return <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-md ${cls}`}>{PHONE_STATUS_LABELS[status]}</span>;
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl sm:text-4xl">Números y WhatsApp</h1>
          <p className={`text-sm mt-1 ${muted}`}>
            Líneas de Pazionart, en qué celular están y quién responde por cada una.
          </p>
        </div>
        {canManage && (
          <button
            type="button"
            onClick={() => (showForm ? setShowForm(false) : openNew())}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#A45D41] hover:bg-[#bd7356] text-[#F5F2ED] text-xs font-semibold cursor-pointer self-start md:self-end"
          >
            {showForm ? <X className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
            {showForm ? "Cerrar" : "Agregar número"}
          </button>
        )}
      </div>

      <div className="grid grid-cols-3 gap-3 max-w-xl">
        {[
          { label: "Líneas activas", value: active.length },
          { label: "Con WhatsApp", value: whatsappCount },
          { label: "Sin asignar", value: unassigned, warn: unassigned > 0 },
        ].map((k) => (
          <div key={k.label} className={`rounded-2xl border p-3 ${surface}`}>
            <p className={`text-[11px] ${muted}`}>{k.label}</p>
            <p className={`text-2xl font-semibold ${k.warn ? "text-amber-500" : ""}`}>{k.value}</p>
          </div>
        ))}
      </div>

      {error && (
        <div className="p-3 rounded-xl bg-red-500/12 border border-red-500/25 text-xs text-red-400" role="alert">
          {error}
        </div>
      )}

      {showForm && canManage && (
        <form onSubmit={handleSave} className={`rounded-2xl border p-5 space-y-4 ${surface}`}>
          <p className="text-sm font-semibold">{editingId ? "Editar línea" : "Nueva línea"}</p>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <label className="space-y-1">
              <span className={`text-[11px] ${muted}`}>Número *</span>
              <input
                type="tel"
                required
                value={form.number}
                onChange={(e) => set("number", e.target.value)}
                placeholder="+57 310 123 4567"
                className={`w-full px-3.5 py-2.5 rounded-xl border text-xs ${inputCls}`}
              />
            </label>
            <label className="space-y-1">
              <span className={`text-[11px] ${muted}`}>Para qué se usa</span>
              <input
                type="text"
                value={form.label}
                onChange={(e) => set("label", e.target.value)}
                placeholder="Reservas, Domicilios, Gerencia…"
                className={`w-full px-3.5 py-2.5 rounded-xl border text-xs ${inputCls}`}
              />
            </label>
            <label className="space-y-1">
              <span className={`text-[11px] ${muted}`}>Tipo</span>
              <select
                value={form.lineType}
                onChange={(e) => set("lineType", e.target.value as LineForm["lineType"])}
                className={`w-full px-3.5 py-2.5 rounded-xl border text-xs ${inputCls}`}
              >
                {Object.entries(PHONE_LINE_TYPE_LABELS).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
            </label>
            <label className="space-y-1">
              <span className={`text-[11px] ${muted}`}>Área</span>
              <select
                value={form.area}
                onChange={(e) => set("area", e.target.value)}
                className={`w-full px-3.5 py-2.5 rounded-xl border text-xs ${inputCls}`}
              >
                {Object.entries(PHONE_AREA_LABELS).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className={`rounded-xl border p-3 grid grid-cols-1 sm:grid-cols-3 gap-3 ${subSurface}`}>
            <label className="space-y-1">
              <span className={`text-[11px] ${muted}`}>Asignada a</span>
              <select
                value={form.assigneeChoice}
                onChange={(e) => set("assigneeChoice", e.target.value)}
                className={`w-full px-3.5 py-2.5 rounded-xl border text-xs ${inputCls}`}
              >
                <option value="">Sin asignar</option>
                {team.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name}
                  </option>
                ))}
                <option value={OTHER}>Otra persona (sin cuenta)…</option>
              </select>
            </label>
            {form.assigneeChoice === OTHER ? (
              <label className="space-y-1">
                <span className={`text-[11px] ${muted}`}>Nombre de la persona</span>
                <input
                  type="text"
                  required
                  value={form.assigneeName}
                  onChange={(e) => set("assigneeName", e.target.value)}
                  placeholder="Nombre y cargo"
                  className={`w-full px-3.5 py-2.5 rounded-xl border text-xs ${inputCls}`}
                />
              </label>
            ) : (
              <div className="hidden sm:block" />
            )}
            <label className="space-y-1">
              <span className={`text-[11px] ${muted}`}>Desde</span>
              <input
                type="date"
                value={form.assignedSince}
                onChange={(e) => set("assignedSince", e.target.value)}
                disabled={!form.assigneeChoice}
                className={`w-full px-3.5 py-2.5 rounded-xl border text-xs disabled:opacity-50 ${inputCls}`}
              />
            </label>
          </div>

          <div className={`rounded-xl border p-3 space-y-3 ${subSurface}`}>
            <label className="flex items-center gap-2 text-xs font-semibold cursor-pointer w-fit">
              <input
                type="checkbox"
                checked={form.deviceAssigned}
                onChange={(e) => set("deviceAssigned", e.target.checked)}
                className="w-4 h-4 accent-[#8D996E]"
              />
              <Smartphone className="w-4 h-4 text-[#8D996E]" />
              Tiene dispositivo asignado (celular de la empresa)
            </label>
            {form.deviceAssigned && (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <label className="space-y-1">
                  <span className={`text-[11px] ${muted}`}>Marca</span>
                  <input
                    type="text"
                    list="device-brands"
                    value={form.deviceBrand}
                    onChange={(e) => set("deviceBrand", e.target.value)}
                    placeholder="Samsung, Apple, Xiaomi…"
                    className={`w-full px-3.5 py-2.5 rounded-xl border text-xs ${inputCls}`}
                  />
                  <datalist id="device-brands">
                    {DEVICE_BRANDS.map((b) => (
                      <option key={b} value={b} />
                    ))}
                  </datalist>
                </label>
                <label className="space-y-1">
                  <span className={`text-[11px] ${muted}`}>Modelo</span>
                  <input
                    type="text"
                    value={form.deviceModel}
                    onChange={(e) => set("deviceModel", e.target.value)}
                    placeholder="Galaxy A54, iPhone 13…"
                    className={`w-full px-3.5 py-2.5 rounded-xl border text-xs ${inputCls}`}
                  />
                </label>
                <label className="space-y-1">
                  <span className={`text-[11px] ${muted}`}>IMEI</span>
                  <input
                    type="text"
                    inputMode="numeric"
                    autoComplete="off"
                    maxLength={20}
                    value={form.deviceImei}
                    onChange={(e) => set("deviceImei", e.target.value)}
                    placeholder="15 dígitos"
                    aria-invalid={imeiInvalid}
                    aria-describedby="imei-help"
                    className={`w-full px-3.5 py-2.5 rounded-xl border text-xs tabular-nums ${inputCls} ${
                      imeiInvalid ? "border-red-400" : ""
                    }`}
                  />
                  <span id="imei-help" className={`block text-[10px] ${imeiInvalid ? "text-red-400" : muted}`}>
                    {imeiInvalid
                      ? imeiDigits.length !== 15
                        ? `Lleva ${imeiDigits.length} de 15 dígitos.`
                        : "Este IMEI no es válido: revisa si hay un dígito mal escrito."
                      : "Márcalo con *#06# en el celular. Si tiene dos SIM, usa el IMEI de la ranura de esta línea."}
                  </span>
                </label>
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <label className="space-y-1">
              <span className={`text-[11px] ${muted}`}>Operador</span>
              <input
                type="text"
                list="phone-carriers"
                value={form.carrier}
                onChange={(e) => set("carrier", e.target.value)}
                placeholder="Claro, Movistar, Tigo…"
                className={`w-full px-3.5 py-2.5 rounded-xl border text-xs ${inputCls}`}
              />
              <datalist id="phone-carriers">
                {["Claro", "Movistar", "Tigo", "WOM", "Virgin Mobile", "ETB"].map((c) => (
                  <option key={c} value={c} />
                ))}
              </datalist>
            </label>
            <label className="space-y-1">
              <span className={`text-[11px] ${muted}`}>Plan</span>
              <select
                value={form.plan}
                onChange={(e) => set("plan", e.target.value as LineForm["plan"])}
                className={`w-full px-3.5 py-2.5 rounded-xl border text-xs ${inputCls}`}
              >
                <option value="">—</option>
                <option value="prepago">Prepago</option>
                <option value="pospago">Pospago</option>
              </select>
            </label>
            <label className="space-y-1">
              <span className={`text-[11px] ${muted}`}>Estado</span>
              <select
                value={form.status}
                onChange={(e) => set("status", e.target.value as LineForm["status"])}
                className={`w-full px-3.5 py-2.5 rounded-xl border text-xs ${inputCls}`}
              >
                {Object.entries(PHONE_STATUS_LABELS).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <textarea
            value={form.notes}
            onChange={(e) => set("notes", e.target.value)}
            rows={2}
            placeholder="Notas: horario de atención, quién paga el plan, PIN de la SIM guardado en…"
            className={`w-full px-3.5 py-2.5 rounded-xl border text-xs ${inputCls}`}
          />

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className={`px-4 py-2 rounded-xl border text-xs cursor-pointer ${subSurface}`}
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 rounded-xl bg-[#8D996E] text-[#151D14] text-xs font-semibold cursor-pointer disabled:opacity-50"
            >
              {saving ? "Guardando..." : editingId ? "Guardar cambios" : "Agregar línea"}
            </button>
          </div>
        </form>
      )}

      <div className="flex flex-wrap items-center gap-2">
        <div className="relative flex-1 min-w-[200px] max-w-xs">
          <Search className={`w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 ${muted}`} />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar número, persona, celular o IMEI..."
            className={`w-full pl-9 pr-3 py-2 rounded-xl border text-xs ${inputCls}`}
          />
        </div>
        <select
          value={areaFilter}
          onChange={(e) => setAreaFilter(e.target.value)}
          className={`px-3 py-2 rounded-xl border text-xs ${inputCls}`}
        >
          <option value="all">Todas las áreas</option>
          {areaKeys.map((k) => (
            <option key={k} value={k}>
              {PHONE_AREA_LABELS[k] || k}
            </option>
          ))}
        </select>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className={`px-3 py-2 rounded-xl border text-xs ${inputCls}`}
        >
          <option value="vigentes">Vigentes</option>
          {Object.entries(PHONE_STATUS_LABELS).map(([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
          <option value="all">Todas (incluye bajas)</option>
        </select>
      </div>

      {loading ? (
        <div className="py-14 flex items-center justify-center gap-2 text-xs">
          <Loader2 className="w-4 h-4 animate-spin text-[#8D996E]" />
          <span className={muted}>Cargando líneas...</span>
        </div>
      ) : filtered.length === 0 ? (
        <div className={`rounded-2xl border p-10 text-center text-xs ${surface} ${muted}`}>
          <Phone className="w-6 h-6 mx-auto mb-2 opacity-60" />
          {lines.length === 0
            ? canManage
              ? "Aún no hay números registrados. Agrega el primero con “Agregar número”."
              : "Aún no hay números registrados."
            : "Ningún número coincide con este filtro."}
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 2xl:grid-cols-3 gap-4">
          {filtered.map((line) => {
            const digits = phoneDigits(line.number);
            const lineHistory = history.filter((h) => h.line_id === line.id);
            return (
              <div key={line.id} className={`rounded-2xl border p-4 space-y-3 ${surface} ${line.status === "baja" ? "opacity-60" : ""}`}>
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 space-y-1">
                    <p className="text-lg font-semibold tracking-wide tabular-nums">{line.number}</p>
                    <div className="flex flex-wrap gap-1.5">
                      {line.label && (
                        <span className="text-[10px] font-semibold px-2 py-0.5 rounded-md bg-[#A45D41]/15 text-[#A45D41]">
                          {line.label}
                        </span>
                      )}
                      <span className={`text-[10px] px-2 py-0.5 rounded-md border ${subSurface} ${muted}`}>
                        {PHONE_AREA_LABELS[line.area] || line.area}
                      </span>
                      <span className={`text-[10px] px-2 py-0.5 rounded-md border ${subSurface} ${muted}`}>
                        {PHONE_LINE_TYPE_LABELS[line.line_type]}
                      </span>
                      {statusBadge(line.status)}
                    </div>
                  </div>
                  {canManage && (
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => openEdit(line)}
                        title="Editar o reasignar"
                        aria-label={`Editar ${line.number}`}
                        className={`p-1.5 rounded-md cursor-pointer ${muted} hover:text-current`}
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleDelete(line)}
                        title="Eliminar"
                        aria-label={`Eliminar ${line.number}`}
                        className="p-1.5 rounded-md text-red-400 hover:bg-red-500/12 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}
                </div>

                <div className={`rounded-xl border p-3 flex items-center gap-3 ${subSurface}`}>
                  <UserRound className={`w-5 h-5 shrink-0 ${line.assignee_name ? "text-[#8D996E]" : "text-amber-500"}`} />
                  <div className="min-w-0">
                    {line.assignee_name ? (
                      <>
                        <p className="text-sm font-semibold truncate">{line.assignee_name}</p>
                        <p className={`text-[11px] ${muted}`}>
                          {line.assigned_since ? `Desde ${formatDay(line.assigned_since)}` : "Asignada"}
                          {!line.assignee_user_id && " · sin cuenta en la intranet"}
                        </p>
                      </>
                    ) : (
                      <p className="text-sm font-semibold text-amber-500">Sin asignar</p>
                    )}
                  </div>
                </div>

                {line.device_assigned === 1 && (
                  <div className={`rounded-xl border p-3 flex items-start gap-3 ${subSurface}`}>
                    <Smartphone className="w-5 h-5 shrink-0 text-[#8D996E]" />
                    <div className="min-w-0 text-xs space-y-0.5">
                      <p className="font-semibold">
                        {[line.device_brand, line.device_model].filter(Boolean).join(" ") || "Dispositivo asignado"}
                      </p>
                      <p className={`tabular-nums ${muted}`}>
                        IMEI: {line.device_imei ? formatImei(line.device_imei) : "sin registrar"}
                      </p>
                    </div>
                  </div>
                )}

                {(line.carrier || line.plan) && (
                  <p className={`text-xs ${muted}`}>
                    {[line.carrier, line.plan && (line.plan === "prepago" ? "Prepago" : "Pospago")]
                      .filter(Boolean)
                      .join(" · ")}
                  </p>
                )}
                {line.notes && <p className={`text-xs whitespace-pre-line ${muted}`}><Bold text={line.notes} /></p>}

                <div className="flex flex-wrap items-center gap-1.5 pt-1">
                  {line.line_type !== "llamadas" && digits && (
                    <a
                      href={`https://wa.me/${digits}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#25D366]/15 text-[#1DA851] hover:bg-[#25D366]/25 text-xs font-semibold"
                    >
                      <MessageCircle className="w-3.5 h-3.5" /> WhatsApp
                    </a>
                  )}
                  <a
                    href={`tel:+${digits}`}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs ${subSurface}`}
                  >
                    <Phone className="w-3.5 h-3.5" /> Llamar
                  </a>
                  <button
                    type="button"
                    onClick={() => void copyNumber(line)}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs cursor-pointer ${subSurface}`}
                  >
                    {copiedId === line.id ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    {copiedId === line.id ? "Copiado" : "Copiar"}
                  </button>
                  {lineHistory.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setHistoryOpen(historyOpen === line.id ? null : line.id)}
                      aria-expanded={historyOpen === line.id}
                      className={`ml-auto inline-flex items-center gap-1.5 px-2 py-1.5 rounded-lg text-xs cursor-pointer ${muted} hover:text-current`}
                    >
                      <History className="w-3.5 h-3.5" /> Historial ({lineHistory.length})
                    </button>
                  )}
                </div>

                {historyOpen === line.id && (
                  <ol className={`rounded-xl border p-3 space-y-1.5 text-xs ${subSurface}`}>
                    {lineHistory.map((h) => (
                      <li key={h.id} className="flex flex-wrap justify-between gap-x-3">
                        <span className="font-medium">{h.assignee_name}</span>
                        <span className={muted}>
                          {formatDay(h.started_on) || "?"} → {h.ended_on ? formatDay(h.ended_on) : "hoy"}
                          {` · por ${h.changed_by_name}`}
                        </span>
                      </li>
                    ))}
                  </ol>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
