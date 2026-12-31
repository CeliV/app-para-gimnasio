import "server-only";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import type { HealthValues } from "./schema";

const sheetSchema = z.object({
  record: z
    .object({
      weight_kg: z.number().nullable(),
      goal: z.string().nullable(),
      injuries: z.string().nullable(),
      emergency_contact_name: z.string().nullable(),
      emergency_contact_phone: z.string().nullable(),
    })
    .nullable(),
  consent: z.object({ text_version: z.string() }).nullable(),
});

// Cada lectura queda registrada en health_access_log.
export async function getHealthSheet(studentId: string) {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("get_health_record", { p_student_id: studentId });
  if (error) throw new Error("No se pudo cargar la ficha");
  const { record, consent } = sheetSchema.parse(data);
  const initial: HealthValues = {
    weight_kg: record?.weight_kg?.toString() ?? "",
    goal: record?.goal ?? "",
    injuries: record?.injuries ?? "",
    emergency_contact_name: record?.emergency_contact_name ?? "",
    emergency_contact_phone: record?.emergency_contact_phone ?? "",
  };
  return { initial, consentVersion: consent?.text_version };
}
