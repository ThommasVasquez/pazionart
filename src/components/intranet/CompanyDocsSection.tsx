"use client";

import { useEffect, useState } from "react";
import { Download, Eye, FileText, History, Loader2, LockKeyhole, Pencil, Plus, RotateCcw, Trash2, Upload, Users, X } from "lucide-react";
import { getApiBase, getDeviceId, getStoredToken, intranetFetch } from "@/lib/intranet";

interface DocFile {
  id: string;
  version: number;
  name: string;
  mime: string;
  size: number;
  by: string;
  at: string;
}
interface Doc {
  id: string;
  folder: string;
  title: string;
  notes: string;
  dueDate: string | null;
  daysLeft: number | null;
  deletedAt: string | null;
  deletedBy: string;
  files: DocFile[];
}
interface Data {
  owner: boolean;
  folders: Record<string, string>;
  docs: Doc[];
}
interface Person {
  id: string;
  name: string;
  email: string;
  jobTitle: string;
  access: boolean;
  fixed: boolean;
}
interface LogItem {
  id: string;
  who: string;
  action: string;
  title: string;
  detail: string;
  at: string;
}

const MAX_MB = 15;
const ACCEPT = ".pdf,image/jpeg,image/png,image/webp";
/** Lo que suelen pedir bancos, agencias y proveedores: se ofrece mientras no esté guardado. */
const SUGGESTED = [
  { title: "RUT (con el NIT)", folder: "empresa" },
  { title: "Certificado de Cámara de Comercio", folder: "empresa" },
  { title: "Registro Nacional de Turismo (RNT)", folder: "empresa" },
  { title: "Cédula de la dueña", folder: "duena" },
  { title: "Certificación bancaria", folder: "bancos" },
];

