import test from "node:test";
import assert from "node:assert/strict";
import { dispatchTotals } from "../src/lib/production/dispatch-totals.mjs";
test("totales de cada producto con kilos decimales exactos",()=>{
 const result=dispatchTotals([{provolone_count:2,provolone_kg:"0.1",portion_count:3,portion_kg:"1.320"},{provolone_count:1,provolone_kg:"0.2",parmesan_count:4,parmesan_kg:"12.125"}]);
 assert.deepEqual(result.provolone,{count:"3",kg:"0,30",pending:false});
 assert.deepEqual(result.parmesan,{count:"4",kg:"12,13",pending:false});
 assert.deepEqual(result.portion,{count:"3",kg:"1,32",pending:false});
});
test("peso ausente no se confunde con un total completo ni genera NaN",()=>{
 const result=dispatchTotals([{provolone_count:2,provolone_kg:null}]);
 assert.deepEqual(result.provolone,{count:"2",kg:"0,00",pending:true});
 assert.deepEqual(result.portion,{count:"0",kg:"0,00",pending:false});
 assert.deepEqual(dispatchTotals([]).parmesan,{count:"0",kg:"0,00",pending:false});
});
