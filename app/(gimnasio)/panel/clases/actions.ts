"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireMember } from "@/lib/auth/session";
import { sessionSchema, settingsSchema, templateSchema } from "@/lib/classes";
import { createClient } from "@/lib/supabase/server";

export type FormState = { error?: string; success?: string };

export async function saveTemplate(id: string | null, _: FormState, data: FormData): Promise<FormState> {
  await requireMember(["administrador"]);
  const parsed = templateSchema.safeParse({
    ...Object.fromEntries(data),
    id,
    weekdays: data.getAll("weekdays"),
  });
  if (!parsed.success) return { error: parsed.error.issues[0].message };

  const t = parsed.data;
  const supabase = await createClient();
  const { error } = await supabase.rpc("save_class_template", {
    p_id: t.id, p_name: t.name, p_teacher: t.teacher, p_weekdays: t.weekdays,
    p_start: t.start, p_end: t.end, p_capacity: t.capacity, p_status: t.status,
  });
  if (error) {
    console.error("Clase:", error.code, error.message);
    return { error: "No se pudo guardar la clase." };
  }
  revalidatePath("/panel/clases", "layout");
  return { success: "Clase guardada." };
}

export async function saveSettings(_: FormState, data: FormData): Promise<FormState> {
  const admin = await requireMember(["administrador"]);
  const parsed = settingsSchema.safeParse(Object.fromEntries(data));
  if (!parsed.success) return { error: parsed.error.issues[0].message };

  const supabase = await createClient();
  const { error } = await supabase
    .from("gym_settings")
    .update(parsed.data)
    .eq("gym_id", admin.gym_id)
    .select("gym_id")
    .single();
  if (error) return { error: "No se pudo guardar." };
  revalidatePath("/panel/clases", "layout");
  return { success: "Configuración guardada." };
}

// Cambios de una sola fecha: no tocan el horario base.
export async function updateSession(id: string, _: FormState, data: FormData): Promise<FormState> {
  await requireMember(["administrador"]);
  const parsed = sessionSchema.safeParse(Object.fromEntries(data));
  if (!parsed.success) return { error: parsed.error.issues[0].message };

  const { date, start, end, capacity } = parsed.data;
  const supabase = await createClient();
  // Argentina usa UTC-3 todo el año.
  const { error } = await supabase
    .from("class_sessions")
    .update({
      starts_at: `${date}T${start.slice(0, 5)}:00-03:00`,
      ends_at: `${date}T${end.slice(0, 5)}:00-03:00`,
      capacity,
      status: "modificada",
      cancel_reason: null,
    })
    .eq("id", z.uuid().parse(id))
    .select("id")
    .single();
  if (error) return { error: "No se pudo guardar." };
  revalidatePath("/panel/clases", "layout");
  return { success: "Fecha actualizada." };
}

export async function cancelSession(id: string, _: FormState, data: FormData): Promise<FormState> {
  await requireMember(["administrador"]);
  const reason = z.string().trim().max(200).parse(data.get("reason") ?? "");
  const supabase = await createClient();
  const { error } = await supabase
    .from("class_sessions")
    .update({ status: "cancelada", cancel_reason: reason || null })
    .eq("id", z.uuid().parse(id))
    .select("id")
    .single();
  if (error) return { error: "No se pudo cancelar." };
  revalidatePath("/panel/clases", "layout");
  return { success: "Clase cancelada." };
}
