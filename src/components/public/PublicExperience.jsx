"use client";
import {useCallback,useEffect,useRef} from "react";
import {sections} from "@/lib/public-site/config.mjs";
import HeroPanel from "./HeroPanel";
import InspirationGallery from "./InspirationGallery";
import ProductPanel from "./ProductPanel";
import FoundersPanel from './FoundersPanel';
import BuyPanel from './BuyPanel';

export default function PublicExperience({fontClass}){
 const viewport=useRef(null);
 const goTo=useCallback((index,updateHash=true,focusSection=false)=>{
  const root=viewport.current,section=root?.querySelector("#"+sections[index]?.id);
  if(!section)return;
  const reduced=window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  root.scrollTo({left:0,top:section.offsetTop,behavior:reduced?"instant":"smooth"});
  if(focusSection||(root.contains(document.activeElement)&&!section.contains(document.activeElement))){
   section.tabIndex=-1;
   section.focus({preventScroll:true});
  }
  if(updateHash)window.history.replaceState(null,"","#"+sections[index].id);
 },[]);
 useEffect(()=>{
  function hash(){const index=sections.findIndex(section=>"#"+section.id===window.location.hash);if(index>=0)goTo(index,false);}
  window.addEventListener("hashchange",hash);
  hash();
  return()=>window.removeEventListener("hashchange",hash);
 },[goTo]);
 return <div className={"public-site "+fontClass} lang="es-UY">
  <a className="public-skip" href="#inspirate" onClick={event=>{event.preventDefault();goTo(1);viewport.current?.querySelector("[data-public-gallery]")?.focus({preventScroll:true});}}>Ir al contenido</a>
  <main ref={viewport} tabIndex={0} className="public-viewport" aria-label="Los Tordos: Inicio, Inspirate, El Provo LT, Nosotros y cierre">
   <HeroPanel/><InspirationGallery/><ProductPanel/><FoundersPanel/><BuyPanel/>
  </main>
 </div>;
}
