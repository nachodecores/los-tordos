import Link from 'next/link';
import Image from 'next/image';
import LinkLoading from './LinkLoading';
export default function ProductionShortcut(){
 return <Link href="/admin/production" className="dashboard-dispatch-banner dashboard-production-banner" aria-label="Elaboraciones">
  <Image src="/images/tachofoto.png" alt="" fill sizes="(max-width: 800px) 100vw, calc(100vw - 238px)" className="dashboard-dispatch-photo dashboard-production-photo"/>
  <span className="dashboard-dispatch-title dashboard-production-title" aria-hidden="true"><span>ELABORA</span><span>CIONES</span></span>
  <LinkLoading/>
 </Link>;
}