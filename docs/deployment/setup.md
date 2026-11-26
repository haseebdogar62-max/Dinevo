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

## 2. Backend (Supabase) on Windows

The admin app needs a Supabase database. Pick ONE:

**A. Free Supabase cloud project (easiest, no Docker)**

1. Create a free project at https://supabase.com (free plan limits apply; see their pricing page).
2. Install the CLI once: `npm install -g supabase` (or use `npx supabase ...`).
3. Link and upload the database schema:
   ```powershell
   npx supabase login
   npx supabase link --workdir backend --project-ref YOUR_PROJECT_REF
   npx supabase db push --workdir backend
   ```
   (The demo seed is NOT pushed to the cloud: it contains demo passwords.)
4. Dashboard → Authentication → URL configuration: set Site URL to `http://localhost:5173` while developing.
5. Dashboard → Project Settings → API: copy the Project URL and the **anon / public** key.

**B. Local Supabase on your PC (fully offline, needs Docker Desktop)**

```powershell
npx supabase start --workdir backend     # first run downloads images (several GB)
npx supabase status --workdir backend    # shows API URL and anon key
npx supabase db reset --workdir backend  # re-creates the database with demo data
```

Demo logins after `db reset`: `owner@dinevo.local` and `cashier@dinevo.local`, password `Dinevo@12345`.

**Then connect the admin app**

```powershell
copy apps\admin-web\.env.example apps\admin-web\.env
notepad apps\admin-web\.env        # paste URL and anon key
pnpm dev:admin
```

Never put the `service_role` key in `.env` of an app. The app refuses to start with it.

## 3. Database tests (no Docker needed)

```powershell
pnpm test:db      # 26 tests on a built-in Postgres
pnpm db:types     # after changing a migration: regenerate TypeScript types
```

## 4. Commands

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

## 5. GitHub Actions (optional)

`.github/workflows/ci.yml` runs on every push to the `dinevo` branch:

- **Web** - format, lint, type-check, tests, both builds.
- **Windows desktop** - Rust tests and the Tauri installer (downloadable artifact).
- **Android** - `flutter analyze`, `flutter test`, debug APK (downloadable artifact).
- **Real Supabase** - starts local Supabase, runs the database tests on it, then browser end-to-end tests.

## 6. Deployment modes

1. Free-tier cloud: static hosting for the web apps + Supabase free plan, within their published limits.
2. Self-hosted: web apps behind any static server + self-hosted Supabase (Docker).
3. Local-only: desktop app with local SQLite, no internet.

The web apps are single-page apps: the host must serve `index.html` for unknown paths.
