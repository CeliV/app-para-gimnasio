import Link from "next/link";
import { signOut } from "@/lib/auth/actions";
import { ROLE_LABELS, STAFF_ROLES } from "@/lib/auth/roles";
import { requireMember } from "@/lib/auth/session";

export default async function PanelLayout({ children }: { children: React.ReactNode }) {
  const member = await requireMember(STAFF_ROLES);

  return (
    <div className="mx-auto max-w-3xl p-4">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b pb-4">
        <div>
          <p className="t-h3">{member.full_name}</p>
          <p className="t-secondary">{ROLE_LABELS[member.role]}</p>
        </div>
        <nav className="flex flex-wrap items-center gap-2">
          <Link href="/panel" className="t-button flex min-h-12 items-center px-3">
            Inicio
          </Link>
          <Link href="/panel/alumnos" className="t-button flex min-h-12 items-center px-3">
            Alumnos
          </Link>
          <Link href="/panel/rutinas" className="t-button flex min-h-12 items-center px-3">
            Rutinas
          </Link>
          {member.role !== "profesor" && (
            <Link href="/panel/asistencia" className="t-button flex min-h-12 items-center px-3">
              Hoy
            </Link>
          )}
          <Link href="/panel/clases" className="t-button flex min-h-12 items-center px-3">
            Clases
          </Link>
          {member.role === "administrador" && (
            <Link href="/panel/usuarios" className="t-button flex min-h-12 items-center px-3">
              Usuarios
            </Link>
          )}
          <form action={signOut}>
            <button className="t-button min-h-12 rounded-md border px-4">Salir</button>
          </form>
        </nav>
      </header>
      <main className="py-6">{children}</main>
    </div>
  );
}
