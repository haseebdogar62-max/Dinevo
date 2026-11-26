/** @vitest-environment node */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { openTestDb, readSeed, usingRealDatabase, type TestDb } from './harness';

let db: TestDb;
beforeAll(async () => {
  db = await openTestDb();
});
afterAll(async () => {
  await db.close();
});

// On a real Supabase database the seed is already loaded by "supabase db reset".
describe.skipIf(usingRealDatabase)('development seed', () => {
  it('loads cleanly and the demo cashier sees the menu but cannot edit it', async () => {
    await db.tx(async (t) => {
      await t.exec(readSeed());
      await t.asUser('00000000-0000-4000-8000-000000000002');
      const count = await t.one<{ n: number }>('select count(*)::int as n from public.products');
      expect(count.n).toBe(9);
      const perms = await t.one<{ p: string[] }>(
        "select public.my_permissions('10000000-0000-4000-8000-000000000001') as p",
      );
      expect(perms.p).toEqual(['members.read', 'menu.read']);
    });
  });
});
