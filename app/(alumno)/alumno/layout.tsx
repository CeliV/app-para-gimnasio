import { signOut } from "@/lib/auth/actions";
import { requireMember } from "@/lib/auth/session";

export default async function StudentLayout({ children }: { children: React.ReactNode }) {
  await requireMember(["alumno"]);

  return (
    <div className="mx-auto max-w-xl p-4">
      <header className="flex justify-end">
        <form action={signOut}>
          <button className="t-button min-h-12 rounded-md border px-4">Salir</button>
        </form>
      </header>
      <main className="py-6">{children}</main>
    </div>
  );
}
