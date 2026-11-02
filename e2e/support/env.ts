import { resolve } from 'node:path';

const dbName = process.env.CAFEOS_DB_NAME ?? 'cafeos_e2e';

export const ENV = {
  api: process.env.CAFEOS_API_URL ?? 'http://127.0.0.1:4000/api/v1',
  apiDir: resolve(__dirname, '../../services/api'),
  apiEnvFile: process.env.CAFEOS_API_ENV_FILE ?? '/tmp/cafeos-dev/api.env',
  dbName,
  /** Superuser connection to the test database. Used ONLY to prepare fixtures a real user would get by email. */
  dbUrl: (
    process.env.CAFEOS_SUPERUSER_URL ?? 'postgresql://postgres@127.0.0.1:5433/postgres'
  ).replace(/\/[^/]*$/, `/${dbName}`),
  apps: {
    customer: process.env.CUSTOMER_URL ?? 'http://localhost:3000',
    admin: process.env.ADMIN_URL ?? 'http://localhost:3001',
    super: process.env.SUPER_URL ?? 'http://localhost:3002',
  },
};

export const PASSWORD = 'Correct-Horse-Battery-9';
export const NEW_PASSWORD = 'Another-Strong-Passphrase-7';
