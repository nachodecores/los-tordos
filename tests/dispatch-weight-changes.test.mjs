import test,{before,after,beforeEach} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {PGlite} from '@electric-sql/pglite';
import {withDispatchWeightChanges} from '../src/lib/production/dispatch-weight-changes.mjs';

let db;
const row='00000000-0000-4000-8000-000000000001',a='00000000-0000-4000-8000-000000000002',b='00000000-0000-4000-8000-000000000003';
before(async()=>{
 db=new PGlite();
 await db.exec(`create role anon; create role authenticated; create schema private;
 create function private.has_access(text) returns boolean language sql as $$select coalesce(current_setting('test.allowed',true),'false')='true'$$;
 create table staff_profiles(id uuid primary key,name text,roles text[] not null default '{}');
 create table dairy_dispatches(id uuid primary key,deleted_at timestamptz);
 create table dairy_dispatch_events(id bigint generated always as identity,dispatch_id uuid,actor_id uuid,occurred_at timestamptz,before_data jsonb,after_data jsonb);`);
 await db.exec(await readFile(new URL('../supabase/migrations/202612210001_dispatch_weight_changes.sql',import.meta.url),'utf8'));
 await db.query('insert into staff_profiles values($1,$2),($3,$4)',[a,'Ana',b,'Lucas']);
 await db.query('insert into dairy_dispatches values($1,null)',[row]);
 const initial={provolone_kg:10,parmesan_kg:20};
 const edited={...initial,provolone_kg:12};
 for(const [actor,date,previous,next] of [
  [a,'2026-12-01T10:00:00Z',null,initial],
  [a,'2026-12-02T10:00:00Z',initial,edited],
  [b,'2026-12-03T10:00:00Z',edited,{...edited,delivered:true}],
  [b,'2026-12-04T10:00:00Z',edited,{...edited,parmesan_kg:22}],
 ]) await db.query('insert into dairy_dispatch_events(dispatch_id,actor_id,occurred_at,before_data,after_data) values($1,$2,$3,$4,$5)',[row,actor,date,previous,next]);
});
after(async()=>{await db?.close();});
beforeEach(async()=>{await db.exec("reset role; select set_config('test.allowed','true',false); set role authenticated;");});

test('última modificación por queso: omite creación y cambios de entrega',async()=>{
 const changes=(await db.query('select dispatch_weight_changes($1) as changes',[[row]])).rows[0].changes;
 assert.equal(changes.length,2);
 const provo=changes.find(c=>c.product==='provolone'),parme=changes.find(c=>c.product==='parmesan');
 assert.equal(provo.modified_by,'Ana');assert.match(provo.modified_at,/2026-12-02/);
 assert.equal(parme.modified_by,'Lucas');assert.match(parme.modified_at,/2026-12-04/);
});
test('sin permiso no entrega información de auditoría',async()=>{
 await db.exec("select set_config('test.allowed','false',false)");
 await assert.rejects(db.query('select dispatch_weight_changes($1)',[[row]]),error=>error.code==='42501');
});
test('omite filas borradas y limita el tamaño de consulta',async()=>{
 await db.exec('reset role');await db.query('update dairy_dispatches set deleted_at=now() where id=$1',[row]);
 assert.deepEqual((await db.query('select dispatch_weight_changes($1) as changes',[[row]])).rows[0].changes,[]);
 await db.query('update dairy_dispatches set deleted_at=null where id=$1',[row]);
 await assert.rejects(db.query('select dispatch_weight_changes($1)',[Array(501).fill(row)]),error=>error.code==='22023');
});
test('agrupa metadatos por fila y producto con consultas acotadas',async()=>{
 const calls=[],rows=Array.from({length:501},(_,id)=>({id:String(id)}));
 const client={rpc:async(name,args)=>{calls.push(args.p_ids.length);return {data:args.p_ids.includes('0')?[{dispatch_id:'0',product:'provolone',modified_by:'Ana',modified_at:'2026-12-02'}]:[]};}};
 const result=await withDispatchWeightChanges(client,rows);
 assert.deepEqual(calls,[500,1]);
 assert.equal(result.rows[0].weight_changes.provolone.modified_by,'Ana');
 assert.equal(result.rows[1].weight_changes,undefined);
 assert.equal(rows[0].weight_changes,undefined);
});

test('sólo la última corrección de Logística se subraya y conserva el rol del momento',async()=>{
 await db.exec('reset role');
 await db.exec(await readFile(new URL('../supabase/migrations/202612210002_logistics_weight_changes.sql',import.meta.url),'utf8'));
 await db.exec('begin');
 try {
  await db.query("update staff_profiles set roles=case when id=$1 then array['logistica'] else array['admin'] end",[a]);
  const read=async()=>(await db.query('select dispatch_weight_changes($1) as changes',[[row]])).rows[0].changes;
  assert.deepEqual((await read()).map(c=>c.product),['provolone']);
  await db.query('insert into dairy_dispatch_events(dispatch_id,actor_id,occurred_at,before_data,after_data) values($1,$2,$3,$4,$5)',[row,b,'2026-12-05T10:00:00Z',{provolone_kg:12},{provolone_kg:13}]);
  assert.deepEqual(await read(),[]);
  await db.query('insert into dairy_dispatch_events(dispatch_id,actor_id,occurred_at,before_data,after_data) values($1,$2,$3,$4,$5)',[row,a,'2026-12-06T10:00:00Z',{provolone_kg:13},{provolone_kg:14}]);
  await db.query("update staff_profiles set roles=array['produccion'] where id=$1",[a]);
  assert.equal((await read())[0].modified_by,'Ana');
 } finally {await db.exec('rollback');}
});
