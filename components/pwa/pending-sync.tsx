"use client";

import { useEffect, useState } from "react";
import { flush, listPending, PENDING_EVENT } from "@/lib/offline/queue";

export function PendingSync({ studentId }: { studentId: string }) {
  const [status, setStatus] = useState({ waiting: 0, error: "" });

  useEffect(() => {
    const read = async () => {
      const items = await listPending(studentId);
      setStatus({ waiting: items.length, error: items.find((i) => i.error)?.error ?? "" });
    };
    const send = () => void flush(studentId);
    window.addEventListener(PENDING_EVENT, read);
    window.addEventListener("online", send);
    send();
    return () => {
      window.removeEventListener(PENDING_EVENT, read);
      window.removeEventListener("online", send);
    };
  }, [studentId]);

  if (status.waiting === 0) return null;
  return (
    <p role="status" className="t-secondary mt-3 rounded-md border p-3">
      Entrenamientos sin enviar: {status.waiting}. {status.error}
    </p>
  );
}
