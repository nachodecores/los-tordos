import PanelIcon from './PanelIcon';

export default function UserAvatar({name}){
 const fullName=name?.trim()||'Responsable no registrado';
 const parts=name?.trim().split(/\s+/).filter(Boolean)??[];
 const initials=parts.length>1?parts[0][0]+parts.at(-1)[0]:parts[0]?.slice(0,2);
 return <span className={`user-avatar${initials?'':' user-avatar-unknown'}`} role="img" aria-label={fullName} title={fullName}>
  {initials?<span aria-hidden="true">{initials.toLocaleUpperCase('es-UY')}</span>:<PanelIcon name="account"/>}
 </span>;
}
