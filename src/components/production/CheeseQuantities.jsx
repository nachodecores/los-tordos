import IndicatorValue from '@/components/admin/IndicatorValue';
import CheeseImage from './CheeseImage';
export default function CheeseQuantities({values,fallback='Sin datos',provisional=false,notes={}}){
 return <>{[['provolone','Provolone'],['parmesan','Parmesano']].map(([key,label])=><article className="dairy-stock-product" key={key} aria-label={label}>
  <CheeseImage product={key}/>
  <div className="dairy-stock-quantity"><h2 className="dairy-stock-product-name">{label}</h2><strong><IndicatorValue value={values[key]} fallback={fallback}/></strong>{notes[key]&&<small className="dairy-stock-brine">{notes[key]}</small>}{provisional&&<span className="dairy-stock-provisional">Saldo provisional</span>}</div>
 </article>)}</>;
}
