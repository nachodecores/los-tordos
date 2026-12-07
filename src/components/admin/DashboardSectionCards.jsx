import SectionCards from './SectionCards';

export default function DashboardSectionCards({items}){
 const retail=items.filter(item=>item.group==='retail'&&item.href!=='/admin/products').map(item=>item.href==='/admin/stock'?{...item,label:'Vendedores e Inventarios'}:item);
 const other=items.filter(item=>item.group!=='retail');
 return <>
  {other.length>0&&<SectionCards items={other}/>}
  {retail.length>0&&<section className="dashboard-retail-section" aria-label="Ventas a particulares">
   <h2>Ventas a particulares</h2>
   <SectionCards items={retail} label="Ventas a particulares"/>
  </section>}
 </>;
}