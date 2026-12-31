import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { STAFF_ROLES } from "@/lib/auth/roles";
import { requireMember } from "@/lib/auth/session";
import { STATUS_LABELS, STATUSES } from "@/lib/students/schema";
import { createClient } from "@/lib/supabase/server";
import { StudentForm } from "../student-form";
import { AccountForm } from "./account-form";
import { FeeSection } from "./fee-section";
import { RoutineHistory } from "./routine-history";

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
  user_id: z.uuid().nullable(),
});

const logSchema = z.array(
  z.object({ id: z.uuid(), to_status: z.enum(STATUSES), created_at: z.string() }),
);

function ageFrom(birthDate: string): number {
  const today = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Argentina/Buenos_Aires",
  }).format(new Date());
  const years = Number(today.slice(0, 4)) - Number(birthDate.slice(0, 4));
  return today.slice(5) < birthDate.slice(5) ? years - 1 : years;
}

const dateFormat = new Intl.DateTimeFormat("es-AR", {
  dateStyle: "short",
  timeStyle: "short",
  timeZone: "America/Argentina/Buenos_Aires",
});

export default async function StudentPage({ params }: { params: Promise<{ id: string }> }) {
  const member = await requireMember(STAFF_ROLES);
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();

  const supabase = await createClient();
  const [student, log] = await Promise.all([
    supabase
      .from("students")
      .select("member_number, first_name, last_name, document_number, birth_date, phone, email, status, user_id")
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
        <p className="t-secondary">
          Socio {data.member_number}
          {data.birth_date && `, ${ageFrom(data.birth_date)} años`}
        </p>
        <Link
          href={`/panel/alumnos/${id}/salud`}
          prefetch={false}
          className="t-button mt-3 inline-flex min-h-12 items-center rounded-md border px-4"
        >
          Ficha de salud
        </Link>
      </div>
      <FeeSection studentId={id} canCharge={member.role !== "profesor"} />
      <RoutineHistory studentId={id} />
      <StudentForm id={id} initial={data} />
      {member.role === "administrador" && (
        <section className="space-y-3">
          <h2 className="t-h2">Acceso a la app</h2>
          {data.user_id ? (
            <p className="t-body">Ya tiene cuenta de acceso.</p>
          ) : (
            <AccountForm studentId={id} email={data.email ?? ""} />
          )}
        </section>
      )}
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
