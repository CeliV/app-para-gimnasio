"use client";

import { useActionState } from "react";
import { STATUS_LABELS, STATUSES, type StudentValues } from "@/lib/students/schema";
import { saveStudent, type StudentState } from "./actions";

const field = "min-h-12 w-full rounded-md border bg-card px-4 t-body";

const INPUTS = [
  { name: "first_name", label: "Nombre", type: "text", required: true, max: 80 },
  { name: "last_name", label: "Apellido", type: "text", required: true, max: 80 },
  { name: "document_number", label: "DNI", type: "text", required: false, max: 10 },
  { name: "birth_date", label: "Fecha de nacimiento", type: "date", required: false },
  { name: "phone", label: "Celular (con código de área, sin 0 ni 15)", type: "tel", required: false, max: 25 },
  { name: "email", label: "Correo", type: "email", required: false, max: 254 },
] as const;

export function StudentForm({ id, initial }: { id: string | null; initial: StudentValues }) {
  const [state, action, pending] = useActionState<StudentState, FormData>(
    saveStudent.bind(null, id),
    {},
  );
  const values = state.values ?? initial;

  return (
    <form action={action} className="space-y-4">
      {INPUTS.map((input) => (
        <label key={input.name} className="block space-y-1">
          <span className="t-secondary">{input.label}</span>
          <input
            name={input.name}
            type={input.type}
            required={input.required}
            inputMode={input.name === "document_number" ? "numeric" : undefined}
            maxLength={"max" in input ? input.max : undefined}
            autoComplete="off"
            defaultValue={values[input.name] ?? ""}
            className={field}
          />
        </label>
      ))}
      <label className="block space-y-1">
        <span className="t-secondary">Estado</span>
        <select
          key={values.status ?? "interesado"}
          name="status"
          defaultValue={values.status ?? "interesado"}
          className={field}
        >
          {STATUSES.map((status) => (
            <option key={status} value={status}>
              {STATUS_LABELS[status]}
            </option>
          ))}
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
        {pending ? "Guardando…" : id ? "Guardar cambios" : "Dar de alta"}
      </button>
    </form>
  );
}
