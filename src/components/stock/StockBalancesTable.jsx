"use client";
import {useState} from 'react';
import Link from 'next/link';
import StockMovementForm from './StockMovementForm';
import PanelIcon from '@/components/admin/PanelIcon';
import UserAvatar from '@/components/admin/UserAvatar';
export default function StockBalancesTable({accounts,couriers=[],products=[],canManage=false,requestKey}){

 const [editing,setEditing]=useState(null);
 const currentAccounts=accounts;
 const sellers=new Map(couriers.map(seller=>[seller.id,{...seller,balances:new Map()}]));
 const catalog=new Map(products.map(product=>[product.id,product]));
 for(const account of currentAccounts){
  if(!sellers.has(account.courier_id))sellers.set(account.courier_id,{id:account.courier_id,name:account.courier_name,active:account.courier_active,balances:new Map()});
  sellers.get(account.courier_id).balances.set(account.product_id,account.balance);
  if(!catalog.has(account.product_id))catalog.set(account.product_id,{id:account.product_id,name:account.product_name,sku:account.sku});
 }
 const columns=[...catalog.values()].filter(product=>! /\btambor\b/i.test(product.name)).sort((a,b)=>a.sku.localeCompare(b.sku,'es'));
 const rows=[...sellers.values()].sort((a,b)=>a.name.localeCompare(b.name,'es'));
 if(!rows.length||!columns.length)return <p className="commerce-empty">Todavía no hay saldos para mostrar.</p>;
 return <><div className="commerce-table-wrap retail-stock-balances" role="region" aria-label="Saldos por vendedor y producto" tabIndex={0}>
  <table className="commerce-table" style={columns.length>3?{minWidth:160+columns.length*76}:undefined}><caption className="commerce-visually-hidden">Saldo en unidades de cada producto por vendedor</caption>
   <colgroup><col className="retail-stock-seller-column"/>{columns.map(product=><col key={product.id}/>)}<col className="retail-stock-history-column"/></colgroup>
   <thead><tr><th rowSpan={2} scope="col">Vendedor</th><th colSpan={columns.length} scope="colgroup">Productos · un.</th><th rowSpan={2} scope="col"><span className="commerce-visually-hidden">Detalle del vendedor</span><PanelIcon name="account"/></th></tr><tr>{columns.map(product=><th key={product.id} scope="col"><span className="retail-stock-product-label">{product.name}</span></th>)}</tr></thead>
   <tbody>{rows.map(seller=><tr key={seller.id}><th scope="row"><Link href={`/admin/stock/${seller.id}`} prefetch={true} aria-label={`Ver detalle de ${seller.name}`}><UserAvatar name={seller.name}/></Link>{!seller.active&&<small>Inactivo</small>}</th>{columns.map(product=><td key={product.id}>{canManage?<button type="button" className="retail-stock-balance-button" onClick={()=>setEditing({seller,product})} aria-label={`Modificar stock de ${product.name} de ${seller.name}`} aria-expanded={editing?.seller.id===seller.id&&editing?.product.id===product.id}>{seller.balances.get(product.id)??0}</button>:<strong className="retail-stock-balance-value">{seller.balances.get(product.id)??0}</strong>}</td>)}<td><Link href={`/admin/stock/${seller.id}`} prefetch={true} className="retail-stock-history-button" aria-label={`Ver detalle de ${seller.name}`} title="Ver detalle"><PanelIcon name="account"/></Link></td></tr>)}</tbody>
  </table>
 </div>{editing&&canManage&&<section className="commerce-section" aria-label="Registrar movimiento de inventario"><h2>{editing.seller.name} · {editing.product.name}</h2><button type="button" onClick={()=>setEditing(null)}>Cerrar</button><StockMovementForm key={`${editing.seller.id}:${editing.product.id}`} requestKey={requestKey} couriers={couriers} products={products} accounts={currentAccounts} courierId={editing.seller.id} productId={editing.product.id}/></section>}</>;
}
