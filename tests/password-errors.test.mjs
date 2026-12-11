import test from 'node:test';
import assert from 'node:assert/strict';
import {passwordUpdateError} from '../src/lib/auth/password-errors.mjs';

test('cambio de contraseña distingue reutilizacion, seguridad y sesion sin exponer errores internos',()=>{
 assert.match(passwordUpdateError({code:'same_password'}),/ya es la de esta cuenta/);
 assert.match(passwordUpdateError({code:'weak_password'}),/requisitos de seguridad/);
 assert.match(passwordUpdateError({code:'session_not_found'}),/sesión del enlace/);
 assert.match(passwordUpdateError({code:'reauthentication_needed'}),/verificar nuevamente/);
 const internal={code:'unexpected',message:'detalle privado del proveedor'};
 assert.doesNotMatch(passwordUpdateError(internal),/detalle privado/);
 assert.equal(passwordUpdateError(null),passwordUpdateError(internal));
});
