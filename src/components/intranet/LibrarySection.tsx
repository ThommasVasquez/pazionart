"use client";

import Bold from "./Bold";
import { useEffect, useState } from "react";
import {
  Download,
  ExternalLink,
  FileText,
  FolderOpen,
  Image as ImageIcon,
  Link2,
  Loader2,
  Plus,
  Trash2,
  Upload,
} from "lucide-react";
import {
  LIBRARY_CATEGORIES,
  formatBytes,
  formatDateTimeBogota,
  intranetFetch,
  openOrDownloadLibraryFile,
  type LibraryFileItem,
  type PazionartUser,
} from "@/lib/intranet";

interface LibrarySectionProps {
  user: PazionartUser;
  isLight: boolean;
}

export default function LibrarySection({ user, isLight }: LibrarySectionProps) {
  const [files, setFiles] = useState<LibraryFileItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [categoryFilter, setCategoryFilter] = useState<string>("all");

  // Modal/form subir archivo o enlace
  const [showForm, setShowForm] = useState(false);
  const [mode, setMode] = useState<"file" | "link">("file");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] =
    useState<LibraryFileItem["category"]>("manuales");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [externalUrl, setExternalUrl] = useState("");
  const [uploading, setUploading] = useState(false);
  const [busyFileId, setBusyFileId] = useState<string | null>(null);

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

  const loadFiles = async () => {
    try {
      const data = await intranetFetch<{ ok: boolean; files: LibraryFileItem[] }>(
        "/api/library"
      );
      setFiles(data.files || []);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Error cargando el manual corporativo."
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const data = await intranetFetch<{ ok: boolean; files: LibraryFileItem[] }>(
          "/api/library"
        );
        if (active) setFiles(data.files || []);
      } catch (err) {
        if (active) {
          setError(
            err instanceof Error ? err.message : "Error cargando el manual corporativo."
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

  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    setUploading(true);
    setError(null);
    try {
      if (mode === "file") {
        if (!selectedFile) {
          throw new Error("Selecciona un archivo antes de subir.");
        }
        const form = new FormData();
        form.append("file", selectedFile);
        form.append("title", title.trim() || selectedFile.name);
        form.append("description", description.trim());
        form.append("category", category);

        await intranetFetch("/api/library", {
          method: "POST",
          body: form,
        });
      } else {
        await intranetFetch("/api/library", {
          method: "POST",
          body: JSON.stringify({
            title,
            description,
            category,
            externalUrl,
          }),
        });
      }
      setTitle("");
      setDescription("");
      setSelectedFile(null);
      setExternalUrl("");
      setShowForm(false);
      await loadFiles();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "No se pudo guardar el archivo."
      );
    } finally {
      setUploading(false);
    }
  };

  const handleOpen = async (file: LibraryFileItem, forceDownload = false) => {
    setBusyFileId(file.id);
    setError(null);
    try {
      await openOrDownloadLibraryFile(file, forceDownload);
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo abrir.");
    } finally {
      setBusyFileId(null);
    }
  };

  const handleDelete = async (id: string) => {
    setBusyFileId(id);
    try {
      await intranetFetch(`/api/library/${encodeURIComponent(id)}`, {
        method: "DELETE",
      });
      await loadFiles();
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo eliminar.");
    } finally {
      setBusyFileId(null);
    }
  };

  const visibleFiles =
    categoryFilter === "all"
      ? files
      : files.filter((f) => f.category === categoryFilter);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl sm:text-4xl">Manual corporativo</h1>
          <p className={`text-sm mt-1 ${muted}`}>
            Manuales operativos, Brandbook, formatos, políticas y material fotográfico de Pazionart.
          </p>
        </div>

        {user.canManageLibrary && (
          <button
            type="button"
            onClick={() => setShowForm(!showForm)}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#A45D41] hover:bg-[#bd7356] text-[#F5F2ED] text-xs font-semibold cursor-pointer self-start sm:self-auto"
          >
            <Plus className="w-4 h-4" />
            {showForm ? "Cerrar formulario" : "Agregar documento"}
          </button>
        )}
      </div>

      {error && (
        <div className="p-3 rounded-xl bg-red-500/12 border border-red-500/25 text-xs text-red-400">
          {error}
        </div>
      )}

      {/* Formulario subir archivo / enlace */}
      {showForm && user.canManageLibrary && (
        <form
          onSubmit={handleUpload}
          className={`rounded-2xl border p-5 space-y-4 ${surface}`}
        >
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <p className="text-sm font-semibold">Nuevo recurso en manual corporativo</p>
            <div className={`inline-flex p-1 rounded-xl border ${subSurface}`}>
              <button
                type="button"
                onClick={() => setMode("file")}
                className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-semibold cursor-pointer ${
                  mode === "file" ? "bg-[#8D996E] text-[#151D14]" : muted
                }`}
              >
                <Upload className="w-3.5 h-3.5" /> Subir archivo (hasta 25 MB)
              </button>
              <button
                type="button"
                onClick={() => setMode("link")}
                className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-semibold cursor-pointer ${
                  mode === "link" ? "bg-[#8D996E] text-[#151D14]" : muted
                }`}
              >
                <Link2 className="w-3.5 h-3.5" /> Enlace externo
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <input
              type="text"
              required={mode === "link"}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Título (ej. Manual de Check-in Chalets)"
              className={`px-3.5 py-2.5 rounded-xl border text-xs ${inputCls}`}
            />
            <select
              value={category}
              onChange={(e) =>
                setCategory(e.target.value as LibraryFileItem["category"])
              }
              className={`px-3.5 py-2.5 rounded-xl border text-xs ${inputCls}`}
            >
              {Object.entries(LIBRARY_CATEGORIES).map(([k, v]) => (
                <option key={k} value={k}>
                  Categoría: {v}
                </option>
              ))}
            </select>
          </div>

          {mode === "file" ? (
            <label
              className={`flex flex-col items-center justify-center gap-2 p-6 rounded-xl border-2 border-dashed cursor-pointer transition-colors ${subSurface} hover:border-[#8D996E]`}
            >
              <Upload className="w-5 h-5 text-[#8D996E]" />
              <span className="text-xs font-medium">
                {selectedFile
                  ? `${selectedFile.name} (${formatBytes(selectedFile.size)})`
                  : "Haz clic para seleccionar PDF, imagen, documento o ZIP"}
              </span>
              <input
                type="file"
                className="hidden"
                onChange={(e) => setSelectedFile(e.target.files?.[0] || null)}
              />
            </label>
          ) : (
            <input
              type="url"
              required
              value={externalUrl}
              onChange={(e) => setExternalUrl(e.target.value)}
              placeholder="https://drive.google.com/... o https://powermail.energysoftmedia.com/..."
              className={`w-full px-3.5 py-2.5 rounded-xl border text-xs ${inputCls}`}
            />
          )}

          <input
            type="text"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Descripción breve (opcional)"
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
              disabled={uploading}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#8D996E] text-[#151D14] text-xs font-semibold cursor-pointer disabled:opacity-50"
            >
              {uploading && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              {uploading ? "Subiendo..." : "Guardar en manual corporativo"}
            </button>
          </div>
        </form>
      )}

      {/* Filtros de categoría */}
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setCategoryFilter("all")}
          className={`px-3 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer ${
            categoryFilter === "all"
              ? "bg-[#8D996E] text-[#151D14] border-[#8D996E]"
              : `${surface} ${muted}`
          }`}
        >
          Todos ({files.length})
        </button>
        {Object.entries(LIBRARY_CATEGORIES).map(([k, label]) => (
          <button
            key={k}
            type="button"
            onClick={() => setCategoryFilter(k)}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer ${
              categoryFilter === k
                ? "bg-[#8D996E] text-[#151D14] border-[#8D996E]"
                : `${surface} ${muted}`
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Grilla de archivos */}
      {loading ? (
        <div className="py-12 flex items-center justify-center gap-2 text-xs">
          <Loader2 className="w-4 h-4 animate-spin text-[#8D996E]" />
          <span className={muted}>Cargando documentos...</span>
        </div>
      ) : visibleFiles.length === 0 ? (
        <div className={`rounded-2xl border p-10 text-center text-xs ${surface} ${muted}`}>
          <FolderOpen className="w-6 h-6 mx-auto mb-2 opacity-60" />
          Aún no hay archivos en esta categoría.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {visibleFiles.map((file) => {
            const isImage = file.mime_type.startsWith("image/");
            const isLink = file.storage_type === "link";
            const isBusy = busyFileId === file.id;

            return (
              <div
                key={file.id}
                className={`rounded-2xl border p-4 flex flex-col justify-between gap-4 ${surface}`}
              >
                <div className="space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="w-9 h-9 rounded-xl bg-[#8D996E]/15 text-[#8D996E] flex items-center justify-center shrink-0">
                        {isLink ? (
                          <Link2 className="w-4 h-4" />
                        ) : isImage ? (
                          <ImageIcon className="w-4 h-4" />
                        ) : (
                          <FileText className="w-4 h-4" />
                        )}
                      </span>
                      <div className="min-w-0">
                        <p className="text-sm font-semibold truncate">
                          <Bold text={file.title} />
                        </p>
                        <p className={`text-[11px] ${muted}`}>
                          {LIBRARY_CATEGORIES[file.category] || file.category}
                          {file.size_bytes > 0
                            ? ` · ${formatBytes(file.size_bytes)}`
                            : ""}
                        </p>
                      </div>
                    </div>

                    {user.canManageLibrary && (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleDelete(file.id)}
                        title="Eliminar"
                        className="p-1.5 rounded-lg text-red-400 hover:bg-red-500/12 cursor-pointer shrink-0"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>

                  {file.description && (
                    <p className={`text-xs leading-relaxed ${muted}`}>
                      <Bold text={file.description} />
                    </p>
                  )}
                </div>

                <div className="pt-3 border-t border-[#8D996E]/12 flex items-center justify-between gap-2">
                  <span className={`text-[11px] truncate ${muted}`}>
                    {file.uploaded_by_name} ·{" "}
                    {formatDateTimeBogota(file.created_at)}
                  </span>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => handleOpen(file, false)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#8D996E] text-[#151D14] text-xs font-semibold hover:bg-[#A6B285] cursor-pointer disabled:opacity-50"
                    >
                      {isBusy ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : isLink ? (
                        <ExternalLink className="w-3.5 h-3.5" />
                      ) : (
                        <Download className="w-3.5 h-3.5" />
                      )}
                      {isLink ? "Abrir" : "Ver"}
                    </button>
                    {!isLink && (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleOpen(file, true)}
                        title="Descargar archivo"
                        className={`p-1.5 rounded-lg border cursor-pointer ${subSurface}`}
                      >
                        <Download className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
