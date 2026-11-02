export * from './permissions';
export * from './tenant-scope';

export type AuditCategory =
  'AUTH' | 'SECURITY' | 'TENANT' | 'STAFF' | 'ROLE' | 'BRANCH' | 'PLATFORM' | 'DATA';
export type AuditOutcome = 'SUCCESS' | 'FAILURE' | 'DENIED';
export type MembershipStatus = 'INVITED' | 'ACTIVE' | 'SUSPENDED' | 'REMOVED';
export type TenantStatus = 'PENDING' | 'ACTIVE' | 'SUSPENDED' | 'CLOSED';
export type Locale = 'en' | 'ur';

/** Stable machine-readable error codes returned in problem+json responses. */
export const ERROR_CODES = {
  VALIDATION_FAILED: 'validation_failed',
  INVALID_CREDENTIALS: 'invalid_credentials',
  UNAUTHENTICATED: 'unauthenticated',
  FORBIDDEN: 'forbidden',
  NOT_FOUND: 'not_found',
  CONFLICT: 'conflict',
  RATE_LIMITED: 'rate_limited',
  STEP_UP_REQUIRED: 'step_up_required',
  MFA_ENROLLMENT_REQUIRED: 'mfa_enrollment_required',
  MFA_INVALID_CODE: 'mfa_invalid_code',
  INVALID_REFRESH_TOKEN: 'invalid_refresh_token',
  INVALID_TOKEN: 'invalid_token',
  TENANT_SUSPENDED: 'tenant_suspended',
  TENANT_CONTEXT_REQUIRED: 'tenant_context_required',
  WEAK_PASSWORD: 'weak_password',
  PAYLOAD_TOO_LARGE: 'payload_too_large',
  INTERNAL: 'internal_error',
} as const;
export type ErrorCode = (typeof ERROR_CODES)[keyof typeof ERROR_CODES];
