# CafeOS Security

Status: **Phase 1A controls are implemented and tested** (section 2.1). Everything else is design. Each control is marked with the phase that delivers it. A control is only called "done" after a test for it has been executed (evidence: [test-reports/phase-1a.md](test-reports/phase-1a.md)).
No system can be guaranteed attack-proof. The approach is prevention, detection, response and recovery, plus an independent penetration test before commercial launch.

Reference standards: OWASP ASVS, OWASP Top 10, OWASP API Security Top 10, OWASP MASVS, NIST CSF.

## 1. Assets and trust boundaries

| Asset | Why it matters |
|---|---|
| Tenant business data (orders, customers, menus, finances) | Core product value. Cross-tenant leak is the worst outcome |
| Credentials, sessions, MFA secrets | Account takeover |
| Payment proofs, receipts, staff documents | Private files |
| Audit logs | Evidence for investigations and disputes |
| Platform admin access | Control of every tenant |
| Signing/encryption keys | Loss or theft breaks everything above |

Boundaries: internet to edge proxy | clients to API | API to database/Redis/storage | Super Admin plane vs tenant plane | mobile device (untrusted) to API.

## 2. Control plan

### Authentication (Phase 1)
- Argon2id for passwords (parameters stored with the hash, tuned on the production server). Optional k-anonymity breached-password check.
- Login rate limiting per IP and per account, progressive lockout, generic error messages, constant-time comparison.
- MFA with TOTP (RFC 6238). **Mandatory** for Super Admin and Owner: a user without MFA gets an enrol-only session. TOTP secrets encrypted at rest (AES-256-GCM). Backup codes: random, hashed, single-use, shown once.
- Refresh tokens: opaque 256-bit random, stored only as a hash, rotated on every use, with reuse detection (reuse revokes the whole family). Access tokens: short-lived (about 10 minutes), EdDSA, key id for rotation.
- Password reset: random 256-bit token, hash stored, expires in 30 minutes, single use, revokes all sessions.
- Session and device list with revocation. Email alert for new device or suspicious login.
- Step-up re-authentication (recent password or TOTP) for sensitive actions: refunds, staff permission changes, export, MFA changes, price bulk edits.

### Authorization (Phase 1, extended each phase)
- RBAC with granular permissions, least privilege, branch scoping. Enforced in the API for every route. A CI test fails if a route has no permission declaration.
- Object-level checks: every lookup is `by id AND tenant`. Foreign-tenant ids return 404.
- Sensitive action approval rules (for example refund above a limit needs Manager).
- Subscription limits and feature flags enforced on the backend (Phase 7), not only hidden in the UI.

### Tenant isolation (Phase 1)
Forced RLS, tenant-aware composite FKs, transaction-local tenant context, separate DB roles, tenant-prefixed storage keys, Redis keys and socket rooms. Cross-tenant tests for every route (harness described in TESTING_GUIDE).

### API and web (Phase 1 onward)
HTTPS only, HSTS, TLS 1.2+ (1.3 preferred) at the edge, strict CORS allow-list, Helmet security headers and a strict CSP on the web apps, CSRF protection for cookie auth, input validation (Zod, unknown fields rejected), output encoding, parameterized queries only (raw SQL banned by lint rule except reviewed migration/RLS helpers), body size limits, SSRF protection on any server-side URL fetch (allow-list, block private ranges, no redirects to internal hosts), path traversal prevention (no user-supplied file paths), safe error handling.

### Files (Phase 2 onward)
Extension allow-list, MIME check, magic-byte check, size limits, random names, `sharp` re-encode (EXIF stripped), SVG rejected, optional ClamAV, private bucket, short-lived signed URLs, upload rate limits.

### Manual payment integrity (Phase 2, 4, 6)
- Customers can submit a reference and proof but can never set payment status.
- Only `payments:verify` holders verify or reject; verifier, time and reason are stored; every change is audited.
- A screenshot never marks an order paid. Duplicate transaction references are blocked.
- Refunds are manual records requiring permission, reason and step-up.
- No card numbers, PINs, CVVs, OTPs, wallet PINs or banking passwords are collected or stored.
- No payment gateway code, credentials or webhooks anywhere (CI denylist).

