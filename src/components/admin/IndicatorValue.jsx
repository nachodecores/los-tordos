export default function IndicatorValue({value,unit,prefix=false,fallback='Sin datos',partial=false}){
 if(value===null)return <span className="indicator-empty">{fallback}{partial?' *':''}</span>;
 return <span className="indicator-value">
  {prefix&&unit&&<><span className="indicator-unit">{unit}</span>{' '}</>}
  <span className="indicator-number">{value}</span>
  {!prefix&&unit&&<>{' '}<span className="indicator-unit">{unit}</span></>}
  {partial&&<span className="indicator-unit"> *</span>}
 </span>;
}
