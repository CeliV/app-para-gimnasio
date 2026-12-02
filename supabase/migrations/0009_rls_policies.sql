-- Lista blanca de permisos: se quita todo y se otorga solo lo necesario.
-- RLS decide qué filas; estos grants deciden qué tablas y columnas.
revoke all on all tables in schema public from anon, authenticated;
alter default privileges for role postgres in schema public
  revoke all on tables from anon, authenticated;

grant select on
  public.gyms, public.gym_settings, public.gym_members, public.students,
  public.students_overview, public.student_status_log, public.payments,
  public.health_access_log, public.exercises, public.routines,
  public.routine_exercises, public.routine_assignments,
  public.routine_change_requests, public.workouts, public.workout_sets,
  public.class_templates, public.class_sessions, public.class_enrollments,
  public.attendance, public.staff_time_log, public.announcements,
  public.push_subscriptions, public.notification_preferences,
  public.notification_log, public.audit_log
  to authenticated;
-- health_records y health_consents: sin ningún permiso. Solo las RPC.

grant update (name) on public.gyms to authenticated;
grant update (absence_days, cancel_limit_minutes, class_capacity, class_duration_minutes,
              max_booking_advance_days, who_can_book, grace_enabled, sessions_ahead_weeks)
  on public.gym_settings to authenticated;
grant update (full_name, phone, active, role) on public.gym_members to authenticated;

grant insert (gym_id, first_name, last_name, document_number, birth_date, phone, email, status)
  on public.students to authenticated;
grant update (first_name, last_name, document_number, birth_date, phone, email, status)
  on public.students to authenticated;

grant insert (id, gym_id, name) on public.exercises to authenticated;
grant update (name) on public.exercises to authenticated;
grant delete on public.exercises to authenticated;

grant insert (id, gym_id, name, description, created_by) on public.routines to authenticated;
grant update (name, description, archived_at) on public.routines to authenticated;

grant insert (id, gym_id, routine_id, exercise_id, day_number, position, sets, reps, target_weight_kg)
  on public.routine_exercises to authenticated;
grant update (exercise_id, day_number, position, sets, reps, target_weight_kg)
  on public.routine_exercises to authenticated;
grant delete on public.routine_exercises to authenticated;

grant insert (id, gym_id, routine_id, student_id, starts_on, ends_on, assigned_by)
  on public.routine_assignments to authenticated;
grant update (ends_on) on public.routine_assignments to authenticated;

grant insert (id, gym_id, student_id, current_routine_id, message)
  on public.routine_change_requests to authenticated;
grant update (status, resolved_by, resolved_at) on public.routine_change_requests to authenticated;

grant insert (id, gym_id, student_id, routine_id, performed_at) on public.workouts to authenticated;
grant insert (id, gym_id, workout_id, exercise_id, set_number, reps, weight_kg)
  on public.workout_sets to authenticated;

grant insert (gym_id, name, teacher_member_id, weekdays, start_time, end_time, capacity, status)
  on public.class_templates to authenticated;
grant update (name, teacher_member_id, weekdays, start_time, end_time, capacity, status)
  on public.class_templates to authenticated;
grant update (teacher_member_id, starts_at, ends_at, capacity, status, cancel_reason)
  on public.class_sessions to authenticated;

grant insert (gym_id, title, body, published_at, expires_at, created_by)
  on public.announcements to authenticated;
grant update (title, body, published_at, expires_at) on public.announcements to authenticated;
grant delete on public.announcements to authenticated;

grant insert (gym_id, user_id, endpoint, p256dh, auth) on public.push_subscriptions to authenticated;
grant delete on public.push_subscriptions to authenticated;
grant insert (user_id, gym_id, fee_reminders, class_reminders, general)
  on public.notification_preferences to authenticated;
grant update (fee_reminders, class_reminders, general)
  on public.notification_preferences to authenticated;

-- ===== Políticas =====

