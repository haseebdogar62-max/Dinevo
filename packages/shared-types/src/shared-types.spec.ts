import {
  DEFAULT_ROLES,
  PERMISSIONS,
  TENANT_PERMISSION_CODES,
  assertUuid,
  tenantCacheKey,
  tenantOfKey,
  tenantRoom,
  tenantStorageKey,
} from './index';

const A = '11111111-1111-4111-8111-111111111111';
const B = '22222222-2222-4222-8222-222222222222';

describe('permission catalogue', () => {
  it('has unique codes in resource:action form', () => {
    const codes = PERMISSIONS.map((p) => p.code);
    expect(new Set(codes).size).toBe(codes.length);
    for (const c of codes) expect(c).toMatch(/^[a-z_]+(:[a-z_]+)+$/);
  });

  it('default roles only use known tenant permissions and Owner has all of them', () => {
    const known = new Set<string>(TENANT_PERMISSION_CODES);
    for (const role of DEFAULT_ROLES)
      for (const p of role.permissions) expect(known.has(p)).toBe(true);
    const owner = DEFAULT_ROLES.find((r) => r.code === 'OWNER')!;
    expect([...owner.permissions].sort()).toEqual([...TENANT_PERMISSION_CODES].sort());
  });
});

describe('tenant scoped names', () => {
  it('prefixes cache keys, storage keys and rooms with the tenant id', () => {
    expect(tenantCacheKey(A, 'menu', 'list')).toBe(`t:${A}:menu:list`);
    expect(tenantStorageKey(A, 'receipts', 'abc.pdf')).toBe(`t/${A}/receipts/abc.pdf`);
    expect(tenantRoom(A, 'orders', 'branch1')).toBe(`t:${A}:orders:branch1`);
  });

  it('never produces the same name for two tenants', () => {
    expect(tenantCacheKey(A, 'x')).not.toBe(tenantCacheKey(B, 'x'));
    expect(tenantRoom(A, 'kds')).not.toBe(tenantRoom(B, 'kds'));
  });

  it('rejects malformed tenant ids and path-traversal parts', () => {
    expect(() => assertUuid('not-a-uuid')).toThrow();
    expect(() => tenantCacheKey('*', 'x')).toThrow();
    expect(() => tenantCacheKey(A, 'a:b')).toThrow();
    expect(() => tenantStorageKey(A, 'kind', '../secret')).toThrow();
    expect(() => tenantStorageKey(A, 'kind', 'a/b')).toThrow();
    expect(() => tenantRoom(A, '')).toThrow();
  });

  it('extracts the tenant of a scoped key and returns null otherwise', () => {
    expect(tenantOfKey(tenantCacheKey(A, 'x'))).toBe(A);
    expect(tenantOfKey(tenantStorageKey(B, 'k', 'f'))).toBe(B);
    expect(tenantOfKey('global:thing')).toBeNull();
  });
});
