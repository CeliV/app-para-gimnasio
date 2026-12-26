create type app_role as enum ('administrador', 'recepcion', 'profesor', 'alumno');
create type student_status as enum ('interesado', 'prueba', 'activo', 'inactivo', 'baja');
create type enrollment_status as enum ('reservada', 'asistio', 'falto', 'cancelada', 'cancelada_tarde', 'en_espera');

create function public.today_ar() returns date
language sql stable as $$
  select (now() at time zone 'America/Argentina/Buenos_Aires')::date
$$;

create function public.set_updated_at() returns trigger
language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end $$;

create table public.gyms (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name)) > 0),
  timezone text not null default 'America/Argentina/Buenos_Aires',
  member_counter integer not null default 0,
  created_at timestamptz not null default now()
);

create table public.gym_settings (
  gym_id uuid primary key references public.gyms(id) on delete cascade,
  absence_days integer not null default 14 check (absence_days > 0),
  cancel_limit_minutes integer not null default 120 check (cancel_limit_minutes >= 0),
  class_capacity integer not null default 16 check (class_capacity > 0),
  class_duration_minutes integer not null default 60 check (class_duration_minutes > 0),
  max_booking_advance_days integer not null default 14 check (max_booking_advance_days > 0),
  who_can_book text not null default 'socios_al_dia'
    check (who_can_book in ('socios_al_dia', 'todos_los_socios')),
  grace_enabled boolean not null default false,
  sessions_ahead_weeks integer not null default 4 check (sessions_ahead_weeks between 1 and 12),
  updated_at timestamptz not null default now()
);
create trigger trg_gym_settings_updated before update on public.gym_settings
  for each row execute function public.set_updated_at();

create function public.create_default_settings() returns trigger
language plpgsql as $$
begin
  insert into public.gym_settings (gym_id) values (new.id);
  return new;
end $$;
create trigger trg_gyms_default_settings after insert on public.gyms
  for each row execute function public.create_default_settings();

create table public.gym_members (
  id uuid primary key default gen_random_uuid(),
  gym_id uuid not null references public.gyms(id) on delete cascade,
  user_id uuid not null unique references auth.users(id) on delete cascade,
  role app_role not null,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  unique (id, gym_id)
);
create index idx_gym_members_gym on public.gym_members(gym_id);