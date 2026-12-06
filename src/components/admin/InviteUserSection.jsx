export default function InviteUserSection({children,open,id}){
 return <section id={id} hidden={!open} className="panel-invite-section"><div className="access-box panel-invite-form"><h2>Invitar a una persona</h2>{children}</div></section>;
}