/** @vitest-environment node */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { openTestDb, type TestDb } from './harness';

let db: TestDb;
beforeAll(async () => {
  db = await openTestDb();
});
afterAll(async () => {
  await db.close();
});

const expectedTables = [
  'audit_logs',
  'branches',
  'categories',
  'permissions',
  'product_addons',
  'product_variants',
  'products',
  'profiles',
  'restaurant_members',
  'restaurants',
  'role_permissions',
  'roles',
];

describe('schema', () => {
  it('creates every expected table in public', async () => {
    await db.tx(async (t) => {
      const rows = await t.q<{ relname: string }>(
        "select c.relname from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'public' and c.relkind = 'r' order by 1",
      );
      expect(rows.map((r) => r.relname)).toEqual(expectedTables);
    });
  });

  it('has Row Level Security switched on for every public table', async () => {
    await db.tx(async (t) => {
      const rows = await t.q<{ relname: string }>(
        "select c.relname from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'public' and c.relkind = 'r' and not c.relrowsecurity",
      );
      expect(rows).toEqual([]);
    });
  });

  it('stores money as numeric(12,2)', async () => {
    await db.tx(async (t) => {
      const rows = await t.q<{
        table_name: string;
        numeric_precision: number;
        numeric_scale: number;
      }>(
        "select table_name, numeric_precision, numeric_scale from information_schema.columns where table_schema = 'public' and column_name = 'price' order by 1",
      );
      expect(rows.map((r) => r.table_name)).toEqual([
        'product_addons',
        'product_variants',
        'products',
      ]);
      for (const row of rows) {
        expect([row.numeric_precision, row.numeric_scale]).toEqual([12, 2]);
      }
    });
  });

  it('does not let anonymous visitors call privileged functions', async () => {
    await db.tx(async (t) => {
      await t.as({ kind: 'anon' });
      const error = await t.fails("select public.create_restaurant('Hack', 'hack-slug')");
      expect(error.code).toBe('42501');
    });
  });

  it('gives owners every permission and cashiers only reading rights', async () => {
    await db.tx(async (t) => {
      const rows = await t.q<{ role_key: string; perms: string[] }>(
        'select role_key, array_agg(permission_key order by permission_key) as perms from public.role_permissions group by role_key order by role_key',
      );
      const byRole = Object.fromEntries(rows.map((r) => [r.role_key, r.perms]));
      expect(byRole.owner).toHaveLength(7);
      expect(byRole.manager).not.toContain('restaurant.manage');
      expect(byRole.cashier).toEqual(['members.read', 'menu.read']);
    });
  });
});
