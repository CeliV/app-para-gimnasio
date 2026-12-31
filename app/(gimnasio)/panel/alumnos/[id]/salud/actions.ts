"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { STAFF_ROLES } from "@/lib/auth/roles";
import { requireMember } from "@/lib/auth/session";
import { CONSENT_VERSION } from "@/lib/health/consent";
import { HEALTH_FIELDS, healthSchema, type HealthValues } from "@/lib/health/schema";
import { createClient } from "@/lib/supabase/server";

export type HealthState = { error?: string; success?: string; values?: HealthValues };

export async function saveHealth(
  studentId: string,
  _: HealthState,
  formData: FormData,
): Promise<HealthState> {
  // La RPC limita al alumno a su propia ficha.
  await requireMember([...STAFF_ROLES, "alumno"]);
  const values: HealthValues = Object.fromEntries(
    HEALTH_FIELDS.map((field) => [field, String(formData.get(field) ?? "")]),
  );
  if (!z.uuid().safeParse(studentId).success) return { values, error: "Alumno inválido." };

  const parsed = healthSchema.safeParse(values);
  if (!parsed.success) return { values, error: parsed.error.issues[0].message };

  const supabase = await createClient();
  const { error } = await supabase.rpc("save_health_record", {
    p_student_id: studentId,
    p_weight_kg: parsed.data.weight_kg,
    p_goal: parsed.data.goal,
    p_injuries: parsed.data.injuries,
    p_emergency_contact_name: parsed.data.emergency_contact_name,
    p_emergency_contact_phone: parsed.data.emergency_contact_phone,
    p_consent_text_version: formData.get("consent") === "on" ? CONSENT_VERSION : null,
  });
  if (error) return { values, error: "No se pudo guardar la ficha." };

  revalidatePath(`/panel/alumnos/${studentId}/salud`);
  revalidatePath("/alumno/ficha");
  return { values, success: "Ficha guardada." };
}
