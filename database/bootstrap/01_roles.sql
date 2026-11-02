-- CafeOS database roles. Run once per cluster as a superuser. Idempotent.
--
--   cafeos_owner     runs migrations and owns every object. NOT used by the running API.
--   cafeos_app       tenant plane: runtime API requests inside a tenant context (RLS by tenant_id).
--   cafeos_auth      identity plane: login, sessions, tokens, MFA. No access to tenant business data.
--   cafeos_platform  platform plane: Super Admin operations. Separate pool, every use is audited.
--
-- None of them is a superuser and none can bypass row-level security.
do $$
declare
  r text;
begin
  foreach r in array array['cafeos_owner', 'cafeos_app', 'cafeos_auth', 'cafeos_platform'] loop
    if not exists (select 1 from pg_roles where rolname = r) then
      execute format('create role %I login nosuperuser nocreatedb nocreaterole nobypassrls noinherit', r);
    else
      execute format('alter role %I nosuperuser nocreatedb nocreaterole nobypassrls', r);
    end if;
    -- Every session of every CafeOS role runs in UTC. Prisma 7 + the pg driver adapter read and write
    -- timestamptz relative to the session time zone; with any other zone, database-generated times
    -- (now()) and application-written times would disagree by the zone offset (found by the test suite).
    execute format('alter role %I set timezone to %L', r, 'UTC');
  end loop;
end
$$;
