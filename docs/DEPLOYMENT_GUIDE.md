# CafeOS Deployment Guide

Status: **plan (Phase 0). Nothing has been deployed.** The final, tested guide is produced in Phase 9. Last updated: 2026-10-31.

## 1. Environments

| Env | Purpose | Data |
|---|---|---|
| local | Developer machine | Seed/fake data only |
| staging | Pre-release testing, same topology as production | Fake data only. Never a production copy |
| production | Live | Real data, separate secrets and database |

## 2. Recommended starting topology (low cost)

One VPS (2-4 vCPU, 4-8 GB RAM, NVMe) running Docker Compose behind Caddy, plus offsite backups.

```
Internet --> Caddy (TLS, on-demand TLS for custom domains)
               |--> customer-web (Next.js)
               |--> admin-web (Next.js)
               |--> super-admin (Next.js)
               '--> api (NestJS)  --> postgres (private) / redis (private)
                                  --> S3-compatible storage (external)
backups: pgBackRest + file backups --> offsite object storage
```

Growth path: split Postgres to its own server or a managed Postgres, run 2+ API instances (Redis adapter already in place), move web apps to Vercel if desired, add a CDN for public images.

Region note: Pakistan users. Pick a data center with acceptable latency (Singapore/Mumbai/Middle East are usually closer than Europe). Measure before committing.

## 3. Server hardening baseline

- Create a non-root sudo user. Disable root SSH login and password authentication. SSH keys only.
- Firewall (ufw): allow 80, 443; SSH from allowed IPs only. Postgres and Redis not published to the host network.
- fail2ban for SSH. Unattended security upgrades. Time sync (chrony).
- Docker: non-root containers, read-only root filesystem where possible, resource limits, no `--privileged`, no docker socket mounts.
- Secrets in `.env` files owned by root with mode 600, or a secret manager. Never commit them.

## 4. Deployment steps (outline)

1. Provision VPS, apply hardening, install Docker.
2. Create DNS records (`cafeos.com`, `api.cafeos.com`, `admin.cafeos.com`, `platform.cafeos.com`).
3. Create the database and the four roles (owner, app, auth, platform) with `database/bootstrap/01_roles.sql` and `pnpm --filter @cafeos/database db:setup` (set strong role passwords with `CAFEOS_*_PASSWORD`). The script also forces UTC on every role.
4. Set environment variables (see ENVIRONMENT_VARIABLES.md). Generate JWT keys and the MFA encryption key.
5. Run migrations with the owner role (`prisma migrate deploy` or the SQL runner).
6. Seed the permission catalogue (`pnpm --filter @cafeos/api cli:seed`). Create the first Super Admin with `node services/api/dist/cli/create-super-admin.js --email ... --name ...`: it prints a one-time invitation link (there is no default password). Open it, set a password, then enrol MFA, which is mandatory.
7. `docker compose up -d`. Check `/health/ready`.
8. Configure backups and run a restore test before onboarding any real restaurant.

## 5. Custom domains

1. Tenant (on an eligible plan) adds `order.example.com` in admin.
2. The platform shows a DNS TXT record to prove ownership and a CNAME/A target.
3. A verification job checks DNS. Status `verified`.
4. Caddy on-demand TLS asks `GET /internal/domains/allow?domain=...`. The API returns 200 only for verified domains on eligible plans.
5. Next.js middleware maps `Host` to the tenant.

## 6. CI/CD (GitHub Actions)

| Job | Content |
|---|---|
| lint-typecheck | ESLint, Prettier check, TypeScript, dependency-cruiser |
| unit-integration | Postgres and Redis service containers, API tests, RLS tests |
| security | gitleaks, `pnpm audit`, CodeQL/Semgrep, payment-gateway denylist check, RLS coverage check |
| web-build | Next.js builds, Playwright E2E |
| flutter | `flutter analyze`, `flutter test`, `flutter build apk --release --obfuscate` and `appbundle` (signing keys from GitHub secrets) |
| docker | Build and push images (tagged by commit SHA) |
| deploy | SSH deploy with a restricted deploy key, health-check, automatic rollback on failure. Production deploys need manual approval |

## 7. Android release

Generate an upload keystore once and store it offline plus in a secret store. Never commit it. Use Play App Signing. Google Play developer registration is a one-time fee (verify the current amount). Internal testing track first, then production.

### 7.1 Building the Android apps (Phase 1B state)

```bash
# once per app, on a machine with the Flutter SDK (CI does this automatically)
bash infrastructure/scripts/flutter-android-setup.sh apps/admin_mobile    com.cafeos.admin    "CafeOS Staff"
bash infrastructure/scripts/flutter-android-setup.sh apps/customer_mobile com.cafeos.customer "CafeOS"
cd apps/admin_mobile && flutter test && flutter run --dart-define=CAFEOS_API_URL=http://10.0.2.2:4000/api/v1
```
The script creates the `android/` folder, adds the internet permission to the main manifest, turns off backup and cleartext HTTP, and raises the minimum Android version to 6.0 (API 23). Release signing arrives in Phase 9. **Status: the script and the debug-APK build ran in GitHub Actions on 2026-11-03 for both apps (green). Release signing is Phase 9.**

### 7.2 Running the web apps (Phase 1B state)

Each app is a Next.js server: `cd apps/<app> && npx next build && npx next start -p <port>` (customer 3000, restaurant admin 3001, super admin 3002) with `CAFEOS_API_URL` set. Put each behind HTTPS (Caddy/Nginx) on its own subdomain. Run **one instance per app** until refresh de-duplication moves to a shared store (SECURITY.md 2.2). Containerising and the reverse-proxy files come in Phase 9.

## 8. Rollback

Images are tagged by commit SHA. Roll back by redeploying the previous tag. Database migrations are forward-only; destructive changes are split into expand/contract steps so the previous version keeps working.

## 9. Operations

Uptime monitoring on `/health/ready`, error tracking (Sentry or similar), log shipping with redaction, disk and memory alerts, monthly dependency updates, monthly restore test.
