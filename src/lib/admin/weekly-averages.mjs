export function recentWeeklyAverages(rows){
 if(!rows?.length)return {weeks:0,provolone:null,parmesan:null};
 const recent=[...rows].sort((a,b)=>a.week_start.localeCompare(b.week_start)).slice(-3);
 const divisor=BigInt(recent.length);
 function average(key){
  const sum=recent.reduce((total,row)=>total+BigInt(row[key]),0n);
  const tenths=(sum*10n+divisor/2n)/divisor;
  return `${tenths/10n}.${tenths%10n}`;
 }
 return {weeks:recent.length,provolone:average('provolone_count'),parmesan:average('parmesan_count')};
}