const fmtDate = (iso: string) => new Date(iso.length === 10 ? iso + "T12:00:00Z" : iso).toLocaleDateString("es-CO", { day: "numeric", month: "short", year: "numeric", timeZone: "America/Bogota" });
const fmtTime = (iso: string) => new Date(iso).toLocaleString("es-CO", { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit", timeZone: "America/Bogota" });
const fmtSize = (n: number) => (n < 1024 * 1024 ? `${Math.max(1, Math.round(n / 1024))} KB` : `${(n / 1024 / 1024).toFixed(1)} MB`);

function authHeaders() {
  const headers: Record<string, string> = { Authorization: `Bearer ${getStoredToken() || ""}` };
  const device = getDeviceId();
  if (device) headers["X-Device-Id"] = device;
  return headers;
}

async function getFile(f: DocFile, download: boolean) {
  // La pestaña se abre antes de pedir el archivo: después, el navegador la bloquea.
  const win = download ? null : window.open("", "_blank");
  try {
    const res = await fetch(`${getApiBase()}/api/vault/files/${f.id}${download ? "?download=1" : ""}`, { headers: authHeaders(), cache: "no-store" });
    if (!res.ok) throw new Error(((await res.json().catch(() => ({}))) as { error?: string }).error || "No se pudo abrir el documento.");
    const url = URL.createObjectURL(await res.blob());
    if (win) win.location.href = url;
    else {
      const a = document.createElement("a");
      a.href = url;
      a.download = f.name;
      a.click();
    }
    setTimeout(() => URL.revokeObjectURL(url), 60000);
  } catch (e) {
    win?.close();
    window.alert((e as Error).message);
  }
}

async function sendFile(docId: string, file: File) {
  if (file.size > MAX_MB * 1024 * 1024) throw new Error("El archivo debe pesar menos de 15 MB.");
  await intranetFetch(`/api/vault/docs/${docId}/file?name=${encodeURIComponent(file.name)}`, { method: "POST", body: file, headers: { "Content-Type": "application/octet-stream" } });
}

function Modal({ title, isLight, onClose, children }: { title: string; isLight: boolean; onClose: () => void; children: React.ReactNode }) {
  return (
    <div className="fixed inset-0 z-[120] flex items-start sm:items-center justify-center p-3 bg-black/60 backdrop-blur-sm" role="dialog" aria-modal="true" aria-label={title}>
      <div className={`w-full max-w-xl max-h-[92vh] overflow-y-auto rounded-2xl border p-5 space-y-4 ${isLight ? "bg-[#FBFAF6] border-[#1A2219]/10 text-[#1A2219]" : "bg-[#151D14] border-[#8D996E]/20 text-[#F5F2ED]"}`}>
        <div className="flex items-start justify-between gap-3">
          <p className="text-lg font-semibold font-sans">{title}</p>
          <button type="button" onClick={onClose} aria-label="Cerrar" className="p-1.5 rounded-lg hover:bg-[#8D996E]/15 cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

function DocForm({ doc, preset, folders, isLight, onClose, onSaved }: { doc: Doc | null; preset: { title: string; folder: string }; folders: Record<string, string>; isLight: boolean; onClose: () => void; onSaved: () => void }) {
  const [f, setF] = useState({ title: doc?.title ?? preset.title, folder: doc?.folder ?? preset.folder, dueDate: doc?.dueDate || "", notes: doc?.notes || "" });
  const [file, setFile] = useState<File | null>(null);
  const [savedId, setSavedId] = useState<string | null>(doc?.id || null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const muted = isLight ? "text-[#1A2219]/60" : "text-[#F5F2ED]/55";
  const field = `w-full rounded-lg border px-3 py-2 text-sm focus:outline-none ${isLight ? "bg-white border-[#1A2219]/15" : "bg-[#0F150E] border-[#8D996E]/20 [color-scheme:dark]"}`;
  const caption = `block text-[11px] mb-1 ${muted}`;

  const save = async () => {
    setBusy(true);
    setError(null);
    try {
      if (file && file.size > MAX_MB * 1024 * 1024) throw new Error("El archivo debe pesar menos de 15 MB.");
      const body = JSON.stringify(f);
      let id = savedId;
      if (id) await intranetFetch(`/api/vault/docs/${id}`, { method: "PATCH", body });
      else {
        id = (await intranetFetch<{ id: string }>("/api/vault/docs", { method: "POST", body })).id;
        // Si falla la subida, el segundo intento no crea otro documento.
        setSavedId(id);
      }
      if (file) await sendFile(id, file);
      onSaved();
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  };

  return (
    <Modal title={doc ? "Editar documento" : "Nuevo documento"} isLight={isLight} onClose={savedId && !doc ? onSaved : onClose}>
      <label className="block">
        <span className={caption}>Nombre</span>
        <input className={field} value={f.title} maxLength={140} onChange={(e) => setF({ ...f, title: e.target.value })} />
      </label>
      <div className="grid sm:grid-cols-2 gap-3">
        <label className="block">
          <span className={caption}>Carpeta</span>
          <select className={field} value={f.folder} onChange={(e) => setF({ ...f, folder: e.target.value })}>
            {Object.entries(folders).map(([k, v]) => (
              <option key={k} value={k}>{v}</option>
            ))}
          </select>
        </label>
        <label className="block">
          <span className={caption}>Vence o conviene renovarlo (opcional)</span>
          <input type="date" className={field} value={f.dueDate} onChange={(e) => setF({ ...f, dueDate: e.target.value })} />
        </label>
      </div>
      <label className="block">
        <span className={caption}>Notas (no escribas contraseñas)</span>
        <textarea className={field} rows={2} maxLength={1000} value={f.notes} onChange={(e) => setF({ ...f, notes: e.target.value })} />
      </label>
      {!doc && (
        <label className="block">
          <span className={caption}>Archivo: PDF, JPG, PNG o WEBP de hasta 15 MB</span>
          <input type="file" accept={ACCEPT} className={field} onChange={(e) => setFile(e.target.files?.[0] || null)} />
        </label>
      )}
      {error && <p role="alert" className="text-xs text-red-400">{error}</p>}
      <button type="button" disabled={busy || !f.title.trim()} onClick={() => void save()} className="w-full inline-flex justify-center items-center gap-2 px-4 py-2.5 rounded-xl bg-[#A45D41] hover:bg-[#bd7356] text-[#F5F2ED] text-sm font-semibold disabled:opacity-50 cursor-pointer">
        {busy && <Loader2 className="w-4 h-4 animate-spin" />} Guardar
      </button>
    </Modal>
  );
}

function AccessPanel({ isLight, onClose }: { isLight: boolean; onClose: () => void }) {
  const [people, setPeople] = useState<Person[] | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const muted = isLight ? "text-[#1A2219]/60" : "text-[#F5F2ED]/55";
  useEffect(() => {
    intranetFetch<{ people: Person[] }>("/api/vault/access").then((d) => setPeople(d.people)).catch((e: Error) => setError(e.message));
  }, []);
  const toggle = async (p: Person) => {
    setBusy(p.id);
    setError(null);
    try {
      await intranetFetch("/api/vault/access", { method: "PUT", body: JSON.stringify({ userId: p.id, access: !p.access }) });
      setPeople((list) => list && list.map((x) => (x.id === p.id ? { ...x, access: !p.access } : x)));
    } catch (e) {
      setError((e as Error).message);
    }
    setBusy(null);
  };
  return (
    <Modal title="Quién puede entrar" isLight={isLight} onClose={onClose}>
      <p className={`text-xs ${muted}`}>Solo las personas marcadas ven esta sección, aunque las demás sean administradoras. El cambio se aplica de inmediato.</p>
      {error && <p role="alert" className="text-xs text-red-400">{error}</p>}
      {!people && !error && <Loader2 className="w-4 h-4 animate-spin" />}
      <div className="divide-y divide-[#8D996E]/15">
        {people?.map((p) => (
          <label key={p.id} className="flex items-center gap-3 py-2.5 cursor-pointer">
            <input type="checkbox" className="w-4 h-4 accent-[#A45D41]" checked={p.access} disabled={p.fixed || busy !== null} onChange={() => void toggle(p)} />
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-semibold truncate" translate="no">{p.name}</span>
              <span className={`block text-[11px] truncate ${muted}`} translate="no">{[p.jobTitle, p.email].filter(Boolean).join(" · ")}</span>
            </span>
            {p.fixed && <span className={`text-[11px] ${muted}`}>Siempre</span>}
            {busy === p.id && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
          </label>
        ))}
      </div>
    </Modal>
  );
}

function LogPanel({ isLight, onClose }: { isLight: boolean; onClose: () => void }) {
  const [log, setLog] = useState<LogItem[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const muted = isLight ? "text-[#1A2219]/60" : "text-[#F5F2ED]/55";
  useEffect(() => {
    intranetFetch<{ log: LogItem[] }>("/api/vault/log").then((d) => setLog(d.log)).catch((e: Error) => setError(e.message));
  }, []);
  return (
    <Modal title="Historial" isLight={isLight} onClose={onClose}>
      <p className={`text-xs ${muted}`}>Los últimos 200 movimientos. Solo lo ves tú.</p>
      {error && <p role="alert" className="text-xs text-red-400">{error}</p>}
      {!log && !error && <Loader2 className="w-4 h-4 animate-spin" />}
      {log?.length === 0 && <p className={`text-sm ${muted}`}>Aún no hay movimientos.</p>}
      <div className="divide-y divide-[#8D996E]/15">
        {log?.map((l) => (
          <div key={l.id} className="py-2.5 text-sm">
            <p><span className="font-semibold" translate="no">{l.who}</span> · <span>{l.action}</span></p>
            <p className={`text-[11px] break-words ${muted}`}>{[l.title, l.detail, fmtTime(l.at)].filter(Boolean).join(" · ")}</p>
          </div>
        ))}
      </div>
    </Modal>
  );
}

/** RUT, Cámara de Comercio, cédula de la dueña y demás papeles sensibles. Solo entra quien Sergio autorice. */
export default function CompanyDocsSection({ isLight }: { isLight: boolean }) {
  const [data, setData] = useState<Data | null>(null);
  const [trash, setTrash] = useState(false);
  const [tick, setTick] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState<{ doc: Doc | null; preset: { title: string; folder: string } } | null>(null);
  const [panel, setPanel] = useState<"access" | "log" | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [versions, setVersions] = useState<string | null>(null);
  const muted = isLight ? "text-[#1A2219]/60" : "text-[#F5F2ED]/55";
  const surface = isLight ? "bg-white border-[#1A2219]/10 text-[#1A2219]" : "bg-[#1B251A] border-[#8D996E]/15 text-[#F5F2ED]";
  const small = "inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#8D996E]/30 text-xs font-semibold hover:bg-[#8D996E]/15 disabled:opacity-50 cursor-pointer";

  useEffect(() => {
    let active = true;
    intranetFetch<Data>(`/api/vault${trash ? "?trash=1" : ""}`)
      .then((d) => {
        if (!active) return;
        setData(d);
        setError(null);
      })
      .catch((e: Error) => {
        if (!active) return;
        setData(null);
        setError(e.message);
      });
    return () => {
      active = false;
    };
  }, [trash, tick]);

  const refresh = () => {
    setForm(null);
    setTick((t) => t + 1);
  };
  const run = async (id: string, job: () => Promise<unknown>) => {
    setBusy(id);
    try {
      await job();
      refresh();
    } catch (e) {
      window.alert((e as Error).message);
    }
    setBusy(null);
  };
  const toTrash = (d: Doc) => {
    if (window.confirm(`¿Enviar «${d.title}» a la papelera? Se puede recuperar.`)) void run(d.id, () => intranetFetch(`/api/vault/docs/${d.id}`, { method: "DELETE" }));
  };
  const purge = (d: Doc) => {
    if (window.confirm(`¿Borrar «${d.title}» para siempre, con todas sus versiones? No se puede recuperar.`)) void run(d.id, () => intranetFetch(`/api/vault/docs/${d.id}/purge`, { method: "POST" }));
  };

  const missing = data && !trash ? SUGGESTED.filter((s) => !data.docs.some((d) => d.title.toLowerCase() === s.title.toLowerCase())) : [];
  const due = (d: Doc) => {
    if (!d.dueDate || d.daysLeft === null) return null;
    const cls = d.daysLeft < 0 ? "bg-red-500/15 text-red-400" : d.daysLeft <= 30 ? "bg-amber-500/15 text-amber-500" : "bg-emerald-500/12 text-emerald-500";
    return (
      <span className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${cls}`}>
        <span>{d.daysLeft < 0 ? "Vencido" : "Vence"}</span> <span>{fmtDate(d.dueDate)}</span>
      </span>
    );
  };

  const card = (d: Doc) => {
    const [last, ...older] = d.files;
    return (
      <div key={d.id} className={`rounded-2xl border p-4 flex flex-col gap-3 ${surface}`}>
        <div className="flex items-start gap-3">
          <FileText className="w-5 h-5 mt-0.5 shrink-0 text-[#A45D41]" />
          <div className="min-w-0 flex-1">
            <p className="font-semibold break-words">{d.title}</p>
            {last ? (
              <p className={`text-[11px] break-words ${muted}`}>{[last.name, fmtSize(last.size), last.by, fmtDate(last.at)].join(" · ")}</p>
            ) : (
              <p className="text-[11px] text-amber-500">Falta el archivo</p>
            )}
            {d.notes && <p className={`text-xs mt-1 whitespace-pre-line break-words ${muted}`}>{d.notes}</p>}
          </div>
          {due(d)}
        </div>
        <div className="flex flex-wrap gap-2 mt-auto">
          {trash ? (
            <>
              <button type="button" disabled={busy === d.id} onClick={() => void run(d.id, () => intranetFetch(`/api/vault/docs/${d.id}/restore`, { method: "POST" }))} className={small}><RotateCcw className="w-3.5 h-3.5" /> Recuperar</button>
              {data?.owner && <button type="button" disabled={busy === d.id} onClick={() => purge(d)} className={`${small} text-red-400`}><Trash2 className="w-3.5 h-3.5" /> Borrar para siempre</button>}
            </>
          ) : (
            <>
              {last && <button type="button" onClick={() => void getFile(last, false)} className={small}><Eye className="w-3.5 h-3.5" /> Ver</button>}
              {last && <button type="button" onClick={() => void getFile(last, true)} className={small}><Download className="w-3.5 h-3.5" /> Descargar</button>}
              <label className={`${small} ${busy === d.id ? "opacity-50 pointer-events-none" : ""}`}>
                {busy === d.id ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Upload className="w-3.5 h-3.5" />} <span>{last ? "Subir versión nueva" : "Subir archivo"}</span>
                <input type="file" accept={ACCEPT} className="sr-only" disabled={busy === d.id} onChange={(e) => {
                  const file = e.target.files?.[0];
                  e.target.value = "";
                  if (file) void run(d.id, () => sendFile(d.id, file));
                }} />
              </label>
              <button type="button" onClick={() => setForm({ doc: d, preset: { title: "", folder: "otros" } })} className={small}><Pencil className="w-3.5 h-3.5" /> Editar</button>
              <button type="button" disabled={busy === d.id} onClick={() => toTrash(d)} aria-label="Enviar a la papelera" title="Enviar a la papelera" className={small}><Trash2 className="w-3.5 h-3.5" /></button>
            </>
          )}
        </div>
        {!trash && older.length > 0 && (
          <div>
            <button type="button" aria-expanded={versions === d.id} onClick={() => setVersions(versions === d.id ? null : d.id)} className={`text-xs underline cursor-pointer ${muted}`}>{`Versiones anteriores (${older.length})`}</button>
            {versions === d.id && older.map((f) => (
              <button key={f.id} type="button" onClick={() => void getFile(f, false)} className="block text-left text-xs mt-1.5 underline text-[#A45D41] break-all cursor-pointer" translate="no">{f.name} · {fmtDate(f.at)}</button>
            ))}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl sm:text-4xl">Documentos de la empresa</h1>
        <p className={`text-sm mt-1 flex items-start gap-1.5 ${muted}`}><LockKeyhole className="w-4 h-4 mt-0.5 shrink-0" /> <span>Archivos cifrados. Solo entran las personas autorizadas y queda anotado quién abre o descarga cada uno.</span></p>
      </div>
      {error && <div role="alert" className="p-3 rounded-xl bg-red-500/12 border border-red-500/25 text-xs text-red-400">{error}</div>}
      {!data ? (
        !error && <Loader2 className="w-4 h-4 animate-spin" />
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-2">
            {data.owner && <button type="button" onClick={() => setPanel("access")} className={small}><Users className="w-3.5 h-3.5" /> Quién puede entrar</button>}
            {data.owner && <button type="button" onClick={() => setPanel("log")} className={small}><History className="w-3.5 h-3.5" /> Historial</button>}
            <button type="button" onClick={() => { setData(null); setTrash(!trash); }} className={small}>{trash ? "← Volver a los documentos" : "Papelera"}</button>
            {!trash && (
              <button type="button" onClick={() => setForm({ doc: null, preset: { title: "", folder: "empresa" } })} className="ml-auto inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#A45D41] hover:bg-[#bd7356] text-[#F5F2ED] text-xs font-semibold cursor-pointer">
                <Plus className="w-3.5 h-3.5" /> Nuevo documento
              </button>
            )}
          </div>
          {missing.length > 0 && (
            <div className={`rounded-2xl border border-dashed p-4 ${surface}`}>
              <p className={`text-xs mb-2 ${muted}`}>Faltan por guardar. Toca uno para subirlo:</p>
              <div className="flex flex-wrap gap-2">
                {missing.map((s) => (
                  <button key={s.title} type="button" onClick={() => setForm({ doc: null, preset: s })} className={small}><Plus className="w-3.5 h-3.5" /> <span>{s.title}</span></button>
                ))}
              </div>
            </div>
          )}
          {trash && data.docs.length === 0 && <p className={`text-sm ${muted}`}>La papelera está vacía.</p>}
          {Object.entries(data.folders).map(([key, label]) => {
            const docs = data.docs.filter((d) => d.folder === key);
            if (!docs.length) return null;
            return (
              <section key={key} className="space-y-3">
                {/* No es un h2: la letra manuscrita de los títulos no trae la «ñ» de «Dueña». */}
                <p role="heading" aria-level={2} className="text-lg font-semibold font-sans">{label}</p>
                <div className="grid gap-3 md:grid-cols-2 2xl:grid-cols-3">{docs.map(card)}</div>
              </section>
            );
          })}
        </>
      )}
      {form && data && <DocForm doc={form.doc} preset={form.preset} folders={data.folders} isLight={isLight} onClose={() => setForm(null)} onSaved={refresh} />}
      {panel === "access" && <AccessPanel isLight={isLight} onClose={() => setPanel(null)} />}
      {panel === "log" && <LogPanel isLight={isLight} onClose={() => setPanel(null)} />}
    </div>
  );
}
