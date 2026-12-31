import { z } from "zod";

export const PAYMENT_METHODS = ["efectivo", "transferencia"] as const;
export const METHOD_LABELS = { efectivo: "Efectivo", transferencia: "Transferencia" } as const;

export const paymentSchema = z.object({
  studentId: z.uuid("Alumno inválido."),
  // Pesos enteros, con o sin puntos de miles: "15000" o "15.000".
  amount: z
    .string()
    .trim()
    .regex(/^(\d{1,3}(\.\d{3})+|\d+)$/, "Escribí el monto en pesos, sin centavos.")
    .transform((value) => Number(value.replaceAll(".", "")))
    .pipe(z.number().positive("El monto tiene que ser mayor que cero.").max(99_999_999, "Revisá el monto.")),
  method: z.enum(PAYMENT_METHODS, "Elegí el medio de pago."),
  expectedDueDate: z.union([z.literal("").transform(() => null), z.iso.date()]),
});

// Las fechas sin hora se muestran tal cual, sin conversión de zona.
export function formatDate(isoDate: string): string {
  return isoDate.split("-").reverse().join("/");
}
