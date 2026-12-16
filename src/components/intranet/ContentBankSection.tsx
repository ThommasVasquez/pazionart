"use client";

import { useEffect, useState } from "react";
import {
  Calendar,
  Check,
  ChevronRight,
  Folder,
  FolderInput,
  FolderPlus,
  HardDrive,
  Home,
  Pencil,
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
  Link2Off,
  X,
} from "lucide-react";
import {
  CONTENT_FORMAT_LABELS,
  CONTENT_MOOD_LABELS,
  CONTENT_SPACE_LABELS,
  CONTENT_STATUS_LABELS,
  contentUploadLink,
  downloadContentAsset,
  uploadContentFileChunked,
  fetchContentAssetBlobUrl,
  formatBytes,
  formatShortDate,
  getTodayBogota,
  intranetFetch,
  type ContentAssetItem,
  type ContentCalendarItem,
  type ContentCopyItem,
  type ContentFolderItem,
  type ContentStorageInfo,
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
  const [folders, setFolders] = useState<ContentFolderItem[]>([]);
  const [currentFolderId, setCurrentFolderId] = useState<string | null>(null);
  const [storage, setStorage] = useState<ContentStorageInfo | null>(null);
  const [showFolderForm, setShowFolderForm] = useState(false);
  const [newFolderName, setNewFolderName] = useState("");
  const [renamingFolderId, setRenamingFolderId] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState("");
  const [copiedLinkId, setCopiedLinkId] = useState<string | null>(null);
  const [uploadProgress, setUploadProgress] = useState<number | null>(null);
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
        folders: ContentFolderItem[];
      }>("/api/content/overview");
      setAssets(res.assets || []);
      setCalendar(res.calendar || []);
      setCopys(res.copys || []);
      setFolders(res.folders || []);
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
          folders: ContentFolderItem[];
        }>("/api/content/overview");
        if (active) {
          setAssets(res.assets || []);
          setCalendar(res.calendar || []);
          setCopys(res.copys || []);
          setFolders(res.folders || []);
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

  const reloadStorage = async () => {
    try {
      const res = await intranetFetch<ContentStorageInfo & { ok: boolean }>(
        "/api/content/storage"
      );
      setStorage(res);
    } catch {}
  };

  useEffect(() => {
    let active = true;
    intranetFetch<ContentStorageInfo & { ok: boolean }>("/api/content/storage")
      .then((res) => {
        if (active) setStorage(res);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const handleCreateFolder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newFolderName.trim()) return;
    setError(null);
    try {
      await intranetFetch("/api/content/folders", {
        method: "POST",
        body: JSON.stringify({ name: newFolderName.trim(), parentId: currentFolderId }),
      });
      setNewFolderName("");
      setShowFolderForm(false);
      await reloadContent();
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo crear la carpeta.");
    }
  };

  const patchFolder = async (id: string, body: Record<string, unknown>) => {
    setError(null);
    try {
      await intranetFetch(`/api/content/folders/${encodeURIComponent(id)}`, {
        method: "PATCH",
        body: JSON.stringify(body),
      });
      await reloadContent();
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo actualizar la carpeta.");
    }
  };

  const handleRenameFolder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!renamingFolderId || !renameValue.trim()) return;
    await patchFolder(renamingFolderId, { name: renameValue.trim() });
    setRenamingFolderId(null);
  };

  const handleDeleteFolder = async (folder: ContentFolderItem) => {
    if (
      !window.confirm(
        `¿Eliminar la carpeta "${folder.name}"? No se borra ningún archivo: lo que tenga adentro pasa a la carpeta superior.`
      )
    )
      return;
    setError(null);
    try {
      await intranetFetch(`/api/content/folders/${encodeURIComponent(folder.id)}`, {
        method: "DELETE",
      });
      await reloadContent();
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo eliminar la carpeta.");
    }
  };

  const handleCopyUploadLink = async (folder: ContentFolderItem) => {
    if (!folder.upload_token) return;
    try {
      await navigator.clipboard.writeText(contentUploadLink(folder.upload_token));
      setCopiedLinkId(folder.id);
      setTimeout(() => setCopiedLinkId((cur) => (cur === folder.id ? null : cur)), 2000);
    } catch {}
  };

  const handleMoveAsset = async (assetId: string, folderId: string) => {
    setError(null);
    try {
      await intranetFetch(`/api/content/assets/${encodeURIComponent(assetId)}`, {
        method: "PATCH",
        body: JSON.stringify({ folderId: folderId || null }),
      });
      await reloadContent();
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo mover la pieza.");
    }
  };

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
        setUploadProgress(0);
        await uploadContentFileChunked(assetFile, {
          meta: {
            title: assetTitle.trim(),
            description: assetDesc.trim(),
            space: assetSpace,
            format: assetFormat,
            mood: assetMood,
            tags: assetTags.trim(),
            folderId: currentFolderId,
          },
          onProgress: setUploadProgress,
        });
        void reloadStorage();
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
            folderId: currentFolderId,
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
      setUploadProgress(null);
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
      void reloadStorage();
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

  const searching = search.trim() !== "";
  const folderById = new Map(folders.map((f) => [f.id, f]));
  const breadcrumb: ContentFolderItem[] = [];
  for (
    let cursor = currentFolderId ? folderById.get(currentFolderId) : undefined, depth = 0;
    cursor && depth < 50;
    cursor = cursor.parent_id ? folderById.get(cursor.parent_id) : undefined, depth++
  ) {
    breadcrumb.unshift(cursor);
  }
  const folderPath = (id: string): string => {
    const names: string[] = [];
    for (
      let cursor = folderById.get(id), depth = 0;
      cursor && depth < 50;
      cursor = cursor.parent_id ? folderById.get(cursor.parent_id) : undefined, depth++
    ) {
      names.unshift(cursor.name);
    }
    return names.join(" / ");
  };
  const folderOptions = folders
    .map((f) => ({ id: f.id, label: folderPath(f.id) }))
    .sort((a, b) => a.label.localeCompare(b.label, "es"));
  const subfolders = searching
    ? []
    : folders.filter((f) => (f.parent_id ?? null) === currentFolderId);
  // Cuenta piezas por carpeta (incluye subcarpetas) para las tarjetas.
  const countInFolder = (id: string): number => {
    const ids = new Set<string>([id]);
    let grew = true;
    while (grew) {
      grew = false;
      for (const f of folders) {
        if (f.parent_id && ids.has(f.parent_id) && !ids.has(f.id)) {
          ids.add(f.id);
          grew = true;
        }
      }
    }
    return assets.filter((a) => a.folder_id && ids.has(a.folder_id)).length;
  };

  const filteredAssets = assets.filter((a) => {
    // Sin búsqueda se ve solo la carpeta abierta; buscando, todo el banco.
    if (!searching && (a.folder_id ?? null) !== currentFolderId) return false;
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
          {storage && (
            <div className="mt-3 max-w-sm space-y-1" title={`${storage.objectCount} archivos en el almacenamiento de la intranet`}>
              <div className={`flex items-center justify-between gap-2 text-[11px] ${muted}`}>
                <span className="inline-flex items-center gap-1.5">
                  <HardDrive className="w-3.5 h-3.5 text-[#8D996E]" />
                  {formatBytes(storage.usedBytes)} usados de {formatBytes(storage.freeTierBytes)} gratis
                </span>
                <span>
                  {Math.max(0, (storage.usedBytes / storage.freeTierBytes) * 100) < 0.1
                    ? "<0,1 %"
                    : `${((storage.usedBytes / storage.freeTierBytes) * 100).toFixed(1).replace(".", ",")} %`}
                </span>
              </div>
              <div className={`h-1.5 rounded-full overflow-hidden ${isLight ? "bg-[#1A2219]/10" : "bg-[#151D14]"}`}>
                <div
                  className="h-full bg-[#8D996E]"
                  style={{ width: `${Math.min(100, Math.max(1, (storage.usedBytes / storage.freeTierBytes) * 100))}%` }}
                />
              </div>
            </div>
          )}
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
                  <div className="flex flex-wrap gap-2 self-start lg:self-auto">
                    <button
                      type="button"
                      onClick={() => setShowFolderForm(!showFolderForm)}
                      className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl border text-xs font-semibold cursor-pointer ${surface}`}
                    >
                      <FolderPlus className="w-4 h-4 text-[#8D996E]" />
                      Nueva carpeta
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowAssetForm(!showAssetForm)}
                      className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#A45D41] hover:bg-[#bd7356] text-[#F5F2ED] text-xs font-semibold cursor-pointer"
                    >
                      {showAssetForm ? <X className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
                      {showAssetForm ? "Cerrar" : "Subir material"}
                    </button>
                  </div>
                )}
              </div>

              {/* Ruta de carpetas */}
              {searching ? (
                <p className={`text-xs ${muted}`}>Buscando en todas las carpetas del banco.</p>
              ) : (
                <nav aria-label="Carpetas" className="flex flex-wrap items-center gap-1 text-xs">
                  <button
                    type="button"
                    onClick={() => setCurrentFolderId(null)}
                    className={`inline-flex items-center gap-1.5 px-2 py-1 rounded-lg cursor-pointer hover:bg-[#8D996E]/12 ${
                      currentFolderId === null ? "font-semibold" : muted
                    }`}
                  >
                    <Home className="w-3.5 h-3.5" /> Banco
                  </button>
                  {breadcrumb.map((f, i) => (
                    <span key={f.id} className="inline-flex items-center gap-1">
                      <ChevronRight className={`w-3.5 h-3.5 ${muted}`} />
                      <button
                        type="button"
                        onClick={() => setCurrentFolderId(f.id)}
                        aria-current={i === breadcrumb.length - 1 ? "page" : undefined}
                        className={`px-2 py-1 rounded-lg cursor-pointer hover:bg-[#8D996E]/12 ${
                          i === breadcrumb.length - 1 ? "font-semibold" : muted
                        }`}
                      >
                        {f.name}
                      </button>
                    </span>
                  ))}
                </nav>
              )}

              {showFolderForm && user.canManageLibrary && (
                <form
                  onSubmit={handleCreateFolder}
                  className={`rounded-2xl border p-4 flex flex-col sm:flex-row gap-2 sm:items-center ${surface}`}
                >
                  <FolderPlus className="w-4 h-4 text-[#8D996E] shrink-0 hidden sm:block" />
                  <input
                    type="text"
                    autoFocus
                    required
                    maxLength={80}
                    value={newFolderName}
                    onChange={(e) => setNewFolderName(e.target.value)}
                    placeholder={
                      breadcrumb.length
                        ? `Nueva carpeta dentro de "${breadcrumb[breadcrumb.length - 1].name}"`
                        : "Nombre de la carpeta (ej. Navidad 2026)"
                    }
                    className={`flex-1 px-3.5 py-2.5 rounded-xl border text-xs ${inputCls}`}
                  />
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => setShowFolderForm(false)}
                      className={`px-4 py-2 rounded-xl border text-xs cursor-pointer ${subSurface}`}
                    >
                      Cancelar
                    </button>
                    <button
                      type="submit"
                      className="px-4 py-2 rounded-xl bg-[#8D996E] text-[#151D14] text-xs font-semibold cursor-pointer"
                    >
                      Crear carpeta
                    </button>
                  </div>
                </form>
              )}

              {subfolders.length > 0 && (
                <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3">
                  {subfolders.map((folder) => {
                    const linkOn = folder.upload_enabled === 1 && !!folder.upload_token;
                    return (
                      <div key={folder.id} className={`rounded-2xl border p-4 space-y-3 ${surface}`}>
                        <div className="flex items-start justify-between gap-2">
                          {renamingFolderId === folder.id ? (
                            <form onSubmit={handleRenameFolder} className="flex-1 flex gap-1.5">
                              <input
                                type="text"
                                autoFocus
                                required
                                maxLength={80}
                                value={renameValue}
                                onChange={(e) => setRenameValue(e.target.value)}
                                onKeyDown={(e) => {
                                  if (e.key === "Escape") setRenamingFolderId(null);
                                }}
                                className={`flex-1 min-w-0 px-2.5 py-1.5 rounded-lg border text-xs ${inputCls}`}
                              />
                              <button
                                type="submit"
                                aria-label="Guardar nombre"
                                className="p-1.5 rounded-lg bg-[#8D996E] text-[#151D14] cursor-pointer"
                              >
                                <Check className="w-3.5 h-3.5" />
                              </button>
                            </form>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setCurrentFolderId(folder.id)}
                              className="flex items-center gap-2.5 min-w-0 text-left cursor-pointer group"
                            >
                              <Folder className="w-8 h-8 shrink-0 text-[#8D996E]" fill="currentColor" fillOpacity={0.18} />
                              <span className="min-w-0">
                                <span className="block text-sm font-semibold truncate group-hover:underline">
                                  {folder.name}
                                </span>
                                <span className={`block text-[11px] ${muted}`}>
                                  {countInFolder(folder.id)} pieza{countInFolder(folder.id) === 1 ? "" : "s"}
                                </span>
                              </span>
                            </button>
                          )}
                          {user.canManageLibrary && renamingFolderId !== folder.id && (
                            <div className="flex items-center gap-1 shrink-0">
                              <button
                                type="button"
                                onClick={() => {
                                  setRenamingFolderId(folder.id);
                                  setRenameValue(folder.name);
                                }}
                                title="Renombrar"
                                aria-label={`Renombrar ${folder.name}`}
                                className={`p-1 rounded-md cursor-pointer ${muted} hover:text-current`}
                              >
                                <Pencil className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => void handleDeleteFolder(folder)}
                                title="Eliminar carpeta"
                                aria-label={`Eliminar ${folder.name}`}
                                className="p-1 rounded-md text-red-400 hover:bg-red-500/12 cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          )}
                        </div>

                        {user.canManageLibrary && (
                          <div className={`rounded-xl border p-2.5 space-y-2 ${subSurface}`}>
                            {linkOn ? (
                              <>
                                <p className="text-[11px] font-semibold inline-flex items-center gap-1.5 text-[#8D996E]">
                                  <Link2 className="w-3.5 h-3.5" /> Link público de subida activo
                                </p>
                                <div className="flex flex-wrap gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() => void handleCopyUploadLink(folder)}
                                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#8D996E] text-[#151D14] text-[11px] font-semibold cursor-pointer"
                                  >
                                    {copiedLinkId === folder.id ? (
                                      <>
                                        <CheckCircle2 className="w-3.5 h-3.5" /> Copiado
                                      </>
                                    ) : (
                                      <>
                                        <Copy className="w-3.5 h-3.5" /> Copiar link
                                      </>
                                    )}
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      if (window.confirm("¿Crear un link nuevo? El link anterior dejará de funcionar."))
                                        void patchFolder(folder.id, { uploadLink: "regenerate" });
                                    }}
                                    className={`px-2.5 py-1.5 rounded-lg border text-[11px] cursor-pointer ${surface}`}
                                  >
                                    Cambiar link
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => void patchFolder(folder.id, { uploadLink: "disable" })}
                                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] text-red-400 hover:bg-red-500/12 cursor-pointer"
                                  >
                                    <Link2Off className="w-3.5 h-3.5" /> Desactivar
                                  </button>
                                </div>
                              </>
                            ) : (
                              <button
                                type="button"
                                onClick={() => void patchFolder(folder.id, { uploadLink: "enable" })}
                                className={`inline-flex items-center gap-1.5 text-[11px] font-semibold cursor-pointer ${muted} hover:text-[#8D996E]`}
                              >
                                <Link2 className="w-3.5 h-3.5" /> Crear link público para que cualquiera suba aquí
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}

              {showAssetForm && user.canManageLibrary && (
                <form
                  onSubmit={handleUploadAsset}
                  className={`rounded-2xl border p-5 space-y-4 ${surface}`}
                >
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <p className="text-sm font-semibold">
                      Agregar pieza {breadcrumb.length ? `a "${breadcrumb[breadcrumb.length - 1].name}"` : "al banco creativo"}
                    </p>
                    <div className={`inline-flex p-1 rounded-xl border ${subSurface}`}>
                      <button
                        type="button"
                        onClick={() => setAssetMode("file")}
                        className={`px-3 py-1 rounded-lg text-xs font-semibold cursor-pointer ${
                          assetMode === "file" ? "bg-[#8D996E] text-[#151D14]" : muted
                        }`}
                      >
                        Archivo (hasta 2 GB)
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
                      {saving
                        ? uploadProgress !== null
                          ? `Subiendo… ${Math.round(uploadProgress * 100)} %`
                          : "Subiendo..."
                        : "Guardar pieza"}
                    </button>
                  </div>
                </form>
              )}

              {filteredAssets.length === 0 ? (
                <div className={`rounded-2xl border p-10 text-center text-xs ${surface} ${muted}`}>
                  <Sparkles className="w-6 h-6 mx-auto mb-2 opacity-60" />
                  {searching || spaceFilter !== "all" || formatFilter !== "all"
                    ? "Ninguna pieza coincide con este filtro."
                    : currentFolderId
                      ? "Esta carpeta está vacía. Sube material aquí o comparte su link público."
                      : "Aún no hay piezas sueltas en el banco. Sube tus primeras fotos, Reels o enlaces de Canva."}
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

                          {searching && asset.folder_id && folderById.has(asset.folder_id) && (
                            <p className={`text-[11px] inline-flex items-center gap-1 ${muted}`}>
                              <Folder className="w-3 h-3" /> {folderPath(asset.folder_id)}
                            </p>
                          )}

                          {user.canManageLibrary && folders.length > 0 && (
                            <label className={`flex items-center gap-1.5 text-[11px] ${muted}`}>
                              <FolderInput className="w-3.5 h-3.5 shrink-0" />
                              <span className="sr-only">Mover a carpeta</span>
                              <select
                                value={asset.folder_id ?? ""}
                                onChange={(e) => void handleMoveAsset(asset.id, e.target.value)}
                                className={`flex-1 min-w-0 px-2 py-1 rounded-lg border text-[11px] ${inputCls}`}
                              >
                                <option value="">Banco (sin carpeta)</option>
                                {folderOptions.map((f) => (
                                  <option key={f.id} value={f.id}>
                                    {f.label}
                                  </option>
                                ))}
                              </select>
                            </label>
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
                      placeholder="Ej. Reel experiencia en Restaurante Pazionart"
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
