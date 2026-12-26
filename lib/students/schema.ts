import { z } from "zod";
import { whatsappNumber } from "./whatsapp";

export const STATUSES = ["interesado", "prueba", "activo", "inactivo", "baja"] as const;

export const STATUS_LABELS = {
  interesado: "Interesado",
  prueba: "Clase de prueba",
  activo: "Activo",
  vencido: "Cuota vencida",
  inactivo: "Inactivo",
  baja: "Baja",
} as const;

const optional = (schema: z.ZodType<string, string>) =>
  z.union([z.literal("").transform(() => null), schema]);

export const studentSchema = z.object({
  first_name: z.string().trim().min(1, "Escribí el nombre.").max(80),
  last_name: z.string().trim().min(1, "Escribí el apellido.").max(80),
  document_number: z
    .string()
    .max(10, "Revisá el DNI.")
    .transform((value) => value.replace(/[.\s]/g, ""))
    .pipe(optional(z.string().regex(/^\d{6,8}$/, "El DNI lleva solo números (entre 6 y 8)."))),
  birth_date: z
    .string()
    .pipe(optional(z.iso.date("Revisá la fecha de nacimiento.")))
    .refine(
      (value) => !value || (value >= "1900-01-01" && value <= new Date().toISOString().slice(0, 10)),
      "Revisá la fecha de nacimiento.",
    ),
  phone: z
    .string()
    .trim()
    .max(25, "El celular es demasiado largo.")
    .pipe(
      optional(
        z.string().refine(
          (value) => whatsappNumber(value) !== null,
          "Escribí el celular con código de área, sin 0 ni 15.",
        ),
      ),
    ),
  email: z.string().trim().max(254, "El correo es demasiado largo.").pipe(optional(z.email("Revisá el correo."))),
  status: z.enum(STATUSES),
});

export const FIELDS = Object.keys(studentSchema.shape) as (keyof typeof studentSchema.shape)[];

export type StudentValues = Partial<Record<(typeof FIELDS)[number], string | null>>;
