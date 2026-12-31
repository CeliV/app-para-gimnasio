-- Guarda una rutina y sus ejercicios en una sola transacción.
create function public.save_routine(
  p_routine_id uuid,
  p_name text,
  p_description text,
  p_exercises jsonb
) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_gym_id uuid := private.current_gym_id();
  v_id uuid := p_routine_id;
begin
  if v_gym_id is null or not private.has_role(array['administrador', 'profesor']) then
    raise exception 'sin permiso' using errcode = '42501';
  end if;
  if jsonb_typeof(p_exercises) is distinct from 'array'
     or jsonb_array_length(p_exercises) not between 1 and 100 then
    raise exception 'ejercicios inválidos' using errcode = '22023';
  end if;

  if v_id is null then
    insert into public.routines (gym_id, name, description, created_by)
    values (v_gym_id, trim(p_name), p_description, (select auth.uid()))
    returning id into v_id;
  else
    update public.routines set name = trim(p_name), description = p_description
     where id = v_id and gym_id = v_gym_id and owner_student_id is null;
    if not found then
      raise exception 'rutina no encontrada' using errcode = 'P0002';
    end if;
    delete from public.routine_exercises where routine_id = v_id and gym_id = v_gym_id;
  end if;

  insert into public.routine_exercises
    (gym_id, routine_id, exercise_id, day_number, position, sets, reps, target_weight_kg)
  select v_gym_id, v_id, e.exercise_id, e.day_number, (t.ord - 1)::int,
         e.sets, e.reps, e.target_weight_kg
  from jsonb_array_elements(p_exercises) with ordinality as t(item, ord)
  cross join lateral jsonb_to_record(t.item) as e(
    exercise_id uuid, day_number int, sets int, reps int, target_weight_kg numeric);

  return v_id;
end $$;

-- Asigna desde hoy y cierra la rutina anterior de cada alumno.
create function public.assign_routine(p_routine_id uuid, p_student_ids uuid[])
returns integer
language plpgsql security definer set search_path = '' as $$
declare
  v_gym_id uuid := private.current_gym_id();
  v_today date := public.today_ar();
  v_student uuid;
  v_count integer := 0;
begin
  if v_gym_id is null or not private.has_role(array['administrador', 'profesor']) then
    raise exception 'sin permiso' using errcode = '42501';
  end if;
  if not exists (select 1 from public.routines
                  where id = p_routine_id and gym_id = v_gym_id
                    and owner_student_id is null and archived_at is null) then
    raise exception 'rutina no encontrada' using errcode = 'P0002';
  end if;

  -- El bloqueo en orden evita choques entre dos asignaciones simultáneas.
  for v_student in
    select id from public.students
     where gym_id = v_gym_id and id = any(p_student_ids) and status <> 'baja'
     order by id for update
  loop
    continue when exists (select 1 from public.routine_assignments
      where student_id = v_student and routine_id = p_routine_id and ends_on is null);

    -- Una asignación hecha hoy y reemplazada hoy no llega a formar historial.
    delete from public.routine_assignments
     where student_id = v_student and gym_id = v_gym_id and starts_on = v_today;
    update public.routine_assignments set ends_on = v_today
     where student_id = v_student and gym_id = v_gym_id and ends_on is null;
    insert into public.routine_assignments (gym_id, routine_id, student_id, assigned_by)
    values (v_gym_id, p_routine_id, v_student, (select auth.uid()));
    v_count := v_count + 1;
  end loop;

  return v_count;
end $$;

revoke all on function public.save_routine(uuid, text, text, jsonb) from public, anon;
revoke all on function public.assign_routine(uuid, uuid[]) from public, anon;
grant execute on function public.save_routine(uuid, text, text, jsonb) to authenticated;
grant execute on function public.assign_routine(uuid, uuid[]) to authenticated;