### Android (Phase 2/3)
Keystore-backed secure storage, SQLCipher for local DB, no secrets in APK, R8 plus Dart obfuscation, certificate validation (pinning with backup pins), logs without sensitive data, inactivity auto logout, backup of sensitive data disabled, root detection and Play Integrity as risk signals only.

### Infrastructure (Phase 9, with early baseline in Phase 1)
Firewall with only 80/443 and SSH from allowed IPs, SSH keys only, root login disabled, fail2ban, unattended security updates, non-root containers with read-only filesystems where possible, private network for Postgres and Redis, secrets from environment/secret manager (never in git, gitleaks in CI), production and staging separated.

### Audit and monitoring (Phase 1 base, extended later)
Events: login/logout, MFA changes, device changes, permission changes, price changes, discounts, cancellations, payment verification, refunds, exports, Super Admin actions, subscription changes. Append-only for the app role (grants plus trigger). Alerts: repeated failed logins, unusual exports, cross-tenant violation attempts, Super Admin actions.

## 2.1 Implemented and tested in Phase 1A

| Control | What exists | Evidence (executed tests) |
|---|---|---|
| Tenant isolation in the database | `tenant_id` + FORCED RLS on every tenant table, composite tenant-aware FKs, transaction-local tenant context, fails closed without context | `db-isolation.spec.ts`: no context returns 0 rows, cross-tenant read/insert/update blocked, FK blocks cross-tenant links even for a superuser, context disappears after COMMIT, malformed context errors |
| Least-privilege database roles | Three planes (tenant, identity, platform) plus owner. None is superuser or BYPASSRLS. Tenant plane cannot read password hashes, sessions, tokens or MFA data | `db-isolation.spec.ts` (role flags, permission denied checks) |
| Tenant isolation in the API | Tenant derived server-side from session + membership. Client `tenant_id` rejected or ignored. Foreign ids answer 404. Tokens issued for another restaurant context stop working | `tenancy.spec.ts` (IDOR on every mutating route, forged body/header/query, tenant switch) |
| Password security | Argon2id, length-first policy with common-password and name/email checks, generic login errors with timing equalisation | `auth.spec.ts`, `business-rules` tests |
| Brute-force protection | Per-IP and per-account rate limits (Redis), temporary lockout, authentication routes fail closed if the limiter is down | `auth.spec.ts` (lockout), `security.spec.ts` (429, rotating IPs, fail closed) |
| Sessions | 10 minute EdDSA access token, single-use rotating refresh token with reuse detection, immediate revocation, device list, logout-all | `auth.spec.ts` (rotation, reuse, race, revocation, expiry, tampered/alg=none tokens) |
| MFA | TOTP with replay protection, single-use backup codes (HMAC hashes), TOTP secrets AES-256-GCM encrypted, **mandatory for Super Admin and Owners** (enrol-only token cannot reach the API), cannot be disabled for them | `auth.spec.ts` (MFA and step-up) |
| Step-up authentication | Sensitive routes need a re-authentication within 5 minutes | `auth.spec.ts`, `tenancy.spec.ts` |
| Password reset and invitations | Single-use 30 minute / 7 day tokens stored hashed, sessions revoked after reset | `auth.spec.ts` |
| RBAC | Default deny guard, per-route permissions, no privilege escalation, no self-change, branch-level scope, role and permission changes effective immediately | `tenancy.spec.ts`, `security.spec.ts` (every route has a policy, only expected routes are public) |
| Super Admin separation | Separate DB role and pool, every operation audited in the same transaction, step-up for create/suspend, MFA-verified session required | `tenancy.spec.ts` |
| Audit log | Append-only (no grants + triggers), covers login, MFA, sessions, access denials, staff, roles, branches, tenant and platform actions, secrets redacted from metadata | `db-isolation.spec.ts`, `tenancy.spec.ts`, `auth.spec.ts` |
| Input handling | Strict Zod schemas (no mass assignment), parameterised queries only (unsafe raw SQL banned by lint), 100 kb body limit, malformed JSON handled, problem+json errors without internals | `security.spec.ts` (SQL injection payload corpus, mass assignment, error format) |
| HTTP hardening | Helmet headers, strict CORS allow-list, no framework banner, request ids | `security.spec.ts` |
| Configuration safety | Production refuses to start without signing keys, MFA key, Redis, with wildcard CORS, disabled rate limiting, or one DB role for all planes; refuses to start when a DB role is not in UTC | `security.spec.ts` |
| Payment-gateway ban | `pnpm policy:check` (CI + pre-commit) rejects payment SDKs, imports, credential names, webhook routes and gateway tables | `security.spec.ts` (repository clean, fixtures detected, manual methods allowed) |

