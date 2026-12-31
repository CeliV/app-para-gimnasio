import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { requireMember } from "@/lib/auth/session";
import { getOwnStudent, listOwnAssignments } from "@/lib/student-data";
import { RoutineView } from "../../routine-view";

export const metadata: Metadata = { title: "Rutina" };

export default async function PastRoutinePage({ params }: { params: Promise<{ id: string }> }) {
  await requireMember(["alumno"]);
  const { id } = await params;
  const student = await getOwnStudent();
  const item = student
    ? (await listOwnAssignments(student.id)).find((a) => a.routine_id === id)
    : undefined;
  if (!item) notFound();

  return (
    <div className="space-y-6">
      <h1 className="t-h1">{item.routines.name}</h1>
      <RoutineView routineId={item.routine_id} />
    </div>
  );
}
