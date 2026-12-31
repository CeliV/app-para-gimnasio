import { z } from "zod";

export const EDITOR_ROLES = ["administrador", "profesor"] as const;

const exerciseRow = z.object({
  exercise_id: z.uuid("Elegí el ejercicio en todas las filas."),
  day_number: z.number("Revisá el día.").int().min(1, "El día va de 1 a 7.").max(7, "El día va de 1 a 7."),
  sets: z.number("Revisá las series.").int().min(1, "Revisá las series.").max(20, "Hasta 20 series."),
  reps: z.number("Revisá las repeticiones.").int().min(1, "Revisá las repeticiones.").max(200, "Hasta 200 repeticiones."),
  target_weight_kg: z.number("Revisá la carga.").min(0, "Revisá la carga.").max(999, "Revisá la carga.").nullable(),
});

export const routineSchema = z.object({
  id: z.uuid().nullable(),
  name: z.string().trim().min(1, "Poné un nombre a la rutina.").max(80),
  description: z.string().trim().max(500).transform((value) => value || null),
  exercises: z.array(exerciseRow).min(1, "Agregá al menos un ejercicio.").max(100, "Hasta 100 ejercicios."),
});

export const exerciseNameSchema = z.string().trim().min(1, "Escribí el nombre.").max(80);
