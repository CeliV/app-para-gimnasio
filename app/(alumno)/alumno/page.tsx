import type { Metadata } from "next";
import Link from "next/link";
import { requireMember } from "@/lib/auth/session";
import { listExercises } from "@/lib/routines-data";
import { getOwnStudent, listOwnAssignments, listRoutineExercises } from "@/lib/student-data";
import { createClient } from "@/lib/supabase/server";
import { getOwnProgress } from "@/lib/workouts-data";
import { ChangeForm } from "./change-form";
import { WarmCache } from "@/components/pwa/warm-cache";
import { WorkoutForm } from "./workout-form";

export const metadata: Metadata = { title: "Mi rutina" };

export default async function StudentPage({
  searchParams,
}: {
  searchParams: Promise<{ dia?: string | string[] }>;
}) {
  const member = await requireMember(["alumno"]);
  const student = await getOwnStudent();
  if (!student) return <p className="t-body">Tu cuenta no tiene ficha. Consultá en el gimnasio.</p>;

  const current = (await listOwnAssignments(student.id)).find((item) => !item.ends_on);
  const supabase = await createClient();
  const pending = await supabase
    .from("routine_change_requests")
    .select("id")
    .eq("student_id", student.id)
    .eq("status", "pendiente")
    .limit(1);
  if (pending.error) throw new Error("No se pudieron cargar tus pedidos");

  const [rows, exercises, progress] = current
    ? await Promise.all([
        listRoutineExercises(current.routine_id),
        listExercises(),
        getOwnProgress(student.id),
      ])
    : [[], [], []];
  const days = [...new Set(rows.map((row) => row.day_number))];
  const requested = Number((await searchParams).dia);
  const day = days.includes(requested) ? requested : days[0];
  const lastWeight = new Map(progress.map((item) => [item.id, item.sessions[0].weight]));

  return (
    <div className="space-y-6">
      <p className="t-secondary">Hola, {member.full_name}</p>
      <h1 className="t-h1">Mi rutina</h1>
      {!current ? (
        <p className="t-body">Todavía no tenés una rutina asignada.</p>
      ) : (
        <>
          <div>
            <p className="t-h3">{current.routines.name}</p>
            <p className="t-secondary">{current.routines.description}</p>
          </div>
          <WarmCache urls={["/alumno", ...days.map((d) => `/alumno?dia=${d}`), "/alumno/rutinas", "/alumno/progreso"]} />
          <nav aria-label="Días" className="flex gap-2 overflow-x-auto">
            {days.map((item) => (
              <Link
                key={item}
                href={`/alumno?dia=${item}`}
                aria-current={item === day ? "page" : undefined}
                className={`t-button flex min-h-12 shrink-0 items-center rounded-md border px-4 ${
                  item === day ? "bg-primary text-primary-foreground" : ""
                }`}
              >
                Día {item}
              </Link>
            ))}
          </nav>
          <WorkoutForm
            key={day}
            studentId={student.id}
            routineId={current.routine_id}
            day={day}
            exercises={exercises}
            initialRows={rows
              .filter((row) => row.day_number === day)
              .map((row) => ({
                key: row.id,
                exercise_id: row.exercise_id,
                sets: String(row.sets),
                reps: String(row.reps),
                weight: String(lastWeight.get(row.exercise_id) ?? row.target_weight_kg ?? ""),
              }))}
          />
          {pending.data.length > 0 ? (
            <p className="t-body">Tu pedido de cambio está esperando al entrenador.</p>
          ) : (
            <ChangeForm />
          )}
        </>
      )}
    </div>
  );
}
