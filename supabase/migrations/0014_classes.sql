-- Fecha original de cada sesión: permite moverla de horario sin que se regenere.
alter table public.class_sessions add column slot_date date;

create function private.generate_sessions(p_gym_id uuid) returns void
language sql security definer set search_path = '' as $$
  insert into public.class_sessions
    (gym_id, template_id, teacher_member_id, starts_at, ends_at, capacity, slot_date)
  select t.gym_id, t.id, t.teacher_member_id,
         (d.day + t.start_time) at time zone 'America/Argentina/Buenos_Aires',
         (d.day + t.end_time) at time zone 'America/Argentina/Buenos_Aires',
         t.capacity, d.day
    from public.class_templates t
    join public.gym_settings s on s.gym_id = t.gym_id
   cross join lateral (
     select public.today_ar() + n as day
       from generate_series(0, s.sessions_ahead_weeks * 7) n) d
   where t.gym_id = p_gym_id and t.status = 'activa'
     and extract(dow from d.day)::int = any(t.weekdays)
     and (d.day + t.start_time) at time zone 'America/Argentina/Buenos_Aires' > now()
     and not exists (select 1 from public.class_sessions x
                      where x.template_id = t.id and x.slot_date = d.day
                        and x.cancel_reason is distinct from 'Cambió el horario')
  on conflict (template_id, starts_at) do nothing;
$$;

create function public.save_class_template(
  p_id uuid, p_name text, p_teacher uuid, p_weekdays smallint[],
  p_start time, p_end time, p_capacity integer, p_status text
) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_gym_id uuid := private.current_gym_id();
  v_id uuid := p_id;
begin
  if v_gym_id is null or not private.has_role(array['administrador']) then
    raise exception 'sin permiso' using errcode = '42501';
  end if;

  if v_id is null then
    insert into public.class_templates
      (gym_id, name, teacher_member_id, weekdays, start_time, end_time, capacity, status)
    values (v_gym_id, trim(p_name), p_teacher, p_weekdays, p_start, p_end, p_capacity, p_status)
    returning id into v_id;
  else
    update public.class_templates
       set name = trim(p_name), teacher_member_id = p_teacher, weekdays = p_weekdays,
           start_time = p_start, end_time = p_end, capacity = p_capacity, status = p_status
     where id = v_id and gym_id = v_gym_id;
    if not found then
      raise exception 'clase no encontrada' using errcode = 'P0002';
    end if;
  end if;

  -- Las sesiones futuras sin inscripciones se vuelven a generar.
  delete from public.class_sessions x
   where x.template_id = v_id and x.starts_at > now() and x.status = 'programada'
     and not exists (select 1 from public.class_enrollments e where e.session_id = x.id);

  -- Con inscripciones: se actualizan si el horario sigue igual; si no, se cancelan.
  update public.class_sessions x
     set status = 'cancelada', cancel_reason = 'Cambió el horario'
   where x.template_id = v_id and x.starts_at > now() and x.status <> 'cancelada'
     and (p_status <> 'activa'
          or (x.status = 'programada'
              and (not (extract(dow from x.slot_date)::smallint = any(p_weekdays))
                   or (x.starts_at at time zone 'America/Argentina/Buenos_Aires')::time <> p_start
                   or (x.ends_at at time zone 'America/Argentina/Buenos_Aires')::time <> p_end)));
  update public.class_sessions x
     set teacher_member_id = p_teacher, capacity = p_capacity
   where x.template_id = v_id and x.starts_at > now() and x.status = 'programada';
  -- Si vuelve a un horario anterior, se recuperan las que había cancelado este cambio.
  update public.class_sessions x
     set status = 'programada', cancel_reason = null,
         teacher_member_id = p_teacher, capacity = p_capacity
   where x.template_id = v_id and x.starts_at > now() and p_status = 'activa'
     and x.cancel_reason = 'Cambió el horario'
     and extract(dow from x.slot_date)::smallint = any(p_weekdays)
     and (x.starts_at at time zone 'America/Argentina/Buenos_Aires')::time = p_start
     and (x.ends_at at time zone 'America/Argentina/Buenos_Aires')::time = p_end;

  perform private.generate_sessions(v_gym_id);
end $$;

-- Agenda con cupos. Un alumno ve la cantidad de anotados, no quiénes son.
create function public.list_sessions(p_days integer)
returns table (
  id uuid, name text, teacher text, starts_at timestamptz, ends_at timestamptz,
  capacity integer, booked integer, status text, cancel_reason text, my_enrollment_id uuid
)
language plpgsql security definer set search_path = '' as $$
#variable_conflict use_column
declare
  v_gym_id uuid := private.current_gym_id();
  v_student uuid := private.current_student_id();
