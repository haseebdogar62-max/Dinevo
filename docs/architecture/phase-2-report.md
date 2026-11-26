# Phase 2 completion report - Accounts, restaurants and menu

**Result: all acceptance checks pass** (local + CI on branch `dinevo`, 2026-11-27).

## Implemented

- **Solid colours only.** Every gradient removed (web CSS, buttons, sidebar, favicons, desktop
  icons, Flutter hero). `pnpm check:gradients` fails the build if one comes back.
- **Database (Supabase/PostgreSQL)**: profiles, roles, permissions, restaurants, branches,
  memberships, audit log, categories, products, sizes (variants), add-ons. Money `numeric(12,2)`.
- **Security in the database**: Row Level Security on all 12 tables, column-level grants, tenant
  isolation with composite foreign keys, immutable tenant id, role ranks, last-owner protection,
  suspended restaurants become read-only, audit log of every change.
- **Admin web**: sign up, sign in, forgot / reset password, restaurant onboarding (with main
  branch), restaurant switcher, sign out; Menu with Products and Categories tabs, server-side
  search and pagination, category filter, add / edit / delete, sizes with default, add-ons,
  instant availability switch, permission-aware screens (cashier = read-only); Overview shows
  live menu numbers. English/Urdu, light/dark, keyboard: Ctrl+S save, Ctrl+N / Alt+N new, Esc close.
- **Developer tools**: `pnpm test:db` (no Docker), `pnpm db:types` (types from SQL), development
  seed with demo accounts, local Supabase config, Windows setup guide.
- **Android**: migrated to `package:material_ui` (Flutter 3.50 deprecates `flutter/material.dart`),
  Android Gradle Plugin 9.1.1.

## Verification

| Check                                                                                                                                                                              | Where              | Result                                  |
| ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------ | --------------------------------------- |
| Tokens, DB types, no-gradients, format, lint, type-check                                                                                                                           | local + CI         | pass (1 lint warning, see below)        |
| Unit, component and database tests                                                                                                                                                 | local + CI         | 73 / 73                                 |
| Database tests on real PostgreSQL 16                                                                                                                                               | local              | 25 / 25, seed loads                     |
| Database tests on real Supabase Postgres                                                                                                                                           | CI                 | 39 / 39 (1 seed test skipped by design) |
| `supabase db lint`                                                                                                                                                                 | CI                 | No schema errors found                  |
| Browser end-to-end on real Supabase (signup → restaurant → menu CRUD → reload → search → delete rules → Urdu; isolation between two restaurants; demo owner and read-only cashier) | CI, Chromium       | 3 / 3                                   |
| Visual check (light, dark + Urdu RTL, dialog, cashier view)                                                                                                                        | CI screenshots     | reviewed                                |
| Windows desktop installer (Tauri 2) + Rust test                                                                                                                                    | CI Windows         | pass                                    |
| Flutter analyze / tests / debug APK                                                                                                                                                | CI, Flutter 3.50.1 | no issues / 3 of 3 / APK built          |

## Not verified

- Nothing was run on the owner's own Windows PC or an Android phone.
- E-mails (sign-up confirmation, password reset) were not delivered end-to-end: local Supabase has
  confirmations off. The screens and calls exist; test them on the cloud project.
- The desktop app was built but not opened against a live backend.

## Known issues

- Browsers reserve Ctrl+N, so the web app also accepts Alt+N (Ctrl+N works in the desktop app).
- Admin web main JavaScript file is about 1 MB (roughly 300 KB compressed); further splitting is planned.
- One lint warning: React Compiler skips optimising the TanStack Table component (harmless).
- Product images, branch management screens and team invitations are not built yet.
- The customer web and Android apps are not connected to the backend yet.

## Security

See `docs/security/threat-model.md` (threats, controls, release checklist).

## Needed for Phase 3

- Approval of Phase 2.
- Choice of backend for your PC: free Supabase cloud project, or local Supabase with Docker Desktop
  (steps in `docs/deployment/setup.md`).
- Suggested next slice: POS and orders (cart, discounts, tax, payments recorded manually, receipts),
  then offline sync in the phase after.
