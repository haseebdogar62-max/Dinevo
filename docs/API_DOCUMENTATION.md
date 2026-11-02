# CafeOS API Documentation

Status: **Phase 1A implemented: 33 paths, 41 operations.** The machine-readable contract is [openapi.json](openapi.json), generated from the running application (`pnpm --filter @cafeos/api build && pnpm --filter @cafeos/api openapi`). Swagger UI is served at `/api/docs` outside production (in production only when `SWAGGER_ENABLED=true`).
Last updated: 2026-10-31.

## 1. Conventions (implemented and tested)

| Topic | Rule |
|---|---|
| Base path | `/api/v1` (URI versioning). Health probes are unversioned: `/health/live`, `/health/ready` |
| Format | JSON. IDs are UUIDs. Times are ISO-8601 UTC |
| Auth | `Authorization: Bearer <access token>`. Access token: EdDSA JWT, 10 minutes. Refresh token: opaque, single use, rotated |
| Tenant | **Derived on the server** from the session and the database membership. A `tenant_id` sent by a client is rejected (strict schemas) or ignored (headers, query on routes without a filter). Another restaurant's id answers `404` |
| Validation | Zod schemas (`packages/validation`), unknown fields rejected (`400`) |
| Errors | RFC 9457 `application/problem+json`: `type`, `title`, `status`, `code`, `requestId`, `instance` (+ `errors` for validation). No stack traces, SQL or secrets |
| Request id | `X-Request-Id` accepted if sane, otherwise generated. Always returned and included in errors |
| Rate limits | Per IP and per account on authentication routes. `429` with `Retry-After`. Authentication routes **fail closed** (`503`) when the limiter store is down |
| Limits | JSON body 100 kb (`413` above). CORS allow-list only |
| Access policy | Every route declares one of: public, authenticated, tenant permissions, platform. A route without a declaration is refused (default deny) and a test fails |
| Step-up | Sensitive routes need a re-authentication within the last 5 minutes (`403` with code `step_up_required`) |

## 2. Endpoints

Access: **Public**, **Auth** (any signed-in user), **Perm** (tenant permission, restaurant context required), **Platform** (platform staff, MFA-verified session). `Step-up` marks routes that need a recent re-authentication.

### Health
| Method | Path | Access |
|---|---|---|
| GET | `/health/live`, `/health/ready` | Public (no internals exposed) |

### Authentication
| Method | Path | Access | Notes |
|---|---|---|---|
| POST | `/auth/register` | Public | Same answer for new and existing emails |
| POST | `/auth/login` | Public | Generic error for every failure. Returns `AUTHENTICATED`, `MFA_REQUIRED` or `MFA_ENROLLMENT_REQUIRED` |
| POST | `/auth/mfa/verify` | Public | TOTP code or backup code, with the MFA challenge token |
| POST | `/auth/refresh` | Public | Rotation with reuse detection |
| POST | `/auth/logout`, `/auth/logout-all` | Auth | Revoke current / all sessions |
| GET | `/auth/sessions` | Auth | Devices and sessions |
| DELETE | `/auth/sessions/{id}` | Auth | Own sessions only (`404` otherwise) |
| POST | `/auth/reauth` | Auth | Step-up (password, plus code when MFA is on) |
| POST | `/auth/switch-tenant` | Auth | Only for restaurants where the user is an active member |
| POST | `/auth/password/forgot` | Public | Always `202` |
| POST | `/auth/password/reset` | Public | Single-use token, 30 minutes. Also completes invitations |
| POST | `/auth/password/change` | Auth | Signs out other devices |
| POST | `/auth/mfa/totp/enroll`, `/auth/mfa/totp/activate` | Auth (access or enrolment token) | Activation returns the one-time backup codes |
| POST | `/auth/mfa/backup-codes/regenerate` | Auth, Step-up | |
| POST | `/auth/mfa/totp/disable` | Auth, Step-up | Refused for Owners and platform staff |