### Honest limitations of Phase 1A
1. RLS is an additional layer, not a replacement for authorization and injection prevention (DATABASE_SCHEMA.md 2.7).
2. Email is a log transport (nothing is sent). Real SMTP/SMS arrive in Phase 6. Reset and invitation tokens are therefore only visible in tests and to the operator.
3. Gitleaks, the dependency audit and the migration drift check run in CI. First real run (2026-11-03): Gitleaks clean; `pnpm audit --audit-level high` found a high advisory in `multer` (pulled in by `@nestjs/platform-express`; file uploads are not used yet) and it was fixed by pinning `multer` 2.5.0; the drift check found naming differences, fixed. All three pass now. Moderate and low advisories remain and are reviewed in Phase 9.
4. No penetration test has been done. Do not call the system "secure for production" before Phase 9.
5. Access tokens are validated against the session table on every request (no cache yet).

## 2.2 Implemented and tested in Phase 1B (web and Android apps)

### Web apps: session handling (backend-for-frontend)
| Control | How | Executed test (e2e, real API) |
|---|---|---|
| No token in JavaScript | Access and refresh tokens exist only in `HttpOnly` cookies (`cos_<app>_at`, `_rt`; a third cookie `_ch` carries the pending MFA challenge). In production the names get the `__Host-` prefix, `Secure`, `Path=/`, no `Domain` | "after sign-in the session lives only in HttpOnly SameSite=Strict cookies": both cookies HttpOnly + Strict + `__Host-`/Secure/Path=/, `document.cookie` shows neither, no token-shaped value in `localStorage`/`sessionStorage`, no response body the browser received contains an access/refresh/MFA token |
| CSRF | `SameSite=Strict` plus every non-GET request must come from the same origin: the browser's own `Sec-Fetch-Site: same-origin` (not forgeable by a page, and it survives proxies that rewrite Host/Origin), otherwise an `Origin` that matches the host the request was addressed to | "cross-site requests are refused": a POST to sign-out and a PATCH to the gateway with a foreign `Origin` get 403 |
| Allow-listed gateway | `/api/cafeos/[...path]` forwards only the first path segments each app needs (customer: `me`, `auth`; admin: plus `tenant`, `branches`, `staff`, `roles`, `permissions`, `audit-logs`; super: plus `platform`, `audit-logs`). Within `auth` only sessions, password change, re-auth, logout-all, backup-code regeneration, TOTP disable. Sign-in, refresh and tenant switch only through `/api/auth/*`, which sets the cookies | "only allow-listed API areas are reachable": platform area, login, refresh, switch-tenant, `..%2F` and encoded-slash tricks all 404 |
| Permissions are enforced by the API, not the screen | The gateway adds no rights | "a manager is refused what the role does not allow, even by calling the gateway directly" (403) |
| Tenant isolation through the gateway | `tenant_id` is never taken from the browser; the API derives it from the token | "one restaurant cannot read another restaurant by id" |
| Who may enter which app | Super Admin app accepts platform staff only, Restaurant Admin accepts restaurant members only. A refused sign-in sets no cookie and the BFF calls logout on the API so the session is revoked (`auth-routes.ts`) | "a customer account cannot sign in to the restaurant admin app, and no cookie is set"; "a restaurant owner cannot sign in to the platform app"; "signed-out visitors are sent to sign-in and returned afterwards" |
| Generic sign-in errors, MFA | Unknown email and wrong password look identical; a wrong TOTP code is refused | "wrong password and unknown email give the same generic message"; "a wrong two-step code is refused and the right one signs in"; "sign-out clears the session..." |
| Refresh tokens are single-use | The API rotates them and treats reuse as theft. The BFF shares one refresh between concurrent requests and remembers the result for 30 s | "an expired access cookie is renewed silently on navigation"; "several requests at once share one refresh and the session survives (no token reuse)" |
| Token scrubbing | Tokens in API responses are removed before they reach the browser | same test as "No token in JavaScript" (response bodies) |
| Step-up | Sensitive actions (create restaurant, suspend) ask for password/code again when the API answers `step_up_required`, then retry | "creates a restaurant, then suspends and reactivates it" passes through the step-up dialog helper, but it only appears when the API asks, so a forced step-up test is **not** written yet (see limitation 6) |
| Headers | CSP (`frame-ancestors 'none'`), `X-Frame-Options: DENY`, `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy` (camera, microphone, geolocation, payment off), HSTS in production | "pages carry security headers" asserts CSP frame-ancestors, X-Frame-Options, nosniff and Referrer-Policy. `Permissions-Policy` and HSTS are set in code (`security-headers.ts`) but not asserted by a test |

