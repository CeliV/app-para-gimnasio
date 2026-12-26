"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { STAFF_ROLES } from "@/lib/auth/roles";
import { requireMember } from "@/lib/auth/session";
import { FIELDS, studentSchema, type StudentValues } from "@/lib/students/schema";
import { createClient } from "@/lib/supabase/server";

export type StudentState = { error?: string; success?: string; values?: StudentValues };

export async function saveStudent(
  id: string | null,
  _: StudentState,
  formData: FormData,
): Promise<StudentState> {
  const member = await requireMember(STAFF_ROLES);
  const values: StudentValues = Object.fromEntries(
    FIELDS.map((field) => [field, String(formData.get(field) ?? "")]),
  );

  const parsed = studentSchema.safeParse(values);
  if (!parsed.success) return { values, error: parsed.error.issues[0].message };
  if (id !== null && !z.uuid().safeParse(id).success) {
    return { values, error: "Alumno inválido." };
  }

  const supabase = await createClient();
  const query = id
    ? supabase.from("students").update(parsed.data).eq("id", id)
    : supabase.from("students").insert({ ...parsed.data, gym_id: member.gym_id });
  const { data, error } = await query.select("id").single();

  if (error) {
    return {
      values,
      error:
        error.code === "23505"
          ? "Ya hay un alumno con ese documento."
          : "No se pudo guardar. Reintentá.",
    };
  }

  revalidatePath("/panel/alumnos");
  if (!id) redirect(`/panel/alumnos/${data.id}`);
  return { values, success: "Cambios guardados." };
}
