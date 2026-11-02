/**
 * Writes the OpenAPI document of the running application to docs/openapi.json.
 * It does not connect to the database (placeholders are used when no DATABASE_* variables are set).
 *   pnpm --filter @cafeos/api build && pnpm --filter @cafeos/api openapi
 */
import 'reflect-metadata';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { buildOpenApiDocument, createApp } from '../app.factory';

async function main(): Promise<void> {
  const placeholder = 'postgresql://placeholder@localhost:5432/placeholder';
  const { app } = await createApp({
    ...process.env,
    DATABASE_URL: process.env.DATABASE_URL ?? placeholder,
    DATABASE_AUTH_URL: process.env.DATABASE_AUTH_URL ?? placeholder,
    DATABASE_PLATFORM_URL: process.env.DATABASE_PLATFORM_URL ?? placeholder,
    LOG_LEVEL: 'silent',
  });
  const out = resolve(process.argv[2] ?? resolve(__dirname, '../../../../docs/openapi.json'));
  mkdirSync(dirname(out), { recursive: true });
  writeFileSync(out, JSON.stringify(buildOpenApiDocument(app), null, 2) + '\n');
  console.log(`OpenAPI document written to ${out}`);
  // The application was created but never initialised (no database connection), so there is nothing to close.
  void app;
  process.exit(0);
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
