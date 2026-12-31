import { z } from "zod";

export const WEEKDAYS = ["Dom", "Lun", "Mar", "Mié", "Jue", "Vie", "Sáb"] as const;
export const TEMPLATE_STATUSES = ["activa", "pausada", "cerrada"] as const;

const AR = "America/Argentina/Buenos_Aires";
export const dayLabel = new Intl.DateTimeFormat("es-AR", { weekday: "long", day: "numeric", month: "numeric", timeZone: AR });
export const timeLabel = new Intl.DateTimeFormat("es-AR", { hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZone: AR });

const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d(:00)?$/, "Revisá el horario.");
const capacity = z.coerce.number("Revisá el cupo.").int().min(1, "El cupo mínimo es 1.").max(500, "Revisá el cupo.");

export const templateSchema = z
  .object({
    id: z.uuid().nullable(),
    name: z.string().trim().min(1, "Poné el nombre de la clase.").max(80),
    teacher: z.union([z.literal("").transform(() => null), z.uuid()]),
    weekdays: z.array(z.coerce.number().int().min(0).max(6)).min(1, "Elegí al menos un día."),
    start: time,
    end: time,
    capacity,
    status: z.enum(TEMPLATE_STATUSES),
  })
  .refine((t) => t.end > t.start, "La hora de fin tiene que ser posterior al inicio.");

export const sessionSchema = z
  .object({ date: z.iso.date(), start: time, end: time, capacity })
  .refine((t) => t.end > t.start, "La hora de fin tiene que ser posterior al inicio.");

export const settingsSchema = z.object({
  cancel_limit_minutes: z.coerce.number().int().min(0).max(2880, "Revisá el límite para cancelar."),
  max_booking_advance_days: z.coerce.number().int().min(1).max(90, "La anticipación va de 1 a 90 días."),
  sessions_ahead_weeks: z.coerce.number().int().min(1).max(12, "Las semanas van de 1 a 12."),
  class_capacity: capacity,
  class_duration_minutes: z.coerce.number().int().min(10).max(300, "Revisá la duración."),
  who_can_book: z.enum(["socios_al_dia", "todos_los_socios"]),
});
