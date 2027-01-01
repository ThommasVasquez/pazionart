"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { ArrowDown, ArrowLeft, ArrowUp, CheckSquare, ChevronRight, Copy, FileText, History, Loader2, Lock, MoreHorizontal, Plus, RotateCcw, Search, Trash2, Users, X } from "lucide-react";
import { formatDateTimeBogota, getStoredToken, getApiBase, intranetFetch, isGuestMode } from "@/lib/intranet";
import { ICONOS, PLANTILLAS, block, local, type Block, type PageFull, type PageMeta } from "./modelo";
import Menu from "./Menu";
import { PaginaTareas, TareasCtx, type DatosTareas } from "./Tareas";
import PageEditor from "./PageEditor";
import s from "./paginas.module.css";

type Version = { id: string; title: string; icon?: string; blocks?: Block[]; savedAt: string; savedBy: string };
const ABIERTAS = "intranet_paginas_abiertas", ULTIMA = "intranet_paginas_ultima";
const leer = (k: string) => { try { return localStorage.getItem(k) || ""; } catch { return ""; } };
const guardarLocal = (k: string, v: string) => { try { localStorage.setItem(k, v); } catch { /* sin almacenamiento, no se recuerda */ } };

const Nombre = ({ p }: { p: { title: string } }) => p.title ? <span data-no-i18n className={s.recorta}>{p.title}</span> : <span className={s.recorta}>Sin título</span>;

