"use client";
import { useEffect, useId, useRef, useState } from "react";
import DecimalInput from "@/components/commercial/DecimalInput";
import PanelIcon from "@/components/admin/PanelIcon";
import {packagePrice,kilogramsToGrams} from '@/lib/commercial/package-price.mjs';
import {formatDecimal} from '@/lib/commercial/format.mjs';
import { saveProductRow } from "@/app/admin/commercial-actions";

const columns = [
  { name: "sku", label: "Código", required: true, maxLength: 60 },
  { name: "name", label: "Producto", required: true, maxLength: 160 },
  { Input: DecimalInput, decimals: 3, name: "reference_weight_kg", label: "Peso (kg)", maxLength: 12 },
  { Input: DecimalInput, decimals: 0, name: "price_per_kg", label: "Precio ($/kg)", maxLength: 13 },
];
function fields(product) {
  return { sku: product?.sku ?? "", name: product?.name ?? "", reference_weight_kg: product?product.nominal_weight_grams==null?'':String(product.nominal_weight_grams/1000):'0.450', price_per_kg: product?String(product.price_per_kg??''):'1000' };
}
function ProductRow({ initial, onRemove }) {
  const formId = useId();
  const [record, setRecord] = useState(initial);
  const [values, setValues] = useState(() => fields(initial));
  const [editing, setEditing] = useState(!initial);
  const [pending, setPending] = useState(false);
  const [blocked, setBlocked] = useState(false);
  const [message, setMessage] = useState(null);
  useEffect(() => {
    if (!message || message.error) return;
    const timeout = setTimeout(() => setMessage(null), 2500);
    return () => clearTimeout(timeout);
  }, [message]);
  const disabled = !editing || pending || blocked;
  let calculated=null;
  try{calculated=packagePrice(kilogramsToGrams(values.reference_weight_kg),values.price_per_kg);}catch{}
  function change(key, value) {
    setValues(previous => ({ ...previous, [key]: value }));
    setMessage(null);
  }
  async function submit(event) {
    event.preventDefault();
    if (disabled) return;
    const form = new FormData(event.currentTarget);
    setPending(true);
    setMessage(null);
    try {
      const result = await saveProductRow(form);
      if (result.error) {
        setMessage({ error: true, text: result.error });
        setBlocked(Boolean(result.reloadRequired));
      } else {
        setRecord(result.record);
        setValues(fields(result.record));
        setEditing(false);
        setMessage({ text: "Guardado" });
      }
    } catch {
      setBlocked(!record);
      setMessage({ error: true, text: !record
        ? "No pudimos confirmar el alta. Recargá y comprobá si el producto se creó antes de intentar nuevamente."
        : "No pudimos confirmar el guardado. Se conserva lo escrito; intentá nuevamente." });
    } finally { setPending(false); }
  }
  return <tr className={message?.error ? "dispatch-row-error" : ""} aria-busy={pending}>
    {columns.map(({ name, label, Input = "input", ...attributes }) => <td key={name}><Input {...attributes} aria-label={label} form={formId} name={name} value={values[name]} disabled={disabled} onChange={event => change(name, event.target.value)} /></td>)}
    <td><output aria-label="Precio calculado por paquete">{((!editing&&record?record.unit_price:calculated)==null?"—":formatDecimal(!editing&&record?record.unit_price:calculated,0))}</output>{record&&!record.price_per_kg&&<small>Completá el precio por kg al editar.</small>}</td>
    <td className="dispatch-row-actions"><form id={formId} className="dispatch-row-buttons" onSubmit={submit}>
      <input type="hidden" name="id" value={record?.id ?? ""} /><input type="hidden" name="version" value={record?.version ?? ""} />
      {editing&&<button type="submit" className="table-icon-button" aria-label={pending ? "Guardando producto" : "Guardar producto"} title={pending ? "Guardando…" : "Guardar"} disabled={disabled}><PanelIcon name="save" /></button>}
      {record && !editing && <button type="button" className="table-icon-button" aria-label="Editar producto" title="Editar" disabled={editing || pending || blocked} onClick={() => { setEditing(true); setMessage(null); }}><PanelIcon name="edit" /></button>}
    </form>
    {!record && <button type="button" className="dispatch-remove" disabled={pending || blocked} onClick={onRemove}>Quitar fila</button>}
    {message && <p role={message.error ? "alert" : "status"}>{message.text}</p>}
    </td>
  </tr>;
}
export default function ProductTable({ products, searching }) {
  const [drafts, setDrafts] = useState([]);
  const sequence = useRef(0);
  return <section aria-label="Productos del catálogo">
    <div className="commerce-table-wrap dispatch-sheet product-sheet" role="region" aria-label="Tabla editable de productos" tabIndex={0}>
      <table className="commerce-table"><caption className="commerce-visually-hidden">Productos y precios en pesos uruguayos</caption><thead><tr>{columns.map(column => <th key={column.name} scope="col">{column.label}</th>)}<th scope="col">Precio ($/un.)</th><th scope="col" className="product-add-cell"><button type="button" className="dispatch-add-row" aria-label="Crear producto" title="Crear producto" onClick={() => { const key = ++sequence.current; setDrafts(previous => [...previous, key]); }}>+</button></th></tr></thead>
        <tbody>{drafts.map(key => <ProductRow key={`new-${key}`} onRemove={() => setDrafts(previous => previous.filter(value => value !== key))} />)}{products.map(product => <ProductRow key={product.id} initial={product} />)}</tbody>
      </table>
    </div>
    {!products.length && !drafts.length && <p className="commerce-empty">{searching ? "No encontramos productos con ese nombre." : "Todavía no hay productos registrados."}</p>}
  </section>;
}
