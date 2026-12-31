import Link from "next/link";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { resolveRequest } from "./request-actions";

const schema = z.array(
  z.object({
    id: z.uuid(),
    student_id: z.uuid(),
    message: z.string().nullable(),
    students: z.object({ first_name: z.string(), last_name: z.string() }),
  }),
);

export async function ChangeRequests() {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("routine_change_requests")
    .select("id, student_id, message, students(first_name, last_name)")
    .eq("status", "pendiente")
    .order("created_at");
  if (error) throw new Error("No se pudieron cargar los pedidos");
  const requests = schema.parse(data);
  if (requests.length === 0) return null;

  return (
    <section className="space-y-3">
      <h2 className="t-h2">Pedidos de cambio</h2>
      <p className="t-secondary">Después de aprobar, asignale la rutina nueva.</p>
      <ul className="space-y-3">
        {requests.map((request) => (
          <li key={request.id} className="space-y-2 rounded-md border p-4">
            <Link href={`/panel/alumnos/${request.student_id}`} className="t-h3 flex min-h-12 items-center">
              {request.students.first_name} {request.students.last_name}
            </Link>
            <p className="t-body">{request.message}</p>
            <div className="flex gap-2">
              <form action={resolveRequest.bind(null, request.id, "aprobada")}>
                <button className="t-button min-h-12 rounded-md bg-primary px-4 text-primary-foreground">Aprobar</button>
              </form>
              <form action={resolveRequest.bind(null, request.id, "rechazada")}>
                <button className="t-button min-h-12 rounded-md border px-4">Rechazar</button>
              </form>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
