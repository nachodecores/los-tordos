'use client';
import {useFormStatus} from 'react-dom';
import {switchPanelView} from '@/app/admin/view-actions';
import PanelIcon from './PanelIcon';
import {ROLES} from '@/lib/auth/permissions.mjs';

function SwitchButton({view}) {
 const {pending}=useFormStatus();
 return <button type="submit" disabled={pending}><PanelIcon name="refresh"/>{pending?'Cambiando vista…':`Vista ${ROLES[view]}`}</button>;
}
export default function PanelViewSwitch({activeView,views=[]}) {
 return <div className="panel-view-switch">
  <p>Vista actual: {ROLES[activeView]}</p>
  {views.filter(view=>view!==activeView).map(view=><form key={view} action={switchPanelView.bind(null,view)}><SwitchButton view={view}/></form>)}
 </div>;
}
