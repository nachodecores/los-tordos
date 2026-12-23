import {formatKg} from "../commercial/format.mjs";
// Suma los registros guardados. Los kilos se calculan en milesimas exactas.
export function dispatchTotals(rows) {
  return Object.fromEntries(["provolone", "parmesan", "portion"].map(product => {
    let count = 0n, grams = 0n, pending = false;
    for (const row of rows) {
      if(row.preparation)continue;
      const quantity = BigInt(row[`${product}_count`] ?? 0);
      count += quantity;
      const weight = row[`${product}_kg`];
      if (weight === null || weight === undefined) {
        if (quantity > 0n) pending = true;
      } else {
        const [whole, fraction = ""] = String(weight).split(".");
        grams += BigInt(whole) * 1000n + BigInt(fraction.padEnd(3, "0"));
      }
    }
    const formatter = new Intl.NumberFormat("es-UY");
    const fraction = String(grams % 1000n).padStart(3, "0");
    return [product, { count: formatter.format(count), kg: formatKg(`${grams / 1000n}.${fraction}`), pending }];
  }));
}
