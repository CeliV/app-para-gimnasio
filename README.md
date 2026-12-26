#HABITUS GYM

Sistema de gestión para gimnasios: panel para administración, recepción y profesores, y app instalable (PWA) para los alumnos.

## Qué hace

- **Socios y cuotas:** fichas con datos de salud (con consentimiento), estados, historial y vencimientos calculados desde la fecha.
- **Rutinas:** se crean una vez, se asignan a varios alumnos y el alumno registra pesos y ve su progreso, también sin internet.
- **Clases y reservas:** horarios, cupos y cancelaciones configurables. Solo reservan los socios con la cuota al día.
- **Asistencia:** registro desde recepción y pase de lista, sin depender de que el alumno use la app.
- **Comunicación:** mensajes de WhatsApp preparados y códigos QR.

## Stack

Next.js (App Router), TypeScript, Tailwind CSS, shadcn/ui, Supabase (PostgreSQL, Auth, RLS), Zod, Serwist, Dexie, date-fns-tz, Sentry, Playwright. Hosting en Vercel.

## Puesta en marcha

1. Instalar dependencias:
   ```bash
   npm install
   ```
2. Copiar `.env.example` a `.env.local` y completar las variables de Supabase.
3. Aplicar las migraciones de la base de datos.
4. Iniciar el servidor de desarrollo:
   ```bash
   npm run dev
   ```

## Variables de entorno

| Variable | Descripción |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | URL del proyecto de Supabase |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Clave pública de Supabase |
| `SUPABASE_SECRET_KEY` | Clave de servicio (solo servidor, nunca en el cliente) |

## Estado del proyecto

En desarrollo. Los requerimientos completos están en `docs/requerimientos.md`.

## Licencia

Privado. Todos los derechos reservados.
