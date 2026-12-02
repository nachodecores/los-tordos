import test from "node:test";
import assert from "node:assert/strict";
import {formatDate,formatDateOnly,parseShortDate} from "../src/lib/commercial/format.mjs";
test("fechas cortas con ceros y sin cambiar de dia por zona horaria",()=>{
 assert.equal(formatDateOnly("2026-01-05"),"05/01/26");
 assert.equal(formatDateOnly("2026-11-27T01:30:00Z"),"26/11/26");
 assert.equal(formatDate("2026-11-27T01:30:00Z"),"26/11/26 22:30");
 assert.equal(formatDateOnly("2026-02-30"),"—");
 assert.equal(formatDate(null),"—");
});
test("carga dd/mm/aa valida calendario y devuelve ISO",()=>{
 assert.equal(parseShortDate("27/11/26"),"2026-11-27");
 assert.equal(parseShortDate("29/02/24"),"2024-02-29");
 for(const value of ["29/02/26","31/04/26","01/13/26","1/1/26","27/11/2026",""])assert.equal(parseShortDate(value),null);
});
