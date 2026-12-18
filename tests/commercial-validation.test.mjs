import test from "node:test";
import assert from "node:assert/strict";
import { money, phone, productData } from "../src/lib/commercial/validation.mjs";
import { formatMoney } from "../src/lib/commercial/format.mjs";
test("los precios aceptan coma decimal sin redondear ni confundir separadores de miles", () => {
  assert.equal(money("390,50"), "390.50");
  assert.equal(money("0.1"), "0.10");
  assert.equal(money(""), null);
  for (const value of ["-1","0","10.001","1.000,00","1e3","Infinity"]) assert.throws(() => money(value));
});
test("los importes grandes se presentan sin decimales con redondeo exacto", () => {
  assert.equal(formatMoney("1234567890123456.78"), "UYU 1.234.567.890.123.457");
  assert.equal(formatMoney(null), "Sin definir");
});
test("celulares uruguayos locales se guardan en formato internacional", () => {
  assert.equal(phone("+598 (99) 123-456"), "+59899123456");
  assert.equal(phone("099123456"), "+59899123456");
  assert.equal(phone(" 099 123-456 "), "+59899123456");
  assert.equal(phone("091234567"), "+59891234567");
  assert.equal(phone("+5491112345678"), "+5491112345678");
  for(const value of ['09912345','0991234567','99123456','029123456','09912345x',''])assert.throws(()=>phone(value));
});
test("producto requiere peso y precio y no tiene estado de habilitacion", () => {
  const form = new FormData();
  form.set("sku", " p-1 "); form.set("name", "Provolone");
  assert.throws(() => productData(form));
  form.set("reference_weight_kg", "0,450"); form.set("price_per_kg", "1000");
  assert.equal(productData(form).nominal_weight_grams, 450);
  assert.equal(Object.hasOwn(productData(form), "active"), false);
  assert.equal(Object.hasOwn(productData(form), "currency"), false);
});
