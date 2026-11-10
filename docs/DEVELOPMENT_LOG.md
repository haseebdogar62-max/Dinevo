# CafeOS Development Log

Newest entries at the bottom. Only record what actually happened.

## 2026-10-31 — Phase 0: planning, environment inspection, documentation

**Requirements read.** Master prompt (22 sections, 9 phases). Key constraints: multi-tenant with RLS, manual payments only (no gateways/webhooks), mandatory MFA for Super Admin and Owners, phase-by-phase approval.

**Environment inspection (sandbox).**
- Present: Linux, 2 vCPU, 8 GB RAM, Node 22.23, npm 10.9, pnpm 10.28, Python 3.13, git 2.43, gcc/g++/make, `java`/`javac`/`gradle` commands (versions not captured), PostgreSQL 16.15 server binaries (`/usr/lib/postgresql/16/bin`, not on PATH), Redis 7.0.15, Mermaid CLI 11.16, Docker CLI 29.9 (no daemon).
- Missing: Flutter, Dart, Android SDK, running Docker daemon.
- Network: npm and PyPI reachable. GitHub git operations work. `storage.googleapis.com` returns 403, `dl.google.com`, `repo.maven.apache.org`, `pub.dev`, `binaries.prisma.sh`, `cdn.jsdelivr.net` unreachable/blocked. Google Fonts returns 403.

**Spikes executed.**
1. Local PostgreSQL 16 cluster started and stopped successfully; `pgcrypto` extension creates.
2. RLS test on a small schema (see DATABASE_SCHEMA.md 2.2): isolation, WITH CHECK, fail-closed, composite FK and transaction-local setting all behaved as designed. First attempt failed because the owner role lacked CREATE on `public` (PG15+ default); fixed in the test script, not a design issue.
3. `npm i prisma@latest` installed **8.0.0-rc.29** (a release candidate with a different CLI: no `generate` command). The stable line is 7.10.1. Decision: pin 7.x.
4. Prisma 7.10.1 `prisma generate` initially failed: schema-engine checksum download from `binaries.prisma.sh` returns 403. With `PRISMA_SCHEMA_ENGINE_BINARY=/bin/true` and `PRISMA_ENGINES_CHECKSUM_IGNORE_MISSING=1`, client generation succeeded (client output generated). `migrate` would need the real engine and was not attempted.
5. `argon2` 0.45.1 installed (native build) and produced an `$argon2id$` hash.

**Cost research (web, October 2026).** Vercel Pro is listed at $20 per developer seat per month with usage credit; Hobby is for non-commercial use. Hetzner changed cloud prices several times in 2026 and replaced plan names, so figures must be re-checked when ordering. Open-market USD/PKR about 277.5 buy / 280.35 sell (27 Oct 2026).

**Decisions recorded (proposed, pending owner approval).** pnpm + Turborepo; add Redis; Prisma 7 pinned with SQL-in-migrations; S3-compatible private storage; start on a single VPS; verify Flutter in GitHub Actions. See ARCHITECTURE.md ADRs.

**Output.** 11 documentation files and the Phase 0 planning report (Word). No application code.

**Next.** Wait for owner approval, then Phase 1.

## 2026-10-31 (later) — Premium visual design requirements added

**Request.** Owner added mandatory premium UI, colour, animation, responsive and visual-QA requirements for all five apps and asked for docs and the Phase 1 checklist to be updated, with no Phase 1 work until approval.

**Verified (executed).**
- Contrast of the new 12-colour palette computed with the WCAG formula. White labels fail AA on Violet (4.23), Pink (3.53), Cyan (2.43), Teal (3.74), Green (3.30), Orange (2.80), Yellow (1.92), Red (3.76). Purple (5.33) and Blue (5.17) pass. Decision: deepened fills with white labels, dark labels on Cyan/Orange/Yellow (dark label ratios 7.31 / 6.33 / 9.25). Details in DESIGN_SYSTEM.md 2.1.
- Neutrals: text secondary `#475569` on `#F8FAFC` is 7.24; `#CBD5E1` on `#111827` is 11.95; muted `#64748B` on `#F8FAFC` is 4.55 (minimum).
- Playwright Chromium launches in the sandbox, takes a screenshot, and honours emulated reduced-motion, dark scheme and RTL.
- npm has `@fontsource/*` and `@expo-google-fonts/*` for Plus Jakarta Sans and Noto Nastaliq Urdu. TTF files confirmed in the Noto Nastaliq Urdu package. Plus Jakarta Sans TTF to be confirmed at install.

