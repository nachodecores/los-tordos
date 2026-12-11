export function passwordUpdateError(error){
 switch(error?.code){
  case 'same_password':
   return 'Esa contraseña ya es la de esta cuenta. Elegí una diferente para completar la nueva invitación.';
  case 'weak_password':
   return 'La contraseña no cumple los requisitos de seguridad. Usá otra de al menos 12 caracteres y evitá contraseñas comunes.';
  case 'session_not_found':
  case 'session_expired':
  case 'refresh_token_not_found':
  case 'refresh_token_already_used':
   return 'La sesión del enlace ya no es válida. Cerrá sesión y solicitá un nuevo enlace de acceso.';
  case 'reauthentication_needed':
   return 'Necesitás verificar nuevamente tu acceso. Cerrá sesión y solicitá un nuevo enlace de recuperación.';
  default:
   return 'No pudimos cambiar la contraseña. Intentá nuevamente; si persiste, solicitá un nuevo enlace de recuperación.';
 }
}
