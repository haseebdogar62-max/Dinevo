import { execFileSync } from 'node:child_process';
import { ENV, PASSWORD } from './env';
import { freshCode, totp } from './totp';

/** Plain calls to the real API, used to prepare accounts. Tests themselves drive the browser. */
export async function api<T = unknown>(
  method: string,
  path: string,
  opts: { token?: string; body?: unknown } = {},
): Promise<{ status: number; body: T }> {
  const res = await fetch(`${ENV.api}${path}`, {
    method,
    headers: {
      'content-type': 'application/json',
      ...(opts.token ? { authorization: `Bearer ${opts.token}` } : {}),
    },
    body: opts.body === undefined ? undefined : JSON.stringify(opts.body),
  });
  const text = await res.text();
  return { status: res.status, body: (text ? JSON.parse(text) : null) as T };
}

export function cli(script: string, args: string[]): string {
  return execFileSync('node', ['--env-file', ENV.apiEnvFile, `dist/cli/${script}.js`, ...args], {
    cwd: ENV.apiDir,
    encoding: 'utf8',
  });
}

export const tokenFrom = (out: string): string => {
  const m = /token=([A-Za-z0-9_-]+)/.exec(out);
  if (!m) throw new Error(`no invitation token in CLI output: ${out}`);
  return m[1] as string;
};

interface Authed {
  accessToken: string;
  refreshToken: string;
  activeTenantId: string | null;
  user: { id: string };
  memberships: Array<{ tenantId: string; tenantName: string; tenantSlug: string }>;
}

/** First sign-in of an account that must use two-step verification: set it up and return the authenticator secret. */
export async function enrolMfa(
  email: string,
  password = PASSWORD,
): Promise<{ secret: string; session: Authed }> {
  const login = await api<{ status: string; enrollToken: string }>('POST', '/auth/login', {
    body: { email, password },
  });
  if (login.body.status !== 'MFA_ENROLLMENT_REQUIRED')
    throw new Error(`expected enrolment for ${email}, got ${login.body.status}`);
  const enroll = await api<{ secret: string }>('POST', '/auth/mfa/totp/enroll', {
    token: login.body.enrollToken,
  });
  const secret = enroll.body.secret;
  const done = await api<{ session: Authed }>('POST', '/auth/mfa/totp/activate', {
    token: login.body.enrollToken,
    body: { code: totp(secret) },
  });
  if (done.status !== 200) throw new Error(`activation failed for ${email}`);
  return { secret, session: done.body.session };
}

export async function stepUp(token: string, email: string, secret?: string): Promise<void> {
  const body: Record<string, string> = { password: PASSWORD };
  if (secret) body.code = await freshCode(email, secret);
  const r = await api('POST', '/auth/reauth', { token, body });
  if (r.status !== 200) throw new Error(`step-up failed (${r.status})`);
}
