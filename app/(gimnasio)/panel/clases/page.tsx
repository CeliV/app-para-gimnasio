import type { Metadata } from "next";
import Link from "next/link";
import { STAFF_ROLES } from "@/lib/auth/roles";
import { requireMember } from "@/lib/auth/session";
import { dayLabel, timeLabel } from "@/lib/classes";
import { listSessions } from "@/lib/classes-data";

export const metadata: Metadata = { title: "Clases" };

export default async function ClassesPage() {
  const member = await requireMember(STAFF_ROLES);
  const sessions = await listSessions(7);

  return (
    <div className="space-y-4">
      <h1 className="t-h1">Agenda semanal</h1>
      {member.role === "administrador" && (
        <Link href="/panel/clases/horarios" className="t-button inline-flex min-h-12 items-center rounded-md bg-primary px-4 text-primary-foreground">
          Clases y horarios
        </Link>
      )}
      {sessions.length === 0 && <p className="t-body">No hay clases programadas.</p>}
      <ul className="divide-y">
        {sessions.map((session) => (
          <li key={session.id}>
            <Link href={`/panel/clases/${session.id}`} className="flex min-h-12 items-center justify-between gap-3 py-2">
              <span>
                <span className="t-body block">{session.name}</span>
                <span className="t-secondary">
                  {dayLabel.format(new Date(session.starts_at))} · {timeLabel.format(new Date(session.starts_at))}
                  {session.teacher && ` · ${session.teacher}`}
                </span>
              </span>
              <span className="t-body font-mono tabular-nums">
                {session.status === "cancelada" ? "Cancelada" : `${session.booked}/${session.capacity}`}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
