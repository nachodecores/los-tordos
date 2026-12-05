"use client";
import {useId} from 'react';

export default function CheeseShape({product}){
 const id=useId(),body=`${id}-body`,face=`${id}-face`,edge=`${id}-edge`;
 const provo=product==='provolone';
 return <svg className="dairy-cheese-shape" viewBox="0 0 320 210" aria-hidden="true" focusable="false">
  <defs>
   <linearGradient id={body} x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stopColor="#f7df92"/><stop offset=".35" stopColor="#e6c25e"/><stop offset="1" stopColor="#b77b27"/>
   </linearGradient>
   <radialGradient id={face} cx=".35" cy=".3" r=".8">
    <stop offset="0" stopColor="#ffedb0"/><stop offset="1" stopColor="#dfb349"/>
   </radialGradient>
   <linearGradient id={edge} x1="0" y1="0" x2="1" y2="0">
    <stop offset="0" stopColor="#a66e26"/><stop offset="1" stopColor="#eccb72"/>
   </linearGradient>
  </defs>
  {provo?<>
   <ellipse cx="167" cy="158" rx="122" ry="13" fill="#150b14" opacity=".35"/>
   <path d="M66 55H252C267 55 278 76 278 102S267 149 252 149H66Z" fill={`url(#${body})`} stroke="#f3db7e" strokeWidth="1.4"/>
   <path d="M76 68H247" stroke="#fff1bd" strokeWidth="5" strokeLinecap="round" opacity=".45"/>
   <path d="M82 135H246" stroke="#9d6824" strokeWidth="2" opacity=".35"/>
   <path d="M248 59C261 63 270 80 270 102S261 140 248 145" fill="none" stroke="#ad772b" strokeWidth="2" opacity=".6"/>
   <ellipse cx="66" cy="102" rx="28" ry="47" fill={`url(#${edge})`} stroke="#f3db7e" strokeWidth="1.4"/>
   <ellipse cx="64" cy="100" rx="22" ry="40" fill={`url(#${face})`} stroke="#f8dfa0" strokeWidth="1.2"/>
   <path d="M57 76C49 88 48 109 55 122M166 86l18 1M202 115l12-1" fill="none" stroke="#b9903d" strokeWidth="1.5" strokeLinecap="round" opacity=".45"/>
  </>:<>
   <ellipse cx="160" cy="179" rx="125" ry="15" fill="#150b14" opacity=".35"/>
   <path d="M42 64V144C42 164 95 180 160 180S278 164 278 144V64Z" fill={`url(#${body})`} stroke="#f3db7e" strokeWidth="1.4"/>
   <path d="M51 139C51 157 101 170 160 170S269 157 269 139" fill="none" stroke="#9d6824" strokeWidth="2" opacity=".5"/>
   <path d="M54 84V130" stroke="#fff1bd" strokeWidth="5" strokeLinecap="round" opacity=".3"/>
   <ellipse cx="160" cy="64" rx="118" ry="34" fill={`url(#${edge})`} stroke="#f3db7e" strokeWidth="1.4"/>
   <ellipse cx="160" cy="61" rx="109" ry="28" fill={`url(#${face})`} stroke="#f8dfa0" strokeWidth="1.2"/>
   <path d="M94 55C120 43 187 42 218 54M102 111l8 2M159 142l13 1M227 117l7-2" fill="none" stroke="#b9903d" strokeWidth="1.5" strokeLinecap="round" opacity=".45"/>
  </>}
 </svg>;
}
