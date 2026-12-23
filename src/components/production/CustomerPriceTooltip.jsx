"use client";
import {useEffect,useId,useRef} from 'react';
import {formatMoney} from '@/lib/commercial/format.mjs';
import {PORTIONING_ENABLED} from '@/lib/production/features.mjs';

export default function CustomerPriceTooltip({name,prices}){
 const id=useId(),tooltip=useRef(null);
 function hide(){tooltip.current?.hidePopover();}
 useEffect(()=>{
  const close=()=>tooltip.current?.hidePopover();
  window.addEventListener('blur',close);
  window.addEventListener('scroll',close,true);
  return()=>{window.removeEventListener('blur',close);window.removeEventListener('scroll',close,true);};
 },[]);
 function show(button){
  const panel=tooltip.current,rect=button.getBoundingClientRect();
  panel.showPopover();
  const {width,height}=panel.getBoundingClientRect();
  panel.style.left=`${Math.max(8,Math.min(rect.left,window.innerWidth-width-8))}px`;
  panel.style.top=`${Math.max(8,rect.top-height-8>=8?rect.top-height-8:Math.min(rect.bottom+8,window.innerHeight-height-8))}px`;
 }
 const lines=[['Provo',prices.provolone_price_per_kg,'kg'],['Parme',prices.parmesan_price_per_kg,'kg'],...(PORTIONING_ENABLED?[['Fraccionado',prices.portion_price_per_package,'paq.']]:[])];
 return <><button type="button" className="dispatch-customer-price-trigger" aria-describedby={id}
  onPointerDown={event=>{if(event.button!==0)return;event.preventDefault();event.currentTarget.setPointerCapture(event.pointerId);show(event.currentTarget);}}
  onPointerUp={hide} onPointerCancel={hide} onLostPointerCapture={hide} onBlur={hide}
  onContextMenu={event=>event.preventDefault()}
  onKeyDown={event=>{if(event.key===' '||event.key==='Enter'){event.preventDefault();if(!event.repeat)show(event.currentTarget);}if(event.key==='Escape')hide();}}
  onKeyUp={event=>{if(event.key===' '||event.key==='Enter')hide();}}>{name}</button>
  <div ref={tooltip} id={id} popover="manual" role="tooltip" className="dispatch-customer-price-tooltip">{lines.map(([label,price,unit])=><div key={label}><span>{label}</span><strong>{price==null?'—':`${formatMoney(price)} / ${unit}`}</strong></div>)}</div>
 </>;
}
