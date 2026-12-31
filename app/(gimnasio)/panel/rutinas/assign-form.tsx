"use client";

import { useActionState, useState } from "react";
import { assignRoutine, type ActionState } from "./actions";

export function AssignForm({
  routineId,
  students,
}: {
  routineId: string;
  students: { id: string; name: string }[];
}) {
  const [state, action, pending] = useActionState<ActionState, FormData>(
    assignRoutine.bind(null, routineId),
    {},
  );
  const [search, setSearch] = useState("");
  const term = search.trim().toLowerCase();

  return (
    <form action={action} className="space-y-3">
      <input
        type="search"
        aria-label="Filtrar alumnos"
        placeholder="Filtrar alumnos"
        maxLength={80}
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        className="t-body min-h-12 w-full rounded-md border bg-card px-4"
      />
      <ul className="max-h-72 divide-y overflow-y-auto">
        {students.map((student) => (
          <li key={student.id} hidden={!student.name.toLowerCase().includes(term)}>
            <label className="flex min-h-12 items-center gap-3">
              <input type="checkbox" name="student" value={student.id} className="size-6" />
              <span className="t-body">{student.name}</span>
            </label>
          </li>
        ))}
      </ul>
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
      <button type="submit" disabled={pending} className="t-button min-h-12 w-full rounded-md border disabled:opacity-50">
        {pending ? "Asignando…" : "Asignar desde hoy"}
      </button>
    </form>
  );
}
