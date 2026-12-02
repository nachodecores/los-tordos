"use client";
import { useEffect, useId, useRef, useState } from "react";
import DecimalInput from "@/components/commercial/DecimalInput";
import PanelIcon from "@/components/admin/PanelIcon";
import { saveProductRow } from "@/app/admin/commercial-actions";

const columns = [
  { name: "sku", label: "Código", required: true, maxLength: 60 },
  { name: "name", label: "Producto", required: true, maxLength: 160 },
  { name: "nominal_weight_grams", label: "Peso nominal (g)", type: "number", min: 1, max: 2147483647, step: 1 },
  { Input: DecimalInput, decimals: 0, name: "unit_price", label: "Precio por paquete (UYU)", inputMode: "decimal", placeholder: "Sin definir" },
];
function fields(product) {
  return { sku: product?.sku ?? "", name: product?.name ?? "", nominal_weight_grams: String(product?.nominal_weight_grams ?? ""), unit_price: String(product?.unit_price ?? ""), active: product?.active ?? false };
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
    <td><label className="dairy-customer-active"><input aria-label="Producto habilitado" form={formId} name="active" type="checkbox" checked={values.active} disabled={disabled} onChange={event => change("active", event.target.checked)} />{values.active ? "Habilitado" : "Deshabilitado"}</label></td>
    <td className="dispatch-row-actions"><form id={formId} className="dispatch-row-buttons" onSubmit={submit}>
      <input type="hidden" name="id" value={record?.id ?? ""} /><input type="hidden" name="version" value={record?.version ?? ""} />
      <button type="submit" className="table-icon-button" aria-label={pending ? "Guardando producto" : "Guardar producto"} title={pending ? "Guardando…" : "Guardar"} disabled={disabled}><PanelIcon name="save" /></button>
      {record && <button type="button" className="table-icon-button" aria-label="Editar producto" title="Editar" disabled={editing || pending || blocked} onClick={() => { setEditing(true); setMessage(null); }}><PanelIcon name="edit" /></button>}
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
    <div className="dispatch-toolbar"><button type="button" onClick={() => { const key = ++sequence.current; setDrafts(previous => [...previous, key]); }}>Crear producto</button><p>Podés dejar peso y precio sin definir mientras el producto esté deshabilitado.</p></div>
    <div className="commerce-table-wrap dispatch-sheet product-sheet" role="region" aria-label="Tabla editable de productos" tabIndex={0}>
      <table className="commerce-table"><caption className="commerce-visually-hidden">Productos y precios en pesos uruguayos</caption><thead><tr>{columns.map(column => <th key={column.name} scope="col">{column.label}</th>)}<th scope="col">Estado</th><th scope="col">Acciones</th></tr></thead>
        <tbody>{drafts.map(key => <ProductRow key={`new-${key}`} onRemove={() => setDrafts(previous => previous.filter(value => value !== key))} />)}{products.map(product => <ProductRow key={product.id} initial={product} />)}</tbody>
      </table>
    </div>
    {!products.length && !drafts.length && <p className="commerce-empty">{searching ? "No encontramos productos con ese nombre." : "Todavía no hay productos registrados."}</p>}
  </section>;
}
