'use client';
import Image from 'next/image';
import {useId,useRef,useState} from 'react';
import {publicSite} from '@/lib/public-site/config.mjs';

function FounderBird({person}) {
 const id=useId(),trigger=useRef(null);
 const [position,setPosition]=useState({left:0,top:0});
 function place(){
  const rect=trigger.current.getBoundingClientRect();
  const left=Math.max(12,Math.min(rect.left+rect.width/2-110,window.innerWidth-232));
  setPosition(rect.top>100?{left,top:rect.top-78}:{left,top:rect.bottom+8});
 }
 return <>
  <button ref={trigger} type="button" className="public-founder-bird" style={{left:`${person.x}%`,top:`${person.y}%`}} popoverTarget={id} aria-label={`Conocer a ${person.name}, socio de Los Tordos`} onClick={place}/>
  <div id={id} popover="auto" className="public-founder-tooltip" style={position}><strong>{person.name}</strong><span>Socio de Los Tordos</span></div>
 </>;
}

export default function FoundersPanel() {
 return <section id="nosotros" className="public-panel public-founders" aria-label="Los socios de Los Tordos" data-public-vertical-scroll>
  <div className="public-founders-landscape">
   <Image src={publicSite.founders.image} alt="Ilustración del campo uruguayo al atardecer, con dos tordos sobre un alambrado" width={1536} height={1024} sizes="100vw" className="public-founders-image"/>
   {publicSite.founders.people.map(person=><FounderBird key={person.id} person={person}/>)}
  </div>
 </section>;
}
