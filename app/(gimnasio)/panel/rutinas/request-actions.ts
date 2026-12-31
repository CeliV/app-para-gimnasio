"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireMember } from "@/lib/auth/session";
import { EDITOR_ROLES } from "@/lib/routines";
import { createClient } from "@/lib/supabase/server";

export async function resolveRequest(requestId: string, status: "aprobada" | "rechazada") {
  await requireMember(EDITOR_ROLES);
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const { error } = await supabase
    .from("routine_change_requests")
    .update({
      status: z.enum(["aprobada", "rechazada"]).parse(status),
      resolved_by: user!.id,
      resolved_at: new Date().toISOString(),
    })
    .eq("id", z.uuid().parse(requestId))
    .eq("status", "pendiente");
  if (error) throw new Error("No se pudo resolver el pedido");
  revalidatePath("/panel/rutinas");
}