-- gyms
create policy gyms_select on public.gyms for select to authenticated
  using (id = (select private.current_gym_id()));
create policy gyms_update on public.gyms for update to authenticated
  using (id = (select private.current_gym_id())
         and (select private.has_role(array['administrador'])))
  with check (id = (select private.current_gym_id()));

-- gym_settings
create policy gym_settings_select on public.gym_settings for select to authenticated
  using (gym_id = (select private.current_gym_id()));
create policy gym_settings_update on public.gym_settings for update to authenticated
  using (gym_id = (select private.current_gym_id())
         and (select private.has_role(array['administrador'])))
  with check (gym_id = (select private.current_gym_id()));

-- gym_members (altas y bajas: solo desde el servidor con service role)
create policy gym_members_select on public.gym_members for select to authenticated
  using (gym_id = (select private.current_gym_id())
         and (user_id = (select auth.uid())
              or (select private.has_role(array['administrador', 'recepcion', 'profesor']))));
create policy gym_members_update on public.gym_members for update to authenticated
  using (gym_id = (select private.current_gym_id())
         and (select private.has_role(array['administrador'])))
  with check (gym_id = (select private.current_gym_id()));

-- students
create policy students_select on public.students for select to authenticated
  using (gym_id = (select private.current_gym_id())
         and ((select private.has_role(array['administrador', 'recepcion', 'profesor']))
              or user_id = (select auth.uid())));
create policy students_insert on public.students for insert to authenticated
  with check (gym_id = (select private.current_gym_id())
              and (select private.has_role(array['administrador', 'recepcion', 'profesor'])));
create policy students_update on public.students for update to authenticated
  using (gym_id = (select private.current_gym_id())
         and (select private.has_role(array['administrador', 'recepcion', 'profesor'])))
  with check (gym_id = (select private.current_gym_id())
              and (select private.has_role(array['administrador', 'recepcion', 'profesor'])));

-- student_status_log
create policy status_log_select on public.student_status_log for select to authenticated
  using (gym_id = (select private.current_gym_id())
         and (select private.has_role(array['administrador', 'recepcion', 'profesor'])));

-- payments (escritura: RPC del paso 5)
create policy payments_select on public.payments for select to authenticated
  using (gym_id = (select private.current_gym_id())
         and ((select private.has_role(array['administrador', 'recepcion']))
              or student_id = (select private.current_student_id())));

-- health_access_log (health_records y health_consents: sin políticas, solo RPC)
create policy health_access_select on public.health_access_log for select to authenticated
  using (gym_id = (select private.current_gym_id())
         and (select private.has_role(array['administrador'])));

-- exercises
create policy exercises_select on public.exercises for select to authenticated
  using (gym_id = (select private.current_gym_id()));
create policy exercises_insert on public.exercises for insert to authenticated
  with check (gym_id = (select private.current_gym_id())
              and (select private.has_role(array['administrador', 'profesor'])));
create policy exercises_update on public.exercises for update to authenticated
  using (gym_id = (select private.current_gym_id())
         and (select private.has_role(array['administrador', 'profesor'])))
  with check (gym_id = (select private.current_gym_id()));
create policy exercises_delete on public.exercises for delete to authenticated
  using (gym_id = (select private.current_gym_id())
         and (select private.has_role(array['administrador', 'profesor'])));

-- routines
create policy routines_select on public.routines for select to authenticated
  using (gym_id = (select private.current_gym_id())
         and ((select private.has_role(array['administrador', 'recepcion', 'profesor']))
              or owner_student_id = (select private.current_student_id())
              or exists (
                   select 1 from public.routine_assignments a
                   where a.routine_id = routines.id
                     and a.student_id = (select private.current_student_id())
                 )));
create policy routines_insert on public.routines for insert to authenticated
  with check (gym_id = (select private.current_gym_id())
              and (select private.has_role(array['administrador', 'profesor']))
              and owner_student_id is null
              and (created_by is null or created_by = (select auth.uid())));
