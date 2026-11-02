# Phase 1A test report (executed)

| Item | Value |
|---|---|
| Date | 2026-10-31 |
| Environment | Claude sandbox: Linux, Node 22.23, pnpm 10.28, PostgreSQL 16.15 (local), Redis 7.0.15 (local) |
| Commands | `pnpm test` (turbo: all packages), also `pnpm lint`, `pnpm typecheck`, `pnpm deps:cruise`, `pnpm policy:check` |
| Result | **106 passed, 0 failed, 106 total** |
| Repeatability | Full API suite executed twice in a row with the same result (89/89) |
| Not run here | Flutter tests, Docker builds, Prisma migrate (engine blocked), Playwright web tests (no web app yet), Gitleaks (binary not available) |

Generated from the Jest JSON output of the runs above. Nothing here was edited by hand.

## @cafeos/api (database, authentication, MFA, tenancy, RBAC, security)

89 passed, 0 failed, 89 total (5/5 suites)

### services/api/test/tenancy.spec.ts

- [x] tenancy, platform separation and cross-tenant isolation > platform (Super Admin) plane > provisions a restaurant with default branch, three default roles and an owner membership
- [x] tenancy, platform separation and cross-tenant isolation > platform (Super Admin) plane > is closed to restaurant users, customers and anonymous callers
- [x] tenancy, platform separation and cross-tenant isolation > platform (Super Admin) plane > creating or suspending a restaurant needs step-up, and creation validates the address
- [x] tenancy, platform separation and cross-tenant isolation > platform (Super Admin) plane > lists restaurants and writes the platform audit entry in the same transaction as the action
- [x] tenancy, platform separation and cross-tenant isolation > cross-tenant isolation through the API > lists contain only the caller's own restaurant data
- [x] tenancy, platform separation and cross-tenant isolation > cross-tenant isolation through the API > another restaurant's ids answer 404 for every read, update and delete (IDOR)
- [x] tenancy, platform separation and cross-tenant isolation > cross-tenant isolation through the API > a tenant id supplied by the client is rejected or ignored, never trusted
- [x] tenancy, platform separation and cross-tenant isolation > cross-tenant isolation through the API > a person in two restaurants must choose one; tokens issued for the other context stop working
- [x] roles, permissions, branch scope, suspension and audit > STAFF can only read; every other action is forbidden and each denial is audited
- [x] roles, permissions, branch scope, suspension and audit > MANAGER can add STAFF but cannot create Owners, touch Owners, change roles, or change their own membership
- [x] roles, permissions, branch scope, suspension and audit > the Owner changes roles with step-up; the change applies to the very next request
- [x] roles, permissions, branch scope, suspension and audit > role permissions: Owner is immutable, nobody grants what they lack, step-up is required, unknown codes are refused
- [x] roles, permissions, branch scope, suspension and audit > removing or suspending a member cuts access immediately
- [x] roles, permissions, branch scope, suspension and audit > branch access control: restricted staff see and touch only their branches and cannot widen access
- [x] roles, permissions, branch scope, suspension and audit > a suspended restaurant is locked out immediately and works again after reactivation
- [x] roles, permissions, branch scope, suspension and audit > restaurant profile: Owner edits (audited), Manager cannot
- [x] roles, permissions, branch scope, suspension and audit > the audit log is read-only through the API: no route can create, change or delete entries

### services/api/test/auth.spec.ts

