import type { Metadata } from "next";
import { ActionButton } from "@/components/classes/action-button";
import { requireMember } from "@/lib/auth/session";
import { book, cancel } from "@/lib/booking-actions";
import { dayLabel, timeLabel } from "@/lib/classes";
import { listSessions, type ClassSession } from "@/lib/classes-data";
import { getOwnStudent } from "@/lib/student-data";

export const metadata: Metadata = { title: "Clases" };

export default async function StudentClassesPage() {
  await requireMember(["alumno"]);
  const student = await getOwnStudent();
  if (!student) return <p className="t-body">Tu cuenta no tiene ficha. Consultá en el gimnasio.</p>;
  const sessions = (await listSessions(90)).filter((s) => new Date(s.starts_at) > new Date());
  const mine = sessions.filter((s) => s.my_enrollment_id);

  const card = (session: ClassSession) => {
    const start = new Date(session.starts_at);
    return (
      <li key={session.id} className="flex items-center justify-between gap-3 rounded-md border bg-card p-4">
        <div>
          <p className="t-h3">{session.name}</p>
          <p className="t-secondary">
            {dayLabel.format(start)} · {timeLabel.format(start)} a {timeLabel.format(new Date(session.ends_at))}
          </p>
          <p className="t-secondary">
            {session.status === "cancelada"
              ? `Cancelada. ${session.cancel_reason ?? ""}`
              : `${Math.max(session.capacity - session.booked, 0)} lugares libres`}
          </p>
        </div>
        {session.status === "cancelada" ? null : session.my_enrollment_id ? (
          <ActionButton action={cancel.bind(null, session.my_enrollment_id)} label="Cancelar" />
        ) : session.booked >= session.capacity ? (
          <span className="t-button">Completa</span>
        ) : (
          <ActionButton action={book.bind(null, session.id, student.id)} label="Reservar" primary />
        )}
      </li>
    );
  };

  return (
    <div className="space-y-6">
      <section className="space-y-3">
        <h1 className="t-h1">Mis clases</h1>
        {mine.length === 0 && <p className="t-body">No tenés reservas.</p>}
        <ul className="space-y-2">{mine.map(card)}</ul>
      </section>
      <section className="space-y-3">
        <h2 className="t-h2">Clases disponibles</h2>
        <ul className="space-y-2">{sessions.filter((s) => !s.my_enrollment_id).map(card)}</ul>
      </section>
    </div>
  );
}
