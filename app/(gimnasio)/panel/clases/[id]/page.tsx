import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { z } from "zod";
import { ActionButton } from "@/components/classes/action-button";
import { STAFF_ROLES } from "@/lib/auth/roles";
import { requireMember } from "@/lib/auth/session";
import { setAttendance } from "@/lib/attendance-actions";
import { cancel } from "@/lib/booking-actions";
import { dayLabel, timeLabel } from "@/lib/classes";
import { listSessions } from "@/lib/classes-data";
import { createClient } from "@/lib/supabase/server";
import { EnrollForm, SessionForm } from "../forms";
import { WalkInForm } from "./walk-in-form";

export const metadata: Metadata = { title: "Clase" };

const person = z.object({ first_name: z.string(), last_name: z.string() });

export default async function SessionPage({ params }: { params: Promise<{ id: string }> }) {
  const member = await requireMember(STAFF_ROLES);
  const { id } = await params;
  const session = (await listSessions(90)).find((s) => s.id === id);
  if (!session) notFound();

  const supabase = await createClient();
  const [enrolled, students, attended] = await Promise.all([
    supabase.from("class_enrollments").select("id, student_id, status, students(first_name, last_name)").eq("session_id", session.id).in("status", ["reservada", "asistio", "falto"]),
    supabase.from("students").select("id, first_name, last_name").in("status", ["activo", "prueba", "interesado"]).order("last_name").limit(1000),
    supabase.from("attendance").select("student_id, students(first_name, last_name)").eq("session_id", session.id),
  ]);
  if (enrolled.error || students.error || attended.error) throw new Error("No se pudieron cargar los inscriptos");

  const list = z.array(z.object({ id: z.uuid(), student_id: z.uuid(), status: z.enum(["reservada", "asistio", "falto"]), students: person })).parse(enrolled.data);
  const options = z.array(person.extend({ id: z.uuid() })).parse(students.data)
    .map((s) => ({ id: s.id, name: `${s.last_name}, ${s.first_name}` }));
  const start = new Date(session.starts_at);
  const day = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Argentina/Buenos_Aires" });
  // La lista se pasa el mismo día de la clase.
  const rollCall = session.status !== "cancelada" && day.format(start) === day.format(new Date());
  const walkIns = z
    .array(z.object({ student_id: z.uuid(), students: person }))
    .parse(attended.data)
    .filter((a) => !list.some((e) => e.student_id === a.student_id));
  const canEnroll = member.role !== "profesor" && session.status !== "cancelada" && start > new Date();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="t-h1">{session.name}</h1>
        <p className="t-secondary">
          {dayLabel.format(start)} · {timeLabel.format(start)} · {session.booked}/{session.capacity}
          {session.status === "cancelada" && ` · Cancelada. ${session.cancel_reason ?? ""}`}
        </p>
      </div>
      <ul className="divide-y">
        {list.map((e) => (
          <li key={e.id} className="flex items-center justify-between gap-3 py-2">
            <span className="t-body">
              {e.students.first_name} {e.students.last_name}
              {e.status === "asistio" && <span className="text-ok"> · Vino</span>}
              {e.status === "falto" && <span className="text-danger"> · Faltó</span>}
            </span>
            <div className="flex flex-wrap justify-end gap-2">
              {rollCall && e.status !== "asistio" && (
                <ActionButton action={setAttendance.bind(null, e.student_id, session.id, true)} label="Vino" primary />
              )}
              {rollCall && e.status !== "falto" && (
                <ActionButton action={setAttendance.bind(null, e.student_id, session.id, false)} label="Faltó" />
              )}
              {member.role !== "profesor" && e.status === "reservada" && (
                <ActionButton action={cancel.bind(null, e.id)} label="Quitar" />
              )}
            </div>
          </li>
        ))}
      </ul>
      {walkIns.length > 0 && (
        <ul className="divide-y">
          {walkIns.map((a) => (
            <li key={a.student_id} className="flex items-center justify-between gap-3 py-2">
              <span className="t-body">{a.students.first_name} {a.students.last_name} · Sin reserva</span>
              {rollCall && (
                <ActionButton action={setAttendance.bind(null, a.student_id, session.id, false)} label="Quitar" />
              )}
            </li>
          ))}
        </ul>
      )}
      {rollCall && <WalkInForm sessionId={session.id} students={options} />}
      {canEnroll && <EnrollForm sessionId={session.id} students={options} />}
      {member.role === "administrador" && (
        <SessionForm
          id={session.id}
          date={new Intl.DateTimeFormat("en-CA", { timeZone: "America/Argentina/Buenos_Aires" }).format(start)}
          start={timeLabel.format(start)}
          end={timeLabel.format(new Date(session.ends_at))}
          capacity={session.capacity}
        />
      )}
    </div>
  );
}
