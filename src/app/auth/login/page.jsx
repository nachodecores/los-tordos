import Link from 'next/link';
import LoginFields from '@/components/auth/LoginFields';
import {isAuthConfigured} from '@/lib/supabase/config';
import './login.css';
export default function LoginPage(){
 return <section className="login-standalone" aria-label="Ingreso a Los Tordos">
  {isAuthConfigured()?<LoginFields/>:<p role="status">El acceso del equipo todavía no está habilitado.</p>}
  <Link className="login-recovery" href="/">Volver al sitio</Link>
 </section>;
}