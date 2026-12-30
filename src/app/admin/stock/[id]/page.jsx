import {randomUUID} from 'node:crypto';
import {notFound} from 'next/navigation';
import AdminShell from '@/components/admin/AdminShell';
import SellerDetail from '@/components/stock/SellerDetail';
import {LoadError} from '@/components/commercial/CommercePage';
import {requireActor} from '@/lib/auth/access';
import {hasPermission} from '@/lib/auth/permissions.mjs';
import {uuid} from '@/lib/commercial/validation.mjs';
import {sellerOrdersData} from '@/lib/commercial/seller-dashboard.mjs';

export default async function SellerPage({params}){
 const {profile,supabase}=await requireActor({permission:'stock.read'});
 const {id}=await params;
 try{uuid(id,true);}catch{notFound();}
 const canManage=hasPermission(profile.roles,'stock.manage');
 if(!canManage&&id!==profile.id)notFound();
 const results=await Promise.all([
  supabase.from('staff_profiles').select('id,name,active,roles').eq('id',id).maybeSingle(),
  supabase.rpc('seller_stock_balances',{p_seller:id}),
  canManage?supabase.from('commercial_products').select('id,name,sku').order('sku'):supabase.rpc('seller_inventory'),
  supabase.rpc('seller_account_summary',{p_seller:id}),
  sellerOrdersData(supabase,id),
 ]);
 const failed=results.find(result=>result.error);
 if(failed)return <LoadError profile={profile} error={failed.error}/>;
 const seller=results[0].data,accounts=(results[1].data??[]).filter(row=>row.courier_id===id);
 if(!seller||(!seller.roles.includes('reparto')&&!accounts.length))notFound();
 const products=(results[2].data??[]).map(product=>canManage?product:{id:product.product_id,name:product.product_name,sku:product.sku})
  .filter(product=>! /\btambor\b/i.test(product.name));
 const detailKey=randomUUID();
 return <AdminShell profile={profile} backHref="/admin/stock"><SellerDetail key={detailKey} seller={seller} products={products} stockAccounts={accounts} orders={results[4].orders} couriers={[seller]} canManage={canManage} initialAccount={results[3].data} initialPaymentKey={randomUUID()} initialCorrectionKey={detailKey}/></AdminShell>;
}
