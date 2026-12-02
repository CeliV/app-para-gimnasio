create table public.class_templates (
  id uuid primary key default gen_random_uuid(),
  gym_id uuid not null,
  name text not null check (length(trim(name)) > 0),
  teacher_member_id uuid,
  weekdays smallint[] not null check (
    cardinality(weekdays) > 0 and weekdays <@ array[0,1,2,3,4,5,6]::smallint[]
  ),
  start_time time not null,
  end_time time not null,
  capacity integer not null default 16 check (capacity > 0),
  status text not null default 'activa' check (status in ('activa', 'pausada', 'cerrada')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (end_time > start_time),
  unique (id, gym_id),
  foreign key (teacher_member_id, gym_id) references public.gym_members(id, gym_id) on delete set null (teacher_member_id)
);
create trigger trg_templates_updated before update on public.class_templates
  for each row execute function public.set_updated_at();

create table public.class_sessions (
  id uuid primary key default gen_random_uuid(),
  gym_id uuid not null,
  template_id uuid,
  teacher_member_id uuid,
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  capacity integer not null check (capacity > 0),
  status text not null default 'programada' check (status in ('programada', 'modificada', 'cancelada')),
  cancel_reason text,
  created_at timestamptz not null default now(),
  check (ends_at > starts_at),
  unique (id, gym_id),
  unique (template_id, starts_at),
  foreign key (template_id, gym_id) references public.class_templates(id, gym_id) on delete set null (template_id),
  foreign key (teacher_member_id, gym_id) references public.gym_members(id, gym_id) on delete set null (teacher_member_id)
);
create index idx_sessions_gym_start on public.class_sessions(gym_id, starts_at);

-- Una fila por (sesión, alumno): volver a reservar tras cancelar reutiliza la fila.
-- Una "clase de prueba" es la inscripción de un student con status 'interesado' o 'prueba'.
create table public.class_enrollments (
  id uuid primary key default gen_random_uuid(),
  gym_id uuid not null,
  session_id uuid not null,
  student_id uuid not null,
  status enrollment_status not null default 'reservada',
  waitlist_position integer check (waitlist_position > 0),
  created_by uuid references auth.users(id) on delete set null,
  cancelled_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (session_id, student_id),
  foreign key (session_id, gym_id) references public.class_sessions(id, gym_id) on delete cascade,
  foreign key (student_id, gym_id) references public.students(id, gym_id) on delete cascade
);
create index idx_enrollments_session on public.class_enrollments(gym_id, session_id, status);
create index idx_enrollments_student on public.class_enrollments(gym_id, student_id, status);
create trigger trg_enrollments_updated before update on public.class_enrollments
  for each row execute function public.set_updated_at();

create table public.attendance (
  id uuid primary key default gen_random_uuid(),
  gym_id uuid not null,
  student_id uuid not null,
  attended_on date not null default public.today_ar(),
  source text not null check (source in ('manual', 'qr', 'app')),
  session_id uuid,
  registered_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  unique (gym_id, student_id, attended_on),
  foreign key (student_id, gym_id) references public.students(id, gym_id) on delete cascade,
  foreign key (session_id, gym_id) references public.class_sessions(id, gym_id) on delete set null (session_id)
);
create index idx_attendance_day on public.attendance(gym_id, attended_on);

create view public.students_overview with (security_invoker = on) as
select
  x.*,
  case
    when x.status = 'activo' and x.fee_status = 'vencida' then 'vencido'
    else x.status::text
  end as display_status,
  (public.today_ar() - coalesce(
    x.last_attendance_date,
    (x.created_at at time zone 'America/Argentina/Buenos_Aires')::date
  )) as days_absent
from (
  select
    s.*,
    case
      when s.due_date is null then 'sin_cuota'
      when s.due_date >= public.today_ar() then 'al_dia'
      when gs.grace_enabled and s.grace_until >= public.today_ar() then 'al_dia'
      else 'vencida'
    end as fee_status,
    la.last_attendance_date
  from public.students s
  left join public.gym_settings gs on gs.gym_id = s.gym_id
  left join lateral (
    select max(a.attended_on) as last_attendance_date
    from public.attendance a
    where a.student_id = s.id and a.gym_id = s.gym_id
  ) la on true
) x;