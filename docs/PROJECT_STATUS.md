# CafeOS Project Status

Last updated: **2026-10-31 (end of milestone 1B)**

## Summary

| Item | State |
|---|---|
| Current phase | **Phase 1 implementation complete (milestones 1A and 1B), waiting for the owner's review and approval. Phase 2 has NOT been started** |
| Automated tests executed | **273 passed, 0 failed** (API 104, tokens 68, design system 41, web-core 34, api-client 9, shared 17) + **31 browser tests passed** against the real API and production builds. See [test-reports/phase-1b.md](test-reports/phase-1b.md) |
| Design quality gate | Matrix of **276 captures** (23 screens x 3 sizes x light/dark x English/Urdu): 0 overflow, 0 console errors, 0 accessibility violations. Evidence: `docs/test-reports/visual/phase-1/` |
| Quality checks executed | Build, typecheck (20/20), ESLint (21/21), Prettier, module boundaries (305 modules), payment-gateway policy check (now also scans Dart), token drift check, Storybook build: all green |
| **Verified by GitHub Actions (2026-11-03, all 7 jobs green)** | Lint/typecheck/policy, API + database tests (104) on PostgreSQL 16 + Redis, Prisma drift check, Gitleaks + `pnpm audit`, browser tests (31) and visual matrix (10, 0 accessibility violations), Flutter `mobile_core` (analyze: no issues, 51 tests) and both Android apps (analyze, tests, **debug APK builds**). Run: https://github.com/haseebdogar62-max/cafeos/actions/runs/41679322980 |
| **Real phone (2026-11-04)** | Owner installed the debug APK: the app opens, welcome and sign-in screens render, "cannot reach the server" is shown correctly (the APK has a placeholder API address, so sign-in itself was not possible). Two findings from this check: (1) email field showed dots after a failed sign-in (my bug, fixed, 2 tests); (2) Urdu switch was not reachable before sign-in, plus inconsistent button colours and no animated start (design B implemented, 15 new tests). Latest CI: all Flutter checks green, 66 tests, new debug APKs: https://github.com/haseebdogar62-max/cafeos/actions/runs/41781828257 |
| **Websites by hand (2026-11-04)** | Codespaces route prepared (`.devcontainer`, `infrastructure/scripts/codespace-demo.sh`, docs/CODESPACES_DEMO.md). Found and fixed a real redirect bug behind proxies (ADR-023). Script ran end to end in the sandbox; **not yet run in a real Codespace**. Owner clicking through the three websites is the next check |
| **Websites on Windows 11 (2026-11-10)** | Native route without Ubuntu/WSL/Docker: `infrastructure/scripts/demo.mjs` + docs/WINDOWS_DEMO.md (PostgreSQL 16 and Memurai installed on Windows). Run end to end on Linux (setup, stop, start, reset, error messages, hidden password prompt). **Not run on Windows yet**; the Windows-only parts (taskkill, command-line lookup through PowerShell, pnpm/npm through a shell) are untested |
| **Not verified** | Real-phone look and feel of the Android apps (never opened on a phone or emulator), real e-mail, release signing, penetration test |

## Phase tracker

| # | Phase | Status |
|---|---|---|
| 0 | Planning and documentation | Done |
| 1A | Foundation, database, security, backend | **Done and tested** |
| 1B | Design system, web shells (3), Flutter shells (2), visual QA | **Done and tested. Flutter compiles, passes analyze and tests, and builds debug APKs in CI (not yet seen on a phone)** |
| 2 to 9 | Customer ordering ... Final security and deployment | Not started. Phase 2 starts only after explicit approval |

## Phase 1 in one paragraph

Monorepo (pnpm + Turborepo, strict TypeScript) | `@cafeos/database` (forced RLS, three planes) | `@cafeos/api` (NestJS: Argon2id, MFA, rotating refresh tokens, sessions, RBAC, tenants, branches, staff, roles, platform admin, audit, rate limiting) | `@cafeos/design-tokens` (single source, generates CSS, Tailwind, JSON and Dart) | `@cafeos/design-system` (React components + Storybook) | `@cafeos/api-client` | `@cafeos/web-core` (BFF with HttpOnly cookies, i18n English/Urdu, shared screens) | three Next.js apps: Restaurant Admin (dashboard, branches, staff, roles, settings, activity, account), Super Admin (overview, restaurants, activity, account), Customer Website (landing, sign-in, register, reset, account) | `e2e` (Playwright: security, flows, audits, visual matrix) | Flutter: `mobile_core`, `admin_mobile`, `customer_mobile` (splash, welcome, sign-in, two-step code, home with real counts; **unverified**).

## Known issues and risks

1. **The Android apps have not been seen on a phone or emulator.** CI proves they compile, pass 51 widget/unit tests and build a debug APK; it cannot tell how they look or feel. Next step for you: install the debug APK (a CI artifact can be added) or run `flutter run` on an emulator.
1a. The CSP still allows inline scripts, and refresh de-duplication in the web apps is per process (one instance per app until a shared store exists). Details: SECURITY.md 2.2.
1b. The Flutter gallery screen and original illustrations are not built; empty states use icons.
2. Prisma `migrate deploy` itself is not used (the project runner applies the SQL migrations). The CI drift check, which asks Prisma whether `schema.prisma` and the migrations describe the same database, ran on 2026-11-03: its first run found naming and referential-action differences, which were fixed in `schema.prisma`; it now passes.
3. Prisma 7.10.1 makes `pg` 8.x print a deprecation warning for concurrent queries on one transaction connection. Behaviour is correct; do not upgrade `pg` to 9 until Prisma fixes it.
4. Email is a log transport until Phase 6. Invitation and reset tokens are visible only in tests and through the CLI.
5. The domain `cafeos.com` has not been checked for availability.
6. No penetration test yet (planned for Phase 9).

## Decisions pending from the owner
1. Approve Phase 1 (or list changes). 2. ~~Flutter verification route~~ Done: private GitHub repo `haseebdogar62-max/cafeos` is attached and CI ran. 3. Design: accept the contrast rule (deepened fills, dark labels on cyan/orange/yellow), Indigo and Grey as added colours, muted text `#586579`, and the fonts (Plus Jakarta Sans + Noto Nastaliq Urdu); gallery screenshots were sent earlier. 4. Review the customer landing page wording (it promises Pakistan-wide restaurants and menus with photos that do not exist yet). The other Phase 0 defaults still apply unless changed.
