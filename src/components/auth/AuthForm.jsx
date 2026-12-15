"use client";
import { useActionState, useEffect } from "react";
export default function AuthForm({ action, children, submitLabel, pendingLabel = "Procesando...", disabled = false,onPending }) {
  const [state, formAction, pending] = useActionState(action, {});
  useEffect(()=>{onPending?.(pending);},[pending,onPending]);
  return <form action={formAction} className="access-form">
    {children}
    {state.error && <p role="alert" className="access-error">{state.error}</p>}
    {state.success && <p role="status" className="access-success">{state.success}</p>}
    <button type="submit" disabled={pending || disabled}>{pending ? pendingLabel : submitLabel}</button>
  </form>;
}
