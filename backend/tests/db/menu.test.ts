/** @vitest-environment node */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { openTestDb, type TestDb, type Tx } from './harness';

let db: TestDb;
beforeAll(async () => {
  db = await openTestDb();
});
afterAll(async () => {
  await db.close();
});

async function setup(t: Tx) {
  const owner = await t.createUser();
  const restaurant = await t.createRestaurant(owner);
  await t.asUser(owner);
  const category = await t.one<{ id: string }>(
    "insert into public.categories (restaurant_id, name, name_ur) values ($1, 'Burgers', 'برگر') returning id",
    [restaurant],
  );
  return { owner, restaurant, category: category.id };
}

const product = (restaurant: string, category: string, extra: Record<string, unknown> = {}) =>
  JSON.stringify({
    restaurant_id: restaurant,
    category_id: category,
    name: 'Zinger',
    price: '650.50',
    ...extra,
  });

describe('menu management', () => {
  it('saves a product with variants and add-ons in one call', async () => {
    await db.tx(async (t) => {
      const { restaurant, category } = await setup(t);
      const { id } = await t.one<{ id: string }>(
        'select public.save_product($1::jsonb, $2::jsonb, $3::jsonb) as id',
        [
          product(restaurant, category),
          JSON.stringify([
            { name: 'Regular', price: 650.5 },
            { name: 'Large', price: 820 },
          ]),
          JSON.stringify([{ name: 'Extra cheese', price: 100, max_quantity: 2 }]),
        ],
      );
      const p = await t.one<{ price: string; preparation_minutes: number }>(
        'select price::text, preparation_minutes from public.products where id = $1',
        [id],
      );
      expect(p).toEqual({ price: '650.50', preparation_minutes: 15 });
      const variants = await t.q<{ name: string; is_default: boolean }>(
        'select name, is_default from public.product_variants where product_id = $1 order by sort_order',
        [id],
      );
      // No default was chosen, so the first variant becomes the default.
      expect(variants).toEqual([
        { name: 'Regular', is_default: true },
        { name: 'Large', is_default: false },
      ]);
      expect(
        await t.q('select name from public.product_addons where product_id = $1', [id]),
      ).toEqual([{ name: 'Extra cheese' }]);
    });
  });

  it('editing a product replaces its variant list (removed ones are deleted)', async () => {
    await db.tx(async (t) => {
      const { restaurant, category } = await setup(t);
      const { id } = await t.one<{ id: string }>(
        'select public.save_product($1::jsonb, $2::jsonb) as id',
        [
          product(restaurant, category),
          JSON.stringify([
            { name: 'Regular', price: 650 },
            { name: 'Large', price: 820 },
          ]),
        ],
      );
      const large = await t.one<{ id: string }>(
        "select id from public.product_variants where product_id = $1 and name = 'Large'",
        [id],
      );
      await t.q('select public.save_product($1::jsonb, $2::jsonb)', [
        product(restaurant, category, { id, name: 'Zinger Deluxe' }),
        JSON.stringify([{ id: large.id, name: 'Large', price: 850, is_default: true }]),
      ]);
      expect(
        await t.q(
          'select name, price::text, is_default from public.product_variants where product_id = $1',
          [id],
        ),
      ).toEqual([{ name: 'Large', price: '850.00', is_default: true }]);
      expect(
        (await t.one<{ name: string }>('select name from public.products where id = $1', [id]))
          .name,
      ).toBe('Zinger Deluxe');
    });
  });

  it('rejects negative prices, two default variants and unknown categories', async () => {
    await db.tx(async (t) => {
      const { restaurant, category } = await setup(t);
      expect(
        (
          await t.fails('select public.save_product($1::jsonb)', [
            product(restaurant, category, { price: -1 }),
          ])
        ).code,
      ).toBe('23514');
      expect(
        (
          await t.fails('select public.save_product($1::jsonb, $2::jsonb)', [
            product(restaurant, category),
            JSON.stringify([
              { name: 'A', price: 1, is_default: true },
              { name: 'B', price: 2, is_default: true },
            ]),
          ])
        ).message,
      ).toContain('one_default_variant');
      expect(
        (
          await t.fails('select public.save_product($1::jsonb)', [
            product(restaurant, '00000000-0000-4000-8000-00000000abcd'),
          ])
        ).code,
      ).toBe('23503');
    });
  });

  it("cannot attach a product to another restaurant's category", async () => {
    await db.tx(async (t) => {
      const mine = await setup(t);
      const theirs = await setup(t);
      await t.asUser(mine.owner);
      const error = await t.fails('select public.save_product($1::jsonb)', [
        product(mine.restaurant, theirs.category),
      ]);
      expect(error.code).toBe('23503');
    });
  });

  it('a category with products cannot be deleted; an empty one can', async () => {
    await db.tx(async (t) => {
      const { restaurant, category } = await setup(t);
      await t.q('select public.save_product($1::jsonb)', [product(restaurant, category)]);
      const error = await t.fails('select public.delete_category($1)', [category]);
      expect(error.message).toContain('category_has_products');
      // A plain UPDATE of deleted_at is not allowed at all.
      expect(
        (await t.fails('update public.categories set deleted_at = now() where id = $1', [category]))
          .code,
      ).toBe('42501');

      const empty = await t.one<{ id: string }>(
        "insert into public.categories (restaurant_id, name) values ($1, 'Empty') returning id",
        [restaurant],
      );
      await t.q('select public.delete_category($1)', [empty.id]);
      expect(await t.q('select id from public.categories where id = $1', [empty.id])).toEqual([]);
    });
  });

  it('category names are unique per restaurant (ignoring case and spaces)', async () => {
    await db.tx(async (t) => {
      const { restaurant } = await setup(t);
      const error = await t.fails(
        "insert into public.categories (restaurant_id, name) values ($1, '  burgers ')",
        [restaurant],
      );
      expect(error.code).toBe('23505');
    });
  });
});