create policy routines_update on public.routines for update to authenticated
  using (gym_id = (select private.current_gym_id())
         and (select private.has_role(array['administrador', 'profesor'])))
  with check (gym_id = (select private.current_gym_id()));

-- routine_exercises: la visibilidad hereda la de la rutina
create policy routine_ex_select on public.routine_exercises for select to authenticated
  using (gym_id = (select private.current_gym_id())
         and exists (select 1 from public.routines r where r.id = routine_exercises.routine_id));
create policy routine_ex_insert on public.routine_exercises for insert to authenticated
  with check (gym_id = (select private.current_gym_id())
              and (select private.has_role(array['administrador', 'profesor'])));
create policy routine_ex_update on public.routine_exercises for update to authenticated
  using (gym_id = (select private.current_gym_id())
         and (select private.has_role(array['administrador', 'profesor'])))
  with check (gym_id = (select private.current_gym_id()));
create policy routine_ex_delete on public.routine_exercises for delete to authenticated
  using (gym_id = (select private.current_gym_id())
         and (select private.has_role(array['administrador', 'profesor'])));

-- routine_assignments (sin DELETE: el historial se conserva)
create policy assignments_select on public.routine_assignments for select to authenticated
  using (gym_id = (select private.current_gym_id())
         and ((select private.has_role(array['administrador', 'recepcion', 'profesor']))
              or student_id = (select private.current_student_id())));
create policy assignments_insert on public.routine_assignments for insert to authenticated
  with check (gym_id = (select private.current_gym_id())
              and (select private.has_role(array['administrador', 'profesor']))
              and (assigned_by is null or assigned_by = (select auth.uid())));
create policy assignments_update on public.routine_assignments for update to authenticated
  using (gym_id = (select private.current_gym_id())
         and (select private.has_role(array['administrador', 'profesor'])))
  with check (gym_id = (select private.current_gym_id()));

-- routine_change_requests
create policy change_req_select on public.routine_change_requests for select to authenticated
  using (gym_id = (select private.current_gym_id())
         and ((select private.has_role(array['administrador', 'recepcion', 'profesor']))
              or student_id = (select private.current_student_id())));
create policy change_req_insert on public.routine_change_requests for insert to authenticated
  with check (gym_id = (select private.current_gym_id())
              and student_id = (select private.current_student_id()));
create policy change_req_update on public.routine_change_requests for update to authenticated
  using (gym_id = (select private.current_gym_id())
         and (select private.has_role(array['administrador', 'profesor'])))
  with check (gym_id = (select private.current_gym_id())
              and (resolved_by is null or resolved_by = (select auth.uid())));

-- workouts (sin UPDATE ni DELETE: la sincronización es insert idempotente)
create policy workouts_select on public.workouts for select to authenticated
  using (gym_id = (select private.current_gym_id())
         and ((select private.has_role(array['administrador', 'profesor']))
              or student_id = (select private.current_student_id())));
create policy workouts_insert on public.workouts for insert to authenticated
  with check (gym_id = (select private.current_gym_id())
              and student_id = (select private.current_student_id()));

create policy workout_sets_select on public.workout_sets for select to authenticated
  using (gym_id = (select private.current_gym_id())
         and exists (select 1 from public.workouts w where w.id = workout_sets.workout_id));
create policy workout_sets_insert on public.workout_sets for insert to authenticated
  with check (gym_id = (select private.current_gym_id())
              and exists (
                   select 1 from public.workouts w
                   where w.id = workout_sets.workout_id
                     and w.student_id = (select private.current_student_id())
                 ));

-- class_templates y class_sessions (generación de sesiones: función del paso 10)
create policy templates_select on public.class_templates for select to authenticated
  using (gym_id = (select private.current_gym_id()));
