/**
 * CI drift check: apply the SQL migrations to a scratch database with the project runner, then ask
 * Prisma whether schema.prisma describes the same database. Needs the Prisma schema engine, so it runs
 * in CI or on a normal machine (it is NOT runnable in the restricted Claude sandbox).
 *   CAFEOS_SUPERUSER_URL=postgresql://postgres:postgres@localhost:5432/postgres pnpm --filter @cafeos/database drift-check
 */
import { execFileSync } from 'node:child_process';
import { setupDatabase } from '../src/admin';

async function main(): Promise<void> {
  const superuserUrl = process.env.CAFEOS_SUPERUSER_URL;
  if (!superuserUrl) throw new Error('CAFEOS_SUPERUSER_URL is required');
  const urls = await setupDatabase({
    superuserUrl,
    dbName: 'cafeos_drift',
    dropIfExists: true,
    ephemeralPasswords: true, // the CI PostgreSQL uses password authentication
  });
  try {
    execFileSync(
      'pnpm',
      [
        'exec',
        'prisma',
        'migrate',
        'diff',
        '--from-config-datasource',
        '--to-schema',
        'prisma/schema.prisma',
        '--exit-code',
      ],
      { stdio: 'inherit', env: { ...process.env, DATABASE_MIGRATION_URL: urls.owner } },
    );
    console.log('drift-check: schema.prisma matches the migrations');
  } catch {
    console.error('drift-check: schema.prisma and the migrations differ (see diff above)');
    process.exit(2);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
