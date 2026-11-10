# CafeOS Testing Guide

Status: **Phase 1A and 1B tests exist and pass (273 unit/integration + 31 browser tests + a 276-capture visual matrix).** Real output summaries: [test-reports/phase-1a.md](test-reports/phase-1a.md), [test-reports/phase-1b.md](test-reports/phase-1b.md). Flutter tests (51) pass in GitHub Actions. Last updated: 2026-10-31.

## 0. How to run (Phase 1A)

```bash
pnpm install
source infrastructure/scripts/sandbox-env.sh          # Claude sandbox only
infrastructure/scripts/dev-services.sh start           # local PostgreSQL 16 + Redis (or use your own)
export CAFEOS_SUPERUSER_URL=postgresql://postgres@127.0.0.1:5433/postgres   # test setup only
pnpm test          # builds, then runs every package's tests, API tests create a fresh database cafeos_test
pnpm lint && pnpm typecheck && pnpm deps:cruise && pnpm policy:check && pnpm format:check
```

Phase 1A result (2026-10-31, executed): API 89 tests (database isolation 17, authentication and MFA 28, tenancy/RBAC 17, security 25 including configuration guards and the payment-gateway policy check, smoke 2) + packages 17 = **106 passed, 0 failed**, run twice with identical results. A real bug was found by these tests (Prisma + non-UTC session time zone) and fixed (DATABASE_SCHEMA.md 2.6).

## 0b. How to run (Phase 1B additions)

```bash
# Unit and component tests
pnpm --filter @cafeos/design-tokens test        # tokens, contrast of every fill/label pair, generated-file sync
pnpm --filter @cafeos/design-system test        # components, keyboard, axe on every component, reduced motion
pnpm --filter @cafeos/api-client test           # client: URLs, bearer token, error mapping, response-shape checks
pnpm --filter @cafeos/web-core test             # BFF pieces: cookie attributes, allow-list, same-origin, open-redirect guard, token scrubbing, headers, refresh de-duplication
pnpm --filter @cafeos/design-system build-storybook   # Storybook (every component, every state)

# Browser tests against the REAL API, a REAL database and production builds
source infrastructure/scripts/sandbox-env.sh                 # Claude sandbox only
bash infrastructure/scripts/e2e-up.sh --build                # database + Redis + API on :4000, web apps on :3000/:3001/:3002
pnpm --filter @cafeos/e2e e2e:desktop                        # seed, security, flows, button audit, motion audit (about 3 minutes)
pnpm --filter @cafeos/e2e e2e:visual                         # screens x 3 sizes x light/dark x English/Urdu (about 13 minutes)
# note: the browser suite is NOT part of `pnpm test` (it needs the stack above running)
bash infrastructure/scripts/e2e-up.sh down                   # stop everything

# Flutter (needs the Flutter SDK; CI does this in the `flutter` job)
cd packages/mobile_core && flutter pub get && flutter analyze && flutter test
```

**How the browser tests stay honest.** Accounts are created the way a person would get them: the operator CLIs (`create-super-admin`, `create-tenant`) and real API flows (invite, accept, register, reset). Two things are done directly in the database because mail delivery does not exist until Phase 6: placing the reset/invite token that an e-mail would carry, and clearing the one-time-code replay marker so a test can use a fresh code within the same 30-second window. Everything the browser does goes through the real apps and the real API.

**Where results go.** The visual run writes `docs/test-reports/visual/phase-1/` (screenshots, `results.json`, `REPORT.md` with overflow / console error / accessibility counts). That folder is the evidence for the design quality gate (DESIGN_SYSTEM.md section 11).

**Known gaps in 1B testing.**
- Flutter tests are written but have never been executed (no SDK here).
- No pixel-by-pixel baseline comparison between runs; the matrix reports defects but does not diff images.
- No forced step-up (re-enter password) browser test; no load or performance test; no test on a real phone; no screen-reader run by a person (axe finds only a part of accessibility problems).
- GitHub Actions: the first run with all jobs green was on 2026-11-03 (see [test-reports/phase-1b.md](test-reports/phase-1b.md) section 6). Flutter is checked by CI only; no run on a phone.

