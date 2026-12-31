"use client";

import { useActionState } from "react";
import { saveAbsenceDays, type SettingsState } from "./settings-actions";

export function AbsenceForm({ days }: { days: number }) {
  const [state, action, pending] = useActionState<SettingsState, FormData>(saveAbsenceDays, {});

  return (
    <form action={action} className="space-y-2">
      <label className="flex flex-wrap items-center gap-2">
        <span className="t-secondary">Días sin venir para figurar como ausentado</span>
        <input key={days} name="absence_days" type="number" min={1} max={365} required defaultValue={days} className="t-body min-h-12 w-24 rounded-md border bg-card px-4" />
        <button disabled={pending} className="t-button min-h-12 rounded-md border px-4 disabled:opacity-50">
          Guardar
        </button>
      </label>
      {state.error && (
        <p role="alert" className="t-body text-danger">
          {state.error}
        </p>
      )}
    </form>
  );
}
