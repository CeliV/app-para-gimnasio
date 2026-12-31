-- Cobro de la cuota mensual. Única vía de escritura en payments.
create function public.register_payment(
  p_student_id uuid,
  p_amount numeric,
  p_method text,
  p_expected_due_date date
) returns date
language plpgsql security definer set search_path = '' as $$
declare
  v_gym_id uuid := private.current_gym_id();
  v_student public.students%rowtype;
  v_start date;
  v_end date;
begin
  if v_gym_id is null or not private.has_role(array['administrador', 'recepcion']) then
    raise exception 'sin permiso' using errcode = '42501';
  end if;
  if p_amount is null or p_amount <= 0 or p_method is null
     or p_method not in ('efectivo', 'transferencia') then
    raise exception 'datos de pago inválidos' using errcode = '22023';
  end if;

  select * into v_student from public.students
   where id = p_student_id and gym_id = v_gym_id
     for update;
  if not found then
    raise exception 'alumno no encontrado' using errcode = 'P0002';
  end if;

  -- Evita cobrar dos veces por doble clic o por dos personas a la vez.
  if v_student.due_date is distinct from p_expected_due_date then
    raise exception 'la cuota cambió' using errcode = '40001';
  end if;

  v_start := case
    when v_student.due_date >= public.today_ar() then v_student.due_date + 1
    else public.today_ar()
  end;
  v_end := (v_start + interval '1 month')::date - 1;

  insert into public.payments
    (gym_id, student_id, amount, method, period_start, period_end, registered_by)
  values
    (v_gym_id, p_student_id, p_amount, p_method, v_start, v_end, (select auth.uid()));

  update public.students set status = 'activo'
   where id = p_student_id and gym_id = v_gym_id and status <> 'activo';

  return v_end;
end $$;

revoke all on function public.register_payment(uuid, numeric, text, date) from public, anon;
grant execute on function public.register_payment(uuid, numeric, text, date) to authenticated;
