import { z } from 'zod';

/**
 * Shapes of what the API returns. The web client parses every response with these schemas, so a
 * field the UI relies on can never be silently missing. `services/api/test/contract.spec.ts` calls
 * the real API and proves each response matches (and that no undocumented field is returned).
 *
 * Dates are ISO-8601 strings (JSON has no date type).
 */
const iso = z.string();
const nullableStr = z.string().nullable();

export const userSummarySchema = z.object({
  id: z.string(),
  email: z.string(),
  displayName: z.string(),
  locale: z.string(),
  mfaEnabled: z.boolean(),
  platformRole: nullableStr,
});

export const membershipSummarySchema = z.object({
  tenantId: z.string(),
  tenantName: z.string(),
  tenantSlug: z.string(),
  membershipId: z.string(),
  roleCodes: z.array(z.string()),
});

export const authenticatedSchema = z.object({
  status: z.literal('AUTHENTICATED'),
  accessToken: z.string(),
  refreshToken: z.string(),
  tokenType: z.literal('Bearer'),
  expiresIn: z.number(),
  activeTenantId: nullableStr,
  user: userSummarySchema,
  memberships: z.array(membershipSummarySchema),
});

export const mfaRequiredSchema = z.object({
  status: z.literal('MFA_REQUIRED'),
  mfaToken: z.string(),
  methods: z.array(z.enum(['totp', 'backup_code'])),
});

export const mfaEnrollmentRequiredSchema = z.object({
  status: z.literal('MFA_ENROLLMENT_REQUIRED'),
  enrollToken: z.string(),
});

export const loginResponseSchema = z.discriminatedUnion('status', [
  authenticatedSchema,
  mfaRequiredSchema,
  mfaEnrollmentRequiredSchema,
]);

export const mfaEnrollResponseSchema = z.object({ secret: z.string(), otpauthUrl: z.string() });
export const mfaActivateResponseSchema = z.object({
  backupCodes: z.array(z.string()),
  session: authenticatedSchema.optional(),
});
export const backupCodesResponseSchema = z.object({ backupCodes: z.array(z.string()) });
export const reauthResponseSchema = z.object({ reauthenticatedUntil: iso });
export const switchTenantResponseSchema = z.object({
  accessToken: z.string(),
  expiresIn: z.number(),
  activeTenantId: z.string(),
});
export const logoutAllResponseSchema = z.object({ revokedSessions: z.number() });
export const messageResponseSchema = z.object({ message: z.string() });

export const meResponseSchema = z.object({
  user: z.object({
    id: z.string(),
    email: z.string(),
    displayName: z.string(),
    locale: z.string(),
    phone: nullableStr,
    mfaEnabled: z.boolean(),
    emailVerifiedAt: nullableStr,
    createdAt: iso,
  }),
  platformRole: nullableStr,
  memberships: z.array(membershipSummarySchema),
  /** Permission codes held in the active restaurant (empty for customers and platform staff). */
  permissions: z.array(z.string()),
  session: z.object({
    id: z.string(),
    activeTenantId: nullableStr,
    mfaVerified: z.boolean(),
  }),
});

export const sessionItemSchema = z.object({
  id: z.string(),
  deviceLabel: nullableStr,
  userAgent: nullableStr,
  ipAddress: nullableStr,
  createdAt: iso,
  lastSeenAt: iso,
  tenantId: nullableStr,
  current: z.boolean(),
});
export const sessionListSchema = z.array(sessionItemSchema);

export const tenantSettingsSchema = z.object({
  timezone: z.string(),
  currency: z.string(),
  defaultLocale: z.string(),
  contactEmail: nullableStr,
  contactPhone: nullableStr,
  address: nullableStr,
});
export const tenantCurrentSchema = z.object({
  id: z.string(),
  name: z.string(),
  slug: z.string(),
  status: z.string(),
  createdAt: iso,
  settings: tenantSettingsSchema.nullable(),
});

