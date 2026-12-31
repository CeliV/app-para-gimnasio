import type { Metadata } from "next";
import { requireMember } from "@/lib/auth/session";
import { EDITOR_ROLES } from "@/lib/routines";
import { listExercises } from "@/lib/routines-data";
import { AddExerciseForm, DeleteExerciseButton } from "./exercise-forms";

export const metadata: Metadata = { title: "Ejercicios" };

export default async function ExercisesPage() {
  await requireMember(EDITOR_ROLES);
  const exercises = await listExercises();
  return (
    <div className="space-y-6">
      <h1 className="t-h1">Ejercicios</h1>
      <AddExerciseForm />
      <ul className="divide-y">
        {exercises.map((exercise) => (
          <li key={exercise.id} className="flex items-center justify-between gap-3 py-2">
            <span className="t-body">{exercise.name}</span>
            <DeleteExerciseButton id={exercise.id} />
          </li>
        ))}
      </ul>
    </div>
  );
}
