-- Dinevo foundation: profiles, roles and permissions, restaurants (tenants), branches,
-- memberships and audit logging. Every table has Row Level Security; clients get only the
-- column privileges they need. Helper functions live in the "private" schema, which the
-- Supabase API does not expose.

create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to anon, authenticated, service_role;

-- ---------------------------------------------------------------------------
-- Generic triggers
-- ---------------------------------------------------------------------------

create function private.set_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- A row can never be moved to another restaurant.
create function private.prevent_tenant_change() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.restaurant_id is distinct from old.restaurant_id then
    raise exception 'tenant_change_not_allowed' using errcode = '42501';
  end if;
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- Profiles (one per auth user)
-- ---------------------------------------------------------------------------

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text not null default '' check (char_length(full_name) <= 120),
  phone text check (phone ~ '^\+?[0-9 ()-]{7,20}$'),
  locale text not null default 'en' check (locale in ('en', 'ur')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger profiles_set_updated_at before update on public.profiles
  for each row execute function private.set_updated_at();

create function private.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, full_name, locale)
  values (
    new.id,
    left(btrim(coalesce(new.raw_user_meta_data ->> 'full_name', '')), 120),
    case when new.raw_user_meta_data ->> 'locale' = 'ur' then 'ur' else 'en' end
  );
  return new;
end;
$$;

create trigger on_auth_user_created after insert on auth.users
  for each row execute function private.handle_new_user();

-- ---------------------------------------------------------------------------
-- Roles and permissions (reference data)
-- ---------------------------------------------------------------------------

create table public.roles (
  key text primary key check (key ~ '^[a-z_]{2,32}$'),
  name text not null,
  -- Higher rank = more authority. Nobody can manage a member of equal or higher rank.
  rank smallint not null check (rank between 1 and 100)
);

create table public.permissions (
  key text primary key check (key ~ '^[a-z_]+\.[a-z_]+$'),
  description text not null
);

create table public.role_permissions (
  role_key text not null references public.roles (key) on delete cascade,
  permission_key text not null references public.permissions (key) on delete cascade,
  primary key (role_key, permission_key)
);

insert into public.roles (key, name, rank) values
  ('owner', 'Owner', 100),
  ('manager', 'Manager', 80),
  ('cashier', 'Cashier', 40),
  ('waiter', 'Waiter', 30),
  ('kitchen', 'Kitchen staff', 30),
  ('rider', 'Delivery rider', 20);

insert into public.permissions (key, description) values
  ('restaurant.manage', 'Edit restaurant details'),
  ('branch.manage', 'Add and edit branches'),
  ('members.read', 'See the team list'),
  ('members.manage', 'Add, change and remove team members'),
  ('menu.read', 'See the full menu, including hidden items'),
  ('menu.manage', 'Add, edit and remove categories and products'),
  ('audit.read', 'See the activity log');

insert into public.role_permissions (role_key, permission_key)
select 'owner', key from public.permissions
union all
select 'manager', key from public.permissions where key <> 'restaurant.manage'
union all
select role_key, permission_key from (values
  ('cashier', 'menu.read'), ('cashier', 'members.read'),
  ('waiter', 'menu.read'), ('kitchen', 'menu.read'), ('rider', 'menu.read')
) as v (role_key, permission_key);

-- ---------------------------------------------------------------------------
-- Restaurants (tenants) and branches
-- ---------------------------------------------------------------------------

