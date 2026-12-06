import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {database,actor,ids} from './helpers/database.mjs';
test('precios ponderados usan pesos y precios historicos coincidentes y respetan permisos',async()=>{
 const db=await database({through:'202612050003_weighted_sale_prices.sql'});
 try{
  const customer=(await db.query("insert into dairy_customers(name,created_by,updated_by) values('Prueba',$1,$1) returning id",[ids.admin])).rows[0].id;
  async function line(kg,price,product='provolone',date='2026-12-03',destination='customer'){
   const id=randomUUID();
   await db.query(`insert into dairy_dispatches(id,request_key,request_hash,dispatch_date,destination,customer_id,customer_name,provolone_count,provolone_kg,parmesan_count,parmesan_kg,portion_count,created_by,updated_by)
    values($1,$1,'test',$2,$3,$4,$5,$6,$7,$8,$9,0,$10,$10)`,[id,date,destination,destination==='customer'?customer:null,destination==='customer'?'Prueba':null,product==='provolone'?1:0,product==='provolone'?kg:null,product==='parmesan'?1:0,product==='parmesan'?kg:null,ids.admin]);
   await db.query("insert into dairy_dispatch_valuations(dispatch_id,provolone_price_per_kg,parmesan_price_per_kg,valuation_status) values($1,$2,$3,'pending')",[id,product==='provolone'?price:null,product==='parmesan'?price:null]);
   return id;
  }
  await line('25','100');await line('75','300');await line('50','400','parmesan');
  await line('30',null);await line(null,'200');
  await line('999','999','provolone','2026-12-03','consumption');
  await line('999','999','provolone','2026-11-03');
  const deleted=await line('999','999');await db.query('update dairy_dispatches set deleted_at=now() where id=$1',[deleted]);
  await actor(db,'admin');
  const result=(await db.query("select commercial_dashboard_weighted_prices('2026-12-01','2026-12-31') s")).rows[0].s;
  assert.deepEqual(result,{average_price:'300.00',provolone_price:'250.00',parmesan_price:'400.00',pending_lines:'2'});
  const empty=(await db.query("select commercial_dashboard_weighted_prices('2027-01-01','2027-01-31') s")).rows[0].s;
  assert.equal(empty.average_price,null);assert.equal(empty.pending_lines,'0');
  for(const role of ['reparto','cobranzas']){
   await actor(db,role);
   await assert.rejects(()=>db.query("select commercial_dashboard_weighted_prices('2026-12-01','2026-12-31')"),e=>e.code==='42501');
  }
  await db.exec('reset role');
  await db.query("update staff_profiles set roles=array['logistica'] where id=$1",[ids.reparto]);
  await actor(db,'reparto');
  await assert.rejects(()=>db.query("select commercial_dashboard_weighted_prices('2026-12-01','2026-12-31')"),e=>e.code==='42501');
 }finally{await db.close();}
});