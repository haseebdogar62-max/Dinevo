import { defineConfig } from 'vitest/config';

export default defineConfig({
  define: { __APP_VERSION__: JSON.stringify('0.0.0-test') },
  test: {
    environment: 'jsdom',
    globals: false,
    setupFiles: ['./tests/setup.ts'],
    include: ['packages/**/*.test.{ts,tsx}', 'apps/*-web/src/**/*.test.{ts,tsx}'],
  },
});
