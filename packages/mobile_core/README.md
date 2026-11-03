# cafeos_mobile_core

Shared Flutter package for the two Android apps (`apps/admin_mobile`, `apps/customer_mobile`).

**Status (2026-11-03): verified by CI, not yet by a person on a phone.** On GitHub Actions (run 41679322980): `flutter analyze --fatal-infos` reports no issues, all 51 tests of this package pass, and a debug APK of both apps builds. The first CI run found 3 wrong tests (not wrong app code); they were fixed. What has still not been checked: how it looks and feels on a real Android phone or emulator.

## What is inside

| Folder | Content |
|---|---|
| `lib/src/theme/generated/` | Colours, gradients, action (button) styles, status and module colours, type, spacing, radius, durations, curves, animation catalogue. **Generated** from `packages/design-tokens`; never edit by hand (`pnpm --filter @cafeos/design-tokens generate`) |
| `lib/src/theme/` | `CafeTheme` (light/dark, English/Urdu line height), `CafeColors` theme extension (`context.cafe.text`...), `CafeMotion` (reduced-motion helpers) |
| `lib/src/components/` | `CafeButton` (intent-coloured), `CafeGradientButton`, `CafeTextField`, `CafeOtpField`, `CafeCard`, `StatCard` (count-up), `StatusBadge`, `EmptyState`, `Skeleton` (shimmer), `SuccessCheck`, `FadeSlideIn` |
| `lib/src/auth/` | Real API client (`HttpCafeApi`), response parsing that rejects malformed data, secure token storage, `AuthController` (sign-in, two-step code, single-flight refresh, sign-out, access rules per app) |
| `lib/src/screens/` | Splash, welcome, sign-in, two-step verification, customer registration, offline retry, staff home (real counts), customer home, settings sheet |
| `lib/src/l10n/` | English and Urdu strings (a test fails if a key exists in only one language) |
| `assets/fonts/` | Plus Jakarta Sans and Noto Nastaliq Urdu (SIL OFL 1.1, licences included) |
| `test/` | Token/contrast tests, string tests, component tests, auth controller tests with a scripted fake API, full app-flow widget tests |

## Rules

- No hand-written colours: use `context.cafe`, `CafePalette`, `CafeIntents` (`infrastructure/scripts/check-no-raw-colors.sh` enforces it in CI).
- Every button has an intent and a real action; `onPressed: null` renders the disabled state.
- Every animation goes through `CafeMotion` so the phone's "remove animations" setting is respected.
- No sample data: a value that cannot be loaded is shown as unavailable, never as a made-up number.
- The API address comes from `--dart-define=CAFEOS_API_URL=...`; there is no default.

## Run

```bash
cd packages/mobile_core && flutter pub get && flutter analyze && flutter test
```