/** `enTareas` muestra la página fija «Tareas»; `onSeccion` avisa al menú cuando se pasa de una a otra. */
export default function PagesSection({ isLight, user, team, conTareas, conPaginas, enTareas, onSeccion }: Omit<DatosTareas, "permitido"> & { conTareas: boolean; conPaginas: boolean; enTareas: boolean; onSeccion: (x: "pages" | "operations") => void }) {
  const ctx = useMemo(() => ({ isLight, user, team, permitido: conTareas }), [isLight, user, team, conTareas]);
  const [pages, setPages] = useState<PageMeta[] | null>(null);
  const [id, setId] = useState<string | null>(null);
  const [page, setPage] = useState<PageFull | null>(null);
  const [estado, setEstado] = useState<"" | "pendiente" | "guardando" | "guardado" | "error">("");
  const [error, setError] = useState("");
  const [choque, setChoque] = useState<PageFull | null>(null);
  const [q, setQ] = useState("");
  const [hallados, setHallados] = useState<PageMeta[] | null>(null);
  const [papelera, setPapelera] = useState<PageMeta[] | null>(null);
  const [creando, setCreando] = useState(false);
  const [abiertas, setAbiertas] = useState<Set<string>>(() => new Set(leer(ABIERTAS).split(",").filter(Boolean)));
  const [versiones, setVersiones] = useState<Version[] | null>(null);
  const [vieja, setVieja] = useState<Version | null>(null);
  const [alPrimero, setAlPrimero] = useState(0);
  // La persona invitada recorre las páginas de muestra sin cambiarlas: el guardado automático no puede esperar aprobación.
  const invitado = isGuestMode();
  const titulo = useRef<HTMLTextAreaElement>(null);

  // Lo último que se ve y lo último que tiene el servidor: se guarda solo, de a una vez.
  const vivo = useRef<PageFull | null>(null), sucio = useRef(false), enviando = useRef<Promise<void> | null>(null), reloj = useRef<ReturnType<typeof setTimeout> | null>(null), frenado = useRef(false), pedida = useRef("");

  const cargarLista = useCallback(async () => {
    try { setPages((await intranetFetch<{ pages: PageMeta[] }>("/api/pages")).pages); } catch (e) { setError((e as Error).message); setPages((p) => p || []); }
  }, []);

  const enviar = useCallback(async (): Promise<void> => {
    if (reloj.current) clearTimeout(reloj.current);
    while (enviando.current) await enviando.current;
    const p = vivo.current;
    if (!p || !sucio.current || frenado.current) return;
    sucio.current = false;
    setEstado("guardando");
    enviando.current = (async () => {
      try {
        const res = await fetch(`${getApiBase()}/api/pages/${p.id}`, { method: "PUT", headers: { "Content-Type": "application/json", Authorization: `Bearer ${getStoredToken() || ""}` }, body: JSON.stringify({ title: p.title, icon: p.icon, blocks: p.blocks, version: p.version }) });
        const d = await res.json().catch(() => ({}));
        if (res.status === 409) { sucio.current = true; if (vivo.current?.id === p.id) { frenado.current = true; setChoque(d.page); } setEstado("pendiente"); return; }
        if (!res.ok) throw new Error(d.error || "No se pudo guardar.");
        if (vivo.current?.id === p.id) {
          vivo.current = { ...vivo.current, version: d.version, updatedAt: d.updatedAt, updatedBy: d.updatedBy };
          setPage(vivo.current);
          setError("");
        }
        setEstado(sucio.current ? "pendiente" : "guardado");
      } catch (e) {
        if (vivo.current?.id === p.id) sucio.current = true;
        setEstado("error");
        setError(e instanceof TypeError ? "Sin conexión. Se guarda en cuanto vuelva." : (e as Error).message);
      } finally { enviando.current = null; }
    })();
    await enviando.current;
  }, []);

  // Si no se pudo guardar, se sigue intentando mientras la página esté abierta.
  useEffect(() => {
    if (estado !== "error") return;
    const t = setInterval(() => void enviar(), 6000);
    return () => clearInterval(t);
  }, [estado, enviar]);

  const cambiar = (c: Partial<PageFull>) => {
    if (!vivo.current) return;
    vivo.current = { ...vivo.current, ...c };
    setPage(vivo.current);
    sucio.current = true;
    setEstado("pendiente");
    if ("title" in c || "icon" in c) setPages((l) => l && l.map((p) => (p.id === vivo.current!.id ? { ...p, title: vivo.current!.title, icon: vivo.current!.icon } : p)));
    if (reloj.current) clearTimeout(reloj.current);
    reloj.current = setTimeout(() => void enviar(), 800);
  };

  const mostrar = (p: PageFull | null) => { vivo.current = p; sucio.current = false; frenado.current = false; setPage(p); setChoque(null); setVersiones(null); setVieja(null); setEstado(""); };

  const traer = useCallback(async (nueva: string) => {
    if (vivo.current?.id === nueva) { setId(nueva); return; }
    await enviar();
    if (frenado.current && sucio.current) return; // primero se resuelve el cambio de la otra persona
    if (sucio.current) return void setError("Espera a que se guarde esta página antes de abrir otra.");
    pedida.current = nueva;
    setId(nueva); setCreando(false); setPapelera(null); setError(""); mostrar(null);
    try {
      const { page: p } = await intranetFetch<{ page: PageFull }>("/api/pages/" + nueva);
      if (pedida.current !== nueva) return;
      mostrar(p);
      guardarLocal(ULTIMA, nueva);
    } catch (e) { if (pedida.current === nueva) { setId(null); setError((e as Error).message); guardarLocal(ULTIMA, ""); } }
  }, [enviar]);
  const abrir = async (x: string) => { onSeccion("pages"); await traer(x); };

  useEffect(() => {
    if (!conPaginas) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- la lista llega del servidor al entrar
    void cargarLista();
    const u = leer(ULTIMA);
    if (u && innerWidth > 900) void traer(u);
  }, [cargarLista, traer, conPaginas]);
  useEffect(() => {
    const irse = (e: BeforeUnloadEvent) => { if (sucio.current || enviando.current) { void enviar(); e.preventDefault(); } };
    const oculta = () => { if (document.hidden) void enviar(); };
    addEventListener("beforeunload", irse);
    document.addEventListener("visibilitychange", oculta);
    return () => { removeEventListener("beforeunload", irse); document.removeEventListener("visibilitychange", oculta); void enviar(); };
  }, [enviar]);
  // Lo que escriben los demás aparece solo, sin pisar a quien está escribiendo.
  useEffect(() => {
    const t = setInterval(async () => {
      const p = vivo.current;
      if (!p || document.hidden || sucio.current || enviando.current) return;
      try {
        const { page: n } = await intranetFetch<{ page: PageFull }>("/api/pages/" + p.id);
        if (vivo.current?.id !== p.id || sucio.current || enviando.current || n.version <= vivo.current.version) return;
        const a = document.activeElement;
        if (a && a.matches("textarea, input, select") && a.closest("[data-paginas]")) return;
        vivo.current = n;
        setPage(n);
        void cargarLista();
      } catch { /* se vuelve a intentar en la próxima */ }
    }, 15000);
    return () => clearInterval(t);
  }, [cargarLista]);
  useEffect(() => {
    const t = setTimeout(async () => {
      if (q.trim().length < 2) return setHallados(null);
      try { setHallados((await intranetFetch<{ pages: PageMeta[] }>("/api/pages?q=" + encodeURIComponent(q.trim()))).pages); } catch { setHallados([]); }
    }, 250);
    return () => clearTimeout(t);
  }, [q]);
  useEffect(() => {
    const medir = () => { const a = titulo.current; if (a) { a.style.height = "0"; a.style.height = a.scrollHeight + "px"; } };
    medir();
    void document.fonts?.ready.then(medir);
    addEventListener("resize", medir);
    return () => removeEventListener("resize", medir);
  }, [page?.title, page?.id, vieja]);

  const mapa = useMemo(() => new Map((pages || []).map((p) => [p.id, p])), [pages]);
  const hijas = useMemo(() => { const m = new Map<string, PageMeta[]>(); for (const p of pages || []) if (p.parentId) m.set(p.parentId, [...(m.get(p.parentId) || []), p]); return m; }, [pages]);
  const camino = useMemo(() => { const l: PageMeta[] = []; for (let p = mapa.get(mapa.get(id || "")?.parentId || ""); p && l.length < 10; p = mapa.get(p.parentId || "")) l.unshift(p); return l; }, [mapa, id]);
  const alternar = (k: string, si?: boolean) => setAbiertas((a) => { const n = new Set(a); if (si ?? !n.has(k)) n.add(k); else n.delete(k); guardarLocal(ABIERTAS, [...n].join(",")); return n; });
  const intentar = async (f: () => Promise<void>) => { setError(""); try { await f(); } catch (e) { setError((e as Error).message); } };

  const crear = async (datos: { title?: string; icon?: string; blocks?: Block[]; parentId?: string }) => {
    const { page: p } = await intranetFetch<{ page: PageFull }>("/api/pages", { method: "POST", body: JSON.stringify(datos) });
    setPages((l) => [...(l || []), p]);
    if (datos.parentId) alternar(datos.parentId, true);
    return p.id;
  };
  const nueva = (k: number) => intentar(async () => {
    const pl = PLANTILLAS[k], nid = await crear({ title: local(pl.title), icon: pl.icon, blocks: pl.blocks() });
    await abrir(nid);
    setTimeout(() => { const a = titulo.current; a?.focus(); a?.setSelectionRange(a.value.length, a.value.length); }, 60);
  });
  const subpagina = async (parentId: string) => { try { return await crear({ parentId, blocks: [block("text")] }); } catch (e) { setError((e as Error).message); return null; } };
  const aPapelera = (p: PageMeta) => intentar(async () => {
    if (vivo.current) await enviar();
    await intranetFetch("/api/pages/" + p.id, { method: "DELETE" });
    let dentro = false;
    for (let x = mapa.get(id || ""); x; x = mapa.get(x.parentId || "")) if (x.id === p.id) dentro = true;
    if (dentro) { mostrar(null); setId(null); guardarLocal(ULTIMA, ""); }
    await cargarLista();
  });
  const verPapelera = () => intentar(async () => {
    onSeccion("pages");
    await enviar();
    if (sucio.current) return;
    setPapelera((await intranetFetch<{ pages: PageMeta[] }>("/api/pages?trash=1")).pages);
    mostrar(null); setId(null); setCreando(false); pedida.current = "";
  });

  const rama = (p: PageMeta, nivel: number): ReactNode => {
    const h = hijas.get(p.id) || [], ab = abiertas.has(p.id);
    return (
      <li key={p.id}>
        <div className={s.item} data-actual={(p.id === id && !enTareas) || undefined} style={{ paddingInlineStart: `${nivel * 0.9}rem` }}>
          <button type="button" className={s.flecha} data-abierta={ab || undefined} style={h.length ? undefined : { visibility: "hidden" }} aria-label={ab ? "Cerrar subpáginas" : "Ver subpáginas"} aria-expanded={ab} onClick={() => alternar(p.id)}><ChevronRight /></button>
          <button type="button" className={s.ir} aria-current={p.id === id && !enTareas ? "page" : undefined} onClick={() => void abrir(p.id)}><span aria-hidden="true" className={s.icono}>{p.icon || <FileText />}</span><Nombre p={p} /></button>
          {p.canEdit && nivel < 7 && <button type="button" className={s.chico} aria-label="Agregar subpágina" title="Agregar subpágina" onClick={async () => { const n = await subpagina(p.id); if (n) { await abrir(n); setTimeout(() => titulo.current?.focus(), 60); } }}><Plus /></button>}
        </div>
        {ab && h.length > 0 && <ul>{h.map((x) => rama(x, nivel + 1))}</ul>}
      </li>
    );
  };
  const grupo = (nombre: string, scope: PageMeta["scope"], Icono: typeof Users, vacio: string) => {
    const l = (pages || []).filter((p) => !p.parentId && p.scope === scope);
    return <section><h3><Icono /> {nombre}</h3>{l.length ? <ul>{l.map((p) => rama(p, 0))}</ul> : <p className={s.aviso}>{vacio}</p>}</section>;
  };

  const galeria = (
    <div className={s.galeria}>
      <h2>Nueva página</h2>
      <div>{PLANTILLAS.map((p, k) => <button key={p.nombre} type="button" onClick={() => void nueva(k)}><span aria-hidden="true">{p.icon || <FileText />}</span><b>{p.nombre}</b><small>{p.detalle}</small></button>)}</div>
      <p className={s.aviso}>Nace privada. La compartes cuando quieras.</p>
    </div>
  );

  const editable = Boolean(page?.canEdit) && !vieja;
  const raiz = page ? (camino[0] || page) : null;

  // Quien solo tiene tareas no ve la lista de páginas.
  if (!conPaginas) return <TareasCtx.Provider value={ctx}><div className={s.raiz} data-paginas data-modo={isLight ? "claro" : "oscuro"}><main className={s.hoja}><PaginaTareas /></main></div></TareasCtx.Provider>;

  return (
    <TareasCtx.Provider value={ctx}>
    <div className={`${s.raiz} ${s.marco}`} data-paginas data-modo={isLight ? "claro" : "oscuro"} data-ver={id || creando || papelera || enTareas ? "pagina" : "lista"}>
      <aside className={s.lado} aria-label="Páginas">
        {!invitado && <button type="button" className={s.principal} onClick={async () => { onSeccion("pages"); await enviar(); if (sucio.current) return; pedida.current = ""; mostrar(null); setId(null); setPapelera(null); setCreando(true); }}><Plus /> Nueva página</button>}
        {conTareas && <button type="button" className={`${s.item} ${s.tareasLado}`} data-actual={enTareas || undefined} aria-current={enTareas ? "page" : undefined} onClick={() => onSeccion("operations")}><CheckSquare aria-hidden="true" /> Tareas</button>}
        <label className={s.busca}><Search aria-hidden="true" /><input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar en las páginas" aria-label="Buscar en las páginas" /></label>
        {!pages ? <p className={s.aviso}><Loader2 className={s.gira} /> Cargando…</p> : hallados ? (
          <ul className={s.hallados}>{hallados.length ? hallados.map((p) => <li key={p.id}><button type="button" className={s.ir} onClick={() => void abrir(p.id)}><span className={s.icono} aria-hidden="true">{p.icon || <FileText />}</span><span className={s.recorta}><Nombre p={p} />{p.snippet && <small data-no-i18n>{p.snippet}</small>}</span></button></li>) : <li className={s.aviso}>Nada con esas palabras.</li>}</ul>
        ) : (
          <nav className={s.arbol}>
            {grupo("Del equipo", "equipo", Users, "Aún no hay páginas compartidas.")}
            {grupo("Privadas", "privada", Lock, "Solo tú ves las que crees aquí.")}
          </nav>
        )}
        {!invitado && <button type="button" className={s.pie} onClick={() => void verPapelera()}><Trash2 /> Papelera</button>}
      </aside>

      <main className={s.hoja}>
        {(id || creando || papelera || enTareas) && <button type="button" className={s.volver} onClick={async () => { onSeccion("pages"); await enviar(); if (sucio.current) return; pedida.current = ""; mostrar(null); setId(null); setCreando(false); setPapelera(null); void cargarLista(); }}><ArrowLeft /> Páginas</button>}
        {error && !enTareas && <div className={s.error} role="alert"><span>{error}</span><button type="button" aria-label="Cerrar" onClick={() => setError("")}><X /></button></div>}
        {choque && !enTareas && (
          <div className={s.choque} role="alert">
            <p><b data-no-i18n>{choque.updatedBy}</b> <span>cambió esta página mientras la editabas.</span></p>
            <button type="button" onClick={() => { mostrar(choque); void cargarLista(); }}>Ver su versión</button>
            <button type="button" onClick={() => { if (!vivo.current) return; vivo.current = { ...vivo.current, version: choque.version }; frenado.current = false; setChoque(null); void enviar(); }}>Dejar la mía</button>
            <small>La otra queda en el historial.</small>
          </div>
        )}

        {enTareas ? <PaginaTareas /> : papelera ? (
          <div className={s.papelera}>
            <h2>Papelera</h2>
            <p className={s.aviso}>Se borran solas a los 30 días.</p>
            {papelera.length ? <ul>{papelera.map((p) => (
              <li key={p.id}>
                <span className={s.icono} aria-hidden="true">{p.icon || <FileText />}</span><span className={s.recorta}><Nombre p={p} /><small>{formatDateTimeBogota(p.deletedAt || p.updatedAt)}</small></span>
                <button type="button" onClick={() => void intentar(async () => { await intranetFetch(`/api/pages/${p.id}/restore`, { method: "POST" }); setPapelera((l) => l && l.filter((x) => x.id !== p.id)); await cargarLista(); })}><RotateCcw /> Recuperar</button>
                <Menu etiqueta="Borrar del todo" icono={<Trash2 />} clase={s.chico}>{(cerrar) => <><p>Se borra para siempre, con sus subpáginas.</p><button type="button" className={s.peligro} onClick={() => { cerrar(); void intentar(async () => { await intranetFetch("/api/pages/" + p.id, { method: "DELETE" }); setPapelera((l) => l && l.filter((x) => x.id !== p.id)); }); }}><Trash2 /> Borrar para siempre</button></>}</Menu>
              </li>
            ))}</ul> : <p className={s.aviso}>La papelera está vacía.</p>}
          </div>
        ) : !id ? (invitado ? <p className={s.aviso}>Elige una página para verla.</p> : galeria) : !page ? <p className={s.aviso}><Loader2 className={s.gira} /> Cargando…</p> : (
          <article key={page.id}>
            <header className={s.cabeza}>
              <nav className={s.camino} aria-label="Dónde está">{camino.map((p) => <button key={p.id} type="button" onClick={() => void abrir(p.id)}><span aria-hidden="true">{p.icon}</span> <Nombre p={p} /> <ChevronRight aria-hidden="true" /></button>)}</nav>
              <span className={s.estado} role="status">{vieja ? "" : !page.canEdit ? "Solo lectura" : ({ "": "", pendiente: "Sin guardar", guardando: "Guardando…", guardado: "Guardado", error: "Sin guardar" } as const)[estado]}</span>
              <Menu etiqueta="Compartir" icono={page.scope === "equipo" ? <Users /> : <Lock />} texto={page.scope === "equipo" ? "Del equipo" : "Privada"} clase={s.borde}>
                {() => raiz && raiz.id !== page.id ? <><p>Tiene los mismos permisos que la página principal.</p><button type="button" onClick={() => void abrir(raiz.id)}><FileText /> Abrir la principal</button></> : !page.canOwn ? <p>La compartió <b data-no-i18n>{page.createdBy}</b>.</p> : (
                  <>
                    {([["privada", false, "Solo yo", Lock], ["equipo", false, "El equipo la lee", FileText], ["equipo", true, "El equipo la edita", Users]] as const).map(([scope, teamEdit, nombre, Icono]) => (
                      <button key={nombre} type="button" aria-pressed={page.scope === scope && (scope === "privada" || page.teamEdit === teamEdit)} onClick={() => void intentar(async () => {
                        const { page: n } = await intranetFetch<{ page: PageFull }>("/api/pages/" + page.id, { method: "PATCH", body: JSON.stringify({ scope, teamEdit }) });
                        if (vivo.current?.id === n.id) { vivo.current = { ...vivo.current, scope: n.scope, teamEdit: n.teamEdit, canEdit: n.canEdit, canOwn: n.canOwn, canTrash: n.canTrash }; setPage(vivo.current); }
                        await cargarLista();
                      })}><Icono /> {nombre}</button>
                    ))}
                    <p>Vale también para sus subpáginas.</p>
                  </>
                )}
              </Menu>
              <Menu etiqueta="Más opciones" icono={<MoreHorizontal />} clase={s.borde}>
                {(cerrar) => (
                  <>
                    {!invitado && <button type="button" onClick={() => { cerrar(); void intentar(async () => { await enviar(); const { page: n } = await intranetFetch<{ page: PageFull }>(`/api/pages/${page.id}/copy`, { method: "POST" }); await cargarLista(); await abrir(n.id); }); }}><Copy /> Duplicar</button>}
                    <button type="button" onClick={() => { cerrar(); void intentar(async () => { await enviar(); setVersiones((await intranetFetch<{ versions: Version[] }>(`/api/pages/${page.id}/versions`)).versions); }); }}><History /> Historial</button>
                    {(page.parentId ? page.canEdit : page.canOwn) && (["up", "down"] as const).map((dir) => <button key={dir} type="button" onClick={() => void intentar(async () => { await intranetFetch(`/api/pages/${page.id}/move`, { method: "POST", body: JSON.stringify({ dir }) }); await cargarLista(); })}>{dir === "up" ? <><ArrowUp /> Subir en la lista</> : <><ArrowDown /> Bajar en la lista</>}</button>)}
                    {page.canTrash && <button type="button" className={s.peligro} onClick={() => { cerrar(); void aPapelera(page); }}><Trash2 /> Mandar a la papelera</button>}
                  </>
                )}
              </Menu>
            </header>

            {versiones && (
              <div className={s.historial}>
                <div className={s.fila}><b>Historial</b><button type="button" aria-label="Cerrar el historial" onClick={() => { setVersiones(null); setVieja(null); }}><X /></button></div>
                {versiones.length ? <ul>{versiones.map((v) => <li key={v.id}><button type="button" aria-pressed={vieja?.id === v.id} onClick={() => void intentar(async () => setVieja((await intranetFetch<{ version: Version }>(`/api/pages/${page.id}/versions/${v.id}`)).version))}>{formatDateTimeBogota(v.savedAt)} · <span data-no-i18n>{v.savedBy}</span></button></li>)}</ul> : <p className={s.aviso}>Todavía no hay versiones anteriores.</p>}
                {vieja && page.canEdit && <button type="button" className={s.principal} onClick={() => { cambiar({ title: vieja.title, icon: vieja.icon || "", blocks: vieja.blocks || [] }); setVieja(null); setVersiones(null); }}><RotateCcw /> Volver a esta versión</button>}
              </div>
            )}

            <div className={s.titular}>
              {editable ? (
                <Menu etiqueta="Cambiar el ícono" icono={<span aria-hidden="true">{page.icon || <FileText />}</span>} clase={s.emoji}>
                  {(cerrar) => <><div className={s.iconos}>{ICONOS.map((i) => <button key={i} type="button" aria-label={i} onClick={() => { cerrar(); cambiar({ icon: i }); }}>{i}</button>)}</div>{page.icon && <button type="button" onClick={() => { cerrar(); cambiar({ icon: "" }); }}><X /> Quitar ícono</button>}</>}
                </Menu>
              ) : <span className={s.emoji} aria-hidden="true">{(vieja || page).icon || <FileText />}</span>}
              {editable ? <textarea ref={titulo} rows={1} value={page.title} maxLength={200} placeholder="Sin título" aria-label="Título de la página" onChange={(e) => cambiar({ title: e.target.value.replace(/\n/g, " ") })} onKeyDown={(e) => { if (e.key === "Enter" && !e.nativeEvent.isComposing) { e.preventDefault(); setAlPrimero((n) => n + 1); } }} /> : <h1 data-no-i18n={(vieja || page).title ? true : undefined}>{(vieja || page).title || "Sin título"}</h1>}
            </div>
            <PageEditor key={page.id + (vieja?.id || "")} page={page.id} blocks={vieja?.blocks || page.blocks} editable={editable} pages={mapa} focusFirst={alPrimero} onChange={(blocks) => cambiar({ blocks })} onOpen={(x) => void abrir(x)} onSubpage={() => subpagina(page.id)} onError={setError} />
            <footer className={s.ultima}><span data-no-i18n>{page.updatedBy}</span> · {formatDateTimeBogota(page.updatedAt)}</footer>
          </article>
        )}
      </main>
    </div>
    </TareasCtx.Provider>
  );
}
