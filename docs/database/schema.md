# Database (Phase 2)

PostgreSQL via Supabase. Source of truth: `backend/supabase/migrations/`.
TypeScript types are generated from the migrations: `pnpm db:types`.

## Tables

| Table                | Purpose                                                       |
| -------------------- | ------------------------------------------------------------- |
| `profiles`           | One per account (name, phone, language). Made automatically.  |
| `roles`              | owner, manager, cashier, waiter, kitchen, rider (with rank)   |
| `permissions`        | e.g. `menu.manage`, `members.manage`, `audit.read`            |
| `role_permissions`   | Which role has which permission                               |
| `restaurants`        | The tenant. Unique web address (`slug`). Active / suspended   |
| `branches`           | Locations of a restaurant; exactly one main branch            |
| `restaurant_members` | Who works where, with which role (and optional branch)        |
| `categories`         | Menu groups, English + Urdu name, display order, visible flag |
| `products`           | Items: price `numeric(12,2)`, prep time, SKU, barcode         |
| `product_variants`   | Sizes with their own price; one default                       |
| `product_addons`     | Extras with price and max quantity                            |
| `audit_logs`         | Every insert/update/delete on the tables above, with the user |

## Rules enforced by the database (not only the app)

- Every row has `restaurant_id`; composite foreign keys stop cross-restaurant links.
- `restaurant_id` can never be changed after insert.
- Row Level Security on every table. Clients get column-level privileges only.
- Suspended restaurants: members keep read access to the restaurant row, but lose all permissions.
- Nobody can manage a member of equal or higher rank; the last owner cannot be removed.
- A category with products cannot be deleted. Deletes of categories/products are soft deletes.
- Money uses `numeric(12,2)`, never floating point.

## Functions the apps call

| Function                                     | What it does                                                         |
| -------------------------------------------- | -------------------------------------------------------------------- |
| `create_restaurant(...)`                     | Restaurant + main branch + owner membership, atomically              |
| `my_permissions(restaurant)`                 | The caller's permissions (for showing/hiding buttons)                |
| `save_product(product, variants, addons)`    | Product with sizes and add-ons in one transaction; RLS still applies |
| `delete_category(id)` / `delete_product(id)` | Soft delete with permission check                                    |

## Tests

`pnpm test:db` runs 26 tests on an in-process Postgres (no install needed).
`DINEVO_TEST_DATABASE_URL=postgresql://... pnpm test:db` runs them on a real database that already
has the migrations (for example local Supabase after `supabase db reset`).
