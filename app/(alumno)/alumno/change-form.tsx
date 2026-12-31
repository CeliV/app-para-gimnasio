"use client";

import { useActionState } from "react";
import { requestChange, type RequestState } from "./actions";

export function ChangeForm() {
  const [state, action, pending] = useActionState<RequestState, FormData>(requestChange, {});
  return (
    <form action={action} className="space-y-3">
      <label className="block space-y-1">
        <span className="t-secondary">¿Querés cambiar de rutina? Contanos por qué.</span>
        <textarea name="message" required rows={3} maxLength={500} className="t-body w-full rounded-md border bg-card p-3" />
      </label>
      {state.error && <p role="alert" className="t-body text-danger">{state.error}</p>}
      <button disabled={pending} className="t-button min-h-12 w-full rounded-md border disabled:opacity-50">
        {pending ? "Enviando…" : "Pedir cambio"}
      </button>
    </form>
  );
}
