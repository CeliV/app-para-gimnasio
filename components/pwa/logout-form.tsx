"use client";

import { PAGES_CACHE } from "./warm-cache";

export function LogoutForm({ action, children }: { action: () => Promise<void>; children: React.ReactNode }) {
  return (
    <form
      action={async () => {
        // Que la próxima persona no vea las pantallas guardadas.
        if ("caches" in window) await caches.delete(PAGES_CACHE);
        await action();
      }}
    >
      {children}
    </form>
  );
}
