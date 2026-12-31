import type { Metadata } from "next";
import Link from "next/link";
import { z } from "zod";
import { STAFF_ROLES } from "@/lib/auth/roles";
import { requireMember } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { ChangeRequests } from "./requests";

export const metadata: Metadata = { title: "Rutinas" };

const schema = z.array(
  z.object({ id: z.uuid(), name: z.string(), archived_at: z.string().nullable() }),
);

export default async function RoutinesPage() {
  const member = await requireMember(STAFF_ROLES);
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("routines")
    .select("id, name, archived_at")
    .is("owner_student_id", null)
    .order("name");
  if (error) throw new Error("No se pudieron cargar las rutinas");
  const routines = schema.parse(data);

  return (
    <div className="space-y-6">
      <h1 className="t-h1">Rutinas</h1>
      {member.role !== "recepcion" && <ChangeRequests />}
      {member.role !== "recepcion" && (
        <div className="flex gap-2">
          <Link href="/panel/rutinas/nueva" className="t-button flex min-h-12 items-center rounded-md bg-primary px-4 text-primary-foreground">
            Nueva rutina
          </Link>
          <Link href="/panel/rutinas/ejercicios" className="t-button flex min-h-12 items-center rounded-md border px-4">
            Ejercicios
          </Link>
        </div>
      )}
      {routines.length === 0 ? (
        <p className="t-body">Todavía no hay rutinas.</p>
      ) : (
        <ul className="divide-y">
          {routines.map((routine) => (
            <li key={routine.id}>
              <Link href={`/panel/rutinas/${routine.id}`} className="t-body flex min-h-12 items-center">
                {routine.name}
                {routine.archived_at && " (archivada)"}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
