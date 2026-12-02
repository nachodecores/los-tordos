import { text, money } from "../commercial/validation.mjs";

export function dairyCustomerData(form) {
  return {
    name: text(form.get("name"), "el nombre", 160),
    active: form.get("active") === "on",
    provolone_price_per_kg: money(form.get("provolone_price_per_kg")),
    parmesan_price_per_kg: money(form.get("parmesan_price_per_kg")),
    portion_price_per_package: money(form.get("portion_price_per_package")),
  };
}
