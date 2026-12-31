import { z } from "zod";

const row = z.object({
  exercise_id: z.uuid("Elegí el ejercicio en todas las filas."),
  sets: z.number("Revisá las series.").int().min(1, "Revisá las series.").max(20, "Hasta 20 series."),
  reps: z.number("Revisá las repeticiones.").int().min(1, "Revisá las repeticiones.").max(200, "Hasta 200 repeticiones."),
  // null = no lo hizo hoy.
  weight_kg: z.number("Revisá el peso.").min(0, "Revisá el peso.").max(999, "Revisá el peso.").nullable(),
});

export const workoutSchema = z.object({
  workoutId: z.uuid(),
  routineId: z.uuid(),
  day: z.number().int().min(1).max(7),
  performedAt: z.iso.datetime(),
  exercises: z.array(row).min(1, "Dejá al menos un ejercicio.").max(40, "Hasta 40 ejercicios."),
});

export type WorkoutInput = z.input<typeof workoutSchema>;
