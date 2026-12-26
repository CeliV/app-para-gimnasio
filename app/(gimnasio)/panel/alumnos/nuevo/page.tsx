import type { Metadata } from "next";
import { STAFF_ROLES } from "@/lib/auth/roles";
import { requireMember } from "@/lib/auth/session";
import { StudentForm } from "../student-form";

export const metadata: Metadata = { title: "Nuevo socio" };

export default async function NewStudentPage() {
  await requireMember(STAFF_ROLES);
  return (
    <div className="space-y-6">
      <h1 className="t-h1">Nuevo socio</h1>
      <StudentForm id={null} initial={{}} />
    </div>
  );
}
