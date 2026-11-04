# CafeOS Architecture

Status: **design only (Phase 0)**. Nothing described here is implemented yet unless stated.
Last updated: 2026-10-31.

## 1. Goals

- One backend, many clients (3 web apps, 2 Android apps), thousands of isolated restaurants.
- Security and tenant isolation are enforced in more than one layer.
- Modular monolith first. No microservices until a measured need exists.
- Cheap to run in the early stage (single VPS), able to scale out later.

## 2. System context

```mermaid
flowchart LR
  subgraph Clients
    CW[customer-web PWA]
    CM[customer-mobile Flutter]
    AW[admin-web]
    AM[admin-mobile Flutter]
    SA[super-admin]
  end
  EDGE[Caddy / reverse proxy<br/>TLS, custom domains]
  API[NestJS API<br/>REST + Socket.IO]
  PG[(PostgreSQL 16<br/>RLS)]
  RD[(Redis)]
  S3[(S3-compatible<br/>private storage)]
  FCM[Firebase Cloud Messaging]
  AI[AI providers<br/>backend only]
  SMTP[Email / SMS provider]
  Clients --> EDGE --> API
  API --> PG
  API --> RD
  API --> S3
  API --> FCM
  API --> AI
  API --> SMTP
```

There is **no payment gateway** in this diagram by design.

## 3. Deployable units

| Unit | Runtime | Notes |
|---|---|---|
| api | Node 22, NestJS | Stateless. Scales horizontally (Redis adapter for Socket.IO). Non-root container. |
| customer-web, admin-web, super-admin | Next.js | Self-hosted in Docker behind Caddy, or Vercel (decision pending). |
| postgres | PostgreSQL 16 | Private network only. Separate roles (see DATABASE_SCHEMA). |
| redis | Redis 7 | Private network only. Password + ACL. |
| worker | same image as api | Runs queue jobs (notifications, AI, exports, reports). Same code, different entrypoint. |
| Android apps | Flutter | Built in CI (see section 12). |

## 4. Monorepo

Package manager: **pnpm workspaces + Turborepo** for TypeScript. Dart packages live beside them and are managed with Flutter/melos.

```
apps/customer-web   apps/admin-web   apps/super-admin
apps/customer-mobile   apps/admin-mobile
services/api
packages/shared-types   enums and DTO types shared by TS apps
packages/validation     Zod schemas used by API and web forms (single source of validation rules)
packages/api-client     typed client generated from the OpenAPI document
packages/design-tokens  single source of colours, type, spacing, motion (generates web CSS/Tailwind preset and the Dart theme)
packages/design-system  React components built on the tokens, shown in Storybook
packages/business-rules pure functions: pricing, tax, order state machine, plan limits, stock math
packages/mobile_core    (Dart) generated theme, Flutter component library and gallery, l10n, secure storage, API client generated from OpenAPI
database/prisma  database/migrations  database/seed
infrastructure/docker  infrastructure/caddy  infrastructure/ci  infrastructure/scripts
tests/e2e  tests/security  tests/load
```

Changes from the original brief: `mobile_core` (Dart) added so both Flutter apps share one design system and API client; `design-tokens` added so web and Android get colours, type and motion from one generated source (ADR-013); `infrastructure/ci` and `scripts` added. See ADR-005.

## 5. Backend: modular monolith

`services/api/src/modules/<name>`. Each module owns its tables, exposes a **facade** (public service interface) and nothing else. Other modules call the facade, never the repository or Prisma models of another module. Enforced with `dependency-cruiser` in CI.

Modules (introduced in the phase shown): `auth`, `sessions`, `tenancy`, `rbac`, `audit` (P1) | `restaurants`, `catalog`, `pricing`, `orders`, `reviews`, `realtime` (P2) | `customers`, `staff`, `reports` (P3) | `pos`, `kitchen`, `tables`, `payments-manual` (P4) | `inventory`, `purchasing`, `expenses`, `hr`, `delivery` (P5) | `notifications`, `loyalty` (P6) | `subscriptions`, `platform-admin`, `support` (P7) | `ai` (P8) | `health`, `media` (as needed).

Cross-module reactions use in-process domain events plus a transactional **outbox** table, so a notification or stock reaction is never lost if the process crashes after commit.

Business calculations (price, tax, service charge, discount, order state transitions, plan-limit evaluation, stock deduction math) live in `packages/business-rules` as pure functions with heavy unit tests. The API calls them; clients may call them only for display, never as the source of truth.

## 6. Request lifecycle and tenant context