describe('menu permissions', () => {
  it('a cashier can read the full menu but cannot change it', async () => {
    await db.tx(async (t) => {
      const { restaurant, category } = await setup(t);
      const cashier = await t.createUser();
      await t.addMember(restaurant, cashier, 'cashier');
      await t.asUser(cashier);
      expect(
        await t.q('select id from public.categories where restaurant_id = $1', [restaurant]),
      ).toHaveLength(1);
      expect(
        (
          await t.fails(
            "insert into public.categories (restaurant_id, name) values ($1, 'Drinks')",
            [restaurant],
          )
        ).code,
      ).toBe('42501');
      expect(
        (await t.fails('select public.save_product($1::jsonb)', [product(restaurant, category)]))
          .code,
      ).toBe('42501');
      expect(
        await t.q("update public.categories set name = 'X' where id = $1 returning id", [category]),
      ).toEqual([]);
      expect((await t.fails('select public.delete_category($1)', [category])).code).toBe('42501');
    });
  });

  it('another restaurant owner cannot read hidden items or edit anything', async () => {
    await db.tx(async (t) => {
      const { restaurant, category } = await setup(t);
      await t.q('update public.categories set is_active = false where id = $1', [category]);
      const stranger = await t.createUser();
      await t.createRestaurant(stranger);
      await t.asUser(stranger);
      expect(await t.q('select id from public.categories where id = $1', [category])).toEqual([]);
      expect(
        (await t.fails('select public.save_product($1::jsonb)', [product(restaurant, category)]))
          .code,
      ).toBe('42501');
    });
  });

  it('customers (anonymous) see only the public menu', async () => {
    await db.tx(async (t) => {
      const { restaurant, category } = await setup(t);
      const { id: visible } = await t.one<{ id: string }>(
        'select public.save_product($1::jsonb, $2::jsonb) as id',
        [product(restaurant, category), JSON.stringify([{ name: 'Regular', price: 650 }])],
      );
      const { id: removed } = await t.one<{ id: string }>(
        'select public.save_product($1::jsonb) as id',
        [product(restaurant, category, { name: 'Old item' })],
      );
      await t.q('select public.delete_product($1)', [removed]);
      const hidden = await t.one<{ id: string }>(
        "insert into public.categories (restaurant_id, name, is_active) values ($1, 'Secret', false) returning id",
        [restaurant],
      );
      await t.q('select public.save_product($1::jsonb)', [
        product(restaurant, hidden.id, { name: 'Secret dish' }),
      ]);

      await t.as({ kind: 'anon' });
      expect(
        await t.q('select id from public.products where restaurant_id = $1', [restaurant]),
      ).toEqual([{ id: visible }]);
      expect(
        await t.q('select name from public.product_variants where product_id = $1', [visible]),
      ).toEqual([{ name: 'Regular' }]);
      expect(
        (
          await t.fails("insert into public.categories (restaurant_id, name) values ($1, 'Spam')", [
            restaurant,
          ])
        ).code,
      ).toBe('42501');

      await t.as({ kind: 'admin' });
      await t.q("update public.restaurants set status = 'suspended' where id = $1", [restaurant]);
      await t.as({ kind: 'anon' });
      expect(
        await t.q('select id from public.products where restaurant_id = $1', [restaurant]),
      ).toEqual([]);
    });
  });

  it('rows can never be moved to another restaurant', async () => {
    await db.tx(async (t) => {
      const mine = await setup(t);
      const theirs = await setup(t);
      await t.as({ kind: 'admin' });
      const error = await t.fails('update public.categories set restaurant_id = $1 where id = $2', [
        theirs.restaurant,
        mine.category,
      ]);
      expect(error.message).toContain('tenant_change_not_allowed');
    });
  });
});