begin
  if v_gym_id is null then
    raise exception 'sin permiso' using errcode = '42501';
  end if;
  perform private.generate_sessions(v_gym_id);

  return query
  select s.id, coalesce(t.name, 'Clase'), m.full_name, s.starts_at, s.ends_at, s.capacity,
         (select count(*)::int from public.class_enrollments e
           where e.session_id = s.id and e.status in ('reservada', 'asistio', 'falto')),
         s.status, s.cancel_reason,
         (select e.id from public.class_enrollments e
           where e.session_id = s.id and e.student_id = v_student and e.status = 'reservada')
    from public.class_sessions s
    left join public.class_templates t on t.id = s.template_id
    left join public.gym_members m on m.id = s.teacher_member_id
   where s.gym_id = v_gym_id and s.ends_at > now()
     and s.starts_at < now() + make_interval(days => least(greatest(p_days, 1), 90))
     and s.cancel_reason is distinct from 'Cambió el horario'
   order by s.starts_at;
end $$;

create function public.book_session(p_session_id uuid, p_student_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_gym_id uuid := private.current_gym_id();
  v_staff boolean := private.has_role(array['administrador', 'recepcion']);
  v_session public.class_sessions%rowtype;
  v_settings public.gym_settings%rowtype;
  v_status text;
  v_fee text;
begin
  if v_gym_id is null
     or not (v_staff or p_student_id is not distinct from private.current_student_id()) then
    raise exception 'sin_permiso' using errcode = 'P0001';
  end if;
  -- Primero el alumno y después la sesión, para que dos reservas no se crucen.
  perform pg_advisory_xact_lock(hashtextextended(p_student_id::text, 0));
  select * into v_session from public.class_sessions
   where id = p_session_id and gym_id = v_gym_id for update;
  if not found or v_session.status = 'cancelada' or v_session.starts_at <= now() then
    raise exception 'no_disponible';
  end if;

  select * into v_settings from public.gym_settings where gym_id = v_gym_id;
  if not v_staff
     and v_session.starts_at > now() + make_interval(days => v_settings.max_booking_advance_days) then
    raise exception 'muy_pronto';
  end if;

  select status::text, fee_status into v_status, v_fee from public.students_overview
   where id = p_student_id and gym_id = v_gym_id;
  if not found then
    raise exception 'no_disponible';
  end if;
  -- Recepción puede anotar a quien viene a una clase de prueba.
  if not (v_staff and v_status in ('interesado', 'prueba')) then
    if v_status <> 'activo' then
      raise exception 'no_socio';
    end if;
    if v_settings.who_can_book = 'socios_al_dia' and v_fee <> 'al_dia' then
      raise exception 'cuota';
    end if;
  end if;

  if exists (select 1 from public.class_enrollments
              where session_id = p_session_id and student_id = p_student_id
                and status in ('reservada', 'asistio', 'falto')) then
    raise exception 'duplicada';
  end if;
  if (select count(*) from public.class_enrollments
       where session_id = p_session_id
         and status in ('reservada', 'asistio', 'falto')) >= v_session.capacity then
    raise exception 'completa';
  end if;
  if exists (select 1 from public.class_enrollments e
               join public.class_sessions s on s.id = e.session_id
              where e.student_id = p_student_id and e.status = 'reservada'
                and s.status <> 'cancelada'
                and s.starts_at < v_session.ends_at and s.ends_at > v_session.starts_at) then
    raise exception 'superpuesta';
  end if;

  insert into public.class_enrollments (gym_id, session_id, student_id, created_by)
  values (v_gym_id, p_session_id, p_student_id, (select auth.uid()))
  on conflict (session_id, student_id)
  do update set status = 'reservada', cancelled_at = null;
end $$;

create function public.cancel_booking(p_enrollment_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_gym_id uuid := private.current_gym_id();
  v_staff boolean := private.has_role(array['administrador', 'recepcion']);
  v_student uuid;
  v_starts timestamptz;
  v_limit integer;
  v_late boolean;
begin
  select e.student_id, s.starts_at into v_student, v_starts
    from public.class_enrollments e
    join public.class_sessions s on s.id = e.session_id
   where e.id = p_enrollment_id and e.gym_id = v_gym_id and e.status = 'reservada'
     for update of e;
  if not found or not (v_staff or v_student is not distinct from private.current_student_id()) then
    raise exception 'no_disponible';
  end if;

  select cancel_limit_minutes into v_limit from public.gym_settings where gym_id = v_gym_id;
  v_late := now() > v_starts - make_interval(mins => v_limit);
  if v_late and not v_staff then
    raise exception 'tarde';
  end if;

  update public.class_enrollments
     set status = (case when v_late then 'cancelada_tarde' else 'cancelada' end)::public.enrollment_status,
         cancelled_at = now()
   where id = p_enrollment_id;
end $$;

revoke all on function private.generate_sessions(uuid) from public, anon, authenticated;
revoke all on function public.save_class_template(uuid, text, uuid, smallint[], time, time, integer, text) from public, anon;
revoke all on function public.list_sessions(integer) from public, anon;
revoke all on function public.book_session(uuid, uuid) from public, anon;
revoke all on function public.cancel_booking(uuid) from public, anon;
grant execute on function public.save_class_template(uuid, text, uuid, smallint[], time, time, integer, text) to authenticated;
grant execute on function public.list_sessions(integer) to authenticated;
grant execute on function public.book_session(uuid, uuid) to authenticated;
grant execute on function public.cancel_booking(uuid) to authenticated;
grant update (slot_date) on public.class_sessions to authenticated;
