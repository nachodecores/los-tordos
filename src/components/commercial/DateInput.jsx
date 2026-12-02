"use client";
import { useRef, useState } from "react";
import { formatDateOnly, parseShortDate } from "@/lib/commercial/format.mjs";

// La fecha visible es dd/mm/aa; los formularios siguen enviando ISO a la base.
export default function DateInput({ value, defaultValue = "", onChange, name, form, disabled, required, ...props }) {
  const [local, setLocal] = useState(defaultValue);
  const picker = useRef(null);
  const current = value ?? local;
  const displayed = /^\d{4}-\d{2}-\d{2}$/.test(current) ? formatDateOnly(current) : current;
  function update(result) {
    if (value === undefined) setLocal(result);
    onChange?.(result);
  }
  function openCalendar() {
    if (disabled) return;
    try { picker.current?.showPicker?.(); } catch { /* El control nativo sigue disponible a la derecha. */ }
  }
  return <span className="date-field">
    <input {...props} className={`date-field-text ${props.className ?? ""}`} type="text" placeholder="dd/mm/aa" maxLength={8} pattern="[0-9]{2}/[0-9]{2}/[0-9]{2}" title="Fecha en formato dd/mm/aa" form={form} required={required} disabled={disabled} value={displayed} onClick={openCalendar} onChange={event => update(parseShortDate(event.target.value) ?? event.target.value)} />
    <span className="date-field-icon" aria-hidden="true"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 3v4m10-4v4M3 11h18"/></svg></span>
    <input ref={picker} className="date-field-picker" type="date" aria-label="Elegir fecha en el calendario" title="Elegir fecha" form={form} disabled={disabled} value={/^\d{4}-\d{2}-\d{2}$/.test(current) ? current : ""} onClick={openCalendar} onChange={event => update(event.target.value)} />
    <input type="hidden" name={name} form={form} value={current} disabled={disabled} />
  </span>;
}
