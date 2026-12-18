"use client";
import {useEffect,useRef,useState,useTransition} from 'react';
import {usePathname,useRouter} from 'next/navigation';

export default function LiveCustomerSearch({initialQuery=''}){
 const router=useRouter(),pathname=usePathname(),timer=useRef(null);
 const [query,setQuery]=useState(initialQuery),[pending,startTransition]=useTransition();
 useEffect(()=>{
  function restore(){clearTimeout(timer.current);setQuery(new URLSearchParams(window.location.search).get('q')??'');}
  window.addEventListener('popstate',restore);
  return()=>{clearTimeout(timer.current);window.removeEventListener('popstate',restore);};
 },[]);
 function search(value){
  clearTimeout(timer.current);
  const params=new URLSearchParams(window.location.search),normalized=value.trim();
  if((params.get('q')??'')===normalized)return;
  params.delete('page');if(normalized)params.set('q',normalized);else params.delete('q');
  const suffix=params.toString();startTransition(()=>router.replace(pathname+(suffix?`?${suffix}`:''),{scroll:false}));
 }
 function change(value){setQuery(value);clearTimeout(timer.current);timer.current=setTimeout(()=>search(value),250);}
 return <form className="commerce-search" role="search" aria-label="Buscar clientes" onSubmit={event=>{event.preventDefault();search(query);}}>
  <label><span className="commerce-visually-hidden">Buscar nombre o teléfono</span><input type="search" name="q" value={query} maxLength={100} placeholder="Buscar nombre o teléfono" onChange={event=>change(event.target.value)} aria-controls="customer-list-results"/></label>
  {pending&&<span role="status" className="panel-muted">Buscando…</span>}
 </form>;
}
