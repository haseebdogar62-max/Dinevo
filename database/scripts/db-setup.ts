/**
 * Create roles + database and apply migrations.
 *   CAFEOS_SUPERUSER_URL   superuser connection (setup only), e.g. postgresql://postgres@127.0.0.1:5433/postgres
 *   CAFEOS_DB_NAME         database name (default: cafeos_dev)
 *   CAFEOS_{OWNER,APP,AUTH,PLATFORM}_PASSWORD  optional role passwords
 */
import { setupDatabase } from '../src/admin';

async function main(): Promise<void> {
  const superuserUrl = process.env.CAFEOS_SUPERUSER_URL;
  if (!superuserUrl) throw new Error('CAFEOS_SUPERUSER_URL is required');
  const dbName = process.env.CAFEOS_DB_NAME ?? 'cafeos_dev';
  const urls = await setupDatabase({
    superuserUrl,
    dbName,
    passwords: {
      owner: process.env.CAFEOS_OWNER_PASSWORD,
      app: process.env.CAFEOS_APP_PASSWORD,
      auth: process.env.CAFEOS_AUTH_PASSWORD,
      platform: process.env.CAFEOS_PLATFORM_PASSWORD,
    },
  });
  const hide = (u: string): string => u.replace(/:[^:@/]+@/, ':***@');
  console.log(`database "${dbName}" is ready`);
  console.log(`  DATABASE_MIGRATION_URL=${hide(urls.owner)}`);
  console.log(`  DATABASE_URL=${hide(urls.app)}`);
  console.log(`  DATABASE_AUTH_URL=${hide(urls.auth)}`);
  console.log(`  DATABASE_PLATFORM_URL=${hide(urls.platform)}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
