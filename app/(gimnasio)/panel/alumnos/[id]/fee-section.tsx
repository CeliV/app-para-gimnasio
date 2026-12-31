import { z } from "zod";
import { formatDate, METHOD_LABELS, PAYMENT_METHODS } from "@/lib/payments";
import { createClient } from "@/lib/supabase/server";
import { whatsappNumber } from "@/lib/students/whatsapp";
import { PaymentForm } from "./payment-form";

const feeSchema = z.object({
  first_name: z.string(),
  phone: z.string().nullable(),
  due_date: z.string().nullable(),
  fee_status: z.enum(["sin_cuota", "al_dia", "vencida"]),
});

const paymentsSchema = z.array(
  z.object({
    id: z.uuid(),
    amount: z.coerce.number(),
    method: z.enum(PAYMENT_METHODS).nullable(),
    period_start: z.string(),
    period_end: z.string(),
  }),
);

const money = new Intl.NumberFormat("es-AR", { style: "currency", currency: "ARS" });

export async function FeeSection({
  studentId,
  canCharge,
}: {
  studentId: string;
  canCharge: boolean;
}) {
  const supabase = await createClient();
  const [fee, payments] = await Promise.all([
    supabase
      .from("students_overview")
      .select("first_name, phone, due_date, fee_status")
      .eq("id", studentId)
      .single(),
    supabase
      .from("payments")
      .select("id, amount, method, period_start, period_end")
      .eq("student_id", studentId)
      .order("period_start", { ascending: false }),
  ]);
  if (fee.error || payments.error) throw new Error("No se pudo cargar la cuota");

  const { first_name, phone, due_date, fee_status } = feeSchema.parse(fee.data);
  const history = paymentsSchema.parse(payments.data);

  const number = phone ? whatsappNumber(phone) : null;
  const reminder =
    number && due_date
      ? `https://wa.me/${number}?text=${encodeURIComponent(
          `¡Hola ${first_name}! Tu cuota de Habitus Gym ${
            fee_status === "vencida" ? "venció" : "vence"
          } el ${formatDate(due_date)}.`,
        )}`
      : null;

  return (
    <section className="space-y-3">
      <h2 className="t-h2">Cuota</h2>
      <p className={`t-body ${fee_status === "vencida" ? "text-danger" : ""}`}>
        {due_date
          ? `${fee_status === "vencida" ? "Vencida. Venció" : "Al día. Vence"} el ${formatDate(due_date)}`
          : "Todavía no tiene pagos."}
      </p>
      {canCharge && (
        <>
          {reminder && (
            <a href={reminder} target="_blank" rel="noopener noreferrer" className="t-button inline-flex min-h-12 items-center rounded-md border px-4">
              Avisar vencimiento por WhatsApp
            </a>
          )}
          <PaymentForm studentId={studentId} dueDate={due_date ?? ""} />
          <ul className="divide-y">
            {history.map((payment) => (
              <li key={payment.id} className="flex justify-between gap-4 py-2">
                <span className="t-secondary">
                  {formatDate(payment.period_start)} al {formatDate(payment.period_end)}
                </span>
                <span className="t-body">
                  {money.format(payment.amount)}
                  {payment.method && ` · ${METHOD_LABELS[payment.method]}`}
                </span>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}
