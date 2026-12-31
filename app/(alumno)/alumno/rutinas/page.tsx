import type { Metadata } from "next";
import Link from "next/link";
import { requireMember } from "@/lib/auth/session";
import { formatDate } from "@/lib/payments";
import { getOwnStudent, listOwnAssignments } from "@/lib/student-data";

export const metadata: Metadata = { title: "Mis rutinas" };

export default async function StudentRoutinesPage() {
  await requireMember(["alumno"]);
  const student = await getOwnStudent();
  const past = student ? (await listOwnAssignments(student.id)).filter((item) => item.ends_on) : [];

  return (
    <div className="space-y-4">
      <h1 className="t-h1">Mis rutinas</h1>
      {past.length === 0 && <p className="t-body">Todavía no tenés rutinas anteriores.</p>}
      <ul className="divide-y">
        {past.map((item) => (
          <li key={`${item.routine_id}-${item.starts_on}`}>
            <Link href={`/alumno/rutinas/${item.routine_id}`} className="flex min-h-12 flex-col justify-center py-2">
              <span className="t-body">{item.routines.name}</span>
              <span className="t-secondary">
                {formatDate(item.starts_on)} al {formatDate(item.ends_on!)}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
