-- CafeOS Phase 1 foundation: identity, tenancy, RBAC, audit.
-- Runs as role cafeos_owner (owner of every object). Roles are created by database/bootstrap/01_roles.sql.
-- Tenant isolation: tenant_id on every tenant-owned table + FORCED row level security.
-- The runtime roles are not superusers and cannot bypass RLS.

revoke all on all tables in schema public from public;

------------------------------------------------------------------------------
-- Helper functions (schema "app")
------------------------------------------------------------------------------
create schema if not exists app;
grant usage on schema app to cafeos_app, cafeos_auth, cafeos_platform;

-- Tenant context set per transaction by the API: select set_config('app.tenant_id', $1, true)
-- Returns NULL when unset, so every tenant policy then matches no row (fails closed).
create function app.current_tenant_id() returns uuid
language sql stable parallel safe
as $$ select nullif(current_setting('app.tenant_id', true), '')::uuid $$;

create function app.current_user_id() returns uuid
language sql stable parallel safe
as $$ select nullif(current_setting('app.user_id', true), '')::uuid $$;

create function app.set_updated_at() returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end
$$;

create function app.forbid_modification() returns trigger
language plpgsql
as $$
begin
  raise exception 'audit_logs is append-only: % is not allowed', tg_op
    using errcode = 'insufficient_privilege';
end
$$;

------------------------------------------------------------------------------
-- Identity (global, not tenant-owned)
------------------------------------------------------------------------------
create table users (
  id                  uuid primary key default gen_random_uuid(),
  email               text not null check (email = lower(email) and length(email) <= 254),
  email_verified_at   timestamptz,
  password_hash       text,
  display_name        text not null check (length(display_name) between 1 and 120),
  phone               text,
  locale              text not null default 'en' check (locale in ('en', 'ur')),
  status              text not null default 'ACTIVE' check (status in ('ACTIVE', 'PENDING', 'DISABLED')),
  mfa_enabled         boolean not null default false,
  failed_login_count  integer not null default 0,
  locked_until        timestamptz,
  last_login_at       timestamptz,
  password_changed_at timestamptz,
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now(),
  deleted_at          timestamptz
);
create unique index users_email_active_key on users (email) where deleted_at is null;

create table platform_staff (
  user_id       uuid primary key references users (id),
  platform_role text not null check (platform_role in ('SUPER_ADMIN', 'SUPPORT', 'BILLING')),
  created_by    uuid references users (id),
  created_at    timestamptz not null default now()
);

------------------------------------------------------------------------------
-- Tenancy
------------------------------------------------------------------------------
create table tenants (
  id               uuid primary key default gen_random_uuid(),
  name             text not null check (length(name) between 2 and 120),
  slug             text not null check (slug ~ '^[a-z0-9][a-z0-9-]{1,38}[a-z0-9]$'),
  status           text not null default 'ACTIVE' check (status in ('PENDING', 'ACTIVE', 'SUSPENDED', 'CLOSED')),
  suspended_at     timestamptz,
  suspended_reason text,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  deleted_at       timestamptz
);
create unique index tenants_slug_active_key on tenants (slug) where deleted_at is null;

create table tenant_settings (
  tenant_id      uuid primary key references tenants (id),
  timezone       text not null default 'Asia/Karachi',
  currency       text not null default 'PKR' check (currency ~ '^[A-Z]{3}$'),
  default_locale text not null default 'en' check (default_locale in ('en', 'ur')),
  contact_email  text,
  contact_phone  text,
  address        text,
  settings       jsonb not null default '{}'::jsonb,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);

create table branches (
  id         uuid primary key default gen_random_uuid(),
  tenant_id  uuid not null references tenants (id),
  name       text not null check (length(name) between 1 and 120),
  code       text not null check (code ~ '^[A-Z0-9][A-Z0-9_-]{0,19}$'),
  address    text,
  phone      text,
  status     text not null default 'ACTIVE' check (status in ('ACTIVE', 'INACTIVE')),
  is_default boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  unique (tenant_id, id)
);
create unique index branches_tenant_code_active_key on branches (tenant_id, code) where deleted_at is null;
create unique index branches_one_default_per_tenant on branches (tenant_id) where is_default and deleted_at is null;