export const platformTenantSchema = z.object({
  id: z.string(),
  name: z.string(),
  slug: z.string(),
  status: z.string(),
  suspendedAt: nullableStr,
  suspendedReason: nullableStr,
  createdAt: iso,
});
export const platformTenantListSchema = z.object({ items: z.array(platformTenantSchema) });
export const platformTenantDetailSchema = platformTenantSchema.extend({
  branches: z.number(),
  members: z.number(),
});
export const createTenantResponseSchema = z.object({
  id: z.string(),
  name: z.string(),
  slug: z.string(),
  status: z.string(),
  ownerInvited: z.boolean(),
});
export const platformOverviewSchema = z.object({
  tenants: z.object({
    total: z.number(),
    pending: z.number(),
    active: z.number(),
    suspended: z.number(),
    closed: z.number(),
  }),
  branches: z.number(),
  activeMembers: z.number(),
  auditEvents24h: z.number(),
  failedLogins24h: z.number(),
  generatedAt: iso,
});

export const branchSchema = z.object({
  id: z.string(),
  name: z.string(),
  code: z.string(),
  address: nullableStr,
  phone: nullableStr,
  status: z.string(),
  isDefault: z.boolean(),
  createdAt: iso,
});
export const branchListSchema = z.object({ items: z.array(branchSchema) });

export const staffMemberSchema = z.object({
  id: z.string(),
  status: z.string(),
  allBranches: z.boolean(),
  branchIds: z.array(z.string()),
  roles: z.array(z.string()),
  joinedAt: nullableStr,
  createdAt: iso,
  user: z.object({
    id: z.string(),
    email: z.string(),
    displayName: z.string(),
    phone: nullableStr,
    locale: z.string(),
    status: z.string(),
    mfaEnabled: z.boolean(),
    lastLoginAt: nullableStr,
    createdAt: iso,
  }),
});
export const staffListSchema = z.object({ items: z.array(staffMemberSchema) });

export const roleSchema = z.object({
  id: z.string(),
  code: z.string(),
  name: z.string(),
  description: nullableStr,
  isSystem: z.boolean(),
  permissions: z.array(z.string()),
});
export const rolePermissionsResultSchema = z.object({
  id: z.string(),
  code: z.string(),
  permissions: z.array(z.string()),
});
export const roleListSchema = z.object({ items: z.array(roleSchema) });
export const permissionListSchema = z.object({
  items: z.array(z.object({ code: z.string(), description: nullableStr })),
});

export const auditItemSchema = z.object({
  id: z.string(),
  tenantId: nullableStr,
  actorUserId: nullableStr,
  actorType: z.string(),
  category: z.string(),
  action: z.string(),
  outcome: z.string(),
  targetType: nullableStr,
  targetId: nullableStr,
  ipAddress: nullableStr,
  requestId: nullableStr,
  metadata: z.unknown(),
  createdAt: iso,
});
export const auditPageSchema = z.object({
  items: z.array(auditItemSchema),
  nextCursor: nullableStr,
});

/** RFC 9457 problem details. Extra members (such as `retryAfter`) are allowed. */
export const problemSchema = z.looseObject({
  type: z.string(),
  title: z.string(),
  status: z.number(),
  detail: z.string().optional(),
  code: z.string(),
  requestId: z.string(),
  instance: z.string().optional(),
  errors: z.array(z.object({ path: z.string(), message: z.string() })).optional(),
});

export type UserSummary = z.infer<typeof userSummarySchema>;
export type MembershipSummary = z.infer<typeof membershipSummarySchema>;
export type AuthenticatedResponse = z.infer<typeof authenticatedSchema>;
export type LoginResponse = z.infer<typeof loginResponseSchema>;
export type MeResponse = z.infer<typeof meResponseSchema>;
export type SessionItem = z.infer<typeof sessionItemSchema>;
export type TenantCurrent = z.infer<typeof tenantCurrentSchema>;
export type PlatformTenant = z.infer<typeof platformTenantSchema>;
export type PlatformTenantDetail = z.infer<typeof platformTenantDetailSchema>;
export type PlatformOverview = z.infer<typeof platformOverviewSchema>;
export type Branch = z.infer<typeof branchSchema>;
export type StaffMember = z.infer<typeof staffMemberSchema>;
export type Role = z.infer<typeof roleSchema>;
export type AuditItem = z.infer<typeof auditItemSchema>;
export type AuditPage = z.infer<typeof auditPageSchema>;
export type Problem = z.infer<typeof problemSchema>;
