import type { Metadata } from "next";
import { z } from "zod";
import { requireMember } from "@/lib/auth/session";
import { TEMPLATE_STATUSES, WEEKDAYS } from "@/lib/classes";
import { createClient } from "@/lib/supabase/server";
import { SettingsForm, TemplateForm } from "../forms";

export const metadata: Metadata = { title: "Clases y horarios" };

const templates = z.array(
  z.object({
    id: z.uuid(),
    name: z.string(),
    teacher_member_id: z.uuid().nullable(),
    weekdays: z.array(z.number()),
    start_time: z.string(),
    end_time: z.string(),
    capacity: z.number(),
    status: z.enum(TEMPLATE_STATUSES),
  }),
);
const settingsRow = z.object({
  cancel_limit_minutes: z.number(),
  max_booking_advance_days: z.number(),
  sessions_ahead_weeks: z.number(),
  class_capacity: z.number(),
  class_duration_minutes: z.number(),
  who_can_book: z.string(),
});

export default async function SchedulesPage() {
  const admin = await requireMember(["administrador"]);
  const supabase = await createClient();
  const [list, teachers, settings] = await Promise.all([
    supabase.from("class_templates").select("id, name, teacher_member_id, weekdays, start_time, end_time, capacity, status").order("start_time"),
    supabase.from("gym_members").select("id, full_name").in("role", ["profesor", "administrador"]).eq("active", true).order("full_name"),
    supabase.from("gym_settings").select("cancel_limit_minutes, max_booking_advance_days, sessions_ahead_weeks, class_capacity, class_duration_minutes, who_can_book").eq("gym_id", admin.gym_id).single(),
  ]);
  if (list.error || teachers.error || settings.error) throw new Error("No se pudieron cargar las clases");

  const config = settingsRow.parse(settings.data);
  const staff = z.array(z.object({ id: z.uuid(), full_name: z.string() })).parse(teachers.data)
    .map((t) => ({ id: t.id, name: t.full_name }));
  const end = 18 * 60 + config.class_duration_minutes;
  const defaultEnd = `${String(Math.floor(end / 60) % 24).padStart(2, "0")}:${String(end % 60).padStart(2, "0")}`;

  return (
    <div className="space-y-4">
      <h1 className="t-h1">Clases y horarios</h1>
      {templates.parse(list.data).map((t) => (
        <details key={t.id} className="rounded-md border px-4">
          <summary className="t-body min-h-12 py-3">
            {t.name} · {t.weekdays.map((d) => WEEKDAYS[d]).join(", ")} · {t.start_time.slice(0, 5)}
            {t.status !== "activa" && ` (${t.status})`}
          </summary>
          <TemplateForm
            teachers={staff}
            template={{ id: t.id, name: t.name, teacher: t.teacher_member_id ?? "", weekdays: t.weekdays, start: t.start_time.slice(0, 5), end: t.end_time.slice(0, 5), capacity: t.capacity, status: t.status }}
          />
        </details>
      ))}
      <details className="rounded-md border px-4">
        <summary className="t-button min-h-12 py-3">Nueva clase</summary>
        <TemplateForm
          teachers={staff}
          template={{ id: null, name: "", teacher: "", weekdays: [], start: "18:00", end: defaultEnd, capacity: config.class_capacity, status: "activa" }}
        />
      </details>
      <details className="rounded-md border px-4">
        <summary className="t-button min-h-12 py-3">Configuración de reservas</summary>
        <SettingsForm settings={config} />
      </details>
    </div>
  );
}
