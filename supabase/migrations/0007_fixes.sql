-- gym_id validado también cuando teacher_member_id / template_id son nulos
alter table public.class_templates
  add constraint class_templates_gym_id_fkey
  foreign key (gym_id) references public.gyms(id) on delete cascade;
alter table public.class_sessions
  add constraint class_sessions_gym_id_fkey
  foreign key (gym_id) references public.gyms(id) on delete cascade;

-- rutina padre dentro del mismo gimnasio
alter table public.routines drop constraint routines_parent_routine_id_fkey;
alter table public.routines
  add constraint routines_parent_fkey
  foreign key (parent_routine_id, gym_id) references public.routines(id, gym_id)
  on delete set null (parent_routine_id);

-- rutinas por día: la posición es única dentro de cada día
alter table public.routine_exercises
  add column day_number smallint not null default 1 check (day_number > 0);

alter table public.routine_exercises
  drop constraint routine_exercises_routine_id_position_key;
alter table public.routine_exercises
  add constraint routine_exercises_routine_day_position_key
  unique (routine_id, day_number, position) deferrable initially deferred;

-- reintentos de sincronización sin series repetidas
alter table public.workout_sets
  add constraint workout_sets_unique_set unique (workout_id, exercise_id, set_number);

-- nombres de usuarios y profesores
alter table public.gym_members
  add column full_name text not null check (length(trim(full_name)) > 0),
  add column phone text;

-- un DNI por gimnasio
create unique index uq_students_document
  on public.students(gym_id, document_number)
  where document_number is not null;

-- número de socio: el trigger debe poder actualizar gyms aunque quien da el alta sea recepción
create or replace function public.assign_member_number() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.member_number is null then
    update public.gyms
       set member_counter = member_counter + 1
     where id = new.gym_id
    returning member_counter into new.member_number;
  end if;
  return new;
end $$;

-- entradas y salidas de profesores
create table public.staff_time_log (
  id uuid primary key default gen_random_uuid(),
  gym_id uuid not null references public.gyms(id) on delete cascade,
  member_id uuid not null,
  clock_in timestamptz not null default now(),
  clock_out timestamptz,
  registered_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  check (clock_out is null or clock_out > clock_in),
  foreign key (member_id, gym_id) references public.gym_members(id, gym_id) on delete cascade
);
create unique index uq_staff_open_shift on public.staff_time_log(member_id) where clock_out is null;
create index idx_staff_time_gym on public.staff_time_log(gym_id, clock_in desc);

-- avisos / información importante
create table public.announcements (
  id uuid primary key default gen_random_uuid(),
  gym_id uuid not null references public.gyms(id) on delete cascade,
  title text not null check (length(trim(title)) > 0),
  body text not null,
  published_at timestamptz not null default now(),
  expires_at timestamptz,
  created_by uuid references auth.users(id) on delete set null,
  check (expires_at is null or expires_at > published_at)
);
create index idx_announcements_gym on public.announcements(gym_id, published_at desc);

-- estas tablas se crean después del bloque de RLS de 0006
alter table public.staff_time_log enable row level security;
alter table public.announcements enable row level security;

-- today_ar() es default de columnas y la usa la vista: authenticated tiene que poder ejecutarla
grant execute on function public.today_ar() to authenticated;