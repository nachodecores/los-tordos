export function standardProduction(elaborationDate=''){
 return {elaboration_date:elaborationDate,milk_liters:'1000',provolone_count:'22',parmesan_count:'2',comment:''};
}
export function nextProductionDate(latest,now=new Date()){
 if(latest){
  const date=new Date(`${latest}T12:00:00Z`);date.setUTCDate(date.getUTCDate()+1);
  const iso=date.toISOString().slice(0,10);
  return /^\d{4}-\d{2}-\d{2}$/.test(iso)?iso:'';
 }
 const parts=Object.fromEntries(new Intl.DateTimeFormat('en-CA',{timeZone:'America/Montevideo',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(now).map(part=>[part.type,part.value]));
 return `${parts.year}-${parts.month}-${parts.day}`;
}
