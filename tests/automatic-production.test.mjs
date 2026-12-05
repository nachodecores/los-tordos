import test,{before,after,beforeEach,afterEach} from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {database,actor} from './helpers/database.mjs';
let db;
before(async()=>{db=await database({through:'202612050002_automatic_production.sql'});});
after(async()=>{await db?.close();});
beforeEach(async()=>{await db.exec('begin; reset role;');});
afterEach(async()=>{await db.exec('rollback');});
async function activate(day='2020-12-04'){await db.query('update private.standard_production_schedule set enabled=true,starts_on=$1::date,processed_until=$1::date-1',[day]);}
async function run(day){await db.exec('reset role');return (await db.query('select private.fill_standard_production($1) n',[day])).rows[0].n;}
const data=day=>({elaboration_date:day,milk_liters:'1000',provolone_count:18,parmesan_count:4,comment:null});

test('desactivado por defecto; crea solo dias cerrados y habiles, sin historia anterior ni duplicados',async()=>{
 assert.equal(await run('2020-12-10'),0);
 await activate();
 assert.equal(await run('2020-12-04'),0);
 assert.equal(await run('2020-12-05'),1);
 assert.equal(await run('2020-12-05'),0);
 assert.equal(await run('2020-12-06'),0);
 assert.equal(await run('2020-12-07'),0);
 assert.equal(await run('2020-12-08'),1);
 const rows=(await db.query('select elaboration_date::text d,milk_liters,provolone_count,parmesan_count,created_by,creation_source from production_batches order by elaboration_date')).rows;
 assert.deepEqual(rows.map(r=>r.d),['2020-12-04','2020-12-07']);
 assert.equal(rows[0].milk_liters,'1000.000');assert.equal(rows[0].provolone_count,18);assert.equal(rows[0].parmesan_count,4);
 assert.equal(rows[0].created_by,null);assert.equal(rows[0].creation_source,'automatic');
});
test('respeta registros manuales, bajas y excepciones del fin de semana; recupera interrupciones',async()=>{
 await activate('2020-12-07');
 await actor(db,'admin');
 const id=(await db.query('select save_production_batch(null,null,$1) id',[data('2020-12-08')])).rows[0].id;
 await db.query('select delete_production_batch($1,1)',[id]);
 await db.query('select save_production_batch(null,null,$1)',[data('2020-12-09')]);
 await db.query('select save_production_batch(null,null,$1)',[data('2020-12-12')]);
 assert.equal(await run('2020-12-14'),3);
 assert.equal(await run('2020-12-14'),0);
 assert.equal((await db.query("select count(*)::int n from production_batches where elaboration_date='2020-12-08'")).rows[0].n,1);
 assert.equal((await db.query("select count(*)::int n from production_batches where elaboration_date='2020-12-12'")).rows[0].n,1);
});
test('carga stock una vez, admite editar y eliminar, conserva auditoria sin usuario ficticio',async()=>{
 await activate();await actor(db,'admin');
 await db.query("select initialize_dairy_stock('2020-12-03',100,20,$1)",[randomUUID()]);
 assert.equal(await run('2020-12-05'),1);
 const row=(await db.query('select * from production_batches')).rows[0];
 await actor(db,'admin');
 assert.equal((await db.query('select get_dairy_stock() s')).rows[0].s.provolone,'118');
 await db.exec('savepoint denied');
 await assert.rejects(()=>db.query('select private.fill_standard_production($1)',['2020-12-08']),e=>e.code==='42501');
 await db.exec('rollback to savepoint denied');
 await db.exec('savepoint duplicate');
 await assert.rejects(()=>db.query('select save_production_batch(null,null,$1)',[data('2020-12-04')]),e=>e.code==='23505');
 await db.exec('rollback to savepoint duplicate');
 await db.query('select save_production_batch($1,1,$2)',[row.id,{...data('2020-12-04'),provolone_count:20}]);
 assert.equal((await db.query('select get_dairy_stock() s')).rows[0].s.provolone,'120');
 await db.query('select delete_production_batch($1,2)',[row.id]);
 assert.equal((await db.query('select get_dairy_stock() s')).rows[0].s.provolone,'100');
 assert.equal(await run('2020-12-06'),0);
 assert.equal((await db.query('select count(*)::int n from production_batch_events where actor_id is null')).rows[0].n,1);
 assert.ok(row.id);
});
test('el cierre usa el dia de Uruguay y no depende del navegador',async()=>{
 const definition=(await db.query("select pg_get_functiondef('private.run_standard_production()'::regprocedure) def")).rows[0].def;
 assert.match(definition,/America\/Montevideo/);
 assert.equal((await db.query("select ('2020-12-05T02:59:59Z'::timestamptz at time zone 'America/Montevideo')::date::text d")).rows[0].d,'2020-12-04');
 assert.equal((await db.query("select ('2020-12-05T03:00:00Z'::timestamptz at time zone 'America/Montevideo')::date::text d")).rows[0].d,'2020-12-05');
});
