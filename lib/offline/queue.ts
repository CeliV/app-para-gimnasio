import Dexie, { type EntityTable } from "dexie";
import { saveWorkout } from "@/app/(alumno)/alumno/workout-actions";
import type { WorkoutInput } from "@/lib/workouts";

type Pending = { workoutId: string; studentId: string; payload: WorkoutInput; error?: string };

const db = new Dexie("habitus") as Dexie & { pending: EntityTable<Pending, "workoutId"> };
db.version(1).stores({ pending: "workoutId, studentId" });

export const PENDING_EVENT = "habitus:pending";
const notify = () => window.dispatchEvent(new Event(PENDING_EVENT));

export async function enqueue(studentId: string, payload: WorkoutInput) {
  await db.pending.put({ workoutId: payload.workoutId, studentId, payload });
  notify();
}

export async function remove(workoutId: string) {
  await db.pending.delete(workoutId);
  notify();
}

// Cada alumno envía solo lo suyo, aunque compartan el celular.
export function listPending(studentId: string) {
  return db.pending.where("studentId").equals(studentId).toArray();
}

type FlushResult = "sent" | "pending" | { error: string };

// Envía del más viejo al más nuevo y devuelve qué pasó con "workoutId".
export async function flush(studentId: string, workoutId?: string): Promise<FlushResult> {
  const items = (await listPending(studentId)).sort((a, b) =>
    a.payload.performedAt.localeCompare(b.payload.performedAt),
  );
  let result: FlushResult = "pending";
  for (const item of items) {
    if (!navigator.onLine) break;
    try {
      const response = await saveWorkout(item.payload);
      if (response?.success) {
        await db.pending.delete(item.workoutId);
        if (item.workoutId === workoutId) result = "sent";
      } else if (response?.error && !response.retry) {
        await db.pending.update(item.workoutId, { error: response.error });
        if (item.workoutId === workoutId) result = { error: response.error };
      } else {
        break;
      }
    } catch {
      break; // Sin conexión: se reintenta después.
    }
  }
  notify();
  return result;
}
