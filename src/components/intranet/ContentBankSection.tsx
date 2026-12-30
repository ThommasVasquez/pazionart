"use client";

import Bold from "./Bold";
import { useEffect, useState } from "react";
import {
  Calendar,
  Check,
  CheckSquare,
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
  Eye,
  Hash,
  KeyRound,
  Link2,
  Loader2,
  Lock,
  LockOpen,
  Plus,
  Search,
  Sparkles,
  Square,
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
  fetchContentAssetBlob,
  contentPreviewType,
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
import { dropThumbs, saveThumbFromFile } from "@/lib/contentThumbs";
import ContentAssetPreview from "./ContentAssetPreview";
import ContentThumb from "./ContentThumb";
import FolderPassword from "./FolderPassword";

interface ContentBankSectionProps {
  user: PazionartUser;
  team: TeamMember[];
  isLight: boolean;
}

type ContentTab = "vault" | "calendar" | "copys";

function AssetThumbnail({
  asset,
  isLight,
  onOpen,
}: {
  asset: ContentAssetItem;
  isLight: boolean;
  onOpen: () => void;
}) {
  // El audio conserva su reproductor en la tarjeta; se abre en el visor con el botón «Ver».
  if (contentPreviewType(asset).kind === "audio") return <AudioCard asset={asset} isLight={isLight} />;
  return (
    <button
      type="button"
      onClick={onOpen}
      aria-label={`Ver ${asset.title}`}
      className="block w-full h-56 cursor-zoom-in focus-visible:outline-2 focus-visible:outline-[#8D996E] focus-visible:-outline-offset-2"
    >
      <ContentThumb asset={asset} isLight={isLight} />
    </button>
  );
}

function AudioCard({ asset, isLight }: { asset: ContentAssetItem; isLight: boolean }) {
  const [blobUrl, setBlobUrl] = useState<string | null>(null);
  const { mime } = contentPreviewType(asset);

  useEffect(() => {
    let active = true;
    let created: string | null = null;
    (async () => {
      try {
        const raw = await fetchContentAssetBlob(asset.id);
        const url = URL.createObjectURL(raw.type === mime ? raw : new Blob([raw], { type: mime }));
        created = url;
        if (active) setBlobUrl(url);
        else URL.revokeObjectURL(url);
      } catch {}
    })();
    return () => {
      active = false;
      if (created) URL.revokeObjectURL(created);
    };
  }, [asset.id, mime]);

  return (
    <div className={`h-56 w-full p-4 flex flex-col items-center justify-center gap-3 ${isLight ? "bg-[#F1EDE4]" : "bg-[#151D14]"}`}>
      <Volume2 className="w-7 h-7 text-[#A45D41]" />
      {blobUrl ? (
        <audio src={blobUrl} controls className="w-full h-9" />
      ) : (
        <span className="text-xs opacity-60">Audio / Jingle</span>
      )}
    </div>
  );
}

export default function ContentBankSection({
  user,
  team,
  isLight,
}: ContentBankSectionProps) {
  const [tab, setTab] = useState<ContentTab>("vault");
  const [previewId, setPreviewId] = useState<string | null>(null);
  const [assets, setAssets] = useState<ContentAssetItem[]>([]);
  const [calendar, setCalendar] = useState<ContentCalendarItem[]>([]);
  const [copys, setCopys] = useState<ContentCopyItem[]>([]);
  const [folders, setFolders] = useState<ContentFolderItem[]>([]);
  const [openFolderId, setCurrentFolderId] = useState<string | null>(null);
  // Una carpeta que se cerró (o venció su apertura) deja de estar abierta.
  const currentFolderId = folders.some((f) => f.id === openFolderId && !f.locked) ? openFolderId : null;
  const [passwordFor, setPasswordFor] = useState<string | null>(null);
  const [storage, setStorage] = useState<ContentStorageInfo | null>(null);
  const [showFolderForm, setShowFolderForm] = useState(false);
  const [newFolderName, setNewFolderName] = useState("");
  const [newFolderParentId, setNewFolderParentId] = useState("");
  const [renamingFolderId, setRenamingFolderId] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState("");
  const [copiedLinkId, setCopiedLinkId] = useState<string | null>(null);
  const [uploadState, setUploadState] = useState<{
    index: number;
    total: number;
    fileName: string;
    progress: number;
  } | null>(null);
  const [dragOver, setDragOver] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  // Selección múltiple en la bóveda
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [bulkMoveTarget, setBulkMoveTarget] = useState<string>("");
  const [bulkBusy, setBulkBusy] = useState(false);

  // Filtros bóveda
  const [spaceFilter, setSpaceFilter] = useState("all");
  const [formatFilter, setFormatFilter] = useState("all");
  const [search, setSearch] = useState("");

  // Form subir pieza(s) a bóveda
  const [showAssetForm, setShowAssetForm] = useState(false);
  const [assetMode, setAssetMode] = useState<"file" | "link">("file");
  const [assetTitle, setAssetTitle] = useState("");
  const [assetDesc, setAssetDesc] = useState("");
  const [assetSpace, setAssetSpace] = useState("susurros");
  const [assetFormat, setAssetFormat] = useState("reel_9_16");
  const [assetMood, setAssetMood] = useState("romantico");
  const [assetTags, setAssetTags] = useState("");
  const [assetFiles, setAssetFiles] = useState<File[]>([]);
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
      dropThumbs(new Set((res.assets || []).map((a) => a.id)));
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Error cargando la biblioteca de contenido."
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
              : "Error cargando la biblioteca de contenido."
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

  // Al salir de la Biblioteca no quedan miniaturas en memoria.
  useEffect(() => () => dropThumbs(), []);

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

  const openCreateFolderForm = (parentId: string | null) => {
    setNewFolderParentId(parentId || "");
    setNewFolderName("");
    setShowFolderForm(true);
  };

  const handleCreateFolder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newFolderName.trim()) return;
    setError(null);
    const parentId = newFolderParentId || null;
    try {
      await intranetFetch("/api/content/folders", {
        method: "POST",
        body: JSON.stringify({ name: newFolderName.trim(), parentId }),
      });
      const createdName = newFolderName.trim();
      setNewFolderName("");
      setShowFolderForm(false);
      await reloadContent();
      flashNotice(
        parentId
          ? `Subcarpeta "${createdName}" creada.`
          : `Carpeta "${createdName}" creada.`
      );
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

  const handleLockFolder = async (folder: ContentFolderItem) => {
    setError(null);
    try {
      await intranetFetch(`/api/content/folders/${encodeURIComponent(folder.id)}/lock`, { method: "POST" });
      await reloadContent();
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo actualizar la carpeta.");
    }
  };

  const handlePasswordDone = async (folder: ContentFolderItem, what: "opened" | "saved" | "removed") => {
    await reloadContent();
    setPasswordFor(null);
    if (what === "opened") setCurrentFolderId(folder.id);
    else flashNotice(what === "saved" ? `"${folder.name}" quedó con contraseña.` : `"${folder.name}" ya no tiene contraseña.`);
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

  const flashNotice = (msg: string) => {
    setNotice(msg);
    setTimeout(() => setNotice((cur) => (cur === msg ? null : cur)), 4000);
  };

  const appendSelectedFiles = (list: FileList | File[] | null) => {
    if (!list || list.length === 0) return;
    const incoming = Array.from(list);
    setAssetFiles((prev) => {
      const seen = new Set(prev.map((f) => `${f.name}::${f.size}::${f.lastModified}`));
      const next = [...prev];
      for (const f of incoming) {
        const sig = `${f.name}::${f.size}::${f.lastModified}`;
        if (!seen.has(sig)) {
          seen.add(sig);
          next.push(f);
        }
      }
      return next;
    });
  };

  const removeQueuedFile = (idx: number) => {
    setAssetFiles((prev) => prev.filter((_, i) => i !== idx));
  };

  const cleanFileTitle = (name: string) => name.replace(/\.[^.]+$/, "").replace(/[_-]+/g, " ").trim() || name;

  const handleUploadAsset = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      if (assetMode === "file") {
        if (assetFiles.length === 0) throw new Error("Selecciona uno o varios archivos para subir.");
        const total = assetFiles.length;
        const baseTitle = assetTitle.trim();
        const failed: string[] = [];
        let uploaded = 0;

        for (let i = 0; i < total; i++) {
          const file = assetFiles[i];
          const computedTitle =
            total === 1
              ? baseTitle || cleanFileTitle(file.name)
              : baseTitle
                ? `${baseTitle} · ${cleanFileTitle(file.name)}`
                : cleanFileTitle(file.name);
          setUploadState({ index: i + 1, total, fileName: file.name, progress: 0 });
          try {
            const newId = await uploadContentFileChunked(file, {
              meta: {
                title: computedTitle,
                description: assetDesc.trim(),
                space: assetSpace,
                format: assetFormat,
                mood: assetMood,
                tags: assetTags.trim(),
                folderId: currentFolderId,
              },
              onProgress: (p) =>
                setUploadState({ index: i + 1, total, fileName: file.name, progress: p }),
            });
            uploaded += 1;
            await saveThumbFromFile(newId, file);
          } catch (err) {
            failed.push(`${file.name}: ${err instanceof Error ? err.message : "error"}`);
          }
        }

        void reloadStorage();
        await reloadContent();

        if (failed.length === 0) {
          setAssetTitle("");
          setAssetDesc("");
          setAssetTags("");
          setAssetFiles([]);
          setShowAssetForm(false);
          flashNotice(
            uploaded === 1
              ? "1 archivo subido a la Biblioteca de contenido."
              : `${uploaded} archivos subidos a la Biblioteca de contenido.`
          );
        } else {
          // Mantener solo los que fallaron en la cola para reintentar
          const failedNames = new Set(failed.map((f) => f.split(":")[0]));
          setAssetFiles((prev) => prev.filter((f) => failedNames.has(f.name)));
          setError(
            `Se subieron ${uploaded} de ${total}. Con error: ${failed.slice(0, 3).join(" | ")}${
              failed.length > 3 ? ` (+${failed.length - 3} más)` : ""
            }`
          );
        }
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
        setAssetTitle("");
        setAssetDesc("");
        setAssetTags("");
        setAssetExternalUrl("");
        setShowAssetForm(false);
        await reloadContent();
        flashNotice("Enlace guardado en la Biblioteca de contenido.");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo subir la pieza.");
    } finally {
      setSaving(false);
      setUploadState(null);
    }
  };

  const toggleSelectAsset = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const handleBulkMove = async (ids: string[], targetFolderId: string) => {
    if (ids.length === 0) return;
    setBulkBusy(true);
    setError(null);
    try {
      await Promise.all(
        ids.map((id) =>
          intranetFetch(`/api/content/assets/${encodeURIComponent(id)}`, {
            method: "PATCH",
            body: JSON.stringify({ folderId: targetFolderId || null }),
          })
        )
      );
      const count = ids.length;
      setSelectedIds((prev) => prev.filter((id) => !ids.includes(id)));
      setBulkMoveTarget("");
      await reloadContent();
      flashNotice(`${count} archivo${count === 1 ? "" : "s"} movido${count === 1 ? "" : "s"}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudieron mover los archivos.");
    } finally {
      setBulkBusy(false);
    }
  };

  const handleBulkFeatured = async (ids: string[], featured: boolean) => {
    if (ids.length === 0) return;
    setBulkBusy(true);
    setError(null);
    try {
      await Promise.all(
        ids.map((id) =>
          intranetFetch(`/api/content/assets/${encodeURIComponent(id)}`, {
            method: "PATCH",
            body: JSON.stringify({ featured }),
          })
        )
      );
      const count = ids.length;
      setSelectedIds((prev) => prev.filter((id) => !ids.includes(id)));
      await reloadContent();
      flashNotice(
        featured
          ? `${count} pieza${count === 1 ? "" : "s"} destacada${count === 1 ? "" : "s"}.`
          : `Destacado quitado a ${count} pieza${count === 1 ? "" : "s"}.`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo actualizar el destacado.");
    } finally {
      setBulkBusy(false);
    }
  };

  const handleBulkDownload = async (selectedList: ContentAssetItem[]) => {
    if (selectedList.length === 0) return;
    setBulkBusy(true);
    setError(null);
    try {
      for (let i = 0; i < selectedList.length; i++) {
        await downloadContentAsset(selectedList[i]);
        if (i < selectedList.length - 1) {
          await new Promise((r) => setTimeout(r, 350));
        }
      }
      flashNotice(`Descargando ${selectedList.length} archivo${selectedList.length === 1 ? "" : "s"}...`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudieron descargar todos los archivos.");
    } finally {
      setBulkBusy(false);
    }
  };

  const handleBulkDelete = async (ids: string[]) => {
    if (ids.length === 0) return;
    if (
      !window.confirm(
        `¿Eliminar ${ids.length} archivo${ids.length === 1 ? "" : "s"} seleccionado${ids.length === 1 ? "" : "s"}? Esta acción no se puede deshacer.`
      )
    )
      return;
    setBulkBusy(true);
    setError(null);
    try {
      await Promise.all(
        ids.map((id) =>
          intranetFetch(`/api/content/assets/${encodeURIComponent(id)}`, {
            method: "DELETE",
          })
        )
      );
      const count = ids.length;
      setSelectedIds((prev) => prev.filter((id) => !ids.includes(id)));
      await reloadContent();
      void reloadStorage();
      flashNotice(`${count} archivo${count === 1 ? "" : "s"} eliminado${count === 1 ? "" : "s"}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudieron eliminar los archivos.");
    } finally {
      setBulkBusy(false);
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
    .filter((f) => !f.locked)
    .map((f) => ({ id: f.id, label: folderPath(f.id) }))
    .sort((a, b) => a.label.localeCompare(b.label, "es"));
  const subfolders = searching
    ? []
    : folders.filter((f) => (f.parent_id ?? null) === currentFolderId);
  // Cuenta piezas por carpeta (incluye subcarpetas) para las tarjetas.
  const assetsInFolder = (id: string): ContentAssetItem[] => {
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
    return assets.filter((a) => a.folder_id && ids.has(a.folder_id));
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
          <h1 className="text-3xl sm:text-4xl">Biblioteca de contenido</h1>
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

        <div className={`inline-flex flex-wrap max-w-full p-1 rounded-xl border self-start ${surface}`}>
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
      {notice && (
        <div className="p-3 rounded-xl bg-emerald-500/12 border border-emerald-500/25 text-xs text-emerald-500">
          {notice}
        </div>
      )}

      {loading ? (
        <div className="py-14 flex items-center justify-center gap-2 text-xs">
          <Loader2 className="w-4 h-4 animate-spin text-[#8D996E]" />
          <span className={muted}>Abriendo biblioteca de contenido...</span>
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
                      onClick={() =>
                        showFolderForm
                          ? setShowFolderForm(false)
                          : openCreateFolderForm(currentFolderId)
                      }
                      className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl border text-xs font-semibold cursor-pointer ${surface}`}
                    >
                      <FolderPlus className="w-4 h-4 text-[#8D996E]" />
                      {currentFolderId ? "Nueva subcarpeta" : "Nueva carpeta"}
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
                <p className={`text-xs ${muted}`}>Buscando en todas las carpetas de la biblioteca.</p>
              ) : (
                <nav aria-label="Carpetas" className="flex flex-wrap items-center gap-1 text-xs">
                  <button
                    type="button"
                    onClick={() => setCurrentFolderId(null)}
                    className={`inline-flex items-center gap-1.5 px-2 py-1 rounded-lg cursor-pointer hover:bg-[#8D996E]/12 ${
                      currentFolderId === null ? "font-semibold" : muted
                    }`}
                  >
                    <Home className="w-3.5 h-3.5" /> Biblioteca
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
                  className={`rounded-2xl border p-4 space-y-3 ${surface}`}
                >
                  <div className="flex flex-col sm:flex-row gap-2 sm:items-center">
                    <FolderPlus className="w-4 h-4 text-[#8D996E] shrink-0 hidden sm:block" />
                    <input
                      type="text"
                      autoFocus
                      required
                      maxLength={80}
                      value={newFolderName}
                      onChange={(e) => setNewFolderName(e.target.value)}
                      placeholder={
                        newFolderParentId && folderById.has(newFolderParentId)
                          ? `Nombre de la subcarpeta dentro de "${folderPath(newFolderParentId)}"`
                          : "Nombre de la carpeta (ej. Navidad 2026)"
                      }
                      className={`flex-1 px-3.5 py-2.5 rounded-xl border text-xs ${inputCls}`}
                    />
                    {folders.length > 0 && (
                      <select
                        value={newFolderParentId}
                        onChange={(e) => setNewFolderParentId(e.target.value)}
                        aria-label="Carpeta padre"
                        className={`sm:max-w-[260px] px-3 py-2.5 rounded-xl border text-xs ${inputCls}`}
                      >
                        <option value="">Ubicación: Biblioteca (principal)</option>
                        {folderOptions.map((f) => (
                          <option key={f.id} value={f.id}>
                            Dentro de: {f.label}
                          </option>
                        ))}
                      </select>
                    )}
                    <div className="flex gap-2 shrink-0">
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
                        {newFolderParentId ? "Crear subcarpeta" : "Crear carpeta"}
                      </button>
                    </div>
                  </div>
                </form>
              )}

              {subfolders.length > 0 && (
                <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3">
                  {subfolders.map((folder) => {
                    const linkOn = folder.upload_enabled === 1 && !!folder.upload_token;
                    const childFoldersCount = folders.filter((f) => f.parent_id === folder.id).length;
                    const pieces = assetsInFolder(folder.id);
                    const piecesCount = pieces.length;
                    const FolderIcon = folder.locked ? Lock : Folder;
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
                              onClick={() => (folder.locked ? setPasswordFor(folder.id) : setCurrentFolderId(folder.id))}
                              className="flex items-center gap-2.5 min-w-0 text-left cursor-pointer group"
                            >
                              <FolderIcon className="w-8 h-8 shrink-0 text-[#8D996E]" fill="currentColor" fillOpacity={0.18} />
                              <span className="min-w-0">
                                <span className="block text-sm font-semibold truncate group-hover:underline">
                                  {folder.name}
                                </span>
                                <span className={`block text-[11px] ${muted}`}>
                                  {folder.locked
                                    ? `Con contraseña · ${folder.created_by_name}`
                                    : `${
                                        childFoldersCount > 0
                                          ? `${childFoldersCount} subcarpeta${childFoldersCount === 1 ? "" : "s"} · `
                                          : ""
                                      }${piecesCount} pieza${piecesCount === 1 ? "" : "s"}`}
                                </span>
                                {folder.has_password && !folder.locked && (
                                  <span className="inline-flex items-center gap-1 text-[11px] text-[#A45D41]">
                                    <Lock className="w-3 h-3" /> Con contraseña
                                  </span>
                                )}
                              </span>
                            </button>
                          )}
                          {renamingFolderId !== folder.id && (
                            <div className="flex items-center gap-1 shrink-0">
                              {folder.has_password && !folder.locked && !folder.mine && (
                                <button
                                  type="button"
                                  onClick={() => void handleLockFolder(folder)}
                                  title="Volver a cerrar"
                                  aria-label={`Volver a cerrar ${folder.name}`}
                                  className="p-1 rounded-md cursor-pointer text-[#8D996E] hover:bg-[#8D996E]/15"
                                >
                                  <LockOpen className="w-3.5 h-3.5" />
                                </button>
                              )}
                              {(folder.mine || folder.can_reset) && (
                                <button
                                  type="button"
                                  onClick={() => setPasswordFor(passwordFor === folder.id ? null : folder.id)}
                                  title={folder.has_password ? "Cambiar o quitar la contraseña" : "Poner contraseña"}
                                  aria-label={folder.has_password ? `Cambiar o quitar la contraseña de ${folder.name}` : `Poner contraseña a ${folder.name}`}
                                  className={`p-1 rounded-md cursor-pointer hover:bg-[#8D996E]/15 ${folder.has_password ? "text-[#A45D41]" : "text-[#8D996E]"}`}
                                >
                                  <KeyRound className="w-3.5 h-3.5" />
                                </button>
                              )}
                              {user.canManageLibrary && !folder.locked && (<>
                              <button
                                type="button"
                                onClick={() => openCreateFolderForm(folder.id)}
                                title={`Crear subcarpeta dentro de ${folder.name}`}
                                aria-label={`Crear subcarpeta dentro de ${folder.name}`}
                                className={`p-1 rounded-md cursor-pointer text-[#8D996E] hover:bg-[#8D996E]/15`}
                              >
                                <FolderPlus className="w-3.5 h-3.5" />
                              </button>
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
                              </>)}
                            </div>
                          )}
                        </div>

                        {passwordFor === folder.id && (
                          <FolderPassword
                            folder={folder}
                            mode={folder.locked && !folder.can_reset ? "open" : "set"}
                            inputCls={inputCls}
                            muted={muted}
                            onDone={(what) => void handlePasswordDone(folder, what)}
                            onCancel={() => setPasswordFor(null)}
                          />
                        )}

                        {piecesCount > 0 && (
                          <button
                            type="button"
                            onClick={() => setCurrentFolderId(folder.id)}
                            aria-label={`Abrir ${folder.name}`}
                            className="grid grid-cols-4 gap-1.5 w-full cursor-pointer"
                          >
                            {pieces.slice(0, 4).map((a, i) => (
                              <span key={a.id} className="relative block aspect-square rounded-lg overflow-hidden">
                                <ContentThumb asset={a} small isLight={isLight} />
                                {i === 3 && piecesCount > 4 && (
                                  <span className="absolute inset-0 flex items-center justify-center bg-black/55 text-white text-sm font-semibold">
                                    +{piecesCount - 4}
                                  </span>
                                )}
                              </span>
                            ))}
                          </button>
                        )}

                        {user.canManageLibrary && !folder.locked && (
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
                      Subir uno o varios archivos {breadcrumb.length ? `a "${breadcrumb[breadcrumb.length - 1].name}"` : "a la biblioteca de contenido"}
                    </p>
                    <div className={`inline-flex p-1 rounded-xl border ${subSurface}`}>
                      <button
                        type="button"
                        onClick={() => setAssetMode("file")}
                        className={`px-3 py-1 rounded-lg text-xs font-semibold cursor-pointer ${
                          assetMode === "file" ? "bg-[#8D996E] text-[#151D14]" : muted
                        }`}
                      >
                        Archivos (múltiples · hasta 2 GB c/u)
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
                      placeholder={
                        assetMode === "file" && assetFiles.length > 1
                          ? "Prefijo opcional para todos (o dejar vacío)"
                          : "Título (opcional si subes archivos)"
                      }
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
                    <div className="space-y-2.5">
                      <label
                        onDragOver={(e) => {
                          e.preventDefault();
                          setDragOver(true);
                        }}
                        onDragLeave={() => setDragOver(false)}
                        onDrop={(e) => {
                          e.preventDefault();
                          setDragOver(false);
                          appendSelectedFiles(e.dataTransfer.files);
                        }}
                        className={`flex flex-col items-center justify-center gap-1.5 p-6 rounded-xl border-2 border-dashed cursor-pointer transition-colors ${
                          dragOver
                            ? "border-[#8D996E] bg-[#8D996E]/10"
                            : `hover:border-[#8D996E] ${subSurface}`
                        }`}
                      >
                        <Upload className="w-5 h-5 text-[#8D996E]" />
                        <span className="text-xs font-medium text-center">
                          {assetFiles.length > 0
                            ? `${assetFiles.length} archivo${assetFiles.length === 1 ? "" : "s"} listo${assetFiles.length === 1 ? "" : "s"} (${formatBytes(assetFiles.reduce((s, f) => s + f.size, 0))}) · Haz clic o arrastra para agregar más`
                            : "Selecciona o arrastra uno o varios archivos (fotos HD, Reels, audios o PDF)"}
                        </span>
                        <input
                          type="file"
                          multiple
                          accept="image/*,video/*,audio/*,application/pdf,.zip"
                          className="hidden"
                          onChange={(e) => {
                            appendSelectedFiles(e.target.files);
                            e.currentTarget.value = "";
                          }}
                        />
                      </label>

                      {assetFiles.length > 0 && (
                        <div className={`rounded-xl border p-3 space-y-2 ${subSurface}`}>
                          <div className="flex items-center justify-between text-[11px]">
                            <span className="font-semibold">
                              Cola de subida ({assetFiles.length} archivo{assetFiles.length === 1 ? "" : "s"})
                            </span>
                            {!saving && (
                              <button
                                type="button"
                                onClick={() => setAssetFiles([])}
                                className="text-red-400 hover:underline cursor-pointer"
                              >
                                Quitar todos
                              </button>
                            )}
                          </div>
                          <ul className="max-h-40 overflow-y-auto space-y-1.5 pr-1">
                            {assetFiles.map((f, idx) => (
                              <li
                                key={`${f.name}-${f.size}-${f.lastModified}`}
                                className="flex items-center justify-between gap-2 text-xs px-2.5 py-1.5 rounded-lg bg-black/10"
                              >
                                <span className="truncate font-medium">{f.name}</span>
                                <span className="flex items-center gap-2 shrink-0">
                                  <span className={`text-[11px] ${muted}`}>{formatBytes(f.size)}</span>
                                  {!saving && (
                                    <button
                                      type="button"
                                      onClick={() => removeQueuedFile(idx)}
                                      aria-label={`Quitar ${f.name}`}
                                      className="p-0.5 rounded hover:bg-red-500/15 text-red-400 cursor-pointer"
                                    >
                                      <X className="w-3.5 h-3.5" />
                                    </button>
                                  )}
                                </span>
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}

                      {uploadState && (
                        <div className={`rounded-xl border p-3 space-y-1.5 ${subSurface}`}>
                          <div className="flex items-center justify-between gap-2 text-xs">
                            <span className="truncate font-medium">
                              Subiendo {uploadState.index} de {uploadState.total}: {uploadState.fileName}
                            </span>
                            <span className="font-semibold text-[#8D996E] shrink-0">
                              {Math.round(uploadState.progress * 100)} %
                            </span>
                          </div>
                          <div className="h-1.5 w-full rounded-full bg-current/10 overflow-hidden">
                            <div
                              className="h-full bg-[#8D996E] transition-all duration-150"
                              style={{
                                width: `${Math.min(
                                  100,
                                  Math.round(
                                    ((uploadState.index - 1 + uploadState.progress) /
                                      uploadState.total) *
                                      100
                                  )
                                )}%`,
                              }}
                            />
                          </div>
                        </div>
                      )}
                    </div>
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
                      disabled={saving}
                      onClick={() => setShowAssetForm(false)}
                      className={`px-4 py-2 rounded-xl border text-xs cursor-pointer disabled:opacity-50 ${subSurface}`}
                    >
                      Cancelar
                    </button>
                    <button
                      type="submit"
                      disabled={saving || (assetMode === "file" && assetFiles.length === 0)}
                      className="px-4 py-2 rounded-xl bg-[#8D996E] text-[#151D14] text-xs font-semibold cursor-pointer disabled:opacity-50"
                    >
                      {saving
                        ? uploadState
                          ? `Subiendo ${uploadState.index}/${uploadState.total} (${Math.round(uploadState.progress * 100)} %)`
                          : "Subiendo..."
                        : assetMode === "file" && assetFiles.length > 1
                          ? `Subir ${assetFiles.length} archivos`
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
                      : "Aún no hay piezas sueltas en la biblioteca. Sube tus primeras fotos, Reels o enlaces de Canva."}
                </div>
              ) : (() => {
                const visibleIds = new Set(filteredAssets.map((a) => a.id));
                const activeSelectedIds = selectedIds.filter((id) => visibleIds.has(id));
                const selectedAssets = filteredAssets.filter((a) => activeSelectedIds.includes(a.id));
                const allSelected =
                  filteredAssets.length > 0 && activeSelectedIds.length === filteredAssets.length;

                return (
                  <div className="space-y-3">
                    {/* Barra de selección múltiple */}
                    <div
                      className={`rounded-2xl border px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2.5 ${
                        activeSelectedIds.length > 0
                          ? "border-[#8D996E]/60 bg-[#8D996E]/10"
                          : surface
                      }`}
                    >
                      <div className="flex items-center gap-2.5 text-xs">
                        <button
                          type="button"
                          onClick={() =>
                            setSelectedIds(
                              allSelected ? [] : filteredAssets.map((a) => a.id)
                            )
                          }
                          className="inline-flex items-center gap-1.5 font-semibold cursor-pointer hover:text-[#8D996E]"
                        >
                          {allSelected ? (
                            <CheckSquare className="w-4 h-4 text-[#8D996E]" />
                          ) : (
                            <Square className={`w-4 h-4 ${muted}`} />
                          )}
                          <span>
                            {allSelected
                              ? "Quitar selección"
                              : `Seleccionar todos (${filteredAssets.length})`}
                          </span>
                        </button>

                        {activeSelectedIds.length > 0 && (
                          <>
                            <span className={`text-[11px] font-semibold text-[#8D996E]`}>
                              · {activeSelectedIds.length} seleccionado{activeSelectedIds.length === 1 ? "" : "s"}
                            </span>
                            <button
                              type="button"
                              onClick={() => setSelectedIds([])}
                              className={`text-[11px] underline cursor-pointer ${muted}`}
                            >
                              Limpiar
                            </button>
                          </>
                        )}
                      </div>

                      {activeSelectedIds.length > 0 && (
                        <div className="flex flex-wrap items-center gap-1.5">
                          <button
                            type="button"
                            disabled={bulkBusy}
                            onClick={() => void handleBulkDownload(selectedAssets)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#8D996E] hover:bg-[#A6B285] text-[#151D14] text-xs font-semibold cursor-pointer disabled:opacity-50"
                          >
                            <Download className="w-3.5 h-3.5" />
                            <span>Descargar ({activeSelectedIds.length})</span>
                          </button>

                          {user.canManageLibrary && (
                            <>
                              {folders.length > 0 && (
                                <div className="inline-flex items-center gap-1">
                                  <select
                                    value={bulkMoveTarget}
                                    disabled={bulkBusy}
                                    onChange={(e) => setBulkMoveTarget(e.target.value)}
                                    className={`px-2.5 py-1.5 rounded-lg border text-xs ${inputCls}`}
                                  >
                                    <option value="">Biblioteca (sin carpeta)</option>
                                    {folderOptions.map((f) => (
                                      <option key={f.id} value={f.id}>
                                        {f.label}
                                      </option>
                                    ))}
                                  </select>
                                  <button
                                    type="button"
                                    disabled={bulkBusy}
                                    onClick={() => void handleBulkMove(activeSelectedIds, bulkMoveTarget)}
                                    className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border text-xs font-semibold cursor-pointer disabled:opacity-50 ${surface} hover:border-[#8D996E]`}
                                  >
                                    <FolderInput className="w-3.5 h-3.5 text-[#8D996E]" />
                                    <span>Mover</span>
                                  </button>
                                </div>
                              )}

                              <button
                                type="button"
                                disabled={bulkBusy}
                                onClick={() => void handleBulkFeatured(activeSelectedIds, true)}
                                title="Destacar seleccionados"
                                className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border text-xs font-semibold cursor-pointer disabled:opacity-50 ${surface} hover:border-amber-400`}
                              >
                                <Star className="w-3.5 h-3.5 text-amber-400" />
                                <span className="hidden sm:inline">Destacar</span>
                              </button>

                              <button
                                type="button"
                                disabled={bulkBusy}
                                onClick={() => void handleBulkDelete(activeSelectedIds)}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-red-500/15 hover:bg-red-500/25 text-red-400 text-xs font-semibold cursor-pointer disabled:opacity-50"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                                <span>Eliminar ({activeSelectedIds.length})</span>
                              </button>
                            </>
                          )}
                        </div>
                      )}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
                      {filteredAssets.map((asset) => {
                        const isSelected = activeSelectedIds.includes(asset.id);
                        return (
                          <div
                            key={asset.id}
                            className={`rounded-2xl border overflow-hidden flex flex-col justify-between transition-all ${surface} ${
                              isSelected ? "ring-2 ring-[#8D996E] border-[#8D996E]" : ""
                            }`}
                          >
                            <div>
                              <div className="relative group">
                                <AssetThumbnail
                                  asset={asset}
                                  isLight={isLight}
                                  onOpen={() =>
                                    activeSelectedIds.length > 0
                                      ? toggleSelectAsset(asset.id)
                                      : setPreviewId(asset.id)
                                  }
                                />
                                <button
                                  type="button"
                                  onClick={() => toggleSelectAsset(asset.id)}
                                  aria-label={
                                    isSelected
                                      ? `Quitar selección de ${asset.title}`
                                      : `Seleccionar ${asset.title}`
                                  }
                                  className={`absolute top-2.5 left-2.5 w-7 h-7 rounded-lg flex items-center justify-center border transition-all cursor-pointer backdrop-blur-sm ${
                                    isSelected
                                      ? "bg-[#8D996E] border-[#8D996E] text-[#151D14] opacity-100"
                                      : activeSelectedIds.length > 0
                                        ? "bg-black/55 border-white/40 text-white opacity-100"
                                        : "bg-black/45 border-white/35 text-white opacity-85 sm:opacity-0 sm:group-hover:opacity-100 focus:opacity-100"
                                  }`}
                                >
                                  {isSelected ? (
                                    <Check className="w-4 h-4 stroke-[2.5]" />
                                  ) : (
                                    <Square className="w-4 h-4" />
                                  )}
                                </button>
                              </div>
                              <div className="p-4 space-y-2">
                                <div className="flex items-start justify-between gap-2">
                                  <p className="text-sm font-semibold leading-snug">
                                    <Bold text={asset.title} />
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
                                    <Bold text={asset.description} />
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
                                      <option value="">Biblioteca (sin carpeta)</option>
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
                              <div className="flex items-center gap-1.5 shrink-0">
                              <button
                                type="button"
                                onClick={() => setPreviewId(asset.id)}
                                aria-label={`Vista previa de ${asset.title}`}
                                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-semibold cursor-pointer ${subSurface} hover:border-[#8D996E]/50`}
                              >
                                <Eye className="w-3.5 h-3.5" /> Ver
                              </button>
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
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })()}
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
                          <Bold text={a.title} />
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
                            <p className="text-sm font-semibold"><Bold text={item.title} /></p>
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
                              <CheckCircle2 className="w-3.5 h-3.5" /> Aprobar (Dirección)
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
                            <Bold text={item.copy_text} />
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
                          <p className="text-sm font-semibold"><Bold text={c.title} /></p>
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
                        <Bold text={c.body} />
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

      {previewId && filteredAssets.some((a) => a.id === previewId) && (
        <ContentAssetPreview
          assets={filteredAssets}
          currentId={previewId}
          onNavigate={setPreviewId}
          onClose={() => setPreviewId(null)}
        />
      )}
    </div>
  );
}