### Profile
| Method | Path | Access |
|---|---|---|
| GET, PATCH | `/me` | Auth |

### Restaurant (tenant plane)
| Method | Path | Access |
|---|---|---|
| GET, PATCH | `/tenant` | `tenant:read` / `tenant:update` |
| GET | `/branches`, `/branches/{id}` | `branches:read` (branch scope applies) |
| POST, PATCH | `/branches`, `/branches/{id}` | `branches:manage` |
| DELETE | `/branches/{id}` | `branches:manage`, Step-up (soft delete, default branch protected) |
| GET | `/staff` | `staff:read` |
| POST, PATCH, DELETE | `/staff`, `/staff/{id}` | `staff:manage`, Step-up |
| GET | `/roles`, `/permissions` | `roles:read` |
| PUT | `/roles/{id}/permissions` | `roles:manage`, Step-up (Owner role immutable) |
| GET | `/audit-logs` | `audit:read` (read-only, cursor pagination) |

### Platform (Super Admin)
| Method | Path | Access |
|---|---|---|
| POST | `/platform/tenants` | `platform:tenants_manage`, Step-up |
| GET | `/platform/tenants`, `/platform/tenants/{id}` | `platform:tenants_read` |
| PATCH | `/platform/tenants/{id}/status` | `platform:tenants_manage`, Step-up (suspend / reactivate, audited) |
| GET | `/platform/audit-logs` | `platform:audit_read` |
| GET | `/platform/overview` | `platform:tenants_read` (added in 1B) |

## 3. Roles and permissions

Permission codes are `resource:action`. Default roles per restaurant: **Owner** (all tenant permissions, immutable), **Manager** (`tenant:read`, `branches:read/manage`, `staff:read/manage`, `roles:read`, `audit:read`), **Staff** (`tenant:read`, `branches:read`). Nobody can grant a permission they do not hold, change their own membership, or change someone with more permissions than themselves. Platform roles: `SUPER_ADMIN`, `SUPPORT`, `BILLING` (the last two are read-only for now).

## 4. Later phases (outline)

P2 public restaurants and menus, cart pricing, orders, tracking, reviews | P3 restaurant profile extras, menu CRUD, order management, customers, reports | P4 POS, KDS, tables/QR, manual payment verification, refund records | P5 inventory, purchasing, expenses, HR, delivery | P6 notifications, proofs | P7 plans, subscriptions, invoices, domains, support | P8 AI endpoints with per-tenant quotas.

## 5. Real-time contract
Socket.IO `/realtime` arrives in Phase 2 and 4. Rooms are assigned by the server and built with the tenant-scoped helpers in `@cafeos/shared-types` (tested).

## 6. Added in Phase 1B

- **`GET /platform/overview`** (platform staff with `platform:tenants_read`): real counts for the Super Admin dashboard: restaurants by status (pending, active, suspended, closed), branches, active members, audit events and failed sign-ins in the last 24 hours, and the generation time. Computed by the platform plane in one read-only transaction; nothing is estimated.
- **`GET /me`** now also returns `permissions`: the permission codes the user holds in the active restaurant (empty for customers and platform staff). The web and Android apps use it to show or hide screens. It is a convenience only; every endpoint still checks permissions on the server.
- **Response schemas** are defined once in `packages/validation/src/responses.ts` (Zod). The API client parses every response with them, and `services/api/test/contract.spec.ts` checks that real responses contain exactly the documented fields (no extra field can leak unnoticed). See ADR-018.
- **Operator CLI `cli:create-tenant`** (`pnpm --filter @cafeos/api cli:create-tenant`): creates a restaurant and invites its owner through the same service code the Super Admin screen uses; prints the one-time invitation link from the log mailer. Used by the browser tests and for first-time setup.
- Mobile clients use the same endpoints as the web BFF: `POST /auth/login`, `/auth/mfa/verify`, `/auth/refresh`, `/auth/logout`, `GET /me`, `GET /branches`, `GET /staff`, `POST /auth/register` (customers).
