-- Registra el ingreso (uno por alumno y día) y, si hay clase, marca que asistió.
create function public.mark_attendance(p_student_id uuid, p_session_id uuid default null)
returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_gym_id uuid := private.current_gym_id();
  v_day date := public.today_ar();
begin
  if v_gym_id is null or not private.has_role(
       case when p_session_id is null then array['administrador', 'recepcion']
            else array['administrador', 'recepcion', 'profesor'] end) then
    raise exception 'sin permiso' using errcode = '42501';
  end if;
  if not exists (select 1 from public.students
                  where id = p_student_id and gym_id = v_gym_id and status <> 'baja') then
    raise exception 'alumno no encontrado' using errcode = 'P0002';
  end if;
  if p_session_id is not null then
    select (starts_at at time zone 'America/Argentina/Buenos_Aires')::date into v_day
      from public.class_sessions
     where id = p_session_id and gym_id = v_gym_id and status <> 'cancelada';
    if not found or v_day > public.today_ar() then
      raise exception 'clase no disponible' using errcode = '22023';
    end if;
    update public.class_enrollments set status = 'asistio'
     where session_id = p_session_id and student_id = p_student_id
       and status in ('reservada', 'falto');
  end if;

  insert into public.attendance
    (gym_id, student_id, attended_on, source, session_id, registered_by)
  values (v_gym_id, p_student_id, v_day, 'manual', p_session_id, (select auth.uid()))
  on conflict (gym_id, student_id, attended_on)
  do update set session_id = coalesce(public.attendance.session_id, excluded.session_id);
end $$;

-- Sin sesión: deshace el ingreso de hoy. Con sesión: marca que faltó a esa clase.
create function public.unmark_attendance(p_student_id uuid, p_session_id uuid default null)
returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_gym_id uuid := private.current_gym_id();
begin
  if v_gym_id is null or not private.has_role(
       case when p_session_id is null then array['administrador', 'recepcion']
            else array['administrador', 'recepcion', 'profesor'] end) then
    raise exception 'sin permiso' using errcode = '42501';
  end if;

  if p_session_id is null then
    delete from public.attendance
     where gym_id = v_gym_id and student_id = p_student_id and attended_on = public.today_ar();
    update public.class_enrollments e set status = 'reservada'
      from public.class_sessions s
     where s.id = e.session_id and e.gym_id = v_gym_id and e.student_id = p_student_id
       and e.status = 'asistio'
       and (s.starts_at at time zone 'America/Argentina/Buenos_Aires')::date = public.today_ar();
  else
    update public.class_enrollments set status = 'falto'
     where gym_id = v_gym_id and session_id = p_session_id and student_id = p_student_id
       and status in ('reservada', 'asistio');
    delete from public.attendance
     where gym_id = v_gym_id and student_id = p_student_id and session_id = p_session_id;
  end if;
end $$;

revoke all on function public.mark_attendance(uuid, uuid) from public, anon;
revoke all on function public.unmark_attendance(uuid, uuid) from public, anon;
grant execute on function public.mark_attendance(uuid, uuid) to authenticated;
grant execute on function public.unmark_attendance(uuid, uuid) to authenticated;

create or replace function public.list_sessions(p_days integer)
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
   where s.gym_id = v_gym_id
     -- Incluye las clases de hoy que ya terminaron, para pasar lista.
     and s.starts_at >= public.today_ar()::timestamp at time zone 'America/Argentina/Buenos_Aires'
     and s.starts_at < now() + make_interval(days => least(greatest(p_days, 1), 90))
     and s.cancel_reason is distinct from 'Cambió el horario'
   order by s.starts_at;
end $$;
