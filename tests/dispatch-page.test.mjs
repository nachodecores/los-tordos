import test from 'node:test';
import assert from 'node:assert/strict';
import {loadDispatchPage} from '../src/lib/production/dispatch-page.mjs';

function client(rows,{failAt=null}={}){
 const reads=[];
 return {reads,rpc:async()=>({data:[]}),from(){let first=0,last=Infinity,columns,filters=[],orders=[];
  const query={select(value){columns=value;return query;},is(key,value){filters.push(row=>(row[key]??null)===value);return query;},
   eq(key,value){filters.push(row=>row[key]===value);return query;},lt(key,value){filters.push(row=>row[key]<value);return query;},gt(key,value){filters.push(row=>row[key]>value);return query;},
   order(key,{ascending=true}={}){orders.push({key,ascending});return query;},limit(value){last=value-1;return query;},range(a,b){first=a;last=b;return query;},
   then(resolve){
    const selected=rows.filter(row=>filters.every(filter=>filter(row))).sort((a,b)=>{for(const {key,ascending} of orders){const comparison=String(a[key]??'').localeCompare(String(b[key]??''));if(comparison)return ascending?comparison:-comparison;}return 0;}).slice(first,last+1);
    reads.push({columns,dates:selected.map(row=>row.dispatch_date)});
    return Promise.resolve(columns==='*'&&first===failAt?{error:{code:'42501'}}:{data:selected.map(row=>columns==='*'?row:{dispatch_date:row.dispatch_date})}).then(resolve);
   }};return query;
 }};
}
const rows=[{id:'1',dispatch_date:'2026-12-01'},{id:'2',dispatch_date:'2026-12-08'},{id:'3',dispatch_date:'2026-12-15'},{id:'4',dispatch_date:'2026-12-16',deleted_at:'2026-12-17'}];

test('abre el último despacho y consulta sólo su detalle',async()=>{
 const db=client(rows),result=await loadDispatchPage(db);
 assert.deepEqual(result.data,{date:'2026-12-15',previous:'2026-12-08',next:null,rows:[rows[2]]});
 assert.deepEqual(db.reads.filter(read=>read.columns==='*').flatMap(read=>read.dates),['2026-12-15']);
});
test('navega entre fechas y permite crear una fecha sin filas',async()=>{
 const db=client(rows);
 assert.deepEqual((await loadDispatchPage(db,'2026-12-08')).data,{date:'2026-12-08',previous:'2026-12-01',next:'2026-12-15',rows:[rows[1]]});
 assert.deepEqual((await loadDispatchPage(db,'2026-12-10')).data,{date:'2026-12-10',previous:'2026-12-08',next:'2026-12-15',rows:[]});
 assert.deepEqual((await loadDispatchPage(client([]))).data,{date:null,previous:null,next:null,rows:[]});
});
test('recupera la fecha completa sin truncar ni traer filas de otras fechas',async()=>{
 const many=Array.from({length:1001},(_,id)=>({id:String(id).padStart(4,'0'),dispatch_date:'2026-12-15'}));
 const db=client([...rows,...many]);
 const result=await loadDispatchPage(db);assert.equal(result.data.rows.length,1002);
 assert.ok(db.reads.filter(read=>read.columns==='*').every(read=>read.dates.every(date=>date==='2026-12-15')));
 const failed=await loadDispatchPage(client(many,{failAt:500}));assert.equal(failed.error.code,'42501');assert.equal(failed.data,undefined);
});

test('administracion navega tambien listas que aun no tienen pedidos confirmados',async()=>{
 const db=client(rows),preparation={date:'2026-12-22',previous:'2026-12-20',next:null,rows:[{id:'prep',preparation:true,dispatch_date:'2026-12-22'}]};
 db.rpc=async name=>({data:name==='dispatch_order_preparation_page'?preparation:[]});
 const result=await loadDispatchPage(db,null,{admin:true});
 assert.equal(result.data.date,'2026-12-22');assert.equal(result.data.previous,'2026-12-20');assert.equal(result.data.rows[0].preparation,true);
});
test('vista Cobranzas filtra fechas y filas incluso si la cuenta tiene otros roles',async()=>{
 const db=client([{id:'yes',dispatch_date:'2026-12-15',delivered:true},{id:'no',dispatch_date:'2026-12-22',delivered:false}]);
 const result=await loadDispatchPage(db,null,{collections:true});
 assert.equal(result.data.date,'2026-12-15');assert.equal(result.data.next,null);assert.deepEqual(result.data.rows.map(r=>r.id),['yes']);
});

test('Cobranzas avisa del pendiente anterior mas cercano, omitiendo cobrados, no entregados y bajas',async()=>{
 const history=[
  {id:'old',dispatch_date:'2026-12-01',delivered:true,collected:false},
  {id:'pending',dispatch_date:'2026-12-08',delivered:true,collected:false},
  {id:'settled',dispatch_date:'2026-12-15',delivered:true,collected:true},
  {id:'not-delivered',dispatch_date:'2026-12-16',delivered:false,collected:false},
  {id:'deleted',dispatch_date:'2026-12-17',delivered:true,collected:false,deleted_at:'2026-12-18'},
  {id:'current',dispatch_date:'2026-12-23',delivered:true,collected:false},
 ];
 const db=client(history),result=await loadDispatchPage(db,null,{collections:true});
 assert.equal(result.data.date,'2026-12-23');assert.equal(result.data.previous,'2026-12-15');assert.equal(result.data.pending_collection_date,'2026-12-08');
 assert.ok(db.reads.filter(read=>read.columns==='*').every(read=>read.dates.every(date=>date==='2026-12-23')));
 assert.equal((await loadDispatchPage(client(history),'2026-12-08',{collections:true})).data.pending_collection_date,'2026-12-01');
 assert.equal((await loadDispatchPage(client(history),'2026-12-01',{collections:true})).data.pending_collection_date,null);
});
test('la alerta desaparece al cobrar los anteriores y no se consulta para otros roles',async()=>{
 const history=[{id:'old',dispatch_date:'2026-12-08',delivered:true,collected:true},{id:'current',dispatch_date:'2026-12-23',delivered:true,collected:false}];
 assert.equal((await loadDispatchPage(client(history),null,{collections:true})).data.pending_collection_date,null);
 const db=client(history),result=await loadDispatchPage(db);
 assert.equal('pending_collection_date' in result.data,false);
 assert.equal(db.reads.filter(read=>read.columns==='dispatch_date').length,3);
});
