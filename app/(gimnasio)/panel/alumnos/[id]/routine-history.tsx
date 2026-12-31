import Link from "next/link";
import { z } from "zod";
import { formatDate } from "@/lib/payments";
import { createClient } from "@/lib/supabase/server";

const schema = z.array(
  z.object({
    id: z.uuid(),
    routine_id: z.uuid(),
    starts_on: z.string(),
    ends_on: z.string().nullable(),
    routines: z.object({ name: z.string() }),
  }),
);

export async function RoutineHistory({ studentId }: { studentId: string }) {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("routine_assignments")
    .select("id, routine_id, starts_on, ends_on, routines(name)")
    .eq("student_id", studentId)
    .order("starts_on", { ascending: false });
  if (error) throw new Error("No se pudo cargar el historial de rutinas");
  const history = schema.parse(data);

  return (
    <section className="space-y-2">
      <h2 className="t-h2">Rutinas</h2>
      {history.length === 0 && <p className="t-body">Todavía no tiene rutina asignada.</p>}
      <ul className="divide-y">
        {history.map((item) => (
          <li key={item.id}>
            <Link href={`/panel/rutinas/${item.routine_id}`} className="flex min-h-12 items-center justify-between gap-4">
              <span className="t-body">{item.routines.name}</span>
              <span className="t-secondary">
                {formatDate(item.starts_on)}
                {item.ends_on ? ` al ${formatDate(item.ends_on)}` : " · vigente"}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
