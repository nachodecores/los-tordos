"use client";
import { useEffect, useId, useRef, useState } from "react";
import PanelIcon from "@/components/admin/PanelIcon";
import { saveCustomerRow, deleteCustomerRow } from "@/app/admin/commercial-actions";

function addressOf(record) {
  return Array.isArray(record?.commercial_addresses) ? record.commercial_addresses[0] : record?.commercial_addresses;
}
function fields(record) {
  const address = addressOf(record);
  return { name: record?.name ?? "", phone: record?.phone ?? "", address_text: address?.address_text ?? "", notes: address?.notes ?? "" };
}
function CustomerRow({ initial, onRemove, authors, currentUser }) {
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
  const address = addressOf(record);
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
      const result = await saveCustomerRow(form);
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
        ? "No pudimos confirmar el alta. Recargá y comprobá si el cliente se creó antes de intentar nuevamente."
        : "No pudimos confirmar el guardado. Se conserva lo escrito; intentá nuevamente." });
    } finally { setPending(false); }
  }
  async function remove() {
    if(pending||blocked)return;
    if(!record){onRemove();return;}
    if(!window.confirm(`¿Eliminar a ${record.name} de la lista de clientes? Se conserva su historial.`))return;
    setPending(true);setMessage(null);
    try{const result=await deleteCustomerRow(record.id,record.version);if(result.error){setMessage({error:true,text:result.error});setBlocked(Boolean(result.reloadRequired));}else onRemove();}
    catch{setBlocked(true);setMessage({error:true,text:'No pudimos confirmar la eliminación. Recargá para comprobar el estado.'});}
    finally{setPending(false);}
  }
  return <tr className={message?.error ? "dispatch-row-error" : ""} aria-busy={pending}>
    <td><input aria-label="Nombre del cliente" form={formId} name="name" required maxLength={160} value={values.name} disabled={disabled} onChange={event => change("name", event.target.value)} /></td>
    <td><input aria-label="Teléfono con código de país" form={formId} name="phone" type="tel" required maxLength={30} placeholder="+598…" value={values.phone} disabled={disabled} onChange={event => change("phone", event.target.value)} /></td>
    <td><textarea aria-label="Dirección de entrega" form={formId} name="address_text" required maxLength={500} rows={2} value={values.address_text} disabled={disabled} onChange={event => change("address_text", event.target.value)} /></td>
    <td><textarea aria-label="Observaciones" form={formId} name="notes" maxLength={1000} rows={2} value={values.notes} disabled={disabled} onChange={event => change("notes", event.target.value)} /></td>
    <td>{record?.created_by===currentUser?.id&&currentUser?currentUser.name:authors.find(author=>author.id===record?.created_by)?.name??'—'}</td>
    <td className="dispatch-row-actions"><form id={formId} className="dispatch-row-buttons" onSubmit={submit}>
      <input type="hidden" name="id" value={record?.id ?? ""} /><input type="hidden" name="version" value={record?.version ?? ""} /><input type="hidden" name="address_version" value={address?.version ?? ""} />
      <button type="submit" className="table-icon-button" aria-label={pending ? "Guardando cliente" : "Guardar cliente"} title={pending ? "Guardando…" : "Guardar"} disabled={disabled}><PanelIcon name="save" /></button>
      {record && <button type="button" className="table-icon-button" aria-label="Editar cliente" title="Editar" disabled={editing || pending || blocked} onClick={() => { setEditing(true); setMessage(null); }}><PanelIcon name="edit" /></button>}
      <button type="button" className="table-icon-button" aria-label="Eliminar cliente" title="Eliminar" disabled={pending||blocked} onClick={remove}><PanelIcon name="delete"/></button>
    </form>
    {message && <p role={message.error ? "alert" : "status"}>{message.text}</p>}
    </td>
  </tr>;
}
export default function CustomerTable({ customers, searching, authors=[], currentUser }) {
  const [drafts, setDrafts] = useState([]);
  const [removed,setRemoved]=useState([]);
  const visible=customers.filter(customer=>!removed.includes(customer.id));
  const sequence = useRef(0);
  return <section aria-label="Clientes de vendedores">
    <div className="dispatch-toolbar"><button type="button" onClick={() => { const key = ++sequence.current; setDrafts(previous => [...previous, key]); }}>Crear cliente</button></div>
    <div className="commerce-table-wrap dispatch-sheet retail-customer-sheet" role="region" aria-label="Tabla editable de clientes" tabIndex={0}>
      <table className="commerce-table"><caption className="commerce-visually-hidden">Clientes registrados</caption><thead><tr><th scope="col">Nombre</th><th scope="col">Teléfono</th><th scope="col">Dirección de entrega</th><th scope="col">Observaciones</th><th scope="col">Agregado por</th><th scope="col">Acciones</th></tr></thead>
        <tbody>{drafts.map(key => <CustomerRow key={`new-${key}`} authors={authors} currentUser={currentUser} onRemove={() => setDrafts(previous => previous.filter(value => value !== key))} />)}{visible.map(customer => <CustomerRow key={customer.id} initial={customer} authors={authors} currentUser={currentUser} onRemove={()=>setRemoved(previous=>[...previous,customer.id])} />)}</tbody>
      </table>
    </div>
    {!visible.length && !drafts.length && <p className="commerce-empty">{searching ? "No encontramos clientes con ese nombre." : "Todavía no hay clientes registrados."}</p>}
  </section>;
}
