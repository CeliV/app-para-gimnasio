"use server";

import { revalidatePath } from "next/cache";
import { requireMember } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { workoutSchema } from "@/lib/workouts";

// retry: conviene volver a intentar el envío más tarde.
export type WorkoutState = { error?: string; success?: string; retry?: boolean };

export async function saveWorkout(input: unknown): Promise<WorkoutState> {
  await requireMember(["alumno"]);
  const parsed = workoutSchema.safeParse(input);
  if (!parsed.success) return { error: parsed.error.issues[0].message };

  const supabase = await createClient();
  const { error } = await supabase.rpc("save_workout", {
    p_workout_id: parsed.data.workoutId,
    p_routine_id: parsed.data.routineId,
    p_day: parsed.data.day,
    p_exercises: parsed.data.exercises,
    p_performed_at: parsed.data.performedAt,
  });
  if (error) {
    console.error("Entrenamiento:", error.code, error.message);
    return {
      retry: !["40001", "22023", "42501"].includes(error.code),
      error:
        error.code === "40001"
          ? "Tu rutina cambió. Recargá la página."
          : "No se pudo guardar. Probá de nuevo.",
    };
  }

  revalidatePath("/alumno", "layout");
  return { success: "Entrenamiento guardado." };
}
