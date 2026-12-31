"use client";

import { useActionState } from "react";
import { METHOD_LABELS, PAYMENT_METHODS } from "@/lib/payments";
import { registerPayment, type PaymentState } from "./payment-actions";

const field = "min-h-12 w-full rounded-md border bg-card px-4 t-body";

export function PaymentForm({ studentId, dueDate }: { studentId: string; dueDate: string }) {
  const [state, action, pending] = useActionState<PaymentState, FormData>(
    registerPayment.bind(null, studentId, dueDate),
    {},
  );

  return (
    <form
      action={action}
      onSubmit={(event) => {
        if (!window.confirm("¿Registrar el pago? Después no se puede borrar.")) {
          event.preventDefault();
        }
      }}
      className="space-y-4"
    >
      <label className="block space-y-1">
        <span className="t-secondary">Monto ($)</span>
        <input name="amount" inputMode="numeric" required maxLength={10} autoComplete="off" defaultValue={state.amount} className={field} />
      </label>
      <label className="block space-y-1">
        <span className="t-secondary">Medio de pago</span>
        <select name="method" className={field}>
          {PAYMENT_METHODS.map((method) => (
            <option key={method} value={method}>
              {METHOD_LABELS[method]}
            </option>
          ))}
        </select>
      </label>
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
      <button type="submit" disabled={pending} className="t-button min-h-12 w-full rounded-md bg-primary text-primary-foreground disabled:opacity-50">
        {pending ? "Registrando…" : "Registrar un mes"}
      </button>
    </form>
  );
}
