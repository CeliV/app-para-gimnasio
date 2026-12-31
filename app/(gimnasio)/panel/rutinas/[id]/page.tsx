import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { z } from "zod";
import { STAFF_ROLES } from "@/lib/auth/roles";
import { requireMember } from "@/lib/auth/session";
import { listExercises } from "@/lib/routines-data";
import { createClient } from "@/lib/supabase/server";
import { setArchived } from "../actions";
import { AssignForm } from "../assign-form";
import { RoutineEditor } from "../routine-editor";

export const metadata: Metadata = { title: "Rutina" };

const routineSchema = z.object({
  name: z.string(),
  description: z.string().nullable(),
  archived_at: z.string().nullable(),
  owner_student_id: z.uuid().nullable(),
});
const rowsSchema = z.array(
  z.object({
    id: z.uuid(),
    exercise_id: z.uuid(),
    day_number: z.number(),
    sets: z.number(),
    reps: z.number(),
    target_weight_kg: z.coerce.number().nullable(),
  }),
);
const studentsSchema = z.array(
  z.object({ id: z.uuid(), first_name: z.string(), last_name: z.string() }),
);

export default async function RoutinePage({ params }: { params: Promise<{ id: string }> }) {
  const member = await requireMember(STAFF_ROLES);
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();

  const supabase = await createClient();
  const [routine, rows, students, exercises] = await Promise.all([
    supabase.from("routines").select("name, description, archived_at, owner_student_id").eq("id", id).maybeSingle(),
    supabase
      .from("routine_exercises")
      .select("id, exercise_id, day_number, sets, reps, target_weight_kg")
      .eq("routine_id", id)
      .order("day_number")
      .order("position"),
    supabase.from("students").select("id, first_name, last_name").neq("status", "baja").order("last_name").limit(1000),
    listExercises(),
  ]);
  if (routine.error || rows.error || students.error) throw new Error("No se pudo cargar la rutina");
  if (!routine.data) notFound();

  const data = routineSchema.parse(routine.data);
  const list = rowsSchema.parse(rows.data);
  const canEdit = member.role !== "recepcion" && !data.owner_student_id;

  if (!canEdit) {
    const names = new Map(exercises.map((e) => [e.id, e.name]));
    return (
      <div className="space-y-4">
        <h1 className="t-h1">{data.name}</h1>
        {data.owner_student_id && <p className="t-secondary">Versión modificada por el alumno.</p>}
        <ul className="divide-y">
          {list.map((row) => (
            <li key={row.id} className="t-body py-2">
              Día {row.day_number} · {names.get(row.exercise_id)} · {row.sets} × {row.reps}
              {row.target_weight_kg !== null && ` · ${row.target_weight_kg} kg`}
            </li>
          ))}
        </ul>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <div>
        <h1 className="t-h1">{data.name}</h1>
        <p className="t-secondary">Los cambios se ven en todos los alumnos que la tienen asignada.</p>
      </div>
      <RoutineEditor
        id={id}
        initialName={data.name}
        initialDescription={data.description ?? ""}
        initialRows={list.map((row) => ({
          key: row.id,
          exercise_id: row.exercise_id,
          day_number: String(row.day_number),
          sets: String(row.sets),
          reps: String(row.reps),
          target_weight_kg: row.target_weight_kg === null ? "" : String(row.target_weight_kg),
        }))}
        exercises={exercises}
      />
      {!data.archived_at && (
        <section className="space-y-3">
          <h2 className="t-h2">Asignar a alumnos</h2>
          <AssignForm
            routineId={id}
            students={studentsSchema.parse(students.data).map((s) => ({
              id: s.id,
              name: `${s.last_name}, ${s.first_name}`,
            }))}
          />
        </section>
      )}
      <form action={setArchived.bind(null, id, !data.archived_at)}>
        <button className="t-button min-h-12 rounded-md border px-4">
          {data.archived_at ? "Recuperar rutina" : "Archivar rutina"}
        </button>
      </form>
    </div>
  );
}
