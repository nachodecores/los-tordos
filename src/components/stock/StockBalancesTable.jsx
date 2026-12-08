"use client";
import {useState} from 'react';
import StockHistoryModal from './StockHistoryModal';
export default function StockBalancesTable({accounts,couriers=[],products=[]}){
 const [selected,setSelected]=useState(null);
 const sellers=new Map(couriers.map(seller=>[seller.id,{...seller,balances:new Map()}]));
 const catalog=new Map(products.map(product=>[product.id,product]));
 for(const account of accounts){
  if(!sellers.has(account.courier_id))sellers.set(account.courier_id,{id:account.courier_id,name:account.courier_name,active:account.courier_active,balances:new Map()});
  sellers.get(account.courier_id).balances.set(account.product_id,account.balance);
  if(!catalog.has(account.product_id))catalog.set(account.product_id,{id:account.product_id,name:account.product_name,sku:account.sku});
 }
 const columns=[...catalog.values()].sort((a,b)=>a.sku.localeCompare(b.sku,'es'));
 const rows=[...sellers.values()].sort((a,b)=>a.name.localeCompare(b.name,'es'));
 if(!rows.length||!columns.length)return <p className="commerce-empty">Todavía no hay saldos para mostrar.</p>;
 return <><div className="commerce-table-wrap retail-stock-balances" role="region" aria-label="Saldos por vendedor y producto" tabIndex={0}>
  <table className="commerce-table"><caption className="commerce-visually-hidden">Saldo en paquetes de cada producto por vendedor</caption>
   <thead><tr><th rowSpan={2} scope="col">Vendedor</th><th colSpan={columns.length} scope="colgroup">Productos</th><th rowSpan={2} scope="col">Historial</th></tr><tr>{columns.map(product=><th key={product.id} scope="col">{product.name}<small>{product.sku}</small></th>)}</tr></thead>
   <tbody>{rows.map(seller=><tr key={seller.id}><th scope="row">{seller.name}{!seller.active&&' · Inactivo'}</th>{columns.map(product=><td key={product.id}>{seller.balances.get(product.id)??0}</td>)}<td><button type="button" onClick={()=>setSelected(seller)} aria-label={`Ver historial de ${seller.name}`}>Ver</button></td></tr>)}</tbody>
  </table>
 </div>{selected&&<StockHistoryModal seller={selected} onClose={()=>setSelected(null)}/>}</>;
}