### Android apps
| Control | How |
|---|---|
| Token storage | `flutter_secure_storage` (Android Keystore-backed encrypted preferences). Admin and customer app use different key namespaces. Tokens are never logged |
| No backup of tokens | `android:allowBackup="false"` is applied by `infrastructure/scripts/flutter-android-setup.sh` (and checked: the script fails if the patch did not apply) |
| HTTPS only | `android:usesCleartextTraffic="false"` in the release manifest. The Android emulator may use `http://10.0.2.2` only in debug builds |
| API address | From `--dart-define=CAFEOS_API_URL=...` at build time. No default: a build without it shows a configuration screen |
| Same rules as web | Staff app refuses accounts without a restaurant (and revokes that session), refresh is single-flight, an MFA-enrolment-required account is told to finish setup on the web portal |

### Honest limitations of Phase 1B
1. **Content-Security-Policy still allows inline scripts** (`'unsafe-inline'`), because Next.js 16 needs a per-request nonce for strict CSP and nonce plumbing was left for the hardening phase. The other headers and HttpOnly cookies still apply. Tracked for Phase 9.
2. **Refresh de-duplication is in memory per Next.js process.** With more than one instance of an app behind a load balancer, two instances could refresh the same token at once and trigger reuse detection (the user is signed out, which is safe but annoying). Use one instance per app, or sticky sessions, until a shared store is added.
3. **The Flutter apps are verified by CI (analyze, 66 tests, debug APK build on 2026-11-04) and were opened on one real phone by the owner** (welcome and sign-in screens, offline error). Secure-storage behaviour, the manifest settings (no backup, no cleartext) and the sign-in flow against a real API are still untested on a device.
4. **Mobile MFA enrolment** is not implemented: Owners and Super Admins must finish authenticator setup on the web portal first.
5. Real e-mail (verification, invitation, reset) is still a log transport until Phase 6.
6. The step-up prompt (re-enter password/code) has no dedicated end-to-end test that forces it; the API side is covered by the Phase 1A tests.

## 3. Risk register

