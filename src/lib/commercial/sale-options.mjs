import {newRequestKey} from './request-key.mjs';
export async function loadSaleOptions(supabase){
 const {data,error}=await supabase.rpc('seller_sale_products');
 if(error)return {error};
 return {products:data.filter(product=>! /\btambor\b/i.test(product.name)),customers:[],remoteSearch:true,key:newRequestKey()};
}
