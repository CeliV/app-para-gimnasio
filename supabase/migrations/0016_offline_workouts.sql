-- Igual que 0013, con la fecha real del entrenamiento para los que se envían tarde.
drop function public.save_workout(uuid, uuid, integer, jsonb);

create function public.save_workout(
  p_workout_id uuid,
  p_routine_id uuid,
  p_day integer,
  p_exercises jsonb,
  p_performed_at timestamptz
) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_gym_id uuid := private.current_gym_id();
  v_student_id uuid := private.current_student_id();
  v_assignment public.routine_assignments%rowtype;
  v_routine_id uuid;
  v_new jsonb;
  v_old jsonb;
  v_at timestamptz := greatest(least(coalesce(p_performed_at, now()), now()), now() - interval '60 days');
  v_apply boolean := true;
begin
  if v_gym_id is null or v_student_id is null then
    raise exception 'sin permiso' using errcode = '42501';
  end if;
  if p_workout_id is null or p_day is null or p_day not between 1 and 7
     or jsonb_typeof(p_exercises) is distinct from 'array'
     or jsonb_array_length(p_exercises) not between 1 and 40
     or exists (select 1 from jsonb_to_recordset(p_exercises)
                  as e(exercise_id uuid, sets int, reps int, weight_kg numeric)
                 where e.exercise_id is null or e.sets is null or e.sets not between 1 and 20
                    or e.reps is null or e.reps not between 1 and 200
                    or e.weight_kg not between 0 and 999) then
    raise exception 'datos inválidos' using errcode = '22023';
  end if;

  -- Serializa los envíos del mismo alumno.
  perform 1 from public.students where id = v_student_id for update;
  if exists (select 1 from public.workouts
              where id = p_workout_id and student_id = v_student_id) then
    return;
  end if;

  select * into v_assignment from public.routine_assignments
   where student_id = v_student_id and gym_id = v_gym_id and ends_on is null;
  if found and (v_assignment.routine_id = p_routine_id or exists (
       select 1 from public.routines
        where id = v_assignment.routine_id and owner_student_id = v_student_id
          and parent_routine_id = p_routine_id)) then
    v_routine_id := v_assignment.routine_id;
  elsif exists (select 1 from public.routine_assignments
                 where student_id = v_student_id and routine_id = p_routine_id)
     or exists (select 1 from public.routines
                 where owner_student_id = v_student_id
                   and (id = p_routine_id or parent_routine_id = p_routine_id)) then
    -- Entrenamiento hecho sin conexión con una rutina que ya cambió: solo se registra.
    v_routine_id := p_routine_id;
    v_apply := false;
  else
    raise exception 'la rutina cambió' using errcode = '40001';
  end if;

  -- Uno atrasado no pisa cambios más nuevos.
  if exists (select 1 from public.workouts
              where student_id = v_student_id and performed_at > v_at) then
    v_apply := false;
  end if;

  select jsonb_agg(jsonb_build_array(e.value->>'exercise_id', (e.value->>'sets')::int,
                                     (e.value->>'reps')::int) order by e.ordinality)
    into v_new from jsonb_array_elements(p_exercises) with ordinality e;
  select jsonb_agg(jsonb_build_array(exercise_id::text, sets, reps) order by position)
    into v_old from public.routine_exercises
   where routine_id = v_routine_id and day_number = p_day;

  if v_apply and v_new is distinct from v_old then
    if not exists (select 1 from public.routines
                    where id = v_routine_id and owner_student_id = v_student_id) then
      insert into public.routines
        (gym_id, name, description, created_by, parent_routine_id, owner_student_id)
      select gym_id, name, description, (select auth.uid()), id, v_student_id
        from public.routines where id = v_assignment.routine_id and gym_id = v_gym_id
      returning id into v_routine_id;

      insert into public.routine_exercises
        (gym_id, routine_id, exercise_id, day_number, position, sets, reps, target_weight_kg)
      select gym_id, v_routine_id, exercise_id, day_number, position, sets, reps, target_weight_kg
        from public.routine_exercises where routine_id = v_assignment.routine_id;

      update public.routine_assignments set routine_id = v_routine_id
       where id = v_assignment.id;
    end if;

    -- Conserva la carga indicada por el entrenador en los ejercicios que siguen.
    with removed as (
      delete from public.routine_exercises
       where routine_id = v_routine_id and day_number = p_day
      returning exercise_id, target_weight_kg
    )
    insert into public.routine_exercises
      (gym_id, routine_id, exercise_id, day_number, position, sets, reps, target_weight_kg)
    select v_gym_id, v_routine_id, e.exercise_id, p_day, (t.ord - 1)::int, e.sets, e.reps,
           (select max(r.target_weight_kg) from removed r where r.exercise_id = e.exercise_id)
      from jsonb_array_elements(p_exercises) with ordinality as t(item, ord)
     cross join lateral jsonb_to_record(t.item) as e(exercise_id uuid, sets int, reps int);
  end if;

  insert into public.workouts (id, gym_id, student_id, routine_id, performed_at)
  values (p_workout_id, v_gym_id, v_student_id, v_routine_id, v_at);

  -- Sin peso = no lo hizo hoy. La numeración sigue si un ejercicio se repite.
  insert into public.workout_sets
    (id, gym_id, workout_id, exercise_id, set_number, reps, weight_kg)
  select gen_random_uuid(), v_gym_id, p_workout_id, e.exercise_id,
         (row_number() over (partition by e.exercise_id order by t.ord, n))::int,
         e.reps, e.weight_kg
    from jsonb_array_elements(p_exercises) with ordinality as t(item, ord)
   cross join lateral jsonb_to_record(t.item)
      as e(exercise_id uuid, sets int, reps int, weight_kg numeric)
   cross join lateral generate_series(1, e.sets) n
   where e.weight_kg is not null;
end $$;

revoke all on function public.save_workout(uuid, uuid, integer, jsonb, timestamptz) from public, anon;
grant execute on function public.save_workout(uuid, uuid, integer, jsonb, timestamptz) to authenticated;
