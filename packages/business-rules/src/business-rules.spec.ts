import { canGrantPermissions, evaluatePasswordPolicy, isMfaMandatory, validateSlug } from './index';

describe('password policy', () => {
  it('accepts a long passphrase', () => {
    expect(evaluatePasswordPolicy('correct horse battery staple').ok).toBe(true);
  });

  it('rejects short, common, digit-only and repeated passwords', () => {
    expect(evaluatePasswordPolicy('short1').problems).toContain('too_short');
    expect(evaluatePasswordPolicy('password1234').problems).toContain('too_common');
    expect(evaluatePasswordPolicy('123456789012').problems).toContain('digits_only');
    expect(evaluatePasswordPolicy('aaaaaaaaaaaaaa').problems).toContain('repeated_character');
    expect(evaluatePasswordPolicy('x'.repeat(129)).problems).toContain('too_long');
  });

  it('rejects passwords built from the email or name', () => {
    const ctx = { email: 'haseeb.ahmed@example.com', displayName: 'Haseeb Ahmed' };
    expect(evaluatePasswordPolicy('haseeb-is-great-2026', ctx).ok).toBe(false);
    expect(evaluatePasswordPolicy('purple-tiger-lantern-42', ctx).ok).toBe(true);
  });
});

describe('MFA policy', () => {
  it('is mandatory for platform staff and owners only', () => {
    expect(isMfaMandatory({ platformRole: 'SUPER_ADMIN', roleCodes: [] })).toBe(true);
    expect(isMfaMandatory({ roleCodes: ['OWNER'] })).toBe(true);
    expect(isMfaMandatory({ roleCodes: ['MANAGER', 'STAFF'] })).toBe(false);
    expect(isMfaMandatory({ platformRole: null, roleCodes: [] })).toBe(false);
  });
});

describe('role escalation', () => {
  it('allows granting a subset and refuses anything the actor does not hold', () => {
    expect(canGrantPermissions(['a:read', 'a:write'], ['a:read']).ok).toBe(true);
    const r = canGrantPermissions(['a:read'], ['a:read', 'staff:manage']);
    expect(r.ok).toBe(false);
    expect(r.missing).toEqual(['staff:manage']);
  });
});

describe('slugs', () => {
  it('accepts normal slugs and rejects bad or reserved ones', () => {
    expect(validateSlug('burger-house').ok).toBe(true);
    expect(validateSlug('eman-cafe').ok).toBe(true);
    expect(validateSlug('Burger House').problem).toBe('invalid_format');
    expect(validateSlug('a').problem).toBe('invalid_format');
    expect(validateSlug('bad--slug').problem).toBe('invalid_format');
    expect(validateSlug('admin').problem).toBe('reserved');
    expect(validateSlug('super-admin').problem).toBe('reserved');
  });
});
