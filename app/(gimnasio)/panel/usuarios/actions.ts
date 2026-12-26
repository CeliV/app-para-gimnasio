"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireMember } from "@/lib/auth/session";
import { createAdminClient } from "@/lib/supabase/admin";

const schema = z.object({
  fullName: z.string().trim().min(1, "Escribí el nombre.").max(120, "El nombre es demasiado largo."),
  email: z.email("Escribí un correo válido.").max(254, "El correo es demasiado largo."),
  password: z.string().min(8, "La contraseña necesita al menos 8 caracteres.").max(72, "La contraseña admite hasta 72 caracteres."),
  // Las cuentas de alumno se crean en el módulo 4, vinculadas a su ficha.
  role: z.enum(["administrador", "recepcion", "profesor"]),
});

export type CreateUserState = {
  error?: string;
  success?: string;
  fullName?: string;
  email?: string;
};

export async function createUser(
  _: CreateUserState,
  formData: FormData,
): Promise<CreateUserState> {
  const admin = await requireMember(["administrador"]);

  const fullName = String(formData.get("fullName") ?? "").trim();
  const email = String(formData.get("email") ?? "").trim();
  const values = { fullName, email };

  const parsed = schema.safeParse({
    fullName,
    email,
    password: formData.get("password"),
    role: formData.get("role"),
  });
  if (!parsed.success) return { ...values, error: parsed.error.issues[0].message };

  const supabase = createAdminClient();
  const { data, error } = await supabase.auth.admin.createUser({
    email: parsed.data.email,
    password: parsed.data.password,
    email_confirm: true,
  });
  if (error) {
    return {
      ...values,
      error:
        error.code === "email_exists"
          ? "Ya existe una cuenta con ese correo."
          : "No se pudo crear la cuenta.",
    };
  }

  const { error: memberError } = await supabase.from("gym_members").insert({
    gym_id: admin.gym_id,
    user_id: data.user.id,
    role: parsed.data.role,
    full_name: parsed.data.fullName,
  });
  if (memberError) {
    const { error: cleanupError } = await supabase.auth.admin.deleteUser(data.user.id);
    return {
      ...values,
      error: cleanupError
        ? "La cuenta quedó a medias. Borrala en Supabase (Authentication) y reintentá."
        : "No se pudo crear el usuario. Reintentá.",
    };
  }

  revalidatePath("/panel/usuarios");
  return { success: `Cuenta creada para ${parsed.data.fullName}.` };
}
