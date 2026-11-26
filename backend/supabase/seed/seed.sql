-- DEVELOPMENT SEED DATA ONLY. Loaded by "supabase db reset" on a local database.
-- Never run this on a production database: it creates accounts with known passwords.
--
-- Demo logins (password for both: Dinevo@12345)
--   owner@dinevo.local    owner of "Dinevo Demo Cafe"
--   cashier@dinevo.local  cashier at the same restaurant (can see the menu, cannot edit it)

do $$
declare
  v_owner uuid := '00000000-0000-4000-8000-000000000001';
  v_cashier uuid := '00000000-0000-4000-8000-000000000002';
  v_restaurant uuid := '10000000-0000-4000-8000-000000000001';
  v_user record;
begin
  for v_user in
    select * from (values
      (v_owner, 'owner@dinevo.local', 'Demo Owner'),
      (v_cashier, 'cashier@dinevo.local', 'Demo Cashier')
    ) as u (id, email, full_name)
  loop
    insert into auth.users (
      instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
      raw_app_meta_data, raw_user_meta_data, confirmation_token, recovery_token,
      email_change_token_new, email_change, created_at, updated_at
    ) values (
      '00000000-0000-0000-0000-000000000000', v_user.id, 'authenticated', 'authenticated',
      v_user.email, extensions.crypt('Dinevo@12345', extensions.gen_salt('bf')), now(),
      '{"provider":"email","providers":["email"]}'::jsonb,
      jsonb_build_object('full_name', v_user.full_name), '', '', '', '', now(), now()
    );
    insert into auth.identities (id, provider_id, user_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
    values (
      gen_random_uuid(), v_user.id::text, v_user.id,
      jsonb_build_object('sub', v_user.id::text, 'email', v_user.email, 'email_verified', true),
      'email', now(), now(), now()
    );
  end loop;

  insert into public.restaurants (id, name, slug, phone, city, address, created_by)
  values (v_restaurant, 'Dinevo Demo Cafe', 'demo-cafe', '+92 300 1234567', 'Lahore', 'Main Boulevard, Gulberg', v_owner);
  insert into public.branches (restaurant_id, name, phone, city, address, is_main)
  values (v_restaurant, 'Gulberg (Main)', '+92 300 1234567', 'Lahore', 'Main Boulevard, Gulberg', true);
  insert into public.restaurant_members (restaurant_id, user_id, role_key) values
    (v_restaurant, v_owner, 'owner'),
    (v_restaurant, v_cashier, 'cashier');
end $$;

insert into public.categories (id, restaurant_id, name, name_ur, sort_order) values
  ('20000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000001', 'Breakfast', 'ناشتہ', 1),
  ('20000000-0000-4000-8000-000000000002', '10000000-0000-4000-8000-000000000001', 'Burgers', 'برگر', 2),
  ('20000000-0000-4000-8000-000000000003', '10000000-0000-4000-8000-000000000001', 'Desi Specials', 'دیسی کھانے', 3),
  ('20000000-0000-4000-8000-000000000004', '10000000-0000-4000-8000-000000000001', 'Drinks', 'مشروبات', 4),
  ('20000000-0000-4000-8000-000000000005', '10000000-0000-4000-8000-000000000001', 'Desserts', 'میٹھا', 5);

insert into public.products (id, restaurant_id, category_id, name, name_ur, description, price, preparation_minutes, sku, is_featured, sort_order) values
  ('30000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-000000000001', 'Halwa Puri', 'حلوہ پوری', 'Two puris, halwa and chana', 450, 10, 'BRK-001', true, 1),
  ('30000000-0000-4000-8000-000000000002', '10000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-000000000001', 'Aloo Paratha', 'آلو پراٹھا', 'With yogurt and pickle', 280, 12, 'BRK-002', false, 2),
  ('30000000-0000-4000-8000-000000000003', '10000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-000000000002', 'Zinger Burger', 'زنگر برگر', 'Crispy chicken fillet, lettuce, mayo', 650, 15, 'BRG-001', true, 1),
  ('30000000-0000-4000-8000-000000000004', '10000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-000000000002', 'Beef Smash Burger', 'بیف اسمیش برگر', 'Double smashed patty, cheese', 890, 18, 'BRG-002', false, 2),
  ('30000000-0000-4000-8000-000000000005', '10000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-000000000003', 'Chicken Biryani', 'چکن بریانی', 'Served with raita and salad', 520, 20, 'DSI-001', true, 1),
  ('30000000-0000-4000-8000-000000000006', '10000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-000000000003', 'Chicken Karahi', 'چکن کڑاہی', 'Cooked fresh in a wok', 1800, 30, 'DSI-002', false, 2),
  ('30000000-0000-4000-8000-000000000007', '10000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-000000000004', 'Doodh Patti', 'دودھ پتی', 'Strong milk tea', 150, 5, 'DRK-001', false, 1),
  ('30000000-0000-4000-8000-000000000008', '10000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-000000000004', 'Mint Margarita', 'منٹ مارگریٹا', 'Fresh mint, lemon, soda', 350, 5, 'DRK-002', false, 2),
  ('30000000-0000-4000-8000-000000000009', '10000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-000000000005', 'Kheer', 'کھیر', 'Rice pudding with pistachio', 300, 5, 'DST-001', false, 1);

insert into public.product_variants (restaurant_id, product_id, name, name_ur, price, is_default, sort_order) values
  ('10000000-0000-4000-8000-000000000001', '30000000-0000-4000-8000-000000000005', 'Single', 'سنگل', 520, true, 0),
  ('10000000-0000-4000-8000-000000000001', '30000000-0000-4000-8000-000000000005', 'Double', 'ڈبل', 950, false, 1),
  ('10000000-0000-4000-8000-000000000001', '30000000-0000-4000-8000-000000000006', 'Half', 'ہاف', 1800, true, 0),
  ('10000000-0000-4000-8000-000000000001', '30000000-0000-4000-8000-000000000006', 'Full', 'فل', 3400, false, 1),
  ('10000000-0000-4000-8000-000000000001', '30000000-0000-4000-8000-000000000008', 'Regular', 'ریگولر', 350, true, 0),
  ('10000000-0000-4000-8000-000000000001', '30000000-0000-4000-8000-000000000008', 'Large', 'لارج', 480, false, 1);

insert into public.product_addons (restaurant_id, product_id, name, name_ur, price, max_quantity, sort_order) values
  ('10000000-0000-4000-8000-000000000001', '30000000-0000-4000-8000-000000000003', 'Extra cheese', 'اضافی چیز', 100, 2, 0),
  ('10000000-0000-4000-8000-000000000001', '30000000-0000-4000-8000-000000000003', 'Jalapeños', 'ہالاپینو', 60, 1, 1),
  ('10000000-0000-4000-8000-000000000001', '30000000-0000-4000-8000-000000000004', 'Extra patty', 'اضافی پیٹی', 350, 2, 0),
  ('10000000-0000-4000-8000-000000000001', '30000000-0000-4000-8000-000000000005', 'Extra raita', 'اضافی رائتہ', 50, 3, 0);
