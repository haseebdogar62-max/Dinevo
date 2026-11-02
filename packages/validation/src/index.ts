import { z } from 'zod';

/** Every request schema is strict: unknown fields are rejected (no mass assignment). */

export const emailSchema = z.string().trim().toLowerCase().max(254).pipe(z.email());
/** Length only here. The full password policy (common passwords, name/email) runs in the API. */
export const passwordSchema = z.string().min(12).max(128);
export const localeSchema = z.enum(['en', 'ur']);
export const uuidSchema = z.uuid();
const nameSchema = z.string().trim().min(1).max(120);
const otpCodeSchema = z.string().regex(/^\d{6}$/, 'Enter the 6 digit code');

// ---------------------------------------------------------------- auth

export const registerSchema = z.strictObject({
  email: emailSchema,
  password: passwordSchema,
  displayName: nameSchema,
  locale: localeSchema.optional(),
});

export const loginSchema = z.strictObject({
  email: emailSchema,
  // Not length-limited here: a wrong-length password must look like any other wrong password.
  password: z.string().min(1).max(256),
  tenantId: uuidSchema.optional(),
  deviceLabel: z.string().trim().max(80).optional(),
});

export const mfaVerifySchema = z
  .strictObject({
    mfaToken: z.string().min(20).max(4000),
    code: otpCodeSchema.optional(),
    backupCode: z.string().trim().min(8).max(32).optional(),
    deviceLabel: z.string().trim().max(80).optional(),
    tenantId: uuidSchema.optional(),
  })
  .refine((v) => Boolean(v.code) !== Boolean(v.backupCode), {
    message: 'Provide either code or backupCode',
    path: ['code'],
  });

export const refreshSchema = z.strictObject({ refreshToken: z.string().min(20).max(512) });
export const logoutSchema = z.strictObject({
  refreshToken: z.string().min(20).max(512).optional(),
});
export const reauthSchema = z.strictObject({
  password: z.string().min(1).max(256),
  code: z.string().trim().min(6).max(32).optional(),
});
export const forgotPasswordSchema = z.strictObject({ email: emailSchema });
export const resetPasswordSchema = z.strictObject({
  token: z.string().min(20).max(256),
  newPassword: passwordSchema,
});
export const changePasswordSchema = z.strictObject({
  currentPassword: z.string().min(1).max(256),
  newPassword: passwordSchema,
});
export const switchTenantSchema = z.strictObject({ tenantId: uuidSchema });
export const totpActivateSchema = z.strictObject({ code: otpCodeSchema });
export const disableMfaSchema = z.strictObject({ code: z.string().trim().min(6).max(32) });
export const updateMeSchema = z
  .strictObject({ displayName: nameSchema.optional(), locale: localeSchema.optional() })
  .refine((v) => Object.keys(v).length > 0, { message: 'Nothing to update' });

// ---------------------------------------------------------------- tenants and branches

export const slugSchema = z
  .string()
  .trim()
  .toLowerCase()
  .regex(/^[a-z0-9][a-z0-9-]{1,38}[a-z0-9]$/);

export const createTenantSchema = z.strictObject({
  name: z.string().trim().min(2).max(120),
  slug: slugSchema,
  ownerEmail: emailSchema,
  ownerName: nameSchema,
});
export const setTenantStatusSchema = z.strictObject({
  status: z.enum(['ACTIVE', 'SUSPENDED']),
  reason: z.string().trim().min(3).max(300).optional(),
});
export const listTenantsQuerySchema = z.strictObject({
  status: z.enum(['PENDING', 'ACTIVE', 'SUSPENDED', 'CLOSED']).optional(),
  search: z.string().trim().max(80).optional(),
  limit: z.coerce.number().int().min(1).max(100).default(25),
});

export const updateTenantSchema = z
  .strictObject({
    name: z.string().trim().min(2).max(120).optional(),
    timezone: z.string().trim().min(1).max(64).optional(),
    defaultLocale: localeSchema.optional(),
    contactEmail: emailSchema.optional(),
    contactPhone: z.string().trim().max(32).optional(),
    address: z.string().trim().max(300).optional(),
  })
  .refine((v) => Object.keys(v).length > 0, { message: 'Nothing to update' });

const branchCodeSchema = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^[A-Z0-9][A-Z0-9_-]{0,19}$/);
export const createBranchSchema = z.strictObject({
  name: z.string().trim().min(1).max(120),
  code: branchCodeSchema,
  address: z.string().trim().max(300).optional(),
  phone: z.string().trim().max(32).optional(),
});
export const updateBranchSchema = z
  .strictObject({
    name: z.string().trim().min(1).max(120).optional(),
    address: z.string().trim().max(300).optional(),
    phone: z.string().trim().max(32).optional(),
    status: z.enum(['ACTIVE', 'INACTIVE']).optional(),
  })
  .refine((v) => Object.keys(v).length > 0, { message: 'Nothing to update' });

// ---------------------------------------------------------------- staff and roles

const roleCodeSchema = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^[A-Z][A-Z0-9_]{1,39}$/);
export const createStaffSchema = z
  .strictObject({
    email: emailSchema,
    displayName: nameSchema,
    roleCodes: z.array(roleCodeSchema).min(1).max(5),
    allBranches: z.boolean().default(true),
    branchIds: z.array(uuidSchema).max(100).default([]),
  })
  .refine((v) => v.allBranches || v.branchIds.length > 0, {
    message: 'Choose at least one branch or allow all branches',
    path: ['branchIds'],
  });
export const updateStaffSchema = z
  .strictObject({
    roleCodes: z.array(roleCodeSchema).min(1).max(5).optional(),
    status: z.enum(['ACTIVE', 'SUSPENDED']).optional(),
    allBranches: z.boolean().optional(),
    branchIds: z.array(uuidSchema).max(100).optional(),
  })
  .refine((v) => Object.keys(v).length > 0, { message: 'Nothing to update' });
export const setRolePermissionsSchema = z.strictObject({
  permissions: z.array(z.string().regex(/^[a-z_]+(:[a-z_]+)+$/)).max(100),
});

export const auditQuerySchema = z.strictObject({
  category: z
    .enum(['AUTH', 'SECURITY', 'TENANT', 'STAFF', 'ROLE', 'BRANCH', 'PLATFORM', 'DATA'])
    .optional(),
  action: z.string().trim().max(80).optional(),
  actorUserId: uuidSchema.optional(),
  from: z.iso.datetime().optional(),
  to: z.iso.datetime().optional(),
  limit: z.coerce.number().int().min(1).max(200).default(50),
  cursor: uuidSchema.optional(),
});
export * from './responses';
