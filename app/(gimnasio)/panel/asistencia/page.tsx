import type { Metadata } from "next";
import { z } from "zod";
import { ActionButton } from "@/components/classes/action-button";
import { setAttendance } from "@/lib/attendance-actions";
import { requireMember } from "@/lib/auth/session";
import { timeLabel } from "@/lib/classes";
import { searchFilters } from "@/lib/students/search";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Hoy" };

const found = z.array(
  z.object({
    id: z.uuid(),
    member_number: z.number().nullable(),
    first_name: z.string(),
    last_name: z.string(),
    display_status: z.string(),
  }),
);
const entries = z.array(
  z.object({
    student_id: z.uuid(),
    created_at: z.string(),
    students: z.object({ first_name: z.string(), last_name: z.string() }),
  }),
);

export default async function TodayPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string | string[] }>;
}) {
  await requireMember(["administrador", "recepcion"]);
  const { q } = await searchParams;
  const search = typeof q === "string" ? q.trim().slice(0, 80) : "";
  const supabase = await createClient();
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Argentina/Buenos_Aires" }).format(new Date());

  const log = await supabase
    .from("attendance")
    .select("student_id, created_at, students(first_name, last_name)")
    .eq("attended_on", today)
    .order("created_at", { ascending: false });
  if (log.error) throw new Error("No se pudieron cargar los ingresos");
  const todayList = entries.parse(log.data);
  const present = new Set(todayList.map((e) => e.student_id));

  const filters = searchFilters(search);
  let results: z.infer<typeof found> = [];
  if (filters.length > 0) {
    let query = supabase
      .from("students_overview")
      .select("id, member_number, first_name, last_name, display_status")
      .neq("status", "baja")
      .order("last_name")
      .limit(10);
    for (const filter of filters) query = query.or(filter);
    const { data, error } = await query;
    if (error) throw new Error("No se pudo buscar");
    results = found.parse(data);
  }

  return (
    <div className="space-y-6">
      <h1 className="t-h1">Hoy</h1>
      <form role="search" className="flex gap-2">
        <input name="q" type="search" maxLength={80} defaultValue={search} autoFocus aria-label="Nombre o número de socio" placeholder="Nombre o N.º de socio" className="t-body min-h-12 w-full rounded-md border bg-card px-4" />
        <button className="t-button min-h-12 rounded-md border px-4">Buscar</button>
      </form>
      {search && results.length === 0 && <p className="t-body">No hay alumnos que coincidan.</p>}
      <ul className="divide-y">
        {results.map((s) => (
          <li key={s.id} className="flex items-center justify-between gap-3 py-2">
            <div>
              <p className="t-body">{s.last_name}, {s.first_name}</p>
              <p className={`t-secondary ${s.display_status === "vencido" ? "text-danger" : ""}`}>
                Socio {s.member_number}
                {s.display_status === "vencido" && " · Cuota vencida"}
              </p>
            </div>
            {present.has(s.id) ? (
              <span className="t-button text-ok">Ya ingresó</span>
            ) : (
              <ActionButton action={setAttendance.bind(null, s.id, null, true)} label="Presente" primary />
            )}
          </li>
        ))}
      </ul>
      <section className="space-y-2">
        <h2 className="t-h2">Ingresos ({todayList.length})</h2>
        <ul className="divide-y">
          {todayList.map((e) => (
            <li key={e.student_id} className="flex items-center justify-between gap-3 py-2">
              <span className="t-body">
                {timeLabel.format(new Date(e.created_at))} · {e.students.first_name} {e.students.last_name}
              </span>
              <ActionButton action={setAttendance.bind(null, e.student_id, null, false)} label="Deshacer" />
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
