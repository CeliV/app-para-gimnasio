import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { STAFF_ROLES } from "@/lib/auth/roles";
import { requireMember } from "@/lib/auth/session";
import { CONSENT_VERSION } from "@/lib/health/consent";
import { getHealthSheet } from "@/lib/health/sheet";
import { createClient } from "@/lib/supabase/server";
import { HealthForm } from "./health-form";

export const metadata: Metadata = { title: "Ficha de salud" };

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

  const { initial, consentVersion } = await getHealthSheet(id);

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
        needsConsent={consentVersion !== CONSENT_VERSION}
        initial={initial}
      />
    </div>
  );
}