create table branch_settings (
  branch_id  uuid primary key,
  tenant_id  uuid not null,
  timezone   text,
  settings   jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (tenant_id, branch_id),
  foreign key (tenant_id, branch_id) references branches (tenant_id, id)
);

create table customer_profiles (
  id               uuid primary key default gen_random_uuid(),
  tenant_id        uuid not null references tenants (id),
  user_id          uuid not null references users (id),
  marketing_opt_in boolean not null default false,
  notes            text,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  unique (tenant_id, id),
  unique (tenant_id, user_id)
);
create index customer_profiles_user_idx on customer_profiles (user_id);

------------------------------------------------------------------------------
-- RBAC
------------------------------------------------------------------------------
-- Global catalogue of permission codes (seeded by the API CLI). Not tenant-owned.
create table permissions (
  id          uuid primary key default gen_random_uuid(),
  code        text not null unique check (code ~ '^[a-z_]+(:[a-z_]+)+$'),
  description text not null,
  scope       text not null default 'TENANT' check (scope in ('TENANT', 'PLATFORM')),
  created_at  timestamptz not null default now()
);

create table roles (
  id          uuid primary key default gen_random_uuid(),
  tenant_id   uuid not null references tenants (id),
  code        text not null check (code ~ '^[A-Z][A-Z0-9_]{1,39}$'),
  name        text not null check (length(name) between 1 and 80),
  description text,
  is_system   boolean not null default false,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  unique (tenant_id, id),
  unique (tenant_id, code)
);

create table role_permissions (
  role_id       uuid not null,
  permission_id uuid not null references permissions (id),
  tenant_id     uuid not null,
  created_at    timestamptz not null default now(),
  primary key (role_id, permission_id),
  foreign key (tenant_id, role_id) references roles (tenant_id, id)
);
create index role_permissions_tenant_idx on role_permissions (tenant_id);

create table memberships (
  id           uuid primary key default gen_random_uuid(),
  tenant_id    uuid not null references tenants (id),
  user_id      uuid not null references users (id),
  status       text not null default 'ACTIVE' check (status in ('INVITED', 'ACTIVE', 'SUSPENDED', 'REMOVED')),
  all_branches boolean not null default true,
  invited_by   uuid references users (id),
  joined_at    timestamptz,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  deleted_at   timestamptz,
  unique (tenant_id, id)
);
create unique index memberships_tenant_user_active_key on memberships (tenant_id, user_id) where deleted_at is null;
create index memberships_user_idx on memberships (user_id) where deleted_at is null;

create table membership_roles (
  membership_id uuid not null,
  role_id       uuid not null,
  tenant_id     uuid not null,
  created_at    timestamptz not null default now(),
  primary key (membership_id, role_id),
  foreign key (tenant_id, membership_id) references memberships (tenant_id, id),
  foreign key (tenant_id, role_id) references roles (tenant_id, id)
);
create index membership_roles_tenant_idx on membership_roles (tenant_id);

-- Branch access control: used only when memberships.all_branches is false.
create table membership_branches (
  membership_id uuid not null,
  branch_id     uuid not null,
  tenant_id     uuid not null,
  created_at    timestamptz not null default now(),
  primary key (membership_id, branch_id),
  foreign key (tenant_id, membership_id) references memberships (tenant_id, id),
  foreign key (tenant_id, branch_id) references branches (tenant_id, id)
);
create index membership_branches_tenant_idx on membership_branches (tenant_id);

------------------------------------------------------------------------------
-- Sessions and account security (identity plane only)
------------------------------------------------------------------------------
create table sessions (
  id                 uuid primary key default gen_random_uuid(),
  user_id            uuid not null references users (id),
  tenant_id          uuid references tenants (id),
  device_label       text,
  user_agent         text,
  ip_address         text,
  device_hash        text,
  mfa_verified_at    timestamptz,
  reauthenticated_at timestamptz,
  created_at         timestamptz not null default now(),
  last_seen_at       timestamptz not null default now(),
  expires_at         timestamptz not null,
  revoked_at         timestamptz,
  revoked_reason     text
);
create index sessions_user_active_idx on sessions (user_id) where revoked_at is null;

