"use client";

import { useState, useTransition } from "react";
import { saveRoutine, type ActionState } from "./actions";

export type Row = {
  key: string;
  exercise_id: string;
  day_number: string;
  sets: string;
  reps: string;
  target_weight_kg: string;
};

const field = "t-body min-h-12 w-full rounded-md border bg-card px-3";
const button = "t-button min-h-12 rounded-md border px-4 disabled:opacity-40";

const toNumber = (value: string) => (value.trim() ? Number(value.replace(",", ".")) : NaN);

export function RoutineEditor({
  id,
  initialName,
  initialDescription,
  initialRows,
  exercises,
}: {
  id: string | null;
  initialName: string;
  initialDescription: string;
  initialRows: Row[];
  exercises: { id: string; name: string }[];
}) {
  const [name, setName] = useState(initialName);
  const [description, setDescription] = useState(initialDescription);
  const [rows, setRows] = useState(initialRows);
  const [state, setState] = useState<ActionState>({});
  const [pending, startTransition] = useTransition();

  const change = (key: string, patch: Partial<Row>) =>
    setRows((list) => list.map((row) => (row.key === key ? { ...row, ...patch } : row)));

  const add = () =>
    setRows((list) => [
      ...list,
      {
        key: crypto.randomUUID(),
        exercise_id: "",
        day_number: list.at(-1)?.day_number ?? "1",
        sets: "3",
        reps: "10",
        target_weight_kg: "",
      },
    ]);

  const moveUp = (index: number) =>
    setRows((list) => {
      const copy = [...list];
      [copy[index - 1], copy[index]] = [copy[index], copy[index - 1]];
      return copy;
    });

  const submit = () =>
    startTransition(async () => {
      setState({});
      const result = await saveRoutine({
        id,
        name,
        description,
        exercises: rows.map((row) => ({
          exercise_id: row.exercise_id,
          day_number: toNumber(row.day_number),
          sets: toNumber(row.sets),
          reps: toNumber(row.reps),
          target_weight_kg: row.target_weight_kg.trim() ? toNumber(row.target_weight_kg) : null,
        })),
      });
      setState(result ?? {}); // al redirigir no hay resultado
    });

  const numbers = [
    { name: "day_number", label: "Día" },
    { name: "sets", label: "Series" },
    { name: "reps", label: "Reps" },
    { name: "target_weight_kg", label: "Carga (kg)" },
  ] as const;

  return (
    <div className="space-y-4">
      <label className="block space-y-1">
        <span className="t-secondary">Nombre</span>
        <input value={name} maxLength={80} onChange={(e) => setName(e.target.value)} className={field} />
      </label>
      <label className="block space-y-1">
        <span className="t-secondary">Descripción (opcional)</span>
        <input value={description} maxLength={500} onChange={(e) => setDescription(e.target.value)} className={field} />
      </label>
      {rows.map((row, index) => (
        <fieldset key={row.key} className="space-y-2 rounded-md border p-3">
          <select
            aria-label="Ejercicio"
            value={row.exercise_id}
            onChange={(e) => change(row.key, { exercise_id: e.target.value })}
            className={field}
          >
            <option value="">Elegí un ejercicio</option>
            {exercises.map((exercise) => (
              <option key={exercise.id} value={exercise.id}>
                {exercise.name}
              </option>
            ))}
          </select>
          <div className="grid grid-cols-4 gap-2">
            {numbers.map((input) => (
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
          <div className="flex gap-2">
            <button type="button" disabled={index === 0} onClick={() => moveUp(index)} className={button}>
              Subir
            </button>
            <button type="button" onClick={() => setRows((list) => list.filter((r) => r.key !== row.key))} className={button}>
              Quitar
            </button>
          </div>
        </fieldset>
      ))}
      <button type="button" onClick={add} className={`${button} w-full`}>
        Agregar ejercicio
      </button>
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
      <button type="button" onClick={submit} disabled={pending} className="t-button min-h-12 w-full rounded-md bg-primary text-primary-foreground disabled:opacity-50">
        {pending ? "Guardando…" : "Guardar rutina"}
      </button>
    </div>
  );
}
