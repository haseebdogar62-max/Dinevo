import { defineConfig, devices } from '@playwright/test';

// End-to-end tests for the admin web app against a real Supabase (local, started by the CLI).
// The admin app must be built with VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY first.
export default defineConfig({
  testDir: 'tests/e2e',
  timeout: 60_000,
  expect: { timeout: 10_000 },
  fullyParallel: false,
  workers: 1,
  reporter: [['list']],
  use: {
    ...devices['Desktop Chrome'],
    baseURL: 'http://localhost:4173',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    viewport: { width: 1366, height: 820 },
  },
  webServer: {
    command: 'pnpm --filter @dinevo/admin-web preview --port 4173 --strictPort',
    url: 'http://localhost:4173',
    reuseExistingServer: false,
    timeout: 60_000,
  },
});
