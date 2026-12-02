create table public.exercises (
  id uuid primary key default gen_random_uuid(),
  gym_id uuid not null references public.gyms(id) on delete cascade,
  name text not null check (length(trim(name)) > 0),
  created_at timestamptz not null default now(),
  unique (id, gym_id)
);
create unique index uq_exercises_name on public.exercises(gym_id, lower(name));

create table public.routines (
  id uuid primary key default gen_random_uuid(),
  gym_id uuid not null references public.gyms(id) on delete cascade,
  name text not null check (length(trim(name)) > 0),
  description text,
  created_by uuid references auth.users(id) on delete set null,
  parent_routine_id uuid references public.routines(id) on delete set null,
  owner_student_id uuid,
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, gym_id),
  foreign key (owner_student_id, gym_id) references public.students(id, gym_id) on delete cascade
);
create index idx_routines_gym on public.routines(gym_id) where owner_student_id is null;
create trigger trg_routines_updated before update on public.routines
  for each row execute function public.set_updated_at();

create table public.routine_exercises (
  id uuid primary key default gen_random_uuid(),
  gym_id uuid not null,
  routine_id uuid not null,
  exercise_id uuid not null,
  position integer not null check (position >= 0),
  sets integer not null check (sets > 0),
  reps integer not null check (reps > 0),
  target_weight_kg numeric(6,2) check (target_weight_kg >= 0),
  foreign key (routine_id, gym_id) references public.routines(id, gym_id) on delete cascade,
  foreign key (exercise_id, gym_id) references public.exercises(id, gym_id) on delete restrict,
  unique (routine_id, position)
);

create table public.routine_assignments (
  id uuid primary key default gen_random_uuid(),
  gym_id uuid not null,
  routine_id uuid not null,
  student_id uuid not null,
  starts_on date not null default public.today_ar(),
  ends_on date,
  assigned_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  check (ends_on is null or ends_on > starts_on),
  foreign key (routine_id, gym_id) references public.routines(id, gym_id) on delete restrict,
  foreign key (student_id, gym_id) references public.students(id, gym_id) on delete cascade,
  exclude using gist (student_id with =, daterange(starts_on, ends_on, '[)') with &&)
);
create index idx_assignments_student on public.routine_assignments(gym_id, student_id, starts_on desc);

create table public.routine_change_requests (
  id uuid primary key default gen_random_uuid(),
  gym_id uuid not null,
  student_id uuid not null,
  current_routine_id uuid,
  message text,
  status text not null default 'pendiente' check (status in ('pendiente', 'aprobada', 'rechazada')),
  resolved_by uuid references auth.users(id) on delete set null,
  resolved_at timestamptz,
  created_at timestamptz not null default now(),
  foreign key (student_id, gym_id) references public.students(id, gym_id) on delete cascade,
  foreign key (current_routine_id, gym_id) references public.routines(id, gym_id) on delete set null (current_routine_id)
);
create index idx_change_requests_gym on public.routine_change_requests(gym_id, status);

-- id generado en el celular: reintentos con INSERT ... ON CONFLICT (id) DO NOTHING
create table public.workouts (
  id uuid primary key,
  gym_id uuid not null,
  student_id uuid not null,
  routine_id uuid,
  performed_at timestamptz not null,
  synced_at timestamptz not null default now(),
  unique (id, gym_id),
  foreign key (student_id, gym_id) references public.students(id, gym_id) on delete cascade,
  foreign key (routine_id, gym_id) references public.routines(id, gym_id) on delete set null (routine_id)
);
create index idx_workouts_student on public.workouts(gym_id, student_id, performed_at desc);

create table public.workout_sets (
  id uuid primary key,
  gym_id uuid not null,
  workout_id uuid not null,
  exercise_id uuid not null,
  set_number integer not null check (set_number > 0),
  reps integer not null check (reps >= 0),
  weight_kg numeric(6,2) not null check (weight_kg >= 0),
  foreign key (workout_id, gym_id) references public.workouts(id, gym_id) on delete cascade,
  foreign key (exercise_id, gym_id) references public.exercises(id, gym_id) on delete restrict
);
create index idx_workout_sets_exercise on public.workout_sets(gym_id, exercise_id, workout_id);