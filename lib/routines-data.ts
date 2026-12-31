import "server-only";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";

export async function listExercises() {
  const supabase = await createClient();
  const { data, error } = await supabase.from("exercises").select("id, name").order("name");
  if (error) throw new Error("No se pudieron cargar los ejercicios");
  return z.array(z.object({ id: z.uuid(), name: z.string() })).parse(data);
}
