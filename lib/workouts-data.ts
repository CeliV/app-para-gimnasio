import "server-only";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";

const schema = z.array(
  z.object({
    performed_at: z.string(),
    workout_sets: z.array(
      z.object({
        exercise_id: z.uuid(),
        weight_kg: z.coerce.number(),
        exercises: z.object({ name: z.string() }),
      }),
    ),
  }),
);

export type ExerciseProgress = {
  id: string;
  name: string;
  sessions: { date: string; weight: number }[]; // de la más nueva a la más vieja
};

// Peso máximo de cada ejercicio en cada entrenamiento (RLS: solo los propios).
export async function getOwnProgress(studentId: string): Promise<ExerciseProgress[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("workouts")
    .select("performed_at, workout_sets(exercise_id, weight_kg, exercises(name))")
    .eq("student_id", studentId)
    .order("performed_at", { ascending: false })
    .limit(300);
  if (error) throw new Error("No se pudieron cargar tus entrenamientos");

  const result = new Map<string, ExerciseProgress>();
  for (const workout of schema.parse(data)) {
    const best = new Map<string, { name: string; weight: number }>();
    for (const set of workout.workout_sets) {
      const previous = best.get(set.exercise_id);
      if (!previous || set.weight_kg > previous.weight) {
        best.set(set.exercise_id, { name: set.exercises.name, weight: set.weight_kg });
      }
    }
    for (const [id, { name, weight }] of best) {
      const item = result.get(id) ?? { id, name, sessions: [] };
      item.sessions.push({ date: workout.performed_at, weight });
      result.set(id, item);
    }
  }
  return [...result.values()].sort((a, b) => a.name.localeCompare(b.name, "es"));
}
