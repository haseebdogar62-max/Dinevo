# CafeOS Environment Variables

Status: **implemented for Phase 1A.** The API validates every variable at startup with Zod and refuses to start (with a readable list of problems) when something required is missing or unsafe. No real secret is ever stored in git; `.env.example` files contain placeholders only.
Last updated: 2026-10-31.

## 1. API (`services/api`, see `services/api/.env.example`)

| Variable | Required | Description / how to get |
|---|---|---|
| `NODE_ENV` | no | `development` (default), `test`, `production` |
| `PORT` | no | Default 4000 |
| `LOG_LEVEL` | no | `info` default. Authorization headers and cookies are redacted |
| `PUBLIC_API_URL`, `APP_WEB_URL` | no | Used in links inside emails (invitation, reset) |
| `CORS_ALLOWED_ORIGINS` | no | Exact origins, comma separated. `*` is refused |
| `TRUST_PROXY` | no | `false` (default), `true`, or number of proxy hops. Needed behind Caddy/Nginx so rate limits see the real client IP |
| `BODY_LIMIT` | no | Default `100kb` |
| `DATABASE_URL` | **yes** | Tenant plane, role `cafeos_app` |
| `DATABASE_AUTH_URL` | **yes** | Identity plane, role `cafeos_auth` |
| `DATABASE_PLATFORM_URL` | **yes** | Platform plane, role `cafeos_platform`. In production the three URLs must use three different roles |
| `DB_POOL_MAX` | no | Default 10 (platform pool is capped at 5) |
| `REDIS_URL` | prod | Rate limiting. Required in production. Without it an in-memory limiter is used (single instance only) |
| `RATE_LIMIT_ENABLED` | no | `true` default. Cannot be `false` in production |
| `JWT_ACCESS_PRIVATE_KEY_B64`, `JWT_ACCESS_PUBLIC_KEY_B64` | prod | Ed25519 PEM keys, base64. Generate: `openssl genpkey -algorithm ed25519 \| base64 -w0` and `openssl pkey -in key.pem -pubout \| base64 -w0`. In development, ephemeral keys are generated at startup |
| `JWT_ACCESS_KID` | no | Key id for rotation. Default `k1` |
| `ACCESS_TOKEN_TTL_SECONDS` | no | Default 600 |
| `REFRESH_TOKEN_TTL_DAYS` | no | Default 30 (absolute session lifetime) |
| `MFA_ENCRYPTION_KEY_B64` | prod | 32 random bytes: `openssl rand -base64 32`. Encrypts TOTP secrets and keys backup-code hashes. **Back it up offline. Losing it makes every TOTP secret unrecoverable** |
| `ARGON2_MEMORY_KIB`, `ARGON2_TIME_COST`, `ARGON2_PARALLELISM` | no | Defaults 19456 / 2 / 1. Tune on the production server |
| `LOGIN_MAX_FAILURES`, `LOGIN_LOCK_MINUTES` | no | Defaults 5 and 15 |
| `MAIL_TRANSPORT` | no | `log` only for now (nothing leaves the machine; real SMTP/SMS arrive in Phase 6) |
| `SWAGGER_ENABLED` | no | Default on outside production, off in production |

## 2. Database and tooling

| Variable | Used by | Description |
|---|---|---|
| `CAFEOS_SUPERUSER_URL` | `db:setup`, API tests, CI | PostgreSQL superuser URL, used **only** to create roles and the database. Never given to the running API |
| `CAFEOS_DB_NAME` | `db:setup` | Database name, default `cafeos_dev` |
| `CAFEOS_{OWNER,APP,AUTH,PLATFORM}_PASSWORD` | `db:setup` | Role passwords (set them in production) |
| `DATABASE_MIGRATION_URL` | `migrate`, `cli:seed`, Prisma CLI | Owner role. **Not present in the running API container** |
| `PRISMA_SCHEMA_ENGINE_BINARY`, `PRISMA_ENGINES_CHECKSUM_IGNORE_MISSING` | Claude sandbox only | Workaround for blocked engine downloads (`infrastructure/scripts/sandbox-env.sh`). Not needed on normal machines or CI |

## 3. Web and mobile (Phase 1B)

Web: `NEXT_PUBLIC_API_URL` (public, safe). Mobile: `--dart-define=API_BASE_URL=...`. No secret ever uses the `NEXT_PUBLIC_` prefix and no secret exists in the mobile apps.

## 4. CI/CD secrets (GitHub)
`ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS`, `ANDROID_KEY_PASSWORD`, `DEPLOY_SSH_KEY`, `DEPLOY_HOST`, `REGISTRY_TOKEN` (Phase 9).

## 5. Explicitly not present
No payment gateway keys, merchant IDs or webhook secrets exist in any environment. `pnpm policy:check` and CI reject such variable names.

## 3. Web apps (`apps/admin-web`, `apps/super-admin`, `apps/customer-web`) - Phase 1B

| Variable | Required | Description |
|---|---|---|
| `CAFEOS_API_URL` | **yes in production** | Base URL of the API **including** `/api/v1`, for example `https://api.example.com/api/v1`. Read on the server only (the browser talks to the Next.js app, never to the API). Default for development: `http://127.0.0.1:4000/api/v1`. In production it must be `https://`, or an internal hostname on a private network |
| `NODE_ENV` | no | `production` turns on `Secure` cookies with the `__Host-` prefix and HSTS |
| `CAFEOS_TRUSTED_ORIGINS` | no | Comma separated **exact** browser origins (for example `https://x-3001.app.github.dev`) whose sign-in and other writes are accepted even when the proxy in front of the app does not pass the public host on. No wildcards; a bad value stops the app. Leave empty behind a normal reverse proxy that sets `X-Forwarded-Host`. `infrastructure/scripts/codespace-demo.sh` sets it for the three Codespaces addresses |
| `NEXT_PUBLIC_ADMIN_URL` | no | Public address of the Restaurant Admin app, used for the link on the customer site. Not a secret |
| `PORT` | no | Set by the start command (`next start -p 3000/3001/3002`) |

Nothing secret is needed by the web apps: they hold no API keys, and session tokens exist only in per-user cookies.

## 4. Android apps - Phase 1B

| Setting | How | Description |
|---|---|---|
| `CAFEOS_API_URL` | `--dart-define=CAFEOS_API_URL=https://api.example.com/api/v1` at build time | API address compiled into the app. No default: a build without it shows a configuration screen. Emulator: `http://10.0.2.2:4000/api/v1` (debug only; release builds refuse cleartext HTTP) |
| Application id and label | `infrastructure/scripts/flutter-android-setup.sh <app dir> <application id> <label>` | `com.cafeos.admin` / `CafeOS Staff` and `com.cafeos.customer` / `CafeOS` (change before the first Play Store upload; the id can never change afterwards) |
| Signing keys | Phase 9 | Upload keystore and passwords are GitHub secrets / offline storage, never in git |
