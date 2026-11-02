import { ERROR_CODES, type ErrorCode } from '@cafeos/shared-types';

/** An error that is safe to show to the client. Everything else becomes a generic 500. */
export class AppError extends Error {
  constructor(
    readonly status: number,
    readonly code: ErrorCode,
    readonly title: string,
    readonly detail?: string,
    readonly extra?: Record<string, unknown>,
    readonly headers?: Record<string, string>,
  ) {
    super(detail ?? title);
  }
}

export const E = {
  /** Same message for unknown user, wrong password, locked or disabled account: no account enumeration. */
  invalidCredentials: () =>
    new AppError(401, ERROR_CODES.INVALID_CREDENTIALS, 'Invalid email or password'),
  unauthenticated: (detail?: string) =>
    new AppError(401, ERROR_CODES.UNAUTHENTICATED, 'Authentication required', detail),
  invalidToken: () => new AppError(401, ERROR_CODES.INVALID_TOKEN, 'Invalid or expired token'),
  invalidRefreshToken: () =>
    new AppError(401, ERROR_CODES.INVALID_REFRESH_TOKEN, 'Invalid or expired refresh token'),
  forbidden: (detail?: string) => new AppError(403, ERROR_CODES.FORBIDDEN, 'Forbidden', detail),
  notFound: (what = 'Resource') => new AppError(404, ERROR_CODES.NOT_FOUND, `${what} not found`),
  conflict: (detail: string) => new AppError(409, ERROR_CODES.CONFLICT, 'Conflict', detail),
  badRequest: (detail: string, errors?: unknown[]) =>
    new AppError(
      400,
      ERROR_CODES.VALIDATION_FAILED,
      'Request validation failed',
      detail,
      errors ? { errors } : undefined,
    ),
  weakPassword: (problems: string[]) =>
    new AppError(400, ERROR_CODES.WEAK_PASSWORD, 'Password does not meet the policy', undefined, {
      problems,
    }),
  stepUpRequired: () =>
    new AppError(
      403,
      ERROR_CODES.STEP_UP_REQUIRED,
      'Re-authentication required',
      'Confirm your identity and try again',
    ),
  mfaEnrollmentRequired: () =>
    new AppError(
      403,
      ERROR_CODES.MFA_ENROLLMENT_REQUIRED,
      'Multi-factor authentication is required for this account',
    ),
  mfaInvalid: () => new AppError(401, ERROR_CODES.MFA_INVALID_CODE, 'Invalid verification code'),
  tenantContextRequired: () =>
    new AppError(
      403,
      ERROR_CODES.TENANT_CONTEXT_REQUIRED,
      'Select a restaurant first',
      'Switch to a restaurant and retry',
    ),
  tenantSuspended: () =>
    new AppError(403, ERROR_CODES.TENANT_SUSPENDED, 'This restaurant is suspended'),
  rateLimited: (retryAfterSeconds: number) =>
    new AppError(429, ERROR_CODES.RATE_LIMITED, 'Too many requests', undefined, undefined, {
      'Retry-After': String(Math.max(1, Math.ceil(retryAfterSeconds))),
    }),
};
