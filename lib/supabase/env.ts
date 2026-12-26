import { z } from "zod";

const schema = z.object({
  url: z.url(),
  publishableKey: z.string().min(1),
});

export function supabaseEnv() {
  const result = schema.safeParse({
    url: process.env.NEXT_PUBLIC_SUPABASE_URL,
    publishableKey: process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
  });
  if (!result.success) {
    throw new Error("Faltan las variables de Supabase en .env.local");
  }
  return result.data;
}
