"use client";

import { useState } from "react";
import { Eye, EyeOff, Loader2 } from "lucide-react";
import { intranetFetch, type ContentFolderItem } from "@/lib/intranet";

interface Props {
  folder: ContentFolderItem;
  /** "open" abre la carpeta; "set" pone, cambia o quita la contraseña. */
  mode: "open" | "set";
  inputCls: string;
  muted: string;
  onDone: (what: "opened" | "saved" | "removed") => void;
  onCancel: () => void;
}

export default function FolderPassword({ folder, mode, inputCls, muted, onDone, onCancel }: Props) {
  const [password, setPassword] = useState("");
  const [shown, setShown] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const send = async (path: "unlock" | "password", body: Record<string, unknown>, what: "opened" | "saved" | "removed") => {
    setBusy(true);
    setError(null);
    try {
      await intranetFetch(`/api/content/folders/${encodeURIComponent(folder.id)}/${path}`, { method: "POST", body: JSON.stringify(body) });
      onDone(what);
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo completar. Intenta de nuevo.");
      setBusy(false);
    }
  };

  const opening = mode === "open";
  return (
    <form
      className="space-y-2"
      onSubmit={(e) => {
        e.preventDefault();
        void send(opening ? "unlock" : "password", { password }, opening ? "opened" : "saved");
      }}
    >
      {(opening || folder.mine) && (
        <div className="flex gap-1.5">
          <span className="relative flex-1 min-w-0">
            <input
              type={shown ? "text" : "password"}
              autoFocus
              required
              minLength={opening ? undefined : 4}
              maxLength={100}
              autoComplete={opening ? "off" : "new-password"}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Escape") onCancel();
              }}
              placeholder={opening ? "Contraseña de la carpeta" : folder.has_password ? "Contraseña nueva" : "Ponle una contraseña"}
              aria-label={opening ? "Contraseña de la carpeta" : "Contraseña nueva"}
              className={`w-full pl-3 pr-9 py-2 rounded-lg border text-xs ${inputCls}`}
            />
            <button
              type="button"
              onClick={() => setShown(!shown)}
              aria-label={shown ? "Ocultar contraseña" : "Mostrar contraseña"}
              className={`absolute right-1 top-1/2 -translate-y-1/2 p-1.5 cursor-pointer ${muted}`}
            >
              {shown ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
            </button>
          </span>
          <button
            type="submit"
            disabled={busy}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#8D996E] text-[#151D14] text-xs font-semibold cursor-pointer disabled:opacity-50"
          >
            {busy && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
            {opening ? "Abrir" : "Guardar"}
          </button>
        </div>
      )}
      {error && <p role="alert" className="text-[11px] text-red-400">{error}</p>}
      {!opening && (
        <p className={`text-[11px] ${muted}`}>
          {folder.mine
            ? "Protege todo lo que hay adentro. Tú entras sin escribirla; los demás la necesitan."
            : "La cuenta de quien creó esta carpeta ya no está activa."}
        </p>
      )}
      <div className="flex gap-3 text-[11px]">
        <button type="button" onClick={onCancel} className={`underline cursor-pointer ${muted}`}>
          Cancelar
        </button>
        {!opening && folder.has_password && (
          <button
            type="button"
            disabled={busy}
            onClick={() => void send("password", { remove: true }, "removed")}
            className="text-red-400 hover:underline cursor-pointer disabled:opacity-50"
          >
            Quitar contraseña
          </button>
        )}
      </div>
    </form>
  );
}
