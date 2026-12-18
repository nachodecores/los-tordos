"use client";
import {useId,useState} from 'react';
import StockHistoryModal from './StockHistoryModal';
import UserAvatar from '@/components/admin/UserAvatar';
import DateInput from '@/components/commercial/DateInput';
import DecimalInput from '@/components/commercial/DecimalInput';
import {formatMoney} from '@/lib/commercial/format.mjs';
import {newRequestKey} from '@/lib/commercial/request-key.mjs';
import {recordCommissionPayment} from '@/app/admin/stock/commission-actions';
import StockReceiptForm from './StockReceiptForm';
import StockCorrectionModal from './StockCorrectionModal';
import PanelIcon from '@/components/admin/PanelIcon';
import CommissionHistoryModal from './CommissionHistoryModal';
import SellerOrders from '@/components/commercial/SellerOrders';
export default function SellerDetail({seller,products,stockAccounts=[],orders=[],couriers=[],canManage=false,initialAccount,initialPaymentKey,initialCorrectionKey}){
 const title=useId();
 const [currentAccounts,setCurrentAccounts]=useState(stockAccounts);
 const [historyOpen,setHistoryOpen]=useState(false),[account,setAccount]=useState(initialAccount??null),[loading,setLoading]=useState(false),[error,setError]=useState('');
 const [receiving,setReceiving]=useState(false),[balances,setBalances]=useState(()=>new Map(stockAccounts.map(row=>[row.product_id,row.balance])));
 const [correcting,setCorrecting]=useState(false),[correctionKey,setCorrectionKey]=useState(initialCorrectionKey);
 const [commissionHistoryOpen,setCommissionHistoryOpen]=useState(false);
 const [paymentOpen,setPaymentOpen]=useState(false),[pending,setPending]=useState(false),[notice,setNotice]=useState(''),[paymentError,setPaymentError]=useState(''),[paymentKey,setPaymentKey]=useState(initialPaymentKey);
 async function pay(event){
  event.preventDefault();if(pending)return;
  const form=new FormData(event.currentTarget),amount=String(form.get('amount')).replace(',','.');
  if(!window.confirm(`¿Registrar el pago ya realizado de ${formatMoney(amount)} a ${seller.name}? Se descontará de sus comisiones pendientes.`))return;
  setPending(true);setPaymentError('');setNotice('');
  try{
   const result=await recordCommissionPayment(form);
   if(result.error){setPaymentError(result.error);return;}
   setPaymentOpen(false);setPaymentKey(newRequestKey());setNotice('Pago registrado.');setAccount(result.account);setLoading(false);
   setError(result.account?'':'El pago se registró, pero no pudimos actualizar el saldo. Recargá la página.');
  }catch{setPaymentError('No pudimos confirmar el resultado. Reintentá este mismo formulario para comprobarlo sin duplicar el pago.');}
  finally{setPending(false);}
 }
 return <section className="seller-inventory-detail seller-detail-page" aria-labelledby={title}>
  <div className="production-modal-heading"><div className="seller-detail-person"><UserAvatar name={seller.name}/><h1 id={title}>{seller.name}</h1>{!seller.active&&<small>Inactivo</small>}</div></div>
  <section className="dairy-stock-visuals seller-detail-stock-card" aria-label="Stock del vendedor"><div className="seller-stock-card-heading"><h3>STOCK</h3>{canManage&&<button type="button" className="seller-stock-edit" aria-label="Corregir stock" title="Corregir stock" aria-haspopup="dialog" disabled={pending} onClick={()=>{setReceiving(false);setPaymentOpen(false);setCorrectionKey(newRequestKey());setCorrecting(true);}}><PanelIcon name="edit"/></button>}</div>
  <dl className="seller-detail-balances">{products.map(product=><div key={product.id}><dt>{product.name}</dt><dd>{balances.get(product.id)??0} <small>un.</small></dd></div>)}</dl>
  <button type="button" className="seller-stock-history-link" disabled={pending} onClick={()=>setHistoryOpen(true)}>Ver historial de movimientos</button>
  {canManage&&!receiving&&<button type="button" className="seller-deliver-stock" disabled={pending||!seller.active} onClick={()=>{setCorrecting(false);setPaymentOpen(false);setReceiving(true);}}>Entregar mercadería</button>}

  </section>
  <SellerOrders orders={orders} canDeliver={false}/>
   <section className="seller-account-section seller-detail-commission-summary" aria-busy={loading}><h3>Saldo</h3>{account&&!error?<><strong className="seller-commission-balance">{formatMoney(account.commissions.balance)}</strong>
    <button type="button" className="seller-balance-history-link" disabled={pending} onClick={()=>setCommissionHistoryOpen(true)}>Ver movimientos de saldo</button>
    {Number(account.commissions.missing_rates)>0&&<p role="alert" className="access-error">Hay {account.commissions.missing_rates} venta(s) cobrada(s) sin comisión configurada. El saldo es parcial.</p>}
    {canManage&&!paymentOpen&&<button type="button" className="seller-register-payment" disabled={loading||pending||Number(account.commissions.balance)<=0} onClick={()=>{setCorrecting(false);setReceiving(false);setPaymentError('');setPaymentOpen(true);}}>Registrar pago</button>}
    {canManage&&paymentOpen&&<form className="access-form seller-payment-form" onSubmit={pay} aria-busy={pending}>
     <input type="hidden" name="seller_id" value={seller.id}/><input type="hidden" name="request_key" value={paymentKey}/>
     <fieldset disabled={pending}><label>Importe ($)<DecimalInput name="amount" required decimals={2}/></label><label>Fecha<DateInput name="date" defaultValue={account.today} required/></label><label>Medio<select name="method" required defaultValue="transfer"><option value="transfer">Transferencia</option><option value="mercadopago">Mercado Pago</option><option value="other">Otro</option></select></label><label>Referencia o comprobante<input name="reference" required maxLength={500}/></label></fieldset>
     {paymentError&&<p role="alert" className="access-error">{paymentError}</p>}
     <div className="production-modal-actions"><button type="button" disabled={pending} onClick={()=>setPaymentOpen(false)}>Cancelar</button><button type="submit" disabled={pending}>{pending?'Registrando…':'Registrar pago'}</button></div>
    </form>}
    
   </>:<p role="status">{loading?"Cargando saldo…":"Saldo no disponible. No pudimos cargar la cuenta del vendedor."}</p>}</section>

  {canManage&&correcting&&<StockCorrectionModal key={correctionKey} requestKey={correctionKey} seller={seller} products={products} accounts={currentAccounts} couriers={couriers} onClose={()=>setCorrecting(false)}/>}
  {canManage&&receiving&&<StockReceiptForm seller={seller} products={products} onPending={setPending} onClose={()=>setReceiving(false)} onSaved={accounts=>{setBalances(previous=>{const updated=new Map(previous);for(const row of accounts)updated.set(row.product_id,row.balance);return updated;});setCurrentAccounts(previous=>{const updated=new Map(previous.map(row=>[row.product_id,row]));for(const row of accounts)updated.set(row.product_id,row);return [...updated.values()];});setReceiving(false);setNotice('Mercadería registrada y stock actualizado.');}}/>}

  {loading&&<p role="status">Cargando cuenta del vendedor…</p>}
  {error&&<p role="alert" className="access-error">{error}</p>}
  {notice&&<p role="status">{notice}</p>}

  {commissionHistoryOpen&&<CommissionHistoryModal sellerId={seller.id} sellerName={seller.name} onClose={()=>setCommissionHistoryOpen(false)}/>}
  {historyOpen&&<StockHistoryModal seller={seller} onClose={()=>setHistoryOpen(false)}/>}
 </section>;
}
