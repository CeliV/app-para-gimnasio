import "server-only";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";

// Solo para el rol alumno: RLS devuelve únicamente su propia ficha.
export async function getOwnStudent() {
  const supabase = await createClient();
  const { data, error } = await supabase.from("students").select("id, gym_id").maybeSingle();
  if (error) throw new Error("No se pudieron cargar tus datos");
  return data ? z.object({ id: z.uuid(), gym_id: z.uuid() }).parse(data) : null;
}

const assignmentsSchema = z.array(
  z.object({
    routine_id: z.uuid(),
    starts_on: z.string(),
    ends_on: z.string().nullable(),
    routines: z.object({ name: z.string(), description: z.string().nullable() }),
  }),
);

export async function listOwnAssignments(studentId: string) {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("routine_assignments")
    .select("routine_id, starts_on, ends_on, routines(name, description)")
    .eq("student_id", studentId)
    .order("starts_on", { ascending: false });
  if (error) throw new Error("No se pudieron cargar tus rutinas");
  return assignmentsSchema.parse(data);
}

const exercisesSchema = z.array(
  z.object({
    id: z.uuid(),
    exercise_id: z.uuid(),
    day_number: z.number(),
    sets: z.number(),
    reps: z.number(),
    target_weight_kg: z.coerce.number().nullable(),
    exercises: z.object({ name: z.string() }),
  }),
);

export async function listRoutineExercises(routineId: string) {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("routine_exercises")
    .select("id, exercise_id, day_number, sets, reps, target_weight_kg, exercises(name)")
    .eq("routine_id", routineId)
    .order("day_number")
    .order("position");
  if (error) throw new Error("No se pudieron cargar los ejercicios");
  return exercisesSchema.parse(data);
}
