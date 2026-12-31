import "server-only";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";

const sessions = z.array(
  z.object({
    id: z.uuid(),
    name: z.string(),
    teacher: z.string().nullable(),
    starts_at: z.string(),
    ends_at: z.string(),
    capacity: z.number(),
    booked: z.number(),
    status: z.enum(["programada", "modificada", "cancelada"]),
    cancel_reason: z.string().nullable(),
    my_enrollment_id: z.uuid().nullable(),
  }),
);

export type ClassSession = z.infer<typeof sessions>[number];

export async function listSessions(days: number): Promise<ClassSession[]> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("list_sessions", { p_days: days });
  if (error) throw new Error("No se pudieron cargar las clases");
  return sessions.parse(data);
}
