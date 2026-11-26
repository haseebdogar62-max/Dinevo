# Dinevo

Restaurant and cafe management ecosystem: customer Android app, customer website, and a restaurant
admin platform (browser + installable Windows app). English and Urdu, light and dark, offline-first.

> **Status: Phase 2.** Accounts, restaurants, team roles and menu management on Supabase with
> Row Level Security. Solid colours only (no gradients, enforced by `pnpm check:gradients`).
> This branch (`dinevo`) is a fresh start on a new stack. The earlier Next.js/NestJS work is
> untouched on `main`.

## Apps

| Folder                  | What                           | Stack                                 |
| ----------------------- | ------------------------------ | ------------------------------------- |
| `apps/admin-web`        | Restaurant admin (browser)     | React, TypeScript, Vite, Tailwind CSS |
| `apps/admin-desktop`    | Restaurant admin (Windows EXE) | Tauri 2 + Rust, loads `admin-web`     |
| `apps/customer-web`     | Customer website               | React, TypeScript, Vite, Tailwind CSS |
| `apps/customer-android` | Customer Android app           | Flutter, Dart, Riverpod, GoRouter     |

## Shared packages

| Package                  | Purpose                                                                 |
| ------------------------ | ----------------------------------------------------------------------- |
| `packages/design-tokens` | `tokens.json` is the single source. Generates CSS, TypeScript and Dart. |
| `packages/ui`            | Shared React components: buttons, glass cards, theme/language controls. |
| `packages/shared-types`  | Types used by every TypeScript app.                                     |
| `packages/validation`    | Zod schemas (stored preferences are validated before use).              |
| `packages/api-contracts` | Contracts between apps (currently the desktop runtime command).         |

`backend/supabase`: SQL migrations, development seed, local Supabase config. See [docs/database/schema.md](docs/database/schema.md).

## Quick start

Requirements: Node.js 22+, pnpm 10+. For desktop: Rust (stable) and, on Windows, WebView2 +
"Desktop development with C++" build tools. For Android: Flutter (stable) and Android Studio.
Full steps: [docs/deployment/setup.md](docs/deployment/setup.md).

```bash
pnpm install
pnpm dev:admin        # http://localhost:5173
pnpm dev:customer     # http://localhost:5174
pnpm dev:desktop      # Windows desktop app (needs Rust)
pnpm test:db          # database + security tests (no Docker needed)
pnpm verify           # everything: tokens, db types, no-gradients, format, lint, types, tests, builds
pnpm build:desktop    # Windows installer (.exe)
```

Android:

```bash
cd apps/customer-android
flutter pub get && flutter analyze && flutter test
flutter run            # or: flutter build apk --debug
```

## Rules for this repository

- One phase at a time; a phase is complete only after its checks have actually been run.
- No fake screens or dead buttons. If something is on screen, it works.
- TypeScript stays strict. Colours and sizes come from `tokens.json`, never hard-coded.
- No paid service is required for core functionality. No payment gateway APIs.
- Solid colours only. No gradients anywhere.
- Secrets never go into the repository or into frontend/mobile code.

More: [architecture](docs/architecture/overview.md) · [setup](docs/deployment/setup.md) ·
[database](docs/database/schema.md) · [security](docs/security/threat-model.md) ·
[Phase 1 report](docs/architecture/phase-1-report.md) · [Phase 2 report](docs/architecture/phase-2-report.md)
