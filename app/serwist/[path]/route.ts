import { createSerwistRoute } from "@serwist/turbopack";

export const { dynamic, dynamicParams, revalidate, generateStaticParams, GET } = createSerwistRoute({
  swSrc: "app/sw.ts",
  useNativeEsbuild: true,
  // Cambia en cada build para renovar la pantalla sin conexión.
  additionalPrecacheEntries: [{ url: "/sin-conexion", revision: crypto.randomUUID() }],
});
