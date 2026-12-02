import Link from 'next/link';
import {requireActor} from '@/lib/auth/access';
import AdminShell from '@/components/admin/AdminShell';
import PanelIcon from '@/components/admin/PanelIcon';
import {PageHeading} from '@/components/commercial/CommercePage';

const sections=[
 {href:'/admin/products',title:'Productos',description:'Administrar el catálogo, las presentaciones y los precios.',icon:'stock'},
 {href:'/admin/users',title:'Usuarios',description:'Invitar al equipo y administrar sus permisos.',icon:'users'},
];
export default async function SettingsPage(){
 const {profile}=await requireActor({permission:'users.manage'});
 return <AdminShell profile={profile}><PageHeading eyebrow="Administración" title="Configuración" description="Ajustes del negocio y del equipo. Solo disponibles para administración."/>
  <div className="panel-settings-grid">{sections.map(section=><Link href={section.href} key={section.href} className="panel-settings-card"><span className="panel-icon-box"><PanelIcon name={section.icon}/></span><span><strong>{section.title}</strong><small>{section.description}</small></span><PanelIcon name="arrow"/></Link>)}</div>
 </AdminShell>;
}
