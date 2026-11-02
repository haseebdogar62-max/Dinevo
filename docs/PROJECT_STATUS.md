# CafeOS Project Status

Last updated: **2026-10-31 (end of milestone 1B)**

## Summary

| Item | State |
|---|---|
| Current phase | **Phase 1 implementation complete (milestones 1A and 1B), waiting for the owner's review and approval. Phase 2 has NOT been started** |
| Automated tests executed | **273 passed, 0 failed** (API 104, tokens 68, design system 41, web-core 34, api-client 9, shared 17) + **31 browser tests passed** against the real API and production builds. See [test-reports/phase-1b.md](test-reports/phase-1b.md) |
| Design quality gate | Matrix of **276 captures** (23 screens x 3 sizes x light/dark x English/Urdu): 0 overflow, 0 console errors, 0 accessibility violations. Evidence: `docs/test-reports/visual/phase-1/` |
| Quality checks executed | Build, typecheck (20/20), ESLint (21/21), Prettier, module boundaries (305 modules), payment-gateway policy check (now also scans Dart), token drift check, Storybook build: all green |
| **Not verified** | **All Flutter code** (written, never compiled or run), GitHub Actions (new `e2e` and `flutter` jobs), Gitleaks, Prisma migrate drift check, real e-mail, real-phone feel |

## Phase tracker

| # | Phase | Status |
|---|---|---|
| 0 | Planning and documentation | Done |
| 1A | Foundation, database, security, backend | **Done and tested** |
| 1B | Design system, web shells (3), Flutter shells (2), visual QA | **Web: done and tested. Flutter: written, NOT compiled** |
| 2 to 9 | Customer ordering ... Final security and deployment | Not started. Phase 2 starts only after explicit approval |

## Phase 1 in one paragraph

Monorepo (pnpm + Turborepo, strict TypeScript) | `@cafeos/database` (forced RLS, three planes) | `@cafeos/api` (NestJS: Argon2id, MFA, rotating refresh tokens, sessions, RBAC, tenants, branches, staff, roles, platform admin, audit, rate limiting) | `@cafeos/design-tokens` (single source, generates CSS, Tailwind, JSON and Dart) | `@cafeos/design-system` (React components + Storybook) | `@cafeos/api-client` | `@cafeos/web-core` (BFF with HttpOnly cookies, i18n English/Urdu, shared screens) | three Next.js apps: Restaurant Admin (dashboard, branches, staff, roles, settings, activity, account), Super Admin (overview, restaurants, activity, account), Customer Website (landing, sign-in, register, reset, account) | `e2e` (Playwright: security, flows, audits, visual matrix) | Flutter: `mobile_core`, `admin_mobile`, `customer_mobile` (splash, welcome, sign-in, two-step code, home with real counts; **unverified**).

## Known issues and risks

1. **Flutter apps have never been compiled or tested** (no Flutter SDK in the sandbox). Expect some analyzer or compile errors on the first run. Route to verify is still open (decision 1): private GitHub repo with the CI `flutter` job, or the owner runs `flutter analyze` and `flutter test` in `packages/mobile_core`.
1a. The CSP still allows inline scripts, and refresh de-duplication in the web apps is per process (one instance per app until a shared store exists). Details: SECURITY.md 2.2.
1b. The Flutter gallery screen and original illustrations are not built; empty states use icons.
2. Prisma `migrate` and the CI drift check have not been run (engine download blocked in the sandbox). Migrations are applied by the project runner and verified by the tests.
3. Prisma 7.10.1 makes `pg` 8.x print a deprecation warning for concurrent queries on one transaction connection. Behaviour is correct; do not upgrade `pg` to 9 until Prisma fixes it.
4. Email is a log transport until Phase 6. Invitation and reset tokens are visible only in tests and through the CLI.
5. The domain `cafeos.com` has not been checked for availability.
6. No penetration test yet (planned for Phase 9).

## Decisions pending from the owner
1. Approve Phase 1 (or list changes). 2. Flutter verification route (default: private GitHub repo attached to the session). 3. Design: accept the contrast rule (deepened fills, dark labels on cyan/orange/yellow), Indigo and Grey as added colours, muted text `#586579`, and the fonts (Plus Jakarta Sans + Noto Nastaliq Urdu); gallery screenshots were sent earlier. 4. Review the customer landing page wording (it promises Pakistan-wide restaurants and menus with photos that do not exist yet). The other Phase 0 defaults still apply unless changed.
