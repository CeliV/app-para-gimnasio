"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireMember } from "@/lib/auth/session";
import { getOwnStudent, listOwnAssignments } from "@/lib/student-data";
import { createClient } from "@/lib/supabase/server";

export type RequestState = { error?: string };

const messageSchema = z
  .string()
  .trim()
  .min(1, "Contanos por qué querés cambiarla.")
  .max(500, "Hasta 500 caracteres.");

export async function requestChange(_: RequestState, formData: FormData): Promise<RequestState> {
  await requireMember(["alumno"]);
  const message = messageSchema.safeParse(formData.get("message"));
  if (!message.success) return { error: message.error.issues[0].message };

  const student = await getOwnStudent();
  if (!student) return { error: "No encontramos tu ficha." };
  const current = (await listOwnAssignments(student.id)).find((item) => !item.ends_on);
  if (!current) return { error: "No tenés una rutina vigente." };

  const supabase = await createClient();
  const pending = await supabase
    .from("routine_change_requests")
    .select("id")
    .eq("student_id", student.id)
    .eq("status", "pendiente")
    .limit(1);
  if (pending.error) return { error: "No se pudo enviar el pedido." };
  if (pending.data.length === 0) {
    const { error } = await supabase.from("routine_change_requests").insert({
      gym_id: student.gym_id,
      student_id: student.id,
      current_routine_id: current.routine_id,
      message: message.data,
    });
    if (error) return { error: "No se pudo enviar el pedido." };
  }

  revalidatePath("/alumno");
  return {};
}
