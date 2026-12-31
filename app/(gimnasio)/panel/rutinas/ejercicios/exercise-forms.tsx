"use client";

import { useActionState } from "react";
import { addExercise, deleteExercise, type ActionState } from "../actions";

export function AddExerciseForm() {
  const [state, action, pending] = useActionState<ActionState, FormData>(addExercise, {});
  return (
    <form action={action} className="space-y-2">
      <div className="flex gap-2">
        <input name="name" required maxLength={80} aria-label="Nombre del ejercicio" placeholder="Nombre del ejercicio" autoComplete="off" className="t-body min-h-12 w-full rounded-md border bg-card px-4" />
        <button disabled={pending} className="t-button min-h-12 rounded-md bg-primary px-4 text-primary-foreground disabled:opacity-50">
          Agregar
        </button>
      </div>
      {state.error && <p role="alert" className="t-body text-danger">{state.error}</p>}
      {state.success && <p role="status" className="t-body text-ok">{state.success}</p>}
    </form>
  );
}

export function DeleteExerciseButton({ id }: { id: string }) {
  const [state, action, pending] = useActionState<ActionState>(deleteExercise.bind(null, id), {});
  return (
    <form action={action} className="flex items-center gap-2">
      {state.error && <span role="alert" className="t-secondary text-danger">{state.error}</span>}
      <button disabled={pending} className="t-button min-h-12 rounded-md border px-4 disabled:opacity-50">
        Borrar
      </button>
    </form>
  );
}
