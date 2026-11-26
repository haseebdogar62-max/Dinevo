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

describe('sign-up and restaurant creation', () => {
  it('creates a profile for every new auth user', async () => {
    await db.tx(async (t) => {
      const id = await t.createUser('Ayesha Khan');
      await t.asUser(id);
      const profile = await t.one<{ full_name: string; locale: string }>(
        'select full_name, locale from public.profiles where id = $1',
        [id],
      );
      expect(profile).toEqual({ full_name: 'Ayesha Khan', locale: 'en' });
    });
  });

  it('create_restaurant makes the restaurant, a main branch and an owner membership together', async () => {
    await db.tx(async (t) => {
      const owner = await t.createUser();
      await t.asUser(owner);
      const r = await t.one<{ id: string; slug: string; currency: string }>(
        "select id, slug, currency from public.create_restaurant('  Lahori Dera  ', 'Lahori-Dera', '+92 300 1112223', 'Lahore')",
      );
      expect(r.slug).toBe('lahori-dera');
      expect(r.currency).toBe('PKR');
      const branches = await t.q<{ name: string; is_main: boolean }>(
        'select name, is_main from public.branches where restaurant_id = $1',
        [r.id],
      );
      expect(branches).toEqual([{ name: 'Main branch', is_main: true }]);
      const perms = await t.one<{ p: string[] }>('select public.my_permissions($1) as p', [r.id]);
      expect(perms.p).toContain('menu.manage');
      expect(perms.p).toContain('restaurant.manage');
    });
  });

  it('rejects a duplicate or badly formed slug', async () => {
    await db.tx(async (t) => {
      const a = await t.createUser();
      const b = await t.createUser();
      await t.asUser(a);
      await t.q("select public.create_restaurant('First', 'same-slug')");
      await t.asUser(b);
      expect((await t.fails("select public.create_restaurant('Second', 'same-slug')")).code).toBe(
        '23505',
      );
      expect((await t.fails("select public.create_restaurant('Third', 'bad slug!')")).code).toBe(
        '23514',
      );
    });
  });
});

describe('tenant isolation', () => {
  it("a user cannot see or change another restaurant's private data", async () => {
    await db.tx(async (t) => {
      const alice = await t.createUser();
      const bob = await t.createUser();
      const aliceRestaurant = await t.createRestaurant(alice, 'Alice Cafe');
      await t.createRestaurant(bob, 'Bob Grill');

      await t.asUser(bob);
      expect(
        await t.q('select * from public.restaurant_members where restaurant_id = $1', [
          aliceRestaurant,
        ]),
      ).toEqual([]);
      expect(
        await t.q('select * from public.audit_logs where restaurant_id = $1', [aliceRestaurant]),
      ).toEqual([]);
      expect(await t.q('select * from public.profiles where id = $1', [alice])).toEqual([]);
      const updated = await t.q(
        "update public.restaurants set name = 'Hijacked' where id = $1 returning id",
        [aliceRestaurant],
      );
      expect(updated).toEqual([]);
      expect(
        (await t.one<{ p: string[] }>('select public.my_permissions($1) as p', [aliceRestaurant]))
          .p,
      ).toEqual([]);

      // Bob cannot add himself to Alice's restaurant.
      const error = await t.fails(
        "insert into public.restaurant_members (restaurant_id, user_id, role_key) values ($1, $2, 'owner')",
        [aliceRestaurant, bob],
      );
      expect(error.code).toBe('42501');

      await t.asUser(alice);
      const name = await t.one<{ name: string }>(
        'select name from public.restaurants where id = $1',
        [aliceRestaurant],
      );
      expect(name.name).toBe('Alice Cafe');
    });
  });

  it('anyone can see active restaurants, but not suspended ones they do not belong to', async () => {
    await db.tx(async (t) => {
      const owner = await t.createUser();
      const id = await t.createRestaurant(owner);
      await t.as({ kind: 'anon' });
      expect(await t.q('select id from public.restaurants where id = $1', [id])).toHaveLength(1);

      await t.as({ kind: 'admin' });
      await t.q("update public.restaurants set status = 'suspended' where id = $1", [id]);
      await t.as({ kind: 'anon' });
      expect(await t.q('select id from public.restaurants where id = $1', [id])).toEqual([]);

      // The owner still sees it (to understand why), but loses every permission.
      await t.asUser(owner);
      expect(await t.q('select id from public.restaurants where id = $1', [id])).toHaveLength(1);
      expect(
        (await t.one<{ p: string[] }>('select public.my_permissions($1) as p', [id])).p,
      ).toEqual([]);
    });
  });

  it('owners can edit details but not protected columns', async () => {
    await db.tx(async (t) => {
      const owner = await t.createUser();
      const id = await t.createRestaurant(owner);
      await t.asUser(owner);
      await t.q("update public.restaurants set name = 'Renamed', city = 'Multan' where id = $1", [
        id,
      ]);
      expect(
        (await t.one<{ name: string }>('select name from public.restaurants where id = $1', [id]))
          .name,
      ).toBe('Renamed');
      expect(
        (await t.fails("update public.restaurants set status = 'active' where id = $1", [id])).code,
      ).toBe('42501');
      expect(
        (await t.fails('update public.restaurants set created_by = null where id = $1', [id])).code,
      ).toBe('42501');
    });
  });
});

