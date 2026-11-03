# Phase 1, milestone 1B: executed test report

Date: 2026-10-31. Environment: Claude sandbox (Node 22, PostgreSQL 16 on 5433, Redis on 6380, Playwright Chromium 1243). Everything below was executed in this session; items that could not be executed are listed at the end.

## 1. Automated tests (executed)

Command: `source infrastructure/scripts/sandbox-env.sh && CAFEOS_SUPERUSER_URL=postgresql://postgres@127.0.0.1:5433/postgres pnpm test` (17 of 17 tasks successful)

| Package | Tests | Result | What it covers |
|---|---|---|---|
| `@cafeos/api` | 104 | passed | Phase 1A suite (database isolation, authentication and MFA, tenancy/RBAC, security, smoke) + 1B: response-contract test (every documented response contains exactly the documented fields), `GET /platform/overview` (200 for platform staff, 403 for a restaurant owner), `/me` permissions |
| `@cafeos/design-tokens` | 68 | passed | Colour contrast of every button fill/label pair, gradients, status and module colours, spacing/type/motion tokens, generated CSS/Tailwind/Dart contain every token. Separately `pnpm --filter @cafeos/design-tokens generate:check` confirmed the committed generated files are up to date |
| `@cafeos/design-system` | 41 | passed | Components, keyboard operation, axe scan of every component, reduced motion, language toggle name, scrollable table region |
| `@cafeos/web-core` | 34 | passed | Cookie attributes, same-origin (CSRF) check, gateway allow-list and path tricks, open-redirect guard, token scrubbing, security headers, refresh de-duplication |
| `@cafeos/api-client` | 9 | passed | URL building, bearer token handling, problem+json mapping, Retry-After, network failure, rejection of responses that do not match the documented shape, non-problem error pages, 204, path encoding |
| `@cafeos/shared-types`, `@cafeos/business-rules`, `@cafeos/validation` | 6 + 6 + 5 | passed | Phase 1A |
| **Total** | **273** | **273 passed, 0 failed** | |

Mutation check on the new web-core tests: changing cookie `SameSite` to `lax` and making the same-origin check always return true each made a test fail; the code was restored afterwards and the suite passed again.

## 2. Browser tests against the real API, real database and production builds (executed)

Command: `bash infrastructure/scripts/e2e-up.sh --build`, then in `e2e/`: `npx playwright test --project=desktop` -> **31 passed, 0 failed** (3.0 min).

| Group | Tests | Examples |
|---|---|---|
| Accounts | 1 | Real accounts for every role created through real flows (CLIs, invite, register) |
| Security: sessions and cookies | 10 | Tokens only in HttpOnly SameSite=Strict (`__Host-`) cookies, none in JavaScript or responses; headers; sign-in refusal for the wrong app kind; generic wrong-password message; wrong and right two-step code; sign-out; silent refresh; parallel requests share one refresh |
| Security: gateway | 4 | Allow-list and path tricks, cross-site requests refused, role limits enforced by the API, one restaurant cannot read another |
| Real work flows | 11 | Branch add/edit/delete, invite team member and accept, settings checklist, role change, Urdu mirrors layout, device list, password reset, customer registration, super admin create/suspend/reactivate, platform activity |
| Button audit | 2 | Every control (desktop and mobile) has a name, a real action, an action colour that matches its intent, a readable label and (mobile) a 44 px touch target |
| Motion audit | 3 | Reduced motion jumps numbers and stops shimmer/entrances; normal-motion timings inside the spec; only transform/opacity animate |

## 3. Visual quality gate matrix (executed)

Command: `npx playwright test --project=visual` -> **10 passed** (12.9 min). Evidence: `docs/test-reports/visual/phase-1/` (`REPORT.md`, `results.json`, 276 screenshots).

276 captures = 23 screens (admin 12 incl. 2 dialogs, super 6 incl. 1 dialog, customer 5; signed-out and signed-in) x mobile/tablet/desktop x light/dark x English/Urdu. **0 horizontal overflow, 0 console or page errors, 0 axe violations (WCAG 2.0/2.1/2.2 A and AA tags).**
Screenshots inspected by eye in this session: admin dashboard (desktop light), admin dashboard (mobile dark Urdu), staff list (mobile), super overview (desktop dark), customer landing (desktop). Not every one of the 276 images was opened by a person.

