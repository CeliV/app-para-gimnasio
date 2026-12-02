create table public.students (
  id uuid primary key default gen_random_uuid(),
  gym_id uuid not null references public.gyms(id) on delete cascade,
  user_id uuid unique references auth.users(id) on delete set null,
  member_number integer,
  first_name text not null check (length(trim(first_name)) > 0),
  last_name text not null check (length(trim(last_name)) > 0),
  document_number text,
  birth_date date,
  phone text,
  email text,
  status student_status not null default 'interesado',
  due_date date,
  grace_until date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, gym_id),
  unique (gym_id, member_number)
);
create index idx_students_gym_status on public.students(gym_id, status);
create index idx_students_gym_due on public.students(gym_id, due_date);
create index idx_students_gym_name on public.students(gym_id, lower(last_name), lower(first_name));
create trigger trg_students_updated before update on public.students
  for each row execute function public.set_updated_at();

create function public.assign_member_number() returns trigger
language plpgsql as $$
begin
  if new.member_number is null then
    update public.gyms
       set member_counter = member_counter + 1
     where id = new.gym_id
    returning member_counter into new.member_number;
  end if;
  return new;
end $$;
create trigger trg_students_member_number before insert on public.students
  for each row execute function public.assign_member_number();

create table public.student_status_log (
  id uuid primary key default gen_random_uuid(),
  gym_id uuid not null,
  student_id uuid not null,
  from_status student_status,
  to_status student_status not null,
  changed_by uuid references auth.users(id) on delete set null,
  reason text,
  created_at timestamptz not null default now(),
  foreign key (student_id, gym_id) references public.students(id, gym_id) on delete cascade
);
create index idx_status_log_student on public.student_status_log(gym_id, student_id, created_at desc);

create function public.log_student_status() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    insert into public.student_status_log (gym_id, student_id, from_status, to_status, changed_by)
    values (new.gym_id, new.id, null, new.status, auth.uid());
  elsif new.status is distinct from old.status then
    insert into public.student_status_log (gym_id, student_id, from_status, to_status, changed_by)
    values (new.gym_id, new.id, old.status, new.status, auth.uid());
  end if;
  return new;
end $$;
create trigger trg_students_status_log after insert or update of status on public.students
  for each row execute function public.log_student_status();

create table public.payments (
  id uuid primary key default gen_random_uuid(),
  gym_id uuid not null,
  student_id uuid not null,
  amount numeric(12,2) not null check (amount >= 0),
  method text,
  period_start date not null,
  period_end date not null,
  registered_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  check (period_end >= period_start),
  foreign key (student_id, gym_id) references public.students(id, gym_id) on delete restrict
);
create index idx_payments_student on public.payments(gym_id, student_id, created_at desc);

create function public.apply_payment_to_due_date() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  update public.students
     set due_date = greatest(coalesce(due_date, new.period_end), new.period_end)
   where id = new.student_id and gym_id = new.gym_id;
  return new;
end $$;
create trigger trg_payments_due after insert on public.payments
  for each row execute function public.apply_payment_to_due_date();