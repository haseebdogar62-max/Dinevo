import { defineConfig, devices } from '@playwright/test';
import { ENV } from './support/env';

/**
 * The three Next.js apps and the API must already be running (infrastructure/scripts/e2e-up.sh does it).
 * Tests run against production builds of the apps and the real API with a real database.
 */
export default defineConfig({
  testDir: './tests',
  globalSetup: './global-setup.ts',
  timeout: 60_000,
  expect: { timeout: 10_000, toHaveScreenshot: { maxDiffPixelRatio: 0.01 } },
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: [['list'], ['json', { outputFile: 'test-results/results.json' }]],
  use: { trace: 'retain-on-failure', screenshot: 'only-on-failure', ignoreHTTPSErrors: true },
  projects: [
    {
      name: 'desktop',
      use: { ...devices['Desktop Chrome'], viewport: { width: 1280, height: 860 } },
      testIgnore: /visual\//,
    },
    { name: 'visual', testMatch: /visual\/.*\.spec\.ts/, use: { ...devices['Desktop Chrome'] } },
  ],
  metadata: { apps: ENV.apps },
});
