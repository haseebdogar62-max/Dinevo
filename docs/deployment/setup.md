# Setup guide

## 1. Tools

| Tool           | Version    | Needed for            |
| -------------- | ---------- | --------------------- |
| Node.js        | 22 LTS     | everything web        |
| pnpm           | 10+        | `npm i -g pnpm`       |
| Git            | any recent | everything            |
| Rust           | stable     | Windows desktop app   |
| Flutter        | stable     | Android app           |
| Android Studio | current    | Android SDK, emulator |

Windows desktop builds also need Microsoft C++ Build Tools ("Desktop development with C++") and
WebView2 (already present on Windows 10/11). See https://tauri.app/start/prerequisites/.

### Windows quick check

```powershell
powershell -ExecutionPolicy Bypass -File scripts\check-windows.ps1
```

It lists which tools are installed and the install command for each missing one.

## 2. Commands

| Command              | What it does                                                                    |
| -------------------- | ------------------------------------------------------------------------------- |
| `pnpm install`       | Install all JavaScript dependencies                                             |
| `pnpm dev:admin`     | Admin web on http://localhost:5173                                              |
| `pnpm dev:customer`  | Customer web on http://localhost:5174                                           |
| `pnpm dev:desktop`   | Desktop app in development mode                                                 |
| `pnpm build`         | Production build of both web apps                                               |
| `pnpm build:desktop` | Windows installer in `apps/admin-desktop/src-tauri/target/release/bundle/nsis/` |
| `pnpm tokens:build`  | Regenerate CSS/TS/Dart after editing `tokens.json`                              |
| `pnpm verify`        | Every web check in one go                                                       |
| `pnpm format`        | Format with Prettier                                                            |

## 3. GitHub Actions

`.github/workflows/ci.yml` runs on every push to the `dinevo` branch:

- **Web** - format, lint, type-check, tests, both builds.
- **Windows desktop** - Rust tests and the Tauri installer (downloadable artifact).
- **Android** - `flutter analyze`, `flutter test`, debug APK (downloadable artifact).

## 4. Deployment modes (planned, configured in later phases)

1. Free-tier cloud: static hosting for the web apps + Supabase free plan, within their published limits.
2. Self-hosted: web apps behind any static server + self-hosted Supabase (Docker).
3. Local-only: desktop app with local SQLite, no internet.

The web apps are single-page apps: the host must serve `index.html` for unknown paths.
