-- Helpers de RLS en el esquema private (no expuesto por la API)
create function private.current_gym_id() returns uuid
language sql stable security definer set search_path = public as $$
  select m.gym_id from public.gym_members m
  where m.user_id = (select auth.uid()) and m.active
  limit 1
$$;

create function private.current_app_role() returns public.app_role
language sql stable security definer set search_path = public as $$
  select m.role from public.gym_members m
  where m.user_id = (select auth.uid()) and m.active
  limit 1
$$;

create function private.current_member_id() returns uuid
language sql stable security definer set search_path = public as $$
  select m.id from public.gym_members m
  where m.user_id = (select auth.uid()) and m.active
  limit 1
$$;

create function private.current_student_id() returns uuid
language sql stable security definer set search_path = public as $$
  select s.id
  from public.students s
  join public.gym_members m
    on m.user_id = s.user_id and m.gym_id = s.gym_id and m.active
  where s.user_id = (select auth.uid())
  limit 1
$$;

create function private.has_role(roles text[]) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(private.current_app_role()::text = any(roles), false)
$$;

-- Quién puede leer o escribir la ficha de salud de un alumno
create function private.can_access_health(p_student_id uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.students s
    where s.id = p_student_id
      and s.gym_id = private.current_gym_id()
      and (
        private.has_role(array['administrador', 'recepcion', 'profesor'])
        or (private.current_app_role() = 'alumno' and s.user_id = (select auth.uid()))
      )
  )
$$;

revoke all on function
  private.current_gym_id(), private.current_app_role(), private.current_member_id(),
  private.current_student_id(), private.has_role(text[])
  from public, anon;
grant execute on function
  private.current_gym_id(), private.current_app_role(), private.current_member_id(),
  private.current_student_id(), private.has_role(text[])
  to authenticated;
-- can_access_health queda cerrada: solo la llaman las RPC de abajo, que corren como owner.

-- No dejar un gimnasio sin administrador activo
create function private.protect_last_admin() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if old.role = 'administrador' and old.active
     and (new.role <> 'administrador' or not new.active)
     and not exists (
       select 1 from public.gym_members m
       where m.gym_id = old.gym_id and m.id <> old.id
         and m.role = 'administrador' and m.active
     ) then
    raise exception 'El gimnasio debe conservar al menos un administrador activo'
      using errcode = '23514';
  end if;
  return new;
end $$;
create trigger trg_gym_members_last_admin before update on public.gym_members
  for each row execute function private.protect_last_admin();

-- Alta del primer gimnasio y su administrador (se corre a mano desde el SQL Editor)
create function private.create_gym_with_admin(
  p_gym_name text,
  p_admin_user_id uuid,
  p_admin_name text,
  p_admin_phone text default null
) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  v_gym uuid;
begin
  if not exists (select 1 from auth.users where id = p_admin_user_id) then
    raise exception 'No existe el usuario %', p_admin_user_id;
  end if;
  insert into public.gyms (name) values (p_gym_name) returning id into v_gym;
  insert into public.gym_members (gym_id, user_id, role, full_name, phone)
  values (v_gym, p_admin_user_id, 'administrador', p_admin_name, p_admin_phone);
  return v_gym;
end $$;

create index idx_assignments_routine on public.routine_assignments(routine_id);

-- Ficha de salud: lectura (registra el acceso)
create function public.get_health_record(p_student_id uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_gym uuid := private.current_gym_id();
  v_result jsonb;
begin
  if not private.can_access_health(p_student_id) then
    raise exception 'Sin acceso a la ficha' using errcode = '42501';
  end if;

  insert into public.health_access_log (gym_id, student_id, accessed_by, action)
  values (v_gym, p_student_id, auth.uid(), 'lectura');

  select jsonb_build_object(
    'record', (
      select to_jsonb(h) - 'gym_id'
      from public.health_records h
      where h.student_id = p_student_id
    ),
    'consent', (
      select jsonb_build_object('text_version', c.text_version, 'accepted_at', c.accepted_at)
      from public.health_consents c
      where c.student_id = p_student_id
      order by c.accepted_at desc
      limit 1
    )
  ) into v_result;

  return v_result;
end $$;

-- Ficha de salud: alta y edición (exige consentimiento la primera vez)
create function public.save_health_record(
  p_student_id uuid,
  p_weight_kg numeric,
  p_goal text,
  p_injuries text,
  p_emergency_contact_name text,
  p_emergency_contact_phone text,
  p_consent_text_version text default null
) returns void
language plpgsql security definer set search_path = public as $$
declare
  v_gym uuid := private.current_gym_id();
  v_last_version text;
  v_new_version text := nullif(trim(p_consent_text_version), '');
begin
  if not private.can_access_health(p_student_id) then
    raise exception 'Sin acceso a la ficha' using errcode = '42501';
  end if;

  select c.text_version into v_last_version
  from public.health_consents c
  where c.student_id = p_student_id
  order by c.accepted_at desc
  limit 1;

  if v_last_version is null and v_new_version is null then
    raise exception 'Falta el consentimiento del alumno' using errcode = '23514';
  end if;

  if v_new_version is not null and v_new_version is distinct from v_last_version then
    insert into public.health_consents (gym_id, student_id, text_version, recorded_by)
    values (v_gym, p_student_id, v_new_version, auth.uid());
  end if;

  insert into public.health_records
    (gym_id, student_id, weight_kg, goal, injuries, emergency_contact_name, emergency_contact_phone)
  values
    (v_gym, p_student_id, p_weight_kg, p_goal, p_injuries,
     p_emergency_contact_name, p_emergency_contact_phone)
  on conflict (student_id) do update set
    weight_kg = excluded.weight_kg,
    goal = excluded.goal,
    injuries = excluded.injuries,
    emergency_contact_name = excluded.emergency_contact_name,
    emergency_contact_phone = excluded.emergency_contact_phone;

  insert into public.health_access_log (gym_id, student_id, accessed_by, action)
  values (v_gym, p_student_id, auth.uid(), 'escritura');
end $$;

revoke all on function public.get_health_record(uuid) from public, anon;
grant execute on function public.get_health_record(uuid) to authenticated;

revoke all on function
  public.save_health_record(uuid, numeric, text, text, text, text, text)
  from public, anon;
grant execute on function
  public.save_health_record(uuid, numeric, text, text, text, text, text)
  to authenticated;