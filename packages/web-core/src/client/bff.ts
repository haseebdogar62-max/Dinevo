'use client';

import { z } from 'zod';
import { createHttp } from '@cafeos/api-client';
import {
  meResponseSchema,
  membershipSummarySchema,
  messageResponseSchema,
  mfaEnrollResponseSchema,
  userSummarySchema,
} from '@cafeos/validation';

/** What the page receives after sign-in. Never contains a token: those stay in HttpOnly cookies. */
const authenticated = z.object({
  status: z.literal('AUTHENTICATED'),
  user: userSummarySchema,
  memberships: z.array(membershipSummarySchema),
  activeTenantId: z.string().nullable(),
  backupCodes: z.array(z.string()).optional(),
});
export type SignedIn = z.infer<typeof authenticated>;

const login = z.discriminatedUnion('status', [
  authenticated,
  z.object({ status: z.literal('MFA_REQUIRED'), methods: z.array(z.string()) }),
  z.object({ status: z.literal('MFA_ENROLLMENT_REQUIRED') }),
]);
const activate = z.union([authenticated, z.object({ backupCodes: z.array(z.string()) })]);

const { request } = createHttp({ baseUrl: '/api/auth' });

/** Calls to this app's own server routes (the BFF). */
export const bff = {
  login: (b: { email: string; password: string; tenantId?: string }) =>
    request('POST', '/login', { body: b, schema: login }),
  verifyMfa: (b: { code?: string; backupCode?: string }) =>
    request('POST', '/mfa/verify', { body: b, schema: authenticated }),
  enroll: () => request('POST', '/mfa/enroll', { schema: mfaEnrollResponseSchema }),
  activate: (code: string) =>
    request('POST', '/mfa/activate', { body: { code }, schema: activate }),
  logout: () => request('POST', '/logout'),
  switchTenant: (tenantId: string) =>
    request('POST', '/switch-tenant', {
      body: { tenantId },
      schema: z.object({ activeTenantId: z.string() }),
    }),
  forgot: (email: string) => request('POST', '/forgot', { body: { email } }),
  reset: (token: string, newPassword: string) =>
    request('POST', '/reset', { body: { token, newPassword } }),
  register: (b: { email: string; password: string; displayName: string; locale?: 'en' | 'ur' }) =>
    request('POST', '/register', { body: b, schema: messageResponseSchema }),
  session: () => request('GET', '/session', { schema: meResponseSchema }),
};
