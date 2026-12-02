"use client";
import {useState} from 'react';
import {formatDecimal} from '@/lib/commercial/format.mjs';
// El campo visible se formatea al salir. El original se envia intacto si no se edita.
export default function DecimalInput({value,defaultValue='',decimals=2,name,form,disabled,onChange,onBlur,...props}){
 const [local,setLocal]=useState(defaultValue),[draft,setDraft]=useState(null);
 const raw=value??local;
 const displayed=formatDecimal(raw,decimals,false)||String(raw??'');
 return <><input {...props} type="text" inputMode="decimal" form={form} disabled={disabled} value={disabled?displayed:draft??displayed} onChange={event=>{setDraft(event.target.value);if(value===undefined)setLocal(event.target.value);onChange?.(event);}} onBlur={event=>{setDraft(null);onBlur?.(event);}}/><input type="hidden" name={name} form={form} disabled={disabled} value={raw}/></>;
}
