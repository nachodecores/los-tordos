"use client";
import {useEffect,useRef} from 'react';
import {createPortal} from 'react-dom';
import LoginFields from './LoginFields';
import '@/app/auth/login/login.css';

export default function LoginModal({onClose}){
 const dialog=useRef(null);
 useEffect(()=>{
  const element=dialog.current,previous=document.activeElement;
  element.showModal();
  return ()=>{element.close();if(previous?.isConnected)previous.focus();};
 },[]);
 return createPortal(<dialog ref={dialog} className="login-modal" aria-label="Ingreso a Los Tordos" onCancel={event=>{event.preventDefault();onClose();}} onClick={event=>{
  if(event.target!==event.currentTarget)return;
  const rect=event.currentTarget.getBoundingClientRect();
  if(event.clientX<rect.left||event.clientX>rect.right||event.clientY<rect.top||event.clientY>rect.bottom)onClose();
 }}><button type="button" className="login-close" aria-label="Cerrar ingreso" onClick={onClose}>×</button><LoginFields/></dialog>,document.body);
}
