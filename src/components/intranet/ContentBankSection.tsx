"use client";

import { useEffect, useState } from "react";
import {
  Calendar,
  Check,
  CheckCircle2,
  Copy,
  Download,
  ExternalLink,
  FileText,
  Film,
  Hash,
  Image as ImageIcon,
  Link2,
  Loader2,
  Plus,
  Search,
  Sparkles,
  Star,
  Trash2,
  Upload,
  Volume2,
  X,
} from "lucide-react";
import {
  CONTENT_FORMAT_LABELS,
  CONTENT_MOOD_LABELS,
  CONTENT_SPACE_LABELS,
  CONTENT_STATUS_LABELS,
  downloadContentAsset,
  fetchContentAssetBlobUrl,
  formatBytes,
  formatShortDate,
  getTodayBogota,
  intranetFetch,
  type ContentAssetItem,
  type ContentCalendarItem,
  type ContentCopyItem,
  type PazionartUser,
  type TeamMember,
} from "@/lib/intranet";

interface ContentBankSectionProps {
  user: PazionartUser;
  team: TeamMember[];
  isLight: boolean;
}

type ContentTab = "vault" | "calendar" | "copys";

function AssetThumbnail({
  asset,
  isLight,
}: {
  asset: ContentAssetItem;
  isLight: boolean;
}) {
  const [blobUrl, setBlobUrl] = useState<string | null>(null);
  const isImage =
    asset.storage_type === "r2" && asset.mime_type.startsWith("image/");
  const isVideo =
    asset.storage_type === "r2" && asset.mime_type.startsWith("video/");
  const isAudio =
    asset.storage_type === "r2" && asset.mime_type.startsWith("audio/");

  useEffect(() => {
    if (!isImage && !isVideo && !isAudio) return;
    let active = true;
    let created: string | null = null;
    (async () => {
      try {
        const url = await fetchContentAssetBlobUrl(asset.id);
        created = url;
        if (active) setBlobUrl(url);
        else URL.revokeObjectURL(url);
      } catch {}
    })();
    return () => {
      active = false;
      if (created) URL.revokeObjectURL(created);
    };
  }, [asset.id, isImage, isVideo, isAudio]);

  const bg = isLight ? "bg-[#F1EDE4]" : "bg-[#151D14]";

  if (isImage) {
    return (
      <div className={`relative h-44 w-full overflow-hidden ${bg}`}>
        {blobUrl ? (
          /* eslint-disable-next-line @next/next/no-img-element */
          <img
            src={blobUrl}
            alt={asset.title}
            className="w-full h-full object-cover"
          />
        ) : (
          <div className="h-full flex items-center justify-center opacity-50">
            <ImageIcon className="w-6 h-6 text-[#8D996E]" />
          </div>
        )}
      </div>
    );
  }

  if (isVideo) {
    return (
      <div className={`relative h-44 w-full overflow-hidden bg-black`}>
        {blobUrl ? (
          <video
            src={blobUrl}
            controls
            playsInline
            className="w-full h-full object-contain"
          />
        ) : (
          <div className="h-full flex items-center justify-center opacity-60">
            <Film className="w-6 h-6 text-[#8D996E]" />
          </div>
        )}
      </div>
    );
  }

  if (isAudio) {
    return (
      <div
        className={`h-44 w-full p-4 flex flex-col items-center justify-center gap-3 ${bg}`}
      >
        <Volume2 className="w-7 h-7 text-[#A45D41]" />
        {blobUrl ? (
          <audio src={blobUrl} controls className="w-full h-9" />
        ) : (
          <span className="text-xs opacity-60">Audio / Jingle</span>
        )}
      </div>
    );
  }

  return (
    <div
      className={`h-44 w-full flex flex-col items-center justify-center gap-2 ${bg}`}
    >
      {asset.storage_type === "link" ? (
        <Link2 className="w-7 h-7 text-[#8D996E]" />
      ) : (
        <FileText className="w-7 h-7 text-[#8D996E]" />
      )}
      <span className="text-[11px] opacity-70 px-3 text-center truncate max-w-full">
        {asset.storage_type === "link"
          ? "Enlace creativo externo"
          : asset.file_name || "Archivo"}
      </span>
    </div>
  );
}