### Defects found by this gate and fixed (first full run: 212 of 260 captures had a violation)
1. Language button: visible text "EN" did not match its accessible name "English" (WCAG 2.5.3) -> visible text is now "English".
2. Account menu button: initials were part of its text, so the accessible name did not contain the visible name -> initials drawn from `data-initials` by CSS.
3. Overview chart: the aria-hidden drawing still contained focusable elements -> chart keyboard layer turned off (the hidden data table is the accessible version).
4. Scrollable table area had no keyboard reach -> focusable labelled region.
5. Test infrastructure: the visual run created login sessions once and reused them for 12 minutes; the last test lost its session when the short-lived access token expired -> sessions are now created per test.
6. Audit tool false positive: it ignored `<label for>` names -> fixed in the audit.

## 4. Other checks (executed)

| Check | Result |
|---|---|
| `pnpm lint` (ESLint incl. jsx-a11y, no raw hex, `Button` needs `intent`, no empty handlers) | 21 of 21 tasks successful |
| `pnpm typecheck` | 20 of 20 successful |
| `pnpm format:check` | clean |
| `pnpm deps:cruise` (now including `apps/`) | no violations, 305 modules |
| `pnpm policy:check` (payment-gateway ban, now also scans Dart) | OK |
| Production builds of the 3 web apps | succeed |
| Storybook build | succeeds |
| `infrastructure/scripts/flutter-android-setup.sh` patch logic | exercised against sample Kotlin-DSL and Groovy Gradle files and a sample manifest in a temporary folder: patches apply and are idempotent. The `flutter create` call itself was **not** run |
| `check-no-raw-colors.sh` | OK (18 Dart files) |
| Dart token contrast values | recomputed independently in Python from the generated Dart file: lowest button label contrast 4.66:1 (rest, hover, pressed), status colours >= 4.8:1 |

## 5. GitHub Actions (executed 2026-11-03, after sections 1 to 4)

First real CI run of the project. All 7 jobs green: https://github.com/haseebdogar62-max/cafeos/actions/runs/41679322980

| Job | Result |
|---|---|
| Lint, typecheck, policy | success (lint 21/21, typecheck 20/20, token drift, raw-colour check, format, module boundaries, payment-gateway policy) |
| API and database tests (PostgreSQL 16 + Redis service containers) | success: 104 API tests, workspace 17 of 17 tasks |
| Prisma schema vs SQL migrations drift check | success |
| Secret scan and dependency audit | success (Gitleaks clean, `pnpm audit --audit-level high` clean) |
| Browser tests (real API, real database, production builds) | success: 31 passed (2.8 min) + visual matrix 10 passed (10.8 min), so 0 accessibility violations on GitHub's Ubuntu too |
| Flutter admin_mobile | success: analyze no issues, 51 tests in `mobile_core`, app tests, Android project created by the setup script, **debug APK built** |
| Flutter customer_mobile | success: same as above |

### What the first CI runs found (and could not have been found in the sandbox)
1. **Test databases failed on password-authenticated PostgreSQL** (`SASL: client password must be a string`): `setupDatabase` created roles without passwords, which only works with the local "trust" setup. Reproduced locally with a scram-sha-256 server, fixed with `ephemeralPasswords`, 104 API tests pass on both setups.
2. **Drift check (Phase 1A item, never runnable before):** `schema.prisma` and the SQL migrations differed in names and referential actions (the SQL uses plain NO ACTION foreign keys and its own index names). Fixed in `schema.prisma`; verified against a freshly migrated database (27 of 27 foreign keys are NO ACTION, all 11 index names exist); the drift check passes.
3. **`pnpm audit`:** high-severity advisory in `multer` 2.4.0 (via `@nestjs/platform-express`): pinned to 2.5.0.
4. **Flutter:** analyzer found nothing; 3 of 51 tests were wrong (not the app): semantics need to be switched on in a test, the animated theme change must finish before reading the Urdu line height, and the cross-fade must finish before typing the one-time code. A fourth change made `StatCard` a single announced tile, which is also better for screen readers.
5. The Android setup script worked on a real Flutter project the first time (manifest and Gradle patches applied, as its own checks verify).

## 6. NOT executed (do not treat as verified)

- **The Android apps on a phone or emulator**: nobody has opened them. CI proves they compile, pass tests and build a debug APK, not that they look and behave right.
- Release signing and obfuscation (Phase 9), real e-mail delivery (Phase 6), penetration test, load test.
- A forced step-up (re-enter password) browser test; pixel-baseline comparison between runs.
- Screen reader use by a person; every one of the 276 screenshots looked at by a person.
