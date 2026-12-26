create table public.health_records (
  id uuid primary key default gen_random_uuid(),
  gym_id uuid not null,
  student_id uuid not null,
  weight_kg numeric(5,2) check (weight_kg > 0),
  goal text,
  injuries text,
  emergency_contact_name text,
  emergency_contact_phone text,
  updated_at timestamptz not null default now(),
  unique (student_id),
  foreign key (student_id, gym_id) references public.students(id, gym_id) on delete cascade
);
create trigger trg_health_updated before update on public.health_records
  for each row execute function public.set_updated_at();

create table public.health_consents (
  id uuid primary key default gen_random_uuid(),
  gym_id uuid not null,
  student_id uuid not null,
  text_version text not null,
  accepted_at timestamptz not null default now(),
  recorded_by uuid references auth.users(id) on delete set null,
  foreign key (student_id, gym_id) references public.students(id, gym_id) on delete cascade
);
create index idx_health_consents_student on public.health_consents(gym_id, student_id, accepted_at desc);

create table public.health_access_log (
  id uuid primary key default gen_random_uuid(),
  gym_id uuid not null references public.gyms(id) on delete cascade,
  student_id uuid not null,
  accessed_by uuid references auth.users(id) on delete set null,
  action text not null check (action in ('lectura', 'escritura')),
  created_at timestamptz not null default now(),
  foreign key (student_id, gym_id) references public.students(id, gym_id) on delete cascade
);
create index idx_health_access_student on public.health_access_log(gym_id, student_id, created_at desc);