- [x] authentication > registration answers the same for new and existing emails (no account enumeration)
- [x] authentication > refuses weak passwords on registration
- [x] authentication > login failures look identical for unknown user and wrong password (generic message)
- [x] authentication > issues short-lived access tokens (10 minutes) signed with EdDSA
- [x] authentication > rejects forged, tampered and alg=none tokens
- [x] authentication > refresh token rotation > rotates on every use and the old token stops working
- [x] authentication > refresh token rotation > reuse of an already-used refresh token revokes the whole session and is audited
- [x] authentication > refresh token rotation > two parallel refreshes with the same token: only one wins
- [x] authentication > refresh token rotation > refresh tokens are stored only as SHA-256 hashes
- [x] authentication > refresh token rotation > an expired refresh token is refused
- [x] authentication > sessions and revocation > logout revokes the session immediately (access and refresh tokens die)
- [x] authentication > sessions and revocation > lists devices/sessions and revokes another session; cannot touch another user's session
- [x] authentication > sessions and revocation > logout-all revokes every session of the user
- [x] authentication > lockout > locks the account temporarily after repeated failures, with the same generic error
- [x] authentication > password reset > forgot-password answers identically for known and unknown emails
- [x] authentication > password reset > the reset token works exactly once, is stored hashed, and revokes all sessions
- [x] authentication > password reset > expired tokens and weak new passwords are refused (a weak attempt does not burn the token)
- [x] authentication > password reset > a new reset request invalidates the previous token
- [x] authentication > password reset > changing the password needs the current one and signs out other devices only
- [x] authentication > MFA and step-up > is mandatory for Super Admin and Owners: first login only allows enrolment, never API access
- [x] authentication > MFA and step-up > login with MFA: wrong code refused, correct code accepted, same code cannot be replayed
- [x] authentication > MFA and step-up > the MFA challenge token cannot be used as an access token
- [x] authentication > MFA and step-up > backup codes work exactly once and regenerating replaces them
- [x] authentication > MFA and step-up > TOTP secrets are encrypted at rest and backup codes are stored only as hashes
- [x] authentication > MFA and step-up > MFA cannot be disabled for Owners or Super Admin, but an ordinary user may enrol and disable it
- [x] authentication > MFA and step-up > step-up: sensitive actions need a fresh re-authentication that expires after 5 minutes
- [x] authentication > MFA and step-up > re-authentication with a wrong password is refused and counted as a failed attempt
- [x] authentication > MFA and step-up > records a suspicious-login audit event and email for a new device

### services/api/test/security.spec.ts

- [x] route access policy (default deny) > every route declares how it is protected (a missing declaration fails this test and is refused at runtime)
- [x] route access policy (default deny) > only the expected routes are public
- [x] route access policy (default deny) > the guard refuses a route with no policy at runtime (fail closed)
- [x] injection and input handling > SQL injection payloads in login fields never succeed, never error with 500, never leak, never delay
- [x] injection and input handling > SQL injection payloads in search and filters are treated as plain text (parameterised queries)
- [x] injection and input handling > payloads stored as names come back as literal text and malformed ids are rejected before the database
- [x] injection and input handling > mass assignment: unknown or privileged fields are rejected, not silently applied
- [x] injection and input handling > errors are RFC 9457 problem+json with a request id and no internals
- [x] injection and input handling > request ids: a sane incoming id is kept, a hostile one is replaced by a generated id
- [x] injection and input handling > the error filter turns unexpected exceptions into a generic 500 without leaking the message
- [x] injection and input handling > enforces request size limits and rejects malformed JSON
- [x] HTTP hardening > sets security headers (Helmet) and does not advertise the framework
- [x] HTTP hardening > CORS is a strict allow-list: listed origins are echoed, everything else gets no CORS headers
- [x] rate limiting > limits login attempts per IP (429 + Retry-After + problem+json) without affecting other IPs
- [x] rate limiting > limits login attempts per account even when the attacker rotates IP addresses
- [x] rate limiting > limits password reset requests per email
- [x] rate limiting > authentication routes FAIL CLOSED when the rate limit store (Redis) is down; other routes keep working
- [x] configuration and startup guards > accepts a complete production configuration and disables Swagger there by default
- [x] configuration and startup guards > refuses to start in production without signing keys, MFA key or Redis
- [x] configuration and startup guards > refuses wildcard CORS, disabled rate limiting in production, and one database role used for all three planes
- [x] configuration and startup guards > reports every missing or malformed variable in one readable message
- [x] configuration and startup guards > refuses to start when a database role does not run in UTC (prevents silent timestamp errors)
- [x] payment gateway ban (policy check) > the CafeOS repository contains no payment gateway, payment API or webhook
- [x] payment gateway ban (policy check) > detects payment SDK dependencies, imports, credentials, webhook routes and gateway tables
- [x] payment gateway ban (policy check) > allows the manual payment methods and ignores documentation

