"use server";

import { revalidatePath } from "next/cache";
import { requireMember } from "@/lib/auth/session";
import { formatDate, paymentSchema } from "@/lib/payments";
import { createClient } from "@/lib/supabase/server";

export type PaymentState = { error?: string; success?: string; amount?: string };

export async function registerPayment(
  studentId: string,
  expectedDueDate: string,
  _: PaymentState,
  formData: FormData,
): Promise<PaymentState> {
  await requireMember(["administrador", "recepcion"]);
  const amount = String(formData.get("amount") ?? "");
  const parsed = paymentSchema.safeParse({
    studentId,
    expectedDueDate,
    amount,
    method: formData.get("method"),
  });
  if (!parsed.success) return { amount, error: parsed.error.issues[0].message };

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("register_payment", {
    p_student_id: parsed.data.studentId,
    p_amount: parsed.data.amount,
    p_method: parsed.data.method,
    p_expected_due_date: parsed.data.expectedDueDate,
  });

  revalidatePath(`/panel/alumnos/${parsed.data.studentId}`);
  if (error) {
    console.error("Pago:", error.code, error.message);
    return {
      amount,
      error:
        error.code === "40001"
          ? "La cuota de este alumno ya cambió. Revisá el historial antes de cobrar."
          : "No se pudo registrar el pago.",
    };
  }
  return { success: `Pago registrado. Vence el ${formatDate(String(data))}.` };
}
