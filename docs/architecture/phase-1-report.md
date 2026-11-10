# Phase 1 completion report - Foundation

**Result: all acceptance checks pass** (CI run 42763030797 on branch `dinevo`, 2026-11-10).

## Implemented

- pnpm monorepo with strict TypeScript, ESLint (type-checked), Prettier, Vitest.
- Design tokens: one `tokens.json` generating CSS (Tailwind 4 theme), TypeScript and Dart.
- Shared UI: colour-coded action buttons, glass cards, theme / language / animation controls.
- Admin web: collapsible sidebar, Overview, Design system, Settings, 404; page transitions.
- Customer web: responsive home, SEO metadata, structured data, skip link.
- Windows desktop: Tauri 2 shell around admin web with one Rust command (`get_runtime_info`).
- Android: Flutter app with Riverpod + GoRouter, Home and Settings screens.
- Everywhere: light/dark themes, English/Urdu with right-to-left layout, reduced-motion setting.
- GitHub Actions pipeline for web, Windows and Android.

## Verification

| Check                                              | Where                  | Result                                |
| -------------------------------------------------- | ---------------------- | ------------------------------------- |
| Format, lint, type-check                           | local + CI             | pass                                  |
| Web tests (Vitest)                                 | local + CI             | 21 of 21 pass                         |
| Admin web + customer web builds                    | local + CI             | pass                                  |
| Browser check (light, dark, Urdu RTL, 390px phone) | local, headless Chrome | no console errors, no sideways scroll |
| Rust test + Tauri Windows installer                | CI (Windows)           | 1 of 1 pass, NSIS bundle built        |
| `flutter analyze`                                  | CI                     | no issues                             |
| `flutter test`                                     | CI                     | 3 of 3 pass                           |
| `flutter build apk --debug`                        | CI (Flutter 3.47.9)    | APK built                             |

## Not verified

- The Windows installer and the APK were built but not installed and opened on a real device.
- Nothing was run on the owner's own PC; local tool versions there are unknown.

## Known issues

- Admin web JavaScript bundle is about 590 kB (190 kB gzipped); route-level code splitting is due when modules are added.
- ESLint 9 and jest-dom 6 are one major version behind latest; upgrade is a separate task.
- shadcn CLI was not used (registry unreachable from the build environment); components follow its pattern by hand.
- Android preferences are in memory only until the local database arrives in Phase 2.
- Bluetooth/USB printing, SQLite, sync, auth and all business modules are not started (by design).

## Security

See `docs/security/phase-1.md`.

## Needed for Phase 2

- Approval of Phase 1.
- A Supabase project (free plan or self-hosted) - URL and anon key supplied as environment values, never committed.
- Decision on the first vertical slice (suggested: auth + restaurant + menu, end to end).
