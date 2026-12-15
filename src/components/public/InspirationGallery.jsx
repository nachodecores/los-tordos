"use client";
import {useRef,useState} from "react";
import Image from "next/image";
import {inspirations} from "@/lib/public-site/config.mjs";
import {heroPhotoStyle} from '@/lib/public-site/hero-photo.mjs';
import Arrow from "./Arrow";
const photos=inspirations.filter(item=>item.image);
export default function InspirationGallery(){
 const track=useRef(null),[active,setActive]=useState(0);
 function move(index){
  const next=Math.max(0,Math.min(photos.length-1,index));
  const reduced=window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  track.current?.scrollTo({left:next*track.current.clientWidth,behavior:reduced?"instant":"smooth"});
 }
 function keys(event){
  const positions={ArrowRight:active+1,ArrowLeft:active-1,Home:0,End:photos.length-1};
  if(Object.hasOwn(positions,event.key)){event.preventDefault();event.stopPropagation();move(positions[event.key]);}
 }
 return <section id="inspirate" className="public-panel public-inspiration" aria-labelledby="inspiration-title">
  <svg width="0" height="0" aria-hidden="true" style={{position:'absolute'}}><defs>{photos.filter(photo=>photo.heroTreatment&&photo.sharpness>0).map(photo=>{
   const amount=photo.sharpness;
   return <filter key={photo.id} id={'hero-sharp-'+photo.id} colorInterpolationFilters="sRGB"><feConvolveMatrix order="3" kernelMatrix={`0 ${-amount} 0 ${-amount} ${1+4*amount} ${-amount} 0 ${-amount} 0`} preserveAlpha="true" edgeMode="duplicate"/></filter>;
  })}</defs></svg>
  <div className="public-gallery" data-public-gallery ref={track} tabIndex={0} aria-roledescription="carrusel" aria-label="Formas de disfrutar el queso. Usá las flechas para recorrer las fotos." onKeyDown={keys} onScroll={()=>{const el=track.current;if(el)setActive(Math.round(el.scrollLeft/el.clientWidth));}}>
   {photos.map((photo,index)=><figure className={`public-gallery-slide${photo.heroTreatment?' public-provo-slide':''}`} style={photo.heroTreatment?heroPhotoStyle(photo):undefined} key={photo.id} role="group" aria-roledescription="diapositiva" aria-label={(index+1)+" de "+photos.length+": "+photo.label}>
    <div className="public-photo-frame public-food-frame">
     <Image src={photo.image} alt={photo.alt} fill sizes="100vw" className="public-food-photo" style={{"--food-position":photo.position,"--food-mobile-position":photo.mobilePosition||photo.position}}/>
    </div>
   </figure>)}
  </div>
  <div className="public-inspiration-heading"><h2 id="inspiration-title">Inspirate<span>.</span></h2></div>
  <div className="public-gallery-bottom">
   <div className="public-gallery-arrows">
    <button type="button" className="public-arrow-button" aria-label="Preparación anterior" disabled={active===0} onClick={()=>move(active-1)}><Arrow direction="left"/></button>
    <button type="button" className="public-arrow-button" aria-label="Preparación siguiente" disabled={active===photos.length-1} onClick={()=>move(active+1)}><Arrow/></button>
   </div>
  </div>
  <span className="public-sr-only" aria-live="polite">{photos[active]?.label}</span>
 </section>;
}
