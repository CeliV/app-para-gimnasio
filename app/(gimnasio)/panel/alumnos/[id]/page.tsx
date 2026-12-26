import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { z } from "zod";
import { STAFF_ROLES } from "@/lib/auth/roles";
import { requireMember } from "@/lib/auth/session";
import { STATUS_LABELS, STATUSES } from "@/lib/students/schema";
import { createClient } from "@/lib/supabase/server";
import { StudentForm } from "../student-form";

export const metadata: Metadata = { title: "Ficha del alumno" };

const studentSchema = z.object({
  member_number: z.number().nullable(),
  first_name: z.string(),
  last_name: z.string(),
  document_number: z.string().nullable(),
  birth_date: z.string().nullable(),
  phone: z.string().nullable(),
  email: z.string().nullable(),
  status: z.enum(STATUSES),
});

const logSchema = z.array(
  z.object({ id: z.uuid(), to_status: z.enum(STATUSES), created_at: z.string() }),
);

const dateFormat = new Intl.DateTimeFormat("es-AR", {
  dateStyle: "short",
  timeStyle: "short",
  timeZone: "America/Argentina/Buenos_Aires",
});

export default async function StudentPage({ params }: { params: Promise<{ id: string }> }) {
  await requireMember(STAFF_ROLES);
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();

  const supabase = await createClient();
  const [student, log] = await Promise.all([
    supabase
      .from("students")
      .select("member_number, first_name, last_name, document_number, birth_date, phone, email, status")
      .eq("id", id)
      .maybeSingle(),
    supabase
      .from("student_status_log")
      .select("id, to_status, created_at")
      .eq("student_id", id)
      .order("created_at", { ascending: false }),
  ]);
  if (student.error || log.error) throw new Error("No se pudo cargar el alumno");
  if (!student.data) notFound();

  const data = studentSchema.parse(student.data);
  const history = logSchema.parse(log.data);

  return (
    <div className="space-y-8">
      <div>
        <h1 className="t-h1">
          {data.first_name} {data.last_name}
        </h1>
        <p className="t-secondary">Socio {data.member_number}</p>
      </div>
      <StudentForm id={id} initial={data} />
      <section className="space-y-2">
        <h2 className="t-h2">Historial de estados</h2>
        <ul className="divide-y">
          {history.map((entry) => (
            <li key={entry.id} className="flex justify-between gap-4 py-2">
              <span className="t-body">{STATUS_LABELS[entry.to_status]}</span>
              <span className="t-secondary">{dateFormat.format(new Date(entry.created_at))}</span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
