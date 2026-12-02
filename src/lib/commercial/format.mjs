// Redondeo decimal exacto para presentar valores; no modifica su precision almacenada.
export function formatDecimal(value,places=2,grouped=true) {
  const raw=String(value??'').replace(',','.');
  if(!/^\d+(\.\d+)?$/.test(raw))return '';
  const [whole,fraction='']=raw.split('.');
  const factor=10n**BigInt(places);
  let rounded=BigInt(whole)*factor+BigInt(fraction.slice(0,places).padEnd(places,'0'));
  if(Number(fraction[places]??0)>=5)rounded++;
  const integer=grouped?new Intl.NumberFormat('es-UY').format(rounded/factor):String(rounded/factor);
  return integer+(places?','+String(rounded%factor).padStart(places,'0'):'');
}
export function formatKg(value) { return value===null||value===undefined?'Sin peso':formatDecimal(value,2); }
export function formatMoney(value) {
  if (value === null || value === undefined) return "Sin definir";
  const raw = String(value);
  if (!/^[0-9]+(\.[0-9]{1,2})?$/.test(raw)) return "Importe no disponible";
  return `UYU ${formatDecimal(raw,0)}`;
}
export function formatDate(value) {
  const date = new Date(value);
  if (!value || !Number.isFinite(date.getTime())) return "—";
  return `${formatDateOnly(value)} ${new Intl.DateTimeFormat("es-UY", { hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZone: "America/Montevideo" }).format(date)}`;
}
export function formatDateOnly(value) {
  if (typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value)) {
    const date = new Date(value);
    if (!Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== value) return "—";
    return `${value.slice(8, 10)}/${value.slice(5, 7)}/${value.slice(2, 4)}`;
  }
  const date = new Date(value);
  if (!value || !Number.isFinite(date.getTime())) return "—";
  const parts = Object.fromEntries(new Intl.DateTimeFormat("es-UY", { day: "2-digit", month: "2-digit", year: "2-digit", timeZone: "America/Montevideo" }).formatToParts(date).map(part => [part.type, part.value]));
  return `${parts.day}/${parts.month}/${parts.year}`;
}
export function parseShortDate(value) {
  const match = /^(\d{2})\/(\d{2})\/(\d{2})$/.exec(value);
  if (!match) return null;
  const iso = `20${match[3]}-${match[2]}-${match[1]}`;
  const date = new Date(iso);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === iso ? iso : null;
}
