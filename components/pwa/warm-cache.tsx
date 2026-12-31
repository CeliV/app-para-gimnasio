"use client";

import { useEffect } from "react";

export const PAGES_CACHE = "alumno-paginas";

// Guarda las pantallas del alumno para verlas sin internet.
export function WarmCache({ urls }: { urls: string[] }) {
  const list = urls.join("|");
  useEffect(() => {
    if (!("caches" in window) || !navigator.onLine) return;
    void caches.open(PAGES_CACHE).then(async (cache) => {
      for (const url of list.split("|")) {
        try {
          const response = await fetch(url);
          if (response.ok && !response.redirected) await cache.put(url, response);
        } catch {
          return;
        }
      }
    });
  }, [list]);
  return null;
}
