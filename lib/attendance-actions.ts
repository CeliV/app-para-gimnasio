"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { STAFF_ROLES } from "@/lib/auth/roles";
import { requireMember } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";

export async function setAttendance(studentId: string, sessionId: string | null, present: boolean) {
  // La función de la base limita al profesor al pase de lista de una clase.
  await requireMember(STAFF_ROLES);
  const parsed = z
    .object({ studentId: z.uuid("Elegí un alumno."), sessionId: z.uuid().nullable(), present: z.boolean() })
    .safeParse({ studentId, sessionId, present });
  if (!parsed.success) return { error: parsed.error.issues[0].message };

  const supabase = await createClient();
  const { error } = await supabase.rpc(present ? "mark_attendance" : "unmark_attendance", {
    p_student_id: parsed.data.studentId,
    p_session_id: parsed.data.sessionId,
  });
  if (error) {
    console.error("Asistencia:", error.code, error.message);
    return { error: "No se pudo registrar la asistencia." };
  }
  revalidatePath("/panel", "layout");
  return {};
}
