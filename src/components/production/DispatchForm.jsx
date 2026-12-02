"use client";
import DateInput from "@/components/commercial/DateInput";
import DecimalInput from "@/components/commercial/DecimalInput";

import { useState } from "react";
import Link from "next/link";
import AuthForm from "@/components/auth/AuthForm";
import { FormIds } from "@/components/commercial/CommercePage";
import { saveDispatch } from "@/app/admin/dispatches/actions";
import { DESTINATIONS, dispatchDestinationOptions } from "@/lib/production/dispatch-validation.mjs";
import {PORTIONING_ENABLED} from "@/lib/production/features.mjs";
export default function DispatchForm({dispatch,customers,requestKey}){
 const [selection,setSelection]=useState(dispatch?.destination === "customer" ? (dispatch.customer_id ?? "") : (dispatch?.destination ?? ""));
 const destination=Object.hasOwn(DESTINATIONS,selection)&&selection!=="customer"?selection:"customer";
 return <AuthForm action={saveDispatch} submitLabel={dispatch?"Guardar cambios":"Registrar despacho"}>
  <FormIds record={dispatch}/><input type="hidden" name="request_key" value={requestKey}/>
  {!PORTIONING_ENABLED&&<><input type="hidden" name="portion_count" value={dispatch?.portion_count??0}/><input type="hidden" name="portion_kg" value={dispatch?.portion_kg??""}/></>}
  <label>Fecha<DateInput name="dispatch_date" required defaultValue={dispatch?.dispatch_date??""}/></label>
  <input type="hidden" name="destination" value={destination}/>
  <input type="hidden" name="customer_id" value={destination==="customer"?selection:""}/>
  <label>Cliente<select required value={selection} onChange={event=>setSelection(event.target.value)}><option value="">Elegí un cliente</option>{customers.map(customer=><option key={customer.id} value={customer.id}>{customer.name}{!customer.active?" (inactivo)":""}</option>)}{dispatchDestinationOptions(dispatch?.destination).map(([key,label])=><option key={key} value={key}>{label}</option>)}</select></label>
  {[["provolone","Provolone","Hormas"],["parmesan","Parmesano","Hormas"],["portion","Fraccionado","Paquetes"]].filter(([key])=>PORTIONING_ENABLED||key!=="portion").map(([key,label,unit])=><fieldset key={key}><legend>{label}</legend><div className="commerce-form-row">
   <label>{unit}<input type="number" name={`${key}_count`} min="0" max="2147483647" step="1" required defaultValue={dispatch?.[`${key}_count`]??0}/></label>
   <label>Kg<DecimalInput name={`${key}_kg`} inputMode="decimal" placeholder="Sin pesar" defaultValue={dispatch?.[`${key}_kg`]??""}/></label>
  </div></fieldset>)}
  <p className="panel-muted">Dejá los kilos vacíos si todavía no se pesaron.</p>
  <Link href="/admin/dispatches">Volver a despachos</Link>
 </AuthForm>;
}
