"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireMember } from "@/lib/auth/session";
import { createAdminClient } from "@/lib/supabase/admin";

const schema = z.object({
  studentId: z.uuid("Alumno inválido."),
  email: z.email("Escribí un correo válido.").max(254, "El correo es demasiado largo."),
  password: z
    .string()
    .min(8, "La contraseña necesita al menos 8 caracteres.")
    .max(72, "La contraseña admite hasta 72 caracteres."),
});

export type AccountState = { error?: string; email?: string };

export async function createStudentAccount(
  studentId: string,
  _: AccountState,
  formData: FormData,
): Promise<AccountState> {
  const admin = await requireMember(["administrador"]);
  const email = String(formData.get("email") ?? "").trim();
  const parsed = schema.safeParse({ studentId, email, password: formData.get("password") });
  if (!parsed.success) return { email, error: parsed.error.issues[0].message };

  // El cliente admin saltea RLS: todas las consultas filtran por gimnasio.
  const supabase = createAdminClient();
  const { data: student, error: studentError } = await supabase
    .from("students")
    .select("first_name, last_name, user_id")
    .eq("id", parsed.data.studentId)
    .eq("gym_id", admin.gym_id)
    .maybeSingle();
  if (studentError) {
    console.error("Cuenta de alumno:", studentError.code, studentError.message);
    return { email, error: "No se pudo leer el alumno. Revisá la terminal." };
  }
  if (!student) return { email, error: "Alumno no encontrado." };
  if (student.user_id) return { email, error: "El alumno ya tiene cuenta." };

  const { data, error } = await supabase.auth.admin.createUser({
    email: parsed.data.email,
    password: parsed.data.password,
    email_confirm: true,
  });
  if (error) {
    return {
      email,
      error:
        error.code === "email_exists"
          ? "Ya existe una cuenta con ese correo."
          : "No se pudo crear la cuenta.",
    };
  }

  const member = await supabase.from("gym_members").insert({
    gym_id: admin.gym_id,
    user_id: data.user.id,
    role: "alumno",
    full_name: `${student.first_name} ${student.last_name}`,
  });
  const link = member.error
    ? null
    : await supabase
        .from("students")
        .update({ user_id: data.user.id })
        .eq("id", parsed.data.studentId)
        .eq("gym_id", admin.gym_id)
        .is("user_id", null)
        .select("id")
        .single();

  if (!link || link.error) {
    const cleanup = await supabase.auth.admin.deleteUser(data.user.id);
    return {
      email,
      error: cleanup.error
        ? "La cuenta quedó a medias. Borrala en Supabase (Authentication) y reintentá."
        : "No se pudo crear la cuenta. Reintentá.",
    };
  }

  revalidatePath(`/panel/alumnos/${parsed.data.studentId}`);
  return {};
}
