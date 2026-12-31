"use client";

import { useRef, useState, useTransition } from "react";
import { enqueue, flush, remove } from "@/lib/offline/queue";
import { workoutSchema, type WorkoutInput } from "@/lib/workouts";
import type { WorkoutState } from "./workout-actions";

export type WorkoutRow = {
  key: string;
  exercise_id: string;
  sets: string;
  reps: string;
  weight: string;
};

const field = "t-body min-h-12 w-full rounded-md border bg-card px-3 font-mono tabular-nums";
const toNumber = (value: string) => (value.trim() ? Number(value.replace(",", ".")) : NaN);

// crypto.randomUUID no existe si se abre por IP sin HTTPS (celular en la red local).
function newId(): string {
  return "10000000-1000-4000-8000-100000000000".replace(/[018]/g, (c) =>
    (Number(c) ^ (crypto.getRandomValues(new Uint8Array(1))[0] & (15 >> (Number(c) / 4)))).toString(16),
  );
}

export function WorkoutForm({
  studentId,
  routineId,
  day,
  initialRows,
  exercises,
}: {
  studentId: string;
  routineId: string;
  day: number;
  initialRows: WorkoutRow[];
  exercises: { id: string; name: string }[];
}) {
  const [rows, setRows] = useState(initialRows);
  const [state, setState] = useState<WorkoutState>({});
  const [pending, startTransition] = useTransition();
  // El mismo id se reutiliza si hay que reintentar, para no duplicar.
  const workoutId = useRef<string | null>(null);
  const performedAt = useRef("");

  const change = (key: string, patch: Partial<WorkoutRow>) => {
    workoutId.current = null;
    setState({});
    setRows((list) => list.map((row) => (row.key === key ? { ...row, ...patch } : row)));
  };

  const submit = () =>
    startTransition(async () => {
      if (!workoutId.current) {
        workoutId.current = newId();
        performedAt.current = new Date().toISOString();
      }
      const payload: WorkoutInput = {
        workoutId: workoutId.current,
        routineId,
        day,
        performedAt: performedAt.current,
        exercises: rows.map((row) => ({
          exercise_id: row.exercise_id,
          sets: toNumber(row.sets),
          reps: toNumber(row.reps),
          weight_kg: row.weight.trim() ? toNumber(row.weight) : null,
        })),
      };
      const valid = workoutSchema.safeParse(payload);
      if (!valid.success) return setState({ error: valid.error.issues[0].message });

      try {
        // Primero se guarda en el celular, así no se pierde si se corta la conexión.
        await enqueue(studentId, payload);
      } catch {
        return setState({ error: "No se pudo guardar en este celular." });
      }
      const result = await flush(studentId, payload.workoutId);
      if (result === "sent") return setState({ success: "Entrenamiento guardado." });
      if (result === "pending") {
        return setState({ success: "Guardado en el celular. Se envía al volver la conexión." });
      }
      await remove(payload.workoutId);
      setState({ error: result.error });
    });

  const inputs = [
    { name: "sets", label: "Series" },
    { name: "reps", label: "Reps" },
    { name: "weight", label: "Peso (kg)" },
  ] as const;

  return (
    <div className="space-y-3">
      <p className="t-secondary">Peso vacío: no lo hiciste hoy. Peso 0: solo tu cuerpo.</p>
      {rows.map((row) => (
        <fieldset key={row.key} className="space-y-2 rounded-md border bg-card p-3">
          <select
            aria-label="Ejercicio"
            value={row.exercise_id}
            onChange={(e) => change(row.key, { exercise_id: e.target.value })}
            className="t-h3 min-h-12 w-full rounded-md border bg-card px-3"
          >
            <option value="">Elegí un ejercicio</option>
            {exercises.map((exercise) => (
              <option key={exercise.id} value={exercise.id}>
                {exercise.name}
              </option>
            ))}
          </select>
          <div className="grid grid-cols-3 gap-2">
            {inputs.map((input) => (
              <label key={input.name} className="space-y-1">
                <span className="t-secondary">{input.label}</span>
                <input
                  inputMode="decimal"
                  maxLength={6}
                  value={row[input.name]}
                  onChange={(e) => change(row.key, { [input.name]: e.target.value })}
                  className={field}
                />
              </label>
            ))}
          </div>
          <button
            type="button"
            onClick={() => {
              if (!window.confirm("¿Quitar este ejercicio de tu rutina?")) return;
              workoutId.current = null;
              setRows((list) => list.filter((r) => r.key !== row.key));
            }}
            className="t-button min-h-12 px-2"
          >
            Quitar
          </button>
        </fieldset>
      ))}
      <button
        type="button"
        onClick={() => {
          workoutId.current = null;
          setRows((list) => [...list, { key: newId(), exercise_id: "", sets: "3", reps: "10", weight: "" }]);
        }}
        className="t-button min-h-12 w-full rounded-md border"
      >
        Agregar ejercicio
      </button>
      {state.error && <p role="alert" className="t-body text-danger">{state.error}</p>}
      {state.success && <p role="status" className="t-body text-ok">{state.success}</p>}
      <button
        type="button"
        onClick={submit}
        disabled={pending || !!state.success}
        className="t-button min-h-12 w-full rounded-md bg-primary text-primary-foreground disabled:opacity-50"
      >
        {pending ? "Guardando…" : "Guardar entrenamiento"}
      </button>
    </div>
  );
}
