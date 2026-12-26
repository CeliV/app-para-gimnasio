import "server-only";
import { redirect } from "next/navigation";
import { cache } from "react";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { homeFor, roleSchema, type Role } from "./roles";

const memberSchema = z.object({
  id: z.uuid(),
  gym_id: z.uuid(),
  role: roleSchema,
  full_name: z.string(),
});

export type Member = z.infer<typeof memberSchema>;

export const getMember = cache(async (): Promise<Member | null> => {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const { data, error } = await supabase
    .from("gym_members")
    .select("id, gym_id, role, full_name")
    .eq("user_id", user.id)
    .eq("active", true)
    .maybeSingle();

  if (error) throw new Error("No se pudo leer el usuario del gimnasio");
  return data ? memberSchema.parse(data) : null;
});

export async function requireMember(allowed: readonly Role[]): Promise<Member> {
  const member = await getMember();
  if (!member) redirect("/login");
  if (!allowed.includes(member.role)) redirect(homeFor(member.role));
  return member;
}
