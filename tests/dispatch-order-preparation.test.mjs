import test,{before,after,beforeEach} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {PGlite} from '@electric-sql/pglite';
import {dispatchTotals} from '../src/lib/production/dispatch-totals.mjs';
let db;
const actor='00000000-0000-4000-8000-000000000001',customer='00000000-0000-4000-8000-000000000002';
before(async()=>{
 db=new PGlite();
 await db.exec(`create role anon;create role authenticated;create schema private;create schema auth;
 create function auth.uid() returns uuid language sql as $$select '${actor}'::uuid$$;
 create function private.has_access(p text) returns boolean language sql as $$select case current_setting('test.role',true) when 'admin' then true when 'logistica' then p in ('dispatches.read','dispatches.edit') when 'cobranzas' then p='dispatches.read' else false end$$;
 create table staff_profiles(id uuid primary key);
 create table dairy_customers(id uuid primary key,name text);
 create table dairy_dispatches(id uuid primary key default gen_random_uuid(),dispatch_date date,deleted_at timestamptz,delivered boolean default false,data jsonb);
 alter table dairy_dispatches enable row level security;
 grant select on dairy_dispatches to authenticated;
 create policy dispatches_read on dairy_dispatches for select to authenticated using(true);
 create table access_audit(actor_id uuid,action text,details jsonb);
 create function public.save_dairy_dispatch(uuid,integer,uuid,jsonb) returns uuid language plpgsql as $$declare result uuid;begin insert into public.dairy_dispatches(dispatch_date,data) values(($4->>'dispatch_date')::date,$4) returning id into result;return result;end;$$;
 create function public.delete_dairy_dispatch(date,jsonb) returns integer language plpgsql as $$begin update public.dairy_dispatches set deleted_at=now() where dispatch_date=$1;return 1;end;$$;
 insert into staff_profiles values('${actor}');insert into dairy_customers values('${customer}','Cliente Uno');`);
 await db.exec((await readFile(new URL('../supabase/migrations/202612230002_dispatch_order_preparation.sql',import.meta.url),'utf8')).replace(/create or replace function private\.has_access[\s\S]*?\$\$;/,''));
});
after(async()=>{await db?.close();});
beforeEach(async()=>{await db.exec("reset role;truncate private.dispatch_order_preparations,private.dispatch_order_lists,dairy_dispatches,access_audit;select set_config('test.role','admin',false);");});
async function page(){return (await db.query("select dispatch_order_preparation_page('2026-12-24') as p")).rows[0].p;}
const quantities={provolone_count:4,parmesan_count:1,portion_count:0,provolone_kg:null,parmesan_kg:null,portion_kg:null};
test('crear lista genera filas blancas sin despachos ni stock y rechaza fecha duplicada',async()=>{
 await db.query("select create_dispatch_order_list('2026-12-24')");
 const result=await page();assert.equal(result.rows.length,1);assert.equal(result.rows[0].preparation,true);
 assert.equal((await db.query('select count(*)::int as n from dairy_dispatches')).rows[0].n,0);
 assert.equal(dispatchTotals([{...quantities,preparation:true}]).provolone.count,'0');
 await assert.rejects(db.query("select create_dispatch_order_list('2026-12-24')"),e=>e.code==='23505');
});
test('guardar no confirma; confirmar crea una sola fila operativa y registra auditoria',async()=>{
 await db.query("select create_dispatch_order_list('2026-12-24')");let row=(await page()).rows[0];
 await db.query('select save_dispatch_order_preparation($1,$2,$3)',[row.id,row.version,quantities]);
 assert.equal((await db.query('select count(*)::int as n from dairy_dispatches')).rows[0].n,0);
 await assert.rejects(db.query('select confirm_dispatch_order_preparation($1,$2)',[row.id,row.version]),e=>e.code==='40001');
 row=(await page()).rows[0];await db.query('select confirm_dispatch_order_preparation($1,$2)',[row.id,row.version]);
 assert.equal((await page()).rows.length,0);
 assert.equal((await db.query('select count(*)::int as n from dairy_dispatches')).rows[0].n,1);
 await assert.rejects(db.query('select confirm_dispatch_order_preparation($1,$2)',[row.id,row.version]),e=>e.code==='40001');
 assert.equal((await db.query("select count(*)::int as n from access_audit where action='dispatch.order_confirmed'")).rows[0].n,1);
});
test('sin cantidades retira solo de esa semana y conserva cliente e historial',async()=>{
 await db.query("select create_dispatch_order_list('2026-12-24')");const row=(await page()).rows[0];
 await db.query('select confirm_dispatch_order_preparation($1,$2)',[row.id,row.version]);
 assert.equal((await page()).rows.length,0);
 assert.equal((await db.query('select count(*)::int as n from dairy_customers')).rows[0].n,1);
 assert.equal((await db.query('select count(*)::int as n from dairy_dispatches')).rows[0].n,0);
 await db.query("select create_dispatch_order_list('2026-12-31')");
 assert.equal((await db.query("select dispatch_order_preparation_page('2026-12-31') as p")).rows[0].p.rows.length,1);
});
test('validacion rechaza pesos sin unidades y campos ajenos',async()=>{
 await db.query("select create_dispatch_order_list('2026-12-24')");const row=(await page()).rows[0];
 for(const data of [{...quantities,provolone_count:0,provolone_kg:2},{...quantities,delivered:true}]){
  await assert.rejects(db.query('select save_dispatch_order_preparation($1,$2,$3)',[row.id,row.version,data]),e=>e.code==='22023');
 }
});
test('otros roles no preparan y cobranzas solo lee entregados mediante RLS',async()=>{
 await db.query("select create_dispatch_order_list('2026-12-24')");const row=(await page()).rows[0];
 await db.exec("select set_config('test.role','cobranzas',false);set role authenticated;");
 await assert.rejects(page(),e=>e.code==='42501');
 await assert.rejects(db.query('select confirm_dispatch_order_preparation($1,$2)',[row.id,row.version]),e=>e.code==='42501');
 await db.exec("reset role;insert into dairy_dispatches(dispatch_date,delivered) values('2026-12-24',true),('2026-12-24',false);set role authenticated;");
 assert.equal((await db.query('select count(*)::int as n from dairy_dispatches')).rows[0].n,1);
 await db.exec("select set_config('test.role','logistica',false)");
 assert.equal((await db.query('select count(*)::int as n from dairy_dispatches')).rows[0].n,2);
});
test('eliminar lista sin pedidos confirmados retira preparacion y bloquea confirmaciones tardias',async()=>{
 await db.query("select create_dispatch_order_list('2026-12-24')");const row=(await page()).rows[0];
 await db.query("select delete_dispatch_order_list('2026-12-24','[]',$1)",[JSON.stringify([{id:row.id,version:row.version}])]);
 assert.equal((await page()).rows.length,0);
 await assert.rejects(db.query('select confirm_dispatch_order_preparation($1,$2)',[row.id,row.version]),e=>e.code==='22023');
});

