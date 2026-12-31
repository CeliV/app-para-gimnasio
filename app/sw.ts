/// <reference lib="webworker" />
import type { PrecacheEntry, SerwistGlobalConfig } from "serwist";
import { NetworkFirst, Serwist } from "serwist";

declare global {
  interface WorkerGlobalScope extends SerwistGlobalConfig {
    __SW_MANIFEST: (PrecacheEntry | string)[] | undefined;
  }
}
declare const self: ServiceWorkerGlobalScope;

// Solo pantallas del alumno. La ficha de salud y el panel nunca se guardan.
const OFFLINE_PAGES = /^\/alumno(\/rutinas(\/[^/]+)?|\/progreso)?$/;

const serwist = new Serwist({
  precacheEntries: self.__SW_MANIFEST,
  skipWaiting: true,
  clientsClaim: true,
  runtimeCaching: [
    {
      matcher: ({ request, url, sameOrigin }) =>
        sameOrigin && request.mode === "navigate" && OFFLINE_PAGES.test(url.pathname),
      handler: new NetworkFirst({
        cacheName: "alumno-paginas",
        networkTimeoutSeconds: 4,
        plugins: [
          {
            // No guardar redirecciones al login.
            cacheWillUpdate: async ({ response }) =>
              response.status === 200 && !response.redirected ? response : null,
          },
        ],
      }),
    },
  ],
  fallbacks: {
    entries: [{ url: "/sin-conexion", matcher: ({ request }) => request.destination === "document" }],
  },
});

serwist.addEventListeners();