create table refresh_tokens (
  id         uuid primary key default gen_random_uuid(),
  session_id uuid not null references sessions (id),
  user_id    uuid not null references users (id),
  family_id  uuid not null,
  token_hash text not null unique,
  parent_id  uuid references refresh_tokens (id),
  issued_at  timestamptz not null default now(),
  expires_at timestamptz not null,
  used_at    timestamptz,
  revoked_at timestamptz
);
create index refresh_tokens_family_idx on refresh_tokens (family_id);
create index refresh_tokens_session_idx on refresh_tokens (session_id);

create table mfa_factors (
  id                uuid primary key default gen_random_uuid(),
  user_id           uuid not null references users (id),
  type              text not null default 'TOTP' check (type in ('TOTP')),
  secret_ciphertext text not null,
  label             text,
  confirmed_at      timestamptz,
  last_used_step    bigint,
  revoked_at        timestamptz,
  created_at        timestamptz not null default now()
);
create unique index mfa_factors_user_active_key on mfa_factors (user_id, type)
  where revoked_at is null and confirmed_at is not null;

create table backup_codes (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references users (id),
  code_hash  text not null,
  used_at    timestamptz,
  created_at timestamptz not null default now()
);
create unique index backup_codes_hash_key on backup_codes (user_id, code_hash);

create table password_resets (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null references users (id),
  token_hash   text not null unique,
  purpose      text not null default 'RESET' check (purpose in ('RESET', 'INVITE')),
  expires_at   timestamptz not null,
  used_at      timestamptz,
  requested_ip text,
  created_at   timestamptz not null default now()
);
create index password_resets_user_idx on password_resets (user_id);

------------------------------------------------------------------------------
-- Audit log (append-only)
------------------------------------------------------------------------------
create table audit_logs (
  id            uuid primary key default gen_random_uuid(),
  tenant_id     uuid references tenants (id),
  actor_user_id uuid references users (id),
  actor_type    text not null check (actor_type in ('USER', 'PLATFORM', 'SYSTEM', 'ANONYMOUS')),
  category      text not null check (category in ('AUTH', 'SECURITY', 'TENANT', 'STAFF', 'ROLE', 'BRANCH', 'PLATFORM', 'DATA')),
  action        text not null,
  outcome       text not null default 'SUCCESS' check (outcome in ('SUCCESS', 'FAILURE', 'DENIED')),
  target_type   text,
  target_id     text,
  ip_address    text,
  user_agent    text,
  request_id    text,
  metadata      jsonb not null default '{}'::jsonb,
  created_at    timestamptz not null default now()
);
create index audit_logs_tenant_created_idx on audit_logs (tenant_id, created_at desc);
create index audit_logs_actor_created_idx on audit_logs (actor_user_id, created_at desc);
create index audit_logs_action_created_idx on audit_logs (action, created_at desc);

-- Second layer of protection (the first is: no UPDATE/DELETE/TRUNCATE grants to any runtime role).
create trigger audit_logs_no_update_delete
  before update or delete on audit_logs
  for each row execute function app.forbid_modification();
create trigger audit_logs_no_truncate
  before truncate on audit_logs
  for each statement execute function app.forbid_modification();

------------------------------------------------------------------------------
-- updated_at triggers
------------------------------------------------------------------------------
create trigger users_updated_at before update on users for each row execute function app.set_updated_at();
create trigger tenants_updated_at before update on tenants for each row execute function app.set_updated_at();
create trigger tenant_settings_updated_at before update on tenant_settings for each row execute function app.set_updated_at();
create trigger branches_updated_at before update on branches for each row execute function app.set_updated_at();
create trigger branch_settings_updated_at before update on branch_settings for each row execute function app.set_updated_at();
create trigger customer_profiles_updated_at before update on customer_profiles for each row execute function app.set_updated_at();
create trigger roles_updated_at before update on roles for each row execute function app.set_updated_at();
create trigger memberships_updated_at before update on memberships for each row execute function app.set_updated_at();

