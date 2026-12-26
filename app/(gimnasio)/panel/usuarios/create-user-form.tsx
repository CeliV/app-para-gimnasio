"use client";

import { useActionState } from "react";
import { createUser, type CreateUserState } from "./actions";

const initial: CreateUserState = {};
const field = "min-h-12 w-full rounded-md border bg-card px-4 t-body";

export function CreateUserForm() {
  const [state, action, pending] = useActionState(createUser, initial);

  return (
    <form action={action} className="space-y-4">
      <label className="block space-y-1">
        <span className="t-secondary">Nombre y apellido</span>
        <input name="fullName" maxLength={120} required defaultValue={state.fullName} className={field} />
      </label>
      <label className="block space-y-1">
        <span className="t-secondary">Correo</span>
        <input
          name="email"
          maxLength={254}
          type="email"
          autoComplete="off"
          required
          defaultValue={state.email}
          className={field}
        />
      </label>
      <label className="block space-y-1">
        <span className="t-secondary">Contraseña inicial (mínimo 8 caracteres)</span>
        <input
          name="password"
          type="password"
          autoComplete="new-password"
          minLength={8}
          maxLength={72}
          required
          className={field}
        />
      </label>
      <label className="block space-y-1">
        <span className="t-secondary">Rol</span>
        <select name="role" defaultValue="recepcion" className={field}>
          <option value="recepcion">Recepción</option>
          <option value="profesor">Profesor</option>
          <option value="administrador">Administrador</option>
        </select>
      </label>
      {state.error && (
        <p role="alert" className="t-body text-danger">
          {state.error}
        </p>
      )}
      {state.success && (
        <p role="status" className="t-body text-ok">
          {state.success}
        </p>
      )}
      <button
        type="submit"
        disabled={pending}
        className="t-button min-h-12 w-full rounded-md bg-primary text-primary-foreground disabled:opacity-50"
      >
        {pending ? "Creando…" : "Crear cuenta"}
      </button>
    </form>
  );
}
