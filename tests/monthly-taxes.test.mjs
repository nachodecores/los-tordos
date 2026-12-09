import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {database,actor} from './helpers/database.mjs';
test('impuestos suma 30000 por defecto y conserva ajustes mensuales al reaplicar',async()=>{
 const db=await database({through:'202612090001_monthly_taxes.sql'});
 try{
  await actor(db,'admin');
  const initial=(await db.query("select get_monthly_costs('2026-11-01') data")).rows[0].data;
  const tax=initial.rows.find(row=>row.key==='taxes');
  assert.equal(tax.amount,'30000.00');assert.equal(tax.validated,false);assert.equal(initial.total,'160000.00');
  await db.query("select save_monthly_cost('2026-11-01','taxes',0,$1,true,'28000',true)",[tax.fingerprint]);
  await db.exec('reset role');await db.exec(await readFile(new URL('../supabase/migrations/202612090001_monthly_taxes.sql',import.meta.url),'utf8'));await actor(db,'admin');
  const saved=(await db.query("select get_monthly_costs('2026-11-01') data")).rows[0].data.rows.find(row=>row.key==='taxes');
  assert.equal(saved.amount,'28000.00');assert.equal(saved.validated,true);
 }finally{await db.close();}
});
