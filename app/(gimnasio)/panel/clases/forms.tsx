"use client";

import { useActionState, useState, useTransition } from "react";
import { book, type BookingState } from "@/lib/booking-actions";
import { TEMPLATE_STATUSES, WEEKDAYS } from "@/lib/classes";
import { cancelSession, saveSettings, saveTemplate, updateSession, type FormState } from "./actions";

const field = "t-body min-h-12 w-full rounded-md border bg-card px-3";
const submit = "t-button min-h-12 w-full rounded-md bg-primary text-primary-foreground disabled:opacity-50";

function Messages({ state }: { state: FormState }) {
  return (
    <>
      {state.error && <p role="alert" className="t-body text-danger">{state.error}</p>}
      {state.success && <p role="status" className="t-body text-ok">{state.success}</p>}
    </>
  );
}

// onSubmit en lugar de action: React no borra lo escrito al guardar.
function useKeptForm(action: (state: FormState, data: FormData) => Promise<FormState>) {
  const [state, run, pending] = useActionState<FormState, FormData>(action, {});
  const [, start] = useTransition();
  const onSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    start(() => run(data));
  };
  return { state, onSubmit, pending };
}

export type Template = {
  id: string | null;
  name: string;
  teacher: string;
  weekdays: number[];
  start: string;
  end: string;
  capacity: number;
  status: (typeof TEMPLATE_STATUSES)[number];
};

export function TemplateForm({ template, teachers }: { template: Template; teachers: { id: string; name: string }[] }) {
  const { state, onSubmit, pending } = useKeptForm(saveTemplate.bind(null, template.id));
  return (
    <form onSubmit={onSubmit} className="space-y-3 py-3">
      <label className="block"><span className="t-secondary">Nombre</span>
        <input name="name" required maxLength={80} defaultValue={template.name} className={field} />
      </label>
      <label className="block"><span className="t-secondary">Profesor</span>
        <select name="teacher" defaultValue={template.teacher} className={field}>
          <option value="">Sin asignar</option>
          {teachers.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
        </select>
      </label>
      <fieldset className="flex flex-wrap gap-3">
        <legend className="t-secondary">Días</legend>
        {[1, 2, 3, 4, 5, 6, 0].map((day) => (
          <label key={day} className="flex min-h-12 items-center gap-2">
            <input type="checkbox" name="weekdays" value={day} defaultChecked={template.weekdays.includes(day)} className="size-6" />
            <span className="t-body">{WEEKDAYS[day]}</span>
          </label>
        ))}
      </fieldset>
      <div className="grid grid-cols-3 gap-2">
        <label><span className="t-secondary">Desde</span><input type="time" name="start" required defaultValue={template.start} className={field} /></label>
        <label><span className="t-secondary">Hasta</span><input type="time" name="end" required defaultValue={template.end} className={field} /></label>
        <label><span className="t-secondary">Cupo</span><input type="number" name="capacity" min={1} max={500} required defaultValue={template.capacity} className={field} /></label>
      </div>
      <label className="block"><span className="t-secondary">Estado</span>
        <select name="status" defaultValue={template.status} className={field}>
          {TEMPLATE_STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
        </select>
      </label>
      <Messages state={state} />
      <button disabled={pending} className={submit}>{template.id ? "Guardar cambios" : "Crear clase"}</button>
    </form>
  );
}

export type Settings = {
  cancel_limit_minutes: number;
  max_booking_advance_days: number;
  sessions_ahead_weeks: number;
  class_capacity: number;
  class_duration_minutes: number;
  who_can_book: string;
};

export function SettingsForm({ settings }: { settings: Settings }) {
  const { state, onSubmit, pending } = useKeptForm(saveSettings);
  const numbers = [
    ["cancel_limit_minutes", "Cancelar hasta (minutos antes)"],
    ["max_booking_advance_days", "Reservar con hasta (días) de anticipación"],
    ["sessions_ahead_weeks", "Semanas que se generan por adelantado"],
    ["class_capacity", "Cupo para clases nuevas"],
    ["class_duration_minutes", "Duración para clases nuevas (minutos)"],
  ] as const;
  return (
    <form onSubmit={onSubmit} className="space-y-3 py-3">
      {numbers.map(([name, label]) => (
        <label key={name} className="block"><span className="t-secondary">{label}</span>
          <input type="number" name={name} required min={0} defaultValue={settings[name]} className={field} />
        </label>
      ))}
      <label className="block"><span className="t-secondary">Quién puede reservar</span>
        <select name="who_can_book" defaultValue={settings.who_can_book} className={field}>
          <option value="socios_al_dia">Socios con la cuota al día</option>
          <option value="todos_los_socios">Todos los socios activos</option>
        </select>
      </label>
      <Messages state={state} />
      <button disabled={pending} className={submit}>Guardar configuración</button>
    </form>
  );
}

export function SessionForm({ id, date, start, end, capacity }: { id: string; date: string; start: string; end: string; capacity: number }) {
  const edit = useKeptForm(updateSession.bind(null, id));
  const stop = useKeptForm(cancelSession.bind(null, id));
  return (
    <div className="space-y-6">
      <form onSubmit={edit.onSubmit} className="space-y-3">
        <input type="hidden" name="date" value={date} />
        <div className="grid grid-cols-3 gap-2">
          <label><span className="t-secondary">Desde</span><input type="time" name="start" required defaultValue={start} className={field} /></label>
          <label><span className="t-secondary">Hasta</span><input type="time" name="end" required defaultValue={end} className={field} /></label>
          <label><span className="t-secondary">Cupo</span><input type="number" name="capacity" min={1} max={500} required defaultValue={capacity} className={field} /></label>
        </div>
        <Messages state={edit.state} />
        <button disabled={edit.pending} className={submit}>Guardar solo esta fecha</button>
      </form>
      <form onSubmit={stop.onSubmit} className="space-y-3">
        <input name="reason" maxLength={200} placeholder="Motivo (feriado, profesor ausente…)" aria-label="Motivo" className={field} />
        <Messages state={stop.state} />
        <button disabled={stop.pending} className="t-button min-h-12 w-full rounded-md border">Cancelar esta fecha</button>
      </form>
    </div>
  );
}

export function EnrollForm({ sessionId, students }: { sessionId: string; students: { id: string; name: string }[] }) {
  const [studentId, setStudentId] = useState("");
  const [state, setState] = useState<BookingState>({});
  const [pending, start] = useTransition();
  return (
    <div className="space-y-2">
      <select aria-label="Alumno" value={studentId} onChange={(e) => setStudentId(e.target.value)} className={field}>
        <option value="">Elegí un alumno</option>
        {students.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
      </select>
      <button type="button" disabled={pending || !studentId} className={submit}
        onClick={() => start(async () => setState(await book(sessionId, studentId)))}>
        Anotar
      </button>
      {state.error && <p role="alert" className="t-body text-danger">{state.error}</p>}
    </div>
  );
}
