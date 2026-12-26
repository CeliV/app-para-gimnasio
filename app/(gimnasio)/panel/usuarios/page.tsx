import type { Metadata } from "next";
import { z } from "zod";
import { ROLE_LABELS, roleSchema } from "@/lib/auth/roles";
import { requireMember } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { CreateUserForm } from "./create-user-form";

export const metadata: Metadata = { title: "Usuarios" };

const listSchema = z.array(
  z.object({
    id: z.uuid(),
    full_name: z.string(),
    role: roleSchema,
    active: z.boolean(),
  }),
);

export default async function UsersPage() {
  await requireMember(["administrador"]);

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("gym_members")
    .select("id, full_name, role, active")
    .order("full_name");
  if (error) throw new Error("No se pudo cargar la lista de usuarios");
  const users = listSchema.parse(data);

  return (
    <div className="space-y-8">
      <h1 className="t-h1">Usuarios</h1>
      <ul className="divide-y">
        {users.map((user) => (
          <li key={user.id} className="flex justify-between gap-4 py-3">
            <span className="t-body">{user.full_name}</span>
            <span className="t-secondary">
              {ROLE_LABELS[user.role]}
              {!user.active && " (inactivo)"}
            </span>
          </li>
        ))}
      </ul>
      <section className="space-y-4">
        <h2 className="t-h2">Nueva cuenta</h2>
        <CreateUserForm />
      </section>
    </div>
  );
}
