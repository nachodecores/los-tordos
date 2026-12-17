"use client";
import {createContext,useContext,useState} from 'react';
export const StockCarouselContext=createContext(null);
export function useStockDisclosure(name,initialOpen=false){
 const carousel=useContext(StockCarouselContext);
 const [localOpen,setLocalOpen]=useState(initialOpen);
 if(!carousel)return [localOpen,setLocalOpen];
 return [carousel.open===name,value=>carousel.setOpen(previous=>{
  const next=typeof value==='function'?value(previous===name):value;
  return next?name:null;
 })];
}
