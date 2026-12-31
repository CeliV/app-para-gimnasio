import type { Metadata } from "next";
import { requireMember } from "@/lib/auth/session";
import { getOwnStudent } from "@/lib/student-data";
import { getOwnProgress } from "@/lib/workouts-data";

export const metadata: Metadata = { title: "Mi progreso" };

const dateFormat = new Intl.DateTimeFormat("es-AR", {
  dateStyle: "short",
  timeZone: "America/Argentina/Buenos_Aires",
});
const kg = new Intl.NumberFormat("es-AR", { maximumFractionDigits: 2 });

export default async function ProgressPage() {
  await requireMember(["alumno"]);
  const student = await getOwnStudent();
  const progress = student ? await getOwnProgress(student.id) : [];

  return (
    <div className="space-y-4">
      <h1 className="t-h1">Mi progreso</h1>
      {progress.length === 0 && <p className="t-body">Guardá tu primer entrenamiento para ver tu progreso.</p>}
      {progress.map(({ id, name, sessions }) => {
        const [last, previous] = sessions;
        const diff = previous ? last.weight - previous.weight : null;
        return (
          <section key={id} className="space-y-2 rounded-md border bg-card p-4">
            <h2 className="t-h3">{name}</h2>
            <p className="t-body font-mono tabular-nums">
              {previous && `${kg.format(previous.weight)} → `}
              {kg.format(last.weight)} kg
              {diff !== null && diff !== 0 && ` (${diff > 0 ? "+" : ""}${kg.format(diff)})`}
            </p>
            <ul className="t-secondary font-mono tabular-nums">
              {sessions.slice(0, 8).map((session) => (
                <li key={session.date} className="flex justify-between">
                  <span>{dateFormat.format(new Date(session.date))}</span>
                  <span>{kg.format(session.weight)} kg</span>
                </li>
              ))}
            </ul>
          </section>
        );
      })}
    </div>
  );
}
