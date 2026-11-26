/**
 * Database test harness.
 *
 * Default: an in-process PostgreSQL (PGlite) with a small Supabase stand-in plus every
 * migration - nothing to install, works the same on Windows.
 * With DINEVO_TEST_DATABASE_URL set: connects to a real Postgres/Supabase database that
 * already has the migrations applied (for example after "supabase db reset").
 *
 * Every test runs inside a transaction that is rolled back, so tests never leave data behind.
 */
import { randomUUID } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = fileURLToPath(new URL('.', import.meta.url));
const supabaseDir = join(here, '..', '..', 'supabase');

interface Raw {
  query: (sql: string, params?: unknown[]) => Promise<{ rows: unknown[] }>;
  exec: (sql: string) => Promise<void>;
  close: () => Promise<void>;
}

export interface DbError {
  code: string | undefined;
  message: string;
}

export type Actor = { kind: 'admin' } | { kind: 'anon' } | { kind: 'user'; id: string };

export const migrationFiles = (): string[] =>
  readdirSync(join(supabaseDir, 'migrations'))
    .filter((name) => name.endsWith('.sql'))
    .sort();

const readMigration = (name: string): string =>
  readFileSync(join(supabaseDir, 'migrations', name), 'utf8');

export const readSeed = (): string => readFileSync(join(supabaseDir, 'seed', 'seed.sql'), 'utf8');

async function openPglite(): Promise<Raw> {
  const { PGlite } = await import('@electric-sql/pglite');
  const { pgcrypto } = await import('@electric-sql/pglite/contrib/pgcrypto');
  const db = await PGlite.create({ extensions: { pgcrypto } });
  await db.exec(readFileSync(join(here, 'supabase-shim.sql'), 'utf8'));
  await db.exec('create extension pgcrypto schema extensions;');
  for (const file of migrationFiles()) {
    try {
      await db.exec(readMigration(file));
    } catch (error) {
      throw new Error(`Migration ${file} failed: ${String(error)}`, { cause: error });
    }
  }
  return {
    query: async (sql, params) => ({ rows: (await db.query(sql, params)).rows }),
    exec: async (sql) => {
      await db.exec(sql);
    },
    close: () => db.close(),
  };
}

async function openPostgres(url: string): Promise<Raw> {
  const { default: pg } = await import('pg');
  const client = new pg.Client({ connectionString: url });
  await client.connect();
  return {
    query: async (sql, params) => ({ rows: (await client.query(sql, params)).rows as unknown[] }),
    exec: async (sql) => {
      await client.query(sql);
    },
    close: () => client.end(),
  };
}

export const usingRealDatabase = Boolean(process.env.DINEVO_TEST_DATABASE_URL);

export async function openTestDb(): Promise<TestDb> {
  const url = process.env.DINEVO_TEST_DATABASE_URL;
  return new TestDb(url ? await openPostgres(url) : await openPglite());
}

export class TestDb {
  constructor(private readonly raw: Raw) {}

  /** Runs `fn` inside a transaction that is always rolled back. */
  async tx(fn: (t: Tx) => Promise<void>): Promise<void> {
    await this.raw.exec('begin');
    try {
      await fn(new Tx(this.raw));
    } finally {
      await this.raw.exec('rollback');
    }
  }

  close(): Promise<void> {
    return this.raw.close();
  }
}

export class Tx {
  private actor: Actor = { kind: 'admin' };
  private savepoint = 0;

  constructor(private readonly raw: Raw) {}

  async q<T = Record<string, unknown>>(sql: string, params: unknown[] = []): Promise<T[]> {
    return (await this.raw.query(sql, params)).rows as T[];
  }

  /** Runs several statements at once (no parameters). */
  async exec(sql: string): Promise<void> {
    await this.raw.exec(sql);
  }

  async one<T = Record<string, unknown>>(sql: string, params: unknown[] = []): Promise<T> {
    const rows = await this.q<T>(sql, params);
    if (rows.length !== 1) throw new Error(`Expected 1 row, got ${rows.length}: ${sql}`);
    return rows[0] as T;
  }

  /** Switches who the following queries run as (like a signed-in user calling the API). */
  async as(actor: Actor): Promise<void> {
    this.actor = actor;
    await this.raw.exec('reset role');
    if (actor.kind === 'admin') {
      await this.raw.query(
        "select set_config('request.jwt.claims', '', true), set_config('request.jwt.claim.sub', '', true)",
      );
      return;
    }
    const claims =
      actor.kind === 'anon' ? { role: 'anon' } : { role: 'authenticated', sub: actor.id };
    await this.raw.query(
      "select set_config('request.jwt.claims', $1, true), set_config('request.jwt.claim.sub', $2, true)",
      [JSON.stringify(claims), actor.kind === 'user' ? actor.id : ''],
    );
    await this.raw.exec(`set local role ${actor.kind === 'anon' ? 'anon' : 'authenticated'}`);
  }

  async asUser(id: string): Promise<void> {
    await this.as({ kind: 'user', id });
  }

  /** Creates an auth user (the profile is created by the database trigger). */
  async createUser(name = 'Test User'): Promise<string> {
    const previous = this.actor;
    await this.as({ kind: 'admin' });
    const id = randomUUID();
    await this.q(
      'insert into auth.users (id, email, raw_user_meta_data) values ($1, $2, $3::jsonb)',
      [id, `${id}@test.dinevo.local`, JSON.stringify({ full_name: name })],
    );
    await this.as(previous);
    return id;
  }

  /** Creates a restaurant owned by `ownerId` through the real create_restaurant function. */
  async createRestaurant(ownerId: string, name = 'Test Restaurant'): Promise<string> {
    const previous = this.actor;
    await this.asUser(ownerId);
    const slug = `r-${randomUUID().slice(0, 8)}`;
    const row = await this.one<{ id: string }>('select id from public.create_restaurant($1, $2)', [
      name,
      slug,
    ]);
    await this.as(previous);
    return row.id;
  }

  /** Adds a member directly (as admin), for setting up role scenarios. */
  async addMember(restaurantId: string, userId: string, role: string): Promise<void> {
    const previous = this.actor;
    await this.as({ kind: 'admin' });
    await this.q(
      'insert into public.restaurant_members (restaurant_id, user_id, role_key) values ($1, $2, $3)',
      [restaurantId, userId, role],
    );
    await this.as(previous);
  }

  /** Runs a statement that must fail; returns the error. The transaction stays usable. */
  async fails(sql: string, params: unknown[] = []): Promise<DbError> {
    const name = `sp_${++this.savepoint}`;
    await this.raw.exec(`savepoint ${name}`);
    try {
      await this.raw.query(sql, params);
    } catch (error) {
      await this.raw.exec(`rollback to savepoint ${name}`);
      const e = error as { code?: string; message?: string };
      return { code: e.code, message: e.message ?? String(error) };
    }
    await this.raw.exec(`release savepoint ${name}`);
    throw new Error(`Expected this statement to fail, but it succeeded: ${sql}`);
  }
}
