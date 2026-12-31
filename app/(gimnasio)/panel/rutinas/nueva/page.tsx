import type { Metadata } from "next";
import { requireMember } from "@/lib/auth/session";
import { EDITOR_ROLES } from "@/lib/routines";
import { listExercises } from "@/lib/routines-data";
import { RoutineEditor } from "../routine-editor";

export const metadata: Metadata = { title: "Nueva rutina" };

export default async function NewRoutinePage() {
  await requireMember(EDITOR_ROLES);
  const exercises = await listExercises();
  return (
    <div className="space-y-6">
      <h1 className="t-h1">Nueva rutina</h1>
      <RoutineEditor id={null} initialName="" initialDescription="" initialRows={[]} exercises={exercises} />
    </div>
  );
}
