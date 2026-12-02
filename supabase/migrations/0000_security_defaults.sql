-- Extensión primero, antes de cerrar los defaults. En esquema aparte para que
-- sus funciones no queden expuestas como RPC en public.
create extension if not exists btree_gist with schema extensions;

create schema if not exists private;
grant usage on schema private to authenticated;

-- EXECUTE implícito de PUBLIC (default global, sin "in schema")
alter default privileges for role postgres
  revoke execute on functions from public;

-- EXECUTE que Supabase da en public a anon y authenticated
alter default privileges for role postgres in schema public
  revoke execute on functions from anon, authenticated;