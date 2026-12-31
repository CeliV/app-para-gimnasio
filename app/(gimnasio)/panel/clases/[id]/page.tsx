import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { z } from "zod";
import { ActionButton } from "@/components/classes/action-button";
import { STAFF_ROLES } from "@/lib/auth/roles";
import { requireMember } from "@/lib/auth/session";
import { cancel } from "@/lib/booking-actions";
import { dayLabel, timeLabel } from "@/lib/classes";
import { listSessions } from "@/lib/classes-data";
import { createClient } from "@/lib/supabase/server";
import { EnrollForm, SessionForm } from "../forms";

export const metadata: Metadata = { title: "Clase" };

const person = z.object({ first_name: z.string(), last_name: z.string() });

export default async function SessionPage({ params }: { params: Promise<{ id: string }> }) {
  const member = await requireMember(STAFF_ROLES);
  const { id } = await params;
  const session = (await listSessions(90)).find((s) => s.id === id);
  if (!session) notFound();

  const supabase = await createClient();
  const [enrolled, students] = await Promise.all([
    supabase.from("class_enrollments").select("id, students(first_name, last_name)").eq("session_id", session.id).eq("status", "reservada"),
    supabase.from("students").select("id, first_name, last_name").in("status", ["activo", "prueba", "interesado"]).order("last_name").limit(1000),
  ]);
  if (enrolled.error || students.error) throw new Error("No se pudieron cargar los inscriptos");

  const list = z.array(z.object({ id: z.uuid(), students: person })).parse(enrolled.data);
  const options = z.array(person.extend({ id: z.uuid() })).parse(students.data)
    .map((s) => ({ id: s.id, name: `${s.last_name}, ${s.first_name}` }));
  const start = new Date(session.starts_at);
  const canEnroll = member.role !== "profesor" && session.status !== "cancelada";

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
            <span className="t-body">{e.students.first_name} {e.students.last_name}</span>
            {member.role !== "profesor" && <ActionButton action={cancel.bind(null, e.id)} label="Quitar" />}
          </li>
        ))}
      </ul>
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