describe('roles', () => {
  it('a cashier can read the team but cannot manage it', async () => {
    await db.tx(async (t) => {
      const owner = await t.createUser();
      const cashier = await t.createUser();
      const other = await t.createUser();
      const id = await t.createRestaurant(owner);
      await t.addMember(id, cashier, 'cashier');

      await t.asUser(cashier);
      expect(
        await t.q('select user_id from public.restaurant_members where restaurant_id = $1', [id]),
      ).toHaveLength(2);
      expect(
        (
          await t.fails(
            "insert into public.restaurant_members (restaurant_id, user_id, role_key) values ($1, $2, 'waiter')",
            [id, other],
          )
        ).code,
      ).toBe('42501');
      expect(
        await t.q(
          "update public.restaurant_members set role_key = 'owner' where user_id = $1 returning id",
          [cashier],
        ),
      ).toEqual([]);
    });
  });

  it('a manager can add staff but cannot touch the owner or create owners', async () => {
    await db.tx(async (t) => {
      const owner = await t.createUser();
      const manager = await t.createUser();
      const newStaff = await t.createUser();
      const id = await t.createRestaurant(owner);
      await t.addMember(id, manager, 'manager');

      await t.asUser(manager);
      await t.q(
        "insert into public.restaurant_members (restaurant_id, user_id, role_key) values ($1, $2, 'cashier')",
        [id, newStaff],
      );
      expect(
        (
          await t.fails(
            "update public.restaurant_members set role_key = 'owner' where user_id = $1 and restaurant_id = $2",
            [newStaff, id],
          )
        ).code,
      ).toBe('42501');
      expect(
        await t.q('delete from public.restaurant_members where user_id = $1 returning id', [owner]),
      ).toEqual([]);
    });
  });

  it('the last owner cannot be removed or demoted', async () => {
    await db.tx(async (t) => {
      const owner = await t.createUser();
      const id = await t.createRestaurant(owner);
      const error = await t.fails(
        "update public.restaurant_members set role_key = 'manager' where restaurant_id = $1 and user_id = $2",
        [id, owner],
      );
      expect(error.message).toContain('last_owner_required');
    });
  });
});

describe('audit log', () => {
  it('records who changed what, visible to the owner only', async () => {
    await db.tx(async (t) => {
      const owner = await t.createUser();
      const cashier = await t.createUser();
      const id = await t.createRestaurant(owner);
      await t.addMember(id, cashier, 'cashier');
      await t.asUser(owner);
      await t.q("update public.restaurants set city = 'Burewala' where id = $1", [id]);

      const logs = await t.q<{ actor_id: string; action: string; table_name: string }>(
        "select actor_id, action, table_name from public.audit_logs where restaurant_id = $1 and table_name = 'restaurants' order by id",
        [id],
      );
      expect(logs).toEqual([
        { actor_id: owner, action: 'insert', table_name: 'restaurants' },
        { actor_id: owner, action: 'update', table_name: 'restaurants' },
      ]);
      expect(
        (await t.fails('delete from public.audit_logs where restaurant_id = $1', [id])).code,
      ).toBe('42501');

      await t.asUser(cashier);
      expect(await t.q('select id from public.audit_logs where restaurant_id = $1', [id])).toEqual(
        [],
      );
    });
  });
});
