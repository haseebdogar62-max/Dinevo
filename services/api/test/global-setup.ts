import { setupDatabase } from '@cafeos/database';
import { Client } from 'pg';
import { seedPermissions } from '../src/cli/seed-permissions';

/**
 * Creates a fresh PostgreSQL database for the whole test run: roles, migrations, permission seed.
 * Needs a superuser URL (setup only): CAFEOS_SUPERUSER_URL. In the Claude sandbox:
 *   source infrastructure/scripts/sandbox-env.sh && infrastructure/scripts/dev-services.sh start
 */
export default async function globalSetup(): Promise<void> {
  const superuserUrl = process.env.CAFEOS_SUPERUSER_URL;
  if (!superuserUrl) {
    throw new Error(
      'CAFEOS_SUPERUSER_URL is required to run the API tests (PostgreSQL 16 superuser URL, used only for test setup)',
    );
  }
  // Random role passwords: works on servers with password authentication (CI) as well as trust-auth dev servers.
  const urls = await setupDatabase({
    superuserUrl,
    dbName: 'cafeos_test',
    dropIfExists: true,
    ephemeralPasswords: true,
  });
  const owner = new Client({ connectionString: urls.owner });
  await owner.connect();
  try {
    await seedPermissions(owner);
  } finally {
    await owner.end();
  }

  process.env.TEST_DB_SUPERUSER_URL = urls.superuser;
  process.env.TEST_DB_OWNER_URL = urls.owner;
  process.env.TEST_DB_APP_URL = urls.app;
  process.env.TEST_DB_AUTH_URL = urls.auth;
  process.env.TEST_DB_PLATFORM_URL = urls.platform;
  process.env.DATABASE_URL = urls.app;
  process.env.DATABASE_AUTH_URL = urls.auth;
  process.env.DATABASE_PLATFORM_URL = urls.platform;
  process.env.NODE_ENV = 'test';
  process.env.LOG_LEVEL = 'silent';
  // Cheap hashing for tests only (the production default is 19 MiB, 2 iterations).
  process.env.ARGON2_MEMORY_KIB = '1024';
  process.env.ARGON2_TIME_COST = '1';
  process.env.ARGON2_PARALLELISM = '1';
}
