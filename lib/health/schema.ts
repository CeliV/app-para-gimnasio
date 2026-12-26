import { z } from "zod";

const text = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Cada campo de texto admite hasta ${max} caracteres.`)
    .transform((value) => value || null);

export const healthSchema = z.object({
  weight_kg: z
    .string()
    .trim()
    .transform((value) => (value ? Number(value.replace(",", ".")) : null))
    .pipe(
      z
        .number("Revisá el peso.")
        .min(20, "Revisá el peso.")
        .max(400, "Revisá el peso.")
        .nullable(),
    ),
  goal: text(500),
  injuries: text(1000),
  emergency_contact_name: text(120),
  emergency_contact_phone: text(25),
});

export const HEALTH_FIELDS = Object.keys(
  healthSchema.shape,
) as (keyof typeof healthSchema.shape)[];

export type HealthValues = Partial<Record<(typeof HEALTH_FIELDS)[number], string>>;