| ID | Risk | Likelihood | Impact | Mitigation | Phase |
|---|---|---|---|---|---|
| R-01 | Cross-tenant data leak through missing tenant filter (IDOR) | Medium | Critical | Forced RLS, composite FKs, 404 on foreign ids, automated cross-tenant test over every route | 1+ |
| R-02 | App role bypasses RLS (superuser/owner/BYPASSRLS by mistake) | Low | Critical | Dedicated role, CI test asserts role flags, `FORCE ROW LEVEL SECURITY` | 1 |
| R-03 | SQL injection used to call `set_config` and switch tenant | Low | Critical | No string-built SQL, validation, least privilege, SQLi tests. Phase 9 option: signed context function | 1, 9 |
| R-04 | Account takeover (stuffing, phishing, weak password) | High | High | Argon2id, rate limits, MFA mandatory for privileged roles, alerts, session revocation | 1 |
| R-05 | Refresh token theft | Medium | High | Rotation with reuse detection, Keystore storage, httpOnly cookie, short access TTL | 1 |
| R-06 | Staff marks payment verified fraudulently | Medium | High | Permission split, reason + audit, owner reports on verifications, step-up for refunds | 4, 6 |
| R-07 | Fake payment proof / reused reference | High | Medium | Manual verification only, unique references, no auto-paid | 2, 4 |
| R-08 | Malicious file upload | Medium | High | Validation chain, re-encode, private storage, no SVG | 2 |
| R-09 | Stock double deduction on retries | Medium | Medium | Idempotent ledger with unique index | 5 |
| R-10 | Duplicate orders on flaky mobile networks | High | Medium | Idempotency keys | 2 |
| R-11 | Plan limit bypass by parallel requests | Medium | Medium | Advisory locks, in-transaction checks | 7 |
| R-12 | Custom domain abuse (cert issuance, takeover) | Medium | High | DNS TXT proof, `ask` endpoint, plan check | 7 |
| R-13 | Secret leakage (git, logs, APK) | Medium | Critical | gitleaks, env validation, log redaction, no secrets in clients | 1 |
| R-14 | AI key abuse / cost explosion | Medium | Medium | Backend-only keys, per-tenant quotas, rate limits, cost monitoring | 8 |
| R-15 | Prompt injection through menu text or reviews | Medium | Medium | AI assistant uses server-side tools scoped to the tenant, no raw data dumps | 8 |
| R-16 | Backups missing or unrestorable | Medium | Critical | Encrypted offsite backups, scheduled restore tests | 9 |
| R-17 | Loss of master keys (MFA encryption key) | Low | High | Offline key escrow, rotation procedure | 9 |
| R-18 | Super Admin compromise | Low | Critical | Mandatory MFA, IP allow-list option, separate pool, every action audited, alerts | 1, 7 |
| R-19 | Supply-chain compromise (npm/pub packages) | Medium | High | Lockfiles, `pnpm audit`, Dependabot, minimal dependencies, review of postinstall scripts | 1+ |
| R-20 | Mobile code not yet seen on a device (CI compiles and tests it) | High | Medium | CI build/analyze/test on every push; no mobile phase closes without CI evidence | 2+ |
| R-21 | Regulatory/privacy obligations for customer personal data | Medium | Medium | Data minimisation, tenant export/delete tools, legal review before launch | 9 |

## 4. Incident response (outline)

1. Detect: alert, report or monitoring signal. Record time and source.
2. Triage: severity, affected tenants, data types.
3. Contain: revoke sessions, rotate keys/secrets, suspend affected tenant or feature, block IPs.
4. Eradicate and recover: fix, restore from backup if needed, verify integrity.
5. Notify: affected restaurant owners promptly; legal/regulatory notice if required.
6. Review: written post-incident report, add a regression test, update this document.

A full runbook with contacts and commands is produced in Phase 9.

## 5. Pre-launch checklist (Phase 9)

All critical security tests passing and recorded | independent penetration test done and findings fixed | restore test succeeded | MFA enforced for Super Admin and Owners | secrets rotated from development values | staging and production separated | rate limits tuned | log redaction verified | dependency audit clean or risk-accepted | Android release builds signed, obfuscated and tested on real devices.
