export default function LoadingSpinner({label='Cargando',className=''}){
 return <span className={`panel-loading-spinner ${className}`} role="status"><span className="panel-spinner-ring" aria-hidden="true"/><span className="commerce-visually-hidden">{label}</span></span>;
}