create table public.restaurants (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(btrim(name)) between 2 and 120),
  slug text not null check (slug ~ '^[a-z0-9][a-z0-9-]{1,48}[a-z0-9]$'),
  description text check (char_length(description) <= 1000),
  phone text check (phone ~ '^\+?[0-9 ()-]{7,20}$'),
  email text check (email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$' and char_length(email) <= 254),
  city text check (char_length(city) <= 80),
  address text check (char_length(address) <= 300),
  currency text not null default 'PKR' check (currency ~ '^[A-Z]{3}$'),
  timezone text not null default 'Asia/Karachi' check (char_length(timezone) <= 64),
  status text not null default 'active' check (status in ('active', 'suspended')),
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create unique index restaurants_slug_key on public.restaurants (slug);

create trigger restaurants_set_updated_at before update on public.restaurants
  for each row execute function private.set_updated_at();

create table public.branches (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants (id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 2 and 120),
  phone text check (phone ~ '^\+?[0-9 ()-]{7,20}$'),
  city text check (char_length(city) <= 80),
  address text check (char_length(address) <= 300),
  is_main boolean not null default false,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  unique (restaurant_id, id)
);

create unique index branches_one_main_key on public.branches (restaurant_id)
  where is_main and deleted_at is null;
create unique index branches_name_key on public.branches (restaurant_id, lower(btrim(name)))
  where deleted_at is null;

create trigger branches_set_updated_at before update on public.branches
  for each row execute function private.set_updated_at();
create trigger branches_prevent_tenant_change before update on public.branches
  for each row execute function private.prevent_tenant_change();

create function private.protect_main_branch() returns trigger
language plpgsql set search_path = '' as $$
begin
  if old.is_main and (new.deleted_at is not null or not new.is_active) then
    raise exception 'main_branch_required' using errcode = 'P0001';
  end if;
  return new;
end;
$$;

create trigger branches_protect_main before update on public.branches
  for each row execute function private.protect_main_branch();

-- ---------------------------------------------------------------------------
-- Memberships
-- ---------------------------------------------------------------------------

create table public.restaurant_members (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  role_key text not null references public.roles (key),
  branch_id uuid,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (restaurant_id, user_id),
  foreign key (restaurant_id, branch_id) references public.branches (restaurant_id, id)
);

create index restaurant_members_user_idx on public.restaurant_members (user_id);

create trigger restaurant_members_set_updated_at before update on public.restaurant_members
  for each row execute function private.set_updated_at();
create trigger restaurant_members_prevent_tenant_change before update on public.restaurant_members
  for each row execute function private.prevent_tenant_change();

-- A restaurant must always keep at least one active owner.
create function private.protect_last_owner() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if old.role_key = 'owner' and old.is_active
     and (tg_op = 'DELETE' or new.role_key <> 'owner' or not new.is_active)
     and not exists (
       select 1 from public.restaurant_members m
       where m.restaurant_id = old.restaurant_id and m.id <> old.id
         and m.role_key = 'owner' and m.is_active
     )
     and exists (select 1 from public.restaurants r where r.id = old.restaurant_id)
  then
    raise exception 'last_owner_required' using errcode = 'P0001';
  end if;
  return case when tg_op = 'DELETE' then old else new end;
end;
$$;

create trigger restaurant_members_protect_last_owner before update or delete on public.restaurant_members
  for each row execute function private.protect_last_owner();

-- ---------------------------------------------------------------------------
-- Authorization helpers (used inside RLS policies)
-- ---------------------------------------------------------------------------

create function private.is_member(p_restaurant_id uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1
    from public.restaurant_members m
    join public.restaurants r on r.id = m.restaurant_id
    where m.restaurant_id = p_restaurant_id
      and m.user_id = (select auth.uid())
      and m.is_active
      and r.deleted_at is null
  );
$$;

-- Permissions only apply while the restaurant is active (a suspended restaurant is read-only).
create function private.has_permission(p_restaurant_id uuid, p_permission text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1
    from public.restaurant_members m
    join public.restaurants r on r.id = m.restaurant_id
    join public.role_permissions rp on rp.role_key = m.role_key
    where m.restaurant_id = p_restaurant_id
      and m.user_id = (select auth.uid())
      and m.is_active
      and r.deleted_at is null
      and r.status = 'active'
      and rp.permission_key = p_permission
  );
$$;

create function private.is_public_restaurant(p_restaurant_id uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.restaurants r
    where r.id = p_restaurant_id and r.status = 'active' and r.deleted_at is null
  );
$$;

create function private.role_rank(p_role_key text) returns smallint
language sql stable security definer set search_path = '' as $$
  select coalesce((select rank from public.roles where key = p_role_key), 0)::smallint;
$$;

create function private.my_rank(p_restaurant_id uuid) returns smallint
language sql stable security definer set search_path = '' as $$
  select coalesce((
    select r.rank from public.restaurant_members m
    join public.roles r on r.key = m.role_key
    where m.restaurant_id = p_restaurant_id and m.user_id = (select auth.uid()) and m.is_active
  ), 0)::smallint;
$$;

-- True when the current user and p_user_id work in a restaurant where the current user
-- may see the team list.
create function private.can_see_profile(p_user_id uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select p_user_id = (select auth.uid()) or exists (
    select 1
    from public.restaurant_members theirs
    where theirs.user_id = p_user_id
      and private.has_permission(theirs.restaurant_id, 'members.read')
  );
$$;

-- ---------------------------------------------------------------------------
-- Audit log
-- ---------------------------------------------------------------------------

create table public.audit_logs (
  id bigint generated always as identity primary key,
  -- No foreign key on purpose: the history stays readable for support after deletions.
  restaurant_id uuid,
  actor_id uuid,
  action text not null check (action in ('insert', 'update', 'delete')),
  table_name text not null,
  record_id uuid,
  old_data jsonb,
  new_data jsonb,
  created_at timestamptz not null default now()
);

create index audit_logs_restaurant_idx on public.audit_logs (restaurant_id, created_at desc);

create function private.audit_row() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_old jsonb;
  v_new jsonb;
begin
  if tg_op <> 'INSERT' then v_old := to_jsonb(old); end if;
  if tg_op <> 'DELETE' then v_new := to_jsonb(new); end if;
  if tg_op = 'UPDATE' and (v_old - 'updated_at') = (v_new - 'updated_at') then
    return null;
  end if;
  insert into public.audit_logs (restaurant_id, actor_id, action, table_name, record_id, old_data, new_data)
  values (
    coalesce(
      v_new ->> 'restaurant_id',
      v_old ->> 'restaurant_id',
      case when tg_table_name = 'restaurants' then coalesce(v_new ->> 'id', v_old ->> 'id') end
    )::uuid,
    (select auth.uid()),
    lower(tg_op),
    tg_table_name,
    coalesce(v_new ->> 'id', v_old ->> 'id')::uuid,
    v_old,
    v_new
  );
  return null;
end;
$$;

create trigger restaurants_audit after insert or update or delete on public.restaurants
  for each row execute function private.audit_row();
create trigger branches_audit after insert or update or delete on public.branches
  for each row execute function private.audit_row();
create trigger restaurant_members_audit after insert or update or delete on public.restaurant_members
  for each row execute function private.audit_row();

-- ---------------------------------------------------------------------------
-- Public functions (called by the apps)
-- ---------------------------------------------------------------------------

create function public.my_permissions(p_restaurant_id uuid) returns text[]
language sql stable security definer set search_path = '' as $$
  select coalesce(array_agg(rp.permission_key order by rp.permission_key), '{}')
  from public.restaurant_members m
  join public.restaurants r on r.id = m.restaurant_id
  join public.role_permissions rp on rp.role_key = m.role_key
  where m.restaurant_id = p_restaurant_id
    and m.user_id = (select auth.uid())
    and m.is_active
    and r.deleted_at is null
    and r.status = 'active';
$$;

-- Creates a restaurant, its main branch and the caller's owner membership in one transaction.
create function public.create_restaurant(
  p_name text,
  p_slug text,
  p_phone text default null,
  p_city text default null,
  p_branch_name text default null
) returns public.restaurants
language plpgsql security definer set search_path = '' as $$
declare
  v_user uuid := (select auth.uid());
  v_restaurant public.restaurants;
begin
  if v_user is null then
    raise exception 'not_authenticated' using errcode = '42501';
  end if;
  if (select count(*) from public.restaurant_members
      where user_id = v_user and role_key = 'owner') >= 10 then
    raise exception 'restaurant_limit_reached' using errcode = 'P0001';
  end if;

  insert into public.restaurants (name, slug, phone, city, created_by)
  values (
    btrim(p_name),
    lower(btrim(p_slug)),
    nullif(btrim(p_phone), ''),
    nullif(btrim(p_city), ''),
    v_user
  )
  returning * into v_restaurant;

  insert into public.branches (restaurant_id, name, phone, city, is_main)
  values (
    v_restaurant.id,
    coalesce(nullif(btrim(p_branch_name), ''), 'Main branch'),
    v_restaurant.phone,
    v_restaurant.city,
    true
  );

  insert into public.restaurant_members (restaurant_id, user_id, role_key)
  values (v_restaurant.id, v_user, 'owner');

  return v_restaurant;
end;
$$;

-- ---------------------------------------------------------------------------
-- Row Level Security and privileges
-- ---------------------------------------------------------------------------

alter table public.profiles enable row level security;
alter table public.roles enable row level security;
alter table public.permissions enable row level security;
alter table public.role_permissions enable row level security;
alter table public.restaurants enable row level security;
alter table public.branches enable row level security;
alter table public.restaurant_members enable row level security;
alter table public.audit_logs enable row level security;

-- Start from nothing, then grant exactly what each role needs.
revoke all on public.profiles, public.roles, public.permissions, public.role_permissions,
  public.restaurants, public.branches, public.restaurant_members, public.audit_logs
  from anon, authenticated;
revoke all on all functions in schema private from public, anon, authenticated;
revoke execute on function public.my_permissions(uuid) from public, anon, authenticated;
revoke execute on function public.create_restaurant(text, text, text, text, text) from public, anon, authenticated;

grant execute on function
  private.is_member(uuid),
  private.has_permission(uuid, text),
  private.is_public_restaurant(uuid),
  private.role_rank(text),
  private.my_rank(uuid),
  private.can_see_profile(uuid)
  to anon, authenticated;
grant execute on function public.my_permissions(uuid) to authenticated;
grant execute on function public.create_restaurant(text, text, text, text, text) to authenticated;

-- profiles
grant select on public.profiles to authenticated;
grant update (full_name, phone, locale) on public.profiles to authenticated;
create policy profiles_select on public.profiles for select to authenticated
  using (private.can_see_profile(id));
create policy profiles_update_own on public.profiles for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

-- reference data
grant select on public.roles, public.permissions, public.role_permissions to authenticated;
create policy roles_read on public.roles for select to authenticated using (true);
create policy permissions_read on public.permissions for select to authenticated using (true);
create policy role_permissions_read on public.role_permissions for select to authenticated using (true);

-- restaurants
grant select on public.restaurants to anon, authenticated;
grant update (name, description, phone, email, city, address, currency, timezone)
  on public.restaurants to authenticated;
create policy restaurants_select_public on public.restaurants for select to anon, authenticated
  using (status = 'active' and deleted_at is null);
create policy restaurants_select_member on public.restaurants for select to authenticated
  using (private.is_member(id));
create policy restaurants_update on public.restaurants for update to authenticated
  using (private.has_permission(id, 'restaurant.manage'))
  with check (private.has_permission(id, 'restaurant.manage'));

-- branches
grant select on public.branches to anon, authenticated;
grant insert (id, restaurant_id, name, phone, city, address, is_active) on public.branches to authenticated;
grant update (name, phone, city, address, is_active) on public.branches to authenticated;
create policy branches_select_public on public.branches for select to anon, authenticated
  using (deleted_at is null and is_active and private.is_public_restaurant(restaurant_id));
create policy branches_select_member on public.branches for select to authenticated
  using (deleted_at is null and private.is_member(restaurant_id));
create policy branches_insert on public.branches for insert to authenticated
  with check (private.has_permission(restaurant_id, 'branch.manage'));
create policy branches_update on public.branches for update to authenticated
  using (deleted_at is null and private.has_permission(restaurant_id, 'branch.manage'))
  with check (private.has_permission(restaurant_id, 'branch.manage'));

-- restaurant_members
grant select on public.restaurant_members to authenticated;
grant insert (id, restaurant_id, user_id, role_key, branch_id, is_active) on public.restaurant_members to authenticated;
grant update (role_key, branch_id, is_active) on public.restaurant_members to authenticated;
grant delete on public.restaurant_members to authenticated;
create policy members_select on public.restaurant_members for select to authenticated
  using (user_id = (select auth.uid()) or private.has_permission(restaurant_id, 'members.read'));
create policy members_insert on public.restaurant_members for insert to authenticated
  with check (
    private.has_permission(restaurant_id, 'members.manage')
    and private.role_rank(role_key) < private.my_rank(restaurant_id)
  );
create policy members_update on public.restaurant_members for update to authenticated
  using (
    user_id <> (select auth.uid())
    and private.has_permission(restaurant_id, 'members.manage')
    and private.role_rank(role_key) < private.my_rank(restaurant_id)
  )
  with check (
    private.has_permission(restaurant_id, 'members.manage')
    and private.role_rank(role_key) < private.my_rank(restaurant_id)
  );
create policy members_delete on public.restaurant_members for delete to authenticated
  using (
    user_id <> (select auth.uid())
    and private.has_permission(restaurant_id, 'members.manage')
    and private.role_rank(role_key) < private.my_rank(restaurant_id)
  );

-- audit_logs: read-only for people allowed to see the activity log
grant select on public.audit_logs to authenticated;
create policy audit_logs_select on public.audit_logs for select to authenticated
  using (restaurant_id is not null and private.has_permission(restaurant_id, 'audit.read'));
