import test,{before,after,beforeEach,afterEach} from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {database,actor} from './helpers/database.mjs';
import {portioningData} from '../src/lib/production/portioning-validation.mjs';
let db;
const sample={portioning_date:'2026-11-30',cheese_type:'provolone',whole_count:3,input_kg:'12.500',outputs:[{presentation:'fetas',package_count:15,output_kg:'6.600'},{presentation:'pedazo',package_count:13,output_kg:'5.720'}]};
before(async()=>{db=await database();});after(async()=>{await db?.close();});
beforeEach(async()=>{await db.exec('begin');await actor(db,'admin');});afterEach(async()=>{await db.exec('rollback');});
async function save(data=sample,id=null,version=null,key=randomUUID()){return(await db.query('select public.save_portioning_batch($1,$2,$3,$4) id',[id,version,key,data])).rows[0].id;}
async function rejects(operation,code){await db.exec('savepoint expected_error');await assert.rejects(operation,error=>error.code===code);await db.exec('rollback to savepoint expected_error');}
test('guarda ambas presentaciones sin catalogo y calcula totales y merma exactos',async()=>{
 const key=randomUUID(),id=await save(sample,null,null,key);assert.equal(await save(sample,null,null,key),id);
 const row=(await db.query('select * from portioning_batches where id=$1',[id])).rows[0];
 assert.equal(row.package_count,28);assert.equal(row.output_kg,'12.320');assert.equal(row.loss_kg,'0.180');assert.deepEqual(row.outputs,sample.outputs.map(line=>({...line,output_kg:Number(line.output_kg)})));
 for(const table of ['commercial_products','commercial_stock_accounts','dairy_dispatches'])assert.equal((await db.query(`select count(*)::int n from ${table}`)).rows[0].n,0);
});
test('acepta una sola presentacion, audita correcciones y bloquea version vieja o baja',async()=>{
 const id=await save();await save({...sample,outputs:[sample.outputs[1]]},id,1);
 await rejects(()=>save(sample,id,1),'40001');await db.query('select public.delete_portioning_batch($1,2)',[id]);await rejects(()=>save(sample,id,3),'P0002');
 assert.deepEqual((await db.query('select event_type from portioning_batch_events where batch_id=$1 order by id',[id])).rows.map(row=>row.event_type),['created','updated','deleted']);
});
test('rechaza duplicados, datos incompletos y exceso de peso conjunto',async()=>{
 for(const outputs of [[],[sample.outputs[0],sample.outputs[0]],[{...sample.outputs[0],package_count:0}],[{presentation:'pedazo',package_count:1}],[{...sample.outputs[0],product_id:randomUUID()}]])await rejects(()=>save({...sample,outputs}),'22023');
 await rejects(()=>save({...sample,input_kg:'12.000'}),'23514');
});
test('otros roles no pueden leer ni guardar',async()=>{
 await save();for(const role of ['reparto','cobranzas']){await actor(db,role);assert.equal((await db.query('select * from portioning_batches')).rows.length,0);await rejects(()=>save(),'42501');}
 await db.exec('reset role;set role anon');await rejects(()=>save(),'42501');
});
test('formulario usa cantidades y kilos de cada seccion sin producto',()=>{
 const values={...sample,fetas_count:'15',fetas_kg:'6,600',pedazo_count:'13',pedazo_kg:'5.720'};
 const parse=data=>portioningData(new Map(Object.entries(data)));
 assert.deepEqual(parse(values),sample);assert.equal(parse({...values,fetas_count:'',fetas_kg:''}).outputs.length,1);
 for(const data of [{...values,fetas_count:''},{...values,fetas_kg:''},{...values,input_kg:'1'},{...values,pedazo_count:'0'}])assert.throws(()=>parse(data));
});
test('actualizacion no borra registros previos ni su vinculacion historica',async()=>{
 const previous=await database({through:'202611300002_portioning_presentations.sql'});
 try{
  await actor(previous,'admin');const product=(await previous.query('select public.save_commercial_product(null,null,$1) id',[{sku:'FETAS',name:'Fetas',active:false}])).rows[0].id;
  const old={...sample,outputs:[{...sample.outputs[0],product_id:product}]};
  const id=(await previous.query('select public.save_portioning_batch(null,null,$1,$2) id',[randomUUID(),old])).rows[0].id;
  await previous.exec('reset role');await previous.exec(await readFile(new URL('../supabase/migrations/202611300003_portioning_simple_form.sql',import.meta.url),'utf8'));await actor(previous,'admin');
  assert.equal((await previous.query('select outputs from portioning_batches where id=$1',[id])).rows[0].outputs[0].product_id,product);
  await previous.query('select public.save_portioning_batch($1,1,$2,$3)',[id,randomUUID(),sample]);
  const event=(await previous.query("select before_data,after_data from portioning_batch_events where batch_id=$1 and event_type='updated'",[id])).rows[0];assert.equal(event.before_data.outputs[0].product_id,product);assert.equal(event.after_data.outputs.length,2);
 }finally{await previous.close();}
});