**Changes.** New `docs/DESIGN_SYSTEM.md`. Updated README (rule 7, docs index, layout, phase row), ARCHITECTURE (design-tokens package, section 12.1, ADR-013, ADR-014, sandbox row), TESTING_GUIDE (visual/a11y/motion tests, section 8), PROJECT_STATUS (scope change). New Word document with the design summary and updated Phase 1 checklist.

**Added colours (need owner OK).** Indigo `#4F46E5` (needed for "Dashboard: Indigo") and Grey `#64748B` (Cancel).

**Not verified.** Flutter visuals, animation smoothness on real devices and printer output cannot be checked from the sandbox.

**Next.** Owner reviews the updated design summary and Phase 1 checklist. Phase 1 starts only after explicit approval.

## 2026-10-31 (later) — Phase 1, milestone 1A: backend, database, security

**Trigger.** Owner sent the Phase 1 specification (taken as approval). Work split into 1A (backend, database, security, tests) and 1B (design system, five application shells), as proposed in the Phase 1 checklist.

**Version decisions (verified, not assumed).** npm "latest" had moved to major versions outside the tested set (NestJS 12, TypeScript 7, ioredis 6, jose 6 ESM-only, Prisma `latest` = 8.0 RC). Pinned a mutually compatible set after checking peer dependencies: NestJS 11.2.8, TypeScript 5.9.3, ESLint 9.39.5, Jest 30 + ts-jest 29, Zod 4.6.7, nestjs-zod 5.5.0, jose 5.10.0, ioredis 5.11.1, Prisma 7.10.1, pg 8.23.1.

**Built.** Monorepo and tooling; database package (roles bootstrap, migration `20261101000000_foundation` with 19 tables, forced RLS, composite FKs, append-only audit, column grants, runner); API modules (config, database planes, auth, audit, users, tenants, branches, memberships/roles, health); 33 paths / 41 operations; three shared packages; CLI (`cli:seed`, `cli:create-super-admin`, `openapi`); CI workflow, Dependabot, CODEOWNERS, PR template, pre-commit hook.

**Bugs found by the tests and fixed.**
1. Prisma 7 + driver adapter mis-handles `timestamptz` when the DB session time zone is not UTC (database-generated and application-written times disagree by the offset). Caused three failing expiry tests. Fix: UTC on every CafeOS role + startup guard + regression test.
2. Owner role is also blocked by forced RLS on `audit_logs` (stricter than assumed): test corrected to assert 0 rows affected plus trigger protection.
3. `tsx` cannot run NestJS (no decorator metadata): CLIs and dev start now run from compiled `dist`.
4. Test isolation: Redis rate-limit counters survived between runs (fixed IPs). Test IPs are now random per run.

**Results (executed).** 106 tests pass (API 89, packages 17), twice in a row. ESLint, Prettier, TypeScript, dependency-cruiser (94 modules), payment-gateway policy check green. Compiled server started and answered health, generic login error, 401 without token, 33-path OpenAPI. Production start without secrets refuses with a readable list. `create-super-admin` created a PENDING super admin with NO password and a one-time invite link.

**Not verified.** Flutter, Docker, Prisma migrate and drift check, Gitleaks, GitHub Actions, real email.

**Known issue.** Prisma 7.10.1 adapter issues concurrent queries on one transaction connection; `pg` 8.x prints a deprecation warning. Pin `pg` 8.

**Next.** Report 1A to the owner. 1B starts with "Continue 1B".

## 2026-10-31 (evening) — Phase 1, milestone 1B: design system, web apps, Flutter shells

**Trigger.** Owner: "Continue 1B".

**Built.** Design tokens + generator (CSS, Tailwind theme, JSON, Dart); React design system with Storybook (components, 21 animations with reduced-motion strategies); `api-client` with Zod-parsed responses (ADR-018); `web-core` (BFF with HttpOnly cookies, same-origin gateway with allow-list, single-flight refresh, English/Urdu i18n, shared screens; ADR-019); three Next.js 16 apps with premium sign-in, two-step verification, sessions/devices, staff, roles, branches, settings, audit, tenant management and real-data dashboards; new API pieces (`GET /platform/overview`, `permissions` in `/me`, `cli:create-tenant`, response contract test); Playwright package (security, flows, button audit, motion audit, visual matrix); Flutter `mobile_core` + two app shells + Android setup script (ADR-020); CI jobs `e2e` and `flutter`; ESLint rules (no raw hex, `Button` needs `intent`, no empty handlers, jsx-a11y).

