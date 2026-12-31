"use client";

import { useActionState } from "react";
import { CONSENT_TEXT } from "@/lib/health/consent";
import type { HealthValues } from "@/lib/health/schema";
import { saveHealth, type HealthState } from "./actions";

const field = "min-h-12 w-full rounded-md border bg-card px-4 py-3 t-body";

export function HealthForm({
  studentId,
  initial,
  needsConsent,
  acceptLabel = "El alumno lo leyó y lo acepta",
}: {
  studentId: string;
  initial: HealthValues;
  needsConsent: boolean;
  acceptLabel?: string;
}) {
  const [state, action, pending] = useActionState<HealthState, FormData>(
    saveHealth.bind(null, studentId),
    {},
  );
  const values = state.values ?? initial;

  return (
    <form action={action} className="space-y-4">
      <label className="block space-y-1">
        <span className="t-secondary">Peso corporal (kg)</span>
        <input name="weight_kg" inputMode="decimal" maxLength={6} defaultValue={values.weight_kg} className={field} />
      </label>
      <label className="block space-y-1">
        <span className="t-secondary">Objetivo</span>
        <textarea name="goal" rows={2} maxLength={500} defaultValue={values.goal} className={field} />
      </label>
      <label className="block space-y-1">
        <span className="t-secondary">Lesiones</span>
        <textarea name="injuries" rows={3} maxLength={1000} defaultValue={values.injuries} className={field} />
      </label>
      <label className="block space-y-1">
        <span className="t-secondary">Contacto de emergencia</span>
        <input name="emergency_contact_name" maxLength={120} defaultValue={values.emergency_contact_name} className={field} />
      </label>
      <label className="block space-y-1">
        <span className="t-secondary">Teléfono de emergencia</span>
        <input name="emergency_contact_phone" type="tel" maxLength={25} defaultValue={values.emergency_contact_phone} className={field} />
      </label>
      {needsConsent && (
        <div className="space-y-2 rounded-md border p-4">
          <p className="t-body">{CONSENT_TEXT}</p>
          <label className="flex min-h-12 items-center gap-3">
            <input name="consent" type="checkbox" required className="size-6" />
            <span className="t-body">{acceptLabel}</span>
          </label>
        </div>
      )}
      {state.error && (
        <p role="alert" className="t-body text-danger">
          {state.error}
        </p>
      )}
      {state.success && (
        <p role="status" className="t-body text-ok">
          {state.success}
        </p>
      )}
      <button
        type="submit"
        disabled={pending}
        className="t-button min-h-12 w-full rounded-md bg-primary text-primary-foreground disabled:opacity-50"
      >
        {pending ? "Guardando…" : "Guardar ficha"}
      </button>
    </form>
  );
}
