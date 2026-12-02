-- Preparado para el futuro: sin lógica de envío todavía.
create table public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  gym_id uuid not null references public.gyms(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  created_at timestamptz not null default now()
);

create table public.notification_preferences (
  user_id uuid primary key references auth.users(id) on delete cascade,
  gym_id uuid not null references public.gyms(id) on delete cascade,
  fee_reminders boolean not null default true,
  class_reminders boolean not null default true,
  general boolean not null default true,
  updated_at timestamptz not null default now()
);

create table public.notification_log (
  id uuid primary key default gen_random_uuid(),
  gym_id uuid not null references public.gyms(id) on delete cascade,
  user_id uuid references auth.users(id) on delete set null,
  kind text not null,
  payload jsonb not null default '{}',
  status text not null default 'pendiente' check (status in ('pendiente', 'enviada', 'fallida')),
  created_at timestamptz not null default now()
);

create table public.audit_log (
  id bigint generated always as identity primary key,
  gym_id uuid,
  actor_id uuid,
  action text not null,
  table_name text not null,
  record_id uuid,
  old_data jsonb,
  new_data jsonb,
  created_at timestamptz not null default now()
);
create index idx_audit_gym on public.audit_log(gym_id, created_at desc);
create index idx_audit_table on public.audit_log(table_name, record_id);

create function public.audit_trigger() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  rec jsonb := to_jsonb(coalesce(new, old));
begin
  insert into public.audit_log (gym_id, actor_id, action, table_name, record_id, old_data, new_data)
  values (
    (rec->>'gym_id')::uuid,
    auth.uid(),
    tg_op,
    tg_table_name,
    (rec->>'id')::uuid,
    case when tg_op in ('UPDATE', 'DELETE') then to_jsonb(old) end,
    case when tg_op in ('INSERT', 'UPDATE') then to_jsonb(new) end
  );
  return coalesce(new, old);
end $$;

create trigger trg_audit_payments after insert or update or delete on public.payments
  for each row execute function public.audit_trigger();
create trigger trg_audit_assignments after insert or update or delete on public.routine_assignments
  for each row execute function public.audit_trigger();
create trigger trg_audit_attendance after insert or update or delete on public.attendance
  for each row execute function public.audit_trigger();
create trigger trg_audit_students after update or delete on public.students
  for each row execute function public.audit_trigger();
create trigger trg_audit_sessions after update or delete on public.class_sessions
  for each row execute function public.audit_trigger();

-- RLS activada en todas las tablas; sin políticas = todo denegado hasta el paso 2.
do $$
declare t text;
begin
  for t in
    select tablename from pg_tables where schemaname = 'public'
  loop
    execute format('alter table public.%I enable row level security', t);
  end loop;
end $$;