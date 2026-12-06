import {historyCursor} from '../production/dispatch-history.mjs';
export function incomePeriod(params={},now=new Date()){
 const requested=params.month??params.income_month??params.ranking_month;
 const month=typeof requested==='string'&&historyCursor(`${requested}-01`)?requested:dashboardPeriod({period:'previous'},now).start.slice(0,7);
 return rankingPeriod({ranking_month:month},now);
}
export function salesPeriodStatus(month,now=new Date()){
 return month<rankingPeriod({},now).month?'Completo':'Parcial';
}
export function salesMonthLabel(month,now=new Date()){
 const current=month===rankingPeriod({},now).month;
 const name=new Intl.DateTimeFormat('es-UY',{month:current?'long':'short',timeZone:'UTC'}).format(new Date(`${month}-01T12:00:00Z`)).replace(/\.$/,'');
 return name.charAt(0).toLocaleUpperCase('es-UY')+name.slice(1)+(current?'':` ${month.slice(0,4)}`);
}
export function shiftMonth(month,delta){
 const [year,index]=month.split('-').map(Number);
 const absolute=year*12+index-1+delta,nextYear=Math.floor(absolute/12);
 if(nextYear<1||nextYear>9999)return null;
 return `${String(nextYear).padStart(4,'0')}-${String(absolute%12+1).padStart(2,'0')}`;
}
export function rankingPeriod(params={},now=new Date()){
 const fallback=dashboardPeriod({period:'month'},now).start.slice(0,7);
 const requested=typeof params.ranking_month==='string'?params.ranking_month:'';
 const month=/^\d{4}-\d{2}$/.test(requested)&&historyCursor(`${requested}-01`)?requested:fallback;
 const [year,index]=month.split('-').map(Number);
 return {month,start:`${month}-01`,end:`${month}-${new Date(Date.UTC(year,index,0)).getUTCDate()}`};
}
export function dashboardPeriod(params={},now=new Date()){
 const parts=Object.fromEntries(new Intl.DateTimeFormat('en-CA',{timeZone:'America/Montevideo',year:'numeric',month:'2-digit'}).formatToParts(now).map(part=>[part.type,part.value]));
 let year=Number(parts.year),month=Number(parts.month);
 const kind=['history','last12','month','previous','custom'].includes(params.period)?params.period:'history';
 if(kind==='custom'){
  const start=historyCursor(params.from),end=historyCursor(params.to);
  const span=start&&end?(Number(end.slice(0,4))-Number(start.slice(0,4)))*12+Number(end.slice(5,7))-Number(start.slice(5,7)):0;
  return {kind,start:start??'',end:end??'',error:!start||!end||start>end?'Elegí un período válido: la fecha inicial debe ser anterior o igual a la final.':span>119?'Elegí hasta 10 años para la gráfica mensual.':null};
 }
 if(kind==='previous'){month--;if(month===0){month=12;year--;}}
 const prefix=`${year}-${String(month).padStart(2,'0')}`;
 const days=new Date(Date.UTC(year,month,0)).getUTCDate();
 const start=kind==='history'?'2026-11-01':kind==='last12'?new Date(Date.UTC(year,month-12,1)).toISOString().slice(0,10):`${prefix}-01`;
 return {kind,start,end:`${prefix}-${days}`,error:null};
}
export function sumDecimal(values,places){
 const factor=10n**BigInt(places);
 const total=values.reduce((sum,value)=>{const [whole,fraction='']=String(value).split('.');return sum+BigInt(whole)*factor+BigInt(fraction.padEnd(places,'0'));},0n);
 return `${total/factor}.${String(total%factor).padStart(places,'0')}`;
}
export function formatQuantity(value){
 const [whole,fraction='']=String(value).split('.');
 const decimals=fraction.replace(/0+$/,'');
 return new Intl.NumberFormat('es-UY').format(BigInt(whole))+(decimals?`,${decimals}`:'');
}