```mermaid
sequenceDiagram
  participant C as Client
  participant G as Guards/Middleware
  participant U as Unit of Work (DB txn)
  participant DB as PostgreSQL (RLS)
  C->>G: HTTPS request + access token
  G->>G: verify token, session not revoked, MFA state
  G->>G: load membership (tenant_users) from DB, derive tenant_id and permissions
  G->>G: check permission, plan entitlement, tenant status
  G->>U: begin transaction
  U->>DB: select set_config('app.tenant_id', $1, true)
  U->>DB: queries (RLS filters every table)
  U->>DB: commit (tenant setting disappears)
  U-->>C: response (problem+json on error)
```

Rules:

1. `tenant_id` is derived on the server from the verified session and a database membership lookup. Any `tenant_id` in a body, query or header from an ordinary client is ignored or rejected.
2. Public customer routes carry a **public routing key** (`/r/:slug` or the `Host` of a verified custom domain). The server maps it to `tenant_id`. The routing key is not an authorization credential and only unlocks public data and the customer's own orders.
3. Every use case runs in one transaction that sets the tenant context first. `set_config(..., true)` is transaction-local, so it is safe with PgBouncer in transaction mode.
4. RLS is a **safety net against developer mistakes**, not the only control. A SQL-injection attacker who can run arbitrary statements could call `set_config`. Defences: no string-built SQL, validation on all input, least-privilege DB role, and (Phase 9 option) a signed-context function. See SECURITY.md R-03.
5. Super Admin uses a **separate DB role and connection pool** with explicit policies, wrapped by a module that writes an audit record for every use.

## 7. Real-time

Socket.IO namespace `/realtime`. The access token is verified in the handshake. The server decides which rooms to join; clients cannot request a room name.

- Staff: `t:{tenant}:b:{branch}:orders`, `…:kds:{station}`, `…:waiter`, only if the permission and branch scope allow.
- Customer: `u:{user}:orders` and `order:{id}` after ownership check.
- Events carry ids and status only. Clients fetch details over authorized REST.
- Redis adapter for multi-instance. Heartbeat and reconnect with catch-up by `last_event_id`.

## 8. Files and media

- S3-compatible storage (Cloudflare R2 / Backblaze B2 / MinIO in dev). Keys: `t/{tenant_id}/{kind}/{uuid}.{ext}`.
- Uploads pass through the API: extension allow-list, MIME check, magic-byte check (`file-type`), size limit, random name, re-encode with `sharp` (strips EXIF), SVG rejected, optional ClamAV.
- **Private by default.** Payment proofs, receipts, invoices, staff documents: short-lived signed URLs, generated only after a tenant and permission check.
- Public menu images: separate public bucket behind a CDN, random keys.

## 9. Cache and queues

Redis keys are prefixed `t:{tenant_id}:`. Queues (BullMQ): notifications, AI generation, report/export generation, backup checks. Rate limiting uses Redis (per IP, per account, per tenant).

## 10. Printing

| Target | Approach |
|---|---|
| Android 58/80 mm thermal, Bluetooth | Native ESC/POS from Flutter (Bluetooth printer plugin) |
| Network printers | ESC/POS over TCP port 9100 from Android or the print bridge |
| Kitchen tickets | Same pipeline, routed per kitchen station |
| Web POS | Print CSS sized for 58/80 mm and A4, PDF receipts. Browser Bluetooth printing is **not** promised. Optional local "print bridge" agent for raw ESC/POS from the web POS (documented, paired by token). |
| WhatsApp receipt | `wa.me` share link carrying a signed receipt link. No WhatsApp API required. Optional WhatsApp Business integration is Phase 6 and needs Meta onboarding. |

## 11. Web and custom domains

- `customer-web` is one Next.js app. Middleware resolves the tenant from the path (`/r/<slug>`) or the `Host` header and loads the tenant branding (logo, colors).
- Custom domains: tenant adds a domain, proves control with a DNS TXT record, status becomes `verified`. Caddy on-demand TLS calls an internal `ask` endpoint that approves only verified domains on plans that allow it. Prevents certificate abuse.
- PWA: manifest per tenant, service worker for menu caching. Orders always go to the server (no offline order submission in Phase 2).

## 12. Mobile