**Bugs and defects found by tests, and fixed.**
1. Dev database had no permission catalogue (the script swallowed the error) -> it now fails loudly and seeds first.
2. Production cookies use the `__Host-` prefix: tests updated. Browsers normalise `..` paths: tests use encoded slashes.
3. Stale `next start` servers kept old builds alive (unstyled pages in a first run) -> `e2e-up.sh` stops them first.
4. axe findings: stat value markup, menu trigger name, touch target size (all fixed earlier); then in the full matrix 212 of 260 captures failed on four root causes: language button name, account menu name, chart focusable layer, scroll region without keyboard reach -> fixed, matrix re-run clean (276 captures, 0 findings).
5. The visual run reused login sessions created 12 minutes earlier; the last test lost its session when the access token expired -> sessions are created per test.
6. The workspace `pnpm test` also ran the browser suite (it needs the full stack) -> e2e scripts renamed (`e2e:desktop`, `e2e:visual`), not part of `pnpm test`.
7. `web-core` had a test script but no tests (caught while writing the testing guide) -> 34 real unit tests written and mutation-checked.
8. Audit tool false positive (ignored `<label for>`) -> fixed.

**Results (executed).** 273 unit/integration tests passed; 31 browser tests passed; visual matrix 276 captures, 0 findings; lint, typecheck, Prettier, module boundaries, policy check, token drift check green.

**Not verified.** All Flutter code, GitHub Actions, Gitleaks, Prisma migrate drift check, real e-mail, real devices.

**Next.** Owner reviews the 1B report and approves Phase 1 (or asks for changes). Phase 2 does not start before that.

## 2026-11-03 — First real CI run: GitHub repo, billing lock, and what CI found

**Repository.** Private repo `haseebdogar62-max/cafeos` created; Claude GitHub App installed on that repository only; code pushed.

**Billing lock.** For two days no workflow could start ("recent account payments have failed"): the GitHub account had a failed payment authorization even though it is on the Free plan with $0 usage. Making the repository public did not help (the lock is account-wide; it was set back to private minutes later), and removing the saved card did not clear it either. A GitHub Support ticket was filed; on 2026-11-03 workflows started again.

**Findings and fixes** (details in docs/test-reports/phase-1b.md section 5): test databases on password-authenticated PostgreSQL, Prisma schema vs migrations drift (names and NO ACTION), `multer` high advisory, 3 wrong Flutter tests.

**Result.** All 7 CI jobs green: https://github.com/haseebdogar62-max/cafeos/actions/runs/41679322980. Flutter analyze: no issues; 51 tests; debug APK builds for both apps; browser tests 31; visual matrix 10 (0 accessibility violations).

**Not verified.** The Android apps on a real device or emulator.

**Next.** Owner approves Phase 1 (or asks for changes); install the debug APK or run an emulator to look at the Android apps.


## 2026-11-04 — First real-phone check and design B for the mobile welcome screen

**What happened.** CI now keeps the two debug APKs as downloadable artifacts. The owner installed the customer APK on a phone and sent screenshots.

**Findings.** (1) After a failed sign-in the email field showed dots: an error banner inserted above the form shifted the list, and Flutter gave the password field's state to the email field. Fixed (the field follows its own setting, the form fields carry keys) with two regression tests; found by the owner, not by CI. (2) There was no Urdu option before sign-in (it only existed in Settings after sign-in), the Sign in button had three different colours across two screens, and the app opened on a plain splash instead of an animated welcome screen.

**Decision.** Three welcome-screen designs were shown on a canvas; the owner chose B ("Steam"). Implemented: animated welcome screen, language switch on the sign-in screens, indigo entry buttons, outlined secondary button, no fixed splash wait (see DESIGN_SYSTEM section 15, ADR-022).