export default function ContentBankSection({
  user,
  team,
  isLight,
}: ContentBankSectionProps) {
  const [tab, setTab] = useState<ContentTab>("vault");
  const [assets, setAssets] = useState<ContentAssetItem[]>([]);
  const [calendar, setCalendar] = useState<ContentCalendarItem[]>([]);
  const [copys, setCopys] = useState<ContentCopyItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  // Filtros bóveda
  const [spaceFilter, setSpaceFilter] = useState("all");
  const [formatFilter, setFormatFilter] = useState("all");
  const [search, setSearch] = useState("");

  // Form subir pieza a bóveda
  const [showAssetForm, setShowAssetForm] = useState(false);
  const [assetMode, setAssetMode] = useState<"file" | "link">("file");
  const [assetTitle, setAssetTitle] = useState("");
  const [assetDesc, setAssetDesc] = useState("");
  const [assetSpace, setAssetSpace] = useState("susurros");
  const [assetFormat, setAssetFormat] = useState("reel_9_16");
  const [assetMood, setAssetMood] = useState("romantico");
  const [assetTags, setAssetTags] = useState("");
  const [assetFile, setAssetFile] = useState<File | null>(null);
  const [assetExternalUrl, setAssetExternalUrl] = useState("");

  // Form calendario editorial
  const [showCalForm, setShowCalForm] = useState(false);
  const [calFilter, setCalFilter] = useState("all");
  const [calTitle, setCalTitle] = useState("");
  const [calPlatform, setCalPlatform] = useState("instagram");
  const [calFormat, setCalFormat] = useState("reel_9_16");
  const [calDate, setCalDate] = useState(getTodayBogota());
  const [calAssignee, setCalAssignee] = useState(user.id);
  const [calAssetId, setCalAssetId] = useState("");
  const [calCopy, setCalCopy] = useState("");

  // Form copys
  const [showCopyForm, setShowCopyForm] = useState(false);
  const [copyTitle, setCopyTitle] = useState("");
  const [copyCategory, setCopyCategory] =
    useState<ContentCopyItem["category"]>("caption");
  const [copyLang, setCopyLang] = useState<ContentCopyItem["lang"]>("es");
  const [copyBody, setCopyBody] = useState("");
  const [copiedId, setCopiedId] = useState<string | null>(null);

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

  const reloadContent = async () => {
    try {
      const res = await intranetFetch<{
        ok: boolean;
        assets: ContentAssetItem[];
        calendar: ContentCalendarItem[];
        copys: ContentCopyItem[];
      }>("/api/content/overview");
      setAssets(res.assets || []);
      setCalendar(res.calendar || []);
      setCopys(res.copys || []);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Error cargando el banco de contenido."
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await intranetFetch<{
          ok: boolean;
          assets: ContentAssetItem[];
          calendar: ContentCalendarItem[];
          copys: ContentCopyItem[];
        }>("/api/content/overview");
        if (active) {
          setAssets(res.assets || []);
          setCalendar(res.calendar || []);
          setCopys(res.copys || []);
        }
      } catch (err) {
        if (active) {
          setError(
            err instanceof Error
              ? err.message
              : "Error cargando el banco de contenido."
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

  const handleCopyText = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId((cur) => (cur === id ? null : cur)), 2000);
    } catch {}
  };

  const handleUploadAsset = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      if (assetMode === "file") {
        if (!assetFile) throw new Error("Selecciona un archivo para subir.");
        const form = new FormData();
        form.append("file", assetFile);
        form.append("title", assetTitle.trim() || assetFile.name);
        form.append("description", assetDesc.trim());
        form.append("space", assetSpace);
        form.append("format", assetFormat);
        form.append("mood", assetMood);
        form.append("tags", assetTags.trim());
        await intranetFetch("/api/content/assets", { method: "POST", body: form });
      } else {
        await intranetFetch("/api/content/assets", {
          method: "POST",
          body: JSON.stringify({
            title: assetTitle,
            description: assetDesc,
            space: assetSpace,
            format: assetFormat,
            mood: assetMood,
            tags: assetTags,
            externalUrl: assetExternalUrl,
          }),
        });
      }
      setAssetTitle("");
      setAssetDesc("");
      setAssetTags("");
      setAssetFile(null);
      setAssetExternalUrl("");
      setShowAssetForm(false);
      await reloadContent();
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo subir la pieza.");
    } finally {
      setSaving(false);
    }
  };

  const handleToggleFeatured = async (asset: ContentAssetItem) => {
    try {
      await intranetFetch(`/api/content/assets/${encodeURIComponent(asset.id)}`, {
        method: "PATCH",
        body: JSON.stringify({ featured: asset.featured !== 1 }),
      });
      await reloadContent();
    } catch {}
  };

  const handleDeleteAsset = async (id: string) => {
    try {
      await intranetFetch(`/api/content/assets/${encodeURIComponent(id)}`, {
        method: "DELETE",
      });
      await reloadContent();
    } catch {}
  };

  const handleCreateCalendar = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      await intranetFetch("/api/content/calendar", {
        method: "POST",
        body: JSON.stringify({
          title: calTitle,
          platform: calPlatform,
          format: calFormat,
          scheduledDate: calDate || null,
          assigneeId: calAssignee || null,
          assetId: calAssetId || null,
          copyText: calCopy,
        }),
      });
      setCalTitle("");
      setCalCopy("");
      setCalAssetId("");
      setShowCalForm(false);
      await reloadContent();
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo crear la pieza.");
    } finally {
      setSaving(false);
    }
  };

  const handleUpdateCalStatus = async (
    id: string,
    status: ContentCalendarItem["status"]
  ) => {
    setError(null);
    try {
      await intranetFetch(`/api/content/calendar/${encodeURIComponent(id)}`, {
        method: "PATCH",
        body: JSON.stringify({ status }),
      });
      await reloadContent();
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo cambiar el estado.");
    }
  };

  const handleDeleteCalendar = async (id: string) => {
    try {
      await intranetFetch(`/api/content/calendar/${encodeURIComponent(id)}`, {
        method: "DELETE",
      });
      await reloadContent();
    } catch {}
  };

  const handleCreateCopy = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      await intranetFetch("/api/content/copys", {
        method: "POST",
        body: JSON.stringify({
          title: copyTitle,
          category: copyCategory,
          lang: copyLang,
          body: copyBody,
        }),
      });
      setCopyTitle("");
      setCopyBody("");
      setShowCopyForm(false);
      await reloadContent();
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo guardar el copy.");
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteCopy = async (id: string) => {
    try {
      await intranetFetch(`/api/content/copys/${encodeURIComponent(id)}`, {
        method: "DELETE",
      });
      await reloadContent();
    } catch {}
  };

  const filteredAssets = assets.filter((a) => {
    if (spaceFilter !== "all" && a.space !== spaceFilter) return false;
    if (formatFilter !== "all" && a.format !== formatFilter) return false;
    if (search.trim()) {
      const q = search.toLowerCase();
      const hay = `${a.title} ${a.description} ${a.tags} ${a.space}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  const filteredCalendar =
    calFilter === "all"
      ? calendar
      : calendar.filter((c) => c.status === calFilter);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl sm:text-4xl">Banco de contenido</h1>
          <p className={`text-sm mt-1 ${muted}`}>
            Estudio creativo de Pazionart: fotos, Reels, jingles, calendario editorial con aprobación y copys listos.
          </p>
        </div>

        <div className={`inline-flex p-1 rounded-xl border self-start ${surface}`}>
          {[
            { id: "vault" as const, label: "Bóveda visual", icon: Sparkles, count: assets.length },
            { id: "calendar" as const, label: "Calendario", icon: Calendar, count: calendar.length },
            { id: "copys" as const, label: "Copys y hashtags", icon: Hash, count: copys.length },
          ].map((t) => {
            const Icon = t.icon;
            const active = tab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                  active ? "bg-[#8D996E] text-[#151D14]" : `${muted} hover:text-current`
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{t.label}</span>
                <span className="opacity-75 text-[11px]">({t.count})</span>
              </button>
            );
          })}
        </div>
      </div>

      {error && (
        <div className="p-3 rounded-xl bg-red-500/12 border border-red-500/25 text-xs text-red-400">
          {error}
        </div>
      )}

      {loading ? (
        <div className="py-14 flex items-center justify-center gap-2 text-xs">
          <Loader2 className="w-4 h-4 animate-spin text-[#8D996E]" />
          <span className={muted}>Abriendo banco de contenido...</span>
        </div>
      ) : (
        <>
          {/* ===================== TAB 1: BÓVEDA VISUAL ===================== */}
          {tab === "vault" && (
            <div className="space-y-5">
              <div className="flex flex-col lg:flex-row gap-3 lg:items-center justify-between">
                <div className="flex flex-wrap items-center gap-2 flex-1">
                  <div className="relative flex-1 min-w-[200px] max-w-xs">
                    <Search className={`w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 ${muted}`} />
                    <input
                      type="text"
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                      placeholder="Buscar por título o etiqueta..."
                      className={`w-full pl-9 pr-3 py-2 rounded-xl border text-xs ${inputCls}`}
                    />
                  </div>
                  <select
                    value={spaceFilter}
                    onChange={(e) => setSpaceFilter(e.target.value)}
                    className={`px-3 py-2 rounded-xl border text-xs ${inputCls}`}
                  >
                    <option value="all">Todos los espacios</option>
                    {Object.entries(CONTENT_SPACE_LABELS).map(([k, v]) => (
                      <option key={k} value={k}>
                        {v}
                      </option>
                    ))}
                  </select>
                  <select
                    value={formatFilter}
                    onChange={(e) => setFormatFilter(e.target.value)}
                    className={`px-3 py-2 rounded-xl border text-xs ${inputCls}`}
                  >
                    <option value="all">Todos los formatos</option>
                    {Object.entries(CONTENT_FORMAT_LABELS).map(([k, v]) => (
                      <option key={k} value={k}>
                        {v}
                      </option>
                    ))}
                  </select>
                </div>

                {user.canManageLibrary && (
                  <button
                    type="button"
                    onClick={() => setShowAssetForm(!showAssetForm)}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#A45D41] hover:bg-[#bd7356] text-[#F5F2ED] text-xs font-semibold cursor-pointer self-start lg:self-auto"
                  >
                    {showAssetForm ? <X className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
                    {showAssetForm ? "Cerrar" : "Subir material"}
                  </button>
                )}
              </div>

              {showAssetForm && user.canManageLibrary && (
                <form
                  onSubmit={handleUploadAsset}
                  className={`rounded-2xl border p-5 space-y-4 ${surface}`}
                >
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <p className="text-sm font-semibold">Agregar pieza al banco creativo</p>
                    <div className={`inline-flex p-1 rounded-xl border ${subSurface}`}>
                      <button
                        type="button"
                        onClick={() => setAssetMode("file")}
                        className={`px-3 py-1 rounded-lg text-xs font-semibold cursor-pointer ${
                          assetMode === "file" ? "bg-[#8D996E] text-[#151D14]" : muted
                        }`}
                      >
                        Archivo (hasta 25 MB)
                      </button>
                      <button
                        type="button"
                        onClick={() => setAssetMode("link")}
                        className={`px-3 py-1 rounded-lg text-xs font-semibold cursor-pointer ${
                          assetMode === "link" ? "bg-[#8D996E] text-[#151D14]" : muted
                        }`}
                      >
                        Enlace Canva / Drive
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                    <input
                      type="text"
                      required={assetMode === "link"}
                      value={assetTitle}
                      onChange={(e) => setAssetTitle(e.target.value)}
                      placeholder="Título (ej. Reel Jacuzzi Neblina)"
                      className={`px-3.5 py-2.5 rounded-xl border text-xs ${inputCls}`}
                    />
                    <select
                      value={assetSpace}
                      onChange={(e) => setAssetSpace(e.target.value)}
                      className={`px-3.5 py-2.5 rounded-xl border text-xs ${inputCls}`}
                    >
                      {Object.entries(CONTENT_SPACE_LABELS).map(([k, v]) => (
                        <option key={k} value={k}>
                          {v}
                        </option>
                      ))}
                    </select>
                    <select
                      value={assetFormat}
                      onChange={(e) => setAssetFormat(e.target.value)}
                      className={`px-3.5 py-2.5 rounded-xl border text-xs ${inputCls}`}
                    >
                      {Object.entries(CONTENT_FORMAT_LABELS).map(([k, v]) => (
                        <option key={k} value={k}>
                          {v}
                        </option>
                      ))}
                    </select>
                    <select
                      value={assetMood}
                      onChange={(e) => setAssetMood(e.target.value)}
                      className={`px-3.5 py-2.5 rounded-xl border text-xs ${inputCls}`}
                    >
                      {Object.entries(CONTENT_MOOD_LABELS).map(([k, v]) => (
                        <option key={k} value={k}>
                          Ambiente: {v}
                        </option>
                      ))}
                    </select>
                  </div>

                  {assetMode === "file" ? (
                    <label
                      className={`flex flex-col items-center justify-center gap-1.5 p-6 rounded-xl border-2 border-dashed cursor-pointer hover:border-[#8D996E] ${subSurface}`}
                    >
                      <Upload className="w-5 h-5 text-[#8D996E]" />
                      <span className="text-xs font-medium">
                        {assetFile
                          ? `${assetFile.name} (${formatBytes(assetFile.size)})`
                          : "Sube foto HD, video vertical Reel, audio/jingle o diseño PDF"}
                      </span>
                      <input
                        type="file"
                        accept="image/*,video/*,audio/*,application/pdf,.zip"
                        className="hidden"
                        onChange={(e) => setAssetFile(e.target.files?.[0] || null)}
                      />
                    </label>
                  ) : (
                    <input
                      type="url"
                      required
                      value={assetExternalUrl}
                      onChange={(e) => setAssetExternalUrl(e.target.value)}
                      placeholder="https://www.canva.com/... o https://drive.google.com/..."
                      className={`w-full px-3.5 py-2.5 rounded-xl border text-xs ${inputCls}`}
                    />
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <input
                      type="text"
                      value={assetTags}
                      onChange={(e) => setAssetTags(e.target.value)}
                      placeholder="Etiquetas separadas por coma (ej. jacuzzi, pareja, navidad)"
                      className={`px-3.5 py-2.5 rounded-xl border text-xs ${inputCls}`}
                    />
                    <input
                      type="text"
                      value={assetDesc}
                      onChange={(e) => setAssetDesc(e.target.value)}
                      placeholder="Notas de uso o créditos (opcional)"
                      className={`px-3.5 py-2.5 rounded-xl border text-xs ${inputCls}`}
                    />
                  </div>

                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setShowAssetForm(false)}
                      className={`px-4 py-2 rounded-xl border text-xs cursor-pointer ${subSurface}`}
                    >
                      Cancelar
                    </button>
                    <button
                      type="submit"
                      disabled={saving}
                      className="px-4 py-2 rounded-xl bg-[#8D996E] text-[#151D14] text-xs font-semibold cursor-pointer disabled:opacity-50"
                    >
                      {saving ? "Subiendo..." : "Guardar pieza"}
                    </button>
                  </div>
                </form>
              )}

              {filteredAssets.length === 0 ? (
                <div className={`rounded-2xl border p-10 text-center text-xs ${surface} ${muted}`}>
                  <Sparkles className="w-6 h-6 mx-auto mb-2 opacity-60" />
                  Aún no hay piezas en la bóveda para este filtro. Sube tus primeras fotos, Reels o enlaces de Canva.
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
                  {filteredAssets.map((asset) => (
                    <div
                      key={asset.id}
                      className={`rounded-2xl border overflow-hidden flex flex-col justify-between ${surface}`}
                    >
                      <div>
                        <AssetThumbnail asset={asset} isLight={isLight} />
                        <div className="p-4 space-y-2">
                          <div className="flex items-start justify-between gap-2">
                            <p className="text-sm font-semibold leading-snug">
                              {asset.title}
                            </p>
                            {user.canManageLibrary && (
                              <div className="flex items-center gap-1 shrink-0">
                                <button
                                  type="button"
                                  onClick={() => handleToggleFeatured(asset)}
                                  title="Destacar pieza"
                                  className={`p-1 rounded-md cursor-pointer ${
                                    asset.featured === 1
                                      ? "text-amber-400"
                                      : `${muted} hover:text-amber-400`
                                  }`}
                                >
                                  <Star
                                    className="w-3.5 h-3.5"
                                    fill={asset.featured === 1 ? "currentColor" : "none"}
                                  />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleDeleteAsset(asset.id)}
                                  title="Eliminar"
                                  className="p-1 rounded-md text-red-400 hover:bg-red-500/12 cursor-pointer"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            )}
                          </div>

                          <div className="flex flex-wrap gap-1.5">
                            <span className="text-[10px] font-semibold px-2 py-0.5 rounded-md bg-[#8D996E]/15 text-[#8D996E]">
                              {CONTENT_SPACE_LABELS[asset.space] || asset.space}
                            </span>
                            <span className="text-[10px] font-medium px-2 py-0.5 rounded-md bg-[#A45D41]/15 text-[#A45D41]">
                              {CONTENT_FORMAT_LABELS[asset.format] || asset.format}
                            </span>
                            <span className={`text-[10px] px-2 py-0.5 rounded-md border ${subSurface} ${muted}`}>
                              {CONTENT_MOOD_LABELS[asset.mood] || asset.mood}
                            </span>
                          </div>

                          {asset.description && (
                            <p className={`text-xs line-clamp-2 ${muted}`}>
                              {asset.description}
                            </p>
                          )}
                        </div>
                      </div>

                      <div className="px-4 py-3 border-t border-[#8D996E]/12 flex items-center justify-between gap-2">
                        <span className={`text-[11px] truncate ${muted}`}>
                          {asset.uploaded_by_name}
                          {asset.size_bytes > 0 ? ` · ${formatBytes(asset.size_bytes)}` : ""}
                        </span>
                        <button
                          type="button"
                          onClick={() => void downloadContentAsset(asset)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#8D996E] hover:bg-[#A6B285] text-[#151D14] text-xs font-semibold cursor-pointer shrink-0"
                        >
                          {asset.storage_type === "link" ? (
                            <>
                              <ExternalLink className="w-3.5 h-3.5" /> Abrir
                            </>
                          ) : (
                            <>
                              <Download className="w-3.5 h-3.5" /> Descargar
                            </>
                          )}
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* ===================== TAB 2: CALENDARIO EDITORIAL ===================== */}
          {tab === "calendar" && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => setCalFilter("all")}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer ${
                      calFilter === "all"
                        ? "bg-[#8D996E] text-[#151D14] border-[#8D996E]"
                        : `${surface} ${muted}`
                    }`}
                  >
                    Todas ({calendar.length})
                  </button>
                  {Object.entries(CONTENT_STATUS_LABELS).map(([k, label]) => (
                    <button
                      key={k}
                      type="button"
                      onClick={() => setCalFilter(k)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer ${
                        calFilter === k
                          ? "bg-[#8D996E] text-[#151D14] border-[#8D996E]"
                          : `${surface} ${muted}`
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={() => setShowCalForm(!showCalForm)}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#A45D41] hover:bg-[#bd7356] text-[#F5F2ED] text-xs font-semibold cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  {showCalForm ? "Cerrar" : "Planear publicación"}
                </button>
              </div>

              {showCalForm && (
                <form
                  onSubmit={handleCreateCalendar}
                  className={`rounded-2xl border p-5 space-y-4 ${surface}`}
                >
                  <p className="text-sm font-semibold">Nueva pieza editorial</p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                    <input
                      type="text"
                      required
                      value={calTitle}
                      onChange={(e) => setCalTitle(e.target.value)}
                      placeholder="Ej. Reel experiencia Cena a la Leña"
                      className={`px-3.5 py-2.5 rounded-xl border text-xs ${inputCls}`}
                    />
                    <select
                      value={calPlatform}
                      onChange={(e) => setCalPlatform(e.target.value)}
                      className={`px-3.5 py-2.5 rounded-xl border text-xs ${inputCls}`}
                    >
                      <option value="instagram">Instagram</option>
                      <option value="tiktok">TikTok</option>
                      <option value="facebook">Facebook</option>
                      <option value="airbnb">Airbnb</option>
                      <option value="booking">Booking</option>
                      <option value="whatsapp">Estados WhatsApp</option>
                    </select>
                    <select
                      value={calFormat}
                      onChange={(e) => setCalFormat(e.target.value)}
                      className={`px-3.5 py-2.5 rounded-xl border text-xs ${inputCls}`}
                    >
                      {Object.entries(CONTENT_FORMAT_LABELS).map(([k, v]) => (
                        <option key={k} value={k}>
                          {v}
                        </option>
                      ))}
                    </select>
                    <input
                      type="date"
                      value={calDate}
                      onChange={(e) => setCalDate(e.target.value)}
                      className={`px-3.5 py-2.5 rounded-xl border text-xs ${inputCls}`}
                    />
                    <select
                      value={calAssignee}
                      onChange={(e) => setCalAssignee(e.target.value)}
                      className={`px-3.5 py-2.5 rounded-xl border text-xs ${inputCls}`}
                    >
                      {team.map((m) => (
                        <option key={m.id} value={m.id}>
                          Responsable: {m.name}
                        </option>
                      ))}
                    </select>
                    <select
                      value={calAssetId}
                      onChange={(e) => setCalAssetId(e.target.value)}
                      className={`px-3.5 py-2.5 rounded-xl border text-xs ${inputCls}`}
                    >
                      <option value="">Vincular pieza de bóveda (opcional)</option>
                      {assets.map((a) => (
                        <option key={a.id} value={a.id}>
                          {a.title}
                        </option>
                      ))}
                    </select>
                  </div>
                  <textarea
                    rows={3}
                    value={calCopy}
                    onChange={(e) => setCalCopy(e.target.value)}
                    placeholder="Borrador del copy, guion o llamado a la acción..."
                    className={`w-full px-3.5 py-2.5 rounded-xl border text-xs ${inputCls}`}
                  />
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setShowCalForm(false)}
                      className={`px-4 py-2 rounded-xl border text-xs cursor-pointer ${subSurface}`}
                    >
                      Cancelar
                    </button>
                    <button
                      type="submit"
                      disabled={saving}
                      className="px-4 py-2 rounded-xl bg-[#8D996E] text-[#151D14] text-xs font-semibold cursor-pointer"
                    >
                      {saving ? "Guardando..." : "Guardar en calendario"}
                    </button>
                  </div>
                </form>
              )}

              {filteredCalendar.length === 0 ? (
                <div className={`rounded-2xl border p-10 text-center text-xs ${surface} ${muted}`}>
                  No hay piezas editoriales en esta columna todavía.
                </div>
              ) : (
                <div className="space-y-3">
                  {filteredCalendar.map((item) => (
                    <div
                      key={item.id}
                      className={`rounded-2xl border p-4 sm:p-5 space-y-3 ${surface}`}
                    >
                      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                        <div className="space-y-1 min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-[11px] font-semibold uppercase px-2 py-0.5 rounded-md bg-[#A45D41]/15 text-[#A45D41]">
                              {item.platform}
                            </span>
                            <p className="text-sm font-semibold">{item.title}</p>
                          </div>
                          <p className={`text-xs ${muted}`}>
                            {CONTENT_FORMAT_LABELS[item.format] || item.format}
                            {item.scheduled_date
                              ? ` · Fecha objetivo: ${formatShortDate(item.scheduled_date)}`
                              : ""}
                            {item.assignee_name ? ` · Responsable: ${item.assignee_name}` : ""}
                            {item.asset_title ? ` · Recurso: ${item.asset_title}` : ""}
                          </p>
                        </div>

                        <div className="flex flex-wrap items-center gap-2 shrink-0">
                          {user.canManageUsers && item.status === "revision" && (
                            <button
                              type="button"
                              onClick={() => handleUpdateCalStatus(item.id, "aprobado")}
                              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-semibold cursor-pointer"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" /> Aprobar (Sandra)
                            </button>
                          )}

                          <select
                            value={item.status}
                            onChange={(e) =>
                              handleUpdateCalStatus(
                                item.id,
                                e.target.value as ContentCalendarItem["status"]
                              )
                            }
                            className={`px-3 py-1.5 rounded-lg border text-xs font-medium ${inputCls}`}
                          >
                            {Object.entries(CONTENT_STATUS_LABELS).map(([k, v]) => (
                              <option
                                key={k}
                                value={k}
                                disabled={k === "aprobado" && !user.canManageUsers}
                              >
                                {v}
                              </option>
                            ))}
                          </select>

                          {user.canManageOperations && (
                            <button
                              type="button"
                              onClick={() => handleDeleteCalendar(item.id)}
                              className="p-1.5 rounded-lg text-red-400 hover:bg-red-500/12 cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </div>

                      {item.copy_text && (
                        <div className={`p-3 rounded-xl border flex items-start justify-between gap-3 ${subSurface}`}>
                          <p className={`text-xs whitespace-pre-wrap leading-relaxed ${muted}`}>
                            {item.copy_text}
                          </p>
                          <button
                            type="button"
                            onClick={() => void handleCopyText(item.id, item.copy_text)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#8D996E]/15 text-[#8D996E] text-[11px] font-semibold cursor-pointer shrink-0"
                          >
                            {copiedId === item.id ? (
                              <>
                                <Check className="w-3 h-3" /> Copiado
                              </>
                            ) : (
                              <>
                                <Copy className="w-3 h-3" /> Copiar
                              </>
                            )}
                          </button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* ===================== TAB 3: COPYS Y HASHTAGS ===================== */}
          {tab === "copys" && (
            <div className="space-y-4">
              {user.canManageOperations && (
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={() => setShowCopyForm(!showCopyForm)}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#A45D41] hover:bg-[#bd7356] text-[#F5F2ED] text-xs font-semibold cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                    {showCopyForm ? "Cerrar" : "Nuevo copy / plantilla"}
                  </button>
                </div>
              )}

              {showCopyForm && user.canManageOperations && (
                <form
                  onSubmit={handleCreateCopy}
                  className={`rounded-2xl border p-5 space-y-3 ${surface}`}
                >
                  <p className="text-sm font-semibold">Nueva plantilla de copy o respuesta rápida</p>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <input
                      type="text"
                      required
                      value={copyTitle}
                      onChange={(e) => setCopyTitle(e.target.value)}
                      placeholder="Título (ej. Respuesta decoración romántica)"
                      className={`px-3.5 py-2.5 rounded-xl border text-xs ${inputCls}`}
                    />
                    <select
                      value={copyCategory}
                      onChange={(e) =>
                        setCopyCategory(e.target.value as ContentCopyItem["category"])
                      }
                      className={`px-3.5 py-2.5 rounded-xl border text-xs ${inputCls}`}
                    >
                      <option value="caption">Caption Redes</option>
                      <option value="hashtags">Set de Hashtags</option>
                      <option value="whatsapp">Respuesta WhatsApp / DM</option>
                      <option value="historia">Guion Story / Reel</option>
                      <option value="marca">Frase de Marca</option>
                    </select>
                    <select
                      value={copyLang}
                      onChange={(e) =>
                        setCopyLang(e.target.value as ContentCopyItem["lang"])
                      }
                      className={`px-3.5 py-2.5 rounded-xl border text-xs ${inputCls}`}
                    >
                      <option value="es">Español</option>
                      <option value="en">Inglés</option>
                      <option value="bilingue">Bilingüe</option>
                    </select>
                  </div>
                  <textarea
                    rows={4}
                    required
                    value={copyBody}
                    onChange={(e) => setCopyBody(e.target.value)}
                    placeholder="Escribe el texto listo para copiar y pegar..."
                    className={`w-full px-3.5 py-2.5 rounded-xl border text-xs ${inputCls}`}
                  />
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setShowCopyForm(false)}
                      className={`px-4 py-2 rounded-xl border text-xs cursor-pointer ${subSurface}`}
                    >
                      Cancelar
                    </button>
                    <button
                      type="submit"
                      disabled={saving}
                      className="px-4 py-2 rounded-xl bg-[#8D996E] text-[#151D14] text-xs font-semibold cursor-pointer"
                    >
                      Guardar plantilla
                    </button>
                  </div>
                </form>
              )}

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {copys.map((c) => (
                  <div
                    key={c.id}
                    className={`rounded-2xl border p-5 flex flex-col justify-between gap-4 ${surface}`}
                  >
                    <div className="space-y-2">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="text-sm font-semibold">{c.title}</p>
                          <div className="flex items-center gap-1.5 mt-1">
                            <span className="text-[10px] font-semibold uppercase px-2 py-0.5 rounded-md bg-[#8D996E]/15 text-[#8D996E]">
                              {c.category}
                            </span>
                            <span className={`text-[10px] uppercase px-2 py-0.5 rounded-md border ${subSurface} ${muted}`}>
                              {c.lang}
                            </span>
                          </div>
                        </div>
                        {user.canManageOperations && (
                          <button
                            type="button"
                            onClick={() => handleDeleteCopy(c.id)}
                            className="p-1.5 rounded-lg text-red-400 hover:bg-red-500/12 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                      <p className={`text-xs whitespace-pre-wrap leading-relaxed ${muted}`}>
                        {c.body}
                      </p>
                    </div>

                    <div className="pt-2 border-t border-[#8D996E]/12 flex justify-end">
                      <button
                        type="button"
                        onClick={() => void handleCopyText(c.id, c.body)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#8D996E] hover:bg-[#A6B285] text-[#151D14] text-xs font-semibold cursor-pointer"
                      >
                        {copiedId === c.id ? (
                          <>
                            <Check className="w-3.5 h-3.5" /> ¡Copiado!
                          </>
                        ) : (
                          <>
                            <Copy className="w-3.5 h-3.5" /> Copiar texto
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
