-- Dinevo menu: categories, products, variants and add-ons.
-- Money is numeric(12,2). Every row carries restaurant_id, and composite foreign keys make
-- it impossible to attach a product to another restaurant's category (or a variant to
-- another restaurant's product).

create table public.categories (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants (id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 80),
  name_ur text check (char_length(name_ur) <= 80),
  description text check (char_length(description) <= 500),
  sort_order integer not null default 0 check (sort_order between -100000 and 100000),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  unique (restaurant_id, id)
);

create unique index categories_name_key on public.categories (restaurant_id, lower(btrim(name)))
  where deleted_at is null;
create index categories_restaurant_idx on public.categories (restaurant_id, sort_order)
  where deleted_at is null;

create table public.products (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants (id) on delete cascade,
  category_id uuid not null,
  name text not null check (char_length(btrim(name)) between 1 and 120),
  name_ur text check (char_length(name_ur) <= 120),
  description text check (char_length(description) <= 1000),
  price numeric(12, 2) not null check (price >= 0),
  preparation_minutes smallint not null default 15 check (preparation_minutes between 0 and 600),
  sku text check (sku ~ '^[A-Za-z0-9._-]{1,40}$'),
  barcode text check (barcode ~ '^[0-9A-Za-z-]{4,48}$'),
  is_available boolean not null default true,
  is_featured boolean not null default false,
  sort_order integer not null default 0 check (sort_order between -100000 and 100000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  unique (restaurant_id, id),
  foreign key (restaurant_id, category_id) references public.categories (restaurant_id, id)
);

create unique index products_name_key on public.products (restaurant_id, category_id, lower(btrim(name)))
  where deleted_at is null;
create unique index products_sku_key on public.products (restaurant_id, sku)
  where sku is not null and deleted_at is null;
create unique index products_barcode_key on public.products (restaurant_id, barcode)
  where barcode is not null and deleted_at is null;
create index products_restaurant_category_idx on public.products (restaurant_id, category_id, sort_order)
  where deleted_at is null;

create table public.product_variants (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null,
  product_id uuid not null,
  name text not null check (char_length(btrim(name)) between 1 and 60),
  name_ur text check (char_length(name_ur) <= 60),
  price numeric(12, 2) not null check (price >= 0),
  is_default boolean not null default false,
  is_available boolean not null default true,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (restaurant_id, product_id) references public.products (restaurant_id, id) on delete cascade
);

create unique index product_variants_name_key on public.product_variants (product_id, lower(btrim(name)));
create unique index product_variants_one_default_key on public.product_variants (product_id)
  where is_default;

create table public.product_addons (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null,
  product_id uuid not null,
  name text not null check (char_length(btrim(name)) between 1 and 60),
  name_ur text check (char_length(name_ur) <= 60),
  price numeric(12, 2) not null default 0 check (price >= 0),
  max_quantity smallint not null default 1 check (max_quantity between 1 and 20),
  is_available boolean not null default true,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (restaurant_id, product_id) references public.products (restaurant_id, id) on delete cascade
);

create unique index product_addons_name_key on public.product_addons (product_id, lower(btrim(name)));

-- Triggers: updated_at, immutable tenant, audit
create trigger categories_set_updated_at before update on public.categories
  for each row execute function private.set_updated_at();
create trigger products_set_updated_at before update on public.products
  for each row execute function private.set_updated_at();
create trigger product_variants_set_updated_at before update on public.product_variants
  for each row execute function private.set_updated_at();
create trigger product_addons_set_updated_at before update on public.product_addons
  for each row execute function private.set_updated_at();

create trigger categories_prevent_tenant_change before update on public.categories
  for each row execute function private.prevent_tenant_change();
create trigger products_prevent_tenant_change before update on public.products
  for each row execute function private.prevent_tenant_change();
create trigger product_variants_prevent_tenant_change before update on public.product_variants
  for each row execute function private.prevent_tenant_change();
create trigger product_addons_prevent_tenant_change before update on public.product_addons
  for each row execute function private.prevent_tenant_change();

create trigger categories_audit after insert or update or delete on public.categories
  for each row execute function private.audit_row();
create trigger products_audit after insert or update or delete on public.products
  for each row execute function private.audit_row();
create trigger product_variants_audit after insert or update or delete on public.product_variants
  for each row execute function private.audit_row();
create trigger product_addons_audit after insert or update or delete on public.product_addons
  for each row execute function private.audit_row();

-- A category that still has products cannot be removed.
create function private.protect_category_with_products() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if old.deleted_at is null and new.deleted_at is not null and exists (
    select 1 from public.products p where p.category_id = old.id and p.deleted_at is null
  ) then
    raise exception 'category_has_products' using errcode = 'P0001';
  end if;
  return new;
end;
$$;

create trigger categories_protect_products before update on public.categories
  for each row execute function private.protect_category_with_products();

-- Visible to customers: restaurant active, product not deleted, its category active.
create function private.is_public_product(p_product_id uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1
    from public.products p
    join public.categories c on c.id = p.category_id
    join public.restaurants r on r.id = p.restaurant_id
    where p.id = p_product_id
      and p.deleted_at is null
      and c.deleted_at is null and c.is_active
      and r.deleted_at is null and r.status = 'active'
  );
$$;

-- ---------------------------------------------------------------------------
-- save_product: product + variants + add-ons in one transaction.
-- SECURITY INVOKER: every statement is still checked by Row Level Security.
-- ---------------------------------------------------------------------------

create function public.save_product(
  p_product jsonb,
  p_variants jsonb default '[]'::jsonb,
  p_addons jsonb default '[]'::jsonb
) returns uuid
language plpgsql security invoker set search_path = '' as $$
declare
  v_id uuid := coalesce(nullif(p_product ->> 'id', '')::uuid, gen_random_uuid());
  v_restaurant uuid := (p_product ->> 'restaurant_id')::uuid;
begin
  if v_restaurant is null or not private.has_permission(v_restaurant, 'menu.manage') then
    raise exception 'permission_denied' using errcode = '42501';
  end if;
  if jsonb_typeof(p_variants) <> 'array' or jsonb_typeof(p_addons) <> 'array' then
    raise exception 'invalid_payload' using errcode = '22023';
  end if;
  if (select count(*) from jsonb_array_elements(p_variants) v
      where coalesce((v ->> 'is_default')::boolean, false)) > 1 then
    raise exception 'one_default_variant' using errcode = 'P0001';
  end if;

  if exists (select 1 from public.products where id = v_id) then
    update public.products set
      category_id = (p_product ->> 'category_id')::uuid,
      name = btrim(p_product ->> 'name'),
      name_ur = nullif(btrim(p_product ->> 'name_ur'), ''),
      description = nullif(btrim(p_product ->> 'description'), ''),
      price = (p_product ->> 'price')::numeric,
      preparation_minutes = coalesce((p_product ->> 'preparation_minutes')::smallint, 15),
      sku = nullif(btrim(p_product ->> 'sku'), ''),
      barcode = nullif(btrim(p_product ->> 'barcode'), ''),
      is_available = coalesce((p_product ->> 'is_available')::boolean, true),
      is_featured = coalesce((p_product ->> 'is_featured')::boolean, false),
      sort_order = coalesce((p_product ->> 'sort_order')::integer, 0)
    where id = v_id and restaurant_id = v_restaurant and deleted_at is null;
    if not found then
      raise exception 'product_not_found' using errcode = 'P0002';
    end if;
  else
    insert into public.products (
      id, restaurant_id, category_id, name, name_ur, description, price,
      preparation_minutes, sku, barcode, is_available, is_featured, sort_order
    ) values (
      v_id,
      v_restaurant,
      (p_product ->> 'category_id')::uuid,
      btrim(p_product ->> 'name'),
      nullif(btrim(p_product ->> 'name_ur'), ''),
      nullif(btrim(p_product ->> 'description'), ''),
      (p_product ->> 'price')::numeric,
      coalesce((p_product ->> 'preparation_minutes')::smallint, 15),
      nullif(btrim(p_product ->> 'sku'), ''),
      nullif(btrim(p_product ->> 'barcode'), ''),
      coalesce((p_product ->> 'is_available')::boolean, true),
      coalesce((p_product ->> 'is_featured')::boolean, false),
      coalesce((p_product ->> 'sort_order')::integer, 0)
    );
  end if;

  -- Variants: remove the ones no longer listed, then insert or update the rest.
  delete from public.product_variants
  where product_id = v_id
    and id not in (
      select (v ->> 'id')::uuid from jsonb_array_elements(p_variants) v
      where nullif(v ->> 'id', '') is not null
    );
  -- Clear defaults first so the "one default" rule holds while rows are rewritten.
  update public.product_variants set is_default = false where product_id = v_id and is_default;

  insert into public.product_variants (id, restaurant_id, product_id, name, name_ur, price, is_default, is_available, sort_order)
  select
    coalesce(nullif(v ->> 'id', '')::uuid, gen_random_uuid()),
    v_restaurant,
    v_id,
    btrim(v ->> 'name'),
    nullif(btrim(v ->> 'name_ur'), ''),
    (v ->> 'price')::numeric,
    coalesce((v ->> 'is_default')::boolean, false),
    coalesce((v ->> 'is_available')::boolean, true),
    (ord - 1)::integer
  from jsonb_array_elements(p_variants) with ordinality as x (v, ord)
  on conflict (id) do update set
    name = excluded.name,
    name_ur = excluded.name_ur,
    price = excluded.price,
    is_default = excluded.is_default,
    is_available = excluded.is_available,
    sort_order = excluded.sort_order
  where public.product_variants.product_id = excluded.product_id;

  -- A product with variants always has exactly one default variant.
  if exists (select 1 from public.product_variants where product_id = v_id)
     and not exists (select 1 from public.product_variants where product_id = v_id and is_default) then
    update public.product_variants set is_default = true
    where id = (
      select id from public.product_variants where product_id = v_id order by sort_order, created_at limit 1
    );
  end if;

  -- Add-ons
  delete from public.product_addons
  where product_id = v_id
    and id not in (
      select (a ->> 'id')::uuid from jsonb_array_elements(p_addons) a
      where nullif(a ->> 'id', '') is not null
    );

  insert into public.product_addons (id, restaurant_id, product_id, name, name_ur, price, max_quantity, is_available, sort_order)
  select
    coalesce(nullif(a ->> 'id', '')::uuid, gen_random_uuid()),
    v_restaurant,
    v_id,
    btrim(a ->> 'name'),
    nullif(btrim(a ->> 'name_ur'), ''),
    coalesce((a ->> 'price')::numeric, 0),
    coalesce((a ->> 'max_quantity')::smallint, 1),
    coalesce((a ->> 'is_available')::boolean, true),
    (ord - 1)::integer
  from jsonb_array_elements(p_addons) with ordinality as x (a, ord)
  on conflict (id) do update set
    name = excluded.name,
    name_ur = excluded.name_ur,
    price = excluded.price,
    max_quantity = excluded.max_quantity,
    is_available = excluded.is_available,
    sort_order = excluded.sort_order
  where public.product_addons.product_id = excluded.product_id;

  return v_id;
end;
$$;

-- Soft delete. Done through functions because a removed row is (correctly) no longer
-- visible, which Row Level Security would otherwise reject as part of a plain UPDATE.
-- The error is the same for "not found" and "not allowed" so other tenants learn nothing.
create function public.delete_category(p_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_restaurant uuid;
begin
  select restaurant_id into v_restaurant from public.categories where id = p_id and deleted_at is null;
  if v_restaurant is null or not private.has_permission(v_restaurant, 'menu.manage') then
    raise exception 'not_found_or_denied' using errcode = '42501';
  end if;
  update public.categories set deleted_at = now() where id = p_id;
end;
$$;

create function public.delete_product(p_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_restaurant uuid;
begin
  select restaurant_id into v_restaurant from public.products where id = p_id and deleted_at is null;
  if v_restaurant is null or not private.has_permission(v_restaurant, 'menu.manage') then
    raise exception 'not_found_or_denied' using errcode = '42501';
  end if;
  update public.products set deleted_at = now() where id = p_id;
end;
$$;

-- ---------------------------------------------------------------------------
-- Row Level Security and privileges
-- ---------------------------------------------------------------------------

alter table public.categories enable row level security;
alter table public.products enable row level security;
alter table public.product_variants enable row level security;
alter table public.product_addons enable row level security;

revoke all on public.categories, public.products, public.product_variants, public.product_addons
  from anon, authenticated;
revoke all on function private.is_public_product(uuid) from public, anon, authenticated;
revoke all on function private.protect_category_with_products() from public, anon, authenticated;
revoke execute on function public.save_product(jsonb, jsonb, jsonb) from public, anon, authenticated;
revoke execute on function public.delete_category(uuid), public.delete_product(uuid) from public, anon, authenticated;

grant execute on function private.is_public_product(uuid) to anon, authenticated;
grant execute on function public.save_product(jsonb, jsonb, jsonb) to authenticated;
grant execute on function public.delete_category(uuid), public.delete_product(uuid) to authenticated;

-- categories
grant select on public.categories to anon, authenticated;
grant insert (id, restaurant_id, name, name_ur, description, sort_order, is_active)
  on public.categories to authenticated;
grant update (name, name_ur, description, sort_order, is_active)
  on public.categories to authenticated;
create policy categories_select_public on public.categories for select to anon, authenticated
  using (deleted_at is null and is_active and private.is_public_restaurant(restaurant_id));
create policy categories_select_member on public.categories for select to authenticated
  using (deleted_at is null and private.has_permission(restaurant_id, 'menu.read'));
create policy categories_insert on public.categories for insert to authenticated
  with check (private.has_permission(restaurant_id, 'menu.manage'));
create policy categories_update on public.categories for update to authenticated
  using (deleted_at is null and private.has_permission(restaurant_id, 'menu.manage'))
  with check (private.has_permission(restaurant_id, 'menu.manage'));

-- products
grant select on public.products to anon, authenticated;
grant insert (id, restaurant_id, category_id, name, name_ur, description, price,
  preparation_minutes, sku, barcode, is_available, is_featured, sort_order)
  on public.products to authenticated;
grant update (category_id, name, name_ur, description, price, preparation_minutes, sku,
  barcode, is_available, is_featured, sort_order)
  on public.products to authenticated;
create policy products_select_public on public.products for select to anon, authenticated
  using (private.is_public_product(id));
create policy products_select_member on public.products for select to authenticated
  using (deleted_at is null and private.has_permission(restaurant_id, 'menu.read'));
create policy products_insert on public.products for insert to authenticated
  with check (private.has_permission(restaurant_id, 'menu.manage'));
create policy products_update on public.products for update to authenticated
  using (deleted_at is null and private.has_permission(restaurant_id, 'menu.manage'))
  with check (private.has_permission(restaurant_id, 'menu.manage'));

-- variants
grant select on public.product_variants to anon, authenticated;
grant insert (id, restaurant_id, product_id, name, name_ur, price, is_default, is_available, sort_order)
  on public.product_variants to authenticated;
grant update (name, name_ur, price, is_default, is_available, sort_order)
  on public.product_variants to authenticated;
grant delete on public.product_variants to authenticated;
create policy product_variants_select_public on public.product_variants for select to anon, authenticated
  using (private.is_public_product(product_id));
create policy product_variants_select_member on public.product_variants for select to authenticated
  using (private.has_permission(restaurant_id, 'menu.read'));
create policy product_variants_insert on public.product_variants for insert to authenticated
  with check (private.has_permission(restaurant_id, 'menu.manage'));
create policy product_variants_update on public.product_variants for update to authenticated
  using (private.has_permission(restaurant_id, 'menu.manage'))
  with check (private.has_permission(restaurant_id, 'menu.manage'));
create policy product_variants_delete on public.product_variants for delete to authenticated
  using (private.has_permission(restaurant_id, 'menu.manage'));

-- add-ons
grant select on public.product_addons to anon, authenticated;
grant insert (id, restaurant_id, product_id, name, name_ur, price, max_quantity, is_available, sort_order)
  on public.product_addons to authenticated;
grant update (name, name_ur, price, max_quantity, is_available, sort_order)
  on public.product_addons to authenticated;
grant delete on public.product_addons to authenticated;
create policy product_addons_select_public on public.product_addons for select to anon, authenticated
  using (private.is_public_product(product_id));
create policy product_addons_select_member on public.product_addons for select to authenticated
  using (private.has_permission(restaurant_id, 'menu.read'));
create policy product_addons_insert on public.product_addons for insert to authenticated
  with check (private.has_permission(restaurant_id, 'menu.manage'));
create policy product_addons_update on public.product_addons for update to authenticated
  using (private.has_permission(restaurant_id, 'menu.manage'))
  with check (private.has_permission(restaurant_id, 'menu.manage'));
create policy product_addons_delete on public.product_addons for delete to authenticated
  using (private.has_permission(restaurant_id, 'menu.manage'));
