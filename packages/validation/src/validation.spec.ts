import {
  createStaffSchema,
  createTenantSchema,
  loginSchema,
  mfaVerifySchema,
  registerSchema,
  setRolePermissionsSchema,
} from './index';

describe('validation schemas', () => {
  it('normalises email and rejects unknown fields (mass assignment)', () => {
    const ok = loginSchema.parse({ email: '  User@Example.COM ', password: 'x' });
    expect(ok.email).toBe('user@example.com');
    expect(loginSchema.safeParse({ email: 'a@b.co', password: 'x', isAdmin: true }).success).toBe(
      false,
    );
    expect(
      registerSchema.safeParse({
        email: 'a@b.co',
        password: 'long-enough-password',
        displayName: 'A',
        role: 'OWNER',
      }).success,
    ).toBe(false);
  });

  it('requires a 12+ character password on registration', () => {
    expect(
      registerSchema.safeParse({ email: 'a@b.co', password: 'short', displayName: 'A' }).success,
    ).toBe(false);
  });

  it('requires exactly one of code or backupCode for MFA verification', () => {
    const token = 't'.repeat(40);
    expect(mfaVerifySchema.safeParse({ mfaToken: token }).success).toBe(false);
    expect(mfaVerifySchema.safeParse({ mfaToken: token, code: '123456' }).success).toBe(true);
    expect(
      mfaVerifySchema.safeParse({ mfaToken: token, code: '123456', backupCode: 'ABCD-EFGH-JKLM' })
        .success,
    ).toBe(false);
    expect(mfaVerifySchema.safeParse({ mfaToken: token, code: '12345a' }).success).toBe(false);
  });

  it('validates tenant creation and staff creation', () => {
    expect(
      createTenantSchema.safeParse({
        name: 'Burger House',
        slug: 'burger-house',
        ownerEmail: 'o@b.co',
        ownerName: 'Owner',
      }).success,
    ).toBe(true);
    expect(
      createTenantSchema.safeParse({
        name: 'X',
        slug: 'Bad Slug',
        ownerEmail: 'o@b.co',
        ownerName: 'Owner',
      }).success,
    ).toBe(false);
    expect(
      createStaffSchema.safeParse({
        email: 'a@b.co',
        displayName: 'A',
        roleCodes: ['STAFF'],
        allBranches: false,
        branchIds: [],
      }).success,
    ).toBe(false);
  });

  it('does not accept malformed permission codes', () => {
    expect(setRolePermissionsSchema.safeParse({ permissions: ['staff:read'] }).success).toBe(true);
    expect(
      setRolePermissionsSchema.safeParse({ permissions: ["x'; drop table users;--"] }).success,
    ).toBe(false);
  });
});
