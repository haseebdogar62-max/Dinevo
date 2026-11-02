import { defineConfig } from 'prisma/config';

// The migration connection uses the owner role. The runtime API never receives this URL.
export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: { path: 'prisma/migrations' },
  datasource: {
    url:
      process.env.DATABASE_MIGRATION_URL ?? 'postgresql://cafeos_owner@127.0.0.1:5432/cafeos_dev',
  },
});
