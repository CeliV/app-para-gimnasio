"use client";

import { useActionState } from "react";
import type { BookingState } from "@/lib/booking-actions";

export function ActionButton({
  action,
  label,
  primary = false,
}: {
  action: () => Promise<BookingState>;
  label: string;
  primary?: boolean;
}) {
  const [state, run, pending] = useActionState<BookingState>(action, {});
  return (
    <form action={run} className="space-y-1">
      <button
        disabled={pending}
        className={`t-button min-h-12 rounded-md border px-4 disabled:opacity-50 ${primary ? "bg-primary text-primary-foreground" : ""}`}
      >
        {label}
      </button>
      {state.error && <p role="alert" className="t-secondary text-danger">{state.error}</p>}
    </form>
  );
}
