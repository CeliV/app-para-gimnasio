"use client";

import { useActionState } from "react";
import { createStudentAccount, type AccountState } from "./account-actions";

const field = "min-h-12 w-full rounded-md border bg-card px-4 t-body";

export function AccountForm({ studentId, email }: { studentId: string; email: string }) {
  const [state, action, pending] = useActionState<AccountState, FormData>(
    createStudentAccount.bind(null, studentId),
    {},
  );

  return (
    <form action={action} className="space-y-4">
      <label className="block space-y-1">
        <span className="t-secondary">Correo para ingresar</span>
        <input name="email" type="email" required maxLength={254} autoComplete="off" defaultValue={state.email ?? email} className={field} />
      </label>
      <label className="block space-y-1">
        <span className="t-secondary">Contraseña inicial (mínimo 8 caracteres)</span>
        <input name="password" type="password" required minLength={8} maxLength={72} autoComplete="new-password" className={field} />
      </label>
      {state.error && (
        <p role="alert" className="t-body text-danger">
          {state.error}
        </p>
      )}
      <button type="submit" disabled={pending} className="t-button min-h-12 w-full rounded-md border disabled:opacity-50">
        {pending ? "Creando…" : "Crear cuenta de alumno"}
      </button>
    </form>
  );
}
