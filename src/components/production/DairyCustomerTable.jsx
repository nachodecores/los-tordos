"use client";
import { useEffect, useId, useRef, useState } from "react";
import DecimalInput from "@/components/commercial/DecimalInput";
import PanelIcon from "@/components/admin/PanelIcon";
import { saveDairyCustomerRow } from "@/app/admin/dairy-customers/actions";

const priceColumns = [
  ["provolone_price_per_kg", "Provo / kg"],
  ["parmesan_price_per_kg", "Parme / kg"],
  ["portion_price_per_package", "Paquete"],
];
function fields(customer) {
  return {
    name: customer?.name ?? "",
    active: customer?.active ?? true,
    ...Object.fromEntries(priceColumns.map(([key]) => [key, customer?.[key] ?? ""])),
  };
}
function CustomerRow({ initial, onRemove }) {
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
      const result = await saveDairyCustomerRow(form);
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
        ? "No pudimos confirmar el alta. Recargá la página y comprobá si el cliente se creó antes de intentar nuevamente."
        : "No pudimos confirmar el guardado. Se conserva lo escrito; intentá nuevamente." });
    } finally { setPending(false); }
  }
  return <tr className={message?.error ? "dispatch-row-error" : ""} aria-busy={pending}>
    <td><input aria-label="Nombre del cliente" form={formId} name="name" required maxLength={160} value={values.name} disabled={disabled} onChange={event => change("name", event.target.value)} /></td>
    {priceColumns.map(([key, label]) => <td key={key}><DecimalInput decimals={0} aria-label={`${label} en pesos uruguayos`} form={formId} name={key} inputMode="decimal" placeholder="Sin definir" value={values[key]} disabled={disabled} onChange={event => change(key, event.target.value)} /></td>)}
    <td><label className="dairy-customer-active"><input aria-label="Cliente activo" form={formId} name="active" type="checkbox" checked={values.active} disabled={disabled} onChange={event => change("active", event.target.checked)} />{values.active ? "Activo" : "Inactivo"}</label></td>
    <td className="dispatch-row-actions">
      <form id={formId} className="dispatch-row-buttons" onSubmit={submit}>
        <input type="hidden" name="id" value={record?.id ?? ""} /><input type="hidden" name="version" value={record?.version ?? ""} />
        <button type="submit" className="table-icon-button" aria-label={pending ? "Guardando cliente" : "Guardar cliente"} title={pending ? "Guardando…" : "Guardar"} disabled={disabled}><PanelIcon name="save" /></button>
        {record && <button type="button" className="table-icon-button" aria-label="Editar cliente" title="Editar" disabled={editing || pending || blocked} onClick={() => { setEditing(true); setMessage(null); }}><PanelIcon name="edit" /></button>}
      </form>
      {!record && <button type="button" className="dispatch-remove" disabled={pending || blocked} onClick={onRemove}>Quitar fila</button>}
      {message && <p role={message.error ? "alert" : "status"}>{message.text}</p>}
    </td>
  </tr>;
}
export default function DairyCustomerTable({ customers, searching }) {
  const [drafts, setDrafts] = useState([]);
  const sequence = useRef(0);
  return <section aria-label="Clientes por mayor">
    <div className="dispatch-toolbar"><button type="button" onClick={() => { const key = ++sequence.current; setDrafts(previous => [...previous, key]); }}>Crear cliente</button><p>Precios en pesos uruguayos. Usá Editar para modificar una fila guardada.</p></div>
    <div className="commerce-table-wrap dispatch-sheet dairy-customer-sheet" role="region" aria-label="Tabla editable de clientes por mayor" tabIndex={0}>
      <table className="commerce-table"><caption className="commerce-visually-hidden">Clientes por mayor y precios en pesos uruguayos</caption>
        <thead><tr><th scope="col">Cliente</th>{priceColumns.map(([key, label]) => <th key={key} scope="col">{label}</th>)}<th scope="col">Estado</th><th scope="col">Acciones</th></tr></thead>
        <tbody>{drafts.map(key => <CustomerRow key={`new-${key}`} onRemove={() => setDrafts(previous => previous.filter(value => value !== key))} />)}{customers.map(customer => <CustomerRow key={customer.id} initial={customer} />)}</tbody>
      </table>
    </div>
    {!customers.length && !drafts.length && <p className="commerce-empty">{searching ? "No encontramos clientes con ese nombre." : "Todavía no hay clientes por mayor."}</p>}
  </section>;
}
