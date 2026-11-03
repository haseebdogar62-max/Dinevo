/**
 * Database administration helpers: role bootstrap, database creation, migration runner.
 * Used by the CLI scripts, by the API test setup, and by CI. Never imported by request-handling code.
 *
 * The migration runner applies the SQL files in prisma/migrations and records them in Prisma's own
 * "_prisma_migrations" table (same layout and SHA-256 checksum), so `prisma migrate deploy` on a
 * normal machine or in CI recognises them as already applied.
 */
import { Client } from 'pg';
import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';

export const DB_ROLES = {
  owner: 'cafeos_owner',
  app: 'cafeos_app',
  auth: 'cafeos_auth',
  platform: 'cafeos_platform',
} as const;
export type DbRole = keyof typeof DB_ROLES;

export interface DatabaseUrls {
  superuser: string;
  owner: string;
  app: string;
  auth: string;
  platform: string;
}

const IDENTIFIER = /^[a-z][a-z0-9_]{0,62}$/;

/** Build a connection URL for another role/database based on a base URL. */
export function roleUrl(baseUrl: string, user: string, dbName: string, password?: string): string {
  const u = new URL(baseUrl);
  u.username = user;
  u.password = password ?? '';
  u.pathname = `/${dbName}`;
  return u.toString();
}

function findPackageRoot(): string {
  let dir = __dirname;
  for (let i = 0; i < 6; i++) {
    const pkg = join(dir, 'package.json');
    if (existsSync(pkg) && JSON.parse(readFileSync(pkg, 'utf8')).name === '@cafeos/database')
      return dir;
    dir = dirname(dir);
  }
  throw new Error('Could not locate the @cafeos/database package root');
}

export interface SetupOptions {
  /** Superuser URL pointing at any database (usually "postgres"). Used only for setup. */
  superuserUrl: string;
  dbName: string;
  passwords?: Partial<Record<DbRole, string>>;
  /**
   * Give every role without an explicit password a random one and put it in the returned URLs.
   * Needed for throw-away databases (tests, CI drift check) on a server that uses password
   * authentication, such as the PostgreSQL service container in CI. Not for long-lived databases:
   * roles are shared by the whole PostgreSQL server, so this replaces their passwords.
   */
  ephemeralPasswords?: boolean;
  dropIfExists?: boolean;
}

/** Create roles and the database, apply grants, run all migrations. Returns the per-role URLs. */
export async function setupDatabase(opts: SetupOptions): Promise<DatabaseUrls> {
  if (!IDENTIFIER.test(opts.dbName)) throw new Error(`Invalid database name: ${opts.dbName}`);
  const root = findPackageRoot();
  const rolesSql = readFileSync(join(root, 'bootstrap', '01_roles.sql'), 'utf8');

  const passwords: Partial<Record<DbRole, string>> = { ...(opts.passwords ?? {}) };
  if (opts.ephemeralPasswords) {
    for (const role of Object.keys(DB_ROLES) as DbRole[]) {
      passwords[role] ||= randomBytes(18).toString('hex');
    }
  }

  const admin = new Client({ connectionString: opts.superuserUrl });
  await admin.connect();
  try {
    await admin.query(rolesSql);
    for (const [role, password] of Object.entries(passwords)) {
      if (!password) continue;
      const name = DB_ROLES[role as DbRole];
      const { rows } = await admin.query<{ q: string }>(
        `select format('alter role %I password %L', $1::text, $2::text) as q`,
        [name, password],
      );
      await admin.query(rows[0]!.q);
    }
    if (opts.dropIfExists)
      await admin.query(`drop database if exists "${opts.dbName}" with (force)`);
    const exists = await admin.query('select 1 from pg_database where datname = $1', [opts.dbName]);
    if (exists.rowCount === 0) {
      await admin.query(
        `create database "${opts.dbName}" owner cafeos_owner encoding 'UTF8' template template0`,
      );
    }
  } finally {
    await admin.end();
  }

  const dbSuperUrl = new URL(opts.superuserUrl);
  dbSuperUrl.pathname = `/${opts.dbName}`;
  const dbAdmin = new Client({ connectionString: dbSuperUrl.toString() });
  await dbAdmin.connect();
  try {
    await dbAdmin.query(`revoke all on database "${opts.dbName}" from public`);
    await dbAdmin.query(
      `grant connect on database "${opts.dbName}" to cafeos_app, cafeos_auth, cafeos_platform`,
    );
    await dbAdmin.query('revoke all on schema public from public');
    await dbAdmin.query('grant all on schema public to cafeos_owner');
    await dbAdmin.query('grant usage on schema public to cafeos_app, cafeos_auth, cafeos_platform');
  } finally {
    await dbAdmin.end();
  }

  const urls: DatabaseUrls = {
    superuser: dbSuperUrl.toString(),
    owner: roleUrl(opts.superuserUrl, DB_ROLES.owner, opts.dbName, passwords.owner),
    app: roleUrl(opts.superuserUrl, DB_ROLES.app, opts.dbName, passwords.app),
    auth: roleUrl(opts.superuserUrl, DB_ROLES.auth, opts.dbName, passwords.auth),
    platform: roleUrl(opts.superuserUrl, DB_ROLES.platform, opts.dbName, passwords.platform),
  };
  await runMigrations(urls.owner);
  return urls;
}

/** Apply pending SQL migrations as the owner role. Returns the names applied in this run. */
export async function runMigrations(
  ownerUrl: string,
  dir: string = join(findPackageRoot(), 'prisma', 'migrations'),
): Promise<string[]> {
  const client = new Client({ connectionString: ownerUrl });
  await client.connect();
  const applied: string[] = [];
  try {
    await client.query(`
      create table if not exists "_prisma_migrations" (
        id                  varchar(36) primary key not null,
        checksum            varchar(64) not null,
        finished_at         timestamptz,
        migration_name      varchar(255) not null,
        logs                text,
        rolled_back_at      timestamptz,
        started_at          timestamptz not null default now(),
        applied_steps_count integer not null default 0
      )`);
    const done = new Map<string, string>();
    const rows = await client.query<{ migration_name: string; checksum: string }>(
      'select migration_name, checksum from "_prisma_migrations" where finished_at is not null and rolled_back_at is null',
    );
    for (const r of rows.rows) done.set(r.migration_name, r.checksum);

    const names = readdirSync(dir)
      .filter(
        (n) => statSync(join(dir, n)).isDirectory() && existsSync(join(dir, n, 'migration.sql')),
      )
      .sort();
    for (const name of names) {
      const sql = readFileSync(join(dir, name, 'migration.sql'), 'utf8');
      const checksum = createHash('sha256').update(sql).digest('hex');
      const recorded = done.get(name);
      if (recorded !== undefined) {
        if (recorded !== checksum) {
          throw new Error(
            `Migration ${name} was modified after it was applied (checksum mismatch)`,
          );
        }
        continue;
      }
      await client.query('begin');
      try {
        await client.query(sql);
        await client.query(
          'insert into "_prisma_migrations" (id, checksum, finished_at, migration_name, applied_steps_count) values ($1, $2, now(), $3, 1)',
          [randomUUID(), checksum, name],
        );
        await client.query('commit');
      } catch (err) {
        await client.query('rollback');
        throw new Error(`Migration ${name} failed: ${(err as Error).message}`);
      }
      applied.push(name);
    }
  } finally {
    await client.end();
  }
  return applied;
}
