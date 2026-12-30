"use client";
import {useState} from 'react';
import Link from 'next/link';
import {useRouter} from 'next/navigation';
import StockMovementForm from './StockMovementForm';
import PanelIcon from '@/components/admin/PanelIcon';
import UserAvatar from '@/components/admin/UserAvatar';
export default function StockBalancesTable({accounts,couriers=[],products=[],canManage=false,requestKey}){

 const [editing,setEditing]=useState(null);
 const router=useRouter();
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
 return <><ul className="seller-inventory-list" aria-label="Saldos por vendedor y producto">
  {rows.map(seller=><li key={seller.id} className="seller-inventory-row">
   <Link href={`/admin/stock/${seller.id}`} prefetch={false} onPointerEnter={()=>router.prefetch(`/admin/stock/${seller.id}`)} onFocus={()=>router.prefetch(`/admin/stock/${seller.id}`)} className="seller-inventory-person" aria-label={`Ver detalle de ${seller.name}`}><UserAvatar name={seller.name}/><span>{seller.name}{!seller.active&&<small>Inactivo</small>}</span></Link>
   <div className="seller-inventory-products">{columns.map(product=><div key={product.id} className="seller-inventory-product"><span>{product.name}</span>{canManage?<button type="button" className="seller-inventory-balance" onClick={()=>setEditing({seller,product})} aria-label={`Modificar stock de ${product.name} de ${seller.name}`} aria-expanded={editing?.seller.id===seller.id&&editing?.product.id===product.id}>{seller.balances.get(product.id)??0}</button>:<strong>{seller.balances.get(product.id)??0}</strong>}</div>)}</div>
   <Link href={`/admin/stock/${seller.id}`} prefetch={false} onPointerEnter={()=>router.prefetch(`/admin/stock/${seller.id}`)} onFocus={()=>router.prefetch(`/admin/stock/${seller.id}`)} className="seller-inventory-detail" aria-label={`Ver detalle de ${seller.name}`} title="Ver detalle"><PanelIcon name="account"/></Link>
  </li>)}
 </ul>{editing&&canManage&&<section className="commerce-section" aria-label="Registrar movimiento de inventario"><h2>{editing.seller.name} · {editing.product.name}</h2><button type="button" onClick={()=>setEditing(null)}>Cerrar</button><StockMovementForm key={`${editing.seller.id}:${editing.product.id}`} requestKey={requestKey} couriers={couriers} products={products} accounts={currentAccounts} courierId={editing.seller.id} productId={editing.product.id}/></section>}</>;
}