**CI on the way.** Two rounds of test fixes: tests looked for the sign-in button while the old page was still fading out (the cross-fade starts one frame after the tap). Final: analyze no issues, 66 tests, debug APKs built (https://github.com/haseebdogar62-max/cafeos/actions/runs/41781828257).

**Not verified.** The new design on a phone (new APK has to be installed), sign-in against a real API (needs a deployed API), release signing.

**Next.** Owner installs the new APK and checks the welcome screen in English and Urdu, light and dark; then approves Phase 1 or asks for changes. Phase 2 does not start before that.


## 2026-11-04 — Hand-testing the websites in a GitHub Codespace

**What happened.** The owner asked to try the three websites himself (CI only drives them with a robot browser). Chosen route: GitHub Codespaces. Added `.devcontainer/devcontainer.json` and `infrastructure/scripts/codespace-demo.sh` (setup / start / links / check / reset). It reuses the stack the browser tests use (real API, real PostgreSQL 16, Redis, production builds) and creates a Super Admin and one demo restaurant owner through the existing operator CLIs. There are no default passwords: the script prints one-time invitation links (rewritten to the Codespaces addresses), and each person sets their own password and enrols their own authenticator app. How-to: docs/CODESPACES_DEMO.md.

**Real bug found while preparing it.** `GET /api/auth/refresh` (used by the page guard when the access cookie has expired) built its redirect from `req.nextUrl.origin`, which is the address the app listens on (`localhost:3001`), not the address the browser used. Behind any reverse proxy, and in a Codespace, the browser would have been sent to `localhost`. The browser tests never saw it because they talk to the app directly. Fixed with `redirectTo()` (relative `Location`, same-site paths only) plus 2 unit tests; checked on a production build with proxy-style headers (`x-forwarded-host`, `x-forwarded-proto`): `Location: /login`.

**Verified here (sandbox, fake Codespaces address).** `codespace-demo.sh setup` ran from a clean folder to the end: build, services, API, three sites up, both invitation links created; through proxy-style headers the owner link set a password (204), sign-in answered "MFA enrolment required", the same link a second time was refused, a write from another origin got 403. Web-core unit tests: 36 pass; typecheck and lint clean.

**Not verified.** It has not been run inside a real Codespace (apt install on Ubuntu 24.04 image, Node feature, port forwarding, the `check` command against the real forwarded address). The first run by the owner is that test.


## 2026-11-04 (later) — Owner's first Codespace run: sign-in and sign-up refused

**What happened.** The owner opened the three websites in a real Codespace from his phone. The pages loaded (customer, restaurant admin, Super Admin), but **Create account** answered "You do not have permission to do that", and sign-in did not work.

**Cause.** That message is the BFF's `forbidden` answer from the same-origin (CSRF) check. Codespaces forwards the https address to the app but the app sees `localhost:<port>` as the host, so Origin and host never matched. My earlier sandbox test had simulated a proxy that passes the public host on, which was an assumption, not something I had checked. So "ran end to end in the sandbox" was true but did not cover the one thing that mattered.

**Fix.** `CAFEOS_TRUSTED_ORIGINS` (exact origins, no wildcards; ADR-024), set by `codespace-demo.sh` for the three forwarded addresses, plus an `update` command (after `git pull`). 3 new unit tests (39 pass); typecheck and lint clean. Reproduced the owner's 403 in the sandbox with Codespaces-style headers (`x-forwarded-host: localhost:3000`), then with the list set: register 202, sign-in 200; a foreign origin and another Codespace's origin still 403.

**Still not verified.** That the real Codespaces proxy sends exactly these headers (the owner's error is consistent with it, not proof), and the rest of the click-through (MFA enrolment, admin screens) in a real Codespace.


## 2026-11-04 (evening) — The first fix was wrong; measured the real Codespaces headers

**What happened.** After the "trusted origins" fix the owner still got "You do not have permission to do that" (screenshots at 13:31). With his permission I opened his Codespace through his Chrome and checked: the Codespace was on the new commit and the websites had been restarted with the new setting (so the update had been done correctly), yet the Codespace's own `check` reported the sign-in request as refused.

**Measurement.** A small header-echo server in the Codespace (cookies and tokens removed from the output), called from a page on its public address, showed what an app really receives: `Host: localhost:<port>`, `Origin: https://localhost:<port>` (rewritten by the proxy), `X-Forwarded-Host: <public host>`, `X-Forwarded-Proto: https`, `Sec-Fetch-Site: same-origin` (the browser's own value, passed through). So my earlier idea ("the proxy reports localhost as the host") was only half right, and the list of trusted origins could never match an Origin that was rewritten to localhost.

**Fix.** `sameOrigin()` accepts `Sec-Fetch-Site: same-origin` (ADR-024, rewritten); `CAFEOS_TRUSTED_ORIGINS` was removed again. 2 new unit tests with the measured headers (38 pass). The sandbox proxy now rewrites Host and Origin exactly like the real one: the old build fails there with the same 403, the new build accepts register (202); a cross-site request and an Origin mismatch without browser metadata are still refused (403). Real Chrome, phone-sized, through that proxy: 25 of 25 steps pass (invite links, passwords, MFA enrolment, sign-in, sign-out and in, every Owner and Super Admin page, a branch, settings with step-up, customer sign-up and sign-in, cross-app refusals).

**Lesson.** A sandbox test that simulates the environment only proves the simulation. The headers should have been measured before the first fix; I assumed them twice.


**Checked in the real Codespace (2026-11-04).** With a real browser on the three public addresses, a wrong-password sign-in gives 401 `invalid_credentials` on 3001 and 3002 and on 3000 (customer), and a deliberately weak-password register on 3000 gives 400 `validation_failed` (no account created). None gives 403 `forbidden` any more. Not done: the owner's own click-through on his phone.

**CI note (commit 859f834) - cause found on 2026-11-10.** The browser test `settings changes show up in the dashboard checklist` failed in 2 of the last 4 CI runs (once more on the docs-only commit 07c7ca8) and passed on re-run. First guess (a settings-form race) was **wrong**. Reproduced with 10 fresh restaurants and a 4x slower CPU: the request that saves the settings was always correct, the server returned the saved phone and address, and the test still failed 9 times out of 10. The cause is the test: the dashboard checklist keeps a finished step on the list (struck through, no "Go" button), and the test asserted that the step's text was **absent**. That is only true while the dashboard is still loading, so the test passed or failed depending on page speed. Product code was not at fault. Fix (e2e only): wait for the row, then expect no "Go" button on it. Checked on 8 fresh restaurants with a 4x slower CPU: before saving both rows have a "Go" button (so the check can tell open from done), after saving neither has (8 of 8), and the real test passes with the real seed. The other absence checks in the suite were read: each waits for a positive signal first.


## 2026-11-10 — Running the websites on Windows 11 without Ubuntu

**What happened.** The owner asked for a way to run the websites on his Windows 11 computer other than Ubuntu/WSL. Options given: a PowerShell script, Docker Desktop, or keep Codespaces; he chose the PowerShell script.

**What was built.** `infrastructure/scripts/demo.mjs` (Node, no dependencies) and docs/WINDOWS_DEMO.md. It uses the PostgreSQL 16 and Redis (Memurai) the person installs on Windows, then does what `codespace-demo.sh` does: build, create the database and the env file, start the API and the three sites, create the demo Super Admin and owner with one-time links (no default passwords), `check`, `stop`, `start`, `update`, `reset`. `db-setup.ts` got one switch, `CAFEOS_DB_DROP=1`, used only by `reset`.

**Why Node and not PowerShell.** PowerShell could not be installed in the sandbox (the download host is not allowed), so a PowerShell script could not have been run at all before handing it over. A Node script runs here, and Windows PowerShell 5.1 and execution-policy problems do not apply.

**Found while testing.** On Linux, Next.js renames its process to `next-server (vX)`, so a command-line check for the project folder did not recognise it and `stop` left three servers running (the next `start` then refused with "port in use"). Fixed: the check also accepts that name; saved process ids are ignored if they were saved before the last restart of the computer.

**Verified (Linux, real PostgreSQL 16 and Redis, production builds):** `setup --skip-build`, `check` (the request a browser sends is accepted, a forged cross-site one is refused with 403), `stop` (all four processes gone), `start`, `reset` (new database, new links, exactly one tenant), the owner invite link opens, messages for PostgreSQL down, Redis down, a busy port, never set up, unknown command, refusing to wipe a folder with another name, and the password prompt in a real terminal (the typed text is not shown). ESLint and Prettier pass.

**Not verified.** Everything on a real Windows 11 machine. Specifically: `taskkill` and the PowerShell lookup that identifies our processes, starting `pnpm`/`npm` through a shell, the long first build with Windows paths, the winget install IDs (looked up on the web, not run), and `update` (needs the network and the Prisma download, blocked in the sandbox).

