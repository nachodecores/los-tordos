"use client";
import {useId,useState} from "react";

export default function InviteUserSection({children}){
 const [open,setOpen]=useState(false);
 const id=useId();
 return <section className="panel-invite-section">
  <button type="button" aria-expanded={open} aria-controls={id} onClick={()=>setOpen(value=>!value)}>{open?"Cerrar invitación":"Invitar"}</button>
  <div id={id} hidden={!open} className="access-box panel-invite-form"><h2>Invitar a una persona</h2>{children}</div>
 </section>;
}