test('integracion con RPC real: confirmar registra cantidades, valoracion y stock; preparar no',async()=>{
 const {database,actor:asActor}=await import('./helpers/database.mjs');
 const integration=await database({through:'202612110007_dispatch_history_read.sql'});
 try{
  await integration.exec(await readFile(new URL('../supabase/migrations/202612230001_collections_dispatch_read.sql',import.meta.url),'utf8'));
  await integration.exec(await readFile(new URL('../supabase/migrations/202612230002_dispatch_order_preparation.sql',import.meta.url),'utf8'));
  await asActor(integration,'admin');
  await integration.query('select save_dairy_customer(null,null,$1)',[{name:'Prueba real',provolone_price_per_kg:'400',parmesan_price_per_kg:'420',portion_price_per_package:null}]);
  await integration.query("select create_dispatch_order_list('2026-12-24')");
  let row=(await integration.query("select dispatch_order_preparation_page('2026-12-24') as p")).rows[0].p.rows[0];
  await integration.query('select save_dispatch_order_preparation($1,$2,$3)',[row.id,row.version,{...quantities,provolone_kg:'14',parmesan_kg:'6'}]);
  assert.equal((await integration.query('select count(*)::int as n from dairy_dispatches')).rows[0].n,0);
  await integration.exec('reset role');
  assert.equal((await integration.query('select count(*)::int as n from dairy_stock_movements')).rows[0].n,0);
  await asActor(integration,'admin');
  row=(await integration.query("select dispatch_order_preparation_page('2026-12-24') as p")).rows[0].p.rows[0];
  const id=(await integration.query('select confirm_dispatch_order_preparation($1,$2) as id',[row.id,row.version])).rows[0].id;
  const actual=(await integration.query('select * from dairy_dispatches where id=$1',[id])).rows[0];
  assert.equal(actual.provolone_count,4);assert.equal(actual.parmesan_count,1);assert.equal(actual.delivered,false);
  await integration.exec('reset role');
  assert.equal(Number((await integration.query('select sum(provolone_delta) as n from dairy_stock_movements')).rows[0].n),-4);
  await asActor(integration,'admin');
  assert.equal((await integration.query('select estimated_total from dairy_dispatch_valuations where dispatch_id=$1',[id])).rows[0].estimated_total,'8120.00');
  await asActor(integration,'cobranzas');
  assert.equal((await integration.query('select * from dairy_dispatches')).rows.length,0);
  await asActor(integration,'admin');await integration.query('select set_dairy_dispatch_delivery($1,$2,true)',[id,actual.version]);
  await asActor(integration,'cobranzas');
  assert.equal((await integration.query('select * from dairy_dispatches')).rows.length,1);
 }finally{await integration.close();}
});

test('filas agregadas a mano tambien requieren confirmacion y toleran reintentos',async()=>{
 const key='00000000-0000-4000-8000-000000000009';
 const params=[key,'2026-12-24',null,'consumption',quantities];
 await db.query('select add_dispatch_order_preparation($1,$2,$3,$4,$5)',params);
 await db.query('select add_dispatch_order_preparation($1,$2,$3,$4,$5)',params);
 assert.equal((await page()).rows.length,1);assert.equal((await page()).rows[0].destination,'consumption');
 assert.equal((await db.query('select count(*)::int as n from dairy_dispatches')).rows[0].n,0);
 await assert.rejects(db.query('select add_dispatch_order_preparation($1,$2,$3,$4,$5)',[key,'2026-12-24',null,'consumption',{...quantities,provolone_count:9}]),e=>e.code==='22023');
});
