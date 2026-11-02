import { OWNER_ROLE_CODE, type PlatformRole } from '@cafeos/shared-types';

// ---------------------------------------------------------------- password policy

export type PasswordProblem =
  | 'too_short'
  | 'too_long'
  | 'too_common'
  | 'digits_only'
  | 'repeated_character'
  | 'contains_email'
  | 'contains_name';

export const PASSWORD_MIN_LENGTH = 12;
export const PASSWORD_MAX_LENGTH = 128;

const COMMON_PASSWORDS = new Set([
  'password1234',
  'password12345',
  'passw0rd1234',
  'qwertyuiop12',
  'qwerty123456',
  'letmein12345',
  'welcome12345',
  'iloveyou1234',
  'administrator',
  'admin1234567',
  'cafeos123456',
  'changeme1234',
  'pakistan1234',
  'abcdefghijkl',
]);

function tokens(value: string | undefined): string[] {
  if (!value) return [];
  return value
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((t) => t.length >= 4);
}

/**
 * Length-first policy (NIST SP 800-63B style): 12 to 128 characters, no very common passwords,
 * and nothing derived from the user's own email or name. No composition rules.
 */
export function evaluatePasswordPolicy(
  password: string,
  context: { email?: string; displayName?: string } = {},
): { ok: boolean; problems: PasswordProblem[] } {
  const problems: PasswordProblem[] = [];
  const lower = password.toLowerCase();
  if (password.length < PASSWORD_MIN_LENGTH) problems.push('too_short');
  if (password.length > PASSWORD_MAX_LENGTH) problems.push('too_long');
  if (COMMON_PASSWORDS.has(lower)) problems.push('too_common');
  if (/^\d+$/.test(password)) problems.push('digits_only');
  if (/^(.)\1+$/.test(password)) problems.push('repeated_character');
  const emailLocal = context.email?.split('@')[0];
  if (tokens(emailLocal).some((t) => lower.includes(t))) problems.push('contains_email');
  if (tokens(context.displayName).some((t) => lower.includes(t))) problems.push('contains_name');
  return { ok: problems.length === 0, problems };
}

// ---------------------------------------------------------------- MFA policy

/** MFA is mandatory for platform staff (Super Admin and the rest) and for restaurant Owners. */
export function isMfaMandatory(input: {
  platformRole?: PlatformRole | string | null;
  roleCodes: readonly string[];
}): boolean {
  return Boolean(input.platformRole) || input.roleCodes.includes(OWNER_ROLE_CODE);
}

// ---------------------------------------------------------------- privilege escalation

/**
 * A person may only grant permissions that they hold themselves. Used when assigning roles and when
 * editing a role's permission list, so Managers can never create Owners or hand out more than they have.
 */
export function canGrantPermissions(
  actorPermissions: Iterable<string>,
  wanted: Iterable<string>,
): { ok: boolean; missing: string[] } {
  const have = new Set(actorPermissions);
  const missing = [...new Set(wanted)].filter((p) => !have.has(p));
  return { ok: missing.length === 0, missing };
}

// ---------------------------------------------------------------- slugs

const RESERVED_SLUGS = new Set([
  'admin',
  'api',
  'app',
  'auth',
  'login',
  'logout',
  'register',
  'www',
  'static',
  'assets',
  'cdn',
  'docs',
  'health',
  'status',
  'platform',
  'super-admin',
  'superadmin',
  'support',
  'billing',
  'cafeos',
  'r',
  'root',
  'system',
  'mail',
  'help',
  'about',
  'pricing',
  'terms',
  'privacy',
]);

export type SlugProblem = 'invalid_format' | 'reserved';

export function validateSlug(slug: string): { ok: boolean; problem?: SlugProblem } {
  if (!/^[a-z0-9][a-z0-9-]{1,38}[a-z0-9]$/.test(slug) || slug.includes('--'))
    return { ok: false, problem: 'invalid_format' };
  if (RESERVED_SLUGS.has(slug)) return { ok: false, problem: 'reserved' };
  return { ok: true };
}
