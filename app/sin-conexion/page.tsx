import type { Metadata } from "next";

export const metadata: Metadata = { title: "Sin conexión" };

export default function OfflinePage() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-sm flex-col justify-center gap-4 p-6">
      <h1 className="t-h1">Sin conexión</h1>
      <p className="t-body">Esta pantalla necesita internet.</p>
      {/* Enlace común: carga la copia guardada de la rutina. */}
      <a href="/alumno" className="t-button flex min-h-12 items-center justify-center rounded-md border">
        Ver mi rutina
      </a>
    </main>
  );
}
