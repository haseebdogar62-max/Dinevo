import {
  auditPageSchema,
  authenticatedSchema,
  backupCodesResponseSchema,
  branchListSchema,
  branchSchema,
  createTenantResponseSchema,
  logoutAllResponseSchema,
  loginResponseSchema,
  meResponseSchema,
  mfaActivateResponseSchema,
  mfaEnrollResponseSchema,
  messageResponseSchema,
  permissionListSchema,
  platformOverviewSchema,
  platformTenantDetailSchema,
  platformTenantListSchema,
  platformTenantSchema,
  reauthResponseSchema,
  roleListSchema,
  rolePermissionsResultSchema,
  sessionListSchema,
  staffListSchema,
  staffMemberSchema,
  switchTenantResponseSchema,
  tenantCurrentSchema,
  type changePasswordSchema,
  type createBranchSchema,
  type createStaffSchema,
  type createTenantSchema,
  type forgotPasswordSchema,
  type loginSchema,
  type mfaVerifySchema,
  type registerSchema,
  type resetPasswordSchema,
  type setTenantStatusSchema,
  type updateBranchSchema,
  type updateMeSchema,
  type updateStaffSchema,
  type updateTenantSchema,
  type auditQuerySchema,
  type listTenantsQuerySchema,
} from '@cafeos/validation';
import type { z } from 'zod';
import { createHttp, type HttpOptions } from './http';

type In<S extends z.ZodType> = z.input<S>;
/** Coerced numbers have an `unknown` input type; query strings carry plain numbers. */
type Query<S extends z.ZodType> = Omit<z.input<S>, 'limit'> & { limit?: number };
type Id = string;

/**
 * Every endpoint the Phase 1 apps use. Inputs are typed from the same Zod schemas the API validates with;
 * outputs are parsed with the shared response schemas (see services/api/test/contract.spec.ts).
 */
export function createCafeClient(opts: HttpOptions) {
  const { request } = createHttp(opts);

  return {
    auth: {
      register: (b: In<typeof registerSchema>) =>
        request('POST', '/auth/register', { body: b, schema: messageResponseSchema }),
      login: (b: In<typeof loginSchema>) =>
        request('POST', '/auth/login', { body: b, schema: loginResponseSchema }),
      verifyMfa: (b: In<typeof mfaVerifySchema>) =>
        request('POST', '/auth/mfa/verify', { body: b, schema: authenticatedSchema }),
      refresh: (refreshToken: string) =>
        request('POST', '/auth/refresh', { body: { refreshToken }, schema: authenticatedSchema }),
      logout: () => request('POST', '/auth/logout'),
      logoutAll: () => request('POST', '/auth/logout-all', { schema: logoutAllResponseSchema }),
      reauth: (b: { password: string; code?: string }) =>
        request('POST', '/auth/reauth', { body: b, schema: reauthResponseSchema }),
      switchTenant: (tenantId: Id) =>
        request('POST', '/auth/switch-tenant', {
          body: { tenantId },
          schema: switchTenantResponseSchema,
        }),
      forgotPassword: (b: In<typeof forgotPasswordSchema>) =>
        request('POST', '/auth/password/forgot', { body: b }),
      resetPassword: (b: In<typeof resetPasswordSchema>) =>
        request('POST', '/auth/password/reset', { body: b }),
      changePassword: (b: In<typeof changePasswordSchema>) =>
        request('POST', '/auth/password/change', { body: b }),
      enrollTotp: () =>
        request('POST', '/auth/mfa/totp/enroll', { schema: mfaEnrollResponseSchema }),
      activateTotp: (b: { code: string; deviceLabel?: string }) =>
        request('POST', '/auth/mfa/totp/activate', { body: b, schema: mfaActivateResponseSchema }),
      regenerateBackupCodes: () =>
        request('POST', '/auth/mfa/backup-codes/regenerate', { schema: backupCodesResponseSchema }),
      disableTotp: () => request('POST', '/auth/mfa/totp/disable'),
      sessions: () => request('GET', '/auth/sessions', { schema: sessionListSchema }),
      revokeSession: (id: Id) => request('DELETE', `/auth/sessions/${encodeURIComponent(id)}`),
    },
    me: {
      get: () => request('GET', '/me', { schema: meResponseSchema }),
      update: (b: In<typeof updateMeSchema>) =>
        request('PATCH', '/me', { body: b, schema: meResponseSchema }),
    },
    tenant: {
      get: () => request('GET', '/tenant', { schema: tenantCurrentSchema }),
      update: (b: In<typeof updateTenantSchema>) =>
        request('PATCH', '/tenant', { body: b, schema: tenantCurrentSchema }),
    },
    branches: {
      list: () => request('GET', '/branches', { schema: branchListSchema }),
      get: (id: Id) =>
        request('GET', `/branches/${encodeURIComponent(id)}`, { schema: branchSchema }),
      create: (b: In<typeof createBranchSchema>) =>
        request('POST', '/branches', { body: b, schema: branchSchema }),
      update: (id: Id, b: In<typeof updateBranchSchema>) =>
        request('PATCH', `/branches/${encodeURIComponent(id)}`, { body: b, schema: branchSchema }),
      remove: (id: Id) => request('DELETE', `/branches/${encodeURIComponent(id)}`),
    },
    staff: {
      list: () => request('GET', '/staff', { schema: staffListSchema }),
      create: (b: In<typeof createStaffSchema>) =>
        request('POST', '/staff', { body: b, schema: staffMemberSchema }),
      update: (id: Id, b: In<typeof updateStaffSchema>) =>
        request('PATCH', `/staff/${encodeURIComponent(id)}`, {
          body: b,
          schema: staffMemberSchema,
        }),
      remove: (id: Id) => request('DELETE', `/staff/${encodeURIComponent(id)}`),
    },
    roles: {
      list: () => request('GET', '/roles', { schema: roleListSchema }),
      permissions: () => request('GET', '/permissions', { schema: permissionListSchema }),
      setPermissions: (id: Id, permissions: string[]) =>
        request('PUT', `/roles/${encodeURIComponent(id)}/permissions`, {
          body: { permissions },
          schema: rolePermissionsResultSchema,
        }),
    },
    audit: {
      list: (q: Query<typeof auditQuerySchema> = {}) =>
        request('GET', '/audit-logs', { query: q, schema: auditPageSchema }),
      listPlatform: (q: Query<typeof auditQuerySchema> = {}) =>
        request('GET', '/platform/audit-logs', { query: q, schema: auditPageSchema }),
    },
    platform: {
      overview: () => request('GET', '/platform/overview', { schema: platformOverviewSchema }),
      tenants: {
        list: (q: Query<typeof listTenantsQuerySchema> = {}) =>
          request('GET', '/platform/tenants', { query: q, schema: platformTenantListSchema }),
        get: (id: Id) =>
          request('GET', `/platform/tenants/${encodeURIComponent(id)}`, {
            schema: platformTenantDetailSchema,
          }),
        create: (b: In<typeof createTenantSchema>) =>
          request('POST', '/platform/tenants', { body: b, schema: createTenantResponseSchema }),
        setStatus: (id: Id, b: In<typeof setTenantStatusSchema>) =>
          request('PATCH', `/platform/tenants/${encodeURIComponent(id)}/status`, {
            body: b,
            schema: platformTenantSchema,
          }),
      },
    },
  };
}

export type CafeClient = ReturnType<typeof createCafeClient>;
