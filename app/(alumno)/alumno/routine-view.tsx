import { listRoutineExercises } from "@/lib/student-data";

export async function RoutineView({ routineId }: { routineId: string }) {
  const rows = await listRoutineExercises(routineId);
  const days = [...new Set(rows.map((row) => row.day_number))];

  return (
    <div className="space-y-6">
      {days.map((day) => (
        <section key={day} className="space-y-2">
          <h2 className="t-h2">Día {day}</h2>
          <ul className="space-y-2">
            {rows
              .filter((row) => row.day_number === day)
              .map((row) => (
                <li key={row.id} className="rounded-md border bg-card p-4">
                  <p className="t-h3">{row.exercises.name}</p>
                  <p className="t-body font-mono tabular-nums">
                    {row.sets} × {row.reps}
                    {row.target_weight_kg !== null && ` · ${row.target_weight_kg} kg`}
                  </p>
                </li>
              ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
