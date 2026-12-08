import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {database,actor} from './helpers/database.mjs';
test('compras inicia en cero sin sobrescribir importes existentes',async()=>{
 const db=await database({through:'202612080001_monthly_costs.sql'});
 try{
  await actor(db,'admin');
  const initial=(await db.query("select get_monthly_costs('2026-11-01') data")).rows[0].data;
  const row=initial.rows.find(row=>row.key==='purchases');
  await db.query("select save_monthly_cost('2026-11-01','purchases',0,$1,true,'1234',true)",[row.fingerprint]);
  await db.exec('reset role');await db.exec(await readFile(new URL('../supabase/migrations/202612080002_default_purchases_zero.sql',import.meta.url),'utf8'));await actor(db,'admin');
  const existing=(await db.query("select get_monthly_costs('2026-11-01') data")).rows[0].data.rows.find(row=>row.key==='purchases');
  assert.equal(existing.amount,'1234.00');assert.equal(existing.validated,true);
  const next=(await db.query("select get_monthly_costs('2026-12-01') data")).rows[0].data;
  assert.equal(next.rows.find(row=>row.key==='purchases').amount,'0.00');assert.equal(next.missing_count,0);assert.equal(next.validated_count,0);
 }finally{await db.close();}
});
test('noviembre suma solo sus registros vigentes: 21000 litros son 378000, dos extras explican 414000',async()=>{
 const db=await database({through:'202612080002_default_purchases_zero.sql'});
 try{
  await actor(db,'admin');
  const add=async date=>(await db.query('select save_production_batch(null,null,$1) id',[{elaboration_date:date,milk_liters:'1000',provolone_count:18,parmesan_count:4,comment:null}])).rows[0].id;
  const milk=async()=>(await db.query("select get_monthly_costs('2026-11-01') data")).rows[0].data.rows.find(row=>row.key==='milk');
  for(let day=1;day<=21;day++)await add(`2026-11-${String(day).padStart(2,'0')}`);
  await add('2026-10-31');await add('2026-12-01');assert.equal((await milk()).amount,'378000.00');
  const a=await add('2026-11-05'),b=await add('2026-11-06');assert.equal((await milk()).amount,'414000.00');
  await db.query('select delete_production_batch($1,1)',[a]);await db.query('select delete_production_batch($1,1)',[b]);assert.equal((await milk()).quantity,'21000.000');assert.equal((await milk()).amount,'378000.00');
 }finally{await db.close();}
});
