// Dinero en centésimos y peso en gramos; redondea solo el cociente mostrado.
export function amountPerKg(amount,kg){
 if(amount==null||kg==null)return null;
 const raw=String(amount),weight=String(kg);
 if(!/^-?\d+(\.\d{1,2})?$/.test(raw)||!/^\d+(\.\d{1,3})?$/.test(weight))return null;
 const negative=raw.startsWith('-'),[whole,fraction='']=raw.replace('-','').split('.'),[kilos,grams='']=weight.split('.');
 const divisor=BigInt(kilos)*1000n+BigInt(grams.padEnd(3,'0'));
 if(divisor===0n)return null;
 const cents=BigInt(whole)*100n+BigInt(fraction.padEnd(2,'0'));
 const result=(cents*1000n+divisor/2n)/divisor;
 return `${negative&&result>0n?'-':''}${result/100n}.${String(result%100n).padStart(2,'0')}`;
}
