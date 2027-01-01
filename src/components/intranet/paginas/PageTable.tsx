"use client";

import { useState, type DragEvent } from "react";
import { Columns3, MoreHorizontal, Plus, Table2, Trash2 } from "lucide-react";
import { local, uid, type Col, type ColType, type Row, type TableData } from "./modelo";
import Menu from "./Menu";
import s from "./paginas.module.css";

const TIPOS: [ColType, string][] = [["text", "Texto"], ["number", "Número"], ["date", "Fecha"], ["check", "Casilla"], ["option", "Opciones"]];
const TONOS = [s.tonoA, s.tonoB, s.tonoC, s.tonoD];

/** Tabla de datos: la misma información como tabla o como tablero. */
export default function PageTable({ data, editable, onChange }: { data: TableData; editable: boolean; onChange: (t: TableData) => void }) {
  const [over, setOver] = useState<string | null>(null);
  const [nueva, setNueva] = useState("");
  const { cols, rows, view } = data;
  const grupo = cols.find((c) => c.type === "option");
  const setCol = (id: string, p: Partial<Col>) => onChange({ ...data, cols: cols.map((c) => (c.id === id ? { ...c, ...p } : c)) });
  const setCell = (row: string, col: string, v: string | boolean) => onChange({ ...data, rows: rows.map((r) => (r.id === row ? { ...r, cells: { ...r.cells, [col]: v } } : r)) });
  const addRow = (cells: Row["cells"] = {}) => onChange({ ...data, rows: [...rows, { id: uid(), cells }] });
  const delRow = (id: string) => onChange({ ...data, rows: rows.filter((r) => r.id !== id) });
  const setType = (c: Col, type: ColType) => {
    // Al pasar a opciones, lo escrito se vuelve la lista; al salir de ellas, queda el texto.
    const label = (v: unknown) => c.options?.find((o) => o.id === v)?.label || "";
    const textos = [...new Set(rows.map((r) => String(r.cells[c.id] ?? "").trim()).filter((v) => v && v !== "true"))].slice(0, 30);
    const options = type === "option" ? (textos.length && c.type !== "option" ? textos : ["Opción 1", "Opción 2"].map(local)).map((l) => ({ id: uid(), label: l.slice(0, 60) })) : undefined;
    onChange({
      ...data, cols: cols.map((x) => (x.id === c.id ? { id: c.id, name: c.name, type, ...(options ? { options } : {}) } : x)),
      rows: rows.map((r) => {
        const old = r.cells[c.id], text = c.type === "option" ? label(old) : typeof old === "string" ? old : "";
        const v = type === "option" ? options!.find((o) => o.label === text.trim())?.id || "" : type === "number" ? (Number.isFinite(Number(text)) ? text : "") : type === "date" ? (/^\d{4}-\d\d-\d\d$/.test(text) ? text : "") : type === "check" ? false : text;
        return { ...r, cells: { ...r.cells, [c.id]: v } };
      }),
    });
  };
  const tono = (c: Col, v: unknown) => TONOS[Math.max(0, (c.options || []).findIndex((o) => o.id === v)) % TONOS.length];

  const celda = (r: Row, c: Col) => {
    const v = r.cells[c.id], nombre = c.name || "Columna";
    if (c.type === "check") return <input type="checkbox" checked={v === true} disabled={!editable} onChange={(e) => setCell(r.id, c.id, e.target.checked)} aria-label={nombre} className={s.casilla} />;
    if (c.type === "option") return (
      <select value={String(v ?? "")} disabled={!editable} onChange={(e) => setCell(r.id, c.id, e.target.value)} aria-label={nombre} className={`${s.opcion} ${v ? tono(c, v) : ""}`}>
        <option value="">—</option>
        {(c.options || []).map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}
      </select>
    );
    return <input type={c.type} step="any" value={String(v ?? "")} readOnly={!editable} onChange={(e) => setCell(r.id, c.id, e.target.value)} aria-label={nombre} className={s.celda} />;
  };

  const opciones = (c: Col, cerrar: () => void) => (
    <>
      <label>Nombre<input value={c.name} maxLength={80} onChange={(e) => setCol(c.id, { name: e.target.value })} /></label>
      <label>Tipo<select value={c.type} onChange={(e) => setType(c, e.target.value as ColType)}>{TIPOS.map(([t, l]) => <option key={t} value={t}>{l}</option>)}</select></label>
      {c.type === "option" && (
        <fieldset>
          <legend>Opciones</legend>
          {(c.options || []).map((o) => (
            <span key={o.id} className={s.fila}>
              <input value={o.label} maxLength={60} aria-label="Opción" onChange={(e) => setCol(c.id, { options: c.options!.map((x) => (x.id === o.id ? { ...x, label: e.target.value } : x)) })} />
              <button type="button" aria-label="Quitar opción" onClick={() => setCol(c.id, { options: c.options!.filter((x) => x.id !== o.id) })}><Trash2 /></button>
            </span>
          ))}
          <form className={s.fila} onSubmit={(e) => { e.preventDefault(); if (!nueva.trim()) return; setCol(c.id, { options: [...(c.options || []), { id: uid(), label: nueva.trim() }] }); setNueva(""); }}>
            <input value={nueva} maxLength={60} placeholder="Nueva opción" aria-label="Nueva opción" onChange={(e) => setNueva(e.target.value)} />
            <button type="submit" aria-label="Agregar opción"><Plus /></button>
          </form>
        </fieldset>
      )}
      {cols.length > 1 && <button type="button" className={s.peligro} onClick={() => { cerrar(); onChange({ ...data, cols: cols.filter((x) => x.id !== c.id) }); }}><Trash2 /> Borrar columna</button>}
    </>
  );

  const suelta = (e: DragEvent, estado: string) => {
    e.preventDefault();
    setOver(null);
    const id = e.dataTransfer.getData("text/fila");
    if (id && grupo && rows.some((r) => r.id === id)) setCell(id, grupo.id, estado);
  };
  const titulo = cols.find((c) => c.type === "text") || cols[0];

  return (
    <div className={s.tablaBloque}>
      <div className={s.tablaBarra} role="group" aria-label="Cómo verla">
        <button type="button" aria-pressed={view === "table"} onClick={() => onChange({ ...data, view: "table" })} disabled={!editable}><Table2 /> Tabla</button>
        <button type="button" aria-pressed={view === "board"} onClick={() => onChange({ ...data, view: "board" })} disabled={!editable || !grupo} title={grupo ? undefined : "Agrega una columna de opciones para verla como tablero"}><Columns3 /> Tablero</button>
      </div>
      {view === "board" && grupo ? (
        <div className={s.tablero}>
          {[...(grupo.options || []), { id: "", label: "Sin estado" }].map((o) => {
            const suyas = rows.filter((r) => (o.id ? r.cells[grupo.id] === o.id : !(grupo.options || []).some((x) => x.id === r.cells[grupo.id])));
            if (!o.id && !suyas.length) return null;
            return (
              <div key={o.id} className={`${s.columna} ${over === o.id ? s.encima : ""}`} onDragOver={(e) => { if (!editable) return; e.preventDefault(); setOver(o.id); }} onDragLeave={() => setOver(null)} onDrop={(e) => suelta(e, o.id)}>
                <h4 className={o.id ? tono(grupo, o.id) : ""}>{o.id ? <span data-no-i18n>{o.label}</span> : o.label} <small>{suyas.length}</small></h4>
                {suyas.map((r) => (
                  <div key={r.id} className={s.tarjeta} draggable={editable} onDragStart={(e) => { e.stopPropagation(); e.dataTransfer.setData("text/fila", r.id); }}>
                    {editable && <button type="button" className={s.quitar} aria-label="Borrar tarjeta" onClick={() => delRow(r.id)}><Trash2 /></button>}
                    {[titulo, ...cols.filter((c) => c !== titulo)].map((c) => (c === titulo ? <div key={c.id} className={s.tarjetaTitulo}>{celda(r, c)}</div> : <div key={c.id} className={s.dato}><span>{c.name}</span>{celda(r, c)}</div>))}
                  </div>
                ))}
                {editable && <button type="button" className={s.mas} onClick={() => addRow(o.id ? { [grupo.id]: o.id } : {})}><Plus /> Agregar</button>}
              </div>
            );
          })}
        </div>
      ) : (
        <div className={s.rueda}>
          <table>
            <thead><tr>
              {cols.map((c) => (
                <th key={c.id} scope="col"><span className={s.fila}><span data-no-i18n className={s.colNombre}>{c.name || "—"}</span>{editable && <Menu etiqueta="Opciones de la columna" icono={<MoreHorizontal />}>{(cerrar) => opciones(c, cerrar)}</Menu>}</span></th>
              ))}
              {editable && <th className={s.angosta}><button type="button" aria-label="Agregar columna" disabled={cols.length >= 20} onClick={() => onChange({ ...data, cols: [...cols, { id: uid(), name: local("Columna"), type: "text" }] })}><Plus /></button></th>}
            </tr></thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id}>{cols.map((c) => <td key={c.id}>{celda(r, c)}</td>)}{editable && <td className={s.angosta}><button type="button" aria-label="Borrar fila" onClick={() => delRow(r.id)}><Trash2 /></button></td>}</tr>
              ))}
            </tbody>
          </table>
          {editable && <button type="button" className={s.mas} disabled={rows.length >= 500} onClick={() => addRow()}><Plus /> Agregar fila</button>}
        </div>
      )}
    </div>
  );
}
