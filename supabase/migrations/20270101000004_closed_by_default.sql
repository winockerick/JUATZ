-- Supabase gives visitors (anon) and members (authenticated) every right on each new
-- table and function in "public", and PostgreSQL lets everybody run new functions.
-- So a later migration that forgot one line would open itself to the internet.
-- From here on new objects start closed and must be granted by name.
-- This changes rights only: no table, function or row is removed.

-- New objects made by postgres, the role that runs migrations.
alter default privileges for role postgres in schema public revoke all on tables from anon, authenticated;
alter default privileges for role postgres in schema public revoke all on sequences from anon, authenticated;
alter default privileges for role postgres in schema public revoke execute on functions from anon, authenticated;
-- PostgreSQL's own "everybody" default cannot be changed for one schema, so this names none.
alter default privileges for role postgres revoke execute on functions from public;

-- Existing objects: tables were closed already. This closes the rest the same way.
revoke all on all tables in schema public from public, anon, authenticated;
revoke all on all sequences in schema public from public, anon, authenticated;
revoke create on schema public from public, anon, authenticated;

-- Supabase's own trusted role keeps what it had.
grant all on all tables in schema public to service_role;
grant all on all sequences in schema public to service_role;
grant execute on all functions in schema public to service_role;
