"use client";
import { useEffect, useId, useRef, useState } from "react";
import PanelIcon from "@/components/admin/PanelIcon";
import DateInput from "@/components/commercial/DateInput";
import { formatDateOnly } from "@/lib/commercial/format.mjs";
import { saveProductionRow, deleteProductionRow,productionSuggestion } from "@/app/admin/production/actions";

function weekday(value){
 const date=new Date(`${value}T12:00:00Z`);
 return ['domingo','lunes','martes','miércoles','jueves','viernes','sábado'][date.getUTCDay()]??'';
}

function CommentPreview({text}){
 const id=useId();
 if(!text)return <span>—</span>;
 return <><button type="button" className="production-comment-preview" popoverTarget={id} aria-label="Ver comentario completo">{text}</button><div id={id} popover="auto" className="production-comment-popup" role="note"><button type="button" className="production-comment-close" popoverTarget={id} popoverTargetAction="hide" aria-label="Cerrar comentario">×</button><p>{text}</p></div></>;
}
function fields(record) {
  return { elaboration_date: record?.elaboration_date ?? "", milk_liters: String(record?.milk_liters ?? ""), provolone_count: String(record?.provolone_count ?? 0), parmesan_count: String(record?.parmesan_count ?? 0), comment:record?.comment??'' };
}
function ProductionModal({ record,defaults,canDelete, onClose, onSaved, onDeleted }) {
  const dialog = useRef(null);
  const titleId = useId();
  const [values, setValues] = useState(() => fields(record??defaults));
  const [pending, setPending] = useState(false);
  const [blocked, setBlocked] = useState(false);
  const [error, setError] = useState("");
  const dirty = JSON.stringify(values) !== JSON.stringify(fields(record??defaults));
  useEffect(() => {
    const element = dialog.current;
    const previousFocus = document.activeElement;
    const previousOverflow = document.body.style.overflow;
    element.showModal();
    document.body.style.overflow = "hidden";
    element.querySelector("form input:not([type=hidden])")?.focus();
    return () => {
      element.close();
      document.body.style.overflow = previousOverflow;
      if (previousFocus instanceof HTMLElement && previousFocus.isConnected) previousFocus.focus();
    };
  }, []);
  function requestClose() {
    if (pending) return;
    if (dirty && !window.confirm("¿Salir sin guardar los cambios de esta elaboración?")) return;
    onClose();
  }
  function outside(event) {
    if (event.target !== event.currentTarget) return;
    const rect = event.currentTarget.getBoundingClientRect();
    if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) requestClose();
  }
  function change(key, value) {
    setValues(previous => ({ ...previous, [key]: value }));
    setError("");
  }
  async function submit(event) {
    event.preventDefault();
    if (pending || blocked) return;
    const form = new FormData(event.currentTarget);
    setPending(true); setError("");
    try {
      const result = await saveProductionRow(form);
      if (result.error) { setError(result.error); setBlocked(Boolean(result.reloadRequired)); }
      else onSaved(result.record,result.stockWarning);
    } catch {
      setBlocked(!record);
      setError(!record ? "No pudimos confirmar el alta. Recargá y comprobá si se creó antes de intentar nuevamente." : "No pudimos confirmar el guardado. Se conservan los datos; intentá nuevamente.");
    } finally { setPending(false); }
  }
  async function remove() {
    if (!canDelete || !record || pending || blocked) return;
    if (!window.confirm(`¿Eliminar la elaboración del ${formatDateOnly(record.elaboration_date)}?`)) return;
    setPending(true); setError("");
    try {
      const result = await deleteProductionRow(record.id, record.version);
      if (result.error) setError(result.error); else onDeleted(record.id,result.stockWarning);
    } catch { setError("No pudimos confirmar la eliminación. Recargá para comprobar su estado."); }
    finally { setPending(false); }
  }
  return <dialog ref={dialog} className="production-modal production-row-modal" aria-labelledby={titleId} onCancel={event => { event.preventDefault(); requestClose(); }} onClick={outside}>
    <div className="production-modal-heading"><h2 id={titleId}>{record ? "Editar elaboración" : "Registrar elaboración"}</h2><button type="button" className="production-modal-close" aria-label="Cerrar formulario" title="Cerrar" disabled={pending} onClick={requestClose}><span aria-hidden="true">×</span></button></div>
    {record?.creation_source==="automatic"&&<p className="panel-muted">Cargada automáticamente al cierre del día. Podés corregirla o eliminarla si no se elaboró.</p>}
    <form className="access-form production-modal-form" onSubmit={submit} aria-busy={pending}>
      <input type="hidden" name="id" value={record?.id ?? ""} /><input type="hidden" name="version" value={record?.version ?? ""} />
      <fieldset disabled={pending || blocked}>
        <table className="production-row-editor">
          <colgroup><col className="production-row-date"/><col/><col/><col/><col className="production-row-comment"/></colgroup>
          <thead><tr><th rowSpan={2} scope="col">Fecha</th><th rowSpan={2} scope="col">Litros</th><th colSpan={2} scope="colgroup">Hormas</th><th rowSpan={2} scope="col">Comentario</th></tr><tr><th scope="col">Provo</th><th scope="col">Parme</th></tr></thead>
          <tbody><tr>
            <td><DateInput aria-label="Fecha" name="elaboration_date" required value={values.elaboration_date} onChange={value => change("elaboration_date", value)} /></td>
            <td><input aria-label="Litros de leche" name="milk_liters" inputMode="decimal" required value={values.milk_liters} onChange={event => change("milk_liters", event.target.value)} /></td>
            <td><input aria-label="Hormas de Provo" name="provolone_count" type="text" inputMode="numeric" pattern="[0-9]+" maxLength={10} required value={values.provolone_count} onChange={event => change("provolone_count", event.target.value)} /></td>
            <td><input aria-label="Hormas de Parme" name="parmesan_count" type="text" inputMode="numeric" pattern="[0-9]+" maxLength={10} required value={values.parmesan_count} onChange={event => change("parmesan_count", event.target.value)} /></td>
            <td><textarea aria-label="Comentario" className="production-comment-input" name="comment" rows={2} maxLength={1000} value={values.comment} onChange={event=>change('comment',event.target.value)}/></td>
          </tr></tbody>
        </table>
      </fieldset>
      {error && <p role="alert" className="access-error">{error}</p>}
      <div className="production-modal-actions modal-edit-actions">{record && canDelete && <button type="button" className="production-modal-delete" aria-label="Eliminar elaboración" title="Eliminar" disabled={pending || blocked} onClick={remove}><PanelIcon name="delete" /></button>}<button type="button" className="production-modal-cancel" aria-label="Cancelar" title="Cancelar" disabled={pending} onClick={requestClose}><PanelIcon name="close"/></button><button type="submit" aria-label={pending ? "Procesando" : "Guardar elaboración"} title="Guardar" disabled={pending || blocked}><PanelIcon name="save" /></button></div>
    </form>
  </dialog>;
}
export default function ProductionTable({ batches,canDelete=false }) {
  const [rows, setRows] = useState(batches);
  const [modal, setModal] = useState(null);
  const [notice, setNotice] = useState("");
  const [stockWarning,setStockWarning]=useState('');
  const [preparing,setPreparing]=useState(false),[prepareError,setPrepareError]=useState('');
  async function create(){if(preparing)return;setPreparing(true);setPrepareError('');setNotice('');try{const result=await productionSuggestion();if(result.error)setPrepareError(result.error);else setModal({record:null,defaults:result.defaults});}catch{setPrepareError('No pudimos preparar la elaboración. Volvé a intentar.');}finally{setPreparing(false);}}
  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(""), 2500);
    return () => clearTimeout(timer);
  }, [notice]);
  const ordered = [...rows].sort((a, b) => b.elaboration_date.localeCompare(a.elaboration_date) || b.created_at.localeCompare(a.created_at) || a.id.localeCompare(b.id));
  const number = value => new Intl.NumberFormat("es-UY", { maximumFractionDigits: 3 }).format(value);
  function saved(record,warning) {
    setStockWarning(warning??'');
    setRows(previous => [...previous.filter(row => row.id !== record.id), record]);
    setModal(null); setNotice("Guardado");
  }
  function deleted(id,warning) {
    setStockWarning(warning??'');
    setRows(previous => previous.filter(row => row.id !== id));
    setModal(null); setNotice("Registro eliminado");
  }
  return <section aria-label="Planilla de elaboraciones">
    
    {prepareError&&<p role="alert" className="access-error">{prepareError}</p>}
    {notice && <p role="status" className="production-notice">{notice}</p>}
    {stockWarning&&<p role="alert" className="dairy-stock-warning">{stockWarning}</p>}
    <div className="commerce-table-wrap dispatch-sheet production-sheet" role="region" aria-label="Tabla de elaboraciones" tabIndex={0}>
      <table className="commerce-table"><caption className="commerce-visually-hidden">Elaboraciones diarias</caption><colgroup><col className="production-date-column" /><col className="production-liters-column" /><col /><col /><col className="production-comment-column"/><col className="production-action-column" /></colgroup>
        <thead><tr><th rowSpan={2} scope="col">Fecha</th><th rowSpan={2} scope="col">Litros</th><th colSpan={2} scope="colgroup">Hormas</th><th rowSpan={2} scope="col">Comentario</th><th rowSpan={2} scope="col" className="production-add-cell"><button type="button" className="dispatch-add-row" aria-label={preparing?"Preparando elaboración":"Registrar elaboración"} title="Registrar elaboración" disabled={preparing} onClick={create}>+</button></th></tr><tr><th scope="col">Provo</th><th scope="col">Parme</th></tr></thead>
        <tbody>{ordered.map(record => <tr key={record.id}><td><span className={`production-weekday${weekday(record.elaboration_date)==='lunes'?' is-monday':''}`}>{weekday(record.elaboration_date)}</span><span className={weekday(record.elaboration_date)==='lunes'?'production-monday-date':undefined}>{formatDateOnly(record.elaboration_date)}</span></td><td>{number(record.milk_liters)}</td><td>{number(record.provolone_count)}</td><td>{number(record.parmesan_count)}</td><td className="production-comment-cell"><CommentPreview text={record.comment}/></td><td className="production-edit-cell"><button type="button" className="production-edit-button" aria-label={`Editar elaboración del ${formatDateOnly(record.elaboration_date)}`} title="Editar" onClick={() => { setNotice(""); setModal({ record }); }}><PanelIcon name="edit" /></button></td></tr>)}</tbody>
      </table>
    </div>
    {!rows.length && <p className="commerce-empty">Todavía no hay elaboraciones registradas.</p>}
    {modal && <ProductionModal key={modal.record?.id ?? "new"} record={modal.record} defaults={modal.defaults} canDelete={canDelete} onClose={() => setModal(null)} onSaved={saved} onDeleted={deleted} />}
  </section>;
}