------------------------------------------------------------------------------
-- Row level security (forced, so even the table owner is subject to it)
------------------------------------------------------------------------------
alter table users                enable row level security;
alter table platform_staff       enable row level security;
alter table tenants              enable row level security;
alter table tenant_settings      enable row level security;
alter table branches             enable row level security;
alter table branch_settings      enable row level security;
alter table customer_profiles    enable row level security;
alter table roles                enable row level security;
alter table role_permissions     enable row level security;
alter table memberships          enable row level security;
alter table membership_roles     enable row level security;
alter table membership_branches  enable row level security;
alter table sessions             enable row level security;
alter table refresh_tokens       enable row level security;
alter table mfa_factors          enable row level security;
alter table backup_codes         enable row level security;
alter table password_resets      enable row level security;
alter table audit_logs           enable row level security;

alter table users                force row level security;
alter table platform_staff       force row level security;
alter table tenants              force row level security;
alter table tenant_settings      force row level security;
alter table branches             force row level security;
alter table branch_settings      force row level security;
alter table customer_profiles    force row level security;
alter table roles                force row level security;
alter table role_permissions     force row level security;
alter table memberships          force row level security;
alter table membership_roles     force row level security;
alter table membership_branches  force row level security;
alter table sessions             force row level security;
alter table refresh_tokens       force row level security;
alter table mfa_factors          force row level security;
alter table backup_codes         force row level security;
alter table password_resets      force row level security;
alter table audit_logs           force row level security;

-- Tenant plane (cafeos_app): rows of the current tenant only. No context = no rows.
create policy tenant_isolation on tenant_settings   for all to cafeos_app using (tenant_id = app.current_tenant_id()) with check (tenant_id = app.current_tenant_id());
create policy tenant_isolation on branches          for all to cafeos_app using (tenant_id = app.current_tenant_id()) with check (tenant_id = app.current_tenant_id());
create policy tenant_isolation on branch_settings   for all to cafeos_app using (tenant_id = app.current_tenant_id()) with check (tenant_id = app.current_tenant_id());
create policy tenant_isolation on customer_profiles for all to cafeos_app using (tenant_id = app.current_tenant_id()) with check (tenant_id = app.current_tenant_id());
create policy tenant_isolation on roles             for all to cafeos_app using (tenant_id = app.current_tenant_id()) with check (tenant_id = app.current_tenant_id());
create policy tenant_isolation on role_permissions  for all to cafeos_app using (tenant_id = app.current_tenant_id()) with check (tenant_id = app.current_tenant_id());
create policy tenant_isolation on memberships       for all to cafeos_app using (tenant_id = app.current_tenant_id()) with check (tenant_id = app.current_tenant_id());
create policy tenant_isolation on membership_roles  for all to cafeos_app using (tenant_id = app.current_tenant_id()) with check (tenant_id = app.current_tenant_id());
create policy tenant_isolation on membership_branches for all to cafeos_app using (tenant_id = app.current_tenant_id()) with check (tenant_id = app.current_tenant_id());
create policy tenant_isolation on audit_logs        for all to cafeos_app using (tenant_id = app.current_tenant_id()) with check (tenant_id = app.current_tenant_id());

-- A tenant sees and edits only its own tenant row. A customer sees only their own profiles across restaurants.
create policy tenant_self on tenants for all to cafeos_app using (id = app.current_tenant_id()) with check (id = app.current_tenant_id());
create policy own_profile on customer_profiles for select to cafeos_app using (user_id = app.current_user_id());

-- Users: tenant staff can read directory fields of members of their own tenant, and the current user can read self.
create policy member_directory on users for select to cafeos_app
  using (
    id = app.current_user_id()
    or exists (
      select 1 from memberships m
      where m.user_id = users.id and m.tenant_id = app.current_tenant_id() and m.deleted_at is null
    )
  );

