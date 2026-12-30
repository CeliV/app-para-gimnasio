-- Permisos que usan las Server Actions con la clave secreta (alta de cuentas).
grant usage on schema public to service_role;
grant select on public.students to service_role;
grant update (user_id) on public.students to service_role;
grant select, insert on public.gym_members to service_role;
