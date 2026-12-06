import Link from 'next/link';
import Image from 'next/image';
import LinkLoading from './LinkLoading';
export default function DispatchShortcut(){
 return <Link href="/admin/dispatches" className="dashboard-dispatch-banner" aria-label="Pedidos / Despachos">
  <Image src="/images/despachos.jpeg" alt="" fill sizes="(max-width: 800px) 100vw, calc(100vw - 238px)" className="dashboard-dispatch-photo"/>
  <span className="dashboard-dispatch-title"><span>PEDIDOS</span><span>/DESPACHOS</span></span>
  <LinkLoading/>
 </Link>;
}
