# CafeOS Database Schema and Tenant Isolation

Status: **Phase 1A implemented and tested** (19 tables, migration `20261101000000_foundation`). Later-phase tables are still design only (section 8).
Last updated: 2026-10-31.

The SQL in `database/prisma/migrations/` is the source of truth for CHECK constraints, partial unique indexes, RLS policies, grants and triggers. `database/prisma/schema.prisma` describes the same tables for Prisma Client.

## 1. Conventions

- PostgreSQL 16. UUID primary keys (`gen_random_uuid()`), timestamps are `timestamptz`.
- **Every CafeOS database role runs with `timezone = UTC`** (see 2.6). The API refuses to start otherwise.
- Money (later phases): `numeric(12,2)`. Never float. The API sends money as strings.
- **Soft delete strategy:** `deleted_at` on `users`, `tenants`, `branches`, `memberships` (history matters; a removed member can be re-added because the unique index is partial on `deleted_at is null`). Link tables (`membership_roles`, `membership_branches`, `role_permissions`) are really deleted and re-created. Audit rows are never deleted.
- Every tenant-owned table has `tenant_id uuid not null` and `unique (tenant_id, id)`.
- Tenant-scoped uniqueness always includes `tenant_id` (for example `(tenant_id, code)` on branches and roles).
- Status values are `text` with `CHECK` constraints (simple migrations, clear errors).

## 2. Tenant isolation strategy

Shared database, shared schema, `tenant_id` column, **forced RLS**.

### 2.1 Three planes, three database roles

| Plane | Role | Used by | Can |
|---|---|---|---|
| Tenant | `cafeos_app` | Restaurant requests, always inside a tenant context | DML on tenant tables under RLS. Reads only non-secret columns of `users` (no password hash, no lockout data). No access at all to `sessions`, `refresh_tokens`, `mfa_factors`, `backup_codes`, `password_resets`, `platform_staff` |
| Identity | `cafeos_auth` | Login, sessions, tokens, MFA, password reset | Full access to identity tables. **Read-only** on tenancy tables needed to build a session (`tenants`, `memberships`, roles, permissions, branch links). **No access** to `branches`, `branch_settings`, `tenant_settings`, `customer_profiles` |
| Platform | `cafeos_platform` | Super Admin only, separate pool | Explicit policies on tenancy tables. Every use goes through `PlatformDb.run`, which writes the audit record in the same transaction |
| Owner | `cafeos_owner` | Migrations and seed only (never in the running API) | Owns all objects. Also subject to forced RLS |

None of them is a superuser, can bypass RLS, create roles or create databases (tested).

### 2.2 Pattern (as implemented)

```sql
create function app.current_tenant_id() returns uuid language sql stable parallel safe
as $$ select nullif(current_setting('app.tenant_id', true), '')::uuid $$;

alter table branches enable row level security;
alter table branches force  row level security;
create policy tenant_isolation on branches for all to cafeos_app
  using      (tenant_id = app.current_tenant_id())
  with check (tenant_id = app.current_tenant_id());
```

Per request the API runs inside a transaction: `select set_config('app.tenant_id', $1, true), set_config('app.user_id', $2, true)`. The `true` makes it transaction-local, so it disappears at COMMIT/ROLLBACK and cannot leak to the next request on a pooled connection. With no context the policies match nothing (fails closed). A malformed value raises an error.

### 2.3 Tenant-aware foreign keys
`foreign key (tenant_id, role_id) references roles (tenant_id, id)` on `membership_roles`, `role_permissions`, `membership_branches`, `branch_settings`. A child row can never point at another tenant's parent, **even for a superuser** (tested).

### 2.4 User-scoped data
Customers have one global identity (`users`). `customer_profiles` is tenant-scoped, with an extra policy so a customer can read their own profiles across restaurants (`user_id = app.current_user_id()`). The tenant plane can read `users` rows only for members of its own tenant (policy `member_directory`).

### 2.5 Audit log is append-only
`audit_logs`: no role has UPDATE, DELETE or TRUNCATE. Triggers raise an exception on UPDATE/DELETE/TRUNCATE as a second layer (the owner is blocked by forced RLS and the trigger, a superuser by the trigger). Tested at SQL level as each role. Hash-chain tamper evidence and monthly partitioning are Phase 9 options.

### 2.6 UTC session time zone (found by the tests)
Prisma 7 with the pg driver adapter reads and writes `timestamptz` relative to the session time zone. In a non-UTC zone, database-generated times (`now()`) and application-written times disagree by the zone offset, which silently breaks every expiry check. Fix: `database/bootstrap/01_roles.sql` sets `timezone = UTC` on every CafeOS role, and each plane checks `current_setting('TimeZone')` at startup and refuses to start otherwise.

### 2.7 Limitation (important)
**RLS is an additional safety layer, not a replacement for authorization and SQL injection prevention.** An attacker who could run arbitrary SQL through the tenant connection could call `set_config` and switch tenant. The primary controls are parameterised queries only (raw unsafe SQL is banned by lint), strict input validation, server-side authorization on every route, least-privilege roles and column grants. RLS protects against developer mistakes such as a missing `where tenant_id = ...`.

## 3. Implemented tables (Phase 1A)

