import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {randomUUID} from 'node:crypto';
import {database,actor,ids} from './helpers/database.mjs';
import {costBasis} from '../src/lib/admin/costs.mjs';

test('retroactivo conserva stock, valora destinos y consumo se imputa una vez a Otros costos',async()=>{
 const db=await database({through:'202612110007_dispatch_history_read.sql'});
 try{
  await actor(db,'admin');
  const customer=async(name,p,q)=>(await db.query('select save_dairy_customer(null,null,$1) id',[{name,provolone_price_per_kg:p,parmesan_price_per_kg:q,portion_price_per_package:null}])).rows[0].id;
  const first=await customer('Cliente A','300','340'),second=await customer('Cliente B','280','360');
  const retail=await customer('Clientes Particulares','500','600');
  const namedConsumption=await customer('Consumo','1','1');
  const dispatch=async(destination,customer_id,p,kg,q=0,qkg=null)=>(await db.query('select save_dairy_dispatch_with_delivery(null,null,$1,$2,true) id',[randomUUID(),{dispatch_date:'2020-01-03',destination,customer_id,provolone_count:p,provolone_kg:kg,parmesan_count:q,parmesan_kg:qkg,portion_count:0,portion_kg:null}])).rows[0].id;
  const regular=await dispatch('customer',first,1,'4');
  const consume=await dispatch('consumption',null,2,'7',2,'12');
  const portion=await dispatch('portioning',null,3,'10');
  const retailSale=await dispatch('customer',retail,1,'3.5',1,'6');
  const named=await dispatch('customer',namedConsumption,1,'1');
  const costs=async()=>(await db.query("select get_monthly_costs('2020-01-01') r")).rows[0].r;
  const beforeCosts=await costs();
  await db.exec('reset role');
  const ledger=(await db.query('select * from dairy_stock_movements order by id')).rows;
  const oldRegular=(await db.query('select * from dairy_dispatch_valuations where dispatch_id=$1',[regular])).rows[0];
  await db.exec(await readFile(new URL('../supabase/migrations/202612140001_internal_dispatch_valuation.sql',import.meta.url),'utf8'));
  const value=async id=>(await db.query('select * from dairy_dispatch_valuations where dispatch_id=$1',[id])).rows[0];
  assert.deepEqual(await value(regular),{...oldRegular,pricing_basis:'customer'});
  assert.equal((await value(consume)).estimated_total,'6040.00');
  assert.equal((await value(portion)).estimated_total,'2800.00');
  assert.equal((await value(retailSale)).estimated_total,'3920.00');
  assert.equal((await value(named)).estimated_total,'280.00');
  assert.deepEqual((await db.query('select * from dairy_stock_movements order by id')).rows,ledger);
  const audit=(await db.query("select details from access_audit where action='dairy_dispatch.special_valuation' and details->>'dispatch_id'=$1",[consume])).rows[0].details;
  assert.equal(audit.previous.valuation_status,'not_sale');assert.equal(audit.next.estimated_total,6040);
  await actor(db,'admin');
  let current=await costs(),other=current.rows.find(r=>r.key==='other');
  assert.equal(Number(current.total)-Number(beforeCosts.total),6320);
  assert.equal(Number(other.automatic_consumption),6320);
  const ranking=(await db.query("select commercial_dashboard_customers('2020-01-01','2020-01-31') r")).rows[0].r;
  assert.equal(Number(ranking.find(r=>r.customer_id==='internal:consumption').amount),6320);
  assert.equal(Number(ranking.find(r=>r.customer_id==='internal:portioning').amount),2800);
  assert.equal(ranking.reduce((sum,r)=>sum+Number(r.amount),0),14240);
  // Guardar y validar el total visible NO vuelve a agregar el consumo sobre si mismo.
  const saveCost=async row=>(await db.query("select save_monthly_cost('2020-01-01','other',$1,$2,true,'25000',true) r",[row.version,row.fingerprint])).rows[0].r;
  current=await saveCost(other);other=current.rows.find(r=>r.key==='other');
  assert.equal(Number(other.amount),25000);assert.equal(other.validated,true);
  current=await saveCost(other);other=current.rows.find(r=>r.key==='other');
  assert.equal(Number(other.amount),25000);
  // Cambiar el minimo no revaloriza los despachos anteriores al editarlos.
  await db.exec('reset role');
  await db.query('update dairy_customer_prices set provolone_price_per_kg=230,parmesan_price_per_kg=320 where customer_id=$1',[first]);
  await actor(db,'admin');
  const version=(await db.query('select version from dairy_dispatches where id=$1',[consume])).rows[0].version;
  await db.query('select save_dairy_dispatch_with_delivery($1,$2,$3,$4,true)',[consume,version,randomUUID(),{dispatch_date:'2020-01-03',destination:'consumption',customer_id:null,provolone_count:2,provolone_kg:'8',parmesan_count:2,parmesan_kg:'12',portion_count:0,portion_kg:null}]);
  current=await costs();const changed=current.rows.find(r=>r.key==='other');
  assert.equal(Number(changed.amount),25280);assert.equal(changed.validated,false);
  await assert.rejects(()=>saveCost(other),e=>e.code==='40001');
  const newPortion=await dispatch('portioning',null,1,'1');
  const pending=await dispatch('consumption',null,1,null);
  await db.exec('reset role');
  assert.equal((await value(newPortion)).provolone_price_per_kg,'230.00');
  assert.equal((await value(pending)).estimated_total,null);
  assert.equal((await value(consume)).provolone_price_per_kg,'280.00');
  // Renombrar al cliente particular no pierde su regla.
  await db.query("update dairy_customers set name='Canal minorista' where id=$1",[retail]);
  await actor(db,'admin');
  const another=await dispatch('customer',retail,1,'1');
  current=await costs();assert.ok(current.missing_count>0);
  const partialOther=current.rows.find(r=>r.key==='other');
  await assert.rejects(()=>saveCost(partialOther),e=>e.code==='22023');
  await db.exec('reset role');assert.equal((await value(another)).provolone_price_per_kg,'400.00');
  // Eliminar consumo recalcula el costo y conserva el componente manual.
  await actor(db,'admin');
  const latest=(await db.query('select version from dairy_dispatches where id=$1',[consume])).rows[0].version;
  await db.query('select delete_dairy_dispatch_row($1,$2)',[consume,latest]);
  current=await costs();assert.equal(Number(current.rows.find(r=>r.key==='other').amount),18960);
  // Sin listas mayoristas, no usa el precio minorista como minimo ni inventa cero.
  await db.exec('reset role');
  await db.query('update dairy_customer_prices set provolone_price_per_kg=null,parmesan_price_per_kg=null where customer_id=any($1)',[[first,second]]);
  await actor(db,'admin');const noMinimum=await dispatch('portioning',null,1,'1');
  await db.exec('reset role');
  assert.equal((await value(noMinimum)).provolone_price_per_kg,null);
  assert.equal((await value(noMinimum)).valuation_status,'pending');
  // El rol operativo puede registrar sin obtener acceso a la valoracion.
  await db.query("update staff_profiles set roles=array['logistica'] where id=$1",[ids.reparto]);
  await actor(db,'reparto');
  assert.deepEqual((await db.query('select * from dairy_dispatch_valuations')).rows,[]);
  await assert.rejects(()=>db.query("select get_monthly_costs('2020-01-01')"),e=>e.code==='42501');
  await actor(db,'reparto');
  await assert.rejects(()=>db.query("select commercial_dashboard_customers('2020-01-01','2020-01-31')"),e=>e.code==='42501');
  await assert.rejects(()=>db.query('select * from private.dairy_income_lines'),e=>e.code==='42501');
 }finally{await db.close();}
});

test('descripcion de Otros explica el consumo automatico y sus pendientes',()=>{
 assert.match(costBasis({key:'other',automatic_consumption:'6320',consumption_pending:'1'}),/6.320/);
 assert.match(costBasis({key:'other',automatic_consumption:'6320',consumption_pending:'1'}),/pendientes/);
});
