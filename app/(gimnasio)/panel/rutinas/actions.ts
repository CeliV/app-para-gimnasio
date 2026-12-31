"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireMember } from "@/lib/auth/session";
import { EDITOR_ROLES, exerciseNameSchema, routineSchema } from "@/lib/routines";
import { createClient } from "@/lib/supabase/server";

export type ActionState = { error?: string; success?: string };

export async function saveRoutine(input: unknown): Promise<ActionState> {
  await requireMember(EDITOR_ROLES);
  const parsed = routineSchema.safeParse(input);
  if (!parsed.success) return { error: parsed.error.issues[0].message };

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("save_routine", {
    p_routine_id: parsed.data.id,
    p_name: parsed.data.name,
    p_description: parsed.data.description,
    p_exercises: parsed.data.exercises,
  });
  if (error) {
    console.error("Rutina:", error.code, error.message);
    return { error: "No se pudo guardar la rutina." };
  }

  revalidatePath("/panel/rutinas", "layout");
  if (!parsed.data.id) redirect(`/panel/rutinas/${z.uuid().parse(data)}`);
  return { success: "Rutina guardada." };
}

export async function assignRoutine(
  routineId: string,
  _: ActionState,
  formData: FormData,
): Promise<ActionState> {
  await requireMember(EDITOR_ROLES);
  const parsed = z
    .object({ routineId: z.uuid(), students: z.array(z.uuid()).min(1, "Elegí al menos un alumno.") })
    .safeParse({ routineId, students: formData.getAll("student") });
  if (!parsed.success) return { error: parsed.error.issues[0].message };

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("assign_routine", {
    p_routine_id: parsed.data.routineId,
    p_student_ids: parsed.data.students,
  });
  if (error) {
    console.error("Asignación:", error.code, error.message);
    return { error: "No se pudo asignar la rutina." };
  }

  revalidatePath("/panel", "layout");
  return { success: `Rutina asignada a ${z.number().parse(data)} alumno(s).` };
}

export async function setArchived(routineId: string, archived: boolean): Promise<void> {
  await requireMember(EDITOR_ROLES);
  const supabase = await createClient();
  const { error } = await supabase
    .from("routines")
    .update({ archived_at: archived ? new Date().toISOString() : null })
    .eq("id", z.uuid().parse(routineId))
    .select("id")
    .single();
  if (error) throw new Error("No se pudo actualizar la rutina");
  revalidatePath("/panel/rutinas", "layout");
}

export async function addExercise(_: ActionState, formData: FormData): Promise<ActionState> {
  const member = await requireMember(EDITOR_ROLES);
  const name = exerciseNameSchema.safeParse(formData.get("name"));
  if (!name.success) return { error: name.error.issues[0].message };

  const supabase = await createClient();
  const { error } = await supabase.from("exercises").insert({ gym_id: member.gym_id, name: name.data });
  if (error) {
    return { error: error.code === "23505" ? "Ese ejercicio ya existe." : "No se pudo agregar." };
  }
  revalidatePath("/panel/rutinas", "layout");
  return { success: `Se agregó ${name.data}.` };
}

export async function deleteExercise(exerciseId: string): Promise<ActionState> {
  await requireMember(EDITOR_ROLES);
  const supabase = await createClient();
  const { error } = await supabase.from("exercises").delete().eq("id", z.uuid().parse(exerciseId));
  if (error) {
    return { error: error.code === "23503" ? "Está usado en una rutina." : "No se pudo borrar." };
  }
  revalidatePath("/panel/rutinas", "layout");
  return {};
}
