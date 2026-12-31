import type { Metadata } from "next";
import { HealthForm } from "@/app/(gimnasio)/panel/alumnos/[id]/salud/health-form";
import { requireMember } from "@/lib/auth/session";
import { CONSENT_VERSION } from "@/lib/health/consent";
import { getHealthSheet } from "@/lib/health/sheet";
import { getOwnStudent } from "@/lib/student-data";

export const metadata: Metadata = { title: "Mi ficha" };

export default async function OwnHealthPage() {
  await requireMember(["alumno"]);
  const student = await getOwnStudent();
  if (!student) {
    return <p className="t-body">Tu cuenta no tiene ficha. Consultá en el gimnasio.</p>;
  }
  const { initial, consentVersion } = await getHealthSheet(student.id);

  return (
    <div className="space-y-6">
      <h1 className="t-h1">Mi ficha</h1>
      <HealthForm
        studentId={student.id}
        initial={initial}
        needsConsent={consentVersion !== CONSENT_VERSION}
        acceptLabel="Lo leí y lo acepto"
      />
    </div>
  );
}
