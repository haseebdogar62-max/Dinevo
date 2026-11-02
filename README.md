# CafeOS

Multi-tenant SaaS platform for restaurants, cafes, bakeries, fast-food shops, pizza shops and juice corners.
Android + Web. Pakistan-first: Urdu/English (RTL/LTR), PKR, manual payment methods only.

> **Status (2026-10-31): Phase 1 is in progress. Milestone 1A (backend, database, security) is done: 106 automated tests pass. Milestone 1B (design system and the five application shells) has not started.**
> Next step is Phase 1 (Foundation, Security and Design System). It starts only after written approval of the updated checklist (premium design requirements added 2026-10-31).
> Details: [docs/PROJECT_STATUS.md](docs/PROJECT_STATUS.md)

## Non-negotiable rules

1. **Tenant isolation.** Every restaurant is a tenant. Isolation is enforced in the API *and* in PostgreSQL (RLS). Tenant identity is never taken from an ordinary client field.
2. **Security by default.** Argon2id, mandatory MFA for Super Admin and Owners, RBAC, audit log, rate limiting, private file storage.
3. **No payment gateway, no payment API, no payment webhooks.** Only: Cash on Delivery, Cash at Counter, Manual Bank Transfer, Manual JazzCash, Manual Easypaisa. Staff verify payments manually. Subscription payments are also manual. A CI policy check will fail the build if a payment SDK or a webhook table appears.
4. **Real functionality only.** No mock data, dummy buttons or fake dashboards in a release.
5. **Honest testing.** A test is reported as passed only if it was executed. Evidence goes in `docs/test-reports/`.
6. **One phase at a time.** The next phase starts only after approval ("Continue Phase N").
7. **Premium visual standards in every phase.** Colourful, meaningful buttons, a reusable design system, smooth animations, responsive English/Urdu light/dark layouts, accessibility. A phase is not complete while its design quality gate fails. See [docs/DESIGN_SYSTEM.md](docs/DESIGN_SYSTEM.md).

## Applications

| App | Tech | Audience |
|---|---|---|
| customer-web | Next.js PWA | Customers; also serves `cafeos.com/r/<slug>` and custom domains |
| customer-mobile | Flutter (Android) | Customers (common app for all restaurants) |
| admin-web | Next.js | Restaurant staff: dashboard, POS, KDS, inventory, reports |
| admin-mobile | Flutter (Android) | Restaurant staff on phones/tablets |
| super-admin | Next.js | Platform owner |
| services/api | NestJS + Socket.IO | The single backend for all apps |

## Tech stack

Next.js, TypeScript, Tailwind CSS | Flutter, Dart, Material 3 | NestJS, REST + OpenAPI, Socket.IO |
PostgreSQL 16 + Prisma 7 (pinned) + RLS | Redis (rate limits, queues, Socket.IO adapter) |
S3-compatible private storage | Firebase Cloud Messaging | Docker, GitHub Actions.
Rationale and deviations from the original brief: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) (ADR section).

## Repository layout (target)

```
cafeos/
  apps/        customer-web  admin-web  super-admin  customer-mobile  admin-mobile
  services/    api
  packages/    shared-types  validation  api-client  design-tokens  design-system  business-rules  mobile_core (Dart)
  database/    prisma  migrations  seed
  infrastructure/   docker  caddy  ci  scripts
  tests/       e2e  security  load
  docs/
```

## Phases

| # | Phase | Status |
|---|---|---|
| 0 | Planning and documentation | Done |
| 1A | Foundation, database, security, backend | Done and tested |
| 1B | Design system, web shells, Flutter shells | Not started |
| 2 | Customer Ordering | Not started |
| 3 | Restaurant Admin | Not started |
| 4 | POS and Kitchen | Not started |
| 5 | Inventory and Operations | Not started |
| 6 | Notifications and Payment Records | Not started |
| 7 | Super Admin and SaaS | Not started |
| 8 | AI Features | Not started |
| 9 | Final Security, QA and Deployment | Not started |

## Documentation

| File | Purpose |
|---|---|
| [ARCHITECTURE](docs/ARCHITECTURE.md) | System design, modules, ADRs |
| [DESIGN_SYSTEM](docs/DESIGN_SYSTEM.md) | Colours, action buttons, components, motion, accessibility, visual quality gate |
| [DATABASE_SCHEMA](docs/DATABASE_SCHEMA.md) | Tenancy model, RLS, table inventory |
| [API_DOCUMENTATION](docs/API_DOCUMENTATION.md) | API conventions and planned endpoints |
| [SECURITY](docs/SECURITY.md) | Controls, risk register, incident response |
| [DEPLOYMENT_GUIDE](docs/DEPLOYMENT_GUIDE.md) | Hosting topology, CI/CD, hardening |
| [ENVIRONMENT_VARIABLES](docs/ENVIRONMENT_VARIABLES.md) | Every variable, where to get credentials |
| [TESTING_GUIDE](docs/TESTING_GUIDE.md) | Test strategy, matrix, evidence rules |
| [BACKUP_RECOVERY](docs/BACKUP_RECOVERY.md) | Backups, restore tests, runbook |
| [PROJECT_STATUS](docs/PROJECT_STATUS.md) | Current state per phase |
| [DEVELOPMENT_LOG](docs/DEVELOPMENT_LOG.md) | Dated record of work and decisions |

## Getting started (backend, Phase 1A)

Requirements: Node 22 LTS, pnpm 10, PostgreSQL 16 (superuser access for first setup), Redis 7.

```bash
pnpm install
cp services/api/.env.example services/api/.env        # then fill in values (placeholders only in git)

# 1. Create roles + database and apply migrations (superuser URL is used only here)
CAFEOS_SUPERUSER_URL=postgresql://postgres@127.0.0.1:5432/postgres pnpm --filter @cafeos/database db:setup

# 2. Build, seed the permission catalogue, create the first Super Admin (prints a one-time invitation link)
pnpm build
DATABASE_MIGRATION_URL=postgresql://cafeos_owner@127.0.0.1:5432/cafeos_dev pnpm --filter @cafeos/api cli:seed
pnpm --filter @cafeos/api cli:create-super-admin --email you@example.com --name "Your Name"

# 3. Run the API (Swagger UI at http://localhost:4000/api/docs in development)
pnpm --filter @cafeos/api start:dev

# Tests and checks
pnpm test && pnpm lint && pnpm typecheck && pnpm deps:cruise && pnpm policy:check
```

Without Docker or a local PostgreSQL, `infrastructure/scripts/dev-services.sh start` starts a throwaway PostgreSQL 16 + Redis (development only). See [docs/TESTING_GUIDE.md](docs/TESTING_GUIDE.md) and [docs/ENVIRONMENT_VARIABLES.md](docs/ENVIRONMENT_VARIABLES.md).
