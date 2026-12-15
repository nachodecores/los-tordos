import Image from 'next/image';
import {publicSite} from '@/lib/public-site/config.mjs';

export default function ProductPanel(){
 const product=publicSite.product;
 const presentations=product.presentations.filter(item=>item.visible!==false);
 return <section id="el-provo-lt" className="public-panel public-product public-product-range" aria-labelledby="product-title" data-public-vertical-scroll>
  <header className="public-range-heading"><h2 id="product-title">El Provo <span>LT.</span></h2><p>Elegí cómo llevarlo.</p></header>
  <div className="public-range-products" style={{'--product-columns':presentations.length}}>
   {presentations.map(item=><article key={item.id} className={`public-range-product public-range-${item.id}`} aria-labelledby={`product-${item.id}`}>
    <div className="public-range-image"><Image src={item.image} alt={item.alt} fill sizes={presentations.length===2?'(min-width:900px) 44vw, 88vw':'(min-width:900px) 30vw, 88vw'} className="public-range-photo"/></div>
    <div className="public-range-description"><h3 id={`product-${item.id}`}>{item.name}</h3><p className="public-range-weight">{item.weight}</p><p>{item.description}</p></div>
   </article>)}
  </div>
  {product.conservation&&<footer className="public-range-footer"><p>{product.conservation}</p></footer>}
 </section>;
}
