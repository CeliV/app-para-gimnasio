import { z } from "zod";

export const roleSchema = z.enum(["administrador", "recepcion", "profesor", "alumno"]);
export type Role = z.infer<typeof roleSchema>;

export const STAFF_ROLES: readonly Role[] = ["administrador", "recepcion", "profesor"];

export const ROLE_LABELS: Record<Role, string> = {
  administrador: "Administrador",
  recepcion: "Recepción",
  profesor: "Profesor",
  alumno: "Alumno",
};

export function homeFor(role: Role): string {
  return role === "alumno" ? "/alumno" : "/panel";
}