-- Identity plane (cafeos_auth): owns identity tables, can only READ the tenancy tables needed to build a session.
create policy identity_all on users            for all    to cafeos_auth using (true) with check (true);
create policy identity_all on sessions         for all    to cafeos_auth using (true) with check (true);
create policy identity_all on refresh_tokens   for all    to cafeos_auth using (true) with check (true);
create policy identity_all on mfa_factors      for all    to cafeos_auth using (true) with check (true);
create policy identity_all on backup_codes     for all    to cafeos_auth using (true) with check (true);
create policy identity_all on password_resets  for all    to cafeos_auth using (true) with check (true);
create policy identity_read on platform_staff  for select to cafeos_auth using (true);
create policy identity_read on tenants         for select to cafeos_auth using (true);
create policy identity_read on memberships     for select to cafeos_auth using (true);
create policy identity_read on membership_roles for select to cafeos_auth using (true);
create policy identity_read on membership_branches for select to cafeos_auth using (true);
create policy identity_read on roles           for select to cafeos_auth using (true);
create policy identity_read on role_permissions for select to cafeos_auth using (true);
create policy identity_accept_invite on memberships for update to cafeos_auth using (status = 'INVITED') with check (status = 'ACTIVE');
create policy identity_audit_insert on audit_logs for insert to cafeos_auth with check (true);

-- Platform plane (cafeos_platform): explicit policies, separate pool, audited by the API.
create policy platform_all on users             for all to cafeos_platform using (true) with check (true);
create policy platform_all on platform_staff    for all to cafeos_platform using (true) with check (true);
create policy platform_all on tenants           for all to cafeos_platform using (true) with check (true);
create policy platform_all on tenant_settings   for all to cafeos_platform using (true) with check (true);
create policy platform_all on branches          for all to cafeos_platform using (true) with check (true);
create policy platform_all on branch_settings   for all to cafeos_platform using (true) with check (true);
create policy platform_all on customer_profiles for all to cafeos_platform using (true) with check (true);
create policy platform_all on roles             for all to cafeos_platform using (true) with check (true);
create policy platform_all on role_permissions  for all to cafeos_platform using (true) with check (true);
create policy platform_all on memberships       for all to cafeos_platform using (true) with check (true);
create policy platform_all on membership_roles  for all to cafeos_platform using (true) with check (true);
create policy platform_all on membership_branches for all to cafeos_platform using (true) with check (true);
create policy platform_all on audit_logs        for all to cafeos_platform using (true) with check (true);
create policy platform_invite on password_resets for insert to cafeos_platform with check (purpose = 'INVITE');

------------------------------------------------------------------------------
-- Grants (least privilege). Nothing is granted to PUBLIC.
------------------------------------------------------------------------------
grant select on permissions to cafeos_app, cafeos_auth, cafeos_platform;

-- cafeos_app: tenant plane
grant select on tenants to cafeos_app;
grant update (name, updated_at) on tenants to cafeos_app;
grant select, insert, update on tenant_settings, branches, branch_settings, customer_profiles, roles, memberships to cafeos_app;
grant select, insert, delete on role_permissions, membership_roles, membership_branches to cafeos_app;
grant select, insert on audit_logs to cafeos_app;
-- Secret columns (password_hash, failed_login_count, locked_until) are NOT readable by the tenant plane.
grant select (id, email, email_verified_at, display_name, phone, locale, status, mfa_enabled, last_login_at, created_at, updated_at, deleted_at) on users to cafeos_app;

-- cafeos_auth: identity plane
grant select, insert, update on users, sessions, refresh_tokens, mfa_factors, backup_codes, password_resets to cafeos_auth;
grant select on platform_staff, tenants, memberships, membership_roles, membership_branches, roles, role_permissions to cafeos_auth;
grant update (status, joined_at, updated_at) on memberships to cafeos_auth;
grant insert on audit_logs to cafeos_auth;

-- cafeos_platform: platform plane
grant select, insert, update on tenants, tenant_settings, branches, branch_settings, roles, memberships, platform_staff to cafeos_platform;
grant select, insert, delete on role_permissions, membership_roles, membership_branches to cafeos_platform;
grant select, insert on audit_logs to cafeos_platform;
grant select on customer_profiles to cafeos_platform;
grant select (id, email, email_verified_at, display_name, phone, locale, status, mfa_enabled, last_login_at, created_at, updated_at, deleted_at) on users to cafeos_platform;
grant insert on users to cafeos_platform;
grant update (status, updated_at) on users to cafeos_platform;
grant insert on password_resets to cafeos_platform;
-- No role has UPDATE, DELETE or TRUNCATE on audit_logs. No role has DELETE on identity or tenancy tables
-- except the link tables above. Removal is soft (deleted_at / status).
