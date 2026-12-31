import Link from "next/link";
import { signOut } from "@/lib/auth/actions";
import { requireMember } from "@/lib/auth/session";

export default async function StudentLayout({ children }: { children: React.ReactNode }) {
  await requireMember(["alumno"]);

  return (
    <div className="mx-auto max-w-xl p-4">
      <header className="flex flex-wrap items-center justify-between gap-2 border-b pb-3">
        <nav className="flex flex-wrap gap-1">
          <Link href="/alumno" className="t-button flex min-h-12 items-center px-2">Mi rutina</Link>
          <Link href="/alumno/rutinas" className="t-button flex min-h-12 items-center px-2">Mis rutinas</Link>
          <Link href="/alumno/progreso" className="t-button flex min-h-12 items-center px-2">Mi progreso</Link>
          <Link href="/alumno/clases" className="t-button flex min-h-12 items-center px-2">Clases</Link>
          <Link href="/alumno/ficha" className="t-button flex min-h-12 items-center px-2">Mi ficha</Link>
        </nav>
        <form action={signOut}>
          <button className="t-button min-h-12 rounded-md border px-4">Salir</button>
        </form>
      </header>
      <main className="py-6">{children}</main>
    </div>
  );
}
