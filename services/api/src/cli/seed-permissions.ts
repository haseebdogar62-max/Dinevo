/**
 * Seeds the global permission catalogue from @cafeos/shared-types. Idempotent.
 * Runs as the OWNER database role:  DATABASE_MIGRATION_URL=... pnpm --filter @cafeos/api cli:seed
 */
import { Client } from 'pg';
import { PERMISSIONS } from '@cafeos/shared-types';

export async function seedPermissions(client: Client): Promise<number> {
  for (const p of PERMISSIONS) {
    await client.query(
      `insert into permissions (code, description, scope) values ($1, $2, $3)
       on conflict (code) do update set description = excluded.description, scope = excluded.scope`,
      [p.code, p.description, p.scope],
    );
  }
  return PERMISSIONS.length;
}

async function main(): Promise<void> {
  const url = process.env.DATABASE_MIGRATION_URL;
  if (!url) throw new Error('DATABASE_MIGRATION_URL is required');
  const client = new Client({ connectionString: url });
  await client.connect();
  try {
    console.log(`seeded ${await seedPermissions(client)} permissions`);
  } finally {
    await client.end();
  }
}

if (require.main === module) {
  main().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
