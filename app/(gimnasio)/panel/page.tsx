import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { STAFF_ROLES } from "@/lib/auth/roles";
import { requireMember } from "@/lib/auth/session";

export const metadata: Metadata = { title: "Panel" };

export default async function PanelPage() {
  await requireMember(STAFF_ROLES);
  redirect("/panel/alumnos");
}