## 0c. On your own computer (Ubuntu, or Windows with WSL2 + Ubuntu 24.04)

The helper scripts are bash scripts and expect Linux. Do not use `sandbox-env.sh` (it is only for the Claude sandbox). Instead:

```bash
sudo apt update && sudo apt install -y postgresql-16 redis-server curl unzip build-essential
# Node 22 and pnpm 10 (for example with nvm), then, inside the project folder:
pnpm install
bash infrastructure/scripts/dev-services.sh start      # own PostgreSQL on 5433 (superuser "postgres", no password) and Redis on 6380
export CAFEOS_SUPERUSER_URL=postgresql://postgres@127.0.0.1:5433/postgres
export REDIS_URL=redis://127.0.0.1:6380
pnpm build && pnpm test                                # 273 tests
bash infrastructure/scripts/e2e-up.sh --build          # then the browser tests as in section 0b
```

Windows 11 **without** WSL: [WINDOWS_DEMO.md](WINDOWS_DEMO.md) (PostgreSQL and Redis installed on Windows, `node infrastructure/scripts/demo.mjs setup`). It runs the websites for hand-testing; the automated tests above still need Linux.

Keep the project inside the Linux file system (for example `~/cafeos`), not under `/mnt/c/...` (slow, and Windows line endings can break the scripts). The system PostgreSQL and Redis that `apt` installs may start on ports 5432 and 6379; they are not used.

## 1. Rules

1. A test is reported as passed only if it was executed. Every phase report lists the command, date, commit and the real output summary.
2. A phase is not marked complete while any critical security test fails.
3. A failing test is never deleted or skipped to get a green result. A skip needs a written reason in the phase report.
4. Features that cannot be tested in the current environment are stated as "not verified", not "passed".

## 2. Layers and tools

| Layer | Tools |
|---|---|
| Pure business rules (price, tax, state machine, stock math, plan limits) | Vitest, property-based cases for money rounding |
| API unit | Jest/Vitest with mocks only at true external edges (email, FCM, AI) |
| API integration | Jest + Supertest against a **real PostgreSQL and Redis** (no DB mocks) |
| RLS / database | SQL-level tests as role `cafeos_app` |
| Web components and E2E | Vitest/Testing Library, Playwright (Chromium) |
| Mobile | `flutter test`, `integration_test` (run in CI) |
| Security | Custom suites below, gitleaks, dependency audit, CodeQL/Semgrep, OWASP ZAP baseline |
| Load | k6 or autocannon against staging |

## 3. Test data

Seed script creates Tenant A and Tenant B (different plans), users for every role, and sample menus. Integration tests create their own tenants per suite and clean up. No production data in tests.

## 4. Cross-tenant harness

1. Read the OpenAPI document and list every route with a path parameter or body reference.
2. Create resources as Tenant A. Authenticate as Tenant B (all roles).
3. Call every read/update/delete route using A's ids. Expect `404` (never 200, never data in the body).
4. Also try forged `tenant_id` in body/query/header, expect it ignored or rejected.
5. Sockets: B must not receive A's room events.
6. The harness fails if a new route is not covered.

## 5. Required test matrix (from the project brief)