### services/api/test/db-isolation.spec.ts

- [x] database: roles and row level security > no runtime role is a superuser, can bypass RLS, create roles or databases
- [x] database: roles and row level security > every table that has a tenant_id column has row level security ENABLED and FORCED
- [x] database: roles and row level security > RLS without tenant context returns no rows (fails closed)
- [x] database: roles and row level security > with tenant A context only tenant A rows are visible, never tenant B rows
- [x] database: roles and row level security > cross-tenant WRITE is rejected: inserting a row labelled as another tenant fails
- [x] database: roles and row level security > cross-tenant UPDATE affects no rows and leaves the other tenant untouched
- [x] database: roles and row level security > a tenant can rename only its own tenant row (column grant) and cannot change its status
- [x] database: roles and row level security > composite tenant-aware foreign keys: a child row cannot point at another tenant's parent
- [x] database: roles and row level security > the tenant context disappears when the transaction ends (it cannot leak to the next request)
- [x] database: roles and row level security > a malformed tenant context fails closed with an error instead of returning rows
- [x] database: roles and row level security > the tenant plane cannot read secrets: password hashes, sessions, refresh tokens, MFA, reset tokens
- [x] database: roles and row level security > the tenant plane sees user directory rows only for members of its own tenant
- [x] database: roles and row level security > the identity plane (cafeos_auth) cannot read restaurant business data
- [x] database: roles and row level security > the platform plane can see every tenant, but only through its own role
- [x] database: audit log is append-only > the application role can insert and read but not update, delete or truncate
- [x] database: audit log is append-only > the identity and platform planes cannot modify audit rows either
- [x] database: audit log is append-only > even the table owner and a superuser are blocked by the append-only trigger

### services/api/test/smoke.spec.ts

- [x] smoke: the real application boots and the main flow works end to end > serves liveness and readiness probes without internals
- [x] smoke: the real application boots and the main flow works end to end > Super Admin creates a restaurant and the owner signs in with MFA

## @cafeos/shared-types

6 passed, 0 failed, 6 total (1/1 suites)

### packages/shared-types/src/shared-types.spec.ts

- [x] permission catalogue > has unique codes in resource:action form
- [x] permission catalogue > default roles only use known tenant permissions and Owner has all of them
- [x] tenant scoped names > prefixes cache keys, storage keys and rooms with the tenant id
- [x] tenant scoped names > never produces the same name for two tenants
- [x] tenant scoped names > rejects malformed tenant ids and path-traversal parts
- [x] tenant scoped names > extracts the tenant of a scoped key and returns null otherwise

## @cafeos/business-rules

6 passed, 0 failed, 6 total (1/1 suites)

### packages/business-rules/src/business-rules.spec.ts

- [x] password policy > accepts a long passphrase
- [x] password policy > rejects short, common, digit-only and repeated passwords
- [x] password policy > rejects passwords built from the email or name
- [x] MFA policy > is mandatory for platform staff and owners only
- [x] role escalation > allows granting a subset and refuses anything the actor does not hold
- [x] slugs > accepts normal slugs and rejects bad or reserved ones

## @cafeos/validation

5 passed, 0 failed, 5 total (1/1 suites)

### packages/validation/src/validation.spec.ts

- [x] validation schemas > normalises email and rejects unknown fields (mass assignment)
- [x] validation schemas > requires a 12+ character password on registration
- [x] validation schemas > requires exactly one of code or backupCode for MFA verification
- [x] validation schemas > validates tenant creation and staff creation
- [x] validation schemas > does not accept malformed permission codes
