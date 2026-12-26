import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { STAFF_ROLES } from "@/lib/auth/roles";
import { requireMember } from "@/lib/auth/session";
import { CONSENT_VERSION } from "@/lib/health/consent";
import { createClient } from "@/lib/supabase/server";
import { HealthForm } from "./health-form";

export const metadata: Metadata = { title: "Ficha de salud" };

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

export default async function HealthPage({ params }: { params: Promise<{ id: string }> }) {
  await requireMember(STAFF_ROLES);
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();

  const supabase = await createClient();
  const student = await supabase
    .from("students")
    .select("first_name, last_name")
    .eq("id", id)
    .maybeSingle();
  if (student.error) throw new Error("No se pudo cargar el alumno");
  if (!student.data) notFound();

  // Cada lectura queda registrada en health_access_log.
  const sheet = await supabase.rpc("get_health_record", { p_student_id: id });
  if (sheet.error) throw new Error("No se pudo cargar la ficha");
  const { record, consent } = sheetSchema.parse(sheet.data);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="t-h1">Ficha de salud</h1>
        <p className="t-secondary">
          {student.data.first_name} {student.data.last_name}
        </p>
        <Link href={`/panel/alumnos/${id}`} className="t-button inline-flex min-h-12 items-center">
          Volver al alumno
        </Link>
      </div>
      <HealthForm
        studentId={id}
        needsConsent={consent?.text_version !== CONSENT_VERSION}
        initial={{
          weight_kg: record?.weight_kg?.toString() ?? "",
          goal: record?.goal ?? "",
          injuries: record?.injuries ?? "",
          emergency_contact_name: record?.emergency_contact_name ?? "",
          emergency_contact_phone: record?.emergency_contact_phone ?? "",
        }}
      />
    </div>
  );
}
