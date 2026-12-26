import type { Metadata } from "next";
import Link from "next/link";
import { z } from "zod";
import { STAFF_ROLES } from "@/lib/auth/roles";
import { requireMember } from "@/lib/auth/session";
import { STATUS_LABELS } from "@/lib/students/schema";
import { whatsappUrl } from "@/lib/students/whatsapp";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Alumnos" };

const LIMIT = 100;

const listSchema = z.array(
  z.object({
    id: z.uuid(),
    member_number: z.number().nullable(),
    first_name: z.string(),
    last_name: z.string(),
    phone: z.string().nullable(),
    display_status: z.enum(["interesado", "prueba", "activo", "vencido", "inactivo", "baja"]),
  }),
);

export default async function StudentsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string | string[] }>;
}) {
  await requireMember(STAFF_ROLES);
  const { q } = await searchParams;
  const search = typeof q === "string" ? q.trim().slice(0, 80) : "";

  const supabase = await createClient();
  let query = supabase
    .from("students_overview")
    .select("id, member_number, first_name, last_name, phone, display_status")
    .order("last_name")
    .order("first_name")
    .limit(LIMIT);

  // Se quitan los caracteres con significado en los filtros de PostgREST.
  const terms = search.replace(/[,()"\\%*_.:]/g, " ").split(/\s+/).filter(Boolean);
  for (const term of terms) {
    const filters = [
      `first_name.ilike.%${term}%`,
      `last_name.ilike.%${term}%`,
      `document_number.ilike.%${term}%`,
    ];
    if (/^\d{1,9}$/.test(term)) filters.push(`member_number.eq.${term}`);
    query = query.or(filters.join(","));
  }

  const { data, error } = await query;
  if (error) throw new Error("No se pudo cargar la lista de alumnos");
  const students = listSchema.parse(data);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-3">
        <h1 className="t-h1">Alumnos</h1>
        <Link
          href="/panel/alumnos/nuevo"
          className="t-button flex min-h-12 items-center rounded-md bg-primary px-4 text-primary-foreground"
        >
          Nuevo socio
        </Link>
      </div>
      <form role="search" className="flex gap-2">
        <input
          name="q"
          type="search"
          maxLength={80}
          defaultValue={search}
          aria-label="Buscar por nombre, DNI o número de socio"
          placeholder="Nombre, DNI o N.º de socio"
          className="t-body min-h-12 w-full rounded-md border bg-card px-4"
        />
        <button className="t-button min-h-12 rounded-md border px-4">Buscar</button>
      </form>
      {students.length === 0 ? (
        <p className="t-body">
          {search ? "No hay alumnos que coincidan." : "Todavía no hay alumnos cargados."}
        </p>
      ) : (
        <ul className="divide-y">
          {students.map((student) => {
            const url = whatsappUrl(student.phone, student.first_name);
            return (
              <li key={student.id} className="flex items-center gap-3 py-2">
                <Link href={`/panel/alumnos/${student.id}`} className="min-h-12 flex-1">
                  <span className="t-body block">
                    {student.last_name}, {student.first_name}
                  </span>
                  <span className="t-secondary">
                    Socio {student.member_number} · {STATUS_LABELS[student.display_status]}
                  </span>
                </Link>
                {url && (
                  <a
                    href={url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="t-button flex min-h-12 items-center rounded-md border px-3"
                  >
                    WhatsApp
                  </a>
                )}
              </li>
            );
          })}
        </ul>
      )}
      {students.length === LIMIT && (
        <p className="t-secondary">Se muestran los primeros {LIMIT}. Usá el buscador.</p>
      )}
    </div>
  );
}
