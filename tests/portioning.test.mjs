import test,{before,after,beforeEach,afterEach} from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {database,actor,ids} from './helpers/database.mjs';
import {portioningData} from '../src/lib/production/portioning-validation.mjs';
import {getPanelContent} from '../src/lib/admin/panel.mjs';
let db;
const sample={portioning_date:'2026-11-30',cheese_type:'provolone',whole_count:3,input_kg:'12.500',package_count:28,output_kg:'12.320'};
// Regresion del esquema inicial y sus datos antes del desglose por presentacion.
before(async()=>{db=await database({through:'202611300001_portioning.sql'});});after(async()=>{await db?.close();});
beforeEach(async()=>{await db.exec('begin');await actor(db,'admin');});afterEach(async()=>{await db.exec('rollback');});
async function save(data=sample,id=null,version=null,key=randomUUID()){
 return (await db.query('select public.save_portioning_batch($1,$2,$3,$4) as id',[id,version,key,data])).rows[0].id;
}
async function rejects(operation,code){await db.exec('savepoint expected_error');await assert.rejects(operation,error=>error.code===code);await db.exec('rollback to savepoint expected_error');}
test('registra hormas, paquetes y merma exacta sin mover stock ni despachos',async()=>{
 const id=await save();const row=(await db.query('select * from portioning_batches where id=$1',[id])).rows[0];
 assert.equal(row.loss_kg,'0.180');assert.equal(row.created_by,ids.admin);
 assert.equal((await db.query('select count(*)::int n from portioning_batch_events')).rows[0].n,1);
 for(const table of ['commercial_stock_accounts','dairy_dispatches'])assert.equal((await db.query(`select count(*)::int n from ${table}`)).rows[0].n,0);
 assert.notEqual(await save({...sample,cheese_type:'parmesan'}),id);
});
test('reintento no duplica y rechaza reutilizar la clave con otro contenido',async()=>{
 const key=randomUUID(),id=await save(sample,null,null,key);
 assert.equal(await save(sample,null,null,key),id);
 await rejects(()=>save({...sample,package_count:29},null,null,key),'22023');
 assert.equal((await db.query('select count(*)::int n from portioning_batch_events')).rows[0].n,1);
});
test('correcciones y bajas conservan responsable e historial y rechazan versiones viejas',async()=>{
 const id=await save();await save({...sample,output_kg:'12.000'},id,1);
 await rejects(()=>save(sample,id,1),'40001');
 await rejects(()=>db.query('select public.delete_portioning_batch($1,1)',[id]),'40001');
 await db.query('select public.delete_portioning_batch($1,2)',[id]);
 await rejects(()=>save(sample,id,3),'P0002');
 const row=(await db.query('select deleted_by,version from portioning_batches where id=$1',[id])).rows[0];assert.equal(row.deleted_by,ids.admin);assert.equal(row.version,3);
 const events=(await db.query('select event_type,before_data,after_data from portioning_batch_events where batch_id=$1 order by id',[id])).rows;
 assert.deepEqual(events.map(e=>e.event_type),['created','updated','deleted']);assert.equal(events[1].before_data.output_kg,12.32);assert.equal(events[1].after_data.output_kg,12);
});
test('validacion SQL impide ganancias de peso, cantidades cero y campos inyectados',async()=>{
 for(const data of [{...sample,portioning_date:'2026-02-30'},{...sample,cheese_type:'otro'},{...sample,input_kg:'12.1234'},{...sample,whole_count:null},{...sample,roles:['admin']}])await rejects(()=>save(data),'22023');
 for(const data of [{...sample,whole_count:0},{...sample,package_count:0},{...sample,input_kg:'0'},{...sample,output_kg:'13.000'}])await rejects(()=>save(data),'23514');
});
test('solo administracion activa accede; ni admin puede escribir directamente o alterar auditoria',async()=>{
 const id=await save();
 await rejects(()=>db.query('update portioning_batches set whole_count=4 where id=$1',[id]),'42501');
 await rejects(()=>db.query('delete from portioning_batch_events where batch_id=$1',[id]),'42501');
 for(const role of ['reparto','cobranzas']){
  await actor(db,role);for(const table of ['portioning_batches','portioning_batch_events'])assert.equal((await db.query(`select * from ${table}`)).rows.length,0);
  await rejects(()=>save(),'42501');await rejects(()=>db.query('select public.delete_portioning_batch($1,1)',[id]),'42501');
 }
 await db.exec('reset role;set role anon');await rejects(()=>save(),'42501');
 await db.exec('reset role');await db.query('update staff_profiles set active=false where id=$1',[ids.admin]);await actor(db,'admin');await rejects(()=>save(),'42501');
});
test('formulario normaliza decimales y menu respeta permisos',()=>{
 const output={fetas_product_id:ids.admin,fetas_count:'28',fetas_kg:'12.320'};
 assert.equal(portioningData(new Map(Object.entries({...sample,...output,input_kg:'12,5'}))).input_kg,'12.5');
 for(const invalid of [{whole_count:'1.5'},{portioning_date:'2026-02-30'},{fetas_kg:'13'},{fetas_count:0}])assert.throws(()=>portioningData(new Map(Object.entries({...sample,...output,...invalid}))));
 assert.equal(getPanelContent(['admin']).navigation.some(item=>item.href==='/admin/portioning'),false);
 for(const role of ['reparto','cobranzas'])assert.equal(getPanelContent([role]).navigation.some(item=>item.href==='/admin/portioning'),false);
});
