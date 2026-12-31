"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireMember } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";

export type BookingState = { error?: string };

const MESSAGES: Record<string, string> = {
  completa: "La clase está completa.",
  duplicada: "Ya está anotado en esta clase.",
  superpuesta: "Ya hay otra reserva en ese horario.",
  cuota: "La cuota no está al día. Consultá en recepción.",
  no_socio: "Solo pueden reservar los socios activos.",
  muy_pronto: "Todavía no se puede reservar esa fecha.",
  tarde: "Ya pasó el límite para cancelar. Avisá en recepción.",
  no_disponible: "Esa clase ya no está disponible.",
};

function fail(message: string): BookingState {
  console.error("Reserva:", message);
  return { error: MESSAGES[message] ?? "No se pudo completar. Probá de nuevo." };
}

export async function book(sessionId: string, studentId: string): Promise<BookingState> {
  await requireMember(["administrador", "recepcion", "alumno"]);
  const ids = z.tuple([z.uuid(), z.uuid()]).safeParse([sessionId, studentId]);
  if (!ids.success) return { error: "Elegí un alumno." };
  const supabase = await createClient();
  // La función valida que un alumno solo pueda anotarse a sí mismo.
  const { error } = await supabase.rpc("book_session", { p_session_id: sessionId, p_student_id: studentId });
  revalidatePath("/", "layout");
  return error ? fail(error.message) : {};
}

export async function cancel(enrollmentId: string): Promise<BookingState> {
  await requireMember(["administrador", "recepcion", "alumno"]);
  const supabase = await createClient();
  const { error } = await supabase.rpc("cancel_booking", { p_enrollment_id: z.uuid().parse(enrollmentId) });
  revalidatePath("/", "layout");
  return error ? fail(error.message) : {};
}
