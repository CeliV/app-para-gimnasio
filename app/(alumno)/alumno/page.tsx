import type { Metadata } from "next";
import { requireMember } from "@/lib/auth/session";

export const metadata: Metadata = { title: "Inicio" };

export default async function StudentPage() {
  const member = await requireMember(["alumno"]);
  return <h1 className="t-h1">Hola, {member.full_name}</h1>;
}