- State: Riverpod. Navigation: go_router. Localization: ARB files, English + Urdu (RTL), bundled Urdu font.
- Secure storage: Android Keystore through `flutter_secure_storage`. Local DB (admin app offline cache) encrypted with SQLCipher.
- Release: `--obfuscate --split-debug-info`, R8, no secrets in the APK, certificate validation with a pinning plan that includes backup pins. Root detection and Play Integrity are risk signals only.
- Auto logout on inactivity, backup of sensitive data disabled in the manifest.
- **Build/verification constraint:** the Flutter and Android SDKs cannot be downloaded in the current development sandbox. Mobile code is verified in GitHub Actions (or the owner's machine). See section 14.

## 12.1 Design system (mandatory in every phase)

All five apps follow the premium visual standard in [DESIGN_SYSTEM.md](DESIGN_SYSTEM.md): meaningful action colours, reusable animated components, motion tokens with reduced-motion support, English/Urdu RTL, light/dark themes, WCAG 2.2 AA. The design system is built **before** individual screens (Phase 1) and every phase ends with a visual quality gate (ADR-014). Visual rules never change the security model or the no-payment-gateway policy.

## 13. Architecture Decision Records

| ID | Decision | Why | Trade-off |
|---|---|---|---|
| ADR-001 | Modular monolith | Small team, fast iteration, simple deploy | Needs discipline on module boundaries (CI-enforced) |
| ADR-002 | Shared schema, `tenant_id` on every tenant table, RLS forced | Scales to thousands of tenants, one migration path, PgBouncer-friendly | Noisy-neighbour risk, single-tenant restore is harder. Large tenants can be moved to their own DB later because `tenant_id` is everywhere |
| ADR-003 | Tenant context via transaction-local `set_config` inside a per-use-case transaction | Works with pooling, fails closed (no context = no rows) | Every DB access must go through the unit of work helper (lint rule bans direct client use) |
| ADR-004 | Four DB roles: owner (migrations), app (runtime, no BYPASSRLS), platform (super admin), reporting (read-only) | Least privilege, audit-log immutability via grants | More setup |
| ADR-005 | pnpm + Turborepo, plus a Dart package `mobile_core` | Fast cached builds, shared mobile code | Two toolchains |
| ADR-006 | Prisma **pinned to 7.x stable**; RLS, roles, triggers in hand-written SQL inside Prisma migration folders; CI drift check | The npm `latest` tag currently points to an 8.0 release candidate with a different CLI. Prisma cannot express RLS | Sandbox cannot download Prisma engines, so `migrate` runs in CI/owner machine; in the sandbox migrations are applied with `psql` |
| ADR-007 | Add Redis (not in the brief) | Distributed rate limiting, BullMQ, Socket.IO adapter | One more service to run and secure |
| ADR-008 | OpenAPI is the contract. TS client and Dart client are generated | One source of truth for web and mobile | Generated code review discipline |
| ADR-009 | Short-lived JWT access token (EdDSA) + opaque rotating refresh token with reuse detection. Web: httpOnly cookie. Mobile: Keystore | Revocation and theft detection | Session table lookups |
| ADR-010 | S3-compatible private storage instead of Cloudinary for private files | Signed URLs, private by default | Image transforms done by us (`sharp`) |
| ADR-011 | Native ESC/POS printing on Android, print CSS + bridge on web | Browser Bluetooth printing is unreliable | Extra component for web raw printing |
| ADR-012 | Payment-gateway ban enforced by code: CI denylist of packages and table names | The ban must survive future edits | Occasional false positives, reviewed manually |
| ADR-013 | Design tokens as a single generated source for web (CSS/Tailwind) and Flutter (Dart theme). Button fills use AA-safe shades, dark labels on Cyan/Orange/Yellow | Web and Android cannot drift, colourful look stays readable (measured contrast, see DESIGN_SYSTEM.md 2.1) | Vivid brand shades are used for accents, not small-text fills |
| ADR-014 | Visual quality gate at the end of every phase (screenshots, accessibility scan, reduced-motion, RTL, light/dark) plus lint rules (no raw hex, `Button` needs `intent`, no empty handlers) | Beautiful UI is enforced, not hoped for | Phase 1 is larger because the design system is built first |
| ADR-015 | Three database planes with three roles: tenant (`cafeos_app`), identity (`cafeos_auth`), platform (`cafeos_platform`), plus owner for migrations. Column-level grants hide secrets from the tenant plane. `PlatformDb.run` writes the audit record in the same transaction | A bug in tenant code cannot read password hashes or sessions; platform power is isolated and always audited | Three connection pools and three connection strings |
| ADR-016 | Every CafeOS database role runs in UTC and the API refuses to start otherwise | Found by tests: Prisma 7 + pg adapter mis-handle `timestamptz` in other session time zones, silently breaking expiry checks | One more bootstrap step |
| ADR-017 | Development and CLI entry points run from compiled `dist` (not `tsx`) | `tsx`/esbuild does not emit decorator metadata, so NestJS dependency injection fails | `start:dev` builds first |
| ADR-018 | Request and response types of the API client come from Zod schemas in `@cafeos/validation` (responses added in 1B), not from `openapi.json` | The OpenAPI export has untyped responses, so generating from it would give `any`. One schema serves the server contract test and the client parser, so they cannot drift. A contract test asserts that real responses contain exactly the documented fields | The OpenAPI file is documentation for humans/tools, not the source of the client types |
| ADR-019 | Web apps are their own backend-for-frontend (BFF): the browser never sees an access or refresh token. They live in HttpOnly, SameSite=Strict cookies set by the Next.js server, which calls the API and forwards only an allow-list of paths | Script injection (XSS) cannot steal a token, CSRF is blocked by SameSite plus a same-origin check, and the API stays token-based for Android | One extra hop; refresh de-duplication is per Next.js process (see SECURITY.md 2.2 for the multi-instance limitation) |
| ADR-020 | Flutter uses only Flutter's own state tools (`ChangeNotifier` + `ListenableBuilder`), `http`, `flutter_secure_storage`. No state-management framework yet | Phase 1 has two small screens flows; fewer dependencies, fewer supply-chain risks. Revisit in Phase 2 when ordering screens arrive | Some boilerplate; may be replaced later behind the same controller interfaces |
| ADR-021 | Browser tests run against the real API, a real database and production builds. Fixtures are made through the same operator CLIs and API flows a person would use; the only direct database writes are the stand-in for e-mail (reset/invite tokens) and resetting the TOTP replay marker | No mock backend, so a green test means the real system works. Mail delivery is Phase 6, so a token has to be produced some other way | Tests are slower (about 12 minutes for the full visual matrix) and need PostgreSQL and Redis |
| ADR-022 | Mobile entry flow: one indigo action family (`dashboard` intent) for Sign in, Verify and Create account; the language switch is available before sign-in (via `LanguageScope`); no fixed splash wait; welcome steam animation is finite | Found on the first real phone: Urdu was unreachable before sign-in, three different button colours for one flow, a 1.5 s splash in front of the animated welcome screen. Finite motion saves battery and avoids endless movement | Entry buttons no longer follow the per-action colour table; the web sign-in screens are not aligned yet |
| ADR-023 | BFF redirects carry a relative `Location` (`redirectTo()`), never an absolute URL built from the request | The app only knows its own listen address; behind a reverse proxy or a Codespaces URL an absolute redirect points at `localhost`. A relative `Location` is resolved by the browser against the address it used, and the helper accepts same-site paths only (no open redirect) | Any future server-side redirect must use the helper; the page guard (middleware) already emits relative redirects |
| ADR-024 | The same-origin (CSRF) check trusts the browser's `Sec-Fetch-Site: same-origin`; otherwise it compares `Origin` with the host the request was addressed to | GitHub Codespaces rewrites Host to `localhost:<port>` and Origin to `https://localhost:<port>` (measured in a real Codespace) while `X-Forwarded-Host` carries the public host, so an Origin/host comparison refused every sign-in and sign-up. `Sec-Fetch-Site` is set by the browser, cannot be forged by a web page and is passed through by the proxy. A first attempt (an operator list of trusted origins) was built on a wrong assumption and was removed | Browsers without Fetch Metadata fall back to the old comparison. Cross-site and same-site requests are still refused |

## 14. Development environment constraints (checked 2026-10-31)

| Capability | Sandbox | Consequence |
|---|---|---|
| Node 22, pnpm 10, Python 3.13, gcc | Available | API and web development and tests run here |
| PostgreSQL 16 server, Redis 7 | Binaries present, started manually | Integration and RLS tests run here |
| Docker daemon | Not running | Dockerfiles are written but built in CI |
| Flutter / Dart / Android SDK | Not installed. Download hosts blocked | Mobile code cannot be compiled or tested here; GitHub Actions does it (analyze, test, debug APK) |
| Prisma engine download | Blocked (403). `prisma generate` works with a documented workaround | `migrate` not run here |
| Google Fonts, Maven, pub.dev | Blocked | Fonts bundled locally, Gradle/pub run in CI |
| npm, PyPI, GitHub | Reachable | Normal dependency install |
| Playwright Chromium (screenshots, dark/light, RTL, reduced-motion emulation) | Works (verified 2026-10-31) | Web visual QA runs here. Flutter goldens and device smoothness do not (CI / owner device) |

## 15. Non-goals

Payment gateways and webhooks, microservices, native iOS apps, multi-region active-active, and any feature that requires storing card data.
