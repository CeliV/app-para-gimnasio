"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireMember } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";

const schema = z.coerce
  .number("Escribí un número de días.")
  .int("Escribí un número entero.")
  .min(1, "El mínimo es 1 día.")
  .max(365, "El máximo es 365 días.");

export type SettingsState = { error?: string };

export async function saveAbsenceDays(
  _: SettingsState,
  formData: FormData,
): Promise<SettingsState> {
  const admin = await requireMember(["administrador"]);
  const parsed = schema.safeParse(formData.get("absence_days"));
  if (!parsed.success) return { error: parsed.error.issues[0].message };

  const supabase = await createClient();
  const { error } = await supabase
    .from("gym_settings")
    .update({ absence_days: parsed.data })
    .eq("gym_id", admin.gym_id)
    .select("gym_id")
    .single();
  if (error) return { error: "No se pudo guardar." };

  revalidatePath("/panel/alumnos");
  return {};
}
