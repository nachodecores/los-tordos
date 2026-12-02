"use client";
import {useState} from "react";
import StockMovementForm from "./StockMovementForm";

export default function StockTable({couriers,products,accounts,requestKey}){
 const [editing,setEditing]=useState(null);
 const initialProduct=products.find(product=>product.active&&!product.sku.startsWith('LT-DEMO-'))||products.find(product=>!product.sku.startsWith('LT-DEMO-'))||products[0];
 const [productId,setProductId]=useState(initialProduct?.id||'');
 const product=products.find(item=>item.id===productId);
 return <>
 {products.length>1?<label className="stock-product-filter">Producto<select value={productId} onChange={event=>{setProductId(event.target.value);setEditing(null);}}>{products.map(item=><option key={item.id} value={item.id}>{item.name}</option>)}</select></label>:<p className="panel-muted">{product?product.name:'Agregá un producto en Configuración → Productos para registrar stock.'}</p>}
 <div className="commerce-table-wrap"><table className="commerce-table stock-table">
  <caption className="commerce-visually-hidden">Una fila por repartidor. Stock de {product?.name||'producto pendiente'}. Editar registra un movimiento en el historial.</caption>
  <thead><tr><th>Repartidor</th><th>Paquetes</th><th><span className="commerce-visually-hidden">Acciones</span></th></tr></thead>
  <tbody>{couriers.map(courier=>{
   const eligible=courier.active&&courier.roles.includes("reparto");
   const account=accounts.find(item=>item.courier_id===courier.id&&item.product_id===productId);
   const open=editing===courier.id;
   return <tr key={courier.id}>
    <th scope="row">{courier.name}{!eligible&&<small>Cuenta histórica</small>}</th><td><strong>{product?account?.balance??0:'—'}</strong></td>
    <td><button type="button" className="commerce-secondary" disabled={!product||(!eligible&&!account)} aria-expanded={open} aria-controls={open?"stock-row-editor":undefined} aria-label={(open?"Cerrar edición de ":"Editar stock de ")+courier.name} onClick={()=>setEditing(open?null:courier.id)}>{open?"Cerrar":"Editar"}</button>
     {open&&product&&<div className="stock-row-editor" id="stock-row-editor">
      <h3>{courier.name}</h3>
      <StockMovementForm key={courier.id+':'+product.id} requestKey={requestKey} couriers={couriers} products={products} accounts={accounts} courierId={courier.id} productId={product.id}/>
     </div>}
    </td>
   </tr>;
  })}</tbody>
 </table></div></>;
}
