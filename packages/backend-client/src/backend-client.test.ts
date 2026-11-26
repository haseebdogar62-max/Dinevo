import { describe, expect, it } from 'vitest';
import { readBackendConfig, toErrorKey } from './index';

const fakeJwt = (role: string) =>
  `xxxxx.${btoa(JSON.stringify({ role })).replace(/=+$/, '')}.signaturesignature`;

describe('readBackendConfig', () => {
  it('returns null when nothing is configured', () => {
    expect(readBackendConfig({})).toBeNull();
    expect(
      readBackendConfig({
        VITE_SUPABASE_URL: 'not a url',
        VITE_SUPABASE_ANON_KEY: fakeJwt('anon'),
      }),
    ).toBeNull();
  });

  it('accepts a URL and an anon key', () => {
    const config = readBackendConfig({
      VITE_SUPABASE_URL: ' http://127.0.0.1:54321 ',
      VITE_SUPABASE_ANON_KEY: fakeJwt('anon'),
    });
    expect(config?.url).toBe('http://127.0.0.1:54321');
  });

  it('refuses a service_role key', () => {
    expect(() =>
      readBackendConfig({
        VITE_SUPABASE_URL: 'https://x.supabase.co',
        VITE_SUPABASE_ANON_KEY: fakeJwt('service_role'),
      }),
    ).toThrow(/service_role/);
    expect(() =>
      readBackendConfig({
        VITE_SUPABASE_URL: 'https://x.supabase.co',
        VITE_SUPABASE_ANON_KEY: 'sb_secret_abcdefghijklmnopqrstuvwxyz',
      }),
    ).toThrow(/service_role/);
  });
});

describe('toErrorKey', () => {
  it.each([
    [
      {
        code: '23505',
        message: 'duplicate key value violates unique constraint "restaurants_slug_key"',
      },
      'slugTaken',
    ],
    [
      { code: '23505', message: 'violates unique constraint "categories_name_key"' },
      'duplicateName',
    ],
    [{ code: '23505', message: 'violates unique constraint "products_sku_key"' }, 'duplicateSku'],
    [{ code: 'P0001', message: 'category_has_products' }, 'categoryHasProducts'],
    [{ code: '42501', message: 'new row violates row-level security policy' }, 'permissionDenied'],
    [{ code: '42501', message: 'not_found_or_denied' }, 'notFound'],
    [{ code: 'invalid_credentials', message: 'Invalid login credentials' }, 'invalidCredentials'],
    [{ code: 'user_already_exists', message: 'User already registered' }, 'emailTaken'],
    [{ name: 'TypeError', message: 'Failed to fetch' }, 'network'],
    [{ code: '23514', message: 'check constraint' }, 'invalidInput'],
    ['weird', 'unknown'],
  ])('%o -> %s', (input, key) => {
    expect(toErrorKey(input)).toBe(key);
  });
});