create policy templates_insert on public.class_templates for insert to authenticated
  with check (gym_id = (select private.current_gym_id())
              and (select private.has_role(array['administrador'])));
create policy templates_update on public.class_templates for update to authenticated
  using (gym_id = (select private.current_gym_id())
         and (select private.has_role(array['administrador'])))
  with check (gym_id = (select private.current_gym_id()));

create policy sessions_select on public.class_sessions for select to authenticated
  using (gym_id = (select private.current_gym_id()));
create policy sessions_update on public.class_sessions for update to authenticated
  using (gym_id = (select private.current_gym_id())
         and (select private.has_role(array['administrador'])))
  with check (gym_id = (select private.current_gym_id()));

-- class_enrollments y attendance (escritura: RPC de los pasos 10 y 11)
create policy enrollments_select on public.class_enrollments for select to authenticated
  using (gym_id = (select private.current_gym_id())
         and ((select private.has_role(array['administrador', 'recepcion', 'profesor']))
              or student_id = (select private.current_student_id())));
create policy attendance_select on public.attendance for select to authenticated
  using (gym_id = (select private.current_gym_id())
         and ((select private.has_role(array['administrador', 'recepcion', 'profesor']))
              or student_id = (select private.current_student_id())));

-- staff_time_log (escritura: paso posterior)
create policy staff_time_select on public.staff_time_log for select to authenticated
  using (gym_id = (select private.current_gym_id())
         and ((select private.has_role(array['administrador']))
              or member_id = (select private.current_member_id())));

-- announcements
create policy announcements_select on public.announcements for select to authenticated
  using (gym_id = (select private.current_gym_id())
         and ((select private.has_role(array['administrador', 'recepcion', 'profesor']))
              or (published_at <= now() and (expires_at is null or expires_at > now()))));
create policy announcements_insert on public.announcements for insert to authenticated
  with check (gym_id = (select private.current_gym_id())
              and (select private.has_role(array['administrador', 'recepcion']))
              and (created_by is null or created_by = (select auth.uid())));
create policy announcements_update on public.announcements for update to authenticated
  using (gym_id = (select private.current_gym_id())
         and (select private.has_role(array['administrador', 'recepcion'])))
  with check (gym_id = (select private.current_gym_id()));
create policy announcements_delete on public.announcements for delete to authenticated
  using (gym_id = (select private.current_gym_id())
         and (select private.has_role(array['administrador', 'recepcion'])));

-- push (el envío se implementa más adelante)
create policy push_subs_select on public.push_subscriptions for select to authenticated
  using (user_id = (select auth.uid()) and gym_id = (select private.current_gym_id()));
create policy push_subs_insert on public.push_subscriptions for insert to authenticated
  with check (user_id = (select auth.uid()) and gym_id = (select private.current_gym_id()));
create policy push_subs_delete on public.push_subscriptions for delete to authenticated
  using (user_id = (select auth.uid()) and gym_id = (select private.current_gym_id()));

create policy notif_prefs_select on public.notification_preferences for select to authenticated
  using (user_id = (select auth.uid()) and gym_id = (select private.current_gym_id()));
create policy notif_prefs_insert on public.notification_preferences for insert to authenticated
  with check (user_id = (select auth.uid()) and gym_id = (select private.current_gym_id()));
create policy notif_prefs_update on public.notification_preferences for update to authenticated
  using (user_id = (select auth.uid()) and gym_id = (select private.current_gym_id()))
  with check (user_id = (select auth.uid()) and gym_id = (select private.current_gym_id()));

create policy notif_log_select on public.notification_log for select to authenticated
  using (gym_id = (select private.current_gym_id())
         and (user_id = (select auth.uid())
              or (select private.has_role(array['administrador']))));

-- audit_log: solo lectura para administrador
create policy audit_select on public.audit_log for select to authenticated
  using (gym_id = (select private.current_gym_id())
         and (select private.has_role(array['administrador'])));