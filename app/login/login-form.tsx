"use client";

import { useActionState } from "react";
import { signIn, type LoginState } from "./actions";

const initial: LoginState = {};
const field = "min-h-12 w-full rounded-md border bg-card px-4 t-body";

export function LoginForm() {
  const [state, action, pending] = useActionState(signIn, initial);

  return (
    <form action={action} className="space-y-4">
      <label className="block space-y-1">
        <span className="t-secondary">Correo</span>
        <input
          name="email"
          maxLength={254}
          type="email"
          autoComplete="email"
          required
          defaultValue={state.email}
          className={field}
        />
      </label>
      <label className="block space-y-1">
        <span className="t-secondary">Contraseña</span>
        <input
          name="password"
          maxLength={72}
          type="password"
          autoComplete="current-password"
          required
          className={field}
        />
      </label>
      {state.error && (
        <p role="alert" className="t-body text-danger">
          {state.error}
        </p>
      )}
      <button
        type="submit"
        disabled={pending}
        className="t-button min-h-12 w-full rounded-md bg-primary text-primary-foreground disabled:opacity-50"
      >
        {pending ? "Ingresando…" : "Ingresar"}
      </button>
    </form>
  );
}