| Area | Examples of what is asserted | Phase |
|---|---|---|
| Authentication | Wrong password, lockout, generic errors, timing, token expiry | 1 |
| MFA | Enrol, verify, replay of the same code, backup code single use, mandatory for Super Admin/Owner | 1 |
| Password reset | Token single use, expiry, session revocation | 1 |
| Role permissions | Every role against every protected route | 1+ |
| Tenant isolation, IDOR | Harness above, plus SQL-level RLS tests | 1+ |
| SQL injection | Payload corpus on every string input and search parameter | 1+ |
| XSS | Stored/reflected payloads in names, notes, reviews, rendered in web apps | 2+ |
| CSRF | Cookie-authenticated mutating calls without token rejected | 1 |
| Rate limiting | Login, MFA, reset, upload, order creation | 1+ |
| Session revocation | Revoked session and refresh family stop working immediately | 1 |
| File uploads | Wrong MIME, fake extension, polyglot, oversize, SVG, path traversal names | 2 |
| Payment status manipulation | Customer cannot set status; proof upload does not mark paid | 2, 4 |
| Duplicate transaction references | Same reference rejected | 4 |
| Duplicate orders | Same idempotency key returns the same order | 2 |
| Stock deduction / reversal | Retry, cancel, refund paths follow the documented rules | 5 |
| Refund authorization | Permission, step-up, audit record | 4, 6 |
| Subscription restrictions | Limits and features enforced at API level, including parallel requests | 7 |
| Data exports | Permission, audit, tenant scoping | 3 |
| Backup restoration | Restore into scratch instance, compare checksums, app smoke test | 9 |
| Android functionality | Flows on real devices/emulator | 2+ (CI + manual) |
| Web responsiveness and visual regression | Playwright screenshots: 3 viewports x light/dark x LTR/RTL, every screen | 1+ |
| Accessibility | axe scan, keyboard-only walkthrough, focus visibility, contrast test for every colour pair and gradient | 1+ |
| Motion | Reduced-motion emulation (no long transitions, count-up jumps), animation durations come from motion tokens | 1+ |
| Design consistency | Lint: no raw hex, `Button` has `intent`, no empty handlers. Button colour registry matches DESIGN_SYSTEM.md 2.2 | 1+ |
| Printing | Manual checklist with real 58/80 mm printers; unit tests for ESC/POS byte output | 4 |
| Audit log immutability | App role cannot UPDATE/DELETE audit rows | 1 |
| Payment-gateway ban | CI denylist finds no gateway packages, env names or tables | 1+ |

## 6. Where tests run

| Environment | Can run | Cannot run |
|---|---|---|
| Dev sandbox (checked 2026-10-31) | Node/TS tests, API integration with local PG16 + Redis, RLS tests, security suites, Next.js builds, Playwright (Chromium present) | Flutter/Dart anything, Android builds, Docker build/run, `prisma migrate` |
| GitHub Actions | Everything including Flutter analyze/test/build, Docker builds, drift check | Real printers, real devices |
| Owner devices | Manual Android and printer testing | |

## 7. Evidence format

`docs/test-reports/phase-N.md` with: date, commit SHA, environment, command, pass/fail counts, failing test names, known gaps. Raw output attached when short, linked artifact when long.

## 8. Visual, motion and accessibility testing (every phase)

The design quality gate in DESIGN_SYSTEM.md section 11 is part of every phase report.

| Check | Automated | Manual |
|---|---|---|
| Layout at mobile, tablet, desktop; light/dark; LTR/RTL | Playwright screenshot matrix, compared with approved baselines | Owner/reviewer looks at every screen |
| Contrast | Test over the token file (text/background pairs, button fill/label, gradient sampling) | Spot check on screenshots |
| Keyboard and focus | axe plus scripted tab-order tests | Keyboard-only walkthrough of each flow |
| Reduced motion | Emulated `prefers-reduced-motion` run | Check on device with "remove animations" |
| Animations (durations, presence) | Token tests, component stories show every animated state | Watch each animation (feel, not distracting) |
| Dead buttons | Lint bans empty handlers; every button needs an action prop | Click-through of every button on every screen |
| Flutter visuals | Golden tests in CI (not runnable in the dev sandbox) | Real Android device: 60 fps feel, ripples, touch targets, printing |

Evidence: `docs/test-reports/visual/phase-N/` (screenshots, scan output, checklist). A failing gate item blocks phase completion. Smoothness on real phones cannot be proven from the sandbox and is reported as "owner device check" until done.

## 9. Manual checklists

Per phase: scripted walkthrough of the new screens on Android (real device), Urdu RTL review, dark/light theme, slow network, airplane mode behaviour, accessibility (contrast, font scaling, touch target size).
