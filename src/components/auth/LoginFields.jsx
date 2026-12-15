import Link from 'next/link';
import AuthForm from './AuthForm';
import {login} from '@/app/auth/actions';

export default function LoginFields(){
 return <><AuthForm action={login} submitLabel="Ingresar" pendingLabel="Ingresando…">
  <label>Correo<input name="email" type="email" autoComplete="username" autoCapitalize="none" spellCheck={false} required maxLength={254}/></label>
  <label>Contraseña<input name="password" type="password" autoComplete="current-password" required maxLength={256}/></label>
 </AuthForm><Link className="login-recovery" href="/auth/recover">Olvidé mi contraseña</Link></>;
}
