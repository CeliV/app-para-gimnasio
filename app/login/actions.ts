"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { homeFor } from "@/lib/auth/roles";
import { getMember } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";

const schema = z.object({
  email: z.email("Escribí un correo válido.").max(254),
  password: z.string().min(1, "Escribí tu contraseña."),
});

export type LoginState = { error?: string; email?: string };

export async function signIn(_: LoginState, formData: FormData): Promise<LoginState> {
  const email = String(formData.get("email") ?? "").trim();
  const parsed = schema.safeParse({ email, password: formData.get("password") });
  if (!parsed.success) return { email, error: parsed.error.issues[0].message };

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword(parsed.data);
  if (error) {
    const wrong = error.code === "invalid_credentials";
    return {
      email,
      error: wrong
        ? "Correo o contraseña incorrectos."
        : "No se pudo ingresar. Probá de nuevo.",
    };
  }

  const member = await getMember();
  if (!member) {
    await supabase.auth.signOut();
    return { email, error: "Tu cuenta no tiene acceso. Consultá en el gimnasio." };
  }
  redirect(homeFor(member.role));
}