| Domain | Tables | Scope |
|---|---|---|
| Identity | `users`, `platform_staff` | Global |
| Sessions and account security | `sessions`, `refresh_tokens`, `mfa_factors`, `backup_codes`, `password_resets` | Identity plane only |
| Tenancy | `tenants`, `tenant_settings`, `branches`, `branch_settings`, `customer_profiles` | Tenant (RLS) |
| RBAC | `permissions` (global catalogue, seeded), `roles`, `role_permissions`, `memberships`, `membership_roles`, `membership_branches` | Tenant (RLS), `permissions` global |
| Audit | `audit_logs` | Tenant, nullable `tenant_id` for platform events |

Highlights: partial unique indexes (`users.email`, `tenants.slug`, `branches(tenant_id, code)`, one default branch per tenant, one active membership per user and tenant, one active TOTP factor per user), CHECK constraints on every status and format, indexes on foreign keys and on `audit_logs (tenant_id, created_at desc)`. Refresh tokens, reset tokens and backup codes are stored only as hashes. TOTP secrets are stored AES-256-GCM encrypted.

## 4. Critical rules for later phases

### 4.1 Order snapshots
`order_items` store the name, unit price, tax rate, variant and add-on selections as they were at order time. Totals are computed on the server from database prices only.

### 4.2 Duplicate orders
`idempotency_keys (tenant_id, key, request_hash, response)` with a unique constraint. Order numbers from `order_counters` using a row lock.

### 4.3 Manual payments
`payments.status`: `UNPAID`, `PENDING_VERIFICATION`, `VERIFIED`, `REJECTED`, `COLLECTED`, `REFUNDED`. Only the verification endpoint (`payments:verify`) can set `VERIFIED` or `REJECTED`; CHECK constraints require verifier and time. A partial unique index blocks reuse of a transaction reference. Uploading a proof never changes status. No card numbers, PINs, CVVs, OTPs or banking passwords are stored. There are no gateway or webhook tables (CI policy check).

### 4.4 Stock (ledger, idempotent)
`stock_movements` is append-only with a unique index on `(tenant_id, source_type, source_id, item_id, reason)`, so retries cannot deduct twice. Reversal rules are in this file's history (proposed, confirmed in Phase 5).

### 4.5 Plan limits
Counts are checked in the same transaction as the write, under an advisory lock per `(tenant, limit)`.

## 5. Indexing
Every tenant table: composite indexes starting with `tenant_id`. Foreign keys are indexed. Partial indexes for hot queues.

## 6. Migrations
Migration files use Prisma's folder format. `database/src/admin.ts` applies them (the Prisma schema engine cannot be downloaded in the restricted Claude sandbox) and records them in `_prisma_migrations` with the same SHA-256 checksum, so `prisma migrate deploy` accepts them. Roles and the database are created by `database/bootstrap/01_roles.sql` plus `pnpm --filter @cafeos/database db:setup`. A CI job (`migration-drift`) compares `schema.prisma` with the migrations; **it has not been run yet** (needs the Prisma engine).

## 7. Known issue
Prisma 7.10.1's adapter issues concurrent queries on one transaction connection for some relation loads, which makes `pg` 8.x print a deprecation warning ("will be removed in pg@9.0"). Behaviour is correct today. `pg` is pinned to 8.23.1 and must not be upgraded to 9 until Prisma fixes this.

## 8. Later-phase table inventory (design only)

| Domain | Tables | Phase |
|---|---|---|
| Restaurant | `tenant_domains`, `opening_hours`, `media_assets` | 2 to 3 |
| Catalog | `categories`, `products`, `product_variants`, `addon_groups`, `addons`, `product_addon_groups`, `combos`, `combo_items`, `deals`, `availability_schedules` | 2 to 3 |
| Customers | `addresses`, `favorites` | 2 |
| Orders | `orders`, `order_items`, `order_item_modifiers`, `order_status_history`, `order_counters`, `idempotency_keys` | 2 |
| Payments (manual) | `payment_methods`, `payments`, `payment_proofs`, `payment_verifications`, `refunds`, `cash_drawer_sessions`, `cash_movements`, `daily_closings` | 2, 4, 6 |
| Dining | `restaurant_tables`, `table_qr_tokens`, `reservations`, `waiter_calls` | 4 |
| Kitchen | `kitchen_stations`, `product_station_map`, `kitchen_orders`, `kitchen_order_items` | 4 |
| Inventory | `inventory_items`, `units`, `recipes`, `recipe_items`, `stock_balances`, `stock_movements`, `suppliers`, `purchase_orders`, `purchase_order_items`, `purchase_invoices`, `stock_adjustments`, `wastage_records`, `stock_transfers`, `stock_transfer_items` | 5 |
| Operations | `expense_categories`, `expenses`, `employees`, `attendance`, `leave_records`, `salary_records`, `salary_advances` | 5 |
| Delivery | `delivery_zones`, `delivery_assignments`, `delivery_events` | 5 |
| Engagement | `coupons`, `coupon_redemptions`, `loyalty_accounts`, `loyalty_transactions`, `referrals`, `reviews`, `notifications`, `notification_tokens`, `support_tickets`, `ticket_messages` | 2, 6 |
| SaaS | `subscription_plans`, `subscriptions`, `subscription_invoices`, `subscription_payments` (manual), `usage_records`, `announcements` | 7 |
| AI | `ai_usage`, `ai_generations` | 8 |

Explicitly absent: payment gateway tables, webhook tables, card or wallet credential storage.
