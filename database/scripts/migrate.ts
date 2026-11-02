/** Apply pending migrations as the owner role: DATABASE_MIGRATION_URL=... pnpm --filter @cafeos/database migrate */
import { runMigrations } from '../src/admin';

async function main(): Promise<void> {
  const url = process.env.DATABASE_MIGRATION_URL;
  if (!url) throw new Error('DATABASE_MIGRATION_URL is required');
  const applied = await runMigrations(url);
  console.log(applied.length === 0 ? 'no pending migrations' : `applied: ${applied.join(', ')}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
