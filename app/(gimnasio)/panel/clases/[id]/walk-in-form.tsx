"use client";

import { useState, useTransition } from "react";
import { setAttendance } from "@/lib/attendance-actions";

export function WalkInForm({ sessionId, students }: { sessionId: string; students: { id: string; name: string }[] }) {
  const [studentId, setStudentId] = useState("");
  const [error, setError] = useState<string>();
  const [pending, start] = useTransition();
  return (
    <div className="space-y-2">
      <p className="t-secondary">Vino sin anotarse</p>
      <select aria-label="Alumno sin reserva" value={studentId} onChange={(e) => setStudentId(e.target.value)} className="t-body min-h-12 w-full rounded-md border bg-card px-3">
        <option value="">Elegí un alumno</option>
        {students.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
      </select>
      <button
        type="button"
        disabled={pending || !studentId}
        onClick={() => start(async () => setError((await setAttendance(studentId, sessionId, true)).error))}
        className="t-button min-h-12 w-full rounded-md border disabled:opacity-50"
      >
        Marcar presente
      </button>
      {error && <p role="alert" className="t-body text-danger">{error}</p>}
    </div>
  );
}
